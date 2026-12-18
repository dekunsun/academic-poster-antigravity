#!/usr/bin/env node
// The work's own figures, at print quality, each with where it came from and its SHA-256.
//
//   node figures.mjs <paper.pdf | latex-folder | workspace-folder | image...> --out fig [--dpi 300] [--json]
//   node figures.mjs --check <poster.html> [--manifest fig/figures.json] [--json]
//
// PDF: each "Figure N" / "Fig. N" caption is found, and the region above it, back to the text before it, is drawn
// at --dpi. LaTeX: each \includegraphics is followed to its file (PDF figures also drawn as SVG and PNG). Workspace:
// figure files are collected. Every output is listed in <out>/figures.json. --check compares the poster's images
// with that list. Poppler (pdftotext, pdftocairo) is needed only for PDF input.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { parseArgs } from "./lib.mjs";

const USAGE = `usage:
  node figures.mjs <paper.pdf | latex-folder | workspace-folder | image...> --out <dir> [--dpi 300] [--json]
  node figures.mjs --check <poster.html> [--manifest <dir>/figures.json] [--json]`;
const args = parseArgs(process.argv.slice(2), ["out", "dpi", "manifest"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const bad = (m) => { console.error(m); process.exit(2); };

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".svg", ".pdf", ".gif", ".webp"]);
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "figure";

function imagePixels(file) {
  try {
    const b = readFileSync(file);
    if (b.toString("ascii", 1, 4) === "PNG") return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) { i++; continue; }
        const mk = b[i + 1], len = b.readUInt16BE(i + 2);
        if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + len;
      }
    }
    if (/\.svg$/i.test(file)) {
      const t = b.toString("utf8", 0, 4000);
      const vb = t.match(/viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/);
      if (vb) return [Math.round(+vb[1]), Math.round(+vb[2])];
    }
  } catch {}
  return null;
}

function needPoppler(tool) {
  try { execFileSync(tool, ["-v"], { stdio: "ignore" }); }
  catch (e) {
    if (e.code === "ENOENT") bad(`${tool} not found. PDF input needs Poppler: apt install poppler-utils (Linux), brew install poppler (macOS), or use a LaTeX folder or figure files instead.`);
  }
}
const run = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });

/* ---------- --check ---------- */
if (args.has("check")) {
  const posterPath = args.positional[0];
  if (!posterPath || !existsSync(posterPath)) bad(USAGE);
  const html = readFileSync(posterPath, "utf8");
  const dir = dirname(resolve(posterPath));
  const manifestPath = resolve(args.get("manifest") || join(dir, "fig", "figures.json"));
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
  const byFile = new Map();
  if (manifest) for (const f of manifest.figures || []) byFile.set(resolve(dirname(manifestPath), f.file), f);
  const items = [];
  // Images inside figure elements; logos and QR codes are the person's own marks, not the work's figures.
  const body = html.slice(html.search(/<body\b/i));
  for (const m of body.matchAll(/<figure\b[^>]*class="[^"]*\bfig\b[^"]*"[^>]*>([\s\S]*?)<\/figure>/gi)) {
    for (const im of m[1].matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) {
      const src = im[1];
      if (/^(data:|https?:)/i.test(src)) { items.push({ src, state: "FAIL", detail: "embedded or remote image: save it as a file and list it" }); continue; }
      const abs = resolve(dir, decodeURIComponent(src));
      if (!existsSync(abs)) { items.push({ src, state: "FAIL", detail: "file missing" }); continue; }
      const rec = byFile.get(abs);
      if (!rec) { items.push({ src, state: "FAIL", detail: `not listed in ${relative(dir, manifestPath)}` }); continue; }
      const now = sha256(abs);
      items.push(now === rec.sha256 ? { src, state: "PASS", detail: `matches ${rec.origin?.file || "its source"}${rec.origin?.page ? ` p.${rec.origin.page}` : ""}` } : { src, state: "FAIL", detail: "SHA-256 differs from figures.json: the file changed after it was extracted" });
    }
  }
  const failed = items.filter((i) => i.state === "FAIL");
  const state = !items.length ? "PASS" : !manifest ? "NOT_VERIFIED" : failed.length ? "FAIL" : "PASS";
  const detail = !items.length ? "no figures on the poster" : !manifest ? `no ${relative(dir, manifestPath)}: run figures.mjs on the source first` : failed.length ? `${failed.length} of ${items.length} figures fail: ${failed.map((f) => `${f.src} (${f.detail})`).join("; ")}` : `all ${items.length} figures match figures.json`;
  const out = { check: "figure-provenance", state, detail, manifest: manifest ? manifestPath : null, items };
  if (args.has("json")) console.log(JSON.stringify(out, null, 2));
  else { console.log(`${state === "PASS" ? "✓" : state === "FAIL" ? "✗" : "?"} figure-provenance: ${detail}`); }
  process.exit(state === "FAIL" ? 1 : state === "NOT_VERIFIED" ? 3 : 0);
}

