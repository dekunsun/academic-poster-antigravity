# The benchmark on a second machine: what failed, why, and what was done

Date: 2026-12-24. Branch `feature/v1.1-evidence-layout`, from `0c01f53` to `2deeb01`; each table names its commit.

At `0c01f53` the benchmark passed 634 of 638 scenarios in the development container and failed 20 on a hosted
continuous-integration runner. This document accounts for all 20, one by one, and for every change made to the
plugin and to the benchmark because of them. The original hosted rows are kept untouched in
`benchmark/results/hosted-0c01f53-runner-fonts-original/`.

## In short

| Group | Scenarios | Class | Root cause |
| --- | --- | --- | --- |
| "Plugin passed, benchmark measured overlapping text" | 14 | **Benchmark defect** | The overlap detector read the reserved height of a maths font as drawn ink. Nothing overlaps on the page. |
| "Chinese characters missing from the PDF" | 1 | **Plugin defect, a real false pass** | The printed layout differed from the screen and dropped a figure caption from the PDF. |
| "`best` changed its own output" | 1 | **Plugin defect** | A named layout was scored from the type size an earlier run had left, so the result depended on where the page started. |
| "A two-word edit overflows a fitted layout" | 4 | **Product limit**, the same on every machine | A fitted text panel has 0.1 to 0.2 of a line to spare. |

- The environment variable that decides all 16 machine-dependent failures is the **font set**. The same 20
  scenarios, and no others, fail in the development container when it is given the hosted runner's fonts and
  nothing else is changed (Chromium 158 against 153, sandbox off against on, another kernel).
- Fonts are the trigger, not the fault. The lost caption reproduces with the container's own fonts once the
  layout that the other fonts lead to is kept; the unstable `best` is a defect on any machine that happens to
  reach the same scores. Pinning one font set in the test would have hidden both.
- After the fixes the hosted runner passes 634 of 638 on each of two font sets; the four that remain are the
  edit limit, which was not changed to pass.
- Two detectors added during this work (one in the plugin, one in the benchmark) were wrong at first and
  refused or reported good pages. That is recorded below with the counts, not smoothed over.
- A second independent review then found six Major faults, three of them in this round's own changes, and the
  benchmark check that was rewritten because of it found a third print defect in the plugin at once: every
  exported PDF had its figure captions lower than the screen shows them. See "After the second review".

## Environments that were actually run

