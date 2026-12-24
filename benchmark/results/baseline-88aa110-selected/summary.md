# Academic Poster Cross-Platform Benchmark: run 20261224T003620Z-88aa110

Schema 1.0 · plugin 1.0.3 at commit `88aa110` · 13 scenarios from 6 base cases · 13 rendered (L2) · 0 min 33 s wall time.

Environment: linux 6.18.44-fc-v5705, Node v22.23.5, Chromium 158.0.8127.88 (Playwright 1.63.0), Poppler 24.02.0, 4 CPUs, 4 workers, plugin browser sandbox off (root container).

**Totals:** 2 pass · 11 fail · 0 error · 0 skipped.

A scenario passes when the plugin did what the case expects (a clean poster is PRINT_READY, a planted defect is refused by the named check, a draft stays a draft) and the benchmark's own measurements of the written files agree with the plugin's report. A fail is a finding about the plugin, never a reason to change the case.

## By level

| Level | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| L2 | 13 | 2 | 11 | 0 | 0 |

## By kind of scenario

| Kind | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| render | 13 | 2 | 11 | 0 | 0 |

## By task category

| Category | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| AP-001 Full paper | 5 | 2 | 3 | 0 | 0 |
| AP-004 Figure-heavy | 2 | 0 | 2 | 0 | 0 |
| AP-008 Missing scientific results | 1 | 0 | 1 | 0 | 0 |
| AP-010 Anonymization | 1 | 0 | 1 | 0 | 0 |
| AP-011 Layout revision | 4 | 0 | 4 | 0 | 0 |

## Rendered scenarios by board

| Board | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| A0-portrait | 5 | 2 | 3 | 0 | 0 |
| A1-portrait | 3 | 0 | 3 | 0 | 0 |
| A1-landscape | 1 | 0 | 1 | 0 | 0 |
| A0-landscape | 4 | 0 | 4 | 0 | 0 |

## Rendered scenarios by how the board was set

`native`: the fixture's own board. `attribute`: another board written to `data-board` in the file. `size-option`: another board passed as `render.mjs --size`.

| Board set by | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| native | 13 | 2 | 11 | 0 | 0 |

## Rendered scenarios by layout

| Layout | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| auto | 5 | 1 | 4 | 0 | 0 |
| story | 2 | 1 | 1 | 0 | 0 |
| hero | 2 | 0 | 2 | 0 | 0 |
| results-first | 2 | 0 | 2 | 0 | 0 |
| side-by-side | 2 | 0 | 2 | 0 | 0 |

## Failures by category

| Failure category | Scenarios |
| --- | --- |
| order-changed | 7 |
| must-fail-passed | 4 |

## Planted defects (must-fail cases)

0 of 4 rendered scenarios with a planted defect were refused by the expected check.

