courseText('ai/harness-engineering', () => {/*
@harness | What a harness is | gear | orange | Harness engineering
A clinic booking service. The agent keeps hand-editing the generated API client, and you keep correcting it.
level: intermediate
metrics: Correction lives in / Agent can ignore it / Explains why / Next session
learn: Separate the two harnesses>2; Tell and show>3; Check and block>4; Pick the weakest one that holds>5
legend: req=task, ctl=rule, tool=action, bad=refused, res=result
nodes:
you 0,0 laptop - developer | Asks for a new "reschedule appointment" call.
vendor 1,1 yellow chip Inner harness~vendor | System prompt, built-in tools and context handling. You mostly cannot change it.
rules 2,0 docs - AGENTS.md | Your instructions, read at the start of a session.
check 3,1 blue play Check~after the work | A script that looks at the result and rejects it.
block 2,2 pink lock Block~before action | A script or rule that refuses the call.
client 4,2 green code client/~generated | Written by a script from openapi.yaml. Hand edits are lost.
edges: you>vendor vendor>rules/A vendor<>check vendor>block block>client check>client
== The repeat | Problem | "Use the generator." Again.
The agent adds a field by editing `client/api.py`. You explain, it apologises and fixes it. Tomorrow a new session does it again.
Hashimoto's habit: after a mistake, change something **around** the agent so it cannot return.
* Key idea: if you typed the same correction twice, it belongs in the repository.
add: you vendor
flows: req:you>vendor
set: 0=the chat! 1=yes! 2=once 3=forgets!
== Two harnesses | Concept | Yours is the outer one
The harness is everything around the model. The **inner** one ships with your tool. The **outer** one is files in your repository.
`repo = AGENTS.md + skills + hooks + permissions + tests`
* Good to know: the outer harness is versioned with the code, reviewed like code, and shared by the team.
+ An outer harness in the repository
add: rules
flows: req:you>vendor data:vendor>rules@1.2
set: 0=the repo+
== Tell and show | Solution | Say what to do instead
**Tell** states the rule. **Show** gives the right path, which is usually why the agent went wrong: it did not know one.
> Tell:
> Never edit client/.
>
> Show:
> To change the API:
> 1. edit openapi.yaml
> 2. run: make gen
* Good to know: both are requests. A long session can forget them.
~ The rule now carries the way out
flows: ctl:vendor>rules
set: 2=yes+
== Check and block | Technique | Stop asking, start enforcing
**Check**: after the work, a script compares `client/` with what the generator produces. **Block**: the edit is refused before it happens.
A check lets the mistake happen but not get through. A block never lets it happen.
* Good to know: neither needs the model to remember anything.
+ A check on the result
+ A block on the action
add: check block client
chips: block=edit refused
flows: tool:vendor>block bad:block>client@1.1 tool:vendor>check@2.2
set: 1=no+ 3=still holds+
see: hooks-1=Checks that run by themselves
== Pick strength | Trade-off | The weakest one that really holds
A block is rigid: it also stops the one time you needed the edit. A sentence is flexible and can explain.
Match the strength to what the mistake costs.
* Try it: change what a mistake costs and see which level fits.
~ Strength follows the cost of the mistake
lab: ladder
== Recap | Recap | Tell, show, check, block
Each level is stronger and less flexible than the one before. Add one when a mistake shows you need it.
* One line: fix the repository, not only the diff.
flows: req:you>vendor data:vendor>rules@1 tool:vendor>block@1.8 tool:vendor>check@2.6 res:check>client@3.6
?? The agent has twice named a variable badly. Which level fits? | A check that blocks edits to that file | A sandbox that holds each edit for approval | *A line in the instructions with an example | Style costs little when wrong and needs judgement. A sentence is enough.
?? A rule in the instructions was ignored three times, and a mistake is costly. What next? | Move the rule to the top and write it in bold | *Let a check fail when the rule is broken | Switch to a model that follows rules better | Three misses show that a request is not enough. Move one level up, to something that cannot be ignored.
@context | Instructions and context | doc | blue | Harness engineering
Everything the model sees on a turn competes for the same space. Most of it is yours to decide.
level: intermediate
metrics: Instructions / Test output / Tools loaded / Long sessions
learn: Write only what the agent cannot find>2; Load detail when needed>3; Cut output at the source>4; Choose compaction, reset or helper>5
legend: req=request, data=text in context, ctl=summary, res=answer, tool=call
nodes:
ctx 2,0 yellow chip Context~one turn | All the text the model sees right now.
md 0,0 docs - AGENTS.md | Loaded in every session, so every line is paid every time.
skill 0,2 docs - skills | Only the name and one line load until the skill is used.
tools 1,1 green tool Tools~descriptions | Each tool brings a description, and every answer stays in the conversation.
out 3,1 blue play Test output~often largest | One failing run can outweigh all your instructions.
sub 4,0 lilac users Helper~own context | Reads 30 files and returns 10 lines.
note 4,2 docs - handoff note | What a fresh session reads first.
edges: md>ctx skill>ctx tools>ctx out>ctx ctx<>sub ctx>note
== One desk | Problem | It all lands in one place
Vendor prompt, tool descriptions, your file, the request, every file opened and every command output share one window.
* Key idea: context is not storage. It is a desk, and you choose what lies on it.
add: ctx md
flows: data:md>ctx
set: 0=grows!
== Short file | Solution | Only what the code cannot say
A 2026 study found context files did **not generally raise success** and added **over 20%** to cost. Repository overviews did not help. Specific, unusual rules were followed.
> # AGENTS.md
> Store times in UTC.
> Show them in the clinic zone.
> Cancel under 24 h: charge fee.
> Never log patient names.
> Test: pytest -qx
* Good to know: Claude Code's docs suggest under 200 lines. Ask of each line: could a script check this? If so, add the script.
+ Five lines nobody could guess
set: 0=5 lines+
== Disclosure | Technique | Point, do not paste
One team keeps its AGENTS.md at about **100 lines** and uses it as a table of contents into `docs/`.
A **skill** shows only its name and one line until it is used. Rules can also attach to a path, so billing rules load only for billing files.
* Good to know: a section that starts "when you work on" probably wants to move out.
+ Skills and path rules
add: skill
flows: data:skill>ctx data:md>ctx@0.5
== Noise | Numbers | Cut it at the source
`pytest -qx` is quiet and stops at the first failure. In one Anthropic example, a tool answer took **206** tokens in full and **72** trimmed.
Prefer a small script such as `make gen` over a connector with many tools, unless you need a login or outside data.
* Try it: switch the noise sources off and watch the room left.
+ Quiet tests
+ Few tools, short answers
add: tools out
flows: tool:tools>ctx data:out>ctx@0.6
set: 1=first failure only+ 2=only the needed+
lab: room
see: tooling-2=Tools that return less
== Long runs | Trade-off | Summarise, restart or delegate
**Compaction** keeps the session and loses details. A **reset** starts clean from a note you chose. A **helper** reads in its own context and returns a few lines.
* Good to know: delegate reading and searching. Two writers end up with two ideas of the same code.
+ Helper for search
+ Handoff note for resets
add: sub note
flows: tool:ctx>sub res:sub>ctx@1.2 ctl:ctx>note@2.4
set: 3=note or helper+
== Recap | Recap | Short, lazy, quiet
Short instructions, detail on demand, trimmed output, and a plan for when the window fills.
* One line: every line in context should earn its place on this turn.
flows: data:md>ctx data:skill>ctx@0.5 data:out>ctx@1.2 ctl:ctx>note@2.4
?? Which line most deserves a place in AGENTS.md? | The project is written in Python 3 and uses Flask | *Store times in UTC, show clinic time | The tests are in the folder called tests | The agent sees folders and language in seconds. It cannot see a decision.
?? A test run prints 40,000 tokens, and two of them matter. What is the best fix? | Summarise the chat after each test run | *Print failures only, before it reaches the model | Use a model with a longer context window | Cut noise at the source. After it has entered the context you pay for it on every turn.
@hooks | Hooks and finish gates | play | green | Harness engineering
Instructions come before the agent acts. Hooks look at what it actually did.
level: intermediate
metrics: Bad edit / Fix hint / "Done" with red tests / Going in circles
learn: Check after every edit>2; Make the message the instruction>3; Gate the finish>4; Count repeated edits>5
legend: req=task, tool=edit, data=output, bad=sent back, res=accepted
nodes:
agent 0,0 orange loop Agent~editing | Changes files and says when it is done.
file 2,0 blue code booking.py~edited | The file that just changed.
edit 1,1 green shield Edit hook~quick | Runs after every edit. Must take well under a second.
count 0,2 cyl - edit counts | One number per file.
stop 3,1 pink lock Stop hook~slow | Runs when the agent wants to finish.
done 4,0 blue flag Done~tests pass | The only honest exit, besides saying what failed.
edges: agent>file file>edit edit>agent/B edit<>count agent<>stop stop>done
== Unchecked | Problem | Nothing looks at the result
The agent writes `datetime.now()` in a booking. Tests run on your laptop's zone and pass. Patients elsewhere get the wrong hour.
A **hook** is a script the tool runs at a fixed moment. The model cannot skip it.
* Key idea: what is not looked at is only hoped for.
add: agent file
flows: tool:agent>file
set: 0=slips in! 1=none! 2=accepted! 3=unseen!
== Edit hook | Solution | A check after every edit
Register it under `hooks` in settings. Claude Code sends JSON on stdin. Exit code **2** sends your stderr back to the agent.
> import json, re, sys
> call = json.load(sys.stdin)
> path = call["tool_input"]["file_path"]
> if not path.endswith(".py"):
>     sys.exit(0)
> code = open(path).read()
> if "datetime.now()" in code:
>     print("Naive time. Use "
>           "clock.utc_now().",
>           file=sys.stderr)
>     sys.exit(2)
* Good to know: run a linter and type checker first. Add only the rules unique to your project.
+ Hook on every edit
add: edit
chips: edit=naive time
flows: tool:agent>file>edit bad:edit>agent@1.8
set: 0=caught at once+
== Message | Technique | Name the way out
`Forbidden call (rule 12)` leaves the agent guessing. `Naive time. Use clock.utc_now().` tells it what to do, at the moment the file is open.
* Try it: pick an edit and see what the hook answers.
~ Every message says what to do instead
flows: bad:edit>agent
set: 1=in the message+
lab: edithook
== Stop gate | Technique | "Not finished"
Run the slow checks when the agent tries to stop.
**Trade-off:** A check after every edit finds a mistake early and slows each edit. Give the edit hook about two seconds, and move everything slower to the end.
> import subprocess, sys
> run = subprocess.run(
>     ["pytest", "-qx"],
>     capture_output=True, text=True)
> if run.returncode:
>     print("Not finished:\n"
>           + run.stdout[-2000:],
>           file=sys.stderr)
>     sys.exit(2)
* Good to know: Claude Code ends the turn after 8 blocks in a row without a tool call. LangChain raised a benchmark score from 52.8% to 66.5% with a fixed model, using checks like this among other changes.
+ Tests must pass to finish
add: stop done
flows: req:agent>stop bad:stop>agent@1.1 req:agent>stop@2.4 res:stop>done@3.4
set: 2=refused+
see: control-3=Stopping a loop that is stuck
== Circles | Failure | Six edits to one file
Each edit looks reasonable, so the agent cannot see the pattern. Count edits per file in the edit hook. At the sixth, answer: `Stop. Write down what you know and try another way.`
* Good to know: six is a starting guess. Tune it on your own traces.
+ Edit counter
add: count
chips: count=booking.py: 6
flows: tool:agent>file>edit data:edit>count@1.6 bad:edit>agent@2.6
set: 3=interrupted+
== Recap | Recap | Quick checks often, slow checks at the end
An edit hook catches a mistake while it is one line. A stop hook refuses an unproven "done".
* One line: the error message is the instruction that arrives on time.
flows: tool:agent>file>edit bad:edit>agent@1.5 req:agent>stop@2.6 res:stop>done@3.6
?? Where does a two minute test suite belong? | After each edit, so mistakes show at once | *At the stop gate, before it may finish | In AGENTS.md, as a line the agent reads | It is too slow to run hundreds of times, and a reminder is only a request.
?? A stop gate blocks the agent, which then tries the same thing forever. What was missing? | A stricter gate that also runs the linter | A message that praises what already works | *A limit, and a message that says how to pass | A gate needs a way out. Say what to fix, and hand over to a person after a few rounds.
@walls | Walls and result checks | lock | pink | Harness engineering
Some mistakes are found too late by any check: a forced push, a dropped table, a secret already read.
level: intermediate
metrics: Forced push / Secrets file / Script writes client/ / Layers
learn: Deny, ask, allow>2; Know how walls are walked around>3; Check the result>4; Turn a diagram into a test>5
legend: req=call, ctl=rule, tool=action, bad=blocked, data=result
nodes:
agent 0,0 orange loop Agent~has a shell | Can edit files and run commands.
perm 1,1 pink lock Permissions~deny first | Refuses or asks before the call runs.
script 2,2 green code tmp.py~a detour | A harmless looking script that writes the protected file.
repo 3,1 blue code Repository~client/ | What actually changed.
diff 4,0 green shield Diff check~at finish | Regenerates the client and compares.
layer 4,2 blue list Layer test~imports | routes may call booking, booking may call db.
edges: agent>perm perm>repo agent>script script>repo repo>diff repo>layer
== No undo | Problem | Too late to check
`git push --force` removes a colleague's work. Reading `.env` puts the key into the conversation. These need a wall **before** the action.
* Key idea: check what you can repair. Block what you cannot.
add: agent repo
set: 0=possible! 1=readable! 2=possible! 3=drawing only!
== Deny | Solution | Deny, then ask, then allow
Rules are read in that order, so a narrow allow cannot reopen a broad deny.
**Trade-off:** Each wall also stops honest work, and people switch off a wall that stops them every day. Block the few things without an undo, and check the rest afterwards.
> {"permissions": {
>   "deny": [
>     "Read(./.env)",
>     "Edit(./client/**)",
>     "Edit(./tests/**)",
>     "Bash(git push --force *)"
>   ],
>   "ask": ["Bash(git push *)"]
> }}
* Good to know: tests are blocked while fixing code, or the quickest way to green is editing the test. Writing new tests is a separate job.
+ Permission rules
add: perm
chips: perm=denied
flows: req:agent>perm bad:perm>repo@1
set: 0=denied+ 1=denied+
== Detour | Failure | It writes a script instead
The edit is refused, so the agent writes `tmp.py` that opens the file, and runs it.
Command patterns are **not a security boundary**. A longer list always leaves another way.
* Try it: take each route against each defence.
+ (the gap) a script walks past the rule
add: script
flows: req:agent>perm bad:perm>repo@0.8 tool:agent>script>repo@2
set: 2=slips past!
lab: detour
== Result | Technique | Ask what changed, not how
At finish, regenerate and compare. It no longer matters who edited, or how.
> old=$(mktemp -d)
> cp -r client/. "$old"
> make gen
> diff -r "$old" client || {
>   echo "client/ differs from" \
>   "openapi.yaml" >&2
>   exit 2
> }
A **sandbox** limits writes at the operating system level. In Claude Code, reads stay mostly open until you deny them.
* Good to know: read your tool's sandbox page. Know what it does not cover.
+ Diff check at the stop gate
add: diff
flows: tool:agent>script>repo data:repo>diff@1.8
set: 2=caught at finish+
see: injection-3=The three powers of an agent
== Layers | Technique | The diagram becomes a test
> import ast
> from pathlib import Path
> BAD = {"routes": "db"}
> def test_layers():
>   for top, bad in BAD.items():
>     for f in Path(top).rglob("*.py"):
>       tree = ast.parse(f.read_text())
>       for n in ast.walk(tree):
>         if isinstance(n,
>             ast.ImportFrom):
>           assert n.module != bad, (
>             f"{f}: use booking")
One team enforces fixed layers with custom checks, because agents copy what they find.
* Good to know: this short version only reads "from db import" lines. Extend it, or use an import linter.
+ Layer rule as a test
add: layer
flows: data:repo>layer
set: 3=enforced+
== Recap | Recap | Guard the road and the result
Block the few things with no undo, check the outcome for everything else, and do not trust text matching as security.
* One line: a wall on one road is not a wall around the house.
flows: req:agent>perm>repo tool:agent>script>repo@1.4 data:repo>diff@2.8 data:repo>layer@2.8
?? Editing client/ is denied. The file still changed. What reliably catches it? | *Comparing the result with the generator output | A longer deny list that also names sed and python | A firmer sentence about client/ in AGENTS.md | The result check does not care which road was taken.
?? Which action needs a wall in front of it, and not a check after it? | An import that breaks the layer rules | *Deleting the production database | A function without a unit test | A check can only report what already happened. Some things cannot be taken back.
@longrun | Work across sessions | clock | lilac | Harness engineering
Twelve booking features will not fit in one session, and a new session remembers nothing.
level: intermediate
metrics: Knows what is left / Knows what was tried / Declares victory / Cost
learn: Keep a feature list the agent cannot rewrite>2; Keep a progress note>3; Start every session the same way>4; Add agents only when they pay>5
legend: req=task, data=file, ctl=feedback, res=commit
nodes:
s1 0,0 orange loop Session 1~builds | Picks a feature and works until the window fills.
list 1,1 docs - features.json | Every feature, each starting as failing.
note 2,2 docs - progress.md | Done, tried, next.
s2 3,1 orange loop Session 2~fresh | Starts with no memory of session 1.
git 4,0 blue code git log~commits | The record of what changed.
qa 5,1 pink shield Tester~uses the app | A separate agent that acts like a strict user.
plan 0,2 green list Planner~writes spec | Turns a short request into a spec.
edges: s1>list s1>note list>s2 note>s2 s2>git s2<>qa plan>s1/B
== Amnesia | Problem | Two ways to fail
The agent tries everything at once and runs out mid-feature. Or the next session sees working code and calls the job **done**.
* Key idea: what must survive a session has to be a file.
add: s1 s2
set: 0=no! 1=no! 2=likely!
== List | Solution | "Done" becomes a count
> [{"feature":
>    "move keeps same doctor",
>   "steps": ["book", "move",
>             "check doctor"],
>   "passes": false}]
The agent may only flip `passes`. Anthropic's example listed over **200** features.
* Good to know: enforce the "only flip" rule with a check, or it is only told.
+ Feature list, all failing
add: list
flows: data:s1>list data:list>s2@1.2
set: 0=counted+ 2=cannot+
== Note | Technique | What I did, tried and will do
> Done: reschedule, cancel fee.
> Tried: cron for reminders,
>   fails in sandbox.
> Next: reminders with a queue.
"Tried" saves the next session from repeating a dead end.
+ Progress note and git history
* Good to know: a commit per feature gives a point to return to.
add: note git
flows: data:s1>note data:note>s2@1.2 res:s2>git@2.4
set: 1=from the note+
see: remember-2=Shortening without losing facts
== Ritual | Technique | Every session starts the same
Read the note and recent commits. Run the app and a basic check. Take **one** failing feature. Finish it, test it as a user would, commit, update the note.
* Try it: remove the files and see what session 2 does.
~ One feature per session
flows: data:list>s2 data:note>s2@0.5 res:s2>git@1.8
lab: session
== More agents | Trade-off | Look at the bill
In Anthropic's game maker test, one agent took 20 minutes and **$9** with a broken core. Planner, builder and tester took 6 hours and **$200**, and it played.
One study found subagents in Codex tripled cost on one benchmark **without** more successes.
* Good to know: add a tester when the job is at the edge of what one agent can do.
+ Planner and tester, when needed
add: plan qa
flows: req:plan>s1 data:note>s2@1 ctl:s2>qa@2.2 ctl:qa>s2@3.2
set: 3=many times more
== Recap | Recap | List, note, ritual
A list says what is left, a note says what happened, and a fixed opening makes each session productive. No framework needed.
* One line: the files remember, so the session does not have to.
flows: data:s1>list data:s1>note@0.4 data:list>s2@1.4 data:note>s2@1.6 res:s2>git@2.8
?? A new session says the project is finished. 7 of 12 features are still failing. What was missing? | A context window large enough for the whole project | *A feature list it must read and count first | A second agent that writes the other features | A count replaces a feeling. The session has to be told to look at it.
?? Session 3 repeats an idea that failed in session 1. What do you add? | A longer history from the earlier chats | A rule that forbids new ideas after session 1 | *A progress note that lists dead ends | The code shows what worked. Only a note can show what was tried and dropped.
@measure | Is the harness helping? | gauge | yellow | Harness engineering
You added a rule and the next run went well. That proves very little.
level: intermediate
metrics: Evidence / Changes at once / Old parts / Start with
learn: See how big luck is>2; Change one thing>3; Remove what no longer helps>4; Start small>5
legend: req=task, data=score, ctl=switch, res=verdict
nodes:
tasks 0,0 docs - 25 old PRs | Real tasks whose correct outcome you already know.
with 1,1 green play With the part~several runs | The same tasks, with the new hook or rule.
without 1,3 lilac play Without it~several runs | The same tasks, unchanged otherwise.
score 2,2 blue chart Compare~with spread | Success, cost and time, with the run to run variation.
verdict 3,1 orange flag Keep or delete | A dated reason next to each part.
edges: tasks>with tasks>without/B with>score without>score score>verdict
== One run | Problem | It might have gone well anyway
The same task can fail on Monday and pass on Tuesday with nothing changed.
One 2026 study found that swapping harnesses changed about as many task outcomes as simply **running again**.
* Key idea: report a harness difference next to a rerun.
add: tasks with
flows: req:tasks>with
set: 0=one run!
== Luck | Numbers | How big is chance?
Vercel cut most of an agent's tools and reported 80% to 100% success. The test was **5** queries: 4 right became 5.
The agent was also faster and cheaper, which is the stronger part of the result.
* Try it: see how many tasks and attempts a small gain needs.
+ Repeated runs on real tasks
add: without score
flows: req:tasks>with req:tasks>without@0.3 data:with>score@1.4 data:without>score@1.7
set: 0=repeated runs+
lab: chance
see: evals-5=Two points better, or lucky?
== One change | Technique | Gains do not simply add up
Two parts may fix the same mistakes. Switch **one** part at a time, and record success, cost and time.
One study found that the choice of harness moved **cost** much more than success. Some parts only add cost.
* Good to know: old pull requests make good tasks, because you know how they ended.
+ One switch per experiment
add: verdict
flows: ctl:tasks>with data:with>score@1 res:score>verdict@2
set: 1=one+
== Remove | Trade-off | Every part is a guess that ages
A part assumes the model cannot do something alone. Anthropic dropped context resets, then sprints, as newer models stopped needing them.
Write beside each part **why** and **when**. On a new model, switch parts off one at a time.
* Good to know: be slower to remove walls. Their value shows only on the rare bad day.
~ Parts are dated and retested
chips: verdict=added 2026-03: naive times
flows: res:score>verdict
set: 2=retested+
== Start | Solution | One afternoon
First a stop gate on the tests. Second, block the two or three actions with no undo. Third, ten lines nobody could guess.
After that, let each repeated correction choose: tell, show, check or block.
* Good to know: a small harness you measured beats a large one you hope about.
+ Gate, walls, short instructions
set: 3=gate first+
== Recap | Recap | Measure, change one, delete
Use real tasks, several runs, one change at a time, and remove what no longer earns its place.
* One line: without a rerun, a difference is a story.
flows: req:tasks>with req:tasks>without@0.3 data:with>score@1.4 data:without>score@1.7 res:score>verdict@2.8
?? A new rule raises success by 4 points in one run of 25 tasks. What do you know? | The rule works, because success went up | The rule only adds cost, because 4 points is small | *Very little yet, because that is one task | One task is 4 points here. Running the same setup again can move the score by more than that.
?? You add a hook, a skill and a new model in one day, and success rises. What can you conclude? | The model did it, because models matter most | *Nothing about which change helped | All three helped, and should stay | Change one thing at a time. Otherwise you keep parts that only add cost.
*/});

