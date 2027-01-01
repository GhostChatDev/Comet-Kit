//! Reads the old colours without cracks: a dot counts only when it belongs to the piece of skin the triangle lies on.
//! That is the whole trick. Reading the picture the plain way mixes in the dots of the neighbours, or the empty space.
use crate::{figure::Figure, picture::{light, wrap}};
use glam::{Vec2, Vec3};
use std::collections::HashMap;

pub struct Old<'a> {
    fig: &'a Figure,
    /// For each paint, which piece of skin each dot belongs to.
    owner: Vec<Vec<u32>>,
    piece: Vec<u32>,
    pub pieces: usize,
    /// For each triangle: does it own a dot? Slivers without one only show the empty space beside them.
    own: Vec<bool>,
}

const NOBODY: u32 = u32::MAX;

pub fn root(up: &mut [u32], mut i: u32) -> u32 {
    while up[i as usize] != i { up[i as usize] = up[up[i as usize] as usize]; i = up[i as usize]; }
    i
}

/// Shares of the corners in a flat triangle. None when it has no surface.
pub fn shares(p: Vec2, [a, b, c]: [Vec2; 3]) -> Option<[f32; 3]> {
    let area = (b - a).perp_dot(c - a);
    if area.abs() < 1e-12 { return None; }
    let (v, w) = ((p - a).perp_dot(c - a) / area, (b - a).perp_dot(p - a) / area);
    Some([1.0 - v - w, v, w])
}

impl<'a> Old<'a> {
    pub fn new(fig: &'a Figure) -> Old<'a> {
        let m = &fig.mesh;
        let mut up: Vec<u32> = (0..m.idx.len() as u32).collect();
        let mut seen: HashMap<([u32; 5], [u32; 5]), u32> = HashMap::new();
        for (t, c) in m.idx.iter().enumerate() {
            let key = c.map(|i| { let (p, u) = (m.pos[i as usize], m.uv[i as usize]); [p.x, p.y, p.z, u.x, u.y].map(f32::to_bits) });
            for k in 0..3 {
                let (a, b) = (key[k].min(key[(k + 1) % 3]), key[k].max(key[(k + 1) % 3]));
                let other = *seen.entry((a, b)).or_insert(t as u32);
                let (x, y) = (root(&mut up, t as u32), root(&mut up, other));
                up[x as usize] = y;
            }
        }
        let piece: Vec<u32> = (0..m.idx.len() as u32).map(|t| root(&mut up, t)).collect();
        let mut owner: Vec<Vec<u32>> = fig.paints.iter().map(|p| vec![NOBODY; p.picture.as_ref().map_or(0, |p| p.dots.len())]).collect();
        let mut own = vec![false; m.idx.len()];
        for t in 0..m.idx.len() {
            let Some(pic) = &fig.paints[m.paint[t] as usize].picture else { continue };
            let size = Vec2::new(pic.w as f32, pic.h as f32);
            let c = m.idx[t].map(|i| m.uv[i as usize] * size);
            inside(c, |x, y| { own[t] = true; owner[m.paint[t] as usize][wrap(y as f32, pic.h) * pic.w + wrap(x as f32, pic.w)] = piece[t]; });
        }
        // Some figures keep one flat colour per dot and point at it with tiny triangles. Then a missing dot says nothing.
        if own.iter().filter(|o| **o).count() * 2 < own.len() { own.fill(true); }
        let mut names = piece.clone();
        names.sort_unstable();
        names.dedup();
        Old { fig, owner, piece, pieces: names.len(), own }
    }

    pub fn knows(&self, tri: u32) -> bool { self.own[tri as usize] }

    /// The old colour (as light) at a place of an old triangle.
    pub fn colour(&self, tri: u32, share: [f32; 3]) -> Vec3 {
        let (m, t) = (&self.fig.mesh, tri as usize);
        let paint = &self.fig.paints[m.paint[t] as usize];
        let Some(pic) = &paint.picture else { return paint.tint };
        let size = Vec2::new(pic.w as f32, pic.h as f32);
        let c = m.idx[t].map(|i| m.uv[i as usize] * size);
        let p = c[0] * share[0] + c[1] * share[1] + c[2] * share[2];
        let owner = &self.owner[m.paint[t] as usize];
        let (mut sum, mut all) = (Vec3::ZERO, 0.0);
        let low = (p - 0.5).floor();
        // First the four dots around the place. When none is ours, which happens in thin corners, look a little wider.
        for (reach, soft) in [(0, 1.0f32), (1, 2.0), (3, 4.0)] {
            for y in -reach..=1 + reach {
                for x in -reach..=1 + reach {
                    let dot = low + Vec2::new(x as f32, y as f32);
                    let far = (dot + 0.5 - p).abs() / soft;
                    let w = (1.0 - far.x).max(0.0) * (1.0 - far.y).max(0.0);
                    let at = wrap(dot.y, pic.h) * pic.w + wrap(dot.x, pic.w);
                    if w > 0.0 && (owner[at] == self.piece[t] || shares(dot + 0.5, c).is_some_and(|s| s.iter().all(|&v| v >= 0.0))) { sum += light(pic.dots[at]) * w; all += w; }
                }
            }
            if all > 1e-4 { return sum / all * paint.tint; }
        }
        let mid = (c[0] + c[1] + c[2]) / 3.0;
        light(pic.dots[wrap(mid.y.floor(), pic.h) * pic.w + wrap(mid.x.floor(), pic.w)]) * paint.tint
    }
}

/// Every dot whose middle lies inside a flat triangle (given in dots).
pub fn inside(c: [Vec2; 3], mut each: impl FnMut(i64, i64)) {
    let (low, high) = (c[0].min(c[1]).min(c[2]), c[0].max(c[1]).max(c[2]));
    if !(high - low).is_finite() || (high - low).max_element() > 65536.0 { return; }
    for y in (low.y - 0.5).floor() as i64..=high.y.ceil() as i64 {
        for x in (low.x - 0.5).floor() as i64..=high.x.ceil() as i64 {
            if shares(Vec2::new(x as f32 + 0.5, y as f32 + 0.5), c).is_some_and(|s| s.iter().all(|&v| v >= 0.0)) { each(x, y); }
        }
    }
}
