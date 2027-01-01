//! Reads and writes the GLB box: one JSON part, one data part. Packed (meshopt) data is unpacked when a file is opened.
use crate::Res;
use serde_json::{json, Value};

#[derive(Clone)]
pub struct Doc {
    pub json: Value,
    views: Vec<Vec<u8>>,
}

/// Extensions we can read. Anything else a file *needs* is refused, never guessed.
const KNOWN: [&str; 3] = ["EXT_meshopt_compression", "KHR_mesh_quantization", "EXT_texture_webp"];

fn u32_at(b: &[u8], at: usize) -> Res<usize> {
    let four = b.get(at..at + 4).ok_or("the file ends too early")?;
    Ok(u32::from_le_bytes(four.try_into().unwrap()) as usize)
}

pub fn num(v: &Value, key: &str) -> usize {
    v[key].as_u64().unwrap_or(0) as usize
}

pub fn list<'a>(v: &'a Value, key: &str) -> &'a [Value] {
    v[key].as_array().map_or(&[], |a| a)
}

pub fn comps(kind: &str) -> Res<usize> {
    Ok(match kind {
        "SCALAR" => 1,
        "VEC2" => 2,
        "VEC3" => 3,
        "VEC4" => 4,
        "MAT4" => 16,
        _ => return Err(format!("numbers of the kind {kind} are not understood")),
    })
}

impl Doc {
    pub fn open(path: &str) -> Res<Doc> {
        Doc::read(&std::fs::read(path).map_err(|e| format!("cannot open {path}: {e}"))?)
    }

    pub fn read(b: &[u8]) -> Res<Doc> {
        if b.get(0..4) != Some(b"glTF") || u32_at(b, 4)? != 2 {
            return Err("this is not a GLB file (version 2)".into());
        }
        let long = u32_at(b, 12)?;
        let text = b.get(20..20usize.saturating_add(long)).ok_or("the file ends too early")?;
        let json: Value = serde_json::from_slice(text).map_err(|e| format!("the JSON in the file is broken: {e}"))?;
        if let Some(need) = list(&json, "extensionsRequired").iter().filter_map(Value::as_str).find(|n| !KNOWN.contains(n)) {
            return Err(format!("the file needs {need}, which Comet Crusher cannot read yet"));
        }
        if list(&json, "buffers").iter().any(|f| f.get("uri").is_some()) {
            return Err("the file keeps data in other files; save it as one single GLB first".into());
        }
        let bin: &[u8] = match u32_at(b, 20 + long) {
            Ok(size) => b.get(28 + long..(28 + long).saturating_add(size)).ok_or("the file ends too early")?,
            Err(_) => &[],
        };
        let views = list(&json, "bufferViews").iter().map(|v| unpack(v, bin)).collect::<Res<_>>()?;
        Ok(Doc { json, views })
    }

    pub fn view(&self, i: usize) -> Res<&[u8]> {
        self.views.get(i).map(Vec::as_slice).ok_or_else(|| format!("the file has no data part {i}"))
    }

    /// Every number of an accessor, one after the other, as the file means them (small whole numbers become 0 to 1).
    pub fn numbers(&self, i: usize) -> Res<Vec<f32>> {
        let a = self.json["accessors"].get(i).ok_or_else(|| format!("the file has no accessor {i}"))?;
        if a.get("sparse").is_some() {
            return Err("sparse accessors are not understood yet".into());
        }
        let (kind, n, wide) = (num(a, "componentType"), num(a, "count"), comps(a["type"].as_str().unwrap_or(""))?);
        let size = match kind { 5120 | 5121 => 1, 5122 | 5123 => 2, 5125 | 5126 => 4, _ => return Err("an accessor has an unknown kind of number".into()) };
        let Some(view) = a["bufferView"].as_u64().map(|v| v as usize) else { return Ok(vec![0.0; n * wide]) };
        let data = self.view(view)?;
        let step = match num(&self.json["bufferViews"][view], "byteStride") { 0 => size * wide, s => s };
        let start = num(a, "byteOffset");
        if n > 0 && start + step * (n - 1) + size * wide > data.len() {
            return Err(format!("accessor {i} reads past the end of its data"));
        }
        let norm = a["normalized"].as_bool().unwrap_or(false);
        let mut out = Vec::with_capacity(n * wide);
        for k in 0..n {
            for c in 0..wide {
                let p = &data[start + k * step + c * size..];
                let two = || [p[0], p[1]];
                let four = || [p[0], p[1], p[2], p[3]];
                let (v, top) = match kind {
                    5120 => (p[0] as i8 as f32, 127.0),
                    5121 => (p[0] as f32, 255.0),
                    5122 => (i16::from_le_bytes(two()) as f32, 32767.0),
                    5123 => (u16::from_le_bytes(two()) as f32, 65535.0),
                    5125 => (u32::from_le_bytes(four()) as f32, 1.0),
                    _ => (f32::from_le_bytes(four()), 1.0),
                };
                if !v.is_finite() {
                    return Err(format!("accessor {i} holds a broken number"));
                }
                out.push(if norm { (v / top).max(-1.0) } else { v });
            }
        }
        Ok(out)
    }

