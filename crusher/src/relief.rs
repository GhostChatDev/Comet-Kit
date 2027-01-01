//! Paints the new skin from the true surface of the old figure: colour, holes, shine, and the relief. What fewer
//! triangles cannot show as form, strands of hair or the bridge of a nose, still catches the light.
//! Every dot asks the closest place of the SAME old piece that looks the SAME way and can be seen from OUTSIDE.
use crate::{atlas::{Layout, Tri, NOBODY}, bake::spread, bvh::{closest, Tree}, figure::{Figure, Mesh}, picture::{bytes, light, Picture}, regions::Part};
use glam::{Vec2, Vec3};
use rayon::prelude::*;

/// How far the outer colour of a cloth runs in at a hem, as a part of the size of the figure: 8 mm on a grown person.
const HEM: f32 = 0.0042;

pub struct Skin { pub colour: Picture, pub solid: Option<Vec<u8>>, pub shine: Picture, pub relief: Picture }

/// Right and up on the skin, for one triangle. Up is against the way a picture counts its rows.
fn ways(p: [Vec3; 3], u: [Vec2; 3]) -> (Vec3, Vec3) {
    let (p1, p2, u1, u2) = (p[1] - p[0], p[2] - p[0], u[1] - u[0], u[2] - u[0]);
    let s = u1.perp_dot(u2).signum();
    ((p1 * u2.y - p2 * u1.y) * s, (p1 * u2.x - p2 * u1.x) * s)
}

/// For each point of a net: right on the skin, and on which side up lies.
pub fn tangents(m: &Mesh) -> Vec<[f32; 4]> {
    let mut sum = vec![(Vec3::ZERO, Vec3::ZERO); m.pos.len()];
    for c in &m.idx {
        let (r, u) = ways(c.map(|i| m.pos[i as usize]), c.map(|i| m.uv[i as usize]));
        for &i in c { sum[i as usize].0 += r; sum[i as usize].1 += u; }
    }
    sum.iter().zip(&m.nor).map(|((r, u), n)| {
        let t = (*r - *n * n.dot(*r)).normalize_or(n.any_orthonormal_vector());
        [t.x, t.y, t.z, if n.cross(t).dot(*u) < 0.0 { -1.0 } else { 1.0 }]
    }).collect()
}

/// The new net of a skin: a point for each corner on each piece.
pub fn net_of(fig: &Figure, tris: &[Tri], l: &Layout) -> Mesh {
    let (old, mut m, mut seen) = (&fig.mesh, Mesh::default(), std::collections::HashMap::new());
    for (t, (c, _, part)) in tris.iter().enumerate() {
        m.idx.push([0, 1, 2].map(|k| *seen.entry((c[k], l.uv[t][k].to_array().map(|v| (v * 65535.0).round() as u32))).or_insert_with(|| {
            let i = c[k] as usize;
            m.pos.push(old.pos[i]);
            m.nor.push(old.nor[i]);
            m.uv.push(l.uv[t][k]);
            if !old.joints.is_empty() { m.joints.push(old.joints[i]); m.weights.push(old.weights[i]); }
            m.pos.len() as u32 - 1
        })));
        m.paint.push(*part as u32);
    }
    m.tangents = tangents(&m);
    m
}

#[derive(Default)]
struct Dot { colour: Vec3, solid: f32, shine: Vec3, relief: Vec3, weight: f32, looks: f32 }

