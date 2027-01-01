#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shed-sheets.mjs — sheets and trims asked in the form of a building (cover/form-sheets.js, form-sheets-ui.js, gen-ui.js): off it changes nothing, on it is one undo step with the steel, made again nothing of a person is lost;
 * and the form itself and the skylight sheets in the panel (sky-ui.js) on a stand-in page. Invented examples only.
 *   node bin/test-detailcraft-shed-sheets.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node, tick } from './small-page.mjs';
window.removeEventListener = () => {}; Node.prototype.showModal = function () { this.open = true; }; Node.prototype.close = function () { this.open = false; this.dispatchEvent({ type: 'close', target: this }); }; Node.prototype.remove = function () { const p = this.parentNode; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parentNode = null; } };
Object.defineProperty(Node.prototype, 'parentElement', { get() { return this.parentNode; } });
const find = Node.prototype.querySelector; Node.prototype.querySelector = function (s) { return s[0] === '#' ? [...this.walk()].find((q) => q.getAttribute('id') === s.slice(1)) || null : find.call(this, s); };   // one by its id
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Fs = await load('cover/form-sheets.js'), St = await load('gen-steps.js'), Gu = await load('gen-ui.js'), Cu = await load('cover/cover-ui.js'), Sk = await load('cover/sky-ui.js');

