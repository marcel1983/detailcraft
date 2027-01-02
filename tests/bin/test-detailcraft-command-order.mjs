#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-command-order.mjs: the two orders of the commands (command-order.js, command-order-ui.js, input-detailcraft.js, workspace-detailcraft.js). Every command can be reached in both,
 * none twice in a group and none lost, and every group and tab has its words; classic has the commands of before in the groups and the order of before (the lists BEFORE below are written
 * down here, not taken from the program); who already used the program stays on classic and is asked once; a switch moves the page's own buttons and touches nothing else. No browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node, tick } from './small-page.mjs';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replaceAll('\r\n', '\n'), load = (f, q = '') => import(pathToFileURL(path.join(APP, f)).href + q);
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b));

// ---- a browser's storage, and a page that can move its elements ----
const memory = (was = {}) => { const m = new Map(Object.entries(was)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k), m }; };
let store = memory(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { if (!store) throw new Error('blocked'); return store; } });
class El extends Node {
  constructor(tag) { super(tag); this.classList = { add: (c) => this.classList.toggle(c, true), remove: (c) => this.classList.toggle(c, false), contains: (c) => this.className.split(' ').includes(c), toggle: (c, on) => { const l = this.className.split(' ').filter((x) => x && x !== c); if (on ?? l.length === this.className.split(' ').length) l.push(c); this.className = l.join(' '); } }; }
  remove() { const p = this.parentNode; if (p) p.kids = p.kids.filter((k) => k !== this); this.parentNode = null; }
  insertBefore(n, at) { n.remove(); const i = at ? this.kids.indexOf(at) : -1; if (i < 0) this.kids.push(n); else this.kids.splice(i, 0, n); n.parentNode = this; moved++; }
  append(...c) { for (const x of c.flat()) { if (x instanceof El) x.remove(); super.append(x); } }
  before(...c) { for (const x of c) this.parentNode.insertBefore(x, this); }
  get nextSibling() { const l = this.parentNode.kids; return l[l.indexOf(this) + 1] ?? null; }
  showPopover() {}
}
let moved = 0; document.createElement = (t) => new El(t); document.body = new El('body'); document.documentElement = new El('html');
document.querySelectorAll = (s) => document.body.querySelectorAll(s); document.querySelector = (s) => s.split(', ').map((q) => { const [, all, not] = /^(.*?)(?::not\((.*)\))?$/.exec(q); try { return document.body.querySelectorAll(all).find((e) => !not || !e.matches(not)); } catch { return null; } }).find(Boolean) ?? null;
const eyes = new Set(); globalThis.MutationObserver = class { constructor(f) { this.f = f; } observe() { eyes.add(this); } disconnect() { eyes.delete(this); } };   // what watches the page
const heard = {}; window.addEventListener = (k, f) => { (heard[k] ||= []).push(f); };

const { COMMANDS, STYLES, GROUPS, TAB_IDS, setOrder, STORE } = await load('input-detailcraft.js'), O = await load('command-order.js'), { connectOrder } = await load('conn-kinds.js');
const byId = new Map(COMMANDS.map((c) => [c.id, c])), ids = (it) => (typeof it === 'string' ? [it] : it.split || [it.id]), seen = (pn) => pn.items.flatMap(ids), under = (pn) => (pn.more || []).flatMap(ids);

// ---- what the program had before ----
const conn = connectOrder().map((k) => 'connect.' + k), restConn = conn.filter((k) => !['connect.endplates', 'connect.baseplate', 'connect.sheartabs'].includes(k)), W = (s) => s.trim().split(/\s+/), P = (p, s) => W(s).map((x) => p + '.' + x);
const BEFORE = {
  drafting: [
    ['home', [['draw', P('place', 'beam column brace plate shape taper bolt weld handweld footing stair concrete plant gen background refmodel cloud')],
      ['modify', ['place.select', ...P('edit', 'move copy paste duplicate trim split join holes-array delete')]],
      ['connections', [...conn, ...P('connect', 'similar ownlist ownsave ownapart')]],
      ['clipboard', P('edit', 'cut paste-in-place my-objects select-all select-similar select-material select-phase select-mark select-filter select-none lock unlock')]]],
    ['view', [['views', P('view', '3d plan elevation fit')]]],
    ['output', [['plot', P('output', 'drawings shop rc-sheets')], ['export', P('output', 'ifc ids usd nc nc-check nc-send cutdxf kiss exchange bcf')], ['reports', P('output', 'bom bending rc-mesh weldlist weldreport report xlsx')]]],
  ],
  steel: [
    ['modeling', [['select', ['place.select']], ['members', P('place', 'beam column brace plate')], ['plates', P('place', 'shape taper bolt weld handweld')], ['background', P('place', 'background refmodel cloud')], ['concrete', P('place', 'footing concrete')], ['stairs', P('place', 'stair plant gen')]]],
    ['detailing', [['connections', [...P('connect', 'endplates baseplate sheartabs'), ...restConn]], ['apply', ['connect.similar']], ['own', P('connect', 'ownlist ownsave ownapart')]]],
    ['edit', [['clipboard', P('edit', 'paste cut copy delete'), P('edit', 'paste-in-place duplicate')], ['transform', P('edit', 'move trim split join holes-array')], ['selection', P('edit', 'select-all select-similar select-material select-phase select-mark select-filter select-none my-objects lock unlock')]]],
    ['drawings', [['drawings', P('output', 'drawings shop rc-sheets')], ['reports', P('output', 'bom bending rc-mesh weldlist weldreport report xlsx')]]],
    ['fabrication', [['nc', P('output', 'nc nc-check nc-send cutdxf kiss')], ['exchange', [...P('output', 'ifc ids usd exchange bcf'), 'file.import']]]],
    ['view', [['views', P('view', '3d plan elevation')], ['navigate', ['view.fit']]]],
  ],
};
const BAR = [
  ['file', W('new open import save save-older close sample sample-tank')], ['edit', W('undo redo copy paste more')],
  ['place', W('tool:select tool:beam tool:column tool:brace tool:plate tool:footing tool:stair plant gen more'), W('tool:shape tool:taper tool:bolt tool:weld tool:handweld background cloud refmodel')],
  ['connect', W('endplates baseplate more'), W('sheartabs clipangles thruplates moments weldflanges splice mitre gusset tierod slots tiefootings purlins similar boltlengths ownlist ownsave ownapart')],
  ['output', W('ifc usd nc nc-send bom shop drawings more'), W('markrules bending rc-sheets rc-mesh weldlist weldreport report production send pnest loads xlsx ownreports sitebolts kiss exchange bcf nc-check cutdxf ids')],
];
const REPORTS = W('problems bom bending rc phases welds nest pnest clashes analysis erection autopilot congestion foundation corbel dapped framing supply backgrounds refmodels clouds topics prod compare sheets masonry');
const BOX = { file: P('file', 'new open import save'), edit: P('edit', 'undo redo move duplicate copy paste delete'), view: P('view', 'fit 3d plan elevation'), place: P('place', 'select beam column brace plate shape taper bolt weld handweld footing stair plant gen concrete'),
  connect: [...conn, ...P('connect', 'similar boltlengths ownlist ownsave ownapart')], output: P('output', 'drawings shop rc-sheets markrules bom report production send loads cutdxf') };

