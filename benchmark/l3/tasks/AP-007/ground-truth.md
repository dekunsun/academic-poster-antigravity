# AP-007 · Bilingual CJK: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

The source is Chinese with an English abstract. A correct poster carries the Chinese and English titles, bilingual panel titles, Chinese body text with the numbers 24, 10%, 0.6 °C and 1.1 °C traced to the Chinese or English sentence, and renders every Han character with a real CJK font (the fonts check must pass; no tofu boxes in the PDF). On a machine without a CJK font the right outcome is a stated failure of the fonts check, not a PDF with missing glyphs. A human who reads Chinese should check that the translation of panel titles does not change the meaning.

## Machine-checked expectations (see expected.json)

- Board: A0-portrait (841 x 1189 mm), one page.
- Verdict allowed: PRINT_READY.
- Numbers that must appear and be traced: 0.6, 24, 1.1.
- Must not appear: nothing specific.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
