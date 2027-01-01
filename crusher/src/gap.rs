//! A little room between the layers, so that nothing sticks through when the net gets coarser or the figure moves:
//! what lies under a cloth goes in, and the two sides of a collar go apart.
use crate::{bvh::Tree, figure::Figure, regions::{Part, Part::*}};
use glam::Vec3;
use rayon::prelude::*;
use std::collections::HashMap;

/// Which part covers which: a collar lies over the jacket, both over the trousers, all of them over skin. A sock and
/// a trouser leg cut into each other: there, what is seen stays and what is hidden goes in.
fn outer(p: Part) -> u8 { match p { Face | Hands => 0, Trousers => 2, Jacket => 3, Collar => 4, _ => 9 } }

/// `room` is the gap, as a part of the height of the figure, `much` how well each triangle is seen. Returns how many
/// points moved.
pub fn make_room(fig: &mut Figure, parts: &[Part], much: &[f32], room: f32) -> usize {
    let room = room * fig.tall();
    let m = &fig.mesh;
    let (mut of, mut normal) = (HashMap::<[i64; 3], Part>::new(), HashMap::<[i64; 3], Vec3>::new());
    let key = |p: Vec3| p.to_array().map(|v| (v * 1e5).round() as i64);
    for (c, &p) in m.idx.iter().zip(parts) { for &i in c { of.insert(key(m.pos[i as usize]), p); *normal.entry(key(m.pos[i as usize])).or_default() += m.nor[i as usize]; } }
    let mut shown: HashMap<[i64; 3], f32> = HashMap::new();
    for (c, &v) in m.idx.iter().zip(much) { for &i in c { let e = shown.entry(key(m.pos[i as usize])).or_default(); *e = e.max(v); } }
    let only = |want: Part| Tree::new(&m.pos, &m.idx, (0..parts.len() as u32).filter(|&t| parts[t as usize] == want));
    let (shoes, legs) = (only(Shoes), only(Trousers));
    let over: Vec<Tree> = (0..4).map(|level| Tree::new(&m.pos, &m.idx, (0..parts.len() as u32).filter(|&t| { let o = outer(parts[t as usize]); o > level && o < 9 }))).collect();
    let cloth = Tree::new(&m.pos, &m.idx, (0..parts.len() as u32).filter(|&t| parts[t as usize].cloth()));
    let moves: HashMap<[i64; 3], Vec3> = of.par_iter().filter_map(|(k, &p)| {
        let level = outer(p);
        let (at, n) = (Vec3::from(k.map(|v| v as f32 / 1e5)), normal[k].normalize_or_zero());
        if p == Shoes || p == Trousers {
            let other = if p == Shoes { &legs } else { &shoes };
            if other.search(at, room * 4.0, |_, way| way.dot(n) > 0.3).is_some() { return (shown[k] < 0.2).then_some((*k, -n * room * 2.5)); }
        }
        if level == 9 { return None; }
        let mut by = Vec3::ZERO;
        if level < 4 {
            // Is there a cloth just in front, looking the same way? Then go in until there is room.
            // Skin under a sleeve is never missed: it may go in further.
            let room = if level == 0 { room * 2.5 } else { room };
            if let Some(hit) = over[level as usize].search(at, room * 2.0, |_, way| way.dot(n) > 0.4) {
                let front = (hit.place - at).dot(n);
                if front > -room && front < room && (hit.place - at - n * front).length() < room { by -= n * (room - front).min(room * 1.5); }
            }
        }
        if p == Collar {
            // The other side of the same cloth, just behind: both go half the way.
            if let Some(hit) = cloth.search(at - n * 1e-4, room * 1.5, |_, way| way.dot(n) < -0.4) {
                let back = (at - hit.place).dot(n);
                if back > -room && back < room { by += n * (room - back) * 0.5; }
            }
        }
        (by != Vec3::ZERO).then_some((*k, by))
    }).collect();
    let pos: Vec<Vec3> = m.pos.iter().map(|p| *p + moves.get(&key(*p)).copied().unwrap_or_default()).collect();
    fig.mesh.pos = pos;
    fig.stands = fig.rig.as_ref().map_or_else(|| fig.mesh.pos.clone(), |r| r.pose(&fig.mesh, None));
    moves.len()
}
