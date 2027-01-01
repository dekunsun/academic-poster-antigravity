Made in the development container at commit `61a6cad`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Chromium 158. Fonts: the
container's own (Inter for text, Latin Modern Math for formulas). The plugin's content is the same as in the hosted
runs of this commit (`plugin_tree_sha256` in every row). Only the output folder in `run.json`'s command line was
replaced by a placeholder; no row was edited.
