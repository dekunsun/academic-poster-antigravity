# Design quality on real papers: a first evaluation

Date: 2026-12-24. Plugin: branch `feature/v1.1-evidence-layout`, the skill folder as it stood at commit `7b2e58a`.

Every statement below carries one of three marks:

- **(M) measured**: a number a script produced; it can be produced again from the saved files.
- **(J) judged by the automated rater**: an opinion of the coding agent that ran this study, a language model
  looking at pictures. It is not a person, and none of its ratings is a human rating.
- **(I) inferred**: a conclusion drawn from (M) and (J) by the same agent. Not tested.

## 1. Purpose, and what this is not

The offline benchmark tells whether a poster is technically sound: nothing clipped, exact page size, numbers
traced. It says little about whether the poster looks good enough to take to a conference, and its fixtures are
synthetic. The white-space study (`docs/audit/whitespace-study/README.md`) found that the plugin's quality score
does not separate good synthetic pages from poor ones. This document starts the next question on real papers:
when the plugin has built a poster from a real conference paper, would a researcher take it to the conference as
it comes out, and if not, what is in the way?

It is not:

- **a human evaluation.** No person has rated these posters yet. Section 8 is the protocol for that, and the
  first rating page for one person exists (section 10);
- **a benchmark or a gate.** Nothing here should become a failing check before people have labelled the pages;
- **a judgement of the papers or of their authors.** The rater did not read the papers and scored the page only;
- **a test of scientific correctness.** That is what the evidence checks are for;
- **a comparison with posters made by people.** No author's poster was looked at.

Nothing in the plugin, the benchmark or any existing file was changed for this study.

## 2. In short

- (J) Of 36 posters, the automated rater would take **12 as they are**, **18 after about ten minutes of hand
  edits**, and says **5 need a new layout** and **1 needs new content**. If the rater is right, "a third as is"
  on 36 posters still means anything from 20% to 50% (95% interval).
