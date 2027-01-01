//! Finds the closest place on a figure, fast: boxes inside boxes.
use glam::Vec3;

pub struct Tree {
    nodes: Vec<Node>,
    tris: Vec<([Vec3; 3], Vec3, u32)>,
}

struct Node { low: Vec3, high: Vec3, from: u32, count: u32, right: u32 }

#[derive(Clone, Copy, Debug)]
pub struct Near {
    pub tri: u32,
    /// How much of each corner.
    pub share: [f32; 3],
    pub place: Vec3,
    pub far: f32,
}

impl Tree {
    /// `which`: the triangles that count; the answer gives their own numbers back.
    pub fn new(pos: &[Vec3], idx: &[[u32; 3]], which: impl Iterator<Item = u32>) -> Tree {
        let mut tris: Vec<_> = which.map(|t| {
            let p = idx[t as usize].map(|i| pos[i as usize]);
            (p, (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero(), t)
        }).collect();
        let mut nodes = Vec::new();
        let n = tris.len();
        if n > 0 { build(&mut nodes, &mut tris, 0, n); }
        Tree { nodes, tris }
    }

    /// The closest place. With `facing`, only triangles that look the same way; if none is within `reach`, any triangle.
    pub fn near(&self, p: Vec3, facing: Option<Vec3>, reach: f32) -> Option<Near> {
        if let Some(n) = facing {
            let hit = self.search(p, reach, |_, face| face.dot(n) > 0.25);
            if hit.is_some() { return hit; }
        }
        self.search(p, f32::INFINITY, |_, _| true)
    }

    /// The first triangle a ray meets, looking against it, at most `long` away.
    pub fn ray(&self, from: Vec3, way: Vec3, long: f32) -> Option<Near> {
        let (mut best, mut limit, inv) = (None, long, way.recip());
        let mut todo = vec![0usize; usize::from(!self.nodes.is_empty())];
        while let Some(at) = todo.pop() {
            let n = &self.nodes[at];
            let (a, b) = ((n.low - from) * inv, (n.high - from) * inv);
            let (enter, leave) = (a.min(b).max_element(), a.max(b).min_element());
            if leave < enter.max(0.0) || enter > limit { continue; }
            if n.count == 0 { todo.extend([at + 1, n.right as usize]); continue; }
            for (c, face, t) in &self.tris[n.from as usize..(n.from + n.count) as usize] {
                let down = face.dot(way);
                if down > -1e-6 { continue; }
                let far = (c[0] - from).dot(*face) / down;
                if far < 0.0 || far >= limit { continue; }
                let p = from + way * far;
                let share = closest(p, c);
                let place = c[0] * share[0] + c[1] * share[1] + c[2] * share[2];
                if place.distance(p) < 1e-5 { limit = far; best = Some(Near { tri: *t, share, place, far }); }
            }
        }
        best
    }

    /// The closest place on a triangle that fits; it is asked with its number and the way it looks.
    pub fn search(&self, p: Vec3, reach: f32, fits: impl Fn(u32, Vec3) -> bool) -> Option<Near> {
        let (mut best, mut limit) = (None, reach * reach);
        let mut todo = [0u32; 64];
        let mut n = usize::from(!self.nodes.is_empty());
        while n > 0 {
            n -= 1;
            let at = todo[n] as usize;
            let node = &self.nodes[at];
            if gap(node, p) >= limit { continue; }
            if node.count == 0 {
                let (a, b) = (at as u32 + 1, node.right);
                let a_first = gap(&self.nodes[a as usize], p) < gap(&self.nodes[b as usize], p);
                (todo[n], todo[n + 1]) = if a_first { (b, a) } else { (a, b) };
                n += 2;
                continue;
            }
            for (c, face, t) in &self.tris[node.from as usize..(node.from + node.count) as usize] {
                if !fits(*t, *face) { continue; }
                let share = closest(p, c);
                let place = c[0] * share[0] + c[1] * share[1] + c[2] * share[2];
                let d = place.distance_squared(p);
                if d < limit { limit = d; best = Some(Near { tri: *t, share, place, far: d.sqrt() }); }
            }
        }
        best
    }
}

fn gap(n: &Node, p: Vec3) -> f32 {
    p.clamp(n.low, n.high).distance_squared(p)
}

fn build(nodes: &mut Vec<Node>, tris: &mut [([Vec3; 3], Vec3, u32)], from: usize, to: usize) {
    let (mut low, mut high, mut ml, mut mh) = (Vec3::INFINITY, Vec3::NEG_INFINITY, Vec3::INFINITY, Vec3::NEG_INFINITY);
    for (c, ..) in &tris[from..to] {
        for p in c { low = low.min(*p); high = high.max(*p); }
        let m = c[0] + c[1] + c[2];
        ml = ml.min(m); mh = mh.max(m);
    }
    let me = nodes.len();
    let leaf = to - from <= 4;
    nodes.push(Node { low, high, from: from as u32, count: if leaf { (to - from) as u32 } else { 0 }, right: 0 });
    if leaf { return; }
    let axis = (mh - ml).max_position();
    let half = (to - from) / 2;
    tris[from..to].select_nth_unstable_by(half, |a, b| {
        let m = |t: &([Vec3; 3], Vec3, u32)| t.0[0][axis] + t.0[1][axis] + t.0[2][axis];
        m(a).total_cmp(&m(b))
    });
    build(nodes, tris, from, from + half);
    nodes[me].right = nodes.len() as u32;
    build(nodes, tris, from + half, to);
}

/// The shares of the three corners at the place of a triangle closest to `p` (after Ericson, Real-Time Collision Detection).
pub fn closest(p: Vec3, [a, b, c]: &[Vec3; 3]) -> [f32; 3] {
    let (ab, ac, ap) = (*b - *a, *c - *a, p - *a);
    let (d1, d2) = (ab.dot(ap), ac.dot(ap));
    if d1 <= 0.0 && d2 <= 0.0 { return [1.0, 0.0, 0.0]; }
    let bp = p - *b;
    let (d3, d4) = (ab.dot(bp), ac.dot(bp));
    if d3 >= 0.0 && d4 <= d3 { return [0.0, 1.0, 0.0]; }
    let vc = d1 * d4 - d3 * d2;
    if vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0 { let v = d1 / (d1 - d3); return [1.0 - v, v, 0.0]; }
    let cp = p - *c;
    let (d5, d6) = (ab.dot(cp), ac.dot(cp));
    if d6 >= 0.0 && d5 <= d6 { return [0.0, 0.0, 1.0]; }
    let vb = d5 * d2 - d1 * d6;
    if vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0 { let w = d2 / (d2 - d6); return [1.0 - w, 0.0, w]; }
    let va = d3 * d6 - d5 * d4;
    if va <= 0.0 && d4 - d3 >= 0.0 && d5 - d6 >= 0.0 { let w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0.0, 1.0 - w, w]; }
    let sum = 1.0 / (va + vb + vc);
    [va * sum, vb * sum, vc * sum]
}
