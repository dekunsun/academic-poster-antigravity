# Adaptive Cache Warming Cuts Tail Latency in a Synthetic Key-Value Workload

> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.

**Ilse Brandvold¹, Tomas Okonjo-Reyes¹**
¹ Department of Synthetic Systems, Norhaven Example University

## Abstract
Cold caches cause long tail latencies after a restart. We study adaptive cache warming, which replays the most
recently requested keys in order of predicted reuse. On a synthetic trace of 1,200,000 requests, adaptive warming
reduces p99 latency from 48.2 ms to 29.9 ms, a 38% reduction, and raises the cache hit rate from 0.74 to 0.91.

## 1 Introduction
After a restart, a key-value cache is empty and every request is a miss. Operators usually warm the cache with a
static list of popular keys. A static list goes stale when the workload shifts.

## 2 Method
Adaptive warming keeps a compact log of the last requests and scores each key by predicted reuse. At start-up it
replays keys in score order until a time budget is spent. We compare four policies on one synthetic trace and
report the mean of 3 seeds.

## 3 Results
Table 1: Latency and hit rate in the first ten minutes after a restart (mean of 3 seeds).

| Policy | p50 (ms) | p99 (ms) | Hit rate |
|---|---|---|---|
| No warming | 6.1 | 48.2 | 0.74 |
| Static warming | 5.8 | 41.7 | 0.81 |
| LRU-prefetch | 5.6 | 35.4 | 0.86 |
| Adaptive (ours) | 5.2 | 29.9 | 0.91 |

Figure 1 shows p99 latency by policy, Figure 2 the hit rate, and Figure 3 the hit rate over the first ten minutes
under adaptive warming.

## 4 Limitations
The study uses a single synthetic trace and was not tested on production traffic. Adaptive warming adds a memory
overhead of 12% for the request log.

## 5 Conclusion
Adaptive warming gave the lowest tail latency of the four policies on this trace.
