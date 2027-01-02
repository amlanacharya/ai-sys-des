courseText('basics/reliability', () => {/*
@retry | Timeouts and retries | loop | pink | Reliability
A retry fixes a small failure, and turns a big one into a disaster.
level: intermediate
metrics: Stuck threads / Small glitch / Real outage / Money taken
learn: Give up in time>2; Retry with patience>3; Do not multiply retries>4; Stop calling what is broken>5
legend: req=call, res=reply, bad=failed, job=retry, alt=fallback
nodes:
u 0,0 phone - guest | Books a hotel room.
web 1,1 blue server Web~layer 1 | Calls the booking service.
bk 2,0 blue server Booking~layer 2 | Calls the price service.
pr 3,1 blue server Prices~layer 3 | Reads the database.
db 4,0 cylb - database | Slow today.
br 2,2 green shield Breaker~fail fast | Stops calls to something that is down.
edges: u<>web web<>bk bk<>pr pr<>db web<>br br>pr
== The brief | Problem | The price service is slow, so the whole site is down
Prices are stuck. Booking waits for prices, web waits for booking, and guests wait for web. Every thread is waiting. Pages that never needed a price stop working too.
* Key idea: slow is worse than dead. A dead service answers "no" at once.
assume: The hotel site is illustrative.
add: u web bk pr db
flows: req:u>web>bk>pr>db req:u>web>bk@0.6 req:u>web@1.2
set: 0=all of them! 1=user sees it 2=spreads! 3=-
== Timeout | Solution | Decide how long is too long
Put a **timeout on every call** that leaves your process. Choose it from real data: if p99.9 is 200 ms, a limit a little above that cuts off only the hopeless calls.
Pass the **deadline** along. If the user gave up after 2 seconds, nobody should still be working on it.
* Good to know: many libraries wait for ever by default. Check yours.
+ Timeout on each call
+ Deadline passed down the chain
chips: bk=300 ms left
flows: req:u>web>bk>pr bad:pr>bk@2.8 res:bk>web>u@3.7
set: 0=freed quickly+
== Backoff | Technique | Wait, and not all together
Many failures are gone a moment later, so one retry helps. But retry at once, and a thousand clients knock on the door together.
**Back off**: wait 100 ms, then 200, then 400. Add **jitter**, a random part, so that the waves flatten.
**Trade-off:** More tries hide more small failures, and add load when the other side is weakest. Try once more for a person who waits, and more often for a job at night.
* Good to know: retry only what may work next time. A 503 may. A 400 never will.
+ Exponential backoff with jitter
chips: bk=wait 100-200 ms
flows: req:bk>pr bad:pr>bk@0.9 job:bk>pr@2.4 res:pr>bk@3.3
set: 1=nobody notices+
== Storm | Failure | Three tries at five layers is 243 calls
Each layer tries three times. The top one asks 3 times, the next 9 times, then 27. With five layers, the database gets **243 times** the load, exactly when it is weakest.
Retry at **one layer only**. And keep a **budget**: retries may be at most a small part of normal traffic.
* Try it: add layers, then turn on the single layer rule.
~ Only one layer retries
+ Retry budget
chips: db=×27
flows: job:web>bk>pr>db job:web>bk>pr>db@0.2 job:web>bk>pr>db@0.4 bad:pr>db@3.4
set: 2=load stays flat+
lab: retry
== Breaker | Solution | Stop asking for a while
After many failures, a **circuit breaker** opens, and calls fail at once without being sent. After a pause it lets one through as a test.
Give the user something else: yesterday's price marked as such, or the page without prices.
Before you retry a **write**, make it idempotent. A timeout does not tell you if the first one worked.
* Good to know: try the fallback regularly. One that is never used is usually broken.
+ Circuit breaker and fallback
+ Idempotency keys on writes
see: pay-3=Idempotent payments
add: br
chips: br=open
flows: req:u>web>br alt:br>web>u@1.8
set: 2=fails fast+ 3=once+
== Recap | Recap | Limit, wait, once, stop
A timeout frees you, backoff is polite, a single retrying layer is safe, and a breaker gives the other side time to recover.
* One line: a retry spends the other server's capacity to improve your odds.
see: gateway-8=Failover between LLM providers
flows: req:u>web>bk>pr bad:pr>bk@2.7 job:bk>pr@4 res:pr>bk>web>u@5
?? After an outage, the service comes back and dies again at once. Likely cause? | The disk filled up during the outage | *All clients retry at the same moment | The timeouts of the clients are too short | The waiting retries arrive as one wave. Jitter spreads them, and a budget limits how many there are.
?? Five layers each try three times. The lowest service is down. What do you change? | Allow each layer five tries, not three | *Let one layer retry, and the others pass errors on | Make each of the layers wait a bit longer | Three tries at five layers multiply to 243 calls. One layer keeps it at three.
@ratelimit | Rate limiting | gauge | yellow | Reliability
Say no to a few, so that you can keep saying yes to everyone else.
level: intermediate
metrics: One noisy client / Bursts / Counts across servers / Client learns
learn: Decide who and what to limit>2; Fix the window edge>3; Count together>4; Say no politely>5
legend: req=request, bad=429, data=counter, res=reply
nodes:
g 0,0 phone - normal users | A few requests a minute.
s 0,2 laptop - a script | A thousand requests a second, by mistake or on purpose.
gw 1,1 orange gate API gateway~checks limits | The first place a request arrives.
r 2,0 green clock Counters~Redis | Shared counts for all gateways.
api 2,2 blue server API~protected | Does the expensive work.
gw2 3,1 orange gate Gateway 2~same limits | A second gateway that must count together with the first.
edges: g<>gw s<>gw gw<>r gw>api gw2>api gw2<>r
== The brief | Problem | One customer's loop is everyone's outage
A customer writes a script with a bug. It calls your API a thousand times a second. All other customers get errors.
No attack, no bad intent. You had no limit.
* Key idea: capacity is shared. Without limits, the loudest client gets it all.
assume: The API is illustrative.
add: g s gw
flows: req:g>gw req:s>gw@0.1 req:s>gw@0.25 req:s>gw@0.4 req:s>gw@0.55
set: 0=hurts everyone! 1=- 2=- 3=-
== Who, what | Solution | Limit the right thing
Count per **API key or user**. An IP address can be a whole university. Use IP only for people who are not logged in.
Requests are not equal either. A search may cost a hundred times more than a lookup, so give each call a **weight**.
* Good to know: set stricter limits for login and password reset. There, the limit is a security feature.
+ Limit per key, weighted by cost
add: r
chips: gw=100 / min per key
flows: req:s>gw data:gw>r@0.9 bad:gw>s@1.9 req:g>gw@0.4
set: 0=only slows itself+
== Windows | Trade-off | 200 requests in two seconds, all legal
"100 per minute" counted per calendar minute has a hole: 100 requests at 11:59:59 and 100 more at 12:00:00.
A **sliding window** looks at the last 60 seconds instead. A **token bucket** refills steadily and allows a small burst, which suits people who click quickly and then read.
* Try it: move the second burst and compare both counters.
~ Sliding window or token bucket
chips: r=last 60 s
flows: req:s>gw data:gw>r@0.9 bad:gw>s@1.9
set: 1=small ones are fine+
lab: window
== Together | Failure | Ten gateways, ten times the limit
If each gateway counts alone, a client gets the limit once **per gateway**. Keep the counters in a **shared store**, and add to them in one atomic step.
What if the store is down? For a public API, let requests through. For login attempts, do not.
* Good to know: to save time, each gateway can take small batches of tokens and count locally.
+ Shared atomic counters
add: gw2 api
chips: r=INCR key
flows: data:gw>r data:gw2>r@0.3 req:gw2>api@1.2
set: 2=yes+
== Say no | Technique | 429, and when to come back
Answer **429 Too Many Requests** with a **Retry-After** header. Show the remaining quota on every reply, so that good clients slow down before they hit the wall.
Under real overload, drop the least important work first: background syncs before checkouts.
* Good to know: rejecting must be much cheaper than serving. Check the limit before you do anything else.
+ 429 with Retry-After
+ Priorities under overload
chips: gw=retry in 12 s
flows: req:s>gw bad:gw>s@0.9 req:g>gw@0.5 res:gw>g@1.6
set: 3=from the reply+
== Recap | Recap | Per key, by cost, counted together
Limit by key and weight, avoid the window edge, share the counters, and tell clients when to return.
* One line: a rate limit is a promise to everyone else.
see: gateway-3=Token buckets for LLMs
flows: req:g>gw req:s>gw@0.3 data:gw>r@1.2 bad:gw>s@2.1 req:gw2>api@1
?? You limit by IP address, and a whole office is blocked. What is better? | A higher limit for all of the addresses | *A limit for each API key or user | No limit during the working day | Many people share one address. The key or the login tells you who is really making the calls.
?? You add 10 gateways with a local limit of 100 each. What can a client reach? | 100 requests, because the limit is the same | *Up to 1,000 requests, 100 at each one | 10 requests, because the limit is divided | Each gateway counts alone. A shared count, or a divided limit, gives you the number you meant.
@failover | Surviving failure | heart | green | Reliability
Everything breaks sometimes. Decide in advance what users notice.
level: advanced
metrics: One server dies / One zone dies / One region dies / Tested
learn: Multiply the nines>2; Remove single points>3; Choose a region strategy>4; Practise failing>5
legend: req=traffic, data=copy, bad=failed, ctl=switch, res=reply
nodes:
u 0,0 phone - patients | Book appointments, also at night.
dns 1,1 orange split Traffic switch~by health | Sends users to a healthy place.
z1 2,0 blue server Zone A~full stack | One data centre.
z2 2,2 blue server Zone B~full stack | Another one nearby, with separate power.
d1 3,1 cyl - data A | The main copy.
r2 4,0 lilac cloud Region 2~standby | Hundreds of kilometres away.
d2 5,1 cyl - data copy | A copy in the second region.
edges: u<>dns dns<>z1 dns<>z2 z1<>d1 z2<>d1 z1>r2/B r2<>d2 d1>d2/A
== The brief | Problem | "We have a backup." "Have you tried it?"
A clinic's booking system runs in one building. The power fails, then the generator. The backup exists, and restoring it takes nine hours, because nobody had ever done it.
* Key idea: failures are normal. What you choose is how many of them the users notice.
assume: The clinic is illustrative.
add: u dns z1
flows: req:u>dns>z1 bad:dns>z1@2.4
set: 0=down! 1=down! 2=down! 3=never!
== Nines | Numbers | Three nines is nine hours a year
**99.9%** allows 8.8 hours of downtime a year. **99.99%** allows 53 minutes.
Parts in a row multiply: five services at 99.9% give 99.5%, or 44 hours. **Copies side by side** work the other way: two independent ones at 99% give 99.99%.
* Try it: add dependencies, then add copies.
assume: The maths assumes that failures are independent. They often are not.
flows: req:u>dns>z1 res:z1>dns>u@2
lab: nines
== Zones | Solution | Two of everything, in two buildings
Run in at least **two zones**, each able to carry the load alone. Copy the data to both.
Then hunt for the hidden single points: one DNS account, one certificate that expires, one person who knows the password.
* Good to know: two copies of the same bug fail together. Roll out changes to one zone first.
+ Second zone
+ Data shared by both
add: z2 d1
chips: z1=power cut
flows: bad:dns>z1 ctl:dns>z2@1.2 req:u>dns>z2@2.2 data:z2>d1@4
set: 0=nobody notices+ 1=nobody notices+
== Regions | Trade-off | How much can you lose, and for how long?
Two questions decide the cost. How much **data** may you lose (RPO)? How much **time** may it take (RTO)?
**Backups**: hours, cheap. **Standby region**: minutes. **Two active regions**: seconds, but writes in two places need a plan for conflicts.
* Good to know: most products need zones, not regions. Choose by what an hour of downtime costs you.
+ Standby in a second region
add: r2 d2
chips: r2=ready in 10 min
flows: data:d1>d2 data:d1>d2@0.4 data:z1>r2@0.6
set: 2=minutes+
== Practise | Failure | The plan worked on paper
A failover that was never tried fails in new ways: old passwords, a missing server type, a script that asks the dead region for permission.
**Break things on purpose**, in working hours, with everybody watching. Restore a backup every month and time it.
* Good to know: write down who decides to switch. In a real outage, that discussion costs more time than the switch.
+ Regular failover drills
chips: dns=drill today
flows: ctl:dns>z2 req:u>dns>z2@1 bad:dns>z1@0.3
set: 3=every month+
== Recap | Recap | Count, double, copy, practise
Know your weakest chain, remove single points, choose how much you may lose, and rehearse it.
* One line: a backup you never restored is a hope, not a plan.
see: voice-1=When a second is too long
flows: req:u>dns>z1 data:z1>d1@1.9 data:d1>d2@2.9 req:u>dns>z2@0.6
?? Your page needs six services, each at 99.9%. What can you promise at most? | About 99.9%, like each of them | *About 99.4%, less than each of them | About 99.99%, since there are six | 0.999 to the power of six is 0.994. To promise more, make some of them optional or give them copies.
?? The backup job has been green for a year. How do you know that you can recover? | *Restore it to a test system on a schedule | Check that the file is larger each week | Keep a second copy in another region | A backup that was never restored is a hope. The drill also tells you how long it takes.
@lease | Leases and fencing | lock | lilac | Reliability
Only one may do it, even if the one before wakes up and is sure it is still in charge.
level: advanced
metrics: Holder crashes / Holder freezes / Lock service is cut / Two writers
learn: A lock that ends by itself>2; How long it should last>3; Why the holder cannot be sure>4; Let the storage refuse>5; Who may give out the lease>6; What to do without a check>7
legend: req=ask or renew, res=granted, data=write, bad=refused or too late
nodes:
a 0,0 blue server Server A~began first | Writes the timetable.
b 2,2 green server Server B~stands by | Takes over when A is gone.
ls 1,1 orange lock Lock service~three copies | Gives the lease to one server at a time.
st 3,1 cyl - timetable | The file that all stations show.
edges: a<>ls b<>ls a>st/B b>st
== The brief | Problem | Two servers wrote one timetable
A railway writes its timetable every minute. Two servers can do it, so that one may fail. If both write at once, stations show a mixture of two plans.
A **lock** lets only one in. But if the server with the lock crashes, it never gives it back. Then nobody writes, and the boards stand still.
* Key idea: a lock between machines must survive the death of the one who holds it.
assume: The railway and the times are illustrative.
add: a b ls st
flows: req:a>ls res:ls>a@0.9 data:a>st@1.8 bad:b>ls@0.5
set: 0=locked for ever! 1=- 2=- 3=possible!
== Lease | Technique | A lock with an end
A **lease** is a lock that ends by itself, for example after 20 seconds. While A is well, it **renews** the lease early, say after a third of the time. If A crashes, the lease ends, and B can take it.
Nobody has to find out if A is dead. Time decides.
* Good to know: to choose a **leader** is the same thing. The leader is the one who holds the lease.
+ Lease of 20 seconds, renewed early
chips: a=17 s left
flows: req:a>ls res:ls>a@0.9 req:a>ls@2 res:ls>a@2.9 bad:b>ls@1.4
set: 0=B after 20 s+
== How long? | Trade-off | Short is quick and nervous, long is calm and slow
After a crash, everybody waits until the lease ends. So a **short** lease brings the next server sooner. But a short pause of a healthy server, or a slow network, is then enough to lose it.
Take it short when each second without a writer costs money. Take it long when a change is expensive and a wait is not. Measure your longest normal pause first.
* Try it: find a lease that survives the pause and still changes over in under half a minute.
chips: ls=how many seconds?
flows: req:a>ls res:ls>a@0.9
lab: leaselen
== Pause | Failure | A sleeps, and wakes up sure of itself
A checks: "I have the lease." Then it freezes for 30 seconds. Programs do that: the memory is cleaned up, or a virtual machine is moved. The lease ends, and B takes over and writes.
Now A goes on **at the next line**. For A no time has passed, and it writes an old plan over the new one.
* Good to know: one more check before the write does not help. The freeze can come between the check and the write.
chips: a=frozen 30 s; b=new holder
flows: req:b>ls res:ls>b@0.9 data:b>st@1.8 bad:a>st@3.2
set: 1=old plan wins! 3=it happened!
== Fencing | Solution | A number that only goes up
With each lease the service gives a number: 33 for A, then 34 for B. This is a **fencing token**. Each write carries it. The storage remembers the **highest number it has seen**, and refuses a lower one.
A wakes up and writes with 33. The storage has seen 34, and says no. It does not matter what A believes.
* Key idea: the one who is asked to write makes the last decision, not the one who wants to write.
+ A number with each lease
+ The storage refuses old numbers
chips: a=33; b=34; st=seen 34
flows: req:b>ls res:ls>b@0.9 data:b>st@1.8 bad:a>st@3.2
set: 1=refused+ 3=old one is refused+
lab: fencewrite
== Majority | Concept | Who watches the lock service?
If the lock service is one machine, it is the next thing that fails. If it is two, a cut between them leaves two halves, and each could give out a lease. That is a **split brain**.
So use three or five copies, and give out a lease only when **more than half** agree. Two halves can never both have a majority. The smaller side refuses.
* Good to know: four copies survive one failure, just like three. That is why the number is almost always odd.
+ Three copies, two must agree
chips: ls=2 of 3 agree
flows: req:a>ls res:ls>a@0.9 bad:b>ls@0.4
set: 2=majority goes on+
see: consist-3=Majorities that overlap
== No check | Trade-off | What if the other side cannot refuse?
A mail server or a printer knows no fencing token. Then a lease makes two writers **rare**, and not impossible. You can make a repeat harmless, with an ID for each action. Or you put a small database in front that checks the number and then passes the work on. Something can still slip through behind it.
If a rare repeat only costs a little work twice, the plain lease is enough. If it costs money or trust, pay for the check.
* Good to know: ask of each lock: is it there to save work, or to keep the data right? Only the second kind needs fencing.
chips: st=what if it cannot check?
flows: data:b>st bad:a>st@1.2
see: pay-2=The same request twice
== Recap | Recap | End by itself, count up, refuse the old
A lease ends without help. A number that only goes up shows who is late. A majority makes sure that only one lease is given out.
* One line: never trust a server that says it is the leader. Let the storage check.
flows: req:a>ls res:ls>a@0.9 data:a>st@1.8
?? A server checks its lease, freezes for a minute and then writes. What stops the damage? | A second check directly before the write | *A storage that refuses its old number | A lease that is twice as long as before | The freeze can come after any check, and can be longer than any lease. Only the receiver of the write can see that the number is old.
?? Your lock service has four copies. How many may fail while it still gives out leases? | *One, because three of four are a majority | Two, because half of them are still there | Three, as long as one copy still answers | More than half of four is three. So four copies survive no more failures than three do.
@observe | Monitoring | chart | blue | Reliability
Know that it hurts before the customers call, and find out where.
level: intermediate
metrics: You learn from / Alerts at night / Find the cause / Ship or fix?
learn: Watch four signals>2; Alert on user pain>3; Follow one request>4; Spend an error budget>5
legend: req=request, data=telemetry, bad=error, ctl=alert, res=answer
nodes:
u 0,0 phone - users | The real judges.
web 1,1 blue server Web~service | Starts the trace.
ord 2,0 blue server Orders~service | Calls the database.
db 3,1 cyl - database | Often the real reason.
col 2,2 green filter Collector~metrics, traces | Gathers the numbers from every service.
al 3,3 pink bell Alerts~on SLOs | Wakes someone, rarely and for good reason.
dash 4,2 laptop - on call | Looks at one screen first.
edges: u<>web web<>ord ord<>db web>col db>col col>al al>dash
== The brief | Problem | The customers are your monitoring
Checkout has been failing for 40 minutes. You learn it from a tweet. There are 200 graphs, all of them green, and none shows checkouts.
* Key idea: collect what users feel first, and what machines feel second.
assume: The story is illustrative.
add: u web ord db
flows: req:u>web>ord>db bad:ord>web>u@2.8
set: 0=customers! 1=- 2=hours! 3=arguments
== Four signals | Solution | If you measure only four things
**Latency**: how long it takes. **Traffic**: how much is asked. **Errors**: how much fails. **Saturation**: how full it is.
Start with these for every service, on one screen.
* Good to know: measure the latency of failed requests separately. A fast error makes your average look wonderful.
+ Four signals for each service
add: col dash al
flows: req:u>web>ord data:web>col@1.2 data:db>col@1.6
set: 0=your own graphs+
== Alert | Trade-off | Wake me for pain, not for CPU
CPU at 95% may be fine. Failed checkouts are never fine. **Page people for symptoms** that users notice, and look at the causes afterwards.
Every page needs an action. If the answer is always "ignore it", delete the alert.
* Good to know: everything else can be a ticket for the morning.
~ Alerts on symptoms only
chips: al=checkout fails
flows: data:web>col bad:col>al@0.9 ctl:al>dash@1.8
set: 1=few, all real+
== Trace | Technique | One request, eleven services
Give each request an **ID at the front door** and pass it to every call. A **trace** then shows the whole journey as bars: 40 ms here, 1,900 ms there.
Metrics say that something is wrong, traces say where, logs say why.
* Good to know: keep a sample of normal traces, but all of the slow and failed ones.
+ Trace ID on every call
assume: The last tip is a common practice, called tail sampling.
chips: ord=trace 7f3a
flows: req:u>web>ord>db data:db>col@2.8 data:web>col@1
set: 2=minutes+
== Budget | Numbers | How much failure can you afford?
Choose a target, for example **99.9% of checkouts succeed in 30 days**. The rest is your **error budget**: 0.1%, or about 43 minutes of total failure.
Budget left? Ship faster. Budget gone? Fix reliability first. The argument ends.
Alert on the **burn rate**: how fast the budget disappears.
* Try it: raise the error rate and see how soon the month is over.
+ Target and error budget
flows: data:web>col data:db>col@0.4 ctl:col>al@1.4
set: 3=the budget decides+
lab: slo
== Recap | Recap | Feel it, page it, trace it, budget it
Measure what users feel, wake people only for that, follow requests with an ID, and let a budget settle the arguments.
* One line: a good alert says who is hurt, how badly, and since when.
see: anomaly-1=Anomaly detection
flows: req:u>web>ord>db data:web>col@1 data:db>col@2.9 bad:col>al@3.9 ctl:al>dash@4.8
?? The alert "CPU above 90%" fires every night and nobody acts. What do you do? | Raise the limit to 95% and wait | *Remove it, and alert on user impact | Send it to more people on the team | An alert without an action teaches people to ignore alerts. Page on failed or slow requests instead.
?? A request passes 11 services, and one is slow. How do you find it? | Compare the average CPU of all the services | *Follow its ID through a trace | Read the logs of each service by time | One ID joins the pieces of the same request, with a time for each. Averages mix it with all the others.
*/});

