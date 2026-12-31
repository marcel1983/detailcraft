#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-rules-ui.mjs: the "Connect all" tab with rules of the project: its three views (conn-rules-views.js), the form of a rule (conn-rules-form.js), the marks in the model (view3d-nodes.js) and what is
 * said of each node (conn-rules-tell.js), the window before the connections go in, one undo step for all of it, a rule made from a connection, and the tab of a project without rules, as it was. A stand-in page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.checked = false; this.disabled = false; this.value = ''; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(k, more = {}) { for (const f of this.on[k] || []) f({ type: k, target: this, preventDefault() {}, stopPropagation() {}, ...more }); }
  click() { if (!this.disabled) { this.fire('click'); this.onclick?.(); } } showModal() { this.open = true; } close() { this.open = false; this.fire('close'); } remove() { if (this.up) this.up.children = this.up.children.filter((x) => x !== this); } focus() {}
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); } removeAttribute(k) { delete this.attrs[k]; } getAttribute(k) { return this.attrs[k] ?? null; }
  append(...c) { for (const x of c.flat(9)) if (x instanceof Node) { x.up = this; this.children.push(x); } else this.children.push(Object.assign(new Node('#text'), { own: String(x), up: this })); }
  replaceChildren(...c) { this.children = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(this.tagName === '#text' ? '' : ' '); } set textContent(v) { this.children = []; this.own = String(v); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  getContext() { return new Proxy({}, { get: () => () => {}, set: () => true }); }
}
const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, body: new Node('body'), documentElement: new Node('html'), activeElement: null }; globalThis.Node = Node; globalThis.HTMLElement = Node; globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: storage };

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

// ---- a project without rules: the tab it had, and one press ----
{
  const { m } = frame(), before = m.toJSON(), pg = page(m); pg.go(); ok(pg.find('autoTable') && pg.find('autoApply') && !pg.find('ruleTable'), 'the table and the button of always');
  same([pg.marks.map((x) => x.sign).sort().join(''), m.toJSON() === before], ['++++\u00d7\u2013', true], 'with a mark for each: ready, one that cannot be, and a free end; nothing is written by looking');
  pg.press('autoApply'); same([m.state.connections.length, m.undoStack.length, 'connRules' in m.state, m.state.connections.some((c) => c.by)], [4, 2, false, false], 'one press, one step, and no rule and no memory in the file'); m.undo();
  pg.go('rules'); ok(pg.text('rulesTable').includes(t('rules.put.size')) && pg.all().filter((n) => 'ruleRow' in n.dataset).length === 1, 'the rules: the starting values alone'); same(m.toJSON(), before, 'and none is written');
  pg.go('left'); const l = pg.text('ruleTable'); ok(/W6x15/.test(l) && l.includes(t('auto.free.end')) && !wild(l), 'the two that stay without one, and why: ' + l); ok(pg.text('ruleView', 'left').includes('(2)'), 'counted on the tab');
  const c = pg.need('ruleView', 'nodes').up; c.fire('keydown', { key: 'ArrowRight' }); ok(pg.need('ruleView', 'left').attrs['aria-selected'] === 'false', 'the arrows go from one view to the next');
  pg.go('rules'); const on = pg.need('ruleOn', 0); on.checked = false; on.fire('change'); same(m.state.connRules.rules.map((r) => [r.on, r.put.do, !!r.off]), [['any', 'size', true]], 'turned off: now it is written'); m.undo(); ok(!('connRules' in m.state), 'one step back');
}

