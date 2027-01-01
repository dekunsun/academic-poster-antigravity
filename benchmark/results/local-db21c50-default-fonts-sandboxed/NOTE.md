Made in the development container at commit `db21c50` (release candidate 3) by the unprivileged user `nobody`,
so that Chromium's sandbox could start (`chromium_sandbox: on` in every row). Fonts: the container's own (Inter,
Latin Modern Math). Nothing in the rows was edited.

634 of 638 pass; the four that fail are the edit scenarios that fail by design (`--layout keep` refused those
four pages and all four refusals kept their word). All 25 stability scenarios pass; 559 of 559 mutants are caught.

Against `local-65821b2-default-fonts-sandboxed` (release candidate 2): no scenario changed its status and no
verdict of the plugin changed. Rows, columns and type scale are the same on 351 of the 354 rendered scenarios.
The three that differ are the fixture `AP-004-a` on three landscape boards, where `newspaper` is now passed over
for the page's main figure and `hero` is used. Column flow is chosen on 26 scenarios (`spotlight` 24,
`newspaper` 2), from 29. Print-ready pages with a bare rectangle of 4% of the page or more: 196 before, 199
now (the three pages above); rendered pages with a figure under 8% of the page height: 7 and 7.
