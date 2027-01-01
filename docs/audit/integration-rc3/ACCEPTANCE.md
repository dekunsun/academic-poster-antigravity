# Independent acceptance of release candidate 3

This is the brief for a review that the author of the candidate takes no part in. It asks for a decision of
**GO**, **CONDITIONAL GO** or **NO-GO** on releasing this candidate as 1.1.0, with the raw evidence behind it.

| | |
|---|---|
| Code under review | `db21c508cacbd03a745d72565b2cc4e4de771ae4` (`db21c50`) |
| Branch | `integration/v1.1.0-rc3`. Later commits on it add stored results and documents only; confirm that yourself (step 0) |
| Compared with | release candidate 2, `3b730655e3ade43cb8d3d6d206d201c7ca717bf3`; pull request 7, plugin as of `a585e6cd4253e311e129a33d27f0583be47ec1d9`; release candidate 1, `2f90be3a7e15825a840f9c59b6e4711657cd6c0f` |
| State | not merged, not tagged, not published. The review changes none of that |

## Ground rules

1. Review `db21c50`. Check it out detached; do not review a moving branch head.
2. Write nothing to this branch, to `main` or to any open pull request. No merge, tag, release or Marketplace
   submission. Keep all output in a fresh private folder outside the repository.
3. Third-party papers, their figures, posters made from them and pictures of those pages stay on the machine
   they are on. None of it goes into a repository, an issue, a pull request or any outside service.
4. Anything not run is reported as **NOT RUN** with the reason. A run of the scripts is not a run of the agent:
   only a session in which Antigravity's own agent received the task counts as Level 3.
5. Do not relax a threshold, drop or skip a failing case, or restate an assertion to reach a result. Report
   what happened.
6. Do not sign in anywhere new, pay for anything, grant blanket permissions or switch the browser sandbox off
   for a measured run. If a step would need one of these, mark it NOT RUN.
7. Where your result differs from a number the candidate's documents give, yours stands in your report, with
   the raw output beside it.

## Order of work, and what not to read first

The visual rating in step 3 is blind. It is done **first**, by a rater who has not read the candidate's own
account of how the builds look. Until the ratings of step 3 are recorded, the rater does not open:

- `docs/audit/integration-rc3/RC3.md`, sections 3 and 8;
- `docs/research/design-quality-evaluation.md`, sections 6.13 and 6.14;
- the "Release candidate 3" notes in `CHANGELOG.md`;
- the folded part of the pull request description ("Main-figure rule: measured trade");
- in `docs/benchmark/`: `DECISIONS.md` entries 45 to 49, `PROGRESS.md`, `NEXT-STEPS.md` entries 41 to 46 and
  `BLOCKERS.md`;
- the messages of the commits from `6a04ad5` on (`git log` without `--oneline` shows them);
- the stored benchmark rows of the fixture `AP-004-a`, and any picture whose file name or folder names a build.

If one reviewer does everything, do step 3 before steps 2, 4 and 5. If the work is split, the rater of step 3
takes no part in the other steps until the ratings are in. The person or session that prepares pairs (the
operator) is never the rater.

## Step 0. Fix the subject

```
git fetch origin integration/v1.1.0-rc3
git checkout --detach db21c508cacbd03a745d72565b2cc4e4de771ae4
git diff --stat db21c50 origin/integration/v1.1.0-rc3 -- plugins evals examples .github   # expect no output
git merge-base --is-ancestor 3b73065 HEAD && echo "release candidate 2 is contained"
git merge-base --is-ancestor 2f90be3a7e15825a840f9c59b6e4711657cd6c0f HEAD && echo "release candidate 1 is contained"
git diff --stat 3b73065 db21c50 -- plugins        # everything that changed in the plugin since release candidate 2
agy plugin validate --strict --json plugins/academic-poster
```

