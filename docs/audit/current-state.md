# Current state of the plugin

## Since this audit

Added 2026-12-23, at `72d4c86` (`main` plus 27 commits). The audit below describes `88aa110` and is left as
written; line numbers, counts and "RUN" results are for that commit. What has changed since:

| Finding below | Now | Commit |
| --- | --- | --- |
| Known problem: the default layout drifts on every run | Fixed and tested: a laid-out poster that still fits is left exactly as it is unless a layout better by 1% of the page is found | `0214e94` |
| Named presets move panels without saying | Fixed and tested: every preset keeps the panel order; `--allow-reorder` lets one move panels and the report says `reordered: true` | `0214e94` |
| Known problem: untraced numbers are missed in Chinese text | Fixed and tested, with full-width digits | `72d4c86` |
| Known problem: `1.68` passes against a quote that says `∼ 1.68` | Fixed and tested: `∼` means "about" | `72d4c86` |
| Vector figures got resolution advice (workflow review); no check on a figure drawn out of shape (parity row 7) | Fixed and tested: vector figures are exempt; a figure drawn out of shape fails `images` | `0214e94` |
| Promise 18: a figure replaced after export was not detected | Fixed and tested | `b61ea46` |
| An unfilled template could read PRINT_READY (found by the workflow review) | Fixed and tested: hard check `placeholders`. Required checks are now 19, not 18 | `5897b6d` |
| No anonymity instruction or check (workflow review) | `health.mjs --anonymous` added and tested; it searches text only and does not read pictures | `cdf5d7b` |
| No table extraction | `tables.mjs` added (the tenth script), writing `table-N.md` and `tables.json`; tested. A table written with any warning is marked unchecked and refused as a claim source until compared with the page; rows two captions could claim are written under neither (review C4, fixed) | `72d4c86`, `498e78c` |
| Not examined in this audit: where Playwright and the QR modules are loaded from | Playwright, `jsqr` and `pngjs` are loaded from the plugin folder, `NODE_PATH` and the person's `~/.academic-poster` only; tested. At `72d4c86` the working folder was still searched, which the review showed to be a hole (C1) | `72d4c86`, `e7b418f` |
| Section 9, stale documents | `README.md`, `SECURITY.md`, `PRIVACY.md`, `SKILL.md` and the references were brought up to date after `72d4c86`; a `CHANGELOG.md` was added. Promises 9 (`.bak`) and 10 (dry run) are now stated in `SECURITY.md` as the code does them; the code for them did not change |

Counts: 124 tests at `72d4c86` and 128 at `48ec5a0` (105 at `88aa110`; more since, see CI); `SKILL.md` 335 lines at
`e7b418f` (241); ten scripts (nine); 22 files in the plugin folder (21). `plugin.json` still
says `1.0.3`. Validator: no findings with agy 1.6.3. Release state is unchanged: development and submission
stage; submission and review outcome unknown, to be confirmed by the author.

Still open: multi-hole reporting in the whitespace check; one-page PDF figures in a workspace folder; an
evidence sheet; a CJK font in CI and a rendered Chinese test; the in-page Check dialog and `claims.mjs`
disagreeing; and the other "Partly" and "code only" rows of section 7, which were not re-audited.

**Update 2026-12-24, at `e7b418f` (`main` plus 34 commits), after the
[independent review](independent-review.md):** modules are loaded only from the plugin's folder, `NODE_PATH` and the
person's `~/.academic-poster`, never from the working folder or the poster's folder (`e7b418f`); `placeholders` also
fails an empty panel (`48ec5a0`) and compares whole elements (`e7b418f`); density is a hard failure only for a wall of
text, over 1,500 words/m² with body type under the board's floor (`48ec5a0`, `e7b418f`). At `498e78c` (37 commits)
the other four Major code findings (C4 to C7) are fixed too: unchecked tables are marked and refused as claim sources,
`--redo` takes only the PDF the crop came from, a crop that cuts its picture is marked `?`, and `--anonymous` with
nothing to search for is an error. Status and limits of
every review finding: [review-response.md](review-response.md).

## The audit as written

