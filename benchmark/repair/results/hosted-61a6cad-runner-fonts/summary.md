# Repair evaluation: run hosted-61a6cad-runner-fonts

Plugin 1.0.3 at commit `2d6a3f9` · 32 clean cases · linux 7.0.0-1018-aws, Chromium 153.0.8010.12, sandbox on. Put together from 4 parts of one run.

Hosted runner (GitHub Actions, Ubuntu), Chromium's sandbox on, font set: runner. The rows carry the pull request's merge commit; the branch head was 61a6cad.

This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.

## How often an added line spills

502 paragraphs and list items in 32 fitted posters. Two words added (" Checked twice."): the page no longer holds in 52. A sentence added: 258. (Measured with this benchmark's own page measure.)

## The two pass rates, on the edits that spill

Of the spilling edits, 119 were run through the plugin (all of them where a case has at most 3 of a size; else 3 spread over the page). The rates below are over these, not over every spilling edit.

| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |
|---|---|---|---|---|---|
| two words | 0 of 45 (0%) | 41 of 45 (91%) | 41 | 4 | 0 |
| a sentence | 2 of 74 (3%) | 54 of 74 (73%) | 52 | 20 | 0 |
| all | 2 of 119 (2%) | 95 of 119 (80%) | 93 | 24 | 0 |

"Refused" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.

## Did every repair stay inside its limits

Limits: at most 2 lines over; a boundary moves at most 2% of the page height; a figure loses at most 8% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.

On 93 repaired pages, measured here: largest boundary move 1.96% of the page height; largest loss of a figure's height 6.84%; most lines over before the repair 1.4.

Rows where the plugin did not keep its word: **0** (none).

## Why repairs were refused

| Reason (numbers and panel names folded) | Edits |
|---|---|
| row N needs Npx, more than N% of the page height (Npx) | 21 |
| a panel is about N lines too tall, and this repair gives at most N | 2 |
| no row can give row N the height it lacks (the last one tried: row N has no room to give) | 1 |

## The four edit scenarios of the main benchmark

In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:

| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |
|---|---|---|---|---|
| AP-001-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.16% of the page height | 3.79% |
| AP-004-b | NEEDS_REPAIR | PRINT_READY (repaired) | 0.99% of the page height | 5.89% |
| AP-006-a | NEEDS_REPAIR | PRINT_READY (repaired) | 0.87% of the page height | 2.64% |
| AP-011-a | NEEDS_REPAIR | PRINT_READY (repaired) | 1.2% of the page height | 4.79% |

## Edits that still fit

59 edits that did not spill were run with and without `--repair`: 59 gave the same file both ways.


