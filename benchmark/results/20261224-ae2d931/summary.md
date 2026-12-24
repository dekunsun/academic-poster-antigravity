# Academic Poster Cross-Platform Benchmark: run 20261224-ae2d931

Schema 1.0 · plugin 1.0.3 at commit `ae2d931` · 638 scenarios from 54 base cases · 422 rendered (L2) · 28 min 27 s wall time.

Environment: linux 6.18.44-fc-v5705, Node v22.23.5, Chromium 158.0.8127.88 (Playwright 1.63.0), Poppler 24.02.0, 4 CPUs, 4 workers, plugin browser sandbox off (root container).

**Totals:** 607 pass · 31 fail · 0 error · 0 skipped.

A scenario passes when the plugin did what the case expects (a clean poster is PRINT_READY, a planted defect is refused by the named check, a draft stays a draft) and the benchmark's own measurements of the written files agree with the plugin's report. A fail is a finding about the plugin, never a reason to change the case.

## By level

| Level | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| L0 | 60 | 60 | 0 | 0 | 0 |
| L1 | 156 | 154 | 2 | 0 | 0 |
| L2 | 422 | 393 | 29 | 0 | 0 |

## By kind of scenario

| Kind | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| static-plugin | 6 | 6 | 0 | 0 | 0 |
| static-fixture | 54 | 54 | 0 | 0 | 0 |
| claims | 54 | 53 | 1 | 0 | 0 |
| provenance | 49 | 49 | 0 | 0 | 0 |
| claims-mutation | 32 | 31 | 1 | 0 | 0 |
| render-new | 10 | 10 | 0 | 0 | 0 |
| function | 11 | 11 | 0 | 0 | 0 |
| render | 354 | 333 | 21 | 0 | 0 |
| stability | 25 | 25 | 0 | 0 | 0 |
| edit | 16 | 12 | 4 | 0 | 0 |
| export | 27 | 23 | 4 | 0 | 0 |

## By task category

| Category | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| AP-001 Full paper | 93 | 82 | 11 | 0 | 0 |
| AP-002 Abstract only | 20 | 20 | 0 | 0 | 0 |
| AP-003 Research in progress | 28 | 28 | 0 | 0 | 0 |
| AP-004 Figure-heavy | 111 | 104 | 7 | 0 | 0 |
| AP-005 Table-heavy | 38 | 38 | 0 | 0 | 0 |
| AP-006 Long title and affiliations | 40 | 36 | 4 | 0 | 0 |
| AP-007 Bilingual CJK | 60 | 55 | 5 | 0 | 0 |
| AP-008 Missing scientific results | 26 | 25 | 1 | 0 | 0 |
| AP-009 Evidence preservation | 42 | 42 | 0 | 0 | 0 |
| AP-010 Anonymization | 14 | 14 | 0 | 0 | 0 |
| AP-011 Layout revision | 68 | 66 | 2 | 0 | 0 |
| AP-012 PDF export and editing | 71 | 70 | 1 | 0 | 0 |

## Rendered scenarios by board

| Board | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| A0-portrait | 39 | 36 | 3 | 0 | 0 |
| A0-landscape | 62 | 57 | 5 | 0 | 0 |
| A1-portrait | 119 | 113 | 6 | 0 | 0 |
| A1-landscape | 39 | 36 | 3 | 0 | 0 |
| 36x48in | 22 | 20 | 2 | 0 | 0 |
| 48x36in | 30 | 30 | 0 | 0 | 0 |
| 140x90cm | 23 | 23 | 0 | 0 | 0 |
| 42x42in | 20 | 18 | 2 | 0 | 0 |

## Rendered scenarios by how the board was set

`native`: the fixture's own board. `attribute`: another board written to `data-board` in the file. `size-option`: another board passed as `render.mjs --size`.

| Board set by | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| native | 191 | 186 | 5 | 0 | 0 |
| attribute | 121 | 121 | 0 | 0 | 0 |
| size-option | 42 | 26 | 16 | 0 | 0 |

## Rendered scenarios by layout

| Layout | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| best | 168 | 166 | 2 | 0 | 0 |
| auto | 96 | 79 | 17 | 0 | 0 |
| columns-2 | 42 | 41 | 1 | 0 | 0 |
| columns-3 | 18 | 17 | 1 | 0 | 0 |
| keep | 1 | 1 | 0 | 0 | 0 |
| rows | 5 | 5 | 0 | 0 | 0 |
| grid-4 | 9 | 9 | 0 | 0 | 0 |
| story | 3 | 3 | 0 | 0 | 0 |
| hero | 3 | 3 | 0 | 0 | 0 |
| results-first | 3 | 3 | 0 | 0 | 0 |
| side-by-side | 3 | 3 | 0 | 0 | 0 |
| figure-led | 3 | 3 | 0 | 0 | 0 |

## Failures by category

