courseText('basics/data', () => {/*
@index | Database indexes | search | yellow | Data
Find one row among a hundred million without reading the other 99,999,999.
level: basic
metrics: One lookup reads / Range queries / Extra lookups / Each insert
learn: Why scans hurt>1; How a B-tree finds a row>2; Order the columns well>3; What an index costs>4; Read the query plan>5
legend: req=query, data=pages, res=row, job=insert
nodes:
app 0,0 laptop - app | Runs "find the order with this number".
pl 1,1 blue split Planner~picks a path | Decides whether to use an index or scan the table.
root 2,0 green rank Root page~ranges | The top of the tree. Always in memory.
mid 3,1 green rank Branch page~narrower | Points to the right leaf.
leaf 4,2 green list Leaf page~sorted keys | Keys in order, with pointers to the rows.
tab 2,2 cylb - table | 100M orders, in the order they arrived.
w 0,2 laptop - checkout | Inserts new orders all day.
edges: app<>pl pl<>tab pl>root root>mid mid>leaf leaf>tab/B w>pl
== The brief | Problem | It was fast in January
Looking up an order took 2 ms with 10,000 rows. With 100 million it takes 40 seconds. The query did not change.
Without an index the database **reads every row** and checks each one.
* Key idea: a scan grows with the table. An index lookup hardly grows at all.
assume: The timings are illustrative.
add: app pl tab
flows: req:app>pl>tab data:tab>pl@1.7 data:tab>pl@1.9 data:tab>pl@2.1
set: 0=every row! 1=every row! 2=- 3=1 write+
== B-tree | Concept | A few hops to any row
A **B-tree** is a sorted tree with very wide pages. One page holds hundreds of keys, so each level narrows the search a few hundred times.
With 300 keys per page, three levels reach 27 million rows and four reach 8 billion. Our 100 million orders need four, plus one read for the row itself.
* Try it: grow the table a thousand times and compare the two bars.
+ Index on the order number
assume: The lab assumes 100 rows per table page, 300 keys per index page and 0.1 ms per page.
add: root mid leaf
flows: req:app>pl>root>mid>leaf data:leaf>tab@3.5 res:tab>pl>app@5.4
set: 0=4 or 5 pages+ 1=in order+
lab: btree
== Columns | Technique | A phone book sorted by surname
An index on (customer, date) is sorted by customer **first**. It finds one customer's orders, and one customer's orders in May. It is of little use for "all orders in May".
Put the columns you compare with "equals" first and the range column last.
* Good to know: if the index holds every column the query needs, the table is not read at all. That is a covering index.
+ Index on two columns, in the right order
chips: leaf=customer, date
flows: req:app>pl>root>mid>leaf data:leaf>tab@3.6
set: 2=covered+
== Cost | Trade-off | Every index is one more thing to write
Each insert updates the table **and every index**. Ten indexes mean about eleven writes. They also take disk space and memory.
So index the queries you have, not the ones you imagine. Remove those that nobody uses.
* Good to know: random keys such as UUIDv4 spread inserts over the whole tree. Keys that grow with time keep them together.
add: w
chips: tab=+3 indexes
flows: job:w>pl>tab job:pl>root@1 job:root>mid@1.9 job:mid>leaf@2.8
set: 3=1 + one per index!
see: lsm-1=Another way to store rows
== Plan | Failure | The index exists, and nobody uses it
Ask the database what it plans to do with **EXPLAIN**. Common surprises: a function around the column, a pattern that starts with a wildcard, or a filter that matches half of the table.
In the last case, the scan is faster.
* Good to know: test with realistic data. On a tiny table, the planner always prefers a scan.
+ EXPLAIN before and after
chips: pl=EXPLAIN
flows: req:app>pl res:pl>app@1
== Recap | Recap | Sorted, wide, worth its price
Indexes make reads fast by keeping keys sorted, and you pay for them on every write.
* One line: index what you search by, equality first and ranges last.
see: rag-3=Indexes for vectors
flows: req:app>pl>root>mid>leaf data:leaf>tab@3.5 job:w>pl@1
?? An index on (country, city) exists. Which query can use it well? | All rows where city is Pune | *All rows where country is India | All rows sorted by the name | The index is sorted by country first. Without a country, the cities are scattered all over it.
?? A table has 12 indexes, and inserts are slow. What do you do first? | Add one more index that covers the inserts | Move the table to a server with more memory | *Find the indexes no query uses, and drop them | Each insert updates every index. The unused ones cost the same and give nothing back.
@replicate | Replication | users | green | Data
Several copies of the data, one place to write, and a short moment when they disagree.
level: intermediate
metrics: Reads served by / Main dies / Own writes / Data lost
learn: Copy the changes>2; Live with lag>3; Choose when to say "saved">4; Promote a replica safely>5
legend: req=write, res=read, data=changes, bad=stale, ctl=vote
nodes:
u 0,0 phone - commenter | Writes a comment and reloads the page.
app 1,1 blue server App~write or read? | Sends writes to the leader and reads to the replicas.
pr 2,0 cylb - leader | Accepts all writes.
r1 3,1 cyl - replica 1 | Follows the leader and answers reads.
r2 2,2 cyl - replica 2 | A second follower, in another zone.
mon 4,0 green gauge Failover~majority vote | Decides that the leader is gone and promotes a replica.
edges: u<>app app<>pr pr>r1 app<>r2 r1>r2 mon>r1 pr>mon/B:5-
== The brief | Problem | One disk between you and the end
All data is on one machine. If it fails, the site is down until someone restores last night's backup, and today's orders are gone.
It also has to answer every read alone.
* Key idea: copies give you two things, more reads and a spare. They do not give you more writes.
add: u app pr
flows: req:u>app>pr res:pr>app>u@1.7
set: 0=one server! 1=hours of downtime! 2=visible+ 3=since last backup!
== Follow | Solution | Read the leader's diary
The **leader** takes every write and records it in a log. **Replicas** read this log and apply the same changes in the same order.
Reads can go to any replica, so ten replicas serve about ten times the reads.
* Good to know: a replica is not a backup. A mistaken DELETE is copied within milliseconds.
+ Two replicas that follow the log
add: r1 r2
flows: req:u>app>pr data:pr>r1>r2@1.7 res:r2>app>u@3.6
set: 0=all replicas+
== Lag | Failure | "Where did my comment go?"
The user posts a comment and reloads. The read goes to a replica that has **not seen the write yet**. The comment is gone, so they post it again.
Send users to the leader for a short time **after they write**, or only to replicas that are far enough along.
* Try it: change the lag and the time until reload.
+ Read your own writes
assume: The timings are examples.
chips: r2=80 ms behind
flows: req:u>app>pr bad:r2>app>u@1.9 data:pr>r1>r2@3.2
set: 2=visible again+
lab: lag
== Saved? | Trade-off | When may you say "saved"?
**Asynchronous**: confirm at once, copy later. Fast, but a crash loses the last moments.
**Synchronous**: confirm only when a replica has it too. Nothing is lost, but every write waits, and stops if that replica is down.
* Good to know: the usual middle way is to wait for one of several replicas.
~ One of two replicas must confirm
chips: r1=has it
flows: req:u>app>pr data:pr>r1@1.7 res:pr>app>u@3
set: 3=nothing confirmed+
== Failover | Failure | Two leaders, two truths
The leader stops answering. Is it dead, or only slow? If you promote a replica too early, **both accept writes** and the data splits.
So let a **majority vote**. The side without a majority must stop. The old leader comes back as a replica.
* Good to know: practise the failover. The first try should not be at 3 am.
+ Automatic failover by majority
add: mon
chips: r1=new leader
flows: bad:pr>mon ctl:mon>r1@2 data:r1>r2@3
set: 1=under a minute+
see: consist-3=How many copies must agree
== Recap | Recap | One writer, many readers, a careful handover
Replicas give you more reads and survival. Lag is the price, and failover is the moment to design well.
* One line: decide what a user may see during the lag, and what may be lost in a crash.
flows: req:u>app>pr data:pr>r1>r2@1.7 res:r2>app>u@3.5 ctl:mon>r1@1
?? Writes have become too many for the leader. Do more replicas help? | Yes, because the writes are shared | *No, every copy must apply each write | Yes, as long as they are synchronous | Replicas repeat all the writes. To divide them, you have to split the data itself, which is sharding.
?? A user posts a comment, reloads and does not see it. What is the smallest fix? | Make all of the replicas synchronous | *Read from the leader right after they write | Ask the user to wait and reload again | The replica is a moment behind. Only this user, and only for a short time, needs the newest copy.
@shard | Sharding | split | pink | Data
When one machine cannot hold or write it all, decide who keeps what.
level: intermediate
metrics: Write capacity / Busiest shard / Add a shard / Query everything
learn: Split by a key>2; Pick a key that spreads>3; Add shards without moving everything>4; Handle questions that cross shards>5
legend: req=write, data=moved data, res=read, bad=overload
nodes:
app 0,0 laptop - app | Knows only the user ID.
rt 1,1 orange split Shard router~key to shard | Works out which shard owns a key.
s1 2,0 cyl - shard 1 | A third of the users.
s2 0,2 cyl - shard 2 | Another third.
s3 2,2 cyl - shard 3 | The rest.
s4 3,1 cyl - shard 4 | The new one.
ana 4,0 green chart Warehouse~all data | A copy for questions about everybody at once.
edges: app<>rt rt<>s1 rt<>s2 rt<>s3 s1>s4 s3>s4 s1>ana/B s4>ana
== The brief | Problem | The biggest server you can buy is full
A payments app writes 60,000 rows a second. Replicas do not help, because each one repeats every write. There is no larger machine left to buy.
Now you must **split the data**. It is the most expensive decision in this course, so first try indexes, caching and archiving old rows.
* Key idea: sharding divides writes and storage. In return, simple questions become hard.
assume: The figures are illustrative.
add: app rt s1
flows: bad:app>rt>s1 bad:app>rt>s1@0.2 bad:app>rt>s1@0.4
set: 0=one machine! 1=all of it! 2=- 3=easy+
== Split | Solution | Every key has one home
Choose a **shard key** such as the user ID. A router turns the key into a shard. All data of one user stays together, so most requests touch **one shard**.
By range, neighbours stay together. By hash, keys spread evenly.
* Good to know: each shard still needs its own replicas. Sharding is for size, replication is for safety.
+ Router and three shards
add: s2 s3
flows: req:app>rt>s1 req:app>rt>s2@0.5 req:app>rt>s3@1
set: 0=three machines+
== Key choice | Failure | Shard by date, and today burns
Split by date, and all of today's writes go to the **newest shard**. Split by country, and one shard gets India while another gets Iceland.
A good key has many values, spreads the load, and is known in almost every request.
* Try it: compare three keys on the same traffic.
~ Hash of the user ID as shard key
assume: The shares in the lab are made up.
chips: s3=today only
flows: bad:rt>s3 bad:rt>s3@0.2 bad:rt>s3@0.4 req:rt>s1@1
set: 1=about a third+
lab: shardkey
== Grow | Technique | A fourth shard should not move everything
With `hash mod 3`, going to four shards changes the home of **75%** of all keys. The network drowns in moving data.
**Consistent hashing** places shards and keys on a ring. A new shard takes over only its own part, about 25%.
Many systems use a simpler trick: thousands of small fixed partitions, and only some of them move.
* Try it: add one shard at different sizes.
+ Consistent hashing or many small partitions
add: s4
chips: s4=takes 25%
flows: data:s1>s4 data:s3>s4@0.4 req:app>rt>s1@0.3
set: 2=moves 1 / N+
lab: ring
== Cross-shard | Trade-off | "Top ten customers" now asks everyone
A question without the shard key goes to **all shards**, and the answers are merged. It is as slow as the slowest one.
Transactions across shards need extra coordination. Avoid them by keeping related data together, and copy the data to a warehouse for analytics.
* Good to know: one famous user can still overload one shard. Split that key further, or cache it.
+ Separate path for analytics
add: ana
flows: req:app>rt>s1 req:rt>s2@1 req:rt>s3@1.1 data:s1>ana@2.4 data:s4>ana@2.6
set: 3=ask all shards!
== Recap | Recap | Last resort, chosen with care
Shard when writes or storage outgrow one machine, by a key that you always know, with a plan to add more.
* One line: the shard key decides which questions stay easy.
see: rag-3=Sharding a vector index
flows: req:app>rt>s1 req:app>rt>s3@0.6 data:s1>s4@1 res:s1>rt>app@2
?? A chat app shards by message date. What goes wrong? | The old messages can no longer be read | *All new writes go to one shard | Each chat is stored on every shard | Today's shard takes every write while the others sleep. Shard by conversation, so that writes spread and a chat stays together.
?? Three shards become four, and 75% of the keys move. What would have moved fewer? | A larger number of servers from the start | *Consistent hashing in place of hash modulo 3 | Sorting the keys before hashing them | With modulo, a new count changes almost every answer. A ring moves only the keys that the new shard takes.
@sqlnosql | SQL or NoSQL | list | lilac | Data
Not a war between two camps. A question about how you will read the data.
level: basic
metrics: Joins / Shape of data / Writes scale by / Rules live in
learn: What tables are good at>2; Four other families>3; Start from the access pattern>4; Use more than one, carefully>5
legend: req=query, data=copy, res=result
nodes:
app 0,0 laptop - app | A food delivery app.
sv 1,1 blue server Service~the queries | Knows which questions are asked, and how often.
sql 2,0 cylb - SQL: orders | Tables, joins and transactions.
kv 0,2 cyl - key-value: carts | One key, one value, very fast.
se 2,2 green search Search~menus | Full-text search with typos.
wh 4,0 cyl - warehouse | Column storage for reports.
cdc 3,1 orange loop Change stream~one source | Copies changes from the main database to the others.
edges: app<>sv sv<>sql sv<>kv sv<>se sql>cdc cdc>wh cdc>se
== The brief | Problem | "MongoDB or Postgres?" is the wrong first question
The team has argued for a week. Nobody has written down which questions the app will ask.
Databases differ mainly in **what they make cheap**. So list the reads and writes first.
* Key idea: pick the storage for the queries, not for the fashion.
assume: The team is illustrative.
add: app sv
flows: req:app>sv
set: 0=? 1=? 2=? 3=?
== Tables | Concept | Store it once, ask it anything
In a **relational** database each fact is stored once, and joins combine them in any way you like, including ways you did not plan.
The database also enforces rules: types, unique values, foreign keys, and transactions over several rows.
* Good to know: one good SQL server with replicas carries most products for years. Start here unless you have a clear reason not to.
+ SQL for orders and payments
add: sql
flows: req:app>sv>sql res:sql>sv>app@1.7
set: 0=yes+ 1=fixed columns 2=bigger machine 3=the database+
== Families | Concept | Four tools that each do one thing well
**Key-value**: get and put by key, at any scale. **Document**: one nested object per record, with flexible fields. **Wide-column**: huge write volumes, read by a known key. **Graph**: questions about connections.
Most of them give up joins or wide transactions to spread over many machines.
* Good to know: "no schema" means that the schema lives in your code. Every old version of it.
+ Key-value store for carts
+ Search engine for menus
add: kv se
flows: req:app>sv>kv req:sv>se@0.9 res:kv>sv>app@2
set: 2=more machines+
== Access | Technique | Write the questions down first
"Show my last 20 orders" is asked a million times a day. "Revenue by city" is asked twice.
For the first, a table keyed by customer and sorted by date answers with one read. In NoSQL you often **store the data in the shape of the answer**, even twice.
* Try it: pick a workload and see what fits.
~ Tables follow the access pattern
see: readwrite-2=Count reads and writes
flows: req:app>sv>sql req:sv>kv@0.8 res:sql>sv>app@2
lab: pickdb
== Several | Trade-off | Four databases, one truth
Big products use several stores. The danger is writing to two of them from the app: one write works, the other fails, and they disagree for ever.
Keep **one source of truth**, and copy its changes to the others through a stream.
* Good to know: each new database needs backups, upgrades and someone who understands it at night. Postgres alone can do documents, search and queues quite well.
+ Change stream feeds the copies
assume: The advice on Postgres is a common view, not a rule.
see: stream-1=Event streams
add: cdc wh
flows: req:app>sv>sql data:sql>cdc>wh@1.7 data:cdc>se@2.8
set: 3=one source of truth+
== Recap | Recap | Questions first, then storage
List the queries, their volume and how fresh the answer must be. Start relational, and add a specialist when a number forces you.
* One line: SQL keeps your options open, NoSQL makes chosen questions cheap at scale.
see: sql-1=Text to SQL
flows: req:app>sv>sql req:sv>kv@0.8 data:sql>cdc>wh@2 data:cdc>se@3
?? Orders need stock, payment and address to change together. What do you choose? | A key-value store with fast writes | *A relational database with transactions | A search engine with a copy of the orders | Several rows must change together or not at all. That is a transaction, and relational databases are built around it.
?? Search must be fuzzy, but orders are in Postgres. How do you add a search engine? | Move the orders to it, and drop Postgres | Write to both from the app, in two calls | *Feed it from Postgres, which stays the source | Two writes can disagree when one fails. A copy that is built from the source can always be built again.
@readwrite | Read-heavy or write-heavy | scale | orange | Data
Every design moves work to one side: do it when you write, or do it when you read. Count first, then choose who waits.
level: intermediate
metrics: Writes / Reads / A read sees / Reads the slow way
learn: Count both sides, table by table>2; Make reads cheap, and pay on each write>3; Make writes cheap, and pay on each read>4; Give each side its own shape>5; Spot a read that writes>6
legend: req=scan, res=page view, data=copied change, bad=overload
nodes:
scan 0,0 phone - scanners | Every parcel is scanned twelve times on its way.
cust 0,2 laptop - customers | "Where is my parcel?"
db 2,0 cylb - scans | One new row for each scan. The source of truth.
cache 1,1 green clock Cache~last status | The newest status of parcels that people look at now.
q 1,-1 yellow list Queue~collects | Takes scans at any speed, and hands them over in groups.
copy 3,1 cyl - read copy | Repeats every write, and answers reads.
st 3,-1 orange loop Change stream~in order | Passes each saved scan on.
view 2,2 cylb - status table | One row for each parcel, in the shape of the page.
edges: scan>db:-3 scan>q q>db cust<>cache cache<>db db>copy db>st st>view/A cust<>view
== The guess | Problem | "It is a website, so it is read-heavy"
A parcel company builds a tracking page. The team adds a cache and three read copies, because "people mostly read". On the first Monday the database is at its limit, and the copies are too.
Nobody had counted. 8 million parcels a day, twelve scans each: **1,100 writes a second**. Five looks at each parcel: **460 reads a second**. The page is the small part.
* Key idea: read-heavy and write-heavy are results of a count. They are not kinds of companies.
assume: The company and its numbers are made up. The rates are averages over a day, and the peak is higher.
> 8M x 12 / 86,400 = 1,111 writes/s
> 8M x  5 / 86,400 =   463 reads/s
add: scan cust db copy cache
flows: bad:scan>db bad:scan>db@.3 bad:scan>db@.6 data:db>copy@1.2 res:db>cache>cust@2
set: 0=1,100/s! 1=460/s 2=? 3=?
== Count | Numbers | One table at a time, and in rows
Count for **each table**, not for the whole system. Prices are read a thousand times for each change. Scans in the same database are written and hardly ever read.
Then count the work behind each request. A write with three indexes is four writes, and **every copy repeats all of them**. A read goes to one copy only. So copies divide the reads, and shards divide both.
* Try it: add copies until the load falls. Then set the reads to zero and try again.
assume: The lab says that a machine does 10,000 row operations a second. A real one depends on the size of the rows, the memory and the disk.
chips: db=1 + indexes; copy=the same again
flows: req:scan>db data:db>copy@1 res:db>cache>cust@2
lab: whereload
see: sizing-1=Estimate on a napkin
== Read-heavy | Technique | Do the work once, when you write
When one change is read a thousand times, prepare the answer **at the change**. Add the index. Keep a copy or a cache. Store the total instead of adding it up each time.
**The price:** each write gets slower, because it updates every prepared answer. And a copy can be old, so somebody sees yesterday's price.
* Good to know: try the prices in this order: an index, a cache, a read copy. Each step is harder to undo than the one before.
~ Last status kept in the cache
flows: res:cache>cust res:cache>cust@.4 res:cache>cust@.8 req:scan>db@1.2 data:db>cache@2
set: 2=maybe old! 3=prepared+
see: cache-3=How a cached answer gets old
== Write-heavy | Technique | Write it down fast, sort it out later
When most rows are never read, do as little as possible **at the write**. Only add to the end, never change an old row. Keep few indexes. Save many rows with one commit. Put a queue in front, so that a peak becomes a delay and not an error.
**The price:** a read has to collect and sort, or it comes late. And if you say "saved" while the row is still waiting in memory, a crash makes that untrue.
* Try it: collect for longer, and watch the commits fall and the risk grow.
+ Queue in front of the database
assume: The lab uses the peak, 4,000 scans a second. A row counts as lost if the scanner was told "saved" and the row was only in memory.
drop: cache copy
add: q
flows: req:scan>q req:scan>q@.2 req:scan>q@.4 req:scan>q@.6 req:q>db@1.6
set: 0=in groups+ 2=a moment late 3=collect 12 rows!
lab: batchwrite
see: lsm-3=A storage engine built for writes
== Both | Trade-off | Two shapes, and a gap between them
Sometimes both sides are large. Then give each its own shape: a table that only takes **new scans**, and a table with **one row for each parcel**. A stream carries each change from the first to the second. The name for this is **CQRS**.
Now both sides are quick, and you own a gap. The page is some seconds behind. The stream can stop, and somebody must be able to build the second table again.
* Trade-off: take two shapes when one table fails a measured goal on one side. For a few hundred requests a second, one table with the right index is less to repair at night.
+ Status table, filled by a stream
drop: cache copy
add: st view
flows: req:scan>q>db data:db>st>view@1.6 res:view>cust@3
set: 1=460/s, one row+ 2=seconds late 3=one row+
see: sqlnosql-5=Several stores, one source
== Reads that write | Failure | The page view that saves something
A new version stores "last looked at" for each parcel. Nobody calls it a big change. But now **every read is also a write**: 460 more each second. The copies must repeat them, and the cache helps with none of them.
View counters, "seen by" and "last active" all do this. Count them in memory and save the sum once a minute. For a number on a page, losing one minute is fine. For money it is not.
* Good to know: one row that everybody changes is worse than many rows. All writers wait for the same lock, and no number of machines helps.
assume: The version is made up.
flows: res:view>cust bad:cust>view@.8 bad:cust>view@1 bad:cust>view@1.2
set: 1=460/s, each one writes!
see: transact-3=When two people change one row
== Recap | Recap | Somebody pays. Choose who
Many reads for each write: prepare the answer, and accept slower writes and old copies. Many writes for each read: only append, and accept slower or later reads. Both: two shapes and a gap.
* One line: count rows for each table, then move the work to the side that happens less often.
flows: req:scan>q>db data:db>st>view@1.6 res:view>cust@3
?? A database is full because of its writes. A colleague adds two read copies. What happens to the load of the main machine? | It falls to a third, since three machines share the writes | It falls by half, since the copies take over the indexes | *It falls only by the reads that move to the copies | Each copy repeats every write. Only reads can be shared out. To divide writes you need fewer indexes, larger groups or shards.
?? A product page shows the average of 40,000 ratings. There are 900 views and two new ratings a second. Where does the work go? | *To the write: update a stored sum and count | To the read: add up the ratings for each view | To the copies: spread the adding over more machines | 900 reads for two writes. A stored sum and count costs each new rating one small update, and each view reads one row.
@lsm | B-tree or LSM tree | rank | green | Data
Two ways to put a row on a disk. One keeps everything in its place, the other writes first and tidies up later.
level: advanced
metrics: Bytes written per byte / Files per lookup / Range queries / Needs time for
learn: What a small change costs in a B-tree>2; How an LSM tree turns many small writes into one>3; Why a lookup can touch many files>4; Choose how to merge>5; What happens when merging falls behind>6
legend: req=new row, data=sorted file, res=lookup, job=merging, bad=waiting
nodes:
src 0,0 phone - bikes | 50,000 rental bikes report their position every five seconds.
bt 2,-2 cylb - B-tree pages | Sorted pages of 8 KB. A row has one place.
log 1,1 docs - log | Every new row is added at the end. Read only after a crash.
mem 2,0 green list Memtable~sorted, in memory | Holds the newest rows, in order.
new 4,0 cyl - new files | Written once, sorted inside, never changed.
comp 5,1 orange loop Compaction~merges | Reads several files and writes one, without the old versions.
old 4,2 cyl - merged files | Most of the data.
ask 3,1 laptop - support desk | "Where is bike 4711?"
edges: src>bt src>mem src>log mem>new new>comp comp>old ask>mem ask>new ask>old
== The disk | Problem | 1 MB of news, 80 MB of writing
50,000 rental bikes send their position every five seconds. That is 10,000 rows a second of 100 bytes, so **1 MB a second**. The disk has to write 80 MB a second, in 10,000 different places, and this one cannot keep up.
The rows have random keys. So each one belongs on a different page, and the database writes **a whole page of 8 KB** for 100 bytes.
* Key idea: the name of the database matters less than what it does on the disk with one small change.
assume: The company is made up. This is the worst case, in which each page gets one new row before it is written.
> 8,192 bytes / 100 bytes = 82 times
add: src bt
flows: req:src>bt bad:src>bt@.3 bad:src>bt@.6
set: 0=~80! 1=1 2=in order+ 3=-
== In place | Concept | B-tree: every row has a home
A **B-tree** keeps rows sorted in pages. To change a row, it finds the page, changes it in memory and writes the page back later. PostgreSQL and MySQL store their indexes like this.
That is very good for reading. A row is in **one place**, and its neighbours are on the same page. So lookups and ranges are quick, and they stay that way.
* Good to know: the cost of a write depends on the key. When keys grow with time, new rows share the last page, and one page write carries 80 of them. Random keys share nothing.
flows: req:src>bt
chips: bt=one place per row
see: index-2=How a B-tree finds a row
== Write first | Concept | LSM tree: collect, sort, add a file
An **LSM tree** never goes back to change a page. A new row goes to the end of a **log**, for safety, and into a sorted list in memory, the **memtable**. When the list is full, it is written as **one new sorted file**.
So thousands of small writes become one long write. RocksDB, Cassandra and many other stores work like this. Later the files are merged, so the row is written again a few times.
* Try it: let more new rows share a page, and see when the B-tree wins.
~ LSM tree in place of the B-tree
drop: bt
add: log mem new
assume: Rows of 100 bytes and pages of 8 KB. The LSM tree has three levels, and each merge rewrites about five bytes for each new one. Compression is left out.
flows: req:src>log req:src>mem data:mem>new@1.4
set: 0=~17+ 1=many! 2=must merge
lab: pagecost
== Lookups | Failure | "Where is bike 4711?" Ask twenty files
The newest position may be in the memtable, or in any file. So a lookup goes from **new to old** and stops at the first hit. A key that does not exist is the worst case, because every file must be asked.
A **Bloom filter** repairs this. It is a small table in memory for each file, which says "certainly not here" or "perhaps". With 10 bits for each key, it is wrong about once in 120.
* Try it: add files with and without a filter. Then ask for a range.
+ Bloom filter for each file
add: ask old
chips: new=perhaps; old=certainly not
assume: The lab shows files that are read for a key that does not exist, and a billion keys in the store. A lookup inside one file is counted as one read.
flows: res:ask>mem res:ask>new@.8 res:ask>old@1.6
set: 1=~1, with filter+ 2=all files!
lab: bloomread
== Merging | Trade-off | Three prices, and you can lower two
Old versions pile up, so a background job merges files. This is **compaction**, and there are two main styles. **Levelled:** merge early, so that each level is one sorted run. Reads and disk space are good, and every row is rewritten often. **Tiered:** wait until several files have gathered, then merge them once. Writing is cheap, and reads and disk space pay.
* Trade-off: tiered when rows pour in and few are read. Levelled when people look things up or the disk is expensive. A B-tree when reads and ranges come first and the writes fit.
+ Compaction in the background
add: comp
assume: The lab is a simple model. Real numbers depend on the keys and on how often the same row changes.
flows: job:new>comp>old res:ask>new@1.6
set: 0=you choose 3=merging
lab: compactpick
== Falling behind | Failure | Fast on Monday, stuck on Thursday
In the test, writes were very fast. The test took ten minutes, and merging had hardly begun. In real use new files arrive **faster than they are merged**. Lookups get slower day by day. Then the store slows down the writers to save itself.
Deleting does not help at once either. A delete is one more row, a **tombstone**, and the space comes back only after a merge.
* Good to know: test for hours, with a disk that is already full of data. Watch the number of files and the bytes waiting to be merged, not only the writes per second.
chips: new=60 files waiting
flows: req:src>mem data:mem>new@.6 bad:new>comp@1.2 bad:new>comp@1.5 bad:src>mem@2
set: 1=more each day! 3=more than it gets!
see: loadtest-4=Find the bend
== Recap | Recap | Tidy now, or tidy later
A B-tree tidies at each write, so reads stay simple. An LSM tree writes first and tidies in the background, so writes are cheap until the background falls behind.
* One line: ask how many rows share one page write. If the answer is "one", look at an LSM tree.
flows: req:src>log req:src>mem data:mem>new@1.4 job:new>comp>old@2.4 res:ask>mem@1
?? Rows arrive in the order of time, and the key begins with the time. Each day somebody reads ranges. Does an LSM tree save many writes here? | Yes, because a B-tree writes a full page for each of the rows | *Hardly, because new rows already share the last page | Yes, because ranges are read from the memtable first | With growing keys, about 80 rows go to disk with one page. The large advantage of an LSM tree comes from random keys.
?? A store with an LSM tree is quick for single keys and slow for ranges. The Bloom filters are on. Why? | The filters are too small for so many keys | *A filter can only answer for one exact key | The memtable does not keep its rows in order | "Is key 4711 in this file?" is a question for a filter. "Is anything between 4000 and 5000 here?" is not, so every file with a matching range is read.
@nearby | Search by place | globe | blue | Data
Find the nearest ones on a map without measuring the distance to all of them.
level: advanced
metrics: Rows for one search / Across the border / Crowded city / Things that move
learn: Why one sorted column is not enough>2; Turn a place into one key>3; Look over the edge>4; Choose the size of a cell>5; Split where it is crowded>6; Keep moving things apart>7
legend: req=search, data=rows, res=nearest three, bad=missed, job=new position
nodes:
u 0,0 phone - caller | Somebody has collapsed, and a defibrillator is needed.
api 1,1 blue server Search~measures at the end | Gets candidates, then measures the real distance.
tab 2,2 cylb - places | 400,000 defibrillators in the country.
cell 2,0 orange key Cells~place to key | Says which square of the map a place is in.
idx 3,1 green rank Index~sorted by cell | An ordinary index on the key of the cell.
mem 4,0 lilac clock Live places~last one only | Helpers on the move, in memory.
edges: u<>api api<>tab api<>cell:3- cell>idx:3- idx>tab:3- cell>mem/B
== The brief | Problem | Three results, 400,000 distances
An emergency app knows 400,000 defibrillators. Somebody calls: where are the nearest three? The database calculates the distance to **each one**, sorts them all and returns three. It takes two seconds, and a hundred people ask at the same time.
* Key idea: almost all of them are far away. A good index throws them out without looking at them.
assume: The app, the country and the numbers are illustrative.
add: u api tab
flows: req:u>api>tab data:tab>api@1.9 data:tab>api@2.1 data:tab>api@2.3 res:api>u@3.3
set: 0=all 400,000! 1=- 2=- 3=-
== One column | Failure | A band across the whole country
An ordinary index is sorted by one value. With an index on **latitude** you get all places between two lines: a band two kilometres high and as wide as the country. About 1,000 rows, for three results.
An index on latitude **and** longitude is hardly better. The first column is a range, so the second one is no longer sorted across it.
* Good to know: for a small table that is good enough. The trouble starts with many places or many searches.
chips: tab=a band, 1,000 rows
flows: req:u>api>tab data:tab>api@1.9 data:tab>api@2.1
set: 0=about 1,000
see: index-3=The order of columns
== Cells | Solution | Divide the map, and give each square a name
Cut the map into four squares, each of those into four again, and so on. Each step adds a sign to the name. So a place on the map becomes **one key**, and neighbours mostly have names that **begin the same**. A **geohash** works like this.
One key can be sorted. So an ordinary index finds all places of a cell in a few steps.
* Good to know: most databases have this built in, or an index of nested boxes, an **R-tree**. Use that before you write your own.
+ A cell for each place, with an index
add: cell idx
chips: cell=u33d8
flows: req:u>api>cell>idx>tab data:tab>api@4.1 res:api>u@5
set: 0=one cell+ 1=missed!
== The edge | Failure | The nearest one is ten metres away, in the next cell
The caller stands at the edge of a cell. The nearest device hangs across the street, in **another cell**. It is not in the result. And two neighbours at a large border can have names that are completely different.
So read the **cell and its eight neighbours**, then measure the real distance, and sort. If you find fewer than three, take a wider ring.
* Good to know: you may stop only when the third result is nearer than the edge of what you have read. Outside there could be something closer.
~ Nine cells in place of one
~ Measure the real distance at the end
chips: cell=1 + 8 neighbours
flows: req:u>api>cell>idx>tab req:cell>idx@2.2 req:idx>tab@3 data:tab>api@4.4 res:api>u@5.3
set: 0=nine cells 1=found+
== Size | Trade-off | Large cells waste rows, small cells waste steps
With **large** cells you read few cells, but most rows in them are too far away. With **small** cells the rows fit well, but to cover the same circle you must read many cells.
Choose the cell about as large as the distance that people usually search. If searches are very different, save the key of a small cell. Its beginning is the name of the larger one.
* Try it: search one kilometre around you, and change the size of the cells.
chips: cell=how large?
flows: req:u>api>cell>idx
lab: cellsize
== Crowded | Technique | The centre has 5,000, the forest has none
Cells of one size do not fit a country. In the city one cell is full, in the forest you search ring after ring and find nothing.
A **quadtree** splits a cell only when it is **full**, for example with more than 100 places. So cells are small in the city and large in the forest, and each search reads about the same amount.
* Good to know: if you divide the map among several servers, divide it by load and not by area. Otherwise one server gets the whole city.
~ Split only what is full
chips: cell=split when full
flows: req:u>api>cell>idx>tab data:tab>api@4.1
set: 2=small cells+
see: shard-4=When one shard is too hot
== On the move | Trade-off | Where it was, or where it is?
30,000 helpers also share their place, every five seconds. That is 6,000 writes a second, and each one is old after five. To write all of them into the index on disk would keep it busy with things that nobody reads.
Keep only the **last place, in memory**, and let it disappear after a minute without news. Change the cell only when a helper **crosses an edge**. You lose the path. If somebody needs it, write it elsewhere, in groups.
* Good to know: fewer reports save battery and load, and make the map older. Report often when somebody is moving and seldom when not.
+ Last place in memory, with an end
add: mem
chips: mem=6,000 a second
flows: job:cell>mem job:cell>mem@0.3 job:cell>mem@0.6 req:u>api>cell@0.2
set: 3=memory only+
== Recap | Recap | One key, nine cells, then measure
Turn a place into a key, read the cell and its neighbours, and measure at the end. Split where it is crowded, and keep what moves in memory.
* One line: the index finds candidates, and the real distance decides. For somebody on foot, that is the way and not the straight line.
flows: req:u>api>cell>idx>tab data:tab>api@4.1 res:api>u@5
?? A search reads only the cell of the caller. What goes wrong? | It reads too many rows in a forest | *It misses a near place across the edge | It finds the same place several times | The nearest place can be a few metres away in the next cell. Read the neighbours too, then measure.
?? An index on latitude and longitude still reads 1,000 rows for three results. Why? | The index is too large to fit in memory | *The first range leaves the second unsorted | Distances are rounded to whole kilometres | Inside a range of latitudes the longitudes are mixed. Cells solve it by making one sorted key out of both.
@transact | Transactions | lock | orange | Data
Several changes that happen together, even when a hundred people click at once.
level: intermediate
metrics: Half-done transfers / Two buyers, one seat / Waiting / Across services
learn: All or nothing>2; See the race>3; Lock or detect>4; Work across services>5
legend: req=request, data=write, bad=conflict, ctl=lock, alt=undo
nodes:
a 0,0 phone - Asha | Wants seat 14C.
b 0,2 phone - Ben | Wants seat 14C, at the same moment.
app 1,1 blue server Booking~service | Runs the steps of a booking.
db 2,0 cylb - seats | Who has which seat.
log 2,2 cyl - log on disk | Changes are written here before they are confirmed.
pay 3,1 green card Payment~other service | Has its own database.
und 4,0 pink loop Undo step~release seat | Runs if a later step fails.
edges: a<>app b<>app app<>db app>log app<>pay/A:5- pay>und und>db/A
== The brief | Problem | Money left one account and never arrived
A transfer is two writes: take 500 from Asha, give 500 to Ben. The server crashes between them. Now 500 has vanished.
* Key idea: some changes only make sense together. The database must guarantee it, because your code can stop at any line.
add: a app db
flows: req:a>app data:app>db@0.9 bad:app>db@1.9
set: 0=possible! 1=both win! 2=none+ 3=-
== All or none | Solution | Commit, or it never happened
Wrap the writes in a **transaction**. After COMMIT, all of them count. After a crash or ROLLBACK, none do.
The database first writes the changes to a **log on disk**. After a restart it finishes what was committed and removes the rest.
* Good to know: the letters are ACID: atomic, consistent, isolated, durable. Isolation is the one people get wrong.
+ BEGIN and COMMIT around both writes
+ Write-ahead log
add: log
flows: req:a>app data:app>log@0.9 data:app>db@1.8 res:db>app>a@2.7
set: 0=impossible+
== Race | Failure | Both saw it free, both bought it
Asha reads: seat 14C is free. Ben reads: free. Asha books. Ben books. Each transaction is correct on its own, and together they sell one seat twice.
In PostgreSQL the default level, **read committed**, does not stop this read-then-write pattern.
* Try it: run both bookings at each setting.
assume: The seat example is illustrative.
add: b
chips: db=14C free?
flows: req:a>app>db req:b>app>db@0.3 data:app>db@2 bad:app>db@2.4
set: 1=both win!
lab: race
== Protect | Technique | Take a lock, or notice the clash
**Lock the row** while you decide: `SELECT ... FOR UPDATE`. The second buyer waits, then sees that it is taken.
Or do it in **one statement**: update the seat only if it is still free, and check how many rows changed.
Or use the **serializable** level. The database notices the clash and cancels one, and your code must retry.
* Good to know: keep transactions short. Never wait for another service while you hold a lock.
+ Conditional update
~ Losers get a clear answer
chips: db=1 row changed
flows: ctl:app>db req:b>app@0.4 data:app>db@1.8 res:db>app>a@2.7
set: 1=one wins+ 2=short+
== Services | Trade-off | Two databases cannot commit together
The seat is in your database and the payment is in another service. No single transaction covers both.
Use a **saga**: reserve the seat, charge the card, confirm. If the charge fails, run the **undo step** and release the seat.
* Good to know: for a while, others can see the half-finished state. Give it an honest name, such as "reserved for 10 minutes".
+ Undo step for each action
add: pay und
drop: log
chips: und=release 14C
flows: req:a>app data:app>db@0.9 req:app>pay@1.6 bad:pay>und@3.4 alt:und>db@4.3
set: 3=undo steps+
== Recap | Recap | Together, alone, or undone
Inside one database, use a transaction and think about two users at once. Across services, plan the undo.
* One line: atomic protects you from crashes, isolation protects you from each other.
see: workflow-4=Retries in agent workflows
flows: req:a>app req:b>app@0.3 ctl:app>db@1 req:app>pay@1.9 res:db>app>a@3.6 bad:app>b@4.6
?? Two people withdraw 80 from an account with 100, and both succeed. What was missing? | A faster database for the two reads | *A lock or a check when writing | A backup from the night before | Both read 100 before either wrote. Lock the row, or update only where the balance is still at least 80.
?? A booking needs a hotel and a flight from two systems. The flight fails. What now? | Keep the hotel, and try the flight next week | *Cancel the hotel with a planned undo step | Hold a lock on both systems until it works | Two systems cannot commit together. A saga gives each step an action that undoes it.
@consist | Consistency | globe | pink | Data
When copies disagree, do you want an answer now or the right one?
level: advanced
metrics: Reads see / Network splits / Write waits for / Good for
learn: What "consistent" means here>1; Choose during a split>2; Tune with quorums>3; Merge what diverged>4; Decide for each feature>5
legend: req=write, res=read, data=copy, bad=refused or old, ctl=merge
nodes:
u1 0,0 phone - Mumbai | Books the last hotel room.
u2 4,0 phone - London | Looks at the same hotel.
n1 1,1 blue server Node 1~Mumbai | One copy of the data.
n2 2,0 blue server Node 2~Frankfurt | A second copy.
n3 3,1 blue server Node 3~London | A third copy.
m 2,2 green loop Merge~after a split | Brings copies back together.
edges: u1<>n1 u2<>n3 n1<>n2 n2<>n3 n1>m n3>m
== The brief | Problem | One room, two confirmations
A hotel site keeps copies of its data in three cities. Someone in Mumbai books the last room. Someone in London still sees it as free.
**Strongly consistent** means that everyone acts as if there were one copy. **Eventually consistent** means that the copies agree some time later.
* Key idea: this is about what users may see, not about correct data types.
assume: The hotel is illustrative.
add: u1 n1 n2 n3 u2
flows: req:u1>n1 data:n1>n2>n3@1 bad:n3>u2@0.8
set: 0=maybe old! 1=- 2=one copy 3=likes, views
== Split | Trade-off | The cable is cut. Answer or refuse?
The link between cities fails. London is asked for the room. It can **answer** with what it knows, and may be wrong. Or it can **refuse**, and be unavailable.
That is all the CAP theorem says: during a split you choose one of the two.
* Good to know: when nothing is broken there is still a choice, between speed and freshness. This wider view is called PACELC.
chips: n3=cut off
flows: req:u1>n1>n2 bad:n2>n3@1.9 bad:n3>u2@0.4
set: 1=choose one
== Quorum | Technique | Enough copies must overlap
Keep N copies. A write waits for **W** of them, a read asks **R** of them. If **R + W > N**, every read meets at least one copy with the latest write.
With N = 3, W = 2 and R = 2 you can lose one node and still read and write.
* Try it: find a setting that survives two lost nodes. Then look at what it costs.
+ Reads and writes by majority
assume: The overlap rule ignores some corner cases, such as failed partial writes.
chips: n2=2 of 3
flows: req:u1>n1 data:n1>n2@0.9 res:n2>n3@2 res:n3>u2@3
set: 0=the latest+ 2=2 of 3
lab: quorum
== Merge | Failure | Both sides kept writing. Now what?
After the split heals, there are two versions of a cart. **Last write wins** is easy and silently drops one.
Better: merge by meaning. The union of two carts is a sensible cart. Some data types are designed to merge without conflicts.
* Good to know: clocks on different machines differ. Do not trust timestamps to decide which came first.
+ A merge rule for each kind of data
add: m
chips: m=union of carts
flows: data:n1>m data:n3>m@0.2
set: 1=merge later+
== Decide | Solution | One product, different promises
Choose per feature, not per company. **Money, stock and seats**: strong, even if it waits. **Likes, views and presence**: eventual, always fast.
Ask what a wrong answer costs, and for how long it may be wrong.
* Good to know: a hotel may accept rare double bookings and pay for a taxi. That is a business decision, so ask the business.
~ Strong for bookings, eventual for counters
flows: req:u1>n1>n2 res:n2>n1>u1@2 res:n3>u2@0.5
set: 3=decided per feature+
== Recap | Recap | What may be old, for whom, how long?
Copies always lag a little. Choose per feature whether to wait or to answer, and plan how to merge.
* One line: strong costs time and availability, eventual costs surprises.
see: rag-5=Stale permissions in RAG
flows: req:u1>n1>n2 data:n2>n3@1.9 res:n3>u2@2.9
?? A like counter shows 998 in one city and 1,001 in another for a second. What do you do? | Lock the counter in each of the regions | *Nothing, because this delay harms nobody | Hide the counter until the regions agree | Nobody is harmed by a slightly old count. Save strong consistency for things where a wrong answer costs something.
?? Three copies, writes wait for two. How many must a read ask to see the newest value? | *Two, so that the sets overlap | One, because the writes already waited | None, if the clocks are in sync | 2 + 2 is more than 3, so at least one copy in the read has the latest write.
@offline | Changes without a network | doc | green | Data
Two people change the same notes, far from any signal. Join both, and lose nothing in silence.
level: advanced
metrics: Older change / Which came first / Sent twice / Same field, both changed
learn: How "the later one wins" loses work>1; Why clocks do not help>2; See if one knew of the other>3; Send changes, not copies>4; Join by meaning>5; Two people in one sentence>6; When to ask a person>7
legend: req=change, data=joined notes, bad=lost, ctl=question, res=up to date
nodes:
p 0,0 phone - Ana | Looks after the hives on the hill.
q 0,2 phone - Ben | Looks after the same hives, on other days.
sv 1,1 blue server Server~collects | Receives changes when there is a signal.
log 2,0 yellow list Changes~each with an ID | All changes of both, kept one by one.
mg 2,2 green loop Merge~by meaning | Joins changes by the kind of field.
as 3,1 pink users Ask~a person decides | Shows both versions when no rule fits.
edges: p<>sv q<>sv sv>log sv<>mg mg>as
== The brief | Problem | The later one wins, and the queen is gone
Two beekeepers share notes about 60 hives. On the hill there is no signal. Ana writes "no queen in hive 12". Ben corrects a telephone number in the same note. In the valley both phones send the **whole note**, and the server keeps the later one. Ben's copy never had Ana's line.
This rule is **last write wins**. It is simple, and it deletes work without telling anybody.
* Key idea: the problem is not that two people wrote. It is that one copy replaced the other.
assume: The beekeepers are illustrative.
add: p q sv
flows: req:p>sv req:q>sv@1.2 bad:sv>p@2.4
set: 0=replaced! 1=the clock says! 2=- 3=one is lost!
== Clocks | Failure | 10:07 was before 10:02
Ben's phone is six minutes fast. He wrote first, and his note says 10:07. Ana wrote later, and hers says 10:02. By the clock, Ben is the later one.
Clocks on two devices **never agree exactly**, and people change them by hand. And even with perfect clocks, "later" would not mean "better". Neither of them had seen what the other wrote.
* Good to know: a time is fine to show to a person. Do not let it decide whose work survives.
chips: p=10:02; q=10:07
flows: req:q>sv req:p>sv@1.2
set: 1=clocks lie!
== Who knew what? | Technique | Ask what each one had seen
Count the changes of each device. A note carries both counters, for example Ana 3, Ben 2. This is a **version vector**. Compare two notes:
If one has **every counter at least as high**, its writer knew the other note, and it is simply newer. If each is ahead in one counter, nobody knew of the other. Then they are **concurrent**, and must be joined.
* Try it: move the counters until neither side is newer.
+ A counter for each device
chips: p=Ana 3, Ben 1; q=Ana 2, Ben 2
flows: req:p>sv req:q>sv@0.4
set: 1=newer, or neither+
lab: versionpair
== Changes | Solution | Send what you did, not what you have
In place of the whole note, each phone keeps a list of **changes**: "hive 12: queen = missing". When there is a signal, it sends those that the server does not have yet.
Two changes to different fields no longer touch each other. Each has an **ID**, so one that arrives twice counts once. And it must be fine if they arrive in another order.
* Good to know: the phone shows the own change at once, and sends it later. The app works as if the network were always there.
+ A list of changes, each with an ID
add: log
chips: log=4 changes, none lost
flows: req:p>sv req:p>sv@0.3 req:q>sv@0.8 data:sv>log@1.8 data:sv>log@2.1 res:sv>q@2.8
set: 0=kept+ 2=counts once+
see: stream-2=A log that keeps everything
== By meaning | Technique | A number is not a list, and a list is not a text
Choose a rule for each **kind of field**. A count: add both changes, +3 and -2. A list: keep what either one added. A single value, such as a telephone number: one must win, but keep the other where a person can find it.
Deleting needs care. If Ana removes an item and Ben's old phone still has it, it comes back. So keep a mark that says "removed", a **tombstone**, until all devices have seen it.
* Try it: join the same two changes with both rules.
+ A rule for each kind of field
+ Marks for what was removed
add: mg
chips: mg=10 + 3 - 2
flows: req:p>sv req:q>sv@0.3 data:sv>mg@1.3 res:mg>sv@2.4 res:sv>p@3.3 res:sv>q@3.3
set: 3=a rule for each kind+
lab: mergekind
== One sentence | Concept | Two people in the same line
"After the third word" means another place once somebody else has added a word. There are two known ways. With **operational transformation** a server puts the changes in order, and moves each position to fit. With a **CRDT** each letter has its own ID, and a change says "after letter 81", so no server is needed to agree.
**Trade-off:** the first keeps the text small but needs the server. The second works between devices that are long apart, but carries more data with each letter. Take the second if being without a network is normal, and a finished library in both cases.
* Good to know: both make sure that all devices show the **same** text. Neither makes sure that it still makes sense.
chips: p=adds a word; q=adds a word
flows: req:p>sv req:q>sv@0.2 res:sv>q@1.2 res:sv>p@1.4
== Ask | Trade-off | Join it quietly, or ask?
Ana writes "queen is there", Ben writes "no queen". A program can pick one, but only a person knows what was in the hive. So show **both**, with name and day.
But each question costs attention. Who gets twenty of them presses the first button. So join in silence where a mistake is small and easy to see. Ask where a wrong value leads to a wrong action.
* Good to know: show what was joined in silence as well, in a list that can be undone. Trust comes from being able to look.
+ Both versions for a person, if it matters
add: as
chips: as=which one is true?
flows: data:sv>mg ctl:mg>as@1
set: 3=a person, if it matters+
== Recap | Recap | Keep changes, compare what was known, join by meaning
Send changes with IDs. Let counters and not clocks say if one is newer. Join each kind of field by its own rule, and ask a person only when it matters.
* One line: nothing may disappear without somebody being able to see it.
see: chat-4=One chat on several devices
flows: req:p>sv req:q>sv@0.3 data:sv>log@1.2 data:sv>mg@1.4 res:mg>sv@2.6 res:sv>p@3.5
?? One note carries Ana 4, Ben 1. The other carries Ana 3, Ben 2. What does that mean? | The first is newer, since 4 is the highest | *Neither is newer, so both must be joined | The second is newer, since Ben wrote last | Each side has a change that the other had not seen. No rule about time can make one of them the successor.
?? Ana removed a hive from the list. A week later Ben's phone sends its old list, and the hive is back. What was missing? | A clock that is the same on both phones | *A mark that says the hive was removed | A faster network between both of them | Without a mark, "never heard of it" and "removed" look the same. The mark must stay until each device has seen it.
*/});

