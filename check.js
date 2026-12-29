#!/usr/bin/env node
// node check.js            check the content
// node check.js --browser  also open every step in Chromium (needs Playwright)
// node check.js --save     record the addresses of new lessons
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');

const at = name => path.join(__dirname, name);
const html = fs.readFileSync(at('index.html'), 'utf8');
const MAX_GZIP = 300 * 1024, MAX_LONGEST = .45, WIDTHS = [[1400, 900], [375, 800]];

const readBlock = id => {
  const m = html.match(new RegExp(`<script type="text/plain" id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw Error(`index.html has no text block "${id}"`);
  return m[1];
};
const contentScript = () => html.match(/<script id="content">\n([\s\S]*?)<\/script>/)[1];
const loadContent = () => vm.runInNewContext(`${contentScript()}\n;({ LESSONS, LABS, REFS, PATHS, ICON, FILL, seeOf, shown, edgesAt, parseEdge, parseFlow })`, { readBlock });

const repeats = xs => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
const labNames = () => [...contentScript().matchAll(/^  (\w+): \{ title:/gm)].map(m => m[1]);
const textOf = l => JSON.stringify([l.sub, l.nodes, l.steps, l.quiz]);
const TAGS = ['Problem', 'Concept', 'Technique', 'Solution', 'Numbers', 'Trade-off', 'Failure', 'Recap'];
const reads = f => { try { return f(); } catch { return null; } };
const fails = f => { try { f(); } catch (e) { return e.message; } };
const longest = q => q.a >= 0 && q.o.every((o, i) => i === q.a || o.length < q.o[q.a].length);

const RULES = {
  labs: ({ LESSONS, LABS }) => {
    const defined = labNames(), used = LESSONS.flatMap(l => l.steps.slice(0, -1).map(s => s.lab).filter(Boolean));
    return [
      ...repeats(defined).map(n => `lab "${n}" is defined twice, so the later one wins. Rename one`),
      ...Object.keys(LABS).filter(n => !defined.includes(n)).map(n => `lab "${n}" is not written as "  ${n}: { title:", so repeats cannot be seen`),
      ...used.filter(n => !LABS[n]).map(n => `lab "${n}" is used but not defined`),
      ...repeats(used).map(n => `lab "${n}" is used on two steps and would share its state`),
      ...Object.entries(LABS).map(([n, l]) => [n, fails(() => { if (/undefined|NaN/.test(l.out({ ...l.init }))) throw Error('shows undefined or NaN'); })]).filter(x => x[1]).map(([n, e]) => `lab "${n}" fails in its first state: ${e}`),
      ...defined.filter(n => !used.includes(n)).map(n => `lab "${n}" is never used. Delete it`)
    ];
  },
  sources: ({ LESSONS }) => LESSONS.flatMap(l => [
    ...(/cheat sheet/i.test(textOf(l)) ? [`${l.id}: mentions the cheat sheet. Remove it`] : []),
    ...(/https?:\/\/(?!\w*\.?example)[\w-]+\.\w|\bet al\b|\bRFC \d+|\barXiv\b/i.test(textOf(l)) ? [`${l.id}: names a source. Move it to the reference list`] : []),
    ...(l.refs || l.steps.some(s => s.src || s.own) ? [`${l.id}: has a source field. Move it to the reference list`] : [])
  ]),
  format: ({ LESSONS }) => [
    ...['more', 'basics'].flatMap(id => readBlock(id).split('\n').filter(x => x.startsWith('== ') && x.split(' | ').length !== 3).map(x => `"${x.slice(0, 50)}" needs exactly: == Short name | Tag | Headline`)),
    ...LESSONS.flatMap(l => l.steps.flatMap(s => s.p.filter(p => /^\w+: ?\S+( \||$)|^(ref|own|src|source): /i.test(p)).map(p => `${l.id}: "${p.slice(0, 40)}" is not a line type and would show as text`))),
    ...LESSONS.flatMap(l => l.steps.flatMap((s, i) => [!s.note && 'needs a "* Label: text" note', !TAGS.includes(s.tag) && `has the unknown tag "${s.tag}"`].filter(Boolean).map(t => `${l.id}-${i + 1} ${t}`)))
  ],
  diagram: ({ LESSONS, ICON, FILL, shown, edgesAt, parseEdge, parseFlow }) => LESSONS.flatMap(l => {
    const known = id => id in l.nodes, bad = l.edges.filter(e => { const x = reads(() => parseEdge(e)); return !x || !known(x.a) || !known(x.b); });
    const look = [[l.icon, l.color], ...Object.values(l.nodes).filter(n => n.c).map(n => [n.i, n.c])];
    return [
      ...bad.map(e => `${l.id}: edge "${e}" is malformed or names an unknown node`),
      ...look.filter(([i, c]) => !ICON[i] || !FILL[c]).map(([i, c]) => `${l.id}: unknown icon or color "${i} ${c}"`),
      ...(bad.length ? [] : l.steps.flatMap((s, n) => {
        const ids = shown(l, n), edges = edgesAt(l, n), joined = (a, b) => edges.some(e => e.a === a && e.b === b || e.both && e.a === b && e.b === a);
        return [
          ...ids.filter(id => !known(id)).map(id => `shows unknown node "${id}"`),
          ...[...Object.keys(s.chips || {}), ...Object.keys(s.pos || {})].filter(id => !ids.includes(id)).map(id => `labels or moves "${id}", which is not shown`),
          ...(s.flows || []).filter(f => { const x = reads(() => parseFlow(f)); return !x || x.path.length < 2 || x.path.slice(1).some((b, i) => !joined(x.path[i], b)); }).map(f => `flow "${f}" is malformed or has a hop with no arrow`)
        ].map(t => `${l.id}-${n + 1} ${t}`);
      }))
    ];
  }),
  references: ({ LESSONS, REFS }) => {
    const items = REFS.flatMap(g => g.items), ids = LESSONS.map(l => l.id);
    return [
      ...repeats(items.map(r => r.url)).map(u => `reference ${u} is listed twice. Merge the lesson ids`),
      ...items.filter(r => !/^https:\/\/\S+$/.test(r.url)).map(r => `reference "${r.title}" needs an https link`),
      ...items.flatMap(r => r.ids.filter(id => !ids.includes(id)).map(id => `reference "${r.title}" names unknown lesson "${id}"`)),
      ...ids.filter(id => !items.some(r => r.ids.includes(id))).map(id => `${id}: no reference supports it. Add one to the reference list`)
    ];
  },
  links: ({ LESSONS, PATHS, seeOf }) => {
    const steps = Object.fromEntries(LESSONS.map(l => [l.id, l.steps.length]));
    return [
      ...LESSONS.flatMap(l => l.steps.map(s => s.see).filter(Boolean).map(seeOf).filter(x => !(x.step <= steps[x.id]) || x.id === l.id).map(x => `${l.id}: "see" points to ${x.id}-${x.step}, which is missing or itself`)),
      ...LESSONS.filter(l => !l.steps.some(s => s.see)).map(l => `${l.id}: has no "see" line to a related lesson`),
      ...LESSONS.flatMap(l => l.learn.filter(([, k]) => !(k <= l.steps.length)).map(([t]) => `${l.id}: learning point "${t}" names a missing step`)),
      ...PATHS.flatMap(p => p.ids.filter(id => !steps[id]).map(id => `path "${p.name}" names unknown lesson "${id}"`)),
      ...LESSONS.filter(l => /\blesson \d/i.test(textOf(l))).map(l => `${l.id}: refers to a lesson by number, which changes with the order. Use its name`)
    ];
  },
  addresses: ({ LESSONS }) => {
    const now = Object.fromEntries(LESSONS.map(l => [l.id, l.steps.length])), old = JSON.parse(fs.readFileSync(at('addresses.json')));
    return [
      ...repeats(LESSONS.map(l => l.id)).map(id => `lesson id "${id}" is used twice`),
      ...LESSONS.filter(l => !/^[a-z]+$/.test(l.id)).map(l => `lesson id "${l.id}" must be lowercase letters only`),
      ...Object.keys(old).filter(id => !(now[id] >= old[id])).map(id => `${id}: had ${old[id]} steps, now ${now[id] || 0}. Links to them would break`),
      ...LESSONS.filter(l => !old[l.id]).map(l => `${l.id}: new lesson. Run "node check.js --save"`)
    ];
  },
  quizzes: ({ LESSONS }) => {
    const all = LESSONS.flatMap(l => l.quiz), share = all.filter(longest).length / all.length;
    return [
      ...LESSONS.filter(l => l.quiz.length < 2).map(l => `${l.id}: needs at least two questions`),
      ...LESSONS.flatMap(l => l.quiz.filter(q => q.a < 0 || q.o.length < 3 || !q.w).map(q => `${l.id}: "${q.q}" needs three options, one marked with *, and a reason`)),
      ...LESSONS.flatMap(l => l.quiz.filter(q => q.o[q.a]?.length > 1.6 * Math.max(...q.o.filter((_, i) => i !== q.a).map(o => o.length))).map(q => `${l.id}: "${q.q}" gives the answer away, it is far longer than the others`)),
      ...(share > MAX_LONGEST ? [`the right option is the longest in ${Math.round(share * 100)}% of questions, limit ${MAX_LONGEST * 100}%`] : [])
    ];
  },
  size: () => { const n = zlib.gzipSync(html).length; return n > MAX_GZIP ? [`index.html is ${Math.round(n / 1024)} KB gzipped, limit ${MAX_GZIP / 1024}. See docs/adr/0001`] : []; }
};

const walk = async (browser, [width, height]) => {
  const page = await browser.newPage({ viewport: { width, height } }), problems = [];
  let where = 'start';
  page.on('pageerror', e => problems.push(`${width}px ${where}: ${e.message}`));
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + at('index.html'));
  const hashes = await page.evaluate(() => ['home', 'references', ...LESSONS.flatMap(l => l.steps.map((_, i) => `${l.id}-${i + 1}`))]);
  for (where of hashes) {
    const bad = await page.evaluate(async h => {
      location.hash = h; await new Promise(r => addEventListener('hashchange', r, { once: true }));
      const code = [...document.querySelectorAll('#text pre')].some(x => x.scrollWidth - x.clientWidth > 1);
      const empty = h.includes('-') ? !document.querySelector('#text h2')?.textContent : !document.querySelector('#home h1');
      return [document.documentElement.scrollWidth - innerWidth > 1 && 'is wider than the screen', code && innerWidth > 1000 && 'has code that does not fit', empty && 'is empty', /undefined|NaN/.test(document.querySelector('main').innerText) && 'shows undefined or NaN'].filter(Boolean);
    }, where);
    problems.push(...bad.map(b => `${width}px ${where} ${b}`));
  }
  await page.close();
  return problems;
};

const progress = async browser => {
  const context = await browser.newContext(), page = await context.newPage(), problems = [];
  const expect = (ok, text) => ok || problems.push(`progress: ${text}`);
  const open = async hash => { await page.goto('about:blank'); await page.goto(`file://${at('index.html')}#${hash}`); };
  const card = id => page.locator(`.cards a[href="#${id}-1"]`).innerText();
  await page.route(/^https?:/, r => r.abort());
  await open('home');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('aisys-done', JSON.stringify({ rag: LESSONS.find(l => l.id === 'rag').steps.map((_, i) => i) })); });
  await open('home');
  expect((await card('rag')).includes('Done'), 'a lesson finished before quizzes counted lost its mark');
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('aisys-done')); d.rag.pop(); localStorage.setItem('aisys-done', JSON.stringify(d)); });
  await open('home');
  expect((await card('rag')).includes('Done'), 'a finished lesson lost its mark when a step was added');
  const steps = await page.evaluate(() => LESSONS.find(l => l.id === 'memory').steps.length);
  for (let i = 1; i <= steps; i++) await open(`memory-${i}`);
  await open('home');
  expect((await card('memory')).includes('Quiz left'), 'a lesson with an open quiz should show "Quiz left"');
  await open(`memory-${steps}`);
  for (const q of await page.locator('.qz').all()) await q.locator('button').first().click();
  await open(`memory-${steps}`);
  expect(await page.locator('.qz button:not([disabled])').count() === 0, 'answers were lost after a reload');
  await open('home');
  expect((await card('memory')).includes('Done'), 'an answered quiz should finish the lesson');
  await open(`memory-${steps}`); await page.locator('#again').click();
  expect(await page.locator('.qz button[disabled]').count() === 0, '"Try again" should clear the answers');
  await open('home');
  expect((await card('memory')).includes('Done'), 'a finished lesson lost its mark after "Try again"');
  const other = await context.newPage(), answer = async (p, id) => { await p.goto(`file://${at('index.html')}#${id}-${await p.evaluate(x => LESSONS.find(l => l.id === x).steps.length, id)}`); await p.locator('.qz button').first().click(); };
  await other.goto(`file://${at('index.html')}`); await answer(page, 'plan'); await answer(other, 'execute');
  expect(await other.evaluate(() => { const a = JSON.parse(localStorage.getItem('aisys-quiz')).answers; return a.plan && a.execute; }), 'a second open tab overwrote answers');
  await open('home'); await page.locator('[data-home=refs]').last().click();
  expect(await page.waitForFunction(() => document.querySelector('#home h1')?.textContent === 'References', null, { timeout: 5000 }).catch(() => false), 'the References tab did not open');
  await context.close();
  return problems;
};

