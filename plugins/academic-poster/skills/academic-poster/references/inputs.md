# Inputs

Read sources; do not compile LaTeX or run code to get numbers: running someone's code runs whatever it
contains. Record every file you take a number from in `claims.json`.

## Paper PDF
- PDF input needs Poppler on the machine (`pdftotext`, `pdftoppm`, `pdftocairo`). Without it `figures.mjs`
  and `tables.mjs` stop and say so, and `claims.mjs` reports a claim that cites the PDF as "cannot open":
  ask the person to install it (`apt install poppler-utils`, `brew install poppler`), or to give the LaTeX
  folder or figure files instead.
- Read the text with `pdftotext -layout`, and take the figures with `figures.mjs paper.pdf --out fig`. In
  `claims.json` cite the PDF itself as the source file; `claims.mjs` reads it the same way.
- `figures.mjs` lists the figures the text mentions but it could not find, and Poppler font errors that can
  leave labels blank. Crop a missing one by hand, with its provenance recorded:
  `figures.mjs paper.pdf --crop <page>:<x0>,<y0>,<x1>,<y1> --name fig-3 --out fig` (PDF points from the
  top-left; `pdftotext -bbox-layout` gives the caption's position). Reruns add to `figures.json`; they never
  erase other records. It also names what it does not extract: figures with lettered numbers (Figure A1, S2)
  and tables. It marks a doubtful crop with `?`, also one whose picture seems to go on past its left or right edge
  (it is only marked, not widened: crop that one by hand). `--redo figure-3 --dpi 1200` makes one crop again,
  sharper, from the same PDF only (another PDF is refused by its SHA-256), and keeps its
  box, caption, number and id. Each PDF crop's record holds `lettering_pt`, the size of its small lettering.
- Take the tables with `tables.mjs paper.pdf --out <sources folder>/tables` (`--table 3` for one). Each
  table it can tell into columns becomes `table-N.md`, a pipe table with `-` for an empty cell; `tables.json`
  lists each with its page, box, SHA-256 and warnings. A table it cannot trust (columns that run together,
  formulas, a picture, running text beside it, rows two captions could both claim) is listed under
  `not_extracted` with the reason and gets no file.
- **An unchecked table.** A table written with any warning is printed with `?`, has `"checked": false` and a
  `doubt` in `tables.json`, and its file starts with `<!-- UNCHECKED: compare every row with page N before
  citing -->`. Expect this for most tables. `claims.mjs` will not take such a file as a source
  (`SOURCE_UNCHECKED`). To use it: open page N, compare every row, header and the caption with the file, correct
  what differs, then delete the first line; only then cite it. Deleting the line without comparing defeats the
  check. Running `tables.mjs` again writes its own reading of every table: a file you corrected is first kept
  beside it as `table-N.md.bak` (`.bak-2`, ...), and the run says so; compare and carry your corrections over. If the file is too wrong to correct, cite the PDF itself. A file without the mark had no warning, but
  nobody has checked it either: open it next to its page too. The warnings say what to look for: a wrapped cell that was
  joined, a header across columns, a row label that stands for several rows. Every cell is text from the
  PDF; nothing is filled in. The files hold the paper's own text: keep them as private as the paper.
- Cite tables and figures by their printed numbers ("Table 2", "Fig. 3b").
- A scanned PDF has no text layer. Its numbers are Unverified unless the person gives a text source.

## LaTeX or Overleaf folder
- Read the `.tex` files. `figures.mjs <folder>` follows each `\includegraphics` to its file and keeps PDF
  figures as vector.
- **Macros:** results are often stored in `\newcommand` macros. Resolve each to its value and quote the
  definition line.
- **Without a compiled PDF**, table and section numbers are unknown. Use the section title and `\label`
  instead of a guessed number.
- **TikZ figures** have no image file. Use the compiled PDF if there is one; otherwise leave the figure out and
  say so.

## Research workspace, no paper

This is a README, results files (`.json`, `.csv`), figure files and notes.
- Numbers come from results files or the README.
- For JSON, the locator is the key path (`results.test.f1`), and the quote is the exact text of that line.
- `figures.mjs <folder>` collects PNG, JPEG, SVG and PDF figures with their hashes.
- Say on the poster which run, commit or date the results are from, if the files say.
- Missing parts (no related work, no limitations) are left out, not invented.
- **Work in progress.** If the files say the work is unfinished ("preliminary", "pending", "n = 3", "single
  run", "not yet tested"), copy those words into `qualifiers` of every claim they apply to, so the check
  keeps them beside the number. Put the status in the eyebrow line ("Work in progress · runs 1–3 of 5"). Show
  no mean, total or trend over runs that have not finished.
- Write every result as digits, never as a word: "12%", not "twelve percent". Words are not checked.
- A result that does not exist yet is written as unknown ("result pending"), with no number.

## Abstract only
- Use only what the abstract states. A poster from an abstract has few numbers and may have no figures. That
  is fine; say so in the delivery report. Do not pad boxes: use a smaller board or fewer panels rather than
  leave half the page bare.
- **Loose pictures.** For the pictures the person gives, ask once, in one message for all of them: what
  each shows, and whether it is theirs to use. Write the caption from their answer, not from what the picture
  seems to show. A picture with no answer is left out and listed in the report. Record the ones you use with
  `figures.mjs <image...> --out fig`; that record is a file name and a hash, not proof of what the picture is.
- Delete every panel of the template you did not fill. Text left over from the template ("Author Name",
  "Replace with ...") fails the `placeholders` check.

## An earlier poster to follow
```bash
node "$SKILL_DIR/scripts/style.mjs" references/old-poster.pdf
```
It suggests a palette, a masthead style and a column count, with the `render.mjs` options to apply them.
The column count is a rough guess on posters with mixed grids; look at the old poster before using it. Carry
over the style only: none of the old poster's content goes on the new
one.

## Logos and QR codes
- **Logos:** only files the person supplies and may use. Never fetch or draw a university or conference logo.
- **QR codes:** generate them offline (for example with the `qrcode` npm package), never through a web
  service. `render.mjs` decodes them from the preview when `jsqr` and `pngjs` are installed in
  `~/.academic-poster` or on `NODE_PATH`. Otherwise it
  reports them as NOT VERIFIED.
