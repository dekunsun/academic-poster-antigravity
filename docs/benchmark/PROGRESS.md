# Progress

Branch `feature/v1.1-evidence-layout`, from `main` at `168afaa` (plugin version 1.0.3). Updated as work lands.

| Stage | Status | Where |
|---|---|---|
| P0-1 Product and code audit | done | `docs/audit/current-state.md`, `platform-parity.md`, `technical-debt.md` |
| P0-2 Feature upgrade | done for this pass; open items in `platform-parity.md` ("Since this audit") | commits on this branch; `CHANGELOG.md`; `DECISIONS.md` |
| P0-3 Rendering and stress test | done, with limits: 54 synthetic cases from 7 invented topics and one generator (finished posters built with the plugin's own template), 638 scenarios of which 54 are fixture self-checks, two full runs recorded and a third running at `498e78c`, browser sandbox off in the benchmark container. The request asked for 30 to 40 independent base cases; by content there are seven to ten | `benchmark/`, `benchmark/results/`, `benchmark/findings/` |
| P0-4 Native user workflows | review done; skill text updated; real agent run NOT RUN | `docs/audit/workflow-review.md`, `benchmark/l3/` |
| P0-5 Cross-platform benchmark interface | done locally (schema 1.0, JSONL, summary); waits for the shared fixture package | `benchmark/schema/`, `benchmark/README.md` |
| P1-1 Developer experience study | first draft; quotations from official pages to be re-read before publication | `docs/research/antigravity-dx-study.md`, `developer-friction-log.md` |
| P1-2 Science case study and launch readiness | first draft | `docs/research/science-skill-case-study.md`, `executive-summary.md` |
| P1-3 Future directions | done; one prototype | `docs/research/future-directions.md`, `experiments/rating-page/` |
| Independent review | done at `ada27f6`: 0 Blockers, 15 Majors, 19 Minors; the seven Major code findings (C1 to C7) fixed in code by `498e78c`; open items listed in the response | `docs/audit/independent-review.md`, `docs/audit/review-response.md` |

## Log

- 2026-12-22/23: 19 commits on the branch before this plan started: stricter evidence checks, figure extraction, layout
  stability and order, whitespace and overflow checks, single-figure re-crop. See `EXPERIMENTS.md` for what each was measured on.
- 2026-12-23: plan started. `agy` is installed here (1.5.31 as recorded when the plan started; `agy --version` gives 1.6.3 on 2026-12-24) but not signed in: level-3 runs on a real Antigravity agent are
  NOT RUN in this environment (`BLOCKERS.md`).
- 2026-12-23: fixed a stale-export hole. A figure replaced after export, with its record updated, still read PRINT_READY;
  the report now records the hash of every picture drawn and `health.mjs` compares them.
- 2026-12-23: audit found the default layout drifting on every render, named presets moving panels, no table extraction, a
  hole for numbers set against Chinese text, and modules loaded from the poster's own folder. All addressed on the branch (the module fix was completed only at
  `e7b418f`; table extraction has open review findings, see `docs/audit/review-response.md`).
- 2026-12-23: workflow review of twelve user paths: 3 supported, 8 partly, 1 gap (anonymous posters). Added the anonymity
  check, the placeholders gate and the skill text for the rest.
- 2026-12-23: first CI run of the branch failed on one test of ours (it did not find Playwright the way the others do);
  fixed, CI green at `074be48`.
- 2026-12-24: benchmark first full run at `ae2d931`: 607 pass, 31 fail of 638, every failure a plugin finding (nine findings).
  After fixes, second full run at `48ec5a0`: 634 pass, 4 fail. The four are one known limit: adding words in the browser
  and rendering with `--layout keep` can overflow a tightly fitted panel; `--layout rows` recovers it.
  A pass means the verdict matched the case, not that the page looks good: of the 271 renders called print-ready in the
  second run, 204 had a blank rectangle of 4% of the page or more inside one panel, and the plugin's own empty-space
  figure had a median of 12.4% and a maximum of 62.9% (recomputed from that run's `results.jsonl`; method in
  `EXPERIMENTS.md`). The cases are finished synthetic posters from seven invented topics, and the sandbox was off.