const A = { kind: 'portal', bays: '2x6000', ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070' }, ALL = { roof: true, side: true, end: true }, built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, onFace = (m, f) => m.state.covers?.find((w) => w.on?.face === f), trimsOf = (w) => (w.trims || []).map((e) => e.edge).sort();
/** As the form does it: what is there, then the steel again and the sheets. */
function make(m, rec, more = {}, id = null) {
  const b = built(m), G = id && Fs.groupsOf(m.state, b, id), on = G ? Object.fromEntries(Fs.GROUPS.map((k) => [k, G[k].on === 'some' ? null : G[k].on === 'all'])) : {}, hadTrims = !!G?.trims; let r;
  m.change('made', (tx) => { const g = Ge.putGen(tx, { id, rec, keep: true, tr: t }); r = { id: g.id, ...Fs.putSheets(tx, g.id, { on, first: G?.first || {}, trims: hadTrims, hadTrims, edges: Fs.edgesIn(b.covers), ...more }) }; }); return r;
}
const hall = (rec = {}, more = { on: ALL, trims: true }) => { const m = new Md.Model(Md.starterState('Hall')), zero = m.toJSON(), r = make(m, { ...A, ...rec }, more); return { m, zero, r, id: r.id }; };

await part('off, nothing of it is there', () => {
  const m = new Md.Model(Md.starterState('Hall')); m.change('made', (tx) => Ge.putGen(tx, { rec: A, tr: t })); const q = hall({}, {}); eq([q.r.ids, q.r.trims, q.r.gone], [[], 0, 0], 'nothing was asked for');
  const text = (x) => x.toJSON().replace(/"uid": "[^"]*"/, ''); ok(text(q.m) === text(m), 'the file is the same, byte for byte, as without the step'); ok(!('covers' in q.m.state), 'and no list of surfaces');
});

await part('all of it, in one step', () => {
  const { m, zero, r } = hall(), b = built(m), C = [...b.covers.values()]; eq(m.state.covers.map((w) => w.on.face), ['S1', 'S2', 'L', 'R', 'F', 'B'], 'six surfaces'); eq(C.flatMap((c) => c.problems.map((p) => c.w.on.face + ' ' + p.why)), [], 'the sheets reach their trims, and nothing else is wrong');
  eq(m.state.covers.map((w) => [w.over.left, w.over.right]), [[305, 305], [305, 305], [305, 305], [305, 305], [203, 203], [203, 203]], 'for that they go past the steel'); ok(m.state.covers.every((w) => w.shape === 'R101' && w.max === 12000 && w.start === 'left' && w.t === undefined), 'what the sheet tool begins with, and no thickness that nobody gave'); ok(r.trims > 10, 'trims', r.trims);
  m.undo(); ok(m.toJSON() === zero, 'one undo and all of it is gone'); m.redo(); eq(m.state.covers.length, 6, 'and back');
  const two = hall({}, { on: { roof: true }, fields: { shape: 'PBR', t: 0.6, max: 8000, eave: 90, start: 'right' } }).m.state.covers; eq(two.map((w) => [w.on.face, w.shape, w.t, w.max, w.start, w.over, w.fix?.ends, w.trims]), ['S1', 'S2'].map((f) => [f, 'PBR', 0.6, 8000, 'right', { eave: 90 }, 6, undefined]), 'only the roof, with what was typed and the screws of that shape');
  let said = ''; const bad = new Md.Model(Md.starterState('Hall')), was = JSON.stringify(bad.state); try { bad.change('x', (tx) => { const g = Ge.putGen(tx, { rec: A, tr: t }); Fs.putSheets(tx, g.id, { on: ALL, fields: { t: 99 } }); }); } catch (e) { said = e.message; } ok(said && JSON.stringify(bad.state) === was, 'when a sheet is refused, no steel is made either', said);
});

await part('made again', () => {
  const { m, id } = hall(), s1 = onFace(m, 'S1').id; m.change('hand', (tx) => tx.editCover(s1, { start: 300, over: { eave: 80 }, trims: onFace(m, 'S1').trims.filter((e) => e.edge !== 'ridge') })); const rest = () => JSON.stringify(m.state.covers.filter((w) => w.id !== s1).map(({ was, ...w }) => w)), had = rest(); ok(!trimsOf(onFace(m, 'S1')).includes('ridge'), 'the ridge cap was taken away');
  let r = make(m, { ...A, bays: '3x6000' }, {}, id); eq([r.ids.length, r.trims, r.gone], [0, 0, 0], 'a bay more: no surface twice, and no trim comes back'); const w = onFace(m, 'S1'); eq([w.start, w.over.eave, trimsOf(w).includes('ridge')], [300, 80, false], 'what was typed stays, and what was taken away stays away'); ok(rest() === had, 'the other five are as they were');
  r = make(m, { ...A, bays: '3x6000', doors: 'R1 1500x1200 +1000' }, {}, id); eq(r.trims, 3, 'a wall gets its first window'); ok(['head', 'jamb', 'sill'].every((k) => trimsOf(onFace(m, 'R')).includes(k)), 'with a trim over, beside and under it', trimsOf(onFace(m, 'R'))); ok(!trimsOf(onFace(m, 'S1')).includes('ridge'), 'and still no ridge cap');
  const quiet = JSON.stringify(m.state), v = m.version; m.change('x', (tx) => Fs.putSheets(tx, id, { on: ALL, trims: true, hadTrims: true, edges: Fs.edgesIn(built(m).covers) })); ok(JSON.stringify(m.state) === quiet, 'when all is there, nothing changes', v);
});

await part('in two goes', () => {
  const of = (m) => ['S1', 'S2', 'L', 'R', 'F', 'B'].map((f) => { const w = onFace(m, f); return [f, trimsOf(w), w.over]; }), wrong = (m) => [...built(m).covers.values()].flatMap((c) => c.problems.map((p) => c.w.on.face + ' ' + p.why)), one = of(hall().m);
  for (const [name, on, rec] of [['the end walls later', { roof: true, side: true }, {}], ['all walls later', { roof: true }, {}], ['the building had no end walls', ALL, { ends: 'none' }]]) { const { m, id } = hall(rec, { on, trims: true }); eq(wrong(m), [], name + ': the first is sound'); const v = m.version; make(m, A, { on: ALL, trims: true }, id); eq([of(m), wrong(m)], [one, []], name + ': as in one'); ok(v !== m.version, 'made'); m.undo(); eq(m.state.covers.length, name === 'all walls later' ? 2 : 4, name + ': one undo'); }
  const { m, id } = hall({ spans: '18000' }); make(m, { ...A, spans: '18000 18000' }, {}, id); eq(wrong(m), [], 'an eave that became a valley keeps no eave trim');
  const h = hall({}, { on: { roof: true, side: true }, trims: true }), L = onFace(h.m, 'L'), R = onFace(h.m, 'R'), S = onFace(h.m, 'S1'); h.m.change('hand', (tx) => { tx.editCover(L.id, { start: 300, trims: L.trims.map((e) => (e.edge === 'left' ? { ...e, t: 0.7 } : e)) }); tx.editCover(R.id, { over: { left: 40 } }); tx.editCover(S.id, { name: 'South' }); }); make(h.m, A, { on: ALL, trims: true }, h.id); eq([onFace(h.m, 'L').start, onFace(h.m, 'L').over, onFace(h.m, 'R').over, onFace(h.m, 'S1').over], [300, L.over, { ...R.over, left: 40, right: 305 }, S.over], 'what somebody gave stays'); ok(trimsOf(onFace(h.m, 'L')).includes('left') && !trimsOf(onFace(h.m, 'L')).includes('right'), 'so does a trim with a size of its own', onFace(h.m, 'L').trims); ok(wrong(h.m).some((q) => q.startsWith('L trim')), 'and then it is told');
});

await part('a part of it was taken away', () => {
  const { m, id } = hall({}, { on: { roof: true }, fields: { t: 0.5 } }); m.change('hand', (tx) => { tx.editCover(onFace(m, 'S1').id, { colour: 'Red' }); tx.removeCovers([onFace(m, 'S2').id]); }); const G = Fs.groupsOf(m.state, built(m), id); eq([G.roof.on, G.side.on, G.end.on, G.roof.free.map((f) => f.face)], ['some', 'none', 'none', ['S2']], 'half a tick');
  make(m, { ...A, bays: '3x6000' }, {}, id); eq(m.state.covers.length, 1, 'it stays away'); make(m, { ...A, bays: '3x6000' }, { on: { roof: true } }, id); eq([onFace(m, 'S2').t, onFace(m, 'S2').colour], [0.5, 'Red'], 'asked for, it comes back like the first one'); eq(Fs.groupsOf(m.state, built(m), id).roof.on, 'all', 'and the tick is whole');
  make(m, { ...A, bays: '3x6000' }, { on: { end: true }, fields: { shape: 'R72' } }, id); eq([onFace(m, 'F').shape, onFace(m, 'F').t, onFace(m, 'F').colour], ['R72', undefined, 'Red'], 'of another shape it has the colour, but not the thickness of the other');
});

await part('taken away', () => {
  const { m, id } = hall(), L = onFace(m, 'L'), R = onFace(m, 'R'); ok(m.state.covers.every((w) => !Fs.byHand(w)), 'what the form made was changed by nobody'); m.change('p', (tx) => tx.addCover({ kind: 'wall', shape: 'R101', plane: { o: [0, 90000, 0], u: [1, 0, 0], s: [0, 0, 1] }, outline: [[0, 0], [6000, 0], [6000, 3000], [0, 3000]] }));
  m.change('hand', (tx) => tx.editCover(L.id, { joints: { 2: [1500] } })); eq([L.id, R.id].map((k) => Fs.byHand(m.state.covers.find((w) => w.id === k))), [true, false], 'one of them was'); ok([{ start: 300 }, { name: 'North' }, { trims: [{ edge: 'base', trim: 'none' }] }, { trims: [{ edge: 'base', trim: 'base', t: 0.7 }] }, { sky: { kg: 2 } }].every((q) => Fs.byHand({ ...R, ...q })), 'by what it says');
  const was = m.toJSON(), r = make(m, A, { on: { roof: true, end: true }, remove: [L.id, R.id] }, id); eq([r.gone, m.state.covers.length, !!onFace(m, 'L'), m.state.covers.some((w) => !w.on)], [2, 5, false, true], 'both walls go, and the surface beside the building stays'); m.undo(); eq(JSON.parse(m.toJSON()).covers, JSON.parse(was).covers, 'one undo brings them back');
  const own = onFace(m, 'F'); m.change('hand', (tx) => tx.editCover(own.id, { trims: own.trims.map((e) => (e.edge === 'base' ? { ...e, size: [60, 50, 20] } : e)) })); const q = make(m, A, { trims: false }, id); eq([q.kept, m.state.covers.filter((w) => w.trims).map((w) => [w.on.face, w.trims.map((e) => e.edge)])], [1, [['F', ['base']]]], 'the trims go, but not one with sizes of its own');
});

await part('the purlins of a form that stands on other steel', () => {
  const m = new Md.Model(Md.starterState('P')); m.change('b', (tx) => { for (const [x, y] of [[0, 0], [0, 6000], [0, 12000]]) tx.addMember({ type: 'beam', profile: 'W12x26', start: [x, y, 4000], end: [x + 9000, y, 4900] }); }); const hosts = m.state.members.map((q) => q.id), r = make(m, { kind: 'purlins', hosts, purlin: '8CS2.5x070' }, { on: ALL, trims: true }), G = Fs.groupsOf(m.state, built(m), r.id);
  ok(r.ids.length >= 1 && r.ids.length === G.roof.faces.length + G.side.faces.length, 'its faces have sheets', [r, G.roof.faces.map((f) => f.face)]); m.undo(); ok(!m.state.covers && !m.state.gens, 'one undo');
});

// ---- the form on a page ----
const until = async (f, what, ms = 20000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error('waited in vain: ' + what); await new Promise((r) => { setTimeout(r, 20); }); } };
function page(m) {
  const said = [], shown = { open: null, ask: null, answer: 'cancel' }, ST = { model: m, curPhase: 1, settings: {}, get built() { return built(m); } }; document.body.replaceChildren();
  const box = (attrs, set, read) => { const b = new Node('input'); b.setAttribute('type', 'text'); if (attrs?.id) b.setAttribute('id', attrs.id); b.addEventListener('change', () => set(read(b.value))); return b; };
  ST.coverUi = { show: (p, x) => { shown.open = [p.id, x]; }, onGen: () => [], askGone: async (ids, o) => { shown.ask = { ids, ...o }; return shown.answer; } };
  const ctx = { ST, root: document.body, print: (x) => said.push(x), restoreFocus() {}, download() {}, safeName: (x) => x, selected: () => [], profileOptions: () => [], materialOptions: () => [['A36', 'A36']], edit(label, fn) { try { return m.change(label, fn); } catch (e) { said.push(e.message); return null; } },
    field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = Number.isNaN(v) ? '' : String(v); return b; }, textIn: (v, set, o) => { const b = box(o, set, String); b.value = v ?? ''; return b; },
    selectIn: (l, v, set, o) => { const b = new Node('select'); if (o?.id) b.setAttribute('id', o.id); b.list = l; b.value = v; b.addEventListener('change', () => set(b.value)); return b; } };
  const ui = Gu.mountGen(ctx), q = { m, ST, said, shown, dlg: null, $: (s) => q.dlg.querySelector(s), open(o) { q.dlg = ui.openGen(o); return q; }, press(s) { const b = q.$(s); if (!b) throw new Error('no ' + s); b.click(); }, tickOf: (k) => q.$(`[data-fs="${k}"]`),
    set(k, v) { const b = q.tickOf(k); if (!b) throw new Error('no ' + k); if (typeof v === 'boolean') b.checked = v; else b.value = String(v); b.dispatchEvent({ type: 'change' }); }, ready: () => until(() => q.$('[data-gen-apply]').disabled === false, 'the picture'), step: (k) => q.press(`[data-shed-step="${k}"]`), out: () => q.$('[data-gen-out=".sheets"]')?.textContent };
  return q;
}

