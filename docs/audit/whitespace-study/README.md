# White space in print-ready posters: what the flagged pages look like

Date: 2026-12-24. Branch `feature/v1.1-evidence-layout`.

This is a diagnosis. Nothing in the plugin, the benchmark, its thresholds or its result files was changed for it,
and it does not propose to make blank area a failure. It answers one question: when the benchmark says a
print-ready poster has a bare rectangle of 4% of the page or more inside one panel, what is on the page?

## In short

- On the hosted runner 210 of 271 print-ready renders are flagged (largest 34.57% of the page). In the
  development-container run `20261224T011914Z-48ec5a0` it is 204 of 271 (largest 38.13%). Seven scenarios are
  flagged only on the hosted runner and one only in the other run.
- 20 flagged scenarios were drawn across the strata with a fixed seed, and each picture was looked at beside its
  measurements. Primary cause of the bare area: too little content for the board 6, a figure sized wrongly 6,
  layout waste 5, a defect in the layout algorithm 2, reasonable white space 1.
- In 16 of the 20 the benchmark's number matches what the picture shows; in 3 it understates (the page has
  several bare rectangles, or bare space to the right of short lines); in 1 it overstates (the margins beside a
  large centred chart).
- Five patterns explain most of what was seen. They are described under "Findings for the layout algorithm".
  None was implemented or tested by changing code.

## Method

**Population.** Rows of a benchmark run with `scenario.kind == "render"`, `expected.verdict == "print_ready"`
and `metrics.plugin.verdict == "PRINT_READY"`. A row is flagged when
`metrics.measured.largest_blank_in_a_panel_pct_of_page >= 4`. That number is the benchmark's own: on a
screenshot of the page it takes, inside each panel's content box, the largest rectangle of 4-pixel cells that are
nearly one colour, leaving out the drawn area of loaded figures (`benchmark/lib/pixels.mjs`,
`benchmark/lib/inspect.mjs`).

**Pictures and measurements.** Both come from one hosted continuous-integration run of the benchmark (ten
partitions, run id `replay`, started 2026-12-24 03:20 UTC; Linux on a hosted runner, Chromium 153.0.8010.12 with
its sandbox on, Playwright 1.63.0; body font Liberation Sans, with WenQuanYi Zen Hei for Chinese). The previews are
1000 pixels wide. The rows record commit `6f01ab9`, which is the checkout the runner made for the pull request and
is not an object in the local repository: it is the merge commit GitHub makes for a pull request, here of branch
head `0c01f53`. The rows of that run are kept as uploaded in
`benchmark/results/hosted-0c01f53-runner-fonts-original/results.jsonl`; the fields used here are also copied into
`sample.json`: all 271 rows under `population_hosted_run`, the 20 under `samples`.

**Second count.** The same rule applied to `benchmark/results/20261224T011914Z-48ec5a0/results.jsonl`
(development container, an earlier commit of the plugin, body font Inter). It is given beside the hosted count in
every table. The two runs differ in fonts, browser version and plugin commit at once, so a difference between
them cannot be put down to one of these.

**Strata.** Size of the rectangle (4 to under 8, 8 to under 15, 15 to under 25, 25% of the page and over); board
shape; case category (AP-001 to AP-012); and the layout as applied. "Layout as applied" is the named layout when
one was asked for or chosen by the automatic choice (`--preset best`), and otherwise the page's own grid with the
option that was used:

- `page grid (auto)`: the default run; the search sets row heights, column widths and type.
- `page grid (best kept it)`: the automatic choice tried the named layouts and kept the page's own grid.
- `page grid (rows)` and `page grid (grid-4)`: `--layout rows`; the columns stay as they are and only row heights
  and type are set. For `grid-4` the benchmark first puts the panels in rows of four.
- `page grid (keep)`: `--layout keep`; nothing is changed.

**Sample.** Twenty scenarios, drawn by a rule with a fixed seed so that the draw can be repeated:

1. Sort the flagged rows by `scenario_id` and shuffle them with Python's `random.Random(20261224).shuffle`.
2. Quotas by size band: 11, 5, 2, 2 (from the smallest band to the largest). In proportion to the population the
   two largest bands would get one row between them; they are over-sampled on purpose so that the worst pages are
   looked at.
3. A row can be taken while its band has quota left, fewer than two rows of its case are taken, and no row with the
   same case, board, rectangle size and panel is already taken (several layouts give the same page).
4. Pass A: the two largest bands, in shuffled order, until their quotas are full. Pass B: for each case category
   with no row yet, the first row of that category in shuffled order. Pass C: the same for each board shape, then
   for each layout as applied, in alphabetical order. Pass D: fill what is left of the quotas in shuffled order.

The draw covers all twelve case categories, the three board shapes and 11 of the 13 layouts; `side-by-side` (3
flagged) and `story` (6 flagged) were not reached before the quotas were full.

**Reading a picture.** For each sampled scenario the full preview was looked at, at its 1000-pixel width, together
with the row's measurements: the benchmark's rectangle and the panel it names; the plugin's own figures (page
waste, cramped share, figure share, the list of bare patches per panel, words per square metre, body size, type
scale, row and column tracks); the smallest figure's height and lettering size; and the other layouts the run has
for the same case on the same board. Two details were checked on enlarged crops. Three scenarios were rendered
again in the development container with the plugin and fixtures exported from `0c01f53` (pictures x1 to x3).

**Rules for the primary cause.** Exactly one per case, tried in this order:

1. **(a) reasonable white space**: a reader would not call the area a flaw.
2. **(b) too little content for the board**: the page as a whole is under-filled. Body type is at the largest
   scale the search reaches, no figure or table on the page is small enough for enlarging it to take up the bare
   area, and the other layouts the run has for this case and board do not fill the page either.
3. **(d) figure sized wrongly**: the flagged rectangle lies beside, above or below a figure that is drawn at less
   than half the width or height of the box it sits in.
4. **(e) defect in the layout algorithm or in the measurement**: the search was free to set the tracks and the
   tracks contradict the content (the tallest row holds the least; the main figure sits at the height floor beside
   free space), or the number is an artefact of how it is measured.
5. **(c) layout waste**: the bare area follows from the arrangement (a short list beside a tall figure, equal
   cells for unequal content, a named layout that does not suit the content) while other content on the page is
   small or cramped.

A secondary cause is given where a second one is visible. Severity is 1 (a reader would hardly notice), 2
(noticeable) or 3 (the page looks unfinished, or a main element is too small to do its job). Confidence is the
rater's own.

## Limits