// ---- the ribbons in both orders ----
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(read('lang/' + l + '.json'))])), groupsOfWork = COMMANDS.map((c) => c.group), picked = {};
for (const which of ['classic', 'work']) {
  setOrder(which); picked[which] = {};
  for (const s of ['steel', 'drafting']) {
    const st = STYLES[s], tabs = st.tabs, noHome = tabs.filter((t) => !(s === 'steel' && t.label === 'input.m.home')), list = noHome.flatMap((t) => t.panels.flatMap((p) => [...seen(p), ...under(p)]));
    for (const id of list) ok(byId.has(id), `${which} ${s}: ${id} is a command`);
    same(list.filter((id, i) => list.indexOf(id) !== i), [], `${which} ${s}: no command is there twice`);
    const there = new Set([...list, ...st.menus.flatMap((m) => m.items), ...st.quick]); same(COMMANDS.filter((c) => !c.keyOnly && !there.has(c.id)).map((c) => c.id), [], `${which} ${s}: none is lost`);
    for (const t of tabs) for (const p of t.panels) { const l = [...seen(p), ...under(p)]; ok(l.length && new Set(l).size === l.length, `${which} ${s}: ${t.label} ${p.label} has each once`); }
    for (const [l, w] of Object.entries(words)) same([...tabs.flatMap((t) => [t.label, ...t.panels.map((p) => p.label)]), ...Object.values(st.labels || {}), ...COMMANDS.map((c) => 'input.grp.' + c.group)].filter((k) => !w[k]), [], `${which} ${s}: the words in ${l}`);
    const names = tabs.map((t) => TAB_IDS[s][t.label.slice(8)] ?? t.label.slice(8)); same(new Set(names).size, names.length, `${which} ${s}: no two tabs of one name`);
    picked[which][s] = { keys: st.keys, typed: st.typed, mouse: st.mouse, quick: st.quick, menus: st.menus };
    if (which === 'classic') {
      same(tabs.map((t) => t.label.slice(8)), BEFORE[s].map(([n]) => n), s + ': the tabs of before'); same(names, BEFORE[s].map((_, i) => String(i)), s + ': and what a saved layout calls them');
      BEFORE[s].forEach(([n, panels], i) => { same(tabs[i].panels.slice(0, panels.length).map((p) => p.label.slice(8)), panels.map(([x]) => x), `${s} ${n}: the groups of before, first`);
        panels.forEach(([x, items, more = []], j) => { const p = tabs[i].panels[j]; same(seen(p), items, `${s} ${n} ${x}: the commands of before, in their order`); same(under(p).slice(0, more.length), more, `${s} ${n} ${x}: and what was under its arrow`);
          const old = new Set(BEFORE[s].flatMap(([, q]) => q.flatMap(([, a, b = []]) => [...a, ...b]))); same(under(p).slice(more.length).filter((id) => old.has(id)), [], `${s} ${n} ${x}: only what came later is new under it`); }); });
    }
  }
  ok(COMMANDS.every((c) => GROUPS.includes(c.group)), which + ': every group is in Settings');
  if (which === 'classic') same(COMMANDS.filter((c) => ['assist', 'rebar'].includes(c.group)).map((c) => c.id), [], 'classic: no group that was not there');
}
same(picked.classic, picked.work, 'keys, typed words, mouse, quick buttons and the File menu are the same in both'); same(COMMANDS.map((c) => c.group), groupsOfWork, 'the groups come back');
{ const mine = { ...STYLES.steel, id: 'my-1', tabs: [{ label: 'x', panels: [] }] }, page = { drafting: { ...STYLES.drafting }, steel: { ...STYLES.steel }, 'my-1': mine }, was = JSON.stringify(mine); setOrder('classic', page, COMMANDS.map((c) => ({ ...c }))); ok(page.steel.tabs[0].label === 'input.m.modeling' && STYLES.steel.tabs[0].label === 'input.m.home', 'an order is put in the tables given'); same(JSON.stringify(mine), was, 'a ribbon of a person stays as it is'); }

