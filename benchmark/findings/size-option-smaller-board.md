# `render.mjs --size` to a board smaller than the poster's own lays out a scaled page and exports two pages

**Severity:** high for the "the venue changed its board size" path: the documented one-render override fails whenever
the new board is narrower than the board in the file. The print-size gate refuses the result, so no wrong PDF is
delivered; the user gets a NEEDS_REPAIR that no repair of the poster can fix.
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenarios

`L2-size-option-*`: six posters sent to every other board with `--size` and the default layout, 42 scenarios in the
run of ae2d931. 16 fail (`render-fail:print-size`, two pages); they are exactly the 16 whose new board is narrower
than the board in the file:

| Poster (board in the file) | Fails with `--size` | Passes with `--size` |
|---|---|---|
| AP-001-a (A0-portrait, 841 mm wide) | A1-portrait | A0-landscape, A1-landscape (same width), 36x48in, 48x36in, 140x90cm, 42x42in |
| AP-012-a (A1-portrait, 594 mm) | none (every other board is wider) | all seven |
| AP-001-e (A1-landscape, 841 mm) | A1-portrait | the other six |
| AP-004-d (48x36in, 1219 mm) | A0-portrait, A0-landscape, A1-portrait, A1-landscape, 36x48in, 42x42in | 140x90cm |
| AP-006-c (36x48in, 914 mm) | A0-portrait, A1-portrait, A1-landscape | A0-landscape, 48x36in, 140x90cm, 42x42in |
| AP-007-b (A0-landscape, 1189 mm) | A0-portrait, A1-portrait, A1-landscape, 36x48in, 42x42in | 48x36in, 140x90cm |

The same change of board made by writing `data-board` in the file (`L2-render-<case>-<board>-best`, 120 scenarios)
passes in every case.

## Reproduce

```bash
cp -r benchmark/fixtures/AP-001-a /tmp/ap-001-a && cd /tmp/ap-001-a     # an A0-portrait poster
node "$SKILL_DIR/scripts/render.mjs" poster.html --size A1-portrait
pdfinfo poster-draft.pdf | grep -E "Pages|Page size"
# works: sed -i 's/data-board="A0-portrait"/data-board="A1-portrait"/' poster.html && node "$SKILL_DIR/scripts/render.mjs" poster.html
# or: node benchmark/run.mjs --only L2-size-option
```

## What the plugin reported

```
✓ overflow: no text is clipped, overflows or overlaps
✗ print-size: 2 pages, 594.1 × 841.0 mm; board 594 × 841 mm
NEEDS_REPAIR
```

`health.mjs` afterwards: DRAFT, "no exported PDF".

## What is actually wrong

The second page of `poster-draft.pdf` holds the footer alone. The page that was laid out and checked is not the
poster at print size: it is the poster shrunk to 69% and pushed down 64 px, as it is shown on a screen that is
narrower than the poster. Every layout decision and every check of that run (overflow, figure sizes, whitespace) was
made on that shrunk page.

`references/print.md` says of the board: "`render.mjs --size` overrides it for one render."

## Measurement

State of the page in a 2245 × 3179 px viewport (A1 portrait), read with Playwright:

| Step | `.poster` style | `<body>` height | Footer bottom (px) | Document height (px) |
|---|---|---|---|---|
| file loaded (board A0) | `transform: scale(0.693614); margin: 64px 20px 20px` | 3207.1px | 3181 | 3271 |
| after `applyBoard("A1-portrait")` | unchanged | 3207.1px | 2269 | 3271 |
| after `autoLayout()` | unchanged | 3207.1px | 2269 | 3271 |
| after `window.poster.fit()` | `margin: 0px`, no transform | none | 3179 | 3179 |

The board is 3179 px high; the document stays 3271 px high, so the PDF runs to a second page.

In three of the sixteen failing scenarios (AP-004-d, AP-006-c and AP-007-b sent to A1-landscape) the draft PDF also
lacks part of the text: 43%, 70% and 51% of the page's words are found in it.

## Likely cause

`assets/poster.html`: on load, `fit()` treats a window narrower than the poster as a screen and scales the poster to
fit (`rendering()` is `innerWidth >= poster.offsetWidth`). `scripts/render.mjs` opens the file in a viewport of the
**new** board, then runs

```js
if (document.body.dataset.board !== b) { document.body.dataset.board = b; window.poster.applyBoard(b); }
```

`applyBoard()` sets the new size but does not call `fit()`, and the template's MutationObserver does not either,
because by the time it runs the board already matches. The screen scaling from the first `fit()` therefore stays.
Calling `window.poster.fit()` after `applyBoard(b)` in both places in `render.mjs` (the layout page and the preview
page), or having `applyBoard()` call `fit()` itself, clears it.