- **One rater, and not a person.** Every label was given by the coding agent that wrote this study, an automated
  reader looking at the preview pictures. There was no second rater and no human check. The causes are judgements;
  (c) against (e), and (b) against (c), are close calls in several cases, and the confidence column says where.
- **The rater had read the layout code.** Statements about why the search behaves as it does come from reading
  `assets/poster.html` at `0c01f53` and from patterns in the numbers. None was tested by changing the code, so
  each is "consistent with", not shown.
- **Fonts of the hosted runner.** The pictures show Liberation Sans. In the development container the same pages
  use Inter, and for under-filled pages the bare area can sit in another panel (cases 02 and 03). A label that
  names a panel holds for the hosted pictures only.
- **Small previews.** At 1000 pixels a figure's lettering cannot be judged by eye; where lettering size is quoted
  it is the benchmark's measure, not a reading of a print.
- **Synthetic fixtures from one generator.** The 210 flagged scenarios come from 31 fixtures (of 32), each shown
  on several boards and layouts, so they are not 210 independent posters. The fixtures are short: three-item
  lists, two or three stat tiles, invented charts. "Too little content" partly reflects the fixtures and need not
  be common in real posters. Four fixtures (two abstract-only, two table-heavy) have no figure at all; they
  account for all 28 figure-less renders and for every flagged scenario of 15% and over.
- **Twenty cases.** The weighted shares below are rough: each sampled case in the smallest band stands for 13
  scenarios. Portrait boards are over-represented (11 of 20 against 84 of 210). Two layouts were not sampled.
- **Unflagged pages.** Only one unflagged page was looked at (picture x5). Whether "under 4%" means "looks fine"
  is not known from this study.
- **Which commit ran on the hosted runner** rests on the lead's statement, as said above.

## The flagged population

Size of the rectangle by board shape. Counts are flagged scenarios on the hosted runner unless the column says
otherwise.

| Blank rectangle, % of page | portrait | landscape | square | all, hosted run | all, run 48ec5a0 | sampled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 to under 8 | 45 | 85 | 14 | 144 | 148 | 11 |
| 8 to under 15 | 30 | 23 | 2 | 55 | 49 | 5 |
| 15 to under 25 | 5 | 2 | 0 | 7 | 1 | 2 |
| 25 and over | 4 | 0 | 0 | 4 | 6 | 2 |
| **all flagged** | 84 | 110 | 16 | 210 | 204 | 20 |
| all print-ready renders | 115 | 136 | 20 | 271 | 271 |  |

| Board shape | flagged / all, hosted run | flagged, run 48ec5a0 | sampled |
| --- | ---: | ---: | ---: |
| portrait | 84 / 115 | 81 | 11 |
| landscape | 110 / 136 | 107 | 7 |
| square | 16 / 20 | 16 | 2 |

| Board | flagged / all, hosted run |
| --- | ---: |
| 140x90cm | 19 / 23 |
| 36x48in | 12 / 22 |
| 42x42in | 16 / 20 |
| 48x36in | 23 / 30 |
| A0-landscape | 40 / 47 |
| A0-portrait | 30 / 38 |
| A1-landscape | 28 / 36 |
| A1-portrait | 42 / 55 |

| Case category | flagged / all, hosted run | flagged, run 48ec5a0 | sampled |
| --- | ---: | ---: | ---: |
| AP-001 Full paper | 38 / 52 | 36 | 2 |
| AP-002 Abstract only | 9 / 9 | 9 | 2 |
| AP-003 Research in progress | 13 / 13 | 13 | 1 |
| AP-004 Figure-heavy | 41 / 62 | 41 | 2 |
| AP-005 Table-heavy | 18 / 22 | 19 | 3 |
| AP-006 Long title and affiliations | 16 / 23 | 16 | 1 |
| AP-007 Bilingual CJK | 23 / 33 | 23 | 2 |
| AP-008 Missing scientific results | 3 / 3 | 3 | 1 |
| AP-009 Evidence preservation | 6 / 6 | 4 | 1 |
| AP-010 Anonymization | 2 / 3 | 2 | 1 |
| AP-011 Layout revision | 22 / 22 | 19 | 3 |
| AP-012 PDF export and editing | 19 / 23 | 19 | 1 |

| Layout as applied | flagged / all, hosted run | flagged, run 48ec5a0 | sampled |
| --- | ---: | ---: | ---: |
| columns-2 | 24 / 42 | 25 | 3 |
| columns-3 | 24 / 25 | 25 | 1 |
| figure-led | 3 / 3 | 3 | 1 |
| hero | 16 / 19 | 15 | 1 |
| page grid (auto) | 61 / 74 | 59 | 5 |
| page grid (best kept it) | 33 / 46 | 28 | 3 |
| page grid (grid-4) | 9 / 9 | 9 | 1 |
| page grid (keep) | 1 / 1 | 1 | 1 |
| page grid (rows) | 3 / 4 | 3 | 1 |
| results-first | 16 / 24 | 15 | 2 |
| rows | 11 / 14 | 12 | 1 |
| side-by-side | 3 / 3 | 3 | 0 |
| story | 6 / 7 | 6 | 0 |

Between the two runs the panel that holds the largest rectangle is the same in 203 of 271 scenarios; the size
differs by 0.25 points at the median and by 12.88 points at most. The automatic choice picks a different layout
in 23 of its 130 scenarios.

## The sample

Pictures are 700 pixels wide, from the hosted runner.

