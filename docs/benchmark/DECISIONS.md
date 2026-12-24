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
   `--allow-reorder`. Three builders reported results placed before the method without being told (from the private evaluation record, not reproducible from this repository).
6. **A page that already has a layout and still fits is kept** unless another layout scores clearly better. Two rules: `--preset best` needs 2.5 points of its score; the default
   layout needs an improvement of 1% of the page area. Re-running the search on the same page could move the score by
   3–4 points (from the private evaluation record, not reproducible from this repository) and rearrange a page after a
   small edit.
7. **Word density counts the panels only** (not masthead, footer, captions, maths). Eight builders could not reach the A1
   target with the old count (from the private evaluation record, not reproducible from this repository). The 400–600 words/m² range was not re-derived for the new count: open question for the author.
8. **Level-3 results are never inferred.** A run by a general coding agent in a container is recorded as such; only a signed-in
   Antigravity agent session produces `platform: antigravity` lines.
9. **Local fixtures are for development.** A paired cross-platform comparison waits for the frozen shared fixture package,
   prompts, ground truth and source hashes exported by the sibling repository.
10. **A wall of text, an empty panel and leftover template text are hard failures.** Each read PRINT_READY before
    (benchmark findings). As first made (`48ec5a0`) the density failure was the count alone, over 1,500 words/m². That
    line is far above the posters of the trials, which were A0, A1 and 48×36 in (about 420 on average, from the private evaluation record, not reproducible from this repository), but on A2 it is reached at 375 words, so ordinary
    small posters failed (review C3). Since `e7b418f` density fails only when the count is over 1,500 words/m² **and**
    the body type is under the board's floor; otherwise it is advice. `placeholders` compares whole elements with the
    template's strings, so the same words inside a real sentence pass (review C2).
11. **`--layout keep` stays literal.** After a text edit it can overflow a tightly fitted panel (4 of 8 benchmark edits);
    the message then points to `--layout rows`. Making `keep` refit silently would break its one promise.
12. **Modules are loaded from three places only: the plugin's own folder, the folders on `NODE_PATH`, and the person's
    `~/.academic-poster`.** Never from the working folder, the poster's folder or a parent of either: a received poster
    folder could carry its own `node_modules`, and the scripts are usually run from the poster's folder. The first
    version of this rule (`72d4c86`) still trusted the working folder; the review showed that this loaded a planted
    module in the documented way of running (C1), and `e7b418f` removed it. Install line:
    `npm install --prefix ~/.academic-poster playwright-core` (and `jsqr pngjs` for QR decoding).
13. **Table extraction writes a table when it finds columns, marks every table written with a warning as unchecked,
    and lists the rest with a reason.** The review showed a body written under another table's caption (C4, on one
    synthetic PDF). Since `498e78c` rows that two captions could both claim are written under neither, and an unchecked
    file (`"checked": false`, first line `<!-- UNCHECKED: ... -->`, printed `?`) is refused by `claims.mjs` as a source
    (`SOURCE_UNCHECKED`) until its rows have been compared with the page and that line deleted. The cost is accepted:
    most tables come out unchecked (18 private test papers: 46 without a warning, 91 unchecked, 24 refused; from the
    private evaluation record, not reproducible from this repository), so the comparison is the usual case, and nothing
    checks that it was done before the line was deleted. An unmarked table has not been checked by anyone either.
14. **The plugin version on this branch is still 1.0.3.** The changelog calls the work 1.1.0, unreleased; the author sets
    the number and makes the tag.
15. **A failing benchmark scenario is a finding about the plugin unless the measurement is shown to be wrong.** Then
    the measurement is corrected, the original rows are kept, and the evidence and the before and after are written
    down (`docs/audit/cross-environment.md`). No threshold was changed and no case removed to get a clean run. A
    change made to the judge after seeing a failure (counting a check named by the export step) was reverted; the
    plugin was changed instead.
16. **The hosted job runs two font sets and neither is the "official" one.** The `reference` set is what the
    template names first; the `runner` set is what a bare Linux machine has. A poster must pass on both. One pinned
    font set had hidden two plugin defects.
17. **An edit that no longer fits is refused, not repaired.** A safety margin in every text panel was measured and
    rejected (type −6% on average). The page is not refitted behind the author's back under `--layout keep`; the
    editor, Print and the scripts say exactly what is over and how to get out. The four benchmark scenarios that
    expect otherwise stay as they are and fail.
18. **For text in the PDF the plugin compares strings and the benchmark compares places.** The benchmark's first
    version of that check shared its design with the plugin's; the second review called it a second reading of the
    same instrument, and it was rewritten. A check that is rewritten to be independent is worth more than one that
    agrees: this one found a print defect on its first run.
19. **A check is not widened to make the benchmark name what it expects.** The density rule was widened so that
    `health.mjs` would name `density` on the wall-of-text case; the second review showed it misnamed an honest small
    board. It was taken back, and `health.mjs` now proves the wall by fitting the page again.
20. **The author's decisions of 2026-12-24:** the two commits from the other session stay; no history is rewritten
    and nothing is force-pushed; names of other vendors are removed where a reader does not need them and kept where
    they are technical attribution or cross-platform result data; the module-loading restriction stands; the next
    version is planned as 1.1.0 with no tag, release or merge yet; `main` and the marketplace submission are not
    touched; README pictures and the example poster are not regenerated yet.