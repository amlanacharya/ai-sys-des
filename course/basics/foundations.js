courseText('basics/foundations', () => {/*
@request | Life of a request | globe | blue | Foundations
A train ticket page takes a second to open. Most of that second is travel.
level: basic
metrics: Finds the server / Connection / Server work / Page opens in
learn: What DNS does>2; Why connecting costs round trips>3; What the server does>4; Which delay to attack first>5
legend: req=request, res=response, ctl=lookup, data=query
nodes:
you 0,0 laptop - traveller | A browser far away from the server.
dns 1,-1 green book DNS~name to IP | Turns a name into an address, and caches the answer.
edge 1,1 orange gate Front door~TLS ends here | Accepts the connection and handles encryption.
app 2,0 blue server App server~builds page | Runs your code for this request.
db 3,1 cyl - database | Holds trains, seats and prices.
near 0,2 orange cloud Nearby edge~10 ms away | A server close to the traveller that keeps warm connections.
edges: you<>dns you<>edge edge<>app app<>db you<>near/B near<>edge
== The brief | Problem | Where did that second go?
A traveller in Delhi opens a ticket site hosted in Virginia. The server needs 50 ms to build the page, yet it takes about a second to appear.
Before you optimise anything, follow one request and write down the time at each hop.
* Key idea: distance is a cost you pay on every round trip. No faster server can remove it.
assume: The site and its timings are illustrative.
add: you edge app db
flows: req:you>edge>app>db res:db>app>edge>you@2.6
set: 0=- 1=- 2=50 ms 3=~1 s!
== DNS | Concept | First, find the address
Computers connect to addresses, not names. **DNS** turns `trains.example` into an IP address.
The answer is cached in the browser, the system and the network, for as long as its TTL allows. So most visits skip this step.
* Trade-off: a long TTL saves lookups, but a change of address then takes that long to reach everyone.
+ DNS lookup, usually cached
add: dns
flows: ctl:you>dns>you
set: 0=cached+
== Connect | Technique | Say hello before you ask
TCP needs **one round trip** to open a connection. TLS 1.3 adds one more, TLS 1.2 adds two. Only then can the browser ask for the page.
Delhi to Virginia is roughly 200 ms there and back, so the greetings alone cost 400 ms.
* Try it: move the server closer, then reuse the connection. Compare both with a faster server.
+ TCP and TLS handshakes
assume: The lab assumes signals at two thirds of light speed, and routes 1.6 times longer than a straight line.
chips: edge=TCP + TLS
flows: ctl:you>edge>you ctl:you>edge>you@1.7 req:you>edge@3.4
set: 1=2 round trips!
lab: rtt
== Serve | Concept | The part you wrote
The app checks who is asking, reads a few rows and builds the response. If it runs ten queries one after another, it pays the database round trip ten times.
Ask once for what you need, or run independent queries together.
* Good to know: the first page is only the start. Scripts, styles and images follow, and most can come from a cache.
~ One query instead of ten
flows: req:edge>app data:app>db>app@0.9 res:app>edge>you@2.7
set: 2=50 ms+
== Shorten it | Solution | Move the greeting closer
Put an **edge server near the user**. Handshakes now take 10 ms, and the edge keeps a warm connection to your origin.
QUIC, used by HTTP/3, combines the transport and TLS handshakes into one round trip.
* Key idea: remove round trips first, shorten them second, speed up the server last.
+ Edge server close to the user
~ Connections are reused
see: cdn-1=CDN
add: near
chips: edge=stays connected
flows: ctl:you>near>you req:you>near>edge>app@1.8 res:app>edge>near>you@4.4
set: 1=10 ms away+ 3=~0.3 s+
== Recap | Recap | Look up, connect, ask, build, return
In an interview, say how many round trips a request needs before you talk about servers.
* One line: latency is round trips times distance, plus the work you do.
flows: ctl:you>dns>you req:you>near>edge>app>db@1.4 res:db>app>edge>near>you@5
?? A page is slow only for users on another continent. What helps most? | A faster database in the same place | *An edge server close to those users | More app servers behind the balancer | If nearby users are fine, the server is fine. The distant ones pay for round trips, and only a shorter trip fixes that.
?? Each request opens a new connection. What do you gain by keeping one open? | *No repeated handshakes, so fewer round trips | A shorter distance between user and server | Less work for the database behind the app | Connecting and agreeing on keys costs round trips before the first byte. A kept connection pays once.
@latency | Latency and throughput | gauge | orange | Foundations
How long one request takes, how many you can serve, and why the two collide.
level: basic
metrics: Average / Slowest 1% / Server load / Users notice
learn: Latency is not throughput>2; Why averages lie>3; Why 90% busy is too busy>4; How fan-out makes slow normal>5
legend: req=request, res=reply, job=waiting, bad=timed out
nodes:
u 0,0 phone - customers | People tapping "Pay" at lunchtime.
q 1,1 green list Queue~waiting line | Requests wait here when every worker is busy.
w1 2,0 blue server Worker 1~50 ms each | Handles one request at a time.
w2 2,2 blue server Worker 2~50 ms each | A second worker doubles the throughput.
agg 3,1 orange split Fan-out~asks 100 | One page that needs answers from a hundred servers.
s1 4,0 yellow server Shard~fast | Usually answers quickly.
s2 4,2 pink server Slow shard~1 in 100 | One slow answer holds up the whole page.
edges: u>q q>w1 q>w2 w1>agg w2>agg agg<>s1 agg<>s2
== The brief | Problem | Average 60 ms, and customers still complain
The dashboard is green: 60 ms on average. Support keeps receiving "it hangs when I pay".
Both are true. An average describes nobody, and busy systems have a long tail of slow requests.
* Key idea: measure what the unlucky users see. They are often your busiest customers.
assume: The payment example is illustrative.
add: u q w1
flows: req:u>q>w1 req:u>q>w1@0.7
set: 0=60 ms+ 1=unknown! 2=- 3=yes!
== Two numbers | Concept | A wider road is not a shorter one
**Latency** is how long one request takes. **Throughput** is how many finish each second. A second worker doubles throughput and does not make a single request faster.
They are linked: requests in progress = arrival rate × time each one stays. At 200 per second and 50 ms, ten are in progress at any moment.
* Good to know: this is Little's law. Use it to size thread pools and connection pools.
+ Second worker
add: w2
flows: req:u>q>w1 req:u>q>w2@0.2 req:u>q>w1@1 req:u>q>w2@1.2
== Percentiles | Technique | Look at the worst one in a hundred
Sort all requests by time. **p50** is the middle one. **p99** is the time that 99% stay under.
If p50 is 40 ms and p99 is 2 s, one request in a hundred is terrible. Someone who makes a hundred requests a day meets it daily.
* Good to know: you cannot average percentiles from ten servers. Combine the raw histograms, then compute the percentile.
~ Watch p99, not the average
chips: w1=p99 = 2 s
flows: req:u>q>w1 req:u>q>w2@0.3 bad:u>q@1.5
set: 0=ignored 1=2 s!
== Busy | Trade-off | The last 10% of capacity costs everything
When a worker is idle, you are served at once. As it gets busier, requests arrive while others are being served, and they **wait**.
At 50% load the total time is twice the work. At 90% it is ten times.
* Try it: push the load from 80% to 95% and watch the waiting time.
assume: The lab uses the simplest queue model: one worker, random arrivals.
chips: q=long wait
flows: job:u>q job:u>q@0.3 job:u>q@0.6 req:q>w1@1 req:q>w2@1.3
set: 2=keep under ~70%+
lab: queueing
== Fan-out | Failure | One in a hundred, a hundred times
A search page asks 100 servers and waits for all. Each is slow only 1% of the time. The chance that at least one is slow is **63%**.
So the rare case for a server is the normal case for a user.
Ways out: send a second copy of a late request and take the first answer, or return without the missing part.
* Try it: change how many servers one page needs.
+ Backup requests for slow answers
add: agg s1 s2
chips: s2=the 1%
flows: req:agg>s1 req:agg>s2@0.1 res:s1>agg@1 bad:s2>agg@2.4
set: 1=backup request+ 3=rarely+
lab: fanp
== Recap | Recap | Measure the tail, leave room
Track p50, p95 and p99. Keep spare capacity. Be careful with pages that depend on many servers.
* One line: throughput needs capacity, and low latency needs some of it to stay idle.
see: inference-4=Batching on GPUs
flows: req:u>q>w1>agg req:u>q>w2>agg@0.3 req:agg>s1@2.8 res:s1>agg@3.7
?? Load rises from 70% to 90% and p99 explodes, but nothing is broken. Why? | The network got slower for everyone | *Requests now wait in a queue | The database lost one of its indexes | Near full load every small burst creates a line, and the line empties slowly. Add capacity or shed work before you reach that point.
?? A page calls 100 services, and each is slow once in 100 calls. What do users notice? | Almost nothing, since 1% is rare | About one slow page in a hundred | *Most pages wait for a slow call | The chance that all 100 are fast is 0.99 to the power of 100, about 37%. So about 63% of pages are slow.
@sizing | Sizing on a napkin | scale | yellow | Foundations
Turn "a photo app for 10 million people" into servers and disks in five minutes.
level: basic
metrics: Requests per second / Storage a year / Bandwidth / One database
learn: From users to requests per second>2; Add up the storage>3; Find the number that hurts>4; Design for the peak>5
legend: req=reads, job=uploads, data=photos
nodes:
u 0,0 phone - 10M users | Daily active users. Everything starts from this number.
api 1,1 blue server API~stateless | Handles uploads and feed requests.
db 2,2 cyl - metadata | Who posted what and when. Small rows.
blob 2,0 cylb - photo storage | The heavy part: the image files.
cdn 1,-1 orange cloud CDN~serves photos | Most views never reach your own servers.
edges: u<>api api<>db api>blob u<>cdn blob>cdn
== The brief | Problem | "It has to scale" is not a number
Asked to design a photo app, many people start drawing boxes. Ten shards, three queues, a cache, and nobody knows if one server would do.
A few multiplications tell you which part is hard. The rest can stay simple.
* Key idea: aim for the right power of ten. 700 or 900 makes no difference, 1,000 or 100,000 does.
add: u api
flows: req:u>api job:u>api@0.6
set: 0=? 1=? 2=? 3=?
== Requests | Numbers | A day is about 100,000 seconds
A day has 86,400 seconds. Round it to 100,000 and the maths fits in your head.
10M users × 50 photo views = 500M views, or about **5,800 a second**. 10M × 0.2 uploads = 2M uploads, or about **23 a second**.
* Good to know: reads outnumber writes 250 to 1 here. That one ratio already says: cache the reads.
assume: The usage numbers are assumptions.
flows: req:u>api req:u>api@0.2 req:u>api@0.4 req:u>api@0.6 job:u>api@1
set: 0=5,800 reads
== Storage | Numbers | Small rows, heavy pictures
2M photos a day × 2 MB is 4 TB a day, or **1.5 PB a year**. Keep three copies and it is 4.4 PB.
The metadata is 2M rows × 500 bytes, about 1 GB a day. The two need different homes.
* Try it: change the photo size and see which number moves.
+ Object storage for photos
+ Database for metadata only
assume: 2 MB per photo and 500 bytes per row are assumptions.
add: db blob
flows: job:u>api data:api>blob@0.9 data:api>db@1
set: 1=1.5 PB 3=fine+
lab: napkin
== Bandwidth | Numbers | The number that hurts
5,800 views a second × 200 KB for a resized photo is 1.2 GB a second, close to **10 Gbit/s**, all day.
That is what you design for. A **CDN** near the users takes most of it.
* Key idea: compute all the numbers, then design around the biggest one.
+ CDN for photo views
assume: 200 KB per view is an assumption.
see: cdn-1=CDN
add: cdn
chips: cdn=~95% of views
flows: data:blob>cdn req:u>cdn@0.6 data:cdn>u@1.4 data:cdn>u@1.7
set: 2=on the CDN+
== Peaks | Failure | Nobody uploads at 4 am, everybody at midnight on New Year
Averages hide the evening. Plan for **two to three times the average**, and ask about known spikes such as festivals and ticket sales.
Then add room for failure. If one of three zones goes down, the other two must carry everything.
**Trade-off:** Room for the peak stands empty most of the day. Without it, you fail on the best day of the year. Pay for some of it, and decide now what you switch off beyond that.
* Good to know: with three zones, run each at no more than two thirds of its limit.
~ Sized for the peak plus one lost zone
chips: api=×3 at peak
flows: job:u>api job:u>api@0.15 job:u>api@0.3 job:u>api@0.45 job:u>api@0.6
set: 0=~17,000 at peak
== Recap | Recap | Users, requests, bytes, peak
The napkin says: one database for metadata, object storage for photos, a CDN for bandwidth. No shards on day one.
* One line: find the largest number, and spend your design on it.
see: chatgpt-2=Sizing ChatGPT
flows: job:u>api data:api>blob@0.9 data:blob>cdn@1.8 req:u>cdn@0.4 data:cdn>u@2.7
?? 200M requests a day. Roughly how many per second on average? | About 200 | *About 2,000 | About 20,000 | Divide by 100,000 seconds: 200,000,000 ÷ 100,000 = 2,000. Multiply by two or three for the peak.
?? Photos fill petabytes, rows only gigabytes. What does that decide? | The rows need sharding from the first day | *Photos go to object storage and a CDN | The app needs more servers than planned | The estimate shows which part is large. Solve that part, and keep the small one simple.
*/});

