#!/usr/bin/env node
// Write benchmark/scenarios.json: every scenario the runner executes, expanded from the fixtures by rule.
// Nothing is expanded blindly; each rule below says why the combination means something.
//
//   node benchmark/tools/make-scenarios.mjs
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BENCH, FIXTURES, SCHEMA_VERSION, BENCHMARK_NAME, readJson, boardMm } from "../lib/common.mjs";

const cases = readdirSync(FIXTURES).filter((d) => /^AP-\d{3}-[a-z]$/.test(d)).sort().map((d) => readJson(join(FIXTURES, d, "case.json")));
const BOARDS = ["A0-portrait", "A0-landscape", "A1-portrait", "A1-landscape", "36x48in", "48x36in", "140x90cm", "42x42in"];
const landscape = (b) => { const [w, h] = boardMm(b); return w > h * 1.05; };
const portrait = (b) => { const [w, h] = boardMm(b); return h > w * 1.05; };
const LAYOUTS = {
  best: { args: ["--preset", "best"], keepsOrder: true },
  auto: { args: [], keepsOrder: true },
  "columns-2": { args: ["--preset", "columns-2"], keepsOrder: true },
  "columns-3": { args: ["--preset", "columns-3"], keepsOrder: true },
  rows: { args: ["--layout", "rows"], keepsOrder: true, keepsColumns: true },
  keep: { args: ["--layout", "keep"], keepsOrder: true, keepsTracks: true },
  "grid-4": { args: ["--layout", "rows"], keepsOrder: true, keepsColumns: true, pregrid: 4 },
  story: { args: ["--preset", "story"], keepsOrder: true },
  hero: { args: ["--preset", "hero"], keepsOrder: true },
  "results-first": { args: ["--preset", "results-first"], keepsOrder: true },
  "side-by-side": { args: ["--preset", "side-by-side"], keepsOrder: true },
  "figure-led": { args: ["--preset", "figure-led"], keepsOrder: true },
};
// Posters taken to every board: one or two per task category that has a well-formed case, chosen for variety of
// content (figures of odd shapes, tables, mathematics, Chinese, many panels).
const RESIZE = ["AP-001-a", "AP-006-a", "AP-001-d", "AP-003-b", "AP-004-a", "AP-004-b", "AP-004-c", "AP-004-d", "AP-005-a", "AP-005-c", "AP-007-a", "AP-007-b", "AP-011-b", "AP-012-a"];
const out = [];
const add = (s) => { if (out.some((o) => o.id === s.id)) throw new Error(`duplicate scenario ${s.id}`); out.push(s); };
const mustFail = (c) => c.expected.verdict === "needs_repair" || c.expected.verdict === "not_print_ready";

/* ---------- L0: static validation ---------- */
for (const k of ["manifest", "package", "skill", "scripts", "template", "references"]) add({ id: `L0-plugin-${k}`, level: "L0", kind: "static-plugin", what: k });
for (const c of cases) add({ id: `L0-fixture-${c.id}`, level: "L0", kind: "static-fixture", case_id: c.id });

/* ---------- L1: deterministic functions ---------- */
for (const c of cases) add({ id: `L1-claims-${c.id}`, level: "L1", kind: "claims", case_id: c.id });
for (const c of cases) if (Object.keys(c.figure_lettering).length || /figure|image|remote/i.test(c.defect || "")) add({ id: `L1-provenance-${c.id}`, level: "L1", kind: "provenance", case_id: c.id });
// Mutation: on posters that pass, change shown numbers, unwrap claims and alter the source; every change must be caught.
for (const c of cases) if (c.expected.verdict === "print_ready" && !c.expected.harness_fails) add({ id: `L1-mutation-${c.id}`, level: "L1", kind: "claims-mutation", case_id: c.id });
for (const b of [...BOARDS, "72x48in", "1000x700mm"]) add({ id: `L1-new-${b}`, level: "L1", kind: "render-new", board: b });
for (const k of ["new-bad-board", "new-no-overwrite", "round-4-refused", "no-browser", "settings", "health-before-render", "figures-files", "figures-workspace", "figures-latex", "style-from-pdf", "help-all"]) add({ id: `L1-${k}`, level: "L1", kind: "function", what: k });

