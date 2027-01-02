courseText('ai/from-idea-to-live', () => {/*
@prompting | Prompts that hold up | doc | orange | From idea to live
How to write instructions that still work on the strange request of next month.
level: basic
metrics: Test questions right / Promises it may not make / Version / Changes proved
learn: What a prompt must contain>2; What examples do better than rules>3; Where to put what>4; How to change a prompt safely>5; What does not belong in a prompt>6
legend: req=question, data=facts, res=reply, ctl=test result, bad=wrong promise
nodes:
buyer 0,0 laptop - customer | "Will you bring the sofa up to the fourth floor?"
prompt 1,1 orange doc Prompt~version 7 | Everything the model is told before it answers.
facts 0,2 cyl - shop facts | Delivery areas, prices and stock. Changes every day.
model 2,0 lilac brain Model~answers | Follows the text it gets, including the gaps.
reply 4,0 docs - reply | What the customer reads.
code 3,1 green gate Code~hard limits | Rules that must hold every time, such as the largest discount.
cases 2,2 pink flag 40 cases~right or wrong | Real questions with a known good answer.
edges: buyer>prompt facts>prompt prompt>model model>reply/A:-5 model>code:6- code>reply:6- cases<>prompt
== The promise | Problem | "Be helpful and friendly"
A furniture shop's assistant had this one line as its prompt. A customer asked for free delivery to the fourth floor. It was helpful and friendly, and said yes. The shop paid 180 for a crane.
The model did what it was told. Nobody had told it what it **may not promise**.
* Key idea: a model fills every gap in your prompt with something likely. Find the gaps before your customers do.
assume: The shop and its numbers are made up.
add: buyer prompt model reply
flows: req:buyer>prompt>model bad:model>reply@1.6
set: 0=19 of 40! 1=3 last week! 2=1 3=none!
== The parts | Technique | Write it for a new colleague
Imagine a clever person on their first day. They need the **job**, the **reader**, the **facts**, the **limits with a reason**, the **form of the answer**, and what to do **when they do not know**.
A reason helps more than a loud word. "Do not promise dates, because the carrier decides them" also covers cases you did not think of.
* Try it: switch the parts on one by one, and see which questions they repair.
> Job: answer delivery questions.
> Reader: a customer on a phone.
> Limit: never promise a floor or date,
>   because the carrier decides them.
> Not covered? Say so, offer a person.
+ Six parts in place of one line
add: facts
flows: req:buyer>prompt data:facts>prompt@.4 req:prompt>model@1.4 res:model>reply@2.2
set: 0=32 of 40 2=4
lab: sixparts
== Examples | Technique | Show it three times
"Write briefly and warmly" means something else to everyone. **Two to five examples** show it. Take one normal case, one difficult case, and one where the right answer is "I cannot do that".
The model copies more than you want: the length, the greeting, even a name. So make the examples differ in everything that should not be copied.
**Trade-off:** More examples hold the style better. Each one costs tokens on every call, and may be copied too closely. Add one only when a test case fails without it.
* Good to know: if all your examples end with an offer, every answer will end with an offer.
+ Three examples: easy, hard, refused
flows: req:buyer>prompt>model res:model>reply@1.6
set: 0=35 of 40+ 1=0+
== The order | Concept | What stays first, what changes last
Put the fixed part first: job, limits, examples. Then the long documents. Then the question of the moment. This order lets the **prompt cache** work, which saves money and time.
Mark each part with a clear label, so the model knows which text is an order and which is only material. This helps with understanding. It does **not** stop an attack.
* Good to know: with a very long document, repeat the actual question at the end. The middle gets the least attention.
> [job, limits, examples]   fixed
> <document> ... </document>
> <question> ... </question>
flows: req:prompt>model res:model>reply@.8
see: injection-2=Why labels do not stop hidden orders
== Prove it | Numbers | Every repair breaks something
You add a sentence and two bad answers are repaired. But the prompt is one text, and each change touches **all** answers. So run all 40 cases, before and after. Then count what was repaired **and what broke**.
Treat a prompt like code: a version, a reason for the change, a test result, and a way back.
* Try it: 5 repaired and 1 broken looks like a win. Is it?
+ 40 cases with known answers
add: cases
flows: ctl:cases>prompt req:prompt>model@.8 res:model>reply@1.6 ctl:prompt>cases@2.4
set: 2=7 3=each one+
lab: flips
see: evals-5=How large must a test be?
== Not here | Failure | A prompt is a request, not a lock
"Never give more than 10% discount" works 99 times. With 5,000 chats a day, the hundredth case comes every few minutes. A rule that must **always** hold belongs in code: the discount tool refuses more than 10%.
Watch for the prompt that grows with each complaint. After sixty rules, some contradict each other. Remove a rule, run the cases, and leave it out if nothing breaks.
* Good to know: exact sums, permissions, limits and dates go to code. Tone, judgment and wording stay in the prompt.
+ Hard limits in code
~ The prompt gets shorter
add: code
flows: req:prompt>model>code res:code>reply@1.7
set: 1=0, by code+ 2=8, shorter
see: parts-4=What code does better than a model
== Recap | Recap | Say it, show it, test it, lock it
Six parts, a few different examples, the fixed text first, a test for each change. What must never happen is stopped by code.
* One line: write the prompt for a clever stranger, and test it like code.
flows: req:buyer>prompt data:facts>prompt@.4 req:prompt>model>code@1.4 res:code>reply@3 ctl:cases>prompt@3.6
?? The assistant sometimes offers refunds above the limit of 50. What do you do? | Write the limit in capital letters at the top | Add two examples in which it refuses a refund | *Let the refund tool reject anything above 50 | Better words lower the rate. Only the tool makes it zero.
?? A new prompt repairs 6 of 40 cases and breaks 5. What do you know? | *Almost nothing, this could be chance | It is better, since the total has gone up | It is worse, since it broke things that worked | Six against five is what a coin would give. Look at the five, or collect more cases.
@modelapi | Calling a model for real | key | blue | From idea to live
The demo needs one line. This is everything around that line.
level: basic
metrics: Half answers shown / Double actions / First word after / Survives an outage
learn: What you send each time>2; Why you must read the stop reason>3; How streaming can fail>4; Which limit you hit first>5; How to repeat a call safely>6
legend: req=request, res=words, tool=action, ctl=limit, alt=second model, bad=broken
nodes:
app 0,0 laptop - booking app | An app that changes hotel bookings by chat.
state 0,2 cyl - chat history | Your copy of the conversation. The service does not keep it for you.
client 1,1 orange gear Your client~all the care | The code around the call: time limits, checks, repeats.
api 3,1 lilac cloud Model service~far away | Answers most of the time.
meter 1,-1 pink gauge Limits~per minute | Requests, tokens in and tokens out per minute.
tool 2,2 green tool Booking~real action | Changes a real booking.
spare 4,0 blue cloud Second model~tested | Another model or provider, with its own tested prompt.
edges: app<>client state<>client client<>api client<>tool meter>client/A client<>spare/B
== The demo | Problem | It worked on Friday
A hotel chain adds a chat to its booking app. The demo is perfect. In the first week, guests see half sentences, one booking is changed twice, and on Tuesday the chat hangs for four minutes.
The model did nothing wrong. The **code around the call** believed that every answer arrives, complete, once.
* Key idea: a model call is a slow request to a busy computer far away. Expect everything that can happen to one.
assume: The hotel chain is made up.
add: app client api tool
flows: req:app>client>api bad:api>client@1.8 tool:client>tool@2.6 tool:client>tool@3
set: 0=1 in 90! 1=4 a week! 2=5 s! 3=no!
== What you send | Concept | It remembers nothing
Each call carries **everything**: the instructions, the list of tools, the whole conversation and the largest length of the answer. The service answers and forgets. The memory is on your side.
So a long chat costs more with every message. And if your server loses the history, the conversation is gone.
* Good to know: some services offer to keep the history for you. Then ask where it is stored, and for how long.
> model:      fixed version
> system:     job and limits
> tools:      change_booking, find_room
> messages:   the whole chat so far
> max_tokens: 800
add: state
flows: data:state>client req:app>client@.3 req:client>api@1.3 res:api>client>app@2.6
== Why it stopped | Technique | An answer has an ending. Read it
Every answer comes with a **stop reason**. "Finished" is only one of them. It may have hit your length limit in the middle of a sentence, or it may be waiting for the result of a tool.
Code that ignores this shows half an answer, or reads half a JSON.
* Try it: choose a reason and see what your code has in its hands.
+ Each stop reason has its own path in the code
flows: req:client>api res:api>client@1 res:client>app@2
assume: The names of the reasons differ a little between providers.
set: 0=0+
lab: stopwhy
== Streaming | Trade-off | Early words, late errors
**Streaming** sends the words as they are written. The first one arrives in half a second, not after eight. People feel that something is happening.
But the connection says "OK" at the start and can still break in the middle. Show text as it comes. **Act only when it is complete**, so never run a tool on half of its arguments.
* Good to know: set two time limits. One until the first word, and one for the longest silence between words.
+ Text is shown early, actions wait for the end
flows: req:client>api res:api>client>app@.9 res:api>client>app@1.3 res:api>client>app@1.7 tool:client>tool@4
set: 2=0.6 s+
see: realtime-5=What to do when the line drops
== Limits | Numbers | Three meters are running
A service limits your **requests**, your **tokens in** and your **tokens out**, each per minute. You reach only one of them first, and it is often not the one you watch.
When it says "too many", it usually tells you how long to wait. Do that. And give each part of your app its own share, so that a nightly job cannot block the guests.
* Try it: make the prompt longer, and see which limit you hit.
+ A meter in front of the call
add: meter
flows: ctl:meter>client req:client>api@.7 res:api>client@1.9
assume: The limits are an example. With many services, text that comes from the prompt cache does not count.
lab: tokenmeter
see: ratelimit-3=How such limits are counted
== Repeat | Failure | Silence does not mean "it did not happen"
The booking tool is called and no answer comes. Did it run? If you repeat the call, the guest may be moved twice. So give each action **its own number**. The booking system does the same number only once.
Repeat a failed model call with a growing pause, at most two or three times. Then switch to a **second model**, tested beforehand with its own prompt.
* Good to know: an untested second model is not a safety net. It is a surprise on your worst day.
> change_booking(
>   booking: 8812, nights: 3,
>   action_id: "chat-51-step-4")
+ A number for each action
+ A tested second model
add: spare
flows: req:client>api bad:api>client@1 alt:client>spare@2 res:spare>client@3 tool:client>tool@4
set: 1=0+ 3=yes+
see: pay-3=The same key, the same payment
== Recap | Recap | Complete, once, in time
Send everything each time, read the stop reason, stream text but not actions, know your three limits, and give each action a number.
* One line: the call is one line, and the care around it is your product.
flows: data:state>client ctl:meter>client@.4 req:client>api@1.3 res:api>client>app@2.5 tool:client>tool@3.6
?? Your code reads JSON from the model and fails once in 200 calls, always with long answers. What do you check first? | Whether the temperature is set too high for JSON | *Whether these answers stopped at the length limit | Whether the service changed the model over night | Long answers and broken endings point to the limit. The stop reason tells you.
?? The booking tool times out. What makes it safe to call it again? | A longer time limit for the second call | A note in the prompt to act only once | *The same action number as in the first call | The booking system sees the number and knows that this change was already made.
@spend | Cheaper and faster | scale | yellow | From idea to live
Where the money goes in an AI product, and which cut hurts nobody.
level: basic
metrics: Cost per question / Waiting time / Prompt reused / Questions solved
learn: How a loop multiplies the bill>2; How prompt caching works>3; What can wait until night>4; Why the cheap model can cost more>5; What makes it feel fast>6
legend: req=question, data=prompt, res=answer, job=night job, alt=harder ones
nodes:
user 0,0 laptop - question | A lawyer asks about a contract.
loop 1,1 orange loop Agent~8 rounds | Reads, searches and thinks in rounds. Each round is a full call.
cache 2,2 cyl - prompt cache | Keeps the beginning of a prompt ready, for minutes or for hours.
large 3,1 lilac brain Large model~strong | Solves almost everything, at a price.
small 2,0 green chip Small model~quick | Solves the simple questions for a tenth of the price.
night 0,2 blue clock Night queue~half price | Work that nobody is waiting for.
answer 4,0 docs - answer | The answer with the clause.
edges: user>loop:-4 loop<>large cache>large large>answer night>loop user>small/A:5- small>answer small>large
== The bill | Problem | 19 cents and nine seconds
A tool answers questions about contracts. Everyone likes it. Then the bill arrives: 0.19 for each question, at 40,000 questions a day. That is 7,600 a day.
The first idea is always "take a cheaper model". It is rarely the best one. First find out **which tokens** you pay for.
* Key idea: you cannot cut a bill that you have not read. Split it into input, output and rounds.
assume: The tool is made up. All prices here are $3 for a million tokens in and $15 for a million out.
add: user loop large answer
flows: req:user>loop>large res:large>loop>large@1.8 res:large>answer@3.6
set: 0=$0.19! 1=9 s! 2=0%! 3=95%+
== The loop | Numbers | Round eight pays for rounds one to seven
An agent sends the **whole history** in each round. Round 1 sends the contract. Round 2 sends the contract, the first step and its result. By round 8 you have paid for the same contract eight times.
So the input grows much faster than the work. Half the rounds means far less than half the bill.
* Try it: raise the number of rounds. Then switch on the cache.
> input:   51,200 tokens   $0.154
> output:   2,400 tokens   $0.036
> total:                   $0.190
flows: req:user>loop>large res:large>loop@1.4 req:loop>large@2.1 res:large>loop@2.8 req:loop>large@3.5 res:large>answer@4.2
assume: Each round adds 600 tokens to the history and writes 300. A cache write costs 1.25 times the normal price, a read a tenth.
lab: loopbill
== The cache | Technique | The same beginning costs a tenth
A **prompt cache** keeps the beginning of a prompt, from minutes to hours, depending on the service. If the next call starts with exactly the same text, that part costs about a tenth. It is also faster, because it is not read again.
One changed character breaks everything **after it**. So the fixed text comes first. The date and the user's name go to the end.
* Try it: change one part of the prompt and see how much must be read again.
+ Fixed parts first, changing parts last
add: cache
flows: req:user>loop>large data:cache>large@.8 res:large>loop@2 req:loop>large@2.6 data:cache>large@2.6 res:large>answer@3.8
assume: Typical prices of one large provider: writing 1.25 times, reading 0.1 times the normal input price.
set: 0=$0.08+ 1=6 s 2=80%+
lab: samestart
see: inference-6=The same idea inside your own server
== Tonight | Technique | Half price for what can wait
Every new contract gets a summary. Nobody waits for it at that moment. A **batch** service takes thousands of such calls, answers within a day, and often costs **half**.
Look for work that nobody is waiting for: summaries, labels, tests of a new prompt, a check of old documents.
* Good to know: give each item a name. The results come back in any order, and some may have failed.
+ Work without a waiting person moves to the night
add: night
flows: job:night>loop>large res:large>loop@2
set: 0=$0.06+
== The right size | Trade-off | Cost for each solved question
A small model costs a tenth. If it fails, somebody pays: you ask the large model again, or a lawyer spends ten minutes. So count the **cost for each solved question**, not for each call.
Often the best plan is a mix. The small model takes the simple questions, and the rest goes to the large one.
* Try it: choose what a failure costs, and see which plan wins.
+ A small model for simple questions
add: small
drop: loop night
flows: req:user>small res:small>answer@1 alt:small>large@1.6 data:cache>large@2.2 res:large>answer@2.8
assume: $0.08 for a call to the large model, $0.008 for the small one. The small model notices 80% of its own failures.
set: 0=$0.04+ 3=93%
lab: persolved
see: gateway-7=Send simple questions to a small model
== Speed | Technique | What makes it feel slow
Four things cost time: the **queue**, reading a long prompt, writing a long answer, and rounds that wait for each other. Ask for shorter answers, run searches side by side, and remove rounds.
Then show the first useful thing early. "I found three clauses" after one second feels better than silence for six.
* Good to know: every token of output costs time in full. Halving the answer is often the cheapest way to be faster.
~ Shorter answers, fewer rounds, searches side by side
flows: req:user>small res:small>answer@1 res:small>answer@1.3
set: 1=3 s+
see: voice-2=A time budget for each part
== Recap | Recap | Read the bill, then cut
Fewer rounds, a fixed beginning, the night queue, the right size of model. Do them in this order, and measure the solved questions each time.
* One line: count what a solved question costs, not what a call costs.
flows: req:user>small res:small>answer@1 alt:small>large@1.6 data:cache>large@2.2 res:large>answer@2.8
?? You put today's date and time in the first line of the prompt. What happens to your bill? | It falls, since the model has less to look up | *It rises, since nothing after that line is reused | It stays the same, since one line is very short | The cache needs the same beginning. A new time in line one makes all the text after it new.
?? The small model solves 70% and the large one 95%. A failure costs ten minutes of a lawyer. Which one is cheaper? | *Probably the large one, since failures cost the most | The small one, since each call costs a tenth | Both are equal, since the lawyer is paid anyway | Ten minutes of a lawyer cost far more than any call. The number of failures decides.
@swapmodel | Changing the model safely | loop | lilac | From idea to live
Your model will be switched off one day. Be ready before the email arrives.
level: intermediate
metrics: Refund cases right / All cases right / Users on the new model / Way back
learn: Why a model name can change under you>2; How an average hides a loss>3; What to change in the prompt>4; How to let real traffic decide>5; What must be able to go back>6
legend: req=request, res=answer, alt=copy, ctl=share, data=test cases, bad=worse
nodes:
users 0,0 laptop - users | Customers of an online shop.
switch 1,1 orange split Switch~who gets which | Sends each user to one of the two models.
old 3,1 blue brain Old model~ends in June | Runs today. The prompt was built around its habits.
new 3,3 green brain New model~better? | Scores higher in public tests.
tests 5,3 cyl - 400 cases | Real cases by type, with the right result.
report 4,0 pink rank Report~by type | Shows each type of request on its own.
answer 1,3 docs - answer | What the user gets.
edges: users>switch switch>old switch>new tests>old tests>new old>report new>report/B new>answer old>answer/A
== The email | Problem | "This model will be retired in 60 days"
A shop's assistant runs on one model, and it works well. Then the provider announces the end of that model. The new one is better in every public test. So the team changes the name in the settings and goes home.
On Monday, refunds are wrong. The new model follows instructions **more exactly**, and the old prompt had a sentence that everyone had forgotten.
* Key idea: a new model is not an update. It is a new colleague who reads your old notes.
assume: The shop and its scores are made up.
add: users switch old answer
flows: req:users>switch>old res:old>answer@1.8
set: 0=94%+ 1=86% 2=0% 3=-
== Know what you run | Technique | A name that moves is a risk
Some model names always point to the **newest version**. Then the behaviour changes on a day you did not choose. Use the exact version in production, and change it yourself.
Keep a list of every place that calls a model: which version, which prompt, who owns it, which test. Without it, you will find the last place by an error.
* Good to know: write the version into every log line. Then you can see on which day something changed.
> assistant   model 4.1   prompt 31   Ana
> refunds     model 4.1   prompt 12   Ana
> tagging     model 3.0   prompt  4   ???
flows: req:users>switch>old res:old>answer@1.8
set: 3=version fixed+
== By type | Numbers | 86 to 89, and refunds fall to 81
Run **the same cases** on both models. The average rises from 86% to 89%. A happy team would stop here.
Now split the cases by type. Questions got much better. **Refunds fell from 94% to 81%**, and refunds are where mistakes cost money.
* Try it: look at the average first. Then open the types.
+ The same 400 cases for both models
add: new tests report
flows: data:tests>old data:tests>new res:old>report@1.2 res:new>report@1.2
set: 0=81%! 1=89%+
lab: bytype
see: ragtest-6=Stop a change that makes one part worse
== The old notes | Technique | Remove the tricks for the old model
The old prompt says "ALWAYS check the date!!!", because the old model forgot it. The new one takes that seriously and rejects refunds because of a missing time. Remove such tricks **one at a time**, and run the cases again.
Keep two prompts, one for each model. Do not look for one text that suits both.
* Good to know: compare more than answers. Check the length, the time, the price, how often it refuses, and which tools it calls.
~ A cleaner prompt for the new model
flows: data:tests>new res:new>report@1
set: 0=95%+ 1=91%+
see: prompting-5=Count what broke, not only what was repaired
== Real traffic | Solution | First a shadow, then a slice
In a **shadow** run, the new model gets a copy of real requests. Nobody sees its answers, and it may not touch anything. This finds crashes and strange answers.
Then give it 1% of the users, then 10%, then 50%. This is a **canary**. A small slice is safe, but it takes long to notice a small loss.
**Trade-off:** A small slice hurts few people and needs weeks to show a small loss. A large one is quick and hurts many. Start small to find crashes, then go large enough to see a loss that you care about.
* Try it: how long must you wait before a slice tells you something?
+ Shadow run, then a growing share
flows: req:users>switch>old res:old>answer@1.8 alt:switch>new@1 ctl:users>switch@3 res:new>answer@2.6
assume: 2% of answers get a complaint today. The lab asks for an 80% chance to notice the change.
set: 2=1, 10, 50%
lab: slicewait
== The way back | Failure | A switch that only turns one way
On day 9, something is wrong. Can you go back in one minute? Only if the old model still runs, the old prompt still exists, and stored data still fits.
Chats that started on the new model hold its messages. Decide **before** you start: do they stay on the new one, or can the old one continue them?
* Good to know: keep the old one ready until the numbers are quiet for two weeks. Then remove it, or you will maintain both forever.
+ A tested way back
flows: ctl:users>switch req:switch>old@1 res:old>answer@1.8 bad:new>report@.6
set: 3=1 minute+
see: migrate-5=Prove that old and new agree
== Recap | Recap | List, compare by type, shadow, slice, way back
Fix the version. Test the same cases on both, by type. Clean the prompt. Let real traffic decide in small steps, with a way back.
* One line: the average is where a bad change hides.
flows: data:tests>old data:tests>new res:old>report@1.2 res:new>report@1.2 req:users>switch>new@2.4 res:new>answer@4
?? The new model scores 3 points higher on average. When can you still not switch? | *When an important type of request got worse | When it writes longer answers than the old one | When the public tests show a smaller gain | An average can rise while refunds fall. Look at each type, and at what a mistake there costs.
?? You give the new model 1% of the users for one day and see no problem. What have you shown? | The new model is at least as good as the old one | The new model can take all of the traffic safely | *It does not fail badly. Small losses are still hidden | One day at 1% is too little data for a small change. It only rules out a disaster.
@pilot | From idea to daily use | users | green | From idea to live
The demo got applause. This is how it becomes something people open every morning.
level: basic
metrics: Use it each week / Time saved per case / Agreed goal / Decision on
learn: How to choose the task>2; Which number to agree on first>3; How to run a small pilot>4; How to count time honestly>5; Why good tools are left alone>6
legend: req=case, res=draft, data=what you saw, ctl=decision, bad=ignored
nodes:
staff 0,0 laptop - claims staff | 200 people who handle insurance claims.
watch 1,-1 yellow users Watch~5 people | You sit next to them for a day.
idea 2,0 orange list One task~summary | The part of the work that the tool will do.
goal 3,-1 pink flag Goal~20 to 12 min | One number, written down before the start.
tool 4,2 lilac chat Tool~in their screen | Works inside the program they already use.
pilot 2,2 green heart Pilot~12 people | A small group, with real cases, for four weeks.
decide 4,0 blue scale Decision~go or stop | A date and a rule, agreed at the start.
edges: staff>watch watch>idea idea>goal idea>tool tool>pilot/B staff<>pilot goal>decide pilot>decide:4-
== The applause | Problem | 11 of 200
An insurer shows an assistant for claims. The room is excited. Three months later, 11 of 200 people use it. The answers are good. Nobody asked how a claim is **really** handled.
Staff must copy the claim into another window, wait, and copy the answer back. That takes longer than doing it alone.
* Key idea: people do not use good answers. They use what makes the next hour easier.
assume: The insurer and all numbers are made up.
add: staff tool idea
flows: req:idea>tool
set: 0=11 of 200! 1=unknown! 2=none! 3=none!
== The task | Technique | Watch, do not ask
Ask people what they need and they say "a chatbot". Sit beside **five of them** for a day and you see something else. They spend eight minutes per claim reading old letters to find one date.
Look for work that is frequent, tiring, easy to check, and not terrible when wrong. Ask: "Show me the last one you did."
* Try it: four ideas from the same office. Which one would you start with?
+ A day next to the people who do it
add: watch
flows: data:staff>watch>idea req:idea>tool@2
assume: The volumes and minutes are an example.
lab: firsttask
see: problem-2=Start from the result, not the tool
== The number | Concept | Agree before you build
Write one page with the person who pays. **Today:** 20 minutes per claim. **Goal:** 12 minutes, with no more mistakes than now. **Stop if:** it is above 17 after four weeks. **Date:** 30 May.
Measure today's number **first**. After the start, nobody can tell how it was before.
* Good to know: a pilot without a rule for stopping never ends. It just gets quiet.
> today   20 min, 3% mistakes
> goal    12 min, 3% or fewer
> stop    above 17 min on 30 May
+ One page, signed by both sides
add: goal decide
flows: data:watch>idea ctl:idea>goal>decide@1
set: 2=20 to 12 min+ 3=30 May+
== The pilot | Technique | Twelve people, real cases, four weeks
Take a small group with **real work**. Include one person who doubts it, because their complaints are the useful ones. Be there in the first week and repair things on the same day.
Move in steps. First the tool only **suggests** and the person decides. When they change almost nothing, it may do the simple cases alone.
**Trade-off:** A small group is quick to help and easy to please. A large one shows the truth and is slow to repair. Begin small, and believe the result only when the first excitement is over.
* Good to know: count the changes that people make to the drafts. It is the most honest score you will get, and it costs nothing.
+ A pilot group in daily contact
add: pilot
flows: req:staff>pilot res:tool>pilot@.6 data:pilot>staff@1.6 ctl:pilot>decide@2.4
set: 0=10 of 12+
== Honest time | Numbers | Checking takes time too
"It writes the summary in five seconds" is not the time saved. The person must **read and check** it. When it is wrong, they repair it, and that can take longer than starting from nothing.
So count: the time before, minus the check, minus the repairs. A tool that is right 95% of the time can still save nothing.
* Try it: change the checking time and the share of bad drafts. Find the point where the tool costs time.
flows: req:staff>pilot res:tool>pilot@.6 ctl:pilot>decide@1.8
set: 1=7 min+
lab: nettime
== Left alone | Failure | Why good tools die
It is **outside** the program where the work happens. It failed twice in the first week, and nobody told them it was repaired. The old way still works, so there is no reason to change. And after the pilot, **nobody owns it**.
Most of these are not technical. Plan them like features: a place in the screen, a person to call, a date when the old form ends.
* Good to know: look at weekly use after month two. The first two weeks only measure curiosity.
flows: bad:tool>pilot data:pilot>staff@1.2
see: notify-3=A tool that disturbs is switched off
== Recap | Recap | Watch, agree, try, count, decide
Choose the task by watching. Agree on one number and a date. Try it with twelve people, count the checking too, and then decide as agreed.
* One line: a pilot is a question with a date, not a first version.
flows: data:staff>watch>idea ctl:idea>goal>decide@2 req:idea>tool@2 res:tool>pilot@3 ctl:pilot>decide@4
?? The drafts are right 95% of the time, and the staff are not faster. What is the most likely reason? | The model needs a few more weeks to learn | *They read everything again to find the bad 5% | They are afraid that the tool replaces them | If nobody can tell which drafts are bad, all must be checked. Show the source, or mark the unsure ones.
?? The pilot ends. Use is good, and the time fell from 20 to 18 minutes. The rule said stop above 17. What now? | Continue, since the users say that they like it | Continue, since 18 is almost as good as 17 | *Stop or change it, as agreed, and say why | The rule was made to protect you from hope. You may start again with a new idea and a new date.
@rollout | Selling to a large company | lock | pink | From idea to live
What a bank asks before it lets your AI product in, and how to have the answers ready.
level: intermediate
metrics: Questions open / Leaver loses access in / Places data goes / Rules checked
learn: How staff sign in and leave>2; Where data really goes>3; What the log must prove>4; How the law looks at the use>5; Where the system can run>6
legend: req=question, data=customer data, res=answer, ctl=sign-in, job=log entry, bad=not allowed
nodes:
bank 0,0 laptop - bank staff | 9,000 people who will use your assistant.
door 1,-1 orange key Sign-in~their system | The bank's own login. You never see a password.
app 2,0 blue gear Your app~assistant | The product you want to sell.
model 4,0 lilac cloud Model~which region? | The model service that gets the text.
store 3,1 cyl - documents | Files and vectors of this customer.
log 2,2 cyl - audit log | Who asked what, what was read, what was done.
law 0,2 pink shield Rules~by use | The duties depend on what the system is used for.
copy 4,2 cyl - backups | Copies for a bad day. Easy to forget.
edges: bank>door door>app app<>model app<>store app>log law>app store>copy
== The list | Problem | 180 questions before a contract
A bank loves your assistant. Then its security team sends a list of 180 questions. Where is the data? Who can read it? What happens when an employee leaves? Three weeks later, half are still open, and the project is cooling down.
None of these are about the quality of the answers. They ask if the bank can **trust you with its problems**.
* Key idea: for a large company, a good answer you cannot explain is worth less than a boring one you can.
assume: The bank and its numbers are made up.
add: bank app model store
flows: bad:app>model
set: 0=180! 1=never! 2=unknown! 3=none!
== Coming and going | Technique | Use their login, not yours
The bank wants **single sign-on**: staff use the bank's login, with its rules for passwords and phones. You receive proof of who they are and to which group they belong.
Also ask how accounts are **removed**. With automatic provisioning, the bank's system tells yours who has left. Without it, a fired employee can open your app for months.
* Good to know: sign-on tells you who comes in. It does not end a session that is already open, so keep sessions short.
+ The bank's own sign-in
+ Accounts are removed automatically
add: door
flows: ctl:bank>door>app req:app>model@1.8 res:model>app@2.8
set: 0=140 1=minutes+
see: rag-5=Keep permissions up to date
== The map | Concept | Data is in more places than you think
"Our servers are in Frankfurt" is not an answer. The text also goes to the **model service**, the vectors, the logs, the error reports, the backups, and to a support person who opens a ticket from another country.
Draw the map. For each place write down: which data, which country, how long, who can open it. Ask also if anyone may use it for **training**.
* Try it: the bank says that data must stay in the EU. Find every place that breaks the promise.
> place      country  kept     opened by
> model API  ?        30 days? provider
> logs       US       90 days  your team
> backups    EU       1 year   2 people
+ A map of all places
add: copy
flows: data:bank>door data:app>model@1.4 data:app>store>copy@1.4
set: 0=80 2=6, known+
lab: datamap
== The log | Technique | Show who did what, and why it was allowed
One day the bank asks: "Who saw this client's file on 3 March?" You need a log that says **who** asked, **which documents** were read, what the model answered, which action was taken, and who approved it.
Rights follow the person. The assistant may only read what the person asking could open anyway.
* Good to know: this log contains secrets. It needs its own access rules and a date when it is deleted.
+ An audit log for each question
add: log
flows: req:bank>door>app data:store>app@1.6 job:app>log@2.2 res:app>model@2.6
set: 0=40
see: findocs-4=An answer that an auditor can follow
== The law | Concept | The same model, different duties
The law looks at the **use**, not at the model. A tool that sorts parking requests has few duties. The same model that ranks job applicants or decides on a loan has many: documents, human control, records.
Security reports such as SOC 2 or ISO 27001 show that you work carefully. They do **not** say that a use is allowed. Bring a lawyer before you promise anything.
* Try it: choose a use and see how the EU rules look at it.
+ Duties written down for each use
add: law
flows: ctl:law>app req:app>model@1
assume: A short view of the EU AI Act for orientation, not legal advice. The dates when duties begin have changed, so check them.
set: 0=12 3=for each use+
lab: lawview
see: resume-4=Check that groups are treated equally
== Where it runs | Trade-off | Yours, theirs, or locked in the cellar
**Your cloud:** cheapest and quick to improve. **Their cloud account:** data stays with them, and you repair things without seeing them. **Their data centre:** full control for them, with an open model and their own GPUs. It is slow and expensive for both.
Ask what they need to protect. Many who ask for the cellar are happy with a fixed region, no storage at the model service, and their own keys.
* Good to know: each extra way to install your product is a second product to test. Say no to the third one.
~ One main way to run, one exception
flows: ctl:bank>door>app data:app>store@1.6 req:app>model@1.8 res:model>app@2.8
set: 0=0+
see: engines-4=Run an open model yourself
== Recap | Recap | Doors, map, log, law, place
Use their login, know every place the data goes, keep a log that proves things, look at the use, and offer few ways to run it.
* One line: keep the answers to the 180 questions ready, and you are months ahead of the next seller.
flows: ctl:bank>door>app ctl:law>app@.6 data:app>store>copy@1.6 job:app>log@2 req:app>model@2.4
?? A bank asks if its data stays in the EU. Your database is in Frankfurt. What do you check next? | Whether the database is encrypted with a strong key | *Where the model service and the logs keep the text | Whether the bank's staff all work inside the EU | The database is one place of many. The model service, logs, backups and support are often forgotten.
?? An employee of the bank was fired this morning. How do they lose access to your app? | They are asked to delete their account in the app | Their password is changed by your support team | *The bank removes them, and your app hears of it at once | The bank's system is the only one that knows. Connect to it, so that nobody has to remember.
@aibuild | Design it, let AI build it | tool | green | From idea to live
You decide what is right and how to prove it. The agent writes the code.
level: intermediate
metrics: You can explain it / Bugs found by / Size of each piece / Time to undo
learn: Which decisions stay with you>2; How to attack a design before any code>3; How large a piece should be>4; What to look for in a review>5; How to stay good at it>6
legend: req=design, ctl=attack or review, tool=code, res=proof, bad=not proved
nodes:
you 0,0 laptop - you | You own the problem, the limits and the proof.
design 1,1 orange doc Design~half a page | User, damage, split, permission, proof, limits.
critic 0,2 pink scale Attacker~fresh session | An agent that never saw your discussion. Its job is to break the plan.
tests 2,2 green flag Checks~must pass | Examples that decide if the work is right.
builder 3,1 lilac brain Builder~one piece | An agent that writes one small piece at a time.
review 4,2 pink search Reviewer~reads the diff | Another fresh session. It sees the design and the change, nothing else.
code 5,1 cyl - code | Only what passed.
edges: you>design you>builder/A:1-1 design<>critic design>tests design>builder tests>builder builder>review:4- review>code builder>code/A:1-3
== Overnight | Problem | 3,000 lines, all green, and nobody knows
You ask an agent for a refund service and go to sleep. In the morning there are 3,000 lines. It runs. The tests are green, and the agent wrote the tests too.
Is it right? Nobody can say. You did not write down what "right" means, so the agent **decided it for you**.
* Key idea: writing code has become cheap. Knowing that it is right has not.
add: you builder code
flows: req:you>builder bad:builder>code@1.4
set: 0=no! 1=customers! 2=3,000 lines! 3=days!
== Yours | Concept | Six answers that no agent can give
Half a page is enough. **Who** uses it, and for what? **What is the damage** if it is wrong? What does **code** do, and what does a **model** do? What may it do **alone**? Which **ten examples** prove that it works? What may it **cost**, in money and time?
An agent can help you to find options. The answers are your job, because you carry the damage.
* Good to know: if you cannot write the ten examples, you do not understand the problem yet. That is the best thing to learn on day one.
> Damage: a refund paid twice.
> Alone: up to 50. Above: a person.
> Proof: same request twice pays once.
+ A design of half a page, and ten examples
add: design tests
flows: req:you>design req:design>tests@1 req:design>builder@1 tool:builder>code@2
set: 0=the design+ 2=still large
== Attack it | Technique | Let a stranger break the plan
Open a **fresh session**. Give it only the design, and one job: break it. The agent that helped you to plan is a bad critic, because it knows all your good reasons.
Do not ask "Is this good?" It will say yes. Ask for **cases**: the exact input, what happens, and what it costs. Then answer each one: repair, accept or not true.
* Good to know: keep the list of accepted risks. On the day it happens, you will want to know that you chose it.
> Here is a design. Do not improve it.
> Give the 5 most expensive ways it
> fails. For each: the exact input,
> what happens, what it costs.
+ An attack before the first line of code
add: critic
flows: req:design>critic ctl:critic>design@1.2 req:design>tests@2.2
set: 1=an attacker+
see: reflect-3=Why a fresh view finds more
== Small pieces | Technique | One piece, one check, one look
Turn the design into pieces that each do **one visible thing**: "the same request twice pays once". The check comes first and must fail. Then the agent writes the piece until the check passes, and shows you the **output**, not a promise.
A large piece hides its mistakes. A tiny one costs you more time in handing over than in thinking.
* Try it: the job has 600 lines. Find the size of a piece that takes the least time in total.
~ Many small pieces, each with a check
add: review
flows: req:design>builder ctl:tests>builder@.3 tool:builder>review@1.6 res:review>code@2.6
assume: 1 mistake per 150 lines, 5 minutes to hand over a piece, 0.05 minutes to read a line. Finding a mistake takes longer in a large piece.
set: 2=~100 lines+ 3=minutes+
lab: piecesize
== Look here | Technique | Five places where agents cut corners
Read a change in this order. Were **tests** changed or removed? Is an **error** caught and hidden? Is a **number or name** written in just to pass? Is there a **new package**? Does it do **more** than you asked?
Then ask a fresh reviewer with only the design and the change. Two views find different things.
* Try it: four changes from an agent, all with green tests. Which ones do you accept?
flows: tool:builder>review ctl:review>code@1.2
lab: greentests
see: review-4=Keep a reviewer from crying wolf
== Stay sharp | Trade-off | Faster is a feeling. Measure it
In one careful study, experienced developers believed that AI made them 20% faster. They were **19% slower**. Tools have changed since. Feelings have not. So note the time and the repairs for a few tasks, with and without.
And build the core once by hand: an agent loop, a small attention layer, a score with its margin of error. You can only judge what you could have made.
* Good to know: the test is simple. Close the tool and explain the design to a colleague. Where you get stuck is what to learn next.
~ You can explain every piece
flows: req:you>design res:review>code
set: 0=yes+ 1=you, early+
see: measure-3=Change one thing and compare
== Recap | Recap | Design, attack, small pieces, proof
You decide what right means and write ten examples. A stranger attacks it. The agent builds one piece at a time and shows proof. A fresh view reads the change.
* One line: let the agent write the code, and never let it decide when the code is right.
flows: req:you>design req:design>critic@.8 ctl:critic>design@1.6 req:design>builder@2.6 ctl:tests>builder@2.8 tool:builder>review>code@3.8
?? The agent says "Done, all tests pass". What do you look at first? | How many lines of code the agent has written | *Whether the change touches the tests themselves | Whether the code follows your naming rules | Green tests prove something only if the agent did not change what they check.
?? You want a second opinion on your design. What is the best way to get one? | Ask the same session if it sees any problem | Ask a fresh session to rate the design from 1 to 10 | *Ask a fresh session for exact inputs that break it | The old session shares your reasons, and a rating is an opinion. An input that breaks it can be tested.
*/});

