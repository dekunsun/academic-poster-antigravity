# What stands beside a picture ends short of its half, and the picture stands in a half too narrow for it

**Severity:** low to middle, for the look of a page: nothing wrong is printed and no check fails. The picture is
smaller than the room in its panel allows, and what stands beside it (a short text, a small chart drawn in the
page) ends well above the bottom of its half.
**Found** on posters built from real papers in the design-quality study
(`docs/research/design-quality-evaluation.md`, sections 6.3 and 7, items A3 and A4), at `7b2e58a`. **Still
present at** `db0eff1`. **Changed in** `8f03c61` (on a branch stacked on the layout-safety work), after the
author asked for it. What was done, and what was left alone, is at the end.

## Reproduce

`replicas/short-half-beside-picture/` is a replica of one such poster's structure with invented content: every
word is filler of the same length, every number is other digits, every picture is a drawn placeholder of the
same pixel size. It has no saved row heights, column widths or type scale, as a poster has before its first
layout. Its fifth panel holds a `.split`: a small bar chart drawn in the page and a note on the left, a picture
on the right.

```bash
cp -r benchmark/findings/replicas/short-half-beside-picture /tmp/beside && cd /tmp/beside
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best --draft --json > render.json
node -e 'const r=require("./render.json"),f=r.facts; console.log(r.layout.fitted, f.layout.scale, f.layout.rows, JSON.stringify(f.figures.at(-1)), JSON.stringify(f.holes))'
```

## What the plugin reported before (`db0eff1`)

| | Development container (Inter); the same with the reference font set | Runner-like fonts (Liberation Sans) |
|---|---|---|
| The picture in the `.split` | 18.75% of the page height, 28.9% of the page width | 18.93%, 29.2% |
| Bare rectangle in that panel | 1.16% of the page, under the chart and its note | 1.18% |
| Figure share of the page | 24.52% | 24.30% |
| Type scale, rows | 1.079; `1.000fr 0.874fr` | 1.102; `1.000fr 0.894fr` |
| Checks failed | none | none |

## Where the cause is

`assets/poster.html`. The two halves of a `.split` stood at 1 : 1.4 (or at what the author wrote in `--split`),
and figures in a `.fig-row` at equal shares, whatever they held. The layout searched row heights, column widths
and the type size, never these. A picture's half is `flex: 1`, so it takes all the height that is free; what
stands beside it does not, and the bare space under it was in no measure: a panel that holds a picture was charged
only for the margins around its pictures.

## What was done

The two halves of each `.split` and the shares of figures set side by side are searched as the last step of a
layout (`searchInner`, `fitInside`), on the rows, columns and type size the layout found:

- A move is kept only when the page fits and is better by the page's own measure, to which the bare space of
  a text half is added (under its last line, and beside its lines when every line ends short of the half).
- No half goes under a third of the other, no figure in a row under 60% of an equal share, and no figure under
  12% of the page height loses height.
- The rows and columns are then searched once more around the new widths and kept as they were unless the
  page is better and still fits. The type is never touched.
- Nothing is kept that makes the page worse by the score its layout was chosen with, so the page that was
  chosen is still the best of those compared, and a second run keeps it.
- The comparison of named layouts judges every layout as before and takes this step once, on the layout it
  chose, after the step that eases a squeezed figure.
- A page kept as it stands keeps its rows and columns and is changed inside its panels only for a gain of 1%
  of the page. `--layout keep` and `--layout rows` leave the inner widths alone.
- What the author wrote is kept on the element (`data-inner0`). Every search for rows, columns and type starts
  from it, and the inside is fitted again at the end: a second run judges what the first run judged. (The
  first build, `8f03c61`, let a second run start from the fitted widths; the benchmark's stability scenarios
  showed one page of 25 changing on its second run, and the build after it starts from the author's widths.)
  An element that did not move reads exactly as it was written.

On the replica, with all three font sets: the picture in the `.split` goes from 18.8% to 21.6% of the page
height (18.9% to 21.7% with the runner-like fonts), the bare rectangle beside the picture is gone, the figure share
goes from 24.5% to 26.3%, and the type scale and the rows are the same.

Tests: `evals/inner-width-tests.mjs`.

## What this does not change

The larger part of what items A3 and A4 describe is between panels, not inside one: a text panel that ends short
beside a taller figure panel, and a figure whose shape does not suit the box its row and column give it. Every
panel of a row has that row's height, so one of two neighbours with different needs is left with room it cannot
use. Measured on the 36 real-paper posters, a first automatic layout leaves on average 1.2% of the page unused
under text-only panels and 2.5% as margins around figures; the step above takes a third of the margins that are
inside a `.split` and none of the rest. See `docs/research/design-quality-evaluation.md`, section 6.11.
