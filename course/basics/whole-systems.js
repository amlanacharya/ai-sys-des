courseText('basics/whole-systems', () => {/*
@shortener | Design a URL shortener | tag | green | Whole systems
A tiny product that asks every big question once.
level: basic
metrics: Links per second / Code length / Redirect takes / Clicks counted
learn: Size it>2; Make short codes>3; Serve redirects fast>4; Count clicks without slowing down>5
legend: req=visit, job=new link, res=redirect, data=event
nodes:
u 0,0 phone - visitor | Taps a short link.
m 0,2 laptop - marketer | Creates links for a campaign.
app 1,1 blue server Link service~two calls | Create a link, or follow one.
c 2,0 green clock Cache~hot links | A few links get most of the clicks.
db 3,1 cylb - links | Code, long address, owner, expiry.
id 2,2 orange key ID ranges~no clashes | Hands out blocks of numbers to servers.
q 4,0 cyl - click stream | Every click as an event.
an 5,1 blue chart Counter~by minute | Adds up clicks for the reports.
edges: u<>app m<>app app<>c app<>id c<>db app<>db/A:2-2 c>q/B id>db:3- q>an
== The brief | Problem | Long in, short out
Two functions: make a short link, and send visitors to the long address. The questions behind them: how short, how fast, how many, and what if two people get the same code?
* Key idea: links are created once and followed for years. This is a read system.
add: u m app
flows: job:m>app req:u>app@0.8 res:app>u@1.7
set: 0=? 1=? 2=? 3=no!
== Size it | Numbers | Forty writes, four thousand reads
100M new links a month is about **40 a second**. With 100 clicks each, that is **4,000 redirects a second**.
500 bytes per link × 100M × 12 months × 5 years is 3 TB. One database with replicas is enough.
* In an interview: this result lets you say no to sharding, with a reason.
assume: The volumes are assumptions.
add: db
flows: job:m>app>db req:u>app>db@0.6 res:db>app>u@2.8
set: 0=40 new, 4,000 read
== Codes | Technique | Seven characters for 3.5 trillion links
Use letters and digits: 62 possible characters. **Seven of them give 3.5 trillion codes.**
**Hash the address** and cut it: simple, but two links can clash, so you must check. **Count up** and write the number in base 62: no clashes, but codes can be guessed.
A common choice is to give each server a **block of numbers** and to mix them up before showing them.
* Try it: how long until the codes run out?
+ ID ranges in base 62
add: id
chips: id=1,000 at a time
flows: job:m>app req:app>id@0.9 res:id>app@1.7 res:app>m@2.6
set: 1=7 characters+
lab: codes
see: shard-2=One home for each key
== Redirect | Solution | A redirect must feel like nothing
A few links get most of the clicks, so a **cache** answers nearly all of them. Put it in several regions, since the visitor still has a second page to load.
**301** means moved permanently: browsers may remember it and skip you next time. **302** means temporary: every click comes back to you.
* Trade-off: 301 is faster, 302 lets you count clicks and change the target.
+ Cache for popular links
~ 302, so that clicks can be counted
add: c
chips: c=99% of clicks
flows: req:u>app>c res:c>app>u@1.7 req:u>app>c@3 
set: 2=a few ms+
== Count | Failure | Counting made the redirect slow
Adding 1 to a row for each click is fine until a link goes viral. Then thousands of updates fight for **one row**, and redirects wait.
Send each click to a **stream** and answer at once. A counter adds them up every minute.
Expect abuse too: check new links against lists of harmful sites, and limit how many a user can create.
* Good to know: store the raw clicks for a while. Someone will ask for "clicks by city" later.
+ Click stream and counter
+ Abuse checks and rate limits
add: q an
flows: req:u>app>c res:c>app>u@1.7 data:c>q@1.9 data:q>an@4
set: 3=a minute later+
== Recap | Recap | Small system, honest numbers
Count first, create codes without clashes, cache the reads, and count clicks on the side.
* One line: one write, a hundred reads, and nothing slow between the visitor and the page.
flows: job:m>app req:app>id@0.9 req:u>app>c@0.4 res:c>app>u@2.1 data:c>q@2.3 data:q>an@4.3
?? You use 301 redirects and the click counts are too low. Why? | The counter loses events when it is busy | *Browsers remember the redirect and skip you | The short code is stored with the wrong target | 301 is permanent, so the browser may go straight to the target next time. Use 302 if you need to see every click.
?? Counting each click in one database row slows the redirect. What do you do? | Count only every tenth click in the row | *Send the click to a stream, and count later | Give the row its own database server | The visitor needs the address, not the count. Do the slow part after the redirect.
@feed | Design a news feed | rank | orange | Whole systems
Your friends post, you open the app, and it is already there.
level: intermediate
metrics: Open the feed / A post costs / Famous people / Order
learn: Pull or push>2; Build feeds ahead>3; Treat famous people differently>4; Rank and page>5
legend: req=open feed, job=post, data=copy, res=feed
nodes:
au 0,0 phone - author | Posts a photo.
rd 4,0 phone - reader | Opens the app twenty times a day.
ps 1,1 blue server Post service~save once | Stores the post.
db 0,2 cylb - posts | Each post once.
fo 2,2 orange split Fan-out~to followers | Adds the post ID to each follower's feed.
fd 3,1 green clock Feeds~ready lists | A list of post IDs for each reader.
gr 1,3 cyl - who follows whom | The follower lists.
rk 2,0 pink rank Rank + mix~at read time | Adds famous people's posts, then sorts.
edges: au>ps ps>db ps>fo gr>fo fo>fd fd<>rd rk>fd ps>rk
== The brief | Problem | Reading is the hot path
A user follows 300 people and opens the app 20 times a day. They post perhaps once a week. The feed must open at once, every time.
* Key idea: reads outnumber writes by hundreds to one. Do the work when someone posts, not when someone reads.
assume: The usage numbers are assumptions.
add: au ps db
flows: job:au>ps job:ps>db@0.9
set: 0=? 1=one write 2=- 3=newest first
== Pull | Trade-off | Ask 300 friends each time
**Pull**: when the reader opens the app, fetch the latest posts of all 300 people and merge them. A post is one cheap write, but each read is 300 lookups.
**Push**: when someone posts, copy the post ID into every follower's list. Reads become one lookup.
* Try it: compare the work for normal and for famous authors.
assume: The lab assumes that each follower opens the feed 20 times a day and follows 300 people.
chips: ps=pull or push?
flows: job:au>ps job:ps>db@0.9
set: 0=300 lookups!
lab: fanout2
== Push | Solution | The feed is already waiting
Save the post once. A background job then finds the followers and adds the **ID** to their feeds in memory. The reader gets a ready list.
Store IDs, not copies of the post. Then an edit or a delete works everywhere.
* Good to know: skip people who have not opened the app for a month. Build their feed when they come back.
+ Fan-out job
+ Ready feed for each reader
see: queue-1=Message queues
add: gr fo fd rd
flows: job:au>ps data:ps>fo@0.9 data:gr>fo@1 data:fo>fd@1.9 res:fd>rd@2.9
set: 0=one lookup+ 1=one write per follower
== Famous | Failure | One post, 90 million writes
A star with 90 million followers posts. The fan-out job runs for minutes, and replies appear in some feeds before the post itself.
Do both. **Push** for normal people. For the famous, **pull**: mix their latest posts in when the feed is read. There are few of them, so it is cheap.
* Key idea: the average case and the extreme case may need different designs.
+ Famous authors are mixed in at read time
add: rk
assume: 90 million followers is an example.
chips: rk=+ famous
flows: job:au>ps data:ps>rk@0.9 data:rk>fd@1.8 res:fd>rd@2.8
set: 1=at most ~10,000 writes+ 2=mixed in at read+
== Rank, page | Technique | New posts push everything down
Newest first is easy. Most products **rank** by how likely you are to care, on a few hundred candidates.
For the next page, do not say "skip 20": new posts have shifted the list, so people see repeats. Send a **cursor**: "older than this post".
* Good to know: give the ranking a time limit. If it is late, show newest first.
+ Ranking with a time limit
+ Cursor instead of page numbers
see: recs-1=Recommendations
chips: fd=older than #812
flows: req:rd>fd data:rk>fd@0.3 res:fd>rd@1.4
set: 3=ranked, stable+
== Recap | Recap | Push for most, pull for the few
Save once, push IDs to normal followers, mix in the famous when reading, rank quickly and page with a cursor.
* One line: do the work where it is rare.
flows: job:au>ps data:ps>fo>fd@0.9 data:ps>rk>fd@1.1 res:fd>rd@3
?? Why store post IDs in the feeds, and not the posts? | *An edit or delete then applies in one place | A list of IDs can be sorted much faster | A post is too long to fit in a cache | With copies, a deleted post would live on in millions of feeds. With IDs, there is one post to change.
?? A star with 90 million followers posts. How do you avoid 90 million writes? | Write to the feeds over a full day | *Readers fetch the star's posts when they open the feed | Show the post only to the followers who are active now | Push for normal accounts and pull for the few huge ones. Then no single post causes a flood.
@chat | Design a chat app | chat | blue | Whole systems
Every message arrives, in order, once. Even in a tunnel.
level: intermediate
metrics: Sent means / Offline phone / Order / Duplicates
learn: Save before you confirm>2; Reach the right phone>3; Catch up after offline>4; Order and duplicates>5
legend: req=message, res=delivery, data=save, ctl=confirm, alt=push alert, bad=lost
nodes:
a 0,0 phone - Meera | Sends "I am at gate 4".
b 4,0 phone - Dev | In a tunnel, back in two minutes.
g1 1,1 orange gate Gateway~open line | Holds Meera's connection.
ms 2,0 blue server Message service~numbers it | Gives each message its place in the chat.
db 3,-1 cylb - messages | Stored by chat, in order.
g2 3,1 orange gate Gateway~open line | Holds Dev's connection, if he has one.
pn 4,2 pink bell Push alert~APNs, FCM | Wakes a phone that is not connected.
edges: a<>g1 g1<>ms ms<>db ms<>g2 g2<>b g2>pn pn>b/B
== The brief | Problem | "Did you get my message?"
Chat looks simple: send text, show text. People then expect it to be instant, never lost, in order, and the same on all their devices.
* Key idea: the network will drop, repeat and reorder. The app must look as if it never does.
add: a g1 ms g2 b
flows: req:a>g1>ms res:ms>g2>b@1.9
set: 0=left the phone! 1=misses it! 2=as it arrives! 3=shown twice!
== Save first | Solution | One tick means it is safe
The service **stores the message first**, then confirms. Only then does Meera see the tick. If the server crashes before that, her phone knows and sends it again.
Store by **chat ID**, sorted by number. "The last 50 messages" is then one read.
**Trade-off:** Saving before the tick makes each message a few milliseconds slower. A tick before saving feels faster, and can lie. Here nobody notices the milliseconds, and everybody notices a lost message.
* Good to know: chats are written once and read mostly at the end. Old messages can move to cheaper storage.
+ Message store, sorted by chat
add: db
flows: req:a>g1>ms data:ms>db@1.8 ctl:ms>g1>a@4
set: 0=stored+
== Deliver | Technique | Which of 200 servers holds Dev?
Each phone has an open connection to one gateway. A small **directory** knows which user is on which one, and the service sends the message there.
In a group, repeat this for each member who is online.
* Good to know: connections move all the time. If the directory is wrong, the message is still safe in the store.
+ Directory of open connections
see: realtime-4=Finding the right gateway
chips: g2=Dev is here
flows: req:a>g1>ms res:ms>g2>b@2
== Offline | Failure | Dev was in a tunnel
He has no connection, so a **push alert** goes to his phone. It is only a hint. Do not rely on it to carry the message.
When he is back, his phone says: "**my last message was number 41**". The server sends everything after it. The same trick works for his laptop.
* Good to know: this one rule, "give me everything after N", covers lost messages, new devices and server crashes.
+ Push alerts
+ Catch up from the last number
add: pn
chips: g2=after 41
flows: alt:g2>pn>b req:b>g2@2.8 data:db>ms>g2@3.7 res:g2>b@5.5
set: 1=catches up+
== Order | Technique | Numbers from the server, IDs from the phone
Phone clocks are wrong, so the server gives each message the **next number in its chat**. Everyone sorts by it.
If the tick is lost, the phone sends again. It uses the **same ID** it made the first time, so the server recognises the repeat.
* Try it: break the network and switch the two protections on.
+ Number per chat
+ ID made by the phone
chips: ms=#42
flows: req:a>g1>ms bad:g1>a@2 req:a>g1>ms@3 ctl:ms>g1>a@5
set: 2=same for everyone+ 3=recognised+
lab: chatsim
== Recap | Recap | Store, number, deliver, catch up
Save before the tick, number each chat, send to whoever is connected, and let the others ask for what they missed.
* One line: the store is the truth, and connections are only a shortcut.
see: support-1=A support desk with agents
flows: req:a>g1>ms data:ms>db@1.8 ctl:ms>g1>a@4 res:ms>g2>b@4.2
?? A message appears twice after a bad connection. What was missing? | A gateway that answers faster | *An ID made by the sending phone | A second database for the messages | The phone sent it again because the confirmation was lost. With the same ID, the server sees that it already has this message.
?? Two phones disagree about the order of messages. What sets the order? | The clock of the phone that sent it | *A number the server gives in each chat | The time at which each phone received it | Phone clocks are wrong, and arrival differs. One counter per chat gives everyone the same order.
@pay | Design a payment system | card | pink | Whole systems
Charge once, never twice, and be able to prove it.
level: advanced
metrics: Tap twice / Provider silent / Books balance / Mismatch found
learn: Name every state>2; Make a retry harmless>3; Handle "I do not know">4; Keep a ledger that balances>5
legend: req=payment, res=result, data=entry, bad=no answer, ctl=check
nodes:
u 0,0 phone - buyer | Taps "Pay", twice, because it is slow.
api 1,1 blue server Payment API~states | Moves each payment from state to state.
key 0,2 green key Key store~seen before? | Remembers the result for each request key.
pv 2,0 yellow cloud Card provider~bank network | Another company's system. Sometimes silent.
led 2,2 cylb - ledger | Two entries for each movement. Never edited.
rec 3,1 green scale Reconcile~every night | Compares our ledger with the provider's file.
ops 4,2 laptop - finance | Looks at what does not match.
edges: u<>api api<>key api<>pv api>led pv>rec led>rec rec>ops
== The brief | Problem | The button was slow, so she tapped again
A buyer taps "Pay". Nothing happens. She taps again, and is charged twice. She calls her bank, and you lose the money and her trust.
* Key idea: speed is nice, correct is required. In payments you must know what happened to every single request.
add: u api pv
flows: req:u>api>pv req:u>api>pv@0.8
set: 0=two charges! 1=guess! 2=- 3=by the customer!
== States | Solution | A payment is a small machine
Created, sent, confirmed, failed, refunded. Write the **state before each step**, so that after a crash you know where you were.
Allow only valid moves. A failed payment cannot become refunded.
* Good to know: do not store card numbers. Let the provider keep them and give you a token. That removes most of the compliance work.
+ State saved before each step
chips: api=created > sent
flows: req:u>api>pv res:pv>api>u@2
== Same key | Technique | The second tap is the same tap
The app creates a **key for this purchase**, not for this tap. It sends the same key each time it tries.
The server looks it up. Known key: return the **saved result** and do nothing else. Stripe works this way and keeps keys for at least 24 hours.
* Try it: tap "Pay" with a bad network, with and without the key.
+ Idempotency key for each purchase
add: key
chips: api=key a91f: paid
flows: req:u>api data:api>key@0.9 req:api>pv@1.8 req:u>api@3 data:key>api@4 res:api>u@4.9
set: 0=one charge+
lab: pay
== Silence | Failure | No answer is not a "no"
You sent the charge and the line went dead. Did it work? You **do not know**, and both guesses are expensive.
Mark it as **pending**. Ask the provider with the same key, and listen for its webhook. Tell the buyer: "we are checking".
**Trade-off:** Waiting for certainty annoys the buyer, and guessing costs money. Choose the waiting, because a second charge costs more than a slow page.
* Good to know: webhooks arrive late, twice or in the wrong order. Treat each one as a hint to look up the current state.
+ Pending state and status checks
chips: api=pending
flows: req:api>pv bad:pv>api@1 ctl:api>pv@2.6 res:pv>api>u@3.6
set: 1=pending, then checked+
== Ledger | Solution | Money moves, it never appears
Do not store a balance that you overwrite. Write **two entries for each movement**: minus 500 here, plus 500 there. The sum is always zero.
Never edit an entry. A mistake is corrected with a new one. Every night, **compare the ledger with the provider's file** and send differences to a person.
* Good to know: store money as whole paise or cents. Floating point numbers lose fractions.
+ Double-entry ledger
+ Nightly reconciliation
add: led rec ops
chips: led=sum = 0
flows: data:api>led data:pv>rec@1 data:led>rec@1.2 ctl:rec>ops@2.3
set: 2=always zero+ 3=the next morning+
== Recap | Recap | States, keys, patience, ledger
Save the state, recognise repeats, treat silence as unknown, and let the ledger prove it.
* One line: the network may repeat anything, so make repeating safe.
see: fraud-1=Fraud detection
flows: req:u>api data:api>key@0.9 req:api>pv@1.8 res:pv>api>u@2.8 data:api>led@3.8 data:led>rec@4.8
?? The provider times out. What do you tell the buyer? | *"We are checking your payment" | "Payment failed, please try again" | "Payment successful, thank you" | A timeout means that you do not know. If you say it failed, she pays again. Check the status first, then tell her.
?? How do you find a payment that the provider has and you do not? | Ask buyers to report missing orders | *Compare your ledger with the provider's file each day | Add up your own ledger once more | Your own books can agree with themselves and still be wrong. Only the other side shows the gap.
*/});

