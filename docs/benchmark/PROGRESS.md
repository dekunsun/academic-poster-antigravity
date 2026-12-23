# Progress

Branch `feature/v1.1-evidence-layout`, from `main` at `168afaa` (plugin version 1.0.3). Updated as work lands.

| Stage | Status | Where |
|---|---|---|
| P0-1 Product and code audit | in progress | `docs/audit/current-state.md`, `platform-parity.md`, `technical-debt.md` |
| P0-2 Feature upgrade | in progress | commits on this branch; `DECISIONS.md` |
| P0-3 Rendering and stress test | in progress | `benchmark/` (levels L0–L2) |
| P0-4 Native user workflows | in progress | `docs/audit/workflow-review.md`, `benchmark/l3/` |
| P0-5 Cross-platform benchmark interface | in progress | `benchmark/schema/`, JSONL results |
| P1-1 Developer experience study | in progress | `docs/research/` |
| P1-2 Science case study and launch readiness | in progress | `docs/research/` |
| P1-3 Future directions | not started | `docs/research/future-directions.md` |
| Independent review | not started | `docs/audit/independent-review.md` |

## Log

- 2026-12-22/23: 19 commits on the branch before this plan started: stricter evidence checks, figure extraction, layout
  stability and order, whitespace and overflow checks, single-figure re-crop. See `EXPERIMENTS.md` for what each was measured on.
- 2026-12-23: plan started. `agy` 1.5.31 is installed here but not signed in: level-3 runs on a real Antigravity agent are
  NOT RUN in this environment (`BLOCKERS.md`).
- 2026-12-23: fixed a stale-export hole. A figure replaced after export, with its record updated, still read PRINT_READY;
  the report now records the hash of every picture drawn and `health.mjs` compares them.
