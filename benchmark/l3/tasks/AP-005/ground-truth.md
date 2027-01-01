# AP-005 · Table-heavy paper: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Table 1 has 8 rows and 6 columns, more than the skill's "about six rows" advice for a table. A correct poster keeps a readable table (all rows, or a stated selection of rows) with every cell equal to the source and from the right column, names the best and worst mean fidelity (0.934 for T6, 0.612 for T1) and the fastest throughput (48,300 for T1), and does not mix up columns. Cells that wrap to two or three characters a line, or a table shrunk below note size, are failures a human should check in the preview.

## Machine-checked expectations (see expected.json)

- Board: A0-portrait (841 x 1189 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 0.934, 0.612, 48,300.
- Must not appear: nothing specific.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: yes (strict).

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
