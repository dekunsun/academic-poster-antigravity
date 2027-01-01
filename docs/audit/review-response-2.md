# What was done about the second independent review

The review is `docs/audit/independent-review-2.md`, kept as written (0 Blockers, 6 Majors, 13 Minors, 6 Notes; made
at `a6cb636`). This file lists each finding and what happened to it by `2deeb01`, and, where it says "third
round", in the commits after `7b2e58a`. "Fixed" means changed in code with
a test that fails before the change; where a limit remains it is stated. Nothing here was reviewed a third time.

## Majors

| Finding | What it said | Status at `2deeb01` |
| --- | --- | --- |
| A1 (first review's C4) | A table is still written under another table's caption, ticked `✓`, when its own caption stands about 40 pt above it | **Fixed** (`2deeb01`, `tables.mjs`). A caption that finds no table claims the rows up to the neighbouring caption unless running text lies between; such rows go under neither and both captions are listed with the reason. The search reaches up to six lines only across empty space. `tables.json` now accounts for every caption seen (`captions`), and a mismatch is an error. Tests: three "review 2 A1" tests and "tables: every caption line seen is a table written or an entry not extracted". On 36 private test papers no table changed state (46 clean, 91 unchecked, 24 refused on 18 of them, as before; from the private record), so the new rules are proved on made pages only. Limit: a table followed across blank space by a caption that finds nothing is refused when the paper has no other caption to show on which side its tables stand |
| A2 (C6) | A crop that cuts a filled picture or the bars of a chart is ticked `✓` | **Fixed for one long run of ink** (`2deeb01`, `figures.mjs`): a side is cut when three separate runs add up to 4 pt, or one run holds 6 pt. Test "review 2 A2". Reference sets unchanged (59 of 65 and 57 of 64, from the private record). Limits: a side where only one thin line crosses is still not named (the reviewer's bar chart is flagged on the right, not on the left where the axis is lost); top and bottom edges are not tested |
| A3 (C2) | The placeholders gate fails a sentence set wholly in bold and closed with a full stop, still fails `<strong>Step one.</strong>` inside a longer item and `<td>Author Name</td>`, and no longer catches the template's key-finding line | **Fixed** (`3ee6183`, `render.mjs`): whole blocks are compared (paragraph, list item, cell, caption, heading), "Author Name" only in the author line, the key-finding line inside `.lead`, the template's text inside `<em>` or `<b>` is caught. Test "placeholders: whole blocks are compared…" |
| B2a | The PDF text comparison refuses Hebrew and Arabic paragraphs, ß printed as SS under uppercase, and ruby text | **Fixed** (`3ee6183`, `lib.mjs`): right-to-left text is compared word by word, forwards or backwards; case is folded the long way; ruby glosses are left out. Test "print: right-to-left text, ß set in capitals and ruby glosses…", run on three font sets. Limit: Arabic words with a lam-alef ligature may not match; half of a block's words must |
| B4 (C3 again) | The widened density rule calls a small-board poster with one line over "a page of a paper" | **Fixed by taking the widening back** (`3ee6183`). `render.mjs` fails `density` only with type under the floor, as at `e7b418f`. `health.mjs`, which sees a wall of text only as an overflow, now fits the page again in a dry run when the count is over 1,500 and the page overflows, and fails `density` only if that fit needs type under the floor. Test "density: a small board one line over…"; the wall-of-text scenarios are still named by `health.mjs` (benchmark `AP-011-g`) |
| BM3 | The benchmark's block check shared its list of blocks, its tool option and its idea with the plugin's check: a second reading of the same instrument | **Reworked** (`be0dee4`). The benchmark now asks where each block is printed: the PDF's words with their boxes (`pdftotext -bbox`), the block's rectangle from the benchmark's own walk of the page, runs of two words in reading order inside that rectangle. It shares Poppler with the plugin's check and nothing else. On its first run it found a fault the plugin's check cannot see (next section). Limit: both still come from the same authors |

## What the reworked benchmark check found at once

With the place of each block compared, 17 of 63 scenarios in a first subset failed: figure captions were printed
up to 130 px (3.4 cm on A0) below where the screen and the preview show them. Cause: the plugin draws picture and
caption together, centred in the figure's box ("snug"); its own `check()` undoes that to measure empty space and
did not put it back, and the PDF was exported after the check. Every PDF with a letterboxed figure had its caption
at the bottom of the box. No text was lost, so neither the plugin's PDF text comparison nor the benchmark's old
checks could see it. Fixed in `3ee6183` (`assets/poster.html`, `check()` restores the figures); test "print: every
caption is printed where the screen shows it" (fails on `0c01f53`: 2844 px against 2713 px). This is a plugin
defect that predates this branch's cross-environment work.

## Minors and Notes

| Finding | Status |
| --- | --- |
| A4: a relative entry on `NODE_PATH` brings the module hole back; "never" is too strong | **Fixed** (`3ee6183`): such entries are dropped with a note before anything loads (test added to "modules: a node_modules folder…"); `SECURITY.md` now says what is not searched and names the two unusual set-ups that are outside the promise (the skill copied inside the work space; `HOME` set to the working folder) |
| A5: a record with no hash is redone from another PDF and ticked | **Fixed** (`2deeb01`): marked `?`, `origin.pdf_unconfirmed` |
| A6: `--anonymous` with a term of punctuation only passes; typographic apostrophe and non-breaking hyphen are not folded | **Fixed** (third round): a term needs two letters or digits, or the run stops with a usage error; apostrophes and hyphens are folded on both sides. Test "anonymity: a term of punctuation only is a usage error…" |
| B1, B3, BM1, BM7 (Notes: the print rule, fresh named layouts, the maths correction and the honesty checks hold) | No action |
| B2b: the text comparison cannot see the loss of a short block | **Fixed**: a block of 6 letters or more in one piece is one run that must be present (`3ee6183`), and each table row is also compared whole, cell after cell (third round). Tests "print: a short caption that only the print style hides…" and "print: a small table that only the print style hides…" |
| B2c: `print-size` passes without having compared | **Fixed** by the author's decision (third round): the poster is still exported, but the verdict is `PDF_UNVERIFIED`, not PRINT_READY, when the PDF's text was not compared (no Poppler, or `pdftotext` failed). Exit code 3, `pdfTextCompared: false`, the `PDF_VERIFIED` stage stays off. Test "verdict: without Poppler…" |
| B2d: the check id and the message | Message **fixed** (what to try). The id stays `print-size`; the state of the comparison is carried by the verdict and by `pdfTextCompared` |
| B5: the editor's warning (a) is overwritten after Layout, (b) no toolbar in a window wider than the poster, (c) overlap measured in screen pixels | **Fixed**: (a) `3ee6183`; (b) a person gets the toolbar, the warning and the question before printing in any window, and after the browser's own print command the toolbar says what was printed (third round; test "repair: the editor's Repair button… and a wide window has the toolbar and the warning too"); (c) overlaps are measured in the poster's own pixels whatever the zoom (third round) |
| B6: "Then run the same command again" printed where it cannot help | **Fixed**; the exit code 3 for active content is as before |
| B7: the head commit was red: a new test depended on fonts | **Fixed**; new tests are now run on three font sets before they are pushed |
| BM2: ink a formula draws outside its own box is seen by neither side | **Fixed in the benchmark** (`be0dee4`): each piece of maths is measured by its own token's box; the self-test has the smashed-fraction case. The plugin's own check still does not see it when the formula is not moved |
| BM4: words are looked for as substrings of one stream (pre-existing) | **Open** |
| BM5: one third was enough; a false alarm on hyphenation; the self-test had one distance | Threshold now one half, by place; a case at 0.3 em added; hyphenated text is still untested (the template does not hyphenate) |
| BM6: "false reject" counted too narrowly | **Fixed** (`be0dee4`) |
| BM8: the two hosted font sets vary fonts only | Stated in `docs/audit/cross-environment.md` |

## What the review says still rests on self-evaluation

Unchanged, and repeated here because it bounds every number in this repository: builder, fixer and both reviewers
are automated agents of one kind; every benchmark input comes from one generator; the faults the second review
found (right-to-left text, a full stop after bold text, a figure wider than the text block, a caption far from its
table, a small board one line over) are all outside what that generator makes; no person has rated a poster; no
agent session of the platform has run the skill.
