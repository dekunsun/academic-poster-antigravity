# Progress

Branch `feature/v1.1-evidence-layout`, from `main` at `168afaa` (plugin version 1.0.3). Updated as work lands.

| Stage | Status | Where |
|---|---|---|
| P0-1 Product and code audit | done | `docs/audit/current-state.md`, `platform-parity.md`, `technical-debt.md` |
| P0-2 Feature upgrade | done for this pass; open items in `platform-parity.md` ("Since this audit") | commits on this branch; `CHANGELOG.md`; `DECISIONS.md` |
| P0-3 Rendering and stress test | done: 54 cases, 638 scenarios, two full runs | `benchmark/`, `benchmark/results/`, `benchmark/findings/` |
| P0-4 Native user workflows | review done; skill text updated; real agent run NOT RUN | `docs/audit/workflow-review.md`, `benchmark/l3/` |
| P0-5 Cross-platform benchmark interface | done locally (schema 1.0, JSONL, summary); waits for the shared fixture package | `benchmark/schema/`, `benchmark/README.md` |
| P1-1 Developer experience study | first draft; quotations from official pages to be re-read before publication | `docs/research/antigravity-dx-study.md`, `developer-friction-log.md` |
| P1-2 Science case study and launch readiness | first draft | `docs/research/science-skill-case-study.md`, `executive-summary.md` |
| P1-3 Future directions | done; one prototype | `docs/research/future-directions.md`, `experiments/rating-page/` |
| Independent review | in progress | `docs/audit/independent-review.md` |

## Log

- 2026-12-22/23: 19 commits on the branch before this plan started: stricter evidence checks, figure extraction, layout
  stability and order, whitespace and overflow checks, single-figure re-crop. See `EXPERIMENTS.md` for what each was measured on.
- 2026-12-23: plan started. `agy` 1.5.31 is installed here but not signed in: level-3 runs on a real Antigravity agent are
  NOT RUN in this environment (`BLOCKERS.md`).
- 2026-12-23: fixed a stale-export hole. A figure replaced after export, with its record updated, still read PRINT_READY;
  the report now records the hash of every picture drawn and `health.mjs` compares them.
- 2026-12-23: audit found the default layout drifting on every render, named presets moving panels, no table extraction, a
  hole for numbers set against Chinese text, and modules loaded from the poster's own folder. All fixed on the branch.
- 2026-12-23: workflow review of twelve user paths: 3 supported, 8 partly, 1 gap (anonymous posters). Added the anonymity
  check, the placeholders gate and the skill text for the rest.
- 2026-12-23: first CI run of the branch failed on one test of ours (it did not find Playwright the way the others do);
  fixed, CI green at `074be48`.
- 2026-12-24: benchmark first full run at `ae2d931`: 607 pass, 31 fail of 638, every failure a plugin finding (nine findings).
  After fixes, second full run at `48ec5a0`: 634 pass, 4 fail. The four are one known limit: adding words in the browser
  and rendering with `--layout keep` can overflow a tightly fitted panel; `--layout rows` recovers it.
- 2026-12-24: test suite 128 passed as an unprivileged user with the sandbox on (88 on `main`).
