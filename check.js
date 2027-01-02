#!/usr/bin/env node
// node check.js            check the content
// node check.js --browser  also test the rules and open every step in Chromium (needs Playwright)
// node check.js --save     record the addresses of new lessons, and write course/catalog.js
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), { spawnSync, execFile } = require('child_process');

const at = name => path.join(__dirname, name);
const MAX_FIRST = 70 * 1024, MAX_TEXT = 75 * 1024, MAX_HIDDEN = 34, MAX_LONGEST = .45, WIDTHS = [[1400, 900], [375, 800]], OUT = '.artifacts/verification';

// The page and its topic files as one string, with each kind of text and the labs of each topic in a block of their own. The rules and their tests read that.
const TEXT_FILE = /^courseText\('([^']+)', \(\) => \{\/\*\n([\s\S]*?)\n\*\/\}\);\n(?:\n\/\/ Labs\n(\{\n[\s\S]*\n\}\n))?$/;
const readText = p => fs.readFileSync(at(p), 'utf8').replace(/\r\n/g, '\n');
const readFiles = () => ['ai', 'basics', '.'].flatMap(dir => fs.readdirSync(at(`course/${dir}`)).filter(f => f.endsWith('.js') && f !== 'catalog.js').sort().map(f => {
  const name = path.posix.join(dir, f.slice(0, -3)), source = readText(`course/${name}.js`), m = source.match(TEXT_FILE);
  if (!m || m[1] !== name) throw Error(`course/${name}.js must start with "courseText('${name}', () => {/*", and its text must end with "*/});" and hold no other "*/". After that comes nothing, or "// Labs" and one block in { }`);
  return { name, text: m[2], labs: m[3] || '', source };
}));
const BLOCKS = { more: n => n.startsWith('ai/'), basics: n => n.startsWith('basics/'), references: n => n === 'references', prompts: n => n === 'prompts', exercises: n => n === 'exercises' };
const TEXT_BLOCK = /<script (?:type="text\/plain" id="\w+"|data-labs="[^"]+")>[\s\S]*?<\/script>\n/g;
const LAB_BLOCK = /<script data-labs="([^"]+)">\n([\s\S]*?)<\/script>/g;
const readPage = files => readText('index.html') + files.filter(f => f.labs).map(f => `<script data-labs="${f.name}">\n${f.labs}</script>\n`).join('') + Object.entries(BLOCKS).map(([id, mine]) => `<script type="text/plain" id="${id}">\n${files.filter(f => mine(f.name)).map(f => f.text).join('\n')}\n</script>\n`).join('');
const readCatalog = () => { try { return readText('course/catalog.js'); } catch { return ''; } };

// What the home page and the lists show before a text file is loaded.
const catalogOf = ({ LESSONS, EXERCISES, REFS }) => {
  const list = xs => `[\n${xs.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]`;
  return `// Written by "node check.js --save". Do not edit.
const CATALOG = {
  references: ${REFS.flatMap(g => g.items).length},
  lessons: ${list(LESSONS.map(l => ({ id: l.id, name: l.name, icon: l.icon, color: l.color, group: l.group, track: l.track, level: l.level, steps: l.steps.length, words: wordsOf(l) })))},
  exercises: ${list(EXERCISES.map(({ id, name, icon, color, group, time, lessons, done }) => ({ id, name, icon, color, group, time, lessons, done: done.length })))}
};
`;
};

// Words for the search: many lessons have a playful name, so "speculative" must find "Guess ahead, check once".
const SMALL_WORDS = new Set('the and for that with one not are you what how when why its from than can has does but two into who each this they them your which only more all out was too same'.split(' '));
const wordsOf = ({ name, group, sub, learn, steps }) => {
  const bold = steps.flatMap(s => [...s.p, s.note?.[1] || '']).flatMap(p => [...p.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]));
  const split = t => t.toLowerCase().match(/[a-z][a-z0-9]+/g) || [], known = split(`${name} ${group}`);
  return [...new Set(split([sub, ...learn.map(x => x[0]), ...bold].join(' ')))].filter(w => w.length > 2 && !SMALL_WORDS.has(w) && !known.includes(w)).join(' ');
};

const load = html => {
  const readBlock = id => {
    const m = html.match(new RegExp(`<script type="text/plain" id="${id}">([\\s\\S]*?)</script>`));
    if (!m) throw Error(`the page has no text block "${id}"`);
    return m[1];
  };
  const content = html.match(/<script id="content">\n([\s\S]*?)<\/script>/)?.[1];
  if (!content) throw Error('index.html has no script "content"');
  // Where each part stands, so that a rule can name the file and the line.
  const lineOf = (source, code) => source.slice(0, source.indexOf(code)).split('\n').length;
  const parts = [{ file: 'index.html', line: lineOf(html, content), code: content }, ...[...html.matchAll(LAB_BLOCK)].map(([, name, code]) => ({ file: `course/${name}.js`, line: lineOf(readText(`course/${name}.js`), '\n// Labs\n') + 2, code }))];
  const script = parts.map(p => p.code).join('\n');
  const names = '{ LESSONS, LABS, REFS, PATHS, LEVELS, ICON, FILL, seeOf, shown, edgesAt, parseEdge, parseFlow, EXERCISES, PROMPTS, BREAK_SYSTEMS, breakRun, breakState, breakCheck, fileOf }';
  return { ...vm.runInNewContext(`${script}\n;(${names})`, { readBlock, CATALOG: null }), html, script, parts, readBlock };
};
const addressesOnDisk = () => JSON.parse(fs.readFileSync(at('addresses.json'), 'utf8'));
const addressesOnMain = () => {
  const r = spawnSync('git', ['show', 'origin/main:addresses.json'], { cwd: __dirname, encoding: 'utf8' });
  return r.status === 0 ? JSON.parse(r.stdout) : null;
};

