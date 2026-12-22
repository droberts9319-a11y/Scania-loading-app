function otsu(hist: number[]): number {
  const total = hist.reduce((a, b) => a + b, 0);
  if (!total) return 128;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i]!;
  let sumB = 0;
  let wB = 0;
  let max = 0;
  let level = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]!;
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i]!;
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between >= max) {
      max = between;
      level = i;
    }
  }
  return level;
}

export function paintReading(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  target: HTMLCanvasElement,
): { ok: boolean; ink: number } {
  if (sw < 8 || sh < 8) return { ok: false, ink: 0 };
  const scale = 3;
  let w = Math.round(sw * scale);
  let h = Math.round(sh * scale);
  const cap = 520;
  if (w > cap) {
    h = Math.round((h * cap) / w);
    w = cap;
  }
  if (h > cap) {
    w = Math.round((w * cap) / h);
    h = cap;
  }
  const pad = 18;
  target.width = w + pad * 2;
  target.height = h + pad * 2;
  const ctx = target.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { ok: false, ink: 0 };
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(source, sx, sy, sw, sh, pad, pad, w, h);
  const image = ctx.getImageData(pad, pad, w, h);
  const data = image.data;
  const scores = new Float32Array(w * h);
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const r = data[o] ?? 0;
    const g = data[o + 1] ?? 0;
    const b = data[o + 2] ?? 0;
    const score = g - Math.max(r, b);
    scores[i] = score;
    sum += score;
    if (score < min) min = score;
    if (score > max) max = score;
  }
  if (max - min < 12) return { ok: false, ink: 0 };
  const hist = new Array<number>(256).fill(0);
  const norm = new Uint8Array(w * h);
  const span = max - min || 1;
  for (let i = 0; i < scores.length; i++) {
    const n = Math.max(0, Math.min(255, Math.round((((scores[i] ?? 0) - min) / span) * 255)));
    norm[i] = n;
    hist[n] = (hist[n] ?? 0) + 1;
  }
  const level = otsu(hist);
  let high = 0;
  for (let i = 0; i < norm.length; i++) if ((norm[i] ?? 0) >= level) high += 1;
  const highFrac = high / norm.length;
  const inkIsHigh = highFrac <= 0.5;
  let ink = 0;
  const out = ctx.createImageData(w, h);
  for (let i = 0; i < norm.length; i++) {
    const on = inkIsHigh ? (norm[i] ?? 0) >= level : (norm[i] ?? 0) < level;
    if (on) ink += 1;
    const o = i * 4;
    const color = on ? 0 : 255;
    out.data[o] = color;
    out.data[o + 1] = color;
    out.data[o + 2] = color;
    out.data[o + 3] = 255;
  }
  const inkFrac = ink / norm.length;
  if (inkFrac < 0.015 || inkFrac > 0.5) return { ok: false, ink: inkFrac };
  ctx.putImageData(out, pad, pad);
  return { ok: true, ink: inkFrac };
}

export function containRect(elW: number, elH: number, mediaW: number, mediaH: number) {
  if (!elW || !elH || !mediaW || !mediaH) return { x: 0, y: 0, w: elW, h: elH };
  const scale = Math.min(elW / mediaW, elH / mediaH);
  const w = mediaW * scale;
  const h = mediaH * scale;
  return { x: (elW - w) / 2, y: (elH - h) / 2, w, h };
}

export function parseDisplayTonnes(raw: string): { value: number | null; insertedDecimal: boolean } {
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return { value: null, insertedDecimal: false };
  let text = cleaned;
  let insertedDecimal = false;
  const parts = text.split(".");
  if (parts.length > 2) return { value: null, insertedDecimal: false };
  if (parts.length === 1 && text.length >= 2) {
    text = `${text.slice(0, -1)}.${text.slice(-1)}`;
    insertedDecimal = true;
  }
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > 80) return { value: null, insertedDecimal };
  return { value: Math.round(n * 10) / 10, insertedDecimal };
}
