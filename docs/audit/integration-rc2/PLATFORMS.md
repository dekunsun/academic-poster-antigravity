# The offline tests on macOS and Windows: first native runs

> Later, on `integration/v1.1.0-rc3`: the two open layout tests were explained, the test premises were stated for
> every system, and the tests pass on both (macOS 216 of 216; Windows 214 passed, 2 skipped). See
> `docs/audit/integration-rc3/RC3.md`, section 6. What follows is the account as it stood for release candidate 2.

Until this branch every run of the tests and of the benchmark was on Linux. The workflow `platforms`
(`.github/workflows/platforms.yml`) runs `node evals/run.mjs --require-browser` on a hosted macOS runner and a
hosted Windows runner. It does not gate a pull request: what fails there is a finding, recorded here, and no
test was skipped, removed or marked as expected to fail to make these runs pass.

What was not run on either: the 638-scenario benchmark, the repair evaluation, the L3 package, and any run with
Chromium's sandbox required (`--require-sandbox`) or Poppler required (`--require-poppler`). Nothing here says
how an agent uses the skill on these systems.

## Getting the tests to start

| Commit | macOS | Windows |
|---|---|---|
| `65821b2`, `b1c2a53` | not run: the runner label `macos-14` is no longer offered ("configuration not supported") | failed before the first test: the harness loaded the plugin's library by path, and a Windows path with a drive letter is not a module URL |
| `b1c2a53` | not run (as above) | 82 passed, 132 failed: the harness joined `NODE_PATH` with a colon, which splits a drive letter from its path, so no test found the browser |
| `c90a763` | **211 passed, 3 failed** (macOS 26, arm64, Poppler 26.12) | **201 passed, 13 failed** (Windows Server 2022, Poppler 26.9) |
| `23fed38` (with `.gitattributes`) | **211 passed, 3 failed**; the two figure tests pass when the fixture's font is installed | **203 passed, 11 failed** |

All three faults before `c90a763` were in the test harness or the workflow, not in the plugin: the plugin itself
splits `NODE_PATH` with the platform's delimiter and loads nothing by a bare path.

## What fails, and what it means

The table is for `c90a763`. At `23fed38` the two rows marked "fixed" pass on Windows, and nothing else changed.

| Test | macOS | Windows | Reading |
|---|---|---|---|
| figures: a wrapped figure keeps to its own width… | fail | fail | The test prints a small paper in the browser and reads it back with Poppler. Figure 1, set in a float beside text, is not found. The fixture asks for "DejaVu Serif" and falls back to Georgia on both systems. **Settled on macOS at `23fed38`: with DejaVu installed the test passes, with Poppler 26.12.** So it is the page the fixture prints, not the newer Poppler and not the reading of PDFs as such. What it leaves open is that the rule for a figure in a float depends on how the paper around it is set; which geometry loses the figure is not known. Not repeated on Windows. |
| figures: a crop that takes in sentences of text is marked… | fail | fail | The same fixture; it fails on the figure the first test does not find, and passes on macOS with the fixture's font. |
| math font: four states | fail | fail | The test expects ADVICE when a page has `<math>` and no maths font. Both systems ship one (the check passes, correctly). The test's premise holds on a bare Linux only. |
| SKILL.md: frontmatter… | pass | fail, **fixed** | Git on Windows checked the file out with CRLF and the frontmatter was not found. Fixed for every checkout by `.gitattributes` (`* text=auto eol=lf`). |
| example: the committed BioEvidenceBench example is PRINT_READY as shipped | pass | fail (DRAFT), **fixed** | The example records SHA-256 hashes of its source files, and CRLF changed them. A person who cloned the repository on Windows got a shipped example that no longer verified. Fixed by `.gitattributes`; confirmed at `23fed38`. |
| packages: a package installed in `~/.academic-poster` is found; Playwright's optional packages… | pass | fail | The tests point the plugin at a made-up home folder through `HOME`. On Windows the home folder is `USERPROFILE`; the plugin asks the system (`os.homedir()`), so the tests' folder is never looked at. A fault of the tests. **That the plugin finds `%USERPROFILE%\.academic-poster` is therefore not verified here.** |
| sandbox: when Chromium's sandbox cannot start…; a browser wrapper that quietly turns the sandbox off… | pass | fail | Same `HOME` premise, and the wrapper is a shell script. Not verified on Windows. |
| paths: folder names containing `#` and `?`; cross-environment paths | pass | fail | `?` is not a legal character in a Windows file name; the test cannot make its folder. Names with `#` alone are not tested apart. |
| layout: a picture takes the width that what stands beside it does not need… | pass | fail | With the Windows fonts another figure of the fixture loses height (12.4% of the page height where the test allows none to pay). Either the fixture's numbers are tuned to the Linux fonts or the rule gives way with other metrics. Open. |
| layout: a page that is kept is changed inside its panels only… | pass | fail | The fixture's page is not fitted inside its panels with the Windows fonts. Open, as above. |

In short. On macOS every failure is a premise of a test: the fixture's font for the two figure tests (they pass
with it), and a system maths font for the third. On Windows, of the eleven that remain: seven are premises of
the tests that do not hold there (`HOME` four times, `?` in a name twice, a system maths font), two are the
figure fixture as on macOS, and two are layout fixtures that behave differently with the system's fonts and
are open. The two that were line endings were a real fault for anyone cloning on Windows and are fixed.

## Not claimed

The README's status line says what was run. "Works on Windows" is not claimed: the module-folder and sandbox
tests did not test the plugin there, and two layout tests fail.