// ---- with rules: the nodes, the marks, the card ----
{
  const { m, ids } = ruled(), pg = page(m); pg.go(); same(pg.text('ruleCount'), t('rules.count', { n: 6, ready: 4, ok: 0, hand: 0, left: 2 }), 'the count'); ok(!pg.find('autoApply'), 'the press of before is not there: the rules decide');
  const by = Object.fromEntries(pg.marks.map((x) => [x.key, x])), beam = by['end:' + ids[2] + ':start'], small = by['end:' + ids[3] + ':start']; same([beam.sign, beam.shape, small.sign, small.shape], ['1', 'round', '\u00d7', 'square'], 'the number of its rule; a square one waits'); ok(beam.at[0] > 100 && beam.at[2] === 3500 && by['foot:' + ids[0]].at.join() === '0,0,0', 'a little way along the beam, and at the foot: ' + beam.at);
  const rows = pg.all().filter((n) => 'ruleNode' in n.dataset); ok(rows[0].textContent.includes(t('rules.state.wait')) && rows.length === 6 && !rows.some((r) => wild(r.textContent)), 'the ones that wait first: ' + rows[0].textContent);
  pg.press('nodePick', 'end:' + ids[2] + ':start'); same([pg.sel, pg.key, pg.joint.parts.length > 0, pg.joint.bolts.length], [[{ kind: 'member', id: ids[2] }], 'end:' + ids[2] + ':start', true, 3], 'chosen: its beam, its mark, and the connection as it would be'); let c = pg.card(); ok(c.includes('Tabs') && c.includes('\u2713') && c.includes('ST3') && !wild(c), 'its card: ' + c);
  pg.press('nodePick', 'end:' + ids[3] + ':start'); c = pg.card(); ok(c.includes('Small') && c.includes('\u2715') && c.includes(t('rules.told.asks', { n: 1, name: 'Tabs', what: 'W16*' })) && !wild(c), 'one that waits says what each rule said: ' + c); pg.act('do.connect'); same(pg.opened, ['by hand'], 'and can be connected by hand'); same(pg.joint, null, 'there is nothing to show of it');
  pg.sel = [{ kind: 'member', id: ids[0] }]; same(pg.card(), '', 'another piece selected: no card'); pg.sel = [{ kind: 'member', id: ids[2] }]; pg.press('nodePick', 'end:' + ids[2] + ':start'); pg.card(); const n = m.undoStack.length; pg.act('do.accept'); same([m.state.connections.length, m.state.connections[0].by.r, m.undoStack.length - n], [1, m.state.connRules.rules[0].id, 1], 'only this one'); m.undo(); pg.go();
  pg.press('nodePick', 'end:' + ids[2] + ':start'); pg.card(); pg.act('do.here'); same(pg.opened.at(-1), m.state.connections[0].id, 'to change it only here: it is put and opened'); m.undo();
  // only what is selected
  pg.sel = []; pg.go(); pg.press('ruleOnly'); same([pg.said.at(-1), pg.all().filter((x) => 'ruleNode' in x.dataset).length], [t('rules.only.none'), 6], 'nothing selected: said'); pg.sel = [{ kind: 'member', id: ids[3] }]; pg.press('ruleOnly'); same(pg.all().filter((x) => 'ruleNode' in x.dataset).map((x) => x.dataset.ruleNode), ['end:' + ids[3] + ':start', 'bare:' + ids[3] + ':end'], 'only the nodes of the piece'); ok(pg.need('ruleAccept').disabled, 'and none of them to put'); pg.press('ruleOnly');
  pg.press('ruleMarks'); same(pg.marks, null, 'the marks can be put out'); pg.press('ruleMarks'); ok(pg.marks.length === 6, 'and back'); pg.views.away(); same(pg.marks, null, 'another tab: none');
}

