courseText('references', () => {/*
# Serving models
Efficient Memory Management for Large Language Model Serving with PagedAttention (2023) | https://arxiv.org/abs/2309.06180 | inference
Orca: A Distributed Serving System for Transformer-Based Generative Models (2022) | https://www.usenix.org/conference/osdi22/presentation/yu | inference
Fast Inference from Transformers via Speculative Decoding (2022) | https://arxiv.org/abs/2211.17192 | inference
GQA: Training Generalized Multi-Query Transformer Models (2023) | https://arxiv.org/abs/2305.13245 | inference attention
vLLM docs: Automatic prefix caching | https://docs.vllm.ai/en/latest/features/automatic_prefix_caching.html | inference gateway
LoRA: Low-Rank Adaptation of Large Language Models (2021) | https://arxiv.org/abs/2106.09685 | inference device tenants method tuning
GPTQ: Accurate Post-Training Quantization (2022) | https://arxiv.org/abs/2210.17323 | device inference
LLM in a flash: Efficient Inference with Limited Memory (2023) | https://arxiv.org/abs/2312.11514 | device
Training Compute-Optimal Large Language Models (2022) | https://arxiv.org/abs/2203.15556 | chatgpt
Direct Preference Optimization (2023) | https://arxiv.org/abs/2305.18290 | chatgpt
RouteLLM: Learning to Route LLMs with Preference Data (2024) | https://arxiv.org/abs/2406.18665 | gateway chatgpt
GPT Semantic Cache (2024) | https://arxiv.org/abs/2411.05276 | gateway caches lookalike
vCache: Verified Semantic Prompt Caching (2025) | https://arxiv.org/abs/2502.03771 | lookalike
Many Steps into One: Reasoning Contraction and the Limits of Safe Memory Reuse (2026) | https://arxiv.org/abs/2610.17544 | lookalike
vLLM docs: Design of the prefix cache | https://docs.vllm.ai/en/latest/design/prefix_caching/ | kvtiers
vLLM: Tiered KV Cache Offloading (2026) | https://vllm.ai/blog/tiered-kv-offloading | kvtiers
LMCache: An Efficient KV Cache Layer (2025) | https://arxiv.org/abs/2510.09665 | kvtiers
A Photonic-CXL Memory Appliance for KV Cache, with measured CPU memory and disk (2026) | https://arxiv.org/abs/2607.27187 | kvtiers
Auditing Prompt Caching in Language Model APIs (2025) | https://arxiv.org/abs/2502.07776 | kvtiers caches
DistServe: Disaggregating Prefill and Decoding (2024) | https://arxiv.org/abs/2401.09670 | newserve engines loadtest
Splitwise: Generative LLM Inference Using Phase Splitting (2023) | https://arxiv.org/abs/2311.18677 | newserve
vLLM docs: Disaggregated prefilling | https://docs.vllm.ai/en/latest/features/disagg_prefill.html | newserve
Switch Transformers: Simple and Efficient Sparsity (2021) | https://arxiv.org/abs/2101.03961 | newserve
Mixtral of Experts (2024) | https://arxiv.org/abs/2401.04088 | newserve
DeepSeek-V3 Technical Report (2024) | https://arxiv.org/abs/2412.19437 | newserve
Scaling LLM Test-Time Compute (2024) | https://arxiv.org/abs/2408.03314 | newserve budgets
s1: Simple test-time scaling (2025) | https://arxiv.org/abs/2501.19393 | newserve reasoning budgets
Fine-Tuning or Retrieval? Comparing Knowledge Injection in LLMs (2023) | https://arxiv.org/abs/2312.05934 | method
Does Fine-Tuning LLMs on New Knowledge Encourage Hallucinations? (2024) | https://arxiv.org/abs/2405.05904 | method
OpenAI docs: Optimizing LLM accuracy | https://developers.openai.com/api/docs/guides/optimizing-llm-accuracy | method
Attention Is All You Need (2017) | https://arxiv.org/abs/1706.03762 | attention
DeepSeek-V2: Multi-head Latent Attention and experts (2024) | https://arxiv.org/abs/2405.04434 | attention
Mistral 7B, with sliding window attention (2023) | https://arxiv.org/abs/2310.06825 | attention
Sebastian Raschka: LLM Architecture Gallery | https://sebastianraschka.com/llm-architecture-gallery/ | attention gpu
Sebastian Raschka: LLMs from scratch, code | https://github.com/rasbt/LLMs-from-scratch | attention sampling tuning
Neural Machine Translation of Rare Words with Subword Units (2015) | https://arxiv.org/abs/1508.07909 | sampling
The Curious Case of Neural Text Degeneration (2019) | https://arxiv.org/abs/1904.09751 | sampling
Thinking Machines: Defeating Nondeterminism in LLM Inference | https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/ | sampling
DeepSeek-R1 (2025) | https://arxiv.org/abs/2501.12948 | reasoning
DeepSeekMath and GRPO (2024) | https://arxiv.org/abs/2402.03300 | reasoning
Language Models Don't Always Say What They Think (2023) | https://arxiv.org/abs/2305.04388 | reasoning
Monitoring Reasoning Models for Misbehavior (2025) | https://arxiv.org/abs/2503.11926 | reasoning
Claude docs: Effort | https://platform.claude.com/docs/en/build-with-claude/effort | reasoning
QLoRA: Efficient Finetuning of Quantized LLMs (2023) | https://arxiv.org/abs/2305.14314 | tuning
LIMA: Less Is More for Alignment (2023) | https://arxiv.org/abs/2305.11206 | tuning
Distilling the Knowledge in a Neural Network (2015) | https://arxiv.org/abs/1503.02531 | tuning
How To Scale Your Model | https://jax-ml.github.io/scaling-book/ | gpu manygpu
LLM Inference Unveiled: Survey and Roofline Model Insights (2024) | https://arxiv.org/abs/2402.16363 | gpu
NVIDIA: H100 data sheet | https://www.nvidia.com/en-us/data-center/h100/ | gpu
NVIDIA docs: nvidia-smi | https://docs.nvidia.com/deploy/nvidia-smi/index.html | gpu
NVIDIA docs: LLM benchmarking metrics | https://docs.nvidia.com/nim/benchmarking/llm/metrics | loadtest whyslow
AIPerf: load tests for model servers | https://github.com/ai-dynamo/aiperf | loadtest
vLLM docs: Optimization and tuning | https://docs.vllm.ai/en/latest/configuration/optimization/ | engines settings whyslow
Sarathi-Serve: Taming the Throughput-Latency Tradeoff (2024) | https://arxiv.org/abs/2403.02310 | engines loadtest
SGLang (2023) | https://arxiv.org/abs/2312.07104 | engines
TensorRT-LLM docs | https://nvidia.github.io/TensorRT-LLM/ | engines
NVIDIA docs: NIM for language models | https://docs.nvidia.com/nim/large-language-models/latest/introduction.html | engines
NVIDIA docs: NIM prerequisites | https://docs.nvidia.com/nim/large-language-models/latest/get-started/prerequisites.html | engines
NVIDIA Dynamo | https://github.com/ai-dynamo/dynamo | engines
Kubernetes docs: Schedule GPUs | https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/ | engines
Megatron-LM (2019) | https://arxiv.org/abs/1909.08053 | manygpu
GPipe (2018) | https://arxiv.org/abs/1811.06965 | manygpu
ZeRO: Memory Optimizations Toward Training Trillion Parameter Models (2019) | https://arxiv.org/abs/1910.02054 | manygpu
vLLM: 2.7x throughput in version 0.6 | https://blog.vllm.ai/2024/09/05/perf-update.html | feedgpu
SGLang: Zero-overhead batch scheduler | https://lmsys.org/blog/2024-12-04-sglang-v0-4/ | feedgpu
Large Language Monkeys: Repeated Sampling (2024) | https://arxiv.org/abs/2407.21787 | budgets
Let's Verify Step by Step (2023) | https://arxiv.org/abs/2305.20050 | budgets
On the Overthinking of o1-Like LLMs (2024) | https://arxiv.org/abs/2412.21187 | budgets reasoning
The Llama 3 Herd of Models (2024) | https://arxiv.org/abs/2407.21783 | manygpu
vLLM docs: Engine arguments | https://docs.vllm.ai/en/latest/configuration/engine_args/ | settings
vLLM docs: Production metrics | https://docs.vllm.ai/en/latest/usage/metrics/ | whyslow watch
SGLang docs: Server arguments | https://docs.sglang.io/docs/advanced_features/server_arguments | settings
SGLang docs: Hyperparameter tuning | https://docs.sglang.io/docs/advanced_features/hyperparameter_tuning | settings whyslow
SGLang docs: Production metrics | https://docs.sglang.io/docs/references/production_metrics | watch
TensorRT-LLM docs: Useful runtime flags | https://nvidia.github.io/TensorRT-LLM/performance/performance-tuning-guide/useful-runtime-flags.html | settings
NVIDIA docs: NIM settings | https://docs.nvidia.com/nim/large-language-models/latest/configuration.html | settings
NVIDIA docs: DCGM | https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/feature-overview.html | watch
llm-d: distributed inference on Kubernetes | https://llm-d.ai/ | clouds

# Retrieval, search and memory
Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (2020) | https://arxiv.org/abs/2005.11401 | rag method
Hierarchical Navigable Small World graphs (2016) | https://arxiv.org/abs/1603.09320 | rag multimodal vectors
Passage Re-ranking with BERT (2019) | https://arxiv.org/abs/1901.04085 | rag resume
Reciprocal Rank Fusion (2009) | https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf | rag shop multimodal
PostgreSQL docs: Row security policies | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | rag tenants sql
MemGPT: Towards LLMs as Operating Systems (2023) | https://arxiv.org/abs/2310.08560 | memory remember
Mem0: Scalable Long-Term Memory for AI Agents (2025) | https://arxiv.org/abs/2504.19413 | memory
Generative Agents (2023) | https://arxiv.org/abs/2304.03442 | memory remember
Voyager (2023) | https://arxiv.org/abs/2305.16291 | remember
Lost in the Middle (2023) | https://arxiv.org/abs/2307.03172 | remember context prompting
Deep Neural Networks for YouTube Recommendations (2016) | https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/ | recs
Sampling-Bias-Corrected Neural Modeling for Large Corpus Item Recommendations (2019) | https://research.google/pubs/sampling-bias-corrected-neural-modeling-for-large-corpus-item-recommendations/ | recs shop
Ragas: Automated Evaluation of Retrieval Augmented Generation (2023) | https://arxiv.org/abs/2309.15217 | ragtest
BEIR: Zero-shot Evaluation of Information Retrieval Models (2021) | https://arxiv.org/abs/2104.08663 | ragtest
Anthropic: Contextual retrieval | https://www.anthropic.com/news/contextual-retrieval | ragtest rag
Chroma: Evaluating chunking strategies for retrieval | https://research.trychroma.com/evaluating-chunking | ragtest
Faiss wiki: Guidelines to choose an index | https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index | vectors
Faiss wiki: Index types and their size | https://github.com/facebookresearch/faiss/wiki/Faiss-indexes | vectors
Product Quantization for Nearest Neighbor Search (2011) | https://inria.hal.science/inria-00514462v2 | vectors

# Agents
Anthropic: Building effective agents | https://www.anthropic.com/engineering/building-effective-agents | problem complexity practice control research support workflow compose frameworks productionagent
Soheib Kiani: The Secret to Reliable AI Agents: System Design Principles (2026) | https://www.youtube.com/watch?v=dQymWAUhCWQ | productionagent
Anthropic: How we built our multi-agent research system | https://www.anthropic.com/engineering/multi-agent-research-system | complexity research
Anthropic: Writing tools for agents | https://www.anthropic.com/engineering/writing-tools-for-agents | execute support tooling
Anthropic: Scaling Managed Agents | https://www.anthropic.com/engineering/managed-agents | parts shipagent harness
ReAct (2022) | https://arxiv.org/abs/2210.03629 | plan control research
LLMCompiler (2023) | https://arxiv.org/abs/2312.04511 | plan
ReWOO (2023) | https://arxiv.org/abs/2305.18323 | plan
Tree of Thoughts (2023) | https://arxiv.org/abs/2305.10601 | plan budgets
CodeAct, Executable Code Actions (2024) | https://arxiv.org/abs/2402.01030 | execute
Large Language Models Cannot Self-Correct Reasoning Yet (2023) | https://arxiv.org/abs/2310.01798 | reflect
Self-Refine (2023) | https://arxiv.org/abs/2303.17651 | reflect
Reflexion (2023) | https://arxiv.org/abs/2303.11366 | reflect
Cognition: Multi-Agents, What's Actually Working | https://cognition.com/blog/multi-agents-working | reflect shipagent
A2A and MCP | https://a2a-protocol.org/latest/topics/a2a-and-mcp/ | shipagent between
Temporal: What is Temporal? | https://docs.temporal.io/temporal | complexity workflow frameworks graphs
tau-bench: Tool-Agent-User Interaction in Real-World Domains (2024) | https://arxiv.org/abs/2406.12045 | support trials
Anthropic: Introducing advanced tool use | https://www.anthropic.com/engineering/advanced-tool-use | tooling
MCP specification: Tools | https://modelcontextprotocol.io/specification/latest/server/tools | tooling
MCP docs: Security best practices | https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices | tooling injection
OpenAI: Structured outputs in the API | https://openai.com/index/introducing-structured-outputs-in-the-api/ | tooling extract
Efficient Guided Generation for Large Language Models (2023) | https://arxiv.org/abs/2307.09702 | tooling sampling modelapi
Claude docs: Computer use tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool | screens
OSWorld: Benchmarking Multimodal Agents in Real Computer Environments (2024) | https://arxiv.org/abs/2404.07972 | screens
WebArena (2023) | https://arxiv.org/abs/2307.13854 | screens
Anthropic: Common agentic design patterns for AI agent workflows | https://claude.com/resources/articles/common-workflow-patterns-for-ai-agents-and-when-to-use-them | compose
LangChain: Deep Agents vs LangChain vs LangGraph (2026) | https://www.langchain.com/blog/deep-agents-vs-langchain-vs-langgraph | frameworks
LangChain docs: Overview | https://docs.langchain.com/oss/python/langchain/overview | frameworks
LangGraph docs: Overview | https://docs.langchain.com/oss/python/langgraph/overview | frameworks graphs
LangGraph docs: Interrupts | https://docs.langchain.com/oss/python/langgraph/interrupts | graphs
LangGraph docs: Persistence | https://docs.langchain.com/oss/python/langgraph/persistence | graphs
LangGraph docs: Fault tolerance | https://docs.langchain.com/oss/python/langgraph/fault-tolerance | graphs
OpenAI Agents SDK docs | https://openai.github.io/openai-agents-python/ | frameworks
Google Agent Development Kit docs | https://adk.dev/ | frameworks
Microsoft Agent Framework docs | https://learn.microsoft.com/en-us/agent-framework/overview/ | frameworks
Claude docs: Agent SDK | https://platform.claude.com/docs/en/agent-sdk/overview | frameworks
A2A specification | https://a2a-protocol.org/latest/specification/ | between
A2A docs: Life of a task | https://a2a-protocol.org/latest/topics/life-of-a-task/ | between
A2A docs: Agent discovery | https://a2a-protocol.org/latest/topics/agent-discovery/ | between

# Harnesses and workspaces
AGENTS.md | https://agents.md/ | workspace portable practice
Agent Skills | https://agentskills.io/home | parts portable practice
Model Context Protocol: Introduction | https://modelcontextprotocol.io/docs/getting-started/intro | parts practice tooling
Gemini CLI: GEMINI.md context files | https://geminicli.com/docs/cli/gemini-md/ | workspace
Claude Code docs: Memory | https://code.claude.com/docs/en/memory | workspace context
Claude Code docs: Skills | https://code.claude.com/docs/en/skills | workspace
Claude Code docs: Hooks | https://code.claude.com/docs/en/hooks | hooks harness
Claude Code docs: Permissions | https://code.claude.com/docs/en/permissions | walls
Claude Code docs: Sandboxing | https://code.claude.com/docs/en/sandboxing | walls
Mitchell Hashimoto: My AI Adoption Journey | https://mitchellh.com/writing/my-ai-adoption-journey | harness hooks
OpenAI: Harness engineering | https://openai.com/index/harness-engineering/ | context harness walls
LangChain: Improving Deep Agents with harness engineering | https://langchain.com/blog/improving-deep-agents-with-harness-engineering | hooks
Anthropic: Effective context engineering | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | context
Anthropic: Effective harnesses for long-running agents | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | longrun
Anthropic: Harness design for long-running apps | https://www.anthropic.com/engineering/harness-design-long-running-apps | longrun measure
Vercel: We removed 80% of our agent's tools | https://vercel.com/blog/we-removed-80-percent-of-our-agents-tools | measure
Evaluating AGENTS.md (2026) | https://arxiv.org/abs/2602.11988 | context
HarnessTax (2026) | https://arxiv.org/abs/2612.05657 | longrun measure
What Does a Harness Buy? Tokens, Mostly (2026) | https://arxiv.org/abs/2610.04433 | measure

# Code and data tools
SWE-bench: Can Language Models Resolve Real-World GitHub Issues? (2023) | https://arxiv.org/abs/2310.06770 | coding
SWE-agent: Agent-Computer Interfaces (2024) | https://arxiv.org/abs/2405.15793 | coding
Modern Code Review: A Case Study at Google (2018) | https://research.google/pubs/modern-code-review-a-case-study-at-google/ | review
How is Google using AI for internal code migrations? (2025) | https://arxiv.org/abs/2501.06972 | migrate
Spider: Text-to-SQL Dataset (2018) | https://arxiv.org/abs/1809.08887 | sql
BIRD: Large-Scale Database Grounded Text-to-SQLs (2023) | https://arxiv.org/abs/2305.03111 | sql

# Voice, images and documents
Robust Speech Recognition via Large-Scale Weak Supervision (2022) | https://arxiv.org/abs/2212.04356 | voice transcribe meet
pyannote.audio: Neural Building Blocks for Speaker Diarization (2019) | https://arxiv.org/abs/1911.01255 | transcribe meet
RFC 8825: Real-Time Protocols for Browser-Based Applications | https://www.rfc-editor.org/rfc/rfc8825 | voice
QMSum: Query-based Multi-domain Meeting Summarization (2021) | https://arxiv.org/abs/2104.05938 | meet
Learning Transferable Visual Models From Natural Language Supervision (2021) | https://arxiv.org/abs/2103.00020 | multimodal
High-Resolution Image Synthesis with Latent Diffusion Models (2021) | https://arxiv.org/abs/2112.10752 | image
C2PA: Content provenance standard | https://c2pa.org/ | image
LayoutLMv3: Pre-training for Document AI (2022) | https://arxiv.org/abs/2204.08387 | extract
OCR-free Document Understanding Transformer (2021) | https://arxiv.org/abs/2111.15664 | extract
FinQA: Numerical Reasoning over Financial Data (2021) | https://arxiv.org/abs/2109.00122 | findocs
CUAD: Expert-Annotated Dataset for Legal Contract Review (2021) | https://arxiv.org/abs/2103.06268 | legal

# Evaluation and safety
Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena (2023) | https://arxiv.org/abs/2306.05685 | evals
Adding Error Bars to Evals (2024) | https://arxiv.org/abs/2411.00640 | evals measure
A Holistic Approach to Undesired Content Detection in the Real World (2022) | https://arxiv.org/abs/2208.03274 | moderate
Llama Guard (2023) | https://arxiv.org/abs/2312.06674 | moderate live
Indirect Prompt Injection in Real-World Applications (2023) | https://arxiv.org/abs/2302.12173 | email injection
29 CFR 1607.4: Information on impact (four-fifths rule) | https://www.law.cornell.edu/cfr/text/29/1607.4 | resume
New York City: Automated Employment Decision Tools | https://www.nyc.gov/site/dca/about/automated-employment-decision-tools.page | resume
FDA guidance: Clinical Decision Support Software | https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software | medical
Large Language Models Encode Clinical Knowledge (2022) | https://arxiv.org/abs/2212.13138 | medical
OWASP LLM01: Prompt injection | https://genai.owasp.org/llmrisk/llm01-prompt-injection/ | injection
Simon Willison: The lethal trifecta for AI agents | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ | injection
Meta: Agents Rule of Two | https://ai.meta.com/blog/practical-ai-agent-security/ | injection
AgentDojo: Prompt Injection Attacks and Defenses (2024) | https://arxiv.org/abs/2406.13352 | injection
Defeating Prompt Injections by Design (2025) | https://arxiv.org/abs/2503.18813 | injection
Design Patterns for Securing LLM Agents against Prompt Injections (2025) | https://arxiv.org/abs/2506.08837 | injection
Anthropic: Demystifying evals for AI agents | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | tracing evals trials evalsuite
OpenTelemetry: Generative AI conventions | https://github.com/open-telemetry/semantic-conventions-genai | tracing watch
OpenTelemetry docs: Sampling | https://opentelemetry.io/docs/concepts/sampling/ | tracing
Why Language Models Hallucinate (2025) | https://arxiv.org/abs/2509.04664 | doubt
Language Models (Mostly) Know What They Know (2022) | https://arxiv.org/abs/2207.05221 | doubt
SelfCheckGPT (2023) | https://arxiv.org/abs/2303.08896 | doubt
On Calibration of Modern Neural Networks (2017) | https://arxiv.org/abs/1706.04599 | doubt
Hamel Husain: AI evals, questions and answers | https://hamel.dev/blog/posts/evals-faq/ | failures
Hamel Husain: A field guide to improving AI products | https://hamel.dev/blog/posts/field-guide/ | failures
Who Validates the Validators? (2024) | https://arxiv.org/abs/2404.12272 | failures
How to Correctly Report LLM-as-a-Judge Evaluations (2025) | https://arxiv.org/abs/2511.21140 | failures
Red Teaming Language Models to Reduce Harms (2022) | https://arxiv.org/abs/2209.07858 | redteam
HarmBench (2024) | https://arxiv.org/abs/2402.04249 | redteam
Best-of-N Jailbreaking (2024) | https://arxiv.org/abs/2412.03556 | redteam
XSTest: Exaggerated Safety Behaviours (2023) | https://arxiv.org/abs/2308.01263 | redteam
Rule of three in statistics | https://en.wikipedia.org/wiki/Rule_of_three_(statistics) | redteam lookalike
Does mutation testing improve testing practices? (2021) | https://arxiv.org/abs/2103.07189 | mutants
Mutation-Guided LLM-based Test Generation at Meta (2025) | https://arxiv.org/abs/2501.12862 | mutants
ImpossibleBench: Do agents exploit test cases? (2025) | https://arxiv.org/abs/2510.20270 | mutants aibuild
Hypothesis: Property-based testing | https://hypothesis.readthedocs.io/en/latest/ | mutants
Firecracker: Micro virtual machines | https://firecracker-microvm.github.io/ | mutants
gVisor: What it is | https://gvisor.dev/docs/ | mutants
McNemar's test | https://en.wikipedia.org/wiki/McNemar%27s_test | prompting
Constitutional Classifiers (2025) | https://arxiv.org/abs/2501.18837 | guards guardtune
OWASP Top 10 for LLM applications | https://genai.owasp.org/llm-top-10/ | guards
NVIDIA docs: NeMo Guardrails, guardrail types | https://docs.nvidia.com/nemo/guardrails/latest/about/rail-types.html | guards
NVIDIA docs: NeMo Evaluator | https://docs.nvidia.com/nemo/evaluator/latest/index.html | evalsuite
Anthropic: How to evaluate new models | https://claude.com/resources/articles/how-teams-evaluate-new-models | evalsuite swapmodel
Anthropic: A postmortem of three recent issues (2025) | https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues | quietdrop oncall
Anthropic: An update on recent Claude Code quality reports (2026) | https://www.anthropic.com/engineering/april-23-postmortem | quietdrop
# Clouds
Amazon Bedrock docs: Runtime metrics | https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring-runtime-metrics.html | watch
Amazon Bedrock docs: Service tiers | https://docs.aws.amazon.com/bedrock/latest/userguide/service-tiers-inference.html | capacity
Amazon Bedrock docs: Provisioned Throughput | https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html | capacity
Amazon Bedrock docs: How tokens count against quotas | https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html | twoclouds
Amazon Bedrock docs: Guardrails | https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html | guards clouds
Amazon Bedrock docs: Guardrails for streamed answers | https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-streaming.html | guardtune
Amazon Bedrock AgentCore docs | https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html | clouds frameworks
AgentCore docs: Policy | https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/policy.html | guards
AgentCore docs: Evaluations | https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/evaluations.html | evalsuite
Azure docs: Provisioned throughput | https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/provisioned-throughput | capacity
Azure docs: Deployment types | https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/deployment-types | twoclouds capacity
Azure docs: Quota | https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/quota | twoclouds
Azure docs: Monitoring reference | https://learn.microsoft.com/en-us/azure/foundry/openai/monitor-openai-reference | watch
Azure docs: Guardrails in Foundry | https://learn.microsoft.com/en-us/azure/foundry/guardrails/guardrails-overview | guards
Azure docs: Guardrails for hosted agents | https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/add-hosted-agent-guardrails | guardtune
Azure docs: Foundry Agent Service | https://learn.microsoft.com/en-us/azure/foundry/agents/overview | clouds
Google Cloud docs: Agent platform overview | https://docs.cloud.google.com/gemini-enterprise-agent-platform/overview | clouds
Google Cloud docs: Model Armor | https://docs.cloud.google.com/model-armor/model-armor-vertex-integration | twoclouds guardtune
Google Cloud docs: Provisioned Throughput | https://docs.cloud.google.com/vertex-ai/generative-ai/docs/provisioned-throughput/overview | capacity
Google Cloud docs: GKE Inference Gateway | https://docs.cloud.google.com/kubernetes-engine/docs/concepts/about-gke-inference-gateway | clouds
CoreWeave docs | https://docs.coreweave.com/ | clouds
Nebius docs | https://docs.nebius.com/ | clouds

# Products and decisions
Gmail Smart Compose (2019) | https://arxiv.org/abs/1906.00080 | email
Improving Instagram notification management with machine learning | https://engineering.fb.com/2022/10/31/ml-applications/instagram-notification-management-machine-learning/ | notify
Android docs: Notification channels | https://developer.android.com/develop/ui/views/notifications/channels | notify
AWS: SaaS tenant isolation strategies | https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html | tenants
Knowledge tracing: Modeling the acquisition of procedural knowledge (1994) | https://doi.org/10.1007/BF01099821 | learn
Deep Knowledge Tracing (2015) | https://arxiv.org/abs/1506.05908 | learn
XGBoost: A Scalable Tree Boosting System (2016) | https://arxiv.org/abs/1603.02754 | fraud
Time-Series Anomaly Detection Service at Microsoft (2019) | https://arxiv.org/abs/1906.03821 | anomaly
Dynamic pricing and learning (2015) | https://doi.org/10.1016/j.sorms.2015.03.001 | pricing
Claude docs: Prompt engineering | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview | prompting
Language Models are Few-Shot Learners (2020) | https://arxiv.org/abs/2005.14165 | prompting
Claude docs: Stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | modelapi
Claude docs: Structured outputs | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | modelapi sampling
Claude docs: Prompt caching | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | spend prompting caches
OpenAI docs: Prompt caching | https://developers.openai.com/api/docs/guides/prompt-caching | caches spend
Claude docs: Batch processing | https://platform.claude.com/docs/en/build-with-claude/batch-processing | spend
FrugalGPT (2023) | https://arxiv.org/abs/2305.05176 | spend
How is ChatGPT's behavior changing over time? (2023) | https://arxiv.org/abs/2307.09009 | swapmodel
Google SRE: Canarying releases | https://sre.google/workbook/canarying-releases/ | swapmodel
Google PAIR: People and AI guidebook | https://pair.withgoogle.com/guidebook/ | pilot
OpenAI: Identifying and scaling AI use cases | https://openai.com/business/guides-and-resources/identifying-and-scaling-ai-use-cases/ | pilot
OpenID Connect Core | https://openid.net/specs/openid-connect-core-1_0.html | rollout
SCIM: System for Cross-domain Identity Management | https://datatracker.ietf.org/doc/html/rfc7644 | rollout
EU AI Act: High-risk uses | https://artificialintelligenceact.eu/annex/3/ | rollout
EU AI Act: Forbidden uses | https://artificialintelligenceact.eu/article/5/ | rollout
NIST: AI risk management framework | https://www.nist.gov/itl/ai-risk-management-framework | rollout
Claude Code docs: Best practices | https://code.claude.com/docs/en/best-practices | aibuild
GitHub Spec Kit | https://github.com/github/spec-kit | aibuild
Documenting architecture decisions (2011) | https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions | tradeoffs
Architecture decision record | https://martinfowler.com/bliki/ArchitectureDecisionRecord.html | tradeoffs
Amazon: 2016 letter to shareholders, on decisions that can be reversed | https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders | tradeoffs
Impact of Early-2025 AI on Experienced Open-Source Developers (2025) | https://arxiv.org/abs/2507.09089 | aibuild
Anthropic: The AI-native SDLC playbook (2026) | https://claude.com/resources/articles/the-ai-native-sdlc-playbook | plays
Anthropic: The path to an AI-native SDLC (2026) | https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start | plays
Anthropic: The founder's playbook | https://claude.com/resources/articles/the-founders-playbook | plays

# Web and networking
RFC 9110: HTTP Semantics | https://www.rfc-editor.org/rfc/rfc9110 | request balance shortener
RFC 1034: Domain names | https://www.rfc-editor.org/rfc/rfc1034 | request
RFC 8446: TLS 1.3 | https://www.rfc-editor.org/rfc/rfc8446 | request
RFC 9000: QUIC | https://www.rfc-editor.org/rfc/rfc9000 | request
RFC 9111: HTTP Caching | https://www.rfc-editor.org/rfc/rfc9111 | cdn
RFC 8246: HTTP Immutable Responses | https://www.rfc-editor.org/rfc/rfc8246 | cdn
RFC 5861: Stale content | https://www.rfc-editor.org/rfc/rfc5861 | cache cdn
RFC 9568: VRRP version 3 | https://www.rfc-editor.org/rfc/rfc9568 | balance
RFC 6202: Long polling and streaming | https://www.rfc-editor.org/rfc/rfc6202 | realtime
RFC 6455: The WebSocket Protocol | https://www.rfc-editor.org/rfc/rfc6455 | realtime chat
WHATWG HTML: Server-sent events | https://html.spec.whatwg.org/multipage/server-sent-events.html | chatgpt realtime chat modelapi
RFC 6585: Additional HTTP Status Codes | https://www.rfc-editor.org/rfc/rfc6585 | ratelimit
IETF draft: RateLimit header fields | https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/ | ratelimit

# Speed, scale and reliability
The Tail at Scale (2013) | https://research.google/pubs/the-tail-at-scale/ | latency
A Proof for the Queuing Formula L = λW, Little's law (1961) | https://doi.org/10.1287/opre.9.3.383 | latency queue
Google SRE book: Service Level Objectives | https://sre.google/sre-book/service-level-objectives/ | latency
Google SRE book: Handling Overload | https://sre.google/sre-book/handling-overload/ | sizing ratelimit
Google SRE book: Load Balancing in the Datacenter | https://sre.google/sre-book/load-balancing-datacenter/ | balance
Google SRE book: Availability Table | https://sre.google/sre-book/availability-table/ | failover
Google SRE book: Data Integrity | https://sre.google/sre-book/data-integrity/ | failover chat
Google SRE book: Monitoring Distributed Systems | https://sre.google/sre-book/monitoring-distributed-systems/ | observe anomaly
Google SRE workbook: Alerting on SLOs | https://sre.google/workbook/alerting-on-slos/ | observe watch
Dapper, a Large-Scale Distributed Systems Tracing Infrastructure (2010) | https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/ | observe tracing
Jeff Dean: LADIS 2009 keynote | https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf | sizing
The Power of Two Choices in Randomized Load Balancing (2001) | https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf | balance
Scaling Memcache at Facebook (2013) | https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala | cache
The Twelve-Factor App | https://12factor.net/ | stateless
Release It!, second edition | https://pragprog.com/titles/mnee2/release-it-second-edition/ | retry
Martin Fowler: Circuit Breaker | https://martinfowler.com/bliki/CircuitBreaker.html | retry gateway
Amazon Builders' Library: Timeouts, retries and backoff with jitter | https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/ | retry
AWS Well-Architected: Reliability pillar | https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html | failover
AWS: Disaster recovery options in the cloud | https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html | failover
Chaos Engineering (2016) | https://arxiv.org/abs/1702.05843 | failover
Redis docs: Rate limiter pattern with INCR | https://redis.io/docs/latest/commands/incr/ | ratelimit
Google SRE book: Managing Incidents | https://sre.google/sre-book/managing-incidents/ | oncall
Google SRE book: Postmortem Culture | https://sre.google/sre-book/postmortem-culture/ | oncall

# Data and messaging
The Ubiquitous B-Tree (1979) | https://doi.org/10.1145/356770.356776 | index
PostgreSQL docs: Indexes | https://www.postgresql.org/docs/current/indexes.html | index
PostgreSQL docs: Multicolumn indexes | https://www.postgresql.org/docs/current/indexes-multicolumn.html | index
PostgreSQL docs: Using EXPLAIN | https://www.postgresql.org/docs/current/using-explain.html | index
PostgreSQL docs: High availability and replication | https://www.postgresql.org/docs/current/high-availability.html | replicate
PostgreSQL docs: Transaction isolation | https://www.postgresql.org/docs/current/transaction-iso.html | transact
Session Guarantees for Weakly Consistent Replicated Data (1994) | https://www.cs.cornell.edu/courses/cs734/2000FA/cached%20papers/SessionGuaranteesPDIS_1.html | replicate
In Search of an Understandable Consensus Algorithm, Raft (2014) | https://raft.github.io/raft.pdf | replicate lease
Dynamo: Amazon's Highly Available Key-value Store (2007) | https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf | shard sqlnosql consist offline
Spanner: Google's Globally Distributed Database (2012) | https://research.google/pubs/spanner-googles-globally-distributed-database/ | shard
Bigtable: A Distributed Storage System for Structured Data (2006) | https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/ | sqlnosql
Consistent Hashing and Random Trees (1997) | https://doi.org/10.1145/258533.258660 | shard
A Relational Model of Data for Large Shared Data Banks (1970) | https://doi.org/10.1145/362384.362685 | sqlnosql
The Transaction Concept (1981) | https://jimgray.azurewebsites.net/papers/thetransactionconcept.pdf | transact
A Critique of ANSI SQL Isolation Levels (1995) | https://www.microsoft.com/en-us/research/publication/a-critique-of-ansi-sql-isolation-levels/ | transact
Sagas (1987) | https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf | transact pay workflow
Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services (2002) | https://doi.org/10.1145/564585.564601 | consist
Consistency Tradeoffs in Modern Distributed Database System Design, PACELC (2012) | https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf | consist
Conflict-free Replicated Data Types (2011) | https://inria.hal.science/inria-00609399 | consist offline
AWS docs: Amazon SQS visibility timeout | https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html | queue image
AWS docs: Amazon SQS dead-letter queues | https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html | queue
Kafka: A Distributed Messaging System for Log Processing (2011) | https://www.microsoft.com/en-us/research/wp-content/uploads/2017/09/Kafka.pdf | stream sqlnosql shortener
Apache Kafka docs: Design | https://kafka.apache.org/42/design/design/ | stream
Confluent docs: Consumer design | https://docs.confluent.io/kafka/design/consumer-design.html | stream
Redis docs: Pub/sub | https://redis.io/docs/latest/develop/pubsub/ | realtime chat
Timelines at Scale (2012) | https://www.infoq.com/presentations/Twitter-Timeline-Scalability/ | feed
Time, Clocks, and the Ordering of Events in a Distributed System (1978) | https://lamport.azurewebsites.net/pubs/time-clocks.pdf | chat offline
Stripe docs: Idempotent requests | https://docs.stripe.com/api/idempotent_requests | pay graphs
Modern Treasury: Accounting for developers | https://www.moderntreasury.com/journal/accounting-for-developers-part-i | pay
Microservices.io: Transactional outbox | https://microservices.io/patterns/data/transactional-outbox.html | outbox
Debezium docs: Outbox event router | https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html | outbox
Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency (1989) | https://doi.org/10.1145/74850.74870 | lease
How to do distributed locking (2016) | https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html | lease
Local-first software (2019) | https://www.inkandswitch.com/essay/local-first/ | offline
R-trees: A Dynamic Index Structure for Spatial Searching (1984) | https://doi.org/10.1145/602259.602266 | nearby
H3 docs: Hexagonal map cells | https://h3geo.org/docs/ | nearby
Redis docs: Geospatial | https://redis.io/docs/latest/develop/data-types/geospatial/ | nearby
PostGIS workshop: Spatial indexing | https://postgis.net/workshops/postgis-intro/indexing.html | nearby

# Knowledge architecture lab
Open Knowledge Format specification v0.3 (2026) | https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md | knowledgearchitecture portable
Interpretable Context Methodology: Folder Structure as Agentic Architecture (2026) | https://arxiv.org/abs/2603.16021 | knowledgearchitecture context
Transformers v4.47.1 documentation (2024) | https://github.com/huggingface/transformers/tree/v4.47.1/docs/source/en | knowledgearchitecture
GraphRAG query engine overview | https://github.com/microsoft/graphrag/blob/main/docs/query/overview.md | knowledgearchitecture rag

# Storage engines, kernels and fewer bits
The Log-Structured Merge-Tree (1996) | https://doi.org/10.1007/s002360050048 | lsm
Space/Time Trade-offs in Hash Coding with Allowable Errors, Bloom filters (1970) | https://doi.org/10.1145/362686.362692 | lsm
RocksDB Tuning Guide | https://github.com/facebook/rocksdb/wiki/RocksDB-Tuning-Guide | lsm
Optimizing Space Amplification in RocksDB (2017) | https://www.eecg.utoronto.ca/~stumm/Papers/Dong-CIDR-16.pdf | lsm
Martin Fowler: CQRS | https://martinfowler.com/bliki/CQRS.html | readwrite
PostgreSQL docs: Populating a database | https://www.postgresql.org/docs/current/populate.html | readwrite
FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness (2022) | https://arxiv.org/abs/2205.14135 | kernels
NVIDIA docs: CUDA programming model | https://docs.nvidia.com/cuda/archive/13.4.1/cuda-programming-guide/01-introduction/programming-model.html | kernels
AWQ: Activation-aware Weight Quantization (2023) | https://arxiv.org/abs/2306.00978 | quantize
"Give Me BF16 or Give Me Death"? Accuracy and performance of quantized models (2024) | https://arxiv.org/abs/2411.02355 | quantize
Accelerating Large Language Model Decoding with Speculative Sampling (2023) | https://arxiv.org/abs/2302.01318 | speculate
EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty (2024) | https://arxiv.org/abs/2401.15077 | speculate
vLLM: How speculative decoding boosts performance | https://vllm.ai/blog/2024-10-17-spec-decode | speculate
*/});
