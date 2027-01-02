// Each rule in check.js is shown one page that breaks it and one that passes.
// Run: node --test check.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { RULES, load, watch, readFiles, readPage, readCatalog } = require('./check.js');

const FILES = readFiles(), PAGE = readPage(FILES), CATALOG = readCatalog();
const SAVED = JSON.parse(fs.readFileSync(path.join(__dirname, 'addresses.json'), 'utf8'));

const swap = (from, to) => html => {
  const next = html.replace(from, to);
  assert.notStrictEqual(next, html, `the test page no longer contains ${from}`);
  return next;
};
const inLessons = change => html => { const i = html.indexOf('id="more">'); return html.slice(0, i) + change(html.slice(i)); };
const problems = (rule, change = x => x, extra = {}) => RULES[rule]({ ...load(change(PAGE)), saved: SAVED, main: SAVED, files: FILES, catalog: CATALOG, ...extra });

const inContent = code => swap('<script id="content">\n', `<script id="content">\n${code}\n`);
const note = text => inLessons(swap(/^\* ([^:\n]+): .*$/m, (_, label) => `* ${label}: ${text}`));
const lab = parts => swap(/^const PATHS = /m, `Object.assign(LABS, {\n  probe: { title: 'Probe', init: { n: 1 }, ui: [], out: s => String(s.n), ${parts} }\n});\nconst PATHS = `);
const without = id => Object.fromEntries(Object.entries(SAVED).filter(([k]) => k !== id));
const someId = Object.keys(SAVED)[0];

const breaks = (rule, name, change, message, extra) => test(`${rule} rejects ${name}`, () => {
  const found = problems(rule, change, extra);
  assert.ok(found.some(p => message.test(p)), `expected ${message}, got: ${found.join('; ') || 'no problem'}`);
});
const allows = (rule, name, change, extra) => test(`${rule} allows ${name}`, () => assert.deepStrictEqual([...problems(rule, change, extra)], []));

for (const rule of Object.keys(RULES)) allows(rule, 'the current page');

breaks('page', 'document in a function nobody calls', inContent('const sneaky = () => document.title;'), /"document\.t".*app script/);
breaks('page', 'document passed on', inContent('const sneaky = () => String(document);'), /content script uses/);
breaks('page', 'localStorage', inContent("const sneaky = () => localStorage.getItem('x');"), /localStorage/);
breaks('page', 'a timer', inContent('const sneaky = f => setTimeout(f, 10);'), /setTimeout/);
allows('page', 'the same words in text', inContent("const sample = ['Read the document. Then close the window.', 'the document', 'chat history'];"));
test('load rejects a content script that uses the page at once', () => assert.throws(() => load(inContent('document.title = 1;')(PAGE)), /document is not defined/));

