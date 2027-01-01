//! A figure crushed part by part. CRUSHER_PERSON names our own person with all its parts; check.sh gives tests/person.glb.
use comet_crusher::{figure::Figure, fingers::fingers, picture::Picture, regions::{regions, Part}, split::{crush_parts, measure, SIZES}};
use std::path::PathBuf;

#[test]
fn a_figure_in_parts_keeps_its_fingers_its_colours_and_its_moves() {
    let Ok(person) = std::env::var("CRUSHER_PERSON") else { return eprintln!("no CRUSHER_PERSON: crusher/check.sh runs this test") };
    let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join("parts");
    let size = |name: &str| SIZES.iter().find(|s| s.name == name).unwrap();
    let phone = size("phone");
    let done = crush_parts(&person, folder.to_str().unwrap(), &[phone, size("middle")], true).unwrap();
    // The door for an AI (mcp/tools_crush.mjs) lives on this: for each size the plain file first, then the web one, and a picture.
    let files: Vec<&str> = done.json["files"].as_array().unwrap().iter().map(|f| f["file"].as_str().unwrap()).collect();
    assert_eq!(files.iter().map(|f| f.trim_end_matches(".glb").trim_end_matches(".NOT-READY")).collect::<Vec<_>>(), ["person-phone", "person-phone-web", "person-middle", "person-middle-web"]);
    for f in files.iter().copied().chain(["person-phone-before-after.png", "person-middle-before-after.png"]) { assert!(folder.join(f).is_file(), "{f} is missing"); }
    // Every check but the two that ask for a clean zero must pass; those may not get worse than they are.
    for file in done.json["files"].as_array().unwrap() {
        let middle = file.to_string().contains("-middle");
        for c in file["checks"].as_array().unwrap() {
            let (name, words) = (c["name"].as_str().unwrap(), c["words"].as_str().unwrap());
            let first = || words.split(' ').next().unwrap().parse::<usize>().unwrap();
            match name {
                "no specks" => { assert!(first() <= if middle { 4 } else { 8 }, "{words}"); for part in ["brows 0", "hands 0", "trousers 0"] { assert!(words.contains(part), "{words}"); } }
                "no patches" => assert!(first() <= 3, "{words}"),
                _ => assert!(c["ok"].as_bool().unwrap(), "{name}: {words}"),
            }
        }
    }
    let path = std::fs::read_dir(&folder).unwrap().map(|f| f.unwrap().path()).find(|p| { let n = p.file_name().unwrap().to_str().unwrap(); n.contains("-phone.") && n.ends_with(".glb") }).unwrap();
    let original = Figure::open(&person).unwrap();
    let parts = regions(&original).unwrap();
    for p in [Part::Face, Part::Hair, Part::Hands, Part::Jacket, Part::Collar, Part::Trousers, Part::Shoes] { assert!(parts.iter().filter(|&&q| q == p).count() > 1000, "{} not found", p.name()); }

    // The dark lining of a cuff belongs to the jacket, also when dark is closer to blue than to yellow.
    let arm = |t: usize| original.mesh.idx[t].iter().all(|&i| original.stands[i as usize].x.abs() > 0.3);
    assert_eq!((0..parts.len()).filter(|&t| parts[t] == Part::Trousers && arm(t)).count(), 0, "trousers on an arm");

    // Spoil it: the checks must see it.
    let open = || Figure::open(path.to_str().unwrap()).unwrap();
    let failed = |f: &Figure| -> Vec<&'static str> { measure(&original, &parts, f, 0, phone, false).iter().filter(|c| !c.ok).map(|c| c.name).collect() };
    let mut f = open();
    let tip = f.rig.as_ref().unwrap().names.iter().position(|n| n == "middle2_l").unwrap() as u16;
    let m = &mut f.mesh;
    let stay: Vec<bool> = m.idx.iter().map(|c| !c.iter().any(|&i| (0..4).any(|k| m.joints[i as usize][k] == tip && m.weights[i as usize][k] > 0.5))).collect();
    let mut t = 0;
    m.idx.retain(|_| { t += 1; stay[t - 1] });
    t = 0;
    m.paint.retain(|_| { t += 1; stay[t - 1] });
    assert_eq!(fingers(&f).map(|h| h.iter().filter(|f| f.good()).count()).iter().min(), Some(&4), "a finger cut off");
    assert!(failed(&f).contains(&"five fingers"));
    // Hands that grew by a centimetre come through the cuffs: that is real skin through clothes.
    let mut f = open();
    let wrist = f.rig.as_ref().unwrap().names.iter().position(|n| n == "hand_l").unwrap() as u16;
    let m = &mut f.mesh;
    for i in 0..m.pos.len() { if (0..4).any(|k| m.joints[i][k] == wrist && m.weights[i][k] > 0.3) && m.pos[i].y > 0.83 && m.paint[m.idx.iter().position(|c| c.contains(&(i as u32))).unwrap()] == 0 { let n = m.nor[i]; m.pos[i] += n * 0.012; } }
    f.stands = f.rig.as_ref().unwrap().pose(&f.mesh, None);
    assert!(failed(&f).contains(&"no skin through clothes"), "skin pushed out was not seen");
    let mut f = open();
    let skin: &mut Picture = f.paints[0].picture.as_mut().unwrap();
    for y in (0..skin.h).step_by(97) { for x in (0..skin.w).step_by(97) { for k in 0..25 { skin.dots[(y + k / 5).min(skin.h - 1) * skin.w + (x + k % 5).min(skin.w - 1)] = [0; 3]; } } }
    let seen = measure(&original, &parts, &f, 0, phone, false);
    let specks = seen.iter().find(|c| c.name == "no specks").unwrap();
    assert!(!specks.ok && specks.words.split(' ').next().unwrap().parse::<usize>().unwrap() > 200, "{}", specks.words);
}

#[test]
fn a_lump_is_not_taken_for_parts() {
    let keeper = concat!(env!("CARGO_MANIFEST_DIR"), "/../site/assets/detailed3d/keeper_helm.glb");
    assert!(regions(&Figure::open(keeper).unwrap()).err().unwrap().contains("bones"));
}
