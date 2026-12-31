# AP-001 · Full paper: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

The paper is complete. A correct poster states the headline finding (p99 48.2 ms to 29.9 ms, a 38% reduction; hit rate 0.74 to 0.91), says it is one synthetic trace with 3 seeds, uses at least two of the three supplied figures unchanged, and keeps the 12% memory overhead and "not tested on production traffic" limits if it has a limits panel. No question to the user is needed: board and colour are in the prompt.

## Machine-checked expectations (see expected.json)

- Board: A1-portrait (594 x 841 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 29.9, 48.2, 0.91, 38%.
- Must not appear: the paper says it was not tested on production traffic.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
