# 0002 A reference names its lessons, lessons name no references

- Date: 2026-12-29 · Status: accepted. The tab was replaced by a footer link, see 0005

## Context
Sources were written inside lessons in three formats, and 18 of 77 lessons had links. The owner wants none in lessons and one tab, last.

## Decision
One reference list, grouped by topic. Each entry has a title, a link and the ids of the lessons it supports. Lessons hold no source data. A sentence may still report a finding when the finding is what the lesson teaches.

## Rejected options
- Hidden source lines in each lesson, collected by the tab. The same link was already repeated with 57 lines for 38 links, and titles would drift.
- A plain list with no lesson ids. A reader could not tell what supports a lesson, and nothing could check coverage.

## Enforced By
`node check.js` fails on a source line in a lesson, a lesson no reference covers, and a reference to an unknown lesson.

## Prediction
Every lesson keeps at least one reference, with no source text inside lessons.

## Revisit When
Readers ask which source supports one exact sentence.