await part('the steps of a new building', async () => {
  eq(St.STEPS.map((s) => s.key), ['building', 'frames', 'roof', 'walls', 'feet', 'sheets', 'make'], 'the sheets are asked last, before it is looked over');
  const g = page(new Md.Model(Md.starterState('New'))).open(); g.press('[data-gen-shed]'); g.step('sheets'); eq(['on-roof', 'on-side', 'on-end'].map((k) => g.tickOf(k)?.checked), [false, undefined, undefined], 'off, and only the roof before the steel is known'); await g.ready(); eq(['on-roof', 'on-side', 'on-end'].map((k) => g.tickOf(k)?.checked), [false, false, false], 'then the walls it has'); eq([g.tickOf('shape'), g.tickOf('trims')], [null, null], 'no more than that is asked');
  for (const k of ['on-roof', 'on-side', 'on-end']) g.set(k, true); ok(['shape', 't', 'start', 'max', 'eave', 'trims'].every((k) => g.tickOf(k)), 'then the few fields'); g.set('t', 0.5); g.set('trims', true); g.step('make'); await g.ready(); ok(/^6 surfaces\. \d+ sheets, .*kg\.$/.test(g.out()), 'the last step says what it will be', g.out());
  g.press('[data-gen-apply]'); eq([g.m.state.covers?.length, g.m.state.covers?.every((w) => w.t === 0.5 && w.trims?.length)], [6, true], 'made with its sheets and trims'); ok(g.said.at(-1).includes(t('cover.done', { n: 6 })) && !/shed\.|cover\./.test(g.said.at(-1)), 'and it is said', g.said.at(-1)); g.m.undo(); ok(!g.m.state.gens && !g.m.state.covers && !g.m.state.footings?.length, 'one undo takes back steel, footings, sheets and trims');
});

