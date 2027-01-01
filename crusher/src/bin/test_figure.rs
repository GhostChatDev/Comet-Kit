//! Makes the heavy test figure out of one of Comet Kit's own models, the way picture-to-3D tools leave theirs:
//! one skin of about 6,000 triangles, a separate scrap of a huge picture for every triangle, loose bits and holes.
//!   test_figure make MODEL.glb OUT.glb [TRIANGLES]
//!   test_figure shrink HEAVY.glb OUT.glb       the wrong way: only the picture is made smaller
use comet_crusher::{bvh::{closest, Tree}, clean::Net, figure::{box_of, Figure}, glb, paint::{inside, shares, Old}, parts::Fine, picture::{bytes, Picture}, thin::{no_folds, thin, tidy}, Res};
use glam::{Vec2, Vec3};
use rayon::prelude::*;
use serde_json::json;
use std::collections::HashMap;

const WIDE: usize = 2048;
const HIGH: usize = 10104;

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let done = match a.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["make", model, out] => make(model, out, 6000),
        ["make", model, out, n] => n.parse().map_err(|_| "how many triangles?".to_string()).and_then(|n| make(model, out, n)),
        ["shrink", heavy, out] => shrink(heavy, out),
        _ => Err("test_figure make MODEL.glb OUT.glb [TRIANGLES] | shrink HEAVY.glb OUT.glb".into()),
    };
    if let Err(e) = done { eprintln!("{e}"); std::process::exit(2); }
}

/// One closed skin around all parts of a model: a grid of distances, and the net where the distance is one step.
fn one_skin(fig: &Figure, tree: &Tree) -> Net {
    let (low, high) = box_of(fig.mesh.pos.iter().copied());
    let step = (high - low).max_element() / 420.0;
    let (edge, low) = (step * 1.01, low - step * 4.0);
    let n = ((high - low) / step).ceil().to_array().map(|v| v as usize + 5);
    let at = |x: usize, y: usize, z: usize| (z * n[1] + y) * n[0] + x;
    let mut far = vec![f32::INFINITY; n[0] * n[1] * n[2]];
    for c in &fig.mesh.idx {
        let p = c.map(|i| fig.mesh.pos[i as usize]);
        let a = ((p[0].min(p[1]).min(p[2]) - low) / step - 2.0).floor().max(Vec3::ZERO).to_array().map(|v| v as usize);
        let b = ((p[0].max(p[1]).max(p[2]) - low) / step + 2.0).ceil().to_array().map(|v| v as usize);
        for z in a[2]..=b[2].min(n[2] - 1) { for y in a[1]..=b[1].min(n[1] - 1) { for x in a[0]..=b[0].min(n[0] - 1) {
            let q = low + Vec3::new(x as f32, y as f32, z as f32) * step;
            let s = closest(q, &p);
            let d = q.distance(p[0] * s[0] + p[1] * s[1] + p[2] * s[2]);
            let f = &mut far[at(x, y, z)];
            *f = f.min(d);
        } } }
    }
    // Outside is what can be reached from the corner without coming closer than one step.
    let (mut out, mut todo) = (vec![false; far.len()], vec![[0usize; 3]]);
    out[0] = true;
    while let Some(c) = todo.pop() {
        for k in 0..6 {
            let mut d = c;
            if k % 2 == 0 { d[k / 2] = d[k / 2].wrapping_sub(1) } else { d[k / 2] += 1 }
            if d[k / 2] >= n[k / 2] { continue; }
            let i = at(d[0], d[1], d[2]);
            if !out[i] && far[i] > edge { out[i] = true; todo.push(d); }
        }
    }
    let value = |x, y, z| { let i = at(x, y, z); let v = (far[i].min(step * 3.0) - edge).abs().max(step * 1e-3); if out[i] { v } else { -v } };
    let (mut net, mut points) = (Net::default(), HashMap::new());
    for z in 0..n[2] - 1 { for y in 0..n[1] - 1 { for x in 0..n[0] - 1 {
        let c = [0, 1, 2, 3, 4, 5, 6, 7].map(|k| value(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2)));
        if c.iter().all(|&v| v > 0.0) || c.iter().all(|&v| v < 0.0) { continue; }
        let (mut sum, mut count) = (Vec3::ZERO, 0.0);
        for a in 0..8usize { for axis in [1usize, 2, 4] { let b = a | axis; if b != a && (c[a] > 0.0) != (c[b] > 0.0) {
            let corner = |k: usize| Vec3::new((k & 1) as f32, (k >> 1 & 1) as f32, (k >> 2) as f32);
            sum += corner(a).lerp(corner(b), c[a] / (c[a] - c[b])); count += 1.0;
        } } }
        points.insert([x, y, z], net.pos.len() as u32);
        net.pos.push(low + (Vec3::new(x as f32, y as f32, z as f32) + sum / count) * step);
    } } }
    for z in 1..n[2] - 1 { for y in 1..n[1] - 1 { for x in 1..n[0] - 1 {
        for axis in 0..3 {
            let mut to = [x, y, z];
            to[axis] += 1;
            let (a, b) = (value(x, y, z) > 0.0, value(to[0], to[1], to[2]) > 0.0);
            if a == b { continue; }
            let (u, v) = ((axis + 1) % 3, (axis + 2) % 3);
            let q = [(1, 1), (0, 1), (0, 0), (1, 0)].map(|(i, j)| { let mut c = [x, y, z]; c[u] -= i; c[v] -= j; points[&c] });
            let q = if a { [q[3], q[2], q[1], q[0]] } else { q };
            net.idx.extend([[q[0], q[1], q[2]], [q[0], q[2], q[3]]]);
        }
    } } }
    // Back to the true surface; a hair of thickness stays, so thin parts keep two sides.
    net.pos.par_iter_mut().for_each(|p| { let near = tree.near(*p, None, 0.0).unwrap(); *p = near.place.lerp(*p, 0.25); });
    net.stands = net.pos.clone();
    net.nor = normals(&net);
    net
}

