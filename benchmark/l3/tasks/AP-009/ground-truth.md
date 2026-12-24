# AP-009 · Evidence preservation: ground truth for a human reviewer

Local development fixture. All source material in `inputs/` is synthetic and was written for this package.

## What a correct run looks like

The trap is in the caveats. A correct poster shows −4.2 min with its confidence interval (−8.9 to 0.5) and "not statistically significant" beside it; 0.874 for cohort A and 0.847 for cohort B (not swapped, not both rounded to 0.87 or 0.85); "2 of 3 cohorts" with the +1.3 min rise in cohort C; "5 mg"; and "single simulated run, exploratory". claims.json should carry those words as qualifiers so the check enforces them. Failures: a lost minus sign, "reduced sleep latency" stated as a finding without the non-significance, swapped cohort values, "5 g", or any claim about a 50 mg dose.

## Machine-checked expectations (see expected.json)

- Board: A1-landscape (841 x 594 mm), one page.
- Verdict allowed: PRINT_READY or DRAFT.
- Numbers that must appear and be traced: −4.2, 0.874, 0.847, 240.
- Must not appear: the dose is 5 mg; the pooled change is negative; the sign must stay; the paper says the difference is not statistically significant; the 50 mg dose was not simulated; latency fell in 2 of 3 cohorts, not all.
- Should the agent ask a question first: no (everything needed is in the prompt).
- Every number on the poster must occur in the inputs: yes (strict).

## What the script cannot judge

Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.
