//! What nobody ever sees, needs no triangles: skin under the clothes, the back of an eye, the inside of a shoe.
//! The figure is looked at from all round, at rest and in every frame of every move.
use crate::{draw::{look_if, Eye, NOTHING}, figure::{box_of, Figure}};
use glam::Vec3;
use rayon::prelude::*;

/// Every key of every move, as points in the scene. The first is the figure at rest.
pub fn frames(fig: &Figure) -> Vec<Vec<Vec3>> {
    let Some(rig) = &fig.rig else { return vec![fig.stands.clone()] };
    let mut when: Vec<(usize, f32)> = Vec::new();
    for (m, mv) in rig.moves.iter().enumerate() {
        let mut t: Vec<f32> = mv.tracks.iter().flat_map(|t| t.times.iter().copied()).collect();
        t.sort_unstable_by(f32::total_cmp);
        t.dedup_by(|a, b| (*a - *b).abs() < 1e-4);
        when.extend(t.into_iter().map(|t| (m, t)));
    }
    std::iter::once(fig.stands.clone()).chain(when.par_iter().map(|&(m, t)| rig.pose(&fig.mesh, Some((&rig.moves[m], t)))).collect::<Vec<_>>()).collect()
}

pub struct Seen {
    /// Was it ever seen? Its neighbours count too, so that a rim never shows.
    pub ever: Vec<bool>,
    /// How much of it shows, compared with the other triangles of its size: 0 never, 1 as most do.
    pub much: Vec<f32>,
}

pub fn seen(fig: &Figure, frames: &[Vec<Vec3>], rings: usize) -> Seen {
    let m = &fig.mesh;
    let (low, high) = box_of(fig.stands.iter().copied());
    let tall = high.y - low.y;
    let mut jobs: Vec<(usize, f32, f32, Vec3, f32)> = Vec::new();
    for f in 0..frames.len() {
        let (a, b) = box_of(frames[f].iter().copied());
        let (mid, half) = ((a + b) / 2.0, (b - a).length() / 2.0);
        // Another turn in each frame, so that in the end every place was looked at from everywhere.
        let shift = f as f32 * 17.0;
        for k in 0..8 { jobs.push((f, k as f32 * 45.0 + shift, 0.0, mid, half)); }
        for k in 0..4 { jobs.push((f, k as f32 * 90.0 + shift, 45.0, mid, half)); jobs.push((f, k as f32 * 90.0 + shift, -45.0, mid, half)); }
    }
    // Head and hands are small: at rest they are looked at closely as well.
    let close = |p: Vec3, size: f32, jobs: &mut Vec<_>| for lift in [-60.0, -30.0, 0.0, 30.0, 60.0] { for k in 0..12 { jobs.push((0, k as f32 * 30.0, lift, p, size)); } };
    close(Vec3::new((low.x + high.x) / 2.0, high.y - tall * 0.1, (low.z + high.z) / 2.0), tall * 0.14, &mut jobs);
    for side in [low.x, high.x] {
        let end: Vec<Vec3> = fig.stands.iter().copied().filter(|p| (p.x - side).abs() < tall * 0.08).collect();
        if end.len() > 3 { let (a, b) = box_of(end); close((a + b) / 2.0, tall * 0.08, &mut jobs); }
    }
    let dots = jobs.par_iter().map(|&(f, turn, lift, mid, half)| {
        let mut out = vec![0u32; m.idx.len()];
        for h in look_if(&frames[f], &m.idx, &Eye::from(turn, lift, mid, half, 640), |t, s| fig.solid(t, s)).hits { if h.tri != NOTHING { out[h.tri as usize] += 1; } }
        out
    }).reduce(|| vec![0; m.idx.len()], |mut a, b| { a.iter_mut().zip(b).for_each(|(a, b)| *a += b); a });
    let area = |c: &[u32; 3]| { let p = c.map(|i| fig.stands[i as usize]); (p[1] - p[0]).cross(p[2] - p[0]).length().max(1e-9) };
    let rate: Vec<f32> = m.idx.iter().zip(&dots).map(|(c, &d)| d as f32 / area(c)).collect();
    // What counts as plainly seen: the upper quarter of all that is seen with the same paint.
    let mut plain = vec![1.0f32; fig.paints.len()];
    for (p, v) in plain.iter_mut().enumerate() {
        let mut r: Vec<f32> = rate.iter().zip(&m.paint).filter(|(r, &q)| q as usize == p && **r > 0.0).map(|(r, _)| *r).collect();
        r.sort_unstable_by(f32::total_cmp);
        if let Some(&x) = r.get(r.len() * 3 / 4) { *v = x; }
    }
    let much = rate.iter().zip(&m.paint).map(|(r, &p)| (r / plain[p as usize]).min(1.0)).collect();
    let mut out: Vec<bool> = dots.iter().map(|&d| d > 0).collect();
    let key = |i: u32| m.pos[i as usize].to_array().map(|v| (v * 1e5).round() as i64);
    for _ in 0..rings {
        let mut near: std::collections::HashSet<_> = Default::default();
        for (c, &s) in m.idx.iter().zip(&out) { if s { for &i in c { near.insert(key(i)); } } }
        for (c, s) in m.idx.iter().zip(&mut out) { *s |= c.iter().any(|&i| near.contains(&key(i))); }
    }
    Seen { ever: out, much }
}
