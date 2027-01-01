//! The six steps in a row. When a check fails, it tries again with more triangles; it never lowers a limit.
use crate::{bake::bake, check::{compare, Before, Check, Limits}, clean::clean, draw, figure::Figure, fill::fill, pack, parts, report, thin::{no_folds, thin}, wrap::wrap, Res};
use serde_json::{json, Value};
use std::path::Path;

pub struct Wish { pub triangles: Option<usize>, pub skin: usize, pub bytes: usize, pub pictures: bool }

pub struct Done { pub words: String, pub json: Value, pub passed: bool }

pub fn crush(input: &str, folder: &str, wish: &Wish) -> Res<Done> {
    let old = Figure::open(input)?;
    if old.paints.iter().any(|p| p.clear) { return Err("the figure has see-through paint; that is not understood yet".into()); }
    let size = |p: &Path| std::fs::metadata(p).map(|m| m.len() as usize).map_err(|e| e.to_string());
    let name = Path::new(input).file_stem().and_then(|s| s.to_str()).unwrap_or("figure");
    std::fs::create_dir_all(folder).map_err(|e| format!("cannot make the folder {folder}: {e}"))?;
    let cleaned = clean(&old);
    let before = Before::new(&old, &cleaned.kept, &cleaned.net);
    let mut whole = cleaned.net.clone();
    let (holes, openings) = fill(&mut whole);
    no_folds(&mut whole);
    let limits = Limits { bytes: wish.bytes, skin: wish.skin, ..crate::check::LIMITS };
    let mut words = format!("{input}: {:.2} MB, {} triangles, skin in {} pieces\n1. took away {} loose bits, closed {holes} small holes, left {openings} big openings\n", size(Path::new(input))? as f32 / 1e6, old.mesh.idx.len(), before.old.pieces, cleaned.loose_bits);
    for l in &old.left_out { words += &format!("   Not carried over: {l}\n"); }

    let mut goal = wish.triangles.unwrap_or(whole.idx.len() / 2).min(whole.idx.len());
    loop {
        let mut net = whole.clone();
        let fine = parts::fine(&net, old.rig.as_ref());
        thin(&mut net, &fine.points, goal);
        let mut skin = wish.skin;
        let (mesh, files) = loop {
            let w = wrap(&net)?;
            let p = bake(&w.mesh, old.rig.as_ref(), &before.old, &before.tree, skin, before.size() * 0.02);
            // The best quality that still fits; if none does, a smaller skin that is unwrapped and painted anew, never just shrunk.
            let fit = |web: bool, make: fn(&crate::picture::Picture, u8) -> Vec<u8>| (0..6).map(|k| 92 - k * 4).find_map(|q| {
                let file = pack::write(&old, &w.mesh, &make(&p, q), web);
                match file { Ok(f) if f.len() > wish.bytes * 95 / 100 => None, f => Some(f.map(|f| (f, q))) }
            }).transpose();
            if let (Some(plain), Some(web)) = (fit(false, pack::jpeg)?, fit(true, pack::webp)?) {
                words += &format!("2. {} triangles; {}\n3. skin in {} pieces on {skin} x {skin}, {:.0}% of it used\n4. old colours painted on\n5. packed, picture quality {} plain and {} for the web\n", net.idx.len(), fine.how, w.pieces, w.used * 100.0, plain.1, web.1);
                break (w.mesh, [("light", plain.0), ("web", web.0)]);
            }
            if skin <= 256 { return Err(format!("it does not fit {:.2} MB, even with a small skin", wish.bytes as f32 / 1e6)); }
            skin /= 2;
        };
        let mut all: Vec<(String, Vec<Check>)> = Vec::new();
        let mut opened = Vec::new();
        for (kind, data) in &files {
            let path = Path::new(folder).join(format!("{name}-{kind}.unchecked.glb"));
            std::fs::write(&path, data).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
            let fig = Figure::open(path.to_str().ok_or("the folder has a strange name")?)?;
            let mut checks = compare(&before, &fig, size(&path)?, &limits);
            if *kind == "light" { checks.push(Check { name: "opens everywhere", ok: fig.doc.json.get("extensionsUsed").is_none(), words: "plain GLB 2.0 with a JPEG skin, no extensions".into() }); }
            if !old.left_out.is_empty() { checks.push(Check { name: "nothing lost", ok: false, words: format!("lost: {}", old.left_out.join(", ")) }); }
            all.push((format!("{name}-{kind}"), checks));
            opened.push(fig);
        }
        let passed = all.iter().all(|(_, c)| c.iter().all(|c| c.ok));
        let more = all.iter().flat_map(|(_, c)| c).any(|c| !c.ok && ["outline", "shape", "moving", "size and place", "colours"].contains(&c.name));
        if more && goal < whole.idx.len() && wish.triangles.is_none() {
            words += &format!("   {} triangles were too few ({}); once more with more\n", mesh.idx.len(), all.iter().flat_map(|(_, c)| c).filter(|c| !c.ok).map(|c| c.name).collect::<Vec<_>>().join(", "));
            goal = (goal + whole.idx.len() / 8).min(whole.idx.len());
            continue;
        }
        let steps: Vec<String> = words.lines().skip(1).map(|l| l.trim().to_string()).collect();
        words += "6. opened again and measured\n\n";
        let mut list = Vec::new();
        for (stem, checks) in &all {
            // Only a file that passed gets its real name.
            let good = checks.iter().all(|c| c.ok);
            let file = format!("{stem}{}.glb", if good { "" } else { ".NOT-READY" });
            for old in [".NOT-READY", ""] { let _ = std::fs::remove_file(Path::new(folder).join(format!("{stem}{old}.glb"))); }
            std::fs::rename(Path::new(folder).join(format!("{stem}.unchecked.glb")), Path::new(folder).join(&file)).map_err(|e| e.to_string())?;
            words += &report::words(&file, checks);
            list.push(report::json(&file, checks));
        }
        if wish.pictures {
            let p = report::sheet(&before, &opened.iter().collect::<Vec<_>>(), 384);
            std::fs::write(Path::new(folder).join(format!("{name}-before-after.png")), p.png()).map_err(|e| e.to_string())?;
            words += &format!("Picture: {name}-before-after.png, {} sides; top: before\n", draw::SIDES);
        }
        let json = json!({ "input": input, "passed": passed, "steps": steps, "files": list });
        return Ok(Done { words, json, passed });
    }
}
