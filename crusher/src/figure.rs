//! A figure: its net, its colours, its bones. Every piece of the file becomes one net; each triangle knows its paint.
use crate::{glb::{list, num, Doc}, picture::Picture, pose::{places, Rig}, Res};
use glam::{Mat3, Vec2, Vec3};

#[derive(Clone, Default)]
pub struct Mesh {
    pub pos: Vec<Vec3>,
    pub nor: Vec<Vec3>,
    pub uv: Vec<Vec2>,
    pub joints: Vec<[u16; 4]>,
    pub weights: Vec<[f32; 4]>,
    pub idx: Vec<[u32; 3]>,
    /// Which way right is on the skin, for the relief. Only new nets have it.
    pub tangents: Vec<[f32; 4]>,
    /// For each triangle the number of its paint.
    pub paint: Vec<u32>,
}

#[derive(Clone)]
pub struct Paint {
    pub name: String,
    pub picture: Option<Picture>,
    pub tint: Vec3,
    /// How solid each dot of the picture is; only when the file wants it seen.
    pub solid: Option<Vec<u8>>,
    pub clear: bool,
    pub relief: Option<Picture>,
    /// Green of the relief points down the picture, not up as the GLB rules have it without tangents.
    pub green_down: bool,
    /// Green = roughness, blue = metal.
    pub shine: Option<Picture>,
    pub rough: f32,
    pub metal: f32,
    pub two_sided: bool,
}

#[derive(Clone)]
pub struct Figure {
    pub mesh: Mesh,
    /// The net as it stands in the scene: bones at rest, nodes applied. All checks look at this one.
    pub stands: Vec<Vec3>,
    pub paints: Vec<Paint>,
    pub rig: Option<Rig>,
    pub doc: Doc,
    /// True when the file asks for smooth shading, false for flat planes.
    pub smooth: bool,
    pub two_sided: bool,
    /// What the file has and the light figure will not have.
    pub left_out: Vec<String>,
}

pub fn box_of(p: impl IntoIterator<Item = Vec3>) -> (Vec3, Vec3) {
    p.into_iter().fold((Vec3::INFINITY, Vec3::NEG_INFINITY), |(a, b), p| (a.min(p), b.max(p)))
}

impl Figure {
    pub fn open(path: &str) -> Res<Figure> { Figure::new(Doc::open(path)?) }

