# Building a Scientific Skill for Google Antigravity: A Third-Party Developer Experience Study

Date: 2026-12-23; counts and evidence wording corrected on 2026-12-24 after an
[independent review](../audit/independent-review.md). Author of the plugin: Dekun Sun, independent developer.

Status of the plugin, stated exactly: development and submission stage. Tags v1.0.0, v1.0.1 and v1.0.2 exist
on the public repository; `main` carries manifest version 1.0.3, untagged; a candidate branch adds 34 commits at
`e7b418f` (19 when this study was first written, at `88aa110`).
Whether and which version was submitted to the Antigravity Marketplace, and any review outcome, is unknown, to
be confirmed by the author. Nothing here says the plugin is published, approved or listed.

Academic Poster is an independent project. It is not a Google or Antigravity product, and this study was not
reviewed or endorsed by Google.

## 1. Summary

One developer, working with coding agents, built a skills-only plugin that turns research material into a
print-ready, editable poster with numbers traced to their sources. The work described here took six calendar days and 60
commits up to 23 December 2026 (76 commits with the work of 24 December). This study records what the platform made easy, where it left the developer guessing, and what would
have shortened the path.

Three findings carry most of the weight.

1. **The package is easy to get right; the behaviour is hard to get evidence for.** The offline validator ran
   in every environment, needed no account and returned no findings. It checks the manifest and files. Nothing
   in the platform tooling the project could use said whether the skill works: script tests (105 when this was written, 128
   at `48ec5a0`) and four recorded rounds of agent builds (rounds 2 to 5) were built to fill that gap, and none of them used the platform's own agent, because
   the CLI in the build environment was not signed in.
2. **Installation scope determines availability.** A locally installed plugin was absent from one Remote session. D5 and D7 document this boundary. One Remote environment had Node and Chrome but lacked Playwright and Poppler. This observation describes that image only.
3. **Submission evidence has a boundary.** D3 specifies the Marketplace checklist and partner intake form. The public instructions reviewed here do not establish an individual applicant's eligibility, expected response time, or the disposition of this plugin.

The recommendations in section 8 follow from these: a runtime contract per surface, a behavioural test path
for skills, a visible submission lifecycle, a structured data-handling declaration, and version visibility.

## 2. Scope and method

### What was built

A plugin with one skill, `academic-poster`: a `SKILL.md` (335 lines at `e7b418f`; 241 at `88aa110`), five reference files, ten
Node.js scripts using only built-in modules (nine at `88aa110`; `tables.mjs` was added later), and one HTML template;
22 files, about 425 KB (21 files and about 420 KB at `88aa110`). No MCP server, custom
agent, hook, rule or sidecar; no network calls; no telemetry. The validator's component count for the plugin
is `skills: 1` and zero for everything else.

### Period and people

2026-12-18 to 2026-12-23. One independent developer directing coding agents. Commits per day: 21, 16, 0, 0,
14, 9.

### What counts as evidence

Each statement in this study belongs to one of five classes, and the class is kept when a statement is
repeated.

| Class | Source |
|---|---|
| Experienced | Git history, files in the repository, command output, CI configuration. |
| Official documentation | Public Antigravity pages opened on 2026-12-23 (list below). |
| Reproducible experiment | Internal evaluation rounds with numbers on disk in a private repository. |
| Personal observation | Things the author saw once, mostly from screenshots on 2026-12-22. |
| Unverified speculation | Guesses, labelled as such. |

### Official pages consulted

All opened on 2026-12-23.

| Ref | URL | Used for |
|---|---|---|
| D1 | https://antigravity.google/ | Site structure |
| D2 | https://antigravity.google/docs | Documentation index |
| D3 | https://antigravity.google/docs/build-plugins/ | Manifest, validation, publishing |
| D4 | https://antigravity.google/docs/plugins/ | Install routes, surfaces |
| D5 | https://antigravity.google/docs/skills/ | Skill format, discovery, limits |
| D6 | https://antigravity.google/docs/marketplace/ | Catalog, updates |
| D7 | https://antigravity.google/docs/remote-agents/ | Remote environment, uploads, setup |
| D8 | https://antigravity.google/docs/customization-discovery/ | Precedence, inspection |
| D9 | https://antigravity.google/docs/cli/headless/ | Non-interactive runs |
| D10 | https://antigravity.google/schemas/v1/plugin.json | Manifest schema |
| D11 | https://antigravity.google/use-cases/science/ | Science positioning |

