"""sg.py OUT CUT.png [...]: see-through pictures become raw shapes with TripoSG (points and triangles, no colours).
Uses the Mac's graphics chip when it can. One AI model in memory at a time. Never imports the non-free parts."""
import sys, time, gc, argparse, os
from pathlib import Path
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
import numpy as np, torch, cv2
a = argparse.ArgumentParser(); a.add_argument("out"); a.add_argument("pics", nargs="+")
a.add_argument("--steps", type=int, default=30); a.add_argument("--tokens", type=int, default=2048)
a.add_argument("--guide", type=float, default=7.0); a.add_argument("--seed", type=int, default=42); a.add_argument("--fine", type=int, default=256)
a.add_argument("--dev", default="mps" if torch.backends.mps.is_available() else "cpu"); a.add_argument("--half", type=int, default=1)
a = a.parse_args()
B = Path(__file__).resolve().parent.parent
R = os.environ.get("TRIPOSG", str(B / "code-TripoSG")); W = os.environ.get("TRIPOSG_WEIGHTS", str(B / "weights/TripoSG"))
sys.path.insert(0, R); torch.set_grad_enabled(False)
from PIL import Image
from transformers import Dinov2Model, BitImageProcessor
import diffusers.models.normalization as _n
if not hasattr(_n, 'LayerNorm'): _n.LayerNorm = torch.nn.LayerNorm  # dropped by new diffusers; it was this alias
from triposg.models.transformers import TripoSGDiTModel
from triposg.models.autoencoders import TripoSGVAEModel
from triposg.schedulers import RectifiedFlowScheduler
Path(a.out).parent.mkdir(parents=True, exist_ok=True)
dt = torch.float16 if a.half and a.dev != "cpu" else torch.float32
def free():
    gc.collect()
    if a.dev == "mps": torch.mps.empty_cache()
def pic(p):
    im = cv2.imread(p, -1); al = im[..., 3:].astype(np.float32) / 255
    ys, xs = np.where(al[..., 0] > .5); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb = (im[..., 2::-1] * al + 255 * (1 - al))[y0:y1, x0:x1]
    h, w = rgb.shape[:2]; n = int(max(h, w) * 1.2); s = np.full((n, n, 3), 255, np.float32)
    s[(n - h) // 2:(n - h) // 2 + h, (n - w) // 2:(n - w) // 2 + w] = rgb
    return Image.fromarray(s.astype(np.uint8))
t0 = time.time()
def say(*x):
    m = f" [{torch.mps.driver_allocated_memory()/2**30:.1f} GB]" if a.dev == "mps" else ""
    print(f"{time.time()-t0:6.0f}s", *x, m, flush=True)
enc = Dinov2Model.from_pretrained(W + "/image_encoder_dinov2", dtype=torch.float32).eval().to(a.dev)
fe = BitImageProcessor.from_pretrained(W + "/feature_extractor_dinov2")
emb = [enc(fe(pic(p), return_tensors="pt").pixel_values.to(a.dev)).last_hidden_state.to(dt) for p in a.pics]
say("seen", tuple(emb[0].shape), "finite", bool(torch.isfinite(emb[0]).all())); del enc; free()
dit = TripoSGDiTModel.from_pretrained(W + "/transformer", torch_dtype=dt, low_cpu_mem_usage=True).eval().to(a.dev); say("shape model loaded")
lat = []
for k, e in enumerate(emb):
    sch = RectifiedFlowScheduler.from_pretrained(W + "/scheduler"); sch.set_timesteps(a.steps, device=a.dev)
    x = torch.randn((1, a.tokens, dit.config.in_channels), generator=torch.Generator().manual_seed(a.seed)).to(a.dev, dt)
    ee = torch.cat([torch.zeros_like(e), e])
    for i, t in enumerate(sch.timesteps):
        u, c = dit(torch.cat([x, x]), t.expand(2), encoder_hidden_states=ee, return_dict=False)[0].chunk(2)
        x = sch.step(u + a.guide * (c - u), t, x, return_dict=False)[0]
        if i in (0, 1, a.steps - 1): say("picture", k + 1, "step", i + 1, "finite", bool(torch.isfinite(x).all()))
    lat.append(x.float().cpu())
del dit; free()
vae = TripoSGVAEModel.from_pretrained(W + "/vae", torch_dtype=torch.float32).eval().to(a.dev)
from skimage import measure
from scipy import ndimage
for k, (x, p) in enumerate(zip(lat, a.pics)):
    x = x.to(a.dev)
    def f(P):
        return torch.cat([vae.decode(x, sampled_points=q[None].to(a.dev)).sample.reshape(-1).cpu() for q in torch.from_numpy(P.astype(np.float32)).split(40000)]).numpy()
    b, n0 = 1.005, a.fine // 4
    ax = np.linspace(-b, b, n0 + 1); G = np.stack(np.meshgrid(ax, ax, ax, indexing="ij"), -1).reshape(-1, 3)
    C = f(G).reshape((n0 + 1,) * 3); say("rough", C.min(), C.max())
    F = ndimage.zoom(C, (a.fine + 1) / (n0 + 1), order=1)
    near = ndimage.binary_dilation((ndimage.maximum_filter(C, 3) > 0) & (ndimage.minimum_filter(C, 3) < 0))
    near = ndimage.zoom(near.astype(np.uint8), (a.fine + 1) / (n0 + 1), order=0) > 0
    ax = np.linspace(-b, b, a.fine + 1); I = np.argwhere(near); say("points", len(I))
    F[near] = f(ax[I])
    v, t, _, _ = measure.marching_cubes(F, 0.0); v = v / a.fine * 2 * b - b
    n = f"{a.out}_{Path(p).stem}.npz"; np.savez(n, v=v.astype(np.float32), f=t.astype(np.int32)); say("shape", n, len(v), v.min(0).round(2), v.max(0).round(2))
