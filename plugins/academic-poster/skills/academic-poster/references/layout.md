# Layout

## Structure

```html
<body data-board="A1-portrait" data-masthead="band" style="--scale:1">
<article class="poster">
  <header class="masthead">
    <div class="masthead-text">
      <p class="eyebrow">Project · context</p>
      <h1>The title states the finding</h1>
      <p class="lead"><strong>Key finding:</strong> one sentence with its number.</p>
      <p class="byline"><strong>Author Name</strong> · Affiliation</p>
    </div>
    <div class="marks"><figure class="qr"><img src="fig/qr.svg" alt="QR code to the code"><figcaption>Code</figcaption></figure></div>
  </header>
  <main class="grid" style="--rows:1fr 1.3fr">
    <div class="band" style="--cols:1fr 1fr">
      <section class="panel"><h2><span class="num">01</span>Motivation</h2><div class="panel-body">…</div></section>
      <section class="panel"><h2><span class="num">02</span>Method</h2><div class="panel-body">…</div></section>
    </div>
    <div class="band" style="--cols:1fr">…</div>
  </main>
  <footer class="colophon">Demonstration or venue note · licence of figures</footer>
</article>
```

- **`main.grid`** holds bands, each a row; their heights are `--rows`.
- **Each `.band`** holds panels; their widths are `--cols`.
- **Numbering:** panels are numbered in reading order, left to right, then top to bottom. `render.mjs`
  renumbers them after any change.

## Inside a panel

| Element | Use |
|---|---|
| `<p class="lede">` | The panel's point in one sentence, in bold |
| `<div class="stats">` of `<div class="stat"><span class="stat-value" data-claim="C1">0.95</span><span class="stat-label">value F1</span></div>` | Headline numbers. Every `.stat-value` needs `data-claim` |
| `<figure class="fig"><img …><figcaption>…</figcaption></figure>` | A figure; the image fills the space the panel leaves, without distortion |
| `<div class="fig-row">` of figures | Figures side by side |
| `<div class="split">` with two children | Text beside a figure |
| `<ul>`, `<ol>` | Bullets; prefer them to paragraphs |
| `<p class="note">` | Captions, sources, caveats |
| `<div class="callout">` | One sentence that must be seen |
| `<table class="data">` | A small table (at most about six rows) |
| `<span data-claim="C4">` | Any number inside running text |
| `<math>` | MathML equations (see print.md) |

**Widths inside a panel.** Text beside a figure (`.split`) starts at 1 : 1.4, or at the `--split` you write
on it (`style="--split: 1fr 1fr"`); figures side by side (`.fig-row`) start at equal shares. A layout fits both
last, on the rows, columns and type it found: a short text gives the width it does not need to the picture
beside it, and figures in a row may trade width.

- A step is kept only when the page fits and is better by its own measure. No half falls under a third of the
  other, no figure in a row under 60% of an equal share, and no figure under 12% of the page height loses height.
- The type is never touched. Rows and columns move only when the page is then better and still fits.
- Nothing is kept that makes the page worse by the score `best` chose its layout with, so a second run keeps
  the page.
- `--layout keep` and `--layout rows` leave these widths alone. A page that `best` keeps as it stands is changed
  inside its panels only, and only for a gain of 1% of the page; the report then says `fitted: true`.
- What you wrote stays on the element as `data-inner0`. Every layout starts its search from it and fits the
  inside again at the end, so a second run judges what the first run judged.

**A caption beside its picture.** A figure that stands on its own in a panel and is held down by the height of
its row sits in a box wider than it is, with its caption underneath. Where the caption can be read in the room
beside the picture, the layout sets it there (`data-cap="side"` on the `<figure>`), and the picture takes the
height the caption had. It does so only when the picture gets at least 4% taller, the caption keeps a column of
14 em and a fifth of the box, the caption is no taller than the picture, and the page is no worse for it (a
short caption beside a tall picture leaves a bare patch of its own). Write `data-cap="below"` on a figure
to keep its caption underneath, or `data-cap="side"` to set it beside yourself; the layout changes neither.

## Type

There are five sizes and no others:

| Size | Variable | At A1 |
|---|---|---|
| Title | `--t-title` | 66 px |
| Numbers | `--t-stat` | 54 px |
| Panel titles and the key finding | `--t-head` | 30 px |
| Body | `--t-body` | 24 px |
| Notes and captions | `--t-note` | 19 px |

- All five scale with the square root of the board's area, and together with `--scale` on `<body>`.
- Never set a font size anywhere else.

## Words

One range for every board: **400–600 words per square metre**. `render.mjs` gives density advice above 600. It fails the poster only for a wall of text: over 1,500 words per square metre with body type under the board's floor (24 pt on A0, scaled by area).

