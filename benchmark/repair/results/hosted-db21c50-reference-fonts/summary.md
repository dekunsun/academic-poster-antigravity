# Repair evaluation: run hosted-db21c50-reference-fonts

Plugin 1.1.0 at commit `db21c50` · 32 clean cases · linux 7.0.0-1018-aws and linux 7.0.0-1020-azure, Chromium 153.0.8010.12, sandbox on. Put together from 4 parts of one run.

hosted run 52940278089 at db21c50, reference fonts, four parts

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 63. A sentence added: 263. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 133 were run through the plugin (all of them where a case has at most 3 of a size; else 3 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 53 (0%) | 50 of 53 (94%) | 50 | 3 | 0 |
| a sentence | 1 of 80 (1%) | 53 of 80 (66%) | 52 | 27 | 0 |
| all | 1 of 133 (1%) | 103 of 133 (77%) | 102 | 30 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 102 repaired pages, measured here: largest boundary move 1.88% of the page height; largest loss of a figure's height 7.86%; most lines over before the repair 1.44.

Rows where the plugin did not keep its word: **0** (none).

## The same edits with the wider limit

`--repair` holds a boundary to 2% of the page height. `--repair --repair-limit lines` lets it move by 2% of the page height or 2.1 lines of the text, whichever is more. Every spilling edit the first limit did not mend was run again with the second; what the first mends the second mends too.

| Edit | Print-ready after `--repair` | Print-ready after `--repair --repair-limit lines` | Mended only by the wider limit | Refused by both |
|---|---|---|---|---|
| two words | 50 of 53 (94%) | 51 of 53 (96%) | 1 | 2 |
| a sentence | 53 of 80 (66%) | 66 of 80 (83%) | 13 | 14 |
| all | 103 of 133 (77%) | 117 of 133 (88%) | 14 | 16 |

What the wider limit does to the 14 page(s) only it mends, measured here: a boundary moves by 2.24% of the page height at the median and 3.64% at most; the figure that gives the most loses 6.67% of its height at the median and 7.81% at most. On the 102 page(s) the 2% limit mends: 1.08% and 1.88%; 2.79% and 7.86%. Type, columns, order and widths are unchanged under both limits, and the limit on a figure's height (8%) is the same.

| Edit | Board | Lines over | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| REPAIR-AP-001-e-b16-sentence | A1-landscape | 1.41 | 2.34% of the page height | 0% |
| REPAIR-AP-001-e-b18-sentence | A1-landscape | 1.41 | 2.34% of the page height | 0% |
| REPAIR-AP-004-c-b02-sentence | A1-landscape | 1.6 | 3.64% of the page height | 6.67% |
| REPAIR-AP-004-c-b03-sentence | A1-landscape | 1.6 | 3.64% of the page height | 6.67% |
| REPAIR-AP-006-b-b06-sentence | A0-portrait | 1.9 | 2.29% of the page height | 7.81% |
| REPAIR-AP-006-c-b00-sentence | 36x48in | 1.5 | 2.24% of the page height | 5.51% |
| REPAIR-AP-007-a-b16-sentence | A0-portrait | 1.72 | 2.08% of the page height | 6.18% |
| REPAIR-AP-008-a-b05-sentence | A1-portrait | 1.64 | 2.64% of the page height | 7.23% |
| REPAIR-AP-009-f-b06-sentence | A1-portrait | 1.85 | 2.35% of the page height | 4.75% |
| REPAIR-AP-009-f-b12-sentence | A1-portrait | 1.7 | 2.17% of the page height | 4.39% |
| REPAIR-AP-010-a-b00-sentence | A1-landscape | 0.97 | 2.2% of the page height | 7.81% |
| REPAIR-AP-010-a-b03-two-words | A1-landscape | 0.97 | 2.2% of the page height | 7.81% |
| REPAIR-AP-010-a-b11-sentence | A1-landscape | 0.97 | 2.2% of the page height | 7.81% |
| REPAIR-AP-010-a-b16-sentence | A1-landscape | 0.97 | 2.2% of the page height | 7.81% |

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| row N needs Npx, more than N% of the page height (Npx) | 19 |
| row N in column N needs Npx, more than N% of the page height (Npx) | 5 |
| a panel is about N lines too tall, and this repair gives at most N | 3 |
| no row can give row N the height it lacks (the last one tried: row N has no room to give) | 3 |

## The four edit scenarios of the main benchmark

In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:

| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| AP-001-a | NEEDS_REPAIR | PRINT_READY (repaired) | 0.83% of the page height | 2.32% |
| AP-004-b | NEEDS_REPAIR | PRINT_READY (repaired) | 1.09% of the page height | 6.54% |
| AP-006-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.37% of the page height | 4.38% |
| AP-011-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.15% of the page height | 4.07% |

## Edits that still fit

58 edits that did not spill were run with and without `--repair`: 58 gave the same file both ways.


