//! Thins a figure, looks at it from all round, and where something shows that should be covered (a sock over a hem, skin
//! between two locks of hair, the lining of a cuff) it holds the old points of that place still and thins again. So the
//! triangles go where the eye would miss them, and nothing has to be painted over.
use crate::{atlas::Tri, draw::{Eye, Hit, NOTHING}, bvh::Tree, faults::{around, bright, through, Pair, Tones, DARKER, STRONG}, figure::{box_of, Figure}, paint::inside, picture::seen as eye_sees, regions::{Part, PARTS}, relief::read, seen::frames};
use glam::{Vec2, Vec3};
use rayon::prelude::*;
use std::collections::{BTreeSet, HashMap, HashSet};

const ROUNDS: usize = 16;
/// How wide a ring of old points is held around a wrong dot, as a part of the height (4 mm on a grown person), and how
/// many triangles the part may have then. Each try that did not help goes on to the next pair.
const TRIES: [(f32, f32); 6] = [(1.0, 1.0), (1.6, 1.0), (0.5, 0.99), (2.4, 1.0), (1.0, 0.97), (0.2, 1.0)];
/// What one dot of the outline counts beside a wrong dot: a try must not make the form rougher.
const EDGE: f32 = 0.01;
/// After this many tries in a row that did not help, a part is left as it is.
const ENOUGH: usize = 6;
const REACH: f32 = 0.0025;

/// One part as it stands: how many dots are wrong and where, its triangles, and the points that are held.
/// The next try starts from `from`: a few times from the last try, then again from the best.
struct State { score: f32, wrong: Vec<Vec3>, tris: Vec<Tri>, hold: Vec<bool>, fails: usize, from: Option<(Vec<Vec3>, Vec<bool>)> }

/// The directions the mending looks from: rings round the figure, level, from above and from below. The check uses 16
/// others as well, which are never used here.
pub fn all_round(original: &Figure, many: usize) -> (Vec<Eye>, usize) {
    let (low, high) = box_of(original.stands.iter().copied());
    let (mid, half, n) = ((low + high) / 2.0, (high - low).length() / 2.0 * 1.02, 1200);
    let rings: [(f32, [f32; 4]); 5] = [(0.0, [0.0; 4]), (3.0, [15.0, -15.0, 30.0, -30.0]), (0.0, [8.0, -8.0, 8.0, -8.0]), (8.0, [0.0, 4.0, 0.0, -4.0]), (3.0, [-12.0, 12.0, -20.0, 20.0])];
    (rings.iter().flat_map(|(first, lift)| (0..32).map(move |k| (first + k as f32 * 11.25, lift[k % 4]))).take(many).map(|(turn, lift)| Eye::from(turn, lift, mid, half, n)).collect(), n)
}

/// Close to what one looks at most: the face, the collar, each hand and each shoe, from 16 sides. What is too small to see from afar,
/// the inside of a cuff or two layers of a collar that cut into each other, shows here.
fn close_by(original: &Figure, parts: &[Part]) -> Vec<Eye> {
    let m = &original.mesh;
    let of = |want: &dyn Fn(Part, Vec3) -> bool| -> Vec<Vec3> { m.idx.iter().zip(parts).flat_map(|(c, &p)| c.map(|i| (p, original.stands[i as usize]))).filter(|(p, at)| want(*p, *at)).map(|x| x.1).collect() };
    let places = [of(&|p, _| p == Part::Face), of(&|p, _| p == Part::Collar), of(&|p, at| p == Part::Hands && at.x < 0.0), of(&|p, at| p == Part::Hands && at.x >= 0.0), of(&|p, at| p == Part::Shoes && at.x < 0.0), of(&|p, at| p == Part::Shoes && at.x >= 0.0)];
    places.iter().filter(|p| !p.is_empty()).flat_map(|p| {
        let (low, high) = box_of(p.iter().copied());
        (0..16).map(move |k| Eye::from(k as f32 * 22.5 + 4.0, [0.0, 20.0, -20.0, 35.0][k % 4], (low + high) / 2.0, (high - low).length() / 2.0 * 1.25, 900))
    }).collect()
}

/// Which dots of the old pictures belong to a triangle. A light triangle may reach over the empty ground between two
/// pieces; the real skin never takes its colour from there, so there is nothing to say about it.
struct Used(Vec<(usize, usize, Vec<bool>)>);

