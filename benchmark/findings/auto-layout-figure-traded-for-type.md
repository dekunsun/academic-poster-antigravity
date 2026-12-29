# The type grows while a figure is squeezed to a strip, and the page is print-ready

**Severity:** high for the look of a first automatic layout: the page's method figure is drawn at 3.5% of the page
height while body type is set 30% larger than normal. `references/layout.md` says type grows only while figures
keep their room. The plugin gives a `figure-size` advice; no check fails.
**Found** on a poster built from a real paper in the design-quality study
(`docs/research/design-quality-evaluation.md`, section 6.4), at `7b2e58a`. **Still present at** `61a6cad`.
**Fixed in** `db0eff1` (on the branch stacked on the 1.1 work; earlier attempts in `3009e07`, `c97775d`,
`98ddd88` and `0618d20`), after the author asked for it. What follows is the finding as it was written; what was
done is at the end.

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

## What was done

The search for the type size is as it was, and so is the comparison of named layouts: every layout is judged
as it comes out of its search. What is new comes after the choice. The page of the layout that was chosen is
looked at once, and if a figure on it is squeezed the type goes back, a step of 4% at a time, until none is (at
the starting size, if need be, the page is put back as the type found it). Squeezed means one thing: the figure
ends under the height the checks call small (8% of the page height) having given, in proportion, more of its
height than the type has gained. A layout asked for by name, and the default layout, get the same step. A first
layout of the replica:

| Font set | Type scale | Smallest figure, share of the page height |
|---|---|---|
| Development container (Inter) and reference fonts | 1.305 → 1.203 | 3.47% → 12.46% |
| Hosted runner's fonts (Liberation Sans) | 1.055 → 1.055 | 23.63% → 23.63% |

Test: `evals/first-layout-tests.mjs`, which fails on the code before.

The rule was chosen by measurement, and three measurements overturned what had looked right. Each variant was
laid out on the 36 real-paper posters and compared with the same pages as their builders had left them
(`docs/research/design-quality-evaluation.md`, section 6.10); three of them were also run through the main
benchmark on the hosted runner.

| Rule tried | First layouts unchanged (of 36) | Type smaller by over 3% | Pages with a figure under 8% of the page height | Outcome |
|---|---:|---:|---:|---|
| (before) total figure area only | 36 | | 4 | the fault |
| Inside the search: every figure keeps 92% of its own height | 9 | 19 | 1 | rejected: a search at another type size often swaps the sizes of two figures, which this rule takes for a loss |
| Inside the search: no figure may end under the 8% line that was above it, or get smaller below it | 29 | 4 | 1 | rejected: one figure at 8.3% stopped the type on a page that then stood 26% empty |
| Inside the search: a figure under the line may have given a fifth | 31 | 3 | 3 | rejected: allowed a figure to lose 17% for a type gain of 2% |
| Inside the search: a figure under the line may have given no more than the type gained; none halved (`98ddd88`) | 30 | 3 | 1 | rejected after the hosted benchmark (first note below) |
| The same, looked at once on the final page of every layout, with a retreat (`0618d20`) | 31 | 2 | 1 | rejected after the hosted benchmark (second note below) |
| The same, with "none gives more than a third" | 28 | 5 | 1 | rejected: more pages changed, and one finished page was no longer kept as it stood |
| Looked at once, on the layout that was chosen; squeezed means under the line only (`db0eff1`) | 32 | 2 | 1 | kept |

**First note: the guard inside the search (`98ddd88`).** Every one of the 638 scenarios kept its verdict, and 346
of 354 rendered scenarios were laid out exactly as before. The other 8 on each of the two font sets, all landscape
boards, were mostly laid out worse: on 11 of those 16 rows both the body type and the smallest figure became
smaller (for example body type 24.5 pt to 19.9 pt and the smallest figure 19.7% to 8.8% of the page height on
one). The cause: what the search finds does not rise or fall evenly with the type size, so one trial that failed
the guard stopped the type short of a larger size at which no figure was squeezed.

**Second note: the check on every layout compared (`0618d20`).** 3 of 354 rendered scenarios changed on the
runner's fonts and 7 on the reference fonts; most were squeezed figures given their room back. Two rows were not.
On one, a named layout whose type had been stepped back kept more figure area, which is what the comparison
rewards, and won it with smaller type (18 pt where the page had 24.1 pt) and a small figure. On the other, two
figures had swapped sizes between searches, and the clause on a figure at half its height took that for a
squeeze. So the comparison was left as it had always been, the check moved after it, and the clause dropped.

The rows of both runs, and a picture of one case from each, are in `docs/audit/layout-safety/`.

**With the build that was kept (`db0eff1`)**, on the hosted runner: every one of the 638 scenarios keeps its
verdict on both font sets, and 353 of 354 rendered scenarios are laid out exactly as before on the runner's fonts,
349 of 354 on the reference fonts. Each of the six that changed had a figure under 8% of the page height before
(from 0% to 7.7%); five of them now have none under it (8.1% to 9.2%), and the sixth is a fixture with a planted
wall of text at the smallest type, where a figure that had vanished is back at 4.2%. Body type on those pages is
8% to 19% smaller. Results: `benchmark/results/hosted-db0eff1-*`. The two runs in the development container agree
(`benchmark/results/local-db0eff1-*`): no verdict changed, and 4 of 354 rendered scenarios on its default fonts
and 1 of 354 on runner-like fonts are laid out differently, all of them among the six above.

## What a fix would have to do (as written before the fix)

- Grow type only while each figure keeps its own height (within a few percent), and never below the height the
  checks call small (8% of the page height) unless the panel is marked `data-figures="small"`.
- In the comparison of layouts, a figure under that height should cost more than a few points of empty share.
- Test: this replica must keep its strip figure at 8% of the page height or more on every font set; the 638
  scenarios must keep their verdicts; the 36 real-paper posters must be compared before and after (in the study the
  smallest figure fell on 8 of 36 pages when they were laid out afresh).
