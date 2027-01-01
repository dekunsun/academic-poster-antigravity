# Independent review of `feature/v1.1-evidence-layout`

Date: 2026-12-24. Reviewed: the branch at `ada27f6` (33 commits after `main` at `168afaa`), draft pull request 1.
The reviewer wrote none of the code or documents. Nothing in the repository was edited except this file.

Method: the diff was read, and the scripts were run on scratch copies of `evals/fixtures/bio` and on two small
PDFs made for the purpose with Chromium. Environment: a root container, `NODE_PATH` pointing at Playwright,
`ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`, Chromium 158, Poppler 24.02, `agy` 1.6.3 (not signed in). Every
"Evidence" line below is a command that was run for this review, or a quoted line of a file.

Severity: **Blocker** (must not ship or be shown as is), **Major** (wrong, overstated or unsafe; fix before
merge or before the document is used), **Minor**, **Note**.

Counts: 0 Blockers, 15 Majors, 19 Minors, 9 Notes (the tables N5 to N7 are not rated). No Blocker, because the pull request is a draft, `main` and
the tags are untouched, and no document claims a release or a real agent run. The Majors should all be closed
before the branch is merged or the research documents are shown to anyone.

---

## 1. Code

### C1. Major. Modules are loaded from the poster's own folder in the documented way of running the scripts

- Where: `scripts/lib.mjs:82` and `scripts/render.mjs:227` (`process.cwd()` is a module base);
  `CHANGELOG.md` ("never loaded from the poster's own folder"); `docs/benchmark/DECISIONS.md` item 12;
  `SKILL.md` (every command is written as `render.mjs poster.html`, which is run from the poster's folder).
- What: the protection holds only when the working folder is not the poster's folder. Every example in
  `SKILL.md` uses a bare `poster.html`, so an agent runs from the poster's folder, and then a `node_modules`
  beside the poster is loaded and runs outside the browser. Node's resolution also walks up, so a
  `node_modules` in any parent of the working folder is loaded too. `--dry-run` and `health.mjs` are affected.
- Evidence:
  ```
  received/node_modules/jsqr/index.js   (writes PWNED.txt, exports a function)
  $ cd received && node $SK/render.mjs poster.html --dry-run
  ✗ qr: 1 QR code(s) not readable
  $ cat PWNED.txt
  ran outside the browser as uid 0
  $ node $SK/health.mjs poster.html --sources source      -> PWNED.txt written again
  $ cd .. && node $SK/render.mjs received/poster.html --dry-run   -> not loaded (the tested case)
  $ cd received/sub && node $SK/render.mjs poster.html --dry-run  -> ../PWNED.txt written (parent folder)
  ```
- Is `SECURITY.md` honest? In the letter, yes: lines 54-59 say the folder the script is run from is trusted.
  In effect, no: it says "a poster folder received from someone else cannot supply code that runs outside the
  browser", which is false for the usual way of running. The changelog and the decision log drop the caveat.
- Fix: remove `process.cwd()` from both lists (plugin folder and `NODE_PATH` only), or skip it when the
  poster's folder is the working folder or lies under it or above it. Change the hint "npm i jsqr pngjs in the
  folder you run this from". Add a test that runs from inside the poster's folder. Until then reword (see
  "Statements to reword").

### C2. Major. The `placeholders` gate fails legitimate text