Audit date: 2026-12-23. Audited tree: branch `feature/v1.1-evidence-layout` at commit `88aa110`
(= `main` at `168afaa` plus 19 commits). **Line numbers below are for `88aa110`.** While the audit ran, two
more commits landed on the branch: `b61ea46` (a stale-picture check in `render.mjs` and `health.mjs`, with one
new test, plus benchmark notes) and `923e3bc` (research documents). They shift `render.mjs` by one line after
line 397 and `health.mjs` by two lines after line 54, and are mentioned where they matter.

Evidence classes used in this document:

- **[CODE]** read in the repository at the commit above.
- **[RUN]** run during this audit in a disposable root container (Node 22, Playwright's Chromium, Poppler),
  with `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1` because the container user is root.
- **[EXPERIENCED]**, **[REPRO]**, **[OBSERVED]**, **[UNVERIFIED]**: taken from the project's hand-off notes,
  with the class given there. They were not re-tested in this audit.

## 1. What it is

An Antigravity plugin made of one skill and nothing else: `plugins/academic-poster/plugin.json`, one skill
folder (`SKILL.md`, five reference files, nine Node scripts, one HTML template). No MCP server, agents, hooks,
rules or sidecars. `agy plugin validate --strict --json plugins/academic-poster` returned `"findings": []`,
`skills: 1`, every other component count `0` **[RUN, agy 1.6.3 in this container]**.

| Part | File | Size | Role |
| --- | --- | --- | --- |
| Manifest | `plugins/academic-poster/plugin.json` | 21 lines | name, version, logo, three suggested prompts |
| Instructions | `skills/academic-poster/SKILL.md` | 241 lines | the seven-step workflow the agent follows |
| References | `references/{inputs,evidence,layout,checks,print}.md` | 584 lines | rules the agent reads on demand |
| Template | `assets/poster.html` | 1,272 lines | CSS, sample content, and one inline script (lines 311–1270) that does layout, measuring, in-page checks and the editing toolbar |
| `render.mjs` | 438 lines | layout, exact-size PDF, preview, 14 layout and print checks |
| `claims.mjs` | 365 lines | numbers on the poster against `claims.json` and the source files |
| `figures.mjs` | 530 lines | figure extraction from PDF, LaTeX or a folder; `figures.json`; `--check` |
| `health.mjs` | 138 lines | runs the three above, 18 required checks, verdict `PRINT_READY` / `NEEDS_REPAIR` / `DRAFT` |
| `variants.mjs` | 202 lines | gallery of looks (style × palette × grid) |
| `drafts.mjs` | 91 lines | gallery of drafts |
| `style.mjs` | 157 lines | palette and column count read from an earlier poster |
| `settings.mjs` | 79 lines | saved preferences in one local file |
| `lib.mjs` | 259 lines | boards, PDF page size, browser launch, request blocking, policy, galleries |

Outside the installed folder: `evals/run.mjs` (the test suite), `evals/fixtures/bio` (the author's own
BioEvidenceBench material plus one CC BY 3.0 scan), `examples/bioevidencebench` (a built poster with reports),
`.github/workflows/ci.yml`, and `README.md`, `SECURITY.md`, `PRIVACY.md`, `TERMS.md`.

## 2. Versions, tags and release state

| Fact | Value | Evidence |
| --- | --- | --- |
| First commit | `35e1019`, 2026-12-18 | `git log` |
| `main` | `168afaa`, 2026-12-22, 41 commits (21 on 12-18, 16 on 12-19, 4 on 12-22) | `git log main` |
| `plugin.json` version on `main` | `1.0.3` | `plugins/academic-poster/plugin.json:6` |
| `plugin.json` version on the branch | `1.0.3`, unchanged | `git diff main..HEAD` does not touch `plugin.json` |
| Tags on GitHub | `v1.0.0` → `7ee2a6c` (annotated), `v1.0.1` → `d016c2d`, `v1.0.2` → `ad5c5b4` | `git ls-remote --tags origin` |
| Tags in the local clone | `v1.0.1`, `v1.0.2` only | `git tag` |
| `1.0.3` | not tagged | same |
| Version bumps | `9d78247` (1.0.1), `b366334` (1.0.2), `a6771e1` (1.0.3) | `git log -S'"version"' -- plugin.json` |
| Branch | 19 commits to `88aa110`, 2026-12-22/23 (`3876788` … `88aa110`; 21 files, +1,265 −213); 21 commits to `923e3bc` by the end of the audit | `git log main..HEAD`, `git diff --stat` |
| Submitted to the Antigravity marketplace | **unknown, to be confirmed by the author** | hand-off notes |
| Review outcome | **unknown, to be confirmed by the author** | hand-off notes |

Things to know about the version numbers:

- **"1.0.3" names several different code states.** The version was set in `a6771e1`; two later commits on
  `main` (`f38344d`, and `168afaa`, which changes how the browser is found and adds the sandbox read-back) kept
  the same number, and so do all 19 branch commits. Until the branch gets its own version, a report that says
  "1.0.3" does not identify the code.
- **`v1.0.1` is not the commit the 1.0.1 test record cites.** `SECURITY.md:174` records the 1.0.1 CI run at
  `5f9fe37`; the tag points to `d016c2d`, nine commits later. The nine change `README.md`, `SECURITY.md` and
  one reference file inside the plugin (`references/checks.md`); no script or template changed
  (`git diff --stat 5f9fe37 d016c2d`). The scripts are the same, but the two references differ.
- `SECURITY.md:233` says `v1.0.0` was moved once during release preparation. The remote shows it as an annotated
  tag on `7ee2a6c`.
- The plugin is in development and submission stage. Nothing in the repository shows it as published, listed
  or approved, and no document should say so.

## 3. Features that exist and work

"Works" here means: the code path exists and at least one test in `evals/run.mjs` exercises it and passed in
this audit's run (106 passed, 0 failed, 0 skipped, 420 s) **[RUN]**.

**Boards and print**
- Named boards A0/A1/A2 portrait and landscape, and any `W x H` with `mm`, `cm` or `in` between 100 mm and
  5,000 mm (`lib.mjs:35-51`). Tests render A1-portrait, 48x36in and 140x90cm and read the PDF page size back.
- Exact-size single-page PDF through Playwright's `page.pdf`, optional bleed up to 25 mm with the masthead band
  run into the bleed (`render.mjs:75-76`, `177-198`); page size read from the PDF's MediaBox (`lib.mjs:67-73`).
- `--portable` writes one HTML file with images as data URLs (`render.mjs:341-355`); a test opens it alone in an
  empty folder, edits, saves and reopens it.

**Layout**
- Coordinate search over row heights, column widths and type scale (`poster.html:601-715`).
- Nine presets including `figure-led` and `best` (`poster.html:740-859`). `best` scores candidates on empty
  space, figure area, small figures, shrunk type, bare patches, cramped text and reordering, keeps the author's
  panel order unless `--allow-reorder`, and prefers the page as it stands (`poster.html:783-839`).
- `--layout rows` (keep columns), `--layout keep`, `--dry-run` with `--preview <png>` (`render.mjs:19-33`).
- Six styles, eight named palettes, style parts (`render.mjs:85-93`).
- Overflow detection: panel, grid, split halves, flow nodes, stat cards, table cells, text spilling under its
  block, overlapping siblings (`poster.html:453-463`, `480-540`).
- Bare-patch detection: largest empty rectangle per panel on a 40×40 grid (`poster.html:548-596`), and blank
  strips around a figure whose shape does not suit its box (`letterboxPct`, `poster.html:505-519`).
- Headline numbers shrink to fit their card, down to 55% (`poster.html:434-450`).

**Evidence**
- `claims.json` with five statuses; quotes must be in the source and contain the value with the same digits,
  sign, exponent, comparison sign, percent sign and unit word (`claims.mjs:163-222`); `cell` pins a table column
  (`claims.mjs:208-217`); declared rounding only (`claims.mjs:191`).
- Derived claims recomputed from settled inputs (`claims.mjs:231-256`).
- Every untagged number in visible text is an `UNTRACED_NUMBER`, also when it equals some claim's value
  (`claims.mjs:293-325`); qualifiers must sit beside their number (`claims.mjs:272-289`).
- Source files are confined to the sources folder after resolving links (`claims.mjs:126-136`); a PDF source is
  read through `pdftotext` (`claims.mjs:142`).
- Hand edits in the browser are marked and stay unsettled until the record agrees and `--accept-edits` is run
  (`claims.mjs:262-268`, `332-340`).

**Figures**
- From a PDF: captions found, region above the caption cropped at 600 dpi, margins trimmed, small lettering
  measured (`lettering_pt`), suspicious crops marked `?`, missed figures named, tables named as not extracted
  (`figures.mjs:235-394`). `--crop`, `--redo` (same box at another dpi), reruns merge with the earlier manifest
  (`figures.mjs:396-410`, `480-`).
- From LaTeX: `\includegraphics` followed to files; PDF figures drawn as SVG and PNG (`figures.mjs:416-460`).
- From a folder: image files collected, links and hidden files skipped (`figures.mjs:462-478`).
- `--check`: every figure image on the poster must be in `figures.json` with a matching SHA-256
  (`figures.mjs:62-93`).

**Verdict**
- 18 weighted required checks, quality score and coverage reported apart, optional QR check kept out of coverage,
  stages `HTML_VALIDATED` / `PDF_EXPORTED` / `PDF_VERIFIED`, `PRINT_READY` only for the exported PDF while poster
  and PDF are unchanged (`health.mjs:37-65`, `84-97`).

**Safety**
- Browser only through Playwright with `chromiumSandbox: true`; sandbox state read back from the running
  browser's command line; fail closed (`lib.mjs:202-229`). Every page routed through `offline()` (`lib.mjs:171-177`).
  CSP with a script hash (`lib.mjs:236-243`). Active content refused before a browser starts (`lib.mjs:246-258`,
  `render.mjs:128`, `238`).
- Outputs built in a temporary folder and placed only at the end; failed versions get `-draft` names; a foreign
  PDF, preview or portable file is backed up as `.bak` (`render.mjs:104-106`, `326-379`, `408-412`).

**Editing in the browser**
- The delivered poster carries a toolbar: inline text editing, panel swap, divider drag, presets, styles,
  colour, undo, in-page Check dialog, save, print (`poster.html:1093-1260`).

## 4. Known problems

From the project's internal evaluation **[REPRO; summaries only, the papers and posters are not in this
repository]** and from this audit.

