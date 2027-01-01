//! Keeps skin under the clothes. A gap everywhere would do harm: the wrist would shrink and the dark inside of the cuff
//! show beside it. So skin goes in only where it is seen to come through.
use crate::{atlas::Tri, draw::Eye, faults::{through, Tones}, figure::{box_of, Figure}, regions::Part, seen::frames};
use glam::Vec3;
use rayon::prelude::*;
use std::collections::HashMap;

/// Looks at the light figure in every frame of every move from 16 sides, and where skin comes through a cloth, or nearly
/// does, pushes it in by just that much. Gives how many points were moved.
pub fn tuck_in(fig: &mut Figure, tris: &[Tri], tones: &Tones) -> usize {
    let tall = fig.tall();
    // One millimetre of room, and never further than 9: an arm must not look thin.
    let (room, most) = (tall * 0.0006, tall * 0.005);
    let parts: Vec<Part> = tris.iter().map(|t| t.2).collect();
    let key = |p: Vec3| p.to_array().map(|v| (v * 1e6).round() as i64);
    let was = fig.mesh.pos.clone();
    let (mut moved, mut look) = (std::collections::HashSet::new(), Vec::<(usize, usize)>::new());
    for _ in 0..12 {
        let mut now = fig.clone();
        (now.mesh.idx, now.mesh.paint) = tris.iter().map(|t| (t.0, t.1)).unzip();
        let (m, pos) = (&now.mesh, frames(&now));
        let all = look.is_empty();
        if all { look = (0..pos.len()).flat_map(|f| (0..16).map(move |k| (f, k))).collect(); }
        let found: Vec<((usize, usize), [u32; 3], [f32; 3], f32)> = look.par_iter().flat_map_iter(|&(f, k)| {
            let (low, high) = box_of(m.idx.iter().flatten().map(|&i| pos[f][i as usize]));
            through(&now, &pos[f], &parts, tones, &Eye::from(k as f32 * 22.5, 0.0, (low + high) / 2.0, (high - low).length() / 2.0, 640), room).into_iter().map(|o| ((f, k), m.idx[o.hit.tri as usize], o.hit.share, o.by)).collect::<Vec<_>>()
        }).collect();
        // First only the views that showed something; when they are clean, all of them once more.
        look = found.iter().map(|f| f.0).collect::<std::collections::BTreeSet<_>>().into_iter().collect();
        if found.is_empty() { if all { break; } continue; }
        // The place must go in by as much as it stands out, and a little more. The corner next to it goes furthest, one
        // far off in plain sight hardly moves: that is the smallest move of all three that will do.
        let mut by: HashMap<[i64; 3], f32> = HashMap::new();
        for (_, c, share, out) in found {
            let all: f32 = share.iter().map(|s| s * s).sum();
            for k in 0..3 { let e = by.entry(key(m.pos[c[k] as usize])).or_default(); *e = e.max((out + room * 1.5) * share[k] / all); }
        }
        let mut way: HashMap<[i64; 3], Vec3> = HashMap::new();
        for &i in m.idx.iter().flatten() { let k = key(m.pos[i as usize]); if by.contains_key(&k) { *way.entry(k).or_default() += m.nor[i as usize]; } }
        for (i, p) in fig.mesh.pos.iter_mut().enumerate() {
            let k = key(*p);
            let (Some(b), Some(w)) = (by.get(&k), way.get(&k)) else { continue };
            let to = *p - w.normalize_or_zero() * b.max(0.0);
            *p = was[i] + (to - was[i]).clamp_length_max(most);
            moved.insert(i);
        }
        fig.stands = fig.rig.as_ref().map_or_else(|| fig.mesh.pos.clone(), |r| r.pose(&fig.mesh, None));
    }
    moved.len()
}