// Labs
{
const HOOK_EDITS = {
  naive: ['slot = datetime.now()', 'Naive time. Use clock.utc_now().'],
  phi: ['print(patient.name)', 'This can log patient names. Use log.event(patient.id).'],
  swallow: ['except Exception: pass', 'Error swallowed. Handle it, or let it raise.'],
  clean: ['slot = clock.utc_now()', '']
};
const ROUTES = [['Edit tool on client/', true, true, false], ['Shell: sed -i client/api.py', false, true, true], ['Run a script that writes it', false, true, false]];
const LEVELS = { style: ['A badly named helper', 'Tell', 'Cheap to fix, and it needs judgement.'], path: ['A wrong way to add an API field', 'Show', 'Give the command, not only the ban.'], hour: ['A naive time in a booking', 'Check', 'Costs hours, and a script can see it.'], push: ['A forced push to main', 'Block', 'There is no undo.'] };

Object.assign(LABS, {
  ladder: { title: 'What does the mistake cost?', init: { m: 'style' }, ui: [seg('m', 'Mistake', Object.entries(LEVELS).map(([k, v]) => [k, v[0]]))],
    out: s => { const [, level, why] = LEVELS[s.m]; return figs([['Use', level, 'g']]) + say(why); } },
  room: { title: 'Room left in a 100K window', init: { map: true, noisy: true, tools: true }, ui: [toggle('map', 'Paste a repository overview'), toggle('noisy', 'Full test output'), toggle('tools', 'Load five tool connectors')],
    out: s => { const used = [['Base prompt and request', 12, 'n'], ['Overview', s.map ? 8 : 0, 'y'], ['Test output', s.noisy ? 40 : 2, 'o'], ['Tools', s.tools ? 25 : 2, 'l']], free = 100 - used.reduce((a, x) => a + x[1], 0); return used.map(([l, v, t]) => bar(l, v, v + 'K', t)).join('') + verdict(free > 60, `${free}K left for the actual work.`, `Only ${free}K left for the actual work.`) + say('Sizes are assumed for illustration.'); } },
  edithook: { title: 'What does the hook answer?', init: { e: 'naive' }, ui: [seg('e', 'The agent writes', Object.entries(HOOK_EDITS).map(([k, v]) => [k, v[0]]))],
    out: s => { const msg = HOOK_EDITS[s.e][1]; return figs([['Exit code', msg ? 2 : 0, msg ? 'bad' : 'g']]) + say(msg || 'Silent. The agent never notices the hook ran.', msg ? 'warn' : 'good'); } },
  detour: { title: 'Try to change client/api.py', init: { rule: true, box: false, diff: false }, ui: [toggle('rule', 'Deny rule on client/'), toggle('box', 'Sandbox mounts client/ read only'), toggle('diff', 'Diff check at finish')],
    out: s => { const res = ROUTES.map(([name, byEdit, , bySed]) => s.box ? [name, 'blocked', 'good'] : s.rule && (byEdit || bySed) ? [name, 'refused', 'good'] : s.diff ? [name, 'caught at finish', 'warn'] : [name, 'gets through', 'gone']); return rows(res) + verdict(res.every(r => r[2] !== 'gone'), 'No route ships a hand edit.', 'At least one route gets through.'); } },
  session: { title: 'Session 2 starts', init: { list: false, note: false }, ui: [toggle('list', 'features.json exists'), toggle('note', 'progress.md exists')],
    out: s => rows([['What is left', s.list ? '7 of 12 failing' : 'guesses from the code', s.list ? 'good' : 'warn'], ['Dead ends', s.note ? 'skips the cron idea' : 'tries cron again', s.note ? 'good' : 'warn']]) + verdict(s.list && s.note, 'Takes the next failing feature.', s.list ? 'Knows what is left, not what failed before.' : 'May declare the project finished.') },
  chance: { title: 'Is the gain bigger than chance?', init: { n: 25, k: 1, gain: 5 }, ui: [range('n', 'Tasks', 5, 100, 5), range('k', 'Attempts per task', 1, 10, 1), range('gain', 'Measured gain', 1, 30, 1, v => v + ' points')],
    out: s => { const m = 196 * Math.sqrt(2 * .6 * .4 / (s.n * s.k)); return figs([['Chance alone, 95%', '±' + num(m) + ' points', 'o'], ['Your gain', s.gain + ' points', s.gain > m ? 'g' : 'bad']]) + verdict(s.gain > m, 'Larger than the chance margin.', 'Could easily be luck.') + say('Rough guide: assumes 60% success and independent attempts.'); } }
});
}
