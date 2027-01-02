courseText('ai/running-models', () => {/*
@gpu | Inside a GPU | chip | yellow | Running models
Why an expensive card gives one user only 200 tokens a second, and serves a hundred users almost as fast.
level: advanced
metrics: One chat, at most / All chats together / Weights / The limit is
learn: Which two speeds a GPU has>2; Why reading is fast and writing is slow>3; Why serving many at once is cheap>4; What smaller numbers buy>5; Which gauges mislead>6
legend: req=tokens, data=weights, res=new tokens, ctl=reading
nodes:
chats 0,0 laptop - chats | People waiting for the next word.
mem 4,0 cylb - GPU memory | 80 GB of HBM, high-bandwidth memory. Holds the weights and the KV cache of every chat.
calc 2,0 yellow chip Calculator~very fast | Thousands of small units that multiply at the same time.
road 3,-1 orange split Memory bus~3.35 TB/s | The road between memory and the calculator. Everything travels over it.
out 3,1 docs - new tokens | One token for each chat, in every round.
gauge 1,1 pink gauge Monitor~"100%" | Shows that the card is busy, not that it is useful.
edges: chats>calc mem<>road road<>calc calc>out calc>gauge
== The puzzle | Problem | A thousand trillion calculations, 200 words
A common data centre card can do close to **a thousand trillion** calculations a second. Writing one token with an 8 billion weight model takes about 16 billion. That should give 60,000 tokens a second.
You start one chat and get about 200. The calculator is waiting almost all of the time. But for what?
* Key idea: a GPU has two speeds. One for calculating and one for fetching. The slower one decides.
add: chats calc out
flows: req:chats>calc res:calc>out@1
set: 0=~200/s! 1=~200/s! 2=16 GB 3=?
== The road | Concept | Every token needs all the weights
To write one token, the card reads **every weight once**: 8 billion weights of 2 bytes, so 16 GB. The memory of such a card, **HBM**, delivers 3.35 TB a second. That takes 4.8 ms, and 1,000 / 4.8 gives about 209 tokens a second.
The calculation itself takes a tiny part of that. The road is full, and the calculator is idle.
* Try it: change the model and the card. A model that does not fit gets no speed at all.
> 16 GB / 3.35 TB per s = 4.8 ms
> 1000 ms / 4.8 ms = 209 tokens/s
add: mem road
flows: data:mem>road>calc res:calc>out@1.4
assume: This is an upper limit. Real speed is lower. The 24 GB desktop card is taken at 1 TB/s.
set: 3=the road!
lab: ceiling
see: kernels-3=The second, faster memory
== Read and write | Concept | Prompts are read in bulk, answers are not
A prompt of 2,000 tokens is processed **in one go**. The weights are fetched once and used 2,000 times. Here the calculator is the limit, and it is busy.
An answer is written token by token. For each one, all the weights travel again. So reading is limited by calculation, and writing by **memory speed**.
* Good to know: this is why a card with the same calculator and faster memory writes faster. It does not read prompts faster.
flows: req:chats>calc data:mem>road>calc@.6 res:calc>out@2
see: inference-2=The two phases in a serving system
== Share the trip | Technique | One trip, many passengers
The weights are on their way anyway. So write one token for **64 chats** with the same trip. The road carries almost the same load, and you get many times more tokens.
It is not free. Each chat also brings its own KV cache, which must be read too. So each user gets a bit slower, until the calculator or the memory is full.
* Try it: add chats and watch both speeds. Then make the chats longer.
~ One trip for the weights, many chats
flows: req:chats>calc data:mem>road>calc@.4 res:calc>out@1.8 res:calc>out@2.1 res:calc>out@2.4
assume: 8 billion weights at 2 bytes, 144 KiB of cache per token, and 500 trillion useful calculations a second.
set: 1=thousands+ 3=you choose
lab: roofline
== Smaller numbers | Trade-off | Half the bytes, twice the trips
Store each weight in **1 byte** instead of 2, and the road carries half as much. One chat gets up to twice as fast, and there is room for more chats. With 4 bits it is a quarter.
You lose precision. Most answers stay the same. Long sums, rare languages and code can get worse.
* Good to know: no table on the internet can tell you if your task survives. Run your own test set on both versions.
~ Weights in 1 byte
flows: data:mem>road>calc res:calc>out@1.2
set: 0=~400/s+ 2=8 GB+
see: device-2=Fit a model on a phone
== Gauges | Failure | "100% busy" can mean almost nothing
The usual GPU gauge shows how much of the time **anything at all** was running. One lonely chat can push it to 100%, while the calculator waits for memory.
Look at tokens per second, the number of chats in each round, how full the KV cache is, and how many requests wait. These tell you what to change.
* Good to know: a queue plus a full cache means memory is short. A queue plus an empty cache means the engine is set up wrongly.
> gpu busy:        99%   (misleading)
> tokens/s:        190   (low)
> chats per round:   1   (the reason)
+ Useful gauges
add: gauge
flows: ctl:calc>gauge
chips: gauge=ask what it counts
== Recap | Recap | Fetch, calculate, share
Writing is limited by how fast weights travel, reading by how fast the card calculates. Many chats share one trip. Smaller numbers make the trip shorter.
* One line: do not ask how strong the card is. Ask what it is waiting for.
flows: req:chats>calc data:mem>road>calc@.4 res:calc>out@1.8
?? One chat writes 40 tokens a second on your card. What makes this chat faster? | A card with twice as many calculating units | *Weights that are stored in half as many bytes | A second copy of the model on another card | One chat is limited by the trip of the weights. Fewer bytes make it shorter. A copy helps other users only.
?? The monitor says the GPU is 100% busy, and you serve one user. Can it serve more? | No, a card at 100% has nothing left to give | Only if the model is moved to a larger card | *Yes, more chats can share each trip of the weights | The gauge says that something ran all the time. It does not say how much work each round did.
@kernels | Kernels and FlashAttention | code | orange | Running models
The same card and the same model, and suddenly the text may be eight times as long. What changed is the program on the card.
level: advanced
metrics: Score table / Result / Travels over the bus / You maintain
learn: What a CUDA kernel is>2; Which two memories it uses>3; Why plain attention runs out of memory>4; How FlashAttention avoids the table>5; When your own kernel pays off>6
legend: req=start, data=numbers, res=result, bad=too much
nodes:
cpu 0,0 blue server CPU~starts kernels | Puts one kernel after the other in a line, and does not wait for each.
k 2,0 yellow chip Kernel~many threads | One small function that runs on thousands of numbers at once.
hbm 4,0 cylb - HBM | The large memory of the card. Holds weights and KV cache.
sram 3,1 green card On-chip memory~small, fast | Sits beside the calculator. Room for a few megabytes.
tab 3,1 docs - score table | One number for each pair of tokens.
out 1,1 docs - result | What the next layer needs.
edges: cpu>k hbm<>k/A k<>sram k<>tab k>out
== Long contracts | Problem | 16 GB of weights, and the card is full
A law firm runs an 8B model on its own card with 80 GB. Short letters work. A contract of 32,000 tokens stops with **out of memory**, although the weights take only 16 GB.
A colleague changes one line of settings. The contract runs, and the numbers that come out are the same as before, apart from tiny rounding. The model did not change. The **kernel** did.
* Key idea: between your model and the card there is a program. It can waste the card without anybody noticing.
assume: The firm is made up.
add: cpu k hbm tab
flows: req:cpu>k data:hbm>k@.8 bad:k>tab@1.8 bad:k>tab@2.1
set: 0=does not fit! 1=none! 2=? 3=-
== Kernel | Concept | One small function, thousands of times
A **kernel** is a function that runs on the GPU. You write what **one thread** does with its few numbers. The card runs it with thousands of threads. **CUDA** is NVIDIA's language and toolbox for this.
Threads come in **blocks**, and a block runs on one part of the card and shares its fast memory. Inside a block, 32 threads go in step, a **warp**. If half of them take the "if" and half the "else", both ways take time.
* Good to know: the CPU starts a kernel and goes on at once. So a clock around one line of Python measures the start, not the work. Wait for the card before you stop the clock.
> __global__
> void add(float* a, float* b,
>          float* c, int n) {
>   int i = blockIdx.x * blockDim.x
>         + threadIdx.x;
>   if (i < n) c[i] = a[i] + b[i];
> }
drop: tab
add: out
flows: req:cpu>k req:cpu>k@.3 data:hbm>k@1 res:k>out@2
set: 0=- 1=-
see: feedgpu-2=When the card waits for the CPU
== Two memories | Numbers | The big one is far, the near one is tiny
**HBM**, high-bandwidth memory, is the large one: tens of gigabytes. The **on-chip memory** is much faster and has only megabytes. On one well-measured card it was 40 GB at 1.5 TB a second, against 20 MB at 19 TB a second.
So a good kernel loads a small piece, does **as much as it can** with it, and writes back only what the next step needs. Many slow kernels calculate very little and carry numbers all day.
* Good to know: this is also why several small steps are joined into one kernel. The numbers between them never leave the chip. The name for it is **fusion**.
+ On-chip memory, used on purpose
add: sram
chips: hbm=large, slower; sram=tiny, 12x faster
flows: data:hbm>k>sram data:sram>k@1.6 data:k>sram@2 data:sram>k@2.4 res:k>out@3
set: 2=as little as possible
see: gpu-2=Why the road is the limit
== The table | Failure | Twice the text, four times the table
Attention compares each token with each other one. The plain way writes all these scores **into a table in HBM**, reads it again to turn the scores into shares, and reads it once more to mix the values.
For 16,384 tokens and 32 heads that is 16 GB, for numbers that nobody needs afterwards. With 32,768 tokens it is 64 GB, and the card is full.
* Try it: make the text longer, and change the kernel.
assume: The lab counts 32 heads, 2 bytes for each score, one chat, and 60 GB of free memory. Only one layer works at a time, so there is one table.
add: tab
drop: sram
flows: data:hbm>k data:k>tab@.8 bad:tab>k@1.6 bad:k>tab@2.4 bad:tab>k@3.2
set: 0=16 GB at 16K! 2=the table, 3 times!
lab: scoretable
== Tiles | Technique | Never write the table down
**FlashAttention** cuts the work into tiles that fit into the on-chip memory. For one tile it calculates the scores, uses them at once and **throws them away**. To turn scores into shares you need the sum over a whole row, so it keeps a running sum and corrects it with each tile.
The result is **exact**. It is not one of the methods that skip some of the pairs. It even calculates a little more, and is still faster, because much less travels.
* Good to know: it does not make attention free. The number of pairs still grows with the square of the length, and the KV cache stays as large as before.
~ Tiles in place of the table
drop: tab
add: sram
flows: data:hbm>k>sram data:sram>k@1.4 data:hbm>k>sram@2 data:sram>k@3.4 res:k>out@4
set: 0=none+ 1=exact+ 2=much less+
see: attention-4=What stays in the KV cache
== Your own? | Trade-off | The last tool, not the first
You have three ways. **Take one:** engines and libraries already contain tuned kernels. **Let a compiler join steps**, which costs a setting and some waiting at the start. **Write your own**, and test it again for each new card.
Look at a timeline first. A kernel that takes 8% of the time can save 8% at most, even if yours takes no time at all.
* Trade-off: write one when it takes a large share of the time, no library has it, and somebody will look after it for years. In all other cases an update of the engine is cheaper.
assume: The lab assumes that the rest of the round does not change.
flows: req:cpu>k data:hbm>k@.8 res:k>out@1.8
set: 3=a line of settings+
lab: kernelshare
== Recap | Recap | Carry less, not only calculate faster
A kernel is the program on the card. A good one keeps its numbers near the calculator. FlashAttention does the same sum as before, without writing the table down.
* One line: when a card is slow or full, ask what is being carried, before you ask for a larger one.
flows: req:cpu>k data:hbm>k>sram@.6 data:sram>k@2 res:k>out@2.8
?? You switch to FlashAttention. A long chat still fills the memory after an hour. What is it filled with? | The scores of all pairs, which are kept for later | *The keys and values of all tokens so far | The tiles that were cut for each of the layers | FlashAttention removes the table of scores. The KV cache is something else, and it grows with each token of the chat.
?? A kernel takes 10% of each round. A colleague offers to make it five times faster within a month. What can you win? | Five times the speed for the whole round | *About 8% less time for the whole round | About half of the time for the whole round | 10% becomes 2%, so 8% is gone and 92% is left. Look for a kernel with a larger share first.
@feedgpu | The GPU waits for the CPU | clock | orange | Running models
Why a second expensive card can leave you with two cards that are half idle.
level: advanced
metrics: GPU really works / Tokens per second / Cards rented / The limit is
learn: What happens between two rounds>2; Why small models suffer most>3; How to plan ahead>4; When a faster language helps>5; How to see the gaps>6
legend: req=requests, ctl=plan for a round, res=new tokens, data=finished text, bad=waiting
nodes:
users 0,0 laptop - users | Thousands of requests, all at once.
cpu 1,1 orange gear Planner~on the CPU | Collects the new tokens, decides who is next and prepares the input.
gpu 3,1 green chip GPU~calculates | Works on one round, then waits for the next plan.
ready 2,0 yellow list Next plan~made early | The plan for the next round, finished before the GPU asks for it.
web 0,2 blue server Web part~own process | Receives requests, cuts text into tokens and streams words back.
trace 2,2 pink gauge Timeline~shows gaps | Records when each part starts and stops.
edges: users>cpu:-3 users>web:4- web>cpu:4- cpu<>gpu:-3 gpu>cpu:4-5 cpu>ready ready>gpu gpu>trace cpu>trace
== The order | Problem | Slow, so they rented a second card
A chat product runs a small model on one large card. At noon it gets slow. The team rents a second card. Now there are two cards, and the bill has doubled. The timeline shows both of them **working less than half of the time**.
The card was never the problem. It was waiting to be told what to do next.
* Key idea: before you buy more of something, check that you use what you have.
assume: The product is made up.
add: users cpu gpu
flows: req:users>cpu ctl:cpu>gpu@1 res:gpu>cpu@1.8 bad:cpu>gpu@3.4
set: 0=38%! 1=low! 2=2! 3=unknown!
== Between rounds | Concept | The GPU stops, the CPU thinks
The model writes in rounds. After each one, the **CPU** collects the new tokens, checks which chats are done, chooses who comes next and prepares the input. In a simple engine, the GPU stands still during all of this.
A few thousandths of a second sound harmless. But a small model needs only a few of them for its own work.
* Good to know: one well-known engine was measured with a small model on a strong card. 38% of the time was work on the GPU, 29% was planning, and 33% was the web part.
flows: ctl:cpu>gpu res:gpu>cpu@.8 ctl:cpu>gpu@2.6 res:gpu>cpu@3.4
set: 3=the CPU!
see: inference-5=What the planner decides
== Who suffers | Numbers | The smaller the model, the worse it gets
The CPU needs about the same time for every model. A large model works 40 ms on a round, so 5 ms of planning do not matter. A small one works 8 ms. Then the same 5 ms are **a third of the bill**.
More chats in a round make it worse, because each one must be planned.
* Try it: take the small model and add chats. Then change how the planning is done.
flows: ctl:cpu>gpu res:gpu>cpu@.8 ctl:cpu>gpu@2 res:gpu>cpu@2.8
assume: 1 ms of planning for each round and 0.05 ms for each chat. The lab leaves out the web part.
lab: gpuwait
== Plan ahead | Technique | Make the next plan while the GPU works
Three repairs, often used together. Put the **web part into its own process**, so that it does not disturb the planner. Plan **several rounds at once**. Or plan the next round **while this one runs**, so the GPU never has to ask.
Each has a price. Words may arrive in small bursts, and a chat that has ended may be noticed one round too late.
* Good to know: with such changes the engine from before served up to 2.7 times as much, on the same card.
+ The web part in its own process
+ The next plan is ready early
add: web ready
flows: req:users>web>cpu ctl:cpu>ready@1 ctl:ready>gpu@1.8 res:gpu>cpu@2.6 ctl:cpu>ready@2.6 ctl:ready>gpu@3.4
set: 0=~90%+ 1=more than double+
== Faster language | Trade-off | "Rewrite it in Rust" is step four
You will read that the answer is a rewrite in Rust or C++. Sometimes it is. Routers, tokenizers and streaming often use such languages, because there **every request costs CPU time**.
But the repairs above changed **when** the work is done, not in which language. The engine stayed mostly in Python. A step that runs beside the GPU may be slow, as long as it is ready in time.
* Good to know: first move the work to the side. Then measure again. Then rewrite only what is still in the way.
flows: ctl:cpu>ready ctl:ready>gpu@.8 res:gpu>cpu@1.6
set: 2=1+
see: engines-3=Choose an engine by its load test
== See the gaps | Technique | Four signs that the CPU is the limit
Tokens per second are far **below your calculation** on paper. One CPU core is at 100%. A round does not take longer when you add chats, up to a point. And the timeline has **white gaps** between the blocks of GPU work.
Record the timeline for ten seconds under real load. Look for what happens in the gaps: planning, text to tokens, writing logs, checking a format.
* Good to know: a machine with many GPUs also needs enough CPU cores. Cheap offers often save there.
+ A timeline of both sides
add: trace
flows: ctl:ready>gpu data:gpu>trace@.8 data:cpu>trace@.8
set: 3=visible+
see: gpu-6=Gauges that mislead
== Recap | Recap | Look for the gaps before you rent
The GPU works in rounds and the CPU plans them. Plan ahead and beside, look at the timeline, and only then think about a rewrite or a second card.
* One line: an idle GPU is not a sign that you need more GPUs.
flows: req:users>web>cpu ctl:cpu>ready@1 ctl:ready>gpu@1.8 data:gpu>trace@2.6
?? A small model on a strong card reaches a third of the speed you calculated. One CPU core is at 100%. What do you try first? | A second card, so that each one has fewer chats | *An engine setting that plans rounds ahead of time | A model with more weights to keep the card busy | The card waits for its plan. Planning beside the work removes the wait and costs nothing.
?? The same engine runs a model that is ten times larger. How much does planning ahead help now? | It helps much more, since there is more to plan | *It helps less, since the GPU part is now long | It helps the same, since the CPU did not change | Planning takes about as long as before, but the round is far longer. The wait is a small share.
@quantize | Fewer bits, same answers? | filter | lilac | Running models
Quantization, from 16 bits to 8 or 4: what is rounded, which part gets faster, and how the loss hides behind an average.
level: advanced
metrics: Weights of 70B / Cards per copy / Faster at / Loss seen in
learn: Why one large number spoils the rest>2; Which bits help reading and which help writing>3; How sample texts protect what matters>4; Find the loss behind the average>5; Large and rough, or small and exact>6
legend: data=weights, job=sample texts, res=answers, bad=wrong answers
nodes:
big 0,0 cylb - 16-bit weights | 70 billion numbers of 2 bytes: 140 GB.
cal 0,2 docs - sample texts | A few hundred real requests. They show which numbers matter.
grid 2,0 orange filter Rounding~one scale per group | Puts each number on the nearest line of a grid.
small 4,0 cyl - small weights | 8 or 4 bits for each number, and the scales.
card 3,1 green chip One GPU~80 GB | Reads prompts and writes answers.
test 2,2 blue flag Test~group by group | The same questions to both versions.
edges: big>grid cal>grid grid>small small>card card>test big>test/A:5-
== Two cards | Problem | 140 GB on cards of 80
A travel company runs a 70B model. With 2 bytes for each weight it needs **140 GB**, so each copy takes two cards. At 4 bits it is 35 GB and fits on one, with room for chats.
"Then we need half of the cards," says the head of finance. On paper that is right. The question is what else changes, and **who would notice**.
* Key idea: fewer bits are a trade with the quality, and the price is different for each kind of question.
assume: The company is made up.
add: big card small
pos: small=2,0
flows: data:small>card
set: 0=140 GB! 1=2! 2=- 3=-
== The grid | Concept | One loud number, and the others go silent
With 4 bits you have **16 values**. So you stretch a grid over the numbers and move each one to the nearest line. The distance between two lines is the **scale**. This rounding is called **quantization**.
If one weight is 40 times larger than the rest, the grid must reach that far. The lines are now so far apart that all small weights become **zero**. The repair is to give each small group its own scale, so that one loud number spoils only its own group.
* Try it: raise the loud number, then give each group its own scale.
+ One scale for each small group
drop: card
add: grid
assume: Twelve invented weights, in groups of four. Real groups have for example 32 or 128 weights, and the scales take some space too.
flows: data:big>grid>small
lab: roundgrid
== Which part | Numbers | 4 bits write faster, 8 bits read faster
**Weights only, 4 bits:** the weights are unpacked and calculated in 16 bits. So less is carried, and the calculation is not faster. That helps **writing**, with few chats at once.
**Weights and calculation, 8 bits:** the card also calculates faster. That helps **reading** long prompts, and full batches. A large study came to the same split: 4-bit weights for one request at a time, 8 bits for busy servers.
* Try it: start with one chat and go up to 64. Watch the winner change.
~ Two kinds: weights only, or weights and calculation
add: card
assume: An 8B model, 300 tokens per answer, 3.35 TB and 500 trillion calculations a second, twice as many in 8 bits. The KV cache stays in 16 bits. Upper limits, not measurements.
flows: data:small>card
set: 0=70 or 35 GB+ 1=1+ 2=you choose
lab: bitsmix
see: gpu-3=Why reading and writing differ
== Sample texts | Technique | Round with care where it is loud
A weight matters more when large numbers pass through it. So methods such as **GPTQ** and **AWQ** send some **sample texts** through the model. They see where rounding hurts, and protect or correct those places.
Nothing is trained, so it takes minutes or hours and not weeks. But the samples decide what is protected. English samples say little about Tamil, and prose says little about code.
* Good to know: many finished small versions are on offer. Read which samples were used, and make your own if they look nothing like your traffic.
+ Samples from your own traffic
add: cal
flows: job:cal>grid data:big>grid@.8 data:grid>small@2
see: tuning-1=When you do want to train
== The average | Failure | 91 before, 90 after, and one group lost
The company tests 2,000 questions. 91% were right before, 90% after. It goes live. Two weeks later the refunds are wrong. In that group, **84% became 66%**. It is one question in twenty, so the average hardly moved.
So test **group by group**, and count the changes in both directions: right to wrong, and wrong to right. Long sums, rare languages, code and long texts belong in groups of their own.
* Good to know: ask both versions the same questions with the same settings. Then you compare pairs, and need far fewer questions than with two separate tests.
+ A test for each group
drop: cal
add: test
assume: The scores are made up.
chips: test=refunds: 84 to 66
flows: res:card>test bad:card>test@.6 res:big>test@1
set: 3=one group!
see: evals-1=Build the test set
== Same memory | Trade-off | Large and rough, or small and exact
35 GB hold a 70B model at 4 bits, or a 17B model at 16 bits. The large one often wins, because it knows more, and rounding takes away only a little. But it calculates four times as much for each token, so with **long prompts and many chats** it is the slower one.
* Trade-off: begin with 8 bits, where studies see almost no loss. Go to 4 bits when memory or the speed of one chat is the limit and your groups pass. Take a smaller model when the calculator is the limit.
flows: data:small>card res:card>test@1.2 res:big>test@1.2
set: 2=your limit
== Recap | Recap | Round in groups, test in groups
Fewer bits mean less to carry and less to store. One scale for each group keeps small numbers alive. Your own samples and a test for each group keep the quality where you need it.
* One line: do not ask "is 4-bit good?". Ask "which of my groups gets worse, and what is that worth?"
flows: data:big>grid>small data:small>card@2 res:card>test@3
?? A busy server reads prompts of 6,000 tokens and writes short answers. Which version helps the most? | 4-bit weights, because they are the smallest to carry | *8 bits for weights and calculation, because it reads faster | 16 bits with more chats in each round, because it is exact | Reading is limited by calculation. 4-bit weights are unpacked and calculated in 16 bits, so they do not help there.
?? The total score of the small version fell by one point, which is inside the margin. What do you check before you go live? | If a second run of the same test gives the same total | If the speed is as high as the seller has promised | *If one group of questions lost much more than the others | A small group can fall apart while the average stays. Only a result for each group shows it.
@speculate | Guess ahead, check once | play | green | Running models
Speculative decoding: a small model guesses four words, the large one checks them in one go. Very good for one user, and bad for a full server.
level: advanced
metrics: Tokens per round / One chat gets / A full server gets / Words chosen by
learn: Why checking is cheaper than writing>2; Find the best number of guesses>3; Choose who guesses>4; Know when to switch it off>5; Watch the share that is accepted>6
legend: req=request, ctl=guesses, res=accepted, bad=thrown away
nodes:
user 0,0 laptop - developer | Waits for a changed file, 900 tokens long.
many 0,2 laptop - other chats | Everybody else, at eleven in the morning.
eng 1,1 lilac gear Engine~keeps or drops | Takes guesses as long as the large model agrees.
dr 2,2 green brain Draft~guesses | Small and quick. Often right about easy words.
big 2,0 yellow chip Large model~checks | 70 billion weights. It has the last word on each token.
eye 0,2 pink gauge Accepted~share | How many of the guesses survive.
edges: user<>eng many<>eng dr>eng eng<>big eng>eye
== One user | Problem | The card is bored, and the developer waits
A developer asks for a change in a file. The 70B model writes 25 tokens a second, so 900 tokens take **36 seconds**. The calculator of the card is almost idle. It waits for the weights to travel, once for each token.
Most of these tokens are easy. After `for i in` comes `range`. A tiny model would have known it.
* Key idea: writing is slow because tokens come one by one. Reading many at once costs almost the same as one.
assume: The speed is an example.
add: user eng big
flows: req:user>eng>big res:big>eng@1.6 res:big>eng@2.6 res:big>eng@3.6
set: 0=1! 1=25/s! 2=- 3=the large model
== Guess and check | Concept | Four guesses, one trip of the weights
This is **speculative decoding**. A small **draft model** writes four tokens ahead. The large model then reads all four **in one go**, with one trip of its weights, and says for each what it would have written.
The engine keeps the guesses up to the first one that is refused. There it takes the word of the large model. So each round gives at least one token and at most five.
* Good to know: with the exact form of the check, the answers have the same spread as from the large model alone. The quality does not change, only the time. Some faster forms accept "close enough", and those need a test.
+ Draft model
add: dr
> guess:  for i in range ( 10
> check:  yes yes yes no -> n
> kept:   for i in range ( n
flows: ctl:dr>eng ctl:dr>eng@.2 ctl:dr>eng@.4 req:eng>big@1 res:big>eng@2.2 res:eng>user@3.2
set: 0=1 to 5+ 1=2 to 3 times+ 3=still the large one+
see: sampling-1=How a word is chosen
== How many | Numbers | A longer guess is not a better one
The second guess counts only if the first was right. With 80% for each, the fourth survives in 41% of the rounds. And each guess **takes time**, right or wrong.
So there is a best number. It is higher when the text is easy to guess and the draft is quick. It is lower, or zero, when the draft is slow or often wrong.
* Try it: find the best number of guesses for 80%. Then make the draft slower.
assume: Each guess is right with the same chance. The time of the draft is given as a share of one round of the large model.
flows: ctl:dr>eng ctl:dr>eng@.2 ctl:dr>eng@.4 bad:dr>eng@.6 req:eng>big@1.2 res:big>eng@2.4
lab: specgain
== Who guesses | Technique | A small model, extra heads, or the prompt itself
**A small model** of the same family is simple to begin with, but takes memory and must use the same list of words. **Extra heads** are small parts trained on the large model. They guess better, and somebody has to train them for each model.
**Copying from the prompt** needs no model at all. The engine looks for the last few words in the text before, and guesses that it goes on in the same way.
* Good to know: copying is surprisingly strong when the answer repeats the question: changing a file, correcting a letter, quoting from a contract. For a poem it finds nothing.
~ Guesses that fit the task
chips: dr=model, heads or copy
flows: ctl:dr>eng ctl:dr>eng@.2 req:eng>big@1 res:big>eng@2.2 res:eng>user@3.2
== Full server | Trade-off | At eleven o'clock, the guesses cost seats
Guessing uses calculation that is **left over**. With 100 chats nothing is left over. Now each refused guess takes the place of a token that somebody else needs. In one published test at high load, the server became **1.4 to 1.8 times slower**.
* Trade-off: switch it on for few chats at once, when each person waits for speed. Switch it off, or make fewer guesses, when the server is full and the total counts. Some engines can do this by load. Check if yours does.
* Try it: raise the number of chats until guessing loses.
~ Guess only while there is room
add: many
assume: One trip of the weights takes 40 ms, the calculation 0.4 ms for each token, and the draft 2 ms for each guess. 80% of the guesses are right.
flows: req:user>eng req:many>eng req:many>eng@.2 ctl:dr>eng@.6 bad:eng>big@1.4 bad:eng>big@1.6 res:big>eng@2.6
set: 1=slower! 2=1.5x less!
lab: specload
see: gpu-4=Many chats share one trip
== Watch it | Failure | Nothing broke, it only got slow
The team trains the large model on its own code. The draft still guesses like the old one. No error, no wrong word, and each answer takes twice as long, because **most guesses are refused**.
So measure the share of accepted guesses, for each kind of request. Give the draft an update together with the large model. A new language, or more random settings, lowers the share too.
* Good to know: measure without guessing now and then. It is the only way to see if it still helps.
+ An alarm for the accepted share
add: eye
drop: many
assume: The team is made up.
chips: dr=80% to 35%
flows: ctl:dr>eng bad:dr>eng@.2 bad:dr>eng@.4 req:eng>big@1 data:eng>eye@1.6 res:big>eng@2.2
set: 0=~1.5! 1=hardly faster! 2=off+
see: watch-1=Choose what to watch
== Recap | Recap | Spend what is left over
Checking many tokens costs about as much as writing one, as long as the calculator is idle. So guess when few people are there, and stop when it is full.
* One line: guessing trades spare calculation for waiting time. No spare calculation, no trade.
flows: req:user>eng ctl:dr>eng@.6 ctl:dr>eng@.8 req:eng>big@1.4 res:big>eng@2.6 res:eng>user@3.6 data:eng>eye@3
?? A nightly job writes 200,000 summaries, with as many at once as the card can hold. Should it guess ahead? | Yes, because each of the summaries is finished sooner | Yes, because the draft model hardly needs any memory | *No, because refused guesses take calculation from the others | At night nobody waits for one summary, only for all of them. The card is full, so there is no spare calculation to use.
?? A tool corrects typing errors in long letters and returns the whole letter. Which guesser do you try first? | A small model of another family, since it is quick | *Copying from the prompt, since the answer repeats it | Extra heads trained on poems, since they know language | Almost every word of the answer already stands in the prompt. Copying costs nothing and is right most of the time.
@loadtest | Load-testing a model | gauge | orange | Running models
How to find out what your server can do before your users find out.
level: advanced
metrics: First word after / Gap between words / Load / Requests that met the goal
learn: Which four times to measure>2; How a test can hide the queue>3; Where the bend is>4; How to make the test real>5; How tests lie>6
legend: req=request, data=recorded times, res=words, ctl=goal, bad=too late
nodes:
test 0,0 orange loop Load tool~sends requests | A program that sends requests at a chosen rate and records every time.
queue 1,1 yellow list Queue~waiting | Requests that have no place on the GPU yet.
engine 2,0 lilac server Engine~32 places | Works on 32 requests at the same time.
out 3,1 docs - words | The answer, word by word.
log 4,0 cyl - results | Every request with its times.
goal 3,-1 pink flag Goal~first word < 1 s | What your users accept. Decide it before the test.
real 1,-1 cyl - real requests | A sample of real prompts, with names removed.
edges: test>queue queue>engine engine>out out>log goal>log real>test
== The number | Problem | "It does 3,000 tokens a second"
A team tests its new server and reports 3,000 tokens a second. A week after launch, users wait eleven seconds for the first word. Both are true.
The test measured how much the **server** produces. The users feel how long **they** wait. High output and long waiting go together well.
* Key idea: one number cannot describe a server. You need the waiting time at a certain load.
assume: The team and its numbers are made up.
add: test engine out queue
flows: req:test>queue>engine res:engine>out@1.6
set: 0=11 s! 1=20 ms+ 2=unknown! 3=unknown!
== Four times | Concept | What the user feels, what you pay for
**Time to first token:** the wait before anything appears. It includes the queue and the reading of the prompt. **Inter-token latency:** the gap between two tokens. **End to end:** the whole answer. **Throughput:** the tokens of all users together.
The gap is the total time minus the first wait, divided by the number of tokens minus one.
* Try it: build an answer that starts fast and still takes a minute.
> gap = (total - first) / (tokens - 1)
flows: req:test>queue>engine res:engine>out@1.6
lab: clocks
see: latency-3=Read percentiles, not averages
== Two kinds of test | Technique | Do you wait before you send again?
In a **closed** test, 32 fake users each wait for an answer before they ask again. When the server slows down, they ask less. The queue can never grow.
In an **open** test, requests arrive at a fixed rate, no matter how slow the server is. That is what real life does.
* Good to know: use the closed test to find the best speed of the server, and the open test to find what users will feel.
~ Requests arrive at a rate, without waiting
flows: req:test>queue>engine req:test>queue@.5 req:test>queue@1 res:engine>out@2
set: 2=per second+
== The bend | Numbers | Fine, fine, fine, broken
Raise the rate step by step. For a long time nothing happens. Then, near the limit, the first word suddenly takes seconds. Past the limit the queue **grows without end**.
Run the server at the point where most requests still meet your goal. Requests that meet it, counted per second, are called **goodput**. That is the number to report.
**Trade-off:** Running close to the bend is cheap, and one busy minute breaks your promise. Staying far below is calm and wastes cards. Decide how often in a month you may miss the goal.
* Try it: raise the rate slowly, and find the last rate that keeps 95% of requests within the goal.
+ A goal, written down before the test
add: goal log
flows: req:test>queue>engine res:engine>out>log@1.6 ctl:goal>log@2
assume: The lab uses a queue formula with 32 places, 250 tokens per answer and 20 ms per token.
set: 0=under 1 s+ 2=5 a second 3=95%+
lab: bend
see: latency-4=Why busy servers get slow
== Make it real | Technique | Test with the traffic you will have
Take a sample of **real requests**, without names. Keep the mix: many short questions, some long documents, a few huge ones. One prompt of 30,000 tokens can hold up everyone else.
Warm the server up first. Run each rate for several minutes. Then repeat the best rate for an hour.
* Good to know: we tried this on a small server with two places. With four callers instead of one, the first word came after 435 ms instead of 52. The gap between tokens stayed at 10 ms.
+ Real prompts in place of invented ones
add: real
flows: data:real>test req:test>queue>engine@.8 res:engine>out>log@2.4
== How tests lie | Failure | Five ways to get a beautiful number
**The same prompt** each time: the server keeps it, and reading is free. **All prompts equally long:** no one is ever held up. **An average:** it hides the worst 5%. **A test of 30 seconds:** the queue had no time to grow. **A slow test computer:** you measured yourself.
Write the settings next to every result: model, card, engine version, lengths, rate, duration.
* Good to know: if a result looks too good, change every prompt a little and run it again.
flows: bad:test>queue req:test>queue>engine@.6 res:engine>out>log@2.2
== Recap | Recap | Goal first, then the bend
Choose the goal. Send real requests at a rising rate. Report the highest rate at which almost all of them meet the goal.
* One line: a server is as fast as it is for the unlucky user at your busiest hour.
flows: data:real>test req:test>queue>engine@.8 res:engine>out>log@2.4 ctl:goal>log@3
?? In your test, 50 fake users wait for each answer before asking again. All looks fine. What is hidden? | How fast one answer is written for one user | *What happens when requests come faster than answers | How many tokens the server writes in total | These users slow down together with the server, so a long queue can never form.
?? The first word takes 6 seconds, but the gap between tokens is a steady 15 ms. Where is the problem? | *Before writing starts: the queue or a long prompt | In the writing: the memory of the card is too slow | In the network: the words arrive in the wrong order | Writing is fast. The time is lost while waiting for a place or reading the prompt.
@engines | Engines, NIM and clusters | server | blue | Running models
From a file with weights to a service that a company can run in its own data centre.
level: advanced
metrics: You run / Starts in / Longest pause for others / Copies
learn: What each layer does>2; What an engine decides for you>3; What a packaged container adds>4; How a cluster starts and stops copies>5; When you need a layer above>6
legend: req=request, res=words, job=weights, ctl=control, data=kept text
nodes:
app 0,0 laptop - your app | Sends the same kind of request as to any model service.
router 1,1 yellow split Router~picks a copy | Knows which copy has read which text already.
engine 2,0 lilac gear Engine~batches, streams | vLLM, SGLang or TensorRT-LLM. Decides who gets the GPU in each round.
gpu 4,0 green chip GPU~80 GB | Does the calculating.
files 3,-1 cyl - weights | A folder with numbers. It can do nothing alone.
box 2,2 orange gate Container~engine + settings | The engine with tested settings and one address, in one package.
two 4,2 green chip GPU 2~another copy | A second copy for more users.
cluster 1,-1 blue cloud Kubernetes~keeps it running | Places containers on machines, and restarts them when they fail.
edges: app>engine/A:1-5 app>router router>engine engine<>gpu/A files>engine box>engine box>two/A router>box cluster>engine
== The folder | Problem | "We downloaded the model. Now what?"
A hospital group may not send patient letters to another company. So it picks an open model and downloads it: 16 GB in a folder.
A folder answers no questions. Something has to load it, take requests from 200 doctors at once, stream the words back and survive a crash at night.
* Key idea: the model is the easy part to get. The service around it is what you build or buy.
assume: The hospital group is made up.
add: app files
set: 0=a folder! 1=never! 2=- 3=0!
== The layers | Concept | Four layers, one job each
The **engine** loads the weights and shares the GPU between chats. The **container** packs the engine with its settings. The **cluster** keeps containers alive. A **router** spreads requests over copies.
Begin with the first and add the others when you need them. For ten users, one engine on one machine is enough.
* Good to know: most engines copy the same common style of API. Your app can switch between them and a hosted service with a new address.
+ Engine on a GPU
add: engine gpu
flows: job:files>engine>gpu req:app>engine>gpu@1.8 res:gpu>engine@3.2
set: 0=an engine 1=~2 min 3=1
== The engine | Trade-off | One long prompt can stop everyone
Known engines are **vLLM**, **SGLang** and **TensorRT-LLM**. All of them batch chats, manage the KV cache and have a prefix cache. Choose by three questions. Does it support your model? Your card? And which one wins **your** load test?
They began with different problems. vLLM cut the KV cache into small pages, so that more chats fit. SGLang kept finished text in a tree, for programs that make many calls with the same beginning. Each has since learned from the other, so an old comparison proves little.
They also cut long prompts into pieces, so that other chats can go on between them. Small pieces keep the words flowing. Large pieces finish the prompt sooner.
* Try it: a doctor sends a long file while others are reading their answers. Choose the size of the pieces.
flows: req:app>engine>gpu res:gpu>engine@1.4
assume: The card reads 10,000 prompt tokens a second, and a round of writing takes 20 ms.
set: 2=you choose
lab: chunks
see: loadtest-4=Find the bend for each engine
== The container | Technique | Buy the settings, not only the engine
An engine has dozens of settings, and the wrong ones cost half the speed. A packaged service such as **NVIDIA NIM** puts one engine, tested settings and a common API into **one container**. It looks at the card and picks a profile that fits.
You pay with less freedom, a licence for business use, and rules about drivers and cards.
* Good to know: it still has an engine inside, so everything you learned about memory and batches is true here too.
> docker run --gpus all -p 8000:8000 \
>   -v ~/models:/cache \
>   registry.example/llm-8b:1.2
+ A container with engine and settings
add: box
flows: job:box>engine>gpu req:app>engine>gpu@1.6 res:gpu>engine@3
set: 0=a container+ 2=tested+
== The cluster | Technique | A new copy needs minutes, not seconds
**Kubernetes** starts containers and replaces dead ones. A container asks for a whole GPU, and gets no requests until it says it is **ready**. For a model, ready means that the weights are loaded.
That is slow. So start a new copy when the **queue** begins to grow, not when the processor is hot. The processor is almost idle anyway.
* Try it: see how long a new copy needs, and how many people are waiting by then.
> resources:
>   limits:
>     nvidia.com/gpu: 1
> readinessProbe: # weights are loaded
+ Kubernetes looks after the containers
add: cluster
flows: ctl:cluster>engine job:files>engine>gpu@1
assume: 60 seconds to start the container and 90 to warm up the engine.
set: 1=2 to 10 min!
lab: coldcopy
see: inference-8=Keep warm copies ready
== Above the engines | Trade-off | Many copies need one brain
With eight copies, a normal load balancer sends a chat to any of them. The next message lands on a copy that has never seen the text and must **read it all again**.
A layer such as **NVIDIA Dynamo** sits above the engines. It sends a chat to the copy that still holds its text, can split reading and writing between machines, and changes the number of copies by your goals.
* Good to know: with one model on one GPU, you do not need it. The engine is enough.
+ A router that knows who has read what
add: router two
flows: req:app>router>engine>gpu req:app>router>box>two@1.2 res:gpu>engine@2.6
set: 0=a cluster 3=8+
see: newserve-2=Split reading and writing
== Recap | Recap | Engine, container, cluster, router
Each layer solves one problem: sharing the GPU, packing the settings, staying alive, spreading the load. Add a layer when you have its problem.
* One line: start with one engine and a load test, and let the numbers ask for more.
flows: req:app>router>engine>gpu job:files>engine@.6 ctl:cluster>engine@1.4 res:gpu>engine@2.6
?? Your app gets five times the load at 9:00 each morning. New copies need six minutes. What works? | Start new copies when the processor load goes above 80% | *Start them before 9:00, or keep some ready all day | Give each container a larger share of one GPU | By the time you notice the load, six minutes are too long. A daily peak is known in advance.
?? You have one GPU, one model and 30 users. A colleague wants to add a multi-node serving layer. What do you say? | Yes, since the engine cannot batch chats alone | Yes, since containers need a router above them | *Not yet, since a single engine can handle this | The layer above solves problems of many copies. Here there is one, and the engine already shares it.
@kvtiers | When the KV cache leaves the GPU | cloud | blue | Running models
A student comes back after ten minutes. Must the model read the whole lesson again?
level: advanced
metrics: First word after a break / A quiet chat survives / Read again / Schools kept apart
learn: How a beginning is found again>2; How long a store really keeps something>3; When loading beats reading again>4; What a shared store costs you>5; How a fast answer gives a secret away>6
legend: req=message, data=KV cache, res=words, ctl=who has it, bad=thrown out
nodes:
stud 0,0 laptop - students | They read a text for ten minutes, then they answer.
router 1,1 orange split Router~who has it? | Sends a chat to the engine that still holds its KV cache.
ea 2,0 yellow chip Engine A~70B model | Reads 8,000 tokens a second.
gpu 3,-1 cylb - GPU memory | 58 GB are free for KV cache. Very fast, very small.
ram 3,1 cyl - CPU memory | 500 GB in the same server. About 25 GB a second to the GPU.
eb 2,2 yellow chip Engine B~same model | A second copy. It has never seen this chat.
disk 4,2 cyl - shared disk | 2,000 GB that both engines can read. About 5 GB a second.
edges: stud<>router router<>ea ea<>gpu gpu<>ram/A ram<>disk router<>eb eb<>disk/A
== Ten minutes | Problem | The student came back, the memory was gone
A language school runs a tutor on its own GPUs. A student gets a text, reads it for ten minutes and answers. The first word now takes **1.5 seconds**. The model reads 12,000 tokens again that it had already read.
Nobody made a mistake. The GPU needed the room for others, and this chat had been quiet for the longest time.
* Key idea: the KV cache is still worth something after the answer. The question is where to keep it while nobody needs it.
assume: The school is made up. A 70B model needs 320 KB of KV cache for each token, so this chat takes nearly 4 GB.
add: stud router ea gpu
flows: req:stud>router>ea bad:gpu>ea@1.4 res:ea>router>stud@2.8
set: 0=1.5 s! 1=1 minute! 2=12,000 tokens! 3=no!
== In blocks | Concept | A chain, where each block knows the one before
The engine cuts the KV cache into **blocks** of a fixed size, for example 16 tokens. Each block gets a name. The name is calculated from its own tokens **and the name of the block before it**. So the same name means: the same text, from the very first word.
A new request looks for its blocks from the left, and stops at the first one that is missing. One change near the front loses everything behind it. A block that is only half full is not kept.
* Try it: move the change to the front. Then compare small and large blocks.
flows: req:stud>router>ea ctl:ea>gpu@1.2 data:gpu>ea@2 res:ea>router>stud@2.8
lab: chainbreak
see: spend-3=The same rule at a model service
== How long? | Numbers | New text pushes old text out
A store has no clock. It keeps a block until **new blocks need the room**, and the one that was quiet for the longest time goes first. So the time is the size of the store, divided by what arrives each second.
At 3,000 new tokens a second, about 1 GB arrives every second. The GPU keeps a quiet chat for one minute. CPU memory keeps it for eight. The student needs **ten**.
* Try it: find a store that is large enough. Then double the traffic, as it happens at six in the evening.
> 3,000 * 320 KB = ~1 GB a second
>  58 GB: about 1 minute
> 500 GB: about 8 minutes
assume: All of the free memory is counted. Chats that are running need a part of it, so the real time is shorter.
add: ram disk
flows: data:ea>gpu data:gpu>ram@.8 data:ram>disk@1.6 bad:gpu>ram@2.4
set: 1=8 to 34 minutes
lab: survive
see: settings-4=What an engine does when memory is full
== Load or read | Trade-off | A slow store is worse than none
Loading has a rival: the GPU can simply **read the text again**. That takes 1.5 seconds here. From CPU memory, nearly 4 GB arrive in 0.2 seconds. From a disk with 5 GB a second it takes 0.8. Over a network with 1.25 GB a second it takes three seconds, and that is worse than doing nothing.
The line between them does not depend on the length of the chat. It is the KV cache of one token, multiplied by the tokens read in a second.
* Good to know: loading also leaves the GPU free for other people. So if both take the same time, load.
> 320 KB * 8,000 a second
>   = 2.6 GB a second
flows: data:ram>gpu>ea data:disk>ram>gpu>ea@1.4 res:ea>router>stud@3.4
set: 0=0.3 s+ 2=only the new text+
assume: Both speeds are typical values. Measure your own before you buy anything.
lab: loadread
see: newserve-3=Move it between two GPUs
== Two engines | Solution | First send the chat home, then share
With two engines, the next message may land on the one that never saw the chat. The cheap repair is the **router**: it knows who holds which blocks and sends the student there. Nothing has to move.
A **shared store** helps when that engine is full, was restarted or is new. But it is one more system to run. It must be fast, somebody must clean it, and it holds the texts of your customers in another form. Treat it like their data.
* Good to know: KV cache fits only the model that made it. After a new version the whole store is worthless, so plan for a slow first hour.
+ Router that knows who holds what
+ One store for both engines
add: eb
flows: ctl:ea>router req:stud>router>ea@.8 req:stud>router>eb@2 data:disk>eb@2.8
set: 1=34 minutes+
see: inference-6=A router that knows the prefix
== The quick answer | Failure | 0.3 seconds can give a secret away
Two schools use your server. Someone at school A sends a guessed text and measures the time. A quick first word means: **somebody has sent this beginning before**. With patience they find out what school B is working on. In 2024, seven model services were found to share their cache between all customers.
The repair is a **salt**: a secret value for each school that goes into the name of the first block. The same text now has another name for each school. The price: your own rules are stored once for each of them.
* Key idea: whoever shares a cache can see a little of what the others do. Decide who belongs together.
> salt per  still shared
> nobody    everything, spy too
> school    lessons in the school
> student   only the own chat
flows: req:stud>router>ea ctl:ea>gpu@1 bad:gpu>ea@1.8
set: 3=yes+
see: tenants-3=Other walls between customers
== Recap | Recap | Name it, size it, time it, wall it off
Blocks form a chain, so the front decides. Size divided by inflow tells you how long a chat survives. Load only from a store that is faster than reading. Send chats home before you share, and give each customer a salt.
* One line: do two divisions before you buy memory. They take five minutes and answer most of it.
flows: req:stud>router>ea data:disk>ram>gpu>ea@1 res:ea>router>stud@2.8
?? A store has 2,000 GB, and 2 GB of new KV cache arrive every second. How long does a quiet chat stay? | About an hour, if that is set | *About 17 minutes | About 34 minutes | 2,000 / 2 = 1,000 seconds. No setting makes it longer. Only more room or less traffic does.
?? Reading makes 2.6 GB of KV cache a second, and your network brings 1 GB a second. You want a quick first word. What do you do? | Load it, because stored work is faster | Load only the long chats, which gain most | *Read it again, whatever the length | Each token arrives later than the GPU could work it out. A longer chat only makes the loss larger.
?? You give each student a salt of their own. What gets worse? | Students can see more of each other | *The same lesson is read again for each one | Chats survive for a shorter time after a break | Nobody can spy now. But the lesson has another name for each student, so nobody profits from the others.
@manygpu | One model on many GPUs | split | pink | Running models
What to do when the model does not fit, and what the connections between cards cost.
level: advanced
metrics: Weights per card / Talks per token / Slowest part / A failure costs
learn: Three ways to split>2; What splitting inside a layer costs>3; When to split by layers>4; How experts change it>5; Why training must expect failure>6
legend: req=tokens, data=partial results, res=next token, job=saved state, bad=failure
nodes:
in 1,-1 docs - tokens | The text so far.
a 2,-2 green chip GPU 1~a slice | Holds one slice of every layer.
b 2,0 green chip GPU 2~a slice | Holds another slice of every layer.
c 4,-2 lilac chip GPU 3~later layers | Holds the second half of the layers.
d 4,0 lilac chip GPU 4~later layers | Holds the second half of the layers.
link 3,-1 orange split Fast link~in one server | Connects the cards in one server. Much faster than a network.
out 5,-1 orange chat Next token~result | Appears when the last layer is done.
save 3,1 cyl - checkpoints | A full copy of the training state, saved now and then.
edges: in>a/B in>b a<>link b<>link link<>c link<>d b>d/A:4-5 d>out c>out b>save:6- d>save:6-
== Too big | Problem | 405 GB on a card with 80
A bank wants to run a model with 405 billion weights inside its own walls. At one byte each, that is 405 GB. Each of its cards has room for about 70 GB of weights.
No setting fixes this. The model has to be **cut into parts**, and the parts have to talk to each other for every single token.
* Key idea: the hard part is not the cutting. It is the talking.
assume: The bank is made up.
add: in b
flows: bad:in>b
set: 0=405 GB! 1=- 2=- 3=-
== Three ways | Concept | Copy it, slice it, or stack it
**Copies:** each card has the whole model and serves other users. **Slices**, or tensor parallelism: each layer is cut, and all cards work on it together. **Stages**, or pipeline parallelism: the first card has the first layers, the next card the rest.
Copies need no talking, but the model must fit. Slices make each token faster. Stages only make it fit.
* Try it: a model of 140 GB on cards with 80 GB. Which ways work at all?
add: a link c d out
drop: save
flows: req:in>a req:in>b data:a>link>c@1 data:b>link>d@1 res:d>out@2.4
set: 0=51 GB+
lab: cutways
== Slices | Numbers | 252 meetings for one token
When a layer is sliced, every card has only a part of the result. After each half of a layer they must **add their parts together** and share the sum. With 126 layers, that is 252 times per token.
Each meeting is small and must be quick. Inside one server, the cards have their own fast link. Over a normal network, they would wait more than they work.
* Try it: move the same slices from one server to a network.
flows: req:in>a req:in>b data:a>link>b@.9 data:b>link>a@.9 data:a>link>c@2 data:b>link>d@2 res:d>out@3.4
assume: Lists of 16,384 numbers at 2 bytes, and 15 ms of calculation per token over 8 cards. Real systems combine and overlap these steps.
set: 1=252! 2=the link
lab: linkwait
== Stages | Trade-off | Fewer meetings, more waiting
Split by layers when you must leave the server. The first machine works through its layers and sends **one** result to the next. That is one meeting, not 252.
But for a single chat, the second machine waits while the first one works. It only pays if there are enough chats to keep **every stage busy**.
* Good to know: a common plan is slices inside a server and stages between servers.
~ Slices inside, stages between
flows: req:in>b data:b>d@.8 res:d>out@1.6 req:in>b@.9 data:b>d@1.7 res:d>out@2.5
set: 1=1+ 2=idle stages
== Experts | Concept | Spread the experts, watch the popular one
Many large models have hundreds of small **experts**, and each token uses a few. The experts can live on different cards, so each token visits only some of them.
Now the load depends on the text. If all users ask for code, the card with the code experts is full and the others wait. Copy the popular experts to more cards.
* Good to know: experts save calculation, not memory. All of them must be loaded somewhere.
flows: req:in>b data:b>link>c@.8 data:b>link>d@.8 res:d>out@2.2
see: newserve-4=How experts work
== Training | Failure | With 16,000 cards, something is always broken
Training needs more memory than serving: weights, their changes, and notes of the optimizer. All of it is **split over the cards**, and one dead card stops everyone.
If each card fails once in five years, then among 16,384 cards one fails about every three hours. So the state is saved often. Saving costs time, and saving too rarely loses work.
* Try it: find the best time between two saves for 8 cards, then for 16,384.
+ Checkpoints
add: save
flows: data:a>link>b job:b>save@1 job:d>save@1 bad:a>link@2.4
assume: One failure in 5 years per card, 3 minutes to save and 10 minutes to restart.
set: 2=the slowest card 3=work since the save!
lab: saves
see: longrun-3=Agents save their state too
== Recap | Recap | Cut it so that it talks less
Copy if it fits. Slice inside a server, where talking is fast. Use stages between servers. Expect failures and save often.
* One line: the more cards you use, the more the connection between them is your computer.
flows: req:in>a req:in>b data:a>link>c@1 data:b>link>d@1 res:d>out@2.4
?? The model fits on one card, and you have four cards and many users. What is the best plan? | Slice each layer over all four cards | *Run four copies and spread the users | Put a quarter of the layers on each card | If it fits, copies serve four times as many users, and the cards never have to wait for each other.
?? You slice a model over two servers with a normal network. Each token is now ten times slower. Why? | The cards of two servers calculate at different speeds | The network has too little space for the weights | *The cards must wait for each other hundreds of times | The weights do not move. The partial results do, twice per layer, and each trip costs waiting time.
*/});