### Source audit at candidate `498e78c`

This audit used the original Google documentation and JSON schema linked above, accessed 23 December 2026 Pacific. The entries below supersede the earlier summary-based notes in the friction log. D1, D2 and D11 provide context only. D2 redirects to Getting started. No partner intake form, private portal or authenticated session was inspected.

| Question | Primary evidence and decision |
|---|---|
| Local installation | D4, CLI installation, lines 487–507. The CLI accepts a local folder, GitHub or Marketplace source. Record the detected version, source and enabled components before a run. |
| Remote availability | D5 line 349 and D7 lines 550 and 682. Local-only skills and plugins do not transfer. A personal skill upload (2 MiB and 100 files maximum) or repository skill is a separate delivery path. D7 line 512 documents setup per repository or project. |
| Updates | D4 lines 436 and 482 and D6 line 335 document automatic updates and CLI visibility for App installs. The local 1.0.1 observation does not establish a failed update or a policy for local folders. |
| Plugin and skill names | D10 permits a wider plugin identifier alphabet than D3's pre-publish checklist (lines 1032–1034). Use lower-case kebab-case and match skill name to directory. |
| Invocation | D3 lines 611 and 634 and D4 line 372 describe a short slash command. D8 line 500 gives a qualified name for collision avoidance. A discovery identifier does not establish which chat aliases work. Verify the installed listing, starter prompt and short command in clean sessions. Try the qualified form only as an experiment and record the loaded path. No invocation is confirmed here. |
| Submission | D3 lines 1032–1044 give the validator, branding, skill folders, logo, helper permissions and intake requirements. Include README, author and starter prompts. A successful validation provides no receipt or review outcome. |
| Validation | D10 lines 4–21 and 35–36 restrict extra editor properties, describe tolerant handling of unknown keys by the loader and type version as a string. D3 line 477 recommends semantic versions. Apply both the schema and the stricter submission checklist. D9 line 362 requires prior authentication for a headless run. |

**What remains unverified.** F-17's claim that the directory guide calls README optional was not substantiated in this check. We require it for submission under D3. Review timing, exact installation provenance, starter-prompt resolution and L3 behaviour remain unknown. The historical log contains second-hand wording, which must not be quoted as a first-party source.

CLI evidence: `agy` 1.6.3, not signed in; `agy --help`, `agy plugin --help`, `agy plugin validate --help`, and
one validation run.

### Internal evaluation method

"Blind builds": a fresh general coding agent in a cloud container (not the Antigravity agent) receives a paper
PDF or a research repository, the skill folder, a board size and a protocol. It builds a poster and writes
notes on every problem. Scripts then re-measure the outputs. Raw data are private because the papers (NeurIPS
2026 papers from arXiv) cannot be redistributed.

## 3. Timeline

Times are UTC, from `git log`.