1. **Layout quality is the weakest area.** In the latest internal round about 14 of 18 builder agents still
   reported layout problems after every script check passed. Script metrics and visual quality disagree. No
   human rating has been done; the judge, builder and fixer were the same kind of agent; thresholds were tuned
   on the same posters.
2. **The default layout is not repeatable.** Four successive runs of `render.mjs poster.html` (default
   `--layout auto`) on a copy of the test fixture gave four different row tracks
   (`0.732fr 1.000fr 0.414fr 0.202fr`, then `0.708…0.381…0.214`, `0.709…0.394…0.202`, `0.735…0.416…0.203`) and
   empty space 1.97%, 1.41%, 1.47%, 2.08% **[RUN]**. Only `--preset best` has a keep-what-fits rule
   (`poster.html:816-821`); the default path (`render.mjs:162-164` → `autoLayout`) has none, and no test checks
   it. See `platform-parity.md`, "Layout stability".
3. **Named presets move panels without saying so.** On the fixture, `--preset results-first`, `hero` and
   `side-by-side` each changed the panel order; the JSON report has no field that says so **[RUN]**.
   `--allow-reorder` governs `best` only. `variants.mjs:57-59` uses these presets for looks.
4. **Untraced numbers are not caught in Chinese text set without spaces.** `准确率达到95%` passes `claims.mjs`;
   `准确率达到 95%` fails with `UNTRACED_NUMBER` as it should **[RUN]**. Cause: a letter straight before a number
   marks it as part of a name (`claims.mjs:81`, `\p{L}` matches CJK characters), and a letter straight after it
   too (`claims.mjs:308`). Full-width digits (`９５％`) and Chinese number words are not read as numbers at all.
   The central hard gate therefore does not hold for a CJK poster.