    /// The corners of triangles. Exact also above 16 million, where a float is not.
    pub fn corners(&self, i: usize) -> Res<Vec<u32>> {
        let a = &self.json["accessors"][i];
        if num(a, "componentType") != 5125 {
            return Ok(self.numbers(i)?.into_iter().map(|v| v as u32).collect());
        }
        let data = self.view(num(a, "bufferView"))?;
        let start = num(a, "byteOffset");
        let part = data.get(start..start + 4 * num(a, "count")).ok_or("the triangles read past the end of their data")?;
        Ok(part.chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect())
    }
}

fn unpack(view: &Value, bin: &[u8]) -> Res<Vec<u8>> {
    let pack = &view["extensions"]["EXT_meshopt_compression"];
    let from = if pack.is_object() { pack } else { view };
    if num(from, "buffer") != 0 {
        return Err("the file has more than one data part".into());
    }
    let start = num(from, "byteOffset");
    let data = bin.get(start..start.saturating_add(num(from, "byteLength"))).ok_or("a data part is cut off")?;
    if !pack.is_object() {
        return Ok(data.to_vec());
    }
    let (n, step) = (num(pack, "count"), num(pack, "byteStride"));
    let bad = |_| "packed data is broken".to_string();
    macro_rules! rows { ($size:literal) => { meshopt::decode_vertex_buffer::<[u8; $size]>(data, n).map_err(bad)?.concat() } }
    let mut out = match (pack["mode"].as_str().unwrap_or(""), step) {
        ("ATTRIBUTES", 4) => rows!(4),
        ("ATTRIBUTES", 8) => rows!(8),
        ("ATTRIBUTES", 12) => rows!(12),
        ("ATTRIBUTES", 16) => rows!(16),
        ("TRIANGLES", 2) => meshopt::decode_index_buffer::<u16>(data, n).map_err(bad)?.iter().flat_map(|v| v.to_le_bytes()).collect(),
        ("TRIANGLES", 4) => meshopt::decode_index_buffer::<u32>(data, n).map_err(bad)?.iter().flat_map(|v| v.to_le_bytes()).collect(),
        (mode, s) => return Err(format!("packed data of the kind {mode}, {s} wide, is not understood yet")),
    };
    match (pack["filter"].as_str().unwrap_or("NONE"), step) {
        ("NONE", _) => {}
        ("OCTAHEDRAL", 4) => {
            let mut v: Vec<[i8; 4]> = out.chunks_exact(4).map(|c| [0, 1, 2, 3].map(|k| c[k] as i8)).collect();
            meshopt::decode_filter_oct(&mut v);
            out = v.iter().flatten().map(|&x| x as u8).collect();
        }
        ("QUATERNION", 8) => {
            let mut v: Vec<[i16; 4]> = out.chunks_exact(8).map(|c| [0, 2, 4, 6].map(|k| i16::from_le_bytes([c[k], c[k + 1]]))).collect();
            meshopt::decode_filter_quat(&mut v);
            out = v.iter().flatten().flat_map(|x| x.to_le_bytes()).collect();
        }
        ("EXPONENTIAL", 12) => {
            let mut v: Vec<[u32; 3]> = out.chunks_exact(12).map(|c| [0, 4, 8].map(|k| u32::from_le_bytes(c[k..k + 4].try_into().unwrap()))).collect();
            meshopt::decode_filter_exp(&mut v);
            out = v.iter().flatten().flat_map(|x| x.to_le_bytes()).collect();
        }
        (filter, s) => return Err(format!("packed data with the filter {filter}, {s} wide, is not understood yet")),
    }
    Ok(out)
}

/// The finished file as bytes. `json.buffers[0]` gets its length here.
pub fn write(mut json: Value, mut bin: Vec<u8>) -> Vec<u8> {
    bin.resize(bin.len().next_multiple_of(4), 0);
    json["buffers"][0] = json!({ "byteLength": bin.len() });
    let mut text = json.to_string().into_bytes();
    text.resize(text.len().next_multiple_of(4), b' ');
    let mut out = b"glTF".to_vec();
    for n in [2, 28 + text.len() + bin.len(), text.len()] {
        out.extend((n as u32).to_le_bytes());
    }
    out.extend(b"JSON");
    out.extend(text);
    out.extend((bin.len() as u32).to_le_bytes());
    out.extend(b"BIN\0");
    out.extend(bin);
    out
}
