"""hue.py OUT SHAPE.npz=CUT.png ... [--steps 25] [--seed 1]
An AI painter (TRELLIS, MIT) looks at the drawing and colours the raw shape from every side: OUT_NAME.npz holds dots (place, colour, weight).
The network is written anew in plain PyTorch after github.com/microsoft/TRELLIS (MIT), so it needs no CUDA."""
import argparse, os, time
import numpy as np, torch, torch.nn.functional as F
from PIL import Image
from safetensors.torch import load_file
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DEV = "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"; HALF = torch.float32 if DEV == "cpu" else torch.float16
STD = torch.tensor([2.377650737762451, 2.386378288269043, 2.124418020248413, 2.1748552322387695, 2.663944721221924, 2.371192216873169, 2.6217446327209473, 2.684523105621338])
MEAN = torch.tensor([-2.1687545776367188, -0.004347046371549368, -0.13352349400520325, -0.08418072760105133, -0.5271206498146057, 0.7238689064979553, -1.1414450407028198, 1.2039363384246826])
def load(name, fine=("input_layer.", "out_layer.", "t_embedder.", "offset_")):
    return {k: v.to(DEV, torch.float32 if k.startswith(fine) or not v.is_floating_point() else HALF) for k, v in load_file(f"{HERE}/weights/TRELLIS/ckpts/{name}.safetensors").items()}
def lin(w, n, x): return F.linear(x, w[n + ".weight"], w.get(n + ".bias"))
def norm(x, w=None, n=None): return F.layer_norm(x.float(), x.shape[-1:], w[n + ".weight"].float() if n else None, w[n + ".bias"].float() if n else None, 1e-6).to(x.dtype)
def place(c, wide):
    k = wide // 6; q = 1 / 10000 ** (torch.arange(k, device=DEV, dtype=torch.float32) / k); o = c.float().reshape(-1, 1) * q[None]; o = torch.cat([o.sin(), o.cos()], -1).reshape(len(c), -1); return F.pad(o, (0, wide - o.shape[1]))
def beside(c, size):
    """For every cell its 27 neighbours (len(c) where there is none)"""
    grid = torch.full((size + 2,) * 3, len(c), dtype=torch.long); c = c.cpu() + 1; grid[c[:, 0], c[:, 1], c[:, 2]] = torch.arange(len(c)); d = torch.stack(torch.meshgrid(*[torch.arange(-1, 2)] * 3, indexing="ij"), -1).reshape(-1, 3)
    at = c[:, None] + d[None]; return grid[at[..., 0], at[..., 1], at[..., 2]].to(DEV)
def conv(w, n, x, near):
    k = w[n + ".conv.weight"]; k = k.permute(1, 2, 3, 4, 0).reshape(27, k.shape[4], k.shape[0]); x = torch.cat([x, x.new_zeros(1, x.shape[1])]); out = w[n + ".conv.bias"][None].expand(len(near), -1).clone()
    for i in range(27): out = out + x[near[:, i]] @ k[i]
    return out