/* ---------- Extraction ---------- */
const inputs = args.positional;
if (!inputs.length || !args.get("out")) bad(USAGE);
for (const i of inputs) if (!existsSync(i)) bad(`no such file or folder: ${i}`);
const outDir = resolve(args.get("out"));
mkdirSync(outDir, { recursive: true });
const dpi = Math.max(72, Math.min(1200, parseInt(args.get("dpi") || "300", 10) || 300));
const figures = [];
const used = new Set();
const uniqueName = (base, ext) => { let n = `${base}${ext}`, k = 2; while (used.has(n)) n = `${base}-${k++}${ext}`; used.add(n); return n; };
function record(file, kind, origin) {
  const abs = join(outDir, file);
  figures.push({ id: `F${figures.length + 1}`, file, sha256: sha256(abs), kind, pixels: imagePixels(abs), origin });
}

function fromPdf(pdf) {
  needPoppler("pdftotext"); needPoppler("pdftocairo");
  const xml = run("pdftotext", ["-bbox-layout", pdf, "-"]);
  const pages = [...xml.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)].map((pm, pi) => {
    const lines = [];
    for (const bm of pm[3].matchAll(/<block xMin="[\d.]+" yMin="[\d.]+" xMax="[\d.]+" yMax="[\d.]+">([\s\S]*?)<\/block>/g)) {
      const block = [];
      for (const lm of bm[1].matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)) {
        const words = [...lm[5].matchAll(/<word xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">([^<]*)<\/word>/g)];
        const text = words.map((w) => w[3]).join(" ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
        block.push({ x0: +lm[1], y0: +lm[2], x1: +lm[3], y1: +lm[4], text, words: words.length, h: words.length ? words.reduce((t, w) => t + (+w[2] - +w[1]), 0) / words.length : 0 });
      }
      block.forEach((l, i) => { l.block = block; l.index = i; });
      lines.push(...block);
    }
    return { n: pi + 1, w: +pm[1], h: +pm[2], lines };
  });
  const allH = pages.flatMap((p) => p.lines.filter((l) => l.words >= 6).map((l) => l.h)).sort((a, b) => a - b);
  const bodyH = allH[Math.floor(allH.length / 2)] || 10;
  const seen = new Set();
  for (const p of pages) {
    const text = p.lines.filter((l) => l.words >= 6 && Math.abs(l.h - bodyH) <= bodyH * 0.18);
    if (!text.length) continue;
    const left = Math.min(...text.map((l) => l.x0)), right = Math.max(...text.map((l) => l.x1));
    const top = Math.min(...p.lines.map((l) => l.y0));
    const mid = (left + right) / 2, width = right - left;
    const twoCol = text.filter((l) => l.x1 < mid + 4 || l.x0 > mid - 4).length > text.length * 0.6;
    for (const cap of p.lines) {
      const m = cap.text.match(/^(?:Figure|Fig\.?)\s*(\d+)\s*[:.|]/i);
      if (!m || seen.has(m[1])) continue;
      // The caption runs on from its first line while the lines keep the same left edge.
      const capLines = [cap];
      for (const n of cap.block.slice(cap.index + 1)) { if (Math.abs(n.x0 - cap.x0) > 14) break; capLines.push(n); }
      const cx0 = Math.min(...capLines.map((l) => l.x0)), cx1 = Math.max(...capLines.map((l) => l.x1));
      const wide = cx1 - cx0 > width * 0.55 || (twoCol && cx0 < mid - 20 && cx1 > mid + 20);
      const [x0, x1] = wide ? [left, right] : twoCol ? (cx1 <= mid + 6 ? [left, mid] : [mid, right]) : [cx0, cx1];
      // Up from the caption to the nearest line of running text that spans most of the figure's column.
      const above = text.filter((l) => l.y1 <= cap.y0 - 1 && Math.min(l.x1, x1) - Math.max(l.x0, x0) > (x1 - x0) * 0.6 && !capLines.includes(l))
        .sort((a, b) => b.y1 - a.y1)[0];
      const y0 = above ? above.y1 + 2 : top, y1 = cap.y0 - 2;
      if (y1 - y0 < 36) continue;
      seen.add(m[1]);
      const pad = 3, X = Math.max(0, x0 - pad), W = Math.min(p.w, x1 + pad) - X, k = dpi / 72;
      const name = uniqueName(`figure-${m[1]}`, "");
      run("pdftocairo", ["-png", "-r", String(dpi), "-singlefile", "-f", String(p.n), "-l", String(p.n),
        "-x", String(Math.round(X * k)), "-y", String(Math.round(y0 * k)), "-W", String(Math.round(W * k)), "-H", String(Math.round((y1 - y0) * k)), pdf, join(outDir, name)]);
      used.add(`${name}.png`);
      record(`${name}.png`, "pdf-crop", { file: basename(pdf), page: p.n, bbox_pt: [X, y0, X + W, y1].map((v) => +v.toFixed(1)), dpi, caption: capLines.map((l) => l.text).join(" ").slice(0, 300) });
    }
  }
}

function texFiles(dir) {
  const out = [];
  const walk = (d) => { for (const n of readdirSync(d)) { if (n.startsWith(".") || n === "node_modules") continue; const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.tex$/i.test(n) && out.push(p); } };
  walk(dir); return out;
}

function fromLatex(dir) {
  const files = texFiles(dir);
  const graphicsPaths = [];
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\\graphicspath\{((?:\{[^}]*\})+)\}/g)) graphicsPaths.push(...[...m[1].matchAll(/\{([^}]*)\}/g)].map((x) => x[1]));
  const done = new Map();
  for (const f of files) {
    const src = readFileSync(f, "utf8").replace(/(^|[^\\])%.*$/gm, "$1");
    const envs = [...src.matchAll(/\\begin\{(figure\*?|wrapfigure|subfigure|SCfigure)\}([\s\S]*?)\\end\{\1\}/g)].map((m) => ({ from: m.index, to: m.index + m[0].length, body: m[2] }));
    for (const m of src.matchAll(/\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/g)) {
      const ref = m[1].trim();
      const env = envs.find((e) => m.index >= e.from && m.index < e.to);
      let file = null;
      for (const base of [dirname(f), dir, ...graphicsPaths.map((g) => resolve(dir, g)), ...graphicsPaths.map((g) => resolve(dirname(f), g))]) {
        for (const ext of ["", ".pdf", ".png", ".jpg", ".jpeg", ".eps", ".svg"]) { const p = resolve(base, ref + ext); if (existsSync(p) && statSync(p).isFile()) { file = p; break; } }
        if (file) break;
      }
      const line = src.slice(0, m.index).split("\n").length;
      const origin = { file: relative(dir, f), line, include: ref };
      if (env) {
        origin.label = env.body.match(/\\label\{([^}]+)\}/)?.[1];
        const cap = env.body.match(/\\caption(?:\[[^\]]*\])?\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/)?.[1];
        if (cap) origin.caption = cap.replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, "").replace(/[{}~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
      }
      if (!file) { figures.push({ id: `F${figures.length + 1}`, file: null, missing: true, origin }); continue; }
      if (done.has(file)) continue;
      done.set(file, true);
      origin.source = relative(dir, file);
      const ext = extname(file).toLowerCase(), base = slug(basename(file, ext));
      if (ext === ".pdf") {
        needPoppler("pdftocairo");
        const svg = uniqueName(base, ".svg"), png = uniqueName(base, ".png");
        run("pdftocairo", ["-svg", "-f", "1", "-l", "1", file, join(outDir, svg)]);
        run("pdftocairo", ["-png", "-r", String(dpi), "-singlefile", "-f", "1", "-l", "1", file, join(outDir, png.replace(/\.png$/, ""))]);
        record(svg, "latex-vector", origin);
        record(png, "latex-vector-raster", { ...origin, dpi });
      } else if ([".png", ".jpg", ".jpeg", ".svg"].includes(ext)) {
        const name = uniqueName(base, ext);
        copyFileSync(file, join(outDir, name));
        record(name, "latex-file", origin);
      } else {
        figures.push({ id: `F${figures.length + 1}`, file: null, missing: true, origin: { ...origin, note: `${ext} is not converted; export it as PDF or SVG` } });
      }
    }
  }
}