const repeats = xs => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
const labNames = script => [...script.matchAll(/^  (\w+): \{ title:/gm)].map(m => m[1]);
const textOf = l => JSON.stringify([l.sub, l.nodes, l.steps, l.quiz]);
const TAGS = ['Problem', 'Concept', 'Technique', 'Solution', 'Numbers', 'Trade-off', 'Failure', 'Recap'];
// Arrows that run behind a box they do not belong to, one line for each arrow and box. The corner rule is the same as "route" in the app script.
const hiddenArrows = ({ LESSONS, shown, edgesAt }) => [...new Set(LESSONS.flatMap(l => l.steps.flatMap((s, n) => {
  const spot = id => s.pos?.[id] || [l.nodes[id].u, l.nodes[id].v], ab = ([u, v]) => [(u + v) / 2, (u - v) / 2], ids = shown(l, n);
  const on = ([a, b], [p, q], [r, t]) => p === r ? a === p && b > Math.min(q, t) && b < Math.max(q, t) : b === q && a > Math.min(p, r) && a < Math.max(p, r);
  return edgesAt(l, n).flatMap(e => {
    const p = ab(spot(e.a)), q = ab(spot(e.b)), corner = e.bend === 'A' ? [q[0], p[1]] : [p[0], q[1]];
    const behind = ids.filter(id => id !== e.a && id !== e.b).filter(id => { const x = ab(spot(id)); return on(x, p, corner) || on(x, corner, q) || String(x) === String(corner); });
    return behind.map(id => `${l.id}: the arrow ${e.a} to ${e.b} runs behind "${id}"`);
  });
})))];
const reads = f => { try { return f(); } catch { return null; } };
const fails = f => { try { f(); } catch (e) { return e.message; } };
// What must stay where it is: the steps of a lesson, and the checks of an exercise, because ticks are stored by position.
const fixedParts = ({ LESSONS, EXERCISES }) => Object.fromEntries([...LESSONS.map(l => [l.id, l.steps.length]), ...EXERCISES.map(e => [`exercise-${e.id}`, e.done.length])]);
const longest = q => q.a >= 0 && q.o.every((o, i) => i === q.a || o.length < q.o[q.a].length);

// Uses of the page, written so that words like "document" in lesson text do not match.
const PAGE = /(?<![\w.'"-])(?:(?:document|window|globalThis|navigator|location|history)(?:\??\.\w|\[)|(?:localStorage|sessionStorage)\b|(?:alert|fetch|matchMedia|getComputedStyle|addEventListener|requestAnimationFrame|setTimeout|setInterval)\(|(?<=[=(,:?]\s*)(?:document|window|globalThis)\s*[;,)])/g;

// Titles of four words or more. Shorter ones, such as "ReAct", are often the technique a lesson teaches.
const longTitles = REFS => REFS.flatMap(g => g.items).flatMap(r => { const t = r.title.replace(/\s*\(\d{4}\)$/, ''); return [...new Set([t, ...t.split(': ')])]; }).filter(t => t.split(/\s+/).length >= 4);

// One name for each cache, see README.md. The reference list keeps the titles as they were published.
const RETIRED_NAMES = [
  [/\bshared (?:beginning|prefix(?: KV)? cache)s?\b|\breus(?:e|es|ed|ing) (?:the |shared )?\**beginnings?\b/i, 'prefix cache, or prompt cache for a model service'],
  [/\b(?:answer|reply) cach(?:e|es|ing)\b/i, 'response cache'],
  [/\bsimilarity cach(?:e|es|ing)\b/i, 'semantic cache']
];

// The first state, both ends of each slider, every choice, and a few presses of each button.
const labStates = l => {
  const after = (f, times) => Array.from({ length: times }).reduce(all => [...all, f(all.at(-1))], [{ ...l.init }]).slice(1);
  const choices = c => ({ range: () => [c.min, c.max], seg: () => c.opts.map(o => o[0]), toggle: () => [true, false], text: () => [''] })[c.type]?.() || [];
  return [{ ...l.init }, ...l.ui.flatMap(c => choices(c).map(v => ({ ...l.init, [c.k]: v }))), ...Object.values(l.acts || {}).flatMap(f => after(f, 5)), ...(l.tick ? after(l.tick, 20) : [])];
};
const labFault = l => {
  let last = l.init;
  return fails(() => labStates(l).forEach(s => { last = s; if (/undefined|NaN|Infinity/.test(l.out({ ...s }))) throw Error('shows undefined, NaN or Infinity'); }))?.concat(` with ${JSON.stringify(last).slice(0, 120)}`);
};

// The welcome page stands outside the course page, so a link to a lesson that is gone would stay unseen.
const WELCOME = 'welcome/index.html', PLACES = ['home', 'exercises', 'break'];
const welcomeFaults = (text, { LESSONS }) => {
  const steps = new Map(LESSONS.map(l => [l.id, l.steps.length])), links = [...new Set([...text.matchAll(/index\.html#([\w-]+)/g)].map(m => m[1]))];
  const good = h => { const [, id, n] = h.match(/^(\w+)-(\d+)$/) || []; return PLACES.includes(h) || (+n >= 1 && +n <= steps.get(id)); };
  // At /welcome, without a slash at the end, "picture.webp" means /picture.webp. A path from "../" works with and without the slash.
  const files = [...text.matchAll(/\b(?:src|srcset|href)="(?!https?:|#|\$)([^"#]+)/g)].map(m => m[1]);
  return [
    ...(links.length ? links.filter(h => !good(h)).map(h => `${WELCOME}: the link #${h} leads to nothing`) : [`${WELCOME} has no link to the course`]),
    ...files.filter(f => !f.startsWith('../')).map(f => `${WELCOME}: start the path "${f}" with "../", or it breaks at /welcome`),
    ...files.filter(f => f.startsWith('../') && !fs.existsSync(at(`welcome/${f}`))).map(f => `${WELCOME}: the file "${f}" does not exist`),
  ];
};

const RULES = {
  welcome: c => welcomeFaults(c.welcome ?? readText(WELCOME), c),
  page: ({ parts }) => parts.flatMap(({ file, line, code }) => [...code.matchAll(PAGE)].map(m => `${file}:${line + code.slice(0, m.index).split('\n').length - 1} ${file === 'index.html' ? 'the content script' : 'a lab'} uses "${m[0]}". Move it to the app script`)),
  labs: ({ LESSONS, LABS, script, parts, fileOf }) => {
    const home = Object.fromEntries(parts.flatMap(p => labNames(p.code).map(n => [n, p.file])));
    const defined = labNames(script), used = LESSONS.flatMap(l => l.steps.slice(0, -1).map(s => s.lab).filter(Boolean));
    return [
      ...repeats(defined).map(n => `lab "${n}" is defined twice, so the later one wins. Rename one`),
      ...Object.keys(LABS).filter(n => !defined.includes(n)).map(n => `lab "${n}" is not written as "  ${n}: { title:", so repeats cannot be seen`),
      ...used.filter(n => !LABS[n]).map(n => `lab "${n}" is used but not defined`),
      ...repeats(used).map(n => `lab "${n}" is used on two steps and would share its state`),
      ...LESSONS.flatMap(l => l.steps.map(s => s.lab).filter(n => home[n] && home[n] !== `course/${fileOf(l)}.js`).map(n => `lab "${n}" is in ${home[n]}, but ${l.id} loads only course/${fileOf(l)}.js. Move it`)),
      ...Object.entries(LABS).map(([n, l]) => [n, labFault(l)]).filter(x => x[1]).map(([n, e]) => `lab "${n}" fails: ${e}`),
      ...defined.filter(n => !used.includes(n)).map(n => `lab "${n}" is never used. Delete it`),
      ...LESSONS.flatMap(l => l.steps.flatMap((s, i) => [
        LABS[s.lab]?.flows && !s.flowsBy && `lab "${s.lab}" moves the dots, but the step does not say so. Add "flowsBy: ${s.lab}"`,
        s.flowsBy && !LABS[s.flowsBy]?.flows && `"flowsBy: ${s.flowsBy}" names a lab that is missing or has no flows`
      ].filter(Boolean).map(t => `${l.id}-${i + 1} ${t}`)))
    ];
  },
  sources: ({ LESSONS, REFS }) => {
    const titles = longTitles(REFS).map(t => [t, JSON.stringify(t).slice(1, -1).toLowerCase()]);
    return LESSONS.flatMap(l => {
      const text = textOf(l), low = text.toLowerCase();
      return [
        ...(low.includes('cheat sheet') ? [`${l.id}: mentions the cheat sheet. Remove it`] : []),
        ...(/https?:\/\/(?!\w*\.?example)[\w-]+\.\w|\bet al\b|\bRFC \d+|\barXiv\b/i.test(text) ? [`${l.id}: names a source. Move it to the reference list`] : []),
        ...titles.filter(([, t]) => low.includes(t)).map(([t]) => `${l.id}: names the source "${t}". Keep it in the reference list only`),
        ...(l.refs || l.steps.some(s => s.src || s.own) ? [`${l.id}: has a source field. Move it to the reference list`] : [])
      ];
    });
  },
  names: ({ readBlock, script }) => [...['more', 'basics', 'prompts', 'exercises'].map(id => [id, readBlock(id)]), ['content', script]].flatMap(([id, text]) =>
    text.split('\n').flatMap(line => RETIRED_NAMES.flatMap(([old, name]) => { const m = line.match(old); return m ? [`${id}: "${m[0]}" is a retired name. Use ${name}`] : []; }))),
  format: ({ LESSONS, readBlock }) => [
    ...['more', 'basics'].flatMap(id => readBlock(id).split('\n').filter(x => x.startsWith('== ') && x.split(' | ').length !== 3).map(x => `"${x.slice(0, 50)}" needs exactly: == Short name | Tag | Headline`)),
    ...LESSONS.flatMap(l => l.steps.flatMap(s => s.p.filter(p => /^\w+: ?\S+( \||$)|^(ref|own|src|source): /i.test(p)).map(p => `${l.id}: "${p.slice(0, 40)}" is not a line type and would show as text`))),
    ...LESSONS.flatMap(l => l.steps.flatMap((s, i) => [!s.note && 'needs a "* Label: text" note', !TAGS.includes(s.tag) && `has the unknown tag "${s.tag}"`].filter(Boolean).map(t => `${l.id}-${i + 1} ${t}`)))
  ],
  levels: ({ LESSONS, LEVELS }) => LESSONS.filter(l => !LEVELS[l.level]).map(l => `${l.id}: needs "level: basic", "level: intermediate" or "level: advanced", got "${l.level || ''}"`),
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
  // Older lessons have some. Never raise the limit: move a box, or choose the other corner with /A or /B.
  arrows: content => { const all = hiddenArrows(content); return all.length > MAX_HIDDEN ? [`${all.length} arrows run behind a box, limit ${MAX_HIDDEN}. The new one is among these:`, ...all] : []; },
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
  addresses: ({ LESSONS, EXERCISES, saved: old, main }) => {
    const now = fixedParts({ LESSONS, EXERCISES });
    return [
      ...(main ? Object.keys(main).filter(id => !(old[id] >= main[id])).map(id => `addresses.json: ${id} has ${main[id]} parts on origin/main, now ${old[id] || 0}. Restore it, readers have links to it`) : ['cannot read addresses.json on origin/main. Run "git fetch origin main"']),
      ...repeats(LESSONS.map(l => l.id)).map(id => `lesson id "${id}" is used twice`),
      ...LESSONS.filter(l => !/^[a-z]+$/.test(l.id)).map(l => `lesson id "${l.id}" must be lowercase letters only`),
      ...Object.keys(old).filter(id => !(now[id] >= old[id])).map(id => `${id}: had ${old[id]} parts, now ${now[id] || 0}. Links and progress would break`),
      ...Object.keys(now).filter(id => !old[id]).map(id => `${id}: new lesson or exercise. Run "node check.js --save"`)
    ];
  },
  // A lesson says what pulls and why. The exercises make the reader choose.
  tradeoffs: ({ LESSONS }) => LESSONS.filter(l => !l.steps.some(s => s.tag === 'Trade-off' || s.note?.[0] === 'Trade-off' || s.p.some(p => p.startsWith('**Trade-off:**'))))
    .map(l => `${l.id}: names no trade-off. Add a paragraph "**Trade-off:** what pulls, and when to take which side" to a step`),
  exercises: ({ LESSONS, EXERCISES, PROMPTS, ICON, FILL }) => {
    const ids = LESSONS.map(l => l.id), SHORTEST = 150;
    const promptFaults = p => [!p.title && 'has no title', !(p.text.length >= SHORTEST) && `is shorter than ${SHORTEST} letters`].filter(Boolean).map(t => `prompt "${p.title}" ${t}`);
    const few = (e, k, n) => e[k].length < n && `needs at least ${n} "${k}:" lines`;
    return [
      ...repeats(EXERCISES.map(e => e.id)).map(id => `exercise id "${id}" is used twice`),
      ...ids.filter(id => !EXERCISES.some(e => e.lessons.includes(id))).map(id => `${id}: no exercise uses this lesson. Name it in the "lessons:" line of one, or add a scenario`),
      ...EXERCISES.flatMap(e => [
        !/^[a-z]+$/.test(e.id) && 'needs an id of lowercase letters only',
        !(e.name && e.group && e.sub) && 'needs a name, a group and a situation',
        (!ICON[e.icon] || !FILL[e.color]) && `has the unknown icon or color "${e.icon} ${e.color}"`,
        !e.time && 'needs a "time:" line',
        !e.lessons.length && 'needs a "lessons:" line',
        ...e.lessons.filter(id => !ids.includes(id)).map(id => `names unknown lesson "${id}"`),
        few(e, 'you', 3), few(e, 'done', 3), few(e, 'own', 2),
        e.prompts.length < 2 && 'needs at least two prompts',
        !e.prompts.some(p => /\[[^\]]+\]/.test(p.text)) && 'has no [BLANK] in its prompts, so the reader has nothing to decide',
        ...e.lines.filter(l => !/^(time|lessons|sheet|also|you|done|own): \S/.test(l)).map(l => `has the unknown line "${l.slice(0, 40)}"`),
        ...[e.sheet, ...e.also].filter(t => !PROMPTS.some(p => p.title === t)).map(t => `names the unknown general prompt "${t}"`),
        ...e.prompts.flatMap(promptFaults),
        /https?:\/\//.test(JSON.stringify(e)) && 'has a link. Name the lesson, and put the link in the reference list'
      ].filter(Boolean).map(t => `exercise ${e.id}: ${t}`)),
      ...PROMPTS.flatMap(p => [!p.when && `prompt "${p.title}" does not say when to use it`, ...promptFaults(p)].filter(Boolean))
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
  files: ({ LESSONS, files, fileOf }) => {
    const home = Object.fromEntries(files.flatMap(f => [...f.text.matchAll(/^@(\w+) \| /gm)].map(m => [m[1], f.name])));
    return LESSONS.filter(l => home[l.id] !== fileOf(l)).map(l => `${l.id}: is in course/${home[l.id]}.js, but the page looks for its group "${l.group}" in course/${fileOf(l)}.js. Move it`);
  },
  catalog: content => content.catalog === catalogOf(content) ? [] : ['course/catalog.js does not match the lessons and exercises. Run "node check.js --save"'],
  // What every reader waits for, and what one more click costs.
  size: ({ html, files, catalog }) => {
    const kb = x => zlib.gzipSync(x).length, first = kb(html.replace(TEXT_BLOCK, '')) + kb(catalog);
    return [
      ...(first > MAX_FIRST ? [`index.html and course/catalog.js are ${Math.round(first / 1024)} KB gzipped, limit ${MAX_FIRST / 1024}. See docs/adr/0013`] : []),
      ...files.filter(f => kb(f.source) > MAX_TEXT).map(f => `course/${f.name}.js is ${Math.round(kb(f.source) / 1024)} KB gzipped, limit ${MAX_TEXT / 1024}. Split its group. See docs/adr/0012`)
    ];
  }
};

const watch = (page, problems, where) => {
  page.on('pageerror', e => problems.push(`${where()}: ${e.message}`));
  // Web requests are blocked during the check, so their load errors are expected.
  page.on('console', m => { if (m.type() === 'error' && !/^https?:/.test(m.location().url)) problems.push(`${where()}: console error: ${m.text()}`); });
};

const PAGE_URL = `file://${at('index.html')}`;
// The page marks what it shows, because a text file may still be on its way when the address has changed.
const shows = (page, hash) => page.waitForFunction(h => document.body.dataset.shown === h, hash, { timeout: 5000 }).then(() => true, () => false);
const blockWeb = page => page.route(/^https?:/, r => r.abort());
// Leaves the page first, because a new hash alone does not reload it.
const opener = page => async hash => { await page.goto('about:blank'); await page.goto(`${PAGE_URL}#${hash}`); await shows(page, hash); };

const walk = async (browser, [width, height]) => {
  const page = await browser.newPage({ viewport: { width, height } }), problems = [];
  let where = 'start';
  watch(page, problems, () => `${width}px ${where}`);
  await blockWeb(page);
  // Not #home: the walk starts there, and only a new hash gives a hashchange.
  await page.goto(`${PAGE_URL}#references`);
  const hashes = await page.evaluate(() => ['home', 'references', 'exercises', 'break', ...Object.keys(BREAK_SYSTEMS).map(id => 'break-'+id), ...EXERCISES.map(e => `exercise-${e.id}`), ...LESSONS.flatMap(l => l.steps.map((_, i) => `${l.id}-${i + 1}`))]);
  for (where of hashes) {
    const bad = await page.evaluate(async h => {
      location.hash = h; await new Promise(r => addEventListener('hashchange', r, { once: true }));
      for (const end = Date.now() + 5000; document.body.dataset.shown !== h;) { if (Date.now() > end) return ['did not load']; await new Promise(r => setTimeout(r, 5)); }
      const code = [...document.querySelectorAll('#text pre')].some(x => x.scrollWidth - x.clientWidth > 1);
      const empty = /-\d+$/.test(h) ? !document.querySelector('#text h2')?.textContent : !document.querySelector('#home h1');
      return [document.documentElement.scrollWidth - innerWidth > 1 && 'is wider than the screen', code && innerWidth > 1000 && 'has code that does not fit', empty && 'is empty', /undefined|NaN/.test(document.querySelector('main').innerText) && 'shows undefined or NaN'].filter(Boolean);
    }, where);
    problems.push(...bad.map(b => `${width}px ${where} ${b}`));
  }
  await page.close();
  return problems;
};

const progress = async browser => {
  const context = await browser.newContext(), page = await context.newPage(), problems = [];
  context.on('page', p => watch(p, problems, () => 'progress'));
  watch(page, problems, () => 'progress');
  const expect = (ok, text) => ok || problems.push(`progress: ${text}`);
  const open = opener(page);
  const card = id => page.locator(`.cards a[href="#${id}-1"]`).textContent(); // Its topic may be closed.
  await blockWeb(page);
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
  const other = await context.newPage(), answer = async (p, id) => { const hash = `${id}-${await p.evaluate(x => LESSONS.find(l => l.id === x).steps.length, id)}`; await p.goto(`${PAGE_URL}#${hash}`); await shows(p, hash); await p.locator('.qz button').first().click(); };
  await other.goto(`${PAGE_URL}#home`); await answer(page, 'plan'); await answer(other, 'execute');
  expect(await other.evaluate(() => { const a = JSON.parse(localStorage.getItem('aisys-quiz')).answers; return a.plan && a.execute; }), 'a second open tab overwrote answers');
  await open('home'); await page.locator('.foot a[href="#references"]').click();
  expect(await page.waitForFunction(() => document.querySelector('#home h1')?.textContent === 'References', null, { timeout: 5000 }).catch(() => false), 'the References link in the footer did not open the list');
  await page.locator('[data-home=basics]').click();
  expect(await page.waitForFunction(() => document.querySelector('[data-home=basics][aria-pressed=true]') && document.querySelector('.cards'), null, { timeout: 5000 }).catch(() => false), 'a track button did not lead back from the references');
  await context.close();
  return problems;
};

const paths = async browser => {
  const page = await browser.newPage({ viewport: { width: 390, height: 860 } }), problems = [];
  watch(page, problems, () => 'paths');
  const expect = (ok, text) => ok || problems.push(`paths: ${text}`);
  const open = opener(page);
  const text = selector => page.locator(selector).allInnerTexts().then(t => t[0] || '');
  await blockWeb(page);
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

const practice = async browser => {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage(), problems = [];
  watch(page, problems, () => 'practice');
  const expect = (ok, text) => ok || problems.push(`practice: ${text}`);
  const open = opener(page), title = t => page.waitForFunction(t => document.querySelector('#home h1')?.textContent === t, t, { timeout: 5000 }).then(() => true, () => false);
  await blockWeb(page);
  await open('home'); await page.locator('[data-home=exercises]').click();
  expect(await title('Practice'), 'the Practice button did not open the list');
  const [first, second] = await page.evaluate(() => EXERCISES.map(e => ({ id: e.id, name: e.name, checks: e.done.length, lesson: e.lessons[0] })));
  await page.locator(`.cards a[href="#exercise-${first.id}"]`).click();
  expect(await title(first.name), 'a card did not open its exercise');
  await page.locator('.prompt[open] [data-copy]').first().click(); await page.waitForFunction(() => document.querySelector('.prompt[open] [data-copy]').textContent === 'Copied', null, { timeout: 2000 }).catch(() => {});
  const visiblePrompt = await page.locator('.prompt[open] pre').first().textContent();
  expect(await page.evaluate(() => navigator.clipboard.readText()) === visiblePrompt, 'the Copy button did not copy the displayed prompt');
  // A fresh AI session needs the built-in scenario, but not the learner's own decision.
  const scenarios = await page.evaluate(() => EXERCISES.filter(e => e.prompts.some(p => p.text.includes('[PASTE THE SITUATION]'))).map(e => ({ id: e.id, sub: e.sub, prompts: e.prompts.map(p => p.text) })));
  for (const e of scenarios) {
    await open(`exercise-${e.id}`);
    const shown = await page.locator('.prompt[open] pre').allTextContents();
    const expected = e.prompts.map(text => text.replace(/\[PASTE THE SITUATION\]\.?/g, () => e.sub));
    expect(JSON.stringify(shown) === JSON.stringify(expected), `${e.id}: scenario or learner placeholders are wrong`);
    if (e.id === 'onlyagents') {
      await page.locator('.prompt[open] [data-copy]').first().click();
      await page.waitForFunction(() => document.querySelector('.prompt[open] [data-copy]').textContent === 'Copied', null, { timeout: 2000 }).catch(() => {});
      expect(await page.evaluate(() => navigator.clipboard.readText()) === expected[0], 'the chair prompt did not copy its scenario');
      expect(shown[1]?.includes('[PASTE YOUR PAGE]'), 'the learner decision must stay blank');
    }
  }
  await open(`exercise-${first.id}`);
  await page.locator('[data-tick="0"]').check(); await open(`exercise-${first.id}`);
  expect(await page.locator('[data-tick="0"]').isChecked(), 'a tick was lost after a reload');
  await open('exercises');
  expect((await page.locator(`.cards a[href="#exercise-${first.id}"]`).innerText()).includes(`1 of ${first.checks}`), 'the list does not show how many checks are ticked');
  await open(`exercise-${first.id}`); for (const box of await page.locator('[data-tick]').all()) await box.check();
  await open('exercises');
  expect((await page.locator(`.cards a[href="#exercise-${first.id}"]`).innerText()).includes('Done'), 'an exercise with all checks ticked should show "Done"');
  await open(`exercise-${first.id}`); await page.locator('[data-tick="0"]').uncheck(); await page.locator(`a[href="#exercise-${second.id}"]`).click();
  expect(await title(second.name), 'the link to the next exercise did not work');
  expect(await page.locator('[data-tick]:checked').count() === 0, 'ticks of one exercise showed up in another');
  await open(`${first.lesson}-${await page.evaluate(id => lessonOf(id).steps.length, first.lesson)}`);
  expect(await page.locator('#text a[href^="#exercise-"]').count() > 0, 'the last step of a lesson should link to its exercise');
  await open('exercises'); await page.locator('[data-home=ai]').click();
  expect(await page.waitForFunction(() => document.querySelector('[data-home=ai][aria-pressed=true]') && !document.querySelector('[data-copy]'), null, { timeout: 5000 }).then(() => true, () => false), 'a track button did not lead back from the practice list');
  await context.close();
  return problems;
};

const productionAgent = async browser => {
  const page = await browser.newPage({ viewport: { width: 390, height: 860 } }), problems = [];
  watch(page, problems, () => 'production agent');
  const expect = (ok, text) => ok || problems.push(`production agent: ${text}`);
  const open = opener(page);
  await blockWeb(page);
  await open('productionagent-1');
  expect(await page.locator('#text h2').innerText() === 'A fluent answer is not a payment receipt', 'the first step did not open');
  await page.locator('#next').click();
  expect(await page.waitForURL(url => url.hash === '#productionagent-2', { timeout: 5000 }).then(() => true, () => false) && await shows(page, 'productionagent-2'), 'Next did not open the routing step');
  await open('productionagent-7');
  const press = async (...names) => { for (const name of names) await page.getByRole('button', { name, exact: true }).click(); };
  const result = () => page.locator('#out').innerText();
  const has = async (...words) => { const value = await result(); return words.every(word => value.includes(word)); };
  await press('Timeout after return', 'Advance', 'Advance', 'Advance');
  expect(await has('Awaiting approval', 'Provider returns\n0'), 'approval did not hold the payment');
  await press('Approve', 'Advance');
  expect(await has('Outcome unknown', 'Pending', 'Provider returns\n1'), 'lost response was not kept pending');
  await press('Reconcile / retry', 'Advance', 'Reconcile / retry');
  expect(await has('Finished', 'Receipt recorded', 'Provider returns\n1'), 'reconciliation did not finish once');
  await press('Wrong owner', 'Advance', 'Advance', 'Advance', 'Approve');
  expect(await has('Denied', 'Provider returns\n0'), 'wrong-owner action was not denied');
  await press('Budget exhausted', 'Advance', 'Advance', 'Approve');
  expect(await has('Budget stopped', 'Provider returns\n0'), 'budget stop was not enforced');
  await page.locator('#next').click();
  expect(await page.waitForURL(url => url.hash === '#productionagent-8', { timeout: 5000 }).then(() => true, () => false) && await shows(page, 'productionagent-8'), 'recap did not open');
  expect(await page.locator('#lab').innerText().then(t => t.includes('Quick check')), 'recap did not offer the quiz');
  await page.close();
  return problems;
};

const breakLab = async (browser, [width,height]) => {
  const page = await browser.newPage({viewport:{width,height}}), problems = [];
  let where = 'catalog';
  watch(page, problems, () => 'Break Lab '+width+'px '+where);
  const expect = (ok,text) => ok || problems.push('Break Lab '+width+'px '+where+': '+text);
  await blockWeb(page);
  await page.goto(PAGE_URL + '#home');
  await page.locator('a[href="#break"].cont').click();
  await page.waitForURL(url=>url.hash === '#break');
  await page.locator('.cards a[href="#break-rag"]').waitFor({state:'visible'});
  expect(await page.locator('.cards a[href^="#break-"]').count()===3,'catalog does not contain all three labs');
  const fixtures = {
    rag: [2,'index',{replicas:1},4,{replicas:2,quota:1},{standby:1}],
    gateway: [2,'model',{fallback:1},5,{replicas:1,primary:1},{secondary:2}],
    agent: [2,'worker',{replicas:1},4,{replicas:2,quota:1,toolQuota:1},{bounded:1}]
  };
  const ready = id => page.waitForFunction(id => location.hash === '#break-'+id &&
    document.querySelector('#home h1')?.textContent === BREAK_SYSTEMS[id].title+' · Break Lab',id);
  const load = v => page.locator('[data-break-load="'+v+'"]').click();
  const status = () => page.locator('.break-diagnosis').innerText();
  const check = async (n) => {
    await page.locator('#break-check').click();
    expect((await page.locator('#break-challenges h2').innerText()).includes(n+'/6'),'challenge count wrong');
  };
  const settings = async values => {
    if (!await page.locator('.break-settings').evaluate(el=>el.open)) await page.locator('.break-settings summary').click();
    for (const [key,value] of Object.entries(values)) await page.locator('#break-'+key).selectOption(String(value));
  };
  try {
    for (const [id,[first,part,repair,next,scale,resolve]] of Object.entries(fixtures)) {
      where=id;
      await page.goto(PAGE_URL+'#break');
      await page.locator('.cards a[href="#break-'+id+'"]').click();
      await ready(id);
      expect((await status()).includes('All required capacity available'),'baseline is not healthy');
      await check(0);
      // The real slider must update the visible multiplier and model as it moves.
      await page.locator('#break-load').focus();
      await page.keyboard.press('ArrowRight');
      expect(await page.locator('#break-load-value').innerText()==='1.5×','slider not connected');
      await load(first);
      expect((await page.locator('[data-part="'+part+'"]').innerText()).includes('Over limit'),'expected constrained component not red');
      await check(1);
      await settings(repair);
      expect((await status()).includes('All required capacity available'),'first repair did not recover service');
      await check(2);
      await load(next); await check(3);
      await settings(scale); await check(4);
      await settings({incident:1});
      expect((await status()).includes('Bottleneck:'),'incident did not affect capacity');
      await check(5);
      await settings(resolve); await check(6);
      expect((await status()).includes('All required capacity available'),'incident recovery failed');
      await page.reload();
      expect((await page.locator('#break-challenges h2').innerText()).includes('6/6'),'challenge progress lost on reload');
      const other = id === 'rag' ? 'gateway' : 'rag';
      await page.goto(PAGE_URL+'#break-'+other); await ready(other);
      expect((await page.locator('#break-challenges h2').innerText()).includes('0/6'),'completion leaked to another lab');
      await page.goto(PAGE_URL+'#break-'+id); await ready(id);
      expect((await page.locator('#break-challenges h2').innerText()).includes('6/6'),'switching labs lost completion');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
      await settings({});
      await page.locator('#break-reset').click();
      expect(await page.locator('#break-load-value').innerText()==='1×','reset did not reset traffic');
      expect((await page.locator('#break-challenges h2').innerText()).includes('0/6'),'reset did not reset challenges');
      expect((await status()).includes('All required capacity available'),'reset did not restore baseline');
    }
    where='lesson link';
    await page.goto(PAGE_URL+'#productionagent-1'); await shows(page, 'productionagent-1');
    const progressBefore = await page.evaluate(()=>localStorage.getItem('aisys-done'));
    await page.getByRole('link',{name:'Open Break Lab',exact:true}).click();
    await page.waitForURL(url=>url.hash==='#break-agent');
    expect(progressBefore===await page.evaluate(()=>localStorage.getItem('aisys-done')),'Break Lab wrote lesson progress');
    await page.getByRole('link',{name:'Read the lesson',exact:true}).click();
    await page.waitForURL(url=>url.hash==='#productionagent-1');
  } catch (e) { problems.push('Break Lab '+width+'px '+where+': '+e.message); }
  await page.close();
  return problems;
};

// Finding a lesson, reading a diagram on a phone, and a text file that does not arrive.
const reading = async browser => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), problems = [];
  const expect = (ok, text) => ok || problems.push(`reading: ${text}`), open = opener(page);
  watch(page, problems, () => 'reading');
  await blockWeb(page);
  await open('home');
  expect(await page.evaluate(() => [...document.scripts].every(s => !/course\/(?!catalog)/.test(s.src))), 'the home page loaded lesson text that it does not show');
  await page.locator('#hunt').fill('speculative decoding');
  expect(await page.locator('#found a[href="#speculate-1"]').isVisible() && !await page.locator('.paths').isVisible(), 'the search on the home page did not find a lesson');
  await page.locator('#hunt').fill('zzz');
  expect((await page.locator('#hits').innerText()).startsWith('No lesson'), 'a search without a result should say so');
  await page.locator('#hunt').fill('');
  expect(await page.locator('.paths').isVisible(), 'an empty search should bring the home page back');
  await page.locator('.levels button[data-level="basic"]').click();
  expect(await page.locator('.topics a[href="#problem-1"]').isVisible() && await page.locator('.topics a[href="#quantize-1"]').count() === 0, 'the Basic level filter did not filter lessons');
  await page.locator('.levels button[data-level="all"]').click();
  await page.locator('.topics summary', { hasText: 'Running models' }).click();
  await page.locator('.topics a[href="#quantize-1"]').click();
  expect(await shows(page, 'quantize-1'), 'a lesson in a topic did not open');
  expect(/Running models, lesson \d of 9,/.test(await page.locator('#head .crumb').innerText()), 'the line above the title should count the lessons of the topic');
  for (const [id, n] of await page.evaluate(() => LESSONS.map(l => [l.id, l.steps.length]))) {
    await page.evaluate(h => { location.hash = h; }, `${id}-${n}`);
    if (!await shows(page, `${id}-${n}`)) { problems.push(`reading: ${id} did not load`); continue; }
    const least = await page.evaluate(() => 13.5 * document.querySelector('#cam').style.transform.match(/scale\(([\d.]+)/)[1]);
    expect(least >= 11, `${id}: labels are ${least.toFixed(1)} pixels high on a phone, at least 11 is readable`);
  }
  await page.close();
  const lost = await browser.newPage();
  await blockWeb(lost);
  await lost.route('**/course/ai/agents.js', r => r.abort());
  await lost.goto(`${PAGE_URL}#research-1`);
  expect(await lost.locator('#retry').waitFor({ timeout: 5000 }).then(() => true, () => false), 'a file that does not arrive should offer "Try again"');
  await lost.unroute('**/course/ai/agents.js'); await lost.locator('#retry').click();
  expect(await shows(lost, 'research-1') && await lost.locator('#head h1').isVisible(), '"Try again" did not load the lesson');
  await lost.close();
  return problems;
};

// Names, two people in one browser, and a link that carries progress to another browser.
const profile = async browser => {
  const home = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 390, height: 844 } }), phone = await browser.newContext({ viewport: { width: 390, height: 844 } }), problems = [];
  const expect = (ok, text) => ok || problems.push(`profile: ${text}`);
  const tab = async context => { const page = await context.newPage(); watch(page, problems, () => 'profile'); await blockWeb(page); return page; };
  const page = await tab(home), open = opener(page);
  const greets = (p, name) => p.locator('#who b', { hasText: `Hi, ${name}` }).waitFor({ timeout: 5000 }).then(() => true, () => false);
  const ready = async p => (await p.locator('#who p').first().innerText()).match(/(\d+) of/)?.[1];
  const doneOf = p => p.evaluate(() => JSON.parse(localStorage.getItem(`aisys-done${(id => id ? '.' + id : '')(JSON.parse(localStorage.getItem('aisys-people')).now)}`)) || {});
  const say = async (p, form, name) => { const f = p.locator(`[data-name=${form}]`); if (!await f.isVisible()) await p.locator('#who summary').click(); await f.locator('input').fill(name); await f.locator('button').click(); };
  await open('home');
  await page.evaluate(() => { localStorage.setItem('aisys-done', JSON.stringify({ rag: LESSONS.find(l => l.id === 'rag').steps.map((_, i) => i), gateway: [0, 2] })); localStorage.setItem('aisys-quiz', JSON.stringify({ kept: ['rag'], answers: {} })); localStorage.setItem('aisys-exercises', JSON.stringify({ [EXERCISES[0].id]: [1] })); localStorage.setItem('aisys-last', 'gateway-3'); localStorage.setItem('aisys-break-v1', JSON.stringify({ rag: { load: 2, complete: 2 } })); });
  await open('home');
  await say(page, 'first', '  Asha <b>x</b> ');
  expect(await greets(page, 'Asha <b>x</b>') && await ready(page) === '1', 'a name should keep the progress from before, and show as plain text');
  await say(page, 'next', 'Ravi');
  expect(await greets(page, 'Ravi') && await ready(page) === '0', 'a new person should start without the progress of the first');
  await open('cache-1'); await open('home');
  expect(Object.keys(await doneOf(page)).join() === 'cache', 'the second person should have only their own steps');
  await say(page, 'change', 'ASHA <b>x</b>');
  expect((await page.locator('[data-name=change] [role=status]').innerText()).includes('already'), 'two people should not get one name');
  const old = await tab(home); await opener(old)('home'); // Still Ravi while the other tab switches.
  await page.locator('[data-person=""]').click();
  expect(await greets(page, 'Asha') && await ready(page) === '1', 'a switch should bring the first person back');
  await old.evaluate(() => { location.hash = 'queue-1'; }); await shows(old, 'queue-1');
  expect(!(await doneOf(page)).queue, 'a tab of one person wrote into the progress of another');
  await page.locator('#copylink').click(); await page.locator('#linksaid', { hasText: 'Copied' }).waitFor({ timeout: 5000 }).catch(() => problems.push('profile: the link was not copied'));
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const other = await tab(phone), visit = async (p, url) => { await p.goto('about:blank'); await p.goto(url); await p.locator('#home h1').waitFor(); };
  await visit(other, link); await other.locator('#takelink').click();
  expect(await greets(other, 'Asha <b>x</b>') && await ready(other) === '1', 'the link should bring the name and the finished lesson');
  const moved = await other.evaluate(() => ({ done: JSON.parse(localStorage.getItem('aisys-done')), ticks: JSON.parse(localStorage.getItem('aisys-exercises')), lab: JSON.parse(localStorage.getItem('aisys-break-v1')).rag.complete, last: localStorage.getItem('aisys-last'), first: EXERCISES[0].id }));
  expect(moved.done.gateway?.join() === '0,2' && moved.ticks[moved.first]?.join() === '1' && moved.lab === 2 && moved.last === 'gateway-3', 'the link lost steps, ticks, challenges or the last step');
  await other.evaluate(() => { location.hash = 'gateway-2'; }); await shows(other, 'gateway-2');
  await visit(other, link); await other.locator('#takelink').click(); await greets(other, 'Asha');
  const again = await doneOf(other);
  expect([...again.gateway].sort().join() === '0,1,2' && Object.keys(await other.evaluate(() => JSON.parse(localStorage.getItem('aisys-people')).names)).length === 1, 'an old link should add to the same person and take nothing away');
  await visit(other, link.slice(0, -12));
  expect((await other.locator('#home h1').innerText()).includes('not complete'), 'a link that was cut short should say so');
  const base = link.split('#')[0];
  await visit(other, `${base}#me=${encodeURIComponent('<img src=x onerror=alert(1)>')}&d=constructor.7-__proto__.7-nowhere.7-gateway.zzzzzz&x=toString.3&p=nope&l=gateway-99&end=1`);
  expect(await other.locator('#home img').count() === 0, 'a name in a link became part of the page');
  await other.locator('#takelink').click(); await greets(other, '<img');
  const odd = await doneOf(other), steps = await other.evaluate(() => LESSONS.find(l => l.id === 'gateway').steps.length);
  expect(Object.keys(odd).join() === 'gateway' && odd.gateway.every(i => i < steps), 'an edited link brought in lessons or steps that do not exist');
  await other.locator('#who summary').click(); await other.locator('#removeme').click();
  expect(Object.keys(await doneOf(other)).length === 1, 'one press should not remove a person');
  await other.locator('#removeme').click();
  expect(await greets(other, 'Asha') && await other.evaluate(() => Object.keys(localStorage).filter(k => k.includes('.')).length === 0), 'a removed person left something behind');
  const all = await page.evaluate(() => { const o = Object.fromEntries(LESSONS.map(l => [l.id, l.steps.map((_, i) => i)])); localStorage.setItem('aisys-done', JSON.stringify(o)); localStorage.setItem('aisys-quiz', JSON.stringify({ kept: LESSONS.map(l => l.id), answers: {} })); localStorage.setItem('aisys-exercises', JSON.stringify(Object.fromEntries(EXERCISES.map(e => [e.id, e.done.map((_, i) => i)])))); return LESSONS.length; });
  await open('home'); await page.locator('#copylink').click(); await page.locator('#linksaid', { hasText: 'Copied' }).waitFor({ timeout: 5000 }).catch(() => {});
  const full = await page.evaluate(() => navigator.clipboard.readText());
  expect(full.length < 4000, `a link with everything done has ${full.length} characters, more than some apps take`);
  await visit(other, full); await other.locator('#takelink').click(); await greets(other, 'Asha');
  expect(await ready(other) === String(all), 'a link with everything done lost lessons');
  await page.goto('about:blank'); await page.goto(PAGE_URL); await page.waitForURL(`**/${WELCOME}`);
  expect((await page.locator('#hello').innerText()).includes(`Hi, Asha <b>x</b>`) && (await page.locator('#known a').getAttribute('href')).endsWith('#gateway-3') && !await page.locator('#join').isVisible(), 'the welcome page should greet a known person and go on at the last step');
  // Reset: only this person, only after a second press, and a second tab does not bring the progress back.
  const twin = await tab(home); await opener(twin)('home'); await open('home');
  await page.locator('#who summary').click(); await page.locator('#resetme').click();
  expect(Object.keys(await doneOf(page)).length === all, 'one press should not reset the progress');
  await page.locator('#resetme').click(); await page.locator('#who p', { hasText: /^Hi.*\n?0 of/ }).waitFor({ timeout: 5000 }).catch(() => problems.push('profile: a reset should keep the name and start from 0'));
  await twin.locator('#who p', { hasText: /0 of/ }).first().waitFor({ timeout: 5000 }).catch(() => problems.push('profile: the second tab kept the old progress after a reset'));
  await twin.evaluate(() => { location.hash = 'queue-1'; }); await shows(twin, 'queue-1');
  const left = await page.evaluate(() => ({ mine: Object.keys(JSON.parse(localStorage.getItem('aisys-done')) || {}), ticks: localStorage.getItem('aisys-exercises'), lab: localStorage.getItem('aisys-break-v1'), others: Object.keys(localStorage).filter(k => k.startsWith('aisys-done.')).length }));
  expect(left.mine.join() === 'queue' && !left.ticks && !left.lab && left.others === 1, `a reset should clear all of this person and nothing of another, got ${JSON.stringify(left)}`);
  // A new reader gives the name on the welcome page, or leaves it empty.
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } }), guest = await tab(fresh), start = async name => { await guest.goto(`file://${at(WELCOME)}`); await guest.locator('#name').fill(name); await guest.locator('#join button').click(); return guest.waitForURL(/index\.html\??#request-1$/, { timeout: 5000 }).then(() => true, () => false); };
  expect(await start(' ') && await guest.evaluate(() => !localStorage.getItem('aisys-people')), 'an empty name should start the course without a profile');
  expect(await start('Mina'), 'a name on the welcome page should lead to the first lesson');
  await opener(guest)('home');
  expect(await greets(guest, 'Mina') && (await doneOf(guest)).request?.length === 1, 'the name from the welcome page should keep the steps seen before it');
  await fresh.close();
  await home.close(); await phone.close();
  return problems;
};

// The welcome page: every scene shows its text, nothing scrolls sideways, and the last ring opens a lesson.
const welcome = async (browser, [width, height], reducedMotion) => {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion }), problems = [], where = `welcome at ${width} pixels`;
  const expect = (ok, text) => ok || problems.push(`${where}: ${text}`);
  watch(page, problems, () => where);
  await blockWeb(page);
  await page.goto(PAGE_URL);
  expect(await page.waitForURL(`**/${WELCOME}`, { timeout: 5000 }).then(() => true, () => false), 'the plain address should open the welcome page');
  const go = async place => {
    await page.evaluate(p => { const f = document.querySelector('#film'), s = document.querySelector('#stage'); scrollTo(0, p / 5.25 * (f.offsetHeight - s.offsetHeight)); }, place);
    return page.waitForFunction(p => Math.abs(document.body.dataset.place - p) < .02, place, { timeout: 5000 }).then(() => true, () => false);
  };
  for (const [k, id] of (await page.locator('.scene').evaluateAll(all => all.map(s => s.id))).entries()) {
    expect(await go(k + .1), `the story did not reach scene "${id}"`);
    const seen = await page.evaluate(() => [...document.querySelectorAll('.scene')].filter(s => s.style.visibility === 'visible').map(s => { const r = s.getBoundingClientRect(); return [s.id, r.top >= 50 && r.bottom <= innerHeight]; }));
    expect(seen.length === 1 && seen[0][0] === id, `scene "${id}" should be the only text on the screen`);
    expect(seen[0]?.[1], `the text of scene "${id}" does not fit on the screen`);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
  const [lessons, listed] = await page.evaluate(() => [CATALOG.lessons.length, [...document.querySelectorAll('#index em')].reduce((n, e) => n + +e.textContent, 0)]);
  expect(lessons === listed, `the topic list counts ${listed} lessons, the course has ${lessons}`);
  if (width > 820) {
    await go(5.25);
    const dot = await page.evaluate(() => { const l = LINES[40]; return [l.xy[0], l.xy[1], l.lesson.id]; });
    await page.mouse.move(dot[0], dot[1]);
    expect(await page.locator('#tip').isVisible(), 'a dot of the ring should show the name of its lesson');
    await page.mouse.click(dot[0], dot[1]);
    expect(await page.waitForURL(/\/index\.html#\w+-1$/, { timeout: 5000 }).then(() => !page.url().includes('welcome'), () => false), 'a dot of the ring did not open a lesson');
  }
  await opener(page)('gateway-3');
  expect(await page.locator('#head h1').innerText() === 'LLM gateway', 'an address with a # should go straight to its lesson');
  await page.close();
  return problems;
};

const inBrowser = async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch { return ['Playwright is not installed, so the browser check did not run']; }
  const browser = await chromium.launch();
  try { return (await Promise.all([...WIDTHS.map(w => walk(browser, w)), ...WIDTHS.map(w => breakLab(browser, w)), progress(browser), paths(browser), practice(browser), productionAgent(browser), reading(browser), profile(browser), welcome(browser, [1280, 720]), welcome(browser, [375, 667], 'reduce')])).flat(); } finally { await browser.close(); }
};

const testRules = async () => {
  const args = ['--test', '--test-reporter=tap', at('check.test.js')];
  const r = await new Promise(done => execFile(process.execPath, args, (error, stdout, stderr) => done({ ok: !error, stdout, stderr })));
  const failed = [...r.stdout.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map(m => `check.test.js: "${m[1]}" failed. Run "node --test check.test.js"`);
  return r.ok ? [] : failed.length ? failed : [`check.test.js did not run: ${(r.stderr || r.stdout).trim().slice(0, 200)}`];
};

const run = async (name, f) => {
  const problems = await Promise.resolve().then(f).catch(e => [`stopped: ${e.message}`]);
  return { name, status: problems.length ? 'FAIL' : 'PASS', problems };
};
const report = (profile, checks) => {
  const status = checks.every(c => c.status === 'PASS') ? 'PASS' : 'FAIL', finished = new Date().toISOString();
  const lines = checks.flatMap(c => [`- ${c.status} ${c.name}`, ...c.problems.map(p => `  - ${p}`)]);
  fs.mkdirSync(at(OUT), { recursive: true });
  fs.writeFileSync(at(`${OUT}/verification_report.json`), JSON.stringify({ status, profile, finished, checks }, null, 2) + '\n');
  fs.writeFileSync(at(`${OUT}/verification_summary.md`), `# Verification: ${status}\n\nProfile: ${profile}. Finished: ${finished}\n\n${lines.join('\n')}\n`);
  return status;
};

const save = content => {
  const old = addressesOnDisk();
  Object.entries(fixedParts(content)).forEach(([id, n]) => { old[id] = Math.max(old[id] || 0, n); });
  fs.writeFileSync(at('addresses.json'), JSON.stringify(old, null, 2) + '\n');
};

const main = async () => {
  const flags = process.argv.slice(2), full = flags.includes('--browser');
  let content;
  const checks = [await run('load', () => { const files = readFiles(); content = { ...load(readPage(files)), files, catalog: readCatalog() }; return []; })];
  if (content) {
    if (flags.includes('--save')) { save(content); fs.writeFileSync(at('course/catalog.js'), catalogOf(content)); content.catalog = readCatalog(); }
    checks.push(await run('addresses file', () => { Object.assign(content, { saved: addressesOnDisk(), main: addressesOnMain() }); return []; }));
    for (const [name, rule] of Object.entries(RULES)) checks.push(await run(name, () => rule(content)));
  }
  if (full) checks.push(...await Promise.all([run('rule tests', testRules), run('browser', inBrowser)]));
  const status = report(full ? 'full' : 'fast', checks), problems = checks.flatMap(c => c.problems.map(p => `${c.name}: ${p}`));
  problems.forEach(p => console.log(p));
  console.log(`${status}: ${content ? `${content.LESSONS.length} lessons, ${content.LESSONS.reduce((a, l) => a + l.steps.length, 0)} steps, ` : ''}${content ? `${content.EXERCISES.length} exercises, ` : ''}${problems.length} problems`);
  process.exitCode = status === 'PASS' ? 0 : 1;
};

module.exports = { RULES, load, watch, readFiles, readPage, readCatalog };
if (require.main === module) main();
