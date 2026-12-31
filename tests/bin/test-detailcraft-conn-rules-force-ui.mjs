#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-rules-force-ui.mjs: the forces and the rules for the connections as a person sees them: the engineer's reaction in the panel of a member, in kN and in kip (member-props-ui.js); the forces and the
 * strength check in the form of a rule, its count, the card of a node, the window before the connections go in, and what is said while the analysis is not run (conn-rules-form.js, conn-rules-views.js). A stand-in page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.checked = false; this.disabled = false; this.value = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(k, more = {}) { for (const f of this.on[k] || []) f({ type: k, target: this, preventDefault() {}, stopPropagation() {}, ...more }); }
  click() { if (!this.disabled) { this.fire('click'); this.onclick?.(); } } showModal() { this.open = true; } close() { this.open = false; this.fire('close'); } remove() { if (this.up) this.up.children = this.up.children.filter((x) => x !== this); } focus() {}
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); } removeAttribute(k) { delete this.attrs[k]; } getAttribute(k) { return this.attrs[k] ?? null; }
  append(...c) { for (const x of c.flat(9)) if (x instanceof Node) { x.up = this; this.children.push(x); } else this.children.push(Object.assign(new Node('#text'), { own: String(x), up: this })); }
  replaceChildren(...c) { this.children = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(this.tagName === '#text' ? '' : ' '); } set textContent(v) { this.children = []; this.own = String(v); }
  querySelectorAll() { return []; } querySelector() { return null; }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  getContext() { return new Proxy({}, { get: () => () => {}, set: () => true }); }
}
const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html'), activeElement: null }; globalThis.Node = Node; globalThis.HTMLElement = Node; globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: storage };

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
const VENDOR = pathToFileURL(path.join(HERE, 'public_html/assets/vendor')).href;   // 'three' as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, say = (x) => String(JSON.stringify(x)).slice(0, 600), same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + say(a) + ' is not ' + say(b)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const { Model, starterState } = await load('model.js'), P = await load('conn-rules-plan.js'), T = await load('conn-rules-tell.js'), F = await load('conn-rules-form.js'), I = await load('i18n.js'), { t } = I, { newOne } = await load('conn-kinds.js'), { build } = await load('build.js'), { mountAutopilot } = await load('autopilot-ui.js'), { mountConnNodes } = await load('conn-nodes-ui.js'), { mountConnRules } = await load('conn-rules-ui.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