// ---- before they go in, and in one step ----
{
  const { m, ids } = ruled(), pg = page(m); pg.go(); let n = m.undoStack.length; pg.press('ruleAccept'); ok(pg.dialog()?.open && pg.text('ruleReview').includes(t('rules.review.new')), 'it is shown before'); await pg.foot('rules.accept', { n: 4 }); same(m.undoStack.length, n, 'not before the model was tried whole'); await wait(120); ok(pg.text('ruleTrial').includes(t('rules.trial.fine')), pg.text('ruleTrial'));
  await pg.foot('app.ask.cancel'); same([m.undoStack.length, pg.dialog()], [n, null], 'cancelled: nothing'); pg.press('ruleAccept'); await wait(120); await pg.foot('rules.accept', { n: 4 }); same([m.state.connections.length, m.undoStack.length - n, pg.dialog(), pg.said.at(-1)], [4, 1, null, t('rules.accept.done', { n: 4 })], 'accepted, in one step'); same(pg.text('ruleCount'), t('rules.count', { n: 6, ready: 0, ok: 4, hand: 0, left: 2 }), 'and as the rules ask');
  same(pg.marks.filter((x) => x.shape === 'ring').length, 4, 'their marks are hollow now'); m.undo(); same(m.state.connections.length, 0, 'one undo for all'); m.redo();
  // the model changed under the window
  const tab = () => m.state.connections.find((c) => c.beam === ids[2] && c.end === 'start'); m.change('t', (tx) => tx.addTemplate({ name: 'ST3', type: 'sheartab', params: { ...TAB, tp: 14 } })); pg.go(); ok(pg.text('ruleAccept').includes('2'), 'two are out of date: ' + pg.text('ruleAccept')); pg.press('ruleAccept'); await wait(120); m.change('x', (tx) => tx.updateMember(ids[3], { name: 'S' })); n = m.undoStack.length; await pg.foot('rules.accept', { n: 2 }); same([m.undoStack.length, pg.said.at(-1)], [n, t('rules.review.changed')], 'the model changed in the meantime: again');
  // the card of one out of date, and keeping it
  pg.go(); pg.press('nodePick', 'end:' + ids[2] + ':start'); let c = pg.card(); ok(c.includes('\u2192 14') && c.includes(t('rules.state.stale')), 'what would change: ' + c); pg.act('do.keep'); same(['by' in tab(), P.planRules(m.state).items.find((i) => i.conn === tab().id).state], [false, 'hand'], 'kept as it is: by hand'); ok(tab().params.tp !== 14, 'and not touched'); c = pg.card(); ok(c.includes(t('rules.told.hand')), c);
  // a new warning
  const W = ruled(), pw = page(W.m); W.m.change('x', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3500], end: [0, 5000, 3500] })); pw.go(); pw.press('ruleAccept'); await wait(150); ok(!wild(pw.text('ruleTrial')), 'the trial in words: ' + pw.text('ruleTrial'));
}
// a trial that finds something: the place is named, and can be left out
{
  const { m, ids } = ruled(), pg = page(m), real = m.state; pg.go(); const plan = pg.views.plan(), k = 'foot:' + ids[0]; const i = plan.items.find((x) => x.key === k); i.row = { ...i.row, params: { ...i.row.params, length: 60, width: 60, sx: 200, sy: 200 } }; pg.press('ruleAccept'); await wait(150); const skip = pg.find('ruleSkip'); ok(skip && pg.find('ruleSee', k) && real === m.state, 'what is wrong with it is told, with its place: ' + pg.text('ruleTrial')); skip.checked = true; skip.fire('change'); await pg.foot('rules.accept', { n: 3 }); same([m.state.connections.length, m.state.connections.some((c) => c.type === 'baseplate' && c.column === ids[0])], [3, false], 'left out: the others go in');
}

