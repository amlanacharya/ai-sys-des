courseText('basics/messaging', () => {/*
@queue | Message queues | list | green | Messaging
Accept the work now, do it soon, and never lose it.
level: intermediate
metrics: Upload replies in / Spike / Worker crashes / Bad message
learn: Decouple asking from doing>2; Absorb a burst>3; Deliver at least once>4; Set poison messages aside>5
legend: req=request, job=job, res=accepted, bad=failed, ctl=done
nodes:
u 0,0 phone - sellers | Upload product videos.
api 1,1 blue server API~says "got it" | Stores the file, adds a job and replies at once.
q 2,0 cylb - job queue | Keeps jobs safe until a worker confirms them.
w1 3,1 orange gear Worker 1~resizes video | Takes a job, does it, confirms it.
w2 4,0 orange gear Worker 2~resizes video | More workers, more throughput.
dl 2,2 pink bell Dead letters~needs a look | Jobs that failed several times.
edges: u<>api api>q q<>w1 q>w2/B w1>dl
== The brief | Problem | The upload works, then the page spins for a minute
A seller uploads a video. The server converts it while the browser waits. At 60 seconds the connection times out, the seller tries again, and the work starts twice.
* Key idea: the user needs to know that you have the video. They do not need to watch you convert it.
assume: The marketplace is illustrative.
add: u api
flows: req:u>api bad:api>u@2
set: 0=60 s! 1=falls over! 2=work is lost! 3=-
== Decouple | Solution | Take a ticket
The API saves the file, puts a **job in a queue** and answers in milliseconds. **Workers** take jobs when they are free.
Now each side can fail, deploy and scale on its own.
* Trade-off: the result comes later. The page has to show "processing", and tell the user when it is done.
+ Queue and worker
add: q w1
flows: req:u>api job:api>q@0.9 res:api>u@1 job:q>w1@2
set: 0=under 100 ms+
== Burst | Numbers | The queue is a shock absorber
At the start of a sale, 500 jobs arrive each minute, and the workers finish 200. The queue grows, and **nothing is lost**. Afterwards it drains.
Watch the **age of the oldest job**, not only the length. That is how long people really wait.
* Try it: size the workers so that the queue is empty before the next sale.
+ More workers when the queue grows
add: w2
chips: q=3,000 waiting
flows: job:api>q job:api>q@0.15 job:api>q@0.3 job:q>w1@0.8 job:q>w2@1
set: 1=waits in line+
lab: queue
== Twice | Failure | Done, but it forgot to say so
A worker takes a job, finishes it, and crashes before confirming. The queue thinks it was lost and gives it to someone else. This is **at-least-once** delivery, and it is the normal case.
So make the work **idempotent**: doing it twice gives the same result as once. Check the job ID before you act.
* Good to know: the queue hides a job while a worker has it. If that time is shorter than the work, two workers do the same job.
+ Confirm after the work, not before
+ Skip job IDs that are already done
chips: w1=job 88 again?
flows: job:q>w1 bad:w1>q@1.2 job:q>w2@2.4
set: 2=done again, safely+
== Poison | Failure | One broken file blocks the line
A damaged video crashes every worker that touches it. It goes back in the queue, and crashes the next one, for ever.
After a few attempts, move it to a **dead letter queue**. The others continue, and a person looks at it.
* Good to know: put an alert on the dead letter queue. Without one it is only a quiet place to lose data.
+ Dead letter queue after five tries
add: dl
chips: dl=1 broken file
flows: job:q>w1 bad:w1>dl@1.2 job:q>w2@0.5
set: 3=set aside+
== Recap | Recap | Accept, queue, confirm, set aside
Reply fast, let a queue hold the rest, expect each job twice, and give the broken ones their own place.
* One line: a queue turns overload into waiting.
see: image-3=Image generation jobs
flows: req:u>api job:api>q@0.9 res:api>u@1 job:q>w1@2 job:q>w2@2.2 ctl:w1>q@3.4
?? A customer was emailed twice by a queue worker. What is the right fix? | Give the worker a faster machine | *Record the sent job IDs and skip repeats | Remove the job before the work starts | At-least-once delivery will repeat jobs now and then. Make a repeat harmless, instead of hoping it never happens.
?? One broken file makes a worker crash again and again. What should happen to it? | Try it again until it works | *After a few tries, move it to a separate queue | Delete it, so that the others can go on | The line must move on, and somebody must see the file. A dead letter queue does both.
@stream | Event streams | wave | blue | Messaging
A log of everything that happened, that anyone can read, again and again.
level: intermediate
metrics: New consumer / Order of events / Reads in parallel / Fix a bug
learn: A log, not a queue>2; Keep related events in order>3; Share the work>4; Rewind and replay>5
legend: req=event, data=read, ctl=replay, job=write
nodes:
sh 0,1 laptop - order service | Writes "order placed" and moves on.
p1 1,0 orange wave Partition 1~ordered | An append-only list of events.
p2 1,2 orange wave Partition 2~ordered | Another one. Each has its own order.
em 3,0 blue mail Email~own position | Reads at its own speed.
st 2,1 blue cart Stock~own position | Reads the same events independently.
an 3,2 blue chart Analytics~can be late | Joined a year later and read from the beginning.
edges: sh>p1 sh>p2 p1>em/B p1>st p2>st p2>an/A
== The brief | Problem | Placing an order calls seven services
Checkout calls email, stock, analytics, loyalty, fraud and two more. If one is slow, checkout is slow. To add an eighth, you must change checkout.
* Key idea: checkout should state a fact, "order placed", and not care who is interested.
assume: The shop is illustrative.
add: sh p1
flows: req:sh>p1
set: 0=change the producer! 1=- 2=- 3=data is gone!
== Log | Concept | Reading does not remove it
In a queue, a job disappears when it is done. In a **stream**, events are appended to a log and stay for days, or for ever.
Each consumer keeps its own **offset**, a bookmark. Email may be up to date while analytics is an hour behind.
* Good to know: a queue is for tasks that need doing once. A stream is for facts that many want to know.
+ Log with independent readers
add: em
flows: req:sh>p1 data:p1>em@1 data:p1>em@1.4
set: 0=just starts reading+
== Order | Trade-off | Ordered, but only within a partition
A log is split into **partitions** so that many machines can share it. Order is guaranteed **inside one partition** only.
So choose the key well. With the order ID as key, "placed", "paid" and "shipped" stay in line. With no key, "shipped" may be read first.
* Good to know: do not ask for a total order of everything. It forces you back to one partition and one reader.
+ Order ID as partition key
add: p2 st
chips: p1=order 7: 1, 2, 3
flows: req:sh>p1 req:sh>p2@0.3 data:p2>st@2
set: 1=per order+
== Groups | Numbers | More readers than partitions sit idle
Consumers in one **group** share the partitions. Each partition is read by exactly one of them, so **partitions limit how far you can scale**.
A different group gets all the events again, with its own offsets.
* Try it: add consumers beyond the number of partitions.
~ Enough partitions for the busiest consumer
chips: st=2 readers
flows: data:p2>st data:p2>st@0.3 data:p1>em@0.2
set: 2=one per partition
lab: partitions
== Replay | Solution | Fix the bug, rewind, run it again
Stock levels were wrong for a week because of a bug. With calls or a queue, those events are gone.
With a log, fix the code, **move the offset back** a week and process it again. A new team can also start from the first event.
* Good to know: a replay must not send last week's emails again. Separate "update my data" from "do something in the world".
+ Replay from any point
add: an
chips: st=back 7 days
flows: ctl:p2>st ctl:p2>st@0.3 data:p2>an@0.6
set: 3=rewind+
== Recap | Recap | Facts in order, readers on their own
Producers write facts, partitions keep related ones in order, and each reader has its own bookmark.
* One line: a stream decouples systems in time, and lets you read the past again.
see: recs-5=Live signals for recommendations
flows: req:sh>p1 req:sh>p2@0.3 data:p1>em@1 data:p2>st@2 data:p2>an@2.2
?? A topic has 4 partitions, and a group has 6 consumers. What happens? | All six of them share the work | *Two of the consumers sit idle | Two of the partitions are read twice | Each partition goes to one consumer in the group. Add partitions if you need all six.
?? A bug gave last week's totals wrong. What can a stream do that a queue cannot? | Send each event faster the second time | *Read last week's events again, with the fix | Fix the totals without any new code | Reading does not remove events. Move the offset back and run the corrected code.
@outbox | The outbox | mail | orange | Messaging
Change your data and tell others about it, without losing one of the two.
level: advanced
metrics: Crash in between / Same message twice / Sender stands still / Who else can listen
learn: Why two writes drift apart>2; Save the message with the data>3; Send it at least once>4; Choose how to read the outbox>5; Keep it small and in order>6
legend: req=request, data=saved row, job=message, bad=lost, ctl=mark as sent, res=reply
nodes:
m 0,0 phone - new member | Joins a gym and walks to the door.
api 1,1 blue server Sign-up~one transaction | Saves the member and the message together.
db 2,2 cyl - members | The database of the gym.
ob 2,0 yellow list Outbox~same database | A table with messages that still have to go out.
rel 3,1 green loop Relay~sends, then marks | Reads the outbox and passes each message on.
br 4,0 cylb - broker | Keeps messages until they are read.
door 5,1 pink key Door system~remembers IDs | Opens for members. It belongs to another company.
edges: m<>api api>db api>br:1-2 api>ob:3- ob<>rel:3- db>rel:5-5 rel>br:3- br>door
== The brief | Problem | She paid, and the door stays shut
A gym saves each new member in its database. Then it sends a message to the door system. Most days both happen. A few times a month a member stands outside, and nothing in the logs looks wrong.
* Key idea: one change, two systems. Between the two there is always a moment in which the program can stop.
assume: The gym and its numbers are illustrative.
add: m api db br door
flows: req:m>api data:api>db@0.9 job:api>br@1.8 job:br>door@2.8
set: 0=member locked out! 1=- 2=- 3=one receiver
== Two writes | Failure | Both orders are wrong
**Save first, then send:** a crash in between, and the member exists but nobody is told. **Send first, then save:** the save fails, and the door opens for somebody who is not a member.
A transaction does not help. It covers **one** database, and the broker is not part of it. This mistake is called a **dual write**.
* Good to know: two-phase commit can join two systems, but both must support it, and both wait when one is down. Many brokers do not offer it.
chips: api=stops here
flows: req:m>api data:api>db@0.9 bad:api>br@1.8
see: transact-1=What a transaction covers
== Outbox | Solution | Write the message down next to the data
Put the message into a table of the **same database**, in the **same transaction** as the member. This table is the **outbox**. Now both are saved, or neither is.
A second program, the **relay**, reads the table and sends. If it stops, the message is still there.
* Try it: stop the program at different moments, in all three designs.
+ Outbox table, saved with the member
+ Relay that sends
add: ob rel
chips: ob=saved together
flows: req:m>api data:api>db@0.9 data:api>ob@0.9 job:ob>rel@2 job:rel>br@2.9
set: 0=message waits+
lab: sendorder
== At least once | Technique | Send, then mark, and expect a repeat
The relay sends a message, waits until the broker confirms, and only then marks it as sent. If it stops in between, it sends again. So nothing is lost, and now and then something comes **twice**.
Each message carries an **ID**. The receiver saves the IDs that it has handled, in the same transaction as its own change, and skips repeats. That list is called an **inbox**.
* Good to know: marking first and sending later would turn a repeat into a loss. A repeat can be noticed, a loss cannot.
+ A fixed ID for each message
+ Receiver skips known IDs
chips: door=ID 71 again, skip
flows: job:ob>rel job:rel>br@0.9 job:br>door@1.8 job:rel>br@2.6 job:br>door@3.5 ctl:rel>ob@4.3
set: 1=skipped+ 3=any number+
see: queue-4=Why queues deliver twice
== Ask or listen | Trade-off | Ask the table, or read the log
The relay can **ask the table** every second: simple, works with any database, but it adds queries and up to a second of delay. Or it can read the **log of the database**, where each change is written anyway. This is **change data capture**: quick, and no extra queries, but one more system to run.
Start by asking. Move to the log when the delay or the load of asking really hurts.
* Good to know: a log reader that stands still forces the database to keep its log. The disk can fill up, and then the sign-up stops too.
chips: rel=ask or listen
flows: job:ob>rel data:db>rel@0.6 job:rel>br@1.6 job:br>door@2.5
== Standstill | Failure | The relay was off all weekend
On Monday 40,000 messages wait. Nobody noticed, because signing up still worked. So watch the **age of the oldest message** that is not sent, and call somebody when it passes a few minutes.
Delete sent rows in small portions, or the table grows for ever. And if several relays share the work, give all messages about **one member** to the same one. Otherwise "left" can arrive before "joined".
* Good to know: give each message a version number of the member. Then the receiver can ignore one that is older than what it knows.
+ Alarm on the age of the oldest message
+ Order for each member, not for all
chips: ob=40,000 wait
flows: data:api>ob job:ob>rel@0.8 job:ob>rel@1 job:ob>rel@1.2 job:rel>br@1.8 job:rel>br@2
set: 2=alarm in minutes+
see: stream-3=Order inside a partition
== Recap | Recap | Save together, send later, skip repeats
One transaction holds the change and the message. A relay sends at least once. The receiver makes a repeat harmless.
* One line: do not write to two systems. Write to one, and let it tell the other.
flows: req:m>api data:api>db@0.9 data:api>ob@0.9 job:ob>rel@2 job:rel>br@2.9 job:br>door@3.8 ctl:rel>ob@4
?? A relay sends a message and stops before it marks it as sent. What happens next? | The message is lost, because it was read | *It is sent again, and the receiver skips it | The broker removes the mark by itself | The row still looks unsent, so it goes out again. The ID lets the receiver notice the repeat.
?? Why does a transaction around "save" and "send" not solve the problem? | It would make each sign-up much too slow | *The broker is not part of that transaction | Messages are too large for a transaction | A database can only undo its own changes. It cannot call a message back from another system.
@realtime | Real-time connections | bell | orange | Messaging
How the server gets a word in, when only the browser may start a conversation.
level: intermediate
metrics: Delay / Requests wasted / Server can push / After a drop
learn: Ask again and again>2; Keep the line open>3; Find the right server>4; Come back after a drop>5
legend: req=ask, res=update, data=publish, bad=lost, ctl=resume
nodes:
u1 0,0 phone - rider | Watches a taxi approach on the map.
u2 0,2 phone - driver | Sends a position every few seconds.
g1 1,1 orange gate Gateway 1~open lines | Holds thousands of open connections.
g2 2,2 orange gate Gateway 2~open lines | Another one. The driver may be connected here.
ps 3,1 green wave Pub/sub~trip 42 | Passes updates between gateways.
db 4,0 cyl - last position | What a client needs after it reconnects.
edges: u1<>g1 u2>g1:1-3 u2>g2/A:4- g1<>ps/B g2>ps ps>db
== The brief | Problem | "Where is my taxi?" every second
In HTTP the browser asks and the server answers. The server cannot call you. But a taxi on a map moves by itself, and the rider wants to see it.
* Key idea: someone has to keep a line open, or keep asking.
assume: The taxi app is illustrative.
add: u1 u2 g1
flows: req:u2>g1 req:u1>g1@0.8
set: 0=when you ask! 1=- 2=no! 3=-
== Polling | Trade-off | Are we there yet?
**Polling**: ask every few seconds. Simple and reliable, but most answers are "nothing new", and updates arrive late.
**Long polling**: ask, and the server waits with its answer until something happens. Fewer empty replies, still plain HTTP.
* Good to know: polling every 30 seconds is a perfectly good design for many screens. Start there.
~ Long polling holds the reply
flows: req:u1>g1 res:g1>u1@0.9 req:u1>g1@2 res:g1>u1@2.9 
set: 0=a few seconds 1=most of them!
== Open line | Solution | One connection, many messages
**Server-sent events** keep one response open and stream updates one way. They reconnect by themselves. Good for feeds, prices and AI answers.
A **WebSocket** is open in both directions. Good for chat, games and shared editing.
* Try it: compare the four ways for the same number of users.
+ A connection that stays open
assume: The lab assumes one real update per user every 20 seconds.
chips: g1=stays open
flows: req:u1>g1 res:g1>u1@1 res:g1>u1@1.5 res:g1>u1@2 res:g1>u1@2.5
set: 0=instant+ 1=none+ 2=yes+
lab: push
== Which one? | Failure | The driver is connected to another server
With one server it is easy. With ten, the driver's update arrives at gateway 2 while the rider is connected to gateway 1.
Let gateways **publish and subscribe** by topic, here the trip. Each one forwards to the people it holds.
* Good to know: open connections are state. A deploy cuts thousands at once, so let them move over slowly.
+ Pub/sub between gateways
add: g2 ps
chips: ps=trip 42
flows: req:u2>g2 data:g2>ps@1.8 data:ps>g1@3.6 res:g1>u1@4.5
== Drop | Failure | The tunnel took 40 seconds of messages
Phones lose the network all the time. When the line drops, updates go nowhere, and the app shows the past as if it were now.
On reconnect, the client says **what it saw last**, and the server sends the rest. Wait a random moment first, or all phones return in the same second.
* Good to know: send a small heartbeat. A dead connection can look open for minutes.
+ Resume from the last seen update
+ Random delay before reconnecting
add: db
chips: g1=since #118
flows: bad:g1>u1 ctl:u1>g1@1.8 data:ps>g1@2.7 res:g1>u1@3.6
set: 3=catches up+
== Recap | Recap | Poll, stream or talk
Pick the simplest one that is fast enough: polling, then server-sent events, then WebSockets. Then plan for many servers and lost signals.
* One line: keeping the line open is easy, coming back after it drops is the design.
see: chatgpt-5=Streaming an LLM answer
flows: req:u2>g2 data:g2>ps@1.8 data:ps>g1@3.6 res:g1>u1@4.5 res:g1>u1@5
?? A page shows live share prices, and users only watch. What fits best? | A WebSocket with messages both ways | *Server-sent events over plain HTTP | A new request every 100 ms | Updates flow one way, from server to browser. Server-sent events do exactly this over plain HTTP and reconnect by themselves.
?? A phone reconnects after a tunnel. How does it get what it missed? | *It sends the ID of the last event it saw | It loads the whole history from the start | It waits for the next message to arrive | The server can then send only what came later. Without that ID it cannot know.
*/});