impl Used {
    fn new(f: &Figure) -> Used {
        let mut all: Vec<_> = f.paints.iter().map(|p| { let (w, h) = p.picture.as_ref().map_or((1, 1), |p| (p.w, p.h)); (w, h, vec![p.picture.is_none(); w * h]) }).collect();
        for (c, &p) in f.mesh.idx.iter().zip(&f.mesh.paint) {
            let (w, h, on) = &mut all[p as usize];
            inside(c.map(|i| f.mesh.uv[i as usize] * Vec2::new(*w as f32, *h as f32)), |x, y| if x >= 0 && y >= 0 && x < *w as i64 && y < *h as i64 { on[y as usize * *w + x as usize] = true; });
        }
        Used(all)
    }
    fn has(&self, f: &Figure, h: &Hit) -> bool {
        let (w, tall, on) = &self.0[f.mesh.paint[h.tri as usize] as usize];
        let uv = (0..3).map(|k| f.mesh.uv[f.mesh.idx[h.tri as usize][k] as usize] * h.share[k]).sum::<Vec2>();
        // A colour is mixed from four dots: each of them must belong.
        let at = |v: f32, n: usize, k: f32| ((v * n as f32 + k).max(0.0) as usize).min(n - 1);
        [(-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)].iter().all(|&(x, y)| on[at(uv.y, *tall, y) * w + at(uv.x, *w, x)])
    }
}

