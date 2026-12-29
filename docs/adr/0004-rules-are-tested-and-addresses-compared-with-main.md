# 0004 Rules are tested, and addresses are compared with main

- Date: 2026-12-29 · Status: accepted

## Context
`check.js` passed, but nothing showed that its rules could fail. Broken copies of the page showed three gaps: a renamed lesson passed when `addresses.json` was edited to match, a page call inside an unused function passed, and a source named without a link passed.

## Decision
Extend `check.js` and keep it as the one command. `node check.js` is the fast check, `node check.js --browser` the full one.
`check.test.js` breaks each rule once and shows one page that passes. The full check runs it.
`addresses.json` may not lose a lesson or a step that is on `origin/main`.
The content script is searched for uses of the page. Labs run at both ends of each slider, for every choice, and after a few presses of each button.
Lessons may not contain a title from the reference list if it has four words or more. The browser run fails on console errors.

## Rejected options
- A separate `verify` command. It would do the same job under a second name.
- ESLint for page calls. It needs an install, see 0001.
- Checking short titles. "ReAct" and "Tree of Thoughts" are techniques that lessons teach.

## Enforced By
`check.test.js`, run by `node check.js --browser`. Nothing runs either command automatically yet.

## Prediction
No lesson address is lost in the next 10 lessons.

## Revisit When
A page call or a source reaches `main` unseen, or a rule blocks correct text twice.
