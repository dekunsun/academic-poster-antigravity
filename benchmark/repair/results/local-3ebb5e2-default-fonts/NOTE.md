Made in the development container at commit `3ebb5e2`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Chromium 158. Fonts: the
container's own (Inter for text, Latin Modern Math for formulas). Only the output folder in `run.json`'s command
line was replaced by a placeholder; no row was edited.

118 spilling edits put through the plugin, 1 print-ready with the layout kept, 83 after `--repair` (82 repaired),
35 refused, none outside a limit. At `db0eff1` it was 82 after repair and 36 refused: the fitted posters the
edits are made on are laid out a little differently since the widths inside panels are fitted.
