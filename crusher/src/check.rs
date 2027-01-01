//! Step 6: opens a finished file again and compares it with the old figure. Nothing here knows how the file was made.
use crate::{bvh::Tree, clean::Net, draw::{look, AsCard, Eye, Hit, View, NOTHING, SIDES}, figure::{box_of, Figure}, fill, paint::Old, parts, picture::seen};
use glam::Vec3;
use rayon::prelude::*;

pub struct Check { pub name: &'static str, pub words: String, pub ok: bool }

/// The limits. They were set before the first figure went through.
pub struct Limits { pub outline: f32, pub shape: f32, pub colour: f32, pub cracks: f32, pub place: f32, pub moving: f32, pub bytes: usize, pub skin: usize }
pub const LIMITS: Limits = Limits { outline: 0.98, shape: 0.01, colour: 6.0, cracks: 0.001, place: 0.005, moving: 0.95, bytes: 1_000_000, skin: 2048 };

/// The old figure, ready to be compared. `kept` are its triangles without the loose bits.
pub struct Before<'a> { pub fig: &'a Figure, pub kept: &'a [u32], pub net: &'a Net, pub old: Old<'a>, pub tree: Tree, pub low: Vec3, pub high: Vec3 }

impl<'a> Before<'a> {
    pub fn new(fig: &'a Figure, kept: &'a [u32], net: &'a Net) -> Before<'a> {
        let (low, high) = box_of(kept.iter().flat_map(|&t| fig.mesh.idx[t as usize]).map(|i| fig.stands[i as usize]));
        let old = Old::new(fig);
        let tree = Tree::new(&fig.stands, &fig.mesh.idx, kept.iter().copied().filter(|&t| old.knows(t)));
        Before { fig, kept, net, old, tree, low, high }
    }
    pub fn size(&self) -> f32 { (self.high - self.low).length() }
    pub fn idx(&self) -> Vec<[u32; 3]> { self.kept.iter().map(|&t| self.fig.mesh.idx[t as usize]).collect() }
}

/// The share of dots both figures cover, of all dots one of them covers.
fn overlap(a: &View, b: &View) -> f32 {
    let (mut both, mut any) = (0, 0);
    for (a, b) in a.hits.iter().zip(&b.hits) { let (a, b) = (a.tri != NOTHING, b.tri != NOTHING); both += usize::from(a && b); any += usize::from(a || b); }
    both as f32 / any.max(1) as f32
}

fn percent(v: f32) -> String { format!("{:.2}%", v * 100.0) }

pub fn compare(b: &Before, new: &Figure, bytes: usize, limits: &Limits) -> Vec<Check> {
    let mut out = Vec::new();
    let mut say = |name, ok, words| out.push(Check { name, words, ok });
    let idx = b.idx();
    let eyes = Eye::all_of(b.low, b.high, 768);
    let views: Vec<(View, View)> = eyes.par_iter().map(|e| (look(&b.fig.stands, &idx, e), look(&new.stands, &new.mesh.idx, e))).collect();

    let worst = views.iter().map(|(x, y)| overlap(x, y)).fold(1.0, f32::min);
    say("outline", worst >= limits.outline, format!("from eight sides the outlines cover each other by {} or more (limit {})", percent(worst), percent(limits.outline)));

    let fine = parts::fine(b.net, b.fig.rig.as_ref());
    let after = Tree::new(&new.stands, &new.mesh.idx, 0..new.mesh.idx.len() as u32);
    let used: std::collections::HashSet<u32> = b.net.idx.iter().flatten().copied().collect();
    let far = |only: bool| { let mut d: Vec<f32> = used.iter().filter(|&&i| !only || fine.points[i as usize]).filter_map(|&i| after.near(b.net.stands[i as usize], None, 0.0)).map(|n| n.far / b.size()).collect(); d.sort_unstable_by(f32::total_cmp); d.get(d.len() * 99 / 100).copied().unwrap_or(0.0) };
    let (all, close) = (far(false), far(true));
    say("shape", all <= limits.shape && close <= limits.shape / 2.0, format!("99 of 100 old points lie within {} of the new surface, on face and hands within {} (limits {} and {}); {}", percent(all), percent(close), percent(limits.shape), percent(limits.shape / 2.0), fine.how));

    let card = AsCard::new(new);
    let (mean, off) = colours(b, new, &card, &eyes, &views);
    say("colours", mean <= limits.colour && off <= 0.02, format!("colours differ by {mean:.1} of 255 on average (limit {}), {} of the dots by more than 48 (limit 2.00%)", limits.colour, percent(off)));

    // Near and far: from far away a graphics card reads small copies of the skin, and there cracks come first.
    let cracks: Vec<(usize, f32)> = [(1024, 2), (512, 2), (192, 4)].iter().map(|&(size, soft)| (size, crack_dots(b, new, &card, size, soft))).collect();
    say("no cracks", cracks.iter().all(|c| c.1 <= limits.cracks), format!("dots with a colour that is not on the old figure there: {} (limit {})", cracks.iter().map(|(s, c)| format!("{} at {s} dots tall", percent(*c))).collect::<Vec<_>>().join(", "), percent(limits.cracks)));

    let inside = |f: &dyn Fn(&(View, View)) -> &View| { let (mut i, mut n) = (0, 0); for v in &views { for h in &f(v).hits { if h.tri != NOTHING { n += 1; i += usize::from(h.back); } } } i as f32 / n.max(1) as f32 };
    let (was, is) = (inside(&|v| &v.0), inside(&|v| &v.1));
    let (same, n) = crate::clean::same_places(&new.stands, b.size() * 1e-5);
    let mut stands = vec![Vec3::ZERO; n];
    same.iter().zip(&new.stands).for_each(|(&s, &p)| stands[s as usize] = p);
    let joined: Vec<[u32; 3]> = new.mesh.idx.iter().map(|c| c.map(|i| same[i as usize])).collect();
    let rims = fill::rims(&joined);
    let small = rims.iter().filter(|r| fill::round(r, &stands) <= b.size() * fill::SMALL).count();
    say("no holes", small == 0 && is <= was + 0.0005, format!("{small} small holes, {} big openings; the inside shows in {} of the dots (before: {})", rims.len() - small, percent(is), percent(was)));

    let (low, high) = box_of(new.mesh.idx.iter().flatten().map(|&i| new.stands[i as usize]));
    let moved = (low - b.low).abs().max((high - b.high).abs()).max_element() / (b.high.y - b.low.y);
    say("size and place", moved <= limits.place, format!("the box around it moved by {} of its height at most (limit {})", percent(moved), percent(limits.place)));

    bones(b, new, &idx, limits, &mut say);

    let skins: Vec<_> = new.paints.iter().filter_map(|p| p.picture.as_ref()).map(|p| (p.w, p.h)).collect();
    let pieces = Old::new(new).pieces;
    say("light", bytes <= limits.bytes && new.mesh.idx.len() <= b.fig.mesh.idx.len() && !skins.is_empty() && skins.iter().all(|s| s.0.max(s.1) <= limits.skin) && pieces * 10 <= new.mesh.idx.len(),
        format!("{:.2} MB (limit {:.2}), {} triangles (before {}), skin {}, in {pieces} pieces (before {})", bytes as f32 / 1e6, limits.bytes as f32 / 1e6, new.mesh.idx.len(), b.fig.mesh.idx.len(), skins.iter().map(|s| format!("{} x {}", s.0, s.1)).collect::<Vec<_>>().join(", "), b.old.pieces));
    out
}

/// Before and after as pictures, dot by dot. One dot of slip is allowed: the net moved a little.
fn colours(b: &Before, new: &Figure, card: &AsCard, eyes: &[Eye], views: &[(View, View)]) -> (f32, f32) {
    let all: Vec<f32> = eyes.par_iter().zip(views).flat_map_iter(|(eye, (x, y))| {
        let n = x.size;
        let was: Vec<Option<Vec3>> = x.hits.iter().map(|h| (h.tri != NOTHING).then(|| seen(b.old.colour(b.kept[h.tri as usize], h.share)))).collect();
        let now: Vec<Option<Vec3>> = y.hits.iter().map(|h| (h.tri != NOTHING && !new.mesh.idx.is_empty()).then(|| seen(card.colour(h, eye, 1)))).collect();
        let mut out = Vec::new();
        for i in (0..n * n).filter(|i| i % n > 0 && i % n < n - 1 && *i >= n && *i < n * n - n) {
            let (Some(_), Some(c)) = (was[i], now[i]) else { continue };
            out.push([i, i - 1, i + 1, i - n, i + n].iter().filter_map(|&k| was[k]).map(|w| (w - c).abs().max_element()).fold(f32::INFINITY, f32::min));
        }
        out
    }).collect();
    (all.iter().sum::<f32>() / all.len().max(1) as f32, all.iter().filter(|&&d| d > 48.0).count() as f32 / all.len().max(1) as f32)
}

/// Draws the new figure as a graphics card would, and once more with the true colour of the old figure at every place.
/// Share of dots whose colour lies outside everything that is true around them.
fn crack_dots(b: &Before, new: &Figure, card: &AsCard, size: usize, soft: usize) -> f32 {
    let eyes = Eye::all_of(b.low, b.high, size * soft);
    let (bad, all) = eyes.par_iter().map(|eye| {
        let view = look(&new.stands, &new.mesh.idx, eye);
        let truth = |h: &Hit| {
            let p = new.mesh.idx[h.tri as usize].map(|i| new.stands[i as usize]);
            let face = (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero();
            b.tree.near(p[0] * h.share[0] + p[1] * h.share[1] + p[2] * h.share[2], Some(face), b.size() * 0.02).map_or(Vec3::ZERO, |n| b.old.colour(n.tri, n.share))
        };
        let dots = |colour: &dyn Fn(&Hit) -> Vec3| -> Vec<Option<Vec3>> {
            (0..size * size).map(|i| {
                let hits = (0..soft * soft).map(|k| &view.hits[(i / size * soft + k / soft) * view.size + i % size * soft + k % soft]);
                let on: Vec<&Hit> = hits.filter(|h| h.tri != NOTHING).collect();
                (on.len() == soft * soft).then(|| seen(on.iter().map(|h| colour(h)).sum::<Vec3>() / on.len() as f32))
            }).collect()
        };
        let (is, should) = (dots(&|h| card.colour(h, eye, soft)), dots(&truth));
        let (mut bad, mut all) = (0, 0);
        for i in (0..size * size).filter(|i| i % size > 0 && i % size < size - 1 && *i >= size && *i < size * size - size) {
            let Some(c) = is[i] else { continue };
            let near = [i - size - 1, i - size, i - size + 1, i - 1, i, i + 1, i + size - 1, i + size, i + size + 1].into_iter().filter_map(|k| should[k]);
            let (low, high) = box_of(near);
            all += 1;
            bad += usize::from((low - c).max(c - high).max_element() > 32.0);
        }
        (bad, all)
    }).reduce(|| (0, 0), |a, b| (a.0 + b.0, a.1 + b.1));
    bad as f32 / all.max(1) as f32
}

fn bones(b: &Before, new: &Figure, idx: &[[u32; 3]], limits: &Limits, say: &mut impl FnMut(&'static str, bool, String)) {
    let (was, is) = match (&b.fig.rig, &new.rig) {
        (None, None) => return say("bones and moves", true, "the old figure has none, and the new one neither".into()),
        (Some(a), Some(b)) => (a, b),
        _ => return say("bones and moves", false, "the bones are lost".into()),
    };
    let moves = was.moves.len() == is.moves.len() && was.moves.iter().zip(&is.moves).all(|(a, b)| a.name == b.name && a.tracks.len() == b.tracks.len() && a.tracks.iter().zip(&b.tracks).all(|(a, b)| {
        let big = a.values.iter().fold(1e-3f32, |m, v| m.max(v.abs()));
        // A turn and its opposite number are the same turn.
        let wide = a.values.len() / a.times.len().max(1);
        (a.node, &a.what, &a.how, &a.times) == (b.node, &b.what, &b.how, &b.times) && a.values.len() == b.values.len()
            && a.values.chunks(wide).zip(b.values.chunks(wide)).all(|(a, b)| [1.0, -1.0].iter().any(|s| a.iter().zip(b).all(|(x, y)| (x - y * s).abs() <= big * 2e-3) && (*s > 0.0 || wide == 4)))
    }));
    say("bones and moves", was.names == is.names && moves, format!("{} bones, {} moves ({}) {}", is.names.len(), is.moves.len(), is.moves.iter().map(|m| m.name.as_str()).collect::<Vec<_>>().join(", "), if was.names == is.names && moves { "are the same as before" } else { "are NOT the same as before" }));
    let moments: Vec<(usize, f32)> = (0..was.moves.len().min(is.moves.len())).flat_map(|m| [1.0, 3.0, 5.0].map(|k| (m, k / 6.0))).collect();
    let worst = moments.par_iter().map(|&(m, part)| {
        let (x, y) = (was.pose(&b.fig.mesh, Some((&was.moves[m], was.moves[m].long * part))), is.pose(&new.mesh, Some((&is.moves[m], is.moves[m].long * part))));
        let (low, high) = box_of(idx.iter().flatten().map(|&i| x[i as usize]));
        Eye::all_of(low, high, 384).iter().step_by(SIDES / 4).map(|e| overlap(&look(&x, idx, e), &look(&y, &new.mesh.idx, e))).fold(1.0, f32::min)
    }).reduce(|| 1.0, f32::min);
    if !moments.is_empty() { say("moving", worst >= limits.moving, format!("at {} moments of its moves the outlines cover each other by {} or more (limit {})", moments.len(), percent(worst), percent(limits.moving))); }
}
