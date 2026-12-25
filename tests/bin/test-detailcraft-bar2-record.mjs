#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar2-record.mjs — what a project says of its bars and its concrete (bars2.js): files without it stay byte for byte as they were; each value is written, read, undone, sent live,
 * compared, merged, kept by the shop's server and taken out of the copy for 0.10; the lists of bars sent stay when an earlier version is brought back; the three ways of writing the sheets; junk is
 * left out and said; the dimensions of a crosstie; the shape of a row of the schedule. Made-up models only.   node tests/bin/test-detailcraft-bar2-record.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const at = (d) => (f) => import(pathToFileURL(path.join(HERE, d, f)).href), load = at('app'), srv = at('server'), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js');
const B2 = await load('bars2.js'), Bl = await load('bar-list-rec.js'), { cleanBarSettings } = await load('rc/bar-settings.js'), It = await load('rc/inner-ties.js'), G = await load('sheet-gen.js'), { cleanSetup } = await load('sheet-state.js'), Ui = await load('sheet-gen-ui.js');
const Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Bars = await load('rc/bars.js'), Sc = await load('rc/schedule.js'), Fr = await load('foot-rec.js'), { olderModel } = await load('older-copy.js'), Lv = await load('live.js');
const Ve = await load('ver-rec.js'), Ba = await load('ver-back.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Ri = await load('central-rights.js'), Jo = await load('central-join.js'), Cw = await load('central-words.js');
let pass = 0, fail = 0; const shape = (v) => JSON.stringify(v) ?? 'undefined', ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : shape(x)).slice(0, 400))); } return !!c; };
const eq = (a, b, m) => ok(shape(a) === shape(b), m, shape(a).slice(0, 300) + ' vs ' + shape(b).slice(0, 300)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, a + ' / ' + b), says = (fn, m) => { try { fn(); ok(false, m + ': it was taken'); return ''; } catch (e) { ok(!/undefined|\{|bar2\./.test(e.message), m + ': in words', e.message); return e.message; } };
const go = (m, fn) => { let r; m.change('x', (tx) => { r = fn(tx); return true; }); return r; }, open = (text) => { const m = new Md.Model(), warnings = m.load(text); return Object.assign(m, { said: (Array.isArray(warnings) ? warnings : warnings?.warnings || Md.readModel(text).warnings || []).map(String) }); }, ver = (m) => JSON.parse(m.toJSON()).version;
const COL = (x, more = {}) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, ...more }), foot = (x, more = {}) => ({ x, y: 0, top: 0, L: 2400, B: 2000, H: 500, ...more }), PED = (more = {}) => ({ ...structuredClone(Fr.PED_DEFAULTS), ...more });
const fresh = (fn) => { const m = new Md.Model(Md.emptyState('Bars')); if (fn) go(m, fn); return m; };
const columns = () => fresh((tx) => { tx.addRc(COL(0)); tx.addRc(COL(5000)); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [5000, 0, 3000] }); tx.addFooting(foot(0)); }), feet = () => fresh((tx) => { tx.addFooting(foot(0)); tx.addFooting(foot(6000, { L: 1500, B: 1500 })); }), steel = () => sampleModel('Sample');
const rowOf = (m, more = {}) => ({ m, k: 'A1'.repeat(8), b: '#4', s: 'L', d: { A: 1000, B: 200 }, L: 1150.5, n: 12, g: 'fy 420', f: 420, ...more }), sent = (tx, marks = ['401', '402'], more = {}) => Bl.addBarList(tx, { at: '2026-12-24', by: 'Ana', rows: marks.map((m) => rowOf(m)), ...more });
const look = (m, s = m.state) => { const built = build(s), marks = Mk.markParts(built, markOpts(s)); marks.footingMark = Mk.markFootings(s.footings, markOpts(s)); return { state: s, built, marks }; };
const sheets = (m) => { const x = look(m); return [...D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-24', places: true, sections: true }).sheets, ...Sh.shopSet(x.built, x.marks, { state: m.state, date: '2026-12-24', model: 'm' }).sheets].map((s) => [s.id, s.hash, shape(s.items).length]); };
const schedule = (s) => Rd.mergeSchedule(Rb.bendingSchedule(s.footings, B2.barWays(s)), Rd.rcBuild(s));

// ---- each value, how it is put and where it is read ----
const VALUES = {
  inner: [(tx) => tx.setRcSettings({ inner: 'rule' }), (s) => s.rc.settings.inner],
  grade: [(tx) => tx.setRcSettings({ grade: 'ASTM A706 Gr 60' }), (s) => s.rc.settings.grade],
  barStock: [(tx) => tx.setRcSettings({ barStock: { '*': [6000, 12000], '#8': [12000] } }), (s) => s.rc.settings.barStock],
  barCut: [(tx) => tx.setRcSettings({ barCut: { kerf: 5, extra: 10, keep: 800 } }), (s) => s.rc.settings.barCut],
  hookR: [(tx) => tx.setRcSettings({ hookR: 'auto' }), (s) => s.rc.settings.hookR],
  hookO: [(tx) => tx.setRcSettings({ hookO: 'one' }), (s) => s.rc.settings.hookO],
  column: [(tx) => tx.updateRc(tx.s.rc.elements[0].id, { ties: { inner: { k: 'list', w: [1], d: [] } } }), (s) => s.rc.elements[0].ties.inner],
  pedestal: [(tx) => tx.updateFooting(tx.s.footings[0].id, { peds: [PED({ ties: { ...Fr.PED_DEFAULTS.ties, inner: { k: 'each' } } })] }), (s) => s.footings[0].peds?.[0].ties.inner],
  barLists: [(tx) => sent(tx), (s) => s.barLists],
  planConcrete: [(tx) => tx.setSheetSetup({ planConcrete: true }), (s) => s.sheetSetup?.planConcrete],
  sheetGen: [(tx) => tx.setSheetSetup({ sheetGen: 3 }), (s) => s.sheetSetup?.sheetGen],
};
const get = (k, s) => { try { return VALUES[k][1](s); } catch { return undefined; } };

{ // 1. files without any of it
  for (const [name, m] of Object.entries({ columns: columns(), footings: feet(), steel: steel() })) {
    const text = open(m.toJSON()).toJSON(), back = open(text); eq(back.toJSON(), text, name + ': opened and saved, byte for byte'); ok(ver(m) < 20 && !B2.usesBars2(m.state) && B2.withoutBars2(m.state) === null, name + ': written as before', ver(m));
    ok(name === 'steel' || !/"(inner|innerDropped|grade|barStock|barCut|hookR|hookO|barLists|planConcrete)"/.test(text), name + ': none of the new names in it');
  }
}
{ // 2. each value alone
  for (const [k, [put]] of Object.entries(VALUES)) {
    const m = columns(), was = structuredClone(m.state), text = m.toJSON(); go(m, put); const v = get(k, m.state); ok(v !== undefined, k + ': it is put', v);
    eq(ver(m), 21, k + ': file version 21'); const back = open(m.toJSON()); eq(get(k, back.state), v, k + ': read back'); eq(back.toJSON(), m.toJSON(), k + ': and written the same'); ok(!back.said.length, k + ': with nothing to say', back.said);
    m.undo(); eq(m.toJSON(), text, k + ': undone, the file is as before'); m.redo(); eq(get(k, m.state), v, k + ': done again');
    const flat = (x) => x.toJSON().split('\n').filter((l) => !/"seq"/.test(l)).map((l) => l.replace(/,$/, '')).sort();   // seq: each one's own counter
    const other = new Md.Model(structuredClone(was)); Lv.putSteps(other.state, Lv.stepsBetween(was, m.state)); eq(get(k, other.state), v, k + ': a colleague has it'); eq(flat(other), flat(m), k + ': and the same file');
    Lv.putSteps(other.state, Lv.stepsBetween(m.state, was)); eq(flat(other), flat(new Md.Model(structuredClone(was))), k + ': and it goes away there too');
    // two people: one put it, the other moved a footing
    const him = new Md.Model(structuredClone(was)); go(him, (tx) => tx.updateRc(tx.s.rc.elements[2].id, { name: 'V-1' }));
    for (const [a, b, who] of [[m.state, him.state, 'mine'], [him.state, m.state, 'theirs']]) { const r = Me.merge3(structuredClone(was), structuredClone(a), structuredClone(b)); eq(get(k, r.state), v, k + ': merged, ' + who); ok(!r.asks.length, k + ': with nothing to ask', r.asks); ok(r.state.rc.elements[2].name === 'V-1', k + ': with the other one\'s work'); }
    // compared: what never belongs to a version is not
    const c = Di.compareModels(look(m, was), look(m)), n = c.rows.map((r) => [r.list, r.id]); ok(k === 'barLists' ? !c.rows.length : c.rows.length > 0, k + (k === 'barLists' ? ': lists sent are no change of the model' : ': the change is seen'), n);
    // the copy for 0.10
    const o = olderModel(m, look(m)); if (k === 'column') ok(/1 column has/.test(o.why), 'a column: no copy, and why', o.why || 'copied'); else if (k === 'pedestal') ok(!!o.why, 'a pedestal: no copy', o.why); else {
      ok(!o.why && !B2.usesBars2(o.model.state) && !G.usesSheetGen(o.model.state), k + ': not in the copy for 0.10', o.why); ok(k === 'sheetGen' ? o.written : o.barsLeft.length === 1 && !/bar2|\{/.test(o.barsLeft[0]), k + ': and that is said', o.barsLeft); eq(get(k, m.state), v, k + ': the model keeps it'); eq(JSON.parse(o.model.toJSON()).version, JSON.parse(text).version, k + ': its file version is as without');
    }
  }
}
{ // all at once, in words
  const m = columns(), was = structuredClone(m.state); go(m, (tx) => { for (const k of ['inner', 'grade', 'barStock', 'barCut', 'hookR', 'hookO', 'barLists', 'planConcrete', 'sheetGen']) VALUES[k][0](tx); });
  const o = olderModel(m, look(m)); eq(o.barsLeft.length, 8, 'eight things stayed behind and the way of the sheets'); ok(o.written, 'that too');
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: { ...strings('en'), ...strings(l) } }); const said = [];
    for (const k of ['grade', 'barStock', 'barCut', 'hookR', 'hookO', 'inner']) { const f = Cw.ofConcrete('settings.' + k), v = Cw.plainly(m.state.rc.settings[k], 'settings.' + k); said.push(f + ': ' + v); ok(f && !/[{}[\]"]|rc\.|bar2\./.test(f + v), l + ' ' + k + ': in words', f + ': ' + v); }
    ok(Cw.ofConcrete('ties.inner.k') === Cw.ofConcrete('ties.inner') && !/\./.test(Cw.ofConcrete('ties.inner')), l + ': the ties too', Cw.ofConcrete('ties.inner.k')); ok(!/[{}]/.test(Cw.thing({ list: 'barLists', id: 'bl-1', name: '1, 2026-12-24' })), l + ': a list has a name'); ok(new Set(said).size === said.length, l + ': all different');
  }
  I.init({ strings: strings('en') });
  m.undo(); eq(shape(m.state), shape(was), 'all in one step back');
}
{ // 3. a crosstie #3 in a side of 400 with 40 of cover, drawn by hand: a 135 hook at one end, 90 at the other
  const rc = 19.05 + 9.525 / 2, h = 9.525 / 2, X = 320 - 9.525, bar = Rd.barOf('#3'), tail = (turn) => 75 + rc * Math.tan(turn / 2), s = Math.SQRT1_2;
  // the corner of the centre lines at a hook of 135 lies √2·rc past the outside less h
  const p1 = [-(Math.SQRT2 * rc) + 0, 0, 0], q1 = [p1[0] + tail(0.75 * Math.PI) * s, tail(0.75 * Math.PI) * s, 0], p2 = [X, 0, 0], q2 = [X, tail(Math.PI / 2), 0], both = [X + Math.SQRT2 * rc, 0, 0], q3 = [both[0] - tail(0.75 * Math.PI) * s, tail(0.75 * Math.PI) * s, 0], d = Bars.outDims('X', [q1, p1, p2, q2], bar, rc), e = Bars.outDims('X', [q1, p1, both, q3], bar, rc);
  ok(Math.abs((d.A ?? 0) - 320) < 0.05 && Math.abs((d.B ?? 0) - 75) < 0.05 && Math.abs((d.C ?? 0) - 75) < 0.05, 'A 320, B 75, C 75', d); near(e.A, 320, 0.05, 'the same with two hooks of 135'); near(e.C, 75, 0.05, 'and its tail');
  near(Bars.cutLength('X', [q1, p1, p2, q2], bar, rc), 506.4, 0.1, 'its length'); near(Bars.cutLength('X', [q1, p1, both, q3], bar, rc), 525.1, 0.1, 'and with two hooks of 135'); near(h * 2, bar.db, 1e-9, 'a #3');
}
{ // 4. the ways of writing the sheets
  const m = steel(); go(m, (tx) => { tx.addRc(COL(40000)); tx.addFooting(foot(46000)); }); const old = sheets(m), text = m.toJSON(); go(m, (tx) => tx.setSheetSetup({ sheetGen: 2 })); const two = sheets(m), file2 = m.toJSON(); eq(ver(m), 20, 'with 2 the file is version 20, as before'); ok(G.sheetGenOn(m.state) && !G.barListOn(m.state), '2: the sheets only');
  const at2 = schedule(m.state).rows.map((r) => [r.mark, r.count, r.totalWeight]); go(m, (tx) => tx.setSheetSetup({ sheetGen: 3 })); eq(sheets(m), two, 'at 3 every sheet of the steel is the same as at 2, so an issued one is not "changed"'); eq(ver(m), 21, 'the file is version 21'); eq(schedule(m.state).rows.map((r) => [r.mark, r.count, r.totalWeight]), at2, 'and so is the list of bars, for now'); ok(G.sheetGenOn(m.state) && G.barListOn(m.state), '3: the sheets and the lists of bars');
  eq(Ui.barChange({ ...m.state, sheetSetup: { ...m.state.sheetSetup, sheetGen: 2 } }, m.state).changed, 0, 'no mark changes'); ok(Ui.barChange(m.state, { ...m.state, footings: [] }).changed > 0, 'and one that does is counted');
  go(m, (tx) => tx.setSheetSetup({ sheetGen: 2 })); eq(m.toJSON(), file2, 'back to 2: the same file'); go(m, (tx) => tx.setSheetSetup({ sheetGen: null })); eq([m.toJSON() === text, sheets(m)], [true, old], 'and to none');
  for (const bad of [0, 1, 4, '3', true, 2.5, null]) ok(!cleanSetup({ sheetGen: bad })?.sheetGen, 'sheetGen ' + bad + ' is not taken'); for (const bad of [1, 'true', {}, false]) ok(!cleanSetup({ planConcrete: bad })?.planConcrete, 'planConcrete ' + shape(bad) + ' is not taken');
}
{ // 5. an earlier version of the project brought back after a list was sent
  const m = columns(), early = await Ve.packVersion(m.state); const old = await Ve.openVersion(early, Md.readModel), oldState = old.state || old; go(m, (tx) => { sent(tx); tx.updateFooting(tx.s.footings[0].id, { H: 900 }); });
  const next = Ba.planWhole(m.state, oldState), st = next.state || next; eq(st.barLists, m.state.barLists, 'the list is still there'); eq(st.footings[0].H, 500, 'and the footing is as it was'); ok(Ba.checked(st, Md.readModel, Md.VERSION_LAST), 'and it can be put');
  const body = JSON.parse(Ve.bodyOf(m.state)); eq(body.barLists, m.state.barLists, 'a version says what was sent when it was kept');
  // merged with a version as the start: lists of both stay
  const base = await Ve.openVersion(await Ve.packVersion(m.state), Md.readModel), B = base.state || base, a = new Md.Model(structuredClone(m.state)), b = new Md.Model(structuredClone(m.state)); go(a, (tx) => sent(tx, ['501'])); go(b, (tx) => sent(tx, ['601']));
  const own = Me.ownNumbers(B, a.state, b.state, { version: true }), r = Me.merge3(B, structuredClone(a.state), own.state, new Map(), { version: true }); eq(r.state.barLists.map((l) => l.rows.map((x) => x.m).join()), ['401,402', '501', '601'], 'three lists, none lost'); ok(new Set(r.state.barLists.map((l) => l.id)).size === 3, 'each with a number of its own', r.state.barLists.map((l) => l.id));
}
{ // two projects' work: marks that read as ids stay what they are
  const m = columns(), a = new Md.Model(structuredClone(m.state)), b = new Md.Model(structuredClone(m.state)); go(a, (tx) => tx.addRc(COL(9000))); const rid = a.state.rc.elements.at(-1).id; go(b, (tx) => { tx.addRc(COL(12000)); sent(tx, [rid, 'bl-1']); });
  const own = Me.ownNumbers(m.state, a.state, b.state), r = Me.merge3(m.state, a.state, own.state); eq(r.state.barLists[0].rows.map((x) => x.m), [rid, 'bl-1'], 'a mark that reads as a number of the model is only a mark'); eq(r.state.rc.elements.length, 5, 'both columns are there');
}
{ // sent and taken back
  const m = columns(), a = go(m, (tx) => sent(tx)), b = go(m, (tx) => sent(tx, ['403'], { at: '2026-12-25 07:30', note: 'Second' })); eq(m.state.barLists.map((l) => [l.no, l.at]), [[1, '2026-12-24'], [2, '2026-12-25 07:30']], 'numbered'); eq(Bl.sayBarList(m.state.barLists[1]), 'List of bars 2, 2026-12-25 07:30', 'named');
  says(() => go(m, (tx) => Bl.dropBarList(tx, a)), 'only the last goes back'); go(m, (tx) => Bl.dropBarList(tx, b)); go(m, (tx) => Bl.dropBarList(tx, a)); ok(!('barLists' in m.state), 'none left, none written');
  says(() => go(m, (tx) => sent(tx, [])), 'an empty one'); says(() => go(m, (tx) => sent(tx, ['1', '1'])), 'a mark twice'); says(() => go(m, (tx) => sent(tx, ['1'], { at: '24/12/2026' })), 'no date'); says(() => go(m, (tx) => sent(tx, ['1'], { rows: Array.from({ length: 5001 }, (_, i) => rowOf('m' + i)) })), 'too long');
  ok(!m.state.barLists, 'nothing was kept of them');
}
{ // 6. junk
  const m = columns(); go(m, (tx) => { VALUES.column[0](tx); VALUES.pedestal[0](tx); sent(tx); }); const j = JSON.parse(m.toJSON()), odd = (fn) => { const q = structuredClone(j); fn(q); const o = open(JSON.stringify(q)); eq(open(o.toJSON()).toJSON(), o.toJSON(), 'what was left is stable'); return o; };
  let o = odd((q) => { q.rc.elements[0].ties.inner = { k: 'x' }; }); ok(!o.state.rc.elements[0].ties.inner && o.state.rc.elements[0].innerDropped === 1, 'an unknown kind goes'); ok(o.said.some((s) => /ties between the corners/.test(s)), 'and is said', o.said); eq(ver(o), 21, 'and stays said in the file');
  const res = Rd.rcBuild(o.state).items?.[0]; ok(shape(res?.res?.checks || res).includes('inner-dropped'), 'and in the checks');
  go(o, (tx) => tx.updateRc(o.state.rc.elements[0].id, { ties: { s: 200 } })); eq(o.state.rc.elements[0].innerDropped, 1, 'another change does not hush it'); go(o, (tx) => tx.updateRc(o.state.rc.elements[0].id, { ties: { inner: { k: 'each' } } })); eq([o.state.rc.elements[0].innerDropped, o.state.rc.elements[0].ties.inner], [undefined, { k: 'each' }], 'choosing again does');
  o = odd((q) => { q.rc.elements[0].ties.inner = { k: 'list', w: [99, 1, 1, 0, 1.5, 'a'], d: 5 }; }); eq([o.state.rc.elements[0].ties.inner, o.state.rc.elements[0].innerDropped], [{ k: 'list', w: [1], d: [] }, 5], 'bars that are not there go, one by one');
  o = odd((q) => { q.footings[0].peds[0].ties.inner = { k: 'list', w: [99] }; q.footings[0].peds[0].ties.cross = false; }); eq([o.state.footings[0].peds[0].ties.cross, o.state.footings[0].peds[0].innerDropped], [true, 1], 'the same in a pedestal, which has its crossties on');
  // fewer bars than there were: the tie of one that is gone is said, not moved to another
  { const c = columns(), id = c.state.rc.elements[0].id; go(c, (tx) => tx.updateRc(id, { long: { nw: 5, nd: 5 }, ties: { inner: { k: 'list', w: [1, 3], d: [2] } } })); go(c, (tx) => tx.updateRc(id, { long: { nw: 3 } })); eq([c.state.rc.elements[0].ties.inner, c.state.rc.elements[0].innerDropped], [{ k: 'list', w: [1], d: [2] }, 1], 'fewer bars'); c.undo(); eq(c.state.rc.elements[0].ties.inner, { k: 'list', w: [1, 3], d: [2] }, 'undone'); }
  o = odd((q) => { Object.assign(q.rc.settings, { inner: 'all', grade: { name: ' A706\u0000\n<b>\u202e Gr 60 ', fy: 420 }, barStock: { '#4': ['a'], '*': [12000, 6000, 6000], '#99': [6000], '#5': [500] }, barCut: { kerf: 99, extra: 5 }, hookR: 1, hookO: 'one' }); });
  const s = o.state.rc.settings; eq([s.inner, s.barStock, s.barCut, s.hookR, s.hookO], [undefined, { '*': [6000, 12000] }, { kerf: 0, extra: 5, keep: 500 }, undefined, 'one'], 'settings: what reads stays'); eq(s.grade, { name: 'A706 <b> Gr 60', fy: 420 }, 'text cleaned'); ok(o.said.some((w) => /could not be read, whole or in part/.test(w) && /ψr/.test(w) && !/ψo/.test(w)), 'and the ones left out are named', o.said);
  for (const x of [null, 5, 'a', [], JSON.parse('{"__proto__":[6000]}'), { constructor: [6000] }, { '*': Array.from({ length: 9 }, (_, i) => 1000 + i) }]) { const c = cleanBarSettings({ barStock: x }); ok(x === null ? !c.bad.length : c.bad.length === 1, 'barStock ' + shape(x) + ' is not taken whole'); }
  eq(cleanBarSettings({ barCut: { kerf: 0, extra: 0, keep: 500 } }), { out: {}, bad: [] }, 'the usual cut is not written');
  says(() => go(columns(), (tx) => tx.setRcSettings({ barStock: { '*': [99999] } })), 'a length out of range'); says(() => go(columns(), (tx) => tx.setRcSettings({ hookR: 'x' })), 'a factor that is none'); { const c = columns(); go(c, (tx) => tx.setRcSettings({ grade: 'A' })); go(c, (tx) => tx.setRcSettings({ grade: '' })); ok(!('grade' in c.state.rc.settings), 'an empty name takes it away'); go(c, (tx) => tx.setRcSettings({ hookR: 'one' })); go(c, (tx) => tx.setRcSettings({ hookR: null, fc: 35 })); eq([c.state.rc.settings.hookR, c.state.rc.settings.fc], [undefined, 35], 'and null too'); }
  o = odd((q) => { q.barLists = [{ id: 'bl-7', no: 'x', at: '2026-02-31', rows: [rowOf('1'), rowOf('1'), rowOf('2', { L: -1 }), rowOf('3', { d: { Z: 1 } }), rowOf('4', { k: 'zz' }), null, rowOf(' 5'), rowOf('6', { n: 1.5 }), rowOf('7', { g: 'x\u0007y' })] }, { id: 'bl-7', no: 2, at: '2026-12-01', rows: [rowOf('8')] }, { rows: [] }, 5]; });
  eq(o.state.barLists.map((l) => [l.id, l.no, l.at, l.rows.map((r) => r.m)]), [['bl-7', 0, '', ['1', '7']], ['bl-1', 2, '2026-12-01', ['8']]], 'lists: what reads stays, and its marks stay taken'); ok(o.said.some((w) => /rows left out.*: 7/.test(w)) && o.said.some((w) => /left out: 2/.test(w)), 'and it is said', o.said); ok(!/[\u0007]/.test(o.toJSON()), 'no control characters');
  for (const x of ['a', {}, 7]) { const w = odd((q) => { q.barLists = x; }); ok(!w.state.barLists && w.said.length, 'barLists ' + shape(x) + ' is said'); }
  let newer = ''; try { open(JSON.stringify({ ...j, version: Md.VERSION_LAST + 1 })); } catch (e) { newer = e.message; } ok(newer, 'a file of a newer version is refused');
}
{ // a footing mirrored and one turned half round: the ties are counted from the other corner
  const inner = { k: 'list', w: [1], d: [1] }, f = Rb.cleanFooting({ ...foot(0), ...Rb.FOOTING_DEFAULTS, L: 2400, B: 2000, H: 500, x: 0, y: 0, top: 0, peds: [PED({ x: 100, y: 200, long: { ...Fr.PED_DEFAULTS.long, nw: 5, nd: 5 }, ties: { ...Fr.PED_DEFAULTS.ties, inner } })] }); ok(f.ok, 'a footing', f.error); const F = f.footing || f.f || f.out || f;
  const mir = Fr.mirrored(F).peds[0]; eq([mir.y, mir.ties.inner], [-200, { k: 'list', w: [1], d: [3] }], 'mirrored'); const twice = Fr.mirrored({ ...F, peds: [mir] }).peds[0]; eq(twice.ties.inner, F.peds[0].ties.inner, 'and back');
  const turned = { ...F, peds: [{ ...F.peds[0], x: -100, y: -200, ties: { ...F.peds[0].ties, inner: { k: 'list', w: [3], d: [3] } } }] }; eq(Fr.placesForm(turned), Fr.placesForm(F), 'the same footing turned half round has one mark'); ok(shape(Fr.placesForm({ ...F, peds: [mir] })) !== shape(Fr.placesForm(F)), 'the mirrored one is another');
  ok(!/crossties/.test(shape(Rb.footingProblems(F)).replace(/Turn the crossties on/g, '')), 'a pedestal has nothing to say of a choice that fits', Rb.footingProblems(F)); eq(It.flipInner({ k: 'rule' }, 5, 5, true, true), { k: 'rule' }, 'a rule is the same from any corner');
}
{ // what a row says
  const m = columns(); go(m, (tx) => { tx.setRcSettings({ grade: 'ASTM A706 Gr 60' }); tx.addFooting(foot(9000, { fy: 550, lap: { stock: 12000, len: 0 } })); }); const l = schedule(m.state), F = l.footRows, R = l.rcRows, ids = new Set([...m.state.footings, ...m.state.rc.elements].map((x) => x.id));
  ok([...F, ...R].every((r) => r.kind && Array.isArray(r.elements) && r.elements.length && r.elements.every((id) => ids.has(id)) && r.grade && r.sent === null), 'each row: kind, elements, grade, sent', [...F, ...R].find((r) => !r.kind || !r.elements?.length || !r.grade)); ok(F.every((r) => r.kind === 'footing') && new Set(R.map((r) => r.kind)).size === 2, 'kinds');
  ok(R.every((r) => r.grade === 'ASTM A706 Gr 60') && F.some((r) => /fy 550/.test(r.grade)) && F.every((r) => /^ASTM A706 Gr 60(, fy 550)?$|^fy 550$/.test(r.grade)), 'the name is of the fy of the settings only; a mark with two steels says both', F.map((r) => r.grade)); eq([Sc.steelName({ fy: 420 }), Sc.steelName({ fy: 420, grade: { name: 'A', fy: 420 } }, 550), Sc.steelName(null)], ['fy 420', 'fy 550', ''], 'without a name');
}
{ // who may, and two copies of a shop's project
  eq([...Ri.rightsNeeded([{ o: 'add', path: ['barLists'], id: 'bl-1', v: {} }])], ['issue'], 'sending a list is for who issues'); eq([...Ri.rightsNeeded([{ o: 'put', path: ['rc', 'settings', 'grade'], v: 'A' }])], ['detail'], 'the rest for who draws'); ok(Lv.SCHEMA >= 18, 'a program that does not know it is not let in');
  const m = columns(), a = new Md.Model(structuredClone(m.state)), b = new Md.Model(structuredClone(m.state)); go(a, (tx) => sent(tx)); go(b, (tx) => sent(tx, ['777'])); const p = Jo.joinPlan(m.state, a.state, b.state); eq(p.clashes.map((c) => [c.why, c.what.list]), [['twice', 'barLists']], 'two lists under one number: asked, never written over');
}
{ // the shop's server
  const { LiveClient, pack, unpack } = await load('live-client.js'), { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs'), settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 15)); }, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-bar2-')); let K = 0;
  const lines = new Map(), room = (text, dir) => { if (text) Store.make(dir, text, { by: 'Ana' }); const Q = new Room(new Store(dir), { send: (c, x) => lines.get(c)?.(x), all: (x, but) => { for (const [k, f] of lines) if (k !== but) f(x); }, drop: (c) => lines.get(c)?.drop?.() }); Q.open(); return Q; };
  const person = async (Q, name, rights) => { const w = { id: name.toLowerCase().padEnd(16, '0'), name, rights, phases: null }, m = new Md.Model(Md.starterState('x')), live = Lv.createLive(() => m), told = []; const transport = (h) => { const id = 'k' + ++K; let up = true; const f = (msg) => { const b = pack(msg); queueMicrotask(() => { if (up) h.message(b); }); }; f.drop = () => { if (!up) return; up = false; lines.delete(id); if (Q.conns.has(id)) Q.leave(id); h.close('gone', 1012); }; lines.set(id, f); queueMicrotask(() => h.open()); return { send: (b) => { if (!up) return; const x = unpack(b); if (x.t === 'hello') Q.join(id, w, x.b); else Q.message(id, x); }, close: () => f.drop() }; };
    const c = new LiveClient({ adapter: live, transport, name, proof: { t: 'x' } }); c.on('warn', (b) => told.push(b)); live.bind(c); c.connect(); await settle(); return { m, live, c, told }; };
  const m = columns(), Q = room(m.toJSON(), path.join(TMP, 'p')), boss = await person(Q, 'Ana', ['detail', 'issue', 'status', 'unlock', 'manage']), dan = await person(Q, 'Dan', ['detail']);
  for (const k of Object.keys(VALUES)) { go(boss.m, VALUES[k][0]); await settle(); const v = get(k, boss.m.state); eq([get(k, Q.model.state), get(k, dan.m.state)], [v, v], 'server: ' + k + ' reaches it and the other person'); }
  const n = Q.model.state.barLists.length; go(dan.m, (tx) => sent(tx, ['909'])); await settle(); eq([Q.model.state.barLists.length, dan.m.state.barLists.length], [n, n], 'who only draws cannot send a list'); ok(dan.told.length, 'and is told');
  ok(boss.live.hash() === Q.live.hash() && dan.live.hash() === Q.live.hash(), 'all three are the same'); boss.c.leave(); dan.c.leave(); const again = room(null, path.join(TMP, 'p')); eq(again.live.hash(), Q.live.hash(), 'and it starts with the same'); fs.rmSync(TMP, { recursive: true, force: true });
}
{ // every text there is a key for, in the three languages, and what the window says after each of its steps
  for (const l of ['en', 'es-MX', 'es-ES']) { const T = strings(l); for (const k of ['go', 'back', 'bars', 'bars-back'].map((x) => 'sgen.done.' + x).concat(Object.keys(strings('en')).filter((x) => x.startsWith('bar2.')), ['rule', 'each', 'list', 'hoops'].map((x) => 'bar2.k.' + x))) ok(T[k], l + ': ' + k); }
}
console.log('detailcraft bar2 record: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