function fromWorkspace(dir) {
  const walk = (d) => {
    for (const n of readdirSync(d).sort()) {
      if (n.startsWith(".") || ["node_modules", "__pycache__", "venv", ".venv", "dist", "build"].includes(n)) continue;
      const p = join(d, n);
      if (resolve(p) === outDir) continue;
      if (statSync(p).isDirectory()) { walk(p); continue; }
      const ext = extname(n).toLowerCase();
      if (!IMAGE_EXT.has(ext) || statSync(p).size < 2048) continue;
      const name = uniqueName(slug(relative(dir, p).replace(/\.[^.]+$/, "")), ext);
      copyFileSync(p, join(outDir, name));
      record(name, "workspace-file", { file: relative(dir, p) });
    }
  };
  walk(dir);
}

for (const input of inputs) {
  const abs = resolve(input);
  if (statSync(abs).isDirectory()) (texFiles(abs).length ? fromLatex : fromWorkspace)(abs);
  else if (/\.pdf$/i.test(abs)) fromPdf(abs);
  else if (IMAGE_EXT.has(extname(abs).toLowerCase())) { const name = uniqueName(slug(basename(abs, extname(abs))), extname(abs).toLowerCase()); copyFileSync(abs, join(outDir, name)); record(name, "file", { file: basename(abs) }); }
  else bad(`not a PDF, folder or image: ${input}`);
}

const manifest = { version: 1, created: new Date().toISOString(), inputs: inputs.map((i) => ({ path: resolve(i), sha256: statSync(i).isFile() ? sha256(i) : null })), dpi, figures };
writeFileSync(join(outDir, "figures.json"), JSON.stringify(manifest, null, 2));
if (args.has("json")) console.log(JSON.stringify(manifest, null, 2));
else {
  for (const f of figures) {
    if (f.missing) { console.log(`✗ ${f.origin.file}:${f.origin.line} ${f.origin.include}: ${f.origin.note || "file not found"}`); continue; }
    const where = f.origin.page ? `page ${f.origin.page}` : f.origin.source || f.origin.file;
    console.log(`✓ ${f.file} ← ${where}${f.pixels ? ` · ${f.pixels.join("×")} px` : ""}${f.origin.caption ? ` · ${f.origin.caption.slice(0, 80)}` : ""}`);
  }
  console.log(`${figures.filter((f) => !f.missing).length} figure files in ${relative(process.cwd(), outDir) || "."}/ (list: figures.json). Open each crop before using it: a crop is a guess at where a figure starts.`);
}
