Made in the development container at commit `3ebb5e2` by the unprivileged user `nobody`, so that Chromium's
sandbox could start (`chromium_sandbox: on` in every row). Fonts: the container's own (Inter, Latin Modern Math).
Nothing in the rows was edited.

Against `local-db0eff1-default-fonts-sandboxed` (the commit before the widths inside panels were fitted): no
scenario changed its status and no verdict of the plugin changed. Over the 354 rendered scenarios the type size
is the same on every one; rows or columns moved on 62. The plugin's figure share is higher on 142 and lower on
7; its empty share lower on 134 and higher on 33. By the benchmark's own measure the largest bare rectangle in a
panel is smaller on 96 and larger on 19 (mean 7.12% to 6.88% of the page), and print-ready pages with a bare
rectangle of 4% of the page or more go from 211 to 204 of 278.