- 2026-12-24: test suite 128 passed at `48ec5a0` (88 on `main`), recorded by the lead's session as run by an unprivileged
  user with the sandbox on. The independent review reproduced 128 passed as root with the sandbox off, and did not
  reproduce the sandboxed run. CI check `offline-tests` succeeded at `ada27f6`. More tests since; see CI.
- 2026-12-24: independent review at `ada27f6`. Fixed in code at `e7b418f`: modules are loaded only from the plugin's
  folder, `NODE_PATH` and `~/.academic-poster`; `placeholders` matches whole elements; the density failure needs shrunk
  type as well as the count. Documents corrected; item-by-item status in `docs/audit/review-response.md`.
- 2026-12-24: fixed in code at `498e78c` (review C4 to C7): rows two captions could claim are written under neither, and
  a table written with any warning is marked UNCHECKED and refused as a claim source until compared with the page (most
  tables come out unchecked: 46 without a warning, 91 unchecked, 24 refused on 18 private test papers, from the private
  evaluation record, not reproducible from this repository); `figures.mjs --redo` refuses a PDF whose SHA-256 is not the
  recorded one; a crop whose picture goes on past its left or right edge is marked `?`, not widened; `health.mjs
  --anonymous` with no usable term exits 2, and its matching folds case, spacing and look-alike characters. Still open:
  C8 (name variants, initials, obfuscated e-mail, text in pictures) and the Minors listed in the response.
- 2026-12-24: test suite 136 passed at `498e78c`, recorded by the lead's session as run by an unprivileged user with the
  sandbox on; `agy plugin validate --strict --json plugins/academic-poster` gave findings `[]`.
- Third run at `498e78c` (`benchmark/results/20261224T023545Z-498e78c`): 630 pass, 8 fail of 638 as first run; 634 pass, 4 fail after a harness change. Four of the eight were the wall-of-text case (AP-011-g): the export step refused it under `density`, the later check of the kept layout named `overflow`, and the harness looked only at the later check. The poster was refused in all four; the harness now also counts a check named by the export step, and the seven AP-011-g scenarios were re-run and merged (the plugin was not changed; the summary says so). This is a change to the harness after seeing a fail, so read it as such. The other four are the known limit: a two-word edit in the browser with the layout kept overflows on four posters. Same caveats as the earlier runs: synthetic finished posters from one generator, sandbox off.
- 2026-12-24, cross-environment work (`db0b7cc` to `a6cb636`; account in `docs/audit/cross-environment.md`): the 20
  hosted failures at `0c01f53` reproduced in the container with the hosted font set (the same 20) and each was
  traced. Plugin: the printed page is one unbreakable box and its text is compared with the page; a named layout no
  longer inherits an earlier run's type size; a wall of text that does not fit is named `density`; the editor says at
  once when an edit no longer fits. Benchmark: maths text measured by the formula's box; every block of page text
  looked for in the PDF; PDF text read in reading and in drawing order; false pass, false reject, blocked and named
  counted apart; a self-test of its detectors; the hosted job on two font sets. Offline suite 143 passed (unprivileged,
  sandbox on); validator findings `[]`.
- 2026-12-24, full benchmark at `a6cb636`, 638 scenarios each: hosted runner fonts 634 pass, 4 fail; hosted reference
  fonts 634, 4; container default fonts with the sandbox on 634, 4; container runner-like fonts with the sandbox off
  634, 4. The four failures are the same everywhere: the edit limit.