class Painter:
    def __init__(s): s.w = load("slat_flow_img_dit_L_64l8p2_fp16")
    def cells(s, c):
        s.c = c; low = c // 2; code = low[:, 0] * 4096 + low[:, 1] * 64 + low[:, 2]; u, i = np.unique(code.cpu().numpy(), return_inverse=True); s.i = torch.tensor(i, device=DEV); u = torch.tensor(u, device=DEV); s.low = torch.stack([u // 4096, u // 64 % 64, u % 64], 1)
        s.many = torch.bincount(s.i.cpu(), minlength=len(u)).to(DEV); s.near, s.near_low = beside(c, 64), beside(s.low, 32); s.at = place(s.low, 1024).to(HALF)
    def res(s, n, x, t, way=0):
        w = s.w; scale, shift = lin(w, n + ".emb_layers.1", F.silu(t)).chunk(2, 1)
        if way < 0: x = torch.zeros(len(s.low), x.shape[1], device=DEV, dtype=torch.float32).index_add_(0, s.i, x.float()).div(s.many[:, None] + 1).to(HALF)               # the original counts one zero cell too
        if way > 0: x = x[s.i]
        near = s.near_low if len(x) == len(s.low) else s.near; h = conv(w, n + ".conv1", F.silu(norm(x, w, n + ".norm1")), near); h = F.silu(norm(h) * (1 + scale) + shift); h = conv(w, n + ".conv2", h, near)
        return h + (lin(w, n + ".skip_connection", x) if n + ".skip_connection.weight" in w else x)
    def rms(s, n, x): return (F.normalize(x.float(), dim=-1) * s.w[n + ".gamma"].float() * x.shape[-1] ** .5).to(x.dtype)
    def __call__(s, x, t, look):
        w = s.w; f = torch.exp(-np.log(10000) * torch.arange(128, device=DEV, dtype=torch.float32) / 128) * t * 1000; e = torch.cat([f.cos(), f.sin()])[None]; e = lin(w, "t_embedder.mlp.2", F.silu(lin(w, "t_embedder.mlp.0", e))).to(HALF); look = look.to(HALF)
        h = lin(w, "input_layer", x).to(HALF); keep = []
        for k, way in ((0, 0), (1, -1)): h = s.res(f"input_blocks.{k}", h, e, way); keep.append(h)
        h = h + s.at; N = len(h)
        for k in range(24):
            b = f"blocks.{k}"; a1, b1, g1, a2, b2, g2 = lin(w, b + ".adaLN_modulation.1", F.silu(e)).chunk(6, 1)
            q, key, v = lin(w, b + ".self_attn.to_qkv", norm(h) * (1 + b1) + a1).reshape(N, 3, 16, 64).unbind(1); q, key = s.rms(b + ".self_attn.q_rms_norm", q), s.rms(b + ".self_attn.k_rms_norm", key)
            o = F.scaled_dot_product_attention(*[z.transpose(0, 1)[None] for z in (q, key, v)])[0].transpose(0, 1).reshape(N, -1); h = h + lin(w, b + ".self_attn.to_out", o) * g1
            q = lin(w, b + ".cross_attn.to_q", norm(h, w, b + ".norm2")).reshape(N, 16, 64); key, v = lin(w, b + ".cross_attn.to_kv", look).reshape(-1, 2, 16, 64).unbind(1)
            o = F.scaled_dot_product_attention(*[z.transpose(0, 1)[None] for z in (q, key, v)])[0].transpose(0, 1).reshape(N, -1); h = h + lin(w, b + ".cross_attn.to_out", o)
            h = h + lin(w, b + ".mlp.mlp.2", F.gelu(lin(w, b + ".mlp.mlp.0", norm(h) * (1 + b2) + a2), approximate="tanh")) * g2
        for k, way in ((0, 1), (1, 0)): h = s.res(f"out_blocks.{k}", torch.cat([h, keep.pop()], 1), e, way)
        return lin(w, "out_layer", F.layer_norm(h.float(), h.shape[-1:]))
def dots(w, c, z):
    """The painter's thoughts (z for each cell) become 32 small coloured dots a cell"""
    h = (lin(w, "input_layer", z) + place(c, 768)).to(HALF); N = len(h)
    for k in range(12):
        b = f"blocks.{k}"; box = (c + 4 * (k % 2)) // 8; code = (box[:, 0] * 256 + box[:, 1] * 16 + box[:, 2]).cpu().numpy(); u, i, many = np.unique(code, return_inverse=True, return_counts=True); o = np.argsort(i, kind="stable"); slot = np.empty(N, int); slot[o] = np.arange(N) - np.repeat(np.cumsum(many) - many, many); wide = many.max()
        i, slot = torch.tensor(i, device=DEV), torch.tensor(slot, device=DEV); qkv = lin(w, b + ".attn.to_qkv", norm(h)); pad = qkv.new_zeros(len(u), wide, qkv.shape[1]); pad[i, slot] = qkv; real = torch.zeros(len(u), wide, dtype=torch.bool, device=DEV); real[i, slot] = True; out = []
        for p, r in zip(pad.split(64), real.split(64)): q, key, v = p.reshape(len(p), wide, 3, 12, 64).permute(2, 0, 3, 1, 4); out.append(F.scaled_dot_product_attention(q, key, v, attn_mask=r[:, None, None]).transpose(1, 2).reshape(len(p), wide, -1))
        h = h + lin(w, b + ".attn.to_out", torch.cat(out)[i, slot]); h = h + lin(w, b + ".mlp.mlp.2", F.gelu(lin(w, b + ".mlp.mlp.0", norm(h)), approximate="tanh"))
    o = lin(w, "out_layer", F.layer_norm(h.float(), h.shape[-1:])); xyz = torch.tanh(o[:, :96].reshape(N, 32, 3) + w["offset_perturbation"]) / 64 * .75 + ((c.float() + .5) / 64)[:, None]
    return (xyz - .5).reshape(-1, 3).cpu().numpy(), (.5 + .28209479177387814 * o[:, 96:192]).reshape(-1, 3).clamp(0, 1).cpu().numpy(), torch.sigmoid(o[:, -32:].reshape(-1) + float(np.log(.1 / .9))).cpu().numpy()
