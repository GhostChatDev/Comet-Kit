//! Shares the triangles out by what the eye sees, and thins each part on its own. Open edges keep their line.
use crate::{figure::Figure, regions::{Part, PARTS, SHARES}};
use glam::Vec3;
use meshopt::{SimplifyOptions, SimplifyVertex, VertexDataAdapter};
use std::collections::HashMap;

/// Folds and hems are held still when their points are fewer than this many in a hundred triangles of the part.
const LINES: usize = 45;

/// How many triangles each part may keep. What one part does not need, the others get.
pub fn budget(have: &HashMap<Part, usize>, goal: usize, fixed: &HashMap<Part, usize>) -> HashMap<Part, usize> {
    let of = |g: usize| PARTS.iter().filter(move |p| p.share() == g);
    let most = |g: usize| of(g).map(|p| fixed.get(p).or(have.get(p)).copied().unwrap_or(0)).sum::<usize>() as f32;
    let mut room = [0.0f32; SHARES.len()];
    let mut left = goal as f32;
    loop {
        let open: f32 = (0..room.len()).filter(|&g| room[g] < most(g)).map(|g| SHARES[g].1).sum();
        if left < 1.0 || open == 0.0 { break; }
        let give = left;
        for g in 0..room.len() {
            if room[g] >= most(g) { continue; }
            let more = (give * SHARES[g].1 / open).min(most(g) - room[g]);
            room[g] += more;
            left -= more;
        }
    }
    let mut out = HashMap::new();
    for (g, room) in room.iter().enumerate() {
        let set: usize = of(g).filter_map(|p| fixed.get(p)).sum();
        // Small parts need more than their size says: an eye must stay round.
        let say = |p: &Part| (have.get(p).copied().unwrap_or(0) as f32).powf(0.8) * match p { Part::Brows => 0.4, Part::Collar => 1.3, Part::Jacket => 1.15, Part::Trousers => 0.85, _ => 1.0 };
        let all: f32 = of(g).filter(|p| !fixed.contains_key(p)).map(say).sum();
        for p in of(g) { let n = match fixed.get(p) { Some(&n) => n, None => ((room - set as f32).max(0.0) * say(p) / all.max(1.0)) as usize }; out.insert(*p, n.min(have.get(p).copied().unwrap_or(0).max(fixed.get(p).copied().unwrap_or(0)))); }
    }
    out
}

/// Laces, eyelets and other small things on a shoe. In a light figure they are not worth their triangles: they are
/// painted onto the shoe instead, relief and all. Gives the triangles that stay.
pub fn without_trimmings(fig: &Figure, tris: &[[u32; 3]]) -> Vec<bool> {
    let m = &fig.mesh;
    let key = |i: u32| m.pos[i as usize].to_array().map(|v| (v * 1e5).round() as i64);
    let mut number: HashMap<[i64; 3], u32> = HashMap::new();
    let c: Vec<[u32; 3]> = tris.iter().map(|c| c.map(|i| { let n = number.len() as u32; *number.entry(key(i)).or_insert(n) })).collect();
    let mut up: Vec<u32> = (0..number.len() as u32).collect();
    for c in &c { for k in 1..3 { let (a, b) = (crate::paint::root(&mut up, c[0]), crate::paint::root(&mut up, c[k])); up[a as usize] = b; } }
    let part: Vec<u32> = c.iter().map(|c| crate::paint::root(&mut up, c[0])).collect();
    let mut area: HashMap<u32, f32> = HashMap::new();
    for (t, p) in tris.iter().zip(&part) { let p3 = t.map(|i| m.pos[i as usize]); *area.entry(*p).or_default() += (p3[1] - p3[0]).cross(p3[2] - p3[0]).length(); }
    let most = area.values().copied().fold(0.0, f32::max);
    part.iter().map(|p| area[p] > most * 0.12).collect()
}

