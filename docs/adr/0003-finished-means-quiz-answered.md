# 0003 A lesson is finished when its quiz is answered

- Date: 2026-12-29 · Status: accepted

## Context
A lesson counted as done once every step had been opened. Answers were lost on reload. Progress lives only in the reader's browser, so a wrong change cannot be repaired later.

## Decision
Done means every step seen and every quiz question answered, right or wrong. Answers are stored in a new key, by the text of the question and the option. On the first visit after this change, lessons already done under the old rule are saved as kept, and a lesson that becomes done later is saved the same way. It stays done when a step is added, a question is edited or the reader tries the quiz again.

## Rejected options
- Storing answer positions. Options are rotated by a rule that depends on the lesson name, so positions move when text changes.
- Applying the new rule to old progress. Every finished lesson would lose its mark.

## Enforced By
`node check.js --browser` opens the page with old progress and checks that a finished lesson stays done and a new one needs its quiz.

## Prediction
No finished lesson loses its mark. An edited question in an unfinished lesson asks only for that question again.

## Revisit When
Progress moves to a server, or lessons need a pass mark.
