//! Reads the old colours without cracks: a dot counts only when it belongs to the piece of skin the triangle lies on.
//! That is the whole trick. Reading the picture the plain way mixes in the dots of the neighbours, or the empty space.
use crate::{figure::Figure, picture::{light, wrap}};
use glam::{Vec2, Vec3};
use std::collections::HashMap;

pub struct Old<'a> {
    fig: &'a Figure,
    /// For each paint, which piece of skin each dot belongs to.
    owner: Vec<Vec<u32>>,
    /// Which dots are sure. The outermost ring of a piece often holds dots that no tool ever painted; they are the
    /// empty space, and copied they become dark specks.
    sure: Vec<Vec<bool>>,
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
            inside(c, |x, y| owner[m.paint[t] as usize][wrap(y as f32, pic.h) * pic.w + wrap(x as f32, pic.w)] = piece[t]);
        }
        let sure: Vec<Vec<bool>> = fig.paints.iter().zip(&owner).map(|(p, o)| p.picture.as_ref().map_or(Vec::new(), |p| sure(o, p.w, p.h, m.idx.len()))).collect();
        for t in 0..m.idx.len() {
            let n = m.paint[t] as usize;
            let Some(pic) = &fig.paints[n].picture else { own[t] = true; continue };
            let size = Vec2::new(pic.w as f32, pic.h as f32);
            inside(m.idx[t].map(|i| m.uv[i as usize] * size), |x, y| own[t] |= sure[n][wrap(y as f32, pic.h) * pic.w + wrap(x as f32, pic.w)]);
        }
        // Some figures keep one flat colour per dot and point at it with tiny triangles. Then a missing dot says nothing.
        if own.iter().filter(|o| **o).count() * 2 < own.len() { own.fill(true); }
        let mut names = piece.clone();
        names.sort_unstable();
        names.dedup();
        Old { fig, owner, sure, piece, pieces: names.len(), own }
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
        let (owner, sure) = (&self.owner[m.paint[t] as usize], &self.sure[m.paint[t] as usize]);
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
                    // Where two pieces lie on the same dots, the other one may be written down as the owner.
                    if w > 0.0 && (owner[at] == self.piece[t] && sure[at] || owner[at] != self.piece[t] && shares(dot + 0.5, c).is_some_and(|s| s.iter().all(|&v| v >= 0.0))) { sum += light(pic.dots[at]) * w; all += w; }
                }
            }
            if all > 1e-4 { return sum / all * paint.tint; }
        }
        let mid = (c[0] + c[1] + c[2]) / 3.0;
        light(pic.dots[wrap(mid.y.floor(), pic.h) * pic.w + wrap(mid.x.floor(), pic.w)]) * paint.tint
    }
}

/// A dot is sure when the dots on its four sides belong to the same piece. A piece too thin for that keeps all it has.
fn sure(owner: &[u32], w: usize, h: usize, pieces: usize) -> Vec<bool> {
    let mut out: Vec<bool> = owner.iter().enumerate().map(|(i, &o)| {
        let (x, y) = (i % w, i / w);
        o != NOBODY && [(x + 1) % w + y * w, (x + w - 1) % w + y * w, x + (y + 1) % h * w, x + (y + h - 1) % h * w].iter().all(|&k| owner[k] == o)
    }).collect();
    let mut has = vec![false; pieces];
    for (&o, &s) in owner.iter().zip(&out) { if s { has[o as usize] = true; } }
    for (&o, s) in owner.iter().zip(&mut out) { if o != NOBODY && !has[o as usize] { *s = true; } }
    out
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{glb, picture::{bytes, Picture}};
    use serde_json::json;

    /// One triangle on a yellow scrap whose rim the tool forgot to paint, as we found it in our heavy figure.
    #[test]
    fn empty_dots_on_the_rim_are_not_copied() {
        let (n, yellow) = (32, [200, 170, 60]);
        let corners = [Vec2::new(4.0, 4.0), Vec2::new(28.0, 4.0), Vec2::new(4.0, 28.0)];
        let mut skin = Picture { w: n, h: n, dots: vec![[0; 3]; n * n] };
        // Dots exactly on the slanted edge count as inside, but stay black.
        inside(corners, |x, y| if x + y + 1 < 32 { skin.dots[y as usize * n + x as usize] = yellow });
        let numbers: Vec<f32> = vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0].into_iter().chain(corners.iter().flat_map(|c| [c.x / 32.0, c.y / 32.0])).collect();
        let mut bin: Vec<u8> = numbers.iter().flat_map(|v| v.to_le_bytes()).collect();
        let png = skin.png();
        bin.extend(&png);
        let file = glb::write(json!({ "asset": { "version": "2.0" }, "buffers": [{}], "nodes": [{ "mesh": 0 }], "images": [{ "bufferView": 2, "mimeType": "image/png" }], "textures": [{ "source": 0 }],
            "materials": [{ "pbrMetallicRoughness": { "baseColorTexture": { "index": 0 } } }], "meshes": [{ "primitives": [{ "attributes": { "POSITION": 0, "TEXCOORD_0": 1 }, "material": 0 }] }],
            "bufferViews": [{ "buffer": 0, "byteLength": 36 }, { "buffer": 0, "byteOffset": 36, "byteLength": 24 }, { "buffer": 0, "byteOffset": 60, "byteLength": png.len() }],
            "accessors": [{ "bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3" }, { "bufferView": 1, "componentType": 5126, "count": 3, "type": "VEC2" }] }), bin);
        let fig = Figure::new(glb::Doc::read(&file).unwrap()).unwrap();
        let old = Old::new(&fig);
        assert!(old.knows(0));
        for a in 0..=20 { for b in 0..=20 - a {
            let share = [a as f32 / 20.0, b as f32 / 20.0, (20 - a - b) as f32 / 20.0];
            assert_eq!(bytes(old.colour(0, share)), yellow, "at {share:?}");
        } }
    }
}
