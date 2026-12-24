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
