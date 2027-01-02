courseText('ai/voice-and-device', () => {/*
@voice | Real-time voice agent | mic | pink | Voice and device
People expect a reply in about a second. Every stage must stream.
level: advanced
metrics: Voice to voice / Talks over you / Turn ends by / Control
learn: Spend a one-second budget>2; Stream every stage>3; Know when the user is done>4; Handle interruptions>5; Cascade or speech to speech>6
legend: req=speech, data=text, res=voice, ctl=stop
nodes:
mic 0,0 phone - caller | Audio in both directions over WebRTC, or a phone line.
vad 1,1 green gauge Turn end~VAD + model | Detects speech, silence and the end of a turn.
asr 2,0 blue mic ASR~streaming | Turns speech into text while the user is still talking.
llm 3,1 yellow chip LLM~streaming | Writes the reply token by token and calls tools.
tools 4,2 green tool Tools~orders, slots | Lookups must be fast, or announced with a short filler.
tts 4,0 blue wave TTS~by sentence | Speaks each sentence as soon as it is complete.
out 5,1 orange wave Speaker~barge-in | Plays audio, and stops at once if the user talks.
s2s 2,2 yellow chip Speech model~one model | Speech to speech: audio in, audio out.
edges: mic>vad vad>asr asr>llm llm>tts tts>out llm<>tools vad>s2s
== The brief | Problem | Two seconds of silence and they say "hello?"
In chat, three seconds feels fine. On a call it feels broken, and the caller starts talking again.
We need to hear the end of a sentence, understand it, think, and start speaking in **about a second**.
* Key idea: voice is a latency problem first. The model's quality comes second.
assume: The timings here are typical impressions, not measurements.
add: mic vad
flows: req:mic>vad
set: 0=seconds! 1=yes! 2=guess! 3=-
== Budget | Numbers | Spend 850 milliseconds carefully
An example budget: 200 ms to be sure the turn ended, 100 for the final transcript, 300 to the first token, 150 to the first audio and 100 for the network. **850 ms in total.**
* Try it: turn streaming off and see why it is not optional.
+ The cascaded pipeline: ASR, LLM, TTS
assume: Targets for a design, not measurements. The cost of not streaming is an estimate.
add: asr llm tts out
flows: req:mic>vad>asr data:asr>llm@1.6 data:llm>tts@2.4 res:tts>out@3.2
set: 0=850 ms target 
lab: voicebudget
== Streaming | Technique | Nobody waits for the full sentence but the ear
ASR emits partial text while the user speaks. LLM tokens flow into TTS **sentence by sentence**. Speech starts with the first sentence, not the last.
You can even start the LLM on a partial transcript, and throw the work away if the user keeps talking.
* Good to know: keep the models close to the media server. Every hop between regions comes out of the same second.
~ Every stage streams into the next
chips: tts=first sentence
flows: data:asr>llm data:asr>llm@0.3 data:asr>llm@0.6 data:llm>tts@1 data:llm>tts@1.3 res:tts>out@1.7 res:tts>out@2
set: 0=850 ms+
see: chatgpt-5=Streaming text to a reader
== Turn end | Trade-off | Did they finish, or are they thinking?
"My number is nine eight..." and a pause. Reply now and you cut them off. Wait longer and every turn feels slow.
Voice activity detection hears silence only. A **small end-of-turn model** also looks at the words, so an unfinished sentence buys more time.
* Good to know: phone audio is 8 kHz and hurts recognition. Test on real calls, not on studio recordings.
~ End of turn from words and pauses
chips: vad=unfinished?
flows: req:mic>vad req:mic>vad@0.5 req:mic>vad>asr@1.4
set: 2=words and pauses+
== Barge-in | Failure | It keeps talking while you object
The user says "no, wait". The bot must stop **at once**: cut the audio, cancel the LLM call and listen.
Count both mistakes: stopping for a cough, and talking over a person.
While a slow tool runs, say "let me check". Silence sounds like a dropped call.
* Good to know: keep in the history only what was actually spoken, or the model believes it said things the user never heard.
+ Barge-in: stop audio and cancel
+ Tools with spoken fillers
add: tools
chips: out=stopped
flows: res:tts>out req:mic>vad@0.8 ctl:llm>tts>out@1.6 tool:llm>tools@3.4
set: 1=stops at once+
== Two designs | Trade-off | One model, or three
**Cascaded** gives you text in the middle: easy to log, filter and connect to tools, with any LLM. It loses tone and laughter.
**Speech to speech** is faster and keeps tone, but it is harder to inspect mid-turn, and audio tokens cost more.
* Rule of thumb: cascaded for call centres and regulated flows. Speech to speech for tutors and companions.
+ Speech-to-speech model as the alternative
add: s2s
flows: req:mic>vad>s2s req:mic>vad>asr@2 data:asr>llm>tts@3.5
set: 3=text you can check+
== Recap | Recap | Stream, listen, stop
Stream every stage, decide carefully when a turn ends, and stop the moment the user speaks. Measure voice-to-voice latency at p50 and p95 for each turn.
Voice cloning and recording need consent. Say that it is an AI.
* One line: streaming ASR to LLM to TTS, with barge-in and good end-of-turn detection.
flows: req:mic>vad>asr data:asr>llm@1.5 tool:llm>tools@2.2 data:llm>tts@3 res:tts>out@3.7
?? Replies start after 2.5 seconds. Each model is fast on its own. Likely cause? | *A stage waits for the full output before it | The voice model speaks too naturally | The phone records at a low quality | Latency adds up when stages run one after another. Feed partial output forward, and start speaking on the first sentence.
?? The caller starts talking while the agent speaks. What should happen? | The agent finishes its sentence, then listens | *Speech stops, and unheard text leaves the history | The agent speaks louder until the caller stops | People interrupt. If the history keeps words that were never heard, the next answer refers to them.
@transcribe | Live transcription | wave | blue | Voice and device
Thousands of audio streams at once, each pinned to a worker that remembers it.
level: advanced
metrics: Text appears / Streams per GPU / Deploy drops streams / Speakers
learn: Why streams must be sticky>2; Batch many streams on one GPU>3; Partial and final results>4; Scale without dropping calls>5
legend: req=audio, res=text, ctl=drain, data=segments
nodes:
c1 0,0 laptop - meetings | Audio streams from meeting clients.
c2 0,2 phone - phone calls | More streams, lower audio quality.
gate 1,1 orange gate Ingest~WebSocket | Accepts streams and pins each one to a worker.
w1 2,0 yellow chip ASR worker 1~batched | Holds decoder state for its streams and batches them on the GPU.
w2 2,2 yellow chip ASR worker 2~batched | A second worker. New streams can start here.
seg 3,1 green users Speakers~diarize | Labels who spoke, and adds timestamps.
store 4,2 cyl - transcripts | Final segments only.
view 4,0 laptop - live captions | Shows partial text at once and corrects it when final.
edges: c1>gate c2>gate gate<>w1 gate<>w2 w1>seg w2>seg seg>store seg>view
== The brief | Problem | A request ends. A meeting does not
A normal request takes milliseconds and any server can take the next one. An audio stream lasts an hour, and its meaning depends on what was said before.
We need live text for thousands of streams, without losing one.
* Key idea: this is a system of long-lived, stateful connections. Ordinary load balancing does not fit.
add: c1 c2 gate
flows: req:c1>gate req:c2>gate@0.3 req:c1>gate@0.6
set: 0=after the call! 1=- 2=yes! 3=unknown
== Sticky | Solution | Pin each stream to one worker
The recogniser keeps **decoder state**: what it has heard so far. If the next packet goes to another worker, that context is lost.
So the gateway pins every stream to one worker for its whole life.
* Good to know: keep a few seconds of recent audio at the gateway. If a worker dies, another can replay it and catch up.
+ Ingest gateway with sticky sessions
+ ASR worker that holds state
add: w1
flows: req:c1>gate>w1 req:c2>gate>w1@0.4 res:w1>gate@2
set: 0=while speaking+ 1=few!
== Batching | Numbers | One GPU, many voices
One stream barely uses a GPU. Workers take a small slice from **many streams in each step**, like continuous batching for LLMs.
Size the fleet by active streams per GPU, measured in a load test.
* Try it: calls rise during office hours, so plan for the busiest hour, not the average.
~ Many streams per GPU step
assume: Streams per GPU is an assumption. Measure yours.
add: w2
flows: req:c1>gate>w1 req:c1>gate>w1@0.3 req:c2>gate>w2@0.5 req:c2>gate>w2@0.8
set: 1=many+
lab: streams
== Partials | Technique | Fast first, correct second
Send **partial** text within moments and let it change. When a phrase is complete, send the **final** segment with timestamps, and store only that.
Diarization then labels who said what.
**Trade-off:** Early text is wrong more often, and text that waits is late. Show the early one to people who read along, and give only the final one to other programs.
* How to measure: word error rate, time to the final segment, and dropped streams.
+ Partial and final segments
+ Speaker labels
add: seg view store
chips: view=may still change
flows: res:w1>seg>view res:w1>seg>view@0.4 data:w1>seg>store@1.6 data:w2>seg>store@2
set: 3=labelled+
== Drain | Failure | A deploy at 10:05 cuts 400 meetings
Restarting a worker kills every stream on it. **Drain** it instead: stop giving it new streams, let the current ones finish or move, then restart.
Scale on active streams per GPU, and start new workers before you need them.
* Good to know: scaling down has the same problem. Drain there too.
+ Drain before restart
~ Scale on active streams
assume: The number of meetings is illustrative.
chips: w1=draining
flows: ctl:gate>w1 req:c1>gate>w2@0.6 req:c2>gate>w2@1 res:w1>seg@1.4
set: 2=no+
see: realtime-5=Getting back what was missed
== Recap | Recap | Pin, batch, correct, drain
Each stream stays with one worker, workers batch many streams, text arrives as partials and settles as finals, and workers drain before they stop.
* One line: stateful streams on batched GPU workers, scaled by active streams.
flows: req:c1>gate>w1 req:c2>gate>w2@0.4 res:w1>seg>view@1.6 data:w2>seg>store@2.2
?? Which signal should add ASR workers? | CPU use on the gateway servers | *Active streams on each GPU | Transcripts stored per minute | Each stream takes a steady share of a GPU for as long as it lasts. That makes active streams the direct measure of load.
?? You deploy a new worker version at 10:05. How do you avoid cutting meetings? | *Stop giving old workers new streams, and let them end | Restart the workers one by one, a minute apart | Copy the open streams into a database each second | A meeting is a long connection. Draining lets the old worker finish what it holds.
@device | On-device assistant | phone | green | Voice and device
A small model on the phone for private, quick tasks. The cloud only for hard ones, with consent.
level: advanced
metrics: Works offline / Private data / Model size / Hard tasks
learn: What fits in a phone>2; How the runtime makes it fit>3; Route between phone and cloud>4; Ship and update the model>5
legend: req=request, res=answer, data=local data, alt=to the cloud, ctl=update
nodes:
user 0,0 phone - you | Asks for something short: a summary, a reply, a search.
router 1,1 orange split Router~on device | Asks: is it private, simple, offline?
index 0,2 cyl - local index | Messages, calendar and photos, indexed on the phone.
local 2,2 yellow chip Local model~3B, 4-bit | About 1.5 GB of weights on the NPU or GPU.
ada 3,1 blue gear Adapters~per task | Small LoRA adapters swapped at runtime.
ask 2,0 pink shield Consent~what is sent | Shows what would leave the phone, and asks.
cloud 4,0 yellow cloud Cloud model~hard tasks | A large model for long reasoning and fresh facts.
cdn 4,2 green flag Delivery~versioned | Ships model files on Wi-Fi while charging, with rollback.
edges: user<>router router<>index router<>local local<>ada router<>ask ask<>cloud/B cdn>ada
== The brief | Problem | Your messages went to a server to be summarised
A cloud model needs the network, costs money on every call, and sees private text. For a one-line summary of a notification that is a poor trade.
A model on the phone works offline, answers quickly, and the data never leaves.
* Key idea: the phone is not a small server. Memory, battery and heat are the limits.
add: user router
flows: req:user>router
set: 0=no! 1=sent away! 2=- 3=cloud
== Fit it | Numbers | Bits decide what fits
Weights take **parameters × bits ÷ 8**. A 3B model needs 6 GB at 16-bit, but 1.5 GB at 4-bit. An 8B model at 4-bit still needs 4 GB.
Add the KV cache, and remember that the phone's other apps need memory too.
* Try it: put an 8B model on an 8 GB phone.
+ 3B model at 4-bit
assume: The lab assumes 4 GB for the system and other apps, and 0.5 GB for the KV cache.
add: local
chips: local=1.5 GB
flows: req:user>router>local res:local>router>user@1.7
set: 0=yes+ 1=stays here+ 2=1.5 GB+
lab: ondevice
see: inference-3=The same sums on a server
== Runtime | Technique | One base, many small adapters
Runtimes such as llama.cpp **map the weights from flash** and load pages on demand, and use the phone's GPU or NPU.
Instead of a model per task, keep one base model and swap a small **LoRA adapter**: one for summaries, one for replies.
* Good to know: a model file can be extracted from an app. Never ship secrets or private training data in it.
+ Memory-mapped weights
+ An adapter for each task
add: ada index
flows: data:index>router req:router>local@0.9 data:ada>local@1.2 res:local>router>user@2.2
== Route | Solution | Know when to ask for help
A 3B model is good at narrow tasks and poor at long reasoning. A small **router** on the phone asks: is it private, is it simple, are we offline?
Hard tasks go to the cloud **with consent**, and only with the data they need.
**Trade-off:** On the phone it is private, quick and less clever. In the cloud it is clever, and the text leaves the phone. Let the harm of a leak decide first, and the difficulty second.
* Good to know: Apple Intelligence uses this split: about 3B on the device, and Private Cloud Compute for bigger requests.
+ Router and consent step
+ Cloud model for hard tasks
add: ask cloud
chips: ask=send this?
flows: req:user>router alt:router>ask>cloud@0.9 res:cloud>ask>router@3.2
set: 3=cloud, if you agree+
== Ship it | Failure | A 1.5 GB update over mobile data
A cloud model changes in a second. A model on a million phones changes when each phone downloads it.
Deliver on **Wi-Fi while charging**, version every file, and keep the old one for rollback.
Test on real devices: tokens per second, peak memory, battery per task and slowdown from heat.
* Good to know: old versions stay in use for months. Your server must keep supporting them.
+ Versioned delivery with rollback
add: cdn
chips: cdn=Wi-Fi only
flows: ctl:cdn>ada data:ada>local@1
== Recap | Recap | Small here, big there
Wake words, summaries and personal search stay on the phone. Long reports and fresh web facts go to the cloud.
* One line: a small quantized model on the device, and the cloud for hard tasks with consent.
flows: req:user>router>local data:index>router@0.3 res:local>router@2 alt:router>ask>cloud@2.8 ctl:cdn>ada@1
?? A 3B model at 16-bit does not fit on an 8 GB phone. Best first step? | *Quantize the weights to 4-bit | Send all of the requests to the cloud | Remove half of the layers from the model | 4-bit cuts the weights from 6 GB to 1.5 GB with a small loss in quality. Check that loss with your own evals.
?? You want summaries, replies and tone changes on one phone. What do you ship? | Three small models, one for each task | *One base model and a small adapter per task | One large model that the phone downloads when needed | Adapters are small and share the base in memory. Three models would not fit side by side.
*/});

