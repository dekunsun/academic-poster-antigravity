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
21. **The author's decisions of 2026-12-24, second set.** The row-borrow repair goes ahead, as its own option:
    `--layout keep` keeps its strict meaning, `--layout keep --repair` and a Repair button with Undo are added. Limits
    for a start: two lines, a boundary move of 2% of the page height, 8% of a neighbouring figure's height. No smaller
    type, no cropped image, no change of order, no new layout problem; the same result twice; a way back; full health
    and PDF verification. The 638 scenarios and what they expect stay; a separate repair evaluation reports the
    original and the repaired pass rate apart; no test is changed to make the hosted job green. Without Poppler a
    poster may be exported and is `PDF_UNVERIFIED`, not `PRINT_READY`. The leftovers of the second review are fixed.
    No merge and no release. The author runs L3. The next phase turns to design quality on real papers.
22. **Decision 17 stands, with one addition.** An edit that no longer fits is still refused under `--layout keep`.
    The repair is never applied unasked, by the scripts or by the editor: it is a flag or a button, it says what it
    moved, and outside its limits it does nothing and says why.
23. **The limits are the author's numbers and were not tuned to the evaluation.** Most refusals come from the 2%
    limit on landscape and small boards (`benchmark/repair/README.md`). Raising it is a decision, not a fix.
24. **A limit is held on what a second instrument would measure.** The 8% figure limit was first held on a rounded
    share of the page height; the evaluation measured the picture itself and found 8.02%. It is now held on the
    picture's drawn height, rounded against the repair.
25. **Automated ratings of design are leads, not results.** Two automated raters agree on the worst real-paper
    posters and on little else that matters for a headline number (12 against 3 "ready as they are"). Nothing in the
    plugin is tuned on such scores before people have rated the pages, and no white-space or design number becomes a
    failing check.
26. **The author's decision of 2026-12-28:** further plugin changes go on a branch stacked on pull request 2
    (`feature/v1.1-layout-safety`), so that the code another review had passed does not go stale; first the two
    faults of a first automatic layout, and the two places where a file a person made could be replaced.
