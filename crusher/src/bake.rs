//! Step 4: paints the old colours onto the new skin, and lets them run out into the margin, so no seam shows.
use crate::{bvh::{closest, Tree}, figure::Mesh, paint::Old, picture::{bytes, Picture}, pose::Rig};
use glam::{Vec2, Vec3};
use rayon::prelude::*;

/// Looks across one dot of the new skin. 2 means four looks for each dot.
const SOFT: usize = 2;
/// How many looks a colour is measured past the rim of a piece; further out it is only spread.
const PAST: f32 = 4.0;
const NOBODY: u32 = u32::MAX;

/// `tree` holds the old figure as it stands, `rig` brings the new one to the same place.
pub fn bake(new: &Mesh, rig: Option<&Rig>, old: &Old, tree: &Tree, size: usize, reach: f32) -> Picture {
    let n = size * SOFT;
    let stands = rig.map_or_else(|| new.pos.clone(), |r| r.pose(new, None));
    let flat: Vec<[Vec3; 3]> = new.idx.iter().map(|c| c.map(|i| (new.uv[i as usize] * n as f32).extend(0.0))).collect();
    let (mut owner, mut far) = (vec![NOBODY; n * n], vec![PAST; n * n]);
    for (t, c) in flat.iter().enumerate() {
        let (low, high) = (c[0].min(c[1]).min(c[2]) - PAST, c[0].max(c[1]).max(c[2]) + PAST);
        for y in low.y.max(0.0) as usize..=(high.y.max(0.0) as usize).min(n - 1) {
            for x in low.x.max(0.0) as usize..=(high.x.max(0.0) as usize).min(n - 1) {
                let p = Vec3::new(x as f32 + 0.5, y as f32 + 0.5, 0.0);
                let s = closest(p, c);
                let d = p.distance(c[0] * s[0] + c[1] * s[1] + c[2] * s[2]);
                if d < far[y * n + x] { far[y * n + x] = d; owner[y * n + x] = t as u32; }
            }
        }
    }
    let colours: Vec<Option<Vec3>> = (0..size * size).into_par_iter().map(|i| {
        let (x, y) = (i % size * SOFT, i / size * SOFT);
        let looks: Vec<usize> = (0..SOFT * SOFT).map(|k| (y + k / SOFT) * n + x + k % SOFT).filter(|&k| owner[k] != NOBODY).collect();
        let on = looks.iter().any(|&k| far[k] == 0.0);
        let (mut sum, mut count) = (Vec3::ZERO, 0.0);
        for &k in looks.iter().filter(|&&k| !on || far[k] == 0.0) {
            let t = owner[k] as usize;
            let s = closest(Vec2::new((k % n) as f32 + 0.5, (k / n) as f32 + 0.5).extend(0.0), &flat[t]);
            let p = new.idx[t].map(|i| stands[i as usize]);
            let face = (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero();
            if let Some(hit) = tree.near(p[0] * s[0] + p[1] * s[1] + p[2] * s[2], Some(face), reach) { sum += old.colour(hit.tri, hit.share); count += 1.0; }
        }
        (count > 0.0).then(|| sum / count)
    }).collect();
    Picture { w: size, h: size, dots: spread(colours, size).into_iter().map(bytes).collect() }
}

/// Fills empty dots from smaller and smaller copies of the picture that know only the painted dots.
pub fn spread(full: Vec<Option<Vec3>>, size: usize) -> Vec<Vec3> {
    let mut levels = vec![(full, size)];
    while levels.last().unwrap().1 > 1 {
        let (last, n) = levels.last().unwrap();
        let half = n.div_ceil(2);
        let next = (0..half * half).map(|i| {
            let (x, y) = (i % half * 2, i / half * 2);
            let have: Vec<Vec3> = [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)].into_iter().filter(|&(x, y)| x < *n && y < *n).filter_map(|(x, y)| last[y * n + x]).collect();
            (!have.is_empty()).then(|| have.iter().sum::<Vec3>() / have.len() as f32)
        }).collect();
        levels.push((next, half));
    }
    let (top, mut n) = levels.pop().unwrap();
    let mut done: Vec<Vec3> = top.into_iter().map(|c| c.unwrap_or(Vec3::ONE)).collect();
    while let Some((level, wide)) = levels.pop() {
        done = level.iter().enumerate().map(|(i, c)| c.unwrap_or_else(|| done[i / wide / 2 * n + i % wide / 2])).collect();
        n = wide;
    }
    done
}
