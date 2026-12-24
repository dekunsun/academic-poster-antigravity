# Changelog

The plugin is in development and submission stage. Versions are the `version` field of
`plugins/academic-poster/plugin.json`.

## 1.1.0 — unreleased

In development on the branch `feature/v1.1-evidence-layout` (34 commits after `main` at `168afaa`, made from
2026-12-22 to 2026-12-24, up to `e7b418f`; 27 of them up to `72d4c86`). It is not released. `plugin.json` on this branch still says
`1.0.3` until the author decides the version. Commit hashes are given so each line can be checked with
`git show`.

### Evidence

- A number with no `data-claim` is always untraced, also when it equals some claim's value (`de4abd0`).
- Both ends of a range are checked against the quote (`de4abd0`).
- A claim may cite the PDF itself; it is read through `pdftotext` (`de4abd0`).
- A number beside Chinese text, or in full-width digits, is counted as a number (`72d4c86`).
- `∼` before a number in the source means "about": showing the number as exact fails (`72d4c86`).
- Affiliation marks and the later numbers of a label ("Tables 2–5") are not findings (`3a0c769`).
- Names with a slash and seed, fold and layer labels are not findings (`72d4c86`).
- A joining word is not read as a unit; composed and decomposed letters match (`88aa110`).

### Figures and tables

- New `tables.mjs` reads a PDF's tables into `table-N.md` and `tables.json`; a claim can cite a column (`72d4c86`).
- `tables.mjs` writes a table when it finds columns, marks doubtful ones `?`, and lists the rest with a reason
  (`72d4c86`). A `?` file can be wrong, including which table it belongs to: compare every row with the page before
  citing it. In progress, not done: writing no file when two captions claim one region, and marking unchecked tables.
- Crops from a PDF are made at 600 dpi by default (`2f26673`).
- `figures.mjs --redo <figure> --dpi 1200` makes one crop again and keeps its record and id (`3a0c769`).
- Wrapped and colon-less captions are found; a crop stops at headings, tables and paragraph ends (`fdd7ca9`).
- A crop that holds sentences of text is marked `?` for a look; a heading inside the region is cut off (`b70d628`).
- Every missed, lettered or table figure is named (`3a0c769`).
- The small lettering inside each PDF crop is measured and recorded as `lettering_pt` (`f9dcb28`).
- Page headers, capital headings and manual crops are handled in extraction (`88aa110`).

### Layout

- Rendering a laid-out poster that still fits changes nothing unless a clearly better layout is found (`0214e94`).
- Every preset keeps the panel order; `--allow-reorder` lets one move panels and the report says so (`211f4ae`, `0214e94`).
- `--layout rows` keeps the columns and fits only the row heights and type (`211f4ae`).
- `--dry-run --preview <file.png>` writes a picture of the trial and nothing else (`211f4ae`).
- `--preset best` weighs figure area, small figures, shrunk type and cramped text (`ff43e38`, `211f4ae`).
- A `figure-led` preset gives each panel the width its figure needs; chosen by name only (`abd64d1`, `2a62261`).
- Figures are not capped in height unless their panel is marked `data-figures="small"` (`3876788`).
- A headline number too wide for its card is set smaller (`07524e0`).
- A short list can sit side by side in a wide panel (`53a09c2`).
- The key finding uses more of a wide masthead (`88aa110`).

### Checks

- New hard check `placeholders`: template text left on the poster fails; required checks go from 18 to 19 (`5897b6d`).
- `placeholders` also fails a panel that has a title and nothing in it (`48ec5a0`).
- `placeholders` compares whole elements with the template's strings, so "Author Name Disambiguation" or a method
  written as "Step one. ..." no longer fails (`e7b418f`).
- `density` becomes a hard failure for a wall of text. First made on the count alone, over 1,500 words/m² (`48ec5a0`),
  which failed ordinary posters on small boards; it now fails only when the count is over 1,500 words/m² and the body
  type is under the board's floor, and is advice otherwise (`e7b418f`).
- Type advice names panels where text is set too narrow to read (`48ec5a0`).
- An overflow under `--layout keep` says how to refit: `--layout rows`, or lay the page out again (`48ec5a0`).
- `--size` to a narrower board refits the page (`48ec5a0`).
- The PDF size tolerance with bleed is 1.5 pt, since both the sheet and the offset are rounded (`48ec5a0`).
- A count with a thousands separator ("1,836 events") is not read as a year; a TeX `\%` in a source is read as a
  percent sign (`48ec5a0`).
