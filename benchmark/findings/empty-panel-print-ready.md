# A panel with a title and nothing in it is print-ready, and no check names it

**Severity:** medium (a visibly unfinished poster gets the plugin's highest verdict).
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run). (72d4c86 added a `placeholders` gate for the template's own
sentences, which catches an untouched box; a box whose text was deleted is not caught.)

## Scenarios

`L2-render-AP-011-f-A1-portrait-best`, `-auto`, `-columns-2`: all three PRINT_READY, quality 96. The benchmark's
`blank-block` check flags all three (so the scenarios pass as "caught by the benchmark only").

## Reproduce

```bash
cp -r benchmark/fixtures/AP-011-f /tmp/ap-011-f && cd /tmp/ap-011-f
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best
node "$SKILL_DIR/scripts/health.mjs" poster.html
# or: node benchmark/run.mjs --only L2-render-AP-011-f
```

## What the plugin reported

```
PRINT_READY · quality 96/100 · required checks 19/19 ran (coverage 100%)
! whitespace: 12.33% of the page carries nothing (aim for 12% or less); blank around the figure in "Calibration closes
  most of the gap" (2.94% of the page), "Reliability" (8.38% of the page) ...; bare patch inside "Reliability" (18% of
  the panel, 4.95% of the page) ...
```

## What is actually wrong

Panel 05, "Discussion", has a heading and an empty body:

```html
<section class="panel"><h2><span class="num">05</span>Discussion</h2><div class="panel-body"></div></section>
```

It is drawn as a titled, empty box. The whitespace advice lists two other panels and does not mention this one. The
preview is in the run's `artifacts/` folder (`L2-render-AP-011-f-A1-portrait-best.png`).

## Measurement

`lib/page-checks.mjs`: the panel body has no text, no figure, no table and no drawing (`empty: true`). In the preview
the panel is a short titled box at the foot of the page beside "Takeaways".

## Likely cause

Nothing tests for a panel without content. The whitespace measures do not see it either: the layout shrinks the row
that holds the empty panel to the height its neighbour needs, so little blank area is left to report
(`assets/poster.html`: `measure()` counts unused space below a panel's content, `panelHoles()` skips a body under
4 px and otherwise looks for the largest blank rectangle). A direct test (a `.panel` whose body has no text and no
figure, table or diagram) as a hard gate, like `placeholders`, would close it.
