//! Step 1a: joins points that stand in the same place, and removes loose bits that float beside the figure.
use crate::{bvh::Tree, figure::{box_of, Figure}, paint::root};
use glam::Vec3;
use std::collections::HashMap;

/// A net with one point for each place, so neighbours know each other again. No skin places: step 3 makes new ones.
#[derive(Clone, Default)]
pub struct Net {
    pub pos: Vec<Vec3>,
    /// As it stands in the scene (bones at rest); sizes and heights are measured here.
    pub stands: Vec<Vec3>,
    pub nor: Vec<Vec3>,
    pub joints: Vec<[u16; 4]>,
    pub weights: Vec<[f32; 4]>,
    pub idx: Vec<[u32; 3]>,
}

pub struct Cleaned {
    pub net: Net,
    /// The old triangles that stay. Colours and checks look only at these.
    pub kept: Vec<u32>,
    pub loose_bits: usize,
}

/// Numbers for places: two points closer than `step` get the same one. Copies of one point always do, whatever came between.
pub fn same_places(pos: &[Vec3], step: f32) -> (Vec<u32>, usize) {
    let mut cells: HashMap<[i64; 3], Vec<u32>> = HashMap::new();
    let (mut firsts, mut out, mut exact) = (Vec::new(), Vec::with_capacity(pos.len()), HashMap::new());
    for p in pos {
        let bits = (*p + 0.0).to_array().map(f32::to_bits);
        if let Some(&i) = exact.get(&bits) { out.push(i); continue; }
        let cell = (*p / step).floor().to_array().map(|v| v as i64);
        let near = (0..27).find_map(|k| {
            let c = [cell[0] + k % 3 - 1, cell[1] + k / 3 % 3 - 1, cell[2] + k / 9 - 1];
            cells.get(&c)?.iter().copied().find(|&i: &u32| { let q: Vec3 = firsts[i as usize]; q.distance(*p) < step })
        });
        let i = near.unwrap_or_else(|| { firsts.push(*p); let i = firsts.len() as u32 - 1; cells.entry(cell).or_default().push(i); i });
        exact.insert(bits, i);
        out.push(i);
    }
    (out, firsts.len())
}

pub fn clean(fig: &Figure) -> Cleaned {
    let m = &fig.mesh;
    let (low, high) = box_of(m.pos.iter().copied());
    let big = (high - low).length();
    let (same, n) = same_places(&m.pos, big * 1e-5);
    let mut net = Net { pos: vec![Vec3::ZERO; n], stands: vec![Vec3::ZERO; n], nor: vec![Vec3::ZERO; n], ..Default::default() };
    if fig.rig.is_some() { net.joints = vec![[0; 4]; n]; net.weights = vec![[0.0; 4]; n]; }
    for (i, &s) in same.iter().enumerate().rev() {
        let s = s as usize;
        (net.pos[s], net.stands[s]) = (m.pos[i], fig.stands[i]);
        if fig.rig.is_some() { (net.joints[s], net.weights[s]) = (m.joints[i], m.weights[i]); }
    }
    // Big triangles pull the normal more than small ones, and the wish of the file counts when it has one.
    let mut from = Vec::new();
    for (t, c) in m.idx.iter().enumerate() {
        let c2 = c.map(|i| same[i as usize]);
        if c2[0] == c2[1] || c2[1] == c2[2] || c2[0] == c2[2] { continue; }
        let p = c2.map(|i| net.pos[i as usize]);
        let face = (p[1] - p[0]).cross(p[2] - p[0]);
        for k in 0..3 { net.nor[c2[k] as usize] += if fig.smooth { m.nor[c[k] as usize] * face.length() } else { face }; }
        net.idx.push(c2);
        from.push(t as u32);
    }
    net.nor.iter_mut().for_each(|v| *v = v.normalize_or(Vec3::Y));
    let loose = loose(&net);
    let bits: std::collections::HashSet<u32> = loose.iter().flatten().copied().collect();
    let mut t = 0;
    net.idx.retain(|_| { let stay = loose[t].is_none(); t += 1; stay });
    let kept = from.iter().zip(&loose).filter(|(_, l)| l.is_none()).map(|(&f, _)| f).collect();
    Cleaned { net, kept, loose_bits: bits.len() }
}

/// For each triangle the number of its loose bit, or none. A loose bit is small AND floats free: buttons and eyes stay.
fn loose(net: &Net) -> Vec<Option<u32>> {
    let mut up: Vec<u32> = (0..net.pos.len() as u32).collect();
    for c in &net.idx { for k in 1..3 { let (a, b) = (root(&mut up, c[0]), root(&mut up, c[k])); up[a as usize] = b; } }
    let part: Vec<u32> = net.idx.iter().map(|c| root(&mut up, c[0])).collect();
    let mut points: HashMap<u32, Vec<Vec3>> = HashMap::new();
    for (c, p) in net.idx.iter().zip(&part) { points.entry(*p).or_default().extend(c.map(|i| net.stands[i as usize])); }
    let size = |p: &[Vec3]| { let (a, b) = box_of(p.iter().copied()); (b - a).length() };
    let big = points.values().map(|p| size(p)).fold(0.0, f32::max);
    let small = |p: &u32| size(&points[p]) < big * 0.06;
    let body = Tree::new(&net.stands, &net.idx, (0..net.idx.len() as u32).filter(|&t| !small(&part[t as usize])));
    let free: HashMap<u32, bool> = points.iter().map(|(k, p)| {
        let gap = || p.iter().filter_map(|&q| body.near(q, None, 0.0)).map(|n| n.far).fold(f32::INFINITY, f32::min);
        (*k, small(k) && gap() > big * 0.004)
    }).collect();
    part.iter().map(|p| free[p].then_some(*p)).collect()
}
