# Developer Friction Log: Academic Poster on Google Antigravity

Date of this log: 2026-12-23. Plugin state: development and submission stage. Whether and which version was
submitted to the Antigravity Marketplace, and any review outcome, is unknown, to be confirmed by the author.
The plugin is not described here as published, approved or listed.

Academic Poster is an independent project. It is not a Google or Antigravity product, and nothing in this log
was reviewed or endorsed by Google.

## How to read this log

Each entry records one friction point met while building, testing and preparing one skills-only plugin over
six calendar days (2026-12-18 to 2026-12-23; 60 commits by then, 76 with the work of 24 December, when counts and
evidence wording in this log were corrected after an [independent review](../audit/independent-review.md)).
Official pages were read through a summarising tool: a statement classed "Official documentation" rests on that
summary and has not been checked against the raw page. Every entry carries one evidence class:

| Class | Meaning in this log |
|---|---|
| Experienced | It happened in this project: a commit, a failing run, a command output. |
| Official documentation | A statement on a public Antigravity page opened on 2026-12-23. |
| Reproducible experiment | A measurement with numbers on disk that can be run again. |
| Personal observation | Seen once by the author (often from a screenshot), not re-tested. |
| Unverified speculation | A guess. Marked so it is not mistaken for a finding. |

Where an entry combines classes (for example an experienced problem and a speculated root cause), the class
field names the weakest part separately.

Two cautions apply to every "Official documentation" citation below. First, the pages were read through a
fetching tool that returns a rendered summary with quotations, not the raw page; quotations should be
re-checked against the live page before this log is published. Second, a topic reported as "not covered" means
not covered on the pages listed in the sources section, not absent from the documentation as a whole.

Commit hashes refer to this repository. "Internal evaluation" refers to blind-build rounds whose raw data sit
in a private repository because the papers used cannot be redistributed; only summaries are cited.

## Sources

Official pages opened on 2026-12-23:

- D1 https://antigravity.google/ (home)
- D2 https://antigravity.google/docs (documentation index)
- D3 https://antigravity.google/docs/build-plugins/
- D4 https://antigravity.google/docs/plugins/
- D5 https://antigravity.google/docs/skills/
- D6 https://antigravity.google/docs/marketplace/
- D7 https://antigravity.google/docs/remote-agents/
- D8 https://antigravity.google/docs/customization-discovery/
- D9 https://antigravity.google/docs/cli/headless/
- D10 https://antigravity.google/schemas/v1/plugin.json
- D11 https://antigravity.google/use-cases/science/

Command output: `agy --version` (1.6.3), `agy --help`, `agy plugin --help`, `agy plugin validate --help` and
`agy plugin validate --strict --json plugins/academic-poster`, all run on 2026-12-23 in an unsigned-in
container. The partner intake form linked from D3 was not opened.

---

## 1. Developer onboarding

### F-01 The offline tools work without an account; everything behavioural needs one

- **Observed problem:** In a clean container the CLI validates a plugin offline, but any command that would
  run the agent answers "Please sign in". A contributor, a CI job or a coding agent without the author's
  account can check the package and cannot check the behaviour.
- **Evidence:** `agy usage` and `agy models` answer "Please sign in" (handoff facts); D9: headless mode "uses
  your cached credentials. Authenticate once with an interactive `agy` session first."
- **Evidence class:** Experienced; Official documentation.
- **User impact:** None directly. Indirectly, users receive a skill whose behaviour under the real agent was
  tested less than its scripts were.
- **Developer impact:** No real Antigravity agent run exists for the candidate build. All behavioural evidence
  so far comes from a general coding agent standing in for the platform's agent.
- **Workaround:** Blind builds with a stand-in agent, plus a script-level regression suite.
- **Root cause if known:** Agent runs need an authenticated session; no test credential or offline replay mode
  was found on the pages opened.
- **Proposed improvement:** A documented way to run a skill non-interactively in CI (a scoped test credential,
  or a recorded-session replay) so that third parties can add a behavioural test to their pipeline.
- **Confidence:** High that the gap exists here; Medium that no such mechanism exists elsewhere.

### F-02 The CLI's own help does not list `validate` at the top level

- **Observed problem:** `agy --help` describes the subcommand as "plugin  Manage plugins (install, uninstall,
  list, enable, disable)". `validate` and `import` appear only in `agy plugin --help`.
- **Evidence:** Output of both commands, agy 1.6.3, 2026-12-23.
- **Evidence class:** Experienced.
- **User impact:** None.
- **Developer impact:** Small. A developer who starts from the CLI rather than D3 can miss the most useful
  pre-submission tool.