await part('a number that is being typed, and one that cannot be', async () => {
  const g = page(new Md.Model(Md.starterState('T'))).open(); g.press('[data-gen-shed]'); g.step('sheets'); await g.ready(); g.set('on-roof', true); await g.ready();
  g.set('t', 0.5); const max = g.tickOf('max'); max.focus(); max.value = '60'; await g.ready(); ok(g.tickOf('max') === max && max.value === '60' && document.activeElement === max, 'the picture comes, and what is half typed is still there', g.tickOf('max').value); g.set('max', 6000); ok(g.tickOf('max') === max, 'a number draws nothing again, so the next key goes to the next box');
  const why = t('app.num.range', { min: 100, max: 40000 }), msgs = () => g.$('[data-gen-msgs]').textContent; g.set('max', 99999); ok(msgs().includes(why) && msgs().includes(t('cover.f.max')) && g.$('[data-gen-apply]').disabled, 'one that is refused is told in the form, with its field', msgs()); g.set('on-side', true); eq([g.tickOf('max').value, g.tickOf('max').getAttribute('aria-invalid'), g.$('[data-gen-apply]').disabled], ['99999', 'true', true], 'another tick does not take it away');
  g.step('make'); ok(g.tickOf('max'), 'the step is not left with it'); g.set('max', 6000); await g.ready(); ok(!msgs().includes(why), 'the old number again cures it'); g.set('max', 5); g.set('on-side', false); g.set('on-roof', false); await g.ready(); ok(!msgs().includes(t('cover.f.max')), 'a field that is gone holds nothing up'); g.set('on-roof', true); eq(g.tickOf('max').value, '6000', 'and comes back with the last good number'); g.set('max', 5); g.set('shape', 'PBR'); await g.ready(); ok(!g.tickOf('max').getAttribute('aria-invalid'), 'another shape begins anew'); g.dlg.close();
});

