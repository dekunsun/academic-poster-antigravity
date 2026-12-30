Made in the development container at commit `a585e6c` by the unprivileged user `nobody`, so that Chromium's
sandbox could start (`chromium_sandbox: on` in every row). Fonts: the container's own (Inter, Latin Modern Math).
Nothing in the rows was edited.

Against `local-3ebb5e2-default-fonts-sandboxed` (the commit before rows cut by need): no scenario changed its
status and no verdict of the plugin changed; all 25 stability scenarios pass. Of the 354 rendered scenarios, 28
take a grouping by need (`balanced` 21, `balanced-2` 5, `balanced-3` 2); rows or columns moved on those 28 and
on no other, and the type size on 24 of them. On the 28: the plugin's empty share is lower on 21 and higher on
7, its figure share higher on 25 and lower on 3, the body type larger on 13 and smaller on 11. By the
benchmark's own measure the smallest figure is taller on 16 and shorter on 12, the largest bare rectangle in a
panel smaller on 17 and larger on 11, and print-ready pages with a bare rectangle of 4% of the page or more go
from 204 to 203 of 278. Rendered pages with a figure under 8% of the page height: 7 before, 7 after.
