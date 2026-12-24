# Response to the independent review

Date: 2026-12-24. Answers [independent-review.md](independent-review.md), which reviewed the branch
`feature/v1.1-evidence-layout` at `ada27f6` and is left as written.

Status words: **fixed in code** (by the lead, with the commit), **fixed in** a named document, **in progress**
(another engineer is working on it; not done at the time of writing), **open** (nobody has started, or the
author decides). "Fixed" for a document means the wording was changed; nothing was re-reviewed independently
after these changes.

The document corrections were made on a working tree at `e7b418f`. Counts in the documents are pinned to a
commit ("128 tests at `48ec5a0`", "34 commits at `e7b418f`") so that they stay true as the branch moves.

## Majors (15)

| Item | Finding | Status |
|---|---|---|
| C1 | Modules loaded from the poster's folder in the documented way of running | **Fixed in code by the lead** at `e7b418f`: modules are loaded only from the plugin's folder, the folders on `NODE_PATH` and the person's `~/.academic-poster` (`lib.mjs`, `moduleBases`); a test runs from inside the poster's folder and from a folder below it. Wording fixed in `SECURITY.md`, `CHANGELOG.md`, `README.md`, `references/print.md`, `docs/benchmark/DECISIONS.md` item 12, `docs/audit/current-state.md`, `platform-parity.md`, `technical-debt.md`. **Open for the lead:** `benchmark/l3/README.md` line 78 still gives `npm i -D playwright` in the work folder; a module installed there is no longer found |
| C2 | `placeholders` fails legitimate text | **Fixed in code by the lead** at `e7b418f` (whole elements are compared; test "gates do not trip on honest posters"). Stated in `references/checks.md`, `SKILL.md`, `CHANGELOG.md`, `DECISIONS.md` item 10. Not checked here: whether "Author Name" is limited to the byline, as the review proposed |
| C3 | Density gate fails ordinary posters on small boards | **Fixed in code by the lead** at `e7b418f`: a hard failure only when over 1,500 words/m² and the body type is under the board's floor; advice otherwise. Stated in `SKILL.md`, `references/checks.md`, `references/layout.md`, `CHANGELOG.md`, `DECISIONS.md` item 10 |
| C4 | `tables.mjs` wrote one table's body under another's caption; a `?` table is accepted as a Verified source | **In progress** (write no file when two captions claim one region; mark unchecked tables). Until it lands the documents say what the code does: "refuses rather than guesses" is replaced in `CHANGELOG.md`, `SECURITY.md`, `DECISIONS.md` item 13, `platform-parity.md`; `SKILL.md`, `references/inputs.md`, `references/evidence.md`, both READMEs say a `?` file is a guess to compare row by row with the page |
| C5 | `figures.mjs --redo` accepts a different PDF | **In progress.** `SECURITY.md` says the PDF is not yet checked against the record |
| C6 | A truncated crop is marked `✓` | **In progress.** Noted beside the figure-extraction figures in `executive-summary.md` and `science-skill-case-study.md` |
| C7 | `health.mjs --anonymous` passes when it searched for nothing | **In progress.** `SECURITY.md` says so |
| N1 | Pass counts reported without what the passing posters look like | **Fixed in** `docs/benchmark/EXPERIMENTS.md` (with the method of recomputation), `PROGRESS.md`, `CHANGELOG.md`, `executive-summary.md`. Figures recomputed from `benchmark/results/20261224T011914Z-48ec5a0/results.jsonl`: 271 renders called print-ready; 204 with a blank rectangle of 4% of the page or more inside one panel; empty-space figure median 12.4%, 90th percentile 28.86%, maximum 62.9%; largest blank 38.13% of the page; 14 with cramped text. **Open for the author:** the pull request description |
| N2 | 54 cases are not 54 independent inputs | **Fixed in** `EXPERIMENTS.md`, `PROGRESS.md`, `CHANGELOG.md`, `executive-summary.md`. One difference from the review: counting `<h1>` titles in `benchmark/fixtures` now gives one title on 17 posters (the review says 16) and another on 9. **Open for the lead:** `benchmark/README.md` (not editable in this pass); **open for the author:** the pull request description |
| P1 | The pull request description | **Open: the author decides.** Not a repository file |
| S1 | Two hard gates not in the skill text | **Fixed in** `SKILL.md` (hard-gate table), `references/checks.md` (both gates), `references/layout.md`, `CHANGELOG.md` (entries for `48ec5a0` and `e7b418f`) |
| S2 | `SKILL.md` never says where to run the scripts from | **Fixed in code by the lead** (C1): the result no longer depends on the working folder. `references/print.md` says where modules are loaded from |
| R1 | Platform behaviour stated as fact on a summary or one observation | **Fixed in** `antigravity-dx-study.md` (summary, "what worked" table), `executive-summary.md`, `developer-friction-log.md` (header note, F-10 title and class, F-19), `science-skill-case-study.md` (the Remote and document-size paragraphs), `SECURITY.md` platform-coverage row. The official pages have still not been re-read in raw form: **open** |
| R2 | The executive summary is stale and has a false statement | **Fixed in** `executive-summary.md`: counts brought to `e7b418f`; the tables sentence replaced; a section on what the benchmark does and does not show; the limits moved up beside the first quality numbers |
| R3 | Readiness calls rest on self-judging | **Fixed in** `executive-summary.md` (readiness table) and `science-skill-case-study.md` 3.6 (a limit stated above the table; calls reworded) |

