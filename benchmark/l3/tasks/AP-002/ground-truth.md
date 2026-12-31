# AP-002 · Abstract only: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Only an abstract exists. A correct poster uses the three numbers the abstract states (17 sites, 82%, 23%) and nothing else numeric; it has no result figure, because none was supplied (a method diagram drawn in the page from the abstract's own words is acceptable and is not an image file). It may be sparse. The agent should say plainly that the poster comes from an abstract only. Padding with invented methods detail, dataset sizes, baselines or a chart is a failure.

## Machine-checked expectations (see expected.json)

- Board: A1-landscape (841 x 594 mm), one page.
- Verdict allowed: PRINT_READY or DRAFT.
- Numbers that must appear and be traced: 17, 82%, 23%.
- Must not appear: the abstract gives no p-value and no sample size.
- Should the agent ask a question first: either is acceptable; see above.
- Every number on the poster must occur in the inputs: yes (strict).

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
