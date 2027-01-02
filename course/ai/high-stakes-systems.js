courseText('ai/high-stakes-systems', () => {/*
@medical | Clinical decision support | cross | pink | High-stakes systems
It helps clinicians think and look things up. It does not replace them.
level: advanced
metrics: Based on / When unsure / Emergencies / Decides
learn: Ground it in vetted sources>2; Abstain when unsure>3; Escalate red flags>4; Count harm separately>5
legend: req=case, data=evidence, res=suggestion, bad=withheld, alt=urgent
nodes:
ehr 0,0 cyl - patient record | Symptoms, history and labs through FHIR APIs.
flag 1,1 pink bell Red flags~checked first | Known urgent patterns go straight to a person.
src 2,2 docs - vetted sources | Clinical guidelines and drug databases.
llm 2,0 yellow chip Reason~+ cite | Lists possibilities with a source for each claim.
safe 3,1 green shield Abstain~if unsure | Holds back when the evidence is weak.
doc 4,0 laptop - clinician | Makes the decision.
log 4,2 cyl - audit + outcomes | Suggestions, decisions and what happened later.
edges: ehr>flag flag>llm src>safe src>flag llm>safe safe>doc doc>log/A safe>log
== The brief | Problem | Confident, fluent and dangerous
A general model will answer any medical question, in the same calm tone when it is right and when it is wrong.
The job here is narrower: help a **clinician** with possible diagnoses, guideline lookup and draft notes.
* Key idea: this is decision support for professionals, not a diagnosis for patients.
add: ehr flag
flows: req:ehr>flag
set: 0=training data! 1=answers anyway! 2=missed! 3=-
== Ground | Solution | Only vetted sources, always cited
Retrieve from **clinical guidelines and drug databases**, not from the open web. Every claim carries its source, and a dose is **never shown without one**.
* Good to know: guidelines change. Store the version and the date with each passage.
+ Vetted sources with citations
add: src llm
flows: req:ehr>flag>llm data:src>flag@0.4
set: 0=guidelines+
see: ragtest-6=Questions with no answer
== Abstain | Trade-off | "Not enough evidence" is a good answer
When the evidence is weak or sources disagree, the system should **say so** and show what is missing.
Abstaining more often means fewer harmful errors, and also less help.
* Try it: find the level where harmful errors disappear, and see how many cases are left without an answer.
+ Abstain step
assume: The ten cases are made up and carry no medical meaning.
add: safe doc
flows: req:flag>llm data:src>safe@0.7 res:llm>safe>doc@1 bad:llm>safe@2.6
set: 1=says so+ 3=the clinician+
lab: abstain
== Red flags | Failure | The urgent case waited in the queue
Known urgent patterns must not depend on a language model's mood. Check them **first, with fixed rules**, and alert a person at once.
* Good to know: missing one is far worse than a false alarm, so set these rules to be sensitive.
~ Red flags run before the model
chips: flag=urgent
flows: req:ehr>flag alt:flag>llm>safe>doc@0.8
set: 2=flagged first+
== Evaluate | Solution | 95% accurate, and the 5% matters
Have clinicians rate cases **by specialty**. Track the **harmful error rate on its own**, because an average can hide it.
Patient data falls under HIPAA in the US. Diagnostic software may count as a medical device, so involve regulatory experts early.
* Good to know: log each suggestion with the decision that followed. Disagreements are your best test cases.
+ Outcome log and harm tracking
assume: Rules differ by country.
add: log
flows: res:llm>safe>doc data:doc>log@1.8
== Recap | Recap | Cite, abstain, escalate, defer
* One line: the model explains and assists, and the clinician makes the call.
flows: req:ehr>flag>llm data:src>safe@0.8 res:llm>safe>doc@1.8 data:safe>log@2.6
Vetted sources, permission to say "unsure", fixed rules for emergencies, and harm measured on its own.
?? Two versions have equal accuracy. How do you choose? | Take the one that answers faster | *Take the one with fewer harmful errors | Take the one that says "I do not know" less | Some mistakes are harmless and some are not. In this domain, count the harmful ones separately and let them decide.
?? The sources do not cover the patient's case. What is the right output? | The closest answer, with a lower confidence | A general answer from the model's own knowledge | *"Not enough evidence", and who to ask | A fluent guess is the dangerous case here. Saying so leaves the decision with the clinician.
@fraud | Fraud detection | card | orange | High-stakes systems
Decide in tens of milliseconds with fast models. Let the LLM help the people who investigate.
level: advanced
metrics: Decision in / Decides / Fraud rings / Labels arrive
learn: Keep the LLM off the hot path>2; Build live features>3; Find rings with a graph>4; Help analysts with an LLM>5
legend: req=payment, data=features, res=approved, bad=blocked, alt=to analyst
nodes:
tx 0,0 phone - payment | A card transaction waiting for a yes or no.
gbdt 1,1 orange gauge Rules + GBDT~tens of ms | Scores every event before it is approved.
feat 0,2 cyl - live features | Counters from Flink and Redis: speed, amount, device, place.
dec 2,0 green split Decide~3 paths | Approve, extra check, or send to a person.
graph 2,2 blue users Graph~shared devices | Links accounts by device, card or address.
llm 3,1 yellow chip LLM aid~case summary | Summarises a case for the analyst. Never decides.
an 4,0 laptop - analyst | Decides the unclear cases.
lab 4,2 docs - chargebacks | The truth, weeks later.
edges: tx<>gbdt feat>gbdt gbdt<>dec graph>gbdt dec>llm graph>llm llm>an an>lab/A lab>graph/B:6-
== The brief | Problem | You have 50 milliseconds to say no
The card is in the terminal. Approve a stolen card and you lose money. Block a good customer and you lose the customer.
* Key idea: "powered by LLMs" does not mean that the LLM decides.
assume: 50 ms stands for "tens of milliseconds".
add: tx gbdt
flows: req:tx>gbdt res:gbdt>tx@1
set: 0=- 1=- 2=invisible! 3=unknown
== Hot path | Solution | Boring models, very fast
**Rules and gradient-boosted trees** score each event in milliseconds. A language model needs hundreds of milliseconds and is hard to calibrate, so it stays off this path.
Three outcomes: approve, ask for an extra check, or block.
**Trade-off:** The extra check saves good customers, and some of them give up the purchase there. Use it for the unclear middle, and count how many leave.
* Try it: build a suspicious payment, one signal at a time.
+ Decision with several paths
assume: The weights in the lab are made up.
add: dec
flows: req:tx>gbdt>dec res:dec>gbdt>tx@1.8
set: 0=tens of ms+ 1=rules + trees+
lab: fraud
== Features | Technique | What did this card do in the last hour?
One payment says little. Its history says a lot: the **number in the last hour**, the amount compared with usual, a new device, a distant place.
Streaming counters keep these ready in memory.
* Good to know: train with the same feature code that runs live. A small difference between the two ruins a good model.
+ Streaming feature store
add: feat
chips: feat=9 in 1 hour
flows: data:feat>gbdt req:tx>gbdt@0.1 req:gbdt>dec@1.1
see: stream-1=Live events for many readers
== Rings | Technique | Forty accounts, one phone
Each account looks normal. Together they share **one device, one card or one address**. A graph makes the ring visible.
* Good to know: compute graph features ahead of time. Walking the graph during a payment is too slow.
+ Graph features
add: graph
chips: graph=40 on one phone
flows: data:graph>gbdt data:feat>gbdt@0.2 bad:gbdt>dec@1.2
set: 2=linked+
== Analysts | Solution | The LLM writes the case, a person closes it
The unclear middle goes to analysts. An LLM **summarises the case**, reads the free text, such as chat scams and merchant descriptions, and drafts the notes.
**Labels arrive weeks later** as chargebacks. Train on delayed labels and watch for drift.
* Good to know: count good customers who were blocked. That cost is large, and nobody reports it to you.
+ LLM summary for analysts
+ Delayed labels feed training
add: llm an lab
chips: llm=3-line summary
flows: alt:dec>llm>an data:graph>llm@0.3 data:an>lab@2
set: 3=weeks later
== Recap | Recap | Trees decide, the graph connects, the LLM explains
* One line: classic models decide, the LLM explains, and a person handles the middle.
flows: req:tx>gbdt>dec data:feat>gbdt@0.1 data:graph>gbdt@0.3 res:dec>gbdt>tx@1.9 alt:dec>llm>an@2.2 data:an>lab@4
Fast and calibrated on the hot path, thoughtful and slow beside it.
?? Where does an LLM add the most here? | Scoring each payment within 50 ms | *Summarising unclear cases for analysts | Replacing the store of recent activity | It is good at reading and explaining, and too slow for card approval. Use it where a person is already reading.
?? Forty new accounts look normal one by one, but share one phone. What finds them? | *A graph of accounts and the things they share | A higher score threshold for new accounts | A larger tree model on the same columns | Each row looks fine. The signal is in the link between rows.
@anomaly | Infrastructure anomalies | chart | blue | High-stakes systems
Wake someone up only when it matters, and hand them a likely cause.
level: advanced
metrics: Alerts per night / "Normal" is / One outage pages / Root cause
learn: Learn the daily rhythm>2; Wait for a sustained breach>3; Group related alerts>4; Let the LLM read the logs>5
legend: req=metrics, data=context, alt=page, res=hypothesis, bad=noise
nodes:
sys 0,0 docs - services | Thousands of metrics from the whole platform.
base 1,1 blue chart Baseline~seasonal | Knows what 9 am on a Monday looks like.
det 2,0 orange gauge Detect~sustained | Fires after several points outside the band.
grp 3,1 green list Group~one incident | Joins alerts with the same deploy or host.
ctx 2,2 cyl - logs, deploys | Logs, recent deploys and runbooks.
llm 4,2 yellow chip LLM~likely cause | Reads the context and suggests a cause.
sre 4,0 laptop - on call | Decides what to do.
edges: sys>base base>det det>grp grp>sre grp<>llm ctx>grp
== The brief | Problem | 3 am, forty alerts, nothing wrong
CPU above 80% is normal during the nightly backup and alarming at noon. One fixed threshold gets both wrong, and people learn to ignore the pager.
* Key idea: alert fatigue is the real outage. The missed alert is the one after a hundred false ones.
assume: The numbers are illustrative.
add: sys base
flows: req:sys>base req:sys>base@0.3
set: 0=dozens! 1=a fixed line! 2=everyone! 3=unknown!
== Baseline | Solution | Normal depends on the hour
Learn a baseline **for each metric, with its daily and weekly rhythm**, and draw a band around it. Alert when the value leaves the band.
* Good to know: holidays break the rhythm. Let teams mark special days.
+ Seasonal baseline
add: det
flows: req:sys>base>det
set: 1=its seasonal band+
== Sustained | Trade-off | One spike is not an incident
Require **several points in a row** outside the band. Noise disappears, and you learn about real trouble a little later.
* Try it: tune the band and the number of points until only the real incident fires.
~ Fires on sustained breaches only
assume: The chart uses generated data with one incident and three single spikes.
chips: det=3 in a row
flows: bad:base>det req:base>det@1.2 req:base>det@1.4 req:base>det@1.6
set: 0=few+
lab: band
see: observe-5=Error budgets
== Group | Technique | One bad deploy, one page
A broken database makes forty services slow. **Group alerts** that share a deploy, a host or a dependency into one incident.
* Good to know: page the owner of the likely source, not everyone who feels it.
+ Alerts grouped into incidents
add: grp sre
chips: grp=40 alerts, 1 page
flows: req:det>grp req:det>grp@0.2 req:det>grp@0.4 alt:grp>sre@1.4
set: 2=the owner+
== Cause | Solution | "Likely the 02:47 deploy"
The slowest part of an incident is finding out what changed. An **LLM reads logs, recent deploys and runbooks** and suggests a likely cause with the evidence.
**A person decides.** The model does not restart anything on its own.
* Good to know: show the log lines behind the suggestion. A wrong hint without evidence costs more time than none.
+ LLM suggestion with evidence
add: ctx llm
chips: grp=02:47 deploy?
flows: data:ctx>grp req:grp>llm@0.9 res:llm>grp>sre@2
set: 3=suggested+
== Recap | Recap | Rhythm, patience, grouping, a hint
* One line: seasonal baselines detect, and the LLM only suggests why.
flows: req:sys>base>det>grp data:ctx>grp@2.2 req:grp>llm@3 res:llm>grp>sre@4
Statistics find the problem cheaply for thousands of metrics. The language model is used once per incident.
?? Alerts fire each night during the backup. What is the right fix? | A higher threshold for the whole day | *A baseline that knows the daily pattern | No alerts between midnight and six | A higher line hides real daytime problems, and muting hides real night ones. The band moves with the hour.
?? One bad deploy triggers 60 alerts. What should the person on call get? | The first alert, and silence for an hour | All 60 alerts, sorted by severity | *One page that groups them and names the deploy | They share a cause and a time. Grouping shows the incident, and not only its effects.
@pricing | Dynamic pricing | tag | green | High-stakes systems
Find the best price, inside limits that keep it fair and explainable.
level: advanced
metrics: Price set by / Extreme prices / Special cases / Tested
learn: Estimate demand>2; Optimise inside guardrails>3; Never surge in an emergency>4; Test in the real market>5
legend: req=signals, data=estimate, res=price, bad=refused, ctl=sales
nodes:
sig 0,0 docs - signals | Stock, competitor prices, season, time to expiry.
dem 1,1 blue chart Demand model~elasticity | Estimates how sales react to price, per product.
opt 2,0 orange gauge Optimiser~best price | Finds the price where revenue peaks.
guard 3,1 pink shield Guardrails~limits | Floor, ceiling, daily change, fairness.
shop 4,0 laptop - store | Shows the price.
ab 4,2 green split Experiment~by region | Bandits or A/B tests across regions.
hist 2,2 cyl - sales history | Past prices and what was sold.
edges: sig>dem hist>dem dem>opt opt>guard guard>shop guard>ab ab>hist/B
== The brief | Problem | The umbrella costs 9 on Monday and 90 in the storm
An algorithm that only maximises revenue will do exactly that, in public, with your name on it.
* Key idea: the optimiser finds the price. The guardrails decide if you may charge it.
add: sig dem
flows: req:sig>dem
set: 0=gut feeling! 1=possible! 2=- 3=no!
== Demand | Concept | Raise the price, lose some buyers
**Elasticity** says how many buyers you lose when the price rises. Estimate it for each product from past price changes and experiments.
Revenue is price × demand, so it rises, peaks and falls.
* Try it: find the peak, then see what the guardrails allow.
+ Demand model from past sales
+ Optimiser
assume: The lab uses a simple straight-line demand curve.
add: hist opt
flows: data:hist>dem req:sig>dem@0.2 data:dem>opt@1.2
set: 0=estimated demand+
lab: price
== Guardrails | Solution | Limits written by people
Set a **floor, a ceiling and a maximum change per day**. They are fixed rules in code, outside the model.
**No pricing on protected traits**, and watch for details that stand in for them, such as a postcode.
**Trade-off:** Narrow limits keep prices fair and leave money on the table. Wide ones earn more and can end in the news. Set them by the worst headline that you could bear, not by a normal day.
* Good to know: stable prices build trust. The best price today can cost you the customer next year.
+ Floor, ceiling and daily limit
add: guard shop
chips: guard=max +10% a day
flows: data:dem>opt>guard bad:opt>guard@1.8 res:guard>shop@2.8
set: 1=impossible+
== Emergency | Failure | The algorithm noticed the flood first
Demand for water jumps, the competitors are sold out, and the model sees an opportunity. This is how companies end up in the news.
**No surge in emergencies.** Freeze prices for essentials, and give people a switch that stops everything.
* Good to know: log the reason for every price. Someone will ask.
+ Emergency freeze
chips: guard=frozen
flows: req:sig>dem data:dem>opt@0.8 bad:opt>guard@1.7
set: 2=frozen+
== Test | Technique | Two regions, two prices, one answer
Old data cannot tell you about prices that you never tried. Test with **A/B by region** or with **bandits**, which move traffic to the better price as they learn.
Watch conversion **and complaints**.
* Good to know: test by region or by time, so that two people side by side do not see different prices.
+ Experiments that feed the history
add: ab
flows: res:guard>ab ctl:ab>hist@1 data:hist>dem@2.6
set: 3=by region+
see: measure-1=Would it have gone well anyway?
== Recap | Recap | Estimate, optimise, limit, test
* One line: a demand model proposes, guardrails and people dispose.
flows: req:sig>dem data:hist>dem@0.1 data:dem>opt>guard@1 res:guard>shop@2.8 res:guard>ab@3 ctl:ab>hist@4
The LLM has a small part here: reading competitor pages and explaining price changes.
?? The model proposes +60% overnight. What should stop it? | A manager who looks at it in the morning | *A daily change limit written in code | A model trained again on newer sales | A fixed limit works at 3 am and on holidays. Then a person can look at why the model wanted it.
?? Sales rose after the new prices went live, and it was also a holiday. How do you know what worked? | Compare with the same week last year | *Keep the old prices in some regions, and compare | Ask the model which effect was larger | Both groups have the holiday. Only the price differs, so the difference is its effect.
*/});

