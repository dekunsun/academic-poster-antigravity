# Experiment: the smallest repair of a kept layout

**Status: decided and built. The prototype here is kept for the record; the plugin has its own version.**

On 2026-12-24 the author chose a third way between the two this note had laid out: `--layout keep` stays as strict
as it was, and the repair is its own option, `render.mjs --layout keep --repair`, with a **Repair** button and Undo
in the editor. The limits set for a start: a panel at most two lines over; a row boundary moves by at most 2% of
the page height; a figure in the row that gives the height loses at most 8% of its height; type, images, order
untouched; no new layout problem; the same result on a second run; the earlier file kept. What it does and does
not do is in `plugins/academic-poster/skills/academic-poster/references/checks.md` ("The repair of a kept layout");
how often it helps and whether it keeps to its limits is measured by `benchmark/repair/` (the 638 scenarios of the
main benchmark and their expectations are unchanged).

## The problem it answers

A fitted poster has almost no room left in its text panels: 0.1 to 0.2 of a line under the last line, measured
on the four benchmark cases below. When a person adds two words in the browser and they wrap, the panel is one
line too tall. With `--layout keep` the plugin refuses the page and says so. Four scenarios of the main benchmark
record this as a failure on every machine: `L2-edit-text-AP-001-a`, `-AP-004-b`, `-AP-006-a`, `-AP-011-a`.

Three ways of dealing with it were measured in the development container (one machine, one font set):

| Option | What it does | Measured | Outcome |
| --- | --- | --- | --- |
| A safety margin: keep one spare line in every text panel when fitting | Costs type size on every poster | Type scale −6.0% on average over 16 fixtures (median −4.9%, worst −27.5%); 12 of 16 lose more than 3% | Rejected |
| Warn and refuse precisely | Changes no layout | The editor names the panel at once, Print asks first, `render.mjs` and `health.mjs` name the panel, the lines over and the ways out | In the plugin since `7b1ed19` |
| The row that is a line or two short borrows that height from a row that can give it | One row boundary moves; type and columns stay | Prototype: fits 4 of 4; the boundary moves 35 to 52 px (1.1 to 1.4% of the page height); the neighbouring figure loses 3.4 to 6.6% of its height | Built as `--layout keep --repair`; never applied without being asked |

## The file

`prototype.diff` is the measuring build of the third option against the template as it stood during the
investigation. It was switched by an environment variable, ran inside `--layout keep` itself and could also step
the type down; the version in the plugin does neither. Do not apply it.
