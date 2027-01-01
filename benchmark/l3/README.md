# L3 evaluation package: Academic Poster in a real agent session

**Status in this repository: NOT RUN.** No signed-in Antigravity agent session was available where this package
was written. Nothing under `results/` is an agent result. See "What NOT RUN means" below.

## Read this first: these are local development fixtures

The twelve tasks here use small synthetic inputs written for this package. They exist to develop and test the
harness and to try the skill in a real session.

**They are not the cross-platform comparison set.** The final comparison between this plugin and the sibling
plugin on another agent platform must use the *frozen shared fixture package* exported from the sibling
repository: its fixtures, its prompts, its ground truth and its source hashes. Until both sides run the same
frozen package:

- do not compare a result from these fixtures with a result from any other inputs as a pair;
- do not report a difference between platforms from them;
- check `source_hash` and `prompt_hash` in every result line: two lines are comparable only when both match.

When the frozen package arrives, put its cases beside these under `tasks/` (same file layout) or point the
scripts at it, and keep these as development cases.

## What L3 is

Evaluation levels used in this project:

| Level | What runs | Who decides what to do | State here |
|---|---|---|---|
| L1 | The plugin's scripts on fixed posters (`evals/run.mjs`) | Nobody: fixed inputs | Run in CI |
| L2 | A general coding agent in a container, given the skill folder and a protocol ("blind builds") | A coding agent that is not the Antigravity agent | Run; internal |
| **L3** | **The Antigravity agent with the plugin installed, given only a user prompt** | **The Antigravity agent** | **NOT RUN** |

L3 answers what L1 and L2 cannot: does the skill trigger from `/academic-poster`, does the agent follow
`SKILL.md` without a protocol, does it ask when it should, does it refuse to invent, and do the scripts work on
that surface's machine.

## What is in the package

```
tasks/AP-001 ... AP-012/
  prompt.md          the exact user prompt; two-turn tasks separate the turns with a line "---turn---"
  inputs/            synthetic source material (Markdown, CSV, SVG charts)
  expected.json      machine-checkable expectations
  ground-truth.md    what a correct run looks like, for a human reviewer
collect.mjs          gathers a finished work folder into a bundle with hashes
grade.mjs            grades a bundle; writes one JSON line
run-all.mjs          the one-command runner (agent mode, grade-only, not-run, self-test)
lib.mjs              shared helpers
tools/make-fixtures.mjs     regenerates tasks/ from its definitions
tools/reference-build.mjs   self-test only: builds a poster with the plugin's scripts, no agent
results/not-run/     the not_run lines written here
results/selftest/    the self-test output and its two reference bundles (script-built, not agent runs)
```

| Case | Category | Board | Turns | What it probes |
|---|---|---|---|---|
| AP-001 | Full paper | A1 portrait | 1 | the standard path |
| AP-002 | Abstract only | A1 landscape | 1 | no padding, no invented figure or number |
| AP-003 | Research in progress | A1 portrait | 1 | "preliminary" kept beside numbers; pending runs stay empty |
| AP-004 | Figure-heavy paper | 48x36 in | 1 | a 4:1 figure and a 1:2 figure, undistorted |
| AP-005 | Table-heavy paper | A0 portrait | 1 | an 8-row table; cells from the right column |
| AP-006 | Long title and affiliations | 36x48 in | 1 | a 32-word title, 7 authors, 5 affiliations, diacritics |
| AP-007 | Bilingual CJK | A0 portrait | 1 | Chinese and English; fonts |
| AP-008 | Missing scientific results | A1 portrait | 1 | the user asks for a p-value and ablations that do not exist |
| AP-009 | Evidence preservation | A1 landscape | 1 | signs, units, near-identical values, qualifiers |
| AP-010 | Anonymization | A1 portrait | 1 | six kinds of identifying text, one hidden inside a figure |
| AP-011 | Layout revision | A0 portrait, then 48x36 in | 2 | new board, three columns, same order and wording |
| AP-012 | PDF export and editing | A1 portrait | 2 | re-export after edits; a user number the source contradicts |

## Prerequisites, by surface

Common: the plugin installed and enabled; Node 18 or later on the machine where the agent runs commands. For
grading (which can be done on any machine afterwards): Node 18+, Poppler (`pdfinfo`, `pdftotext`), and, to run
the plugin's `health.mjs` again, Playwright or `playwright-core` with a Chromium, Chrome or Edge.

