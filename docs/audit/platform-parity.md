# Parity with the sibling plugin

## Since this audit

Added 2026-12-23, at `72d4c86`. The audit below describes `88aa110` and is left as written; its line numbers
and "RUN" results are for that commit. What the branch has done since, by row of the verdict table:

| # | Feature | Verdict then | Now | Commit |
| --- | --- | --- | --- | --- |
| 1 | Layout stability | PORT | **Done and tested.** A laid-out poster that still fits is left exactly as it is unless a layout better by 1% of the page is found (`keptAsItWas` in the report). Test: "layout: rendering a laid-out poster again changes nothing, four times over" | `0214e94` |
| 8, 9 | Order preservation, keep-order option | ADAPT | **Done and tested.** Every preset keeps the panel order, not only `best`; `--allow-reorder` lets a preset move panels and the report then has `reordered: true`. Test: "layout: named presets keep the panel order too, and say when they were allowed to move panels" | `0214e94` |
| 4, 12 | Table extraction, evidence traceability | PORT, ADAPT | **Done and tested.** `tables.mjs` was written here (not copied); it writes `table-N.md` pipe tables and `tables.json`, lists tables it cannot structure with a reason, marks a table written with any warning as unchecked and refuses it as a claim source until its first line is deleted, writes rows two captions could claim under neither (review C4, fixed at `498e78c`), and a claim can cite a row with `cell` meaning the column. On 18 private test papers it wrote 46 tables without a warning and 91 marked unchecked, and refused 24 (from the private evaluation record, not reproducible from this repository) | `72d4c86`, `498e78c` |
| 10 | Claim checking | PORT | **Done and tested.** `∼` means "about"; names with a slash and seed, fold and layer labels are not findings | `72d4c86` |
| 15 | CJK support | ADAPT | **Partly done.** The hole in the hard gate is closed: a number beside Chinese text, or in full-width digits, is a number. Still open: no test renders with a CJK font, and CI has none installed | `72d4c86` |
| 7 | Figure aspect ratio | ADAPT | **Partly done.** A figure drawn out of shape fails `images`; vector figures get no resolution advice. No advice by figure area was added | `0214e94` |
| 13 | PDF export | NOT APPLICABLE | Stale-export hole closed: a picture replaced after export makes the PDF stale | `b61ea46` |

Also added since, outside the fifteen rows: a hard `placeholders` check for template text left on a poster
(`5897b6d`); an asked-for `anonymity` check, `health.mjs --anonymous` (`cdf5d7b`); Playwright, `jsqr` and
`pngjs` are loaded only from the plugin's folder, `NODE_PATH` and the person's `~/.academic-poster` (`72d4c86`,
completed at `e7b418f`). The suite has 124 tests at `72d4c86` and 128 at `48ec5a0` (105 at `88aa110`; more since,
see CI). No parity claim in this file was verified by the independent review, which did not open the sibling
repository.

Still open from this audit:

- Row 2: more than one blank rectangle per panel, with a page total and a position (multi-hole reporting).
- Section 4: a one-page PDF figure found in a workspace folder is still copied as it is, not drawn as SVG and PNG.
- An evidence sheet (a readable list of every claim with its source) has not been written.
- Row 15: a CJK font in CI and a test that renders Chinese text.
- The in-page Check dialog and `claims.mjs` still use different rules.

## The audit as written

Audit date: 2026-12-23. This plugin: branch `feature/v1.1-evidence-layout` at `88aa110` (line numbers are for that
commit; two later commits on the branch, `b61ea46` and `923e3bc`, do not touch the features compared here). The sibling plugin was
read from a fresh read-only clone of the sibling repository; nothing was written to it, and no code from it
is copied here. "RUN" marks a result from a command run during this audit on a copy of this plugin's test
fixture; the sibling's own test suite was **not** run.

Rules for every verdict: this plugin stays skills-only and local-first, with no MCP server, no external API,
no new permission and no new dependency. An idea may be implemented again here; code is not copied.