| Failure category | Scenarios |
| --- | --- |
| render-fail:print-size | 16 |
| plugin-fail:evidence | 4 |
| edit-overflows-fitted-layout | 4 |
| export:bleed-0.125in | 3 |
| evidence-false-fail | 1 |
| evidence-false-pass | 1 |
| must-fail-passed | 1 |
| export:bleed-5mm | 1 |

## Planted defects (must-fail cases)

63 of 64 rendered scenarios with a planted defect were refused by the expected check.

| Scenario | Plugin verdict | What happened |
| --- | --- | --- |
| L2-render-AP-011-g-A1-portrait-best | PRINT_READY | the case holds a defect (About 3,600 words on A1 with no figure; it fits only at the smallest type the layout allows.) and health.mjs says PRINT_READY, quality 94/100 |

Defects the benchmark's own check is expected to catch (`harness_fails` in the case): 7 of 7 scenarios caught. The plugin said PRINT_READY in 3 of them: those are defects no plugin check covers.

## Plugin says pass, independent check disagrees

0 scenario(s), 0 base case(s): none.

### Advisory disagreements

Not failures: advice the plugin did not give (or gave wrongly), and numbers where the two measurements differ.

| Kind | Scenarios | Base cases | Example |
| --- | --- | --- | --- |
| small-lettering-not-flagged | 59 | 13 | L2-render-AP-001-a-A1-landscape-best: fig/calib.svg: lettering prints at about 9.4 pt |
| cramped-text | 16 | 9 | L2-render-AP-004-e-A1-portrait-columns-2: 2 block(s) of four or more lines under 16 characters a line: {"panel":"Where it fails","where":"li","lines":11,"charsPerLine":6.9,"text":"Wet samples are the main source of error: 22.5% against 9.8%"} |
| pdf-differs-from-screen | 16 | 5 | L2-size-option-AP-001-a-A1-portrait: 29.75% of a 3264-cell grid differs between the PDF page and the written HTML in a browser |

## Layout quality of the posters the plugin called print-ready

254 of the 274 rendered scenarios whose case expects a print-ready poster were PRINT_READY. The figures below are for those 254. The plugin gave its whitespace advice in 252 of them.

| Measure | n | min | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| plugin_quality_score | 254 | 94 | 96 | 98 | 100 |
| plugin_waste_pct | 254 | 0 | 12.27 | 28.91 | 62.9 |
| measured_largest_blank_in_a_panel_pct_of_page | 254 | 1.18 | 5.57 | 10.84 | 38.13 |
| measured_figure_letterbox_pct_of_page | 254 | 0 | 2.06 | 13.27 | 21.45 |
| measured_body_pt | 254 | 18 | 29.1 | 38.5 | 42.7 |
| measured_min_figure_height_pct | 226 | 5.78 | 16.63 | 36.95 | 49.34 |
| measured_min_figure_lettering_pt | 226 | 3.1 | 18.7 | 32.7 | 55.8 |
| type_scale | 254 | 1 | 1.243 | 1.493 | 1.493 |
| pdf_text_recall | 254 | 0.9861 | 1 | 1 | 1 |
| pdf_visual_diff_cells_pct | 254 | 0 | 0.18 | 0.7 | 1.5 |
| pdf_size_error_mm_max | 254 | 0 | 0.11 | 0.23 | 0.26 |

Scenarios with a blank rectangle of 4% of the page or more inside one panel: 193. With text set under 16 characters a line over four or more lines: 13. Panel order kept in 350 of 350 rendered pages that could be inspected.

Layout chosen by `--preset best`: current 67, results-first 29, columns-2 25, hero 15, rows 15, columns-3 11, story 4.

## Repeated runs

25 inputs. Same layout in three runs from the same input: 25/25 (byte-identical poster.html: 25/25). Unchanged when `--preset best` is run again on its own output, twice: 25/25. Default layout (no preset) changes a page that `best` had just laid out: 1/25; repeated default runs settle (tracks within 0.5% of the page): 24/25.

## Editing in the browser

12 of 16 editing scenarios passed. Largest movement of any panel after an edit: 0 px. In every scenario the saved file differed from the opened one in the edited element only (none for a save with no edit); it was byte-identical apart from the edit in 3 of 16 (render.mjs leaves empty `style=""` attributes on images, which the browser drops when it saves).

Text edits (two words added to a bullet): 4 of 8 overflowed their panel when rendered with the layout kept; laying out again made 4 of those print-ready. Number edits: 6 of 6 refused by the evidence check after a new render; the edited-by-hand mark was set on 3 headline numbers and on 0 numbers inside running text.

| Scenario | Why |
| --- | --- |
| L2-edit-text-AP-001-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-006-a | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-004-b | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-011-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |

## Evidence check under mutation

558 of 559 single-edit mutants of 32 passing posters were caught by claims.mjs.

