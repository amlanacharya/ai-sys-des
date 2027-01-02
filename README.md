# ai-sys-des

An interactive course on system design, with an AI track, a Basics track and practice exercises with prompts for AI agents. One static page with no build step: `index.html`, and the text in `course/`, one file for each topic. Open `index.html` to use it. To publish it, copy `index.html`, `course/` and `welcome/`.

## Check a change

```
node check.js                  content rules, needs Node and Git
node check.js --browser        also tests the rules and opens every step at two widths, needs Playwright
node check.js --save           records new addresses and writes course/catalog.js
node --test check.test.js      only the rule tests
```

Each run writes `verification_report.json` and `verification_summary.md` to `.artifacts/verification/`, which Git ignores.
The check compares `addresses.json` with `origin/main`. If it cannot find that, run `git fetch origin main`.
A new rule needs a case in `check.test.js` that breaks it and one that passes.

## What is where

| Part | Holds |
| :--- | :--- |
| `course/ai/<topic>.js` | Lessons of the AI track, as text, and below them their labs. One file for each group |
| `course/basics/<topic>.js` | The same for the Basics track |
| `course/references.js` | All references |
| `course/prompts.js` | Prompts for any task, shown on the Practice page |
| `course/exercises.js` | The exercises, each with its own prompts |
| `welcome/index.html` | The welcome page. `index.html` opens it when the address has no `#`; `#home` is the lesson list. Scrolling follows one question through a system. It draws one line for each lesson in the catalog |
| `welcome/lesson-*.webp`, `welcome/phone-*.webp` | Pictures of step 3 of the gateway lesson on a desktop and a phone, light and dark. Take them again when a lesson page looks different |
| `course/catalog.js` | One line for each lesson and exercise, for the lists and the search. Written by `--save`, never by hand |
| `index.html`, `<script id="content">` | Helpers for the labs, the parser, the Break Lab, reading paths, icons and colors. Never touches the page |
| `index.html`, `<script id="app">` | Drawing, addresses, progress, loading of topic files |

A topic file loads when a reader opens its first lesson. Its text stands in a comment, so it needs no escaping. After the text comes the line `// Labs` and one block `{ }` with the labs of the topic. This form is checked.

## Add a lesson

Add the text to the file of its group, for example `course/ai/agents.js`, add a reference that names it, then run `node check.js --save`. Run it again after each change of a name, a subtitle, a learning point or a word in bold. A new group needs a new file: its name is the group in lowercase with hyphens, and `check.js` tells you the path. Add the group to `GROUP_ORDER`.

```
@id | Name | icon | color | Group
Subtitle.
level: basic
metrics: A / B / C / D
learn: Point>2; Point>3
legend: req=request, data=data
nodes:
api 0,0 orange gear API~subtitle | Description.
store 1,1 cyl - store | Description.
edges: api<>store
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
== Recap | Recap | Headline of the last step
Paragraph.
* One line: the lesson in one sentence.
?? Question | Wrong | *Right | Wrong | Why.
?? Second question | *Right | Wrong | Wrong | Why.
```

**Lesson lines**

- `@id` uses lowercase letters only and becomes the address `#id-1`. Do not rename it, and do not remove steps.
- `level` is `basic`, `intermediate`, or `advanced`. Checked by `check.js`.
- `metrics` names the four figures above the diagram. `set` changes them.
- `learn` gives each point and the step that teaches it.
- `legend` names the moving dots. Kinds: `req res data ctl tool job alt bad`. Each has a default name; for `bad` it is "blocked".
- `nodes` are `name column,row color icon Title~subtitle | text shown on click`. Icons are listed below. Other shapes: `laptop phone docs cyl cylb`, with `-` as the icon and no subtitle. Keep column + row even, so that boxes do not touch. An arrow turns at most once. If it runs behind another box, move a box or choose the other corner. `check.js` counts these.
- `edges` are `a>b` or `a<>b`. Add `/A` or `/B` to choose the corner, and `:2-5`, `:2-` or `:-5` to show it only on those steps.

Icons: `chip key list split loop chat gate gear shield tool filter doc rank flag gauge cloud search lock users server globe clock heart mic wave image play bell card chart scale code book cart mail tag cross phone brain`.

