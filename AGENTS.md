# AI systems course
One static page that teaches system design: `index.html`, and the text and labs in `course/`. No build step.

## Commands
- Check every change: `node check.js`
- Before a merge: `node check.js --browser`. It also runs the rule tests
- Reports: `.artifacts/verification/verification_summary.md`

## Hard rules
- After a change to a lesson or exercise run `node check.js --save`. It writes `course/catalog.js`, which nobody edits by hand. Checked by `check.js`.
- Lessons contain no sources. References go in the reference list. Partly checked by `check.js`: it finds links and listed titles of four words or more.
- Never rename a lesson or exercise id, or remove a step or a `done:` line: readers have links and progress. Checked by `check.js` against `addresses.json`, which may not lose anything that is on `origin/main`.
- The `content` script and the labs never touch the page. Checked by `check.js`, also inside functions.
- A lab stands in the file of its topic, under `// Labs`. Two labs never share a name, and a lab works at both ends of each slider and for every choice. Checked by `check.js`.
- The page logs no console errors. Checked by `check.js --browser`.
- A lesson names a trade-off and says why. Checked by `check.js`. AI as a client or colleague belongs in an exercise, never in a lesson.
- An exercise asks the reader to decide before it gives a prompt, and a prompt never holds the answer. Partly checked by `check.js`: it counts the lines and looks for a [BLANK].
- Wrong quiz options are as specific as the right one. Partly checked by `check.js`.

## Look here
- Lesson, lab, exercise and reference formats: README.md
- Terms: GLOSSARY.md
- Decisions: docs/adr/
- Repeated mistakes: docs/PATTERN_BUFFER.md
- A new rule in `check.js` needs a case in `check.test.js` that breaks it
- Specs and tickets: .scratch/
