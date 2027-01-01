//! The whole way on a figure of our own. First the problem must show, then the crusher must solve it, and every check
//! must still be able to say no. CRUSHER_MODEL names another model; check.sh gives the person with bones and moves.
use comet_crusher::{check::{compare, Before, Limits, LIMITS}, clean::{clean, Net}, crush::{crush, Wish}, figure::Figure, parts};
use glam::Vec3;
use std::{path::{Path, PathBuf}, process::Command};

fn tool(args: &[&str]) {
    let out = Command::new(env!("CARGO_BIN_EXE_test_figure")).args(args).output().unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
}

#[test]
fn a_heavy_figure_becomes_light_and_every_check_can_say_no() {
    let model = std::env::var("CRUSHER_MODEL").unwrap_or(concat!(env!("CARGO_MANIFEST_DIR"), "/../site/assets/detailed3d/keeper_helm.glb").into());
    // A folder for each model, so two runs can go side by side.
    let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(Path::new(&model).file_stem().unwrap());
    std::fs::create_dir_all(&folder).unwrap();
    let at = |name: &str| folder.join(name).to_str().unwrap().to_string();
    let (heavy, shrunk) = (at("heavy.glb"), at("shrunk.glb"));
    tool(&["make", &model, &heavy]);
    tool(&["shrink", &heavy, &shrunk]);
    let old = Figure::open(&heavy).unwrap();
    let cleaned = clean(&old);
    let before = Before::new(&old, &cleaned.kept, &cleaned.net);
    let failed = |new: &Figure| -> Vec<&'static str> {
        let limits = Limits { bytes: usize::MAX, ..LIMITS };
        compare(&before, new, 0, &limits).iter().filter(|c| !c.ok).map(|c| c.name).collect()
    };

    // The test figure has the problem: 6,000 triangles, every one a piece of its own, loose bits and holes.
    assert!((5900..6100).contains(&old.mesh.idx.len()), "{} triangles", old.mesh.idx.len());
    assert_eq!(before.old.pieces, old.mesh.idx.len());
    assert_eq!(cleaned.loose_bits, 5);
    assert!(failed(&old).contains(&"no holes"));

    // Just shrinking the picture is wrong, and the check sees it.
    assert!(failed(&Figure::open(&shrunk).unwrap()).contains(&"no cracks"));

    // The crusher.
    let done = crush(&heavy, &at("out"), &Wish { triangles: None, skin: 2048, bytes: 1_000_000, pictures: false }).unwrap();
    assert!(done.passed, "{}", done.words);
    for kind in ["light", "web"] {
        assert!(std::fs::metadata(at(&format!("out/heavy-{kind}.glb"))).unwrap().len() < 1_000_000);
    }

    // Hands are small: they keep nearly all their triangles, also when half of all go. A finger without its corners is a spike.
    if old.rig.is_some() {
        let hands = |net: &Net, rig| { let on = parts::fine(net, rig).hands; net.idx.iter().filter(|c| c.iter().any(|&i| on[i as usize])).count() };
        let new = Figure::open(&at("out/heavy-light.glb")).unwrap();
        let (was, is) = (hands(&cleaned.net, old.rig.as_ref()), hands(&clean(&new).net, new.rig.as_ref()));
        assert!(was > 100 && is * 10 >= was * 9, "{is} of {was} triangles of the hands are left");
    }

    // Now spoil the good file in one way after the other. Each time the right check must fail.
    let light = || Figure::open(&at("out/heavy-light.glb")).unwrap();
    let mut f = light();
    f.stands.iter_mut().for_each(|p| *p += Vec3::X * before.size() * 0.02);
    assert!(failed(&f).contains(&"size and place"), "moved aside");
    let mut f = light();
    f.stands.iter_mut().for_each(|p| *p *= 1.03);
    assert!(failed(&f).contains(&"size and place"), "made larger");
    let mut f = light();
    f.mesh.idx.remove(0);
    f.mesh.paint.remove(0);
    assert!(failed(&f).contains(&"no holes"), "one triangle gone");
    let mut f = light();
    f.paints[0].picture.as_mut().unwrap().dots.iter_mut().for_each(|c| c.swap(0, 2));
    assert!(failed(&f).contains(&"colours"), "red and blue changed over");
    let mut f = light();
    f.stands.iter_mut().zip(&f.mesh.nor).for_each(|(p, n)| *p -= *n * before.size() * 0.012);
    assert!(failed(&f).contains(&"outline"), "made thinner");
    if old.rig.is_some() {
        let mut f = light();
        f.rig = None;
        assert!(failed(&f).contains(&"bones and moves"), "bones lost");
        let mut f = light();
        f.rig.as_mut().unwrap().moves.pop();
        assert!(failed(&f).contains(&"bones and moves"), "a move lost");
        let mut f = light();
        f.mesh.joints.iter_mut().for_each(|j| *j = [0; 4]);
        assert!(failed(&f).contains(&"moving"), "the skin hangs on the wrong bones");
        // Without the names of the bones the shape must lead to the same places.
        let (a, b) = (parts::fine(&cleaned.net, old.rig.as_ref()).points, parts::fine(&cleaned.net, None).points);
        let (both, any) = a.iter().zip(&b).fold((0, 0), |(both, any), (&a, &b)| (both + usize::from(a && b), any + usize::from(a || b)));
        assert!(both * 10 > any * 8, "face and hands by shape: {both} of {any} points");
    }
}

#[test]
fn a_file_it_cannot_do_gets_a_plain_no() {
    let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR"));
    let wish = Wish { triangles: None, skin: 2048, bytes: 1_000_000, pictures: false };
    let no = |name: &str, data: &[u8]| {
        let path = folder.join(name);
        std::fs::write(&path, data).unwrap();
        crush(path.to_str().unwrap(), folder.join("no").to_str().unwrap(), &wish).err().expect("a no")
    };
    assert!(no("text.glb", b"hello").contains("not a GLB"));
    let knight = std::fs::read(concat!(env!("CARGO_MANIFEST_DIR"), "/../models/blocks/knight.glb")).unwrap();
    assert!(no("half.glb", &knight[..knight.len() / 2]).contains("ends too early"));
    // The block heroes move without one skin on bones. Saying so is better than losing their moves.
    assert!(no("knight.glb", &knight).contains("not understood yet"));
}
