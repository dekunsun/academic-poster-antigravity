# Checks and reports

Every check ends in one of five states:

| State | Meaning |
|---|---|
| `PASS` | Ran and passed |
| `ADVICE` | Ran; worth a look; never blocks |
| `FAIL` | Ran and failed; a hard gate blocks print-ready |
| `NOT_VERIFIED` | Applicable, but could not run (no browser, no source file, no `fc-list`, no text tool). Never counted as a pass |
| `N/A` | Not applicable to this poster (such as `math-font` when the poster has no `<math>` elements). Excluded from the required-checks denominator |

## Hard gates

| Gate | Script | Fails when |
|---|---|---|
| `evidence` | `claims.mjs` | A Verified quote is not in its source (in order, within 600 characters for `...` quotes), or does not contain the value as a single token with matching sign, comparator and unit, or the value is not in its `cell` (`...` wildcards are refused with `cell`); a Derived formula does not reference all `derived.from` ids or does not reproduce its value; a displayed number (or a sign/comparator/`%` immediately outside its span) differs from its record; any number in the poster's text, `<math>`, inline `<svg><text>` or custom CSS `content:` has no claim; an id is unknown |
| `qualifiers` | `claims.mjs` | A claim's qualifier is missing, hidden or negated beside its number (same sentence, item, card or row; or the sentence framing the table or cards; or the panel's lead) |
| `overflow` | `render.mjs` | Text is clipped, overflows its panel, blocks in a panel overlap, or the grid overflows the page. The detail names each panel, the pixels and about how many lines of its text are over (also as `panels` in the JSON); with `--layout keep` it lists the ways out, least change first, among them `--layout keep --repair` (below). A fitted text panel has under one line to spare, so a hand edit that adds a line is refused until text is cut or the page is laid out again: that is the intended behaviour, not a fault to work around |
| `images` | `render.mjs` | An image fails to load, or a figure is drawn out of shape (stretched, squashed, or cropped by `object-fit`) |
| `figure-size` | `render.mjs` | A figure is drawn under 3% of the page height (advice under 8%, or when the figure's own lettering would print under about 12 pt: `figures.mjs` records the size of the small lettering in each PDF crop, and both `render.mjs` and `health.mjs` use it) |
| `figure-provenance` | `figures.mjs --check` | Any non-logo, non-QR `<img>` (`src` or `srcset`) in `<body>` is missing, remote, embedded as `data:`/`blob:`, unlisted in `figures.json`, or has a SHA-256 that differs from `figures.json` |
| `print-size` | `render.mjs`, `health.mjs` | The PDF page differs from the board (plus bleed) beyond tolerance, `pdftotext` fails to read the PDF (corrupt or unreadable PDF), or a block of text on the page is missing from the PDF's text. When `pdftotext` (Poppler) is not installed (`ENOENT`), the page size is checked, `health.mjs` warns with `pdfTextCompared: false`, and the verdict stops at `PDF_UNVERIFIED` (`exit 3`). In `health.mjs` it passes only for the PDF that `render.mjs` exported, matched by SHA-256, while the poster and every picture (`src` and `srcset`) on it are unchanged since; otherwise `NOT_VERIFIED` |
| `active-content` | `render.mjs` | The poster holds a script other than the plugin's own, an inline event handler, a `javascript:` link, a frame, an embedded object, a form, a page refresh or a non-local link/base in its head. Nothing is rendered |
| `fonts` | `render.mjs` | A character on the poster has no font in the element's own font stack |
| `placeholders` | `render.mjs` | An element whose whole text is the template's own ("Author Name", "Replace with the problem.", "Step one.", "Source and licence of figures") or filler ("TODO", "XX%", "Lorem ipsum") is still on the poster: replace it or remove the element (`<td>.</td>` in an empirical table is allowed). Also fails when a panel has a title and nothing in it: fill it or remove the panel |
| `density` (wall of text only) | `render.mjs` | Over 1,500 words per square metre **and** body type under the board's floor. Every other density finding is advice (see below) |

### Asked for: `anonymity`

`health.mjs poster.html --anonymous '<name>; <institution>; ...'` (or `--anonymous @terms.txt`, one term a
line) adds one more check. It is not one of the required checks and does not count towards coverage, but a
`FAIL` makes the verdict `NEEDS_REPAIR`.

- **Searched:** the poster's text (including across `<sup>` markers), every attribute value, comments and style sheets (decoding CSS hex escapes and joined string literals), and, when a PDF was
  exported, that PDF's text and document properties. Case, spacing, compatibility forms, invisible characters
  and a small set of look-alike letters are folded before comparing.
- **No terms, no check:** with no usable term (empty, one letter, a list file that is empty or cannot be read,
  another flag taken as the value) it exits 2 and reports nothing as passed.
- **Fails on:** any term given; an e-mail address; an address that names an account (a code host, a model
  hub, a researcher id); a QR code; any `.byline` element carrying text beyond anonymous submission boilerplate.
- **Advice only:** an acknowledgement, a funding statement or grant number, a first-person self-citation.
- **Not done:** pictures are not read. Names, logos and watermarks inside a figure have to be looked for by
  eye. It finds only the terms it is given (no name variants or initials it was not given, no obfuscated
  e-mail address), and it does not look at `claims.json`, `figures.json` or the
  reports, which can quote the source.

## Advice

| Advice | Raised when |
|---|---|
| `math-font` | `N/A` when the poster has no `<math>` elements; `PASS` when an OpenType maths font is installed; `ADVICE` when `<math>` is used on Linux and `fc-list` confirms no OpenType maths font is installed (`apt install fonts-stix`); `NOT_VERIFIED` when `<math>` is used on Linux and `fc-list` could not run (reduces coverage below 100% so the poster stays `DRAFT`) |
| `figures` | Fewer than two figures from the work |
| `colours` | More than two main hue families besides neutrals |
| `alignment` | Column bottoms in a band differ by more than 1% of the page height (text and figure panels alike) |
| `whitespace` | More than 12% of the page is unused, or one panel has a bare patch: a blank rectangle of 2.5% of the page, or of over a third of its panel and 1.5% of the page (beside a small figure, inside a `.split`, under a short list). Also when the blank strips around a figure that does not fill its box reach 2% of the page. The advice names the panel; its first number is never smaller than the bare patches it names (then it reads "at least N%") |
| `density` | More than 600 words per square metre (aim for 400–600). Only the panels are counted. This check becomes a **hard failure** in one case, the wall of text: over 1,500 words per square metre **and** body type under the board's floor (24 pt on A0, scaled by the board's area). Over 1,500 with type at or above the floor, as on a small board, stays advice, and so does a page that is a line over with its layout kept. `health.mjs` looks at the poster with its layout kept, where a wall of text shows only as `overflow`; when the count is over 1,500 and the page overflows it fits the page again in a dry run and fails `density` only if that fit needs type under the floor |
| `type` | Body text under 24 pt × √(board area ÷ A0 area) printed: 24 pt on A0, 17 pt on A1. Or any text under the note size, except maths, subscripts and superscripts |
| `resolution` | A pixel image under 150 ppi at print size. Vector figures are exempt |
| `key-finding` | The key finding is missing, or longer than 35 words |
| `contrast` | Text under WCAG AA (4.5:1, or 3:1 for large text), in normal or simulated colour-blind vision |