**Step lines**

- Every step needs one `* Label: text` note.
- Tags: `Problem Concept Technique Solution Numbers Trade-off Failure Recap`.
- `add` and `drop` show and remove nodes from this step on. `pos: api=2,0` moves one for this step only. `chips` puts a label above nodes, separated by `;`.
- `flows` are `kind:a>b>c@delay`. Each hop needs an edge that is visible in the step.
- `set` is `figure=value`, counted from 0. It stays until a later step changes it. End with `+` for good or `!` for bad.
- `lab` attaches a lab from `LABS`. Each lab belongs to one step, never the last one, which shows the quiz.
- `flowsBy` names a lab whose `flows` move the dots, in place of the step's own `flows`. Required when the step's lab has `flows`.
- `see` links to a related lesson and step. One per step. Every lesson needs at least one.
- Every lesson names a trade-off and says why: a step with that tag, a `* Trade-off:` note, or a paragraph that starts with `**Trade-off:**`. Say what pulls, and when to take which side. `check.js` looks for one of the three.
- At least one exercise names the lesson in its `lessons:` line. If none fits, add a scenario.

**Quiz.** The questions follow the last step. At least two, three options each, `*` before the right one. Make the wrong ones as specific and as long as the right one.

**Names of the caches.** One name for each, in lessons and exercises. `check.js` rejects the most common other names.

| Name | What it keeps |
| :--- | :--- |
| KV cache | The keys and values of one running chat, on the GPU |
| Prefix cache | KV cache that stays after a request ends, for the next one that begins the same |
| Prompt cache | A prefix cache sold by a model service, with its own price and lifetime |
| Semantic cache | Finished answers, found by a similar question |
| Response cache | Any store of finished answers: exact or semantic |

Plain words such as "chat memory" are fine once the lesson has given the real name.

## Add a lab

A lab is an object in `LABS`, and its functions never touch the page. Put it in the file of its lesson, in the `Object.assign(LABS, { ... })` under `// Labs`. Tables and functions that only this topic uses go above it in the same block. What several topics use goes to the `content` script in `index.html`.

- `title`, and `init`, the first state.
- `ui`, a list of controls: `range(key, label, min, max, step, format)`, `seg(key, label, [[value, text]])`, `pick(key, label, map)`, `toggle(key, label)`, `text(key, label)`, `act([name, text])`.
- `out(state)` returns HTML. Use `bar`, `figs`, `rows`, `say` and `verdict`.
- Optional: `acts`, one function per button that returns the next state. `tick(state)` runs `every` so many milliseconds. `flows(state)` drives the dots of a step that names the lab in `flowsBy`.

```js
// Labs
{
Object.assign(LABS, {
  wait: { title: 'How long is the queue?', init: { jobs: 100, workers: 5 }, ui: [range('jobs', 'Jobs', 10, 500, 10), range('workers', 'Workers', 1, 20, 1)],
    out: s => { const t = s.jobs / s.workers; return bar('Wait', t / 5, num(t) + ' s', t > 60 ? 'bad' : 'g') + verdict(t <= 60, 'Under a minute.', 'Add workers.'); } }
});
}
```

Start it with `  name: { title:` as above, so that the check can find repeated names.

## Add an exercise

Add the text to `course/exercises.js`, then run `node check.js --save`. Its address is `#exercise-id`.

```
@id | Name | icon | color | Group
The situation, in one or two sentences.
time: 2 days
lessons: lessonid otherlesson
sheet: Decision page
also: Change one fact; Score my decision
you: What the reader decides before any AI tool is opened.
done: What the reader must have seen to call it finished.
own: An idea for the reader's own version.
-- Name of the prompt
The prompt, on as many lines as it needs, with [THE PARTS THE READER FILLS IN].
-- Name of the next prompt
Another prompt.
```

- At least three `you:`, three `done:` and two `own:` lines, and two prompts.
- `sheet` and `also` are optional and name prompts of the `prompts` block. `sheet` is the empty page for the answers, by default the Design sheet. `also` adds prompts after the exercise's own.
- `you` asks and does not answer. A prompt never contains the answer to a `you` line.
- `done` names something that can be seen: a count, an output, a restart that lost nothing. Ticks are stored by position, so do not remove or reorder these lines.
- A prompt that attacks or reviews tells the agent what not to do, and asks for exact inputs or evidence.

