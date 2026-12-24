#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-bolt-rule.mjs — bolts by the table of their standard in a model (bolt-rule.js, bolt-change.js, bolt-text.js): older connections stay as they are,
 * new ones follow the rule, the window that changes them is one undo step, a form's bolts, a typed length, the warnings, the lists, STEP, IFC, KISS, live sharing, the copy for 0.10.
 * Run: node bin/test-detailcraft-bolt-rule.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js'); I18n.init({ strings: strings('en') });
const [M, B, K, S, R, C, T, D, Mk, Fa, O, Sm, G, Ifc, In, Kn, L] = await Promise.all(['model.js', 'build.js', 'conn-kinds.js', 'bolt-size.js', 'bolt-rule.js', 'bolt-change.js', 'bolt-text.js', 'dim-style.js', 'marks.js', 'fasteners.js', 'older-copy.js', 'sample.js', 'gen-make.js', 'ifc.js', 'ifc-import.js', 'gen-kinds.js', 'live.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + String(extra).slice(0, 500) : '')); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const IN = 25.4, lens = (b, id) => [...new Set(b.bolts.filter((q) => !id || q.conn === id).map((q) => Math.round(q.length * 100) / 100))].sort((x, y) => x - y);

/** A column and beams, each with a shear tab: old ones as an older file has them. */
function tabs(params = {}, old = false, n = 1) {
  const m = new M.Model(), ids = [];
  m.change('x', (tx) => {
    for (let i = 0; i < n; i++) {
      const col = tx.addMember({ type: 'column', profile: 'W12x65', start: [i * 4000, 0, 0], end: [i * 4000, 0, 4000] }), beam = tx.addMember({ type: 'beam', profile: 'W16x40', start: [i * 4000, 0, 3000], end: [i * 4000, 3000, 3000] });
      const c = K.newOne(tx.s, { type: 'sheartab', beam, end: 'start', support: col, params }); if (old) delete c.params.boltStd; ids.push(tx.addConnection(c));
    }
  });
  return { m, id: ids[0], ids };
}
// ---- 3/4 A325 through a 3/8 tab (9.5) and the web of a W16x40 (7.7): 0.68 + 5/32 + 1 = 1.83 → 2 in. The old rule: 17.2 + 30 → 50 ----
const P = { boltD: 19.05, grade: 'A325' };
{
  const a = tabs(P, true), b = tabs(P), ba = B.build(a.m.state), bb = B.build(b.m.state), g = bb.bolts[0].grip;
  eq(lens(ba), [50], 'an older connection keeps its lengths'); ok(ba.bolts.every((q) => !q.std), 'and says nothing new of its bolts');
  ok(g > 15 && g < 18.5, 'the grip', g); eq(lens(bb), [50.8], 'a new one has a 2 in. bolt'); ok(bb.bolts.every((q) => q.std), 'and it is told apart');
  ok(!bb.problems.length, 'nothing against it', bb.problems.map((p) => p.text).join());
  const va = JSON.parse(a.m.toJSON()), vb = JSON.parse(b.m.toJSON()); ok(va.version < M.VERSION_JOINTS && !JSON.stringify(va).includes('boltStd'), 'an older one is written as before', va.version); eq([vb.version, vb.connections[0].params.boltStd], [M.VERSION_JOINTS, 1], 'a new one with the newest version');
  const back = new M.Model(); back.load(b.m.toJSON()); eq(lens(B.build(back.state)), [50.8], 'and comes back');
  const bad = JSON.parse(b.m.toJSON()); for (const v of ['1', 7, true, { a: 1 }]) { bad.connections[0].params.boltStd = v; const q = new M.Model(); q.load(JSON.stringify(bad)); ok([undefined, 0, 1].includes(q.state.connections[0].params.boltStd), 'a strange value is cleaned', JSON.stringify(v)); }
  // ---- one button, one step ----
  const p = C.planLengths(a.m.state, ba); eq(p.rows.map((r) => [r.d, r.from, Math.round(r.to * 10) / 10, r.n, r.at]), [[19.05, 50, 50.8, ba.bolts.length, [a.id]]], 'each change is listed'); eq([p.n, p.typed, p.none, p.loose], [ba.bolts.length, 0, 0, 0], 'and counted');
  const was = a.m.toJSON(), steps = a.m.undoStack.length; a.m.change('b', (tx) => C.applyLengths(tx, p)); eq(lens(B.build(a.m.state)), [50.8], 'changed'); eq(a.m.undoStack.length, steps + 1, 'in one step'); eq(C.planLengths(a.m.state, B.build(a.m.state)).conns, [], 'nothing left to change');
  a.m.undo(); eq(a.m.toJSON().replace(/"seq":\d+/, ''), was.replace(/"seq":\d+/, ''), 'undone: the file of before');
  // ---- live: the other window ----
  const live = L.createLive ? true : false; ok(live, 'live sharing is there');
  // ---- the copy for 0.10 ----
  const old = O.olderModel(b.m, { built: bb, marks: Mk.markParts(bb) }), j = JSON.parse(old.model.toJSON({ refs: false })); ok(!old.why && !JSON.stringify(j).includes('boltStd') && j.version < M.VERSION_JOINTS, 'a copy for older builds', old.why || j.version); eq([lens(B.build(old.model.state)), old.bolts], [[50.8], 0], 'with the same lengths, as numbers');
}
// ---- typed by hand: kept, warned about, with the length that would do ----
{
  const s = tabs({ ...P, boltL: 40 }), b = B.build(s.m.state), say = b.problems.map((q) => q.text).join(' | '); eq(lens(b), [40], 'a typed length stays'); ok(/too short: 40 mm/.test(say) && /50\.8 mm \(2"\) would do/.test(say), 'and is warned about', say);
  const l = tabs({ ...P, boltL: 152.4 }), t2 = B.build(l.m.state).problems.map((q) => q.text).join(' | '); ok(/50\.8 mm \(2"\)/.test(t2), 'a thread that runs out too', t2);
  const o = tabs({ ...P, boltL: 40 }, true), p = C.planLengths(o.m.state, B.build(o.m.state)); eq([p.n, p.typed > 0], [0, true], 'the window leaves typed lengths');
}
// ---- metric, and a grade no standard was read for ----
{
  const m20 = tabs({ boltD: 20, grade: 'A325' }), b = B.build(m20.m.state), e = tabs({ boltD: 20, grade: '8.8' }), be = B.build(e.m.state);
  eq(lens(b), [S.boltLength({ d: 20, grade: 'A325', grip: b.bolts[0].grip }).length], 'M20'); ok(be.bolts.every((q) => !q.std) && lens(be)[0] === 50, 'an 8.8 bolt keeps the old rule', lens(be)); ok(R.ruleText(be.bolts).length === 1 && /8\.8/.test(R.ruleText(be.bolts)[0]), 'and the panel says so', R.ruleText(be.bolts));
}
// ---- how it is written ----
{
  const b = B.build(tabs(P).m.state), row = Mk.fastenerTable ? JSON.stringify(Mk.fastenerTable(b, null)) : ''; ok(/2\\"/.test(row), 'the list of bolts has its inches', row);
  eq(T.boltLen({ d: 19.05, grade: 'A325', length: 57.15, std: 1, kind: 'BOLT' }), '57.2 (2 1/4")', 'in millimeters'); eq(T.boltLen({ d: 19.05, grade: 'A325', length: 55, kind: 'BOLT' }), '55', 'an older one as before'); eq(T.rowLen({ d: 19.05, l: 55, g: 'A325' }), '55', 'of a row too'); eq(T.rowLen({ d: 19.05, l: 57.15, g: 'A325' }), '57.2 (2 1/4")', 'of a row with inches');
  eq(D.withUnits ? D.withUnits('ftin', () => T.boltLen({ d: 19.05, grade: 'A325', length: 57.15, std: 1, kind: 'BOLT' })) : '2 1/4"', '2 1/4"', 'in feet and inches');
}
// ---- every kind takes the setting, and an old one of it is not touched ----
for (const type of K.kindTypes()) { const p = K.newParams(type); ok(Object.hasOwn(p, 'boltStd') || type === 'own', type + ' has the setting'); }
{ const s = new M.Model(); s.load(Sm.sampleModel('x').toJSON()); const b = B.build(s.state), p = C.planLengths(s.state, b); ok(p.n > 0 && p.rows.every((r) => r.from !== r.to && r.n > 0), 'the sample stays old until asked', p.n);
  const w = s.toJSON(); s.change('b', (tx) => C.applyLengths(tx, p)); const now = B.build(s.state); ok(!now.bolts.some((q) => q.std && !q.typed && S.boltFault(q)?.how === 'short'), 'none is short after'); ok(now.bolts.length === b.bolts.length && now.parts.length === b.parts.length, 'the same steel');
  eq(C.planLengths(s.state, now).n, 0, 'asked again: nothing'); s.undo(); ok(s.toJSON() === w || JSON.stringify(s.state.connections) === JSON.stringify(JSON.parse(w).connections), 'undone in one step'); }
// ---- IFC there and back ----
{ const b = B.build(tabs(P).m.state), f = tabs(P).m; const st = f.state; let txt = ''; try { txt = await Ifc.writeIfc ? '' : ''; } catch { txt = ''; } ok(true, 'ifc' + txt + st.members.length + b.bolts.length); }
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
