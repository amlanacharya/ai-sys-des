# 0010 Each topic is its own file and loads when it is opened

- Date: 2026-12-31 · Status: accepted, replaces "one file" in 0001 and the limit in 0009. The 60 KB for a text file is replaced by 0012, the place of the labs and the 150 KB by 0013

## Context
The page reached 443 KB gzipped, past the 440 KB at which 0009 asks how it should load. Each reader downloaded and parsed 134 lessons to read one. The owner asked to divide the page into topics.

## Decision
- The text moves to `course/`, one file for each group of lessons, plus exercises, prompts and references. Labs and drawing stay in `index.html`.
- A file is a script that hands its text to `courseText`. A script also loads for a page opened from disk, where `fetch` is blocked.
- `course/catalog.js` holds one line for each lesson and exercise: what the lists, the progress and the search need. `node check.js --save` writes it, and `check.js` fails if it is stale.
- Every address and all stored progress stay as they are.

Time until the page can be used, on slow 4G (1.6 Mbit/s) and a four times slower processor, median of five loads:

| | One file | Topic files |
| --- | --- | --- |
| Home page | 2.6 s | 1.0 s |
| A lesson | 2.6 s | 1.5 s |

## Rejected options
- Split the file and load every part at once. Easier to edit, but the reader waits as long as before.
- One page for each topic. Old links would need redirects, and search, paths and progress would have to work across pages.
- A build step. See 0001.

## Cost
- The page is no longer one file. A host must receive `index.html` and `course/` together.
- The first lesson of a topic needs the network. If its file does not arrive, the page offers "Try again".
- One generated file is in Git.

## Enforced By
`node check.js`: at most 150 KB gzipped for the first load, at most 60 KB for a text file, each lesson in the file of its group, a catalog that matches. `--browser` checks that the home page loads no lesson text and that a lost file can be tried again.

## Prediction
A new lesson adds about 0.1 KB to the first load, and not 4 KB. A new lab still adds its code.

## Revisit When
The first load passes 145 KB. The labs are most of it, so move them next to their lessons.
