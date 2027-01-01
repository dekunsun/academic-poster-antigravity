# Release candidate 3: what changed after release candidate 2, and what was measured

`integration/v1.1.0-rc3` starts from release candidate 2 (`integration/v1.1.0-rc2` at `3b73065`). That branch,
its pull request and its stored results stay as they are, for comparison. Nothing here is merged, tagged or
released.

> **For an independent reviewer:** the brief is [ACCEPTANCE.md](ACCEPTANCE.md). Sections 3 and 8 of this
> document give the author's own account of how the pages of each build look. Rate the blind pairs of the
> brief's step 3 before reading them.

Everything below was run by scripts in a development container and on hosted Linux, macOS and Windows runners.
None of it is a run of the platform's own agent; where something was not run it says NOT RUN.

| Commit | What |
|---|---|
| `86a2596` | the workflows run on pushes to this branch; a diagnostic prints the layout numbers of one replica |
| `9695bc6` | tests: premises that held on Linux only are stated for every system |
| `73ac78f` | layout: `best` measures each set of tracks once in a search, and searches each start once |
| `6a04ad5` | the main figure is kept in a column layout; a repair moves a boundary 2% of the page; the benchmark counts refusals apart |
| `db21c50` | both examples repeated. **The plugin, the tests and the examples are the same from here on; every run below is of this commit** |

## 1. The author's decisions on release candidate 2, and what was done

| Decision | Done |
|---|---|
| The 638 scenarios keep their criterion; the four edit scenarios fail; refusals that keep their word are counted apart | Section 5 |
| `best` may still choose `newspaper`, with a guard on the main results figure | Section 3 |
| `--repair` goes back to 2% of the page height by default; the wider limit is optional; both compared on the same edits | Section 4 |
| `best` is profiled, then made faster; at most 10% over pull request 7; median and P95 reported; no loss of layout quality, checks or determinism | Section 2 |
| The two layout tests that fail on Windows are explained; test premises are made portable; native CI runs again | Section 6 |
| Full regression on the final commit | Section 7 |
| No merge, tag or release; hand-over for an independent review | Section 9 |

## 2. Speed of `--preset best`

**Profile first.** A CPU profile of the layout call on real-paper posters (the three builds A, B and release
candidate 2): 97% of the time is `measure()` called from the search for rows and columns, and what costs in it
is the browser laying the page out again after each change of a track (57% to 62% of all samples fall on the
first function that reads a size after the change). The time goes with the number of measures and not with any
one function: 1.0 to 2.0 ms each, 13,000 to 23,000 of them a run. Release candidate 2 was slower than both
lines because it measured more: the same search, on two more layouts on landscape boards (the column layouts)
and once more on the layout chosen.

| Poster, view | Measures: A | B | rc2 | rc3 |
|---|---:|---:|---:|---:|
| landscape, finished page | 14,851 | 14,765 | 17,421 | 13,105 |
| landscape, first layout | 18,908 | | 23,078 | 18,055 |

**Where the same work was done twice.** Counted with an exact key of the page's state: 22% to 32% of the
measures of a run are of a state measured before, and 15% to 17% are repeats inside one search (a step that
was turned down is tried again on the next pass when nothing around it has moved). On three posters about
15,000 measures were of a state measured before, and none differed from the earlier measure of that state.

**Three changes; none changes what is measured or chosen.**

1. Within one search each set of tracks is measured once. The page a search returns is always measured afresh,
   because measuring also sets what follows from the tracks (the stacked `.split` of a narrow panel, the size of
   a headline number).
2. Two named layouts that put a page's panels into the same bands with the same starting tracks (`columns-2`
   and `side-by-side` on six panels) are searched once; the second is listed with the numbers of the first.
3. The cramped share of a panel was computed twice per measure.

Repeats across searches (the second search on the layout chosen comes back to states of the first) were left
alone: a key that is exact across searches has to name every attribute a search can touch, and a wrong key
would change pages without a test noticing. What is left of the repeats is about 7% to 15% of the measures.

