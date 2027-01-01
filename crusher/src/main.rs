use comet_crusher::{check::{compare, Before, Limits, LIMITS}, clean::clean, crush::{crush, Wish}, figure::Figure, regions::{count, regions, PARTS}, report, split::{crush_parts, Size, SIZES}, Res};

const USE: &str = "Comet Crusher: a heavy 3D figure in, a light one out.
  crush FIGURE.glb FOLDER [--triangles N] [--skin 2048] [--max-mb 1] [--pictures] [--json]
  crush parts ORIGINAL.glb FOLDER [hero|middle|phone] [--pictures] [--json]  a figure made of parts, each crushed on its own, in three sizes
  crush check OLD.glb NEW.glb [--max-mb 1] [--json]      only compare two files
  crush count ORIGINAL.glb [OTHER.glb ...]               triangles of each part, and the skin pictures
It ends with 0 when every check passed, with 1 when one failed, with 2 when it could not do the work.";

fn run() -> Res<bool> {
    let mut args: Vec<String> = std::env::args().skip(1).collect();
    let mut take = |name: &str, wide: usize| args.iter().position(|a| a == name).map(|i| args.drain(i..(i + wide).min(args.len())).next_back().unwrap_or_default());
    let number = |v: Option<String>, name: &str| v.map(|v| v.parse::<f64>().ok().filter(|v| *v > 0.0).ok_or(format!("{name} needs a number above 0"))).transpose();
    let triangles = number(take("--triangles", 2), "--triangles")?.map(|v| v as usize);
    let skin = number(take("--skin", 2), "--skin")?.unwrap_or(2048.0) as usize;
    let bytes = (number(take("--max-mb", 2), "--max-mb")?.unwrap_or(1.0) * 1e6) as usize;
    let (pictures, json) = (take("--pictures", 1).is_some(), take("--json", 1).is_some());
    if !skin.is_power_of_two() || !(256..=2048).contains(&skin) { return Err("--skin must be 256, 512, 1024 or 2048".into()); }
    match args.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["check", old, new] => {
            let (a, b) = (Figure::open(old)?, Figure::open(new)?);
            let c = clean(&a);
            let size = std::fs::metadata(new).map_err(|e| e.to_string())?.len() as usize;
            let checks = compare(&Before::new(&a, &c.kept, &c.net), &b, size, &Limits { bytes, skin, ..LIMITS });
            if json { println!("{}", report::json(new, &checks)) } else { print!("{}", report::words(new, &checks)) }
            Ok(checks.iter().all(|c| c.ok))
        }
        ["parts", input, folder, ..] if args.len() <= 4 => {
            let sizes: Vec<&Size> = SIZES.iter().filter(|s| args.get(3).is_none_or(|a| a == s.name)).collect();
            if sizes.is_empty() { return Err("the sizes are hero, middle and phone".into()); }
            let done = crush_parts(input, folder, &sizes, pictures)?;
            if json { println!("{}", done.json) } else { print!("{}", done.words) }
            Ok(done.passed)
        }
        ["count", original, ..] => {
            let a = Figure::open(original)?;
            let parts = regions(&a)?;
            let files: Vec<Figure> = args[2..].iter().map(|p| Figure::open(p)).collect::<Res<_>>()?;
            let all: Vec<_> = std::iter::once(PARTS.iter().map(|&p| (p, parts.iter().filter(|&&q| q == p).count())).collect()).chain(files.iter().map(|f| count(&a, &parts, f))).collect();
            for p in PARTS { println!("{:10}{}", p.name(), all.iter().map(|c: &std::collections::HashMap<_, _>| format!("{:>10}", c.get(&p).copied().unwrap_or(0))).collect::<String>()); }
            println!("{:10}{}", "all", std::iter::once(&a).chain(&files).map(|f| format!("{:>10}", f.mesh.idx.len())).collect::<String>());
            for (f, name) in std::iter::once(&a).chain(&files).zip(&args[1..]) { println!("skin of {name}: {}", f.paints.iter().filter_map(|p| p.picture.as_ref()).map(|p| format!("{} x {}", p.w, p.h)).collect::<Vec<_>>().join(", ")); }
            Ok(true)
        }
        [input, folder] if input != "check" => {
            let done = crush(input, folder, &Wish { triangles, skin, bytes, pictures })?;
            if json { println!("{}", done.json) } else { print!("{}", done.words) }
            Ok(done.passed)
        }
        _ => Err(USE.into()),
    }
}

fn main() {
    std::process::exit(match run() { Ok(true) => 0, Ok(false) => 1, Err(e) => { eprintln!("{e}"); 2 } });
}