- 2026-12-24: two detectors written during this work were wrong at first (the plugin's PDF text comparison refused
  long author lines; the benchmark's block check reported wrapped table cells). Both were caught by the next hosted
  run and corrected before `a6cb636`; the counts are in the audit document.
- 2026-12-24: white-space diagnosis of 20 sampled print-ready pages in `docs/audit/whitespace-study/`.
- 2026-12-24, second independent review at `a6cb636` (`docs/audit/independent-review-2.md`): 0 Blockers, 6 Majors, 13
  Minors, 6 Notes. Three Majors were faults of the cross-environment changes themselves (the PDF text comparison
  refused right-to-left text; a widened density rule misnamed a small board one line over; the benchmark's block
  check was not independent of the plugin's), three were remains of the first review's C2, C4 and C6. All six changed
  by `2deeb01`; item by item in `docs/audit/review-response-2.md`.
- 2026-12-24: the benchmark's block check, rewritten to compare places, found at once that every exported PDF had its
  figure captions lower than the screen shows them (up to 130 px on A0): `check()` left the figures un-snugged before
  export. Fixed at `3ee6183`.
- 2026-12-24, at `2deeb01`: hosted `offline-tests` 154 passed; hosted benchmark 634 of 638 on the runner fonts and 634
  of 638 on the reference fonts (sandbox on); container runs in `docs/audit/cross-environment.md`. False pass 0, false
  reject 0, planted defects kept from passing 67 of 67 and named by `health.mjs` 67 of 67 on both hosted runs. The
  hosted job is red on 8 of 20 shards, each for one of the four edit scenarios.
- 2026-12-24, the author's second set of decisions (`DECISIONS.md`, 21): the repair as its own option, `PDF_UNVERIFIED`,
  the review leftovers, a separate repair evaluation, design quality on real papers next.
- 2026-12-24, `48d561d`: `render.mjs --layout keep --repair` and the editor's Repair button with Undo; `PDF_UNVERIFIED`;
  `--anonymous` refuses punctuation-only terms and folds apostrophes and hyphens; the editor's toolbar and warning in
  a wide window; table rows in the PDF text comparison. `9a6302b`: `benchmark/repair/` and the hosted job
  `repair-eval`.
- 2026-12-24, `20649a0`: two faults of this round found by its own measurements: the 8% figure limit was held on a
  rounded number (8.02% measured once), and an overlap was divided by the zoom twice in a small editor window.
- 2026-12-24, at `61a6cad`: hosted `offline-tests` 161 passed; container, unprivileged with the sandbox on, 161 passed.
  Main benchmark, 638 scenarios: hosted runner fonts 634 pass, hosted reference fonts 634, container default
  fonts with the sandbox on 634, container runner-like fonts with the sandbox off 634; the four failures
  are the four edit scenarios everywhere. Repair evaluation: the kept layout holds for 1 to 2% of the sampled
  spilling edits and for 69 to 80% after `--repair`, on four runs; no repair outside a limit on 350 repaired pages.
- 2026-12-24: first design-quality evaluation on 36 posters built from real papers, by two automated raters
  (`docs/research/design-quality-evaluation.md`). The papers and posters stay private.
- 2026-12-28, the author's decision: further plugin changes go on a branch stacked on pull request 2. Branch
  `feature/v1.1-layout-safety`, pull request 5 (draft).
- 2026-12-28/29, `cf58725`: a later `--repair` keeps its own copy of the file; `tables.mjs` keeps a table file
  corrected by hand before it writes its own reading. Both had been reported by another review.
- 2026-12-28/29, `3009e07` to `db0eff1`: the two faults of a first automatic layout found on real-paper posters
  are fixed (a panel that is mostly bare no longer measures as full; a figure squeezed for larger type gets its
  room back). Eight variants of the second were measured on the 36 real-paper posters; two builds that had been
  pushed were replaced after the hosted benchmark showed layouts changed for the worse
  (`docs/audit/layout-safety/`). With the build kept, 32 of 36 first layouts and all 36 finished pages are as
  before.
- 2026-12-29, verification at `db0eff1`: 190 tests on the hosted runner and in the development container (as an
  unprivileged user, sandbox on); the 638 scenarios on four runs (hosted on two font sets, the container on
  two), 634 pass on each, no verdict changed against `61a6cad`; 1 to 5 of 354 rendered scenarios laid out
  differently per run, six distinct pages, each with a figure that had been under 8% of the page height. The
  repair evaluation on three runs: every edit in both commits' samples has the same outcome, none outside a
  limit.
- 2026-12-29, the author's decision: take up A3 and A4 of the design-quality study next, without waiting for
  ratings. Branch `feature/v1.1-layout-fill`, pull request 6 (draft), stacked on pull request 5.
- 2026-12-29/30, `8f03c61`, `6b8ef7e`, `3ebb5e2`: the widths inside panels (the halves of a `.split`, the
  shares of figures side by side) are fitted as the last step of a layout, and a caption goes beside a picture
  that its row holds down. The type is never touched. Measured first on the 36 real-paper posters, where the
  bare area of a first layout is and what each candidate would gain; one candidate was not built and one was
  built and dropped (`docs/research/design-quality-evaluation.md`, 6.11). Two builds were pushed and replaced
  after the benchmark's stability scenarios failed on them (`docs/audit/layout-fill/`).
- 2026-12-30, verification at `3ebb5e2`: 199 tests on the hosted runner and in the development container (as an
  unprivileged user, sandbox on); the 638 scenarios on four runs, 634 pass on each, no status and no verdict
  changed against `db0eff1`, the type size the same on all 354 rendered scenarios, all 25 stability scenarios
  pass. On the 36 real-paper posters 14 of 36 first layouts change, none in type size. The bare area between
  panels is not changed by this and is open.
- 2026-12-30, the author's decision: take up the bare area between panels by grouping panels into rows by the
  height they need, without changing the template's structure. Branch `feature/v1.1-layout-groups`, pull request
  7 (draft), stacked on pull request 6.
- 2026-12-30, `a585e6c`: a model ranks the groupings, `--preset balanced` uses the first, `best` lays out the
  first three it has not tried and uses one only when its finished page is better by 3 points. Measured first:
  every grouping of every one of the 36 real pages. Built three times: without restrictions, with a handicap and
  no text panel alone in a row, and with the choice on the finished page, each after looking at the pages the
  build before it produced (`docs/research/design-quality-evaluation.md`, 6.12).
- 2026-12-30, verification at `a585e6c`: 202 tests on the hosted runner and in the development container (as an
  unprivileged user, sandbox on); the 638 scenarios on four runs, 634 pass on each, no status and no verdict
  changed against `3ebb5e2`, all 25 stability scenarios pass; 27 or 28 of the 354 rendered scenarios take a
  grouping by need, and the layout moved on those and on no other. Repair evaluation on three runs: none
  outside a limit; fewer edits mended on the runner's fonts (83 of 113, from 92 of 114), on one fixture whose
  page now stands on rows by need. On the 36 real-paper posters: 4 of 36 first layouts and 12 of 36 ungrouped
  drafts take a grouping by need; the area under short text panels hardly moves and is open.
- 2026-12-31, integration: a second line of work on this plugin (1.1.0, release candidate 1, `2f90be3`, made
  from pull request 5 and never pushed) was restored from its git bundle and merged with the layout line
  (`e6471cf`) on the branch `integration/v1.1.0-rc2`, pull request 8 (draft). Both lines and `main` are
  ancestors of the branch. What came from where, what was made twice, every conflict and every changed
  assertion: `docs/audit/integration-rc2/LEDGER.md`. Three builds were laid out on the 36 real-paper posters
  before the template's conflicts were settled (`docs/research/design-quality-evaluation.md`, 6.13).
- 2026-12-31, verification at `65821b2` (the plugin as integrated; later commits change tests, workflows, one
  sentence of reference text and documents): the validator reports no
  findings; 214 tests pass on the hosted runner and in the development container (as an unprivileged user,
  sandbox on); the 638 scenarios on four runs (hosted with the runner's fonts and with the reference fonts; the
  container with its own fonts and the sandbox on; the container with the runner's fonts, which was stopped by
  a time limit at 605 scenarios and whose last 33 were run separately), 634 pass on each, no status and no
  verdict changed against `a585e6c`, 559 of 559 mutants caught and all 25 stability scenarios pass on each.
  The hosted benchmark at `23fed38` gives the same 634 and the same four. Repair evaluation on the hosted
  runner: print-ready after repair 107 of 118 and 121 of 138 sampled spilling edits (83 of 113 and 84 of 122
  before), none outside a limit; in the container with two edits of each size per case: 85 of 97, beside 85 of 98 for line R's build run the same way (on the 84 spilling edits both ran, 72 and 73 are mended; none is lost). L3:
  the grader's 21 self-tests pass and the end-to-end self-test passes; the re-score of the twelve frozen bundles
  was NOT RUN (the bundles were not available). Both examples are print-ready as committed and from zero.
  Fresh install (the README's steps, a new home folder, no `NODE_PATH`, sandbox on): both examples print-ready.
  Upgrade (the example projects as shipped at `v1.0.2` and at 1.0.4): print-ready as they stand and after a
  render. `--preset best` is 21% slower than line P's build and 29% slower than line R's
  (`docs/audit/integration-rc2/LEDGER.md`, 4a D5).
- 2026-12-31, first native runs of the offline tests outside Linux (`docs/audit/integration-rc2/PLATFORMS.md`):
  macOS 211 of 214 pass, the three that fail are premises of the tests (the two figure tests pass once the
  fixture's font is installed); Windows 203 of 214 pass after two failures from CRLF line endings were fixed
  with `.gitattributes`, seven of the eleven that remain are premises of the tests, two are the fixture's font,
  two layout fixtures are open. The benchmark was not run on either.
- 2026-12-31, the author's decisions on release candidate 2, carried out on `integration/v1.1.0-rc3` (release
  candidate 2 stays at `3b73065`): `best` profiled and made faster with the same pages; a rule for the page's
  main figure in column layouts; `--repair` back to 2% of the page height with `--repair-limit lines` as the
  option; refusals counted apart in the benchmark; the tests' premises stated for every system
  (`docs/audit/integration-rc3/RC3.md`).
- 2026-12-31, verification at `db21c50`: the validator reports no findings; 216 tests pass on hosted Linux, on
  hosted macOS and in the development container (unprivileged, sandbox on), and 214 pass on hosted Windows
  with 2 skipped; the 638 scenarios on three runs, 634 pass on each, no status and no verdict changed against
  release candidate 2, 559 of 559 mutants caught, all 25 stability scenarios pass, 4 refusals all well made;
  the layout differs from release candidate 2 on one fixture (the main-figure rule). Repair evaluation on the
  hosted runner: 91 of 113 and 103 of 133 spilling edits print-ready with the 2% limit, 103 and 117 with the
  wider limit, none outside a limit; in the container with two edits of each size per case, 76 of 94 with the 2% limit and 83 with the wider one. L3: the grader's 21 self-tests and the end-to-end
  self-test pass; the frozen bundles NOT RUN. Both examples print-ready as committed and from zero; fresh
  install and upgrade (from `v1.0.2`, 1.0.4 and release candidate 2) print-ready. `best` on 72 real-paper pages:
  14% less time than pull request 7 in total, median 16.8 s against 18.0 s, P95 25.5 s against 29.6 s. On the
  36 real-paper posters C differs from release candidate 2 on the three pages of one poster, now laid out in
  rows, and from pull request 7 on 9 pages, none worse.