const TAB = { rows: 3, boltD: 20, hole: 22 };
/** Two columns with a beam between them, another beam with a free end, and a small one that takes no tab. */
function frame() { const m = new Model(starterState('F')); let ids; m.change('m', (tx) => { ids = [...[0, 6000].map((x) => ({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 4000], rotation: 90 })), { type: 'beam', profile: 'W16x26', start: [0, 0, 3500], end: [6000, 0, 3500] }, { type: 'beam', profile: 'W6x15', start: [6000, 0, 3500], end: [8000, 0, 3500] }].map((x) => tx.addMember(x)); }); return { m, ids }; }
function ruled({ size = true } = {}) { const { m, ids } = frame(); m.change('r', (tx) => { const st = tx.addTemplate({ name: 'ST3', type: 'sheartab', params: TAB }); tx.setConnRules({ rules: [{ name: 'Tabs', on: 'column', when: { profile: 'W16*' }, put: { do: 'make', cmd: 'sheartabs', tpl: [st] } }, { name: 'Small', on: 'column', when: { depth: [100, 200] }, put: { do: 'make', cmd: 'sheartabs', tpl: [st] } }, ...(size ? [{ on: 'any', put: { do: 'size' } }] : [])] }); }); return { m, ids }; }
function page(m, more = {}) {
  const root = new Node('main'), said = [], pg = { m, root, said, sel: [], opened: [], files: [], nodes: [], drawn: 0, marks: null, joint: undefined }, all = () => [...pg.nodes.flat(9).flatMap((n) => [n, ...n.walk()]), ...root.walk()];
  const view = { nodeMarks: { show: (l) => { pg.marks = l; }, mark: (k) => { pg.key = k; }, picture: (j) => { pg.joint = j; }, under: () => 'x' }, canvas: { getBoundingClientRect: () => ({ width: 100, height: 100 }) }, toScreen: () => ({ x: 0, y: 0 }), focusPoint() {} };
  const edit = (label, fn) => { if (pg.refuse) return null; try { const r = m.change(label, fn); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } };
  const app = { getModel: () => pg.m, edit, print: (s) => said.push(s), selected: () => pg.sel, rerender: () => { pg.drawn++; pg.nodes = A.panel(); }, label: (id) => pg.m.member(id)?.name || id, setProblems() {}, root, view: () => view, setSelection: (l) => { pg.sel = l; }, renderProps() {}, openConn: (id) => pg.opened.push(id), connect: () => pg.opened.push('by hand'), download: async (n, x) => { pg.files.push([n, x]); return true; }, author: () => 'Ana', storage: () => storage, ...more }, A = mountAutopilot(app);
  const find = (k, v) => all().find((n) => k in n.dataset && (v === undefined || String(n.dataset[k]) === String(v))) || null, need = (k, v) => { const n = find(k, v); if (!n) throw new Error('nothing with ' + k + ' ' + (v ?? '')); return n; };
  Object.assign(pg, { app, A, views: A.views, all, find, need, press: (k, v) => need(k, v).click(), text: (k, v) => find(k, v)?.textContent.replace(/\s+/g, ' ').trim() ?? null, dialog: () => all().find((n) => n.tagName === 'DIALOG') ?? null, foot: async (key, vars) => { const b = all().filter((n) => n.tagName === 'BUTTON' && n.textContent.trim() === t(key, vars)).at(-1); if (!b) throw new Error('no button ' + key); b.click(); await wait(0); }, set: (k, v, ev = 'change') => { const n = need('ruleField', k); n.value = v; n.fire(ev); }, go: (v) => { pg.nodes = A.panel(); if (v) need('ruleView', v).click(); }, card: () => { const c = A.views.card(); pg.cards = c; return c.length ? c[0].textContent.replace(/\s+/g, ' ') : ''; }, act: (k) => { const b = pg.cards.flatMap((n) => [...n.walk()]).find((n) => n.dataset.nodeAct === k); if (!b) throw new Error('no ' + k + ' in the card'); b.click(); } });
  return pg;
}
const wild = (s) => /(^|[^\w@])(rules|conn|auto|app)\.[a-z][\w.-]*|\{\w+\}/.exec(s)?.[0];   // a key, or a place in a sentence that nothing filled

const { mountMemberProps } = await load('member-props-ui.js'), { markParts } = await load('marks.js'), { el } = await load('ui-util.js'), { withUnits } = await load('dim-style.js'), An = await load('analysis.js'), KIP = 4.4482216152605, near = (a, b, what) => ok(Math.abs(a - b) < 1e-4, what + ': ' + a + ' is not ' + b);