**The pages are the same.** The 36 real-paper posters in three views, with a second run of the first layouts,
laid out by the build with only these three changes (`73ac78f`): all 144 pages are the same text as release
candidate 2's apart from the template's own script, and all 108 layout reports, with every layout tried and its
score, are identical. On the hosted benchmark, release candidate 3 against release candidate 2: rows, columns
and type scale are the same on 350 of 354 rendered scenarios with the runner's fonts and on 351 with the
reference fonts; the others are the main-figure rule of section 3.

**Time.** The 36 posters, first layout and finished page, 72 pages. On each page the three builds ran one after
another (A, B, release candidate 3), in two streams on a four-core machine doing nothing else; `render.mjs
--preset best --draft --no-pdf`, whole command.

| | A (pull request 7, `a585e6c`) | B (rc1, `2f90be3`) | rc3 (`db21c50`) |
|---|---:|---:|---:|
| Total, 72 runs | 1356.5 s | 1178.4 s | 1164.5 s |
| Median | 17.96 s | 16.51 s | 16.76 s |
| P95 | 29.63 s | 27.25 s | 25.54 s |
| Slowest run | 35.67 s | 29.21 s | 33.05 s |

| rc3 against | Total | Per page: median | P95 | Largest | Pages more than 10% slower |
|---|---:|---:|---:|---:|---:|
| A | 0.858 | 0.837 | 1.071 | 1.203 | 2 of 72 |
| B | 0.988 | 0.963 | 1.217 | 1.661 | 11 of 72 |

Against pull request 7 release candidate 3 takes 14% less time in total (release candidate 2 took 21% more); on
landscape boards, where it tries two more layouts than A, 5% less; on portrait boards 20% less. Two pages of 72
take more than 10% longer than with A (20% and 12%). Against B it is level in total and slower on the pages
where rows cut by need add searches that B does not make.

The fresh pages of A and B in this run are the same bytes as the pages stored for release candidate 2's
comparison (144 of 144), so those stored pages stand for the three-way comparison below.

## 3. The page's main figure and the column layouts

On one of the 36 real-paper posters release candidate 2 chose `newspaper`: the page was fuller, the type larger,
and the chart the poster is about fell from 22% of the page to 3.1% (33% to 12.5% of the page height). The
comparison's score did not see it: its results term reads the figures of the results panel, and on that poster
the panel picked as "results" holds numbers and no figure.

**The rule.** The main figure is the largest figure of the results panel, or of the whole page when that panel
has none, as it stands in the best layout that keeps the page in rows. A layout that turns a page of rows into
columns and leaves that figure under 60% of that area is tried, reported with both sizes (`passedOver` in the
list of layouts tried; a line in the plain output) and not used. `--preset newspaper` uses the layout all the
same. A page that already stands in columns is its author's choice and is not held to the rule.

**Where 60% comes from.** On the 79 scenarios of the benchmark that run `best` on a landscape board, 37 column
layouts lead the best row layout as judged. The main figure's area in the column layout, as a share of its area
in rows:

| Share | Column layouts | |
|---|---:|---|
| 0.36 to 0.46 | 3 | one fixture on three boards |
| 0.92 to 1.08 | 7 | |
| 1.39 to 36.9 | 27 | the column layout shows the main figure larger |

Nothing lies between 0.46 and 0.92, and the real poster is at 0.14 (first layout) and 0.23 (finished page). Any
bar between 0.46 and 0.92 decides all of these the same way.

**What it does.** The real poster returns to the row layout in all three views, the same pages as with A. On
the benchmark the outcome changes on one fixture (`AP-004-a`, four landscape boards with the runner's fonts,
three with the reference fonts): `newspaper` gives way to `hero`. That is a trade the rule makes on purpose,
and it costs by the numbers: the two results charts go from about 3% of the page each to about 10%, the body
type from 38 to 28 pt on A0, the plugin's empty share from 5.1% to 12.0%, the largest bare rectangle in a panel
from 1.8% to 5.8% of the page. Looked at side by side, the column page has large type, a large per-item chart
and the results charts small beside a mostly bare column; the row page leads with the results. Column flow is
still chosen on 26 of the 79 (30 before).