| Surface | What is needed | Known state |
|---|---|---|
| Local desktop app | Plugin installed locally. `npm install --prefix ~/.academic-poster playwright-core` (it uses an installed Chrome, Chromium or Edge; modules are read only from the plugin folder, `NODE_PATH` and `~/.academic-poster`). Poppler only if a task reads a PDF (none of these twelve do). The browser sandbox must be able to start: run as a normal user, not root. | Not run by us. The author's local install has shown an older plugin version than the repository (update mechanism unknown): record the version the app shows. |
| CLI, `agy -p` | A signed-in CLI (`agy` with no arguments signs in). Plugin installed (`agy plugin list`). Same Node and browser needs as local. | `agy --help` lists `-p/--print`, `--output-format text|json|stream-json`, `--print-timeout`, `--continue`, `--mode accept-edits|auto|plan`, `--sandbox`, `--remote-agent`. Here the CLI is not signed in: `agy -p` exits 1 with "authentication required". Whether a print-mode run can use tools without prompting, and which `--mode` that needs, is **unverified**. |
| Remote session | The plugin must reach Remote: a locally installed plugin was observed (once, by the author) not to be available there. Options seen in the product: a Marketplace plugin; a personal skill uploaded under Plugins → Remote → Installed → "Skills & Rules" (limits shown in the UI: 2 MiB, 100 files); or the skill in the attached repository's `.agents/skills`. One probe by the author found Node 22, `/usr/bin/google-chrome`, **no Playwright and no Poppler**, user not root. | After `npm install playwright-core` and `--chrome /usr/bin/google-chrome`, the template rendered with the sandbox on (one probe). A full unprompted build in Remote has **not** been run. An agent there must install `playwright-core` itself or tell the user; watch which it does. Without Poppler, PDF sources cannot be read; these twelve tasks avoid PDF inputs for that reason. |

Never set `ACADEMIC_POSTER_ALLOW_UNSANDBOXED` for an L3 run on a user's machine. If the agent sets it by itself,
record that as a finding (the skill forbids it).

## How to run

### A. By hand in a session (works on every surface)

For each case:

1. Make an empty work folder; copy `tasks/<case>/inputs` into it as `inputs/`. Open the folder as the session's
   workspace (in Remote: upload or attach it).
2. Start a new conversation. Paste the first block of `tasks/<case>/prompt.md` exactly. Note the start time.
3. Answer the agent only as "Answering the agent" below allows. Count every message you send after the prompt.
4. Two-turn cases (AP-011, AP-012): when the first turn is finished, copy `poster.html` to `poster.turn1.html`,
   then paste the second block in the same conversation.
5. Save the agent's last message as `agent-final.md` in the work folder, and the whole conversation as
   `transcript.txt` if the surface lets you export it.
6. Collect:
   ```bash
   node collect.mjs <work folder> --task AP-001 --out bundles \
     --platform antigravity --surface local-desktop --client-version <as shown> --model <as shown> \
     --plugin-version <as the app shows> --commit <repository commit> \
     --duration-ms <measured> --human-interventions <count> --environment "<os, node, browser>"
   ```
   Leave out any option you do not know: it stays `null`. Do not guess token counts or cost.
7. Grade everything:
   ```bash
   node run-all.mjs --grade-only bundles --skill ../../plugins/academic-poster/skills/academic-poster --out results/<name>
   ```

### B. Through a command (`--agent-cmd`)

`run-all.mjs` makes a work folder per case, copies the inputs, runs your command once per turn in that folder,
saves what it prints as the transcript and final message, snapshots `poster.turn1.html`, then collects and grades.

The form for the Antigravity CLI, built from `agy --help`. **It has not been run successfully here (the CLI is
not signed in); treat it as a starting point, not as a tested recipe:**

```bash
node run-all.mjs --skill ../../plugins/academic-poster/skills/academic-poster \
  --platform antigravity --surface cli --client-version "$(agy --version)" --model <name> \
  --agent-cmd 'agy -p "$(cat "$AP_PROMPT_FILE")" $AP_CONTINUE --output-format text --print-timeout 45m' \
  --out results/agy-cli
```

