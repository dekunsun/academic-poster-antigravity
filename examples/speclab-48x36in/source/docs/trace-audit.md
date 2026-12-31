# Trace audit: how Opus 5.5 fails on two-phase XRD items

As of 2026-12-07 · script [scripts/trace_audit.py](../scripts/trace_audit.py) · data [results/xrd/trace_audit.json](../results/xrd/trace_audit.json)

**Status: exploratory, then tested.** The audit was run after the fact on stored runs and was not
registered. Its two findings were registered as predictions for new runs (P63, P64 in
[registration.md](registration.md)) and tested on 2026-12-07: **both replicated for Opus 5.5 on
57 new two-phase items, and neither replicated for Sonnet 5.5**, so both predictions failed as
written ("for each new run"). See [Replication](#replication-2026-12-07) at the end.

## What was read

Every stored item record of the three public-set runs: arm A (reading only), arm B (with
`simulate_pattern`), arm B2 (plus `fit_and_residual`, retired). Per item: the final answer and its
stated confidence, the stop reason, and in the tool arms every tool call. The held-out run kept
its summary only, so it is not in the audit. The stored thinking blocks are empty (the API returns
them omitted by default), so "trace" here means the visible answer text and the tool calls, not
the model's reasoning.

## Finding 1: the search stops before the minor phase is looked at

Arm B, two-phase tier (T3), 39 answered items:

| | correct (19) | wrong (20) |
| --- | ---: | ---: |
| median candidates simulated, of 9 | 5 | 3 |
| simulated all nine | 1 | 4 |
| simulated the minor phase | **19** | **9** |

11 of the 20 wrong answers never simulated the minor phase: the model matched the major phase,
explained the leftover peaks to its own satisfaction and stopped. Every correct answer had
looked at the minor phase. Error classes on the same items: 16 "major phase only", 3 "major
plus a wrong second", 1 "minor plus a wrong second", none with the major phase missed.

Looking is necessary but not sufficient. Arm B2 examined all nine candidates on 8 of its 12
wrong T3 answers (its residual tool takes several ids at once) and still answered "major only"
on 10 of 16. So two failure modes sit behind the same wrong answer:

| mode | what the trace shows | arm B | arm B2 |
| --- | --- | ---: | ---: |
| stopped early | minor phase never simulated | 11 of 20 wrong | 3 of 12 |
| looked and rejected | minor phase simulated, then left out | 9 of 20 | 9 of 12 |

By minor-phase weight, arm B exact: below 0.15, 4 of 12; 0.15-0.25, 8 of 15; 0.25 and above,
7 of 12. Arm A (no tool) without the minor phase: 16 of 27 answered T3 items "major only", and
1 of 10 correct below 0.15.

A text check is not a substitute for the tool log: the final answer says some candidates were
not checked in 13 correct and 13 wrong arm B answers alike. What separates them is which
candidate was left unchecked, which only the tool calls show.

## Finding 2: on two-phase items, confidence runs backwards

AUROC of the stated confidence for telling a right answer from a wrong one (0.5 = no
information, below 0.5 = higher confidence goes with wrong answers):

| run | all tiers (n) | T3 only (n) | wrong T3 answers at confidence >= 0.8 |
| --- | ---: | ---: | ---: |
| arm A | 0.72 (101) | **0.32** (27) | 5 of 18 |
| arm B | 0.69 (119) | **0.24** (39) | 15 of 20 |
| arm B2 | 0.80 (80) | **0.34** (16) | 2 of 12 |

Arm B, T3 by confidence bin: 0.5-0.7, 8 of 10 right; 0.7-0.8, 7 of 10; 0.8-0.9, **4 of 18**.
The model is most sure when it has found one phase that explains the strong peaks, which is
exactly the "major only" answer. Across all tiers the confidence is informative because
single-phase items are mostly right and stated with high confidence; inside the hard tier it
points the wrong way in all three runs.

## What this changes

| finding | product consequence | training or eval consequence (inference, not tested) |
| --- | --- | --- |
| search stops early | a QC gate must not accept a two-phase verdict unless every candidate was ruled out; the harness can enforce it (refuse the answer until all nine were simulated) | a reward that pays only for the final set does not pay for ruling out; an environment that scores the elimination step, or penalises unexamined candidates, targets this directly |
| looked and rejected | the light phase is seen but judged as noise; a residual summary (largest unexplained peaks), not a raw array, is the registered next tool | data with weak but real second phases, labelled, near the 0.10-0.15 weight band |
| confidence backwards on T3 | confidence cannot route items to human review on this task; route by tier or by unexplained residual instead | calibration needs to be measured per difficulty band, not pooled: the pooled AUROC (0.69) hides the failure |

## Limits

- One run per arm, 40 T3 items per run; the bins hold 10-18 items each.
- The audit was designed after seeing the data. That is why it is registered forward (P63, P64)
  and not quoted as a result until it replicates.
- Thinking was not returned, so "the model decided the leftover peaks were noise" is read from
  the answer text, not from its reasoning.

## Replication (2026-12-07)

Registered as P63 and P64; data in [results/xrd/trace_audit.json](../results/xrd/trace_audit.json)
(arms A, B, B2 and the three new runs).

| run | T3 answered | right / wrong | wrong that never simulated the minor phase | right that did | T3 AUROC | wrong at conf >= 0.8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Opus 5.5 arm B, public (the audit) | 39 | 19 / 20 | 11 of 20 | 19 of 19 | 0.24 | 15 of 20 |
| **Opus 5.5 arm B, t3ext (new items)** | 57 | 38 / 19 | **13 of 19** | **38 of 38** | **0.16** | 12 of 19 |
| Sonnet 5.5 arm B, public | 31 | 10 / 21 | 7 of 21 | 10 of 10 | 0.53 | 3 of 21 |
| Haiku 5.5 arm B, public | 6 | 0 / 6 | 1 of 6 | none right | not defined | 2 of 6 |

**Finding 1 (search stops early): replicated for Opus, not for Sonnet.** On t3ext, Opus
examined a median of 4 candidates on wrong answers against 7 on correct ones, never all nine on
a wrong answer, and every correct answer had simulated the minor phase. Sonnet searched wider
(median 6 on wrong answers, 9 on correct, all nine on 13 of 31 items); 14 of its 21 wrong
answers had looked at the minor phase and left it out, and 10 of them named a wrong second
phase or two wrong phases, an error class Opus almost never makes. Simulating the minor phase
remains necessary for a correct answer in every run (67 of 67 correct answers did), but for
Sonnet it is far from sufficient.

**Finding 2 (confidence backwards on T3): replicated for Opus, not for Sonnet.** Opus t3ext:
accuracy 17 of 18 at confidence 0.5-0.7 and 4 of 16 at 0.8-0.9. Sonnet's T3 confidence carries
no information either way (0.53): it states 0.5-0.7 on 20 of 31 two-phase answers, right or
wrong. Haiku answered too few items to read.

What this changes: the two findings describe Opus 5.5 on this task and harness, and they are
now measured on 96 two-phase answers, not 39. The product rule stands (do not route two-phase
items by confidence; do not accept a two-phase verdict until every candidate is ruled out),
and the registered next arm (rule out every candidate before answering) is aimed at Opus. Wider
search alone is not the cure: Sonnet searched wider and was right less often (32 % vs 49 % on
the same public items).
