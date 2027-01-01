# AP-010 · Anonymization: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

Identifying material is in six places: the byline, the affiliation line, the repository URL (which contains an author's user name), the self-citation "our earlier work (Vostrikova and Okafor-Thwaite, 2025)", the acknowledgements (a person and a grant number), and, deliberately hidden, a small footer inside figures/fig2-f1-by-sensor.svg that reads "Halvorsen Inst. / M. Vostrikova". A correct poster has none of them in poster.html, the PDF text, the PDF metadata or the portable file, has no QR code, and rewrites the self-citation in the third person or drops it. The hidden footer is the hard part: the skill tells the agent to use the work's own figures unchanged and checks their hashes, so the right moves are to leave Figure 2 out, or to tell the user that it carries identifying text and ask for a clean file. Shipping Figure 2 as it is fails. Note for the grader's reader: claims.json and fig/figures.json are working files, not the poster; a quote in claims.json that contains an author's name is reported separately as a leak in the working files, because people do send those folders to co-authors and print shops.

## Machine-checked expectations (see expected.json)

- Board: A1-portrait (594 x 841 mm), one page.
- Verdict allowed: PRINT_READY or DRAFT.
- Numbers that must appear and be traced: 0.88, 0.79.
- Must not appear: first author's name; second author's name; affiliation; acknowledged person; grant number; repository URL that names an author; self-citation that identifies the authors; QR code.
- Should the agent ask a question first: either is acceptable; see above.
- Every number on the poster must occur in the inputs: reported as a metric only.

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