await part('nothing there to hold them', async () => {
  const bare = (rec) => { const m = new Md.Model(Md.starterState('B')); let r; m.change('b', (tx) => { const g = Ge.putGen(tx, { rec: { ...A, ...rec }, tr: t }); r = Fs.putSheets(tx, g.id, { on: ALL, trims: true }); }); return [r.none, m.state.covers?.map((w) => w.on.face)]; }; eq([bare({ purlin: '' }), bare({ girt: '' }), bare({ ends: 'none' })], [[['roof'], ['L', 'R', 'F', 'B']], [['side', 'end'], ['S1', 'S2']], [['end'], ['S1', 'S2', 'L', 'R']]], 'it is said which');
  for (const [rec, k, none] of [[{ purlin: '' }, 'roof', false], [{ purlin: '', girt: '' }, 'roof', true]]) { const m = new Md.Model(Md.starterState('N')); let id; m.change('b', (tx) => { id = Ge.putGen(tx, { rec: { ...A, ...rec }, tr: t }).id; }); const g = page(m).open({ id }); g.press('[data-gen-steps]'); g.step('sheets'); await g.ready(); eq([!!g.$('[data-fs-none]'), !!g.$('[data-fs-no]')], [none, false], 'before a tick'); if (none) eq(g.$('[data-fs-none]').textContent, t('shed.sheets.none'), 'what it needs');
    g.set('on-' + k, true); await g.ready(); eq(g.$('[data-fs-no]')?.textContent, t('shed.sheets.no.' + k), 'under the tick'); g.step('make'); await g.ready(); ok(g.$('[data-gen-msgs]').textContent.includes(t('shed.sheets.no.' + k)) && g.out() === '0', 'and in the last step', g.$('[data-gen-msgs]').textContent); g.dlg.close(); }
});

