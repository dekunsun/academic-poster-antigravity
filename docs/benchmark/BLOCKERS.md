# Blockers

| Blocker | Effect | What unblocks it | Status |
|---|---|---|---|
| The `agy` CLI in the build container is not signed in (`agy usage`: "Please sign in") | No level-3 run on a real Antigravity agent; all L3 lines are `not_run` | The author runs `benchmark/l3/` in a signed-in local or Remote session | open |
| Remote sessions have no Playwright and no Poppler (one probe by the author) | A Remote run needs `npm install playwright-core` and a system Chrome; PDF figure extraction and PDF verification need Poppler | A full unprompted Remote build to see what the agent does | open |
| The version submitted for marketplace review is not recorded | "Do not modify the reviewed version" is honoured by not touching `main` or tags; the exact version is unconfirmed | The author states which tag was submitted | open |
| The frozen shared fixture package of the cross-platform benchmark does not exist yet | No paired comparison with the sibling plugin | The sibling repository exports it | open |
| No independent review after the fixes for C1 to C7 (`e7b418f`, `498e78c`) | The fixes rest on the project's own tests | A second review of the branch | open |
| The papers behind the table counts (46 / 91 / 24 on 18 papers) are private | Those counts cannot be reproduced from this repository, and how many written tables are right is not recorded here | A set of papers that can be shared, or the author's own | open |
| No human rating of poster quality | Layout quality is judged only by scripts and by builder agents' notes, which disagree | A person rates a sample (a rating page is proposed in `NEXT-STEPS.md`) | open |

## After the cross-environment work and the second review (`2deeb01`)

Closed (full account in `docs/audit/cross-environment.md`):

- **The 20 failures of the hosted replay at `0c01f53`** are all accounted for: 14 were an error of the
  benchmark's overlap detector under one maths font, 1 was a real false pass of the plugin (a caption dropped
  from the PDF by the print layout), 1 was a real instability of `--preset best`, 4 are the edit limit below.
  The same 20 fail in the development container when it is given the hosted runner's fonts.
- **Two lines of work met on this branch** at `1e9fbde` and `823a927`; the author has confirmed both were
  arranged. Nothing was rewritten.

Open:

- **A second review found six Majors; five are changed in code and one reworked** (`docs/audit/review-response-2.md`).
  Open from it: `--anonymous` with a term of punctuation only; no editor warning in a window wider than the poster;
  a crop cut by a single thin line; whether a machine without Poppler may reach PRINT_READY (the PDF's text is then
  not compared, and the report says so).
- **The hosted replay is still red on 8 of 20 shards**, each for exactly one scenario of the same four:
  `L2-edit-text-AP-001-a`, `-AP-004-b`, `-AP-006-a`, `-AP-011-a`, on both font sets. A fitted text panel has
  under one line to spare; two added words that wrap are refused with `--layout keep`. The scenarios were not
  changed or marked as expected failures. A repair that would make them pass is measured and waiting for the
  author's decision in `experiments/keep-repair/`.
- **No real agent session of the platform has run the skill.** Unchanged; see the first section.
- **No second machine type.** Two font sets on Linux with Chromium is all that was run: no macOS, no Windows.
- **Everything is still judged by the project's own scripts and automated reviewers.** No person has rated a
  poster.

## After the repair round (`61a6cad`)

Closed since the list above:

- **The repair of a kept layout** was decided by the author and built as its own option; `--layout keep` alone
  refuses as before.
- **Poppler missing**: the verdict is `PDF_UNVERIFIED`, not `PRINT_READY`.
- **From the second review**: `--anonymous` with a term of punctuation only; the editor in a window wider than the
  poster; overlap measured in screen pixels; a table of short cells lost in print.

Open:

- **The hosted replay is red on 8 of 20 shards, and will stay so by decision.** Each fails on exactly one of the
  four edit scenarios, which still test that `--layout keep` refuses. They were not changed, skipped or marked as
  expected failures. The job `repair-eval` (8 parts, green) measures the repair apart. Anyone reading the pull
  request's checks needs this sentence; a red check is the designed state until the author decides what the four
  scenarios should expect.
