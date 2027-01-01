# Response to the independent review

Date: 2026-12-24. Answers [independent-review.md](independent-review.md), which reviewed the branch
`feature/v1.1-evidence-layout` at `ada27f6` and is left as written.

Status words: **fixed in code** (by the lead, with the commit), **fixed in** a named document, **open** (nobody has started, or the
author decides). "Fixed" for a document means the wording was changed; nothing was re-reviewed independently
after these changes.

The document corrections were made on a working tree at `e7b418f`. Counts in the documents are pinned to a
commit ("128 tests at `48ec5a0`", "34 commits at `e7b418f`") so that they stay true as the branch moves.

Updated at `498e78c` (37 commits, 136 tests): C4 to C7 are fixed in code and the documents now describe that code. All
seven Major code faults (C1 to C7) are fixed in code, each with the limits given in its row. The test names below are
from `evals/review-tests.mjs` and `evals/run.mjs`.

## Majors (15)

| Item | Finding | Status |
|---|---|---|
| C1 | Modules loaded from the poster's folder in the documented way of running | **Fixed in code by the lead** at `e7b418f`: modules are loaded only from the plugin's folder, the folders on `NODE_PATH` and the person's `~/.academic-poster` (`lib.mjs`, `moduleBases`); a test runs from inside the poster's folder and from a folder below it. Wording fixed in `SECURITY.md`, `CHANGELOG.md`, `README.md`, `references/print.md`, `docs/benchmark/DECISIONS.md` item 12, `docs/audit/current-state.md`, `platform-parity.md`, `technical-debt.md`. The install line in `benchmark/l3/README.md` was **fixed** at `498e78c`: it now gives `npm install --prefix ~/.academic-poster playwright-core` |
| C2 | `placeholders` fails legitimate text | **Fixed in code by the lead** at `e7b418f` (whole elements are compared; test "gates do not trip on honest posters"). Stated in `references/checks.md`, `SKILL.md`, `CHANGELOG.md`, `DECISIONS.md` item 10. Not checked here: whether "Author Name" is limited to the byline, as the review proposed |
| C3 | Density gate fails ordinary posters on small boards | **Fixed in code by the lead** at `e7b418f`: a hard failure only when over 1,500 words/m² and the body type is under the board's floor; advice otherwise. Stated in `SKILL.md`, `references/checks.md`, `references/layout.md`, `CHANGELOG.md`, `DECISIONS.md` item 10 |
| C4 | `tables.mjs` wrote one table's body under another's caption; a `?` table is accepted as a Verified source | Ambiguous rows refused; UNCHECKED citations blocked. See evals/review-tests.mjs at 498e78c. |
| C5 | `figures.mjs --redo` accepts a different PDF | Recorded PDF SHA checked on redo. Legacy records without a digest warn and need human comparison. |
| C6 | A truncated crop is marked `✓` | Truncated crops downgrade in the review fixture. Other crop boundaries still require visual review. |
| C7 | `health.mjs --anonymous` passes when it searched for nothing | Empty and unusable term lists stop with usage errors. |
| N1 | Pass counts reported without what the passing posters look like | **Fixed in** `docs/benchmark/EXPERIMENTS.md` (with the method of recomputation), `PROGRESS.md`, `CHANGELOG.md`, `executive-summary.md`. Figures recomputed from `benchmark/results/20261224T011914Z-48ec5a0/results.jsonl`: 271 renders called print-ready; 204 with a blank rectangle of 4% of the page or more inside one panel; empty-space figure median 12.4%, 90th percentile 28.86%, maximum 62.9%; largest blank 38.13% of the page; 14 with cramped text. **Open for the author:** the pull request description |
| N2 | 54 cases are not 54 independent inputs | **Fixed in** `EXPERIMENTS.md`, `PROGRESS.md`, `CHANGELOG.md`, `executive-summary.md`. One difference from the review: counting `<h1>` titles in `benchmark/fixtures` now gives one title on 17 posters (the review says 16) and another on 9. `benchmark/README.md` now carries the same caveat (**fixed in** that file). **Open for the author:** the pull request description |
| P1 | The pull request description | **Open: the author decides.** Not a repository file |
| S1 | Two hard gates not in the skill text | **Fixed in** `SKILL.md` (hard-gate table), `references/checks.md` (both gates), `references/layout.md`, `CHANGELOG.md` (entries for `48ec5a0` and `e7b418f`) |
| S2 | `SKILL.md` never says where to run the scripts from | **Fixed in code by the lead** (C1): the result no longer depends on the working folder. `references/print.md` says where modules are loaded from |
| R1 | Platform behaviour stated as fact on a summary or one observation | **Fixed in** `antigravity-dx-study.md` (summary, "what worked" table), `executive-summary.md`, `developer-friction-log.md` (header note, F-10 title and class, F-19), `science-skill-case-study.md` (the Remote and document-size paragraphs), `SECURITY.md` platform-coverage row. The official pages have still not been re-read in raw form: **open** |
| R2 | The executive summary is stale and has a false statement | **Fixed in** `executive-summary.md`: counts brought to `e7b418f`; the tables sentence replaced; a section on what the benchmark does and does not show; the limits moved up beside the first quality numbers |
| R3 | Readiness calls rest on self-judging | **Fixed in** `executive-summary.md` (readiness table) and `science-skill-case-study.md` 3.6 (a limit stated above the table; calls reworded) |

## Minors (19)

