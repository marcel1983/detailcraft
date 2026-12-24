#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-own-reports-edit.mjs — own report formats as a person uses them: the editor (orep-edit-ui.js) on a stand-in page, with what is typed in its boxes; filters as the list shows its
 * numbers, in another language and in other units; groups that differ in capitals only; a format or a model spoiled from outside; a list with no end of pages. Made-up models only.
 *   node bin/test-detailcraft-own-reports-edit.mjs [edit|list|outside]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.OREP_APP || path.join(fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..'), 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0; const shape = (v) => JSON.stringify(v) ?? 'undefined', ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + shape(extra).slice(0, 400) : '')); } }, eq = (a, b, m) => ok(shape(a) === shape(b), m + ': ' + shape(a).slice(0, 300) + ' vs ' + shape(b).slice(0, 300));
const part = (name, fn) => { if (process.argv[2] && process.argv[2] !== name.split(',')[0]) return; try { return fn(); } catch (e) { ok(false, name + ' stopped: ' + e.stack.slice(0, 400)); } };

// ---- a page small enough for the editor ----
let active = null;
class Node {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attrs = {}; this.on = {}; this.own = ''; this.className = ''; this.value = ''; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  toggleAttribute(k, on) { if (on) this.attrs[k] = ''; else delete this.attrs[k]; }
  append(...c) { for (const x of c) if (x instanceof Node) this.children.push(x); else this.own += String(x); }
  replaceChildren(...c) { this.children = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.children = []; this.own = String(v); }
  get childElementCount() { return this.children.length; }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  contains(n) { return n === this || [...this.walk()].includes(n); }
  querySelector(s) { const k = /data-k="([^"]+)"/.exec(s)?.[1], cls = /^\.([\w-]+)$/.exec(s)?.[1]; return [...this.walk()].find((n) => (k ? n.dataset.k === k : cls && n.className.split(' ').includes(cls))) || null; }
  focus() { active = this; }
}
for (const k of ['disabled', 'checked', 'open', 'maxLength', 'rows', 'id', 'type']) Object.defineProperty(Node.prototype, k, { get() { return this['_' + k] ?? (k === 'id' || k === 'type' ? '' : false); }, set(v) { this['_' + k] = v; } });
globalThis.document = { createElement: (t) => new Node(t), get activeElement() { return active; } }; globalThis.CSS = { escape: (s) => s };

const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), { sampleModel } = await load('sample.js'), Ne = await load('nest.js'), Ds = await load('dim-style.js');
const Rc = await load('orep-rec.js'), Tb = await load('orep-table.js'), Pg = await load('orep-pages.js'), St = await load('orep-start.js'), Fi = await load('orep-fields.js'), Ed = await load('orep-edit-ui.js');
const look = (state, units = 'mm') => { const built = build(state), marks = Mk.markParts(built, R.markOpts(state)); return { state, built, marks, schedule: { rows: [], byFooting: new Map() }, nest: Ne.nestBars(Ne.piecesFromMarks(marks, built)), cmp: null, dims: { ...Ds.DIM_DEFAULTS, units }, codes: 'dc', naming: 'imperial' }; };
const fmt = (over = {}) => ({ id: 'rf-5000', name: 'Mine', list: 'parts', cols: Rc.colsOf(['mark', 'profile', 'length', 'count', 'weight']), ...over }), lines = (T) => T.items.filter((x) => x.k === 'row').map((x) => x.cells);
const go = (m, fn) => m.change('x', (tx) => { fn(tx); return true; });
const beams = (list) => { const m = new Md.Model(Md.starterState('Beams')); go(m, (tx) => list.forEach((b, i) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, i * 1500, 3000], end: [b.L || 4000 + i * 250, i * 1500, 3000], ...b.more }))); return m; };

