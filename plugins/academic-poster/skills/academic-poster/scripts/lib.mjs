// Shared helpers for the academic-poster scripts. No network access, no dependencies beyond Node.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { homedir, platform } from "node:os";

export const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const SKILL_DIR = resolve(SCRIPT_DIR, "..");
export const TEMPLATE = join(SKILL_DIR, "assets", "poster.html");

/* ---------- Arguments ---------- */
// End the run only after everything printed has been written. process.exit() right after a large report can
// cut it short when the reader is a pipe.
export function finish(code) {
  return new Promise(() => { process.exitCode = code; process.stdout.write("", () => process.stderr.write("", () => process.exit(code))); });
}

export function parseArgs(argv, valued = []) {
  const flags = new Set(), values = {}, positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, inline] = a.slice(2).split(/=(.*)/s);
      if (valued.includes(k)) values[k] = inline ?? argv[++i];
      else flags.add(k);
    } else positional.push(a);
  }
  return { flags, values, positional, has: (k) => flags.has(k), get: (k) => values[k] };
}

/* ---------- Boards ---------- */
const PRESET_BOARDS = {
  "A0-portrait": [841, 1189], "A0-landscape": [1189, 841],
  "A1-portrait": [594, 841], "A1-landscape": [841, 594],
  "A2-portrait": [420, 594], "A2-landscape": [594, 420],
};
const UNIT_MM = { mm: 1, cm: 10, in: 25.4 };

export function parseBoard(name) {
  const raw = String(name ?? "").trim();
  if (PRESET_BOARDS[raw]) return { name: raw, mm: PRESET_BOARDS[raw].slice(), unit: "mm" };
  const m = raw.replace(/\s+/g, "").replace(/[×X]/g, "x").match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(mm|cm|in)$/i);
  if (!m) return null;
  const unit = m[3].toLowerCase(), f = UNIT_MM[unit];
  const w = +m[1] * f, h = +m[2] * f;
  if (!(w >= 100 && h >= 100 && w <= 5000 && h <= 5000)) return null;
  return { name: raw, mm: [w, h], unit };
}
export const boardNames = () => Object.keys(PRESET_BOARDS);

export function boardFromHtml(html) {
  const m = html.match(/<body\b[^>]*\bdata-board="([^"]+)"/i);
  return m ? m[1] : null;
}

// A length such as 3mm, 0.5cm or 0.125in, in mm.
export function parseLength(s) {
  const m = String(s ?? "").trim().match(/^(\d+(?:\.\d+)?)\s*(mm|cm|in)?$/i);
  return m ? +m[1] * UNIT_MM[(m[2] || "mm").toLowerCase()] : NaN;
}