    pub fn new(doc: Doc) -> Res<Figure> {
        let j = &doc.json;
        let (mut mesh, mut skin, mut left_out) = (Mesh::default(), None, Vec::new());
        let (place, mut pieces, mut bare, mut greens) = (places(&doc)?, 0, false, std::collections::HashMap::<u32, f32>::new());
        let moved: Vec<usize> = list(j, "animations").iter().flat_map(|a| list(a, "channels")).map(|c| num(&c["target"], "node")).collect();
        for (n, node) in list(j, "nodes").iter().enumerate() {
            let Some(m) = node["mesh"].as_u64() else { continue };
            let bones = node["skin"].as_u64().map(|s| s as usize);
            if pieces > 0 && bones != skin { return Err("the figure mixes parts with and without bones; that is not understood yet".into()); }
            if bones.is_none() && !moved.is_empty() { return Err("its parts move without one skin on bones; that is not understood yet".into()); }
            skin = bones;
            pieces += 1;
            for p in list(&j["meshes"][m as usize], "primitives") {
                if p["mode"].as_u64().unwrap_or(4) != 4 { return Err("the figure is not made of plain triangles".into()); }
                if p.get("targets").is_some() { return Err("the figure has face shapes (morph targets); they would be lost, so it is not crushed".into()); }
                let a = &p["attributes"];
                if a.get("COLOR_0").is_some() { return Err("the figure has colours on its points; that is not understood yet".into()); }
                let get = |name: &str| a[name].as_u64().map(|i| doc.numbers(i as usize)).transpose();
                let first = mesh.pos.len() as u32;
                let pos = get("POSITION")?.ok_or("a part has no points")?;
                let n_pos = pos.len() / 3;
                let paint = p["material"].as_u64().unwrap_or(u32::MAX as u64) as u32;
                let at = num(&j["materials"][paint as usize]["pbrMetallicRoughness"]["baseColorTexture"], "texCoord");
                let fit = |v: Option<Vec<f32>>, wide: usize, what: &str| -> Res<Vec<f32>> {
                    match v { Some(v) if v.len() != n_pos * wide => Err(format!("{what} do not fit the points")), Some(v) => Ok(v), None => Ok(vec![0.0; n_pos * wide]) }
                };
                bare |= a.get("NORMAL").is_none();
                let turn = if bones.is_none() { place[n] } else { glam::Mat4::IDENTITY };
                let lean = Mat3::from_mat4(turn).inverse().transpose();
                mesh.pos.extend(pos.chunks_exact(3).map(|c| turn.transform_point3(Vec3::from_slice(c))));
                mesh.nor.extend(fit(get("NORMAL")?, 3, "normals")?.chunks_exact(3).map(|c| (lean * Vec3::from_slice(c)).normalize_or_zero()));
                mesh.uv.extend(fit(get(&format!("TEXCOORD_{at}"))?, 2, "skin places")?.chunks_exact(2).map(Vec2::from_slice));
                if bones.is_some() {
                    if a.get("JOINTS_1").is_some() { return Err("more than four bones on one point are not understood yet".into()); }
                    mesh.joints.extend(fit(get("JOINTS_0")?, 4, "bones")?.chunks_exact(4).map(|c| [0, 1, 2, 3].map(|k| c[k] as u16)));
                    mesh.weights.extend(fit(get("WEIGHTS_0")?, 4, "bone weights")?.chunks_exact(4).map(|c| {
                        let sum: f32 = c.iter().sum();
                        if sum > 0.0 { [0, 1, 2, 3].map(|k| c[k] / sum) } else { [1.0, 0.0, 0.0, 0.0] }
                    }));
                }
                if let Some(t) = get("TANGENT")?.filter(|t| t.len() == n_pos * 4) {
                    // Does the file's own third direction run down the picture or up?
                    let from = first as usize;
                    let c = match p["indices"].as_u64() { Some(i) => doc.corners(i as usize)?, None => (0..n_pos as u32).collect() };
                    for c in c.chunks_exact(3).filter(|c| c.iter().all(|&i| (i as usize) < n_pos)) {
                        let [a, b, d] = [0, 1, 2].map(|k| from + c[k] as usize);
                        let (u1, u2, p1, p2) = (mesh.uv[b] - mesh.uv[a], mesh.uv[d] - mesh.uv[a], mesh.pos[b] - mesh.pos[a], mesh.pos[d] - mesh.pos[a]);
                        let down = (p2 * u1.x - p1 * u2.x) * u1.perp_dot(u2).signum();
                        let k = (a - from) * 4;
                        *greens.entry(paint).or_default() += (mesh.nor[a].cross(Vec3::from_slice(&t[k..k + 3])) * t[k + 3]).dot(down).signum() * p1.cross(p2).length();
                    }
                }
                let corners = match p["indices"].as_u64() { Some(i) => doc.corners(i as usize)?, None => (0..n_pos as u32).collect() };
                if corners.iter().any(|&c| c as usize >= n_pos) { return Err("a triangle uses a point that is not there".into()); }
                let flip = turn.determinant() < 0.0;
                for c in corners.chunks_exact(3) {
                    mesh.idx.push(if flip { [c[0], c[2], c[1]] } else { [c[0], c[1], c[2]] }.map(|i| i + first));
                    mesh.paint.push(paint);
                }
            }
        }
        if mesh.idx.is_empty() { return Err("there is no figure in this file".into()); }
        let rig = skin.map(|s| Rig::read(&doc, s)).transpose()?;
        if let Some(r) = &rig {
            if mesh.joints.iter().flatten().any(|&k| k as usize >= r.names.len()) { return Err("a point hangs on a bone that is not there".into()); }
        }
        let mut paints = Vec::new();
        let mut two_sided = false;
        for (k, m) in list(j, "materials").iter().enumerate() {
            let pbr = &m["pbrMetallicRoughness"];
            let tint: Vec<f32> = list(pbr, "baseColorFactor").iter().filter_map(|v| v.as_f64()).map(|v| v as f32).collect();
            let get = |t: &serde_json::Value| t["index"].as_u64().map(|t| picture(&doc, t as usize)).transpose();
            let picture = get(&pbr["baseColorTexture"])?;
            let (relief, shine) = (get(&m["normalTexture"])?.map(|p| p.0), get(&pbr["metallicRoughnessTexture"])?.map(|p| p.0));
            for (found, name) in [(&m["normalTexture"], "the relief picture (normal map)"), (&pbr["metallicRoughnessTexture"], "the shine picture (metal and roughness)"), (&m["emissiveTexture"], "the glow picture"), (&m["occlusionTexture"], "the soft shade picture")] {
                if found.is_object() && !left_out.iter().any(|l| l == name) { left_out.push(name.to_string()); }
            }
            let both = m["doubleSided"].as_bool().unwrap_or(false);
            two_sided |= both;
            let (picture, solid) = picture.map_or((None, None), |(p, c)| (Some(p), c));
            let solid = solid.filter(|_| m["alphaMode"].as_str().is_some_and(|a| a != "OPAQUE"));
            paints.push(Paint {
                name: m["name"].as_str().unwrap_or("").to_lowercase(), picture, tint: if tint.len() == 4 { Vec3::from_slice(&tint) } else { Vec3::ONE }, clear: solid.is_some(), solid, relief, shine,
                green_down: greens.get(&(k as u32)).is_some_and(|&g| g > 0.0), rough: pbr["roughnessFactor"].as_f64().unwrap_or(1.0) as f32, metal: pbr["metallicFactor"].as_f64().unwrap_or(1.0) as f32, two_sided: both,
            });
        }
        if mesh.paint.contains(&u32::MAX) {
            let plain = paints.len() as u32;
            paints.push(Paint { name: String::new(), picture: None, tint: Vec3::ONE, solid: None, clear: false, relief: None, green_down: false, shine: None, rough: 1.0, metal: 1.0, two_sided: false });
            mesh.paint.iter_mut().filter(|p| **p == u32::MAX).for_each(|p| *p = plain);
        }
        if mesh.paint.iter().any(|&p| p as usize >= paints.len()) { return Err("a part uses a paint that is not there".into()); }
        let stands = rig.as_ref().map_or_else(|| mesh.pos.clone(), |r| r.pose(&mesh, None));
        let smooth = !bare && !flat(&mesh);
        Ok(Figure { mesh, stands, paints, rig, doc, smooth, two_sided, left_out })
    }