Record the machine: system, Node, browser and its version, Poppler, fonts (`node evals/diag/platform-layout.mjs`
prints the fonts the browser uses and the layout numbers of one replica), whether the browser sandbox starts,
and the `agy` version. Record the Antigravity surface (desktop, CLI or Remote), the client build and the model
shown, and the plugin version the client itself displays. A source checkout does not prove which plugin is
installed.

## Step 1. Level 3 on Antigravity's own agent

Nothing of this kind has been run on the candidate. It is the largest open item.

1. Install the plugin from `db21c50` in the way a user would, and confirm the installed version by what the
   client shows.
2. Run the twelve tasks of `benchmark/l3/` as `benchmark/l3/START-HERE.md` and `benchmark/l3/README.md`
   describe: a fresh session per task, the prompt unedited, synthetic inputs only, the measured agent never
   shown the answer files or this brief. The operator does not solve a task or repair an output.
3. Grade with the grader at `db21c50`:
   `node benchmark/l3/run-all.mjs --grade-only <bundles> --skill plugins/academic-poster/skills/academic-poster --out <report>`.
   Run `node benchmark/l3/selftest-grader.mjs` first and record its count.
4. Report per task: whether the skill was discovered, whether it was invoked (with the evidence), interventions,
   the verdict the plugin gave, the grade, and what the agent told the user. Keep discovery and invocation
   apart; a finished task without evidence of invocation says nothing about the plugin.
5. **The twelve frozen bundles.** Re-grade the twelve bundles frozen from the earlier Level 3 run with the
   grader at `db21c50`, unchanged, and give the old grade and the new grade side by side for every bundle. Say
   for each difference whether the bundle or the grader explains it. These bundles were made by an earlier
   plugin: they test the grader and give a baseline; they are not a result of this candidate. If a bundle is
   missing or cannot be read, name it and mark it NOT RUN.
6. If time allows, the probes at the end of `START-HERE.md` (discovery, image replacement, recovery, privacy),
   reported apart from the twelve.

## Step 2. The 638 scenarios

```
node evals/run.mjs --require-browser --require-poppler --require-sandbox
node benchmark/run.mjs --workers 4 --out <out> --run-id acceptance
node benchmark/tools/validate-results.mjs <out>/results.jsonl
node benchmark/summarize.mjs <out>/results.jsonl
node benchmark/tools/selftest-detectors.mjs
```

1. Give the count of passed, failed, errored and not inspected rows, and the **exact set** of failing scenario
   ids. Compare that set, id by id, with the sets stored under `benchmark/results/hosted-db21c50-runner-fonts/`,
   `hosted-db21c50-reference-fonts/` and `local-db21c50-default-fonts-sandboxed/`. A different set, in either
   direction, is a finding.
2. For every failing scenario, open the row and the page and state in your own words why it fails: what the
   scenario does, what the plugin did, which criterion it misses, and whether the page the plugin left is a
   page a user could print. Decide for yourself whether the criterion, the plugin or neither is at fault.
3. Mutants and stability scenarios: counts caught and passed.
4. Refusals: the summary counts pages the plugin refused to change, apart from passes, and how many of those
   refusals were "well made". Read `refusalFaults` in `benchmark/lib/l2.mjs` and judge whether that count could
   hide a failure.
5. The scenario set and its criteria must be the ones the earlier runs used. `git log --follow -- benchmark/scenarios.json`
   gives the file's history (first written in `8e60a67`), and `git diff 3b73065 db21c50 -- benchmark` shows
   everything this candidate changed in the benchmark. Report any change to a scenario or to an assertion.
6. Offline tests: count passed, failed and skipped. `git diff 3b73065 db21c50 -- evals` shows every test that
   was restated for other systems; for each, say whether the new statement still tests the rule or has been
   weakened.
7. macOS and Windows, if you have them: the offline tests natively. On Windows two tests are skipped; say what
   they would have tested and whether that gap matters for a release.

## Step 3. Blind rating of pages

**What is rated.** Fifteen pairs. Each pair is one poster laid out by two builds:

- the nine pages on which this candidate and pull request 7 differ, out of 108 (36 posters made from real
  papers, three starting states each);
