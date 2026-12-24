# DriftBench: A Synthetic Benchmark for Detecting Sensor Drift

> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.

**Mirela Vostrikova¹, Anselm Okafor-Thwaite¹**
¹ Halvorsen Institute of Synthetic Systems

Code and data: https://example.org/mvostrikova/driftbench

## Abstract
We present DriftBench, a synthetic benchmark of 9 drift patterns over 3 sensor types. A change-point detector
reaches F1 = 0.88, against 0.79 for a fixed-threshold baseline. This extends our earlier work on calibration
(Vostrikova and Okafor-Thwaite, 2025), where we introduced the simulator used here.

## Method
Each of the 9 patterns is injected into simulated readings from 3 sensor types. Detectors are scored by F1 on
the drift onset, with a tolerance of 10 samples.

## Results
Table 1: Detection F1 on DriftBench.

| Detector | F1 |
|---|---|
| Fixed threshold | 0.79 |
| Moving average | 0.83 |
| Change-point (best) | 0.88 |

## Limitations
Synthetic drift only. Real sensors drift in ways the 9 patterns do not cover.

## Acknowledgements
We thank Dr. Leopold Ramanauskas for the simulator. Funded by grant HISS-2291-C of the Halvorsen Institute.