5. **Evidence false passes and false alarms** **[RUN]**: `1.68` passes against the quote `∼ 1.68` (U+223C is
   not read as "approximately"; `~` and `≈` are). `ViT-B/16` raises `UNTRACED_NUMBER` for `16`. `seed 3`,
   `fold 5`, `layer 12` raise it too. Numbers written as words in running text are never flagged
   (`claims.mjs:307`; documented in `references/evidence.md:76-78`).
6. **The in-page Check dialog and `claims.mjs` disagree.** The browser's own check lists a `.stat-value`
   without `data-claim` on the element itself as untraced (`poster.html:991`); `claims.mjs:327-330` accepts a
   claim on an inner element. On the fixture the in-page facts report `untraced: ["0.60 → 0.95"]` while
   `claims.mjs` passes **[RUN]**. A person who clicks Check sees a problem the scripts do not report.
7. **Figure extraction is heuristic.** Latest internal figure: 59 of 65 automatic crops matched what builders
   finally used **[REPRO]**. Full-width figures on A0 or 48 in boards can fall under 150 ppi at 600 dpi.
   Tables are named but not extracted (`figures.mjs:392`).
8. **Checks pass visibly weak posters** (bare panels, tiny figure lettering, cramped tables) **[REPRO]**.
   `PRINT_READY` is a statement about checks, not about how the poster reads.
