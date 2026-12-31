# Example: SpecLab 48×36 in US Landscape Poster

A `48x36in` (`1219.2 × 914.4 mm`, exported with `3 mm` print bleed → `1225.5 × 920.8 mm`) US landscape poster built with the plugin from the author's open work-in-progress research workspace, [SpecLab](https://github.com/dekunsun/SpecLab) (MIT), at commit `8f03196`. Everything needed to repeat the checks offline is in this folder.

| File | What it is |
|---|---|
| `source/` | Cited project files from `SpecLab` at commit `8f03196` (`LICENSE`, `README.md`, `docs/`, `results/`, `specs/`), plus `source/charts/` vector SVGs redrawn strictly from printed repository numbers |
| `claims.json` | 56 numeric records (55 `Verified` against `source/`, 1 `Derived`, 17 required work-in-progress qualifiers, 1 declared `"rounded": true` value) |
| `fig/` | The three vector figures, with `figures.json` recording each file's origin and SHA-256 |
| `poster.html` | The editable poster (needs the `fig/` folder beside it) |
| `poster-portable.html` | The same poster with its vector images embedded inside, as one file |
| `poster.pdf` | The exported PDF, `1225.5 × 920.8 mm` (`48 × 36 in` + `3 mm` bleed each side) |
| `poster-preview.png` | A board-size preview image |
| `poster-report.json`, `health.json` | The render report and the full check report |

## Result

`PRINT_READY`, quality **98/100**, verification coverage **100%** (`19/19`).

| Measure | Result |
|---|---|
| Required checks | 19 of 19 ran (`coverage: 1`) |
| Numeric evidence | 56 of 56 settled (55 verified against `source/`, 1 derived; 66 numbers on the poster match) |
| Qualifiers | 17 of 17 kept beside their numbers (`no material has been made`, `1 run`, `exploratory`) |
| Figure provenance | Every listed figure matches its recorded SHA-256 in `fig/figures.json` |
| PDF dimensions & text | Verified on `poster.pdf` (`3474 × 2610 pt` = `1225.5 × 920.8 mm`; page text compared with PDF via Poppler) |
| QR decoding (optional, not part of coverage) | No QR code on the poster |
| Browser sandbox | On (`browserSandbox: true` in `poster-report.json`) |

Advice only, not failure: `alignment` (`1.63%` column-bottom difference in the bottom row after a post-delivery one-line addition repaired with `--layout keep --repair`).

## Repeat it

From the repository root, with Node.js, Playwright and a browser for it, and Poppler installed:

```bash
S=plugins/academic-poster/skills/academic-poster/scripts
cp -r examples/speclab-48x36in /tmp/speclab-check && cd /tmp/speclab-check
node "$OLDPWD/$S/claims.mjs" poster.html
node "$OLDPWD/$S/render.mjs" poster.html --layout keep --bleed 3mm --portable
node "$OLDPWD/$S/health.mjs" poster.html
```

Work on a copy, as above: rendering rewrites the PDF and the report.

## What was done by hand

The poster text, the choice of numbers, and the three vector SVG charts (`source/charts/*.svg`, redrawn solely from printed counts and accuracy tables in `SpecLab` because the workspace repository contains no pre-rendered image files) were created following the skill workflow: intake, `claims.json`, three narrative drafts (`drafts.mjs`), visual look selection (`variants.mjs`), and a simulated post-delivery browser edit followed by `--layout keep --repair` and `claims.mjs --accept-edits`. Every chart label and axis number was compared by eye against `claims.json`.

All `data-noclaim` spans mark version strings, commit hashes, licence versions, crystal space-group labels, mesh dimensions, tier/split identifiers, or model names (never findings): `v0.2`, `v0.3`, `8f03196`, `CC BY 4.0`, `Opus 5.5`, `Opus`, `Sonnet 5.5`, `Haiku 5.5`, `sg 161`, `sg 221`, `Pca21, sg 29`, `4×4×4`, `T1`, `T2`, `T3`, and `t3ext`.

Source code and documents in `SpecLab`: MIT (`Copyright (c) 2026 Dekun Sun`). Underlying datasets cited by `SpecLab`: MP-20 (CDVAE, Xie et al.) via Materials Project, CC BY 4.0; JARVIS-DFT (NIST), CC BY 4.0; Petousis 2017 via matminer.