| # | Picture | Case, board | Layout as applied | Blank rectangle (panel) | Primary cause | Secondary | Number against picture | Severity |
| ---: | --- | --- | --- | --- | --- | --- | --- | ---: |
| 01 | [picture](thumbs/01-AP-002-a-A1-portrait-columns-2.jpg) | AP-002-a, A1-portrait | columns-2 | 34.57% (What the abstract reports) | (b) too little content for the board | (e) | matches | 3 |
| 02 | [picture](thumbs/02-AP-002-c-A1-portrait-auto.jpg) | AP-002-c, A1-portrait | page grid (auto) | 25.25% (摘要中的结果, "results in the abstract") | (b) too little content for the board | (e) | understates | 3 |
| 03 | [picture](thumbs/03-AP-005-a-A1-portrait-auto.jpg) | AP-005-a, A1-portrait | page grid (auto) | 18.64% (Method) | (b) too little content for the board | (e) | matches | 3 |
| 04 | [picture](thumbs/04-AP-005-c-A1-landscape-auto.jpg) | AP-005-c, A1-landscape | page grid (auto) | 18.86% (Tolerant lines lose far less yield) | (b) too little content for the board | (c) | matches | 3 |
| 05 | [picture](thumbs/05-AP-001-d-140x90cm-best.jpg) | AP-001-d, 140x90cm | columns-2 | 5.37% (No detectable effect) | (d) figure sized wrongly | (c) | matches | 2 |
| 06 | [picture](thumbs/06-AP-003-b-48x36in-best.jpg) | AP-003-b, 48x36in | page grid (best kept it) | 7.40% (Question) | (b) too little content for the board | (c) | matches | 2 |
| 07 | [picture](thumbs/07-size-option-AP-004-d-A1-portrait.jpg) | AP-004-d, A1-portrait | page grid (auto) | 4.13% (Limits) | (e) defect in the layout algorithm | (c) | matches | 2 |
| 08 | [picture](thumbs/08-AP-006-a-A1-portrait-columns-2.jpg) | AP-006-a, A1-portrait | columns-2 | 9.11% (Takeaways) | (c) layout waste | (d) | matches | 2 |
| 09 | [picture](thumbs/09-AP-007-b-A1-portrait-best.jpg) | AP-007-b, A1-portrait | results-first | 5.86% (Errors · 错误分析) | (c) layout waste | (a) | matches | 1 |
| 10 | [picture](thumbs/10-AP-008-a-A1-portrait-auto.jpg) | AP-008-a, A1-portrait | page grid (auto) | 5.48% (First results) | (a) reasonable white space | (d) | overstates | 1 |
| 11 | [picture](thumbs/11-AP-009-f-A1-portrait-best.jpg) | AP-009-f, A1-portrait | page grid (best kept it) | 4.15% (The trait) | (d) figure sized wrongly | (c) | matches | 2 |
| 12 | [picture](thumbs/12-AP-010-a-A1-landscape-columns-3.jpg) | AP-010-a, A1-landscape | columns-3 | 5.48% (Failure and recovery) | (d) figure sized wrongly | (c) | matches | 2 |
| 13 | [picture](thumbs/13-AP-011-b-A0-landscape-results-first.jpg) | AP-011-b, A0-landscape | results-first | 6.18% (The trait) | (e) defect in the layout algorithm | (d) | matches | 3 |
| 14 | [picture](thumbs/14-AP-012-a-42x42in-best.jpg) | AP-012-a, 42x42in | page grid (best kept it) | 5.11% (Where it fails) | (d) figure sized wrongly | (c) | matches | 2 |
| 15 | [picture](thumbs/15-AP-004-b-A0-portrait-figure-led.jpg) | AP-004-b, A0-portrait | figure-led | 10.46% (The season at a glance) | (d) figure sized wrongly | (c) | understates | 3 |
| 16 | [picture](thumbs/16-AP-011-b-42x42in-best.jpg) | AP-011-b, 42x42in | hero | 8.93% (Method) | (c) layout waste | (d) | matches | 2 |
| 17 | [picture](thumbs/17-AP-001-a-A0-landscape-grid-4.jpg) | AP-001-a, A0-landscape | page grid (grid-4) | 5.10% (Takeaways) | (c) layout waste | none | matches | 3 |
| 18 | [picture](thumbs/18-AP-011-a-A1-portrait-keep.jpg) | AP-011-a, A1-portrait | page grid (keep) | 5.94% (Reliability) | (d) figure sized wrongly | (c) | matches | 2 |
| 19 | [picture](thumbs/19-AP-007-b-A0-landscape-rows.jpg) | AP-007-b, A0-landscape | page grid (rows) | 8.08% (Data · 数据) | (c) layout waste | none | matches | 3 |
| 20 | [picture](thumbs/20-AP-005-c-A1-portrait-best.jpg) | AP-005-c, A1-portrait | rows | 9.64% (Takeaways) | (b) too little content for the board | (e) | understates | 2 |

Other pictures, for comparison:

| Picture | What it shows |
| --- | --- |
| [x1](thumbs/x1-development-container-case-03-AP-005-a-A1-portrait-auto.jpg) | Case 03 rendered again in the development container (plugin exported at 0c01f53; body font Inter). The bare area is in the bottom row here, in the top row on the hosted runner. |
| [x2](thumbs/x2-development-container-case-13-AP-011-b-A0-landscape-results-first.jpg) | Case 13 rendered again in the development container (plugin exported at 0c01f53; body font Inter). Same picture as on the hosted runner: the main chart at 12% of the page height. |
| [x3](thumbs/x3-development-container-case-02-AP-002-c-A1-portrait-auto.jpg) | Case 02 rendered again in the development container (plugin exported at 0c01f53). The rows are 1 : 0.16 here, 1 : 0.625 on the hosted runner. |
| [x4](thumbs/x4-not-sampled-AP-005-c-A1-landscape-best.jpg) | Not in the sample. Hosted runner. The automatic choice for a figure-less poster on a landscape board: one column of full-width rows. Plugin waste 0%, largest blank rectangle 5.58%. |
| [x5](thumbs/x5-not-sampled-AP-005-a-A1-portrait-best.jpg) | Not in the sample and not flagged. Hosted runner. The single-column layout of the poster of case 03: plugin waste 2.88%, largest blank rectangle 3.26%. |

## Notes on each case

**01. `L2-render-AP-002-a-A1-portrait-columns-2`** (picked for: size band >25)
- Measured on the hosted runner: blank rectangle 34.57% of the page in "What the abstract reports"; plugin waste 59.22%, figure share 0%, cramped 0%; 130 words, 152 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; no figure; rows `1.000fr 0.140fr`, columns `0.592fr 1.000fr`, `1.000fr`; quality score 95.
- Cause: **(b) too little content for the board**; secondary (e) defect in the layout algorithm or in the measurement. 130 words and two stat tiles on an A1 board: each panel ends after a few lines and about 60% of the page below them is bare, with body type already at the largest size the search reaches.
- The defect is in the plugin's signals: the page is PRINT_READY with a quality score of 95 and carries the same general advice as every other page, so nothing tells the user that the content does not fill the board. All three layouts tried on this board leave 22% or more.
- The benchmark's number matches what the picture shows. The rectangle is the bare part of panel 02 (about 0.6 of the page wide and 0.6 tall). It understates the page: the plugin counts 59% of the page as carrying nothing.
- Rater confidence: high. Patterns: type-at-ceiling, note-size-objects.

