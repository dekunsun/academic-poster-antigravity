# From Research Workflow to Agent Skill: Shipping Academic Poster on Antigravity

Date: 2026-12-23; counts and readiness wording corrected on 2026-12-24 after an
[independent review](../audit/independent-review.md). Author of the plugin: Dekun Sun, independent developer.

**Status.** Academic Poster is in development and submission stage. Tags v1.0.0, v1.0.1 and v1.0.2 exist on
the public repository; `main` carries manifest version 1.0.3, untagged; a candidate branch adds 34 commits at
`e7b418f` and is not merged. Whether and which version was submitted to the Antigravity Marketplace, and any review outcome,
is unknown, to be confirmed by the author. The plugin is not published, approved or listed as far as this
document knows, and "shipping" in the title describes the work towards a release, not a release.

Academic Poster is an independent project, not a Google or Antigravity product, and is not endorsed by Google.

Evidence classes are those of the companion [study](antigravity-dx-study.md) and
[friction log](developer-friction-log.md): Experienced, Official documentation, Reproducible experiment,
Personal observation, Unverified speculation. Evaluation numbers come from internal "blind build" rounds in
which a general coding agent, not the Antigravity agent, built posters from papers; raw data are private
because the papers cannot be redistributed.

---

## 1. The workflow and the skill

A researcher with a deadline has a paper, a draft or only a results folder, and needs a poster of an exact
physical size. The usual failure modes are familiar: a number copied wrongly or stripped of its condition, a
figure pasted from a screenshot with no record of where it came from, text clipped at the bottom of a column,
and a PDF the printer rejects because the page size is off.

The plugin packages that workflow as one skill with local scripts:

| Step | Script | What it leaves behind |
|---|---|---|
| Trace every number before layout | `claims.mjs` | `claims.json`: value, source file, location, exact quote, unit, conditions, qualifiers, status |
| Take figures from the work itself | `figures.mjs` | Image crops and `figures.json`: source, page, crop box, SHA-256 |
| Lay out and measure in a real browser | `render.mjs` | Editable `poster.html`, exact-size `poster.pdf`, preview, layout report |
| Report what was and was not checked | `health.mjs` | Verdict `PRINT_READY`, `PDF_UNVERIFIED` (the PDF's text could not be compared), `NEEDS_REPAIR` or `DRAFT`; quality score and coverage reported apart |

It is skills-only: no MCP server, agent, hook, rule or sidecar; no network call; no telemetry; no bundled
third-party code.

## 2. What scientific skills need, and what this project met

### 2.1 Scientific evidence preservation

**Need.** A poster compresses a paper. Compression is where numbers lose their units, baselines and caveats.
A scientific skill must keep each number tied to its source and must fail loudly when it cannot.

**What the project built.** A claims ledger written before any layout. Each displayed number is bound to a
record; matching is exact on digits, sign, exponent, percent sign, comparison sign and a following unit word,
so `0.9501` does not match `0.95` and `n = 300` does not match `n = 30`. Rounding is accepted only when the
record declares it. Derived values carry a formula that is recomputed. A qualifier must sit beside its number.
A hand-edited number becomes `User-modified` until re-checked. (Experienced: SECURITY.md, `references/evidence.md`,
9d78247.)

**What round 3 exposed.** Across 27 builds there were 962 numeric claims and none unsettled when re-checked
against re-extracted text. A stricter re-check then passed only 22 of 27 posters: 31 untagged numbers on 5
posters had been waved through. The rule had allowed an untagged number to pass if it happened to equal some
claim's value. The fix made the rule mechanical: an untagged number is always untraced, both ends of a range
are checked, and PDF sources are read directly (de4abd0). In rounds 4 and 5, 605 and 602 claims had none
unsettled under the strict check. (Reproducible experiment.)

**Lesson.** A rule that an agent can satisfy loosely will be satisfied loosely. Evidence rules belong in a
script with a failing exit, not in a paragraph of instructions. And a first evaluation that reports zero
problems should itself be re-checked with a stricter instrument.

**Limit.** A matching quotation shows where a number came from, not that the sentence built on it is right.
Numbers inside figures are not read.

### 2.2 Unpublished research privacy

**Need.** Posters are often made before publication. The input may be under embargo, under review or covered
by a data agreement.

**What the project built.** Scripts make no network requests; the rendering browser refuses every web
request; posters carry a content security policy that allows one script by hash; a poster with other active
content is refused before a browser starts; the browser sandbox is required and its state is read back from
the running browser; reports use relative paths. (Experienced: 9d78247, 5f9fe37, 168afaa; tests for each
control.)

**What the project had to say plainly.** None of that makes the session private. Whatever the agent reads is
processed by the platform and its model provider under their terms. README and PRIVACY.md say so. The output folder also holds unpublished material: `claims.json` can contain verbatim source
excerpts.

**Platform side.** No privacy or data-handling requirement for plugins was found on the official pages
opened, and the Science use-case page does not discuss data handling (Official documentation, as far as
eleven pages go; see the study). A researcher comparing plugins has no common statement to compare.

**Project discipline.** The evaluation used papers that cannot be redistributed, so none of them, no poster
built from them and no identifying title is in the repository. The public example and test fixture are the
author's own work plus one CC BY scan detail.

### 2.3 Local-first workflows

**Need.** Researchers work where the data are: a laptop, a lab machine, a cluster login node.

**What the project built.** Everything runs on the machine with Node.js built-ins; the plugin installs
nothing. Outputs are built in a temporary folder and moved into place only when checks pass; a failed version
is saved under `-draft` names; a file the plugin did not write is backed up before replacement.

**What it met.** Local-first collides with the platform's Remote surface. A plugin the author installed locally was
absent from one Remote session. Google documents this boundary in [Remote Agents](https://antigravity.google/docs/remote-agents/) and [Agent skills](https://antigravity.google/docs/skills/).
The Remote environment,
probed once, had Node v22.23.5 and a Chrome but no Playwright and no Poppler (Personal observation). After
`npm install playwright-core` and `--chrome /usr/bin/google-chrome`, a template poster rendered with the
sandbox on. A full build in Remote has not been run. "Local-first" therefore currently means "local only, with
a partly tested Remote route".

### 2.4 Large research documents

**Need.** Papers with appendices run to tens of pages; LaTeX projects to hundreds of files.

**What the project built and met.** The skill keeps its own instructions small: `SKILL.md` was 10,236 bytes at
`88aa110` (18,815 at `e7b418f`) against a preloaded limit of 24,000, with detail in five reference files (Official
[Agent skills](https://antigravity.google/docs/skills/), lines 430–433, for the preloaded body limit. Sizes come from the project). Local scripts read PDF text for evidence matching.
One bug was size-related: `--json` reports over 64 KB were truncated when piped, found by an agent parsing the
output (fb50ad6).

**Not measured.** How much of the agent's context a long paper consumes, and whether long inputs degrade the
ledger. The documented per-file read ceiling (800 lines or 45 KiB) and upload limits (8 MiB per file) were not
tested against real papers on the platform.

### 2.5 Scientific figures and tables

**Need.** Figures carry the result. They must be the paper's own, legible at two metres and traceable.

**What the project measured.** Agreement between automatic figure crops and what the building agent finally
used:

| Round | Agreement | Posters with a figure under 150 ppi |
|---|---|---|
| 2 (4 papers) | 12/21 | not recorded |
| 3 (27 builds) | 51/97 (53%) | 7 |
| 4 (18 unseen papers) | 55/64 (86%) | 0 |
| 5 (18 papers, 16 never seen) | 59/65 (91%); 53/57 (93%) on never-seen | 1 |

The gains came from caption handling (wrapped and colon-less captions, stops at headings and paragraph ends),
a 600 dpi default, a `--redo` for one crop at a higher resolution, `?` marks on crops that seem to hold
running text, and measuring the small lettering inside each crop so the render can warn when it would print
under about 12 pt.

**What remains.** Tables: the PDF text layer single-spaces columns, so cells cannot be told apart there.
`tables.mjs`, added on the branch at `72d4c86`, reads tables from the words' positions instead; it has had no trial on
real papers, and the independent review found it writing one table's body under another's caption on a synthetic
page (C6 has a candidate regression at `498e78c`). Lettering can be measured only for vector figures. A 600 dpi crop still falls under
150 ppi for a full-width figure on an A0 or 48 in board. Superscripts and composed characters are lost or
split in extracted text (16384² becomes 163842).

### 2.6 Editable artifacts

**Need.** No poster survives contact with co-authors. The artifact must be editable without the agent.

**What the project built.** `poster.html` opens in any browser with a screen-only toolbar: edit text, swap
panels, drag dividers, change colour, undo, save. `--portable` writes a single file with the images inside. A
test opens that file alone in an empty folder, edits, saves and reopens it.

**What it met.** Editing and verification pull against each other. The renderer re-serialises the HTML, so an
agent's prepared search-and-replace stops matching; a hand-edited number must lose its verified state.
`PRINT_READY` is tied by SHA-256 to one exported PDF and is withdrawn when the poster changes.

### 2.7 Reproducibility

**Need.** Another person should be able to see why the poster says what it says, and rebuild it.

**What the project built.** `claims.json` and `figures.json` record source file, location, quote, page, crop
box and digest. Reports record board, browser, sandbox state and stages. The worked example ships its sources,
records, PDF and reports and is re-checked by a test on every run.

**What it met.** Layout was not stable across re-runs or machines: fonts changed which look was chosen on CI,
and round-5 agents reported unstable re-runs and silent panel reordering. The branch now keeps panel order
unless `--allow-reorder` is given and keeps a page that was already fine (211f4ae). The evaluation itself is
not reproducible by a third party, because the papers are private.

### 2.8 Human review

**Need.** A script can check that a number is in a quote. It cannot check that the comparison is fair.

**What the project built.** The health report lists, for a person, the claims whose unit, baseline and
conditions need confirming, and the skill tells the agent to pass that list on. TERMS.md says the checks do
not replace the author's or co-authors' review.

**What is missing.** No human has rated a poster's layout or readability. Every quality judgement so far comes
from agents of the same kind as the builder. This is the largest open item in the project.

### 2.9 Domain-specific validation

**Need.** Generic checks (does it load, does it parse) say nothing about whether a scientific artifact is fit
for its purpose.

**What the project built.** Nineteen required checks at `e7b418f` (eighteen at `88aa110`), ten of them hard gates:
evidence, qualifiers, overflow, images, figure size, figure provenance, print size, active content, fonts, and
placeholders (template text or an empty panel left on the poster). Density is advice, and a hard failure only for a
wall of text (over 1,500 words per square metre with body type under the board's floor). Advice checks cover whitespace,
density (400 to 600 words per square metre), type size scaled to the board, resolution and contrast including
simulated colour-blind vision. Coverage (which checks ran) is reported apart from quality (how they scored); a
check that could not run is `NOT_VERIFIED`, never a pass.

**What it met.** Checks and visual quality disagree. In round 5 all 18 posters were `PRINT_READY` with mean
quality 97.7, and about 14 of the 18 building agents still reported layout problems: a results panel without
a figure given the narrowest column, cramped tables, bare patches. In round 4 a new layout preset was named as
poor by 5 agents and removed from the automatic candidates. The platform's validator, for its part, checks the
manifest and files and does not run the skill, so all of this validation is the developer's own.

---

## 3. Launch Readiness Framework for scientific plugins

### Decision record for candidate `498e78c`

**Hold broad release.** The team used independent inspection to challenge the plugin's own pass criteria. A missing dependency boundary could load modules from the input folder. A table could inherit a nearby caption. The same class of evidence error appeared when replacing a source PDF or accepting an incomplete crop. An anonymity check could succeed with no search targets. These failure modes make a positive label unsafe to rely on without a clear record of what ran.

The [review ledger](../audit/review-response.md) records C1–C3 at `e7b418f`. At `498e78c`, [regression tests](../../evals/review-tests.mjs) cover C4–C7. Confirm the candidate in a sandbox, then independently inspect extracted tables, crops, and anonymity scope. Require a fresh source match after edits and an explicit unchecked status where coverage is missing. A user must still approve scientific meaning and the final exported page.

The [offline experiment record](../benchmark/EXPERIMENTS.md) reports 634 of 638 expected outcomes at `48ec5a0`, including deliberate refusals and fixture checks, with sandbox disabled. Four browser-edit cases overflowed with layout preservation requested. Distinguish a safe refusal from a successful repair. Preserve the original layout when requested, identify the affected panel and ask before reflowing it.

The first run's 262 print-ready scores spanned only 94–100. Builders reported weak layouts despite passing checks. Test score discrimination on masked, same-content pairs before using the score to recommend designs. Report ties and double rejections separately. A relative preference does not prove that the other poster is unusable. Human data are pending. L3 remains **NOT RUN**. Freeze shared input and prompt hashes before comparing clients.

**Platform recommendation.** Expose installed source, resolved skill identifier, version and dependency readiness per surface. The [primary-source audit](antigravity-dx-study.md#source-audit-at-candidate-498e78c) separates app updates, local installs, Remote uploads, validation and Marketplace intake. None alone establishes that the skill ran.

The framework below generalises from this one project. Thresholds are the author's proposals, not platform
rules. The "this plugin" columns give the honest current state.

### 3.1 Technical requirements matrix

| Requirement | Why it matters for science | How this plugin meets it | Evidence | Gap |
|---|---|---|---|---|
| Every displayed number traces to a source | Miscopied or decontextualised numbers are the costliest poster error | Claims ledger; exact matching; untagged numbers always fail | Rounds 4–5: 605 and 602 claims, 0 unsettled (strict); 21-case near-miss test | Numbers inside figures not read; quote match does not validate interpretation |
| Qualifiers stay with their numbers | A result without its condition is a different claim | Hard gate on qualifier proximity | `references/checks.md`; tests | Depends on the agent recording the qualifier in the first place |
| Figures are the work's own, with provenance | Redrawn or screenshot figures cannot be audited | Crops with page, box and SHA-256; provenance gate | Extraction agreement 91% (round 5) | Table extraction untried on real papers and with open review findings; raster lettering not measured |
| Output is legible at print size | A poster is read from a distance | Type, figure-size, lettering and resolution checks | 1 of 18 posters with a figure under 150 ppi (round 5) | Full-width figures on A0 can still fall under 150 ppi; no human legibility rating |
| Output is the exact physical size | Printers and venues reject wrong sizes | PDF page size read back; verdict tied to PDF digest | Print-size gate; tests | Printer-specific requirements not checked |
| No data leaves through the plugin | Inputs are often unpublished | No network calls; request blocking; script-hash policy; active-content refusal | Local-server and injected-script tests; mutation checks | The agent's model still sees what it reads; stated, not solved |
| Untrusted input cannot run code | Papers and posters come from elsewhere | Sandbox required and read back; fail closed | Stand-in browser tests; 168afaa | Local images a hostile poster names can still be shown |
| Existing files are never lost | Research folders are not disposable | Temp-dir build; `-draft` names; backups | File-preservation tests | Interrupted runs may leave temporary files |
| Honest reporting of what ran | "Looks done" is not "checked" | Coverage apart from quality; `NOT_VERIFIED` state | `health.json` in the example | Quality score does not track visual quality |
| Artifact editable without the agent | Co-authors edit late | Browser toolbar; portable single file | Portable-file test | Editing stability under many edits not stress-tested |
| Works on the surfaces users use | Researchers move between desktop and cloud | Linux with Node 22, Chromium, Poppler in CI | CI on `main`: 88 passed; branch: 128 tests at `48ec5a0`, CI green at `ada27f6` | No end-to-end run with the platform's agent; macOS and Windows not documented; Remote partly probed |
| Reproducible build of the same poster | Re-runs should not reshuffle content | Panel order kept by default; a good page is kept | 211f4ae | Fonts differ between machines |
| A person confirms what scripts cannot | Units, baselines, fairness | `humanReview` list in the report | SECURITY.md | No evidence yet that users read it |

### 3.2 Dependency map

| Dependency | Needed for | Local desktop | CLI on Linux | Remote |
|---|---|---|---|---|
| Node.js 18+ | Every script | User's machine; not verified per OS | Present in CI (22) | Present: v22.23.5 (one probe) |
| Playwright or `playwright-core` | Layout checks, PDF, preview | User installs | Installed for tests only | Absent; `npm install playwright-core` worked in the probe |
| Chromium-family browser | Rendering | A Chrome, Chromium or Edge already installed can be used through Playwright | Playwright's Chromium | `/usr/bin/google-chrome` present |
| Working browser sandbox | Any rendering (fail closed) | Expected for a normal user; not verified per OS | Needs an AppArmor profile on Ubuntu 24.04; cannot start as root | Worked in the probe (uid 1001) |
| Poppler (`pdftotext`, `pdftoppm`, `pdftocairo`) | PDF input, figure crops | User installs | Installed in CI | Absent; install route not tested |
| Fonts | Stable layout | System fonts | DejaVu and STIX installed in CI | Unknown |
| Optional QR decoder | Optional check only | Usually absent | Absent | Absent |
| The platform's agent, signed in | Running the skill at all | Author's install showed 1.0.1 | Not signed in in the build environment | Via uploaded personal skill; worked in "No project" |
| Distribution route | Getting the skill | Local or repository install | Same | Marketplace listing (status unknown), upload (2 MiB, 100 files) or repository `.agents/skills` |

What is missing where: on **local desktop**, documented macOS and Windows results and a real agent run on the
candidate; on **CLI**, a signed-in run; on **Remote**, Poppler, a preinstalled Playwright, a setup route for an
uploaded skill, and a full build.

### 3.3 Risk register

Likelihood and impact are the author's estimates. Owner is the party that can act.

| # | Risk | Likelihood | Impact | Owner | Mitigation | Status |
|---|---|---|---|---|---|---|
| 1 | A wrong or decontextualised number reaches a printed poster | Low | High | Developer; user | Strict ledger; qualifier gate; human review list | Mitigated in scripts; human step unverified |
| 2 | A poster passes all checks and looks poor | High | Medium | Developer | Cramped-text, bare-patch and blank-strip advice; human rating round | Open: about 14/18 agents reported layout problems in round 5 |
| 3 | Skill fails or degrades in Remote for PDF input | High | High | Developer; platform | Document a setup step; test install of Poppler | Open: not tested |
| 4 | User assumes "local rendering" means "private session" | Medium | High | Developer; platform | Statement in README and PRIVACY.md | Mitigated in text only |
| 5 | Unpublished material leaks through shared output folders | Medium | High | User | SECURITY.md names the files that hold excerpts; relative paths | Documented |
| 6 | Sandbox silently off in a wrapped browser | Low after fix | High | Developer | Read-back; fail closed; test | Closed (168afaa) |
| 7 | Behaviour under the platform's agent differs from the stand-in agent | Medium | High | Developer | One signed-in end-to-end run per surface | Open: not run |
| 8 | Users run an old version unknowingly | Medium | Medium | Platform; developer | Version in reports; reinstall instructions | Open: 1.0.1 seen against 1.0.3 |
| 9 | A different skill is selected for a poster request | Unknown | Medium | Platform | Invoke by name | Open: seen once |
| 10 | Figure crop includes or loses content | Medium | Medium | Developer; user | `?` marks; "open every crop"; manual crop | Reduced: 53% → 91% agreement |
| 11 | Tables carried over wrongly | Medium | Medium | Developer | Cell-pinned claims; `tables.mjs` on the branch (a file marked `?` is a guess; C4 regression added at `498e78c`, real-table review pending) | Open |
| 12 | Layout differs across machines (fonts) | Medium | Low | Developer | Order kept; tolerant tests | Partly mitigated |
| 13 | Evaluation overstates quality (same-kind judge; tuned thresholds) | High | Medium | Developer | Hold-out papers; human raters | Open |
| 14 | Third-party material enters the public repository | Low | High | Developer | Private evidence repository; own-work fixtures only | Enforced by rule |
| 15 | Review outcome or timing blocks release | Unknown | Medium | Platform; developer | Upload route as an interim for Remote | Unknown |
| 16 | Platform tooling changes under the plugin | Medium | Low | Developer | Record CLI version with each validation; re-run per candidate | Managed: three CLI versions, no findings |

### 3.4 Launch readiness checklist

State on 2026-12-23. "Done" means there is evidence in the repository or the handoff facts.

| Area | Item | State |
|---|---|---|
| Package | Manifest has all fields the build guide lists for submission | Done |
| Package | `agy plugin validate --strict` returns no findings on the current CLI | Done (agy 1.6.3, candidate branch) |
| Package | Installable part isolated from tests and examples; clean-install test | Done |
| Package | Skill within documented size limits | Done |
| Behaviour | Offline regression suite green as an unprivileged user with the sandbox on | Done on `main` (88). Branch: 128 tests at `48ec5a0`; CI check `offline-tests` succeeded at `074be48` and `ada27f6` |
| Behaviour | Mutation checks on the main controls | Done (SECURITY.md) |
| Behaviour | End-to-end run with the platform's agent, desktop | Not done |
| Behaviour | End-to-end run with the platform's agent, CLI | Not done |
| Behaviour | End-to-end run with the platform's agent, Remote | Not done (template render only) |
| Behaviour | macOS and Windows results | Not done |
| Science | Zero unsettled claims under the strict check on unseen papers | Done (rounds 4 and 5) |
| Science | Figure extraction agreement at or above target | Done against a 90% target (91%) |
| Science | Table handling | Not done |
| Science | Human rating of layout and legibility | Not done |
| Trust | Security, privacy and terms pages match the code | Done for 1.0.3; to be re-read for the candidate |
| Trust | Independence statement; no third-party logos or endorsements | Done |
| Trust | No third-party research material in the repository | Done |
| Release | Record of what was submitted, when, at which commit | Not done: unknown, to be confirmed by the author |
| Release | Candidate branch reviewed and merged | Not done |
| Release | Per-surface install and update instructions | Partly: local install documented; Remote upload and updates not |
| Support | Issue route and security contact route | Done (public issue requesting a private channel) |

### 3.5 Evaluation dashboard

Targets are the author's proposals.

| Metric | Current value | Target | Source |
|---|---|---|---|
| Validator findings (`--strict`) | 0 | 0 | `agy plugin validate`, agy 1.6.3, 2026-12-23 |
| Offline tests, `main` | 88 passed | All pass | CI at 168afaa |
| Offline tests, candidate branch | 128 at `48ec5a0` (more since; see CI) | All pass in CI | `node evals/run.mjs`; CI at `ada27f6` |
| `PRINT_READY` rate, unseen papers | 18/18 (round 5) | ≥ 95% | Internal evaluation |
| Unsettled claims under strict check | 0 of 602 (round 5) | 0 | Internal evaluation |
| Posters passing strict evidence re-check | 22/27 before fix (round 3); all in rounds 4–5 | 100% | Internal evaluation |
| Figure extraction agreement | 59/65, 91% (93% on never-seen) | ≥ 90% | Internal evaluation |
| Posters with a figure under 150 ppi | 1/18 | 0 | Internal evaluation |
| Grids hand-set by the agent | 2/18 (was about 6/27) | ≤ 10% | Internal evaluation |
| Mean quality score | 97.7 | Not a gate (does not track visual quality) | Internal evaluation |
| Agents reporting layout problems | about 14/18 | ≤ 25% | Internal evaluation, round 5 notes |
| Mean cramped-text area | 0.54% (was 1.52%) | < 0.5% | Internal evaluation, after round-5 fixes |
| Human layout rating | none | A rated sample exists | Not run |
| End-to-end runs with the platform's agent | 0 of 3 surfaces | 3 of 3 | Not run |
| Surfaces with documented install and update steps | 1 of 3 | 3 of 3 | README |
| Operating systems with test results | 1 (Ubuntu) | 3 | README status line |

### 3.6 Go / No-Go criteria

Read every "Go" below with this limit: the project's own scripts judged the project's own output. Builder, judge and
fixer were the same kind of agent, no person rated anything, no platform agent ran, and an independent review of
the branch found seven Major code faults in an afternoon (C1–C3 addressed by `e7b418f`, C4–C7 have candidate code and regression coverage at `498e78c`; see
`docs/audit/review-response.md`). A "Go" here means "the project's own measurement meets the threshold", not
"ready to release".

| Criterion | Threshold | Current | Call |
|---|---|---|---|
| Package validity | 0 validator findings in strict mode | 0 | Go |
| Regression suite | 100% pass, sandbox on, unprivileged user, in CI | `main` green; branch green in CI at `074be48` and `ada27f6` (128 tests at `48ec5a0`) | Go for 1.0.3; for the candidate, Go on the tests once the open review findings are closed |
| Evidence integrity | 0 unsettled claims under strict check on ≥ 15 unseen papers | 0 of 602 on 18 | Go on the project's own measurements; unconfirmed by a person or a platform run |
| Figure extraction | ≥ 90% agreement on unseen papers | 91% | Go, narrowly, on the project's own measurements; the review found a truncated crop marked as good on a synthetic page (since `498e78c` such a crop is marked `?`, not widened) |
| Print fidelity | 0 posters with a hard-gate failure delivered as print-ready | None in rounds 4–5; 5 of 27 in round 3, before the strict evidence rule | Go on the project's own measurements; unconfirmed by a person or a platform run |
| Security controls | Each control has a test that fails when the control is removed | Stated for the main controls; the review found the module-loading control incomplete (fixed at `e7b418f`) | Go for the controls with a mutation check; the others rest on tests the project wrote for itself |
| Privacy statements | Pages match code; no claim of a private session | True for 1.0.3 | Go for 1.0.3; re-read for the candidate |
| Real platform run | ≥ 1 unprompted end-to-end build with the platform's agent on each claimed surface | 0 | **No-Go** for any claim of platform support beyond "validates and installs" |
| Remote | Full build from a PDF in Remote, or Remote explicitly declared unsupported | Template render only | **No-Go** for claiming Remote support; Go if declared "not yet supported" |
| Layout quality | Human-rated sample, median acceptable; or ≤ 25% of builds with reported layout problems | About 14/18 reported problems; no human rating | **No-Go** for marketing layout quality; Go for a release that describes layout as a first draft to edit |
| Cross-platform | Test results on each OS named in the README | Ubuntu only | Go only with the current wording ("not yet documented") |
| Release record | Submitted version, date and commit recorded | Unknown | **No-Go** for any public statement about submission until confirmed |

Overall call: the scripts and the evidence chain are ready for more users on Linux desktops. The plugin is not
ready to be described as verified on Antigravity surfaces, as supporting Remote, or as producing consistently
good layouts. Those three statements need, respectively, signed-in runs, a Remote build and human raters.

### 3.7 Prioritised roadmap

| Horizon | Item | Why now | Depends on |
|---|---|---|---|
| Now | Confirm and record what was submitted, when, and at which commit | Every other release decision refers to it | Author |
| Now | One signed-in end-to-end build per surface, transcripts kept | Largest unknown; cheapest to close | Author's account |
| Now | Push the candidate branch, run CI, re-read SECURITY.md against it | Branch has 19 unreviewed commits | Lead session |
| Now | Remote: test installing Poppler; write the per-project setup step or declare Remote unsupported | Highest-likelihood, highest-impact risk | Signed-in Remote session |
| Next | Human rating round on posters from shareable material | Layout is the weakest area and has no human evidence | A few researchers; own-work or CC BY inputs |
| Next | Table extraction with cell boundaries | Known gap in evidence and layout | Parser work |
| Next | macOS and Windows test runs | README names them as undocumented | Machines or CI runners |
| Next | Skill version in every report; per-surface install and update instructions | Version drift already seen | None |
| Later | Lettering measurement for raster figures | Legibility advice is blind to them | Image analysis |
| Later | A public, redistributable benchmark set | Evaluation cannot be reproduced by others today | Licensed or synthetic papers |
| Later | Behavioural tests under the platform's agent in CI | Depends on a non-interactive, credentialed test path | Platform capability (see study, R2) |

---

## 4. What generalises

Four points from this project are likely to hold for other scientific skills, with the caveat that they come
from one plugin.

1. **Put scientific rules in scripts that fail, and re-check your own checks.** The loosely satisfied
   evidence rule was found only by a stricter second pass.
2. **Report coverage apart from quality, and treat neither as truth.** The scores here reached 97.7 while
   layout complaints persisted.
3. **Say what local means.** Local scripts protect files from the plugin, not from the session.
4. **Treat each surface as its own launch.** Package validity carried across surfaces; runtime did not.
