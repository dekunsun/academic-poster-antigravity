# The quality score does not separate good posters from bad ones

**Severity:** medium (the score is reported to the person as a measure of quality; it carries almost no
information).
**Measured at** ae2d931.

## Scenarios

All 262 rendered scenarios in which `health.mjs` said PRINT_READY.

## Reproduce

```bash
node benchmark/run.mjs --level L2 --only L2-render      # about 25 minutes
node -e '
const L = require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map(JSON.parse);
const q = {}; for (const r of L) if (r.metrics?.plugin?.verdict === "PRINT_READY") q[r.metrics.plugin.quality_score] = (q[r.metrics.plugin.quality_score] || 0) + 1;
console.log(q);' benchmark/results/<run_id>/results.jsonl
```

## What the plugin reported

| Quality score | Scenarios |
|---|---|
| 94 | 8 |
| 95 | 44 |
| 96 | 146 |
| 97 | 33 |
| 98 | 30 |
| 100 | 1 |

## What is actually wrong

The 262 posters range from clean ones to these, all inside the same six points:

| Poster | Score | What the page looks like |
|---|---|---|
| AP-011-g, `best` | 94 | about 3,600 words on A1 at 12.7 pt, no figure (`wall-of-text-print-ready.md`) |
| AP-004-e, `columns-2` | 94 | a panel set one or two words a line beside a thumbnail figure, a third of the page empty (`cramped-column-print-ready.md`) |
| AP-011-f, `best` | 96 | one panel is an empty titled box (`empty-panel-print-ready.md`) |
| AP-002-c, `best` | 97 | an abstract-only poster; the benchmark measures a blank rectangle of 35% of the page inside one panel |
| AP-001-a, `best` | 96 | an ordinary eight-panel poster with nothing wrong that the benchmark can measure |

The whitespace advice does not separate them either: of the 254 print-ready scenarios whose case expects a
print-ready poster, it was raised in 252.

## Measurement

Independent measurements spread widely where the score does not. Over the 254 print-ready scenarios whose case
expects a print-ready poster (`summary.md`, "Layout quality"): the largest blank rectangle inside one panel runs from
1.2% to 38.1% of the page (median 5.6%), body type from 18 pt to 42.7 pt, the smallest figure from 5.8% to 49.3% of
the page height, and the smallest figure lettering from 3.1 pt to 55.8 pt at print size.

## Where the cause is

`scripts/health.mjs`: the score is a weighted share of checks, PASS 1 and ADVICE 0.5. The weights sum to 104.
Evidence, qualifiers, overflow, images, provenance, print size, fonts, active content and placeholders (64 points)
are gates: on a print-ready poster they are all PASS by definition. The other ten checks (40 points) lose at most
half their weight when raised, so a print-ready poster cannot score below 81 whatever it looks like, and in practice
contrast (10) passes on the template's colours and whitespace (4) is nearly always raised. A score built only from
the advice measures, on their real ranges (blank area, type against the board's floor, density, figure size, cramped
text), would spread.