const paths = async browser => {
  const page = await browser.newPage({ viewport: { width: 390, height: 860 } }), problems = [];
  const expect = (ok, text) => ok || problems.push(`paths: ${text}`);
  const open = async hash => { await page.goto('about:blank'); await page.goto(`file://${at('index.html')}#${hash}`); };
  const text = selector => page.locator(selector).allInnerTexts().then(t => t[0] || '');
  await page.route(/^https?:/, r => r.abort());
  await open('home');
  const all = await page.evaluate(() => PATHS.map(p => ({ name: p.name, ids: p.ids, steps: p.ids.map(id => lessonOf(id).steps.length) })));
  for (const { name, ids, steps } of all) {
    const box = `[data-in="${name}"]`, row = id => text(`${box} li[data-lesson="${id}"]`), [a, b, c] = ids;
    await page.evaluate(([a, b, n]) => { localStorage.clear(); localStorage.setItem('aisys-path', JSON.stringify(n)); localStorage.setItem('aisys-done', JSON.stringify(Object.fromEntries([a, b].map(id => [id, lessonOf(id).steps.map((_, i) => i).slice(0, id === b ? 1 : 99)])))); localStorage.setItem('aisys-quiz', JSON.stringify({ kept: [], answers: {} })); }, [a, b, name]);
    await open('home');
    expect((await row(a)).includes('Quiz left'), `${name}: a lesson with an open quiz should show "Quiz left"`);
    expect((await row(b)).includes(`1 of ${steps[1]} steps`), `${name}: a started lesson should show its steps`);
    await open(`${a}-${steps[0]}`);
    expect((await text('#next')).includes('Quick check'), `${name}: the last step should lead to the open quiz`);
    for (const q of await page.locator('.qz').all()) await q.locator('button').first().click();
    expect((await text('#next')).includes('Finish'), `${name}: an answered quiz should let the reader finish`);
    expect(await page.locator(`#text a.see[href="#${b}-2"]`).filter({ hasText: 'Next in' }).count() === 1, `${name}: the next lesson should follow the path`);
    expect((await text('#head')).includes(`${name}, 1 of ${ids.length}`), `${name}: a lesson should show its place in the path`);
    await open('home');
    expect((await row(a)).includes('Done'), `${name}: a finished lesson should show "Done"`);
    expect((await text(box)).includes(`1 of ${ids.length} done`), `${name}: the count should include the finished lesson`);
    expect(await page.locator(`${box} .btn[href="#${b}-2"]`).count() === 1, `${name}: the button should resume the first unfinished lesson`);
    expect((await row(c)).includes('min'), `${name}: a new lesson should show its length`);
  }
  await page.evaluate(() => localStorage.clear()); await open('home');
  await page.locator(`[data-in="${all[1].name}"] .btn`).click();
  await page.waitForSelector('#head h1');
  expect((await text('#head')).includes(`${all[1].name}, 1 of`), 'starting a path should be remembered');
  await page.close();
  return problems;
};

