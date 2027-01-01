# Integration ledger: 1.1.0-rc2

Two lines of work on the same plugin were made separately from one commit and are put together here.

| | Line P ("layout") | Line R ("rc1") |
|---|---|---|
| Common base | `5b7ff26` (pull request 5) | `5b7ff26` |
| Head | `e6471cf` (pull requests 6 and 7) | `2f90be3` (`release/v1.1.0-rc1`, restored from its git bundle; never pushed before) |
| Also holds | | `main` at `4171575` (merged as `872742a`) |
| What it is | the widths inside panels, captions beside pictures, rows cut by the height each panel needs; a study on 36 posters built from real papers | 30 security and accuracy fixes, the guard on numbers edited in the browser, the anonymity check, four states for the maths font, column-flow layouts, an adaptive limit for `--repair`, the L3 grader, a second example |

**Topology.** `integration/v1.1.0-rc2` is a merge commit with two parents, `e6471cf` and `2f90be3`. Both heads and
`main` are ancestors of it, so either side can check that nothing of its own was dropped
(`git merge-base --is-ancestor 2f90be3 HEAD`). Git reported four files in conflict; the rest merged by itself.
A file that merges without a conflict can still be wrong, so the lists below go by behaviour, not by conflict.

## 1. Only in line P: kept as they were

| What | Where | Tests |
|---|---|---|
| The widths inside a panel are fitted last (halves of a `.split`, shares of figures side by side) | `assets/poster.html` (`searchInner`, `fitInside`, `bareInHalves`) | `evals/inner-width-tests.mjs` |
| A caption beside a picture that its row holds down | `assets/poster.html` (`sideCaptions`, `data-cap`) | `evals/inner-width-tests.mjs` |
| Every search starts from the widths the author wrote | `assets/poster.html` (`resetInner`, `data-inner0`) | `evals/inner-width-tests.mjs` |
| Rows cut by the height each panel needs: the named layout `balanced`, three groupings in `best` | `assets/poster.html` (`panelNeeds`, `rankGroupings`) | `evals/grouping-tests.mjs` |
| A grouping by need is chosen on the finished page | `assets/poster.html` (`bestPreset`) | `evals/grouping-tests.mjs` |
| Replicas with invented content: `short-half-beside-picture`, `panels-two-to-a-row` | `benchmark/findings/replicas/` | the two files above |
| The study on 36 real-paper posters, sections 6.11 and 6.12; decisions 32 to 39 | `docs/research/`, `docs/benchmark/` | |
| Stored benchmark and repair results at `3ebb5e2` and `a585e6c` | `benchmark/results/`, `benchmark/repair/results/` | |

## 2. Only in line R: adopted

Every item of line R's own ledger (its identifiers are kept so the two can be laid side by side). All of them
merged without a conflict and are unchanged, except where section 4 says otherwise.

