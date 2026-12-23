#!/usr/bin/env node
// The work's own figures, at print quality, each with where it came from and its SHA-256.
//
//   node figures.mjs <paper.pdf | latex-folder | workspace-folder | image...> --out fig [--dpi 600] [--json]
//   node figures.mjs <paper.pdf> --crop <page>:<x0>,<y0>,<x1>,<y1> [--name fig-3] --out fig
//   node figures.mjs <paper.pdf> --redo figure-3 --dpi 1200 --out fig     (same box, sharper; the record is kept)
//   node figures.mjs --check <poster.html> [--manifest fig/figures.json] [--json]
//
// PDF: each "Figure N" / "Fig. N" caption is found, and the region above it, back to the text before it, is drawn
// at --dpi. LaTeX: each \includegraphics is followed to its file (PDF figures also drawn as SVG and PNG). Workspace:
// figure files are collected. Every output is listed in <out>/figures.json. --check compares the poster's images
// with that list. Poppler (pdftotext, pdftocairo) is needed only for PDF input.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { parseArgs, finish } from "./lib.mjs";

const USAGE = `usage:
  node figures.mjs <paper.pdf | latex-folder | workspace-folder | image...> --out <dir> [--dpi 600] [--json]
  node figures.mjs <paper.pdf> --crop <page>:<x0>,<y0>,<x1>,<y1> [--name fig-3] --out <dir>
  node figures.mjs <paper.pdf> --redo <figure file or number> --dpi 1200 --out <dir>
  node figures.mjs --check <poster.html> [--manifest <dir>/figures.json] [--json]`;
const args = parseArgs(process.argv.slice(2), ["out", "dpi", "manifest", "crop", "name", "redo"]);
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
  await finish(state === "FAIL" ? 1 : state === "NOT_VERIFIED" ? 3 : 0);
}

/* ---------- Extraction ---------- */
const inputs = args.positional;
if (!inputs.length || !args.get("out")) bad(USAGE);
for (const i of inputs) if (!existsSync(i)) bad(`no such file or folder: ${i}`);
const outDir = resolve(args.get("out"));
mkdirSync(outDir, { recursive: true });
const dpi = Math.max(72, Math.min(1200, parseInt(args.get("dpi") || "600", 10) || 600));
const figures = [];
const used = new Set();
const uniqueName = (base, ext) => { let n = `${base}${ext}`, k = 2; while (used.has(n)) n = `${base}-${k++}${ext}`; used.add(n); return n; };
function record(file, kind, origin) {
  const abs = join(outDir, file);
  figures.push({ id: `F${figures.length + 1}`, file, sha256: sha256(abs), kind, pixels: imagePixels(abs), origin });
}

