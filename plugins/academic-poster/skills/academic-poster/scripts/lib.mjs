// Shared helpers for the academic-poster scripts. No network access, no dependencies beyond Node.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { homedir, platform } from "node:os";

export const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const SKILL_DIR = resolve(SCRIPT_DIR, "..");
export const TEMPLATE = join(SKILL_DIR, "assets", "poster.html");

/* ---------- Arguments ---------- */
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
export const mmToPt = (mm) => (mm / 25.4) * 72;
export const ptToMm = (pt) => (pt / 72) * 25.4;

/* ---------- Node packages ---------- */
// Playwright (and jsqr and pngjs, for QR codes) are looked for in fixed places only: the skill's own folder, the
// absolute folders on NODE_PATH, and ~/.academic-poster. Never in the folder the script is run from, the poster's
// folder, or a folder above the skill: a poster folder can come from someone else, and a package found there would
// run as an ordinary program, outside the browser's sandbox. So nothing here searches upwards the way Node does.
const PATH_SEP = platform() === "win32" ? ";" : ":";
// Node reads a relative NODE_PATH entry ("." or "node_modules") against the current folder. Such entries are dropped
// for this process and the ones it starts.
{
  const all = (process.env.NODE_PATH || "").split(PATH_SEP).filter(Boolean), keep = all.filter((e) => isAbsolute(e));
  if (keep.length !== all.length) {
    process.env.NODE_PATH = keep.join(PATH_SEP);
    try { createRequire(import.meta.url)("node:module").Module._initPaths(); } catch { /* the lookup below still leaves them out */ }
    console.error("note: entries on NODE_PATH that are not absolute paths were ignored");
  }
}
// An account can have no home folder, or a HOME that is not a full path: then there is no such place.
const HOME = (() => { try { const h = homedir(); return isAbsolute(h) ? h : ""; } catch { return ""; } })();
export const MODULE_HOME = HOME ? join(HOME, ".academic-poster") : "";
// Playwright's connection has two optional speed-ups that Node would look for in every folder above Playwright.
process.env.WS_NO_BUFFER_UTIL = process.env.WS_NO_UTF_8_VALIDATE = "1";
export const moduleFolders = () => [join(SCRIPT_DIR, "node_modules"), join(dirname(SCRIPT_DIR), "node_modules"),
  ...(process.env.NODE_PATH || "").split(PATH_SEP).filter((e) => e && isAbsolute(e)), ...(MODULE_HOME ? [join(MODULE_HOME, "node_modules")] : [])];
export function loadPackage(name, usable = () => true) {
  const req = createRequire(import.meta.url);
  for (const folder of moduleFolders()) {
    const at = join(folder, name);
    if (!existsSync(at)) continue;
    try { const m = req(at); if (usable(m)) return m; } catch { /* broken or incomplete: try the next place */ }
  }
  return null;
}
export const installHint = (...names) => `npm install --prefix ~/.academic-poster ${names.join(" ")}`;

/* ---------- Browsers ---------- */
export function loadPlaywright() {
  for (const name of ["playwright", "playwright-core", "@playwright/test"]) {
    const m = loadPackage(name, (x) => x?.chromium);
    if (m) return m;
  }
  return null;
}

/* ---------- Fonts ---------- */
// On Linux, MathML needs an OpenType maths font; macOS and Windows ship one.
export function mathFontAvailable() {
  if (platform() !== "linux") return true;
  try { return /STIX Two Math|STIX Math|Latin Modern Math|Cambria Math|Libertinus Math|Fira Math|Noto Sans Math/i.test(execFileSync("fc-list", [":", "family"], { encoding: "utf8" })); }
  catch { return null; }
}

/* ---------- Reports ---------- */
export const STATES = ["PASS", "ADVICE", "FAIL", "NOT_VERIFIED"];
export const MARK = { PASS: "✓", ADVICE: "!", FAIL: "✗", NOT_VERIFIED: "?" };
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
export const ADVICE_CHIPS = { resolution: "low-dpi images", "figure-size": "small figures", whitespace: "empty space", alignment: "uneven columns", density: "many words", type: "small type", contrast: "low contrast", figures: "few figures", colours: "many colours", "key-finding": "no key finding" };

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
  const cleaned = lf(html).replace(/\s*<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "");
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
  let spent = 0; const most = 20 * html.length + 2e7;
  for (let m; (m = open.exec(html));) {
    const attrs = []; let i = open.lastIndex;
    const until = (from, stop) => { let j = from; while (j < html.length && !SPACE.has(html[j]) && !stop.includes(html[j])) j++; return j; };
    const spaces = (from, also = "") => { let j = from; while (j < html.length && (SPACE.has(html[j]) || (also && html[j] === also))) j++; return j; };
    while ((i = spaces(i, "/")) < html.length) {
      if (html[i] === ">") break;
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
    if ((spent += i - open.lastIndex) > most) { yield { tag: "", attrs: [], tangled: true }; return; }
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
    if ((tag === "link" || tag === "base") && /^(?:(?:https?:)?[\\/]{2}|file:(?:[\\/]{2}(?![\\/])|[\\/]{4}))/.test(get("href"))) hit("link(s) to the web in the page head");
  }
  const found = Object.entries(n).map(([what, k]) => `${k} ${what}`);
  if (!DOC_START.test(html)) found.push("a start other than <!doctype html>, <html>, <head>, which leaves the security policy no safe place");
  return found;
}
// A name about to be written: when it is a symbolic link the link is removed, so nothing is written where it points.
export const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
export const unlinked = (p) => { if (isLink(p)) rmSync(p, { force: true }); return p; };
export const sha256File = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
