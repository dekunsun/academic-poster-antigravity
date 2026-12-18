# Security, Privacy & Technical Architecture

This document summarizes the execution model, data-handling guarantees, cross-platform behavior, verification architecture, and licensing of **Academic Poster** (`plugins/academic-poster/`).

## At a Glance

| Property | Value |
| --- | --- |
| **Installable bundle** | `plugins/academic-poster/` (`21` files, `~269 KB` total; `SKILL.md` is `7.5 KB`) |
| **Official CLI validation** | `agy plugin validate --strict ./plugins/academic-poster` (`v1.6.1`) → `0` errors, `0` warnings, `findings: []` |
| **Bundled primitives** | `skills: 1` · `mcpServers: 0` · `hooks: 0` · `rules: 0` · `agents: 0` · `sidecars: 0` · `themes: 0` |
| **Runtime dependencies** | `0` third-party `npm` packages; Node.js `>= 18` built-in `node:*` modules only |
| **Network & telemetry** | `0` outbound HTTP/HTTPS/WebSocket/CDN requests in scripts or generated `poster.html`; `0` telemetry |
| **Credentials / auth** | None required (no OAuth, no API keys, no user variables) |
| **Target-repo execution** | Read-only static inspection; never compiles or executes user project code |
| **Licence & authorship** | [MIT License](LICENSE) (also bundled at [plugins/academic-poster/LICENSE](plugins/academic-poster/LICENSE)); `Copyright (c) 2026 Dekun Sun` |
| **Release pinning** | Tagged release `v1.0.0` matching `plugins/academic-poster/plugin.json` (`"version": "1.0.0"`) |

---

## 1. Execution Model, Sandbox & Supply-Chain Safety

- **Minimal primitive surface (`Skills-only`).** At session startup, Antigravity reads only the skill's `name` and `description` via progressive disclosure. The bundle ships no background `stdio` daemons, no `mcp_config.json`, no `hooks.json` running outside the model loop, no `always_on` `rules/AGENTS.md` injected into unrelated conversations, and no custom subagents.
- **Zero third-party packages.** All nine helper scripts under `plugins/academic-poster/skills/academic-poster/scripts/` (`claims.mjs`, `drafts.mjs`, `figures.mjs`, `health.mjs`, `lib.mjs`, `render.mjs`, `settings.mjs`, `style.mjs`, `variants.mjs`) import only Node.js built-in modules (`node:child_process`, `node:crypto`, `node:fs`, `node:module`, `node:os`, `node:path`, `node:url`) and the sibling `./lib.mjs`. Nothing fetches remote packages (`npx`, `curl`, `npm install`) at runtime, and no script uses `eval()` or `new Function()`.
- **No execution of target project code.** `SKILL.md` explicitly instructs the agent never to compile or run code in a user's research repository to obtain numbers; scripts read static source files (`.pdf`, `.tex`, `.md`, `.json`, `.csv`, `.svg`, `.png`, `.jpg`) only.
- **Explicit `argv` subprocess calls.** External local tools are invoked without shell string interpolation via `execFileSync`, `spawnSync`, or `spawn` argument arrays:
  - A local Chromium-based browser (`Chrome`, `Chromium`, `Edge`, or an already-installed Playwright runtime) for DOM layout measurement, PDF printing, and PNG previews (`render.mjs`, `drafts.mjs`, `style.mjs`, `variants.mjs`).
  - Optional Poppler utilities (`pdftotext`, `pdftoppm`, `pdftocairo`) only when reading `.pdf` inputs or reference posters (`figures.mjs`, `style.mjs`).
  - Standard binary lookup (`which` / `where`) and Linux OpenType math-font detection (`fc-list`) in `lib.mjs`.
- **File permissions & release pinning.** All bundled scripts under `scripts/` carry executable mode `0755`, and releases are pinned with immutable Git tags (`v1.0.0` matching `plugin.json`).

---

## 2. Local-Only Data Handling & Privacy

