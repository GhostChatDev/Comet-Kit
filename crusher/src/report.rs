//! What the tool says, in words and as JSON, and the picture of before and after.
use crate::{check::{Before, Check}, draw::{look, picture, AsCard, Eye, Hit, SIDES}, figure::{Figure, Mesh}, picture::Picture};
use glam::Vec3;
use rayon::prelude::*;
use serde_json::{json, Value};

pub const NOT_HERE: &str = "opening in Godot and in three.js (crusher/check.sh does that)";

pub fn words(file: &str, checks: &[Check]) -> String {
    let mut out = format!("{file}\n");
    for c in checks { out += &format!("  {} {}: {}\n", if c.ok { "ok  " } else { "FAIL" }, c.name, c.words); }
    let bad = checks.iter().filter(|c| !c.ok).count();
    out += &if bad == 0 { format!("  All {} checks passed. Not checked by this tool: {NOT_HERE}.\n", checks.len()) } else { format!("  NOT READY: {bad} of {} checks failed.\n", checks.len()) };
    out
}

pub fn json(file: &str, checks: &[Check]) -> Value {
    json!({ "file": file, "passed": checks.iter().all(|c| c.ok), "notCheckedHere": NOT_HERE,
        "checks": checks.iter().map(|c| json!({ "name": c.name, "ok": c.ok, "words": c.words })).collect::<Vec<_>>() })
}

fn shade(m: &Mesh, c: [u32; 3], h: &Hit, eye: &Eye) -> f32 {
    let n = (0..3).map(|k| m.nor[c[k] as usize] * h.share[k]).sum::<Vec3>().normalize_or_zero();
    0.45 + 0.65 * n.dot(eye.lamp()).max(0.0)
}

/// Eight sides in a row: first the old figure, then each new one, all seen as a graphics card shows them.
pub fn sheet(b: &Before, new: &[&Figure], size: usize) -> Picture {
    let (idx, ground) = (b.idx(), Vec3::new(0.72, 0.77, 0.83));
    let eyes = Eye::all_of(b.low, b.high, size * 2);
    let rows = new.len() + 1;
    let tiles: Vec<Picture> = (0..rows * SIDES).into_par_iter().map(|i| {
        let eye = &eyes[i % SIDES];
        if i < SIDES {
            let m = &b.fig.mesh;
            return picture(&look(&b.fig.stands, &idx, eye), 2, ground, |h| b.old.colour(b.kept[h.tri as usize], h.share) * shade(m, idx[h.tri as usize], h, eye));
        }
        let f = new[i / SIDES - 1];
        let card = AsCard::new(f);
        picture(&look(&f.stands, &f.mesh.idx, eye), 2, ground, |h| card.colour(h, eye, 2) * shade(&f.mesh, f.mesh.idx[h.tri as usize], h, eye))
    }).collect();
    let mut dots = Vec::with_capacity(size * size * rows * SIDES);
    for y in 0..size * rows { for side in 0..SIDES { dots.extend(&tiles[y / size * SIDES + side].dots[y % size * size..][..size]); } }
    Picture { w: size * SIDES, h: size * rows, dots }
}
