courseText('ai/ai-engineering-fundamentals', () => {/*
@problem | Start with the problem | flag | orange | AI engineering fundamentals
A solar installer takes three days to send a quote. Before choosing any technology, find out why.
level: basic
metrics: Outcome / Judgment steps / Exact steps / Added when
learn: Name the outcome>2; Map the work as done today>3; Split judgment from rules>4; Add complexity on evidence>5
legend: req=request, data=information, ctl=decision, res=quote
nodes:
cust 0,0 laptop - customer | "What would panels on my roof cost?"
sales 1,1 orange users Sales~today | Reads the email, checks the roof, finds prices and writes the quote by hand.
survey 2,0 blue image Site survey~photos | Roof area, pitch and shade. Needs a trained eye.
price 2,2 green card Prices~exact | Panel and labour rates. One right answer.
assist 3,1 yellow chip Assistant~drafts | Reads the request and drafts the quote.
ok 4,0 green flag Approval~a person | Nothing reaches a customer without it.
quote 5,1 docs - quote | The deliverable, in the approved template.
edges: cust<>sales sales>survey sales>price sales>assist survey>assist price>assist assist>ok ok>quote
== The pull | Problem | "We need a multi-agent system"
The first proposal is three agents, a vector database and a router. Nobody has asked why quotes take three days.
Find the **simplest solution** and add complexity only when needed.
* Key idea: every technology solves a particular problem. Name yours first.
add: cust sales
flows: req:cust>sales
set: 0=not named! 1=unknown! 2=unknown! 3=fashion!
== Outcome | Solution | Say what "better" means
"Quotes out within one day, with no pricing errors." Now every idea can be tested against it.
* Good to know: if you cannot say how you would measure it, you cannot tell if the build worked.
+ A measurable outcome
chips: sales=target: 1 day
flows: req:cust>sales res:sales>cust@1.5
set: 0=1 day+
== Today's work | Technique | Follow one quote by hand
Sales waits two days for survey photos. Writing the quote takes twenty minutes.
The bottleneck is **collecting information**, not writing.
* Good to know: an upload form for roof photos may remove more delay than any model.
+ Survey and price list as inputs
add: survey price
flows: data:sales>survey data:sales>price@0.6
== Judgment or rule | Trade-off | Some steps must be exact
Reading a vague email and judging shade take **judgment**. Multiplying rates by quantity does not.
> def quote(panels, hours):
>     return (panels * RATE["panel"]
>           + hours * RATE["labour"])
* Good to know: a model should not do the arithmetic, and should not decide who may approve a discount.
+ Code for prices, a model for language
add: assist
flows: req:sales>assist data:survey>assist@0.8 data:price>assist@1
set: 1=model helps+ 2=code+
lab: need
see: method-2=Which kind of failure is it?
== Evidence | Numbers | Add a layer when something measured fails
Start with organised files and a person approving. Add an integration, retrieval or orchestration when a **measured limit** asks for it.
* Good to know: this is not a ladder you must climb. Many teams stop early, correctly.
+ Human approval before sending
add: ok quote
flows: req:assist>ok res:ok>quote@1.2
set: 3=evidence+
== Recap | Recap | Outcome, work, then tools
Name the outcome, follow the work, separate judgment from rules, and build the minimum that delivers.
* One line: the best architecture is the smallest one that meets the need.
flows: req:cust>sales>assist data:survey>assist@0.6 data:price>assist@0.9 req:assist>ok@2 res:ok>quote@3
?? Quotes are slow because survey photos arrive late. What should come first? | *A better way to collect the photos | A faster model that writes the quotes | A vector database for the old quotes | The delay is in getting information. No model changes that.
?? The team says the new assistant is "better". What do you ask for before building more? | A demo with the most impressive example | A list of the models that were compared | *The number that should move, and its value today | Without a starting value nobody can tell improvement from enthusiasm.
@workspace | The workspace is the product | doc | blue | AI engineering fundamentals
Before building an agent, organise what a new employee would need to write that quote.
level: basic
metrics: Finds the rules / Loads / Policy held by / New task needs
learn: Organise like a new hire will read it>2; Write a map, not a manual>3; Choose push or pull>5; Enforce what must hold>5
legend: req=request, data=file, ctl=enforced rule, res=draft
nodes:
user 0,0 laptop - sales | "Draft a quote for the Rao roof."
model 1,1 yellow chip Model~+ harness | Reads the map, then opens what the task needs.
map 2,0 docs - AGENTS.md | What lives where, and the few rules.
flow 3,1 docs - quote.md | The steps for this task.
files 4,0 cyl - files | Prices, templates and customer records.
app 2,2 green lock App~policy | Adds mandatory rules and checks access.
edges: user<>model model<>map model<>flow model<>files user>app app>model
== Scattered | Problem | The knowledge lives in three heads
Prices are in a spreadsheet, shade rules in a chat thread, the template on someone's laptop. No model can use what it cannot find.
* Key idea: files and folders are durable. Organise them first.
see: context-1=Instructions and context
add: user model
flows: req:user>model
set: 0=cannot! 1=a pasted blob! 2=hope! 3=a new agent!
== Folders | Solution | One place per kind of thing
> solar/
>   AGENTS.md
>   knowledge/  prices.csv
>   workflows/  quote.md
>   templates/  quote.docx
>   customers/  rao/
>   outputs/
Facts, procedures, templates and records stay apart, so each can change alone.
* Good to know: one workspace can serve quotes, follow-ups and reports.
+ A shared workspace in Git
add: files
flows: data:model>files data:files>model@1.2
set: 0=in folders+ 3=a new workflow file+
== Map | Technique | A map, not an agent
> knowledge/  approved facts
> workflows/  how to do tasks
> customers/  records
> Read only what you need.
> Do not invent prices.
> Ask before sending anything.
Tools load instruction files differently: Gemini CLI looks for `GEMINI.md`. Keep **one source** and point the others at it.
* Good to know: keep the map short. Detail belongs in the folders it points to.
+ AGENTS.md as the map
add: map flow
flows: data:model>map data:model>flow@1 data:flow>model@2
set: 1=only what is needed+
lab: pull
== Level by level | Technique | Map, then workflow, then records
The model reads the map, picks `quote.md`, and only then opens the price list and this customer's folder.
* Good to know: prompt engineering asks how to word the request. Context engineering asks what information, tools and limits the task needs.
~ Detail loads on demand
flows: data:model>map data:model>flow@0.8 data:model>files@1.6 res:model>user@2.8
== Push or pull | Trade-off | Who chooses the context?
**Push**: your application picks the files. Predictable. **Pull**: the model looks them up. Flexible.
Use both: the app **enforces** discount limits and access, the model finds the optional detail.
* Good to know: a sentence in Markdown guides behaviour. It does not secure anything.
+ Mandatory policy enforced by the app
add: app
flows: req:user>app ctl:app>model@1.1 data:model>files@2.2
set: 2=code+
== Recap | Recap | Organise, map, load, enforce
One workspace serves quotes, follow-ups and reports, with no separate deployed agent for each.
* One line: the right context at the right time, not the most.
flows: req:user>app>model data:model>map@1.4 data:model>flow@2 data:model>files@2.6 res:model>user@3.6
?? Only a manager may approve a 15% discount. Where does that rule belong? | In AGENTS.md, in capital letters near the top | *In code that checks who is approving | In the quote workflow, as the first step | Instructions can be ignored or talked around. Access rules need enforcement outside the model.
?? Prices are in a CSV, an old PDF and a chat thread. What do you do first? | Load all three and let the model pick | Ask the model to merge them on each quote | *Make one file the source, and link to it | Three copies disagree sooner or later. The model cannot know which one the business trusts.
@parts | Model, harness, tool, skill | gear | green | AI engineering fundamentals
Words that get mixed up in meetings. One quote request shows what each part does.
level: basic
metrics: Words reused / Arithmetic by / Integrations / Tested like
learn: Name each part>2; Tell a tool from a skill>3; Give exact work to code>4; Reuse software habits>5
legend: req=request, tool=call, data=information, res=answer
nodes:
user 0,0 laptop - sales | Asks for a quote.
harness 1,1 orange gear Harness~runs the loop | Calls the model, runs tools, manages context and permissions.
model 2,0 yellow chip Model~language | Understands the request and writes the text.
skill 2,2 docs - quote skill | Instructions, a template and an optional script.
calc 3,1 green gear calc()~exact | Ordinary code that works out the price.
mcp 4,0 blue gate MCP server~CRM | A standard way to reach the customer system.
mem 4,2 cyl - memory | What persists between tasks.
edges: user<>harness harness<>model harness<>skill harness<>calc harness<>mcp harness<>mem
== Muddle | Problem | "The agent forgot the price"
Was it the model, the context, the tool or the memory? With one word for everything, nobody can fix it.
* Key idea: name the part, then fix that part.
see: harness-1=What a harness is
add: user harness
flows: req:user>harness
set: 0=agent! 1=the model! 2=one each! 3=by eye!
== Core | Concept | Model, harness, agent
The **model** reads and writes. The **harness** runs the loop and holds permissions. Together, pursuing a goal, they act as an **agent**.
* Good to know: a **workflow** is a path you defined in advance. An agent chooses its own path. Prefer the workflow when the steps are known.
+ Model inside a harness
add: model
flows: req:user>harness data:harness>model@1 data:model>harness@2
set: 0=model + harness+
== Skill and tool | Technique | One tells how, the other does
A **tool** is something that runs, with a defined interface. A **skill** is reusable instructions that may include scripts.
**MCP** is a protocol for connecting applications to outside tools and data.
* Good to know: a skill is text the model may follow. A tool is code that behaves the same each time.
+ Skill for the procedure
+ MCP server for the customer system
add: skill mcp
flows: data:skill>harness tool:harness>mcp@1.1 data:mcp>harness@2.2
set: 2=one protocol+
== Exact work | Trade-off | Language to models, sums to code
The model can read "about twenty panels, two-storey house". Code turns 20 panels and 14 hours into a price.
* Try it: sort each task into model or code.
+ Deterministic price tool
add: calc
flows: tool:harness>calc data:calc>harness@1
set: 1=code+
lab: semantic
== Old habits | Solution | It is still software
Skills are versioned packages, instruction files are configuration, tools are small utilities, and **evaluations** are tests for behaviour.
* Good to know: keep them in Git. A changed prompt deserves a review like changed code.
+ Versioning, interfaces and evaluations
add: mem
flows: data:harness>mem data:mem>harness@1.2
set: 3=evals+
== Recap | Recap | Each part has one job
Model for language, harness for control, tools for action, skills for know-how, memory for what lasts.
* One line: use models for meaning and code for exactness.
flows: req:user>harness data:harness>model@0.8 tool:harness>calc@1.6 tool:harness>mcp@2.4 res:harness>user@3.4
?? Which job should not be left to a model? | *Calculating the outstanding balance | Drafting a polite reply to a complaint | Summarising a long complaint for a manager | The balance has one right answer. Query or compute it, then let the model explain it.
?? The assistant can explain how to book a crew, but cannot book one. What is missing? | A skill with clearer booking instructions | *A tool that writes to the booking system | A larger model that follows steps better | A skill tells how. Only a tool acts on another system.
@portable | Portable knowledge | globe | lilac | AI engineering fundamentals
The company switches model providers. What does it have to rebuild?
level: basic
metrics: After a switch / Expert know-how / Past decisions / Final say
learn: Keep knowledge in open formats>2; Write down how experts judge>3; Record decisions and failures>4; Keep people where it matters>5
legend: req=task, data=knowledge, ctl=review, res=record
nodes:
a 0,0 yellow chip Model A~today | The current provider.
b 0,2 yellow chip Model B~tomorrow | A different provider or a local model.
ws 1,1 cyl - workspace | Knowledge, skills, decisions and tests in open formats.
expert 2,0 laptop - senior installer | Knows when a roof quote is risky.
log 3,1 docs - decisions/ | What was chosen, what failed and why.
review 4,0 green flag Human review~approve | Before anything that cannot be undone.
edges: a<>ws b<>ws expert>ws ws<>log log>review
== Locked in | Problem | It was all in one chat history
Months of corrections live inside one vendor's conversations. A switch starts from nothing.
* Key idea: tools are replaceable. Your knowledge should not be.
see: remember-1=Agent memory across incidents
add: a ws
flows: data:a>ws
set: 0=rebuild! 1=in heads! 2=forgotten! 3=unclear!
== Open formats | Solution | Files you can read without the tool
Markdown, CSV, JSON, YAML and SQL can be read by people and by any model.
Models still behave differently, so run the **same tasks** on each and compare.
* Good to know: keep the test tasks in the workspace too.
+ Knowledge outside the vendor
add: b
flows: data:b>ws data:ws>b@1.2
set: 0=swap and test+
lab: swap
== Expertise | Technique | Capture judgment, not only facts
> Before quoting a roof:
> - shade after 3 pm? ask photos
> - tiles older than 30 years?
>   send an installer first
> - not sure? say so, escalate
A price list is information. When to **stop and ask** is expertise.
* Good to know: interview your best person with real past cases, and record the reasons.
+ The installer's checklist
add: expert
flows: data:expert>ws
set: 1=in a checklist+
== Memory | Technique | Decisions and dead ends
> 2026-05-02 decision
> Quote micro-inverters on shaded
> roofs. String inverter failed
> on two sites. Owner: Meera.
New staff and new models build on it, and nobody repeats the experiment.
* Good to know: give each record a date and an owner.
+ Decision records under version control
add: log
flows: res:ws>log data:log>ws@1.2
set: 2=recorded+
== People | Trade-off | Assist first, automate where safe
Intent, then the model finds context and proposes, a person reviews, the approved action runs, and the result is recorded.
* Good to know: keep a person where judgment, accountability or an irreversible step is involved.
+ Review before execution
add: review
flows: data:a>ws res:ws>log@1 req:log>review@2
set: 3=a person+
== Recap | Recap | Open, explained, recorded, reviewed
Knowledge in readable files, expert judgment written down, decisions recorded, people on the irreversible steps.
* One line: change the model without losing the company's memory.
flows: data:expert>ws data:ws>b@1 res:ws>log@1.8 req:log>review@2.8
?? What is most likely to be lost when you change providers? | Price lists that you keep as CSV files | Workflows that you keep as files in Git | *Corrections made only in a chat | Anything that was never written to your own files stays behind.
?? You want to know whether a new model can replace the old one. What tells you most? | *The same real tasks, run on both models | A public benchmark that both models have taken | A week of using the new one and asking around | Your own tasks show your own risks. A benchmark measures somebody else's work.
@complexity | Choose complexity deliberately | split | yellow | AI engineering fundamentals
Someone asks for a memory agent, a router agent and a reviewer agent. Which problem does each solve?
level: basic
metrics: Agents / Records / Access control / Recovery
learn: Start with one agent>2; Dissolve the problem>3; Know where files stop working>4; Enforce guarantees outside the model>5
legend: req=task, data=data, ctl=control, res=result
nodes:
one 0,0 orange loop One agent~+ workspace | Handles quotes, summaries and reports.
git 1,1 docs - Git + files | Team knowledge and history.
db 2,0 cylb - database | Orders and bookings that change at the same time.
search 2,2 blue search Search index~large corpus | Thousands of manuals and permits.
auth 3,1 pink lock Identity~access | Decides who may see which customer.
flow 4,0 green clock Workflow engine~durable | Permit jobs that run for weeks and survive restarts.
helpers 4,2 lilac users Extra agents~isolated | Independent research, each with its own context.
edges: one<>git one<>db one<>search one>auth one>flow one<>helpers
== Too much | Problem | Five agents to send a quote
Each extra agent adds coordination, delay, repeated work and a new way to fail.
* Key idea: start with one agent. Add another when independence delivers something you can measure.
see: shipagent-3=Adding more agents
add: one
chips: one=5 proposed
set: 0=five! 1=in a prompt! 2=a prompt! 3=rerun!
== Dissolve | Solution | The problem may not need an agent
A "memory agent" may mean **decisions were never written down**. A "prompt router" may mean the **folders are a mess**.
Reuse what you have: Git, your database, your identity provider.
* Good to know: ask what would disappear if the knowledge were written down and easy to find.
+ One agent and a tidy workspace
add: git
flows: data:one>git data:git>one@1.1
set: 0=one+
== When it pays | Trade-off | Independent work, isolated context
Anthropic's research system beat a single agent by **90.2%** on its internal research eval. It also reported multi-agent systems using about **15x** the tokens of a chat.
* Try it: describe the job and see whether more agents are justified.
+ Helpers only for independent work
add: helpers
flows: req:one>helpers res:helpers>one@1.2
lab: more
== Boundaries | Technique | Where files are not enough
Many writers at once need a **transactional database**. A large corpus needs **search**. Work lasting weeks needs **durable workflows**.
* Good to know: each row is a requirement first and a product second.
+ Database, search and workflow engine
add: db search flow
flows: data:one>db data:one>search@0.6 ctl:one>flow@1.2
set: 1=a database+ 3=resumes+
lab: need2
== Guarantees | Failure | "Please do not show other customers"
A prompt is not access control. Tenant isolation, spending limits and business rules need **code that refuses**.
* Good to know: design for failure too. Decide what happens when the model or a tool is down.
+ Identity provider enforces access
add: auth
flows: ctl:one>auth
set: 2=enforced+
== Recap | Recap | Earn every layer
Files and one agent first, then the database, search, workflows or helpers that a real requirement demands.
* One line: complexity needs evidence.
flows: data:one>git ctl:one>auth@0.8 data:one>db@1.6 ctl:one>flow@2.4
?? Two staff book the same installation crew at once. What prevents it? | A second agent that watches for clashes | *A transaction in the booking database | A clearer rule in the instruction file | Concurrency is a solved database problem. Do not rebuild it with prompts.
?? When do several agents earn their extra cost? | When the task has many steps in a fixed order | When all of them must edit the same document | *When the parts are independent and need separate context | Independent reading can run in parallel. Fixed steps need a workflow, and shared edits collide.
@tradeoffs | Two good things, one choice | scale | orange | AI engineering fundamentals
Both colleagues are right, and you can build only one of the two. How to choose, and how to defend it a year later.
level: basic
metrics: Days of discussion / Both sides in / Back again in / Written down
learn: Name the two things that pull>2; Put both sides into one unit>3; Find the guess that decides>4; Look for a third way>5; Know when to think for long>6; Read a finished decision page>7
legend: req=question, data=status, res=answer, ctl=decision, bad=old answer
nodes:
cust 0,0 phone - customers | "Are my glasses ready?" 4,000 times a day, for 60 shops.
app 1,1 orange chat Assistant~answers | Tells people if they can come and collect.
copy 3,1 cyl - copy | The status of all glasses, from last night. Later: from the last hour.
shop 4,0 blue server Workshop system~always right | Knows the status of each pair at this moment. It needs three seconds.
page 2,2 docs - decision page | One page: what, why, what not, and when to look again.
again 4,2 pink flag Look again~date or sign | The day, or the event, on which the decision is opened again.
edges: cust<>app app<>shop app<>copy shop>copy page>app again>page
== Both right | Problem | Nina is right. Tom is right too
A chain of 60 opticians has an assistant. Most people ask it: "Are my glasses ready?" Nina wants to look into the workshop system each time. That is **always right** and takes three seconds. Tom wants a copy from last night. It answers **at once**, and one answer in twenty is old.
They have argued for nine days. Each new argument makes one side stronger, and leaves the other one as strong as before.
* Key idea: a choice between two good things is not settled by better arguments. It is settled by a number that both sides accept.
assume: The opticians and all numbers are made up.
add: cust app shop copy
flows: req:cust>app req:app>shop@.8 data:shop>app@2.4 res:app>cust@3.2 data:copy>app@1.2
set: 0=9! 1=words! 2=nobody asked! 3=no!
== Name it | Concept | Say what pulls, before you say what you want
Most hard choices are one of about two dozen **pairs**. Quick or checked. Early or sure. Own or rent. Alone or after a yes. You never hear them like this. You hear a wish: "It must be instant, and never wrong."
When you know the pair, you know the **first question**. It is not "which one is better?" It asks which part of the work needs which side.
* Try it: read what the client says, and name both sides and your first question aloud. Then switch them on.
flows: req:cust>app req:app>shop@.8 data:copy>app@1.2
set: 1=two names
lab: pullpair
see: complexity-3=When more parts pay off
== One unit | Numbers | You cannot compare seconds with mistakes. You can compare dollars
4,000 people ask each day. With Nina's way, 6% hang up during the three seconds and call the shop, which costs $3 each. That is **$720 a day**. With Tom's way, 5% get an old answer and come for nothing. A lost trip costs $9 in vouchers and time. That is **$1,800 a day**.
The unit does not have to be money. Minutes or people a day also work, if both sides fit in. Now the question is no longer who is right. It is whether these numbers are right.
* Good to know: write the sum so that a colleague can change it. A result without its sum is only one more opinion.
> Nina: 4,000 * 6% * $3 = $720
> Tom:  4,000 * 5% * $9 = $1,800
flows: req:cust>app>shop data:shop>app@2 res:app>cust@2.8 bad:copy>app@1.2
set: 1=dollars a day+
see: lookalike-3=The same sum for wrong answers
== Which guess | Technique | You need only the number that turns it round
The 6% is a guess, and so is the $9. Write each guess as a **range**: the lowest and the highest value that you would believe. Then move one at a time. If the winner stays, leave that guess alone. If the winner **changes**, measure it before you decide.
It is often a single one. Here it takes one shop and one day to know it, and that is less than another day of discussion.
* Try it: move each guess to both ends. Find the one that is worth a test.
flows: req:cust>app>shop data:shop>app@2 bad:copy>app@1.2
set: 0=1
lab: whichguess
assume: The ranges are what Nina and Tom would both believe.
see: doubt-4=How to treat a number you are unsure of
== Third way | Solution | Ask what each side really needs
Nina does not need the workshop system. She needs **no old answers**. Tom does not need last night's copy. He needs **no waiting**. A copy from the last hour is old in only 0.4% of the cases. That costs $144 a day, and nobody waits.
Look for it by **splitting**. By question: only some need the slow way. By person: only some carry the risk. By time: only the busy hour is hard. By step: search in the copy, and check once before it counts.
* Good to know: sometimes there is no third way. Then say so, choose a side, and tell the other one what they lose.
> hourly: 4,000 * 0.4% * $9 = $144
~ The copy is made each hour
flows: data:shop>copy req:cust>app@.6 data:copy>app@1.4 res:app>cust@2
chips: copy=every hour
set: 1=$144 a day+
== Two doors | Trade-off | Think for long only where you cannot go back
A copy each hour is one setting. If it is wrong, you are back in an hour. Decide it **today**. A contract for three years, a data format that customers build on, deleted data: you do not come back from these. Take the week, and ask people who disagree.
Deciding early costs some mistakes. Deciding late costs time each time. So match the care to the **price of going back**, not to how important it feels.
* Good to know: you can often buy a way back. A trial month, a switch, or the old system kept for two weeks turns the second kind into the first.
> go back in   then
> an hour      decide now
> a month      ask two people
> never        take the week
flows: ctl:shop>copy data:copy>app@1.2 res:app>cust@2
set: 2=an hour+
see: swapmodel-6=Prepare the way back
== The page | Technique | One page that still speaks when you are gone
This is what Nina and Tom wrote. The decision itself is one line. The rest is worth more: what they said **no** to and at which number they would have said yes, the guess they are least sure of, and the sign that opens the question again.
Who reads it? A new colleague, an auditor, and you in a year, when somebody asks: "Why on earth did we do it like this?"
* Good to know: write it before you build. A page that is written afterwards only explains why you were right.
> DECISION, 3 May: copy each hour
> WHY: $144 a day, not $720
> NO TO: asking live. Yes, if it
>   answers within one second
> NO TO: a copy each night. Yes,
>   if lost trips were free
> GUESS: 0.4% old (0.2 to 1%)
>   Test: 500 answers in May
> BACK: one setting, one hour
> AGAIN: on 1 November, or when
>   one shop has 1% complaints
+ A page with the reasons and the limits
add: page
flows: ctl:page>app data:shop>copy@.8 data:copy>app@1.6
set: 3=yes+
== Later | Failure | Right in May, wrong in November
In autumn the chain starts to make simple glasses in **two hours**. Now a copy from the last hour is old much more often. People stand in the shop and wait. The support team says: "That was decided in May."
The decision was not bad. The world moved, and nobody looked. The page had a line for this day: one shop with 1% complaints. Somebody must have the job of **watching that number**.
* Key idea: a decision has an end, like milk. Write the date on it.
+ Somebody watches the sign
add: again
flows: ctl:again>page ctl:page>app@1 bad:copy>app@2 res:app>cust@2.8
set: 1=$144? Not any more! 3=yes, and with a date+
see: quietdrop-1=When nobody notices that it got worse
== Recap | Recap | Name, count, test, split, write, look again
Name the two good things. Count both in one unit. Test only the guess that turns the result round. Look for a way to split. Think for long where there is no way back. Write one page, and put a date on it.
* One line: a good architect is not the one with the best answer, but the one who can say when the answer would change.
flows: ctl:again>page ctl:page>app@1 data:shop>copy@1.8 data:copy>app@2.6 res:app>cust@3.4
?? Two colleagues have argued for a week: quick answers, or checked answers. What helps most? | The more experienced one decides alone | *Both sides are counted in the same unit | Both ways are built, and users choose | Then they no longer argue about who is right. They check a sum that both can change.
?? A guess lies between 2% and 8%. The same design wins at both ends. What do you do? | *Leave the guess alone, and decide | Measure it first, to be on the safe side | Take 5%, and write it down as measured | A number that cannot change the decision is not worth a test. Look for the one that can.
?? A year later somebody doubts your decision. Which line of the page helps the most? | The names of all people who agreed | The list of all that was discussed | *The number at which you would switch | With this number, anybody can check within five minutes if the decision still holds.
@practice | Practice: delivery assistant | book | pink | AI engineering fundamentals
A team exercise: help the installer deliver projects, starting with no framework and no vector database.
level: basic
metrics: Workflow / Skills / Compared on / Next step
learn: Map the manual work>2; Write skills with acceptance criteria>3; Compare two models>4; Justify what comes next>6
legend: req=task, data=file, ctl=check, res=deliverable
nodes:
work 0,0 docs - manual steps | Requirements, design review, risks, status, customer updates.
space 1,1 cyl - workspace | Folder tree and AGENTS.md.
skills 2,0 docs - skills | One per task, with acceptance criteria.
models 3,1 yellow chip Two models~same tasks | Identical inputs, compared outputs.
crm 2,2 blue gate Integration~read only | Project records through an API or MCP.
evals 4,0 green chart Evaluate~scores | Accuracy, time, tokens and failures.
next 5,1 orange flag Proposal~with evidence | What to add, and why.
edges: work>space space>skills skills>models space<>crm models>evals evals>next
== The brief | Problem | Build it small, on purpose
The assistant reads requirements, reviews the system design, lists risks, writes status reports and drafts customer updates.
* Key idea: eight exercises, each with something you can show.
add: work
set: 0=unmapped! 1=none! 2=nothing! 3=opinion!
== Map | Solution | Exercises 1 and 2: the work and the workspace
Write how a project runs today and what each step reads. Then turn that into folders and an `AGENTS.md`.
* Good to know: show a task list, a folder tree and the map.
+ Workflow map and workspace
add: space
flows: data:work>space
set: 0=mapped+
== Skills | Technique | Exercise 3: say when it is done
> # Weekly status skill
> Read: projects/<id>/
> Write: outputs/status.md
> Done when:
> - every risk has an owner
> - every date has a source
* Good to know: a skill without a done condition cannot be evaluated.
+ Skills with acceptance criteria
add: skills
flows: data:space>skills
set: 1=with done rules+
== Two models | Technique | Exercises 4 and 5: compare, then connect
Run identical tasks on two models. Then add **one** integration, read only at first, through an API or MCP.
* Good to know: if only one model can use your workspace, the knowledge is in the prompt, not in the files.
+ A second model and one integration
add: models crm
flows: req:skills>models data:space>crm@0.8 data:crm>space@2
set: 2=same tasks+
== Evaluate | Numbers | Exercises 6 and 7: measure and look for gaps
Record accuracy, latency, tokens and every failure. Then review security, recovery and scale.
* Try it: tick what your assistant has, and see what still blocks production.
+ Scores and a gap review
add: evals
flows: ctl:models>evals
lab: gaps
see: evals-2=Building an evaluation
== Propose | Trade-off | Exercise 8: earn the next layer
"Search fails on 9 of 30 questions because manuals are too long to open" justifies retrieval. "Everyone uses RAG" does not.
* Good to know: proposing nothing new is a valid result.
+ A proposal backed by failures
add: next
flows: ctl:models>evals res:evals>next@1.2
set: 3=evidence+
== Recap | Recap | Map, build, compare, measure, propose
A working assistant from files and skills, tested on two models, with a clear list of what it cannot do yet.
* One line: the tools are replaceable, the judgment is not.
flows: data:work>space>skills req:skills>models@1.6 ctl:models>evals@2.4 res:evals>next@3.2
?? The assistant sometimes reports dates that appear in no file. Best first step? | Switch to a bigger model and compare the tone | *Require a source for each date, and check it | Add a second agent that rereads the report | Turn the failure into an acceptance criterion, then measure whether it stops.
?? Your first version passes 6 of 10 tasks. What do you do next? | *Read the 4 failures and fix the most common cause | Add memory and a second agent, then run it again | Write 40 more tasks before you change anything | The failures say which layer is missing. Adding layers first hides the cause.
@method | Prompt, RAG or fine-tune | split | blue | AI engineering fundamentals
Three ways to improve a model's answers. Each one repairs a different kind of failure.
level: basic
metrics: Knows today's terms / House style / Cost to change / Proof
learn: Tell missing facts from bad habits>2; Start with the prompt>3; Keep changing facts outside>4; Know what tuning is good at>5; Change one thing at a time>6
legend: req=claim, data=text, res=letter, job=training, ctl=score, bad=wrong letter
nodes:
claim 0,0 laptop - claim | A customer reports a burst pipe. The insurer owes them a decision letter.
prompt 1,1 orange doc Prompt~rules, examples | Everything the model sees for this one letter.
terms 2,2 cyl - policy terms | The current terms for each product. They change several times a year.
model 2,0 yellow chip Model~writes | A general model. It knows language, and nothing about this insurer.
tune 3,-1 green gear Adapter~house style | A small set of trained weights, added to the base model.
old 4,-2 cyl - 600 letters | Letters that experienced staff wrote and approved.
out 3,1 docs - letter | The decision letter, ready for a person to check.
test 4,2 pink gauge Test set~80 claims | Past claims with a known right decision and a checklist for the letter.
edges: claim>prompt terms>prompt prompt>model old>tune tune>model model>out out>test
== The brief | Problem | "Let us fine-tune it on our policies"
A home insurer wants a model to draft decision letters. The first drafts quote an excess of 250, but the terms changed to 400 in March. They also sound like an advert.
Somebody proposes training a model on all the policy documents. That would take weeks, and it repairs only one of the two problems.
* Key idea: "the answer is bad" is not a diagnosis. Find out what kind of bad it is.
assume: The insurer and its numbers are made up.
add: claim prompt model out
flows: req:claim>prompt>model res:model>out@1.6
set: 0=no! 1=no! 2=- 3=none!
== Two failures | Concept | Does it not know, or does it not behave?
The wrong excess is a **missing fact**. The model never saw the new terms, so it filled the gap with something likely.
The advert tone is a **habit**. It has all the facts it needs and presents them badly.
Missing facts call for better input. Bad habits call for clearer rules, examples or training.
* Try it: pick a failure and see which repair fits.
flows: req:claim>prompt>model bad:model>out@1.6
lab: repair
== Prompt first | Technique | Say it, show it, count it
Write the rules down: who reads the letter, what it must contain, what it must never promise. Then add **two or three good letters** as examples.
This takes an afternoon, and you can undo it in a second. It also produces the test set that every later step needs.
* Good to know: if a new colleague could not do the job from your prompt, the model cannot either.
> Write to the customer, not about them.
> Give the decision first.
> Name the clause. If there is none,
> write NEEDS REVIEW.
+ Rules and two examples in the prompt
+ 80 past claims as a test
add: test
flows: req:claim>prompt>model res:model>out@1.6 ctl:out>test@2.6
set: 1=better 2=minutes+ 3=80 claims+
== Look it up | Solution | Facts that change belong outside the model
Search the current terms and put the right clause into the prompt. This is **retrieval**, or RAG. When the terms change, you replace a document and the next letter is right.
Studies compared this with training on the same facts. Retrieval did better, and models that were trained on new facts learned them slowly and **made up more** afterwards.
* Good to know: retrieval also gives you a clause number to show. A trained model cannot say where it learned something.
+ Current terms, found for each claim
add: terms
chips: terms=changed in March
flows: req:claim>prompt data:terms>prompt@0.4 req:prompt>model@1.6 res:model>out@2.6 ctl:out>test@3.6
set: 0=yes+
see: ragtest-2=When retrieval is the part that fails
== Fine-tune | Trade-off | Teach a habit, not a fact
The letters are correct now, but the style only holds with twelve examples in each prompt. Those examples cost tokens on every call.
**Fine-tuning** trains on 600 approved letters, so the style no longer has to be explained. A common method, LoRA, trains a small adapter and leaves the base model as it is.
You also take on work: clean examples, a training run, and a repeat when the base model is replaced.
* Try it: change the traffic, and see when the shorter prompt pays for the training.
+ Adapter trained on approved letters
add: old tune
assume: The lab assumes $1 for a million input tokens and $400 for data work and one training run.
flows: job:old>tune>model req:claim>prompt>model@1.8 res:model>out@3.3
set: 1=house style+ 2=days!
lab: tunecost
== In order | Numbers | One change, the same 80 claims
Run the test after each change, and keep the change only if the score moves. Suppose the prompt alone gets 52 of 80 right, retrieval lifts that to 71, and the adapter gives 73.
Two more letters are not proof. They may be luck, so repeat the run before you pay for training.
* Good to know: the three can be combined. A tuned model with retrieval is common. Tuning in place of retrieval is the mistake.
~ Each layer has to earn its place
assume: The three scores are an example.
flows: req:claim>prompt>model res:model>out>test@1.6
set: 3=52, 71, 73
see: measure-2=How big is chance?
== Recap | Recap | Facts outside, habits inside, proof for both
Start with the prompt. Add retrieval when it lacks facts. Tune when it knows enough and still behaves wrongly, and the traffic pays for it.
* One line: look up what changes, train what stays.
flows: data:terms>prompt req:claim>prompt>model@0.5 job:old>tune>model@0.5 res:model>out>test@2.4
?? The assistant quotes last year's prices in perfect house style. What do you change? | Train it again on this year's price list | *Put the current prices into the prompt for each request | Add a rule that says prices must be current | It lacks a fact, and the fact will change again. Look it up when it is needed.
?? Twelve examples in each prompt give the right format, at a million calls a day. What now? | Let a second model repair the format | Ask for the format in a shorter sentence | *Test a tuned model that needs no examples | The behaviour is stable and the traffic is high. That is where training pays back, if the test score holds.
*/});

