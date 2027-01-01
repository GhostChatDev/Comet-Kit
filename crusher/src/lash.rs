//! Lashes made of single hairs cost many triangles and go to dust when they are thinned. Here each eye gets one thin
//! curved strip, and the hairs are drawn on it as a see-through picture, each where it stood.
use crate::{figure::{Figure, Paint}, paint::{inside, root}, picture::{bytes, Picture}, regions::{Part, Part::*}};
use glam::{Vec2, Vec3};

const ALONG: usize = 10;
const UP: usize = 2;
const W: usize = 384;
const H: usize = 64;
const FINE: usize = 4;
pub const TRIANGLES: usize = ALONG * UP * 2 * 2;

/// A smooth curve through many points: each of x, y, z is a polynomial of the place along it (least squares).
struct Curve([[f64; 5]; 3]);

impl Curve {
    fn fit(at: &[(f32, Vec3)], degree: usize) -> Curve {
        let n = degree + 1;
        Curve([0, 1, 2].map(|axis| {
            let mut m = vec![vec![0.0f64; n + 1]; n];
            for (t, p) in at {
                let v: Vec<f64> = (0..n).map(|k| (*t as f64).powi(k as i32)).collect();
                for a in 0..n { for b in 0..n { m[a][b] += v[a] * v[b]; } m[a][n] += v[a] * p[axis] as f64; }
            }
            for a in 0..n {
                m[a][a] += 1e-9;
                let p = (a..n).max_by(|&x, &y| m[x][a].abs().total_cmp(&m[y][a].abs())).unwrap();
                m.swap(a, p);
                let top = m[a].clone();
                for (b, row) in m.iter_mut().enumerate() { if b != a { let s = row[a] / top[a]; for c in a..=n { row[c] -= s * top[c]; } } }
            }
            std::array::from_fn(|k| if k < n { m[k][n] / m[k][k] } else { 0.0 })
        }))
    }
    fn at(&self, t: f32) -> Vec3 { Vec3::from(self.0.map(|c| c.iter().rev().fold(0.0, |s, v| s * t as f64 + v) as f32)) }
}