- **Workaround:** Read D3, or run `agy plugin --help`.
- **Root cause if known:** Not known.
- **Proposed improvement:** Add `validate` to the top-level summary line.
- **Confidence:** High.

## 2. Documentation discovery

### F-03 The submission path is one sentence and one form link

- **Observed problem:** The build guide says a plugin that passes validation and has a complete manifest,
  README and logo is submitted "through the Antigravity Marketplace partner intake form". No page opened
  describes what happens next: who reviews, against what, how long it takes, how the developer hears back.
- **Evidence:** D3 (publishing section); D6 covers the user side only.
- **Evidence class:** Official documentation.
- **User impact:** None directly.
- **Developer impact:** An independent developer cannot plan a release, cannot tell a tester when the plugin
  will be installable in Remote sessions, and cannot tell whether silence means "queued" or "declined".
- **Workaround:** None found. The project prepared for the strictest reading it could imagine (see F-18).
- **Root cause if known:** Not known. The form is named a "partner" intake form; whether independent
  developers are in scope is not stated on the pages opened.
- **Proposed improvement:** A short "what happens after you submit" page: stages, typical duration, contact
  route, and whether individuals are eligible.
- **Confidence:** High for what the pages say; no claim is made about the process itself.

### F-04 Limits and surface rules live on different pages from the build guide

- **Observed problem:** The facts a skill author most needs before designing for Remote are spread over three
  pages: the personal-skill upload limit ("2 MiB and 100 files") is on the Remote Agents and Skills pages; the
  statement that local-only plugins "aren't carried over to remote sessions" is on the Plugins page; the
  build guide's Remote note concerns interactive browser logins. In this project the author found the
  local/Remote split by trying it.
- **Evidence:** D3, D4, D5, D7; author's observation of 2026-12-22 that a locally installed plugin was absent
  from Remote sessions (handoff facts).
- **Evidence class:** Official documentation; Personal observation.
- **User impact:** A user who installs from a local folder and then opens a Remote session does not find the
  skill.
- **Developer impact:** Design decisions (bundle size, dependency assumptions) were made before the Remote
  constraints were known.
- **Workaround:** Upload the skill folder as a personal skill; the bundle (22 files, about 425 KB at `e7b418f`) fits the
  limit shown in the upload dialog (2 MiB, 100 files; seen by the author).
- **Root cause if known:** Documentation structure.
- **Proposed improvement:** One "surface matrix" on the build guide: for each surface, where plugins come
  from, what limits apply, and what is preinstalled.
- **Confidence:** High.

### F-05 The path named in the documentation and the path seen in the product differ

- **Observed problem:** The Skills page places personal-skill upload under "Customizations > Skills". The
  author reached it through Plugins → Remote → Installed → "Skills & Rules" → "+".
- **Evidence:** D5; author's screenshots (handoff facts).
- **Evidence class:** Official documentation; Personal observation.
- **User impact:** Minor delay finding the upload control.
- **Developer impact:** Install instructions written for users may go stale or be wrong for one surface.
- **Workaround:** Describe the control by what it does, not by its menu path.
- **Root cause if known:** Not known; the two may be different routes to the same place.
- **Proposed improvement:** Name every route, per surface.
- **Confidence:** Low. One observation, read from screenshots.

## 3. Plugin architecture

### F-06 A skills-only plugin has no place to declare what its scripts need

- **Observed problem:** The plugin's scripts need Node.js, Playwright with a Chromium-family browser, and
  Poppler. The manifest fields seen in the schema describe identity and listing, not runtime needs. The build
  guide says skill metadata "can note" prerequisites; that is prose for the agent, not something the platform
  checks or provisions.
- **Evidence:** D10 (property list); D3; `plugins/academic-poster/plugin.json`; README prerequisites table.
- **Evidence class:** Official documentation; Experienced.
- **User impact:** On a machine or a Remote environment without the tools, the skill loads, starts work and
  then reports `NOT_VERIFIED` or asks to install packages mid-task.
- **Developer impact:** Every script must detect and report a missing tool itself, and the skill text must
  tell the agent what to do about it.
- **Workaround:** Fail closed with a named reason; fall back from Playwright's own browser to one already on
  the machine (168afaa).
- **Root cause if known:** Skills are instructions plus files; the platform does not model their runtime.
- **Proposed improvement:** An optional `requires` block (commands, minimum versions) that the validator
  reads, that the listing shows, and that a Remote environment can check before the first turn.
