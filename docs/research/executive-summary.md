# Academic Poster on Antigravity
## Executive decision brief

**Recommendation at `498e78c` · Hold general release.** Continue the independent plugin's controlled evaluation. The team can demonstrate local rendering checks and specific failure counterexamples. A signed-in Antigravity agent has yet to complete the candidate workflow. Marketplace submission version and outcome remain unconfirmed.

### What changed the decision

A scientist needs an editable poster whose evidence and export stay aligned after revisions. Automated checks can catch a stale PDF, a missing citation or text outside its panel. They cannot decide whether the headline fairly represents a study or whether a reader can follow the page.

| Evidence | Implication |
|---|---|
| The [offline benchmark](../benchmark/EXPERIMENTS.md) used 54 finished synthetic cases and 638 scenarios. Expected outcomes rose from 607 in the first run to 634 at `48ec5a0`. Both ran without the browser sandbox. | Includes expected rejections and fixture checks. Four failures after browser edits with layout preserved require regression coverage. This experiment did not measure paper-to-poster success. |
| In the first run, 262 print-ready renders scored 94–100. At `48ec5a0`, 204 of 271 print-ready renders had a blank region of at least 4% of page area inside a panel. | Whitespace alone cannot establish poor design. Use blinded human comparisons to assess whether the score predicts preferences. |
| The [independent review](../audit/independent-review.md) uncovered seven major engineering findings. C1–C3 have changes at `e7b418f`. C4–C7 have [candidate code and tests](../../evals/review-tests.mjs) at `498e78c`. | Require evidence for the current revision. Prior green tests cannot establish that a revised build is safe. |

### Release gates

1. **Engineering.** Run the complete suite and independent benchmark against one pinned revision. Label sandbox settings separately. A preserved layout that no longer fits must block printing and give a repair path. Verify attachment changes invalidate old exports.
2. **Scientific review.** Inspect ambiguous tables, changed PDFs, incomplete crops and anonymous exports. Report unchecked regions. Authors approve claims, qualifications and final output.
3. **Product.** Run all 12 agent tasks in authorised environments with synthetic inputs. Record resolved skill, installation source, version, interventions, failures and output hashes. Separate local and Remote outcomes. L3 remains **NOT RUN**.
4. **Visual study.** Keep labels empty until a human rates masked, randomised pairs. Assess within-rater consistency, score ties, preferences and rejection of both candidates. Require explicit unacceptability evidence before counting false print-readiness. Do not turn one person's choices into a population claim.

### Product recommendations for the platform

- Show the installed version, origin and available dependencies per surface. [Plugins](https://antigravity.google/docs/plugins/) documents local installs and automatic updates for app installations. [Remote Agents](https://antigravity.google/docs/remote-agents/) excludes local-only plugins. A prior local version discrepancy alone does not diagnose an updater defect.
- Preview which skill a starter prompt resolves to. The [plugin guide](https://antigravity.google/docs/build-plugins/) describes short slash invocation. [Discovery](https://antigravity.google/docs/customization-discovery/) specifies a qualified name. Verify actual resolution in a signed-in client.
- Separate package validation, runtime task results and publication status. Provide a submission receipt tied to a digest and a reproducible behavioural test. The public [build guide](https://antigravity.google/docs/build-plugins/) specifies validation and partner intake. The project has no confirmed review outcome.

**Evidence limits.** One independent project. Synthetic layouts share a generator. Earlier private-paper trials are not independently reproducible. See the [source audit](antigravity-dx-study.md#source-audit-at-candidate-498e78c) and [scientific workflow case study](science-skill-case-study.md).