| Identifiers | What | Where | Tests |
|---|---|---|---|
| `XENV-1` | npm packages are also looked for beside the Node binary, never in the working folder or above the poster | `scripts/lib.mjs`, `benchmark/lib/common.mjs` | `evals/xenv-tests.mjs`, `evals/v11-hardening-tests.mjs` |
| `XENV-2`, `XENV-3` | `#` and `?` in folder names are encoded in galleries and `<base href>` | `scripts/lib.mjs`, `drafts.mjs`, `variants.mjs` | same |
| `XENV-4` | images are decoded before measuring or taking a picture | `render.mjs`, `drafts.mjs`, `variants.mjs` | `evals/xenv-tests.mjs` |
| Directive 8 | the maths font is a check of its own with four states (`N/A`, `PASS`, `ADVICE`, `NOT_VERIFIED`); DejaVu Math TeX Gyre is recognised | `lib.mjs`, `render.mjs`, `health.mjs`, `references/checks.md`, `references/print.md` | `evals/v11-hardening-tests.mjs` |
| `B-SEC-01`, `V-NEW-02` | `variants.mjs pick` refuses links, files outside its folder, files that are not the template, and active content | `variants.mjs` | same |
| `B-SEC-02` | a figure path whose folder is a link out of its parent is refused | `figures.mjs` | same |
| `B-SEC-03` | hashes are taken of regular files only; target folders are checked before anything is written | `render.mjs` | same |
| `B-SEC-04` | any URI scheme in `<link href>` or `<base href>` other than a local path is active content | `lib.mjs` | same |
| `B-SEC-05` | settings are written through an unlinked file; `forget` with no settings file exits 0 | `settings.mjs` | same |
| `B-SEC-06` | a flood of unclosed tags is refused in linear time | `lib.mjs` | `evals/run.mjs`, same |
| `V-NEW-01` | a literal `%` in a file name no longer throws | `lib.mjs`, `figures.mjs`, `render.mjs` | same |
| `B-FP-01` to `B-FP-05` | labels against findings (`In Table 1, 99.4%`), leading decimals (`.87`), counts that look like years (`2048 tokens`), numbers in maths, drawings and CSS, vulgar fractions and ordinal units | `claims.mjs` | same |
| `B-MIS-01` | captions `Tab.`, `Table II`, `Table S1`; an edited table file is kept as `.bak` | `tables.mjs`, `figures.mjs` | same |
| `B-MIS-02` to `B-MIS-04` | every Unicode minus; comparator, `%` and unit bound to one token; a sign, comparator or suffix just outside the span; `Derived` formulas validated; no wildcard in a quote with a cell; hidden or negated qualifiers | `claims.mjs`, `health.mjs` | same |
| `B-MIS-05`, `UX-P1-3` | figure provenance reads every picture (`src` and `srcset`, any quoting, inside or outside `.fig`) | `figures.mjs`, `render.mjs`, `assets/poster.html` | same |
| `B-MIS-06` | a crop is probed across the page margin; a doubt is raised at a numbered label with ink above it | `figures.mjs` | `evals/run.mjs` |
| `B-MIS-07` | the seven ways past `--anonymous` are closed | `health.mjs` | `evals/v11-hardening-tests.mjs` |
| `B-MIS-08` | `--accept-edits` clears a mark only when every check on that claim and the whole record pass | `claims.mjs` | same |
| `B-MIS-09` | template text is also looked for in callouts, flow nodes and the colophon; a lone `.` in a table cell is a value | `render.mjs` | `evals/run.mjs`, same |
| `B-SIL-01` | an unreadable QR code blocks `PRINT_READY` | `health.mjs` | same |
| `B-SIL-02`, `B-SIL-04` | Poppler missing (`PDF_UNVERIFIED`) is told from a PDF Poppler cannot read (`NEEDS_REPAIR`) | `lib.mjs`, `render.mjs`, `health.mjs`, `figures.mjs`, `tables.mjs` | same |
| `B-SIL-03` | missing glyphs are looked for in each element's own font stack | `assets/poster.html` | `evals/run.mjs` |
| `B-SIL-05` | `--out` that is a file or a broken link exits 2 | `lib.mjs` and five scripts | `evals/v11-hardening-tests.mjs` |
| `UX-P0-1`, `V-NEW-03` | a number changed by hand in the browser is marked, also when the edit is made in the paragraph around it | `assets/poster.html` (`stampClaimOriginals`) | same |
| `UX-P1-1`, `UX-P1-4`, `UX-P2-3` | small vector figures are not filtered as icons; a file already in place is recorded in place | `figures.mjs` | same |
| `UX-P1-2`, `UX-P2-2` | `tables.mjs` says per file whether it is marked unchecked, and what to do when nothing was written | `tables.mjs` | `evals/run.mjs` |
| `B-DOC-01`, `B-DOC-02`, `UX-P1-5` | version 1.1.0; Verified against Derived; the `--preview` rule; where `data-noclaim` and qualifiers go | `plugin.json`, READMEs, `SECURITY.md`, `SKILL.md`, references | `L0-plugin-*` |
| Session D | column flow: the layouts `newspaper` and `spotlight`, panels stacked in columns (`data-flow="cols"`), with grips, undo, reading order and `--repair` | `assets/poster.html`, `benchmark/lib/page-checks.mjs` | `evals/layout-tests.mjs` |
| Session D | a `.split` in a narrow column stacks its halves; figures side by side inside a `.split` stay side by side | `assets/poster.html` | `evals/layout-tests.mjs` |
| Directive 5, second half | `--repair` may move a boundary by 2% of the page height or two lines of body text, whichever is more | `assets/poster.html` (`repair`) | `evals/repair-tests.mjs`, `benchmark/repair/` |
| `L3-G1` to `L3-G5` | the L3 grader and its self-tests | `benchmark/l3/` | `benchmark/l3/selftest-grader.mjs` |
| Directive 7 | a second example, `examples/speclab-48x36in/` | `examples/` | its README |
| `main` (`4171575`) | the README's browser step, private vulnerability reports | `README.md`, `SECURITY.md` | `evals/run.mjs` |

## 3. Made twice: one kept