breaks('welcome', 'a link to a lesson that does not exist', x => x, /#nowhere-1 leads to nothing/, { welcome: '<a href="../index.html#nowhere-1">' });
breaks('welcome', 'a link past the last step', x => x, /#gateway-99 leads to nothing/, { welcome: '<a href="../index.html#gateway-99">' });
breaks('welcome', 'a page without a way to the course', x => x, /no link to the course/, { welcome: '<h1>Hello</h1>' });
breaks('welcome', 'a picture that is lost without the last slash', x => x, /start the path "a\.webp" with/, { welcome: '<a href="../index.html#home"><img src="a.webp">' });
breaks('welcome', 'a picture that is not there', x => x, /"\.\.\/welcome\/a\.webp" does not exist/, { welcome: '<a href="../index.html#home"><img src="../welcome/a.webp">' });
allows('welcome', 'links to a lesson and to practice', x => x, { welcome: '<a href="../index.html#gateway-2"><a href="../index.html#exercises">' });

breaks('labs', 'two labs with one name', html => { const [a, b] = [...html.matchAll(/^  (\w+): \{ title:/gm)].map(m => m[1]); return swap(`  ${b}: { title:`, `  ${a}: { title:`)(html); }, /defined twice/);
breaks('labs', 'a lab that fails at the end of a slider', lab("ui: [range('n', 'N', 0, 5, 1)], out: s => String(s.n === 5 ? NaN : 1)"), /"probe" fails: shows undefined, NaN or Infinity with \{"n":5\}/);
breaks('labs', 'a lab that fails for one choice', lab("ui: [seg('n', 'N', [['a', 'A'], ['b', 'B']])], out: s => (s.n === 'b' ? null.x : 'ok')"), /"probe" fails: .*"n":"b"/);
breaks('labs', 'a lab that fails after pressing a button', lab('acts: { go: s => ({ n: s.n - 1 }) }, out: s => String(1 / s.n)'), /"probe" fails: .*"n":0/);
breaks('labs', 'a lab in the file of another topic', html => { const [, from, , to] = html.split(/(<script data-labs="[^"]+">\n)/); return swap(from, '<script data-labs="ai/swap">')(swap(to, from)(html)).replace('<script data-labs="ai/swap">', to); }, /lab "\w+" is in course\/\S+\.js, but \w+ loads only course\/\S+\.js\. Move it/);
breaks('labs', 'a lab that stays in the page', html => { const code = html.match(/<script data-labs="[^"]+">\n([\s\S]*?)<\/script>/)[1]; return swap(code, '')(html).replace(/^const PATHS = /m, () => `${code}const PATHS = `); }, /is in index\.html, but \w+ loads only/);
breaks('page', 'document in a lab', swap(/(<script data-labs="[^"]+">\n\{\n)/, '$1const sneaky = () => document.title;\n'), /^course\/\S+\.js:\d+ a lab uses "document\.t"/);
breaks('labs', 'a lab with flows on a step without flowsBy', inLessons(swap('\nflowsBy: breaker', '')), /gateway-8 lab "breaker" moves the dots.*Add "flowsBy: breaker"/);
breaks('labs', 'flowsBy naming a lab without flows', inLessons(swap('\nflowsBy: breaker', '\nflowsBy: kv')), /gateway-8 "flowsBy: kv" names a lab/);
breaks('labs', 'flowsBy naming an unknown lab', inLessons(swap('\nflowsBy: breaker', '\nflowsBy: nowhere')), /gateway-8 "flowsBy: nowhere" names a lab/);
test('labs allows a lab that works in every state', () => {
  const found = problems('labs', lab("ui: [range('n', 'N', 0, 5, 1)], acts: { go: s => ({ n: s.n + 1 }) }"));
  assert.deepStrictEqual([...found], ['lab "probe" is never used. Delete it']);
});

breaks('sources', 'a link', note('See https://arxiv.org/abs/1706.03762'), /names a source/);
breaks('sources', 'a title from the reference list', note('Read lost in the middle before you start.'), /names the source "Lost in the Middle"/);
breaks('sources', 'the part of a title after the colon', note('See Effective harnesses for long-running agents.'), /names the source "Effective harnesses for long-running agents"/);
allows('sources', 'a short technique name that is also a title', note('This loop is called ReAct, and Tree of Thoughts extends it.'));

test('sources names a listed title once', () => assert.strictEqual(problems('sources', note('Read Lost in the Middle.')).length, 1));

breaks('names', 'a retired name in a lesson', note('The engine has shared beginnings.'), /more: "shared beginnings" is a retired name\. Use prefix cache/);
breaks('names', 'a retired name in bold', note('The service can reuse the **beginning** of a prompt.'), /Use prefix cache/);
breaks('names', 'a retired name in a lab', inContent("const label = 'Answer cache';"), /content: "Answer cache" is a retired name\. Use response cache/);
breaks('names', 'a retired name in an exercise', html => inExercises(swap(/^own: /m, 'own: Add a similarity cache. '))(html), /exercises: .*Use semantic cache/);
allows('names', 'the agreed names and plain words', note('The KV cache is the chat memory. A prefix cache keeps the beginning of a prompt, and a semantic cache is a response cache.'));

breaks('format', 'an unknown tag', inLessons(swap('| Problem |', '| Puzzle |')), /unknown tag "Puzzle"/);
breaks('levels', 'a missing level', inLessons(swap(/^level: (basic|intermediate|advanced)\n/m, '')), /needs "level: basic"/);
breaks('levels', 'an unknown level', inLessons(swap(/^level: (basic|intermediate|advanced)$/m, 'level: expert')), /got "expert"/);
allows('levels', 'a valid level', inLessons(swap(/^level: basic$/m, 'level: advanced')));
breaks('diagram', 'an edge to an unknown node', inLessons(swap('edges: ', 'edges: nobody>nowhere ')), /unknown node/);
breaks('arrows', 'a new arrow behind a box', inLessons(swap('edges: user<>model model<>api:-1', 'edges: model>tool user<>model model<>api:-1')), /tooling: the arrow model to tool runs behind "check"/);
breaks('references', 'a link without https', swap('| https://', '| http://'), /needs an https link/);
breaks('links', 'a "see" line to a missing step', inLessons(swap(/^see: (\w+)-\d+/m, 'see: $1-99')), /missing or itself/);

breaks('tradeoffs', 'a lesson that names none', inLessons(swap(/^\*\*Trade-off:\*\* .*\n/m, '')), /names no trade-off/);
allows('tradeoffs', 'one that stands in the note', inLessons(swap(/^\*\*Trade-off:\*\* .*\n\* [^:\n]+: /m, '* Trade-off: ')));

breaks('addresses', 'a lost lesson', x => x, /gone: had 3 parts, now 0/, { saved: { ...SAVED, gone: 3 }, main: SAVED });
breaks('addresses', 'an id removed by hand from addresses.json', x => x, new RegExp(`addresses.json: ${someId} has`), { saved: without(someId) });
breaks('addresses', 'a step count lowered by hand', x => x, new RegExp(`addresses.json: ${someId} has`), { saved: { ...SAVED, [someId]: 1 } });
breaks('addresses', 'an exercise that lost a check', x => x, /exercise-loop: had 99 parts/, { saved: { ...SAVED, 'exercise-loop': 99 }, main: SAVED });
breaks('addresses', 'a missing origin/main', x => x, /git fetch origin main/, { main: null });
allows('addresses', 'a lesson that is new since origin/main', x => x, { main: without(someId) });

breaks('quizzes', 'an answer far longer than the others', inLessons(swap(/^(\?\? .*?\| )\*([^|]+?) \|/m, (_, a, b) => `${a}*${b} ${'and more detail '.repeat(9)}|`)), /gives the answer away/);
breaks('quizzes', 'a question with no right answer', inLessons(swap(/^(\?\? .*?\| )\*/m, '$1')), /one marked with \*/);
const inExercises = change => html => { const i = html.indexOf('id="exercises">'); return html.slice(0, i) + change(html.slice(i)); };
breaks('exercises', 'an unknown lesson', inExercises(swap(/^lessons: /m, 'lessons: nowhere ')), /names unknown lesson "nowhere"/);
breaks('exercises', 'a lesson that no exercise uses', inExercises(swap(/^(lessons: .*) sql$/m, '$1')), /sql: no exercise uses this lesson/);
breaks('exercises', 'an exercise without a way to check it', inExercises(swap(/(?:^done: .*\n)+/m, '')), /at least 3 "done:" lines/);
breaks('exercises', 'a general prompt that does not exist', inExercises(swap(/^also: /m, 'also: Ask nicely; ')), /unknown general prompt "Ask nicely"/);
breaks('exercises', 'a prompt that is only a wish', inExercises(swap(/^-- (.*)\n[\s\S]*?\n(?=-- |@)/m, '-- $1\nMake it robust.\n')), /is shorter than 150 letters/);
breaks('exercises', 'a line type nobody reads', inExercises(swap(/^time: /m, 'hint: Look it up\ntime: ')), /unknown line "hint: Look it up"/);
breaks('exercises', 'a link', inExercises(swap(/^own: /m, 'own: Read https://example.com first. ')), /has a link/);
breaks('exercises', 'prompts without a blank', inExercises(html => { const [head, ...rest] = html.split('\n@'); return [head, rest[0].replace(/[[\]]/g, ''), ...rest.slice(1)].join('\n@'); }), /has no \[BLANK\]/);
breaks('exercises', 'a general prompt that does not say when to use it', swap(/^(@Design sheet) \| .*$/m, '$1'), /does not say when to use it/);
const noise = require('crypto').randomBytes(300 * 1024).toString('base64');
breaks('size', 'a page over the limit', html => html + noise, /index\.html and course\/catalog\.js are \d+ KB gzipped/);
breaks('size', 'a text file over the limit', x => x, /course\/ai\/big\.js is \d+ KB gzipped/, { files: [...FILES, { name: 'ai/big', text: '', source: noise }] });
allows('size', 'more text in a file under the limit', swap('id="more">\n', `id="more">\n${noise}\n`));

breaks('files', 'a lesson in the file of another group', inLessons(swap(/^(@rag \|.*\| )[^|\n]+$/m, '$1Agents')), /rag: is in course\/ai\/serving-and-knowledge\.js.*course\/ai\/agents\.js/);
breaks('catalog', 'a lesson that was renamed after the last --save', inLessons(swap(/^@rag \| [^|]+ \|/m, '@rag | Another name |')), /Run "node check\.js --save"/);
breaks('catalog', 'a missing file', x => x, /Run "node check\.js --save"/, { catalog: '' });

test('the browser check reports page and console errors, and ignores blocked web requests', async () => {
  const browser = await require('playwright').chromium.launch(), page = await browser.newPage(), found = [];
  try {
    watch(page, found, () => 'here');
    await page.route(/^https?:/, r => r.abort());
    await page.setContent('<script>console.log("fine")</script><img src="https://example.com/x.png">');
    assert.deepStrictEqual(found, []);
    await page.setContent('<script>console.error("bad"); throw Error("worse")</script>');
    assert.deepStrictEqual(found.sort(), ['here: console error: bad', 'here: worse']);
  } finally { await browser.close(); }
});

// A learner uses the lab's existing public controls and reads its rendered result.
const productionLab = () => {
  const lab = load(PAGE).LABS.paymentjourney;
  assert.ok(lab, 'the production agent lesson needs its payment lab');
  let state = { ...lab.init };
  return { press: (...actions) => { for (const action of actions) state = lab.acts[action](state); }, read: () => lab.out(state) };
};
const labFigure = (html, name, value) => assert.ok(html.includes(`<dt>${name}</dt><dd>${value}</dd>`), `${name} should be ${value}`);

test('production agent lab holds the return until approval and finishes from a receipt', () => {
  const lab = productionLab();
  lab.press('normal', 'approve', 'advance', 'advance', 'advance');
  labFigure(lab.read(), 'Run', 'Awaiting approval');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('approve', 'approve');
  labFigure(lab.read(), 'Ledger', 'Pending');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('advance', 'advance', 'advance', 'retry');
  labFigure(lab.read(), 'Run', 'Finished');
  labFigure(lab.read(), 'Provider returns', '1');
  labFigure(lab.read(), 'Ledger', 'Receipt recorded');
});

test('production agent lab reconciles a lost receipt without returning twice', () => {
  const lab = productionLab();
  lab.press('after', 'advance', 'advance', 'advance', 'approve', 'advance', 'advance');
  labFigure(lab.read(), 'Run', 'Outcome unknown');
  labFigure(lab.read(), 'Ledger', 'Pending');
  labFigure(lab.read(), 'Provider returns', '1');
  lab.press('retry', 'retry', 'advance');
  labFigure(lab.read(), 'Run', 'Finished');
  labFigure(lab.read(), 'Provider returns', '1');
  labFigure(lab.read(), 'Ledger', 'Receipt recorded');
});

test('production agent lab retries only after lookup finds no payment', () => {
  const lab = productionLab();
  lab.press('before', 'advance', 'advance', 'advance', 'approve', 'advance');
  labFigure(lab.read(), 'Run', 'Outcome unknown');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('retry');
  labFigure(lab.read(), 'Run', 'Safe retry ready');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('retry', 'retry', 'advance');
  labFigure(lab.read(), 'Run', 'Finished');
  labFigure(lab.read(), 'Provider returns', '1');
  assert.ok(lab.read().includes('EMI-18-P2'));
});

test('production agent lab refuses cross-owner writes even after approval attempts', () => {
  const lab = productionLab();
  lab.press('denied', 'advance', 'advance', 'advance', 'approve', 'retry', 'advance');
  labFigure(lab.read(), 'Run', 'Denied');
  labFigure(lab.read(), 'Provider returns', '0');
  labFigure(lab.read(), 'Ledger', 'Not started');
});

test('production agent lab stops at its model budget and never starts a payment', () => {
  const lab = productionLab();
  lab.press('budget', 'advance', 'advance', 'advance', 'approve', 'retry');
  labFigure(lab.read(), 'Run', 'Budget stopped');
  labFigure(lab.read(), 'Model calls', '1/1');
  labFigure(lab.read(), 'Provider returns', '0');
});

test('production agent lab leaves no payment after a decline and reset', () => {
  const lab = productionLab();
  lab.press('normal', 'advance', 'advance', 'advance', 'decline', 'approve', 'advance');
  labFigure(lab.read(), 'Run', 'Denied');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('reset');
  labFigure(lab.read(), 'Run', 'Ready');
  labFigure(lab.read(), 'Ledger', 'Not started');
});

test('production agent lesson has one progressive path, a lab and related practice', () => {
  const { LESSONS, EXERCISES, PATHS } = load(PAGE), lesson = LESSONS.find(l => l.id === 'productionagent');
  assert.ok(lesson, 'the production agent lesson must be reachable');
  assert.equal(lesson.steps.length, 8);
  assert.equal(lesson.steps[6].lab, 'paymentjourney');
  assert.ok(EXERCISES.some(e => e.lessons.includes('productionagent')));
  assert.ok(PATHS.find(p => p.name === 'Agent builder').ids.includes('productionagent'));
});

test('production agent lab never animates an arrow absent from the diagram', () => {
  const { LESSONS, LABS, edgesAt, parseFlow } = load(PAGE), lesson = LESSONS.find(l => l.id === 'productionagent'), lab = LABS.paymentjourney;
  const edges = edgesAt(lesson, 6);
  for (const scenario of ['normal', 'after', 'before', 'denied', 'budget']) {
    let state = lab.acts[scenario](lab.init);
    for (const action of ['advance', 'advance', 'advance', 'approve', 'advance', 'retry', 'retry', 'advance', 'advance']) {
      for (const flow of lab.flows(state).map(parseFlow)) for (let i = 1; i < flow.path.length; i++) {
        const a = flow.path[i - 1], b = flow.path[i];
        assert.ok(edges.some(e => e.a === a && e.b === b || e.both && e.a === b && e.b === a), `${scenario}/${action}: missing arrow ${a} to ${b}`);
      }
      state = lab.acts[action](state);
    }
  }
});

test('production agent lab keeps at most one returned debit under repeated and out-of-order events', () => {
  const lab = load(PAGE).LABS.paymentjourney, events = ['advance', 'approve', 'decline', 'retry'];
  // Deterministic enumeration of six events, from every case. A new case is a separate fixture, not another retry.
  for (const scenario of ['normal', 'after', 'before', 'denied', 'budget']) {
    const visit = (state, depth) => {
      const html = lab.out(state), m = html.match(/<dt>Provider returns<\/dt><dd>(\d+)<\/dd>/);
      assert.ok(m && +m[1] <= 1, `${scenario}: a second debit was returned`);
      if (scenario === 'denied' || scenario === 'budget') assert.equal(+m[1], 0);
      if (depth) for (const event of events) visit(lab.acts[event](state), depth - 1);
    };
    visit(lab.acts[scenario](lab.init), 6);
  }
});

test('production agent lab explains an out-of-order action without changing the payment', () => {
  const lab = productionLab();
  lab.press('normal', 'approve');
  assert.ok(lab.read().includes('Approval is only available at the gate.'));
  labFigure(lab.read(), 'Run', 'Routed');
  labFigure(lab.read(), 'Provider returns', '0');
  lab.press('after', 'advance', 'advance', 'advance', 'approve', 'advance', 'advance');
  assert.ok(lab.read().includes('Check the provider with Reconcile / retry.'));
  labFigure(lab.read(), 'Run', 'Outcome unknown');
});

// The benchmark is an observed replay, not a simulated model response.
test('knowledge architecture lesson makes the real comparison and replay reachable', () => {
  const { LESSONS, LABS, PATHS, EXERCISES } = load(PAGE);
  const lesson = LESSONS.find(l => l.id === 'knowledgearchitecture');
  assert.ok(lesson, 'new knowledge architecture lesson must be reachable');
  assert.ok(lesson.steps.some(s => s.lab === 'knowledgecompare'));
  assert.ok(lesson.steps.some(s => s.lab === 'knowledgereplay'));
  assert.ok(LABS.knowledgecompare && LABS.knowledgereplay);
  assert.ok(PATHS.find(p => p.name === 'Applied AI engineer').ids.includes(lesson.id));
  assert.ok(EXERCISES.some(e => e.lessons.includes(lesson.id)));
});

test('knowledge comparison renders measured evaluation with explicit denominator and caveat', () => {
  const lab = load(PAGE).LABS.knowledgecompare;
  assert.ok(lab);
  const html = lab.out(lab.init);
  assert.match(html, /60 questions/);
  assert.match(html, /48 answerable/);
  assert.match(html, /12 unsupported/);
  assert.match(html, /Answer quality was not measured/);
  assert.match(html, /BM25/);
});

test('knowledge replay switches actual methods and cases without pretending to answer', () => {
  const lab = load(PAGE).LABS.knowledgereplay;
  assert.ok(lab);
  const options = Object.fromEntries(lab.ui.filter(c => c.type === 'seg').map(c => [c.k, c.opts]));
  assert.ok(options.method.length >= 7 && options.caseId.length >= 3);
  for (const [method] of options.method) for (const [caseId] of options.caseId) {
    const html = lab.out({ ...lab.init, method, caseId });
    assert.match(html, /Recorded retrieval/);
    assert.match(html, /Gold evidence/);
    assert.match(html, /As of date/);
    assert.doesNotMatch(html, /undefined|NaN|Infinity/);
  }
  const before = lab.out({ ...lab.init, caseId: options.caseId[0][0] });
  const after = lab.out({ ...lab.init, caseId: options.caseId[1][0] });
  assert.notEqual(before, after);
});

test('knowledge replay embeds the independently evaluated artifact byte-for-byte', () => {
  const exportText = fs.readFileSync(path.join(__dirname, 'docs/knowledge-lab/showcase.json'), 'utf8');
  const embedded = PAGE.match(/^const KNOWLEDGE_BENCHMARK = (.*);$/m)?.[1];
  assert.equal(embedded, exportText);
  const hash = require('node:crypto').createHash('sha256').update(exportText).digest('hex');
  assert.equal(hash, 'ad077ff852fc22c13ad92ccac582dc195fdceb248fd2f5f5ab0f947bd4a4fa13');
  const { LABS } = load(PAGE);
  const data = JSON.parse(exportText), summary = LABS.knowledgecompare;
  assert.match(summary.out(summary.init), /38\/48/);
  assert.match(summary.out(summary.init), /34\/48/);
  const replay = LABS.knowledgereplay;
  for (const q of data.cases) for (const [method, r] of Object.entries(q.records)) {
    const html = replay.out({ method, caseId: q.id });
    assert.ok(html.includes(q.groups.length ? r.covered + '/' + q.groups.length + ' groups' : 'No gold groups'));
    assert.ok(r.hits.every(h => html.includes(h.line)), 'ranked evidence locator missing from replay');
  }
});

test('knowledge workflow replay shows recorded stages only for the two staged methods', () => {
  const stagesText = fs.readFileSync(path.join(__dirname, 'docs/knowledge-lab/workflow-stages.json'), 'utf8');
  assert.equal(PAGE.match(/^const KNOWLEDGE_WORKFLOW = (.*);$/m)?.[1], stagesText);
  assert.equal(require('node:crypto').createHash('sha256').update(stagesText).digest('hex'), '36b09e8b09bb305250a8202acbafb6bb7681b06b7e4238ef37c86aa9c516cc0a');
  const stageData = JSON.parse(stagesText), lab = load(PAGE).LABS.knowledgereplay;
  for (const [caseId, methods] of Object.entries(stageData.cases)) {
    for (const [method, stages] of Object.entries(methods)) {
      assert.equal(stages.length, 3);
      const html = lab.out({ caseId, method });
      assert.match(html, /Recorded workflow stages/);
      assert.ok(stages.every(t => html.includes(t.detail)));
    }
    assert.doesNotMatch(lab.out({ caseId, method: 'hybrid' }), /Recorded workflow stages/);
  }
});

test('Break Lab RAG can overload and repair index without disabling access control', () => {
  const { breakRun } = load(PAGE);
  const baseline = breakRun('rag', {});
  assert.equal(baseline.servedFraction, 1);
  assert.equal(baseline.daily, 24000);
  const broken = breakRun('rag', { load: 2 });
  assert.equal(broken.bottleneck, 'index');
  assert.ok(Math.abs(broken.servedFraction - 0.9) < 1e-9);
  const repaired = breakRun('rag', { load: 2, replicas: 2 });
  assert.equal(repaired.servedFraction, 1);
  assert.ok(repaired.monthly > baseline.monthly);
  assert.equal(breakRun('rag', { load: 4, replicas: 4, quota: 2, incident: true }).servedFraction, 0);
  assert.equal(breakRun('rag', { load: 4, replicas: 4, quota: 2, incident: true, standby: true }).servedFraction, 1);
});

test('Safe cache hits still answer during search outage and do not incur model tokens', () => {
  const { breakRun } = load(PAGE);
  const partially = breakRun('rag', { load: 4, cache: true, incident: true });
  assert.equal(partially.servedFraction, 0.3);
  assert.equal(partially.stages.find(s => s.id === 'model').usage, 0);
});

test('Gateway outage removes primary capacity and fallback has its own capacity and rate', () => {
  const { breakRun } = load(PAGE);
  const normal = breakRun('gateway', {});
  assert.equal(normal.servedFraction, 1);
  assert.ok(Math.abs(normal.usage - 1620) < 1e-6);
  const pressure = breakRun('gateway', { load: 2 });
  assert.equal(pressure.bottleneck, 'model');
  assert.ok(Math.abs(pressure.servedFraction - .8) < 1e-9);
  const pooled = breakRun('gateway', { load: 2, fallback: true });
  assert.equal(pooled.servedFraction, 1);
  assert.ok(Math.abs(pooled.usage - 4104) < 1e-6);
  assert.equal(breakRun('gateway', { incident: true }).servedFraction, 0);
  const failover = breakRun('gateway', { load: 2, incident: true, fallback: true });
  assert.equal(failover.servedFraction, 1);
  assert.ok(Math.abs(failover.usage - 7560) < 1e-6);
  const routes = failover.stages.find(s => s.id === 'model').routes;
  assert.equal(routes[0].allocated,0);
  assert.equal(routes[0].status,'Down');
  assert.ok(Math.abs(routes[1].allocated-375000)<1e-6);
  assert.ok(breakRun('gateway', { load: 5, incident: true, fallback: true, replicas: 2 }).servedFraction < 1);
  assert.equal(breakRun('gateway', { load: 5, incident: true, fallback: true, replicas: 2, secondary: 4 }).servedFraction, 1);
});

test('Production agent retry storm raises tool work and bounded retries reduce it', () => {
  const { breakRun } = load(PAGE);
  const healthy = { load: 4, replicas: 4, quota: 2, toolQuota: 2 };
  assert.equal(breakRun('agent', {}).servedFraction, 1);
  assert.equal(breakRun('agent', { load: 2 }).bottleneck, 'worker');
  assert.equal(breakRun('agent', healthy).servedFraction, 1);
  const storm = breakRun('agent', { ...healthy, incident: true });
  assert.equal(storm.bottleneck, 'tool');
  assert.ok(Math.abs(storm.servedFraction - 5/12) < 1e-9);
  assert.equal(storm.stages.find(s => s.id === 'tool').demand, 6);
  const fixed = breakRun('agent', { ...healthy, incident: true, bounded: true });
  assert.equal(fixed.servedFraction, 1);
  assert.equal(fixed.stages.find(s => s.id === 'tool').demand, 2);
});

test('Break Lab challenge progression requires observed failure, repair and incident at target load', () => {
  const { breakCheck, breakRun, breakState, BREAK_SYSTEMS } = load(PAGE);
  const paths = {
    rag: [
      {load:2}, {replicas:2}, {load:4}, {replicas:4,quota:2},
      {incident:true}, {standby:true}
    ],
    gateway: [
      {load:2}, {fallback:true}, {load:5}, {replicas:2,primary:2},
      {incident:true}, {secondary:4}
    ],
    agent: [
      {load:2}, {replicas:2}, {load:4}, {replicas:4,quota:2,toolQuota:2},
      {incident:true}, {bounded:true}
    ]
  };
  for (const [id, steps] of Object.entries(paths)) {
    let s = breakState(id);
    assert.equal(breakCheck(id,s).complete,0);
    for (const [i, change] of steps.entries()) {
      const next = {...s,...change};
      assert.equal(breakCheck(id,{...next,load:1}).complete,i, id+' must not pass at the wrong load');
      s = breakCheck(id,next);
      assert.equal(s.complete,i+1,id+' challenge '+(i+1));
    }
    assert.equal(breakCheck(id,s).complete,BREAK_SYSTEMS[id].challenges.length);
    assert.equal(breakRun(id,s).servedFraction,1);
  }
});

test('Every Break Lab configuration gives bounded, finite results with valid lesson link', () => {
  const { breakRun, breakState, BREAK_SYSTEMS, LESSONS } = load(PAGE);
  const product = (knobs, states = [{}]) => knobs.length ? product(knobs.slice(1),states.flatMap(s=>knobs[0].values.map(([v])=>({...s,[knobs[0].key]:v})))) : states;
  for (const [id,d] of Object.entries(BREAK_SYSTEMS)) {
    assert.ok(LESSONS.some(l=>l.id===d.lesson),id+' lesson must exist');
    for (const state of product(d.knobs)) for (let load=1;load<=10;load+=.5) {
      const r = breakRun(id,{...state,load});
      assert.ok(r.servedFraction>=0 && r.servedFraction<=1+1e-9);
      assert.ok([r.daily,r.peakRps,r.fixed,r.usage,r.monthly].every(v=>Number.isFinite(v)&&v>=0));
      assert.ok(r.stages.every(s=>[s.capacity,s.demand,s.fixed,s.usage].every(v=>Number.isFinite(v)&&v>=0)));
      assert.ok(r.stages.every(s=>s.util===null||Number.isFinite(s.util)));
    }
    assert.equal(breakState(id,{load:1000,complete:-1}).load,10);
    assert.equal(breakState(id,{load:'broken'}).load,1);
  }
});