The rule covers the column layouts only. Row layouts are compared as before; whether they should be held to the
same rule (a row layout replaced a finished page for a smaller results figure in the other line's build, which
the score now prevents another way) is a next step, since it would change results that were verified.

## 4. The limit of a repair

`render.mjs --layout keep --repair` again holds a row boundary to 2% of the page height, as first specified.
The limit of release candidate 2 (2% of the page height or two lines of body text, whichever is more) is asked
for: `--repair --repair-limit lines`. The report says which limit was used and how many px it allowed, and a
refusal names the limit that turned it down. The editor's Repair button uses the 2% limit.

The repair evaluation now runs every spilling edit the 2% limit leaves unmended through the wider limit as
well, so both are measured on the same edits (what the first mends the second mends too). Hosted run at
`db21c50`:

| | Runner's fonts | Reference fonts |
|---|---:|---:|
| Spilling edits run | 113 | 133 |
| Print-ready after `--repair` (2% of the page height) | 91 (81%) | 103 (77%) |
| Print-ready after `--repair --repair-limit lines` | 103 (91%) | 117 (88%) |
| Mended only by the wider limit | 12 | 14 |
| Refused by both | 10 | 16 |
| Repairs outside a limit | 0 | 0 |

What the wider limit does to a page, measured by the evaluation and not taken from the report:

| | Pages the 2% limit mends | Pages only the wider limit mends |
|---|---:|---:|
| A boundary moves by, median (% of the page height) | 1.03, 1.08 | 2.27, 2.24 |
| at most | 1.96, 1.88 | 3.03, 3.64 |
| The figure that gives most loses, median (% of its height) | 2.64, 2.79 | 6.40, 6.67 |
| at most | 7.89, 7.86 | 7.77, 7.81 |

