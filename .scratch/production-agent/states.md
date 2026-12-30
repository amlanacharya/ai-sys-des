# Lab state map

All payment calls are simulated. State is per run in the browser; no network or real money. Cases are fixed when a run starts. The diagram teaches durable server state, not durability of this toy lab.

| State | Advance | Approve | Decline | Reconcile / retry |
|---|---|---|---|---|
| Ready | reject | reject | reject | reject |
| Routed | Observe | reject | reject | reject |
| Observed | Proposed, or Stopped at limit | reject | reject | reject |
| Proposed | Await approval, or Denied for wrong owner | reject | reject | reject |
| Await approval | reject | Pending (reserve stable action key) | Denied | reject |
| Pending | Confirmed if receipt; Unknown if timeout | ignore | reject | reject |
| Unknown | reject | ignore | reject | Confirmed if provider receipt exists, else Retryable |
| Retryable | reject | ignore | reject | Confirmed by executing same key once |
| Confirmed | Finished | ignore | reject | ignore |
| Finished, Denied, Stopped | ignore | ignore | ignore | ignore |

Start a case or reset from any state clears the fictional run. Repeats never issue a second simulated return. Approval binds amount and target, and the key is fixed before executing. The lab models provider deduplication for this key and authoritative status lookup; a real integration must verify those guarantees before retrying. Unknown status is not failure or proof of success.

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Routed: start case
  Routed --> Observed: advance
  Observed --> Stopped: budget used
  Observed --> Proposed: advance
  Proposed --> Denied: wrong owner
  Proposed --> AwaitApproval: gate permits
  AwaitApproval --> Denied: decline
  AwaitApproval --> Pending: approve
  Pending --> Confirmed: receipt
  Pending --> Unknown: timeout
  Unknown --> Confirmed: existing receipt
  Unknown --> Retryable: no receipt
  Retryable --> Confirmed: same key
  Confirmed --> Finished: advance
```
