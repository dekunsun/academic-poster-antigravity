#!/usr/bin/env node
// The paper's own tables as rows of cells, so a number can be cited with its column.
//
//   node tables.mjs <paper.pdf> --out tables [--json]       every captioned table ("Table N:", "Table N.", "TABLE N")
//   node tables.mjs <paper.pdf> --table 3 --out tables      one table
//
// Each table is found by its caption. A ruled table runs from its first horizontal rule to its last; an unruled
// one is the run of rows under or above the caption. The words inside are grouped into rows by height on the page
// and into columns by the gaps that stay empty down the table. Output: <out>/table-N.md (a pipe table, "-" for an
// empty cell) and <out>/tables.json (caption, page, box, rows, SHA-256, warnings). A table that cannot be told
// into columns with confidence, or whose rows two captions could both claim, is listed under not_extracted with
// the reason, and no file is written for it. A table written with a warning is marked: "checked": false and a
// "doubt" in tables.json, and "<!-- UNCHECKED: ... -->" as the first line of its file.
// Every caption line that was seen ends in one of the two lists: "captions" in tables.json counts, page by page,
// the lines seen, the tables written and the entries of not_extracted, and the three numbers add up. A second
// line for a number that already has its table is listed there too, with "repeat": true.
// Every cell is text from the PDF; nothing is guessed. Needs Poppler (pdftotext, pdftoppm).
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { ensureDir, parseArgs, finish, readPdfPages, sha256File, unlinked, isLink } from "./lib.mjs";

const USAGE = `usage:
  node tables.mjs <paper.pdf> --out <dir> [--json]
  node tables.mjs <paper.pdf> --table <number> --out <dir> [--json]`;
