//! Step 2: fewer triangles (meshoptimizer). First the body alone, then face and hands a little, each while the other holds still.
use crate::clean::Net;
use meshopt::{SimplifyOptions, SimplifyVertex, VertexDataAdapter};
use std::collections::{HashMap, HashSet};

/// Face and hands keep this part of their triangles, as long as they do not eat more than half of all.
const FINE_KEEP: f32 = 0.8;

pub fn thin(net: &mut Net, fine: &[bool], goal: usize) {
    let is_fine = |c: &[u32; 3]| c.iter().any(|&i| fine[i as usize]);
    let count = net.idx.iter().filter(|c| is_fine(c)).count();
    if goal >= net.idx.len() { return; }
    let plain = goal as f32 / net.idx.len() as f32;
    let fine_goal = (count as f32 * FINE_KEEP.max(plain)).min(goal as f32 * 0.5).max(count as f32 * plain);
    let body_goal = goal as f32 - fine_goal;
    for (part, to) in [(false, body_goal + count as f32), (true, goal as f32)] {
        if to as usize >= net.idx.len() { continue; }
        let lock: Vec<SimplifyVertex> = fine.iter().map(|&f| if f == part { SimplifyVertex::None } else { SimplifyVertex::Lock }).collect();
        let bytes: &[u8] = unsafe { std::slice::from_raw_parts(net.pos.as_ptr().cast(), std::mem::size_of_val(net.pos.as_slice())) };
        let points = VertexDataAdapter::new(bytes, 12, 0).expect("points are three floats");
        let nor: Vec<f32> = net.nor.iter().flat_map(|n| n.to_array()).collect();
        let flat = net.idx.as_flattened();
        let out = meshopt::simplify_with_attributes_and_locks(flat, &points, &nor, &[0.4; 3], 12, &lock, to as usize * 3, 1.0, SimplifyOptions::RegularizeLight, None);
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
