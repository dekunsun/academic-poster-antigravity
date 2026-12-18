# Academic Poster

**Academic Poster** is an open-source Antigravity plugin that helps researchers turn papers, drafts, figures and
work-in-progress research into editable, print-ready academic posters, with every number checked against its
source.

Researchers often work with unpublished results, preliminary findings and materials that cannot be shared
publicly. The plugin's scripts run on your own machine and make no network requests, and the poster is a single
HTML file you can open and edit offline. (Whatever you share in a conversation is still seen by the agent's
model; see [PRIVACY.md](PRIVACY.md).)

By Dekun Sun.

```
/academic-poster Make an A1 portrait poster from paper.pdf
```

## What it fixes

**1. Numbers that drift from the paper.** Every number on the poster has a record with an exact quote, and a
script checks the quote against the source file. A number with no record is blocked.

![Every number traced to its source](docs/images/numbers.png)

**2. Clipped text, squeezed figures, the wrong print size.** The poster is laid out and measured in a real
browser, and the PDF is read back to check its size.

![Laid out and measured in a real browser](docs/images/layout.png)

**3. Figures with no provenance.** Figures are cropped from the work at print resolution and recorded with
page, box and hash.

![Figures come from the work, with a record of where](docs/images/figures.png)

**4. "Looks done" without being checked.** Quality and verification coverage are reported apart; a check
that could not run is never a pass.

![Honest about what was checked](docs/images/verdict.png)

**5. Every venue has its own board.** The same poster is laid out again for any size, and printed exactly.

![One poster, every board](docs/images/sizes.png)

**6. One template for everyone.** One command shows a dozen looks of the same checked poster; pick by letter.
The example is the author's own BioEvidenceBench poster.

![Many looks of one poster](docs/images/looks.png)

## What it does

- **Starts from what you have:**
  - a paper PDF;
  - a LaTeX or Overleaf folder;
  - a preprint;
  - an abstract;
  - or a research workspace (README, results files, figures) with no paper at all.
- **Asks two things first:** the board size and your colour. Then it builds three drafts that tell the story in
  different orders, side by side, and you pick one.
- **Checks the science.** Every number on the poster has a record in `claims.json` with an exact quote from
  its source file. A script opens the file and checks the quote is there and contains the number. A source it
  cannot open is reported as NOT VERIFIED, never as a pass.
- **Keeps the figures honest.** Figures come from the work itself (from LaTeX, PDF or files), each recorded
  with its source and SHA-256.
- **Measures the layout.** It runs in a real browser:
  - no clipped or overflowing text;
  - rows and columns set for the least empty space;
  - a PDF at the board's exact size (A0, A1, `48x36in`, `140x90cm`, …), with optional print bleed.
- **Looks like your work, not a template.** Six styles (classic, editorial, bold, minimal, scholarly, split),
  named palettes or your lab's own colour, and an optional research-question line across the top. One
  command shows a dozen looks of the same checked poster side by side; pick one by letter.
- **Stays editable.** The poster is one HTML file with its own toolbar: edit text, swap panels, drag
  dividers, change the colour, undo, save. Then check again.
- **Reports honestly.** A quality score and a verification coverage figure, always separately. The poster is
  called print-ready only when every hard gate passes and everything was checked.

## Install

In the Antigravity CLI, from a clone of this repository:

```bash
agy plugin install ./plugins/academic-poster
```

Then type `/academic-poster` in any session. The scripts need Node 18 or later. PDF export and the layout
checks need Playwright, or a Chrome, Chromium or Edge on your machine.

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
