# Academic Poster Cross-Platform Benchmark: run before-cifonts

Schema 1.0 · plugin 1.0.3 at commit `0c01f53` · 638 scenarios from 54 base cases · 422 rendered (L2) · 33 min 40 s wall time.

Environment: linux 6.18.44-fc-v5705, Node v22.23.5, Chromium 158.0.8127.88 (Playwright 1.63.0), Poppler 24.02.0, 4 CPUs, 4 workers, plugin browser sandbox off (root container).

**Totals:** 618 pass · 20 fail · 0 error · 0 skipped.

A scenario passes when the plugin did what the case expects (a clean poster is PRINT_READY, a planted defect is refused by the named check, a draft stays a draft) and the benchmark's own measurements of the written files agree with the plugin's report. A fail is a finding about the plugin, never a reason to change the case.

## By level

| Level | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| L0 | 60 | 60 | 0 | 0 | 0 |
| L1 | 156 | 156 | 0 | 0 | 0 |
| L2 | 422 | 402 | 20 | 0 | 0 |

## By kind of scenario

| Kind | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| static-plugin | 6 | 6 | 0 | 0 | 0 |
| static-fixture | 54 | 54 | 0 | 0 | 0 |
| claims | 54 | 54 | 0 | 0 | 0 |
| provenance | 49 | 49 | 0 | 0 | 0 |
| claims-mutation | 32 | 32 | 0 | 0 | 0 |
| render-new | 10 | 10 | 0 | 0 | 0 |
| function | 11 | 11 | 0 | 0 | 0 |
| render | 354 | 339 | 15 | 0 | 0 |
| stability | 25 | 24 | 1 | 0 | 0 |
| edit | 16 | 12 | 4 | 0 | 0 |
| export | 27 | 27 | 0 | 0 | 0 |

## By task category

| Category | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| AP-001 Full paper | 93 | 85 | 8 | 0 | 0 |
| AP-002 Abstract only | 20 | 20 | 0 | 0 | 0 |
| AP-003 Research in progress | 28 | 28 | 0 | 0 | 0 |
| AP-004 Figure-heavy | 111 | 110 | 1 | 0 | 0 |
| AP-005 Table-heavy | 38 | 38 | 0 | 0 | 0 |
| AP-006 Long title and affiliations | 40 | 32 | 8 | 0 | 0 |
| AP-007 Bilingual CJK | 60 | 59 | 1 | 0 | 0 |
| AP-008 Missing scientific results | 26 | 26 | 0 | 0 | 0 |
| AP-009 Evidence preservation | 42 | 42 | 0 | 0 | 0 |
| AP-010 Anonymization | 14 | 14 | 0 | 0 | 0 |
| AP-011 Layout revision | 68 | 67 | 1 | 0 | 0 |
| AP-012 PDF export and editing | 71 | 70 | 1 | 0 | 0 |

## Rendered scenarios by board

| Board | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| A0-portrait | 39 | 38 | 1 | 0 | 0 |
| A0-landscape | 62 | 57 | 5 | 0 | 0 |
| A1-portrait | 119 | 113 | 6 | 0 | 0 |
| A1-landscape | 39 | 39 | 0 | 0 | 0 |
| 36x48in | 22 | 21 | 1 | 0 | 0 |
| 48x36in | 30 | 29 | 1 | 0 | 0 |
| 140x90cm | 23 | 23 | 0 | 0 | 0 |
| 42x42in | 20 | 19 | 1 | 0 | 0 |

## Rendered scenarios by how the board was set

`native`: the fixture's own board. `attribute`: another board written to `data-board` in the file. `size-option`: another board passed as `render.mjs --size`.

| Board set by | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| native | 191 | 180 | 11 | 0 | 0 |
| attribute | 121 | 117 | 4 | 0 | 0 |
| size-option | 42 | 42 | 0 | 0 | 0 |

## Rendered scenarios by layout

| Layout | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| best | 168 | 160 | 8 | 0 | 0 |
| auto | 96 | 93 | 3 | 0 | 0 |
| columns-2 | 42 | 39 | 3 | 0 | 0 |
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
| false-pass:overlap | 14 |
| edit-overflows-fitted-layout | 4 |
| pdf-content-loss | 1 |
| unstable:own-output | 1 |

