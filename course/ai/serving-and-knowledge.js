courseText('ai/serving-and-knowledge', () => {/*
@inference | LLM inference platform | chip | yellow | Serving and knowledge
Many teams, many open models, one API. The GPU memory decides almost everything.
level: advanced
metrics: Batching / Chats on one GPU / Who waits / Scales on
learn: Why the first token and the rest have different limits>2; Size a GPU from weights and KV cache>3; Why continuous batching wins>4; Queue, route and pool requests>6; Scale up when weights take minutes to load>8
legend: res=tokens, data=weights
nodes:
teams 0,0 laptop - chat apps | Interactive traffic. Someone is watching the screen, so time to first token matters most.
batch 0,2 laptop - batch jobs | Nightly summaries and evals. Nobody is waiting, so these can be delayed or shed.
api 1,1 orange key API~keys, quotas | OpenAI-compatible endpoint. Checks the key and the tokens-per-minute quota for each team.
sched 2,0 green list Scheduler~priorities | Priority queues and admission control. Holds batch work back when the KV cache is nearly full.
router 3,1 orange split Router~prefix-aware | Picks a replica that already holds the same prompt prefix, otherwise the least loaded one.
p70 4,0 yellow chip 70B pool~TP=4, 6 rep | A 70B model in FP8. Each replica is split across 4 GPUs. Six replicas in this example.
p8 4,2 yellow chip 8B pool~+ LoRAs | A small base model on single GPUs. Fine-tuned adapters share the same base weights.
embed 2,2 yellow chip Embedder~big batches | Embedding model. Tuned for throughput, not for first-token latency.
weights 5,1 cyl - weights cache | Model weights staged from S3 to local NVMe, so a new replica does not start with a long download.
ctrl 6,0 green loop Autoscaler~control plane | Watches queue depth, KV use and TTFT p95. Also owns the model registry, canary releases and rollback.
edges: teams>api batch>api api<>p8:1-4 api>sched sched>router router<>p70 router<>p8:6- router<>embed weights>p70 weights>p8:8- ctrl>weights
== The brief | Problem | Every team wants a model, nobody wants to run GPUs
Chat apps need an answer now. Batch jobs need a million answers by morning. Both want open models, and both would happily grab a GPU each and leave it idle most of the day.
So we build one platform: many teams call many models through **one API**, with latency targets, quotas and a bill per team.
* Key idea: The four hard parts are GPU cost, bursty traffic, slow cold starts and noisy neighbours. Each later step removes one.
add: teams batch api
flows: req:teams>api job:batch>api@0.5
== Two phases | Concept | One request has two very different halves
**Prefill** reads the whole prompt in parallel and ends at the first token. It is limited by compute.
**Decode** then writes one token per step. Each step re-reads the weights and the KV cache, so it is limited by memory bandwidth.
Long prompts hurt the wait for the first token. Long answers hurt the total.
* Try it: Set the prompt to 32,000 tokens and watch the first token slip. Then do the same with the answer length.
+ One 8B model on one GPU
assume: The rates in the lab are assumptions.
add: p8
pos: p8=2,0
flows: req:teams>api>p8 res:p8>api@1.5 res:p8>api@1.9 res:p8>api@2.3
set: 0=none 2=everyone
lab: latency
== GPU memory | Numbers | Memory decides how many people fit
The model must remember every token of every open chat. That memory is the **KV cache**, and it shares the GPU with the weights.
Llama 3 8B takes 16 GB of an 80 GB H100. After about 6 GB of overhead, 58 GB is left. At 128 KB per token that is roughly 475K cached tokens, or 116 chats of 4K each.
* Good to know: Those numbers already include grouped-query attention, which shares KV heads. Without it, a 70B model would need 8 times the cache per token.
assume: The 6 GB overhead is an assumption.
pos: p8=2,0
chips: p8=KV cache 58 GB
flows: req:teams>api>p8 job:batch>api>p8@0.4 res:p8>api@1.8
set: 1=116+
lab: kv
== Batching | Technique | Refill the seat the moment it empties
Reading the weights is the expensive part, so share each read across many requests. That is a batch.
With **static batching**, the whole batch waits for its longest answer. With **continuous batching**, a finished request leaves and the next one takes its slot at the very next step.
It needs KV memory that can be handed out in small pieces. **PagedAttention** does this with fixed-size blocks and a block table, like virtual memory.
* Trade-off: A bigger batch raises total throughput, but every user waits longer per token. Optimise goodput: requests per second that still meet the target.
+ Continuous batching
+ Paged KV cache, the base of a prefix cache
pos: p8=2,0
chips: p8=continuous batch
flows: req:teams>api>p8 req:teams>api>p8@0.5 job:batch>api>p8@0.9 res:p8>api@1.6 res:p8>api@2.1
set: 0=continuous+ 2=long queue
lab: batch
== Scheduler | Solution | Let people jump ahead of cron jobs
One nightly job can fill every slot and freeze the chat app. A **scheduler** keeps separate queues: interactive first, batch when there is room.
Quotas count **tokens per minute**, not requests. One 100K-token prompt costs as much as hundreds of short ones.
Very long prompts are split into chunks, so their prefill does not stall everyone who is already receiving tokens.
* Good to know: Use fair queuing per team inside each priority level, or one busy team still starves the others.
+ Priority queues and admission control
+ Chunked prefill
~ Quotas measured in tokens
add: sched
drop: p8
chips: sched=chat first
flows: req:teams>api>sched job:batch>api@0.3 job:batch>api>sched@1.7
set: 2=batch only+
== Pools | Solution | Pool by model, route by cache
Replicas are grouped into pools, one per model. The **router** picks a replica inside the pool.
Least-loaded is a fair start. Better: use the **prefix cache**, which is KV cache that stays after a request ends. Send requests that share a system prompt to the replica that already holds it. The prefill for it is then skipped.
Fine-tuned variants do not need their own GPUs. One base model can serve hundreds of LoRA adapters.
* Key idea: Normal load balancers treat servers as identical. Here they are not: each one remembers different prompts.
+ Prefix-aware router
+ Three pools: 70B, 8B with LoRAs, embedder
add: router p70 p8 embed
chips: p70=prefix cached
flows: req:teams>api>sched>router>p70 req:teams>api>sched>router>p8@0.8 job:batch>api>sched>router>embed@1.5 res:p70>router@3 res:p8>router@3.6
set: 1=per pool
see: kvtiers-2=How a prefix is found again
== Speed-ups | Technique | Get more tokens from the same GPU
**Quantization** (FP8, INT4) shrinks the weights and speeds up decode. Rerun your evals after it.
**Tensor parallel** splits each layer over several GPUs when a model does not fit. It needs a fast link such as NVLink.
**Speculative decoding** lets a small draft model guess a few tokens. The big model checks them all in one pass, and the output distribution does not change.
* Trade-off: The gain from speculation fades when the guesses are often wrong. Move the slider and see where it stops being worth it.
~ 70B runs in FP8 across 4 GPUs
+ Draft model for speculative decoding
assume: Expected tokens use the standard formula and ignore the draft model's own time.
chips: p70=4 GPUs, FP8
flows: req:sched>router>p70 res:p70>router@1.5 res:p70>router@1.65 res:p70>router@1.8 res:p70>router@1.95
lab: spec
see: newserve-1=Newer ways to serve a model
== Cold start | Failure | Scaling up means moving 70 GB or more
Traffic doubles at 9 am. A new replica must first load 70 to 140 GB of weights, so scaling too late means minutes of slow answers.
Scale on **queue depth, KV cache use and TTFT**. CPU says nothing about a GPU that is out of memory.
Stage weights on local NVMe and keep a warm minimum for each model. Scale to zero only for models that are rarely used.
* Good to know: The same control plane runs canary releases, rollbacks, GPU health checks and per-team metering.
+ Autoscaler driven by queue, KV use and TTFT
+ Weights cached close to the GPUs
add: weights ctrl
chips: p70=+1 replica
flows: ctl:ctrl>weights data:weights>p70@0.8 data:weights>p70@1.1 data:weights>p70@1.4 req:sched>router>p70@2.3
set: 3=queue, KV, TTFT+
== Recap | Recap | Pool by model, route by cache, scale on the queue
A request passes the key check, waits in the right queue, goes to a replica that knows its prefix, and shares every weight read with its batch.
Say these targets out loud in an interview: TTFT p95 and TPOT p95 per tier, availability per region, queue wait, and dollars per million output tokens.
* One line: Continuous batching, a paged KV cache, and routing by model and by cached prefix.
flows: req:teams>api>sched>router>p70 job:batch>api>sched>router>p8@0.7 res:p70>router@2.8 ctl:ctrl>weights@1 data:weights>p8@1.8
?? Traffic grows 10 times. Which signal should trigger new replicas? | Requests per second at the API gateway | CPU use on the GPU hosts | *Queue depth and KV cache use | A GPU can be full of cached tokens while its CPU is idle. Requests per second also misleads, because one long prompt can cost as much as hundreds of short ones.
?? Decode is slow with one user on the GPU. What is the limit? | Network to the client | *Memory bandwidth | Compute (FLOPs) | Every decode step reads all the weights again. For 16 GB of weights on 3.35 TB/s, that caps one stream at about 200 tokens per second.
@chatgpt | ChatGPT, end to end | chat | blue | Serving and knowledge
How a pile of text becomes a model, and how one message becomes a streamed answer.
level: basic
metrics: User sees text after / Remembers the chat / Model used / Unsafe output
learn: Turn daily users into tokens, GPUs and dollars>2; What each training stage adds>4; Why chat needs state around a stateless model>6; Tools and model routing>8; What blocks a release>9
legend: req=message, res=tokens, ctl=check
nodes:
you 0,0 phone - you | The client. It opens one streaming connection and paints tokens as they arrive.
chat 1,1 orange chat Chat API~+ history | Checks login and plan limits, loads the conversation and gives it a title.
store 0,2 cyl - chat store | Every turn of every conversation, sharded by user ID.
mod 2,0 pink shield Moderation~in and out | Classifiers on the user message and on the generated answer.
mem 2,2 cyl - memory | Facts about the user that outlive one chat. The assistant memory lesson opens this box.
orch 3,1 blue gear Orchestrator~builds prompt | Puts together the system prompt, memory, history and tools, then runs the tool loop.
tools 4,2 green tool Tools~search, code | Search, code execution, files and image generation.
router 5,1 orange split Router~plan, task | Chooses a model from the plan, the difficulty of the task and the load in each region.
small 6,0 yellow chip Small~fast, cheap | Handles simple turns quickly and cheaply.
big 6,2 yellow chip Large~reasoning | Handles hard turns. Slower and more expensive for each token.
raw 0,0 docs - web, books, code | Raw text, before any cleaning.
clean 1,1 green filter Clean~dedupe, PII | Filters low quality text, removes duplicates and personal data, then tokenizes with BPE.
pre 2,0 yellow chip Pretrain~next token | Learns to predict the next token. Most of the compute is spent here.
sft 3,1 blue doc SFT~examples | Supervised fine-tuning on curated prompt and answer pairs. Teaches it to follow instructions.
pref 4,0 blue rank Preference~RLHF / DPO | Pushes the model towards the answers people prefer.
safe 5,1 pink shield Safety~red team | Evals and red teaming before anyone outside sees the model.
rel 6,0 orange flag Release~staged | Staged rollout with A/B tests. Feedback and new prompts feed the next round.
edges: you<>chat chat<>store chat<>big:1-5 chat<>orch/B:6-8 chat<>mod mod<>orch orch<>mem orch<>tools orch<>big/B:6-7 orch<>router/B:8- router<>small router<>big raw>clean clean>pre pre>sft sft>pref pref>safe safe>rel
== The brief | Problem | It looks like one box and a model
You type, a model answers. Two questions hide in that picture: where did the model come from, and what surrounds it so that millions of people can use it at once?
We size it first, then follow the **training** line, then the **serving** path.
* Key idea: The model itself is stateless. It does not know who you are or what you said a minute ago. Everything that feels like a conversation is built around it.
add: you chat big
pos: big=2,0
flows: req:you>chat>big res:big>chat>you@1.7
set: 0=the end 1=no! 2=one 3=unchecked!
== Numbers | Numbers | One million users is 50 billion tokens a day
Take 1M daily users, 20 requests each, 2,000 tokens in and 500 out. That is 50B tokens a day.
Output drives the GPU count: about 116K tokens per second on average, so plan for roughly three times that at peak.
At an illustrative $1 per million tokens in and $4 out, the bill is **$80K a day**.
* In an interview: Say your assumptions out loud. The method matters more than the exact number.
assume: Prices, the 2,500 tokens/s per GPU and the 90% cache discount are examples.
pos: big=2,0
flows: req:you>chat>big req:you>chat>big@0.3 req:you>chat>big@0.6 res:big>chat>you@1.8
lab: cost
== Pretrain | Concept | Pretraining buys knowledge
Raw text is filtered, deduplicated, stripped of personal data and cut into tokens. Then the model does one thing trillions of times: **predict the next token**.
Compute is about 6 × parameters × tokens. A 70B model on 1.4T tokens needs about 5.9 × 10²³ operations.
* Good to know: 20 tokens per parameter was the classic balance (Chinchilla). Labs now train far past it, because a smaller model trained for longer is cheaper to serve.
add: raw clean pre
drop: you chat big
flows: data:raw>clean>pre data:raw>clean>pre@0.4 data:raw>clean>pre@0.8
set: 0=- 1=- 2=in training 3=-
== Post-train | Technique | Post-training buys behaviour
A pretrained model continues text. It does not answer you. **SFT** shows it curated pairs of prompts and answers.
Then **preference training** pushes it towards answers people like. RLHF trains a reward model from human rankings. DPO works on preferred and rejected pairs directly, with no reward model.
Small data, big change in behaviour.
* Key idea: Thumbs down and "regenerate" clicks from real users become the preference data for the next round.
+ SFT, preference training, safety evals
+ Staged release
add: sft pref safe rel
flows: data:pre>sft>pref>safe>rel data:pre>sft>pref>safe>rel@0.8
set: 3=tested
see: method-5=When to fine-tune yourself
== Streaming | Solution | Show the first word, not the last
A 500-token answer takes seconds to finish. If the user sees nothing until then, the product feels broken.
So the API keeps a **server-sent events** stream open and forwards each token as it decodes. The wait drops from the whole answer to the first token.
After the last token, the full turn is saved.
* Good to know: If the user closes the tab, cancel the generation too. Otherwise the GPU keeps writing for nobody.
+ SSE stream from the first token
+ Chat store, sharded by user ID
add: you chat big store
drop: raw clean pre sft pref safe rel
pos: big=2,0
flows: req:you>chat>big res:big>chat>you@1.6 res:big>chat>you@1.85 res:big>chat>you@2.1 res:big>chat>you@2.35 data:chat>store@3.8
set: 0=first token+ 1=no! 2=one 3=unchecked!
== State | Solution | Resend the past on every turn
Ask "and in winter?" and the model has no idea what you mean. The **orchestrator** rebuilds the whole context for each turn: system prompt, memory, history, then your new message.
That makes every turn longer and more expensive than the last. When history no longer fits, summarise or drop the oldest turns.
* Good to know: Keep the fixed parts at the start of the prompt. An identical beginning comes from the prefix cache, so it costs less and starts faster.
+ Orchestrator builds each prompt
+ Memory that outlives one chat
add: orch mem
pos: big=5,1
chips: orch=history + message
flows: req:you>chat>orch data:store>chat@0.5 data:mem>orch@1.4 req:orch>big@2.2 res:big>orch>chat>you@3.2
set: 1=yes+
== Tools | Technique | Let it look things up
A model knows nothing that happened after training, and it is poor at long arithmetic. Give it tools: search, code, files.
It is a loop. The model asks for a tool, the orchestrator runs it, the result goes back into the prompt, and the model decides again.
Cap the steps, the tokens and the time, and tell the user what is running.
* Trade-off: Each round trip is another full model call. Run independent tools in parallel.
+ Tool loop with a step limit
add: tools
pos: big=5,1
chips: orch=step 2 of 8
flows: req:orch>big tool:big>orch>tools@1.2 data:tools>orch>big@2.9 res:big>orch>chat>you@4.7
== Router | Solution | Not every "thanks" needs the big model
Much of the traffic is easy. The **model router** looks at the plan, the task and the load, then picks a model size and a region.
Simple turns go to a small, fast model. Reasoning goes to a large one that spends hidden thinking tokens first.
* Good to know: The router needs its own eval. A bad one quietly sends hard questions to the weak model, and the average score hides it.
+ Router with small and large models
add: router small
chips: router=easy or hard?
flows: req:orch>router>small res:small>router>orch@1.3 req:orch>router>big@2.4 res:big>router>orch@4.3
set: 2=by task+
== Safety | Failure | Check what goes in, what comes out, and what ships
Moderation classifiers read both the message and the answer. Refusals are also trained into the model, so neither layer stands alone.
A new model version passes four gates: capability evals, safety evals, serving cost and latency, then an online A/B test.
One failed gate blocks the release.
* Trade-off: Test for refusing safe questions as well. A model that refuses everything scores well on harm and is useless.
+ Moderation on input and output
+ Four release gates
add: mod
flows: req:you>chat>mod>orch res:orch>mod>chat>you@2.6 bad:you>chat>mod@4.8
set: 3=filtered+
lab: gate
== Recap | Recap | A stateful chat system around a stateless model
Training runs once per version. Serving runs on every message: check limits, load history, build the prompt, loop over tools, pick a model, stream tokens, store the turn.
In a 45-minute round, draw the serving path first. Go deep on streaming, history and routing.
* One line: Pretraining buys knowledge, post-training buys behaviour, and serving is a stateful chat system around a GPU fleet.
flows: req:you>chat>mod>orch>router>big data:mem>orch@1.6 tool:orch>tools@2 res:big>router>orch>mod>chat>you@4 data:chat>store@7
?? The model remembers your last message because... | *The history is sent again in the prompt | The GPU stays reserved for your chat | It updates its weights a little after each turn | The weights are frozen while serving. The orchestrator rebuilds the context for every turn, so long chats cost more.
?? You must cut serving cost by half. What do you try first? | *Send easy turns to a small model, cache prefixes | Turn off streaming for the people on the free plan | Train a new and smaller model on your own chats | Routing, caching and shorter prompts cut the tokens you pay full price for. Streaming changes how fast it feels, not what it costs.
@gateway | LLM gateway | gate | orange | Serving and knowledge
One door for every model call in the company: one key, one bill, one place for limits.
level: intermediate
metrics: Provider keys in apps / Runaway spend / Repeated questions / Provider outage
learn: Why direct calls to providers do not scale>2; Limit tokens, not only requests>3; Redact before data leaves>5; When a semantic cache lies>6; Fall back without waiting for timeouts>8
legend: data=cache or counter, ctl=test call, bad=failed
nodes:
teamA 0,0 laptop - team A: chat | An interactive app. It needs low latency and steady limits.
teamB 0,2 laptop - team B: batch | Bulk summaries. Better sent through cheaper, slower batch APIs.
gw 1,1 orange gate Gateway~one API | Stateless and horizontally scaled. Adds a few milliseconds. Apps hold a virtual key, never a provider key.
limits 2,0 green gauge Limits~Redis | Shared counters for requests per minute, tokens per minute and spend.
cache 2,2 cyl - cache | Exact and semantic response cache. Keys include tenant, model version and prompt version.
route 3,1 blue split Model router~retry, fall back | Chooses a model by task and cost, maps the schema to each provider, and handles failures.
provA 4,0 yellow cloud Provider A~hosted | A hosted model API with its own quota. The gateway is a client with limits too.
provB 4,2 yellow chip Provider B~or own vLLM | A second provider or your own vLLM pool. A fallback model needs its own tested prompt.
edges: teamA<>provB:1-1 teamB<>provA:1-1 teamA<>gw teamB<>gw gw<>route/B:2-2 gw<>limits limits<>route gw<>cache cache<>route route<>provA route<>provB
== The brief | Problem | Every team has a key, nobody has the bill
Each team calls its favourite provider directly. It works on day one.
By month three there are keys in ten repos, no budget, no audit trail, and switching a model means changing code in every app.
* Key idea: This is an organisational problem first. The fix is one layer that everyone passes through.
assume: The timeline is illustrative.
add: teamA teamB provA provB
pos: provA=2,0 provB=2,2
flows: req:teamA>provB req:teamB>provA@0.4 res:provB>teamA@1.6 res:provA>teamB@2
set: 0=everywhere! 1=possible! 2=paid again 3=app is down!
== One door | Solution | One endpoint, many providers behind it
Put a **gateway** in the middle. Apps get a virtual key and one request format. The gateway holds the real keys and translates to each provider.
Switching models becomes a config change. Every call is logged with team, model, tokens, cost and latency.
* Build or buy: Start with an open-source proxy such as LiteLLM, or a managed one such as Portkey or Kong. Build your own only for strict compliance or custom routing at large scale.
+ Gateway with virtual keys
+ Model router and one schema
~ Provider keys leave the apps
add: gw route
flows: req:teamA>gw>route>provA req:teamB>gw>route>provB@0.6 res:provA>route>gw>teamA@2.6 res:provB>route>gw>teamB@3.2
set: 0=none+ 1=visible
== Rate limit | Technique | A bucket of tokens, refilled every second
A **token bucket** allows short bursts but caps the average. Each request takes its cost out. An empty bucket returns HTTP 429 with a Retry-After.
Run two per key: one for requests per minute and one for tokens per minute. Cost follows tokens.
You cannot know the output length up front. Reserve `max_tokens`, then refund what was not used.
* Try it: Send three large prompts in a row, then a small one. The request count looks tiny, but the bucket is empty.
+ Shared counters in Redis
+ Reserve, then settle
add: limits
flows: req:teamA>gw>limits>route req:teamA>gw>limits>route@0.5 bad:teamB>gw>limits@1.4
set: 1=slowed
lab: bucket
== Budgets | Solution | Budgets nest: company, team, key
Rate limits stop spikes. They do not stop a steady leak. Add monthly budgets at three levels, and let the tightest one win.
Alert at 80%. At 100%, throttle or switch to a cheaper model instead of failing hard.
Tag every call with team, app and feature, so the weekly report can name what got expensive.
* Good to know: Count output tokens as they stream. A cancelled answer still has to be billed correctly.
+ Budget per company, team and key
~ Over budget means downgrade, not outage
chips: limits=team A at 84%
flows: req:teamA>gw>limits>route>provA data:limits>gw@1.4 res:provA>route@2.8
set: 1=capped+
lab: budget
== Redact | Technique | Mask personal data before it leaves
Support tickets are full of emails, phone numbers and ID numbers. Every team would have to remember to remove them.
The gateway does it once, for all: detect, mask, then call the provider. It also enforces which teams may use which models and regions.
* Trade-off: Patterns catch formats such as emails and IDs. Names and addresses need a trained detector, which adds latency.
+ Redaction before each provider call
+ Model allowlist and audit log
chips: gw=masking
flows: req:teamB>gw>limits>route>provB res:provB>route@3
lab: redact
== Cache | Trade-off | Similar is not the same
A **response cache** stores whole answers. An **exact cache** is safe but only helps identical prompts. A **semantic cache** embeds the question and returns the answer of the nearest one it has seen.
That saves the whole call, until "cancel order 123" matches "cancel order 456".
Never cache answers that are personal or change with time. Scope keys by tenant and set an expiry.
* Try it: Look for a threshold that removes every wrong answer. Then see what it costs you in hits, and turn on the ID rule instead.
+ Exact and semantic cache
assume: The similarity scores are made up.
add: cache
chips: cache=similar enough?
flows: req:teamA>gw>cache res:cache>gw>teamA@1.3 req:teamB>gw>cache>route>provB@2.6 data:provB>route>cache@4.8
set: 2=from cache+
lab: semcache
see: lookalike-1=Make it safe for real users
== Cascade | Technique | Try cheap first, escalate when unsure
A **cascade** asks the small model first. A check decides if the answer is good enough. If not, the large model gets the question.
A **router** decides before any call, using a classifier. It skips the wasted small call, but it can guess wrong.
* Trade-off: A cascade adds latency to exactly the hard questions, because they are answered twice.
~ Router picks a model by difficulty
assume: The lab assumes the large model costs 10 times the small one.
chips: provB=small model; provA=large model
flows: req:gw>limits>route>provB res:provB>route@2 req:route>provA@2.9 res:provA>route>limits>gw@3.8
lab: cascade
== Outage | Failure | Stop calling a provider that is down
A provider starts timing out. If every request waits for the timeout before it falls back, the whole company feels slow.
A **circuit breaker** counts errors. Past the limit it opens, and calls go straight to the fallback. After a cool-down it lets a test call through, and closes again if that works.
* Good to know: Below the second provider sit a smaller model, cached answers, and at the bottom a path with no AI: search, a form or a person.
+ Circuit breaker per provider and region
+ Fallback chain with a total deadline
assume: Limits in the lab: 3 failures to open, 4 ticks of cool-down.
set: 3=falls back+
lab: breaker
flowsBy: breaker
see: retry-5=Circuit breakers in any service
== Recap | Recap | Model access becomes a utility
One call passes auth, limits, redaction, cache and routing, then reaches a provider that is known to be healthy. The gateway stays stateless, and the counters live in Redis.
Expect this follow-up: "the gateway is now a single point of failure". Run several instances across zones, and decide what happens when Redis is unreachable.
* One line: One proxy that does auth, quotas, routing, caching, fallback and audit.
flows: req:teamA>gw>limits>route>provA res:provA>route>limits>gw>teamA@2.9 req:teamB>gw>cache@1 res:cache>gw>teamB@2.4
?? A team stays under 60 requests a minute but burns the budget. Why? | *Each request carries a huge prompt | The semantic cache is too strict | The breaker is stuck open | Cost follows tokens. Limit tokens per minute as well as requests, and reserve max_tokens up front.
?? Similar questions share one cached answer. What else must the key include? | The length and the language of the question | *Tenant, model version and prompt version | The provider, its region and its current status | Without the tenant, one customer can receive another one's answer. Without the versions, a new prompt keeps serving old answers.
@rag | Enterprise RAG | search | green | Serving and knowledge
10 million documents, and nobody may see an answer built from a file they cannot open.
level: basic
metrics: Index / Leaks / Finds exact codes / When sources disagree
learn: Two pipelines: ingest and query>2; Size 200 million vectors>3; Where the permission filter belongs>4; Why hybrid search and reranking>6; Answer when documents disagree>7
legend: req=question, data=chunks, ctl=permissions, bad=leak
nodes:
src 0,0 docs - 10M documents | SharePoint, wiki, Drive and tickets, read through connectors.
parse 1,1 green doc Parse~and chunk | Autoscaled workers fed by a queue of add, update and delete events.
embed 2,0 yellow chip Embed~GPU batches | Turns each chunk into a vector. Unchanged text is skipped by its hash.
acl 2,2 pink lock ACL sync~own schedule | Copies permissions on its own fast schedule. A removed permission must apply in minutes.
index 3,1 cylb - index shards | Vectors, BM25 and permission groups stored together on every chunk.
rank 4,0 blue rank Rerank~and dedupe | Scores each candidate against the question, and keeps the latest version of each document.
asst 5,1 orange chat Assistant~LLM + cites | Builds the prompt, calls the model and puts a citation on every claim.
user 6,0 laptop - employee | Signed in with SSO. The token proves who is asking.
groups 6,2 green users Identity~user groups | Turns the user token into the list of groups they belong to.
edges: src>parse parse>embed embed>index acl>index user<>asst asst<>index/B index>rank rank>asst asst<>groups
== The brief | Problem | It answered correctly. That was the problem
The demo works: search the documents, paste the best chunks into the prompt, answer. Then someone asks about pay, and the assistant quotes a salary file they were never allowed to open.
We need answers from 10M documents that respect **each user's permissions**, stay fresh, and show their sources.
* Key idea: The model is not a security boundary. Whatever reaches the prompt can reach the answer.
assume: The pay example is illustrative.
add: user asst index
flows: req:user>asst>index bad:index>asst@1.8 res:asst>user@2.9
set: 0=one, small 1=yes! 2=no! 3=picks one!
== Ingest | Solution | Index changes, not everything
Connectors watch the sources and push each add, update and delete onto a queue. Workers parse and chunk, and GPUs embed in batches.
A nightly rebuild of 10M documents is slow, costly and up to a day stale. **Change-based ingest** touches only what moved.
* Good to know: Deletes matter most. A document removed at the source must also leave the index.
+ Change queue from every source
+ Parse, chunk and embed workers
add: src parse embed
drop: user asst
flows: data:src>parse>embed>index data:src>parse>embed>index@0.5 data:src>parse>embed>index@1
set: 0=fresh+
== Size it | Numbers | 200 million vectors is 819 GB
10M documents at 20 chunks each is 200M chunks. At 1,024 dimensions in float32, that is **819 GB** before any index overhead.
So shard it, and shrink the numbers. int8 takes it to 205 GB, and binary to about 26 GB.
* Trade-off: Smaller vectors lose some precision. A common fix is to search the small ones, then rescore the top few hundred with the full ones.
+ Index split into shards
~ int8 vectors
chips: index=205 GB, int8
flows: data:embed>index data:embed>index@0.25 data:embed>index@0.5 data:src>parse>embed@0.3
set: 0=205 GB+
lab: vectors
== Permissions | Solution | Filter inside the search, not after it
Store the allowed groups on every chunk. Search only where they overlap with the user's groups. This is a **pre-filter**, and the user still gets a full top k.
A **post-filter** searches everything, then removes what the user may not see. Often little or nothing is left.
Asking the model "please do not show X" is not a control at all.
* Try it: Ask as the contractor and switch between the three modes. Watch what enters the prompt.
+ acl_groups on every chunk
+ Identity lookup before the search
assume: Documents and scores are made up.
add: user asst groups
drop: src parse
chips: index=groups overlap
flows: req:user>asst ctl:asst>groups>asst@0.8 req:asst>index@2.3 data:index>asst@3.6 res:asst>user@4.8
set: 1=blocked+
lab: acl
== ACL sync | Failure | The text did not change. The permission did
Someone leaves the finance team at 10:00. The documents are unchanged, so nothing triggers the ingest pipeline, and at 10:05 they can still query payroll.
Permissions need **their own fast pipeline**. It updates the groups on existing chunks in minutes, without parsing or embedding anything.
* Good to know: For customers that need strict separation, use one index or namespace per tenant. Stronger isolation, more to operate.
+ ACL sync on its own schedule
add: acl src parse
chips: acl=every few minutes
flows: ctl:acl>index ctl:acl>index@0.6 ctl:acl>index@1.2 data:src>parse>embed>index@0.4
set: 1=blocked in minutes+
== Hybrid | Technique | Vectors know meaning, keywords know codes
Vector search finds "claim is stuck" when the document says "pending". It is weak on exact strings, where E4012 and E4021 look alike.
BM25 is the opposite. Run both, merge the two rankings, then let a **reranker** read each candidate next to the question.
* Good to know: Reciprocal rank fusion merges by position, so you never have to compare a BM25 score with a cosine score.
+ BM25 next to the vectors
+ Reranker that also drops old versions
assume: The rankings are made up.
add: rank
chips: index=BM25 + vectors
flows: req:user>asst>index data:index>rank@2.2 data:index>rank@2.4 data:index>rank@2.6 data:rank>asst@3.6 res:asst>user@4.6
set: 2=yes+
lab: hybrid
== Conflicts | Trade-off | Three documents, three notice periods
Policy v3 says 30 days, v2 says 45, and a wiki page says "about a month". All three match the question.
Store **authority, version and effective date** as metadata. Rank by authority first, then by date. Answer from the winner, and say that an older version disagrees.
* Good to know: Track conflicts as a metric and send them to the document owners. The best fix is in the source.
+ Authority and date on every chunk
~ The answer states the disagreement
chips: rank=official first
flows: data:index>rank data:index>rank@0.2 data:index>rank@0.4 data:rank>asst@1.4 res:asst>user@2.4
set: 3=says so+
lab: conflict
== Recap | Recap | Two pipelines meet at one index
On one side, text and permissions flow in at different speeds. On the other, a question picks up the user's groups, searches inside them, reranks, and returns with citations.
Keep an eval set per department. Measure recall@k for the search and faithfulness for the answer.
* One line: Filter permissions inside the search, keep ACLs fresher than the text, and rank sources by authority and date.
flows: data:src>parse>embed>index ctl:acl>index@0.6 req:user>asst>index@0.3 ctl:groups>asst@1 data:index>rank>asst@2.6 res:asst>user@4.4
see: ragtest-1=Finding out why an answer is wrong
?? A contractor gets "no results" for questions with public answers. Likely cause? | Filtering inside the search | Too many shards in the index | *Filtering after the search | The top k was filled with restricted chunks, which were then removed. Filter inside the search so k is filled with chunks the user may see.
?? A single user wants to chat with three short PDFs. What do you build? | *The full text in a long, cached prompt | A small model tuned on the three files | The same sharded index, with fewer shards | For a few small documents, skip retrieval. Put the text in a long context prompt and use prompt caching.
@memory | Assistant memory | brain | lilac | Serving and knowledge
Remember what helps, forget what does not, and let the user see both.
level: basic
metrics: Knows you in chat 5 / Contradictions / Added wait per turn / User control
learn: Five kinds of memory>2; Fit a long chat in a small window>3; Write after the reply, not before>4; Why reconciling is the hard part>5; What "forget me" has to reach>7
legend: req=message, res=reply, data=facts, ctl=delete
nodes:
you 0,0 phone - you | Tells the assistant things once, and expects them to stick.
asst 1,1 orange chat Assistant~LLM | Stateless. It only knows what is in the prompt of this one call.
log 0,2 cyl - raw log | Full history, kept for audit and for extracting again with a better prompt.
recall 2,0 blue search Recall~top few | Picks the few memories that matter for this message, inside a fixed token budget.
extract 2,2 green filter Extract~after reply | An LLM call that turns a finished turn into short candidate facts.
recon 4,2 pink loop Reconcile~add, update | Compares each new fact with what is stored, then adds, updates, deletes or skips.
store 3,1 cylb - memory store | Facts and episode summaries with timestamps, searched by meaning.
prof 4,0 cyl - profile | Small key-value record: name, language, time zone, stable preferences. Always in the prompt.
edges: you<>asst asst>log asst>extract extract>recon/A recon<>store store>recall store<>prof recall>asst
== The brief | Problem | You told it yesterday. It has no idea
In chat 1 you say you are vegetarian. In chat 5 you ask for dinner ideas and get a steak.
The model is stateless. **Memory is what you choose to store and put back into the prompt.** The goal is to remember what helps, without bloating the prompt or making people uneasy.
* Key idea: Saving everything is easy. Deciding what to keep, change and forget is the design.
add: you asst
chips: asst=new chat, empty
flows: req:you>asst res:asst>you@1.3
set: 0=no! 2=none+
== Five kinds | Concept | Not all memories live equally long
Some memory lasts one call, some lasts one chat, and some should last for years. The names come from how human memory is described.
Each kind needs a different store. Tap through them.
* Good to know: A key-value profile holds stable facts. A vector store holds facts and episodes searched by meaning. A graph of people and places is optional.
chips: asst=which kind?
flows: req:you>asst res:asst>you@1.3
lab: kinds
see: remember-3=What an agent keeps after a task
== Long chats | Technique | Page the past out, like an operating system
Even one chat can outgrow the window. Keep a small core block and the most recent messages in the prompt. Move the rest to a **raw log** the model can search with a tool.
A rolling summary keeps the gist of what was moved out. MemGPT describes this as an operating system paging memory to disk.
* Trade-off: A summary loses detail. Keep the raw log, so that nothing is truly gone.
+ Raw log of every turn
+ Rolling summary for the current chat
assume: Message sizes are examples.
add: log
chips: log=older turns
flows: req:you>asst data:asst>log@0.9 data:asst>log@1.2 res:asst>you@1.6
lab: paging
== Write path | Solution | Reply first, remember after
Once the reply is sent, a background job reads the turn and extracts short facts: "vegetarian", "lives in Pune".
Because it runs **after** the reply, the user never waits for it.
Keep only what will be useful later. Skip one-off details, and store nothing sensitive unless the user asks.
* Good to know: The prompt that extracts facts is the real product decision here. Too eager and it is creepy, too shy and it is useless.
+ Extraction after each turn
+ Long-term memory store
add: extract recon store
chips: extract=lives in Pune
flows: req:you>asst res:asst>you@0.8 data:asst>extract>recon>store@1.8
set: 1=possible!
== Reconcile | Failure | You cannot live in two cities
In May you live in Pune. In August you move to Bengaluru. If the system only adds facts, both are true for ever, and the assistant picks one at random.
So compare every new fact with what is stored, and choose: **add, update, delete or skip**. Newest wins, unless the user says otherwise.
* Try it: Send all five messages in order. Then reset, turn reconciling off, and send them again.
~ Compare before writing
+ Timestamps on every fact
chips: recon=update, not add
flows: data:extract>recon data:store>recon@0.3 data:recon>store@1.7
set: 1=resolved+
lab: reconcile
== Read path | Solution | Bring back three facts, not three hundred
Before each reply, search the store with the new message. Score by relevance and recency, and stop at a **fixed token budget**. The small profile is always included.
This is the only step the user waits for: one retrieval before the model call.
* Trade-off: A bigger budget feels safer, but old and unrelated facts leak into answers. That is when memory starts to feel creepy.
+ Recall with a token budget
+ Profile that is always on
assume: The 70/30 score and all values are examples.
add: recall prof
chips: recall=top few
flows: req:you>asst data:prof>store@0.2 data:store>recall>asst@1 res:asst>you@2.6
set: 0=yes+ 2=one lookup
lab: recall
== Control | Solution | Forgetting has to reach every copy
Users can view, edit and delete what is stored, and open a **temporary chat** that is never remembered.
Deleting is harder than it looks. The fact may live in the store, the profile, the raw log and last night's backup. If the log stays, the next extraction can bring it back.
* How to test it: Plant a fact in chat 1 and check that it is used in chat 5. Then delete it, and check that chat 6 does not know it.
+ View, edit, delete, temporary chat
~ Deletes reach logs and backups
flows: ctl:you>asst>log ctl:asst>extract>recon>store@0.8 ctl:store>prof@3
set: 3=full+
lab: forget
== Recap | Recap | Extract, reconcile, store, retrieve
The write path runs after the reply and keeps the store clean. The read path runs before it and stays inside a budget. The user can see and change all of it.
Reconciling and user control separate good memory from creepy memory.
* One line: Extract facts, reconcile them, store them with time, retrieve a few, and let the user edit.
flows: req:you>asst data:store>recall>asst@0.5 res:asst>you@2 data:asst>extract>recon>store@2.8 data:asst>log@3
?? Where should fact extraction run? | Once a month, over all of the logs | Before the reply, so that it is included | *After the reply, in the background | Extraction is another LLM call. Run it after the reply and it adds no wait. The current message is already in the prompt anyway.
?? A deleted fact comes back a week later. Most likely cause? | The recall budget is set too low | The model learned it into its weights | *It was extracted again from the raw log | Deleting only the stored fact leaves its source. Remove or mark the log entry too, and make sure backups follow.
@ragtest | RAG quality | gauge | green | Serving and knowledge
The answer is wrong. Find out whether the search or the writing failed, then repair that half.
level: intermediate
metrics: Page found / Claims supported / Checked on / When it fails
learn: Split the problem in two>2; Measure the search alone>3; Check each claim>4; Repair the chunks>5; Test each change>6
legend: req=question, data=pages, res=answer, ctl=scores, job=new chunks, bad=wrong answer
nodes:
tech 0,0 phone - technician | Stands in front of a washing machine and needs the right page now.
qs 0,2 cyl - 60 questions | Real questions, each with the page that answers it.
search 1,1 green search Search~top 5 | Finds the pages that look closest to the question.
idx 2,2 cylb - manuals | 4,000 repair manuals, cut into chunks.
write 2,0 orange doc Writer~LLM | Reads the pages that were found and writes the answer.
grade 3,1 yellow gauge Grader~two scores | Scores the search and the writing separately.
rep 4,0 docs - report | Which questions failed, and in which half.
chunk 3,3 blue tool Chunker~adds titles | Cuts each manual into pieces, and says where each piece came from.
edges: tech>search qs>search search<>idx search>write write>tech/A idx>grade write>grade grade>rep chunk>idx
== The brief | Problem | It sounded right, and she replaced the wrong pump
A technician types "E21 on a WX-480". The assistant answers at once: replace the drain pump. On this model E21 means a **blocked filter**. The pump was fine, and it cost 90.
The team wants a better model. Nobody has looked at which pages the model was given.
* Key idea: a RAG answer passes through two machines. Do not repair one before you know which one broke.
assume: The company, the codes and the numbers are made up.
add: tech search idx write
flows: req:tech>search>idx data:idx>search>write@1.8 bad:write>tech@3.6
set: 0=unknown! 1=unknown! 2=complaints! 3=a guess!
== Two halves | Concept | The search can fail, or the writing can fail
If the right page **was not found**, no model could have answered. If it was found and the answer is still wrong, the **writer** ignored or misread it.
A third case is easy to miss: everything is true, but it does not answer the question.
* Try it: set the three switches and see which part to repair.
add: grade
flows: data:idx>grade data:write>grade@0.4
set: 3=search or writer
lab: diagnose
== Search score | Numbers | Was the right page in the top five?
Collect 60 real questions and note the page that answers each. Run only the search, and count how often that page is among the results. This is **recall at 5**.
You need no model for this, so it costs almost nothing and gives the same number every time.
* Try it: ask for more pages. Recall rises, but so does the text that the writer has to read.
+ 60 questions with known pages
add: qs
chips: search=recall at 5
assume: The lab uses 10 made-up questions and 400 tokens per page.
flows: req:qs>search>idx data:idx>grade@1.8
set: 0=60%! 2=60 questions+
lab: recallk
== Claim check | Technique | Take the answer apart, one claim at a time
Split the answer into single claims. For each one ask: does a page that was found say this? The share that is supported is called **faithfulness**.
A second model can do this check, because "does this text say that?" is an easier question than the original one. Compare it with a person on 50 answers before you trust it.
* Good to know: faithful is not the same as true. If the manual is wrong, a faithful answer is wrong too.
+ Claims checked against the pages
chips: write=3 claims
flows: data:write>grade data:idx>grade@0.3 ctl:grade>rep@1.6
add: rep
set: 1=1 of 3!
lab: claims
== Chunks | Trade-off | The table lost its title
The page was in the index, cut in half. The chunk said "E21: clean filter" with no model name, so it matched every machine and none.
Cut at headings, keep tables whole, and put the **model and chapter in front of each chunk**. That is the cheap first step.
The stronger one lets a model write a sentence or two for each chunk that places it in its document. In one published test, with vector and keyword search, that cut failed searches by **49%**, and by 67% with a reranker.
Small chunks match precisely but lose their surroundings. Large ones keep them, and add noise.
* Good to know: if all your text fits into about 200,000 tokens, try the whole text in a cached prompt first. Then there is no search to fail.
> WX-480 / Error codes
> E21: clean filter
+ Titles in front of each chunk
~ Cut at headings, not every 500 characters
add: chunk
flows: job:chunk>idx req:qs>search>idx@1.4 data:idx>grade@3
set: 0=88%+ 3=chunks repaired
see: rag-6=Adding keywords to vectors
== Gate | Solution | Sixty questions before each release
Run both scores when the chunks, the search, the prompt or the model change. Look at the questions that **got worse**, not only at the average.
When a technician reports a bad answer, add it to the list. In a few months the list knows your weak spots better than anybody.
* Good to know: include questions that no manual answers. The right result there is "I could not find it".
~ Both scores run on each change
assume: The scores in this lesson are examples.
flows: req:qs>search>write data:idx>grade@1.6 data:write>grade@1.8 ctl:grade>rep@3
set: 1=97%+ 2=each change+
see: evals-6=Blocking a release
== Recap | Recap | Find the half, then repair it
Measure the search alone, then the claims. Repair chunks before you change models, and run the same questions again.
* One line: first ask what it was given, then ask what it did with it.
flows: job:chunk>idx req:qs>search>write@0.6 data:idx>grade@2 data:write>grade@2.2 ctl:grade>rep@3.2
?? The right page is in the results in 95% of cases, but many answers are wrong. What do you repair? | The chunks, because the pages are cut badly | *The writing step, because the page was there | The index, because it returns too much text | The search did its job. Look at the prompt, the order of the pages and the model.
?? You double the results from 5 to 10 pages. Recall rises, but more answers are wrong. Why? | The search now finds pages that do not exist | *The writer has more text that is close, but wrong | The questions became harder for the model | More pages bring more near misses. Rerank them and pass on only the best few.
@knowledgearchitecture | Knowledge architecture lab | book | green | Serving and knowledge
RAG, OKF and ICM solve different problems. Run the same questions through all three layers.
level: intermediate
metrics: Source corpus / Context budget / Authority / Evidence
learn: Separate retrieval, representation and workflow>2; Read a linked knowledge catalog>3; Use staged context without calling it retrieval>4; Keep old and conflicting facts apart>5; Compare measured outcomes fairly>6; Read a real query trace>7
legend: req=question, data=evidence, ctl=eligibility, res=record, bad=miss
nodes:
docs 0,0 docs - Raw sources | Verified source versions and immutable passage identifiers.
catalog 0,2 lilac doc OKF catalog~linked concepts | Markdown with YAML metadata, explicit links and source references. It is derived, not a new source of truth.
question 2,0 laptop - Question | One question and its date, with no gold labels.
policy 1,1 pink shield Authority~as of date | Selects eligible source versions and permissions before any ranking or linked traversal.
retrieve 2,2 green search Retrieval~top 5 | Keyword, dense vectors, rank fusion, concept search or bounded link expansion.
staged 3,3 orange list ICM-style~read, verify | A deterministic file workspace with explicit stages in this experiment, not an LLM agent.
evidence 4,2 blue doc Evidence~passages | Ranked source passages with provenance. A model could read these, but this lab stops here.
grade 5,1 yellow gauge Evaluation~sealed run | An independent question set and gold evidence used only after retrieval.
edges: docs>catalog docs>policy catalog>policy question>policy policy>retrieve retrieve>staged:4- staged>evidence:4- retrieve>evidence/B evidence>grade:6-
== The brief | Problem | Three tools, three different jobs
A developer asks about an API in one particular version of a library. A keyword search finds a page, a curated catalog points to a concept, and a folder-based workflow guides which file to open next.
These are not three competing databases. **What is stored**, **how it is found**, and **how the task runs** are separate choices.
* Key idea: Any of these layers can be replaced without replacing the other two.
add: docs question policy retrieve evidence
flows: req:question>policy>retrieve data:docs>policy@.4 data:retrieve>evidence@2
set: 0=versioned 1=top 5 2=shared gate 3=source passages
== Retrieve | Concept | Search finds the evidence, not the truth
Retrieval-augmented generation (RAG) finds evidence at query time and gives it to a model. Keyword search finds exact names; dense vectors can find paraphrases; hybrid retrieval merges their rankings.
Start simply: exact lookup or the whole document when small, then lexical and semantic search. For relational questions, traverse explicitly linked passages or use a larger graph system if justified.
* Good to know: RAG can index Markdown, wiki pages or raw documents. The format does not dictate the search engine.
flows: req:question>policy>retrieve data:retrieve>evidence@1.9
see: rag-6=Why lexical and vector search complement each other
== Represent | Technique | A concept can point back to its evidence
Open Knowledge Format (OKF) organizes knowledge as linked Markdown files with YAML metadata. A concept can have a description, provenance, validity and explicit links. Humans can read and review it; machines can search it.
A curated page can reduce repeated synthesis. A stale or poorly curated page can also make the wrong claim easier to find. Ask for a cited raw source, not blind trust in a concept.
* Good to know: compare plain curated Markdown and linked concepts to isolate the value of the links, not just the curators.
add: catalog
flows: data:docs>catalog data:catalog>policy>retrieve@1 data:retrieve>evidence@2.8
set: 0=raw + concepts
see: portable-2=Keep the knowledge readable outside one vendor
== Organize | Technique | Context changes at each stage
Interpretable Context Methodology (ICM) organizes a workflow into folders and stage instructions. A task can read a small entry file, choose what it needs, verify against a source and pass an artifact to the next stage.
A scripted implementation can enforce the stages without a model. An AI-driven version would need its own evaluation. Ordering the context is not a semantic index.
* Trade-off: staged context is inspectable and bounded. It adds steps, and a poor map can send the task to the wrong place.
add: staged
flows: req:question>policy>retrieve data:retrieve>staged>evidence@1.8
set: 1=bounded stages
see: context-3=Load the detail only when needed
== Authority | Failure | The closest version can be the wrong one
An old document can be correct for an old date and wrong today. Filter the allowed versions as of the question date before search, including concept links and graph hops. If two equal-authority sources conflict, report the conflict rather than silently choosing the closer one.
A match is not proof that a question is answerable. Dense search will still rank passages when no document supports the question.
* Key idea: source eligibility, retrieval relevance and answerability are three separate checks.
flows: req:question>policy ctl:docs>policy ctl:catalog>policy@.6 bad:policy>retrieve@1.6 data:retrieve>evidence@2.6
set: 2=as of date+
== Measure | Numbers | Same corpus, questions and evidence budget
The real lab used pinned public technical documentation and labeled synthetic version fixtures. The catalog and code were frozen before an independent question author received the sources. Predictions were sealed before evaluation.
Sixty questions: 48 answerable, 12 unsupported. Hybrid, dense, bounded graph and the staged hybrid workflow each found every required evidence group for 38 of 48 questions. The combined path found 34; plain curated and linked concepts found only 17 and 16.
The paired uncertainty interval includes zero when comparing hybrid with combined. This is not proof that one always wins. The scripted workflow returned the same ranking scores as hybrid but had more work to do. The lab did not measure model answers.
* Try it: choose a metric. Compare like for like, then ask what was measured and what was not.
add: grade
flows: req:question>policy>retrieve data:retrieve>staged>evidence@2 res:evidence>grade@3.4
set: 3=measured
lab: knowledgecompare
see: ragtest-2=Measure retrieval separately from writing
== Replay | Technique | Inspect the actual ranked passages
Choose an independently authored question and a retrieval strategy. Check whether the ranked source passages cover the gold evidence groups. On unsupported questions, a plausible hit is only a hit, not a correct answer.
A trace can expose failure that an aggregate hides: missing a second passage or surfacing related text for a question the corpus cannot answer. In this run none of the gated methods returned an ineligible source, yet every method returned passages on almost all unsupported questions.
* Try it: compare a direct lookup, a multi-hop question and an unsupported case. Change the strategy and read what it actually retrieved.
flows: req:question>policy>retrieve data:retrieve>evidence@1.8 res:evidence>grade@2.6
lab: knowledgereplay
== Choose | Trade-off | Let each layer earn its place
For a small stable domain, a readable catalog and direct lookup may be enough. For a large, messy archive, add hybrid retrieval. For connected concepts, add bounded graph traversal; for repeatable tasks, add staged context. Live account balances or metrics should come from authorized SQL or API queries, not a stale index.
Agentic RAG can ask follow-up searches when one retrieval is insufficient. MCP exposes live tools and resources; a maintained wiki consolidates concepts. Session memory records what happened to this user or task, not the source truth for everyone. Each of these needs its own provenance, access and evaluation.
* Trade-off: more layers may improve coverage, but they cost curation, refreshes, tests and context. Measure the benefit before adding the complexity.
flows: data:docs>catalog>policy data:policy>retrieve>staged>evidence@2 res:evidence>grade@3.8
see: tooling-2=Tools are also a way to access information
== Recap | Recap | Combine mechanisms, not buzzwords
Store source truth with provenance. Organize reusable concepts. Retrieve only eligible evidence. Use staged context where a task needs it. Measure each change on the same independent questions.
* One line: retrieval finds; representation organizes; orchestration applies; authority and evaluation make the result inspectable.
flows: data:docs>catalog>policy req:question>policy>retrieve@.4 data:retrieve>staged>evidence@2.5 res:evidence>grade@4
?? Which choice changes the knowledge representation rather than the retrieval algorithm? | Replace BM25 ranking with a dense vector index | *Write linked concepts with metadata and source pointers | Add a reranker to reorder the retrieved passages | The concept format organizes facts independently of the search technique.
?? Two sources are equally relevant but one is only valid next month. What do you do? | Pick the closest vector and let the writer decide | *Filter by the question date before ranking the sources | Rank both and always choose the most recent upload | Eligibility is a separate rule, and upload date is not effective date.
?? A dense search returns five passages for an unanswerable question. What does this establish? | It proves the assistant returned a supported answer | It proves the knowledge catalog has no useful links | *It proves only that the index can rank some passages | Search relevance alone cannot tell whether there is enough evidence to answer.
@newserve | Newer serving methods | chip | yellow | Serving and knowledge
Split the work, wake a part of the model, limit the thinking. Three ideas behind current LLM platforms.
level: advanced
metrics: Others wait / First token / Work per token / Thinking
learn: Separate reading from writing>2; Move a cache in time>3; Pay for the active part>4; Keep experts evenly busy>5; Limit the thinking>6
legend: req=prompt, data=KV cache, res=tokens, ctl=limit, bad=stalled
nodes:
user 0,0 laptop - tax app | Uploads long documents and asks short questions.
plan 0,2 green gauge Budget~per question | Sets how many tokens the model may spend on thinking.
router 1,1 orange split Router~by phase | Sends each part of a request to the GPUs that suit it.
mix 2,2 yellow chip Mixed pool~reads, writes | Each GPU does both jobs, in turns.
pre 2,0 yellow chip Prefill~reads | Reads whole prompts. Limited by computing power.
dec 3,1 blue chip Decode~writes | Writes one token at a time. Limited by memory speed.
ea 4,0 green brain Experts 1-4~one GPU | Holds half of the experts of each layer.
eb 4,2 green brain Experts 5-8~one GPU | Holds the other half.
edges: user<>router plan>router router<>mix router>pre pre>dec dec>router/B dec<>ea dec<>eb
== The brief | Problem | One long upload freezes thirty answers
Thirty people watch their answers appear. Then someone uploads a 12,000-token tax form, and all thirty answers **stop for a second and a half**.
The GPU was busy reading. Reading a prompt and writing an answer are different jobs, and here they share one machine.
* Key idea: reading needs computing power, writing needs memory speed. One setting cannot suit both.
assume: The app and its numbers are an example.
add: user router mix
flows: res:mix>router>user req:user>router>mix@1.2 bad:mix>router@2.6
set: 0=1.5 s! 1=slow! 2=all of it 3=no limit
== Split | Concept | Readers and writers get their own GPUs
Send the prompt to a **prefill** pool. When it has been read, hand the result to a **decode** pool that only writes. A long prompt no longer interrupts anybody.
Each pool grows on its own: more readers for long documents, more writers for long answers. One study served up to **7.4 times** the requests within the same time limits.
* Good to know: cutting long prompts into small pieces and mixing them in is the simpler repair. Try that before you run two pools.
+ Prefill pool and decode pool
drop: mix
add: pre dec
flows: req:user>router>pre data:pre>dec@1.6 res:dec>router>user@2.4 res:dec>router>user@2.8
set: 0=no+ 1=steady+
see: inference-2=Two phases of one request
== Move the cache | Numbers | Moving it must beat doing it again
The reader's result is the **KV cache**, and it is large. For a 70B model it takes about 320 KB for each token, so 12,000 tokens are nearly 4 GB.
A 100 Gbit/s network moves that in 0.3 seconds. Over a slow link, reading the prompt again would be faster.
The reader has already written the first word, so this pause falls between the first word and the second.
* Try it: lower the network speed until moving the cache no longer helps.
chips: pre=4 GB to move
assume: The lab assumes 320 KB per token and a reading speed of 8,000 tokens a second.
flows: req:user>router>pre data:pre>dec@1.6 data:pre>dec@1.9 data:pre>dec@2.2
lab: kvmove
== Experts | Concept | A large model that wakes a small part
In a **mixture-of-experts** model each layer holds many small networks, the experts. A router inside the model picks a few of them for each token.
One open model has 671 billion weights and uses 37 billion for each token. You get the knowledge of the large one with the computing of the small one.
The saving is in computing, not in memory. Every expert must be **loaded and ready**, because the next token may need it.
* Try it: compare the memory with the work per token.
+ Experts spread over several GPUs
add: ea eb
flows: req:dec>ea res:ea>dec@0.8 req:dec>eb@1.4 res:eb>dec@2.2
set: 2=a small part+
assume: The lab counts 1 byte per weight and 68 GB of usable memory on each GPU.
lab: moe
== Uneven load | Failure | Everybody asks expert 3
Tax questions keep waking the same experts. One GPU is full while the others wait, and each layer is only as fast as its **slowest expert**.
Watch the load of each expert. Put a second copy of the busy ones on another GPU, and mix many users in one batch so that the choices even out.
* Good to know: each layer also sends data between the GPUs. A small batch on many GPUs can be slower than a normal model on one.
+ A second copy of the busy experts
chips: ea=95% busy; eb=30% busy
flows: req:dec>ea req:dec>ea@0.3 req:dec>ea@0.6 req:dec>eb@0.9 bad:ea>dec@1.4
assume: The two load figures are an example.
== Thinking | Trade-off | You pay for thoughts that nobody reads
Reasoning models write private notes before they answer. Those are **output tokens**: billed as output, and they hold a place on the decode GPUs.
Set a budget for each kind of question. "When is the deadline?" needs none. "Can I deduct this?" may be worth 4,000 tokens.
* Try it: raise the budget and watch the wait before the first visible word.
+ A thinking budget per type of question
add: plan
assume: The lab assumes 60 tokens a second and $10 for a million output tokens.
flows: ctl:plan>router req:user>router>pre@0.5 data:pre>dec@2 res:dec>router>user@3
set: 3=by question+
lab: think
== Recap | Recap | Split the phases, wake a part, limit the thoughts
Give reading and writing their own GPUs when long prompts hurt others. Use experts to save computing, and watch their load. Treat thinking as a budget.
* One line: each method saves one resource and spends another. Know which one you are short of.
flows: ctl:plan>router req:user>router>pre@0.4 data:pre>dec@1.9 req:dec>ea@2.6 req:dec>eb@2.7 res:dec>router>user@3.6
?? A mixture-of-experts model uses 37 of its 671 billion weights per token. How much must fit in GPU memory? | About 37 billion weights, the active ones | *All 671 billion, since any expert may be next | Half of them, because the load is even | The choice changes with each token. Loading an expert on demand would take far longer than using it.
?? Prompts are short and answers are long. What does a separate prefill pool give you? | *Little, because reading hardly interrupts writing | A lot, because long answers need more readers | A lot, because the cache does not have to move | Splitting pays when long prompts disturb others. Here you would run two pools, and move caches, for almost nothing.
@caches | Which cache is which | list | pink | Serving and knowledge
Five stores, two ideas. Know what each one saves before you add it.
level: basic
metrics: Bill for a day / First word after / Answered without the model / Stores in use
learn: Tell the two families apart>2; Follow a question through all five>3; See when storing pays off>4; Store what tools say>5; Choose the first one, and the one to avoid>6
legend: req=question, data=stored, res=answer, job=look up, bad=not found
nodes:
user 0,0 phone - customers | People who wait for a parcel. 60,000 questions a day.
app 1,1 orange loop Assistant~asks the stores first | Looks for stored work, looks things up, then calls the model once.
resp 0,2 cyl - response cache | Finished answers. An exact cache needs the same text, a semantic cache accepts a similar one.
tools 2,2 cyl - tool results | What other systems have said: the state of a parcel, the opening hours.
model 3,1 lilac brain Model~reads, then writes | Reads 10,000 tokens for each question and writes about 200.
prefix 4,0 cyl - prompt cache | The beginning of the prompt, already worked out. Kept for the next request.
kv 4,2 cyl - KV cache | The memory of this one answer while it is written.
edges: user<>app app<>resp app<>tools app<>model model<>prefix model<>kv
== Four percent | Problem | "But we have a cache"
A parcel company has an assistant that costs 1,980 dollars a day. The team stores every answer and returns it when the same question comes again. After a month the bill is **4% lower**.
Nothing is broken. People rarely write the same sentence twice, and most of them ask about **their own** parcel. The money was somewhere else: in 9,000 tokens of rules and examples that travel with every question.
* Key idea: "we have a cache" says nothing. Ask which work it saves, and how much of that work you really have.
assume: The company is made up. A question has 10,000 tokens in and 200 out, at $3 and $15 for a million. The model reads 8,000 tokens a second.
add: user app resp model
flows: req:user>app>resp bad:resp>app@1.2 req:app>model@1.8 res:model>app>user@3
set: 0=$1,900! 1=1.3 s! 2=4%! 3=1
== Two families | Concept | Keep the answer, or keep the reading
A **response cache** keeps finished answers. A hit skips the model completely. An **exact cache** wants the same text, a **semantic cache** accepts a similar one. This is the only family that can give a **wrong answer**.
The other family keeps what the model worked out while it was reading. The **KV cache** belongs to one running chat. A **prefix cache** keeps it for the next request that begins the same. A **prompt cache** is a prefix cache that a model service sells to you. The model still writes a new answer each time.
* Key idea: the first family saves more with each hit, and it can be wrong. The second saves less, and it is safe.
add: prefix kv
chips: resp=keeps answers; prefix=keeps reading
flows: data:resp>app>user data:prefix>model@1.4 data:kv>model@1.4 res:model>app>user@2.4
set: 3=3
see: attention-4=Why a model keeps a KV cache at all
== Five stops | Technique | One question, five places where it can stop
Follow a question from the left. Is the same text in the exact cache? Is a similar one in the semantic cache? Did a tool already say what we need? Is the beginning of the prompt in the prompt cache? Only the rest is read and written, with the KV cache as a helper.
Each store only sees what the one before it **let through**. So a hit rate of 50% in the last one may be a small thing, and 5% in the first one a large thing.
* Try it: send five questions. Look at the place where each one stops, and at what you still pay.
add: tools
flows: req:user>app>resp job:app>tools@1.2 req:app>model@2 data:prefix>model@2.8 data:kv>model@3.2 res:model>app>user@3.8
set: 3=5
assume: Looking up a parcel takes 0.4 seconds. Finding an answer in a store takes 10 to 50 ms.
lab: stopat
== When it pays | Numbers | Storing costs extra, reading costs a tenth
Storing is not free everywhere. One large service takes 1.25 times the normal price to keep a beginning for five minutes, and 2 times for an hour. Each later use costs a tenth. So five minutes pay off from the **second** use, and an hour from the **third**.
Each use starts the clock again. So do not ask how many users you have. Ask how long the **longest gap** between two of them is.
* Try it: make the gap longer than five minutes, then longer than an hour.
> twice in 5 minutes:
>   1.25 + 0.1 = 1.35, not 2
> three times in an hour:
>   2 + 0.1 + 0.1 = 2.2, not 3
flows: req:user>app>model data:model>prefix@1.4 req:user>app>model@2.4 data:prefix>model@3.6
set: 0=$501+ 1=0.3 s+
assume: Prices as of December 2026. Some services take nothing for storing, or keep it longer.
lab: keeppays
see: spend-3=Which change breaks a prompt cache
== What tools said | Technique | The key must hold everything that changes the result
The state of parcel 4471 is asked for three times in one chat. Keep the result. Be clear about what this saves: the **other system's** time and its price. The model still has to read the result, so its tokens stay the same.
The key needs the tool, its input and **who is asking**. Leave out the last one, and a neighbour sees your address. How long you keep it depends on the data: opening hours for a day, the state of a parcel for a minute. An action such as "cancel" is never stored.
* Good to know: the vectors of a text belong here too. As long as text and model stay the same, they never get old.
> key  = tool + input + customer
> keep = opening hours: 1 day
>        parcel:        1 minute
>        cancel, pay:   never
flows: req:user>app job:app>tools@.8 data:tools>app@1.6 req:app>model@2.4 res:model>app>user@3.4
set: 1=0.3 s, no look up+
== Which first | Trade-off | Begin with the one that cannot be wrong
**First the prompt cache.** You move the fixed text to the front, and no answer changes. **Then tool results**, with a clear end for each kind. **The response cache last**, and only for questions with one public answer.
Ask four things. Does the text begin the same? Is the answer the same for everybody? How old may it be? What does a wrong one cost, and who pays?
* Try it: five systems. Say what you would do before you press the button.
flows: data:prefix>model job:app>tools@.8 req:app>resp@1.6 data:resp>app>user@2.4
set: 0=$470+ 2=10%, public only+
assume: 10% of the questions here have one public answer.
lab: firstcache
see: lookalike-1=What it takes to trust a semantic cache
== Recap | Recap | What does it save, and can it be wrong?
Two families: finished answers, and finished reading. Begin with the reading, because it is safe. Give each stored result a key with everything that changes it, and an end.
* One line: before you add a cache, name the work that repeats and put a number on it.
flows: req:user>app>resp job:app>tools@1 req:app>model@1.8 data:prefix>model@2.6 data:kv>model@3 res:model>app>user@3.6
?? Each question carries 14,000 tokens of fixed rules, and no two questions are alike. What do you add first? | An exact cache, because it is never wrong | *A prompt cache, with the rules in front | A semantic cache, because topics repeat | The work that repeats is the reading of the rules. No answer repeats, so a store of answers stays empty.
?? A tool result is stored under "address" and the name of the tool. What will happen? | The model must read the address twice | The address gets old after some months | *Someone sees the address of a stranger | The customer is missing in the key, so the first address fits everybody.
?? The beginning of a prompt comes from the prompt cache. What do you still pay in full? | Nothing, because the work was stored | *The new text and the whole answer | The answer, but none of the new text | Only the reading of the beginning is saved. The rest of the prompt is read, and the answer is written as always.
@lookalike | A semantic cache you can trust | search | green | Serving and knowledge
Two questions look the same and need different answers. Find that out before your users do.
level: intermediate
metrics: Answered from the store / Wrong among them / You find out from / After a change
learn: Why no line separates right from wrong>2; What a wrong hit may cost>3; How to measure it without risk>4; What code must decide first>5; How to clear old answers>6
legend: req=question, data=stored answer, res=answer, ctl=comparison, bad=wrong answer
nodes:
trav 0,0 phone - travellers | They ask about bikes, tickets and trains. 20,000 questions a day.
app 1,1 orange chat Assistant~looks first | Asks the store, and calls the model if nothing fits.
match 2,0 green search Match~how similar? | Turns the question into numbers and finds the nearest stored one.
store 3,-1 cyl - semantic cache | Questions with their finished answers.
model 2,2 lilac brain Model~writes an answer | Costs 2 cents for each question.
judge 3,1 pink scale Comparison~same answer? | Puts the stored answer next to the new one. A person checks a sample.
src 4,0 docs - timetable | The pages that the answers come from.
edges: trav<>app app<>match match<>store app<>model match>judge model>judge src>store
== One traveller | Problem | 31% for free, and one fine
A train company stores the answers of its assistant. When a similar question comes, the stored answer goes out. After a week, 31% of the questions are answered without the model.
Then a traveller asks: "Can I take my bike on the 8:10?" The store knows "Can I take my bike on the 18:10?", and the answer was yes. In the morning rush bikes are not allowed. She pays a **fine of $60**, and she has the chat as proof.
* Key idea: a normal cache can give you an old answer. This one can give you a good answer to **another question**.
assume: The company, its prices and all scores are made up.
add: trav app match store model
flows: req:trav>app>match>store bad:store>match>app>trav@1.8
set: 0=31% 1=nobody knows! 2=a complaint! 3=stays old!
see: gateway-6=The same trap with order numbers
== No line | Concept | Close means the same topic, not the same answer
Each question becomes a list of numbers, and near numbers mean a similar text. "The 8:10" and "the 18:10" differ by one digit, so they are very near. "Bike on board?" and "May I bring my bicycle?" have the same answer, and they are further apart.
So the scores of right and wrong hits **overlap**. A higher line removes both kinds. And the best line is different for each question, so one number for all of them never fits.
* Try it: look for a line without wrong answers. Then look at how many right ones are left.
flows: req:trav>app>match ctl:match>store@1.2 data:store>match@2
assume: 24 pairs with the same answer and 16 that only look alike. Real traffic has fewer of the second kind.
lab: overlap
== The price | Numbers | One mistake eats 300 hits
A hit saves one call: 2 cents. A wrong answer costs a second message, a call to the service desk, sometimes a refund. Say $6 on average. Then one mistake eats the savings of **300 hits**. If more than 1 in 300 is wrong, the store costs more than it saves.
This number does not come from engineers. Ask the person who runs the service desk what a wrong answer costs. For opening hours it is a few cents, for a fine it is $60.
* Try it: take a cheaper model. The saving shrinks, and the mistakes cost the same.
> 6.00 / 0.02 = 300 hits
> limit: 1 / 300 = 0.33% wrong
flows: data:store>match>app>trav req:app>model@1.6
set: 1=limit: 0.33%
lab: hitvalue
== In the shadow | Technique | Let it answer, and do not send it
In **shadow mode** the store writes down what it would have said. The traveller still gets the answer of the model. Then you compare the two, and a person looks at a sample.
How many? If you check 100 hits and none is wrong, up to **3%** can still be wrong. The rule is 3 divided by the number that you checked. For a limit of 0.33% you need 900 without a single mistake.
* Good to know: this tells you if the store agrees with the model, not if the model is right. A stored mistake is repeated every time.
> 0 wrong in 100: below 3%
> 0 wrong in 300: below 1%
> 0 wrong in 900: below 0.33%
+ Shadow mode before the first real answer
add: judge
flows: req:trav>app>match req:app>model@.8 ctl:match>judge@1.8 ctl:model>judge@1.8 res:model>app>trav@2.6
set: 2=a check, before launch+
assume: The rule holds for a certainty of 95% and a random sample.
see: evals-5=How many cases prove something
== Rules first | Solution | Code decides what similarity may not touch
**Never store:** answers about one person, actions, and what is only true right now, such as delays. **Must be equal:** times, dates, places, numbers and the word "not". Take them out of the text and put them into the key. Similarity only judges the rest.
Language, customer and the version of the prompt belong in the key as well.
**Trade-off:** Strict rules cost more than half of the hits and bring the mistakes below the limit. You pay with savings and get trust. The more a mistake costs, the better this deal is.
* Good to know: 31% becomes 12%, and that is a good result. Sometimes an exact cache and a better page with answers are enough. Say so if it is true.
> "Bike on the 8:10?"
> key:  08:10 | en | prompt v12
> text: bike on the [time]?
~ Times, places and "not" must be equal
chips: app=rules first
flows: req:trav>app req:app>match>store@.8 data:store>match>app>trav@2 req:app>model@1.4
set: 0=12% 1=below 0.33%+
== New timetable | Failure | Right on Sunday, wrong on Monday
On Monday a new timetable begins. The stored answers were right when they were written, and now many are not. Three ways to clear them. **Expiry:** each answer ends after a time. **By source:** each answer knows its pages, and leaves when one of them changes. **Version in the key:** a new version, and all old answers are out of reach at once.
By source is the most exact, but somebody must **tell you** about the change. So keep an expiry behind it, for the changes that nobody mentions.
* Try it: three changes, four plans. Find the one that nobody told you about.
+ Each answer knows its source
> answer: "Yes, after 9:00"
> from:   bikes p2, timetable v7
> ends:   after 24 hours
add: src
flows: ctl:src>store req:trav>app>match>store@1 req:app>model@2.6 res:model>app>trav@3.4
set: 3=gone at once+
lab: staleplan
see: cache-4=Old copies in any cache
== Recap | Recap | Price it, shadow it, rule it, clear it
Similar is not the same. Work out how many wrong hits you can afford, prove it in the shadow, let code compare times and names, and clear answers with their source. If the sum does not work, leave it out.
* One line: a semantic cache is a decision about risk that looks like a decision about speed.
flows: req:trav>app>match>store ctl:match>judge@1.6 ctl:src>store@2.2 data:store>match>app>trav@2.8
?? You checked 150 hits in shadow mode, and none was wrong. What can you promise? | That the store makes no mistakes | *That fewer than about 2% are wrong | That fewer than 1 in 1,000 are wrong | 3 / 150 is 2%. A clean sample limits the share of mistakes, it does not bring it to zero.
?? A hit saves 1 cent and a wrong answer costs $5. How many wrong hits can you afford? | At most 1 in 50 | *At most 1 in 500 | At most 1 in 5,000 | 5 / 0.01 = 500. One mistake eats the savings of 500 hits.
?? The fares change on 1 January, and you know it in advance. What clears the answers best? | A higher line for similarity on that day | An expiry of 24 hours for all of the answers | *Delete the answers that came from the fares | Those are gone at once, and the rest stays. With an expiry, old fares can go out for a whole day.
*/});

