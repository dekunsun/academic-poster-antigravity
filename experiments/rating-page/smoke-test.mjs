#!/usr/bin/env node
// Proof that the page works: build it on the benchmark's sample previews, rate two posters in a headless
// browser, export, and check the JSONL. The scores typed here are test input, not ratings of any poster.
//
//   NODE_PATH=<folder holding playwright> node smoke-test.mjs [work-folder]
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));
const run = resolve(here, "../../benchmark/results/20261224-ae2d931");
const work = resolve(process.argv[2] || join(here, ".work")); mkdirSync(work, { recursive: true });
const page0 = join(work, "rate.html");
console.log(execFileSync("node", [join(here, "make-rating-page.mjs"), join(run, "artifacts"), "--results", join(run, "results.jsonl"), "--out", page0], { encoding: "utf8" }).trim());

const { chromium } = createRequire(import.meta.url)("playwright");
// The sandbox is on unless this is a root container, where Chromium cannot start with it.
const browser = await chromium.launch({ chromiumSandbox: process.getuid?.() !== 0 });
const page = await browser.newPage({ acceptDownloads: true });
const requests = [], errors = [];
page.on("request", (r) => requests.push(r.url()));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(pathToFileURL(page0).href);
await page.fill("#rater", "smoke test");
await page.click("#start");

const seen = [];
for (const scores of [{ distance_readability: "4", figure_legibility: "n/a", use_of_space: "2", overall: "3" }, { distance_readability: "5", figure_legibility: "3", use_of_space: "4", overall: "4" }]) {
  assert.equal(await page.isVisible("#after"), false, "metrics are hidden before scoring");
  assert.equal(await page.isDisabled("#save"), true, "cannot save before every criterion is scored");
  assert.ok(await page.$eval("#img", (i) => i.complete && i.naturalWidth > 0), "the preview loads from its relative path");
  for (const [k, v] of Object.entries(scores)) await page.check(`input[name="${k}"][value="${v}"]`);
  await page.fill("#note", `test note ${seen.length + 1}`);
  await page.click("#save");
  assert.equal(await page.isVisible("#after"), true, "metrics are shown after scoring");
  assert.equal(await page.isDisabled('input[name="overall"][value="1"]'), true, "saved scores are locked");
  seen.push(await page.textContent("#file"));
  await page.click("#next");
}
const [download] = await Promise.all([page.waitForEvent("download"), page.click("#export")]);
const saved = join(work, download.suggestedFilename()); await download.saveAs(saved);
await page.reload();
assert.equal(await page.textContent("#progress"), "2 of 18 rated", "progress survives a reload");
await browser.close();

const lines = readFileSync(saved, "utf8").trim().split("\n").map(JSON.parse);
assert.equal(lines.length, 2);
assert.deepEqual(lines.map((l) => l.poster), seen);
assert.deepEqual(lines[0].scores, { distance_readability: 4, figure_legibility: null, use_of_space: 2, overall: 3 });
assert.deepEqual(lines[1].scores, { distance_readability: 5, figure_legibility: 3, use_of_space: 4, overall: 4 });
for (const [i, l] of lines.entries()) {
  assert.equal(l.schema, "poster-rating/1"); assert.equal(l.rater, "smoke test"); assert.equal(l.position, i + 1); assert.equal(l.of, 18);
  assert.equal(l.note, `test note ${i + 1}`); assert.equal(l.metrics_hidden_until_scored, true);
  assert.equal(typeof l.metrics.quality_score, "number", "benchmark metrics travel with the rating");
}
assert.ok(requests.every((u) => u.startsWith("file:") || u.startsWith("blob:")), `no network request: ${requests.filter((u) => !/^(file|blob):/.test(u))}`);
assert.deepEqual(errors, [], "no page error and no CSP violation");
console.log(`ok: 2 ratings exported to ${saved}; order shown: ${seen.join(", ")}; ${requests.length} requests, all file: or blob:`);
