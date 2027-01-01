//! Puts the parts together again: one figure, one skin, its old bones and moves. Hair tips, brows and lashes are
//! see-through and have a small skin of their own.
use crate::{atlas::{layout, Layout, Tri}, figure::{Figure, Mesh}, glb::{self, list}, pack::{self, bones_and_moves, net, order, Out, PACK}, picture::Picture, regions::Part::Hair, relief::{net_of, paint, Skin}, seen::Seen, Res};
use serde_json::{json, Value};

/// One skin with its net. Everything but the packing.
pub struct Sheet { pub layout: Layout, pub net: Mesh, pub skin: Skin }
pub struct Built { pub body: Sheet, pub clear: Option<Sheet> }

/// `tris`: the triangles that stay. `painted`: old triangles that left the net and are painted on. `seen`: what of the old figure can be seen.
pub fn build(fig: &Figure, tris: &[Tri], seen: &Seen, painted: &[bool], size: usize, close: bool) -> Res<Built> {
    // A triangle belongs to the see-through skin when some of its dots are holes.
    let holes = |t: &Tri| {
        let p = &fig.paints[t.1 as usize];
        let (Some(solid), Some(pic)) = (&p.solid, &p.picture) else { return false };
        let size = glam::Vec2::new(pic.w as f32, pic.h as f32);
        let mut found = false;
        crate::paint::inside(t.0.map(|i| fig.mesh.uv[i as usize] * size), |x, y| found |= x >= 0 && y >= 0 && x < pic.w as i64 && y < pic.h as i64 && solid[y as usize * pic.w + x as usize] < 200);
        found
    };
    let (soft, hard): (Vec<_>, Vec<_>) = tris.iter().copied().partition(holes);
    let sheet = |tris: &[Tri], size| -> Res<Sheet> {
        let layout = layout(fig, tris, size)?;
        let net = net_of(fig, tris, &layout);
        let skin = paint(fig, tris, &layout, &net, &seen.ever, painted, close);
        Ok(Sheet { layout, net, skin })
    };
    // What is left here has no holes, also when its old picture had some elsewhere.
    let mut body = sheet(&hard, size)?;
    body.skin.solid = None;
    Ok(Built { body, clear: if soft.is_empty() { None } else { Some(sheet(&soft, size / 2)?) } })
}

impl Built {
    /// The nets to draw: body, hair tips, and what fades softly.
    fn nets(&self) -> Vec<(Mesh, &'static str)> {
        let part = |m: &Mesh, want: &dyn Fn(u32) -> bool| {
            let mut m = m.clone();
            (m.idx, m.paint) = m.idx.iter().zip(&m.paint).filter(|(_, p)| want(**p)).map(|(i, p)| (*i, *p)).unzip();
            order(&mut m);
            m
        };
        let mut out = vec![(part(&self.body.net, &|_| true), "skin")];
        if let Some(c) = &self.clear { out.extend([(part(&c.net, &|p| p == Hair as u32), "hair tips"), (part(&c.net, &|p| p != Hair as u32), "lashes and brows")].into_iter().filter(|n| !n.0.idx.is_empty())); }
        out
    }
}

/// How strongly the pictures are packed, and how wide the relief is.
#[derive(Clone, Copy, Debug)]
pub struct Packing { pub colour: u8, pub relief: u8, pub relief_size: usize }