// Labs
{
const MODELS = { '8b': ['8B, BF16', 16, 128], '70b': ['70B, BF16', 140, 320], '70q': ['70B, FP8', 70, 320], '405q': ['405B, FP8', 405, 504] };
const kvFit = ({ model, gpus, ctx }) => {
  const [, w, kb] = MODELS[model], g = +gpus, total = 80 * g, over = 6 * g, free = total - over - w;
  return { w, total, over, free, chats: free > 0 ? Math.floor(free * 1048576 / kb / (2 ** ctx * 1024)) : 0 };
};
const JOBS = [['A', 3], ['B', 5], ['C', 11], ['D', 4], ['E', 4], ['F', 3], ['G', 5], ['H', 4], ['I', 3]];
const schedule = (mode, slots = 4, width = 16) => {
  const grid = Array.from({ length: slots }, () => []), q = JOBS.map(j => [...j]);
  if (mode === 'static') while (q.length) {
    const b = q.splice(0, slots), len = Math.max(...b.map(j => j[1]));
    grid.forEach((r, i) => { for (let t = 0; t < len; t++) r.push(b[i] ? (t < b[i][1] ? b[i][0] : '') : ''); });
  } else while (q.length) {
    const r = grid.reduce((m, x) => x.length < m.length ? x : m), [n, l] = q.shift();
    for (let t = 0; t < l; t++) r.push(n);
  }
  return grid.map(r => Array.from({ length: width }, (_, t) => r[t] || ''));
};
const costOf = ({ dau, req, inp, out, hit }) => {
  const r = dau * 1e6 * req, ti = r * inp, to = r * out;
  return { tokens: ti + to, outAvg: to / 86400, gpus: Math.ceil(3 * to / 86400 / 2500 * 1.3), usd: (ti * (1 - .9 * hit / 100) + to * 4) / 1e6 };
};
const CACHE_Q = [['how do I reset my password', 'reset my password?', .97, 1, 0], ['cancel order 456', 'cancel order 123', .96, 0, 1], ['password reset steps', 'reset my password?', .94, 1, 0], ['forgot my login, help', 'reset my password?', .89, 1, 0], ['change my email', 'reset my password?', .85, 0, 0]];
const cacheRun = ({ th, ids }) => CACHE_Q.map(([q, near, sim, same, id]) => ({ q, near, sim, res: ids && id ? 'skip' : sim >= th / 100 ? (same ? 'hit' : 'wrong') : 'miss' }));
const DOCS = [['Salary bands 2026', .91, 'hr'], ['Executive bonus plan', .90, 'exec'], ['Contractor rate card', .87, 'hr'], ['Pay review FAQ', .84, 'all'], ['Payroll calendar', .78, 'all'], ['Engineering levels', .75, 'eng'], ['Benefits overview', .70, 'all']];
const USERS = { con: ['Contractor', ['all']], eng: ['Engineer', ['all', 'eng']], hr: ['HR partner', ['all', 'hr']] };
const aclRun = ({ user, mode }) => {
  const g = USERS[user][1], ok = d => g.includes(d[2]);
  const prompt = mode === 'pre' ? DOCS.filter(ok).slice(0, 3) : mode === 'post' ? DOCS.slice(0, 3).filter(ok) : DOCS.slice(0, 3);
  return { prompt, leaks: prompt.filter(d => !ok(d)).length, ok };
};
const HY = {
  code: { q: 'error E4012', right: 0, d: [['E4012 runbook', 1, 4], ['Claim errors overview', 2, 1], ['Retry policy', 3, 3], ['E4021 runbook', 0, 2]] },
  mean: { q: 'why is my claim stuck', right: 0, d: [['Pending claims guide', 4, 1], ['Claim SLA policy', 3, 2], ['Claim form template', 2, 3], ['Stuck printer FAQ', 1, 0]] }
};
const hyRun = ({ query, mode }) => {
  const { d, right } = HY[query], rr = r => r ? 1 / (60 + r) : 0;
  const s = ([, b, v], i) => mode === 'bm' ? rr(b) : mode === 'vec' ? rr(v) : mode === 'rrf' ? rr(b) + rr(v) : (i === right ? 1 : 0) + rr(b) + rr(v);
  return d.map((x, i) => ({ t: x[0], b: x[1], v: x[2], s: s(x, i), right: i === right })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
};
const conflictRun = ({ rule, wiki }) => {
  const d = [{ t: 'HR policy v2', y: 2023, au: 1, sim: .93, a: '45 days' }, { t: 'Team wiki', y: wiki ? 2026 : 2024, au: 0, sim: .91, a: 'about a month' }, { t: 'HR policy v3', y: 2025, au: 1, sim: .90, a: '30 days' }];
  const cmp = { sim: (a, b) => b.sim - a.sim, new: (a, b) => b.y - a.y, auth: (a, b) => b.au - a.au || b.y - a.y }[rule];
  return d.sort(cmp);
};
const KINDS = {
  work: ['Working', 'The context window of this call', 'one call', 'Your last question and the search results beside it'],
  sess: ['Session', 'A rolling summary of this chat', 'one chat', '"We are planning a trip, budget agreed"'],
  sem: ['Semantic', 'Facts about you', 'long-term', '"Vegetarian", "lives in Pune"'],
  epi: ['Episodic', 'Things that happened', 'long-term', '"Booked a Goa trip in May"'],
  proc: ['Procedural', 'How you like things done', 'long-term', '"Short answers, code first"']
};
const MSGS = [['Where should we go in May?', 900], ['Goa or Hampi?', 700], ['Compare the trains', 1600], ['Budget is 40K', 500], ['Find a veg hotel', 1400], ['Only near the beach', 800], ['Book the second one', 600]];
const pageRun = ({ win, sum }) => {
  let left = win - 800 - (sum ? 300 : 0); const keep = MSGS.map(() => false);
  for (let i = MSGS.length - 1; i >= 0 && MSGS[i][1] <= left; i--) { keep[i] = true; left -= MSGS[i][1]; }
  return { keep, used: win - left };
};
const SAID = { pune: ['I live in Pune', 'city', 'lives in Pune'], veg: ['I am vegetarian', 'diet', 'vegetarian'], thx: ['Great, thanks!', null], blr: ['I moved to Bengaluru', 'city', 'lives in Bengaluru'], del: ['Forget my diet', 'diet', null] };
const remember = (s, id) => {
  const [msg, key, fact] = SAID[id], old = s.mem.find(m => m.key === key);
  if (!key) return { ...s, op: ['SKIP', msg, 'nothing worth keeping'] };
  if (!s.on) return fact ? { ...s, mem: [...s.mem, { key, fact }], op: ['ADD', msg, 'no comparison made'] } : { ...s, mem: [...s.mem, { key: 'note', fact: 'said: forget my diet' }], op: ['ADD', msg, 'stored as one more fact'] };
  if (!fact) return { ...s, mem: s.mem.filter(m => m.key !== key), op: [old ? 'DELETE' : 'SKIP', msg, old ? 'removed ' + old.fact : 'nothing to delete'] };
  if (old && old.fact === fact) return { ...s, op: ['SKIP', msg, 'already known'] };
  return { ...s, mem: [...s.mem.filter(m => m.key !== key), { key, fact }], op: old ? ['UPDATE', msg, `replaces "${old.fact}"`] : ['ADD', msg, 'new fact'] };
};
const FACTS = [['vegetarian', 8, 50, { din: 98, trip: 55, code: 2 }], ['lives in Bengaluru', 10, 90, { din: 60, trip: 80, code: 3 }], ['booked a Goa trip in May', 14, 40, { din: 10, trip: 95, code: 1 }], ['prefers Python, type hints', 12, 70, { din: 1, trip: 1, code: 97 }], ['allergic to peanuts', 10, 30, { din: 95, trip: 30, code: 1 }], ['asked about chess once', 11, 20, { din: 2, trip: 4, code: 5 }]];
const recallRun = ({ ask, budget }) => {
  let left = budget;
  return FACTS.map(([f, tok, rec, rel]) => ({ f, tok, s: Math.round(.7 * rel[ask] + .3 * rec), rel: rel[ask] })).sort((a, b) => b.s - a.s).map(x => { const on = x.tok <= left; if (on) left -= x.tok; else left = 0; return { ...x, on }; });
};
const redactText = t => [[/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]'], [/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN]'], [/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, '[AADHAAR]'], [/(\+\d{1,3}[ -]?)?\b\d{5}[ -]?\d{5}\b/g, '[PHONE]']].reduce((s, [re, m]) => s.replace(re, m), t);
const breakerStep = s => {
  const next = { ...s, tick: s.tick + 1 }, up = !s.down;
  const log = (t, tone) => [[`Request ${next.tick}`, t, tone], ...s.log].slice(0, 5);
  if (s.st === 'closed') return up ? { ...next, fails: 0, log: log('A answered', 'good') } : { ...next, fails: s.fails + 1, st: s.fails + 1 >= 3 ? 'open' : 'closed', cool: 4, log: log(s.fails + 1 >= 3 ? 'A timed out, breaker opens' : 'A timed out, then B', 'bad') };
  if (s.st === 'open') return s.cool > 1 ? { ...next, cool: s.cool - 1, log: log('straight to B') } : { ...next, cool: 0, st: 'half', log: log('straight to B, cool-down over') };
  return up ? { ...next, st: 'closed', fails: 0, log: log('test call worked, breaker closes', 'good') } : { ...next, st: 'open', cool: 4, log: log('test call failed, stays open', 'bad') };
};
const RANKS = [1, 1, 2, 3, 4, 5, 9, 14, 0, 0];
const ANSWERS = { good: ['Clean the filter', [['E21 means a blocked filter', 1], ['The filter is behind the lower panel', 1]]], mixed: ['Clean the filter, then call', [['E21 means a blocked filter', 1], ['The part number is 8841', 0], ['The repair is free for five years', 0]]], other: ['How to clean the drum', [['Run the drum empty at 90 degrees', 1], ['Do this once a month', 1]]] };
const SPARSE = { dense: ['Normal, 70B', 70, 70], small: ['Experts, 47B', 47, 13], large: ['Experts, 671B', 671, 37] };
// Which cache is which
const CACHE_STOPS = {
  same: ['Same text again', '"What are your opening hours?"', ['found, stop here', 'not reached', 'not reached', 'not reached', 'not reached'], 'exact'],
  other: ['Other words', '"When can I come to you?"', ['no such text', 'similar, stop here', 'not reached', 'not reached', 'not reached'], 'semantic'],
  again: ['My parcel, again', '"And where is it now?", 30 seconds later', ['personal, never stored', 'personal, never stored', 'found, no look up', 'beginning found', 'helps while writing'], 'tool'],
  first: ['My parcel, first time', '"Where is parcel 4471?"', ['personal, never stored', 'personal, never stored', 'missing, look it up', 'beginning found', 'helps while writing'], 'none'],
  night: ['First one at night', '"Where is parcel 9023?", after two quiet hours', ['personal, never stored', 'personal, never stored', 'missing, look it up', 'ended, stored again', 'helps while writing'], 'cold']
};
const stopRun = ({ q, p }) => {
  const kind = CACHE_STOPS[q][3], cached = p && kind !== 'cold';
  if (kind === 'exact' || kind === 'semantic') return { cost: 0, time: kind === 'exact' ? .01 : .05 };
  return { cost: (9000 * (cached ? .1 : p ? 1.25 : 1) + 1000) * 3 / 1e6 + .003, time: .1 + (cached ? 1000 : 10000) / 8000 + (kind === 'tool' ? 0 : .4) };
};
const STORE_PLANS = [['Nothing stored', 0, 1], ['Kept for 5 minutes', 5, 1.25], ['Kept for an hour', 60, 2]];
const planCost = ([, keep, write], { gap, n }) => (gap <= keep ? write + .1 * (n - 1) : write * n) * 9000 * 3 / 1e6;
const CACHE_KINDS = { prompt: ['Prompt cache'], tool: ['Tool results'], resp: ['Response cache'] };
const CACHE_JOBS = {
  coder: ['Coding agent', '40 rounds for one job. Each round sends the whole history.', { prompt: ['good', 'Yes, first. The history is most of the bill, and each round begins like the last one.'], tool: ['warn', 'With care. A file that was edited is not the file that was read. Each edit must clear it.'], resp: ['bad', 'No. No two jobs are the same, and an old answer talks about old code.'] }],
  faq: ['Questions on a city page', '200 questions, asked 5,000 times a day. The same answer for everybody.', { prompt: ['warn', 'It helps a little. But the model still writes the same answer thousands of times.'], tool: ['bad', 'There are no tools here, so there is nothing to keep.'], resp: ['good', 'Yes, first. One public answer for each question. Clear it when the page changes.'] }],
  doctor: ['Letters of a hospital', 'Each letter is about one patient. The writing rules are the same for all.', { prompt: ['good', 'Yes, and only for the rules. They come first, and the patient comes after them.'], tool: ['warn', 'Only with the patient in the key and a very short end. New values arrive all day.'], resp: ['bad', 'Never. Two patients with similar words are still two patients.'] }],
  texts: ['Product texts at night', '100,000 calls with the same long instruction, one after the other.', { prompt: ['good', 'Yes, first. The next call comes in less than a second, so the beginning never ends.'], tool: ['bad', 'No tools, nothing to keep.'], resp: ['warn', 'An exact cache pays off if many products have the same text. Count them first.'] }],
  trader: ['Prices on a market', '"What does copper cost now?" The answer is old after a second.', { prompt: ['good', 'Yes. The rules in front stay the same, and the price is looked up each time.'], tool: ['warn', 'For a second at most, and show the time next to the price.'], resp: ['bad', 'No. The question repeats, and the answer does not. That is the trap.'] }]
};
// A semantic cache you can trust
const SAME_ANSWER = [99, 98, 97.5, 97, 96.5, 96, 95.5, 95, 94.5, 94, 93.5, 93, 92, 91.5, 91, 90, 89.5, 88.5, 88, 87, 86, 85, 83.5, 82];
const LOOKALIKES = [98.5, 97, 95.5, 94.5, 93, 91.5, 90.5, 89, 88, 87, 86, 85, 84.5, 83, 82, 81];
const CLEARING = { day: ['Expiry, 24 h'], hour: ['Expiry, 1 h'], source: ['By source'], version: ['Version in key'] };
const NEWS = { table: ['New timetable', 65, true], rule: ['One bike rule', 3, true], quiet: ['Changed quietly', 3, false] };
const clearRun = ({ p, n, net }) => {
  const [, part, told] = NEWS[n], timed = { day: 24, hour: 1 }[p], wrong = timed ?? (told ? 0 : net ? 24 : null);
  return { wrong, gone: timed || !told ? 0 : p === 'source' ? part : 100, hits: p === 'hour' ? 5 : 12 };
};
// Snapshot replay: generated from docs/knowledge-lab/showcase.json, not an inference endpoint.
const KNOWLEDGE_BENCHMARK = {"questions":60,"answerable":48,"unsupported":12,"passages":221,"methods":[{"id":"bm25","label":"Lexical BM25","complete":36,"recall":0.7916666666666666,"p95Ms":101.42342910006616},{"id":"combined","label":"Hybrid and linked concepts with verification","complete":34,"recall":0.8055555555555556,"p95Ms":185.4873934001034},{"id":"dense","label":"MiniLM cosine","complete":38,"recall":0.8263888888888888,"p95Ms":121.47315465014117},{"id":"graph","label":"Hybrid plus one hop","complete":38,"recall":0.8472222222222222,"p95Ms":173.9821064499551},{"id":"grep","label":"Token overlap plus phrase","complete":18,"recall":0.4340277777777778,"p95Ms":127.17633790002758},{"id":"hybrid","label":"Equal lexical and dense RRF","complete":38,"recall":0.8506944444444444,"p95Ms":169.95375500011951},{"id":"icm","label":"Hybrid with scripted verification","complete":38,"recall":0.8506944444444444,"p95Ms":184.2769457999338},{"id":"okf","label":"Linked concept citations","complete":16,"recall":0.3611111111111111,"p95Ms":13.155938099896497},{"id":"plain","label":"Direct concept citations","complete":17,"recall":0.3888888888888889,"p95Ms":23.53456030002683}],"notes":["Complete requires every evidence group in the top five. Recall averages the fraction covered over 48 answerable questions.","Public, date-valid current or superseded sources only. Highest priority then latest start per version group. Tied winners retained. Zero eligibility violations.","Four unresolved conflicts require both sources. Alternatives within a group are interchangeable. All 20 group pairs disjoint.","44 real and 16 synthetic. Single author, no second human adjudicator. No exact development matches, three close semantic overlaps and one partial overlap.","Warm p95 includes workflow stages across 180 timings per method. One cold query per method measured separately.","Unsupported retrieval is separate. No generation, long-context run, answer accuracy or abstention assessment.","First query ID per category plus first unresolved conflict, sorted lexicographically within each selection."],"cases":[{"id":"000396abbc86fd9d","label":"unsupported","question":"How many milliseconds does offloading add per generated token on an A100 for a 4096-token prompt?","asOf":"2026-03-12","kind":"real · unsupported","groups":[],"records":{"bm25":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L181-195","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"kv_cache@v4.47.1","line":"L46-60","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"preprocessing@v4.47.1","line":"L376-390","group":""}]},"combined":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"generation_strategies@v4.47.1","line":"L466-480","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""}]},"dense":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L466-480","group":""},{"source":"generation_strategies@v4.47.1","line":"L76-90","group":""},{"source":"generation_strategies@v4.47.1","line":"L406-420","group":""},{"source":"generation_strategies@v4.47.1","line":"L226-240","group":""}]},"graph":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L286-300","group":""},{"source":"generation_strategies@v4.47.1","line":"L466-480","group":""},{"source":"generation_strategies@v4.47.1","line":"L151-165","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""}]},"grep":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L181-195","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"kv_cache@v4.47.1","line":"L46-60","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""}]},"hybrid":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L466-480","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""},{"source":"generation_strategies@v4.47.1","line":"L166-180","group":""},{"source":"generation_strategies@v4.47.1","line":"L286-300","group":""}]},"icm":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L466-480","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""},{"source":"generation_strategies@v4.47.1","line":"L166-180","group":""},{"source":"generation_strategies@v4.47.1","line":"L286-300","group":""}]},"okf":{"covered":0,"hits":[{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""}]},"plain":{"covered":0,"hits":[{"source":"serialization@v4.47.1","line":"L91-105","group":""}]}}},{"id":"05977483f2b80476","label":"version conflict","question":"An April Orchid relay test used port 4000. By how much and in which direction should I adjust that number?","asOf":"2026-04-12","kind":"synthetic · version conflict","groups":[["relay@1 L1-1"]],"records":{"bm25":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"training@v4.47.1","line":"L31-45","group":""},{"source":"kv_cache@v4.47.1","line":"L31-45","group":""},{"source":"kv_cache@v4.47.1","line":"L46-60","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L76-90","group":""}]},"combined":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"south@1","line":"L1-1","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"training@v4.47.1","line":"L31-45","group":""}]},"dense":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"south@1","line":"L1-1","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L91-105","group":""},{"source":"generation_strategies@v4.47.1","line":"L196-210","group":""}]},"graph":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"south@1","line":"L1-1","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"training@v4.47.1","line":"L31-45","group":""}]},"grep":{"covered":0,"hits":[{"source":"kv_cache@v4.47.1","line":"L31-45","group":""},{"source":"training@v4.47.1","line":"L31-45","group":""},{"source":"generation_strategies@v4.47.1","line":"L181-195","group":""},{"source":"kv_cache@v4.47.1","line":"L46-60","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":""}]},"hybrid":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"training@v4.47.1","line":"L31-45","group":""},{"source":"kv_cache@v4.47.1","line":"L31-45","group":""},{"source":"south@1","line":"L1-1","group":""}]},"icm":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"training@v4.47.1","line":"L31-45","group":""},{"source":"kv_cache@v4.47.1","line":"L31-45","group":""},{"source":"south@1","line":"L1-1","group":""}]},"okf":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"north@1","line":"L1-1","group":""},{"source":"south@1","line":"L1-1","group":""}]},"plain":{"covered":1,"hits":[{"source":"relay@1","line":"L1-1","group":"Gold 1"},{"source":"north@1","line":"L1-1","group":""},{"source":"south@1","line":"L1-1","group":""}]}}},{"id":"0d6f97ca46bd6284","label":"semantic","question":"Our published weights work in a colleague’s other deep learning framework but take longer to open. What extra work might be happening, and how can we prevent it?","asOf":"2026-04-12","kind":"real · semantic","groups":[["model_sharing@v4.47.1 L76-90"]],"records":{"bm25":{"covered":0,"hits":[{"source":"generation_strategies@v4.47.1","line":"L181-195","group":""},{"source":"training@v4.47.1","line":"L16-30","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""},{"source":"kv_cache@v4.47.1","line":"L316-330","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L46-60","group":""}]},"combined":{"covered":0,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"preprocessing@v4.47.1","line":"L271-285","group":""},{"source":"training@v4.47.1","line":"L16-30","group":""},{"source":"preprocessing@v4.47.1","line":"L106-120","group":""}]},"dense":{"covered":0,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""},{"source":"kv_cache@v4.47.1","line":"L181-195","group":""}]},"graph":{"covered":0,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"training@v4.47.1","line":"L16-30","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""}]},"grep":{"covered":0,"hits":[{"source":"kv_cache@v4.47.1","line":"L31-45","group":""},{"source":"kv_cache@v4.47.1","line":"L316-330","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L181-195","group":""}]},"hybrid":{"covered":0,"hits":[{"source":"training@v4.47.1","line":"L16-30","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""}]},"icm":{"covered":0,"hits":[{"source":"training@v4.47.1","line":"L16-30","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""}]},"okf":{"covered":0,"hits":[{"source":"preprocessing@v4.47.1","line":"L271-285","group":""},{"source":"preprocessing@v4.47.1","line":"L106-120","group":""},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""}]},"plain":{"covered":0,"hits":[{"source":"preprocessing@v4.47.1","line":"L271-285","group":""},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""}]}}},{"id":"0e13906b434c7964","label":"multi hop","question":"How do WordPiece and Unigram decide which vocabulary change to make, and in which direction does each change the vocabulary?","asOf":"2026-11-12","kind":"real · multi hop","groups":[["tokenizer_summary@v4.47.1 L211-225"],["tokenizer_summary@v4.47.1 L241-255"]],"records":{"bm25":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"tokenizer_summary@v4.47.1","line":"L31-45","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L46-60","group":""}]},"combined":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"training@v4.47.1","line":"L136-150","group":""}]},"dense":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L151-165","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"tokenizer_summary@v4.47.1","line":"L181-195","group":""}]},"graph":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"preprocessing@v4.47.1","line":"L106-120","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"tokenizer_summary@v4.47.1","line":"L31-45","group":""}]},"grep":{"covered":1,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L136-150","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""}]},"hybrid":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"tokenizer_summary@v4.47.1","line":"L31-45","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L181-195","group":""}]},"icm":{"covered":2,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L226-240","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L241-255","group":"Gold 2"},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"tokenizer_summary@v4.47.1","line":"L31-45","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L181-195","group":""}]},"okf":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"training@v4.47.1","line":"L136-150","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"preprocessing@v4.47.1","line":"L106-120","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""}]},"plain":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L211-225","group":"Gold 1"},{"source":"training@v4.47.1","line":"L136-150","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""}]}}},{"id":"22d59fc619d3952f","label":"direct","question":"Which three kinds of revision identifiers can I use to pin a Hub model?","asOf":"2026-03-12","kind":"real · direct","groups":[["model_sharing@v4.47.1 L31-45"]],"records":{"bm25":{"covered":1,"hits":[{"source":"tokenizer_summary@v4.47.1","line":"L16-30","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""}]},"combined":{"covered":1,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"}]},"dense":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L226-232","group":""},{"source":"model_sharing@v4.47.1","line":"L136-150","group":""},{"source":"model_sharing@v4.47.1","line":"L166-180","group":""}]},"graph":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L136-150","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L16-30","group":""},{"source":"model_sharing@v4.47.1","line":"L166-180","group":""}]},"grep":{"covered":0,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L46-60","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L61-75","group":""},{"source":"generation_strategies@v4.47.1","line":"L106-120","group":""},{"source":"generation_strategies@v4.47.1","line":"L31-45","group":""}]},"hybrid":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L136-150","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L16-30","group":""},{"source":"model_sharing@v4.47.1","line":"L166-180","group":""}]},"icm":{"covered":1,"hits":[{"source":"model_sharing@v4.47.1","line":"L46-60","group":""},{"source":"model_sharing@v4.47.1","line":"L31-45","group":"Gold 1"},{"source":"model_sharing@v4.47.1","line":"L136-150","group":""},{"source":"tokenizer_summary@v4.47.1","line":"L16-30","group":""},{"source":"model_sharing@v4.47.1","line":"L166-180","group":""}]},"okf":{"covered":0,"hits":[{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"training@v4.47.1","line":"L136-150","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L106-120","group":""}]},"plain":{"covered":0,"hits":[{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"kv_cache@v4.47.1","line":"L151-165","group":""},{"source":"kv_cache@v4.47.1","line":"L136-150","group":""}]}}},{"id":"3833ed0eef4d409e","label":"unresolved conflict","question":"What job limits are reported for Orchid in February, and can I quote a single agreed quota?","asOf":"2026-02-12","kind":"synthetic · version conflict","groups":[["north@1 L1-1"],["south@1 L1-1"]],"records":{"bm25":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L151-165","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""}]},"combined":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"relay@1","line":"L1-1","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""}]},"dense":{"covered":2,"hits":[{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"relay@1","line":"L1-1","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L181-195","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L121-135","group":""}]},"graph":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"relay@1","line":"L1-1","group":""},{"source":"generation_strategies@v4.47.1","line":"L61-75","group":""},{"source":"performance@v4.47.1","line":"L46-60","group":""}]},"grep":{"covered":0,"hits":[{"source":"pipeline_tutorial@v4.47.1","line":"L166-180","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L136-150","group":""},{"source":"kv_cache@v4.47.1","line":"L316-330","group":""},{"source":"kv_cache@v4.47.1","line":"L361-375","group":""},{"source":"performance@v4.47.1","line":"L16-30","group":""}]},"hybrid":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"performance@v4.47.1","line":"L46-60","group":""},{"source":"relay@1","line":"L1-1","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L151-165","group":""}]},"icm":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"performance@v4.47.1","line":"L46-60","group":""},{"source":"relay@1","line":"L1-1","group":""},{"source":"pipeline_tutorial@v4.47.1","line":"L151-165","group":""}]},"okf":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"model_sharing@v4.47.1","line":"L121-135","group":""},{"source":"relay@1","line":"L1-1","group":""}]},"plain":{"covered":2,"hits":[{"source":"north@1","line":"L1-1","group":"Gold 1"},{"source":"south@1","line":"L1-1","group":"Gold 2"},{"source":"serialization@v4.47.1","line":"L91-105","group":""},{"source":"relay@1","line":"L1-1","group":""}]}}}],"provenance":{"snapshot":"81f6406da04a0877ffbd17a58a8f676ddfd139ed4be64d7eae54113af2e730cd","code":"46f8059ce0e37dcdbf9fb3091cb6e173cb05a5df41f50c3785190cd4378cdd24","requestHash":"61ffb65ebb33779f68dfd85f1839c6719d41aa3ceee674a6ff91abb570add9b7","labelsHash":"b678b7e5695f0118c3f003e7e47f065a2cea8532c77411120eeb49eb5f6a0cab","resultHash":"391dce09d6c8e2e5b13d10eaa0b679ef59d723c317a0593fdbabbe2762411fa0","receiptHash":"a0e2a79d9e0bbbf17e2fc3826765c218ead6b21ad7dff68c7ca0e8aa2564f845","runId":"heldout1","manifestHash":"2ac9428fae982677b42f32357c7087c03b12996e2a8fb08bc0d68a9ae5d2607a"}};
const KNOWLEDGE_WORKFLOW = {"cases":{"000396abbc86fd9d":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-03-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-03-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}]},"05977483f2b80476":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-04-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map quota = both."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-04-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map quota = both."}]},"0d6f97ca46bd6284":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-04-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-04-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}]},"0e13906b434c7964":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-11-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-11-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}]},"22d59fc619d3952f":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-03-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-03-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map empty."}]},"3833ed0eef4d409e":{"icm":[{"stage":"01","detail":"12 allowed sources as of 2026-02-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map quota = both."}],"combined":[{"stage":"01","detail":"12 allowed sources as of 2026-02-12."},{"stage":"02","detail":"20 candidates recorded, 5 passages selected."},{"stage":"03","detail":"5 passage IDs verified. Conflict map quota = both."}]}},"provenance":{"snapshot":"81f6406da04a0877ffbd17a58a8f676ddfd139ed4be64d7eae54113af2e730cd","resultHash":"391dce09d6c8e2e5b13d10eaa0b679ef59d723c317a0593fdbabbe2762411fa0","receiptHash":"a0e2a79d9e0bbbf17e2fc3826765c218ead6b21ad7dff68c7ca0e8aa2564f845","source":"warm0/{caseId}/{method}/01.json, 02.json, 03.json"}};
const knowledgeMetric = (metric, m) => ({
  complete: [m.complete * 100 / KNOWLEDGE_BENCHMARK.answerable, m.complete + '/' + KNOWLEDGE_BENCHMARK.answerable],
  recall: [m.recall * 100, num(m.recall * 100, 1) + '%'],
  latency: [m.p95Ms * 100 / Math.max(...KNOWLEDGE_BENCHMARK.methods.map(x => x.p95Ms), 0.001), num(m.p95Ms, 2) + ' ms']
})[metric];
const KNOWLEDGE_METHOD_LABELS = { grep: 'Grep', bm25: 'BM25', dense: 'Dense (MiniLM)', hybrid: 'Hybrid RRF', plain: 'Plain curated', okf: 'OKF linked', graph: 'Graph one-hop', icm: 'ICM-style + hybrid', combined: 'Combined' };
const KNOWLEDGE_METHOD_ORDER = Object.keys(KNOWLEDGE_METHOD_LABELS);
const knowledgeMethods = KNOWLEDGE_METHOD_ORDER.map(id => KNOWLEDGE_BENCHMARK.methods.find(m => m.id === id));
const knowledgeMethodOptions = knowledgeMethods.map(m => [m.id, KNOWLEDGE_METHOD_LABELS[m.id]]);
const knowledgeCaseOrder = ['direct', 'semantic', 'multi hop', 'version conflict', 'unresolved conflict', 'unsupported'];
const knowledgeCases = knowledgeCaseOrder.map(label => KNOWLEDGE_BENCHMARK.cases.find(c => c.label === label));
const knowledgeCaseOptions = knowledgeCases.map(c => [c.id, c.label]);
const knowledgeComparison = s => {
  const labels = { complete: 'All required evidence groups found', recall: 'Average required evidence groups found', latency: 'Warm p95 retrieval latency (lower is better)' };
  const header = say(KNOWLEDGE_BENCHMARK.questions + ' questions · ' + KNOWLEDGE_BENCHMARK.answerable + ' answerable · ' + KNOWLEDGE_BENCHMARK.unsupported + ' unsupported. ' + KNOWLEDGE_BENCHMARK.passages + ' pinned passages.');
  return header + say(labels[s.metric]) + knowledgeMethods.map(m => { const [width, value] = knowledgeMetric(s.metric, m); return bar(esc(KNOWLEDGE_METHOD_LABELS[m.id]), width, esc(value), s.metric === 'latency' ? 'l' : 'g'); }).join('') +
    rows(KNOWLEDGE_BENCHMARK.notes.map(n => [esc(n), ''])) + say('Answer quality was not measured. These are retrieval results, not model correctness or abstention. The corpus is small; do not generalize the result to every system.', 'warn');
};
// Break long source identifiers on narrow screens without changing their text.
const knowledgeLocator = text => esc(text).replace(/([_@/.-])/g, '$1<wbr>');
const knowledgeReplay = s => {
  const c = KNOWLEDGE_BENCHMARK.cases.find(q => q.id === s.caseId);
  const r = c.records[s.method];
  const stages = KNOWLEDGE_WORKFLOW.cases[c.id][s.method];
  const gold = c.groups.length ? c.groups.map((g, i) => ['Group ' + (i + 1), g.map(knowledgeLocator).join(' or ')]) : [['None', 'Unsupported by this corpus']];
  const hits = r.hits.map((h, i) => [esc('#' + (i + 1)) + ' ' + knowledgeLocator(h.source) + '<small>' + esc(h.line) + '</small>', esc(h.group || 'Outside gold')]);
  return say(esc(c.question)) + figs([['Recorded retrieval', esc(KNOWLEDGE_METHOD_LABELS[s.method])], ['Gold evidence', c.groups.length ? r.covered + '/' + c.groups.length + ' groups' : 'No gold groups'], ['As of date', esc(c.asOf)], ['Case', esc(c.kind)]]) +
    say('Gold evidence', '') + rows(gold) + say('Recorded ranking', '') + (hits.length ? rows(hits) : say('No passages returned.')) +
    (stages ? say('Recorded workflow stages (first warm run)') + rows(stages.map(t => [esc('Stage ' + t.stage + ' · ' + t.detail), ''])) + say('Stage verification checks passage integrity and eligibility. The conflict map is a source check, not an answer; no per-stage timing was measured.') : '') +
    say(c.groups.length ? (r.covered === c.groups.length ? 'All required gold groups are present. That does not establish answer correctness.' : 'One or more required gold groups are missing.') : 'This question is unsupported. Retrieved passages are not an answer.', c.groups.length && r.covered === c.groups.length ? 'good' : 'warn');
};

