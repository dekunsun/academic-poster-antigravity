# Next steps

State at `498e78c`: the seven Major code findings of the independent review (C1 to C7) are fixed in code; a third full
benchmark run at that commit is running and its numbers are not in yet.

1. Run `benchmark/l3/` in a signed-in Antigravity session (local, then Remote) and record real L3 lines.
2. Human rating of a poster sample with `experiments/rating-page/`, to calibrate the layout score and the bare-patch, cramped-text and density thresholds.
3. Re-derive the word-density range for the panels-only count.
4. Regenerate the README pictures and the example poster with the current template; update test counts in `SECURITY.md`.
5. Decide the release: version number, changelog, tag (made by the author in the GitHub web interface).
6. Adopt the frozen shared fixture package when the sibling repository exports it; re-run L0–L2 on it.
7. Record the third benchmark run (at `498e78c`) in `EXPERIMENTS.md` and `PROGRESS.md` when it finishes.
8. Tables: measure on papers that can be shared how many written tables are right, marked and unmarked, and how long
   the row-by-row comparison of an unchecked table takes an agent. Today most tables come out unchecked.
9. Close the open review items: C8 (name variants, initials, obfuscated e-mail, text in pictures) and the Minors C10 to
   C14 and X1 in `docs/audit/review-response.md`; the pull request description is the author's.
10. A second independent review after the fixes: none has been done.
