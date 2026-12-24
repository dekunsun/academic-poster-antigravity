# Evidence: `claims.json`

Every number that can appear on the poster is listed here before any layout. The poster binds each displayed
number to its record with `data-claim="<id>"`.

`claims.mjs` reads **all** visible text, not just the tagged numbers. Any number outside a `data-claim` fails as
UNTRACED_NUMBER, also when it happens to equal some claim's value: "16 seeds" is not covered by a claim about
16 pages. When a claimed number appears a second time, wrap it again with the same id. Not counted:
- panel numbers, and labels such as "Fig. 3", "Table 2", "Tables 2–5", "Figs. 3 and 4", "§5.6" or "arXiv:0000.00000";
- names with digits: ResNet-50, T5-11B, L2, 3D, hit@50;
- names with a slash (ViT-B/16) and run labels ("seed 3", "fold 5", "layer 12");
- years, subscripts, affiliation marks in the masthead, and maths in `<math>`.

Two values joined by a slash ("0.60/0.64") are still two numbers. A number beside Chinese, Japanese or
Korean text, or written in full-width digits (９５％), is a number like any other.

For anything else that is not a finding (a model called "Gemma 4", "Fix 1", an RTX 4090, a licence version),
wrap it in `<span data-noclaim>`. Use that sparingly: a result is never a non-finding.

## Format

```json
{
  "version": 1,
  "sources": {
    "root": "../my-project",
    "repository": "https://github.com/me/my-project",
    "commit": "3f2c1ab"
  },
  "claims": [
    {
      "id": "C1",
      "value": "0.95",
      "unit": "value F1",
      "status": "Verified",
      "source": { "file": "README.md", "locator": "Finding 1, table row 2", "quote": "| Modern OCR | 0.95 | 0.98 |" },
      "conditions": "Butler test pages, modern OCR",
      "qualifiers": []
    },
    {
      "id": "C3",
      "value": "+0.35",
      "unit": "value F1",
      "status": "Derived",
      "derived": { "from": ["C1", "C2"], "formula": "C1 - C2", "decimals": 2 },
      "conditions": "same pages as C1 and C2"
    }
  ]
}
```

### `sources`
- `root` is the folder the source files live in, relative to `claims.json`.
- A source file may be the PDF itself (`"file": "paper.pdf"`): `claims.mjs` reads it with `pdftotext -layout`.
  Copy quotes from that output (`pdftotext -layout paper.pdf -`), where a table row comes out as one line.
  Do not cite a text copy you made of the PDF: nobody checks that copy against the paper.
- A table of the PDF is better cited from the file `tables.mjs` made of it (`"file": "tables/table-2.md"`,
  with `tables.mjs paper.pdf --out <root>/tables`): in the PDF's text, table columns can stand one space
  apart, so `cell` cannot tell them apart there. Cite the PDF itself for running text and for a table that
  `tables.mjs` left out. A table file whose first line is `<!-- UNCHECKED: ... -->` is refused as a source
  (`SOURCE_UNCHECKED`, not verified): compare every row with the page it names, correct the file, delete that
  line, then cite it. Compare an unmarked table file with its page too; no one has checked it.
- `repository` and `commit` record where a public source can be fetched, so anyone can check it.
- `claims.mjs --sources <dir>` overrides `root`.

### Each claim

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Short and unique (`C1`, `C2`, …) |
| `value` | yes | Exactly as it will be shown (`0.95`, `14 / 34`, `−0.0053`, `198:1`) |
| `unit` | yes | What the number measures |
| `status` | yes | See below |
| `source` | yes, except Derived | `file` (relative to the sources root), `locator` (table, section, line, key), `quote` (copied from the file, unchanged), and for a table row `cell` (see below) |
| `conditions` | yes | Baseline, dataset, split, setting: whatever the number depends on |
| `qualifiers` | no | Words that must stay next to the number on the poster ("exploratory", "single run", "in 2 of 3 settings") |
| `derived` | Derived only | `from` (claim ids), `formula` (`+ - * / ( )`, ids, numbers), `decimals` |

### Quotes
- **Copy them; never paraphrase.** The check ignores Markdown emphasis (`**`, `_`, backticks), table pipes
  and line breaks, but nothing else.
- For a long passage, quote the shortest span that contains the number.
- To skip words in the middle, use `...`. The parts must be in the file in that order, within about 3,000
  characters of each other.
