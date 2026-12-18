#!/usr/bin/env node
// Renders two or more drafts and puts them side by side, lettered A, B, C…, so the person can pick one.
// Writes <out> (an HTML page) and <out stem>.png (the same page as one image).
//
//   node drafts.mjs drafts/a.html drafts/b.html drafts/c.html [--out drafts/index.html]
//        [--layout auto|keep] [--require-distinct] [--chrome <path>] [--json]
//
// --require-distinct fails when two drafts have the same grid and panel order: three recolours of
// one layout are not three drafts.
// Exit: 0 ok · 1 a draft failed a hard gate or drafts are not distinct · 2 usage error · 3 no browser
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { SCRIPT_DIR, loadPlaywright, parseArgs } from "./lib.mjs";

const USAGE = "usage: node drafts.mjs <draft.html> <draft.html> [...] [--out drafts/index.html] [--layout auto|keep] [--require-distinct] [--json]";
const args = parseArgs(process.argv.slice(2), ["out", "layout", "chrome"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const drafts = args.positional.map((p) => resolve(p));
if (drafts.length < 2 || drafts.length > 6) { console.error(`${USAGE}\n(two to six drafts)`); process.exit(2); }
for (const d of drafts) if (!existsSync(d)) { console.error(`not found: ${d}`); process.exit(2); }
const layout = args.get("layout") || "auto";
if (!["auto", "keep"].includes(layout)) { console.error("--layout must be auto or keep"); process.exit(2); }
const outHtml = resolve(args.get("out") || join(dirname(drafts[0]), "index.html"));
const outPng = outHtml.replace(/\.html?$/i, "") + ".png";
mkdirSync(dirname(outHtml), { recursive: true });

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LETTERS = "ABCDEF";

const rows = drafts.map((file, i) => {
  const r = spawnSync(process.execPath, [join(SCRIPT_DIR, "render.mjs"), file, "--layout", layout, "--no-pdf", "--json", ...(args.get("chrome") ? ["--chrome", args.get("chrome")] : [])], { encoding: "utf8", maxBuffer: 1 << 26 });
  let rep = null;
  try { rep = JSON.parse(r.stdout); } catch {}
  if (r.status === 3 || (rep && rep.engine === "none")) { console.error("drafts.mjs needs a browser: install Playwright (npm i playwright) or Chrome."); process.exit(3); }
  if (!rep) return { letter: LETTERS[i], file, error: (r.stderr || "render failed").trim().split("\n").pop() };
  const failed = rep.checks.filter((c) => c.state === "FAIL");
  const advice = rep.checks.filter((c) => c.state === "ADVICE");
  return {
    letter: LETTERS[i], file, preview: rep.files.preview, skeleton: rep.skeleton, style: rep.style?.name || null,
    board: rep.board.name, layout: rep.layout, verdict: rep.verdict,
    failed: failed.map((c) => `${c.id}: ${c.detail}`), advice: advice.map((c) => c.id),
  };
});

// Same grid and same panel order means the same draft, whatever the colours.
const dupes = [];
for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++)
  if (rows[i].skeleton && rows[i].skeleton === rows[j].skeleton) dupes.push([rows[i].letter, rows[j].letter]);
const gridOf = (s) => (s || "").split("|")[0];

const cards = rows.map((r) => `
  <figure class="card">
    <div class="letter">${r.letter}</div>
    ${r.preview ? `<img src="${esc(relative(dirname(outHtml), r.preview).split("\\").join("/"))}" alt="Draft ${r.letter}">` : `<div class="missing">${esc(r.error || "no preview")}</div>`}
    <figcaption>
      <span><b>${esc(basename(r.file))}</b> · ${esc(r.style || "")} style · grid ${esc(gridOf(r.skeleton) || "?")}${r.layout?.wastePct?.after != null ? ` · ${r.layout.wastePct.after}% empty` : ""}</span>
      <span class="${r.failed?.length ? "bad" : "ok"}">${r.failed?.length ? `✗ ${esc(r.failed.length)} hard check(s) fail` : "✓ hard checks pass"}</span>
      ${r.advice?.length ? `<span class="adv">advice: ${esc(r.advice.join(", "))}</span>` : ""}
    </figcaption>
  </figure>`).join("");

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Poster drafts</title>
<style>
  :root { --ink: #1b2233; --muted: #5d6679; --line: #d9dde6; --bg: #f4f5f8; --ok: #1d6b3a; --bad: #a3261b; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: var(--bg); color: var(--ink); font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.lead { margin: 0 0 20px; color: var(--muted); }
  .grid { display: grid; grid-template-columns: repeat(${rows.length}, minmax(0, 1fr)); gap: 20px; align-items: start; }
  .card { margin: 0; background: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 12px; position: relative; }
  .card img { width: 100%; height: auto; display: block; border: 1px solid var(--line); }
  .letter { position: absolute; top: -12px; left: -12px; width: 40px; height: 40px; border-radius: 50%; background: var(--ink); color: #fff; font-weight: 700; font-size: 22px; display: grid; place-items: center; }
  figcaption { margin-top: 10px; display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--muted); }
  figcaption b { color: var(--ink); }
  .ok { color: var(--ok); } .bad { color: var(--bad); } .adv { color: var(--muted); }
  .missing { padding: 40px 12px; color: var(--bad); text-align: center; }
  .warn { color: var(--bad); margin: 0 0 16px; }
  @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } }
</style></head><body>
<h1>Poster drafts</h1>
<p class="lead">${rows.length} drafts on ${esc(rows[0].board || "")}. Reply with a letter to pick one.</p>
${dupes.length ? `<p class="warn">Same grid and panel order: ${dupes.map((d) => d.join(" and ")).join("; ")}.</p>` : ""}
<div class="grid">${cards}
</div>
</body></html>
`;
writeFileSync(outHtml, html);

// One image of the whole page, for chats that show images but not HTML.
let png = null;
const pw = loadPlaywright([dirname(drafts[0])]);
if (pw) {
  const browser = await pw.chromium.launch(args.get("chrome") ? { executablePath: args.get("chrome") } : {});
  const page = await browser.newPage({ viewport: { width: 520 * rows.length, height: 900 }, deviceScaleFactor: 1 });
  await page.goto("file://" + outHtml);
  await page.waitForLoadState("load");
  await page.screenshot({ path: outPng, fullPage: true });
  await browser.close();
  png = outPng;
}

const distinctFail = args.has("require-distinct") && dupes.length > 0;
const hardFail = rows.some((r) => r.error || r.failed?.length);
const result = { index: outHtml, image: png, drafts: rows, sameLayout: dupes, distinct: dupes.length === 0 };
if (args.has("json")) console.log(JSON.stringify(result, null, 2));
else {
  for (const r of rows) console.log(`${r.letter}  ${basename(r.file)}  ${r.style || "?"} style, grid ${gridOf(r.skeleton) || "?"}  ${r.error ? `✗ ${r.error}` : r.failed.length ? `✗ ${r.failed.join("; ")}` : "✓ hard checks pass"}`);
  if (dupes.length) console.log(`${args.has("require-distinct") ? "✗" : "!"} same grid and panel order: ${dupes.map((d) => d.join("=")).join(", ")}`);
  console.log(`→ ${outHtml}${png ? `\n→ ${png}` : ""}`);
}
process.exit(distinctFail || hardFail ? 1 : 0);