| What | Line P | Line R | Kept | Why |
|---|---|---|---|---|
| Bare space inside a block that stretches (`.split`, `.fig-row`) | `inner`, in `measure()`: the height under the tallest part, for a panel without a picture | `stretchedUnused()`: the same, and also the band under both halves of a `.split` that holds a picture | R | It is a superset, and the two give the same number where both apply. Line P's lines were removed. |
| The headline for empty space is not below the bare patches the report lists | a sentence in the report (`render.mjs`: "at least N% … in the bare patches named here") | the number itself is raised (`wasteWithHoles()`), in the report and in the score of a layout | both, in the report only | The reported number is raised as in R, and P's sentence stays as the fallback for a patch R's threshold does not count. The comparison of layouts reads the empty share as measured, as in P: raised, the patches counted twice and a finished page was replaced by a worse one (section 4a, D3). |
| A second run of `best` keeps the page | the page as it stands is preferred by 2.5 points; the last step never makes the chosen page worse by its score | after the choice, the layout is searched once more; if the page as it stood then scores as well, it is kept | unified | Section 4a, D1 and D2. |
| Explanatory comments in the template | 232 comment lines | 14 (145 were removed) | P | They say why each rule is there. The comments were put back into R's file before the merge; where R changed the code they describe, the comment was rewritten. |

## 4. In conflict: how each was settled

**C1. The end of the comparison of layouts (`bestPreset`).** Both lines rewrote the same forty lines. P finishes the
chosen layout (a squeezed figure gets its room back, then the widths inside panels are fitted, judged by the
comparison's score) and, when a grouping by need leads, finishes its rival too and takes the better finished
page. R runs the whole search once more on the chosen layout and then lets the page as it stood win a tie.
The unified order is: judge all as searched; finish the leader (P's steps, with R's second search between
them: 4a, D1); a grouping by need against its rival, both finished (P); the page as it stood against the finished
winner (R: 4a, D2).

**C2. What a layout remembers of the page it started from (`autoLayoutNow`).** P added the inner widths and their
marks; R added the flow. Both are kept and restored together.

**C3. The layouts `best` tries.** P leaves out `balanced` (its groupings are taken up separately); R adds
`newspaper` and `spotlight` on landscape boards. Both. A column-flow layout's panel counts are not a grouping
into rows and no longer stop a grouping by need with the same counts from being tried.

**C4. The model of the panels' needs** measures rows; on a page that stands in column flow it now measures as
rows and puts the flow back.

**C5. `render.mjs`, `references/layout.md`, `evals/run.mjs`.** Usage text, the report line and the list of test
files: both sides' additions.

**C6. The four edit scenarios of the benchmark (634 against 638).** See section 5.

## 4a. Settled by experiment

The same 36 posters built from real papers, the same fonts, boards and machine; each poster laid out by every
build back to back, three ways: with the builder's rows and no saved tracks ("first layout"), with the panels
two to a row ("ungrouped draft"), and as the builder finished it ("finished page"). 108 pages per build. A is
line P (`a585e6c`), B is line R (`2f90be3`). The pages were then looked at, side by side, wherever two builds
differed; the plugin's score did not decide alone. Aggregate numbers only; the pictures are not in the
repository.

**D1. The search runs once more on the layout chosen (from line R).** Compared with the unified build without
it: 5 of 108 pages differ, all with more figure area (28.8% to 33.1%; 26.4% to 28.5%; 14.3% to 32.6% and 14.3%
to 27.2% on the poster behind the replica `figure-traded-for-type`) and body type smaller by 0.4 to 4.9 pt on
them. A second `--preset best` on its own result changes one first layout of 36 in A, in B and in the build
without the step, and none with it. Adopted.

**D2. The page as it stood wins unless the finished page is better (from line R), on the finished score (from
line P).** No page in this set turns on it once D3 is as below; it is kept because it is the rule both lines
were reaching for, and it costs nothing.

**D3. The bare patches raise the headline for empty space in the report, not in the score of a layout.** Line R
raised the empty share itself, so the patches counted twice in the score (once in the empty share, once on their
own). Two builds that differ only in this were compared: 2 of 108 pages differ. On one finished page the raised
figure tips the comparison (the page as built led by 0.1 point without it) and the page is replaced by `hero`:
less empty space and more figure area by the plugin's numbers, and by eye the results heatmaps fall from 12.6%
to 8.9% of the page height while the introductory diagram fills the top of the page. On the other page (an
ungrouped draft) the build without the raised figure has more figure area (32.6% against 27.2%). No page gains
from the raised figure in the score. So the score reads the empty share as measured, as line P did, and the
report shows the raised figure, as line R did.

**D4. Column flow stays as line R made it.** `newspaper` is chosen on 1 poster of the 36 (a landscape board;
in all three views of it), `spotlight` on none. On that poster the page is fuller (empty share 2.6% to 0.6%)
and the first two figures are larger, and the main results chart falls from 33% to 12.5% of the page height. A
trade. On the synthetic fixtures column flow is taken far more often (30 of the 79 landscape scenarios of the
main benchmark that run `best`, on the hosted runner), and there it measures as a gain: the largest bare
rectangle in a panel falls from 6.7% to 3.8% of the page on average, the smallest figure and the type stay.
The two disagree, so it is listed for the author's judgement and for ratings by people; not changed here.

**D5. `--preset best` reads each candidate's bare patches once, and is still slower than either line.** After
the merge it read them three times per layout tried (before the search, after it, and for the score); reading
them once gives the same results. Timed afterwards on six of the real-paper posters, first layout and finished
page, the three builds one after another on each page with nothing else running: 372 s for A, 351 s for B,
451 s for the union over the twelve runs. The union takes 21% longer than A (8% to 33% by page) and 29% longer
than B (17% to 49%). Each line had added about a quarter to the time of `best` over their common base, by
different work: A measures every panel and lays out up to three more groupings; B reads the bare patches of
every layout tried. The union does both. Known, not mended here: a change to the template at this point would
have needed every run of this document again.

Against A and B, the unified build (C) on the 36. The rows on blank rectangles, figure area, clipped lines and
reading order are measured from the rendered pages by the benchmark's own inspection (pixels and geometry, not
the plugin's numbers); the other rows are what the plugin reports:

| | First layout | | | Ungrouped draft | | | Finished page | | |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| | A | B | C | A | B | C | A | B | C |
| Blank in panels, sum over the 36 pages (largest blank rectangle of each panel, % of the page) | 179.5 | 183.5 | 176.3 | 183.1 | 214.8 | 178.6 | 184.2 | 183.7 | 183.6 |
| Pages with a blank rectangle of 4% of the page or more | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| Figure area, sum over the 36 pages (% of the page) | 1008.7 | 987.0 | 1030.6 | 1014.5 | 938.4 | 1037.0 | 1027.7 | 1011.1 | 1026.6 |
| Smallest figure, median (% of the page height) | 12.82 | 12.27 | 12.82 | 12.37 | 11.96 | 12.37 | 13.28 | 12.88 | 12.88 |
| Pages with a figure under 8% of the page height | 1 | 1 | 1 | 1 | 4 | 1 | 2 | 2 | 2 |
| Body type, median (pt) | 27.0 | 27.0 | 26.9 | 26.9 | 26.65 | 26.9 | 26.9 | 26.9 | 26.9 |
| Pages with a failed check | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 |
| A second run changes the page | 1 | 1 | 0 | | | | | | |
| Clipped lines, lines off the page, overlapping text, text over a figure | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Reading order kept | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 |
| Pages kept as they stood | | | | | | | 30 | 31 | 30 |

B's failed checks are two faults found here: the glyph check on an invisible MathML operator (one poster, all
three views), and a first layout that overflows by 2 px (one poster). Neither is in C.

