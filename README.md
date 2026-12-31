# Academic Poster

Turn papers, drafts, figures, and research in progress into editable, print-ready academic posters.

Researchers often work with unpublished results, preliminary findings, and materials that cannot be shared
publicly. This open-source Antigravity plugin supports local rendering, source traceability, and offline
editing, with no additional API keys or hosted backend.

[Security](SECURITY.md) · [Privacy](PRIVACY.md) · [Installation](#install) · [Examples](examples/bioevidencebench/) · [MIT License](LICENSE)

![Eight looks of the same checked BioEvidenceBench poster](docs/images/looks.png)

<sub>Eight looks of the author's own BioEvidenceBench poster (A1 portrait, 34 numbers traced to the source). One command builds styles, palettes and grids of the same checked content; pick one by letter. The poster, its sources and its reports are in [examples/bioevidencebench](examples/bioevidencebench/).</sub>

```text
# From research in progress
/academic-poster Build an A1 poster from this repo's README, results/ and figures/

# From a paper
/academic-poster Make a NeurIPS 2026 poster from paper.pdf

# From a LaTeX project
/academic-poster Build a 48x36in poster from ./overleaf-src with 3mm bleed
```

Local rendering does not make the whole session offline: whatever you share in a conversation is still seen by
the agent's model. See [PRIVACY.md](PRIVACY.md).

**How it works:** ask for the board size and colour first → trace numbers and figures back to your source files → show three narrative drafts and up to a dozen looks side by side → export an exact-size PDF alongside an editable HTML file.

## What it takes care of

**1. Numbers that drift from the paper.** The plugin traces numerical findings back to source files and flags
missing or inconsistent evidence. Where a script cannot judge, the report lists the item for the author to
confirm. Tables in a PDF are read into rows and cells, so a number can be pinned to its
column and a value from the wrong column fails; this holds only for a table that was read correctly. Most
table files come out marked unchecked and are refused as a source until every row has been compared with the page and
the mark removed; an unmarked one still needs that comparison.

![Numbers traced to their sources](docs/images/numbers.png)

**2. Figures with no provenance.** Figures come from the work itself (LaTeX, PDF or workspace files) at print
resolution, each recorded with its source, page, crop box and SHA-256. One figure that prints too coarse can
be cropped again, sharper, without touching the others.

![Figures come from the work, with a record of where](docs/images/figures.png)

**3. Clipped text, squeezed figures, the wrong print size.** The poster is laid out and measured in a real
browser, and the PDF is read back to check its exact page size. Panels stay in the order you wrote them, and
rendering an unchanged poster again leaves it as it is.

![Laid out and measured in a real browser](docs/images/layout.png)

**4. "Looks done" without being checked.** Quality and verification coverage are always reported apart; a
check that could not run is never counted as a pass. Optional checks, such as decoding the QR code, are listed on their own and do
not count towards coverage.

![Honest about what was checked](docs/images/verdict.png)

**5. Every venue has its own board.** Pick a common size by name (`A0`, `A1` or `A2`, portrait or landscape),
or give the venue's own size, such as `--size 140x90cm` or `48x36in`. The
same checked poster is laid out again for that board, with optional `--bleed 3mm`, and printed at its exact
physical size.

![One poster, every board](docs/images/sizes.png)

**6. Double-blind submissions.** Ask for an anonymous poster and give the names to look for: a check searches
the poster's text and its PDF for them, and for addresses, QR codes and an author line. It does not read
pictures, so figures still need a look.

## Stays editable in any browser

The delivered `poster.html` carries a screen-only toolbar: edit text inline, swap panels, drag the yellow
dividers, switch presets or styles, pick a colour (keeping 4.5:1 title contrast), undo, save and print. It
needs only its `fig/` folder beside it; `--portable` also writes a single file with the images inside. If you
edit a traced number by hand, it is underlined and reported as user-modified. Update its record and run
`claims.mjs --accept-edits`: the mark clears only when the new value agrees with the source and every check on the ledger passes. If an edit makes a
panel's text too long for its box, the toolbar says so at once and names the panel; the export refuses the page
until the text is cut, the page is laid out again, or, for a panel at most two lines over, **Repair** is pressed:
one row boundary moves by at most 2% of the page height, type, columns, order and images stay, and Undo puts it
back (`render.mjs --layout keep --repair` does the same from the command line; `--repair-limit lines` lets the
boundary move by two lines of body text where that is more than 2% of the page, which large type on a small board needs).

![Offline browser editing toolbar with hand-edit check](docs/images/edit.png)

## Known limits of the number check

Numbers beside Chinese, Japanese or Korean text, leading decimals (`.87`), `<math>` values, inline SVG `<text>`,
counts in 1800–2099 (`2048 tokens`), the upper end of a range, full-width digits and units such as `300K` or
`73ms` are checked. Still not checked: a number joined without a space to a single letter that is also part of
names (`73B`, `73G`, `73d`, `73m`), or numbers drawn as pixels inside raster figure files. Write a space before
single-letter units.

A passing check does not mean that every number was verified. Before you publish or print, check the key
numbers against the original paper yourself.

**数字检查的已知限制**

紧贴中日韩文字的数字、前导小数（`.87`）、`<math>` 公式数值、内联 SVG `<text>`、`1800–2099` 范围内的计数（如 `2048 tokens`）、范围上限、全角数字，以及 `300K`、`73ms` 这类连写单位都会检查。
仍不检查的是与常作名称的单字母无空格连写的数字（如 `73B`、`73G`、`73d`、`73m`），以及位图图片像素中的文字。单字母单位前请加空格。

检查通过不代表所有数字都已验证。正式发布或打印前，请自行对照原始论文核对关键数字。

## Install

Clone this repository and install the plugin with the Antigravity CLI:

```bash
git clone https://github.com/dekunsun/academic-poster-antigravity.git
cd academic-poster-antigravity
agy plugin install ./plugins/academic-poster
```

Then type `/academic-poster` in any session.

### Prerequisites

| Need | For |
|---|---|
| Node.js 18 or later | Every script. No npm packages are installed by the plugin. |
| Playwright, driving its own Chromium or a Chrome, Chromium or Edge already on the machine | Layout checks, the PDF and the preview, with the browser's sandbox on. With a browser already installed, the small `playwright-core` package is enough. Install it for yourself, not beside a poster: `npm install --prefix ~/.academic-poster playwright-core`. The scripts load it only from the plugin's folder, `NODE_PATH`, `~/.academic-poster` and Node's own global module folder beside the `node` binary, never from the working folder or the poster's folder. Without a browser, or when the sandbox cannot start, the poster HTML is kept, the layout checks do not run, and the result is reported as `NOT_VERIFIED`. |
| Poppler (`pdftotext`, `pdftoppm`, `pdftocairo`) | Reading PDF inputs: text, tables, page images and figure crops, and comparing the exported PDF's text with the page. Not needed when the input is LaTeX, text or image files, though without `pdftotext` the final verdict stops at `PDF_UNVERIFIED`. |

If the machine has no Chrome, Chromium or Edge, install Playwright with its own Chromium instead. Both commands
are needed: the first does not download a browser.

```bash
npm install --prefix ~/.academic-poster playwright
npm exec --prefix ~/.academic-poster -- playwright install chromium
```

No additional API keys, accounts or developer-operated services.

## Repository

| Path | Contents |
|---|---|
| `plugins/academic-poster/` | The plugin: the only part that is installed |
| `examples/bioevidencebench/` | A1 portrait poster built from a paper, with its sources, evidence records and reports |
| `examples/speclab-48x36in/` | 48 × 36 in landscape work-in-progress poster built from a research repository (`newspaper` 4-column layout, 3 mm bleed) |
| `evals/` | The offline test suite and its fixtures; run on every push by [CI](.github/workflows/ci.yml) |
| `benchmark/` | Deterministic L0/L1/L2 benchmark suite (54 synthetic cases, 638 scenarios) and `--repair` evaluation |
| `docs/images/` | The pictures on this page |

**Status:** version 1.1.0, tested on Ubuntu with Node.js 22, Chromium and Poppler across `evals/` and the 638-scenario `benchmark/` suite. The offline tests also pass on hosted macOS and Windows runners (on Windows two that need a shell script as a stand-in browser are skipped); see [`docs/audit/integration-rc3/RC3.md`](docs/audit/integration-rc3/RC3.md). The benchmark has been run on Linux only.

## Security, privacy and terms

- **Security:** what runs, what it reads and writes, network, untrusted input, and what the checks guarantee.
  See [SECURITY.md](SECURITY.md).
- **Privacy:** the plugin collects no data and has no backend; rendering blocks web requests. See [PRIVACY.md](PRIVACY.md) and
  [TERMS.md](TERMS.md).
- **Independence:** Academic Poster is an independent project, not affiliated with or endorsed by Google.

## Licence

MIT. See [LICENSE](LICENSE).