- A word broken across lines with a hyphen (`evalu-` / `ation`) matches either way.
- Numbers are read as numbers: `1,234` is 1234, but `1.76 312.0` stays two numbers. Number words count
  inside a claim (`nine` never matches a quote that says `eight`). A number word in running text ("three
  seeds") is not required to have a claim: write a finding as a digit so it is checked.
- Both ends of a range are checked: `7–27` needs 7 and 27 in the quote.
- **Exact match.** Every number in `value` must be in the quote as written: same digits, same sign, same
  exponent (`10⁻³`, `10^-3` and `1e-3` each match only themselves), the same comparison sign (`<`, `>`, `≤`,
  `≥`, `≈`; a `∼` or `≃` before a number in the source means "about", so record and show it as `≈`) and the
  same `%` or unit word right after it (`5 mg` is not `5 g`; `95%` is not `95`). The poster
  must then show `value` itself, character for character.
- **Rounding only when declared.** To show `0.95` for a quoted `0.9512`, add `"rounded": true` to `source`.
  Without it the check fails. Rounding never changes a sign, and any other change is Derived.
- **What no script can judge.** Whether the unit, baseline and conditions stated on the poster are the ones
  the source means. `claims.mjs --json` lists every claim's `unit` and `conditions` under `humanReview`; tell
  the person to confirm them.
- **Sources folder.** `sources.root` in `claims.json` must be inside the folder that holds `claims.json`.
  A wider folder has to be given by the person, with `--sources <folder>`.
- **After a hand edit** in the browser, the number stays flagged. Update its record and quote, then run
  `claims.mjs --accept-edits`: the mark is cleared only if the new value passes its source check.
- **Table rows.** A row holds several numbers, so a value from the wrong column would still be "in the
  quote". Give `"cell": n`, the 1-based position of the value among the row's non-empty cells (split by `|`
  or by two or more spaces). The check then requires the value in that cell.
- **Rows of a Markdown table** (a `.md` file with `| a | b |` rows, such as `tables/table-2.md`): quote the
  whole row. `cell` is then the column, counted from 1 in the file's own row between its pipes; an empty
  cell and a `-` each count. So `"quote": "| Ours | 0.81 | 0.92 |", "cell": 3` pins 0.92, and `"cell": 2`
  with the value 0.92 fails as WRONG_CELL.

## Checking a poster someone else made

There is no `claims.json`. Build it from the poster: for each number, find the sentence or table row in the
supplied sources that states that quantity, for that condition. Matching digits are not enough: "0.91" as an
F1 score is not traced by a "0.91" that is a learning rate. A number you cannot place is reported as
untraced; do not mark it `data-noclaim` and do not look for a looser quote. Numbers inside chart images are
not checked by any script: compare each chart with its claims by eye and say that you did. No report lists
`data-noclaim` spans, so list every one you added, with the reason, yourself.

## Statuses

| Status | Use when | On the poster |
|---|---|---|
| Verified | The quote is in the source file and contains the value | Allowed |
| Derived | Computed from Verified or Derived claims; the formula reproduces the value | Allowed; say "difference", "ratio" and so on |
| Unverified | The source exists but cannot be checked by machine (a scan, a photo, a talk) | Allowed only on a draft; the report lists it |
| Conflicting | The source says something else | Not allowed: fix the poster or the record |
| User-modified | Edited by hand after it was checked | Draft until re-checked |

`claims.mjs` decides Verified and Conflicting by reading the file. The `status` you write is a claim about
the evidence, and the script tests it:
- a Verified record whose quote is not in the file, or whose quote lacks the value, fails as Conflicting;
- a Verified record whose file cannot be opened is NOT VERIFIED.

**Qualifiers** must sit with their number on the poster. They count only in:
- the same sentence block, list item, stat card or table row;
- for a table, its caption and header row;
- for a table or a group of stat cards, the sentence right before it;
- the panel's lead sentence (`.lede`).

Write the qualifier as the poster says it: "one submission" is not found in "one borderline submission".

## Final re-check, before delivery

Read every sentence with a number and compare it with its record:

1. **Number and unit.** Same digits, same unit, same rounding direction.
2. **Baseline.** "+0.35" says over what.
3. **Conditions.** Dataset, split, model, setting.
4. **Qualifiers.** "suggests" stays "suggests"; "exploratory", "single run" and "n = 3" stay attached.
5. **Scope.** No claim broader than the source: one dataset is not "in general".

Then run `claims.mjs` again.

## Never

- Invent a number, a result, a figure, an error bar or a significance mark.
- Fill a box with plausible results the work does not have. Leave it out and say so.
- Invent affiliations, venues, acceptance or funding.
- Settle a contradiction by picking the nicer number, by editing a source file, or by marking a result
  `data-noclaim`. Ask once; with no answer, leave the item out and call the poster a draft.
