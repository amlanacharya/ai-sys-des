# Production agent lesson

## Problem
Readers know individual agent techniques but need to follow one request through a complete production design, understand the reason for each box, and see how failures change the outcome.

## Solution
One additive lesson in Agent internals, with an original fictional duplicate-EMI-payment case. The diagram adds routing, bounded control loop, context and state, read tools, a policy gate/explicit approval, durable action ledger and receipt verification, then tracing and cost. Existing lessons provide deeper reading. Use the current lesson, lab, exercise, reference, and address formats; add to Agent builder path. No real financial action or external model.

## Acceptance criteria
- A reader can navigate the new lesson's eight steps, follow the animated edges, and access the referenced lessons. No old address, progress key, or completed exercise changes.
- The lab lets the reader choose a normal request, timeout before or after payment, wrong owner, or budget exhaustion; advance the run; approve or decline; reconcile; and reset.
- A successful case needs explicit approval and a verified receipt; at most one simulated return of ₹1,200 per run. A lost response never makes an unconfirmed return look complete. A retry retains the action key and uses provider evidence. Wrong owner, rejection and exhausted budget cannot start a payment.
- A trace shows the decision, ledger and outcome; controls and result are readable at existing mobile and desktop breakpoints. All values are teaching assumptions, not measurements. Reuse the current quiz mechanism and link the existing hand-written loop exercise.

## Testing
User agreed to page navigation and lab seam, including timeout/retry, forbidden action and budget stops. Use the content script's established lab boundary for deterministic red-green tests, then browser navigation/controls and repository-wide checks. No change to the common renderer or persistence. Out of scope: new framework, new visual theme, real service, production agent or copied video artwork. Release via reviewable branch.