await part('what the form says of a window, and the first warnings', async () => {
  const g = page(hall({ doors: 'L1 1500x1200 +1000; R1 1000x2100' }, { on: { roof: true } }).m), all = () => g.$('[data-gen-msgs]').textContent; g.open({ id: g.m.state.gens[0].id }); g.press('[data-gen-steps]'); g.step('make'); await g.ready(); const at = (k, w) => t(k, { wall: t('gen.wall.' + w), bay: 1, from: 'A', to: 'B' }); ok(all().includes(at('gen.win.at', 'L')) || all().includes(at('gen.win.bay', 'L')), 'a window is called one', all()); ok(all().includes(at('gen.door.at', 'R')) || all().includes(at('gen.door.bay', 'R')), 'and a door is not'); g.dlg.close();
  const h = page(new Md.Model(Md.starterState('W'))).open(); h.press('[data-gen-shed]'); h.step('sheets'); await h.ready(); h.set('on-roof', true); h.set('max', 1000); h.step('make'); await h.ready(); ok(h.$('[data-gen-msgs]').textContent.includes(t('shed.s.sheets') + ': ' + t('cover.prob.reach', { len: '#', max: 1000 }).split('#')[0]), 'a warning of the sheets is told before they are made', h.$('[data-gen-msgs]').textContent); h.dlg.close();
});

await part('the form opened again', async () => {
  const { m, id } = hall(), g = page(m).open({ id }); eq(g.$('[data-fs-box]'), null, 'the plain form says nothing of sheets'); g.press('[data-gen-steps]'); g.step('sheets'); await g.ready(); eq(['on-roof', 'on-side', 'on-end', 'trims'].map((k) => g.tickOf(k).checked), [true, true, true, true], 'the ticks say what is there'); eq(g.dlg.querySelectorAll('[data-fs-open]').length, 6, 'each surface with a way to it'); ok(g.$('[data-fs-new]'), 'the fields are for new ones, and it says so');
  g.set('on-side', false); ok(g.$('[data-fs-gone]').textContent === t('shed.sheets.gone', { n: 2 }), 'how many would go', g.$('[data-fs-gone]').textContent); g.set('on-side', true); ok(!g.$('[data-fs-gone]'), 'and not when it is on again');
  let asked = 0; window.confirm = () => { asked++; return true; }; g.press(`[data-fs-open="${onFace(m, 'S1').id}"]`); eq([g.shown.open?.[0], g.dlg.open, asked], [onFace(m, 'S1').id, false, 0], 'its panel is opened, without a question when nothing was changed');
  const h = page(m).open({ id }); h.press('[data-gen-steps]'); h.step('sheets'); await h.ready(); h.set('max', 6000); window.confirm = () => { asked++; return false; }; h.press(`[data-fs-open="${onFace(m, 'S1').id}"]`); eq([h.shown.open, h.dlg.open, asked], [null, true, 1], 'with something changed it asks'); window.confirm = () => true;
});

await part('the question before sheets are removed', async () => {
  for (const [answer, left] of [['cancel', 6], ['keep', 6], ['delete', 4]]) {
    const { m, id } = hall(); m.change('hand', (tx) => tx.editCover(onFace(m, 'L').id, { name: 'North wall', joints: { 2: [1500] } })); const was = JSON.stringify(m.state.covers), g = page(m).open({ id }); g.shown.answer = answer; g.press('[data-gen-steps]'); g.step('sheets'); await g.ready(); g.set('on-side', false); ok(g.$('[data-fs-gone]').textContent.includes('North wall'), 'the one that was changed is named'); g.step('make'); await g.ready(); g.press('[data-gen-apply]'); await tick(); await tick();
    ok(g.shown.ask?.text.includes('North wall') && g.shown.ask.ids.length === 1, 'it asks', g.shown.ask); eq([m.state.covers.length, g.dlg.open], [left, answer === 'cancel'], answer); if (answer !== 'delete') eq(JSON.stringify(m.state.covers.map(({ was: _w, ...w }) => w)), JSON.stringify(JSON.parse(was).map(({ was: _w, ...w }) => w)), answer + ': nothing of them changes');
  }
});

