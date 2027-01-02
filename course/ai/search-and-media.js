courseText('ai/search-and-media', () => {/*
@multimodal | Multimodal search | image | lilac | Search and media
Type words, find the exact second in a video.
level: advanced
metrics: Searches by / Finds in video / Exact names / Result opens
learn: One space for words and pictures>2; Break a video into searchable parts>3; Add keywords and rerank>4; Return a timestamp>4
legend: req=query, data=embeddings, res=results
nodes:
media 0,2 docs - images, video | The library to search.
split 1,1 green filter Split video~shots, speech | Cuts video into shots and transcribes the audio.
ienc 2,2 yellow chip Image encoder~CLIP | Turns images and keyframes into vectors.
index 3,1 cylb - shared index | Vectors and text, each with a timestamp.
tenc 4,0 yellow chip Text encoder~same space | Turns the query into a vector in the same space.
user 5,1 laptop - searcher | Types plain words, and lands on the right second.
rank 4,2 blue rank Rerank~hybrid | Merges vector and keyword hits, then reorders.
edges: media>split split>ienc ienc>index user>tenc tenc>index index>rank rank>user split>index/B
== The brief | Problem | The file is called IMG_4032
Keyword search needs words, and pictures have none. Searching "red bag on a beach" returns nothing, although you have twenty such photos.
Tagging by hand does not scale, and nobody tags what you will search for next year.
* Key idea: put words and pictures into the same space, so that they can be compared.
add: user tenc
flows: req:user>tenc
set: 0=file name! 1=no! 2=yes 3=a file
== One space | Concept | Words and pictures, one map
**CLIP** and SigLIP train a text encoder and an image encoder together. A photo of a beach and the words "a beach" land close to each other.
Embed the library once. At search time embed only the query, and take the nearest pictures.
* Good to know: both encoders must come from the same trained pair. Vectors from different models cannot be compared.
+ Image encoder and shared index
+ Text encoder for the query
add: ienc index
flows: data:ienc>index data:ienc>index@0.4 req:user>tenc>index@0.8
set: 0=meaning+
== Video | Technique | A video is pictures, speech and scenes
One vector for an hour of video means nothing. **Split it into shots**, embed the keyframes, transcribe the speech and caption the scenes.
Store each piece with its timestamp.
**Trade-off:** More pieces for each video find more moments, and cost storage and time in the search. Begin with speech and one picture per shot. Add captions when real searches fail.
* Try it: turn sources on and off, and see which questions stop working.
+ Shot splitter and speech to text
+ A timestamp on every piece
assume: The clips and matches in the lab are made up.
add: media split
flows: data:media>split>ienc>index data:split>index@1.4 data:split>index@1.8
set: 1=by shot+
lab: mm
== Hybrid | Solution | Meaning plus exact words
Vectors find "celebration". They are weak on "Q3 townhall" or a product code. Add **keyword search** on titles, tags and transcripts, merge the two, then rerank.
The result links to the **second**, not to the file.
* Good to know: show the matching frame or sentence next to each result. People trust what they can check.
+ Keyword search and reranker
~ Results link to a timestamp
add: rank
chips: rank=vector + words
flows: req:user>tenc>index data:index>rank@1.8 data:index>rank@2 res:rank>user@2.9
set: 2=yes+ 3=the exact second+
see: rag-6=Words and vectors in documents
== Recap | Recap | Encode once, search by meaning
Split, encode and index offline. At query time run one small encoder, a hybrid search and a rerank.
* One line: different encoders, one shared space, and a timestamp on every hit.
flows: data:media>split>ienc>index req:user>tenc>index@0.6 data:index>rank@2.4 res:rank>user@3.2
?? Search finds the right video but opens it at 0:00. What was skipped? | A bigger encoder for the video frames | *Indexing the shots with their timestamps | A keyword index on the titles of the videos | If the whole video is one item, the best you can return is the file. Index the pieces and keep their times.
?? "Invoice 8841" finds pictures of invoices, but not that one. What do you add? | A larger embedding for each picture | More pictures of invoices in the training set | *A keyword index on the text in the picture | Vectors carry meaning, and a number has little of it. Exact text needs an exact match.
@shop | E-commerce search | cart | orange | Search and media
"Red running shoes under 3k for men" must become filters, in a few hundred milliseconds.
level: advanced
metrics: Understands filters / Finds model numbers / Answers in / Zero results
learn: Turn words into filters>2; Combine exact and fuzzy search>3; Rank for relevance and business>4; Keep the big LLM offline>5
legend: req=query, data=candidates, res=results, job=nightly job
nodes:
user 0,0 phone - shopper | Types fast, misspells, and leaves quickly.
parse 1,1 green filter Query parser~small model | Pulls out colour, category, price and gender. Results are cached.
cache 0,2 cyl - parse cache | Popular queries are already parsed.
bm 2,0 blue list BM25~exact terms | Finds brands and model numbers.
vec 2,2 blue search Vectors~meaning | Finds "jogging trainers" for "running shoes".
rank 3,1 orange rank Ranker~learned | Orders by relevance, clicks, conversion, margin and stock.
cat 4,2 cylb - catalogue | Products with stock, price and enriched attributes.
llm 4,0 yellow chip Large LLM~offline | Enriches product data at night. Never on the live path.
edges: user<>parse parse<>cache parse>bm parse>vec bm>rank vec>rank rank<>cat llm>cat/A
== The brief | Problem | Text search takes "under 3k" literally
A shopper types "red running shoes under 3k for men". Plain text search looks for the word "under", and shows women's boots with "3k" in the title.
We need to understand the sentence, and still answer in a few hundred milliseconds.
* Key idea: most words in a shopping query are filters, not search terms.
add: user parse
flows: req:user>parse
set: 0=no! 1=yes 2=fast 3=empty page!
== Parse | Solution | Turn the sentence into filters
A **small model** maps the query to colour, category, price and gender. What remains is the real search text.
The same queries come again and again, so **cache the parse**.
* Try it: type your own query. The lab uses simple rules where a real system uses a small model.
+ Query parser
+ Cache for popular queries
assume: The lab's rules are a simplified stand-in.
add: cache
chips: parse=colour, price
flows: req:user>parse data:parse>cache@0.9 data:cache>parse@1.7
set: 0=yes+
lab: shopq
== Retrieve | Technique | Exact for brands, vectors for meaning
**BM25** nails brands and model numbers. **Vectors** connect "trainers" with "running shoes". Run both, with filters for stock and price applied inside the search.
* Good to know: an out-of-stock item on page one costs you twice, a wasted slot and an annoyed shopper.
+ BM25 and vector retrieval
add: bm vec
flows: req:user>parse>bm req:parse>vec@0.9
set: 1=yes+
see: rag-6=Joining two result lists
== Rank | Trade-off | Relevant, available and worth selling
A **learned ranker** weighs relevance, click rate, conversion, margin and availability.
Push margin too far and shoppers stop trusting the results. Judge it with NDCG on labelled queries and with revenue per search in live tests.
* Good to know: for zero results, relax a filter, fix the spelling or suggest related items. Never show an empty page.
+ Learned ranker
+ Fallbacks for zero results
add: rank cat
flows: data:bm>rank data:vec>rank@0.2 data:cat>rank@1 
set: 3=relaxed and explained+
== Latency | Failure | A large LLM on every keystroke
Calling a large model for each query adds a second and a large bill. Shoppers leave.
Use it **offline**: write better descriptions, fill in missing attributes, group products. The live path uses small models and caches only.
* Key idea: move intelligence to the time when nobody is waiting.
+ Nightly enrichment by a large model
~ No large model on the live path
assume: The one-second figure is an estimate.
add: llm
chips: llm=runs at night
flows: job:llm>cat req:user>parse>bm@0.8 data:bm>rank@2.4
set: 2=~100s of ms+
== Recap | Recap | Parse, retrieve, rank, enrich offline
Small models understand the query, two retrievers find candidates, a learned ranker orders them, and the big model works at night.
* One line: keep big LLMs off the hot path for each query.
flows: req:user>parse>bm req:parse>vec@0.9 data:bm>rank@1.8 data:vec>rank@2 job:llm>cat@0.5 data:cat>rank@2.6
?? Where does a large LLM help most here? | Ranking the results of each live search | *Enriching product data before anyone searches | Replacing keyword search for brand names | Offline, it can take seconds per product and its result is reused by every search. On the live path it is too slow and too expensive.
?? "Red shoes under 3k" returns shoes for 9,000. What is the repair? | *Turn the price into a filter before the search | Add the word "cheap" to the search embedding | Sort the whole result list by price | A price limit is a condition, not a meaning. Filters apply it exactly.
@recs | Recommendations | rank | yellow | Search and media
From millions of items to twenty, in the time it takes to open an app.
level: advanced
metrics: Items scored / Fresh signals / New items / Feed looks
learn: Why it must be a funnel>2; How two towers retrieve>3; Rank and re-rank>4; Handle new items and live signals>5
legend: req=user, data=candidates, res=feed, job=events
nodes:
user 0,0 phone - viewer | Opens the app and expects a good feed at once.
cand 1,1 blue filter Retrieve~to ~1,000 | Two-tower search, co-visits and popular items.
items 0,2 cylb - item vectors | Item tower output, computed in advance.
rank 2,0 orange rank Rank~to ~100 | A heavier model with rich features.
rer 3,1 green list Re-rank~to ~20 | Diversity, business rules and freshness.
feat 2,2 cyl - feature store | User and item features, updated in seconds.
stream 4,2 pink loop Stream~Kafka, Flink | Turns clicks into features.
feed 4,0 phone - feed | The final twenty, and every click on them.
edges: user>cand items>cand cand>rank feat>cand feat>rer rank>rer rer>feed feed>stream/A stream>feat/B
== The brief | Problem | Ten million items, a hundred milliseconds
The best model would score every item for every user. With millions of items that takes minutes, and the app opens now.
* Key idea: spend little on many items, and a lot on few.
assume: The figures are illustrative.
add: user cand items
flows: req:user>cand data:items>cand@0.6
set: 0=all of them! 1=yesterday! 2=never shown! 3=all alike!
== Funnel | Numbers | Millions, a thousand, a hundred, twenty
Each stage costs more per item, so it sees fewer items. **Retrieve** about 1,000, **rank** to 100, **re-rank** to 20.
* Try it: send more candidates to the ranker and watch the time grow.
+ Retrieval, ranking and re-ranking
assume: The lab assumes 10M items, 5 ms for retrieval and 0.02 ms per ranked item.
add: rank rer feed
flows: req:user>cand data:cand>rank@0.9 data:cand>rank@1.1 data:cand>rank@1.3 data:rank>rer@2 data:rank>rer@2.2 res:rer>feed@3
set: 0=~1,000 ranked+
lab: funnel
see: shop-4=Ranking what can be sold
== Two towers | Technique | Meet in the middle with a dot product
One network turns the user into a vector, another turns each item into a vector. The score is their **dot product**.
Item vectors are computed **in advance** and stored in a nearest-neighbour index. At request time only the user tower runs.
* Trade-off: the towers never see user and item together, so they miss fine detail. The ranker makes up for it.
+ Item vectors computed ahead
chips: cand=user · item
flows: data:items>cand req:user>cand@0.3 data:cand>rank@1.4
== Rank | Solution | The best twenty is not the top twenty
The ranker uses rich features to predict clicks or watch time. On its own it fills the feed with twenty versions of the same video.
**Re-ranking** adds diversity, business rules and freshness.
* Good to know: optimise only for clicks and you get clickbait. Watch retention as well.
~ Diversity and freshness rules
add: feat
flows: data:cand>rank data:feat>rer@0.5 data:rank>rer@1 res:rer>feed@2
set: 3=varied+
== Live | Failure | You bought the tent. It still shows tents
If features update nightly, the feed ignores what you did a minute ago. **Stream** clicks through Kafka and Flink into the feature store, so the session counts within seconds.
New items have no clicks. Use their **content embeddings**, and reserve a few slots for exploration.
* Good to know: LLMs help offline, with item descriptions and with explanations such as "because you watched".
+ Click stream into features
+ Exploration slots
add: stream
chips: feat=seconds old
flows: job:feed>stream>feat data:feat>cand@2.7 
set: 1=seconds old+ 2=explored+
== Recap | Recap | Retrieve cheap, rank rich, stay fresh
Three stages narrow the choice, precomputed vectors make the first one fast, and the click stream closes the loop. Judge changes with A/B tests on retention and diversity, not only on clicks.
* One line: two-tower retrieval, then ranking, with LLMs offline.
flows: req:user>cand data:items>cand@0.2 data:cand>rank@1.2 data:rank>rer@2.2 res:rer>feed@3 job:feed>stream>feat@4
?? A new video gets no views at all. What helps? | A larger ranking model with more features | *Content embeddings and a few exploration slots | More popular items from the retrieval step | With no clicks, only its content says who may like it. Exploration slots then collect the first real signals.
?? Why not run the best ranking model on all ten million items? | It would rank popular items too low | *It is too slow, so a cheap step picks candidates | It needs clicks that most of the items never had | At a hundred milliseconds you can score hundreds of items well, or millions roughly. The funnel does both.
@image | Image, music and video generation | play | pink | Search and media
Each job takes seconds to minutes on a GPU, so nobody waits on an open request.
level: advanced
metrics: API replies / Time per image / Unsafe prompts / Peak hour
learn: How diffusion works>2; Make the API asynchronous>3; Size the GPU pool>4; Check both prompt and output>5
legend: req=prompt, job=job, data=image, res=result link, bad=blocked
nodes:
user 0,0 laptop - creator | Sends a prompt, then watches the progress.
api 1,1 orange gate API~returns job ID | Answers at once with a job ID.
safe 2,0 pink shield Prompt check~classifier | Blocks violence, minors and real people.
q 3,1 green list Job queue~by plan | Priority by plan: fast, or relaxed.
gpu 4,2 yellow chip GPU workers~denoise | Encode the text, denoise, decode to pixels.
out 5,1 pink shield Output check~+ watermark | Scans the result and adds provenance data.
cdn 4,0 cyl - storage + CDN | Images with prompt, seed and model version.
edges: user<>api api>gpu:2-2 api>safe safe>q q>gpu gpu>out out>cdn api>gpu/A:2-2
== The brief | Problem | Thirty seconds is a long time to hold a connection
A chat reply streams word by word. An image appears only when it is finished, and a video may take minutes.
Hold an open request for that long and browsers time out, retries pile up, and one spike takes down the API.
* Key idea: generation is a job, not a request.
add: user api
flows: req:user>api
set: 0=when done! 1=- 2=accepted! 3=falls over!
== Diffusion | Concept | Start from noise, remove a little
The model begins with pure noise and removes some at each step, guided by your text. It works in a small **latent**, and a decoder turns that into pixels.
Cost is roughly steps × cost per step × resolution. Distilled models need **1 to 4 steps instead of 25 to 50**.
**Trade-off:** Fewer steps are faster and cheaper, and fine detail suffers. Use few for previews, and many for the picture that the user keeps.
* Good to know: video adds time as a dimension. Music uses audio tokens or diffusion. Both cost far more per second of output.
+ One GPU worker
add: gpu
pos: gpu=2,0
flows: req:user>api>gpu
set: 1=steps × cost
== Async | Solution | Take a ticket
The API checks the prompt, queues the job and **returns a job ID** at once. The client polls, or gets progress over a websocket.
The queue absorbs spikes. Paid plans go first, and relaxed jobs use idle GPUs.
* Good to know: store the prompt, seed and model version, so that you can make the same image again.
+ Job queue with priorities
+ Results in storage behind a CDN
add: safe q cdn out
chips: api=job 8841
flows: req:user>api res:api>user@0.8 job:api>safe>q>gpu@1 data:gpu>out>cdn@4 res:api>user@6
set: 0=at once+ 3=queues+
see: queue-2=Queues and workers
== Capacity | Numbers | A million images a day
At 4 images per job, 1M images is 250K jobs a day: about 3 per second, or 9 at peak. If a GPU needs 5 seconds per job, that is about **45 GPUs** plus headroom.
* Try it: drop the steps from 30 to 4 and see what distillation is worth.
~ GPUs sized for the peak
assume: The time per step is an assumption, set so that 30 steps take 5 seconds.
flows: job:q>gpu job:q>gpu@0.3 job:q>gpu@0.6 data:gpu>out>cdn@1.5
set: 1=~5 s for 4+
lab: gpuimg
== Safety | Failure | Harmless words, harmful picture
A prompt filter alone is not enough. A harmless prompt can still produce a harmful image.
Check **both ends**: classify the prompt, then scan the output and compare it with hashes of banned content. Add an invisible **watermark** and C2PA metadata, so others can tell that it was generated.
* Good to know: each medium has its own risk. Images: deepfakes. Music: cloned voices and copied melodies.
~ Checks on prompt and output
+ Watermark and provenance data
chips: out=scan + mark
flows: req:user>api>safe bad:api>safe@2 data:gpu>out@1 data:out>cdn@2.4
set: 2=checked twice+
== Recap | Recap | Ticket, queue, GPU, check
For video, show a low resolution preview first and upscale only what the user keeps. For music, stream the first seconds while the rest renders.
* One line: async jobs on a GPU queue, with safety checks on both the prompt and the output.
flows: req:user>api job:api>safe>q>gpu@0.8 data:gpu>out>cdn@3.8 res:api>user@5.6
?? Traffic triples for one hour. What should users see? | An error, until enough GPUs are added | *A longer queue that shows the wait | Lower quality images for everyone | A queue turns a spike into waiting time. Paid jobs keep their priority, and relaxed jobs wait for idle GPUs.
?? The prompt is harmless, but the picture is not. Where do you catch it? | In a longer list of forbidden words | In the terms that users accept | *In a check on the finished picture | The words do not decide what the model draws. Only the output shows it.
*/});

