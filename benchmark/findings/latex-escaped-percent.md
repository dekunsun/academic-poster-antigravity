# A percentage quoted from LaTeX source fails as "not a percentage"

**Severity:** high for LaTeX users (a correct claim is refused; the only ways round weaken the evidence record).
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenarios

`L1-claims-AP-001-b` (fails), and every rendered scenario of case AP-001-b (`L2-render-AP-001-b-*`, 4 scenarios:
`plugin-fail:evidence`).

## Reproduce

```bash
cp -r benchmark/fixtures/AP-001-b /tmp/ap-001-b && cd /tmp/ap-001-b
node "$SKILL_DIR/scripts/claims.mjs" poster.html
# or: node benchmark/run.mjs --only L1-claims-AP-001-b
```

## What the plugin reported

```
✗ evidence: 1 problem(s): MAE (0.42% mean absolute error in final shrinkage): 0.42% is a percentage here, but not in the quote
   ✗ [UNIT_DIFFERS] MAE (0.42% ...): 0.42% is a percentage here, but not in the quote
claims: 6 verified · 1 derived · 0 unverified · 1 conflicting
```

Exit code 1; `health.mjs` then says NEEDS_REPAIR.

## What is actually wrong

Nothing is wrong with the claim. The record is

```json
{ "id": "MAE", "value": "0.42%", "status": "Verified",
  "source": { "file": "paper.tex", "locator": "macro \\maeShrink",
              "quote": "\\newcommand{\\maeShrink}{0.42\\%} % mean absolute error in final shrinkage, held-out compositions" } }
```

and `source/paper.tex` contains that line exactly. In LaTeX a per cent sign in text is always written `\%`, because a
bare `%` starts a comment. So a percentage copied from a `.tex` file, as `references/inputs.md` tells the agent to do
("Resolve each [macro] to its value and quote the definition line"), can never match a poster value of `0.42%`.

The agent's ways out are all worse than the truth: record the value as `0.42` and put the `%` outside the claim (the
unit is then unchecked), mark the claim Unverified, or cite a text copy of the PDF, which `references/evidence.md`
forbids.

## Measurement

Independent re-check in the benchmark (`lib/l01.mjs`, `ledgerIndependent`: file exists, quote is in the file, digits
of the value are in the quote): 7 of 7 sourced claims of AP-001-b are consistent with `paper.tex`, MAE included.
`claims.mjs`: `evidence: FAIL`.

## Likely cause

`scripts/claims.mjs`, `numberTokens`: `const pct = /^\s?%/.test(tail);` looks for `%` straight after the number. In
the quote the number is followed by `\%`, so `pct` is false for the quote and true for the value, and the comparison
reports `UNIT_DIFFERS`. `plain()` already translates some TeX (`$...$`, `\rightarrow`, `\to`) but not `\%`. Treating
`\%` as `%` when normalising (and likewise `\$`, `\&`, `\_`, `\#`) would fix it.