**02. `L2-render-AP-002-c-A1-portrait-auto`** (picked for: size band >25)
- Measured on the hosted runner: blank rectangle 25.25% of the page in "摘要中的结果, 'results in the abstract'"; plugin waste 63.23%, figure share 0%, cramped 0%; 47 words and 169 Chinese characters, 125 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; no figure; rows `1.000fr 0.625fr`, columns `0.517fr 1.000fr`, `1.000fr`; quality score 95.
- Cause: **(b) too little content for the board**; secondary (e) defect in the layout algorithm or in the measurement. A Chinese abstract of a few sentences on an A1 board: panel 02 holds two stat tiles and one line, panel 03 two lines, and the rest of both is bare.
- Where the bare area lands is not controlled: the rows are 1 : 0.625 here and 1 : 0.16 when the same commit is rendered in the development container with another font (thumbnail x3), where panel 02 alone is about 37% of the page bare.
- The benchmark's number understates what the picture shows. Right for panel 02, but a second bare rectangle of about 23% of the page lies in panel 03. Because the surplus is split over two panels, the number is lower than in case 01 although this page is emptier (63% against 59% by the plugin's count).
- Rater confidence: high. Patterns: type-at-ceiling, surplus-moves-between-machines.

**03. `L2-render-AP-005-a-A1-portrait-auto`** (picked for: size band 15-25)
- Measured on the hosted runner: blank rectangle 18.64% of the page in "Method"; plugin waste 36.31%, figure share 0%, cramped 0%; 251 words, 408 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; no figure; rows `1.000fr 0.502fr 0.451fr`, columns `0.403fr 1.000fr`, `0.480fr 1.000fr`, `1.000fr 0.981fr`; quality score 95.
- Cause: **(b) too little content for the board**; secondary (e) defect in the layout algorithm or in the measurement. 251 words and two small tables with no figure: the first row is given half the grid, and Method is bare below its flow strip for about 70% of the page width.
- Re-rendered in the development container with another font, the same poster keeps the first row tight and leaves Limits and Takeaways three-quarters bare instead (thumbnail x1): the total is about the same, its place is arbitrary. The tables and the flow strip stay at note size. The single-column layout on this board measures 3% but only moves the bare area to the right of the lines (thumbnail x5).
- The benchmark's number matches what the picture shows. About 0.69 of the page wide by 0.27 tall.
- Rater confidence: medium. Patterns: type-at-ceiling, surplus-moves-between-machines, note-size-objects.

**04. `L2-render-AP-005-c-A1-landscape-auto`** (picked for: size band 15-25)
- Measured on the hosted runner: blank rectangle 18.86% of the page in "Tolerant lines lose far less yield"; plugin waste 36.75%, figure share 0%, cramped 0%; 233 words, 362 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; no figure; rows `1.000fr 0.221fr`, columns `0.434fr 0.359fr 1.000fr`, `1.000fr 1.000fr`; quality score 95.
- Cause: **(b) too little content for the board**; secondary (c) layout waste. 233 words, three stat tiles and a three-row table on A1 landscape: the first row takes 82% of the grid and all three of its panels are bare in their lower half.
- The table is set in note-size type, visibly smaller than the body text, directly above the bare half of its panel; Motivation and Method are narrow columns with the same bare lower half.
- The benchmark's number matches what the picture shows. The lower part of panel 03. Motivation (8%) and Method (6%) add to it.
- Rater confidence: medium. Patterns: type-at-ceiling, note-size-objects, column-at-floor, short-text-in-tall-row.

**05. `L2-render-AP-001-d-140x90cm-best`** (picked for: category AP-001)
- Measured on the hosted runner: blank rectangle 5.37% of the page in "No detectable effect"; plugin waste 9.38%, figure share 15.9%, cramped 0%; 237 words, 136 words per m² by the plugin's count; body 42.5 pt at type scale 1.485; 2 figures, the smallest 25.2% of the page height; rows `0.360fr 1.000fr 0.306fr`, columns `1.000fr 1.000fr`, `1.000fr 0.616fr`, `1.000fr 1.000fr`; quality score 98.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. The bar chart is drawn about 20% of the page wide in a panel 60% wide, because the row limits its height; a bare strip of about 5% of the page lies on each side of it.
- The three stat tiles above the chart could sit beside it instead of above it.
- The benchmark's number matches what the picture shows. It is one of the two strips, so the bare area in the panel is about twice the number.
- Rater confidence: high. Patterns: figure-under-half-its-box.

**06. `L2-render-AP-003-b-48x36in-best`** (picked for: category AP-003)
- Measured on the hosted runner: blank rectangle 7.40% of the page in "Question"; plugin waste 22.29%, figure share 16.27%, cramped 0%; 224 words, 144 words per m² by the plugin's count; body 40.1 pt at type scale 1.493; 1 figure, the smallest 40.33% of the page height; rows `1.000fr 0.266fr`, columns `0.412fr 0.355fr 1.000fr`, `1.000fr 0.355fr`; quality score 95.
- Cause: **(b) too little content for the board**; secondary (c) layout waste. 224 words and one chart on a 48 x 36 in board: Question and What we do each end about 40% of the way down a full-height column beside the chart, with type at the ceiling; the three layouts tried on this board give the same page.
- The two short lists could share one column, which would halve the bare area.
- The benchmark's number matches what the picture shows. About 0.22 of the page wide by 0.33 tall; the next panel has a second rectangle of the same size.
- Rater confidence: medium. Patterns: type-at-ceiling, short-text-in-tall-row, column-at-floor.

