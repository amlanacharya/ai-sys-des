# 0007 The page may grow to 400 KB, then the Basics track moves out

- Date: 2026-12-30 · Status: replaced by 0009

## Context
0001 and 0006 said to decide again at 300 KB gzipped. With 16 lessons on production, clouds, guardrails, evals, playbooks and frameworks the page has 360 KB. The limit was a guess, so we measured what it costs a reader: the time until a lesson can be used, on a phone with a four times slower processor, median of five loads.

| Connection | 297 KB | 360 KB |
| --- | --- | --- |
| Slow 4G, 1.6 Mbit/s | 2.0 s | 2.3 s |
| Normal 4G, 9 Mbit/s | 0.7 s | 0.8 s |

## Decision
Raise the limit to 400 KB. At that size a lesson opens in about 2.6 seconds on slow 4G, and 3 seconds is the most we accept. This is the last time that we raise it. The next step is a second file for the Basics track, with its own address list.

## Rejected options
- Split now. Old links point to `index.html#lesson-step` in both tracks, so each one needs a redirect, and search, paths and progress must work across two files. That is much work for 0.3 seconds.
- Fetch lessons when they are opened. Browsers block it for a page opened as a file, see 0001.
- Shorten lessons. The labs and examples are what makes the page worth opening.

## Enforced By
`node check.js` fails above 400 KB gzipped.

## Prediction
About 9 more lessons with labs fit before the split.

## Revisit When
The gzipped page passes 390 KB, or a reader reports that the page opens slowly.

## Revisited
2026-12-30, at 394 KB after 0008. Measured in the same way, a lesson opens in 2.7 s on slow 4G, before and after the change, so the limit of 3 s holds. The decision stands: 6 KB are left, and the next batch of lessons or exercises begins with moving the Basics track out.
