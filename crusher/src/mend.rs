//! Looks at its own work from all round and mends what it sees, like a painter who steps back from the picture:
//! a dark speck gets the true colour that lies beside it.
use crate::{assemble::{write, Built, Packing}, atlas::NOBODY, draw::AsCard, faults::{around, blobs, bright, Pair, DARKER}, figure::Figure, glb::Doc, hold::all_round, picture::light, regions::Part, Res};
use glam::{Vec2, Vec3};
use rayon::prelude::*;

/// Darker than any hair of a lock (of 255).
const BLACK: f32 = 30.0;

/// Touches up dark specks on the finished skins. Looks at the packed file, as a phone would show it, from 160 directions, first the
/// plain file and then the one for the web, which is packed in another way.
pub fn touch_up(original: &Figure, parts: &[Part], fig: &Figure, built: &mut Built, packing: Packing, hem: bool) -> Res<usize> {
    let (eyes, n) = all_round(original, 160);
    let (mut all, mut look, mut web, mut round): (usize, Vec<usize>, bool, i64) = (0, (0..eyes.len()).collect(), false, 0);
    for _ in 0..16 {
        let file = Figure::new(Doc::read(&write(fig, built, packing, web)?)?)?;
        let card = AsCard::new(&file);
        // Asked a little more strictly than the check, so that packing the picture once more does not bring one back.
        let found: Vec<(usize, bool, Vec2, f32, [Vec<(Part, Vec3)>; 3])> = look.par_iter().flat_map_iter(|&e| {
            let eye = &eyes[e];
            let v = Pair::new(original, parts, &file, &card, eye);
            // The nearly black layer under the hair may show as a shade, but not as single dots between the tips. Looked for
            // once only: what stands alone after a touch is the rest of a true shade.
            let black = |i: usize| v.is[i].is_some_and(|c| bright(c) < BLACK);
            let was_black = |i: usize| around(i, n, 4).filter(|&k| v.was[k].is_some_and(|w| bright(w.1) < BLACK)).count();
            let dots: Vec<bool> = (0..n * n).map(|i| hem && round == 0 && !web && black(i) && was_black(i) < 12 && around(i, n, 3).filter(|&k| black(k)).count() <= 6).collect();
            let hem = blobs(&dots, n).into_iter().filter(|b| b.len() <= 6 && v.was[b[0]].is_some_and(|w| matches!(w.0, Part::Hair | Part::Face)) && around(b[0], n, 4).any(|k| v.was[k].is_some_and(|w| w.0 == Part::Hair)));
            // Only dust: a dark place of many dots is no speck but a button or a shadow, and stays.
            v.specks(DARKER * 0.75).into_iter().filter(|b| b.len() <= 12).chain(hem).collect::<Vec<_>>().into_iter().flatten().map(|i| {
                let h = &v.b.hits[i];
                let c = file.mesh.idx[h.tri as usize].map(|k| k as usize);
                let uv = (0..3).map(|k| file.mesh.uv[c[k]] * h.share[k]).sum::<Vec2>();
                // How many dots of the skin fall into one dot of the screen here.
                let (p, u) = (c.map(|k| file.stands[k]), c.map(|k| file.mesh.uv[k]));
                let dense = ((u[1] - u[0]).perp_dot(u[2] - u[0]).abs() / (p[1] - p[0]).cross(p[2] - p[0]).length().max(1e-12)).sqrt() * eye.dot();
                (e, file.mesh.paint[h.tri as usize] == 0, uv, dense, [4, 8, 14].map(|r| around(i, n, r).filter_map(|k| v.was[k]).collect()))
            }).collect::<Vec<_>>()
        }).collect();
        // First only the sides that showed something; when they are clean, all of them once more.
        if found.is_empty() || round >= 4 {
            if look.len() == eyes.len() || round >= 4 { if web { break; } web = true; }
            (look, round) = ((0..eyes.len()).collect(), 0);
            continue;
        }
        look = found.iter().map(|f| f.0).collect::<std::collections::BTreeSet<_>>().into_iter().collect();
        all += found.len();
        round += 1;
        for (_, body, uv, dense, near) in found {
            let Some(s) = (if body { Some(&mut built.body) } else { built.clear.as_mut() }) else { continue };
            let size = s.layout.size;
            let (x, y) = ((uv.x * size as f32) as i64, (uv.y * size as f32) as i64);
            let at = |x: i64, y: i64| (x >= 0 && y >= 0 && x < size as i64 && y < size as i64).then(|| y as usize * size + x as usize);
            let Some(home) = at(x, y).filter(|&i| s.layout.own[i] != NOBODY) else { continue };
            let piece = s.layout.piece[s.layout.own[home] as usize];
            // Only the same part may lend its colour: the neck beside a collar is no colour for the collar.
            let part = s.net.paint[s.layout.own[home] as usize];
            // Only hair. On cloth, skin or a shoe such a touch leaves a little square, or a hole in a button: there the form
            // and the folds must be right instead.
            if part != Part::Hair as u32 { continue; }
            // Where there is none of it close by, a hair over the forehead say, it is looked for a little further off.
            let colour = |w: &Vec<(Part, Vec3)>| { let mut c: Vec<Vec3> = w.iter().filter(|w| w.0 as u32 == part).map(|w| w.1).collect(); c.sort_by(|a, b| bright(*a).total_cmp(&bright(*b))); c.get(c.len() / 2).copied() };
            let Some(target) = colour(&near[0]).or_else(|| colour(&near[1])).or_else(|| colour(&near[2])) else { continue };
            // Close by, touches from many sides would be seen as a stripe: there they are as small as can be.
            let reach = if hem { (dense * size as f32).ceil().clamp(1.0, 3.0) } else { (dense * size as f32 / 2.0).round().clamp(0.0, 1.0) } as i64;
            for dy in -reach..=reach { for dx in -reach..=reach {
                let Some(i) = at(x + dx, y + dy) else { continue };
                if s.layout.own[i] == NOBODY || s.layout.piece[s.layout.own[i] as usize] != piece { continue; }
                let have = crate::picture::seen(light(s.skin.colour.dots[i]));
                if bright(have) < bright(target) { s.skin.colour.dots[i] = target.to_array().map(|v| v.round() as u8); }
            } }
        }
    }
    Ok(all)
}
