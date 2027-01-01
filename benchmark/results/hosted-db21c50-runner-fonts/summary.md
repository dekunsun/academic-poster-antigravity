# Academic Poster Cross-Platform Benchmark: run replay

Schema 1.0 · plugin 1.1.0 at commit `db21c50` · 638 scenarios from 54 base cases · 422 rendered (L2).

Environment: linux 7.0.0-1020-azure, Node v22.23.5, Chromium 153.0.8010.12 (Playwright 1.63.0), Poppler 24.02.0, 4 CPUs, 3 workers, plugin browser sandbox on.

**Totals:** 634 pass · 4 fail · 0 error · 0 skipped.

A scenario passes when the plugin did what the case expects (a clean poster is PRINT_READY, a planted defect is refused by the named check, a draft stays a draft) and the benchmark's own measurements of the written files agree with the plugin's report. A fail is a finding about the plugin, never a reason to change the case.

## By level

| Level | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| L0 | 60 | 60 | 0 | 0 | 0 |
| L1 | 156 | 156 | 0 | 0 | 0 |
| L2 | 422 | 418 | 4 | 0 | 0 |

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
| render | 354 | 354 | 0 | 0 | 0 |
| stability | 25 | 25 | 0 | 0 | 0 |
| edit | 16 | 12 | 4 | 0 | 0 |
| export | 27 | 27 | 0 | 0 | 0 |

## By task category

| Category | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| AP-001 Full paper | 93 | 92 | 1 | 0 | 0 |
| AP-002 Abstract only | 20 | 20 | 0 | 0 | 0 |
| AP-003 Research in progress | 28 | 28 | 0 | 0 | 0 |
| AP-004 Figure-heavy | 111 | 110 | 1 | 0 | 0 |
| AP-005 Table-heavy | 38 | 38 | 0 | 0 | 0 |
| AP-006 Long title and affiliations | 40 | 39 | 1 | 0 | 0 |
| AP-007 Bilingual CJK | 60 | 60 | 0 | 0 | 0 |
| AP-008 Missing scientific results | 26 | 26 | 0 | 0 | 0 |
| AP-009 Evidence preservation | 42 | 42 | 0 | 0 | 0 |
| AP-010 Anonymization | 14 | 14 | 0 | 0 | 0 |
| AP-011 Layout revision | 68 | 67 | 1 | 0 | 0 |
| AP-012 PDF export and editing | 71 | 71 | 0 | 0 | 0 |

## Rendered scenarios by board

| Board | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| A0-portrait | 39 | 39 | 0 | 0 | 0 |
| A0-landscape | 62 | 62 | 0 | 0 | 0 |
| A1-portrait | 119 | 119 | 0 | 0 | 0 |
| A1-landscape | 39 | 39 | 0 | 0 | 0 |
| 36x48in | 22 | 22 | 0 | 0 | 0 |
| 48x36in | 30 | 30 | 0 | 0 | 0 |
| 140x90cm | 23 | 23 | 0 | 0 | 0 |
| 42x42in | 20 | 20 | 0 | 0 | 0 |

## Rendered scenarios by how the board was set

`native`: the fixture's own board. `attribute`: another board written to `data-board` in the file. `size-option`: another board passed as `render.mjs --size`.

| Board set by | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| native | 191 | 191 | 0 | 0 | 0 |
| attribute | 121 | 121 | 0 | 0 | 0 |
| size-option | 42 | 42 | 0 | 0 | 0 |

## Rendered scenarios by layout

| Layout | Scenarios | Pass | Fail | Error | Skipped |
| --- | --- | --- | --- | --- | --- |
| best | 168 | 168 | 0 | 0 | 0 |
| auto | 96 | 96 | 0 | 0 | 0 |
| columns-2 | 42 | 42 | 0 | 0 | 0 |
| columns-3 | 18 | 18 | 0 | 0 | 0 |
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
| edit-overflows-fitted-layout | 4 |

## False pass and false reject, counted apart

Clean cases rendered: 271. **False reject** (a clean case the plugin refused): 0. **False pass** (the plugin passed a page on which the benchmark measures a fault): 0 scenario(s). Planted defects that passed as print-ready: 0.

Planted defects, two questions: kept from passing in 67 of 67; the expected check named by health.mjs in 67, named only by the export step in 0, not named in 0.

## Planted defects (must-fail cases)

67 of 67 rendered scenarios with a planted defect were refused by the expected check.

Defects the benchmark's own check is expected to catch (`harness_fails` in the case): 7 of 7 scenarios caught. The plugin said PRINT_READY in 0 of them: those are defects no plugin check covers.

## Plugin says pass, independent check disagrees

0 scenario(s), 0 base case(s): none.

### Advisory disagreements

Not failures: advice the plugin did not give (or gave wrongly), and numbers where the two measurements differ.