// ---- the reaction in the panel of a member ----
for (const [units, u, k, km] of [['mm', 'kN', 1, 1], ['ftin', 'kip', KIP, KIP * 0.0254]]) {
  const { m, ids } = frame(), said = [], ST = { model: m, settings: {}, inForce: { dims: { units } } }, input = (v, set, o = {}) => { const n = el('input', {}); n.id = o.id; n.value = v; n.set = set; return n; }, select = (list, v, set, o = {}) => { const n = el('select', {}); n.id = o.id; n.value = v; n.set = set; return n; };
  const known = { ST, print: (x) => said.push(x), edit: (l, f) => { try { const r = m.change(l, f); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } }, field: (x, i) => [el('span', {}, x), i], numIn: input, textIn: input, selectIn: select, phaseField: () => [], profileOptions: () => [], materialOptions: () => [], positionOptions: [], ROW_START: [], xfBlock: () => [], r1: (x) => Math.round(x * 10) / 10, kg: (x) => x.toFixed(1), mm: String, commitBoxes: () => true };
  const M = mountMemberProps(new Proxy(known, { get: (o, q) => (q in o ? o[q] : q === 'plateUi' ? new Proxy({}, { get: () => () => [] }) : () => null) })), panel = (id) => { ST.built = build(m.state); ST.marks = markParts(ST.built); return [M.memberProps(m.member(id))].flat(9).filter((n) => n instanceof Node).flatMap((n) => [n, ...n.walk()]); }, box = (id) => panel(ids[2]).find((n) => n.id === id), it = () => m.member(ids[2]).react;
  const d = () => panel(ids[2]).find((n) => 'react' in n.dataset); same(['open' in d().attrs || !!d().open, box('dc-react-startV').value, box('dc-react-kind')], [false, 0, undefined], u + ': closed while none is given'); ok(d().textContent.includes('(' + u + ')') && box('dc-react-startV').attrs['aria-label'].includes(u), 'in ' + u); const n = m.undoStack.length;
  box('dc-react-startV').set(12); near(it().start.V, 12 * k, 'kept in kN'); near(box('dc-react-startV').value, 12, 'shown as it was typed'); same([m.undoStack.length - n, 'open' in d().attrs || !!d().open, m.undoStack.at(-1).label], [1, true, t('react.undo')], 'one step, and it stays open'); box('dc-react-endM').set(-100); near(it().end.M, -100 * km, 'a moment'); near(box('dc-react-endM').value, -100, 'and back');
  box('dc-react-kind').set('asd'); same(it().asd, true, 'service loads'); box('dc-react-kind').set('lrfd'); ok(!('asd' in it()), 'or factored'); box('dc-react-startV').set(0); box('dc-react-endM').set(0); ok(!('react' in m.member(ids[2])), '0: none is given'); ok(!wild(d().textContent), 'all in words'); ok(panel(ids[0]).some((x) => x.id === 'dc-react-startN'), 'a column has them too');
}

// ---- the form ----
{
  const { m, ids } = frame(), U = { units: 'ftin' }, pg = page(m, { withUnits: (fn) => withUnits(U, fn) }); m.change('f', (tx) => tx.updateMember(ids[2], { react: { start: { V: 30 * KIP } } })); pg.go('rules'); pg.press('ruleNew'); ok(pg.find('ruleField', 'force') && !pg.find('ruleField', 'V0'), 'the forces can be asked for; from and to only then');
  pg.set('force', 'given'); ok(pg.need('ruleField', 'V0').attrs['aria-label'].includes('kip'), 'in kip'); pg.set('V0', '10'); pg.set('V1', '40'); pg.set('profile', 'W16*', 'input'); pg.set('tpl', 'new'); const s = pg.need('ruleField', 'strong'); s.checked = true; s.fire('change'); await wait(500); let l = pg.text('ruleLive'); ok(l.startsWith(t('rules.f.count', { n: 1 })) && !wild(l), 'only the end with a force: ' + l);
  await pg.foot('rules.f.save'); const r = m.state.connRules.rules[0]; near(r.when.V[0], 10 * KIP, 'kept in kN'); same([r.strong, r.when.force], [true, 'given'], 'saved'); pg.press('ruleEdit', r.id); same([pg.need('ruleField', 'V0').value, pg.need('ruleField', 'V1').value, pg.need('ruleField', 'strong').checked], ['10', '40', true], 'and open as they were typed'); pg.set('force', 'none'); ok(!pg.find('ruleField', 'V0'), 'no forces: nothing from and to'); await pg.foot('rules.f.save'); same(m.state.connRules.rules[0].when, { profile: 'W16*', force: 'none' }, 'nor kept'); m.undo(); pg.go('rules'); const txt = withUnits(U, () => pg.text('rulesTable')); ok(txt.includes('10 to 40 kip') && txt.includes(t('rules.put.strong')), 'in the list: ' + txt);
}