/** The editor with a format in it, and hands to use it. */
function desk(m, format, units = 'mm') {
  const c = look(m.state, units), box = new Node('div'), got = { said: '', kept: null }, ST = { model: m, inForce: { dims: c.dims } };
  const ed = Ed.mountReportEditor({ ST, ask: async () => 'yes', tell: (s) => { got.said = s; }, soon() {}, box: () => box, rows: (f) => Tb.gather(f, c), titles() {}, save: (src, d) => { const q = Rc.cleanFormat(d); if (!q || q.left) { got.said = 'BAD'; return false; } got.kept = q.fmt; return true; }, done() {} });
  ed.open('mine', format);
  const at = (k) => { const n = box.querySelector(`[data-k="${k}"]`); if (!n) throw new Error('no ' + k); return n; }, fire = (n, k) => { for (const f of n.on[k] || []) f({ target: n, preventDefault() {} }); };
  const h = { got, ed, has: (k) => !!box.querySelector(`[data-k="${k}"]`), value: (k) => at(k).value, bad: (k) => at(k).attrs['aria-invalid'] === 'true', type: (k, v) => { at(k).focus(); at(k).value = v; fire(at(k), 'input'); }, pick: (k, v) => { at(k).focus(); at(k).value = v; fire(at(k), 'change'); }, press: (k) => { at(k).focus(); fire(at(k), 'click'); }, tick: (k, on) => { at(k).checked = on; fire(at(k), 'change'); }, part: (k) => h.press('part-' + k), table: () => Tb.makeTable(ed.draft(), c), n: () => h.table().count, focus: () => active?.dataset.k };
  return h;
}

