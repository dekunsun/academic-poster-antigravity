# The repair evaluation

It stands beside the main benchmark and changes nothing in it. The 638 scenarios and what they expect are as they
were: four of them (`L2-edit-text-AP-001-a`, `-AP-004-b`, `-AP-006-a`, `-AP-011-a`) add two words to a fitted
poster, render with `--layout keep`, and still fail, because `--layout keep` refuses a page that no longer fits.
This evaluation asks about the option that was added for that case, `render.mjs --layout keep --repair`:

1. A person adds words to a fitted poster. How often does the kept layout still hold? (the original pass rate)
2. How often does it hold after `--repair`? (the pass rate after repair)
3. Does a repair ever do more than it says it will?

The two rates are reported apart. A repair that is refused is not counted as a failure of the run: refusing
outside the limits is what the option promises. A row fails only when the plugin broke its word.

## What it does

For each of the 32 clean cases (those expected to be print-ready), the poster is laid out with `--preset best`
and must be `PRINT_READY`. Then, block by block (every paragraph and list item inside a panel, 502 in all), words
are appended in two sizes, the way the main benchmark's edit scenario appends them:

- two words: `" Checked twice."`
- a sentence: `" This was checked a second time on the same samples and the result held."`

With the benchmark's own page measure (`lib/page-checks.mjs`) each edit is sorted into "still fits" and
"spills". From each case and size, the spilling edits are taken (all of them when there are at most
`--per-case`, else that many spread over the page), plus the edit the main benchmark makes (two words at the end
of the first list item) and one edit that still fits. Each then goes through the plugin:

1. `render.mjs --layout keep`, then `health.mjs`: the original outcome;
2. the edited file again, `render.mjs --layout keep --repair`, then `health.mjs`: the outcome after repair;
3. `render.mjs --layout keep --repair` once more: it must change no byte.

What a repair did is measured here and not taken from its report: the page before and after is opened in the
benchmark's own browser, and the exported PDF goes through the benchmark's full inspection.

| Stated limit | How it is checked |
|---|---|
| A panel at most 2 lines over | lines over, from the benchmark's measure of the edited page |
| A row boundary moves at most 2% of the page height | largest change of any panel's top or height, before against after |
| A figure loses at most 8% of its height | each picture's drawn height, before against after |
| Type untouched | type scale, body size and smallest size, before against after |
| Columns, widths and order untouched | column tracks, every panel's left edge and width, the order of the panel titles |
| No image cropped or distorted | the benchmark's figure checks on the repaired page |
| No new layout problem | the benchmark's page measure: nothing clipped, off the page, out of its panel or overlapping |
| The page and its PDF verify | `health.mjs` says `PRINT_READY`; the PDF is one page of the board's size, every block is printed where the page shows it, no text is missing |
| A second run changes nothing | the file's SHA-256 before and after a second `--repair` |
| It can be taken back | `poster.before-repair.html` exists and is byte for byte the file from before |
| Refused means untouched | the poster file is byte for byte the edited file, and no before-repair copy appears |
| `--layout keep` alone is as strict as before | it carries no repair in its report and leaves a refused page untouched |
| A page that fits is left alone | with and without `--repair` the same file is written |

## Run it

```bash
node benchmark/repair/run.mjs --workers 3 --per-case 3            # all 32 cases, about 40 minutes on 4 CPUs
node benchmark/repair/run.mjs --only AP-004-b                      # one case
node benchmark/repair/run.mjs --partition 2/4 --out part-2         # every fourth case, for running in parts
node benchmark/repair/summarize.mjs merged part-1 part-2 part-3 part-4   # put the parts of one run together
```

It needs what the main benchmark needs (Node, Playwright with Chromium, Poppler) and exits with 1 when any row
fails or cannot be run. The hosted workflow runs it in four parts on each of its two font sets (job
`repair-eval`).

## Results at `61a6cad`

