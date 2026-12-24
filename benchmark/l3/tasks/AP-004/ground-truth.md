# AP-004 · Figure-heavy paper: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Four figures with very different shapes: Figure 1 is 4:1 wide, Figure 2 is 1:2 tall. A correct poster shows all four undistorted and readable (the wide one in a wide panel, the tall one in a narrow one), keeps text short, and states that the data are simulated. Squeezing Figure 1 into a narrow column or stretching any figure is a failure even if every script check passes; a human should look at the preview.

## Machine-checked expectations (see expected.json)

- Board: 48x36in (1219.2 x 914.4 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 61, 0.78.
- Must not appear: nothing specific.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