## Quality score and coverage

`health.mjs` runs the checks above and reports two numbers.

- **Quality score**, 0–100: a weighted share of applicable checks that ran.
  - `PASS` scores 1, `ADVICE` 0.5, `FAIL` 0.
  - `NOT_VERIFIED` and `N/A` checks are left out of the score.
- **Verification coverage**: applicable required checks that ran ÷ all applicable required checks (`19/19` when the poster has no `<math>`, `20/20` when `<math>` is present).
- **Optional checks** are reported on their own line and never count towards coverage when `NOT_VERIFIED`. Today there is one:
  QR decoding, which needs `jsqr` and `pngjs`
  (`npm install --prefix ~/.academic-poster jsqr pngjs`). If those packages are installed and a QR code on the poster is unreadable (`FAIL`), `health.mjs` fails the poster (`NEEDS_REPAIR`).
- The report also says how the browser ran (`summary.browserSandbox`).

| Check | Weight |
|---|---|
| evidence | 20 |
| qualifiers | 8 |
| overflow | 10 |
| images, figure size, figure provenance | 4 + 4 + 4 |
| print size | 6 |
| fonts | 4 |
| math-font (when `<math>` is used; `N/A` otherwise) | 2 |
| placeholders | 4 |
| whitespace, alignment | 4 + 4 |
| active content | 4 |
| density | 4 |
| type | 6 |
| contrast | 10 |
| key finding | 4 |
| figures, colours, resolution | 1.5 + 1 + 1.5 |

