//! Crushes a figure part by part: face, hair, hands, clothes and shoes each on their own, then one skin for all.
//! In three sizes: "hero" for a figure close to the camera, "phone" for the rest, "middle" between the two.
use crate::{assemble::{build, write, Packing}, atlas::Tri, bvh::Tree, check::Check, crush::Done, faults::Tones, figure::Figure, fingers::fingers, gap::tuck_in, hold::thin_and_hold, judge::judge, lash, mend::touch_up, regions::{regions, Part, PARTS}, report, seen::{self, frames}, spend::{budget, thin_part, without_trimmings}, Res};
use serde_json::json;
use std::{collections::HashMap, path::Path};

/// `close` adds the finish for close pictures: more eyes on face, collar, hands and shoes, round lids, straight soles. A
/// figure of 9,000 triangles has too few for so many wishes and got worse by it; one of 20,000 did not need it.
/// `jacket` are triangles the jacket gets on top of its share: in a light figure its stitches and sleeves need them most.
pub struct Size { pub name: &'static str, pub triangles: usize, jacket: usize, packing: Packing, bytes: usize, web_bytes: usize, outline: f32, moving: f32, close: bool }

pub const SIZES: [Size; 3] = [
    Size { name: "hero", triangles: 20000, jacket: 0, packing: Packing { colour: 90, relief: 88, relief_size: 2048 }, bytes: 2_600_000, web_bytes: 1_200_000, outline: 0.99, moving: 0.98, close: false },
    Size { name: "middle", triangles: 15000, jacket: 1000, packing: Packing { colour: 80, relief: 85, relief_size: 1024 }, bytes: 1_600_000, web_bytes: 1_000_000, outline: 0.98, moving: 0.97, close: true },
    Size { name: "phone", triangles: 9000, jacket: 1000, packing: Packing { colour: 75, relief: 85, relief_size: 1024 }, bytes: 1_300_000, web_bytes: 1_000_000, outline: 0.97, moving: 0.96, close: false },
];

/// A shoe with fewer triangles than this gets its laces painted on.
const LACES: usize = 700;

/// With `pictures` it also draws each size beside the original, from eight sides.
pub fn crush_parts(input: &str, folder: &str, sizes: &[&Size], pictures: bool) -> Res<Done> {
    let original = Figure::open(input)?;
    let parts_before = regions(&original)?;
    let mut fig = Figure::open(input)?;
    let mut parts = parts_before.clone();
    lash::strips(&mut fig, &mut parts);
    let seen = seen::seen(&fig, &frames(&fig), 1);
    let count = |want: &dyn Fn(usize) -> bool, k: Part| (0..parts.len()).filter(|&t| parts[t] == k && want(t)).count();
    let have: HashMap<Part, usize> = PARTS.iter().map(|&k| (k, count(&|t| seen.ever[t], k))).collect();
    let name = Path::new(input).file_stem().and_then(|s| s.to_str()).unwrap_or("figure");
    std::fs::create_dir_all(folder).map_err(|e| format!("cannot make the folder {folder}: {e}"))?;
    let mut words = format!("{input}: {} triangles in {} parts; {} never seen\n", original.mesh.idx.len(), have.values().filter(|&&n| n > 0).count(), seen.ever.iter().filter(|s| !**s).count());
    let (mut list, mut passed) = (Vec::new(), true);
    for size in sizes {
        let mut goal = budget(&have, size.triangles - size.jacket, &HashMap::from([(Part::Lashes, have[&Part::Lashes])]));
        *goal.entry(Part::Jacket).or_default() += size.jacket;
        let painted = paint_on(&fig, &parts, &seen.ever, goal[&Part::Shoes]);
        let stays: Vec<bool> = seen.ever.iter().zip(&painted).map(|(e, p)| *e && !*p).collect();
        let (tris, held) = thin_and_hold(&original, &parts_before, &fig, &painted, size.close, &lids(&fig, &parts, size.close), |k, hold, share| thin(&fig, &parts, &stays, &seen.much, k, (goal[&k] as f32 * share) as usize, hold));
        words += &format!("\n{}: {} triangles: {}\n", size.name, tris.len(), PARTS.iter().map(|&k| format!("{} {}", k.name(), tris.iter().filter(|t| t.2 == k).count())).collect::<Vec<_>>().join(", "));
        let mut fig = fig.clone();
        let tucked = tuck_in(&mut fig, &tris, &Tones::of(&original, &parts_before));
        let mut built = build(&fig, &tris, &seen, &painted, 2048, size.close)?;
        let touched = touch_up(&original, &parts_before, &fig, &mut built, size.packing, !size.close)?;
        words += &format!("{held}\nskin under the clothes: {tucked} points pushed in where it came through\ncolours: {touched} dark dots touched up with the colour beside them\n");
        let mut opened = Vec::new();
        for web in [false, true] {
            let stem = format!("{name}-{}{}", size.name, if web { "-web" } else { "" });
            let path = Path::new(folder).join(format!("{stem}.unchecked.glb"));
            let data = write(&fig, &built, size.packing, web)?;
            std::fs::write(&path, &data).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
            let file = Figure::open(path.to_str().ok_or("the folder has a strange name")?)?;
            let checks = measure(&original, &parts_before, &file, data.len(), size, web);
            let good = checks.iter().all(|c| c.ok);
            passed &= good;
            let last = format!("{stem}{}.glb", if good { "" } else { ".NOT-READY" });
            for old in [".NOT-READY", ""] { let _ = std::fs::remove_file(Path::new(folder).join(format!("{stem}{old}.glb"))); }
            std::fs::rename(&path, Path::new(folder).join(&last)).map_err(|e| e.to_string())?;
            words += &report::words(&last, &checks);
            list.push(report::json(&last, &checks));
            opened.push(file);
        }
        if pictures {
            let (picture, sheet) = (format!("{name}-{}-before-after.png", size.name), report::parts_sheet(&original, &opened.iter().collect::<Vec<_>>(), 384));
            std::fs::write(Path::new(folder).join(&picture), sheet.png()).map_err(|e| e.to_string())?;
            words += &format!("Picture: {picture}; top: before\n");
        }
    }
    // What was done, without the long list of checks: those stand with each file.
    let steps: Vec<&str> = words.lines().filter(|l| !l.is_empty() && !l.starts_with(' ') && !l.ends_with(".glb") && !l.starts_with("Picture")).collect();
    Ok(Done { json: json!({ "input": input, "passed": passed, "steps": steps, "files": list }), words, passed })
}

/// Thins one part, each of its paints on its own. `hold` are points that must stay, `share` a part of its triangles.
fn thin(fig: &Figure, parts: &[Part], stays: &[bool], much: &[f32], k: Part, goal: usize, hold: &[bool]) -> Vec<Tri> {
    let m = &fig.mesh;
    let all = (0..parts.len()).filter(|&t| parts[t] == k && stays[t]).count().max(1);
    (0..fig.paints.len() as u32).flat_map(|paint| {
        let mine: Vec<usize> = (0..parts.len()).filter(|&t| parts[t] == k && stays[t] && m.paint[t] == paint).collect();
        let (net, much): (Vec<[u32; 3]>, Vec<f32>) = mine.iter().map(|&t| (m.idx[t], much[t])).unzip();
        thin_part(fig, &net, &much, hold, k, goal * mine.len() / all).into_iter().map(move |c| (c, paint, k))
    }).collect()
}

/// The points round the eyes, up to 15 mm from them on a grown person. The crease of a lid is a soft line that one looks at more than at anything else.
fn lids(fig: &Figure, parts: &[Part], close: bool) -> Vec<bool> {
    let m = &fig.mesh;
    let mut hold = vec![false; m.pos.len()];
    if !close { return hold; }
    let eyes = Tree::new(&m.pos, &m.idx, (0..parts.len() as u32).filter(|&t| parts[t as usize] == Part::Eyes));
    for (c, _) in m.idx.iter().zip(parts).filter(|(_, p)| **p == Part::Face) { for &i in c { if eyes.near(m.pos[i as usize], None, 0.0).is_some_and(|e| e.far < fig.tall() * 0.009) { hold[i as usize] = true; } } }
    hold
}

/// The old triangles that are painted on instead: the laces of a shoe that gets few triangles.
fn paint_on(fig: &Figure, parts: &[Part], ever: &[bool], goal: usize) -> Vec<bool> {
    let mut painted = vec![false; parts.len()];
    for paint in 0..fig.paints.len() as u32 {
        let mine: Vec<usize> = (0..parts.len()).filter(|&t| parts[t] == Part::Shoes && ever[t] && fig.mesh.paint[t] == paint).collect();
        let all = (0..parts.len()).filter(|&t| parts[t] == Part::Shoes && ever[t]).count().max(1);
        if mine.is_empty() || goal * mine.len() / all >= LACES { continue; }
        let stay = without_trimmings(fig, &mine.iter().map(|&t| fig.mesh.idx[t]).collect::<Vec<_>>());
        mine.iter().zip(&stay).filter(|(_, s)| !**s).for_each(|(&t, _)| painted[t] = true);
    }
    painted
}

/// The finished file, opened again, against the original.
pub fn measure(original: &Figure, parts: &[Part], file: &Figure, bytes: usize, size: &Size, web: bool) -> Vec<Check> {
    let v = judge(original, parts, file);
    let part = |f: &dyn Fn(&(usize, usize, usize)) -> String| PARTS.iter().filter_map(|k| v.colour.get(k).map(|c| format!("{} {}", k.name(), f(c)))).collect::<Vec<_>>().join(", ");
    let (dots, strong, specks) = v.colour.values().fold((0, 0, 0), |a, c| (a.0 + c.0, a.1 + c.1, a.2 + c.2));
    let hands = fingers(file);
    let good = hands.each_ref().map(|h| h.iter().filter(|f| f.good()).count());
    let least = hands.iter().flatten().fold((usize::MAX, usize::MAX), |a, f| (a.0.min(f.sides), a.1.min(f.rings)));
    let (a, b) = (original.rig.as_ref().unwrap(), file.rig.as_ref());
    let same = b.is_some_and(|b| a.names == b.names && a.moves.len() == b.moves.len() && a.moves.iter().zip(&b.moves).all(|(x, y)| x.name == y.name && x.tracks.len() == y.tracks.len() && (x.long - y.long).abs() < 1e-3));
    let most = if web { size.web_bytes } else { size.bytes };
    let check = |name, ok, words| Check { name, ok, words };
    vec![
        check("outline", v.outline.0 >= size.outline, format!("the worst of 16 directions covers {:.2}% ({} degrees round from the front; limit {:.0}%)", v.outline.0 * 100.0, v.outline.1 as f32 * 22.5, size.outline * 100.0)),
        check("colours", strong * 200 <= dots, format!("dots that differ strongly: {} (limit 0.50% of all)", part(&|c| format!("{:.2}%", c.1 as f32 * 100.0 / c.0.max(1) as f32)))),
        check("no specks", specks + v.specks_fresh == 0, format!("{specks} dark specks in all 16 pictures: {}; {} from 16 other directions (limit 0 and 0)", part(&|c| c.2.to_string()), v.specks_fresh)),
        check("no patches", v.patches == 0, format!("{} patches of a wrong colour inside a part, from all 32 directions (limit 0)", v.patches)),
        check("five fingers", good == [5, 5], format!("{} and {} separate fingers with round tips; the least has {} sides and {} places to bend (limits 5 and 3)", good[0], good[1], least.0, least.1)),
        check("moving", v.outline_moving >= size.moving, format!("in all {} frames of all moves, from 8 sides, the outlines cover {:.2}% or more (limit {:.0}%)", v.through.0, v.outline_moving * 100.0, size.moving * 100.0)),
        check("no skin through clothes", v.through.2 == 0, format!("{} dots in the worst frame, {} views in all show any; the original has up to {} (limit 0)", v.through.2, v.through_at.len(), v.through.1)),
        check("bones and moves", same, format!("{} bones and {} moves ({})", b.map_or(0, |b| b.names.len()), b.map_or(0, |b| b.moves.len()), b.map_or(String::new(), |b| b.moves.iter().map(|m| m.name.as_str()).collect::<Vec<_>>().join(", ")))),
        check("light", bytes <= most && file.mesh.idx.len() <= size.triangles, format!("{:.2} MB (limit {:.2}), {} triangles (limit {}), skins {}", bytes as f32 / 1e6, most as f32 / 1e6, file.mesh.idx.len(), size.triangles, { let mut s: Vec<String> = file.paints.iter().filter_map(|p| p.picture.as_ref()).map(|p| format!("{} x {}", p.w, p.h)).collect(); s.dedup(); s.join(", ") })),
    ]
}