9. **No real Antigravity agent run exists.** The CLI in the audit container is not signed in; a full
   unprompted build in an Antigravity session has not been run **[EXPERIENCED]**.

## 5. Test coverage

`evals/run.mjs`: 105 tests at `88aa110` (81 `test(...)` calls plus a 21-row and a 3-row table), 106 from
`b61ea46`. The run in this audit was of the tree that became `b61ea46`: 106 passed, 0 failed, 0 skipped **[RUN]**. 44 tests need a browser, 6 need Poppler.
CI on `main` at `168afaa` recorded 88 passed **[EXPERIENCED]**.

| Area | Tests | What they cover |
| --- | --- | --- |
| Package | 6 | manifest fields; one skill and no MCP, agents, hooks or `package.json`; `SKILL.md` frontmatter, size and links; scripts parse and contain no network module, `fetch`, shell or `eval`; template has no external URLs; no dead local links in the four top-level docs |
| Evidence (`claims.mjs`) | 46 | fixture passes; untraced and untagged numbers; labels and affiliation marks; ranges; PDF source; names with digits; paraphrased quote; wrong column; number words inside a claim; 21 near-miss numbers (sign, percent, comparator, exponent, unit, sample size, rounding); declared rounding; sources root; quote order; hand edit and `--accept-edits`; derived value and formula; dropped qualifier; missing source; path and link escapes; no `claims.json` |
| Figures (`figures.mjs`) | 8 (+1 in section 6) | `--check` pass, changed, unlisted, remote; relative manifest paths; PDF captions, hand crop, merge on rerun; wrapped figure, caption without colon, heading above a figure; crop that holds sentences marked `?`; folder scan skips links and hidden files |
| Layout and print (`render.mjs`) | 33 | three board sizes; bleed; overflow from large type; squeezed figure; web image never requested; no browser; dry run; `.bak`; active content refused; CSP; portable file; four sandbox and browser tests; failed check never replaces a pass; `figure-led`; inner overflow; figure lettering; body type; `best` keeps order and a fine page; `--layout rows` and dry-run preview; bare panel named; figures uncapped unless marked; wide headline number; every style and palette; round 4 refused |
| Verdict (`health.mjs`) | 4 (+2 in section 4) | `PRINT_READY` only for the exported, unchanged PDF; committed example is `PRINT_READY`; unreadable source gives `DRAFT`; failed gate gives `NEEDS_REPAIR`; `--report`; optional checks apart |
| Galleries, style, settings, install | 9 | looks made, foreign files kept, pick; no part-empty look when fuller ones exist; Check dialog does not parse text as HTML; clean install from the plugin folder alone; identical drafts; palette from an image; settings save, show, forget |

All browser tests use one content fixture (`evals/fixtures/bio`: six panels, four figures, A1 portrait,
English), modified in place by each test.

## 6. User paths no test verifies

