//! Names the parts of a figure: face, hair, hands, jacket, trousers, shoes. A figure is not one lump: a finger and a
//! trouser leg need different care. The names of its paints say most; the bones and the colours say the rest.
use crate::{figure::Figure, paint::Old, picture::seen, Res};
use glam::Vec3;
use std::collections::HashMap;

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug, PartialOrd, Ord)]
pub enum Part { Face, Eyes, Brows, Lashes, Hair, Hands, Jacket, Collar, Trousers, Shoes }
pub use Part::*;
pub const PARTS: [Part; 10] = [Face, Eyes, Brows, Lashes, Hair, Hands, Jacket, Collar, Trousers, Shoes];

/// What the eye looks at, in shares of all triangles. The owner's first shares were 20, 20, 20, 30 and 10; hands looked
/// right with less, and the fringe and the lids needed more.
pub const SHARES: [(&str, f32); 5] = [("face", 0.22), ("hair", 0.24), ("hands", 0.15), ("clothes", 0.3), ("shoes", 0.09)];

impl Part {
    pub fn name(self) -> &'static str { ["face", "eyes", "brows", "lashes", "hair", "hands", "jacket", "collar", "trousers", "shoes"][self as usize] }
    pub fn share(self) -> usize { match self { Face | Eyes | Brows | Lashes => 0, Hair => 1, Hands => 2, Jacket | Collar | Trousers => 3, Shoes => 4 } }
    pub fn cloth(self) -> bool { self.share() == 3 }
    pub fn skin(self) -> bool { matches!(self, Face | Hands) }
}

/// Which bones a triangle hangs on: 0 arm or chest, 1 leg, 2 foot, 3 hand, 4 head, 5 neck.
fn limb(name: &str) -> usize {
    let has = |w: &[&str]| w.iter().any(|w| name.contains(w));
    if has(&["foot", "toe", "ankle"]) { 2 } else if has(&["thigh", "shin", "leg", "knee", "calf"]) && !has(&["forearm"]) { 1 }
    else if has(&["hand", "finger", "thumb", "index", "middle", "ring", "little", "pinky"]) { 3 } else if has(&["head", "jaw", "eye"]) { 4 } else if has(&["neck"]) { 5 } else { 0 }
}

/// The part of every triangle. Refused when the figure is one lump: then the parts cannot be told apart.
pub fn regions(fig: &Figure) -> Res<Vec<Part>> {
    let rig = fig.rig.as_ref().ok_or("parts need a figure with bones")?;
    if fig.paints.len() < 3 { return Err("this figure is one lump with one skin; its parts cannot be told apart".into()); }
    let (m, limbs) = (&fig.mesh, rig.names.iter().map(|n| limb(&n.to_lowercase())).collect::<Vec<_>>());
    let hangs: Vec<[f32; 6]> = m.idx.iter().map(|c| {
        let mut on = [0.0; 6];
        for &i in c { for k in 0..4 { on[limbs[m.joints[i as usize][k] as usize]] += m.weights[i as usize][k] / 3.0; } }
        on
    }).collect();
    let old = Old::new(fig);
    let mut out = vec![Jacket; m.idx.len()];
    for (p, paint) in fig.paints.iter().enumerate() {
        let mine: Vec<usize> = (0..m.idx.len()).filter(|&t| m.paint[t] as usize == p).collect();
        if mine.is_empty() { continue; }
        let has = |w: &[&str]| w.iter().any(|w| paint.name.contains(w));
        let share = |k: usize| mine.iter().map(|&t| hangs[t][k]).sum::<f32>() / mine.len() as f32;
        let one = if has(&["hair"]) { Some(Hair) } else if has(&["brow"]) { Some(Brows) } else if has(&["lash"]) { Some(Lashes) } else if has(&["eye", "iris"]) { Some(Eyes) }
            else if has(&["hand"]) || (has(&["skin", "body"]) && share(3) > 0.5) { Some(Hands) } else if has(&["skin", "face", "head"]) { Some(Face) }
            else if has(&["shoe", "boot"]) || share(2) > 0.3 { Some(Shoes) } else if share(4) + share(5) > 0.25 { Some(Collar) }
            else if share(1) < 0.05 { Some(Jacket) } else if share(1) > 0.9 { Some(Trousers) } else { None };
        match one { Some(one) => mine.iter().for_each(|&t| out[t] = one), None => by_colour(&old, &hangs, &mine, &mut out) }
    }
    smooth(&m.idx, &m.pos, &mut out);
    Ok(out)
}

