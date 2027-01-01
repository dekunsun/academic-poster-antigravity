# Second independent review of `feature/v1.1-evidence-layout`

Date: 2026-12-24. Reviewed: the branch at `a6cb636`, against `0c01f53` for what changed since the first hosted
benchmark run, and against the first review (`docs/audit/independent-review.md`) for C1 to C7.
The reviewer wrote none of the code, tests or documents, and was not told what the authors concluded.
Nothing in the repository was edited. All experiments ran on a separate checkout of `a6cb636` and on scratch
copies of fixtures.

## Verdict

The cross-environment work since `0c01f53` is mostly sound, and the benchmark was corrected rather than
loosened: the "overlap" failures were a measuring fault of the benchmark (confirmed here on the fixture and on
two of the 14 scenarios with a pixel test that shares no code with either detector), the lost caption was a real
plugin fault that the print rule fixes (reproduced with and without the rule on three font sets), layouts are
now stable on a second and third run in every case tried, and the four edit-overflow scenarios still fail
openly. But the branch is not clean. Three of the seven Major code faults of the first review are only partly
fixed: a table is still written under another table's caption with a clean tick (C4), a crop that cuts through a
picture is still ticked (C6), and the placeholders gate now fails a sentence set wholly in bold and closed with
a full stop, while no longer catching the template's own key-finding line (C2). Two of the new changes add
faults of their own: the PDF text comparison refuses blocks of right-to-left text although they are printed, and
the widened density rule calls an ordinary small-board poster "a page of a paper" when one line overflows. The
benchmark's new block check for PDF text shares its list of blocks, its tool and its idea with the plugin's new
check, so for that one property it is a second reading of the same instrument, not an independent witness. At
`a6cb636` the hosted run is red in 9 of 22 jobs: 8 are the four known edit scenarios on two font sets, and 1 is
a new offline test that depends on the machine's fonts. Counts: 0 Blockers, 6 Majors, 13 Minors, 6 Notes.

Severity: **Blocker** (must not ship or be shown as is), **Major** (wrong, overstated or unsafe; fix before
merge or before the document is used), **Minor**, **Note**. No Blocker, for the same reason as in the first
review: the pull request is a draft, nothing is released, and no document read here claims a release.

## Method and environment

- Root container, browser sandbox off (`ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`), Node 22.23.5, Chromium
  158.0.8127.88 driven by Playwright, Poppler 24.02.0. `NODE_PATH=/path/to/node_modules` in every command.
- Three font sets on this one machine: the machine's own; "hosted" (Liberation Sans, STIX Math, WenQuanYi,
  selected with `FONTCONFIG_FILE`); "reference" (Inter, Latin Modern Math, Noto Sans CJK).
- `$SK` below is `plugins/academic-poster/skills/academic-poster/scripts` at `a6cb636`; "before" is the same
  folder at `0c01f53`.
- Test PDFs for C4, C5 and C6 were made for this review by printing small HTML pages with Chromium (Letter
  size, 10 pt serif, 72 pt margins). They are synthetic. How often their layouts occur in real papers is unknown.
- Hosted results were read through the code host's API for commit `a6cb636` (check runs and job logs); nothing
  was run there by this review.
- Only single renders and a 20-scenario benchmark subset were run (two workers). No full benchmark run.

---

## A. The seven Major code faults of the first review