// Labs
{
Object.assign(LABS, {
  voicebudget: { title: 'Time to the first sound', init: { e: 200, a: 100, l: 300, t: 150, n: 100, s: true }, ui: [range('e', 'Wait for end of turn', 100, 800, 50, v => v + ' ms'), range('a', 'Final transcript', 50, 400, 25, v => v + ' ms'), range('l', 'LLM first token', 100, 1200, 50, v => v + ' ms'), range('t', 'TTS first audio', 50, 500, 25, v => v + ' ms'), range('n', 'Network', 20, 300, 20, v => v + ' ms'), toggle('s', 'Stream between stages')],
    out: s => { const x = [['o', s.e], ['b', s.a], ['y', s.l + (s.s ? 0 : 1500)], ['l', s.t + (s.s ? 0 : 700)], ['n', s.n]], t = x.reduce((a, b) => a + b[1], 0); return `<div class="split">${x.map(([c, v]) => `<b class="${c}" style="width:${v / t * 100}%"></b>`).join('')}</div>` + figs([['User waits', num(t) + ' ms', t > 1000 ? 'bad' : 'g']]) + verdict(t <= 1000, 'Feels like a conversation.', s.s ? 'Over a second. The caller starts to repeat themselves.' : 'Without streaming, TTS waits for the whole answer.') + say('Colours follow the order of the sliders.'); } },
  streams: { title: 'GPUs for live audio', init: { n: 4000, per: 80, pk: 3 }, ui: [range('n', 'Average live streams', 500, 20000, 500), range('per', 'Streams per GPU', 20, 200, 10), range('pk', 'Busy hour vs average', 1, 5, .5, v => num(v, 1) + '×')],
    out: s => { const g = x => Math.ceil(x / s.per * 1.2); return figs([['GPUs on average', g(s.n)], ['GPUs in the busy hour', g(s.n * s.pk), 'y'], ['Streams at peak', num(s.n * s.pk)]]) + say('Includes 20% spare room, so that workers can drain during a deploy.'); } },
  ondevice: { title: 'Does it fit on the phone?', init: { p: '3', b: '4', ram: '8' }, ui: [seg('p', 'Model size', [['1', '1B'], ['3', '3B'], ['8', '8B']]), seg('b', 'Bits per weight', [['16', '16'], ['8', '8'], ['4', '4']]), seg('ram', 'Phone memory', [['6', '6 GB'], ['8', '8 GB'], ['12', '12 GB']])],
    out: s => { const w = s.p * s.b / 8, free = s.ram - 4, ok = w + .5 <= free; return bar('System and apps', 4 / s.ram * 100, '4 GB') + bar('Model + KV cache', (w + .5) / s.ram * 100, num(w + .5, 1) + ' GB', ok ? 'g' : 'bad') + verdict(ok, `Fits, with ${num(free - w - .5, 1)} GB to spare.`, `Needs ${num(w + .5, 1)} GB, and only ${free} GB is free. Use fewer bits or a smaller model.`); } }
});
}