## Planted defects (must-fail cases)

67 of 67 rendered scenarios with a planted defect were refused by the expected check.

Defects the benchmark's own check is expected to catch (`harness_fails` in the case): 7 of 7 scenarios caught. The plugin said PRINT_READY in 0 of them: those are defects no plugin check covers.

## Plugin says pass, independent check disagrees

15 scenario(s), 4 base case(s): AP-001-b, AP-001-f, AP-006-a, AP-007-b.

| Kind | Scenarios |
| --- | --- |
| false-pass:overlap | 14 |
| pdf-content-loss | 1 |

| Scenario | Kind | Measured |
| --- | --- | --- |
| L2-render-AP-001-b-A0-landscape-best | false-pass:overlap | 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.3,"h":35.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-001-b-A0-landscape-auto | false-pass:overlap | 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e |
| L2-render-AP-001-b-A0-landscape-columns-3 | false-pass:overlap | 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e |
| L2-render-AP-001-f-A1-portrait-best | false-pass:overlap | 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.4,"h":21.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-001-f-A1-portrait-auto | false-pass:overlap | 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-001-f-A1-portrait-columns-2 | false-pass:overlap | 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-A1-portrait-best | false-pass:overlap | 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-A1-portrait-auto | false-pass:overlap | 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-A1-portrait-columns-2 | false-pass:overlap | 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.7,"h":25.7,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-A0-portrait-best | false-pass:overlap | 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.9,"h":37.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-36x48in-best | false-pass:overlap | 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25.8,"h":38.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞ |
| L2-render-AP-006-a-48x36in-best | false-pass:overlap | 2 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":22,"h":28.7,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1− |
| L2-render-AP-006-a-42x42in-best | false-pass:overlap | 12 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":26,"h":37.3,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1 |
| L2-render-AP-007-b-A0-landscape-best | pdf-content-loss | only 98.5% of 201 Chinese characters are in the PDF's text |
| L2-render-AP-001-b-A0-landscape-columns-2 | false-pass:overlap | 8 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e− |


### Advisory disagreements

Not failures: advice the plugin did not give (or gave wrongly), and numbers where the two measurements differ.

| Kind | Scenarios | Base cases | Example |
| --- | --- | --- | --- |
| small-lettering-not-flagged | 55 | 13 | L2-render-AP-001-a-A1-landscape-best: fig/calib.svg: lettering prints at about 9.8 pt |
| cramped-text | 13 | 7 | L2-render-AP-004-g-A1-portrait-columns-2: 2 block(s) of four or more lines under 16 characters a line: {"panel":"Where it fails","where":"li","lines":11,"charsPerLine":6.9,"text":"Wet samples are the main source of error: 22.5% against 9.8%"} |
| overflow-not-confirmed | 3 | 2 | L2-render-AP-011-d-A1-portrait-auto: no clipped, overlapping or spilling text was found by the independent check |

## Layout quality of the posters the plugin called print-ready

271 of the 271 rendered scenarios whose case expects a print-ready poster were PRINT_READY. The figures below are for those 271. The plugin gave its whitespace advice in 271 of them.

| Measure | n | min | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| plugin_quality_score | 271 | 93 | 96 | 98 | 98 |
| plugin_waste_pct | 271 | 0 | 12.58 | 29.06 | 63.23 |
| measured_largest_blank_in_a_panel_pct_of_page | 271 | 1.55 | 5.6 | 10.96 | 34.57 |
| measured_figure_letterbox_pct_of_page | 271 | 0 | 2.12 | 12.29 | 21.72 |
| measured_body_pt | 271 | 18 | 28.6 | 38.9 | 42.7 |
| measured_min_figure_height_pct | 243 | 4.03 | 16.73 | 37.06 | 50.07 |
| measured_min_figure_lettering_pt | 243 | 3.1 | 18.7 | 32.4 | 56.8 |
| type_scale | 271 | 1 | 1.243 | 1.493 | 1.493 |
| pdf_text_recall | 271 | 0.9915 | 1 | 1 | 1 |
| pdf_visual_diff_cells_pct | 271 | 0 | 0.06 | 0.61 | 1.56 |
| pdf_size_error_mm_max | 271 | 0 | 0.11 | 0.23 | 0.26 |