// ---- the rules: order, on and off, what is done after another profile ----
{
  const { m } = ruled(), pg = page(m), names = () => m.state.connRules.rules.map((r) => r.name || r.on), n = m.undoStack.length; pg.go('rules'); const txt = pg.text('rulesTable'); ok(txt.includes('Beam to column, W16*') && txt.includes(t('rules.ask.depth', { span: '100 to 200 mm' })) && txt.includes('Shear tabs: ST3') && !wild(txt), 'each in words: ' + txt);
  ok(pg.need('ruleUp', 0).disabled && pg.need('ruleDown', 2).disabled, 'the first cannot go up nor the last down'); pg.press('ruleDown', 0); same(names(), ['Small', 'Tabs', 'any'], 'one down'); pg.press('ruleUp', 2); same([names(), m.undoStack.length - n], [['Small', 'any', 'Tabs'], 2], 'one up, a step each'); ok(pg.find('ruleWarn', 'covered'), 'a rule that the others leave nothing is told'); m.undo(); m.undo(); same(names(), ['Tabs', 'Small', 'any'], 'and back');
  pg.go(); const on = pg.need('ruleOn', 0); on.checked = false; on.fire('change'); same(m.state.connRules.rules.map((r) => !!r.off), [true, false, false], 'one off'); ok(pg.marks.find((x) => x.key.startsWith('end:') && x.sign === '3'), 'its nodes go to the next at once'); pg.refuse = true; const o2 = pg.need('ruleOn', 0); o2.checked = true; o2.fire('change'); ok(o2.checked === false, 'refused: the tick goes back'); pg.refuse = false;
  const a = pg.need('ruleAfter'); a.value = 'always'; a.fire('change'); same(m.state.connRules.after, 'always', 'after another profile: always'); const b = pg.need('ruleAfter'); b.value = 'ask'; b.fire('change'); ok(!('after' in m.state.connRules), 'or it is asked');
}

// ---- the form ----
{
  const { m } = frame(), pg = page(m); pg.go('rules'); pg.press('ruleNew'); ok(pg.dialog()?.open, 'the window'); await pg.foot('rules.f.save'); ok(pg.dialog() && !m.state.connRules, 'without a template it is not saved: ' + pg.dialog().textContent.includes(t('rules.f.tpl.need')));
  pg.set('profile', 'W16*', 'input'); pg.set('tpl', 'new'); await wait(400); ok(pg.text('ruleLive').startsWith(t('rules.f.count', { n: 2 }) + ' ' + t('rules.f.count.can', { n: 2 })), 'counted while it is written: ' + pg.text('ruleLive'));
  pg.set('depth0', '200'); pg.set('depth1', '300'); await wait(400); same(pg.text('ruleLive'), t('rules.f.count.none'), 'none of that depth'); same(pg.text('ruleProfiles'), t('rules.f.depth.none'), 'and it is said'); pg.set('depth1', '470'); await wait(400); ok(pg.text('ruleProfiles').includes('W16x26'), 'the profiles that have it: ' + pg.text('ruleProfiles')); same(m.state.connTemplates, undefined, 'nothing of it is in the project yet');
  await pg.foot('rules.f.save'); const R = m.state.connRules.rules; same([R.length, R[0].when, R[0].put.tpl, m.state.connTemplates.length, R[1].put.do, m.undoStack.length], [2, { profile: 'W16*', depth: [200, 470] }, [m.state.connTemplates[0].id], 1, 'size', 2], 'saved with its template, before the starting values, in one step'); ok(!pg.dialog(), 'and closed'); same(m.state.connections.length, 0, 'no connection of the model was touched');
  // opened again: what it says stays, also what the form has no box for
  m.change('w', (tx) => { const r = structuredClone(tx.s.connRules); r.rules[0].when = { ...r.rules[0].when, fam: ['I'], at: ['web', 'skew'], V: [10, null] }; tx.setConnRules(r); }); pg.go('rules'); const was = JSON.stringify(m.state.connRules); pg.press('ruleEdit', R[0].id); await wait(5); ok(pg.find('ruleField', 'V0') && pg.find('ruleField', 'fam'), 'forces and sections that it asks for are shown'); await pg.foot('rules.f.save'); same(JSON.stringify(m.state.connRules), was, 'opened and saved: the same');
  // another type of node, a note, away with it
  pg.press('ruleEdit', R[0].id); pg.set('on', 'foot'); ok(!pg.find('ruleField', 'at') && !pg.find('ruleField', 'support') && pg.need('ruleField', 'put').value === 'make:baseplate', 'a foot has other questions'); pg.set('put', 'leave'); pg.set('note', 'by others', 'input'); await pg.foot('rules.f.save'); same(m.state.connRules.rules[0].put, { do: 'leave', note: 'by others' }, 'left without one, with a note'); pg.press('ruleEdit', R[0].id); await pg.foot('rules.f.remove'); same(m.state.connRules.rules.map((r) => r.put.do), ['size'], 'deleted'); pg.press('ruleEdit', m.state.connRules.rules[0].id); await pg.foot('rules.f.remove'); ok(!('connRules' in m.state), 'the last one: the project is as before it had any');
  // shown in the model, and back
  pg.press('ruleNew'); pg.set('profile', 'W16*', 'input'); pg.set('tpl', 'new'); await wait(400); await pg.foot('rules.f.see'); ok(pg.find('ruleDraft') && !pg.dialog() && !m.state.connRules, 'the model shows a rule that is not saved'); same(pg.marks.map((x) => x.sign), ['1', '1'], 'only its nodes'); pg.press('draftBack'); same([pg.need('ruleField', 'profile').value, pg.all().filter((n) => 'ruleTpl' in n.dataset).length], ['W16*', 1], 'and back to it as it was'); await pg.foot('app.ask.cancel'); ok(!m.state.connRules && !pg.dialog(), 'cancelled: nothing');
  // a template of this computer
  store.set('detailcraft.connection-templates', JSON.stringify({ format: 'detailcraft-connection-templates', version: 1, templates: [{ name: 'Mine', type: 'sheartab', params: { ...TAB, rows: 4 } }, { name: 'Bad', type: 'nothing', params: {} }] })); pg.go('rules'); pg.press('ruleNew'); ok(pg.need('ruleField', 'tpl').textContent.includes('Mine') && !pg.need('ruleField', 'tpl').textContent.includes('Bad'), 'those of this computer are offered'); pg.set('tpl', 'c0'); await pg.foot('rules.f.save'); same(m.state.connTemplates.slice(-1).map((x) => [x.name, x.params.rows]), [['Mine', 4]], 'and come into the project with the rule'); store.clear();
}