// Labs
{
const downtime = u => { const h = u * 8760; return h >= 48 ? num(h / 24, 1) + ' days' : h >= 1 ? num(h, 1) + ' h' : h * 60 >= 1 ? num(h * 60) + ' min' : num(h * 3600, 1) + ' s'; };
const pct = (x, d = 3) => num(Math.floor(x * 100 * 10 ** d + 1e-6) / 10 ** d, d) + '%';

Object.assign(LABS, {
  retry: { title: 'Calls that reach the database', init: { t: 3, l: 5, one: false }, ui: [range('t', 'Tries at each layer', 1, 5, 1), range('l', 'Layers', 1, 5, 1), toggle('one', 'Only one layer retries')],
    out: s => { const x = s.one ? s.t : s.t ** s.l; return figs([['Database gets', '×' + num(x), x > 9 ? 'bad' : 'g']]) + bar('Load during an outage', Math.min(100, Math.log(x + .01) / Math.log(3125) * 100), '×' + num(x), x > 9 ? 'bad' : 'o') + verdict(x <= 9, 'It has a chance to recover.', 'It was struggling. Now it cannot come back.') + say('The bar is on a log scale. Worst case: every call fails.'); } },
  window: { title: 'Limit: 100 per minute', init: { g: 2 }, ui: [range('g', 'Seconds between two bursts of 100', 1, 90, 1)],
    out: s => { const first = 59, second = first + s.g, fixed = Math.floor(second / 60) > 0 ? 200 : 100, slide = s.g >= 60 ? 200 : 100; return rows([['First burst, at 11:59:59', '100 allowed', 'good'], [`Second burst, ${s.g} s later`, '']]) + bar('Fixed window lets through', fixed / 2, fixed, fixed > 100 && s.g < 60 ? 'bad' : 'g') + bar('Sliding window lets through', slide / 2, slide, 'g') + verdict(s.g >= 60 || fixed === 100, 'Both are right. A minute has passed.', `The fixed window allowed 200 requests within ${s.g} s.`); } },
  nines: { title: 'Chains and copies', init: { a: 3, n: 5, c: 1 }, ui: [range('a', 'Each part works', 0, 4, 1, v => ['99%', '99.5%', '99.8%', '99.9%', '99.99%'][v]), range('n', 'Parts in a row', 1, 20, 1), range('c', 'Copies of each part', 1, 3, 1)],
    out: s => { const a = [.99, .995, .998, .999, .9999][s.a], one = 1 - (1 - a) ** s.c, all = one ** s.n; return figs([['Whole system', pct(all, all > .9999 ? 5 : 2), all > .999 ? 'g' : all > .99 ? 'y' : 'bad'], ['Down per year', downtime(1 - all), all > .999 ? 'g' : 'bad'], ['One part alone', downtime(1 - a)]]) + say(s.c > 1 ? 'This assumes that copies fail independently. A shared bug or power line breaks that.' : 'Every part you depend on takes its share.'); } },
  slo: { title: 'Your error budget', init: { t: 1, e: .5 }, ui: [range('t', 'Target over 30 days', 0, 3, 1, v => ['99%', '99.9%', '99.95%', '99.99%'][v]), range('e', 'Requests failing now', .05, 10, .05, v => num(v, 2) + '%')],
    out: s => { const b = [1, .1, .05, .01][s.t], burn = s.e / b, d = 30 / burn; return figs([['Budget, as full downtime', num(43200 * b / 100, b < .1 ? 1 : 0) + ' min'], ['Burn rate', '×' + num(burn, 1), burn > 10 ? 'bad' : burn > 1 ? 'o' : 'g'], ['Budget gone in', d >= 30 ? 'not this month' : d >= 1 ? num(d, 1) + ' days' : num(d * 24, 1) + ' h', d < 3 ? 'bad' : '']]) + say(burn > 10 ? 'Wake someone up.' : burn > 1 ? 'Open a ticket. It is not an emergency, but it cannot go on.' : 'Within budget. Ship something.', burn > 10 ? 'bad' : burn > 1 ? 'warn' : 'good'); } },
  leaselen: { title: 'How long should the lease be?', init: { l: 10, p: 12 }, ui: [range('l', 'Lease', 3, 90, 1, secs), range('p', 'Longest pause of a healthy server', 0, 40, 1, v => num(v) + ' s')],
    out: s => { const safe = s.l * 2 / 3; return bar('Longest wait after a crash', s.l / .9, secs(s.l), s.l < 30 ? 'g' : 'o') + bar('Pause that it survives', safe / .9, secs(safe), s.p < safe ? 'g' : 'bad') + (s.p >= safe ? say('A healthy server loses its lease during a pause.', 'bad') : verdict(s.l < 30, 'It survives the pause, and the change is quick.', 'Safe, but after a crash nobody writes for a long time.')) + '<p class="lbl">Renewed after a third of the time.</p>'; } },
  fencewrite: { title: 'A freezes, then writes', init: { p: 30, f: false }, ui: [range('p', 'A is frozen for', 0, 60, 5, v => num(v) + ' s'), toggle('f', 'The storage checks the number')],
    out: s => { const late = s.p >= 20; return rows([['0 s', 'A gets number 33, for 20 s'], ...(late ? [['20 s', 'B gets number 34 and writes']] : []), [`${s.p} s`, !late ? 'A writes with 33, and still holds the lease' : s.f ? 'A writes with 33, refused: 34 was here' : 'A writes over the plan of B', late && !s.f ? 'bad' : 'good']]) + verdict(!late || s.f, 'The newest plan stays.', 'Stations show the old plan.'); } }
});
}