/// Thins one part. The points stay points of the old figure, so their skin places, normals and bones stay true.
/// `much` says how much each triangle is seen; what hardly shows goes first. The points in `hold` must stay.
pub fn thin_part(fig: &Figure, tris: &[[u32; 3]], much: &[f32], hold: &[bool], part: Part, goal: usize) -> Vec<[u32; 3]> {
    if goal >= tris.len() || tris.is_empty() { return tris.to_vec(); }
    let m = &fig.mesh;
    let mut to: HashMap<u32, u32> = HashMap::new();
    let mut from = Vec::new();
    let idx: Vec<u32> = tris.iter().flatten().map(|&i| *to.entry(i).or_insert_with(|| { from.push(i); from.len() as u32 - 1 })).collect();
    let pos: Vec<Vec3> = from.iter().map(|&i| m.pos[i as usize]).collect();
    // Where the skin lies on its picture counts too, or the pattern would swim.
    let (bend, skin) = match part { Part::Face => (0.8, 2.0), Part::Jacket | Part::Collar | Part::Trousers => (0.4, 4.0), Part::Hair => (0.5, 0.5), _ => (0.5, 1.0) };
    // Lips, lids and the rim of a nail are lines of colour: in a face they count as well.
    let tint = if part == Part::Face { 0.35 } else { 0.0 };
    let (weights, mut more) = ([bend, bend, bend, skin, skin, tint, tint, tint], Vec::new());
    let paint = colours(fig, tris, &from, tint > 0.0);
    for (k, &i) in from.iter().enumerate() { more.extend(m.nor[i as usize].to_array()); more.extend(m.uv[i as usize].to_array()); more.extend(paint[k].to_array()); }
    // A joint bends: where a point follows two bones, rings are needed.
    let joint = |i: u32| m.weights.get(i as usize).is_some_and(|w| w.iter().fold(0.0f32, |a, &b| a.max(b)) < 0.8);
    // The fold of a cuff or a collar is its line, although no edge is open there.
    let fold = folds(&pos, &idx, part.cloth());
    // So is the line where a thing goes under another one: a hem over a sock, a collar and its lining.
    let (mut most, mut least) = (vec![0.0f32; from.len()], vec![1.0f32; from.len()]);
    for (c, &v) in idx.chunks_exact(3).zip(much) { for &i in c { let i = i as usize; most[i] = most[i].max(v); least[i] = least[i].min(v); } }
    let under = |k: usize| part != Part::Hair && most[k] > 0.3 && least[k] < 0.1;
    // Where there are triangles enough these lines are held still, else they only come first.
    let line: Vec<bool> = (0..from.len()).map(|k| fold[k] || under(k)).collect();
    let held = part.cloth() && line.iter().filter(|l| **l).count() < goal * LINES / 100;
    let lock: Vec<SimplifyVertex> = from.iter().zip(&line).map(|(&i, &l)| if l && held || hold[i as usize] { SimplifyVertex::Lock } else if l || joint(i) { SimplifyVertex::Priority } else { SimplifyVertex::None }).collect();
    let bytes: &[u8] = unsafe { std::slice::from_raw_parts(pos.as_ptr().cast(), std::mem::size_of_val(pos.as_slice())) };
    let points = VertexDataAdapter::new(bytes, 12, 0).expect("points are three floats");
    let mut options = SimplifyOptions::RegularizeLight;
    // Collar, hem, cuffs and neck keep their line.
    if part.cloth() || part == Part::Face || part == Part::Hands { options |= SimplifyOptions::LockBorder; }
    let hardly: Vec<bool> = most.iter().map(|&m| m < 0.12).collect();
    let dim = idx.chunks_exact(3).filter(|c| c.iter().all(|&i| hardly[i as usize])).count();
    let keep = goal as f32 / tris.len() as f32;
    let first = tris.len() - dim + (dim as f32 * keep * 0.35) as usize;
    let idx = if first > goal && dim > 20 {
        let still: Vec<SimplifyVertex> = hardly.iter().zip(&from).map(|(&h, &i)| if h && !hold[i as usize] { SimplifyVertex::None } else { SimplifyVertex::Lock }).collect();
        meshopt::simplify_with_attributes_and_locks(&idx, &points, &more, &weights, 32, &still, first * 3, 0.05, options, None)
    } else { idx };
    // The first step may have gone below the goal already, and the library stops the program when asked for more than there is.
    let aim = (goal * 3).min(idx.len());
    let mut out = meshopt::simplify_with_attributes_and_locks(&idx, &points, &more, &weights, 32, &lock, aim, 0.1, options, None);
    if out.len() / 3 > goal * 11 / 10 {
        // The pieces of skin on the picture hold it back. Their seams may then move along, the open edges still not.
        out = meshopt::simplify_with_attributes_and_locks(&idx, &points, &more, &weights, 32, &lock, aim, 0.1, options | SimplifyOptions::Permissive, None);
    }
    out.chunks_exact(3).map(|c| [0, 1, 2].map(|k| from[c[k] as usize])).collect()
}

/// Points where the net bends sharply, more than 50 degrees from one triangle to the next.
fn folds(pos: &[Vec3], idx: &[u32], wanted: bool) -> Vec<bool> {
    let key = |i: u32| pos[i as usize].to_array().map(|v| (v * 1e5).round() as i64);
    let mut sides: HashMap<_, Vec3> = HashMap::new();
    let mut sharp = std::collections::HashSet::new();
    for c in idx.chunks_exact(3).filter(|_| wanted) {
        let p = [0, 1, 2].map(|k| pos[c[k] as usize]);
        let way = (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero();
        for k in 0..3 {
            let (a, b) = (key(c[k]), key(c[(k + 1) % 3]));
            if let Some(o) = sides.insert((a.min(b), a.max(b)), way) { if o.dot(way) < 0.64 { sharp.insert(a); sharp.insert(b); } }
        }
    }
    (0..pos.len() as u32).map(|i| sharp.contains(&key(i))).collect()
}

/// The colour at each point, 0 to 1 as the eye sees it.
fn colours(fig: &Figure, tris: &[[u32; 3]], from: &[u32], wanted: bool) -> Vec<Vec3> {
    if !wanted { return vec![Vec3::ZERO; from.len()]; }
    let (m, set) = (&fig.mesh, tris.iter().copied().collect::<std::collections::HashSet<_>>());
    let mut paint: HashMap<u32, u32> = HashMap::new();
    for (c, &p) in m.idx.iter().zip(&m.paint) { if set.contains(c) { for &i in c { paint.insert(i, p); } } }
    from.iter().map(|i| {
        let p = &fig.paints[paint[i] as usize];
        let Some(pic) = &p.picture else { return Vec3::ZERO };
        let at = |v: f32, n: usize| ((v.clamp(0.0, 1.0) * n as f32) as usize).min(n - 1);
        let u = m.uv[*i as usize];
        Vec3::from(pic.dots[at(u.y, pic.h) * pic.w + at(u.x, pic.w)].map(|c| c as f32 / 255.0))
    }).collect()
}