const inBrowser = async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch { return ['Playwright is not installed, so the browser check did not run']; }
  const browser = await chromium.launch();
  try { return (await Promise.all([...WIDTHS.map(w => walk(browser, w)), progress(browser), paths(browser)])).flat(); } finally { await browser.close(); }
};

const main = async () => {
  const flags = process.argv.slice(2), content = loadContent(), { LESSONS } = content;
  if (flags.includes('--save')) {
    const old = JSON.parse(fs.readFileSync(at('addresses.json')));
    LESSONS.forEach(l => { old[l.id] = Math.max(old[l.id] || 0, l.steps.length); });
    fs.writeFileSync(at('addresses.json'), JSON.stringify(old, null, 2) + '\n');
  }
  const problems = Object.entries(RULES).flatMap(([name, rule]) => rule(content).map(p => `${name}: ${p}`));
  if (flags.includes('--browser')) problems.push(...await inBrowser());
  problems.forEach(p => console.log(p));
  console.log(`${problems.length ? 'FAIL' : 'PASS'}: ${LESSONS.length} lessons, ${LESSONS.reduce((a, l) => a + l.steps.length, 0)} steps, ${problems.length} problems`);
  process.exitCode = problems.length ? 1 : 0;
};
main().catch(e => { console.log(`FAIL: ${e.message}`); process.exitCode = 1; });
