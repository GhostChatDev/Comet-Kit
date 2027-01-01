//! Two faults that are looked for dot by dot: dark specks, and skin that sticks through clothes. The checks count them,
//! and the mending (mend.rs) uses the same eyes to find them.
use crate::{draw::{look_if, AsCard, Eye, Hit, View, NOTHING}, figure::Figure, picture::seen as eye_sees, regions::Part, relief::read};
use glam::Vec3;

/// A speck is darker than everything true around it by this much, of 255.
pub const DARKER: f32 = 24.0;

/// How far two colours may lie apart (of 255) before it counts as strongly different.
pub const STRONG: f32 = 48.0;

/// The dots of a square picture around one dot.
pub fn around(i: usize, n: usize, r: i64) -> impl Iterator<Item = usize> {
    (-r..=r).flat_map(move |y| (-r..=r).map(move |x| (x, y))).filter_map(move |(x, y)| { let (a, b) = ((i % n) as i64 + x, (i / n) as i64 + y); (a >= 0 && b >= 0 && a < n as i64 && b < n as i64).then(|| b as usize * n + a as usize) })
}

pub fn solid_look(f: &Figure, pos: &[Vec3], eye: &Eye) -> View { look_if(pos, &f.mesh.idx, eye, |t, s| f.solid(t, s)) }

pub fn bright(v: Vec3) -> f32 { v.dot(Vec3::new(0.3, 0.59, 0.11)) }

/// The original and the new figure from one side.
pub struct Pair { pub a: View, pub b: View, pub was: Vec<Option<(Part, Vec3)>>, pub is: Vec<Option<Vec3>> }

impl Pair {
    pub fn new(original: &Figure, parts: &[Part], file: &Figure, card: &AsCard, eye: &Eye) -> Pair { Pair::with(original, parts, file, |h| Some(eye_sees(card.colour(h, eye, 1))), eye) }

    pub fn with(original: &Figure, parts: &[Part], file: &Figure, colour: impl Fn(&Hit) -> Option<Vec3>, eye: &Eye) -> Pair {
        let (a, b) = (solid_look(original, &original.stands, eye), solid_look(file, &file.stands, eye));
        let was = a.hits.iter().map(|h| (h.tri != NOTHING).then(|| (parts[h.tri as usize], eye_sees(read(original, h.tri, h.share).0)))).collect();
        let is = b.hits.iter().map(|h| (h.tri != NOTHING).then(|| colour(h)).flatten()).collect();
        Pair { a, b, was, is }
    }

    /// Small groups of dots that are darker than everything true around them, and where both figures show something.
    pub fn specks(&self, darker: f32) -> Vec<Vec<usize>> {
        let n = self.a.size;
        let dark: Vec<bool> = (0..n * n).map(|i| {
            let (Some((_, w)), Some(c)) = (self.was[i], self.is[i]) else { return false };
            let most = bright(c) + darker;
            bright(w) > most && around(i, n, 4).filter_map(|k| self.was[k]).all(|(_, w)| bright(w) > most)
        }).collect();
        blobs(&dark, n).into_iter().filter(|b| b.len() <= 60).collect()
    }
}

impl Pair {
    /// Small islands of a wrong colour, well inside one part of the original. Wrong is what lies outside all the colours
    /// around it there, darkest to brightest: a stripe that got softer is a mix of true colours and no patch.
    pub fn patches(&self, strong: f32) -> Vec<Vec<usize>> {
        let n = self.a.size;
        let off: Vec<bool> = (0..n * n).map(|i| {
            let (Some((part, w)), Some(c)) = (self.was[i], self.is[i]) else { return false };
            if (w - c).abs().max_element() <= strong { return false; }
            let (mut low, mut high) = (w, w);
            if !around(i, n, 3).all(|k| self.was[k].is_some_and(|w| w.0 == part)) { return false; }
            for (_, w) in around(i, n, 6).filter_map(|k| self.was[k]).filter(|w| w.0 == part) { low = low.min(w); high = high.max(w); }
            (low - c).max(c - high).max_element() > strong
        }).collect();
        blobs(&off, n).into_iter().filter(|b| b.len() >= 3).collect()
    }
}