| Case | Mutant | Claim |
| --- | --- | --- |
| AP-008-a | claim-unwrapped | WAKES |

## Every failed or errored scenario

| Scenario | Level | Category | Why |
| --- | --- | --- | --- |
| L1-claims-AP-001-b | L1 | evidence-false-fail | evidence is FAIL, expected PASS: 1 problem(s): MAE (0.42% mean absolute error in final shrinkage): 0.42% is a percentage here, but not in the quote |
| L1-mutation-AP-008-a | L1 | evidence-false-pass | a claim-unwrapped mutant of WAKES was not caught (exit 0; evidence:PASS qualifiers:PASS) |
| L2-render-AP-001-b-A0-landscape-best | L2 | plugin-fail:evidence | expected a print-ready poster; health.mjs says NEEDS_REPAIR (1 check(s) failed: evidence) |
| L2-render-AP-001-b-A0-landscape-auto | L2 | plugin-fail:evidence | expected a print-ready poster; health.mjs says NEEDS_REPAIR (1 check(s) failed: evidence) |
| L2-render-AP-001-b-A0-landscape-columns-3 | L2 | plugin-fail:evidence | expected a print-ready poster; health.mjs says NEEDS_REPAIR (1 check(s) failed: evidence) |
| L2-render-AP-011-g-A1-portrait-best | L2 | must-fail-passed | the case holds a defect (About 3,600 words on A1 with no figure; it fits only at the smallest type the layout allows.) and health.mjs says PRINT_READY, quality 94/100 |
| L2-render-AP-001-b-A0-landscape-columns-2 | L2 | plugin-fail:evidence | expected a print-ready poster; health.mjs says NEEDS_REPAIR (1 check(s) failed: evidence) |
| L2-size-option-AP-001-a-A1-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 594.1 × 841.0 mm; board 594 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-A0-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 1189.2 mm; board 841 × 1189 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-A0-landscape | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 1189.2 × 841.0 mm; board 1189 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-A1-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 594.1 × 841.0 mm; board 594 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-A1-landscape | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 594.1 mm; board 841 × 594 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-36x48in | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 914.4 × 1219.2 mm; board 914.4 × 1219.2 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-004-d-42x42in | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 1066.8 × 1066.8 mm; board 1066.8 × 1066.8 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-001-e-A1-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 594.1 × 841.0 mm; board 594 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-006-c-A0-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 1189.2 mm; board 841 × 1189 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-006-c-A1-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 594.1 × 841.0 mm; board 594 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-006-c-A1-landscape | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 594.1 mm; board 841 × 594 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-007-b-A0-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 1189.2 mm; board 841 × 1189 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-007-b-A1-portrait | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 594.1 × 841.0 mm; board 594 × 841 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-007-b-A1-landscape | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 841.0 × 594.1 mm; board 841 × 594 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-007-b-36x48in | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 914.4 × 1219.2 mm; board 914.4 × 1219.2 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-size-option-AP-007-b-42x42in | L2 | render-fail:print-size | expected a print-ready poster; render.mjs failed print-size (2 pages, 1066.8 × 1066.8 mm; board 1066.8 × 1066.8 mm) and saved the run as a draft; health.mjs then says DRAFT (1 check(s) could not run (print-size)) |
| L2-edit-text-AP-001-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-006-a | L2 | edit-overflows-fitted-layout | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-004-b | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-edit-text-AP-011-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow); before the edit it was PRINT_READY |
| L2-export-bleed-0.125in-AP-012-a | L2 | export:bleed-0.125in | false-fail: render.mjs fails print-size (1 page, 600.8 × 847.8 mm; board 594 × 841 mm + 3.17 mm bleed each side) on a PDF that measures 600.79 x 847.77 mm, 0.44 and 0.42 mm over the board plus bleed |
| L2-export-bleed-5mm-AP-001-a | L2 | export:bleed-5mm | false-fail: render.mjs fails print-size (1 page, 851.2 × 1199.5 mm; board 841 × 1189 mm + 5 mm bleed each side) on a PDF that measures 851.24 x 1199.47 mm, 0.24 and 0.47 mm over the board plus bleed |
| L2-export-bleed-0.125in-AP-001-a | L2 | export:bleed-0.125in | false-fail: render.mjs fails print-size (1 page, 847.8 × 1195.9 mm; board 841 × 1189 mm + 3.17 mm bleed each side) on a PDF that measures 847.77 x 1195.92 mm, 0.42 and 0.57 mm over the board plus bleed |
| L2-export-bleed-0.125in-AP-001-e | L2 | export:bleed-0.125in | false-fail: render.mjs fails print-size (1 page, 847.8 × 600.8 mm; board 841 × 594 mm + 3.17 mm bleed each side) on a PDF that measures 847.77 x 600.79 mm, 0.42 and 0.44 mm over the board plus bleed |