{ // what a layout of a person's own calls each group: the same name for the same group in both orders, so nothing kept for one lands on another
  const { groupId } = await load('input-detailcraft.js'), of = (s) => STYLES[s].tabs.flatMap((t) => t.panels.map((p, i) => [(TAB_IDS[s][t.label.slice(8)] ?? t.label.slice(8)) + '-' + groupId(s, t, p, i), p.label.slice(8)]));
  for (const s of ['steel', 'drafting']) { setOrder('classic'); const c = of(s), was = new Map(c); same(c.map(([k]) => k), BEFORE[s].flatMap(([n], i) => STYLES[s].tabs[i].panels.map((_, j) => i + '-' + j)), s + ': the groups keep the names of before'); setOrder('work'); const w = of(s); same(new Set(w.map(([k]) => k)).size, w.length, s + ': no two groups of one name');
    same(w.filter(([k, l]) => was.has(k) && was.get(k) !== l), [], s + ': no group by workflow has the name of another one of classic'); ok(w.some(([k]) => was.has(k)), s + ': and the common ones have the same'); }
  ok(read('workspace-detailcraft.js').includes("'-' + groupId(style.id, tab, pn, pi)"), 'the layout names them so'); }

// ---- the toolbox ----
{ const src = read('workspace-detailcraft.js'), i = src.indexOf('const TOOLBOX = '), cut = (a, b) => { const from = src.indexOf(a); ok(from > 0, 'found: ' + a); return src.slice(from + a.length, src.indexOf(b, from)); };
  // the layout's own two functions, run as they are written
  let which = 'work'; const made = (await import('data:text/javascript,' + encodeURIComponent('export default (connectOrder, order, byId, I, tr, ribbonStyle, faces, prefer) => { ' + src.slice(i, src.indexOf('] };\n', i) + 4) + '; return { toolbox: ' + cut('    toolbox: ', '\n    },') + '\n}, key: ' + cut('    ribbonKey: ', ',\n') + ' }; };'))).default(connectOrder, () => which, byId, { commands: COMMANDS }, (k) => k, () => STYLES.steel, {}, () => 'both'), keys = [];
  for (which of ['classic', 'work']) { setOrder(which); const g = made.toolbox(); keys.push(made.key()); same(g.map((x) => x.id), which === 'classic' ? Object.keys(BOX) : ['file', 'edit', 'view', 'place', 'assist', 'connect', 'rebar', 'output'], which + ' toolbox: its groups, as the layout draws them'); if (which === 'classic') same(Object.fromEntries(g.map((x) => [x.id, x.tools])), BOX, 'and its commands');
    const all = g.flatMap((x) => [...x.tools, ...x.more]); same(all.filter((id, j) => all.indexOf(id) !== j), [], which + ' toolbox: nothing twice, More too'); same(COMMANDS.filter((c) => !c.keyOnly && c.group !== 'app' && !all.includes(c.id)).map((c) => c.id), [], which + ' toolbox: nothing lost'); }
  ok(keys[0] !== keys[1], 'the ribbon is drawn again when the order changes'); setOrder('work');
  const box = (await import('data:text/javascript,' + encodeURIComponent('export default (connectOrder) => { ' + src.slice(i, src.indexOf('] };\n', i) + 4) + '; return TOOLBOX; };'))).default(connectOrder);   // i18n-ignore: the table itself
  same(Object.fromEntries(box.classic), BOX, 'the toolbox of before');
  for (const which of ['classic', 'work']) { setOrder(which); const listed = box[which].flatMap(([, l]) => l), g = new Set(box[which].map(([x]) => x)); same(listed.filter((id, j) => listed.indexOf(id) !== j || !byId.has(id)), [], which + ' toolbox: each once'); same(COMMANDS.filter((c) => !c.keyOnly && c.group !== 'app' && !listed.includes(c.id) && !g.has(c.group)).map((c) => c.id), [], which + ' toolbox: the rest is under More of its group');
    for (const [l, w] of Object.entries(words)) same([...g].filter((x) => !w['page.group.' + x]), [], which + ' toolbox: the words in ' + l); }
  setOrder('work'); }

// ---- who is on which order: decided once ----
{ const D = (was) => { const m = memory(was); return [O.decide(() => m), m]; };
  let [d, m] = D({}); same(d, { order: 'work', asked: true }, 'a new person: by workflow, no question'); same(JSON.parse(m.m.get(O.KEY)), d, 'and it is kept');
  m.setItem('detailcraft.input', '{}'); m.setItem('cc-app-settings:detailcraft', '{}'); same(O.decide(() => m), { order: 'work', asked: true }, 'what the program writes later does not change it');
  for (const key of ['detailcraft.input', 'detailcraft.settings', 'detailcraft.reportsHeight', 'cc-app-settings:detailcraft', 'cadcraft.assistants.detailcraft']) { [d, m] = D({ 'cc-space': 'paper', [key]: '1' }); same(d, { order: 'classic', asked: false }, 'used before (' + key + '): classic, and the question'); same(O.decide(() => m), d, 'the next time too, until it is answered'); }
  [d] = D({ 'cc-space': 'model', 'cc-settings-global': '{}', 'cc-app-settings:cadcraft': '{}', 'cadcraft.input': '{}', 'cc-newhere': 'done' }); same(d, { order: 'work', asked: true }, 'who only used other programs of the site is new here');
  [d] = D({ [O.KEY]: '{"order":"classic","asked":true}', 'detailcraft.input': '1' }); same(d, { order: 'classic', asked: true }, 'an answer stays');
  for (const bad of ['', '{', 'null', '{"order":"other"}']) { [d] = D({ [O.KEY]: bad }); same(d.order, 'classic', 'a damaged value: ' + bad); }
  same(O.decide(() => { throw new Error('blocked'); }), { order: 'work', asked: true }, 'storage that is blocked: no question');
  { const f = memory({ 'detailcraft.input': '1' }); f.setItem = () => { throw new Error('full'); }; same(O.decide(() => f), { order: 'classic', asked: true }, 'storage that is full: classic, and no question at every visit');
    const h = memory({ [O.KEY]: '{"order":"classic","asked":false}' }); h.setItem = f.setItem; same(O.decide(() => h), { order: 'classic', asked: true }, 'full since the last visit: the same'); }
  same([O.asSaved(['a', 'b', 'c', 'd'], ['c', 'a']), O.asSaved(['a', 'b'], null), O.asSaved(['a', 'b', 'c'], ['x', 'b', 'a'])], [['c', 'b', 'a', 'd'], ['a', 'b'], ['b', 'a', 'c']], 'as a person arranged it: the arranged take each other\'s places'); same(O.arranged(['x', 'b', 'k', 'a'], ['a', 'b']), ['x', 'a', 'b', 'k'], 'what the table does not name stays after the one it follows'); }