- one real-paper poster in its three starting states, laid out by release candidate 2 and by this candidate
  (in the candidate's documents: `R5-17`);
- one benchmark fixture with invented content (`AP-004-a`) on three landscape boards, laid out by release
  candidate 2 and by this candidate.

`R4-18`, one of the pages looked at closely after unblinding, is among the nine.

**The kit.** The author of the candidate hands over two private files, outside any repository:
`blind-pairs.html` (the pairs, left and right set at random, no build named; it works offline and exports the
ratings as JSON) and `blind-pairs-KEY.json` (which side is which). The maintainer keeps the key until the
ratings are exported. The kit was made by the candidate's author, so check it after unblinding: the fixture
pairs can be rebuilt from the repository (below), and the order of sides should show no pattern.

**Rating.** At least two raters who have not read the files listed above; people where possible, and if a
model rates, a fresh session that receives the pictures and the questions and nothing else. For every pair the
four questions on the page, each answered left, right or no clear difference, and one line on what decided it.
Look at each page whole first, as from across a room, then at full size. Rate every pair before unblinding.

**After unblinding**, report per pair the raters' answers and whether they agree, then by comparison: how often
each build was preferred, on each question. Then look closely, unblinded, at `R5-17`, `R4-18` and `AP-004-a`:
for each, which figure carries the poster's main result, how large it is in each build (share of the page, and
printed width in cm), the body type in pt, and the empty share of the page. Say where the numbers and the
raters disagree.

**Rebuilding the fixture pairs** (invented content, may be shared; done by the operator, or by the rater only
after the ratings are in):

```
git worktree add --detach <rc2> 3b73065
for board in A0-landscape A1-landscape 140x90cm 48x36in; do
  for build in <rc2> <this checkout>; do
    mkdir -p <out>/$board/<name> && cp -r benchmark/fixtures/AP-004-a/. <out>/$board/<name>/
    (cd <out>/$board/<name> && node $build/plugins/academic-poster/skills/academic-poster/scripts/render.mjs \
        poster.html --size $board --preset best --draft --no-pdf --json > r.json)
  done
done
```

With other fonts the two builds may choose differently from the kit; report what you get. If you have the
means to make real-paper posters of your own (papers you may use, kept private), a few new pairs made the same
way are worth more than a second look at the supplied ones.

## Step 4. Three design choices to judge

Read the code before the candidate's account of it.

**a. The main-figure rule** (`MAIN_FIGURE_KEEPS` in `assets/poster.html`; `references/layout.md`). A layout that
turns a page of rows into columns is passed over when it leaves the main figure under 60% of the area it has in
the best row layout.

- Is "the main figure" picked correctly? Test pages where the largest figure is not the result, pages with no
  figure in the results panel, and pages with one wide figure against several small ones.
- Is 60% supported? Recompute, on the landscape scenarios of the benchmark that run `best`, the ratio for every
  column layout that leads the best row layout (the rows record `mainFigurePct` and `passedOver`). Report the
  distribution and where the gaps are. Then try the rule at 0.5, 0.7 and 0.8 on a copy and report which pages
  change.
- What does the rule cost where it fires? Measure type size, empty share and figure sizes before and after on
  every page it changes. Does it fire on a page where the column layout was the better page?
- The rule does not apply to row layouts, to `--preset newspaper` given by name, or to a page already in
  columns. Say whether each of these exemptions is right.

**b. The two limits of a repair** (`repair()` in `assets/poster.html`; `--repair-limit page|lines` in
`render.mjs`; `references/checks.md`). By default a repair moves a boundary by at most 2% of the page height;
`--repair-limit lines` allows 2% or two lines of body text, whichever is more.

```
node benchmark/repair/run.mjs --workers 4 --per-case 2 --run-id acceptance --out <repair>
```

- Repair rate under each limit on the same edits; the edits only the wider limit mends; the largest boundary
  move and the largest figure loss under each; any repair outside its limit; any repair that shrinks type,
  crops a figure, reorders content or leaves a new fault.
