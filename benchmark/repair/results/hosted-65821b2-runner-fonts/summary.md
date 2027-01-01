# Repair evaluation: run hosted-65821b2-runner-fonts

Plugin 1.1.0 at commit `7e10a81` · 32 clean cases · linux 7.0.0-1020-azure and linux 7.0.0-1018-aws, Chromium 153.0.8010.12, sandbox on. Put together from 4 parts of one run.

hosted run 52871333033 at 65821b2, runner fonts, four parts

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 50. A sentence added: 238. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 118 were run through the plugin (all of them where a case has at most 3 of a size; else 3 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 43 (0%) | 41 of 43 (95%) | 41 | 2 | 0 |
| a sentence | 0 of 75 (0%) | 66 of 75 (88%) | 66 | 9 | 0 |
| all | 0 of 118 (0%) | 107 of 118 (91%) | 107 | 11 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height or 2.1 lines of the text, whichever is more; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 107 repaired pages, measured here: largest boundary move 3.36% of the page height; largest loss of a figure's height 7.89%; most lines over before the repair 1.96.

Rows where the plugin did not keep its word: **0** (none).

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| a panel is about N lines too tall, and this repair gives at most N | 5 |
| no row in column N can give row N the height it lacks (the last one tried: row N in column N has no room to give) | 3 |
| no row in column N can give row N the height it lacks (the last one tried: a figure in column N would lose more than N% of its height) | 2 |
| no row can give row N the height it lacks (the last one tried: a figure in row N would lose more than N% of its height) | 1 |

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