/* ---------- L2: rendered artifacts ---------- */
// A board other than the fixture's own is set on the file (data-board), as an agent edits it. The --size option,
// documented as an override for one render, is exercised by its own scenarios further down.
const render = (c, board, layout, extra = {}) => add({ id: `L2-render-${c.id}-${board}-${layout}`, level: "L2", kind: "render", case_id: c.id, board, layout, args: LAYOUTS[layout].args, ...Object.fromEntries(Object.entries(LAYOUTS[layout]).filter(([k]) => k !== "args")), native: board === c.native_board, via: board === c.native_board ? "native" : "attribute", ...extra });
for (const c of cases) {
  const nb = c.native_board;
  // The two ways an agent first renders a poster: the skill's default and --preset best.
  render(c, nb, "best"); render(c, nb, "auto");
  // A named column preset that suits the board's orientation.
  render(c, nb, landscape(nb) ? "columns-3" : "columns-2");
  if (mustFail(c)) {
    // A defect must be caught whatever the board: one more board of the other orientation.
    render(c, landscape(nb) ? "A0-portrait" : "A0-landscape", "best");
    continue;
  }
  // "The venue changed its board size": well-formed posters go to every other board with the layout chosen afresh.
  if (RESIZE.includes(c.id)) for (const b of BOARDS) if (b !== nb) render(c, b, "best");
}
const byId = (id) => cases.find((c) => c.id === id);
// A grid the author set by hand: kept exactly, and with only row heights fitted.
render(byId("AP-011-a"), "A1-portrait", "keep"); render(byId("AP-011-a"), "A1-portrait", "rows");
// Four columns on wide boards, for posters with eight or nine panels.
for (const id of ["AP-012-e", "AP-011-b", "AP-001-a"]) for (const b of ["A0-landscape", "48x36in", "140x90cm"]) render(byId(id), b, "grid-4");
// Keeping the author's columns on table and figure posters.
for (const id of ["AP-005-a", "AP-005-b", "AP-004-d", "AP-007-b"]) render(byId(id), byId(id).native_board, "rows");
// The story presets: the reference says every preset keeps the panels in the order they were written.
for (const id of ["AP-001-a", "AP-004-a", "AP-011-b"]) for (const l of ["story", "hero", "results-first", "side-by-side"]) render(byId(id), byId(id).native_board, l);
for (const id of ["AP-004-b", "AP-004-c", "AP-004-a"]) render(byId(id), byId(id).native_board, "figure-led");
// Columns against the grain: three columns on portrait, two on landscape.
for (const id of ["AP-001-a", "AP-007-a", "AP-005-a"]) render(byId(id), byId(id).native_board, "columns-3");
for (const id of ["AP-001-b", "AP-004-a", "AP-007-b"]) render(byId(id), byId(id).native_board, "columns-2");

// "render.mjs --size <board>" on a poster made for another board: every other board, default layout.
for (const id of ["AP-001-a", "AP-012-a", "AP-004-d", "AP-001-e", "AP-006-c", "AP-007-b"]) for (const b of BOARDS) if (b !== byId(id).native_board)
  add({ id: `L2-size-option-${id}-${b}`, level: "L2", kind: "render", case_id: id, board: b, layout: "auto", args: [], keepsOrder: true, native: false, via: "size-option" });

// Repeated runs: the same input three times, then again on its own output.
for (const id of ["AP-001-a", "AP-001-b", "AP-001-c", "AP-001-d", "AP-001-e", "AP-002-a", "AP-003-b", "AP-004-a", "AP-004-b", "AP-004-c", "AP-004-d", "AP-005-a", "AP-005-c", "AP-006-b", "AP-007-a", "AP-007-b", "AP-009-a", "AP-011-a", "AP-011-b", "AP-012-a", "AP-012-e"]) add({ id: `L2-stability-${id}`, level: "L2", kind: "stability", case_id: id, board: byId(id).native_board });
for (const [id, b] of [["AP-001-a", "48x36in"], ["AP-004-a", "A1-portrait"], ["AP-007-b", "36x48in"], ["AP-012-a", "A0-landscape"]]) add({ id: `L2-stability-${id}-${b}`, level: "L2", kind: "stability", case_id: id, board: b });