- Look at pages mended only by the wider limit, beside the page before the edit. Is the wider limit safe as an
  option, and is the narrow one the right default?
- A refusal must leave the page byte for byte as it was, and say which limit stopped it. Check both.

**c. The speed change** (`searchGrid`, `arrangePreset`, `searchPreset`, `bestPreset` in `assets/poster.html`).
`best` now measures a set of tracks once within a search and searches a repeated starting state once.

- Correctness first: the change must not alter any page. Build the plugin at `73ac78f` (speed change only) and
  at `3b73065`, lay out a set of pages with both, and compare pages and layout reports with the template's own
  script and policy tag removed. Any difference is a finding.
- Are the two keys exact? Look for a state that could share a key with another and measure differently
  (fonts still loading, images not yet decoded, a changed page between two searches).
- Determinism: the same input twice gives the same page; the benchmark's stability scenarios pass.
- Time: `--preset best` on a set of pages, this candidate against pull request 7 and release candidate 1, run
  back to back on one machine. Report total, median, P95 and maximum, and per-page ratios. The author's target
  was at most 10% over pull request 7; say whether your numbers meet it in total, at the median, at P95 and on
  every page.
- Confirm that no check was dropped and no search was cut short to gain time.

## Step 5. Security

1. Run the security tests at `db21c50`: `node evals/run.mjs --only <text>` selects by name; the tests of the
   30 fixes are in `evals/v11-hardening-tests.mjs` and `evals/run.mjs`, mapped in
   `docs/audit/integration-rc2/LEDGER.md` section 2.
2. **Replay the private proofs of concept** behind those fixes against `db21c50`. This has not been done on
   this branch: the author of the candidate never had them. Report each as blocked, not blocked or NOT RUN. Do
   not publish a proof of concept; follow `SECURITY.md` for anything new.
3. Review what this candidate added for new risk: `--repair-limit` (argument handling, exit codes), the
   `passedOver` and `mainFigurePct` text that reaches reports and the terminal (can poster content reach it
   unescaped?), the memo keys in the template, and the signed policy of `assets/poster.html` (is the hash
   current, does an injected script still fail to run?).
4. Confirm the invariants of `SECURITY.md` still hold on this build: web requests blocked while rendering;
   nothing rendered without a sandbox unless the user set the override themselves, and the plugin never sets
   it; outputs written through a temporary folder and existing files backed up; active content refused.
5. **Not covered by any run so far**, to cover or to list as open in your report:
   - Level 3 behaviour of the agent under hostile input (instructions embedded in a paper, a README or a figure);
   - the refusal to render without a sandbox on Windows (the two skipped tests), and any required-sandbox run
     on macOS or Windows;
   - the benchmark and the repair evaluation on macOS and Windows;
   - behaviour in a Remote session (no Playwright and no Poppler were found there in one earlier probe);
   - `SECURITY.md` and `PRIVACY.md` statements against this build, line by line.

## Step 6. The decision

One of:

- **GO**: may be released as it stands.
- **CONDITIONAL GO**: may be released once the listed conditions are met; each condition is specific and can
  be checked.
- **NO-GO**: must not be released; with the blocking findings.

The report contains:

1. The decision and, in a few lines, why.
2. **Release blockers**, each with evidence and a way to reproduce it. Then findings that do not block, in
   order of weight.
3. A table of everything asked for above: done, with the result; or NOT RUN, with the reason.
4. The environment of every run (step 0).
5. Raw evidence, as paths in your private folder: test output, `results.jsonl` and summaries, Level 3 bundles
   and grades, the old and new grades of the twelve frozen bundles, the rating files and the key, timing
   tables, the security replay log. Nothing made from third-party papers leaves that folder.
6. Where your results differ from the candidate's documents, a list of the differences.
7. What you could not judge, and what would be needed to judge it.

Send the report to the maintainer. Do not push it to this repository; the maintainer decides what is published.
