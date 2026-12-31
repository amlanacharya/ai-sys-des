# 0001 One HTML file, checked by a Node script that needs no install

- Date: 2026-12-29 · Status: accepted, "one file" replaced by 0010

## Context
The page must open as a file and paste into a single-file host. Content mistakes reached readers unseen.

## Decision
Keep everything in `index.html`. Keep lesson data, labs and the parser in a script that never touches the DOM, so `check.js` can run that same code in Node.

## Rejected options
- A build step. It needs an install for every edit and adds a second `index.html` that can go stale.
- Fetching each lesson. Browsers block it for a page opened as a file.

## Enforced By
`node check.js` runs the content script without a DOM, so a DOM call there fails. It also fails above the size limit, see 0009.

## Prediction
The next 10 lessons ship with no wrong lab, broken link or missing reference.

## Revisit When
The gzipped page passes the limit in 0009, or a second person edits lessons at the same time.
