#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar4-window.mjs — the cutting plan's window and the sheet of one element, on a page that is not there: the boxes stay while they are filled one after another; the button that makes the laps
 * takes the bars into the plan and says nothing that is not so; a sent list and a list with millions of bars; the bending sheet of one element names that element alone. Made-up models only.
 *   Run: node bin/test-detailcraft-bar4-window.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('bar4-window'), { ok, same, load } = K;

let active = null;
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.kids = []; this.dataset = {}; this.attrs = {}; this.on = {}; this.own = ''; this.className = ''; this.up = null; this.open = false; this.value = ''; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(k) { for (const f of [...this.on[k] || []]) f({ target: this }); }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'value' || k === 'id') this[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...c) { for (const x of c) if (x instanceof Node) { x.up = this; this.kids.push(x); } else this.own += String(x); }
  replaceChildren(...c) { for (const x of this.kids) x.up = null; this.kids = []; this.own = ''; this.append(...c); }
  remove() { if (this.up) this.up.kids = this.up.kids.filter((x) => x !== this); this.up = null; }
  get textContent() { return this.own + this.kids.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.kids = []; this.own = String(v); }
  *walk() { yield this; for (const c of this.kids) yield* c.walk(); }
  contains(x) { return [...this.walk()].includes(x); }
  querySelector(s) { return [...this.walk()].slice(1).find((n) => (s[0] === '#' ? n.id === s.slice(1) : n.tagName === s.toUpperCase())) || null; }
  querySelectorAll() { return []; }
  focus() { active = this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire('close'); }
}
globalThis.Node = Node; globalThis.document = { createElement: (t) => new Node(t), documentElement: { lang: 'en' }, get activeElement() { return active; }, getElementById: (id) => page.querySelector('#' + id) }; globalThis.requestAnimationFrame = () => 0;
const page = new Node('main'), all = (key) => [...page.walk()].filter((n) => key in n.dataset);

const Md = await load('model.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), B2 = await load('bars2.js'), Mk = await load('marks.js'), Fr = await load('foot-rec.js'), Bl = await load('bar-list-rec.js'), Bs = await load('bar-sent.js'), Cu = await load('bar-cutting-ui.js'), C = await load('bar-cutting.js');
const go = (m, fn) => m.change('x', (tx) => { fn(tx); return true; }), beam = (len, more = {}, y = 0) => ({ kind: 'beam', a: [0, y, 3000], b: [len, y, 3000], ...more });
const project = (fill, gen = 3) => { const m = new Md.Model(Md.emptyState('T')); go(m, (tx) => { if (gen) tx.setSheetSetup({ sheetGen: gen }); fill(tx); }); return m; };
/** The window over a project, as the program puts it there. */
function show(m) {
  page.replaceChildren(); active = null; const ST = { model: m, settings: { barNames: 'imperial', shapeCodes: 'dc', paper: 'A3' }, marks: {} }, files = [];
  const make = () => { ST.rcb = Rd.rcBuild(m.state); ST.marks.footingMark = Mk.markFootings(m.state.footings, {}); ST.schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings, B2.barWays(m.state)), ST.rcb); }; make(); m.on?.(make);
  const T = Cu.mountBarTables({ ST, root: page, print() {}, edit: (label, fn) => { try { return m.change(label, fn); } catch { return null; } }, download: async (name, data) => { files.push(String(data)); return true; }, safeName: () => 'T', restoreFocus() {}, toPdf: async () => ({ bytes: new Uint8Array(1), missing: 0 }) });
  T.open(); const W = { ST, files, box: (id) => page.querySelector('#dc-bc-' + id), says: () => all('barCutSay').map((n) => n.textContent), act: () => all('barCutAct')[0], at: (id, v) => { const b = W.box(id); b.focus(); b.value = v; b.fire('change'); return b; } };
  W.ready = async () => { for (let i = 0; i < 4000; i++) { if (all('barCutSay').length && !/Working out/.test(all('barCutOut')[0].textContent)) return; await new Promise((r) => setTimeout(r, 2)); } throw new Error('no plan'); };
  return W;
}
const longest = (W) => Math.max(...W.ST.schedule.rcRows.map((r) => r.length)), set = (m) => m.state.rc.settings;

