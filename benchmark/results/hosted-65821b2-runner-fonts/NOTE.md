Hosted run 52871333033 of the workflow `Sandbox benchmark` on the integration branch at `65821b2` (the rows carry
the pull request's merge commit, `7e10a81`), the runner's own fonts, Chromium's sandbox on, ten shards put
together in scenario order. Nothing in the rows was edited.

634 of 638 pass. The four that fail are the edit scenarios that fail by design (`L2-edit-text-AP-001-a`,
`-004-b`, `-006-a`, `-011-a`); all 25 stability scenarios pass; 559 of 559 mutants are caught.

Against `hosted-a585e6c-runner-fonts` (line P before the integration): no scenario changed its status and no
verdict of the plugin changed. Every rendered row now records the flow of the grid (`flow`), so the recorded
tracks differ on all of them; rows, columns or type scale differ on 55 of 354, the type scale on 35. 30 of the 79
scenarios that run `--preset best` on a landscape board take a column-flow layout (`spotlight` 23, `newspaper`
7). The plugin's reported empty share is higher on 184 scenarios: on 179 the layout is the same and the number
is now raised to the bare patches listed under it. By the benchmark's own measure the largest bare rectangle
in a panel is smaller on 38 and larger on 12; print-ready pages with a bare rectangle of 4% of the page or more
go from 204 to 193 of 278; rendered pages with a figure under 8% of the page height: 4 before, 4 after.

Against line R's own stored run at `2f90be3` (another machine, other fonts): the status differs on the four edit
scenarios only (pass there, fail here), and the plugin's verdicts are the same on all 638. In both records the
four pages are print-ready before the edit, NEEDS_REPAIR after it with the layout kept, unchanged on disk, and
print-ready after a new layout. The difference is the scenario's criterion, not the product
(`docs/audit/integration-rc2/LEDGER.md`, section 5).
