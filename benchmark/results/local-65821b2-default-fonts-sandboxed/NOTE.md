Made in the development container at commit `65821b2` (the integration branch) by the unprivileged user
`nobody`, so that Chromium's sandbox could start (`chromium_sandbox: on` in every row). Fonts: the container's
own (Inter, Latin Modern Math). Nothing in the rows was edited.

634 of 638 pass; the four that fail are the edit scenarios that fail by design. All 25 stability scenarios pass;
559 of 559 mutants are caught.

Against `local-a585e6c-default-fonts-sandboxed` (line P before the integration): no scenario changed its status
and no verdict of the plugin changed. Rows, columns or type scale differ on 51 of the 354 rendered scenarios, the
type scale on 31. 29 scenarios take a column-flow layout (`spotlight` 24, `newspaper` 5), all with `--preset
best` on a landscape board. By the benchmark's own measure the largest bare rectangle in a panel is smaller on
27 and larger on 20, the smallest figure taller on 22 and shorter on 16; print-ready pages with a bare rectangle
of 4% of the page or more go from 203 to 196 of 278. Rendered pages with a figure under 8% of the page height:
7 before, 7 after. The plugin's reported empty share is higher on 175: it is now raised to the bare patches
listed under it.