- **Zero network surface.** Static inspection of all nine `.mjs` scripts and `skills/academic-poster/assets/poster.html` shows zero references to `fetch`, `XMLHttpRequest`, `WebSocket`, `node:http`, `node:https`, `node:net`, or external font/script CDNs. Generated posters open and edit fully offline.
- **No external servers or user data collection.** There is no backend service, no account, no analytics, and no usage logging. Nothing leaves the user's machine through the plugin scripts.
- **Opt-in local preferences only.** Saved styling preferences are written only when explicitly requested via `settings.mjs save` into a single local file (`~/.config/academic-poster/style.json` on macOS/Linux; `%APPDATA%\academic-poster\style.json` on Windows) and can be deleted at any time via `settings.mjs forget`.
- **Unpublished research boundary.** Because the plugin runs inside Antigravity, any material shared in a conversation follows Antigravity and its model provider's standard terms, as noted in [PRIVACY.md](PRIVACY.md).

---

## 3. Cross-Surface Compatibility & Deterministic Verification

- **Cross-surface parity.** Because the bundle is pure Skills plus local Node.js scripts (no `stdio` MCP servers or interactive OAuth logins), it runs consistently across the Antigravity Desktop App (*Software Engineering* and *Knowledge Work* layouts), Antigravity CLI (`agy`), IDE extensions, and headless Remote Agents.
- **Cross-platform paths & optional tools.** `lib.mjs` handles macOS, Linux, and Windows browser discovery and preference paths. Poppler is required only for `.pdf` inputs; LaTeX folders and research workspaces without PDFs run without Poppler.
- **Source-checked claims & figure provenance.**
  - `claims.mjs` validates numeric claims across five states (`Verified`, `Derived`, `Unverified`, `Conflicting`, `User-modified`) directly against quoted source files and flags missing qualifiers or unverified hand edits.
  - `figures.mjs` records each extracted figure's source file, page/crop box, and `SHA-256` hash in `fig/figures.json`.
- **Honest degradation (no silent passes).** `health.mjs` and `render.mjs` report **quality score (`0–100`)** and **verification coverage (`%`)** separately. When a required runtime tool is missing or a source file cannot be opened, the affected check is reported as `NOT_VERIFIED`, coverage drops below `100%`, and the poster is kept in draft state rather than marked `print-ready`. Automated layout repair stops after at most **3 rounds**.
- **Quick local verification:**

  ```bash
  agy plugin validate --strict ./plugins/academic-poster
  node plugins/academic-poster/skills/academic-poster/scripts/claims.mjs --help
  node plugins/academic-poster/skills/academic-poster/scripts/health.mjs --help
  ```

- **Roadmap (in progress):** An offline positive/negative/boundary test suite with GitHub Actions CI (`evals/`) and demonstration posters built from the author's public repositories (`examples/`).

---

## 4. Open-Source Licensing & Brand Independence

- **Permissive MIT licensing.** Both the repository root ([LICENSE](LICENSE)) and the installable plugin directory ([plugins/academic-poster/LICENSE](plugins/academic-poster/LICENSE)) ship the standard MIT License, matching `plugins/academic-poster/plugin.json`.
- **Independent authorship.** Academic Poster is an independent open-source project by Dekun Sun (`Copyright (c) 2026 Dekun Sun`), bundling no third-party libraries. It is not made, sponsored, or endorsed by Google, Antigravity, or any university or conference.
- **No third-party marks or copyrighted content.** The repository contains no university crests, conference logos, Google/Antigravity trademarks, or third-party manuscripts. `SKILL.md` forbids guessing institutional colors or inserting logos from author affiliations; see [TERMS.md](TERMS.md) for content responsibility and non-endorsement terms.

---

## 5. Reporting a Security Issue

Please report potential security issues privately via [GitHub Security Advisories](https://github.com/dekunsun/academic-poster-antigravity/security/advisories/new), or open a non-sensitive issue at https://github.com/dekunsun/academic-poster-antigravity/issues.
