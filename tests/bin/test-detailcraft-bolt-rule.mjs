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
const [M, B, K, S, R, C, T, D, Mk, Fa, O, Sm, G, Ifc, In, Kn, L, W, Rb, Sw, Rm, Ki, V, Cd, Me] = await Promise.all(['model.js', 'build.js', 'conn-kinds.js', 'bolt-size.js', 'bolt-rule.js', 'bolt-change.js', 'bolt-text.js', 'dim-style.js', 'marks.js', 'fasteners.js', 'older-copy.js', 'sample.js', 'gen-make.js', 'ifc.js', 'ifc-import.js', 'gen-kinds.js', 'live.js', 'ifc/api.js', 'rebar.js', 'step-write.js', 'rmod-read.js', 'kiss.js', 'solidview.js', 'cmp-diff.js', 'cmp-merge.js'].map(load));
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
      const c = K.newOne(tx.s, { type: 'sheartab', beam, end: 'start', column: col, params }); if (old) delete c.params.boltStd; ids.push(tx.addConnection(c));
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
  // ---- the copy for 0.10 ----
  const old = O.olderModel(b.m, { built: bb, marks: Mk.markParts(bb) }), j = JSON.parse(old.model.toJSON({ refs: false })); ok(!old.why && !JSON.stringify(j).includes('boltStd') && j.version < M.VERSION_JOINTS, 'a copy for older builds', old.why || j.version); eq([lens(B.build(old.model.state)), old.bolts], [[50.8], 0], 'with the same lengths, as numbers');
}
// ---- typed by hand: kept, warned about, with the length that would do ----
{
  const s = tabs({ ...P, boltL: 35 }), b = B.build(s.m.state), say = b.problems.map((q) => q.text).join(' | '); eq(lens(b), [35], 'a typed length stays'); ok(/too short: 35 mm/.test(say) && /50\.8 mm \(2"\) would do/.test(say), 'and is warned about', say);
  const l = tabs({ ...P, boltL: 152.4 }), t2 = B.build(l.m.state).problems.map((q) => q.text).join(' | '); ok(/50\.8 mm \(2"\)/.test(t2), 'a thread that runs out too', t2);
  const o = tabs({ ...P, boltL: 35 }, true), p = C.planLengths(o.m.state, B.build(o.m.state)); eq([p.n, p.typed > 0], [0, true], 'the window leaves typed lengths');
}
// ---- metric, and a grade no standard was read for ----
{
  const m20 = tabs({ boltD: 20, grade: 'A325' }), b = B.build(m20.m.state), e = tabs({ boltD: 20, grade: '8.8' }), be = B.build(e.m.state);
  eq(lens(b), [S.boltLength({ d: 20, grade: 'A325', grip: b.bolts[0].grip }).length], 'M20'); ok(be.bolts.every((q) => !q.std) && lens(be)[0] === 50, 'an 8.8 bolt keeps the old rule', lens(be)); ok(R.ruleText(be.bolts).length === 1 && /8\.8/.test(R.ruleText(be.bolts)[0]), 'and the panel says so', R.ruleText(be.bolts));
}
// ---- how it is written ----
{
  const b = B.build(tabs(P).m.state), row = JSON.stringify(Mk.fastenerTable(b.bolts, { cols: [], bolt: 'marks.bolt', rod: 'marks.anchor-rod' })); ok(/2\\"/.test(row), 'the list of bolts has its inches', row);
  eq(T.boltLen({ d: 19.05, grade: 'A325', length: 57.15, std: 1, kind: 'BOLT' }), '57.2 (2 1/4")', 'in millimeters'); eq(T.boltLen({ d: 19.05, grade: 'A325', length: 55, kind: 'BOLT' }), '55', 'an older one as before'); eq(T.rowLen({ d: 19.05, l: 55, g: 'A325' }), '55', 'of a row too'); eq(T.rowLen({ d: 19.05, l: 57.15, g: 'A325' }), '57.2 (2 1/4")', 'of a row with inches');
  eq(D.withDims ? D.withDims({ units: 'ftin' }, () => T.boltLen({ d: 19.05, grade: 'A325', length: 57.15, std: 1, kind: 'BOLT' })) : '2 1/4"', '2 1/4"', 'in feet and inches');
}
// ---- every kind takes the setting, and an old one of it is not touched ----
for (const type of K.kindTypes()) { const p = K.newParams(type); ok(Object.hasOwn(p, 'boltStd') || type === 'own', type + ' has the setting'); }
{ const s = new M.Model(); const J0 = JSON.parse(Sm.sampleModel('x').toJSON()); for (const c of J0.connections) if (c.params.boltD) Object.assign(c.params, { boltD: 19.05, hole: 21 }); s.load(JSON.stringify(J0)); const b = B.build(s.state), p = C.planLengths(s.state, b); ok(p.n > 0 && p.rows.every((r) => r.from !== r.to && r.n > 0), 'the sample stays old until asked', JSON.stringify([p, b.bolts.slice(0, 2)]));
  const w = s.toJSON(); s.change('b', (tx) => C.applyLengths(tx, p)); const now = B.build(s.state); ok(!now.bolts.some((q) => q.std && !q.typed && S.boltFault(q)?.how === 'short'), 'none is short after'); ok(now.bolts.length === b.bolts.length && now.parts.length === b.parts.length, 'the same steel');
  eq(C.planLengths(s.state, now).n, 0, 'asked again: nothing'); s.undo(); ok(s.toJSON() === w || JSON.stringify(s.state.connections) === JSON.stringify(JSON.parse(w).connections), 'undone in one step'); }
// ---- IFC there and back, STEP and KISS ----
{
  const { m, id } = tabs(P), b = B.build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() }), api = new W.IfcAPI(); await api.Init();
  const text = Ifc.writeIfc(m.state, b, k, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), r = await In.importIfc(W, api, new TextEncoder().encode(text));
  eq([...new Set((r.state.bolts || []).map((q) => Math.round(q.length * 10) / 10))].concat(lens(B.build(r.state)).map((v) => Math.round(v * 10) / 10)).filter((v) => v !== 50.8), [], 'IFC there and back: the length'); ok(B.build(r.state).bolts.length === b.bolts.length, 'every bolt', B.build(r.state).bolts.length);
  ok(text.includes("'Bolt 19.05 x 50.8 (2\") A325'"), 'IFC names it with its inches', text.match(/'Bolt [^']*'/)?.[0]);
  const st = Sw.writeStep(b, k, { name: 'x', bolts: true }), f = Rm.readRefModel(st.data); eq(st.report.failed, [], 'STEP has every piece'); eq([f.n, f.bad.filter(Boolean).length], [st.report.solids + st.report.bolts, 0], 'and every solid is whole');
  const ks = Ki.kissFile(m.state, b, k, { metric: false }), txt = typeof ks === 'string' ? ks : ks.text || ks.data; ok(/2"|\b2\b/.test(txt), 'KISS'); const l = String(txt).split(/\r?\n/).filter((q) => /A325|HS/i.test(q)); ok(l.length > 0, 'KISS names the bolts', l[0]); if (process.env.SHOW) console.log(l.join('\n'));
  // ---- true sizes in the view ----
  const s = V.boltSolids(b.bolts[0]); ok(s.length === 4, 'head, shank, nut and washer', s.length); ok(V.boltSolids({ ...b.bolts[0], std: undefined }).length === 3, 'an older one as before');
}
// ---- version comparison and merge, live sharing ----
{
  const s = tabs(P, true, 2), copy = () => { const q = new M.Model(); q.load(s.m.toJSON()); return q; }, x = copy(), y = copy(), base = copy(), look = (m) => { const b = B.build(m.state); return { state: m.state, built: b, marks: Mk.markParts(b) }; };
  x.change('b', (tx) => tx.updateConnection(s.ids[0], { boltStd: 1 })); y.change('p', (tx) => tx.updateConnection(s.ids[1], { boltL: 60 }));
  const c = Cd.compareModels(look(base), look(x)); ok(c.rows.length > 0, 'compared: the bolts are told', c.rows.length); const r = Me.merge3(base.state, x.state, y.state); eq([r.asks.length, r.state.connections[0].params.boltStd, r.state.connections[1].params.boltL, r.state.connections[1].params.boltStd], [0, 1, 60, undefined], 'merged with what each did');
  const a = copy(), b = copy(), wire = [], la = L.createLive(() => a), lb = L.createLive(() => b); ok(L.SCHEMA >= 12, 'the live number'); a.change('b', (tx) => tx.updateConnection(s.ids[0], { boltStd: 1 })); L.putSteps(b.state, L.stepsBetween(base.state, a.state)); eq([b.state.connections[0].params.boltStd, b.state.connections[1].params.boltStd], [1, undefined], 'the other window has it'); void la; void lb; void wire;
}
// ---- a form: its loose bolts too; made before, they stay until asked ----
const TRUSS = { kind: 'truss', span: 9000, panels: '6' };
for (const [kind, raw] of Object.entries({ truss: TRUSS, 'truss with gussets': { ...TRUSS, joint: 'gusset', top: 'W8x31', bottom: 'W8x31', diag: 'L3x3x1/4', vert: 'L3x3x1/4', post: 'L3x3x1/4' }, portal: { kind: 'portal', bays: '2x5000', rb: '1', fly: '2', strut: 'W8x18' }, spiral: { kind: 'spiral', rise: 2400 } })) {
  const m = new M.Model(M.starterState()); let id; m.change('g', (tx) => { id = G.putGen(tx, { rec: raw, tr: I18n.t }).id; });
  const e = () => m.state.gens.find((g) => g.id === id), b = B.build(m.state); ok(e().boltStd === true, kind + ': its bolts follow the rule'); eq(C.planLengths(m.state, b).n, 0, kind + ': nothing to change'); ok(!b.problems.some((q) => /too short|thread/.test(q.text)), kind + ': no bolt is short', b.problems.map((q) => q.text).join().slice(0, 300));
  const file = JSON.parse(m.toJSON()); delete file.gens[0].boltStd; for (const c of file.connections) delete c.params.boltStd;
  const o = new M.Model(); o.load(JSON.stringify(file)); o.change('again', (tx) => G.putGen(tx, { id, rec: o.state.gens[0].rec, tr: I18n.t, keep: true })); ok(!o.state.gens[0].boltStd, kind + ': an older form made again stays old');
  const p = C.planLengths(o.state, B.build(o.state)); o.change('b', (tx) => C.applyLengths(tx, p)); const lost = G.genLosses(o.state, o.state.gens[0]); eq([lost.changed.length, lost.gone.length], [0, 0], kind + ': the form does not take the new lengths for changes by hand'); eq(C.planLengths(o.state, B.build(o.state)).n, 0, kind + ': and nothing is left');
  const L1 = lens(B.build(o.state)), L2 = lens(b); eq(L1, L2, kind + ': the same lengths as a new form');
}
// ---- washers that are really there: a plate washer over a long slot under the head ----
{
  const m = new M.Model(); let id; m.change('x', (tx) => { const col = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000] }), beam = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [5000, 0, 4000] }); id = tx.addConnection(K.newOne(tx.s, { type: 'endplate', beam, end: 'start', column: col, params: { ...P } })); });
  const bare = B.build(m.state).bolts.filter((q) => q.conn === id); m.change('s', (tx) => tx.updateConnection(id, { shKind: 3 })); const b = B.build(m.state).bolts.filter((q) => q.conn === id), pack = b[0].pack.head + b[0].pack.nut;
  ok(pack > 7, 'a plate washer', pack); eq(b[0].length, S.boltLength({ d: 19.05, grade: 'A325', grip: b[0].grip, pack }).length, 'is counted in the length'); ok(b[0].length > bare[0].length, 'which grows', [bare[0].length, b[0].length]);
  const h = Fa.hardwareOf(b[0]); ok(h.nuts === 1 && h.washers >= 1, 'and in the lists');
}
// ---- a stair ----
{
  const [Sg, Sj] = await Promise.all(['steelstair/stair-rec.js', 'steelstair/stair-joint-rec.js'].map(load)), d = Sg.defaults2('us-osha-1910');
  const m = new M.Model(M.starterState('s')); let id; m.change('s', (tx) => { id = tx.addStair({ ...d, shape: 'straight', storeys: [{ rise: 4200, flights: 2 }], width: 900, stringer: 'C12x20.7', x: 0, y: 0, tread: { ...d.tread, kind: 'grating', carry: 'bolt', riser: 'open' }, land: { ...d.land, deck: 'grating', beam: 'C8x11.5' }, joints: Sj.defaultJoints(), boltStd: true }); });
  const now = B.build(m.state), before = m.state.stairs[0].boltStd; m.change('o', (tx) => { tx.s.stairs[0] = Object.fromEntries(Object.entries(tx.s.stairs[0]).filter(([k]) => k !== 'boltStd')); }); const was = B.build(m.state), of = (b) => b.bolts.filter((q) => q.stair === id && q.kind === 'BOLT');
  eq(before, true, 'a new stair says it follows the rule'); ok(of(was).length > 0 && of(was).every((q) => !q.std) && of(now).length === of(was).length, 'the same bolts', of(was).length); const known = of(now).filter((q) => q.std); ok(known.length > 0 && known.every((q) => S.boltFault(q)?.how !== 'short'), 'by the rule none is short', known.length);
  const p = C.planLengths(m.state, was); eq(p.stairs, [id], 'the window has it'); m.change('b', (tx) => C.applyLengths(tx, p)); eq(of(B.build(m.state)).map((q) => q.length), of(now).map((q) => q.length), 'and gives the same');
}
// ---- the setting in the panel: the allowance goes away with the rule, and comes back ----
{ const hid = (p) => { const { m, id } = tabs({ ...P, ...p }), c = m.connection(id); return K.hidden(c, c.params, 'allowance', { c, m: () => null, member: () => null, s: m.state }); }; eq([hid({ boltStd: 1 }), hid({ boltStd: 0 }), hid({ boltStd: 1, grade: '8.8' })].map(Boolean), [true, false, false], 'the allowance is shown when it is used'); }
// ---- words in the three languages ----
for (const l of ['es-MX', 'es-ES']) { const S2 = strings(l), E = strings('en'); eq(Object.keys(E).filter((k) => /^bolt\.(menu|dlg|warn|note|help|param|older)|threads-in$/.test(k) && !S2[k]), [], l + ' has every text'); }
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