- **Confidence:** High that the gap affects this plugin; Medium on the best fix.

### F-07 The Remote environment's contents are discovered by probing

- **Observed problem:** The Remote Agents page does not list the operating system, user or preinstalled
  tools. One probe run by the author found: user `antigravity` (uid 1001), Linux x86_64, Node v22.23.5, no
  Playwright, a Chrome at `/usr/bin/google-chrome`, no Poppler.
- **Evidence:** D7; the author's probe of 2026-12-22 (handoff facts; SECURITY.md, platform coverage row).
- **Evidence class:** Official documentation (the absence); Personal observation (the probe).
- **User impact:** PDF input, the plugin's most common starting point, cannot be read in Remote until Poppler
  is installed. Rendering needed `npm install playwright-core` first.
- **Developer impact:** The project cannot state Remote support with confidence. A full unprompted build in
  Remote has not been run.
- **Workaround:** Install `playwright-core` in the workspace and pass `--chrome /usr/bin/google-chrome`. With
  that, a template poster rendered with `browserSandbox: true`. No workaround for Poppler has been tested.
- **Root cause if known:** Not known.
- **Proposed improvement:** Publish the base image's tool list and version it, so a skill can state "works on
  Remote image N".
- **Confidence:** Medium. One probe; the image may change.

### F-08 Setup hooks exist for repositories and projects, not for an uploaded skill

- **Observed problem:** The Remote Agents page describes dependency setup through a repository's
  `.agents/environment.json` or a project script. An uploaded personal skill is neither, so it has no
  documented way to bring its own setup.
- **Evidence:** D7.
- **Evidence class:** Official documentation; the consequence for this plugin is Unverified speculation, since
  no setup route was tried.
- **User impact:** The user, not the skill, must arrange the tools in each project.
- **Developer impact:** Install instructions for Remote need a second, per-project step that the developer
  cannot automate.
- **Workaround:** Not tested. Candidate: document an `environment.json` snippet for users to add.
- **Root cause if known:** Not known.
- **Proposed improvement:** Let a skill or plugin contribute a reviewed setup step, shown to the user for
  approval.
- **Confidence:** Low to Medium.

## 4. Skills development

### F-09 Behaviour depends on wording, and wording bugs surface only in agent runs

- **Observed problem:** Agents spent repair rounds on an unchanged poster because `render.mjs` re-serialises
  the HTML and their prepared search-and-replace no longer matched. Agents also could not preview a dry run.
  Both were invisible to the script tests and to the validator.
- **Evidence:** SKILL.md step 6 (the paragraph beginning "Each render saves `poster.html` again"); 211f4ae
  (`--dry-run --preview`); internal evaluation round 5 notes.
- **Evidence class:** Experienced.
- **User impact:** Slower builds; a three-round repair budget used up without progress.
- **Developer impact:** Each fix is a paragraph of instruction whose effect can only be measured by another
  round of agent builds.
- **Workaround:** Blind builds in which the agent writes down every problem it meets; then change the script
  so the instruction is no longer needed where possible.
- **Root cause if known:** A skill is prose interpreted by a model; there is no type check for prose.
- **Proposed improvement:** A skill test harness: given a fixture workspace and a prompt, run the skill and
  assert on files produced and commands run. See F-01.
- **Confidence:** High.

### F-10 Size and budget limits appear on the Skills page (read through a summarising tool), but the validator reported nothing about headroom

- **Observed problem:** The Skills page, as summarised by the fetching tool (numbers not re-checked against the raw
  page), gives a preloaded body limit of 24,000 bytes, a per-read ceiling of
  800 lines or 45 KiB, an aggregate budget of 20,000 tokens shared with other customisations, and a
  1,024-character description bound. SKILL.md here was 10,236 bytes and 241 lines at `88aa110` (18,815 bytes and 335 lines at `e7b418f`) with a description of about
  790 characters, so it fits. The validator's JSON report lists component counts and findings only; it does
  not say how close a skill is to a limit or how it would fare against the shared budget.
- **Evidence:** D5; `wc` on SKILL.md; validator output (`"findings": []`).
- **Evidence class:** Official documentation (through a summarising tool); Experienced (the file sizes and the
  validator output).
- **User impact:** If the shared budget is exceeded by a user's other customisations, the page says the
  largest items are evicted first and keep only a name. A long scientific skill is a likely candidate.