/* ---------- PDF ---------- */
// Page boxes of a PDF in points, read from its MediaBox entries (enough for the PDFs Chromium writes).
export function pdfPages(path) {
  const buf = readFileSync(path).toString("latin1");
  const boxes = [...buf.matchAll(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/g)]
    .map((m) => [+m[3] - +m[1], +m[4] - +m[2]]);
  const count = (buf.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  return { count: count || boxes.length, sizePt: boxes[0] || null };
}
// Text that is on the page and not in the PDF. `blocks` are the page's blocks of text (paragraphs, list items,
// captions, headings, cells), each in pieces cut at ‖ where a raised or lowered character, a formula or a ruby
// gloss stood (the PDF's text has those between the pieces, or elsewhere). A piece is cut into overlapping runs of
// 12 letters and digits (a shorter piece is one run); a block is lost when fewer than half its runs are in the
// PDF's text. Whole blocks go missing when the print layout differs from the screen's (a caption pushed out of
// its panel); a ligature or a reordered character costs a run or two, not half.
// Right-to-left text (Hebrew, Arabic) is compared word by word, each word forwards or backwards: a PDF holds it in
// the order it was drawn. Case is folded the long way (ß printed as SS under uppercase is the same word).
// Returns { ran: false, unreadable, why } when nothing could be compared: Poppler is not installed (unreadable: false),
// or pdftotext failed on a damaged/unreadable PDF (unreadable: true).
const letters = (t) => String(t).normalize("NFKC").toUpperCase().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
export function pdfTextLoss(pdf, blocks) {
  let text;
  try { text = execFileSync("pdftotext", ["-raw", pdf, "-"], { encoding: "utf8", maxBuffer: 1 << 27, stdio: ["ignore", "pipe", "ignore"] }); }
  catch (e) {
    return { ran: false, unreadable: e.code !== "ENOENT", lost: [], why: e.code === "ENOENT" ? "pdftotext, from Poppler, is not installed" : `pdftotext could not read the PDF (${String(e.message).split("\n")[0].slice(0, 80)})` };
  }
  if (!(blocks || []).length) return { ran: false, unreadable: false, lost: [], why: "the page's text could not be read (no browser)" };
  const hay = letters(text), lost = [];
  for (const b of blocks) {
    let all = 0, hit = 0;
    for (const piece of String(b).split("\u2016")) {
      if (RTL.test(piece)) {
        for (const w of piece.split(/\s+/).map(letters).filter((x) => x.length >= 2)) { all++; if (hay.includes(w) || hay.includes([...w].reverse().join(""))) hit++; }
        continue;
      }
      const t = letters(piece); if (t.length < 6) continue;
      const n = Math.min(12, t.length), step = Math.max(1, Math.floor(n / 3));
      for (let i = 0; i + n <= t.length; i += step) { all++; if (hay.includes(t.slice(i, i + n))) hit++; }
    }
    if (all >= 1 && hit / all < 0.5) lost.push(String(b).replace(/\s*\u2016\s*/g, " ").replace(/\s+/g, " ").trim().slice(0, 70));
  }
  return { ran: true, unreadable: false, lost };
}
// What to say when the PDF lacks text that the page shows.
export const PDF_TEXT_HELP = "the printed page differs from the screen, do not print it. Try: run render.mjs again; if it repeats, run it without --layout keep; look for print-only CSS in the poster's own <style> (anything under @media print); if none, keep poster.html and the PDF and report it";
export const mmToPt = (mm) => (mm / 25.4) * 72;
export const ptToMm = (pt) => (pt / 72) * 25.4;

/* ---------- Node packages ---------- */
// Playwright (and jsqr and pngjs, for QR codes) are looked for in fixed places only: the skill's own folder, the
// absolute folders on NODE_PATH, ~/.academic-poster, and Node's own global module folder beside process.execPath.
// Never in the folder the script is run from, the poster's folder, or a folder above the skill: a poster folder can
// come from someone else, and a package found there would run as an ordinary program, outside the browser's sandbox.
// So nothing here searches upwards the way Node does.
const PATH_SEP = platform() === "win32" ? ";" : ":";
// Node reads a relative NODE_PATH entry ("." or "node_modules") against the current folder. Such entries are dropped
// for this process and the ones it starts.
{
  const all = (process.env.NODE_PATH || "").split(PATH_SEP).filter(Boolean), keep = all.filter((e) => isAbsolute(e));
  if (keep.length !== all.length) {
    process.env.NODE_PATH = keep.join(PATH_SEP);
    try { createRequire(import.meta.url)("node:module").Module._initPaths(); } catch { /* the lookup below still leaves them out */ }
    console.error(`note: ignored on NODE_PATH: ${all.filter((e) => !isAbsolute(e)).join(", ")} (not absolute paths, so entries that are not absolute paths were ignored)`);
  }
}
// An account can have no home folder, or a HOME that is not a full path: then there is no such place.
const HOME = (() => { try { const h = homedir(); return isAbsolute(h) ? h : ""; } catch { return ""; } })();
export const MODULE_HOME = HOME ? join(HOME, ".academic-poster") : "";
// Node's own global module folder sits beside node.exe on Windows, and in ../lib/node_modules beside bin/node on Unix
// (such as /opt/nvm/versions/node/<ver>/lib/node_modules on Antigravity cloud VMs, where NODE_PATH is unset). Both
// process.execPath and its resolved target are included so symlinked prefixes (/usr/local/bin/node -> Cellar) work.
export const GLOBAL_MODULES = (() => {
  const execs = [];
  if (typeof process.execPath === "string" && isAbsolute(process.execPath)) {
    execs.push(process.execPath);
    try { const r = realpathSync(process.execPath); if (isAbsolute(r) && !execs.includes(r)) execs.push(r); } catch {}
  }
  return [...new Set(execs.map((e) => (platform() === "win32" ? resolve(dirname(e), "node_modules") : resolve(dirname(e), "..", "lib", "node_modules"))))];
})();
// Playwright's connection has two optional speed-ups that Node would look for in every folder above Playwright.
process.env.WS_NO_BUFFER_UTIL = process.env.WS_NO_UTF_8_VALIDATE = "1";
export const moduleFolders = () => [...new Set([join(SCRIPT_DIR, "node_modules"), join(dirname(SCRIPT_DIR), "node_modules"),
  ...(process.env.NODE_PATH || "").split(PATH_SEP).filter((e) => e && isAbsolute(e)), ...(MODULE_HOME ? [join(MODULE_HOME, "node_modules")] : []), ...GLOBAL_MODULES])];
export function loadPackage(name, usable = () => true, extraDirs = []) {
  const req = createRequire(import.meta.url);
  for (const folder of [...moduleFolders(), ...extraDirs.map((d) => join(d, "node_modules"))]) {
    const at = join(folder, name);
    if (!existsSync(at)) continue;
    try { const m = req(at); if (usable(m)) return m; } catch { /* broken or incomplete: try the next place */ }
  }
  return null;
}
export const installHint = (...names) => `npm install --prefix ~/.academic-poster ${names.join(" ")}`;

/* ---------- Browsers ---------- */
export function loadPlaywright(extraDirs = []) {
  for (const name of ["playwright", "playwright-core", "@playwright/test"]) {
    const m = loadPackage(name, (x) => x?.chromium, extraDirs);
    if (m) return m;
  }
  return null;
}

/* ---------- Fonts ---------- */
// On Linux, MathML needs an OpenType maths font; macOS and Windows ship one.
export function mathFontAvailable() {
  if (platform() !== "linux") return true;
  try { return /STIX Two Math|STIX Math|Latin Modern Math|Cambria Math|Libertinus Math|Fira Math|Noto Sans Math|DejaVu Math TeX Gyre/i.test(execFileSync("fc-list", [":", "family"], { encoding: "utf8" })); }
  catch { return null; }
}

/* ---------- Reports ---------- */
export const STATES = ["PASS", "ADVICE", "FAIL", "NOT_VERIFIED", "N/A"];
export const MARK = { PASS: "✓", ADVICE: "!", FAIL: "✗", NOT_VERIFIED: "?", "N/A": "·" };
// Lettering inside figures cropped from a PDF, at the size it will print. figures.mjs records how large the
// small lettering of each crop is in the paper (lettering_pt); where it could not read any, about 7 pt is
// assumed. The crop prints dpi / ppi times as large as in the paper.
export function smallLettering(posterPath, images, manifestPath) {
  const mPath = manifestPath || join(dirname(resolve(posterPath)), "fig", "figures.json");
  let manifest = null; try { manifest = JSON.parse(readFileSync(mPath, "utf8")); } catch { return []; }
  const base = dirname(mPath), byFile = new Map((manifest.figures || []).map((f) => [resolve(base, f.file || ""), f]));
  const out = [];
  for (const x of images || []) {
    const f = byFile.get(resolve(dirname(resolve(posterPath)), x.src || ""));
    const dpi = f?.origin?.page != null ? f.origin.dpi ?? manifest.dpi : null; // only crops from a PDF page have a paper size
    if (!dpi || !x.ppi) continue;
    const pt = (f.origin.lettering_pt || 7) * dpi / x.ppi;
    if (pt < 12) out.push(`${x.src} ≈${pt.toFixed(0)} pt${f.origin.lettering_pt ? "" : " (assuming 7 pt in the paper)"}`);
  }
  return out;
}

export function printChecks(checks) {
  for (const c of checks) console.log(`${MARK[c.state] ?? "-"} ${c.id}: ${c.detail}`);
}

/* ---------- Galleries (drafts and looks) ---------- */
// Cards: { letter, name, desc, img (path relative to the gallery), chips: [{ text, tone: "ok" | "bad" | "" }] }
const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function galleryHtml({ title, lead, cards, cols = 3 }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<style>
  :root { --ink: #1b2233; --muted: #5d6679; --line: #dfe3ea; --well: #e9ecf2; --bg: #f6f7f9; --ok: #1d6b3a; --bad: #a3261b; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; background: var(--bg); color: var(--ink); font: 16px/1.45 Inter, "Helvetica Neue", Arial, system-ui, sans-serif; }
  h1 { font-size: 30px; margin: 0 0 8px; letter-spacing: -0.01em; }
  p.lead { margin: 0 0 28px; color: var(--muted); font-size: 18px; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 28px; align-items: start; }
  .card { margin: 0; background: #fff; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
  .well { background: var(--well); padding: 18px 18px 14px; display: grid; place-items: center; }
  .well img { width: 100%; height: auto; display: block; box-shadow: 0 2px 10px rgba(20, 30, 50, 0.18); }
  .body { padding: 16px 20px 18px; }
  .name { font-size: 22px; font-weight: 800; margin: 0 0 6px; }
  .desc { color: var(--muted); margin: 0 0 12px; font-size: 16px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { border: 1.5px solid var(--line); border-radius: 999px; padding: 3px 12px; font-size: 14px; color: var(--ink); background: #fff; }
  .chip.ok { border-color: var(--ok); color: var(--ok); }
  .chip.bad { border-color: var(--bad); color: var(--bad); }
  @media (max-width: 820px) { body { padding: 16px; } .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } }
</style></head><body>
<h1>${escHtml(title)}</h1>
<p class="lead">${escHtml(lead)}</p>
<div class="grid">${cards.map((c) => `
  <figure class="card">
    <div class="well">${c.img ? `<img src="${escHtml(c.img)}" alt="${escHtml(`${c.letter} · ${c.name}`)}">` : ""}</div>
    <figcaption class="body">
      <p class="name">${escHtml(c.letter)} · ${escHtml(c.name)}</p>
      ${c.desc ? `<p class="desc">${escHtml(c.desc)}</p>` : ""}
      <div class="chips">${(c.chips || []).map((ch) => `<span class="chip ${ch.tone || ""}">${escHtml(ch.text)}</span>`).join("")}</div>
    </figcaption>
  </figure>`).join("")}
</div>
</body></html>
`;
}
// Plain words for the advice a gallery card can show.
export const ADVICE_CHIPS = { resolution: "low-dpi images", "figure-size": "small figures", whitespace: "empty space", alignment: "uneven columns", density: "many words", type: "small type", contrast: "low contrast", figures: "few figures", colours: "many colours", "key-finding": "long/missing key finding" };

/* ---------- Offline browsing ---------- */
// Every browser page the scripts open may load local files and inline data only. A poster that points at a
// web address gets nothing back, so rendering never makes a network request.
export async function offline(page) {
  let home = null; // the computer the poster itself is on ("" for this one); null until it has been opened
  // The rule covers the page and any window it could open. Once the poster is open, nothing may lead elsewhere.
  await page.context().route("**/*", (route) => {
    const q = route.request(), u = q.url();
    let ok = /^(file|data|blob|about):/i.test(u);
    if (q.isNavigationRequest()) { ok = ok && home === null; if (ok) home = fileHost(u); }
    // A file: address can name another computer (file://host/share). Only the poster itself may be on one, with its
    // own figures: anything else on another host stays unopened.
    else if (/^file:/i.test(u)) ok = fileHost(u) === "" || fileHost(u) === home;
    return ok ? route.continue() : route.abort("blockedbyclient");
  });
  // Playwright before 1.48 cannot do this; there the poster's own policy still forbids every connection.
  await page.context().routeWebSocket?.(/.*/, (ws) => ws.close());
  return page;
}

// Whether a file really lies inside a folder, with symbolic links followed.
export function isInside(dir, file) {
  try { const rel = relative(realpathSync(dir), realpathSync(file)); return rel !== "" && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel); } catch { return false; }
}
const fileHost = (u) => { try { const x = new URL(u); return x.host || x.pathname.match(/^\/\/+([^/]*)/)?.[1] || ""; } catch { return "?"; } };

/* ---------- Launching the browser ---------- */
// Chromium's own sandbox is required. Playwright leaves it off by default, so it is asked for here; when it
// cannot start (the process is root, or the system refuses it) nothing is rendered. The one way round is for
// the person to say so themselves: ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1, for an environment that is already
// isolated, such as a disposable container. The report records which way the browser ran.
export const SANDBOX_HELP = "Chromium's sandbox could not start, so nothing was rendered. Run as a normal user (not root) on a system that lets Chromium use its sandbox. In an environment that is already isolated, such as a disposable container, set ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1 to render without it; the report will say so.";
// Which browser Playwright drives, in order: the one named with --chrome; Playwright's own Chromium; a Chrome or
// Edge already installed on the machine; a chromium on the PATH. Every one is started by Playwright with the
// sandbox asked for, so the checks and the request blocking are the same whichever browser it is. A machine that
// has Chrome but not Playwright's Chromium (many cloud workspaces) therefore needs only the small
// playwright-core package and no browser download.
function browsersOnPath() {
  const names = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"];
  const found = [];
  for (const dir of (process.env.PATH || "").split(PATH_SEP).filter((e) => e && isAbsolute(e)))
    for (const n of names) { const f = join(dir, n); if (existsSync(f) && !found.includes(f)) found.push(f); }
  return found;
}
const NOT_INSTALLED = /Executable doesn't exist|is not found at|ENOENT|not installed/i;
// Asking for the sandbox is not proof of getting it: a wrapper script around the browser can add the switch that
// turns it off. So the running browser is asked for its real command line, and it counts as sandboxed only if that
// can be read and does not turn the sandbox off.
const AUTOMATION = ["--enable-automation"]; // lets the browser report its own command line
// Chromium takes one dash as well as two, and has more than one switch that weakens the sandbox.
const SANDBOX_OFF = /^(?:--?|\/)(?:no-(?:zygote-)?sandbox|disable-(?:setuid-|namespace-|seccomp-filter-)?sandbox|single-process)\b/i;
async function reallySandboxed(browser) {
  try {
    const cdp = await browser.newBrowserCDPSession();
    const { arguments: argv } = await cdp.send("Browser.getBrowserCommandLine");
    await cdp.detach().catch(() => {});
    return Array.isArray(argv) && !argv.some((a) => SANDBOX_OFF.test(a.trim()));
  } catch { return false; }
}
export async function launchBrowser(pw, executablePath) {
  const candidates = executablePath
    ? [{ opts: { executablePath }, name: executablePath }]
    : [{ opts: {}, name: "playwright" }, { opts: { channel: "chrome" }, name: "system: chrome" }, { opts: { channel: "msedge" }, name: "system: msedge" },
      ...browsersOnPath().map((f) => ({ opts: { executablePath: f }, name: `system: ${f}` }))];
  const present = [], errors = [];
  for (const c of candidates) {
    try {
      const b = await pw.chromium.launch({ ...c.opts, chromiumSandbox: true, args: AUTOMATION });
      if (await reallySandboxed(b)) { b.sandboxed = true; b.source = c.name; return b; }
      await b.close().catch(() => {}); errors.push("started, but with its sandbox turned off"); present.push(c);
    } catch (e) { const text = String(e?.message || ""); errors.push(text); if (!NOT_INSTALLED.test(text) || /sandbox/i.test(text)) present.push(c); }
  }
  // No browser at all is a different problem from a browser whose sandbox was refused.
  if (!present.length) { const err = new Error(executablePath ? errors[0].split("\n")[0] : "no browser found: Playwright's Chromium is not installed, and no Chrome, Chromium or Edge is on this machine"); err.launch = true; err.sandbox = false; throw err; }
  if (process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1") { const err = new Error(SANDBOX_HELP); err.launch = true; err.sandbox = true; throw err; }
  let last;
  for (const c of present) { try { const b = await pw.chromium.launch({ ...c.opts, args: AUTOMATION }); b.sandboxed = false; b.source = c.name; return b; } catch (e) { last = e; } }
  const err = new Error(String(last?.message || "the browser did not start").split("\n")[0]); err.launch = true; err.sandbox = false; throw err;
}

/* ---------- Active content ---------- */
// A poster may run exactly one script: this plugin's own, identified by its SHA-256 in a Content-Security-Policy
// that also forbids loading anything from the web. The policy travels with the file, so it also applies when a
// person opens the poster in their own browser.
// It is recognised by its whole text, never by its name: anything else that calls itself the poster's script is not.
// Line ends are compared as a browser reads them.
const lf = (t) => t.replace(/\r\n?/g, "\n");
const [PLUGIN_SCRIPT, PLUGIN_CODE] = lf(readFileSync(TEMPLATE, "utf8")).match(/<script id="poster-script">([\s\S]*?)<\/script>/) || ["", ""];
const PLUGIN_HASH = createHash("sha256").update(PLUGIN_CODE, "utf8").digest("base64");
// HTML's own white space. JavaScript's \s holds more (a no-break space), and would cut attributes in other places.
const WS = "[\\t\\n\\f\\r ]";
// The start of the file, as every poster this plugin writes has it: doctype, <html>, <head>, with nothing between
// them. The policy goes right after that <head>, so it comes before anything the poster holds.
const ATTRS = `(?:${WS}+[a-zA-Z][\\w:-]*(?:${WS}*=${WS}*(?:"[^"<>]*"|'[^'<>]*'|[^\\s"'<>=\`]+))?)*${WS}*`;
const DOC_START = new RegExp(`^\\uFEFF?${WS}*<!doctype html>${WS}*<html${ATTRS}>${WS}*<head${ATTRS}>`, "i");
export function withPolicy(html) {
  const cleaned = lf(html).replace(/(?<!\s)\s*<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "");
  const start = cleaned.match(DOC_START)?.[0];
  if (!start) return cleaned; // no safe place for the policy: activeContent reports it, and the poster is refused
  const hash = PLUGIN_SCRIPT && cleaned.includes(PLUGIN_SCRIPT) ? PLUGIN_HASH : null;
  const policy = `default-src 'none'; script-src ${hash ? `'sha256-${hash}'` : "'none'"}; style-src 'unsafe-inline'; img-src file: data: blob:; font-src file: data:; base-uri file:; form-action 'none'`;
  const rest = cleaned.slice(start.length).replace(/^\s*<meta charset=["']?utf-8["']?\s*\/?>/i, "");
  return `${start}\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${policy}">${rest}`;
}
// Every start tag the text could hold, however a browser reads the parts around it: a tag is read from each "<"
// that a letter follows, by HTML's rules for attributes. Comments, styles and attribute values are not skipped,
// because where they end is for the browser to say. So markup in a comment counts too.
const SPACE = new Set(["\t", "\n", "\f", "\r", " "]);
function* startTags(html) {
  const open = /<([a-zA-Z][^\t\n\f\r />]*)/g;
  // Each unclosed tag is read to the end of the file, so many of them take very long. No real poster needs this
  // much reading: one that does is refused.
  let spent = 0; const most = 10 * html.length + 2e6;
  for (let m; (m = open.exec(html));) {
    const attrs = []; let i = open.lastIndex, startI = i;
    const until = (from, stop) => { let j = from; while (j < html.length && !SPACE.has(html[j]) && !stop.includes(html[j])) j++; return j; };
    const spaces = (from, also = "") => { let j = from; while (j < html.length && (SPACE.has(html[j]) || (also && html[j] === also))) j++; return j; };
    while ((i = spaces(i, "/")) < html.length) {
      if (html[i] === ">") break;
      if (spent + (i - startI) > most) { yield { tag: "", attrs: [], tangled: true }; return; }
      const end = until(i + 1, "/>="), name = html.slice(i, end).toLowerCase(); let value = "";
      i = spaces(end);
      if (html[i] === "=") {
        i = spaces(i + 1);
        const q = html[i];
        if (q === '"' || q === "'") { const e = html.indexOf(q, i + 1); if (e < 0) { attrs.push([name, html.slice(i + 1)]); break; } value = html.slice(i + 1, e); i = e + 1; }
        else { const e = until(i, ">"); value = html.slice(i, e); i = e; }
      }
      attrs.push([name, value]);
    }
    if ((spent += i - startI) > most) { yield { tag: "", attrs: [], tangled: true }; return; }
    // A tag with no end is reported as well: what closes it in a browser may be the plugin's own script, left out here.
    yield { tag: m[1].toLowerCase(), attrs };
  }
}
// A link as the browser reads it: character references decoded, spaces and control characters dropped.
const NAMED = { colon: ":", tab: "", newline: "", sol: "/", bsol: "\\" };
const linkText = (v) => v
  .replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, (_, h, d) => { const n = parseInt(h ?? d, h ? 16 : 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; })
  .replace(/&(colon|tab|newline|sol|bsol);/gi, (_, n) => NAMED[n.toLowerCase()])
  .replace(/[\u0000-\u0020]/g, "").toLowerCase();
const LINK_ATTRS = new Set(["href", "src", "action", "formaction", "xlink:href", "data", "to", "from", "by", "values", "background", "poster"]);
const FRAMES = new Set(["iframe", "frame", "frameset", "object", "embed", "applet", "portal", "fencedframe"]);
// Anything else that could run or load: other scripts, inline event handlers, javascript: links, frames,
// plug-ins, refreshes, forms. Returns a list of findings; an empty list means the file is plain content.
export function activeContent(html) {
  const n = {};
  const hit = (what) => { n[what] = (n[what] || 0) + 1; };
  for (const { tag, attrs, tangled } of startTags(PLUGIN_SCRIPT ? lf(html).replace(PLUGIN_SCRIPT, " ") : html)) {
    if (tangled) hit("run(s) of unclosed markup too long to read");
    const get = (k) => linkText(attrs.find(([a]) => a === k)?.[1] ?? "");
    if (tag === "script" || tag.endsWith(":script")) hit("script(s) that are not the plugin's own");
    if (attrs.some(([a]) => /^on[a-z]/.test(a))) hit("inline event handler(s)");
    if (attrs.some(([a, v]) => LINK_ATTRS.has(a) && /(?:^|;)(?:javascript|vbscript):/.test(linkText(v)))) hit("javascript: link(s)");
    if (FRAMES.has(tag)) hit("frame(s) or plug-in(s)");
    if (tag === "noscript") hit("noscript block(s)");
    if (tag === "form") hit("form(s)");
    if (tag === "meta") {
      const equiv = get("http-equiv");
      if (equiv === "refresh") hit("page refresh(es)");
      if ((attrs.some(([a]) => a === "charset") && get("charset") !== "utf-8") || (equiv === "content-type" && !/charset=utf-8$/.test(get("content")))) hit("character set(s) other than UTF-8");
    }
    if ((tag === "link" || tag === "base") && /^(?:(?:https?|wss?|ftp):|[\\/]{2}|file:(?:[\\/]{2}(?![\\/])|[\\/]{4}))/.test(get("href"))) hit("link(s) to the web in the page head");
  }
  const found = Object.entries(n).map(([what, k]) => `${k} ${what}`);
  if (!DOC_START.test(html)) found.push("a start other than <!doctype html>, <html>, <head>, which leaves the security policy no safe place");
  return found;
}
// A name about to be written: when it is a symbolic link the link is removed, so nothing is written where it points.
export const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
export const unlinked = (p) => { if (isLink(p)) rmSync(p, { force: true }); return p; };
export const safeDecodeUri = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
export function ensureDir(dir, onError) {
  const target = resolve(dir);
  const parts = [];
  for (let cur = target; ; ) {
    parts.unshift(cur);
    const up = dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  for (const p of parts) {
    if (isLink(p) && !existsSync(p)) return onError(`cannot use output folder ${dir}: ${p} is a broken symbolic link`);
    if (existsSync(p) && !statSync(p).isDirectory()) return onError(`cannot use output folder ${dir}: ${p} is a file, not a folder`);
  }
  try { mkdirSync(target, { recursive: true }); }
  catch (e) { return onError(`cannot create output folder ${dir}: ${e.message}`); }
}
export const sha256File = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
// The hash of a picture a poster names, or null when there is no such picture. An address that cannot be read, a
// folder, or a file that is not a picture has none: a report never describes other files on the computer.
export function pictureHash(dir, src) {
  try {
    const f = resolve(dir, safeDecodeUri(String(src).split(/[?#]/)[0]));
    return /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico)$/i.test(f) && statSync(f).isFile() ? sha256File(f) : null;
  } catch { return null; }
}

/* ---------- PDF text with positions ---------- */
// Every page of a PDF as pdftotext -bbox-layout gives it: `lines` (a line is cut where a gutter runs through it)
// and `words` (each with its box, and `line`, a key shared by the words pdftotext put on one line). Positions
// are PDF points from the top-left. Throws when Poppler is missing or the file cannot be read.
export function readPdfPages(pdf) {
  const xml = execFileSync("pdftotext", ["-bbox-layout", pdf, "-"], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  const unescape = (t) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return [...xml.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)].map((pm, pi) => {
    // First every line as pdftotext gives it, with the wide gaps between its words.
    const blocks = [], pageWords = [];
    for (const bm of pm[3].matchAll(/<block xMin="[\d.]+" yMin="[\d.]+" xMax="[\d.]+" yMax="[\d.]+">([\s\S]*?)<\/block>/g)) {
      const raw = [];
      for (const lm of bm[1].matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)) {
        const words = [...lm[5].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
          .map((w) => ({ x0: +w[1], y0: +w[2], x1: +w[3], y1: +w[4], t: unescape(w[5]) }));
        if (!words.length) continue;
        for (const w of words) pageWords.push({ ...w, line: `${pi}:${blocks.length}:${raw.length}` });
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
    return { n: pi + 1, w: +pm[1], h: +pm[2], lines, words: pageWords };
  });
}