// Labs
{
const WEIGHTS = { b8: ['8B, 2 bytes', 16], q8: ['8B, half a byte', 4.5], b70: ['70B, 1 byte', 70] };
const CARDS = { desk: ['Desktop, 24 GB', 24, 1], big: ['80 GB', 80, 3.35], new: ['141 GB', 141, 4.8] };
const roundMs = (b, ctx) => { const kv = ctx * 1024 * 144 * 1024 / 1e9; return { fetch: (16 + b * kv) / 3350 * 1000, calc: b * 16e9 / 500e12 * 1000, room: Math.floor((72 - 16) / kv) }; };
const waitChance = (c, a) => { let term = 1, sum = 1; for (let k = 1; k < c; k++) { term *= a / k; sum += term; } const last = term * a / c / (1 - a / c); return last / (sum + last); };
const PLACES = 32, HOLD = 5.2, READ = .2;
const loadAt = r => { const cap = PLACES / HOLD; if (r >= cap) return { cap, p95: READ + (r - cap) / cap * 600, ok: 0 }; const c = waitChance(PLACES, r * HOLD), left = cap - r; return { cap, p95: READ + Math.max(0, Math.log(c / .05) / left), ok: 1 - c * Math.exp(-left * (1 - READ)) }; };
const CUTS = { copy: ['Copies', g => 140, 'none', 'same', 'Does not fit. Each card would need the whole 140 GB.'], slice: ['Slices', g => 140 / g, 'twice per layer', 'faster', 'Fits, and each token gets faster. The cards need a fast link.'], stage: ['Stages', g => 140 / g, 'once per stage', 'not faster', 'Fits. One chat is not faster, but many chats keep all cards busy.'] };
const WIRES = { in: ['In one server', 450, 3], fast: ['400 Gbit/s network', 50, 10], slow: ['25 Gbit/s network', 3.1, 50] };
// The CPU, search budgets, and tests of tests
const WAITS = { none: ['Stop, plan, go', (g, c) => g + c], many: ['Plan 8 rounds at once', (g, c) => g + c / 8], side: ['Plan while it works', (g, c) => Math.max(g, c)] };
// When the KV cache leaves the GPU
const KV_BYTES = 320 * 1024;
const CHAT_PARTS = [['Rules', 1000], ['Lesson text', 8000], ['Chat so far', 3000]];
const KV_STORES = { gpu: ['GPU only', 58], ram: ['+ CPU memory', 500], disk: ['+ disk', 2000], big: ['+ large disk', 7000] };
const LOADERS = { ram: ['CPU memory', 25, .005], disk: ['Disk', 5, .02], net: ['Network, 10 Gbit/s', 1.25, .03], far: ['Object store', .5, .15] };
const READERS = { big: ['70B', 320, 8000], small: ['8B', 128, 25000] };
const span = s => s < 100 ? num(s) + ' s' : s < 5400 ? num(s / 60) + ' minutes' : num(s / 3600, 1) + ' hours';
// What the card carries, what it calculates, and how fewer bits or guesses change that.
const NOISY = [.31, -.22, .12, .4, .18, -.35, .27, 0, -.15, .09, .38, -.28];
const roundAll = ({ b, loud, own }) => {
  const xs = NOISY.map((v, i) => i === 7 ? loud : v), top = 2 ** (b - 1) - 1, near = i => own ? xs.slice(i - i % 4, i - i % 4 + 4) : xs;
  return xs.map((v, i) => { const step = Math.max(...near(i).map(Math.abs)) / top; return [v, Math.round(v / step) * step + 0]; });
};
const BITS = { full: ['16 bits', 16, 1], w4: ['4-bit weights', 4, 1], fp8: ['8 bits, all', 8, 2] };
const bitsTime = (k, { c, p }) => { const [, gb, fast] = BITS[k]; return p * .032 / fast + 300 * (gb / c + p * 147456 / 1e9) / 3.35; };
const guessGain = (k, p, d) => (1 - p ** (k + 1)) / (1 - p) / (1 + k * d);

Object.assign(LABS, {
  ceiling: { title: 'How fast can one chat be?', init: { m: 'b8', c: 'big' }, ui: [pick('m', 'Model', WEIGHTS), pick('c', 'Card', CARDS)],
    out: s => { const w = WEIGHTS[s.m][1], [, gb, bw] = CARDS[s.c], ok = w < gb * .9; return bar('Weights in memory', w / gb * 100, `${num(w, 1)} of ${gb} GB`, ok ? 'g' : 'bad') + figs(ok ? [['One trip of the weights', num(w / bw, 1) + ' ms', 'o'], ['One chat, at most', num(bw * 1000 / w) + ' tokens/s', 'g'], ['Free for chats', num(gb * .9 - w) + ' GB']] : [['One chat, at most', 'does not run', 'bad']]) + say(!ok ? 'Use fewer bytes per weight, a larger card, or several cards.' : s.m === 'q8' ? 'A quarter of the bytes, so more than three times the speed. Test whether the answers are still good enough.' : 'A person reads about 5 words a second. One user does not need this speed. An agent does.'); } },
  roofline: { title: 'Add more chats to each trip', init: { b: 1, ctx: 4 }, ui: [range('b', 'Chats in each round', 1, 128, 1), range('ctx', 'Length of each chat', 1, 16, 1, v => v + 'K tokens')],
    out: s => { const r = roundMs(s.b, s.ctx), ms = Math.max(r.fetch, r.calc), fits = s.b <= r.room, all = s.b / ms * 1000; return bar('Fetching', r.fetch / 60 * 100, num(r.fetch, 1) + ' ms', 'o') + bar('Calculating', r.calc / 60 * 100, num(r.calc, 1) + ' ms', 'g') + figs(fits ? [['Each user gets', num(1000 / ms) + '/s'], ['All together', num(all) + ' tokens/s', 'g'], ['Room for', num(r.room) + ' chats']] : [['Room for', num(r.room) + ' chats', 'bad'], ['Waiting in line', num(s.b - r.room), 'bad']]) + say(!fits ? 'The memory is full. More chats have to wait, however fast the card is.' : s.b < 4 ? 'The trip of the weights costs almost everything, and few chats share it.' : `${num(all / (1000 / roundMs(1, s.ctx).fetch))} times the output of one chat, from the same card.`, fits ? '' : 'bad'); } },
  clocks: { title: 'Build an answer', init: { f: .5, g: 20, n: 300 }, ui: [range('f', 'First word after', .1, 5, .1, v => num(v, 1) + ' s'), range('g', 'Gap between tokens', 5, 150, 5, v => v + ' ms'), range('n', 'Tokens in the answer', 50, 1500, 50)],
    out: s => { const w = (s.n - 1) * s.g / 1000, t = s.f + w; return bar('Waiting', s.f / t * 100, secs(s.f), 'o') + bar('Writing', w / t * 100, secs(w), 'g') + figs([['Whole answer', secs(t)], ['Words a second', num(1000 / s.g * .75, 1), 1000 / s.g * .75 > 5 ? 'g' : 'bad']]) + say(1000 / s.g * .75 < 5 ? 'Slower than most people read. The gap is what they will notice.' : s.f > 2 ? 'Fast writing, slow start. The user thinks that nothing is happening.' : w > 20 ? 'It starts well, but the end takes long. Fine for reading, bad for a program that needs the whole answer.' : 'Quick to start, and faster than a person can read.', 1000 / s.g * .75 < 5 || s.f > 2 ? 'warn' : ''); } },
  bend: { title: 'Raise the rate until it breaks', init: { r: 3 }, ui: [range('r', 'Requests per second', 1, 8, .1, v => num(v, 1))],
    out: s => { const now = loadAt(s.r), X = r => 24 + (r - 1) * 40, Y = v => 160 - Math.min(5, v) * 28, high = r => Y(r >= now.cap ? 5 : loadAt(r).p95), line = Array.from({ length: 71 }, (_, i) => 1 + i / 10).map(r => `${X(r).toFixed(1)},${high(r).toFixed(1)}`).join(' '), over = s.r >= now.cap; return plot(`<line class="zero" x1="20" x2="308" y1="${Y(1)}" y2="${Y(1)}"/><polyline class="ln" points="${line}"/><circle class="dot" cx="${X(s.r)}" cy="${high(s.r)}" r="7"/><text x="64" y="${Y(1) - 6}">goal: 1 s</text><text x="240" y="176">requests per second</text>`, 182) + figs([['First word, slowest 5%', over ? 'grows without end' : secs(now.p95), now.p95 <= 1 ? 'g' : 'bad'], ['Within the goal', num(now.ok * 100, 1) + '%', now.ok >= .95 ? 'g' : 'bad'], ['Goodput', num(s.r * now.ok, 1) + ' a second', 'o']]) + verdict(now.ok >= .95, `Fine. The server is ${num(s.r / now.cap * 100)}% busy.`, over ? 'More comes in than goes out. After ten minutes the queue is ' + num(Math.max(1, now.p95 / 60), 1) + ' minutes long.' : 'Past the bend. Add a copy, or accept fewer requests.'); } },
  chunks: { title: 'Cut the long prompt', init: { b: '2048', p: 16 }, ui: [seg('b', 'Largest piece per round', [['512', '512'], ['2048', '2,048'], ['8192', '8,192'], ['99999', 'no cutting']]), range('p', 'The long prompt', 2, 32, 2, v => v + 'K tokens')],
    out: s => { const n = s.p * 1000, b = Math.min(n, +s.b), k = Math.ceil(n / b), step = .02 + b / 10000, first = k * .02 + n / 10000; return bar('Pause for all the others', step / 3.2 * 100, secs(step), step > .3 ? 'bad' : 'g') + bar('First word for the long prompt', first / 4.5 * 100, secs(first), 'o') + figs([['Rounds needed', num(k)], ['Normal gap', '20 ms']]) + say(step > .3 ? 'Everyone else sees their text freeze. One user slows down all the others.' : first > n / 10000 * 1.3 ? 'The words keep flowing for the others. The long prompt pays with a later start.' : 'A fair middle. Short pauses, and the long prompt starts almost as early.', step > .3 ? 'bad' : 'good'); } },
  coldcopy: { title: 'How long until the new copy helps?', init: { gb: '70', sp: '1', r: 5 }, ui: [seg('gb', 'Weights', [['16', '16 GB'], ['70', '70 GB'], ['405', '405 GB']]), seg('sp', 'Loaded from', [['.5', 'internet, 0.5 GB/s'], ['1', 'shared disk, 1 GB/s'], ['5', 'local disk, 5 GB/s']]), range('r', 'Requests too many, per second', 1, 20, 1)],
    out: s => { const load = +s.gb / +s.sp, t = 150 + load; return bar('Start and warm-up', 150 / t * 100, '150 s', '') + bar('Loading the weights', load / t * 100, num(load) + ' s', 'o') + figs([['Ready after', num(t / 60, 1) + ' min', t < 240 ? 'g' : 'bad'], ['People waiting by then', num(t * s.r), 'bad']]) + say(load > 150 ? 'Loading is the largest part. Keep the weights on a disk inside the machine.' : 'Now the start itself is the largest part. Keep one warm copy, or start before the peak.'); } },
  cutways: { title: '140 GB on cards with 80 GB', init: { w: 'copy', g: '2' }, ui: [pick('w', 'Way to split', CUTS), seg('g', 'Cards', [['2', '2'], ['4', '4'], ['8', '8']])],
    out: s => { const [, f, talk, speed, why] = CUTS[s.w], gb = f(+s.g), ok = gb <= 72; return bar('Weights on each card', gb / 140 * 100, num(gb) + ' GB', ok ? 'g' : 'bad') + figs([['Fits', ok ? 'yes' : 'no', ok ? 'g' : 'bad'], ['The cards talk', talk], ['Each token is', speed]]) + say(gb === 70 ? why + ' With 70 of 80 GB used, there is little room for chats. Take 4 cards.' : why, ok ? '' : 'bad'); } },
  linkwait: { title: 'Working or waiting?', init: { l: 'in', b: 16 }, ui: [pick('l', 'Connection', WIRES), range('b', 'Chats in each round', 1, 128, 1)],
    out: s => { const [, gb, us] = WIRES[s.l], ms = 252 * (us / 1000 + s.b * 16384 * 2 / (gb * 1e9) * 1000), t = ms + 15; return bar('Calculating', 15 / t * 100, '15 ms', 'g') + bar('Talking', ms / t * 100, num(ms, 1) + ' ms', ms > 15 ? 'bad' : 'o') + figs([['Time per token', num(t, 1) + ' ms'], ['Share spent waiting', num(ms / t * 100) + '%', ms > 7 ? 'bad' : 'g']]) + verdict(ms < 7, 'The cards work most of the time.', ms > 15 ? 'They wait more than they work. Keep slices inside one server, and use stages between servers.' : 'It works, but a large part is lost. Few chats or a faster link would help.'); } },
  saves: { title: 'How often do you save?', init: { n: '16384', t: 120 }, ui: [seg('n', 'Cards', [['8', '8'], ['1024', '1,024'], ['16384', '16,384']]), range('t', 'Minutes between saves', 5, 240, 5)],
    out: s => { const m = 5 * 365 * 24 * 60 / +s.n, save = 3 / s.t, lost = s.t / 2 / m, back = 10 / m, use = Math.max(0, 1 - save - lost - back), best = Math.sqrt(6 * m), good = Math.abs(use - (1 - 3 / Math.min(240, best) - Math.min(240, best) / 2 / m - back)) < .02; return bar('Useful training', use * 100, num(use * 100, 1) + '%', use > .75 ? 'g' : 'bad') + bar('Saving', save * 100, num(save * 100, 1) + '%', 'o') + bar('Work lost in failures', (lost + back) * 100, num((lost + back) * 100, 1) + '%', 'bad') + figs([['A failure every', m > 2880 ? num(m / 1440) + ' days' : num(m / 60, 1) + ' hours']]) + verdict(good, 'Close to the best you can do here.', s.t > best ? 'Too rare. Each failure throws away too much work.' : 'Too often. You spend the time on saving.'); } },
  gpuwait: { title: 'How long does the GPU wait?', init: { m: '8', c: 64, how: 'none' }, ui: [seg('m', 'Model', [['8', 'Small, 8 ms a round'], ['40', 'Large, 40 ms a round']]), range('c', 'Chats in each round', 8, 256, 8), pick('how', 'Planning', WAITS)],
    out: s => { const g = +s.m, c = 1 + s.c * .05, t = WAITS[s.how][1](g, c), use = g / t, all = s.c / t * 1000; return bar('GPU works', use * 100, num(use * 100) + '%', use > .85 ? 'g' : 'bad') + figs([['Planning', num(c, 1) + ' ms'], ['One round takes', num(t, 1) + ' ms'], ['Tokens per second', num(all), 'o']]) + say(use > .85 ? (s.how === 'none' ? 'The model is so large that the planning hardly matters.' : 'The card is busy almost all of the time. Now a faster card would help.') : s.how === 'side' ? 'Now the planning takes longer than the round itself. This is the point where a faster language pays.' : `You pay for a whole card and use ${num(use * 100)}% of it. A second card would wait just as long.`, use > .85 ? 'good' : 'bad'); } },
  chainbreak: { title: 'What is lost after one change?', init: { at: 9000, b: '16' }, ui: [range('at', 'First changed token', 0, 12000, 100, v => v === 12000 ? 'none, only new text' : num(v)), seg('b', 'Tokens in one block', [['16', '16'], ['256', '256'], ['1024', '1,024']])],
    out: s => { const kept = Math.floor(s.at / s.b) * s.b, cells = 60, size = 12000 / cells; let from = 0; return plot(Array.from({ length: cells }, (_, i) => `<rect x="${6 + i % 15 * 20.6}" y="${6 + Math.floor(i / 15) * 24}" width="17" height="20" rx="3" class="${(i + 1) * size <= kept ? 'bandf' : 'lost'}"/>`).join(''), 104) + CHAT_PARTS.map(([l, n]) => { const k = Math.max(0, Math.min(n, kept - from)); from += n; return bar(l, share(k, n), k === n ? 'found' : k ? 'partly' : 'read again', 'g'); }).join('') + figs([['Found again', num(kept), kept > 8000 ? 'g' : 'bad'], ['Read again', num(12000 - kept)], ['First word after', secs(.1 + (12000 - kept) / 8000)]]) + say(kept === 0 ? 'The first block is different, so no block after it has the same name. A date in the first line is enough for this.' : s.at - kept > 200 ? `Large blocks waste a little: ${num(s.at - kept)} equal tokens are lost, because their block was not full or not equal to the end.` : kept < 9000 ? 'Everything behind the change is lost, although most of it is the same text.' : s.at === 12000 ? 'No old text is read again, only the new question. This is what a chat should look like.' : 'Only the end is read again. Close to what a chat should look like.', kept < 1000 ? 'bad' : ''); } },
  survive: { title: 'Is the chat still there?', init: { t: 3000, w: 'gpu', m: 10 }, ui: [range('t', 'New tokens each second', 500, 12000, 500), pick('w', 'Store', KV_STORES), range('m', 'The student comes back after', 1, 60, 1, v => v + ' min')],
    out: s => { const gb = KV_STORES[s.w][1], flow = s.t * KV_BYTES / 1e9, life = gb / flow, need = flow * s.m * 60, ok = life >= s.m * 60; return bar('The chat stays for', share(life, Math.max(life, s.m * 60)), span(life), ok ? 'g' : 'bad') + bar('The student is away for', share(s.m * 60, Math.max(life, s.m * 60)), span(s.m * 60), 'l') + figs([['Arrives each second', num(flow, 1) + ' GB'], ['Size of the store', num(gb) + ' GB'], ['You would need', num(need) + ' GB', ok ? 'g' : 'bad']]) + verdict(ok, 'Still there. Now double the traffic and look again.', gb < 100 ? 'Gone long ago. GPU memory is a workbench, not a cupboard.' : 'Not enough. You need more room, less traffic for each engine, or students who read faster.'); } },
  loadread: { title: 'Load it, or read it again?', init: { f: 'ram', m: 'big', n: 12 }, ui: [pick('f', 'Load from', LOADERS), pick('m', 'Model', READERS), range('n', 'Length of the chat', 1, 64, 1, v => v + 'K tokens')],
    out: s => { const [, speed, wait] = LOADERS[s.f], [, kb, read] = READERS[s.m], tok = s.n * 1000, load = wait + tok * kb * 1024 / 1e9 / speed, again = tok / read, line = kb * 1024 * read / 1e9, top = Math.max(load, again); return bar(`Load ${num(tok * kb * 1024 / 1e9, 1)} GB`, share(load, top), secs(load), load < again ? 'g' : 'bad') + bar('Read it again', share(again, top), secs(again), 'l') + figs([['This store', num(speed, 2) + ' GB a second'], ['It must be faster than', num(line, 1) + ' GB a second', speed > line ? 'g' : 'bad']]) + verdict(load < again, `Loading wins by ${secs(again - load)}. And the GPU is free for others in the meantime.`, speed > line ? 'The store is fast enough, but this chat is so short that the start of the transfer eats the gain.' : 'Reading again is quicker, and a longer chat makes it worse. The length does not decide, the speed does.'); } },
  scoretable: { title: 'How large is the table?', init: { n: 14, k: 'plain' }, ui: [range('n', 'Length of the text', 11, 17, 1, v => num(2 ** v) + ' tokens'), seg('k', 'Kernel', [['plain', 'Plain'], ['flash', 'FlashAttention']])],
    out: s => { const t = 2 ** s.n, table = s.k === 'plain' ? t * t * 2 * 32 / 2 ** 30 : 0, kv = t * 128 / 2 ** 20, ok = table + kv <= 60; return bar('Score table', share(table, 60), s.k === 'plain' ? num(table, 2) + ' GB' : 'not stored', ok ? 'g' : 'bad') + bar('KV cache of this chat', share(kv, 60), num(kv, 2) + ' GB', 'l') + figs([['Pairs to calculate', short(t * t)], ['Fits in 60 GB', ok ? 'yes' : 'no', ok ? 'g' : 'bad']]) + say(!ok ? 'Out of memory, for numbers that are thrown away after this layer.' : s.k === 'flash' ? 'The table is gone. The pairs still have to be calculated, and the KV cache is as large as before.' : 'It fits. One step longer, and the table is four times as large.', ok ? '' : 'bad'); } },
  kernelshare: { title: 'Is this kernel worth a month?', init: { p: 8, x: 5 }, ui: [range('p', 'Its share of the round', 2, 90, 2, v => v + '%'), range('x', 'Yours is faster by', 2, 20, 1, v => v + ' times')],
    out: s => { const left = 100 - s.p + s.p / s.x; return bar('Before', 100, '100%') + bar('After', left, num(left, 1) + '%', 'g') + figs([['The whole round is', num(100 / left, 2) + ' times as fast', left < 80 ? 'g' : 'bad'], ['Even with a perfect kernel', num(100 / (100 - s.p), 2) + ' times']]) + say(left >= 80 ? 'Nobody will notice. Look for a larger share on the timeline.' : 'Now it is worth asking whether a library already has it.', left < 80 ? '' : 'bad'); } },
  roundgrid: { title: 'Twelve weights on a grid', init: { b: 4, loud: 16, own: false }, ui: [range('b', 'Bits', 3, 8, 1), range('loud', 'The loud weight', .4, 16, .2, v => num(v, 1)), toggle('own', 'One scale for each group of four')],
    out: s => { const r = roundAll(s), gone = r.filter(([v, q]) => v && !q).length; return `<div class="guess">${r.map(([v, q]) => `<span style="opacity:${q ? 1 : .4}">${num(q, 2)}<em>${num(v, 2)}</em></span>`).join('')}</div>` + figs([['Weights that became zero', `${gone} of 12`, gone > 3 ? 'bad' : 'g'], ['Lines in the grid', num(2 ** s.b - 1)]]) + say(gone > 6 ? 'One loud number has silenced the others.' : s.own ? 'The loud number spoils its own group only. This costs one more scale for each group.' : 'Large: after rounding. Small: before.', gone > 6 ? 'bad' : ''); } },
  bitsmix: { title: 'Which version is faster?', init: { c: 1, p: 2000 }, ui: [range('c', 'Chats in each round', 1, 64, 1), range('p', 'Length of the prompt', 500, 8000, 500, v => num(v) + ' tokens')],
    out: s => { const all = Object.keys(BITS).map(k => [k, bitsTime(k, s)]), top = Math.max(...all.map(x => x[1])), win = all.reduce((a, b) => b[1] < a[1] ? b : a)[0]; return all.map(([k, t]) => bar(BITS[k][0], share(t, top), num(t) + ' ms', k === win ? 'g' : '')).join('') + say('Time on the card for each request, reading and writing together.') + say(win === 'w4' ? 'Few chats share each trip, so carrying the weights is the largest part. The smallest weights win.' : 'Many chats share each trip. Now reading the prompts is the large part, and only faster calculation helps.'); } },
  specgain: { title: 'How many guesses?', init: { k: 4, p: 80, d: 5 }, ui: [range('k', 'Guesses in each round', 0, 12, 1), range('p', 'Chance that a guess is right', 20, 95, 5, v => v + '%'), range('d', 'Time for one guess', 1, 40, 1, v => v + '% of a round')],
    out: s => { const p = s.p / 100, d = s.d / 100, g = guessGain(s.k, p, d), best = Array.from({ length: 13 }, (_, k) => k).reduce((a, k) => guessGain(k, p, d) > guessGain(a, p, d) ? k : a, 0); return bar('Without guesses', 20, '1 times') + bar('With guesses', g * 20, num(g, 2) + ' times', g > 1 ? 'g' : 'bad') + figs([['Tokens per round', num(g * (1 + s.k * d), 1)], ['A round takes', num(1 + s.k * d, 2) + ' times as long'], ['Best number here', best, best === s.k ? 'g' : 'o']]) + say(!best ? 'Here guessing never pays. The draft is too slow or too often wrong.' : s.k > best ? 'The last guesses are hardly ever used, and you wait for each of them.' : s.k < best ? 'There is still something to win with more guesses.' : 'This is the best number for this text and this draft.', g < 1 ? 'bad' : ''); } },
  specload: { title: 'Guess on a full server', init: { c: 1, k: 4 }, ui: [range('c', 'Chats at once', 1, 160, 1), range('k', 'Guesses in each round', 1, 8, 1)],
    out: s => { const plain = Math.max(40, s.c * .4), round = Math.max(40, s.c * (s.k + 1) * .4) + s.k * 2, tok = (1 - .8 ** (s.k + 1)) / .2, a = 1000 / plain, b = 1000 * tok / round, top = Math.max(a, b), good = b > a; return bar('Each chat, no guesses', share(a, top), num(a, 1) + '/s', good ? '' : 'g') + bar('Each chat, guesses', share(b, top), num(b, 1) + '/s', good ? 'g' : 'bad') + figs([['Calculator in use', num(Math.min(100, s.c * (s.k + 1))) + '%'], ['Guessing makes it', good ? num(b / a, 1) + ' times faster' : num(a / b, 1) + ' times slower', good ? 'g' : 'bad']]) + say(good ? 'There is calculation to spare, and the guesses use it.' : 'Each refused guess now takes the place of a token that somebody waits for.', good ? '' : 'bad'); } }
});
}
