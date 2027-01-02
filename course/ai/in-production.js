courseText('ai/in-production', () => {/*
@whyslow | Why is it slow? | clock | orange | In production
Two numbers tell you where the time goes. Read them before you change anything.
level: intermediate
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
level: intermediate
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
level: intermediate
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
level: intermediate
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
level: intermediate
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

// Labs
{
const PATIENTS = {
  a: ['Patient 1', [['First word, typical', '6.2 s', 'bad'], ['Gap', '21 ms'], ['Chats running', '32 of 32'], ['Waiting', '84', 'bad'], ['Memory for chats', '45%'], ['Prompt already known', '70%']], 'seats', 'All 32 places are taken, and more than half of the memory is empty. Allow more chats at once. If the memory fills up, add a copy.'],
  b: ['Patient 2', [['First word, typical', '3.8 s', 'bad'], ['Gap', '19 ms'], ['Chats running', '11 of 64'], ['Waiting', '0'], ['Memory for chats', '30%'], ['Prompt already known', '3% (last week 78%)', 'bad']], 'known', 'Nobody waits and there is room. But the server reads everything again. Somebody put the date or a name at the top of the prompt. Move it to the end.'],
  c: ['Patient 3', [['First word, typical', '0.5 s'], ['Gap, average', '24 ms'], ['Gap, worst 1%', '2.4 s', 'bad'], ['Waiting', '1'], ['Memory for chats', '61%'], ['Longest prompt', '90,000 tokens', 'bad']], 'long', 'The average looks healthy, but the text freezes. Each time, a giant prompt is being read. Cut long prompts into smaller pieces, or give them their own copy.'],
  d: ['Patient 4', [['First word, slowest 5%', '5.1 s', 'bad'], ['Gap', '48 ms', 'bad'], ['Chats running', '96 of 128'], ['Waiting', '22'], ['Memory for chats', '99%', 'bad'], ['Chats paused', '40 a minute', 'bad']], 'memory', 'The memory is full. Chats are thrown out and calculated again, which costs time for all. Fewer places here, shorter chats, or one more copy.'],
  e: ['Patient 5', [['First word, at the customer', '3.4 s', 'bad'], ['First word, at the engine', '0.3 s'], ['Gap', '20 ms'], ['Waiting', '0'], ['Memory for chats', '38%'], ['Prompt already known', '74%']], 'own', 'The engine answers after 0.3 seconds. The other 3.1 are yours: a slow search, a check that runs first, or a long way through the network.']
};
const ILL = { seats: 'Too few places', known: 'Known part is lost', long: 'Long prompts of others', memory: 'Memory is full', own: 'Own work before the call' };
const GAPS = {
  even: ['Even', () => 20, 'Even and quick. This is how it should look.'],
  freeze: ['One break', i => i === 24 ? 2000 : 20, 'The average rose to 70 ms, which still sounds good. The reader saw the text freeze for two seconds. Somebody else sent a very long prompt.'],
  lumps: ['Lumps', i => i % 8 ? 0 : 160, 'Same average as "Even", and it looks broken. The engine is fine. Something on the way, often a proxy, collects words before it passes them on.'],
  busy: ['All slow', () => 110, 'Every gap is long. Too many chats share the card, or the card is slow for this model.']
};
const FLAGS = {
  mem: ['Memory it may take', ['--gpu-memory-utilization', '--mem-fraction-static', 'free_gpu_memory_fraction'], 'Too high: it crashes when a large prompt arrives. Too low: less room for chats. Current vLLM measures this itself on NVIDIA cards.'],
  seats: ['Chats at once', ['--max-num-seqs', '--max-running-requests', 'max_batch_size'], 'Too high: the memory fills up, chats are paused. Too low: people wait while the card has room.'],
  len: ['Longest chat', ['--max-model-len', '--context-length', 'max_seq_len'], 'Too high: one giant chat can push out many small ones. Too low: long questions are refused.'],
  piece: ['Piece per round', ['--max-num-batched-tokens', '--chunked-prefill-size', 'max_num_tokens'], 'Large: first words come sooner, the text of others stutters. Small: the text flows, first words come later.'],
  reuse: ['Prefix cache', ['on by default: --enable-prefix-caching', 'on by default, off with --disable-radix-cache', 'enable_block_reuse'], 'It helps only when requests begin with the same text. Put what never changes first.']
};
const ENGINES = { v: ['vLLM', 0], s: ['SGLang', 1], t: ['TensorRT-LLM', 2] };
const seatRun = ({ n, len }) => { const room = Math.floor(58 * 1048576 / 128 / (len * 1000)), run = Math.min(100, n), paused = Math.max(0, run - room); return { room, run, paused, use: Math.min(100, share(run, room)), out: Math.max(0, 100 - run), good: run - paused * 1.5 }; };
const NAMES = {
  first: ['First wait', { v: 'vllm:time_to_first_token_seconds', s: 'sglang:time_to_first_token_seconds', b: 'TimeToFirstToken', a: 'Time to Response, for streamed answers' }, 'It is the clock of the server. Record it in your app as well.'],
  gap: ['Gap', { v: 'vllm:inter_token_latency_seconds', s: 'sglang:inter_token_latency_seconds', b: '', a: 'Time Between Tokens' }, 'If it is missing: (whole time - first wait) / (tokens - 1).'],
  line: ['Waiting', { v: 'vllm:num_requests_waiting', s: 'sglang:num_queue_reqs', b: '', a: '' }, 'A rented model hides its queue. Watch refused calls (429 or throttled) and a growing first wait.'],
  room: ['Memory for chats', { v: 'vllm:kv_cache_usage_perc', s: 'sglang:token_usage', b: '', a: '' }, 'Only on your own cards. With reserved capacity, watch how much of the reservation is used.'],
  known: ['Prefix cache hits', { v: 'vllm:prefix_cache_hits / _queries', s: 'sglang:cache_hit_rate', b: 'CacheReadInputTokenCount', a: 'Prompt Token Cache Match Rate' }, 'A sudden fall means that the beginning of your prompt has changed.']
};
const PLATFORMS = { v: ['vLLM'], s: ['SGLang'], b: ['Amazon Bedrock'], a: ['Azure, Foundry'] };
const TROUBLE = { spike: ['3 bad minutes', 100, 3 / 60], leak: ['3% bad, for 3 days', 3, 72], down: ['90% bad, for 2 hours', 90, 2] };
const alarmRun = ({ t, r }) => {
  const [, bad, h] = TROUBLE[t], used = bad / 100 * h / 7.2 * 100, day = 24 / bad, hour = 14.4 / bad, slow = 72 / bad;
  if (r === 'now') return { used, wake: 'after 1 minute', ring: true, why: t === 'spike' ? 'You wake up, and it is over. After five nights like this, you turn the alarm off.' : t === 'leak' ? 'You wake up for something that could have waited until morning.' : 'Quick, and right this time. But it also rings for every small thing.' };
  if (r === 'day') return h > day ? { used, wake: 'after ' + (day < 1 ? num(day * 60) + ' minutes' : num(day) + ' hours'), ring: true, why: t === 'down' ? 'It rings. But it goes on ringing for almost a day after the repair, because the bad hours stay in the average.' : 'It notices, but at any hour of the night, for something slow.' } : { used, wake: 'never', ring: false, why: 'Quiet, and that is right.' };
  return bad > 14.4 && h > hour ? { used, wake: 'after ' + num(hour * 60) + ' minutes', ring: true, why: 'Serious and still going on, so it rings. Five minutes after the repair it is quiet.' } : t === 'leak' ? { used, wake: 'no: a task after ' + num(slow) + ' hours', ring: false, why: 'Nobody is woken. A second, slow rule writes a task for the next working day.' } : { used, wake: 'never', ring: false, why: 'It used less than 1% of the budget. You sleep.' };
};
const NIGHTS = {
  a: ['Night 1', 'Useful answers -22%', 'back', { changes: 'Prompt version 31 went live at 02:45', answers: 'Wrong sailing times since 02:47, all routes', calls: 'Normal: 0.6 s, no errors', machines: 'Normal', callers: 'Normal: guests only' }, 'The drop began two minutes after the release. Going back ends it.'],
  b: ['Night 2', 'First word after 7 s', 'limit', { changes: 'Nothing since Monday', answers: 'Correct, but late', calls: 'Slow start, normal gap, no errors', machines: '210 requests waiting, for both models', callers: '81% of all tokens come from "night-report"' }, 'A report for the office takes all the places. Limit it, and the guests move up. The second model was no way out, because the report fills both queues.'],
  c: ['Night 3', '31% of answers fail', 'second', { changes: 'Nothing since Monday', answers: 'Missing for a third of guests, fine for the others', calls: 'Error 503 from the main model since 03:05', machines: 'Not yours: a rented model', callers: 'Normal: guests only' }, 'The supplier has a problem, and nothing of yours will repair it. Switch, and check every few minutes if the main model is back.'],
  d: ['Night 4', 'Cost six times normal', 'tooloff', { changes: 'Nothing since Monday', answers: 'Fine, some take two minutes', calls: '48 rounds per question, normally 7. The harbour tool answers "timeout"', machines: 'Normal', callers: 'Normal: guests only' }, 'The assistant asks a dead tool again and again. Turn the tool off and tell guests to call the harbour. In the morning, add a limit on rounds.']
};
const LOOKS = { changes: 'What changed', answers: 'Answers', calls: 'Calls', machines: 'Machines', callers: 'Who is calling' };
const DEEDS = { back: 'Go back one version', second: 'Switch to the second model', limit: 'Limit one caller', tooloff: 'Turn off one tool' };
const nightAct = (kind, k) => s => { const id = `${s.c}:${k}`; return s[kind].includes(id) || s.did.includes(`${s.c}:${NIGHTS[s.c][2]}`) ? s : { ...s, [kind]: [...s[kind], id] }; };
const SHIFTS = {
  you: ['Your prompt', ['falls', 'falls', 'Both fall at the hour of your release. The easiest case.']],
  sup: ['A default at the supplier', ['falls', 'falls', 'Both fall, and you released nothing. Run last month\'s version to prove it.']],
  srv: ['One bad server of eight', ['falls a little', 'falls a little', 'One essay in eight is hit. Only the label "server" makes it clear.']],
  use: ['A new school joins', ['same', 'falls', 'The system is as good as before, for the essays it was built for. Add essays of beginners to your fixed set.']]
};
const daysToSee = ({ d, n }) => { const p = .9, q = p - d / 100; return Math.ceil(7.84 * (p * (1 - p) + q * (1 - q)) / (n * (d / 100) ** 2)); };
const SLICES = {
  lang: ['Language', [['English', 420, 88], ['Spanish', 330, 86], ['Polish', 250, 87]], 'All about equal. The language is not the reason.'],
  len: ['Length', [['short', 380, 89], ['medium', 410, 86], ['long', 210, 86]], 'Long essays are a little harder. That is normal, and it was so before.'],
  srv: ['Server', [['A', 250, 93], ['B', 250, 92], ['C', 250, 70], ['D', 250, 93]], 'Here it is. Server C corrects 70% well, and the others 92 to 93%. Take C out, then find out how it differs.'],
  ver: ['Prompt version', [['v14', 520, 87], ['v15', 480, 87]], 'No difference. Your last release is innocent.']
};

Object.assign(LABS, {
  firstwait: { title: 'Build the first wait', init: { own: 300, q: 4, len: 6, hit: 70 }, ui: [range('own', 'Own work before the call', 0, 3000, 100, v => num(v) + ' ms'), range('q', 'People before you in the queue', 0, 60, 1), range('len', 'Length of the prompt', 1, 60, 1, v => v + 'K tokens'), range('hit', 'Known part of it', 0, 95, 5, v => v + '%')],
    out: s => { const own = s.own / 1000, line = s.q * .15, read = s.len * (1 - s.hit / 100) / 10, all = own + line + read, top = Math.max(own, line, read); return [['Own work', own], ['Queue', line], ['Reading', read]].map(([l, v]) => bar(l, share(v, all || 1), secs(v), all <= 1 ? 'g' : v === top ? 'bad' : 'o')).join('') + figs([['First word after', secs(all), all <= 1 ? 'g' : 'bad']]) + say(all <= 1 ? 'Under a second. The largest part is still the first to look at.' : top === line ? 'Most of it is the queue. A faster card helps little. More places or another copy does.' : top === read ? (s.hit < 40 ? 'Most of it is reading text that the server could know. Put the fixed part first.' : 'Most of it is reading. Send less: fewer documents, a shorter history.') : 'Most of it is your own code. No engine and no card can repair that.', all <= 1 ? 'good' : 'warn'); } },
  gapview: { title: '40 words, one after the other', init: { g: 'even' }, ui: [pick('g', 'What the reader sees', GAPS)],
    out: s => { const [, f, why] = GAPS[s.g], xs = Array.from({ length: 40 }, (_, i) => f(i)), all = xs.reduce((a, b) => a + b), mean = all / 40, worst = Math.max(...xs), H = v => Math.max(1.5, Math.min(100, v * .5)); return plot(xs.map((v, i) => `<rect class="bandf" x="${10 + i * 7.5}" y="${110 - H(v)}" width="6" height="${H(v)}"/>`).join('') + '<text x="160" y="128">each bar: the wait before one word</text>', 136) + figs([['Average gap (TPOT)', num(mean) + ' ms', mean > 90 ? 'bad' : 'g'], ['Worst gap (ITL)', secs(worst / 1000), worst > 100 ? 'bad' : 'g']]) + say(why, s.g === 'even' ? 'good' : 'warn'); } },
  patients: { title: 'What is wrong with this one?', init: { p: 'a', g: '' }, ui: [pick('p', 'Patient', PATIENTS), seg('g', 'Your diagnosis', Object.entries(ILL))],
    out: s => { const [, xs, right, why] = PATIENTS[s.p]; return rows(xs.map(([l, v, t]) => [l, v, s.g && t ? 'bad' : ''])) + (s.g ? verdict(s.g === right, 'Right. ' + why, `Not "${ILL[s.g].toLowerCase()}". The numbers that do not fit are marked now. Look again.`) : say('Which number is out of line? Decide, then choose.')); } },
  whichflag: { title: 'One idea, three names', init: { k: 'seats', e: 'v' }, ui: [pick('k', 'Knob', FLAGS), pick('e', 'Engine', ENGINES)],
    out: s => { const [what, names, why] = FLAGS[s.k]; return rows(Object.entries(ENGINES).map(([k, [n, i]]) => [n, k === s.e ? `<b>${esc(names[i])}</b>` : esc(names[i]), k === s.e ? 'good' : ''])) + say(`<b>${what}.</b> ${why}`); } },
  knobs: { title: '100 people, one card', init: { n: 256, len: 6 }, ui: [range('n', 'Places', 8, 256, 1), range('len', 'Length of each chat', 1, 16, 1, v => v + 'K tokens')],
    out: s => { const r = seatRun(s); return bar('Memory for chats', r.use, num(r.use) + '%', r.paused ? 'bad' : 'g') + figs([['Room for', num(r.room) + ' chats'], ['Waiting outside', num(r.out), r.out && !r.paused ? 'o' : ''], ['Stopped in the middle', num(r.paused), r.paused ? 'bad' : 'g']]) + verdict(!r.paused && (r.use > 85 || !r.out), r.out ? 'The memory is well used and nobody is stopped. To serve the others, you need a second copy.' : 'Everyone has a place and nobody is stopped.', r.paused ? `More places than memory. ${num(r.paused)} chats lose their place in the middle and are calculated again.` : `${num(r.out)} people wait, although there is room for ${num(r.room - r.run)} more.`); } },
  samename: { title: 'What is it called there?', init: { n: 'first', p: 'v' }, ui: [pick('n', 'Number', NAMES), pick('p', 'Platform', PLATFORMS)],
    out: s => { const [, m, tip] = NAMES[s.n], v = m[s.p]; return rows(Object.entries(PLATFORMS).map(([k, [n]]) => [n, esc(m[k] || 'not offered').replace(/[_:]/g, '$&<wbr>'), k === s.p ? (v ? 'good' : 'bad') : ''])) + say((v ? '' : 'Measure it yourself. ') + tip + (s.p === 'a' && (s.n === 'first' || s.n === 'gap') ? ' For normal deployments this one is not available, so your own clock is the only one.' : ''), v ? '' : 'warn'); } },
  twowindows: { title: 'Which alarm wakes you, and when?', init: { t: 'spike', r: 'now' }, ui: [pick('t', 'Trouble', TROUBLE), seg('r', 'Alarm', [['now', 'Any bad minute'], ['day', 'Average of 24 hours'], ['two', 'Last hour and last 5 minutes']])],
    out: s => { const r = alarmRun(s), good = s.r === 'two'; return bar('Budget of the month used', r.used, num(r.used, 1) + '%', r.used > 20 ? 'bad' : 'o') + figs([['Wakes you', r.wake, r.ring ? 'o' : 'g']]) + say(r.why, good || !r.ring ? 'good' : 'warn'); } },
  nightshift: { title: 'It is 03:12. What do you do?', init: { c: 'a', seen: [], did: [] }, ui: [pick('c', 'Night', NIGHTS), act(...Object.entries(LOOKS)), act(...Object.entries(DEEDS))],
    acts: { ...Object.fromEntries(Object.keys(LOOKS).map(k => [k, nightAct('seen', k)])), ...Object.fromEntries(Object.keys(DEEDS).map(k => [k, nightAct('did', k)])) },
    out: s => { const [, alarm, right, facts, why] = NIGHTS[s.c], mine = xs => xs.filter(x => x.startsWith(s.c + ':')).map(x => x.slice(2)), seen = mine(s.seen), did = mine(s.did), solved = did.includes(right), wrong = did.filter(d => d !== right), t = 2 * seen.length + 10 * wrong.length + (solved ? 1 : 0); return rows([['Alarm', alarm, 'bad'], ...seen.map(k => [LOOKS[k], facts[k]]), ...wrong.map(d => [DEEDS[d], 'no change, 10 minutes lost', 'bad'])]) + figs([['Minutes', num(t), solved ? (t <= 7 ? 'g' : 'o') : ''], ['Guests hurt', num(t * 100), solved ? '' : 'bad']]) + (solved ? say(`<b>${DEEDS[right]}.</b> ${why}`, 'good') : say(seen.length ? 'Enough to act, or one more chart?' : 'Open a chart with the first row of buttons, or act with the second.')); } },
  whatmoved: { title: 'Which clock notices?', init: { m: 'you' }, ui: [pick('m', 'What changed', SHIFTS)],
    out: s => { const [a, b, why] = SHIFTS[s.m][1], tone = x => x === 'same' ? '' : x === 'falls' ? 'bad' : 'warn'; return rows([['Fixed essays', a, tone(a)], ['Real essays', b, tone(b)], ['Error messages', 'none'], ['Reply time', 'normal']]) + say(why); } },
  dropseen: { title: 'How long until you can see it?', init: { d: 5, n: 20 }, ui: [range('d', 'Drop from 90%', 2, 30, 1, v => v + ' points'), range('n', 'Fixed questions a day', 10, 500, 10)],
    out: s => { const d = daysToSee(s), hit = d * 5000 * s.d / 100; return bar('Days until it is clear', share(d, 60), num(d), d <= 3 ? 'g' : 'bad') + figs([['Essays harmed by then', num(hit), hit > 2000 ? 'bad' : ''], ['Judged a month', num(s.n * 30)]]) + verdict(d <= 3, 'You will know within three days.', d > 30 ? 'More than a month. A teacher will tell you sooner.' : 'Too slow for a daily check. Send more questions, or accept that small drops stay unseen.'); } },
  slicefind: { title: 'Split the average', init: { b: 'lang' }, ui: [pick('b', 'Split by', SLICES)],
    out: s => { const [, xs, why] = SLICES[s.b]; return xs.map(([n, k, p]) => bar(`${n}, ${k}`, p, p + '%', p < 80 ? 'bad' : 'g')).join('') + figs([['All together', '87%']]) + say(why, s.b === 'srv' ? 'good' : ''); } }
});
}