// ---- a rule from a connection, and from a node ----
{
  const { m, ids } = frame(), pg = page(m); let id, other; m.change('c', (tx) => { id = tx.addConnection(newOne(tx.s, { type: 'sheartab', beam: ids[2], end: 'start', column: ids[0], params: { rows: 3, tp: 12 } })); other = tx.addConnection(newOne(tx.s, { type: 'sheartab', beam: ids[2], end: 'end', column: ids[1], params: { rows: 2 } })); });
  const made = [], ui = mountConnRules({ ST: { model: m }, print() {}, edit: pg.app.edit, root: pg.root, renderProps() {}, setSelection() {}, makeRule: (x) => made.push(x), editRule: (x) => made.push(x) }), press = (c, k) => ui.block(m.connection(c)).flatMap((b) => [...b.walk()]).find((n) => k in n.dataset).click(); press(id, 'rulesMake'); same(made, [id], 'its panel offers it, also in a project without rules');
  pg.views.fromConn(id); await wait(400); same([pg.need('ruleField', 'on').value, pg.need('ruleField', 'profile').value, pg.need('ruleField', 'support').value, pg.need('ruleField', 'angle').value], ['column', 'W16x26', 'W12x50', 'square'], 'filled in from its node'); ok(pg.text('ruleLive').includes(t('rules.f.count.hand', { n: 2 })), 'two are by hand there: ' + pg.text('ruleLive')); const n = m.undoStack.length; await pg.foot('rules.f.save');
  const r = m.state.connRules.rules[0]; same([m.undoStack.length - n, m.state.connTemplates[0].params.tp, r.put.tpl, m.connection(id).by?.r, 'by' in m.connection(other)], [1, 12, [m.state.connTemplates[0].id], r.id, false], 'rule and template in one step; the one it came from is its rule\'s now, the other stays by hand'); press(id, 'rulesOpen'); same(made.at(-1), r.id, 'and its panel opens the rule');
  pg.views.fromConn(other); await wait(5); await pg.foot('rules.f.save'); same(m.state.connRules.rules.map((q) => q.put.do), ['make', 'make', 'size'], 'another'); ok(m.state.connRules.rules[0].id !== r.id && m.state.connTemplates.length === 2, 'goes before the one that takes that node now'); same(new Set(m.state.connTemplates.map((x) => x.name)).size, 2, 'and its template has a name of its own: ' + m.state.connTemplates.map((x) => x.name));
  pg.views.fromConn(id); await wait(5); await pg.foot('rules.f.save'); same(m.state.connTemplates.length, 2, 'the same numbers: no other template');
  pg.go(); pg.press('nodePick', 'end:' + ids[3] + ':start'); pg.card(); pg.act('do.make'); same([pg.need('ruleField', 'profile').value, pg.all().filter((x) => 'ruleTpl' in x.dataset).length], ['W6x15', 0], 'from a node that waits');
  same([P.planRules(m.state).items.find((i) => i.conn === id).state, m.undoStack.length > 0], ['ok', true], 'the first is as its rules ask');
}