/// `thin` gives the triangles of one part, for the points that must stay and a share of its triangles. `painted` are old
/// triangles that are painted on instead; where they are missing, nothing is wrong. `start` are points held from the first.
pub fn thin_and_hold(original: &Figure, parts: &[Part], fig: &Figure, painted: &[bool], close: bool, start: &[bool], thin: impl Fn(Part, &[bool], f32) -> Vec<Tri> + Sync) -> (Vec<Tri>, String) {
    let mut eyes = all_round(original, 64).0;
    if close { eyes.extend(close_by(original, parts)); }
    let (tall, m) = (original.tall(), &original.mesh);
    // The points kept their numbers, the triangles did not: lashes became strips.
    let gone: HashSet<[u32; 3]> = fig.mesh.idx.iter().zip(painted).filter(|(_, p)| **p).map(|(c, _)| *c).collect();
    let painted: Vec<bool> = m.idx.iter().map(|c| gone.contains(c)).collect();
    let trees: Vec<Tree> = (0..fig.paints.len() as u32).map(|p| Tree::new(&m.pos, &m.idx, (0..m.idx.len() as u32).filter(|&t| m.paint[t as usize] == p))).collect();
    let (used, tones) = (Used::new(fig), Tones::of(original, parts));
    let look = |tris: &[Tri]| -> (HashMap<Part, Vec<Vec3>>, HashMap<Part, usize>) {
        let mut now = fig.clone();
        (now.mesh.idx, now.mesh.paint) = tris.iter().map(|t| (t.0, t.1)).unzip();
        // The points are old points, so the old pictures still fit: that shows the form before any skin is made.
        let sides: Vec<(Vec<(Part, Vec3)>, HashMap<Part, usize>)> = eyes.par_iter().map(|eye| {
            let v = Pair::with(original, parts, &now, |h| used.has(&now, h).then(|| eye_sees(read(&now, h.tri, h.share).0)), eye);
            let n = v.a.size;
            let mut edge: HashMap<Part, usize> = HashMap::new();
            for (a, b) in v.a.hits.iter().zip(&v.b.hits) {
                match (a.tri, b.tri) { (NOTHING, NOTHING) => {} (t, NOTHING) => *edge.entry(parts[t as usize]).or_default() += 1, (NOTHING, t) => *edge.entry(tris[t as usize].2).or_default() += 1, _ => {} }
            }
            let dots: BTreeSet<usize> = v.specks(DARKER).into_iter().chain(v.patches(STRONG)).flatten().collect();
            (dots.into_iter().filter(|&i| !around(i, n, 3).any(|k| { let t = v.a.hits[k].tri; t != NOTHING && painted[t as usize] })).flat_map(|i| {
                let (h, now) = (&v.a.hits[i], tris[v.b.hits[i].tri as usize].2);
                // A seam or a stitch may lie a little off here; the real skin asks the old surface at this very place.
                let (c, share) = (tris[v.b.hits[i].tri as usize].0.map(|k| k as usize), v.b.hits[i].share);
                let mix = |v: &[Vec3]| (0..3).map(|k| v[c[k]] * share[k]).sum::<Vec3>();
                let (was, paint) = (v.was[i].unwrap().1, tris[v.b.hits[i].tri as usize].1);
                let true_to_it = trees[paint as usize].near(mix(&fig.mesh.pos), Some(mix(&fig.mesh.nor).normalize_or(Vec3::Z)), tall * 0.02).is_some_and(|o| {
                    let there = eye_sees(read(original, o.tri, o.share).0);
                    bright(was) < bright(there) + DARKER && (was - there).abs().max_element() < STRONG
                });
                if true_to_it { return Vec::new(); }
                let (own, at) = (parts[h.tri as usize], (0..3).map(|k| original.stands[m.idx[h.tri as usize][k] as usize] * h.share[k]).sum());
                // Either the right part shrank away or another one stands out: both hold their points there.
                [Some((own, at)), (now != own).then(|| (now, mix(&fig.stands)))].into_iter().flatten().collect()
            }).collect::<Vec<_>>(), edge)
        }).collect();
        let mut edges: HashMap<Part, usize> = HashMap::new();
        for (p, n) in sides.iter().flat_map(|s| &s.1) { *edges.entry(*p).or_default() += n; }
        // Where skin comes through a cloth in a few frames of the moves, the cuff and the wrist hold their points.
        let of: Vec<Part> = tris.iter().map(|t| t.2).collect();
        let poke: Vec<(Part, Vec3)> = frames(&now).par_iter().step_by(12).flat_map_iter(|pos| {
            let (low, high) = box_of(now.mesh.idx.iter().flatten().map(|&i| pos[i as usize]));
            let all: Vec<_> = (0..8).flat_map(|k| through(&now, pos, &of, &tones, &Eye::from(k as f32 * 45.0, 0.0, (low + high) / 2.0, (high - low).length() / 2.0, 640), 0.0)).collect();
            all.into_iter().flat_map(|o| [(of[o.hit.tri as usize], o.rest), (Part::Jacket, o.rest)]).collect::<Vec<_>>()
        }).collect();
        let mut by: HashMap<Part, Vec<Vec3>> = HashMap::new();
        // A triangle that was flipped over by the thinning shows as a dark line on a hand or a cheek.
        let flipped = tris.iter().filter(|t| t.2.skin()).filter(|t| {
            let (p, n) = (t.0.map(|i| fig.mesh.pos[i as usize]), t.0.map(|i| fig.mesh.nor[i as usize]));
            (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero().dot((n[0] + n[1] + n[2]).normalize_or_zero()) < -0.1
        }).flat_map(|t| t.0.map(|i| (t.2, fig.stands[i as usize])));
        for (p, at) in sides.into_iter().flat_map(|s| s.0).chain(poke).chain(flipped) { by.entry(p).or_default().push(at); }
        (by, edges)
    };
    let mut points: HashMap<Part, BTreeSet<u32>> = HashMap::new();
    for (c, &p) in m.idx.iter().zip(parts) { points.entry(p).or_default().extend(c); }
    let (mut now, mut told): (HashMap<Part, State>, Vec<usize>) = (HashMap::new(), Vec::new());
    for round in 0..ROUNDS {
        let tries: Vec<State> = PARTS.par_iter().filter(|p| round == 0 || !now[p].wrong.is_empty() && now[p].fails < ENOUGH).map(|&p| {
            let Some(s) = now.get(&p) else { return State { score: 0.0, wrong: Vec::new(), tris: thin(p, start, 1.0), hold: start.to_vec(), fails: 0, from: None } };
            let (wide, share) = TRIES[s.fails % TRIES.len()];
            let (wrong, old) = s.from.as_ref().map_or((&s.wrong, &s.hold), |f| (&f.0, &f.1));
            let (reach, mut hold) = (tall * REACH * wide, old.clone());
            for &i in points.get(&p).into_iter().flatten() { if wrong.iter().any(|w| w.distance_squared(original.stands[i as usize]) < reach * reach) { hold[i as usize] = true; } }
            State { score: 0.0, wrong: Vec::new(), tris: thin(p, &hold, share), hold, fails: 0, from: None }
        }).collect();
        if tries.is_empty() { break; }
        let part_of = |s: &State| s.tris.first().map(|t| t.2);
        let fresh: HashMap<Part, State> = tries.into_iter().filter_map(|s| Some((part_of(&s)?, s))).collect();
        let all: Vec<Tri> = PARTS.iter().filter_map(|p| fresh.get(p).or(now.get(p))).flat_map(|s| s.tris.iter().copied()).collect();
        let (mut wrong, edges) = look(&all);
        for p in PARTS {
            let w = wrong.remove(&p).unwrap_or_default();
            let score = w.len() as f32 + edges.get(&p).copied().unwrap_or(0) as f32 * EDGE;
            match (fresh.contains_key(&p), now.get_mut(&p)) { (false, Some(s)) => (s.wrong, s.score) = (w, score), (false, None) => { now.insert(p, State { score: 0.0, wrong: Vec::new(), tris: Vec::new(), hold: Vec::new(), fails: 0, from: None }); } (true, _) => {
                let mut new = fresh.get(&p).map(|f| State { score, wrong: w, tris: f.tris.clone(), hold: f.hold.clone(), fails: 0, from: None }).unwrap();
                match now.get_mut(&p) { Some(old) if new.score >= old.score || new.tris.len() > old.tris.len() + 4 => {
                    old.fails += 1;
                    old.from = (old.fails % TRIES.len() != 0 && new.tris.len() <= old.tris.len() + 4).then_some((new.wrong, new.hold));
                } Some(old) => { std::mem::swap(old, &mut new); } None => { now.insert(p, new); } }
            } }
        }
        told.push(now.values().map(|s| s.wrong.len()).sum());
    }
    let tris = PARTS.iter().flat_map(|p| now[p].tris.iter().copied()).collect();
    (tris, format!("form: {} wrong dots from {} sides at first, {} after {} rounds of holding points", told[0], eyes.len(), told[told.len() - 1], told.len()))
}
