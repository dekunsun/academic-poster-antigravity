# Evidence: `claims.json`

Every number that can appear on the poster is listed here before any layout. The poster binds each displayed
number to its record with `data-claim="<id>"`.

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
- `repository` and `commit` record where a public source can be fetched, so anyone can check it.
- `claims.mjs --sources <dir>` overrides `root`.

### Each claim

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Short and unique (`C1`, `C2`, …) |
| `value` | yes | Exactly as it will be shown (`0.95`, `14 / 34`, `−0.0053`, `198:1`) |
| `unit` | yes | What the number measures |
| `status` | yes | See below |
| `source` | yes, except Derived | `file` (relative to the sources root), `locator` (table, section, line, key), `quote` (copied from the file, unchanged) |
| `conditions` | yes | Baseline, dataset, split, setting: whatever the number depends on |
| `qualifiers` | no | Words that must stay next to the number on the poster ("exploratory", "single run", "in 2 of 3 settings") |
| `derived` | Derived only | `from` (claim ids), `formula` (`+ - * / ( )`, ids, numbers), `decimals` |

### Quotes
- **Copy them; never paraphrase.** The check ignores Markdown emphasis (`**`, `_`, backticks), table pipes
  and line breaks, but nothing else.
- For a long passage, quote the shortest span that contains the number.
- To skip words in the middle, use `...`. Each part on either side must be in the file.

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