/// `outside`: which old triangles were ever seen.
pub fn paint(fig: &Figure, tris: &[Tri], l: &Layout, net: &Mesh, outside: &[bool], much: &[f32], painted: &[bool]) -> Skin {
    let m = &fig.mesh;
    let size = { let (a, b) = crate::figure::box_of(m.pos.iter().copied()); (b - a).length() };
    let trees: Vec<Tree> = l.from.par_iter().map(|f| { let out: Vec<u32> = f.iter().copied().filter(|&t| outside[t as usize]).collect(); Tree::new(&m.pos, &m.idx, if out.is_empty() { f.clone() } else { out }.into_iter()) }).collect();
    // What was taken off the net, laces for example, is looked for from a little outside and painted on.
    let on_top: Vec<u32> = (0..m.idx.len() as u32).filter(|&t| outside[t as usize] && painted[t as usize]).collect();
    let on_top = Tree::new(&m.pos, &m.idx, on_top.into_iter());
    // A hem: the colour of the outside runs a little way in, so no dark lining peeks out where the fold got coarser.
    let hem = Tree::new(&m.pos, &m.idx, tris.iter().filter(|t| t.2.cloth()).map(|t| t.1).collect::<std::collections::BTreeSet<_>>().into_iter().flat_map(|p| (0..m.idx.len() as u32).filter(move |&t| m.paint[t as usize] == p)).filter(|&t| much[t as usize] > 0.4));
    // Where each old triangle lies on its picture, and how far it reaches.
    let middle: Vec<(Vec2, f32)> = m.idx.iter().map(|c| { let u = c.map(|i| m.uv[i as usize]); let mid = (u[0] + u[1] + u[2]) / 3.0; (mid, u.iter().map(|v| v.distance(mid)).fold(0.0, f32::max)) }).collect();
    // Under the locks lies a nearly black layer that is not meant to be seen. Where a gap opens it shall look like hair
    // in the shade, not like a hole.
    let hair: Vec<Vec3> = tris.iter().filter(|t| t.2 == Part::Hair).step_by(7).map(|t| read_at(fig, t.0, t.1)).collect();
    let shade = { let mut h = hair; h.sort_by(|a, b| a.element_sum().total_cmp(&b.element_sum())); h.get(h.len() * 6 / 10).copied().unwrap_or_default() * 0.6 };
    let n = l.size as f32;
    let dots: Vec<Option<Dot>> = l.own.par_iter().enumerate().map(|(i, &t)| {
        if t == NOBODY { return None; }
        let (_, _, part) = tris[t as usize];
        let c = net.idx[t as usize].map(|i| i as usize);
        let flat = c.map(|i| (net.uv[i] * n).extend(0.0));
        let mut d = Dot::default();
        for k in 0..4 {
            let q = Vec2::new((i % l.size) as f32 + 0.25 + (k % 2) as f32 * 0.5, (i / l.size) as f32 + 0.25 + (k / 2) as f32 * 0.5);
            let share = closest(q.extend(0.0), &flat);
            let mix = |v: &dyn Fn(usize) -> Vec3| (0..3).map(|k| v(c[k]) * share[k]).sum::<Vec3>();
            let (place, nor) = (mix(&|i| net.pos[i]), mix(&|i| net.nor[i]).normalize_or(Vec3::Z));
            // The lining of a collar lies close to its outside, but on the old picture they are far apart.
            let here = (0..3).map(|k| m.uv[tris[t as usize].0[k] as usize] * share[k]).sum::<Vec2>();
            let tree = &trees[l.piece[t as usize] as usize];
            let fits = |o: u32, way: Vec3, least: f32, reach: f32| {
                let (mid, wide) = middle[o as usize];
                if way.dot(nor) <= least || mid.distance(here) > wide + reach { return false; }
                let c = m.idx[o as usize].map(|i| m.uv[i as usize].extend(0.0));
                let s = closest(here.extend(0.0), &c);
                here.extend(0.0).distance(c[0] * s[0] + c[1] * s[1] + c[2] * s[2]) < reach
            };
            let hit = [(0.25, 0.005), (-1.0, 0.005), (-1.0, 0.03)].iter().find_map(|&(least, reach)| tree.search(place, size * 0.05, |o, way| fits(o, way, least, reach))).or_else(|| tree.near(place, Some(nor), size * 0.03));
            let laid_on = (part == Part::Shoes).then(|| on_top.ray(place + nor * size * 0.007, -nor, size * 0.008)).flatten();
            let Some(hit) = laid_on.or(hit) else { continue };
            let (mut colour, solid, shine, true_way) = read(fig, hit.tri, hit.share);
            if part.cloth() && much[hit.tri as usize] < 0.4 {
                if let Some(edge) = hem.search(place, size * HEM, |_, _| true) { colour = colour.max(read(fig, edge.tri, edge.share).0); }
            }
            let colour = if part == Part::Hair { colour.max(shade * if much[hit.tri as usize] < 0.3 { 1.0 } else { 0.5 }) } else { colour };
            let w = solid.max(0.002);
            d.colour += colour * w;
            d.weight += w;
            d.solid += solid;
            d.shine += shine;
            d.looks += 1.0;
            let right = mix(&|i| Vec3::from_slice(&net.tangents[i][..3]));
            let right = (right - nor * nor.dot(right)).normalize_or(nor.any_orthonormal_vector());
            let up = nor.cross(right) * net.tangents[c[0]][3];
            // An eye is a smooth ball and a lash a thin strip: they need no relief.
            d.relief += if matches!(part, Part::Eyes | Part::Brows | Part::Lashes) { Vec3::Z } else { Vec3::new(true_way.dot(right), true_way.dot(up), true_way.dot(nor).max(0.05)).normalize() };
        }
        (d.looks > 0.0).then_some(d)
    }).collect();
    let clear = tris.iter().any(|t| fig.paints[t.1 as usize].solid.is_some());
    let plain = |v: Vec3| v.to_array().map(|v| (v.clamp(0.0, 1.0) * 255.0).round() as u8);
    let fill = |f: &(dyn Fn(&Dot) -> Vec3 + Sync)| spread(dots.iter().map(|d| d.as_ref().map(f)).collect(), l.size);
    let pic = |dots: Vec<[u8; 3]>| Picture { w: l.size, h: l.size, dots };
    Skin {
        // Where nothing is solid the colour comes from the hairs around.
        colour: pic(spread(dots.iter().map(|d| d.as_ref().filter(|d| d.solid > d.looks * 0.1).map(|d| d.colour / d.weight)).collect(), l.size).into_iter().map(bytes).collect()),
        solid: clear.then(|| dots.iter().map(|d| d.as_ref().map_or(0, |d| (d.solid / d.looks * 255.0).round() as u8)).collect()),
        shine: pic(fill(&|d| d.shine / d.looks).into_iter().map(plain).collect()),
        relief: pic(dots.iter().map(|d| plain(d.as_ref().map_or(Vec3::Z, |d| d.relief.normalize_or(Vec3::Z)) * 0.5 + 0.5)).collect()),
    }
}