/// One net holds jacket and trousers: the legs say how trousers look, the arms how the jacket does.
fn by_colour(old: &Old, hangs: &[[f32; 6]], mine: &[usize], out: &mut [Part]) {
    let colour = |t: usize| [[0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]].iter().map(|&s| seen(old.colour(t as u32, s))).sum::<Vec3>() / 3.0;
    let mean = |k: usize| { let c: Vec<Vec3> = mine.iter().filter(|&&t| hangs[t][k] > 0.95).map(|&t| colour(t)).collect(); c.iter().sum::<Vec3>() / c.len().max(1) as f32 };
    let (top, legs) = (mean(0), mean(1));
    // The tint tells them apart, not the brightness: the dark lining of a yellow cuff is no blue trousers.
    let tint = |c: Vec3| c / c.element_sum().max(1.0) * 255.0;
    let same = tint(top).distance(tint(legs)) < 20.0;
    for &t in mine {
        let c = colour(t);
        let (to_top, to_legs) = if same { (c.distance(top), c.distance(legs)) } else { (tint(c).distance(tint(top)), tint(c).distance(tint(legs))) };
        out[t] = if top.distance(legs) < 40.0 { if hangs[t][1] > 0.5 { Trousers } else { Jacket } } else if to_legs < to_top { Trousers } else { Jacket };
    }
}

/// A single triangle of one cloth inside another is a fold or a seam, not a part: neighbours decide, three times.
fn smooth(idx: &[[u32; 3]], pos: &[Vec3], out: &mut [Part]) {
    let key = |i: u32| pos[i as usize].to_array().map(|v| (v * 1e5).round() as i64);
    let mut sides: HashMap<_, Vec<usize>> = HashMap::new();
    for (t, c) in idx.iter().enumerate() { for k in 0..3 { let (a, b) = (key(c[k]), key(c[(k + 1) % 3])); sides.entry((a.min(b), a.max(b))).or_default().push(t); } }
    for _ in 0..3 {
        let was = out.to_vec();
        for (t, c) in idx.iter().enumerate().filter(|(t, _)| was[*t] == Jacket || was[*t] == Trousers) {
            let near: Vec<Part> = (0..3).flat_map(|k| { let (a, b) = (key(c[k]), key(c[(k + 1) % 3])); sides[&(a.min(b), a.max(b))].clone() }).filter(|&o| o != t && (was[o] == Jacket || was[o] == Trousers)).map(|o| was[o]).collect();
            if near.len() > 1 && near.iter().filter(|&&p| p != was[t]).count() * 2 > near.len() { out[t] = near.into_iter().find(|&p| p != was[t]).unwrap(); }
        }
    }
}

/// How many triangles each part has in a file that may be one lump: each goes to the part of the original closest to it.
pub fn count(original: &Figure, parts: &[Part], file: &Figure) -> HashMap<Part, usize> {
    let tree = crate::bvh::Tree::new(&original.stands, &original.mesh.idx, 0..original.mesh.idx.len() as u32);
    let mut out = HashMap::new();
    for c in &file.mesh.idx { let p = c.map(|i| file.stands[i as usize]); if let Some(n) = tree.near((p[0] + p[1] + p[2]) / 3.0, None, 0.0) { *out.entry(parts[n.tri as usize]).or_default() += 1; } }
    out
}
