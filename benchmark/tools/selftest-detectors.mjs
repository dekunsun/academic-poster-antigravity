#!/usr/bin/env node
// Self-test of the benchmark's own overlap detector, apart from any plugin run:
//   node benchmark/tools/selftest-detectors.mjs
// It opens a fixture that holds formulas (AP-006-a) twice. As written, nothing is drawn over anything, whatever
// maths font the machine has: the detector must report no overlapping lines. With the formula pulled up over the
// sentence above it, the detector must report the overlap. Run it under each font set the benchmark is run with
// (FONTCONFIG_FILE=... on Linux): a detector that reads a font's reserved space as ink fails the first half on a
// machine whose maths font reserves a lot (STIX Math), and one that ignores formulas fails the second.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { measurePage } from "../lib/page-checks.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sep = process.platform === "win32" ? ";" : ":";
const globalMods = process.platform === "win32" ? join(dirname(process.execPath), "node_modules") : join(dirname(process.execPath), "..", "lib", "node_modules");
const homeMods = process.env.HOME ? [join(process.env.HOME, ".academic-poster", "node_modules")] : [];
let pw; for (const base of [HERE, join(HERE, "..", "..", "evals", "node_modules"), ...(process.env.NODE_PATH || "").split(sep).filter(Boolean), ...homeMods, globalMods]) { try { pw = createRequire(join(base, "x.js"))("playwright"); break; } catch { try { pw = createRequire(join(base, "x.js"))("playwright-core"); break; } catch { /* next */ } } }
if (!pw) { console.error("Playwright not found (set NODE_PATH)"); process.exit(2); }
void require;
const file = join(HERE, "..", "fixtures", "AP-006-a", "poster.html");
const browser = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
let bad = 0;
// A fraction that a converter "smashes" (<mpadded height="0" depth="0">) is drawn above and below a formula whose
// own box is one line high: ink outside the formula's box. Measuring by the whole formula's box cannot see it.
const SMASHED = '<math display="block"><mrow><mi>y</mi><mo>=</mo><mpadded height="0" depth="0"><mfrac><mrow><mfrac><mi>a</mi><mi>b</mi></mfrac><mo>+</mo><mi>b</mi></mrow><mrow><mi>c</mi><mo>+</mo><mi>d</mi></mrow></mfrac></mpadded><mo>+</mo><mi>x</mi></mrow></math>';
for (const [name, css, want, smash] of [["as written", "", (n) => n === 0],
  ["formula pulled up over the sentence above (1.3 em)", ".panel-body math[display=block] { margin-top: -1.3em !important; }", (n) => n > 0],
  ["formula pulled up a little, still clear of the sentence (0.3 em)", ".panel-body math[display=block] { margin-top: -0.3em !important; }", (n) => n === 0],
  ["a smashed fraction pulled up over the sentence above (0.7 em)", ".panel-body math[display=block] { margin-top: -0.7em !important; }", (n) => n > 0, true]]) {
  const page = await browser.newPage({ viewport: { width: 2245, height: 3179 } });
  await page.goto(pathToFileURL(file).href); await page.evaluate(() => document.fonts.ready);
  if (smash) await page.evaluate((html) => { const m = document.querySelector(".poster .panel-body math[display=block]"); m.outerHTML = html; }, SMASHED);
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(150);
  const font = await page.evaluate(() => getComputedStyle(document.querySelector("math")).fontFamily);
  const m = await page.evaluate(`(${measurePage.toString()})()`);
  const ok = want(m.overlapCount); if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}: ${m.overlapCount} overlapping pair(s)${m.overlaps[0] ? ` (e.g. "${m.overlaps[0].a.slice(0, 30)}" / "${m.overlaps[0].b.slice(0, 20)}")` : ""}; maths font list: ${font}`);
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
