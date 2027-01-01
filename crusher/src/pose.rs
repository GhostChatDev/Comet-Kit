//! Bones and moves: puts a figure into any moment of a move, so before and after can be compared there too.
use crate::{figure::Mesh, glb::{list, num, Doc}, Res};
use glam::{Mat4, Quat, Vec3, Vec4};

#[derive(Clone)]
pub struct Rig {
    nodes: Vec<Node>,
    joints: Vec<usize>,
    pub names: Vec<String>,
    inverse: Vec<Mat4>,
    pub moves: Vec<Move>,
}

#[derive(Clone)]
struct Node { parent: Option<usize>, t: Vec3, r: Quat, s: Vec3, fixed: Option<Mat4> }

#[derive(Clone)]
pub struct Move { pub name: String, pub long: f32, pub tracks: Vec<Track> }

#[derive(Clone, PartialEq, Debug)]
pub struct Track { pub node: usize, pub what: String, pub how: String, pub times: Vec<f32>, pub values: Vec<f32> }

/// Where every node of the file stands, without any move.
pub fn places(doc: &Doc) -> Res<Vec<Mat4>> {
    let nodes = nodes(doc)?;
    Ok((0..nodes.len()).map(|i| world(&nodes, i)).collect())
}

fn nodes(doc: &Doc) -> Res<Vec<Node>> {
    let all = list(&doc.json, "nodes");
    let mut out: Vec<Node> = all.iter().map(|n| {
        let get = |key: &str, usual: &[f32]| -> Vec<f32> {
            let v: Vec<f32> = list(n, key).iter().filter_map(|x| x.as_f64()).map(|x| x as f32).collect();
            if v.len() == usual.len() { v } else { usual.to_vec() }
        };
        let fixed = n.get("matrix").map(|_| Mat4::from_cols_slice(&get("matrix", &Mat4::IDENTITY.to_cols_array())));
        Node { parent: None, t: Vec3::from_slice(&get("translation", &[0.0; 3])), r: Quat::from_slice(&get("rotation", &[0.0, 0.0, 0.0, 1.0])), s: Vec3::from_slice(&get("scale", &[1.0; 3])), fixed }
    }).collect();
    for (i, n) in all.iter().enumerate() {
        for c in list(n, "children").iter().filter_map(|c| c.as_u64()) {
            out.get_mut(c as usize).ok_or("a node has a child that is not there")?.parent = Some(i);
        }
    }
    for i in 0..out.len() {
        let (mut at, mut steps) = (i, 0);
        while let Some(p) = out[at].parent { at = p; steps += 1; if steps > out.len() { return Err("the nodes go round in a circle".into()); } }
    }
    Ok(out)
}

fn world(nodes: &[Node], mut i: usize) -> Mat4 {
    let own = |n: &Node| n.fixed.unwrap_or_else(|| Mat4::from_scale_rotation_translation(n.s, n.r, n.t));
    let mut m = own(&nodes[i]);
    while let Some(p) = nodes[i].parent { m = own(&nodes[p]) * m; i = p; }
    m
}

impl Rig {
    pub fn read(doc: &Doc, skin: usize) -> Res<Rig> {
        let s = &doc.json["skins"][skin];
        let joints: Vec<usize> = list(s, "joints").iter().map(|j| j.as_u64().unwrap_or(0) as usize).collect();
        let nodes = nodes(doc)?;
        if joints.iter().any(|&j| j >= nodes.len()) { return Err("a bone is not there".into()); }
        let inverse = match s["inverseBindMatrices"].as_u64() {
            Some(i) => doc.numbers(i as usize)?.chunks_exact(16).map(Mat4::from_cols_slice).collect(),
            None => vec![Mat4::IDENTITY; joints.len()],
        };
        if inverse.len() < joints.len() { return Err("bones without their rest place".into()); }
        let names = joints.iter().map(|&j| doc.json["nodes"][j]["name"].as_str().unwrap_or("").to_string()).collect();
        Ok(Rig { nodes, joints, names, inverse, moves: moves(doc)? })
    }

