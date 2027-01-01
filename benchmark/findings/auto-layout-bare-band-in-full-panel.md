# A panel that is two thirds bare is measured as full, gets the tallest row, and the page is print-ready

**Severity:** high for the look of a first automatic layout: a quarter of the page can be a bare band, with every
check passing and the report's headline saying 6% of the page is empty. Nothing wrong is printed; the page is poor.
**Found** on a poster built from a real paper in the design-quality study
(`docs/research/design-quality-evaluation.md`, section 6.4), at `7b2e58a`. **Still present at** `61a6cad`.
**Fixed in** `3009e07` (on the branch stacked on the 1.1 work), after the author asked for it. What follows is the
finding as it was written; what was done is at the end.

## Reproduce

`replicas/bare-band-in-full-panel/` is a replica of that poster's structure with invented content: every word is
filler of the same length, every number is other digits, every picture is a drawn placeholder of the same pixel
size. It has no saved row heights, column widths or type scale, as a poster has before its first layout.

```bash
cp -r benchmark/findings/replicas/bare-band-in-full-panel /tmp/bare-band && cd /tmp/bare-band
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best --draft --json > render.json
node -e 'const f=require("./render.json").facts; console.log(f.layout.rows, f.wastePct, JSON.stringify(f.holes[0]), f.panels[0].unusedPct)'
```

## What the plugin reported (development container, Inter; the same with the reference font set)

| | |
|---|---|
| Rows chosen | `1.000fr 0.460fr 0.500fr 0.120fr`: the first row, which holds two small bar charts, is the tallest |
| Type scale | 1 (it did not grow: the lower rows are full) |
| Headline in the `whitespace` advice | "6.24% of the page carries nothing (aim for 12% or less)" |
| The same report's list of bare patches | 24.73% of the page in the first panel (68% of that panel) |
| That panel's own "unused" figure | 0.01% |
| Checks failed | none |

With the hosted runner's fonts (Liberation Sans) the same file is laid out well: largest bare patch 1.61%, type
scale 1.493. The result depends on which of several near-equal candidates the search meets first.

## Where the cause is

`assets/poster.html`, `measure()`. For a panel without a picture, used height is the bottom edge of the body's
last direct child (`contentBottom`). The first panel's body is a lead line, a `.split` holding the two bar charts,
and a note. `.split` has `flex: 1 1 0` and stretches its halves, so it takes all the free height of the panel
and pushes the note to the bottom: the last child always ends at the bottom, and the panel measures as full
however tall the row is. The same holds for any body with a stretched child and no picture (`.split`, `.fig-row`
without images, `.flow`). The row search minimises that measure, so it has no reason to take height from this row,
and the type cannot grow because the other rows are short of room.

A second measure in the same function, the search for bare rectangles (`panelHoles`), does see the band. It is
used for advice and for comparing named layouts (`blankInPanelsPct`: 24.6 for the chosen one), not in the row
search, and not in the headline number.

## What was done

`measure()` now counts, for a panel without a picture, the height a stretched block (`.split`, `.fig-row`) leaves
bare under its tallest part. With the old rows kept, the first panel of the replica now reads 26.3% of the page
unused (0.01% before), and the page's empty share carries it (29.7%, where it read 6.2%). A first layout of the replica:

| Font set | Rows before | Rows after | Type scale | Largest bare rectangle |
|---|---|---|---|---|
| Development container (Inter) and reference fonts | `1.000 0.460 0.500 0.120` | `0.636 1.000 0.982 0.276` | 1 → 1.406 | 24.73% → 1.81% of the page |
| Hosted runner's fonts (Liberation Sans) | `0.607 1.000 0.864 0.270` | `0.618 1.000 0.883 0.268` | 1.493 → 1.477 | 1.61% → 1.61% |

The whitespace advice's first number is now never smaller than the bare patches it names (it then reads "at
least N%"). Tests: `evals/first-layout-tests.mjs`, two of them, which fail on the code before.

How far the change reaches was counted before it was made. In the benchmark's 54 fixtures no panel has a
stretched block without a picture, so none of the 638 scenarios can change through it. Of the 36 real-paper
posters one panel has: the page this finding came from. With this change alone, 35 of 36 first layouts are the
same as before, tracks and type scale.

## What a fix would have to do (as written before the fix)

- Measure used height inside stretched children (the bottom of what the halves hold), or count the bare
  rectangles in the row search's cost.
- Make the headline empty share include the listed bare patches, so the advice cannot print "aim for 12% or less"
  above a quarter of a page of nothing.
- Test: this replica must come out with no bare patch above a few percent on every font set; the 638 scenarios
  must keep their verdicts; the 36 real-paper posters must be compared before and after.
