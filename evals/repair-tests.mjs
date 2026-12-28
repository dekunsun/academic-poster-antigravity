// Tests for the smallest repair of a kept layout: render.mjs --layout keep --repair, and the editor's Repair button.
// evals/run.mjs takes them in with: (await import("./repair-tests.mjs")).register(test, helpers).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

export function register(test, { run, workdir, ok, eq, join, lib, HERE }) {
  const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
  const TEXT_ONLY = ".panel:not(:has(.fig)):not(:has(img)):not(:has(table)) .panel-body li";
  const check = (r, id) => r.json.checks.find((c) => c.id === id);
  const grid = (file) => { const h = readFileSync(file, "utf8"); return { rows: (h.match(/<main class="grid" style="--rows:\s*([^;"]+)/) || [])[1]?.trim(), cols: [...h.matchAll(/<div class="band" style="--cols:\s*([^;"]+)/g)].map((m) => m[1].trim()).join(" | "), scale: (h.match(/<body[^>]*style="[^"]*--scale:\s*([\d.]+)/) || [])[1], order: [...h.matchAll(/<h2>(?:<span class="num">[^<]*<\/span>)?([^<]+)/g)].map((m) => m[1].trim()).join(">") }; };

  // A fitted poster with words added to a list item of a text-only panel until that panel is too tall: by one line
  // (the first word that wraps), or by many. Done in a browser on the page itself, so it holds for any fonts.
  async function overfill(file, { many = false } = {}) {
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const page = await b.newPage({ viewport: { width: 2400, height: 3400 } });
      await page.goto("file://" + file); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
      const out = await page.evaluate(([sel, many]) => {
        const li = document.querySelector(sel); if (!li) return null;
        const over = () => window.poster.check().overflow;
        if (over().length) return { already: true };
        let added = 0;
        while (!over().length && added < 400) { li.append(" and again"); added += 2; }
        if (many) for (let i = 0; i < 60; i++) li.append(" and then some more words after that");
        const o = over();
        return { added, over: o, html: window.poster.savedHtml() };
      }, [TEXT_ONLY, many]);
      ok(out && !out.already && out.over.length, `words were added until a panel no longer fits (${JSON.stringify(out && { added: out.added, over: out.over })})`);
      writeFileSync(file, lib.withPolicy(out.html));
      return out;
    } finally { await b.close(); }
  }

  test("repair: with the layout kept, --repair gives the short row the height it lacks from the nearest row that can spare it, within its limits, and nothing else changes", async () => {
    const d = workdir(), file = join(d, "poster.html");
    run("render.mjs", [file, "--preset", "best", "--json"]);
    const fitted = grid(file);
    const filled = await overfill(file);
    ok(filled.over.every((o) => o.lines <= 2.05), `the panel is at most two lines over (${JSON.stringify(filled.over)})`);
    const edited = sha(file);
    // --layout keep alone is as strict as it was.
    const keep = run("render.mjs", [file, "--layout", "keep", "--json"]);
    eq(keep.code, 1, "exit code with --layout keep");
    eq(sha(file), edited, "--layout keep leaves the poster as it was saved");
    ok(/\(1b\) --layout keep --repair/.test(check(keep, "overflow").detail), "the refusal names --repair among the ways out");
    eq(keep.json.repair, null, "no repair is tried without --repair");
    // With --repair.
    const r = run("render.mjs", [file, "--layout", "keep", "--repair", "--json"]);
    eq(r.code, 0, `exit code with --repair (${check(r, "overflow").detail.slice(0, 200)})`);
    const rep = r.json.repair;
    ok(rep.applied && rep.fits, `the repair was applied: ${JSON.stringify(rep).slice(0, 300)}`);
    ok(rep.moves.length >= 1 && rep.moves.every((v) => v.pctOfPage <= 2), `each boundary moves by at most 2% of the page height: ${JSON.stringify(rep.moves)}`);
    ok(rep.figureLossPct <= 8, `no figure lost more than 8% of its height (${rep.figureLossPct}%)`);
    eq(check(r, "overflow").state, "PASS", "overflow after the repair");
    eq(check(r, "print-size").state, "PASS", `print-size after the repair (${check(r, "print-size").detail})`);
    const after = grid(file);
    eq(after.scale, grid(join(d, "poster.before-repair.html")).scale, "the type scale");
    eq(after.cols, fitted.cols, "the columns of every row");
    eq(after.order, fitted.order, "the order of the panels");
    ok(after.rows !== fitted.rows, "the row heights changed");
    const a = after.rows.split(/\s+/).map(parseFloat), b0 = fitted.rows.split(/\s+/).map(parseFloat);
    eq(a.length, b0.length, "the number of rows");
    ok(a.filter((v, i) => Math.abs(v - b0[i]) > 0.0005).length === 2 * rep.moves.length, `only the rows that took and gave height changed (${fitted.rows} -> ${after.rows})`);
    eq(sha(join(d, "poster.before-repair.html")), edited, "the file as it was is kept beside the poster");
    const text = execFileSync("pdftotext", ["-raw", join(d, "poster.pdf"), "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    ok(text.includes("and again and again"), "the added words are in the PDF");
    const h = run("health.mjs", [file, "--json"]);
    eq(h.json.verdict, "PRINT_READY", `health.mjs after the repair (${h.json.why})`);
    // Again: nothing to do, nothing changes.
    const repaired = sha(file);
    const again = run("render.mjs", [file, "--layout", "keep", "--repair", "--json"]);
    eq(again.json.repair.applied, false, "a second repair does nothing");
    eq(sha(file), repaired, "and the file is the same, byte for byte");
    // Taken back: the kept file restores the state before, which --layout keep refuses as before.
    copyFileSync(join(d, "poster.before-repair.html"), file);
    eq(run("render.mjs", [file, "--layout", "keep", "--json"]).code, 1, "with the earlier file put back, --layout keep refuses again");
  }, ["browser", "poppler"]);

  test("repair: a later repair keeps its own copy of the file, and the earlier copy stays as it was", async () => {
    const d = workdir(), file = join(d, "poster.html"), first = join(d, "poster.before-repair.html"), second = join(d, "poster.before-repair-2.html");
    run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    await overfill(file);
    const edited1 = sha(file);
    const r1 = run("render.mjs", [file, "--layout", "keep", "--repair", "--no-pdf", "--no-png", "--json"]);
    ok(r1.json.repair?.applied, `the first repair was applied (${JSON.stringify(r1.json.repair).slice(0, 200)})`);
    eq(r1.json.repair.before, "poster.before-repair.html", "the first copy's name in the report");
    eq(sha(first), edited1, "the first copy is the file as it was before the first repair");
    // More words, a second repair.
    await overfill(file);
    const edited2 = sha(file);
    const r2 = run("render.mjs", [file, "--layout", "keep", "--repair", "--no-pdf", "--no-png", "--json"]);
    ok(r2.json.repair?.applied, `the second repair was applied (${JSON.stringify(r2.json.repair).slice(0, 300)})`);
    eq(r2.json.repair.before, "poster.before-repair-2.html", "the second copy has its own name");
    eq(sha(second), edited2, "the second copy is the file as it was before the second repair");
    eq(sha(first), edited1, "the first copy was not replaced");
    // The same starting file again: the copy that already holds it is named, and no third file appears.
    copyFileSync(second, file);
    const r3 = run("render.mjs", [file, "--layout", "keep", "--repair", "--no-pdf", "--no-png", "--json"]);
    ok(r3.json.repair?.applied, "the repair from the restored file was applied");
    eq(r3.json.repair.before, "poster.before-repair-2.html", "the copy with the same content is reused");
    ok(!existsSync(join(d, "poster.before-repair-3.html")), "no third copy for the same content");
    eq(sha(first), edited1, "and the first copy is still as it was");
  }, ["browser"]);

  test("repair: more than two lines over is refused with the reason, and nothing is written", async () => {
    const d = workdir(), file = join(d, "poster.html");
    run("render.mjs", [file, "--preset", "best", "--json"]);
    await overfill(file, { many: true });
    const edited = sha(file);
    const r = run("render.mjs", [file, "--layout", "keep", "--repair", "--json"]);
    eq(r.code, 1, "exit code");
    eq(r.json.repair.applied, false, "the repair was not applied");
    ok(/lines too tall, and this repair gives at most 2|more than 2% of the page height/.test(r.json.repair.why), `the reason is a limit: ${r.json.repair.why}`);
    ok(check(r, "overflow").detail.includes("--repair did nothing: "), `the overflow line says so: ${check(r, "overflow").detail.slice(0, 260)}`);
    eq(sha(file), edited, "the poster is as it was saved");
    ok(!existsSync(join(d, "poster.before-repair.html")), "no before-repair copy is left by a repair that did nothing");
    const u = run("render.mjs", [file, "--repair", "--json"]);
    eq(u.code, 2, "--repair without --layout keep is a usage error");
  }, ["browser"]);

  test("repair: the editor's Repair button mends a panel one line over, Undo takes it back, and a wide window has the toolbar and the warning too", async () => {
    const d = workdir(), file = join(d, "poster.html");
    const r0 = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    const px = r0.json.facts.board.px;
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      for (const [name, viewport] of [["a window narrower than the poster", { width: 1400, height: 900 }], ["a window wider than the poster", { width: px[0] + 400, height: 1200 }]]) {
        const page = await b.newPage({ viewport });
        await page.goto("file://" + file + "#tools"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
        const msg = () => page.evaluate(() => document.querySelector(".ap-msg")?.textContent || "");
        const state = () => page.evaluate(() => ({ outlines: document.querySelectorAll(".ap-over").length, disabled: document.querySelector('.ap-tools [data-act="repair"]')?.disabled, rows: document.querySelector("main.grid").style.getPropertyValue("--rows").trim(), scale: document.body.style.getPropertyValue("--scale").trim() }));
        ok(await page.evaluate(() => !!document.querySelector(".ap-tools")), `${name}: the toolbar is there`);
        const s0 = await state();
        eq(s0.disabled, true, `${name}: Repair is not offered while everything fits`);
        await page.click('.ap-tools [data-act="edit"]');
        const item = page.locator(TEXT_ONLY).first();
        await item.click(); await page.keyboard.press("End");
        // Type until the panel no longer fits (the warning appears by itself).
        let typed = 0;
        while (typed < 300 && !/Does not fit/.test(await msg())) { await page.keyboard.insertText(" and again"); typed += 2; await page.waitForTimeout(260); }
        ok(/Does not fit: ".+" is \d+px too tall/.test(await msg()), `${name}: the warning names the panel without a click: "${await msg()}"`);
        ok(/press Repair/.test(await msg()), `${name}: and offers Repair`);
        const s1 = await state();
        ok(s1.outlines >= 1 && s1.disabled === false, `${name}: the panel is outlined and Repair is live (${JSON.stringify(s1)})`);
        await page.click('.ap-tools [data-act="repair"]'); await page.waitForTimeout(300);
        const said = await msg();
        ok(/^Repaired: row \d+ took \d+px \([\d.]+% of the page height\) from row \d+/.test(said), `${name}: Repair says what moved: "${said}"`);
        const s2 = await state();
        ok(s2.outlines === 0 && s2.rows !== s1.rows && s2.scale === s1.scale, `${name}: the outline is gone, the rows changed and the type did not (${JSON.stringify(s2)})`);
        const saved = await page.evaluate(() => window.poster.savedHtml());
        ok(!/ap-over|contenteditable/.test(saved.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "")), `${name}: the saved file carries no outline and no editing attribute`);
        await page.click('.ap-tools [data-act="undo"]'); await page.waitForTimeout(500);
        const s3 = await state();
        ok(s3.rows === s1.rows && s3.outlines >= 1, `${name}: Undo puts the rows back and the warning returns (${JSON.stringify(s3)})`);
        await page.close();
      }
    } finally { await b.close(); }
  }, ["browser"]);

  test("editor: blocks lying over each other measure the same number of pixels in a small window as in a wide one", async () => {
    const d = workdir(), file = join(d, "poster.html");
    const r0 = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    const px = r0.json.facts.board.px;
    // A paragraph pulled up over the one before it, by 40 px of the poster less the gap the panel keeps between blocks.
    let h = readFileSync(file, "utf8"); const k = h.indexOf('class="panel-body">');
    ok(k > 0 && k < h.indexOf("<script"), "the fixture has a panel body");
    h = h.slice(0, k + 19) + `<p style="margin:0;height:60px">Upper block.</p><p style="margin:-40px 0 0;height:60px">Lower block, pulled up.</p>` + h.slice(k + 19);
    writeFileSync(file, h);
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const seen = {};
      for (const [name, viewport] of [["small", { width: 1100, height: 800 }], ["wide", { width: px[0] + 400, height: 1200 }]]) {
        const page = await b.newPage({ viewport });
        await page.goto("file://" + file + "#tools"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
        seen[name] = await page.evaluate(() => ({ overlap: window.poster.measure().overlapPx, zoom: document.querySelector(".poster").getBoundingClientRect().width / document.querySelector(".poster").offsetWidth }));
        await page.close();
      }
      ok(seen.small.zoom < 0.5 && seen.wide.zoom > 0.99, `one window draws the poster small, the other at its own size (${JSON.stringify(seen)})`);
      ok(seen.wide.overlap >= 15 && seen.wide.overlap <= 40, `at its own size the overlap is seen: 40 px less the gap between blocks (${seen.wide.overlap})`);
      ok(Math.abs(seen.small.overlap - seen.wide.overlap) <= 2, `drawn small, the same overlap is reported in the poster's own pixels: ${seen.small.overlap} against ${seen.wide.overlap}`);
    } finally { await b.close(); }
  }, ["browser"]);
}
