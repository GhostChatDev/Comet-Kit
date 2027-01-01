//! Measures a light figure against the original, part by part and in every frame of every move. Nothing here knows how the file was made.
use crate::{bvh::Tree, draw::{look_if, AsCard, Eye, View, NOTHING}, figure::{box_of, Figure}, picture::seen as eye_sees, regions::{Part, PARTS}, relief::read, seen::frames};
use glam::Vec3;
use rayon::prelude::*;
use std::collections::HashMap;

pub struct Verdict {
    pub outline: (f32, usize),
    /// For each part: dots compared, dots that differ strongly, and small dark specks.
    pub colour: HashMap<Part, (usize, usize, usize)>,
    pub specks_at: Vec<(Part, usize, usize, usize)>,
    /// Frames, and the worst number of skin dots that stick through clothes: in the original and in the new one.
    pub through: (usize, usize, usize),
    /// Where the skin came through most: frame, direction, and the place at rest.
    pub through_at: Vec<(usize, usize, Vec3)>,
    pub outline_moving: f32,
}

const DIRECTIONS: usize = 16;
/// How far two colours may lie apart (of 255) before it counts as strongly different.
const STRONG: f32 = 48.0;

/// The part of each triangle of a file, told by the closest part of the original that has its colour.
pub fn parts_of(original: &Figure, parts: &[Part], file: &Figure) -> Vec<Part> {
    let trees: Vec<(Part, Tree)> = PARTS.iter().map(|&p| (p, Tree::new(&original.stands, &original.mesh.idx, (0..parts.len() as u32).filter(|&t| parts[t as usize] == p)))).collect();
    let size = original.tall();
    file.mesh.idx.par_iter().enumerate().map(|(t, c)| {
        let p = c.map(|i| file.stands[i as usize]);
        let (mid, way) = ((p[0] + p[1] + p[2]) / 3.0, (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero());
        let own = eye_sees(read(file, t as u32, [1.0 / 3.0; 3]).0);
        trees.iter().filter_map(|(part, tree)| {
            let hit = tree.near(mid, Some(way), size * 0.03)?;
            let there = eye_sees(read(original, hit.tri, hit.share).0);
            Some((hit.far / size * 60.0 + there.distance(own) / 255.0, *part))
        }).min_by(|a, b| a.0.total_cmp(&b.0)).map_or(Part::Jacket, |a| a.1)
    }).collect()
}

fn solid_look(f: &Figure, pos: &[Vec3], eye: &Eye) -> View { look_if(pos, &f.mesh.idx, eye, |t, s| f.solid(t, s)) }

fn overlap(a: &View, b: &View) -> f32 {
    let (both, any) = a.hits.iter().zip(&b.hits).fold((0, 0), |(x, y), (a, b)| { let (a, b) = (a.tri != NOTHING, b.tri != NOTHING); (x + usize::from(a && b), y + usize::from(a || b)) });
    both as f32 / any.max(1) as f32
}

pub fn judge(original: &Figure, parts: &[Part], file: &Figure) -> Verdict {
    let (low, high) = box_of(original.stands.iter().copied());
    let (mid, half, n) = ((low + high) / 2.0, (high - low).length() / 2.0 * 1.02, 1200);
    let eyes: Vec<Eye> = (0..DIRECTIONS).map(|k| Eye::from(k as f32 * 360.0 / DIRECTIONS as f32, 0.0, mid, half, n)).collect();
    let card = AsCard::new(file);
    let sides: Vec<_> = eyes.par_iter().enumerate().map(|(side, eye)| {
        let (a, b) = (solid_look(original, &original.stands, eye), solid_look(file, &file.stands, eye));
        let was: Vec<Option<(Part, Vec3)>> = a.hits.iter().map(|h| (h.tri != NOTHING).then(|| (parts[h.tri as usize], eye_sees(read(original, h.tri, h.share).0)))).collect();
        let is: Vec<Option<Vec3>> = b.hits.iter().map(|h| (h.tri != NOTHING).then(|| eye_sees(card.colour(h, eye, 1)))).collect();
        let near = |i: usize, r: i64| (-r..=r).flat_map(move |y| (-r..=r).map(move |x| (x, y))).filter_map(move |(x, y)| { let (a, b) = ((i % n) as i64 + x, (i / n) as i64 + y); (a >= 0 && b >= 0 && a < n as i64 && b < n as i64).then(|| b as usize * n + a as usize) });
        let mut count: HashMap<Part, (usize, usize)> = HashMap::new();
        let mut dark = vec![false; n * n];
        for i in 0..n * n {
            let (Some((part, _)), Some(c)) = (was[i], is[i]) else { continue };
            // A line may lie one dot to the side: that is not another colour.
            let least = near(i, 2).filter_map(|k| was[k]).map(|(_, w)| (w - c).abs().max_element()).fold(f32::INFINITY, f32::min);
            let e = count.entry(part).or_default();
            e.0 += 1;
            if least > STRONG { e.1 += 1; }
            // A speck is darker than everything true around it, and darker than its own surroundings.
            let bright = |v: Vec3| v.dot(Vec3::new(0.3, 0.59, 0.11));
            dark[i] = near(i, 4).filter_map(|k| was[k]).map(|(_, w)| bright(w)).fold(f32::INFINITY, f32::min) > bright(c) + 24.0;
        }
        let specks = blobs(&dark, n).into_iter().filter(|b| b.len() <= 60).map(|b| (was[b[0]].unwrap().0, side, b[0] % n, b[0] / n)).collect::<Vec<_>>();
        (overlap(&a, &b), count, specks)
    }).collect();
    let mut colour: HashMap<Part, (usize, usize, usize)> = HashMap::new();
    let mut specks_at = Vec::new();
    for (_, count, specks) in &sides {
        for (p, c) in count { let e = colour.entry(*p).or_default(); e.0 += c.0; e.1 += c.1; }
        for s in specks { colour.entry(s.0).or_default().2 += 1; specks_at.push(*s); }
    }
    let outline = sides.iter().enumerate().map(|(k, s)| (s.0, k)).min_by(|a, b| a.0.total_cmp(&b.0)).unwrap();

    let own = parts_of(original, parts, file);
    let (was, is) = (frames(original), frames(file));
    let moving: Vec<(usize, usize, f32, Vec<(usize, Vec3)>)> = was.par_iter().zip(&is).map(|(a, b)| {
        let (low, high) = box_of(a.iter().copied());
        let (mut x, mut y, mut line, mut at) = (0, 0, 1.0f32, Vec::new());
        for k in 0..8 {
            let eye = Eye::from(k as f32 * 45.0, 0.0, (low + high) / 2.0, (high - low).length() / 2.0, 640);
            let (va, vb) = (solid_look(original, a, &eye), solid_look(file, b, &eye));
            line = line.min(overlap(&va, &vb));
            x = x.max(through(original, a, parts, &eye).len());
            let new = through(file, b, &own, &eye);
            y = y.max(new.len());
            at.extend(new.first().map(|p| (k, *p)));
        }
        (x, y, line, at)
    }).collect();
    Verdict { outline, colour, specks_at, through: (moving.len(), moving.iter().map(|m| m.0).max().unwrap_or(0), moving.iter().map(|m| m.1).max().unwrap_or(0)), through_at: moving.iter().enumerate().flat_map(|(f, m)| m.3.iter().map(move |&(k, p)| (f, k, p))).collect(), outline_moving: moving.iter().map(|m| m.2).fold(1.0, f32::min) }
}

/// Skin dots with a cloth just behind them that also looks at the eye: there the skin sticks through. At rest the two
/// must lie close as well, or a hand that passes the hip would count.
fn through(f: &Figure, pos: &[Vec3], parts: &[Part], eye: &Eye) -> Vec<Vec3> {
    let only = |want: fn(Part) -> bool| look_if(pos, &f.mesh.idx, eye, |t, _| want(parts[t as usize]));
    let (all, cloth, tall) = (solid_look(f, pos, eye), only(Part::cloth), f.tall());
    let rest = |h: &crate::draw::Hit| (0..3).map(|k| f.stands[f.mesh.idx[h.tri as usize][k] as usize] * h.share[k]).sum::<Vec3>();
    (0..all.hits.len()).filter(|&i| {
        let (a, c) = (&all.hits[i], &cloth.hits[i]);
        a.tri != NOTHING && c.tri != NOTHING && !a.back && !c.back && parts[a.tri as usize].skin() && all.deep[i] - cloth.deep[i] < tall * 0.006 && rest(a).distance(rest(c)) < tall * 0.012
    }).map(|i| rest(&all.hits[i])).collect()
}

fn blobs(on: &[bool], n: usize) -> Vec<Vec<usize>> {
    let (mut done, mut out) = (vec![false; on.len()], Vec::new());
    for s in 0..on.len() {
        if !on[s] || done[s] { continue; }
        let (mut blob, mut k) = (vec![s], 0);
        done[s] = true;
        while k < blob.len() {
            let i = blob[k];
            k += 1;
            for (x, y) in [(-1i64, 0i64), (1, 0), (0, -1), (0, 1)] {
                let (a, b) = ((i % n) as i64 + x, (i / n) as i64 + y);
                if a < 0 || b < 0 || a >= n as i64 || b >= n as i64 { continue; }
                let j = b as usize * n + a as usize;
                if on[j] && !done[j] { done[j] = true; blob.push(j); }
            }
        }
        out.push(blob);
    }
    out
}