| When | What happened | Evidence |
|---|---|---|
| 18 Dec, 18:29 | Plugin skeleton: manifest, skill instructions, references, privacy and terms. | 35e1019 |
| 18 Dec, 19:55–21:35 | Template, renderer with exact-size PDF and layout checks, then evidence, figure, health, draft, style and settings scripts. | 5904b04, ff8db6b, 9b0ccdd |
| 18 Dec, 21:58 | First blind runs on ten conference papers (the count is from the commit message and the private evaluation record; not reproducible from this repository); evidence, layout and figure gaps closed. | 7b461d2 |
| 18 Dec, 22:05–22:50 | Styles, palettes, looks gallery, in-page diagrams. | 85bc790, 93d2336, 0ccdd1f |
| 18 Dec, 22:36–22:59 | SECURITY.md written; script modes set to 0755; offline test suite and CI added. | b5d91a2, 3b80e0c |
| 18 Dec, 23:07 | Version 1.0.0: CI records 45 tests passed. | 7ee2a6c, SECURITY.md |
| 18 Dec, 23:55 | 1.0.1 hardening: single rendering path, sandbox recorded, request blocking, script-hash policy, active-content refusal, temp-dir outputs, exact evidence matching. 40 files changed. | 9d78247 |
| 19 Dec, 00:14 | Sandbox made mandatory; failed renders never replace a passing version; CI gets an AppArmor profile. 84 tests. | 5f9fe37 |
| 19 Dec, 00:18–05:17 | Thirteen commits, eleven of them README, SECURITY and listing wording; 1.0.2 (86 tests). | 92feb30 … b809c1d |
| 20–21 Dec | No commits. | |
| 22 Dec, 05:27–06:38 | Example labels made neutral as 1.0.3, then restored about 45 minutes later. | d81696a, a6771e1, f38344d |
| 22 Dec, 08:16 | A browser already on the machine is driven through Playwright; sandbox state is read back from the running browser; the Remote probe is recorded. 88 tests. This is `main`. | 168afaa |
| 22 Dec | Author's observations: plugin lists differ by surface; local install absent from Remote; upload as personal skill works in "No project". | Screenshots, handoff facts |
| 22 Dec, 08:42–22:52 | Candidate branch. Round 3 (27 builds) exposes untagged numbers waved through and 53% figure-crop agreement; strict rule and extraction fixes follow. Round 4 (18 unseen papers) removes a new layout from the automatic candidates. | 3876788 … 446cef7 |
| 23 Dec, 00:05–05:54 | Round 5 (18 papers, 16 never seen). Lettering measured inside crops; whitespace and cramped-text checks; panel order kept by default. 105 tests on the branch head. | 53a09c2 … 88aa110 |
| 23 Dec, later, and 24 Dec | After this study's first draft: audit, table extraction, anonymity and placeholders checks, an offline benchmark on synthetic posters, an independent review and its fixes. 128 tests at `48ec5a0`. | db4750f … e7b418f |

Two things stand out. The first tested release came under five hours after the first commit; the security hardening that followed
within the hour changed 40 files. And of the 60 commits up to 23 December, 21 touch the README and 16 touch the security,
privacy or terms pages: a large share of the effort went into stating accurately what the plugin does and does
not do.

## 4. Findings by stage

Entry numbers (F-xx) refer to the [Developer Friction Log](developer-friction-log.md).

### Developer onboarding

The skills model has a low floor: a folder, a `SKILL.md` with a description, optional scripts (D5). The first
commit already held a loadable plugin. The first wall is authentication: validation works offline, agent runs
do not (F-01). D9 documents cached credentials for headless runs. The project's CLI help mentions slash expansion in print mode. We did not verify which skill is loaded.

### Documentation discovery

The documentation is broad: the index lists separate pages for plugins, building plugins, skills, the
Marketplace, customisation discovery and Remote agents. The facts a skill author needs are present but
distributed (F-04). The author observed the local and Remote boundary on 22 December. D5 and D7 document the behaviour. D3 links to partner intake (F-03).

### Plugin architecture

Skills-only was the right shape for this product: nothing to host, no credentials, no background process, and
a security page that can describe the whole runtime in one table. The cost is that the platform knows nothing
about what the scripts need (F-06). The manifest properties in the schema cover identity and listing. The
Remote environment's contents are not documented on the page opened and were found by one probe (F-07); the
documented setup hooks belong to repositories and projects, not to an uploaded skill (F-08).

### Skills development

A skill is prose plus scripts, and the prose is executable in the sense that matters: change a sentence and
agents behave differently. Two concrete cases are recorded in F-09. The practical lesson from this project is
to move behaviour out of prose and into scripts wherever a script can enforce it. The strict rule that an
untagged number is always untraced (de4abd0) replaced an instruction that agents had been satisfying loosely:
in round 3 a strict re-check passed only 22 of 27 posters, with 31 untagged numbers on 5 posters waved
through.