## 5. 634 of 638 against 638 of 638

The product behaves the same in both lines on these four scenarios (`L2-edit-text-AP-001-a`, `-004-b`, `-006-a`,
`-011-a`): two words are added to a print-ready poster in the browser, the page is rendered with the layout
kept, a panel overflows, and `--layout keep` refuses the page. Line R did not change that. It changed what the
scenario asserts: the four case names were listed in the scenario generator as `expect_keep_refusal`, and for
them the benchmark then checked that the refusal is well made (exit 1, `NEEDS_REPAIR`, `overflow` named, the
poster and the earlier PDF the same bytes as before, a new layout mends the page) and no longer that the page
stays print-ready. That is how four failures became four passes.

Here the scenario's criterion is as it always was, and the four fail: that a two-word edit breaks a fitted page
is the finding (`benchmark/findings/edit-overflows-kept-layout.md`), and the pass rate should show it. Line R's
checks of the refusal are kept and widened: they now run wherever `--layout keep` refuses an edited page, on
any case and any fonts, with no list of case names, and each adds its own reason to a failing scenario if the
refusal is not well made. So nothing either side asserted is lost, and a refusal that damaged a file would now
be caught on every text-edit scenario. What mends these pages is `--repair`, measured by the repair evaluation.

## 6. Assertions that were changed, each with its reason

| Test | Change | Reason |
|---|---|---|
| `evals/inner-width-tests.mjs`, "a picture held down by its row gets its caption beside it…" | It asserted that the replica's page has settled after one further run of `--layout auto`. It now asserts that it settles within three, and then stays the same to the byte. | How many runs the page takes to settle was never the claim (the test's own comment said a second run finds a better page). With line R's measure it takes two; with line R alone it also takes two. The claim, that a settled page stays, is unchanged and still tested. |
| `benchmark/lib/l2.mjs`, text-edit scenarios | Section 5. | |

No test was removed, skipped or marked as expected to fail.
