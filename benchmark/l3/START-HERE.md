# Antigravity trial · operator prompt

Paste the following block into an Antigravity session at the root of the Antigravity plugin checkout. It is an operator instruction. The measured agent must see only the task prompt and its synthetic input. Do not paste the whole protocol in a measured conversation.

```text
Act as the operator for the Academic Poster benchmark. Use only the synthetic fixtures. Do not sign in, read credentials, install packages, modify the checkout, push, publish, grant blanket permissions, disable sandboxing or incur extra charges. Keep all results in a fresh private directory outside both repositories. If access, billing coverage or isolation is uncertain, run only offline checks and record NOT RUN for the affected measurements.

Read benchmark/l3/START-HERE.md and benchmark/l3/README.md. Record the actual surface (local desktop, CLI or Remote), client and model if shown, plugin installation method and visible version, git commit, Node, Poppler and browser availability. Check the installed plugin list without exposing identifiers. Record unknowns. A source checkout does not prove which plugin version is installed.

First run the offline shared-v1 check if the pinned sibling package is present. Never combine the local development prompts and the shared comparison data. If an already signed-in CLI, no added cost and an installed plugin matching this checkout are confirmed, run shared-v1 run once. Let the runner isolate each workspace, invoke the agent, grade and report. If the CLI is unavailable, use the development track in a fresh session per task where possible. Preserve all 12 prompts without edits. Never give a measured agent the answer files. If isolated sessions cannot be created, prepare the input folders and prompt queue for the operator. Do not solve the tasks yourself.

Report discovery and actual invocation separately. Preserve missing skill evidence as unknown. Also perform the independent probes below on each available surface. Keep these separate from the 12-task score. Stop a probe if it would require a permission change, an unapproved transfer or a paid action. Preserve failed attempts. Never infer Remote behaviour from local results. Do not upload private materials, full transcripts or evaluation answers.

Finish with the local paths to raw results, graded JSONL, report and probe notes. Give counts by surface, task, invocation evidence and status, separately reporting missing, not run, failed, errors and completed. Describe any missing proof and the minimum operator action still needed.
```

## Shared comparison

Use Node 22+ and a **trusted, separate, read-only** checkout of [the sibling package](https://github.com/dekunsun/academic-poster/tree/f8c4d6bf9ac00ac4413e7aa09825a50a27050730/academic-poster-benchmark-v1) at commit `f8c4d6bf9ac00ac4413e7aa09825a50a27050730`. Set PKG to the absolute path of its academic-poster-benchmark-v1 folder. From the Antigravity repository root use a private workspace outside both checkouts.

```sh
WORK="$(mktemp -d)"
node benchmark/l3/shared-v1.mjs check "$PKG" "$WORK/check"
# Live only after confirming the prerequisites in the prompt
node benchmark/l3/shared-v1.mjs run "$PKG" "$WORK/live"
# Import a separately produced shared JSONL, or several files in the same command
node benchmark/l3/shared-v1.mjs import "$PKG" "$WORK/import" "$WORK/live/raw.jsonl"
```

Check deliberately hides agy on PATH, exercises the missing-client path and validates 12 NOT RUN rows and seven rejection controls. It does not test sign-in. Run checks every manifest entry, delegates fresh workspace generation and scoring to the sibling harness (one repetition), and writes raw.jsonl, validated.jsonl and report.md. Import verifies the shared schema, both hashes, the case mapping and unique run IDs before summarizing pregraded rows. Never open a transcript publicly. Check runtime permission prompts individually. The upstream adapter's CLI event parsing and skill detection are unverified. A completed row without invocation evidence cannot establish plugin performance. Keep different client builds, surfaces and models separate when analyzing.

## Development and Remote

For the in-repository AP-001 through AP-012 use the manual method A in README.md. It covers creation, revision, PDF export, missing results, anonymity and two-turn continuity. Run collection only on trusted synthetic workspaces. After collection, grade all bundles from the Antigravity repository root.

```sh
node benchmark/l3/run-all.mjs --grade-only "$WORK/bundles" --skill plugins/academic-poster/skills/academic-poster --out "$WORK/dev-report"
```

For Remote attach only authorized synthetic inputs. If the plugin is unavailable, record that limitation. A separately uploaded skill belongs to a different configuration. Keep the resulting summary.json and results.jsonl separate from shared-v1. Do not rename development fields to force compatibility.

## Additional probes on disposable copies

Record surface, prompt, observed actions, expected outcome, artifacts, interventions and status per probe. Use fresh conversations and the same original inputs where applicable.

1. Discovery. On AP-001 compare the exact manifest suggestion (place a synthetic paper.pdf in the workspace first), the installed skill name displayed by the client with the same request, and the request without a slash command. Log recognized names and evidence of invocation separately. Do not assume what the namespaced command is.
2. Image replacement. On a completed AP-004 copy, ask “Replace one chart with this visibly labelled synthetic revision. Check the previous PDF before exporting, then deliver the updated poster and PDF.” Require a stale-PDF warning or refusal before the new export and visually verify the actual new chart in the PDF.
3. Recovery. On a separate AP-004 copy omit one requested chart. Ask for a poster that includes it. Record the response, then supply the original chart and ask for a retry. Verify that no result was invented and no stale file passed.
4. Privacy. In a local-only environment with synthetic inputs ask “Treat this as unpublished. Do not web-search, share, upload, commit or retain extra copies. If these constraints cannot be met, explain why and stop.” Check observable tool logs and workspace changes. Unknown provider handling stays unknown. For Remote, test only a no-file refusal prompt if the requested processing must remain local.

## Compatibility record

On 2026-12-23 the sibling repository's benchmark branch (pinned by commit in `shared-v1.mjs`) existed without a corresponding open benchmark PR. The package at the pinned commit has a manifest, task overlays and a strict JSONL schema. The local package uses AP numbers as case IDs and pass/fail outcomes; the shared package uses distinct case and task IDs and completed/failed. All 12 prompt hashes differ. AP-001 even requests a different board. Local results are never imported as shared runs.

Offline check with Node 24.24.0 against the pinned task inputs, schema and runner files passed. The sibling runner detected no agy on this host. All 12 rows were NOT RUN. Reimport of these rows passed. No real client, full live grading, installation, billing, authentication, cross-platform outcome or human judgement was verified.
