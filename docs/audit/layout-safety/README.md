# Evidence for the layout-safety change

What the main benchmark showed about two builds of the squeeze check that were pushed and then replaced
(`benchmark/findings/auto-layout-figure-traded-for-type.md` has the account). Both files compare the hosted run
of the benchmark before the layout fixes (`61a6cad`) with the hosted run of that build, scenario by scenario, on
both font sets. Verdicts did not change in either; these are the rendered scenarios whose layout did.

| File | Build | What it shows |
|---|---|---|
| `guard-inside-search-benchmark-diff.json` | `98ddd88`: the condition tested at every trial of the search for the type size | 8 of 354 rendered scenarios changed per font set; on 11 of the 16 rows both the type and the smallest figure became smaller |
| `AP-007-a-A1-landscape-before-and-guard-inside-search.jpg` | the same | one of those rows (a synthetic fixture): left before, right with that build |
| `check-on-every-layout-benchmark-diff.json` | `0618d20`: the check on the final page of every layout compared, with a clause on figures at half their height | 3 of 354 changed on the runner's fonts and 7 on the reference fonts; most are squeezed figures given their room back, two rows are not |
| `AP-007-b-A1-landscape-before-and-check-on-every-layout.jpg` | the same | the row where another layout won with smaller type (a synthetic fixture): left before, right with that build |

The build that was kept (`db0eff1`) judges every layout as before and makes the check once, on the layout that
was chosen. Its results, hosted and from the development container, are in `benchmark/results/` (`*-db0eff1-*`).
