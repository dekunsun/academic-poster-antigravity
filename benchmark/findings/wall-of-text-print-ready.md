# About 3,600 words on A1 at 12.7 pt is PRINT_READY with quality 94

**Severity:** high for trust in the verdict (the plugin's top verdict and a score of 94/100 on a poster nobody can
read from a metre away).
**Found at** 72d4c86, **present at** ae2d931 (case AP-011-g was added after AP-011-d showed that only its figure made that poster fail).

## Scenario

`L2-render-AP-011-g-A1-portrait-best`: `must-fail-passed`. The same poster with the default layout, with
`--preset columns-2`, and on A0-landscape is refused for overflow (3 of the case's 4 rendered scenarios pass).

## Reproduce

```bash
cp -r benchmark/fixtures/AP-011-g /tmp/ap-011-g && cd /tmp/ap-011-g
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best
node "$SKILL_DIR/scripts/health.mjs" poster.html
# or: node benchmark/run.mjs --only L2-render-AP-011-g
```

## What the plugin reported

```
PRINT_READY · quality 94/100 · required checks 19/19 ran (coverage 100%)
✓ overflow: no text is clipped, overflows or overlaps
! density: 3579 words on 0.5 m² = 7164 per m² (aim for 400 to 600)
! type: body 12.7 pt (aim for 17 pt or more on this board); smallest 10.1 pt (note size 10.1 pt)
! figures: 0 figures from the work (two or more reads as a research poster)
→ every hard gate passed, every check ran and every claim is settled
```

`--preset best` tried eight layouts; seven did not fit; `columns-3` fitted at type scale 0.706 and was chosen.

## What is actually wrong

Six panels of solid paragraphs, three columns, no figure. Body text prints at 12.7 pt and notes at 10.1 pt on an A1
board, where the plugin's own floor is 17 pt; the density is twelve times the top of the advised range. All three
are reported, as advice. The verdict is the one the skill tells the agent to call "print-ready", and the quality
score drops by six points. The preview is in the run's `artifacts/` folder
(`L2-render-AP-011-g-A1-portrait-best.png`).

The sibling case AP-011-d (the same text with one figure) is refused, but for an accidental reason: with
`--preset best` its only failed gate in `render.mjs` is `figure-size`, because the figure is squeezed to a sliver.
Take the figure out and the poster passes.

## Measurement

Independent (`lib/page-checks.mjs`): median body size 12.7 pt, smallest text 10.1 pt; no clipped, overlapping or
spilling text; the PDF holds all of the words. So the plugin's numbers are right; the verdict is the problem.

Across the whole run every one of the 262 rendered scenarios that the plugin called PRINT_READY scored between 94
and 100 (see `quality-score-is-flat.md`).

## Where the cause is

`references/checks.md` and `scripts/health.mjs`: `type` and `density` are advice, each worth half its small weight
when raised (type 6, density 4 of 100), and advice never blocks PRINT_READY. `assets/poster.html`, `autoLayout`:
type may shrink to 0.7 of the board's normal size to make content fit. A floor that is a gate (for example: body
text under about 0.8 of the board's floor fails `type`), or a verdict between DRAFT and PRINT_READY for posters that
pass every gate with heavy advice, would stop this.
