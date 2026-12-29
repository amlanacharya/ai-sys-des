# 0005 References open from a footer link, not a tab

- Date: 2026-12-29 · Status: accepted

## Context
The References tab sat beside the two tracks and filled about 11 screens on a desktop and 27 on a phone. The owner meant references as a footnote.

## Decision
A small link in the footer of the home page opens the reference list at `#references`. The list folds by topic. Credits are the last fold of the list. Lessons still hold no sources, see 0002.

## Rejected options
- Footnotes under each lesson, or numbered marks in the text. Both put sources back into lessons.
- A compact tab. It still gives references the same weight as a track.

## Enforced By
`node check.js --browser` opens the list from the footer link and goes back with a track button.

## Prediction
Links to `#references` keep working, and nobody asks where the sources are.

## Revisit When
Readers cannot find the references, or ask for them inside a lesson.