- New asked-for check: `health.mjs --anonymous` searches the poster and its PDF for identifying text (`cdf5d7b`).
- `images` fails for a figure drawn out of its own shape (`0214e94`).
- Vector figures get no resolution advice (`0214e94`).
- A picture replaced after export makes the PDF stale in `health.mjs` (`b61ea46`).
- Overflow also covers flow nodes, stat cards, table cells, split halves and text spilling out of its block (`c04bc18`, `88aa110`).
- A 2 px overflow no longer rounds to a fit (`ff43e38`).
- Whitespace advice names a bare patch inside one panel and blank strips around a figure (`446cef7`, `796504e`).
- Density counts the panels only (`88aa110`).
- Type advice reads body size from running text and names the smallest element (`f9dcb28`).
- Resolution advice says when 600 dpi is not enough (`446cef7`).

### Safety

- Playwright, `jsqr` and `pngjs` are loaded only from the plugin's own folder, the folders on `NODE_PATH` and the
  person's `~/.academic-poster`; never from the working folder, the poster's folder or a parent of either. The first
  version of this rule (`72d4c86`) still trusted the working folder, which is the poster's folder in the usual way of
  running; fixed in `e7b418f`. Install with `npm install --prefix ~/.academic-poster playwright-core` (and
  `jsqr pngjs` for QR decoding).
- A long `--json` report is written in full before the script exits (`fb50ad6`).

### Docs and tests

- 124 tests at `72d4c86` and 128 at `48ec5a0`, up from 88 on `main` (more since; see CI).
- Offline benchmark in `benchmark/` (`8e60a67`, `ada27f6`): 638 scenarios, 634 pass and 4 fail at `48ec5a0`. The 54
  cases behind them are finished synthetic posters from 7 invented topics, made by one generator with the plugin's own
  template; 54 of the scenarios are fixture self-checks; the browser sandbox was off in the benchmark container. A pass
  is about verdicts agreeing, not looks: of the 271 renders called print-ready, 204 had a blank rectangle of 4% of the
  page or more inside one panel, and the plugin's own empty-space figure had a median of 12.4% and a maximum of 62.9%
  (recomputed from the run's `results.jsonl`; method in `docs/benchmark/EXPERIMENTS.md`).
- Independent review of the branch at `ada27f6` in `docs/audit/independent-review.md`; status of each finding in
  `docs/audit/review-response.md`. Still in progress: `figures.mjs --redo` refusing a different PDF, a `?` mark for a
  crop whose picture continues past its edge, and `health.mjs --anonymous` stopping when it has no usable term.
- Audit of the current state, parity with the sibling plugin and technical debt in `docs/audit/` (`db4750f`).
- Review of twelve user paths, and a package for a real agent session, status not run (`96416f2`).
- Developer-experience study, friction log and case study in `docs/research/`, first draft (`923e3bc`).
- Benchmark progress, decisions, experiments, blockers and next steps in `docs/benchmark/` (`b61ea46`).
- Skill instructions: anonymous posters, unpublished material, asking once, replacing a figure, work in progress.
- `SECURITY.md`: dry run, backups and module loading stated as the code does them.

## 1.0.3 — 2026-12-22

Version set in `a6771e1`; not tagged. Two later commits on `main` keep the same number.

- A Chrome, Chromium or Edge already on the machine is driven through Playwright (`168afaa`).
- The browser sandbox state is read back from the running browser, not assumed (`168afaa`).
- Wording of the examples of names with digits in the evidence rules (`d81696a`).
- Model labels in the example, the fixture and the README pictures changed, then restored (`a6771e1`, `f38344d`).
- 88 tests.

## 1.0.2 — 2026-12-19

Version set in `b366334`; tag `v1.0.2`.

- The in-page Check dialog shows text as written and never parses it as HTML.
- The looks gallery leaves out a look with a part-empty panel when fuller looks exist (`ad5c5b4`).
- 86 tests (as recorded at the time; not recounted in the independent review).

## 1.0.1 — 2026-12-18

Version set in `9d78247`; tag `v1.0.1`. Hardening continued on 2026-12-19.

- Rendering, file handling and evidence checks hardened (`9d78247`).
- The browser sandbox is required; a failed version never replaces one that passed (`5f9fe37`).
- Shorter listing description (`0b9cfc2`).
- 84 tests at `5f9fe37` (the CI run linked in `SECURITY.md`; not recounted in the independent review).

## 1.0.0 — 2026-12-18

First version; tag `v1.0.0` at `7ee2a6c`.

- Poster template: board sizes, grid, five type sizes, layout search, editing toolbar.
- `render.mjs`: layout, exact-size PDF, preview, layout and print checks.
- Evidence, figure, health, drafts, style and settings scripts.
- Styles, named palettes, a research-question line and the looks gallery (`variants.mjs`).
- Diagrams drawn in the page.
- Offline test suite and CI: 45 tests (the CI run linked in `SECURITY.md`; not recounted in the independent review).
