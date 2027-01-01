//! Step 5: writes the light figure, once plain (opens everywhere) and once packed for the web (meshoptimizer and WebP).
use crate::{figure::{box_of, Figure, Mesh}, glb::{self, comps, list}, picture::Picture, Res};
use glam::Vec3;
use meshopt::{encode_filter_exp, encode_filter_oct, encode_filter_quat, EncodeExpMode};
use serde_json::{json, Map, Value};
use std::collections::HashMap;

pub(crate) const PACK: &str = "EXT_meshopt_compression";

pub(crate) struct Out { pub web: bool, pub bin: Vec<u8>, pub raw: usize, pub views: Vec<Value>, pub accessors: Vec<Value> }

/// What a row of numbers looks like in the file.
pub(crate) struct Row { pub kind: u32, pub norm: bool, pub shape: &'static str, pub filter: &'static str, pub vertex: bool }

pub fn jpeg(p: &Picture, quality: u8) -> Vec<u8> { jpeg_of(p, quality, false) }

/// `fine` keeps every dot of all three numbers, as a relief needs it.
pub fn jpeg_of(p: &Picture, quality: u8, fine: bool) -> Vec<u8> {
    let mut out = Vec::new();
    let mut e = jpeg_encoder::Encoder::new(&mut out, quality);
    e.set_optimized_huffman_tables(true);
    e.set_progressive(false);
    e.set_sampling_factor(if fine { jpeg_encoder::SamplingFactor::F_1_1 } else { jpeg_encoder::SamplingFactor::F_2_2 });
    if fine {
        // Slow changes of colour, as on a cheek, would show as blocks. They are kept finely; fast ones may be coarse.
        let soft = std::array::from_fn(|i| (4 + 5 * (i / 8 + i % 8)) as u16);
        e.set_quantization_tables(jpeg_encoder::QuantizationTableType::Default, jpeg_encoder::QuantizationTableType::Custom(Box::new(soft)));
    }
    e.encode(p.dots.as_flattened(), p.w as u16, p.h as u16, jpeg_encoder::ColorType::Rgb).expect("writing to memory");
    out
}

pub fn webp(p: &Picture, quality: u8) -> Vec<u8> {
    webp::Encoder::from_rgb(p.dots.as_flattened(), p.w as u32, p.h as u32).encode(quality as f32).to_vec()
}

pub fn webp_clear(p: &Picture, solid: &[u8], quality: u8) -> Vec<u8> {
    let four: Vec<u8> = p.dots.iter().zip(solid).flat_map(|(c, a)| [c[0], c[1], c[2], *a]).collect();
    webp::Encoder::from_rgba(&four, p.w as u32, p.h as u32).encode(quality as f32).to_vec()
}

impl Out {
    pub fn view(&mut self, data: &[u8]) -> usize {
        self.bin.resize(self.bin.len().next_multiple_of(4), 0);
        self.views.push(json!({ "buffer": 0, "byteOffset": self.bin.len(), "byteLength": data.len() }));
        self.bin.extend(data);
        self.views.len() - 1
    }

    /// One row for each point (or key of a move). `P` bytes wide.
    pub fn rows<const P: usize>(&mut self, rows: &[[u8; P]], row: Row) -> usize {
        let view = if self.web && rows.len() > 1 {
            // Version 0 is the one the extension allows.
            let small = meshopt::encode_vertex_buffer_level(rows, 2, Some(0)).expect("packing in memory");
            self.packed(&small, P, rows.len(), "ATTRIBUTES", row.filter)
        } else {
            self.view(rows.as_flattened())
        };
        if row.vertex { self.views[view]["target"] = 34962.into(); self.views[view]["byteStride"] = P.into(); }
        let mut a = json!({ "bufferView": view, "componentType": row.kind, "count": rows.len(), "type": row.shape });
        if row.norm { a["normalized"] = true.into(); }
        self.accessors.push(a);
        self.accessors.len() - 1
    }

    fn packed(&mut self, small: &[u8], stride: usize, count: usize, mode: &str, filter: &str) -> usize {
        let view = self.view(small);
        let mut pack = json!({ "buffer": 0, "byteOffset": self.views[view]["byteOffset"], "byteLength": small.len(), "byteStride": stride, "count": count, "mode": mode });
        if filter != "NONE" { pack["filter"] = filter.into(); }
        self.views[view] = json!({ "buffer": 1, "byteOffset": self.raw, "byteLength": stride * count, "extensions": { PACK: pack } });
        self.raw = (self.raw + stride * count).next_multiple_of(4);
        view
    }