part('edit, filters one beside the other', () => {
  const h = desk(sampleModel(), fmt()), all = h.n(); h.part('where'); h.press('where-add'); eq([h.value('wf-0'), h.value('wo-0'), h.n()], ['profile', 'has', all], 'a new filter counts for nothing until it says something');
  h.pick('wf-0', 'length'); h.pick('wo-0', 'gt'); h.type('wv-0', '6000'); const one = h.n(); ok(one > 0 && one < all, 'a length'); h.press('where-add'); eq([h.value('wv-0'), h.n()], ['6000', one], 'another filter is added and the first stays as typed');
  h.pick('wf-1', 'weight'); h.pick('wo-1', 'gt'); h.type('wv-0', '5000'); h.type('wv-1', '100'); eq(h.ed.draft().where, [{ f: 'length', op: 'gt', v: 5000 }, { f: 'weight', op: 'gt', v: 100 }], 'typed one after the other: both hold'); h.type('wv-0', '6000'); h.pick('wo-1', 'ge'); eq(h.ed.draft().where.map((w) => w.v), [6000, 100], 'and the comparison changed after that');
  h.press('where-add'); h.pick('wf-2', 'type'); h.pick('wv-2', 'column'); h.type('wv-1', '50'); h.press('wx-0'); eq(h.ed.draft().where, [{ f: 'weight', op: 'ge', v: 50 }, { f: 'type', op: 'is', v: 'column' }], 'a code chosen, a number typed, a filter taken out');
  h.part('where'); h.part('where'); eq([h.value('wv-0'), h.value('wv-1')], ['50', 'column'], 'closed and opened: as they were'); h.press('save'); eq(h.got.kept.where, [{ f: 'weight', op: 'ge', v: 50 }, { f: 'type', op: 'is', v: 'column' }], 'and so they are kept');
});
part('edit, a first filter in every list', () => {
  const m = sampleModel(); for (const list of Fi.LISTS) { const h = desk(m, Rc.newFormat(list, 'L', 'rf-5001')); h.part('where'); h.press('where-add'); const w = h.ed.draft().where?.[0]; ok(!w || Rc.cleanWhere(list, w), list + ': the filter first offered can be kept', w); h.press('save'); ok(h.got.kept, list + ': and saved', h.got.said); }
  const h = desk(m, Rc.newFormat('bolts', 'L', 'rf-5001')); h.part('where'); h.press('where-add'); eq([h.value('wf-0'), h.value('wo-0'), h.value('wv-0')], ['item', 'is', 'bolt'], 'bolts: a comparison and a value to begin with'); h.pick('wv-0', 'nut'); ok(h.n() > 0 && lines(h.table()).every((r) => r[0] === 'Nut'), 'nuts', lines(h.table()));
  h.pick('wv-0-1', 'washer'); eq(h.ed.draft().where[0].v, 'nut;washer', 'nuts or washers'); eq([...new Set(lines(h.table()).map((r) => r[0]))].sort(), ['Nut', 'Washer'], 'both are listed'); h.pick('wv-0-1', ''); h.press('save'); eq(h.got.kept.where, [{ f: 'item', op: 'is', v: 'nut' }], 'and back to one');
  const g = desk(m, fmt()); g.part('where'); g.press('where-add'); g.type('wv-0', '   '); g.press('save'); ok(g.got.kept && !g.got.kept.where, 'only spaces: no filter, and no trouble', g.got.said);
});
part('edit, numbers', () => {
  const h = desk(sampleModel(), fmt()), all = h.n(); h.part('where'); h.press('where-add'); h.pick('wf-0', 'length'); h.pick('wo-0', 'gt'); h.type('wv-0', '6000'); const one = h.n();
  for (const s of ['6,000', '5,5', 'abc', '0x10', '1e3', '6 000']) { h.type('wv-0', s); ok(h.bad('wv-0') && /Length/.test(h.got.said) && h.n() === all, s + ' is no number: marked, told, and no filter', [h.got.said, h.n()]); }
  h.press('save'); ok(!h.got.kept && /Length/.test(h.got.said) && h.focus() === 'wv-0' && h.value('wv-0') === '6 000' && h.bad('wv-0'), 'it is not saved, and the filter is named', [h.got.said, h.focus()]);
  h.type('wv-0', '6000.5'); eq([h.bad('wv-0'), h.got.said, h.n()], [false, '', one], 'corrected: the message goes'); h.type('wv-0', ''); eq([h.bad('wv-0'), h.n()], [false, all], 'an empty box is no filter'); h.press('where-add'); eq(h.value('wv-0'), '', 'and stays empty'); h.press('save'); ok(h.got.kept && !h.got.kept.where, 'saved without it', h.got.kept);
  const g = desk(sampleModel(), fmt()); g.press('more-c3'); g.type('w-c3', '2'); ok(g.bad('w-c3') && /5 to 300/.test(g.got.said), 'a column too narrow'); g.press('save'); ok(!g.got.kept && /Length/.test(g.got.said) && /Width/.test(g.got.said) && g.focus() === 'w-c3', 'is not saved as if it were right', g.got.said); g.press('more-c3'); g.press('more-c3'); eq(g.value('w-c3'), '2', 'what was typed is still there');
  g.type('w-c3', '40'); g.type('d-c3', '2,5'); ok(g.bad('d-c3') && /whole/.test(g.got.said), 'decimals are a whole number'); g.type('d-c3', '2'); g.press('save'); eq(g.got.kept.cols[2], { id: 'c3', f: 'length', w: 40, d: 2 }, 'both right: kept'); const z = desk(sampleModel(), fmt({ cols: [{ id: 'c1', f: 'length', w: 40 }] })); z.press('more-c1'); z.type('w-c1', ''); z.press('save'); eq(z.got.kept.cols, [{ id: 'c1', f: 'length' }], 'a width taken away again');
  const f = desk(sampleModel(), fmt(), 'ftin'); f.part('where'); f.press('where-add'); f.pick('wf-0', 'length'); f.pick('wo-0', 'ge'); f.type('wv-0', '18\'-6 7/16"'); ok(Math.abs(f.ed.draft().where[0].v - 5649.9125) < 1e-3, 'feet and inches', f.ed.draft().where); f.part('where'); f.part('where'); eq(f.value('wv-0'), '18\'-6 7/16"', 'and as they were typed'); f.type('wv-0', '450 mm'); eq(f.ed.draft().where[0].v, 450, 'or with its unit');
});
part('edit, a formula and its message', () => {
  const h = desk(sampleModel(), fmt()); h.pick('add', '='); h.press('add-go'); h.type('x-c6', '[Weight] *'); h.press('save'); ok(!h.got.kept && h.got.said, 'a formula that does not read is not saved'); h.type('x-c6', '[Weight] * 2'); eq(h.got.said, '', 'read again: the message goes'); h.press('save'); eq(h.got.kept?.cols[5].x, '{weight} * 2', 'and is kept');
  const g = desk(sampleModel(), fmt()); g.type('name', ''); g.press('save'); ok(g.got.said, 'no name'); g.type('name', 'A'); eq(g.got.said, '', 'a name: the message goes');
});
part('edit, a file while something is wrong', () => {
  const h = desk(sampleModel(), fmt()); h.part('where'); h.press('where-add'); h.pick('wf-0', 'length'); h.pick('wo-0', 'gt'); h.type('wv-0', '6,000'); h.part('page'); ok(h.ed.stuck() === true && /Length/.test(h.got.said) && h.focus() === 'wv-0', 'no PDF, Excel or CSV without the filter: it is told and shown', h.got.said); h.type('wv-0', '6000'); ok(!h.ed.stuck(), 'corrected: the file can be made');
  h.pick('wo-0', 'empty'); h.part('cols'); h.pick('add', '='); h.press('add-go'); h.type('x-c6', '[Weight] *'); ok(h.ed.stuck() && h.focus() === 'x-c6', 'nor with the old text of a formula'); h.type('x-c6', '[Weight] * 2'); ok(!h.ed.stuck(), 'a formula that reads');
  const ui = fs.readFileSync(path.join(APP, 'orep-ui.js'), 'utf8'); ok(/async function fresh\(\) \{ if \(editor\.on\(\) && editor\.stuck\(\)\) return null;/.test(ui) && ['pdf', 'xlsx', 'csv'].every((k) => new RegExp('function ' + k + '\\(\\) \\{\\s*const R = await fresh\\(\\); if \\(!R\\) return;').test(ui)), 'the three files ask first');
});
part('edit, another list', () => {
  const m = sampleModel(), h = desk(m, fmt({ cols: Rc.colsOf(['mark', 'type', 'profile', { f: 'length', label: 'Long' }, 'count', 'weight', 'tick']) })); h.part('what'); h.pick('list', 'bolts'); const q = h.ed.draft(); eq(q.cols.map((c) => c.f), ['item', 'dia', 'length', 'grade', 'count', 'weight', 'tick'], 'bolts say what they are'); eq([q.cols[2].label, new Set(q.cols.map((c) => c.id)).size], ['Long', 7], 'what was changed in a column stays');
  const T = h.table(), last = T.items.at(-1); ok(last.k === 'total' && last.cells[4] === '' && lines(T).length > 2, 'bolts, nuts and washers are not added up as one count', last.cells); ok(/3/.test(h.got.said) && /added/.test(h.got.said), 'what went and what came is said', h.got.said); h.press('save'); ok(h.got.kept, 'kept', h.got.said);
  const g = desk(m, Rc.newFormat('bolts', 'B', 'rf-5002')); g.part('what'); g.pick('list', 'parts'); ok(g.ed.draft().cols.some((c) => c.f === 'mark') && g.ed.draft().cols.find((c) => c.f === 'count').sum === undefined, 'parts by their mark, and counted', g.ed.draft().cols);
  const a = desk(m, fmt({ sort: [{ c: 'c5' }] })); a.part('what'); a.pick('list', 'asm'); eq(a.ed.draft().cols.map((c) => c.f), ['mark', 'profile', 'length', 'count', 'weight'], 'assemblies: the same columns'); eq(a.ed.draft().sort, [{ c: 'c5' }], 'and the same order');
  for (const from of Fi.LISTS) for (const to of Fi.LISTS) { const d = desk(m, Rc.newFormat(from, 'B', 'rf-5002')); d.part('what'); d.pick('list', to); const f = d.ed.draft(), first = Rc.newFormat(to).cols[0].f; ok(f.cols.some((c) => c.f === first) && Rc.cleanFormat(f)?.left === 0, from + ' to ' + to, f.cols); }
  const b = desk(m, fmt({ list: 'bolts', cols: Rc.colsOf(['item']) })); b.pick('add', 'count'); b.press('add-go'); eq(b.ed.draft().cols[1], { id: 'c2', f: 'count', sum: false }, 'a count of bolts put in by hand is not added up either');
});
part('list, as it is shown', () => {
  const m = beams([{ L: 5650 }, { L: 5651 }, { L: 7000 }]), W = (units, w, more) => Tb.makeTable(fmt({ where: [w], cols: Rc.colsOf(['length', 'count', 'each']), ...more }), look(m.state, units)).count, mm = (18 * 12 + 6 + 7 / 16) * 25.4;
  eq(['eq', 'le', 'ge', 'gt', 'lt', 'ne'].map((op) => W('ftin', { f: 'length', op, v: mm })), [1, 1, 3, 2, 0, 2], 'feet and inches: 18\'-6 7/16" is the length shown so (5650)'); eq(['eq', 'gt'].map((op) => W('mm', { f: 'length', op, v: 5650 })), [1, 2], 'millimeters');
  const c = look(m.state, 'ftin'), T = Tb.makeTable(fmt({ cols: Rc.colsOf(['each']) }), c), lb = Number(T.items[0].cells[0]) / Ds.LB; ok(W('ftin', { f: 'each', op: 'eq', v: lb }) >= 1 && W('ftin', { f: 'each', op: 'gt', v: lb }) < 3, 'pounds to the decimal shown');
  eq(['gt', 'ge', 'eq'].map((op) => W('mm', { f: 'length', op, v: 5650.4 })), [2, 2, 0], 'a value finer than the list shows is taken as it is'); eq(W('mm', { f: 'length', op: 'eq', v: 5700 }, { cols: [{ id: 'c1', f: 'length', u: 'm', d: 1 }] }), 1, 'to the decimals of its column: 5.7 m is both 5650 and 5651, one line');
  eq(['gt', 'lt'].map((op) => W('mm', { f: 'length', op, v: 5600 }, { cols: [{ id: 'c1', f: 'length', u: 'm', d: 0 }] })), [2, 0], '5.6 m in a column of whole meters');
});
part('list, groups', () => {
  const m = beams(['Pintado', 'pintado', 'PINTADO', 'Pintado', 'pintado', 'HDG', '', '01', '1', '01', '1'].map((finish) => ({ more: { finish } }))), c = look(m.state);
  for (const more of [{}, { desc: true }]) { const T = Tb.makeTable(fmt({ cols: Rc.colsOf(['mark', 'count', 'weight']), group: [{ f: 'finish', page: true, ...more }], sort: [{ c: 'c3', desc: true }] }), c), g = T.items.filter((x) => x.k === 'group').map((x) => x.text); eq([g.length, new Set(g).size, T.count], [7, 7, 11], 'one group for each name, capitals and zeros as they are: ' + g); eq(T.items.filter((x) => x.k === 'sub').reduce((s, x) => s + x.raws[1], 0), 11, 'and the subtotals add up'); }
  const T = Tb.makeTable(fmt({ cols: Rc.colsOf(['mark', 'count']), group: [{ f: 'finish' }, { f: 'length' }] }), look(beams([{ L: 5000 }, { L: 5000.3 }, { L: 5000 }, { L: 5000.3, more: { profile: 'W10x22' } }]).state)); eq(T.items.filter((x) => x.k === 'group').length, 2, 'lengths that read the same are one group: ' + T.items.filter((x) => x.k === 'group').map((x) => x.text));
});
part('list, another language and other units', () => {
  const m = beams([{ more: { phase: 1 } }, { more: { phase: 2 } }, { more: { phase: 12 } }]); go(m, (tx) => tx.addMember({ type: 'plate', profile: 'PL10x200', material: 'A36', start: [0, 9000, 0], end: [400, 9000, 0] })); const es = (fn) => { const was = I.catalog(); I.init({ locale: 'es-MX', strings: { ...strings('en'), ...strings('es-MX') } }); try { return fn(); } finally { I.init(was); } };
  const c = look(m.state), h = es(() => { const d = desk(m, fmt()); d.part('where'); d.press('where-add'); d.pick('wf-0', 'phase'); d.pick('wv-0', '2'); d.press('save'); return d; }), f = h.got.kept; eq(f.where, [{ f: 'phase', op: 'is', v: '2' }], 'a phase is kept by its number'); eq([es(() => Tb.makeTable(f, c).count), Tb.makeTable(f, c).count], [1, 1], 'and found in both languages');
  const T = Tb.makeTable(fmt({ group: [{ f: 'phase' }] }), c), g = T.items.filter((x) => x.k === 'group').map((x) => x.text); eq(g, ['Phase 1', 'Phase 2', 'Phase 12'], 'phases by their name, in the order of their numbers');
  const j = es(() => { const d = desk(sampleModel(), Rc.newFormat('bolts', 'B', 'rf-5003')); d.part('where'); d.press('where-add'); d.pick('wf-0', 'joint'); d.type('wv-0', 'placa'); d.press('save'); return d.got.kept; }), s = look(sampleModel().state); eq(j.where[0].lang, 'es-MX', 'words of the program: with the language they were typed in'); ok(!es(() => Tb.makeTable(j, s)).warns.some((x) => /idioma/.test(x)) && Tb.makeTable(j, s).warns.some((x) => /language/.test(x) && /Joint/i.test(x)), 'and it is said when the list is in another', Tb.makeTable(j, s).warns);
  const P = (units, v, op = 'is') => Tb.makeTable(fmt({ where: [{ f: 'profile', op, v }] }), look(m.state, units)).count, feet = Ds.withUnits({ units: 'ftin' }, () => Ds.plateText('PL10x200')); eq([P('mm', 'PL10x200'), P('ftin', 'PL10x200'), P('ftin', feet), P('mm', feet), P('ftin', 'PL10x200', 'not')], [1, 1, 1, 1, 3], 'a plate by its name in millimeters or in feet and inches');
  const row = (state, how) => ({ state, how, group: '', changes: state === 'moved' ? [{ cat: 'place' }] : [], kg: 5, weight: true }), rows = [row('added', ''), row('changed', 'near'), { ...row('moved', 'place'), state: 'changed' }], word = (k) => I.t(k), cmp = { from: 'A', to: 'B', R: { rows }, W: { group: () => 'G', state: (r) => word('cmp.s.' + r.state), title: () => 'b1', place: () => 'A/1', changes: () => [], effects: () => [], kgText: String, how: (r) => (r.how ? word('cmp.how.' + r.how) : '') } }, D = (f1, v) => Tb.makeTable(fmt({ list: 'changes', cols: Rc.colsOf(['state', 'how', 'count']), where: [{ f: f1, op: 'is', v }] }), { ...c, cmp });
  eq([D('state', 'moved').count, es(() => D('state', 'moved').count), D('how', 'near').count, es(() => lines(D('state', 'added'))[0][0])], [1, 1, 1, 'Agregada'], 'the list of changes: what happened, by a code');
});
part('outside, spoiled files', () => {
  const m = sampleModel(); go(m, (tx) => { tx.s.reportFormats = [fmt({ units: { len: 'mm' }, page: { size: 'A4' }, lang: 'en', where: [{ f: 'mark', op: 'is', v: 'x' }], group: [{ f: 'phase' }], sort: [{ c: 'c1' }], head: { left: 'x' }, sign: ['a'] })]; }); const good = JSON.parse(m.toJSON()), BAD = [{ toString: 1 }, { toString: 1, valueOf: 1 }, [{ toString: 1 }], ['c1'], ['rf-5000'], null, 5, true, {}]; let n = 0;
  const each = (o, run) => { for (const k of Object.keys(o)) { const was = o[k]; if (was && typeof was === 'object') each(was, run); for (const b of BAD) { o[k] = b; run(k, b); } o[k] = was; } };
  each(good.reportFormats, (k, b) => { n++; try { const f = Rc.cleanFormats(good.reportFormats); for (const x of f.list) if (typeof x.id !== 'string' || x.cols.some((c) => typeof c.id !== 'string')) ok(false, 'an id that is no text: ' + k + ' ' + shape(b)); Rc.fromFile(JSON.stringify(Rc.toFile(good.reportFormats))); Md.readModel(JSON.stringify(good)); } catch (e) { ok(false, k + ' as ' + shape(b) + ': ' + e.message); } }); ok(n > 200, 'each value of a format spoiled: ' + n);
  { const j = structuredClone(good); j.reportFormats[0].cols[0].id = { toString: 1 }; const r = Md.readModel(JSON.stringify(j)); ok(r.state.members.length === good.members.length && r.state.reportFormats[0].cols.length === 4 && r.warnings.length === 1, 'the model opens, and says that something was left out', r.warnings); }
  for (const [name, fn] of [['a rule for clashes', (j) => { j.clashRules = [{ id: { toString: 1 }, kind: 'touch', a: 'steel', b: 'steel', gap: 1 }]; }], ['a form', (j) => { j.gens = [{ id: { toString: 1 }, kind: 'portal', rec: {} }]; }], ['a name', (j) => { j.name = { toString: 1 }; }], ['a grid', (j) => { j.grids.x[0].label = { valueOf: 1, toString: 2 }; }]]) { const j = structuredClone(good); fn(j); try { eq(Md.readModel(JSON.stringify(j)).state.members.length, good.members.length, name + ' spoiled: the rest opens'); } catch (e) { ok(false, name + ' spoiled: ' + e.message); } }
});
part('outside, a list with no end', () => {
  const c = look(beams(Array.from({ length: 60 }, () => ({}))).state), hostile = (cols, more) => Rc.cleanFormat(fmt({ cols, each: true, page: { size: 'A4', h: 3.5, box: true }, ...more })).fmt, words1 = 'Heading '.repeat(10).trim();
  const wide = hostile(Array.from({ length: 40 }, (_, i) => ({ id: 'c' + (i + 1), f: 'mark', w: 5, label: words1 }))), T = Tb.makeTable(wide, c), P = Pg.pagesOf(T, wide, {}); ok(P.pages.length <= 30 && P.warns.some((x) => /cut short/.test(x)), 'a heading taller than the page is cut short, and it is said', [P.pages.length, P.warns]); ok(P.pages.every((p) => p.items.every((i) => i.k !== 'text' || (i.y > 0 && i.y < p.h))), 'nothing off the paper');
  const one = hostile([{ id: 'c1', f: 'mark', w: 5, label: 'x'.repeat(80) }]); ok(Pg.pagesOf(Tb.makeTable(one, c), one, {}).pages.length <= 10, 'one narrow column');
  const long = fmt({ each: true, cols: Rc.colsOf(['mark']) }), t = Tb.makeTable(long, c), row = t.items.find((x) => x.k === 'row'), Q = Pg.pagesOf({ ...t, items: Array(200000).fill(row) }, long, {}); ok(Q.cut && Q.pages.length === Pg.MOST && Q.warns.some((x) => x.includes(String(Pg.MOST))), 'pages without end stop, and it is said', [Q.pages.length, Q.cut]); ok(!Pg.pagesOf(t, long, {}).cut, 'a usual list is whole');
  for (const s of St.starts()) ok(!Pg.pagesOf(Tb.makeTable(s, c), s, {}).warns.some((x) => /cut short/.test(x)), s.name + ': its headings are whole');
});

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
