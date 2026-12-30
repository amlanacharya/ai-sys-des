# 0006 Exercises are text with prompts to copy, and the page calls no model

- Date: 2026-12-30 · Status: accepted

## Context
Lessons and labs teach by showing. The owner wants one place that also says what to practise and how to prompt AI agents, so that a reader can design, attack, build and then make something of their own.

## Decision
Add a Practice page with exercises, written as text in the `exercises` block like the lessons. Each one makes the reader decide first, gives prompts to copy, lists what must have been seen to be done, and ends with ideas for an own version. Ticks stay in the browser. Practice is a third button beside the two tracks.

## Rejected options
- Call a model from the page. It needs a key or a server, costs money for each reader, and ties the course to one provider.
- Put a prompt at the end of each lesson. Real tasks need several lessons, and the reader would skip the deciding.
- Give model answers. The reader would compare words. The `done:` lines ask for something they have seen instead.

## Enforced By
`node check.js` checks the parts of each exercise, and that no exercise loses a `done:` line that is on `origin/main`. `node check.js --browser` copies a prompt, ticks the checks and reloads.

## Prediction
Prompts stay useful when models change, because they name the evidence to ask for and not a product.

## Revisit When
The page passes 300 KB, see 0001. With the 24 lessons and 23 exercises of this change it is at 297 KB, so the next batch needs a second file or a higher limit. Also when readers ask to share their results.
