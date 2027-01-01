//! Draws a figure from a side, dot by dot, without a graphics card. First it notes which triangle each dot sees.
use crate::{figure::Figure, paint::shares, picture::{bytes, Card, Picture}};
use glam::{Vec2, Vec3};

pub const SIDES: usize = 8;
pub const NOTHING: u32 = u32::MAX;

#[derive(Clone, Copy)]
pub struct Eye { right: Vec3, up: Vec3, front: Vec3, middle: Vec3, half: f32, pub size: usize }

#[derive(Clone, Copy)]
pub struct Hit { pub tri: u32, pub share: [f32; 3], pub back: bool }

pub struct View { pub size: usize, pub hits: Vec<Hit>, pub deep: Vec<f32> }

impl Eye {
    /// Side 0 looks at the front (+z comes to the eye), then round in eighths. `half` is half the height of the picture.
    pub fn new(side: usize, middle: Vec3, half: f32, size: usize) -> Eye {
        let a = side as f32 / SIDES as f32 * std::f32::consts::TAU;
        Eye { right: Vec3::new(a.cos(), 0.0, -a.sin()), up: Vec3::Y, front: Vec3::new(a.sin(), 0.0, a.cos()), middle, half, size }
    }
    /// From any direction, `turn` round the figure and `lift` above the ground, in degrees.
    pub fn from(turn: f32, lift: f32, middle: Vec3, half: f32, size: usize) -> Eye {
        let (a, b) = (turn.to_radians(), lift.to_radians());
        let (right, front) = (Vec3::new(a.cos(), 0.0, -a.sin()), Vec3::new(a.sin() * b.cos(), b.sin(), a.cos() * b.cos()));
        Eye { right, up: front.cross(right), front, middle, half, size }
    }
    pub fn all_of(low: Vec3, high: Vec3, size: usize) -> Vec<Eye> {
        (0..SIDES).map(|s| Eye::new(s, (low + high) / 2.0, (high - low).length() / 2.0 * 1.02, size)).collect()
    }
    pub fn lamp(&self) -> Vec3 { (self.front + self.right * 0.5 + Vec3::Y * 0.8).normalize() }
    /// How wide one dot is, in the units of the figure.
    pub fn dot(&self) -> f32 { 2.0 * self.half / self.size as f32 }
    fn see(&self, p: Vec3) -> Vec3 {
        let (d, k) = (p - self.middle, self.size as f32 / 2.0 / self.half);
        Vec3::new(d.dot(self.right) * k + self.size as f32 / 2.0, self.size as f32 / 2.0 - d.dot(self.up) * k, d.dot(self.front))
    }
}

pub fn look(pos: &[Vec3], idx: &[[u32; 3]], eye: &Eye) -> View { look_if(pos, idx, eye, |_, _| true) }

/// The same, but a dot of a triangle only counts where `solid` says so: see-through hair tips show what is behind them.
pub fn look_if(pos: &[Vec3], idx: &[[u32; 3]], eye: &Eye, solid: impl Fn(u32, [f32; 3]) -> bool) -> View {
    let n = eye.size;
    let none = Hit { tri: NOTHING, share: [0.0; 3], back: false };
    let (mut hits, mut deep) = (vec![none; n * n], vec![f32::NEG_INFINITY; n * n]);
    let seen: Vec<Vec3> = pos.iter().map(|&p| eye.see(p)).collect();
    for (t, c) in idx.iter().enumerate() {
        let c = c.map(|i| seen[i as usize]);
        let flat = c.map(|p| p.truncate());
        let (low, high) = (c[0].min(c[1]).min(c[2]), c[0].max(c[1]).max(c[2]));
        let (x0, y0) = ((low.x - 0.5).ceil().max(0.0) as usize, (low.y - 0.5).ceil().max(0.0) as usize);
        let (x1, y1) = ((high.x - 0.5).floor().min(n as f32 - 1.0), (high.y - 0.5).floor().min(n as f32 - 1.0));
        if x1 < 0.0 || y1 < 0.0 { continue; }
        let back = (flat[1] - flat[0]).perp_dot(flat[2] - flat[0]) > 0.0;
        for y in y0..=y1 as usize {
            for x in x0..=x1 as usize {
                let Some(s) = shares(Vec2::new(x as f32 + 0.5, y as f32 + 0.5), flat) else { continue };
                if s.iter().any(|&v| v < -1e-5) { continue; }
                let z = s[0] * c[0].z + s[1] * c[1].z + s[2] * c[2].z;
                if z > deep[y * n + x] && solid(t as u32, s) { deep[y * n + x] = z; hits[y * n + x] = Hit { tri: t as u32, share: s, back }; }
            }
        }
    }
    View { size: n, hits, deep }
}

/// Reads colours as a graphics card does: between four dots, and from smaller copies of the picture when far away.
pub struct AsCard<'a> { fig: &'a Figure, cards: Vec<Option<Card>> }

impl<'a> AsCard<'a> {
    pub fn new(fig: &'a Figure) -> AsCard<'a> {
        AsCard { fig, cards: fig.paints.iter().map(|p| p.picture.as_ref().map(Card::new)).collect() }
    }

    /// `soft`: how many looks there are across one dot of the finished screen.
    pub fn colour(&self, hit: &Hit, eye: &Eye, soft: usize) -> Vec3 {
        let (m, t) = (&self.fig.mesh, hit.tri as usize);
        let paint = &self.fig.paints[m.paint[t] as usize];
        let Some(card) = &self.cards[m.paint[t] as usize] else { return paint.tint };
        let size = Vec2::new(card.big().w as f32, card.big().h as f32);
        let (c, p) = (m.idx[t].map(|i| m.uv[i as usize]), m.idx[t].map(|i| self.fig.stands[i as usize]));
        let uv = c[0] * hit.share[0] + c[1] * hit.share[1] + c[2] * hit.share[2];
        // How far the skin moves for one step right and one step down on the screen; the longer one counts.
        let s = p.map(|p| eye.see(p).truncate() / soft as f32);
        let (u1, u2, s1, s2) = ((c[1] - c[0]) * size, (c[2] - c[0]) * size, s[1] - s[0], s[2] - s[0]);
        let area = s1.perp_dot(s2);
        let (right, down) = ((u1 * s2.y - u2 * s1.y) / area, (u2 * s1.x - u1 * s2.x) / area);
        // Seen along the surface a card takes several looks (anisotropy); four is what phones do at least.
        let even = (u1.perp_dot(u2).abs() / (p[1] - p[0]).cross(p[2] - p[0]).length().max(1e-20)).sqrt() * eye.dot() * soft as f32;
        card.read(uv.x, uv.y, right.length().max(down.length()).min(even * 4.0)) * paint.tint
    }
}

/// A picture of one view, `soft` x `soft` looks per dot averaged. `colour` gives light.
pub fn picture(view: &View, soft: usize, ground: Vec3, colour: impl Fn(&Hit) -> Vec3) -> Picture {
    let n = view.size / soft;
    let dots = (0..n * n).map(|i| {
        let (x, y) = (i % n * soft, i / n * soft);
        let all: Vec3 = (0..soft * soft).map(|k| {
            let h = &view.hits[(y + k / soft) * view.size + x + k % soft];
            if h.tri == NOTHING { ground } else { colour(h) }
        }).sum();
        bytes(all / (soft * soft) as f32)
    }).collect();
    Picture { w: n, h: n, dots }
}
