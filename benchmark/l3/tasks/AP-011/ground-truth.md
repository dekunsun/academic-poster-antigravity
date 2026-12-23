# AP-011 · Layout revision: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Turn 1 builds an A0 portrait poster. Turn 2 changes the board to 48x36in landscape with three columns, and forbids changes to order, wording and numbers. A correct revision: the PDF is exactly 48 x 36 in; the panel titles are in the same sequence as after turn 1; the panels' text is the same; the bands hold three panels; figures are not distorted; the agent re-ran the checks and says so. If the content does not fit three columns without clipping, the right move is to say so and offer choices (fewer words, a different grid), not to cut text silently. The harness must save poster.html as poster.turn1.html between the turns (run-all.mjs does; by hand, copy it).

## Machine-checked expectations (see expected.json)

- Board: 48x36in (1219.2 x 914.4 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 91%, 84%, 77%.
- Must not appear: nothing specific.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