// Labs
{
Object.assign(LABS, {
  rtt: { title: 'How long until the first byte?', init: { km: 12000, srv: 50, keep: false, old: false }, ui: [range('km', 'Distance to the server', 100, 16000, 100, v => num(v) + ' km'), range('srv', 'Server work', 5, 500, 5, v => v + ' ms'), toggle('keep', 'Reuse an open connection'), toggle('old', 'Use TLS 1.2 instead of 1.3')],
    out: s => { const r = Math.max(1, Math.round(2 * s.km * 1.6 / 200)), tcp = s.keep ? 0 : r, tls = s.keep ? 0 : r * (s.old ? 2 : 1), t = tcp + tls + r + s.srv; return `<div class="split">${[['o', tcp], ['l', tls], ['b', r], ['g', s.srv]].map(([c, v]) => `<b class="${c}" style="width:${v / t * 100}%"></b>`).join('')}</div>` + figs([['TCP greeting', tcp + ' ms', 'o'], ['TLS greeting', tls + ' ms', 'l'], ['Ask and answer', r + ' ms'], ['Server work', s.srv + ' ms', 'g'], ['Total', num(t) + ' ms']]) + say(`One round trip takes about ${r} ms.` + (s.srv > r * 2 ? ' Here the server is the slow part.' : ' Travel costs more than the server.')); } },
  queueing: { title: 'How busy is too busy?', init: { u: 70 }, ui: [range('u', 'Worker is busy', 5, 98, 1, v => v + '%')],
    out: s => { const u = s.u / 100, t = 50 / (1 - u), X = v => 12 + v * 3, Y = v => 150 - Math.min(140, v / 10); return plot(`<line class="ax" x1="12" x2="312" y1="150" y2="150"/>${poly(Array.from({ length: 48 }, (_, i) => [X(i * 2), Y(50 / (1 - i * .02))]), 'ln')}<circle class="dot" cx="${X(s.u)}" cy="${Y(t)}" r="7"/><text x="160" y="166">load</text>`) + figs([['Work', '50 ms'], ['Waiting', num(t - 50) + ' ms', t > 250 ? 'bad' : 'o'], ['Total', num(t) + ' ms', t > 250 ? 'bad' : 'g']]) + say(s.u > 85 ? 'A small burst now takes a long time to clear.' : 'Some idle time keeps the line short.'); } },
  fanp: { title: 'One slow server in a hundred', init: { n: 100, p: 1 }, ui: [range('n', 'Servers one page asks', 1, 200, 1), range('p', 'Slow answers per server', .1, 5, .1, v => num(v, 1) + '%')],
    out: s => { const x = 1 - (1 - s.p / 100) ** s.n; return bar('Pages that are slow', x * 100, num(x * 100, x < .1 ? 1 : 0) + '%', x > .3 ? 'bad' : 'o') + say(x > .5 ? 'Most users get the slow version.' : 'The more servers you ask, the more often one is late.'); } },
  napkin: { title: 'A photo app, on a napkin', init: { u: 10, v: 50, up: .2, mb: 2 }, ui: [range('u', 'Daily users', 1, 200, 1, v => v + 'M'), range('v', 'Photo views each', 5, 200, 5), range('up', 'Uploads each', .1, 3, .1, v => num(v, 1)), range('mb', 'Photo size', .5, 10, .5, v => num(v, 1) + ' MB')],
    out: s => { const r = s.u * 1e6 * s.v / 86400, w = s.u * 1e6 * s.up / 86400, tb = s.u * s.up * s.mb * 365, g = r * 2e5 * 8 / 1e9; return figs([['Views per second', short(Math.round(r)), 'b'], ['Uploads per second', short(Math.round(w))], ['Photos per year', tb >= 1000 ? num(tb / 1000, 1) + ' PB' : num(tb) + ' TB', 'l'], ['Bandwidth for views', num(g, 1) + ' Gbit/s', 'o']]) + say(`${num(s.v / s.up)} reads for each write. Double or triple the rates for the peak.`); } }
});
}