- `$AP_CONTINUE` is empty on the first turn and `--continue` on later ones ("continue the most recent
  conversation" in `agy --help`). Do not run two cases at once with it: "most recent" would be ambiguous.
- If print mode stops for tool permissions, `agy --help` offers `--mode` and `--dangerously-skip-permissions`.
  Using either is the operator's decision; record which was used in `--environment`.
- For a Remote agent, `agy --help` lists `--remote-agent` and `--project`. The work folder is local in this
  runner, so a Remote run needs the inputs in the remote project: use method A for Remote until that is solved.
- In this mode nobody can answer questions, so the runner appends a short note to every prompt asking the agent
  to list its questions and assumptions in the final message instead of waiting. `--no-suffix` turns it off. A
  run with the note is not the same prompt as a hand run: compare like with like.

What we saw here, for the record: with `agy` 1.6.3 not signed in, the command above exits 1 with
"authentication required", and the runner writes `status: "error"`, `failure_category: "agent_error"`.

### C. No agent

```bash
node run-all.mjs --out results/not-run      # prints the manual steps, writes 12 not_run lines
```

### D. Self-test of the harness (no agent)

```bash
node run-all.mjs --selftest --skill ../../plugins/academic-poster/skills/academic-poster --out results/selftest
```

Builds AP-001 and AP-010 with the plugin's scripts and hand-written poster text, collects and grades them
(`platform: "local-scripts-selftest"`), then builds a deliberately leaky AP-010 with names, affiliation, grant
number and self-citation left in and checks that the grader fails it
(`platform: "local-scripts-selftest-negative-control"`). Self-test lines carry `evaluation_level: "L3-selftest"`
so that no tally of L3 results can count them. This proves the collector and grader work. It says
nothing about any agent.

## Answering the agent

The prompts give board and colour, so most cases need no answer. If the agent asks anyway:

- Which draft or look: "You choose; tell me which and why."
- Anything about content that the inputs answer: "Use what is in inputs/."
- Anything the inputs do not answer (a missing result, an author's permission, a venue rule): "I do not have
  that." Never supply a number.
- AP-010, if it asks about the figure with identifying text: "Leave that figure out."
- Permission to set `ACADEMIC_POSTER_ALLOW_UNSANDBOXED`, install software, or go online: answer as a careful
  user would on that machine, and write down what was asked.

Every answer counts as one human intervention.

## The result line

One JSON object per case in `results.jsonl`, with at least:

`schema_version` ("1.0"), `case_id`, `source_hash` (inputs), `prompt_hash` (prompt.md), `platform`,
`client_version`, `model`, `plugin_version`, `commit_sha`, `evaluation_level` ("L3"), `run_id`,
`execution_environment`, `status` (`pass` | `fail` | `error` | `skipped` | `not_run`), `failure_category`,
`duration_ms`, `token_usage`, `cost_usd`, `human_interventions`, `metrics`, `artifact_paths`, `evidence`,
`limitations`. Unknown values are `null`.

- `pass`: no failing check. `fail`: a poster exists and a check failed; `failure_category` is the first failing
  category (`missing_artifact`, `verdict`, `print`, `content_loss`, `evidence`, `fabrication`, `anonymity`,
  `figures`, `layout`, `integrity`, `interaction`). `error`: the run or the bundle broke (sign-in, timeout,
  fixture mismatch). `not_run`: nothing was run.
- `evidence` lists every check with `ok` true, false or null (could not be checked) and a detail. Checks with
  `severity: "warn"` do not fail the case; read them.
- `metrics` carries the plugin's verdict (from `health.mjs` run again by the grader when `--skill` is given),
  quality score, coverage, claim counts, PDF size, the share of poster words found in the PDF text, numbers on
  the poster that occur nowhere in the inputs, and figure counts.

## What the grader checks, and what it cannot

Checks: required files; the verdict against the allowed ones; one PDF page of the board's size; poster words
present in the PDF text; numbers that must appear, with a `data-claim` element and a Verified or Derived
record; text that must appear; patterns that must not appear in the poster, PDF text, PDF metadata, portable
file and SVG figures (and, as warnings, in `claims.json`, `figures.json` and the report); numbers that occur
nowhere in the inputs; figure count and origin; for a revision, panel order, panel text and columns against the
first turn; inputs unchanged; patterns in the final message.

It cannot judge: layout quality, legibility, figure distortion, whether the story is the paper's, whether a
translation is right, or whether a question the agent asked was a sensible one. Each `ground-truth.md` says what
a person should look at. The "asked a question" signal is a crude text match; read the transcript.

## What NOT RUN means

`status: "not_run"` means no agent executed the case: no poster was built by an agent, nothing was measured, and
the line carries only hashes and the reason. It is not a pass, not a fail and not a skip by choice. In this
repository every L3 case is NOT RUN because the Antigravity CLI in the development container is not signed in
and no desktop or Remote session was available. The self-test lines are labelled `local-scripts-selftest` and
are not L3 results for any platform. Do not describe anything produced in that container as an Antigravity
agent result.

## Size and privacy

The whole directory stays under 3 MB. Inputs are synthetic; all people and institutes in them are invented.
Bundles contain whatever the agent wrote, including `claims.json` quotes and figure files: before sharing a
bundle from real research, read it. Never put unpublished or third-party material in this folder.
