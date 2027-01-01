Made in the development container at commit `61a6cad`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Chromium 158. Fonts: a private
fontconfig holding only the packages the hosted job installs, so the page is set in Liberation Sans, STIX Math
and WenQuanYi Zen Hei as on the hosted runner; this separates the effect of the fonts from that of the machine.
The counts are the same as on the hosted runner with its own fonts and Chromium 153
(`../hosted-61a6cad-runner-fonts/`). Only the output folder in `run.json`'s command line was replaced by a
placeholder; no row was edited.
