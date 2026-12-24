# Future directions for Academic Poster

Written 2026-12-24 on the branch `feature/v1.1-evidence-layout`. The plugin is in development and submission
stage; nothing here is released, and nothing here has been tried in a signed-in Antigravity session.

This note weighs eight possible next steps. It is a ranking of options, not a plan that has been agreed.

## How to read this

Each statement carries one of these marks, or cites a file where the evidence is.

| Mark | Meaning |
|---|---|
| [REPO] | Read in this repository's code, tests or documents on 2026-12-24 |
| [REPRO] | A number from a run recorded in `docs/benchmark/EXPERIMENTS.md` or `benchmark/results/` |
| [DOC] | Read on an official documentation page, listed in "Platform documentation opened" at the end |
| [OBSERVED] | Seen once by the author, not re-tested (recorded in `docs/research/developer-friction-log.md`) |
| [ASSUMPTION] | A judgement of this note. Not measured |

These marks map onto the five evidence classes of the study and the friction log: [REPO] is Experienced, [REPRO] is
Reproducible experiment, [DOC] is Official documentation, [OBSERVED] is Personal observation and [ASSUMPTION] is
Unverified speculation. Every [DOC] statement was read through a summarising tool and has not been checked against the
raw page.

Three limits apply to everything below.

- **No user research exists.** No researcher has been interviewed and no person has rated a poster
  (`docs/benchmark/BLOCKERS.md`). Every "user value" entry is an [ASSUMPTION] argued from defects that builder
  agents and the benchmark met, not from users.
- **Builder agents are not the Antigravity agent.** The blind-build rounds used a general coding agent in a
  cloud container (`docs/benchmark/EXPERIMENTS.md`).
- **Complexity and maintenance are estimates** in rough sizes: small (days, one file), medium (one to two
  weeks, a new script and tests), large (a new component with its own security review).

