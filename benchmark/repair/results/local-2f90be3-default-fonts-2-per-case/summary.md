# Repair evaluation: run local-2f90be3-default-fonts-2-per-case

Plugin 1.1.0 at commit `2f90be3` · 32 clean cases · linux 6.18.44-fc-v5796, Chromium 158.0.8127.88, sandbox off (root container). Put together from 1 parts of one run.

Line R's build (2f90be3, release candidate 1) run in the development container with the same command, fonts and sampling as local-65821b2-default-fonts-2-per-case, for a like-for-like comparison of the two builds. Summary written with this branch's summarizer.

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 64. A sentence added: 272. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 98 were run through the plugin (all of them where a case has at most 2 of a size; else 2 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 43 (0%) | 41 of 43 (95%) | 41 | 2 | 0 |
| a sentence | 0 of 55 (0%) | 44 of 55 (80%) | 44 | 11 | 0 |
| all | 0 of 98 (0%) | 85 of 98 (87%) | 85 | 13 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height or 2.1 lines of the text, whichever is more; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 85 repaired pages, measured here: largest boundary move 3.64% of the page height; largest loss of a figure's height 7.86%; most lines over before the repair 1.6.

Rows where the plugin did not keep its word: **0** (none).

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| no row can give row N the height it lacks (the last one tried: row N has no room to give) | 10 |
| a panel is about N lines too tall, and this repair gives at most N | 2 |
| no row can give row N the height it lacks (the last one tried: a figure in row N would lose more than N% of its height) | 1 |

## The four edit scenarios of the main benchmark

In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:

| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| AP-001-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.14% of the page height | 3.44% |
| AP-004-b | NEEDS_REPAIR | PRINT_READY (repaired) | 1.09% of the page height | 6.54% |
| AP-006-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.37% of the page height | 4.38% |
| AP-011-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.12% of the page height | 4.53% |

## Edits that still fit

58 edits that did not spill were run with and without `--repair`: 58 gave the same file both ways.