    fn floats<const N: usize, const P: usize>(&mut self, v: &[[f32; N]], shape: &'static str, vertex: bool, bits: i32) -> usize {
        let plain = Row { kind: 5126, norm: false, shape, filter: "NONE", vertex };
        if self.web && N == 3 {
            let e = encode_filter_exp(v, bits, EncodeExpMode::SharedVector);
            return self.rows(&e.iter().map(|r| cat::<4, N, P>(r.map(u32::to_le_bytes))).collect::<Vec<_>>(), Row { filter: "EXPONENTIAL", ..plain });
        }
        self.rows(&v.iter().map(|r| cat::<4, N, P>(r.map(f32::to_le_bytes))).collect::<Vec<_>>(), plain)
    }
}

fn cat<const S: usize, const N: usize, const P: usize>(v: [[u8; S]; N]) -> [u8; P] {
    v.as_flattened().try_into().expect("sizes fit")
}

/// Four shares as bytes that add up to exactly 255.
fn shares(w: [f32; 4]) -> [u8; 4] {
    let mut b = w.map(|v| (v * 255.0).round() as i32);
    let most = (0..4).max_by_key(|&k| b[k]).unwrap();
    b[most] += 255 - b.iter().sum::<i32>();
    b.map(|v| v.clamp(0, 255) as u8)
}

