# Course page: architecture

Status: accepted, 2026-12-29. The single file was replaced by `course/` on 2026-12-31, see ADR 0010. Path: redesign of the existing page.

## Problem

Sources sat inside every lesson, in three forms: a source line on each step, a resource list on 18 lessons, and a second list on the home page. The owner wants none of these, and one References tab placed last.
Mistakes also reached the page unseen. Two labs, `budget` and `noise`, were replaced by later labs with the same name, so two lessons showed the wrong exercise (`SEEN`, in the browser).

Out of scope: a backend, accounts, a new visual design, translating lessons.

## Must not change

- Each address `#<lesson>-<step>` opens the same lesson and step. There are 472 (`SEEN`).
- Lessons a reader has finished stay finished.
- `index.html` works opened as a file, and in a host that accepts a single HTML file.

## Targets

| # | Target | Measured by |
| :--- | :--- | :--- |
| 1 | One command, under 10 s, no install, fails on: repeated lab name, unknown or unused lab, source text in a lesson, lesson with no reference, broken cross-link, lost address, right answer longest in over 45% of questions | `node check.js` |
| 2 | 0 sources inside lessons, 100% of lessons covered in the References tab | `node check.js` |
| 3 | 472 of 472 old addresses unchanged | `addresses.json`, read by `check.js` |
| 4 | One file, under 300 KB gzipped (177 KB before) | `node check.js` |
| 5 | A new lesson touches the lesson text and the reference list, plus the labs if it brings a new one | README |

About 1.6 KB gzipped per lesson (`SEEN`), so target 4 leaves room for about 70 more lessons. `ASSUMED`: under 50 new lessons a year. If it is more, only target 4 is affected.

## Chosen: one file, two scripts, one check

```mermaid
flowchart LR
  subgraph page[index.html]
    T[Lesson text<br/>owns lessons] --> C[Content script<br/>parser, labs, tracks, no DOM]
    R[Reference list<br/>owns sources] --> C
    C --> A[App script<br/>drawing, addresses, progress]
  end
  C --> K[check.js]
  AD[addresses.json] --> K
  A --> LS[(localStorage<br/>owns progress)]
```

| Module | Hides | Interface |
| :--- | :--- | :--- |
| Content script | Two lesson formats, the text parser, lab maths, group order | `LESSONS`, `LABS`, `REFS`, `TRACKS`, `PATHS`, the icon and color tables, and functions that say what a step shows. Needs one function that returns a text block by id. No DOM |
| App script | Diagrams, animation, routing, storage | The page itself |
| `check.js` | How content is loaded in Node, every rule | Exit code, one line per problem that says how to fix it |

The seam is the text-block function. It has two real adapters: the page reads a `<script>` element, `check.js` reads the file.

### Critical path: a content mistake

```mermaid
sequenceDiagram
  participant W as Writer
  participant K as check.js
  participant P as Page
  W->>K: node check.js
  K->>K: run content script, apply rules
  alt a rule fails
    K-->>W: exit 1, lesson, problem, fix
  else clean
    K-->>W: exit 0
    W->>P: push
  end
```

## Why the others lost

- **Build step (Vite, source files, CI).** Misses target 1 and 5: checks and build need an install. It also creates a second `index.html` that can go stale. Its gain, separate files, is not needed at this size.
- **Fetch each lesson when opened.** Breaks a must-not-change item: Chrome blocks `fetch` and module imports from `file://` (`SEEN`, tested by the reviewer), and it cannot be pasted as one file.

## Smaller choices

- A reference lists the lessons it supports. Lessons hold no source data at all, so none can leak back. See ADR 0002.
- A lesson is finished when its steps are seen and its quiz is answered. Lessons finished before this rule stay finished. See ADR 0003.
- Lines that say a number is an assumption stay in the lesson, because the reader needs them there. Lines about where an idea came from go.

## Risks

- **Nobody runs the check.** Nothing forces it yet. A pre-push hook or CI job is the next step if a mistake gets through.
- **A parser error blanks the page.** Accepted, because the check runs the same parser, for lessons, arrows and moving dots.
- **A site can move or close.** The check does not call the network, so links need an occasional manual run.

## Rollout and rollback

One push of static files. Rollback is reverting the commit. The new progress key is additive and the old key keeps its format, so the old page still works on data written by the new one.