// ---- nodes without a connection ----
{
  const { m, ids } = ruled(), pg = page(m); pg.go('left'); same(pg.text('ruleLeft'), t('rules.left.count', { n: 2 }), 'counted'); pg.press('ruleCsv'); await wait(0); const [name, csv] = pg.files[0]; ok(/\.csv$/.test(name) && csv.charCodeAt(0) === 0xfeff && csv.split('\r\n').length === 4 && csv.includes('W6x15') && !wild(csv), 'the list: ' + csv);
  pg.press('ruleMark'); pg.need('ruleNote').value = ' balcony '; await pg.foot('rules.review.mark'); const acc = m.state.problems.accepted; ok(acc.some((a) => a.id === 'rules:free:bare:' + ids[3] + ':end' && a.reason === 'balcony' && a.by === 'Ana' && a.date), 'kept with who, when and why: ' + say(acc)); same([pg.text('ruleLeft'), pg.text('ruleView', 'left').includes('(0)')], [t('rules.left.count', { n: 0 }), true], 'they leave the count'); ok(pg.text('ruleTable').includes('balcony'), 'and stay in the list with the note'); const back = new Model(); back.load(m.toJSON()); same(back.state.problems.accepted, acc, 'also in the file');
  pg.press('ruleUnmark', 'bare:' + ids[3] + ':end'); same(pg.text('ruleLeft'), t('rules.left.count', { n: 1 }), 'taken away again'); m.change('d', (tx) => tx.removeMembers?.([ids[3]]) ?? tx.remove?.([ids[3]]));
}

// ---- "Connections at each node": the one of the rule first ----
{
  const { m, ids } = ruled(), said = [], sel = [{ kind: 'member', id: ids[2] }], ui = mountConnNodes({ ST: { model: m }, print: (s) => said.push(s), edit: (l, f) => m.change(l, f), selected: () => sel, typeName: (k) => k, finish: (r) => r, openConn() {}, panel: () => new Node('div'), openMitre() {} }), list = () => ui.block([ids[2]]).flatMap((n) => [...n.walk()]), first = () => list().find((n) => n.tagName === 'SELECT').children[0];
  same([first().value ?? first().attrs.value, first().textContent], ['rule', t('conn.nodes.rule', { n: 1, name: 'Shear tabs: ST3' })], 'the first choice'); const s = list().find((n) => n.tagName === 'SELECT'); s.value = 'rule'; const go = s.up.children.find((n) => 'nodeGo' in n.dataset); go.click(); same([m.state.connections.length, m.state.connections[0].by.r], [1, m.state.connRules.rules[0].id], 'put as the rule says, and it is the rule\'s'); ok(!list().filter((n) => n.tagName === 'OPTION' && /Rule 1/.test(n.textContent)).some((o) => o.up === list().find((n) => n.tagName === 'SELECT')), 'where it is as asked there is no such choice');
}

