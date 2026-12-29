# AI systems course
One static page that teaches system design. No build step.

## Commands
- Check every change: `node check.js`
- Before a push: `node check.js --browser`

## Hard rules
- Lessons contain no sources. References go in the reference list. Checked by `check.js`.
- Never rename a lesson id or remove a step: readers have links and progress. Checked by `check.js` against `addresses.json`.
- The `content` script never touches the page. Checked by `check.js`, which runs it in Node.
- Two labs never share a name. Checked by `check.js`.
- Wrong quiz options are as specific as the right one. Partly checked by `check.js`.

## Look here
- Lesson, lab and reference formats: README.md
- Terms: GLOSSARY.md
- Decisions: docs/adr/
- Specs and tickets: .scratch/
