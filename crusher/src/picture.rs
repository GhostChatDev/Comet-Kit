//! Pictures: colours as the eye sees them (sRGB bytes) and as light adds up (linear), and how a graphics card reads them.
use crate::Res;
use glam::Vec3;
use std::sync::LazyLock;

#[derive(Clone)]
pub struct Picture {
    pub w: usize,
    pub h: usize,
    pub dots: Vec<[u8; 3]>,
}

static LIGHT: LazyLock<[f32; 256]> = LazyLock::new(|| {
    std::array::from_fn(|i| { let c = i as f32 / 255.0; if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) } })
});

pub fn light(c: [u8; 3]) -> Vec3 {
    Vec3::new(LIGHT[c[0] as usize], LIGHT[c[1] as usize], LIGHT[c[2] as usize])
}

/// 0 to 255 as the eye sees it, not yet rounded.
pub fn seen(v: Vec3) -> Vec3 {
    Vec3::from(v.to_array().map(|c| { let c = c.clamp(0.0, 1.0); 255.0 * if c <= 0.0031308 { c * 12.92 } else { 1.055 * c.powf(1.0 / 2.4) - 0.055 } }))
}

pub fn bytes(v: Vec3) -> [u8; 3] {
    seen(v).to_array().map(|c| c.round() as u8)
}

impl Picture {
    /// The picture, and how solid each dot is when some are see-through.
    pub fn read(data: &[u8]) -> Res<(Picture, Option<Vec<u8>>)> {
        let all = image::load_from_memory(data).map_err(|e| format!("the skin picture cannot be read: {e}"))?;
        let clear = all.color().has_alpha().then(|| all.to_rgba8().pixels().map(|p| p.0[3]).collect::<Vec<u8>>()).filter(|a| a.iter().any(|&v| v < 250));
        let all = all.into_rgb8();
        Ok((Picture { w: all.width() as usize, h: all.height() as usize, dots: all.pixels().map(|p| p.0).collect() }, clear))
    }

    pub fn png(&self) -> Vec<u8> {
        use image::{codecs::png::{CompressionType, FilterType, PngEncoder}, ExtendedColorType, ImageEncoder};
        let mut out = Vec::new();
        PngEncoder::new_with_quality(&mut out, CompressionType::Default, FilterType::Adaptive)
            .write_image(self.dots.as_flattened(), self.w as u32, self.h as u32, ExtendedColorType::Rgb8).expect("writing to memory");
        out
    }

    /// With see-through dots. Colours get steps of eight, which nobody sees in hair, and the file is half as large.
    /// Empty dots keep the colour beside them: a graphics card mixes it in, and black would show as dark tips.
    pub fn png_clear(&self, solid: &[u8]) -> Vec<u8> {
        use image::{codecs::png::{CompressionType, FilterType, PngEncoder}, ExtendedColorType, ImageEncoder};
        let four: Vec<u8> = self.dots.iter().zip(solid).flat_map(|(c, &a)| [c[0] & 0xF8 | 4, c[1] & 0xF8 | 4, c[2] & 0xF8 | 4, if a > 247 { 255 } else { a & 0xF0 }]).collect();
        let mut out = Vec::new();
        PngEncoder::new_with_quality(&mut out, CompressionType::Best, FilterType::Adaptive).write_image(&four, self.w as u32, self.h as u32, ExtendedColorType::Rgba8).expect("writing to memory");
        out
    }

    /// Made smaller by averaging the numbers themselves: a relief and a shine picture are no colours.
    pub fn shrink_plain(&self, n: usize) -> Picture {
        let k = self.w / n;
        Picture { w: n, h: n, dots: (0..n * n).map(|i| {
            let mut sum = [0u32; 3];
            for y in 0..k { for x in 0..k { let d = self.dots[(i / n * k + y) * self.w + i % n * k + x]; for c in 0..3 { sum[c] += d[c] as u32; } } }
            sum.map(|s| ((s + (k * k / 2) as u32) / (k * k) as u32) as u8)
        }).collect() }
    }

    /// Made smaller by averaging light, as a paint program does. A dot takes every old dot it covers.
    pub fn shrink(&self, w: usize, h: usize) -> Picture {
        let mut dots = Vec::with_capacity(w * h);
        for y in 0..h {
            let (y0, y1) = (y * self.h / h, ((y + 1) * self.h).div_ceil(h));
            for x in 0..w {
                let (x0, x1) = (x * self.w / w, ((x + 1) * self.w).div_ceil(w));
                let mut sum = Vec3::ZERO;
                for yy in y0..y1 {
                    sum += self.dots[yy * self.w + x0..yy * self.w + x1].iter().map(|&c| light(c)).sum::<Vec3>();
                }
                dots.push(bytes(sum / ((y1 - y0) * (x1 - x0)) as f32));
            }
        }
        Picture { w, h, dots }
    }

    /// The colour between four dots, at a place given in dots. The picture repeats at its rim, as in a GLB.
    fn between(&self, x: f32, y: f32) -> Vec3 {
        let (x, y) = (x - 0.5, y - 0.5);
        let (x0, y0) = (x.floor(), y.floor());
        let at = |dx: f32, dy: f32| light(self.dots[wrap(y0 + dy, self.h) * self.w + wrap(x0 + dx, self.w)]);
        let (a, b) = (at(0.0, 0.0).lerp(at(1.0, 0.0), x - x0), at(0.0, 1.0).lerp(at(1.0, 1.0), x - x0));
        a.lerp(b, y - y0)
    }
}

pub fn wrap(v: f32, n: usize) -> usize {
    (v as i64).rem_euclid(n as i64) as usize
}

/// A picture with all its smaller copies, as a graphics card keeps it.
pub struct Card(Vec<Picture>);

impl Card {
    pub fn new(p: &Picture) -> Card {
        let mut all = vec![p.clone()];
        while let Some(last) = all.last().filter(|l| l.w > 1 || l.h > 1) {
            let next = last.shrink((last.w / 2).max(1), (last.h / 2).max(1));
            all.push(next);
        }
        Card(all)
    }

    /// `far` is how many dots of the big picture fall into one dot of the screen.
    pub fn read(&self, u: f32, v: f32, far: f32) -> Vec3 {
        let level = far.max(1.0).log2().min((self.0.len() - 1) as f32);
        let one = |l: usize| { let p = &self.0[l]; p.between(u * p.w as f32, v * p.h as f32) };
        let low = level.floor() as usize;
        if level.fract() < 1e-3 { one(low) } else { one(low).lerp(one(low + 1), level.fract()) }
    }
    pub fn big(&self) -> &Picture { &self.0[0] }
}
