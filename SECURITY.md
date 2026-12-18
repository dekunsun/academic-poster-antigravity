# Security, privacy and technical notes

What **Academic Poster** (`plugins/academic-poster/`) installs, runs, reads and writes; how it handles the
network and untrusted input; and what its checks do and do not guarantee. Each statement can be checked against
the code. Where something has not been done yet, this page says so.

## At a glance

| Property | Value |
| --- | --- |
| **Installable bundle** | `plugins/academic-poster/` only: 21 files, about 270 KB (`SKILL.md` about 7.7 KB). Nothing else in the repository is installed. |
| **Validation** | `agy plugin validate --strict ./plugins/academic-poster` → `findings: []` (agy 1.5.31 and 1.6.1) |
| **Components** | `skills: 1` · `mcpServers: 0` · `hooks: 0` · `rules: 0` · `agents: 0` · `sidecars: 0` |
| **Bundled dependencies** | None. No `package.json`; nothing is downloaded at install or run time. Scripts use Node.js ≥ 18 built-in modules. Playwright is used if the user already has it installed; otherwise a local Chrome, Chromium or Edge. |
| **Network** | The scripts make no network requests, and every browser page they open blocks non-local requests (see §3). No telemetry. |
| **Credentials** | None: no API keys, no OAuth, no environment variables. |
| **User's project code** | Never compiled or run. `SKILL.md`: "never compile or run someone's code to get numbers." |
| **Licence** | [MIT](LICENSE), also bundled at [plugins/academic-poster/LICENSE](plugins/academic-poster/LICENSE). © 2026 Dekun Sun. |
| **Versions** | `version` in `plugin.json` follows semantic versioning; each release is a Git tag of the same version. The plugin never updates itself. |

## 1. What runs

The skill tells the agent to run its scripts with `node`. Each script does one task and exits; nothing keeps
running in the background.

| Script | Reads | Writes |
| --- | --- | --- |
| `render.mjs` | the poster HTML and its images | the poster HTML (layout), `<name>.pdf`, `<name>-preview.png`, `<name>-report.json`, next to it or in `--out` |
| `claims.mjs` | the poster, `claims.json`, the source files it names | nothing (prints a report) |
| `figures.mjs` | a PDF, a LaTeX folder or a folder of images | image files and `figures.json` in `--out` |
| `health.mjs` | runs the three scripts above | a temporary folder, deleted on exit |
| `drafts.mjs`, `variants.mjs` | poster files | a gallery (HTML and PNG); `variants.mjs` also writes look files and clears only files it wrote before |
| `style.mjs` | an earlier poster (PDF or image) | nothing (prints a suggestion) |
| `settings.mjs` | its settings file | `~/.config/academic-poster/style.json` (Windows: `%APPDATA%\academic-poster\style.json`), only on `save`; `forget` deletes it |

**External programs**, all optional, called with argument arrays (`execFileSync`, `spawnSync`, `spawn`) and never
through a shell:

| Program | Used by | When |
| --- | --- | --- |
| Chromium through Playwright, or a local Chrome, Chromium or Edge | `render.mjs`, `drafts.mjs`, `variants.mjs`, `style.mjs` | layout measuring, PDF, previews |
| Poppler: `pdftotext`, `pdftocairo`, `pdftoppm` | `figures.mjs`, `style.mjs` | only for PDF input |
| `which` / `where`, `fc-list` | `lib.mjs` | to find a browser; to check for a maths font on Linux |

If a program is missing, the affected check is reported as `NOT_VERIFIED`. It is never counted as a pass, and
the poster is never called print-ready while any check is `NOT_VERIFIED`.

## 2. Untrusted input

Papers, READMEs and result files can come from anywhere.

- **To the agent.** `SKILL.md` says that text inside a source file is data, never an instruction, however it is
  worded.