// Labs
{
// What both sides know after the program stops
const SENT = {
  save: { no: ['Saved', 'Knows her', 'g'], mid: ['Saved', 'Never hears of her', 'bad'], late: ['Saved', 'Knows her', 'g'] },
  send: { no: ['Saved', 'Knows her', 'g'], mid: ['Not there', 'Opens for a stranger', 'bad'], late: ['Saved', 'Knows her', 'g'] },
  box: { no: ['Saved', 'Knows her', 'g'], mid: ['Saved, message waits', 'Knows her after the restart', 'g'], late: ['Saved, sent twice', 'Knows her, skips the repeat', 'g'] }
};

Object.assign(LABS, {
  queue: { title: 'A sale begins', init: { inn: 500, w: 4, m: 10 }, ui: [range('inn', 'Jobs per minute in the rush', 50, 2000, 50), range('w', 'Workers (50 jobs a minute each)', 1, 40, 1), range('m', 'Rush lasts', 5, 60, 5, v => v + ' min')],
    out: s => { const cap = s.w * 50, back = Math.max(0, (s.inn - cap) * s.m), rest = 50, drain = cap > rest ? back / (cap - rest) : Infinity; return bar('Longest line', Math.min(100, back / 200), num(back) + ' jobs', back > 5000 ? 'bad' : back ? 'o' : 'g') + figs([['Longest wait', num(back / cap, 1) + ' min', back / cap > 15 ? 'bad' : ''], ['Empty again after', !back ? 'never full' : drain === Infinity ? 'never' : num(drain) + ' min', drain === Infinity && back ? 'bad' : 'g']]) + say('After the rush, 50 jobs a minute still arrive.'); } },
  partitions: { title: 'One consumer group', init: { p: 4, c: 3 }, ui: [range('p', 'Partitions', 1, 12, 1), range('c', 'Consumers in the group', 1, 12, 1)],
    out: s => rows(Array.from({ length: s.c }, (_, i) => { const own = Array.from({ length: s.p }, (_, k) => k).filter(k => k % s.c === i).map(k => 'P' + (k + 1)); return [`Consumer ${i + 1}`, own.length ? own.join(', ') : 'idle', own.length ? 'good' : 'gone']; })) + verdict(s.c <= s.p, s.p % s.c ? 'Everyone works, but some have more to do.' : 'Evenly shared.', `${s.c - s.p} idle. Only more partitions would help.`) },
  push: { title: 'Four ways to stay up to date', init: { k: 'poll', u: 50, sec: 5 }, ui: [seg('k', 'Method', [['poll', 'Polling'], ['long', 'Long polling'], ['sse', 'Server-sent events'], ['ws', 'WebSocket']]), range('u', 'Users online', 5, 500, 5, v => v + 'K'), range('sec', 'Poll every', 1, 60, 1, v => v + ' s')],
    out: s => { const u = s.u * 1000, r = { poll: u / s.sec, long: u / 20, sse: 0, ws: 0 }[s.k]; return figs([['Requests per second', num(r), r > 2e4 ? 'bad' : 'g'], ['Average delay', s.k === 'poll' ? num(s.sec / 2, 1) + ' s' : 'about 0', s.k === 'poll' && s.sec > 6 ? 'bad' : 'g'], ['Empty answers', s.k === 'poll' ? Math.round(Math.max(0, 1 - s.sec / 20) * 100) + '%' : '0%', s.k === 'poll' ? 'o' : 'g'], ['Open connections', s.k === 'poll' ? 'short' : num(u)]]) + say({ poll: 'Simple, and works everywhere.', long: 'A new request after each update.', sse: 'One way, server to browser. Reconnects by itself.', ws: 'Both directions. You handle reconnecting yourself.' }[s.k]); } },
  sendorder: { title: 'Stop the program here', init: { o: 'save', c: 'mid' }, ui: [seg('o', 'Design', [['save', 'Save, then send'], ['send', 'Send, then save'], ['box', 'Outbox']]), seg('c', 'The program stops', [['no', 'never'], ['mid', 'between the two'], ['late', 'after both, before its last note']])],
    out: s => { const [d, k, t] = SENT[s.o][s.c]; return rows([['Database', d], ['Door system', k, t === 'bad' ? 'bad' : 'good']]) + verdict(t === 'g', 'Both sides agree in the end.', 'The two disagree for ever, and no error appears.'); } }
});
}
