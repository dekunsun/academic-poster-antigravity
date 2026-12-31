Hosted run 52871333033 of the workflow `Sandbox benchmark` on the integration branch at `65821b2` (the rows carry
the pull request's merge commit, `7e10a81`), the reference fonts installed on the runner, Chromium's sandbox on,
ten shards put together in scenario order. Nothing in the rows was edited.

634 of 638 pass. The four that fail are the edit scenarios that fail by design; all 25 stability scenarios pass;
559 of 559 mutants are caught.

Against `hosted-a585e6c-reference-fonts`: no scenario changed its status and no verdict of the plugin changed.
Rows, columns or type scale differ on 51 of 354 rendered scenarios, the type scale on 31. 29 of the 79 scenarios
that run `--preset best` on a landscape board take a column-flow layout (`spotlight` 24, `newspaper` 5). By the
benchmark's own measure the largest bare rectangle in a panel is smaller on 26 and larger on 21; print-ready
pages with a bare rectangle of 4% of the page or more go from 203 to 196 of 278; rendered pages with a figure
under 8% of the page height: 7 before, 7 after.
