# `--bleed 0.125in` (and `5mm` on A0) fails the print-size gate on metric boards, though the PDF is right

**Severity:** medium (a documented option refuses a correct PDF; print shops in North America ask for 1/8 in).
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenarios

Fifteen bleed scenarios in the run of ae2d931 (three lengths on five boards). Four fail, all on metric boards:

| Scenario | Board | Bleed | PDF against board plus bleed | `print-size` |
|---|---|---|---|---|
| `L2-export-bleed-0.125in-AP-012-a` | A1-portrait | 0.125 in | 0.44 and 0.42 mm over | FAIL |
| `L2-export-bleed-0.125in-AP-001-e` | A1-landscape | 0.125 in | 0.42 and 0.44 mm over | FAIL |
| `L2-export-bleed-0.125in-AP-001-a` | A0-portrait | 0.125 in | 0.42 and 0.57 mm over | FAIL |
| `L2-export-bleed-5mm-AP-001-a` | A0-portrait | 5 mm | 0.24 and 0.47 mm over | FAIL |

The other eleven pass, including all six on inch boards (48x36in, 36x48in), where 0.125 in lands exactly on the grid.

## Reproduce

```bash
cp -r benchmark/fixtures/AP-012-a /tmp/ap-012-a && cd /tmp/ap-012-a
node "$SKILL_DIR/scripts/render.mjs" poster.html --bleed 0.125in
pdfinfo poster-draft.pdf | grep "Page size"
# or: node benchmark/run.mjs --only L2-export-bleed
```

## What the plugin reported

```
✗ print-size: 1 page, 600.8 × 847.8 mm; board 594 × 841 mm + 3.17 mm bleed each side
NEEDS_REPAIR
```

The run is saved under `-draft` names; `health.mjs` then says DRAFT ("no exported PDF").

## What is actually wrong

The PDF is correct. A1 portrait plus 0.125 in on every side is 600.35 × 847.35 mm. The file measures 600.79 × 847.77
mm (`pdfinfo`: 1703.04 × 2403.12 pt): 0.44 mm and 0.42 mm over, which is the sheet rounded up to the printer's grid
and trimmed away with the bleed. `references/print.md` names `0.125in` as an example value for `--bleed`.

The same poster with `--bleed 3mm` passes, but only just: wanted sheet 1701.36 pt, PDF 1702.08 pt, a difference of
0.72 pt against a tolerance of 0.75 pt.

## Measurement

| Bleed | Board | Sheet asked for (pt) | PDF (pt) | Difference (pt) | Tolerance (pt) | Gate |
|---|---|---|---|---|---|---|
| 3 mm | A1-portrait | 1701.36 × 2401.20 | 1702.08 × 2401.92 | 0.72 | 0.75 | PASS |
| 0.125 in | A1-portrait | 1702.08 × 2402.64 | 1703.04 × 2403.12 | 0.96 | 0.75 | FAIL |
| 3 mm | 48x36in | 3473.28 × 2609.28 | 3474 × 2610 | 0.72 | 0.75 | PASS |

The benchmark's own size check (one page, between 0.15 mm under and 0.6 mm over the board plus bleed) passes all
three.

## Likely cause

`scripts/render.mjs` rounds the sheet up to 0.01 in (`sheetIn`) and asks Chromium for that size. Chromium then writes
a page a little larger than asked: 0.72 pt larger in two rows above, 0.96 pt in the failing one (why the amount
varies was not established). The gate allows 0.75 pt: `const tol = bleedMm || board.unit === "in" ? 0.75 : mmToPt(0.2) + 0.75;` (the same line is
in `health.mjs`). With a bleed the metric allowance `mmToPt(0.2)` is dropped, so Chromium's enlargement alone can
exceed the tolerance. A tolerance of about 1.5 pt (0.5 mm) with a bleed would pass these PDFs and still catch a wrong
size; so would checking that the page is at least the sheet and at most half a millimetre over.
