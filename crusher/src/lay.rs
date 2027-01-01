//! Step 3, last part: lays the pieces of skin on one square, as large as they fit, with a margin between them.
//! The square is a grid of cells; every piece is a small map of cells, and a place is free when no cell is taken twice.
use crate::bvh::closest;
use glam::Vec2;
use rayon::prelude::*;

/// Cells across the square. On a skin of 2048 a cell is 4 dots wide.
pub const GRID: usize = 512;
/// Free cells between two pieces: 8 dots on a skin of 2048. Three smaller copies of the picture stay clean with this.
pub const MARGIN: usize = 2;
const WORDS: usize = GRID / 64;

/// One piece at one of four turns: which cells it touches, row by row.
struct Map { wide: usize, high: usize, rows: Vec<Vec<u64>>, shift: Vec2, turn: usize }

fn turned(p: Vec2, quarter: usize) -> Vec2 {
    match quarter { 0 => p, 1 => Vec2::new(-p.y, p.x), 2 => -p, _ => Vec2::new(p.y, -p.x) }
}

fn set(rows: &mut [Vec<u64>], x: usize, y: usize) { rows[y][x / 64] |= 1 << (x % 64); }

fn corner(t: &[[Vec2; 3]]) -> (Vec2, Vec2) {
    t.iter().flatten().fold((Vec2::INFINITY, Vec2::NEG_INFINITY), |(a, b), p| (a.min(*p), b.max(*p)))
}

fn map(piece: &[[Vec2; 3]], scale: f32, turn: usize) -> Option<Map> {
    let t: Vec<[Vec2; 3]> = piece.iter().map(|c| c.map(|p| turned(p, turn) * scale)).collect();
    let (low, high) = corner(&t);
    let (wide, tall) = ((high.x - low.x).ceil() as usize + 1, (high.y - low.y).ceil() as usize + 1);
    if wide + 2 > GRID || tall + 2 > GRID { return None; }
    let mut rows = vec![vec![0; wide.div_ceil(64)]; tall];
    for c in &t {
        let c = c.map(|p| (p - low).extend(0.0));
        let (a, b) = (c[0].min(c[1]).min(c[2]), c[0].max(c[1]).max(c[2]));
        for y in a.y as usize..=(b.y as usize).min(tall - 1) {
            for x in a.x as usize..=(b.x as usize).min(wide - 1) {
                let p = glam::Vec3::new(x as f32 + 0.5, y as f32 + 0.5, 0.0);
                let s = closest(p, &c);
                if p.distance(c[0] * s[0] + c[1] * s[1] + c[2] * s[2]) < 0.71 { set(&mut rows, x, y); }
            }
        }
    }
    Some(Map { wide, high: tall, rows, shift: -low, turn })
}

/// The first free place, from the top row down; the rim of the square stays empty.
fn place(full: &[[u64; WORDS + 1]], m: &Map, before: usize) -> Option<(usize, usize)> {
    (1..GRID.saturating_sub(m.high)).take_while(|y| y + m.high < before).find_map(|y| (1..GRID - m.wide).find(|&x| {
        let (word, bit) = (x / 64, x % 64);
        m.rows.iter().zip(&full[y..]).all(|(row, full)| row.iter().enumerate().all(|(k, &r)| {
            full[word + k] & (r << bit) == 0 && (bit == 0 || r >> (64 - bit) == 0 || full[word + k + 1] & (r >> (64 - bit)) == 0)
        }))
    }).map(|x| (x, y)))
}

/// For each piece its turn and its shift in cells; None when it does not fit at this scale.
fn try_scale(pieces: &[Vec<[Vec2; 3]>], order: &[usize], scale: f32, margin: usize) -> Option<Vec<(usize, Vec2)>> {
    let maps: Vec<Vec<Map>> = pieces.par_iter().map(|p| (0..4).filter_map(|turn| map(p, scale, turn)).collect()).collect();
    let mut full = vec![[0u64; WORDS + 1]; GRID];
    let mut out = vec![(0, Vec2::ZERO); pieces.len()];
    for &i in order {
        let (m, (x, y)) = maps[i].par_iter().filter_map(|m| place(&full, m, GRID).map(|at| (m, at))).min_by_key(|(m, (x, y))| (y + m.high, *x, m.turn))?;
        out[i] = (m.turn, m.shift + Vec2::new(x as f32, y as f32));
        for (r, row) in m.rows.iter().enumerate() {
            for c in (0..m.wide).filter(|c| row[c / 64] >> (c % 64) & 1 == 1) {
                for yy in (y + r).saturating_sub(margin)..=(y + r + margin).min(GRID - 1) {
                    for xx in (x + c).saturating_sub(margin)..=(x + c + margin).min(GRID - 1) { full[yy][xx / 64] |= 1 << (xx % 64); }
                }
            }
        }
    }
    Some(out)
}

/// Gives every corner its place on the skin, 0 to 1. All pieces keep the same scale.
pub fn lay(pieces: &mut [Vec<[Vec2; 3]>], margin: usize) -> bool {
    // Turn each piece so that its box is smallest.
    pieces.par_iter_mut().for_each(|p| {
        let at = |deg: usize| Vec2::from_angle((deg as f32).to_radians());
        let area = |deg| { let t: Vec<_> = p.iter().map(|c| c.map(|v| at(deg).rotate(v))).collect(); let (a, b) = corner(&t); (b.x - a.x) * (b.y - a.y) };
        let best = (0..90).step_by(5).min_by(|&a, &b| area(a).total_cmp(&area(b))).unwrap();
        p.iter_mut().flatten().for_each(|v| *v = at(best).rotate(*v));
    });
    let size = |p: &[[Vec2; 3]]| { let (a, b) = corner(p); (b - a).max_element() };
    let mut order: Vec<usize> = (0..pieces.len()).collect();
    order.sort_by(|&a, &b| size(&pieces[b]).total_cmp(&size(&pieces[a])));
    let area: f32 = pieces.iter().flatten().map(|c| (c[1] - c[0]).perp_dot(c[2] - c[0]).abs() / 2.0).sum();
    let most = GRID as f32 / area.sqrt();
    let (mut fits, mut bursts, mut best) = (0.0, most, None);
    for _ in 0..8 {
        let scale = if best.is_some() { (fits + bursts) / 2.0 } else { bursts * 0.8 };
        match try_scale(pieces, &order, scale, margin) { Some(b) => { fits = scale; best = Some(b); } None => bursts = scale }
    }
    let Some(best) = best else { return false };
    for (p, (turn, shift)) in pieces.iter_mut().zip(best) { p.iter_mut().flatten().for_each(|v| *v = (turned(*v, turn) * fits + shift) / GRID as f32); }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pieces_keep_their_margin() {
        let square = |s: f32| vec![[Vec2::ZERO, Vec2::new(s, 0.0), Vec2::new(s, s)], [Vec2::ZERO, Vec2::new(s, s), Vec2::new(0.0, s)]];
        let mut p = vec![square(1.0), square(3.0), square(0.5), square(2.0), square(2.0)];
        assert!(lay(&mut p, MARGIN));
        for a in 0..p.len() {
            let (al, ah) = corner(&p[a]);
            assert!(al.min_element() > 0.0 && ah.max_element() < 1.0);
            for b in 0..a {
                let (bl, bh) = corner(&p[b]);
                let gap = (bl - ah).max(al - bh).max_element() * GRID as f32;
                assert!(gap >= MARGIN as f32 - 1e-3, "{gap} cells between {a} and {b}");
            }
        }
    }
}