fn normals(net: &Net) -> Vec<Vec3> {
    let mut nor = vec![Vec3::ZERO; net.pos.len()];
    for c in &net.idx { let p = c.map(|i| net.pos[i as usize]); let f = (p[1] - p[0]).cross(p[2] - p[0]); c.iter().for_each(|&i| nor[i as usize] += f); }
    nor.into_iter().map(|n| n.normalize_or(Vec3::Y)).collect()
}

fn make(model: &str, out: &str, goal: usize) -> Res<()> {
    let fig = Figure::open(model)?;
    let tree = Tree::new(&fig.mesh.pos, &fig.mesh.idx, 0..fig.mesh.idx.len() as u32);
    let mut net = one_skin(&fig, &tree);
    no_folds(&mut net);
    let nobody = Fine { points: vec![false; net.pos.len()], hands: vec![false; net.pos.len()], how: String::new() };
    // Folded triangles fall out at the end, so a few more are asked for.
    let (whole, mut ask) = (net.clone(), goal);
    for _ in 0..4 { net = whole.clone(); thin(&mut net, &nobody, ask); ask = (ask + goal).saturating_sub(net.idx.len()); }
    net.nor = normals(&net);
    net.stands = net.pos.clone();
    let size = { let (a, b) = box_of(net.pos.iter().copied()); (b - a).length() };
    // Holes: at four places one corner with all its triangles is missing.
    for part in [0.2, 0.45, 0.6, 0.8] {
        // The first point from here on with a small ring round it: a hole as wide as a coin, not a missing head.
        let i = ((net.pos.len() as f32 * part) as u32..).find(|&i| {
            let ring = net.idx.iter().filter(|c| c.contains(&i)).map(|c| { let o: Vec<Vec3> = c.iter().filter(|&&k| k != i).map(|&k| net.pos[k as usize]).collect(); o[0].distance(o[1]) }).sum::<f32>();
            ring > size * 0.03 && ring < size * 0.08
        }).ok_or("no place for a hole")?;
        net.idx.retain(|c| !c.contains(&i));
    }
    // Loose bits: five crumbs that float beside the figure.
    for k in 0..5 {
        let i = net.pos.len() * (2 * k + 1) / 10;
        let (middle, first) = (net.pos[i] + net.nor[i] * size * 0.035, net.pos.len() as u32);
        for d in [Vec3::X, Vec3::Y, Vec3::Z, -Vec3::X, -Vec3::Y, -Vec3::Z] { net.pos.push(middle + d * size * 0.006); net.nor.push(d); }
        net.idx.extend([[0, 1, 2], [1, 3, 2], [3, 4, 2], [4, 0, 2], [1, 0, 5], [3, 1, 5], [4, 3, 5], [0, 4, 5]].map(|c: [u32; 3]| c.map(|i| i + first)));
    }
    net.stands = net.pos.clone();
    tidy(&mut net);

    // A square of the picture for every two triangles; each keeps to its own half, with one empty dot around.
    let (n, mut cell) = (net.idx.len(), WIDE);
    while (WIDE / cell) * (HIGH / cell) * 2 < n { cell -= 1; }
    let flat: Vec<[Vec2; 3]> = (0..n).map(|t| {
        let (a, s) = (Vec2::new((t / 2 % (WIDE / cell) * cell) as f32, (t / 2 / (WIDE / cell) * cell) as f32), cell as f32);
        if t % 2 == 0 { [Vec2::new(1.0, 1.0), Vec2::new(s - 3.0, 1.0), Vec2::new(1.0, s - 3.0)].map(|p| a + p) } else { [Vec2::new(s - 1.0, s - 1.0), Vec2::new(3.0, s - 1.0), Vec2::new(s - 1.0, 3.0)].map(|p| a + p) }
    }).collect();
    let old = Old::new(&fig);
    let scraps: Vec<Vec<(usize, [u8; 3])>> = (0..n).into_par_iter().map(|t| {
        let (p, q) = (net.idx[t].map(|i| net.pos[i as usize]), net.idx[t].map(|i| net.nor[i as usize]));
        let mut dots = Vec::new();
        inside(flat[t], |x, y| {
            let s = shares(Vec2::new(x as f32 + 0.5, y as f32 + 0.5), flat[t]).unwrap();
            let nor = (q[0] * s[0] + q[1] * s[1] + q[2] * s[2]).normalize_or_zero();
            let place = p[0] * s[0] + p[1] * s[1] + p[2] * s[2] + nor * size * 0.002;
            let hit = tree.near(place, Some(nor), size * 0.02).unwrap();
            // A little grain, the same each time, as such tools leave it.
            let grain = ((x as u32).wrapping_mul(0x9E37_79B1) ^ (y as u32).wrapping_mul(0x85EB_CA77)).wrapping_mul(0xC2B2_AE3D) >> 24;
            dots.push((y as usize * WIDE + x as usize, bytes(old.colour(hit.tri, hit.share)).map(|c| c.saturating_add(u8::from(grain == 0)))));
        });
        dots
    }).collect();
    let mut skin = Picture { w: WIDE, h: HIGH, dots: vec![[0; 3]; WIDE * HIGH] };
    for (i, c) in scraps.into_iter().flatten() { skin.dots[i] = c; }

    let corners: Vec<usize> = net.idx.iter().flatten().map(|&i| i as usize).collect();
    let png = skin.png();
    let (mut bin, mut views, mut acc) = (Vec::new(), Vec::new(), Vec::new());
    let mut add = |v: Vec<f32>, shape: &str, wide: usize| {
        views.push(json!({ "buffer": 0, "byteOffset": bin.len(), "byteLength": v.len() * 4 }));
        let mut a = json!({ "bufferView": views.len() - 1, "componentType": 5126, "count": v.len() / wide, "type": shape });
        if wide != 16 { let end = |f: fn(f32, f32) -> f32| (0..wide).map(|k| v[k..].iter().step_by(wide).copied().reduce(f).unwrap()).collect::<Vec<_>>(); a["min"] = json!(end(f32::min)); a["max"] = json!(end(f32::max)); }
        acc.push(a);
        bin.extend(v.iter().flat_map(|x| x.to_le_bytes()));
        acc.len() - 1
    };
    let three = |v: &[Vec3]| corners.iter().flat_map(|&i| v[i].to_array()).collect::<Vec<_>>();
    let mut at = json!({ "POSITION": add(three(&net.pos), "VEC3", 3), "NORMAL": add(three(&net.nor), "VEC3", 3) });
    at["TEXCOORD_0"] = add(flat.iter().flatten().flat_map(|u| [u.x / WIDE as f32, u.y / HIGH as f32]).collect(), "VEC2", 2).into();
    let mut j = json!({ "asset": { "version": "2.0", "generator": "Comet Crusher test figure" }, "scene": 0 });
    if fig.rig.is_some() {
        for key in ["nodes", "scenes", "skins", "animations"] { j[key] = fig.doc.json[key].clone(); }
        let hung: Vec<([u16; 4], [f32; 4])> = net.pos.iter().map(|&p| bones(&fig, tree.near(p, None, 0.0).unwrap())).collect();
        at["WEIGHTS_0"] = add(corners.iter().flat_map(|&i| hung[i].1).collect(), "VEC4", 4).into();
        let mut copy = |i: &mut serde_json::Value| -> Res<()> {
            let i2 = i.as_u64().ok_or("no numbers")? as usize;
            let shape = fig.doc.json["accessors"][i2]["type"].as_str().unwrap_or("").to_string();
            *i = add(fig.doc.numbers(i2)?, &shape, glb::comps(&shape)?).into();
            Ok(())
        };
        for s in j["skins"].as_array_mut().into_iter().flatten() { copy(&mut s["inverseBindMatrices"])?; }
        for s in j["animations"].as_array_mut().into_iter().flatten().flat_map(|a| a["samplers"].as_array_mut().unwrap()) { copy(&mut s["input"])?; copy(&mut s["output"])?; }
        views.push(json!({ "buffer": 0, "byteOffset": bin.len(), "byteLength": corners.len() * 8 }));
        acc.push(json!({ "bufferView": views.len() - 1, "componentType": 5123, "count": corners.len(), "type": "VEC4" }));
        bin.extend(corners.iter().flat_map(|&i| hung[i].0).flat_map(|v| v.to_le_bytes()));
        at["JOINTS_0"] = (acc.len() - 1).into();
    } else {
        j["nodes"] = json!([{ "name": "figure", "mesh": 0 }]);
        j["scenes"] = json!([{ "nodes": [0] }]);
    }
    views.push(json!({ "buffer": 0, "byteOffset": bin.len(), "byteLength": png.len() }));
    bin.extend(&png);
    j["images"] = json!([{ "bufferView": views.len() - 1, "mimeType": "image/png" }]);
    j["textures"] = json!([{ "source": 0 }]);
    j["materials"] = json!([{ "name": "skin", "pbrMetallicRoughness": { "baseColorTexture": { "index": 0 }, "metallicFactor": 0, "roughnessFactor": 0.9 } }]);
    j["meshes"] = json!([{ "name": "figure", "primitives": [{ "attributes": at, "material": 0 }] }]);
    j["buffers"] = json!([{}]);
    (j["bufferViews"], j["accessors"]) = (views.into(), acc.into());
    save(out, glb::write(j, bin))?;
    println!("{out}: {:.1} MB, {n} triangles, each with its own scrap of a {WIDE} x {HIGH} picture", std::fs::metadata(out).map_err(|e| e.to_string())?.len() as f32 / 1e6);
    Ok(())
}

