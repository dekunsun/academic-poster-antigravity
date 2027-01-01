# Findings

Defects of the plugin found by the benchmark, one file each, with the command that reproduces it. All were
measured on the plugin at commit ae2d931 (run `results/20261224-ae2d931`; its scripts and template are the same
files as at 72d4c86, where most of them were first confirmed). Nothing here was fixed by the
benchmark: fixtures and expectations were left as they are. The last two rows were added at `61a6cad` from the
design-quality study on real papers; their replicas hold invented content only. So do the rows added after them
from the same study.

| File | What | Kind | Scenarios that show it |
|---|---|---|---|
| [size-option-smaller-board.md](size-option-smaller-board.md) | `render.mjs --size` to a narrower board lays out a shrunk page and exports two pages | a documented option fails | 16 of 42 `L2-size-option-*` |
| [latex-escaped-percent.md](latex-escaped-percent.md) | a percentage quoted from LaTeX (`0.42\%`) fails as "not a percentage" | correct evidence refused | `L1-claims-AP-001-b`, 4 renders of AP-001-b |
| [count-read-as-year.md](count-read-as-year.md) | an unbound count between 1,800 and 2,099 is taken for a year and passes | evidence false pass | `L1-mutation-AP-008-a` (1 of 559 mutants) |
| [bleed-eighth-inch-print-size.md](bleed-eighth-inch-print-size.md) | `--bleed 0.125in` (and `5mm` on A0) fails print-size on metric boards with a correct PDF | correct output refused | 4 of 15 `L2-export-bleed-*` |
| [wall-of-text-print-ready.md](wall-of-text-print-ready.md) | about 3,600 words on A1 at 12.7 pt is PRINT_READY, quality 94 | wrong page passed | `L2-render-AP-011-g-A1-portrait-best` |
| [empty-panel-print-ready.md](empty-panel-print-ready.md) | a panel with a title and no content is PRINT_READY, and no check names it | wrong page passed | 3 renders of AP-011-f (caught by the benchmark's check only) |
| [cramped-column-print-ready.md](cramped-column-print-ready.md) | text at one or two words a line is PRINT_READY, with no advice | wrong page passed | 16 renders of 9 cases (advisory) |
| [edit-overflows-kept-layout.md](edit-overflows-kept-layout.md) | two words added in the browser overflow a panel when the layout is kept | fragile after delivery | 4 of 8 `L2-edit-text-*` |
| [quality-score-is-flat.md](quality-score-is-flat.md) | every print-ready poster scores 94 to 100, good or bad | uninformative number | all 262 print-ready renders |
| [auto-layout-bare-band-in-full-panel.md](auto-layout-bare-band-in-full-panel.md) | a panel that is two thirds bare measures as full, gets the tallest row, and the page is print-ready with a quarter of it bare | poor page passed; found on a real-paper poster, not by the benchmark. **Fixed** in `3009e07` | `replicas/bare-band-in-full-panel/`; tests in `evals/first-layout-tests.mjs` |
| [auto-layout-figure-traded-for-type.md](auto-layout-figure-traded-for-type.md) | type grows 30% while a figure is squeezed to 3.5% of the page height | poor page passed; found on a real-paper poster, not by the benchmark. **Fixed** in `db0eff1` | `replicas/figure-traded-for-type/`; test in `evals/first-layout-tests.mjs` |
| [auto-layout-short-half-beside-picture.md](auto-layout-short-half-beside-picture.md) | what stands beside a picture in a `.split` ends short of its half, and the picture stands in a half too narrow for it | poor use of a panel; found on real-paper posters. **Changed** in `8f03c61`, `6b8ef7e` and `3ebb5e2` | `replicas/short-half-beside-picture/`; tests in `evals/inner-width-tests.mjs` |
| [auto-layout-rows-by-need.md](auto-layout-rows-by-need.md) | every panel of a row has the row's height, so a short panel beside a tall one is left with room it cannot use, and a wide picture stands small in half the page width | poor use of the page; found on real-paper posters. **Changed** in `a585e6c`: rows cut by the height each panel needs | `replicas/panels-two-to-a-row/`; tests in `evals/grouping-tests.mjs` |
| [auto-layout-figure-floats-in-wide-box.md](auto-layout-figure-floats-in-wide-box.md) | a picture held down by its row stands in the middle of a box wider than it is, its caption underneath | poor use of a panel; found on real-paper posters. **Changed** in `6b8ef7e` and `3ebb5e2` | `replicas/figure-traded-for-type/`; tests in `evals/inner-width-tests.mjs` |

## What held

- **Planted defects:** 63 of 64 rendered scenarios with a planted defect were refused (the one that was not is the
  wall of text). Overflow, a missing image, a remote image, active content, a font with no glyph, an invented number,
  a number against its source, a number against its record, a dropped qualifier, a swapped figure, a stretched
  figure, a cropped figure, template text left in place and a leaked name on an anonymous poster were each refused by
  the check that should refuse them, on two boards and three layouts.
- **No hidden damage on passed posters:** in the 262 renders the plugin called PRINT_READY the independent checks
  found no clipped line, no line outside the page or its panel, no overlapping text, no text over a figure, no
  distorted or cropped figure (826 calibration marks were measured across the run), no lost or reordered panel, no PDF of the wrong size
  and no text missing from a PDF.
- **Repeated runs:** 25 of 25 inputs gave byte-identical posters in three runs, and did not change when
  `--preset best` was run twice more on its own output.
- **Evidence under mutation:** 558 of 559 single-edit mutants caught.
- **Files:** a failed run did not replace a good PDF; a poster or PDF changed after export lost PRINT_READY; a dry run
  wrote nothing but the preview asked for; the one-file copy opened alone with every image.

## Observations that are not filed as defects

- **Figure lettering in vector figures is not judged.** In 59 renders (13 cases) a chart's lettering would print
  under 12 pt (down to 3.1 pt) with `figure-size` at PASS. The plugin states that it reads lettering only from PDF
  crops; SVG and PNG figures from a workspace get no warning.
- **A number edited inside running text is not marked as edited.** Editing a headline number in the browser sets
  the edited-by-hand mark (3 of 3); editing a number inside a sentence does not (0 of 3). Both are still refused,
  because the shown value no longer matches its record (6 of 6 NEEDS_REPAIR), so nothing wrong gets through; only
  the "User-modified" wording of the report is lost.
- **The default layout can move a page that `best` has just laid out.** In 1 of 25 inputs (AP-011-b, nine panels)
  `render.mjs poster.html` with no preset moved a track by 13 points of its row's width after `--preset best`, and
  again by 4 points on the next run, before settling. The other 24 stayed put.
- **After a failed render `health.mjs` says DRAFT, not NEEDS_REPAIR.** The failed version is saved as a draft and the
  poster is left untouched, so `health.mjs` checks the untouched poster and reports only that no PDF exists. The
  reason for the failure is in `poster-draft-report.json` alone (seen in all 16 failing `--size` scenarios).
- **`render.mjs` leaves empty `style=""` attributes** on images in the poster it writes; a save from the browser
  drops them, so a save with no edit is not byte-identical to the file (13 of 16 editing scenarios). No element
  differs.
- **Shrinking all type for one long line.** A single preformatted line slightly too wide for its column makes the
  layout shrink the whole poster's type (to 0.845 in a trial) rather than report the line. With a line that cannot
  fit at any size (AP-011-c) the overflow gate fails, as it should.

## Present at 88aa110, fixed since

Thirteen scenarios were run on the commit this work started from (`results/baseline-88aa110-selected`); twelve fail
there and all thirteen pass at ae2d931:

| At 88aa110 | Scenario | At ae2d931 |
|---|---|---|
| a figure stretched to 257% of its width: PRINT_READY | `L2-render-AP-004-g-A1-portrait-auto` | refused by `images` |
| a figure cropped by `object-fit: cover`: PRINT_READY | `L2-render-AP-004-h-A1-portrait-auto` | refused by `images` |
| the template's own sentences left in a panel: PRINT_READY | `L2-render-AP-008-d-A1-portrait-auto` | refused by `placeholders` |
| an anonymous poster naming an author and the institution: PRINT_READY (no check existed) | `L2-render-AP-010-b-A1-landscape-auto` | refused by `health.mjs --anonymous` |
| `hero`, `results-first`, `side-by-side` and `story` moved panels out of their order | 7 of 8 renders of AP-001-a and AP-011-b with those presets | order kept in all 12 such renders |
| every SVG figure reported as "under 150 ppi" (advice) | `L2-render-AP-001-a-A0-portrait-auto` (passes; the advice is recorded as `vector-flagged-low-resolution`) | no such advice |