Scenarios with a blank rectangle of 4% of the page or more inside one panel: 211. With text set under 16 characters a line over four or more lines: 10. Panel order kept in 350 of 350 rendered pages that could be inspected.

Layout chosen by `--preset best`: current 70, results-first 27, columns-2 24, hero 16, rows 15, columns-3 10, story 4.

## Repeated runs

25 inputs. Same layout in three runs from the same input: 25/25 (byte-identical poster.html: 25/25). Unchanged when `--preset best` is run again on its own output, twice: 24/25. Default layout (no preset) changes a page that `best` had just laid out: 1/25; repeated default runs settle (tracks within 0.5% of the page): 25/25.

| Scenario | What changed |
| --- | --- |
| L2-stability-AP-012-a-A0-landscape | --preset best on its own output changed the page: best-again-1: chosen results-first, tracks moved 100.00% of the page, scale 0.195, regridded; best-again-2: chosen kept, tracks moved 0.00% of the page, scale 0 |

## Editing in the browser

12 of 16 editing scenarios passed. Largest movement of any panel after an edit: 0 px. In every scenario the saved file differed from the opened one in the edited element only (none for a save with no edit); it was byte-identical apart from the edit in 3 of 16 (render.mjs leaves empty `style=""` attributes on images, which the browser drops when it saves).

Text edits (two words added to a bullet): 4 of 8 overflowed their panel when rendered with the layout kept; laying out again made 4 of those print-ready. Number edits: 6 of 6 refused by the evidence check after a new render; the edited-by-hand mark was set on 3 headline numbers and on 0 numbers inside running text.

| Scenario | Why |
| --- | --- |
| L2-edit-text-AP-001-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |
| L2-edit-text-AP-006-a | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-export and check again |
| L2-edit-text-AP-004-b | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |
| L2-edit-text-AP-011-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |

## Evidence check under mutation

559 of 559 single-edit mutants of 32 passing posters were caught by claims.mjs.

## Every failed or errored scenario

| Scenario | Level | Category | Why |
| --- | --- | --- | --- |
| L2-render-AP-001-b-A0-landscape-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.3,"h":35.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-001-b-A0-landscape-auto | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b": |
| L2-render-AP-001-b-A0-landscape-columns-3 | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 15 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b": |
| L2-render-AP-001-f-A1-portrait-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.4,"h":21.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-001-f-A1-portrait-auto | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-001-f-A1-portrait-columns-2 | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 40 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":15.5,"h":21.6,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-A1-portrait-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-A1-portrait-auto | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.5,"h":25.4,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-A1-portrait-columns-2 | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":17.7,"h":25.7,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-A0-portrait-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":24.9,"h":37.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-36x48in-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 13 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25.8,"h":38.5,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu", |
| L2-render-AP-006-a-48x36in-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 2 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":22,"h":28.7,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b" |
| L2-render-AP-006-a-42x42in-best | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 12 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":26,"h":37.3,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b |
| L2-render-AP-007-b-A0-landscape-best | L2 | pdf-content-loss | pdf-content-loss: plugin fonts = PASS; measured: only 98.5% of 201 Chinese characters are in the PDF's text |
| L2-render-AP-001-b-A0-landscape-columns-2 | L2 | false-pass:overlap | false-pass:overlap: plugin overflow = PASS; measured: 8 pair(s) of text lines drawn over each other: {"a":"Shrinkage follows first-order densification with an Arrheniu","b":"s(T,t)=s∞(1−e−k(T)t)","w":25,"h":38,"panel":"Model"} {"a":"Shrinkage follows first-order densification with an Arrheniu","b":" |
| L2-stability-AP-012-a-A0-landscape | L2 | unstable:own-output | --preset best on its own output changed the page: best-again-1: chosen results-first, tracks moved 100.00% of the page, scale 0.195, regridded; best-again-2: chosen kept, tracks moved 0.00% of the page, scale 0 |
| L2-edit-text-AP-001-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |
| L2-edit-text-AP-006-a | L2 | edit-overflows-fitted-layout | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-export and check again |
| L2-edit-text-AP-004-b | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |
| L2-edit-text-AP-011-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print. Shorten the edited text to preserve the layout, or on a copy try --layout rows, then re-e |