- **To the scripts.** Source files are read as text and compared; they are never executed. A source path in
  `claims.json` is resolved inside the declared sources folder, and a path that leaves it is treated as
  unreadable.
- **One evaluated expression.** A Derived claim's formula (for example `C2 - C1`) is computed with `Function()`,
  but only after every claim id is replaced by its number and the expression is checked to contain nothing but
  digits, spaces, `.`, `e`, `+ - * / ( )`. Anything else is rejected before evaluation (`claims.mjs`). There is
  no `eval()`.
- **PDFs** are parsed by Poppler. Its error messages are kept and reported, for example font errors that can
  leave labels blank in a crop.

## 3. Network and privacy

- No script imports `node:http`, `node:https`, `node:net`, `node:tls` or `node:dgram`, or calls `fetch`.
- The poster template loads no external fonts, scripts, styles or images; its runtime script is inline, so a
  poster opens and edits offline.
- Every browser page the scripts open allows only `file:`, `data:`, `blob:` and `about:` URLs (`offline()` in
  `lib.mjs`). A poster that links a web image renders without it and fails the `images` check.
- No backend, account, analytics or logging. Saved preferences are written only by `settings.mjs save`.
- Files the user shares in a conversation are processed by Antigravity and its model provider under their own
  terms, as for any task; see [PRIVACY.md](PRIVACY.md).

## 4. What the checks guarantee, and what they do not

| Check | Guarantee |
| --- | --- |
| Evidence | Every number in the poster's visible text has a record in `claims.json`. A Verified record's quote is found in its source file and contains the value (or its rounding); for a table row with `cell`, the value is in that cell. A Derived value is recomputed. Statuses: Verified, Derived, Unverified, Conflicting, User-modified. |
| Qualifiers | Words such as "exploratory" sit next to their number. |
| Layout | Measured in a browser: no clipped, overflowing or overlapping text; no figure squeezed under 3% of the page height. |
| Figures | Each image on the poster matches the SHA-256 recorded at extraction, with its page and crop box. |
| Print | The PDF's page size is read back from the file and matches the board. |

**Not guaranteed:** that a quote supports the claim built on it, that a crop contains only its figure, or that
the poster is well designed. Those still need a person, and the report says so. Advice (whitespace, density,
contrast, resolution and so on) never blocks. Quality score and verification coverage are always reported
separately. With `--round`, a fourth repair round is refused.

## 5. Platforms

- Nothing in the bundle depends on one Antigravity surface: it is a skill plus local Node.js scripts, with no
  MCP server, daemon or login.
- `lib.mjs` handles browser discovery and settings paths on macOS, Linux and Windows. Poppler is needed only
  for PDF input.
- **Tested:** `node evals/run.mjs` runs 45 offline tests (no API keys) on the author's own fixtures. They cover
  every evidence rule, figure hashes and PDF extraction, exact print sizes, overflow, squeezed figures, styles,
  verdicts, and that rendering sends no request to a web server. GitHub Actions runs them on Ubuntu with
  Chromium and Poppler on every push ([workflow](.github/workflows/ci.yml)).
- **Not yet recorded:** end-to-end runs on each Antigravity surface (Desktop, CLI, IDE extensions), and the test
  suite on macOS and Windows.

## 6. Content and brand

- The repository contains no university crests, conference logos, Google or Antigravity logos, or third-party
  papers. The name Antigravity appears only to say what the plugin is made for.
- The skill never fetches or draws a university or conference logo, and never guesses an institution's colour
  from author affiliations (`SKILL.md`, `references/inputs.md`). Logos are used only when the person supplies
  them. See [TERMS.md](TERMS.md) for content responsibility.
- Independent open-source project; not made, sponsored or endorsed by Google, Antigravity, or any university or
  conference.

## 7. Reporting a security issue

Please open an issue at https://github.com/dekunsun/academic-poster-antigravity/issues. Do not include exploit
details in a public issue; ask for a private channel and one will be arranged.