The limits on the Skills page (D5, lines 430–433) were comfortably met at `88aa110`: body 10,236
bytes against 24,000; 241 lines against a recommended 500 (18,815 bytes and 335 lines at `e7b418f`); description about 790 characters against 1,024. The validator did not report headroom
(F-10).

### Local testing

Most local friction was not about the platform but about driving a browser safely: a wrapper that silently
disabled the sandbox (F-12), an operating-system policy that blocked it on CI (F-13), fonts that changed
layout between machines (F-14) and a truncated JSON report that only a program would notice (F-15). They are
included because any skill that renders documents will meet them, and because the first has a platform angle:
the Remote image ships a Chrome, and a skill author has no documented statement of how it is configured.

### Packaging and manifest

The project recorded a clean validator run. F-17 conflates JSON schema validity, loader tolerance and submission readiness. The source audit above separates those checks. A folder-only installation test addresses an additional risk, dependencies that exist only in the development checkout (F-16).

### Validation tooling

`agy plugin validate` is the best-documented and most dependable part of the path. Its help text is precise
about scope ("Checks a plugin the way the plugin loader reads it"), it accepts a directory, an archive, a
repository URL or a catalog file, it has machine-readable output and a strict mode, and it fetches remote
targets read-only. Its boundary is equally clear: it does not run the skill (F-18). The CLI advanced from
1.5.31 to 1.6.1 to 1.6.3 within the study period (F-19; 1.5.31 and 1.6.1 are from the project's validation record in
`SECURITY.md` and the session notes, 1.6.3 was seen directly); the recorded results were identical.

### Debugging

Two debugging problems dominated. PDF text extraction loses the structure that evidence checking and figure
cropping depend on (F-20). And the project's own checks passed posters that the building agents considered
weak (F-21): in round 5, 18 of 18 were `PRINT_READY` while about 14 of 18 agents reported layout problems.
There is also a visibility gap: the developer cannot see what happened in a session on a surface he cannot
reach (F-22).

### Privacy requirements

No privacy or terms requirement for plugins was found on the pages opened, and the Science page does not
discuss data handling (F-23). The project wrote its own statements. The hardest sentence to get right was not
about the plugin: it was that local rendering does not make the session private, because whatever the agent
reads is processed by the platform and its model provider.

### Distribution

Four routes were identified from the documentation: Marketplace listing, local or repository install,
uploaded personal skill, and a skill in an attached repository's `.agents/skills`. Only the second and third
were exercised. The local install lagged the repository by two patch versions without a signal (F-24). Plugin
lists differed by surface on the one day they were compared (F-25).

### Marketplace submission and review

The repository does not record what was submitted (F-28). Listing text was revised several times without a
guide to check it against (F-27). On review itself there is no first-hand evidence (F-29).

### Version updates and feedback loop

The update expectation depends on the installation route (F-30). The pages checked did not establish an individual submission feedback process for an
independent developer (F-31), and the project's own quality loop has no human
rater yet (F-32).

## 5. What worked well

| What | Why it mattered here | Evidence | Class |
|---|---|---|---|
| Offline validator | Ran in CI-like containers without an account; clear scope; JSON output; no findings on three CLI versions. | Validator output; SECURITY.md | Experienced |
| Skills-only model | Whole runtime is one skill with scripts that run and exit. Made "no server, no account, no telemetry" true by construction and easy to verify. | Validator component counts; SECURITY.md "At a glance" | Experienced |
| Open skill format | The same folder worked as a plugin skill and, unmodified, as an uploaded personal skill in a conversation with no project. Seen once; inside an existing project a different skill was offered instead. | Handoff facts (upload worked in "No project") | Personal observation |
| Documented limits | D5 separates a 24,000-byte preloaded body cutoff, a per-read ceiling of 800 lines or 46,080 bytes, and recommended bounds. | D5 lines 430–433 | Official documentation |
| Upload route for Remote | A third party can get a skill into Remote sessions without a listing; the bundle fits the 2 MiB / 100 files shown in the upload dialog. | D7 line 550; the dialog as seen by the author | Official documentation; Personal observation (seen once) |
| Remote runs as a normal user | The Remote probe found uid 1001 (not root); the template rendered with `browserSandbox: true`. | SECURITY.md platform coverage | Personal observation |
| Guidance matches practice | The Skills page advises moving logic into `scripts/`, detail into `references/`, and having agents run `--help`; the project arrived at the same structure. | D5; SKILL.md | Official documentation; Experienced |
| Script permissions preserved | The build guide says helper executables keep 0755 in bundles; scripts are committed with that mode. | D3; b5d91a2 | Official documentation; Experienced |

