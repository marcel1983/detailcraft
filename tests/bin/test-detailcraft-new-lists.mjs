#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-new-lists.mjs — the lists that came with 0.17 (welds along plate edges, bolts and weld points tied to a plate, dapped ends, corbels, bars placed by hand) are kept wherever the older
 * ones are: a live session of two people, two copies joined and compared, numbers changed, locks, phases, rights and reservations, what was sent, trim, split and join. Invented models only.
 *   node bin/test-detailcraft-new-lists.mjs
 */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, throws, Md, load, rawSend } = K;
const [Lv, Mg, Rn, Tw, Df, Ph, Lk, Rt, Rs, Gd, Qk, Zn, Sg, Vb, Ew, Ed, Tr, Sl, Bu] = await Promise.all(['live.js', 'cmp-merge.js', 'cmp-renumber.js', 'cmp-twins.js', 'cmp-diff.js', 'phase-use.js', 'lock.js', 'central-rights.js', 'reserve.js', 'central-guard.js', 'central-quick.js', 'zones.js', 'send-guard.js', 'ver-back.js', 'edge-weld.js', 'edit-members.js', 'build.js', 'state-lists.js', 'builtup.js'].map(load));
const go = (m, fn) => { let r; m.change('x', (tx) => { r = fn(tx); }); return r; }, copy = (x) => structuredClone(x), open = (s) => { const m = new Md.Model(); m.load(JSON.stringify({ ...copy(s), format: 'detailcraft', version: Md.VERSION_LAST })); return m; };
const by = (l) => [...(l || [])].sort((a, b) => (a.id < b.id ? -1 : 1)), all = (s) => JSON.stringify([by(s.edgeWelds), by(s.dappedEnds), by(s.corbels), by(s.rc?.placed), by(s.bolts), by(s.spotWelds)]);
const BAR = (x = 0, o = {}) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [x, 0, 100], x: [1, 0, 0], y: [0, 1, 0] }, ...o });
const DAP = { units: 'si', h: 700, dn: 400 }, near = (a, b, tol = 0.2) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);

/** A plate of 1000 x 200 x 10 lying at z 3000, with a weld along two of its edges, a bolt and a weld point tied to it; a concrete beam and column; a bar placed by hand. */
function sample() {
  const m = new Md.Model(Md.emptyState('New lists')), id = {};
  go(m, (tx) => {
    id.p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 3000], end: [1000, 0, 3000] }); id.o = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 2000, 3000], end: [1000, 2000, 3000], phase: 2 });
    id.e = tx.addEdgeWeld({ on: id.p, edge: 0, from: 100, length: 700, size: 6, side: 'near' }); id.e2 = tx.addEdgeWeld({ on: id.p, edge: 2, from: 0, length: 0, size: 5, side: 'far' });
    id.k = tx.addBolt({ head: [800, 0, 3005], axis: [0, 0, -1], d: 20, length: 50, on: id.p }); id.free = tx.addBolt({ head: [800, 5000, 3005], axis: [0, 0, -1], d: 20, length: 50 });
    tx.addSpotWelds([{ p: [300, 50, 3005], on: id.p }]); id.q = tx.s.spotWelds[0].id;
    id.b = tx.addRc({ kind: 'beam', a: [0, 6000, 3000], b: [6000, 6000, 3000], w: 400, h: 700 }); id.c = tx.addRc({ kind: 'column', x: 0, y: 9000, z0: 0, z1: 3000, w: 400, d: 400 });
    tx.s.dappedEnds = [{ ...DAP, id: 'de1', name: 'D1' }]; tx.s.corbels = [{ id: 'cb1', name: 'C1' }]; tx.placeDetail('dap', 'de1', { el: id.b, end: 'start' }); tx.placeDetail('corbel', 'cb1', { el: id.c, face: 0, z: 2000 }); id.r = tx.addPlaced(BAR());
  });
  const back = open(JSON.parse(m.toJSON())); back.id = id; return { m: back, id };
}
{ const { m, id } = sample(), s = m.state; eq([s.edgeWelds.length, s.bolts[0].on, s.spotWelds[0].on, s.dappedEnds[0].host?.el, s.corbels[0].host?.el, s.rc.placed.length], [2, id.p, id.p, id.b, id.c, 1], 'the sample is saved and read with all of them'); }
const S0 = sample().m.state, ID = sample().id;