Object.assign(LABS, {
  latency: { title: 'Time for one request', init: { inp: 2000, out: 500 },
    ui: [range('inp', 'Prompt tokens', 500, 32000, 500), range('out', 'Answer tokens', 50, 2000, 50)],
    out: s => { const a = s.inp / 8000, b = (s.out - 1) * .025, t = a + b; return `<div class="split"><b class="o" style="width:${a / t * 100}%"></b><b class="g" style="width:${b / t * 100}%"></b></div>` + figs([['Prefill: first token after', secs(a), 'o'], ['Decode: writing the rest', secs(b), 'g'], ['Total', secs(t)]]) + say('Assumes 8,000 prompt tokens/s and 25 ms per output token.'); } },
  kv: { title: 'How many chats fit?', init: { model: '8b', gpus: '1', ctx: 2 },
    ui: [seg('model', 'Model', Object.entries(MODELS).map(([k, m]) => [k, m[0]])), seg('gpus', 'H100 GPUs', ['1', '2', '4', '8'].map(x => [x, x])), range('ctx', 'Tokens in each chat', 0, 6, 1, v => 2 ** v + 'K')],
    out: s => { const r = kvFit(s), p = x => x / r.total * 100; return r.free <= 0 ? say(`The weights need ${r.w} GB, but only ${r.total - r.over} GB is usable. Add GPUs or use fewer bits.`, 'bad') : `<div class="split tall"><b class="y" style="width:${p(r.w)}%">${p(r.w) > 25 ? "weights " : ""}${r.w}</b><b class="n" style="width:${p(r.over)}%"></b><b class="l" style="width:${p(r.free)}%">KV ${r.free} GB</b></div>` + figs([['Chats running at once', num(r.chats), 'l'], ['KV cache per token', MODELS[s.model][2] + ' KB']]) + say(`${r.total} GB in total. The thin grey part is ${r.over} GB of runtime overhead.`); } },
  batch: { title: 'Four slots, nine requests', init: { mode: 'static', t: 0 }, every: 420,
    ui: [seg('mode', 'Batching', [['static', 'Static'], ['cont', 'Continuous']])], tick: s => ({ ...s, t: (s.t + 1) % 22 }),
    out: s => { const g = schedule(s.mode), t = Math.min(s.t, 15), seen = g.flatMap(r => r.slice(0, t + 1)), idle = seen.filter(x => !x).length, done = JOBS.filter(([n, l]) => seen.filter(x => x === n).length === l).length; return `<div class="slots" role="img" aria-label="Batch slots over time">${g.map(r => `<div>${r.map((c, i) => `<i class="${i > t ? 'later' : c ? 'j' + (c.charCodeAt(0) - 65) % 5 : 'idle'}">${i > t ? '' : c}</i>`).join('')}</div>`).join('')}</div>` + figs([['Finished', `${done} of 9`, 'g'], ['Idle slot-steps', idle, idle > 8 ? 'bad' : '']]) + say(s.mode === 'static' ? 'Slots stay empty until C, the longest answer, is done.' : 'A free slot takes the next request at the next step.'); } },
  spec: { title: 'Four guesses, one check', init: { p: 80 }, ui: [range('p', 'Chance that a guess is right', 10, 95, 5, v => v + '%')],
    out: s => { const p = s.p / 100, e = (1 - p ** 5) / (1 - p); return `<div class="guess">${['the', 'cat', 'sat', 'in'].map((w, i) => `<span style="opacity:${Math.max(.35, p ** (i + 1))}">${w}<em>${Math.round(p ** (i + 1) * 100)}%</em></span>`).join('')}</div>` + figs([['Tokens per big-model step', num(e, 1), 'g'], ['Without a draft model', '1']]) + say(`The percentage is the chance that this guess and every one before it are accepted.`); } },
  cost: { title: 'From users to dollars', init: { dau: 1, req: 20, inp: 2000, out: 500, hit: 0 },
    ui: [range('dau', 'Daily users', .5, 20, .5, v => num(v, 1) + 'M'), range('req', 'Requests per user', 1, 50, 1), range('inp', 'Tokens in', 250, 8000, 250), range('out', 'Tokens out', 50, 2000, 50), range('hit', 'Input served from cache', 0, 90, 10, v => v + '%')],
    out: s => { const r = costOf(s); return figs([['Tokens a day', short(r.tokens)], ['Output tokens/s', short(r.outAvg)], ['GPUs at 3× peak + 30%', num(r.gpus), 'y'], ['Cost a day', '$' + short(r.usd), 'o']]); } },
  gate: { title: 'Release gate', init: { a: true, b: true, c: true, d: true }, ui: [toggle('a', 'Capability evals pass'), toggle('b', 'Safety evals pass'), toggle('c', 'Latency and cost on target'), toggle('d', 'Users prefer it in the A/B test')],
    out: s => { const why = [['a', 'It got worse on a key task.'], ['b', 'It shows new unsafe behaviour, or refuses safe questions.'], ['c', 'It misses the latency target or the budget.'], ['d', 'Users prefer the old model.']].filter(([k]) => !s[k]); return why.length ? say('Blocked. ' + why.map(w => w[1]).join(' '), 'bad') : say('All four pass. Roll out in stages and keep the old version ready.', 'good'); } },
  bucket: { title: 'Token bucket: 10,000 capacity', init: { lvl: 10000, rate: 400, sent: 0, log: [] }, every: 500,
    ui: [range('rate', 'Refill per second', 100, 2000, 100), act(['small', 'Send small (500)'], ['large', 'Send large (4,000)'])],
    tick: s => ({ ...s, lvl: Math.min(10000, s.lvl + s.rate / 2) }),
    acts: Object.fromEntries([['small', 500], ['large', 4000]].map(([k, c]) => [k, s => { const ok = s.lvl >= c; return { ...s, sent: s.sent + 1, lvl: ok ? s.lvl - c : s.lvl, log: [[`#${s.sent + 1}, ${num(c)} tokens`, ok ? '200 OK' : `429, retry in ${Math.ceil((c - s.lvl) / s.rate)} s`, ok ? 'good' : 'bad'], ...s.log].slice(0, 3) }; }])),
    out: s => bar('In the bucket', s.lvl / 100, num(s.lvl), s.lvl < 2000 ? 'bad' : 'g') + (s.log.length ? rows(s.log) : say('Send a few requests and watch the level.')) },
  budget: { title: 'Monthly spend', init: { a: 38, b: 18 }, ui: [range('a', 'Team A spend', 0, 50, 1, v => '$' + v + 'K'), range('b', 'Team B spend', 0, 35, 1, v => '$' + v + 'K')],
    out: s => { const L = [['Company, $100K', s.a + s.b + 20, 100], ['Team A, $45K', s.a, 45], ['Team B, $30K', s.b, 30]].map(([l, x, m]) => [l, x / m * 100]); const over = L.filter(x => x[1] >= 100), warn = L.filter(x => x[1] >= 80 && x[1] < 100); return L.map(([l, p]) => bar(l, p, Math.round(p) + '%', p >= 100 ? 'bad' : p >= 80 ? 'o' : 'g')).join('') + say(over.length ? `${over.map(x => x[0].split(',')[0]).join(' and ')} over budget: throttle, or move to a cheaper model.` : warn.length ? `${warn.map(x => x[0].split(',')[0]).join(' and ')} past 80%: alert the owner.` : 'All within budget.', over.length ? 'bad' : warn.length ? 'warn' : 'good') + say('Other teams spend a fixed $20K in this example.'); } },
  redact: { title: 'Type a message', init: { t: 'Hi, I am Ravi. PAN ABCDE1234F, call +91 98765 43210 or mail ravi@example.com' }, ui: [text('t', 'What the app sends')],
    out: s => { const r = redactText(s.t), n = (r.match(/\[(EMAIL|PAN|AADHAAR|PHONE)\]/g) || []).length; return `<p class="lbl">What the provider receives</p><p class="msg">${esc(r).replace(/\[(EMAIL|PAN|AADHAAR|PHONE)\]/g, '<mark>$1</mark>')}</p>` + say(`${n} masked. A name still gets through, because patterns cannot spot names.`); } },
  semcache: { title: 'How similar is similar enough?', init: { th: 88, ids: false }, ui: [range('th', 'Similarity threshold', 80, 99, 1, v => '0.' + v), toggle('ids', 'Skip the cache when the text has an ID')],
    out: s => { const r = cacheRun(s), c = k => r.filter(x => x.res === k).length; return rows(r.map(x => [`${x.q}<small>nearest: ${x.near} (${x.sim.toFixed(2)})</small>`, { hit: 'cached', wrong: 'wrong answer', miss: 'call model', skip: 'call model' }[x.res], { hit: 'good', wrong: 'bad' }[x.res] || ''])) + figs([['Calls saved', c('hit') + ' of 5', 'g'], ['Wrong answers', c('wrong'), c('wrong') ? 'bad' : '']]); } },
  cascade: { title: 'Cost per 100 questions', init: { p: 70 }, ui: [range('p', 'Questions the small model gets right', 0, 100, 5, v => v + '%')],
    out: s => { const h = 100 - s.p, c = 100 + h * 10, r = s.p + h * 10; return bar('Always large', 1000 / 11, '1,000') + bar('Cascade', c / 11, num(c), c > 1000 ? 'bad' : 'o') + bar('Perfect router', r / 11, num(r), 'g') + say(c > 1000 ? 'The cascade now costs more than always using the large model.' : `The cascade saves ${Math.round((1000 - c) / 10)}%. ${h} questions are answered twice.`, c > 1000 ? 'bad' : ''); } },
  breaker: { title: 'Break provider A', init: { down: false, st: 'closed', fails: 0, cool: 0, tick: 0, log: [] }, every: 1400, ui: [toggle('down', 'Provider A is down')], tick: breakerStep,
    out: s => `<div class="states">${[['closed', 'Closed', 'calls flow'], ['open', 'Open', 'fail fast'], ['half', 'Half-open', 'one test call']].map(([k, t, d]) => `<span class="${s.st === k ? 'on ' + k : ''}"><b>${t}</b>${d}</span>`).join('')}</div>` + (s.log.length ? rows(s.log) : say('Waiting for the first request.')),
    flows: s => s.st === 'open' ? ['req:teamA>gw>limits>route', 'alt:route>provB@2', 'res:provB>route@2.8'] : s.st === 'half' ? ['ctl:route>provA', 'req:teamA>gw>limits>route@0.4', 'alt:route>provB@2.4'] : s.down ? ['req:teamA>gw>limits>route', 'bad:route>provA@2', 'alt:route>provB@3.2', 'res:provB>route@4'] : ['req:teamA>gw>limits>route>provA', 'res:provA>route>limits>gw>teamA@2.8'] },
  vectors: { title: 'Size of the index', init: { docs: 10, ch: 20, dim: '1024', b: '4' }, ui: [range('docs', 'Documents', 1, 50, 1, v => v + 'M'), range('ch', 'Chunks per document', 5, 60, 5), seg('dim', 'Dimensions', [['384', '384'], ['1024', '1,024'], ['3072', '3,072']]), seg('b', 'Number format', [['4', 'float32'], ['1', 'int8'], ['0.125', 'binary']])],
    out: s => { const n = s.docs * 1e6 * s.ch, gb = n * s.dim * s.b / 1e9; return figs([['Vectors', short(n)], ['Raw vector memory', gb >= 1000 ? num(gb / 1000, 1) + ' TB' : num(gb) + ' GB', 'l'], ['64 GB shards', num(Math.ceil(gb / 64))]]) + say('Vectors only. The graph index, text and replicas come on top.'); } },
  acl: { title: '"How are pay rises decided?"', init: { user: 'con', mode: 'prompt' }, ui: [seg('user', 'Who is asking', Object.entries(USERS).map(([k, u]) => [k, u[0]])), seg('mode', 'Permission check', [['prompt', 'Ask the model nicely'], ['post', 'After search'], ['pre', 'Inside search']])],
    out: s => { const r = aclRun(s); return `<p class="lbl">Chunks that enter the prompt (top 3)</p>` + rows(r.prompt.map(d => [`${d[0]}<small>score ${d[1].toFixed(2)}, group: ${d[2]}</small>`, r.ok(d) ? 'allowed' : 'not allowed', r.ok(d) ? 'good' : 'bad'])) + (r.leaks ? say(`${r.leaks} of 3 are files this person cannot open. The model has now read them.`, 'bad') : r.prompt.length < 3 ? say(r.prompt.length ? `Safe, but only ${r.prompt.length} of 3 left. Good public chunks further down were never fetched.` : 'Safe, but nothing is left. The user sees "no results", although public answers exist.', 'warn') : say('Safe, and the top 3 is full.', 'good')); } },
  hybrid: { title: 'Which document comes first?', init: { query: 'code', mode: 'vec' }, ui: [seg('query', 'Question', [['code', 'error E4012'], ['mean', 'why is my claim stuck']]), seg('mode', 'Search', [['bm', 'BM25'], ['vec', 'Vector'], ['rrf', 'Both'], ['rr', 'Both + rerank']])],
    out: s => { const r = hyRun(s); return rows(r.map((x, i) => [`${i + 1}. ${x.t}<small>BM25 rank ${x.b || 'none'}, vector rank ${x.v || 'none'}</small>`, x.right ? 'right answer' : '', x.right ? 'good' : ''])) + say(r[0].right ? 'The right document is on top.' : `The right document is number ${r.findIndex(x => x.right) + 1}.`, r[0].right ? 'good' : 'warn'); } },
  conflict: { title: '"How long is the notice period?"', init: { rule: 'sim', wiki: false }, ui: [seg('rule', 'Rank by', [['sim', 'Similarity'], ['new', 'Newest'], ['auth', 'Authority, then date']]), toggle('wiki', 'Someone edits the wiki in 2026')],
    out: s => { const r = conflictRun(s), ok = r[0].t.endsWith('v3'); return rows(r.map((d, i) => [`${i + 1}. ${d.t}<small>${d.au ? 'official' : 'unofficial'}, ${d.y}, similarity ${d.sim.toFixed(2)}</small>`, d.a, i ? '' : ok ? 'good' : 'bad'])) + say(ok ? 'Answer: "30 days, from HR policy v3. The older v2 said 45 days."' : `Answer: "${r[0].a}". Fluent, cited and wrong.`, ok ? 'good' : 'bad'); } },
  kinds: { title: 'Pick a kind of memory', init: { k: 'sem' }, ui: [seg('k', 'Kind', Object.entries(KINDS).map(([k, x]) => [k, x[0]]))], out: s => { const [, what, life, ex] = KINDS[s.k]; return figs([['What it holds', what, 'l'], ['Lasts', life]]) + say('Example: ' + ex); } },
  paging: { title: 'What still fits in the window?', init: { win: 4000, sum: true }, ui: [range('win', 'Context window (tokens)', 2000, 8000, 250), toggle('sum', 'Keep a rolling summary (300 tokens)')],
    out: s => { const r = pageRun(s), n = r.keep.filter(x => !x).length; return rows([['Core block: who you are, what the task is', '800', 'fix'], ...(s.sum ? [['Summary of older turns', '300', 'fix']] : []), ...MSGS.map((m, i) => [m[0], r.keep[i] ? num(m[1]) : 'moved to log', r.keep[i] ? 'good' : 'gone'])]) + say(n ? s.sum ? `${n} older turns moved out. The gist stays in the summary.` : `${n} older turns are gone from view. Ask "what was my budget?" and it cannot say${r.keep[3] ? ', unless that turn still fits' : ''}.` : 'Everything fits. No paging needed.', n && !s.sum ? 'warn' : ''); } },
  reconcile: { title: 'Say something to the assistant', init: { on: true, mem: [], op: null }, ui: [act(...Object.entries(SAID).map(([k, v]) => [k, v[0]]), ['reset', 'Reset']), toggle('on', 'Reconcile before writing')],
    acts: { ...Object.fromEntries(Object.keys(SAID).map(k => [k, s => remember(s, k)])), reset: s => ({ ...s, mem: [], op: null }) },
    out: s => (s.op ? `<p class="op"><b class="${s.op[0]}">${s.op[0]}</b> ${esc(s.op[1])}: ${esc(s.op[2])}</p>` : say('Nothing said yet.')) + `<p class="lbl">Stored facts</p>` + (s.mem.length ? rows(s.mem.map(m => { const clash = m.key === 'city' && s.mem.filter(x => x.key === 'city').length > 1 && s.mem.some(x => x.key === 'city' && x.fact !== m.fact); return [esc(m.fact), clash ? 'contradiction' : m.key, clash ? 'bad' : 'good']; })) : say('Empty.')) },
  recall: { title: 'What comes back for this question?', init: { ask: 'din', budget: 20 }, ui: [seg('ask', 'Question', [['din', 'Dinner ideas?'], ['trip', 'Plan my weekend'], ['code', 'Write a parser']]), range('budget', 'Memory budget (tokens)', 10, 70, 5)],
    out: s => { const r = recallRun(s), junk = r.filter(x => x.on && x.rel < 20).length; const miss = s.ask === 'din' && !r.find(x => x.f.includes('peanuts')).on; return rows(r.map(x => [x.f, x.on ? `in prompt, ${x.s}` : x.s, x.on ? x.rel < 20 ? 'warn' : 'good' : 'gone'])) + say(miss ? 'The peanut allergy did not fit. Safety facts belong in the always-on profile, not in a ranked list.' : junk ? `${junk} unrelated ${junk === 1 ? 'fact is' : 'facts are'} in the prompt.` : 'Only useful facts made it in.', miss ? 'bad' : junk ? 'warn' : 'good'); } },
  forget: { title: '"Forget that I am vegetarian"', init: { a: true, b: false, c: false, d: false }, ui: [toggle('a', 'Delete from the memory store'), toggle('b', 'Delete from the profile'), toggle('c', 'Remove from the raw log'), toggle('d', 'Expire it from backups')],
    out: s => { const w = [['a', 'recall finds it again'], ['b', 'the always-on profile still says it'], ['c', 'the next extraction brings it back'], ['d', 'a restore brings it back']].filter(([k]) => !s[k]); return w.length ? say(`Not forgotten: ${w.map(x => x[1]).join(', ')}.`, 'bad') : say('Forgotten everywhere.', 'good'); } },
  diagnose: { title: 'Which half is broken?', init: { found: true, told: false, fits: true }, ui: [toggle('found', 'The right page was found'), toggle('told', 'Each claim is in the pages'), toggle('fits', 'It answers the question')],
    out: s => { const [what, why] = !s.found ? ['The search', 'The writer never saw the right page. Look at chunks, keywords and filters.'] : !s.told ? ['The writer', 'The page was there. Look at the prompt, the order of pages and the model.'] : !s.fits ? ['The question', 'True, but beside the point. Ask back when a question is unclear.'] : ['Nothing', 'If it is still wrong, the manual is wrong.']; return figs([['Repair', what, what === 'Nothing' ? 'g' : 'bad']]) + say(why); } },
  recallk: { title: 'How many pages do you pass on?', init: { k: 5 }, ui: [range('k', 'Pages returned', 1, 20, 1)],
    out: s => { const hit = RANKS.filter(r => r && r <= s.k).length; return bar(`Right page included, recall at ${s.k}`, hit * 10, hit * 10 + '%', 'g') + bar('Text for the writer', s.k * 5, num(s.k * 400) + ' tokens', 'o') + say(s.k >= 14 ? 'Two questions still fail. Their page is not findable, so more results cannot help. Repair the chunks.' : 'More pages find more, up to a limit.'); } },
  claims: { title: 'Check the claims', init: { a: 'mixed' }, ui: [pick('a', 'The answer', ANSWERS)],
    out: s => { const cs = ANSWERS[s.a][1], ok = cs.filter(c => c[1]).length; return rows(cs.map(([t, y]) => [t, y ? 'in the pages' : 'not found', y ? 'good' : 'bad'])) + figs([['Supported', `${ok} of ${cs.length}`, ok === cs.length ? 'g' : 'bad']]) + say(s.a === 'other' ? 'All true, and no help with E21. Score "does it answer?" separately.' : ok < cs.length ? 'Two claims were made up. The answer still sounds right.' : 'Each claim has a page behind it.'); } },
  kvmove: { title: 'Move it, or read it again?', init: { tok: 12000, net: '100' }, ui: [range('tok', 'Prompt tokens', 1000, 32000, 1000), seg('net', 'Network', [['1', '1 Gbit/s'], ['10', '10 Gbit/s'], ['100', '100 Gbit/s'], ['400', '400 Gbit/s']])],
    out: s => { const gb = s.tok * 320 * 1024 / 1e9, move = gb * 8 / +s.net, read = s.tok / 8000, top = Math.max(move, read); return bar(`Move ${num(gb, 1)} GB`, move / top * 100, secs(move), 'l') + bar('Read the prompt again', read / top * 100, secs(read), 'o') + verdict(move < read, 'Moving wins. Two pools can work.', 'Moving is slower than reading again.'); } },
  moe: { title: 'What must be loaded, what must work?', init: { m: 'large' }, ui: [pick('m', 'Model', SPARSE)],
    out: s => { const [, all, on] = SPARSE[s.m]; return bar('Weights in memory', all / 671 * 100, all + ' GB', 'l') + bar('Weights used per token', on / 671 * 100, on + ' GB', 'g') + figs([['GPUs to hold it', Math.ceil(all / 68)], ['Used per token', Math.round(on / all * 100) + '%', on < all ? 'g' : '']]) + say(on < all ? 'It works like a small model, and needs the memory of a large one.' : 'Each token uses every weight.'); } },
  think: { title: 'What does thinking cost?', init: { b: 4000 }, ui: [range('b', 'Thinking tokens', 0, 16000, 500)],
    out: s => figs([['Wait before the answer', secs(s.b / 60), s.b > 1800 ? 'bad' : 'g'], ['Cost of 1,000 questions', '$' + num(s.b / 100), 'o']]) + say(s.b === 0 ? 'Good for questions that only need a lookup.' : s.b > 1800 ? 'More than half a minute. Show that it is working, or keep this for hard questions.' : 'A short pause. Test whether the answers really improve.') },
  stopat: { title: 'Where does it stop?', init: { q: 'same', p: true }, ui: [pick('q', 'Question', CACHE_STOPS), toggle('p', 'Prompt cache switched on')],
    out: s => { const [, text, stops, kind] = CACHE_STOPS[s.q], r = stopRun(s), off = !s.p && r.cost, tone = t => /stop here|found/.test(t) ? 'good' : /missing|again/.test(t) ? 'warn' : t === 'not reached' ? 'gone' : ''; return say(`<b>${text}</b>`) + rows(['Exact cache', 'Semantic cache', 'Tool results', 'Prompt cache', 'KV cache'].map((l, i) => { const t = i === 3 && off ? 'switched off' : stops[i]; return [l, t, tone(t)]; })) + figs([['You pay', '$' + num(r.cost, 4), r.cost < .01 ? 'g' : 'bad'], ['First word after', secs(r.time), r.time < 1 ? 'g' : 'bad'], ['With no store at all', '$0.033']]) + say({ exact: 'The model was never called. This works only if somebody types the same letters.', semantic: 'Also free. But who checked that the two questions really mean the same?', tool: s.p ? 'The look up is saved. The model still reads the result and writes a new answer.' : 'The look up is saved, and the bill is not smaller. The model still reads everything.', none: s.p ? 'Nothing to reuse but the beginning. That is still the largest part of the price.' : 'The beginning is the same as last time, and you pay the full price for it again.', cold: s.p ? 'Nobody came for two hours, so the beginning must be stored again. This one costs more than without a cache.' : 'Without a prompt cache every question costs this much, day and night.' }[kind]); } },
  keeppays: { title: 'Does storing pay off?', init: { gap: 3, n: 10 }, ui: [range('gap', 'Minutes between two uses', 1, 90, 1), range('n', 'Uses in a row', 1, 40, 1)],
    out: s => { const xs = STORE_PLANS.map(p => planCost(p, s)), top = Math.max(...xs), low = Math.min(...xs), best = xs.indexOf(low); return STORE_PLANS.map(([l], i) => bar(l, share(xs[i], top), '$' + num(xs[i], 3), i === best ? 'g' : xs[i] > xs[0] ? 'bad' : 'o')).join('') + figs([['Cheapest', STORE_PLANS[best][0], 'g'], ['Saved', num(100 - share(low, xs[0])) + '%']]) + say(s.n === 1 ? 'Nobody comes back. Storing only costs money.' : best === 1 ? 'Each use starts the five minutes again. Steady traffic keeps the cheap plan alive.' : best === 2 ? 'The gap is too long for five minutes, and short enough for an hour.' : s.gap > 60 ? 'The gap is longer than an hour, so each use pays for storing again. Leave it, or collect the work and send it together.' : 'Too few uses to earn back the price of storing for an hour.'); } },
  firstcache: { title: 'Would you use it here?', init: { j: 'coder', c: '' }, ui: [pick('j', 'System', CACHE_JOBS), pick('c', 'Cache', CACHE_KINDS)],
    out: s => { const [, what, by] = CACHE_JOBS[s.j], [tone, why] = by[s.c] || ['', 'Decide first: does the text begin the same, is the answer the same for all, and how old may it be?']; return say(`<b>${what}</b>`) + say(why, tone); } },
  overlap: { title: 'Find a line without wrong answers', init: { th: 90 }, ui: [range('th', 'Answer from the store at', 80, 99, 1, v => '0.' + v)],
    out: s => { const X = v => 14 + (v - 80) * 14.6, on = xs => xs.filter(v => v >= s.th).length, good = on(SAME_ANSWER), bad = on(LOOKALIKES), part = share(bad, good + bad), dots = (xs, y, c) => xs.map(v => `<circle class="${c}" cx="${X(v).toFixed(1)}" cy="${y}" r="6"${v < s.th ? ' opacity=".2"' : ''}/>`).join(''); return plot(`<text x="84" y="18">same answer</text>${dots(SAME_ANSWER, 38, 'fits')}<text x="84" y="74">only looks alike</text>${dots(LOOKALIKES, 94, 'alert')}<line class="zero" x1="${X(s.th)}" x2="${X(s.th)}" y1="24" y2="110"/><text x="28" y="126">0.80</text><text x="292" y="126">0.99</text>`, 132) + figs([['Right answers', `${good} of 24`, good > 12 ? 'g' : 'o'], ['Wrong answers', bad, bad ? 'bad' : 'g'], ['Wrong among hits', num(part) + '%', part > 1 ? 'bad' : 'g']]) + say(!bad ? 'No wrong answer in this sample. And 23 of 24 right ones are gone too, so the store does nothing.' : s.th > 94 ? 'A strict line, and the worst pair is still in: "the 8:10" and "the 18:10" have 0.985.' : 'Each step to the right removes both kinds. The dots do not separate, so no line can do it.', bad ? 'bad' : 'warn'); } },
  hitvalue: { title: 'Does the store earn money?', init: { w: 10, c: '6', s: '.02' }, ui: [range('w', 'Wrong in 1,000 hits', 0, 30, 1), seg('c', 'A wrong answer costs', [['.5', '$0.50'], ['6', '$6'], ['60', '$60']]), seg('s', 'A hit saves', [['.002', '$0.002'], ['.02', '$0.02'], ['.1', '$0.10']])],
    out: s => { const saved = 6200 * s.s, lost = 6200 * s.w / 1000 * s.c, top = Math.max(saved, lost), net = saved - lost, limit = s.s / s.c * 1000; return bar('Saved each day', share(saved, top), '$' + num(saved), 'g') + bar('Lost each day', share(lost, top), '$' + num(lost), 'bad') + figs([[net < 0 ? 'You lose' : 'You gain', '$' + num(Math.abs(net)) + ' a day', net < 0 ? 'bad' : 'g'], ['Allowed in 1,000 hits', num(limit, 2) + ' wrong']]) + say(net < 0 ? (+s.s < .01 ? 'With a cheap model a hit saves almost nothing. A semantic cache is hardly ever worth the risk here.' : 'The bill of the model is lower, and the company pays more. Nobody sees it, because the two numbers are on different desks.') : !s.w ? 'No mistakes at all is a wish. What did you measure?' : 'It earns money, as long as the share of mistakes stays there. Measure it again after each change.', net < 0 ? 'bad' : ''); } },
  staleplan: { title: 'What is still wrong after a change?', init: { n: 'table', p: 'day', net: false }, ui: [pick('n', 'What changes', NEWS), pick('p', 'Plan', CLEARING), toggle('net', 'Add an expiry of 24 hours behind it')],
    out: s => { const r = clearRun(s); return figs([['Old answers go out for', r.wrong === null ? 'until a complaint' : r.wrong ? `up to ${r.wrong} h` : 'seconds', r.wrong === 0 ? 'g' : 'bad'], ['Thrown away', r.gone + '%', r.gone > 65 ? 'bad' : ''], ['Hits on a normal day', r.hits + '%', r.hits < 10 ? 'bad' : 'g']]) + say(r.wrong === null ? 'Nobody told the store, so it never forgets. This is why you need an expiry behind every plan.' : s.p === 'day' ? 'Simple, and wrong for up to a day. Fine for opening hours, not for a new timetable.' : s.p === 'hour' ? 'Wrong for an hour at most. But the store forgets all day long, and most hits are gone.' : !NEWS[s.n][2] ? 'The expiry saves you. It is late, but it comes.' : s.p === 'source' ? `Only the ${r.gone}% that came from the changed page are gone. The rest still helps.` : 'Safe at once, and the store is empty. The model gets every question this morning, so check that it can carry them.', r.wrong === 0 ? 'good' : r.wrong === null ? 'bad' : 'warn'); } },
  knowledgecompare: { title: 'Compare the measured benchmark', init: { metric: 'complete' },
    ui: [seg('metric', 'Metric', [['complete', 'Complete evidence'], ['recall', 'Group recall'], ['latency', 'Warm p95']])], out: knowledgeComparison },
  knowledgereplay: { title: 'Replay an actual held-out question', init: { method: 'hybrid', caseId: knowledgeCases[0].id },
    ui: [seg('caseId', 'Question', knowledgeCaseOptions), seg('method', 'Strategy', knowledgeMethodOptions)], out: knowledgeReplay }
});
}
