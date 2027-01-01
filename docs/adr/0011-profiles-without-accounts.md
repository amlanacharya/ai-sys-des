# 0011 Profiles are names in the browser, and a link moves progress

- Date: 2027-01-01 · Status: accepted

## Context
The owner wants each reader to follow their own progress, in a simple way and without a new layer such as a database. Progress was already in the browser, but without a name, and it could not reach a second device.

## Decision
- A profile is a name in one browser. Several people can share a browser, each with their own progress.
- A progress link carries the progress to another device. Everything is behind the `#`, which a browser does not send to a server.
- A link only adds. Reading an old link twice does no harm.
- Anyone can edit a link, so the page takes only lessons, steps and paths that exist, shows the name as plain text and asks before it adds anything.
- A tab keeps its person until it loads again. Otherwise a switch in one tab would mix two people in another.

## Rejected options
- Accounts at a hosted service. They sync by themselves and can be recovered, but they add a login, a database, a cost and the duty to protect email addresses.
- A password for a profile. Without a server it protects nothing, because the data lies open in the browser. It would only look safe.

## Cost
- No sync: the reader copies the link again.
- Clearing the browser data deletes the progress, unless there is a link.
- Anyone who has the link sees the name and the progress.
- Nobody can see how many readers there are.

## Enforced By
`node check.js --browser`, check "profile": old progress stays, two people stay apart across tabs, a link brings everything over, a cut or edited link does no harm, and a full link stays under 4,000 characters.

## Revisit When
Readers ask for progress that follows them by itself, or the owner needs to know who uses the course.
