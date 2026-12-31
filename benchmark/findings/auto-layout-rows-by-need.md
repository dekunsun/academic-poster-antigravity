# Every panel of a row has the row's height, so a short panel beside a tall one is left with room it cannot use

**Severity:** middle, for the look of a page: nothing wrong is printed and no check fails. A short text panel
that shares a row with a tall figure ends well above the bottom of the row, or a wide picture stands small in a
panel that got half of the page width, while the row heights and column widths are already the best there are
for those rows.
**Found** on posters built from real papers in the design-quality study
(`docs/research/design-quality-evaluation.md`, sections 6.3, 6.11 and 7, items A3 and A4, the part between
panels). **Still present at** `3ebb5e2`, where the part inside a panel was taken up. **Changed in** `a585e6c`
(on a branch stacked on that work), after the author asked for it. What was done, what it was measured on, and
what was left alone is below.

## Reproduce

`replicas/panels-two-to-a-row/` is a replica of one such poster's structure with invented content: every word is
filler of the same length, every number is other digits, every picture is a drawn placeholder of the same pixel
size. It has no saved row heights, column widths or type scale, and its five panels stand two to a row in their
reading order, as a draft does before anyone has thought about which panels belong together: two panels that
each hold a wide picture share the first row, two text panels the second, and the last panel has the third.

```bash
cp -r benchmark/findings/replicas/panels-two-to-a-row /tmp/rows && cd /tmp/rows
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best --draft --json > render.json
node -e 'const r=require("./render.json"),f=r.facts,L=r.layout; console.log(L.chosen, L.tried[0].grouping, f.wastePct, f.figurePct, JSON.stringify(f.figures.map((x)=>x.hPct)), JSON.stringify(L.tried.filter((t)=>"finishedScore" in t).map((t)=>[t.preset,t.finishedScore])))'
```

## What the plugin reported before (`3ebb5e2`), and reports now

The same numbers with all three font sets (the development container's, the runner-like set and the reference
set; this replica's type is a serif, which all three resolve to the same font).

| | Before | Now |
|---|---|---|
| Layout chosen by `--preset best` | `results-first` (rows of 2, 1, 1 and 1 panels) | `balanced`, rows of 1, 1 and 3 panels |
| Empty share of the page | 21.74% | 6.78% |
| The two pictures | 5.38% and 10.61% of the page height | 13.90% and 21.14% |
| Figure share of the page | 4.67% | 21.79% |
| Bare rectangles inside panels, % of the page | 9.14, 7.72, 2.56, 1.13, 1.06 | 3.12, 2.24, 1.13 |
| Body type | 20.7 pt (scale 1.148) | 26.9 pt (scale 1.493) |
| Advice | figure size, white space | white space, alignment, and text set narrow in the third panel (a table whose cells break) |
| Checks failed | none | none |

The last line of advice is new: three panels now share the bottom row, and the one with a four-step flow and a
table has cells that break. The comparison counts that against the layout and still prefers it by 44 points.

## Where the cause is

`assets/poster.html`. The page is rows of panels; every panel of a row has that row's height. The layout
searches row heights, column widths and the type size, and (since `3ebb5e2`) the widths inside a panel. Which
panels share a row was never searched: the page's own rows were kept, and the named layouts cut the panels by
position (two to a row, three to a row, the results panel on its own). A grouping that puts a panel needing a
third of the page height beside one needing a tenth leaves the difference bare whatever the tracks are.

How much there was to gain was measured before anything was built, on the 36 real-paper posters, by laying out
every grouping that keeps the reading order (13 to 115 per poster) with the real search and the real score:
against the page's own rows and the named layouts together, the best grouping was better by more than 2 points
on 7 posters of 36, by more than 5 on 4 and by more than 10 on 2; against the named layouts alone (a page whose
own rows are not worth keeping) by more than 2 on 15, more than 5 on 10 and more than 10 on 5.

## What was done

- **What each panel needs** (`panelNeeds`). Each panel is measured on its own at ten widths between a fifth of
  the grid and all of it, type at normal size: the height it needs with its pictures at no height (text,
  captions, headings, padding), and the height its pictures would add at their natural size.
- **A model ranks the groupings** (`rankGroupings`). For every way of cutting the panels, in their order, into
  two to five rows of at most three panels (four on a landscape board), the model works out what the layout would
  settle on: the column widths of each row, the page height shared out among the rows, the type size by the
  layout's own rule. It scores that page as the comparison of layouts does (empty space, figure area with the
  results figures twice, a figure under 12% of the page height, bare patches, type under 0.9). The model only
  ranks. Checked against the exhaustive runs above, its first choice is the truly best grouping on 17 posters of
  36, the best is among its first three on 26 and among its first five on 31.