    /// Is the skin solid at this place, or a hole between two hairs?
    pub fn solid(&self, tri: u32, share: [f32; 3]) -> bool {
        let p = &self.paints[self.mesh.paint[tri as usize] as usize];
        let (Some(solid), Some(pic)) = (&p.solid, &p.picture) else { return true };
        let c = self.mesh.idx[tri as usize].map(|i| self.mesh.uv[i as usize]);
        let u = c[0] * share[0] + c[1] * share[1] + c[2] * share[2];
        let at = |v: f32, n: usize| ((v.rem_euclid(1.0) * n as f32) as usize).min(n - 1);
        // The rim of the picture is its last dot, not its first again.
        let (x, y) = (if u.x >= 1.0 { pic.w - 1 } else { at(u.x, pic.w) }, if u.y >= 1.0 { pic.h - 1 } else { at(u.y, pic.h) });
        solid[y * pic.w + x] >= 128
    }

    pub fn tall(&self) -> f32 { let (a, b) = box_of(self.stands.iter().copied()); b.y - a.y }
}

/// Flat planes: nearly every corner looks exactly where its triangle looks.
fn flat(m: &Mesh) -> bool {
    let same = m.idx.iter().filter(|t| {
        let p = t.map(|i| m.pos[i as usize]);
        let face = (p[1] - p[0]).cross(p[2] - p[0]).normalize_or_zero();
        t.iter().all(|&i| m.nor[i as usize].dot(face) > 0.9999)
    }).count();
    same * 10 > m.idx.len() * 9
}

fn picture(doc: &Doc, texture: usize) -> Res<(Picture, Option<Vec<u8>>)> {
    let t = &doc.json["textures"][texture];
    let image = t["extensions"]["EXT_texture_webp"]["source"].as_u64().or(t["source"].as_u64()).ok_or("the skin has no picture")?;
    let view = doc.json["images"][image as usize]["bufferView"].as_u64().ok_or("the skin picture is not inside the file")?;
    Picture::read(doc.view(view as usize)?)
}
