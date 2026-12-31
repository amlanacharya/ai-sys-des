courseText('prompts', () => {/*
@Design sheet | You fill this in before you open any AI tool. Half a page is enough
WHAT I AM BUILDING: [one sentence]
WHO uses it, and what do they do today without it: [ ]
DAMAGE if it is wrong: [who loses what, and how much]
CODE decides: [sums, limits, permissions, dates]
MODEL decides: [wording, judgment, messy input]
IT MAY DO ALONE: [actions]. IT MUST ASK BEFORE: [actions]
PROOF, ten examples with the right result:
1. [normal case]
2. [normal case]
3. [difficult case]
4. [difficult case]
5. [missing information]
6. [the same request twice]
7. [two requests at the same time]
8. [a user without permission]
9. [text that tries to give orders]
10. [a part that is down]
LIMITS: at most [ ] seconds and [ ] per request
NOT IN THIS VERSION: [ ]
@Interview me | You have an idea and no design yet
I want to build this: [ONE SENTENCE].
Interview me before we design anything. Ask one question at a time, and wait for my answer.
Ask about the user, what they do today, the damage if it is wrong, what must never happen, and how we will know that it works.
Do not suggest solutions. When an answer of mine is vague, ask for one real example.
Stop after ten questions. Then write a design of half a page from my words. Mark each place where you had to guess with GUESS.
@Attack my design | Always in a new session, which has not seen your reasons
Here is a design. Your only job is to break it. Do not improve it and do not praise it.
[PASTE YOUR DESIGN]
Give the five most expensive ways it fails. For each one:
1. The exact input or the exact order of events. No general words such as "edge cases".
2. What the system does, step by step.
3. What it costs, and who pays.
4. A test that would show it.
Then name the one assumption that I did not write down and that everything depends on.
If you find fewer than five real ones, give fewer. Do not fill the list.
@Cut it into pieces | The design is attacked and repaired
Here is my design and the list of failures it must survive.
[PASTE DESIGN AND FAILURES]
Cut the work into pieces. Each piece must do one thing that I can see working, take less than about 100 lines, and have one check that fails before and passes after.
Order them so that the riskiest one comes first.
For each piece give: what I will see, the check, the files it touches. No code yet.
Tell me which piece you are least sure about, and why.
@Build one piece | For each piece, one after the other
Build only this piece: [PASTE ONE PIECE].
First write the check, run it, and show me that it fails for the right reason.
Then write the smallest code that makes it pass. Prefer plain functions. Add no package without asking.
Do not change any existing check. Do not touch files outside this list: [FILES].
At the end show me: the command you ran, its real output, the change, and what you did not test.
If something in the design is unclear, stop and ask. Do not decide it for me.
@Review with fresh eyes | In a new session, with the design and the change only
You did not write this change. Here is the design, then the change.
[PASTE DESIGN]
[PASTE THE DIFF]
Look in this order:
1. Was a check removed, made weaker or skipped?
2. Is an error caught and hidden?
3. Is a value written in only to make a check pass?
4. Does it do more, or less, than the design says?
5. What happens if this runs twice, or two at the same time?
Report only problems that you can show with an input and a result. For each: file and line, input, wrong result.
If you find nothing, say so. Do not invent small ones.
@Find the cause | Something fails and you do not know why
This fails: [WHAT YOU SEE, WITH THE EXACT ERROR].
Do not repair anything yet.
First make it fail again with the smallest input you can, and show me the output.
Then give three possible causes. For each one, name one observation that would rule it out. Make these observations and show the results.
Name the cause only when the evidence leaves one. Then propose the smallest repair, and a check that would have caught it.
@Teach me what you built | When you cannot explain it yet
You wrote this code: [FILES].
Do not explain it to me. Ask me questions about it, one at a time, from easy to hard:
what happens with a certain input, why a line is there, what breaks if I remove it, what it costs at 100 times the load.
After each answer, tell me plainly if I am right, and show the line that proves it.
After eight questions, name the one part that I understand least, and what to read or build to repair that.
@Compare two results honestly | You changed something and the number moved
Version A and version B ran on the same cases. Here are the results per case.
[PASTE: case, A right or wrong, B right or wrong, type]
1. Count: repaired by B, broken by B, unchanged.
2. Is this difference larger than chance? Use only the cases that changed, and show the calculation.
3. Do the same for each type of case.
4. Name the broken cases that would hurt a user most.
Do not say that B is better unless the numbers show it. If there are too few cases, tell me how many I need.
@Turn it into a play | You have done something well for the second time
I have done this twice now, and it went well: [WHAT YOU DID]. Here are my notes or the session: [PASTE].
Ask me questions until you can fill these six lines with my words: when it begins, what must be ready, the steps, who decides and where, what stays behind as proof, and one number that shows if it works.
Do not invent steps that I did not do. Mark each gap with GAP.
At the end, name the one step where a new colleague would fail, and ask me what I do there without thinking.
@Decision page | You must choose between two good things. One page, also for the person who asks in a year
WHAT PULLS: [one good thing] against [the other good thing]
WHAT I DECIDE, in one sentence: [ ]
THE SUM, with both sides in one unit: [ ] against [ ]
WHAT WE GIVE UP, and who will feel it: [ ]
I SAY NO TO: [option]. I would take it if [number]
I SAY NO TO: [option]. I would take it if [number]
MY LEAST SURE GUESS: between [lowest] and [highest]. I test it by [ ]
THE WAY BACK: [what we do], within [how long]
WE LOOK AGAIN: on [date], or when [sign that somebody watches]
@Change one fact | Your decision is written. Now see if it can live with news
Here is my decision page: [PASTE IT].
Change exactly one fact about the customer, one that happens in real projects. Tell me only the new fact, and not what it means.
Wait for my answer: what stays, what goes, and what it costs now. Then compare my answer with my own page, and quote the sentences that no longer fit together.
Do this three times. One of the three facts is good news.
@Score my decision | In a new session, after a talk with a client or a colleague
You sit in a design review and have never met me. Here are my decision page and the talk that led to it: [PASTE BOTH].
Give 0, 1 or 2 points for each line, and quote the sentence of mine that earns them. No quote, no points.
1. I found out what they need, and not only what they ask for.
2. I named both good things, and who loses what.
3. Both sides stand in one unit, and each number has an origin.
4. I said at which number I would decide the other way.
5. There is a way back, a date and a sign.
6. I said what I do not know.
Then ask me the one question that I would answer worst. Do not write a better design for me, and do not praise anything.
*/});