// Editing in the browser with the poster's own toolbar.
// On four portrait cases (AP-001-a, AP-004-b, AP-006-a, AP-011-a), typing " Checked twice." wraps an extra line
// and overflows the fitted panel: --layout keep must strictly refuse the spilling edit, name overflow, and preserve
// the saved poster.html and prior poster.pdf byte-for-byte.
const EDIT_KEEP_SPILLS = new Set(["AP-001-a", "AP-004-b", "AP-006-a", "AP-011-a"]);
for (const id of ["AP-012-a", "AP-001-a", "AP-006-a", "AP-004-b", "AP-005-a", "AP-007-a", "AP-007-b", "AP-011-a"])
  add({ id: `L2-edit-text-${id}`, level: "L2", kind: "edit", edit: "text", case_id: id, board: byId(id).native_board, ...(EDIT_KEEP_SPILLS.has(id) ? { expect_keep_refusal: "overflow" } : {}) });
for (const id of ["AP-012-a", "AP-001-a", "AP-007-a"]) { add({ id: `L2-edit-stat-${id}`, level: "L2", edit: "stat-number", kind: "edit", case_id: id, board: byId(id).native_board }); add({ id: `L2-edit-inline-${id}`, level: "L2", kind: "edit", edit: "inline-number", case_id: id, board: byId(id).native_board }); }
for (const id of ["AP-012-a", "AP-004-a"]) add({ id: `L2-edit-noop-${id}`, level: "L2", kind: "edit", edit: "none", case_id: id, board: byId(id).native_board });

// Export options and what happens to the files.
// Bleed: the three lengths the plugin's reference names, on metric and inch boards, portrait and landscape.
for (const [id, b] of [["AP-012-a", "A1-portrait"], ["AP-001-a", "A0-portrait"], ["AP-001-e", "A1-landscape"], ["AP-004-d", "48x36in"], ["AP-006-c", "36x48in"]]) for (const len of ["3mm", "5mm", "0.125in"])
  add({ id: `L2-export-bleed-${len}-${id}`, level: "L2", kind: "export", variant: `bleed-${len}`, case_id: id, board: b });
for (const [id, v] of [["AP-012-a", "portable"], ["AP-004-a", "portable"], ["AP-007-a", "portable"], ["AP-012-a", "out-dir"], ["AP-012-a", "stale-poster"], ["AP-012-a", "stale-pdf"], ["AP-012-a", "dry-run"], ["AP-012-a", "failed-run-keeps-good-files"], ["AP-011-d", "round-3-stop"], ["AP-012-a", "figure-replaced-properly"], ["AP-012-a", "variants"], ["AP-012-a", "drafts"]])
  add({ id: `L2-export-${v}-${id}`, level: "L2", kind: "export", variant: v, case_id: id, board: byId(id).native_board });

// Scenarios whose preview is always kept as evidence (failures are added by the runner).
const KEEP = [
  // ordinary posters
  "L2-render-AP-001-a-A0-portrait-best", "L2-render-AP-007-b-A0-landscape-best", "L2-render-AP-004-b-A0-portrait-best", "L2-render-AP-004-c-A1-landscape-best", "L2-render-AP-012-e-48x36in-grid-4", "L2-render-AP-002-c-A1-portrait-best",
  // pages named in benchmark/findings
  "L2-render-AP-011-g-A1-portrait-best", "L2-render-AP-011-f-A1-portrait-best", "L2-render-AP-004-e-A1-portrait-columns-2", "L2-render-AP-005-b-A1-portrait-columns-2", "L2-size-option-AP-001-a-A1-portrait",
  // planted defects, as the failed draft looks
  "L2-render-AP-004-g-A1-portrait-auto", "L2-render-AP-004-h-A1-portrait-auto", "L2-render-AP-011-c-A1-portrait-auto", "L2-render-AP-012-b-A1-portrait-auto", "L2-render-AP-008-d-A1-portrait-auto",
];
for (const s of out) if (KEEP.includes(s.id)) s.evidence = true;

const count = (f) => out.filter(f).length;
writeFileSync(join(BENCH, "scenarios.json"), JSON.stringify({ benchmark: BENCHMARK_NAME, schema_version: SCHEMA_VERSION, base_cases: cases.length, boards: BOARDS,
  counts: { total: out.length, L0: count((s) => s.level === "L0"), L1: count((s) => s.level === "L1"), L2: count((s) => s.level === "L2"), L3: 0, rendered: count((s) => s.level === "L2") },
  l3: "reserved: real platform agent evaluation; see benchmark/l3 and the README", scenarios: out }, null, 1) + "\n");
console.log(`${out.length} scenarios (${count((s) => s.level === "L0")} L0, ${count((s) => s.level === "L1")} L1, ${count((s) => s.level === "L2")} L2) from ${cases.length} base cases`);
