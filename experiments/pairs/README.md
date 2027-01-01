# Local visual study
Read PROTOCOL.md before collecting responses. For a full replay with locked Chromium sandbox, run from the repo root (Node, Playwright, Poppler and fonts as for CI):

    node benchmark/run.mjs --require-sandbox --workers 3 --study --out /tmp/ap-study/replay

The expected failure exit status is meaningful. Keep all rows. For CI use all ten extracted replay directories under one parent instead, with one results.jsonl in each. Build on an isolated folder of trusted results:

    python3 experiments/pairs/build.py /tmp/ap-study /tmp/ap-pairs
    node experiments/pairs/smoke.cjs /tmp/ap-pairs/rate.html
    python3 experiments/pairs/analyze.py /tmp/ap-pairs/key.json ratings-ID.json

Give the rater only rate.html. Open in a browser with local JS and storage enabled. A/B flags are optional; Tie means both usable. For maximum zoom use the plus control. Keep the file path and browser unchanged until export. Save JSON for analysis, CSV for inspection. No service or model is involved. Smoke tests use fresh isolated contexts and discard synthetic clicks. The key is separate. Pair order, positions and study ID are in the export. Data are descriptive, with no rating imputation.