| Path | State |
| --- | --- |
| A full build by an agent following `SKILL.md` (any input) | Not tested by the suite. Internal blind builds used a general coding agent, not the Antigravity agent **[REPRO]** |
| Any run inside an Antigravity session (desktop, web local, web Remote, CLI) | Not run. One manual probe in Remote rendered the template **[OBSERVED]** |
| LaTeX input (`fromLatex`, `figures.mjs:416-460`) | No test |
| Folder input that copies image files (`fromWorkspace`) | Only the link and hidden-file rule is tested |
| Abstract-only input, research in progress with no paper | Guidance in `references/inputs.md`; no test beyond the clean-install build |
| Chinese, bilingual or other non-Latin posters | No test. The missing-glyph check exists (`poster.html:954-967`); see known problem 4 |
| Mathematics (MathML) beyond one overflow case | No rendering or font test |
| A0, A2, landscape A-series, 36x48in, 72x48in | Not rendered in tests (A1-portrait, 48x36in, 140x90cm are) |
| 2, 3 and 4 column grids as such | `columns-2` appears in two dry runs; `columns-3`, 4 columns never |
| Repeating the default layout | No test (see known problem 2) |
| Toolbar: panel swap, divider drag, preset and colour buttons, undo, print | No test. Tested: inline edit and save in the portable file; the Check dialog's text handling |
| Replacing one figure, then re-checking | Covered from `b61ea46` by "health: a picture replaced after export makes the PDF stale…"; not at `88aa110` |
| Changing board size on a finished poster, portrait to landscape | No test of the result's quality; only that three sizes fit |
| Anonymous poster (double-blind venue) | No guidance in `SKILL.md` or references, no test |
| `style.mjs` on a PDF; `settings.mjs` with a logo or reference file | No test |
| `drafts.mjs` gallery output beyond `--require-distinct` | No test |
| QR decoding with `jsqr` and `pngjs` present | No test; the decoder is not installed in CI |
| macOS, Windows, Node 18 and 20 | No run. CI is Ubuntu 24.04, Node 22 only (`.github/workflows/ci.yml:13-19`), while the README states Node 18 or later (`README.md:88`) |
| `agy plugin validate` | Not run in CI or by the suite; run by hand |

## 7. Privacy and security promises, and what backs each

"Test" names are from `evals/run.mjs`. "Code only" means the behaviour is in the code but no test would fail
if it were removed.

