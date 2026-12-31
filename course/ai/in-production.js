courseText('ai/in-production', () => {/*
@whyslow | Why is it slow? | clock | orange | In production
Two numbers tell you where the time goes. Read them before you change anything.
metrics: First word after / Gap between words / Waiting in line / Repaired by
learn: Split the first wait>2; Read the gaps>3; Read both numbers together>4; Name the cause from the charts>5; Repair one thing at a time>6
legend: req=question, data=times, res=words, bad=waiting
nodes:
user 0,0 laptop - customer | Sees only two things: how long nothing happens, and how fast the words come.
own 1,1 orange gear Own work~search, checks | Everything your code does before it calls the model.
line 2,0 yellow list Queue~no free place | Requests that wait until another one is finished.
read 3,1 blue doc Reading~the prompt | The model reads the whole prompt. Known parts are skipped.
write 4,0 green wave Writing~token by token | One token per round for each chat.
log 3,-1 cyl - times | The four times of every request.
edges: user>own own>line line>read read>write write>log log>line:2-
== "It is slow" | Problem | One complaint, five different causes
A travel insurer has an assistant for claims. Support writes: "It is slow today." An engineer orders a card that is twice as fast. Two weeks and a large bill later, it is just as slow.
The questions were waiting for a **free place**. A faster card writes faster, but nobody had looked at which part took the time.
* Key idea: "slow" is a feeling. Before you repair it, turn it into two numbers: the first wait and the gap.
assume: The insurer and all its numbers are made up.
add: user own line read write
flows: req:user>own>line bad:own>line@.8 req:line>read>write@1.6
set: 0=7 s! 1=20 ms 2=unknown! 3=a guess!
== First wait | Concept | Three waits hide in one number
**Time to first token (TTFT)** is what the customer feels as "nothing happens". It has three parts: **your own work** before the call, the **queue**, and the **reading** of the prompt.
Each part has a different owner. Own work is your code. The queue depends on how many people ask. Reading depends on the length of the prompt, minus the part the server has read before.
* Try it: make each part the largest one, and see which repair would help.
+ Times recorded for every request
add: log
flows: req:user>own>line>read data:write>log@2
lab: firstwait
== The gap | Concept | The average is fine, and people still complain
**Time per output token (TPOT)** is the average gap in one answer. **Inter-token latency (ITL)** looks at every single gap. The difference matters: 39 quick gaps and one break of two seconds give a good average and an angry customer.
Words can also arrive in **lumps**. Then the model is fine, and something between the server and the browser collects them first.
* Try it: compare the average with the worst gap.
flows: res:read>write res:read>write@.3 res:read>write@.6 data:write>log@1.6
set: 1=average and worst+
lab: gapview
see: loadtest-2=The four times, and how to calculate them
== The pair | Technique | Read both numbers at once
One number alone tells little. The **pair** points to the right half of the system.
Then look at who is slow. If half of all requests are slow, something general is wrong. If only the slowest 5% are, find what they share: long prompts, one customer, one server, the first question after a pause.
* Good to know: measure the first wait at the customer's side too. The server's clock starts only when the request arrives.
> first  gap     look at
> bad    good    own work, queue, prompt
> good   bad     too many, slow card
> good   breaks  others' long prompts
> bad    bad     memory is full
flows: req:user>own>line>read>write data:write>log>line@2
set: 2=measured+
== Five patients | Numbers | Same complaint, five illnesses
Now practise. Each patient comes with the numbers that a serving engine shows: places in use, people waiting, memory for chats, and how much of each prompt was already known.
Look for the number that is **out of line**, and ignore the ones that are normal.
* Try it: decide for each patient before you read the answer. The second one looks harmless at first.
assume: The five cases are invented, with the size of numbers you would see on one large card.
flows: data:write>log req:line>read>write@.8 bad:own>line@1.6
lab: patients
== One repair | Technique | Change one thing, with the same traffic
For each cause there is a first repair. Do **one**, send the same traffic again, and compare the same two numbers. With two changes at once you will not know which one helped, or if one made it worse.
Notice what is missing in this list: "buy a faster card" is the first repair for one cause only, a slow gap with few chats.
**Trade-off:** One change at a time is slow and teaches you something. Three at once may stop the pain sooner. In an outage do what helps, and find out afterwards which one it was.
* Good to know: write down the numbers before you start. "It feels better" returns as a complaint next month.
> own work     do it beside the call
> queue        more places, or a copy
> known part   fixed text first again
> long prompts read in smaller pieces
> memory       fewer, shorter chats
flows: req:user>own>line>read>write res:read>write@2
set: 0=0.6 s+ 2=under 0.1 s+ 3=one change+
see: settings-2=The setting behind each repair
== Recap | Recap | Two numbers, three waits, one repair
Split the first wait into own work, queue and reading. Look at the average gap and the worst one. Read them as a pair, name the cause, and change one thing.
* One line: you can only repair a wait when you know what it waits for.
flows: req:user>own>line>read>write data:write>log>line@2
?? The first word takes 5 seconds, the gap is a steady 20 ms, nobody waits in the queue, and memory is half empty. Yesterday all was well. What do you check? | *Whether the start of the prompt has changed | Whether the card is too old for this model | Whether too many chats run at the same time | No queue and free memory leave the reading. If the first lines changed, the server can no longer skip the part it knew.
?? Words arrive in bursts of ten, with a pause between bursts. The engine reports a gap of 20 ms. Where do you look? | At the size of the batch inside the engine | At the length of the prompts from other users | *At what sits between the server and the browser | The engine writes evenly. Something on the way collects the words before it passes them on.
@settings | Engine settings that matter | gear | blue | In production
A serving engine has more than a hundred settings. Five decide almost everything.
metrics: Chats at once / Memory for chats / Chats paused / Settings changed
learn: Know five knobs under three names>2; Balance places and memory>3; See what happens when memory is full>4; Choose the piece size>5; Tune in a fixed order>6
legend: req=chat, data=chat memory, res=words, bad=paused chat, ctl=setting
nodes:
ask 0,0 laptop - job seekers | Up to 200 people write at the same moment in the evening.
line 1,1 yellow list Queue~waiting | Chats without a place.
seats 2,0 orange server Places~at most N | The largest number of chats in one round.
mem 3,1 cyl - chat memory | Holds the KV cache, in the space that is left on the card after the weights. Each chat needs more with every token.
card 4,0 lilac chip Card~reads and writes | One round: a bit of reading, and one token for every chat.
conf 1,-1 green doc Settings~in your repository | The start command, with a reason for each setting that is not the default.
edges: ask>line line>seats seats>mem mem>card seats>card/B conf>seats mem>line:4-
== Copied | Problem | Copied from a blog, never understood
A job board helps people write applications. The team runs an open model and starts it with a line of eleven settings from a blog post. In the evening it slows down. They double one number, and it crashes.
Settings from someone else fit **their** card, **their** model and **their** traffic.
* Key idea: every setting you change needs a reason that you can say aloud. Without one, keep the default.
assume: The job board is made up.
add: ask line seats card mem
flows: req:ask>line>seats data:seats>mem bad:ask>line@1.2
set: 0=256! 1=unknown! 2=many! 3=11!
== Five knobs | Concept | Learn the idea once, look up the name
How much **memory** may the engine take? How many chats run **at once**? How **long** may one chat be? How large is the **piece** of a prompt that is read in one round? Is the **prefix cache** on?
Every engine has these five. Only the names differ. Defaults change between versions, so read the page for the version you run.
* Try it: choose a knob and an engine. The last line tells you which way hurts.
assume: Names as of December 2026. Check them for your version.
flows: ctl:conf>seats req:line>seats>card@.8
add: conf
lab: whichflag
== Places and memory | Numbers | More places do not make more memory
You set 256 places. But the KV cache of a chat takes **128 KB for every token**, and 58 GB are free for chats. With chats of 6,000 tokens the memory is full at about 79.
Past that point, more places only mean more chats that have to **stop in the middle**. Far below it, you turn people away while the card has room.
* Try it: find the number of places that serves the most people and pauses nobody.
assume: An 8B model in 16 bits on a card with 80 GB, as in the lesson on serving. 100 people ask at once.
flows: req:line>seats data:seats>mem data:seats>mem@.4 data:seats>mem@.8 res:mem>card@1.6
set: 0=70+ 1=nearly full+
lab: knobs
see: inference-3=Where the 58 GB come from
== Memory is full | Failure | Someone has to leave the table
Chats grow while they run. When the memory is full, the engine must act. One way: **pause a chat**, throw its memory away, and calculate it again later. The user sees the text freeze, and the card does the same work twice.
Another way: start a chat only if it can surely **finish**. Nobody is paused, but people wait outside while places are empty, because the engine must expect the longest answer you allow.
* Good to know: vLLM and SGLang can pause a running chat. TensorRT-LLM by default starts only what it can finish. In all of them a sensible maximum for the answer helps.
flows: data:seats>mem bad:mem>line@.8 req:line>seats@1.8
set: 2=12 a minute!
see: kvtiers-3=How long a quiet chat stays in memory
== Pieces | Trade-off | Quick first word, or even writing
In each round the engine writes one token for every chat and uses the rest of the round to **read** new prompts. The piece size says how much it may read.
**Large pieces:** new people get their first word sooner, and everyone else sees small breaks. **Small pieces:** the text flows evenly, and new people wait longer.
* Good to know: for a chat, begin with pieces of about 2,000 tokens. For a job at night, where nobody watches, take 8,000 or more.
flows: req:line>seats>card res:mem>card@.8 res:mem>card@1.4
see: engines-3=Feel the difference with one long prompt
== The order | Technique | Longest chat, places, pieces, stop
Begin with the defaults and your own traffic. **First** set the longest chat you really need. Most models allow far more, and one giant prompt can push out ten others. **Then** raise the places until memory is about 90% full in the busiest minute and nobody is paused. **Then** choose the piece size by the gap you want.
Leave the memory setting alone unless something else runs on the same card. On NVIDIA cards, vLLM now measures the free memory itself, and a lower value only takes space away from chats.
* Good to know: keep the start command in your repository, with one line of reason for each setting. After an update, test the defaults again.
> # 99% are shorter
> --max-model-len 8192
> # memory 88%, 0 pauses
> --max-num-seqs 70
> # worst gap under 40 ms
> --max-num-batched-tokens 2048
flows: ctl:conf>seats req:ask>line>seats>card@.6 res:mem>card@2
set: 2=0+ 3=3+
== Recap | Recap | Five knobs, one at a time
Memory, places, length, pieces, prefix cache. Places and memory belong together. A paused chat costs twice. Change one knob, with your own traffic, and write down why.
* One line: the best settings are the few that you can defend.
flows: ctl:conf>seats req:ask>line>seats>card@.6 res:mem>card@2
?? The engine reports 30 paused chats a minute, and memory for chats is at 99%. What do you try first? | Allow more chats at once, so that nobody waits | *Allow fewer chats at once, or shorter ones | Read prompts in larger pieces in each round | More chats than the memory can hold is the cause. Fewer or shorter chats end the pauses, and the total output often rises.
?? 40 people wait in the queue, all 32 places are taken, and memory for chats is at 45%. What does that tell you? | The card is too slow for this model | *The limit of 32 is lower than it has to be | The prompts are longer than you expected | There is room for more chats. The setting keeps people outside, not the card.
@watch | What to watch | chart | green | In production
Sixty charts, and nobody saw it coming. Choose six numbers, and one alarm that is worth waking up for.
metrics: Charts / You learn from / Alarms at night / Finds the cause
learn: Watch four layers>2; Find the same number on every platform>3; Keep trends and cases apart>4; Build an alarm that is worth waking up for>5; Fit it on one screen>6
legend: req=question, data=numbers, res=answer, ctl=alarm, bad=trouble
nodes:
shopper 0,0 phone - shopper | Wants to know what to cook with leeks and half a chicken.
app 1,1 orange gear Assistant~prompt v22 | Your code, the prompt and the tools.
model 0,2 lilac brain Model~cloud or own | The call to the model.
nums 2,2 cylb - numbers | Counters and times. Cheap, kept for a year, without names.
cases 2,0 cyl - single cases | Each question as a tree of steps, with the texts. Kept for a short time.
page 4,2 blue chart One screen~six numbers | What the team looks at each morning, and in trouble.
alarm 4,0 pink bell Alarm~rings rarely | Rings when users are hurt, and only then.
edges: shopper>app app>model app>nums app>cases/B nums>page/A nums>alarm/A cases>page
== All green | Problem | The card was 95% busy, so all was well
A supermarket has an assistant for recipes. The team has sixty charts. The largest shows how busy the GPU is: 95%, green. For nine days the assistant has been suggesting products that the shop no longer sells.
"95% busy" says only that **something** was running. It could have been the wrong thing, very slowly.
* Key idea: begin with what the shopper gets. A machine can be healthy while the product is broken.
assume: The supermarket is made up.
add: shopper app model
flows: req:shopper>app>model bad:app>model@1.4
set: 0=60! 1=a complaint! 2=11! 3=nobody!
== Four layers | Concept | From the person down to the card
**People:** did it help? Thumbs, repeated questions, "give me a human". **Answers:** share judged correct, refusals, failed tools. **Calls:** first wait, gap, tokens, cost, errors. **Machines:** queue, memory for chats, broken cards. If you rent the model, the last layer belongs to someone else.
In trouble, go **from the top down**. The top says how bad it is. The bottom says why.
* Good to know: many teams have ten charts for the lowest layer and none for the highest. Turn that round.
add: nums
flows: req:shopper>app>model data:app>nums@1.2
set: 1=the top layer+
see: tracing-4=How to score real answers
== Same number | Technique | Four platforms, four names
You will meet the first wait as `time_to_first_token_seconds`, `TimeToFirstToken` or "Time to Response". It is the same idea. Learn the number, then look up its name.
Some numbers are **not offered**. A rented model does not show its queue. Then watch what you can see: refused calls, and the first wait from your own side.
* Try it: choose a number and a platform. Note where the answer is "measure it yourself".
assume: Names from the public docs in December 2026. They change with versions.
flows: data:app>nums data:app>nums@.5 data:app>nums@1
lab: samename
== Numbers and cases | Trade-off | A trend is not a story
**Numbers** are cheap, so keep them for all requests and for a long time. Give them few labels: model, prompt version, region, feature. A label with a customer number creates a million little charts and a large bill.
**Cases** hold the texts of single questions. Keep all bad ones and a few good ones, and delete them after some weeks. A click on a bad point in the chart should open the cases behind it.
* Good to know: write the prompt version and the model into both. It is the link you need most often.
+ Single cases, opened from a chart
add: cases page
flows: data:app>nums>page data:app>cases>page@.7
set: 3=a click away+
see: tracing-5=Which cases to keep
== The alarm | Numbers | Do not wake me for three bad minutes
Promise something, for example "99% of first words within 2 seconds, over 30 days". The 1% is your **budget** for bad moments. An alarm should ring when it is burning away fast.
Use **two windows**. The last hour shows that it is serious. The last five minutes show that it is still going on. Slow burning becomes a task for the morning.
* Try it: test three kinds of alarm with three kinds of trouble.
+ An alarm with two windows
add: alarm
flows: data:app>nums>alarm ctl:nums>alarm@1.2
set: 2=1 in a month+
lab: twowindows
see: observe-5=What an error budget is
== One screen | Solution | Six numbers, each with a question
Put six numbers on one screen. Each one answers a question, has a line for "normal", and has a person who acts when it leaves that line.
If a chart has not led to an action for three months, remove it.
* Good to know: show the last release as a line in every chart. Many searches end there.
> helped?  asked again in 5 min
> right?   judged sample, by version
> quick?   first word, slowest 5%
> works?   failed calls and tools
> cost?    per solved question
> room?    queue, or refused calls
flows: data:app>nums>page data:app>cases>page@.7
set: 0=6+
== Recap | Recap | Top down, few numbers, one good alarm
People, answers, calls, machines. The same numbers exist on every platform under other names. Keep trends cheap and cases rich, and wake people only when the budget burns.
* One line: a chart is worth its place when somebody acts on it.
flows: req:shopper>app>model data:app>nums>page@.8 ctl:nums>alarm@1.6
?? Your GPU is 95% busy, and shoppers complain. What does the 95% tell you? | *Only that something is running on the card | That the card is too small for the traffic | That the model is answering most shoppers well | "Busy" does not say what it does, how fast, or if it helps. Look at the first wait, the queue and the answers.
?? You add the customer number as a label to every counter. What happens? | The charts load faster, since each one is small | Each customer can see their own numbers safely | *The number of series explodes, and so does the bill | Each value of a label creates its own series. Customer numbers belong in the single cases.
@oncall | A night on call | bell | pink | In production
The phone rings at 03:12. Practise it here, where nobody is waiting for their ferry.
metrics: Guests hit / Minutes to stop it / Cause known / Happens again
learn: Stop the harm before you search>2; Look in a good order>3; Keep people informed>4; Turn it into a test and a play>5; Practise on a quiet day>6
legend: req=question, data=numbers, res=answer, bad=harm, ctl=action
nodes:
guest 0,0 phone - guests | 4,000 people want to know if their ferry sails in this storm.
bot 1,1 orange chat Assistant~version 31 | Prompt, tools and code of the current release.
model 2,0 lilac brain Model~main | The model in use.
spare 0,2 green brain Second model~tested | Has its own prompt and passed the same tests.
board 4,2 blue chart One screen~six numbers | See the lesson on what to watch.
you 3,1 yellow users You~on call | Have the right to go back, switch and limit without asking anyone.
play 4,0 cyl - playbook | One page for each kind of trouble.
edges: guest>bot bot>model bot>spare bot>board/A board>you/A you>bot play>you
== 03:12 | Problem | 22% of guests get no useful answer
A ferry line has an assistant. Tonight there is a storm, and 4,000 people want to know if they can sail. The alarm says: "Useful answers down by 22%."
Most people now open the code and begin to think. That is the wrong first move. Every minute, about a hundred more people get a wrong answer.
* Key idea: your first job is to stop the harm. Finding the cause is the second job.
assume: The ferry line and its numbers are made up.
add: guest bot model you
flows: req:guest>bot>model bad:guest>bot@.8
set: 0=100 a minute! 1=unknown! 2=no!
== Five minutes | Technique | What changed, and what can I undo?
Ask two questions. **Who is hurt**, and how many? **What changed** in the last hours: a release, a prompt, a setting, a supplier?
If something changed, go back. You do not need to be sure. Going back is cheap, and being right can wait until morning. If nothing changed on your side, choose the smallest thing that stops the harm.
**Trade-off:** Going back stops the harm, and also takes away what was good in the release. Waiting keeps it, and more people are hurt. While going back is cheap, go back first.
* Good to know: these four must be ready before the night comes. A switch that nobody has tried is not a switch.
> go back    to the last version
> switch     to the second model
> limit      one caller or feature
> turn off   one tool, tell the guest
+ A tested second model
+ The right to act without asking
add: spare
flows: ctl:you>bot req:guest>bot>spare@1
set: 1=5
== Your shift | Failure | Four nights, five charts, four actions
Now it is your turn. Each chart you open costs **two minutes**. Each wrong action costs **ten**. You can act at any time.
Think about the order. Which chart rules out the most?
* Try it: solve each night with at most three charts.
+ One screen for the whole team
assume: 100 guests are hurt in each minute.
add: board
flows: data:bot>board>you ctl:you>bot@1.6
lab: nightshift
== Say it | Technique | Silence makes it worse
Write one line for each thing you see or do, **with the time**. In the morning nobody remembers the order, and the order is the evidence.
Tell the others early, even when you know little: what guests see, what you are doing, when you will write again. Then write again at that time, even if nothing is new.
* Good to know: with two people, one repairs and the other one writes. The one who writes is allowed to say "stop, tell me what you just did".
> 03:12 alarm: useful answers -22%
> 03:14 v31 went live at 02:45
> 03:16 back to v30
> 03:21 useful answers normal
> 03:22 told staff, next note 03:45
flows: ctl:you>bot data:bot>board>you@1
set: 1=9+ 2=roughly
== The next day | Solution | One test, one alarm, one page
Look for what made the mistake **possible**, not for who made it. "Lena wrote a bad prompt" repairs nothing. "A prompt could go live without the storm questions" does.
Each night should leave three things: a **test** that would have failed, an **alarm** that would have rung earlier, and a better **page** in the playbook.
* Good to know: troubles overlap. One large AI company described weeks in which three faults hit different users at different times. The reports contradicted each other, so nobody saw one clear problem.
+ A page for this kind of night
add: play
flows: data:play>you ctl:you>bot@1
set: 2=yes+ 3=a test says no+
see: quietdrop-5=Trouble that hides in the average
== The drill | Technique | Break it on a Tuesday at ten
Once a quarter, break something **on purpose**, in daylight, with everyone ready: block the main model, put a wrong price into a tool, fill the queue. Someone who did not write the playbook follows it.
Measure two things: how long until somebody noticed, and how long until the harm stopped.
* Good to know: a first drill usually finds the same two faults. The switch to the second model does not work, and nobody has the right to press it.
flows: bad:guest>bot data:bot>board>you@.8 ctl:you>bot@1.8
set: 0=0, a drill+ 1=practised+
== Recap | Recap | Stop, look, tell, learn, practise
Who is hurt and what changed? Undo first. Look from the top down. Write down times. Leave a test, an alarm and a page. Then break it on purpose and see if it works.
* One line: a calm night is made on the quiet days before it.
flows: bad:guest>bot data:bot>board>you@.8 ctl:you>bot@1.8 data:play>you@.4
?? Answers got worse at 02:50. A new prompt went live at 02:45. You are not sure that it is the cause. What do you do? | Read the new prompt line by line until you are sure | Switch to the second model, since it is unaffected | *Go back to the old prompt now, and search later | Going back is quick and harmless. If answers recover, you also know the cause. If not, you have lost three minutes.
?? Which sentence belongs in the report after the night? | The engineer on call should have been more careful | *A prompt could go live without the tests for storms | The model sometimes gives unexpected answers in storms | It names something you can change. The other two leave everything as it was.
@quietdrop | Quality drops quietly | search | lilac | In production
No error, no release, no alarm. It just got worse. Here is how to notice in days and not in months.
metrics: Noticed after / Users hit by then / Cause / Fixed questions a day
learn: Know the four things that move>2; Run two clocks>3; Calculate how soon you can see it>4; Look into the average>5; Prove whose fault it is>6
legend: req=essay, data=scores, res=correction, bad=worse answer, job=fixed questions
nodes:
pupil 0,0 laptop - pupils | 5,000 essays a day, in 12 languages.
bot 1,1 orange gear Corrector~prompt, tools | Your part. You know when it changes.
model 2,0 lilac brain Model~of a supplier | Has versions, settings and servers that you do not see.
fixed 0,2 cylb - 60 fixed essays | The same essays each day, with known mistakes in them.
judge 3,1 blue scale Judge~scores | Counts how many planted mistakes were found.
days 4,0 cyl - scores by day | With version, language, length and server for each score.
person 4,2 green users Teacher~checks 20 | Checks some of the judge's scores each week.
edges: pupil>bot bot>model fixed>bot model>judge/B judge>days person>judge
== Worse | Problem | Nobody can say since when
A language school corrects essays with AI. A teacher says: "It misses more mistakes than it used to." Since when? "A few weeks, I think." There was no release, there are no errors, and the average reply time is perfect.
Two months later they find the cause. By then, 300,000 essays have been corrected badly.
* Key idea: an AI product can get worse without any change on your side. If you do not measure it each day, you will hear about it from your users.
assume: The school and its numbers are made up.
add: pupil bot model
flows: req:pupil>bot>model bad:pupil>bot@1.4
set: 0=2 months! 1=300,000! 2=unknown!
== What moves | Concept | Four things change, only one is yours
**You** change a prompt, a tool or the documents. **The supplier** changes a version, a default or how hard the model thinks. **The servers** change: a route, a setting, a compressed copy. **The users** change: a new school with beginners sends other essays than before.
Each one shows up in a different place. A set of fixed questions never notices new users. A look at live answers cannot tell you which of the four it was.
* Try it: choose what changed, and see which measurement notices.
flows: req:pupil>bot>model bad:pupil>bot@1
lab: whatmoved
== Two clocks | Technique | The same questions, and the real ones
**Clock one:** send the same 60 essays through the live system each day. You know the mistakes in them. If this score falls, the **system** has changed.
**Clock two:** score a sample of today's real essays. If only this one falls, the **users** have changed.
* Good to know: send the fixed essays through the front door, like a pupil. A separate test system would miss exactly the faults you are looking for.
> fixed   real    meaning
> same    same    all is well
> falls   falls   the system changed
> same    falls   the users changed
+ 60 fixed essays a day
+ A judge, checked by a teacher
add: fixed judge days person
flows: job:fixed>bot>model>judge>days req:pupil>bot@1 data:person>judge@2
set: 3=60+
see: evals-4=How a judge can be wrong
== How soon | Numbers | Small drops need many questions
A fall from 90% to 60% is visible in one day. A fall from 90% to 87% is hidden in the noise for weeks, if you only send a few questions.
So decide first: how large a drop may stay unseen, and for how long? That gives you the number of questions, and the price.
**Trade-off:** More questions a day show a smaller drop sooner, and cost money each day. Decide how large a loss may stay hidden for a week, and buy exactly that.
* Try it: find a number of questions that shows a drop of five points within three days.
assume: The usual formula for comparing two shares, with 80% certainty. 5,000 essays a day.
flows: job:fixed>bot>model>judge>days job:fixed>bot@.5 job:fixed>bot@1
set: 0=3 days+ 1=750
lab: dropseen
== Slices | Failure | The average was fine all the time
At one large AI company a wrong route sent some requests to the wrong servers. At first it was **0.8%** of the requests for one model. In the worst hour it was **16%**. And those who were hit once were often hit again. The rest saw nothing.
An average hides this. Save the **labels** with each score: version, language, length, region, server. Then split the average until one part falls out.
* Try it: 1,000 essays, 87% corrected well. Find the group that is really ill.
flows: data:judge>days bad:pupil>bot@.8
lab: slicefind
== Whose fault? | Solution | Run last month's version today
You kept everything that belongs to a version: prompt, tools, settings, model name. Now run **last month's version** on the fixed essays today, and compare it with its own score from last month.
It scores as well as before: the change is **yours**. It also scores worse: the change is **below you**, and you have proof for the supplier.
* Good to know: use a fixed version of the model, not a name such as "latest". And note the date when that version will be switched off.
> version     June   today
> June setup  90%    90%    ours
> today       90%    84%
>
> June setup  90%    83%    not ours
flows: job:fixed>bot>model>judge>days data:judge>days@2
set: 2=proved+
see: swapmodel-2=Why a fixed model name matters
== Recap | Recap | Two clocks, enough questions, open the average
Four things move. Fixed questions watch the system, real ones watch the users. Calculate how soon you can see a drop. Split by label, and run the old version to find out whose fault it is.
* One line: measure on the days when nothing happened, because those are the days when it starts.
flows: job:fixed>bot>model>judge>days req:pupil>bot@1 data:person>judge@2
?? The fixed essays score as before. The real ones have fallen by six points. What is likely? | *Other pupils send other kinds of essays now | The supplier has changed the model | A wrong route sends some essays to a slow server | The system does the same work on the same essays as before. So what comes in must be different.
?? Last month's version, run today, scores seven points below its own old score. What have you learned? | *Something outside your version has changed | Your new prompt is worse than the old one | The judge should be replaced by a larger one first | You changed nothing in that version, and it still got worse. It can be the model, the servers or the judge, so check the judge on old answers too.
*/});
