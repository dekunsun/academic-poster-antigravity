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

## Open after the last push (`0984417`)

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
