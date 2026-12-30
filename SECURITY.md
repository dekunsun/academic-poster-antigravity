# Academic Poster · Security and architecture

Academic Poster turns research materials into editable HTML posters and printable PDFs. Researchers often work
with unpublished results. Before using the plugin, check what your Antigravity session can access and which
outputs you intend to share.

Each statement on this page points to the code, test or workflow run behind it, so it can be checked
independently.

This page covers how the plugin runs and what it can touch. What happens to your data is stated in
[PRIVACY.md](PRIVACY.md), and the conditions of use in [TERMS.md](TERMS.md).

## At a glance

| Area | Scope |
| --- | --- |
| **Maintainer** | Dekun Sun, independent developer |
| **Installed component** | [One skill](plugins/academic-poster/skills/academic-poster/SKILL.md) with local Node.js helpers. Only [the plugin directory](plugins/academic-poster/) is installed. Examples, CI and tests stay outside it. |
| **Runtime** | No MCP server, custom agent, hooks, global rules, sidecar or persistent service. Helpers run on demand and exit. |
| **Accounts and data collection** | No additional account, API key, OAuth client, developer-operated backend or telemetry. Antigravity and its model provider process session inputs under their own terms. |
| **Dependencies** | Node.js; Playwright, driving its own Chromium or a Chrome, Chromium or Edge already installed; Poppler. No additional API keys, accounts or developer-operated services. |
| **Rendering** | Playwright drives Chromium in the execution environment with its sandbox on and web requests blocked. Without a working browser, or when the sandbox cannot start, nothing is rendered, the poster HTML is kept and the result is `NOT_VERIFIED`. The limits are in [browser controls](#browser-controls). |
| **Existing files** | Outputs are built in a temporary folder and moved into place only when the run and its checks pass. A failed version is saved under separate `-draft` names. A PDF, preview or single-file poster that the plugin did not write is backed up before it is replaced; the limits of that backup are in [file preservation](#file-preservation). |
| **Software licence** | [MIT](LICENSE), also [included in the plugin](plugins/academic-poster/LICENSE). Research content and third-party assets have separate terms. |
| **Evidence** | [Validation and test coverage](#validation-and-test-coverage) · [Reproduce the checks](#reproduce-the-checks) |

## Data access and retention

The agent reads relevant project materials, which may include a manuscript, LaTeX sources, a README, results
tables and figures. The skill tells the agent to treat embedded instructions as research data and to use
existing results without running the research project's code. These instructions guide the agent. Antigravity
and the host environment determine its actual file permissions.

Before processing confidential work, confirm that you may share it with your agent and model provider. Local
rendering does not make the entire session offline. See [Privacy](PRIVACY.md).

Before publishing, inspect the output folder. The editable HTML, previews, reports and galleries can contain
unpublished findings. `claims.json` can include verbatim source excerpts, the `tables/` folder written by
`tables.mjs` holds the paper's tables as text, and `figures.json` can identify source files. Share only the
intended deliverables. Generated files remain in the workspace until removed.

Optional preferences are written by `settings.mjs save` and deleted by `settings.mjs forget`. The default file
is `~/.config/academic-poster/style.json` on macOS and Linux or `%APPDATA%\academic-poster\style.json` on
Windows. Set `ACADEMIC_POSTER_SETTINGS` to override its location. Removing preferences leaves generated posters
and evidence files intact.

## Execution and dependencies

The [helper scripts](plugins/academic-poster/skills/academic-poster/scripts/) use Node.js 18 or later and its
built-in modules, plus up to three npm packages when they are installed: Playwright (rendering), and `jsqr` with
`pngjs` (reading QR codes back). They do not install software. The agent may suggest installing a missing
dependency. Review any installation separately.

These packages run as ordinary programs with your permissions, not inside the browser's sandbox. They are
therefore looked for in fixed places only: the skill's own folder, the absolute folders on `NODE_PATH`,
`~/.academic-poster`, and Node's own global module folder beside `process.execPath` (`../lib/node_modules` on Unix, `node_modules` on Windows). The poster's folder, the current folder and the folders above the skill are never searched.
Versions up to 1.0.3 also looked in the current folder and the poster's folder: update before working on a poster
folder that came from someone else. The same holds for Poppler, which reads PDF inputs outside the browser's
sandbox: for files you do not trust, work in a disposable container or virtual machine.

An entry on `NODE_PATH` that is not an absolute path (`.`,
`node_modules`) would be resolved against the working folder, so such entries are dropped with a note before
anything is loaded.

| Capability | Local requirement | If unavailable |
| --- | --- | --- |
| Evidence and file checks | Node.js and readable source files | Missing evidence remains unresolved. |
| Layout measurement, PDF and preview | Playwright with a working Chromium browser | No PDF or preview is made, existing outputs are left alone, the poster HTML is kept and the layout checks are `NOT_VERIFIED`. There is no other rendering path. |
| PDF input and figure extraction | Poppler: `pdftotext`, `pdftoppm` and `pdftocairo` | Supply accessible text or figures, or install the required tools. The exported PDF's page size is read from the PDF file directly and needs no tool. |
| Discovery and font checks | Platform utilities such as `which`, `where` and Linux `fc-list` | Review any unverified checks in the report. |

External programs are started with argument lists, never through a shell.

<details>
<summary><strong>File access and changes by script</strong></summary>

| Script | Reads | Writes and side effects |
| --- | --- | --- |
| `render.mjs` | Poster HTML and referenced images | Builds the PDF and preview in a temporary folder and moves them beside the poster (or under `--out`) only when its checks pass, then updates the poster's layout and writes the report. With `--size`, `--preset`, `--style` or `--palette` the change is saved in the poster. `--dry-run` changes no existing file and writes no PDF or report; with `--preview <file.png>` it writes that one picture. `--portable` also writes `<name>-portable.html` with the images inside. Uses hidden temporary HTML copies beside the poster while it measures, dry runs included. |
| `claims.mjs` | Poster, claim records and referenced sources inside the sources folder | Prints a report. With `--accept-edits`, removes the hand-edit mark from numbers whose record agrees with the source, only when the entire ledger and poster pass without failure. |
| `figures.mjs` | PDF, LaTeX folder or image files. Folder scans skip symbolic links and hidden files; single-file inputs refuse symbolic links or symlinked folders pointing outside their parent folder. | Extraction writes images and `figures.json` to the output directory; reruns add to `figures.json`. `--check` verifies every non-logo, non-QR `<img>` (`src` and `srcset`) in `<body>`. `--redo` writes one crop again over the earlier file, at another resolution, and updates its record. A mismatch with the recorded source PDF digest stops the redo. Older records without a digest require manual verification. |
| `tables.mjs` | A PDF, through Poppler | Writes `table-N.md` for each table it can tell into columns, and `tables.json`, to the output directory. These files hold the paper's own text. A table it cannot structure gets no file and is listed with the reason. A table it is unsure of is written and marked `?`: such a file is a guess and can be wrong, including which table it belongs to (found by an independent review on one synthetic PDF). Two captions claiming the same region prevent extraction. Unchecked files carry an explicit marker; an unmarked file that was already edited by the author is kept as `.bak` before a rerun replaces it. |
| `health.mjs` | Poster, evidence and figure records, the last render report (beside the poster, or named with `--report`) and the exported PDF. With `--anonymous @file`, that list of terms. | Prints a report and keeps no file. It runs `render.mjs --dry-run`, which uses a hidden temporary copy beside the poster while it measures and removes it. |
| `drafts.mjs` | Draft posters | Updates draft layouts and previews through the renderer. Creates a gallery, replacing an earlier `index.html` and its picture at the output path without a backup. |
| `variants.mjs` | Poster and `variants.json`, its own list of files | Regenerates looks and the gallery, removing only plain filenames on that list. Stops if a file it needs to write exists and is not its own. Selecting a look with `pick` refuses symbolic links and active content, replaces the poster, and saves the previous version as `<name>.before-<letter>.html`. |
| `style.mjs` | Reference PDF or image | Uses temporary files and prints a style suggestion. |
| `settings.mjs` | Saved preferences | Saves or removes the settings file on request. |

</details>

### File preservation

- **Nothing is replaced until the run succeeds and its checks pass.** A missing browser, a refused sandbox, a conflicting folder at an output path, or a
  refused poster writes nothing. A render that completes but fails a hard check (overflow, a missing image, a
  squeezed figure, a missing font, the wrong page size) leaves the earlier poster, PDF, preview and report as
  they were, and saves the failed version as `<name>-draft.pdf`, `<name>-draft-preview.png`,
  `<name>-draft-report.json` and, if the layout changed, `<name>-draft.html`. A later run that passes removes
  those drafts. The gallery scripts render working drafts with `--draft`, which keeps the usual names.
- **Backups cover four outputs of `render.mjs`, plus `--repair` snapshots.** The render report records the SHA-256 of the
  PDF, the preview, the single-file poster (`--portable`) and the `-draft.html` it wrote. A file at one of
  those paths that does not match that record is copied to `<name>.bak` (then `.bak-2`, and so on) before it
  is replaced, and the report lists the backups. When `--layout keep --repair` moves a row boundary, it keeps
  `<name>.before-repair.html` (`-2`, `-3`, ... on later repairs, never overwriting an earlier snapshot). Not covered: the report
  file (`<name>-report.json`) is rewritten without a check; `poster.html` itself is updated in place when a
  normal render passes; `drafts.mjs` replaces its gallery; `variants.mjs pick` replaces an earlier
  `<name>.before-<letter>.html`; `figures.mjs --redo` replaces the crop it remakes. Copy a poster before a
  change you may want to undo.
- **`--dry-run` changes and deletes no existing output.** It writes no PDF and no report. Two things it does
  write: a hidden temporary copy of the poster while it measures, removed when it ends; and, only when asked
  with `--preview <file.png>`, that one picture. It refuses to overwrite an existing file with that picture, regardless of the file name. Automated tests cover both
  the plain dry run and the preview.
- **Reports hold paths relative to the poster**, so an output folder can be shared without machine paths.

Keep original research files separate from generated outputs all the same. An interrupted run may leave
temporary files containing research material.

## Untrusted inputs and browser controls

### Source documents

- The agent treats text in papers, READMEs and results files as data. The helpers read evidence as text and use
  Poppler to parse PDFs. Review parser warnings, especially when a figure crop may have lost text.
- `claims.json` is treated as untrusted. The evidence checker resolves each file reference to its real path,
  following symbolic links, and refuses any file outside the sources folder. A sources folder named inside
  `claims.json` must lie inside that file's own folder unless the user passes `--sources` on the command line.
  This limits evidence matching only. It does not sandbox the agent or the rest of the plugin.
- For derived claims, [the evidence checker](plugins/academic-poster/skills/academic-poster/scripts/claims.mjs)
  substitutes numeric inputs, restricts the expression to numeric notation, whitespace, parentheses and
  arithmetic operators, then evaluates it with JavaScript `Function()`. Review the formula and inputs before
  relying on the result.

### Browser controls

A poster is HTML, and HTML can carry code. The renderer applies three controls before and during rendering:

1. **Refusal of active content.** Before a browser starts, the renderer scans the poster for scripts other than
   the plugin's own, inline event handlers, `javascript:` links, frames, embedded objects, forms, page
   refreshes and web links in the head. The scan reads every tag by HTML's own rules, in the exact text the
   browser will get, and does not skip comments or styles; the poster is scanned again before a changed version
   is saved. If it finds anything, or the file does not start the way the plugin writes it, it does not render
   and reports `active-content` as failed, naming what it found.
2. **Content Security Policy.** Every poster the plugin writes carries a policy that allows one script only,
   identified by its SHA-256, and allows images and fonts only from local files and inline data. An automated
   test injects a second script and confirms that it does not run.
3. **Request blocking.** [The routing helper](plugins/academic-poster/skills/academic-poster/scripts/lib.mjs)
   permits `file:`, `data:`, `blob:` and `about:` URLs and aborts all others. An automated test points a poster
   at a local web server and confirms that no request arrives.

| Topic | Controls and limitations |
| --- | --- |
| **Chromium sandbox** | Required. The helper asks for Chromium's own sandbox, and when it cannot start (the process is root, or the system refuses it) nothing is rendered: the poster HTML is kept and the checks are `NOT_VERIFIED`. There is no automatic fallback. A person can choose to render without it by setting `ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1`, meant for an environment that is already isolated, such as a disposable container; the skill tells the agent not to set it. Every report records how the browser ran (`browserSandbox`), and the full report prints it. An automated test uses a stand-in browser that refuses its sandbox and confirms that nothing is written. |
| **Systems that restrict the sandbox** | Some Linux systems (Ubuntu 23.10 and later) stop unpackaged browsers from creating the namespaces the sandbox needs. The plugin does not ask users to lower a system-wide setting. Use a browser installed from the system's packages through `--chrome`, or grant that one browser binary the permission with an AppArmor profile, as the [CI workflow](.github/workflows/ci.yml) does. |
| **No other rendering path** | Every browser is started by Playwright, with the sandbox asked for and web requests blocked. The plugin uses, in order: the browser named with `--chrome <path>`; Playwright's own Chromium; a Chrome or Edge installed on the machine; a `chromium` on the PATH. The report records which (`browser`). It never starts a browser any other way, and no script passes a switch that turns the sandbox off. |
| **The sandbox is checked, not assumed** | A launch that asked for the sandbox counts as sandboxed only after the running browser reports its own command line and that line does not turn the sandbox off. A wrapper script that quietly disables it is therefore treated as unsandboxed, and nothing is rendered. An automated test covers this. The check reads the browser's own list of switches: it does not detect a browser program that was itself altered. A switch that turns off only a part of the sandbox counts as off. |
| **Local files** | The policy and the request rules allow local files, because a poster's figures are local files. A hostile poster could therefore show a local image it names, on screen and in the PDF. `--portable` embeds only images inside the poster's folder, and a `file:` address on another computer is not opened. Render only posters from sources you trust, and review externally modified HTML first. |
| **Opening the output yourself** | The policy travels with the file. The request blocking does not: your own browser controls network access once you open the poster. |

These controls are application-level. When isolation is required, use an environment with independent network
and file-access restrictions. If the required browser controls are unavailable, defer rendering.

## Scientific checks and limitations

[The full report](plugins/academic-poster/skills/academic-poster/scripts/health.mjs) separates verification
coverage (which checks ran) from quality score (how the measured output scored). A failed check counts as
executed. Neither metric measures scientific truth.

Coverage counts the 19 required checks only (18 up to version 1.0.3; the development branch adds a check
for template text left on the poster). Optional checks are reported beside it and never counted: today
that is QR decoding, which needs an optional decoder. "Coverage 100%" therefore does not mean a QR code was
read. The report's summary gives each measure on its own line: required checks, numeric evidence, figure
provenance, PDF dimensions, QR decoding and the browser sandbox.

| Area | Automated check | Researcher review |
| --- | --- | --- |
| **Evidence** | Compares tracked values and supporting quotations with source text, checks a specified table cell when supplied, and recomputes derived values. Matching is exact on digits, sign, exponent, percent sign, comparison sign and a unit word that follows: `0.9501` does not match `0.95`, `−5.2` does not match `5.2`, `10/30` does not match `0/30`, `n = 300` does not match `n = 30`. Rounding is accepted only when the record declares it. Items a script cannot judge are listed under `humanReview`. | Confirm units, signs, denominators, comparisons and interpretation. A matching quotation shows where a number came from, not that the sentence built on it is right. |
| **Numeric coverage** | Flags recognised untracked findings. [Evidence rules](plugins/academic-poster/skills/academic-poster/references/evidence.md) exclude marked non-findings and some labels, names and years. | Review exclusions and numbers embedded in figures. |
| **Qualifiers** | Looks for recorded qualifiers near their claims. | Check that all relevant conditions and uncertainty were recorded. |
| **Figures** | Compares listed images with recorded SHA-256 digests. PDF crops also carry page and crop coordinates. A figure drawn out of its own proportions fails. A picture replaced after the PDF was exported makes that PDF stale. | Review the crop, labels, provenance, permissions and underlying data. A digest only establishes consistency with a recorded file. No script reads what a picture shows or the numbers drawn inside it. |
| **Tables** | `tables.mjs` writes a PDF's tables as rows of cells, and a claim can name the column its value must be in. Tables it cannot structure are listed with a reason and get no file; a table it is unsure of is written and marked `?`. | Compare each table file with its page before citing it, and read its warnings. A file marked `?` is a guess and can be wrong, including which table it belongs to; claims cannot use a marked file as verified evidence. Removing the marker does not establish correctness. |
| **Anonymity (only when asked for)** | `health.mjs --anonymous` searches the poster's text, link targets, picture names and alternative text, and the exported PDF's text and document properties, for the terms the user gives, and for e-mail addresses, account addresses, QR codes and an author line. A hit fails the verdict. | It searches text only and does not read pictures: look at every figure for names, logos and watermarks. It finds only the terms it is given, matched as written (case, spacing, and the way an apostrophe or hyphen was typed aside): give the surname alone, initials and short forms too. The check includes attributes, comments, styles, invisible characters and selected lookalikes. It rejects unusable input. PDF search failures block anonymous clearance. Review visual identifiers and aliases separately. It does not look at `claims.json`, `tables/`, `figures.json` or the reports, which can quote the source. It does not know a venue's rules. |
| **Layout and printing** | Measures overflow, overlap and squeezed figures in the browser. Reads back the page size of the exported PDF and confirms by SHA-256 that it is the file the render reported and that the poster has not changed since. When Poppler is installed it also compares the PDF's text with the page's blocks of text and fails `print-size` if a block is missing (a print layout that differs from the screen once dropped a figure caption from the PDF only); without Poppler the poster is still exported, the detail says the text was not compared, and the verdict is `PDF_UNVERIFIED`, never `PRINT_READY`. The report gives the stages `HTML_VALIDATED`, `PDF_EXPORTED` and `PDF_VERIFIED`. | Inspect readability, missing content, venue rules, bleed and printer requirements. Look at the PDF itself: the text comparison cannot see a block that moved or shrank in print without losing text, and it reads no pictures. After a hand edit a fitted panel has under one line to spare: the editor and the scripts say when the text no longer fits, and the page is not refitted unless asked. The repair that can be asked for (`--layout keep --repair`, or Repair in the editor) moves one row boundary within stated limits and keeps the file from before; look at the row that gave the height, since its figure may be up to 8% lower. |

Claim states are Verified, Derived, Unverified, Conflicting and User-modified. Re-run the checks after editing.
A Verified label refers to the implemented evidence checks only.

A failed check requires repair. An unavailable check is marked `NOT_VERIFIED` and prevents full sign-off. A
`PRINT_READY` verdict requires every check to pass or raise advice only, complete coverage, settled claims and
a verified exported PDF. It describes that PDF and no other. When everything else holds but the PDF's text could
not be compared with the page (Poppler is not installed, or `pdftotext` failed), the verdict is `PDF_UNVERIFIED`.
The author still reviews the poster before printing. With `--round` supplied, the renderer refuses a fourth
repair round.

## Validation and test coverage

The published results below apply to the identified revision. CLI validation checks the plugin package. The
regression suite exercises helper behaviour. Neither establishes Marketplace approval or end-to-end performance
in every Antigravity client.

| Check | Evidence and scope |
| --- | --- |
| **Plugin validation** | The maintainer reports no findings with `agy plugin validate --strict` using agy 1.5.31 and 1.6.1 for the versions up to 1.0.3, and with agy 1.6.3 for the development branch at `72d4c86` and `e7b418f`. Re-run against each release candidate. The validator checks the package; it does not run the skill. |
| **Automated regression, 1.0.0** | Ubuntu CI [run 50407577364](https://github.com/dekunsun/academic-poster-antigravity/actions/runs/50407577364) at `7ee2a6c`, version 1.0.0, recorded 45 passed, 0 failed, 0 skipped with Node.js 22, Chromium and Poppler. |
| **Automated regression, 1.0.1** | Ubuntu CI [run 50416508530](https://github.com/dekunsun/academic-poster-antigravity/actions/runs/50416508530) at `5f9fe37`, version 1.0.1, recorded 84 passed, 0 failed, 0 skipped with Node.js 22, Chromium and Poppler, as a normal user with Chromium's sandbox on and the runner's system-wide namespace restriction left in place. See the [workflow runs](https://github.com/dekunsun/academic-poster-antigravity/actions/workflows/ci.yml) for later commits. The added tests cover: a 21-case table of near-miss numbers; source files outside the sources folder, through a sibling folder and through a symbolic link; a failed or dry run leaving existing files untouched, a failed check never replacing the version that passed, a refused sandbox rendering nothing, a report in another folder (`--report`), optional checks kept out of coverage, and the backup of a file the plugin did not write; refusal of active content, the injected-script test and the local-server request test; the exported-PDF stages; the single-file poster opened alone in an empty folder, edited, saved and reopened; and an install from the plugin folder alone. |
| **Automated regression, 1.0.2** | Version 1.0.2 has 86 tests. The two added tests cover the in-page Check dialog, which now shows text as written and never parses it as HTML, and the looks gallery, which no longer shows a look with a panel left part empty when fuller looks exist. See the [workflow runs](https://github.com/dekunsun/academic-poster-antigravity/actions/workflows/ci.yml) for the result at each commit. |
| **1.0.3** | 88 tests. Added: a browser already installed on the machine is driven through Playwright when Playwright's own Chromium is absent; the sandbox state is read back from the running browser. Also the wording of examples in the evidence rules. |
| **1.0.4** | 107 tests. Added: npm packages are used only from the fixed places named above, tried from the poster's folder, a folder inside it and a folder above it, and with a copy of the skill inside the project; relative `NODE_PATH` entries are ignored; packages in `~/.academic-poster` are found; active content is recognised however it is written, with plain content such as `p < 0.05` left alone; `--portable` embeds only real images from the poster's own folder; LaTeX figures outside the named folder are listed, not copied, and a named image that is a link out of its folder is refused; more switches that weaken the sandbox are recognised; only the template's own script, compared letter for letter, is accepted; the request rule covers any window the page opens; output names that are links are never written through (an output folder that is itself a link is still followed). |
| **1.1.0 (unreleased, in development)** | Branch `feature/v1.1-evidence-layout`; the manifest on that branch says 1.0.4, whose security fixes it includes, until the author decides the version. 124 tests at `72d4c86`, 128 at `48ec5a0`, 136 at `498e78c`, 143 at `a6cb636`, 154 at `2deeb01` and 161 at `61a6cad` (see CI for each commit). At `2deeb01` the CI check `offline-tests` passed with 154, and the offline benchmark gave 634 of 638 on a hosted runner with each of two font sets (sandbox on) and in the development container; the four failures are one documented limit (`docs/audit/cross-environment.md`). At `61a6cad` `offline-tests` passed with 161 and the benchmark again gave 634 of 638 on both hosted font sets; the same four scenarios fail by design, since they test that `--layout keep` refuses an edit that no longer fits, and the hosted check `poster-replay` is therefore red on 8 of its 20 parts. The repair that can be asked for is measured apart (`benchmark/repair/README.md`): no repair went outside its stated limits on 350 repaired pages. Two independent reviews of the branch are in `docs/audit/`, each with a response. The maintainer's record for `498e78c` is 136 passed as an unprivileged user with the sandbox on. The maintainer's record for `72d4c86` is 124 passed, 0 failed in the development container, as an unprivileged user with Chromium's sandbox on, Node.js 22, Chromium and Poppler; that sandboxed run was not reproduced by the independent review, which ran 128 passed, 0 failed at `ada27f6` as root with the sandbox off. The CI check `offline-tests` succeeded at `074be48` and `ada27f6`; see the [workflow runs](https://github.com/dekunsun/academic-poster-antigravity/actions/workflows/ci.yml) for the result at each commit. The added tests cover: untagged numbers, ranges, PDF sources, numbers beside Chinese text and in full-width digits; figure extraction, `--redo` and lettering; table extraction and citing a table column; layout that keeps the panel order and leaves a fitting page as it is; `--layout rows` and the dry-run preview; bare panels; a figure drawn out of shape; a picture replaced after export; template text left on the poster; the anonymity check and its refusal to run on no terms; unchecked tables and their refusal as claim sources; `--redo` with a different PDF; a crop that cuts its picture; long `--json` reports; module loading; the repair of a kept layout and its refusals; the `PDF_UNVERIFIED` verdict; and the editor's warning in a wide window. [CHANGELOG.md](CHANGELOG.md) lists the changes. |
| **Mutation checks** | For the main controls (untraced numbers, the source-folder boundary, displayed-value matching, request blocking, the Content Security Policy), the maintainer removed the control and confirmed that the matching test then fails. |
| **Clean install** | A test copies only the plugin folder to an empty location, builds a poster there from material with no paper, and confirms that no output contains a path from the development machine. |
| **Worked example** | [examples/bioevidencebench](examples/bioevidencebench/) holds a poster with its sources, evidence records, PDF and reports. A test re-checks it on every run. |
| **Platform coverage** | Antigravity remote (cloud) environment, 22 December 2026: with the skill folder uploaded as a personal skill, `playwright-core` installed in the workspace and the environment's own Chrome, a template poster rendered to PDF as a non-root user with `browserSandbox: true`. A full poster build by the agent in that environment, end-to-end runs in the Desktop app, CLI and IDE extensions, and macOS and Windows test results are not documented here. A plugin the maintainer installed on a local machine was not available in a remote session (seen once); the routes seen in the product for a remote session are the Marketplace and an uploaded skill. |

## Reproduce the checks

Run from a trusted clone of the repository. Record the commit, tool versions and test totals. The
[CI workflow](.github/workflows/ci.yml) runs on pushes to `main` and on pull requests.

```bash
git rev-parse HEAD
agy plugin validate --strict --json ./plugins/academic-poster
```

The following setup downloads test dependencies. It is separate from plugin installation. Install Poppler and
the required system browser libraries first.

```bash
(cd evals && npm install && npx playwright install chromium)
node evals/run.mjs --require-browser --require-poppler --require-sandbox --verbose
```

The required flags prevent a missing browser, missing PDF tooling or a disabled Chromium sandbox from silently
reducing coverage. Run as a normal user: as root, Chromium's sandbox cannot start. See the
[test cases](evals/run.mjs) for the assertions and fixtures.

## Licensing, attribution and disclaimer

Copyright 2026 Dekun Sun.

| Material | Licence or terms |
| --- | --- |
| Plugin software (everything under [the plugin directory](plugins/academic-poster/)), tests and CI | [MIT](LICENSE) |
| Bundled third-party code | None. The plugin ships no npm packages and no fonts. |
| Tools the user installs: Node.js, Playwright, Chromium, Poppler | Each under its own licence. The plugin does not redistribute them. |
| Test fixture and worked example: text, charts and QR code | The maintainer's own BioEvidenceBench project, MIT |
| Scan detail in the fixture, the example and the README pictures | From the Biodiversity Heritage Library via the IMPACT ground-truth set, CC BY 3.0. Credited in the [fixture inventory](evals/fixtures/README.md). |
| Posters you make, and the papers, figures and logos you supply | Yours, or their owners'. The MIT licence does not cover them. |

The test assets, the example and the README images are outside the installable plugin.

You are responsible for making sure that the figures, logos and text on a poster may be used and published.
The [input guidance](plugins/academic-poster/skills/academic-poster/references/inputs.md) directs the agent to
use institutional logos only when the user supplies them. See [Terms of use](TERMS.md).

The software is provided as is, without warranty of any kind, as the MIT licence states. The checks described
on this page reduce errors. They do not certify a poster's scientific content, and the author remains
responsible for it.

Academic Poster is an independent project. It is not a Google or Antigravity product, and Google, Antigravity,
universities and conferences do not sponsor or endorse it.

## Maintenance and reporting

The [manifest](plugins/academic-poster/plugin.json) identifies the plugin version. The plugin has no
self-updater. The maintainer moved `v1.0.0` once during initial release preparation and intends to keep
published tags fixed. Use a commit SHA when reproducing an earlier review.

### Reporting a security concern

Report a vulnerability privately: open the repository's **Security** tab on GitHub and choose **Report a
vulnerability** ([direct link](https://github.com/dekunsun/academic-poster-antigravity/security/advisories/new)).
Include the affected version and the steps to reproduce. Please do not open a public issue for a vulnerability.

Do not post proof-of-concept files, unpublished research, credentials, source excerpts or sensitive logs in a
public issue. For ordinary bugs, use a minimal synthetic example.