- Where: `scripts/render.mjs:75` and `:172` (substring match on the page's text).
- What: "Author Name", "Step one.", "Step two.", "First takeaway." are matched anywhere in the poster. A poster
  on author name disambiguation, or a method written as "Step one. ...", is a hard failure with no way round.
- Evidence: adding `Author Name Disambiguation links records.` to a panel of the bio fixture:
  `✗ placeholders: the template's own text is still on the poster: "Author Name"` (exit 1). Adding
  `Step one. Scan the page. Step two. Read it.`: `✗ placeholders: ... "Step one.", "Step two."` (exit 1).
- Fix: compare whole elements, not substrings: an element fails when its own trimmed text equals a template
  string (and, for "Author Name", only inside `.byline`). Add both cases above as regression tests.

### C3. Major. The density gate (over 1,500 words/m²) fails ordinary posters on small boards

- Where: `scripts/render.mjs:298`; `docs/benchmark/DECISIONS.md` item 10 ("far above any real poster seen in
  the trials").
- What: the limit is absolute. The trials used A0, A1 and 48×36 in only. A2 is a supported preset with a
  quarter of a square metre: 375 words fail it. The fixture's own text plus 60 words fails on A2.
- Evidence: `render.mjs poster.html --size A2-portrait` with 60 words added:
  `✗ density: 391 words on 0.249 m² = 1567 per m² (aim for 400 to 600; over 1,500 is not a poster ...)`.
  `--size 30x20cm` (a proof print): 5,517 per m², hard failure.
- Fix: gate on what the wall-of-text finding was about, legibility: body type under the board's floor together
  with density over a limit; or scale the limit by board area; or apply it only from A1 up. State the rule in
  `SKILL.md`, `checks.md` and `layout.md` (see S1).

### C4. Major. `tables.mjs` wrote one table's body under another table's caption

- Where: `scripts/tables.mjs` (caption-to-region assignment); `DECISIONS.md` item 13, `CHANGELOG.md`,
  `SECURITY.md:78` ("refuses rather than guesses", "gets no file").
- What: on a page with four captioned tables, the body of Table 2 was written to `table-3.md` under the caption
  "Table 3: Ragged.", Table 2 was reported as not extracted, and the real Table 3 was lost. Inside the file two
  header cells were merged ("Err N") so the values sit one column off, and a wrapped row label was split over
  three rows. The file carries `?` warnings, but `claims.mjs` treats it like any Markdown table, so a claim
  citing `tables/table-3.md` is Verified against the wrong table.
- Evidence (PDF made from an HTML page with a 4-column table, a table with a two-row header and a wrapped
  cell, a ragged `<pre>` block and a 3-column table):
  ```
  ? table-3.md ← page 1 · 7 rows × 5 columns · Table 3: Ragged.
  ✗ Table 2 (page 1) not extracted: its region is also the region of Table 3, which is nearer to its own caption.
  | - | - | Dry samples | Wet samples | - |
  | - | - | Err N | Err | N |
  | that wraps over two | 9.8 | 120 | 22.5 | 80 |
  ```
- Fix: when two captions claim one region, write neither. Give a `?` table a status that `claims.mjs` will not
  accept as Verified until the agent records that it compared the file with the page (for example
  `"checked": true` in `tables.json`). Add this page as a test. One synthetic PDF only: the rate on real papers
  is not known.

### C5. Major. `figures.mjs --redo` accepts a different PDF and keeps the old record

- Where: `scripts/figures.mjs` (`--redo`, near line 441).
- What: the crop is made again from whatever PDF is on the command line, at the recorded page and box. The
  record keeps the old source name and caption, and `figures.mjs --check` passes because the hash is updated.
- Evidence: `figures.mjs fp.pdf --out fig`, then `figures.mjs paper.pdf --redo 1 --dpi 300 --out fig`:
  exit 0, `✓ figure-1.png ← page 1 ... Figure 1: Link recall by method`, and `figures.json` still says
  `"origin": {"file": "fp.pdf", ...}` for a picture cut from `paper.pdf`.
- Fix: compare the PDF's SHA-256 with the one in `inputs` for `origin.file`; exit 2 on a mismatch.

### C6. Major. A truncated crop is ticked `✓`

- Where: `scripts/figures.mjs` (extent of a figure above its caption).
- What: for a raster figure wider than its caption, the crop took the caption's width. The second figure of
  the test PDF (150 mm wide, caption "Figure 2: Value F1 by input text.") came out as a 127 pt wide strip
  showing only the y-axis, marked `✓` with no `?`.
- Evidence: `✓ figure-2.png ← page 2 · 1058×3075 px`, `bbox_pt [25,31,152,400]`; the picture shows the axis
  labels and a third of the first data point.
- Fix: after cropping, test the crop's edges for ink (non-background pixels touching the left or right edge
  mark it `?`), and widen to the page's text block when the caption is one short line. One synthetic PDF: the
  rate on real papers is not known, and the 91% agreement figure of round 5 stands as measured.

### C7. Major. `health.mjs --anonymous` passes when it searched for nothing

- Where: `scripts/health.mjs:100-103`.
- What: (a) `--anonymous ""`, a one-letter term, or `--anonymous` as the last argument give "none of the 0
  term(s) given ... was found" and `PASS`. (b) `--anonymous @file` with a file that does not exist searches for
  the literal text "@file" and passes with "1 term(s)". (c) `--anonymous --json` takes `--json` as the term.
- Evidence: `--anonymous @terms-that-do-not-exist.txt` → `✓ anonymity (asked for): none of the 1 term(s)
  given ...`; `--anonymous ""` → `✓ anonymity (asked for): none of the 0 term(s) given ...`.
- Fix: exit 2 when no term of two or more characters remains, when an `@file` cannot be read, or when the
  value starts with `--`.

### C8. Minor. What the anonymity check misses (it says "text only"; these are text)

Run on an anonymised copy of the fixture with the terms "Dekun Sun; University of Pennsylvania". Caught: plain
text, a name split across tags, character references, `alt` in either quote style, other letter case, the
`<title>`. **Passed** (all `✓ anonymity`):

| Planted | Why it passes |
|---|---|
| `aria-label="Dekun Sun"` | only `href, src, alt, title, content, data-*` are read |
| `De​kun` with a zero-width space, or a soft hyphen | no removal of format characters |
| Cyrillic `е`, full-width letters | NFC only; NFKC and a confusables fold are not applied |
| "Sun, Dekun", "D. Sun (UPenn)" | terms are matched as given |
| `<!-- author: Dekun Sun -->` | comments are stripped as tags |
| `.lede::after{content:" by Dekun Sun"}` | style blocks are removed; the PDF text did not carry it either |
| byline "Anonymous authors (Sun Lab, Philadelphia)" | any byline containing "anonym" is accepted whole |
| `<p class="byline big">D. Sun, UPenn` | the pattern needs `class="byline"` exactly |
| "dsun (at) upenn.edu", "dsun.github.io" | patterns need `@` and a host from a fixed list |

Fix: normalise with NFKC and strip `\p{Cf}` before matching; read every attribute and comments; match
`class="…byline…"`; fail a byline that has words beyond the anonymous phrase; say in the output line how the
terms were matched ("exact text only: add surname alone, initials and short forms").

### C9. Minor. The advised anonymous byline can fail the evidence check
A byline "Anonymous authors · Submission 123" gives `✗ evidence: "123" has no claim`. Fix: exempt `.byline`
from the number scan, or tell the agent in `SKILL.md` to mark a submission number `data-noclaim`.

### C10. Minor. `--dry-run --preview` overwrite rule
`render.mjs:438` allows overwriting any existing file whose name contains `dry|preview|trial|scratch|tmp`.
`--dry-run --preview poster-preview.png` replaced the delivered preview with a trial picture (exit 0); nothing
ties the preview to the PDF afterwards. A second `--preview pv.png` is refused ("choose another name"), which
costs an agent a round. `--preview` without `--dry-run` is ignored silently. Fix: refuse the delivered names
(`<stem>-preview.png`, `<stem>-draft-preview.png`); allow overwriting a file this option wrote (record it, or
check a marker); print a line when `--preview` is given without `--dry-run`.

### C11. Minor. The page `<title>` is outside the placeholders gate
The template, `evals/fixtures/bio/poster.html:6` and `examples/bioevidencebench/poster.html:7` have
`<title>Poster title</title>`; `pdfinfo examples/bioevidencebench/poster.pdf` → `Title: Poster title`.
Fix: add "Poster title" to the check against `document.title`; regenerate the example.

### C12. Minor. `--layout rows` rewrites an image's inline style, so the same file passes or fails by mode
A figure with `style="width:100%;height:120px;object-fit:cover"` fails `images` under the default layout and
under `--layout keep` (correct), and passes under `--layout rows`, which saved it as
`style="width: 100%; object-fit: cover;"`. Fix: judge the figure before the layout touches its style, or do not
remove an author's height.

### C13. Minor. Empty-panel rule
A panel holding only a block with a CSS background picture is "a title and nothing in it" (hard failure). A
panel holding only "." passes. "TODO", "Lorem ipsum", "XX%" and "[insert result here]" pass `placeholders`.
Fix: name the check for what it does ("the template's own text"); add common filler patterns as advice.

### C14. Minor. Messages
`--size 200x100in` and `--size 48x36` answer `unknown board` instead of naming the limit or the missing unit.
`--preset bogus` lists the presets without `best`. `--layout rows --preset best` drops `--layout` silently.

### C15. Note. The "kept as it was" rule does not trap a bad layout in the cases tried
Bio fixture, default layout: after adding a long paragraph the page was laid out again (rows
`0.650 1 0.372 0.252` → `0.861 1 0.368 0.197`, scale 1.164 → 1.14, exit 0). After removing that text and most
of a panel it was laid out again (empty space 7.27% → 1.54%), and a third run changed nothing. The rule keeps
a page only when the new layout is not better by 1% of the page area (`assets/poster.html:716`), so the worst
case is an improvement under 1% never taken. `DECISIONS.md` item 6 gives "2.5 points" (the `best` rule);
the default layout's rule is the 1% one: say both.

### C16. Note. Order keeping holds
`results-first`, `story`, `hero`, `side-by-side`, `figure-led` and `best` left the six panels in order
(`reordered: false`). With `--allow-reorder`, `results-first`, `hero` and `side-by-side` moved panels and the
report said `reordered: true`.

### C17. Note. Test suite
`node evals/run.mjs`: 128 passed, 0 failed, 0 skipped in 366.7 s, here as root with the sandbox off. The claim
"as an unprivileged user with the sandbox on" was not reproduced by this review. CI check `offline-tests` on
`ada27f6`: success.

---

## 2. Experiments and numbers

### N1. Major. "634 of 638 pass" is reported without what the passing posters look like

- Where: `docs/benchmark/EXPERIMENTS.md` (offline benchmark), `PROGRESS.md` log, `DECISIONS.md`.
- What: a pass means the verdict matched the case and no hard disagreement was measured. Blank blocks,
  whitespace and cramped text are not part of a pass. The run's own summary says so, and the documents the
  author will read do not.
- Evidence: `benchmark/results/20261224T011914Z-48ec5a0/summary.md`: of 271 print-ready renders, "Scenarios
  with a blank rectangle of 4% of the page or more inside one panel: 204"; `plugin_waste_pct` median 12.4, p90
  28.86, max 62.9; largest blank in a panel up to 38.13% of the page; 59 scenarios with small figure lettering
  not flagged; 16 with cramped text. `artifacts/L2-render-AP-004-e-A1-portrait-columns-2.png` is PRINT_READY
  and counted as a pass: three half-empty panels and a column set one word a line.
- Fix: add those four numbers and that picture beside the pass counts (wording below).

### N2. Major. "54 base cases" are not 54 independent inputs, and none is built from a paper

- Where: `EXPERIMENTS.md`, `PROGRESS.md` ("54 cases, 638 scenarios"), `benchmark/README.md`.
- What: all 54 posters are generated by `benchmark/tools/make-fixtures.mjs` from seven invented topics and
  three translations in `tools/topics.mjs` (`tide, leaf, quorum, moss, kiln, night, ferry, mossZh, mossBi,
  tideZh`), using the plugin's own template. Titles repeat: one title is on 16 posters, another on 9. The
  posters are already written: no step from a paper to a poster is tested at L0-L2. 54 of the 638 scenarios
  (`static-fixture`) check the benchmark's own fixtures, and 13 scenarios expect `consistent`, which accepts
  either verdict. The plugin's browser sandbox was off for every run (`chromium_sandbox: off (root container)`).
- Fix: say so in `EXPERIMENTS.md` and in the pull request (wording below). The request asked for 30 to 40
  independent base cases; by content there are seven to ten.

### N3. Minor. Expectations changed after the first run: tightened, not loosened
`git log -p -- benchmark/tools/make-fixtures.mjs`: `AP-011-f` went from `print_ready` + `harness_fails` to
`needs_repair [placeholders]` (the `harness_fails` line was dropped in `48ec5a0` and restored in `ada27f6`);
`AP-011-g` from `not_print_ready` to `needs_repair [density]`. Both follow plugin fixes. Six scenarios were
re-run after the fixture changed and merged into the run labelled `48ec5a0`; the summary says so, but
`fixtures_sha256` in that run's `run.json` is then not the hash of the fixtures that produced those six lines.
Fixtures and first results arrived in one commit (`8e60a67`), so tuning before that commit cannot be seen.

### N4. Minor. Checks that cannot fail, or do not count
`expected.verdict: "consistent"` (13 scenarios, `AP-001-f`, `AP-005-b`); `void missingGlyph` in
`benchmark/lib/l2.mjs` (computed, unused); `default_layout_settles` is measured (24 of 25) and not part of the
stability verdict; `l2.mjs` still writes `plugin: "the plugin has no anonymity check"`. Must-fail cases: 67 of
67 failed the named check in the second run; none was found passing for another reason in the lines read.

### N5. Numbers recomputed (27)

| Statement | Recomputed from | Result |
|---|---|---|
| 638 scenarios, 54 base cases | both `results.jsonl` | 638 lines, 638 unique ids, 54 case ids |
| L0 60, L1 156, L2 422 | `evaluation_level` | match |
| First run 607 pass, 31 fail | `20261224-ae2d931/results.jsonl` | match |
| Second run 634 pass, 4 fail, all `edit-overflows-fitted-layout` | `...48ec5a0/results.jsonl` | match |
| Nine findings | `ls benchmark/findings` | 9 files and a README |
| Stability 25 of 25, byte-identical | `identical_html_3_runs` | 25 of 25 |
| Planted defects 63 of 64 (first run), then all | `summary.md` of each run | 63/64, 67/67 |
| 262 print-ready renders, quality 94 to 100 (first run) | `metrics.plugin` | 262; min 94, max 100 |
| 4 of 8 text edits overflow under `--layout keep` | `scenario.variant` | text: 4 pass, 4 fail |
| 128 tests | `node evals/run.mjs` | 128 passed, 0 failed |
| 88, 105, 124 tests at `main`, `88aa110`, `72d4c86` | static count of `test("` plus the 24 made in loops | 88, 105, 124 |
| 19 required checks | `health.mjs` on the fixture | "required checks 19/19" |
| 63 builds in rounds 3 to 5 | FACTS: 27 + 18 + 18 | 63 |
| Commit hashes `88aa110 07524e0 abd64d1 f9dcb28 ae2d931 48ec5a0 72d4c86 074be48 168afaa` | `git cat-file -t` | all commits |
| Validator: no findings | `agy plugin validate --strict --json` | `"findings": []` |
| Manifest against the schema it names | fetched the URL (HTTP 200), `jsonschema` | no errors |
| Round numbers in `EXPERIMENTS.md` (962, 605, 602, 51/97, 55/64, 59/65, 53/57, 7/0/1, 6/3/2, 1.52 → 0.54) | FACTS | match |

### N6. Mismatches

| Where | Says | Is |
|---|---|---|
| `CHANGELOG.md` 1.1.0 header | "28 commits after `main` ... up to `72d4c86`" | 27 (`git rev-list --count main..72d4c86`); the branch has 33 |
| `docs/audit/current-state.md:5` | "`main` plus 28 commits" | 27 |
| `README.md:112` | "124 tests on that branch" | 128 |
| Pull request body | "106 passed"; "Still to land: audit documents, the offline benchmark ..." | 128; those have landed |
| `executive-summary.md`, `antigravity-dx-study.md`, `science-skill-case-study.md` | "19 commits", "105" tests, "nine scripts", "21 files, about 420 KB", "`SKILL.md` (241 lines)" | 33, 128, ten, 22 files and 423,237 bytes, 335 lines |
| `executive-summary.md:50` | "Tables are still not extracted from PDFs." | `tables.mjs` exists since `72d4c86` |
| `science-skill-case-study.md` 3.6 | "branch not yet run in CI" | CI `offline-tests` succeeded at `074be48` and `ada27f6` |
| `docs/benchmark/PROGRESS.md:21` | "`agy` 1.5.31 is installed here" | `agy --version` → 1.6.3 |
| `CHANGELOG.md` 1.1.0 | no entry for `48ec5a0` | density over 1,500 and an empty panel are hard failures; `--size` to a narrower board; bleed tolerance; thousands separator; TeX percent |
| `SECURITY.md:78`, `DECISIONS.md` 13 | a table it cannot structure "gets no file" | see C4 |

### N7. Numbers that did not trace to FACTS, a result file or a test

- `EXPERIMENTS.md`, "Measured changes": "92 / 18" after the extraction rewrite; "mean ≈ 630 words/m², 20
  flagged" → "≈ 420, 5 flagged"; "1 reordered → 0"; "4 better, 1 worse"; "0 false positives".
- `DECISIONS.md`: "Eight builders could not reach the A1 target"; "Three builders reported results placed
  before the method"; "3–4 points"; "about 420 on average".
- Research documents: "Five internal evaluation rounds" (FACTS records rounds 2 to 5); "ten conference papers"
  (only the message of commit `7b461d2`); "eleven official pages" and every quotation from them (read through a
  summarising tool; not checked here); `agy` "1.5.31 to 1.6.1 to 1.6.3 within the study period" (1.6.3 seen).
- `SECURITY.md:199`: "124 passed ... as an unprivileged user with Chromium's sandbox on" (not reproduced).
- `CHANGELOG.md`: 45, 84 and 86 tests for 1.0.0 to 1.0.2 (not recounted).

They may be right; they need a source line ("private evaluation repository, round n notes") or removal.

---

## 3. Privacy and licensing

### P1. Major. The pull request body names another AI vendor's product
`gh api repos/dekunsun/academic-poster-antigravity/pulls/1 --jq .body` ends with a "Generated by" line that
names another vendor's coding product and links to its site. The project rule is not to name other AI vendors
or their products. The page is public. Fix: the author decides; if the rule stands, remove the line. Commit
messages on the branch carry no such line (`git log main..HEAD --format=%B` searched).

### P2. Note. Other vendors' model names are in the author's own example, on `main` already
Not added on this branch (the same lines are in `main`; commit `f38344d` restored them on purpose):
`evals/fixtures/bio/poster.html:323-324`, `examples/bioevidencebench/poster.html:326-327`,
`examples/bioevidencebench/poster-portable.html:326-327`, `examples/bioevidencebench/poster-report.json:511-560`,
`claims.json:363,379` in both folders, and `source/README.md:155,223,225,227,228,229` in both folders (the
last also name the vendor's assistant). They are the subject of the author's research. No file added on the
branch names another vendor or product (searched every changed text file and every added line of
`git log -p main..HEAD`).

### P3. Minor. An arXiv identifier in the skill text
`plugins/academic-poster/skills/academic-poster/references/evidence.md:9`: "arXiv:2603.12612" (on `main`
already). It has the form of a real paper's id. Replace it with one that cannot exist ("arXiv:0000.00000").

### P4. Minor. Container paths
`docs/audit/workflow-review.md:651` and `experiments/rating-page/README.md:74` contain
`/opt/node-tools/node_modules`. Write `/path/to/node_modules`.

### P5. Note. What was searched and found clean
Added lines of the branch: no e-mail address, token, session address, home-folder path or internal host name.
Hosts in added lines: `www.w3.org`, `antigravity.google`, `example.invalid`, `example.org`, `json-schema.org`,
`github.com`. Fixtures: authors "Mira Testcase", "Jon Fixture", "Lin Sample" and the like, institutes
"Example Institute", "Placeholder University"; footer "Synthetic benchmark fixture: invented project, people
and numbers"; `benchmark/l3` inputs invented ("Dr. Leopold Ramanauskas", "Halvorsen Institute"). Two result
pictures were opened (`AP-004-e`, `AP-007-b` in the second run): synthetic content only. No "Built with
Antigravity", no logo, no statement that the plugin is published, approved, listed, reviewed or endorsed. No
person other than the author is named. Result folders hold pictures and measurements only, no PDF.

---

## 4. Product experience

### S1. Major. Two hard gates are not in the skill text
`SKILL.md:271` lists density under "Advice only"; `references/checks.md:50` and `references/layout.md:66` say
the same ("gives density advice above 600"). Since `48ec5a0` density over 1,500 fails, and a panel with a
title and no content fails under `placeholders`, which the table describes only as "the template's own text".
An agent meets both as surprises. Fix: add both to the hard-gate table and to `checks.md` and `layout.md`,
after C3 is settled.

### S2. Major. `SKILL.md` never says where to run the scripts from
See C1. If the working-folder rule stays, the skill must say "run from the work folder, never from a folder
received from someone else"; better, make the code not depend on it.

### S3. Minor. "the same input gives the same poster" (`SKILL.md:190`, `layout.md:111`)
True on one machine in 25 of 25 cases. The project's own friction log (F-14) records a layout that differed
between machines because fonts differ. Wording below.

### S4. Minor. Tables
`SKILL.md:112` ("for each table it can tell into columns") reads as if every file written is sound. The script
writes `?` tables with warnings (C4). Add: "A file marked `?` is a guess: do not cite it until you have
compared every row with the page."

### S5. Minor. Asking
A normal build still stops three times: board and colour, which of three drafts, which of twelve looks. The
"you choose" rule covers an unattended run. Consider making the looks gallery an offer after delivery.

### S6. Minor. `plugins/academic-poster/README.md` is unchanged on the branch
It does not mention tables or the anonymity check, and says "Poppler only for PDF inputs" while the anonymity
check's PDF search and `tables.mjs` also need it. Not wrong, but stale beside the root README.

### S7. Minor. `docs/audit/workflow-review.md` has no "since this audit" block
Its summary table still says named presets reorder silently and `--allow-reorder` is not in `SKILL.md`; both
were fixed. `current-state.md` and `platform-parity.md` have such a block; this file needs one.

### S8. Note. Claims in `SKILL.md` checked by running the script

| Claim | Result |
|---|---|
| `--size <board>` changes the board and saves it | holds (`A0-landscape`, `48x36in`, `36x48in`, `72x48in`, `90 x 120 cm`; PDF sizes match) |
| `--layout rows` keeps the columns | holds (columns unchanged, rows and scale refitted) |
| `--allow-reorder`; the report says `reordered: true` | holds |
| `--dry-run --preview trial.png` writes that one picture | holds (poster and PDF hashes unchanged) |
| `figures.mjs --redo`: box, caption, number and id stay | holds; but see C5 |
| `tables.mjs` lists what it cannot tell into columns | partly; see C4 |
| `health.mjs --anonymous` fails on a term, address, QR code, author line | holds for plain cases; see C7, C8 |
| Template text left on the poster fails | holds; also fails real text, see C2 |
| Round 4 is refused | holds (`STOP_AFTER_3_ROUNDS`) |
| Coverage is of 19 required checks | holds |

Not delivered as the root README words it: "Tables in a PDF are read into rows and cells, so ... a value from
the wrong column fails" holds only for tables read correctly (C4).

---

## 5. Platform compatibility

- **OK.** `agy plugin validate --strict --json plugins/academic-poster` → `"findings": []`, `skills: 1`,
  every other component 0 (`agy` 1.6.3). `plugin.json` validates against
  `https://antigravity.google/schemas/v1/plugin.json` (fetched, HTTP 200; no errors).
- **OK.** `SKILL.md` is 18,815 bytes, under the 24,000 the test allows. The skill folder is 17 files and
  zips to 134,837 bytes: under 2 MiB and 100 files.
- **OK.** No network use in the scripts: no URL, `fetch`, `node:net`, `node:http(s)` or socket. Child
  processes: `node` on the plugin's own scripts, `pdftotext`, `pdfinfo`, `pdftoppm`, `pdftocairo`, `fc-list`,
  all with argument lists. The page is loaded with every non-file request aborted.
- **X1. Minor.** In Remote (one probe by the author: no Poppler, no Playwright) `tables.mjs`, PDF figure
  extraction and the PDF half of the anonymity check cannot run. `health.mjs:109-112` adds the PDF's text only
  when `pdftotext` exits 0, but the PASS line says "in the poster or its PDF" whenever a PDF file exists. With
  a PDF and no Poppler the line would claim a search that did not happen (read from the code, not run). Fix:
  word the line from what was searched, and report the PDF as not searched.
- **X2. Note.** No real Antigravity agent run exists: L3 is NOT RUN. Every document read says so
  (`BLOCKERS.md`, `EXPERIMENTS.md`, `PROGRESS.md`, the three research documents, the pull request). The L3
  self-test results are labelled `local-scripts-selftest`, `platform: null`. No document was found that blurs
  this. The nearest risk is the readiness table of the executive summary ("Ready for more users"), see R3.
- **X3. Note.** The benchmark and this review ran with the browser sandbox off.

---

## 6. Research credibility

### R1. Major. Platform behaviour stated as fact on the strength of a summarising tool or one observation
- `antigravity-dx-study.md:28` and `executive-summary.md:39-40`: "A plugin installed locally was not present
  in Remote sessions; the documentation says so". The first half is one observation by the author; the second
  rests on a summary of a page.
- `executive-summary.md:43`: "The documented route is an intake form."
- `executive-summary.md:33`: "Size limits for skills are documented with numbers." FACTS has the limits as
  seen in the product's upload dialog.
- `executive-summary.md:32`: "The same folder worked as a plugin skill and as an uploaded personal skill":
  seen once, in a conversation with no project; inside a project another skill was offered.
- `developer-friction-log.md` F-10 title: "Size and budget limits are documented".
The method sections do carry the caveat; the sentences themselves do not. Wording below.

### R2. Major. The executive summary is stale and contains a false statement
See N6: commits, tests, files, scripts, and "Tables are still not extracted from PDFs". It is the document
most likely to be read alone.

### R3. Major. Readiness calls rest on the project's own scripts judging the project's own output
`executive-summary.md` readiness table: "Evidence integrity on unseen papers: Meets its target (0 unsettled of
602)"; "Package, scripts, evidence chain on Linux: Ready for more users". `science-skill-case-study.md` 3.6:
"Evidence integrity: Go", "Print fidelity: Go", "Security controls: Go". The builder, the judge and the fixer
are the same kind of agent, no person rated anything, no platform agent ran, and this review found C1 to C7 in
an afternoon. The limits are stated elsewhere in each document, not in these tables. Wording below.

### R4. Minor. Evidence classes
Used consistently in the friction log (every entry has a class; F-17 and F-26 are marked down correctly). The
study's summary section drops the class when it repeats a finding (R1). `future-directions.md` uses a second
set of labels (`[OBSERVED]`, `[DOC]`, `[REPO]`): map them to the five classes or say they are the same.

### R5. Minor. Recommendations
The three recommendations follow from the evidence given. "Confidence: High" on recommendation 1 and 2 rests
on one probe and on pages read through a summary; "High that the need was met by this project; Medium that
the platform lacks it" would be accurate, as recommendation 3 already does.

### R6. Note. Limits beside quality numbers
"Same kind of agent" and "no human rating" are stated in `EXPERIMENTS.md`, `BLOCKERS.md`, the three research
documents and `current-state.md`. They are missing where quality numbers appear in the pull request body
("three rounds, 63 builds") and in the first section of the executive summary (the limits come 50 lines later).

---

## Verdict

| Area | Verdict |
|---|---|
| 1. Code | **Not OK** until C1 to C7 are fixed: one trust-boundary hole in the documented usage, two new gates that fail legitimate posters, three provenance faults, one check that passes on nothing |
| 2. Experiments and numbers | **OK with fixes**: result files are sound and recompute; the prose omits what a pass leaves out and how narrow the fixtures are; a dozen numbers have no source line |
| 3. Privacy and licensing | **OK with fixes**: branch content is clean; one vendor name in the pull request body; two small items |
| 4. Product experience | **OK with fixes**: the skill text lags the code on two hard gates |
| 5. Platform compatibility | **OK**: package valid, small, offline; no real agent run, said plainly everywhere |
| 6. Research credibility | **OK with fixes**: careful below the surface; the summary layer is stale and firmer than its evidence |

## Majors in priority order, with the fix

1. **C1 / S2** `lib.mjs:82`, `render.mjs:227`: drop `process.cwd()` from the module bases (or skip it when it
   is the poster's folder, an ancestor or a descendant); test from inside the poster's folder; correct
   `CHANGELOG.md`, `DECISIONS.md` 12, `SECURITY.md:54-59`.
2. **C4** `tables.mjs`: write no file when two captions claim one region; make `claims.mjs` refuse a `?` table
   as a Verified source until it is marked checked; correct "refuses rather than guesses".
3. **C2** `render.mjs:75,172`: match whole elements against the template's strings, "Author Name" only in the
   byline.
4. **C3 / S1** `render.mjs:298`: tie the density failure to type size or board area; document it and the
   empty-panel failure in `SKILL.md:271`, `checks.md:50`, `layout.md:66`, `CHANGELOG.md`.
5. **C7** `health.mjs:100-103`: exit 2 on no usable term, an unreadable `@file`, or a value starting `--`.
6. **C5** `figures.mjs --redo`: refuse a PDF whose hash is not the recorded one.
7. **C6** `figures.mjs`: mark `?` a crop whose left or right edge cuts through ink; widen past a short caption.
8. **P1** pull request body: remove the vendor line if the project's rule stands (author's decision).
9. **R2** `executive-summary.md`: bring counts up to date; delete "Tables are still not extracted from PDFs".
10. **N1** `EXPERIMENTS.md`, `PROGRESS.md`, pull request: put the blank-block, whitespace and cramped-text
    numbers beside the pass counts.
11. **N2** same places: say the 54 cases come from seven invented topics and one generator, are finished
    posters, and ran with the sandbox off.
12. **R1** `antigravity-dx-study.md:28`, `executive-summary.md:32-43`, friction log F-10: attach the evidence
    class to each sentence.
13. **R3** readiness and Go / No-Go tables: reword the calls that rest on self-judging.
14. **N6** update the stale counts in `CHANGELOG.md`, `README.md:112`, `current-state.md:5`,
    `PROGRESS.md:21`, the case study and the pull request body.

## Statements to reword

| Where | Now | Proposed |
|---|---|---|
| `CHANGELOG.md`, Safety | "Playwright, `jsqr` and `pngjs` are never loaded from the poster's own folder" | "... are loaded from the plugin's folder and `NODE_PATH` only" (after the fix). Until then: "... are not loaded from the poster's folder when the scripts are run from another folder; the folder they are run from, and its parents, are trusted" |
| `SECURITY.md:55-56` | "so a poster folder received from someone else cannot supply code that runs outside the browser" | "A poster folder received from someone else can still supply code if the scripts are run from inside it: run them from your own work folder" (or delete after the fix) |
| `DECISIONS.md` 13, `CHANGELOG.md` | "Table extraction refuses rather than guesses" | "Table extraction writes a table when it finds columns, marks doubtful ones `?`, and lists the rest with a reason. A `?` file can be wrong, including which table it belongs to" |
| `DECISIONS.md` 10 | "far above any real poster seen in the trials (about 420 on average)" | "far above the posters of the trials, which were A0, A1 and 48×36 in. On A2 the line is reached at 375 words" |
| `SKILL.md:190`, `layout.md:111` | "the same input gives the same poster" | "the same input gives the same poster on the same machine; other fonts can change the layout" |
| `EXPERIMENTS.md`, offline benchmark | "634 \| 4" with the note on the four | add: "A pass is about verdicts and measurements agreeing, not about looks. Of 271 print-ready renders, 204 had a blank rectangle of 4% of the page or more inside a panel, and the plugin's empty-space figure had a median of 12.4% and a maximum of 62.9%." |
| `EXPERIMENTS.md`, first line of that section | "54 base cases in 12 task categories" | "54 base cases in 12 task categories, generated from seven invented topics (three also in Chinese or bilingual) with the plugin's own template. They are finished posters: no step from a paper to a poster is tested here. The browser sandbox was off." |
| `executive-summary.md:39-40`, `antigravity-dx-study.md:28` | "A locally installed plugin is not present in Remote sessions; the documentation says so" | "A plugin the author installed locally was not present in a Remote session (seen once). A documentation page, read through a summarising tool, appears to say the same" |
| `executive-summary.md:43` | "The documented route is an intake form." | "The only route found on the pages opened is an intake form (pages read through a summarising tool)." |
| `executive-summary.md:33` | "Size limits for skills are documented with numbers." | "Size limits for uploaded skills are shown in the upload dialog (2 MiB, 100 files; seen by the author)." |
| `executive-summary.md:50` | "Tables are still not extracted from PDFs." | "Table extraction was added on the branch and has had no trial on real papers." |
| `executive-summary.md` readiness | "Evidence integrity on unseen papers \| Meets its target (0 unsettled of 602)" | "... \| 0 unsettled of 602 by the project's own check; builder, judge and fixer were the same kind of agent; not checked by a person" |
| `executive-summary.md` readiness | "Package, scripts, evidence chain on Linux \| Ready for more users" | "... \| Tests pass on Linux; ready for a supervised trial with a few users" |
| `science-skill-case-study.md` 3.6 | "Evidence integrity ... Go"; "Print fidelity ... Go" | "Go on the project's own measurements; unconfirmed by a person or a platform run" |
| Pull request body | "106 passed"; "Still to land ..." | "128 passed"; delete the list of what has landed; add "Quality numbers come from builds by a general coding agent judged by the project's scripts; no human rating; no Antigravity agent run" |

## What I did not check

- No run on a real Antigravity agent, in Remote, on macOS or on Windows. No run with the browser sandbox on,
  and none as an unprivileged user.
- The private evaluation repository: every round-3 to round-5 number was compared with FACTS only.
- The official pages D1 to D11 and every quotation from them. Only the schema URL was fetched.
- `claims.mjs` changes (Chinese text, `∼`, slash names, thousands separators, TeX percent) beyond the test
  suite passing; `variants.mjs`, `drafts.mjs`, `style.mjs`, `settings.mjs`; the editing toolbar in a browser.
- The stale-PDF and "failed run leaves earlier files" promises (covered by tests, not re-run by hand).
- `docs/audit/platform-parity.md`, `technical-debt.md`, `future-directions.md` and the body of
  `workflow-review.md` were searched for numbers and vendor names, not read line by line. The sibling
  repository was not opened, so no parity claim was verified.
- Only 2 of the 38 result pictures were opened; `benchmark/l3/tasks` inputs were sampled by search.
- C4 and C6 rest on one synthetic PDF each; how often they occur on real papers is unknown.
- X1 (anonymity wording with a PDF and no Poppler) was read from the code, not run.
- Whether the "Generated by" line of the pull request is required by the author's tooling.
