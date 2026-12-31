# Knowledge architecture lab: held-out run

This showcase is a replay of a real CPU lab run on 2026-12-31 (IST), not a simulated search or a live LLM. The public display artifact is [showcase.json](showcase.json), copied byte-for-byte from the independent sealed evaluator.

## Experimental contract

- 221 passages from pinned Transformers v4.47.1 documentation and explicitly synthetic version/conflict fixtures. The documentation sources are listed in the [Transformers source tree](https://github.com/huggingface/transformers/tree/v4.47.1/docs/source/en); source labels and line ranges in the replay identify actual ranked captures.
- One curated catalog and retrieval configuration frozen before a separate author saw only the raw sources. 60 independently authored questions: 48 answerable (including four unresolved conflict questions) and 12 unsupported; 44 real questions, 16 synthetic. Single author; no second human adjudicator.
- Nine retrieval strategies with common authority and five unique passage slots. Version eligibility is checked before ranking/expansion. Temporal validity and conflicting ties are explicit.
- Retrieval predictions sealed before labels were disclosed to a different evaluator. 540 records, 1,638 invocations, 1,080 workflow-stage files validated, 92.12 s end-to-end wall time. Three warm repetitions per method/question plus one cold query and warmups per method.
- Complete evidence counts answerable questions whose every required evidence group appears in the top five. Recall@5 is macro group recall. Evidence ranking metrics are not answer quality. Long-context/model generation, correctness and abstention were not measured.
- Development overlap check: zero exact matches; three close semantic matches and one partial overlap disclosed, all retained. Do not treat this small benchmark as general production evidence.

## Observed results

Rounded for display; exact complete/48, recall, p95 and six recorded case rankings are in the JSON.

| Strategy | Complete /48 | Group recall@5 | MRR@5 | nDCG@5 | Warm p50 / p95 (ms) | Conflict groups complete /4 |
|---|---:|---:|---:|---:|---:|---:|
| BM25 | 36 | .792 | .767 | .742 | 14.1 / 101.4 | 2 |
| Combined | 34 | .806 | .600 | .634 | 51.5 / 185.5 | 4 |
| Dense MiniLM | 38 | .826 | .738 | .724 | 19.6 / 121.5 | 4 |
| Hybrid plus graph one-hop | 38 | .847 | .750 | .748 | 40.7 / 174.0 | 4 |
| Token overlap/phrase | 18 | .434 | .361 | .358 | 21.9 / 127.2 | 0 |
| Hybrid lexical and dense RRF | 38 | .851 | .765 | .752 | 36.2 / 170.0 | 3 |
| Hybrid plus scripted ICM verification | 38 | .851 | .765 | .752 | 49.9 / 184.3 | 3 |
| Linked OKF concepts | 16 | .361 | .339 | .331 | 3.3 / 13.2 | 3 |
| Plain curated concept citations | 17 | .389 | .358 | .354 | 2.9 / 23.5 | 3 |

All gated methods had zero eligibility violations. Unsupported questions returned passages on 11/12 for OKF and Plain; 12/12 for the others. That is retrieval behavior, not an incorrect generated answer or actual abstention. Hybrid versus combined complete coverage: +8.33 percentage points; paired bootstrap 95% interval −4.17 to +18.75 points. The interval spans zero. The scripted ICM path is a staged workflow, not a measured LLM planning improvement. A curated catalog can improve inspectability without improving ranking on these questions.

## Provenance

Public replay JSON SHA-256: `ad077ff852fc22c13ad92ccac582dc195fdceb248fd2f5f5ab0f947bd4a4fa13`.

The JSON's provenance keys link the snapshot, code freeze, requests, independent labels, result seal, manifest and receipt SHA-256. This static course contains selected results and six predetermined replay questions, not the full engine. The complete runnable lab, reproduction commands, corpus licences, verification logs, cold timings, category metrics, and all paired confidence intervals are provided separately to the repository owner for review. The private lab original code is not released by this PR. Nothing here relies on an inference endpoint.

Original specs: [OKF](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md), [ICM paper](https://arxiv.org/abs/2603.16021), [GraphRAG query overview](https://github.com/microsoft/graphrag/blob/main/docs/query/overview.md).

[workflow-stages.json](workflow-stages.json) is the independent evaluator's SHA-256-verified extraction of the two staged methods on the same six fixed questions: 36 warm0 stage files, with matching digests checked across 108 measured files. Stage numbers, allowed source count, candidate and selected passage counts, and verification/conflict map are actual recorded observations. The conflict map describes eligible source versions, not a semantic answer verdict. No per-stage timings were available. SHA-256: `36b09e8b09bb305250a8202acbafb6bb7681b06b7e4238ef37c86aa9c516cc0a`.