## 6. Themes

1. **Package validity is not behavioural validity.** The platform verifies the first well. The second is left
   to the developer, whose CI lacked a signed-in client. (F-01, F-09, F-18, F-32)
2. **Surfaces are different products for a skill.** Availability, environment and update path differ between
   desktop, CLI and Remote, and the differences are documented in pieces or not at all. (F-04, F-07, F-25,
   F-30)
3. **Skills have a runtime, and the platform does not model it.** No declaration of required tools, no
   published Remote image contents, no setup hook for an uploaded skill. (F-06, F-07, F-08)
4. **The submission lifecycle is opaque from outside.** One form; no receipt recorded; no described review.
   (F-03, F-28, F-29, F-31)
5. **Trust statements are hand-made.** With no common data-handling format, each plugin writes its own
   privacy and security pages to an unknown bar. For science plugins, where inputs are often unpublished,
   this matters more. (F-23, F-27)
6. **Versions are invisible at the point of use.** Neither the user nor the developer can easily tell which
   version ran. (F-19, F-24, F-30)
7. **Skill selection is not explained to the user.** When a different skill is offered, nothing says why.
   (F-11, F-26)
8. **Scientific documents strain generic tooling.** PDF text layers lose tables, captions and superscripts;
   checks that pass do not imply a good poster. (F-20, F-21)

## 7. Evaluation results that inform the findings

These numbers describe the plugin, not the platform. They are included because they show what a third party
had to measure on its own. Class: Reproducible experiment, with the limits in section 9.

| Round | Builds | Candidate | PRINT_READY | Mean quality | Claims; unsettled | Figure-crop agreement | Posters with a figure under 150 ppi | Grids hand-set |
|---|---|---|---|---|---|---|---|---|
| 2 | 4 papers | v1.0.2 | not recorded | not recorded | not recorded | 12/21 | not recorded | not recorded |
| 3 | 27 (24 papers, 3 repositories) | 07524e0 | 27/27 | 96.8 | 962; 0 on re-extracted text, but strict re-check passed 22/27 | 51/97 (53%) | 7 | about 6/27 |
| 4 | 18 unseen papers | abd64d1 | 18/18 | 97.1 | 605; 0 (strict) | 55/64 (86%) | 0 | 3/18 |
| 5 | 18 papers, 16 never seen | f9dcb28 | 18/18 | 97.7 | 602; 0 (strict) | 59/65 (91%); 53/57 (93%) on never-seen | 1 | 2/18 |

Round 2 also measured figure area: 24.6% of the page as built against 8.4% with hand tuning removed. After
round 5, mean cramped-text area on the 18 posters fell from 1.52% to 0.54%.

## 8. Recommendations

Each recommendation names its evidence, its confidence and who benefits. They are proposals from one
developer's experience, not statements about what the platform lacks in general.

