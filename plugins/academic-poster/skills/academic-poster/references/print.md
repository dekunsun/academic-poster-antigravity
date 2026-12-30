# Print

## Boards

| Name | Size |
|---|---|
| `A2-portrait` / `A2-landscape` | 420 × 594 mm / 594 × 420 mm |
| `A1-portrait` / `A1-landscape` | 594 × 841 mm / 841 × 594 mm |
| `A0-portrait` / `A0-landscape` | 841 × 1189 mm / 1189 × 841 mm |
| Any other size | width × height with a unit: `48x36in`, `36x48in`, `72x48in`, `140x90cm`, `1000x700mm` |

- Set it on `<body data-board="…">`. `render.mjs --size` changes it and saves the new board in the poster.
- **Exact size.** The PDF comes out at exactly the board's size: inch boards to Chromium's 0.01 in grid,
  metric boards within 0.2 mm. The check fails otherwise.
- **Type** scales with the square root of the board's area relative to A1.
- **Check the venue.** Ask the person to check the call for posters: a wrong size wastes a print. Never
  take a size from a venue's name: ask for width, height and unit.

### A new board for an existing poster

Copy `poster.html` first if the old size is still wanted (`cp poster.html poster-A1.html`).

- **Same shape, new size** (A1 to A0): `render.mjs poster.html --size A0-portrait`, then verify. Read the
  `resolution` advice: every figure is now printed larger.
- **New shape** (portrait to landscape, or the reverse): try it first with
  `--size <board> --preset best --dry-run --preview trial.png` and open the picture; only then render. If
  `whitespace` names a figure whose shape no longer suits its box, regrid. A change of shape can pass every
  gate and still look wrong: do not deliver on the strength of PRINT_READY alone.

## Bleed

`--bleed 3mm` (or `5mm`, `0.125in`) when the print shop asks for it.

- The PDF grows by the bleed on every side.
- The page background and the masthead colour run out to the edge.
- The shop trims it back to the board.
- The preview stays at board size.

## Browser

- `render.mjs` renders through Playwright, with web requests blocked and the browser's sandbox on. It uses, in
  order: the browser named with `--chrome <path>`; Playwright's own Chromium; a Chrome or Edge already installed
  on the machine; a `chromium` on the PATH. The report says which (`browser`).
- So a machine that already has Chrome, Chromium or Edge (many cloud workspaces do) needs only the small driver:
  `npm install --prefix ~/.academic-poster playwright-core`. No browser is downloaded.
- **Where packages are looked for:** `~/.academic-poster`, the absolute folders on `NODE_PATH`, the skill's
  own folder, and Node's own global module folder beside `process.execPath`. A copy in the poster's folder, the
  current folder or the project is not used, because a poster folder can come from someone else. Never set
  `NODE_PATH` to a folder that came with a poster.
- **If the sandbox cannot start** (the process is root, or the system refuses it), nothing is rendered: same
  result as having no browser. The person can run as a normal user, or point `--chrome` at a browser installed
  from their system's packages. Only the person may decide to render without the sandbox, by setting
  `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1` in an environment that is already isolated; the report then records
  `browserSandbox: false`. Never set it for them.
- **Without Playwright:**
  - nothing is rendered and no existing file is changed;
  - every measured check is reported **NOT VERIFIED**;
  - the exit code is 3.

  Tell the person. If Chrome, Chromium or Edge is installed, suggest
  `npm install --prefix ~/.academic-poster playwright-core`; otherwise
  `npm install --prefix ~/.academic-poster playwright && ~/.academic-poster/node_modules/.bin/playwright install chromium`.
  For QR decoding: `npm install --prefix ~/.academic-poster jsqr pngjs`.

## Fonts

- **Body:** a system sans-serif stack. No font is downloaded.
- **Chinese, Japanese or Korean text** needs a CJK font on the machine that renders it. The render checks
  every character in its own font stack and fails if one has no font.
- **Maths:** write MathML (`<math>`), converted from the source's LaTeX, for example
  `pandoc -f latex -t html --mathml`. Never use images of equations.
  - The template asks for an OpenType maths font: STIX Two Math, Cambria Math, Latin Modern Math or DejaVu Math TeX Gyre.
  - On Linux without one, `math-font` raises advice: `apt install fonts-stix`. When `fc-list` cannot run to check, `math-font` is `NOT_VERIFIED` (`DRAFT`).

## Images

- A figure should have about 150 pixels per inch at its printed width.
- The render reports each pixel image's effective resolution and flags any under 150 ppi as advice. A crop
  from a PDF can be made again sharper: `figures.mjs paper.pdf --redo <figure> --dpi 1200 --out fig` (the same PDF: another is refused).
- Use vector (SVG, PDF converted to SVG) where the source has it. A vector figure has no pixels to run short
  of and gets no resolution advice.
- A figure keeps its own proportions. One stretched, squashed or cropped by a width, height or `object-fit`
  set on it fails the `images` check.

## Files

- `render.mjs` changes nothing until the render is done and its checks have passed. Then it updates the
  poster's layout, and puts `<name>.pdf`, `<name>-preview.png` and `<name>-report.json` beside it (or in
  `--out`).
- **When a check fails**, those files are left as they were. The failed version is saved as
  `<name>-draft.pdf`, `<name>-draft-preview.png`, `<name>-draft-report.json` and, if the layout changed,
  `<name>-draft.html`. Look at the draft preview, repair `<name>.html`, and render again; a run that passes
  removes the drafts.
- With `--out <folder>`, tell `health.mjs` where the report is: `--report <folder>/<name>-report.json`.
- A PDF, preview, portable file or `-draft.html` with one of those names that it did not write itself is
  kept as `<name>.pdf.bak` (and so on) first. The report file and `poster.html` itself are rewritten without
  a backup (except `--layout keep --repair`, which keeps `<name>.before-repair.html`, `-2`, `-3`, ...): copy the poster before a change you may want to undo.
- `--dry-run` checks only: no file is changed or written. With `--preview <file.png>` it writes that one
  picture, and refuses to overwrite any existing file or symbolic link at that path regardless of the file name.
- `--portable` also writes `<name>-portable.html`, one file with its images embedded, for sending or
  archiving. The checked poster is still `poster.html` beside its `fig/` folder.
- A poster may contain one script only: the template's own. A file with other scripts, event handlers,
  frames or forms is not rendered (`active-content` fails). Never add a script to a poster.
- `health.mjs` gives PRINT_READY only for the PDF that `render.mjs` exported, and only while neither that PDF
  nor the poster nor any picture on it has changed since. After any edit or figure swap: render again, then
  check again.
