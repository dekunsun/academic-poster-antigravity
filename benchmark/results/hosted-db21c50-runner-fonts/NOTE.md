Hosted run 52940278089 of the workflow `Sandbox benchmark` on `integration/v1.1.0-rc3` at `db21c50` (a push, so the
rows carry that commit), the runner's own fonts, Chromium's sandbox on, ten shards put together in scenario
order. Nothing in the rows was edited.

634 of 638 pass. The four that fail are the edit scenarios that fail by design; `--layout keep` refused those
four pages, and all four refusals kept their word (counted apart in the summary, not as passes). All 25 stability
scenarios pass; 559 of 559 mutants are caught.

Against `hosted-65821b2-runner-fonts` (release candidate 2): no scenario changed its status and no verdict of
the plugin changed. Rows, columns and type scale are the same on 350 of the 354 rendered scenarios. The four that
differ are one fixture on four landscape boards (`AP-004-a`): release candidate 2 chose `newspaper`, where the
two results charts are about 3% of the page each; here that layout is passed over for the main figure and
`hero` is used (results charts about 10% of the page each; body type 38 to 28 pt on A0; the plugin's empty
share 5.1% to 12.0%, the largest bare rectangle in a panel 1.8% to 5.8% of the page). Column flow is chosen on
26 scenarios (`spotlight` 23, `newspaper` 3), from 30.