| # | Promise (where) | Backing | Verdict |
| --- | --- | --- | --- |
| 1 | No MCP server, agent, hooks, rules, sidecar or persistent service (`SECURITY.md:19`) | Test "package: one skill, no MCP config, agents, hooks or package.json"; validator component counts **[RUN]** | Backed |
| 2 | No account, API key, backend or telemetry (`SECURITY.md:20`, `PRIVACY.md:13`, `README.md:92`) | Test "scripts: all parse; none imports a network module or calls fetch" (a text search of the scripts) | Backed for the scripts. The template's inline script is covered only by "template: no external fonts, scripts, styles or images", which looks for URLs, not for `fetch` or `XMLHttpRequest`; the CSP (`default-src 'none'`, `lib.mjs:239`) blocks them at run time |
| 3 | The scripts make no network requests; the browser refuses every web request (`PRIVACY.md:10-12`, `SECURITY.md:120-122`) | `offline()` at `lib.mjs:171-177`, applied at `render.mjs:139`, `205`, `drafts.mjs:73`, `variants.mjs:186`, `style.mjs:42`; test "render: a web image is never requested, and fails the images check" (local server sees no request) | Backed for `render.mjs`. For the other three scripts: code only |
| 4 | CSP allows one script by hash; a second script does not run (`SECURITY.md:117-119`) | `withPolicy`, `lib.mjs:236-243`; test "policy: a rendered poster carries a policy…" | Backed |
| 5 | Active content is refused before a browser starts (`SECURITY.md:113-116`) | `activeContent`, `lib.mjs:246-258`; `render.mjs:238`; test "render: a poster with another script, a handler or a frame is refused, not rendered" | Backed for scripts, handlers and frames. `javascript:` links, forms, refreshes and head links are code only. The scan is a set of regular expressions, not a parser |
| 6 | Chromium's sandbox is required; no automatic fallback; state is read back (`SECURITY.md:126-129`) | `lib.mjs:202-229`; four tests beginning "sandbox:" and "browser:" | Backed. Note: in a root container (this audit, and the internal builds) every render ran with the sandbox off through the documented override |
| 7 | The skill tells the agent not to set the override (`SECURITY.md:126`) | `SKILL.md:208-209` | Instruction only; nothing can enforce it |
| 8 | Nothing is replaced until the run and its checks pass; failed versions get `-draft` names (`SECURITY.md:79-84`) | `render.mjs:357-379`; tests "render: a failed check never replaces the version that passed", "render: with no browser, nothing is rendered…" | Backed |
| 9 | A file the plugin did not write is backed up before it is replaced (`SECURITY.md:23`, `85-87`) | `place()`, `render.mjs:331-339`; test "render: a file it did not write is kept as .bak…" (PDF only) | **Partly.** `place()` covers the PDF, preview, portable file and `-draft.html`. The report file is written with no ownership check (`render.mjs:411`), and `poster.html` itself is rewritten in place (`render.mjs:368`). `drafts.mjs:65` overwrites `index.html` and its PNG with no check. `variants.mjs:34` overwrites an existing `<name>.before-<letter>.html` |
| 10 | `--dry-run` writes and deletes nothing (`SECURITY.md:88`; `SECURITY.md:66` "changes nothing") | Test "render: --dry-run changes and deletes nothing, even with outputs already there" | **Stale on the branch.** Since `211f4ae`, `--dry-run --preview <png>` writes that picture (`render.mjs:413-422`; `SKILL.md:187-188` says so). A dry run also writes and removes a hidden `.<name>.check-<pid>.html` beside the poster (`render.mjs:143-145`), which `SECURITY.md:66` does mention |
| 11 | Reports hold paths relative to the poster (`SECURITY.md:89`) | `render.mjs:408-412`; `figures.mjs` manifest; tests "clean install…", "figures: manifest paths are relative…" | Backed for files on disk. JSON printed to the terminal holds absolute paths (`render.mjs:398`, `claims.mjs:358`, `figures.mjs:89`, `variants.mjs:194`, `style.mjs` `file`), and the agent reads that output |
| 12 | External programs are started with argument lists, never through a shell (`SECURITY.md:59`) | All calls are `execFileSync`, `spawnSync` or `spawn` without `shell`; the package test rejects `shell: true` and `execSync(` | Backed |
| 13 | Evidence files outside the sources folder are not read (`SECURITY.md:100-103`) | `claims.mjs:126-136`; three tests on roots, sibling folders and links | Backed |
| 14 | Derived formulas are restricted to numbers and operators before `Function()` (`SECURITY.md:104-107`) | `claims.mjs:244-245`; test "claims: a formula with anything but numbers and operators is refused" | Backed. The package test bans `eval(` but would not notice a second `Function(` |
| 15 | Folder scans skip links and hidden files (`SECURITY.md:68`) | `figures.mjs:412`, `468`; test "figures: a folder scan does not follow links or read hidden files" | Backed |
| 16 | Settings live in one local file and can be forgotten (`PRIVACY.md:14-19`, `SECURITY.md:41-44`) | `settings.mjs:22-28`, `68-77`; test "settings: save, show, forget, and refuse bad values" | Backed (through the `ACADEMIC_POSTER_SETTINGS` override; the default path itself is not exercised) |
| 17 | `health.mjs` writes nothing (`SECURITY.md:69`) | It runs `render.mjs --dry-run` (`health.mjs:28`) | Code only. The dry run's hidden temporary copy beside the poster still applies. `health.mjs:10-11` imports `mkdtempSync`, `rmSync` and `tmpdir` and never uses them |
| 18 | `PRINT_READY` describes the exported PDF and no other (`SECURITY.md:158-160`) | `health.mjs:44-65`; test "health: PRINT_READY only for the exported PDF…" | Backed at `88aa110` for the poster HTML and the PDF file. A figure file replaced after export was not detected at that commit; `b61ea46` closes this |
| 19 | Mutation checks were done by the maintainer (`SECURITY.md:177`) | None in the repository | Not reproducible from the repository |
| 20 | Validator reports no findings with agy 1.5.31 and 1.6.1 (`SECURITY.md:172`) | Re-run in this audit with 1.6.3: no findings **[RUN]** | Backed for the branch; not automated |
| 21 | The plugin collects no data (`PRIVACY.md:13`) | Follows from 2 and 3 | Backed as far as 2 and 3 are |
| 22 | The agent treats text in sources as data (`SECURITY.md:30`, `98`) | `SKILL.md:64-65` | Instruction only; no test with a hostile source |

## 8. Antigravity platform limits known so far