- (J) **A second automated rater, given only the pictures and the rubric, would take 3 as they are** (29 after
  ten minutes, 3 new layout, 1 new content). The two agree on which pages are the worst (all four that the
  second would not present are among the first's six) and do not agree on which are ready (one page in common).
  So "how many are ready as they come out" is not known from this study: somewhere between a tenth and a third
  by two automated opinions, and no person's. What both say: most pages need a few minutes of hand work, and
  about one in six to one in nine needs a new layout or new content (section 6.9).
- (J) The three most frequent kinds of defect: **a figure too small or with unreadable lettering** (28 of 36
  posters), **a table or a list of steps in note-size type** (15), **a bare area under or beside a short text**
  (13).
- (M) Real posters do not have the large bare rectangles of the synthetic study: the benchmark's "4% of the page"
  rule flags **1 of 36** (210 of 271 on synthetic fixtures). (J) Yet 21 of 36 have bare patches or crowding a
  visitor would notice. Their cause is almost always the arrangement (18 of 21: short text stretched beside a
  figure, a figure floating in its box), never too little content.
- (M) Running the current plugin on a finished build changes almost nothing: `--preset best` **kept 32 of 36
  pages as they stood**, and 24 are identical to the pixel. (J) By eye: 1 better, 34 the same, 1 worse.
- (M, J) When the saved row heights, column widths and type scale are removed and the current plugin lays the
  same content out by itself, the result is no better on balance: by eye 4 better, 28 the same, 4 worse than
  as built. Two of the worse pages are serious and pass every check: one has a bare band of 30% of the page, and
  on one the main method figure shrinks from 23% to 4.6% of the page height while the body type grows.
- (M) The plugin's quality score follows the rater's total only loosely (rank correlation 0.53) and does not
  separate the calls: its median is 98 for "as is", 96 for "ten minutes" and 96 for "new layout". The plugin's
  own figure for empty space does better on the two criteria it should track (−0.73 with the rater's space
  score). No signal of the plugin tracks focus, captions, titles or figure legibility.
- (M) The rater's repeat ratings agreed with its first ratings on every score (108 of 108). That is **not**
  evidence of reliability: the first ratings were still in the rater's working memory. Its reliability is
  unknown, 86% of its scores are 3 or 4, and three of its criteria (balance, space, finish) move together.
  Treat every (J) number here as a lead to check, not as a result.

## 3. Material

- (M) 36 posters built in two earlier internal rounds, 18 each, from NeurIPS 2026 papers on arXiv. Round 4
  used the plugin at commit `abd64d1`, round 5 at `f9dcb28`. Twelve posters each on A0 portrait, A1 portrait and
  48 × 36 in landscape.
- (M) Each was built by a coding agent that was given the paper, the skill folder, a board size and a protocol,
  and nothing else ("blind builds"). The agents chose the content, the figures, the style and the layout. At
  their last render, 22 used `--preset best` and kept their own grid, 11 used `--layout keep` (the grid left as
  it stood, set by hand or by an earlier run), and 3 used another mode. All 36 were PRINT_READY by the plugin of
  their day.
- The posters are referred to as R4-01 to R4-18 and R5-01 to R5-18. Which paper is which is kept privately.
- **The papers, their figures and the posters cannot be shared**, so no picture of them is in this repository.
  All per-poster material (pictures, ratings, measurements) is in a private folder. This document holds
  aggregate numbers only.

Limits of the material:

- 36 posters from one venue and one field (machine learning), on three boards. Nothing here is known to hold for
  other fields, for portrait A2, or for very wide boards.
- The builders were agents, of the same kind as the rater. What a person would have put on the poster may differ.
- The posters come from two earlier plugin versions. The current plugin might have led the builders elsewhere.
- Thresholds in the plugin were tuned on, among others, these very posters (rounds 4 and 5).

## 4. Method

**Three versions of each poster.**

1. *As built*: the poster as its builder left it, with the stylesheet of that time.
2. *Current*: a copy of the build, rendered with the skill copy by
   `render.mjs poster.html --preset best --json`, then `health.mjs --json` with the builder's claims and the
   paper as source. The plugin replaces an older poster's script and stylesheet with its own, so this is the
   current template and the current layout code. This is the version that was rated.
3. *Automatic*: the as-built file with its saved row heights, column widths and type scale removed (the grouping
   of panels into rows is kept), rendered with `--preset best --draft`. This was added because version 2 turned
   out to be almost the same as version 1 (section 6.4). It shows what the current layout search does with the
   same content when it is not handed a finished layout.

(M) Environment: one development container; Playwright 1.63.0 with its Chromium 158; the browser sandbox was off,
which the plugin allows only when a variable is set and which is acceptable in a disposable container; fonts of
that container (Inter); Poppler 24.02. One render at a time. A second environment was not used.

**Measurements**, all (M):

- *The plugin's reports* for versions 2 and 3: verdict, quality score, empty share ("waste"), figure share,
  height of the smallest figure, bare patches per panel ("holes"), words per square metre, body and smallest
  type, cramped text, advice lines, layout chosen. For version 1 the builders' own reports are kept, but they
  come from older plugin versions and are not compared number by number.
- *The benchmark's inspector*, called unchanged from a copy of `benchmark/lib` (`inspect` and `summarise`), on
  all three versions: largest bare rectangle inside a panel as a share of the page, the sum of those rectangles
  over the panels, bare share of the page, bare margin around figures ("letterbox"), figure sizes, type sizes,
  cramped blocks. The rater's own port of the rectangle search, used to place close-ups, gives the same number
  on all 36 pages (largest difference 0.00). The inspector's lettering size is not available here: it needs to
  know a chart's lettering in advance, which is true of the benchmark's own charts and not of figures cropped
  from papers. Figure lettering was therefore judged by eye only.
- *The rater's own counts* from the page: title size, words and lines; the key-finding line; panels; bullets
  (count, words, lines, characters per line); tables; figures (area, shape, whether in the panel marked as
  results); captions (present, words, size); number of type sizes.

**Rating**, all (J):

- The rubric of section 5 was written and saved before any poster was looked at.
- For each poster one picture was made: the whole page small (portrait pages 707 × 1000 pixels, landscape
  1000 × 750), and three close-ups cut from the exported PDF at 2.4 pixels per millimetre of the board: the
  place with the most words, the largest bare rectangle, and the smallest figure. The posters were rated in a
  shuffled order (seed 20261224). For each: nine scores, the three worst visible defects in a few words, the
  main cause of a bare area if a visitor would notice one, and one overall call.
- As built against current, and current against automatic, were judged on side-by-side pictures of the whole
  page, only where the two screenshots differed (in 1% and 5% of grid cells or more, respectively).
- The 108 free-text defects were sorted into twelve kinds by the rater after the rating.

Limits of the method:

- **One rater, and not a person.** No second rater of any kind.
- **The rater was not blind to the plugin's numbers.** It had read the plugin's reports for all 36 posters
  before rating, and seven of its notes quote them. Agreement between the plugin's numbers and the ratings
  (section 6.5) may be inflated by this. People will rate without seeing any number.
- **The rater knew the white-space study** and its five causes, and may look for them.
- **The far view is not at one distance.** The whole page was shown at a fixed picture size, so an A1 board
  (1.19 pixels per millimetre) was seen "closer" than an A0 (0.84) or a 48 × 36 in board (0.82). The rating page
  for people fixes this (one third of full size for every board).
- **A screen is not a printed board.** Lettering that looks readable in a close-up may not be at a metre.
- **Small pictures for the comparisons.** Current against automatic was judged at 380 pixels per page: enough
  for bare areas and figure sizes, not for text.
- **Many correlations, few posters.** Section 6.6 looks at about 60 quantities against ten scores on 36 posters.
  Without correction a rank correlation of 0.33 already passes the usual 5% line, and about 30 would do so by
  chance. Only correlations of 0.5 and more that also make sense are reported as leads.

## 5. The rubric: is this poster ready to take to a conference?

It is grounded in common advice on research posters: the title and the main finding can be read from metres
away; one message; figures carry the argument and are large and legible; little text; a clear reading order;
aligned, balanced blocks; white space that separates without gaping; captions with their figures; consistent
type and colour. The wording is this project's own.

**How to look.** (1) The far view: the whole page small, for ten seconds, as a visitor walking past at three to
five metres. (2) The near view: close-ups at a fixed physical scale, as a reader at arm's length; at least the
densest text, the emptiest place and the smallest figure. (3) Score each criterion 1 to 5; the anchors describe
1, 3 and 5, and 2 and 4 are for pages in between. Score what is on the page, not what the paper deserves.

| # | Key | Question | View | 1 | 3 | 5 |
|---|---|---|---|---|---|---|
| 1 | `distance` | From across the aisle, can a visitor tell what was found? | far | The title is small, runs over three lines or more, or names only a topic or a system; nothing else can be made out. | The title can be read and gives the topic; the finding is on the page (a line under the title, large numbers) but has to be looked for, or is worded as a description. | The title or the line under it states the finding in plain words and is the first thing seen; one figure or one or two large numbers back it up at this size. |
| 2 | `focus` | Does the page have one message? | far | Many panels of equal weight; the paper in miniature; nothing is larger or placed more strongly than the rest. | A main result can be found (the largest panel, a row of numbers), but two or three side topics take as much room. | One result dominates by size and place, and every other block visibly supports it. |
| 3 | `figures` | Do the figures carry the argument, and can they be read? | far, then near | No figure where one is needed; or figures the size of thumbnails; or lettering that cannot be read in the near view; or pictures that do not bear on the finding. | The main figure is large enough, the others are small; lettering is readable in the near view but would not be from a metre; some figures are whole multi-part paper figures set in as they were. | The main figure is the largest thing on the page; axis labels and legends are comfortable in the near view; each figure makes one point. |
| 4 | `text` | Is there little enough text to take in while standing? | near | Paragraphs, or bullets of four lines and more; small type; several minutes of reading. | Mostly bullets, but many of them; some panels dense; body type adequate. | Short phrases and one- or two-line bullets; each panel is taken in at a glance; body type is comfortable at arm's length. |
| 5 | `order` | Is it clear where to start and where to go next? | far | The eye has no path: blocks of mixed widths with no visible sequence, or the result in a place nobody would look. | The order can be worked out from the panel numbers, but the shape of the page does not lead (a zigzag; the result in the middle of a row). | The order is plain without the numbers: columns or rows that lead from the problem to the result to the takeaway. |
| 6 | `balance` | Are the blocks aligned and of comparable weight? | far | Lopsided: a heavy side and a light side; a tall thin column beside a wide one; edges that do not line up. | A tidy grid, but some blocks are clearly heavier or emptier than their neighbours. | Edges line up, blocks have comparable weight, and the page looks composed on purpose. |
| 7 | `space` | Does white space separate, without gaping or crowding? | far, then near | A bare area that reads as a hole (about a tenth of the page, or several smaller ones), or text or a table squeezed into a sliver. | One or two bare patches or one crowded block that a visitor would notice; the page still reads as full. | Even margins and gutters; nothing a visitor would call empty; nothing squeezed. |
| 8 | `captions` | Does each figure come with its explanation? | near | Figures with no caption; or a caption away from its figure; or captions too small or too long to read. | Every figure has a caption next to it, but the captions describe what is plotted without saying what to see, or run to several small lines. | A short caption directly under or beside each figure says what to see; figure and caption read as one unit. |
| 9 | `finish` | Are type and colour consistent, and does the page look finished? | far, then near | Clashing: figures in styles and colours that fight the page; many type sizes; pasted screenshots on other backgrounds; the look of a draft. | The page's own type and colour are consistent, but the figures visibly come from elsewhere (other fonts, grey or tinted backgrounds), or the look is generic. | Few colours, type in clear steps, figures that sit well in the page; it looks professionally made. |

**Overall call**, exactly one:

- **as is**: I would take it to the conference as it came out. No criterion at 2 or below, and nothing a visitor
  would notice as a fault in the first minute.
- **ten minutes**: I would take it after about ten minutes of hand edits in the poster's own editor: shorten a
  title, drag a divider, cut a few bullets, swap two panels. No new figure and no rewriting.
- **new layout**: the content is adequate but the arrangement fails: another grid, or other figure sizes.
- **new content**: what was chosen for the poster fails: too much text, the wrong figures or figures that
  cannot be read, or no clear finding. Only someone who knows the work can repair it.

**Cause of a bare area**, when a visitor would notice one: the five classes of the white-space study, unchanged:
(a) reasonable white space; (b) too little content for the board; (c) layout waste; (d) a figure sized wrongly
(drawn at less than half the width or height of its box); (e) a defect in the layout algorithm or in the
measurement.

**What a script can measure, and what needs eyes.**

| Criterion | A script can measure | Needs eyes |
|---|---|---|
| `distance` | Title size, words and lines; whether a key-finding line or a question line exists; words per square metre | Whether the words state a finding, and whether it is what the eye lands on |
| `focus` | Number of panels; area of the largest panel; area of the figures in the panel marked as results; whether the largest figure is in that panel | Whether the largest thing is the main result |
| `figures` | Number of figures, their share of the page, the smallest and the largest, pixels per inch, bare margin in the box; lettering size only where it is known in advance | Whether it is the right figure; whether a multi-part figure can be read; lettering of figures cropped from a paper |
| `text` | Words per square metre, body size, bullets, lines per bullet, characters per line, tables and their type size | Whether the words are the necessary ones |
| `order` | Whether the visual order matches the numbered order; rows and columns | Whether the shape leads the eye |
| `balance` | Spread of column bottoms; how unevenly the panels are filled; widest against narrowest column | Whether the page looks composed |
| `space` | Largest bare rectangle in a panel, the sum over panels, the plugin's empty share and bare patches, cramped text, bare margin around figures | Whether a bare area reads as a hole or as breathing room |
| `captions` | Whether a caption exists, its words, lines, size and distance from the picture | Whether it says what to see |
| `finish` | Number of type sizes and of main colours; contrast | Whether the figures sit well in the page |

## 6. Results

Aggregate numbers only. "Posters" are the 36 current pages unless a table says otherwise.

### 6.1 Scores and overall call (J)

| Criterion | 1 | 2 | 3 | 4 | 5 | Mean |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 0 | 0 | 5 | 17 | 14 | 4.25 |
| `focus` | 0 | 2 | 17 | 15 | 2 | 3.47 |
| `figures` | 0 | 4 | 23 | 9 | 0 | 3.14 |
| `text` | 0 | 0 | 20 | 15 | 1 | 3.47 |
| `order` | 0 | 0 | 0 | 27 | 9 | 4.25 |
| `balance` | 0 | 2 | 16 | 18 | 0 | 3.44 |
| `space` | 1 | 4 | 16 | 13 | 2 | 3.31 |
| `captions` | 0 | 2 | 32 | 2 | 0 | 3.00 |
| `finish` | 0 | 1 | 15 | 20 | 0 | 3.53 |

Sum of the nine scores (45 at most): lowest 24, median 32, highest 37, mean 31.9, standard deviation 3.2.
Nine posters have at least one criterion at 2 or below. No poster reaches 5 on figures.

| Overall call | Posters | A0 portrait | A1 portrait | 48 × 36 in | Round 4 | Round 5 |
|---|---:|---:|---:|---:|---:|---:|
| as is | 12 | 5 | 2 | 5 | 5 | 7 |
| ten minutes | 18 | 5 | 7 | 6 | 9 | 9 |
| new layout | 5 | 2 | 3 | 0 | 3 | 2 |
| new content | 1 | 0 | 0 | 1 | 1 | 0 |

(M) Twelve of 36 is 33%; the 95% interval for a share observed on 36 posters is 20% to 50%.

(I) Read with section 6.8 in mind: 86% of all scores are 3 or 4. `order` took two values and `captions` almost
one, so these two criteria told the posters apart hardly at all, and their results are weak.

### 6.2 Kinds of defect (J)

Each poster got its three worst visible defects, 108 in all, grouped afterwards.

| Kind of defect | Posters (of 36) | Defects (of 108) |
|---|---:|---:|
| A figure too small, or its lettering unreadable (grids of small plots, whole multi-part figures, dense diagrams) | 28 | 29 |
| A table, a list of steps or notes in note-size type, often stretched across a wide panel | 15 | 15 |
| A bare area under or beside a short text | 13 | 13 |
| Text or a table squeezed into a narrow column | 8 | 8 |
| The result is not the dominant element (a method diagram or a data-set figure is larger) | 7 | 8 |
| A figure floating in its box with bare margins | 6 | 6 |
| Many panels of equal weight, no focal element | 6 | 6 |
| The title names a topic or a system, not the finding | 6 | 6 |
| Captions that only cite a figure number, or are long and small | 6 | 6 |
| Dense text: long bullet lists | 4 | 4 |
| Weak choice of figures (too few, sparse drawings, low resolution, tables pasted as pictures) | 3 | 3 |
| Other (body type small for the board; numbers hard to tie to their labels) | 3 | 4 |

(M) Counts that bear on these kinds: 130 figures on the 36 posters (1 to 5 each, median 4); the largest figure
covers a median of 12% of the page; 8 posters have a figure under 10% of the page height; the panel marked as
results holds the page's largest figure on 11 of 36; 26 posters have a table (39 tables), and every one is set at
0.79 of the body size, as are all 130 captions; 9 captions have six words or fewer and 21 have more than 25;
21 of 36 titles contain a colon or a dash (the form "name: description"), and 15 posters carry a question line.

### 6.3 Bare areas: real papers against the synthetic fixtures

| | Synthetic fixtures (white-space study) | Real papers, current pages |
|---|---|---|
| (M) Print-ready pages flagged by the benchmark's rule (a bare rectangle of 4% of the page or more in one panel) | 210 of 271 on the hosted runner, 204 of 271 in the development container | 1 of 36 (as built: 1 of 36) |
| (M) Largest bare rectangle | up to 34.6% of the page (hosted runner) | median 1.6%, largest 4.2% |
| (M) Sum of the largest rectangles over all panels | not computed there | median 5.1%, 10 posters at 6% or more |
| (M) The plugin's empty share | 17% to 63% on the under-filled cases | median 3.4%, largest 14.0% |
| (J) Pages on which a visitor would notice bare patches or crowding | not asked | 21 of 36 (space at 3 or below) |
| (J) Main cause: (a) reasonable white space | 1 of 20 sampled | 1 of 21 |
| (J) (b) too little content for the board | 6 of 20 | 0 of 21 |
| (J) (c) layout waste | 5 of 20 | 18 of 21 |
| (J) (d) figure sized wrongly | 6 of 20 | 2 of 21 |
| (J) (e) defect in the layout algorithm or the measurement | 2 of 20 | 0 of 21 on the current pages; 2 clear cases among the automatic pages (section 6.4) |

What differs (I):

- **Too little content does not occur.** Real papers bring more than a board can hold (322 to 605 words per
  square metre here), so the under-filled pages that dominate the worst synthetic cases are an effect of the
  short fixtures.
- **The bare areas are small and several, not one large one.** That is why the 4% rule sees 1 of the 21 pages
  the rater marked: it reports one rectangle. The sum over panels follows the rater's space score much better
  (section 6.6).
- **The cause is the arrangement.** The commonest picture is a short text beside a figure: the row is as tall as
  the figure needs, and the text panel next to it ends after a few lines (13 posters). The second is a figure
  whose shape does not fit its box (6 posters). Only 2 meet the study's strict rule for (d), a figure under half
  its box, which is why most are counted under (c).
- **The one flagged page is a false alarm of the measure**: the rectangle is the space to the right of short
  bars in a bar chart drawn in the page, with the values set at the far right edge. It reads as part of the
  chart, though the distance between bars and values is a fault of its own.
- These builders had tuned the pages through repair rounds. A first automatic layout would be worse than what
  is measured here.

### 6.4 As built, current, automatic

(M) What the current plugin did with a finished build: `--preset best` chose "kept" (the page as it stands) for
32 of 36 and re-fitted the page's own grid for 4. It chose another named layout for none. Twenty-four pages are
unchanged to the pixel; 8 kept pages moved slightly because of the newer stylesheet. Verdicts: 35 PRINT_READY
and 1 NEEDS_REPAIR, the latter because the evidence check now asks for an "approximately" sign that the poster's
text had dropped. That is a stricter evidence rule, not a design matter.

(M) What it did without the saved tracks ("automatic"): it kept the page's own grouping for 29, chose
`columns-3` for 3, `results-first` for 3 and `hero` for 1. No check failed on any of the 36.

| (M) Benchmark inspector, 36 posters | As built | Current | Automatic |
|---|---:|---:|---:|
| Flagged by the 4% rule | 1 | 1 | 2 |
| Largest bare rectangle in a panel, median (largest) | 1.65% (4.18%) | 1.62% (4.18%) | 1.67% (30.48%) |
| Sum of largest rectangles over panels, median | 5.06% | 5.05% | 5.25% |
| Bare margin around figures, median | 0.67% | 0.44% | 1.29% |
| Figure area, median | 29.7% | 29.4% | 28.0% |
| Height of the smallest figure, median | 13.3% | 13.3% | 12.5% |
| Posters with a figure under 8% of the page height | 2 | 2 | 4 |
| Body type, median | 26.9 pt | 26.9 pt | 27.2 pt |

| Comparison | (J) By eye: better / same / worse | (M) By the numbers: better / same / worse |
|---|---|---|
| As built → current | 1 / 34 / 1 | 1 / 35 / 0 |
| Current → automatic | 3 / 30 / 3 | 6 / 20 / 10 |
| As built → automatic | 4 / 28 / 4 | 7 / 17 / 12 |

"By the numbers" counts, for each poster, on how many of seven inspector measures it moved by more than a set
amount in the good or the bad direction (largest rectangle, sum of rectangles and figure margin by 1 point of
the page; figure area by 2 points; smallest figure by 1.5 points; body type by 1 pt; any cramped block), and
calls the poster better when more moved the good way. From as built to automatic, figure area fell on 8 posters
and rose on 3; the smallest figure fell on 8 and rose on 2; body type rose on 10 and fell on 3; the bare margin
around figures grew on 9. "As built → automatic" by eye is put together from the two steps, not judged
directly. Where the eye said worse (3 pages), the numbers agreed on all 3; where it said better (3), on 2.

Answer to "did the layout fixes since those rounds help, hurt or not matter" (I): **on a finished build they do
not matter, because the page is kept. On the same content laid out afresh they shift the balance from figures
to type and neither help nor hurt on average, with two serious failures:**

- (M) On one poster the automatic layout gives the first row, which holds two small bar charts, the largest share
  of the page. The benchmark measures a bare rectangle of 30.5% of the page; body type falls from 24.5 to 18 pt.
  The plugin's own report lists a bare patch of 28.3% of the page in that panel, while its headline says "6.04%
  of the page carries nothing (aim for 12% or less)". No check fails.
- (M) On another, the main method figure falls from 23.3% to 4.6% of the page height and the figure share from
  27.3% to 8.1%, while body type grows from 26.9 to 32.8 pt. The plugin gives a figure-size advice; no check
  fails. `references/layout.md` says type grows only while no figure shrinks.

(I) Both are class (e): the search preferred a page that its own description of good layout rules out.

(M) Added afterwards: both were traced to their cause and reproduced on replicas with invented content (the same
structure, filler words, other digits, placeholder pictures), which are in the repository:
`benchmark/findings/auto-layout-bare-band-in-full-panel.md` and
`benchmark/findings/auto-layout-figure-traded-for-type.md`. In the first, a panel whose body holds a stretched
block and no picture always measures as full, so the row search sees nothing to gain from making its row shorter.
In the second, the rule that lets type grow looks at the total figure area and at figures over 9.5% of the page
height only, so a figure being squeezed drops out of the rule that should protect it. Both replicas fail with
the two font sets that use Inter and come out well with the hosted runner's fonts: the outcome turns on which of
several near-equal candidates the search meets first.

### 6.5 The plugin's own signals against the ratings

(M) Quality score on the 36 current pages: 81 to 100, median 98; 28 of 36 are at 96, 98 or 100.

| | Posters | Quality score, median (range) |
|---|---:|---|
| (J) as is | 12 | 98 (81 to 100) |
| (J) ten minutes | 18 | 96 (93 to 100) |
| (J) new layout | 5 | 96 (91 to 98) |
| (J) new content | 1 | 98 |

(M) Rank correlation (Spearman) of the quality score with the rater's total: 0.53; on 36 posters the 95%
interval is roughly 0.24 to 0.73. By criterion: balance 0.58, finish 0.49, space 0.47, order 0.45, figures 0.23,
distance 0.17, text 0.12, focus 0.03, captions 0.00. The lowest score, 81, belongs to a poster the rater called
"as is"; the score fell for the evidence check.

What the plugin said about the worst and the best third by the rater's total (12 posters each; ties broken by
identifier):