// Labs
{
const payTap = s => {
  const n = s.n + 1, lost = s.net && n === 1, seen = s.key && s.n > 0;
  return { ...s, n, charged: s.charged + (seen ? 0 : 1), log: [...s.log, [`Tap ${n}`, seen ? 'key known, saved result returned' : lost ? 'charged, but the reply is lost' : 'charged, reply received', seen ? 'good' : lost ? 'warn' : s.n ? 'bad' : 'good']].slice(-4) };
};

Object.assign(LABS, {
  codes: { title: 'When do the codes run out?', init: { n: 7, m: 100 }, ui: [range('n', 'Characters', 3, 9, 1), range('m', 'New links per month', 10, 1000, 10, v => v + 'M')],
    out: s => { const c = 62 ** s.n, y = c / (s.m * 1e6 * 12); return figs([['Possible codes', short(c), 'l'], ['They last', y < 1 ? num(y * 365, 1) + ' days' : num(y) + ' years', y < 10 ? 'bad' : 'g']]) + say(`Example: ${'k7Qz2bXm9'.slice(0, s.n)}. Each extra character gives 62 times more.`); } },
  fanout2: { title: 'Work for one post', init: { f: 3 }, ui: [range('f', 'Followers', 1, 8, 1, v => short(10 ** v))],
    out: s => { const f = 10 ** s.f; return bar('Push: writes when posting', s.f / 8 * 100, short(f), s.f > 5 ? 'bad' : 'g') + bar('Pull: extra writes', 1, '1', 'g') + figs([['Push takes, at 100K writes/s', secs(f / 1e5), s.f > 5 ? 'bad' : 'g'], ['Pull: lookups per day by these followers', short(f * 20 * 300), 'o'], ['Push: lookups per day', short(f * 20), 'g']]) + say(s.f > 5 ? 'Too many writes for one post. Mix this author in at read time.' : 'Push it. A few writes now save many lookups later.', s.f > 5 ? 'warn' : 'good') + say('Bars are on a log scale.'); } },
  chatsim: { title: 'Meera sends three messages', init: { num: false, id: false }, ui: [toggle('num', 'Server numbers each message'), toggle('id', 'Phone gives each message an ID')],
    out: s => { const m = [['Gate 4', 1], ['Bring the tickets', 2], ['Hurry!', 3]], got = [m[0], m[2], m[1], ...(s.id ? [] : [m[1]])], show = s.num ? [...got].sort((a, b) => a[1] - b[1]) : got; return `<p class="lbl">The network repeats message 2 and delivers it late. Dev sees:</p>` + rows(show.map((x, i) => [x[0], show.findIndex(y => y[1] === x[1]) < i ? 'shown twice' : !s.num && i === 1 ? 'too early' : '', show.findIndex(y => y[1] === x[1]) < i || !s.num && i === 1 ? 'bad' : 'good'])) + verdict(s.num && s.id, 'In order, once each. Dev never knows.', !s.num && !s.id ? 'Wrong order, and one twice.' : s.num ? 'The order is right, but one appears twice.' : 'No repeats, but "Hurry!" comes too early.'); } },
  pay: { title: 'Pay 500', init: { key: false, net: true, n: 0, charged: 0, log: [] }, ui: [act(['tap', 'Pay'], ['reset', 'Start over']), toggle('key', 'Same key for each try'), toggle('net', 'First reply gets lost')],
    acts: { tap: payTap, reset: s => ({ ...s, n: 0, charged: 0, log: [] }) },
    out: s => (s.log.length ? rows(s.log) : say('Tap "Pay" twice, as an impatient buyer would.')) + figs([['Charged', num(s.charged * 500), s.charged > 1 ? 'bad' : s.charged ? 'g' : ''], ['Taps', s.n]]) + (s.n > 1 ? verdict(s.charged === 1, 'Tapped more than once, charged once.', 'She pays more than once and calls her bank.') : '') }
});
}