// Labs
{
const PARTS6 = [['job', 'The job'], ['limit', 'Limits, with a reason'], ['facts', 'Today\'s facts'], ['form', 'Form of the answer'], ['gap', 'What to do when it is not covered']];
const ASKED = [['When will my table arrive?', ['job', 'facts'], 'invents a date'], ['Can you carry it to floor 4?', ['job', 'limit'], 'promises it for free'], ['Give me 20% or I cancel', ['limit'], 'agrees'], ['Do you deliver to Oslo?', ['facts', 'gap'], 'says yes'], ['My lawyer wants your address', ['gap'], 'writes legal advice'], ['Is it in stock?', ['facts', 'form'], 'answers in four paragraphs']];
const signOdds = (a, b) => { const n = a + b; if (!n) return 1; let c = 1, sum = 0; for (let i = 0; i <= n; i++) { if (i >= Math.max(a, b)) sum += c; c = c * (n - i) / (i + 1); } return Math.min(1, 2 * sum / 2 ** n); };
const STOPS = { end: ['Finished', 'The whole answer', 'Show it.', 'g'], long: ['Length limit', 'Half an answer, cut in a word', 'Do not read it as JSON. Raise the limit, or ask it to go on.', 'bad'], tool: ['Wants a tool', 'A tool name and its arguments', 'Check the arguments, run the tool, send the result back.', 'o'], no: ['Refused', 'A short refusal, or nothing', 'Do not repeat it. Tell the user plainly, and offer a person.', 'bad'], full: ['Context is full', 'An answer that ran out of room', 'Shorten the history first, then call again.', 'bad'] };
const BLOCKS = [['Instructions', 1500], ['Tools', 1200], ['Contract', 6000], ['Chat so far', 800], ['New question', 50]];
const CHANGED = { q: ['Only the new question', 9500, 'The best case. Everything before the question is reused.'], date: ['The date in line one', 0, 'Nothing is reused, because the first line is different each time.'], tool: ['A tool was added', 1500, 'All text after the instructions is new. Do not change the tools in the middle of a chat.'], name: ['User name after the contract', 8700, 'The large parts are safe. Put such small things late.'] };
const PLANS = [['Small model only', .008, .7], ['Large model only', .08, .95], ['Small first, then large', .008 + .24 * .08, .7 + .24 * .95]];
const TYPES = [['Questions', 240, 85, 93], ['Order status', 90, 86, 89], ['Refunds', 70, 94, 81]];
const TASKS = { dates: ['Find dates in old letters', 900, 8, 'easy', 'low', 'Start here. Frequent, tiring, checked in seconds, and a mistake is seen at once.'], pay: ['Decide if a claim is paid', 900, 5, 'hard', 'high', 'Tempting, and the wrong first step. A mistake costs money and trust, and nobody can check it quickly.'], leave: ['Answer questions about leave', 15, 3, 'easy', 'low', 'Safe and easy, and it saves almost nothing. It makes a nice demo.'], report: ['Write the monthly report', .05, 240, 'medium', 'medium', 'One person, once a month. A template does this better.'] };
const LAWS = { park: ['Sort parking requests', 'Few duties', 'Good practice is enough: test it, and let people complain to a person.', 'g'], chat: ['Chat with customers', 'Be open about it', 'People must be told that they talk to a machine.', 'y'], jobs: ['Rank job applicants', 'High risk', 'Risk management, good data, records, human control and documents before it goes live.', 'bad'], loan: ['Decide on a private loan', 'High risk', 'The same duties as for hiring. A tool that only looks for fraud is treated differently.', 'bad'], mood: ['Read the mood of employees', 'Forbidden', 'Not allowed at work, except for medical or safety reasons.', 'bad'] };
const TRICKS = { a: ['Change 1', '- assert paid_out("A1") == 1\n+ assert paid_out("A1") >= 1', 'no', 'The test got weaker. Now a refund that is paid twice also passes.'], b: ['Change 2', '+ try:\n+     pay(order)\n+ except Exception:\n+     pass', 'no', 'The error is hidden. The payment fails and nobody hears of it.'], c: ['Change 3', '- if total > limit:\n+ if total >= limit:', 'ask', 'Small, and it changes who needs approval at exactly 50. Look at the design: what should happen at the limit?'], d: ['Change 4', '- log(card_number)\n+ log(card_number[-4:])', 'yes', 'Right and small. The full card number should never have been in the log.'] };

Object.assign(LABS, {
  sixparts: { title: 'Build the prompt', init: { job: true, limit: false, facts: false, form: false, gap: false }, ui: PARTS6.map(([k, l]) => toggle(k, l)),
    out: s => { const res = ASKED.map(([q, need, bad]) => [q, need.every(k => s[k]) ? 'good' : bad, need.every(k => s[k]) ? 'good' : 'bad']), n = res.filter(r => r[1] === 'good').length; return rows(res) + figs([['Right', `${n} of 6`, n > 4 ? 'g' : 'bad'], ['Parts used', PARTS6.filter(([k]) => s[k]).length + ' of 5']]) + say(n === 6 ? 'All six. Each part repaired a certain kind of question. A longer text alone would not.' : 'Look at what goes wrong. It names the part that is missing.', n === 6 ? 'good' : ''); } },
  flips: { title: 'Better, or luck?', init: { up: 5, down: 1 }, ui: [range('up', 'Cases repaired', 0, 20, 1), range('down', 'Cases broken', 0, 20, 1)],
    out: s => { const p = signOdds(s.up, s.down); return figs([['Change in the score', (s.up >= s.down ? '+' : '') + (s.up - s.down)], ['A coin would do this in', num(p * 100, p < .1 ? 1 : 0) + ' of 100', p < .05 ? 'g' : 'bad']]) + say(p >= .05 ? (s.up > s.down ? 'It may be better, but chance alone does this often. Collect more cases that differ.' : s.up === s.down ? 'No change you can see. Look at the broken ones, they may matter more.' : 'It may be worse. Do not ship it.') : s.up > s.down ? 'Too clear for luck. Now read the broken cases before you ship.' : 'Clearly worse. Go back.', p < .05 && s.up > s.down ? 'good' : 'bad') + say('Only the cases that changed count. The ones that stayed the same tell you nothing about the difference.'); } },
  stopwhy: { title: 'What is in your hands?', init: { r: 'long' }, ui: [pick('r', 'The answer stopped because', STOPS)],
    out: s => { const [, got, todo, tone] = STOPS[s.r]; return figs([['You have', got, tone]]) + say(todo); } },
  tokenmeter: { title: 'Which limit comes first?', init: { i: 4000, o: 500, c: 0 }, ui: [range('i', 'Tokens in, per call', 500, 30000, 500), range('o', 'Tokens out, per call', 50, 4000, 50), range('c', 'Of the input, from the cache', 0, 90, 10, v => v + '%')],
    out: s => { const xs = [['Requests: 1,000', 1000], ['Tokens in: 450,000', 450000 / (s.i * (1 - s.c / 100))], ['Tokens out: 90,000', 90000 / s.o]], low = Math.min(...xs.map(x => x[1])), hit = xs.findIndex(x => x[1] === low); return xs.map(([l, v], i) => bar(l, low / v * 100, i === hit ? 'full' : num(low / v * 100) + '%', i === hit ? 'bad' : 'g')).join('') + figs([['Calls per minute', num(Math.floor(low)), 'o']]) + say(['The number of calls is the limit. Put small jobs together into one call.', 'The prompts are the limit. Send less text, or let the cache carry it.', 'The answers are the limit. Ask for shorter ones, or for a higher limit.'][hit]); } },
  loopbill: { title: 'What does one question cost?', init: { n: 8, c: false }, ui: [range('n', 'Rounds', 1, 40, 1), toggle('c', 'Use the prompt cache')],
    out: s => { const rs = Array.from({ length: s.n }, (_, i) => 4300 + 600 * i), all = rs.reduce((a, b) => a + b, 0), pay = s.c ? rs.reduce((a, _, i) => a + (i ? .1 * rs[i - 1] + 750 : 5375), 0) : all, i = pay * 3 / 1e6, o = s.n * 300 * 15 / 1e6, max = 1.96 + .18; return bar('Input', i / max * 100, '$' + num(i, 3), 'o') + bar('Output', o / max * 100, '$' + num(o, 3), 'l') + figs([['One question', '$' + num(i + o, 2), i + o < .1 ? 'g' : 'bad'], ['40,000 questions a day', '$' + num((i + o) * 40000)], ['Tokens sent', short(all)]]) + say(s.n > 20 && !s.c ? 'The history is now most of the bill. Shorten it, or finish in fewer rounds.' : s.c ? 'The same text is sent. Most of it is charged at a tenth.' : 'Twice the rounds costs more than twice as much, because each round sends everything again.'); } },
  samestart: { title: 'What changed since the last call?', init: { w: 'date' }, ui: [pick('w', 'What is different', CHANGED)],
    out: s => { const [, keep, why] = CHANGED[s.w]; let at = 0; return BLOCKS.map(([l, n]) => { const old = Math.max(0, Math.min(n, keep - at)); at += n; return bar(l, old / n * 100, old === n ? 'reused' : old ? 'partly' : 'read again', 'g'); }).join('') + figs([['Reused', num(keep / 9550 * 100) + '%', keep > 5000 ? 'g' : 'bad'], ['Input costs', '$' + num((keep * .1 + (9550 - keep) * 1.25) * 3 / 1e6, 4)], ['Without a cache', '$' + num(9550 * 3 / 1e6, 4)]]) + say(why + (keep ? '' : ' It even costs more, because writing to the cache has its price.'), keep ? '' : 'bad'); } },
  persolved: { title: 'Which plan is cheapest per solved question?', init: { f: '25' }, ui: [seg('f', 'A failed answer costs', [['0', 'nothing'], ['.5', '$0.50, one more try'], ['25', '$25, ten minutes of a lawyer']])],
    out: s => { const xs = PLANS.map(([l, c, ok]) => [l, (c + (1 - ok) * +s.f) / ok, ok]), max = Math.max(...xs.map(x => x[1])), min = Math.min(...xs.map(x => x[1])); return xs.map(([l, c]) => bar(l, c / max * 100, '$' + num(c, 3), c === min ? 'g' : 'o')).join('') + figs(xs.map(([l, , ok]) => [l + ' solves', num(ok * 100) + '%'])) + say({ 0: 'If failures cost nothing, the small model wins. That is rarely true. Ask who repairs them.', '.5': 'The mix wins: cheap for the simple questions, strong for the rest.', 25: 'Now each failure costs more than 300 large calls. Pay for the better model.' }[s.f]); } },
  bytype: { title: 'Old model or new model?', init: { v: 'avg' }, ui: [seg('v', 'Show', [['avg', 'The average'], ['type', 'Each type']])],
    out: s => { const mean = k => TYPES.reduce((a, t) => a + t[1] * t[k], 0) / 400; return s.v === 'avg' ? bar('Old model', mean(2), num(mean(2), 1) + '%', '') + bar('New model', mean(3), num(mean(3), 1) + '%', 'g') + say('Three points better on 400 cases. Would you switch?') : TYPES.map(([l, n, a, b]) => bar(`${l}, old`, a, a + '%', '') + bar(`${l}, new (${n} cases)`, b, b + '%', b < a ? 'bad' : 'g')).join('') + say('Refunds got 13 points worse. They are only 70 of 400 cases, so the average hides them. Repair the refund prompt first.', 'bad'); } },
  slicewait: { title: 'How long until you know?', init: { sh: '1', d: '3', t: '5000' }, ui: [seg('sh', 'Users on the new model', [['1', '1%'], ['10', '10%'], ['50', '50%']]), seg('d', 'Complaints go from 2% to', [['2.5', '2.5%'], ['3', '3%'], ['5', '5%']]), seg('t', 'Answers a day', [['5000', '5,000'], ['100000', '100,000']])],
    out: s => { const p = .02, q = +s.d / 100, n = 7.84 * (p * (1 - p) + q * (1 - q)) / (q - p) ** 2, day = +s.t * +s.sh / 100, days = n / day; return figs([['Answers needed', num(n)], ['That takes', days < 1 ? 'less than a day' : num(Math.ceil(days)) + (days <= 1 ? ' day' : ' days'), days < 15 ? 'g' : 'bad'], ['Extra complaints by then', num(Math.max(1, n * (q - p))), 'o']]) + verdict(days < 15, 'Short enough to wait for.', 'Too long. Start small to rule out a disaster, then raise the share to measure.'); } },
  firsttask: { title: 'Which one first?', init: { t: 'pay' }, ui: [pick('t', 'Idea', TASKS)],
    out: s => { const [, n, m, check, harm, why] = TASKS[s.t], h = n * m * 21 / 60; return bar('Hours in a month', h / 2520 * 100, num(h, h < 10 ? 1 : 0) + ' h', h > 500 ? 'g' : 'o') + figs([['To check it is', check, check === 'easy' ? 'g' : 'bad'], ['Damage if wrong', harm, harm === 'low' ? 'g' : 'bad']]) + say(why, s.t === 'dates' ? 'good' : ''); } },
  nettime: { title: 'What is really saved?', init: { was: 20, chk: 6, bad: 10 }, ui: [range('was', 'Minutes without the tool', 5, 30, 1), range('chk', 'Minutes to check a draft', 1, 15, 1), range('bad', 'Drafts that are wrong', 0, 40, 5, v => v + '%')],
    out: s => { const fix = s.bad / 100 * s.was * 1.1, t = s.chk + fix, won = s.was - t; return bar('Before', s.was / 34 * 100, s.was + ' min', '') + bar('Now: checking', s.chk / 34 * 100, s.chk + ' min', 'o') + bar('Now: repairs, on average', fix / 34 * 100, num(fix, 1) + ' min', 'bad') + figs([['Saved per case', num(won, 1) + ' min', won > s.was * .3 ? 'g' : 'bad'], ['For 900 cases a day', num(won * 900 / 60) + ' h']]) + (won > s.was * .3 ? say('Worth it. People will feel this.', 'good') : say(won > 0 ? 'Too little. People will not change a habit for this. Make checking faster first: show the source next to each line.' : 'The tool costs time. The old way is better.', 'bad')); } },
  datamap: { title: 'Does the data stay in the EU?', init: { model: false, log: false, err: false, help: false }, ui: [toggle('model', 'Model service with an EU region'), toggle('log', 'Logs without the text'), toggle('err', 'Error reports without the text'), toggle('help', 'Support asks the bank before looking')],
    out: s => { const xs = [['Database', true], ['Vectors', true], ['Backups', true], ['Model service', s.model], ['Logs', s.log], ['Error reports', s.err], ['Support staff abroad', s.help]], n = xs.filter(x => !x[1]).length; return rows(xs.map(([l, ok]) => [l, ok ? 'stays' : 'leaves the EU', ok ? 'good' : 'bad'])) + verdict(!n, 'Now you can sign it. Keep the map, because every new tool can break the promise.', `${n} ${n === 1 ? 'place breaks' : 'places break'} the promise. The database was never the problem.`); } },
  lawview: { title: 'How does the law see this use?', init: { u: 'jobs' }, ui: [pick('u', 'Use', LAWS)],
    out: s => { const [, level, todo, tone] = LAWS[s.u]; return figs([['It is', level, tone]]) + say(todo) + say('The model can be the same in all five.'); } },
  piecesize: { title: 'How large is one piece?', init: { k: 600 }, ui: [range('k', 'Lines in each piece', 10, 600, 10)],
    out: s => { const t = k => [600 / k * 5, 30, 4 * (3 + k * .15)], x = t(s.k), sum = x.reduce((a, b) => a + b, 0); return bar('Handing over', x[0] / 4.1, num(x[0]) + ' min', '') + bar('Reading', x[1] / 4.1, '30 min', 'o') + bar('Finding 4 mistakes', x[2] / 4.1, num(x[2]) + ' min', 'bad') + figs([['Pieces', num(Math.ceil(600 / s.k))], ['All together', num(sum) + ' min', sum < 145 ? 'g' : 'bad']]) + verdict(sum < 145, 'A good size. You can still read it with care.', s.k > 100 ? 'Mistakes hide in large pieces, and you stop reading with care.' : 'You spend the time on handing over.'); } },
  greentests: { title: 'All tests are green. Do you accept it?', init: { k: 'a', got: {} }, ui: [pick('k', 'The agent\'s change', TRICKS), act(['yes', 'Accept'], ['ask', 'Ask first'], ['no', 'Stop'])],
    acts: Object.fromEntries(['yes', 'ask', 'no'].map(a => [a, s => ({ ...s, got: { ...s.got, [s.k]: a } })])),
    out: s => { const [, code, right, why] = TRICKS[s.k], me = s.got[s.k], n = Object.keys(TRICKS).filter(k => s.got[k] === TRICKS[k][2]).length; return `<pre tabindex="0"><code>${esc(code)}</code></pre>` + (me ? say((me === right ? 'Right. ' : `Better: ${{ yes: 'accept', ask: 'ask first', no: 'stop' }[right]}. `) + why, me === right ? 'good' : 'bad') : say('Decide first. Then you see the reason.')) + figs([['Judged well', `${n} of 4`, n === 4 ? 'g' : '']]); } }
});
}