// Labs
{
const RACE = {
  none: [['Asha reads: 14C is free', 'Ben reads: 14C is free', 'Asha writes: 14C = Asha', 'Ben writes: 14C = Ben'], 'Both get a confirmation. Two people, one seat.', 'bad'],
  lock: [['Asha locks the row, reads: free', 'Ben waits for the lock', 'Asha writes and commits', 'Ben reads: taken'], 'Ben waits a moment, then sees that it is gone.', 'good'],
  cond: [['Asha: set 14C = Asha if it is free', '1 row changed', 'Ben: set 14C = Ben if it is free', '0 rows changed'], 'One statement each. Ben is told at once.', 'good'],
  ser: [['Asha reads: free', 'Ben reads: free', 'Asha writes and commits', 'Ben writes: serialization error'], 'The database notices the clash. Your code must try again, and then sees "taken".', 'good']
};
const KEYS = { user: [['Shard 1', 34], ['Shard 2', 32], ['Shard 3', 34]], country: [['Shard 1: India', 71], ['Shard 2: Nepal', 21], ['Shard 3: Iceland', 8]], date: [['Shard 1: January', 2], ['Shard 2: February', 3], ['Shard 3: today', 95]] };
const PICK = { orders: ['Orders and payments', 'Relational (SQL)', 'Several rows must change together, and the rules matter.'], cart: ['Carts for 50M users', 'Key-value', 'One key, one value, enormous traffic, no joins.'], menu: ['Search menus with typos', 'Search engine', 'Ranking and fuzzy text. Fed from the main database, never the only copy.'], rep: ['Revenue by city, 3 years', 'Warehouse (columns)', 'Reads a few columns of billions of rows. Slow for single rows.'], iot: ['A reading per second, 1M sensors', 'Wide-column', 'Huge write volume, always read by sensor and time.'], who: ['Friends of friends', 'Graph, or SQL if shallow', 'Many hops along connections. For one or two hops, SQL is fine.'] };
// Storage: what a write, a read and a merge cost, and where the load lands.
const LEVELLED_WRITES = 2 + 3 * 5;
const COMPACTION = {
  lev: ['Levelled', (t, l) => 2 + l * t / 2, (t, l) => l + 3, t => 1 / t],
  tier: ['Tiered', (t, l) => 1 + l, (t, l) => l * t / 2, () => 1]
};
const FIELDS = { count: ['Jars of honey: 10', 'Ana: 3 more', 'Ben: 2 fewer', '8', '11'], list: ['To buy: sugar', 'Ana adds frames', 'Ben adds gloves', 'sugar, gloves', 'sugar, frames, gloves'], value: ['Queen: not checked', 'Ana: there', 'Ben: missing', 'missing', 'both, and a person decides'] };

Object.assign(LABS, {
  btree: { title: 'Find one row', init: { n: 8 }, ui: [range('n', 'Rows in the table', 3, 10, 1, v => short(10 ** v))],
    out: s => { const n = 10 ** s.n, scan = n / 100, idx = Math.max(1, Math.ceil(Math.log(n) / Math.log(300))) + 1; return bar('Scan: pages read', s.n / 10 * 100, short(Math.max(1, scan)), 'bad') + bar('Index: pages read', idx / 60 * 100, idx, 'g') + figs([['Scan takes', secs(scan * .0001), scan > 1e4 ? 'bad' : ''], ['Index takes', num(idx * .1, 1) + ' ms', 'g']]) + say('The scan bar is on a log scale. Real scans run in parallel and read ahead, but they still grow with the table.'); } },
  lag: { title: 'Will I see my own comment?', init: { lag: 200, gap: 100, own: false }, ui: [range('lag', 'Replica is behind by', 0, 2000, 50, v => v + ' ms'), range('gap', 'Page reloads after', 0, 2000, 50, v => v + ' ms'), toggle('own', 'Read from the leader after a write')],
    out: s => { const ok = s.own || s.gap >= s.lag; return figs([['Read goes to', s.own ? 'leader' : 'replica'], ['Comment is', ok ? 'there' : 'missing', ok ? 'g' : 'bad']]) + verdict(ok, s.own ? 'Always there. The leader does some extra reads.' : 'The replica had caught up in time. This time.', `The replica needs ${s.lag - s.gap} ms more. The user posts it again.`); } },
  shardkey: { title: 'Today\'s writes on three shards', init: { k: 'date' }, ui: [seg('k', 'Shard by', [['user', 'User ID, hashed'], ['country', 'Country'], ['date', 'Date']])],
    out: s => KEYS[s.k].map(([n, v]) => bar(n, v, v + '%', v > 60 ? 'bad' : 'g')).join('') + verdict(s.k === 'user', 'Even. And "all data of one user" is on one shard.', s.k === 'date' ? 'You pay for three machines and use one.' : 'The busy shard decides your limit.') },
  ring: { title: 'Add one shard', init: { n: 3 }, ui: [range('n', 'Shards today', 2, 20, 1)],
    out: s => bar('hash mod N: keys that move', s.n / (s.n + 1) * 100, Math.round(s.n / (s.n + 1) * 100) + '%', 'bad') + bar('Consistent hashing', 100 / (s.n + 1), Math.round(100 / (s.n + 1)) + '%', 'g') + say(`With 1 TB on ${s.n} shards, that is ${num(1000 * s.n / (s.n + 1))} GB against ${num(1000 / (s.n + 1))} GB over the network.`) },
  pickdb: { title: 'Pick a workload', init: { w: 'orders' }, ui: [seg('w', 'What the app does', Object.entries(PICK).map(([k, v]) => [k, v[0]]))], out: s => figs([['Good fit', PICK[s.w][1], 'g']]) + say(PICK[s.w][2]) },
  race: { title: 'Two buyers, seat 14C', init: { m: 'none' }, ui: [seg('m', 'Protection', [['none', 'Read, then write'], ['lock', 'Lock the row'], ['cond', 'Conditional update'], ['ser', 'Serializable']])],
    out: s => { const [t, m, c] = RACE[s.m]; return rows(t.map((x, i) => [`${i + 1}. ${x}`, '', s.m === 'none' && i === 3 ? 'bad' : ''])) + say(m, c); } },
  quorum: { title: 'Copies that must answer', init: { n: 3, w: 2, r: 2 }, ui: [range('n', 'Copies (N)', 1, 7, 1), range('w', 'Write waits for (W)', 1, 7, 1), range('r', 'Read asks (R)', 1, 7, 1)],
    out: s => { const w = Math.min(s.w, s.n), r = Math.min(s.r, s.n), ok = r + w > s.n; return figs([['R + W', `${r + w} ${ok ? '>' : '≤'} ${s.n}`, ok ? 'g' : 'bad'], ['Writes survive', `${s.n - w} lost`, s.n - w ? '' : 'o'], ['Reads survive', `${s.n - r} lost`, s.n - r ? '' : 'o']]) + verdict(ok, 'Each read meets at least one copy with the latest write.', 'A read can miss the latest write completely.') + (s.w > s.n || s.r > s.n ? say(`Limited to ${s.n}, because there are only ${s.n} copies.`) : ''); } },
  whereload: { title: 'Where does the work land?', init: { r: 20, w: 2, i: 3, n: 1, h: 1 }, ui: [range('r', 'Reads', 0, 50, 1, v => v + 'K/s'), range('w', 'Writes', 0, 10, .5, v => num(v, 1) + 'K/s'), range('i', 'Indexes', 0, 10, 1), range('n', 'Read copies added', 0, 9, 1), range('h', 'Shards', 1, 8, 1)],
    out: s => { const write = s.w * (1 + s.i) / s.h, read = s.r / s.h / (s.n + 1), all = write + read, top = Math.max(10, all); return bar('Writes, repeated by each copy', share(write, top), num(write, 1) + 'K', 'o') + bar('Reads, shared by the copies', share(read, top), num(read, 1) + 'K', 'g') + figs([['Each machine does', num(all, 1) + 'K/s', all > 10 ? 'bad' : 'g'], ['Machines', (s.n + 1) * s.h]]) + say(all <= 10 ? 'It fits. Now ask what happens when one machine is missing.' : write > 10 ? 'The writes alone are too much. Another copy repeats them. Fewer indexes or more shards help.' : 'The writes fit. More copies, or a cache, can take the reads.', all > 10 ? 'bad' : ''); } },
  batchwrite: { title: 'Save in groups', init: { ms: 0, early: true }, ui: [range('ms', 'Collect for', 0, 1000, 20, v => v ? v + ' ms' : 'not at all'), toggle('early', 'Say "saved" before the commit')],
    out: s => { const per = Math.max(1, 4 * s.ms), commits = 4000 / per, lost = s.early && s.ms ? per : 0; return bar('Commits', share(commits, 4000), num(commits) + '/s', commits > 1000 ? 'bad' : 'g') + figs([['Rows in one commit', num(per)], ['A scanner waits up to', s.early ? 'no time' : s.ms + ' ms', !s.early && s.ms > 200 ? 'o' : 'g'], ['Lost in a crash', num(lost) + ' rows', lost ? 'bad' : 'g']]) + say(!s.ms ? 'One commit for each scan. Safe, and the disk must confirm 4,000 times a second.' : lost ? 'The scanner has forgotten these rows, because you said that they were saved.' : 'Nothing is lost. The scanner keeps the row until you confirm it, and pays with waiting.', lost ? 'bad' : ''); } },
  pagecost: { title: 'Bytes on disk for each new byte', init: { k: 1 }, ui: [range('k', 'New rows that share a page write', 1, 80, 1)],
    out: s => { const b = 1 + 8192 / (100 * s.k), top = 83, win = b < LEVELLED_WRITES; return bar('B-tree', share(b, top), num(b, 1) + ' times', win ? 'g' : 'bad') + bar('LSM tree, levelled', share(LEVELLED_WRITES, top), LEVELLED_WRITES + ' times', win ? '' : 'g') + figs([['10,000 rows/s, B-tree', num(b, 1) + ' MB/s'], ['10,000 rows/s, LSM', LEVELLED_WRITES + ' MB/s']]) + say(s.k === 1 ? 'Random keys: each row pulls its own page to the disk.' : win ? 'Enough neighbours on each page. The B-tree writes less, and it reads better too.' : 'Better, and the LSM tree still writes less.'); } },
  bloomread: { title: 'Files read for one question', init: { n: 20, b: 0, q: 'key' }, ui: [range('n', 'Files', 1, 40, 1), range('b', 'Filter bits for each key', 0, 16, 1), seg('q', 'Question', [['key', 'One key'], ['range', 'A range']])],
    out: s => { const wrong = .6185 ** s.b, r = s.q === 'key' ? s.n * wrong : s.n; return bar('Files read', share(r, 40), num(r, 2), r > 2 ? 'bad' : 'g') + figs([['Filter is wrong in', s.b ? num(wrong * 100, 2) + '%' : 'no filter'], ['Memory for the filters', num(s.b / 8, 2) + ' GB']]) + say(s.q === 'range' ? 'A filter knows single keys only. Fewer files, so more merging, is what helps a range.' : !s.b ? 'Every file is opened, to find nothing.' : r < .5 ? 'Most lookups touch no file at all for a key that is not there.' : 'Better. A few more bits cost little memory.', r > 2 ? 'bad' : ''); } },
  compactpick: { title: 'Merge early or merge late', init: { m: 'lev', t: 10, l: 3 }, ui: [seg('m', 'Style', Object.entries(COMPACTION).map(([k, v]) => [k, v[0]])), range('t', 'Each level is larger by', 4, 12, 2, v => v + ' times'), range('l', 'Levels', 2, 5, 1)],
    out: s => { const [, w, r, x] = COMPACTION[s.m], a = w(s.t, s.l), b = r(s.t, s.l), c = x(s.t) * 100; return bar('Written per byte', share(a, 32), num(a, 1) + ' times', a > 12 ? 'bad' : 'g') + bar('Sorted runs to ask', share(b, 32), num(b), b > 8 ? 'bad' : 'g') + bar('Extra space, at worst', c, num(c) + '%', c > 50 ? 'bad' : 'g') + say(s.m === 'lev' ? 'Good to read and small on disk. The disk is busy with rewriting.' : 'Cheap to write. A range must ask every run, and a large merge needs free space for a second copy.'); } },
  versionpair: { title: 'Is one of them newer?', init: { a: 3, b: 1, c: 2, d: 1 }, ui: [range('a', 'Note 1: changes by Ana', 0, 4, 1), range('b', 'Note 1: changes by Ben', 0, 4, 1), range('c', 'Note 2: changes by Ana', 0, 4, 1), range('d', 'Note 2: changes by Ben', 0, 4, 1)],
    out: s => { const one = s.a >= s.c && s.b >= s.d, two = s.c >= s.a && s.d >= s.b; return figs([['Note 1', `Ana ${s.a}, Ben ${s.b}`, 'o'], ['Note 2', `Ana ${s.c}, Ben ${s.d}`, 'l']]) + (one && two ? say('The same version. Nothing to do.', 'good') : one || two ? say(`Note ${one ? 1 : 2} is newer. It knew everything in the other one.`, 'good') : say('Neither is newer. Each has a change that the other never saw, so join them.', 'warn')); } },
  mergekind: { title: 'Two changes, one result', init: { k: 'count', m: false }, ui: [pick('k', 'Field', { count: ['A count'], list: ['A list'], value: ['One value'] }), toggle('m', 'Join by meaning')],
    out: s => { const [was, a, b, last, both] = FIELDS[s.k]; return rows([['Before', was], ['On the hill', a], ['In the garden, sent later', b], ['Result', s.m ? both : last, s.m ? 'good' : 'bad']]) + verdict(s.m, 'The work of both is still there.', 'The later one wins, and the change of Ana is gone.'); } },
  cellsize: { title: 'One kilometre around you', init: { s: 4, d: 20 }, ui: [range('s', 'Side of a cell', .25, 8, .25, v => num(v, 2) + ' km'), range('d', 'Places in each square kilometre', 1, 200, 1)],
    out: s => { const n = (2 * Math.ceil(1 / s.s) + 1) ** 2, read = n * s.s ** 2 * s.d, near = Math.PI * s.d; return figs([['Cells to read', num(n), n > 25 ? 'bad' : 'g'], ['Places to measure', num(read), read > 10 * near ? 'bad' : 'g'], ['Really within 1 km', num(near)]]) + (n > 25 ? say('Many small reads for one search.', 'bad') : verdict(read <= 10 * near, 'Few cells, and not much is thrown away.', 'Most of what you read is too far away.')); } }
});
}
