/**
 * Finds the pack in a photo, so we can cut away the table/background.
 *
 * How it works (no internet or AI service needed – it all runs in the browser):
 *  1. Make a small copy of the photo (fast).
 *  2. Look at the edges of the photo to learn the background colour.
 *  3. Mark every pixel that looks clearly different from the background.
 *  4. Fill small gaps, keep the biggest marked blob = the pack.
 *  5. Return the rectangle around it (plus a little margin).
 * Works best with the pack on a plain table or sheet of paper.
 */
export type Box = { x: number; y: number; w: number; h: number }; // 0..1 of the image size

const SIZE = 320;

export function detectPack(source: CanvasImageSource, width: number, height: number): Box | null {
  const scale = Math.min(1, SIZE / Math.max(width, height));
  const w = Math.max(8, Math.round(width * scale));
  const h = Math.max(8, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.filter = "blur(1px)"; // ignore tiny texture in the table
  ctx.drawImage(source, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;

  // 2) Background colour = median of the pixels near the border.
  const ring = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x >= ring && x < w - ring && y >= ring && y < h - ring) continue;
      const i = (y * w + x) * 4;
      rs.push(px[i]);
      gs.push(px[i + 1]);
      bs.push(px[i + 2]);
    }
  }
  const median = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1];
  const br = median(rs), bg = median(gs), bb = median(bs);

  // 3) How different is each pixel from the background?
  const dist = new Float32Array(w * h);
  const hist = new Array(256).fill(0);
  const borderDist: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const i = k * 4;
      const d = Math.sqrt((px[i] - br) ** 2 + (px[i + 1] - bg) ** 2 + (px[i + 2] - bb) ** 2);
      dist[k] = d;
      hist[Math.min(255, Math.round(d * 0.577))]++; // 0..442 → 0..255
      if (x < ring || x >= w - ring || y < ring || y >= h - ring) borderDist.push(d);
    }
  }
  // Otsu's method picks the best split between "background" and "pack".
  const total = w * h;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, otsu = 0;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      otsu = t;
    }
  }
  // Never closer to the background than its own normal variation.
  const noise = borderDist.sort((p, q) => p - q)[Math.floor(borderDist.length * 0.9)] ?? 0;
  const threshold = Math.max(otsu / 0.577, noise + 12, 28);

  let mask = new Uint8Array(total);
  for (let k = 0; k < total; k++) mask[k] = dist[k] > threshold ? 1 : 0;

  // 4) Close small gaps (dilate, then erode) so the pack is one blob.
  const r = Math.max(2, Math.round(Math.min(w, h) * 0.015));
  const morph = (src: Uint8Array, grow: boolean) => {
    // separable square filter: rows then columns
    const tmp = new Uint8Array(total), out = new Uint8Array(total);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = grow ? 0 : 1;
        for (let d = -r; d <= r; d++) {
          const xx = x + d;
          const s = xx < 0 || xx >= w ? (grow ? 0 : 1) : src[y * w + xx];
          if (grow ? s : !s) { v = grow ? 1 : 0; break; }
        }
        tmp[y * w + x] = v;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = grow ? 0 : 1;
        for (let d = -r; d <= r; d++) {
          const yy = y + d;
          const s = yy < 0 || yy >= h ? (grow ? 0 : 1) : tmp[yy * w + x];
          if (grow ? s : !s) { v = grow ? 1 : 0; break; }
        }
        out[y * w + x] = v;
      }
    return out;
  };
  mask = morph(morph(mask, true), false);

  // Biggest connected blob.
  const label = new Int32Array(total);
  const stack: number[] = [];
  let bestArea = 0;
  let bestBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let id = 0;
  for (let k0 = 0; k0 < total; k0++) {
    if (!mask[k0] || label[k0]) continue;
    id++;
    let area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack.push(k0);
    label[k0] = id;
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % w, y = (k / w) | 0;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && mask[k - 1] && !label[k - 1]) { label[k - 1] = id; stack.push(k - 1); }
      if (x < w - 1 && mask[k + 1] && !label[k + 1]) { label[k + 1] = id; stack.push(k + 1); }
      if (y > 0 && mask[k - w] && !label[k - w]) { label[k - w] = id; stack.push(k - w); }
      if (y < h - 1 && mask[k + w] && !label[k + w]) { label[k + w] = id; stack.push(k + w); }
    }
    if (area > bestArea) {
      bestArea = area;
      bestBox = { x0, y0, x1, y1 };
    }
  }

  // 5) Sanity checks: too small or (almost) the whole photo = not found.
  const bw = bestBox.x1 - bestBox.x0 + 1, bh = bestBox.y1 - bestBox.y0 + 1;
  const boxArea = (bw * bh) / total;
  if (bestArea < total * 0.03 || boxArea > 0.96) return null;

  const pad = 0.02;
  const x = Math.max(0, bestBox.x0 / w - pad);
  const y = Math.max(0, bestBox.y0 / h - pad);
  return {
    x,
    y,
    w: Math.min(1, (bestBox.x1 + 1) / w + pad) - x,
    h: Math.min(1, (bestBox.y1 + 1) / h + pad) - y,
  };
}
