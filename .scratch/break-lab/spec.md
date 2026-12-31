# Break Lab – approved first release

## Goal
Add original browser-only systems simulations to ai-sys-des. Learner raises workload, finds a real modelled bottleneck, changes a configuration, then verifies recovery and cost. Reference experience: https://ai-system-designer.krishnaik.in/scenarios/store-support/lab2 (inspiration only; no copied datasets, artwork, text or code).

## Approved first slice
One reusable engine, 3 original scenarios derived from existing course lessons: enterprise RAG, LLM gateway, production agent. Expansion to all applicable lessons after validating content/UX. Owner selected three starter systems. PR #14 was independently merged into main; start on refreshed main f9f48a2. Do not merge this PR.

## Design constraints
Maintain single HTML, no build, no new runtime backend or calls, content script pure. Keep existing lesson addresses, progress and browser verification. Separate Break Lab catalog (#break), per-scenario URL (#break-<id>) and links on related lessons. State scoped by scenario; reset, keyboard accessible, responsive, reduced motion unaffected. Reuse existing tokens/styles. No fake measured claims. Use clearly labelled educational assumptions with dimensions, source links in reference list for model concepts. If real vendor pricing is requested, use verified public rates with date, SKU, region, explicit cost scope; distinguish simulation estimates from measured evidence.

## Model
Pure scenario data: baseline daily active users, operations/user/day, peak multiplier, blended total tokens/call, stage capacity units and configurable choices, cost rates, full offered capacity as the target and challenge predicates; stage demand uses requests/s, tokens/min/day or jobs/min as appropriate. Return per-stage demand/capacity, offered vs served traffic, status, most restrictive stage, unmet requests, and estimated monthly served-work spend, fixed and usage breakdown. Distinguish offered demand from completed work; capacity depends on load and mitigation (not color toggles). No invented p95 if no queueing model. Provider outage or downstream outage affects actual path; fallback can saturate. Reduce cost only if control has a causal effect, not by hiding load. For safety guardrails no trade-off enabling unauthorized actions. Challenge completion is evaluated against target load, health, and cost where applicable; never mark complete just by clicking a suggested fix.

## Starter systems
- Enterprise RAG: search and rerank replicas/index, LLM token quota; raise 2x and 4x, scale constrained retrieval, fix token quota/enable safe exact response cache, check demand and bill. Source eligibility stays enforced.
- LLM gateway: shared request admission, provider token quota, fallback/outage. Raise 2x and 5x; repair, simulate provider down; model fallbacks with distinct capacity and cost.
- Production agent: ingress, durable checkpoint workers, tool rate quota, model calls; load, retry amplification, tool throttling, bounded redundant attempts and admission. Do not represent unsafe success as successful capacity recovery.

## Acceptance
Baseline healthy, failure at a specified threshold, ineffective change cannot pass, right change restores capacity with explainable bill shift, subsequent challenge moves bottleneck, outage genuinely reduces service and repair restores it. Unit tests at content seam + real desktop/mobile entry and controls, reset and navigation/progress regression. Check 450KiB budget; run node check.js --browser. No merge without owner's review. AAStack scope choice → spec/vertical tickets → TDD/build → checks → review → aa-pr. Independent reviewer availability must be reported honestly.