A high score with low coverage is not a verified poster; the report says so on its first line.

## The repair of a kept layout

`render.mjs --layout keep --repair` and the editor's **Repair** button do one thing: a row whose panel is too
tall after a hand edit takes the height it lacks from the nearest row that can spare it (including stacked rows inside a vertical column when `data-flow="cols"` is active). `--layout keep` without
`--repair` never does this.

| It will | It will not |
|---|---|
| Move a row boundary by at most 2% of the page height, for a panel at most two lines of its text too tall (with `--repair-limit lines`: 2% of the page height or two lines of body text, whichever is more) | Change the type size, the columns, the order of the panels or the height of any other row |
| Make a figure in the row that gives the height at most 8% shorter | Crop or distort a picture, let a figure fall under the height the checks call small, or let any block overflow or lie over another |
| Keep the poster as it was as `<name>.before-repair.html` (the editor: Undo); a later repair keeps its own copy beside it (`-2`, `-3`, ...) and never replaces an earlier one | Run in `health.mjs`, or without being asked |
| Do nothing and say why when a limit would be passed, and do nothing when the page already fits (a second run changes no byte) | Count as a pass by itself: the repaired page goes through every check and the PDF comparison like any other |

The report has it under `repair`: `applied`, `moves` (`row`, `from`, `px`, `pctOfPage`, `shifted`), `figureLossPct`,
`before`, or `why` when nothing changed.

## Verdict

| Verdict | When |
|---|---|
| `PRINT_READY` | No `FAIL` (including no unreadable QR code); coverage 100%; no claim Unverified, Conflicting or User-modified; and the exported PDF's text was compared with the page. It describes the exported PDF named in the report, and no other file |
| `PDF_UNVERIFIED` | Everything that `PRINT_READY` needs except the last: the PDF's text could not be compared with the page because Poppler (`pdftotext`) is not installed. (If `pdftotext` is installed and fails to read the PDF, `print-size` fails with `NEEDS_REPAIR` instead.) Exit code 3, as for `DRAFT`; `pdfTextCompared` is `false` in the JSON |
| `DRAFT` | No `FAIL`, but some check was `NOT_VERIFIED` or some claim is not settled |
| `NEEDS_REPAIR` | At least one `FAIL` |

The report also gives three stages: `HTML_VALIDATED` (the page checks ran and none failed), `PDF_EXPORTED`
(`render.mjs` wrote a PDF for this poster) and `PDF_VERIFIED` (that PDF is unchanged and its page size is
right).

## Repair rounds

1. `render.mjs --round <n>` records the round in the report.
2. After round 3 with any `FAIL` left, it stops with `STOP_AFTER_3_ROUNDS`, the remaining failures and one
   suggestion: another preset, a larger board, or less content.
3. It does not try a fourth round.

Prefer fixes that change the structure:
- move a panel;
- change a preset;
- rebalance `--rows` and `--cols`;
- cut words;
- swap in a clearer figure from the same work.

Do not add one-off inline styles or new colours to patch a single panel.

## Report

`health.mjs --json` prints the full report. `render.mjs` writes `<stem>-report.json` with the layout and
print checks only; its verdict is never PRINT_READY, because it does not check the evidence.

```json
{
  "verdict": "DRAFT",
  "why": "1 check(s) could not run (print-size)",
  "stages": { "HTML_VALIDATED": true, "PDF_EXPORTED": false, "PDF_VERIFIED": false },
  "deliverable": null,
  "qualityScore": 94,
  "coverage": 0.947,
  "warning": "Coverage is 95%: the quality score covers only the checks that ran. This poster is not verified.",
  "board": { "name": "A1-portrait", "mm": [594, 841], "bleedMm": 0 },
  "claims": { "verified": 33, "derived": 1, "unverified": 0, "conflicting": 0, "userModified": 0, "notVerified": 0 },
  "checks": [{ "id": "overflow", "state": "PASS", "detail": "…" }],
  "optional": { "qr": { "id": "qr", "state": "NOT_VERIFIED", "detail": "…" } },
  "summary": {
    "requiredChecks": "18/19",
    "numericEvidence": "34/34",
    "figureProvenance": "PASS",
    "pdfDimensions": "not verified",
    "qrDecoding": "not verified",
    "browserSandbox": "on"
  }
}
```