(Runner's fonts, then reference fonts.) Type, columns, order and widths are unchanged under both limits and the
limit on a figure's height (8%) is the same. So the wider limit mends about one spilling edit in ten more, and
on those pages a figure gives up about two and a half times as much of its height as on a typical repair.
Nearly all of them are a sentence added, and most are on A1 boards (9 of 12 and 11 of 14), where two lines of
the text are more than 2% of the page.

`repair-limits.jpg` in this folder shows one such edit on a fixture (invented content). Left, the page as the 2%
limit leaves it: refused, the last line of the first panel cut off ("needs 82px, more than 2% of the page height
(44px)"). Right, after `--repair-limit lines`: the boundary under that panel has moved 82 px, 3.65% of the page
height, and the chart below it is 6.8% shorter; nothing else moved.

## 5. The four edit scenarios, and refusals counted apart

The scenarios and their criterion are as they were: 634 of 638 pass, and the four where two words added to a
fitted page overflow a panel fail. Nothing was done to raise the pass rate. The summary of a benchmark run now
also says, apart from the pass rate, how many edited pages `--layout keep` refused and how many of those
refusals kept their word (exit 1, NEEDS_REPAIR, the failed check named by render and by health, the poster and
the earlier PDF untouched, a new layout mends the page): 4 and 4 on every run of this commit.

## 6. macOS and Windows

**The two layout tests that failed on Windows.** A diagnostic run on the runners printed the fonts a page
really uses and the numbers both tests look at. The page is set in Arial on Windows, Helvetica Neue on macOS
and Inter in the development container.

| | Inter (container) | Helvetica Neue (macOS) | Arial (Windows) |
|---|---:|---:|---:|
| Type scale chosen | 1.079 | 1.087 | 1.118 |
| Smallest figure as judged (% of the page height) | 13.40 | 13.60 | 12.38 |
| Smallest figure after the widths inside panels were fitted | 13.40 | 13.60 | 12.38 |
| A kept page whose `.split` is as written: fitted inside its panels | yes | yes | no (the gain is under 1% of the page) |

- "No other figure paid for it" asserted "no figure under 12.5% of the page height". With Arial the smallest
  figure is 12.38% before and after: nothing paid. The test now compares with the layout as it was judged.
- "A page that is kept is changed inside its panels only, and only for a clear gain" asserted that this replica
  is fitted. A kept page is changed only for a gain of 1% of the page; with Arial the gain is under that line
  and the page is left exactly as it was, which is the rule. The test now accepts either outcome of the rule
  (fitted, or untouched) and has a second case where the gain is clear with any fonts and the page must be
  fitted.

Neither was a fault of the plugin.

**The other premises.** A made-up home folder is given as `HOME` and `USERPROFILE`. Folder and file names with
`?` cannot exist on Windows; there the tests use `#` and `%`. The maths-font test expected ADVICE and
NOT_VERIFIED everywhere; the plugin asks `fc-list` on Linux only, so elsewhere the test checks that the answer
stays PASS. The figure tests print a small paper in DejaVu Serif; the tests now say which font the paper was
printed in, and the workflow installs the font on macOS and Windows as the Linux one does. Two sandbox tests need
a shell script to stand in for a browser, which Windows cannot start as a program: there they are listed as
skipped, with the reason.

**A finding the fixture font led to.** Printed in a narrower serif (reproduced on Linux with Charter and
Caladea), the fixture's figure in a float is not extracted: its caption no longer shares a line with the text
beside it, the region above the caption then reads as running text, and `figures.mjs` declines with the advice
to crop by hand. That is the safe answer and it is a limit: a wrapped figure whose caption is set smaller than
the text, as papers usually set it, may be declined. Not changed here.

**Results.**

| Commit | Linux | macOS (26, arm64, Poppler 26.12) | Windows (Server 2022, Poppler 26.9) |
|---|---|---|---|
| rc2 `3b73065` | 214 passed | 211 passed, 3 failed | 203 passed, 11 failed |
| `9695bc6` | 214 passed | 214 passed | 211 passed, 1 failed, 2 skipped |
| `db21c50` | **216 passed** | **216 passed, 0 failed, 0 skipped** | **214 passed, 0 failed, 2 skipped** |

Still not run on macOS or Windows: the benchmark, the repair evaluation, and any run that requires Chromium's
sandbox. On Windows the refusal to render without a sandbox is not tested (the two skipped tests).

## 7. Regression on `db21c50`

| What | Where | Result |
|---|---|---|
| `agy plugin validate --strict` | development container | no findings |
| Offline tests (216: the 214 of release candidate 2 and two new ones) | hosted Linux; container as an unprivileged user with the sandbox on | 216 passed, 0 failed on each |
| Offline tests, macOS (26, arm64) | `platforms` workflow | 216 passed, 0 failed, 0 skipped |
| Offline tests, Windows (Server 2022) | `platforms` workflow | 214 passed, 0 failed, 2 skipped (a shell script cannot stand in for a browser there) |
| 638 scenarios | hosted Linux, the runner's fonts and the reference fonts; container, its own fonts with the sandbox on | 634 pass on each; the four edit scenarios fail by design; no status and no verdict changed against release candidate 2 |
| 559 mutants (inside the 638) | same three | 559 caught on each |
| 25 stability scenarios (inside the 638) | same three | 25 pass on each |
| Refusals with the layout kept, counted apart | same three | 4 pages refused, 4 refusals well made, on each |
| Repair evaluation, both limits | hosted Linux, two font sets | section 4; no repair outside a limit |
| Repair experiment, two edits of each size per case, both limits | container | 152 edits, 94 spilling: 76 print-ready with the 2% limit, 83 with the wider limit, none outside a limit. On the 93 spilling edits this run shares with release candidate 2's (whose only limit was the wider one): 82 there, 82 here with the wider limit, 75 with the 2% limit |
| L3 grader self-tests; end-to-end self-test; detector self-test | container | 21 of 21; the two reference bundles pass and the leaky one fails; pass |
| Re-score of the twelve frozen L3 bundles | | **NOT RUN**: the bundles were not in the material this integration was given |
| Both examples, as committed and from zero (saved tracks removed, `--preset best`) | container, unprivileged, sandbox on | PRINT_READY, 19 of 19 required checks, on all four |
| Fresh install: `agy plugin install`, the README's npm commands, a new home folder, no `NODE_PATH` | container, unprivileged, sandbox on, Playwright 1.66.1 | both examples PRINT_READY, 19 of 19 |
| Upgrade: the example projects as shipped at `v1.0.2`, at 1.0.4 (`4171575`) and at release candidate 2 (`3b73065`, both examples) handed to these scripts | same | PRINT_READY as they stand, after `--layout keep`, and after `--layout auto` |
| 36 posters built from real papers, as built, handed to `--preset best` | container | no failed check; 30 kept as they stood; the 36 pages are the same as with pull request 7 |
| Speed, 72 pages, three builds back to back | container | section 2 |
| Level 3 on the platform's own agent | | **NOT RUN** |
| Replay of the other line's private proofs of concept | | **NOT RUN**: not part of the material given |
| The benchmark, the repair evaluation and a required sandbox on macOS or Windows | | **NOT RUN** |

On the hosted run with the reference fonts one row of the 638 (`L2-render-AP-008-b-A1-portrait-best`) was not
inspected by the benchmark: the runner's browser failed to take the picture the inspection reads. The row says
so; what the plugin reported for it is the same as in release candidate 2. The eight red jobs of `Sandbox
benchmark` (shards 3, 7, 8, 9 on each font set) are the four edit scenarios.

The hosted checks of the later commits on this branch, which change stored results and documents only, give the
same: Linux tests pass, macOS and Windows pass, the same eight shards are red.

## 8. Three builds on the 36 real-paper posters

A is pull request 7 (`a585e6c`), B is release candidate 1 (`2f90be3`), C is release candidate 3 (`db21c50`). The
same 36 posters, fonts, boards and machine; three views (first layout, ungrouped draft, finished page), 108 pages
a build. The pages of A and B are the ones stored for release candidate 2; a fresh run of both in two of the
views gave the same bytes (144 of 144 pages). Aggregates only; the pictures are not in the repository.

Measured from the rendered pages by the benchmark's inspection (pixels and geometry, not the plugin's numbers):

| | First layout | | | Ungrouped draft | | | Finished page | | |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| | A | B | C | A | B | C | A | B | C |
| Blank in panels, sum over the 36 pages (largest blank rectangle of each panel, % of the page) | 179.5 | 183.5 | 176.4 | 183.1 | 214.8 | 178.8 | 184.2 | 183.7 | 184.2 |
| Pages with a blank rectangle of 4% of the page or more | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| Figure area, sum over the 36 pages (% of the page) | 1008.7 | 987.0 | 1034.6 | 1014.5 | 938.4 | 1041.0 | 1027.7 | 1011.1 | 1027.7 |
| Clipped lines, lines off the page, overlapping text, text over a figure | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Reading order kept | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 |

What the plugin reports:

| | First layout | | | Ungrouped draft | | | Finished page | | |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| | A | B | C | A | B | C | A | B | C |
| Empty share, median (%) | 2.41 | 2.73 | 2.39 | 2.58 | 4.06 | 2.46 | 2.64 | 2.64 | 2.64 |
| Figure share, median (%) | 29.16 | 29.01 | 29.66 | 28.88 | 28.23 | 29.68 | 29.81 | 29.39 | 29.81 |
| Smallest figure, median (% of the page height) | 12.82 | 12.27 | 12.71 | 12.37 | 11.96 | 12.18 | 13.28 | 12.88 | 13.28 |
| Body type, median (pt) | 27.0 | 27.0 | 26.9 | 26.9 | 26.65 | 26.9 | 26.9 | 26.9 | 26.9 |
| Pages with a figure under 8% of the page height | 1 | 1 | 1 | 1 | 4 | 1 | 2 | 2 | 2 |
| Pages with a failed check | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 |
| A second run changes the page | 1 | 1 | 0 | | | | | | |
| Pages laid out in column flow | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 |
| Pages kept as they stood | | | | | | | 30 | 31 | 30 |

**C against release candidate 2:** 3 of 108 pages differ, the three views of the one poster where `newspaper`
had shrunk the main chart. All three are now the pages A makes (main chart 22% of the page in the first layout
and from the ungrouped draft, 13.7% on the finished page laid out again).

**C against A:** 9 of 108 pages differ, on 5 posters, none of them a finished page (the 36 finished pages are
the same). Looked at side by side:

- Clearly better, 1 poster (2 pages): figure area 16.3% to 32.6%, smallest figure 14.0% to 23.5% of the page
  height, and a second run keeps the page, which A's did not.
- Better, 2 posters (3 pages): figure area 28.8% to 33.1% with the bare patch gone; empty share 1.9% to 0.5%.
- A trade, 1 poster (2 pages), looked at figure by figure for this round: the two results figures are larger
  in C (2.9% to 8.6% and 6.7% to 9.8% of the page), the method diagram is smaller (8.0% to 4.4% of the page,
  13.5% to 10.1% of its height), body type 30.9 to 29.6 pt. The results gain; it is not a loss of the main
  figure.
- 2 pages on one more poster differ by less than a point on every count.

**C against B:** 42 of 108 pages differ; B's losses are the ones listed for release candidate 2 (no rows by need
on ungrouped drafts, a finished page replaced by `hero`, a false alarm of the font check, an overflow of 2 px),
and now also the poster laid out as `newspaper`.

