# Pattern buffer

Mistakes seen here, waiting to become a check. Close an entry when a check catches it.

## PB-001 A listed source is named in a lesson by a short title
- Opened: 2026-12-29
- Closed:
- Seen: 0
- Status: open
- Source: review

Evidence: known gap in the `sources` rule of `check.js`, found while testing it. Not seen in a lesson yet.
Proposed check: a list of short titles that are never technique names, in the `sources` rule
Must fail on: a note that says "See Building effective agents"
Must pass on: a note that says "This loop is called ReAct"
