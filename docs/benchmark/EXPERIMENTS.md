# Experiments

Only aggregate numbers are given: the source papers and the posters built from them are not redistributable and stay in a
private repository. "Builder" means a general coding agent in a cloud container given only a paper (or repository), the skill
folder, a board size and a protocol. It is not the Antigravity agent.

## Blind-build rounds

| Round | Builds | Candidate | PRINT_READY | Numeric claims, unsettled on re-extracted text | Automatic crops matching the figures finally used | Posters with a figure under 150 ppi | Grids set by hand |
|---|---|---|---|---|---|---|---|
| 3 | 27 (24 papers, 3 own repositories) | `07524e0` | 27 | 0 of 962 (old check; 22 of 27 posters pass the strict one) | 51 of 97 (53%) | 7 | about 6 |
| 4 | 18 unseen papers | `abd64d1` | 18 | 0 of 605 (strict) | 55 of 64 (86%) | 0 | 3 |
| 5 | 18 papers, 16 never seen | `f9dcb28` | 18 | 0 of 602 (strict) | 59 of 65 (91%); 53 of 57 (93%) on the 16 | 1 | 2 |

Boards in each round: A0 portrait, A1 portrait, 48×36 in, in equal thirds.

## Measured changes

| Change | Measured on | Before | After |
|---|---|---|---|
| Untagged number equal to a claim's value no longer passes | round 3, 27 posters | 27 pass | 22 pass (31 untagged numbers on 5 posters) |
| Figure extraction rewrite | 97 reference boxes (tuning set) / 21 (held out) | 51 / 12 | 92 / 18 |
| Cramped-text cost in layout | round 5, 18 posters | cramped area 1.52% of the page | 0.54% (4 better, 1 worse) |
| Keep panel order in `best` | round 5, 18 posters | 1 reordered | 0 |
| Word density counts panels only | rounds 3–5, 63 posters | mean ≈ 630 words/m², 20 flagged | ≈ 420, 5 flagged |
| Text spilling out of its block is overflow | 63 final posters | not detected | detected; 0 false positives after the threshold was set to most of a line |

## Limits

- Builder, judge and fixer are the same kind of agent. No human has rated the posters.
- Thresholds (bare patch, cramped text, loose figure) were set on these posters.
- Script metrics and visual quality disagree: in every round builders reported visibly weak pages that passed every check.
