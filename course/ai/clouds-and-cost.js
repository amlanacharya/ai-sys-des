courseText('ai/clouds-and-cost', () => {/*
@clouds | The same parts in every cloud | cloud | blue | Clouds and cost
Forty product names, ten parts. Learn the parts once, and look up the names.
metrics: Names to learn / Parts to learn / You look after / A change costs
learn: Know the ten parts>2; Find each part in each cloud>3; Choose how deep you rent>4; Draw your own map>5; Ask the right six questions>6
legend: req=question, data=documents, res=answer, ctl=rules, job=traces
nodes:
app 0,0 orange gear Your app~your code | The part that is yours in every cloud.
door 1,1 lilac brain Model by API~pay per token | A list of models behind one address. You send text and pay for tokens.
guard 1,-1 green shield Guardrail~a service | Checks questions, answers and tool calls by your rules.
run 2,0 blue server Home of the agent~keeps it running | Runs long jobs, keeps users apart, saves sessions.
tools 4,0 yellow gate Door to the tools~who may do what | One entrance for all tools, with rules outside the agent's code.
find 3,-1 cyl - search | Your documents, ready to be found by meaning and by word.
watch 4,2 pink chart Traces and scores~what really happened | Each question as a tree, and a judge for a sample.
own 2,2 yellow chip Your own GPUs~engine + router | An open model on cards that you rent or own.
edges: app>guard/A guard>run/A app>door/A run>door/A run>tools/A run>find/A run>watch own>door:4-
== Customers | Problem | "We only buy in our own cloud"
A start-up plans tours for delivery vans. The first customer says: "It has to run in our AWS account." The second one says Azure. The third one has its own computers and lets nothing out. The team opens three websites and finds about forty product names.
They feel that they have to learn everything three times. They do not.
* Key idea: the names are different, and the parts are the same. A person who knows the parts can work in any cloud after a week.
assume: The start-up is made up.
add: app door
flows: req:app>door
set: 0=40! 1=unknown! 2=everything? 3=unknown!
== Ten parts | Concept | What every serious AI product needs
**Think:** models by API, reserved capacity, or your own GPUs. **Know:** a search over your documents, and a memory. **Act:** a home for the agent, and one door to the tools. **Trust:** guardrails, scores and traces.
Small products need three of them. Do not buy the other seven because they are on the list.
* Good to know: in a job interview, draw the parts first and add the names after that. It shows that you understand what you are using.
add: guard run tools find watch
flows: req:app>guard>run>door data:run>find@1.6 req:run>tools@2 job:run>watch@2.6
set: 1=10+
== The map | Technique | One part, five names
Choose a part, and read the row. The last line says what surprises people most.
Two things age quickly here: names, and what is still a preview. Google, for example, renamed its whole AI platform in 2026. The parts stayed the same.
* Try it: find all the names for the part that you are building now. Then find the part that you have forgotten.
assume: Names from the public docs in December 2026. Check them before you build.
flows: req:app>guard>run>tools job:run>watch@1.6
set: 0=look them up+
lab: cloudmap
== How deep? | Trade-off | Rent answers, an engine, or cards
**Rent answers:** you send text and pay per token. Nothing to look after, and nothing to adjust. **Rent an engine:** the cloud runs an open model on cards that are only for you. You choose the model and pay by the hour. **Rent cards:** you run vLLM, SGLang or NIM yourself. Everything can be adjusted, and everything can wake you up.
GPU clouds such as CoreWeave or Nebius sell the last one, often cheaper, with fewer parts around it.
* Good to know: begin at the top. Go one level deeper when you can name the number that forces you.
> you look after   answers engine cards
> model version      no     yes    yes
> number of copies   no     partly yes
> engine settings    no     partly yes
> broken cards       no     no     partly
+ An open model on your own cards
add: own
flows: req:app>door req:own>door@1
set: 2=your code+
see: capacity-3=When own cards are cheaper
== Your map | Technique | One page that saves a month
Write one page for your product. For each part: which product you use, which version or region, who knows it, when you last checked it, and **how you would leave**.
In the code, give each part **your own name**: `ask_model`, `find_pages`, `check_text`. The name of the product appears in one file only.
* Good to know: "how you would leave" is not a plan to leave. It shows where you are tied, so that you can decide if that is fine.
> part      product         leave in
> models    Bedrock         1 day
> search    OpenSearch      1 week
> home      own container   1 day
> traces    OpenTelemetry   1 day
> guard     cloud service   2 weeks
flows: req:app>guard>run>door job:run>watch@1.6
set: 3=one file+
see: twoclouds-5=A thin layer of your own
== Six questions | Solution | Ask these before you sign
**Where** is the text processed, and can that change? How are **limits** counted? What is **stored**, and for how long? What does my app see when a check **blocks** something? What happens when the service is **down**? Which **numbers** will I not be able to see?
Good answers are links to the docs and not promises from a sales call.
* Good to know: test two of the answers yourself in the first week. Limits and blocked answers are the two that most often differ from what people expect.
flows: ctl:guard>run req:app>door@.8 job:run>watch@1.4
see: rollout-3=Every place the data goes
== Recap | Recap | Learn parts, look up names
Ten parts, and most products need only some of them. Rent answers first, then an engine, then cards. Keep your own names in the code and one page with the map.
* One line: a cloud is a shop, and you should enter it with a list.
flows: req:app>guard>run>door data:run>find@1.6 req:run>tools@2 job:run>watch@2.6
?? You know AWS well. A new customer uses Azure. What do you do first? | Learn all the products in the catalogue of Azure | *List the parts you use, and find each one there | Rewrite the app with the tools that Azure recommends | The parts are the same. With the list you know which few names you need, and what is missing.
?? A team rents answers by API and wants to change the largest batch size of the engine. What do you say? | *That belongs to the engine, which they do not run | They should ask for a larger quota in their region | They can change it with a parameter in each call | When you rent answers, the engine belongs to the supplier. To adjust it, go one level deeper, and take over the work as well.
@capacity | Per token, reserved or your own | scale | orange | Clouds and cost
The bill has tripled, and somebody says "let us buy GPUs". Do the sum first.
metrics: Price of a million tokens / Cards are busy / One card fails / Night jobs cost
learn: Know three ways to pay>2; See why busy hours decide>3; Count copies with a spare>4; Reserve the calm part only>5; Give each job its speed>6
legend: req=request, job=night job, res=tokens, alt=overflow
nodes:
shop 0,0 laptop - shops | 3,000 online shops. They send product texts for translation.
sort 1,1 yellow split Sorter~urgent or not | Decides which requests can wait.
tok 2,2 lilac brain Per token~pay for what you use | No obligation. The price for each token is the highest.
res 1,3 green lock Reserved~pay by the hour | Capacity that is only for you. It costs the same when it is empty.
own 3,1 blue chip Own cards~pay by the hour | You rent cards, run an engine and look after them.
night 4,0 pink clock Can wait~cheaper | Done within hours, at a lower price.
bill 4,2 docs - bill | One number for each way to pay.
edges: shop>sort sort>tok/B sort>res/B sort>own sort>night res>tok:5- tok>bill/A own>bill/A
== The bill | Problem | 40,000 a month. "GPUs would be cheaper"
A start-up translates product texts for online shops. The bill for the model has grown to 40,000 a month. The manager has read that a card costs only 2 dollars and 50 cents an hour.
Both numbers are right, and they cannot be compared. One is the price of **tokens**, the other is the price of **time**. An hour costs the same when the card does nothing.
* Key idea: whoever rents by the hour pays for the empty hours too. So ask first how even your traffic is.
assume: The start-up and all prices are made up.
add: shop sort tok bill
flows: req:shop>sort>tok res:tok>bill@1.6
set: 0=1.00 1=not yours 2=not yours 3=1.00
== Three ways | Concept | By token, by the hour, with your own hands
**Per token:** you pay for what you use. Good for the beginning, for tests and for traffic that jumps. **Reserved:** the cloud keeps capacity for you, by the hour or the month. You get even speed and a fixed bill. **Own cards:** you rent cards and run an open model. The price per token can be the lowest, and the work is yours.
* Good to know: the clouds call the second one provisioned throughput, or a reserved tier. It often has a minimum size and a minimum time.
add: res own
flows: req:shop>sort>tok req:shop>sort>res@.8 req:shop>sort>own@1.6
== The busy share | Numbers | A card is cheap when it never rests
A card for 2.50 an hour that writes 2,500 tokens a second makes a million tokens for 28 cents, **if it is always busy**. At 10% it is 2.80. Your shops sleep at night, and you need enough cards for the busiest hour.
And somebody has to look after them. That person is the largest number in the small cases.
* Try it: find the amount of traffic at which own cards win. Then change how uneven the day is.
assume: 2.50 an hour for a card with 2,500 tokens a second at your goal, one spare card, and 8,000 a month for the work.
flows: req:shop>sort>own res:own>bill@1.4
set: 0=0.28 to 2.80 1=10 to 50%!
lab: breakeven
== Count copies | Technique | The busiest minute, plus one
Take the requests in your **busiest minute**, not the average of the day. Divide by what one copy can do **while it meets your goal**. You know that number from a load test. Round up. Then add a spare, because one copy will fail, and it will be in the busiest minute.
* Try it: switch one copy off, and see if the others can carry the load.
> copies =
>   ceil(peak / goodput) + spare
flows: req:shop>sort>own req:shop>sort>own@.4 req:shop>sort>own@.8
set: 2=nobody notices+
lab: copies
see: loadtest-4=Measure what one copy can do
== Calm and storm | Trade-off | Reserve the valley, not the mountain
Look at your day as a line of 24 hours. The part that is **always there** can be reserved at the lower price. What rises above it is paid per token. Some clouds do this for you: what does not fit into the reservation goes on to the normal, open part.
If you reserve for the peak, you pay for it at four in the morning as well.
* Try it: move the line up and down, and find the cheapest bill.
assume: One unit costs 1 an hour when it is reserved and 2.20 when it is paid per token.
flows: req:shop>sort>res alt:res>tok@1 res:tok>bill@1.8
set: 1=most of the day+
lab: mixbuy
== What can wait | Solution | Who can wait gets it cheaper
A shop owner who watches the screen needs the answer now. A catalogue with 50,000 texts needs it **by tomorrow**. Many services sell the same model at several speeds: first in line for more money, normal, and "when there is room" for less.
Sort first. If a large part of the tokens can wait, this is the quickest way to a lower bill.
* Good to know: give the night job its own limit as well. Otherwise it takes the places of the people who are waiting.
> on screen   first in line, normal
> emails      normal
> catalogue   when there is room
> tests       when there is room
add: night
flows: job:shop>sort>night req:shop>sort>tok@.8
set: 3=about half+
see: spend-2=Where the tokens of an agent go
== Recap | Recap | Even or uneven, spare, valley, wait
Per token for the beginning and for jumps. Reserved for the part that is always there. Own cards when they are busy day and night and somebody looks after them. Let the night jobs wait.
* One line: do not compare a price per hour with a price per token until you know how many hours are empty.
flows: req:shop>sort>res alt:res>tok@1 job:shop>sort>night@.6 res:tok>bill@1.8
?? Your card costs 3 an hour and could write 9 million tokens in that time. It is busy 15% of the day. What does a million tokens cost? | About 0.33 | *About 2.20 | About 5.00 | 3 / 9 is 0.33 at full load. At 15% you share the same 3 among far fewer tokens: 0.33 / 0.15 = 2.22.
?? The day has a calm base and a high peak for two hours. What do you reserve? | *The calm base, and pay the peak per token | Enough for the peak, so that it is always quick | Nothing, since the traffic is not even | The base is used all day, so the lower price pays off. A reservation for the peak is empty for 22 hours.
@twoclouds | One app, two clouds | split | lilac | Clouds and cost
The same model from another cloud. It should take a day. Here is what takes the other 24.
metrics: Days planned / Calls at once / A block looks like / Text is processed in
learn: See how limits are counted>2; Read three kinds of no>3; Know where the text goes>4; Build a thin layer>5; Prove that both are equal>6
legend: req=delivery note, res=fields, bad=refused, data=results, ctl=limit
nodes:
desk 0,0 laptop - wholesaler | Uploads delivery notes and gets the fields back.
app 1,1 orange gear Your app~one code | Knows nothing about clouds.
thin 2,0 yellow gate Thin layer~ask, five results | Your own small function. It hides what is different and shows what matters.
one 3,1 blue cloud Cloud one~works today | The app was built here.
two 3,-1 lilac cloud Cloud two~new | The new customer wants it here.
test 4,0 docs - 200 notes | The same cases and the same load for both.
edges: desk>app app>thin thin>one thin>two/A one>test two>test/A app>one:1-4 app>two/B:1-4
== One day | Problem | It is the same model. What can go wrong?
A company reads delivery notes for wholesalers. A large customer wants the app in another cloud. The same model is offered there. "One day," says the team. It takes **five weeks**.
The model gives the same answers. Everything around it is different: how limits are counted, what a blocked answer looks like, where the text is processed, and which filters are on from the beginning.
* Key idea: you do not move a model. You move the assumptions in your code.
assume: The company and its days are made up.
add: desk app one two
flows: req:desk>app>one bad:app>two@1.4
set: 0=1! 1=unknown! 2=unknown! 3=unknown!
== Limits | Numbers | The same limit, a tenth of the calls
Both clouds give you 400,000 tokens a minute. You allow answers of up to 32,000 tokens, to be safe. The real ones have 400.
**Amazon Bedrock** first takes the whole allowance from your limit, 32,000, and gives back the rest at the end. **Azure** counts what was really written. So the same app runs into the wall at 11 calls here, and at 117 there.
* Try it: lower the largest answer, and see how the two come together.
assume: Rules from the public docs in December 2026. On Bedrock, some models also count each written token several times.
flows: req:app>one req:app>one@.4 bad:app>two@.8
set: 1=11 or 117!
lab: samequota
see: modelapi-5=Three limits that run at once
== Three kinds of no | Failure | Status 200, and no answer
A filter stops a text. In one cloud you get an **error** before the first word. In another you get "200 OK" with an empty answer and a **reason** in a field. In a third, the words **stop in the middle**.
Code that asks only "is it 200?" shows an empty page to the customer and counts it as a success.
* Good to know: send one text to each cloud that has to be blocked, on the first day. Look at the raw reply before you write any code.
> your five results
> ok        text is complete
> cut       too long, stopped
> blocked   by a rule, with a reason
> busy      try again in N seconds
> down      use the other one
flows: req:app>one bad:app>two@.6
set: 2=five results+
== Where? | Concept | "Global" means anywhere
The cheapest kind of access is often called **global**. The data at rest stays in your region, but the text may be **processed anywhere** in the world. There is often a middle way, such as "only in the EU". And there is a strict one, which costs more or gets new models later.
Your customer has a contract that says which of them is allowed. Ask before you test with real delivery notes.
* Good to know: write the region and the kind of access into each trace. "Where was this text processed?" is then a search and not a project.
flows: req:desk>app>one req:app>two@.8
set: 3=written down+
see: rollout-3=Draw the map of all places
== A thin layer | Technique | Hide the differences, keep the strengths
Write **one function** of your own: text in, one of five results out, with tokens and times. For each cloud there is one small file behind it. The rest of the app never sees a cloud.
Do not hide too much. If you use only what every cloud has, you lose the best parts of all of them. Let the function say "this one can do it", and use it there.
**Trade-off:** A layer that hides everything makes a move easy, and gives away the best of each cloud. No layer is quick today and ties you down. Hide what you call every day, and nothing more.
* Good to know: prompts belong to the model and not to the cloud. The same model in two clouds keeps its prompt. A different model needs its own, and its own tests.
> def ask(job):
>   # ok, cut, blocked, busy, down
>   return Result(kind, text, reason,
>     tokens_in, tokens_out,
>     first_ms, total_ms, region)
+ One function of your own
add: thin
flows: req:desk>app>thin>one req:thin>two@1.6
== Prove it | Solution | The same 200 notes through both
Send the **same cases** through both clouds and compare field by field. Then run the **same load test**, because limits and first waits only show under load. Then move 5% of the real traffic, and look at the same numbers for both.
* Try it: the team did not check these six things. Tick what you would check on the first day, and see what remains of the five weeks.
+ The same cases and the same load for both
add: test
flows: req:thin>one>test req:thin>two>test@.5
set: 0=5 1=measured+
lab: surprises
== Recap | Recap | Limits, blocks, places, one function, one proof
Find out how each cloud counts. Turn every kind of no into your own five results. Know where the text is processed. Hide the rest behind one function, and prove it with the same cases and the same load.
* One line: test the edges first, because the middle works everywhere.
flows: req:desk>app>thin>one>test req:thin>two>test@1.6
?? In the new cloud you get "too many requests" with a tenth of the usual traffic. The limit has the same number. What do you check first? | If the servers in that region are slower | If your prompt has become longer on the way | *If the largest allowed answer counts in full | Some clouds reserve the whole allowance at the start of each call. A limit of 32,000 tokens for answers of 400 uses it up at once.
?? After the move, 2% of customers see an empty page. The error chart shows nothing. What is likely? | The new cloud is slower, and pages load too early | *Blocked answers arrive as a success, with a reason | The new model writes shorter answers than the old one | The status is 200, so your code counts a success. The reason sits in a field that nobody reads.
*/});
