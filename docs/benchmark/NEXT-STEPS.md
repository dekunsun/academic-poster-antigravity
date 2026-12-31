# Next steps

State at `498e78c`: the seven Major code findings of the independent review (C1 to C7) are fixed in code; a third full
benchmark run at that commit is running and its numbers are not in yet.

1. Run `benchmark/l3/` in a signed-in Antigravity session (local, then Remote) and record real L3 lines.
2. Human rating of a poster sample with `experiments/rating-page/`, to calibrate the layout score and the bare-patch, cramped-text and density thresholds.
3. Re-derive the word-density range for the panels-only count.
4. Regenerate the README pictures and the example poster with the current template; update test counts in `SECURITY.md`.
5. Decide the release: version number, changelog, tag (made by the author in the GitHub web interface).
6. Adopt the frozen shared fixture package when the sibling repository exports it; re-run L0–L2 on it.
7. Record the third benchmark run (at `498e78c`) in `EXPERIMENTS.md` and `PROGRESS.md` when it finishes.
8. Tables: measure on papers that can be shared how many written tables are right, marked and unmarked, and how long
   the row-by-row comparison of an unchecked table takes an agent. Today most tables come out unchecked.
9. Close the open review items: C8 (name variants, initials, obfuscated e-mail, text in pictures) and the Minors C10 to
   C14 and X1 in `docs/audit/review-response.md`; the pull request description is the author's.
10. A second independent review after the fixes: none has been done.

After the cross-environment work (2026-12-24):

11. Author's decision: the smallest repair of a kept layout (`experiments/keep-repair/`). It is the only measured
    option that makes the four edit scenarios pass without shrinking type everywhere.
12. Run the L3 package in a signed-in agent session of the platform (`benchmark/l3/`). The offline evidence is now
    the same on two machines and three font sets; nothing in it says how the agent uses the skill.
13. Layout quality, from `docs/audit/whitespace-study/`: figures held at the 12% height floor beside free space,
    short lists stretched to a figure row's height, text ending inside the bottom padding. Diagnosed, not changed.
14. A run on macOS and one on Windows, where other fonts come first in the template's lists.
15. From the second review, still open (`docs/audit/review-response-2.md`): `--anonymous` with a term of punctuation
    only; an editor warning in a window wider than the poster; a crop cut by a single thin line; and the author's
    decision on whether a machine without Poppler may reach PRINT_READY when the PDF's text was not compared.
16. Items 7 and 10 above are done.

After the repair round (2026-12-24, `61a6cad`):

17. Items 11 and 15 are done, except the crop cut by a single thin line. Item 12 (L3) is run by the author.
18. Design quality on real papers (`docs/research/design-quality-evaluation.md`), in the order that document gives:
    the author rates the 36 posters on the prepared private page (a pilot, about 75 to 100 minutes); the rubric's
    weak criteria are reworded or dropped (`finish`, the bar for "as is"); six people rate singles and pairs.
19. Make a first automatic layout safe (findings A1 and A2 of that document): a figure is not traded for larger
    type, the emptiest row is never the tallest, and the headline empty share includes the listed bare patches. Two
    real-paper pages fail this way today with every check passing. Test on the 36 automatic renders and on the 638
    scenarios; no verdict may change there.
20. The cheap changes with the widest reach, each tested on rebuilt posters as blind pairs: skill instructions for
    fewer, larger, one-point figures and for the result being the largest thing on the page; tables at body size
    and no wider than their content; bar values at the bar's end.
21. The repair's 2% limit: decide whether landscape and small boards get more (24 of 32 refused rows on the default
    fonts needed 2.5% or less), with the evaluation run again before and after.
22. The editor's Repair on real edits: several edits in a row, pasted paragraphs, edits to tables and headings are
    not covered by the repair evaluation.

After the layout-safety branch (2026-12-29, `db0eff1`, pull request 5 on top of pull request 2):

23. Item 19 is done for the two faults found (a bare band in a panel measured as full; a figure squeezed while
    the type grows). The rule for the second differs from the one proposed, and why is in
    `docs/research/design-quality-evaluation.md`, 6.10.
24. Still to do from the design-quality study, none started: a short text beside a figure (A3), a figure that
    floats in its box (A4), a floor for the width of text (A5), the instructions on figures and on the result
    (B1, B2), tables at body size (C1). Each waits for the author's rating of the 36 pages or for a decision.
25. The merge order of pull requests 1, 2 and 5 is the author's. Pull request 5 holds everything of 2, and 2
    everything of 1.
26. Scenarios for the main benchmark from the two replicas (`benchmark/findings/replicas/`): they are covered by
    the plugin's own tests today, not by the 638.