// Poppler's complaints about a PDF are kept, not thrown away: a crop drawn from a damaged page can come out blank.
const warnings = [];
function runPoppler(cmd, a, what) {
  const r = spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) { warnings.push(`${what}: ${cmd} failed: ${String(r.stderr || r.error?.message || "").trim().split("\n")[0]}`); return null; }
  // Font errors mean lettering can be missing from the picture, even though the command succeeded.
  const fontErrs = (r.stderr || "").split("\n").filter((l) => /error/i.test(l) && /font|language pack/i.test(l));
  if (fontErrs.length && !/trim probe/.test(what)) warnings.push(`${what}: ${fontErrs.length} font error(s) from Poppler (e.g. "${fontErrs[0].trim()}"): labels may be blank in this crop; open it, and install the missing fonts (poppler-data) or crop from another source`);
  return r.stdout;
}
function readPdfPages(pdf) {
  const xml = run("pdftotext", ["-bbox-layout", pdf, "-"]);
  const unescape = (t) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return [...xml.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)].map((pm, pi) => {
    // First every line as pdftotext gives it, with the wide gaps between its words.
    const blocks = [];
    for (const bm of pm[3].matchAll(/<block xMin="[\d.]+" yMin="[\d.]+" xMax="[\d.]+" yMax="[\d.]+">([\s\S]*?)<\/block>/g)) {
      const raw = [];
      for (const lm of bm[1].matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)) {
        const words = [...lm[5].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
          .map((w) => ({ x0: +w[1], y0: +w[2], x1: +w[3], y1: +w[4], t: unescape(w[5]) }));
        if (!words.length) continue;
        const lh = words.reduce((t, w) => t + (w.y1 - w.y0), 0) / words.length;
        const gaps = [];
        for (let i = 1; i < words.length; i++) {
          // The space after a section number ("4.4   Trade-offs") is wide, and is not a gap between columns.
          const sectionNumber = i === 1 && /^\d+(\.\d+)*\.?$/.test(words[0].t);
          if (!sectionNumber && words[i].x0 - words[i - 1].x1 > Math.max(7, lh * 0.85)) gaps.push({ i, a: words[i - 1].x1, b: words[i].x0 });
        }
        raw.push({ words, gaps, x0: words[0].x0, x1: words.at(-1).x1, y: (+lm[2] + +lm[4]) / 2 });
      }
      blocks.push(raw);
    }
    // pdftotext joins a caption set beside running text into one line with it. The gap between the two is a
    // gutter: it stands in the same place on the neighbouring lines, or a neighbouring line ends or starts at
    // its edge. A wide word space in a narrow justified column has no such company and is left alone.
    const all = blocks.flat();
    const gutter = (l, g) => all.some((o) => o !== l && Math.abs(o.y - l.y) < 45
      && (o.gaps.some((q) => Math.min(q.b, g.b) - Math.max(q.a, g.a) > 2) || Math.abs(o.x1 - g.a) < 4 || Math.abs(o.x0 - g.b) < 4));
    const lines = [];
    for (const raw of blocks) {
      const block = [];
      for (const l of raw) {
        const cuts = new Set(l.gaps.filter((g) => gutter(l, g)).map((g) => g.i));
        const parts = [[]];
        l.words.forEach((w, i) => { if (cuts.has(i)) parts.push([]); parts.at(-1).push(w); });
        for (const ws of parts) block.push({ x0: Math.min(...ws.map((w) => w.x0)), y0: Math.min(...ws.map((w) => w.y0)), x1: Math.max(...ws.map((w) => w.x1)), y1: Math.max(...ws.map((w) => w.y1)),
          text: ws.map((w) => w.t).join(" "), words: ws.length, h: ws.reduce((t, w) => t + (w.y1 - w.y0), 0) / ws.length });
      }
      block.forEach((l, i) => { l.block = block; l.index = i; });
      lines.push(...block);
    }
    return { n: pi + 1, w: +pm[1], h: +pm[2], lines };
  });
}