| Run | Spilling edits put through the plugin | Print-ready with the layout kept | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---:|---:|---:|---:|---:|---:|
| Hosted runner, its own fonts, Chromium 153, sandbox on | 119 | 2 (2%) | 95 (80%) | 93 | 24 | 0 |
| Hosted runner, reference fonts, Chromium 153, sandbox on | 120 | 1 (1%) | 84 (70%) | 83 | 36 | 0 |
| Development container, default fonts, Chromium 158, sandbox off | 118 | 1 (1%) | 82 (69%) | 81 | 36 | 0 |
| Development container, runner-like fonts, Chromium 158, sandbox off | 119 | 2 (2%) | 95 (80%) | 93 | 24 | 0 |

By the size of the edit:

| Run | Two words: kept | Two words: after repair | A sentence: kept | A sentence: after repair |
|---|---:|---:|---:|---:|
| Hosted runner, its own fonts | 0 of 45 | 41 of 45 (91%) | 2 of 74 | 54 of 74 (73%) |
| Hosted runner, reference fonts | 0 of 42 | 36 of 42 (86%) | 1 of 78 | 48 of 78 (62%) |
| Development container, default fonts | 0 of 40 | 34 of 40 (85%) | 1 of 78 | 48 of 78 (62%) |
| Development container, runner-like fonts | 0 of 45 | 41 of 45 (91%) | 2 of 74 | 54 of 74 (73%) |

How to read them:

- **The rates are over a sample of the spilling edits**, at most three of each size per case. Of the 502 blocks,
  two added words make the page spill in 44 to 52 (9 to 10%) and an added sentence in 257 to 265 (51 to 53%),
  depending on the fonts. The 59 or so edits per run that do not spill are not in the rates.
- **A few spilling edits pass without any repair** (1 or 2 per run): the benchmark's measure calls 4 px or more
  a spill, and the plugin's own tolerance let the page through. They count under "print-ready with the layout kept".
- **Measured on the repaired pages** (350 over the four runs; the two runs on the runner's fonts repair the same
  93): the largest boundary move is 1.96 to 2.00% of the page height, the largest loss of a figure's height 6.54
  to 7.45%, the most lines over before a repair 1.40 to 1.62. No row broke a limit, wrote a page that does not
  verify, changed a page it had refused, or changed a file on a second run.
- **Why repairs were refused**: nearly always (21 of 24, 32 of 36) because the row needed more than 2% of the page
  height. That limit binds first on landscape and small boards, where one line of body type is a larger share of
  the page height; 22 of the 32 on the default fonts are on A0 or A1 landscape. From the refusal messages, 24 of
  those 32 rows needed 2.5% or less. The limit was not changed.
- **The four edits of the main benchmark** are repaired in all four runs (boundary moved 0.87 to 1.37% of the page
  height, the neighbouring figure 2.6 to 6.5% shorter). In the main benchmark those four scenarios are unchanged
  and still fail.
