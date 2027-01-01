//! Finds face and hands, so they keep more triangles. With bones, their names say it. Without, the shape does:
//! walking over the skin from the middle of the body, the ends one reaches last are feet, hands and head.
use crate::{clean::Net, figure::box_of, pose::Rig};
use std::collections::BinaryHeap;

pub struct Fine {
    /// For each point: does it belong to a face or a hand?
    pub points: Vec<bool>,
    /// The hands among them. They are small, so they can keep nearly everything.
    pub hands: Vec<bool>,
    pub how: String,
}

const HEAD: [&str; 4] = ["head", "face", "eye", "jaw"];
const HAND: [&str; 7] = ["hand", "finger", "thumb", "index", "middle", "ring", "pinky"];

pub fn fine(net: &Net, rig: Option<&Rig>) -> Fine {
    if let Some(rig) = rig {
        let on = |names: &[&str]| -> Vec<bool> {
            let good = rig.below(|n| names.iter().any(|w| n.contains(w)) && !n.contains("forearm") && !n.contains("string") && !n.contains("spring"));
            net.joints.iter().zip(&net.weights).map(|(j, w)| (0..4).filter(|&k| good[j[k] as usize]).map(|k| w[k]).sum::<f32>() > 0.5).collect()
        };
        let (head, hands) = (on(&HEAD), on(&HAND));
        let points: Vec<bool> = head.iter().zip(&hands).map(|(a, b)| *a || *b).collect();
        if points.contains(&true) { return Fine { points, hands, how: "face and hands found by the names of the bones".into() }; }
    }
    by_shape(net)
}

fn by_shape(net: &Net) -> Fine {
    let n = net.pos.len();
    let (low, high) = box_of(net.stands.iter().copied());
    let (tall, middle) = (high.y - low.y, (low + high) / 2.0);
    let mut roads: Vec<Vec<(u32, f32)>> = vec![Vec::new(); n];
    for c in &net.idx {
        for k in 0..3 { let (a, b) = (c[k], c[(k + 1) % 3]); let d = net.stands[a as usize].distance(net.stands[b as usize]); roads[a as usize].push((b, d)); roads[b as usize].push((a, d)); }
    }
    let walk = |from: &[u32]| {
        let mut far = vec![f32::INFINITY; n];
        let mut todo = BinaryHeap::new();
        for &f in from { far[f as usize] = 0.0; todo.push((std::cmp::Reverse(0u64), f)); }
        while let Some((d, at)) = todo.pop() {
            let here = far[at as usize];
            if d.0 > (here as f64 / tall as f64 * 1e9) as u64 { continue; }
            for &(to, step) in &roads[at as usize] {
                if here + step < far[to as usize] { far[to as usize] = here + step; todo.push((std::cmp::Reverse(((here + step) as f64 / tall as f64 * 1e9) as u64), to)); }
            }
        }
        far
    };
    let used: Vec<bool> = roads.iter().map(|r| !r.is_empty()).collect();
    let Some(start) = (0..n).filter(|&i| used[i]).min_by(|&a, &b| net.stands[a].distance(middle).total_cmp(&net.stands[b].distance(middle))) else { return Fine { points: vec![false; n], hands: vec![false; n], how: String::new() } };
    let (mut from, mut ends) = (vec![start as u32], Vec::new());
    for _ in 0..5 {
        let far = walk(&from);
        let Some(end) = (0..n).filter(|&i| far[i].is_finite()).max_by(|&a, &b| far[a].total_cmp(&far[b])) else { break };
        if far[end] < tall * 0.2 { break; }
        ends.push(end as u32);
        from.push(end as u32);
    }
    let (mut points, mut ends_of) = (vec![false; n], vec![false; n]);
    let (mut heads, mut hands) = (0, 0);
    for &e in &ends {
        let up = (net.stands[e as usize].y - low.y) / tall;
        if up < 0.12 { continue; }
        if up > 0.85 {
            // Hair and hats lie between the top of the head and the face, so here the straight way counts.
            heads += 1;
            for (p, at) in points.iter_mut().zip(&net.stands) { *p |= at.distance(net.stands[e as usize]) < tall * 0.17; }
        } else {
            hands += 1;
            for (p, d) in ends_of.iter_mut().zip(walk(&[e])) { *p |= d < tall * 0.11; }
        }
    }
    for (p, e) in points.iter_mut().zip(&mut ends_of) { *e &= !*p; *p |= *e; }
    Fine { points, hands: ends_of, how: format!("found by shape: {heads} head, {hands} hands or other ends") }
}