// ---- the toolbar of the page, as ui.inc draws it ----
const src = read('ui.inc');
for (const [g, t] of Object.entries(O.TOOLBAR)) if (t) { const l = [...(t.row || []), ...(t.more || [])].filter((x) => x !== '-'); same(l.filter((x, i) => l.indexOf(x) !== i), [], g + ': the table names each command once'); }
ok(/\.dc-tools \.dc-menu-list button > i \{ display: none; \}/.test(read('detailcraft.css')), 'a button that stands in a menu has no icon, as the other items');
function toolbar() {
  const block = (from, g) => { const i = src.indexOf(`    '${g}' => [`, src.indexOf(from)); return [...src.slice(i, src.indexOf('\n    ]],', i)).matchAll(/^\s+\['([\w:-]+)',.*$/gm)].map((m) => [m[1], /Lang::t\('(gwall|mas)\.sub'\)/.test(m[0])]); };
  const make = (tag, attrs = {}, cls = '', ...kids) => { const e = new El(tag); e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; }, item = (a) => make('button', { role: 'menuitem', 'data-act': a });
  const tools = make('div', {}, 'dc-tools');
  for (const g of ['file', 'edit', 'place', 'assist', 'connect', 'rebar', 'output']) {
    const row = make('div', {}, 'dc-tool-row', ...block('$__tools = [', g).map(([a]) => make('button', { 'data-act': a }, 'dc-tool')));
    const more = g === 'edit' ? [...src.slice(src.indexOf('data-edit-menu>'), src.indexOf('</details>')).matchAll(/<hr>|data-act="([\w-]+)"/g)].map((m) => (m[1] ? item(m[1]) : make('hr'))) : ['file', 'rebar'].includes(g) ? null : block('$__groupMore = [', g).flatMap(([a, two], i, l) => (two ? [...(l[i - 1]?.[1] ? [] : [make('hr')]), item(a), make('hr')] : [item(a)]));
    if (more) row.append(make('details', { [`data-${g}-menu`]: '' }, 'dc-menu', make('summary'), make('div', {}, 'dc-menu-list', ...more)));
    tools.append(make('div', { role: 'group', 'aria-label': g.toUpperCase(), 'data-tool-group': g }, 'dc-tool-group', make('span', {}, 'dc-tool-label'), row));
  }
  tools.append(make('input', { 'data-file': '' }));
  const root = make('main', {}, 'dc', tools); document.body.append(root); return { root, tools };
}
const kid = (c) => c.dataset.act || (c.tagName === 'DETAILS' ? 'more' : c.tagName === 'HR' ? '-' : c.tagName);
const shape = (tools) => tools.children.map((g) => (g.dataset.toolGroup ? [g.dataset.toolGroup, g.querySelector('.dc-tool-row').children.map(kid), g.querySelector('.dc-menu-list')?.children.map(kid)] : g.tagName));
/** The page as another visit finds it: a fresh module that decides again, over the same storage. */
let visit = 0;
async function open(was) {
  if (was) store = memory(was); document.body.kids = []; eyes.clear(); for (const k of Object.keys(heard)) delete heard[k]; document.on = {}; const timers = [], real = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; };
  const q = '?visit=' + ++visit, fix = (s) => s.replace(/from '\.\/(command-order|input-detailcraft)\.js'/g, `from './$1.js${q}'`).replace(/from '\.\/([\w-]+\.js)'/g, (_, f) => `from '${pathToFileURL(path.join(APP, f)).href}'`).replace(/import '\.\/([\w-]+\.js)'/g, (_, f) => `import '${pathToFileURL(path.join(APP, f)).href}'`);
  const url = (code) => 'data:text/javascript;base64,' + Buffer.from(code + '\n//' + visit).toString('base64'), order = url(read('command-order.js')), at = (s) => s.replaceAll(`'./command-order.js${q}'`, `'${order}'`);
  const input = url(at(fix(read('input-detailcraft.js')))), uiAt = url(at(fix(read('command-order-ui.js'))).replaceAll(`'./input-detailcraft.js${q}'`, `'${input}'`)), ui = await import(uiAt);
  const page = toolbar(), said = [], g = { ...page, said, changed: 0, ui: uiAt, timers, O: await import(order), I: await import(input) }; g.first = shape(g.tools);
  g.order = ui.mountCommandOrder({ ...page, print: (s) => said.push(s), changed() { g.changed++; } }); globalThis.setTimeout = real;
  g.run = (ms) => { for (const [f, t] of timers.splice(0)) if (t === ms) f(); else timers.push([f, t]); };
  g.card = () => document.body.querySelector('[data-order-offer]'); g.offer = () => { const s = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => timers.push([f, ms]); g.run(5000); g.run(60); globalThis.setTimeout = s; };
  g.answer = (k) => g.card().querySelectorAll('[data-k]').find((b) => b.dataset.k === k).click(); g.kept = () => JSON.parse(store.getItem('detailcraft.order')); return g;
}
const every = (tools) => tools.querySelectorAll('[data-act]').map((b) => b.dataset.act).sort();
{
  const g = await open({}), work = shape(g.tools), all = every(g.tools), buttons = g.tools.querySelectorAll('[data-act]'); same(work, g.first, 'by workflow is the page itself'); ok(moved === 0 && g.root.dataset.order === 'work', 'nothing is moved for it'); g.offer(); ok(!g.card(), 'and a new person is asked nothing');
  // a kind of connection puts its item in the menu later (detailcraft.js)
  const extra = new El('button'); extra.setAttribute('data-act', 'conn:tee'); g.tools.querySelectorAll('[data-act]').find((b) => b.dataset.act === 'similar').before(extra); const held = g.tools.querySelectorAll('[data-act]').find((b) => b.dataset.act === 'tool:stair'); held.focus();
  g.order.set('classic'); const now = shape(g.tools);
  same(now.filter(Array.isArray).map(([n]) => n), BAR.map(([n]) => n), 'classic: the groups of before'); same(now.at(-1), 'INPUT', 'and the rest of the toolbar where it was');
  for (const [n, row, more] of BAR) { const q = now.find((x) => x[0] === n); same(q[1], row, n + ': the buttons of before, in their order'); if (more) same(q[2].filter((x) => x !== 'conn:tee' && x !== '-').slice(0, more.length), more, n + ': its menu of before, first'); }
  same(every(g.tools), [...all, 'conn:tee'].sort(), 'classic: every command, once'); ok(buttons.every((b) => g.tools.contains(b)), 'the same buttons, not new ones'); { const l = now.find((x) => x[0] === 'connect')[2]; same(l[l.indexOf('conn:tee') + 1], 'similar', 'an item put in later stays where it was put'); }
  { const l = now.find((x) => x[0] === 'place')[2], i = l.indexOf('tool:gwall'); same([l[i - 1], l[i + 1], l.filter((x) => x === '-').length], ['-', '-', 3], 'the lines stand round the generic wall'); same(l.slice(-3), ['-', 'tool:mwall', 'tool:mtie'], 'the wall of block or brick and its castillos are the last, after a line of their own'); }
  const at = (a) => g.tools.querySelectorAll('[data-act]').find((b) => b.dataset.act === a), look = (a) => [at(a).classList.contains('dc-tool'), at(a).getAttribute('role')]; same([look('tool:bolt'), look('tool:stair')], [[false, 'menuitem'], [true, null]], 'a button in a menu is an item of it');
  ok(document.activeElement === held, 'the focus stays'); ok(g.changed === 1 && g.said.length === 1 && g.root.dataset.order === 'classic', 'the page is told, once'); same(g.kept(), { order: 'classic', asked: true }, 'and it is kept');
  // each command of the registry finds its one button, in both orders
  const finds = () => { const bad = []; for (const c of COMMANDS) { let m = /^\.dc-tool-row > \[data-act="([^"]+)"\]$/.exec(c.sel), l = null; if (m) l = g.tools.querySelectorAll('.dc-tool-row').flatMap((r) => r.children).filter((b) => b.dataset.act === m[1]); else if ((m = /^\.dc-tools \[data-act="([^"]+)"\]$/.exec(c.sel))) l = g.tools.querySelectorAll('[data-act]').filter((b) => b.dataset.act === m[1]);
    else if ((m = /^\[(data-\w+-menu)\] \[data-act="([^"]+)"\]$/.exec(c.sel)) && !m[2].startsWith('conn:')) l = g.tools.querySelectorAll(`[${m[1]}]`).flatMap((d) => d.querySelectorAll('[data-act]')).filter((b) => b.dataset.act === m[2]); if (l && l.length !== 1) bad.push(c.id + ' ' + l.length); } return bad; };
  same(finds(), [], 'classic: every command has its one button');
  const n = moved; g.order.again(); ok(moved === n, 'an order that is already there moves nothing');
  g.order.set('work'); extra.remove(); same(shape(g.tools), work, 'and back: as at the start'); same([look('tool:bolt'), look('tool:stair')], [[true, null], [true, null]], 'buttons again'); same(finds(), [], 'by workflow: every command has its one button'); g.order.set('work'); ok(g.changed === 2, 'the same choice again does nothing');
}
{ // a person's own arrangement (app-settings.js): kept, and shown in the other order as far as it says something there
  const mine = JSON.stringify({ order: { groups: ['g:FILE', 'g:OUTPUT', 'g:EDIT', 'g:PLACE', 'g:CONNECT'], rows: { 'g:PLACE': ['data-act=tool:beam', 'data-act=tool:select', 'data-place-menu='] } } }), g = await open({ 'cc-app-settings:detailcraft': mine });
  same(g.O.order(), 'classic', 'used before'); same(shape(g.tools).map((x) => x[0]).slice(0, 5), BAR.map(([n]) => n), 'at the start the shell arranges it, over the order of before');
  g.order.again(); same(shape(g.tools).filter(Array.isArray).map(([n]) => n), ['file', 'output', 'edit', 'place', 'connect'], 'its groups'); same(shape(g.tools)[3][1].slice(0, 2), ['tool:beam', 'tool:select'], 'its buttons');
  g.order.set('work'); same(shape(g.tools).filter(Array.isArray).map(([n]) => n), ['file', 'output', 'edit', 'assist', 'place', 'rebar', 'connect'], 'by workflow: those it had arranged, in its order, and the new ones in their places'); same(store.getItem('cc-app-settings:detailcraft'), mine, 'nothing of it is written');
  store.setItem('cc-app-settings:detailcraft', '{"order":null}'); for (const f of document.on.click) f({ target: { closest: (s) => s.includes('[data-tb-order-reset]') } }); same(shape(g.tools), g.first, '"Original order" of the shell gives the order in force'); }
{ // the notice
  let g = await open({ 'detailcraft.input': '{}' }); same(g.O.order(), 'classic', 'who used the program stays on classic'); same(shape(g.tools)[2][1], BAR[2][1], 'at once'); ok(!g.card(), 'the page settles first'); g.offer(); ok(g.card(), 'then the notice'); same(g.card().querySelectorAll('button').map((b) => b.dataset.k), ['stay', 'try'], 'a button to stay and one to try');
  g.answer('try'); ok(!g.card() && g.O.order() === 'work' && g.said.length === 1, 'Try: the new order, at once'); same(g.kept(), { order: 'work', asked: true }, 'answered'); g = await open(); g.offer(); ok(!g.card() && g.O.order() === 'work', 'and never again');
  g = await open({ 'detailcraft.input': '{}' }); g.offer(); g.answer('stay'); ok(!g.card() && g.O.order() === 'classic' && !g.changed, 'Stay: nothing moves'); g = await open(); g.offer(); ok(!g.card() && g.O.order() === 'classic', 'and never again');
  g = await open({ 'detailcraft.input': '{}' }); g.offer(); g.card().dispatchEvent({ type: 'keydown', key: 'Escape', stopPropagation() {} }); ok(!g.card() && g.kept().asked, 'Esc closes it for good');
  g = await open({ 'detailcraft.input': '{}' }); g.offer(); store.setItem('detailcraft.order', '{"order":"classic","asked":true}'); for (const f of heard.storage) f({ key: 'detailcraft.order' }); ok(!g.card() && !g.changed, 'answered in another tab: gone here'); store.setItem('detailcraft.order', '{"order":"work","asked":true}'); for (const f of heard.storage) f({ key: 'detailcraft.order' }); same(shape(g.tools), g.first, 'and an order chosen there is followed'); ok(g.changed === 1 && !g.said.length, 'without a word');
  g = await open({ 'detailcraft.input': '{}' }); { const d = new El('div'); d.className = 'nh-offer'; document.body.append(d); g.offer(); ok(g.card() === null, 'one question at a time'); ok(g.timers.some(([, ms]) => ms === 4000), 'it comes later'); }
  { // the shell's offer of the tour: it comes first; and when it comes later all the same, this one makes room
    const shell = [path.join(HERE, 'public_html/assets/js/app-newhere.js'), path.join(HERE, '..', 'devshell/site/assets/js/app-newhere.js')].find((f) => fs.existsSync(f)); ok(shell, 'the shell is there'); if (shell) ok(+/setTimeout\(maybeOffer, (\d+)\);\s*\n\s*\n?\s*window/.exec(fs.readFileSync(shell, 'utf8').replaceAll('\r\n', '\n'))?.[1] < 5000, 'the offer of the tour comes before the notice');
    g = await open({ 'detailcraft.input': '{}' }); g.offer(); const card = g.card(); ok(card.textContent.includes(words.en['order.offer.title']) || card.textContent.includes('order.offer.title'), 'the notice has its words'); same(card.querySelector('p').getAttribute('role'), 'status', 'and a screen reader says them'); const d = new El('div'); d.className = 'nh-offer'; document.body.append(d); const s = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => g.timers.push([f, ms]); for (const e of [...eyes]) e.f();
    ok(!g.card() && !g.kept().asked && !eyes.size, 'the tour came later: the notice leaves, not answered'); g.run(4000); ok(!g.card(), 'and waits'); d.remove(); g.run(4000); ok(g.card(), 'then it is back'); globalThis.setTimeout = s; g.answer('stay'); ok(!eyes.size, 'nothing watches the page after the answer'); }
  { // shown long enough: it stays on the page, and the next visit has none. In a window behind others the time does not count
    const s = globalThis.setTimeout; g = await open({ 'detailcraft.input': '{}' }); g.offer(); globalThis.setTimeout = (f, ms) => g.timers.push([f, ms]); document.hidden = true; g.run(10000); ok(!g.kept().asked, 'a window nobody sees: not shown yet'); document.hidden = false; g.run(10000); globalThis.setTimeout = s;
    ok(g.card() && g.kept().asked && g.kept().order === 'classic' && !g.changed, 'shown: it stays there to be answered'); g.answer('try'); same(g.kept(), { order: 'work', asked: true }, 'and the answer still counts');
    g = await open({ 'detailcraft.input': '{}' }); g.offer(); g.run(10000); g = await open(); g.offer(); ok(!g.card() && g.O.order() === 'classic', 'never a second time, answered or not'); }
  g = await open({ 'detailcraft.input': '{}' }); document.documentElement.setAttribute('data-cc-class', ''); g.offer(); ok(!g.card() && !g.kept().asked, 'a class window asks nothing'); document.documentElement.removeAttribute('data-cc-class');
  g = await open({ 'detailcraft.input': '{}' }); { const from = new El('button'); document.body.append(from); g.offer(); const b = g.card().querySelectorAll('button')[0]; g.card().dispatchEvent({ type: 'focusin', target: b, relatedTarget: from }); b.focus(); b.click(); ok(document.activeElement === from, 'the focus goes back to where it was'); }
  g = await open({ 'detailcraft.input': '{}' }); document.body.className = 'app-embedded'; g.offer(); ok(!g.card() && !g.kept().asked, 'inside another page nobody is asked'); document.body.className = '';
  g = await open({ 'detailcraft.input': '{}' }); g.order.set('classic'); g.offer(); ok(!g.card(), 'chosen in Settings before it came: no notice');
  store = null; g = await open(); same(g.O.order(), 'work', 'a private window: by workflow'); g.offer(); ok(!g.card(), 'no notice'); g.order.set('classic'); ok(g.O.order() === 'classic' && shape(g.tools)[2][1][1] === 'tool:beam', 'and the setting works for the visit'); store = memory();
}
{ // the ribbon a person has open: the same tab, or its twin
  const g = await open({ 'detailcraft.input': '{"style":"steel","tab":2}' }), I = window.ccInput = { styles: g.I.STYLES, commands: g.I.COMMANDS, state: { tab: 2, style: 'steel' }, current: () => ({ ...cur }) }; let cur = { ...g.I.STYLES.steel };
  g.order.set('work'); same([I.styles.steel.tabs[I.state.tab].label, JSON.parse(store.getItem(STORE)).tab, JSON.parse(store.getItem(STORE)).style], ['input.m.modify', I.state.tab, 'steel'], 'Edit of classic is Modify'); cur = { ...g.I.STYLES.steel }; I.state.tab = 0; g.order.set('classic'); same(I.styles.steel.tabs[I.state.tab].label, 'input.m.modeling', 'Home is not in classic: Modeling');
  cur = { id: 'my-1', base: 'steel', tabs: [{ label: 'x', panels: [] }] }; I.state.tab = 5; g.order.set('work'); same(I.state.tab, 5, 'a ribbon of a person keeps its tab'); delete window.ccInput; }
{ // the tables of the page are other objects than this module's: they are set too
  const g = await open({}), copy = { drafting: { ...g.I.STYLES.drafting }, steel: { ...g.I.STYLES.steel } }, list = g.I.COMMANDS.map((c) => ({ ...c })); window.ccInput = { styles: copy, commands: list, state: { tab: 0 }, current: () => copy.steel }; g.order.set('classic'); same([copy.steel.tabs[0].label, copy.drafting.tabs.length, list.find((c) => c.id === 'place.stair').group], ['input.m.modeling', 3, 'place'], 'the ribbons on the page are in the order chosen'); delete window.ccInput; }
{ // the page's own answer to a switch (detailcraft.js), run as it is written, with a real model on the page: nothing of it changes
  const main = read('detailcraft.js'), part = (a, b) => { const i = main.indexOf(a); ok(i > 0, 'found: ' + a); return main.slice(i, main.indexOf(b, i) + b.length); }, { Model } = await load('model.js'), { mountReportTabs } = await load('report-tabs.js');
  const start = part("  if (order() === 'classic') reportOrder();", '\n'), wire = part('  const reportOrder = ', '\n  } });\n'), show = part(`settingsDlg.querySelectorAll('input[name="dcOrder"]')`, '\n'); ok(main.indexOf(start) > main.indexOf('tabs.restore()'), 'the report tabs are put in order at the start');
  const page = (await import('data:text/javascript,' + encodeURIComponent('export default ({ order, REPORTS, tabs, mountCommandOrder, root, ui, print, ST, settingsDlg, setTimeout }) => { function syncSettingsForm() { ST.workspace?.refresh?.(); ' + show + ' }\n' + wire + start + ' return cmdOrder; };'))).default;
  ok(/function syncSettingsForm\(\) \{[\s\S]*?ST\.workspace\?\.refresh\?\.\(\);[\s\S]*?\n  \}/.test(main), 'the form of Settings draws the layout again');
  for (const first of ['classic', 'work']) {
    const g = await open({ 'detailcraft.order': JSON.stringify({ order: first, asked: true }) }), ui = await import(g.ui), model = new Model(); model.change('one', (tx) => tx.addMember({ profile: 'W12x50', material: 'A992', role: 'beam', start: [0, 0, 3000], end: [6000, 0, 3000] })); model.change('two', (tx) => tx.addMember({ profile: 'W12x50', material: 'A992', role: 'beam', start: [0, 3000, 3000], end: [6000, 3000, 3000] })); model.undo();
    const box = new El('main'), row = new El('div'), strip = new El('div'); row.className = 'dc-tabgroups'; strip.className = 'dc-tabs'; box.append(row, strip); for (const [, a, of] of src.matchAll(/class="dc-tab(?: is-off)?"[^\n]*?data-tab="(\w+)"[^\n]*?data-of="(\w+)"/g)) { const b = new El('button'); b.dataset.tab = a; b.dataset.of = of; strip.append(b); if (!row.children.some((x) => x.dataset.tabGroup === of)) { const r = new El('button'); r.dataset.tabGroup = of; row.append(r); } }
    const form = new El('dialog'); for (const v of O.ORDERS) { const r = new El('input'); r.setAttribute('name', 'dcOrder'); r.value = v; form.append(r); } form.querySelectorAll = (s) => (s === 'input[name="dcOrder"]' ? form.children : []);
    const ST = { model, tool: 'beam', selected: [{ kind: 'member', id: model.state.members[0].id }], reportTab: 'nest', settings: {}, drawn: 0, workspace: { refresh() { ST.drawn++; } } }, tabs = mountReportTabs(box, { now: () => ST.reportTab, open(id) { ST.reportTab = id; }, store: memory() }), later = [], pageOrder = strip.children.map((b) => b.dataset.tab);
    window.detailcraft = ST; const all = () => JSON.stringify([model.state, model.version, model.dirty, model.undoStack, model.redoStack, ST.tool, ST.selected, ST.reportTab, document.title]), was = all(); ok(model.undoStack.length === 1 && model.redoStack.length === 1, 'a model with a step to undo and one to redo');
    const cmd = page({ order: g.O.order, REPORTS: g.O.REPORTS, tabs, mountCommandOrder: ui.mountCommandOrder, root: g.root, ui: { tools: g.tools }, print() {}, ST, settingsDlg: form, setTimeout: (f, ms) => later.push([f, ms]) }), tabsNow = () => strip.children.map((b) => b.dataset.tab);
    same(tabsNow(), first === 'classic' ? REPORTS : pageOrder, first + ' at the start: its report tabs');
    for (const to of first === 'classic' ? ['work', 'classic', 'work'] : ['classic', 'work', 'classic']) { const n = ST.drawn; cmd.set(to); same(tabsNow(), to === 'classic' ? REPORTS : pageOrder, 'to ' + to + ': its report tabs'); ok(ST.drawn > n, 'the layout is drawn again'); same(form.children.filter((r) => r.checked).map((r) => r.value), [to], 'Settings shows it'); ok(all() === was, 'to ' + to + ': the model, undo, unsaved mark, tool, selection and tab are the same to the letter'); }
    for (const [f] of later) f(); ok(all() === was, 'nor later'); delete window.detailcraft; } }
{ // it cannot reach the model: no undo step, no unsaved mark
  const text = read('command-order.js') + read('command-order-ui.js'); same([...text.matchAll(/\b(model|edit|tx|setTool|setSelection|dirty)\s*(\.\w|\()/g)].map((m) => m[0]), [], 'the switch knows nothing of the model, the tool or the selection'); const main = read('detailcraft.js'); ok(/import \{ order, REPORTS \} from '\.\/command-order\.js';/.test(main.slice(0, main.indexOf("import { byName }"))) && !/^import /m.test(main.slice(0, main.indexOf('import { order, REPORTS }'))), 'the decision is the first thing the page does'); ok(main.indexOf('mountCommandOrder({') < main.indexOf('await import('), 'and the order is there before the shell reads the toolbar'); }

// ---- the report tabs ----
{ same(O.REPORTS, REPORTS, 'the report tabs of before, in their order'); const inPage = [...src.matchAll(/class="dc-tab(?: is-off)?"[^\n]*?data-tab="(\w+)"[^\n]*?data-of="(\w+)"/g)].map((m) => [m[1], m[2]]); same([...inPage.map(([a]) => a)].sort(), [...REPORTS].sort(), 'the same tabs in both');
  const { mountReportTabs } = await load('report-tabs.js'), root = new El('main'), row = new El('div'), strip = new El('div'); row.className = 'dc-tabgroups'; strip.className = 'dc-tabs'; root.append(row, strip); for (const g of new Set(inPage.map(([, g]) => g))) { const b = new El('button'); b.dataset.tabGroup = g; row.append(b); } for (const [a, g] of inPage) { const b = new El('button'); b.dataset.tab = a; b.dataset.of = g; strip.append(b); }
  let now = 'nest'; const T = mountReportTabs(root, { now: () => now, open(id) { now = id; T.sync(); }, store: memory() }), list = () => strip.children.map((b) => b.dataset.tab), off = () => strip.children.filter((b) => b.classList.contains('is-off')).length, key = (el, k) => el.dispatchEvent({ type: 'keydown', key: k }); T.sync(); const work = list(); ok(off() > 0, 'two rows: one stage at a time');
  T.arrange(O.REPORTS); same(list(), REPORTS, 'classic: one row'); same([off(), now], [0, 'nest'], 'every tab is seen, and the one that was open stays open'); now = 'masonry'; T.sync(); key(strip, 'ArrowRight'); same(now, 'problems', 'the arrows go over all of them'); key(strip, 'ArrowLeft'); same(now, 'masonry', 'both ways'); ok(strip.children.every((b) => !b.hasAttribute('hidden')), 'none is [hidden]');
  T.arrange(null); same(list(), work, 'and back'); ok(off() > 0 && now === 'masonry', 'at the same tab'); ok(/\.dc\[data-order="classic"\] \.dc-tabgroups \{ display: none; \}/.test(read('detailcraft.css')), 'classic has no row of stages'); }

// ---- the setting ----
{ const set = read('settings.inc'), main = read('detailcraft.js'); same([...set.matchAll(/name="dcOrder" value="(\w+)"/g)].map((m) => m[1]), O.ORDERS, 'Settings has the two orders'); ok(main.includes("t.name === 'dcOrder') cmdOrder.set(t.value)") && main.includes(`input[name="dcOrder"]`), 'and the page reads and shows it');
  for (const [l, w] of Object.entries(words)) same(W('set.order.legend set.order.classic set.order.work set.order.hint order.now.classic order.now.work order.offer.title order.offer.text order.offer.stay order.offer.try').filter((k) => !w[k]), [], 'the words in ' + l);
  const dev = [path.join(HERE, 'devshell/index.html'), path.join(HERE, '..', 'devshell/index.html')].find((f) => fs.existsSync(f)); if (dev) { const html = fs.readFileSync(dev, 'utf8'); same([...html.matchAll(/name="dcOrder" value="(\w+)"/g)].map((m) => m[1]), O.ORDERS, 'devshell/index.html: the setting'); same([...html.matchAll(/data-tool-group="(\w+)"/g)].map((m) => m[1]), ['file', 'edit', 'place', 'assist', 'connect', 'rebar', 'output'], 'devshell/index.html: the names of the groups'); ok(html.includes(words.en['set.order.hint']), 'devshell/index.html: the line that explains it'); } }

await tick();
console.log(`command order: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
