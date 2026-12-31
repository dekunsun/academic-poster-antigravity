# Text squeezed to one or two words a line is PRINT_READY, and no check reports it

**Severity:** medium (a visibly broken panel passes with no message about it).
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenarios

Soft disagreement `cramped-text` in 16 rendered scenarios of 9 base cases; none of them fails, because the plugin
has no check to disagree with. The clearest:

| Scenario | Plugin verdict | Measured |
|---|---|---|
| `L2-render-AP-004-e-A1-portrait-columns-2` | PRINT_READY, quality 94 | "Where it fails": a bullet of 11 lines at 6.9 characters a line |
| `L2-render-AP-012-a-A1-portrait-columns-2` | PRINT_READY, quality 94 | the same panel, 11 lines at 6.9 characters a line |
| `L2-render-AP-005-b-A1-portrait-columns-2` | PRINT_READY, quality 95 | table cells of 6 lines at 7.8 characters a line |
| `L2-render-AP-007-b-A0-landscape-best` | PRINT_READY, quality 96 | "Errors": a bullet of 7 lines at 13 characters a line |
| `L2-render-AP-001-a-A0-landscape-grid-4` | PRINT_READY, quality 96 | "Agreement": bullets of 6 lines at 9.3 characters a line |

## Reproduce

```bash
cp -r benchmark/fixtures/AP-004-e /tmp/ap-004-e && cd /tmp/ap-004-e
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset columns-2
node "$SKILL_DIR/scripts/health.mjs" poster.html
# or: node benchmark/run.mjs --only L2-render-AP-004-e-A1-portrait-columns-2 --keep-previews
```

## What the plugin reported

```
PRINT_READY · quality 94/100
! figure-size, whitespace, alignment, resolution (advice)
```

The render report's `facts.crampPct` is 8.19 (per cent of the page area in cramped panels). No check shows it.

## What is actually wrong

The panel "Where it fails" holds a `.split`: bullets beside a figure. The preset gives the panel a narrow column and
the split halves it again, so the first bullet reads "Wet / samples / are the / main / source of / error: / 22.5% /
against / 9.8% on / dry / samples." The figure beside it is a thumbnail. Below, a third of the page is empty. The
preview is in the run's `artifacts/` folder (`L2-render-AP-004-e-A1-portrait-columns-2.png`).

## Measurement

`lib/page-checks.mjs` counts, for each paragraph, list item, table cell or caption of 40 characters or more, its
lines (distinct line tops from DOM ranges) and its characters per line (a Chinese character counts as two). Four or
more lines under 16 characters a line is flagged.

## Where the cause is

`assets/poster.html`: `cramped()` measures exactly this and it enters the cost of a layout (`0.8 * cramp` in
`measure()`, `crampedTextPct` in `bestPreset`), so `best` tends to avoid it. A named preset or a hand-set grid does
not go through that comparison, and `scripts/render.mjs` has no check built on `facts.crampPct`. An advice check
("text in <panel> is set two or three words a line: give the panel more width, or move the figure below the text")
would tell the agent what the layout already knows.