- **Developer impact:** No signal until a user reports that the skill "stopped working".
- **Workaround:** Keep the body short and move detail into `references/` (five reference files here).
- **Root cause if known:** Not known.
- **Proposed improvement:** Report sizes against each limit in `validate --json`.
- **Confidence:** Medium. Eviction was not observed in this project.

### F-11 Name collisions: a different, older skill was offered inside a project

- **Observed problem:** After upload, the skill appeared as a Global skill and worked in a "No project"
  conversation. Inside an existing project, a different, older skill named "make-poster" was offered instead.
  Its source was not found.
- **Evidence:** Author's observation, 2026-12-22 (handoff facts). D8 gives a precedence order for skills of
  the same name and does not cover uploaded personal skills or Remote sessions.
- **Evidence class:** Personal observation; Official documentation (the gap).
- **User impact:** The user asks for a poster and gets a different tool, with different guarantees, without
  being told.
- **Developer impact:** Cannot be reproduced or debugged from outside; the developer cannot see which skills a
  user's session holds.
- **Workaround:** Invoke the skill by name.
- **Root cause if known:** Not known. The two skills have different names, so this is selection between
  overlapping descriptions rather than a same-name conflict; that reading is Unverified speculation.
- **Proposed improvement:** Show, in the conversation, which skill was chosen and from which source, with a
  one-click switch.
- **Confidence:** Low. Seen once.

## 5. Local testing

### F-12 Chromium's sandbox "succeeded" while switched off

- **Observed problem:** In a root container the system `google-chrome` is a wrapper that adds `--no-sandbox`.
  A launch that asked for the sandbox returned success and ran unsandboxed.
