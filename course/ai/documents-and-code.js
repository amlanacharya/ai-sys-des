courseText('ai/documents-and-code', () => {/*
@extract | Document data extraction | doc | blue | Documents and code
Messy PDFs in, validated JSON out, and a person only where the machine is unsure.
level: intermediate
metrics: Output / Fields checked by people / Silent errors / Can trace a value
learn: Keep the layout>2; Extract into a schema>3; Ground every field>3; Route by confidence and rules>4
legend: req=document, data=fields, res=clean record, alt=to review, ctl=corrections
nodes:
src 0,0 docs - PDFs, scans | Invoices, forms and contracts, often scanned.
ocr 1,1 blue search OCR + layout~tables, boxes | Reads the text and keeps tables, pairs and positions.
cls 2,0 green split Classify~doc type | Invoice, contract or something else. Chooses the schema.
ext 3,1 yellow chip Extract~JSON schema | An LLM or vision model fills a fixed schema.
val 4,0 orange shield Validate~rules | Totals add up, dates are valid, IDs exist.
human 4,2 laptop - reviewer | Sees the doubtful field next to its place on the page.
sys 5,1 cyl - ERP | Receives clean records.
edges: src>ocr ocr>cls cls>ext ext>val val>sys ext>human
== The brief | Problem | Ten thousand invoices, no two alike
Every supplier has a different layout. Templates break with each new one, and typing by hand is slow and full of small mistakes.
* Key idea: the worst error is not a failure. It is a wrong amount that looks right and is paid.
assume: The volume is illustrative.
add: src ocr
flows: req:src>ocr
set: 0=plain text! 1=all! 2=unknown! 3=no!
== Layout | Solution | A table is not a string
Plain OCR turns a table into loose words. **Layout-aware OCR** keeps rows, key-value pairs and the box around each word.
A classifier then finds the document type, which decides the schema.
* Trade-off: OCR plus an LLM is cheap for clean digital files. A vision model that reads the page image is better with stamps, checkboxes and handwriting.
+ Layout-aware OCR
+ Document classifier
add: cls
flows: req:src>ocr>cls
set: 0=typed blocks
== Schema | Technique | Fill in a form, do not write an essay
Ask for a **fixed JSON schema** with structured output. Allow "not found", so that the model does not have to invent a value.
Store the **page and box** of every field. A reviewer clicks a value and sees where it came from.
* Good to know: long documents are split, extracted part by part, and merged without duplicates.
+ Schema-based extraction
+ Page and box for every field
add: ext
chips: ext=page 1, box 14
flows: req:ocr>cls>ext
set: 0=valid JSON+ 3=page and box+
see: tooling-4=Forcing a valid shape
== Confidence | Trade-off | High confidence is not the same as right
Confidence comes from OCR scores, model probabilities and whether two extractors agree. Clear fields pass, doubtful ones go to a person.
Some errors are confident. **Rules** catch those: lines must add up to the total.
* Try it: lower the threshold, then turn on the rules.
+ Validation rules
+ Review of doubtful fields
assume: The eight fields are made up.
add: val human sys
chips: human=2 fields
flows: data:ext>val alt:ext>human@0.4 res:val>sys@1.4
set: 1=a few+ 2=caught by rules+
lab: invoice
== Operate | Failure | A supplier changes the template on Friday
Confidence for one supplier drops. **That drop is your alert.** Add a few examples of the new layout to the prompt and reprocess.
Key every job by the file's hash, so that a retry does not create a second invoice.
* Good to know: track the straight-through rate, which is the share of documents that nobody touched, next to field accuracy.
+ Alert on falling confidence
+ Jobs that are safe to retry
chips: ext=confidence down
flows: req:src>ocr>cls>ext alt:ext>human@3
== Recap | Recap | Parse, extract, ground, validate, route
Keep the layout, fill a schema, remember where each value came from, check with rules, and send the rest to a person.
* One line: schema extraction, grounding, and routing by confidence.
flows: req:src>ocr>cls>ext data:ext>val@2.8 res:val>sys@3.6 alt:ext>human@3
?? A wrong total passes with 98% confidence. What would have caught it? | A confidence threshold of 95% | *A rule that lines add up to the total | A bigger model for reading the text | The model was sure and wrong, so its own confidence cannot warn you. An independent check can.
?? A supplier changes its layout, and fields start to fail. How should you notice? | A supplier phones about an unpaid invoice | *The review rate for that supplier jumps | The average confidence of all documents falls | One layout is a small part of the total. Watch each supplier, and the change stands out the same day.
@findocs | Financial documents | card | green | Documents and code
KYC, statements and loan files, where a wrong digit costs money and every change needs a trace.
level: advanced
metrics: Wrong amounts / Edited PDFs / Who changed what / Data location
learn: Check arithmetic across the page>2; Look for tampering>3; Keep an audit trail>4
legend: req=document, data=fields, bad=fraud signal, res=approved, ctl=audit entry
nodes:
app 0,0 docs - loan file | KYC ID, bank statements, invoices and tax forms.
ext 1,1 yellow chip Extract~per type | The document extraction pipeline, once for each document type.
chk 2,0 orange shield Cross-check~sums, IDs | Opening balance plus lines must equal the closing balance.
fraud 2,2 pink search Fraud signs~edits, copies | Font or metadata mismatches, and duplicates.
off 3,1 laptop - credit officer | Approves exceptions.
los 4,0 cyl - loan system | Receives verified fields only.
audit 4,2 cylb - audit trail | Who changed which field, when, and from what value.
edges: app>ext ext>chk ext>fraud chk>off fraud>off off>los off>audit
== The brief | Problem | 1,450 or 1,950? The loan depends on it
A lender reads bank statements to judge income. One misread digit changes the decision, and a borrower may have edited the file.
* Key idea: extraction accuracy is not enough here. You need proof, fraud checks and a record of every change.
add: app ext
flows: req:app>ext
set: 0=slip through! 1=trusted! 2=nobody knows! 3=anywhere!
== Cross-check | Solution | The statement already contains its own test
Opening balance plus all lines **must equal the closing balance**. If it does not, something was misread or changed.
Compare across documents too: the name on the ID, the statement and the tax form.
* Good to know: no model is needed for this step. It is exact, instant and easy to explain to an auditor.
+ Arithmetic and cross-document checks
add: chk off
flows: req:app>ext data:ext>chk@1 data:chk>off@2
set: 0=caught by sums+
see: extract-4=Rules that catch a sure mistake
== Fraud | Failure | The sums are right, the PDF is not
A careful forger fixes the totals. Look at the file itself: **fonts** that change in the middle of a line, **metadata** from an image editor, or the same invoice sent twice.
**Trade-off:** More checks catch more forgeries and hold up more honest borrowers. Stop a file when its sums fail. For a strange font, ask a person.
* Try it: combine the three problems and see which check catches each one.
+ Tamper and duplicate checks
assume: The statement in the lab is made up.
add: fraud
chips: fraud=font mismatch
flows: data:ext>fraud bad:fraud>off@1.1 data:ext>chk@0.2
set: 1=flagged+
lab: statement
== Audit | Solution | Prove it two years later
Regulators ask who changed a field and why. Keep an **audit trail** with the old value, the new value, the person, the time and the model version.
Keep data in its region, encrypt it, and delete it when the retention period ends.
* Good to know: store the reason for a manual change as well. It is the first question that you will be asked.
+ Audit trail for each field
+ Region, encryption and retention rules
add: los audit
chips: audit=v1 to v2
flows: data:chk>off res:off>los@1 ctl:off>audit@1.2
set: 2=every change+ 3=in region+
== Recap | Recap | Extract, prove, inspect, record
Sums catch misreads, file checks catch forgery, people approve exceptions, and the trail remembers all of it.
* One line: verified fields plus an audit trail.
flows: req:app>ext data:ext>chk@1 data:ext>fraud@1.2 data:chk>off@2 res:off>los@3 ctl:off>audit@3.2
?? The totals match and confidence is high, but two fonts appear in one line. What now? | Approve it, because the sums are right | *Send it to a person as a possible edit | Read the page again with another OCR model | Matching sums only show that the numbers agree with each other. The font change suggests that somebody edited them.
?? How can a bank statement show that a number was misread? | *Opening balance plus movements must give the closing one | The font of the number must match the logo | The number must be close to that of last month | The document contains its own test. A misread digit breaks the sum.
@legal | Legal document review | scale | lilac | Documents and code
Compare every clause with the firm's playbook, and quote the exact words for each finding.
level: advanced
metrics: Reviews by / Findings cite / Definitions / Signs off
learn: Split into clauses>2; Compare with a playbook>3; No citation, no finding>4; The lawyer decides>5
legend: req=contract, data=clauses, res=redline, bad=dropped
nodes:
con 0,0 docs - contract | Often a hundred pages, with definitions far from their use.
split 1,1 green filter Split~clauses | Cuts the contract into clauses and tags each type.
def 2,2 blue search Related~definitions | Finds the clauses and definitions that change the meaning.
cmp 3,1 yellow chip Compare~vs playbook | Checks each clause against preferred and fallback wording.
play 2,0 cylb - playbook | The firm's preferred wording and accepted fallbacks.
cite 4,2 pink shield Cite check~exact text | Drops any finding without the exact clause text.
law 5,1 laptop - lawyer | Accepts, edits or rejects each redline.
edges: con>split split>def def>cmp play>cmp cmp>cite cite>law
== The brief | Problem | Summarise this contract, and miss the one line that matters
A summary sounds helpful and hides risk. The lawyer needs to know **which clause differs from what we normally accept**, and how badly.
* Key idea: this is a comparison, not a summary.
add: con split
flows: req:con>split
set: 0=summary! 1=nothing! 2=ignored! 3=-
== Clauses | Solution | One clause at a time
Split the contract into **clauses** and tag each: indemnity, liability cap, termination, governing law.
Smaller pieces are easier to check, and the reviewer can work through them in order.
* Good to know: missing clauses matter too. Compare the list of tags with what this type of contract should contain.
+ Clause splitter and tags
flows: req:con>split
set: 0=clause+
== Playbook | Technique | Preferred, fallback, or call someone
The firm's **playbook** lists the preferred wording and the accepted fallback for each clause type. The model compares and sets a risk level.
**Trade-off:** A strict playbook gives the same result each time, and sends every unusual deal to a lawyer. A loose one saves time and hides exceptions. Be strict where the money is: liability and indemnity.
* Try it: switch clauses and see how each one is judged.
+ Playbook comparison with risk levels
assume: The clauses are examples, not legal advice.
add: play cmp def
flows: data:play>cmp data:split>def>cmp@0.3
lab: playbook
== Grounding | Failure | It quoted a clause that is not there
A model can produce a fluent finding about text that does not exist. **No citation, no finding**: each result must contain the exact clause text, and code checks that it appears in the contract.
Meaning also travels. "Confidential Information" on page 40 depends on a definition on page 2, so retrieve **related clauses** as well.
* Good to know: checking a quote is a plain string search. It is cheap and certain.
+ Exact quote check
+ Definitions retrieved with each clause
add: cite
chips: cite=not in text
flows: data:split>def>cmp data:cmp>cite@2 bad:cmp>cite@2.6
set: 1=exact text+ 2=included+
see: ragtest-4=Checking each claim
== Sign-off | Solution | It drafts. The lawyer decides
The system drafts **redlines**. A lawyer approves each one, and their edits improve the playbook.
Client documents are confidential: isolate each client and never train on their data.
* Good to know: a missed risky clause is worse than an extra finding, so tune for recall and let the lawyer dismiss.
+ Lawyer approves every redline
add: law
chips: law=approve?
flows: data:cmp>cite res:cite>law@1
set: 3=the lawyer+
== Recap | Recap | Split, compare, quote, approve
* One line: clause risks with exact quotes, and redlines that a lawyer approves.
Clauses are compared with a playbook, definitions travel with them, and every finding points at real text.
flows: req:con>split data:split>def>cmp@0.9 data:play>cmp@1.6 data:cmp>cite@2.8 res:cite>law@3.6
?? A finding has no matching text in the contract. What should happen? | Show it to the lawyer with a warning | *Drop it, because nobody can check it | Ask the lawyer to search for the text | A finding that nobody can locate costs time and trust. The rule is simple: no citation, no finding.
?? Why review clause by clause, and not the whole contract at once? | A clause is cheaper to store than a contract | Lawyers are used to reading short texts | *One odd line gets lost in a long summary | A summary keeps what is typical. The risk is in the line that is not.
@resume | Resume screening | users | yellow | Documents and code
100K applications a week, scored on skills, checked for bias, decided by people.
level: advanced
metrics: Load / Model sees / Bias / Decides
learn: See how small the load is>2; Match on requirements>3; Measure fairness by group>4; Keep the recruiter in charge>5
legend: req=resume, data=profile, res=shortlist, ctl=audit
nodes:
in 0,0 docs - applications | About 100,000 a week.
parse 1,1 green doc Parse~small model | Turns each file into the same profile fields.
hide 2,0 pink lock Hide~name, photo, age | Removes details that must not affect the score.
match 3,1 blue search Match~skills + rules | Must-have rules, then similarity to the job.
exp 4,0 yellow chip Explain~large model | Writes reasons, for the shortlist only.
rec 5,1 laptop - recruiter | Makes every decision.
aud 4,2 orange chart Bias audit~by group | Compares selection rates across groups.
edges: in>parse parse>hide hide>match match>exp exp>rec match>aud aud>rec
== The brief | Problem | 100,000 resumes and a deadline on Friday
Recruiters skim each one for a few seconds and miss good people. A model could read them all, but it can also learn old prejudice and repeat it 100,000 times.
* Key idea: speed is the easy part. Fairness and explanation are the design.
add: in parse
flows: req:in>parse
set: 0=feels huge 1=everything! 2=unmeasured! 3=the score!
== Load | Numbers | It is one resume every six seconds
100K a week is 14K a day, or **0.17 per second**. Nobody needs an answer in real time, so run it in batches.
At 2,000 tokens each that is 200M tokens a week. Use a small model to parse, and a large one only for the shortlist.
* In an interview: this sum saves you from drawing a real-time system that nobody needs.
~ Batch jobs, not real time
flows: req:in>parse req:in>parse@0.8
set: 0=0.17/s, batch+
== Match | Solution | Hide the person, score the skills
Parse into the same fields for everyone. **Hide name, photo, age and gender** before scoring.
Apply must-have rules first, such as location or a work permit. Then compare skills with the job by meaning.
**Trade-off:** Hiding more makes the score fairer, and also removes facts that matter, such as a language. Hide what the job does not need, and write down why you kept the rest.
* Good to know: hidden details can leak through others, such as a school or a career gap. That is why you still have to audit.
+ Redaction before scoring
+ Rules, then embeddings
add: hide match
flows: req:in>parse data:parse>hide>match@1
set: 1=skills only+
== Fairness | Failure | Nobody intended it, the numbers show it
Compare **selection rates by group**. A large gap needs an explanation, or the model needs to change.
New York City's Local Law 144 requires a **bias audit every year** for tools like this one.
* Try it: move the two rates and watch the impact ratio.
+ Bias audit by group
assume: The four-fifths guideline in the lab is a common US screening rule, not legal advice.
add: aud rec
chips: aud=ratio 0.72
flows: data:match>aud ctl:aud>rec@1.1
set: 2=audited+
lab: fair
see: evals-5=Is a difference real?
== Explain | Solution | A reason, not just a number
"72 out of 100" helps nobody. Give the reasons: which requirements are met, which are missing, and where in the resume it says so.
**The recruiter makes the decision**, including for people the model ranked low.
* Good to know: show recruiters some low-ranked profiles at random. It keeps both the model and the people honest.
+ Reasons for each score
add: exp
chips: exp=5 of 6 met
flows: data:match>exp res:exp>rec@1.1
set: 3=a recruiter+
== Recap | Recap | Batch, redact, match, audit, explain
* One line: a ranked shortlist with reasons, audited by group, decided by a person.
The load is small and the responsibility is not. Spend the design effort on fairness and explanation.
flows: req:in>parse data:parse>hide>match@0.9 data:match>exp@2.6 data:match>aud@2.8 res:exp>rec@3.5 ctl:aud>rec@3.8
?? You removed names and photos. Is a bias audit still needed? | No, the model can no longer know the group | *Yes, other details can reveal the group | Only for senior jobs with few applicants | Schools, dates and hobbies can stand in for what you removed. Only measuring the outcomes shows whether that happened.
?? A candidate asks why they were rejected. What should the system be able to show? | The score, and the average of all candidates | *The job requirement, and what the resume lacks | The version of the model that made the choice | A number explains nothing. A reason names a requirement that the person can check and answer.
@sql | Text to SQL | list | orange | Documents and code
A warehouse with thousands of tables, and an answer that must not be plausibly wrong.
level: advanced
metrics: Tables in prompt / "Revenue" means / Dangerous queries / Errors
learn: Retrieve the schema>2; Define metrics once>3; Validate before running>4; Use the error to repair>5; Score by result>6
legend: req=question, data=context, res=answer, tool=SQL, bad=error
nodes:
user 0,0 laptop - analyst | Asks "revenue by region last quarter".
ret 1,1 blue search Schema search~top 5-20 | Finds the few tables that matter.
cards 0,2 cyl - table cards | A card per table: name, columns, sample values, owner.
gen 3,1 yellow chip Generate~SQL | Writes the query from tables, joins and examples.
sem 2,2 green book Semantic layer~metrics | One definition of revenue for everybody.
val 4,0 pink shield Validate~read-only | Parses, checks cost, adds a LIMIT.
wh 5,1 cylb - warehouse | Runs with the rights of the person who asked.
ans 6,0 laptop - result | The table, the SQL and an explanation.
edges: user>ret cards>ret ret<>gen/B sem>gen gen<>val val<>wh wh>ans
== The brief | Problem | It ran. The number was wrong
The query is valid, the chart is pretty, and revenue is 12% too high because it includes refunds. Nobody notices until the board meeting.
* Key idea: a query that fails is harmless. A query that runs and answers a different question is the danger.
assume: The story is illustrative.
add: user ret
flows: req:user>ret
set: 0=all of them! 1=anyone's guess! 2=possible! 3=shown to the user
== Schema | Solution | Three thousand tables do not fit in a prompt
Write a **card** for each table: name, description, columns, sample values, owner. Embed the cards and retrieve the top 5 to 20.
Query logs help as well: they show which tables people join in practice.
* Good to know: if the right table is not retrieved, nothing after this step can save the answer. Measure recall here first.
+ Table cards and schema retrieval
add: cards gen
flows: data:cards>ret req:user>ret@0.2 data:ret>gen@1.5
set: 0=5 to 20+
== Metrics | Technique | Define revenue once
Ask three analysts for "revenue" and you get three formulas. A **semantic layer** defines each metric once, in dbt or LookML. The model picks a metric instead of inventing one.
Similar past questions with their SQL make good examples.
**Trade-off:** Asking back is safe and annoying. Guessing is quick and may be wrong. Ask when two readings give different numbers. Otherwise answer, and say which one you took.
* Good to know: if a question is ambiguous, ask. "Fiscal or calendar quarter?" costs five seconds.
+ Semantic layer
+ Example queries in the prompt
add: sem
chips: sem=net of refunds
flows: data:sem>gen data:ret>gen@0.4
set: 1=one definition+
== Guard | Failure | DROP TABLE is also valid SQL
Do not rely on the prompt. Use a **read-only role**, the **row-level rights of the person asking**, a timeout and a LIMIT. Block anything that changes data.
* Try it: send four queries through the validator.
+ Validator and read-only role
assume: The queries are examples.
add: val wh
chips: val=read-only
flows: tool:gen>val tool:val>wh@0.8 bad:gen>val@2
set: 2=blocked+
lab: sqlguard
see: walls-2=Blocking risky commands
== Repair | Technique | The database is a free teacher
An unknown column gives a precise error. **Feed the message back** and let the model repair the query, at most twice.
After that, say so and show what was tried.
* Good to know: this works for all code. Generate, check, return the error.
+ Repair loop, two tries at most
chips: gen=try 2 of 2
flows: tool:gen>val bad:val>gen@0.9 tool:gen>val>wh@1.8
set: 3=repaired+
== Recap | Recap | Few tables, one definition, safe to run
Evaluate by **execution accuracy**: run the generated and the correct query, and compare the results. Different SQL can be equally right.
* One line: retrieve the schema, use a semantic layer, and check with the database.
add: ans
flows: req:user>ret data:ret>gen@0.9 data:sem>gen@1 tool:gen>val>wh@2.3 res:wh>ans@3.8
?? The generated SQL differs from the reference, but returns the same rows. Is it correct? | No, it must match the reference text | *Yes, compare results and not text | Only when it is shorter and runs faster | There are many ways to write the same query. Compare the result sets, on data that would show a difference.
?? Two teams get different "revenue" from the same question. What fixes it? | A bigger model that knows finance better | A prompt that asks for the exact number | *One stored definition that every query uses | The model has to guess when a word has two meanings. Define it once, outside the model.
@review | AI code review | code | blue | Documents and code
Few comments, each worth reading.
level: intermediate
metrics: Sees / Style nits / Comments / Developers
learn: Give it more than the diff>2; Let tools do the easy part>3; Filter hard>4; Learn from dismissals>5
legend: req=pull request, data=findings, res=comments, ctl=feedback, bad=dropped
nodes:
pr 0,0 docs - pull request | The diff that someone wants to merge.
ctx 1,1 blue search Repo context~callers, tests | Finds the callers, tests and conventions around the diff.
stat 2,2 green tool Static tools~lint, types | Exact and fast. Finds what rules can find.
llm 2,0 yellow chip LLM reviewer~file + whole PR | Looks for logic bugs, missing tests and security problems.
fil 3,1 pink filter Filter~rank, dedupe | Drops low value and duplicate comments.
com 4,0 laptop - author | Sees a few comments on exact lines.
fb 4,2 cyl - feedback | Accepted or dismissed, with the reason.
edges: pr>ctx ctx>llm ctx>stat llm>fil stat>fil fil>com com>fb/A fb>fil
== The brief | Problem | 43 comments, and the bug was number 38
A first version comments on everything: names, spacing, "consider adding a test". Developers stop reading after a week, and then miss the real bug.
* Key idea: attention is the scarce resource. Precision beats volume.
assume: The story is illustrative.
add: pr ctx
flows: req:pr>ctx
set: 0=the diff only! 1=many! 2=dozens! 3=stop reading!
== Context | Solution | The bug is in the file you did not change
A diff shows what changed, not what it breaks. Fetch the **functions it calls, their callers, the tests and the conventions**.
* Good to know: the reviewer reads each file on its own, then the whole pull request. Some bugs only appear across files.
+ Repo context around the diff
+ LLM reviewer
add: llm
flows: req:pr>ctx data:ctx>llm@1 data:ctx>llm@1.3
set: 0=callers and tests+
== Split work | Technique | Never pay a model to find a missing semicolon
**Linters, type checkers and security scanners** are exact and free. Let them find what rules can find.
The LLM looks for what rules cannot: wrong logic, missing cases, misleading names, unsafe data flow.
* Good to know: give the tools' output to the LLM, so that it does not repeat them.
+ Static tools run first
add: stat
flows: data:ctx>stat data:ctx>llm@0.2
set: 1=left to linters+
== Filter | Trade-off | Say less, and be right
Score each finding, remove duplicates and show only the best. A high bar misses some bugs. A low bar trains people to ignore you.
* Try it: find the threshold you would want on your own team.
+ Filter and ranking
assume: The eight comments are made up.
add: fil com
chips: fil=5 of 43 kept
flows: data:llm>fil data:stat>fil@0.2 bad:llm>fil@0.7 res:fil>com@1.7
set: 2=a few+
lab: comments
see: observe-3=Alerts that people still read
== Feedback | Failure | They dismissed it. Did you notice?
Track the **accept rate** for each kind of comment. If nobody accepts naming advice, stop giving it.
Dismissals with a reason become examples for the filter.
* Good to know: autocomplete is a different system. It needs a small, very fast model that fills in the middle.
+ Accepted and dismissed feed the filter
add: fb
chips: fb=naming 4% accepted
flows: res:fil>com ctl:com>fb>fil@1
set: 3=accept most+
== Recap | Recap | Context, tools, reviewer, filter, feedback
* One line: repo context plus strict filtering.
Exact tools take the easy findings, the model takes the hard ones, and the filter protects everyone's attention.
flows: req:pr>ctx data:ctx>llm@0.9 data:ctx>stat@1 data:llm>fil@2 res:fil>com@2.8 ctl:com>fb@3.7
?? Developers ignore the bot. What do you change first? | Move the bot to a larger model | *Show fewer comments, and only sure ones | Block merging until each comment is answered | They learned that most comments are noise. Raise the bar, and watch the accept rate recover before adding anything.
?? The bug is a missing null check in a caller of the changed function. What must the reviewer see? | The changed lines and nothing else | *The changed function and the code that calls it | The style guide and the last ten reviews | A change can break code that it does not touch. The diff alone does not show that.
@migrate | Code migration | loop | green | Documents and code
Move a large codebase to a new version in small steps that always compile.
level: advanced
metrics: Order / Easy changes by / Proof / Review size
learn: Start at the leaves>2; Rules first, model second>3; Build, test, repair>4; Prove behaviour>5
legend: req=module, data=code, bad=build error, res=small PR, alt=to a person
nodes:
inv 0,0 docs - codebase | Files, dependencies and the APIs in use.
plan 1,1 orange list Plan order~leaves first | Sorts modules so that each step can compile.
mod 2,0 green tool Codemods~rules | OpenRewrite or jscodeshift for mechanical changes.
llm 3,1 yellow chip LLM edit~odd cases | Handles what rules cannot.
test 4,0 blue play Build + test~compile, run | The judge of every step.
pr 5,1 blue doc Small PR~per module | Reviewed by the module's owner.
own 4,2 laptop - engineer | Takes the modules that keep failing.
edges: inv>plan plan>mod mod>llm llm<>test test>pr llm>own
== The brief | Problem | Java 8 to 17, two thousand files
By hand it takes a team a year. In one giant change it never merges, because the code moves on while you work.
* Key idea: small steps that compile. Never a big bang.
assume: The size and duration are illustrative.
add: inv plan
flows: req:inv>plan
set: 0=random! 1=hand! 2=hope! 3=enormous!
== Order | Solution | Leaves before branches
Build the **dependency graph** and migrate the modules that depend on nothing first. Each step then compiles on top of finished work.
* Try it: migrate the five modules. Start with the wrong one and see what happens.
+ Dependency graph and order
assume: The five modules are an example.
flows: req:inv>plan
set: 0=leaves first+
lab: order
== Rules first | Technique | Do not ask a model to do find and replace
**Codemods** such as OpenRewrite make mechanical changes exactly the same way every time. The LLM handles the **rest**: unusual patterns, removed APIs without a direct replacement.
**Trade-off:** A rule takes days to write and is right each time. A model takes minutes and must be checked each time. The more often the same change comes, the more the rule is worth.
* Good to know: when the model solves the same case a third time, turn it into a rule.
+ Codemods for mechanical changes
+ LLM for the odd cases
add: mod llm
flows: req:plan>mod>llm
set: 1=rules, then a model+
== Loop | Technique | Compile, fail, read, fix
After each change, build and run the tests. **Feed the error log back**, try again a few times, then hand over to a person.
* Good to know: track the share of files migrated without a human edit. It shows if the tool is getting better.
+ Build and test loop
+ Handover after a few tries
add: test own
chips: test=2 errors
flows: data:llm>test bad:test>llm@0.9 data:llm>test@1.9 alt:llm>own@3
set: 2=compiles
== Proof | Failure | All green, because nothing was tested
Tests that pass prove little if there are only three of them. For weak areas, first write **characterisation tests** that record what the code does today, right or wrong.
Then migrate, and compare. One **small pull request per module** goes to its owner.
* Good to know: a migration should not fix bugs. Change behaviour in a separate step, or you cannot tell the two apart.
+ Characterisation tests first
+ Small pull request per module
add: pr
chips: test=same as before
flows: data:llm>test res:test>pr@1
set: 2=same behaviour+ 3=small+
see: coding-3=Tests that argue with the agent
== Recap | Recap | Order, rules, model, proof
* One line: codemod first, LLM for the rest, and tests that prove nothing changed.
Leaves first, small steps, errors fed back, and an owner who can read the change in ten minutes.
flows: req:inv>plan>mod>llm data:llm>test@2.8 bad:test>llm@3.6 data:llm>test@4.4 res:test>pr@5.3
?? A module has almost no tests. What comes before migrating it? | A more careful prompt for that module | *Tests that record what it does today | A promise to migrate it last, by hand | Without them, a change in behaviour is invisible. Record today's results first, then compare after the change.
?? 2,000 files need the same import renamed. Who should do it? | The model, one file at a time | A team of agents, one per folder | *A script that applies the rule | The change has one right answer everywhere. A rule does it in seconds and never gets creative.
*/});

