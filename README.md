# Academic Poster

**Academic Poster** is an open-source Antigravity plugin that helps researchers turn papers, drafts, figures and
work-in-progress research into editable, print-ready academic posters, with every number checked against its
source.

Researchers often work with unpublished results, preliminary findings and materials that cannot be shared
publicly. The plugin's scripts run on your own machine and make no network requests, and the poster is a single
HTML file you can open and edit offline. (Whatever you share in a conversation is still seen by the agent's
model; see [PRIVACY.md](PRIVACY.md).)

By Dekun Sun.

```text
# 1. From a paper PDF, formatted for a venue board
/academic-poster Make a NeurIPS 140x90cm poster from paper.pdf

# 2. From a LaTeX or Overleaf folder, with print bleed
/academic-poster Build a 48x36in poster from ./overleaf-src with 3mm bleed

# 3. Before a paper exists: straight from a research repository
/academic-poster Build an A1 poster from this repo's README, results/ and figures/
```

![Eight clean looks of the same checked BioEvidenceBench poster](docs/images/looks.png)

<sub>Eight looks of the author's own BioEvidenceBench poster (A1 portrait, 19 source-checked numbers, 4 figures at 150+ ppi, 3.8% empty space). One command builds a dozen styles, palettes and grids of the same checked content; pick one by letter.</sub>

**How it works:** ask for the board size and colour first → check every number and figure against your source files → show three narrative drafts and up to a dozen looks side by side → export an exact-size PDF alongside one editable HTML file.

## What it fixes

**1. Numbers that drift from the paper.** Every number on the poster has a record in `claims.json` with an
exact quote, and a script checks the quote against the source file. A number with no record is blocked.

![Every number traced to its source](docs/images/numbers.png)

**2. Figures with no provenance.** Figures come from the work itself (LaTeX, PDF or workspace files) at print
resolution, each recorded with its source, page, crop box and SHA-256.

![Figures come from the work, with a record of where](docs/images/figures.png)

**3. Clipped text, squeezed figures, the wrong print size.** The poster is laid out and measured in a real
browser, and the PDF is read back to check its exact page size.

![Laid out and measured in a real browser](docs/images/layout.png)

**4. "Looks done" without being checked.** Quality and verification coverage are always reported apart; a
check that could not run is never counted as a pass.

![Honest about what was checked](docs/images/verdict.png)

**5. Every venue has its own board.** The same checked poster is laid out again for ISO, US inch or custom
boards (with optional `--bleed 3mm`) and printed at its exact physical size.

![One poster, every board](docs/images/sizes.png)

## Stays editable in any browser

The delivered `poster.html` is one self-contained file with a screen-only toolbar: edit text inline, swap
panels, drag yellow dividers, switch presets or styles, pick a colour (keeping 4.5:1 title contrast), undo,
save and print. If you edit a traced number by hand, it is underlined and flagged until `claims.mjs`
re-verifies it against the source.

![Offline browser editing toolbar with hand-edit check](docs/images/edit.png)

## How it compares

| | Manual slides / LaTeX | Direct image generation | Multi-agent `.pptx` pipelines | **Academic Poster (`/academic-poster`)** |
| :--- | :--- | :--- | :--- | :--- |
| **Works before a paper exists** | Manual re-layout | May invent results | Finished `paper.pdf` only | **Paper PDF, LaTeX, abstract or repo** |
| **Numbers checked against sources** | Manual proofreading | Garbled or fabricated text | Summarised without quote checks | **`claims.json` exact-quote verification** |
| **Figures & provenance** | Manual crops | AI-synthesised plots | Auto-cropped; external logo search | **Source files / crops with SHA-256** |
| **Boards over 56 in & print size** | Slides cap at 56 in; LaTeX overflows silently | Low print sharpness | Bound to `.pptx` canvas | **Any board size, exact PDF + bleed** |
| **Editing after generation** | Co-authors may not know LaTeX | Not editable | Requires Office or LibreOffice | **One offline HTML file with toolbar** |
| **Setup, keys & network** | Heavy local toolchain | Hosted model | Python, Docker, LibreOffice, API keys | **Node 18+, zero npm deps, no network** |

## Install

Clone this repository and install the plugin with the Antigravity CLI:

```bash
git clone https://github.com/dekunsun/academic-poster-antigravity.git
cd academic-poster-antigravity
agy plugin install ./plugins/academic-poster
```

Then type `/academic-poster` in any session. The scripts need Node 18 or later. PDF export and the layout
checks need Playwright, or a Chrome, Chromium or Edge on your machine; Poppler is needed only for PDF inputs.

## Repository

| Path | Contents |
|---|---|
| `plugins/academic-poster/` | The plugin: the only part that is installed |

**Status:** early version. Coming next: an offline test suite with CI (`evals/`), demonstration posters built
with the plugin from the author's public projects (`examples/`), and the evaluation plan (`docs/`).

## Security, privacy and terms

- **Security:** what runs, what it reads and writes, network, untrusted input, and what the checks guarantee.
  See [SECURITY.md](SECURITY.md).
- **Privacy:** the plugin makes no network requests and collects no data. See [PRIVACY.md](PRIVACY.md) and
  [TERMS.md](TERMS.md).
- **Independence:** Academic Poster is an independent project. It is not made, sponsored or endorsed by Google
  or Antigravity.

## Licence

MIT. See [LICENSE](LICENSE).