// Labs
{
const CASES = [[.95, 1], [.91, 1], [.88, 1], [.84, 1], [.79, 0], [.76, 1], [.7, 1], [.62, 0], [.55, 1], [.41, 0]];
const SERIES = Array.from({ length: 48 }, (_, i) => { const base = 50 + 22 * Math.sin((i - 8) / 24 * 2 * Math.PI), noise = ((i * 37) % 11 - 5) * .9; return { base, v: base + noise + ([6, 19, 41].includes(i) ? 24 : 0) + (i >= 30 && i <= 35 ? 26 : 0) }; });
const bandRun = ({ w, n }) => { let run = 0; const fired = []; SERIES.forEach((p, i) => { run = Math.abs(p.v - p.base) > w ? run + 1 : 0; if (run === +n) fired.push(i); }); return { fired, hit: fired.find(i => i >= 30 && i <= 35), noise: fired.filter(i => i < 30 || i > 35).length }; };

Object.assign(LABS, {
  abstain: { title: 'Ten cases', init: { th: 40 }, ui: [range('th', 'Answer when evidence is at least', 30, 95, 5, v => '0.' + v)],
    out: s => { const on = CASES.filter(c => c[0] >= s.th / 100), bad = on.filter(c => !c[1]).length; return `<div class="posts">${CASES.map(c => `<i class="${c[0] < s.th / 100 ? 'gone' : c[1] ? 'ok' : 'cut'}">${c[0] >= s.th / 100 && !c[1] ? '×' : ''}</i>`).join('')}</div>` + figs([['Answered', on.length + ' of 10', 'l'], ['Harmful errors', bad, bad ? 'bad' : 'g'], ['Left to the clinician', 10 - on.length]]) + say(bad ? 'Red answers were confident and harmful.' : `No harmful answers, and ${10 - on.length} cases with "not enough evidence".`, bad ? 'bad' : 'good'); } },
  fraud: { title: 'Build a suspicious payment', init: { amt: 1, v: 1, dev: false, ring: false }, ui: [range('amt', 'Amount compared with usual', 1, 20, 1, v => v + '×'), range('v', 'Payments in the last hour', 1, 15, 1), toggle('dev', 'New device'), toggle('ring', 'Device shared by 40 accounts')],
    out: s => { const p = Math.min(99, Math.round(2 + (s.amt - 1) * 2.2 + (s.v - 1) * 3 + (s.dev ? 14 : 0) + (s.ring ? 38 : 0))); const [d, t] = p < 25 ? ['Approve', 'g'] : p < 50 ? ['Ask for an OTP', 'y'] : p < 75 ? ['Send to an analyst', 'o'] : ['Block', 'bad']; return bar('Risk score', p, p, t) + figs([['Decision', d, t]]) + say(d === 'Send to an analyst' ? 'Here the LLM helps: it writes a short case summary for the analyst.' : 'Decided in milliseconds, with no LLM.'); } },
  band: { title: '48 hours of latency', init: { w: 10, n: '1' }, ui: [range('w', 'Width of the band', 6, 34, 2), seg('n', 'Points in a row', ['1', '2', '3', '4'].map(x => [x, x]))],
    out: s => { const r = bandRun(s), X = i => 8 + i * 6.4, Y = v => 160 - v * 1.35, up = SERIES.map((p, i) => [X(i), Y(p.base + s.w)]), dn = SERIES.map((p, i) => [X(i), Y(p.base - s.w)]).reverse(); return plot(`<polygon class="bandf" points="${[...up, ...dn].map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${poly(SERIES.map((p, i) => [X(i), Y(p.v)]), 'ln')}${r.fired.map(i => `<circle class="alert" cx="${X(i)}" cy="${Y(SERIES[i].v)}" r="6"/>`).join('')}`) + figs([['False alarms', r.noise, r.noise ? 'bad' : 'g'], ['Real incident', r.hit === undefined ? 'missed' : `found after ${r.hit - 29} h`, r.hit === undefined ? 'bad' : 'g']]) + say('The real incident lasts from hour 30 to 35. Red dots are alerts.'); } },
  price: { title: 'Price and revenue', init: { p: 60, g: true }, ui: [range('p', 'Price the model proposes', 10, 190, 5), toggle('g', 'Guardrails on')],
    out: s => { const p = s.g ? Math.max(45, Math.min(66, s.p)) : s.p, rev = x => x * (1000 - 5 * x), X = v => 10 + v * 1.5, Y = v => 150 - v / 50000 * 130, pts = Array.from({ length: 41 }, (_, i) => [X(i * 5), Y(rev(i * 5))]); return plot(`${s.g ? `<rect class="bandf" x="${X(45)}" y="10" width="${X(66) - X(45)}" height="140"/>` : ''}<line class="ax" x1="10" x2="310" y1="150" y2="150"/>${poly(pts, 'ln')}<circle class="dot" cx="${X(p)}" cy="${Y(rev(p))}" r="7"/><text x="160" y="166">price</text>`) + figs([['Price charged', num(p), p === s.p ? 'g' : 'y'], ['Units sold', num(1000 - 5 * p)], ['Revenue', num(rev(p)), 'l']]) + say(p !== s.p ? `Held at ${p}. Floor 45, and at most 10% above yesterday's 60.` : s.p === 100 ? 'This is the peak.' : s.g ? 'Inside the limits.' : 'No limits. The model could charge anything.', p !== s.p ? 'warn' : ''); } }
});
}