The first text in `course/prompts.js` is the empty design sheet, which every exercise shows. Each prompt there starts with `@Name | When to use it`.

## Add a reference

The list opens from a small link in the footer of the home page. Lessons contain no sources. A sentence may report a finding when the finding is the lesson, but its title and link go here. Each reference is one line under a `# Topic` in `course/references.js`, with the ids of the lessons it supports:

```
Title (year) | https://link | lesson otherlesson
```

## Change the order

`GROUP_ORDER` holds the order of the groups. Lessons follow the order in their file. `PATHS` holds the reading paths on the home page: a name, a sentence and lesson ids in order. Never refer to a lesson by number in the text.

## Progress

Progress is stored in the reader's browser. `aisys-done` holds the steps seen, `aisys-quiz` the answers and the finished lessons, `aisys-last` the last step opened, `aisys-path` the path chosen last, and `aisys-exercises` the ticks of each exercise. In a lesson of that path, the line above the title and the next lesson follow the path.

A profile is a name in this browser, given on the welcome page or above the lesson list: `aisys-people` holds the names and who is active. The first person uses the keys above, so older progress stays. Each other person has the same keys with their id behind a dot, such as `aisys-done.p1abc`. A new key of a person goes in `KEYS`, or "Reset" and "Remove" leave it behind.

"Copy my progress link" puts the name, steps, finished lessons, ticks and passed challenges behind `#me=`. It does not carry single quiz answers or Break Lab settings. Opening it adds to the person with that name and takes nothing away. See `docs/adr/0011-profiles-without-accounts.md`.

## Why it is built this way

See [the design](docs/designs/course-page/architecture.md), [the decisions](docs/adr) and [the terms](GLOSSARY.md).

### Add a scenario

A scenario is an exercise in the group "Choose and defend". It takes about an hour and needs no code.

- Somebody asks for two good things that do not go together. Give enough numbers to count both sides in one unit.
- One prompt plays the person who asks. It invents facts that would change a good answer, writes them as Base64 so that they stay fixed and the reader cannot read them, and shows them at the end. The prompt names only what the facts are about.
- Another prompt plays somebody who has to live with the answer: a colleague, a caller, a customer, a seller.
- Add the sentence that the reader will hear in real life to `PATTERNS` in the file of the lesson `tradeoffs`, with the id of the scenario. The lesson `tradeoffs` shows that list.

## Break Lab

Open `#break` from the home page or use **Open Break Lab** in a supported lesson. The first three systems are `#break-rag`, `#break-gateway` and `#break-agent`. Raise traffic, inspect the limiting tier, change configuration and check each challenge. Each has six challenges, including recovery while an incident remains active. Progress and configuration use the separate browser key `aisys-break-v1`; reset affects only that lab.

The content script holds `BREAK_SYSTEMS` (one fixture per system) and the shared pure functions `breakState`, `breakRun` and `breakCheck`. Add a fixture with a stable lowercase ID, a lesson ID, baseline workload, controls, capacity tiers and challenge predicates. The app renders the same controls, status, cost and checks for each fixture. No backend, network, live model or extra dependency. Add a literal worked-case test and a browser path for a new system.

**Model, not measurement:** every rate, quota, peak multiplier and workload is a named educational assumption. Peak requests/s = daily requests × peak factor ÷ 86,400; compare demand (peak rate × work per request × capacity-window seconds) to each tier's limit. All tiers that constrain the same path bound admission by the lowest capacity/demand ratio (capped at 1). For RAG, permission-scoped exact hits bypass retrieval and generation, so hit and miss completion are counted separately. Gateway tokens are assigned to the available primary first, then the enabled secondary; each route has a distinct cost. Agent retry pressure increases attempted tool work, not the number of logical runs. The 30-day spend estimate adds provisioned fixed cost and projected usage for completed work at the same peak admission ratio throughout the month. It excludes charges for partially failed requests, infrastructure not shown, network, staff and tax. No queue simulation, empirical latency, quality, vendor price quote or availability guarantee. Related conceptual sources remain in References.
