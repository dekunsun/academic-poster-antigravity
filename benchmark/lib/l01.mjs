// L0 (static validation) and L1 (deterministic functional evaluation). No browser is needed for these, except
// where a plugin script itself starts one.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { ROOT, boardMm, fixtureHash, listFiles, sha256File, tryJson } from "./common.mjs";

const done = (reasons, metrics = {}, extra = {}) => ({ status: reasons.length ? "fail" : "pass", failure_category: reasons.length ? extra.category || "static" : null, evidence: reasons, metrics, commands: extra.commands || [], limitations: extra.limitations || [] });

/* ---------- L0: the plugin package ---------- */
export function staticPlugin(ctx, s) {
  const P = ctx.P, why = [], metrics = {};
  const need = (c, m) => { if (!c) why.push(m); };
  if (s.what === "manifest") {
    const m = tryJson(join(P.plugin, "plugin.json")); need(m, "plugin.json does not parse");
    if (m) {
      for (const k of ["$schema", "name", "displayName", "description", "version", "logo", "author", "license"]) need(m[k], `plugin.json lacks ${k}`);
      need(/^[a-z][a-z0-9-]*$/.test(m.name || ""), "name is not a lower-case identifier"); need(/^\d+\.\d+\.\d+$/.test(m.version || ""), "version is not MAJOR.MINOR.PATCH");
      need(m.logo && !/^https?:/.test(m.logo) && existsSync(join(P.plugin, m.logo)), "logo is not a local file that exists");
      need(Array.isArray(m.suggestedPrompts) && m.suggestedPrompts.length > 0, "no suggested prompts");
      need((m.description || "").length <= 200, `description is ${m.description?.length} characters`);
      metrics.version = m.version; metrics.fields = Object.keys(m);
    }
  } else if (s.what === "package") {
    const names = readdirSync(P.plugin);
    for (const bad of ["mcp_config.json", ".mcp.json", "agents", "hooks", "hooks.json", "rules", "package.json", "node_modules"]) need(!names.includes(bad), `${bad} is in the package (skills-only is the stated design)`);
    need(readdirSync(join(P.plugin, "skills")).length === 1, "more than one skill");
    const files = listFiles(P.plugin), bytes = files.reduce((t, f) => t + statSync(join(P.plugin, f)).size, 0);
    metrics.files = files.length; metrics.bytes = bytes;
    need(files.length <= 100, `${files.length} files (the upload limit seen in the product UI is 100)`); need(bytes <= 2 * 1024 * 1024, `${bytes} bytes (the upload limit seen in the product UI is 2 MiB)`);
  } else if (s.what === "skill") {
    const text = readFileSync(join(P.skill, "SKILL.md"), "utf8"), m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    need(m, "SKILL.md has no frontmatter");
    if (m) {
      need(/^name: academic-poster$/m.test(m[1]), "frontmatter name"); need(/^description: .{40,}/m.test(m[1]), "frontmatter description");
      metrics.body_bytes = Buffer.byteLength(m[2]);
      for (const [, link] of m[2].matchAll(/\]\(((?:references|assets|scripts)\/[^)#\s]+)\)/g)) need(existsSync(join(P.skill, link)), `SKILL.md links to a missing file: ${link}`);
      for (const [, sc] of m[2].matchAll(/scripts\/([a-z]+\.mjs)/g)) need(existsSync(join(P.scripts, sc)), `SKILL.md names a missing script: ${sc}`);
      need(!/ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1/.test(m[2].replace(/Do not\s+set `ACADEMIC_POSTER_ALLOW_UNSANDBOXED`[^.]*\./, "")), "SKILL.md tells the agent to turn the sandbox off");
    }
  } else if (s.what === "scripts") {
    const scripts = readdirSync(P.scripts).filter((f) => f.endsWith(".mjs")); metrics.scripts = scripts;
    for (const f of scripts) {
      const r = spawnSync(process.execPath, ["--check", join(P.scripts, f)], { encoding: "utf8" });
      need(r.status === 0, `${f} does not parse: ${(r.stderr || "").split("\n").find((l) => /Error/.test(l)) || ""}`);
      const src = readFileSync(join(P.scripts, f), "utf8");
      need(!/from\s+["']node:(http|https|net|dgram|tls|dns)["']|\bfetch\s*\(|XMLHttpRequest|WebSocket\(/.test(src), `${f} uses a network API`);
    }
  } else if (s.what === "template") {
    const t = readFileSync(P.template, "utf8"), script = t.match(/<script id="poster-script">([\s\S]*?)<\/script>/);
    need(script, "the template has no poster script");
    const policy = (t.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || "";
    need(/default-src 'none'/.test(policy), "the template's policy does not start from default-src 'none'");
    if (script) { const hash = createHash("sha256").update(script[1], "utf8").digest("base64"); need(policy.includes(`'sha256-${hash}'`), "the policy's script hash is not the hash of the template's script"); }
    need(!/(?:src|href)\s*=\s*["']https?:/i.test(t.replace(/<!--[\s\S]*?-->/g, "")), "the template loads something from the web");
    need(!/@import|url\(\s*["']?https?:/i.test(t), "the template's CSS loads something from the web");
    metrics.bytes = t.length; metrics.scripts = (t.match(/<script\b/g) || []).length;
    need(metrics.scripts === 1, `${metrics.scripts} script elements`);
  } else if (s.what === "references") {
    for (const f of readdirSync(join(P.skill, "references"))) {
      const t = readFileSync(join(P.skill, "references", f), "utf8");
      for (const [, sc] of t.matchAll(/\b([a-z]+\.mjs)\b/g)) need(existsSync(join(P.scripts, sc)), `${f} names a missing script: ${sc}`);
      // Every option a reference shows for render.mjs must be one render.mjs knows.
      const usage = readFileSync(join(P.scripts, "render.mjs"), "utf8");
      for (const [, opt] of t.matchAll(/render\.mjs[^\n`]*?(--[a-z][a-z-]+)/g)) need(usage.includes(`${opt}`), `${f} shows render.mjs ${opt}, which render.mjs does not mention`);
    }
  }
  return done(why, metrics, { category: `static-plugin:${s.what}` });
}

/* ---------- L0: one fixture ---------- */
export function staticFixture(ctx, s) {
  const dir = join(ctx.fixtures, s.case_id), c = ctx.cases.get(s.case_id), why = [], metrics = {};
  const need = (cond, m) => { if (!cond) why.push(m); };
  need(fixtureHash(dir) === c.source_hash, "the fixture's files do not match the source hash in case.json (rebuild with tools/make-fixtures.mjs)");
  for (const k of ["id", "category_id", "category", "title", "hard", "expected", "source_hash", "native_board", "panels"]) need(c[k] !== undefined, `case.json lacks ${k}`);
  need(c.synthetic === true, "the case is not marked synthetic");
  need(boardMm(c.native_board), `unknown board ${c.native_board}`);
  const html = readFileSync(join(dir, "poster.html"), "utf8");
  need(/<script id="poster-script">/.test(html) && /<meta name="generator" content="academic-poster/.test(html), "poster.html was not made from the plugin's template");
  if (!c.tags.includes("placeholder-text")) need(!/Replace with|The title states the main finding/.test(html), "template placeholder text is still in the poster");
  const claims = tryJson(join(dir, "claims.json")); need(claims && Array.isArray(claims.claims), "claims.json does not parse");
  const ids = new Set((claims?.claims || []).map((x) => x.id)), used = [...html.matchAll(/data-claim="([^"]+)"/g)].map((m) => m[1]);
  metrics.claims = ids.size; metrics.bound_numbers = used.length; metrics.panels = c.panels.length;
  for (const id of new Set(used)) need(ids.has(id), `the poster binds ${id}, which is not in claims.json`);
  const root = join(dir, claims?.sources?.root || "source");
  const expectMissingSource = c.tags.includes("missing-source");
  for (const k of claims?.claims || []) if (k.source?.file) { const there = existsSync(join(root, k.source.file)); if (expectMissingSource) need(!there, `${k.source.file} exists, but this case is about a missing source`); else need(there, `claim ${k.id} cites ${k.source.file}, which is not in the fixture`); }
  const imgs = [...html.slice(html.indexOf("<body")).matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
  metrics.images = imgs.length;
  const defect = c.defect || "";
  for (const src of imgs) {
    if (/^https?:/.test(src)) { need(c.tags.includes("remote"), `remote image ${src} in a case that is not about remote images`); continue; }
    const there = existsSync(join(dir, src));
    if (!there) need(/missing/.test(defect), `${src} is missing`);
  }
  const manifest = tryJson(join(dir, "fig", "figures.json"));
  if (imgs.some((x) => x.startsWith("fig/"))) need(manifest, "fig/figures.json is missing");
  // Safe to publish: the only web addresses in a fixture are placeholders that cannot resolve.
  for (const f of listFiles(dir)) {
    if (/\.(png|jpg)$/.test(f)) continue;
    const t = readFileSync(join(dir, f), "utf8"), body = f === "poster.html" ? t.slice(t.indexOf("<body"), t.indexOf('<script id="poster-script">')) : t;
    for (const [url] of body.matchAll(/https?:\/\/[^\s"'<>)]+/g)) need(/^https?:\/\/(example\.invalid|www\.w3\.org)\b/.test(url), `${f} holds a web address: ${url}`);
  }
  metrics.bytes = listFiles(dir).reduce((t, f) => t + statSync(join(dir, f)).size, 0);
  return done(why, metrics, { category: "fixture-integrity" });
}

/* ---------- L1: claims.mjs on a fixed input ---------- */
const plainText = (s) => String(s).normalize("NFC").replace(/[*_`|\\]/g, " ").replace(/[\u2212\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
function ledgerIndependent(dir) {
  // A plain re-check of the ledger that shares no code with claims.mjs: the file is there, the quote is in it, and
  // the digits of the value are in the quote.
  const claims = tryJson(join(dir, "claims.json")), out = { checked: 0, problems: [] };
  if (!claims) return out;
  const root = join(dir, claims.sources?.root || "source");
  for (const k of claims.claims) {
    if (!k.source) continue; out.checked++;
    const f = join(root, k.source.file);
    if (!existsSync(f)) { out.problems.push({ id: k.id, problem: "source file missing" }); continue; }
    const text = plainText(readFileSync(f, "utf8")), quote = plainText(k.source.quote);
    if (!text.includes(quote)) { out.problems.push({ id: k.id, problem: "quote not in the source file" }); continue; }
    const digits = (String(k.value).match(/\d+(?:[.,]\d+)*/g) || []).map((d) => d.replace(/,/g, ""));
    const qd = quote.replace(/(\d),(?=\d{3})/g, "$1");
    for (const d of digits) if (!qd.includes(d)) out.problems.push({ id: k.id, problem: `${d} is not in the quote` });
  }
  return out;
}
export async function claimsCase(ctx, s) {
  const dir = join(ctx.fixtures, s.case_id), c = ctx.cases.get(s.case_id), exp = c.expected, why = [];
  const r = await ctx.script("claims.mjs", ["poster.html", "--json"], { cwd: dir });
  if (!r.json) return { status: "error", failure_category: "plugin-crash", evidence: [`claims.mjs printed no JSON (exit ${r.code}): ${(r.err || "").trim().split("\n").slice(-1)[0]}`], metrics: {}, commands: [r.cmd] };
  const st = Object.fromEntries(r.json.checks.map((k) => [k.id, k.state])), codes = [...new Set((r.json.items || []).filter((i) => i.state !== "PASS").map((i) => i.code))];
  const want = { evidence: "PASS", qualifiers: "PASS" };
  if (exp.verdict === "needs_repair") for (const id of exp.failing) if (id in want) want[id] = "FAIL";
  if (exp.verdict === "draft") want.evidence = "NOT_VERIFIED";
  Object.assign(want, exp.claim_states || {});
  for (const id of Object.keys(want)) if (st[id] !== want[id]) why.push(`${id} is ${st[id]}, expected ${want[id]}: ${r.json.checks.find((k) => k.id === id)?.detail?.slice(0, 240)}`);
  for (const code of exp.claim_codes || []) if (!codes.includes(code)) why.push(`expected the code ${code}; got ${codes.join(", ") || "none"}`);
  const wantExit = Object.values(want).includes("FAIL") ? 1 : Object.values(want).includes("NOT_VERIFIED") ? 3 : 0;
  if (r.code !== wantExit) why.push(`exit code ${r.code}, expected ${wantExit}`);
  const ind = ledgerIndependent(dir);
  // The benchmark's plain re-check against the plugin's: a ledger problem the plugin did not report is a false pass.
  if (st.evidence === "PASS" && ind.problems.length) why.push(`claims.mjs passed the evidence, but a plain re-check finds: ${JSON.stringify(ind.problems.slice(0, 3))}`);
  const cat = !why.length ? null : st.evidence === "FAIL" && want.evidence === "PASS" ? "evidence-false-fail" : st.evidence === "PASS" && want.evidence !== "PASS" ? "evidence-false-pass" : "claims-unexpected";
  return { status: why.length ? "fail" : "pass", failure_category: cat, evidence: why, commands: [r.cmd], limitations: [],
    metrics: { states: st, codes, counts: r.json.counts, exit: r.code, human_review_items: r.json.humanReview?.length ?? null, independent: { checked: ind.checked, problems: ind.problems.slice(0, 6) }, ms: r.ms } };
}

export async function provenanceCase(ctx, s) {
  const dir = join(ctx.fixtures, s.case_id), c = ctx.cases.get(s.case_id), why = [];
  const r = await ctx.script("figures.mjs", ["--check", "poster.html", "--json"], { cwd: dir });
  if (!r.json) return { status: "error", failure_category: "plugin-crash", evidence: [`figures.mjs --check printed no JSON (exit ${r.code})`], metrics: {}, commands: [r.cmd] };
  const want = c.expected.verdict === "needs_repair" && c.expected.failing.includes("figure-provenance") ? "FAIL" : "PASS";
  if (r.json.state !== want) why.push(`figure-provenance is ${r.json.state}, expected ${want}: ${r.json.detail}`);
  // Independent: every figure image is a local file whose SHA-256 is the one recorded.
  const html = readFileSync(join(dir, "poster.html"), "utf8"), man = tryJson(join(dir, "fig", "figures.json"));
  const rec = new Map((man?.figures || []).map((f) => [f.file, f.sha256])), mine = [];
  for (const m of html.slice(html.indexOf("<body")).matchAll(/<figure\b[^>]*class="[^"]*\bfig\b[\s\S]*?<\/figure>/g)) for (const im of m[0].matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) {
    const src = im[1], f = join(dir, src);
    mine.push({ src, ok: !/^(https?:|data:)/.test(src) && existsSync(f) && rec.get(src.replace(/^fig\//, "")) === sha256File(f) });
  }
  const mineState = mine.every((x) => x.ok) ? "PASS" : "FAIL";
  if (mineState !== r.json.state) why.push(`figures.mjs says ${r.json.state}; hashing the files again says ${mineState} (${mine.filter((x) => !x.ok).map((x) => x.src).join(", ")})`);
  return { status: why.length ? "fail" : "pass", failure_category: why.length ? (r.json.state === "PASS" ? "provenance-false-pass" : "provenance-unexpected") : null, evidence: why, commands: [r.cmd], limitations: [],
    metrics: { state: r.json.state, figures: mine.length, independent_state: mineState, exit: r.code } };
}

/* ---------- L1: mutation ---------- */
// Small, single changes to a poster that passes. Each one is a real mistake an agent or a person can make; the
// evidence check must notice every one of them.
export async function mutationCase(ctx, s) {
  const src = join(ctx.fixtures, s.case_id), base = join(ctx.tmp, s.id); cpSync(src, base, { recursive: true });
  const html = readFileSync(join(base, "poster.html"), "utf8"), claims = tryJson(join(base, "claims.json"));
  const bound = [...html.matchAll(/(<span[^>]*\bdata-claim="([^"]+)"[^>]*>)([^<]*)(<\/span>)/g)];
  const mutants = [];
  const bump = (t) => t.replace(/\d(?=\D*$)/, (d) => (d === "9" ? "1" : String(+d + 1)));
  const pickEvery = (arr, n) => arr.filter((_, i) => i % Math.max(1, Math.ceil(arr.length / n)) === 0).slice(0, n);
  for (const m of pickEvery(bound, 6)) mutants.push({ kind: "digit-changed-on-poster", id: m[2], html: html.slice(0, m.index) + m[1] + bump(m[3]) + m[4] + html.slice(m.index + m[0].length) });
  for (const m of pickEvery(bound.filter((x) => !/stat-value/.test(x[1])), 3)) mutants.push({ kind: "claim-unwrapped", id: m[2], html: html.slice(0, m.index) + m[3] + html.slice(m.index + m[0].length) });
  for (const m of pickEvery(bound.filter((x) => /^[\d.,]+%?$/.test(x[3]) && !/stat-value/.test(x[1])), 2)) mutants.push({ kind: "sign-added", id: m[2], html: html.slice(0, m.index) + m[1] + "−" + m[3] + m[4] + html.slice(m.index + m[0].length) });
  for (const m of pickEvery(bound.filter((x) => /%$/.test(x[3])), 2)) mutants.push({ kind: "percent-dropped", id: m[2], html: html.slice(0, m.index) + m[1] + m[3].replace(/%$/, "") + m[4] + html.slice(m.index + m[0].length) });
  { const at = html.indexOf("</li>"); if (at > 0) mutants.push({ kind: "new-number-in-text", id: null, html: html.slice(0, at) + " (n = 57)" + html.slice(at) }); }
  // Changes to the ledger and the source, with the poster untouched.
  const verified = (claims?.claims || []).filter((k) => k.status === "Verified" && k.source);
  for (const k of pickEvery(verified, 3)) { const c2 = structuredClone(claims); const t = c2.claims.find((x) => x.id === k.id); t.source.quote = bump(t.source.quote); mutants.push({ kind: "quote-altered", id: k.id, claims: c2 }); }
  for (const k of pickEvery(verified.filter((x) => x.source.cell > 1), 2)) { const c2 = structuredClone(claims); c2.claims.find((x) => x.id === k.id).source.cell -= 1; mutants.push({ kind: "wrong-table-cell", id: k.id, claims: c2 }); }
  for (const k of pickEvery((claims?.claims || []).filter((x) => x.status === "Derived"), 1)) { const c2 = structuredClone(claims); c2.claims.find((x) => x.id === k.id).derived.formula = c2.claims.find((x) => x.id === k.id).derived.formula.replace(/[-/]/, "+"); mutants.push({ kind: "formula-altered", id: k.id, claims: c2 }); }
  for (const k of pickEvery(verified, 1)) { const c2 = structuredClone(claims); c2.claims = c2.claims.filter((x) => x.id !== k.id); mutants.push({ kind: "claim-removed-from-ledger", id: k.id, claims: c2 }); }
  const survived = [], byKind = {};
  for (const [i, mu] of mutants.entries()) {
    writeFileSync(join(base, "poster.html"), mu.html || html); writeFileSync(join(base, "claims.json"), JSON.stringify(mu.claims || claims));
    const r = await ctx.script("claims.mjs", ["poster.html", "--json"], { cwd: base });
    const caught = r.code === 1 || (r.code === 3 && mu.kind === "claim-removed-from-ledger");
    byKind[mu.kind] = byKind[mu.kind] || { made: 0, caught: 0 }; byKind[mu.kind].made++; if (caught) byKind[mu.kind].caught++;
    if (!caught) survived.push({ n: i, kind: mu.kind, id: mu.id, exit: r.code, states: r.json?.checks?.map((k) => `${k.id}:${k.state}`).join(" ") });
  }
  rmSync(base, { recursive: true, force: true });
  return { status: survived.length ? "fail" : "pass", failure_category: survived.length ? "evidence-false-pass" : null, commands: ["node scripts/claims.mjs poster.html --json (once per mutant)"], limitations: ["Mutants are single edits; combinations are not tried."],
    evidence: survived.map((x) => `a ${x.kind} mutant of ${x.id || "the text"} was not caught (exit ${x.exit}; ${x.states})`), metrics: { mutants: mutants.length, caught: mutants.length - survived.length, by_kind: byKind, survived } };
}

/* ---------- L1: render.mjs new, and the other small functions ---------- */
export async function renderNew(ctx, s) {
  const dir = join(ctx.tmp, s.id); mkdirSync(dir, { recursive: true });
  const r = await ctx.script("render.mjs", ["new", "p.html", "--size", s.board], { cwd: dir }), why = [];
  if (r.code !== 0) why.push(`exit ${r.code}: ${r.err.trim()}`);
  const html = existsSync(join(dir, "p.html")) ? readFileSync(join(dir, "p.html"), "utf8") : "";
  if (!html.includes(`data-board="${s.board}"`)) why.push("data-board was not set to the requested board");
  if (!/Content-Security-Policy/.test(html)) why.push("no Content-Security-Policy in the new poster");
  return done(why, { bytes: html.length, exit: r.code }, { category: "render-new", commands: [r.cmd] });
}

export async function functionCase(ctx, s) {
  const dir = join(ctx.tmp, s.id); mkdirSync(dir, { recursive: true });
  const why = [], metrics = {}, cmds = [];
  const need = (c, m) => { if (!c) why.push(m); };
  const run = async (script, args, o = {}) => { const r = await ctx.script(script, args, { cwd: dir, ...o }); cmds.push(r.cmd); return r; };
  const fx = (id) => { const d = join(dir, id); cpSync(join(ctx.fixtures, id), d, { recursive: true }); return d; };
  if (s.what === "new-bad-board") {
    const r = await run("render.mjs", ["new", "p.html", "--size", "huge"]); need(r.code === 2 && !existsSync(join(dir, "p.html")), `an unknown board gave exit ${r.code}`);
    const r2 = await run("render.mjs", ["new", "q.html", "--size", "0x0cm"]); metrics.zero_board_exit = r2.code; need(r2.code === 2, `a 0 x 0 cm board was accepted (exit ${r2.code})`);
  } else if (s.what === "new-no-overwrite") {
    await run("render.mjs", ["new", "p.html"]); writeFileSync(join(dir, "p.html"), "mine");
    const r = await run("render.mjs", ["new", "p.html"]); need(r.code === 2 && readFileSync(join(dir, "p.html"), "utf8") === "mine", "an existing file was replaced without --force");
  } else if (s.what === "round-4-refused") {
    const d = fx("AP-012-a"); const r = await ctx.script("render.mjs", ["poster.html", "--round", "4", "--json"], { cwd: d }); cmds.push(r.cmd);
    need(r.code === 1 && r.json?.verdict === "STOP_AFTER_3_ROUNDS", `round 4: exit ${r.code}, verdict ${r.json?.verdict}`); need(!existsSync(join(d, "poster.pdf")), "round 4 wrote a PDF");
  } else if (s.what === "no-browser") {
    const d = fx("AP-012-a"), before = sha256File(join(d, "poster.html"));
    const r = await ctx.script("render.mjs", ["poster.html", "--no-playwright", "--json"], { cwd: d }); cmds.push(r.cmd);
    const states = Object.fromEntries((r.json?.checks || []).map((k) => [k.id, k.state]));
    metrics.exit = r.code; metrics.states = states;
    need(r.code === 3, `with no browser the exit code is ${r.code}, expected 3`);
    for (const id of ["overflow", "images", "fonts", "print-size", "figure-size"]) need(states[id] === "NOT_VERIFIED", `${id} is ${states[id]} with no browser`);
    need(sha256File(join(d, "poster.html")) === before && !existsSync(join(d, "poster.pdf")), "files were written or changed with no browser");
  } else if (s.what === "settings") {
    const env = { ACADEMIC_POSTER_SETTINGS: join(dir, "cfg", "style.json") };
    const a = await run("settings.mjs", ["save", "--size", "A0-portrait", "--colour", "#0e5560"], { env }); const b = await run("settings.mjs", ["show", "--json"], { env });
    const got = b.json?.settings || b.json || {};
    need(a.code === 0 && got.size === "A0-portrait" && /0e5560/i.test(JSON.stringify(got)), `saved settings did not come back: ${b.out.slice(0, 200)}`);
    const bad = await run("settings.mjs", ["save", "--size", "nonsense"], { env }); need(bad.code === 2, `an unknown board was saved (exit ${bad.code})`);
    const c = await run("settings.mjs", ["forget"], { env }); const d2 = await run("settings.mjs", ["show", "--json"], { env });
    need(c.code === 0 && !(d2.json?.settings || d2.json || {}).size, "forget did not clear the settings");
    need(existsSync(join(dir, "cfg")) && listFiles(dir).every((f) => f.startsWith("cfg/")), "settings were written outside the settings file");
  } else if (s.what === "health-before-render") {
    const d = fx("AP-012-a"); const r = await ctx.script("health.mjs", ["poster.html", "--json"], { cwd: d }); cmds.push(r.cmd);
    metrics.verdict = r.json?.verdict; metrics.coverage = r.json?.coverage;
    need(r.json?.verdict === "DRAFT" && r.code === 3, `before any PDF exists health.mjs says ${r.json?.verdict} (exit ${r.code})`);
    need((r.json?.checks || []).find((k) => k.id === "print-size")?.state === "NOT_VERIFIED", "print-size is not NOT_VERIFIED before a PDF exists");
    need(readdirSync(d).filter((f) => /\.pdf$|preview|report/.test(f)).length === 0, "health.mjs wrote files");
  } else if (s.what === "figures-files") {
    const d = fx("AP-004-a"); const ins = readdirSync(join(d, "source", "figures")).sort().map((f) => `source/figures/${f}`);
    const r = await ctx.script("figures.mjs", [...ins, "--out", "fig2", "--json"], { cwd: d }); cmds.push(r.cmd);
    const man = tryJson(join(d, "fig2", "figures.json")); metrics.figures = man?.figures?.length;
    need(r.code === 0 && man?.figures?.length === ins.length, `figures.mjs recorded ${man?.figures?.length} of ${ins.length} files`);
    for (const f of man?.figures || []) need(f.sha256 === sha256File(join(d, "fig2", f.file)) && f.sha256 === sha256File(join(d, "source", "figures", f.origin.file.split("/").pop())), `${f.file}: recorded hash differs from the file or its source`);
  } else if (s.what === "figures-workspace") {
    const d = fx("AP-003-b"); const r = await ctx.script("figures.mjs", ["source", "--out", "figw", "--json"], { cwd: d }); cmds.push(r.cmd);
    const man = tryJson(join(d, "figw", "figures.json")); metrics.figures = man?.figures?.map((f) => f.origin?.file);
    const there = listFiles(join(d, "source")).filter((f) => /\.(svg|png)$/.test(f));
    metrics.in_workspace = there; metrics.sizes = there.map((f) => statSync(join(d, "source", f)).size);
    need(r.code === 0, `exit ${r.code}`);
    need((man?.figures || []).length === there.length, `the workspace holds ${there.length} figure file(s); figures.mjs collected ${(man?.figures || []).length}`);
  } else if (s.what === "figures-latex") {
    const d = fx("AP-001-b"); const r = await ctx.script("figures.mjs", ["source", "--out", "figl", "--json"], { cwd: d }); cmds.push(r.cmd);
    const man = tryJson(join(d, "figl", "figures.json")); metrics.figures = man?.figures?.map((f) => ({ file: f.file, kind: f.kind, origin: f.origin?.file }));
    need(r.code === 0 && (man?.figures || []).some((f) => /parity/.test(f.file || "") && existsSync(join(d, "figl", f.file))), `the figure named by \\includegraphics{figures/parity} was not followed: ${JSON.stringify(metrics.figures)} ${(r.err || "").slice(0, 200)}`);
  } else if (s.what === "style-from-pdf") {
    const pdf = join(ROOT, "examples", "bioevidencebench", "poster.pdf");
    if (!existsSync(pdf)) return { status: "skipped", failure_category: null, evidence: ["examples/bioevidencebench/poster.pdf is not in this checkout"], metrics: {}, commands: [] };
    const r = await run("style.mjs", [pdf, "--json"]); metrics.exit = r.code; metrics.keys = r.json ? Object.keys(r.json) : null;
    need(r.code === 0 && r.json, `style.mjs exit ${r.code}: ${(r.err || "").trim().split("\n").slice(-1)[0]}`);
  } else if (s.what === "help-all") {
    for (const f of readdirSync(ctx.P.scripts).filter((x) => x.endsWith(".mjs") && x !== "lib.mjs")) { const r = await run(f, ["--help"]); need(r.code === 0 && /usage/i.test(r.out), `${f} --help: exit ${r.code}`); }
  }
  void resolve; void dirname;
  return done(why, metrics, { category: `function:${s.what}`, commands: cmds });
}
