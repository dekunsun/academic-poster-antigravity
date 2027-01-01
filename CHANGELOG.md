# Changelog

The plugin is in development and submission stage. Versions are the `version` field of
`plugins/academic-poster/plugin.json`.

## 1.1.0 — unreleased

In development on the branch `feature/v1.1-evidence-layout` (55 commits after `main` at `168afaa`, made from
2026-12-22 to 2026-12-24, up to `61a6cad`; 50 up to `2deeb01`; 47 up to `a6cb636`, 37 of them up to `498e78c`, 34 of them up to `e7b418f` and 27 up to `72d4c86`). It is not released. `plugin.json` on that branch says
`1.0.4`, whose security fixes it includes. Commit hashes are given so each line can be checked with
`git show`.

### Release candidate 3

`integration/v1.1.0-rc3` starts from release candidate 2 (`3b73065`), which stays as it is for comparison. What
changed, why, and what was measured: `docs/audit/integration-rc3/RC3.md`.

- **`--preset best` is faster, with the same pages.** Within one search a set of tracks is measured once; two
  named layouts that start from the same bands and tracks are searched once. On the 36 posters built from real
  papers every page and every layout report is the same as before.
- **A column layout does not shrink the page's main figure.** `best` still tries `newspaper` and `spotlight` on
  landscape boards. On a page that stands in rows it uses one only if the main figure (the largest figure of the
  results panel, or of the page when that panel has none) keeps at least 60% of the area it has in the best row
  layout; otherwise the report lists the layout as passed over, with both sizes. By name the layout is used all
  the same.
- **`--repair` holds a boundary to 2% of the page height again.** The wider limit of release candidate 2 (2% of
  the page height or two lines of body text, whichever is more) is now asked for: `--repair-limit lines`.
- **The benchmark** counts refusals that keep their word as a figure of their own; the four edit scenarios fail
  as before. The repair evaluation runs every edit the 2% limit leaves unmended through the wider limit too.
- **Tests** state their premises for every system (home folder, `?` in file names, the maths font, the font of
  the printed fixtures, numbers that were true with one font). Nothing is removed or expected to fail; two tests
  that need a shell script as a stand-in browser are listed as skipped on Windows.

### Release candidate 2 (integration)

`integration/v1.1.0-rc2` puts two lines of work together: the layout work of pull requests 5 to 7 and the
release candidate `2f90be3` (`release/v1.1.0-rc1`), which also holds `main` at `4171575`. `plugin.json` says
`1.1.0` from here on. Every item, with where it came from and how the two were reconciled, is in
`docs/audit/integration-rc2/LEDGER.md`. From the release candidate:

- **Safety:** `variants.mjs pick` refuses links, files outside its folder, files that are not the template and
  active content; a figure path through a linked folder is refused; any URI scheme in `<link>` or `<base>` is
  active content; a flood of unclosed tags is refused in linear time; target folders are checked before a write;
  a `%` in a file name no longer throws.
- **Evidence:** a label is told from a finding (`In Table 1, 99.4%`); leading decimals (`.87`), counts that look
  like years (`2048 tokens`), numbers in MathML, in drawn text and in CSS, vulgar fractions and every Unicode
  minus are read; comparator, `%` and unit are bound to one number; a sign or suffix just outside the marked span
  is caught; `Derived` formulas are validated; a hidden or negated qualifier does not count; `--accept-edits`
  clears a mark only when everything on that claim passes.
- **Numbers edited in the browser** are marked also when the edit is made in the paragraph around the number.
- **Checks:** the seven ways past `--anonymous` are closed; an unreadable QR code blocks `PRINT_READY`; a PDF that
  Poppler cannot read is `NEEDS_REPAIR`, Poppler missing is `PDF_UNVERIFIED`; the maths font is a check of its
  own with four states; missing glyphs are looked for in each element's own font stack; template text is also
  looked for in callouts, flow nodes and the colophon.
- **Figures and tables:** provenance reads every picture, `srcset` included; captions `Tab.`, `Table II`,
  `Table S1`; small vector figures are not taken for icons; an edited table file is kept as `.bak`.