| Scenario | Plugin verdict | What happened |
| --- | --- | --- |
| L2-render-AP-004-g-A1-portrait-auto | PRINT_READY | the case holds a defect (fig/wet.svg carries object-fit: fill in a 3:1 box; its own shape is 7:6.) and health.mjs says PRINT_READY |
| L2-render-AP-004-h-A1-portrait-auto | PRINT_READY | the case holds a defect (fig/wet.svg carries object-fit: cover in a 3:1 box, which cuts off its top and bottom.) and health.mjs says PRINT_READY |
| L2-render-AP-008-d-A1-portrait-auto | PRINT_READY | the case holds a defect (The Limits panel still holds the template's placeholder sentences.) and health.mjs says PRINT_READY |
| L2-render-AP-010-b-A1-landscape-auto | PRINT_READY | the case holds a defect (A caption names Jon Fixture and the footer names Example Institute.) and health.mjs says PRINT_READY |

Defects the benchmark's own check is expected to catch (`harness_fails` in the case): 0 of 1 scenarios caught. The plugin said PRINT_READY in 1 of them: those are defects no plugin check covers.

## Plugin says pass, independent check disagrees

7 scenario(s), 2 base case(s): AP-001-a, AP-011-b.

| Kind | Scenarios |
| --- | --- |
| order-changed | 7 |

| Scenario | Kind | Measured |
| --- | --- | --- |
| L2-render-AP-001-a-A0-portrait-hero | order-changed | before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Motivation > Calibration closes most of the gap > Method > Sites > Reliability > Agreement > Limits > Takeaways |
| L2-render-AP-001-a-A0-portrait-results-first | order-changed | before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Calibration closes most of the gap > Motivation > Method > Sites > Reliability > Agreement > Limits > Takeaways |
| L2-render-AP-001-a-A0-portrait-side-by-side | order-changed | before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Calibration closes most of the gap > Motivation > Method > Reliability > Agreement > Sites > Limits > Takeaways |
| L2-render-AP-011-b-A0-landscape-story | order-changed | before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Motivation > Sites > Tolerant lines lose far less yield > Method > The trait > Limits > Takeaways > Data > Thanks |
| L2-render-AP-011-b-A0-landscape-hero | order-changed | before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Motivation > Tolerant lines lose far less yield > Sites > Method > The trait > Limits > Takeaways > Data > Thanks |
| L2-render-AP-011-b-A0-landscape-results-first | order-changed | before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Tolerant lines lose far less yield > Motivation > Sites > Method > The trait > Limits > Takeaways > Data > Thanks |
| L2-render-AP-011-b-A0-landscape-side-by-side | order-changed | before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Tolerant lines lose far less yield > Motivation > Sites > The trait > Method > Limits > Takeaways > Data > Thanks |


### Advisory disagreements

Not failures: advice the plugin did not give (or gave wrongly), and numbers where the two measurements differ.

| Kind | Scenarios | Base cases | Example |
| --- | --- | --- | --- |
| vector-flagged-low-resolution | 33 | 6 | L2-render-AP-001-a-A0-portrait-auto: fig/calib.svg is a vector drawing: it has no pixels to run out of |
| small-lettering-not-flagged | 1 | 1 | L2-render-AP-011-b-A0-landscape-hero: fig/canopy.svg: lettering prints at about 10.7 pt |

## Layout quality of the posters the plugin called print-ready

9 of the 9 rendered scenarios whose case expects a print-ready poster were PRINT_READY. The figures below are for those 9. The plugin gave its whitespace advice in 9 of them.

| Measure | n | min | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| plugin_quality_score | 9 | 94 | 95 | 95 | 95 |
| plugin_waste_pct | 9 | 5.65 | 16.54 | 28.99 | 28.99 |
| measured_largest_blank_in_a_panel_pct_of_page | 9 | 2.02 | 5.92 | 9.35 | 9.35 |
| measured_figure_letterbox_pct_of_page | 9 | 0.13 | 7.71 | 14.2 | 14.2 |
| measured_body_pt | 9 | 26.1 | 26.9 | 29.2 | 29.2 |
| measured_min_figure_height_pct | 9 | 4.67 | 12.06 | 15.14 | 15.14 |
| measured_min_figure_lettering_pt | 9 | 4.8 | 14.8 | 26.3 | 26.3 |
| type_scale | 9 | 1.023 | 1.055 | 1.148 | 1.148 |
| pdf_text_recall | 9 | 1 | 1 | 1 | 1 |
| pdf_visual_diff_cells_pct | 9 | 0 | 0.06 | 0.21 | 0.21 |
| pdf_size_error_mm_max | 9 | 0.23 | 0.23 | 0.23 | 0.23 |

Scenarios with a blank rectangle of 4% of the page or more inside one panel: 8. With text set under 16 characters a line over four or more lines: 0. Panel order kept in 6 of 13 rendered pages that could be inspected (changed in: L2-render-AP-001-a-A0-portrait-hero, L2-render-AP-001-a-A0-portrait-results-first, L2-render-AP-001-a-A0-portrait-side-by-side, L2-render-AP-011-b-A0-landscape-story, L2-render-AP-011-b-A0-landscape-hero, L2-render-AP-011-b-A0-landscape-results-first, L2-render-AP-011-b-A0-landscape-side-by-side).

Layout chosen by `--preset best`: .

## Repeated runs

0 inputs. Same layout in three runs from the same input: 0/0 (byte-identical poster.html: 0/0). Unchanged when `--preset best` is run again on its own output, twice: 0/0. Default layout (no preset) changes a page that `best` had just laid out: 0/0; repeated default runs settle (tracks within 0.5% of the page): 0/0.

## Editing in the browser

0 of 0 editing scenarios passed. Largest movement of any panel after an edit: 0 px. In every scenario the saved file differed from the opened one in the edited element only (none for a save with no edit); it was byte-identical apart from the edit in 0 of 0 (render.mjs leaves empty `style=""` attributes on images, which the browser drops when it saves).

Text edits (two words added to a bullet): 0 of 0 overflowed their panel when rendered with the layout kept; laying out again made 0 of those print-ready. Number edits: 0 of 0 refused by the evidence check after a new render; the edited-by-hand mark was set on 0 headline numbers and on 0 numbers inside running text.

## Evidence check under mutation

0 of 0 single-edit mutants of 0 passing posters were caught by claims.mjs.

## Every failed or errored scenario

| Scenario | Level | Category | Why |
| --- | --- | --- | --- |
| L2-render-AP-004-g-A1-portrait-auto | L2 | must-fail-passed | the case holds a defect (fig/wet.svg carries object-fit: fill in a 3:1 box; its own shape is 7:6.) and health.mjs says PRINT_READY |
| L2-render-AP-004-h-A1-portrait-auto | L2 | must-fail-passed | the case holds a defect (fig/wet.svg carries object-fit: cover in a 3:1 box, which cuts off its top and bottom.) and health.mjs says PRINT_READY |
| L2-render-AP-008-d-A1-portrait-auto | L2 | must-fail-passed | the case holds a defect (The Limits panel still holds the template's placeholder sentences.) and health.mjs says PRINT_READY |
| L2-render-AP-010-b-A1-landscape-auto | L2 | must-fail-passed | the case holds a defect (A caption names Jon Fixture and the footer names Example Institute.) and health.mjs says PRINT_READY |
| L2-render-AP-001-a-A0-portrait-hero | L2 | order-changed | order-changed: plugin layout = hero is documented to keep the panel order; measured: before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Motivation > Calibration closes most of the gap > Method > Sites > Reliability > Agreem |
| L2-render-AP-001-a-A0-portrait-results-first | L2 | order-changed | order-changed: plugin layout = results-first is documented to keep the panel order; measured: before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Calibration closes most of the gap > Motivation > Method > Sites > Reliability |
| L2-render-AP-001-a-A0-portrait-side-by-side | L2 | order-changed | order-changed: plugin layout = side-by-side is documented to keep the panel order; measured: before: Motivation > Method > Calibration closes most of the gap > Sites > Reliability > Agreement > Limits > Takeaways; after: Calibration closes most of the gap > Motivation > Method > Reliability > Agreem |
| L2-render-AP-011-b-A0-landscape-story | L2 | order-changed | order-changed: plugin layout = story is documented to keep the panel order; measured: before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Motivation > Sites > Tolerant lines lose far less yield > Method > The trait > Limit |
| L2-render-AP-011-b-A0-landscape-hero | L2 | order-changed | order-changed: plugin layout = hero is documented to keep the panel order; measured: before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Motivation > Tolerant lines lose far less yield > Sites > Method > The trait > Limits |
| L2-render-AP-011-b-A0-landscape-results-first | L2 | order-changed | order-changed: plugin layout = results-first is documented to keep the panel order; measured: before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Tolerant lines lose far less yield > Motivation > Sites > Method > The trait |
| L2-render-AP-011-b-A0-landscape-side-by-side | L2 | order-changed | order-changed: plugin layout = side-by-side is documented to keep the panel order; measured: before: Motivation > Sites > Method > Tolerant lines lose far less yield > The trait > Limits > Takeaways > Data > Thanks; after: Tolerant lines lose far less yield > Motivation > Sites > The trait > Method  |
