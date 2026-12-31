courseText('ai/serving-and-knowledge', () => {/*
@inference | LLM inference platform | chip | yellow | Serving and knowledge
Many teams, many open models, one API. The GPU memory decides almost everything.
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
