# SpecLab: program overview

As of 2026-12-07 · one page for a program review · details in the [README](../README.md), [PRD](prd.md) and [registration log](registration.md)

**Goal.** Turn an industrial customer's material spec (here a next-generation high-k gate
dielectric) into a short candidate list where every number says how far its evidence goes, and
qualify the characterisation step (XRD phase identification) that an automated lab would use to
check what it made. The author owned scope, the rules (register predictions before every run,
keep every run) and every spending decision.

## Milestones

| date | milestone | outcome |
| --- | --- | --- |
| 2026-10-21 | Spec, funnel v0.1 (45k structures) | 6/6 known positives kept, 7/7 negatives removed at the expected stage |
| 2026-10-21 | Funnel v0.2-v0.3 on JARVIS (94k entries) | 20 grade-A oxides, each with its evidence and its gaps |
| 2026-10-21 | XRD eval: 120 public items, 4 baselines | rule-based ceiling measured before any model ran |
| 2026-10-21/22 | Four Opus 5.5 runs (arms A, B, B2, held-out) | tool-using arm qualified on one run; residual-tool arm retired |
| 2026-12-07 | Trace audit of stored runs | two failure modes found; registered forward for replication |
| 2026-12-07 | Sonnet 5.5, Haiku 5.5 (public), Opus on 60 new two-phase items | gate stays on Opus; both audit findings replicate for Opus only; USD 53 of 100 |

## Decisions and what drove them

| decision | evidence | alternative not taken |
| --- | --- | --- |
| A cheap dielectric estimate flags, never removes | recall 0.45 against 765 DFT values | lowering its threshold, which kept two thirds of everything |
| Database stability field replaced by a recomputed one | the field put the industry's standard material 1.78 eV/atom above hull | trusting the field |
| Every threshold carries the method's error, declared first | a known material (ZrO2) lost by 0.04 eV, accepted as the stated cost | tuning the threshold after seeing who failed |
| A phonon check is required for the top grade | 9 of 29 top-grade entries were computed at unstable structures | reporting the divergent values |
| Residual-tool arm retired | the model looped on the tool; 40 of 120 items never answered | patching the run mid-flight |
| Qualification on one run, repeat only on a shortfall | item count, not run count, limits the two-phase estimate | three runs at three times the cost |
| A leaked held-out set disclosed, not quietly reused | committed by mistake; unseen by the model but public | calling it private |
| Model confidence not used to route two-phase items | AUROC 0.24-0.34 on two-phase answers | a confidence threshold for human review |

## Budget

| run | estimate (USD) | actual | ratio |
| --- | ---: | ---: | ---: |
| arm A, public | 8.5 | 14.50 | 1.7 |
| arm B, public | 15-30 | 32.03 | 1.1-2.1 |
| arm B2, public | 32-51 | 49.33 | in range, result not worth it |
| arm B, held-out | 19 | 15.91 | 0.84 |
| P60-P68 pilots (Sonnet, Haiku, Opus t3ext) | | 3.82 | |
| Sonnet 5.5, arm B, public | 26.45 | 24.00 | 0.91 |
| Haiku 5.5, arm B, public | 1.46 | 1.19 | 0.82 |
| Opus 5.5, arm B, t3ext | 13.09 | 24.16 | 1.85 |
| **total** | | **164.94** | |

Early estimates ran low because numbers tokenise one per token (20k input tokens per item) and
every tool round resends the conversation. Since then: a 15-item pilot before any full run, a
hard stop checked before every batch round, and each run names the decision it informs
([budget rules](budget.md)). The held-out run, the first under these rules, landed at 0.84x;
the P60-P68 batch at 1.19x overall (USD 53.17 of USD 100 approved), with the Opus t3ext run at
1.85x because its five pilot items were easier than the set.

## Scoreboard

68 registered predictions resolved: 35 held, 29 failed, 4 unreadable. Failures are logged with
their direction; the ones that changed the design are in the table above.

## Open risks and next step

| risk | response |
| --- | --- |
| The gate depends on one model | Sonnet 5.5 is below the rule-based baseline on T1 and T3 and costs the same per correct answer (USD 0.33); Haiku 5.5 answered 16 % (spent the cap thinking). The gate stays on Opus; a second vendor's model is the open check |
| Two-phase capability | Opus pooled over 115 answered items: 62.6 % exact (95 % CI 53-71); on t3ext +3 points over the rule-based baseline on the same items, so not yet a margin over rules |
| Opus stops searching early and is surest when wrong | replicated on 57 new items (AUROC 0.16); not seen in Sonnet. Next: a registered harness arm that requires every candidate ruled out |
| Pilots under-read cost on single-tier sets | the Opus t3ext pilot read 1.85x low; pilots now drawn at random across the set |
| Funnel stops before device-relevant checks (band offset to Si, reaction with Si, precursors) | declared in the spec as not screened; next funnel version |
| No material has been made | v1.0 needs one partner lab; the product's claims stop at "computed" until then |
