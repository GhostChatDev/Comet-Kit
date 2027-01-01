//! Step 1b: closes small holes. Big openings, such as the foot of a skirt, are meant to be there and stay.
use crate::{clean::Net, figure::box_of};
use glam::Vec3;
use std::collections::HashMap;

/// A hole smaller than this part of the figure's size, measured once round its rim, is a mistake.
pub const SMALL: f32 = 0.12;

/// The open rims of a net, each as its points in order.
pub fn rims(idx: &[[u32; 3]]) -> Vec<Vec<u32>> {
    let mut count: HashMap<(u32, u32), i32> = HashMap::new();
    for c in idx { for k in 0..3 { *count.entry((c[k], c[(k + 1) % 3])).or_default() += 1; } }
    // Where a net touches itself an edge can be used several times. Open is what is used more often one way than back;
    // counted like this, every rim closes.
    let mut open: Vec<(u32, u32)> = count.iter().flat_map(|(&(a, b), &n)| (count.get(&(b, a)).copied().unwrap_or(0)..n).map(move |_| (a, b))).collect();
    open.sort_unstable();
    // The rim of a hole runs against the triangles beside it.
    let mut next: HashMap<u32, Vec<u32>> = HashMap::new();
    for &(a, b) in &open { next.entry(b).or_default().push(a); }
    let mut out = Vec::new();
    for &(_, start) in &open {
        let (mut rim, mut at) = (Vec::new(), start);
        while let Some(to) = next.get_mut(&at).and_then(Vec::pop) {
            rim.push(at);
            at = to;
            // Two holes that touch in one point are two rims.
            if let Some(k) = rim.iter().position(|&p| p == at) { out.push(rim.split_off(k)); if rim.is_empty() { break; } }
        }
    }
    out
}

pub fn round(rim: &[u32], pos: &[Vec3]) -> f32 {
    (0..rim.len()).map(|k| pos[rim[k] as usize].distance(pos[rim[(k + 1) % rim.len()] as usize])).sum()
}

pub fn size(pos: &[Vec3]) -> f32 { let (a, b) = box_of(pos.iter().copied()); (b - a).length() }

/// Closes the small holes and says how many there were, and how many big openings stay.
pub fn fill(net: &mut Net) -> (usize, usize) {
    let (limit, mut closed, mut left) = (size(&net.stands) * SMALL, 0, 0);
    for mut rim in rims(&net.idx) {
        if rim.len() < 3 { continue; }
        if round(&rim, &net.stands) > limit { left += 1; continue; }
        closed += 1;
        let middle = rim.iter().map(|&i| net.pos[i as usize]).sum::<Vec3>() / rim.len() as f32;
        let looks = (0..rim.len()).map(|k| (net.pos[rim[k] as usize] - middle).cross(net.pos[rim[(k + 1) % rim.len()] as usize] - middle)).sum::<Vec3>().normalize_or_zero();
        // Cut off the best ear again and again: the roundest triangle that looks outwards.
        while rim.len() > 3 {
            let n = rim.len();
            let ear = |k: usize| [rim[(k + n - 1) % n], rim[k], rim[(k + 1) % n]];
            let good = |k: usize| {
                let p = ear(k).map(|i| net.pos[i as usize]);
                let face = (p[1] - p[0]).cross(p[2] - p[0]);
                let sides = p[0].distance_squared(p[1]) + p[1].distance_squared(p[2]) + p[2].distance_squared(p[0]);
                let round = face.length() / sides.max(1e-20);
                if face.dot(looks) > 0.0 { round } else { -1.0 - round }
            };
            let best = (0..n).max_by(|&a, &b| good(a).total_cmp(&good(b))).unwrap();
            net.idx.push(ear(best));
            rim.remove(best);
        }
        net.idx.push([rim[0], rim[1], rim[2]]);
    }
    (closed, left)
}