No page of C has a failed check, a clipped line or a changed reading order, and no page of C is worse than A's
by any of these measures or by eye.

Limits, as before: one machine and one font set for the 36; no rating by a person; the agent that made the
changes is the one that looked at the pages.

## 9. Open, and the hand-over

Not done here, and for the independent review:

1. **Level 3 on the platform's own agent**, and the re-score of the twelve frozen L3 bundles with
   `benchmark/l3/grade.mjs` at this branch.
2. **The security regression**: replay of the private proofs of concept against this branch. The 30 fixes are
   covered here by the other line's own tests, which pass on Linux, macOS and Windows.
3. **Ratings by people** of the pages in section 8, and of the trade the main-figure rule makes on the fixture
   `AP-004-a` (results charts three times as large; type 38 to 28 pt; more empty space).
4. Whether row layouts should be held to the main-figure rule as well.
5. A wrapped figure whose caption does not share a line with the text beside it is declined by `figures.mjs`
   (section 6).
6. On Windows: the refusal to render without a sandbox is not tested; the benchmark has not been run on macOS
   or Windows.
7. Repeats of states across searches are still measured again (section 2); with them `best` could be faster
   still, at the price of a key that must be exact.

To check this branch:

```
git fetch origin integration/v1.1.0-rc3 && git checkout FETCH_HEAD
git merge-base --is-ancestor 3b73065 HEAD && echo "release candidate 2 is contained"
git merge-base --is-ancestor 2f90be3a7e15825a840f9c59b6e4711657cd6c0f HEAD && echo "release candidate 1 is contained"
git diff 3b73065 db21c50 --stat -- plugins/                       # what changed in the plugin since rc2
agy plugin validate --strict --json plugins/academic-poster       # findings: []
node evals/run.mjs --require-browser --require-poppler --require-sandbox   # 216 passed
node benchmark/run.mjs --workers 4 --out /tmp/out --run-id check  # 634 pass, 4 fail (the four L2-edit-text scenarios)
node benchmark/tools/validate-results.mjs /tmp/out/results.jsonl  # 638 lines valid
node benchmark/repair/run.mjs --workers 4 --per-case 2 --run-id check --out /tmp/repair   # both limits, in summary.md
node benchmark/l3/selftest-grader.mjs                             # 21/21
node evals/diag/platform-layout.mjs                               # the fonts and layout numbers of this machine
```
