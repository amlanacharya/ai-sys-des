courseText('basics/scaling', () => {/*
@balance | Load balancing | split | orange | Scaling
One address in front, many servers behind, and nobody notices when one dies.
level: basic
metrics: Server dies / Slow server / Deploys / Balancer dies
learn: Spread the requests>2; Choose a better policy>3; Notice dead servers>4; Do not create a new single point>5
legend: req=request, ctl=health check, bad=failed, res=reply
nodes:
u 0,0 phone - fans | Everyone wants concert tickets at 10:00.
lb 1,1 orange split Balancer~picks a server | Accepts every connection and forwards it.
a 2,0 blue server Server A~healthy | One of several identical servers.
c 2,2 blue server Server B~slow today | Same code, but on a tired machine. Real setups have many more.
lb2 0,2 orange split Standby~same IP | Takes over the address if the first balancer fails.
edges: u>lb lb<>a lb<>c lb<>lb2
== The brief | Problem | One server, one crash, no tickets
At 10:00 the ticket sale opens and the only server falls over. A bigger server delays the problem. It does not remove it, and it still dies alone.
* Key idea: many ordinary machines beat one special one, if something can share the work and hide the failures.
assume: The ticket sale is illustrative.
add: u lb a
flows: req:u>lb>a req:u>lb>a@0.2 bad:u>lb@1.2
set: 0=site is down! 1=- 2=downtime! 3=-
== Spread | Solution | Next, please
A **load balancer** takes every request at one address and forwards it to one of many servers. The simplest rule is **round robin**: A, B, A, B.
Now you can add a server on a busy day and remove it at night.
* Good to know: layer 4 balancers forward connections and are very fast. Layer 7 ones read the HTTP request, so they can route by path.
+ Balancer in front of identical servers
add: c
flows: req:u>lb>a req:u>lb>c@0.5 req:u>lb>a@1
set: 0=others carry on
== Policy | Trade-off | Fair is not the same as equal
Round robin gives each server the same number of requests. If B is slow, its queue grows and grows.
**Least connections** sends work where the fewest requests are open. A cheap version looks at **two random servers** and takes the less busy one. That works almost as well.
* Try it: slow down server B and switch policies.
~ Least connections instead of round robin
assume: The lab is a small simulation with three servers.
chips: c=queue grows
flows: req:u>lb>a req:u>lb>a@0.4 req:u>lb>c@0.9 res:a>lb@1.8 res:c>lb@4
set: 1=gets less work+
lab: lbsim
== Health | Failure | It answers "I am fine" and serves errors
The balancer asks each server every few seconds: **are you healthy?** After a few failures it stops sending traffic there.
Check something real, but be careful: if the check includes the database, one slow database marks **every** server as dead.
* Good to know: before a deploy, drain the server. No new requests, finish the open ones, then stop.
+ Health checks and draining
chips: c=out of rotation
flows: ctl:lb>a ctl:lb>c@0.2 bad:c>lb@1.1 req:u>lb>a@1.8
set: 0=nobody notices+ 2=no downtime+
== Balancer dies | Failure | You moved the single point of failure
Everything now depends on one balancer. Run **two**. They share an address, and the standby takes over when the first stops answering.
Above that, DNS can point to several regions.
* Good to know: a managed cloud balancer does this for you. Know that it exists, and what happens when a whole zone fails.
+ Standby balancer
add: lb2
chips: a=still served
flows: ctl:lb>lb2 ctl:lb>lb2@0.8 req:u>lb>a@0.3
set: 3=standby takes over+
== Recap | Recap | Spread, watch, drain, double up
Identical servers, a policy that respects slowness, honest health checks and a second balancer.
* One line: any server can take any request, so losing one is boring.
see: inference-6=Why LLM routing differs
flows: req:u>lb>a req:u>lb>c@0.5 ctl:lb>lb2@0.8 res:a>lb@1.9
?? Requests pile up on one slow server under round robin. Best change? | Restart the slow server once an hour | *Send work to the server with the fewest open requests | Add a second load balancer in front of the first | Round robin ignores how busy a server is. Least connections notices the open requests and sends new ones elsewhere.
?? A server answers its health check, but each page gives an error. What was wrong with the check? | It ran too often and overloaded the server | *It did not test what the pages need | It came from the wrong data centre | "I am running" is not "I can serve". Check the parts a real request uses, but only those of this server.
@cache | Caching | clock | green | Scaling
Keep the answer nearby, and know when it stops being true.
level: basic
metrics: Average read / Database load / Stale for / Hot key expires
learn: Read through a cache>2; Why the hit rate rules>3; Keep it fresh enough>4; Survive a stampede>5
legend: req=read, res=cached, data=from database, ctl=delete, bad=overload
nodes:
u 0,0 phone - readers | Thousands of people reading the same news article.
app 1,1 blue server App~asks cache first | Looks in the cache, then in the database.
c 2,0 green clock Cache~memory | Redis or Memcached. Answers in about a millisecond.
db 2,2 cylb - database | The truth. Slower, and easy to overload.
ed 0,2 laptop - editor | Changes the article.
edges: u<>app app<>c app<>db ed>app
== The brief | Problem | The same question, ten thousand times
A news site publishes a big story. Every reader triggers the same three queries, and the database computes the same answer ten thousand times a minute.
* Key idea: reads repeat. If the answer has not changed, do not compute it again.
assume: The news site is illustrative.
add: u app db
flows: req:u>app>db req:u>app>db@0.2 req:u>app>db@0.4 res:db>app>u@1.8
set: 0=40 ms 1=100%! 2=never 3=-
== Cache-aside | Solution | Look here first
The app asks the **cache**. On a hit, done. On a miss, it reads the database, stores the result with an expiry time, and returns it.
Only data that someone asked for is cached, so memory is not wasted.
* Good to know: when memory is full, the least recently used items go first.
+ Cache in front of the database
add: c
flows: req:u>app>c res:c>app>u@1.7 req:u>app>c@3 data:app>db>app@4.6
set: 0=~5 ms 1=10%
== Hit rate | Numbers | From 90% to 99% is ten times less load
Only misses reach the database. At 90% hits it sees 10% of the reads. At 99% it sees **1%**, which is ten times less.
It works in reverse too. A drop from 99% to 98% **doubles** the database load.
* Try it: move the hit rate and watch the database, not the average time.
assume: The lab assumes 1 ms for the cache, 40 ms for the database and 10,000 reads per second.
chips: c=99% hits
flows: req:u>app>c res:c>app>u@1.6 req:u>app>c@0.4 res:c>app>u@2
set: 0=1.4 ms+ 1=1%+
lab: hitrate
== Stale | Trade-off | The headline changed, the cache did not
When the editor saves, **delete the cached copy**. The next reader loads the new one. Deleting is safer than updating, because two writers cannot leave the older value behind.
One gap stays. A slow reader can fetch the old headline, pause while the editor saves and deletes, and then **put the old value back**.
So keep an expiry time too. It limits both that race and a lost delete.
* Good to know: ask how old an answer may be. For a headline, a minute. For a bank balance, not at all.
+ Delete on write
+ Expiry as a safety net
add: ed
flows: req:ed>app data:app>db@0.9 ctl:app>c@1.8 req:u>app>c@3
set: 2=seconds+
== Stampede | Failure | One key expires, a thousand queries start
The front page expires at 12:00:00. A thousand requests miss together, and all of them hit the database for the same answer.
Let **one request rebuild it** while the others wait or get the old copy. Add a little randomness to expiry times, so that keys do not all expire at once.
* Good to know: serving the old copy while a new one is fetched has a standard name in HTTP: stale-while-revalidate.
+ One rebuild at a time
+ Random spread on expiry
chips: c=1 rebuilds
flows: bad:app>db bad:app>db@0.1 bad:app>db@0.2 req:u>app>c@2 res:c>app>u@3.6
set: 3=one rebuild+
== Recap | Recap | Hit, miss, delete, protect
Check the cache first, watch the hit rate, delete on write, and protect hot keys. Plan for the day the cache is empty: can the database survive it?
* One line: a cache trades freshness for speed, so decide how stale is acceptable.
see: gateway-6=Semantic caching for LLMs
flows: req:u>app>c res:c>app>u@1.6 req:ed>app@0.5 ctl:app>c@2.8
?? The hit rate falls from 99% to 97%. What happens to the database? | It gets about 2% more load | *It gets three times the load | It gets slightly less load | It serves the misses. They went from 1% to 3% of all reads, which is three times as many queries.
?? A popular key expires, and 1,000 requests query the database at once. What do you add? | A longer expiry time for all the keys | *One request rebuilds it, the others wait | A second cache with the same expiry time | A longer expiry only delays the same crash. Let one do the work and share the result.
@cdn | Content delivery | cloud | lilac | Scaling
Copies of your files in hundreds of cities, and a way to change them.
level: basic
metrics: Distance / Origin load / New version visible / Origin down
learn: Serve from nearby>2; Say what may be cached>3; Change a file safely>4; Shield the origin>5
legend: req=request, res=file, data=fill, ctl=purge
nodes:
u1 0,0 phone - Chennai | A viewer in one part of the world.
u2 0,2 phone - São Paulo | A viewer in another.
e1 1,1 orange cloud Edge 1~Chennai | Holds copies of popular files.
e2 2,2 orange cloud Edge 2~São Paulo | Another location with its own copies.
sh 2,0 green shield Shield~one big cache | Edges ask here before they ask the origin.
or 3,1 blue server Origin~your server | The original files.
edges: u1<>e1 u2<>e2/A:1- e1<>or/B:2-4 e2<>or e1<>sh sh<>or
== The brief | Problem | One data centre, a global audience
A game studio in Mumbai releases a trailer. Viewers in Brazil watch it stutter, and the studio's line is full.
The file is the same for everyone. Sending it across the world a million times is waste.
* Key idea: move the bytes once per city, not once per person.
assume: The studio is illustrative.
add: u2 or e2
pos: e2=2,2
flows: req:u2>e2>or res:or>e2>u2@2.6
set: 0=14,000 km! 1=100%! 2=at once 3=dark!
== Edge | Solution | The first viewer pays, the rest ride free
A **CDN** has servers in many cities. DNS or routing sends each viewer to a near one. The first request fetches the file from your origin. After that the edge answers alone.
* Good to know: each edge fills its own cache. With 200 locations, a file is fetched up to 200 times.
+ Edge locations near the viewers
add: u1 e1
flows: req:u1>e1 data:e1>or>e1@0.9 res:e1>u1@3.6 req:u1>e1@4.6 res:e1>u1@5.5
set: 0=nearby+ 1=a few %+
== Headers | Technique | Tell the cache what it may keep
Your server decides with `Cache-Control`. **max-age** says how long. **private** keeps personal pages out of shared caches. **no-store** forbids keeping anything.
Forget this on an account page, and one customer may see another one's data.
* Good to know: static files are the easy win. HTML can be cached for a few seconds too, and that is enough to survive a spike.
+ Cache rules on every response
chips: or=max-age=3600
flows: data:or>e1 res:e1>u1@1.8 res:e1>u1@2.1
== Change it | Trade-off | You fixed the logo. They still see the old one
With a one-day expiry, a wrong file stays wrong for a day. **Purging** all edges helps but takes a moment.
Better: put a **version in the file name**, like `app.4f2a.js`. A new version is a new name, so nothing old can be served, and files can be kept for a year.
* Try it: compare a short expiry with versioned names.
+ Versioned file names
assume: The lab assumes 200 edges and one change a day.
chips: e1=app.4f2a.js
flows: ctl:or>e1 req:u1>e1@1.8 data:e1>or>e1@2.7 res:e1>u1@5.4
set: 2=with the next page load+
lab: cdnttl
== Shield | Failure | Two hundred edges ask at the same time
A new trailer goes live, and every edge misses at once. Put one more cache, a **shield**, between the edges and the origin. It asks once and shares the answer.
If the origin is down, edges can keep serving the **last good copy**.
* Good to know: a CDN also absorbs many attacks, because the flood lands on its network and not on yours.
+ Shield cache
+ Serve old copies when the origin fails
add: sh
chips: sh=asks once
flows: req:u1>e1>sh data:sh>or>sh@1.8 res:sh>e1>u1@3.6
set: 1=one request+ 3=last good copy+
== Recap | Recap | Near, labelled, versioned, shielded
Files live near people, headers say what may be kept, names carry versions, and the origin is asked rarely.
* One line: cache for a long time, and change the name instead of the file.
see: image-3=Delivering generated images
flows: req:u1>e1 res:e1>u1@0.9 req:u2>e2@0.3 res:e2>u2@1.3 data:or>e2@2.2
?? You deploy a new script, but some users still run the old one. Best fix? | Ask users to clear their browser cache | *Put a hash of the content in the file name | Stop caching scripts, so each visit loads them | The page then points to a name that no cache has seen, so everyone gets the new file, and it can still be cached for a year.
?? A page shows the user's name and balance. What should its cache header say? | *That no shared cache may store it | That it may be stored for one minute | That the edge may serve it when the origin is down | Shared caches give the same copy to the next visitor. Personal pages must not be there at all.
@stateless | Stateless services | server | blue | Scaling
Servers you can lose at any moment, because nothing important lives on them.
level: basic
metrics: Server restarts / Adding a server / Uploaded files / Scheduled jobs
learn: Find the hidden state>2; Move sessions out>3; Move files and jobs out>4; Scale automatically>5
legend: req=request, data=session or file, bad=logged out, ctl=scale
nodes:
u 0,0 phone - shoppers | Each has a login and a cart.
lb 1,1 orange split Balancer~any server | Free to choose any server.
a 2,0 blue server Server A~no memory | Keeps nothing between two requests.
b 2,2 blue server Server B~no memory | Identical to A.
ses 3,1 green clock Session store~Redis | Logins and carts, shared by all servers.
blob 4,0 cyl - file storage | Uploads, shared by all servers.
sc 4,2 green loop Autoscaler~adds, removes | Changes the number of servers with the load.
edges: u<>lb lb<>a lb<>b a<>ses b<>ses a>blob/B sc>b/B
== The brief | Problem | We added a server, and people lost their carts
A shop grows from one server to two. Suddenly carts are empty on every second click.
The cart was in the memory of server A. The next request went to server B, which has never met this customer.
* Key idea: what a server remembers ties the user to that server.
assume: The shop is illustrative.
add: u lb a b
flows: req:u>lb>a bad:u>lb>b@1.9
set: 0=logs people out! 1=breaks carts! 2=on one disk! 3=run twice!
== Find it | Concept | State hides in ordinary places
Look for sessions in memory, uploads on local disk, counters in variables, timers, and caches that only one server has.
**Sticky sessions** send a user always to the same server. That hides the problem until this server restarts.
* Good to know: a local cache is fine if losing it only costs time. If losing it loses data, it is state.
chips: a=cart in memory
flows: req:u>lb>a req:u>lb>a@0.6
== Sessions | Solution | Put the memory where everyone can reach it
Keep sessions in a **shared store**. Any server can read them, so any server can serve any user.
Or put a **signed token** in the browser. Then there is nothing to look up, but you cannot easily cancel it before it expires.
**Trade-off:** A shared store can cancel a session at once, and it is one more part that can fail. A token needs no store, and stays valid until it ends. Take the store where you must be able to lock somebody out.
* Try it: kill server A with and without the shared store.
+ Shared session store
assume: The lab assumes 900 users on three servers.
add: ses
flows: req:u>lb>b data:b>ses>b@1.7 req:u>lb>a@0.6 data:a>ses>a@2.4
set: 0=nobody notices+ 1=just works+
lab: sticky
== Files, jobs | Solution | Two servers, two birthday emails
Uploads go to **shared object storage**, never to the local disk.
Scheduled jobs are the classic trap. A timer inside the app runs once **per server**. Let one scheduler start the job, or take a lock first.
* Good to know: settings belong in the environment. Then the same build runs in test and in production.
+ Shared file storage
~ One scheduler for all servers
add: blob
chips: a=no local files
flows: data:a>blob data:a>ses@0.4
set: 2=shared+ 3=once+
== Autoscale | Technique | Servers as numbers, not as pets
When servers hold nothing, software can add and remove them. The **autoscaler** follows the load.
Start new ones **early**. If a server needs three minutes to start, react at 60% load and not at 95%.
* Good to know: scale down slowly. Traffic often comes back a minute later.
+ Autoscaling
assume: The thresholds are examples.
add: sc
chips: sc=+1 server
flows: ctl:sc>b req:u>lb>b@1.4 data:b>ses@3.1
set: 1=automatic+
== Recap | Recap | Move the memory, then multiply
State does not disappear. It moves to systems that are built to keep it: a database, a cache, object storage.
* One line: if you can kill any server at any time, you can scale.
see: transcribe-1=A service that must stay stateful
flows: req:u>lb>a data:a>ses@1.7 req:u>lb>b@0.6 data:b>ses@2.3 ctl:sc>b@1
?? A nightly report arrives three times since you scaled to three servers. Why? | The mail server tries again after an error | *Each server runs its own timer | The load balancer copies each request | A timer inside the app is hidden state. Move the schedule out, or take a shared lock before running the job.
?? Sticky sessions keep each user on one server. What do they not solve? | *That server stops, and its sessions are gone | The balancer sends new users to a free server | The user sees the cart that was just filled | The state is still in one place. Sticky sessions hide that until a deploy or a crash.
*/});