/// The four strongest bones at a place of an old triangle.
fn bones(fig: &Figure, near: comet_crusher::bvh::Near) -> ([u16; 4], [f32; 4]) {
    let mut all: HashMap<u16, f32> = HashMap::new();
    for (i, s) in fig.mesh.idx[near.tri as usize].iter().zip(near.share) { for k in 0..4 { *all.entry(fig.mesh.joints[*i as usize][k]).or_default() += fig.mesh.weights[*i as usize][k] * s; } }
    let mut all: Vec<(u16, f32)> = all.into_iter().filter(|a| a.1 > 0.0).collect();
    all.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
    all.resize(4, (0, 0.0));
    let sum: f32 = all.iter().map(|a| a.1).sum();
    ([0, 1, 2, 3].map(|k| all[k].0), [0, 1, 2, 3].map(|k| all[k].1 / sum))
}

fn save(path: &str, data: Vec<u8>) -> Res<()> { std::fs::write(path, data).map_err(|e| format!("cannot write {path}: {e}")) }

/// What a person would try first: the same net, the picture made smaller to 2048 x 2048.
fn shrink(heavy: &str, out: &str) -> Res<()> {
    let fig = Figure::open(heavy)?;
    let mesh = &fig.mesh;
    let small = fig.paints[0].picture.as_ref().ok_or("no picture")?.shrink(2048, 2048);
    save(out, comet_crusher::pack::write(&fig, mesh, &comet_crusher::pack::jpeg(&small, 90), false)?)
}
