//! Step 2: fewer triangles (meshoptimizer). First the body alone, then the head, then the hands a little, each while the others hold still.
use crate::{clean::Net, parts::Fine};
use meshopt::{SimplifyOptions, SimplifyVertex, VertexDataAdapter};
use std::collections::{HashMap, HashSet};

/// The head keeps this part of its triangles and the hands nearly all, as long as they do not eat more than half of all.
const HEAD_KEEP: f32 = 0.8;
const HAND_KEEP: f32 = 0.95;

pub fn thin(net: &mut Net, fine: &Fine, goal: usize) {
    if goal >= net.idx.len() { return; }
    // 0 = body, 1 = head, 2 = hands. A triangle belongs to the finest part it touches.
    let part: Vec<u8> = fine.points.iter().zip(&fine.hands).map(|(&f, &h)| if h { 2 } else { u8::from(f) }).collect();
    let count = |k: u8| net.idx.iter().filter(|c| c.iter().map(|&i| part[i as usize]).max() == Some(k)).count() as f32;
    let (all, head, hands) = (net.idx.len() as f32, count(1), count(2));
    let (goal, plain) = (goal as f32, goal as f32 / all);
    // Hands first: they are small, and a finger that loses its few corners becomes a spike. The head, with all its hair, takes what is left.
    let hand_goal = (hands * HAND_KEEP.max(plain)).min(goal * 0.25).max(hands * plain);
    let head_goal = (head * HEAD_KEEP.max(plain)).min(goal * 0.5 - hand_goal).max(head * plain);
    let body_goal = goal - hand_goal - head_goal;
    for (k, to) in [(0, body_goal + head + hands), (1, body_goal + head_goal + hands), (2, goal)] {
        if to as usize >= net.idx.len() { continue; }
        let lock: Vec<SimplifyVertex> = part.iter().map(|&p| if p == k { SimplifyVertex::None } else { SimplifyVertex::Lock }).collect();
        let bytes: &[u8] = unsafe { std::slice::from_raw_parts(net.pos.as_ptr().cast(), std::mem::size_of_val(net.pos.as_slice())) };
        let points = VertexDataAdapter::new(bytes, 12, 0).expect("points are three floats");
        let nor: Vec<f32> = net.nor.iter().flat_map(|n| n.to_array()).collect();
        let out = meshopt::simplify_with_attributes_and_locks(net.idx.as_flattened(), &points, &nor, &[0.4; 3], 12, &lock, to as usize * 3, 1.0, SimplifyOptions::RegularizeLight, None);
        net.idx = out.chunks_exact(3).map(|c| [c[0], c[1], c[2]]).collect();
    }
    no_folds(net);
    tidy(net);
}

/// Two triangles back to back on the same three corners hold nothing between them. Both go; the net stays closed.
pub fn no_folds(net: &mut Net) {
    let mut seen: HashMap<[u32; 3], [Vec<usize>; 2]> = HashMap::new();
    for (t, c) in net.idx.iter().enumerate() {
        let mut s = *c;
        s.sort_unstable();
        let ahead = [[c[0], c[1], c[2]], [c[1], c[2], c[0]], [c[2], c[0], c[1]]].contains(&s);
        seen.entry(s).or_default()[usize::from(ahead)].push(t);
    }
    // Only pairs that look opposite ways cancel. Two that look the same way are not a fold; without them there would be a hole.
    let gone: HashSet<usize> = seen.values().flat_map(|[a, b]| a.iter().zip(b).flat_map(|(a, b)| [*a, *b])).collect();
    let mut t = 0;
    net.idx.retain(|_| { t += 1; !gone.contains(&(t - 1)) });
}

/// Throws away points that no triangle uses.
pub fn tidy(net: &mut Net) {
    let mut to = vec![u32::MAX; net.pos.len()];
    let mut old = Vec::new();
    for i in net.idx.as_flattened_mut() {
        if to[*i as usize] == u32::MAX { to[*i as usize] = old.len() as u32; old.push(*i as usize); }
        *i = to[*i as usize];
    }
    fn pick<T: Copy>(v: &mut Vec<T>, old: &[usize]) { if !v.is_empty() { *v = old.iter().map(|&i| v[i]).collect(); } }
    pick(&mut net.pos, &old);
    pick(&mut net.stands, &old);
    pick(&mut net.nor, &old);
    pick(&mut net.joints, &old);
    pick(&mut net.weights, &old);
}
