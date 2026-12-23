# Blockers

| Blocker | Effect | What unblocks it | Status |
|---|---|---|---|
| The `agy` CLI in the build container is not signed in (`agy usage`: "Please sign in") | No level-3 run on a real Antigravity agent; all L3 lines are `not_run` | The author runs `benchmark/l3/` in a signed-in local or Remote session | open |
| Remote sessions have no Playwright and no Poppler (one probe by the author) | A Remote run needs `npm install playwright-core` and a system Chrome; PDF figure extraction and PDF verification need Poppler | A full unprompted Remote build to see what the agent does | open |
| The version submitted for marketplace review is not recorded | "Do not modify the reviewed version" is honoured by not touching `main` or tags; the exact version is unconfirmed | The author states which tag was submitted | open |
| The frozen shared fixture package of the cross-platform benchmark does not exist yet | No paired comparison with the sibling plugin | The sibling repository exports it | open |
| No human rating of poster quality | Layout quality is judged only by scripts and by builder agents' notes, which disagree | A person rates a sample (a rating page is proposed in `NEXT-STEPS.md`) | open |