27. The comparison of named layouts gives no weight to type size above 0.9 of normal. That is why a layout with
    smaller type could win it during this work; the comparison was left alone and the question stays open. It
    needs ratings by people.

After the layout-fill branch (2026-12-30, `3ebb5e2`, pull request 6 on top of pull request 5):

28. A3 and A4 of the design-quality study are done as far as they lie inside one panel
    (`docs/research/design-quality-evaluation.md`, 6.11). Open: the bare area between panels, 43.5 points of
    the page over the 36 real-paper posters under short text panels and 24.7 around wide figures in tall boxes.
    Two ways, neither started and both the author's decision: columns that hold two panels; a named layout that
    groups panels by the height they need.
29. A first layout is not always the best the search reaches from where it ends: on the replica
    `figure-traded-for-type`, a second run of `--preset best` on its own result gives the wide drawing 22.3% of
    the page height where the first gave 12.5% (14.6% with its caption beside it). This was so before this
    branch. Measure on the 36 real-paper posters how often a second run changes the page and whether it is
    better, before deciding whether a layout should start again from its own result.
30. A caption beside its picture is a new look. Whether readers prefer it belongs in the human pairs of the
    design-quality study.
31. Scenarios for the main benchmark with a `.split` whose halves need fitting and with a figure held down by
    its row: covered by the plugin's own tests today.

After the layout-groups branch (2026-12-30, `a585e6c`, pull request 7 on top of pull request 6):

32. The bare area between panels is taken up as far as rows of whole panels can
    (`docs/research/design-quality-evaluation.md`, 6.12). Open: the area under short text panels (43.5 to 40.3
    points of the page over the 36 where the builder grouped the panels; 50.0 to 49.0 on drafts two to a row).
    It needs columns that hold two panels, or other content; the author's decision.
33. Judge every layout on its finished page, not only groupings by need. On one real page the layout that was
    kept went from 8.6 as judged to 1.2 finished, on another from 11 to -4.3: the order of layouts as judged is
    not always their order as finished. Measure on the 36 and on the 638 scenarios how often the leader changes,
    before changing a comparison whose results are verified.
34. The handicap of 3 points was set on 36 pages. Try it on other papers, and put the regrouped pages (4 first
    layouts, 12 drafts) into the human pairs: on two of the four the gain is a trade of type and one figure for
    a larger results figure.
35. `--preset balanced` by name is not compared with anything; on one replica the page it gives has a picture
    at 7.5% of the page height where `best` gives 23.6%. Either say so where the layouts are listed, or let a
    layout asked for by name finish and report what `best` would have chosen.
36. A scenario for the main benchmark with a draft whose panels stand two to a row: covered by the plugin's own
    tests today.

After the integration (2026-12-31, `integration/v1.1.0-rc2`):

37. Author's decisions, collected: whether the four edit scenarios count as failures (as here) or as passes when
    the refusal is well made (as release candidate 1 had it); whether `best` may choose a column-flow layout
    (`docs/research/design-quality-evaluation.md`, 6.13); whether a repair may move a boundary by more than 2% of
    the page height when two lines of the text are taller than that (13 of 107 repairs on the hosted runner do,
    the largest by 3.64%); and the release: merge, tag, Marketplace.
38. macOS and Windows (`docs/audit/integration-rc2/PLATFORMS.md`): find out why the two figure tests fail on both
    (the fixture's font or Poppler 26); make the tests that set `HOME` or use `?` in a folder name portable, so
    that the module folder and the sandbox refusal are tested on Windows; look at the two layout fixtures that
    behave differently with the Windows fonts. Then the benchmark on one of the two.
39. An independent re-verification of the integration branch by the other line's owner, from the commit and
    the commands in pull request 8.
40. The twelve frozen L3 bundles were not in the material this integration was given; the grader's self-tests
    ran, the re-score of the frozen bundles did not. Re-score them with `benchmark/l3/grade.mjs` at this branch.

After release candidate 3 (2026-12-31, `integration/v1.1.0-rc3`; `docs/audit/integration-rc3/RC3.md`, section 9):

41. The independent review: level 3 on the platform's own agent, the re-score of the twelve frozen L3 bundles,
    and the replay of the private proofs of concept against this branch.
42. Ratings by people of the three-way pages and of the trade the main-figure rule makes on `AP-004-a`.
43. Whether row layouts are held to the main-figure rule too.
44. A wrapped figure whose caption does not share a line with the text beside it is declined by `figures.mjs`:
    find it by the caption's own column.
45. Windows: a way to test the refusal to render without a sandbox; then the benchmark on macOS or Windows.
46. Items 37 (the author's decisions) and 38 (the tests on macOS and Windows) above are done; item 40 is 41 here.