// ---- signs that need no color ----
{
  const rec = { rules: [{ id: 'l1' }, { id: 'l2' }] }, seen = new Map(); for (const s of [...P.STATES, 'add', 'check']) { const q = T.signOf(rec, { state: s, rule: s === 'new' || s === 'ok' ? 'l2' : null }), k = q.sign + '|' + q.shape; ok(!wild(q.sign) && q.sign.length <= 2, s + ' has a sign: ' + q.sign); /* no-kind waits as wait does; check is of a project without rules, stale of one with */ if (s !== 'no-kind' && s !== 'check') { ok(!seen.has(k), s + ' and ' + seen.get(k) + ' look the same without color'); seen.set(k, s); } }
  {
    const N = await load('view3d-nodes.js'), { m, ids } = frame(), THREE = await import('three'), colors = { brace: '#17703a', bolt: '#8a6200', pick: '#1e48c8', bar: '#b3122e', ink2: '#34404e', sheet2: '#ffffff' }, v = { state: m.state, hiddenPhases: new Set(), off: null, colors, clipPlanes: [], scene: { add() {} }, render() { v.n++; }, n: 0, screenFn: () => (p) => ({ x: p[0] / 10, y: p[2] / 10, behind: false }) }, M = new N.NodeMarks(v, 0.001), at = (k, id, p, more = {}) => ({ key: k, member: id, at: p, sign: '1', tone: 'green', shape: 'round', ...more });
    M.show([at('a', ids[2], [500, 0, 3500]), at('b', ids[3], [6500, 0, 3500], { sign: '?' })]); same([M.group.children.length, M.under({ x: 52, y: 351 })], [2, null], 'nobody listens: no mark is under the pointer'); M.onPick = () => {}; same([M.under({ x: 52, y: 351 }), M.under({ x: 200, y: 351 }), M.under({ x: 648, y: 350 })], ['a', null, 'b'], 'the mark under the pointer'); v.off = (k) => k === 'member:' + ids[2]; M.sync(); same([M.group.children.length, M.under({ x: 50, y: 350 })], [1, null], 'none on a piece that is hidden'); v.off = null; M.mark('a'); M.show(null); same([M.group.children.length, M.key], [0, null], 'gone'); v.clipPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 1)]; M.show([at('a', ids[2], [500, 0, 3500])]); same(M.under({ x: 50, y: 350 }), null, 'nor one that the plan cuts away');
  }
}
// ---- what a rule from a file may say ----
{
  const st = ruled().m.state, r = { id: 'l9', on: 'column', when: { depth: [null, 300], at: ['flange', 'web'], plan: [0, 15], material: 'A992' }, put: { do: 'own', own: 'd7' } }, x = T.forText(r) + ' ' + T.putText(st, r); ok(!wild(x) && x.includes(t('rules.put.gone')), 'all of it in words: ' + x); same(F.draftState(st, { rule: r, at: 1 }).connRules.rules.map((q) => q.id === 'l9'), [false, true, false, false], 'a draft has its place'); same(st.connRules.rules.length, 3, 'and is not in the project');
}
// ---- a large model is not worked out at once ----
{
  const { m } = ruled(); m.change('n', (tx) => { for (let i = 0; i < 320; i++) tx.addMember({ type: 'column', profile: 'W12x50', start: [i * 3000, 9000, 0], end: [i * 3000, 9000, 3000] }); }); const pg = page(m); pg.go(); ok(pg.find('ruleWait') && !pg.find('ruleTable'), 'it says that it is at it'); for (let i = 0; i < 200 && !pg.find('ruleTable'); i++) await wait(50); ok(pg.find('ruleTable') && pg.all().filter((n) => 'ruleNode' in n.dataset).length === 100 && pg.find('listMore'), 'and then shows them, a page at a time'); ok(!build(m.state).problems.some((p) => p.hard), 'with nothing changed');
}
console.log('detailcraft conn-rules-ui: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