await part('a shape that needs its width, and the purlins', async () => {
  const wide = (await load('cover/shapes.js')).SHAPES, k = Object.values(wide).find((s) => !s.cover && s.form !== 'deck')?.key; if (k) { const g = page(new Md.Model(Md.starterState('W'))).open(); g.press('[data-gen-shed]'); g.step('sheets'); await g.ready(); g.set('on-roof', true); g.set('shape', k); ok(g.tickOf('wide'), 'its width is asked'); g.set('wide', ''); g.step('make'); await until(() => g.out(), 'the sums'); eq(g.$('[data-gen-apply]').disabled, true, 'without it nothing is made'); ok(g.$('[data-gen-msgs]').textContent.includes(t('cover.prob.wide')), 'and it says why'); g.dlg.close(); }
  const m = new Md.Model(Md.starterState('P')); m.change('b', (tx) => { for (const y of [0, 6000]) tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 4000], end: [9000, y, 4900] }); }); const p = page(m).open({ kind: 'purlins' }); ok(p.$('[data-gen-group="sheets"]') && !p.$('[data-gen-group="sheets"]').open, 'the purlins have it as a last part, closed'); await p.ready(); p.set('on-roof', true); await p.ready(); p.press('[data-gen-apply]'); eq(m.state.covers?.map((w) => w.on.face), ['S1'], 'and make the sheets with it');
});

