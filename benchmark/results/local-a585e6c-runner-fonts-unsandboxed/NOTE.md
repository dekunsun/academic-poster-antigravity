Made in the development container at commit `a585e6c`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Fonts: a private fontconfig
holding only the packages the hosted job installs (Liberation Sans, STIX Math, WenQuanYi Zen Hei), as for the run
of the same name at `3ebb5e2`. Nothing in the rows was edited.

Against `local-3ebb5e2-runner-fonts-unsandboxed` (the commit before rows cut by need): no scenario changed its
status and no verdict of the plugin changed; all 25 stability scenarios pass. Of the 354 rendered scenarios, 27
take a grouping by need (`balanced` 17, `balanced-2` 4, `balanced-3` 6); rows or columns moved on those 27 and
on no other, and the type size on 25 of them. On the 27: the plugin's empty share is lower on 20 and higher on
7, its figure share higher on 23 and lower on 4, the body type larger on 14 and smaller on 11. By the
benchmark's own measure the smallest figure is taller on 16 and shorter on 10, the largest bare rectangle in a
panel smaller on 18 and larger on 9, and print-ready pages with a bare rectangle of 4% of the page or more go
from 213 to 205 of 278. Rendered pages with a figure under 8% of the page height: 4 before, 4 after.