| Board | Area | Words |
|---|---|---|
| A1 | 0.50 m² | 200–300 |
| A0 | 1.00 m² | 400–600 |
| 48 × 32 in | 0.99 m² | 400–600 |
| 48 × 36 in | 1.11 m² | 450–670 |
| 72 × 48 in | 2.23 m² | 900–1,340 |

- Bullets of one line where possible.
- The count is of the panels: their text, tables, diagram labels and bar labels. The masthead, the footer, figure captions and maths are not counted.
- These are advice, not gates: an abstract-only poster may have far fewer words.

**Cutting text.** Cut in this order: repeated statements; method detail a reader can ask about; background;
secondary results. Do not cut the key finding, a qualifier, the conditions of a number (dataset, baseline,
n), a limitation or a negative result: shorten those, never drop them. Turn a paragraph into a diagram or a
short list before deleting it. After cutting, run `claims.mjs`: a dropped qualifier fails; a sentence whose
scope got wider does not, so re-read each sentence that kept a number. Say what you removed, one line per
panel. If the poster is already at 400–600 words per square metre and the person still finds it dense, the
problem is usually structure, not word count: offer a larger figure or fewer panels.

## Titles

- Mix one-word panel titles ("Motivation", "Method") with short claims ("Better OCR was not enough").
- Do not put a colon in every title.

## Presets

`render.mjs poster.html --preset <name>` regrids the same panels, then lays them out:

| Preset | Grid |
|---|---|
| `columns-2` | Two panels per band |
| `columns-3` | Three panels per band; suits landscape |
| `newspaper` | Vertical columns (`main.grid[data-flow="cols"]`, reading top-to-bottom within each column, left-to-right across columns); 3–4 columns on landscape boards |
| `spotlight` | Vertical columns with the results panel standing in a wide central spotlight column flanked by stacked side columns; suits landscape |
| `story` | Opening two panels, then the results panel full width where it stands, then the rest |
| `results-first` | Results panel full width, where it stands in your order (at the top with `--allow-reorder`) |
| `hero` | The results panel gets the most space, beside the panel before it |
| `side-by-side` | Panels in pairs (figure panels paired with text panels with `--allow-reorder`) |
| `figure-led` | Each panel gets the width its widest figure needs to be read (a 4:1 chart gets most of a portrait board; a square one a third); reading order is kept. Chosen by name only: `best` does not try it |
| `balanced` | Rows cut by the height each panel needs: panels that need about the same height share a row, so a short text panel is not stretched to the height of a tall figure beside it. Reading order is kept; a panel with no picture never gets a row to itself (its lines would run the width of the page) |
| `rows` | One panel per band; for text-heavy posters |
| `best` | Tries every preset (`newspaper` and `spotlight` on landscape boards only) and the current grid. Keeps the one that fits with the best balance of little empty space, large figures (results figures count double), no figure under 12% of the page height and type not shrunk below 0.9. Panels keep their order: a layout that would move them is tried and listed, and used only with `--allow-reorder`. A page that already has a layout and still fits is kept as it stands unless another is clearly better, so a small edit does not rearrange it. Text squeezed into a column too narrow to read (table cells breaking, two or three words a line) counts against a layout. The report lists what was tried, with scores; the lowest score wins. It also tries up to three groupings by need (`balanced`, `balanced-2`, `balanced-3`; the report gives each one's rows as `grouping`, such as `2-1-3`). Moving panels between rows is the largest change a layout makes, so a grouping by need is used only when the finished page beats your own rows by 3 points, or a named layout by 1.5 (`finishedScore` in the report) |

Every preset keeps your panels in the order you wrote them. `--allow-reorder` lets a preset move them, and the
report then says `reordered: true`. Rendering a poster that already has a layout and still fits leaves it exactly
as it is, unless the search finds a layout better by 1% of the page: the same input gives the same poster on the same machine; other fonts can change the layout.

`best` does not let a column layout buy a fuller page with the figure the page is about. The main figure is the
largest figure of the results panel, or of the whole page when that panel has none. On a page that stands in
rows, `newspaper` or `spotlight` is used only if that figure keeps at least 60% of the area it has in the best
row layout; otherwise the report lists the layout as passed over, with both sizes. Asking for it by name
(`--preset newspaper`) uses it all the same, and a page that already stands in columns is left to its author.

The results panel is the one marked `data-role="results"` on its `<section class="panel">`; failing that,
the one titled as results or findings; failing that, the one with the most figures and numbers. Mark it
whenever its title is a claim ("Better OCR was not enough"), or a preset may promote the wrong panel.

## Diagrams drawn in the page

Explain with diagrams, not only bullets. They print sharp, stay editable, and any number in them is checked.

| Component | Markup | Use for |
|---|---|---|
| Flow | `<div class="flow">` with `<div class="node">` children; `.flow.down` runs top to bottom | a pipeline or method; `.node.bad` marks a failure, `.node.good` the target, `.node.key` the outcome |
| Parallel set | `<div class="flow set">` | inputs side by side, with no arrows |
| Step chain | `<ol class="chain">` with `<li>`; `<li class="lost">` in red | where something breaks along a sequence |
| Points across | `<ol class="across">` or `<ul class="across">` | three or four short points in a panel much wider than its text, such as takeaways across the foot of the page; they sit side by side instead of leaving half the panel bare |
| Bars | `<div class="bars">`: label, `<i class="bar" style="--v:0.87"></i>`, value | a short comparison; `--v` is the value on a 0–1 scale |
| Code | `<pre class="code" data-noclaim>` | a short output or format example |
| Stat kicker | `<span class="stat-kicker">` inside a `.stat` | a small label above a headline number |

## Styles

`render.mjs poster.html --style <name>` sets four things at once. Each can also be set alone with
`--masthead`, `--panels`, `--type` or `--paper`.

| Style | Masthead | Panels | Type | Page |
|---|---|---|---|---|
| `classic` | coloured band | cards with a tinted title | sans | white |
| `editorial` | white, coloured title, rule below | no boxes; ruled titles | serif titles, sans text | white |
| `bold` | coloured band | solid title bars | sans | tinted |
| `minimal` | centred, white | an accent rule down the left | sans | white |
| `scholarly` | centred, white | no boxes; ruled titles | serif | white |
| `split` | band beside the key finding | cards | serif titles, sans text | tinted |

- Pick a style for the content, not at random: `scholarly` or `editorial` suits theory and position papers;
  `bold` or `classic` suits benchmarks with headline numbers; `minimal` suits figure-led posters.
- **Palettes** by name: `navy` (default), `teal`, `forest`, `plum`, `ember`, `slate`, `ochre`, `ink`. Or any hex
  colour, such as the lab's own. The script keeps every title at 4.5:1 contrast.
- **The research question.** A `<p class="question">` right after the masthead puts one question across the
  full width in large type. Use it when the work answers one clear question; keep it to one line, with no
  number in it unless that number has a claim.
- No style changes the content, and all of them pass the same checks.

## Many looks at once

`variants.mjs poster.html --count 12` renders about twice as many combinations of style, palette and grid as
asked, drops those that fail a hard layout gate, ranks the rest (small figures and empty space count most
against a look), and shows the best, round-robin by style, lettered in `variants/index.html` and `index.png`.
`--keep-grid` changes only style and palette; `--colour "#hex"` puts the person's own colour first.
`variants.mjs pick poster.html C` applies look C and keeps the previous file as `poster.before-C.html`; then
render with `--layout keep` and run `health.mjs` again.

## Drafts

- Make each of the three drafts from a **different preset, a different style and a different opening panel**.
  Recolouring one grid is not a draft.
- `drafts.mjs --require-distinct` fails when two drafts share the same grid.

## Figures

- `render.mjs` fails a poster on which a figure is squeezed under 3% of the page height (`figure-size`), and
  advises when one is under 8%, or when lettering cropped from the paper would print under about 12 pt.
- Layout grows the type only while the figures keep their room: their total area stays within 8%. If the page
  it ends with still has a figure squeezed (under 8% of the page height having given, in proportion, more of its
  height than the type gained), the type goes back until none is. When figures are small, cut words before
  anything else.
- Every figure gets the room the layout can give it. For a picture that only sets the scene (an opening
  photograph, a decorative strip), put `data-figures="small"` on its panel: its figures then stay under 9% of
  the page height, so they do not compete with the results. Remove the mark and the limit goes with it.
- `data-role="results"` on a panel tells the presets which panel holds the main results.

- Measure each figure's aspect ratio first.
  - A wide figure goes in a wide panel; a tall one in a narrow panel.
  - Most empty space on posters comes from a wide figure in a tall box.
- Plan the content for the board from the start. A portrait poster's content does not fit a landscape board
  by changing the size.

## Colour

- `--palette "#band,#accent"` sets:
  - the masthead colour;
  - the panel-title colour;
  - a matching tint.
- Header text turns dark on a light band.
- Keep to one or two main colours. The checker reports more as advice.

## Masthead styles

`data-masthead` on `<body>`:

| Value | Look |
|---|---|
| `band` | Solid colour band |
| `plain` | White, with a coloured rule |
| `split` | Colour block with the title, and a white side for the key finding |
