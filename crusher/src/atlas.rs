//! One skin for all parts: where each piece lies. The pieces keep their form; they are only turned and made smaller.
use crate::{figure::Figure, lay::lay, paint::{inside, root}, regions::{Part, Part::*}, Res};
use glam::Vec2;
use rayon::prelude::*;
use std::collections::{BTreeSet, HashMap};

/// Dots of its own colour past the edge of each piece, so that no dark line can come through.
pub const PAST: usize = 8;
pub const NOBODY: u32 = u32::MAX;

/// A triangle that stays: its points in the old net, its paint and its part.
pub type Tri = ([u32; 3], u32, Part);

/// How sharp each part is kept, compared with its old picture: the face fully, a shoe less.
fn sharp(p: Part) -> f32 { match p { Face => 1.0, Eyes => 0.55, Brows => 0.3, Lashes => 0.6, Hair => 0.62, Hands => 0.62, Jacket | Trousers => 1.0, Collar => 0.38, Shoes => 0.5 } }

pub struct Layout {
    pub size: usize,
    /// For each triangle: the places of its corners, and its piece.
    pub uv: Vec<[Vec2; 3]>,
    pub piece: Vec<u32>,
    pub pieces: usize,
    /// The triangle each dot shows, also a little past the edges; and which dots lie truly inside.
    pub own: Vec<u32>,
    pub inside: Vec<bool>,
    /// For each piece the old triangles it came from. Colours are taken from nowhere else.
    pub from: Vec<Vec<u32>>,
}

/// Same picture, same number: both hands share theirs.
fn images(fig: &Figure) -> Vec<usize> {
    fig.paints.iter().enumerate().map(|(k, p)| (0..k).find(|&o| match (&fig.paints[o].picture, &p.picture) { (Some(a), Some(b)) => a.w == b.w && a.dots == b.dots, _ => false }).unwrap_or(k)).collect()
}

pub fn layout(fig: &Figure, tris: &[Tri], size: usize) -> Res<Layout> {
    let (m, same) = (&fig.mesh, images(fig));
    let wide = |img: usize| fig.paints[img].picture.as_ref().map_or((16, 16), |p| (p.w, p.h));
    let at = |img: usize, i: u32| { let (w, h) = wide(img); m.uv[i as usize] * Vec2::new(w as f32, h as f32) };
    let mut owner: Vec<Vec<u32>> = (0..same.len()).map(|k| { let (w, h) = wide(k); vec![NOBODY; w * h] }).collect();
    // Triangles that hang together on a picture, or lie on the same dots, are one piece.
    let mut group = |list: &mut dyn Iterator<Item = ([u32; 3], usize)>, many: usize, overlap: bool| -> Vec<u32> {
        let mut up: Vec<u32> = (0..many as u32).collect();
        let mut join = |a: u32, b: u32| { let (a, b) = (root(&mut up, a), root(&mut up, b)); up[a as usize] = b; };
        let mut corner: HashMap<(usize, [u32; 2]), u32> = HashMap::new();
        owner.iter_mut().for_each(|o| o.fill(NOBODY));
        for (t, (c, img)) in list.enumerate() {
            let t = t as u32;
            for i in c { join(t, *corner.entry((img, m.uv[i as usize].to_array().map(f32::to_bits))).or_insert(t)); }
            let (w, h) = wide(img);
            inside(c.map(|i| at(img, i)), |x, y| if x >= 0 && y >= 0 && x < w as i64 && y < h as i64 {
                let o = &mut owner[img][y as usize * w + x as usize];
                if *o == NOBODY || !overlap { *o = t } else { join(t, *o) }
            });
        }
        (0..many as u32).map(|t| root(&mut up, t)).collect()
    };
    let old = group(&mut m.idx.iter().zip(&m.paint).map(|(c, &p)| (*c, same[p as usize])), m.idx.len(), true);
    let roots = group(&mut tris.iter().map(|t| (t.0, same[t.1 as usize])), tris.len(), true);
    let names: Vec<u32> = roots.iter().copied().collect::<BTreeSet<_>>().into_iter().collect();
    let piece: Vec<u32> = roots.iter().map(|r| names.binary_search(r).unwrap() as u32).collect();

    let mut flat = vec![Vec::new(); names.len()];
    let place: Vec<(usize, usize)> = tris.iter().zip(&piece).map(|((c, paint, part), &p)| {
        let f: &mut Vec<[Vec2; 3]> = &mut flat[p as usize];
        f.push(c.map(|i| at(same[*paint as usize], i) * sharp(*part)));
        (p as usize, f.len() - 1)
    }).collect();
    if !lay(&mut flat, 2 * PAST * crate::lay::GRID / size) { return Err("the parts do not fit one skin".into()); }
    let uv: Vec<[Vec2; 3]> = place.iter().map(|&(p, k)| flat[p][k]).collect();

    let mut own = vec![NOBODY; size * size];
    for (t, c) in uv.iter().enumerate() {
        inside(c.map(|v| v * size as f32), |x, y| if x >= 0 && y >= 0 && (x as usize) < size && (y as usize) < size { own[y as usize * size + x as usize] = t as u32 });
    }
    let on = own.iter().map(|&t| t != NOBODY).collect();
    // A triangle whose corners lie on one line of the picture covers no dot there. It owns those along its edges, or it
    // would show the colour of a stranger.
    for (t, c) in uv.iter().enumerate() {
        for k in 0..3 {
            let (a, b) = (c[k] * size as f32, c[(k + 1) % 3] * size as f32);
            let steps = (a.distance(b) * 2.0).ceil() as usize + 1;
            for s in 0..=steps {
                let q = a.lerp(b, s as f32 / steps as f32).clamp(Vec2::ZERO, Vec2::splat(size as f32 - 1.0));
                let o = &mut own[q.y as usize * size + q.x as usize];
                if *o == NOBODY { *o = t as u32; }
            }
        }
    }
    grow(&mut own, size, PAST);

    // The points of the light net are points of the old one: they say which old piece a new one came from.
    let mut at_point: HashMap<u32, u32> = HashMap::new();
    for (c, &r) in m.idx.iter().zip(&old) { for &i in c { at_point.insert(i, r); } }
    let mut wanted = vec![BTreeSet::new(); names.len()];
    for ((c, ..), &p) in tris.iter().zip(&piece) { for i in c { if let Some(&r) = at_point.get(i) { wanted[p as usize].insert(r); } } }
    let from = wanted.par_iter().map(|w| (0..m.idx.len() as u32).filter(|&t| w.contains(&old[t as usize])).collect()).collect();
    Ok(Layout { size, uv, piece, pieces: names.len(), own, inside: on, from })
}

/// Every piece grows by `past` dots; they stand far enough apart never to meet.
fn grow(own: &mut Vec<u32>, n: usize, past: usize) {
    for _ in 0..past {
        let was = own.clone();
        own.par_iter_mut().enumerate().filter(|(_, o)| **o == NOBODY).for_each(|(i, o)| {
            let (x, y) = ((i % n) as i64, (i / n) as i64);
            let near = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)].into_iter().map(|(a, b)| (x + a, y + b)).filter(|&(a, b)| a >= 0 && b >= 0 && a < n as i64 && b < n as i64);
            if let Some(t) = near.map(|(a, b)| was[b as usize * n + a as usize]).find(|&t| t != NOBODY) { *o = t; }
        });
    }
}
