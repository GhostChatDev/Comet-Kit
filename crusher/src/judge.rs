//! Measures a light figure against the original, part by part and in every frame of every move. Nothing here knows how the file was made.
use crate::{bvh::Tree, draw::{AsCard, Eye, View, NOTHING}, faults::{around, solid_look, through, Pair, Tones, DARKER, STRONG}, figure::{box_of, Figure}, picture::seen as eye_sees, regions::{Part, PARTS}, relief::read, seen::frames};
use glam::Vec3;
use rayon::prelude::*;
use std::collections::HashMap;

pub struct Verdict {
    pub outline: (f32, usize),
    /// For each part: dots compared, dots that differ strongly, and small dark specks.
    pub colour: HashMap<Part, (usize, usize, usize)>,
    pub specks_at: Vec<(Part, usize, usize, usize)>,
    /// Specks from 16 other directions, a little from above and below.
    pub specks_fresh: usize,
    /// Patches of a wrong colour, seen from all 32 directions: a few dots that show another part's colour.
    pub patches: usize,
    /// Frames, and the worst number of skin dots that stick through clothes: in the original and in the new one.
    pub through: (usize, usize, usize),
    /// Where the skin came through most: frame, direction, and the place at rest.
    pub through_at: Vec<(usize, usize, Vec3)>,
    pub outline_moving: f32,
}

const DIRECTIONS: usize = 16;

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
            // The place says more than the colour: a collar and the neck in it are only millimetres apart.
            Some((hit.far / size * 200.0 + there.distance(own) / 255.0, *part))
        }).min_by(|a, b| a.0.total_cmp(&b.0)).map_or(Part::Jacket, |a| a.1)
    }).collect()
}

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
        let v = Pair::new(original, parts, file, &card, eye);
        let mut count: HashMap<Part, (usize, usize)> = HashMap::new();
        for i in 0..n * n {
            let (Some((part, w)), Some(c)) = (v.was[i], v.is[i]) else { continue };
            let e = count.entry(part).or_default();
            e.0 += 1;
            // A line may lie one dot to the side: that is not another colour.
            if (w - c).abs().max_element() > STRONG && around(i, n, 2).filter_map(|k| v.was[k]).all(|(_, w)| (w - c).abs().max_element() > STRONG) { e.1 += 1; }
        }
        let specks = v.specks(DARKER).into_iter().map(|b| (v.was[b[0]].unwrap().0, side, b[0] % n, b[0] / n)).collect::<Vec<_>>();
        (overlap(&v.a, &v.b), count, specks, v.patches(STRONG).len())
    }).collect();
    let mut colour: HashMap<Part, (usize, usize, usize)> = HashMap::new();
    let mut specks_at = Vec::new();
    for (_, count, specks, _) in &sides {
        for (p, c) in count { let e = colour.entry(*p).or_default(); e.0 += c.0; e.1 += c.1; }
        for s in specks { colour.entry(s.0).or_default().2 += 1; specks_at.push(*s); }
    }
    // Directions that were never used to mend anything.
    let fresh = (0..DIRECTIONS).into_par_iter().map(|k| Pair::new(original, parts, file, &card, &Eye::from(k as f32 * 22.5 + 5.6, if k % 2 == 0 { 8.0 } else { -8.0 }, mid, half, n))).map(|v| (v.specks(DARKER).len(), v.patches(STRONG).len())).reduce(|| (0, 0), |a, b| (a.0 + b.0, a.1 + b.1));
    let outline = sides.iter().enumerate().map(|(k, s)| (s.0, k)).min_by(|a, b| a.0.total_cmp(&b.0)).unwrap();

    let (own, tones) = (parts_of(original, parts, file), Tones::of(original, parts));
    let (was, is) = (frames(original), frames(file));
    let moving: Vec<(usize, usize, f32, Vec<(usize, Vec3)>)> = was.par_iter().zip(&is).map(|(a, b)| {
        let (low, high) = box_of(a.iter().copied());
        let (mut x, mut y, mut line, mut at) = (0, 0, 1.0f32, Vec::new());
        for k in 0..8 {
            let eye = Eye::from(k as f32 * 45.0, 0.0, (low + high) / 2.0, (high - low).length() / 2.0, 640);
            let (va, vb) = (solid_look(original, a, &eye), solid_look(file, b, &eye));
            line = line.min(overlap(&va, &vb));
            x = x.max(through(original, a, parts, &tones, &eye, 0.0).len());
            let new = through(file, b, &own, &tones, &eye, 0.0);
            y = y.max(new.len());
            at.extend(new.first().map(|p| (k, p.rest)));
        }
        (x, y, line, at)
    }).collect();
    Verdict { outline, colour, specks_at, specks_fresh: fresh.0, patches: fresh.1 + sides.iter().map(|s| s.3).sum::<usize>(), through: (moving.len(), moving.iter().map(|m| m.0).max().unwrap_or(0), moving.iter().map(|m| m.1).max().unwrap_or(0)), through_at: moving.iter().enumerate().flat_map(|(f, m)| m.3.iter().map(move |&(k, p)| (f, k, p))).collect(), outline_moving: moving.iter().map(|m| m.2).fold(1.0, f32::min) }
}