// Labs
{
const CLIPS = [['Beach_final.mp4 at 02:14', 'red bag on the sand', { red: ['vis'] }], ['Townhall.mp4 at 12:40', 'speaker says "Q3 target"', { q3: ['sp'] }], ['Match.mp4 at 88:03', 'crowd cheering', { goal: ['vis', 'sp'] }], ['Q3 target deck.png', 'title contains "Q3 target"', { q3: ['ti'] }], ['IMG_4032.jpg', 'woman with a red bag', { red: ['vis'] }], ['Goal celebration.mov', 'named by its owner', { goal: ['ti', 'vis'] }]];
const shopParse = q => {
  const t = q.toLowerCase(), g = (re, i = 1) => (t.match(re) || [])[i], k = g(/(?:under|below|less than)\s*(?:rs\.?|₹)?\s*([\d,.]+\s*k?)/);
  const price = k ? parseFloat(k.replace(/,/g, '')) * (k.includes('k') ? 1000 : 1) : 0;
  const f = { colour: g(/\b(red|blue|black|white|green|grey|pink|yellow)\b/), gender: g(/\b(men|women|kids|boys|girls)\b/), category: g(/\b(running shoes|shoes|sneakers|shirt|dress|jacket|jeans|watch|bag|laptop|phone)s?\b/), price: price ? 'at most ' + num(price) : '' };
  const rest = t.replace(/(?:under|below|less than)\s*(?:rs\.?|₹)?\s*[\d,.]+\s*k?/, ' ').replace(/\b(for|in|a|the|with)\b/g, ' ').split(/\s+/).filter(w => w && !Object.values(f).join(' ').includes(w)).join(' ');
  return { f, rest };
};

Object.assign(LABS, {
  mm: { title: 'What can it find?', init: { q: 'red', ti: true, vis: false, sp: false }, ui: [seg('q', 'Query', [['red', 'woman with a red bag'], ['q3', 'Q3 target'], ['goal', 'goal celebration']]), toggle('ti', 'Titles and tags'), toggle('vis', 'Pictures and keyframes'), toggle('sp', 'Speech transcripts')],
    out: s => { const all = CLIPS.filter(c => c[2][s.q]), hit = c => c[2][s.q].filter(k => s[k]); const f = all.filter(c => hit(c).length); return (f.length ? rows(f.map(c => [`${c[0]}<small>${esc(c[1])}</small>`, hit(c).map(k => ({ ti: 'title', vis: 'picture', sp: 'speech' }[k])).join(' + '), 'good'])) : say('Nothing found.')) + verdict(f.length === all.length, 'Everything relevant was found.', `${all.length - f.length} more in the library that this setup cannot see.`); } },
  shopq: { title: 'Type a shopping query', init: { q: 'red running shoes under 3k for men' }, ui: [text('q', 'Query')],
    out: s => { const { f, rest } = shopParse(s.q), n = Object.values(f).filter(Boolean).length; return figs(Object.entries(f).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), esc(v || 'any'), v ? 'g' : ''])) + say(`${n} filters. Left for text search: ${rest ? '"' + esc(rest) + '"' : 'nothing'}.`); } },
  funnel: { title: 'How many items to rank?', init: { n: 3 }, ui: [range('n', 'Candidates sent to the ranker', 2, 7, 1, v => short(10 ** v))],
    out: s => { const c = 10 ** s.n, ms = 5 + c * .02 + 5; return bar('10M items: retrieval', 100, '5 ms', 'l') + bar(short(c) + ': ranking', Math.max(1.5, s.n / 7 * 100), secs(c * .02 / 1000), ms > 200 ? 'bad' : 'o') + bar('100: re-rank to 20', 4, '5 ms', 'g') + figs([['Feed opens in', secs(ms / 1000), ms > 200 ? 'bad' : 'g']]) + verdict(ms <= 200, 'Fast enough to run on every open.', 'The user has already left. Retrieve harder, rank less.') + say('Bar widths are on a log scale.'); } },
  gpuimg: { title: 'GPUs for the busy hour', init: { m: 1, st: 30, pk: 3 }, ui: [range('m', 'Images a day', .5, 20, .5, v => num(v, 1) + 'M'), range('st', 'Denoising steps', 1, 50, 1), range('pk', 'Peak vs average', 1, 6, 1, v => v + '×')],
    out: s => { const jobs = s.m * 1e6 / 4 / 86400 * s.pk, sec = .5 + .15 * s.st; return figs([['Jobs per second at peak', num(jobs, 1)], ['Seconds per job', num(sec, 1)], ['GPUs at peak', num(Math.ceil(jobs * sec)), 'y'], ['Storage a day', num(s.m * 1.5, 1) + ' TB', 'l']]) + say('4 images per job and 1.5 MB per image. Add headroom on top.'); } }
});
}
