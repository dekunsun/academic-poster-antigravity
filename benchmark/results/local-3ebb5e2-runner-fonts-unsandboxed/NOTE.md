Made in the development container at commit `3ebb5e2`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Fonts: a private fontconfig
holding only the packages the hosted job installs (Liberation Sans, STIX Math, WenQuanYi Zen Hei), as for the run
of the same name at `db0eff1`. Nothing in the rows was edited.

Against `local-db0eff1-runner-fonts-unsandboxed`: no scenario changed its status and no verdict of the plugin
changed. Over the 354 rendered scenarios the type size is the same on every one; rows or columns moved on 47.
The plugin's figure share is higher on 140 and lower on 3; its empty share lower on 130 and higher on 31. By the
benchmark's own measure the largest bare rectangle in a panel is smaller on 88 and larger on 20 (mean 7.25% to
6.99% of the page), and print-ready pages with a bare rectangle of 4% of the page or more go from 218 to 213 of
278.