**07. `L2-size-option-AP-004-d-A1-portrait`** (picked for: category AP-004)
- Measured on the hosted runner: blank rectangle 4.13% of the page in "Limits"; plugin waste 15.94%, figure share 19.31%, cramped 0%; 218 words, 318 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; 4 figures, the smallest 13.41% of the page height; rows `0.441fr 0.912fr 1.000fr`, columns `0.964fr 1.000fr`, `1.000fr`, `1.000fr 0.355fr 0.355fr`; quality score 96.
- Cause: **(e) defect in the layout algorithm or in the measurement**; secondary (c) layout waste. Row heights do not follow the content: the last row is the tallest on the page (about 36% of it) although it holds two three-item lists and one small chart, while the three result charts in the row above stay at 13 to 15% of the page height. Limits and Takeaways are narrowed to the column floor and are two-thirds bare.
- The results-first layout on the same board leaves 3.4% (7% by the plugin's count), so the content is enough to fill the page.
- The benchmark's number matches what the picture shows. About 0.18 of the page wide by 0.24 tall in Limits; Takeaways and the panel with the small chart have rectangles of nearly the same size.
- Rater confidence: medium. Patterns: column-at-floor, short-text-in-tall-row, type-at-ceiling.

**08. `L2-render-AP-006-a-A1-portrait-columns-2`** (picked for: category AP-006)
- Measured on the hosted runner: blank rectangle 9.11% of the page in "Takeaways"; plugin waste 25.58%, figure share 13.05%, cramped 0%; 214 words, 194 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; 2 figures, the smallest 14.39% of the page height; rows `0.302fr 1.000fr`, columns `0.499fr 1.000fr`, `1.000fr 0.353fr`; quality score 96.
- Cause: **(c) layout waste**; secondary (d) figure sized wrongly. Takeaways (three lines) is given a column 54% of the page tall, and the two charts beside it stand side by side at a width that leaves bare bands above and below them. The page's own grid on the same board leaves 3.1%.
- Two charts in one row are limited by width, so they cannot grow into the height the row has.
- The benchmark's number matches what the picture shows. Right for Takeaways; the two bare bands around the charts in panel 03 (about 6% of the page each) come on top.
- Rater confidence: high. Patterns: tracks-fixed-by-request, short-text-in-tall-row, column-at-floor, type-at-ceiling.

**09. `L2-render-AP-007-b-A1-portrait-best`** (picked for: category AP-007)
- Measured on the hosted runner: blank rectangle 5.86% of the page in "Errors · 错误分析"; plugin waste 7.63%, figure share 28.52%, cramped 0%; 195 words and 201 Chinese characters, 347 words per m² by the plugin's count; body 22.4 pt at type scale 1.243; 3 figures, the smallest 19.18% of the page height; rows `0.266fr 1.000fr 0.840fr 0.183fr`, columns `1.000fr 0.732fr`, `1.000fr`, `1.000fr 0.353fr`, `1.000fr`; quality score 96.
- Cause: **(c) layout waste**; secondary (a) reasonable white space. One bullet sits beside a two-bar chart that fills a row 29% of the page tall, and Limits (two items) is a narrow column of the same height; the area under each is bare while body type is below the ceiling.
- Close to acceptable: the page reads as full and the figures are large. A person may well call this reasonable.
- The benchmark's number matches what the picture shows. The area under the single bullet in the left part of the panel.
- Rater confidence: low. Patterns: short-text-in-tall-row, column-at-floor.

**10. `L2-render-AP-008-a-A1-portrait-auto`** (picked for: category AP-008)
- Measured on the hosted runner: blank rectangle 5.48% of the page in "First results"; plugin waste 10.6%, figure share 24.41%, cramped 0%; 230 words, 334 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; 1 figure, the smallest 35.95% of the page height; rows `0.229fr 1.000fr 0.293fr`, columns `1.000fr 0.670fr`, `1.000fr`, `1.000fr 0.355fr`; quality score 95.
- Cause: **(a) reasonable white space**; secondary (d) figure sized wrongly. The flagged rectangles are the margins on either side of a large centred chart that fills its panel's height; the page reads as full.
- A nearly square chart alone in a full-width panel is limited by height, so it is drawn at about 60% of the panel's width.
- The benchmark's number overstates what the picture shows. The number is right for one margin strip, but a reader would not call the strip a blank area.
- Rater confidence: medium. Patterns: none.

**11. `L2-render-AP-009-f-A1-portrait-best`** (picked for: category AP-009)
- Measured on the hosted runner: blank rectangle 4.15% of the page in "The trait"; plugin waste 11.54%, figure share 37.36%, cramped 0%; 263 words, 392 words per m² by the plugin's count; body 18.3 pt at type scale 1.015; 2 figures, the smallest 12.15% of the page height; rows `0.200fr 1.000fr 0.316fr 0.122fr`, columns `1.000fr 0.567fr`, `1.000fr`, `1.000fr`, `1.000fr 1.000fr`; quality score 96.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. The scatter chart in The trait is held at 12% of the page height and about 15% of the page width, with bare areas on both sides, while the bar chart above takes over 40% of the page height.
- Body type stays at 18 pt (scale 1.015) and the small chart's lettering comes to 10.8 pt by the benchmark's measure: the chart above is given the room, the text and the second chart are not. The imbalance is the more visible fault and is not a blank area at all.
- The benchmark's number matches what the picture shows. Roughly the bare box between the bullets and the small chart.
- Rater confidence: medium. Patterns: figure-at-12pct-floor, figure-under-half-its-box.

**12. `L2-render-AP-010-a-A1-landscape-columns-3`** (picked for: category AP-010)
- Measured on the hosted runner: blank rectangle 5.48% of the page in "Failure and recovery"; plugin waste 29.58%, figure share 18.57%, cramped 0%; 203 words, 318 words per m² by the plugin's count; body 22.4 pt at type scale 1.243; 3 figures, the smallest 22.81% of the page height; rows `1.000fr 0.826fr`, columns `0.356fr 0.355fr 1.000fr`, `1.000fr 0.351fr 0.353fr`; quality score 96.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. The heat map is drawn about 18% of the page wide in a panel 57% wide, because the row limits its height; bare areas of about 5% of the page lie on each side.
- Motivation, Method, Limits and Takeaways are each about half bare in columns at the floor. The two-column layout on the same board leaves 1.7% (3% by the plugin's count).
- The benchmark's number matches what the picture shows. It is one of the two strips beside the heat map.
- Rater confidence: medium. Patterns: figure-under-half-its-box, column-at-floor, short-text-in-tall-row, tracks-fixed-by-request.

**13. `L2-render-AP-011-b-A0-landscape-results-first`** (picked for: category AP-011)
- Measured on the hosted runner: blank rectangle 6.18% of the page in "The trait"; plugin waste 23.81%, figure share 7.75%, cramped 0%; 294 words, 230 words per m² by the plugin's count; body 26.9 pt at type scale 1.055; 2 figures, the smallest 12% of the page height; rows `0.313fr 0.714fr 1.000fr 0.183fr`, columns `1.000fr 0.355fr 1.000fr`, `1.000fr`, `1.000fr 0.372fr 0.353fr`, `1.000fr 1.000fr`; quality score 96.
- Cause: **(e) defect in the layout algorithm or in the measurement**; secondary (d) figure sized wrongly. Row heights do not follow the content: the row of The trait, Limits and Takeaways is the tallest on the page, which leaves the area under the four bullets and under both short lists bare, while the main result's chart in the row above is held at 12% of the page height (about 10% of the page width) with bare strips on both sides.
- The page's own grid on the same board gives 7% by the plugin's count with both figures above 26% of the page height. Re-rendered in the development container with another font the picture is the same (thumbnail x2; smallest figure 12.2%).
- The benchmark's number matches what the picture shows. Right for the area under the bullets. The strips beside the main chart (5.5% for one of them by the plugin's count) are the more serious fault and are just under the flagged one.
- Rater confidence: medium. Patterns: figure-at-12pct-floor, figure-under-half-its-box, column-at-floor, short-text-in-tall-row, tracks-fixed-by-request.

**14. `L2-render-AP-012-a-42x42in-best`** (picked for: category AP-012)
- Measured on the hosted runner: blank rectangle 5.11% of the page in "Where it fails"; plugin waste 8.86%, figure share 29.59%, cramped 0%; 235 words, 154 words per m² by the plugin's count; body 31.2 pt at type scale 1.148; 3 figures, the smallest 12.36% of the page height; rows `0.226fr 1.000fr 0.397fr 0.194fr`, columns `1.000fr 1.000fr`, `1.000fr`, `1.000fr`, `1.000fr 1.000fr`; quality score 97.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. The error chart is held at 12% of the page height (13% of the page width) at the right of a full-width panel; the area under the two bullets and around the chart is bare, while the two result charts above are large.
- This panel is the most frequent holder of the largest rectangle in the whole flagged population (21 of 210 scenarios).
- The benchmark's number matches what the picture shows. The area under the bullets up to the small chart.
- Rater confidence: high. Patterns: figure-at-12pct-floor, figure-under-half-its-box.

**15. `L2-render-AP-004-b-A0-portrait-figure-led`** (picked for: layout figure-led)
- Measured on the hosted runner: blank rectangle 10.46% of the page in "The season at a glance"; plugin waste 27.76%, figure share 12.12%, cramped 0%; 245 words, 185 words per m² by the plugin's count; body 38 pt at type scale 1.493; 2 figures, the smallest 11.94% of the page height; rows `0.398fr 1.000fr 0.257fr`, columns `0.521fr 1.000fr`, `1.000fr 0.377fr`, `1.000fr 0.991fr`; quality score 96.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. A flat time-series chart, about five times wider than tall, is centred in a panel half the page tall: a bare band of about 10% of the page lies above it and another below.
- The row's height comes from the narrow neighbour, which stacks a heading, three stat tiles and a bar chart. The figure-led layout was asked for by the scenario.
- The benchmark's number understates what the picture shows. It is one of two bands, so the bare area in the panel is about double.
- Rater confidence: high. Patterns: figure-under-half-its-box, figure-at-12pct-floor, tracks-fixed-by-request, type-at-ceiling.

**16. `L2-render-AP-011-b-42x42in-best`** (picked for: layout hero)
- Measured on the hosted runner: blank rectangle 8.93% of the page in "Method"; plugin waste 23.17%, figure share 21.32%, cramped 0%; 294 words, 202 words per m² by the plugin's count; body 28.2 pt at type scale 1.039; 2 figures, the smallest 12.2% of the page height; rows `0.189fr 1.000fr 0.352fr 0.131fr`, columns `1.000fr 0.355fr`, `0.385fr 1.000fr`, `1.000fr 0.350fr 0.445fr`, `1.000fr 1.000fr`; quality score 96.
- Cause: **(c) layout waste**; secondary (d) figure sized wrongly. Method (about 45 words) is the narrow column beside the main chart and is stretched to its height: the lower two-thirds of the column are bare, while body type stays near normal size.
- The second chart is held at 12% of the page height; its lettering comes to 13.7 pt by the benchmark's measure, beside 28 pt body text. In the development-container run (an earlier commit of the plugin) the automatic choice kept the page's own grid instead of this layout.
- The benchmark's number matches what the picture shows. About 0.25 of the page wide by 0.36 tall.
- Rater confidence: high. Patterns: short-text-in-tall-row, figure-at-12pct-floor, column-at-floor.

**17. `L2-render-AP-001-a-A0-landscape-grid-4`** (picked for: layout page grid (grid-4))
- Measured on the hosted runner: blank rectangle 5.10% of the page in "Takeaways"; plugin waste 22.42%, figure share 8.47%, cramped 8.92%; 324 words, 259 words per m² by the plugin's count; body 38 pt at type scale 1.493; 4 figures, the smallest 11.53% of the page height; rows `0.924fr 1.000fr`, columns `1.000fr 1.000fr 1.000fr 1.000fr`, `1.000fr 1.000fr 1.000fr 1.000fr`; quality score 93.
- Cause: **(c) layout waste**. Eight equal cells: Takeaways, Limits, Sites and Motivation are about half bare, while the result panel next to them fits three stat tiles and two charts into the same size of cell (chart lettering 10.8 pt by the benchmark's measure, beside 38 pt body text) and Agreement wraps its text at three words a line.
- The equal columns were kept because the scenario asks for the search over row heights only.
- The benchmark's number matches what the picture shows. Right for Takeaways. It says nothing of the cramped cells, which the plugin does report (8.9% of the page cramped).
- Rater confidence: high. Patterns: tracks-fixed-by-request, short-text-in-tall-row, figure-at-12pct-floor, type-at-ceiling.

**18. `L2-render-AP-011-a-A1-portrait-keep`** (picked for: layout page grid (keep))
- Measured on the hosted runner: blank rectangle 5.94% of the page in "Reliability"; plugin waste 30.66%, figure share 17.72%, cramped 0%; 262 words, 400 words per m² by the plugin's count; body 18 pt at type scale 1.0; 3 figures, the smallest 14.59% of the page height; rows `0.9fr 1.3fr 1.1fr 0.6fr`, columns `1fr 1.2fr`, `1fr`, `1fr`, `1.1fr 1fr`; quality score 96.
- Cause: **(d) figure sized wrongly**; secondary (c) layout waste. The uptime chart is drawn about a third of its panel's width, because the row limits its height; bare strips of 5 to 6% of the page lie on each side.
- Motivation and Method are 60% bare at 18 pt body type. The grid is the fixture's own, kept because the scenario asks for that, so this case says little about the search.
- The benchmark's number matches what the picture shows. It is one of the two strips.
- Rater confidence: high. Patterns: figure-under-half-its-box, tracks-fixed-by-request, short-text-in-tall-row.

**19. `L2-render-AP-007-b-A0-landscape-rows`** (picked for: layout page grid (rows))
- Measured on the hosted runner: blank rectangle 8.08% of the page in "Data · 数据"; plugin waste 28.63%, figure share 7.84%, cramped 8.61%; 195 words and 201 Chinese characters, 174 words per m² by the plugin's count; body 38 pt at type scale 1.493; 3 figures, the smallest 12.24% of the page height; rows `1.000fr 0.737fr`, columns `1.000fr 1.000fr 1.000fr`, `1.000fr 1.000fr 1.000fr`; quality score 93.
- Cause: **(c) layout waste**. Six equal cells: Data, Motivation, Limits and Takeaways are more than half bare, while the two result charts share one cell (lettering 14.6 pt by the benchmark's measure, beside 38 pt body text). The two-column layout on the same board leaves 2.9%.
- The equal columns were kept because the scenario asks for the search over row heights only.
- The benchmark's number matches what the picture shows. About 0.31 of the page wide by 0.26 tall.
- Rater confidence: high. Patterns: tracks-fixed-by-request, short-text-in-tall-row, figure-at-12pct-floor, type-at-ceiling.

**20. `L2-render-AP-005-c-A1-portrait-best`** (picked for: layout rows)
- Measured on the hosted runner: blank rectangle 9.64% of the page in "Takeaways"; plugin waste 17.6%, figure share 0%, cramped 0%; 233 words, 362 words per m² by the plugin's count; body 26.9 pt at type scale 1.493; no figure; rows `0.694fr 0.591fr 1.000fr 0.747fr 1.000fr`, columns `1.000fr`, `1.000fr`, `1.000fr`, `1.000fr`, `1.000fr`; quality score 97.
- Cause: **(b) too little content for the board**; secondary (e) defect in the layout algorithm or in the measurement. 233 words, three stat tiles and a small table in a single column of full-width rows: every list ends near mid-width, and Limits and Takeaways are half bare below their three lines.
- The automatic choice took the single column because the plugin's waste figure counts only the space under the last line of a text panel, not the space to the right of short lines. It did so for 14 of the 18 figure-less posters it was given, and for no poster with a figure.
- The benchmark's number understates what the picture shows. Right for the band under the Takeaways list; it does not count the bare right half of each panel.
- Rater confidence: medium. Patterns: type-at-ceiling, line-end-space-not-counted, note-size-objects.


## Tally by cause

| Primary cause | Cases of 20 | Case numbers | Share of the 210 when each case is weighted by its size band |
| --- | ---: | --- | ---: |
| (a) reasonable white space | 1 | 10 | about 6% |
| (b) too little content for the board | 6 | 01, 02, 03, 04, 06, 20 | about 17% |
| (c) layout waste | 5 | 08, 09, 16, 17, 19 | about 28% |
| (d) figure sized wrongly | 6 | 05, 11, 12, 14, 15, 18 | about 36% |
| (e) defect in the layout algorithm or in the measurement | 2 | 07, 13 | about 12% |

The last column corrects for the over-sampling of the two largest bands (each case counts for the number of
flagged scenarios in its band divided by the number sampled there). With 20 cases it is an indication, not an
estimate to rely on.

Secondary causes: (c) 9, (e) 4, (d) 4, (a) 1, none 2.

The benchmark's number against the picture: matches 16, understates 3 (cases 02, 15, 20), overstates 1 (case
10). It is a fair pointer to where a bare area is. It is a poor measure of how much of the page is bare, because
it reports one rectangle: a page with two medium bare areas scores lower than a page with one large area (case
02 against case 01), and space to the right of short lines is cut into slices too small to count (case 20,
picture x5).

## Patterns

Each case can carry several. They describe what is visible or measured, not a cause that was proved.

| Pattern | Meaning | Cases |
| --- | --- | --- |
| type-at-ceiling | body type is at scale 1.493, the largest the layout search reaches | 01, 02, 03, 04, 06, 07, 08, 15, 17, 19, 20 (11) |
| column-at-floor | a column is at about 35% of its widest neighbour, the narrowest the search allows | 04, 06, 07, 08, 09, 12, 13, 16 (8) |
| short-text-in-tall-row | a short list is stretched to the height of a row that a figure or a longer panel sets | 04, 06, 07, 08, 09, 12, 13, 16, 17, 18, 19 (11) |
| figure-at-12pct-floor | the smallest figure is at 11.5-12.5% of the page height, the level below which the search is penalised | 11, 13, 14, 15, 16, 17, 19 (7) |
| figure-under-half-its-box | a figure is drawn at less than half the width (or height) of the box it sits in | 05, 11, 12, 13, 14, 15, 18 (7) |
| note-size-objects | tables, the flow strip or stat labels stay at note size beside bare space | 01, 03, 04, 20 (4) |
| surplus-moves-between-machines | the bare area sits in a different panel in the other environment | 02, 03 (2) |
| line-end-space-not-counted | bare space to the right of short lines, which the plugin's waste figure does not count | 20 (1) |
| tracks-fixed-by-request | the scenario asked for a named layout or for columns or the whole grid to be kept | 08, 12, 13, 15, 17, 18, 19 (7) |

The same patterns counted over the hosted run's rows (no picture was looked at for these counts):

| Pattern | Flagged (210) | Not flagged (61) |
|---|---:|---:|
| Type scale exactly 1.493; no scale above it occurs in the 271 rows | 65 | 15 |
| A column at 0.36 or less of its widest neighbour | 99 | 21 |
| Smallest figure at 11.5 to 12.5% of the page height (of rows with a figure) | 44 of 186 | 12 of 57 |
| No figure on the page | 24 | 4 |
| Largest rectangle in a Motivation, Method, Limits or Takeaways kind of panel | 67 | not counted |
| Plugin's "whitespace" advice present | 210 | 61 |
| Plugin's quality score, lowest / median / highest | 93 / 96 / 98 | 93 / 96 / 98 |

Smallest figure height over the 243 print-ready renders that have a figure: under 11%: 24; 11 to 12: 25; 12 to
12.5: 35; 12.5 to 13.5: 12; 13.5 to 16: 19; 16 to 20: 38; 20 to 30: 57; 30 and over: 33. The count piles up just
above 12%.

Of 62 case-and-board pairs that the run renders in two or more layouts, 35 are flagged in every layout and 27
have at least one layout under 4%.

## Findings for the layout algorithm

Described, not implemented. For each: what was seen, what was counted, what the code at `0c01f53` says, and a
direction. Line numbers are in `plugins/academic-poster/skills/academic-poster/assets/poster.html` at that
commit.

**1. A figure is held at the 12% height floor while there is free space around it.**
Seen in cases 11, 13, 14 and 16, where a chart sits at 12% of the page height with bare panel beside it; in
case 13 it is the main result's chart, and the picture is the same in the development container (x2). Counted: 56
of 243 renders with a figure have their smallest figure at 11.5 to 12.5% of the page height. In the code, the
search's cost counts a figure's waste as its box minus the drawn picture (line 505), and the picture's box takes
the full width of its container. For a figure whose height is the limit, the drawn width is the height times the
aspect ratio, so box minus picture grows as the row gets taller, until the picture is half as wide as its box.
Up to that point more height looks like more waste, and what keeps the figure from shrinking further is the
penalty below 12% of the page height (line 510). The same cost rewards figure area at a quarter of its weight
(line 524); worked out by hand for a lone figure and for a figure one sixteenth the area of a second one, that
moves the turning point to about 40% and about 31% of the box's width and does not remove it. Other rows change
at the same time, so this is a reading of the code, not a demonstration. Not tested. Direction: measure a figure's waste so that it falls
when the picture grows (bare share of the panel, not box minus picture); when a figure is limited by height in a
wide box, set the panel's text beside it; give the results panel's figure the room before a secondary one.

**2. Short lists are stretched to the height of a figure's row and narrowed to the column floor.**
Seen in cases 06, 07, 09, 12, 13 and 16: Motivation, Method, Limits or Takeaways with three lines at the top of
a tall, narrow column. Counted: 99 of 210 flagged scenarios have a column at the 35% floor (line 627), and in 67
the largest rectangle is in that kind of panel. In the code, a panel without a figure counts as waste the unused
height times the panel's width (line 515), so making the panel narrower lowers the count without removing the
bare height; a panel with a figure counts only the space around the picture inside the figure's own box, not
the bare area under a short text that sits beside the figure. Not tested. Direction: let two short panels share one column when a figure sets their row's height; count bare
space as a share of the panel so that narrowing earns nothing; do not let the tallest row be one whose figure is
small (case 07).

**3. When the content does not fill the board, nobody is told and the surplus lands anywhere.**
Seen in cases 01, 02, 03, 04, 06 and 20. Counted: 80 of 271 renders are at type scale 1.493 and none is above
it; the six cases have 17 to 63% of the page bare by the plugin's count and are PRINT_READY with quality scores
of 95 to 97. In the code, the type search starts from 1, bisects six times between 1 and 1.5 (line 698) and so
cannot return more than 1.493, although the comment above it says type may grow up to 1.6 (line 661). On a page
of text-only panels that is under-filled, the counted waste is nearly the same wherever the row boundaries are
(the rows share a fixed height, and each row's panels add up to the same width), so the search has nothing to
follow: with the same commit, case 02 has rows 1 : 0.625 on the hosted runner and 1 : 0.16
in the development container (x3), and case 03 has its bare half-page in the top row on one machine and in the
bottom row on the other (x1). Direction: say it in plain words in the report ("at the largest type the layout
uses, this content fills about N% of the board: choose a smaller board, add a figure, or accept"); place the
surplus by a rule, for instance let stat tiles and tables grow first (they stay at note size today) and share the
rest evenly; decide whether 1.6 or 1.493 is the intended ceiling. This is advice to the user, not a failure.

**4. Bare space to the right of short lines is seen by neither measure, and the automatic choice uses it.**
Seen in case 20 and pictures x4 and x5: one column of full-width rows in which every list ends near mid-width.
Counted: the automatic choice took `rows` for 14 of the 18 figure-less posters it was given and for none of the
112 with a figure; 9 of those 14 pages have a plugin waste of 3.1% or less, among them landscape boards at 0%. In
the code, the page's waste for a text panel is the space under its last line only (line 515); the bare-patch
measure that does see line ends runs once per layout, outside the search (lines 546 to 548), and enters the
automatic choice as one term among several (lines 822 to 823). The benchmark's rectangle is cut into thin slices by each
line (3.26% for x5). Direction: before preferring a single column, count how far each text panel's lines reach
across its width, and limit the line length on wide boards (the template already has a list style that runs
across columns). Row 3 of `docs/audit/platform-parity.md` notes the same gap.

**5. The plugin's own signals do not separate these pages from full ones.**
Counted: the "whitespace" advice is on all 271 print-ready renders, flagged or not, and the quality score runs
from 93 to 98 with a median of 96 in both groups; the page with 59% of its area bare (case 01) scores 95. See
also `benchmark/findings/quality-score-is-flat.md`. Direction: grade the advice by size and place, which the
plugin already measures per panel, so that an agent can tell a 3% patch from a third of the page. No hard gate.

Two smaller observations. Named layouts asked for by a scenario can suit the content badly (a flat strip chart
in a half-page box in case 15; equal cells for unequal content in cases 17 and 19), and the report says so only
through the same general advice. And where one figure is given most of the page, body type stays near its normal
size because type may not grow at the figures' expense (case 11: 18 pt body beside a chart 40% of the page
tall).

## What a human rater should check next

1. Rate the same 20 pictures without reading the labels here, with the same five causes and the 1 to 3 severity,
   then compare. The cases the automated reader was least sure of: 09 and 10 (acceptable or not), 03, 04, 06 and
   20 (too little content, or a layout that should have coped), 07 and 13 (layout waste, or a defect).
2. Open the full-size previews or the PDFs for cases 11, 13, 14, 16, 17 and 19 and say whether the small figure
   can be read at poster distance. The thumbnails cannot show it.
3. Rate ten to twenty of the 61 unflagged pages. This study looked at one, and its right half was bare.
4. Look at cases 02 and 03 beside pictures x3 and x1 and say which placement of the bare area, if either, is
   acceptable.
5. Say whether a single column of full-width rows (x4, x5, case 20) is acceptable for a poster at all, and on
   which boards.
6. Repeat on real content: the author's own example in `examples/bioevidencebench`, and any poster a person
   has made with the plugin. The patterns in findings 1 and 2 need to be seen outside the synthetic fixtures
   before they drive a change.
7. For under-filled pages, say what a person would want: larger type, a smaller board, or a plain message.

This list is also the labelling step that row 3 of `docs/audit/platform-parity.md` asks for before any
threshold is fixed.

## Files

- `README.md`: this document.
- `sample.json`: the method, the strata, the tallies, the 20 cases with the measurements used and the
  classification of each, the pattern counts, the three re-renders, and the 271 rows of the population.
- `thumbs/01-…` to `thumbs/20-…`: one picture per sampled case, 700 pixels wide, from the hosted runner.
- `thumbs/x1-…` to `thumbs/x5-…`: three re-renders in the development container and two pages outside the sample.

All pictures show the project's own synthetic fixtures (invented projects, people and numbers).