pub fn write(fig: &Figure, b: &Built, p: Packing, web: bool) -> Res<Vec<u8>> {
    let mut o = Out { web, bin: Vec::new(), raw: 0, views: Vec::new(), accessors: Vec::new() };
    let mut prims = Vec::new();
    let nets = b.nets();
    for (k, (m, _)) in nets.iter().enumerate() { let (at, corners) = net(&mut o, m)?; prims.push(json!({ "attributes": at, "indices": corners, "material": k })); }
    let (mut images, mut textures): (Vec<Value>, Vec<Value>) = (Vec::new(), Vec::new());
    let mut add = |o: &mut Out, name: &str, data: Vec<u8>, kind: &str| {
        let view = o.view(&data);
        images.push(json!({ "name": name, "bufferView": view, "mimeType": kind }));
        let n = images.len() - 1;
        textures.push(if web { json!({ "sampler": 0, "extensions": { "EXT_texture_webp": { "source": n } } }) } else { json!({ "sampler": 0, "source": n }) });
        json!({ "index": n })
    };
    let pic = |p: &Picture, q: u8, fine: bool| if web { (pack::webp(p, q), "image/webp") } else { (pack::jpeg_of(p, q, fine), "image/jpeg") };
    let small = |p: &Picture, n: usize| if p.w > n { p.shrink_plain(n) } else { p.clone() };
    let mut mats: Vec<Value> = Vec::new();
    for (_, name) in &nets {
        let (s, soft) = if *name == "skin" { (&b.body, false) } else { (b.clear.as_ref().unwrap(), true) };
        if soft && mats.len() > 1 {
            // Brows and lashes share the pictures of the hair tips, but fade softly.
            let mut m: Value = mats[1].clone();
            (m["name"], m["alphaMode"]) = ((*name).into(), "BLEND".into());
            if let Some(m) = m.as_object_mut() { m.remove("alphaCutoff"); m.remove("normalTexture"); }
            mats.push(m);
            continue;
        }
        let (c, kind) = match &s.skin.solid { Some(a) => if web { (pack::webp_clear(&s.skin.colour, a, p.colour), "image/webp") } else { (s.skin.colour.png_clear(a), "image/png") }, None => pic(&s.skin.colour, p.colour, true) };
        let colour = add(&mut o, &format!("{name} colour"), c, kind);
        let (r, kind) = pic(&small(&s.skin.relief, if soft { p.relief_size / 2 } else { p.relief_size }), p.relief, true);
        let relief = add(&mut o, &format!("{name} relief"), r, kind);
        let mut m = json!({ "name": name, "normalTexture": relief, "pbrMetallicRoughness": { "baseColorTexture": colour, "metallicFactor": 0, "roughnessFactor": 1 } });
        if soft {
            m["pbrMetallicRoughness"]["roughnessFactor"] = mean_rough(s).into();
            (m["alphaMode"], m["alphaCutoff"], m["doubleSided"]) = (if *name == "hair tips" { "MASK" } else { "BLEND" }.into(), 0.5.into(), true.into());
        } else {
            let (d, kind) = pic(&small(&s.skin.shine, s.layout.size / 4), 80, true);
            m["pbrMetallicRoughness"]["metallicRoughnessTexture"] = add(&mut o, "shine", d, kind);
            m["pbrMetallicRoughness"]["metallicFactor"] = 1.into();
            m["doubleSided"] = fig.paints.iter().any(|p| p.two_sided).into();
        }
        mats.push(m);
    }
    let mut j = bones_and_moves(fig, &mut o)?;
    let name = list(&fig.doc.json, "meshes")[0]["name"].as_str().unwrap_or("figure").to_string();
    j["meshes"] = json!([{ "name": name, "primitives": prims }]);
    (j["materials"], j["images"], j["textures"]) = (mats.into(), images.into(), textures.into());
    j["samplers"] = json!([{ "magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071 }]);
    j["buffers"] = json!([{}]);
    if web {
        j["buffers"] = json!([{}, { "byteLength": o.raw, "extensions": { PACK: { "fallback": true } } }]);
        let used = json!([PACK, "KHR_mesh_quantization", "EXT_texture_webp"]);
        (j["extensionsUsed"], j["extensionsRequired"]) = (used.clone(), used);
    }
    (j["bufferViews"], j["accessors"]) = (o.views.into(), o.accessors.into());
    Ok(glb::write(j, o.bin))
}

fn mean_rough(s: &Sheet) -> f32 {
    let (sum, n) = s.skin.shine.dots.iter().zip(&s.layout.inside).filter(|(_, i)| **i).fold((0.0, 0.0), |(s, n), (d, _)| (s + d[1] as f32 / 255.0, n + 1.0));
    ((sum / f32::max(n, 1.0)) * 100.0).round() / 100.0
}