| Item | Finding | Status |
|---|---|---|
| C8 | What the anonymity check misses | Attribute/comment/style and selected character normalization checks added. Visual marks and unlisted aliases still need a human. |
| C9 | The advised anonymous byline can fail the evidence check | **Fixed in** `SKILL.md` (a submission number in the byline is marked `data-noclaim` and reported). No code change |
| C10 | `--dry-run --preview` overwrite rule | Exclusive create for new PNG only. Existing previews are protected regardless of name. |
| C11 | The page `<title>` is outside the placeholders gate | Use visible h1 when exporting template metadata. Old sample files remain historical. |
| C12 | `--layout rows` rewrites an image's inline style | Snugging skips author-set height/flex. Verify older files that already lost style separately. |
| C13 | Empty-panel rule; common filler text passes | Reject whole-element common fillers. CSS-only panels remain unsupported; supply meaningful text and an accessible figure. |
| C14 | Messages for bad `--size`, `--preset`, `--layout` with `--preset` | Board range, preset list and conflicting selection diagnostics added. |
| N3 | Expectations changed after the first run; `fixtures_sha256` of the merged run | Noted in `EXPERIMENTS.md` (six scenarios re-run and merged). The hash in `run.json` is **open for the lead** |
| N4 | Checks that cannot fail or do not count | Stated in `EXPERIMENTS.md` (13 scenarios expect `consistent`). The benchmark code (`l2.mjs`) is **open for the lead** |
| P3 | An arXiv identifier in the skill text | **Fixed in** `references/evidence.md`: now `arXiv:0000.00000`. No test in `evals/` used the old one. It was on `main` already |
| P4 | Container paths | **Fixed in** `docs/audit/workflow-review.md` and `experiments/rating-page/README.md` |
| S3 | "the same input gives the same poster" | **Fixed in** `SKILL.md` and `references/layout.md` (on the same machine; other fonts can change the layout); `EXPERIMENTS.md` says "on one machine" |
| S4 | A `?` table reads as sound | **Fixed in** `SKILL.md`, `references/inputs.md`, `references/evidence.md`, and in code at `498e78c` (C4): the file itself says UNCHECKED and is refused as a source |
| S5 | A normal build stops three times to ask | **Open: a product decision for the author** |
| S6 | `plugins/academic-poster/README.md` stale | **Fixed in** that file |
| S7 | `workflow-review.md` has no "since this review" block | **Fixed in** that file |
| X1 | The anonymity PASS line can claim a PDF search that did not happen | Incomplete PDF search now blocks anonymous clearance. |
| R4 | Evidence classes; a second set of labels in `future-directions.md` | **Fixed in** `future-directions.md` (the marks are mapped to the five classes) and under R1 |
| R5 | Confidence of recommendations 1 and 2 | **Fixed in** `executive-summary.md` and `antigravity-dx-study.md` (R1, R2 rows) |

## Notes and tables

| Item | Status |
|---|---|
| C15 | `DECISIONS.md` item 6 now gives both rules (2.5 points for `best`, 1% of the page for the default layout) |
| C17, X3 | The sandboxed, unprivileged run of the suite was not reproduced by the review. `PROGRESS.md` and `SECURITY.md` now say who recorded what; CI is the record to rely on |
| N6 mismatches | Fixed: `CHANGELOG.md` header (27 commits up to `72d4c86`, 34 at `e7b418f`) and the missing entry for `48ec5a0`; `current-state.md` (27); `README.md` (128 at `48ec5a0`); the three research documents (commits, tests, ten scripts, 22 files and about 425 KB, `SKILL.md` 335 lines at `e7b418f`); "tables are still not extracted"; "branch not yet run in CI"; `PROGRESS.md` (`agy` 1.6.3); "gets no file". **Open for the author:** the pull request description ("106 passed", "Still to land") |
| N7 untraced numbers | Marked where they appear as "from the private evaluation record, not reproducible from this repository": `EXPERIMENTS.md` (rows marked †), `DECISIONS.md` items 5, 6, 7 and 10. "Five rounds" corrected to "four recorded rounds (rounds 2 to 5)" in the study, the summary and the friction log. "Ten conference papers" marked as coming from a commit message and the private record. The "eleven official pages" are D1 to D11 in section 2 of the study, all read through a summarising tool; the summary now points there. The `agy` versions 1.5.31 and 1.6.1 are marked as the project's own records. Test counts for 1.0.0 to 1.0.2 in `CHANGELOG.md` are marked as not recounted (1.0.0 and 1.0.1 have CI runs linked in `SECURITY.md`) |
| R6 | The limits now stand beside the first quality numbers of the executive summary. The pull request description is open for the author |

## Already on `main`, outside this branch's changes: left for the author

- **P2.** Other vendors' model names in the author's own example and fixture: `evals/fixtures/bio/poster.html`,
  `examples/bioevidencebench/poster.html`, `poster-portable.html`, `poster-report.json`, `claims.json` and
  `source/README.md` in both folders. They are the subject of the author's own research, were on `main` before
  this branch, and were restored on purpose in `f38344d`. Nothing was changed. Whether they stay in a plugin
  repository submitted to this platform is the author's decision.
- **P3.** The arXiv identifier in `references/evidence.md` was also on `main`; it is replaced on this branch
  only (see above).

## Historical review scope at e7b418f

- No script, template, test, benchmark code, benchmark result or `plugin.json` was edited for this response; the code
  fixes are the lead's commits `e7b418f` and `498e78c`.
- Nothing was reviewed independently again after the fixes. The fixes for C4 to C7 are covered by the project's own tests only.
- No number was added that was not seen in a file or a command output on 2026-12-24. Test counts are given as
  "128 at `48ec5a0`" and "136 at `498e78c`" (the maintainer's record: 136 passed as an unprivileged user with the
  sandbox on); the count at the head of the branch is whatever CI reports.
- The official documentation pages were not re-read; every statement resting on them keeps its caveat.