| Kind | Scenarios | Base cases | Example |
| --- | --- | --- | --- |
| small-lettering-not-flagged | 53 | 14 | L2-render-AP-001-a-A1-landscape-best: fig/paired.svg: lettering prints at about 8.8 pt |
| cramped-text | 12 | 5 | L2-render-AP-005-b-A1-portrait-columns-2: 2 block(s) of four or more lines under 16 characters a line: {"panel":"Protocols compared","where":"td","lines":6,"charsPerLine":7.8,"text":"leader election, then log repair entry by entry"} {"panel": |
| overflow-not-confirmed | 3 | 2 | L2-render-AP-011-d-A1-portrait-auto: no clipped, overlapping or spilling text was found by the independent check |

## Layout quality of the posters the plugin called print-ready

271 of the 271 rendered scenarios whose case expects a print-ready poster were PRINT_READY. The figures below are for those 271. The plugin gave its whitespace advice in 266 of them.

| Measure | n | min | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| plugin_quality_score | 271 | 93 | 96 | 98 | 100 |
| plugin_waste_pct | 271 | 2.18 | 14.08 | 29.6 | 63.23 |
| measured_largest_blank_in_a_panel_pct_of_page | 271 | 0.76 | 5.44 | 10.61 | 34.57 |
| measured_figure_letterbox_pct_of_page | 271 | 0 | 0.85 | 11.23 | 21.72 |
| measured_body_pt | 271 | 18 | 28.6 | 38.9 | 42.7 |
| measured_min_figure_height_pct | 243 | 4.25 | 15.86 | 38.66 | 61.64 |
| measured_min_figure_lettering_pt | 243 | 3.1 | 18.4 | 34.1 | 69.7 |
| type_scale | 271 | 1 | 1.243 | 1.493 | 1.493 |
| pdf_text_recall | 271 | 1 | 1 | 1 | 1 |
| pdf_visual_diff_cells_pct | 271 | 0 | 0.07 | 0.43 | 1.41 |
| pdf_size_error_mm_max | 271 | 0 | 0.11 | 0.23 | 0.26 |

Scenarios with a blank rectangle of 4% of the page or more inside one panel: 190. With text set under 16 characters a line over four or more lines: 11. Panel order kept in 350 of 350 rendered pages that could be inspected.

Layout chosen by `--preset best`: current 53, spotlight 23, columns-2 16, results-first 16, rows 15, balanced 14, hero 10, balanced-3 6, story 4, newspaper 3, columns-3 3, balanced-2 3.

## Repeated runs

25 inputs. Same layout in three runs from the same input: 25/25 (byte-identical poster.html: 25/25). Unchanged when `--preset best` is run again on its own output, twice: 25/25. Default layout (no preset) changes a page that `best` had just laid out: 0/25; repeated default runs settle (tracks within 0.5% of the page): 25/25.

## Editing in the browser

12 of 16 editing scenarios passed. Largest movement of any panel after an edit: 0 px. In every scenario the saved file differed from the opened one in the edited element only (none for a save with no edit); it was byte-identical apart from the edit in 16 of 16 (render.mjs leaves empty `style=""` attributes on images, which the browser drops when it saves).

Text edits (two words added to a bullet): 4 of 8 overflowed their panel when rendered with the layout kept; laying out again made 4 of those print-ready. Those scenarios fail: the page is not print-ready after the edit. Counted apart from that, `--layout keep` refused 4 edited page(s), and 4 of the refusals kept their word (exit 1, NEEDS_REPAIR, the failed check named, the poster and the earlier PDF untouched, a new layout mends the page). Number edits: 6 of 6 refused by the evidence check after a new render; the edited-by-hand mark was set on 3 headline numbers and on 3 numbers inside running text.

| Scenario | Why |
| --- | --- |
| L2-edit-text-AP-001-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 54px too tall (about 1 line of its text). Ways out: (1) cut that much tex |
| L2-edit-text-AP-006-a | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 14px too tall (about 1 line of its text). Ways out: (1) cut that much text there, then render. |
| L2-edit-text-AP-004-b | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 41px too tall (about 1 line of its text). Ways out: (1) cut that much tex |
| L2-edit-text-AP-011-a | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 34px too tall (about 1 line of its text). Ways out: (1) cut that much tex |

## Evidence check under mutation

559 of 559 single-edit mutants of 32 passing posters were caught by claims.mjs.

## Every failed or errored scenario

| Scenario | Level | Category | Why |
| --- | --- | --- | --- |
| L2-edit-text-AP-001-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 54px too tall (about 1 line of its text). Ways out: (1) cut that much tex |
| L2-edit-text-AP-006-a | L2 | edit-overflows-fitted-layout | after adding two words ("A finite-element run takes 248 s." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 14px too tall (about 1 line of its text). Ways out: (1) cut that much text there, then render. |
| L2-edit-text-AP-004-b | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 41px too tall (about 1 line of its text). Ways out: (1) cut that much tex |
| L2-edit-text-AP-011-a | L2 | edit-overflows-fitted-layout | after adding two words ("Commercial probes foul quickly and are costly to lose." + " Checked twice.") and rendering with the layout kept, the verdict is NEEDS_REPAIR (1 check(s) failed: overflow — Do not print: "Motivation" is 34px too tall (about 1 line of its text). Ways out: (1) cut that much tex |
