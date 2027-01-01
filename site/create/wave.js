// A sound drawn as its wave.
export function drawWave(canvas, samples) {
  if (canvas.clientWidth) Object.assign(canvas, { width: canvas.clientWidth * 2, height: canvas.clientHeight * 2 });
  const draw = canvas.getContext("2d"), { width: w, height: h } = canvas, step = samples.length / w;
  draw.fillStyle = "#17383a"; draw.fillRect(0, 0, w, h); draw.fillStyle = "#62d4c8";
  for (let x = 0; x < w; x += 1) { let top = 0; for (let i = Math.floor(x * step); i < (x + 1) * step; i += 1) top = Math.max(top, Math.abs(samples[i] ?? 0)); const tall = Math.max(1, top * h * 0.9); draw.fillRect(x, (h - tall) / 2, 1, tall); }
}