/// Replaces the single hairs by strips, in the net and in the list of parts.
pub fn strips(fig: &mut Figure, parts: &mut Vec<Part>) {
    let hairs: Vec<usize> = (0..parts.len()).filter(|&t| parts[t] == Lashes).collect();
    if hairs.is_empty() { return; }
    let m = &fig.mesh;
    let middle = hairs.iter().flat_map(|&t| m.idx[t]).map(|i| m.pos[i as usize].x).sum::<f32>() / (hairs.len() * 3) as f32;
    let tint = fig.paints[m.paint[hairs[0]] as usize].tint;
    let face = crate::bvh::Tree::new(&m.pos, &m.idx, (0..parts.len() as u32).filter(|&t| parts[t as usize] == Face));
    let mut made = Vec::new();
    for side in [-1.0f32, 1.0] {
        let mine: Vec<usize> = hairs.iter().copied().filter(|&t| (m.idx[t].iter().map(|&i| m.pos[i as usize].x).sum::<f32>() / 3.0 - middle) * side > 0.0).collect();
        if mine.len() < 8 { continue; }
        // Each hair is a piece of its own; its root is the end closest to the lid.
        let mut up: Vec<u32> = (0..m.pos.len() as u32).collect();
        for &t in &mine { for k in 1..3 { let (a, b) = (root(&mut up, m.idx[t][0]), root(&mut up, m.idx[t][k])); up[a as usize] = b; } }
        let mut single: std::collections::BTreeMap<u32, Vec<u32>> = Default::default();
        for &t in &mine { for i in m.idx[t] { let v = single.entry(root(&mut up, i)).or_default(); if !v.contains(&i) { v.push(i); } } }
        let ends: Vec<(Vec3, Vec3, Vec3)> = single.values().map(|v| {
            let mut v: Vec<(f32, Vec3)> = v.iter().map(|&i| { let p = m.pos[i as usize]; (face.near(p, None, 0.0).map_or(0.0, |n| n.far), p) }).collect();
            v.sort_by(|a, b| a.0.total_cmp(&b.0));
            let (n, mean) = (v.len(), |s: &[(f32, Vec3)]| s.iter().map(|p| p.1).sum::<Vec3>() / s.len() as f32);
            (mean(&v[..n.div_ceil(3)]), mean(&v[n / 3..(2 * n).div_ceil(3)]), mean(&v[2 * n / 3..]))
        }).collect();
        let (low, high) = ends.iter().fold((f32::MAX, f32::MIN), |(a, b), e| (a.min(e.0.x), b.max(e.0.x)));
        let along = |x: f32| (x - low) / (high - low).max(1e-9);
        let line = |f: fn(&(Vec3, Vec3, Vec3)) -> Vec3, reach: f32| Curve::fit(&ends.iter().map(|e| (along(e.0.x), e.0 + (f(e) - e.0) * reach)).collect::<Vec<_>>(), 4.min(ends.len() - 1));
        let (rooted, half, tip) = (line(|e| e.0, 1.0), line(|e| e.1, 1.05), line(|e| e.2, 1.15));
        // The strip at (u, v): u along the lid, v from root to tip, bent at the middle.
        let place = |u: f32, v: f32| { let t = -0.04 + u * 1.08; if v < 0.5 { rooted.at(t).lerp(half.at(t), v * 2.0) } else { half.at(t).lerp(tip.at(t), v * 2.0 - 1.0) } };
        // Every point of a hair looks for its place on the strip, then the hairs are drawn there.
        let grid: Vec<(Vec2, Vec3)> = (0..=120).flat_map(|a| (0..=24).map(move |b| Vec2::new(a as f32 / 120.0, b as f32 / 24.0))).map(|q| (q, place(q.x, q.y))).collect();
        let find = |i: u32| { let p = m.pos[i as usize]; grid.iter().min_by(|a, b| a.1.distance_squared(p).total_cmp(&b.1.distance_squared(p))).unwrap().0 };
        let mut cover = vec![false; W * FINE * H * FINE];
        for &t in &mine {
            let c = m.idx[t].map(|i| find(i) * Vec2::new((W * FINE) as f32, (H * FINE) as f32));
            inside(c, |x, y| if x >= 0 && y >= 0 && (x as usize) < W * FINE && (y as usize) < H * FINE { cover[y as usize * W * FINE + x as usize] = true });
        }
        let solid: Vec<u8> = (0..W * H).map(|i| {
            let n = (0..FINE * FINE).filter(|k| cover[(i / W * FINE + k / FINE) * W * FINE + i % W * FINE + k % FINE]).count();
            (n * 255 / (FINE * FINE)) as u8
        }).collect();
        let mut points = Vec::new();
        for b in 0..=UP { for a in 0..=ALONG {
            let uv = Vec2::new(a as f32 / ALONG as f32, b as f32 / UP as f32);
            let p = place(uv.x, uv.y);
            let near = single.values().flatten().copied().min_by(|&a, &b| m.pos[a as usize].distance_squared(p).total_cmp(&m.pos[b as usize].distance_squared(p))).unwrap();
            let lid = face.near(p, None, 0.0).map_or(Vec3::Z, |n| { let c = m.idx[n.tri as usize]; (0..3).map(|k| m.nor[c[k] as usize] * n.share[k]).sum::<Vec3>().normalize_or(Vec3::Z) });
            points.push((p, lid, uv, m.joints[near as usize], m.weights[near as usize]));
        } }
        made.push((points, solid));
    }
    let keep: Vec<bool> = parts.iter().map(|&p| p != Lashes).collect();
    let retain = |v: &mut dyn FnMut(usize) -> bool| (0..keep.len()).filter(|&t| v(t)).collect::<Vec<_>>();
    let stay = retain(&mut |t| keep[t]);
    let m = &mut fig.mesh;
    (m.idx, m.paint, *parts) = (stay.iter().map(|&t| m.idx[t]).collect(), stay.iter().map(|&t| m.paint[t]).collect(), stay.iter().map(|&t| parts[t]).collect());
    for (points, solid) in made {
        let (first, paint) = (m.pos.len() as u32, fig.paints.len() as u32);
        for (p, n, uv, j, w) in points { m.pos.push(p); m.nor.push(n); m.uv.push(uv); m.joints.push(j); m.weights.push(w); }
        for b in 0..UP as u32 { for a in 0..ALONG as u32 {
            let o = first + b * (ALONG as u32 + 1) + a;
            for c in [[o, o + 1, o + ALONG as u32 + 2], [o, o + ALONG as u32 + 2, o + ALONG as u32 + 1]] { m.idx.push(c); m.paint.push(paint); parts.push(Lashes); }
        } }
        fig.paints.push(Paint { name: "lash strip".into(), picture: Some(Picture { w: W, h: H, dots: vec![bytes(tint); W * H] }), tint: Vec3::ONE, solid: Some(solid), clear: true, relief: None, green_down: false, shine: None, rough: 0.7, metal: 0.0, two_sided: true });
    }
    fig.stands = fig.rig.as_ref().map_or_else(|| m.pos.clone(), |r| r.pose(m, None));
}