// The content box inside a crop: rows and columns that hold anything darker than near-white, plus a margin.
function trimBox(pdf, page, box) {
  const r = 72, [X0, Y0, X1, Y1] = box;
  const tmp = join(outDir, `.trim-${process.pid}`);
  const ok = runPoppler("pdftoppm", ["-gray", "-r", String(r), "-singlefile", "-f", String(page), "-l", String(page), "-x", String(Math.round(X0)), "-y", String(Math.round(Y0)), "-W", String(Math.max(1, Math.round(X1 - X0))), "-H", String(Math.max(1, Math.round(Y1 - Y0))), pdf, tmp], "trim probe");
  const file = `${tmp}.pgm`;
  if (ok === null || !existsSync(file)) return null;
  let buf; try { buf = readFileSync(file); } finally { try { unlinkSync(file); } catch {} }
  const head = buf.toString("latin1", 0, 64).match(/^P5\s+(?:#.*\s+)*(\d+)\s+(\d+)\s+(\d+)\s/);
  if (!head) return null;
  const [w, h] = [+head[1], +head[2]], off = head[0].length;
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (buf[off + y * w + x] < 235) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  if (maxX < 0) return null;
  const m = 4, nb = [X0 + Math.max(0, minX - m), Y0 + Math.max(0, minY - m), X0 + Math.min(w, maxX + 1 + m), Y0 + Math.min(h, maxY + 1 + m)];
  const saved = 1 - ((nb[2] - nb[0]) * (nb[3] - nb[1])) / ((X1 - X0) * (Y1 - Y0));
  return saved > 0.08 ? nb : null;
}

// Horizontal rules on a page, from a grey render: long thin dark runs. Used to find where a ruled table ends.
const ruleCache = new Map();
function pageRules(pdf, page) {
  const key = `${pdf}#${page}`;
  if (ruleCache.has(key)) return ruleCache.get(key);
  const r = 144, k = r / 72, tmp = join(outDir, `.rules-${process.pid}`), rules = [];
  ruleCache.set(key, rules);
  const ok = runPoppler("pdftoppm", ["-gray", "-r", String(r), "-singlefile", "-f", String(page), "-l", String(page), pdf, tmp], "trim probe");
  const file = `${tmp}.pgm`;
  if (ok === null || !existsSync(file)) return rules;
  let buf; try { buf = readFileSync(file); } finally { try { unlinkSync(file); } catch {} }
  const head = buf.toString("latin1", 0, 64).match(/^P5\s+(?:#.*\s+)*(\d+)\s+(\d+)\s+(\d+)\s/);
  if (!head) return rules;
  const [w, h] = [+head[1], +head[2]], off = head[0].length;
  for (let y = 0; y < h; y++) {
    let best = null, start = -1;
    for (let x = 0; x <= w; x++) {
      const dark = x < w && buf[off + y * w + x] < 190;
      if (dark && start < 0) start = x;
      if (!dark && start >= 0) { if (!best || x - start > best[1] - best[0]) best = [start, x]; start = -1; }
    }
    if (!best || best[1] - best[0] < 60 * k) continue;
    const last = rules.at(-1), rule = { y0: y / k, y1: (y + 1) / k, x0: best[0] / k, x1: best[1] / k };
    if (last && rule.y0 - last.y1 < 0.6 && Math.abs(last.x0 - rule.x0) < 2 && Math.abs(last.x1 - rule.x1) < 2) last.y1 = rule.y1; else rules.push(rule);
  }
  // A rule is thin; a filled bar or a dark picture is not.
  const thin = rules.filter((x) => x.y1 - x.y0 <= 2.5);
  rules.length = 0; rules.push(...thin);
  return rules;
}

function cropPage(pdf, page, box, name, origin) {
  const [X0, Y0, X1, Y1] = box, k = dpi / 72;
  const out = runPoppler("pdftocairo", ["-png", "-r", String(dpi), "-singlefile", "-f", String(page), "-l", String(page),
    "-x", String(Math.round(X0 * k)), "-y", String(Math.round(Y0 * k)), "-W", String(Math.round((X1 - X0) * k)), "-H", String(Math.round((Y1 - Y0) * k)), pdf, join(outDir, name)], `${name}.png (page ${page})`);
  if (out === null || !existsSync(join(outDir, `${name}.png`))) return false;
  // Trim white margins, found on a small grey render of the same box; redraw if they are worth removing.
  const fixed = origin.fixedBox; delete origin.fixedBox; if (origin.manual === undefined) delete origin.manual;
  const trimmed = origin.manual || fixed ? null : trimBox(pdf, page, box);
  if (trimmed) {
    box = trimmed;
    const [T0, T1, T2, T3] = box;
    runPoppler("pdftocairo", ["-png", "-r", String(dpi), "-singlefile", "-f", String(page), "-l", String(page),
      "-x", String(Math.round(T0 * k)), "-y", String(Math.round(T1 * k)), "-W", String(Math.round((T2 - T0) * k)), "-H", String(Math.round((T3 - T1) * k)), pdf, join(outDir, name)], `${name}.png (page ${page}, trimmed)`);
  }
  used.add(`${name}.png`);
  record(`${name}.png`, origin.manual ? "pdf-crop-manual" : "pdf-crop", { file: basename(pdf), page, bbox_pt: box.map((v) => +v.toFixed(1)), dpi, ...origin });
  return true;
}

function fromPdf(pdf) {
  needPoppler("pdftotext"); needPoppler("pdftocairo"); needPoppler("pdftoppm");
  const pages = readPdfPages(pdf);
  // Body text size from the pages before the references, so a long small-type appendix does not skew it.
  const refPage = pages.find((p) => p.n > 1 && p.lines.some((l) => /^\s*(references|bibliography)\s*$/i.test(l.text)))?.n || pages.length + 1;
  const mainPages = pages.filter((p) => p.n < refPage);
  const allH = (mainPages.length ? mainPages : pages).flatMap((p) => p.lines.filter((l) => l.words >= 6).map((l) => l.h)).sort((a, b) => a - b);
  const bodyH = allH[Math.floor(allH.length / 2)] || 10;
  // Running headers: the same words near the top of many pages. They are not text of the page, and a figure at
  // the top of a page starts under them (and under the rule that usually follows).
  const headKey = (l) => l.text.replace(/\d+/g, "#").toLowerCase().trim();
  const headCount = new Map();
  for (const p of pages) for (const k of new Set(p.lines.filter((l) => l.y1 < p.h * 0.12 && l.text.length >= 4).map(headKey))) headCount.set(k, (headCount.get(k) || 0) + 1);
  const isHeader = (p, l) => l.y1 < p.h * 0.12 && l.text.length >= 4 && (headCount.get(headKey(l)) || 0) >= Math.max(3, pages.length * 0.3);
  for (const p of pages) for (const l of p.lines) if (isHeader(p, l)) l.header = true;
  const isBody = (l) => !l.header && l.words >= 6 && Math.abs(l.h - bodyH) <= bodyH * 0.18;
  // The document's usual top margin, for figures that start at the top of a page: the highest running text on
  // the pages that open with text.
  const pageTops = pages.map((p) => Math.min(...p.lines.filter(isBody).map((l) => l.y0))).filter(Number.isFinite).sort((a, b) => a - b);
  const docTop = pageTops[Math.floor(pageTops.length * 0.1)] ?? 50;
  const candidates = new Map(); // figure number -> [{page, box, caption, textCover}]
  const mentioned = new Set();
  const captioned = new Map(); // figure number -> why its caption did not give a crop (cleared when one does)
  const captionOf = (l) => {
    const m = l.text.match(/^(?:Figure|Fig\.?)\s*(\d+)\s*([:.|])?\s*(.*)$/i);
    // "Figure 2 During training, ..." is a caption set without a colon; "Figure 2 shows ..." is a sentence.
    return m && (m[2] || /^[A-Z]/.test(m[3])) ? m[1] : null;
  };
  for (const p of pages) {
    for (const l of p.lines) for (const m of l.text.matchAll(/\b(?:Figure|Fig\.?)\s*(\d+)/gi)) if (p.n < refPage) mentioned.add(m[1]);
    const text = p.lines.filter(isBody);
    if (!text.length) continue;
    const left = Math.min(...text.map((l) => l.x0)), right = Math.max(...text.map((l) => l.x1));
    const mid = (left + right) / 2, width = right - left;
    const twoCol = text.filter((l) => l.x1 < mid + 4 || l.x0 > mid - 4).length > text.length * 0.6;
    const colW = twoCol ? width / 2 : width;
    const byY = [...p.lines].sort((a, b) => a.y0 - b.y0);
    const tableCaps = p.lines.filter((l) => /^(?:Table\s*\d+\s*[:.|]|Algorithm\s*\d+\b)/i.test(l.text));
    for (const cap of p.lines) {
      const num = captionOf(cap);
      if (!num) continue;
      // The caption runs on from its first line while the lines keep the same left edge and spacing. Text set
      // beside it (a wrapped figure) is passed over.
      const capLines = [cap];
      for (const n of byY) {
        const last = capLines.at(-1), cr = Math.max(...capLines.map((l) => l.x1));
        if (n === cap || n.y0 <= last.y0 + 1) continue;
        if (n.y0 - last.y1 > last.h * 0.9) break;
        if (n.x1 < cap.x0 - 4 || n.x0 > cr + 4) continue;
        if (Math.abs(n.x0 - cap.x0) > 14) break;
        capLines.push(n);
      }
      const cx0 = Math.min(...capLines.map((l) => l.x0)), cx1 = Math.max(...capLines.map((l) => l.x1)), cy1 = capLines.at(-1).y1;
      const wide = cx1 - cx0 > width * 0.55 || (twoCol && cx0 < mid - 20 && cx1 > mid + 20);
      // A short centred caption still belongs to a figure as wide as its column.
      let [x0, x1] = wide || !twoCol ? [left, right] : cx1 <= mid + 6 ? [left, mid] : [mid, right];
      // Text or another caption beside this caption: the figure shares the width with it, so it is as wide as its
      // own caption and no wider than the space up to its neighbour.
      if (!twoCol) {
        const beside = p.lines.filter((l) => !capLines.includes(l) && l.words >= 3 && l.y1 > cap.y0 + 1 && l.y0 < cy1 - 1);
        const onLeft = beside.filter((l) => l.x1 < cx0 - 4), onRight = beside.filter((l) => l.x0 > cx1 + 4);
        if (onLeft.length) x0 = (Math.max(...onLeft.map((l) => l.x1)) + cx0) / 2;
        if (onRight.length) x1 = (Math.min(...onRight.map((l) => l.x0)) + cx1) / 2;
      }
      const overlapX = (l) => Math.min(l.x1, x1) - Math.max(l.x0, x0);
      // Up from the caption to the nearest thing that is not part of the figure.
      // Running text: a sentence that is as wide as its column, or sits next to a line that is. A sentence inside
      // a figure (a callout, a text box) is short and stands alone. Sub-figure labels such as "(c) Auto-labeled
      // vs. human-labeled" belong to the figure.
      const sentence = (l) => isBody(l) && !/^\(?[a-h]\)|\s\([a-h]\)\s/.test(l.text) && (l.text.match(/\b[a-z]{3,}\b/g) || []).length >= 4;
      const fullLine = (l) => l.x1 - l.x0 >= colW * 0.7;
      const inParagraph = (l) => sentence(l) && (fullLine(l) || text.some((o) => o !== l && fullLine(o) && Math.abs(o.y0 - l.y0) < bodyH * 2.4 && Math.min(o.x1, l.x1) - Math.max(o.x0, l.x0) > 0));
      // The short last line of a paragraph: body size, straight under a line of running text, same left edge.
      const lastLine = (l) => Math.abs(l.h - bodyH) <= bodyH * 0.18 && text.some((o) => o !== l && inParagraph(o) && fullLine(o) && l.y0 >= o.y0 + 1 && l.y0 - o.y1 < bodyH * 0.9 && Math.abs(o.x0 - l.x0) < 3);
      const running = (l) => inParagraph(l) || lastLine(l);
      // A numbered equation: its number stands alone at the right margin.
      const equationNumber = (l) => /^\(\d+[a-z]?\)$/.test(l.text) && right - l.x1 < 6;
      // A heading starts where the running text starts; a large label inside a figure does not.
      const atMargin = (l) => text.some((o) => Math.abs(o.x0 - l.x0) < 2.5);
      // pdftotext often gives a heading's number ("4.4", "H") as a line of its own, to the left of the words.
      const afterNumber = (l) => p.lines.some((o) => o !== l && o.x1 < l.x0 && l.x0 - o.x1 < 40 && Math.abs((o.y0 + o.y1) - (l.y0 + l.y1)) < 6 && o.h >= bodyH * 0.92 && /^(?:\d+(\.\d+)*|[A-Z](\.\d+)*)\.?$/.test(o.text) && atMargin(o));
      const numbered = (l) => l.h >= bodyH * 0.92 && /^[A-Z][\p{L}-]{2,}/u.test(l.text) && afterNumber(l);
      const heading = (l) => (atMargin(l) && ((l.h >= bodyH * 1.15 && l.words >= 2) || /^\d+(\.\d+)*\s+[A-Z]/.test(l.text) || /^abstract\b/i.test(l.text)))
        || (p.n === 1 && l.h >= bodyH * 1.4 && l.words >= 3);
      const otherCaption = (l) => /^(?:(?:Figure|Fig\.?|Table)\s*\d+\s*[:.|]|Algorithm\s*\d+\b)/i.test(l.text);
      // A table above the figure ends where its rows stop following one another. Number rows alone are not a
      // sign of a table: the tick labels of a chart look the same.
      const tableEnd = Math.max(0, ...tableCaps.filter((t) => t.y1 <= cap.y0 && overlapX(t) > 0).map((t) => {
        // A ruled table: the rules under its caption that are exactly as wide as the first one. The last is its foot.
        const rules = pageRules(pdf, p.n).filter((r) => r.y0 > t.y0 && r.y1 < cap.y0);
        const sameWidth = rules.filter((r) => Math.abs(r.x0 - rules[0].x0) < 1.5 && Math.abs(r.x1 - rules[0].x1) < 1.5);
        if (sameWidth.length >= 2 && rules[0].y0 - t.y1 < bodyH * 8) return sameWidth.at(-1).y1;
        let end = t.y1, inCaption = true;
        for (const l of byY) {
          if (l.y0 < t.y1 - 1 || l.y1 >= cap.y0 || overlapX(l) <= 0) continue;
          if (l.y0 - end > bodyH * 1.6) break;
          if (inCaption && sentence(l)) { end = Math.max(end, l.y1); continue; }
          inCaption = false;
          if (running(l)) break;
          end = Math.max(end, l.y1);
        }
        return end;
      }));
      const stop = (l) => l.y1 <= cap.y0 - 1 && !capLines.includes(l) && overlapX(l) > 0
        && (l.header || running(l) || otherCaption(l) || equationNumber(l) || numbered(l) || /https?:|www\.|\S@\S+\.\w|github\.|project page/i.test(l.text)
          || (overlapX(l) > (x1 - x0) * 0.3 && heading(l)));
      const above = p.lines.filter(stop).sort((a, b) => b.y1 - a.y1)[0];
      const edge = Math.max(above ? above.y1 : 0, tableEnd);
      // "7.1" at the margin with a capitalised title beside it; not "0.5" on an axis.
      const isSectionNumber = (l) => /^[1-9]\d?(\.\d{1,2})+\.?$/.test(l.text) && l.h >= bodyH * 0.92 && atMargin(l)
        && p.lines.some((o) => o !== l && o.x0 > l.x1 && o.x0 - l.x1 < 40 && Math.abs((o.y0 + o.y1) - (l.y0 + l.y1)) < 6 && /^[A-Z][A-Za-z-]+/.test(o.text) && o.h >= bodyH * 0.92);
      const pageHead = Math.max(0, ...p.lines.filter((l) => l.header && l.y1 <= cap.y0).map((l) => l.y1));
      let y0 = edge ? edge + 2 : Math.max(pageHead ? pageHead + 8 : 0, docTop - 8);
      const y1 = cap.y0 - 2;
      // A section number still inside the region means a heading was missed: the figure starts under its row.
      const headRow = p.lines.filter((l) => l.y0 >= y0 && l.y1 <= y1 - 36 && l.x0 >= x0 - 2 && l.x1 <= x1 + 2 && isSectionNumber(l)).sort((a, b) => b.y1 - a.y1)[0];
      if (headRow) y0 = Math.max(...p.lines.filter((l) => Math.abs((l.y0 + l.y1) - (headRow.y0 + headRow.y1)) < 6).map((l) => l.y1)) + 2;
      if (y1 - y0 < 36) { if (!captioned.has(num)) captioned.set(num, `page ${p.n}: only ${Math.max(0, Math.round(y1 - y0))} pt of room between its caption and the ${above ? `text above ("${above.text.slice(0, 40)}")` : "top of the page"}; the figure may sit below or beside its caption`); continue; }
      // How much of the region is running text: a real figure has little; an in-text "Figure 2." has a lot.
      const area = (x1 - x0) * (y1 - y0);
      const covered = text.filter((l) => l.y0 >= y0 && l.y1 <= y1 && l.x0 >= x0 - 2 && l.x1 <= x1 + 2).reduce((t, l) => t + (l.x1 - l.x0) * (l.y1 - l.y0), 0);
      const pad = 3, X = Math.max(0, x0 - pad), X1 = Math.min(p.w, x1 + pad);
      const list = candidates.get(num) || [];
      // Signs that the box took in more than the figure: sentences of text, or a section number, inside it.
      const within = p.lines.filter((l) => l.y0 >= y0 && l.y1 <= y1 && l.x0 >= x0 - 2 && l.x1 <= x1 + 2);
      const sentences = within.filter((l) => isBody(l) && (l.text.match(/\b[a-z]{3,}\b/g) || []).length >= 4).length;
      const sectionNo = within.find(isSectionNumber);
      const doubt = sectionNo ? `a section number ("${sectionNo.text}") is inside the crop: a heading may have been taken in`
        : sentences >= 2 ? `${sentences} lines of sentence text are inside the crop: sub-captions, or text that is not part of the figure` : null;
      // The small lettering inside the figure, in points on the paper: the lower quartile of its text heights
      // (pdftotext's line boxes are about nine tenths of the font size).
      const hs = within.filter((l) => /[\p{L}\d]/u.test(l.text)).map((l) => l.h).sort((a, b) => a - b);
      const lettering = hs.length >= 3 ? +(hs[Math.floor(hs.length * 0.25)] / 0.89).toFixed(1) : null;
      list.push({ page: p.n, box: [X, y0, X1, y1], caption: capLines.map((l) => l.text).join(" ").slice(0, 300), textCover: covered / area, doubt, lettering });
      candidates.set(num, list);
    }
  }
  const got = new Set();
  for (const [num, list] of [...candidates].sort((a, b) => +a[0] - +b[0])) {
    const best = list.sort((a, b) => a.textCover - b.textCover)[0];
    if (best.textCover > 0.35) { captioned.set(num, `page ${best.page}: the region above its caption is mostly running text`); continue; } // an in-text mention, not a figure
    const name = uniqueName(`figure-${num}`, "");
    if (cropPage(pdf, best.page, best.box, name, { caption: best.caption, number: +num, ...(best.doubt ? { doubt: best.doubt } : {}), ...(best.lettering ? { lettering_pt: best.lettering } : {}) })) got.add(num);
  }
  // Every figure that has a caption somewhere in the PDF but gave no crop is named, with the reason, wherever it
  // is: in the appendix as much as in the main text.
  const HOW = "Crop it by hand: --crop <page>:<x0>,<y0>,<x1>,<y1> in PDF points";
  for (const [num, why] of [...captioned].filter(([n]) => !got.has(n)).sort((a, b) => +a[0] - +b[0])) warnings.push(`${basename(pdf)}: Figure ${num} not extracted (${why}). ${HOW}`);
  const lost = [...mentioned].filter((n) => !got.has(n) && !captioned.has(n)).sort((a, b) => a - b);
  if (lost.length) warnings.push(`${basename(pdf)}: Figure ${lost.join(", ")} mentioned in the text but no caption line found for it (its caption may be mixed with other lettering in the PDF's text, set as a picture, or on a page of its own). ${HOW}`);
  // What this does not look for, said once so nothing is silently left out.
  const lettered = new Map(), tables = new Map();
  for (const p of pages) for (const l of p.lines) {
    const f = l.text.match(/^(?:Figure|Fig\.?)\s*([A-Z]\d*|S\d+)\s*[:.|]/); if (f && !lettered.has(f[1])) lettered.set(f[1], p.n);
    const t = l.text.match(/^Table\s*(\d+)\s*[:.|]/i); if (t && !tables.has(t[1])) tables.set(t[1], p.n);
  }
  if (lettered.size) warnings.push(`${basename(pdf)}: figures with lettered numbers are not extracted: ${[...lettered].map(([k, n]) => `Figure ${k} (page ${n})`).join(", ")}. ${HOW}`);
  if (tables.size) warnings.push(`${basename(pdf)}: tables are not extracted: ${[...tables].slice(0, 12).map(([k, n]) => `Table ${k} (page ${n})`).join(", ")}${tables.size > 12 ? ", …" : ""}. Retype a table's numbers in the poster where you can; to show one as a picture, use --crop`);
}

// A hand-made crop, recorded with the same provenance as an automatic one.
function manualCrop(pdf, spec, name) {
  const m = String(spec).match(/^(\d+):([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/);
  if (!m) bad("--crop takes <page>:<x0>,<y0>,<x1>,<y1> in PDF points from the top-left, e.g. 4:72,90,540,380");
  const [page, ...box] = m.slice(1).map(Number);
  if (!(box[2] > box[0] && box[3] > box[1])) bad("--crop: x1 must exceed x0 and y1 must exceed y0");
  // The small lettering inside the box, read from the page's text as for an automatic crop.
  let lettering = null;
  try {
    const hs = (readPdfPages(pdf)[page - 1]?.lines || []).filter((l) => l.y0 >= box[1] && l.y1 <= box[3] && l.x0 >= box[0] - 2 && l.x1 <= box[2] + 2 && /[\p{L}\d]/u.test(l.text)).map((l) => l.h).sort((a, b) => a - b);
    if (hs.length >= 3) lettering = +(hs[Math.floor(hs.length * 0.25)] / 0.89).toFixed(1);
  } catch {}
  if (!cropPage(pdf, page, box, uniqueName(slug(name || `page-${page}-crop`), ""), { manual: true, ...(lettering ? { lettering_pt: lettering } : {}) })) bad(`could not crop page ${page}: ${warnings.at(-1) || "unknown error"}`);
}

function texFiles(dir) {
  const out = [];
  const walk = (d) => { for (const n of readdirSync(d)) { if (n.startsWith(".") || n === "node_modules") continue; const p = join(d, n); if (lstatSync(p).isSymbolicLink()) continue; statSync(p).isDirectory() ? walk(p) : /\.tex$/i.test(n) && out.push(p); } };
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
      if (lstatSync(p).isSymbolicLink()) continue; // links could lead outside the folder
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

if (args.get("redo")) {
  // The same crop again at another resolution: same file name, same box, same caption, number and id.
  if (inputs.length !== 1 || !/\.pdf$/i.test(inputs[0])) bad("--redo needs exactly one PDF");
  needPoppler("pdftocairo");
  let list = []; try { list = JSON.parse(readFileSync(join(outDir, "figures.json"), "utf8")).figures || []; } catch {}
  const want = String(args.get("redo"));
  const old = list.find((f) => f.origin?.bbox_pt && (f.file === want || f.file === `${want}.png` || String(f.origin.number) === want.replace(/^(figure|fig)[-. ]*/i, "")));
  if (!old) bad(`--redo: no PDF crop called "${want}" in ${relative(process.cwd(), join(outDir, "figures.json"))}. Crops listed: ${list.filter((f) => f.origin?.bbox_pt).map((f) => f.file).join(", ") || "none"}`);
  const { file: _f, page, bbox_pt, dpi: _d, ...rest } = old.origin;
  if (!cropPage(resolve(inputs[0]), page, bbox_pt, old.file.replace(/\.png$/i, ""), { ...rest, manual: old.kind === "pdf-crop-manual" ? true : undefined, fixedBox: true })) bad(`could not crop page ${page}: ${warnings.at(-1) || "unknown error"}`);
} else if (args.get("crop")) {
  if (inputs.length !== 1 || !/\.pdf$/i.test(inputs[0])) bad("--crop needs exactly one PDF");
  needPoppler("pdftocairo");
  manualCrop(resolve(inputs[0]), args.get("crop"), args.get("name"));
} else for (const input of inputs) {
  const abs = resolve(input);
  if (statSync(abs).isDirectory()) (texFiles(abs).length ? fromLatex : fromWorkspace)(abs);
  else if (/\.pdf$/i.test(abs)) fromPdf(abs);
  else if (IMAGE_EXT.has(extname(abs).toLowerCase())) { const name = uniqueName(slug(basename(abs, extname(abs))), extname(abs).toLowerCase()); copyFileSync(abs, join(outDir, name)); record(name, "file", { file: basename(abs) }); }
  else bad(`not a PDF, folder or image: ${input}`);
}

// Merge with an earlier figures.json in the same folder: a rerun or a hand crop never erases other records.
const manifestPath = join(outDir, "figures.json");
let earlier = null; try { earlier = JSON.parse(readFileSync(manifestPath, "utf8")); } catch {}
const fresh = new Set(figures.map((f) => f.file).filter(Boolean));
// A figure keeps its id and its place in the list when it is made again; new ones are numbered after the last.
const byFile = new Map(figures.filter((f) => f.file).map((f) => [f.file, f]));
const before = (earlier?.figures || []).filter((f) => f.file && existsSync(join(outDir, f.file)));
const known = new Set(before.map((f) => f.file));
let nextId = Math.max(0, ...before.map((f) => +String(f.id || "").replace(/\D/g, "") || 0)) + 1;
const allFigures = [...before.map((f) => (byFile.has(f.file) ? { ...byFile.get(f.file), id: f.id } : f)), ...figures.filter((f) => !f.file || !known.has(f.file)).map((f) => ({ ...f, id: `F${nextId++}` }))];
// Input paths are stored relative to the output folder, so a shared poster folder does not reveal where
// the author keeps their files.
const newInputs = inputs.map((i) => ({ path: relative(outDir, resolve(i)).split("\\").join("/"), sha256: statSync(i).isFile() ? sha256(i) : null }));
const manifest = { version: 1, created: new Date().toISOString(), inputs: [...(earlier?.inputs || []).filter((x) => !newInputs.some((n) => n.path === x.path)), ...newInputs], dpi: args.get("redo") || args.get("crop") ? earlier?.dpi ?? dpi : dpi, figures: allFigures, warnings };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
if (args.has("json")) console.log(JSON.stringify(manifest, null, 2));
else {
  for (const f of figures) {
    if (f.missing) { console.log(`✗ ${f.origin.file}:${f.origin.line} ${f.origin.include}: ${f.origin.note || "file not found"}`); continue; }
    const where = f.origin.page ? `page ${f.origin.page}` : f.origin.source || f.origin.file;
    console.log(`${f.origin.doubt ? "?" : "✓"} ${f.file} ← ${where}${f.pixels ? ` · ${f.pixels.join("×")} px` : ""}${f.origin.caption ? ` · ${f.origin.caption.slice(0, 80)}` : ""}`);
  }
  for (const f of figures) if (f.origin?.doubt) console.log(`? ${f.file}: ${f.origin.doubt}. Open it; if it is wrong, crop by hand with --crop`);
  for (const w of warnings) console.log(`! ${w}`);
  const blind = figures.filter((f) => f.origin?.page != null && !f.origin.lettering_pt && !f.missing).map((f) => f.file);
  if (blind.length) console.log(`  lettering not readable in ${blind.join(", ")} (a picture inside the PDF, or too little text): no check can size it, so judge the small text in ${blind.length > 1 ? "these" : "this"} by eye`);
  const made = figures.filter((f) => !f.missing).length, listed = allFigures.filter((f) => !f.missing).length;
  console.log(`${made} figure file${made === 1 ? "" : "s"} written${listed > made ? `, ${listed} listed in all` : ""} in ${relative(process.cwd(), outDir) || "."}/ (list: figures.json). Open each crop before using it: a crop is a guess at where a figure starts.`);
}
