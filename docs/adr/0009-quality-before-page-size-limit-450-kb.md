# 0009 Quality comes before page size, and the limit is 450 KB

- Date: 2026-12-30 · Status: accepted, replaces 0007. The limit is replaced by 0010

## Context
0007 set 400 KB as the last limit. Ten more scenarios, for the 24 lessons that no exercise used, brought the page to 402 KB. They would have had to be shortened to fit. The owner decided that the size may grow and that quality must not suffer from it.

Measured as in 0007: the time until a lesson can be used, on a phone with a four times slower processor, median of three or four loads. The larger pages are this page with filler text that does not compress.

| Connection | 402 KB | 450 KB | 500 KB |
| --- | --- | --- | --- |
| Slow 4G, 1.6 Mbit/s | 2.6 s | 3.3 s | 3.2 s |
| Normal 4G, 9 Mbit/s | 1.2 s | 1.2 s | 1.0 s |

The differences between 450 and 500 KB are noise. The step above 3 s on slow 4G is real. The times of 0007 for normal 4G used a shorter delay, so they are not comparable.

## Decision
- The limit is 450 KB. We accept a little more than 3 seconds on slow 4G for it.
- No lesson or exercise is shortened to save space. The limit is a sign to change how the page loads, and not a sign to write less.
- Every lesson is used by at least one exercise.

## Rejected options
- Fewer or shorter scenarios. That is the loss of quality that the owner does not want.
- No limit. Then nobody would notice the day on which the page becomes slow.
- Move the Basics track to its own file now, as 0007 planned. It saves 38 KB, and old links would need redirects.

## Enforced By
`node check.js` fails above 450 KB, and for a lesson that no exercise uses.

## Prediction
About 10 more lessons with labs fit, at about 4 KB for each one.

## Revisit When
The page passes 440 KB. Try this first: text behind the two scripts costs a reader nothing. With 100 KB of filler placed there, a lesson opened as fast as before. References, prompts and exercises are 57 KB, and no lesson needs them to open.
