# Experiment: the smallest repair of a kept layout

**Status: a prototype for a decision. Not part of the plugin, not applied, not shipped.**

## The problem it answers

A fitted poster has almost no room left in its text panels: 0.1 to 0.2 of a line under the last line, measured
on the four benchmark cases below. When a person adds two words in the browser and they wrap, the panel is one
line too tall. With `--layout keep` the plugin refuses the page and says so (see `references/checks.md`,
`overflow`). Four benchmark scenarios record this as a failure on every machine:
`L2-edit-text-AP-001-a`, `-AP-004-b`, `-AP-006-a`, `-AP-011-a`.

Three ways of dealing with it were measured in the development container (one machine, one font set; the
numbers are from that investigation and can be made again with the benchmark fixtures):

| Option | What it does | Measured |
| --- | --- | --- |
| A safety margin: keep one spare line in every text panel when fitting | Costs type size on every poster | Type scale −6.0% on average over 16 fixtures (median −4.9%, worst −27.5%); 12 of 16 lose more than 3%. **Rejected.** |
| Warn and refuse precisely | Changes no layout | Shipped in the plugin: the editor names the panel at once, Print asks first, `render.mjs` and `health.mjs` name the panel, the lines over and the ways out. The four scenarios still fail under `--layout keep`. |
| **This prototype:** the row that is a line or two short borrows that height from the nearest row that can give it | One row boundary moves; type and columns stay | Fits 4 of 4; the boundary moves 35 to 52 px (1.1 to 1.4% of the page height); the neighbouring figure loses 3.4 to 6.6% of its height. Over 23 edits that spill (two words added to each of 264 paragraphs and list items in 16 fixtures), it holds 21. A type step of at most 2% instead holds 12 of 23. |

## Why it is not in the plugin

`--layout keep` promises to change nothing in the grid (`SKILL.md`, "Options"). Borrowing a row's height inside
`keep` breaks that promise, a little, to make an edited page pass. That is a product decision for the author:

- as a new, named mode (for example `--layout nudge`), offered first in the refusal message; or
- inside `--layout keep`, capped at two lines, never in a dry run or in `health.mjs`; or
- not at all.

Until that is decided the behaviour is: refuse, say exactly what is over, and list the ways out.

## The file

`prototype.diff` is the measuring build against the template as it stood during the investigation
(`assets/poster.html`). It is switched by an environment variable and was written to measure, not to ship: it
has no tests, was run on one machine, and its limits (overflow sideways, overlaps, more than two lines, a grid
that is itself too tall) are refusals. Do not apply it to the plugin as it is.
