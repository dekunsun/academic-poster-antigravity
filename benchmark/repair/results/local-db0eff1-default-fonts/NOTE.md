Made in the development container at commit `db0eff1`, as root, so Chromium's sandbox was off (the test set-up
allows that with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`; the plugin never sets it). Chromium 158. Fonts: the
container's own (Inter for text, Latin Modern Math for formulas). Only the output folder in `run.json`'s command
line was replaced by a placeholder; no row was edited.

The counts are those of `local-61a6cad-default-fonts`: 118 spilling edits put through the plugin, 1 print-ready
with the layout kept, 82 after `--repair` (81 repaired), 36 refused, none outside a limit.