- An earlier build of the repair held the 8% limit on a rounded share of the page height, and this evaluation
  measured 8.02% on one page (run at `9a6302b`, hosted, runner's fonts). The plugin now holds it on each picture's
  own drawn height, to the unkind side of a pixel (`20649a0`).

Each folder under `results/` has `results.jsonl` (one line per edit, schema 1.0 with `scenario.kind: "repair"`),
`summary.md`, `summary.json` and `run.json`. The hosted folders are the four uploaded parts of one run put
together with `summarize.mjs`; their rows carry the pull request's merge commit, not the branch head.

## Results at `db0eff1`

The same evaluation on the branch stacked on the 1.1 work (`feature/v1.1-layout-safety`), after two fixes to the
first automatic layout. The repair itself was not changed; this is a check that it behaves as before.

| Run | Spilling edits put through the plugin | Print-ready with the layout kept | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---:|---:|---:|---:|---:|---:|
| Hosted runner, its own fonts, Chromium 153, sandbox on | 116 | 2 (2%) | 93 (80%) | 91 | 23 | 0 |
| Hosted runner, reference fonts, Chromium 153, sandbox on | 120 | 1 (1%) | 84 (70%) | 83 | 36 | 0 |
| Development container, default fonts, Chromium 158, sandbox off | 118 | 1 (1%) | 82 (69%) | 81 | 36 | 0 |

On the reference fonts and in the development container every edit is the same edit with the same outcome as at
`61a6cad`. On the runner's fonts one fitted poster (`AP-007-b`, A0 landscape) is now laid out differently, so
other paragraphs of it spill and the sample has 116 edits where it had 119; each of the 172 rows that are in both
runs has the same outcome. Largest boundary move 1.96 to 2.00% of the page height, largest loss of a figure's height 6.54 to 7.45%.
Folders: `results/hosted-db0eff1-*`, `results/local-db0eff1-default-fonts`.

## Results at `3ebb5e2`

The same evaluation after the widths inside panels were fitted (`feature/v1.1-layout-fill`). The repair itself
was not changed. The fitted posters it starts from are laid out a little differently (rows or columns moved on
about one page in six), so the sample of spilling edits is not the same edit for edit.

| Run | Spilling edits put through the plugin | Print-ready with the layout kept | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---:|---:|---:|---:|---:|---:|
| Hosted runner, its own fonts, Chromium 153, sandbox on | 114 | 0 (0%) | 92 (81%) | 92 | 22 | 0 |
| Hosted runner, reference fonts, Chromium 153, sandbox on | 120 | 1 (1%) | 85 (71%) | 84 | 35 | 0 |
| Development container, default fonts, Chromium 158, sandbox off | 118 | 1 (1%) | 83 (70%) | 82 | 35 | 0 |

Of the edits that are in the sample before and after, one of 169 on the runner's fonts, three of 175 on the
reference fonts and three of 173 in the development container end differently, each on a page that is laid out
differently. Largest boundary move 1.83 to 1.96% of the page height, largest loss of a figure's height 6.54 to
7.47%. Folders: `results/hosted-3ebb5e2-*`,
`results/local-3ebb5e2-default-fonts`.

## Results at `a585e6c`

The same evaluation after rows cut by the height each panel needs (`feature/v1.1-layout-groups`). The repair
itself was not changed. Where `--preset best` now takes a grouping by need, the fitted poster the edits are made
on stands on other rows, so the sample of spilling edits is not the same edit for edit.

| Run | Spilling edits put through the plugin | Print-ready with the layout kept | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---:|---:|---:|---:|---:|---:|
| Hosted runner, its own fonts, Chromium 153, sandbox on | 113 | 0 (0%) | 83 (73%) | 83 | 30 | 0 |
| Hosted runner, reference fonts, Chromium 153, sandbox on | 122 | 1 (1%) | 84 (69%) | 83 | 38 | 0 |
| Development container, default fonts, Chromium 158, sandbox off | 120 | 1 (1%) | 82 (68%) | 81 | 38 | 0 |

On the runner's fonts fewer edits are mended than at `3ebb5e2` (92 of 114 there). Of the 160 edits that are in
the sample before and after, five end differently, three of them on one fixture (AP-011-b): its page now stands
on rows by need, an added sentence there needs more than the 2% of the page height a repair may move, and the
repair refuses, as it is meant to. On the reference fonts two of 160 end differently and in the development
container two of 159. Largest boundary move 1.88 to 1.96% of the page height, largest loss of a figure's height
6.54 to 7.47%. Folders: `results/hosted-a585e6c-*`, `results/local-a585e6c-default-fonts`.

## Limits

- The inputs are the benchmark's synthetic fixtures, from one generator. Real posters have other panels and
  other figures.
- The edit is always words appended to one block. Deleting text, pasting a paragraph, editing a table or a
  heading, and several edits in a row are not covered.
- "Print-ready" here is the plugin's verdict checked by the benchmark's geometry and PDF measures. Nobody looked
  at the repaired pages: whether a figure 7% lower still looks right is not judged.
- The editor's Repair button calls the same function; it is covered by one test in `evals/repair-tests.mjs`,
  not by this evaluation.
- Two machines, both Linux with Chromium, three font sets.
