# The type grows while a figure is squeezed to a strip, and the page is print-ready

**Severity:** high for the look of a first automatic layout: the page's method figure is drawn at 3.5% of the page
height while body type is set 30% larger than normal. `references/layout.md` says type grows only while figures
keep their room. The plugin gives a `figure-size` advice; no check fails.
**Found** on a poster built from a real paper in the design-quality study
(`docs/research/design-quality-evaluation.md`, section 6.4), at `7b2e58a`. **Still present at** `61a6cad`.
**Not fixed.** It is a change to the layout search and waits for the author.

## Reproduce

`replicas/figure-traded-for-type/` is a replica of that poster's structure with invented content (filler words,
other digits, drawn placeholders of the same pixel size), without saved tracks or type scale.

```bash
cp -r benchmark/findings/replicas/figure-traded-for-type /tmp/figure-traded && cd /tmp/figure-traded
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best --draft --json > render.json
node -e 'const r=require("./render.json"); console.log(r.facts.layout.scale, JSON.stringify(r.facts.figures), JSON.stringify(r.layout.tried.slice(0,2)))'
```

## What the plugin reported (development container, Inter; the same with the reference font set)

| | Chosen ("current") | Runner-up ("results-first") |
|---|---:|---:|
| Score (lower is better) | 10.6 | 11.2 |
| Type scale | 1.305 | 1.023 |
| Smallest figure, share of the page height | 3.47% | 11.77% |
| Figure share of the page | 9.69% | 12.3% |
| Empty share | 3.36% | 11.6% |

The squeezed figure is a wide strip alone in a full-width panel; it is drawn at 13.9% of the page width because
its row is so short. With the hosted runner's fonts (Liberation Sans) the same file comes out with that figure at
23.63% of the page height and type scale 1.055.

## Where the cause is

`assets/poster.html`, `autoLayout()`, the step that grows the type. A larger scale is accepted when nothing
overflows, the empty share has not grown by more than 25 points, no figure "collapses" (under 3% of the page
height), and either the total figure area stays within 8%
of what it was or every "main" figure is at least 26% of the page height. Two things let this page through:

- "Main" figures are those over 9.5% of the page height. A figure that is being squeezed drops under 9.5% and out
  of the rule that should protect it; the one figure left is 30% tall, so "every main figure is tall enough" holds.
- The other test is on the total area. The tall figure gains what the strip loses.

No rule looks at each figure by itself. Afterwards the comparison of named layouts weighs the empty share (3.36
against 11.6) more than a figure at 3.47% of the page height, and prefers the page by 0.6 points.

## What a fix would have to do

- Grow type only while each figure keeps its own height (within a few percent), and never below the height the
  checks call small (8% of the page height) unless the panel is marked `data-figures="small"`.
- In the comparison of layouts, a figure under that height should cost more than a few points of empty share.
- Test: this replica must keep its strip figure at 8% of the page height or more on every font set; the 638
  scenarios must keep their verdicts; the 36 real-paper posters must be compared before and after (in the study the
  smallest figure fell on 8 of 36 pages when they were laid out afresh).
