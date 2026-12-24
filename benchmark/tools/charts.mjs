// Simple synthetic charts as SVG text. Every chart carries a small square calibration mark in one colour used
// nowhere else (MARK): the benchmark finds it in a screenshot of the rendered poster and measures its width and
// height, which shows whether the browser drew the figure at its own aspect ratio and whether it was cropped.
// `fs` is the size of the chart's lettering in viewBox units, recorded so its printed size can be worked out.
export const MARK = "#ff00aa";
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const COLOURS = ["#1f4e79", "#c0504d", "#4f8f4f", "#8064a2", "#c98a1b", "#3c8d99"];

function frame(w, h, inner) {
  const m = Math.max(14, Math.round(Math.min(w, h) * 0.05));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif">\n<rect width="${w}" height="${h}" fill="#ffffff"/>\n${inner}\n<rect x="${w - m - 6}" y="6" width="${m}" height="${m}" fill="${MARK}"/>\n</svg>\n`;
}
const axes = (x0, y0, x1, y1, n, fs, ymax, unit) => {
  let s = `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="#222" stroke-width="2"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="#222" stroke-width="2"/>`;
  for (let i = 0; i <= n; i++) { const y = y1 - ((y1 - y0) * i) / n; s += `<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="#d5d9df" stroke-width="1"/><text x="${x0 - 8}" y="${(y + fs * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="end" fill="#222">${+((ymax * i) / n).toPrecision(3)}</text>`; }
  if (unit) s += `<text x="${x0}" y="${y0 - fs * 0.8}" font-size="${fs}" fill="#222">${esc(unit)}</text>`;
  return s;
};

export function barChart({ w = 800, h = 600, fs = 26, title, labels, values, unit = "", ymax }) {
  const top = Math.max(...values), max = ymax || top * 1.15, x0 = fs * 3.4, x1 = w - 20, y0 = fs * 3.4, y1 = h - fs * 2.2;
  let s = `<text x="${x0}" y="${fs * 1.4}" font-size="${(fs * 1.15).toFixed(1)}" font-weight="700" fill="#111">${esc(title)}</text>` + axes(x0, y0, x1, y1, 4, fs, max, unit);
  const step = (x1 - x0) / labels.length, bw = step * 0.62;
  labels.forEach((l, i) => {
    const bh = ((y1 - y0) * values[i]) / max, x = x0 + step * i + (step - bw) / 2;
    s += `<rect x="${x.toFixed(1)}" y="${(y1 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${COLOURS[i % COLOURS.length]}"/>`;
    s += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y1 - bh - fs * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="#111">${esc(values[i])}</text>`;
    s += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y1 + fs * 1.25).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="#222">${esc(l)}</text>`;
  });
  return { svg: frame(w, h, s), w, h, fs };
}

export function lineChart({ w = 800, h = 600, fs = 26, title, xs, series, unit = "", ymax }) {
  const max = ymax || Math.max(...series.flatMap((q) => q.values)) * 1.15, x0 = fs * 3.4, x1 = w - fs * 2.4, y0 = fs * 3.4, y1 = h - fs * 2.2;
  let s = `<text x="${x0}" y="${fs * 1.4}" font-size="${(fs * 1.15).toFixed(1)}" font-weight="700" fill="#111">${esc(title)}</text>` + axes(x0, y0, x1, y1, 4, fs, max, unit);
  const px = (i) => x0 + ((x1 - x0) * i) / (xs.length - 1), py = (v) => y1 - ((y1 - y0) * v) / max;
  const every = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((x1 - x0) / (fs * 4)))));
  xs.forEach((x, i) => { if (i % every === 0) s += `<text x="${px(i).toFixed(1)}" y="${(y1 + fs * 1.25).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="#222">${esc(x)}</text>`; });
  series.forEach((q, k) => {
    s += `<polyline fill="none" stroke="${COLOURS[k]}" stroke-width="4" points="${q.values.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ")}"/>`;
    q.values.forEach((v, i) => { s += `<circle cx="${px(i).toFixed(1)}" cy="${py(v).toFixed(1)}" r="5" fill="${COLOURS[k]}"/>`; });
    s += `<text x="${x1 - 8}" y="${(py(q.values.at(-1)) - fs * 0.5).toFixed(1)}" font-size="${fs}" text-anchor="end" fill="${COLOURS[k]}">${esc(q.name)}</text>`;
  });
  return { svg: frame(w, h, s), w, h, fs };
}