def picture(path):
    im = Image.open(path).convert("RGBA"); a = np.array(im)[..., 3]; ys, xs = np.nonzero(a > 204); x, y, r = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, int(max(np.ptp(xs), np.ptp(ys)) * 1.2) // 2
    im = np.array(im.crop((int(x - r), int(y - r), int(x + r), int(y + r))).resize((518, 518), Image.LANCZOS)).astype(np.float32) / 255; return im[..., :3] * im[..., 3:]
def cells(v, f):
    """The 64 x 64 x 64 cells the surface goes through; the painter's world has z up and looks at -y"""
    v = v[:, [0, 2, 1]] * [1, -1, 1]; lo, hi = v.min(0), v.max(0); mid, big = (lo + hi) / 2, (hi - lo).max() * 1.002; q = (v - mid) / big; t = q[f]; n = int(np.ceil(np.linalg.norm(t - np.roll(t, 1, 1), axis=2).max() * 64 * 2)) + 1; n = min(n, 12)
    a, b = np.meshgrid(np.arange(n + 1), np.arange(n + 1)); ok = a + b <= n; a, b = a[ok] / n, b[ok] / n; got = [np.unique(np.clip(np.floor((t[:, 0] * (1 - x - y) + t[:, 1] * x + t[:, 2] * y + .5) * 64), 0, 63).astype(int) @ [4096, 64, 1]) for x, y in zip(a, b)]
    u = np.unique(np.concatenate(got)); return np.stack([u // 4096, u // 64 % 64, u % 64], 1), mid, big
@torch.no_grad()
def main():
    A = argparse.ArgumentParser(); A.add_argument("out"); A.add_argument("jobs", nargs="+"); A.add_argument("--steps", type=int, default=25); A.add_argument("--seeds", default="1"); A.add_argument("--strength", type=float, default=5); a = A.parse_args(); jobs = [j.split("=", 1) for j in a.jobs]
    from transformers import AutoModel
    eye = AutoModel.from_pretrained(f"{HERE}/weights/DINOv2reg", dtype=torch.float32).to(DEV).eval(); got = {}; eye.layernorm.register_forward_pre_hook(lambda m, x: got.update(x=x[0])); looks = []
    for _, p in jobs:
        x = torch.tensor(picture(p)).permute(2, 0, 1)[None]; eye(((x - torch.tensor([.485, .456, .406])[:, None, None]) / torch.tensor([.229, .224, .225])[:, None, None]).to(DEV)); looks.append(F.layer_norm(got["x"], got["x"].shape[-1:])[0].cpu())
    del eye; got.clear(); DEV == "mps" and torch.mps.empty_cache(); paint, w = Painter(), load("slat_dec_gs_swin8_B_64l8gs32_fp16")
    for (shape, p), look in zip(jobs, looks):
        d = np.load(shape); c, mid, big = cells(d["v"].astype(float), d["f"].astype(int)); c = torch.tensor(c, device=DEV); paint.cells(c); look = look.to(DEV); name = os.path.splitext(os.path.basename(p))[0]; ts = np.linspace(1, 0, a.steps + 1); ts = 3 * ts / (1 + 2 * ts)
        for seed in a.seeds.split(","):
            t0 = time.time(); torch.manual_seed(int(seed)); x = torch.randn(len(c), 8).to(DEV)
            for t, t2 in zip(ts[:-1], ts[1:]):
                v = paint(x, t, look)
                if t >= .5: v = (1 + a.strength) * v - a.strength * paint(x, t, look * 0)
                x = x - (t - t2) * v
            xyz, rgb, weight = dots(w, c, x * STD.to(DEV) + MEAN.to(DEV)); assert np.isfinite(rgb).all(), "the painter gave no numbers"
            xyz = xyz * big + mid; xyz = np.stack([xyz[:, 0], xyz[:, 2], -xyz[:, 1]], 1); np.savez(f"{a.out}{seed}_{name}.npz", p=xyz.astype(np.float32), c=rgb.astype(np.float32), w=weight.astype(np.float32)); print(f"{name} {seed}: {len(c)} cells, {len(xyz)} dots, {time.time() - t0:.0f} s", flush=True)
if __name__ == "__main__": main()