- **No panel of running text alone in a row.** A row of its own is for a panel with a picture, or one whose
  points are set across the page. Without this rule the model liked full-width text rows, whose lines are too
  long to read (on the as-built pages a line has 63 characters at the median and 92 at the ninth decile).
- **`--preset balanced`** lays the page out on the first grouping of the ranking. The reading order is kept.
- **`--preset best`** lays out, with the real search, the first three groupings of the ranking that neither the
  page's own rows nor a named layout already has (`balanced`, `balanced-2`, `balanced-3`; the report gives each
  one's rows as `grouping`), and judges them with the others. Moving panels between rows is the largest change a
  layout makes to a page, so a grouping by need carries 3 points against the page's own rows, where a named
  layout carries 1.5.
- **Chosen on the finished page.** The comparison judges every layout as it comes out of its search and takes
  its last steps (a squeezed figure gets its room back from the type; the widths inside panels) once, on the
  layout it chose. When a grouping by need leads, every such grouping ahead of the layout that would have been
  chosen without them is finished, that layout is finished too, and the best finished page is used (the report
  lists `finishedScore` for each); at equal scores the page stays with the layout it would have had. When no
  grouping leads, the comparison does exactly what it did before.

The first build had no such step, and it is why the step exists: on the 36 real-paper posters a grouping led
on six, and on two of the six the finished page was worse than the one it replaced (on one the smallest figure
went from 9.2% to 6.5% of the page height and the bare patches from 1.2% to 6.1% of the page; on the other the
empty share went from 4.3% to 8.0% and the figure share from 16.3% to 14.3%). Judged as finished, those two keep
their earlier layout (finished scores 1.2 against 13.9, and -4.3 against 3.8) and the other four keep the
grouping.

Tests: `evals/grouping-tests.mjs`.

## What it did on real-paper posters

Numbers of the study, on one machine and one font set; no page was rated by a person
(`docs/research/design-quality-evaluation.md`, section 6.12).

- **Pages whose builder had already grouped the panels** (first automatic layout of the 36): 4 take a grouping
  by need. On the 4 the empty share falls (9.9 points of the page in sum) and the figure share rises on 3 and
  falls on 1 (18.2 points in sum); the body type is smaller on 2 (29.2 to 26.7 pt, 30.3 to 27.5 pt) and larger
  on 1. The other 32 come out as before in every number.
- **The same pages as finished by their builders**, handed to `best`: 30 are kept (32 before), 2 take a grouping
  by need.
- **The same content with its panels two to a row** (a draft nobody has grouped): 12 of 36 take a grouping by
  need. On the 12 the empty share is lower on 10 and higher on 2 (41.4 points in sum), the figure share higher
  on 8 and lower on 4 (71.2 points in sum), the smallest figure taller on 10 and shorter on 2, the body type
  larger on 7 and smaller on 4. Over the 36, pages with a figure under 8% of the page height go from 4 to 1, the
  one page with a bare rectangle of 4% of the page or more is gone, and the one page with a failed check passes.

## What this does not change, and what it costs

- A grouping by need is one of the layouts `best` compares; a page whose own rows are within 3 points of it
  keeps them. On pages built by an agent that grouped its panels sensibly that is most pages.
- Rows still hold whole panels. Two short panels stacked in one column beside a tall one needs a column that
  holds two panels, which is a change to the template's structure and was not made.
- The model is a ranking, not a guarantee: on 10 posters of 36 the truly best grouping is not among its first
  three.
- `--preset best` takes longer: measuring the panels and laying out up to three more groupings added 32% to 39%
  to the whole command on three posters that were timed (23.5 to 30.9 s on one of nine panels; 16.3 to 22.4 s
  and 21.7 to 30.1 s on two where a grouping led and two pages were finished; both builds timed twice, on a
  machine that was also running a test suite).
- `--preset balanced` by name lays out the first grouping of the ranking and compares it with nothing, like
  every layout asked for by name. On the replica `figure-traded-for-type` that grouping is the page's own rows,
  and with two of the three font sets the page it gives has a picture at 7.5% of the page height, where `best`
  gives 23.6% on another grouping. `best` is the one to use when the choice is left to the plugin.
