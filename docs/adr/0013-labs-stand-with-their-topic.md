# 0013 Labs stand in the file of their topic

- Date: 2027-01-01 · Status: accepted, replaces "labs stay in `index.html`" and the 150 KB for the first load in 0010

## Context
The first load reached 147 KB gzipped, past the 145 KB at which 0010 asks for this step. Every reader downloaded 227 labs to use one.

## Decision
- The labs of a topic stand in its file in `course/`, below the lessons, under the line `// Labs` and in one block `{ }`. Names inside the block are private to the topic.
- `index.html` keeps only helpers that labs of several topics use, such as `bar` and `range`.
- The limit for the first load goes from 150 to 70 KB, so that labs do not return to the page. It is now 57 KB.

Time until the page can be used, on slow 4G (1.6 Mbit/s) and a four times slower processor, median of five loads:

| | Labs in the page | Labs with the topic |
| --- | --- | --- |
| Home page | 1.2 s | 0.6 s |
| A lesson, first of its topic | 1.4 to 1.5 s | 0.9 to 1.1 s |

## Rejected options
- A second file for the labs of each topic. It can fail or be old by itself, and each topic would need one more request.
- One file for all labs. The first lesson would still wait for all of them.

## Cost
- The first lesson of another topic loads that topic's labs too, 1 to 20 KB more than its text alone.
- A lab cannot use a name from another topic. Move the helper to `index.html` if two topics need it.

## Enforced By
`node check.js`: each lab in the file of the topic that uses it, no lab in `index.html`, no use of the page inside a lab, at most 70 KB gzipped for the first load and 75 KB for a topic file.

## Revisit When
A topic file passes 65 KB. "Serving and knowledge" is the largest, with 48 KB.
