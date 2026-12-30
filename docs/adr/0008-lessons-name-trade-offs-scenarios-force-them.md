# 0008 Lessons name the trade-off, scenarios force the reader to choose

- Date: 2026-12-30 · Status: accepted

## Context
An audit of all 126 lessons and 34 exercises found two gaps. 40 lessons named no trade-off. Only one exercise, the cache design for an insurer, had a client who wants something and holds facts back. The others ask for something that is built and proven, in 2 hours to 2 weeks. 52 lessons were named by no exercise. The owner wants to be ready for interviews and real projects.

## Decision
- A lesson holds the theory, the possible trade-offs and why. Each lesson names at least one.
- Everything in which AI plays a client, colleague or interviewer is an exercise.
- The group "Choose and defend" holds scenarios of about an hour without code. Each one belongs to one sentence that clients say in real life. The lesson `tradeoffs` lists these sentences and links to the scenarios.
- A client in a prompt writes its hidden facts as Base64 at the start. A model has no private memory between two messages, so facts that it only "keeps in mind" can change during the talk.

## Rejected options
- A client inside a lesson. A lesson can show one good answer, but it cannot argue back.
- Print the hidden facts in the exercise, folded. The reader sees them, and each talk is the same.
- A good answer for each scenario. See 0006. "Score my decision" gives points only for a sentence of the reader that it can quote.

## Enforced By
`node check.js` finds a lesson without a trade-off, a scenario in the list that does not exist, and an unknown name in `sheet:` or `also:`. That a scenario really forces a choice is not checked.

## Prediction
A reader who has done five scenarios asks for the number that decides before they name a technology.

## Revisit When
Hidden facts come back wrong or readable in common AI tools, or readers say that the clients all sound the same.
