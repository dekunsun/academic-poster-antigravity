# A count between 1,800 and 2,099 is taken for a year and escapes the untraced-number check

**Severity:** medium (an untraced result can reach a print-ready poster).
**Found at** 88aa110, **still present at** ae2d931 (the commit of the full run).

## Scenario

`L1-mutation-AP-008-a`: the `claim-unwrapped` mutant of claim WAKES survives: 1 of that case's 15 mutants, and the
only survivor among the 559 mutants of the run (94 of 95 unwrapped claims are caught).

## Reproduce

```bash
cp -r benchmark/fixtures/AP-008-a /tmp/ap-008-a && cd /tmp/ap-008-a
# remove the claim binding from "1,836 wake events were logged"
sed -i 's|<span data-claim="WAKES">1,836</span>|1,836|' poster.html
node "$SKILL_DIR/scripts/claims.mjs" poster.html ; echo "exit $?"
# or: node benchmark/run.mjs --only L1-mutation-AP-008-a
```

## What the plugin reported

```
✓ evidence: 6 verified against their sources, 0 derived; 8 numbers on the poster match
✓ qualifiers: 4 of 4 qualifiers kept beside their numbers
exit 0
```

## What is actually wrong

The poster now shows "1,836 wake events were logged" with no claim behind the number. `references/evidence.md` says
any number outside a `data-claim` fails as UNTRACED_NUMBER. This one passes. Changing the text to "2,836 wake events"
is caught at once:

```
✗ [UNTRACED_NUMBER] "2836" has no claim: …2836 wake events were lo…
```

The same hole takes "1,920 participants", "2,048 tokens", "1,850 samples" and "2,000 runs": any count from 1800 to
2099, with or without a thousands separator.

## Measurement

Mutation set of the final run: every other mutant kind is caught in every case (see `summary.md`, "Evidence check
under mutation"). The survivor is this one number, 1836.

## Likely cause

`scripts/claims.mjs`, in the untraced-number walk:

```js
if (/^(1[89]|20)\d\d$/.test(t.value) && !/[%x×]/.test(t.unitAfter)) continue; // a year
```

`t.value` is the number after thousands separators were removed, so "1,836" has become `1836` and looks like a year.
A year is never written with a separator; testing the text as written (no comma, no thin space, no decimal part)
would close most of the hole. The word after the number could close more of it: "1836 wake events" has a count noun
after it, "in 1836" and "(1836)" do not.