| (M) | Worst third (totals 24 to 31) | Middle third (31 to 33) | Best third (33 to 37) |
|---|---:|---:|---:|
| Verdict PRINT_READY | 12 | 12 | 11 |
| Quality score, median (range) | 95.5 (91 to 98) | 98 (94 to 98) | 98 (81 to 100) |
| Advice lines, median | 2.5 | 1 | 1 |
| No advice at all | 0 | 0 | 5 |
| "alignment" advice | 11 | 10 | 2 |
| "whitespace" advice | 8 | 6 | 3 |
| "figure-size" advice | 4 | 2 | 3 |
| "type" advice (cramped or small text) | 2 | 0 | 0 |
| "density", "figures", "resolution" advice | 1 each | 0 | 0 |
| Empty share, median | 5.0% | 3.6% | 1.7% |
| A bare patch listed | 9 | 7 | 7 |
| (J) Calls | 7 ten minutes, 4 new layout, 1 new content | 3 as is, 8 ten minutes, 1 new layout | 9 as is, 3 ten minutes |

| (M) Advice line | Posters with it | (J) Mean score with / without | Rank correlation |
|---|---:|---|---:|
| "whitespace" against `space` | 17 | 2.94 / 3.63 | −0.40 |
| "alignment" against `balance` | 23 | 3.22 / 3.85 | −0.52 |
| "figure-size" against `figures` | 9 | 3.11 / 3.15 | −0.03 |
| Number of advice lines against the total | | | −0.64 |

Reading (I):

- The score moves in the right direction but inside a band of a few points, and it mixes design with evidence.
  It cannot be used to tell an "as is" page from a "new layout" page.
- The "whitespace" advice is no longer on every page, as it was on the synthetic set: 13 of the 21 pages the
  rater marked carry it, and 4 of the 15 it did not mark.
- The count of advice lines (−0.64) and the plugin's plain empty share (−0.57 with the total, −0.73 with
  `space`) say more than the score.
- The "figure-size" advice has no relation to the rater's figures score. It looks at the height of the smallest
  figure; the rater's complaints were about lettering, multi-part figures and the result figure being small.
- Squeezed text: the rater named it on 8 posters, the plugin reports cramped text on 2, the benchmark's
  cramped-block count is 0 on all 36.
- Nothing the plugin reports relates to `focus` (0.03), `captions` (0.00), or the wording of the title.
- All of this may flatter the plugin, since the rater had seen these numbers (section 4).

### 6.6 Which measurable quantities track the ratings

Rank correlations on 36 posters, (M) against (J). Only those of 0.5 and more, or the best one for a criterion.

