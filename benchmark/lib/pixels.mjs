// Checks made on pixels: a screenshot of the page, or the PDF turned into a picture.
import { decodePng } from "./png.mjs";

// The largest blank rectangle in a region of an image: "blank" is a cell whose pixels are all nearly one colour.
// Regions to ignore (figures, which may hold flat areas of their own) are passed as masks.
export function largestBlank(img, region, masks = [], cell = 4, tol = 10) {
  const x0 = Math.max(0, Math.floor(region.x)), y0 = Math.max(0, Math.floor(region.y));
  const cols = Math.floor(Math.min(img.width - x0, region.w) / cell), rows = Math.floor(Math.min(img.height - y0, region.h) / cell);
  if (cols < 2 || rows < 2) return { area: 0, w: 0, h: 0, x: 0, y: 0, blankShare: 0 };
  const blank = new Uint8Array(cols * rows);
  let nBlank = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const px = x0 + c * cell, py = y0 + r * cell;
    if (masks.some((m) => px + cell > m.x && px < m.x + m.w && py + cell > m.y && py < m.y + m.h)) continue;
    let lo = [255, 255, 255], hi = [0, 0, 0];
    for (let yy = py; yy < py + cell; yy++) for (let xx = px; xx < px + cell; xx++) { const i = (yy * img.width + xx) * 4; for (let k = 0; k < 3; k++) { const v = img.data[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } }
    if (hi[0] - lo[0] <= tol && hi[1] - lo[1] <= tol && hi[2] - lo[2] <= tol) { blank[r * cols + c] = 1; nBlank++; }
  }
  // Largest rectangle of ones, row by row with a stack.
  const height = new Int32Array(cols); let best = { area: 0, w: 0, h: 0, x: 0, y: 0 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) height[c] = blank[r * cols + c] ? height[c] + 1 : 0;
    const stack = [];
    for (let c = 0; c <= cols; c++) {
      const h = c < cols ? height[c] : 0; let start = c;
      while (stack.length && stack.at(-1)[1] >= h) { const [s, hh] = stack.pop(); const area = hh * (c - s); if (area > best.area) best = { area, w: c - s, h: hh, x: s, y: r - hh + 1 }; start = s; }
      stack.push([start, h]);
    }
  }
  return { area: best.area * cell * cell, w: best.w * cell, h: best.h * cell, x: x0 + best.x * cell, y: y0 + best.y * cell, blankShare: nBlank / (cols * rows) };
}

// The calibration mark of a chart (see tools/charts.mjs): the bounding box of pixels close to its colour.
export function findMark(buf, rgb = [255, 0, 170]) {
  const img = decodePng(buf);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4, d = Math.abs(img.data[i] - rgb[0]) + Math.abs(img.data[i + 1] - rgb[1]) + Math.abs(img.data[i + 2] - rgb[2]);
    if (d < 90) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (n < 9) return { found: false, width: img.width, height: img.height };
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { found: true, w, h, aspect: +(w / h).toFixed(3), fill: +(n / (w * h)).toFixed(2), x: x0, y: y0, width: img.width, height: img.height };
}

// How much two pictures of the same page differ: the share of cells whose mean brightness differs clearly.
export function gridDiff(a, b, nx = 48) {
  const ny = Math.max(8, Math.round((nx * a.height) / a.width));
  const mean = (img) => {
    const out = new Float32Array(nx * ny);
    for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
      const x0 = Math.floor((gx * img.width) / nx), x1 = Math.floor(((gx + 1) * img.width) / nx), y0 = Math.floor((gy * img.height) / ny), y1 = Math.floor(((gy + 1) * img.height) / ny);
      let s = 0, n = 0;
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * img.width + x) * 4; s += 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2]; n++; }
      out[gy * nx + gx] = n ? s / n : 0;
    }
    return out;
  };
  const ma = mean(a), mb = mean(b); let differ = 0, sum = 0;
  for (let i = 0; i < ma.length; i++) { const d = Math.abs(ma[i] - mb[i]); sum += d; if (d > 18) differ++; }
  return { differingCellsPct: +(100 * differ / ma.length).toFixed(2), meanAbsDiff: +(sum / ma.length).toFixed(2), cells: ma.length };
}