| # | Recommendation | Evidence | Confidence | Who benefits |
|---|---|---|---|---|
| R1 | **Publish a runtime contract per surface.** List what the Remote image contains (OS, user, runtimes, browser, fonts) and version it. Add an optional `requires` block to the manifest that the validator reads and the listing shows. | F-04, F-06, F-07, F-08, F-14 | High that the need was met by this project; Medium that the platform lacks it (one probe; limited public sample) | Skill authors; users on Remote; reviewers, who can check a claim instead of trusting it |
| R2 | **Give skills a behavioural test path.** A documented way to run a skill non-interactively against a fixture in CI (scoped test credential or session replay), and an optional self-test command the validator can run. | F-01, F-09, F-18, F-32 | High that the need was met by this project; Medium that the platform lacks it | Skill authors; users, through fewer wording regressions; the Marketplace, through evidence at submission |
| R3 | **Make the submission lifecycle visible.** State eligibility, stages and typical duration; return a receipt with an identifier and the digest of what was received; provide a status view. | F-03, F-28, F-29, F-31 | High that the pages opened lack this; no claim about the process itself | Independent developers; programme staff, through fewer status questions |
| R4 | **Add a structured data-handling declaration.** Manifest fields for network use, telemetry, credentials and writes outside the workspace, shown on the listing; presence checked by the validator. Start with the Science shelf, where inputs are often unpublished. | F-23, D11 | Medium | Researchers choosing a plugin; institutions with data rules; developers, who get a bar to meet |
| R5 | **Make versions visible and updates explicit.** Show installed version and source in every skill list and session; document how each install source updates; include a rule-set version in validator output. | F-19, F-24, F-30 | Medium | Users; developers triaging reports |
| R6 | **Extend the validator at the edges it already touches.** Report size against each documented limit; check that a suggested prompt's slash command resolves; offer a Marketplace profile; offer a local `pack` that produces the bundle with a file list. | F-10, F-16, F-17, F-26 | Medium (two inputs are low-confidence) | Skill authors |
| R7 | **Explain skill selection in the conversation.** Name the skill chosen and its source; offer a switch when another matches. | F-11 | Low (one observation) | Users; developers of overlapping skills |
| R8 | **Offer first-party document parsing to skills on every surface.** Text with layout, tables and figure boxes from PDF. | F-20 | Low on current state of the platform; High on the need | Science skill authors; users with PDF-only inputs |

## 9. Limitations and threats to validity

- **One developer, one plugin.** A skills-only, local-first, document-rendering plugin exercises a narrow part
  of the platform. A plugin with a hosted MCP server would meet different friction and would not meet some of
  this.
- **Six days.** The platform was observed between 18 and 23 December 2026 (corrections to this text were made on the 24th). The CLI changed version twice in
  that time; documentation and product may have changed since.
- **Screenshots and single observations.** The per-surface plugin counts, the menu path for uploads, the
  "make-poster" substitution and the Remote probe were each seen once by the author. They are labelled
  Personal observation throughout and should not be cited as platform behaviour.
- **Documentation scope.** Only the public pages listed in section 2 were checked. Statements about unavailable evidence apply to those pages. Runtime observations remain separate.
- **No real agent run on the candidate.** All behavioural evidence comes from a general coding agent, not the
  platform's agent. Model, tool permissions and skill loading may differ.
- **Same-kind judge, builder and fixer.** Layout judgements come from agents of the same kind that built the
  posters and wrote the fixes. No human has rated a poster.
- **Thresholds tuned on the measured posters.** Rounds 4 and 5 used unseen papers to limit this, but the
  checks were adjusted after each round.
- **Private data.** The papers cannot be redistributed, so the evaluation cannot be re-run by a third party
  from this repository. The public example and test fixture are the author's own work.
- **No review evidence.** The study says nothing about review criteria, timing or outcomes, because the
  project has no first-hand record of them.
- **Author's interest.** The developer wants the plugin listed. Friction may be over-reported; positive
  findings in section 5 were included deliberately to counter this.

## 10. What would be tested next

1. One signed-in, unprompted end-to-end build per surface (desktop app, CLI, Remote), from a paper PDF, with
   the transcript kept. This settles F-26 and tests F-07 beyond a template render.
2. Remote with PDF input: whether Poppler can be installed in the Remote environment by a project setup
   script, and how long a cold start then takes.
3. Update behaviour: install from a local path and from a repository URL, bump the version, and record
   whether and when each install changes.
4. Skill selection: reproduce the "make-poster" substitution in a project and identify its source.
5. Headless mode with a skill: whether `agy -p "/academic-poster …"` runs the skill, as the flag text
   suggests, and whether it can serve as a CI smoke test for a signed-in maintainer.
6. A human rating round: a small panel of researchers rating round-5 posters built from material that may be
   shared, to calibrate the layout advice.
7. A dated submission record, and, when there is one, a factual account of the review path to replace F-29.