Verdicts: **PORT** (implement the same idea here), **ADAPT** (implement a different form that suits this
plugin), **DEFER**, **PLATFORM SPECIFIC** (exists there because of another platform's rules),
**NOT APPLICABLE** (nothing to bring over; this plugin already has it or more).

## 1. State of the sibling repository

| Item | State |
| --- | --- |
| Its main branch | `58c2e87`, version 1.3.0, merged 2026-12-23 through its pull request 24 |
| Its development branch | `57054d4`, version 1.4.0 |
| Pull request 25 | "1.4.0: steadier layout, blank-block check, tables.mjs, keep-order". Open, **draft**, 12 commits, 19 files, +474 −58, head = its development branch. Its text says not to merge until a directory review of 1.3.0 has answered. So 1.4.0 is unreleased |
| Pull request 18 | "docs,evals: add pain-points roadmap PRD and cross-platform eval suite". Open since 2026-12-17, one commit `d014013`, 57 files, +1,642, documents and evals only. It branches from the tree **before** the sibling was rebuilt (merge base `2655714`) and refers to a skill name and scripts that no longer exist there, so it cannot merge as it stands |
| Other open pull requests | 22 (placeholders for author, venue and logo in the example), 12 (an older interface fix) |
| Lineage | Its 1.2.0 was a port of **this** plugin's 1.0.2 (its commit `0bf1cc8`, pull request 23). The two have developed separately since 2026-12-19 |
| Before that port | Up to its 1.1.x the sibling had a different design: a local MCP server with two embedded views, a skill named `make-poster`, and manifests for several platforms including Antigravity (`2c55fe2`, `d79093e`). Its 1.2.0 dropped all of that |
| Tests there | Its pull request 25 reports 99 of 99 passing locally as root, without the browser sandbox. Not re-run here |
| Its own evaluation | Its README reports runs on 30 conference papers and 6 code repositories at three board sizes, and lists known limits |

What 1.4.0 adds over 1.3.0, read from the diff of its development branch against its main branch: a
keep-what-fits rule in automatic layout; blank-block measurement; `--keep-order`; a new `tables.mjs`; one-page
PDF figures in a folder drawn as SVG and PNG; lettering advice; SVG left out of the resolution check; a list of
untagged numbers that match a claim's value; a note when the grid changes.

## 2. Verdict table

| # | Feature | Sibling plugin | This plugin | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Layout stability | keeps a fitting layout unless a new one gains 1% of the page; tested | only `--preset best` keeps; default layout drifts on every run (RUN) | **PORT** |
| 2 | Empty block detection | up to three blank rectangles per panel, page total | one blank rectangle per panel, plus blank strips around figures | **ADAPT** |
| 3 | Whitespace detection | 12% of page; blank blocks 3% each or 6% in all; side space in text panels | 12% of page; bare patch 2.5%, or 1.5% and a third of its panel; letterbox 2% | **ADAPT** |
| 4 | Table extraction | `tables.mjs`, rows of cells with a dash for an empty cell | none; tables are named as not extracted | **PORT** |
| 5 | Wrapped table cells | known limit: a wrapped cell becomes extra rows | not applicable in extraction; on the poster, wrapped cells count as cramped text | **ADAPT** |
| 6 | Wide figure handling | known limit; wrap figures found in extraction | `figure-led` preset by figure shape; letterbox advice | **NOT APPLICABLE** |
| 7 | Figure aspect ratio | never stretched; advice under 2.5% of page area; SVG exempt from resolution | never stretched; letterbox measured; no area advice; SVG not exempt | **ADAPT** |
| 8 | Layout order preservation | reports the order before and after, prints a note | `best` never moves panels unless allowed; named presets move them silently (RUN) | **ADAPT** |
| 9 | `--keep-order` option | flag for presets and looks | `--allow-reorder`, for `best` only | **ADAPT** |
| 10 | Scientific claim checking | same model; newer: `∼` as "about", names with a slash, more label words | stricter in several ways; misses those three (RUN) | **PORT** |
| 11 | Unsourced numbers | an untagged number equal to a claim's value passes and is listed | such a number fails | **NOT APPLICABLE** |
| 12 | Evidence traceability | table rows a claim can pin with `cell` | `cell` exists but no table rows to pin; claims can cite a PDF | **ADAPT** |
| 13 | PDF export | Playwright, exact size, bleed | the same, plus stale-PDF detection and a system browser | **NOT APPLICABLE** |
| 14 | Browser editing | toolbar inside the poster | the same toolbar | **NOT APPLICABLE** |
| 15 | CJK support | fonts, glyph check; no test | the same; no test; untraced numbers missed in Chinese text (RUN) | **ADAPT** |

## 3. Feature by feature

Paths without a prefix are under `plugins/academic-poster/skills/academic-poster/`.

### 1. Layout stability — PORT

**Sibling.** Its automatic layout remembers the tracks and type scale it started with. If that starting layout
already fits with every figure in place, and the newly searched one is better by less than 1% of the page (in
the search's own cost), the page is put back as it was. A test lays the fixture out three times and requires
the second and third to agree. Its commit message reports, on 48 batch posters laid out three times, the second
layout differing from the first on 4 (16 before the rule) and the third from the second on 1 (21 before).

**Here.** The rule exists only inside `--preset best` (the "kept" candidate, `assets/poster.html:816-821`, test
"layout: best keeps the panel order unless told otherwise, and a second run keeps a page that was fine"). The
default path, `render.mjs poster.html` → `autoLayout` (`scripts/render.mjs:162-164`, `assets/poster.html:674-715`),
has no such rule. RUN: four successive default renders of the fixture gave row tracks `0.732 / 1.000 / 0.414 /
0.202`, `0.708 / 1.000 / 0.381 / 0.214`, `0.709 / 1.000 / 0.394 / 0.202`, `0.735 / 1.000 / 0.416 / 0.203` and
empty space 1.97%, 1.41%, 1.47%, 2.08%. It does not converge, and the fourth run is worse than the second.
Internal builders reported "unstable re-runs" as a layout problem.

**Why PORT.** The cause is the same in both plugins (the search starts from wherever the page is), the cure is
small, and it removes a problem users see every time they render twice.

**Work.** In `autoLayoutNow` (`assets/poster.html:678`): record `--scale`, `--rows` and each band's `--cols`
before searching; after the search, if the starting page had tracks, did not overflow, had no collapsed figure,
and the cost gain is under about 1% of the page area, restore the starting values and return `kept: true`.
Do not keep when the board changed in this run (`render.mjs:166`), when `--preset` regridded, or when the
start had no tracks. Report `kept` in the render report and say so on the terminal. Regression tests: render
the fixture three times and require runs 2 and 3 to equal run 1's result; change content enough to overflow
and require the layout to change; change the board and require a fresh layout. Check the threshold against the
benchmark posters before fixing it, since "1%" there was a first setting.

### 2. Empty block detection — ADAPT

**Sibling.** Each panel's content box is laid on a grid 48 cells wide; text lines, pictures as drawn, tables and
anything filled or bordered mark cells; the largest empty rectangle is taken up to three times per panel when
it is at least 4 cells each way and 0.5% of the page. It reports each block with its share of the panel and its
position on the page, and a page total.

**Here.** `panelHoles()` (`assets/poster.html:548-596`) does the same kind of measurement on a 40×40 grid but
keeps only the single largest rectangle per panel. It feeds the whitespace advice (`scripts/render.mjs:275`),
the `best` score (`assets/poster.html:803`) and the looks gallery (`scripts/variants.mjs:120`). This plugin
additionally measures blank strips around a figure that does not fill its box (`letterboxPct`,
`assets/poster.html:505-519`) and cramped text (`assets/poster.html:464-477`), which the sibling does not.
Test: "whitespace: a panel left mostly bare is named, though the page as a whole is full enough".

**Why ADAPT.** The core exists. Two things are worth adding in this plugin's own form: more than one block per
panel (a panel with two medium holes reports only one today) and a page total, with where each block sits
("lower right of Results") so the advice can be acted on.

**Work.** Extend `panelHoles()` to take up to three rectangles per panel (mark the found cells and search
again), return `at` in page coordinates, and add `holesPct` to `check()`. Name the position in the advice text
in `scripts/render.mjs:277-282`. Keep the existing thresholds until they are calibrated (see 3). Test: a panel
with two separate bare areas reports both.

### 3. Whitespace detection — ADAPT

**Sibling.** Advice when more than 12% of the page carries nothing, when one blank block reaches 3% of the
page, or when blank blocks total 6%. Empty width in a text-only panel is added to the page figure. Its README
says the two block thresholds are a first setting and not calibrated.

**Here.** Advice above 12%, or a bare patch of 2.5% of the page, or 1.5% of the page and over a third of its
panel, or letterbox of 2% (`scripts/render.mjs:273-282`; `references/checks.md:33`). The page figure counts
unused height in panels without figures and letterbox in panels with them (`assets/poster.html:495-517`); it
does not count a bare area beside a short text block inside a figure panel, which only the hole measure sees.
These thresholds were tuned on the internal benchmark posters and have no human rating behind them.

**Why ADAPT.** Both sides have uncalibrated thresholds; copying the sibling's numbers would swap one guess for
another. What is missing here is a total for blank blocks and a calibration record.

**Work.** Add the page total from 2 to the `whitespace` detail and to the report. In the benchmark, label a set
of previews by eye (bare / acceptable) and record how the current thresholds classify them, then fix the
thresholds and write the numbers into `references/checks.md`. Keep whitespace as advice, not a hard gate.

### 4. Table extraction — PORT

**Sibling.** A new script reads `pdftotext -bbox-layout`, groups words into rows by their vertical centres,
finds each "Table N" caption, takes the rows on the side of the caption where the paper puts its tables
(decided once for the whole paper), splits rows into cells at gaps wider than half the letter height, joins
values written in parts (`8 / 4`, `0.90 ± 0.02`), aligns short rows to the usual columns and writes a dash for
an empty cell. Output is one row per line with ` | ` between cells, so a claim can cite the file and pin its
value with `cell`. Tables it cannot trust (beside running text, two side by side, images) are named and left
out. Its README says about a fifth of the tables in its test papers were left out.

**Here.** No table extraction. `scripts/figures.mjs:392` warns that tables are not extracted and tells the
agent to retype numbers. The evidence checker already supports `cell` (`scripts/claims.mjs:208-217`) and can read
a PDF source through `pdftotext -layout` (`scripts/claims.mjs:142`), but in that text tight columns are
separated by one space, so `cell` cannot split them. This is recorded friction in the hand-off notes
("columns single-spaced so table cells cannot be told apart").

**Why PORT.** Results tables are where most poster numbers come from. Without cell-level rows the strongest
check this plugin has (value in the right column) cannot be used on PDF papers. It needs only Poppler, which PDF
input needs already.

**Work.** A new `scripts/tables.mjs` written here, reusing this plugin's own page reader
(`readPdfPages`, `scripts/figures.mjs:120-164`, moved to `scripts/lib.mjs` so both scripts share it). Output:
`tables.txt` (rows with ` | `) and `--json` with page, box and caption for each table, plus the list of tables
left out with the reason. Record each table's page and box so a claim's `locator` can name them. Update
`references/inputs.md`, `references/evidence.md` (the `cell` rule) and `SKILL.md` step 1, and add the script to the file-access
table in `SECURITY.md`: `tables.txt` holds source text and must be listed with `claims.json` as a file not to
share by accident. Tests, on small PDFs built inside the test as `makePdf` does today (`evals/run.mjs`, end of
file): a plain table; an empty cell; values in parts; two tables on one page; a table beside running text is
left out and named; a claim citing a row with `cell` passes and with the wrong `cell` fails.

### 5. Wrapped table cells — ADAPT

**Sibling.** Not solved. Its README lists it as a known limit: a cell whose text wraps comes out as extra rows.

**Here.** On the poster side this plugin already treats a table cell broken over lines as cramped text and
counts it against a layout (`assets/poster.html:464-477`, weight in `assets/poster.html:524` and `:812`). On
the extraction side there is nothing yet.

**Why ADAPT.** There is nothing to port, but the table script from 4 should not inherit the limit unmarked.

**Work.** In the new table script, detect a continuation row: fewer cells than the table's usual count, no
number in it, and closer to the row above than the table's usual row pitch. Join its text to the cells above
it by column overlap; when the join is uncertain, keep the rows apart and mark the table `wrapped: true` so the
agent is told to read it against the page. Test: a table whose first column wraps to two lines yields one row.

### 6. Wide figure handling — NOT APPLICABLE

**Sibling.** Lists it as a known limit ("a very wide figure can still be given a narrow column"). Its
extraction handles figures that text wraps around.

**Here.** `figure-led` gives each panel the width its widest figure needs (`assets/poster.html:729-767`,
`references/layout.md:97`), the letterbox measure names a figure whose shape does not suit its box
(`scripts/render.mjs:276-280`), and extraction handles wrapped figures (test "figures: a wrapped figure keeps to
its own width…"). `figure-led` is left out of `best` because internal builders judged its results poor
(`assets/poster.html:824-825`).

**Why NOT APPLICABLE.** The sibling has nothing here that this plugin lacks. The open problem is this
plugin's own: `best` cannot yet choose a shape-aware grid. It is listed in `technical-debt.md`.

### 7. Figure aspect ratio — ADAPT

**Sibling.** Images are drawn with `object-fit: contain`. It adds advice when a figure is under 2.5% of the
page area whatever its height, and leaves SVG files out of the resolution check because a vector file has no
pixel count that means anything.

**Here.** The same CSS rule (`assets/poster.html:158`) and the same drawn-size computation
(`assets/poster.html:401-408`). `figure-size` looks at height only (`scripts/render.mjs:260`). The resolution
check does not exempt SVG (`scripts/render.mjs:289`), so a vector figure with a small nominal size can be
reported as low resolution; LaTeX input produces SVG figures (`scripts/figures.mjs:446-449`). Nothing checks
that a poster's own CSS has not overridden the rule and stretched a picture.

**Why ADAPT.** Two small rules are worth having, and one check neither plugin has is the one the name
suggests: detecting distortion.

**Work.** In `measure()` add `areaPct` per figure and advise under about 2.5% of the page; exempt `.svg` from
`resolution`; in `check()` compare each image's rendered box ratio with its natural ratio when its computed
`object-fit` is not `contain` or `scale-down`, and fail `figure-size` (or a new `figure-shape` detail inside it,
to keep 18 checks) when they differ by more than 2%. Tests: an SVG figure is not reported as low resolution; a
figure with `object-fit: fill` in a box of another shape fails; a wide, short figure gets the area advice.

### 8. Layout order preservation — ADAPT

**Sibling.** `render.mjs` records the panel titles before and after layout, writes `reordered: {before, after}`
into the report and prints a note; a second note says when the grid changed but the order did not. Its `best`
charges a moved order 8 points but can still choose it.

**Here.** `best` is stricter: a candidate that moves panels is listed and skipped unless `--allow-reorder`
(`assets/poster.html:831-833`, `scripts/render.mjs:23`, tests "render: --preset best keeps the author's panel
order" and "layout: best keeps the panel order…"). But a preset chosen by name moves panels with no word about
it. RUN on the fixture: `results-first`, `hero` and `side-by-side` each changed the order; the JSON report has
no key about order. The comparison is by panel title (`assets/poster.html:808`), so two panels with the same or
an empty title cannot be told apart.

**Why ADAPT.** The stricter default should stay. What is missing is the report for every path.

**Work.** In `scripts/render.mjs`, read the order before any layout step and after (`check().panels`), and add
`reordered` and `grid: {before, after}` to the report and a line to the terminal output, for presets, automatic
layout and looks alike. Give panels a stable identity for the comparison (their position at load, kept in a
`data-` attribute for the run) so equal titles do not hide a move. Test: `--preset results-first
--allow-reorder` reports the move; equal titles do not mask it.

### 9. A `--keep-order` option — ADAPT

**Sibling.** `--keep-order` on `render.mjs --preset <name>` and on `variants.mjs`: each preset that moves
panels has a second grouping that shapes the grid around the results panel where it stands. Default there:
presets move panels.

**Here.** The opposite default for `best` only, through `--allow-reorder`. Named presets have one grouping each,
and four of them can move panels (`assets/poster.html:768-779`). `scripts/variants.mjs:57-59` builds looks from `story`, `hero`,
`results-first` and `side-by-side`, so a looks gallery can show the same content in a different order with no
mark on the card; the skill promises looks never change content (`SKILL.md:130-131`) and says nothing of order.

**Why ADAPT.** A second flag with the opposite sense of an existing one would confuse. Make "keep the order"
this plugin's default everywhere, with one opt-out.

**Work.** Give `story`, `results-first`, `hero` and `side-by-side` an order-keeping grouping in `PRESETS`, used
unless `opts.reorder` is set; pass `{ reorder }` through `applyPreset` for named presets as for `best`
(`assets/poster.html:840`). `--allow-reorder` then means the same thing for every preset. Accept `--keep-order`
as a harmless synonym of the default so instructions written for either plugin work. In `scripts/variants.mjs`
pass `--allow-reorder` only when the person asked for it, and mark any reordered look on its card. Update
`references/layout.md:93-96` and `SKILL.md`. This changes what `--preset story` does for an existing user, so
it belongs in the version notes. Tests: each of the four presets keeps the order by default and still fits the
fixture; with `--allow-reorder` the report says what moved; a looks run has no reordered look by default.

### 10. Scientific claim checking — PORT

**Sibling.** Same model as here (it was ported from here). Newer rules there: `∼`, `~` and `≃` before a number
are read as "about", so `1.68` does not pass against a quote that says `∼ 1.68`; a number after a slash in a
name (`ViT-B/16`) is not a finding; more words whose number is a name (label, seed, fold, layer, class,
subject, config).

**Here.** Stricter where it matters: an untagged number always fails (`scripts/claims.mjs:293-325`), both ends
of a range are checked, a claim can cite a PDF, composed and decomposed letters match, joining words are not
units. RUN on this branch: `1.68` **passes** against the quote `∼ 1.68` (the comparator pattern at
`scripts/claims.mjs:84` knows `≈` and `~` only); `ViT-B/16` raises `UNTRACED_NUMBER` for 16; `seed 3`,
`fold 5`, `layer 12` raise it too. The first is a false pass on a hard gate; the others cost builders repair
rounds.

**Why PORT.** Three small rules with clear tests, each observed failing here.

**Work.** In `plain()` (`scripts/claims.mjs:55-60`) map `∼` (U+223C), `≃` and `≅` to `≈` and keep `~`; add the
rows to the near-miss table in `evals/run.mjs` ("approximation sign dropped"). In the untraced pass
(`scripts/claims.mjs:303-316`) skip a short integer straight after `letter/`; extend `LABEL`
(`scripts/claims.mjs:301`) with the experiment words above, and document them in `references/evidence.md:9`.
Keep the rule that a bare number after them still counts when it carries a `%` or a unit.

### 11. Unsourced numbers — NOT APPLICABLE

**Sibling.** An untagged number whose value equals some claim's value passes; 1.4.0 lists such numbers as
`untaggedMatches` for a person to check.

**Here.** Such a number fails as `UNTRACED_NUMBER` since `de4abd0` (test "claims: an untagged number is untraced
even when it equals some claim's value"). The internal rounds found 31 numbers on 5 posters that the looser
rule had let through.

**Why NOT APPLICABLE.** This plugin's rule is the stricter one; a list of matches has nothing to list. The
remaining holes are this plugin's own and are in `technical-debt.md`: numbers written as words in running text
are never flagged, and numbers in Chinese text set without spaces are skipped (see 15).

### 12. Evidence traceability — ADAPT

**Sibling.** `claims.json` with file, locator, quote and `cell`; `figures.json` with page, box and SHA-256;
from 1.4.0, table rows in a text file so `cell` can be used on a paper's tables.

**Here.** The same records, plus: PDF sources read directly (`scripts/claims.mjs:138-143`), the exported PDF tied
to the poster by SHA-256 (`scripts/health.mjs:44-65`), lettering size and crop resolution in each figure record
(`scripts/figures.mjs`), and `humanReview` for what no script can judge (`scripts/claims.mjs:357`). Missing: rows a
claim can pin (see 4), and any single view that lets a person follow a number to its source without reading
JSON.

**Why ADAPT.** The table rows come with 4. The second gap is this plugin's own product question.

**Work.** After 4, let `source.file` name `tables.txt` and document `cell` against it. Then add
`claims.mjs --sheet evidence.html` (or Markdown): one row per number on the poster with its panel, value,
status, source file, locator and quote, built from the same data as `--json`. It is a local file, holds source
excerpts, and must be listed in `SECURITY.md` beside `claims.json`. Test: the sheet lists every bound number of
the fixture once and marks an edited one.

### 13. PDF export — NOT APPLICABLE

**Sibling.** Playwright `page.pdf` at the board's exact size, optional bleed, page size read back. Unchanged in
1.4.0.

**Here.** The same (`scripts/render.mjs:177-198`, `296-306`), and further: a browser already on the machine can
be used (`scripts/lib.mjs:210-229`), the sandbox state is read back, and the verdict is withdrawn when the
poster or the PDF changes after export.

**Why NOT APPLICABLE.** Nothing newer on the sibling side. Open on both sides, and noted in
`technical-debt.md`: nobody checks what is *in* the PDF (text present, images present, fonts embedded); only
its page count and size are read.

### 14. Browser editing — NOT APPLICABLE

**Sibling.** The same in-poster toolbar. Its earlier embedded editing views needed an MCP server and were
removed in its 1.2.0.

**Here.** The toolbar (`assets/poster.html:1093-1260`), hand-edit marks, `--accept-edits`.

**Why NOT APPLICABLE.** Parity today, and the only larger thing the sibling ever had needs an MCP server,
which this plugin's rules exclude. The gap here is testing, not features: panel swap, divider drag, undo and
the preset buttons have no test (`current-state.md`, section 6).

### 15. CJK support — ADAPT

**Sibling.** CJK font fallbacks in the template, a missing-glyph check, CJK characters counted as half a word
for density. No CJK case in its main test suite. Its open pull request 18 holds an agent-level case with a
Chinese prompt that expects `lang="zh-CN"` on the page.

**Here.** The same three (`assets/poster.html:31-32`, `55-56`, `954-967`, `998`; `references/print.md:49`), and
results panels recognised by Chinese titles (`assets/poster.html:722`). No CJK test. The template is
`lang="en"` (`assets/poster.html:2`) and nothing tells the agent to change it. RUN: with `准确率达到95%` added
to the fixture poster, `claims.mjs` **passes**; with spaces around the number it reports `UNTRACED_NUMBER`.
Cause: a letter straight before or after a number marks it as part of a name (`scripts/claims.mjs:81`, `:308`),
and CJK characters are letters. Full-width digits and Chinese number words are not read as numbers.

**Why ADAPT.** There is nothing on the sibling side to port; the same hole is there. For a Chinese or
bilingual poster the main hard gate of this plugin does not work, which matters more than any layout item.

**Work.** In `numberTokens` (`scripts/claims.mjs:66-94`): fold full-width digits, `％` and `．` to ASCII in
`plain()`; treat only Latin, Greek and Cyrillic letters (and `@#_`) as name characters for `named` and for the
"letter after" rule, so a number between CJK characters is a number; add the common CJK unit characters (个, 次,
倍, 例, 名, 项, 年, 月, 日) to unit handling, with 年 after a four-digit number still a year. Tell the agent in
`references/inputs.md` to set `lang` on `<html>` and check it in `check()`. Add a small Chinese fixture written
for this repository (synthetic text, the author's own figures) and tests: untagged `95%` inside Chinese text
fails; a tagged one passes against a Chinese quote; full-width digits equal ASCII ones; the glyph check passes
with a CJK font and names the characters without one. CI needs a CJK font installed for the last test.

## 4. Other improvements on the sibling side that this plugin lacks

| Improvement there | Here | Verdict |
| --- | --- | --- |
| A one-page PDF found in a folder is a vector figure: drawn as SVG and PNG. A longer PDF is left out with a note | `fromWorkspace` copies any `.pdf` into `fig/` as it is (`scripts/figures.mjs:29`, `462-478`); a browser cannot show it in `<img>` | **PORT** |
| Each look gets a score, and so does the poster as it stands; `--keep-colour` keeps the palette in every look; reordered looks are marked | Looks are ranked but the score is not shown and the current poster is not scored (`scripts/variants.mjs:108-145`); no way to keep the colour | **ADAPT** |
| A "Known limits" section in its README, written from its batch runs | The README has none; limits are spread over `SECURITY.md` and the references | **PORT** (the practice, with this plugin's own findings) |
| A submission sheet in `docs/` recording what was submitted, when, and the answers given | Nothing records what was submitted for review; the state is "unknown" | **ADAPT**: a short `docs/submission.md` the author fills in |
| Agent-level behaviour cases in its pull request 18: positive cases and negative controls (must not start for slides; must not invent a missing metric), with a runner that can call the Antigravity CLI in non-interactive mode | None. All tests here are script tests | **ADAPT**: as an experiment pack outside the plugin, to run on a signed-in machine. That pull request's code targets an older design and is not usable as it is |
| Example with placeholders for author, venue and logo (its open pull request 22) | The example names its author (his own work, which is allowed); no guidance for double-blind venues | **DEFER**: add an "anonymous poster" note to `references/inputs.md` first |
| No environment variables read; a command-line flag for the unsandboxed override; no `#!` lines; scratch folders beside the output | Environment variables for the override and the settings path (`scripts/lib.mjs:225`, `scripts/settings.mjs:23`) | **PLATFORM SPECIFIC**: done there for another platform's directory scan. Here the variable is deliberate: it keeps the override a person's decision |
| "Key finding" renamed "main finding" throughout | `key-finding` | **PLATFORM SPECIFIC** (the same scan) |
| A thin strip of ink at a crop's top or bottom edge is cut off | Not checked in this audit whether this plugin's trimming (`scripts/figures.mjs:167-183`) handles it | Unverified; test before deciding |

## 5. Where this plugin is ahead

Present here and absent from the sibling's development branch (checked by searching its scripts and
template): the sandbox state read back from the running browser and a system browser driven through
Playwright; lettering size measured per crop (`lettering_pt`); `--redo` at another resolution; the
`figure-led` preset; cramped text as a layout cost; short lists set across a wide panel; `--layout rows`;
a preview from a dry run; PDF files as evidence sources; untagged numbers always failing; blank strips around
a figure named in the advice.

## 6. Suggested order

1. Layout stability (1) and the order report with order-keeping presets (8, 9): small, user-visible, testable
   on the existing fixture.
2. Evidence rules (10) and the CJK number fix (15): they close false passes on a hard gate.
3. Table rows (4, 5, 12).
4. Figure shape, area and SVG rules (7) and the one-page PDF figure (section 4).
5. Hole reporting and threshold calibration (2, 3), once the benchmark has labelled previews.
