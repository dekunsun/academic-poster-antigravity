# Batching acknowledgements cuts commit latency without losing fault tolerance

Mira Testcase, Jon Fixture and Lin Sample (Example Institute of Field Science; Placeholder University)

## Abstract

Leader-based consensus spends most of its time waiting for acknowledgements. Quietquorum batches them per follower and commits on the first quorum of batches.

## Results

All runs used a cluster of 7 nodes.

The nodes were spread over 5 regions.

With batching, median commit latency was 41 ms.

The baseline protocol had a median commit latency of 118 ms.

The tail latency with batching was 96 ms.

Peak throughput reached 12,400 transactions per second.

After a leader failure the cluster recovered in 1.3 s.

The cluster tolerates 2 node failures, as the baseline does.