27. **A layout rule is chosen on real pages, not by argument.** The rule proposed for type growth ("each figure
    keeps its own height") read well and took type from 19 of 36 real-paper pages. Five rules were laid out on the
    36 posters and compared with the pages as built before one was kept
    (`docs/research/design-quality-evaluation.md`, 6.10). The comparison is a proxy and no page was rated.
28. **A fix reaches as few pages as the fault needs.** How many panels the changed measure of empty space can
    touch was counted first (none in the 54 fixtures, one in the 36 real-paper posters); the kept growth rule
    changes 6 of 36 first layouts and no finished page. A change of the general balance between figures and type
    waits for ratings by people.
29. **Nothing a person made is replaced without a copy.** A later repair keeps its own copy beside the earlier
    one; a table file corrected by hand is kept before the script writes its own reading.
30. **A condition on a search goes on its result, not inside it, and a fix to the chosen page goes after the
    choice.** The squeeze guard was first tested at every trial of the search for the type size. The search's
    findings do not rise or fall evenly with the type size, so a failed trial stopped the type short of a larger
    size at which nothing was squeezed. Moved to the final page of every layout compared, it changed which layout
    won: a layout held back that way keeps more figure area. It now runs once, on the layout that was chosen; the
    search and the comparison are as they were. Both faults were found by the hosted benchmark after the 36 real
    pages had shown nothing: both sets are needed, and neither is enough alone.
31. **A process rule from the same day:** a verification run is stopped by its own task id before the copy of the
    repository it runs from is replaced. One run died of a removed folder; nothing from it was used.
32. **What is fitted inside a panel is fitted last, and never moves the type.** Searching the inner widths
    together with rows, columns and type gave larger figures on some real pages and emptier text panels and
    smaller type on others: the rule that lets type grow protects the figure area of the starting page. The
    form kept leaves the search and the comparison of named layouts as they were and fits the inside once, on
    the layout chosen. It gains less and harms nothing that was measured.
33. **Every search starts from what the author wrote.** The first build let a second run start from the fitted
    widths; the benchmark's stability scenarios showed one page of 25 changing on its second run. The value from
    before is kept on the element and every search goes back to it, so a second run judges what the first
    judged. The fault was found by the benchmark, not by the 36 real pages or the tests written for the change.
    The second build still let the last step leave the chosen page worse by the score it had been chosen with
    (a caption beside a tall picture, on the hosted runner's fonts only), and another layout won the second
    run. The last step is now judged by that score. Two builds were pushed and replaced; both faults were
    stability faults, and both were found by the benchmark's 25 stability scenarios.
34. **Measured before built.** Setting a panel's text beside its figure was estimated from the geometry of the
    36 pages before any code: it would have enlarged a figure by 8% or more in 3 panels, and was not built. A
    caption beside its picture was estimated the same way (11 figures), built, and came out at 6.
35. **Not decided here:** columns that hold two panels, or a grouping of panels by the height they need. Either
    is what the bare area between panels would take; either changes how a page is structured or which layouts
    `best` tries, and is the author's decision.
36. **Rows by need: a model ranks, the real search decides.** The gain was measured first by laying out every
    grouping of every one of the 36 real pages (better than what `best` had by more than 2 points on 7 pages,
    against the named layouts alone on 15). Trying them all takes minutes, so a model of what each panel needs
    ranks them and the first three are laid out for real: the model's errors cost chances, never pages. Its
    first three hold the truly best grouping on 26 of 36.
37. **Three rules came from looking at pages, each after a build without it.** No panel of running text alone
    in a row (the model liked full-width text rows with lines of 90 to 160 characters). A handicap of 3 points
    (without it 8 pages were regrouped, several for under 2 points and with smaller type). And the choice on the
    finished page (decision 38).
38. **A grouping by need is chosen on the finished page; the other layouts are judged as before.** The
    comparison judges layouts as they come out of the search and finishes only the one chosen. On two of six
    real pages where a grouping led, the finished page was worse than the one it replaced. A grouping that leads
    is now finished, with the layout it leads, before one is used. This is done for groupings only: when none
    leads, `best` runs exactly as it did, so every earlier result stands. Judging every layout finished is the
    same idea applied to all, changes results that were verified, and is left as a next step.
39. **Not decided here:** columns that hold two panels. The area under short text panels is what rows of whole
    panels cannot take; it is the author's decision.
40. **Two lines of work joined by a real merge, not by taking one side's files.** A second line had started from
    the same commit (`5b7ff26`) and ended at `2f90be3` (1.1.0, release candidate 1). Both lines are ancestors of
    the integration branch, so either can be checked with `git merge-base --is-ancestor`. The template's script,
    which both lines rewrote, was merged region by region; what came from where is in
    `docs/audit/integration-rc2/LEDGER.md`.
41. **Where the two lines made the same thing twice, the pages decided.** Three builds were laid out on the 36
    real-paper posters and looked at: the second search on the chosen layout is kept (5 pages gain figure area,
    and no first layout changes on a second run); the bare patches raise the empty share in the report and not
    in the comparison's score (raised, a finished page was replaced by a worse one); the column-flow layouts
    stay as made (decision 43).
42. **The four edit scenarios fail, as they did.** The other line listed their four case names as expected
    refusals and counted a well-made refusal as a pass (638 of 638). The product behaves the same in both lines;
    the criterion is the one this benchmark was frozen with (634 of 638). That line's checks of the refusal are
    kept and now run on every text-edit scenario that is refused, without a list of names.
43. **Not decided here: whether `best` may choose a column-flow layout.** On the one real poster of 36 where it
    does, the page is fuller and the main results chart is less than half as tall. It needs people's ratings,
    and it is the author's decision.
44. **A check that fails on a correct page is a fault of the check.** The other line's glyph check failed a
    real poster on U+2061, the invisible "function application" operator MathML puts between a function and its
    argument. Format characters are now skipped; a character from the private use area still fails.
45. **The author's decisions on release candidate 2** (2026-12-31), carried out on `integration/v1.1.0-rc3`: the
    four edit scenarios stay failures and well-made refusals are counted apart; `best` keeps the column layouts
    under a rule for the page's main figure; `--repair` goes back to 2% of the page height and the wider limit
    is an option; `best` is made faster after profiling; the tests' premises are stated for every system.
    Release candidate 2 stays as it is for comparison.
46. **Faster by not measuring the same thing twice, and by nothing else.** The time of `best` is the number of
    times the page is measured. The changes taken are the ones that cannot change a page: one measure per set
    of tracks inside a search, one search per start. Proven on the 36 real-paper posters (every page and every
    layout report the same) and on the benchmark (the layout the same on every scenario the main-figure rule
    does not touch). A cache across searches would save more and was not taken: its key has to be exact.
47. **The main figure's bar is where the data has a gap.** 60% of its area in rows: on the benchmark's
    landscape scenarios no leading column layout lies between 46% and 92%, and the real poster is at 14% and
    23%. The rule holds column layouts only; row layouts are compared as before.
48. **The rule may cost by the numbers, and that is accepted.** On one fixture it replaces a fuller page with
    larger type by one whose results charts are three times as large. The author's direction was that a fuller
    page is not to be bought with the main figure.
49. **A test that holds a number true for one font is a test of the font.** The two layout tests that failed on
    Windows now check the rule they were about. Tests that cannot be set up on a system (a script as a browser
    on Windows) are listed as skipped with the reason, never passed silently and never removed.