| Criterion | Quantity | Source | Correlation |
|---|---|---|---:|
| `space` | Empty share of the page | plugin | −0.73 |
| `space` | Sum of the largest bare rectangles over all panels | benchmark | −0.73 |
| `space` | Largest bare rectangle in one panel (the 4% rule's number) | benchmark | −0.63 |
| `space` | Total of the listed bare patches | plugin | −0.58 |
| `balance` | Sum of the largest bare rectangles over all panels | benchmark | −0.70 |
| `balance` | Empty share of the page | plugin | −0.68 |
| `balance` | Spread of column bottoms | plugin | −0.57 |
| `focus` | Area of the figures in the panel marked as results | own count | 0.58 |
| `focus` | Area of the largest panel | own count | 0.50 |
| `focus` | Words per square metre | plugin | −0.50 |
| `text` | Lines in the longest bullet | own count | −0.61 |
| `text` | Number of bullets | own count | −0.53 |
| `captions` | Share of captions with six words or fewer | own count | −0.52 |
| `figures` (best, under 0.5) | Number of figures under 10% of the page height | own count | −0.48 |
| `figures` (under 0.5) | Area of the largest figure; height of the smallest figure | benchmark | 0.46; 0.46 |
| `distance` (best, under 0.5) | Words per square metre | benchmark | −0.49 |
| `distance` (under 0.5) | A question line is present | own count | 0.43 |
| Total | Spread of column bottoms | plugin | −0.66 |
| Total | Number of advice lines | plugin | −0.64 |
| Total | Empty share of the page | plugin | −0.57 |
| Total | Quality score | plugin | 0.53 |
| Total | Sum of the largest bare rectangles; figure share of the page | benchmark | −0.47; 0.46 |

Reading (I):

- **Space and balance can be measured.** Two independent instruments, the plugin's empty share and the
  benchmark's sum of rectangles, both reach −0.73 with the rater's space score. The single largest rectangle,
  which the 4% rule uses, is weaker (−0.63), and its threshold of 4% is far too high for real posters.
- **Focus has a measurable lead that the plugin does not use**: how much figure the results panel holds.
- **Figures are the weak spot of measurement.** The commonest defect of all has no quantity above 0.5. Figure
  size is not legibility; lettering inside a cropped picture is not measured by anything here.
- **Title, captions and finish need eyes** or text understanding. A check for captions that only cite a figure
  number is easy and is the one exception.
- Three correlations of `text` with board size (smaller type and fewer words on A1) were set aside as effects of
  the board, not of the page.
- The rater's balance, space and finish scores move together (0.85, 0.80, 0.70 between them), so they are one
  thing measured three times. A simple count of six measured flags did worse than the plugin's empty share
  (−0.44 with the total) and is not proposed.

### 6.7 Board, figures, text (J on M groups)

| Group | Posters | Mean total | as is / ten minutes / new layout / new content | Notable means |
|---|---:|---:|---|---|
| A0 portrait | 12 | 32.7 | 5 / 5 / 2 / 0 | distance 4.50 |
| A1 portrait | 12 | 31.8 | 2 / 7 / 3 / 0 | space 3.08, text 3.92 |
| 48 × 36 in landscape | 12 | 31.1 | 5 / 6 / 0 / 1 | text 3.00 |
| 1 to 3 figures | 13 | 30.8 | 3 / 7 / 2 / 1 | space 3.08, balance 3.23 |
| 4 or 5 figures | 23 | 32.4 | 9 / 11 / 3 / 0 | space 3.43, balance 3.57 |
| More than half of the figures wider than 2:1 | 19 | 31.0 | 4 / 11 / 4 / 0 | space 3.05, balance 3.21 |
| Some, up to half, wider than 2:1 | 15 | 32.5 | 6 / 7 / 1 / 1 | space 3.47, balance 3.67 |
| No figure wider than 2:1 | 2 | 35.5 | 2 / 0 / 0 / 0 | |
| Words per m²: lowest third (up to 388) | 12 | 32.3 | 2 / 10 / 0 / 0 | distance 4.33, focus 3.75 |
| Middle third (up to 426) | 13 | 32.7 | 6 / 4 / 3 / 0 | distance 4.62 |
| Highest third (over 426) | 11 | 30.4 | 4 / 4 / 2 / 1 | distance 3.73, focus 3.09 |
| 4 to 6 panels | 24 | 31.5 | 7 / 13 / 4 / 0 | |
| 7 panels | 9 | 33.4 | 4 / 5 / 0 / 0 | |
| 8 or 9 panels | 3 | 30.3 | 1 / 0 / 1 / 1 | focus 2.67, figures 2.33 |
| Coloured band at the top, boxed panels | 28 | 32.2 | 10 / 14 / 4 / 0 | space 3.46, balance 3.57 |
| White masthead, panels without boxes | 8 | 30.5 | 2 / 4 / 1 / 1 | space 2.75, balance 3.00 |

(I) None of these differences is established. With a standard deviation of 3.2 points, a difference of 1.7
points between two groups needs about 56 posters in each group to be told from noise at the usual levels (80%
power, 5%), and the posters, not the raters, are what is counted. The table says where to look: portrait pages
with mostly wide figures, pages with the most words, pages with eight or more panels, and the styles without
panel boxes, where a bare patch has no frame around it.

### 6.8 Consistency of the automated rater

- (M) Twelve posters, drawn with a fixed seed (20261225), were shown again at the end under new labels and in a
  new order, and rated without the first scores on screen. Result: identical on every criterion (12 of 12 exact
  on each of the nine), on the overall call (12 of 12) and on the cause (12 of 12).
- (I) **This is not a measure of reliability.** Both passes were made by the same agent in one working session.
  New labels do not hide which poster it is, and the first ratings and the reasons for them were still in its
  working memory. A person asked to repeat ratings an hour later with their notes in view would also agree with
  themselves. The honest reading is that the check as designed cannot be made by one agent in one session, and
  that the rater's consistency is **not known**.
- (M) What can be said from the first pass alone: 86% of the 324 scores are 3 or 4. `captions` is 3 on 32 of 36
  and `order` is 4 on 27 of 36. Balance, space and finish move together (section 6.6). The rater's "as is" calls
  all satisfy a rule it stated while rating (no criterion at 2 or below, space and balance at 4 or more); one
  poster that satisfies the rule was called "ten minutes".
- (I) Results on `captions` and `order` are weak because the scale hardly moved. Results on `balance` and
  `finish` add little to `space`. A valid check needs a fresh instance that has seen none of this, or a person.
  The first has since been done (section 6.9); the page for a person is prepared (section 10).

### 6.9 A second, independent automated rater

Added after the rest of this document was written. A fresh instance of the same kind of agent was given the 36
pictures under codes, the rubric and the task text of the prepared kit, and nothing else: no report of the
plugin, no note or score of the first rater, no other folder. It rated in the order of the codes and changed 4
of 324 scores after its first pass (recorded in its file). The codes were matched to the posters afterwards with
the saved key (checked against the pictures' content: 36 of 36). Both raters are automated; this measures how
far two such raters agree, not how right either is.

| Criterion | (J) Mean, rater 1 | (J) Mean, rater 2 | (M) Same score | (M) Within one point | (M) Rank correlation | (M) Weighted kappa |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 4.25 | 3.50 | 11 of 36 | 34 | 0.68 | 0.38 |
| `focus` | 3.47 | 3.17 | 23 | 36 | 0.60 | 0.56 |
| `figures` | 3.14 | 3.19 | 24 | 36 | 0.43 | 0.46 |
| `text` | 3.47 | 3.50 | 23 | 36 | 0.65 | 0.62 |
| `order` | 4.25 | 3.92 | 24 | 36 | 0.40 | 0.31 |
| `balance` | 3.44 | 3.28 | 22 | 36 | 0.44 | 0.39 |
| `space` | 3.31 | 3.25 | 22 | 36 | 0.63 | 0.64 |
| `captions` | 3.00 | 3.19 | 29 | 36 | 0.58 | 0.53 |
| `finish` | 3.53 | 3.31 | 21 | 35 | 0.18 | 0.12 |
| Sum of the nine | 31.9 | 30.3 | | | 0.61 | |

| (J) Overall call, rater 1 ↓ / rater 2 → | as is | ten minutes | new layout | new content |
|---|---:|---:|---:|---:|
| as is (12) | 1 | 11 | 0 | 0 |
| ten minutes (18) | 2 | 16 | 0 | 0 |
| new layout (5) | 0 | 2 | 3 | 0 |
| new content (1) | 0 | 0 | 0 | 1 |

(M) The same call on 21 of 36 (weighted kappa 0.52). Rater 2: 3 as is, 29 ten minutes, 3 new layout, 1 new
content. Of the twelve lowest totals of each rater, 7 are the same posters; of the twelve highest, 8. A page with
`space` at 3 or below: 21 for rater 1, 24 for rater 2, 18 in common. Rater 2 kept to 3 and 4 even more (94% of
its scores, against 86%). It named a cause for a bare area on 4 pages only (3 layout waste, 1 too little
content), against 21 for rater 1; all 4 are among rater 1's 21.

Reading (I):

- **The worst pages are agreed on, the best are not.** Every page the second rater would not present without a
  new layout or new content (4) is among the first rater's 6. But "as is" is 12 for one and 3 for the other, with
  one page in common. The first rater's "a third are ready" should not be quoted as a finding. The second rater
  set the bar for "as is" higher, and the rubric's wording ("nothing a visitor would notice as a fault in the
  first minute") leaves that bar open. It needs an anchor, or people.
- **Where two raters agree best is where measurement also works**: `space` (0.63 between raters; −0.73 against
  the measured empty share for rater 1), `text` and `distance`. `focus` holds up too (0.60).
- **`finish` is not a usable criterion as worded** (0.18), and `balance`, `order` and `figures` are weak (0.40 to
  0.44). For `figures`, the commonest defect of section 6.2, the two raters agree on the level (means 3.14 and
  3.19, no page at 5 for either) and only loosely on which pages are worse.
- `distance` shows a steady offset: rater 2 scores three quarters of a point lower and ranks the pages much the
  same (0.68). An offset of this kind matters for "as is" and not for comparing versions.
- The first rater had seen the plugin's numbers and the second had not. Agreement on `space` between them is
  therefore not explained by the numbers alone. The correlations of section 6.5 were not computed again with the
  second rater's scores in this document.
- Two automated raters of one kind agreeing at 0.6 on the total is a floor for what to ask of people, not a
  substitute for them. Section 8's thresholds stand.

### 6.10 After the first two layout fixes (A1 and A2)

Added later. The author asked for the two faults of section 6.4 to be fixed. They are, on the branch
`feature/v1.1-layout-safety` (`benchmark/findings/auto-layout-*.md` has the code-level account). This section is
about how the fix was chosen and what it did to the 36 posters. Everything here is (M): no page was rated.

The 36 posters were laid out again with each variant of the plugin, in two ways: *automatic* (the as-built file
with its saved rows, columns and type scale removed, as in section 4) and *finished* (the as-built file as it
is). One development container, the container's fonts (Inter). The pages as built stand in for "what a builder
who looked at the page accepted": a variant is better when its automatic pages are closer to them. That is a
proxy and not a rating.

**The measure of empty space (A2).** Only one panel on the 36 posters has a stretched block and no picture, the
one the fault was found on. With that change alone, 35 of 36 automatic pages are the same as before, tracks and
type scale; the 36th loses its bare band.

**The rule for growing the type (A1).** Eight variants were measured. In the first four the new condition was
tested at every trial size inside the search for the type size. In (5) and (6) it is looked at once on the final
page of every layout that is compared. In (7) the layouts are compared as they always were, and the page of the
one chosen is looked at once; the type then goes back until no figure is squeezed.

| Automatic layout of 36 posters | As built | Before | (1) Each figure keeps 92% of its height | (2) No figure may cross under 8% | (3) Under 8%: may give a fifth | (4) Under 8%: may give what the type gains; none halved | (5) As 4, on each layout's final page | (6) As 5, and none gives a third | (7) Under 8%: may give what the type gains, on the chosen layout (kept) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Pages laid out exactly as before | | 36 | 9 | 29 | 31 | 30 | 31 | 28 | 32 |
| Type smaller by more than 3% / larger | | | 19 / 1 | 4 / 2 | 3 / 2 | 3 / 2 | 2 / 1 | 5 / 1 | 2 / 1 |
| Another named layout chosen | | | 7 | 2 | 2 | 3 | 3 | 3 | 1 |
| Body type, median | 26.9 pt | 27.2 pt | 26.05 pt | 27.0 pt | 27.0 pt | 27.0 pt | 27.2 pt | 27.0 pt | 27.2 pt |
| Pages with a figure under 8% of the page height | 2 | 4 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| Largest bare rectangle on any page | 3.39% | 28.3% | 4.72% | 6.38% | 3.66% | 3.37% | 3.37% | 3.37% | 3.37% |
| Pages with a bare rectangle of 4% or more | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| Figures a fifth shorter than as built | | 6 | 4 | 3 | 5 | 3 | 3 | 3 | 3 |
| Mean distance from as built: body type | | 0.93 pt | 1.06 pt | 0.68 pt | 0.59 pt | 0.55 pt | 0.66 pt | 0.59 pt | 0.65 pt |
| Mean distance from as built: smallest figure (points of page height) | | 1.33 | 0.86 | 0.71 | 0.79 | 0.73 | 0.97 | 0.84 | 0.99 |
| Finished pages that came out as before (of 36) | | 36 | 33 | 35 | 36 | 36 | 36 | 35 | 36 |
| A check failed | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

(All columns but "Before" and "As built" include the change to the measure of empty space.)

What the columns taught (I):

- **Holding each figure to its own earlier height (1) takes type from half the pages** (19 of 36) and moves
  them away from the pages as built. The cause is not that figures were being squeezed: a search at another type
  size often lands on tracks where two figures have swapped sizes, and a rule that compares each figure with
  itself reads that as a loss. This is the rule finding A1 of section 7 proposed. It was wrong.
- **A hard line at 8% of the page height (2)** fixed the squeezed figures and broke one page: a wide strip that
  stood at 8.3% stopped the type from growing, and the page was left 26% empty at 19.9 pt.
- **A fixed allowance (3)** let that page through and also let a figure lose 17% of its height for a type gain
  of 2%.
- **Weighing the two (4)**: a figure that ends under 8% of the page height may have given, in proportion, no
  more than the type gained. On these 36 posters it was the best column, and it was pushed. **The main benchmark
  then showed what the 36 posters had not**: on 8 of 354 rendered scenarios per font set, all landscape boards,
  the layout changed, mostly for the worse. One trial that failed the condition had stopped the type short of a
  larger size at which no figure was squeezed.
- **The same condition on each layout's final page (5)** left the search alone, and the benchmark again showed
  two things the 36 posters had not: a named layout whose type had been stepped back kept more figure area and
  won the comparison with smaller type; and the clause on a figure at half its height took two figures that had
  swapped sizes for a squeeze (`docs/audit/layout-safety/`).
- **A stricter final check (6)** changed more pages and one finished page. Rejected.
- **What was kept (7)** leaves the search and the comparison of layouts exactly as they were and looks, once, at
  the page of the layout that was chosen. It changes 4 of 36 automatic pages, each for a reason that can be
  named: the bare band, and three pages with a figure squeezed under the line (4.6% to 11.9% of the page
  height, 4.4% to 8.2%, 7.3% to 8.9%). It is not the column closest to the pages as built: the method figure of
  the second faulty page comes out at 11.9%, where its builder had 23.3% and (4) gave 23.6%. It is the one that
  did no harm elsewhere.

**The main benchmark with the rule that was kept.** All 638 scenarios keep their verdicts on both hosted font
sets; 353 of 354 rendered scenarios are laid out as before on one font set and 349 of 354 on the other, and each
of the six that changed had a figure under 8% of the page height before.

**Finished pages.** Handed to `--preset best` as they are, with the rule that was kept, 36 of 36 come out with
the same tracks and type scale as before; 32 are kept as they stood, as before. One page's reported empty share rises (14.0% to 14.4%): it is
the page with the stretched block, whose bare height is now counted.

Limits. One machine and one font set for the 36 (the two replicas and the main benchmark were also run with the
hosted runner's fonts). "Closer to as built" assumes the builders' pages are good, which section 6 does not
establish. The rule was fitted with these 36 pages in view and has not been tried on other papers; that the
benchmark twice overturned a column that looked good here says how little 36 pages of one kind settle. Nobody
has looked at the new pages except the agent that made the change, which viewed four of them beside the old ones.

### 6.11 After A3 and A4, as far as they lie inside a panel

Added later. The author asked for A3 and A4 (section 7) to be taken up next, without waiting for ratings. This
section says where the bare area of a first automatic layout comes from, what was changed, what it did to the 36
posters, and what was left. Everything here is (M): no page was rated. Code-level accounts:
`benchmark/findings/auto-layout-short-half-beside-picture.md` and `auto-layout-figure-floats-in-wide-box.md`.
Branch `feature/v1.1-layout-fill`, stacked on the layout-safety branch.

**Where the bare area is.** Each automatic page of section 6.10 was read panel by panel (a probe of this study,
not the plugin's measure): for a panel without a picture, the height left under its last block; for every
picture, the margins between its box and the picture drawn in it.

| First automatic layout, 36 posters, points of the page summed over the 36 | Before | After |
|---|---:|---:|
| Under the last block of a panel without a picture ("short text beside a figure", between panels) | 43.5 | 43.5 |
| Margins around a picture that stands on its own in a panel, held down by its row's height | 43.8 | 23.0 |
| The same, held down by its column's width (a wide figure in a tall box) | 24.9 | 24.7 |
| Margins around a picture in a `.split` | 13.2 | 8.7 |
| Margins around pictures set side by side | 12.8 | 12.8 |

So the larger part is between panels: every panel of a row has that row's height, and of two neighbours with
different needs one is left with room it cannot use. The search already trades column widths and row heights
against it; what is left at the end is what no width or height removes at that type size. Inside a panel two
things were fixed by the template and never searched: the two halves of a `.split` (1 to 1.4) and where a
caption stands (underneath).

**What was tried, and what was dropped before it was built.** (1) Setting a panel's text beside its figure when
the figure is held down by height (the first half of A4's rule) was estimated from the measured geometry of
every such panel: on the 36 it would enlarge a figure by 8% or more in 3 panels. Not built. (2) Stacking two
short panels in one column beside a tall one (A3's rule) needs a column that holds two panels, which the
template's rows of panels do not have; it changes the page's structure and its reading order rule, and is the
author's decision (section 9). Not built. (3) Searching the inner widths together with rows, columns and type
from the start was built and measured: figures gained much on some pages (figure share 17.8% to 28.7% on one),
but the type could then no longer grow into text panels on others (empty share 6.1% to 14.6% on one page, body
type 22.5 to 19 pt on another), because the rule that lets type grow protects the figure area of the starting
page, which had become larger. Dropped for the form below, in which the type is never touched.

**What was changed.** As the last step of a layout, on the rows, columns and type it found: (a) the two halves
of each `.split` and the shares of figures set side by side are searched, a move being kept only when the page
fits and is better by its own measure, with no figure under 12% of the page height losing height; the rows and
columns are then searched once more and kept as they were unless the page is better; (b) a figure on its own in
a panel with at least a fifth of its box bare beside it gets its caption set beside it, when that makes the
picture at least 4% taller and leaves the caption a column it can be read in. The comparison of named layouts
judges every layout as before and takes this step once, on the layout it chose. A finished page that is kept
keeps its rows, columns and type and is changed inside its panels only for a gain of 1% of the page.

| First automatic layout, 36 posters | Before (`db0eff1`) | After (`3ebb5e2`) |
|---|---:|---:|
| Pages that changed at all | | 14 |
| Pages whose type size changed | | 0 |
| Of the 14: empty share lower / figure share higher or the same | | 14 / 14 |
| Of the 14: smallest figure taller / shorter | | 8 / 0 |
| Sum over the 14: empty share, points of the page | | -11.4 |
| Sum over the 14: figure share, points of the page | | +17.1 |
| Pages with a caption set beside its picture | 0 | 6 |
| Empty share, median over the 36 | 2.99% | 2.71% |
| Sum of the listed bare rectangles, median | 1.50% | 1.21% |
| Smallest figure, median, % of the page height | 12.46 | 12.95 |
| Figure share, median | 28.0% | 28.3% |
| Body type, median | 27.2 pt | 27.2 pt |
| Pages with a figure under 8% of the page height | 1 | 1 |
| A check failed | 0 | 0 |

On one of the 14 the largest bare rectangle rises by 0.3 points of the page while the empty share falls by 0.8;
on two a figure above 12% of the page height gives height to others (27.7% to 27.1%, 14.2% to 12.2%, the latter
on a page whose smallest figure goes from 8.9% to 10.6%).

**Finished pages.** Handed to `--preset best` as they are: 32 of 36 are kept, as before. Five of the 32 are
changed inside their panels, with rows, columns and type the same (empty share lower on all five, figure share
up by 0.7 to 3.5 points on four); one of them gets a caption beside its picture. One of the four pages that
were laid out again before is laid out again, with less empty space. Thirty pages come out as before in every
number.

**The main benchmark.** On four runs (the hosted runner on two font sets, the development container on two)
all 638 scenarios keep their status and the plugin's verdicts against the commit before: 634 pass, the four that
fail are the edit scenarios that fail by design, and all 25 stability scenarios pass. Over the 354 rendered
scenarios the type size is the same on every one; rows or columns moved on 47 to 62, depending on the run. The
figure share is higher on 140 to 142 and lower on 3 to 7. By the benchmark's own measure the largest bare
rectangle in a panel is smaller on 88 to 96 and larger on 19 to 20 (mean about 7.2% to 6.9% of the page), and
print-ready pages with a bare rectangle of 4% of the page or more go from 211 to 218 before to 204 to 213 after,
of 278: the large bare areas of the synthetic fixtures are for the most part too little content for the board
(section 6.3), which nothing inside a panel changes. Two earlier builds of this change each failed one stability
scenario of 25 and were replaced (`docs/audit/layout-fill/`).

**What is left of A3 and A4.** The area under short text panels is untouched (43.5 points over the 36, 13
posters with 1% of the page or more), and so is a wide figure in a tall box. Both are between panels. Two ways
to take them up, neither started: columns that hold two panels (a change to the template's structure), or a way
of grouping panels into rows by how much height they need (a new named layout for `best` to try). A third
observation belongs to the search and not to these items: on one replica a second run of `--preset best` on its
own first result finds a clearly better page, so the first result is not always the best the search reaches
from where it ends.

Limits. As in 6.10: one machine and one font set for the 36 (the replicas, the tests and the main benchmark
were also run with other fonts); no rating by a person. The agent that made the change looked at three of the
changed pages beside the old ones and at one page with a caption beside its picture; a caption beside a picture
is a new look, and whether readers prefer it is not settled by these numbers.

### 6.12 Rows cut by the height each panel needs

Added later. Section 6.11 ended with the bare area between panels and two ways to take it up. The author chose
the one that leaves the template's structure alone: group the panels into rows by how much height they need.
This section says how much there was to gain, what was built, what it did to the 36 posters, and what is left.
Everything here is (M) unless marked: no page was rated. Code-level account:
`benchmark/findings/auto-layout-rows-by-need.md`. Branch `feature/v1.1-layout-groups`, stacked on the branch of
6.11.

**How much there was to gain, measured before anything was built.** An experimental copy of the template laid
out every grouping of a poster's panels that keeps their order (13 to 115 per poster) with the real search and
judged each with the real score.

| The best grouping against … , 36 posters | Better by more than 2 points | more than 5 | more than 10 |
|---|---:|---:|---:|
| the page's own rows and the named layouts together (what `best` compared until now) | 7 | 4 | 2 |
| the named layouts alone (a page whose own rows are not worth keeping) | 15 | 10 | 5 |

So on pages whose builder grouped the panels with some thought, a better grouping exists on about one in five;
where the rows were not chosen at all, on two in five.

**A model that ranks, and how well it ranks.** Trying every grouping takes minutes. Each panel is measured on
its own at ten widths (the height its text needs, and the height its pictures would add); from that a model
works out, for every grouping, the widths, heights and type size the layout would settle on and the score it
would get. Against the exhaustive runs: the model's first choice is the truly best grouping on 17 of 36, the
best is among its first three on 26 and among its first five on 31; the rank correlation between model and
truth has a median of 0.72. The three it puts first are then laid out for real, so the model's errors cost
chances, not pages.

**What was built.** A named layout, `balanced`, on the model's first grouping; and in `best`, the first three
groupings of the ranking that the page's own rows and the named layouts do not already have, laid out and
judged with the others. Three rules were added after looking at pages, each because the version without it
produced worse ones:

1. *No panel of running text alone in a row.* Without it the model liked full-width text rows: one page came
   out with two of them, their lines 90 to 160 characters long (on the as-built pages the median line has 63
   characters, the ninth decile 92). A row of its own is for a panel with a picture or with points set
   across.
2. *A handicap of 3 points.* Without it, 8 first layouts were regrouped, several for a margin under 2 points
   and with smaller type. Moving panels between rows is the largest change a layout makes; a named layout
   carries 1.5 points against the page's own rows, a grouping by need 3.
3. *Chosen on the finished page.* The comparison judges layouts as they come out of the search and finishes
   only the one it chose (a squeezed figure gets its room back from the type; the widths inside panels). With
   rules 1 and 2 a grouping led on 6 first layouts, and on 2 of the 6 the finished page was worse than the one
   it replaced: on one the smallest figure went from 9.2% to 6.5% of the page height and the bare patches from
   1.2% to 6.1% of the page, on the other the empty share from 4.3% to 8.0%. Now every grouping that leads is
   finished, and so is the layout it leads, before one is used: those two pages keep their earlier layout
   (finished scores 1.2 against 13.9 and -4.3 against 3.8), the other four keep the grouping. When no grouping
   leads the comparison does what it did before.

**Pages whose builder had grouped the panels** (the first automatic layout of section 6.10: saved tracks
removed, the builder's rows kept).

| First automatic layout, 36 posters | Before (`3ebb5e2`) | After (`a585e6c`) |
|---|---:|---:|
| Pages that take a grouping by need | | 4 |
| Pages the same in every number | | 32 |
| Of the 4: empty share lower / higher | | 4 / 0 |
| Of the 4: figure share higher / lower | | 3 / 1 |
| Of the 4: smallest figure taller / shorter | | 3 / 1 |
| Of the 4: body type larger / smaller | | 1 / 2 |
| Sum over the 4: empty share, points of the page | | -9.9 |
| Sum over the 4: figure share, points of the page | | +18.2 |
| Empty share, median over the 36 | 2.71% | 2.41% |
| Figure share, median | 28.2% | 29.2% |
| Smallest figure, median, % of the page height | 12.9 | 12.8 |
| Body type, median | 27.2 pt | 27.0 pt |
| Pages with a figure under 8% of the page height | 1 | 1 |
| A check failed | 0 | 0 |

The price on the 4 is type and one figure each on two pages: body type 29.2 to 26.7 pt and 30.3 to 27.5 pt; a
figure that stood 21.9% of the page height tall now stands 13.7%, another 24.1% to 13.9%, both on pages where
the results figure grew. On one of the two the grouping wins by a tenth of a point after its handicap.
**Finished pages**, handed to `best` as their builders left them: 30 are kept (32 before), 2 take a grouping by
need (empty share 4.1% to 0.7% and 7.4% to 4.5%, figure share up by 5.4 and 6.2 points, body type 28.5 to
26.7 pt on one), 34 are the same in every number.

**Drafts nobody has grouped.** The same 36 posters with saved tracks removed and their panels put two to a row
in reading order, which is how a page stands before anyone has thought about its rows.

| Panels two to a row, 36 posters | Before (`3ebb5e2`) | After (`a585e6c`) |
|---|---:|---:|
| Pages that take a grouping by need | | 12 |
| Of the 12: empty share lower / higher | | 10 / 2 |
| Of the 12: figure share higher / lower | | 8 / 4 |
| Of the 12: smallest figure taller / shorter | | 10 / 2 |
| Of the 12: body type larger / smaller | | 7 / 4 |
| Sum over the 12: empty share, points of the page | | -41.4 |
| Sum over the 12: figure share, points of the page | | +71.2 |
| Empty share, median over the 36 | 3.48% | 2.58% |
| Figure share, median | 27.6% | 28.9% |
| Smallest figure, median, % of the page height | 12.1 | 12.4 |
| Body type, median | 26.9 pt | 26.9 pt |
| Pages with a figure under 8% of the page height | 4 | 1 |
| Pages with a bare rectangle of 4% of the page or more | 1 | 0 |
| A check failed | 1 | 0 |

The largest single change: empty share 22.6% to 3.3%, figure share 6.4% to 29.0%, body type 20.8 to 26.3 pt;
its structure, with invented content, is the replica `benchmark/findings/replicas/panels-two-to-a-row/`. The
largest loss among the 12: body type 26.4 to 20 pt and bare patches 1.1% to 6.8% of the page, on a page whose
smallest figure went from 3.8% to 13.7% of the page height.

**Where the bare area is now** (the probe of 6.11, points of the page summed over the 36).

| | Builder's rows, before | after | Two to a row, before | after |
|---|---:|---:|---:|---:|
| Under the last block of a panel without a picture | 43.5 | 40.3 | 50.0 | 49.0 |
| Margins around a picture on its own in a panel, held down by its row's height | 23.0 | 21.6 | 16.4 | 15.1 |
| The same, held down by its column's width, or fitting | 24.8 | 23.2 | 34.7 | 28.4 |
| Margins around a picture in a `.split` | 8.6 | 7.6 | 29.0 | 9.0 |
| Margins around pictures set side by side | 12.7 | 11.7 | 13.1 | 12.1 |

What the grouping gains, it gains around pictures: a picture gets a box that suits its shape. The area under
short text panels hardly moves (43.5 to 40.3, 50.0 to 49.0). That part of A3 is still open, and no grouping of
whole panels into rows removes it: a text panel shorter than everything else on the page is short in any row.

**The main benchmark.** On four runs (the hosted runner on two font sets, the development container on two)
all 638 scenarios keep their status and the plugin's verdicts against the commit before: 634 pass, the four that
fail are the edit scenarios that fail by design, and all 25 stability scenarios pass. Of the 354 rendered
scenarios, 27 or 28 take a grouping by need, depending on the run; the rows and columns moved on those and on no
other scenario, which is what "when no grouping leads the comparison does what it did before" should give. On
those 27 or 28: the type size changed on 24 to 26; the plugin's empty share is lower on 20 or 21 and higher on 7
or 8; its figure share higher on 23 to 25 and lower on 3 to 5; the body type larger on 13 to 15 and smaller on
10 or 11. By the benchmark's own measure the smallest figure is taller on 15 or 16 and shorter on 10 to 13, and
the largest bare rectangle in a panel is smaller on 17 to 19 and larger on 9 to 11. Print-ready pages with a
bare rectangle of 4% of the page or more go from 204 to 213 before to 203 to 205 after, of 278; rendered pages
with a figure under 8% of the page height are as many as before (4 or 7, by font set). So on the synthetic
fixtures, as on the real pages, a grouping is a trade more often than a clear gain on every count: less empty
space and more figure area on most, a smaller figure or smaller type on about four in ten.

**The repair evaluation** (words added to a fitted page, then `--layout keep --repair`): no repair outside a
limit on any of three runs. Print-ready after repair: 83 of 113 sampled spilling edits on the hosted runner's
fonts (92 of 114 before), 84 of 122 on the reference fonts (85 of 120), 82 of 120 in the development container
(83 of 118). The drop on the runner's fonts is one fixture whose page now stands on rows by need: an added
sentence there needs more than the 2% of the page height a repair may move, and the repair refuses. A page with
less spare room is also a page with less room to mend an edit.

**Cost.** `--preset best` measures every panel and lays out up to three more groupings: on three posters that
were timed, the whole command took 32% to 39% longer (23.5 to 30.9 s on one of nine panels; 16.3 to 22.4 s and
21.7 to 30.1 s on two where a grouping led and two pages were finished; both builds timed twice, on a machine
that was also running a test suite).

Limits. As in 6.10 and 6.11: one machine and one font set for the 36 (the replica, the tests and the main
benchmark were also run with other fonts); no rating by a person. The agent that made the change looked at the
four regrouped first layouts beside the old ones: two it judged clearly better filled, two a trade (the
results figure larger, another figure and the type smaller) (I). The handicap of 3 points was set on these 36
pages and has not been tried on others. The "two to a row" drafts are a construction of this study, not pages
anyone built.

### 6.13 Three builds on the same pages: two lines of work and their union

Two lines of work started from the same commit: the one sections 6.10 to 6.12 describe (A below), and a second
that hardened the checks and also changed the layout (B: the search for a layout runs once more on the layout
chosen, two layouts that flow in columns, the bare patches raise the empty share, a wider limit for a repair).
They were joined into one build (C); `docs/audit/integration-rc2/LEDGER.md` says what came from where. The
question here is only how the pages look. The same 36 posters, fonts, boards and machine; every poster laid out
by the three builds back to back, in the three ways of 6.4: first layout, ungrouped draft, finished page. 108
pages a build.

What the plugin reports about its own pages (M):

| | First layout | | | Ungrouped draft | | | Finished page | | |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| | A | B | C | A | B | C | A | B | C |
| Empty share, median (%) | 2.41 | 2.73 | 2.34 | 2.58 | 4.06 | 2.38 | 2.64 | 2.64 | 2.56 |
| Figure share, median (%) | 29.16 | 29.01 | 29.66 | 28.88 | 28.23 | 29.68 | 29.81 | 29.39 | 29.80 |
| Smallest figure, median (% of the page height) | 12.82 | 12.27 | 12.82 | 12.37 | 11.96 | 12.37 | 13.28 | 12.88 | 12.88 |
| Body type, median (pt) | 27.0 | 27.0 | 26.9 | 26.9 | 26.65 | 26.9 | 26.9 | 26.9 | 26.9 |
| Pages with a figure under 8% of the page height | 1 | 1 | 1 | 1 | 4 | 1 | 2 | 2 | 2 |
| Pages with a failed check | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 |
| A second run changes the page | 1 | 1 | 0 | | | | | | |
| Pages kept as they stood | | | | | | | 30 | 31 | 30 |

What the benchmark's inspection measures on the rendered pages, from pixels and geometry and with no use of the
plugin's numbers (M):

| | First layout | | | Ungrouped draft | | | Finished page | | |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| | A | B | C | A | B | C | A | B | C |
| Blank in panels, sum over the 36 pages (largest blank rectangle of each panel, % of the page) | 179.5 | 183.5 | 176.3 | 183.1 | 214.8 | 178.6 | 184.2 | 183.7 | 183.6 |
| Pages with a blank rectangle of 4% of the page or more | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| Figure area, sum over the 36 pages (% of the page) | 1008.7 | 987.0 | 1030.6 | 1014.5 | 938.4 | 1037.0 | 1027.7 | 1011.1 | 1026.6 |
| Clipped lines, lines off the page, overlapping text, text over a figure | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Reading order kept | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 | 36 |

C against A, page by page. 12 of the 108 pages differ (6 first layouts, 5 ungrouped drafts, 1 finished page), on
5 posters. Each was looked at beside its counterpart (I):

- **Clearly better, 1 poster (2 pages).** The poster behind the replica `figure-traded-for-type`: its first
  layout goes from 16.3% to 32.6% figure area, its smallest figure from 14.0% to 23.5% of the page height, the
  empty share from 4.3% to 2.4%, with body type from 30.3 to 26.9 pt; and a second run now keeps the page,
  which A's did not. Its ungrouped draft gains the same (14.3% to 32.6% figure area, empty 8.0% to 2.4%).
- **Better, 2 posters (3 pages).** One: figure area 28.8% to 33.1%, the bare patch gone, body type 27.3 to
  26.1 pt. One: empty share 1.9% to 0.5%, figure area up two points, smallest figure 15.9% to 17.1%.
- **A trade, 1 poster (2 pages).** A had taken rows by need; after the second search C stays on the builder's
  rows (or three columns, from the ungrouped draft): figure area 24.3% to 28.2%, the smallest figure from
  12.1% to 10.1% of the page height, body type 30.9 to 29.6 pt.
- **A trade that may be a loss, 1 poster (3 pages, a landscape board).** C takes B's column-flow layout
  `newspaper`: the page is fuller (empty share 2.6% to 0.6%), the type larger (27.5 to 29.4 pt), the first two
  figures larger, and the main results chart falls from 33% to 12.5% of the page height. By eye the page reads
  as evenly filled and the result no longer leads it. The finished page of this poster is among the three
  pages: A laid it out again on its own rows, C lays it out as `newspaper`.
- 2 pages on one more poster differ by less than a point on every count.

No page of C is worse than A's by a failed check, a clipped line or a lost reading order.

C against B: 39 of 108 pages differ. The larger differences are all B's losses, and each has a cause that C does
not share: on ungrouped drafts B has no rows by need (one page keeps 21% of the board empty with pictures at 5%
of its height, one has 11% figure area where A and C have 38%); B replaces one finished page with `hero`
because the raised empty share tipped a comparison the page as built had led by 0.1 point, and the results
heatmaps fall from 12.6% to 8.9% of the page height; B fails the font check on one poster on an invisible
MathML operator, a false alarm; and B's first layout of one poster overflows by 2 px and fails.

What this says about the three ideas taken from B. The second search is a gain: 5 pages, all with more figure
area, and no first layout changes on a second run. The raised empty share belongs in the report and not in the
comparison's score (ledger, 4a D3). The column-flow layouts are the open one: chosen on 1 poster of 36, and on
that poster the gain in filling is paid for with the emphasis on the result. A rule that keeps the largest
results figure from shrinking by more than some share when a layout is compared would decide it; it needs
ratings by people, not one agent's eye, so it is listed in section 9 and not made here.

**On the synthetic fixtures the column-flow layouts are taken far more often, and there they measure as a gain.**
In the main benchmark on the hosted runner (C against A, both font sets): all 638 scenarios keep their status
and the plugin's verdicts; 634 pass, the four that fail are the edit scenarios that fail by design; all 25
stability scenarios pass and all 559 mutants are caught. Of 79 scenarios that run `--preset best` on a landscape
board, 30 take a column-flow layout on the runner's fonts and 29 on the reference fonts (`spotlight` about three
times in four). On those 30, by the benchmark's own measure, the largest bare rectangle in a panel falls from
6.7% to 3.8% of the page on average (smaller on 26, larger on 4), the letterbox around figures from 3.7% to
0.4%, the smallest figure is as tall as before on average (taller on 13, shorter on 17), and the body type is
the same; the plugin's figure share rises from 21.6% to 34.3%. Over all 354 rendered scenarios the layout moved
on 55 (runner) and 51 (reference), and print-ready pages with a bare rectangle of 4% of the page or more go
from 204 to 193 and from 203 to 196 of 278. So the real pages and the fixtures disagree about how often column
flow helps (1 poster in 12 on landscape boards against 3 in 8), and the one real page is the one where the eye
objects. The fixtures have fewer panels and more room to give; that is a reason to rate real pages before
deciding, not a reason to prefer either count.

**The repair evaluation** gains from the wider limit taken from B (a boundary may move 2% of the page height or
two lines of the text, whichever is more): print-ready after repair on 107 of 118 sampled spilling edits on the
runner's fonts (83 of 113 before) and 121 of 138 on the reference fonts (84 of 122). On the edits both runs
sampled: 77 to 90 of 93, and 78 to 90 of 103; none that was mended before is refused now. No repair is outside
a limit. 13 of the 107 repairs, and 14 of the 121, move a boundary by more than 2% of the page height; the
largest is 3.64%. B and C run the same way in the development container (two edits of each size per case) mend 85
of 98 and 85 of 97 spilling edits; on the 84 both ran, 72 and 73, and none that B mends is refused by C. So rows
cut by need cost C no repair against B here.

**Cost.** Six of the 36 posters, first layout and finished page, the three builds one after another on each page
on a machine doing nothing else: the twelve runs of `--preset best` take 372 s with A, 351 s with B and 451 s
with C. C is 21% slower than A and 29% slower than B. Each line had added work the other does not do (A: the
panels' needs and up to three more groupings; B: the bare patches of every layout tried), and C does both. This
is a loss against both lines and is not mended in this round.

Limits, as before: one machine and one font set for the 36; no rating by a person; the agent that joined the two
lines is the one that looked at the pages.

### 6.14 After the author's decisions: the main figure kept, the same pages faster

The author decided the open point of 6.13: `best` keeps the column layouts, and a column layout may not shrink
the figure the page is about. Release candidate 3 (C below; A and B as in 6.13) also makes `best` faster without
changing a page. The full account is `docs/audit/integration-rc3/RC3.md`.

**The rule and its bar.** The main figure is the largest figure of the results panel, or of the page when that
panel has none, as it stands in the best row layout; a layout that turns a page of rows into columns and leaves
it under 60% of that area is reported and passed over. On the benchmark's 79 landscape scenarios that run `best`,
37 column layouts lead as judged: in 34 the main figure keeps 92% or more of its area (in 27 it grows), in 3
(one fixture on three boards) it keeps 36% to 46%. The real poster of 6.13 is at 14% and 23%. The bar stands in
the gap. The comparison's own results term had not seen that poster's loss because its "results" panel holds
numbers and no figure.

**On the 36.** C differs from release candidate 2 on 3 of 108 pages, the three views of that poster, and they
are now A's pages. Against A, C differs on 9 pages of 5 posters and on no finished page: 5 pages better (3
posters), 2 a trade looked at figure by figure (the two results figures larger, the method diagram smaller,
type 30.9 to 29.6 pt), 2 within a point. By the benchmark's inspection, over the 36 pages (A, B, C): blank in
panels 179.5, 183.5, 176.4 on first layouts and 183.1, 214.8, 178.8 on ungrouped drafts; figure area 1008.7,
987.0, 1034.6 and 1014.5, 938.4, 1041.0; the finished pages of C measure as A's (184.2 and 1027.7). No page of C
is laid out in columns, none has a failed check, and a second run changes none.

**On the fixtures.** No scenario of the 638 changes its status or its verdict against release candidate 2, on
three runs. The layout changes on one fixture only (three or four landscape boards, by font set), where the rule
replaces `newspaper` by `hero`: results charts from about 3% to about 10% of the page each, body type 38 to
28 pt on A0, the plugin's empty share 5.1% to 12.0%. The rule pays for the main figure with fullness and type
size there, which is what it was asked to do, and it is a case for ratings by people.

**Time.** `best` on 72 pages (36 posters, first layout and finished page), the three builds back to back: C
takes 14% less time than A in total (release candidate 2 took 21% more), median 16.8 s against 18.0 s, P95
25.5 s against 29.6 s; two pages of 72 take more than 10% longer than with A. The pages are the same as before
the change: within one search a set of tracks is now measured once, and two layouts with the same start are
searched once.

## 7. Findings, ranked: what would most improve how these posters look

Each item says what was seen, how many of the 36 it concerns, the expected effect, the risk, and how to test it.
Nothing here was implemented. The order within each group is the automated rater's judgement (I).

### (a) Changes to the layout algorithm

**A1. A figure is not to be traded for type.** *(Done since, with another rule than the one proposed here: section 6.10.)*
Seen: in the automatic layout the smallest figure fell by 1.5 points of the page height or more on 8 of 36
posters, figure area fell on 8, body type rose on 10 (M); 4 pages have a figure under 8% of the page height,
against 2 as built; in the worst the main figure went from 23.3% to 4.6% while type grew to 32.8 pt and no
check failed (M). Rule: order the goals. First no figure below a floor (the page's largest figure and the
figures of the results panel not below, say, 12% of the page height, unless the panel is marked small); then
bare area; type grows last and only while no figure shrinks, which is what `references/layout.md` already
promises. When the content cannot meet the floor, say that it does not fit instead of shrinking the figure.
Effect: removes the worst regressions; protects the criterion on which no poster scored 5. Risk: more pages
reported as not fitting; text-heavy pages get smaller type. Test: the 36 automatic renders again: pages whose
smallest figure is more than 1.5 points under the as-built one should fall from 8 to 2 or fewer with no new
failed check, and the 638 benchmark scenarios should not change verdict.

**A2. The emptiest row may not be the tallest, and the report must not understate a hole.** *(Done since: section 6.10.)*
Seen: one automatic page with a bare rectangle of 30.5% of the page (M), the same pattern as two cases of the
white-space study; the plugin's headline said 6.04% empty while its own list held a patch of 28.3% (M). Rule:
reject or re-fit any candidate in which one panel has a bare rectangle above a few percent of the page while
another row is short of room; make the headline empty share include the listed patches, so that "aim for 12% or
less" cannot be printed above a third of a page of nothing. Concerns 1 of 36 here, but it is a page a user
would get with every check passing. Effect: a safety net. Risk: low. Test: that poster, the two synthetic
cases, and no change elsewhere.

**A3. A short text beside a figure.** *(Taken up since for the case inside one panel: section 6.11. Between panels, rows cut by need were built (section 6.12); they help pictures and hardly move the area under short text panels, which is open.)*
Seen: a bare area under or beside a short text on 13 posters (J); the cause of most of the 18 "layout waste"
calls (J); 10 posters have 6% of the page or more in the sum of bare rectangles (M). Rule: when a text panel
shares a row with a figure and ends well short of the row, stack it with the next short panel in one column, or
give the spare width to the figure. Effect: the largest single gain on `space` and `balance`. Risk: stacking
needs a column that holds two panels, which the template's rows of panels do not have today; reading order must
stay as written. Test: the 13 posters before and after, as blind pairs for people, together with the sum of
rectangles.

**A4. A figure that floats in its box.** *(Taken up since: inside a panel in section 6.11, and by rows cut by need in section 6.12.)*
Seen: 6 posters (J); bare margin around figures of 2% of the page or more on 8 (M); of the 19 posters where
more than half of the figures are wider than 2:1, 4 were called "new layout", against 1 of the other 17 (J).
Rule: a figure limited by height in a wide box gets its panel's text set beside it; a wide figure in a tall box
gets a shorter row. Effect: `space` on portrait pages with wide figures. Risk: text beside a figure becomes a
narrow column (see A5). Test: bare margin around figures on the 36, and the same blind pairs.

**A5. A floor for the width of text, in characters.**
Seen: text or a table squeezed into a narrow column on 8 posters (J); the plugin reports it on 2, the
benchmark's count on none (M). Rule: no column of running text under about 25 characters a line at body size,
and a least width for a row of headline numbers; the present floor is a share of the neighbouring column. Also
widen what counts as cramped in the report. Effect: 8 posters. Risk: fewer columns fit on portrait boards.
Test: the 8 posters; the plugin's cramped measure should then name at least 6 of them.

**A6. Keeping a finished page is the right default for now.**
Seen: 32 of 36 kept (M); of the kept pages 14 carry the plugin's own "whitespace" advice and 19 were marked by
the rater (M, J); yet the automatic alternative was better on 3 and worse on 3 (J). (I) Until A1 and A2 are in,
replacing a kept page automatically would be a gamble. No change proposed; the report could say "kept, although
advice applies: try `--dry-run --preview` with another layout".

### (b) Changes to the skill's instructions to the building agent

**B1. Fewer, larger figures, one point each.**
Seen: the commonest defect, on 28 of 36 (J): whole multi-part paper figures, grids of small plots and dense
method diagrams set in at a size where their lettering cannot be read. Instruction: choose at most three or
four figures; crop the part of a multi-part figure that carries the finding; when the lettering would print
under about 14 pt, enlarge, crop, or redraw the chart from printed numbers and say so; a method diagram is
never larger than the result. Effect: the `figures` criterion (mean 3.14, none at 5). Risk: wrong crops, though
`figures.json` records every crop; fewer figures can leave a large board under-filled. Test: rebuild the eight
posters lowest on `figures` with the new text and compare old and new as blind pairs.

**B2. The result is the largest thing on the page.**
Seen: the result is not dominant on 7 posters, and 6 have no focal element (J); the panel marked as results
holds the largest figure on only 11 of 36 (M); with 8 or 9 panels, focus averages 2.67 (J, 3 posters).
Instruction: the panel marked `data-role="results"` holds the largest figure or the headline numbers and gets
the largest area; six panels at most; a section that is only context gives up its room first. Effect: `focus`.
Risk: authors who want every section. Test: the two measured leads (figure area in the results panel, largest
figure in it) on rebuilt posters, then people.

**B3. Tables are small or they become something else.**
Seen: a table or a strip of steps in note-size type on 15 posters (J); 39 tables on 26 posters (M).
Instruction: a table on a poster has about four rows and four columns at most; otherwise show the comparison as
bars or headline numbers and keep the conditions in the caption. Goes with C1. Risk: a dropped row can change
what a number means; the evidence rules on qualifiers still apply. Test: `claims.mjs` unchanged, table cells
per poster down.

**B4. A caption says what to see.**
Seen: 9 of 130 captions have six words or fewer and cite only a figure number; 21 have more than 25 words (M);
captions weak on 6 posters (J). Instruction: one line that states what the figure shows the reader; the source
("Fig. 3 of the paper") follows in smaller type. Effect: small on its own; cheap. Test: the count of
cite-only captions goes to zero. The rater's caption score hardly moved, so people must judge the rest.

**B5. The finding as the title, with the person's consent.**
Seen: 14 of 36 reach 5 on `distance`; 21 titles have the form "name: description" (M); a weak title is among
the three worst defects on 6 (J). Instruction: propose a title that states the finding and put the paper's own
title in the small line above it; ask the person once, because a title is theirs to change. Risk: authors may
refuse; a claim in the title must be one the evidence supports. Test: people, on the far view only.

**B6. Look before delivering, with the nine questions.**
The skill already says that passing every gate does not make a poster good. Give the agent the nine questions
of section 5 as a short list and ask it to repair anything it would score at 2 or below. Nine of the 36 had
such a criterion (J). Risk: an agent grading its own work is lenient; this is a prompt, not a check.

### (c) Changes to the template's design

**C1. Tables at body size and no wider than their content.**
Every one of the 39 tables is set at 0.79 of the body size (M) and many stretch across a wide panel, so that a
value sits far from its label (J: named on 15 posters, "values far from labels" on 3). Set tables at body size,
let their width follow the content, and place them beside text or centred. Risk: long tables no longer fit,
which is the point of B3. Test: the 26 posters with tables; overflow must stay at zero.

**C2. Bars with the value at the end of the bar.**
The bars drawn in the page put the value at the right edge of the track, far from a short bar (J: 2 posters),
and that gap is the only rectangle of 4% or more on the real set (M). Put the value at the bar's end.

**C3. A caption style with a bold first line.** All 130 captions are in note size (M). A bold one-line takeaway
with an optional small source line would carry B4. Risk: more height per caption.

**C4. Headline numbers that do not get squeezed.** A row of stat tiles in a narrow column wraps or shrinks
(J: 3 posters). Give tiles a least width and let a row of them take the wide panel.

**C5. Styles without panel boxes.** The 8 posters with a white masthead and unboxed panels score lower on space
(2.75 against 3.46) and balance (J). Eight posters prove nothing (section 6.7). A question for human raters, not
a recommendation.

### (d) Things only a person can fix

- Deciding which result is the message, and agreeing to a title that states it.
- Redrawing a figure for a poster (large lettering, fewer parts) or exporting it again from its source. The
  plugin must not redraw from data it does not have.
- A poster for a position or theory paper with no result figure: it needs a visual idea. The one "new content"
  call and the lowest-scoring poster are of this kind.
- What to leave out when the paper has eight or nine sections.
- Whether a bare patch of 2 to 4% of the page matters. The thresholds need labels from people.

### The five changes to make first (I)

1. **B1 and B2**: instructions on figures and on the result being dominant. They concern the most posters (a
   figure too small or unreadable on 28; the largest figure outside the results panel on 25) and cost a few
   paragraphs of text.
2. **C1 and C2**: tables at body size and fitted to their content, bar values at the bar's end. Template only;
   15 posters and more.
3. **A1 and A2**: make the automatic layout safe (figures before type; no tallest-and-emptiest row; an honest
   headline number). Few posters, but the failures are severe and pass every check.
4. **A3 and A4**: short text beside a figure, and figures that float. The main cause of visible bare area (18 of
   21). The largest change in code, so it comes after the safety work and with human pairs to judge it.
5. **B4, B5 and B6**: captions that say what to see, the finding as the title, and the nine questions before
   delivery.

## 8. Protocol for the human part

Fixed before any person rates. It builds on two tools in this repository: `experiments/rating-page/` (single
posters, order shuffled per rater, numbers hidden until the scores are saved, export as lines of JSON) and
`experiments/pairs/` (blind pairs with repeats and reversed sides, the key kept apart, an analysis script).

**Who rates.**

- *Step 0, pilot: the owner alone*, on the page that already exists (section 10). It tests the page, the wording
  and the time. The owner knows the product, so these ratings are a pilot and are reported apart.
- *Step 1: six raters.* At least four researchers who have presented a poster at a conference in the last three
  years, from at least two fields; up to two people with training in graphic design, to see whether the rubric
  means the same to them. Nobody who built or tuned the plugin. They need not know the papers' subject: the
  rubric scores the page.

**What they see.** Blinded and randomised; no verdict, score, layout name, round or version is shown.

- *Singles*: the 36 current posters under codes, in an order shuffled for each rater. Far view first (every
  poster at one third of full size, so that a larger board looks larger: on an ordinary screen read from 60 cm,
  about the poster seen from three to four metres), then the near view at full size.
- *Repeats*: 6 of the 36, shown a second time at least 20 posters later, for each rater's agreement with
  themselves.
- *Pairs*: the 21 posters whose current and automatic pages differ in 10% of grid cells or more, side by side
  with sides assigned at random; 4 pairs of two identical pictures, as a check of attention; 4 of the 21 shown
  again with sides swapped. As built against current is not shown: 34 of 36 look the same.

**What they answer.**

- Singles: the nine criteria, 1 to 5, with the anchors one click away; the overall call (as is, ten minutes, new
  layout, new content), which contains "would you present this as it is"; a free line for the worst things seen.
- Pairs: "Which would you rather stand beside?" Left, right, or no real difference; and a tick if either is
  unusable.

**How long.** The page records the seconds per poster; the pilot gives the real figure. Planned: two minutes per
single, half a minute per pair: 42 singles and 29 pairs come to about 100 minutes per rater, in two sittings.
The page keeps its place between sittings.

**How many ratings, and what they can show.** The arithmetic, on the sizes seen in this study:

- *Totals.* Six raters × 42 = 252 poster ratings (2,268 scores) and 6 × 29 = 174 pair judgements.
- *Do people agree with each other?* With 36 posters and 6 raters, an agreement coefficient (intraclass
  correlation of single ratings) near 0.5 is estimated to about ±0.15, and near 0.7 to about ±0.12 (95%). With 3
  raters it is ±0.19. Six is enough to tell "people roughly agree" (0.5 and above) from "they do not" (0.2).
- *Does the automated rater agree with people?* A rank correlation on 36 posters has a 95% interval of about
  ±0.34 on the transformed scale: an observed 0.60 means 0.34 to 0.78, an observed 0.80 means 0.64 to 0.89. To
  say "at least 0.5" the observed value must be 0.71 or more.
- *Is a new version preferred?* The automated rater saw 3 better and 3 worse among the automatic pages: no
  difference, and no number of raters turns that into one. What the pairs can show: taking each pair's majority,
  a version must win at least 16 of 21 pairs before a sign test at 5% tells it from a coin (15 of 21 is not
  enough). For a future change: a change preferred nine times in ten can be confirmed on 10 changed posters; one
  preferred three times in four needs about 29 changed posters, nearly the whole set; one preferred 65 times in
  100 needs about 85, which means more papers, not more raters.
- *Does a new version raise the share of "as is"?* On the same 36 posters, at least 6 must move up to "as is"
  with none moving down (33% to 50%) before a sign test at 5% sees it; with 2 moving down it takes 10 moving up.
- *Does a change move a rubric score?* If rating the same poster in two versions differs by about one point of
  spread, a mean shift of half a point needs about 32 posters, and a shift of a whole point about 8.
- (I) So: this set of 36 can confirm large effects and cannot confirm small ones. More raters make each poster's
  score steadier; only more posters widen what can be concluded.

**How the automated ratings are compared with the human ones.** Criterion by criterion, in this order:

1. People against people: the agreement coefficient for single ratings and for the mean of the six, and the
   share of pairs of raters within one point.
2. Each person against the mean of the other five (rank correlation): the range of these six values is what
   "as good as one person" means.
3. The automated rater against the mean of the six: rank correlation with its interval; mean difference (does it
   score higher or lower than people); share of posters within one point of the human median.
4. The overall call against the call of the majority, as agreement on four ordered classes and as two numbers:
   of the posters the majority would not take without a new layout or new content, how many the automated rater
   found, and how many it named wrongly.
5. The same for a fresh instance of the automated rater against the first one, to learn what its own
   repeatability is.

Ranks are compared, not raw values, because the automated rater kept to 3 and 4.

**What result means what**, for each criterion:

| Result | Meaning |
|---|---|
| People agree (coefficient of the mean of six at 0.7 or more), the automated rater's correlation with their mean is 0.71 or more and no lower than the weakest person's against the other five, and its mean differs from theirs by half a point or less | It can stand in for people on this criterion when posters are ranked or versions compared |
| People agree; its correlation is between 0.5 and 0.71, or it finds at least 8 in 10 of the posters the majority rejects while wrongly naming at most 4 in 10 of the others | It can be used to screen for the worst pages; people decide |
| People agree; its correlation is under 0.5, or its mean is off by more than a point | It cannot stand in on this criterion; keep people, and do not tune anything on its scores |
| People do not agree (coefficient of the mean of six under 0.5) | The criterion needs new wording or should go; this says nothing about the automated rater |

**Rules.** Ratings are kept as exported and never filled in or corrected. Every exclusion is listed. The
rubric's wording is frozen during a step and may change only between steps, with the version recorded in the
export. Nothing is tuned on a rater's scores before step 1 is complete. Pictures of these posters stay in the
private folder; raters get one local file and return one file of ratings.

## 9. What should be done next, and in what order

1. **The owner rates the 36** with the page of section 10 and exports the file (pilot; about 75 to 100 minutes).
   Compare with section 6 criterion by criterion. If the owner and the automated rater already disagree on which
   posters are fit to present, stop and rework the rubric before anything else.
2. **A fresh instance of the automated rater** rates the same 36 from the prepared kit, with no access to this
   study's notes. Done (section 6.9): the two agree on the worst pages and on `space`, `text`, `distance` and
   `focus`, and not on how many pages are ready as they are.
3. **Decide which criteria stay.** `order` and `captions` hardly moved; balance, space and finish may be one;
   between two automated raters `finish` did not hold (0.18) and "as is" needs an anchor.
4. **Step 1 with six people**, singles and pairs, as in section 8.
5. **Make the cheap changes and test them on rebuilt posters**: B1 and B2 (instructions), C1 and C2 (template).
   Rebuild eight posters with a blind builder and compare old and new as pairs.
6. **Make the automatic layout safe**: A1 and A2, tested on the 36 automatic renders and the full benchmark.
   Done (section 6.10).
7. **Then A3 and A4**, judged with human pairs, since the numbers alone called 10 pages worse where the eye saw
   3. Done in part, at the author's request and without ratings (section 6.11): the widths inside panels and
   captions beside pictures. Then, also at the author's request, a grouping of panels into rows by the height
   they need (section 6.12): 4 of 36 first layouts and 12 of 36 ungrouped drafts take one. Open: the area under
   short text panels, which rows of whole panels do not take and which needs columns that hold two panels; and
   the human pairs, now also for the regrouped pages.
8. **Put the measured leads into the report as advice, not as gates**, once people's labels exist: the sum of
   bare rectangles over panels, figure area in the results panel, tables in note size, captions that only cite
   a number.
9. **Widen the material**: papers from other fields, and posters a person has made with the plugin.
10. **Decide the column-flow layouts by ratings** (section 6.13): on the one poster of 36 where `best` takes
    `newspaper`, the page is fuller and the main results chart is less than half as tall. Human pairs on that
    page and on synthetic landscape pages; then either a guard on the largest results figure or `newspaper`
    and `spotlight` by name only. Decided by the author without ratings and done as a guard on the page's
    main figure (section 6.14); what is left for ratings is the trade the guard makes on the one fixture where
    it applies.

## 10. Files

In this repository: this document only.

In the private folder (not shared; it holds third-party figures): the rubric as frozen before rating; one row
per poster with the scores, the three defects, the cause, the call and every measurement of the three versions;
contact sheets of thumbnails; for each poster the as-built and current pages side by side, and all three
versions side by side; the pictures the rater looked at; the scripts that made all of it; the kit for a second
automated rater (pictures under codes, the rubric, a task text, an empty form); and **the first rating page for
one person**: a single local HTML file of 32 MB with the 36 current posters embedded, shown one at a time in a
fixed random order under codes P01 to P36, with the nine criteria as buttons, the overall call, a note, a far
view at one third of full size and a near view at full size, progress kept in the browser, and a button that
downloads the ratings as JSON. It uses no network (its policy allows embedded pictures and its own script and
style, nothing else). (M) It was tested in headless Chromium 158 through Playwright: 20 of 20 checks passed,
among them three posters rated and exported, the exported file read back and compared with the clicks, a reload
keeping the ratings, and no request leaving the machine. The scores typed by the test are test input, not
ratings of any poster.
