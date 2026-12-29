# ai-sys-des

An interactive course on system design, with an AI track and a Basics track. One static page, `index.html`, with no build step. Open the file to use it.

## Check a change

```
node check.js             content rules, needs only Node
node check.js --browser   also opens every step at two widths, needs Playwright
node check.js --save      records the addresses of new lessons
```

## What is in index.html

| Part | Holds |
| :--- | :--- |
| `<script id="more">` | Lessons of the AI track, as text |
| `<script id="basics">` | Lessons of the Basics track, as text |
| `<script id="references">` | All references |
| `<script id="content">` | The five oldest lessons, the labs, the parser, reading paths. Never touches the page |
| `<script id="app">` | Drawing, addresses, progress |

## Add a lesson

Add the text to `more` or `basics`, add a reference that names it, then run `node check.js --save`.

```
@id | Name | icon | color | Group
Subtitle.
metrics: A / B / C / D
learn: Point>2; Point>3
legend: req=request, data=data
nodes:
api 0,0 orange gear API~subtitle | Description.
store 1,1 cyl - store | Description.
edges: api>store
== Short name | Tag | Headline
Paragraph with **bold** and `code`.
> a line of code shown as a block
* Note label: note text.
+ something added to the design
~ something changed in the design
assume: Which numbers or examples are made up.
add: api store
chips: api=label above the box
flows: req:api>store res:store>api@1.5
set: 0=slow! 1=2 s+ 2=4 GB
lab: name
see: other-3=Link text
?? Question | Wrong | *Right | Wrong | Why.
?? Second question | *Right | Wrong | Wrong | Why.
```

**Lesson lines**

- `@id` uses lowercase letters only and becomes the address `#id-1`. Do not rename it, and do not remove steps.
- `metrics` names the four figures above the diagram. `set` changes them.
- `learn` gives each point and the step that teaches it.
- `legend` names the moving dots. Kinds: `req res data ctl tool job alt bad`.
- `nodes` are `name column,row color icon Title~subtitle | text shown on click`. Colors: `orange blue green yellow pink lilac`. Other shapes: `laptop phone docs cyl cylb`, with `-` as the icon. Keep column + row even, so that boxes do not touch.
- `edges` are `a>b` or `a<>b`. Add `/A` or `/B` to choose the corner, and `:2-5` to show it only on those steps.

**Step lines**

- Tags: `Problem Concept Technique Solution Numbers Trade-off Failure Recap`.
- `add` and `drop` show and remove nodes from this step on. `pos: api=2,0` moves one for this step only.
- `flows` are `kind:a>b>c@delay`. Each hop needs an edge that is visible in the step.
- `set` is `figure=value`. End with `+` for good or `!` for bad.
- `lab` attaches an exercise from `LABS`. Each lab belongs to one step.
- `see` links to a related lesson and step. Every lesson needs one.

**Quiz.** The questions follow the last step. At least two, three options each, `*` before the right one. Make the wrong ones as specific and as long as the right one.

## Add a lab

A lab is a pure function in `LABS`: `init` is its state, `ui` its controls, `out` turns the state into HTML. Start it with `  name: { title:` so that the check can find repeated names.

## Add a reference

Lessons contain no sources. Each reference is one line under a `# Topic` in the `references` block, with the ids of the lessons it supports:

```
Title (year) | https://link | lesson otherlesson
```

## Change the order

`GROUP_ORDER` puts a group first; the rest follow the order of the lessons. `PATHS` holds the reading paths on the home page: a name, a sentence and lesson ids in order. Never refer to a lesson by number in the text.

## Progress

Progress is stored in the reader's browser. `aisys-done` holds the steps seen, `aisys-quiz` the answers and the lessons finished before quizzes counted.

## Why it is built this way

See [the design](docs/designs/course-page/architecture.md), [the decisions](docs/adr) and [the terms](GLOSSARY.md).
