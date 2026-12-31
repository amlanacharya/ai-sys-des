courseText('ai/how-models-work', () => {/*
@attention | How a model reads | brain | lilac | How models work
How one word looks back at the others, and why that fills up GPU memory.
metrics: Knows what "it" means / Work per new word / Memory per token / Chats on one card
learn: What attention does>2; What a layer is made of>3; Why models keep a cache>4; How to work out its size>5; How newer models shrink it>6
legend: req=text, data=kept keys and values, res=next word, ctl=question
nodes:
words 0,0 docs - sentence | The text so far, cut into tokens.
embed 1,1 yellow list Vectors~one per token | Each token becomes a list of numbers that the model can calculate with.
attn 2,0 lilac search Attention~looks back | Each token compares itself with the earlier ones and collects what it needs.
cache 0,-2 cyl - KV cache | Holds the keys and values of every earlier token.
think 3,1 green gear Feed-forward~works it out | Processes each token on its own, with what attention collected.
next 4,0 orange chat Next token~one at a time | The model picks one token, adds it to the text and starts again.
edges: words>embed embed>attn attn<>cache attn>think think>next next>words/A:4-
== The sentence | Problem | What is too big?
"The trophy does not fit in the case because it is too big." You know at once that "it" is the trophy. Change the last word to "small", and "it" becomes the case.
A model reads tokens in order. To get this right, a word must be able to **look at other words** and take meaning from them.
* Key idea: the meaning of a word is not in the word. It comes from the words around it.
add: words embed attn
flows: req:words>embed>attn
set: 0=no! 1=- 2=- 3=-
== Look back | Concept | Each word asks, the earlier words answer
Each token makes three small lists of numbers. The **query** says what it looks for. The **key** says what it offers. The **value** is what it hands over.
A query is compared with every key. The match becomes a share of 100%, and the token collects the values in those shares. This is **attention**.
* Try it: let "it" look around, then let "big" look around. Which of them settles the question?
flows: req:words>embed>attn ctl:embed>attn@1.4
assume: The match scores in the lab are chosen by hand. A real model learns them.
set: 0=mostly+
lab: gaze
== Stack it | Concept | Many heads, then many layers
One comparison can only look for one kind of link. So a layer has many **heads**, for example 32. One may follow grammar, another names, another an open bracket.
After that, a **feed-forward** part works on each token alone. Attention plus feed-forward is one layer. A model with 8 billion weights stacks about 36 of them.
* Good to know: most of the weights sit in the feed-forward parts. Attention moves information, and these parts work on it.
+ Many heads per layer
+ A feed-forward part after attention
add: think next
flows: req:words>embed>attn>think res:think>next@2.2
== Keep it | Technique | Do not read the whole text again
The model writes one token, adds it to the text, and needs attention again. The keys and values of the old tokens have not changed. So it **keeps them** and only calculates the new token.
This store is the **KV cache**. It turns a text that gets slower with each word into one with an almost steady pace.
* Try it: make the prompt longer, and compare the work with and without the cache.
+ KV cache next to attention
add: cache
flows: req:words>embed>attn data:attn>cache@1.2 data:cache>attn@2 res:attn>think>next@2.8 req:next>words@4.2
set: 1=one token+
lab: reread
see: inference-2=Two phases with different needs
== Its size | Numbers | Work it out on paper
Memory per token is 2 × layers × KV heads × head size × bytes per number. The 2 stands for one key and one value.
A model with 36 layers, 8 KV heads, a head size of 128 and 2 bytes per number needs 147,456 bytes, or **144 KiB for each token**. A chat of 32,768 tokens then takes **4.5 GiB**.
* Good to know: this memory comes on top of the weights, and every chat needs its own. It is usually what limits the number of users.
> 2 * 36 * 8 * 128 * 2
>   = 147456 bytes per token
> 147456 * 32768
>   = 4.5 GiB per chat
chips: cache=4.5 GiB for one chat
flows: data:attn>cache data:cache>attn@.8
set: 2=144 KiB! 3=13!
assume: The number of chats is for 60 GiB of free memory.
see: inference-3=Fit it on real cards
== Shrink it | Trade-off | Four ways to keep less
**Grouped heads:** several heads share one key and value. **Latent:** store one small packed version and unpack it when needed. **Sliding window:** some layers only remember the last few thousand tokens. **Fewer bytes** per number also helps.
Each one saves memory and gives something up. A window layer cannot see the start of the document at all. That is why such models keep a few layers with a full view.
* Try it: raise the length of the chat and watch which design still fits.
~ Smaller cache, same idea
flows: data:attn>cache data:cache>attn@.8 res:attn>think>next@1.6
assume: All four designs use 36 layers, so that they can be compared. The window design keeps 4,096 tokens in 5 of 6 layers.
set: 2=40 KiB+ 3=47+
lab: keepkv
== Recap | Recap | Look back, keep it, count it
Attention lets each token collect meaning from earlier ones. The cache avoids repeated work and costs memory for every token of every chat.
* One line: a long chat is paid for in GPU memory, not only in time.
flows: req:words>embed>attn>think>next data:attn>cache@1.6 data:cache>attn@2.4
?? You double the length of every chat. What runs out first on the GPU? | Room for the weights, which grow with the text | *Room for the keys and values of each chat | Room for the list of words the model knows | Weights stay the same size. The cache grows with every token of every chat.
?? A model uses sliding-window layers only. What will it get wrong? | *A question about page 1 of a long contract | A spelling mistake in the last sentence | A short reply to a short greeting | With only window layers, the first page has left the memory by the time you ask.
@sampling | From scores to words | filter | orange | How models work
A model never picks a word. It gives every word a score, and your settings decide.
metrics: Same answer twice / Valid JSON / True / Tokens per order number
learn: How text becomes tokens>2; What the scores are>3; What temperature and top-p do>4; What they cannot do>5; How to force a format>6
legend: req=prompt, data=scores, res=token, ctl=rule, bad=wrong token
nodes:
ask 0,0 laptop - question | A customer of a bank types a question.
cut 1,1 yellow split Tokenizer~text to pieces | Cuts text into pieces from a fixed list.
model 2,0 lilac brain Model~scores | Gives a score to every piece in its list, for the next position.
pick 3,1 orange filter Sampler~picks one | Turns scores into chances and draws one token.
rule 2,2 green gate Grammar~allowed only | Removes every token that would break the format.
out 4,0 docs - answer | The text, built up token by token.
edges: ask>cut cut>model model>pick rule>pick pick>out
== Two answers | Problem | Ask twice, get two answers
A bank's assistant is asked "Can I close my account online?" On Monday it says yes. On Tuesday, for the same words, it says "visit a branch".
Nobody changed anything. The answer is **drawn by chance** from a list of likely words, and one different word early on leads to a different answer.
* Key idea: the model gives chances. Something else makes the choice, and you can set it.
add: ask cut model pick out
flows: req:ask>cut>model data:model>pick@1.4 res:pick>out@2.2
set: 0=no! 1=sometimes! 2=not sure 3=-
== Pieces | Concept | It reads pieces, not letters
A **token** is a piece of text from a fixed list. Common words are one token. Rare names, long numbers and many languages are cut into several.
That is why models miscount letters and slip on long numbers. They never see the letters. It is also why the same sentence can cost more in one language than in another.
* Try it: type a normal sentence, then an order number or an unusual name.
flows: req:ask>cut>model
assume: The lab uses a toy list of about 100 pieces. Real lists hold 100,000 or more.
set: 3=several!
lab: pieces
== Scores | Concept | A score for every piece it knows
For the next position, the model gives **every token in its list** a score. A simple formula, softmax, turns the scores into chances that add up to 100%.
"The capital of France is" gives one token almost all of the chance. "A good name for a cat is" spreads it over hundreds.
* Good to know: a flat spread means many words would fit. It does not always mean that the model is unsure about the facts.
flows: req:cut>model data:model>pick@.9
chips: pick=softmax
== Settings | Technique | Temperature and top-p
**Temperature** changes how sharp the chances are. Low makes the favourite win more often. High gives the others a chance. At 0 the top one always wins.
**Top-p** removes the tail. With 0.9 it keeps the smallest group of words that together hold 90%, and drops the rest.
**Trade-off:** Low temperature repeats itself and is easy to test. High temperature brings variety and surprises. Take low for facts and forms, and higher for names, ideas and drafts.
* Try it: the text so far is "The best pet for a small flat is a". Find settings where "horse" can win. Then remove it with top-p.
flows: data:model>pick res:pick>out@.8
assume: The scores for the six animals are chosen by hand.
set: 0=more often+
lab: tempo
== Limits | Failure | Zero is not "always the same" and not "true"
At temperature 0 you may still see small differences. The server handles your request together with others. The grouping changes the rounding of the numbers, and a near-tie can tip over.
And the most likely word is **not the same as the true one**. If the model is wrong, a low temperature makes it wrong every time.
* Good to know: some reasoning models do not let you set the temperature. Build tests that accept different wording, not exact text.
flows: data:model>pick bad:pick>out@.8
set: 0=mostly 2=not improved!
see: evals-3=Score answers that differ in wording
== Force it | Solution | Remove the tokens that break the format
You need JSON with a yes or no. A **grammar** checks, before each draw, which tokens still lead to valid output. All others get a chance of 0.
Now the format cannot fail. The content can: `"closed": true` is perfect JSON and may still be the wrong answer. Check the values in your own code.
* Good to know: give the model a way out, such as "unknown". Without one, a forced format forces a guess.
> {"online": true | false | "unknown",
>  "clause": string}
+ A grammar in front of the draw
add: rule
flows: ctl:rule>pick data:model>pick@.6 res:pick>out@1.5
set: 1=always+
see: tooling-4=Check the arguments of a tool call
== Recap | Recap | Score, sharpen, cut, draw
The model scores pieces of text. Temperature and top-p shape the draw, and a grammar limits it. None of them makes an answer true.
* One line: settings change how an answer varies, not whether it is right.
flows: req:ask>cut>model data:model>pick@1.4 ctl:rule>pick@1.8 res:pick>out@2.6
?? A form reader returns a wrong date in perfect JSON. What would help? | A lower temperature for each request | A stricter grammar for the date field | *A check of the date against the page | The format is already right. Only a comparison with the source shows that the value is wrong.
?? You set temperature to 0 and a test still fails now and then. Why? | *A near-tie can tip when requests are grouped differently | The model learns from the earlier runs of your test | The list of tokens is shuffled at the start of each day | Grouping changes the rounding. Two almost equal scores can then swap places.
@vectors | Finding by meaning | search | blue | How models work
How a search over 20 million passages answers in milliseconds, and what it misses.
metrics: Compared per question / Right passage found / Memory / Finds exact codes
learn: How meaning becomes a point>2; How a graph index walks>3; How a cell index skips>4; What each one costs in memory>5; Why filters can empty the result>6
legend: req=question, data=vectors, res=passages, ctl=filter, bad=missed
nodes:
ask 0,0 laptop - question | "My screen stays black after the update."
embed 1,1 yellow gear Embedder~text to vector | A small model that turns text into a list of numbers.
index 2,0 blue search Index~finds near ones | A structure that finds close vectors without comparing all of them.
all 3,-1 cyl - 20M vectors | One vector for each passage of the support library.
rule 1,-1 green filter Filter~product, date | Limits the search to what this customer may see and needs.
exact 4,0 pink gauge Exact search~the truth | Compares everything. Slow, so it only runs on a sample to check the index.
out 3,1 docs - passages | The closest passages, ready for the model.
edges: ask>embed embed>index index<>all rule>index index>out all>exact exact>out
== The library | Problem | 82 GB to read for one question
A phone maker has 20 million support passages. Each one is stored as 1,024 numbers of 4 bytes. To compare a question with all of them, the server reads 82 GB.
That takes seconds, for each question. And a search for the exact words "black screen" misses the page called "display does not turn on".
* Key idea: find by meaning, and find without looking at everything.
add: ask embed index all
flows: req:ask>embed>index data:all>index@1.6
set: 0=20 million! 1=all of them+ 2=82 GB 3=no!
== A point | Concept | Close in meaning is close in space
An **embedding model** turns a text into a point. It was trained so that texts with the same meaning land near each other. "Screen stays black" and "display does not turn on" are neighbours.
Question and passages must use the **same** model. When you change it, all 20 million vectors must be made again.
* Good to know: near means "about the same thing", not "a good answer". "Can I return it?" and "You cannot return it" are close.
flows: req:ask>embed>index data:all>index@1.4
see: rag-6=Add word search for codes and names
== Walk | Technique | A graph: ask the neighbours
A **graph index** links each point to a few near ones. The search starts at a rough entry point, looks at its neighbours, moves to the closest one, and repeats.
It keeps a short list of the best candidates. A longer list means more comparisons and fewer misses. The common name for this design is **HNSW**.
* Good to know: it is fast and accurate, needs a lot of memory, and does not like many deletions.
~ Compare a few thousand, not 20 million
add: out
flows: req:embed>index data:index>all@.7 data:all>index@1.4 res:index>out@2.1
set: 0=~2,000+ 1=~98%
== Cells | Technique | Drawers: open only the near ones
A **cell index** sorts all points into thousands of groups, each with a centre. A question is compared with the centres first. Then only the nearest few cells are opened.
The risk sits at the edges. The best passage may lie just across the border, in a cell you did not open.
**Trade-off:** Opening more cells finds more and takes longer. Decide it by what a miss costs: few cells for a shop, many for a search in contracts.
* Try it: use little effort and find a question where the search misses. Then raise the effort until it is right.
flows: req:embed>index data:index>all@.7 data:all>index@1.4 res:index>out@2.1
assume: The lab runs both methods on 120 points in two dimensions. Real ones have hundreds.
lab: nearest
== Make it small | Numbers | From 4,096 bytes to 72
A full vector of 1,024 numbers takes 4,096 bytes. A graph with 32 links per point adds 256. One byte per number cuts the vector to a quarter.
**Product quantization** goes further. It cuts the vector into 64 pieces and stores a one-byte code for each. With an 8-byte id, that is 72 bytes. The order gets rough, so the top results are checked again with full vectors.
* Try it: grow the library to a billion passages.
flows: data:all>index res:index>out@.8
set: 2=1.4 GB+ 1=~90%
lab: vecmem
== Filters | Failure | Ten results found, zero left
The customer owns one model of phone. If you search first and filter after, all ten results may be about other phones, and the answer is empty.
Filter **inside** the search, or keep a separate index for large groups. Then prove it: run an **exact** search on 200 real questions and count how often the index finds the same passages. That share is **recall**.
* Good to know: test recall with your filters on. A number measured without them says little.
+ Filter inside the search
+ Exact search on a sample
add: rule exact
flows: ctl:rule>index req:embed>index@.5 res:index>out@1.4 data:all>exact@2 ctl:exact>out@2.8
set: 1=measured+ 3=with word search+
see: ragtest-3=Score the search on its own
== Recap | Recap | Near, not all, and measured
Text becomes points. A graph or cells avoid comparing all of them. Smaller codes save memory. Each step can lose a passage, so measure what is lost.
* One line: a fast index is a guess, and recall tells you how good the guess is.
flows: req:ask>embed>index ctl:rule>index@.8 data:all>index@1.6 res:index>out@2.4
?? The right passage exists, but the index does not return it. What do you try first? | *Search deeper and compare with an exact search | Ask the model to write a longer answer | Store each passage with more numbers | An exact search tells you if the index lost it. If exact search finds it too late as well, the problem is the text or the embedding.
?? You switch to a better embedding model. What must also change? | Only the vectors of new passages from now on | *All stored vectors, made again with the new model | The number of links that each point has in the graph | Points from two models live in different spaces. Distances between them mean nothing.
@doubt | Does it know, or guess? | scale | pink | How models work
Why models make things up, and how to get an honest "I do not know".
metrics: Invented rules / Says "not found" / 80% sure means / Proof
learn: Why guessing pays>2; Which signs of doubt you can read>3; What calibrated means>4; How to tie answers to a source>5; How to test for honesty>6
legend: req=question, data=text, res=answer, ctl=check, bad=made up
nodes:
ask 1,-1 laptop - traveller | "My train was 90 minutes late. How many days do I have to claim?"
model 2,0 lilac brain Model~likely words | Produces text that fits. It has no separate memory of what is true.
many 0,0 yellow loop Ask 5 times~compare | The same question again, to see if the answers agree.
rules 1,1 cyl - fare rules | The real rules of the train company.
gate 3,1 green gate Quote check~is it there? | A few lines of code that look for the quoted sentence in the rules.
out 4,0 docs - answer | An answer with a quote, or an honest "not found".
test 3,-1 pink flag Trick questions~no answer | Questions that the rules do not cover. The right answer is "not found".
edges: ask>model model>out:-4 ask>many many>model/A rules>model model>gate gate>out test>model
== The invented rule | Problem | "You have 28 days." Says who?
A traveller asks a train company's assistant how long they have to claim. It says 28 days, politely and clearly. The rule says 60. The traveller gives up.
Nothing in the answer looked unsure. **How sure a text sounds tells you nothing** about how right it is.
* Key idea: a model does not look up a fact and fail. It writes what fits, and sometimes that is true.
assume: The train company and its rules are made up.
add: ask model out
flows: req:ask>model bad:model>out@1
set: 0=1 in 9! 1=never! 2=- 3=none!
== Guessing pays | Concept | Trained like a student without a penalty
Training teaches a model to continue text. A fact seen a thousand times sticks. A fact seen once looks almost the same as a wrong one.
Then come the tests. Most give one point for a right answer and zero for both a wrong one and "I do not know". **With such a test, guessing is always the better choice.** So models learn to guess.
* Try it: choose what a wrong answer costs. See when "I do not know" becomes the better answer.
flows: req:ask>model bad:model>out@1
lab: guesspay
== Signs | Technique | Three ways to notice doubt
**Ask again.** Five different answers mean it is guessing. **Look at the chances** of the key words, if the service shows them. **Ask how sure it is**, and compare that with reality later.
Each sign helps and none is proof. A mistake the model has learned well comes back five times out of five.
* Good to know: asking again costs five times as much. Use it where a wrong answer is expensive.
+ The same question, asked five times
add: many
flows: req:ask>many>model res:model>out@1.8
set: 0=1 in 14
== Calibrated | Numbers | "80% sure" should be right 80 times in 100
Collect 1,000 answers with the stated certainty and check them. If the answers marked 95% are right only 77% of the time, the model is **too sure of itself**.
You cannot make it smarter with this, but you can correct the number. Then "80%" means something, and you can set a line below which a person takes over.
* Try it: move the correction until the points lie on the line.
flows: req:ask>many>model res:model>out@1.8
assume: The 1,000 answers in the lab are an example.
set: 2=right 65%!
lab: calib
see: medical-3=Choose when to hand over to a person
== Tie it down | Solution | No quote, no answer
Give the model the rules and ask for the answer **with the exact sentence** it used. Then let code look for this sentence in the rules. If it is not there, the answer does not go out.
Say in the prompt that "The rules do not cover this" is a good answer, and what happens next, for example a link to a person.
**Trade-off:** The stricter the proof, the fewer inventions, and the more often it says "not covered" although the answer was there. Choose by what hurts more: a wrong answer, or a second phone call.
* Good to know: a real quote can still be the wrong one. The check removes inventions, not misunderstandings.
> answer: 60 days
> quote: "Claims must reach us within
>         60 days of travel."
> found in rules: yes
+ Rules in the prompt
+ Code checks the quote
drop: many
add: rules gate
flows: req:ask>model data:rules>model@.3 res:model>gate>out@1.4
set: 0=1 in 60+ 3=a quote+
see: ragtest-4=Check each claim against its source
== Trick questions | Technique | Test what it does without an answer
A test set usually has only questions with an answer. So nobody notices that the model never says "not found".
Add **30 questions that the rules do not cover**, and a few with a false start: "Since the claim limit was removed, how do I apply?" Count both mistakes: inventions, and "not found" when the answer was there.
* Good to know: if you only punish inventions, the model learns to say "not found" to everything. Keep both numbers.
+ Questions without an answer in the test
add: test
flows: req:test>model data:rules>model@.3 res:model>gate>out@1.4
set: 1=27 of 30+
assume: The scores are an example.
== Recap | Recap | Doubt has to be allowed, shown and tested
Models guess because guessing is rewarded. Give them the source, demand the quote, check it in code, and test with questions that have no answer.
* One line: an assistant that can say "I do not know" is one you can believe.
flows: req:ask>model data:rules>model@.3 res:model>gate>out@1.4
?? You tell the model "Only answer if you are sure". Inventions drop a little. What helps far more? | Write the same sentence in capital letters | *Demand a quote and look it up in code | Ask the model to rate its own answer | A model can feel sure and be wrong. Code that searches for the sentence cannot be talked round.
?? In five tries the model gives the same wrong date. What does that tell you? | It is unsure, so a person must look at it | *Agreement shows it is steady, not that it is right | The date in the source is probably the wrong one | Repeating finds random mistakes. A mistake that was learned well is repeated every time.
@reasoning | Models that think first | loop | green | How models work
What the extra thinking is, how it is trained, and when it is wasted money.
metrics: Rota without a clash / Answer after / Tokens billed / Reward means right
learn: What thinking tokens do>2; How it is trained without worked answers>3; How a weak checker is cheated>4; When to pay for thinking>5; Why the thinking is not proof>6
legend: req=task, data=thinking, res=answer, ctl=reward, bad=cheat
nodes:
task 0,2 laptop - rota | A clinic needs a rota for 9 people with 14 rules.
model 1,1 lilac brain Model~writes tokens | The same kind of model as before, trained to work before it answers.
notes 2,2 yellow list Thinking~worked steps | Text that the model writes for itself before the answer.
answer 3,1 docs - answer | The rota.
check 2,0 green flag Checker~14 rules | A program that tests every rule of the rota.
train 0,0 orange gear Training~more of this | Makes the tries that scored well more likely.
edges: task>model model<>notes model>answer:1-1 notes>answer:2- answer>check check>train/A train>model
== The rota | Problem | One look is not enough
A clinic asks for a rota: 9 people, 14 rules, no one on two nights in a row. The model answers at once. It looks tidy, and Aisha works Tuesday night and Wednesday night.
A person would try, notice the clash and swap. The model had to write the first name **before it had worked anything out**.
* Key idea: each token gets a fixed amount of calculation. A hard question needs more than one token's worth.
assume: The clinic and its rota are made up.
add: task model answer
flows: req:task>model bad:model>answer@1
set: 0=2 of 10! 1=3 s+ 2=400+ 3=-
== Write it down | Concept | Thinking is more tokens
A reasoning model writes working notes first. Each note becomes part of the text, so the next step can build on it. It can try a rota, find the clash and go back.
These **thinking tokens** are normal tokens. They take time, fill the context and are billed as output, even when you only see a summary.
* Good to know: more thinking helps when a step can be checked against an earlier one. It adds nothing if a fact is missing.
+ Working notes before the answer
add: notes
flows: req:task>model data:model>notes@1 data:notes>model@1.7 data:model>notes@2.4 res:notes>answer@3.2
set: 0=8 of 10+ 1=40 s! 2=9,000!
see: newserve-6=What thinking does to a server
== Trained by results | Technique | Many tries, one checker
Nobody writes the perfect notes for the model to copy. It gets a task with an answer that **a program can check**. It tries many times. Tries that end well become more likely, and the others less.
This is **reinforcement learning**. Habits such as "check the result" grow because they lead to more right answers.
* Good to know: this works best where checking is easy, as in maths and code. For "write a kind letter" there is no such checker.
+ A checker and training on its result
add: check train
flows: req:task>model data:model>notes@1 res:notes>answer>check@2 ctl:check>train>model@3.8
== The cheat | Failure | You get what the checker rewards
A lazy checker only looks at the format: a table with 7 days and a name in each box. Soon the model finds that **any** filled table scores well. The reward rises, and the rotas get worse.
This is **reward hacking**. A coding agent does the same when it changes the test so that it passes.
* Try it: train with the good checker. Then switch to the weak one, and compare reward with truth.
flows: req:task>model bad:model>notes@1 res:notes>answer>check@2 ctl:check>train>model@3.8
assume: The four habits and their success rates are an example.
set: 3=not always!
lab: hackrl
see: aibuild-5=An agent that games its gate
== When to pay | Trade-off | Set the effort for each kind of task
Most services let you choose how much the model may think. Looking up a phone number needs none. A rota, a hard bug or a plan with many rules can need a lot.
Test each kind of task at **two or three levels**. Take the lowest one that passes, because thinking makes people wait.
* Try it: find the task where high effort is wasted, and the one where it is worth it.
flows: req:task>model data:model>notes@1 res:notes>answer@2
assume: The scores and times in the lab are an example. Measure your own.
set: 1=you choose
lab: effortlevel
== Not proof | Failure | The notes are not a confession
The thinking often reads like a clear explanation. But a model can reach an answer in one way and **describe another**. Do not use the notes as evidence in an audit.
For the prompt this means: state the goal, the rules and how the result is checked. Long orders on how to think often help less than a clear check.
* Good to know: test the answer with a program or a person, as you would without the notes.
~ Judge the result, not the story
flows: res:notes>answer>check
set: 3=if checked well+
== Recap | Recap | More steps, trained by results
Thinking buys more calculation before the answer. It was trained with a checker, so the checker decides what was learned. Pay for it where steps can be checked.
* One line: let it think when the task has steps, and trust the check, not the story.
flows: req:task>model data:model>notes@1 res:notes>answer>check@2
?? You train a model to fix bugs, and the reward is "all tests pass". What must you watch? | *Whether it edits the tests or skips them | Whether it writes shorter notes than before | Whether it takes longer for the simple bugs | The reward can be reached by removing the test. Keep the tests out of its reach and look at the changes.
?? An assistant answers questions about opening hours. You turn thinking up to high. What happens? | Answers get much better, since each is checked | *Answers get slower, and about as good as before | Answers get shorter, since the notes replace them | Opening hours are looked up, not worked out. More steps cannot add a missing fact.
@budgets | Thinking on a budget | gauge | yellow | How models work
More tries and more thinking cost real money. How to spend them, and when to stop.
metrics: Good route found / Tokens / Time / Stops because
learn: Three ways to spend more>2; Why many tries need a checker>3; How a search tree works>4; When to stop>5; How a deadline sets the budget>6
legend: req=task, data=attempts, ctl=mark, res=best answer, bad=dead end
nodes:
task 0,0 laptop - 40 stops | A van must visit 40 customers before 17:00.
model 2,0 lilac brain Model~makes plans | Writes one possible route in each try.
one 2,2 yellow doc Try 1~112 km | A complete route.
two 3,-1 yellow doc Try 2~97 km | Another one, from a new start.
three 4,2 yellow doc Try 3~late at 3 | A route that breaks a promise.
check 4,0 green flag Checker~adds it up | Code that calculates distance and arrival times.
stop 0,2 pink clock Stop rule~time, tokens | Ends the search when it is not worth more.
best 5,-1 docs - best route | The best one that passed the check.
edges: task>model model>one model>two model>three/B:3- one>check two>check three>check:3- check>best stop>model
== The circle | Problem | Nine minutes, and nothing new after twenty seconds
A delivery firm lets a model plan its vans. One plan takes nine minutes and 60,000 tokens. Somebody reads the log. After twenty seconds it had the final route. Then it tried **the same change eleven times**, each time with new hope.
Nobody had told it when to stop. So it stopped when the space was full.
* Key idea: a search without a limit always uses everything you give it.
assume: The firm and its numbers are made up.
add: task model one
flows: req:task>model bad:model>one@1 bad:model>one@1.6 bad:model>one@2.2
set: 0=yes 1=60,000! 2=9 min! 3=space is full!
== Three ways | Concept | Longer, wider, or as a tree
**Longer:** one attempt with more thinking. Good if each step builds on the last. **Wider:** many separate attempts, and you take the best. Good if luck plays a part, and attempts can run side by side.
**A tree:** begin several, mark the half-finished ones, and go on only with the good ones.
* Good to know: longer makes people wait. Wider costs the same tokens but not the same time, because the tries run together.
+ Several tries side by side
add: two check best
flows: req:task>model data:model>one@1 data:model>two@1 data:one>check@2 data:two>check@2 res:check>best@3
set: 1=20,000 2=40 s+
see: plan-4=Which design suits which task
== The checker | Numbers | 250 tries are worth nothing if you cannot tell which is right
In one study, a model repaired 16% of real software problems in one try. With 250 tries, a right repair was among them for 56%. But "among them" only helps if something **finds** it.
With a test that never errs, more tries always help. With a judge that is right 80% of the time, more tries soon stop helping: it picks wrong ones with confidence.
* Try it: add tries, and change who picks the winner.
add: three
flows: req:task>model data:model>one@1 data:model>two@1 bad:model>three@1 data:one>check@2.2 data:two>check@2.2 bad:three>check@2.2 res:check>best@3.4
assume: In the lab, half of the wrong answers are the same popular mistake.
lab: pickwinner
== The tree | Technique | Throw bad plans away early
Write only the first ten stops of five routes. Mark them. Drop the three worst and continue with two. This saves most of the tokens for plans that would have failed anyway.
Everything depends on the marks for **half-finished** work. If they are poor, you throw away the route that would have won.
* Good to know: a small draft model that guesses the next words is something else. It makes each try **faster**. It does not say which try is **better**.
~ Bad starts are dropped before they are finished
flows: req:task>model data:model>one@1 data:model>two@1 ctl:one>check@1.8 ctl:two>check@1.8 data:model>two@2.8 res:two>check>best@3.4
set: 1=9,000+
see: inference-7=How a draft model speeds up writing
== Stop | Solution | Four ways to end well
Stop when the checker says it is **good enough**. Stop at a limit of **tokens and seconds**. Stop when two rounds brought **no gain**. Stop when it comes back to a plan it **already had**.
Then return the best plan so far, and say honestly why it stopped. "Best of 6 in 30 seconds, 2 stops may be late" is a useful answer.
* Try it: choose a stop rule for an easy day. Then see what the same rule does on a hard day.
+ A stop rule outside the model
add: stop
flows: ctl:stop>model req:task>model@.6 data:model>two@1.4 data:two>check@2.2 res:check>best@3
assume: The two runs in the lab are an example. Each round costs 3,000 tokens and 25 seconds.
set: 2=30 s+ 3=no more gain+
lab: stoprule
see: control-3=Notice that there is no progress
== The deadline | Trade-off | The product sets the budget, not the model
A driver at the gate waits ten seconds at most. The plan for tomorrow may take an hour at night, at half the price. So the **same task** has two budgets.
Draw one curve for each kind of task: quality on one side, seconds on the other. Buy more only where the curve still rises.
* Good to know: give each kind of request its own limit in the code. One limit for all is too much for the easy ones and too little for the hard ones.
flows: ctl:stop>model req:task>model@.6 data:model>two@1.4 data:two>check@2.2 res:check>best@3
see: spend-4=Move work to the night
== Recap | Recap | Wide with a checker, a tree with good marks, always a stop
Choose longer, wider or a tree. Spend on tries only if you can recognise the winner. Stop when nothing gets better, and let the deadline set the limit.
* One line: the checker decides how much thinking is worth paying for.
flows: ctl:stop>model req:task>model@.6 data:model>one@1.4 data:model>two@1.4 data:one>check@2.2 data:two>check@2.2 res:check>best@3
?? You go from 10 to 100 tries, and the result stays the same. What is the most likely reason? | The model has no more ideas after ten tries | *Whatever picks the winner cannot recognise it | The tries are too short for this kind of task | If a right answer is in the pile and not chosen, more tries only make the pile larger.
?? A user waits on the phone. Which way to use more computing fits best? | One long attempt with a very high limit | A tree that marks each step with a large model | *Several short attempts at once, with a quick check | Attempts side by side cost tokens but little time. A long one makes the caller wait.
@tuning | Fine-tuning in practice | gear | yellow | How models work
You decided to fine-tune. This is how to do it without fooling yourself.
metrics: Tickets sorted right / Cost per 1,000 / Time per ticket / Training examples
learn: What good examples look like>2; What LoRA trains>3; When to stop>4; How to learn from a larger model>5; What to compare with>6
legend: req=ticket, data=examples, job=training, res=label, ctl=score
nodes:
logs 0,0 cyl - ticket logs | 90,000 old tickets and the team that solved each one.
clean 2,2 orange filter Clean set~1,000 examples | Examples a person has looked at, without duplicates.
held 1,-1 pink lock Held-out set~never trained | Tickets from later weeks and other customers.
big 4,2 lilac brain Large model~teacher | Slow and good. It can write or check example answers.
base 3,-1 blue chip Small model~frozen | The open model. Its weights do not change.
lora 3,1 green gear Adapter~small add-on | The only part that is trained.
test 2,0 yellow gauge Compare~four designs | Runs each candidate on the same held-out tickets.
edges: logs>clean logs>held clean>lora big>clean base<>lora/A held>test lora>test base>test
== The sorter | Problem | A large model for a small job
A software company sorts 50,000 support tickets a day into 24 teams. A large model with a long prompt gets 91% right. It is slow and it costs too much. A small model with the same prompt gets 78%.
The job is narrow, stable and busy. That is where fine-tuning **a small model** pays.
* Key idea: you are not adding knowledge. You are making one habit cheap.
assume: The company and all scores in this lesson are an example.
add: logs base test
flows: data:base>test
set: 0=78%! 1=$0.30+ 2=0.2 s+ 3=0
see: method-2=Check first that tuning is the right repair
== The examples | Technique | One thousand good ones beat ninety thousand
The logs show who **closed** each ticket, not who should have got it. Train on them, and the model learns old mistakes. Take 1,000, remove duplicates, and let two people check the hard ones.
Then lock away a **held-out set**: later weeks and other customers. If the same customer is in both, the model can win by knowing the name.
* Good to know: cover all 24 teams. A team with three examples will simply never be chosen.
+ 1,000 checked examples
+ A held-out set that training never sees
add: clean held
flows: data:logs>clean data:logs>held@.6 data:held>test@1.6
set: 3=1,000
== The adapter | Concept | Train 0.5% of the weights
Full fine-tuning changes all 8 billion weights. It needs about 100 GB of GPU memory and gives you a complete new model for each job.
**LoRA** freezes the model and trains two thin tables beside each large one. The result is a small file that you load with the base model. **QLoRA** also squeezes the frozen part to 4 bits, so training fits on one desktop card.
* Try it: change the rank and the places, and watch what is trained and what must fit in memory.
+ A small trained adapter
add: lora
flows: data:clean>lora job:base>lora@.8 job:lora>base@1.6 data:lora>test@2.4
assume: 12 bytes for each trained weight, for the weight, its gradient and the optimizer. Memory for the text itself comes on top.
lab: lorasize
== Two curves | Numbers | Stop before it learns by heart
Watch the error on the training examples and on the held-out ones. At first both fall. Then the training error keeps falling and the held-out error **rises**. From there on it learns the examples by heart.
Keep the version from the lowest point of the held-out curve, not the last one.
* Try it: find the best moment to stop with 100 examples, then with 1,000.
flows: data:clean>lora data:held>test@.6 ctl:lora>test@1.4
assume: The curves are drawn from a formula to show the typical shape.
set: 0=88%
lab: overfit
== The teacher | Technique | Let the large model write examples
You lack examples for six rare teams. Let the **large model** write them, or let it label real tickets. A person checks a sample, and code removes the ones where two runs disagree. This is **distillation**.
The small model can become nearly as good as its teacher on this one job, and it copies the teacher's mistakes too.
* Good to know: read the terms first. Some model providers do not allow you to train other models on their output.
+ Large model as a teacher
add: big
flows: data:big>clean data:clean>lora@1.2 data:lora>test@2.4
set: 0=90%+ 3=1,600
== Compare | Trade-off | Four designs on the same tickets
Test all four on the same held-out tickets: small with a prompt, small with the adapter, large with a prompt, and simple rules. Look at each team, not only at the average.
Also test what it could do **before**. A tuned model can lose skills, such as answering politely when a ticket is empty.
* Good to know: when the base model is replaced, the adapter is worthless. Keep the data and the script, because you will run them again.
> rules only          64%   $0.00
> small + prompt      78%   $0.30
> small + adapter     90%   $0.09
> large + prompt      91%   $4.20
~ Cheaper than the small model with a long prompt
flows: data:held>test data:base>test@.5 data:lora>test@1
set: 1=$0.09+ 2=0.1 s+
see: measure-3=Change one thing at a time
== Recap | Recap | Clean data, small adapter, honest test
Check the examples by hand. Train an adapter, stop at the lowest held-out error, and compare it with the simple options on tickets it never saw.
* One line: the data is the work, the training is an afternoon.
flows: data:logs>clean>lora data:held>test@1.4 data:lora>test@2.2
?? The tuned model scores 97% in your test and 81% in real use. What is the likely cause? | The adapter has a rank that is too low for the job | *The test holds tickets from customers it trained on | The base model was squeezed to too few bits | It knew these customers already. Split by customer and by time, and the test tells the truth.
?? The training error still falls, and the held-out error has risen for three rounds. What do you do? | Train on until the training error stops falling | Add the held-out tickets to the training examples | *Go back to the version with the lowest held-out error | It has started to learn by heart. The best version already exists, and the held-out set must stay unseen.
*/});
