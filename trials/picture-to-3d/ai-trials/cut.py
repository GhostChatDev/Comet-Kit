"""cut.py OUTDIR PIC [PIC ...]: BiRefNet cuts the figure out. Writes NAME.png (see-through) and NAME_pink.png to look at."""
import sys, time, os
from pathlib import Path
import numpy as np, torch
from PIL import Image, ImageOps
from torchvision import transforms as T
from transformers import AutoModelForImageSegmentation
W = Path(__file__).resolve().parent.parent / "weights/BiRefNet"
os.environ["HF_HUB_OFFLINE"] = "1"
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
dev = "mps" if torch.backends.mps.is_available() else "cpu"
t = time.time()
net = AutoModelForImageSegmentation.from_pretrained(str(W), trust_remote_code=True, dtype=torch.float32).eval().to(dev)
print(f"loaded on {dev} {time.time()-t:.1f}s", flush=True)
tf = T.Compose([T.Resize((1024, 1024)), T.ToTensor(), T.Normalize([.485, .456, .406], [.229, .224, .225])])
for p in sys.argv[2:]:
    t = time.time(); im = ImageOps.exif_transpose(Image.open(p)); 
    if im.mode == "RGBA": im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im)
    im = im.convert("RGB")
    with torch.no_grad(): m = net(tf(im)[None].to(dev))[-1].sigmoid().float().cpu()[0, 0]
    a = Image.fromarray((m.numpy() * 255).astype(np.uint8)).resize(im.size, Image.LANCZOS)
    r = im.copy(); r.putalpha(a); n = Path(p).stem; r.save(out / f"{n}.png")
    Image.alpha_composite(Image.new("RGBA", im.size, (255, 60, 160, 255)), r).convert("RGB").save(out / f"{n}_pink.png")
    A = np.asarray(a); print(f"{n} {im.size} {time.time()-t:.1f}s figure {(A>127).mean():.1%} soft edge {((A>12)&(A<243)).mean():.1%}", flush=True)
