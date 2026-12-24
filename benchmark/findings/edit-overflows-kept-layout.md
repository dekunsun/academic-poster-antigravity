# Two words added in the browser overflow a panel when the layout is kept

**Severity:** medium (editing after delivery is a headline feature; the first small edit can turn a print-ready
poster into NEEDS_REPAIR). Nothing wrong is delivered: the overflow gate catches it, and laying out again fixes it.
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenarios

`L2-edit-text-*`: 8 posters, each rendered with `--preset best`, opened in Chromium with the poster's own toolbar,
Edit clicked, and " Checked twice." typed at the end of the first bullet. 4 of 8 fail
(`edit-overflows-fitted-layout`): AP-001-a, AP-004-b, AP-006-a, AP-011-a. The other four (AP-012-a, AP-005-a,
AP-007-a, AP-007-b) stay PRINT_READY.

## Reproduce

```bash
node benchmark/run.mjs --only L2-edit-text-AP-001-a
# the same without a browser:
cp -r benchmark/fixtures/AP-001-a /tmp/ap-001-a && cd /tmp/ap-001-a
node "$SKILL_DIR/scripts/render.mjs" poster.html --preset best && node "$SKILL_DIR/scripts/health.mjs" poster.html | head -1
sed -i 's|costly to lose\.|costly to lose. Checked twice.|' poster.html
node "$SKILL_DIR/scripts/render.mjs" poster.html --layout keep
```

## What the plugin reported

Before the edit: `PRINT_READY · quality 96/100`. After the edit, with the layout kept:

```
✗ overflow: content overflows or overlaps: Motivation +49px
NEEDS_REPAIR
```

## What is actually wrong

The report is correct: the bullet now wraps onto one more line and the panel is 49 px too short for it. What is
wrong is how little it takes. The layout sizes every row to its content with no slack, so any edit that adds a line
anywhere overflows. In the browser the person sees the last line of the panel cut off (panels hide their overflow)
and has to know to press Layout; an agent that follows the skill's advice to keep the grid after a hand edit
(`--layout keep`) gets a failed run. The skill's section on editing after delivery says to run the checks again; it
does not say that a text edit will usually need a new layout.

## Measurement

| Poster | Verdict before | After the edit, layout kept | After laying out again (`render.mjs poster.html`) |
|---|---|---|---|
| AP-001-a (A0-portrait) | PRINT_READY | NEEDS_REPAIR: overflow | PRINT_READY |
| AP-004-b (A0-portrait) | PRINT_READY | NEEDS_REPAIR: overflow | PRINT_READY |
| AP-006-a (A1-portrait) | PRINT_READY | NEEDS_REPAIR: overflow | PRINT_READY |
| AP-011-a (A1-portrait) | PRINT_READY | NEEDS_REPAIR: overflow | PRINT_READY |
| AP-012-a, AP-005-a, AP-007-a, AP-007-b | PRINT_READY | PRINT_READY | not needed |

In all 16 editing scenarios the saved file differed from the opened one in the edited element only, no panel or
figure moved (0 px), and no toolbar, handle or `contenteditable` attribute was left in the saved file.

## Where the cause is

`assets/poster.html`, `searchGrid` / `autoLayout`: rows are fitted to the content for the least empty space, and
type is then grown until the first panel is full. A small reserve (for example, stop growing type one line short of
full in each text panel) would let short edits through. On the other side, the toolbar could re-run the layout by
itself when an edit makes a panel overflow, or at least say so; today the message appears only after Check.

## What happened to it

- The reserve was measured and rejected: one spare line in every text panel costs 6.0% of the type size on
  average over 16 fixtures (`docs/audit/cross-environment.md`, "The four edit scenarios").
- The editor now says at once when an edit no longer fits, names the panel and outlines it, and Print asks first
  (`7b1ed19`, `3ee6183`).
- A repair can be asked for: `render.mjs --layout keep --repair`, or the Repair button with Undo. It moves one row
  boundary within stated limits and does nothing outside them (`48d561d`, `20649a0`). It mends all four cases of
  the table above on every font set tried.
- The four scenarios are unchanged and still fail in the main benchmark: `--layout keep` without `--repair` must
  still refuse. The repair is measured by its own run, `benchmark/repair/`.