/// The tone of bare skin and of each cloth, without how bright they are. Under a collar a body may be painted in the
/// colour of the jacket: what shows there is no skin to anybody's eye.
pub struct Tones { skin: Vec3, cloths: Vec<Vec3> }

fn tone(c: Vec3) -> Vec3 { c / c.element_sum().max(1.0) }

impl Tones {
    pub fn of(original: &Figure, parts: &[Part]) -> Tones {
        let mean = |want: &dyn Fn(Part) -> bool| {
            let all: Vec<Vec3> = (0..parts.len()).filter(|&t| want(parts[t])).map(|t| tone(eye_sees(read(original, t as u32, [1.0 / 3.0; 3]).0))).collect();
            (!all.is_empty()).then(|| all.iter().sum::<Vec3>() / all.len() as f32)
        };
        Tones { skin: mean(&|p| p == Part::Hands).unwrap_or(Vec3::splat(1.0 / 3.0)), cloths: [Part::Jacket, Part::Collar, Part::Trousers].into_iter().filter_map(|k| mean(&|p| p == k)).collect() }
    }
    fn bare(&self, c: Vec3) -> bool { let t = tone(c); self.cloths.iter().all(|k| t.distance(self.skin) < t.distance(*k)) }
}

/// A dot where skin sticks through: its triangle, its place at rest, and how far it stands out.
pub struct Out { pub hit: Hit, pub rest: Vec3, pub by: f32 }

/// Skin that sticks through a cloth lies along it, by less than 45 degrees. A wrist before the inside of its own cuff, or a
/// hand that hangs beside the trousers, stands at a slant: there nothing sticks through.
const ALONG: f32 = 0.7;

/// Skin dots with a cloth just behind them that looks the same way: there the skin sticks through. At rest the two
/// must lie close as well, or a hand that passes the hip would count. `room` asks for a little more than nothing.
pub fn through(f: &Figure, pos: &[Vec3], parts: &[Part], tones: &Tones, eye: &Eye, room: f32) -> Vec<Out> {
    let tall = f.tall();
    let cloth = look_if(pos, &f.mesh.idx, eye, |t, _| parts[t as usize].cloth());
    let all = solid_look(f, pos, eye);
    let skin = if room > 0.0 { Some(look_if(pos, &f.mesh.idx, eye, |t, _| parts[t as usize].skin())) } else { None };
    let way = |h: &Hit| { let p = f.mesh.idx[h.tri as usize].map(|i| pos[i as usize]); (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero() };
    let rest = |h: &Hit| (0..3).map(|k| f.stands[f.mesh.idx[h.tri as usize][k] as usize] * h.share[k]).sum::<Vec3>();
    (0..all.hits.len()).filter_map(|i| {
        // With room, skin just behind the cloth counts too: it would come through at the next step.
        let v = skin.as_ref().unwrap_or(&all);
        let (a, c) = (&v.hits[i], &cloth.hits[i]);
        if a.tri == NOTHING || c.tri == NOTHING || a.back || c.back || !parts[a.tri as usize].skin() { return None; }
        let by = v.deep[i] - cloth.deep[i];
        (by > -room && by < tall * 0.006 && rest(a).distance(rest(c)) < tall * 0.012 && way(a).dot(way(c)) > ALONG && tones.bare(eye_sees(read(f, a.tri, a.share).0))).then(|| Out { hit: *a, rest: rest(a), by })
    }).collect()
}

pub fn blobs(on: &[bool], n: usize) -> Vec<Vec<usize>> {
    let (mut done, mut out) = (vec![false; on.len()], Vec::new());
    for s in 0..on.len() {
        if !on[s] || done[s] { continue; }
        let (mut blob, mut k) = (vec![s], 0);
        done[s] = true;
        while k < blob.len() {
            let i = blob[k];
            k += 1;
            for j in around(i, n, 1).filter(|j| j % n == i % n || j / n == i / n) { if on[j] && !done[j] { done[j] = true; blob.push(j); } }
        }
        out.push(blob);
    }
    out
}