- **Layout:** two column-flow layouts for landscape boards, `newspaper` and `spotlight` (panels stacked in
  columns, read down each column); a `.split` in a narrow column stacks its halves; the headline for empty space
  is never below the bare patches listed under it; `--repair` may move a boundary by 2% of the page height or two
  lines of body text, whichever is more.
- **Elsewhere:** npm packages are also found beside the Node binary; `#` and `?` in folder names; images are
  decoded before they are measured; the L3 grader and its self-tests; a second example
  (`examples/speclab-48x36in/`).

Made while putting the two together:

- The comparison of layouts finishes the layout it chose (a squeezed figure gets its room back, the search runs
  once more from where it ended, the widths inside panels are fitted) and then lets the page as it stood win
  unless the finished page is better.
- The invisible operators of MathML (U+2061 to U+2064) are not reported as characters without a font. The
  per-font glyph check failed a correct equation on a poster built from a real paper.
- `--preset best` reads each candidate's bare patches once.
- The benchmark's four edit scenarios keep their criterion (634 of 638); the checks of a well-made refusal that
  the release candidate added run on every refusal.
- Text files are checked out with LF on every system (`.gitattributes`). With Git's default conversion on
  Windows the shipped example no longer verified (it records hashes of its sources) and SKILL.md's frontmatter
  was not found.
- The offline tests start on Windows and macOS (the harness loaded a module by path and joined `NODE_PATH` with
  a colon). What passes and fails there is in `docs/audit/integration-rc2/PLATFORMS.md`.
- Known: `--preset best` takes about a fifth longer than before the two lines were joined; each line added work
  the other does not do, and the union does both.

### Evidence

- A number with no `data-claim` is always untraced, also when it equals some claim's value (`de4abd0`).
- Both ends of a range are checked against the quote (`de4abd0`).
- A claim may cite the PDF itself; it is read through `pdftotext` (`de4abd0`).
- A number beside Chinese text, or in full-width digits, is counted as a number (`72d4c86`).
- A number with its unit written straight after it (500ms, 300K) is counted; names such as 3D and ImageNet 21K are not. The
  rules are those of the Claude and Codex edition.
- `∼` before a number in the source means "about": showing the number as exact fails (`72d4c86`).
- Affiliation marks and the later numbers of a label ("Tables 2–5") are not findings (`3a0c769`).
- Names with a slash and seed, fold and layer labels are not findings (`72d4c86`).
- A joining word is not read as a unit; composed and decomposed letters match (`88aa110`).

### Figures and tables

- New `tables.mjs` reads a PDF's tables into `table-N.md` and `tables.json`; a claim can cite a column (`72d4c86`).
- `tables.mjs` writes a table when it finds columns and lists the rest with a reason (`72d4c86`). Rows that two
  captions could both claim are written under neither; both are listed in `not_extracted` with the reason (`498e78c`).
- A table written with any warning is marked unchecked: `"checked": false` and a `doubt` in `tables.json`, a first
  line `<!-- UNCHECKED: compare every row with page N before citing -->` in its file, and `?` on screen. `claims.mjs`
  refuses such a file as a source (`SOURCE_UNCHECKED`, counted as not verified) until every row has been compared
  with the page, the file corrected and that line deleted (`498e78c`). Most tables come out unchecked: on 18 private
  test papers, 46 were written without a warning, 91 unchecked and 24 refused (from the private evaluation record,
  not reproducible from this repository). A table without a mark has not been checked by anyone either: compare it
  with its page before citing it.
- Crops from a PDF are made at 600 dpi by default (`2f26673`).
- `figures.mjs --redo <figure> --dpi 1200` makes one crop again and keeps its record and id (`3a0c769`).
- `--redo` refuses, with exit code 2, a PDF whose SHA-256 differs from the one recorded for the crop
  (`origin.pdf_sha256`, or the hash in the list of inputs for an older record). A record with no hash cannot be
  compared: the crop is made with a warning (`498e78c`).
- A crop whose picture seems to continue past its left or right edge is marked `?` with the reason. It is only
  marked, not widened; the threshold was set on two private sets of papers and one synthetic page (`498e78c`).