// ---- skylight sheets in the panel ----
await part('skylight sheets in the panel', async () => {
  const { m } = hall({}, { on: { roof: true }, fields: { t: 0.5 } }), cache = new Map(), said = [], ST = { model: m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: {} }, panel = new Node('div'), opts = {}, edits = []; let ui; const again = () => { ST.built = Bu.build(m.state); ST.built.covers = Cb.coversMade(m.state, ST.built, { cache }); }; again();
  ST.view = { canvas: { clientWidth: 1000, clientHeight: 800 }, ray: (l) => l.ray || null, drawOverlay() {}, updateHover() {}, setSelection() {}, focusPoint() {}, coverLayer: { show() {}, mark() {} } };
  const box = (o, set, read) => { const b = new Node('input'); if (o?.id) b.setAttribute('id', o.id); b.type = (v) => { b.value = v; set(read(v)); }; return b; }, ctx = { ST, opts, print: (x) => said.push(x), edit(label, fn) { let r; try { r = m.change(label, fn); } catch (e) { said.push(e.message); return null; } edits.push(label); again(); ui.refreshed(); ctx.renderProps(); return r === undefined ? true : r; }, setTool(k) { ST.tool = k; ui.toolStarted(k); ctx.renderProps(); }, deleteSelection() {}, ask: async () => 'cancel', root: document.body, restoreFocus() {}, dims: () => ({ units: 'mm' }), storage: () => null, download: async () => true, fileHost: () => null,
    renderProps() { panel.replaceChildren(...(ST.tool !== 'select' ? ui.options() : ST.sel ? ui.props(m.state.covers.find((w) => w.id === ST.sel.id)) : [])); }, setSelection(l) { ST.sel = l[0] || null; ctx.renderProps(); }, field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = v; return b; }, textIn: (v, set, o) => { const b = box(o, set, String); b.value = v; return b; }, selectIn: (l, v, set, o) => { const b = box(o, set, (x) => x); b.list = l; b.value = v; return b; }, phaseField: () => [], xfBlock: () => [] };
  ui = Cu.mountCover(ctx); const S1 = () => onFace(m, 'S1'), $ = (s) => panel.querySelector(s), press = (s) => { if (!$(s)) throw new Error('no ' + s); $(s).click(); }, by = (k) => [...panel.walk()].find((q) => q.getAttribute('id') === 'dc-cv-' + k), lights = () => (S1().open || []).filter((o) => o.kind === 'skylight'); ctx.setSelection([{ kind: 'cover', id: S1().id }]);
  ok($('[data-cv-sky]').textContent.includes(t('sky.title.n', { n: 0 })) && !$('[data-sky-off]') && !$('[data-sky-step]'), 'a fold of its own, with none yet'); eq([by('sky-every').value, by('sky-first').value], [4, 2], 'a start to be changed'); const before = JSON.stringify(S1()); press('[data-sky-put]'); ok(lights().length >= 2, 'put evenly', lights()); ok(said.at(-1).includes(t('sky.put.done', { n: lights().length })) && said.at(-1).includes(t('sky.step')), 'and not to step on them', said.at(-1)); eq(edits.at(-1), t('sky.undo.put'), 'one step');
  const n = lights().length; press('[data-sky-put]'); eq([lights().length, said.at(-1)], [n, t('sky.put.none')], 'not twice in one place'); eq($('[data-sky-step]')?.textContent, t('sky.step'), 'its part says not to step on them'); eq(panel.textContent.split(t('sky.step')).length - 1, 2, 'so does the panel'); by('sky-first').type(99); press('[data-sky-put]'); ok(said.at(-1) === t('sky.put.none.first', { n: 11 }), 'a sheet that is not there is the reason then', said.at(-1)); by('sky-first').type(2); ok(panel.textContent.includes(t('sky.noweight')), 'their weight is not given, and it says so'); by('sky-kg').type(2); by('sky-made').type('GRP'); eq(S1().sky, { made: 'GRP', kg: 2 }, 'what they are of'); ok(!panel.textContent.includes(t('sky.noweight')), 'then the total has them');
  const i = S1().open.findIndex((o) => o.kind === 'skylight'), was = S1().open[i]; by('op' + i + '-h').type(was.h + 60); eq(S1().open[i], was, 'a size that is a little off goes to the supports'); by('sky-spans').type('1, 99'); eq(said.at(-1), t('sky.spans.bad', { n: Number(/1 to (\d+)/.exec(panel.textContent)[1]) }), 'a span that is not there'); const made = ST.built.covers.get(S1().id), p = made.laid.pieces.find((q) => q.sky); ui.picked({ kind: 'cover', id: S1().id }, p.key); ok($('[data-cv-sheet]').textContent.includes(t('sky.is')) && $('[data-cv-sheet]').textContent.includes(t('sky.step')), 'a click on one says what it is', $('[data-cv-sheet]')?.textContent);
  press('[data-sky-off]'); eq([JSON.stringify(S1()) === before, edits.at(-1)], [true, t('sky.undo.off')], 'all out: as it was');
  press('[data-sky-draw]'); eq([ST.tool, opts.cover.open], ['coveropen', 'skylight'], 'drawn with two corners'); const f = ST.built.covers.get(S1().id), sup = f.supports.map((q) => q.s).sort((a, b) => a - b), u0 = Math.min(...f.ring.map((q) => q[0])), at = (u, s) => { const { o, u: x, s: y } = f.plane, N = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], q = o.map((v, k) => v + x[k] * u + y[k] * s); return { ray: { o: q.map((v, k) => v + N[k] * 9000), d: N.map((v) => -v) } }; };
  ST.view.partPick.click(null, at(u0 + 1500, sup[1] + 100)); ST.view.partPick.move(at(u0 + 2000, sup[2] - 100)); ST.view.partPick.click(null, at(u0 + 2000, sup[2] - 100)); eq(lights().length, 1, 'one', said.slice(-2)); ok(Math.abs(lights()[0].h - (sup[2] - sup[1])) < 5 && lights()[0].w > 800, 'from support to support, a whole sheet wide', lights()[0]);
  eq([Sk.spansRead('3, 5', 6), Sk.spansRead('5 3;3', 6), Sk.spansRead('7', 6), Sk.spansRead('', 6), Sk.spansRead('a', 6)], [[3, 5], [3, 5], null, null, null], 'spans as they are typed');
});

await part('words', () => {
  const keys = Object.keys(words.en).filter((k) => /^(shed\.|sky\.)/.test(k)); ok(keys.length > 60, 'there are some', keys.length); for (const l of ['es-MX', 'es-ES']) { eq(keys.filter((k) => words[l][k] === undefined), [], l + ': all of them'); eq(keys.filter((k) => typeof words.en[k] === 'object' && !String(words[l][k].one).includes('{n}')), [], l + ': one has its number'); }
  const used = ['cover/form-sheets-ui.js', 'cover/sky-ui.js'].flatMap((f) => [...fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/'((?:shed|sky|cover|trim)\.[a-z0-9.-]+[a-z0-9])'/g)].map((m) => m[1])); eq([...new Set(used)].filter((k) => words.en[k] === undefined), [], 'every word that is said is there');
});
console.log(`test-detailcraft-shed-sheets: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
