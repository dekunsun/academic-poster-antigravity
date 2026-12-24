# Executive Summary: Academic Poster on Antigravity

Date: 2026-12-23; counts and wording corrected on 2026-12-24 after an
[independent review](../audit/independent-review.md) of the branch. For a programme manager. Summarises
[the developer experience study](antigravity-dx-study.md) and [the case study](science-skill-case-study.md);
details and evidence are in the [friction log](developer-friction-log.md).

**Status.** Development and submission stage. Whether and which version was submitted to the Antigravity
Marketplace, and any review outcome, is unknown, to be confirmed by the author. The plugin is an independent
project, not a Google or Antigravity product, and is not described here as published, approved or listed.

## What was built

A skills-only plugin that turns a paper, a draft or a results folder into an editable HTML poster and an
exact-size PDF, with every number traced to its source.

- One skill, ten local Node.js scripts, one template: 22 files, about 425 KB at `e7b418f`. No MCP server, no hosted
  backend, no network calls, no telemetry, no bundled third-party code.
- Built by one independent developer working with coding agents in seven calendar days (18–24 December
  2026). Public `main` is at version 1.0.3 (41 commits); a candidate branch adds 34 commits at `e7b418f`.
- The platform's validator returns no findings in strict mode. The project's own suite has 88 tests passing
  in CI on `main` and 128 on the candidate branch at `48ec5a0` (more since; see CI). CI runs them as an
  unprivileged user with the browser sandbox on; the independent review ran them as root with the sandbox off.
- All quality numbers below come from builds by a general coding agent, judged by the project's own scripts.
  Builder, judge and fixer were the same kind of agent; no person rated a poster; no Antigravity agent run
  exists.
- Four recorded internal evaluation rounds (rounds 2 to 5) had a general coding agent build posters from
  research papers. Latest round, 18 papers of which 16 were never seen before: 18 of 18 passed every hard check; 602 numeric claims
  with none unsettled; automatic figure crops matched what was finally used in 91% of cases (53% two rounds
  earlier).

## What was learned about the platform

**What worked.** The offline validator is fast, precise about its scope and needs no account. The skills
model let a third party ship a capability with nothing to host and nothing to trust beyond files that can be
read. The same folder worked as a plugin skill and, uploaded as a personal skill, in a Remote conversation with no project (seen
once by the author; inside an existing project a different skill was offered instead). Size limits for uploaded
skills are shown in the upload dialog (2 MiB, 100 files; seen by the author).

**Where the developer was left guessing.**

1. *Package validity is not behavioural validity.* The validator checks manifest and files; it does not run
   the skill. The CLI in the build environment was not signed in, so no run with the platform's own agent
   exists for the candidate. All behavioural evidence comes from a stand-in agent.
2. *Each surface is a separate launch.* A plugin the author installed locally was not present in a Remote
   session (seen once). A documentation page, read through a summarising tool, appears to say the same; it is
   not the build guide. One probe of the Remote environment found
   Node.js and a Chrome but neither of the other two tools the skill needs. The page opened does not list what
   that environment contains, and an uploaded skill has no documented way to declare or install its needs.
3. *The path after validation is quiet.* The only route found on the pages opened is an intake form
   (pages read through a summarising tool). The eleven official pages opened (listed as D1 to D11 in the
   study) do not, as summarised, describe review, timing, eligibility of individuals or privacy expectations. The project has
   no first-hand evidence about review.
4. *Versions are invisible.* The author's local install showed 1.0.1 while the repository was at 1.0.3
   (experienced once; the mechanism is unknown).

**What science adds.** An evidence rule left to instructions was satisfied loosely: a stricter re-check of 27
"passing" posters passed only 22, and the rule moved into a script that fails. Local scripts protect files
from the plugin, not from the session, and no common format exists for saying so. Table extraction
was added on the branch (`tables.mjs`) and has had no trial on real papers; the review found it writing one table's body
under another's caption on a synthetic page, and a fix is in progress. Passing checks do not make a good poster: in the latest round about 14 of 18 building
agents reported layout problems on posters scoring 97.7 on average.

## Three recommendations

| | Recommendation | Evidence | Confidence |
|---|---|---|---|
| 1 | **A runtime contract per surface.** Publish what the Remote environment contains and version it; let a plugin declare the tools it needs so the validator and the listing can show it. | One Remote probe by the author; gaps on pages read through a summarising tool; friction entries F-04, F-06 to F-08 | High that the need was met by this project; Medium that the platform lacks it |
| 2 | **A behavioural test path for skills.** A documented way to run a skill against a fixture non-interactively in CI, and an optional self-test the validator can run. | Not-signed-in CLI; wording bugs found only in agent runs; F-01, F-09, F-18 | High that the need was met by this project; Medium that the platform lacks it |
| 3 | **A visible submission lifecycle and a structured data-handling declaration.** Eligibility, stages, a receipt naming what was received; manifest fields for network use, telemetry and credentials, shown on listings, starting with science. | Intake form is the only route seen; no privacy requirement found; F-03, F-23, F-28 | High that the pages opened lack these; no claim about internal process |

## Current readiness

| Area | Call |
|---|---|
| Package, scripts, evidence chain on Linux | Tests pass on Linux; ready for a supervised trial with a few users. An independent review found seven Major code faults in an afternoon; three are fixed and four are in progress |
| Evidence integrity on unseen papers | 0 unsettled of 602 by the project's own check; builder, judge and fixer were the same kind of agent; not checked by a person |
| Figure extraction | 91% agreement with the figures finally used, by the project's own measurement on 18 papers; the review found a truncated crop marked as good on a synthetic page |
| Layout quality | Not ready to be advertised; best described as a first draft to edit |
| Antigravity desktop and CLI, end to end | Not verified: no signed-in run on the candidate |
| Remote | Not supported yet: template render only; PDF input untested |
| macOS and Windows | Not documented |

## What the offline benchmark does and does not show

A local benchmark ran 638 scenarios at `48ec5a0`: 634 pass, 4 fail. Its 54 cases are finished synthetic posters
from 7 invented topics, made by one generator with the plugin's own template; 54 scenarios are self-checks of the
fixtures; the browser sandbox was off in the benchmark container. A pass means the verdict matched the case, not
that the page looks good: of the 271 renders called print-ready, 204 had a blank rectangle of 4% of the page or
more inside one panel, and the plugin's own empty-space figure had a median of 12.4% and a maximum of 62.9%
(recomputed from the run's `results.jsonl`; method in `docs/benchmark/EXPERIMENTS.md`).

## What is unknown

- Which version, if any, was submitted, and when. No record is in the repository.
- Review criteria, timing and outcome.
- Whether the skill behaves under the platform's agent as it does under the stand-in agent.
- Whether a full build from a PDF can complete in Remote.
- How human readers would rate the posters. No human rating has been done; judge, builder and fixer were
  agents of the same kind, and thresholds were tuned on the measured posters.
- Whether platform observations seen once hold in general: per-surface plugin counts, a different skill
  offered inside a project, no automatic update.

## Limits

One developer, one plugin, seven days. Official pages were read on 2026-12-23 through a summarising tool and
quotations need re-checking. The evaluation papers are private, so others cannot yet reproduce the evaluation.

**Next:** record what was submitted; run one signed-in build per surface; test Remote with a PDF or declare it
unsupported; run a small human rating round.