export function scatterChart({ w = 700, h = 700, fs = 26, title, points, xlabel = "", unit = "" }) {
  const mx = Math.max(...points.map((p) => p[0])) * 1.1, my = Math.max(...points.map((p) => p[1])) * 1.1, x0 = fs * 3.4, x1 = w - 20, y0 = fs * 3.4, y1 = h - fs * 2.6;
  let s = `<text x="${x0}" y="${fs * 1.4}" font-size="${(fs * 1.15).toFixed(1)}" font-weight="700" fill="#111">${esc(title)}</text>` + axes(x0, y0, x1, y1, 4, fs, my, unit);
  for (const [x, y] of points) s += `<circle cx="${(x0 + ((x1 - x0) * x) / mx).toFixed(1)}" cy="${(y1 - ((y1 - y0) * y) / my).toFixed(1)}" r="7" fill="#1f4e79" fill-opacity="0.75"/>`;
  s += `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y0}" stroke="#c0504d" stroke-width="2" stroke-dasharray="8 6"/><text x="${(x0 + x1) / 2}" y="${h - fs * 0.5}" font-size="${fs}" text-anchor="middle" fill="#222">${esc(xlabel)}</text>`;
  return { svg: frame(w, h, s), w, h, fs };
}

export function heatChart({ w = 700, h = 600, fs = 24, title, rows, cols, cells }) {
  const x0 = fs * 6, y0 = fs * 3.6, cw = (w - x0 - 20) / cols.length, chh = (h - y0 - fs * 0.8) / rows.length, top = Math.max(...cells.flat());
  let s = `<text x="${fs}" y="${fs * 1.4}" font-size="${(fs * 1.15).toFixed(1)}" font-weight="700" fill="#111">${esc(title)}</text>`;
  cols.forEach((c, j) => { s += `<text x="${(x0 + cw * (j + 0.5)).toFixed(1)}" y="${y0 - fs * 0.5}" font-size="${fs}" text-anchor="middle" fill="#222">${esc(c)}</text>`; });
  rows.forEach((r, i) => {
    s += `<text x="${x0 - 8}" y="${(y0 + chh * (i + 0.5) + fs * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="end" fill="#222">${esc(r)}</text>`;
    cols.forEach((_, j) => {
      const v = cells[i][j], t = v / top, shade = Math.round(235 - 170 * t);
      s += `<rect x="${(x0 + cw * j).toFixed(1)}" y="${(y0 + chh * i).toFixed(1)}" width="${cw.toFixed(1)}" height="${chh.toFixed(1)}" fill="rgb(${shade},${Math.round(shade + (255 - shade) * 0.25)},${Math.round(200 + 40 * (1 - t))})" stroke="#fff" stroke-width="2"/>`;
      s += `<text x="${(x0 + cw * (j + 0.5)).toFixed(1)}" y="${(y0 + chh * (i + 0.5) + fs * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="${t > 0.55 ? "#fff" : "#111"}">${esc(v)}</text>`;
    });
  });
  return { svg: frame(w, h, s), w, h, fs };
}

// A deterministic series, so a chart can be made from a seed with no stored data.
export function series(seed, n, base, spread) {
  let x = seed >>> 0; const out = [];
  for (let i = 0; i < n; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; out.push(+(base + (spread * (x / 4294967296 - 0.5)) + (spread * i) / (2 * n)).toFixed(1)); }
  return out;
}