// Labs
{
const lbRun = ({ pol, slow }) => {
  const speed = [2, slow ? .5 : 2, 2], q = [0, 0, 0], got = [0, 0, 0]; let wait = 0;
  for (let i = 0; i < 40; i++) {
    const k = pol === 'rr' ? i % 3 : q.map((x, j) => [x, j]).sort((a, b) => a[0] - b[0] || got[a[1]] - got[b[1]])[0][1];
    wait += q[k] / speed[k]; q[k]++; got[k]++;
    if (i % 4 === 3) speed.forEach((s, j) => { q[j] = Math.max(0, q[j] - s); });
  }
  return { q, got, wait: wait / 40 };
};

Object.assign(LABS, {
  lbsim: { title: '40 requests, three servers', init: { pol: 'rr', slow: true }, ui: [seg('pol', 'Policy', [['rr', 'Round robin'], ['lc', 'Least connections']]), toggle('slow', 'Server B is four times slower')],
    out: s => { const r = lbRun(s), m = Math.max(10, ...r.q); return ['A', 'B', 'C'].map((n, i) => bar(`Server ${n}: got ${r.got[i]}`, r.q[i] / m * 100, `${num(r.q[i], 1)} waiting`, r.q[i] > 4 ? 'bad' : 'g')).join('') + verdict(Math.max(...r.q) <= 4, 'No line grows out of control.', 'Server B gets the same share and falls further and further behind.'); } },
  hitrate: { title: 'What the database feels', init: { h: 90 }, ui: [range('h', 'Hit rate', 0, 99.5, .5, v => num(v, 1) + '%')],
    out: s => { const m = 1 - s.h / 100; return bar('Reads that reach the database', m * 100, num(m * 1e4) + ' / s', m > .2 ? 'bad' : m > .05 ? 'o' : 'g') + figs([['Average read', num(1 + m * 40, 1) + ' ms', 'g'], ['If the hit rate drops 1 point', '+' + num(.01 / m * 100) + '% load', .01 / m >= .5 ? 'bad' : '']]) + say(s.h >= 98 ? 'The better the cache, the more it hurts when it slips.' : 'Each point matters more as you get closer to 100%.'); } },
  cdnttl: { title: 'How old may the file be?', init: { t: 3, v: false }, ui: [range('t', 'Keep for', 0, 5, 1, v => ['1 minute', '10 minutes', '1 hour', '1 day', '1 week', '1 year'][v]), toggle('v', 'Version in the file name')],
    out: s => { const m = [1, 10, 60, 1440, 10080, 525600][s.t], n = s.v ? 200 : Math.max(200, Math.round(200 * 1440 / m)); return figs([['Origin requests a day', num(s.v ? 200 : 200 * 1440 / m), n > 5000 ? 'bad' : 'g'], ['Old version visible for', s.v ? 'no time' : 'up to ' + ['1 minute', '10 minutes', '1 hour', '1 day', '1 week', '1 year'][s.t], s.v || m <= 10 ? 'g' : 'bad']]) + say(s.v ? 'Each new version is a new name, so it is fetched once per edge and never stale.' : 'Short means many requests, long means old files. The version in the name ends the trade-off.'); } },
  sticky: { title: 'Kill server A', init: { sh: false, dead: false }, ui: [toggle('sh', 'Shared session store'), toggle('dead', 'Server A is dead')],
    out: s => rows([['Server A', s.dead ? 'gone' : '300 users', s.dead ? 'bad' : 'good'], ['Server B', s.dead ? s.sh ? '450 users' : '450, half as strangers' : '300 users', 'good'], ['Server C', s.dead ? s.sh ? '450 users' : '450, half as strangers' : '300 users', 'good']].map(r => s.dead && !s.sh && r[0] !== 'Server A' ? [r[0], '450 users, 150 logged out', 'warn'] : r)) + verdict(!s.dead || s.sh, s.dead ? 'Nobody was logged out. The other two took over.' : 'All is well, for now.', '300 people lost their login and their cart.') }
});
}
