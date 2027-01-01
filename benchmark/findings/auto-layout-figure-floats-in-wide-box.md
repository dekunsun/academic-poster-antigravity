# A picture held down by its row floats in a box wider than it is, with its caption underneath

**Severity:** low to middle, for the look of a page: nothing wrong is printed and no check fails. A wide drawing
stands in the middle of a panel as wide as the page, bare to its left and right, and its caption takes height
underneath that the picture could have had.
**Found** on posters built from real papers in the design-quality study
(`docs/research/design-quality-evaluation.md`, sections 6.3 and 7, item A4: "a figure that floats in its box"),
at `7b2e58a`. **Still present at** `db0eff1`. **Changed** on a branch stacked on the layout-safety work, after the
author asked for it. What was done, and what was left alone, is at the end.

## Reproduce

`replicas/figure-traded-for-type/` (the replica of the finding of that name) shows it after that finding's fix:
its third panel is as wide as the page and holds one wide drawing with a caption.

```bash
cp -r benchmark/findings/replicas/figure-traded-for-type /tmp/floats && cd /tmp/floats
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best --draft --json > render.json
node -e 'const f=require("./render.json").facts; console.log(JSON.stringify(f.figures[0]), f.wastePct, JSON.stringify(f.holes))'
grep -o "<figure class=\"fig\"[^>]*>" poster.html
```

## What the plugin reported before (`db0eff1`)

| | Development container (Inter); the same with the reference font set | Runner-like fonts (Liberation Sans) |
|---|---|---|
| The drawing | 12.46% of the page height, 50.0% of the page width, in a panel 97% of the page wide | 23.63%, 94.8%: it fills its box |
| Empty share of the page | 5.87% | 0.48% |
| Largest bare rectangle | 2.58% of the page, beside the drawing | 1.24% |
| Checks failed | none | none |

## Where the cause is

A figure is as tall as its row leaves it and as wide as its shape then gives. When the row is short for the
figure's shape, the figure is narrower than its box, and it was set in the middle with its caption underneath:
the caption's lines ran the full width of the box while the picture used half of it. The row could not be made
taller without taking height from rows that were full at that type size.

## What was done

A figure that stands on its own in a panel (one picture and a caption, not in a `.split` or a row of figures),
with at least a fifth of its box bare beside the picture, gets its caption set beside the picture
(`data-cap="side"` on the `<figure>`): the picture stands at the left, as tall as the box, and the caption in
the room to its right. This is part of the last step of a layout (`sideCaptions` in `fitInside`), and is kept
only when:

- the picture gets at least 4% taller;
- the caption keeps a column of 14 em and a fifth of the box;
- the caption is no taller than the picture;
- the page still fits;
- the page is no worse by the score its layout was chosen with: a short caption beside a tall picture leaves a
  bare patch of its own, above and below its lines.

The build before the last (`6b8ef7e`) did not ask for the last of these. With the hosted runner's fonts one
page of the benchmark got a caption beside a tall picture, scored worse than its layout had been chosen with,
and on a second run another layout won (`L2-stability-AP-001-d`; `docs/audit/layout-fill/`).

The type, the rows and the columns are not touched. A caption the author placed (`data-cap="below"` or
`data-cap="side"`) is left alone; `--layout keep` and `--layout rows` move none; a page kept as it stands gets
one only as part of a gain of 1% of the page. A caption beside a picture that outgrows the picture after a hand
edit fails the overflow gate. The measure of empty space counts, for such a figure, the caption's column above
and below its lines.

On the replica with the two font sets that use Inter: the drawing goes from 12.46% to 14.64% of the page height
and from 50.0% to 58.8% of the page width, the page's empty share from 5.87% to 4.08%, the largest bare rectangle
from 2.58% to 1.58%; type scale and rows are the same. With the runner-like fonts the drawing fills its box and
nothing changes.

Tests: `evals/inner-width-tests.mjs`.

## What this does not change

The picture is still smaller than the panel is wide: the row is as short as before. On this replica a second
run of `--preset best` on its own result finds a better page, as it did before this change: the drawing at 22.3%
of the page height, filling its box, with its caption underneath again (every layout decides afresh where a
caption stands). The first layout is not the best the search can find from where it ends; that is a matter of
the search and is noted in `docs/benchmark/NEXT-STEPS.md`.
