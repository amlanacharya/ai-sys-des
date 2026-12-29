# References tab, honest quizzes, reading order and six new lessons

Status: ready-for-agent

## Problem Statement

Lessons are cluttered with sources in different forms, and some point at a document the reader cannot open. Two lessons show the wrong lab. Five statements are wrong or incomplete. The right quiz answer can be guessed because it is the longest. The course opens with its hardest group, most AI lessons lead nowhere, and a lesson counts as finished when its quiz was skipped. Six topics a reader would expect are missing.

## Solution

Lessons only teach. One References tab, last, lists every reference with a link and the lessons it supports. Quizzes test understanding. The home page offers an order to follow, and lessons link to each other. A lesson is finished when its quiz is answered. Six new lessons fill the gaps. One command checks all of it.

## User Stories

1. As a reader, I want no source lines inside a lesson, so that I can follow the idea without distraction.
2. As a reader, I want one References tab at the end, so that I know where to look for further reading.
3. As a reader, I want each reference to open the real document, so that I can check a claim.
4. As a reader, I want each reference to name the lessons it supports, so that I can go back to the topic.
5. As a reader, I want to link to the References tab, so that I can share it.
6. As a reader, I want assumed numbers marked in the lesson, so that I do not mistake them for measurements.
7. As a reader, I want the lab to match the step, so that trying it teaches the right thing.
8. As a reader, I want correct numbers, so that I can trust the course.
9. As a reader taking a quiz, I want believable wrong answers, so that a right answer means I understood.
10. As a reader taking a quiz, I want a second question that asks me to apply the idea, so that I test more than recall.
11. As a reader, I want my answers kept after a reload, so that I do not repeat them.
12. As a reader, I want to try a quiz again, so that I can practise.
13. As a returning reader, I want lessons I finished to stay finished, so that I do not lose progress.
14. As a returning reader, I want my old links to work, so that my notes stay useful.
15. As a beginner, I want the fundamentals first, so that I do not start with GPU memory.
16. As a beginner, I want a path to follow, so that I do not have to choose from 83 lessons.
17. As an agent builder, I want a path about agents, so that I skip what I do not need.
18. As a candidate, I want an interview path, so that I practise full designs.
19. As a reader, I want links to related lessons, so that I can go deeper on a shared idea.
20. As a builder, I want a lesson on agent security, so that I can limit what a poisoned page can do.
21. As a builder, I want a lesson on RAG quality, so that I can find which part is failing.
22. As a builder, I want a lesson on prompting, RAG and fine-tuning, so that I pick the right one.
23. As a builder, I want a lesson on tools and MCP, so that a model can use my tools correctly.
24. As a builder, I want a lesson on tracing LLM apps, so that I can explain a bad answer.
25. As a platform engineer, I want a lesson on newer serving methods, so that I understand current designs.
26. As the owner, I want one check command, so that these mistakes do not return.
27. As the owner, I want the text format documented, so that I can add a lesson without reading the parser.

## Implementation Decisions

- Decisions 0001, 0002 and 0003 apply.
- The content script owns lessons, labs, references, paths and group order, and never touches the DOM. The app script draws.
- The lesson format loses its source field, its reference lines and its notes about where ideas came from. It gains an assumption line.
- The References tab has its own address and sits after the two tracks. It also holds the credit for the format of the site and for the interview questions some lessons answer.
- Studies named in a sentence because the finding is the lesson stay as content. Bare citations go.
- Group order in the AI track starts with AI engineering fundamentals. Lesson text never refers to a lesson by number.
- Paths are ordered lists of lesson ids shown on the home page.

## Testing Decisions

- One seam: the content script, run in Node. Rules check what a reader would meet, not how the parser works.
- A browser run opens every step at two widths, and covers progress, the References tab and the quiz.
- Each rule is broken once on purpose to see it fail.
- No earlier tests exist in the repo.

## Out of Scope

- Moving the five oldest lessons to the text format.
- CI, hooks and deployment.
- A search over lesson text.

## Further Notes

The page has no server, so progress stays in the reader's browser.
