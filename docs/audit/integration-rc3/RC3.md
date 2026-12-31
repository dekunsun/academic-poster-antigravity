# Release candidate 3: what changed after release candidate 2, and what was measured

`integration/v1.1.0-rc3` starts from release candidate 2 (`integration/v1.1.0-rc2` at `3b73065`). That branch,
its pull request and its stored results stay as they are, for comparison. Nothing here is merged, tagged or
released.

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
