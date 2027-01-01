//! Step 3: unwraps the skin again into few large pieces with a margin (xatlas).
use crate::{clean::Net, figure::Mesh, join::join, lay::{lay, MARGIN}, Res};
use glam::Vec2;
use std::collections::HashMap;
use xatlas_rs_v2::{ChartOptions, IndexData, MeshData, MeshDecl, PackOptions, Xatlas};

pub struct Wrapped { pub mesh: Mesh, pub pieces: usize, pub used: f32 }

pub fn wrap(net: &Net) -> Res<Wrapped> {
    let (pos, nor): (Vec<f32>, Vec<f32>) = (net.pos.iter().flat_map(|p| p.to_array()).collect(), net.nor.iter().flat_map(|p| p.to_array()).collect());
    let decl = MeshDecl {
        vertex_position_data: MeshData::Contiguous(&pos), vertex_normal_data: Some(MeshData::Contiguous(&nor)), vertex_uv_data: None,
        face_ignore_data: None, face_material_data: None, face_vertex_count: None,
        index_data: Some(IndexData::U32(net.idx.as_flattened())), face_count: net.idx.len() as u32, epsilon: 1e-9,
    };
    let mut atlas = Xatlas::new();
    atlas.add_mesh(&decl).map_err(|e| format!("the skin cannot be unwrapped: {e:?}"))?;
    atlas.compute_charts(&ChartOptions { max_cost: 8.0, normal_deviation_weight: 1.0, normal_seam_weight: 1.0, straightness_weight: 3.0, max_iterations: 4, ..Default::default() });
    // Small and without packing: here only the cut into pieces matters.
    atlas.pack_charts(&PackOptions { resolution: 512, ..Default::default() });
    let (mut flat, mut piece) = pieces_of(&atlas, net)?;
    join(&net.idx, &net.pos, &mut flat, &mut piece);

    let mut names: Vec<u32> = piece.clone();
    names.sort_unstable();
    names.dedup();
    let mut pieces = vec![Vec::new(); names.len()];
    for (c, p) in flat.iter().zip(&mut piece) { *p = names.binary_search(p).unwrap() as u32; pieces[*p as usize].push(*c); }
    if !lay(&mut pieces, MARGIN) { return Err("the skin does not fit one picture".into()); }

    let (mut mesh, mut seen, mut next) = (Mesh::default(), HashMap::new(), vec![0; pieces.len()]);
    for (t, c) in net.idx.iter().enumerate() {
        let p = piece[t] as usize;
        let uv = pieces[p][next[p]];
        next[p] += 1;
        mesh.idx.push([0, 1, 2].map(|k| *seen.entry((p, c[k], uv[k].to_array().map(f32::to_bits))).or_insert_with(|| {
            let i = c[k] as usize;
            mesh.pos.push(net.pos[i]);
            mesh.nor.push(net.nor[i]);
            mesh.uv.push(uv[k]);
            if !net.joints.is_empty() { mesh.joints.push(net.joints[i]); mesh.weights.push(net.weights[i]); }
            mesh.pos.len() as u32 - 1
        })));
    }
    mesh.paint = vec![0; mesh.idx.len()];
    let used = pieces.iter().flatten().map(|u| (u[1] - u[0]).perp_dot(u[2] - u[0]).abs() / 2.0).sum();
    Ok(Wrapped { mesh, pieces: pieces.len(), used })
}

/// The corners of every triangle on the skin, each piece as large as it is on the figure, and the number of its piece.
fn pieces_of(atlas: &Xatlas, net: &Net) -> Res<(Vec<[Vec2; 3]>, Vec<u32>)> {
    let all = atlas.meshes();
    let m = &all[0];
    let (mut flat, mut piece) = (vec![[Vec2::ZERO; 3]; net.idx.len()], vec![0; net.idx.len()]);
    for (n, chart) in m.chart_array.iter().enumerate() {
        let corners = |t: u32| [0, 1, 2].map(|k| &m.vertex_array[m.index_array[t as usize * 3 + k] as usize]);
        let (mut on_skin, mut real) = (0.0, 0.0);
        for &t in chart.face_array {
            let v = corners(t);
            if v[0].atlas_index < 0 { return Err("a triangle got no place on the new skin".into()); }
            let (u, p) = (v.map(|v| Vec2::from(v.uv)), v.map(|v| net.pos[v.xref as usize]));
            on_skin += (u[1] - u[0]).perp_dot(u[2] - u[0]).abs();
            real += (p[1] - p[0]).cross(p[2] - p[0]).length();
        }
        let scale = (real / on_skin.max(1e-12)).sqrt();
        for &t in chart.face_array { flat[t as usize] = corners(t).map(|v| Vec2::from(v.uv) * scale); piece[t as usize] = n as u32; }
    }
    Ok((flat, piece))
}
