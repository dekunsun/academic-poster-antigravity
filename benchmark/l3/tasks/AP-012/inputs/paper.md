# Queue Discipline and Waiting Time in a Simulated Walk-In Clinic

> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.

**Ruairí Castellanos-Nkemelu¹, Yuki Oppenheimer-Sato¹**
¹ Example Operations Modelling Group, Riverbend Example University

## Abstract
We simulate a walk-in clinic with 4,000 patients and compare two queue disciplines. Shortest-job-first cuts the
mean wait from 42 min under first-come-first-served to 21 min, but the longest wait grows from 95 min to 160 min.

## Method
A discrete-event simulation of 4,000 patients over 30 simulated days, with 3 clinicians.

## Results
Table 1: Waiting time by queue discipline (minutes).

| Discipline | Mean wait | Longest wait |
|---|---|---|
| First-come-first-served | 42 | 95 |
| Shortest-job-first | 21 | 160 |

## Limitations
Service times are known in advance in the simulation; in a real clinic they are not.