const args = parseArgs(process.argv.slice(2), ["out", "table"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const bad = (m) => { console.error(m); process.exit(2); };
const pdf = args.positional[0];
if (!pdf || !args.get("out")) bad(USAGE);
if (!existsSync(pdf)) bad(`no such file: ${pdf}`);
if (!/\.pdf$/i.test(pdf)) bad("tables.mjs reads a PDF. For LaTeX or Markdown sources, cite the table's own lines in the source file.");
const only = args.get("table") === undefined ? null : parseInt(args.get("table"), 10);
if (only !== null && !(only >= 1)) bad("--table takes a table number, e.g. --table 3");
for (const tool of ["pdftotext", "pdftoppm"]) {
  try { execFileSync(tool, ["-v"], { stdio: "ignore" }); }
  catch (e) { if (e.code === "ENOENT") bad(`${tool} not found. Reading a PDF needs Poppler: apt install poppler-utils (Linux), brew install poppler (macOS).`); }
}
const outDir = resolve(args.get("out"));
ensureDir(outDir, bad);

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const yc = (w) => (w.y0 + w.y1) / 2;
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
// A bare number: 0.81, -3, 1,234, 45%, 1e-3. Not "0.90±0.02", "8/4" or "(0.4)".
const bareNumber = (t) => /^[-+−–]?\d[\d.,]*(?:e[-+]?\d+)?%?$/i.test(t);
const hasDigit = (t) => /\d/.test(t);
// Words that read as a sentence, not as cells: many plain lower-case words and hardly a number.
const sentence = (tokens) => tokens.filter((t) => /^[a-z]{3,}[,.;:]?$/.test(t)).length >= 5 && tokens.filter(bareNumber).length <= 1;
// Text, as opposed to a value: it has letters and is not just a number with a unit sign.
const isText = (t) => /\p{L}{2,}/u.test(t) && !bareNumber(t);

/* ---------- Horizontal rules on a page, from a grey render: long, thin, dark runs ---------- */
const ruleCache = new Map(), inkCache = new Map();
// Is the page white inside this box (PDF points)? Anything darker than near-white counts: a word, a rule, a
// picture, a shaded band. A page that could not be drawn is not known to be empty.
function blank(page, x0, y0, x1, y1) {
  pageRules(page);
  const g = inkCache.get(page);
  if (!g) return false;
  const X0 = Math.max(0, Math.floor(x0 * g.k)), X1 = Math.min(g.w, Math.ceil(x1 * g.k)), Y0 = Math.max(0, Math.ceil(y0 * g.k)), Y1 = Math.min(g.h, Math.floor(y1 * g.k));
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) if (g.buf[g.off + y * g.w + x] < 235) return false;
  return true;
}
function pageRules(page) {
  if (ruleCache.has(page)) return ruleCache.get(page);
  const rules = [];
  ruleCache.set(page, rules);
  const dpi = 144, k = dpi / 72;
  const r = spawnSync("pdftoppm", ["-gray", "-r", String(dpi), "-f", String(page), "-l", String(page), pdf], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  const buf = r.stdout;
  if (r.status !== 0 || !buf || buf.length < 16) {
    console.error(`pdftoppm failed on page ${page} of ${basename(pdf)}: ${String(r.stderr || r.error?.message || `exit ${r.status ?? 1}`).trim().split("\n")[0]}`);
    process.exit(r.error?.code === "ENOENT" ? 2 : 1);
  }
  const head = buf.toString("latin1", 0, 64).match(/^P5\s+(?:#.*\s+)*(\d+)\s+(\d+)\s+(\d+)\s/);
  if (!head) return rules;
  const [w, h] = [+head[1], +head[2]], off = head[0].length, minRun = 60 * k;
  if (buf.length >= off + w * h) inkCache.set(page, { buf, off, w, h, k });
  let open = [];
  for (let y = 0; y < h; y++) {
    const next = [];
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const dark = x < w && buf[off + y * w + x] < 190;
      if (dark && start < 0) start = x;
      if (!dark && start >= 0) {
        if (x - start >= minRun) {
          const same = open.find((o) => Math.abs(o.px0 - start) <= 2 && Math.abs(o.px1 - x) <= 2);
          if (same) { same.py1 = y + 1; next.push(same); }
          else { const rule = { px0: start, px1: x, py0: y, py1: y + 1 }; rules.push(rule); next.push(rule); }
        }
        start = -1;
      }
    }
    open = next;
  }
  // A rule is thin; a filled bar, a shaded row or a dark picture is not.
  const thin = rules.filter((q) => (q.py1 - q.py0) / k <= 2.5).map((q) => ({ x0: q.px0 / k, x1: q.px1 / k, y0: q.py0 / k, y1: q.py1 / k }));
  rules.length = 0; rules.push(...thin.sort((a, b) => a.y0 - b.y0));
  return rules;
}

/* ---------- Words into rows, rows into columns ---------- */
// Raised and lowered marks are small words set off the line: an exponent, a footnote sign, an index. Each is
// joined to the word it follows, so it does not become a row of its own; an exponent of a number is written
// with "^" (10^-2), because "10-2" or "102" would be another number.
function attachMarks(words, medH) {
  const out = words.map((w) => ({ ...w }));
  const full = (w) => w.y1 - w.y0 > medH * 0.88;
  for (const s of [...out].sort((a, b) => a.x0 - b.x0)) {
    if (full(s) || s.gone) continue;
    const base = out.find((b) => b !== s && !b.gone && full(b) && s.x0 - b.x1 >= -0.5 && s.x0 - b.x1 <= medH * 0.35
      && yc(s) > b.y0 - medH * 0.3 && yc(s) < b.y1 + medH * 0.3 && Math.abs(yc(s) - yc(b)) > medH * 0.15);
    if (!base) continue;
    const raised = yc(s) < yc(base);
    base.t += (raised && /^[-+−–]?\d+$/.test(s.t) && /\d$/.test(base.t) ? "^" : "") + s.t;
    base.x1 = Math.max(base.x1, s.x1); s.gone = true;
  }
  return out.filter((w) => !w.gone);
}
function toRows(all, medH) {
  const words = attachMarks(all, medH);
  const sorted = [...words].sort((a, b) => yc(a) - yc(b));
  const rows = [];
  for (const w of sorted) {
    const last = rows.at(-1);
    if (last && yc(w) - last.lastY <= medH * 0.35) { last.words.push(w); last.lastY = yc(w); }
    else rows.push({ words: [w], lastY: yc(w) });
  }
  for (const r of rows) {
    r.words.sort((a, b) => a.x0 - b.x0);
    r.y = median(r.words.map(yc)); r.y0 = Math.min(...r.words.map((w) => w.y0)); r.y1 = Math.max(...r.words.map((w) => w.y1));
    r.x0 = r.words[0].x0; r.x1 = Math.max(...r.words.map((w) => w.x1));
  }
  return rows;
}
// A row's words joined into runs: a new run starts at a gap wider than a word space, or at any clear gap
// between two bare numbers (two numbers are never one cell).
function toSegments(row, space) {
  const segs = [];
  for (const w of row.words) {
    const s = segs.at(-1), prev = s?.words.at(-1);
    const gap = prev ? w.x0 - prev.x1 : 0;
    if (!s || gap >= space * 1.6 || (gap >= space * 0.8 && bareNumber(prev.t) && bareNumber(w.t))) segs.push({ words: [w], x0: w.x0, x1: w.x1 });
    else { s.words.push(w); s.x1 = Math.max(s.x1, w.x1); }
  }
  return segs;
}
const segText = (s) => s.words.map((w) => w.t).join(" ");

// rows: from toRows. headY: rows above it are the header (a ruled table), or null.
// Returns { cells, header, warnings } or { reason }.
function structure(rows, space, headY, ruled = true) {
  for (const r of rows) { r.segs = toSegments(r, space); r.header = headY != null && r.y < headY; }
  if (rows.length < 2) return { reason: "fewer than two rows of text were found" };
  // The gaps between columns are looked for in the body rows that hold several runs of words.
  const tableX0 = Math.min(...rows.map((r) => r.x0)), tableX1 = Math.max(...rows.map((r) => r.x1));
  let counted = rows.filter((r) => !r.header);
  if (counted.length < 2) counted = rows;
  let several = counted.filter((r) => r.segs.length >= 2);
  // A row that is one short run of words is a label in a thinly filled column, or a group heading.
  let single = counted.filter((r) => r.segs.length === 1 && r.x1 - r.x0 < (tableX1 - tableX0) * 0.4);
  if (several.length < 2) { several = counted; single = []; }
  // A stretch is open when at most a few rows have words over it. Inside an open stretch, a run of words that
  // covers it from side to side crosses a gap (a tight row, a heading); a run that lies in it is the content
  // of a thinly filled column. What the latter leave free is a gap between columns.
  const allow = Math.floor(several.length * 0.15);
  const xs = [...new Set([...several, ...single].flatMap((r) => r.segs.flatMap((s) => [s.x0, s.x1])))].sort((a, b) => a - b);
  const open = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1];
    if (several.filter((r) => r.segs.some((s) => s.x0 < b - 0.01 && s.x1 > a + 0.01)).length > allow) continue;
    const last = open.at(-1);
    if (last && Math.abs(last.b - a) < 0.01) last.b = b; else open.push({ a, b });
  }
  let corridors = [];
  for (const o of open) {
    const inside = [
      ...several.flatMap((r) => r.segs).filter((s) => s.x0 < o.b - 0.01 && s.x1 > o.a + 0.01 && !(s.x0 <= o.a + 0.01 && s.x1 >= o.b - 0.01)),
      ...single.flatMap((r) => r.segs).filter((s) => s.x0 >= o.a - 0.01 && s.x1 <= o.b + 0.01),
    ].sort((p, q) => p.x0 - q.x0);
    let at = o.a;
    for (const s of inside) { if (s.x0 - at >= 1) corridors.push({ a: at, b: s.x0 }); at = Math.max(at, s.x1); }
    if (o.b - at >= 1) corridors.push({ a: at, b: o.b });
  }
  corridors = corridors.filter((c) => c.a > xs[0] + 0.01 && c.b < xs.at(-1) - 0.01);
  // A column must hold a whole run of words in two rows at least; otherwise the gap beside it is not real.
  const colsOf = (cs) => cs.length ? [{ a: -Infinity, b: cs[0].a }, ...cs.map((c, i) => ({ a: c.b, b: i + 1 < cs.length ? cs[i + 1].a : Infinity }))] : [{ a: -Infinity, b: Infinity }];
  for (;;) {
    const cols = colsOf(corridors);
    const weak = cols.findIndex((c) => rows.filter((r) => r.segs.some((s) => s.x0 >= c.a - 0.5 && s.x1 <= c.b + 0.5)).length <= 1);
    if (weak < 0 || !corridors.length) break;
    // Drop the narrower of the gaps beside the weak column.
    const left = weak - 1, right = weak;
    const drop = left < 0 ? right : right >= corridors.length ? left : (corridors[left].b - corridors[left].a <= corridors[right].b - corridors[right].a ? left : right);
    corridors.splice(drop, 1);
  }
  const cols = colsOf(corridors);
  if (cols.length < 2) return { reason: "no gap between columns stays empty down the table" };
  if (cols.length > 30) return { reason: `${cols.length} columns found: this is not a plain table` };

  const warnings = [], spans = [], uncertain = [];
  const lastHeader = rows.filter((r) => r.header).at(-1);
  const upperHeader = (r) => r.header && r !== lastHeader;
  const grid = rows.map((r, ri) => {
    const cells = cols.map(() => []);
    const place = (words) => {
      const x0 = words[0].x0, x1 = Math.max(...words.map((w) => w.x1));
      const hit = cols.map((c, i) => [i, overlap(x0, x1, c.a, c.b)]).filter(([, o]) => o > 0.5);
      if (hit.length <= 1) {
        let i = hit.length ? hit[0][0] : -1;
        if (i < 0) { const mid = (x0 + x1) / 2; i = corridors.findIndex((c) => mid < (c.a + c.b) / 2); if (i < 0) i = cols.length - 1; }
        cells[i].push(...words); return;
      }
      // The run crosses a gap. If each gap it crosses meets one of the run's own word spaces, those spaces were
      // column gaps set tight, and the run is cut there. Otherwise it is one cell across columns (a spanning
      // header, a group heading). In a header of several rows only the last row names single columns; in the
      // rows above it a run is cut only where a word space holds the whole gap.
      const cuts = [];
      for (let c = hit[0][0]; c < hit.at(-1)[0]; c++) {
        const g = corridors[c];
        let j = -1, best = 0;
        for (let n = (cuts.at(-1) || 0) + 1; n < words.length; n++) {
          const a = words[n - 1].x1, b = words[n].x0;
          const o = upperHeader(r) ? (a <= g.a + 0.75 && b >= g.b - 0.75 ? b - a : 0) : overlap(a, b, g.a, g.b);
          if (b - a >= 0.5 && o > Math.max(0.25, best)) { best = o; j = n; }
        }
        if (j < 0) { cuts.length = 0; break; }
        cuts.push(j);
      }
      if (cuts.length) { [0, ...cuts].forEach((from, n) => place(words.slice(from, cuts[n] ?? words.length))); return; }
      cells[hit[0][0]].push(...words);
      if (r.header || r.segs.length === 1) spans.push(ri); else uncertain.push(ri);
    };
    for (const s of r.segs) place(s.words);
    return { y: r.y, header: r.header, cells: cells.map((ws) => ws.sort((a, b) => a.x0 - b.x0).map((w) => w.t).join(" ").replace(/\s+/g, " ").trim()) };
  });
  // A column that holds nothing but one sign (=, ±, ×) is the middle of values written in parts: "τ = 0.1",
  // "0.90 ± 0.02". The parts are read together, as they stand on the line.
  const signs = [];
  for (let j = cols.length - 2; j >= 1; j--) {
    const inBody = grid.filter((g) => !g.header).map((g) => g.cells[j]).filter(Boolean);
    if (inBody.length < 2 || !inBody.every((c) => c === inBody[0] && /^[=±×≈≤≥<>→]$/.test(c))) continue;
    signs.push(inBody[0]);
    for (const g of grid) g.cells.splice(j - 1, 3, [g.cells[j - 1], g.cells[j], g.cells[j + 1]].filter(Boolean).join(" "));
    j--;
  }
  const width = grid[0].cells.length;
  const filled = (row) => row.cells.filter(Boolean).length;
  if (headY == null) grid[0].header = true;
  else if (!grid.some((g) => g.header) || !grid.some((g) => !g.header)) { grid.forEach((g, i) => { g.header = i === 0; }); }

  // Two lines of text cannot stand closer than a line is high. Rows that do are parts of something stacked: a
  // fraction, a label centred beside two rows. Those the steps below do not join are counted (not in the header,
  // where a label centred beside two header lines is common and harmless).
  const medH = median(rows.flatMap((r) => r.words.map((w) => w.y1 - w.y0)));
  const stacked = [];
  for (let i = 1; i < grid.length; i++) if (grid[i].y - grid[i - 1].y < medH * 0.75) stacked.push([grid[i - 1], grid[i]]);

  /* ---- wrapped cells ---- */
  // The usual distance between rows, from neighbours that both hold several cells.
  const pitches = [];
  for (let i = 1; i < grid.length; i++) if (filled(grid[i]) >= 2 && filled(grid[i - 1]) >= 2) pitches.push(grid[i].y - grid[i - 1].y);
  const pitch = pitches.length ? median(pitches) : null;
  const tight = (d) => pitch !== null && d < pitch * 0.85;
  const lone = (g) => (filled(g) === 1 ? g.cells.findIndex(Boolean) : -1);
  const joined = [], loose = [];
  // A line with text in one column only, set closer to its neighbour than rows are: part of a cell that wraps
  // (a long label, or a cell of two lines beside values centred on the row). Without that closeness it may as
  // well be a group heading, so it stays a row and is named. A lone number is joined only when it stands
  // closer than a line is high.
  for (let i = 0; i < grid.length; i++) {
    const g = grid[i], j = lone(g);
    if (j < 0 || spans.includes(i)) continue;
    const up = grid[i - 1], down = grid[i + 1];
    const near = (d) => d < medH * 0.75 || (tight(d) && (j === 0 || !hasDigit(g.cells[j])));
    const toUp = up && up.header === g.header && up.cells[j] && near(g.y - up.y), toDown = down && down.header === g.header && lone(down) < 0 && near(down.y - g.y);
    // Between two possible neighbours, the nearer one.
    if (toUp && !(toDown && down.y - g.y < g.y - up.y)) { up.cells[j] += ` ${g.cells[j]}`; up.y = g.y; up.joined = true; grid.splice(i, 1); reindex(i); i--; continue; }
    if (toDown) { down.cells[j] = `${g.cells[j]}${down.cells[j] ? ` ${down.cells[j]}` : ""}`; down.joined = true; grid.splice(i, 1); reindex(i); i--; continue; }
    if (!g.header && j === 0 && isText(g.cells[0])) g.loose = true;
  }
  function reindex(removed) { for (const list of [spans, uncertain]) for (let n = 0; n < list.length; n++) if (list[n] > removed) list[n]--; }
  // A row with nothing in the first column and only text, under cells that hold text: the rest of those cells.
  for (let i = 1; i < grid.length; i++) {
    const g = grid[i], up = grid[i - 1];
    if (g.cells[0] || !filled(g) || up.header !== g.header || filled(g) >= filled(up) || spans.includes(i) || uncertain.includes(i)) continue;
    if (pitch !== null && g.y - up.y > pitch * 1.15) continue;
    if (!g.cells.every((c, j) => !c || isText(up.cells[j] || ""))) continue;
    // With a digit in it the line may be a row of its own: it stays one, and is named.
    if (g.cells.some(hasDigit)) { if (!g.header && g.cells.some((c) => c && isText(c))) g.loose = true; continue; }
    g.cells.forEach((c, j) => { if (c) up.cells[j] += ` ${c}`; });
    up.y = g.y; up.joined = true; grid.splice(i, 1); reindex(i); i--;
  }
  grid.forEach((g, i) => { if (g.joined) joined.push(i + 1); if (g.loose) loose.push(i + 1); });

  /* ---- can it be trusted? ---- */
  const body = grid.filter((g) => !g.header);
  if (grid.length < 2) return { reason: "fewer than two rows of text were found" };
  for (const [i, g] of grid.entries()) {
    if (g.header) continue;
    const two = g.cells.find((c) => c.includes(" ") && c.split(" ").every(bareNumber));
    if (two) return { reason: `row ${i + 1} has two numbers in one cell ("${two.slice(0, 40)}"): its columns could not be told apart` };
  }
  const share = grid.reduce((t, g) => t + filled(g), 0) / (grid.length * width);
  if (share < 0.3) return { reason: "the rows do not line up into columns (most cells would be empty)" };
  const left = stacked.filter(([a, b]) => grid.includes(a) && grid.includes(b) && !(a.header && b.header)).length;
  if (left >= 2) return { reason: `${left} pairs of rows stand closer than a line of text is high (formulas, fractions or stacked cells): its rows could not be told apart` };
  // Sentences inside: in a ruled table they are cells of text; without rules the region itself is in doubt.
  const prose = body.filter((g) => (ruled ? [g.cells.filter(Boolean).join(" ")] : g.cells).some((c) => { const t = c.split(" "); return t.length >= (ruled ? 12 : 8) && sentence(t); })).length;
  if (ruled ? prose >= 2 && prose > body.length * 0.5 && width <= 2 : prose >= 2) return { reason: "running text lies inside the table's region" };
  if (left) warnings.push("two rows stand closer than a line of text is high (a formula or a stacked cell): check them against the page");
  if (new Set(uncertain).size > Math.max(1, grid.length * 0.15)) return { reason: `${new Set(uncertain).size} rows have text across a column gap: its columns could not be told apart` };
  if (uncertain.length) warnings.push(`columns uncertain: row ${[...new Set(uncertain)].map((i) => i + 1).join(", ")} has text across a column gap; it was put in the first of those columns`);
  const uniq = [...new Set(spans)];
  const headSpans = uniq.filter((i) => grid[i]?.header), bodySpans = uniq.filter((i) => grid[i] && !grid[i].header);
  if (headSpans.length) warnings.push(`a header cell spans columns in row ${headSpans.map((i) => i + 1).join(", ")}: it is written in the first column it covers`);
  if (bodySpans.length) warnings.push(`row ${bodySpans.map((i) => i + 1).join(", ")} is one piece of text across columns (a group heading or a note): it is written in the first column it covers`);
  if (signs.length) warnings.push(`values written in parts were joined into one cell around "${[...new Set(signs)].join('", "')}"`);
  if (joined.length) warnings.push(`a cell may be wrapped: lines were joined into row ${joined.join(", ")}`);
  if (loose.length) warnings.push(`a cell may be wrapped: row ${loose.join(", ")} holds text in one or two columns only (a group heading, or the rest of the cells above or below)`);
  const bare = body.filter((g) => !g.cells[0] && filled(g) >= 2).length;
  if (bare >= 2 && body.some((g) => g.cells[0])) warnings.push(`the first column is empty in ${bare} rows: a label there may stand for several rows, and is written on the line it is set on`);
  return { cells: grid.map((g) => g.cells), header: grid.filter((g) => g.header).length, warnings };
}

/* ---------- Find the tables ---------- */
const pages = readPdfPages(pdf);
if (!pages.some((p) => p.words.length)) bad(`${basename(pdf)} has no text layer (a scan?): its tables cannot be read. Their numbers are Unverified unless a text source is given.`);
const lineH = pages.flatMap((p) => p.lines.filter((l) => l.words >= 6).map((l) => l.h));
const bodyH = median(lineH) || 10;
// The width of a word space, as a share of the text height, from the running text of this PDF. Justified lines
// stretch their spaces, so the natural space is near the low end of what is seen.
const ratios = [];
for (const p of pages) {
  const byLine = new Map();
  for (const w of p.words) { if (!byLine.has(w.line)) byLine.set(w.line, []); byLine.get(w.line).push(w); }
  for (const ws of byLine.values()) {
    if (ws.length < 6) continue;
    for (let i = 1; i < ws.length; i++) { const g = ws[i].x0 - ws[i - 1].x1, h = ws[i].y1 - ws[i].y0; if (g > 0 && h > 0 && g < h) ratios.push(g / h); }
  }
}
ratios.sort((a, b) => a - b);
const spaceRatio = Math.min(0.45, Math.max(0.18, ratios.length >= 30 ? ratios[Math.floor(ratios.length * 0.2)] : 0.28));

// In lines of body text: how far from its caption a table is looked for (see ruled()).
const NEAR = 3, FAR = 6;
const ROMAN = { I: 1, V: 5, X: 10, L: 50 };
const roman = (s) => [...s].reduce((t, ch, i, a) => t + (ROMAN[ch] < (ROMAN[a[i + 1]] || 0) ? -ROMAN[ch] : ROMAN[ch]), 0);
function captionNumber(text) {
  const m = text.match(/^(Table|TABLE|Tab\.|TAB\.)\s*(\d+)\s*([:.|–—-])?\s*(.*)$/);
  // "Table 2: ...", "Tab. 2: ...", "Table 2. ...", "TABLE 2 ...", "Table 2" alone, "Table 2 Results on ..."; not "Table 2 shows ...".
  if (m) return m[3] || (/^TAB/i.test(m[1]) && (m[1] === m[1].toUpperCase() || m[1].endsWith("."))) || !m[4] || /^[A-Z]/.test(m[4]) ? +m[2] : null;
  const r = text.match(/^(?:TABLE\s+([IVXL]+)\b|(?:Table|Tab\.)\s+([IVXL]+)\s*(?:[:.|–—-]|$))/);
  return r ? roman(r[1] || r[2]) : null;
}
const otherCaption = (l) => /^(?:(?:Figure|Fig\.?|Table|Tab\.?)\s*(?:[A-Z]?\d+[a-z]?|[A-Z]\.\d+|[IVXL]+)\s*(?:[:.|–—-]|$)|(?:Algorithm|Listing|Box|Scheme)\s*\d+\b)/i.test(l.text);

const found = []; // one entry per caption line that could head a table
for (const p of pages) {
  const body = p.lines.filter((l) => l.words >= 6 && Math.abs(l.h - bodyH) <= bodyH * 0.18);
  const left = body.length ? Math.min(...body.map((l) => l.x0)) : Math.min(...p.lines.map((l) => l.x0));
  const right = body.length ? Math.max(...body.map((l) => l.x1)) : Math.max(...p.lines.map((l) => l.x1));
  const mid = (left + right) / 2;
  const twoCol = body.length >= 8 && body.filter((l) => l.x1 < mid + 4 || l.x0 > mid - 4).length > body.length * 0.6 && body.some((l) => l.x1 < mid + 4) && body.some((l) => l.x0 > mid - 4);
  const byY = [...p.lines].sort((a, b) => a.y0 - b.y0);
  const caps = p.lines.filter((l) => captionNumber(l.text) !== null);
  for (const cap of caps) {
    const number = captionNumber(cap.text);
    const rules = pageRules(p.n);
    // The text column the caption stands in.
    const R = twoCol && cap.x1 <= mid + 6 ? [left - 3, mid] : twoCol && cap.x0 >= mid - 6 ? [mid, right + 3] : [Math.min(left, cap.x0) - 3, Math.max(right, cap.x1) + 3];
    const inR = (o) => (o.x0 + o.x1) / 2 > R[0] && (o.x0 + o.x1) / 2 < R[1];
    // The caption runs on while its lines follow closely, start where it starts or are centred under it, stand
    // alone on their height, and no rule comes between.
    const capLines = [cap];
    for (const n of byY) {
      const last = capLines.at(-1);
      if (n === cap || n.y0 <= last.y0 + 1 || !inR(n)) continue;
      if (n.y0 - last.y1 > last.h * 0.9) break;
      const cx = (Math.min(...capLines.map((l) => l.x0)) + Math.max(...capLines.map((l) => l.x1))) / 2;
      if (Math.abs(n.x0 - cap.x0) > 14 && Math.abs((n.x0 + n.x1) / 2 - cx) > 8) break;
      if (rules.some((q) => q.y0 >= last.y1 - 1 && q.y1 <= n.y0 + 1 && overlap(q.x0, q.x1, n.x0, n.x1) > 0)) break;
      if (p.lines.some((o) => o !== n && inR(o) && Math.abs(yc(o) - yc(n)) < n.h * 0.4)) break;
      if (captionNumber(n.text) !== null || otherCaption(n)) break;
      capLines.push(n);
    }
    const cx0 = Math.min(...capLines.map((l) => l.x0)), cx1 = Math.max(...capLines.map((l) => l.x1));
    const capTop = cap.y0, capBot = capLines.at(-1).y1;
    const barriers = p.lines.filter((l) => l !== cap && !capLines.includes(l) && (captionNumber(l.text) !== null || otherCaption(l)) && overlap(l.x0, l.x1, R[0], R[1]) > 0);
    const limitDown = Math.min(p.h, ...barriers.filter((l) => l.y0 >= capBot - 1).map((l) => l.y0));
    const limitUp = Math.max(0, ...barriers.filter((l) => l.y1 <= capTop + 1).map((l) => l.y1));
    // Ruled: the nearest rule that lies over or under the caption, and the rules of the same width after it.
    // A short caption at the margin can head a narrow table in the middle of the column, so the rule only has to
    // lie in the caption's text column; of two rules at one height, the one over the caption is taken.
    const fits = (q) => overlap(q.x0, q.x1, R[0], R[1]) >= 0.45 * (q.x1 - q.x0);
    const nearest = (list) => list.filter((q) => Math.abs(q.y0 - list[0].y0) < 2).sort((a, b) => overlap(b.x0, b.x1, cx0, cx1) - overlap(a.x0, a.x1, cx0, cx1))[0];
    const same = (a, b) => Math.abs(a.x0 - b.x0) < 1.5 && Math.abs(a.x1 - b.x1) < 1.5;
    const wordsIn = (x0, x1, y0, y1) => p.words.filter((w) => (w.x0 + w.x1) / 2 >= x0 && (w.x0 + w.x1) / 2 <= x1 && yc(w) >= y0 && yc(w) <= y1);
    const prose = (x0, x1, y0, y1) => p.lines.filter((l) => l.words >= 8 && l.y0 >= y0 && l.y1 <= y1 && l.x1 - l.x0 >= (x1 - x0) * 0.8 && overlap(l.x0, l.x1, x0, x1) > 0 && Math.abs(l.h - bodyH) <= bodyH * 0.18 && (l.text.match(/\b[a-z]{3,}\b/g) || []).length >= 6).length;
    const ruled = (dir) => {
      const list = dir > 0 ? rules.filter((q) => q.y0 >= capBot - 1 && q.y1 <= limitDown && fits(q)) : rules.filter((q) => q.y1 <= capTop + 1 && q.y0 >= limitUp && fits(q)).reverse();
      const first = list.length ? nearest(list) : null;
      if (!first) return null;
      // How far a caption may stand from its table. Up to NEAR lines of text, whatever lies between (a note, a
      // unit line). From there up to FAR lines only when the page is empty between the two: no word in the text
      // column, and no ink over the width of the caption and the rule. FAR is 6 lines, about 60 to 70 pt in 10 pt
      // type: half as much again as the 40 and 44 pt of the cases that showed the need, and still less than the
      // space a page leaves between two things that do not belong together when it has room to spare. It is a
      // choice, not a measurement. A table found this way is marked ("far") and is weaker than one found close by.
      const gap = Math.abs(dir > 0 ? first.y0 - capBot : capTop - first.y1);
      let far = false;
      if (gap > bodyH * NEAR) {
        const [y0, y1] = dir > 0 ? [capBot, first.y0] : [first.y1, capTop];
        if (gap > bodyH * FAR || wordsIn(R[0], R[1], y0, y1).length) return null;
        if (!blank(p.n, Math.max(R[0], Math.min(first.x0, cx0)), y0 + 1.5, Math.min(R[1], Math.max(first.x1, cx1)), y1 - 1.5)) return null;
        far = true;
      }
      const group = [first];
      for (const q of list.slice(1)) {
        if (!same(q, first)) continue;
        const a = dir > 0 ? group.at(-1) : q, b = dir > 0 ? q : group.at(-1);
        // The band between two rules belongs to the table when it holds words and is not a paragraph.
        if (b.y0 - a.y1 > 4 && (!wordsIn(first.x0 - 2, first.x1 + 2, a.y1, b.y0).length || prose(first.x0, first.x1, a.y1, b.y0) >= 2)) break;
        if (b.y0 - a.y1 > bodyH * 40) break;
        group.push(q);
      }
      if (group.length < 2) return null;
      const g = group.sort((a, b) => a.y0 - b.y0);
      if (g.at(-1).y0 - g[0].y1 < bodyH) return null;
      return { ruled: true, dir, far, rules: g, box: [first.x0, g[0].y0, first.x1, g.at(-1).y1], gap };
    };
    // Unruled: rows that follow the caption closely, until a wide empty band or a line of running text.
    const unruled = (dir) => {
      const band = dir > 0 ? wordsIn(R[0], R[1], capBot, limitDown) : wordsIn(R[0], R[1], limitUp, capTop);
      const mine = new Set(capLines);
      const capWords = (w) => [...mine].some((l) => yc(w) > l.y0 && yc(w) < l.y1 && w.x0 >= l.x0 - 1 && w.x1 <= l.x1 + 1);
      const ws = band.filter((w) => !capWords(w));
      if (ws.length < 4) return null;
      const rows = toRows(ws, median(ws.map((w) => w.y1 - w.y0)));
      if (dir < 0) rows.reverse();
      const kept = [];
      let edge = dir > 0 ? capBot : capTop;
      for (const r of rows) {
        const gap = dir > 0 ? r.y0 - edge : edge - r.y1;
        if (gap > bodyH * (kept.length ? 1.5 : 2.5)) break;
        const h = median(r.words.map((w) => w.y1 - w.y0));
        const segs = toSegments(r, spaceRatio * h);
        if (r.words.length >= 8 && r.x1 - r.x0 >= (R[1] - R[0]) * 0.7 && (segs.length === 1 || sentence(r.words.map((w) => w.t)))) break;
        kept.push(r);
        edge = dir > 0 ? r.y1 : r.y0;
      }
      if (kept.length < 2) return null;
      const all = kept.flatMap((r) => r.words);
      return { ruled: false, dir, words: all, box: [Math.min(...all.map((w) => w.x0)), Math.min(...all.map((w) => w.y0)), Math.max(...all.map((w) => w.x1)), Math.max(...all.map((w) => w.y1))], gap: Math.abs(dir > 0 ? Math.min(...all.map((w) => w.y0)) - capBot : capTop - Math.max(...all.map((w) => w.y1))) };
    };
    const build = (cand) => {
      if (!cand) return null;
      let words = cand.words, headY = null;
      if (cand.ruled) {
        const [x0, y0, x1, y1] = cand.box;
        words = wordsIn(x0 - 3, x1 + 3, y0, y1);
        if (!words.length) return { ...cand, reason: "no text inside its rules: the table may be a picture" };
        // Three rules or more: the rows above the second rule are the header, when they are few.
        if (cand.rules.length >= 3) {
          const y = cand.rules[1].y0, rowsAbove = toRows(words.filter((w) => yc(w) < y), median(words.map((w) => w.y1 - w.y0))).length;
          const rowsAll = toRows(words, median(words.map((w) => w.y1 - w.y0))).length;
          if (rowsAbove >= 1 && rowsAbove <= 4 && rowsAbove < rowsAll) headY = y;
        }
      }
      const h = median(words.map((w) => w.y1 - w.y0));
      if (words.filter((w) => w.t.length > 2 && w.y1 - w.y0 > (w.x1 - w.x0) * 2).length > words.length * 0.3) return { ...cand, reason: "its text is set sideways" };
      const s = structure(toRows(words, h), spaceRatio * h, headY, cand.ruled);
      return { ...cand, ...s };
    };
    found.push({ number, page: p.n, caption: capLines.map((l) => l.text).join(" ").replace(/\s+/g, " ").slice(0, 400), capBox: [cx0, capTop, cx1, capBot],
      ruledDown: ruled(1), ruledUp: ruled(-1), unruled, build,
      // For the question "could that table be this caption's?": the caption's text column, how far it could look
      // (up to the caption or figure caption before it, down to the one after it), and the running text between.
      col: R, reach: { up: limitUp, top: capTop, bot: capBot, down: limitDown }, proseIn: (y0, y1) => prose(R[0], R[1], y0, y1) });
  }
}

// Where this paper puts its tables: under or over their captions. Captions with rules close by on one side only
// decide. When they do not, the tables found far from their captions are counted too: a caption with a table on
// one side only, near or far, votes for that side. The first answer ("habit") is used wherever only tables close
// to their captions are involved, so those are chosen as before; the second ("lean") where a far one is.
const side = (c) => (c.dir > 0 ? "under" : "over");
const pt = (v) => Math.round(v);
const majority = (votes) => { const s = votes.reduce((a, b) => a + b, 0); return votes.length && Math.abs(s) > votes.length * 0.34 ? Math.sign(s) : 0; };
for (const f of found) {
  const nd = !!f.ruledDown && !f.ruledDown.far, nu = !!f.ruledUp && !f.ruledUp.far;
  f.vote = nd !== nu ? (nd ? 1 : -1) : 0;
  f.wideVote = !!f.ruledDown !== !!f.ruledUp ? (f.ruledDown ? 1 : -1) : 0;
}
const habitOf = (list) => majority(list.map((f) => f.vote).filter(Boolean));
const leanOf = (list) => habitOf(list) || majority(list.map((f) => f.wideVote).filter(Boolean));
const habit = habitOf(found), lean = leanOf(found);
for (const f of found) {
  const notes = [];
  f.cands = [f.ruledDown, f.ruledUp].filter(Boolean);
  // A table far from the caption is looked at only on the side where this paper sets its tables, when that is known.
  const all = f.cands.filter((c) => !c.far || !lean || c.dir === lean);
  const near = all.filter((c) => !c.far), far = all.filter((c) => c.far);
  let cand = null;
  if (near.length === 2) {
    cand = habit ? (habit > 0 ? f.ruledDown : f.ruledUp) : f.ruledDown.gap <= f.ruledUp.gap ? f.ruledDown : f.ruledUp;
    const other = cand === f.ruledDown ? f.ruledUp : f.ruledDown;
    if (!habit && other.gap < cand.gap * 1.5 + 2) notes.push("ruled tables stand both above and below this caption: check that the right one was taken");
  } else if (near.length === 1 && far.length === 1 && lean) {
    // One table close by on the side where this paper does not set its tables, another further off on the side
    // where it does: the paper's way decides, and the table is marked, because nearness says the opposite.
    cand = far[0];
    notes.push(`a ruled table stands ${pt(near[0].gap)} pt ${side(near[0])} this caption and another ${pt(far[0].gap)} pt ${side(far[0])} it; the farther one was taken, because the other tables of this paper stand ${side(far[0])} their captions: check that it is the right one`);
  } else if (near.length === 1) cand = near[0];
  if (cand) f.result = f.build(cand);
  else {
    const order = habit < 0 ? [-1, 1] : [1, -1];
    const tries = order.map((d) => f.build(f.unruled(d))).filter(Boolean);
    const rows = tries.find((t) => t.cells);
    if (rows) { f.result = rows; notes.push("no rules: its extent was taken from the spacing of the rows; check the first and last row"); }
    else if (far.length) {
      // Nothing close by: the ruled table across an empty stretch of the page.
      cand = far.length === 2 && far[1].gap < far[0].gap ? far[1] : far[0];
      f.result = f.build(cand);
      if (far.length === 2) notes.push(`ruled tables stand ${pt(far[0].gap)} pt ${side(far[0])} and ${pt(far[1].gap)} pt ${side(far[1])} this caption, both further off than a table usually is: check that the right one was taken`);
    } else f.result = tries[0] || { reason: "no rows of a table were found next to its caption (it may be a picture, on another page, or set beside text)" };
  }
  if (f.result.cells) f.result.warnings = [...notes, ...f.result.warnings];
  // A ruled table the caption could see and did not take: named if nothing is written for the caption.
  f.left = f.cands.filter((c) => c !== cand);
  delete f.build; delete f.unruled; delete f.ruledDown; delete f.ruledUp;
}
// One table per number: the caption that gave a table wins over a line of text that only starts with "Table N.",
// and a table close to its caption wins over one found across an empty stretch.
const rank = (f) => (f.result.cells ? (f.result.far ? 1 : 2) : 0);
const byNumber = new Map();
for (const f of found) {
  const have = byNumber.get(f.number);
  if (!have) { byNumber.set(f.number, f); continue; }
  const [keep, drop] = rank(f) > rank(have) ? [f, have] : [have, f];
  byNumber.set(f.number, keep);
  if (keep.result.cells && drop.result.cells) keep.result.warnings.push(`another caption "Table ${f.number}" is on page ${drop.page}: only the ${keep === have ? "first" : "one with its table close by"} was read`);
}
const winner = (f) => byNumber.get(f.number) === f;
// Two captions must not own the same region. Which of them the rows belong to cannot be told from positions, and
// a table under the wrong caption is worse than no table: neither is written. The region a caption tried and
// could not read counts as well, when it is the region another caption was given.
//
// A caption can also claim rows it was not given. Such a claim is weaker, and it is of two kinds:
//   far:  the caption was given the same rows across an empty stretch of the page (see FAR);
//   open: the caption found no table at all, the rows lie in its text column between it and the next caption
//         (or the one before it), and fewer than two lines of running text stand between it and them. The first
//         rule being too far away, a note or a picture in between: none of these says the rows are not its own.
// A weak claim counts like any other, unless the paper's other captions (the two in question left out) say that
// its tables stand on the owner's side of their captions: then the owner keeps its rows, as it would on a page
// where two tables follow one another. So a table is written without a mark only when no other caption could
// have it, or when the rest of the paper says whose it is.
const everyTable = [...byNumber.values()].sort((a, b) => a.number - b.number);
const sameRegion = (A, B) => overlap(A[0], A[2], B[0], B[2]) > 2 && overlap(A[1], A[3], B[1], B[3]) > 2;
const between = (u, T) => {
  if (overlap(T[0], T[2], u.col[0], u.col[1]) < 0.45 * (T[2] - T[0])) return false;
  const below = T[1] >= u.reach.bot - 2 && T[3] <= u.reach.down + 2, above = T[3] <= u.reach.top + 2 && T[1] >= u.reach.up - 2;
  if (!below && !above) return false;
  // Rows of its own that the caption tried on its other side say its table is there, readable or not.
  if (u.result.box && (u.result.dir > 0) !== below) return false;
  return u.proseIn(below ? u.reach.bot : T[3], below ? T[1] : u.reach.top) < 2;
};
const contested = new Map(), open = new Map();
for (const a of everyTable) for (const b of found) {
  if (a === b || a.page !== b.page || !a.result.box) continue;
  let claim = null;
  if (winner(b) && b.result.box && (a.result.cells || b.result.cells) && sameRegion(a.result.box, b.result.box)) claim = b.result.far ? "far" : "near";
  else if (a.result.cells && !b.result.cells && !b.result.ruled && !byNumber.get(b.number).result.cells && between(b, a.result.box)) claim = "open";
  if (!claim) continue;
  if (claim !== "near" && a.result.cells && leanOf(found.filter((f) => f !== a && f !== b)) === a.result.dir) continue;
  if (!contested.has(a)) contested.set(a, []);
  contested.get(a).push({ by: b, claim });
  if (claim === "open") { if (!open.has(b)) open.set(b, []); open.get(b).push(a.number); }
}
const names = (list) => [...new Set(list)].map((n) => `Table ${n}`).join(" and ");
const reasons = new Map();
for (const [f, rivals] of contested) {
  const parts = [];
  const same = rivals.filter((r) => r.claim !== "open"), kept = same.filter((r) => r.by.result.cells && !contested.has(r.by)), tied = same.filter((r) => !kept.includes(r));
  if (tied.length) parts.push(`its rows cannot be told from those of ${names(tied.map((r) => r.by.number))}: both captions lie next to the same region of page ${f.page}, so neither table was written`);
  if (kept.length) parts.push(`the rows ${pt(f.result.gap)} pt ${side(f.result)} its caption were written as ${names(kept.map((r) => r.by.number))}, whose caption stands close to them; no table of its own was found`);
  const unplaced = rivals.filter((r) => r.claim === "open").map((r) => r.by.number);
  if (unplaced.length) parts.push(`the caption of ${names(unplaced)} stands on the other side of its rows on page ${f.page} and found no table of its own: the rows could be that table's, so they were written under neither caption`);
  reasons.set(f, parts);
}
for (const [u, owners] of open) reasons.set(u, [...(reasons.get(u) || []), `the rows between its caption and that of ${names(owners)} on page ${u.page} could be this table's: they were written under neither caption`]);
for (const [f, parts] of reasons) {
  const reason = parts.join("; ");
  f.result = f.result.cells ? { ...f.result, cells: null, reason } : { ...f.result, reason: `${f.result.reason}; ${reason}` };
}
// A caption that ends with nothing is told of a ruled table it could see and did not take, so that the reader
// knows where else to look.
for (const f of found) {
  if (f.result.cells) continue;
  const seen = f.left.filter((c) => !f.result.box || !sameRegion(c.box, f.result.box)).map((c) => `a ruled table also stands ${pt(c.gap)} pt ${side(c)} its caption and was not taken`);
  if (seen.length) f.result = { ...f.result, reason: [f.result.reason, ...seen].join("; ") };
}
// A table kept across an empty stretch, with another caption that could see the same rows: written, and marked.
for (const f of everyTable) {
  if (!f.result.cells || !f.result.far) continue;
  const others = found.filter((g) => g !== f && g.page === f.page && g.cands.some((c) => sameRegion(c.box, f.result.box))).map((g) => g.number);
  if (others.length) f.result.warnings.unshift(`its rows were found ${pt(f.result.gap)} pt ${side(f.result)} its caption, and the caption of ${names(others)} stands next to the same rows: check that they are this table's`);
}

/* ---------- Write ---------- */
const escapeCell = (c) => (c === "" ? "-" : c.replace(/\|/g, "\\|"));
const chosen = everyTable.filter((f) => only === null || f.number === only);
const tables = [], notExtracted = [];
// A table file that is there and is not the one this script last wrote (someone corrected it, as an unchecked
// table asks for, or it came from elsewhere) is not lost: before it is replaced or removed, it is kept beside the
// new one as table-N.md.bak (.bak-2, ...). What this script wrote is known by the hash in tables.json.
const manifestPath = join(outDir, "tables.json");
const wroteBefore = new Map();
try { for (const t of JSON.parse(readFileSync(manifestPath, "utf8")).tables || []) if (t.file && t.sha256) wroteBefore.set(t.file, t.sha256); } catch {}
const kept = [];
const keepIfTheirs = (path, file, next) => {
  if (!existsSync(path) || isLink(path)) return;
  const now = readFileSync(path);
  if (createHash("sha256").update(now).digest("hex") === wroteBefore.get(file) || (next !== null && now.toString("utf8") === next)) return;
  let bak = `${path}.bak`;
  for (let k = 2; existsSync(bak) || isLink(bak); k++) {
    if (!isLink(bak) && readFileSync(bak).equals(now)) { kept.push({ file, as: basename(bak) }); return; } // already kept
    bak = `${path}.bak-${k}`;
  }
  copyFileSync(path, bak); kept.push({ file, as: basename(bak) });
};
for (const f of chosen) {
  const file = `table-${f.number}.md`, path = join(outDir, file), r = f.result;
  if (!r.cells) {
    keepIfTheirs(path, file, null);
    if (existsSync(path)) unlinkSync(path); // an older file for a table that can no longer be trusted
    notExtracted.push({ number: f.number, page: f.page, caption: f.caption, ...(r.box ? { bbox_pt: r.box.map((v) => +v.toFixed(1)) } : {}), reason: r.reason });
    continue;
  }
  const rows = r.cells.map((row) => row.map(escapeCell));
  const line = (row) => `| ${row.join(" | ")} |`;
  // A table written with any warning has not been checked by anyone: the file says so in its first line, and
  // the list carries "checked": false with the doubt, so it cannot pass for a table that was compared with the page.
  const doubt = r.warnings.length ? r.warnings.join("; ") : null;
  const md = [...(doubt ? [`<!-- UNCHECKED: compare every row with page ${f.page} before citing -->`] : []), f.caption, "", line(rows[0]), `|${rows[0].map(() => " --- ").join("|")}|`, ...rows.slice(1).map(line), ""].join("\n");
  keepIfTheirs(path, file, md);
  writeFileSync(unlinked(path), md);
  tables.push({ number: f.number, file, sha256: createHash("sha256").update(md).digest("hex"), caption: f.caption, page: f.page, bbox_pt: r.box.map((v) => +v.toFixed(1)),
    ruled: r.ruled, columns: rows[0].length, header_rows: r.header, ...(doubt ? { checked: false, doubt } : {}), rows, warnings: r.warnings });
}
// A caption line that is not the one its number was read from: a line of running text that starts with
// "Table N.", or a second caption. Nothing is written for it, and it is listed, so that no line that was taken
// for a caption goes missing.
for (const f of found.filter((f) => !winner(f) && (only === null || f.number === only))) {
  const first = byNumber.get(f.number);
  notExtracted.push({ number: f.number, page: f.page, caption: f.caption, repeat: true,
    reason: first.result.cells ? `a second line that starts with "Table ${f.number}": the table was read at the caption on page ${first.page} (table-${f.number}.md), and nothing was written for this line`
      : `a second line that starts with "Table ${f.number}": neither it nor the one on page ${first.page} gave a table${f.result.reason ? ` (here: ${f.result.reason})` : ""}` });
}
// The count: on every page, the caption lines seen are the tables written plus the entries not extracted.
const seen = found.filter((f) => only === null || f.number === only);
const captions = [...new Set(seen.map((f) => f.page))].sort((a, b) => a - b).map((page) => ({ page, seen: seen.filter((f) => f.page === page).length,
  written: tables.filter((t) => t.page === page).length, not_extracted: notExtracted.filter((t) => t.page === page).length }));
const adrift = captions.filter((c) => c.seen !== c.written + c.not_extracted);
const source = { file: basename(pdf), sha256: sha256File(pdf) };
let manifest = { version: 1, generator: "academic-poster tables.mjs", source, captions, tables, not_extracted: notExtracted };
// --table adds to the list already there, when it is from the same PDF.
if (only !== null && existsSync(manifestPath)) {
  try {
    const old = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (old.source?.sha256 === source.sha256) {
      const keep = (list) => (list || []).filter((t) => t.number !== only);
      manifest.tables = [...keep(old.tables), ...tables].sort((a, b) => a.number - b.number);
      manifest.not_extracted = [...keep(old.not_extracted), ...notExtracted].sort((a, b) => a.number - b.number);
      // The count is of a whole run: the one in the list is kept; without one, this run's own count stands.
      if (old.captions) manifest.captions = old.captions;
    }
  } catch {}
}
if (kept.length) manifest.kept = kept;
writeFileSync(unlinked(manifestPath), JSON.stringify(manifest, null, 2) + "\n");

const where = relative(process.cwd(), outDir) || ".";
if (only !== null && !chosen.length) {
  if (args.has("json")) console.log(JSON.stringify(manifest, null, 2));
  console.error(`no caption "Table ${only}" was found in ${basename(pdf)}`);
  await finish(1);
}
// Cannot happen while every caption line goes to one of the two lists; said aloud if it ever does.
for (const c of adrift) console.error(`page ${c.page}: ${c.seen} caption line(s) seen, but ${c.written} written and ${c.not_extracted} listed as not extracted: a caption went missing. Read the tables of this page on the page itself.`);
if (args.has("json")) console.log(JSON.stringify(manifest, null, 2));
else {
  for (const t of tables) {
    console.log(`${t.warnings.length ? "?" : "✓"} ${t.file} ← page ${t.page} · ${t.rows.length} rows × ${t.columns} columns · ${t.caption.slice(0, 70)}`);
    for (const w of t.warnings) console.log(`    ${w}`);
  }
  const refused = notExtracted.filter((t) => !t.repeat), repeats = notExtracted.filter((t) => t.repeat);
  for (const t of refused) console.log(`✗ Table ${t.number} (page ${t.page}) not extracted: ${t.reason}. Read it on the page; cite the PDF itself for its numbers.`);
  for (const t of repeats) console.log(`· page ${t.page}, "${t.caption.slice(0, 50)}": ${t.reason}.`);
  for (const k of kept) console.log(`! ${k.file} had been changed since this script wrote it, or was not written by it: that file is kept as ${k.as}. Compare it with the new ${k.file} and carry your corrections over.`);
  if (!chosen.length) console.log(`no table captions ("Table N:") found in ${basename(pdf)}`);
  else console.log(`${seen.length} caption line${seen.length === 1 ? "" : "s"} seen, ${tables.length} table${tables.length === 1 ? "" : "s"} written in ${where}/ (list: tables.json)${tables.some((t) => t.warnings.length) ? `, ${tables.filter((t) => t.warnings.length).length} of them unchecked (?: "checked": false, first line of the file says UNCHECKED)` : ""}${refused.length ? `, ${refused.length} not extracted` : ""}${repeats.length ? `, ${repeats.length} second line${repeats.length === 1 ? "" : "s"} for a number already counted` : ""}. Compare each with its page before citing it: the columns are read from positions, not from the PDF's structure.`);
}
await finish(adrift.length ? 1 : 0);