{ // filled from top to bottom: what the keyboard goes to next is still there
  const m = project((tx) => tx.addRc(beam(6000))), W = show(m); await W.ready(); const seen = ['all', 'by', 'kerf', 'extra', 'keep', 'for'].map(W.box);
  W.at('all', '6000 12000'); W.at('by', '#8: 12000'); W.at('kerf', '3'); ok(['all', 'by', 'kerf', 'extra', 'keep', 'for'].every((id, i) => W.box(id) === seen[i]), 'every box is the one it was'); seen[3].focus(); seen[3].value = '25'; seen[3].fire('change');
  same([set(m).barStock, set(m).barCut], [{ '*': [6000, 12000], '#8': [12000] }, { kerf: 3, extra: 25, keep: 500 }], 'and what was typed in each is kept'); W.at('kerf', '3,5'); same([set(m).barCut.kerf, W.box('kerf').value], [3.5, '3.5'], 'written back as it was read');
  // refused: its words stay with the reason while another box changes, and go when it is right
  const k = W.at('kerf', 'saw'); W.at('extra', '10'); same([k.value, k.attrs['aria-invalid'], set(m).barCut], ['saw', 'true', { kerf: 3.5, extra: 10, keep: 500 }], 'a refused one keeps its words'); ok(/“saw” was not read/.test(page.textContent), 'and says why'); W.at('kerf', '2'); ok(!k.attrs['aria-invalid'] && !/was not read/.test(page.textContent), 'until it is right');
  W.at('by', '#8: two'); W.at('all', '6000 9000'); ok(W.box('by').attrs['aria-invalid'] && !W.box('all').attrs['aria-invalid'], 'the box that is wrong is the one marked');  W.at('by', ''); same(set(m).barStock, { '*': [6000, 9000] }, 'both of the lengths');
  // a colleague's change: not over what is being typed, but in the others
  const e = W.box('extra'); e.focus(); e.value = '7'; go(m, (tx) => tx.setRcSettings({ barCut: { kerf: 1, extra: 2 } })); same([e.value, W.box('kerf').value], ['7', '1'], 'what is being typed stays'); W.box('keep').focus(); go(m, (tx) => tx.setRcSettings({ barCut: { kerf: 4, extra: 2 } })); same(W.box('kerf').value, '4', 'the others follow');
  // a box changed and at once a file: that of what was typed
  W.at('kerf', '9'); all('barCutCsv')[0].fire('click'); for (let i = 0; i < 500 && !W.files.length; i++) await new Promise((r) => setTimeout(r, 2)); ok(/Lost at each cut: 9 mm/.test(W.files[0]), 'the file is of the plan as typed last');
}
{ // the button: what it makes fits, with what is added and with the hooks
  for (const [len, sold, extra] of [[20000, 6000, 50], [24000, 9000, 0], [24000, 9000, 40], [33000, 12000, 30], [17000, 6000, 100]]) {
    const m = project((tx) => { tx.addRc(beam(len)); tx.setRcSettings({ barStock: { '*': [sold] }, barCut: { extra } }); }), W = show(m), name = [len, sold, extra].join(' '); await W.ready(); ok(W.act(), name + ': a button'); W.act().fire('click'); await W.ready();
    ok(longest(W) + extra <= sold + 0.5, name + ': every bar fits: ' + Math.round(longest(W)) + ' at ' + set(m).stock); ok(!W.says().some((s) => /Longer than|No stock length/.test(s)) && !W.act(), name + ': and nothing is left to say'); m.undo(); ok(longest(W) + extra > sold, name + ': undone');
  }
  // the laps already made for the length sold, and a hooked piece still over it: the button is there too
  const m = project((tx) => { tx.addRc(beam(24000)); tx.setRcSettings({ stock: 9000, barStock: { '*': [9000] } }); }), W = show(m); await W.ready(); ok(W.act() && !W.says().some((s) => /No stock length/.test(s)), 'at 9000 already, still helped');
}
{ // what no lap helps is named, and only that
  const m = project((tx) => { tx.addRc(beam(20000, { name: 'V-1' })); tx.addRc({ kind: 'column', x: 0, y: 9000, z0: 0, z1: 7000, name: 'C-9', lapPlan: { mode: 'at', at: [] } }); tx.addFooting({ x: 0, y: 20000, top: 0, L: 14000, B: 1800, H: 600 }); tx.addLoose([{ bar: '#5', db: 15.875, pts: [[0, 0, 0], [8000, 0, 0]], rc: 0, mark: '' }]); tx.setRcSettings({ barStock: { '*': [6000] }, barCut: { extra: 50 } }); }), W = show(m); await W.ready();
  const other = () => W.says().find((s) => /No stock length/.test(s)) || ''; ok(/C-9/.test(other()) && /read from a file/.test(other()) && !/V-1|F1/.test(other()), 'the column and the bar from a file: ' + other()); const feet = W.says().find((s) => /In footings/.test(s)); ok(/type 5950/.test(feet), 'the footing: what to type, with what is added off'); const f = m.state.footings[0];
  W.act().fire('click'); await W.ready(); ok(/C-9/.test(other()) && !/V-1/.test(other()) && !W.act(), 'afterwards still only those'); go(m, (tx) => tx.updateFooting(f.id, { lap: { stock: 5950, len: 0 } })); await W.ready(); await new Promise((r) => setTimeout(r, 300)); ok(!W.says().some((s) => /In footings/.test(s)) && W.ST.schedule.footRows.every((r) => r.length + 50 <= 6000), 'and what was to be typed in the footing does fit');
  // laps at places of one's own: no stock length moves them
  { const c = project((tx) => { tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 7000 }); tx.setRcSettings({ barStock: { '*': [6000] } }); }), H = show(c); await H.ready(); H.act().fire('click'); await H.ready(); ok(longest(H) <= 6000 && H.ST.schedule.rows.length, 'a column is lapped too, and the text says so'); }
  const q = project((tx) => { tx.addRc(beam(20000, { lapPlan: { mode: 'at', at: [10000] } })); tx.setRcSettings({ barStock: { '*': [6000] } }); }), Q = show(q); await Q.ready(); ok(!Q.act() && Q.says().some((s) => /No stock length/.test(s)), 'said of places of its own');
  // nobody said what is sold: first that
  const n = project((tx) => { tx.addRc(beam(24000)); tx.setRcSettings({ stock: 9000 }); }), N = show(n); await N.ready(); ok(!N.act() && N.says().some((s) => /Type the lengths sold first/.test(s)), 'the lengths first'); N.at('all', '9000'); await new Promise((r) => setTimeout(r, 300)); ok(N.act(), 'then the button');
}
{ // a list that was sent, with a long bar of a footing
  const m = project((tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 14000, B: 1800, H: 600 })), rows = show(m).ST.schedule.rows; go(m, (tx) => { Bl.addBarList(tx, { at: '2026-01-02', by: '', note: '', rows: Bs.listRows(rows) }); tx.setRcSettings({ barStock: { '*': [9000] } }); });
  const W = show(m); await W.ready(); const s = W.box('for'); s.value = 'l' + m.state.barLists[0].id; s.fire('change'); await new Promise((r) => setTimeout(r, 200)); ok(W.says().some((x) => /A list that was sent stays/.test(x)) && !W.says().some((x) => /No stock length|In footings/.test(x)), 'nothing said of laps that is not so: ' + W.says()[1]);
  // ten million bars of a made-up file: refused in words, at once, and nothing is laid
  const j = JSON.parse(m.toJSON()); j.barLists[0].rows[0].n = 10000000; const big = new Md.Model(Md.readModel(JSON.stringify(j)).state), B = show(big), was = process.memoryUsage().heapUsed; const b = B.box('for'); b.value = 'l' + big.state.barLists[0].id; b.fire('change'); await new Promise((r) => setTimeout(r, 100));
  ok(B.says().some((x) => /No plan was made: there are 10[,\d]* bars/.test(x)) && process.memoryUsage().heapUsed - was < 2e8, 'too many: ' + B.says()[0]); all('barCutCsv')[0].fire('click'); await new Promise((r) => setTimeout(r, 50)); same(B.files.length, 0, 'and no file of a plan that is not there'); let said = ''; try { C.barCutting([{ mark: 'a', bar: '#4', length: 100, count: 1e7, mass: 1 }], C.cutSettings(Rd.cleanSettingsRc({}))); } catch (e) { said = e.name; } same(said, 'RangeError', 'nor by another way');
}
{ // the bending sheet of one of five beams alike: its own count beside its own name
  const Ru = await load('rc-ui.js'), m = project((tx) => { for (let i = 0; i < 5; i++) tx.addRc(beam(5000, { name: 'V-' + (i + 1) }, i * 4000)); }), W = show(m), st = W.ST;
  const ui = Ru.mountRc({ getModel: () => m, rb: () => st.rcb, schedule: () => st.schedule, marks: () => st.marks, built: () => ({ rc: st.rcb }), paper: () => 'A3', barLabel: String, shapeCode: String, scheduleDims: (s, d) => d, phase: () => 1 });
  const words = (only) => ui.sheets(only).at(-1).items.map((i) => i.s || '').join(' | '), id = m.state.rc.elements[1].id; ok(/V-2/.test(words(id)) && !/V-1|V-3|V-5/.test(words(id)), 'V-2 alone: ' + words(id).slice(0, 200)); ok(/V-1, V-2/.test(words(null)), 'and all of them on the sheet of the whole structure');
}
K.done();