Platform compatibility is given for three surfaces: **Local** (the desktop app on the researcher's machine),
**CLI** (`agy` in a terminal) and **Remote** (Remote Agents in a cloud environment). What is known about them:

- Local and CLI: the plugin installs with `agy plugin install` and validates cleanly [REPO]. No end-to-end
  build by a signed-in Antigravity agent has been run on any surface (`docs/benchmark/BLOCKERS.md`).
- Remote: a locally installed plugin was not available there; an uploaded skill was; one probe found Node 22
  and a system Chrome but no Playwright and no Poppler; the template rendered after `npm install
  playwright-core` [OBSERVED]. The documentation says each remote conversation starts in a fresh environment and
  that locally installed plugins, skills and MCP servers are not supported yet in CLI remote sessions [DOC].
  A full build in Remote has not been run.

## Summary

| # | Direction | User value | Complexity | Platform compatibility | Privacy | Maintenance | Testability | Recommendation |
|---|---|---|---|---|---|---|---|---|
| 1 | Interactive HTML editing | High: the hand edit is where delivery breaks today | Medium | Any browser; no platform dependency | None new | Medium: the template is already 1,296 lines | High: the benchmark already drives the toolbar | **Do next**, small scope |
| 2 | Figure replacement | High: a common late change, partly unguarded | Small to medium | Same scripts on all surfaces; PDF crops need Poppler, absent in the Remote probe | None new; keep paths relative | Low | High | **Do next** |
| 3 | Layout alternatives and a human-rating loop | Highest: layout is the weakest area and no score sees it | Small for the loop; medium for a new score | Rating page is a plain file; gallery already works in a browser | Ratings and previews of unpublished work stay local | Low for the loop | Medium: the tool is testable, the ratings need people | **Do next**, the loop first |
| 4 | Conference-specific templates | Medium | Small as a requirements file; large as maintained venue templates | No dependency | Low; anonymity is the sensitive part | High if venue data is shipped; low if the user supplies it | High | **Later**, as a user-supplied requirements file; **do not** ship venue-named templates |
| 5 | Scientific evidence inspection | High for co-authors and supervisors | Medium for an evidence sheet; large for numbers inside figures | Static HTML or Markdown on all surfaces | The sheet quotes sources: must not travel with the poster by default | Low to medium | High for the sheet; low for figure pixels | **Do next** (sheet); **later** (figures) |
| 6 | Accessibility | Medium to high; a requirement for some venues and readers | Small per check | Tagged PDF depends on the browser build | None | Low | High | **Later**, two small checks first |
| 7 | Author collaboration without a server | Medium | Small to medium | Files only; platform comment features unverified for a poster file | Depends on what is put in the shared folder | Low | Medium | **Later**; start with a poster diff |
| 8 | Optional MCP Apps architecture | Unproven | Large | Desktop app only, by the documentation; CLI gets plain-text tools; Remote not documented | Adds a long-lived process and a new trust boundary | High | Low without a signed-in session | **Do not do now**; write the decision record, revisit on evidence |

## 1. Interactive HTML editing

**Today.** The delivered `poster.html` carries a screen-only toolbar (`assets/poster.html`, `buildTools`)
[REPO]: Edit (inline text on headings, paragraphs, list items, stat cards, captions, table cells and the
footer), Swap (exchange two panels), draggable row and column dividers, Layout (search again), a preset list, a
style list, type smaller and larger, masthead and accent colours with a 4.5:1 title contrast floor, Undo,
Check (overflow, images that do not load, headline numbers with no claim, hand-edited numbers, missing glyphs,
word count), Save HTML (a Blob download) and Print. A traced number edited by hand is marked and reported as
user-modified until `claims.mjs --accept-edits` agrees with the source.

**What a researcher still cannot do without touching markup or asking the agent** [REPO]:

- replace, add or remove a figure (no file input, no drop target in the template);
- add, delete, split or merge a panel, or add a list item or table row other than by typing inside one;
- undo a text edit through the toolbar: `snapshot()` is taken for drags, swaps, layouts, presets, styles and
  type size, not for typing, which relies on the browser's own undo;
- change the board size;
- see the full verdict: the in-page Check says itself that sources and `claims.json` are checked by
  `claims.mjs` and print size by `render.mjs`;
- get the exact-size, checked PDF: Print uses the browser's dialog; the verified PDF comes from `render.mjs`;
- save in place: Save HTML downloads a copy, which then has to be put back beside `fig/`.

**Evidence that this matters.** Adding two words in the browser overflowed a panel in 4 of 8 editing scenarios
when the layout was kept (`benchmark/findings/edit-overflows-kept-layout.md`) [REPRO]. A number edited inside
a sentence is refused but not marked as edited (0 of 3) (`benchmark/findings/README.md`) [REPRO]. Commit
`48ec5a0` makes a kept layout that overflows say how to refit; the full re-run at `48ec5a0` (634 pass, 4 fail of 638)
still has four such overflows, which `--layout rows` recovers (`docs/benchmark/EXPERIMENTS.md`).

- **User value.** High [ASSUMPTION]: the last edits before printing are made by the researcher, often without
  the agent, and that is where a print-ready poster stops being one.
- **Implementation complexity.** Medium. Live overflow warning while typing and text edits on the undo stack
  are small. Adding panels and figures in the page is larger and collides with the provenance rule (direction 2).
- **Platform compatibility.** The poster is a file opened in a browser: no dependency on Local, CLI or Remote.
  Whether a poster file opened inside the desktop app's own viewer keeps the toolbar working is unverified.
- **Privacy implications.** None new while the page stays without network access; the CSP and script hash
  must keep covering any added code.
- **Maintenance cost.** Medium. The template is 1,296 lines and every editing feature is code that ships
  inside every poster a user keeps; an old poster keeps its old toolbar.
- **Testability.** High. The benchmark already opens posters with `#tools` and drives the toolbar (16 `edit`
  scenarios in run `20261224-ae2d931`).

**Recommendation: do next, narrowly.** Smallest useful first step: while Edit is on, re-measure after each
input and show "this panel no longer fits: press Layout" in the toolbar message, and push text edits onto the
undo stack. Do not add in-page figure or panel creation until direction 2 has settled how provenance is kept.

## 2. Figure replacement as a first-class operation

**Today.** After `b61ea46` a replaced figure makes the PDF stale and withdraws PRINT_READY until the poster is
rendered again; `figures.mjs --redo <figure> --dpi 1200` re-crops one figure and keeps its record; the skill
text has a "replacing a figure" procedure (`CHANGELOG.md`, `docs/audit/workflow-review.md` journey 6) [REPO].
Still unchecked, by the same review: the caption, the alt text and sentences that describe the old figure;
numbers printed inside the new chart; the old record left in `figures.json` ("5 listed" for 4 used). The
operation is five manual steps across two scripts and the markup.

- **User value.** High [ASSUMPTION]: a new run of an experiment the week before a conference is ordinary, and
  the failure mode (a new chart beside old numbers) is a scientific error, not a cosmetic one.
- **Implementation complexity.** Small to medium: one command, for example `figures.mjs --replace <old>
  <new>`, that registers the new file under a new name, rewrites the `<img src>`, lists every claim and
  sentence in that panel for review, prunes the unused record, and prints the one render command to run.
- **Platform compatibility.** The same Node script everywhere. A replacement cropped from a PDF needs Poppler,
  which the Remote probe did not find [OBSERVED]; a replacement from an image file does not.
- **Privacy implications.** None new. The provenance record must keep relative paths, as reports do now.
- **Maintenance cost.** Low: it composes code that exists.
- **Testability.** High: the journey 6 table in `docs/audit/workflow-review.md` is already a test script, and
  the benchmark has swapped-, stretched- and cropped-figure cases that were all refused [REPRO].

**Recommendation: do next.** Smallest first step: `figures.mjs --prune <poster.html>` plus a report line
"claims and captions in the panel of the replaced figure: review these", which needs no markup rewriting. What
it cannot do must be printed every time: numbers inside the picture are not read.

## 3. Visual layout alternatives and a human-rating loop

**Today.** `variants.mjs` builds a gallery of looks (styles, palettes and grids of the same checked content;
eight shown in `README.md`) and leaves out a look with a part-empty panel when fuller ones exist [REPO].

**The finding that shapes this direction.** The quality score does not separate good pages from bad: over 262
print-ready scenarios it lies between 94 and 100, with 146 at 96, while independent measurements spread widely
(largest blank rectangle in a panel 1.2% to 38.1% of the page; body type 18 to 42.7 pt; smallest figure
lettering 3.1 to 55.8 pt) (`benchmark/findings/quality-score-is-flat.md`) [REPRO]. In blind builds about 10 of
18 and then about 14 of 18 builder agents reported layout problems on pages that passed every check; a
`figure-led` layout that scored well was called poor by 5 builders and removed from the automatic candidates
(`docs/benchmark/EXPERIMENTS.md`, `DECISIONS.md` 4) [REPRO]. Builder, judge and fixer were the same kind of
agent, thresholds were tuned on those posters, and no person has rated any of them.

So more alternatives are not the gap. The gallery can already produce more looks than anyone can rank, and the
ranking it would need does not exist.

- **User value.** Highest of the eight [ASSUMPTION], because layout is the weakest measured area and every
  layout decision since round 3 was tuned against agents' notes.
- **Implementation complexity.** Small for the loop: a rating page, ten to twenty previews, two or three
  raters, a join against the script metrics. Medium for what follows: a score built from the advice measures
  on their real ranges, as the finding proposes, fitted to the ratings.
- **Platform compatibility.** A static page and PNG files: any browser. No platform feature needed.
- **Privacy implications.** Previews of unpublished posters must be rated from a local folder. Public rating
  material has to be synthetic or the author's own; the benchmark's 54 cases are synthetic [REPO].
- **Maintenance cost.** Low for the tool. A fitted score needs re-fitting when the template changes.
- **Testability.** The tool: high. The result: it depends on people. With few raters, agreement between them
  must be reported before any threshold moves.

**Recommendation: do next, and first.** A prototype exists: `experiments/rating-page/` writes one offline page
that hides the script metrics until the scores are saved, shuffles the order and exports JSONL; its smoke test
passed on the 18 sample previews of run `20261224-ae2d931`. Smallest first step: the author and one other
person rate those 18 previews (about half an hour each [ASSUMPTION]); compute rank correlation of `overall`
with `quality_score` and with each measured quantity. That one table says whether to rebuild the score, and on
which measures.

## 4. Conference-specific templates

**Today.** Named boards A0, A1 and A2 in both orientations, any custom `--size`, optional bleed, and a rule
in the skill never to take a size from a venue's name but to ask for width, height and unit
(`references/print.md`) [REPO]. `health.mjs --anonymous` searches the poster's text, attributes and PDF for
given names; it does not read pictures (`references/checks.md`) [REPO]. In the benchmark, `--size` to a
narrower board failed in 16 of 42 scenarios and two bleed values failed on correct PDFs
(`benchmark/findings/`) [REPRO]; commit `48ec5a0` addresses both; the re-runs at `48ec5a0` and `498e78c` show neither failing.

Venue requirements change from year to year, differ between tracks, and are published by the venues, not by
this project. A template named after a venue would go stale silently, and a venue's name or mark on a template
could read as an endorsement the project does not have.

- **User value.** Medium [ASSUMPTION]. The costly mistake is the wrong board size or a broken anonymity rule;
  both are already answered by asking the person and by one check.
- **Implementation complexity.** Small for a requirements file the user or agent fills from the call for
  posters (`venue.json`: width, height, orientation, bleed, anonymous yes or no, required elements such as a
  poster number, a QR code or a funding line) and a check that reads it. Large for a maintained library.
- **Platform compatibility.** No dependency. Looking a venue's rules up online is the agent's action, needs
  the person's consent under the skill's rules, and is outside the plugin's scripts.
- **Privacy implications.** Low. A submission id or track in the file is not secret; the anonymity term list
  holds the authors' names and must stay out of anything shared.
- **Maintenance cost.** High if venue data ships with the plugin; low if the person supplies it.
- **Testability.** High: a requirements file is a fixture; the anonymity cases (AP-010) already exist.

**Recommendation: later, in the user-supplied form; do not ship venue-named templates or venue marks.**
Smallest first step: confirm in the next run (the runs at `48ec5a0` and `498e78c` already show) that `--size` to a narrower board and the bleed tolerance
now pass, since a requirements file is worthless while a size change can fail.

## 5. Scientific evidence inspection

**Today.** The strongest part of the product. Every number in the poster's text is checked against
`claims.json` and each Verified quote against its source; `tables.mjs` lets a claim cite a table column
[REPO]. Blind-build rounds 4 and 5: 605 and 602 numeric claims, 0 unsettled under the strict check; in round 3
the strict re-check passed 22 of 27 posters after 31 untagged numbers had been waved through
(`docs/benchmark/EXPERIMENTS.md`) [REPRO]. Under mutation, 558 of 559 single-edit mutants were caught
(`benchmark/findings/README.md`) [REPRO].

**The gaps.**

- The output is a console report and JSON. A co-author or supervisor who did not run the scripts has nothing
  to read: no page that puts each number on the poster beside its quote, source, location, status and
  qualifiers.
- Numbers inside figure images are not read (`docs/audit/workflow-review.md`, journeys 6 and 9). Lettering
  size is measured only for crops from a PDF; in 59 benchmark renders a chart's lettering would print under
  12 pt with no warning (`benchmark/findings/README.md`) [REPRO].
- `data-noclaim` spans are the one escape hatch; listing them in reports was proposed in the workflow review.
- Tables retyped from a source other than a PDF have no cell-level check.

- **User value.** High [ASSUMPTION]: the person accountable for the numbers is often not the person at the
  keyboard. A sheet they can read in five minutes turns a script's verdict into a human review.
- **Implementation complexity.** Medium for `claims.mjs --sheet evidence.html` (or Markdown): a static file,
  text escaped, no script needed. Large and uncertain for figure pixels: reading values off a raster chart is
  a research problem; reading the text layer of a vector figure is feasible only for PDF and SVG sources.
- **Platform compatibility.** A static file on every surface. The documentation says the desktop app shows
  PDFs and interactive HTML artifacts and that Remote renders HTML artifacts in the conversation [DOC]; whether
  a sheet written by a skill script is shown that way is unverified.
- **Privacy implications.** The sheet quotes the sources, which may be unpublished. For anonymous posters the skill
  already says to deliver only `poster.pdf` and `poster-portable.html`, because the working files quote the
  source; the sheet must be a separate file, never embedded in the poster, and named in the delivery report
  as "contains source text".
- **Maintenance cost.** Low to medium: one more rendering of data the script already has.
- **Testability.** High for the sheet (every claim on the poster appears exactly once; no value differs from
  the JSON report). Low for figure numbers.

**Recommendation: do next for the sheet; later for figures.** Smallest first step: the sheet as Markdown from
the existing `--json` report, with one section "not checked by any script" that lists each figure and each
`data-noclaim` span so the reader knows where to look with their own eyes.

## 6. Accessibility

**What the scripts test today** [REPO]:

| Aspect | State |
|---|---|
| Text contrast | Checked: WCAG AA (4.5:1, 3:1 for large text), advice only, weight 10 in the score |
| Colour-blind vision | Checked for text contrast under simulated colour-vision deficiency; the palette of figures is not examined |
| Minimum type size | Checked: body under 24 pt × √(board area ÷ A0 area), and any text under the note size (advice) |
| Figure lettering | Measured for PDF crops only (`lettering_pt`); SVG and PNG figures from a workspace are not judged |
| Alternative text | Not checked. The layout reference shows `alt` in its example; `docs/audit/workflow-review.md` notes it is "checked by nothing" |
| Document language | The template declares `lang="en"`; nothing sets or checks it for Chinese or bilingual posters |
| Reading order | Panels keep the author's order unless `--allow-reorder`; no check compares the order in the file with the order on the page or in the PDF |
| Tagged PDF | `render.mjs` calls `page.pdf()` with no tagging option; the exported PDF's structure is not examined |

- **User value.** Medium to high [ASSUMPTION]. Some readers need it, a shared PDF outlives the session, and
  small type and low contrast hurt every reader at two metres.
- **Implementation complexity.** Small per item: an `alt-text` advice (every figure has alternative text that
  is not its file name); `lang` set from the content; a tagged-PDF trial.
- **Platform compatibility.** No platform dependency. Tagged output depends on the Chromium and Playwright
  versions present; the Remote probe found a system Chrome driven through `playwright-core` [OBSERVED], so the
  option's availability there is unverified.
- **Privacy implications.** None. Alternative text is searched by the anonymity check already [REPO].
- **Maintenance cost.** Low. A tagged PDF may change file size and text extraction, which the print checks read.
- **Testability.** High: each is a fixture and an assertion. Whether a screen reader reads a tagged poster in
  a sensible order needs a person.

**Recommendation: later, but the two small checks are cheap.** Smallest first step: the `alt-text` advice and a
one-day trial of tagged export on the example poster, recording page size, text extraction and reading order
before and after. Do not claim conformance to any accessibility standard on the strength of script checks.

## 7. Author collaboration without a server

**Today.** A poster is a folder: `poster.html`, `fig/`, `claims.json`, reports, and optionally one portable
file with the images inside [REPO]. A co-author can open it and edit it; a hand-edited number is flagged.
Nothing records who changed what, nothing shows the difference between two versions of a poster, and there is
no place for a comment that is not an edit.

- **User value.** Medium [ASSUMPTION]. Posters have several authors and one deadline; the usual channel is a
  PDF in an email with remarks in the message.
- **Implementation complexity.** Small to medium for `poster-diff.mjs old.html new.html`: text changed per
  panel, numbers changed with their claim status, figures changed by hash, panels moved. Medium for comments
  kept in a side file. Merging two edited copies is large and not proposed.
- **Platform compatibility.** Files only. The documentation says that in the desktop app a reader can select
  text in an interactive HTML view and choose Comment or Add to Chat [DOC]; whether that applies to a poster
  file a skill wrote, and whether the agent then acts on it, is unverified.
- **Privacy implications.** The folder holds the source quotes and working files. The skill's delivery rule for
  anonymous posters (PDF and portable HTML only) is a sound default for any copy that leaves the group; a
  review bundle that includes the evidence sheet is a deliberate choice the person makes.
- **Maintenance cost.** Low for a diff; it reuses the HTML reader in `claims.mjs`.
- **Testability.** Medium to high: pairs of fixtures with known differences; the benchmark's editing scenarios
  supply them.

**Recommendation: later.** Smallest first step: the diff, printed as text, run by the agent when a co-author's
copy comes back. It serves direction 1 as well (what did my hand edit change?).

## 8. An optional MCP Apps architecture

**What the documentation says** [DOC]. A plugin can bundle skills, MCP servers, subagents, rules, lifecycle
hooks and sidecars. MCP Apps let an MCP tool ship an interactive HTML view: inline in the chat, in a side
panel, as a full page, or as a viewer for claimed file extensions. An MCP server is required. The desktop app
renders these views from version 2.34.0; the CLI and IDE run the same tools as plain-text tools with no view.
The view runs in an isolated frame with no persistent browser storage and network access denied by default; it
can read a local file through the host up to 10 MiB, write local files when the host grants it, and call its
own server's tools. The page does not say how MCP Apps behave in Remote or on mobile. Separately, the app has a
built-in generative-UI command whose widgets cannot access the user's files. None of this has been tried by
this project.

**What it could add** [ASSUMPTION]: the looks gallery and the rating page as a side panel with a click
returned to the agent instead of "pick one by letter"; the evidence sheet as a live view; a poster viewer
for `poster.html` with the verdict beside it.

**What it would cost against the plugin's promises.**

- *Skills-only.* A server process is a second component with its own lifecycle, packaging
  (`mcp_config.json`) and review surface. `DECISIONS.md` 2 keeps the plugin skills-only.
- *Local-first, no network.* A local stdio server need not use the network, and the view is network-denied by
  default, so the promise can be kept; it would have to be re-proved, since today's proof is that the
  scripts block requests and nothing stays running.
- *Security model.* Today untrusted paper content reaches only a sandboxed browser that exits. A view that
  can read and write local files through the host, and call tools, is a new trust boundary for content that
  came from a PDF.
- *Reach.* By the documentation the views exist in the desktop app only. The CLI would get plain-text tools
  that duplicate the scripts; Remote is undocumented for MCP Apps, and locally installed MCP servers are "not
  supported yet" in CLI remote sessions. The plugin's present design degrades evenly: a file in a browser.

- **User value.** Unproven. Each candidate view already works as a static page in a browser.
- **Implementation complexity.** Large: server, view code, packaging, a second security review, a second
  test harness.
- **Platform compatibility.** Desktop app only for the views [DOC]; CLI partial; Remote unknown.
- **Privacy implications.** Manageable but real: file access granted to a view, and a process that persists.
- **Maintenance cost.** High: a versioned platform contract to follow, in addition to the scripts.
- **Testability.** Low in this project's environment: `agy` is not signed in, so no view could be exercised.

**Recommendation: do not do now; the plugin stays skills-only.** Smallest useful step: a one-page decision
record with the entry conditions below, and a ten-minute check in a signed-in desktop app of what happens when
the agent is asked to show `gallery.html` or `rate.html` as it is. If the app already shows a skill's static
HTML beside the conversation, most of the assumed gain needs no server.

Entry conditions for revisiting: (a) a signed-in build shows that choosing a look or reviewing evidence in the
conversation is a measured point of friction; (b) a static page cannot remove it; (c) the view can be an
optional add-on in a separate plugin, so the reviewed skills-only plugin is unchanged.

## Ranked shortlist

1. **Human-rating loop for layout (direction 3).** It is the only item that produces evidence the project
   lacks, it is the cheapest, the tool exists as a prototype, and its result decides how much of directions 1
   and 3 is worth building.
2. **Evidence sheet for co-authors (direction 5, sheet only).** It extends the product's strongest and most
   distinctive part to the people who are accountable for the numbers, with a static file and no new risk
   beyond a delivery rule.
3. **Figure replacement, with the live overflow warning from direction 1.** Both guard the last days before
   printing, where measured defects sit (4 of 8 edits overflow; captions and in-figure numbers unchecked).

**What evidence would change this ranking.**

| Evidence | Effect |
|---|---|
| Two raters' `overall` scores correlate well with the present quality score | The score is less broken than the finding suggests; direction 3 drops, 5 moves first |
| Raters disagree with each other as much as with the scripts | A fitted score is not attainable from a small panel; keep hard gates, stop tuning advice thresholds, favour directions 1 and 2 |
| A signed-in end-to-end build fails on Local or Remote for a basic reason (missing Playwright or Poppler, the skill not offered) | Everything here waits; the runtime path comes first (`docs/benchmark/NEXT-STEPS.md` item 1) |
| A real session shows authors rarely edit after delivery, or always go back through the agent | Direction 1 drops; the diff in direction 7 loses its second use |
| A venue or funder the author targets requires tagged PDFs or alternative text | Direction 6 moves into the top three |
| Users ask for venue presets more than for anything else | Direction 4 moves up, still as a user-supplied requirements file |
| The desktop app shows a skill's static HTML pages inline, with a way to return a choice | Direction 8's assumed gain is available without a server; it stays "do not do" |
| The desktop app cannot show them, and choosing a look by letter is a measured drop-off | Direction 8 meets entry conditions (a) and (b); build it as a separate optional plugin |
| A benchmark run shows the size, bleed or edit findings open again (at `498e78c` size and bleed are closed; the edit finding remains on four posters) | Those fixes come before any new feature |

## Platform documentation opened

Opened on 2026-12-24 through a fetch tool that returns a summary of each page with quoted sentences. The
statements marked [DOC] above are paraphrases of those summaries. They should be read again on the page itself
before being quoted anywhere public; the documentation may change.

| Page | Used for |
|---|---|
| https://antigravity.google/docs | The list of documentation pages |
| https://antigravity.google/docs/build-plugins/ | What a plugin can bundle; the pointer to MCP Apps for interactive views |
| https://antigravity.google/docs/mcp-apps/ | View types, the server requirement, surfaces, frame isolation, file access and limits |
| https://antigravity.google/docs/artifacts/ | Artifact types per surface; Comment and Add to Chat on interactive HTML views |
| https://antigravity.google/docs/remote-agents/ | Fresh environment per conversation; local plugins and skills in remote sessions; HTML artifacts in Remote |
| https://antigravity.google/docs/learn/choosing-a-surface/ | Checked for a feature matrix across surfaces; the page has none |
| https://antigravity.google/docs/commands/generative-ui/ | The built-in generative-UI command: desktop app only, widgets isolated from files |

## Not verified

- Any behaviour in a signed-in Antigravity session, on any surface: whether the app displays `poster.html`,
  `gallery.html`, an evidence sheet or `rate.html` written by a skill, and whether comments on them reach
  the agent.
- How MCP Apps behave in Remote or on mobile: the pages opened do not say.
- Whether the Chromium builds in use can export a tagged PDF, and what that does to the print checks.
- Whether the fixes in `48ec5a0` close the findings cited here: the re-runs at `48ec5a0` and `498e78c` show the size and bleed findings closed and the edit finding still open on four posters.
- Every user-value judgement: no researcher was asked.
- The rating page outside Chromium, and with real raters: only a scripted smoke test was run.
