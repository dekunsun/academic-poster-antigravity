Hosted run 52940278089 of the workflow `Sandbox benchmark` on `integration/v1.1.0-rc3` at `db21c50`, the reference
fonts installed on the runner, Chromium's sandbox on, ten shards put together in scenario order. Nothing in the
rows was edited.

634 of 638 pass. The four that fail are the edit scenarios that fail by design (four refusals, all well made).
All 25 stability scenarios pass; 559 of 559 mutants are caught.

Against `hosted-65821b2-reference-fonts` (release candidate 2): no scenario changed its status and no verdict
of the plugin changed. The plugin's layout is the same on 351 of the 354 rendered scenarios; the three that
differ are `AP-004-a` on three landscape boards (`newspaper` passed over for the main figure, `hero` used).
Column flow is chosen on 26 scenarios (`spotlight` 24, `newspaper` 2), from 29.

One row, `L2-render-AP-008-b-A1-portrait-best`, was not inspected by the benchmark: the runner's browser
failed to take the picture the inspection reads ("Unable to capture screenshot"). The row says so under
`limitations`. What the plugin reported for it (layout, tracks, type, verdict) is the same as in release
candidate 2.