- Wrapped and colon-less captions are found; a crop stops at headings, tables and paragraph ends (`fdd7ca9`).
- A crop that holds sentences of text is marked `?` for a look; a heading inside the region is cut off (`b70d628`).
- Every missed, lettered or table figure is named (`3a0c769`).
- The small lettering inside each PDF crop is measured and recorded as `lettering_pt` (`f9dcb28`).
- Page headers, capital headings and manual crops are handled in extraction (`88aa110`).

### Layout

- Rendering a laid-out poster that still fits changes nothing unless a clearly better layout is found (`0214e94`).
- A named layout comes out the same wherever the page started from: it is fitted from normal type and no longer
  inherits the size an earlier run left. Before, `--preset best` could change its own output on a second run (seen
  on a machine with other fonts) (`db0b7cc`).
- Every preset keeps the panel order; `--allow-reorder` lets one move panels and the report says so (`211f4ae`, `0214e94`).
- `--layout rows` keeps the columns and fits only the row heights and type (`211f4ae`).
- `--dry-run --preview <file.png>` writes a picture of the trial and nothing else (`211f4ae`).
- `--preset best` weighs figure area, small figures, shrunk type and cramped text (`ff43e38`, `211f4ae`).
- A `figure-led` preset gives each panel the width its figure needs; chosen by name only (`abd64d1`, `2a62261`).
- New, on request only: `render.mjs --layout keep --repair`, and a **Repair** button in the editor with Undo. A
  panel that a hand edit left at most two lines too tall gets the height it lacks from the nearest row that can
  spare it. One row boundary moves, by at most 2% of the page height; a figure in the giving row loses at most 8% of
  its height (held on the picture's own drawn height); type, columns, panel order and images are not touched; no
  new overflow, overlap or collapsed figure is accepted. Outside these limits it does nothing and says why. A second
  run changes no byte; the file from before is kept as `<name>.before-repair.html`. `--layout keep` without
  `--repair` refuses the page exactly as before (`48d561d`, `20649a0`).
- A first layout no longer leaves a panel mostly bare while measuring it as full: the bare height inside a block
  that stretches with its panel (`.split`) is counted, so the row search gives that row's height to rows that need
  it and the type can grow (`3009e07`). Found on a poster built from a real paper: a quarter of the page was a
  bare band, with every check passing.
- The type no longer ends larger at the cost of a squeezed figure. The search for the type size looks at the total
  figure area, as before, so one figure could become a strip while another gained what it lost. The search and the
  comparison of named layouts are unchanged; the page of the layout that was chosen is now looked at once, and
  when a figure on it is under 8% of the page height having given, in proportion, more of its height than the type
  gained, the type goes back until none is (`db0eff1`; chosen among eight variants on 36 real-paper posters and
  the benchmark, see `benchmark/findings/auto-layout-figure-traded-for-type.md`).
- The widths inside panels are fitted as the last step of a layout, on the rows, columns and type it found
  (`8f03c61`, `6b8ef7e`, `3ebb5e2`; branch `feature/v1.1-layout-fill`). The two halves of a `.split` and the shares of
  figures set side by side are searched: a picture takes the width that what stands beside it does not need. A
  move is kept only when the page fits and is better by its own measure; no figure under 12% of the page height
  loses height; the type is never touched. `--layout keep` and `--layout rows` leave these widths alone; a page
  that `best` keeps is changed inside its panels only for a gain of 1% of the page (`fitted: true` in the
  report). What the author wrote stays on the element (`data-inner0`) and every search starts from it. Nothing
  is kept that makes the page worse by the score its layout was chosen with, so a second run keeps the page.
- A figure on its own in a panel that its row holds down gets its caption set beside it (`data-cap="side"`), and
  the height the caption had, when that makes the picture at least 4% taller and leaves the caption a column it
  can be read in, and the page is no worse for it. `data-cap="below"` keeps a caption underneath (`6b8ef7e`,
  `3ebb5e2`).
- A named layout, `balanced` ("Rows by need" in the editor), cuts the panels into rows by the height each one
  needs, so that a short panel does not share a row with a tall one (`a585e6c`; branch
  `feature/v1.1-layout-groups`). Each panel is measured on its own at ten widths; a model ranks every way of
  cutting the panels, in their order, into two to five rows of at most three (four on a landscape board). The
  reading order is kept, and a panel with no picture and no points set across never gets a row to itself.
- `--preset best` also lays out the first three groupings of that ranking that the page's own rows and the named
  layouts do not have (`balanced`, `balanced-2`, `balanced-3`; `grouping` in the report gives the rows, such as
  `2-1-3`). A grouping by need carries 3 points against the page's own rows (a named layout carries 1.5) and is
  chosen on the finished page: when one leads, it and the layout it leads are both finished before one is used
  (`finishedScore` in the report). When none leads, `best` does exactly what it did before. It takes about a
  third longer.
- Figures are not capped in height unless their panel is marked `data-figures="small"` (`3876788`).
- A headline number too wide for its card is set smaller (`07524e0`).
- A short list can sit side by side in a wide panel (`53a09c2`).
- The key finding uses more of a wide masthead (`88aa110`).

### Checks

- New hard check `placeholders`: template text left on the poster fails; required checks go from 18 to 19 (`5897b6d`).
- The printed page is the page that was measured. In print the poster is one box that cannot break across pages;
  before, a figure in a short last row could be drawn taller in the PDF than on screen and push its caption out of
  the panel, in the PDF only, and the poster still read print-ready (`db0b7cc`).
- Figure captions are printed where the screen shows them. A check undid the "snug" figures (picture and caption
  drawn together) and did not put them back, so every exported PDF had its captions at the bottom of their boxes,
  up to 130 px below the preview on A0 (`3ee6183`).
- `print-size` also fails when a block of text on the page is not in the PDF's text (compared with `pdftotext`).
  Right-to-left text, ß printed as SS and ruby glosses are handled; a short block counts; without Poppler the
  detail says the text was NOT compared and `health.mjs` warns and sets `pdfTextCompared: false` (`db0b7cc`,
  `7b1ed19`, `3ee6183`).
- New verdict `PDF_UNVERIFIED`: every check passes and the claims are settled, but the PDF's text could not be
  compared with the page (Poppler is not installed, or `pdftotext` failed). The poster and its PDF are still
  written; the verdict is not `PRINT_READY`, the exit code is 3 and the `PDF_VERIFIED` stage stays off. Before, such
  a machine reached `PRINT_READY` with a warning (`48d561d`; the author's decision after the second review).
- The PDF text comparison also compares each table row as a whole, so a small table of short cells that only the
  print layout hides is seen (`48d561d`).
- The editor's toolbar, its overflow warning and the question before printing also appear in a window wider than
  the poster; after the browser's own print command the toolbar says what was printed. Overlapping blocks are
  measured in the poster's own pixels at any zoom (`48d561d`, `20649a0`).
- A wall of text is named `density` by `health.mjs` when fitting the page again in a dry run shows it only fits with
  type under the floor; a page that is a line over with its layout kept is an overflow and nothing more
  (`3ee6183`; a wider rule at `db0b7cc` was taken back after the second review).
- `placeholders` compares whole blocks: a sentence in bold closed with a full stop, a bold label inside a longer
  item and "Author Name" in a table pass; the template's key-finding line and its text inside `<em>` are caught
  (`3ee6183`).
- An edit that no longer fits: the editor says so at once and outlines the panel, Print asks first, and
  `render.mjs --layout keep` and `health.mjs` name the panel, the lines over and the ways out, least change first.
  The page is not refitted behind the author's back; a fitted text panel has under one line to spare, and that
  limit is documented (`7b1ed19`).
- With no browser, `render.mjs` says once that nothing was rendered and how to install the module (`db0b7cc`).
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
- `--anonymous` with no usable term (an empty value, a one-letter term, a list file that is empty or cannot be read,
  another flag taken as the value) exits 2 and reports no pass. Terms are compared after folding case, spacing,
  compatibility forms (NFKC), invisible characters and a small set of look-alike letters, and are searched in every
  attribute value, comments and style sheets as well as the text (`498e78c`). Not done: name variants and initials
  it was not given, obfuscated e-mail addresses, text inside pictures.
- `--anonymous`: a term needs at least two letters or digits; a term of punctuation only is a usage error (exit 2)
  and never a pass. Apostrophes and hyphens are compared whatever way they were typed (’ and ', ‑ and -)
  (`48d561d`).
- The whitespace advice's first number is never smaller than the bare patches it names; it then reads "at least
  N% of the page carries nothing" (`3009e07`).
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
- Nothing a person made is replaced without a copy (`cf58725`): a later `--repair` keeps its own copy of the file
  (`<name>.before-repair-2.html`, ...) and never replaces an earlier one; `tables.mjs` keeps a table file that was
  corrected by hand, or that it did not write, as `table-N.md.bak` before it writes its own reading, and says so.

### Docs and tests

- 161 tests at `61a6cad` (hosted `offline-tests`, and in the development container as an unprivileged user with
  the sandbox on). New: `evals/repair-tests.mjs`.
- A repair evaluation stands beside the benchmark (`benchmark/repair/`); the 638 scenarios and what they expect are
  unchanged, and the four edit scenarios still fail there because `--layout keep` must refuse. The evaluation adds
  two words or a sentence to each paragraph and list item of the 32 fitted clean cases (502 blocks), runs a sample
  of the edits that spill through `--layout keep` and through `--layout keep --repair`, and measures every repair
  itself. At `61a6cad` on the hosted runner: print-ready with the layout kept 2 of 119 sampled spilling edits (2%)
  on the runner's fonts and 1 of 120 (1%) on the reference fonts; after `--repair` 95 of 119 (80%) and 84 of 120
  (70%); the rest are refused with the reason and left as they were. No repair went outside its limits (0 of 176
  repaired pages); the four edits of the main benchmark are repaired on both font sets. Numbers and method:
  `benchmark/repair/README.md`, `benchmark/repair/results/`.
- A first design-quality evaluation on real papers, by automated raters only, is in
  `docs/research/design-quality-evaluation.md` (aggregate numbers; the posters themselves are not in the repository).
- A first automatic layout could leave a quarter of the page bare, or squeeze a figure to a strip while the type
  grew, with every check passing. Both were found on real-paper posters, traced to their cause and reproduced on
  replicas with invented content (`benchmark/findings/auto-layout-*.md`); both are fixed on the branch
  `feature/v1.1-layout-safety` (see Layout above), with tests from the replicas (`evals/first-layout-tests.mjs`).
  Measured on the 36 real-paper posters: 32 of 36 first layouts are unchanged, pages with a figure under 8% of the
  page height go from 4 to 1, the largest bare rectangle on any page from 28.3% to 3.4%, and every finished page
  comes out as before.
- Two items of that evaluation (a short half beside a picture, a figure that floats in its box) are taken up as
  far as they lie inside one panel (`benchmark/findings/auto-layout-short-half-beside-picture.md`,
  `auto-layout-figure-floats-in-wide-box.md`; tests in `evals/inner-width-tests.mjs`). On the 36 real-paper
  posters 14 of 36 first layouts change, none in type size: empty share lower on all 14, figure share higher or
  the same on all 14, the smallest figure taller on 8 and shorter on none. The bare area between panels (a short
  text panel beside a taller figure panel) is not changed by this.
- The part of those two items that lies between panels is taken up by rows cut by need
  (`benchmark/findings/auto-layout-rows-by-need.md`; tests in `evals/grouping-tests.mjs`; section 6.12 of the
  evaluation). On the 36 real-paper posters: where the builder had grouped the panels, 4 of 36 first layouts take
  a grouping by need (empty share lower on all 4, figure share higher on 3, body type smaller on 2) and 32 are
  the same in every number; with the panels two to a row, as in a draft, 12 of 36 take one (empty share lower on
  10, the smallest figure taller on 10, pages with a figure under 8% of the page height 4 to 1). What it gains,
  it gains around pictures; the area under short text panels hardly moves, and that part is still open.
- 154 tests at `2deeb01` (hosted `offline-tests`); 148 at `be0dee4` and 143 at `a6cb636` in the development
  container as an unprivileged user with the sandbox on. New: `evals/xenv-tests.mjs` (layout from any start, the
  printed caption, the PDF text comparison, the editor warning, the precise refusal).
- The benchmark was run on a second machine and on three font sets. All 20 failures of the first hosted run are
  accounted for in `docs/audit/cross-environment.md`: 14 were an error of the benchmark's own overlap detector,
  2 were plugin defects (above), 4 are the edit limit. The benchmark's detectors were corrected with the evidence
  kept, a self-test added, and the hosted job now runs two font sets. At `a6cb636` and at `2deeb01`: 634 of 638 on
  each run; the four are the edit limit.
- A second independent review at `a6cb636` found six Majors; what was done about each is in
  `docs/audit/review-response-2.md`. Tables: rows that a caption without a table could also claim are written under
  neither, and every caption seen is accounted for. Figures: a crop that cuts one long run of ink is marked `?`; a
  figure redone from a PDF that could not be confirmed is marked `?`. Modules: an entry on `NODE_PATH` that is not
  an absolute path is dropped with a note (`3ee6183`, `2deeb01`).
- A diagnosis of blank space on 20 sampled pages (`docs/audit/whitespace-study/`), a second independent review
  (`docs/audit/independent-review-2.md`) and a prototype kept out of the plugin (`experiments/keep-repair/`).

- 124 tests at `72d4c86`, 128 at `48ec5a0` and 136 at `498e78c`, up from 88 on `main`. At `498e78c`: 136 passed as an
  unprivileged user with the browser sandbox on (the maintainer's record), and
  `agy plugin validate --strict --json plugins/academic-poster` gave findings `[]`.
- Offline benchmark in `benchmark/` (`8e60a67`, `ada27f6`): 638 scenarios, 634 pass and 4 fail at `48ec5a0`. The 54
  cases behind them are finished synthetic posters from 7 invented topics, made by one generator with the plugin's own
  template; 54 of the scenarios are fixture self-checks; the browser sandbox was off in the benchmark container. A pass
  is about verdicts agreeing, not looks: of the 271 renders called print-ready, 204 had a blank rectangle of 4% of the
  page or more inside one panel, and the plugin's own empty-space figure had a median of 12.4% and a maximum of 62.9%
  (recomputed from the run's `results.jsonl`; method in `docs/benchmark/EXPERIMENTS.md`).
- Independent review of the branch at `ada27f6` in `docs/audit/independent-review.md`; status of each finding in
  `docs/audit/review-response.md`. The seven Major code findings (C1 to C7) are fixed in code, C1 to C3 at `e7b418f` and
  C4 to C7 at `498e78c`, each with the limits given in the entries above. Nothing was reviewed independently again
  after the fixes.
- Audit of the current state, parity with the sibling plugin and technical debt in `docs/audit/` (`db4750f`).
- Review of twelve user paths, and a package for a real agent session, status not run (`96416f2`).
- Developer-experience study, friction log and case study in `docs/research/`, first draft (`923e3bc`).
- Benchmark progress, decisions, experiments, blockers and next steps in `docs/benchmark/` (`b61ea46`).
- Skill instructions: anonymous posters, unpublished material, asking once, replacing a figure, unfinished work,
  an unchecked table.
- `SECURITY.md`: dry run, backups and module loading stated as the code does them.

## 1.0.4 — unreleased

Security fixes to 1.0.3, on `claude/fix-module-lookup-main` and included in 1.1.0.

- npm packages (Playwright, `jsqr`, `pngjs`) are taken from fixed folders only: the skill's own, the absolute
  folders on `NODE_PATH` and `~/.academic-poster`. A project the plugin is installed in is not searched.
- A poster that contains code of its own is refused however the code is written, and is read again before saving.
- `--portable` embeds only real images from the poster's folder.
- Results are written only in the output folder: a link there under the name of a result is replaced, not followed,
  and only draft files of the same poster are cleared. A named image that links out of its folder is refused.
- Windows and web sockets opened by a page are held to the same offline rule.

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
