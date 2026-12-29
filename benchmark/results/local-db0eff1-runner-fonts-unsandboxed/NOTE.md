Made in the development container at commit `db0eff1`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Fonts: a private fontconfig
holding only the packages the hosted job installs (Liberation Sans, STIX Math, WenQuanYi Zen Hei), as for the run
of the same name at `61a6cad`. Nothing in the rows was edited.

Against `local-61a6cad-runner-fonts-unsandboxed`: no scenario changed its status and no verdict of the plugin
changed. 1 of 354 rendered scenarios is laid out differently, `L2-render-AP-007-b-A0-landscape-best`: its
smallest figure goes from 4.03% to 8.05% of the page height and its body type from 31.7 to 25.8 pt. The hosted
run on the runner's fonts changes the same scenario and no other.