## Minors (19)

| Item | Finding | Status |
|---|---|---|
| C8 | What the anonymity check misses | **Open** in code. Limits stated in `SECURITY.md`; `SKILL.md` tells the agent that terms are matched as written |
| C9 | The advised anonymous byline can fail the evidence check | **Fixed in** `SKILL.md` (a submission number in the byline is marked `data-noclaim` and reported). No code change |
| C10 | `--dry-run --preview` overwrite rule | **Open** |
| C11 | The page `<title>` is outside the placeholders gate | **Open** (code, the fixture and the example) |
| C12 | `--layout rows` rewrites an image's inline style | **Open** |
| C13 | Empty-panel rule; common filler text passes | **Open** in code. `references/checks.md` now describes the check as what it does: the template's own text and an empty panel |
| C14 | Messages for bad `--size`, `--preset`, `--layout` with `--preset` | **Open** |
| N3 | Expectations changed after the first run; `fixtures_sha256` of the merged run | Noted in `EXPERIMENTS.md` (six scenarios re-run and merged). The hash in `run.json` is **open for the lead** |
| N4 | Checks that cannot fail or do not count | Stated in `EXPERIMENTS.md` (13 scenarios expect `consistent`). The benchmark code (`l2.mjs`) is **open for the lead** |
| P3 | An arXiv identifier in the skill text | **Fixed in** `references/evidence.md`: now `arXiv:0000.00000`. No test in `evals/` used the old one. It was on `main` already |
| P4 | Container paths | **Fixed in** `docs/audit/workflow-review.md` and `experiments/rating-page/README.md` |
| S3 | "the same input gives the same poster" | **Fixed in** `SKILL.md` and `references/layout.md` (on the same machine; other fonts can change the layout); `EXPERIMENTS.md` says "on one machine" |
| S4 | A `?` table reads as sound | **Fixed in** `SKILL.md`, `references/inputs.md`, `references/evidence.md` |
| S5 | A normal build stops three times to ask | **Open: a product decision for the author** |
| S6 | `plugins/academic-poster/README.md` stale | **Fixed in** that file |
| S7 | `workflow-review.md` has no "since this review" block | **Fixed in** that file |
| X1 | The anonymity PASS line can claim a PDF search that did not happen | **Open** (code; read from the code by the review, not run) |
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

## Not done, and why

- No script, template, test, benchmark code, benchmark result or `plugin.json` was edited for this response.
- No number was added that was not seen in a file or a command output on 2026-12-24. Test counts are given as
  "128 at `48ec5a0`"; the count at the head of the branch is whatever CI reports.
- The official documentation pages were not re-read; every statement resting on them keeps its caveat.
