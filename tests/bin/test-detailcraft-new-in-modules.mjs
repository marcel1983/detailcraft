#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-new-in-modules.mjs — what came with 0.17 (bars placed by hand, dapped ends, corbels, welds along plate edges, slots that run up and down) in the modules that did not know it: the
 * clash check, the concrete volume, two copies joined, what to issue again, the clouds of a revision, issue files and the copy for 0.10. Figures worked by hand; invented models only.
 *   node bin/test-detailcraft-new-in-modules.mjs
 */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, Md, load } = K;
const [Cm, Cr, Cv, Tw, Mg, Sh, Df, Ol, Bf, If, Dw, Rn, Rv, Mk, Bu] = await Promise.all(['clash-mesh.js', 'clash-run.js', 'concrete-volume.js', 'cmp-twins.js', 'cmp-merge.js', 'cmp-shop.js', 'cmp-diff.js', 'older-copy.js', 'bcf-from.js', 'ifc.js', 'drawings.js', 'cmp-renumber.js', 'rc/volume.js', 'marks.js', 'build.js'].map(load));
const go = (m, fn) => { let r; m.change('x', (tx) => { r = fn(tx); }); return r; }, copy = (x) => structuredClone(x), open = (s) => { const m = new Md.Model(); m.load(JSON.stringify({ ...copy(s), format: 'detailcraft', version: Md.VERSION_LAST })); return m; };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`), full = (state) => { const built = Bu.build(state), marks = Mk.markParts(built, {}); marks.footingMark = Mk.markFootings(state.footings, {}); return { state, built, marks, model: { state } }; };
const BAR = (o, x = [1, 0, 0]) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o, x, y: [0, 1, 0] } });

/** A beam 6000 x 400 x 700 with an end cut 200 long to 400 deep, a column 400 x 400 x 3000 with a corbel 300 out, 500 deep at the column and 300 at its tip. */
function concrete(place = true) {
  const m = new Md.Model(Md.emptyState('New')), id = {};
  go(m, (tx) => {
    id.b = tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], w: 400, h: 700 }); id.c = tx.addRc({ kind: 'column', x: 0, y: 9000, z0: 0, z1: 3000, w: 400, d: 400 });
    tx.s.dappedEnds = [{ id: 'de1', name: 'D1', units: 'si', h: 700, dn: 400, ln: 200 }]; tx.s.corbels = [{ id: 'cb1', name: 'C1', h: 500, h1: 300, proj: 300 }];
    if (place) { tx.placeDetail('dap', 'de1', { el: id.b, end: 'start' }); tx.placeDetail('corbel', 'cb1', { el: id.c, face: 0, z: 2000 }); }
  });
  return { m: open(JSON.parse(m.toJSON())), id };
}
{ // the volume: the beam loses 0.2 · 0.4 · 0.3 = 0.024, the corbel is 0.3 · 0.4 · (0.5 + 0.3) / 2 = 0.048
  const a = concrete(false).m, b = concrete().m, v = (m) => { const F = full(m.state); return Cv.concreteVolumes(m.state, F.built, F.marks); };
  near(v(a).total, 2.16, 'a beam and a column'); near(v(b).rows.find((r) => r.kind === 'beam').net, 1.656, 'the beam without its notch'); near(v(b).rows.find((r) => r.kind === 'column').net, 0.528, 'the column with its corbel, without the pad');
  const m = b, F = full(m.state), was = Cv.concreteVolumes(m.state, F.built, F.marks).total, now = { ...m.state, dappedEnds: [] }; near(Cv.concreteVolumes(now, F.built, F.marks).total - was, 0.024, 'the answer kept is not that of other ends');
  near(Rv.volumeOf([Rv.prism({ o: [5, 5, 5], u: [0, 1, 0], v: [0, 0, 1], w: [1, 0, 0], width: 10, pts: [[0, 0], [30, 0], [0, 40]] })]), 6000, 'a prism on three corners');
}
{ // the clash check
  const { m, id } = concrete(); go(m, (tx) => {
    id.r = tx.addPlaced(BAR([20000, 0, 100])); id.far = tx.addPlaced({ ...BAR([20000, 900, 100]), phase: 2 });
    tx.addMember({ type: 'beam', profile: 'W8X31', start: [20500, -1000, 100], end: [20500, 500, 100] });   // through the bar
    tx.addMember({ type: 'beam', profile: 'W8X31', start: [350, 8000, 1700], end: [350, 10000, 1700] });   // through the corbel, clear of the column
    tx.addMember({ type: 'beam', profile: 'W8X31', start: [60, -1000, 2450], end: [60, 1000, 2450] });   // in the notch, clear of the beam
  });
  const F = full(m.state), P = Cm.ourPieces(m.state, F.built, { marks: F.marks }), of = (k) => P.list.find((p) => p.key === k), size = (k) => of(k)?.size.map(Math.round);
  eq(size('rc' + id.b), [6000, 400, 700, 1656e6], 'the beam with its notch'); eq(size('rccorbel' + id.c + ':cb1').slice(0, 3), [300, 400, 510], 'the corbel with its pad'); eq(of('hand' + id.r + ':0')?.ref, { kind: 'rchand', id: id.r }, 'the bar placed by hand, to be picked');
  const seed = If.guidSeed(m.state); ok(of('hand' + id.r + ':0').guid === If.guidFor(seed + 'hand' + id.r + ':0'), 'under the number it has in an IFC file');
  ok(!Cm.ourPieces(m.state, F.built, { marks: F.marks, phases: new Set([1]) }).list.some((p) => p.key.startsWith('hand' + id.far)), 'a phase that is left out');
  const R = (rules) => Cr.runNow({ state: m.state, built: F.built, marks: F.marks, rules }).items.map((x) => [x.a.key, x.b.key].find((k) => !k.startsWith('part'))), rule = (a, b) => ({ id: 'x', kind: 'touch', a, b, gap: 1 });
  eq(R([rule('steel', 'concrete')]), ['rccorbel' + id.c + ':cb1'], 'steel through a corbel, and none in the notch'); eq(R([rule('rebar', 'steel')]).filter((k) => k.startsWith('hand')), ['hand' + id.r + ':0'], 'steel through a bar placed by hand'); eq(R([{ ...rule('concrete', 'concrete'), gap: 0 }]), [], 'a corbel is one with its column');
  // the state of such a clash goes along when a number is changed; an issue finds its piece
  const s = { ...m.state, clashBook: [{ id: 'q', rule: 'x', a: 'hand' + id.r + ':0', b: 'rccorbel' + id.c + ':cb1', state: 'open' }] }, n = Rn.renumber(s, new Map([[id.r, 'b77'], [id.c, 'r88']])).clashBook[0]; eq([n.a, n.b], ['handb77:0', 'rccorbelr88:cb1'], 'numbers changed in the clash book');
  const ids = Bf.idsOf(m, F.built), g = (k) => ids.refOf(If.guidFor(seed + k))?.ref; eq([g('hand' + id.r + ':0'), g('rccorbel' + id.c + ':cb1')], [{ kind: 'rchand', id: id.r }, { kind: 'rc', id: id.c }], 'an issue file says which piece');
}
{ // two people place the same corbel
  const { m, id } = concrete(), S0 = copy(m.state), by = (n, face = 1) => { const x = open(S0); go(x, (tx) => { tx.s.corbels = [...tx.s.corbels, (({ host, ...c }) => ({ ...c, id: 'cb' + n, name: 'New' }))(tx.s.corbels[0])]; tx.placeDetail('corbel', 'cb' + n, { el: id.c, face, z: 1500 }); }); return x.state; };
  const joined = (a, b) => Mg.merge3(S0, Tw.asOne(S0, a, b, Tw.twins(S0, a, b), (k) => k + '9').state, b).state.corbels.length; eq([joined(by(2), by(3)), joined(by(2), by(3, 2))], [2, 3], 'the same is one, another is another');
}
{ // a weld along an edge: what to issue again, and its cloud
  const m = new Md.Model(Md.emptyState('Edge')), id = {}; go(m, (tx) => { tx.setSheetSetup({ sheetGen: 3 }); id.b = tx.addMember({ type: 'beam', profile: 'W12X26', start: [0, 0, 3000], end: [4000, 0, 3000] }); id.p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [1000, 0, 3160], end: [1500, 0, 3160], attach: id.b }); });
  const A = full(copy(m.state)), draw = (F) => Dw.drawingSet(F.state, F.built, F.marks, { model: 'Edge', date: '2026-01-02' }).sheets.find((s) => s.kind === 'assembly'), one = draw(A); go(m, (tx) => { id.e = tx.addEdgeWeld({ on: id.p, edge: 0, from: 0, length: 0, size: 6 }); });
  const B = full(copy(m.state)), Q = Sh.reissue(Df.compareModels(A, B), A, B); eq([Q.sheets.map((x) => [x.id, x.state]), Q.lists], [[[one.id, 'changed']], ['welds']], 'the drawing of the assembly and the weld list'); eq(Sh.reissue(Df.compareModels(B, B), B, B).sheets, [], 'nothing when nothing changed');
  const issue = (F, s) => ({ ...F.state, issues: [{ sheet: s.id, number: s.number, rev: '0', date: '2026-01-02', note: '', hash: s.hash, parts: { ...s.prints, ...s.says } }] }), was = issue(A, one), now = full({ ...copy(m.state), issues: was.issues }), two = draw(now);
  ok(two.hash !== one.hash && two.clouds.some((c) => c.key === 'weld:' + id.e), 'a cloud round the new weld', JSON.stringify(two.clouds.map((c) => c.key))); eq(Sh.sinceIssue(now)[0].state, 'changed', 'and it says that it changed since');
  const again = full(issue(B, draw(B))); eq([draw(again).clouds.length, Sh.sinceIssue(again)[0].state], [0, 'same'], 'issued with it: the same'); go(m, (tx) => tx.updateEdgeWeld(id.e, { size: 8 })); const third = full({ ...copy(m.state), issues: again.state.issues }); eq([draw(third).clouds.map((c) => c.key), Sh.sinceIssue(third)[0].state], [['weld:' + id.e], 'changed'], 'another size: a cloud round it alone');
}
{ // bars and corbels change the bending list
  const { m, id } = concrete(), A = full(copy(m.state)), lists = (fn) => { const x = open(A.state); go(x, fn); const B = full(x.state); return Sh.reissue(Df.compareModels(A, B), A, B).lists; };
  eq(lists((tx) => tx.addPlaced(BAR([0, 0, 0]))), ['rebar'], 'a bar placed by hand'); eq(lists((tx) => tx.placeDetail('corbel', 'cb1', { el: id.c, face: 2, z: 2000 })), ['rebar'], 'a corbel on another face');
}
{ // the copy for 0.10: refused when it would be another structure, and then said how many
  const older = (fn) => { const m = new Md.Model(Md.emptyState('Older')); go(m, fn); const F = full(m.state), r = Ol.olderModel(m, F); return r.why || JSON.parse(r.model.toJSON()); }, PL = { type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [1000, 0, 0] };
  const n = (x) => (typeof x === 'string' && /placed by hand/.test(x) ? Number(/has (\d+)/.exec(x)[1]) : x); eq(n(older((tx) => { tx.addPlaced(BAR([0, 0, 0])); tx.addEdgeWeld({ on: tx.addMember(PL), edge: 0, from: 0, length: 0, size: 6 }); })), 2, 'a bar and an edge weld');
  { const { m } = concrete(), r = Ol.olderModel(m, full(m.state)); eq(n(r.why), 2, 'a dapped end and a corbel'); } { const { m } = concrete(false), r = Ol.olderModel(m, full(m.state)); ok(!r.why && JSON.parse(r.model.toJSON()).version < Md.VERSION_HAND && m.state.dappedEnds.length === 1, 'calculations alone stay behind', r.why); }
  const k = older((tx) => { const p = tx.addMember(PL); tx.addBolt({ head: [500, 0, 10], axis: [0, 0, -1], d: 20, length: 50, on: p }); }); ok(k.version < Md.VERSION_HAND && k.bolts.length === 1 && !k.bolts[0].on, 'a bolt that goes with a plate stays, by itself', JSON.stringify(k).slice(0, 200));
}
{ // slots that run up and down: a build that does not know them says so
  const m = new Md.Model(Md.emptyState('Slots')), c = go(m, (tx) => { const col = tx.addMember({ type: 'column', profile: 'W10X49', start: [0, 0, 0], end: [0, 0, 4000] }), beam = tx.addMember({ type: 'beam', profile: 'W12X26', start: [0, 0, 3000], end: [4000, 0, 3000] }); return tx.addConnection({ type: 'sheartab', column: col, beam, end: 'start' }); }), v = () => JSON.parse(m.toJSON()).version;
  go(m, (tx) => tx.updateConnection(c, { slot: 40 })); ok(v() < Md.VERSION_HAND, 'level slots as before', v()); go(m, (tx) => tx.updateConnection(c, { slotUp: 1 })); eq(v(), Md.VERSION_HAND, 'the version that an older build refuses'); ok(/up and down/.test(Ol.olderModel(m, full(m.state)).why || ''), 'and no copy for 0.10');
}
{ // a bolt that goes with a plate and is in no hole goes on the truck with it
  const { boltHomes } = await load('prod-part.js'), { piecesOf } = await load('prod-state.js'), m = new Md.Model(Md.emptyState('Bolt')), p = go(m, (tx) => { const q = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [1000, 0, 0] }); tx.addBolt({ head: [500, 0, 10], axis: [0, 0, -1], d: 20, length: 50, on: q }); tx.addBolt({ head: [500, 5000, 10], axis: [0, 0, -1], d: 20, length: 50 }); return q; }), F = full(m.state), H = boltHomes(m.state, F.built, piecesOf(m.state, F.built, F.marks));
  eq([[...H.of.values()], H.none], [[p], 1], 'the bolt of the plate, and one of nobody');
}
{ // the numbers of the site details on a plan full of words and signs: each detail keeps one at least, as on a large sheet, and none is on a sign (the side of a plate) — the signs' own check is in test-detailcraft-says-side.mjs
  const { sheetModels } = await import('../lib/sheet-models.mjs'), models = await sheetModels(load);
  for (const [name, paper] of [['shed', 'A3'], ['shed, tapered', 'A4']]) {
    const m = models[name]; m.change('s', (tx) => tx.setSheetSetup({ sheetGen: 2, says: ['tos', 'side'] })); const F = full(m.state), got = (paper) => [...new Set(Dw.drawingSet(m.state, F.built, F.marks, { date: '2026-01-02', paper }).sheets.filter((s) => s.kind === 'plan').flatMap((s) => s.items.filter((q) => q.k === 'text' && q.ref).map((q) => q.s)))].sort();
    const all = got('A1'); ok(all.length > 5, name + ': numbers on the plans', all.length); eq(got(paper), all, name + ' ' + paper + ': the same details have their number');
  }
}
K.done('new-in-modules');
