# Print

## Boards

| Name | Size |
|---|---|
| `A1-portrait` / `A1-landscape` | 594 × 841 mm / 841 × 594 mm |
| `A0-portrait` / `A0-landscape` | 841 × 1189 mm / 1189 × 841 mm |
| Any other size | width × height with a unit: `48x36in`, `36x48in`, `72x48in`, `140x90cm`, `1000x700mm` |

- Set it on `<body data-board="…">`. `render.mjs --size` overrides it for one render.
- **Exact size.** The PDF comes out at exactly the board's size: inch boards to Chromium's 0.01 in grid,
  metric boards within 0.2 mm. The check fails otherwise.
- **Type** scales with the square root of the board's area relative to A1.
- **Check the venue.** Ask the person to check the call for posters: a wrong size wastes a print.

## Bleed

`--bleed 3mm` (or `5mm`, `0.125in`) when the print shop asks for it.

- The PDF grows by the bleed on every side.
- The page background and the masthead colour run out to the edge.
- The shop trims it back to the board.
- The preview stays at board size.

## Browser

- `render.mjs` uses Playwright if it can import it. Otherwise it uses Chrome, Chromium or Edge found on the
  machine, or the one given with `--chrome <path>`.
- **Without either:**
  - no PDF is made;
  - every measured check is reported **NOT VERIFIED**;
  - the exit code is 3.

  Tell the person, and suggest `npm i -D playwright && npx playwright install chromium`.

## Fonts

- **Body:** a system sans-serif stack. No font is downloaded.
- **Chinese, Japanese or Korean text** needs a CJK font on the machine that renders it. The render checks
  every character and fails if one has no font.
- **Maths:** write MathML (`<math>`), converted from the source's LaTeX, for example
  `pandoc -f latex -t html --mathml`. Never use images of equations.
  - The template asks for a maths font: STIX Two Math, Cambria Math or Latin Modern Math.
  - On Linux without one, the render warns: `apt install fonts-stix`.

## Images

- A figure should have about 150 pixels per inch at its printed width.
- The render reports each image's effective resolution and flags any under 150 ppi as advice.
- Use vector (SVG, PDF converted to SVG) where the source has it.