{   // the program's usual tab, with a small force: it passes its own check
  const { m, ids } = frame(), pg = page(m); m.change('f', (tx) => { for (const id of ids.slice(0, 3)) tx.updateMember(id, { material: 'A992' }); tx.updateMember(ids[2], { react: { start: { V: 20 }, end: { V: 20 } } }); }); pg.go('rules'); pg.press('ruleNew'); pg.set('profile', 'W16*', 'input'); pg.set('tpl', 'new'); const s = pg.need('ruleField', 'strong'); s.checked = true; s.fire('change'); await wait(500); ok(pg.text('ruleLive').includes(t('rules.f.count.strong', { n: 2, m: 0 })), 'the usual numbers pass with 20 kN: ' + pg.text('ruleLive'));
}
{   // the page itself: what gives the forces is there before the panels ask for it (else the program does not start)
  const src = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8'), made = src.search(/\b(const|let) solved\b/); ok(/\bfunction solved\(/.test(src) || (made >= 0 && made < src.indexOf('mountConnNodes({ solved')), 'solved is there when the panels are made');
}

// ---- the card and the window ----
{
  const { m, ids } = frame(), pg = page(m), A = 'end:' + ids[2] + ':start', B = 'end:' + ids[2] + ':end'; m.change('r', (tx) => { const l = [2, 4].map((rows) => tx.addTemplate({ name: 'ST' + rows, type: 'sheartab', params: { ...TAB, rows, weld: 8, tp: 10 } })); tx.setConnRules({ rules: [{ name: 'Tabs', on: 'column', when: { profile: 'W16*' }, put: { do: 'make', cmd: 'sheartabs', tpl: l }, strong: true }] }); for (const id of [0, 1, 2]) tx.updateMember(ids[id], { material: 'A992' }); tx.updateMember(ids[2], { react: { start: { V: 60 } } }); });
  const strength = async () => { pg.go(); pg.press('ruleAccept'); await wait(100); const s = pg.text('ruleStrength'); await pg.foot('app.ask.cancel'); return s; }; same(await strength(), t('rules.review.strong', { n: 1, m: 1 }), 'how many pass, and how many are not checked'); pg.go(); pg.press('nodePick', A); let c = pg.card(); ok(/Strength: it passes by AISC 360 \(LRFD\)/.test(c) && !wild(c), 'the card: ' + c); pg.press('nodePick', B); c = pg.card(); ok(c.includes(t('rules.strength.none')) && !/passes/.test(c), 'the other end: ' + c);
  m.change('f', (tx) => tx.updateMember(ids[2], { react: { start: { V: 900 } } })); pg.go(); pg.press('nodePick', A); c = pg.card(); ok(/does not pass the strength check/.test(c) && !wild(c), 'one that fails waits: ' + c); m.change('f', (tx) => tx.updateMember(ids[2], { react: null })); same(await strength(), t('rules.review.strength'), 'no forces at all: nothing was checked'); ok(!pg.find('ruleForces'), 'and there is no analysis to wait for');
}

// ---- the analysis ----
{
  const { m, ids } = frame(); let res = null; const pg = page(m, { solved: () => res }); m.change('r', (tx) => { const id = tx.addTemplate({ name: 'ST', type: 'sheartab', params: TAB }); tx.setConnRules({ rules: [{ on: 'column', when: { force: 'given' }, put: { do: 'make', cmd: 'sheartabs', tpl: [id] } }] });
    tx.s.analysis = An.cleanAnalysis({ ...An.ANALYSIS_DEFAULTS(t), beamEnds: 'pinned', cases: [{ id: 'c1', name: 'D', kind: 'dead', selfWeight: false, loads: [{ type: 'udl', member: ids[2], dir: 'Z', w: -20 }] }], combos: [{ id: 'k1', name: '1.4D', limit: 'strength', factors: [{ case: 'c1', f: 1.4 }] }] }); });
  pg.go(); const A = 'end:' + ids[2] + ':start', state = () => pg.views.plan().items.find((i) => i.key === A).state; same([pg.text('ruleForces'), state(), pg.views.forcesSeen()], [t('rules.forces.wait'), 'none', false], 'not run: it is said'); res = { ...An.analyse(m.state, m.state.analysis), version: m.version }; same([pg.views.forcesSeen(), state()], [true, 'new'], 'run: worked out again, with the model as it was'); pg.go(); ok(!pg.find('ruleForces') && !pg.views.forcesSeen(), 'and nothing to say'); res = null; same(state(), 'none', 'and again without it');
}

console.log(`detailcraft conn-rules-force-ui: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