| Item | Status | Evidence in one line |
|---|---|---|
| C1 modules loaded from the poster's folder | **Partly fixed** (Minor left) | The reviewer's cases hold (run from the poster's folder and from a folder below it: not loaded). With a relative entry on `NODE_PATH` (`.`, `node_modules`, `./node_modules`) a module beside the poster is loaded again. See A4 |
| C2 `placeholders` fails legitimate text | **Partly fixed, with two new problems** (Major) | The reviewer's two sentences pass. `<li><strong>Step one.</strong> Scan…</li>` and `<td>Author Name</td>` still fail. New: any element whose only own text is a full stop fails; the template's key-finding line no longer fails. See A3 |
| C3 density gate fails ordinary posters on small boards | **Fixed for the reviewer's case, reopened in part by a later change** (Major, see B4) | A2 with 399 words: advice, as intended. Since `db0b7cc` the same poster with one line over (layout kept) fails `density` as "a page of a paper" |
| C4 a table written under another table's caption | **Partly fixed** (Major) | Two captions that claim one region: neither is written. A caption that stands 40 pt above its table: the next caption takes the table, file ticked `✓`, no UNCHECKED mark. See A1 |
| C5 `--redo` accepts a different PDF | **Fixed** (Minor left) | Another PDF, a re-saved copy and a copy with one byte added are refused (exit 2). A record with no hash anywhere is redone from another PDF with a warning and a `✓`. See A5 |
| C6 a truncated crop is ticked | **Partly fixed** (Major) | A five-line chart cut at the crop's edge gets `?`. A filled picture and a bar chart that run 50 pt past the text block on both sides are cut on both sides and ticked `✓`. See A2 |
| C7 `--anonymous` passes when it searched for nothing | **Fixed** (Minor left) | Empty value, flag as value, missing or empty list file, a directory, one letter: exit 2. A term of punctuation only is still accepted and passes. See A6 |

### A1. Major. C4: a table is still written under another table's caption, now with a clean tick

- Where: `scripts/tables.mjs`, the search for a region (`ruled`, `unruled`) and the `contested` test near line 481.
- What: the fix compares the regions two captions were *given*. When the right caption fails to find its table
  (its first rule is more than three text lines away, or a note stands between), it has no region, or a region
  elsewhere (the note lines), so nothing is contested; the next caption, which stands just under the table,
  takes it. The file has no warning, no
  `"checked": false` and no UNCHECKED line, so `claims.mjs` accepts it as a source (its refusal at
  `claims.mjs:191` looks only for that line).
- Reproduction (three pages; all gave the same result):
  1. "Table 2: Error by condition and season.", three short centred note lines, a ruled 4-column table
     (Condition, Spring, Summer, Autumn; Dry 9.8 …), then 6 pt lower "Table 3: Cost of each run in hours." and a
     grey picture.
  2. The same without the notes, the caption of Table 2 set 40 pt above its table.
  3. As 2, and Table 3 has a real ruled table of its own (Run, Hours, Nodes) 44 pt under its caption.
  ```
  $ node $SK/tables.mjs t3.pdf --out out
  ✓ table-1.md ← page 1 · 4 rows × 4 columns · Table 1: Accuracy of each model on the held-out set.
  ✓ table-3.md ← page 1 · 4 rows × 4 columns · Table 3: Cost of each run in hours.
  ✗ Table 2 (page 1) not extracted: no rows of a table were found next to its caption ...
  $ head -5 out/table-3.md
  Table 3: Cost of each run in hours.
  | Condition | Spring | Summer | Autumn |
  | Dry | 9.8 | 8.1 | 10.4 |
  ```
  In page 3 the real Table 3 (Run, Hours, Nodes) is lost without a word. `tables.json` has no `checked` field
  for table 3 and an empty `warnings` list.
- Also seen (Minor): two tables side by side whose header cells wrap ("Top-" / "1") are written with the header
  spread over three rows (`| - | Top- | Top- | - |`, `| Model | - | - | Params |`, `| - | 1 | 5 | - |`), ticked
  `✓`, no warning. The body rows were right.
- Fix: a caption that found no region still claims the space between itself and the next caption: a table that
  lies in that space must not be given to another caption without a mark. Simplest rule: when a caption on the
  page is "not extracted" and another caption's table lies between that caption and the next one below it,
  write the table as UNCHECKED and say why. Add pages 2 and 3 as tests.

### A2. Major. C6: a crop that cuts through a filled picture or through bars is still ticked

- Where: `scripts/figures.mjs`, `edgeInk` (line 146) and `EDGE_MIN_RUNS = 3`.
- What: a side counts as cut only when at least three *separate* runs of rows have ink across the edge. A
  photograph, a heat map or a bar is one unbroken run, so it never counts.
- Reproduction: a one-column page; a 568 pt wide picture set 50 pt into each margin (text block 468 pt), caption
  under it. Once a dark gradient with two discs ("a photograph"), once a ten-bar chart with a y-axis.
  ```
  $ node $SK/figures.mjs p2.pdf --out fig --dpi 150
  ✓ figure-1.png ← page 1 · 971×340 px · Figure 1: A photograph of the northern station in winter.
  ✓ figure-2.png ← page 1 · 971×273 px · Figure 2: Link recall by method on the test pages.
  ```
  Both boxes are `[69, …, 535, …]` on a picture that runs from 22 to 590: about 50 pt is missing on each side. The chart's crop has no
  y-axis and no axis numbers, and its first and last bars are cut through. No `doubt` in `figures.json`.
  Control: a chart of five lines that cross the right edge is marked `?` ("the picture seems to continue past
  the right edge"), also when the crop starts 7 pt from the page's side.
- Fix: count a side as cut when the rows with ink across the edge add up to a real share of the crop's height
  (for example a tenth), whatever the number of runs; keep the three-run rule for thin strokes. Only left and
  right are tested: say so in the output line, or test top and bottom the same way.

### A3. Major. C2: the placeholders gate has a new false failure and a new false pass

- Where: `scripts/render.mjs:182` (own text of each element compared with the list; the list was extended with
  `"TODO"`, `"Lorem ipsum"`, `"XX%"`, `"[insert result here]"` and `"."`).
- New false failure. An element's "own text" is its text outside child elements. A sentence written wholly
  inside an inline element and closed with a full stop has the own text ".", which is on the list:
  ```
  <p><strong>Tide tables are wrong by a hand</strong>.</p>
  <li><span data-noclaim>All sites</span>.</li>
  ✗ placeholders: the template's own text is still on the poster: "."
  ```
  Each of the two lines fails by itself. (`<li>Recall rose to <strong>0.95</strong>.</li>` does not: its own
  text is longer than the full stop.) A key sentence in bold, or a number in its `data-claim` element followed
  by a full stop, is a common way to write; the check is a hard gate, and the message does not help.
- Still failing from the first review, in other mark-up: `<li><strong>Step one.</strong> Scan every page.</li>`
  → `"Step one.", "Step two."`; `<td>Author Name</td>` in a table of fields → `"Author Name"`. The response
  says the byline limit was "not checked": it is not there.
- New false pass. The list entry `"one sentence with its number, for example"` can no longer match: the
  template's line is `<strong>Key finding:</strong> one sentence with its number, for example <span>0.95</span>
  on the main measure.`, whose own text is longer than the entry. On an untouched template 15 of the 16 listed
  strings are caught and this one is not. With that line pasted into the test fixture in place of its own:
  `✓ placeholders: no template placeholder text is left` and `✓ key-finding: 12 words`. Before the fix
  (substring match) it was caught.
- Also: the template's text wrapped in `<em>` or `<b>` passes (`<p><em>Replace with the problem.</em></p>`):
  those tags are not in the selector.
- Fix: drop "." from the list, or count it only when the element has no element children; match the key-finding
  entry with "starts with" as is done for "Replace with a figure:"; limit "Author Name" to `.byline`; compare
  the *whole* text of leaf-level blocks (p, li, td, figcaption) rather than the own text of every element, so a
  bold label inside a longer item is not a whole element.

### A4. Minor. C1: a relative entry on `NODE_PATH` brings the hole back; "never" is too strong

- Where: `scripts/lib.mjs:106-113`. The code's own list skips a relative entry (`createRequire` refuses it), but
  every `require` made from the plugin's folder falls through to Node's global paths, and Node resolves a
  relative `NODE_PATH` entry against the working folder.
- Reproduction (trap modules that write a file and then load the real one):
  ```
  $ cd received && NODE_PATH=node_modules node $SK/render.mjs poster.html --dry-run --no-png
  → PWNED-playwright.txt, PWNED-jsqr.txt   ("ran as uid 0 cwd …/received")
  $ NODE_PATH=.:/path/to/node_modules node $SK/render.mjs poster.html --dry-run     (a file playwright.js beside the poster)
  → PWNED-dot.txt
  $ NODE_PATH=/path/to/node_modules:node_modules …   → jsqr loaded from the poster's folder (it is not in the first entry)
  $ NODE_PATH=node_modules node $SK/health.mjs poster.html   → loaded as well
  ```
  With an absolute `NODE_PATH`, from the poster's folder, from a folder below it, and through a symbolic link to
  the plugin folder: not loaded (as the project's test says).
- Two more places where the sentence "the poster's folder and their parent folders are never searched,
  … wherever the scripts are run from" (`SECURITY.md`, `references/print.md`, the NOT RENDERED message) does
  not hold: (a) the skill folder copied into the work space that holds the poster
  (`<work>/.agents/skills/academic-poster/…`): `<work>/node_modules` is loaded, because Node walks up from the
  plugin's folder; (b) `HOME` set to the working folder: `./.academic-poster/node_modules` is loaded. Both were
  run. They need an unusual set-up and in (a) the work space already supplies the scripts.
- Fix: at start, stop with a usage error (or drop the entry and say so) when `NODE_PATH` has an entry that is
  not absolute; say "the plugin's folder and the folders above it" in the three places; add the relative-entry
  case to the test.

### A5. Minor. C5: a record with no hash is redone from another PDF, ticked, and then carries the wrong hash

- `figures.mjs --redo` with another PDF, with a copy re-saved by `pdftocairo -pdf`, and with a copy with one
  byte added: `--redo: … is not the PDF that figure-1.png was cut from (…). Nothing was changed.` exit 2. A
  byte-identical copy under another name is accepted. A record without `pdf_sha256` whose PDF is in `inputs`
  with a hash: refused. All as claimed, and the message says what to do.
- A record with no `pdf_sha256` and no hash in `inputs` (the response says such records "warn and need human
  comparison"): `✓ figure-1.png ← page 1 · … · Figure 1: Link recall by method on the test pages.` and a `!`
  line; exit 0. The picture is now a photograph from the other PDF under the old caption, the record says
  `"file": "other.pdf"` with that file's hash, a second `--redo` from the wrong PDF is silent, and the true
  source is now refused. Records made by 1.0.2 and later have the hash in `inputs`, so this is narrow.
- Also: an old record whose `inputs` list holds two PDFs of the same file name accepts either.
- Fix: in this case set `origin.doubt` (so the line prints `?` and the doubt stays in the record), or refuse
  without `--force`.

### A6. Minor. C7: a term with nothing to search for still passes; two common spellings are missed

- `--anonymous ", ,"` on a poster with no author line and no QR code: `✓ anonymity (asked for): none of the 1
  term(s) given … was found`. Fix: a term must hold a letter or a digit.
- Terms are matched after folding case, spacing, tags, invisible characters and look-alike letters, as stated.
  Not folded: the typographic apostrophe and the non-breaking hyphen. "O’Brienne" on the poster with the term
  `O'Brienne`, and "Jean‑Luc Picardo" (U+2011) with the term `Jean-Luc Picardo`: not found, with or without the
  PDF. Editors write both characters by themselves. A name with a raised mark inside it
  (`Papa<sup>1</sup> Quillfeather`) is not found either.
- Found only when an exported PDF is searched (Poppler present): a name in an SVG picture's text, in a
  `data:` picture, in generated content written with a CSS escape, written right to left with `<bdo>`, and
  broken with a hyphen and `<br>`. The pass line says "Pictures are not read", which is true of the HTML half.

---

## B. Changes to the plugin since `0c01f53`

### B1. Note. The print rule (`contain: layout size`) does what is claimed; no side effect found

- Claim reproduced. `evals/fixtures/print-last-row`, `render.mjs poster.html --layout keep`, with the rule and
  with a copy of the skill from which the rule was removed (template and `render.mjs`), on three font sets:
  with: `✓ print-size … the page's text is in the PDF`, 219 words in the PDF (217 with the reference fonts);
  without: `✗ print-size … 1 block(s) of text on the page are not in the PDF ("Error rate by condition.
  不同条件下的错误率。")`, 215 words (213). A raster of the two PDFs at 30 dpi differs only in the last row: without
  the rule the figure is drawn larger and its caption is gone. Same with `--bleed 3mm`.
- Side effects looked for: 21 further pairs of PDFs with and without the rule: 12 benchmark fixtures with the
  layout kept (among them a poster whose text overflows, a split that spills, the long equation), the `bio` test
  fixture with and without a 3 mm bleed, `--style minimal` (centred masthead with positioned marks), `--style
  split --bleed 5mm`, an overflowing poster with bleed, `--size A0-landscape`, `--size 48x36in --bleed 0.125in`,
  and two under the hosted fonts. In all 21: same exit code, one page, same page size, the same words from
  `pdftotext -raw`, and no pixel differing at 20 dpi.
- Read, not run: `.poster` has a fixed width and height and hides its overflow, so `contain: size` cannot change
  its size and nothing that was visible is clipped by it. An element with `position: fixed` inside the poster
  would now be placed against the poster, not the sheet (differs only with a bleed); the template has none.
  Shadows were not tested: none of the posters tried draws one in print.
- The mechanism given in the comment (the last row treated as breakable) was not verified; only the effect.

### B2. The PDF text comparison (`pdfTextLoss`)

How it decides, from the code: each block is cut into runs of 12 letters, four letters apart; the block is
lost when it has at least two runs and under half of them are in `pdftotext -raw`. A block in one piece with
fewer than 16 letters and digits has one run and is never reported.

**B2a. Major. It refuses text that is printed: right-to-left scripts, ß under uppercase, ruby text.**
- Reproduction: the `bio` test fixture with its first panel replaced by 22 short pieces of text at 11 px,
  default layout.
  `✓ overflow: no text is clipped, overflows or overlaps`, and
  `✗ print-size: … 4 block(s) of text on the page are not in the PDF … do not print it`. The four are a
  Hebrew paragraph (`dir="rtl"`), an Arabic paragraph, a German sentence with `text-transform: uppercase`
  ("Straße" is printed "STRASSE") and a Japanese sentence with `<ruby>`. All four are in the picture of the PDF.
  `pdftotext -raw` gives right-to-left words in drawing order, so no run of 12 letters matches.
- Passed (not reported): small capitals, automatic hyphenation, ligatures, Hindi, Thai, wide letter spacing,
  accents, emoji, a drop capital, an inline SVG between words, a numbered list, `<code>` and `<strong>`,
  mathematical italic letters, full-width letters, raised and lowered characters made with `vertical-align`.
- Effect: with Poppler installed, a poster in Hebrew or Arabic (and, by inference, Persian or Urdu) cannot
  pass `print-size`, and so cannot be PRINT_READY. At `0c01f53` it could. The message tells the person the PDF lost text; nothing in it
  says what to do, and the only thing that makes it pass is a machine without Poppler (B2c). The template
  itself uppercases nothing, so the ß case needs the author's own CSS.
- The project's own history shows the same kind of fault: the first version refused every long author line
  (`evals/xenv-tests.mjs`, comment at line 53).
- Fix: compare right-to-left blocks word by word (the set of words, not their order), or fold both sides with
  the bidirectional order removed; fold ß to "ss" on both sides; drop `rt` from the page's text. Add one block
  of each to the test. Until then say in `checks.md` that right-to-left text is not supported by this check.

**B2b. Minor. It cannot see the loss of a short block.** With a print-only style that hides them
(`@media print { #x { display: none } }`): a sentence is reported (true); a caption "Fig. 2: ROC curve" is not;
a 3 × 3 table is not (every cell is short). The benchmark's block check did report the caption. A sentence
pushed out of a clipping box in print was reported (Chromium left it out of the PDF). Text with
`visibility: hidden` or `opacity: 0` is reported as lost from the PDF; text in transparent or paper-coloured
ink counts as present (it is in the PDF's text and can be seen neither on screen nor on paper). Not found: a
way to make it pass a PDF that lost a block of 16 letters or more, except when the same words are printed
elsewhere. Two cases of that: a broken picture whose alternative text repeats the sentence; and the
benchmark's own overflowing fixture AP-011-d, whose panels hold 3,584 words while the PDF's text holds 1,763,
and where both the plugin's check and the benchmark's report no block missing, because the fixture repeats the
same paragraphs in every panel. (`overflow` fails there, so the verdict is right; the sentence "the page's
text is in the PDF" is not.)
Fix: treat a block of 4 to 15 letters as one run that must be present; a table as one block.

**B2c. Minor. It passes without having compared, in three ways.**
1. No Poppler (the author's one probe of a Remote session found none there): `✓ print-size … the PDF's text was not
   compared with the page (pdftotext, from Poppler, is not installed)`, and `health.mjs` says
   `PRINT_READY · required checks 19/19 ran (coverage 100%)`. Run here with a `PATH` that holds no Poppler. The
   project's rule is "PRINT_READY only when every check ran".
2. `pdftotext` present but failing (unreadable file) is reported as "not installed" (`lib.mjs:83`, one `catch`
   for both; read, and seen when a wrong path was given to the function).
3. `health.mjs` with an exported PDF and no browser: `✓ print-size: … the page's text is in the PDF`. No page
   text existed to compare (`render.out.pageText` is an empty list, which counts as true at `health.mjs:82`).
   The verdict is DRAFT for other reasons; the sentence is false.
Fix: make the text comparison a state of its own: `NOT_VERIFIED` (or advice, the author's choice) when it did
not run, and say which of the three happened.

**B2d. Minor. The check id and the message.** The failure is filed under `print-size`. An agent that reads
`✗ print-size` looks at the board and the bleed. The line ends "do not print it" and gives no way out. Give it
its own id (for example `print-text`, with a share of the 6 points), and end the line with what to try: render
again; render without `--layout keep`; look for print-only CSS; and how to report it with the two files.

### B3. Note. Named layouts start fresh: no run that changed on a second or third pass was found

- `--preset best` three times in a row on its own output, 6 benchmark fixtures (AP-012-a, AP-001-a, AP-004-d,
  AP-005-c, AP-007-b, AP-012-e) on the hosted and the reference font set: in 12 of 12 the second and third run
  chose "kept" and the HTML was byte-identical to the first run's.
- `best` on a page that started somewhere else (`--size A0-landscape --preset best` first, the default layout
  first, `columns-3` first, `--layout rows` first), AP-012-a and AP-007-b on the hosted fonts, AP-004-d on the
  reference fonts: 12 starting states. The first `best` moved the page in 6 of them; the second and third were
  byte-identical to the first in 12 of 12.
- `--preset columns-2` from five starting states (as written, after `results-first`, after the default layout,
  after `--preset rows`, with `--scale: 0.75` written into the file), on the same three fixture and font
  pairs: the same rows, columns and scale in all five, each time (scale 1.438, 1.36 and 1.414).
- First-run choice against `0c01f53`, same 12 inputs: identical choice, tracks, scale and score in all 12.
- Still true and worth saying where "the same input gives the same poster" is written: the result depends on
  the fonts (AP-007-b: `results-first` on the hosted set, `columns-2` on the reference set) and on how the page
  got to its present state (AP-012-a: `best` keeps the page as written, keeps a default layout, but picks
  `results-first` after `columns-3`).
- The hosted scenario that failed (`L2-stability-AP-012-a-A0-landscape`) passed here under the hosted fonts.

### B4. Major. The widened density rule misnames an overflow on a small board (C3 in part again)

- Where: `scripts/render.mjs:326-328`: `wall = wordsPerM2 > 1500 && (small || over.length > 0)`. The second
  half is new since `0c01f53`.
- Reproduction: the test fixture with 68 words added, `--size A2-portrait`, default layout: 399 words, 1,599 per
  m², type scale 1.156, body 14.7 pt against a floor of 12 pt: `! density` (advice), exit 0, same as before. Then
  six short sentences added to the last list item and `--layout keep`:
  ```
  before (0c01f53): ✗ overflow: … Conclusion +26px …     ! density: 417 words on 0.249 m² = 1671 per m² (aim for 400 to 600)
  after  (a6cb636): ✗ overflow: … Conclusion +26px, about 1 line of its text. …
                    ✗ density: 417 words … (… it does not fit at readable type, and this is a page of a paper,
                      not a poster: cut the text to its findings)
  ```
  `health.mjs`: quality 83, "2 check(s) failed: overflow, density".
- Why it matters: the first review's point was that 1,500 words per m² is an ordinary poster on A2. The poster
  above is one line over in one panel, at type well above the floor. The verdict was NEEDS_REPAIR either way,
  but the second failure tells the author to cut the poster "to its findings", which is the wrong repair, and
  it contradicts the overflow line beside it ("cut that much text from the panel named").
- Where the change came from (read from the history): the four wall-of-text scenarios (AP-011-g) expect
  `density`. From `e7b418f` to `0c01f53`, `health.mjs` named only `overflow` there; `0984417` made the judge
  count the export step's naming; that was taken back (BM7 below) and the plugin was changed instead so that
  `health.mjs` names `density`. For AP-011-g itself (3,600 words on A1) the name is right. The rule that
  achieves it is too wide.
- Fix: keep the idea, bound it: name the wall only when the count is far beyond a poster for the board (scale
  the 1,500 by the board, as the type floor is scaled, or require the overflow to be many lines, not one), and
  never when the type is above the floor and the overflow is a line or two.

### B5. Minor. The editor's warning: works; three small things

Run in a browser with the toolbar (window 1280, 820 and 390 px wide; AP-012-a brought to the current template):
- On load: no outline and no message at any of the three widths; the saved text is the same before and after
  the first measurement. Typing two long sentences into a text panel: `Does not fit: "Motivation" is 108px too
  tall (about 3 lines). …`, one outline. The saved file has no outline and no `contenteditable`. Print with the
  overflow asks first, and printing is not started when the question is declined; after Layout it prints
  without asking. One measurement takes under 8 ms on a poster of 3,633 words, so typing is not slowed.
  `--layout keep` on three fixtures left every row, column and scale value as it was; a second run left the
  file byte-identical.
- (a) After Layout the result line ("Empty space 2.11% → 2.94%.") is replaced 200 ms later by "Everything fits
  again."; for those 200 ms the red outline of the old state is still drawn.
- (b) In a window wider than the poster no toolbar is built (as before), so there is no warning and no question
  before printing there; the browser's own print command is never asked about either.
- (c) Read, not run: the overlap part of the measure is taken in screen pixels with a one-pixel allowance, so
  in a narrow window (zoom 0.16 at 390 px) an overlap of a few layout pixels that `render.mjs` refuses is not
  outlined. The comment says "the measure … render.mjs use".

### B6. Minor. "NOT RENDERED"

- No Playwright module: one clear block with the install lines; exit 3. Sandbox refused: clear. Good.
- The last line "Then run the same command again." is printed in every case, also where it cannot help:
  `--chrome /nonexistent/chrome` ("Failed to launch chromium because executable doesn't exist …") and a file
  with active content ("not rendered: the file contains active content"). For active content the exit code is 3
  ("could not verify") although a check failed; that was so before this change.
- The block repeats "never in the poster's or the working folder" (see A4).

### B7. Minor. The head commit is red on the hosted run; one cause is a new test that depends on fonts

- Check runs of `a6cb636` (read through the API): 22 jobs, 13 passed, 9 failed.
- `poster-replay`: 8 failed jobs (parts 3, 7, 8, 9 on each font set). The five logs read each end "63 pass, 1
  fail" (one "62 pass, 1 fail") and name one scenario: `L2-edit-text-AP-011-a`, `-AP-001-a`, `-AP-006-a`,
  `-AP-004-b`. The three not read are assumed to be the same four on the other font set (inference).
- `offline-tests`: `142 passed, 1 failed`: "print: an author line with a raised mark after every name is not
  reported as missing from the PDF", at its last assertion ("every name is in the PDF's text"). Reproduced here
  with `node evals/run.mjs --only "an author line with a raised mark"`: passes on this machine's fonts and on
  the reference set, fails on the hosted set. Cause: there the author line wraps between "Petra" and
  "Prototype", and the test looks for the name as one string in `pdftotext -raw`. The plugin's check passed
  (`✓ print-size`): the fault is in the test.
- Fix: compare with white space folded. A test added to prove a cross-environment fix should be run on both
  font sets before it is committed.

---

## C. Is the benchmark still an independent check?

(Findings in this section are numbered BM1 to BM8, so that C1 to C7 keep meaning the items of the first review.)

Short answer: **yes for how a scenario is judged, with two reservations.** Pass and fail are decided from the
benchmark's own measurements and `health.mjs`'s verdict; no benchmark file imports or calls the plugin's
checking code (searched: the only calls into the page's script are `savedHtml()` in the edit scenarios); the
limits, the fixtures, `scenarios.json` and every expectation are byte-identical at `0c01f53` and `a6cb636`
(`git diff --stat` empty for `benchmark/fixtures`, `scenarios.json`, `make-fixtures.mjs`, `LIMITS` unchanged);
the earlier post-hoc rule is gone. The reservations are BM3 (the new block check is a near copy of the plugin's)
and B4 (a plugin rule was widened until four scenarios were "named").

### BM1. Note. (i) Cutting maths text to the formula's box corrects a real measuring fault

A pixel test written for this review (three screenshots: no text, only the text outside formulas, only the
formulas; a pixel counts when both kinds of ink fall on it) against the detector before and after:

| Page (fixture AP-006-a unless said), hosted fonts | Detector before | Detector after | Pixels where formula ink meets text ink |
|---|---|---|---|
| as written | 9 pairs | 0 | 0 |
| the plugin's own default layout of AP-006-a | 13 | 0 | 0 |
| the plugin's own default layout of AP-001-f | 40 | 0 | 0 |
| display formulas pulled up 0.3, 0.5, 0.7 em | 13, 13, 14 | 0, 0, 0 | 0, 0, 0 |
| pulled up 0.9 em | 14 | 0 | 1 |
| pulled up 1.1 em | 19 | 18 | 36 |
| pulled up 1.3 em (the self-test's case) | 21 | 20 | 111 |
| an inline formula raised over the paragraph above | 18 | 9 | 41 |
| the next paragraph pulled up over the formula | 18 | 9 | 45 |
| formula in a box 0.5 em high, overflow visible | 20 | 9 | 262 |

With the reference fonts (rows of the fixture as written and moved; the two rows of the plugin's own layouts
were run on the hosted fonts only) the two detectors agree on every row: 0 where the pixels are 0; 10 and 19
pairs at 1.1 and 1.3 em; 9, 2 and 10 on the last three. "13 pairs" is the number in the hosted row for
`L2-render-AP-006-a-A1-portrait-auto`. So under STIX Math the old detector reported overlaps where no ink
meets, and in every row of this table the new one reports when ink meets by more than a pixel and is silent
when it does not. This is a correction. (BM2 is a case outside the table where it stays silent.) Two of the 14
scenarios were tested this way; AP-001-b was not.

### BM2. Minor. (i) has a blind spot: ink that leaves the formula's own box

A fraction inside `<mpadded height="0" depth="0">` (what a converter writes for TeX's `\smash`) is drawn above
and below a formula whose box is one line high. Fixture AP-006-a with the first display formula replaced by
`y = <mpadded height="0" depth="0">((a/b)+b)/(c+d)</mpadded> + x`:

| | Detector before | Detector after | Pixels |
|---|---|---|---|
| hosted fonts, not moved | 11 | 0 | 54 |
| reference fonts, not moved | 3 | 0 | 5 |
| reference fonts, pulled up 0.4 em / 0.7 em | 3 / 4 | 0 / 0 | 81 / 123 |

In the screenshot of the 0.7 em case the numerator lies across the words "densification with" of the sentence
above. The control (the same fraction without `mpadded`) has 0 pixels and 0 pairs after, at every distance. The
plugin's own check (`window.poster.check()`), run on the same pages: not moved, no overflow and no overlap on
either font set, so there the fault is seen by neither the plugin nor the benchmark; pulled up 0.7 em, the
plugin reports 4 px of overlap in the panel and the benchmark reports nothing. No fixture has such a formula.

Fix: cut each piece of maths text to the box of its own token element instead of the formula's root (not
tried here), or add the pixel test above to the self-test as a second opinion.

### BM3. Major. (ii) The block check is new and useful, but it is not "separately written with different methods"

- It closes a real gap: on the PDF that lost the caption, the rule at `0c01f53` gave word recall 0.9949 (above
  the 0.985 limit) and caught the loss only through the Chinese half (0.9851); a caption in Latin letters alone
  would have passed. `blocksMissing` names the caption. This is a tightening.
- What is shared with the plugin's check: the list of blocks is the same expression in both files
  (`…filter((e) => e.getClientRects().length && !e.querySelector("p, li, td, th, figcaption"))`, a clone with
  `math, sup, sub, .num` replaced, blocks under 8 characters dropped), the tool is the same (`pdftotext -raw`),
  and the history is the same: the plugin's check in `db0b7cc`, the benchmark's in the next commit; the
  plugin's cut at raised marks in `7b1ed19`, the benchmark's in the next commit.
- What differs: the matching. Plugin: runs of 12 letters, lost under one half, at least two runs. Benchmark:
  runs of three words (four characters for Chinese), lost under one third, one run is enough. On the pages made
  for B2 they differed twice: the benchmark reported the short caption the plugin cannot see, and it reported a
  hyphenated narrow paragraph that is printed (its own false alarm; from reading `squash`, the hyphen the
  PDF carries at the line end is kept and breaks the run).
- Where they agree and are both wrong: the Hebrew, Arabic, uppercase-ß and ruby blocks (4 of the plugin's 4
  false calls). Where neither can see a loss: words that are printed elsewhere (AP-011-d, see B2b: half the
  page's words are not in the PDF and neither check names a block); blocks under 8 characters (the word count
  catches those only when the words occur nowhere else); text that is in the PDF's text and cannot be seen
  (transparent ink; text cut off from view but kept in the PDF was not constructed here: in the cases tried
  Chromium left clipped-away text out).
- Effect on the benchmark's verdicts: a false reject by the plugin on a clean case is still a failed scenario,
  whatever the benchmark's own detector says, because clean cases are judged by the verdict. So the shared
  fault does not hide B2a; the lack of any right-to-left, hyphenated or ruby fixture does.
- Fix: say in `benchmark/README.md` what is shared. For a second opinion that shares nothing, compare ink: the
  benchmark already rasters the PDF (`pdfRaster`, `gridDiff`); test each block's rectangle for ink in the PDF's
  picture and make a block with no ink a hard disagreement. Add one right-to-left case.

### BM4. Note. (iii) Reading order or drawing order: a correction, with no effect in the cases tried

A word that is not in the PDF is in neither order, so the union cannot hide a lost word; it can only stop a
false alarm of `pdftotext`'s reading order. On nine PDFs made here (three bilingual, one Chinese, tables,
maths, the overflowing fixture, and the two pages made for B2) the union gave exactly the reading-order result:
no word and no claim value was rescued by the drawing order, and what was lost stayed lost. The authors' two examples ("NTU。", "< 0.001") were not
reproduced here. A pre-existing weakness is slightly widened: words and claim values are looked for as
substrings of one stream with all spaces removed (a value "0.95" is "found" inside "10.95"), and the stream is
now twice as long.

### BM5. Minor. (ii) details

- A block counts as present when one third of its runs are found: a caption that lost its second line passes.
- Its own false alarm on automatic hyphenation (above). The template does not hyphenate, so no fixture meets it.
- The self-test (`tools/selftest-detectors.mjs`) covers one fixture and one distance (1.3 em). The table in BM1
  shows the detector starts to report between 0.9 and 1.1 em; a second case near that edge would pin it.

### BM6. Minor. (iv) "False reject" is counted too narrowly

`summarize.mjs`: `false_reject` counts clean render scenarios whose verdict is NEEDS_REPAIR. A clean case that
the export step refused and that `health.mjs` then calls DRAFT (the judge's `render-fail:` and
`not-print-ready` categories) is a refusal too and is not counted. The four edit scenarios are a different kind
and are rightly listed apart. In the 20-scenario subset run here the new section read: clean cases 5, false
reject 0, false pass 0; planted defects blocked 4 of 4, named by `health.mjs` 4 of 4.

### BM7. Note. What was checked about honesty

- The rule in force (`benchmark/lib/l2.mjs:183`): `const missing = (exp.failing || []).filter((id) =>
  !failing.includes(id));` where `failing` is `health.mjs`'s list. The clause that also counted a check named
  by the export step is gone. `summarize.mjs` reports "named by health.mjs" and "named only by the export
  step" apart.
- In the stored runs at `498e78c` and on the hosted run at `0c01f53`, the four AP-011-g scenarios have
  `health.mjs` failing `overflow` only and passed by the old clause. In the subset run here at `a6cb636` they
  have `overflow, density` and pass by the strict rule. How that came about is B4.
- `hosted-0c01f53-runner-fonts-original` and `local-0c01f53-ci-fonts-before` each hold 638 rows, 618 pass and
  20 fail, and list the same 20 scenarios: 14 `false-pass:overlap`, 1 `pdf-content-loss`, 1
  `unstable:own-output`, 4 `edit-overflows-fitted-layout`. The hosted rows record Chromium 153.0.8010.12 with
  the sandbox on; this machine has Chromium 158.
- Subset run here (hosted fonts, 20 scenarios chosen to cover each of the four kinds): 16 pass, 4 fail; the
  four are the edit scenarios, which are neither skipped nor marked as expected.
- Thresholds, cases and expectations: unchanged (above). Expectation changes before `0c01f53` are those the
  first review listed (N3).
- (v) The self-test ran in the five hosted replay logs read: "as written: 0 overlapping pair(s)" and "formula
  pulled up over the sentence above: 20 overlapping pair(s)" on the runner fonts, 19 on the reference fonts.

### BM8. Minor. (vi) What the two hosted font sets do and do not vary

Both jobs use the same runner image and the same pinned browser (Playwright 1.63.0, Chromium 153); the
"reference" job adds three font packages to the "runner" set. They vary fonts only. The second browser build is
this development machine (Chromium 158, root, sandbox off). No run on another operating system, on an installed
Chrome or Edge, or in the Remote environment.

---

## False passes and false rejects found by this review

Kept apart, as the two are different errors. Each is described under the finding named.

| False pass (something wrong goes through with a tick) | False reject (something right is refused) |
|---|---|
| A1: a table under another table's caption, `✓`, accepted as a source | A3: a sentence wholly in bold closed with a full stop; `<strong>Step one.</strong>` as a label; `<td>Author Name</td>` |
| A2: a crop that cuts a filled picture or bars, `✓` | B2a: Hebrew and Arabic text, ß under uppercase, ruby text: `✗ print-size` on a PDF that carries them |
| A3: the template's key-finding line passes `placeholders` | B4: `✗ density` ("a page of a paper") on a small-board poster with one line over (a wrong second failure; the verdict was already NEEDS_REPAIR) |
| A5: a crop redone from another PDF when the record has no hash, `✓` | BM3: the benchmark's own block check reports a hyphenated paragraph that is printed (not met by any fixture) |
| A6: `--anonymous` with a term of punctuation only passes | |
| B2b: a short caption or a table missing from the PDF: `✓ print-size` | |
| B2c: `✓ print-size` and PRINT_READY when the text was not compared | |
| BM2: formula ink over text, seen by neither the plugin nor the benchmark | |

None of these is set off by a benchmark fixture as the benchmark is run, so none shows in the benchmark's own
counts (subset run here: false pass 0, false reject 0).

---

## What still rests on self-evaluation

- The builder, the fixer, the first reviewer and this reviewer are automated agents of the same kind. No person
  has rated a poster, read a table file against its page, or looked at the pictures of the 14 scenarios.
- Every benchmark input comes from one generator (seven invented topics, three translations, the plugin's own
  template). The faults found in this review (right-to-left text, a full stop after bold text, a figure wider
  than the text block, a caption far from its table, a small board with one line over) are all outside what
  that generator makes. A benchmark that passes says the plugin handles the generator's posters.
- The benchmark's detectors and the plugin's checks are written by the same author in the same sessions, and
  at least one pair (BM3) shares its design. The pixel test in BM1 is, as far as this review saw, the only
  measurement of a page that was written outside the authors' sessions, and it was written by this reviewer, an
  agent of the same kind.
- No run inside a real Antigravity agent session exists. Level 3 is not run. Nothing here changes that.
- The four edit scenarios, the blank-space figures and the layout quality of passing posters are measured by
  scripts only.

## What I did not check

- No full benchmark run, no full `evals/run.mjs` run (one test only, on three font sets), no run with the
  browser sandbox on, none as an unprivileged user, none on macOS or Windows, none in Remote.
- The hosted jobs were read, not re-run; three of the eight failed replay logs were not opened.
- AP-001-b among the 14 overlap scenarios; the plugin outputs of 12 of the 14 (two were pixel-tested).
- The mechanism behind the lost caption (why Chromium prints the last row differently); only that the rule
  removes it on Chromium 158. Chromium 153 was not available here.
- A font without a usable text mapping in the PDF (none of the fonts here produced one); a PDF whose text is
  present but covered or clipped.
- `claims.mjs` against the wrongly captioned table file (the acceptance is read from `claims.mjs:191`, not run).
- The editor's drag bars, Swap, Undo and the style menu; the warning while a bar is dragged; a poster whose
  pictures load slowly.
- C4, C5 and C6 beyond the synthetic pages described. Real papers were not used.
- The documents (`docs/audit/cross-environment/`, the pull request text, `CHANGELOG.md`) were not reviewed:
  this review is of code, tests, benchmark code and stored results. Whether the documents now say what this
  review found is for the next pass.
- C8 to C14 and every non-code item of the first review.
- Whether `a6cb636` is still the head of the branch on the code host.

## Limits of this review

- The reviewer is an automated agent, a language model of the same kind as the agent that wrote the code and
  the first review. It was started by the lead session with a brief the lead wrote; the brief named the changes
  to look at and suggested inputs to try. It saw none of the authors' conclusions, but it shares their training
  and is likely to share blind spots. This is independence of context, not of kind.
- Everything ran in the authors' container, with their browser, their Poppler and their two font
  configurations. A fault that needs another machine to show would not have been found.
- The review took a few hours and chose where to look. A clean result in B1 and B3 means "not found in the
  cases listed", nothing more.
- Severity is a judgement. The counts are 0 Blockers, 6 Majors (A1, A2, A3, B2a, B4, BM3), 13 Minors (A4, A5,
  A6, B2b, B2c, B2d, B5, B6, B7, BM2, BM5, BM6, BM8) and 6 Notes (B1, B3, BM1, BM4, BM7, and the section on
  self-evaluation).

## Appendix: what was run, in numbers

- Renders with and without the print rule: 6 of `print-last-row` (three font sets), 1 with bleed, 21 pairs on
  other fixtures and options.
- Layout stability: 12 fixture and font pairs × 3 runs of `best`, plus one run each at `0c01f53`; 12 other
  starting states × 3 runs; 15 runs of `columns-2`.
- Detector comparison (before, after, pixels): 7 + 8 + 8 pages on two font sets, and 2 of the plugin's own
  layouts on the hosted set.
- Benchmark subset at `a6cb636`, hosted fonts, 2 workers: 20 scenarios (5 formula renders, the bilingual
  render that lost its caption, 4 wall-of-text renders, 2 stability, 8 text edits): 16 pass, 4 fail.
- Test PDFs made for this review: 6 pages for tables, 5 for figures. Poster variants made from the `bio`
  fixture for A3, A4, A6, B2, B4 and B6: about 35.
