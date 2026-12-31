#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-report-tabs.mjs: the two rows of tabs of the bottom panel (report-tabs.js, ui.inc). Every tab belongs to one stage and draws a panel of its own, the words are there in three
 * languages, the page kept for a clone without PHP has the same tabs, and the rows do what they say: open, remember, count, arrows, and never [hidden].
 * Run: node bin/test-detailcraft-report-tabs.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + what + (got === '' ? '' : ': ' + got)); } };
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what, JSON.stringify(a) + ' is not ' + JSON.stringify(b));

/** The rows of a page: its stages and its tabs, with what each button says. word(text) → the words a person reads. */
function rowsOf(html, word) {
  const buttons = (cls) => [...html.matchAll(new RegExp('<button[^\\n]*?class="' + cls + '( is-off)?"([^\\n]*?)</button>', 'g'))].map((m) => {
    const at = (k) => (m[2].match(new RegExp(k + '="([^"]*)"')) || [])[1];
    return { id: at('data-tab') || at('data-tab-group'), of: at('data-of'), off: !!m[1], on: at('aria-selected') === 'true', skip: at('tabindex') === '-1', controls: at('aria-controls'), count: / data-count[ >]/.test(m[2]), word: word(m[2].slice(m[2].indexOf('>', m[2].lastIndexOf('aria-')) + 1), m[2]) };
  });
  return { groups: buttons('dc-tabgroup'), tabs: buttons('dc-tab') };
}
const key = (s, all) => (all.match(/Lang::e\('([^']+)'\)/) || [])[1];
const P = rowsOf(read('ui.inc'), key), STAGES = P.groups.map((g) => g.id);

// ---- the list in ui.inc ----
same(STAGES, ['model', 'joints', 'check', 'lists', 'make', 'site'], 'the six stages, in the order of the work');
ok(P.tabs.length === 25 && new Set(P.tabs.map((x) => x.id)).size === 25, '25 tabs, each once', P.tabs.length);
same(P.tabs.filter((x) => !STAGES.includes(x.of)).map((x) => x.id), [], 'each tab is in a stage');
same(STAGES.filter((g) => !P.tabs.some((x) => x.of === g)), [], 'no stage is empty');
same([...new Set(P.tabs.map((x) => x.of))], STAGES, 'the tabs of a stage are together, in the order of the stages');
{ const ids = P.tabs.map((x) => x.id); ok(ids.indexOf('dapped') === ids.indexOf('corbel') + 1, 'Dapped ends is beside Corbels'); }
same([P.groups.filter((x) => x.on).map((x) => x.id), P.tabs.filter((x) => x.on).map((x) => x.id)], [['check'], ['problems']], 'the page opens at the problems');
same(P.tabs.filter((x) => x.off === (x.of === 'check')).map((x) => x.id), [], 'and shows the tabs of that stage only');
same([...P.groups, ...P.tabs].filter((x) => x.skip === x.on).map((x) => x.id), [], 'one stop of the Tab key in each row');
ok(P.groups.every((x) => x.controls === 'dc-tabs') && P.tabs.every((x) => x.controls === 'dc-rep'), 'each row says what it opens');
same([...P.groups, ...P.tabs].filter((x) => x.count).map((x) => x.id), ['check', 'problems', 'clashes'], 'what says a number');

// ---- each has a panel of its own: a tab nobody draws would show the bending schedule ----
{ const drawn = [...read('report-panel-ui.js').matchAll(/ST\.reportTab === '(\w+)'/g)].map((m) => m[1]);
  same(P.tabs.map((x) => x.id).filter((k) => !drawn.includes(k)), ['bending'], 'every tab is drawn, and the last branch is the bending schedule'); }
// ---- and code opens only tabs that exist ----
{ const ids = new Set(P.tabs.map((x) => x.id)), wrong = [];
  for (const f of fs.readdirSync(APP).filter((n) => n.endsWith('.js'))) for (const m of read(f).matchAll(/reportTab = '(\w+)'|\[data-tab="(\w+)"\]/g)) if (!ids.has(m[1] || m[2])) wrong.push(f + ' ' + m[0]);
  same(wrong, [], 'the tabs that code opens are there'); }

// ---- the page does its part: the class hides a tab, the kept tab is asked for once every tab has its panel ----
ok(/\.dc-tab\.is-off \{ display: none; \}/.test(read('detailcraft.css')), 'detailcraft.css hides the tabs of the other stages');
{ const s = read('detailcraft.js'), at = s.indexOf('ST.reportTab = tabs.restore() || ST.reportTab;'); ok(at > 0, 'the page opens at the tab kept');
  same(['welds', 'refUi', 'pcUi', 'rmUi', 'bcfUi', 'framing', 'corbel', 'dapped', 'foundation', 'rcUi', 'congestion', 'autopilot', 'analysis', 'erection', 'supply', 'compareUi', 'prodUi', 'nestUi'].filter((k) => !(s.indexOf('ST.' + k + ' = mount') > 0 && s.indexOf('ST.' + k + ' = mount') < at)), [], 'after every panel is there'); }

// ---- the words ----
for (const l of ['en', 'es-MX', 'es-ES']) { const S = JSON.parse(read('lang/' + l + '.json')); same([...P.groups, ...P.tabs, { word: 'page.rep.groups' }].filter((x) => !S[x.word]).map((x) => x.word || x.id), [], 'the words in ' + l);
  ok(new Set(P.groups.map((x) => S[x.word])).size === 6, 'six different names in ' + l); }

// ---- the page kept for a clone without PHP ----
{ const f = [path.join(ROOT, 'devshell/index.html'), path.join(ROOT, '..', 'devshell/index.html')].find((x) => fs.existsSync(x));
  if (!f) console.log('skip: no devshell/index.html here');
  else { const S = JSON.parse(read('lang/en.json')), Q = rowsOf(fs.readFileSync(f, 'utf8'), (s) => s.replace(/<.*/, '').trim()), said = (R) => ({ groups: R.groups.map((x) => ({ ...x, word: S[x.word] })), tabs: R.tabs.map((x) => ({ ...x, word: S[x.word] })) });
    same(Q, said(P), 'devshell/index.html has the tabs of ui.inc'); } }

// ---- what the rows do, on a page of plain objects ----
function button(data, count) {
  const cls = new Set(), at = {}, n = { textContent: '' };
  return { dataset: data, tabIndex: 0, at, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c) }, setAttribute: (k, v) => { at[k] = v; }, querySelector: () => (count ? n : null), n,
    closest(s) { return s === '[data-tab]' ? (data.tab ? this : null) : data.tabGroup ? this : null; }, focus() { focused = this; } };
}
let focused = null;
function page(store) {
  const row = (list) => { const on = {}; return { querySelectorAll: () => list, addEventListener: (k, f) => { on[k] = f; }, fire: (k, e) => on[k](e), list }; };
  const strip = row(P.tabs.map((x) => button({ tab: x.id, of: x.of }, x.count))), groups = row(P.groups.map((x) => button({ tabGroup: x.id }, x.count)));
  const g = { open: 'problems', drawn: 0, strip, groups };
  g.T = mountReportTabs({ querySelector: (s) => (s === '.dc-tabs' ? strip : groups) }, { now: () => g.open, open(id) { g.open = id; g.drawn++; g.T.sync(); }, store });
  g.T.sync();
  g.tab = (id) => strip.list.find((b) => b.dataset.tab === id); g.group = (id) => groups.list.find((b) => b.dataset.tabGroup === id);
  g.press = (b) => (b.dataset.tab ? strip : groups).fire('click', { target: b }); g.key = (r, k) => r.fire('keydown', { key: k });
  g.shown = () => strip.list.filter((b) => !b.classList.contains('is-off')).map((b) => b.dataset.tab); g.stage = () => groups.list.filter((b) => b.at['aria-selected'] === 'true').map((b) => b.dataset.tabGroup).join();
  return g;
}
const memory = (was) => { const m = new Map(was ? [['detailcraft.reportTabs', was]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const { mountReportTabs } = await import(pathToFileURL(path.join(APP, 'report-tabs.js')).href);
const inStage = (g) => P.tabs.filter((x) => x.of === g).map((x) => x.id);
{
  const store = memory(), g = page(store); g.T.restore();
  for (const s of STAGES) { g.press(g.group(s)); ok(g.stage() === s && g.open === inStage(s)[0], s + ' opens at its first tab', g.open); same(g.shown(), inStage(s), 'and shows its tabs only'); }
  for (const x of P.tabs) { g.open = x.id; g.T.sync(); ok(g.stage() === x.of && g.shown().includes(x.id) && g.tab(x.id).at['aria-selected'] === 'true' && g.tab(x.id).tabIndex === 0, 'code that opens ' + x.id + ' brings its stage'); }
  ok([...g.strip.list, ...g.groups.list].every((b) => !('hidden' in b) && !('hidden' in b.at)), 'nothing is [hidden]: the shell would turn off Place > Concrete');
  g.press(g.tab('pnest')); g.press(g.group('check')); g.press(g.group('make')); ok(g.open === 'pnest', 'a stage opens at the tab last used in it', g.open);
  const kept = JSON.parse(store.m.get('detailcraft.reportTabs')); ok(kept.now === 'pnest' && kept.last.make === 'pnest', 'kept');
  const again = page(memory(store.m.get('detailcraft.reportTabs'))); ok(again.T.restore() === 'pnest', 'the next time it opens there'); again.press(again.group('site')); ok(again.open === kept.last.site, 'and so do the other stages', again.open);
}
{ // the page is drawn once before every tab has its panel: that must not wipe what was kept
  const was = '{"now":"bom","last":{"lists":"bom"}}', store = memory(was), g = page(store); ok(store.m.get('detailcraft.reportTabs') === was, 'nothing is kept before restore()'); ok(g.T.restore() === 'bom', 'so it is still there'); }
for (const bad of ['{', 'null', '3', '{"now":"gone","last":{"make":"bom","nothing":"x"}}', '{"last":null}']) { const g = page(memory(bad)); ok(g.T.restore() === null, 'kept words that are not ours: ' + bad); g.press(g.group('make')); ok(g.open === 'nest', 'and the stage opens at its first tab', g.open); }
{ const g = page({ getItem() { throw new Error('no storage'); }, setItem() { throw new Error('no storage'); } }); ok(g.T.restore() === null, 'a browser that keeps nothing'); g.press(g.group('lists')); ok(g.open === 'bom', 'still opens tabs'); }
{ const g = page(undefined); g.T.restore(); g.press(g.group('lists')); ok(g.open === 'bom', 'and one with no storage at all'); }
{ // a browser that blocks storage throws when it is only asked for
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  let g = null; try { g = page(undefined); } catch { /* said below */ } ok(!!g, 'storage that is blocked does not stop the page'); if (g) { g.T.restore(); g.press(g.group('lists')); ok(g.open === 'bom', 'and the tabs open'); }
  if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage; }
{ const T = mountReportTabs({}, { now: () => 'bom', open() {}, store: memory() }); T.sync(); T.count('problems', 2); ok(T.restore() === null, 'a page with no rows of tabs'); }
{ // numbers
  const g = page(memory()), said = () => [g.group('check').n.textContent, g.tab('problems').n.textContent, g.tab('clashes').n.textContent];
  g.T.count('problems', 3); same(said(), ['(3)', '(3)', ''], '3 problems'); g.T.count('clashes', 8); same(said(), ['(11)', '(3)', '(8)'], 'the stage says the sum'); g.T.count('problems', 0); same(said(), ['(8)', '', '(8)'], 'none says nothing');
  g.T.count('clashes', undefined); same(said(), ['', '', ''], 'never looked for: nothing');
}
{ // arrows
  const g = page(memory()); g.T.restore(); const l = inStage('check');
  for (let i = 1; i <= l.length; i++) { g.key(g.strip, 'ArrowRight'); ok(g.open === l[i % l.length] && focused === g.tab(g.open), 'Right goes to ' + l[i % l.length], g.open); }
  g.key(g.strip, 'ArrowLeft'); ok(g.open === l.at(-1) && g.stage() === 'check', 'Left goes round inside the stage', g.open);
  g.key(g.groups, 'ArrowRight'); ok(g.stage() === 'lists' && focused === g.group('lists'), 'in the first row they go from stage to stage'); for (let i = 0; i < 3; i++) g.key(g.groups, 'ArrowRight'); ok(g.stage() === 'model', 'and round', g.stage());
  const n = g.drawn; g.key(g.strip, 'Enter'); g.strip.fire('click', { target: { closest: () => null } }); ok(g.drawn === n, 'another key, or a press between two tabs, does nothing');
}

console.log(`report tabs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