| Name | Machine | Browser | Fonts in use (body; maths; Chinese) | Browser sandbox |
| --- | --- | --- | --- | --- |
| Hosted, runner fonts | GitHub Actions `ubuntu-24.04`, kernel 7.0.0-1020-azure, 4 CPUs | Chromium 153.0.8010.12 (the build Playwright 1.63.0 installs) | Liberation Sans; STIX Math; WenQuanYi Zen Hei | on |
| Hosted, reference fonts | the same, plus `fonts-inter fonts-lmodern fonts-noto-cjk` | the same | Inter; Latin Modern Math; Noto Sans CJK | on |
| Container, default fonts | development container, kernel 6.18.44, 4 CPUs | Chromium 158.0.8127.88 | Inter; Latin Modern Math; (no Noto CJK) | on as user `nobody`, off as root; stated per run |
| Container, runner-like fonts | the same container with a private fontconfig holding only the packages the hosted job installs (`fonts-dejavu fonts-stix` and the fonts Playwright's dependency step brings) | Chromium 158; Chromium 153 headless shell for the 2×2 experiment | Liberation Sans; STIX Math; WenQuanYi Zen Hei | off |
| Container, reference-like fonts | the same, plus Inter, Latin Modern and Noto CJK packages | Chromium 158 | Inter; Latin Modern Math; Noto Sans CJK | off; used for single reproductions only |

Node 22.23.5, Playwright 1.63.0 and Poppler 24.02.0 everywhere. Every result row records the fonts the browser
really used (`metrics.measured.fonts_used`, asked from the browser, not assumed).

**Not run:** macOS, Windows, any browser other than Chromium, a real printer, and any agent session of the
platform this plugin is written for.

## Controlled experiments

### 1. Which variable: fonts, browser version, or sandbox

The full benchmark at `0c01f53` was run in the container with the runner-like font set and nothing else changed
(`benchmark/results/local-0c01f53-ci-fonts-before/`).

| | Hosted, runner fonts | Container, runner-like fonts | Container, default fonts (`498e78c`) |
| --- | --- | --- | --- |
| Chromium | 153 | 158 | 158 |
| Sandbox | on | off | off |
| Failing scenarios | 20 | **the same 20** | 4 (the edit limit only) |

For the overlap reading a 2×2 was made on one written poster (`AP-006-a`, A1 portrait, layout `best`):

| | Chromium 158 | Chromium 153 |
| --- | --- | --- |
| Default fonts (Inter, Latin Modern Math) | sentence 570.2–592.9 px, formula text 610.9–631.5 px: 18 px apart | identical |
| Runner-like fonts (Liberation Sans, STIX Math) | sentence 569.6–590.3 px, formula text **577.0–641.1 px**: rectangles overlap by 13.3 px | identical |

The browser version changes nothing; the font changes everything. Viewport, device scale factor and DPI were the
same in all four cells (the benchmark opens every poster at the board's size in CSS pixels at scale 1).
`document.fonts.ready` was awaited in every measurement and the numbers were the same on repeated runs, so
loading time and run-to-run variation are ruled out for this group.

### 2. Is anything drawn over anything?

No. `cross-environment/formula-panel-stix-math.png` and `cross-environment/formula-panel-latin-modern-math.png`
are the same panel in the two font sets; `cross-environment/hosted-runner-AP-006-a-A1-model-panel.png` is the
hosted runner's own picture of it. There is clear space between the sentence and the formula in all three.

The rectangle the detector used comes from `Range.getClientRects()` on the text inside `<mi>` and `<mo>`. For
text, that rectangle is the font's ascent plus descent, not the glyph. STIX Math declares 1.6 em there (to hold
its tall delimiters); Latin Modern Math declares about 0.5 em for the same characters as used here. The
formula's own box (`<math>`, 38.8 px tall here) holds everything that is drawn.

### 3. The lost caption: screen against print

`AP-007-b`, A0 landscape, layout `best`, runner-like fonts. The last row is short and holds a figure beside
text.

| Measured where | Figure height | Caption |
| --- | --- | --- |
| Live page, screen media | 128 px | inside the panel |
| Live page, `print` media emulated | 128 px | inside the panel |
| Written HTML, opened again | 128 px | inside the panel |
| Preview PNG (`cross-environment/caption-screen-preview-before.png`) | small | visible |
| **Exported PDF** (`cross-environment/caption-pdf-before.png`) | about 187 px | **absent**, also from the PDF's text |

Only the real print layout differs, and no measurement of the page can see it. Variants tried on the same
page before printing:

| Change before `page.pdf()` | Caption in the PDF |
| --- | --- |
| none | no |
| `overflow: hidden` on the figure, on the halves of the split, `break-inside: avoid` on panel or poster | no |
| `html, body` held to the sheet's height with `overflow: hidden` (small viewport) | yes |
| the same with the plugin's own board-sized viewport | **no** |
| `.poster { contain: layout size }` | **yes**, in both viewports |

`contain: size` makes the poster one box that cannot be broken across pages. Without it the last row, which ends
on the page's edge, is laid out as content that may break; a figure there is drawn at the height its width
implies and pushes the caption out of the panel, where the panel clips it.

The fonts only decide whether a layout with a short last row is chosen. With the layout written by that run and
`--layout keep`, the old plugin loses the caption with the container's default fonts as well, and the fixed
plugin keeps it (`evals/fixtures/print-last-row`, test "print: a figure in a short last row…").
After the fix: `cross-environment/caption-pdf-after-1.png`.

### 4. The unstable `best`

`AP-012-a`, A0 landscape, runner-like fonts, `--preset best` three times on the same file, old plugin:

| Run | Chosen | Score of `columns-2` | Score of `results-first` |
| --- | --- | --- | --- |
| 1 | columns-2 | −0.2 | 6.3 |
| 2 | **results-first** | −0.3 | **−4.8** |
| 3 | kept | 0.6 | 1.0 |

The same panels in the same bands scored 11 points apart depending on the page they started from. A named
layout rebuilt the grid and then fitted it from the type size the earlier run had left, and a rule meant to keep
a page that already fits ("go back unless the search gains 1% of the page") took the rebuilt grid at that
inherited size as "the page that fits". Fixed plugin, same input: `columns-2` −0.2 and `results-first` 6.3 on
all three runs; run 2 and 3 choose `kept`. With the default fonts the first choice is `results-first` (−2.3) and
it is kept likewise. A different choice under different fonts is expected: the text really has another size.

## What changed in the plugin

| Change | File | Why | Test |
| --- | --- | --- | --- |
| In print the poster is one unbreakable box (`contain: layout size`), in the template and added by `render.mjs` for older posters | `assets/poster.html`, `scripts/render.mjs` | The lost caption | `evals/xenv-tests.mjs`: "print: a figure in a short last row keeps its caption in the PDF…" (fails on `0c01f53`: caption absent) |
| The PDF's text is compared with the page's blocks of text; a block that is not in the PDF fails `print-size` in `render.mjs` and `health.mjs` ("the printed page differs from the screen, do not print it"). Skipped, and said so, when Poppler is not installed | `scripts/lib.mjs` (`pdfTextLoss`), `render.mjs`, `health.mjs` | So that a print-only difference cannot pass again whatever its cause | same test; "print: an author line with a raised mark after every name…" |
| A named layout starts from normal type and does not treat the rebuilt grid as "the page that fits" | `assets/poster.html` (`autoLayout({ fresh })`) | The unstable `best` | "layout: a named layout comes out the same wherever the page started from, and best keeps its own result" (fails on `0c01f53`: tracks differ) |
| `health.mjs` names a wall of text `density` when fitting the page again in a dry run shows it only fits with type under the floor (first done by a wider rule in `render.mjs`, which the second review showed misnames a small board one line over; taken back) | `scripts/health.mjs` | See "The wall-of-text case" | benchmark `AP-011-g`; "density: a small board one line over with its layout kept is an overflow, not a wall of text" |
| Figure captions are printed where the screen shows them: `check()` puts the snug figures back after measuring | `assets/poster.html` | See "After the second review" | "print: every caption is printed where the screen shows it" (fails on `0c01f53`: 2844 px against 2713 px) |
| The editor says at once when an edit no longer fits, Print asks first, the scripts name the panel, the lines over and the ways out | `assets/poster.html`, `render.mjs`, `health.mjs`, `SKILL.md`, `references/checks.md` | See "The four edit scenarios" | "edit: the editor says at once…", "edit: with the layout kept an edit that spills is refused…" |
| One plain message when no browser can be started ("NOT RENDERED … how to install … run again") instead of the same line under 15 checks | `scripts/render.mjs` | Actionable error for the module-loading rule | by hand; exit code 3 unchanged |

Offline suite, 0 failed in each: 143 passed at `a6cb636` and 148 at `be0dee4` in the container as an unprivileged
user with the browser sandbox on; 148 at `be0dee4` in the container under the runner-like fonts; 154 at `2deeb01`
on the hosted runner (`offline-tests`, sandbox on). `agy plugin validate --strict --json plugins/academic-poster`: no findings.

**A mistake made on the way.** The first version of the PDF text comparison took runs of letters across the
raised affiliation marks of an author line. In the PDF the marks stand between the names, so a line of 14
authors was reported as missing and every poster with one was refused: 11 scenarios on the hosted runner fonts
and 13 on the reference fonts at `c697c18` were clean cases the plugin refused (false rejects), plus three bleed
exports. The comparison now cuts a block where a raised or lowered character or a formula stood. The hosted run
caught this within one push; the offline suite had not, because its example poster has one author.

## What changed in the benchmark, and why each change is a correction

The rule followed: a failing scenario is a finding about the plugin unless the measurement is shown to be wrong;
then the measurement is fixed, the original rows are kept, and the reason and the before and after are written
down. No threshold in `LIMITS` was changed, no case or scenario was removed or edited, and no expectation was
turned into an expected failure (`benchmark/fixtures/`, `scenarios.json` and `LIMITS` are identical at `0c01f53`
and now).

| # | Change | Evidence that the old measurement was wrong | Effect |
| --- | --- | --- | --- |
| 1 | `lib/page-checks.mjs`: text inside a formula is measured by the box of its own token element (`<mi>`, `<mo>`, `<mn>`), which the browser sizes to the glyph, before the overlap, clipping and off-page tests. (First cut to the whole formula's box; the second review showed that misses ink a formula draws outside its box, and the self-test now has that case) | Experiments 1 and 2 above; three pictures | The 14 overlap reports go away. `tools/selftest-detectors.mjs` shows, on each font set, 0 pairs for the page as written and 19 to 21 pairs when the formula is really pulled over the sentence; the old detector reports 9 pairs on the page as written under STIX Math |
| 2 | `lib/pdf.mjs` `blocksMissing`, `pdfWords`, `lib/page-checks.mjs` `textBlocks`: every block of page text is looked for **where the page shows it**: the PDF's words with their boxes, inside the block's rectangle, runs of two words in reading order, missing under one half. (First written as a comparison of strings in drawing order; the second review showed that shared its design with the plugin's check; rewritten) | A gap, not an error: the hosted run caught the lost caption only because the caption happened to contain Chinese. Its word count was 99.5% (the caption's English words all occur elsewhere on the page) against a limit of 98.5% | **Stricter.** The old plugin's lost caption is reported by this check in any language, and so is a block that is printed somewhere else than shown: that found the caption defect described under "After the second review" |
| 3 | `lib/inspect.mjs`: a word, a claim value or a string that must be kept counts as present when it is in the PDF's text in reading order **or** in the order it was drawn | With the reference fonts, `NTU。` and `< 0.001` were reported missing from PDFs that show and carry both (`pdftotext -raw` gives the sentence whole). Reading order splits a line that mixes two fonts of different height, and puts another column's line between the halves of a value that wraps. Reproduced in the container with reference-like fonts | 4 reports on the reference fonts go away (`AP-002-c` ×3, `AP-011-b` ×1). A string that must **not** appear is still a leak in either order |
| 4 | `summarize.mjs`: false pass, false reject, "kept from passing" and "named the expected check" are counted separately | They were one number | Reporting only |
| 5 | `.github/workflows/benchmark-pr1.yml`: two font sets (`runner`, `reference`), the detector self-test on each, and `benchmark/**` in the paths that start it | One font set had hidden both plugin defects | The hosted job runs 20 shards |

**A mistake made on the way.** Change 2 as first written looked for short table cells as one run of words and
read the PDF in reading order, where the lines of neighbouring cells stand between a wrapped cell's own. It
reported `RMSE (NTU)`, `Estuary mouth` and `Median (ms)` as missing: 10 scenarios on the hosted reference fonts
at `c697c18`. It now reads the text in drawing order and cuts a block at raised marks. Both wrong versions were
caught by the next hosted run and by a container run, not by reasoning.

**An earlier post-hoc change, now reverted.** At `498e78c` four wall-of-text scenarios failed because the
export step named `density` and `health.mjs` named `overflow`; the judge was changed to accept a check named by
the export step (recorded at the time in `docs/benchmark/EXPERIMENTS.md`). That change is reverted: the judge
again looks only at what `health.mjs` names, and the plugin was changed instead (next section).

### Is the benchmark still independent of the plugin?

- It imports nothing from the plugin. Its measurements run in its own browser session and its own Poppler calls.
- Its judge reads `health.mjs` for the verdict (that is the thing being judged) and its own measurements for
  whether the verdict is true.
- For text in the PDF the two sides now use different evidence. The plugin compares strings: runs of 12 letters
  from each block against the PDF's text in drawing order. The benchmark compares places: the PDF's words with
  their boxes against the rectangle each block has on the page. They share Poppler. The second review found the
  benchmark's first version of this check to be "a second reading of the same instrument" (same list of blocks,
  same tool option, written a commit after the plugin's); it was rewritten for that reason.
- What is not independent and cannot be made so here: both sides were written by the same authors in the same
  days, on the same fixtures. A check from a third party would be stronger evidence than any of this.

## The wall-of-text case (`AP-011-g`), reviewed

The planted defect: about 3,600 words on A1 and no figure. Two questions, kept apart:

| Run | Kept from passing | `health.mjs` names `density` | Only the export step names it |
| --- | --- | --- | --- |
| First run at `ae2d931` | **no** (print-ready): the finding that started this | – | – |
| `48ec5a0` (any page over 1,500 words per square metre failed `density`; review finding C3 showed this also refused honest small posters) | 4 of 4 | 4 of 4 | 0 |
| `e7b418f` to `0c01f53` (`density` fails only with type under the floor), every machine | 4 of 4 | 0 of 4 | 4 of 4 |
| `a6cb636`, hosted, both font sets (rule: over 1,500 and either small type or any overflow) | 4 of 4 | 4 of 4 | 0 |
| `2deeb01` (rule: `health.mjs` fits the page again and names `density` only if that needs type under the floor) | 4 of 4 | 4 of 4 | 0 |

So since `48ec5a0` the page has always been refused, which is what safety needs; what went missing with the C3
fix was the right name. `health.mjs` checks the poster with its layout kept, so it sees text that does not fit
at readable type and said `overflow`, which sends the author to the layout; no layout holds 7,000 words per
square metre.

The first repair (at `a6cb636`) widened the rule in `render.mjs` to "over 1,500 words per square metre and
either type below the floor or content that does not fit". The second review showed what that costs: a poster
on A2 with 417 words, type at 14.7 pt against a floor of 12 pt and one line over with its layout kept was told
it is "a page of a paper". That was fitting the plugin to the benchmark's expectation, and it was taken back.
The rule now: `render.mjs` fails `density` only with type under the floor. When `health.mjs` sees an overflow on
a page over 1,500 words per square metre, it fits the page again in a dry run and fails `density` only if that
fit needs type under the floor. The wall is named because fitting proves it, not because the count and an
overflow happen to coincide.

Across all planted defects on the hosted runs at `2deeb01`: kept from passing in 67 of 67, expected check named
by `health.mjs` in 67 of 67, on both font sets (at `0c01f53`: 67 and 63).

## The four edit scenarios

Scenario: a fitted, print-ready poster; " Checked twice." is typed at the end of the first list item in the
browser editor; the file is saved and rendered with `--layout keep`. The benchmark expects it to stay
print-ready. It fails on `AP-001-a`, `AP-004-b`, `AP-006-a`, `AP-011-a` on every machine and every font set.

Measured in the container (default fonts):

| Case | Board, body type | Room under the last line before the edit | After the edit |
| --- | --- | --- | --- |
| AP-001-a | A0 portrait, 29.2 pt | 5.4 px = 0.10 line | "Motivation" +49 px |
| AP-004-b | A0 portrait, 28.5 pt | 7.0 px = 0.13 line | "Motivation" +46 px |
| AP-006-a | A1 portrait, 26.9 pt | 8.1 px = 0.16 line | "Motivation" +41 px |
| AP-011-a | A1 portrait, 19.0 pt | 2.9 px = 0.08 line | "Motivation" +32 px |

- The four text edits that pass have just as little room (0.09 to 0.75 of a line). They pass because the two
  words fit on the item's last line.
- Wider: the same two words added to each of 264 paragraphs and list items in 16 fixtures wrap in 56 and spill
  in 23.
- Zero room is how the fit works: type grows until the page only just fits, and spare height in a text panel
  counts as waste. The text ends inside the panel's bottom padding.

What laying out again does to the four (the ways out the plugin now lists, in this order):

| Case | `render.mjs` with no `--layout` | `--layout rows` |
| --- | --- | --- |
| AP-001-a | fits; type 29.2 → 29.8 pt; a boundary moves 200 px | fits; 29.4 pt; 116 px |
| AP-004-b | fits; 28.5 → 27.9 pt; 470 px | fits; 27.7 pt; 76 px |
| AP-006-a | fits; 26.9 → 26.3 pt; 36 px | fits; **22.4 pt (−16.7%)**; 289 px |
| AP-011-a | fits; 19.0 → 18.0 pt; 222 px | fits; 18.0 pt; 247 px |

Panel order and the number of rows and columns are kept in all eight. The old message sent people to
`--layout rows` first, the costliest route on `AP-006-a`; the order is now: cut the text; lay out again; rows.

Options weighed:

| Option | Result | Decision |
| --- | --- | --- |
| Keep one spare line in every text panel when fitting | Type −6.0% on average over 16 fixtures (median −4.9%, worst −27.5%); blank space +2.6 points of the page | **Rejected**: it shrinks type on every poster to pass one test |
| With the layout kept, let the short row borrow a line or two from a neighbour | Fits 4 of 4; one boundary moves 1.1 to 1.4% of the page height; the neighbouring figure loses 3.4 to 6.6% of its height; holds 21 of 23 spilling edits | **Not shipped** at `2deeb01`: it changes what `--layout keep` promises. Prototype and numbers in `experiments/keep-repair/` for the author to decide. **Since decided**: built as a separate option that `--layout keep` does not include ("The repair round" below) |
| Say so at once and refuse precisely | No layout changes | **Shipped** |

Behaviour now, each with a test:

1. In the editor, 0.2 s after typing, dragging a divider or a layout: the toolbar reads `Does not fit: "Motivation" is 49px too tall (about 1 line)…` and the panel is outlined. The outline is drawn beside the poster; the saved file carries nothing of it. Taking the words out gives "Everything fits again."
2. Print in the editor asks first when the page does not fit. Before, it printed with the spilled line clipped, without a word.
3. `render.mjs --layout keep` exits 1, names the panel, the pixels and the lines over, lists the three ways out from the least change to the most, and leaves the poster as saved. `health.mjs` says NEEDS_REPAIR with the same.
4. `render.mjs` with no `--layout` fits the page again and keeps the panels' order.

**Known limit, stated in `references/checks.md`:** a fitted text panel has under one line to spare, so a hand
edit that adds a line is refused until text is cut or the page is laid out again. The four benchmark scenarios
are unchanged and still fail; they are not marked as expected failures.

## After the second review (`a6cb636` to `2deeb01`)

`docs/audit/independent-review-2.md` (0 Blockers, 6 Majors, 13 Minors, 6 Notes) and
`docs/audit/review-response-2.md` (what was done about each). What matters for this document:

1. **Three of the six Majors were faults of this round's own changes**: the PDF text comparison refused
   right-to-left text, ß printed as SS and ruby text (a false reject for any poster in Hebrew or Arabic); the
   widened density rule misnamed a small board one line over; and the benchmark's new block check was not an
   independent measurement. All three are changed. The other three were remains of the first review's C2, C4 and
   C6 and are changed as well.
2. **The hosted run at `a6cb636` was red in one more job than this document first said**: a new offline test
   depended on where an author line wraps and failed on the runner's fonts. New tests are now run on three font
   sets before they are pushed.
3. **A third print defect in the plugin**, found by the benchmark as soon as it compared places instead of
   strings. Picture and caption are drawn together, centred in the figure's box; the plugin's own `check()`
   undoes that to measure empty space and did not put it back; the PDF was exported after the check. On
   `AP-001-a` (A0 portrait, runner-like fonts) the caption "RMSE by site, calibrated nodes." is at 2713–2754 px
   on the screen and in the preview and at 2844–2880 px in the PDF of the old plugin; with the fix, 2715–2751 px.
   17 of the first 63 scenarios run with the new check failed on this. No text is lost, so no comparison of
   words could see it. It predates this branch's cross-environment work and is not font-dependent.
4. **Two mistakes of mine on the way, caught before they were pushed**: an inserted block in `health.mjs` split
   an `if`/`else` and made every check "could not run" (caught by the first benchmark subset: 55 of 63 failed);
   a test wrote into the template's script instead of the last list item (caught by the test itself).

## Results before and after

| Run | Commit | Browser sandbox | Scenarios | Pass | Fail | What fails | False pass | False reject | Planted defects: kept from passing; named by `health.mjs` |
|---|---|---|---|---|---|---|---|---|---|
| hosted, runner fonts | `0c01f53` | on | 638 | 618 | 20 | false-pass:overlap 14; edit-overflows-fitted-layout 4; unstable:own-output 1; pdf-content-loss 1 | 15 reported: 14 were the benchmark's error, 1 real (the lost caption) | 0 | 67 of 67; 63 of 67 |
| container, runner-like fonts | `0c01f53` | off | 638 | 618 | 20 | false-pass:overlap 14; edit-overflows-fitted-layout 4; pdf-content-loss 1; unstable:own-output 1 | the same 15 | 0 | 67 of 67; 63 of 67 |
| container, default fonts | `498e78c` | off | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 | 0 | 67 of 67; 63 of 67 |
| hosted, runner fonts (interim; 9 of 10 shards kept) | `c697c18` | on | 574 | 556 | 18 | render-fail:print-size 11; edit-overflows-fitted-layout 4; export:bleed-3mm 1; export:bleed-5mm 1; export:bleed-0.125in 1 | 0 | 11 | 60 of 60; 60 of 60 |
| hosted, reference fonts (interim) | `c697c18` | on | 638 | 604 | 34 | pdf-content-loss 14; render-fail:print-size 13; edit-overflows-fitted-layout 4; export:bleed-3mm 1; export:bleed-5mm 1; export:bleed-0.125in 1 | 14 reported: all 14 the benchmark's own false alarms | 13 | 67 of 67; 67 of 67 |
| hosted, runner fonts | `a6cb636` | on | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 measured (the caption-place defect was there and not yet measured) | 0 | 67 of 67; 67 of 67 |
| hosted, reference fonts | `a6cb636` | on | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 measured (as above) | 0 | 67 of 67; 67 of 67 |
| container, default fonts | `a6cb636` | on (user `nobody`) | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 measured (as above) | 0 | 67 of 67; 67 of 67 |
| container, runner-like fonts | `a6cb636` | off | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 measured (as above) | 0 | 67 of 67; 67 of 67 |
| hosted, runner fonts | `2deeb01` | on | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 | 0 | 67 of 67; 67 of 67 |
| hosted, reference fonts | `2deeb01` | on | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 | 0 | 67 of 67; 67 of 67 |
| container, default fonts | `2deeb01` | on (user `nobody`) | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 | 0 | 67 of 67; 67 of 67 |
| container, runner-like fonts | `2deeb01` | off | 638 | 634 | 4 | edit-overflows-fitted-layout 4 | 0 | 0 | 67 of 67; 67 of 67 |

Repeat runs of the same input (the 25 stability scenarios: `--preset best` three times from the same file, then
twice more on its own output, then the default layout three times):

| Run | Commit | Three runs give the same file | `best` again keeps the page (twice) | The default layout settles |
|---|---|---|---|---|
| hosted, runner fonts | `0c01f53` | 25 of 25 | 24 of 25 | 25 of 25 |
| container, runner-like fonts | `0c01f53` | 25 of 25 | 24 of 25 | 25 of 25 |
| container, default fonts | `498e78c` | 25 of 25 | 25 of 25 | 24 of 25 |
| hosted, runner fonts (interim; 9 of 10 shards kept) | `c697c18` | 22 of 22 | 22 of 22 | 22 of 22 |
| hosted, reference fonts (interim) | `c697c18` | 25 of 25 | 25 of 25 | 24 of 25 |
| hosted, runner fonts | `a6cb636` | 25 of 25 | 25 of 25 | 25 of 25 |
| hosted, reference fonts | `a6cb636` | 25 of 25 | 25 of 25 | 24 of 25 |
| container, default fonts | `a6cb636` | 25 of 25 | 25 of 25 | 24 of 25 |
| container, runner-like fonts | `a6cb636` | 25 of 25 | 25 of 25 | 25 of 25 |
| hosted, runner fonts | `2deeb01` | 25 of 25 | 25 of 25 | 25 of 25 |
| hosted, reference fonts | `2deeb01` | 25 of 25 | 25 of 25 | 24 of 25 |
| container, default fonts | `2deeb01` | 25 of 25 | 25 of 25 | 24 of 25 |
| container, runner-like fonts | `2deeb01` | 25 of 25 | 25 of 25 | 25 of 25 |

Across the two hosted font sets (at `a6cb636`) the same grid is chosen in 328 of 354 rendered scenarios and a different one in
26. That is the page answering to text of another width, not a fault; it does mean a poster laid out on one
machine and re-laid on another can change, which `--layout keep` and the "kept" rule exist to prevent.

## The repair round (`48d561d` to `61a6cad`)

After reading this document the author decided (2026-12-24): keep `--layout keep` strict; add the row-borrow
repair as `--layout keep --repair` and as a button with Undo in the editor; limits for a start of two lines, 2%
of the page height for the boundary and 8% of a figure's height; no smaller type, no cropped image, no change of
order, no new layout problem; the same result on a second run; a way back; full health and PDF verification; a
separate evaluation with the original and the repaired pass rate reported apart, and no change to the 638
scenarios; `PDF_UNVERIFIED` instead of `PRINT_READY` when Poppler is missing; and the leftovers of the second
review.

What was built is in `CHANGELOG.md` and in `references/checks.md` of the skill ("The repair of a kept layout").
What it was measured on:

| | Hosted, runner fonts | Hosted, reference fonts | Container, default fonts | Container, runner-like fonts |
|---|---:|---:|---:|---:|
| Chromium; sandbox | 153; on | 153; on | 158; off | 158; off |
| Main benchmark at `61a6cad`, 638 scenarios: pass | 634 | 634 | 634 | 634 |
| The four edit scenarios (`--layout keep`, unchanged) | fail | fail | fail | fail |
| Repair evaluation: sampled spilling edits | 119 | 120 | 118 | 119 |
| Print-ready with the layout kept | 2 (2%) | 1 (1%) | 1 (1%) | 2 (2%) |
| Print-ready after `--repair` | 95 (80%) | 84 (70%) | 82 (69%) | 95 (80%) |
| Refused, page left as it was | 24 | 36 | 36 | 24 |
| Repairs outside a stated limit | 0 | 0 | 0 | 0 |
| The same four edits with `--repair` | 4 of 4 print-ready | 4 of 4 | 4 of 4 | 4 of 4 |

Offline suite at `61a6cad`: 161 passed on the hosted runner (`offline-tests`) and 161 passed in the container as
an unprivileged user with the sandbox on.

Two things this round got wrong first, both found by its own measurements before the last push:

- The repair held the 8% figure limit on a share of the page height rounded to two places, and the evaluation,
  measuring the picture itself, found 8.02% on one page (hosted, runner fonts, `9a6302b`). The limit is now held
  on each picture's drawn height, with the height after rounded down and the height before rounded up
  (`20649a0`); the largest loss measured since is 7.45%.
- Moving the overlap measure to the poster's own pixels left a second division by the zoom in place, so in a
  small editor window an overlap was reported about twice to five times too large (never too small, so nothing
  that overlapped was passed). Found on reading the code again, fixed in `20649a0` with a test that fails on the
  commit before (52 px against 25 px).

One hosted shard (`poster-replay (1, reference)`) was cancelled by the job's 25-minute limit on its first attempt
at `61a6cad`: the machine took 14 minutes to download the reference fonts, and the limit fell two seconds after
the shard had uploaded its rows (64 of 64 pass). The failed and cancelled jobs were run again: the shard passed
again with 64 of 64, and the eight red shards were red again, each on its one edit scenario. The rows kept in
`benchmark/results/hosted-61a6cad-reference-fonts/` are those of the second attempt. Nothing in the workflow or
the scenarios was changed for it.

## Not resolved

- **The four edit scenarios** fail everywhere (above). Deciding the row-borrow repair would settle them.
  *Since decided:* the repair is its own option; the four scenarios are unchanged and still fail, because
  `--layout keep` alone must still refuse ("The repair round" above).
- **One small drift in the default layout.** With Inter as the body font (hosted reference fonts and the
  container's default fonts), on `AP-011-b`: after `best`, the default layout moved the type by 5.5% and the tracks
  by 0.13% of the page, then by 0.8% and 0.04%, then settled. The benchmark records this and does not fail it
  ("The default layout settles", 24 of 25 in the table above). Not investigated.
- **Text touches the bottom edge of fitted text panels** (it ends inside the bottom padding). Visible in
  `cross-environment/caption-pdf-after-1.png`. A layout-quality matter, left as it is in this change.
- **Print against screen is now checked by place, on these fixtures only.** Three print defects were found in two
  days (a caption dropped, captions moved, and before them nothing had looked). The benchmark's place check and
  the plugin's text comparison now stand guard; a difference that moves ink without moving text (a picture drawn
  at another size with its caption in place) would be seen only by the benchmark's advisory picture comparison.
- **A machine without Poppler can still reach PRINT_READY** with the PDF's text not compared. It is said in a
  warning and in `pdfTextCompared`; whether it should block the verdict is the author's decision.
  *Since decided:* such a machine gets `PDF_UNVERIFIED` (`48d561d`).
- **Open from the second review:** `--anonymous` with a term of punctuation only; the editor has no toolbar, and so
  no warning, in a window wider than the poster; a crop cut by a single thin line; tables of very short cells are
  not seen by the plugin's text comparison (`docs/audit/review-response-2.md`).
  *Since:* all but the crop cut by a single thin line are fixed (`48d561d`, `20649a0`).
- **Two font sets are not all font sets.** No run on macOS or Windows, where the first font in each list
  (Helvetica Neue, Cambria Math, PingFang, Microsoft YaHei) would be used.
- **Blank space**: 210 of 271 print-ready pages on the hosted runner have a bare rectangle of 4% of the page or
  more; see `docs/audit/whitespace-study/`. Diagnosed, not changed.
  *Since:* a first look at posters built from real papers (`docs/research/design-quality-evaluation.md`) finds
  the large bare rectangles are mostly an effect of the short synthetic fixtures (1 of 36 real pages has one),
  and finds two pages on which a fresh automatic layout fails badly while every check passes. Not changed either.
- **Everything here was built, judged and reviewed by automated agents of one kind**, on synthetic fixtures from
  one generator. No person rated a poster and no platform agent ran the skill.

## The 20 scenarios, one by one

### 1. `L2-edit-text-AP-001-a`

- Case `AP-001-a`, board A0-portrait, layout -; fixture `benchmark/fixtures/AP-001-a/`. Reproduce: `node benchmark/run.mjs --only L2-edit-text-AP-001-a` (the plugin commands it runs: `render.mjs poster.html --preset best --json; render.mjs poster.html --layout keep --json; render.mjs poster.html --json`).
- Hosted finding: edit-overflows-fitted-layout: after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited 
- Class: **Product limit (not environment-dependent)**. A fitted text panel has 0.1 to 0.2 of a line to spare; two added words that wrap add a line. Fails the same way on every machine.
- Fix: No automatic repair: immediate warning, precise refusal, documented limit.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, 498e78c | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, runner fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, reference fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, sandbox on, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, sandbox off, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |

### 2. `L2-edit-text-AP-004-b`

- Case `AP-004-b`, board A0-portrait, layout -; fixture `benchmark/fixtures/AP-004-b/`. Reproduce: `node benchmark/run.mjs --only L2-edit-text-AP-004-b` (the plugin commands it runs: `render.mjs poster.html --preset best --json; render.mjs poster.html --layout keep --json; render.mjs poster.html --json`).
- Hosted finding: edit-overflows-fitted-layout: after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited 
- Class: **Product limit (not environment-dependent)**. A fitted text panel has 0.1 to 0.2 of a line to spare; two added words that wrap add a line. Fails the same way on every machine.
- Fix: No automatic repair: immediate warning, precise refusal, documented limit.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, 498e78c | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, runner fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, reference fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, sandbox on, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, sandbox off, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |

### 3. `L2-edit-text-AP-006-a`

- Case `AP-006-a`, board A1-portrait, layout -; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-edit-text-AP-006-a` (the plugin commands it runs: `render.mjs poster.html --preset best --json; render.mjs poster.html --layout keep --json; render.mjs poster.html --json`).
- Hosted finding: edit-overflows-fitted-layout: after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the 
- Class: **Product limit (not environment-dependent)**. A fitted text panel has 0.1 to 0.2 of a line to spare; two added words that wrap add a line. Fails the same way on every machine.
- Fix: No automatic repair: immediate warning, precise refusal, documented limit.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, 498e78c | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, runner fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, reference fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, sandbox on, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, sandbox off, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |

### 4. `L2-edit-text-AP-011-a`

- Case `AP-011-a`, board A1-portrait, layout -; fixture `benchmark/fixtures/AP-011-a/`. Reproduce: `node benchmark/run.mjs --only L2-edit-text-AP-011-a` (the plugin commands it runs: `render.mjs poster.html --preset best --json; render.mjs poster.html --layout keep --json; render.mjs poster.html --json`).
- Hosted finding: edit-overflows-fitted-layout: after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited 
- Class: **Product limit (not environment-dependent)**. A fitted text panel has 0.1 to 0.2 of a line to spare; two added words that wrap add a line. Fails the same way on every machine.
- Fix: No automatic repair: immediate warning, precise refusal, documented limit.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, 0c01f53 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, 498e78c | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, runner fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| hosted, reference fonts, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, default fonts, sandbox on, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |
| container, runner-like fonts, sandbox off, 2deeb01 | **fail** before the edit PRINT_READY; after it, layout kept: NEEDS_REPAIR; laid out again: PRINT_READY |

### 5. `L2-render-AP-001-b-A0-landscape-auto`

- Case `AP-001-b`, board A0-landscape, layout auto; fixture `benchmark/fixtures/AP-001-b/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-b-A0-landscape-auto` (the plugin commands it runs: `render.mjs poster.html --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 6. `L2-render-AP-001-b-A0-landscape-best`

- Case `AP-001-b`, board A0-landscape, layout best; fixture `benchmark/fixtures/AP-001-b/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-b-A0-landscape-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.3,"h":35.5,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 7. `L2-render-AP-001-b-A0-landscape-columns-2`

- Case `AP-001-b`, board A0-landscape, layout columns-2; fixture `benchmark/fixtures/AP-001-b/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-b-A0-landscape-columns-2` (the plugin commands it runs: `render.mjs poster.html --preset columns-2 --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 8 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 8, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 8, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 8. `L2-render-AP-001-b-A0-landscape-columns-3`

- Case `AP-001-b`, board A0-landscape, layout columns-3; fixture `benchmark/fixtures/AP-001-b/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-b-A0-landscape-columns-3` (the plugin commands it runs: `render.mjs poster.html --preset columns-3 --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 15, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 9. `L2-render-AP-001-f-A1-portrait-auto`

- Case `AP-001-f`, board A1-portrait, layout auto; fixture `benchmark/fixtures/AP-001-f/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-f-A1-portrait-auto` (the plugin commands it runs: `render.mjs poster.html --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 10. `L2-render-AP-001-f-A1-portrait-best`

- Case `AP-001-f`, board A1-portrait, layout best; fixture `benchmark/fixtures/AP-001-f/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-f-A1-portrait-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.3,"h":20.2,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 11. `L2-render-AP-001-f-A1-portrait-columns-2`

- Case `AP-001-f`, board A1-portrait, layout columns-2; fixture `benchmark/fixtures/AP-001-f/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-001-f-A1-portrait-columns-2` (the plugin commands it runs: `render.mjs poster.html --preset columns-2 --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 40, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 12. `L2-render-AP-006-a-36x48in-best`

- Case `AP-006-a`, board 36x48in, layout best; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-36x48in-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25.8,"h":38.5,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 13. `L2-render-AP-006-a-42x42in-best`

- Case `AP-006-a`, board 42x42in, layout best; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-42x42in-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 12 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":26,"h":37.3,"panel":"Model"} 
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 12, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 12, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 14. `L2-render-AP-006-a-48x36in-best`

- Case `AP-006-a`, board 48x36in, layout best; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-48x36in-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 2 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":22,"h":28.7,"panel":"Model"} {
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 2, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 2, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 15. `L2-render-AP-006-a-A0-portrait-best`

- Case `AP-006-a`, board A0-portrait, layout best; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-A0-portrait-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.9,"h":37.5,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 16. `L2-render-AP-006-a-A1-portrait-auto`

- Case `AP-006-a`, board A1-portrait, layout auto; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-A1-portrait-auto` (the plugin commands it runs: `render.mjs poster.html --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 17. `L2-render-AP-006-a-A1-portrait-best`

- Case `AP-006-a`, board A1-portrait, layout best; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-A1-portrait-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 18. `L2-render-AP-006-a-A1-portrait-columns-2`

- Case `AP-006-a`, board A1-portrait, layout columns-2; fixture `benchmark/fixtures/AP-006-a/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-006-a-A1-portrait-columns-2` (the plugin commands it runs: `render.mjs poster.html --preset columns-2 --json`).
- Hosted finding: false-pass:overlap: false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.7,"h":25.7,"panel":"Model"
- Class: **Benchmark defect**. The overlap detector took the rectangle of a piece of text inside a formula as what is drawn. With STIX Math that rectangle is 1.6 em tall and reaches over the line above; nothing is drawn there (pictures in `cross-environment/`).
- Fix: Benchmark: maths is measured by each token's own box.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 13, fonts Liberation Sans; STIX Math |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, fonts Inter; Latin Modern Math |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Inter; Latin Modern Math |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, blocks not printed in place 0, fonts Liberation Sans; STIX Math |

### 19. `L2-render-AP-007-b-A0-landscape-best`

- Case `AP-007-b`, board A0-landscape, layout best; fixture `benchmark/fixtures/AP-007-b/`. Reproduce: `node benchmark/run.mjs --only L2-render-AP-007-b-A0-landscape-best` (the plugin commands it runs: `render.mjs poster.html --preset best --json`).
- Hosted finding: pdf-content-loss: pdf-content-loss: plugin fonts = PASS; measured: only 98.5% of 201 Chinese characters are in the PDF's text
- Class: **Plugin defect (a real false pass)**. The printed layout differed from the screen: the last row ends on the page's edge, print layout treated it as breakable, drew the figure at its natural height and pushed its caption out of the panel. Screen, preview and every measurement showed the caption.
- Fix: Plugin: the poster is one unbreakable box in print; the PDF's text is compared with the page.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 0.9851, fonts Liberation Sans/WenQuanYi Zen Hei; Liberation Sans/WenQuanYi Zen Hei |
| container, runner-like fonts, 0c01f53 | **fail** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 0.9851, fonts Liberation Sans/WenQuanYi Zen Hei; Liberation Sans/WenQuanYi Zen Hei |
| container, default fonts, 498e78c | **pass** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 1, fonts Inter/WenQuanYi Zen Hei; Inter SemiBold/WenQuanYi Zen Hei |
| hosted, runner fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 1, blocks not printed in place 0, fonts Liberation Sans/WenQuanYi Zen Hei; Liberation Sans/WenQuanYi Zen Hei |
| hosted, reference fonts, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 1, blocks not printed in place 0, fonts Inter/Noto Sans CJK SC; Inter SemiBold/Noto Sans CJK SC |
| container, default fonts, sandbox on, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 1, blocks not printed in place 0, fonts Inter/WenQuanYi Zen Hei; Inter SemiBold/WenQuanYi Zen Hei |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** health PRINT_READY, overlapping pairs 0, Chinese characters in PDF 1, blocks not printed in place 0, fonts Liberation Sans/WenQuanYi Zen Hei; Liberation Sans/WenQuanYi Zen Hei |

### 20. `L2-stability-AP-012-a-A0-landscape`

- Case `AP-012-a`, board A0-landscape, layout -; fixture `benchmark/fixtures/AP-012-a/`. Reproduce: `node benchmark/run.mjs --only L2-stability-AP-012-a-A0-landscape` (the plugin commands it runs: `render.mjs poster.html --preset best --json; render.mjs poster.html --preset best --json; render.mjs poster.html --preset best --json; render.mjs post`).
- Hosted finding: unstable:own-output: --preset best on its own output changed the page: best-again-1: chosen results-first, tracks moved 100.00% of the page, scale 0.195, regridded; best-again-2: chosen kept, tracks moved 0.00% of the page, scale 0
- Class: **Plugin defect**. A named layout was judged from the type size an earlier run had left on the page, so its score depended on where the page started and `best` could change its own output.
- Fix: Plugin: a named layout starts from normal type and ignores the earlier fit.

| Run | Result |
| --- | --- |
| hosted, runner fonts, 0c01f53 | **fail** best again chose results-first, kept; three runs identical: True |
| container, runner-like fonts, 0c01f53 | **fail** best again chose results-first, kept; three runs identical: True |
| container, default fonts, 498e78c | **pass** best again chose kept, kept; three runs identical: True |
| hosted, runner fonts, 2deeb01 | **pass** best again chose kept, kept; three runs identical: True |
| hosted, reference fonts, 2deeb01 | **pass** best again chose kept, kept; three runs identical: True |
| container, default fonts, sandbox on, 2deeb01 | **pass** best again chose kept, kept; three runs identical: True |
| container, runner-like fonts, sandbox off, 2deeb01 | **pass** best again chose kept, kept; three runs identical: True |