// Labs
{
const INVOICE = [['Supplier', .99, 1], ['Invoice no.', .97, 1], ['Date', .91, 1], ['Net', .96, 1], ['Tax', .88, 1], ['Total', .98, 0], ['IBAN', .72, 0], ['Due date', .83, 1]];
const NOTES = [['Race condition in retry', .94, 1], ['SQL built from user input', .91, 1], ['Missing null check', .82, 1], ['Rename variable x', .71, 0], ['Test for empty list', .66, 1], ['Consider a comment', .55, 0], ['Extract a helper', .48, 0], ['Off by one in paging', .44, 1]];
const MODS = { util: ['util', []], models: ['models', ['util']], auth: ['auth', ['util', 'models']], billing: ['billing', ['models']], web: ['web', ['auth', 'billing']] };
const SQLS = { ok: ['SELECT region, SUM(net) FROM sales GROUP BY region LIMIT 100', ['good', 'Runs as the analyst, with their row rights.']], lim: ['SELECT * FROM events', ['warn', 'No LIMIT on a huge table. The validator adds LIMIT 1000 and checks the cost with EXPLAIN.']], del: ["DELETE FROM sales WHERE region = 'EU'", ['bad', 'Blocked. Only SELECT is allowed, and the role is read-only anyway.']], col: ['SELECT revenu FROM sales LIMIT 10', ['warn', 'Unknown column "revenu", did you mean "revenue"? The message goes back to the model for one repair.']] };
const PLAY = { liab: ['Liability cap', '"unlimited liability for the supplier"', 'capped at 12 months of fees', 'capped at 24 months of fees', 'High', 'bad'], term: ['Termination', '"either party, 60 days notice"', '30 days notice', 'up to 90 days notice', 'Low, inside the fallback', 'warn'], law: ['Governing law', '"courts of Mumbai"', 'courts of Mumbai', 'courts of Delhi', 'None', 'good'] };

Object.assign(LABS, {
  invoice: { title: 'One invoice, eight fields', init: { th: 85, rules: false }, ui: [range('th', 'Pass when confidence is at least', 50, 99, 1, v => v + '%'), toggle('rules', 'Check totals and bank details')],
    out: s => { const R = INVOICE.map(([n, c, ok]) => { const pass = c >= s.th / 100, caught = pass && !ok && s.rules; return { n, c, ok, st: caught ? 'rule' : pass ? (ok ? 'auto' : 'wrong') : 'rev' }; }), k = x => R.filter(r => r.st === x).length; return rows(R.map(r => [`${r.n}<small>confidence ${r.c.toFixed(2)}</small>`, { rule: 'caught by a rule', auto: 'passes', wrong: 'wrong, and passes', rev: 'to a person' }[r.st], { rule: 'warn', auto: 'good', wrong: 'bad', rev: '' }[r.st]])) + figs([['For a person', k('rev') + k('rule')], ['Silent errors', k('wrong'), k('wrong') ? 'bad' : 'g']]); } },
  statement: { title: 'A bank statement', init: { mis: true, font: false, dup: false }, ui: [toggle('mis', 'OCR reads 1,450 as 1,950'), toggle('font', 'Someone edited a line'), toggle('dup', 'The same file was sent before')],
    out: s => { const line = s.mis ? 1950 : 1450, sum = 10000 + line - 3200, hit = s.mis || s.font || s.dup; return rows([['Opening balance', '10,000'], ['Salary', num(line), s.mis ? 'warn' : ''], ['Rent', '−3,200'], ['Sum of the lines', num(sum)], ['Closing balance on the page', '8,250', sum === 8250 ? 'good' : 'bad']]) + rows([['Sums match', sum === 8250 ? 'yes' : `no, off by ${num(sum - 8250)}`, sum === 8250 ? 'good' : 'bad'], ['One font per line', s.font ? 'no' : 'yes', s.font ? 'bad' : 'good'], ['File hash is new', s.dup ? 'no, duplicate' : 'yes', s.dup ? 'bad' : 'good']]) + verdict(!hit, 'Passes to the credit officer.', 'Stopped for a person, with the reason attached.'); } },
  playbook: { title: 'Compare with the playbook', init: { c: 'liab' }, ui: [seg('c', 'Clause', Object.entries(PLAY).map(([k, v]) => [k, v[0]]))],
    out: s => { const p = PLAY[s.c]; return rows([['In the contract', p[1], p[5]], ['Preferred', p[2]], ['Accepted fallback', p[3]]]) + figs([['Risk', p[4], p[5] === 'good' ? 'g' : p[5] === 'bad' ? 'bad' : 'y']]) + say({ bad: 'Outside both. Draft a redline and flag it for the lawyer.', warn: 'Not the preferred wording, but acceptable. Note it.', good: 'Matches the playbook. No finding.' }[p[5]], p[5]); } },
  fair: { title: 'Selection rates', init: { a: 30, b: 20 }, ui: [range('a', 'Group A shortlisted', 1, 60, 1, v => v + '%'), range('b', 'Group B shortlisted', 1, 60, 1, v => v + '%')],
    out: s => { const r = Math.min(s.a, s.b) / Math.max(s.a, s.b); return bar('Group A', s.a / 60 * 100, s.a + '%', 'l') + bar('Group B', s.b / 60 * 100, s.b + '%', 'o') + figs([['Impact ratio', r.toFixed(2), r < .8 ? 'bad' : 'g']]) + verdict(r >= .8, 'Above 0.80. Keep watching it.', 'Below 0.80, a common warning line. Find out why before using the scores.'); } },
  sqlguard: { title: 'Send a query to the validator', init: { q: 'ok' }, ui: [seg('q', 'The model wrote', [['ok', 'Sales by region'], ['lim', 'All events'], ['del', 'Delete rows'], ['col', 'Wrong column']])],
    out: s => { const [q, [t, m]] = SQLS[s.q]; return `<p class="msg">${esc(q)}</p>` + say(m, t); } },
  comments: { title: 'Which comments get through?', init: { th: 50 }, ui: [range('th', 'Show when confidence is at least', 30, 95, 5, v => v + '%')],
    out: s => { const on = NOTES.filter(n => n[1] >= s.th / 100), good = on.filter(n => n[2]).length, miss = NOTES.filter(n => n[2]).length - good; return rows(NOTES.map(n => [n[0], n[1] >= s.th / 100 ? n[2] ? 'useful' : 'noise' : 'hidden', n[1] >= s.th / 100 ? n[2] ? 'good' : 'warn' : 'gone'])) + figs([['Useful share', on.length ? Math.round(good / on.length * 100) + '%' : '–', on.length && good / on.length >= .75 ? 'g' : 'y'], ['Useful ones hidden', miss, miss ? 'bad' : 'g']]); } },
  order: { title: 'Migrate five modules', init: { done: [], msg: '' }, ui: [act(...Object.keys(MODS).map(k => [k, k]), ['reset', 'Reset'])],
    acts: { ...Object.fromEntries(Object.entries(MODS).map(([k, [, dep]]) => [k, s => { const miss = dep.filter(d => !s.done.includes(d)); return s.done.includes(k) ? { ...s, msg: `ok:${k} is already done.` } : miss.length ? { ...s, msg: `no:Build fails. ${k} still needs the old ${miss.join(' and ')}.` } : { ...s, done: [...s.done, k], msg: `ok:${k} compiles.` }; }])), reset: s => ({ ...s, done: [], msg: '' }) },
    out: s => rows(Object.entries(MODS).map(([k, [, d]]) => [`${k}<small>${d.length ? 'uses ' + d.join(', ') : 'uses nothing'}</small>`, s.done.includes(k) ? 'migrated' : 'old', s.done.includes(k) ? 'good' : ''])) + (s.msg ? say(s.done.length === 5 ? 'All five done, and every step compiled.' : s.msg.slice(3), s.msg.startsWith('ok') ? 'good' : 'bad') : say('Tap a module to migrate it.')) }
});
}