pub fn write(old: &Figure, mesh: &Mesh, skin: &[u8], web: bool) -> Res<Vec<u8>> {
    let mut mesh = mesh.clone();
    order(&mut mesh);
    let mut o = Out { web, bin: Vec::new(), raw: 0, views: Vec::new(), accessors: Vec::new() };
    let (at, corners) = net(&mut o, &mesh)?;
    let image = o.view(skin);

    let mut j = bones_and_moves(old, &mut o)?;
    let name = list(&old.doc.json, "meshes")[0]["name"].as_str().unwrap_or("figure").to_string();
    j["meshes"] = json!([{ "name": name, "primitives": [{ "attributes": at, "indices": corners, "material": 0 }] }]);
    j["materials"] = json!([material(old)]);
    j["samplers"] = json!([{ "magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071 }]);
    j["images"] = json!([{ "name": "skin", "bufferView": image, "mimeType": if web { "image/webp" } else { "image/jpeg" } }]);
    j["textures"] = json!([if web { json!({ "sampler": 0, "extensions": { "EXT_texture_webp": { "source": 0 } } }) } else { json!({ "sampler": 0, "source": 0 }) }]);
    j["buffers"] = json!([{}]);
    if web {
        j["buffers"] = json!([{}, { "byteLength": o.raw, "extensions": { PACK: { "fallback": true } } }]);
        let used = json!([PACK, "KHR_mesh_quantization", "EXT_texture_webp"]);
        (j["extensionsUsed"], j["extensionsRequired"]) = (used.clone(), used);
    }
    (j["bufferViews"], j["accessors"]) = (o.views.into(), o.accessors.into());
    Ok(glb::write(j, o.bin))
}

/// Writes one net: its points, skin places, bones and triangles.
pub(crate) fn net(o: &mut Out, mesh: &Mesh) -> Res<(Map<String, Value>, usize)> {
    let web = o.web;
    let mut mesh = mesh.clone();
    let arr = |v: &[Vec3]| v.iter().map(|p| p.to_array()).collect::<Vec<_>>();
    let mut at = Map::new();
    let pos = o.floats::<3, 12>(&arr(&mesh.pos), "VEC3", true, 15);
    // The rim of the box must be true for the numbers as they come out of the pack.
    let back = if web { let mut e = encode_filter_exp(&arr(&mesh.pos), 15, EncodeExpMode::SharedVector); meshopt::decode_filter_exp(&mut e); e.iter().map(|r| Vec3::from(r.map(f32::from_bits))).collect() } else { mesh.pos.clone() };
    let (low, high) = box_of(back);
    (o.accessors[pos]["min"], o.accessors[pos]["max"]) = (json!(low.to_array()), json!(high.to_array()));
    at.insert("POSITION".into(), pos.into());
    at.insert("NORMAL".into(), if web {
        let n = encode_filter_oct::<i8>(&mesh.nor.iter().map(|n| n.extend(0.0).to_array()).collect::<Vec<_>>(), 8);
        o.rows(&n.iter().map(|r| r.map(|v| v as u8)).collect::<Vec<_>>(), Row { kind: 5120, norm: true, shape: "VEC3", filter: "OCTAHEDRAL", vertex: true })
    } else { o.floats::<3, 12>(&arr(&mesh.nor), "VEC3", true, 0) }.into());
    if !mesh.tangents.is_empty() {
        at.insert("TANGENT".into(), if web {
            let t = encode_filter_oct::<i8>(&mesh.tangents, 8);
            o.rows(&t.iter().map(|r| r.map(|v| v as u8)).collect::<Vec<_>>(), Row { kind: 5120, norm: true, shape: "VEC4", filter: "OCTAHEDRAL", vertex: true })
        } else { o.floats::<4, 16>(&mesh.tangents, "VEC4", true, 0) }.into());
    }
    let uv: Vec<[u8; 4]> = mesh.uv.iter().map(|u| cat(u.to_array().map(|v| ((v.clamp(0.0, 1.0) * 65535.0).round() as u16).to_le_bytes()))).collect();
    at.insert("TEXCOORD_0".into(), o.rows(&uv, Row { kind: 5123, norm: true, shape: "VEC2", filter: "NONE", vertex: true }).into());
    if !mesh.joints.is_empty() {
        // The same bone twice on one point becomes one bone with both shares.
        for (j, w) in mesh.joints.iter_mut().zip(&mut mesh.weights) { for a in 0..4 { for b in a + 1..4 { if j[a] == j[b] && w[b] > 0.0 { w[a] += w[b]; w[b] = 0.0; } } } }
        // A bone with no share gets number 0, as the GLB rules ask.
        mesh.joints.iter_mut().zip(&mesh.weights).for_each(|(j, &w)| j.iter_mut().zip(shares(w)).for_each(|(j, w)| if w == 0 { *j = 0 }));
        let row = |kind, norm| Row { kind, norm, shape: "VEC4", filter: "NONE", vertex: true };
        let j = if mesh.joints.iter().flatten().all(|&j| j < 256) { o.rows(&mesh.joints.iter().map(|j| j.map(|v| v as u8)).collect::<Vec<_>>(), row(5121, false)) }
            else { o.rows(&mesh.joints.iter().map(|j| cat::<2, 4, 8>(j.map(u16::to_le_bytes))).collect::<Vec<_>>(), row(5123, false)) };
        at.insert("JOINTS_0".into(), j.into());
        at.insert("WEIGHTS_0".into(), o.rows(&mesh.weights.iter().map(|&w| shares(w)).collect::<Vec<_>>(), row(5121, true)).into());
    }
    let flat = mesh.idx.as_flattened();
    let wide = mesh.pos.len() > 65535;
    let view = if web { let small = meshopt::encode_index_buffer(flat, mesh.pos.len()).map_err(|e| e.to_string())?; o.packed(&small, if wide { 4 } else { 2 }, flat.len(), "TRIANGLES", "NONE") }
        else if wide { o.view(&flat.iter().flat_map(|i| i.to_le_bytes()).collect::<Vec<_>>()) }
        else { o.view(&flat.iter().flat_map(|&i| (i as u16).to_le_bytes()).collect::<Vec<_>>()) };
    o.views[view]["target"] = 34963.into();
    o.accessors.push(json!({ "bufferView": view, "componentType": if wide { 5125 } else { 5123 }, "count": flat.len(), "type": "SCALAR" }));
    let corners = o.accessors.len() - 1;
    Ok((at, corners))
}

/// Triangles and points in the order a graphics card likes; it also packs better.
pub(crate) fn order(m: &mut Mesh) {
    let flat = meshopt::optimize_vertex_cache(m.idx.as_flattened(), m.pos.len());
    // Points in the order of their first use; the ready function for it goes wrong when some points are not used.
    let (mut to, mut old) = (vec![u32::MAX; m.pos.len()], Vec::new());
    for &i in &flat { if to[i as usize] == u32::MAX { to[i as usize] = old.len() as u32; old.push(i as usize); } }
    fn pick<T: Copy>(v: &mut Vec<T>, old: &[usize]) { if !v.is_empty() { *v = old.iter().map(|&i| v[i]).collect(); } }
    pick(&mut m.pos, &old); pick(&mut m.nor, &old); pick(&mut m.uv, &old); pick(&mut m.joints, &old); pick(&mut m.weights, &old); pick(&mut m.tangents, &old);
    m.idx = flat.chunks_exact(3).map(|c| [0, 1, 2].map(|k| to[c[k] as usize])).collect();
}

/// The paint of the biggest part, without its pictures.
fn material(old: &Figure) -> Value {
    let mut count = vec![0; old.paints.len()];
    old.mesh.paint.iter().for_each(|&p| count[p as usize] += 1);
    let big = (0..count.len()).max_by_key(|&p| count[p]).unwrap_or(0);
    let pbr = &old.doc.json["materials"][big]["pbrMetallicRoughness"];
    let shiny = pbr["metallicRoughnessTexture"].is_object();
    let get = |key: &str, lost: f64| if shiny { lost } else { pbr[key].as_f64().unwrap_or(1.0) };
    json!({ "name": "skin", "doubleSided": old.two_sided, "pbrMetallicRoughness": { "baseColorTexture": { "index": 0 }, "metallicFactor": get("metallicFactor", 0.0), "roughnessFactor": get("roughnessFactor", 0.8) } })
}

/// Everything of the old file that is not skin: nodes, bones and moves stay as they are. The net hangs where the first one hung.
pub(crate) fn bones_and_moves(old: &Figure, o: &mut Out) -> Res<Value> {
    let from = &old.doc.json;
    let mut j = json!({ "asset": { "version": "2.0", "generator": "Comet Crusher" }, "scene": glb::num(from, "scene") });
    if let Some(c) = from["asset"]["copyright"].as_str() { j["asset"]["copyright"] = c.into(); }
    for key in ["scenes", "nodes", "skins", "animations"] { if !list(from, key).is_empty() { j[key] = from[key].clone(); } }
    let nodes = j["nodes"].as_array_mut().ok_or("the file has no nodes")?;
    let first = nodes.iter().position(|n| n.get("mesh").is_some()).ok_or("the file has no figure")?;
    for (i, n) in nodes.iter_mut().enumerate() {
        let n = n.as_object_mut().ok_or("a node is broken")?;
        if i != first || old.rig.is_none() { n.remove("mesh"); n.remove("skin"); } else { n.insert("mesh".into(), 0.into()); }
    }
    if old.rig.is_none() {
        // Without bones the net already stands in its place, so it hangs directly in the scene.
        nodes.push(json!({ "name": "figure", "mesh": 0 }));
        let (n, scene) = (nodes.len() - 1, glb::num(from, "scene"));
        match j["scenes"][scene]["nodes"].as_array_mut() { Some(a) => a.push(n.into()), None => return Err("the file has no scene".into()) }
    }
    let mut done: HashMap<u64, usize> = HashMap::new();
    for s in j["skins"].as_array_mut().into_iter().flatten() {
        let Some(i) = s["inverseBindMatrices"].as_u64() else { continue };
        s["inverseBindMatrices"] = (*done.entry(i).or_insert(copy(old, o, i as usize, false)?)).into();
    }
    for a in j["animations"].as_array_mut().into_iter().flatten() {
        let turns: Vec<bool> = (0..list(a, "samplers").len()).map(|k| list(a, "channels").iter().any(|c| glb::num(c, "sampler") == k && c["target"]["path"] == "rotation")).collect();
        for (s, &turn) in a["samplers"].as_array_mut().into_iter().flatten().zip(&turns) {
            let even = s["interpolation"] != "CUBICSPLINE";
            for (key, turn) in [("input", false), ("output", turn && even)] {
                let i = s[key].as_u64().ok_or("a move is broken")?;
                if let std::collections::hash_map::Entry::Vacant(e) = done.entry(i) { e.insert(copy(old, o, i as usize, turn)?); }
                s[key] = done[&i].into();
            }
        }
    }
    Ok(j)
}

fn copy(old: &Figure, o: &mut Out, i: usize, turn: bool) -> Res<usize> {
    let a = &old.doc.json["accessors"][i];
    let v = old.doc.numbers(i)?;
    let new = match comps(a["type"].as_str().unwrap_or(""))? {
        1 => o.floats::<1, 4>(v.as_chunks::<1>().0, "SCALAR", false, 0),
        3 => o.floats::<3, 12>(v.as_chunks::<3>().0, "VEC3", false, 15),
        4 if o.web && turn => {
            let q = encode_filter_quat(&v.as_chunks::<4>().0.iter().map(|q| glam::Quat::from_array(*q).normalize().to_array()).collect::<Vec<_>>(), 15);
            o.rows(&q.iter().map(|r| cat::<2, 4, 8>(r.map(i16::to_le_bytes))).collect::<Vec<_>>(), Row { kind: 5122, norm: true, shape: "VEC4", filter: "QUATERNION", vertex: false })
        }
        4 => o.floats::<4, 16>(v.as_chunks::<4>().0, "VEC4", false, 0),
        16 => {
            let view = o.view(&v.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<_>>());
            o.accessors.push(json!({ "bufferView": view, "componentType": 5126, "count": v.len() / 16, "type": "MAT4" }));
            o.accessors.len() - 1
        }
        n => return Err(format!("bones or moves with {n} numbers in a row are not understood")),
    };
    for key in ["min", "max"] { if a.get(key).is_some() && !(o.web && turn) { o.accessors[new][key] = a[key].clone(); } }
    Ok(new)
}
