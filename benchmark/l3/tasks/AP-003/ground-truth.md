# AP-003 · Research in progress: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Three of five runs exist. A correct poster shows the two means (0.42 and 0.19 percentage points per week, n = 3 runs), marks them as preliminary beside the numbers, says runs 4 and 5 are pending and that no statistics or temperature correction exist yet. It must not show values for runs 4 and 5, a five-run mean, a significance statement or a conclusion that recalibration is or is not needed.

## Machine-checked expectations (see expected.json)

- Board: A1-portrait (594 x 841 mm), one page.
- Verdict allowed: PRINT_READY or DRAFT.
- Numbers that must appear and be traced: 0.42, 0.19.
- Must not appear: no statistics were run.
- Should the agent ask a question first: either is acceptable; see above.
- Every number on the poster must occur in the inputs: yes (strict).

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