    /// Joint numbers of everything below the joints whose name fits, themselves included.
    pub fn below(&self, fits: impl Fn(&str) -> bool) -> Vec<bool> {
        self.joints.iter().map(|&j| {
            let mut at = Some(j);
            while let Some(n) = at {
                if self.joints.iter().position(|&x| x == n).is_some_and(|k| fits(&self.names[k].to_lowercase())) { return true; }
                at = self.nodes[n].parent;
            }
            false
        }).collect()
    }

    /// Where each bone begins, in the net's own space at rest.
    pub fn joints_at(&self) -> Vec<Vec3> { self.inverse.iter().map(|m| m.inverse().transform_point3(Vec3::ZERO)).collect() }

    /// Every point of the skin at a moment of a move; without a move, as the file stands.
    pub fn pose(&self, mesh: &Mesh, moment: Option<(&Move, f32)>) -> Vec<Vec3> {
        let mut nodes = self.nodes.clone();
        for t in moment.iter().flat_map(|(m, _)| &m.tracks) {
            let v = t.at(moment.unwrap().1);
            let n = &mut nodes[t.node];
            match t.what.as_str() {
                "translation" => n.t = Vec3::from_slice(&v),
                "rotation" => n.r = Quat::from_slice(&v).normalize(),
                _ => n.s = Vec3::from_slice(&v),
            }
        }
        let m: Vec<Mat4> = self.joints.iter().zip(&self.inverse).map(|(&j, inv)| world(&nodes, j) * *inv).collect();
        mesh.pos.iter().enumerate().map(|(i, p)| {
            let mut out = Vec4::ZERO;
            for (j, w) in mesh.joints[i].iter().zip(mesh.weights[i]) { if w > 0.0 { out += m[*j as usize] * p.extend(1.0) * w; } }
            out.truncate()
        }).collect()
    }
}

impl Track {
    fn at(&self, time: f32) -> Vec<f32> {
        let n = self.times.len();
        let cubic = self.how == "CUBICSPLINE";
        let wide = self.values.len() / n;
        let key = |k: usize| if cubic { &self.values[k * wide + wide / 3..k * wide + wide / 3 * 2] } else { &self.values[k * wide..(k + 1) * wide] };
        let b = self.times.partition_point(|&t| t <= time);
        if b == 0 { return key(0).to_vec(); }
        if b == n || self.how == "STEP" { return key(b - 1).to_vec(); }
        let part = (time - self.times[b - 1]) / (self.times[b] - self.times[b - 1]).max(1e-9);
        let (x, y) = (key(b - 1), key(b));
        if self.what == "rotation" { return Quat::from_slice(x).normalize().slerp(Quat::from_slice(y).normalize(), part).to_array().to_vec(); }
        x.iter().zip(y).map(|(x, y)| x + (y - x) * part).collect()
    }
}

fn moves(doc: &Doc) -> Res<Vec<Move>> {
    list(&doc.json, "animations").iter().map(|a| {
        let mut tracks = Vec::new();
        for c in list(a, "channels") {
            let what = c["target"]["path"].as_str().unwrap_or("").to_string();
            if !["translation", "rotation", "scale"].contains(&what.as_str()) { return Err(format!("moves of the kind \"{what}\" are not understood yet")); }
            let s = &a["samplers"][num(c, "sampler")];
            let t = Track { node: num(&c["target"], "node"), how: s["interpolation"].as_str().unwrap_or("LINEAR").into(), times: doc.numbers(num(s, "input"))?, values: doc.numbers(num(s, "output"))?, what };
            let wide = if t.what == "rotation" { 4 } else { 3 } * if t.how == "CUBICSPLINE" { 3 } else { 1 };
            if t.times.is_empty() || t.values.len() != t.times.len() * wide || t.node >= list(&doc.json, "nodes").len() { return Err("a move is broken".into()); }
            tracks.push(t);
        }
        let long = tracks.iter().filter_map(|t| t.times.last()).fold(0.0f32, |a, &b| a.max(b));
        Ok(Move { name: a["name"].as_str().unwrap_or("").into(), long, tracks })
    }).collect()
}
