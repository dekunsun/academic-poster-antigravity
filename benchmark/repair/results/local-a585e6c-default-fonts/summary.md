# Repair evaluation: run local-a585e6c-default-fonts

Plugin 1.0.4 at commit `a585e6c` · 32 clean cases · linux 6.18.44-fc-v5796, Chromium 158.0.8127.88, sandbox off (root container).

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 47. A sentence added: 265. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 120 were run through the plugin (all of them where a case has at most 3 of a size; else 3 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 42 (0%) | 34 of 42 (81%) | 34 | 8 | 0 |
| a sentence | 1 of 78 (1%) | 48 of 78 (62%) | 47 | 30 | 0 |
| all | 1 of 120 (1%) | 82 of 120 (68%) | 81 | 38 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 81 repaired pages, measured here: largest boundary move 1.88% of the page height; largest loss of a figure's height 6.54%; most lines over before the repair 1.44.

Rows where the plugin did not keep its word: **0** (none).

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| row N needs Npx, more than N% of the page height (Npx) | 32 |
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

59 edits that did not spill were run with and without `--repair`: 59 gave the same file both ways.


