//! Step 3, second half: scraps of a few triangles fold out flat onto the large piece beside them, where there is room.
use glam::{Vec2, Vec3};
use std::collections::HashMap;

/// Pieces with fewer triangles than this try to move in with a neighbour.
const SCRAP: usize = 24;

/// `flat`: the three corners of every triangle on the skin, `piece`: which piece it is in.
pub fn join(idx: &[[u32; 3]], pos: &[Vec3], flat: &mut [[Vec2; 3]], piece: &mut [u32]) {
    let mut sides: HashMap<(u32, u32), Vec<(usize, usize)>> = HashMap::new();
    for (t, c) in idx.iter().enumerate() { for k in 0..3 { sides.entry((c[k], c[(k + 1) % 3])).or_default().push((t, k)); } }
    let mut members: HashMap<u32, Vec<usize>> = HashMap::new();
    piece.iter().enumerate().for_each(|(t, &p)| members.entry(p).or_default().push(t));
    loop {
        let mut moved = false;
        for t in 0..idx.len() {
            let own = members[&piece[t]].len();
            if own >= SCRAP { continue; }
            // Neighbours over the three edges, the largest piece first.
            let mut doors: Vec<(usize, usize, usize, usize)> = (0..3).flat_map(|k| {
                let (a, b) = (idx[t][k], idx[t][(k + 1) % 3]);
                sides.get(&(b, a)).into_iter().flatten().filter(|(o, _)| piece[*o] != piece[t]).map(|&(o, ok)| (members[&piece[o]].len(), o, ok, k)).collect::<Vec<_>>()
            }).filter(|d| d.0 > own).collect();
            doors.sort_unstable_by(|a, b| b.cmp(a));
            for (_, o, ok, k) in doors {
                let Some(new) = unfold(idx[t].map(|i| pos[i as usize]), k, flat[o], ok) else { continue };
                if members[&piece[o]].iter().any(|&m| touch(new, flat[m])) { continue; }
                flat[t] = new;
                members.get_mut(&piece[t]).unwrap().retain(|&m| m != t);
                piece[t] = piece[o];
                members.get_mut(&piece[o]).unwrap().push(t);
                moved = true;
                break;
            }
        }
        if !moved { return; }
    }
}

/// The triangle `p`, laid flat beside `next`, its edge `k` on the edge `ok` of the other. Shape and size stay true.
fn unfold(p: [Vec3; 3], k: usize, next: [Vec2; 3], ok: usize) -> Option<[Vec2; 3]> {
    let (a, b, c) = (p[k], p[(k + 1) % 3], p[(k + 2) % 3]);
    let (to_b, to_a, far) = (next[ok], next[(ok + 1) % 3], next[(ok + 2) % 3]);
    let (edge, line) = (b - a, to_b - to_a);
    let scale = line.length() / edge.length();
    if !(0.6..1.7).contains(&scale) { return None; }
    let along = (c - a).dot(edge) / edge.length_squared();
    let up = ((c - a) - edge * along).length() * scale;
    let side = line.perp().normalize();
    let side = if side.dot(far - to_a) > 0.0 { -side } else { side };
    let mut out = [Vec2::ZERO; 3];
    (out[k], out[(k + 1) % 3], out[(k + 2) % 3]) = (to_a, to_b, to_a + line * along + side * up);
    Some(out)
}

/// Do two flat triangles cover each other? Sharing an edge or a corner does not count.
fn touch(a: [Vec2; 3], b: [Vec2; 3]) -> bool {
    !(0..6).any(|k| {
        let t = if k < 3 { a } else { b };
        let n = (t[(k + 1) % 3] - t[k % 3]).perp().normalize_or_zero();
        let span = |t: [Vec2; 3]| t.iter().map(|p| p.dot(n)).fold((f32::INFINITY, f32::NEG_INFINITY), |(l, h), v| (l.min(v), h.max(v)));
        let ((al, ah), (bl, bh)) = (span(a), span(b));
        let room = (ah - al).min(bh - bl) * 1e-3;
        n != Vec2::ZERO && (ah <= bl + room || bh <= al + room)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_scrap_moves_in_only_where_there_is_room() {
        let pos = [Vec3::ZERO, Vec3::X, Vec3::Y, Vec3::new(1.0, 1.0, 0.0)];
        let idx = [[0, 1, 2], [1, 3, 2]];
        let one = [Vec2::ZERO, Vec2::X, Vec2::Y];
        let next = unfold(idx[1].map(|i| pos[i]), 2, one, 1).unwrap();
        assert!(next[1].distance(Vec2::ONE) < 1e-5 && !touch(next, one));
        assert!(touch(next, [Vec2::splat(0.6), Vec2::new(2.0, 0.6), Vec2::new(0.6, 2.0)]));
    }
}