- **No real agent session of the platform has run the skill.** The author runs L3.
- **No person has rated a poster.** Two automated raters now have, on 36 real-paper posters, and they disagree on
  how many are ready as they come out (12 and 3). The page for the author's own rating is prepared privately.
- **A first automatic layout can fail badly with every check passing** (two of 36 real-paper pages when the saved
  layout is removed: a bare band of 30% of the page; a main figure shrunk to 4.6% of the page height). Diagnosed
  in `docs/research/design-quality-evaluation.md`, not changed.
  *Since:* both faults are fixed on the branch `feature/v1.1-layout-safety` (pull request 5), with tests from
  replicas; other ways for a first layout to be poor are not excluded by that.
- **Bare area between panels.** A short text panel beside a taller figure panel, and a wide figure in a tall box:
  on the 36 real-paper posters 43.5 and 24.7 points of the page, summed over the 36, after the inside of panels
  was fitted (pull request 6). Every panel of a row has that row's height. It needs columns that hold two
  panels or a grouping of panels by the height they need: a decision about the template, not a fix.
  *Since:* the author chose the grouping (branch `feature/v1.1-layout-groups`). It gives pictures boxes that suit
  them and takes most of the bare area of a draft whose panels were never grouped; the area under short text
  panels hardly moves (43.5 to 40.3 points over the 36). What is left of it needs columns that hold two panels,
  or other content, and is still a decision about the template.
- **A crop cut by a single thin line** is still not marked.
- **No macOS or Windows run.**

## Earlier entry, kept for the record: open after the push at `0984417`


- **The sandbox replay in CI fails on every shard.** The workflow `benchmark-pr1.yml` (added by another working
  session on this branch at `1e9fbde`) runs the benchmark on the hosted runner with the sandbox on. At `0984417`
  its ten shards report 20 failing scenarios: 14 `false-pass:overlap` (the plugin reports a pass and the
  benchmark's own measurement finds overlapping boxes), 4 `edit-overflows-fitted-layout` (the known limit),
  1 `unstable:own-output`, 1 `pdf-content-loss`. It failed the same way at `823a927`, before this session's
  last commit. None of the 16 new ones appears in the three runs made in the development container, so they
  depend on the machine (most likely its fonts). Not investigated yet: this is the first evidence from a second
  machine, and it says the pass counts above do not carry over to other machines as they stand.
- **Two authors' work met on this branch.** Commits `1e9fbde` and `823a927` came from another session while
  the review fixes were being made; four documents conflicted and the other session's wording was kept in the
  conflicting passages. The offline tests pass on the merged state (138, unprivileged, sandbox on).

## After the integration (`integration/v1.1.0-rc2`)

- **Level 3 is still not run on the platform's own agent.** Everything in this branch was run by scripts in a
  development container and on hosted Linux, macOS and Windows runners. No result here is a result of an
  Antigravity agent session, and none should be read as one.
- **The twelve frozen L3 bundles were not available** to the integration (only the grader, its self-tests and
  two reference bundles the self-test makes). The re-score of the frozen bundles is NOT RUN.
- **macOS and Windows:** the offline tests run there for the first time and do not all pass; the benchmark was
  not run there (`docs/audit/integration-rc2/PLATFORMS.md`).
- **No rating by a person**, still. The three-way comparison of the two lines and their union was looked at by
  the agent that joined them.
- **Private security material of the other line** (proofs of concept) was not part of what the integration
  received and is not in this repository.

## After release candidate 3 (`integration/v1.1.0-rc3`)

- **Level 3 is still not run on the platform's own agent**, and the twelve frozen L3 bundles are still not
  available here. Both are for the independent review.
- **The private proofs of concept of the other line** were not replayed (not available here).
- **No rating by a person**, still.
- No longer open: the offline tests on macOS and Windows (they pass; two are skipped on Windows, with the
  reason).