| Limit | Class |
| --- | --- |
| The validator checks the manifest and structure. It does not run the skill, so it cannot say whether the skill works where Playwright or Poppler is missing | EXPERIENCED |
| The CLI in the development container is not signed in (`agy usage`, `agy models` ask for sign-in), so no real agent run is possible there | EXPERIENCED |
| A plugin installed locally was not available in Remote sessions. Remote sessions get Marketplace plugins, personal skills uploaded in the Plugins UI (limits shown there: 2 MiB, 100 files), or skills in an attached repository's `.agents/skills` | OBSERVED by the author |
| The Remote environment in one probe: non-root user, Node 22, a system Chrome, no Playwright, no Poppler. After installing `playwright-core` and pointing `--chrome` at the system browser, the template rendered with the sandbox on | OBSERVED, one probe |
| Without Poppler in Remote, PDF input (figure crops, PDF evidence, `style.mjs` on a PDF) cannot work there until it is installed | Follows from the probe and `figures.mjs:53-58`; not tested in Remote |
| Plugin lists differed by surface (desktop 15, web local 12, web Remote 10 on one day) | OBSERVED from screenshots; no official explanation found |
| The author's local install showed plugin 1.0.1 while GitHub had 1.0.3; updates did not arrive by themselves there | EXPERIENCED; mechanism unknown |
| Inside an existing project an older skill named `make-poster` was offered in place of this one | OBSERVED. Possible origin, **UNVERIFIED**: the sibling repository's history up to its 1.1.x carried a skill of that name with Antigravity packaging (see `platform-parity.md`, section 1) |
| Manifest fields in use: `$schema`, `name`, `displayName`, `description`, `version`, `logo`, `author`, `homepage`, `repository`, `license`, `keywords`, `suggestedPrompts` | EXPERIENCED |
| Marketplace review criteria, timelines and outcomes | UNVERIFIED: unknown |
| CLI version: the hand-off notes record 1.5.31; `agy --version` printed 1.6.3 during this audit | EXPERIENCED (both) |

## 9. Documents that are stale relative to the branch

| Where | What it says | What is true at `88aa110` |
| --- | --- | --- |
| `README.md:103` | "Status: version 1.0.3" | The branch carries 19 commits of new behaviour under the same number |
| `SECURITY.md:176` | Last row is "1.0.3 — 88 tests" | 105 tests at `88aa110`, 106 at `b61ea46`; no row for the branch |
| `SECURITY.md:88` | "`--dry-run` writes and deletes nothing" | `--dry-run --preview` writes a picture (row 10 above) |
| `SECURITY.md:66` | lists `render.mjs` options without `--preview`, `--layout rows`, `--allow-reorder` | all three exist (`render.mjs:19-33`) |
| `SECURITY.md:68` | `figures.mjs` "Extraction writes images and `figures.json`" | also `--redo`, which rewrites one crop in place (`figures.mjs:480-`) |
| `SECURITY.md:172` | validator run with agy 1.5.31 and 1.6.1 | not yet recorded for the branch (1.6.3 passes) |
| `README.md:55-56` | "use a venue's board from the table below" | There is no venue table in the README or in `references/print.md` |
| `README.md:89`, `plugins/academic-poster/README.md` | no mention of figure resolution guidance, `--redo`, the stricter untagged-number rule, PDF sources | present in `SKILL.md` and references |
| `docs/images/*.png` | last changed in `f38344d` on `main` | not regenerated after the layout, whitespace and figure changes; whether they still match current output was not checked |
| `SKILL.md:151-156` | options listed for step 4 | `--allow-reorder` is not mentioned in `SKILL.md` (it is in `references/layout.md:99` and `--help`) |
| `health.mjs:27` comment | "Render into a scratch folder" | it runs a dry run in place; the scratch-folder imports are unused |
| `examples/bioevidencebench` | regenerated on the branch (`53a09c2`) | current: the test "example: the committed BioEvidenceBench example is PRINT_READY as shipped" passed **[RUN]**; `health.json` says quality 92, 18/18, 34/34 |

CI: the workflow runs on pushes to `main` and on pull requests (`.github/workflows/ci.yml:3-6`). The branch had
not been pushed when this was written, so no CI run exists for any of its commits; the 105 and 106 results
are local, as root, with the sandbox off.
