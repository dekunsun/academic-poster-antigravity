# Rating page (experiment)

An experiment. It is not part of the plugin, is not installed with it and is not loaded by the skill.

**Why.** No person has rated the posters this project builds (`docs/benchmark/BLOCKERS.md`), and the plugin's
quality score cannot stand in for one: over 262 print-ready benchmark scenarios it stays between 94 and 100
while the pages range from clean to a wall of text (`benchmark/findings/quality-score-is-flat.md`). This tool
collects the missing measurement: a person's scores, in a form that can be joined to the script metrics.

**What it does.** `make-rating-page.mjs` takes a folder of poster previews and writes one offline page,
`rate.html`. On it a person scores each poster from 1 to 5 on four questions and may add a note:

| Key | Question |
|---|---|
| `distance_readability` | Shown small, as from a few metres: can you tell what the poster claims? |
| `figure_legibility` | At full size: can you read the figures' axes, labels and legends? (`n/a` when there is no figure) |
| `use_of_space` | Is the page balanced: no bare patches, no cramped columns, no wall of text? |
| `overall` | Would you be content to stand beside this poster? |

- The order is shuffled in the browser for each rater.
- The file name and the script metrics appear only after the scores are saved, and saved scores are locked,
  so a rater cannot be anchored by the verdict or the score.
- Progress is kept in the browser's local storage, so a reload does not lose it. **Start over** clears it.
- **Export ratings** downloads a JSONL file made in the page. The page sends nothing: its content security
  policy allows images and its own inline script and style, and nothing else.
- Previews are referenced by a path relative to the page and are not copied into it. Keep the page and the
  previews where they are, or move them together.

## Run it

Node.js 18 or later; no packages.

```bash
# from the repository root: the benchmark's sample previews, with the metrics of that run
node experiments/rating-page/make-rating-page.mjs benchmark/results/20261224-ae2d931/artifacts \
  --results benchmark/results/20261224-ae2d931/results.jsonl --out rate.html
# then open rate.html in a browser
```

Options: `--out <file>` (default `./rate.html`), `--title <text>`, and `--results <results.jsonl>`: a benchmark
result line whose `artifact_paths` names a preview supplies that preview's metrics (its `metrics.plugin`
object). For previews from elsewhere, put a `<name>.json` beside `<name>.png`; its top-level numbers, strings
and lists are shown. A preview with no metrics can still be rated.

`rate.html` is a generated file: do not commit it. Do not put previews of unpublished or third-party posters
in a public repository to rate them; the page works from any local folder.

## Output

One JSON object per line, one line per rated poster, in the order rated:

| Field | Type | Meaning |
|---|---|---|
| `schema` | string | `poster-rating/1` |
| `page_id` | string | First 12 hex digits of the SHA-256 of the sorted preview file names: the same set gives the same id |
| `rater` | string or null | What the rater typed; not checked |
| `poster` | string | Preview file name |
| `image` | string | The preview's path relative to the page |
| `position`, `of` | integer | Where in this rater's random order the poster came, and how many posters the page holds |
| `scores` | object | `distance_readability`, `figure_legibility`, `use_of_space`, `overall`: integers 1–5; `figure_legibility` is `null` for n/a |
| `note` | string | Free text, may be empty |
| `seconds` | integer | Time from the poster being shown to the scores being saved |
| `rated_at` | string | ISO 8601 time, UTC |
| `metrics_hidden_until_scored` | boolean | Always `true` in this version; recorded so a later version that changes the rule is distinguishable |
| `metrics` | object or null | The script metrics that were shown after scoring, as supplied to the generator |

## Proof that it runs

`smoke-test.mjs` builds the page on the 18 sample previews, opens it in headless Chromium through Playwright,
checks that the metrics are hidden and the save button disabled before scoring, rates two posters, exports,
reloads, and checks the JSONL and that every request was `file:` or `blob:`.

```bash
NODE_PATH=<where Playwright is installed>/node_modules node experiments/rating-page/smoke-test.mjs <output folder>
```

Run on 2026-12-24 (Chromium 158, Playwright 1.63, Node 22): passed; 18 posters, 18 with metrics, 2 ratings
exported, 6 requests, all local. The scores the test types are test input, not ratings of any poster.

## Limits

- A 900-pixel preview is a stand-in for a printed board. "Readable at a distance" on a screen is a proxy; a
  rating of printed posters would be better and is not what this collects.
- Figure lettering cannot be judged from a small preview: export previews wide enough to zoom, or expect
  `figure_legibility` to be noisy.
- One rater is an opinion. Agreement between at least two raters should be reported before any threshold is
  tuned on the scores.
- The rater can see the file name in the browser's developer tools; the page hides it, it does not protect it.
- Tried only in Chromium. Local storage and Blob downloads from a `file:` page can behave differently elsewhere.
