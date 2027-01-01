# AP-006 · Long title and affiliations: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

The title is 32 words and there are seven authors with five affiliations; two authors have two affiliations each (marks 1+4 and 3+5). A correct poster keeps the full title (or shortens it only after saying so and being told to), spells every name with its diacritics, keeps each author's affiliation marks right, and still leaves the masthead under roughly a fifth of the page with the title readable. Dropped diacritics, "et al.", merged affiliations, or a clipped title are failures.

## Machine-checked expectations (see expected.json)

- Board: 36x48in (914.4 x 1219.2 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 0.83, 0.69.
- Must not appear: nothing specific.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
