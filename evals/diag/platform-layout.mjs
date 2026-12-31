#!/usr/bin/env node
// Prints what the two inner-width tests look at, on the machine it runs on: which fonts the page really uses,
// and the numbers of the replica "short-half-beside-picture" as best lays it out, then with its .split put back
// as written. It asserts nothing; the platforms workflow runs it so that a failure on another system can be read.
//   node evals/diag/platform-layout.mjs
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir, platform, release } from "node:os";
import { spawnSync } from "node:child_process";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, "..", "..");
const SCRIPTS = join(ROOT, "plugins", "academic-poster", "skills", "academic-poster", "scripts");
process.env.NODE_PATH = [join(ROOT, "node_modules"), join(ROOT, "evals", "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter);
const lib = await import(pathToFileURL(join(SCRIPTS, "lib.mjs")).href);
const d = mkdtempSync(join(tmpdir(), "ap-diag-")), file = join(d, "poster.html");
cpSync(join(ROOT, "benchmark", "findings", "replicas", "short-half-beside-picture"), d, { recursive: true });

const pw = lib.loadPlaywright([ROOT, join(ROOT, "evals")]);
const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
const pg = await b.newPage(); await pg.goto(pathToFileURL(file).href);
const cdp = await pg.context().newCDPSession(pg); await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
const { root } = await cdp.send("DOM.getDocument");
const fonts = {};
for (const sel of [".panel-body p", ".panel h2", ".fig figcaption, figcaption", "h1"]) {
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: sel });
  if (nodeId) fonts[sel] = (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts.map((f) => `${f.familyName} (${f.glyphCount})`);
}
const metrics = await pg.evaluate(() => { const p = document.querySelector(".panel-body p"), cs = getComputedStyle(p), r = p.getBoundingClientRect(); return { fontSize: cs.fontSize, lineHeight: cs.lineHeight, firstParagraph: [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10], dpr: devicePixelRatio }; });
await b.close();
console.log(JSON.stringify({ platform: platform(), release: release(), node: process.version, fonts, metrics }, null, 1));

const best = (label) => {
  const r = spawnSync(process.execPath, [join(SCRIPTS, "render.mjs"), file, "--preset", "best", "--draft", "--no-pdf", "--no-png", "--json"], { encoding: "utf8", maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch {}
  if (!j) { console.log(label, "no JSON, exit", r.status, (r.stderr || "").slice(0, 400)); return null; }
  const L = j.layout, f = j.facts;
  console.log(JSON.stringify({ run: label, chosen: L.chosen, fitted: L.fitted, keptAsItWas: L.keptAsItWas, scale: L.scale, rows: L.rows, cols: L.cols, inside: L.inside ?? null,
    figuresHPct: f.figures.map((x) => x.hPct), holes: f.holes.map((h) => h.holePct), wastePct: f.wastePct, bodyPt: f.bodyPt,
    tried: (L.tried || []).map((t) => [t.preset, t.score, t.finishedScore ?? null, t.wastePct, t.figurePct, t.smallestFigurePct, t.scale, t.fits]),
    split: [...readFileSync(file, "utf8").matchAll(/<div class="split"([^>]*)>/g)].map((m) => m[1]), failed: j.checks.filter((c) => c.state === "FAIL").map((c) => c.id) }));
  return j;
};
best("1: best on the replica as committed");
writeFileSync(file, readFileSync(file, "utf8").replace(/(<div class="split")[^>]*>/, "$1>"));
best("2: best again, the .split back as written");
best("3: once more");
