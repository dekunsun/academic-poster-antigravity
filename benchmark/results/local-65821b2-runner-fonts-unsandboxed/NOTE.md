Made in the development container at commit `65821b2` (the integration branch) with fonts set up like the hosted
runner's, as root with Chromium's sandbox off. Nothing in the rows was edited.

**Put together from two runs of the same command on the same tree.** The first was stopped by a time limit of the
session it ran in after 605 of the 638 scenarios (601 passed, the four edit scenarios failed); the second ran the
33 it had not reached, by name (27 export scenarios and 6 edit scenarios; all pass). The rows are as each run
wrote them, in scenario order; `run.json` holds the second run's record and says so.

634 of 638 pass; the four that fail are the edit scenarios that fail by design. All 25 stability scenarios pass;
559 of 559 mutants are caught.

Against `local-a585e6c-runner-fonts-unsandboxed` (line P before the integration): no scenario changed its status
and no verdict of the plugin changed. Rows, columns or type scale differ on 54 of the 354 rendered scenarios, the
type scale on 34. 30 scenarios take a column-flow layout (`spotlight` 23, `newspaper` 7). By the benchmark's own
measure the largest bare rectangle in a panel is smaller on 38 and larger on 11; print-ready pages with a bare
rectangle of 4% of the page or more go from 205 to 194 of 278. Rendered pages with a figure under 8% of the page
height: 4 before, 4 after.
