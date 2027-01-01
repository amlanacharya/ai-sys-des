# 0012 Exercises cover incidents, designs from nothing and the design of code

- Date: 2027-01-01 · Status: accepted, replaces the limit for a text file in 0010

## Context
A comparison with the topics that design interviews ask about found gaps: incidents such as a stolen token or two leaders, designs from nothing such as a counter or a large upload, and the design of code, pages and reports. Most were missing or had one sentence in a lesson. The owner asked to add everything that is not fully covered to Practice, except data structures and algorithms.

## Decision
- 24 new exercises: the groups "What if it breaks?", "Design it from nothing" and "Design the code", and one on telling your own stories.
- Situations, numbers and prompts are our own. Only the subjects were compared, which are common knowledge.
- The limit for a text file goes from 60 to 75 KB gzipped. The exercises have 65 KB. On slow 4G (1.6 Mbit/s) 5 KB more are about 0.03 seconds, and only a reader who opens an exercise waits for them. The owner puts quality before page size, see 0009.

## Rejected options
- Shorter exercises. The numbers and the second prompt are what makes the reader decide.
- Two exercise files now. The page would need to know which file holds which exercise, for a gain that nobody notices yet.

## Cost
- Some subjects, such as tokens that can be locked or a failed migration, have no lesson of their own. The exercise names the nearest ones, and the reader has to find the technique. The outbox, leases with fencing, changes without a network and search by place have had a lesson since 2027-01-01.

## Enforced By
`node check.js`: at most 75 KB gzipped for a text file, and the parts of each exercise.

## Revisit When
The exercises pass 70 KB: then load each group by itself. Or readers get stuck because a lesson is missing.
