# Curriculum Research: Missing Lessons, Case Study Sources, and Level Organization

Audited against the course catalog in `course/catalog.js` (**138 lessons**: 108 AI across 17 groups, 30 Basics across 6 groups; **84 exercises**; **365 references**; **7 reading paths** in `index.html`).

---

## 1. What Else to Add to the Course (Gap Analysis)

The current 138 lessons already cover far more ground than most public AI system design curricula—especially in **inference and GPU internals** (`gpu`, `kernels`, `kvtiers`, `newserve`, `manygpu`), **agent harnesses and production agents** (`harness`, `hooks`, `walls`, `longrun`, `productionagent`), and **evals and guardrails** (`evals`, `evalsuite`, `failures`, `mutants`, `guardtune`).

Comparing the catalog against 2025–2027 production engineering literature (Chip Huyen's *AI Engineering*, Evidently AI / ZenML production databases, Anthropic/OpenAI/Stripe/Uber/DoorDash engineering blogs, and senior/staff system design loops), the highest-value missing lessons are:

### A. AI Track — High-Priority Production Gaps

| Proposed Lesson | Group | Core Trade-off to Teach | Why It Matters |
| :--- | :--- | :--- | :--- |
| **Structured outputs & constrained decoding** | How models work / From idea to live | **Grammar guarantee vs. reasoning quality & latency** (FSM/regex token masking guarantees valid JSON schema, never semantic truth, and can degrade reasoning if fields are ordered poorly). | One of the #1 failure modes when turning LLM strings into downstream API/DB calls. Touched briefly in `sampling` and `extract`, but deserves its own lesson and lab. |
| **Long context vs. RAG vs. GraphRAG** | Serving and knowledge | **Index-time cost & precision vs. query-time simplicity** (stuffing <50 pages with prompt caching vs. hybrid RAG vs. entity-graph extraction for cross-document synthesis vs. agentic RAG). | Teams constantly mis-pick between 1M-token windows, vector RAG, and GraphRAG. Complements `rag` and `knowledgearchitecture`. |
| **Data flywheels & feedback loops** | Quality and trust / From idea to live | **Implicit signals (high volume, noisy) vs. explicit corrections (scarce, high signal)** + avoiding model collapse / feedback bias when turning production traces into evals, prompts, or fine-tunes. | The #1 differentiator between static AI demos and systems that compound over time. |
| **Synthetic data & dataset engineering** | How models work / Quality and trust | **Cheap scale vs. diversity collapse & judge bias** (generating edge cases, preference pairs, and eval sets with stronger models while filtering contamination and duplicates). | Essential for both fine-tuning (`tuning`) and bootstrapping evals (`evalsuite`) when real user data is scarce or PII-restricted. |
| **Post-training & alignment (SFT, DPO, RLVR)** | How models work | **Imitation (SFT) vs. preference shaping (DPO/RLHF) vs. verifiable rewards (RLVR/GRPO)**—when each shifts behavior and where reward hacking creeps in. | Bridges `tuning` and `reasoning`; heavily tested in AI engineer & applied scientist loops. |
| **Batch inference & offline AI pipelines** | Serving and knowledge / Clouds and cost | **50% cheaper asynchronous batch APIs & spot GPUs vs. interactive latency**—backfills, nightly catalog enrichment, checkpointing, partial-failure retries, and cost caps. | Real enterprise workloads (catalog enrichment, menu extraction, review summarization) are often offline batch, not real-time chat. |
| **Model routing & cascades** | Serving and knowledge / Putting it together | **Router accuracy & latency overhead vs. blended cost** (sending 70–80% of traffic to small/fast models and escalating hard queries to frontier models). | Mentioned inside `gateway` and `spend`, but routing architectures (classifier router, confidence cascade, speculative cascade) are now a standalone pattern. |
| **Sandboxing & microVMs for agents** | Harness engineering / Agent internals | **Cold-start speed & shared state vs. blast-radius isolation** (containers vs. Firecracker/KVM microVMs, ephemeral credentials, egress allowlists, filesystem snapshots). | Coding and computer-use agents all hit this wall; `walls` introduces boundaries, while sandbox infrastructure design is a major production topic. |
| **Online experimentation & A/B testing for AI** | Quality and trust | **Offline eval speed vs. online statistical power** (why a 2% lift needs thousands of sessions, novelty effects, interleaving, CUPED, and why offline win-rate often disagrees with retention). | `evals` and `swapmodel` cover offline gating and canaries, but not statistical online experimentation for stochastic products. |
| **Zero-downtime embedding & index migration** | Serving and knowledge | **Dual-write storage cost vs. search continuity** (upgrading an embedding model or chunking strategy across 100M+ vectors without mixing incompatible vector spaces). | A classic production failure mode almost every RAG team hits in year 2. |

### B. AI Track — Domain Case Studies to Add

| Proposed Lesson | Group | Real-World Pattern / Trade-off |
| :--- | :--- | :--- |
| **Feature stores & hybrid ML + LLM systems** | High-stakes systems | Combining sub-10ms tabular/real-time features (GBT/two-tower) with async LLM reasoning—point-in-time correctness, training-serving skew. |
| **Enterprise data room / massive-doc analysis** | Documents and code | Recursive map-reduce harnesses over 5,000+ documents (M&A diligence, codebase-wide audits) where neither single-pass long context nor naive top-k RAG works. |
| **AI-assisted autocomplete / inline copilot** | Everyday assistants | Fill-in-the-middle (FIM), sub-150ms speculative/small-model serving, aggressive prefix caching, debouncing, and acceptance-rate telemetry. |
| **Multilingual & cross-lingual AI systems** | Search and media | Tokenizer fertility tax (2–4× cost/latency in non-English scripts), translate-then-retrieve vs. multilingual embeddings, cultural safety policies. |

### C. Basics Track — High-Priority Classic System Design Gaps

The `basics` track has **30 lessons** across 6 groups (`Foundations`, `Scaling`, `Data`, `Messaging`, `Reliability`, `Whole systems`). The clearest gaps compared to classic distributed-systems curricula (*DDIA*, *System Design Primer*, ByteByteGo, Hello Interview):

| Proposed Lesson | Group | Core Trade-off to Teach |
| :--- | :--- | :--- |
| **Auth, OAuth, JWT & sessions** | Scaling / Reliability | **Stateless JWT speed vs. instant revocation** (short-lived access tokens + refresh rotation, RBAC/ABAC, API key scoping). |
| **API design & evolution** | Foundations | **REST vs. gRPC vs. GraphQL**, pagination (offset vs. cursor), idempotency keys, versioning, and backward compatibility without breaking old mobile clients. |
| **Consistent hashing & hot keys** | Scaling / Data | **Uniform spread vs. minimal data movement** (virtual nodes, salted keys, local L1 cache for celebrity/hot keys). |
| **Distributed consensus (Raft & leader election)** | Reliability | **Safety under partitions vs. write latency** (quorums, terms, log replication, why you use etcd/ZooKeeper instead of rolling your own). |
| **Blob & object storage** | Data | **Cheap durable throughput vs. mutable random access** (multipart uploads, presigned URLs, erasure coding, lifecycle tiers). |
| **Webhooks & reliable delivery** | Messaging | **At-least-once delivery vs. noisy-neighbor isolation** (per-endpoint queues, exponential backoff, HMAC signatures, circuit breaking dead receivers). |
| **Distributed locks & job schedulers** | Reliability | **At-most-once vs. at-least-once execution** (cron at scale, worker heartbeats, visibility timeouts, idempotent job runners). |
| **Whole systems: Video streaming / Ticket booking** | Whole systems | Adding **Video streaming (YouTube/Netflix)** (transcoding DAG, adaptive bitrate, CDN) or **Ticket booking (Ticketmaster)** (high-contention inventory locks + virtual waiting room) rounds out the canonical interview set. |

---

## 2. Best Places to Search for Real-World System Design Case Studies

### 1. Curated Production Case-Study Databases
- **Evidently AI — 800+ ML & LLM System Design Case Studies** (`https://www.evidentlyai.com/ml-system-design`): Filterable by company (150+), industry, and tech tag (`Generative AI & LLM`, `RAG`, `AI agents`, `Search & Ranking`, `Fraud`). Strictly in-house production write-ups.
- **ZenML LLMOps Database** (`https://www.zenml.io/llmops-database` & Hugging Face dataset `zenml/llmops-database`): 2,000+ searchable production LLM deployments with architecture summaries.
- **GitHub Case-Study Indexes**:
  - `themanojdesai/genai-llm-ml-case-studies` (500+ categorized by use case: RAG, search, evals, inference optimization, multimodal).
  - `alexeygrigorev/ai-engineering-field-guide` (`awesome.md` — curated patterns, postmortems, cloud architecture lenses, and interview loops).
  - `chiphuyen/aie-book` (supporting case studies and references for *AI Engineering*).
  - `donnemartin/system-design-primer` (classic non-AI distributed systems).

### 2. Tier-1 Company Engineering Blogs (Primary Sources)
- **Frontier AI Labs**:
  - **Anthropic Engineering** (`https://www.anthropic.com/engineering`)
  - **OpenAI Engineering** (`https://openai.com/news/engineering`)
  - **Google Research / DeepMind & Cloud Architecture Center**
  - **Hugging Face Blog** (`https://huggingface.co/blog`)
- **Applied AI & Large-Scale Product Companies**:
  - **DoorDash Engineering** (`https://careersatdoordash.com/engineering-blog/`)
  - **Instacart Tech** (`https://tech.instacart.com/`)
  - **Netflix TechBlog** (`https://netflixtechblog.com/`)
  - **Uber Engineering** (`https://www.uber.com/blog/engineering/`)
  - **Stripe Engineering** (`https://stripe.com/blog/engineering`)
  - **Cloudflare Blog** (`https://blog.cloudflare.com/`)
  - **Airbnb, LinkedIn, Meta Engineering, Shopify, Discord, Slack, Figma, Vercel, Replit, TensorZero**

### 3. Practitioner Blogs & Technical Surveys
- **Chip Huyen** (`https://huyenchip.com/`): AI platform architecture, inference optimization, real-time ML.
- **Eugene Yan** (`https://eugeneyan.com/`): Patterns for LLM-based systems, evals, search & recommendations.
- **Hamel Husain** (`https://hamel.dev/`) & **Shreya Shankar**: Error analysis, LLM-as-a-judge calibration, eval pipelines.
- **Simon Willison** (`https://simonwillison.net/`): Prompt injection ("lethal trifecta"), MCP security, practical LLM tooling.
- **Lilian Weng** (`https://lilianweng.github.io/`): Deep technical surveys on agents, hallucination, adversarial attacks, RLHF.
- **Martin Kleppmann** (*DDIA*) & **Marc Brooker** (`https://brooker.co.za/blog/`): Retries, jitter, leases, consensus, caches, serverless isolation.
- **Latent Space** (`https://www.latent.space/`) & **Pragmatic Engineer** (`https://newsletter.pragmaticengineer.com/`).

### 4. Incident & Postmortem Archives
- **AI Incident Database** (`https://incidentdatabase.ai/`): Documented real-world AI failures.
- **Cloudflare / AWS / Stripe / GitHub / Discord Postmortems** & `danluu/post-mortems` on GitHub.
- **OWASP Top 10 for LLM Applications** (`https://genai.owasp.org/`).

### 5. High-Signal Search Queries
- `site:netflixtechblog.com OR site:uber.com/blog/engineering OR site:stripe.com/blog "<topic>"`
- `"lessons learned" OR "in production" "<topic>" LLM architecture postmortem`
- `site:arxiv.org "<topic>" system serving latency throughput`
- `site:news.ycombinator.com "production" "<topic>"`

---

## 3. Organizing Lessons into Basic, Intermediate, and Advanced Levels

### Criteria

| Level | Audience & Goal | Scope & Trade-off |
| :--- | :--- | :--- |
| **Basic** | New to system design or AI engineering. Build mental models and ship a working, safe v1. | Single-system building blocks, core vocabulary, "what does this component do and when do I need it?" |
| **Intermediate** | Engineers taking a prototype to real users, traffic, budgets, and teams. | Multi-component architecture, quality measurement, security boundaries, latency/cost trade-offs, operational reliability. |
| **Advanced** | Senior / Staff / Infra engineers operating at high scale, tight SLAs, custom models, or high-stakes domains. | Hardware/kernel internals, distributed consensus & multi-region, multi-GPU serving, adversarial defense, high-stakes architecture. |

### Mapping of All 138 Lessons

#### AI Track (108 lessons)
- **Basic (30)**:
  - `AI engineering fundamentals`: `problem`, `workspace`, `parts`, `portable`, `complexity`, `tradeoffs`, `practice`, `method`
  - `How models work`: `attention`, `sampling`, `vectors`, `doubt`
  - `From idea to live`: `prompting`, `modelapi`, `spend`, `pilot`
  - `Serving and knowledge`: `chatgpt`, `rag`, `memory`, `caches`
  - `Putting it together`: `compose`, `frameworks`
  - `Agents` & `Agent internals`: `tooling`, `support`, `control`
  - `Quality and trust`: `evalsuite`, `tracing`, `failures`, `guards`, `moderate`
- **Intermediate (48)**:
  - `How models work`: `reasoning`, `budgets`, `tuning`
  - `Serving and knowledge`: `gateway`, `ragtest`, `knowledgearchitecture`, `lookalike`
  - `In production`: `whyslow`, `settings`, `watch`, `oncall`, `quietdrop`
  - `Clouds and cost`: `clouds`, `capacity`, `twoclouds`
  - `Agents`: `research`, `coding`, `workflow`, `screens`
  - `Agent internals`: `plan`, `execute`, `reflect`, `remember`, `shipagent`, `productionagent`
  - `Harness engineering`: `harness`, `context`, `hooks`, `walls`, `longrun`, `measure`
  - `Putting it together`: `plays`, `graphs`, `between`
  - `Quality and trust`: `evals`, `injection`, `trials`, `redteam`, `guardtune`
  - `From idea to live`: `swapmodel`, `rollout`, `aibuild`
  - `Everyday assistants` & `Documents and code`: `email`, `meet`, `notify`, `learn`, `extract`, `review`
- **Advanced (30)**:
  - `Serving and knowledge`: `inference`, `newserve`
  - `Running models`: `gpu`, `kernels`, `feedgpu`, `quantize`, `speculate`, `loadtest`, `engines`, `kvtiers`, `manygpu`
  - `Quality and trust`: `live`, `mutants`
  - `Voice and device`: `voice`, `transcribe`, `device`
  - `Search and media`: `multimodal`, `shop`, `recs`, `image`
  - `Documents and code`: `findocs`, `legal`, `resume`, `sql`, `migrate`
  - `Everyday assistants`: `tenants`
  - `High-stakes systems`: `medical`, `fraud`, `anomaly`, `pricing`

#### Basics Track (30 lessons)
- **Basic (10)**: `request`, `latency`, `sizing`, `balance`, `cache`, `cdn`, `stateless`, `index`, `sqlnosql`, `shortener`
- **Intermediate (12)**: `replicate`, `shard`, `readwrite`, `transact`, `queue`, `stream`, `realtime`, `retry`, `ratelimit`, `observe`, `feed`, `chat`
- **Advanced (8)**: `lsm`, `nearby`, `consist`, `offline`, `outbox`, `failover`, `lease`, `pay`

### Technical Design in `ai-sys-des`
- Keep topic files (`course/ai/*.js`, `course/basics/*.js`) grouped by subject so lazy-loading (ADR 0010) and `#id-step` links never break.
- Add `level: basic | intermediate | advanced` in each lesson header, parse it in `<script id="content">`, emit it to `course/catalog.js` via `node check.js --save`, and enforce it in `check.js` + `check.test.js`.
- Surface levels via a compact level filter (`All`, `Basic`, `Intermediate`, `Advanced`) on the home page and sidebar, plus level badges on lesson cards and headers.