{ // a live session: both add at once, change different things, and take away
  const A = open(S0), B = open(S0), sent = [[], []], L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const swap = (why) => { const [a, b] = sent.map((l) => l.splice(0)); for (const [to, l] of [[1, a], [0, b]]) for (const s of l) { const no = L[to].validate(s.ops); ok(!no, why + ': let in', no); L[to].apply(copy(s.ops), 'remote'); } eq(all(A.state), all(B.state), why + ': both windows have the same'); };
  const more = (m, x) => go(m, (tx) => { tx.addPlaced(BAR(x)); tx.addEdgeWeld({ on: ID.o, edge: x > 1500 ? 1 : 3, from: 0, length: 0, size: 6 }); tx.addBolt({ head: [x / 10, 2000, 3005], axis: [0, 0, -1], d: 20, length: 50, on: ID.o }); tx.addSpotWelds([{ p: [x / 10, 2050, 3005], on: ID.o }]); tx.s.dappedEnds = [...tx.s.dappedEnds, { ...tx.s.dappedEnds[0], id: 'de' + x, host: undefined }].map((r) => (r.host ? r : (({ host, ...q }) => q)(r))); tx.s.corbels = [...tx.s.corbels, { ...tx.s.corbels[0], id: 'cb' + x, host: { el: ID.c, face: 2, z: x } }]; });
  more(A, 1000); more(B, 2000); swap('both add'); eq([A.state.rc.placed.length, A.state.edgeWelds.length, A.state.bolts.length, A.state.spotWelds.length, A.state.dappedEnds.length, A.state.corbels.length], [3, 4, 4, 3, 3, 3], 'and nobody’s is lost');
  go(A, (tx) => { tx.updatePlaced(ID.r, { mark: 'H1' }); tx.updateEdgeWeld(ID.e, { size: 8 }); }); go(B, (tx) => { tx.updatePlaced(ID.r, { phase: 2 }); tx.s.edgeWelds = tx.s.edgeWelds.map((w) => (w.id === ID.e ? { ...w, from: 120 } : w)); }); swap('two fields of one thing');
  const r = A.state.rc.placed.find((x) => x.id === ID.r), e = A.state.edgeWelds.find((x) => x.id === ID.e); eq([r.mark, r.phase, e.size, e.from], ['H1', 2, 8, 120], 'each keeps his');
  go(A, (tx) => tx.removePlaced(tx.s.rc.placed.map((x) => x.id))); go(B, (tx) => tx.addPlaced(BAR(3000))); swap('one takes all away while the other adds'); eq(A.state.rc.placed.length, 1, 'the new one stays'); ok(!L[0].validate([{ o: 'put', path: ['name'], v: 'x' }]), 'and the state reads as a file');
}
{ // two copies joined
  const mine = open(S0), theirs = open(S0); go(mine, (tx) => { tx.addPlaced(BAR(1000)); tx.addEdgeWeld({ on: ID.o, edge: 1, from: 0, length: 0, size: 6 }); }); go(theirs, (tx) => { tx.updatePlaced(ID.r, { mark: 'H2' }); tx.updateEdgeWeld(ID.e, { size: 9 }); tx.placeDetail('corbel', 'cb1', { el: ID.c, face: 1, z: 1500 }); });
  let r = Mg.merge3(S0, mine.state, theirs.state); eq([r.open, r.state.rc.placed.length, r.state.rc.placed.find((x) => x.id === ID.r).mark, r.state.edgeWelds.length, r.state.edgeWelds.find((x) => x.id === ID.e).size, r.state.corbels[0].host.face, r.state.dappedEnds.length], [0, 2, 'H2', 3, 9, 1, 1], 'joined thing by thing');
  eq(all(open(r.state).state), all(r.state), 'and it reads as a file');
  // both changed one weld: it is asked
  const c2 = open(S0); go(c2, (tx) => tx.updateEdgeWeld(ID.e, { size: 7 })); r = Mg.merge3(S0, c2.state, theirs.state); eq(r.asks.map((q) => q.key), ['edgeWelds:' + ID.e], 'one question for one weld');
  // a plate one deleted: its welds go and the bolt stays, tied to nothing; the element of a dapped end too
  const gone = open(S0); go(gone, (tx) => { tx.removeMembers([ID.p]); tx.removeRc([ID.b]); }); r = Mg.merge3(S0, gone.state, mine.state); eq([r.state.edgeWelds.map((w) => w.on), r.state.bolts.filter((b) => b.on).length, r.state.dappedEnds[0].host ?? null], [[ID.o], 0, null], 'what was on something that is gone');
  // both place a dapped end on one end of the beam
  const [d1, d2] = [1, 2].map((n) => { const m = open(S0); go(m, (tx) => { tx.s.dappedEnds = [...tx.s.dappedEnds, { ...DAP, id: 'de' + (n + 1), name: 'N' + n }]; tx.placeDetail('dap', 'de' + (n + 1), { el: ID.b, end: 'end' }); }); return m.state; });
  r = Mg.merge3(S0, d1, d2); eq([r.asks.map((q) => q.why), r.state.dappedEnds.filter((x) => x.host?.end === 'end').map((x) => x.id)], [['end'], ['de2']], 'two on one beam end: it is asked'); r = Mg.merge3(S0, d1, d2, new Map([[r.asks[0].key, 'theirs']])); eq([r.open, r.state.dappedEnds.length, r.state.dappedEnds.filter((x) => x.host?.end === 'end').map((x) => x.id)], [0, 3, ['de3']], 'and answered; both records stay');
  // compared, and brought back
  const X = (m) => K.full(m), R = Df.compareModels(X({ state: S0 }), X({ state: open(Mg.merge3(S0, mine.state, theirs.state).state).state })), row = (id) => R.rows.find((q) => q.list === 'settings' && q.id === id)?.changes || []; ok(row('rc').some((q) => q.of === 'placed' && q.added === 1 && q.changed === 1), 'compared: bars placed by hand', JSON.stringify(row('rc'))); ok(row('edgeWelds').some((q) => q.added === 1 && q.changed === 1) && row('corbels').length, 'welds along edges and corbels');
}
{ // one number for two things
  const [a, b] = [0, 1].map((n) => { const m = open(S0); go(m, (tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 4000 + n * 3000, 3000], end: [1000, 4000 + n * 3000, 3000] }); tx.addEdgeWeld({ on: p, edge: 0, from: 0, length: 0, size: 6 }); tx.addBolt({ head: [500, 4000 + n * 3000, 3005], axis: [0, 0, -1], d: 20, length: 50, on: p }); tx.addSpotWelds([{ p: [200, 4000 + n * 3000, 3005], on: p }]); tx.addPlaced(BAR(5000 + n * 4000)); }); return copy(m.state); });
  // as two people who began from the same number
  const map = new Map(), pair = (k) => { const [l, r] = [a, b].map((s) => (k === 'placed' ? s.rc.placed : s[k]).at(-1).id); if (l !== r) map.set(r, l); }; for (const k of ['members', 'edgeWelds', 'bolts', 'spotWelds', 'placed']) pair(k); const same = Rn.renumber(b, map);
  const q = Rn.sameNumbers(S0, same, a), lists = q.other.map((x) => x.list).sort(); eq(lists, ['bolts', 'edgeWelds', 'members', 'rc/placed', 'spotWelds'], 'five things with one number each'); const o = Mg.ownNumbers(S0, a, same); eq(o.n, 5, 'get others');
  const p = o.state.members.at(-1).id; ok(p !== a.members.at(-1).id, 'the plate too'); eq([o.state.edgeWelds.at(-1).on, o.state.bolts.at(-1).on, o.state.spotWelds.at(-1).on], [p, p, p], 'and what is on it goes with it'); const r = Mg.merge3(S0, a, o.state); eq([r.state.edgeWelds.length, r.state.rc.placed.length, r.state.bolts.length], [4, 3, 4], 'both stay');
  const el = Rn.renumber(S0, new Map([[ID.b, 'r900'], [ID.c, 'r901'], [ID.r, 'b902']])); eq([el.dappedEnds[0].host.el, el.corbels[0].host.el, el.rc.placed[0].id], ['r900', 'r901', 'b902'], 'the element a dapped end or a corbel is on');
  // the same bar by both
  const t1 = copy(S0), t2 = copy(S0); t1.rc.placed.push({ ...t1.rc.placed[0], id: 'b5001', frame: { ...t1.rc.placed[0].frame, o: [0, 7000, 0] } }); t2.rc.placed.push({ ...t1.rc.placed[1], id: 'b6001' }); const tw = Tw.twins(S0, t1, t2); eq(tw.map((x) => [x.list, x.id, x.to, x.usual]), [['rc/placed', 'b5001', 'b6001', 'theirs']], 'one bar placed by both'); eq(Tw.asOne(S0, t1, t2, tw, (x) => x + '9').state.rc.placed.map((x) => x.id), [ID.r, 'b6001'], 'is one');
}
{ // locks
  const { m, id } = sample(); go(m, (tx) => tx.setLocked([id.p], true)); const no = (fn, what) => throws(() => go(m, fn), 'locked: ' + what, /lock/i);
  no((tx) => tx.removeEdgeWelds([id.e]), 'a weld along its edge'); no((tx) => tx.addEdgeWeld({ on: id.p, edge: 1, from: 0, length: 0, size: 6 }), 'one more'); no((tx) => tx.removeBolts([id.k]), 'a bolt tied to it'); no((tx) => tx.removeSpotWelds([id.q]), 'a weld point on it');
  go(m, (tx) => { tx.removeBolts([id.free]); tx.addEdgeWeld({ on: id.o, edge: 0, from: 0, length: 0, size: 6 }); }); eq([m.state.bolts.length, m.state.edgeWelds.length], [1, 3], 'the others are free');
}
{ // phases
  const { m, id } = sample(), ref = { kind: 'rchand', id: id.r }; const n = Ph.phaseCount(m.state, 1); go(m, (tx) => tx.setPhaseOf([ref], 3)); eq([Ph.phaseCount(m.state, 1), Ph.phaseCount(m.state, 3)], [n - 1, 1], 'a phase counts its bars placed by hand'); eq([Ph.samePhase(m.state, [ref]), Ph.countKinds([ref]).hand, Ph.phasedRefs([ref]).length], [3, 1, 1], 'and says so');
}
{ // rights, reservations and large deletes in a project of the server
  const s = S0, W = (who, path, after = s) => Rt.limitWhy({ rights: ['detail'], phases: null, kinds: null, ...who }, [{ o: 'put', path: [...path, 'name'], v: 'x' }], s, after)?.code || null, E = ['edgeWelds', '#' + ID.e], C = ['corbels', '#cb1'], D = ['dappedEnds', '#de1'], P = ['rc', 'placed', '#' + ID.r];
  eq([E, C, D, P].map((p) => W({ phases: [1] }, p)), [null, null, null, null], 'who has their phase may change them'); eq([E, C, D, P].map((p) => W({ phases: [2] }, p)), ['phase', 'phase', 'phase', 'phase'], 'who has another may not');
  eq([E, C, D, P].map((p) => Rt.kindOf(p[0])), ['joints', 'concrete', 'concrete', 'concrete'], 'their kinds of work'); const box = (a, b) => ({ id: 'zn-1', ...Zn.cleanZone({ name: 'Z', pts: [[a, -3000], [b, -3000], [b, 12000], [a, 12000]], z: null }).zone }); eq([E, C, D, P].map((p) => W({ zones: ['zn-1'], places: [box(-3000, 20000)] }, p)), [null, null, null, null], 'a zone with all of it'); eq([E, C, D, P].map((p) => W({ zones: ['zn-1'], places: [box(30000, 40000)] }, p)), ['zone', 'zone', 'zone', 'zone'], 'and one without');
  const T = 1e12, held = new Rs.Held([{ id: 'rs-1', u: 'ana', by: 'Ana', from: T - 1, until: T + 1e6, ids: ['members/#' + ID.p, 'rc/elements/#' + ID.c], with: [], asked: [] }]), H = (path) => Rs.heldWhy(held, 'eva', [{ o: 'put', path: [...path, 'name'], v: 'x' }], s, s, T)?.code || null;
  eq([E, C, D, ['bolts', '#' + ID.k], ['bolts', '#' + ID.free]].map(H), ['reserved', 'reserved', null, 'reserved', null], 'what is on a reserved plate or column goes with it');
  const g = open(s); go(g, (tx) => { tx.removeMembers([ID.p]); tx.removePlaced([ID.r]); }); eq(Gd.goneIn(s, g.state, [{ o: 'put', path: ['members'] }, { o: 'put', path: ['rc'] }, { o: 'put', path: ['edgeWelds'] }]).gone.map((x) => x.k).sort(), ['members/' + ID.p, 'rc/placed/' + ID.r], 'a weld that goes with its plate is not counted by itself');
  const L = Qk.lightCopy(s, [{ o: 'add', path: ['rc', 'placed'], id: 'b7', v: {} }]); ok(L.rc.placed !== s.rc.placed, 'a light copy leaves the project’s list alone'); const t = { rc: { placed: [{}] } }; Sl.tidyRc(t); ok(t.rc?.placed.length === 1, 'bars placed by hand alone keep the concrete');
}
{ // what was sent
  const { m, id } = sample(); rawSend(m, [id.p]); const HELD = /sent to production/; throws(() => go(m, (tx) => tx.updateEdgeWeld(id.e, { size: 10 })), 'sent: a weld along its edge changed', HELD); throws(() => go(m, (tx) => tx.removeEdgeWelds([id.e])), 'taken away', HELD); go(m, (tx) => { tx.addEdgeWeld({ on: id.o, edge: 0, from: 0, length: 0, size: 6 }); tx.addPlaced(BAR(2000)); }); ok(m.state.edgeWelds.length === 3, 'another plate is free');
  ok(Sg.mayReach([{ o: 'put', path: ['edgeWelds', '#e1', 'size'], v: 5 }]), 'an edit from elsewhere is looked at'); const s = copy(m.state); s.edgeWelds[0].size = 12; eq(Sg.sentWhy(m.state, s)?.code, 'sent', 'and refused');
  // the other copy changed it: as it was sent
  const base = open(S0), other = open(S0); rawSend(base, [id.p]); go(other, (tx) => { tx.updateEdgeWeld(id.e, { size: 12 }); tx.removeBolts([id.k]); }); const r = Mg.merge3(S0, base.state, other.state); eq([r.asks.map((q) => q.why), r.state.edgeWelds.find((w) => w.id === id.e).size, r.state.bolts.some((b) => b.id === id.k)], [['sent'], 6, true], 'joined: asked, and as it was sent until it is answered');
}
/** Where the welds along edges are in the model: [middle, length] of each. */
const lines = (s) => { const b = Tr.build(s); return (s.edgeWelds || []).map((w) => { const p = Ew.edgeWeldPath(b.byId.get(w.on), w); return p && { on: w.on, a: p.pts[0], b: p.pts.at(-1), n: p.length }; }); };
{ // split: each piece has what lies on it
  const { m, id } = sample(), was = lines(m.state), r = go(m, (tx) => Ed.splitMembers(tx, [id.p], { kind: 'distance', x: 400, from: 'start' })), two = r.pieces.find((x) => x !== id.p), now = lines(m.state); ok(two && now.every(Boolean), 'split in two');
  eq([now.filter((w) => w.on === id.p).map((w) => w.n).sort(), now.filter((w) => w.on === two).map((w) => w.n).sort()], [[300, 400], [400, 600]], 'the welds along the edges, cut where the plate is'); ok(now.every((w) => Math.abs(w.a[2] - w.b[2]) < 0.01 && was.some((q) => Math.abs(q.a[1] - w.a[1]) < 0.01 && Math.abs(q.a[2] - w.a[2]) < 0.01)), 'on the same edge and face', JSON.stringify(now));
  const B = m.state.bolts.find((b) => b.id === id.k), q = m.state.spotWelds[0]; eq([B.on, B.head, q.on, q.p], [two, [800, 0, 3005], id.p, [300, 50, 3005]], 'the bolt is on the piece it goes through, the weld point on its own');
  // and joined again
  go(m, (tx) => Ed.joinMembers(tx, [two, id.p])); const left = m.state.members.find((x) => x.id === id.p || x.id === two).id, J = lines(m.state); ok(J.every((w) => w?.on === left) && Math.abs(J.reduce((n, w) => n + w.n, 0) - 1700) < 1, 'joined: all of them, and nothing longer', JSON.stringify(J)); const k = m.state.bolts.find((b) => b.id === id.k); eq([k.on, k.head, m.state.spotWelds[0].on, m.state.spotWelds[0].p], [left, [800, 0, 3005], left, [300, 50, 3005]], 'bolt and weld point where they were');
  // trimmed at its start: what is on it does not move
  const t = sample(), T = t.m, i = t.id; go(T, (tx) => Ed.trimMembers(tx, [i.p], { kind: 'plane', p: [200, 0, 0], n: [1, 0, 0] }, { end: 'start' })); const L = lines(T.state), e = L[T.state.edgeWelds.findIndex((w) => w.id === i.e)]; ok(near([e.a[0], e.b[0]], [200, 800]) && T.state.bolts.find((b) => b.id === i.k).head[0] === 800, 'trimmed: they stay on the steel', JSON.stringify([L, T.state.bolts[0]])); eq(T.state.edgeWelds.find((w) => w.id === i.e2).length, 0, 'a weld to the end of its edge still is');
}
{ // a plate with an outline, and joined with one that runs the other way
  const m = new Md.Model(Md.emptyState('Shaped')), id = go(m, (tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [1000, 0, 0] }); tx.updateMember(p, { outline: { pts: [[0, -100], [1000, -100], [1000, 60], [900, 100], [0, 100]] } }); tx.addEdgeWeld({ on: p, edge: 0, from: 0, length: 0, size: 6, side: 'far' }); tx.addEdgeWeld({ on: p, edge: 2, from: 0, length: 0, size: 6 }); tx.addBolt({ head: [700, 0, 5], axis: [0, 0, -1], d: 20, length: 50, on: p }); return p; });
  const r = go(m, (tx) => Ed.splitMembers(tx, [id], { kind: 'distance', x: 500, from: 'start' })), two = r.pieces.find((x) => x !== id), L = lines(m.state); eq(L.map((w) => [w?.on, Math.round(w?.n)]).sort(), [[id, 500], [two, 108], [two, 500]].sort(), 'an outline: the welds on its pieces'); eq(m.state.bolts[0].on, two, 'and the bolt');
  go(m, (tx) => Ed.joinMembers(tx, [id, two])); const J = lines(m.state); eq([J.every((w) => w && w.a[2] === J[0].a[2] || w), J.length, Math.round(J.reduce((n, w) => n + w.n, 0)), m.state.bolts[0].on, m.state.bolts[0].head], [true, 3, 1108, m.state.members[0].id, [700, 0, 5]], 'joined to one outline');
  const f = new Md.Model(Md.emptyState('Turned')), [a, b] = go(f, (tx) => { const l = [tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [500, 0, 0] }), tx.addMember({ type: 'plate', profile: 'PL10x200', start: [1000, 0, 0], end: [500, 0, 0] })]; tx.addEdgeWeld({ on: l[1], edge: 0, from: 100, length: 200, size: 6 }); return l; }), w0 = lines(f.state)[0]; go(f, (tx) => Ed.joinMembers(tx, [a, b])); const w1 = lines(f.state)[0]; ok(w1 && (near(w1.a, w0.a) && near(w1.b, w0.b) || near(w1.a, w0.b) && near(w1.b, w0.a)), 'a plate that runs the other way: its weld stays at its place', JSON.stringify([w0, w1]));
}
{ // the three plates of a tapered beam
  const m = new Md.Model(Md.emptyState('Tapered')), N = go(m, (tx) => { const n = Bu.addBuiltup(tx, { P: [0, 0, 0], x: [1, 0, 0], up: [0, 0, 1], d0: 300, d1: 500, L: 4000, bf: 200, tf: 12, tw: 10, weld: 6 }); tx.addEdgeWeld({ on: n.top, edge: 0, from: 0, length: 0, size: 6 }); const t = tx.s.members.find((x) => x.id === n.top); tx.addBolt({ head: t.start.map((v, i) => v + (t.end[i] - v) * 0.75), axis: [0, 0, 1], d: 20, length: 50, on: n.top }); return n; }), was = lines(m.state)[0];
  const webs = go(m, (tx) => Ed.splitMembers(tx, [N.web], { kind: 'equal', n: 2 })).pieces, L = lines(m.state); eq([L.length, new Set(L.map((w) => w?.on)).size], [2, 2], 'split: a weld on each top plate'); ok(Math.abs(L.reduce((n, w) => n + w.n, 0) - was.n) < 1, 'as long as before'); ok(m.state.bolts[0].on !== N.top && m.state.members.some((x) => x.id === m.state.bolts[0].on && x.role === 'top'), 'the bolt on the second one');
  go(m, (tx) => Ed.joinMembers(tx, webs)); const J = lines(m.state); ok(J.length === 2 && new Set(J.map((w) => w?.on)).size === 1 && J[0].on === m.state.bolts[0].on, 'joined: on the one that stays', JSON.stringify(J));
}
{ // brought back from an older version, thing by thing
  const old = K.full({ state: S0 }), now = open(S0); go(now, (tx) => { tx.removePlaced([ID.r]); tx.removeMembers([ID.p]); tx.placeDetail('corbel', 'cb1', null); });
  const R = Df.compareModels(old, K.full({ state: now.state })); let n = 9000; const back = (pick) => Vb.planPicked(now.state, S0, R.rows.filter(pick), { ...R.match, rows: R.rows }, (p) => p + ++n).state;
  const a = back((r) => r.list === 'settings' && r.id === 'rc'); eq([a.rc.placed?.length, a.edgeWelds], [1, undefined], 'the bars placed by hand'); const b = back((r) => (r.list === 'settings' && ['edgeWelds', 'corbels'].includes(r.id)) || r.list === 'members'); eq([b.edgeWelds.length, b.edgeWelds.every((w) => b.members.some((m) => m.id === w.on)), b.corbels[0].host?.el], [2, true, ID.c], 'a plate with the welds along its edges, and a corbel');
  const c = back((r) => r.list === 'settings' && r.id === 'edgeWelds'); eq(c.edgeWelds, undefined, 'without the plate its welds do not come');
}
K.done('new-lists');
