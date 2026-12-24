# Does Curriculum Ordering Help a Small Model Learn Synthetic Arithmetic?

> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.

**Emeka Halloran-Oyelaran¹, Signe Aaltonen¹**
¹ Example Laboratory for Learning Dynamics, Midvale Example University

## Abstract
We train a small sequence model on synthetic multi-digit addition, with examples ordered either at random or from
short to long (a curriculum). With the curriculum, test accuracy is 0.78 against 0.71 with random order (mean of
5 seeds).

## Method
Both conditions see the same 200,000 examples and differ only in order.

## Results
Table 1: Test accuracy (mean of 5 seeds).

| Condition | Test accuracy |
|---|---|
| Random order | 0.71 |
| Curriculum | 0.78 |
| Curriculum without warm-up (ablation) | TBD |
| Reverse curriculum (ablation) | TBD |

The two ablation runs have not been run yet. No significance test has been computed; per-seed results were not
saved for the random-order condition.

## Limitations
One task, one model size. The ablations and a significance test are still to do.