// Labs
{
const NEEDS = { quote: ['Draft a quote email', 'Model', 'Language and tone, checked by a person.'], price: ['Work out the price', 'Code', 'One right answer.'], shade: ['Judge shade from photos', 'Model + person', 'Judgment, with an expert for unclear cases.'], disc: ['Allow a discount', 'Code', 'Authorization must be enforced.'] };
const PULLS = { quote: ['Draft a quote', ['AGENTS.md', 'quote.md', 'prices.csv', 'customers/rao']], status: ['Weekly status', ['AGENTS.md', 'status.md', 'projects/rao']], brand: ['Fix a typo in a template', ['AGENTS.md', 'templates/']] };
const SIZES = { team: ['Team notes', 'Files and Git'], manuals: ['50,000 manual pages', 'Search index, retrieval'], crews: ['Crew bookings', 'Transactional database'], permit: ['Six week permit job', 'Durable workflow'], tenant: ['Customer data', 'Authorization and isolation'] };
const FAULTS = { price: ['Quotes last year\'s price', 'Look it up', 'A missing fact that will change again.'], tone: ['Sounds like an advert', 'Rules and examples', 'A habit. Say what you want and show two good letters.'], format: ['Forgets the claim number', 'Rules, and a check in code', 'Easy to state and easy to test.'], volume: ['Right, but needs 12 examples a call', 'Fine-tune', 'A stable habit at high traffic. Training pays back.'], sums: ['Adds the damages wrongly', 'Code', 'One right answer. Let a program calculate it.'] };
// What a client says, the two good things behind it, the first question, the number that decides, and the scenario that practises it.
const PATTERNS = {
  own: ['"Our own would be cheaper."', 'Own', 'Rent', 'Who looks after it in a year?', 'The share of hours in which it is busy', 'pilotgrew'],
  asked: ['"Everybody has agents now."', 'What they ask for', 'What they need', 'What would be different on the day it works?', 'The share of cases that go another way', 'onlyagents'],
  fast: ['"Instant, and never wrong."', 'Quick', 'Checked', 'Which part of the answer must be right?', 'The share of requests that need the check', 'voiceline'],
  alone: ['"It should simply do it."', 'Acts alone', 'Asks first', 'Can a mistake be undone, and how fast?', 'The price of a mistake, times how often', 'alone'],
  ship: ['"We need it by Friday."', 'Early', 'Sure', 'What exactly is promised, and to whom?', 'Minutes until the old version runs again', 'friday'],
  open: ['"It may never be down."', 'Always answers', 'Always right', 'How do we make a wrong answer good?', 'The price of making it good', 'lastseats'],
  theirs: ['"We need our own version."', 'One for all', 'One for them', 'What are you afraid of?', 'Hours for each release, with two versions', 'bigclient'],
  keep: ['"Save everything."', 'Learn from it', 'Protect people', 'What for, and until when?', 'Days until nobody uses it any more', 'saveall'],
  strict: ['"Block more of that."', 'Catch all of it', 'Bother nobody', 'How many honest people does it hit?', 'Honest people stopped for each extra catch', 'blockmore'],
  atonce: ['"Save it all, show it at once."', 'Cheap to write', 'Quick to read', 'Which three questions do people really ask?', 'Rows written for each row read', 'meters'],
  halve: ['"Half the cost, and nobody notices."', 'Cheaper', 'Just as good', 'Who would notice first?', 'The loss in the weakest group', 'halfcards'],
  again: ['"Let us start from zero."', 'Repair', 'Rebuild', 'Where do most of the changes happen?', 'The share of changes in the two worst files', 'fromzero'],
  later: ['"It must work for millions."', 'Simple now', 'Ready for later', 'What is full first, and in which month?', 'Months until the present design is full', 'growth'],
  push: ['"At once, for everyone."', 'Work when it is written', 'Work when it is read', 'How many people read one entry?', 'Reads for each write', 'starfeed'],
  deep: ['"As deep as possible, for all."', 'Deep', 'On time', 'What is it worth one hour too late?', 'What the longer run finds in addition', 'ninereport'],
  tell: ['"Write it all into the instructions."', 'Tell it everything', 'Let it look things up', 'Which lines does each request need?', 'Forgotten rules in 100 requests', 'onefile'],
  more: ['"The agents could do much more."', 'More changes', 'Changes somebody understands', 'Who can explain this one tomorrow?', 'Hours of honest reading a day', 'toomany'],
  live: ['"Live means live."', 'No delay', 'Time to stop it', 'Who is hurt by ten seconds?', 'Seconds until somebody can react', 'livemeans'],
  sell: ['"Get more out of each visit."', 'Sell today', 'Be believed tomorrow', 'What would a customer say who saw the rule?', 'The month in which the loss is larger', 'christmas'],
  peace: ['"It should think of everything."', 'Help without being asked', 'Leave people in peace', 'What does it cost to be interrupted?', 'The share of hints that people act on', 'peace'],
  last: ['"A person decides in the end."', 'Show the answer first', 'Let them think first', 'What do they do when it is wrong?', 'Right decisions where the machine errs', 'lastword'],
  equal: ['"Treat them all the same."', 'The same for all', 'Fair to this one', 'Whom does the rule hit without naming them?', 'Refused people in each group', 'sameforall'],
  ask: ['"Everybody should be able to ask."', 'Everybody can ask', 'One number is right', 'Who decides what the word means?', 'Wrong numbers from queries that ran', 'truenumber'],
  made: ['"A picture for every story."', 'Real', 'Made for it', 'What does the reader believe they see?', 'The price of finding a real one', 'picture'],
  reuse: ['"Which caches do we need?"', 'Use it again', 'Make it fresh', 'What may two people share?', 'Wrong answers in 1,000 hits', 'cacheplan']
};
const GUESSES = { hang: ['Hang up', .06, .02, .18, '6%', '2%', '18%'], old: ['Old answers', .05, .04, .07, '5%', '4%', '7%'], call: ['Price of a call', 3, 2, 5, '$3', '$2', '$5'], trip: ['Price of a lost trip', 9, 5, 20, '$9', '$5', '$20'] };

Object.assign(LABS, {
  need: { title: 'Model or code?', init: { t: 'quote' }, ui: [pick('t', 'Step', NEEDS)],
    out: s => { const [, who, why] = NEEDS[s.t]; return figs([['Give it to', who, who === 'Code' ? 'g' : 'o']]) + say(why); } },
  semantic: { title: 'Sort the task', init: { t: 'price' }, ui: [pick('t', 'Task', NEEDS)],
    out: s => { const [, who, why] = NEEDS[s.t]; return figs([['Belongs to', who, who === 'Code' ? 'g' : 'o']]) + say(why); } },
  pull: { title: 'What gets opened?', init: { t: 'quote' }, ui: [pick('t', 'Task', PULLS)],
    out: s => rows(PULLS[s.t][1].map(f => [f, 'loaded', 'good'])) + say(`${PULLS[s.t][1].length} items loaded. The rest of the workspace stays on disk.`) },
  swap: { title: 'Switch the model', init: { files: false, tests: false }, ui: [toggle('files', 'Corrections are written into files'), toggle('tests', 'Common test tasks exist')],
    out: s => rows([['Price list and templates', 'kept', 'good'], ['Corrections from past work', s.files ? 'kept' : 'lost', s.files ? 'good' : 'gone'], ['Proof the new model copes', s.tests ? 'run the tasks' : 'none', s.tests ? 'good' : 'warn']]) + verdict(s.files && s.tests, 'Switching is a test run.', 'Switching is a rebuild or a gamble.') },
  more: { title: 'Are more agents justified?', init: { split: false, clean: false, write: true }, ui: [toggle('split', 'Parts are independent'), toggle('clean', 'Each part needs its own context'), toggle('write', 'They would edit the same files')],
    out: s => { const yes = s.split && s.clean && !s.write; return figs([['Use', yes ? 'Several agents' : 'One agent', yes ? 'l' : 'g']]) + say(s.write ? 'Shared writes collide. Keep one writer.' : yes ? 'Independent, isolated work. Measure that it helps.' : 'Nothing gains from splitting yet.'); } },
  need2: { title: 'What does the requirement need?', init: { t: 'team' }, ui: [pick('t', 'Requirement', SIZES)],
    out: s => figs([['Use', SIZES[s.t][1], 'g']]) },
  gaps: { title: 'Ready for production?', init: { a: true, b: false, c: false }, ui: [toggle('a', 'Scores on identical tasks'), toggle('b', 'Access checked in code'), toggle('c', 'Recovery after a failure')],
    out: s => { const missing = [['a', 'evaluation'], ['b', 'security'], ['c', 'recovery']].filter(([k]) => !s[k]).map(x => x[1]); return verdict(!missing.length, 'The basics are covered. Check scale next.', `Still missing: ${missing.join(', ')}.`); } },
  repair: { title: 'Which repair fits?', init: { f: 'price' }, ui: [pick('f', 'What goes wrong', FAULTS)],
    out: s => { const [, use, why] = FAULTS[s.f]; return figs([['Use', use, 'g']]) + say(why); } },
  tunecost: { title: 'When does training pay back?', init: { req: '20000', tok: 3000 }, ui: [seg('req', 'Letters a day', [['200', '200'], ['20000', '20,000'], ['1000000', '1 million']]), range('tok', 'Example tokens saved per call', 500, 6000, 500)],
    out: s => { const day = +s.req * s.tok / 1e6, days = Math.ceil(400 / day); return figs([['Saved each day', '$' + num(day, day < 10 ? 2 : 0), 'g'], ['Training paid back after', num(days) + (days === 1 ? ' day' : ' days'), days < 60 ? 'g' : 'bad']]) + verdict(days < 60, 'Worth a test, if the score holds.', 'Keep the examples in the prompt.'); } },
  pullpair: { title: 'Which two things pull here?', init: { n: 0, on: false, all: false }, ui: [toggle('on', 'Show the two sides'), act(['next', 'Next client']), toggle('all', 'Show the whole list')],
    acts: { next: s => ({ ...s, n: (s.n + 1) % Object.keys(PATTERNS).length, on: false }) },
    out: s => { const list = Object.values(PATTERNS), link = id => `<a href="#exercise-${id}">${EXERCISES.find(e => e.id === id).name}</a>`, [says, a, b, ask, count, id] = list[s.n]; return s.all ? rows(list.map(([q, x, y, , , to]) => [`${q}<small>${x} / ${y}</small>`, link(to)])) : `<p class="lbl">Client ${s.n + 1} of ${list.length} says</p>` + say(says) + (s.on ? figs([['One side', a, 'g'], ['Other side', b, 'o']]) + rows([['Ask first', ask], ['The number that decides', count], ['Practise it', link(id)]]) : ''); } },
  whichguess: { title: 'Which guess is worth a test?', init: { g: 'old', e: 'mid' }, ui: [pick('g', 'Move this guess', GUESSES), seg('e', 'To', [['low', 'its lowest'], ['mid', 'the guess'], ['high', 'its highest']])],
    out: s => { const at = { mid: 1, low: 2, high: 3 }[s.e], v = k => GUESSES[k][k === s.g ? at : 1], nina = 4000 * v('hang') * v('call'), tom = 4000 * v('old') * v('trip'), top = Math.max(nina, tom), turned = tom < nina; return bar('Nina, asks live', share(nina, top), '$' + num(nina), turned ? 'bad' : 'g') + bar('Tom, last night', share(tom, top), '$' + num(tom), turned ? 'g' : 'bad') + figs([[GUESSES[s.g][0], GUESSES[s.g][at + 3]], ['Cheaper', turned ? 'Tom' : 'Nina', turned ? 'o' : 'g']]) + say(turned ? 'The winner changes. Measure this one before you decide.' : s.e === 'mid' ? 'Nina is ahead. Now move this guess to both ends.' : 'Nina stays ahead. Try the other end, then leave this guess alone.', turned ? 'warn' : ''); } }
});
}
