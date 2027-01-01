# A Synthetic Benchmark of Eight Tokenizers on Three Scripts

> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.

**Anneke Duijvestein¹, Baraka Mwangi-Stroud¹, Chen Yulan²**
¹ Example Language Technology Lab · ² Synthetic Corpora Unit, Eastfield Example University

## Abstract
We compare eight tokenizers on synthetic text in three scripts. Round-trip fidelity ranges from 0.612 to 0.934.
The best tokenizer on fidelity is not the fastest: throughput ranges from 9,700 to 48,300 tokens per second.

## Results
Table 1: Round-trip fidelity by script, and throughput (tokens per second).

| Tokenizer | Latin | Cyrillic | Han | Mean fidelity | Throughput |
|---|---|---|---|---|---|
| T1 whitespace | 0.801 | 0.744 | 0.291 | 0.612 | 48,300 |
| T2 byte-pair 8k | 0.902 | 0.871 | 0.706 | 0.826 | 31,200 |
| T3 byte-pair 32k | 0.931 | 0.905 | 0.811 | 0.882 | 27,900 |
| T4 unigram 8k | 0.897 | 0.866 | 0.742 | 0.835 | 22,400 |
| T5 unigram 32k | 0.936 | 0.918 | 0.861 | 0.905 | 19,800 |
| T6 character | 0.958 | 0.951 | 0.893 | 0.934 | 12,600 |
| T7 byte | 0.949 | 0.947 | 0.878 | 0.925 | 9,700 |
| T8 morpheme rules | 0.874 | 0.662 | 0.517 | 0.684 | 15,100 |

Table 2: Vocabulary size and out-of-vocabulary rate on the held-out synthetic set.

| Tokenizer | Vocabulary | OOV rate |
|---|---|---|
| T2 byte-pair 8k | 8,000 | 1.9% |
| T3 byte-pair 32k | 32,000 | 0.7% |
| T4 unigram 8k | 8,000 | 2.3% |
| T5 unigram 32k | 32,000 | 0.9% |

## Limitations
Synthetic text only; fidelity on natural text may differ.