/// The colour in the middle of a triangle given by its points.
fn read_at(fig: &Figure, c: [u32; 3], paint: u32) -> Vec3 {
    let p = &fig.paints[paint as usize];
    let Some(pic) = &p.picture else { return p.tint };
    let u = (fig.mesh.uv[c[0] as usize] + fig.mesh.uv[c[1] as usize] + fig.mesh.uv[c[2] as usize]) / 3.0;
    let at = |v: f32, n: usize| ((v.clamp(0.0, 1.0) * n as f32) as usize).min(n - 1);
    light(pic.dots[at(u.y, pic.h) * pic.w + at(u.x, pic.w)]) * p.tint
}

/// Everything the old figure says about one place: colour (as light), how solid, shine, and the way its surface looks.
pub fn read(fig: &Figure, tri: u32, share: [f32; 3]) -> (Vec3, f32, Vec3, Vec3) {
    let (m, t) = (&fig.mesh, tri as usize);
    let (paint, c) = (&fig.paints[m.paint[t] as usize], m.idx[t].map(|i| i as usize));
    let mix = |v: &dyn Fn(usize) -> Vec3| (0..3).map(|k| v(c[k]) * share[k]).sum::<Vec3>();
    let (nor, uv) = (mix(&|i| m.nor[i]).normalize_or(Vec3::Z), (0..3).map(|k| m.uv[c[k]] * share[k]).sum::<Vec2>());
    // Between four dots, and never over the rim of the picture to its other side.
    let four = |p: &Picture, f: &dyn Fn(usize) -> Vec3| {
        let q = uv * Vec2::new(p.w as f32, p.h as f32) - 0.5;
        let (low, part) = (q.floor(), q - q.floor());
        let at = |x: f32, y: f32| f((low.y + y).clamp(0.0, p.h as f32 - 1.0) as usize * p.w + (low.x + x).clamp(0.0, p.w as f32 - 1.0) as usize);
        at(0.0, 0.0).lerp(at(1.0, 0.0), part.x).lerp(at(0.0, 1.0).lerp(at(1.0, 1.0), part.x), part.y)
    };
    let number = |p: &Picture, i: usize| Vec3::from(p.dots[i].map(|v| v as f32 / 255.0));
    let solid = match (&paint.solid, &paint.picture) { (Some(s), Some(p)) => four(p, &|i| Vec3::splat(s[i] as f32 / 255.0)).x, _ => 1.0 };
    // Dots that are holes have no colour of their own, often they are black: they must not darken the hair beside them.
    let colour = paint.picture.as_ref().map_or(paint.tint, |p| match &paint.solid {
        Some(s) => { let w = four(p, &|i| Vec3::splat((s[i] as f32 / 255.0).max(1e-4))).x; four(p, &|i| light(p.dots[i]) * (s[i] as f32 / 255.0).max(1e-4)) / w }
        None => four(p, &|i| light(p.dots[i])),
    } * paint.tint);
    let shine = paint.shine.as_ref().map_or(Vec3::new(1.0, paint.rough, paint.metal), |p| { let s = four(p, &|i| number(p, i)); Vec3::new(1.0, s.y * paint.rough, s.z * paint.metal) });
    let Some(r) = &paint.relief else { return (colour, solid, shine, nor) };
    let r = four(r, &|i| number(r, i)) * 2.0 - 1.0;
    let (right, up) = ways(c.map(|i| m.pos[i]), c.map(|i| m.uv[i]));
    let right = (right - nor * nor.dot(right)).normalize_or(nor.any_orthonormal_vector());
    let up = nor.cross(right) * if nor.cross(right).dot(up) < 0.0 { -1.0 } else { 1.0 };
    (colour, solid, shine, (right * r.x + up * if paint.green_down { -r.y } else { r.y } + nor * r.z).normalize_or(nor))
}