- **Evidence:** 168afaa ("A launch counts as sandboxed only after the running browser reports a command line
  that does not turn the sandbox off"); SECURITY.md, "The sandbox is checked, not assumed".
- **Evidence class:** Experienced.
- **User impact:** Without the fix, a user in such an environment would have been told the browser was
  sandboxed when it was not.
- **Developer impact:** A security claim in the documentation was briefly untrue in one environment.
- **Workaround:** Read the browser's command line back over its debugging protocol; treat a wrapper as
  unsandboxed; render nothing. A test uses a stand-in browser to keep this fixed.
- **Root cause if known:** Container images wrap the browser for convenience.
- **Proposed improvement:** Platform guidance for skills that drive a browser: what the Remote image's Chrome
  is, whether its sandbox is on, and how to verify it.
- **Confidence:** High.

### F-13 CI needed an AppArmor profile before the sandbox would start

- **Observed problem:** On Ubuntu 24.04 runners, the restriction on unprivileged user namespaces stops an
  unpackaged Chromium from starting its sandbox.
- **Evidence:** `.github/workflows/ci.yml` (step "AppArmor profile for Playwright's Chromium only"); 5f9fe37.
- **Evidence class:** Experienced.
- **User impact:** Users on the same systems meet the same refusal; the plugin then renders nothing and says
  why.
- **Developer impact:** Several iterations to get CI green without lowering a system-wide setting.
- **Workaround:** Grant user namespaces to the one browser binary; or use a packaged browser through
  `--chrome`.
- **Root cause if known:** Operating-system policy, not the platform.
- **Proposed improvement:** None for the platform beyond F-12's guidance. Listed because any browser-driving
  skill will meet it.
- **Confidence:** High.

### F-14 Fonts differ between machines, and layout tests with them

- **Observed problem:** A layout test picked a different look on CI than locally (a 3.04% hole) and failed.
- **Evidence:** Handoff facts; `evals/run.mjs` comment "there are always enough full ones to choose from,
  whatever the fonts"; CI installs `fonts-dejavu fonts-stix`.
- **Evidence class:** Experienced.
- **User impact:** The same poster can lay out differently on two machines.
- **Developer impact:** Tests must assert properties that survive a font change.
- **Workaround:** Pin test fonts in CI; make assertions tolerant.
- **Root cause if known:** The plugin ships no fonts (by choice: no bundled third-party assets).
- **Proposed improvement:** Publish the font set of the Remote image.
- **Confidence:** High for the event; Medium on how often users meet it.

### F-15 Long JSON reports were cut off when piped

- **Observed problem:** `--json` reports over 64 KB were truncated when piped, because the process exited
  before standard output drained. An agent parsing the output found it.
- **Evidence:** fb50ad6.
- **Evidence class:** Experienced.
- **User impact:** An agent reading a truncated report can fail or act on partial data.
- **Developer impact:** A class of bug that only appears when the consumer is a program.
- **Workaround:** Write the report in full before exit.
- **Root cause if known:** Script bug, not the platform.
- **Proposed improvement:** A note in skill-authoring guidance: scripts are read by an agent through a pipe;
  test them that way.
- **Confidence:** High.

## 6. Packaging

### F-16 The bundle format and build step are not described

- **Observed problem:** The build guide refers to a "Marketplace bundle" (files excluded from it, permissions
  kept in it) without saying what the bundle is, how it is built or how a developer can produce one locally to
  inspect it.
- **Evidence:** D3. Related project commits: b5d91a2 (script modes set to 0755), bf8b332 (bundle size
  statement corrected).
- **Evidence class:** Official documentation.
- **User impact:** None known.
- **Developer impact:** The developer validates a directory and cannot confirm that the listed artefact equals
  it. This project keeps examples, tests and pictures outside the plugin folder so that the installable part
  is unambiguous.
- **Workaround:** A clean-install test that copies only the plugin folder to an empty location and builds a
  poster there.
- **Root cause if known:** Not known.
- **Proposed improvement:** `agy plugin pack` (or a documented equivalent) that produces the same bundle the
  Marketplace would, with a file list and digest.
- **Confidence:** Medium. A build command may exist on a page not opened.

## 7. Manifest requirements

### F-17 Three small inconsistencies between schema, guide and loader

- **Observed problem:** (a) The schema description says unrecognised keys are ignored and reported by the
  validator, while the schema sets `additionalProperties: false`, so an editor flags what the loader accepts.
  (b) The schema accepts any string as `version`; the guide asks for Semantic Versioning and says to increment
  it "so installed clients detect updates". (c) The guide's directory section calls `README.md` optional; its
  submission section requires it.
- **Evidence:** D10, D3. The manifest here uses only documented fields and returns no findings.
- **Evidence class:** Official documentation. All three were read through the fetching tool's summary and
  need re-checking against the raw pages.
- **User impact:** None.
- **Developer impact:** Minor uncertainty about which source is authoritative.
- **Workaround:** Follow the strictest reading: SemVer, README present, documented keys only.
- **Root cause if known:** Not known.
- **Proposed improvement:** State on the schema page which rules are loader rules and which are Marketplace
  rules; have the validator offer a `--marketplace` profile that applies the second set.
- **Confidence:** Low to Medium until re-checked.

## 8. Validation tooling

### F-18 The validator checks the package, not the skill

- **Observed problem:** `agy plugin validate --strict --json` returns `"findings": []` for this plugin. By its
  own help text it checks "a plugin's manifest and files" "the way the plugin loader reads it". It does not
  run a script, check that a declared tool exists, or exercise the skill. A plugin that cannot render anything
  on a given surface passes identically.
- **Evidence:** Validator output and help text, agy 1.6.3, 2026-12-23; SECURITY.md ("CLI validation checks the
  plugin package ... Neither establishes Marketplace approval or end-to-end performance").
- **Evidence class:** Experienced.
- **User impact:** A clean validator result says nothing about whether the skill works where the user is.
- **Developer impact:** The developer builds the missing layer: offline tests on the candidate branch (105 at `88aa110`, 128
  at `48ec5a0`) and four recorded rounds of agent builds (rounds 2 to 5).
- **Workaround:** As above.
- **Root cause if known:** Scope of the tool. This is a boundary, not a defect: the tool is fast, offline and
  does what its help says.
- **Proposed improvement:** An optional `checks` entry in the manifest naming a self-test command; `validate
  --run-checks` runs it locally and, on request, in a Remote image.
- **Confidence:** High.

### F-19 The CLI moved through three versions in five days

- **Observed problem:** SECURITY.md records clean validation with agy 1.5.31 and 1.6.1; the container on
  2026-12-23 has 1.6.3. Each result is tied to a tool version the developer did not choose.
- **Evidence:** SECURITY.md validation table; `agy --version` → 1.6.3; handoff facts (1.5.31).
- **Evidence class:** Experienced for 1.6.3 (seen directly); 1.5.31 and 1.6.1 are the project's own records, not
  re-run.
- **User impact:** None observed.
- **Developer impact:** "Passes validation" must be restated per CLI version. No behavioural difference was
  seen: findings were empty each time.
- **Workaround:** Record the CLI version beside every validation result; re-run per release candidate.
- **Root cause if known:** Fast release cadence.
- **Proposed improvement:** Print the validator's rule-set version in the JSON report so results can be
  compared across CLI versions.
- **Confidence:** High for the versions; no claim that rules changed between them.

## 9. Debugging

### F-20 PDF text extraction quirks drive most evidence and figure bugs

- **Observed problem:** `pdftotext` output loses structure the checks depend on: table columns are
  single-spaced so cells cannot be told apart; captions merge with running text; "Å" arrives as A plus a
  combining ring; superscripts are flattened (16384² becomes 163842); figure lettering is readable only for
  vector figures.
- **Evidence:** 7b461d2, de4abd0, fdd7ca9, 3a0c769, b70d628, f9dcb28, 88aa110; handoff facts.
- **Evidence class:** Experienced; Reproducible experiment for the aggregate effect (figure-extraction match
  51/97, then 55/64, then 59/65 across rounds 3 to 5).
- **User impact:** A number can be flagged as untraced when it is right, or a crop can include a caption or a
  paragraph. Tables were not extracted as tables when this entry was written; `tables.mjs` was added
  at `72d4c86`, marks most tables as unchecked (91 of 161 on 18 private test papers, from the private evaluation record), and refuses those as claim sources until compared with the page (`498e78c`).
- **Developer impact:** Eight of the first 19 branch commits (up to `88aa110`) change the figure or evidence scripts or the evidence rules.
- **Workaround:** Heuristics per quirk, each with a regression test; `?` marks on doubtful crops; manual
  `--crop`.
- **Root cause if known:** PDF is a layout format; the text layer carries no table or caption structure.
- **Proposed improvement:** For the platform: a first-party document-parsing tool available to skills on every
  surface (text with layout, tables, figure boxes) would remove a dependency and a class of bugs. Whether one
  exists was not established.
- **Confidence:** High for the problem; Low on what the platform already offers.

### F-21 Passing checks and good posters are different things

- **Observed problem:** In round 5, 18 of 18 posters were `PRINT_READY` with mean quality 97.7, while about 14
  of the 18 building agents still reported layout problems. In round 4, about 10 of 18 judged the automatic
  layout's first choice poor.
- **Evidence:** Internal evaluation rounds 4 and 5 (handoff facts); 2a62261, 211f4ae, 796504e, 88aa110.
- **Evidence class:** Reproducible experiment, with the limits that judge, builder and fixer are the same kind
  of agent and no human rating exists.
- **User impact:** A user can be told "print-ready" for a poster with a bare panel or cramped table.
- **Developer impact:** The score cannot be used as the release gate for layout.
- **Workaround:** New advice checks (cramped text, bare patches, blank strips beside figures); keep the verdict
  about what was verified, not about beauty.
- **Root cause if known:** Visual quality is not captured by geometric checks tuned on the same posters.
- **Proposed improvement:** For the project: a human rating round. For the platform: see recommendation on
  evaluation in the study.
- **Confidence:** Medium. Strong signal, weak judges.

### F-22 No view of what the agent did with the skill on a user's machine

- **Observed problem:** When a build goes wrong on a surface the developer cannot reach (Remote, another
  user's desktop), the developer has no trace: which skill version loaded, which scripts ran, with what exit
  codes.
- **Evidence:** Follows from F-07, F-11 and F-24; no project-side telemetry exists by design (PRIVACY.md).
- **Evidence class:** Personal observation.
- **User impact:** Bug reports must be assembled by hand, and may contain unpublished research.
- **Developer impact:** Problems on other surfaces are not reproducible.
- **Workaround:** Reports use relative paths and record browser, sandbox state and stages, so a user can share
  a report without machine paths.
- **Root cause if known:** A privacy-preserving plugin collects nothing; the platform's own session records
  are not exposed to plugin authors (not verified).
- **Proposed improvement:** A user-initiated "export skill run summary" (versions, commands, exit codes, no
  content) that a user can attach to an issue.
- **Confidence:** Medium.

## 10. Privacy requirements

### F-23 No stated privacy or terms requirement was found, so the project wrote its own

- **Observed problem:** The pages opened state no privacy-policy or terms requirement for a submitted plugin,
  and the Science use-case page does not discuss data handling. The project wrote PRIVACY.md, TERMS.md and a
  243-line SECURITY.md, and revised them across 16 commits, without knowing what a
  reviewer expects.
- **Evidence:** D3, D6, D11 (absence); 35e1019, b5d91a2, 5699c48, 651e065, 421cce7, b809c1d.
- **Evidence class:** Official documentation (the absence); Experienced (the work).
- **User impact:** Researchers with unpublished results get a clear statement from this plugin, but have no
  common format to compare plugins by.
- **Developer impact:** Effort spent guessing the bar. Also a wording trap: local rendering does not make a
  session private, and the README and PRIVACY.md had to say so explicitly.
- **Workaround:** State what the scripts do, what the agent and model provider see, and where files stay.
- **Root cause if known:** Not known.
- **Proposed improvement:** A short, structured data-handling declaration in the manifest (network use,
  telemetry, files written outside the workspace, credentials), shown on the listing and checked for
  presence by the validator.
- **Confidence:** High that no requirement appears on the pages opened; no claim about the review itself.

## 11. Distribution

### F-24 The installed version lagged the repository with no signal

- **Observed problem:** The author's local install showed plugin version 1.0.1 while the repository was at
  1.0.3. The update did not arrive by itself in that install.
- **Evidence:** Handoff facts. D6: "Plugins installed in the Antigravity App are automatically updated". D3:
  increment the version "so installed clients detect updates"; the page does not say how an install from a
  local path or a repository URL detects one.
- **Evidence class:** Experienced; Official documentation.
- **User impact:** A user can run a version with known, fixed problems and not know.
- **Developer impact:** Cannot tell which version a bug report refers to unless the report says so.
- **Workaround:** Reinstall from the repository; quote the manifest version in reports.
- **Root cause if known:** Not known. The install method of that copy is not recorded; the documented
  auto-update is stated for App installs and may not cover local-path installs.
- **Proposed improvement:** Say in D3 how each install source updates; show "installed x, source has y" in the
  plugin list.
- **Confidence:** Medium.

### F-25 Plugin lists differ by surface

- **Observed problem:** On 2026-12-22 the desktop app showed 15 plugins, the web "local" view 12 and the web
  "Remote" view 10.
- **Evidence:** Author's screenshots (handoff facts). No explanation was found on the pages opened.
- **Evidence class:** Personal observation.
- **User impact:** A user may look for a plugin on a surface where it is not offered.
- **Developer impact:** "Available on Antigravity" is not one statement but one per surface.
- **Workaround:** State support per surface in the README.
- **Root cause if known:** Not known. Different capability requirements per surface would explain it; that is
  Unverified speculation.
- **Proposed improvement:** Show on each listing which surfaces it supports, and let the manifest declare it.
- **Confidence:** Low. Counts read from screenshots on one day.

### F-26 Whether the suggested prompts' slash name matches the installed skill name

- **Observed problem:** The manifest's suggested prompts begin with `/academic-poster`. The customisation
  page says plugin skills are named `<plugin>:<skill>`. Whether `/academic-poster` resolves when the skill is
  installed as part of the plugin, as opposed to uploaded as a personal skill, has not been tested with a
  signed-in client.
- **Evidence:** `plugin.json` (`suggestedPrompts`); D8.
- **Evidence class:** Unverified speculation, raised by reading documentation against the manifest.
- **User impact:** If it does not resolve, the first thing a user clicks fails.
- **Developer impact:** A one-line fix if needed, but only a signed-in test can tell.
- **Workaround:** None needed until tested.
- **Root cause if known:** Not applicable.
- **Proposed improvement:** Have the validator check that a suggested prompt's leading slash command resolves
  to a skill in the plugin.
- **Confidence:** Low.

## 12. Marketplace submission

### F-27 Listing copy and naming were revised without guidance to check against

- **Observed problem:** Several commits adjust listing-facing text with no rule to test them against: the
  description was shortened "so the first words say what it does" (0b9cfc2); author details were removed from
  the README (1a5c252); the independence statement was rewritten (9dd874e); and example labels were made
  neutral, released as 1.0.3, then restored about 45 minutes later (a6771e1, f38344d).
- **Evidence:** The commits named.
- **Evidence class:** Experienced (the churn). That missing guidance caused it is Personal observation.
- **User impact:** None.
- **Developer impact:** A patch version was spent on a wording change that was then reverted.
- **Workaround:** Conservative wording; an explicit independence statement in README, SECURITY.md and
  TERMS.md.
- **Root cause if known:** Not recorded in the history.
- **Proposed improvement:** A listing style guide: description length shown on cards, naming of third-party
  products, required disclaimers.
- **Confidence:** Medium.

### F-28 What was submitted is not recorded in the repository

- **Observed problem:** Tags v1.0.0, v1.0.1 and v1.0.2 exist; main carries 1.0.3 untagged; v1.0.0 was moved
  once during release preparation. Nothing in the repository records which version, if any, went into the
  intake form, or when.
- **Evidence:** `git ls-remote --tags origin`; SECURITY.md, "Maintenance and reporting".
- **Evidence class:** Experienced.
- **User impact:** None.
- **Developer impact:** The version under review cannot be protected from change or compared with the
  candidate with certainty.
- **Workaround:** Treat every existing tag as frozen; develop on a branch.
- **Root cause if known:** The form gives no receipt that the project captured (not verified); the project
  kept no submission log.
- **Proposed improvement:** For the project: a `docs/` submission record (date, commit, form fields). For the
  platform: a submission receipt with an identifier and the commit or bundle digest received.
- **Confidence:** High.

## 13. Review process

### F-29 No first-hand evidence yet

- **Observed problem:** No first-hand evidence yet. Review criteria, timelines and outcomes are unknown to the
  project.
- **Evidence:** Handoff facts (marked unverified); D3 and D6 do not describe review.
- **Evidence class:** Not applicable.
- **User impact:** Unknown.
- **Developer impact:** Unknown, other than the planning cost in F-03.
- **Workaround:** Not applicable.
- **Root cause if known:** Not applicable.
- **Proposed improvement:** None proposed without evidence. To be filled in when the author has a dated
  record of a submission and any reply.
- **Confidence:** Not applicable.

## 14. Version updates

### F-30 A fix does not reach every surface the same way

- **Observed problem:** One fix now has up to four delivery routes with different mechanics: a Marketplace
  listing (not yet applicable), a local install (see F-24), an uploaded personal skill (a manual re-upload,
  by the user), and a skill carried in a repository's `.agents/skills` (a commit by the repository owner).
- **Evidence:** D4, D5, D7 for the routes; F-24 for the one case experienced.
- **Evidence class:** Official documentation (the routes); the update behaviour of the upload and repository
  routes is Unverified speculation, as neither was exercised across a version change.
- **User impact:** Different users hold different versions with no common way to tell.
- **Developer impact:** Support requires asking "which surface, installed how, which version".
- **Workaround:** The render report records how the browser ran; adding the skill version to every report
  would close part of the gap (not yet done; verify before relying on it).
- **Root cause if known:** Several distribution paths with independent lifecycles.
- **Proposed improvement:** A version line in the session's skill list on every surface.
- **Confidence:** Medium.

## 15. Developer feedback loop

### F-31 No structured channel from platform to independent developer was found

- **Observed problem:** The only route seen on the pages opened is the intake form. The project's single
  platform contact was informal and personal.
- **Evidence:** D3; handoff facts.
- **Evidence class:** Official documentation (the absence on pages opened); Personal observation.
- **User impact:** Problems a user meets on a surface (F-11, F-25) have no path back to the developer.
- **Developer impact:** Questions such as F-26 wait for a signed-in test instead of an answer.
- **Workaround:** Public issues on the project's repository for users; this log for the platform side.
- **Root cause if known:** Not known. A developer forum or issue tracker may exist on pages not opened.
- **Proposed improvement:** A developer status page per submission and a public channel for tooling
  questions.
- **Confidence:** Low to Medium.

### F-32 The project's own feedback loop has no human in it yet

- **Observed problem:** Every quality judgement so far comes from agents of the same kind as the builder. No
  researcher has rated a poster; no real user has run the skill under the platform's agent on the candidate
  build.
- **Evidence:** Handoff facts ("no human rating has been done"; real agent run not possible here).
- **Evidence class:** Experienced.
- **User impact:** Layout quality, the weakest area, is the least validated.
- **Developer impact:** Thresholds were tuned on the same posters they are reported on.
- **Workaround:** Hold-out papers in rounds 4 and 5 (18 unseen; 16 of 18 never seen).
- **Root cause if known:** One developer, six days.
- **Proposed improvement:** A small human rating study and one signed-in end-to-end run per surface before any
  readiness claim.
- **Confidence:** High.

---

## Index by strength of evidence

| Strength | Entries |
|---|---|
| Experienced, with a commit or command output | F-01, F-02, F-09, F-12, F-13, F-14, F-15, F-18, F-19, F-20, F-24, F-27, F-28, F-32 |
| Reproducible experiment | F-20 (aggregate), F-21 |
| Official documentation only | F-03, F-04, F-06, F-08, F-10, F-16, F-17, F-23, F-30 |
| Personal observation, seen once | F-05, F-07 (probe), F-11, F-22, F-25, F-31 |
| Unverified speculation | F-26; root causes in F-11, F-25; update behaviour in F-30 |
| No first-hand evidence | F-29 |
