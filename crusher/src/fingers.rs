//! Counts the fingers of a figure. Each finger is cut across at several places between knuckle and tip: every cut must be
//! a closed ring of its own, with five sides or more, and not made of another finger.
use crate::figure::Figure;
use glam::Vec3;
use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct Finger { pub name: String, pub sides: usize, pub rings: usize, pub round: bool, pub alone: bool }

impl Finger { pub fn good(&self) -> bool { self.alone && self.sides >= 5 && self.rings >= 3 && self.round } }

const NAMES: [&str; 5] = ["thumb", "index", "middle", "ring", "little"];

/// The fingers of the left and of the right hand. They are found by the names of their bones.
pub fn fingers(fig: &Figure) -> [Vec<Finger>; 2] {
    let Some(rig) = &fig.rig else { return Default::default() };
    let m = &fig.mesh;
    let at = rig.joints_at();
    let key = |i: u32| m.pos[i as usize].to_array().map(|v| (v * 1e5).round() as i64);
    // Which bone each point follows most.
    let main: Vec<usize> = (0..m.pos.len()).map(|i| m.joints[i][(0..4).max_by(|&a, &b| m.weights[i][a].total_cmp(&m.weights[i][b])).unwrap()] as usize).collect();
    ["_l", "_r"].map(|side| NAMES.iter().filter_map(|name| {
        let bone = |n: String| rig.names.iter().position(|b| b.to_lowercase() == n);
        let (a, b) = (bone(format!("{name}{side}"))?, bone(format!("{name}2{side}"))?);
        let own = |i: u32| main[i as usize] == a || main[i as usize] == b;
        let others: Vec<usize> = rig.names.iter().enumerate().filter(|(k, n)| *k != a && *k != b && NAMES.iter().any(|f| n.to_lowercase().starts_with(f))).map(|(k, _)| k).collect();
        let (knuckle, bend) = (at[a], at[b]);
        let way = (bend - knuckle).normalize_or_zero();
        let tip = m.idx.iter().flatten().filter(|&&i| main[i as usize] == b).map(|&i| m.pos[i as usize]).max_by(|p, q| (*p - bend).dot(way).total_cmp(&(*q - bend).dot(way)))?;
        // Along the finger: from the knuckle over the bend to the tip, 0 to 1.
        let along = [knuckle, bend, tip];
        let long = knuckle.distance(bend) + bend.distance(tip);
        let place = |t: f32| { let (s, first) = (t * long, knuckle.distance(bend)); if s < first { (along[0].lerp(along[1], s / first), way) } else { let w = (tip - bend).normalize_or_zero(); (bend + w * (s - first), w) } };
        let (mut sides, mut alone) = (usize::MAX, true);
        let mut wide = Vec::new();
        // The thumb is free of the palm only further out.
        for t in if *name == "thumb" { [0.68, 0.76, 0.84, 0.92] } else { [0.45, 0.6, 0.75, 0.88] } {
            let (p, w) = place(t);
            match ring(fig, p, w, long * 0.3, &key) {
                Some((n, size, touched)) => { sides = sides.min(n); wide.push(size); if touched.iter().filter(|&&i| others.contains(&main[i as usize])).count() * 3 > touched.len() { alone = false; } }
                None => { sides = 0; alone = false; }
            }
        }
        // Rings of points to bend at: how many different places along the finger hold four points or more.
        let mut places: Vec<(f32, [i64; 3])> = m.idx.iter().flatten().filter(|&&i| own(i)).map(|&i| ((m.pos[i as usize] - knuckle).dot((tip - knuckle).normalize_or_zero()) / long, key(i))).collect();
        places.sort_by(|a, b| a.0.total_cmp(&b.0));
        places.dedup_by_key(|p| p.1);
        let rings = (0..9).filter(|k| { let (a, b) = (0.1 + *k as f32 * 0.1, 0.2 + *k as f32 * 0.1); places.iter().filter(|p| p.0 >= a && p.0 < b).count() >= 4 }).count();
        // A round tip: near its end it is still more than 4 tenths as wide as in the middle.
        let round = wide.len() == 4 && wide[3] > wide[1] * 0.4;
        Some(Finger { name: name.to_string(), sides: if sides == usize::MAX { 0 } else { sides }, rings, round, alone })
    }).collect())
}

/// Cuts the net across at `p`. Gives the sides of the closed ring round `p`, its width, and the points beside it.
fn ring(fig: &Figure, p: Vec3, way: Vec3, reach: f32, key: &impl Fn(u32) -> [i64; 3]) -> Option<(usize, f32, Vec<u32>)> {
    let m = &fig.mesh;
    type Edge = ([i64; 3], [i64; 3]);
    let mut next: HashMap<Edge, Vec<(Edge, Vec3, [u32; 3])>> = HashMap::new();
    let mut start: Option<(f32, Edge)> = None;
    for c in &m.idx {
        let q = c.map(|i| m.pos[i as usize]);
        if q.iter().all(|v| v.distance(p) > reach) { continue; }
        let d = q.map(|v| (v - p).dot(way));
        let cut: Vec<(Edge, Vec3)> = (0..3).filter(|&k| (d[k] > 0.0) != (d[(k + 1) % 3] > 0.0)).map(|k| {
            let (a, b) = (k, (k + 1) % 3);
            let (x, y) = (key(c[a]), key(c[b]));
            ((x.min(y), x.max(y)), q[a].lerp(q[b], d[a] / (d[a] - d[b])))
        }).collect();
        if cut.len() != 2 { continue; }
        next.entry(cut[0].0).or_default().push((cut[1].0, cut[1].1, *c));
        next.entry(cut[1].0).or_default().push((cut[0].0, cut[0].1, *c));
        let far = cut[0].1.distance(p);
        if start.is_none_or(|s| far < s.0) { start = Some((far, cut[0].0)); }
    }
    let first = start?.1;
    let (mut at, mut before, mut points, mut beside) = (first, None, Vec::new(), Vec::new());
    for _ in 0..400 {
        let step = next.get(&at)?.iter().find(|s| Some(s.0) != before)?;
        points.push(step.1);
        beside.extend(step.2);
        (before, at) = (Some(at), step.0);
        if at == first { break; }
    }
    if at != first || points.len() < 3 { return None; }
    let middle = points.iter().sum::<Vec3>() / points.len() as f32;
    let wide = points.iter().map(|q| q.distance(middle)).sum::<f32>() / points.len() as f32 * 2.0;
    // Sides that run straight on count as one.
    let n = points.len();
    let sides = (0..n).filter(|&k| { let (a, b, c) = (points[(k + n - 1) % n], points[k], points[(k + 1) % n]); (b - a).normalize_or_zero().dot((c - b).normalize_or_zero()) < 0.985 }).count();
    Some((sides, wide, beside))
}
