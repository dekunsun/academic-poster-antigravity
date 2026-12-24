# Decisions

Each entry: what was decided, why, and what would change it.

1. **Work on a feature branch; `main` and the tagged versions are not touched.** The reviewed version must stay as it was
   submitted. Which version was submitted is not recorded in the repository: the author confirms it.
2. **Skills-only stays.** No MCP server, external API, server, telemetry or new permission is added for parity with the
   sibling plugin. A feature that needs one is marked DEFER or NOT APPLICABLE in `docs/audit/platform-parity.md`.
3. **No third-party research material in this repository.** Internal trials used conference papers from arXiv; only
   aggregate numbers are cited. Benchmark fixtures here are synthetic or the author's own work.
4. **`figure-led` layout is available by name only.** In a trial on 18 unseen papers, five builders called its result poor
   (short text panels stretched across the page); the score could not see that. `best` does not try it.
5. **`best` keeps the author's panel order.** Layouts that move panels are tried and reported, and used only with
   `--allow-reorder`. Three builders reported results placed before the method without being told.
6. **A page that already has a layout and still fits is kept** unless another layout scores clearly better (2.5 points).
   Re-running the search on the same page could move the score by 3–4 points and rearrange a page after a small edit.
7. **Word density counts the panels only** (not masthead, footer, captions, maths). Eight builders could not reach the A1
   target with the old count. The 400–600 words/m² range was not re-derived for the new count: open question for the author.
8. **Level-3 results are never inferred.** A run by a general coding agent in a container is recorded as such; only a signed-in
   Antigravity agent session produces `platform: antigravity` lines.
9. **Local fixtures are for development.** A paired cross-platform comparison waits for the frozen shared fixture package,
   prompts, ground truth and source hashes exported by the sibling repository.
10. **Density over 1,500 words/m², an empty panel and leftover template text are hard failures.** Each read PRINT_READY
    before (benchmark findings). The density line is far above any real poster seen in the trials (about 420 on average).
11. **`--layout keep` stays literal.** After a text edit it can overflow a tightly fitted panel (4 of 8 benchmark edits);
    the message then points to `--layout rows`. Making `keep` refit silently would break its one promise.
12. **Modules are never loaded from the poster's own folder.** A received poster folder could carry its own `node_modules`.
    Install Playwright in the plugin folder, on `NODE_PATH`, or in the folder the scripts are run from.
13. **Table extraction refuses rather than guesses.** `tables.mjs` writes only tables it can structure; the rest are listed
    with a reason.
14. **The plugin version on this branch is still 1.0.3.** The changelog calls the work 1.1.0, unreleased; the author sets
    the number and makes the tag.
