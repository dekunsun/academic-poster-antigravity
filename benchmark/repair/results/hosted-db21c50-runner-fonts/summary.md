# Repair evaluation: run hosted-db21c50-runner-fonts

Plugin 1.1.0 at commit `db21c50` · 32 clean cases · linux 7.0.0-1018-aws and linux 7.0.0-1020-azure, Chromium 153.0.8010.12, sandbox on. Put together from 4 parts of one run.

hosted run 52940278089 at db21c50, runner fonts, four parts

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 48. A sentence added: 231. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 113 were run through the plugin (all of them where a case has at most 3 of a size; else 3 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 41 (0%) | 38 of 41 (93%) | 38 | 3 | 0 |
| a sentence | 0 of 72 (0%) | 53 of 72 (74%) | 53 | 19 | 0 |
| all | 0 of 113 (0%) | 91 of 113 (81%) | 91 | 22 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 91 repaired pages, measured here: largest boundary move 1.96% of the page height; largest loss of a figure's height 7.89%; most lines over before the repair 1.5.

Rows where the plugin did not keep its word: **0** (none).

## The same edits with the wider limit

`--repair` holds a boundary to 2% of the page height. `--repair --repair-limit lines` lets it move by 2% of the page height or 2.1 lines of the text, whichever is more. Every spilling edit the first limit did not mend was run again with the second; what the first mends the second mends too.

| Edit | Print-ready after `--repair` | Print-ready after `--repair --repair-limit lines` | Mended only by the wider limit | Refused by both |
|---|---|---|---|---|
| two words | 38 of 41 (93%) | 39 of 41 (95%) | 1 | 2 |
| a sentence | 53 of 72 (74%) | 64 of 72 (89%) | 11 | 8 |
| all | 91 of 113 (81%) | 103 of 113 (91%) | 12 | 10 |

What the wider limit does to the 12 page(s) only it mends, measured here: a boundary moves by 2.27% of the page height at the median and 3.03% at most; the figure that gives the most loses 6.4% of its height at the median and 7.77% at most. On the 91 page(s) the 2% limit mends: 1.03% and 1.96%; 2.64% and 7.89%. Type, columns, order and widths are unchanged under both limits, and the limit on a figure's height (8%) is the same.

| Edit | Board | Lines over | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| REPAIR-AP-001-c-b00-sentence | A1-portrait | 1.43 | 2.13% of the page height | 6.9% |
| REPAIR-AP-004-c-b01-two-words | A1-landscape | 0.99 | 2.29% of the page height | 4.48% |
| REPAIR-AP-004-c-b03-sentence | A1-landscape | 0.99 | 2.29% of the page height | 4.48% |
| REPAIR-AP-006-a-b00-sentence | A1-portrait | 1.29 | 2.09% of the page height | 6.4% |
| REPAIR-AP-006-a-b03-sentence | A1-portrait | 1.29 | 2.09% of the page height | 6.4% |
| REPAIR-AP-006-b-b06-sentence | A0-portrait | 1.96 | 2.34% of the page height | 7.25% |
| REPAIR-AP-006-b-b16-sentence | A0-portrait | 1.88 | 2.27% of the page height | 7.02% |
| REPAIR-AP-006-c-b00-sentence | 36x48in | 1.48 | 2.35% of the page height | 6.31% |
| REPAIR-AP-008-a-b00-sentence | A1-portrait | 1.9 | 3.03% of the page height | 7.77% |
| REPAIR-AP-009-f-b12-sentence | A1-portrait | 1.89 | 2.46% of the page height | 5.02% |
| REPAIR-AP-010-a-b11-sentence | A1-landscape | 0.97 | 2.25% of the page height | 7.6% |
| REPAIR-AP-010-a-b16-sentence | A1-landscape | 0.97 | 2.25% of the page height | 7.6% |

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| row N needs Npx, more than N% of the page height (Npx) | 11 |
| a panel is about N lines too tall, and this repair gives at most N | 4 |
| row N in column N needs Npx, more than N% of the page height (Npx) | 3 |
| no row in column N can give row N the height it lacks (the last one tried: row N in column N has no room to give) | 3 |
| no row in column N can give row N the height it lacks (the last one tried: a figure in column N would lose more than N% of its height) | 1 |

## The four edit scenarios of the main benchmark

In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:

| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| AP-001-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.28% of the page height | 3.88% |
| AP-004-b | NEEDS_REPAIR | PRINT_READY (repaired) | 0.99% of the page height | 5.89% |
| AP-006-a | NEEDS_REPAIR | PRINT_READY (repaired) | 0.55% of the page height | 1.67% |
| AP-011-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.17% of the page height | 3.57% |

## Edits that still fit

58 edits that did not spill were run with and without `--repair`: 58 gave the same file both ways.


