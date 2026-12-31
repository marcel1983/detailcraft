#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-late-view.mjs — the window with large models, without a screen: the checks that come after the picture (late-checks.js, constructability.js, congestion-ui.js) give the
 * same answers as before and never a half one; the parts, bolts and hole plugs in sight (view-batch.js, view-zones.js) are the right ones and are picked as they were; problems by
 * the thousand are grouped and none is lost in silence; a file with more connections than older programs keep says so, and what does not fit is told.
 *   node bin/test-detailcraft-late-view.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; return n(s, c); }`));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), THREE = await import('three');
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, Mk, C, L, Cg, Cu, V, Z, Old, P] = [...await Promise.all(['model.js', 'build.js', 'marks.js', 'constructability.js', 'late-checks.js', 'congestion.js', 'congestion-ui.js', 'view-batch.js', 'view-zones.js', 'older-copy.js'].map(load)), await import(pathToFileURL(path.join(ROOT, 'public_html/assets/js/problems.js')).href)];
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ': ' + JSON.stringify(x) : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);

/** Bays of one frame: columns with base plates, beams on them, so many joints are equal; one bay is turned. */
function frame(bays) {
  const m = new M.Model(M.starterState('Bays'));
  m.change('frame', (tx) => {
    for (let i = 0; i < bays; i++) for (const turned of i ? [false] : [false, true]) {
      const x = i * 9000 + (turned ? 200000 : 0), to = turned ? [x + 4000, 3000, 3800] : [x + 5000, 0, 3800];
      const c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [x, 0, 0], end: [x, 0, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [x, 0, 3800], end: to });
      tx.addConnection({ type: 'baseplate', column: c }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { tp: 12 } });
    }
  });
  return m;
}

// ---- 1. the check whether it can be built, in steps ----
{
  const m = frame(6), b = B.build(m.state), whole = C.constructability(m.state, b), cache = new Map();
  const all = (g) => { let n = 0; for (;;) { const r = g.next(); if (r.done) return [r.value, n]; n++; } };
  const [list, steps] = all(C.constructSteps(m.state, b, { cache }));
  same(list, whole, 'step by step: the same list'); ok(steps > m.state.connections.length, 'it stops after each joint', steps); ok(whole.length > 0, 'and there is something to say');
  ok(cache.get('joints').size < m.state.connections.length / 2, 'equal joints are worked out once', [cache.get('joints').size, m.state.connections.length]);
  same(new Set(whole.map((p) => p.about[0].id)).size, new Set(list.map((p) => p.about[0].id)).size, 'each with its own name');
  // each on its own, with nothing kept: the answer that was used again is the one worked out in place
  for (const c of m.state.connections) { const one = { ...b, bolts: b.bolts.filter((q) => q.conn === c.id), welds: b.welds.filter((w) => w.conn === c.id) }, of = (l) => l.filter((p) => p.code !== 'cons.weld' && p.about[0]?.id === c.id); same(of(C.constructability(m.state, one)), of(whole), 'joint ' + c.id); }
  // left in the middle, taken up after an edit
  const half = new Map(), run = C.constructSteps(m.state, b, { cache: half }); for (let i = 0; i < 6; i++) run.next();
  m.change('move', (tx) => tx.updateMember(m.state.members[3].id, { profile: 'W21x68' })); const b2 = B.build(m.state);
  same(all(C.constructSteps(m.state, b2, { cache: half }))[0], C.constructability(m.state, b2), 'after an edit in the middle: as from nothing'); same(all(C.constructSteps(m.state, b2, { cache }))[0], C.constructability(m.state, b2), 'and with all the answers from before the edit');
}

// ---- 2. the queue of late checks: whole lists only ----
{
  let clock = 0, next = null; const got = [], states = [], errors = [];
  const Q = L.lateChecks({ slice: 10, now: () => clock, wait: (f) => { next = f; return () => { next = null; }; }, onState: (b) => states.push(b), onError: (id) => errors.push(id) });
  const slow = (id, n) => ({ id, run: function* () { for (let i = 0; i < n; i++) { clock += 6; yield; } return [id]; }, done: (l) => got.push(l[0]) }), turn = () => { const f = next; next = null; f?.(); };
  Q.start([slow('a', 5), { id: 'bad', run: () => { throw new Error('x'); }, done: () => got.push('bad') }, slow('b', 3)]);
  ok(Q.busy() && !got.length && states.join() === 'true', 'it says so at once, and shows nothing yet'); turn(); ok(!got.length && Q.busy(), 'one turn is a few milliseconds: no half list');
  Q.start([slow('a', 5), slow('b', 3)]); let ended = 0; Q.whenDone().then(() => ended++); for (let i = 0; i < 20 && next; i++) turn(); await 0; await 0;
  same([got, Q.busy(), states, ended], [['a', 'b'], false, [true, false], 1], 'an edit starts it again; each list once, whole');
  Q.start([slow('a', 5), { id: 'bad', run: () => { throw new Error('x'); }, done: () => got.push('bad') }, slow('b', 3)]); Q.settle(); same([got, Q.busy(), errors, next], [['a', 'b', 'a', 'b'], false, ['bad'], null], 'asked for at once: all that is left is done; one that fails stops no other');
}

{ // an edit while a turn is waiting: that turn goes, and the wait is for the new picture; and a check that fails is told, with an empty list
  let waits = [], dropped = 0; const Q = L.lateChecks({ now: () => 0, wait: (f, first) => { const w = { f, first }; waits.push(w); return () => { dropped++; waits = waits.filter((x) => x !== w); }; } });
  const one = () => [{ id: 'a', run: function* () { yield; yield; return []; }, done: () => {} }]; Q.start(one()); Q.start(one()); same([waits.length, waits[0].first, dropped], [1, true, 1], 'one turn waits, for the picture of the last edit');
  const { lateProblems } = await load('late-problems.js'), said = {}, none = { problems: () => [], problemSteps: () => [] }, set = (k) => (l, how) => { said[k] = l; if (how) said.how = how; }, err = console.error; console.error = () => {};
  const ST = { ...Object.fromEntries(['prodUi', 'nestUi', 'erection', 'foundation', 'corbel', 'framing', 'autopilot', 'congestion'].map((k) => [k, none])), corbel: { problems: () => { if (ST.bad) throw new Error('x'); return [{ id: 'c' }]; } }, model: { state: {} }, failSet: set('fail'), cbSet: set('cb'), consSet: set('cons') };
  const N = lateProblems({ ST, renderReport: () => {}, rcProblems: () => [], dcInterfaces: () => ({ problems: [] }), constructSteps: function* () { yield; return [1]; } });
  N.start(); await N.whenDone(); same([said.cb.length, said.fail.length, said.cons], [1, 0, [1]], 'all went well: nothing said of it'); ST.bad = true; N.start(); await N.whenDone(); console.error = err;
  same([said.cb, said.fail.map((p) => [p.msg.vars.check, p.acceptable]), said.cons], [[], [['Corbel checks', false]], [1]], 'one that fails: its old list goes, and it is said to be not checked'); same(said.how, { failed: true }, 'and what was accepted of it stays'); ST.bad = false; N.start(); await N.whenDone(); same([said.cb.length, said.fail], [1, []], 'and the word goes when it works again');
}

// ---- 3. congestion kept by the footing's own values ----
{
  const m = new M.Model(M.starterState('Footings')); m.change('f', (tx) => { for (let i = 0; i < 4; i++) { const id = tx.addFooting({ x: i * 4000, y: 0, L: 1500, B: 1500, H: 500, top: 0 }); if (i < 3) tx.updateFooting(id, { mat: { ...m.state.footings[i].mat, bar: '#8', sx: 70, sy: 70 } }); } });
  const plain = () => m.state.footings.flatMap((f) => Cg.congestionProblems(Cg.congestion(f, { aggregate: 0, vibrator: 0 }), { id: f.id, label: 'F' + f.id, t: (k, v) => k + JSON.stringify(v) }));
  const U = Cu.mountCongestion({ getModel: () => m, label: (id) => 'F' + id }), bare = (l) => l.map(({ text, ...p }) => p);
  same(bare(U.problems()), bare(plain()), 'the same problems, each with its own footing'); m.change('one', (tx) => tx.updateFooting(m.state.footings[0].id, { L: 1800 })); same(bare(U.problems()), bare(plain()), 'and after an edit');
}

// ---- 4. the parts in sight ----
{
  const eye = new THREE.PerspectiveCamera(45, 1.5, 0.1, 5000), look = (p, to) => { eye.position.set(...p); eye.lookAt(...to); eye.updateMatrixWorld(); eye.updateProjectionMatrix(); };
  const make = (T) => { const box = new THREE.BoxGeometry(1, 1, 1), rod = new THREE.BoxGeometry(0.2, 0.2, 4), bm = new T(200, 100, 200, new THREE.MeshBasicMaterial()), g = [bm.addGeometry(box), bm.addGeometry(rod)], at = []; for (let i = 0; i < 100; i++) { const id = bm.addInstance(g[i % 2]), p = new THREE.Vector3((i % 10) * 3, Math.floor(i / 10) * 3, (i % 3) * 2); bm.setMatrixAt(id, new THREE.Matrix4().makeTranslation(p)); at.push(p); } return Object.assign(bm, { at }); };
  const a = make(V.PieceBatch), b = make(THREE.BatchedMesh), twin = a.pickedTwin(new THREE.MeshBasicMaterial()), draw = (many, t = a, mark = 0, clip = null) => { const has = { has: () => many }, mat = Object.assign(new THREE.MeshBasicMaterial(), { clippingPlanes: clip }); a.fill(t, mark, { extensions: has, localClippingEnabled: !!clip, domElement: { clientHeight: 800 } }, eye, mat); return [...t._indirectTexture.image.data.slice(0, t.inSight)].sort((x, y) => x - y); };
  look([13, 13, 60], [13, 13, 0]); ok(draw(true).length === 100 && draw(false).length === 100, 'all in sight'); same(a.runs.map((r) => r.n), [50, 50], 'equal ones in one order each'); same(a._multiDrawCount, 0, 'and not a second time by the library');
  const glass = (one) => { a.fill(a, 0, { extensions: { has: () => false }, localClippingEnabled: false, domElement: { clientHeight: 800 } }, eye, Object.assign(new THREE.MeshBasicMaterial(), { transparent: true, forceSinglePass: one })); return [a.runs.length, a._multiDrawCount]; }; same([glass(true), glass(false)], [[2, 0], [0, 100]], 'see-through in one turn: equal ones in one order too; in two turns, the library');
  look([1, 1, 8], [1, 1, 0]); const F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)), box = new THREE.Box3(); let lost = 0; const seen = draw(false); a.at.forEach((p, i) => { box.setFromCenterAndSize(p, i % 2 ? new THREE.Vector3(0.2, 0.2, 4) : new THREE.Vector3(1, 1, 1)); if (F.intersectsBox(box) && !seen.includes(i)) lost++; });
  ok(seen.length < 40 && !lost, 'near: only those in sight, none of them missing', [seen.length, lost]); same(draw(true), seen, 'the same ones with many orders at once');
  const cut = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -10)]; look([13, 13, 60], [13, 13, 0]); ok(draw(false, a, 0, cut).every((i) => a.at[i].x > 7), 'none that is all behind the section plane');
  a.setPicked(7, true); a.setPicked(8, true); same([draw(false).length, draw(false, twin, 1), twin.visible], [98, [7, 8], true], 'picked ones are drawn by the twin only'); a.setPicked(7, false); a.setPicked(8, false); ok(!twin.visible && draw(false).length === 100, 'and go back');
  look([13, 13, 4000], [13, 13, 0]); ok(draw(false).length < 100, 'too small to be seen: not drawn');
  look([13, 11, 30], [13, 13, 0]); const ray = new THREE.Raycaster(); let hits = 0, other = 0; for (let i = 0; i < 900; i++) { const x = (i % 30) / 15 - 0.97, y = Math.floor(i / 30) / 15 - 0.97; ray.setFromCamera(new THREE.Vector2(x, y), eye); const h = [a, b].map((q) => ray.intersectObject(q, false).map((k) => [k.batchId, Math.round(k.distance * 1e6)])); hits += h[0].length; if (JSON.stringify(h[0]) !== JSON.stringify(h[1])) other++; }
  ok(hits > 10 && !other, 'picked as the library picks', [hits, other]);

  // what the card holds: it gets a list only when its version goes up, as the library sends it, and before that it holds nothing of use
  const card = (t) => { const c = { v: 0, data: null }, pic = t._indirectTexture; return () => { if (pic.version !== c.v) { c.v = pic.version; c.data = pic.image.data.slice(); } return c.data ? [...c.data.slice(0, t.inSight)] : null; }; };
  for (const many of [false, true]) {
    const one = new V.PieceBatch(4, 100, 200, new THREE.MeshBasicMaterial()), g = one.addGeometry(new THREE.BoxGeometry(1, 1, 1)); one.setMatrixAt(one.addInstance(g), new THREE.Matrix4()); const tw = one.pickedTwin(new THREE.MeshBasicMaterial()), sent = card(one), sentTw = card(tw);
    const fill = (t, mark) => one.fill(t, mark, { extensions: { has: () => many }, localClippingEnabled: false, domElement: { clientHeight: 800 } }, eye, new THREE.MeshBasicMaterial()); look([1, 1, 8], [0, 0, 0]);
    fill(one, 0); same([one.inSight, sent()], [1, [0]], 'the only part of its color: its number is on the card, many orders ' + many); one.setPicked(0, true); fill(tw, 1); same([tw.inSight, sentTw()], [1, [0]], 'and the first part when it is picked, many orders ' + many);
    const v = one._indirectTexture.version; one.setPicked(0, false); fill(one, 0); fill(one, 0); same(one._indirectTexture.version, v, 'not sent again when nothing changed');
  }

  // the plugs of the holes: all of a model at once, from the values of a Map as the view gives them, and every change on the card whatever is sent before a frame draws it
  {
    const root = new THREE.Group(), rec = (x, n) => ({ holes: Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeTranslation(x, i * 60, 0)) }), parts = new Map(Array.from({ length: 12 }, (_, i) => [i, rec(i * 100, 8)])), R = [...parts.values()];
    const plugs = new Z.PlugZones({ root, cell: 1e6, full: new THREE.BoxGeometry(1, 1, 1), plain: new THREE.BoxGeometry(1, 1, 1), material: new THREE.MeshBasicMaterial() }); plugs.addAll(parts.values()); plugs.send();
    const cell = () => [...plugs.cells.values()][0], gpu = new Map(); same([plugs.cells.size, cell()?.mesh.count, R.every((r) => r.plugs?.length === 8)], [1, 96, true], 'every hole has its plug when a model is opened');
    const frame = () => { const a = cell().mesh.instanceMatrix, had = gpu.get(a); if (!had) gpu.set(a, { v: a.version, d: a.array.slice() }); else if (had.v !== a.version) { if (!a.updateRanges.length) had.d.set(a.array); else { for (const { start, count } of a.updateRanges) had.d.set(a.array.subarray(start, start + count), start); a.clearUpdateRanges(); } had.v = a.version; } const d = gpu.get(a).d; let wrong = 0; for (let i = 0; i < cell().mesh.count * 16; i++) if (d[i] !== a.array[i]) wrong++; return wrong; };
    const turn = (l, on) => { for (const r of l) plugs.show(r, on); plugs.send(); }; same(frame(), 0, 'the first frame');
    turn(R.slice(0, 1), false); same(frame(), 0, 'a few changes'); turn(R.slice(0, 11), false); same(frame(), 0, 'many changes'); turn(R.slice(0, 11), true); turn(R.slice(11), false); same(frame(), 0, 'many put back and a few cut before the frame');
    turn(R.slice(11), true); turn(R.slice(0, 10), false); turn(R.slice(0, 1), true); same(frame(), 0, 'a few, many, a few'); for (let i = 0; i < 40; i++) turn(R.slice(i % 12, i % 12 + 1), i % 2 > 0); ok(cell().mesh.instanceMatrix.updateRanges.length <= 64, 'a cell that is not drawn does not pile up what it has to send', cell().mesh.instanceMatrix.updateRanges.length); same(frame(), 0, 'and is right when it is drawn');
    plugs.remove(R[3]); turn(R.slice(4, 5), true); plugs.add(rec(50, 200)); plugs.send(); turn(R.slice(0, 1), true); same(frame(), 0, 'after an edit that needs more room');
  }

  // bolts by zones
  const bolts = Array.from({ length: 600 }, (_, i) => ({ head: [(i % 30) * 2000, Math.floor(i / 30) * 2000, 0], axis: [0, 0, 1], d: 20, length: 60 })), pick = [], root = new THREE.Group(), full = new THREE.CylinderGeometry(0.5, 0.5, 1, 12), plain = Z.plainBar();
  const place = (q, k) => k.makeScale(q.d, q.length, q.d).setPosition(...q.head), zones = new Z.BoltZones({ root, pickables: pick, cell: Z.cellSize(bolts.map((q) => q.head), 60), full, plain, numbers: (l) => l.flatMap((q) => [...q.head, q.d, q.length]), place, hardware: (l) => { const i = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), l.length); i.userData.bolts = l; return [i]; }, material: new THREE.MeshBasicMaterial() });
  zones.set(bolts); const n = zones.cells.size, first = [...zones.cells.values()]; ok(n > 4 && first.reduce((s, c) => s + c.bolts.length, 0) === 600, 'each bolt in one zone', n);
  const one = bolts.map((q, i) => (i ? q : { ...q, d: 24 })); zones.set(one); const now = [...zones.cells.values()]; ok(now.filter((c) => !first.includes(c)).length === 1 && now.reduce((s, c) => s + c.bolts.length, 0) === 600 && pick.length === n, 'an edit makes only its zone again', pick.length);
  ok(now.flatMap((c) => c.bolts).every((q) => one.includes(q)), 'a pick answers with the bolts as they are now');
  root.scale.setScalar(0.001); root.updateMatrixWorld(true); look([0, 0, 3], [0, 0, 0]); const s = V.sightOf(eye, root.matrixWorld, 800); zones.look(s, true, Infinity); ok(now.some((c) => c.nuts) && !now.every((c) => c.nuts), 'heads and nuts only where the view is near', now.filter((c) => c.nuts).length);
  look([30, 20, 4000], [30, 20, 0]); zones.look(V.sightOf(eye, root.matrixWorld, 800), true, Infinity); ok(now.every((c) => !c.mesh.visible && c.mesh.userData.far), 'from far off none is drawn, and each can still be picked'); zones.look(V.sightOf(eye, root.matrixWorld, 800), false); ok(now.every((c) => !c.mesh.visible && !c.mesh.userData.far), 'hidden: not drawn and not picked'); zones.set([]); ok(!pick.length && !root.children.length, 'all gone: nothing left behind');
}

// ---- 5. problems by the thousand ----
{
  const S = P.createStore({ app: 'x' }), h = S.source({ id: 'x.a', kind: 'engine' }), list = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, code: i % 3 ? 'a.b' : 'a.c', severity: i % 3 ? 'note' : 'warning', msg: { key: 'k', vars: { n: i } }, about: [{ kind: 'member', id: 'm' + i }] }));
  h.set(list(9000)); same([S.counts().total, S.leftOut()], [9000, 0], 'nine thousand are kept'); const g = S.groups(S.list({}), 'kind'); same(g.map((q) => [q.items[0].severity, q.items.length]), [['warning', 3000], ['note', 6000]], 'by what is wrong, the worst first');
  h.set(list(60007)); same([S.counts().total, S.leftOut()], [60000, 7], 'more than it holds: how many are left out is known'); same(S.report({ title: 't', t: (k) => k }).leftOut, 7, 'and the report has it'); h.set([]); same([S.counts().total, S.leftOut()], [0, 0], 'and goes with them');
  same(P.bare('Bolt 12 is 34.5 mm away'), P.bare('Bolt 7 is 1,2 mm away'), 'two sentences that say the same of two places');
}
{ // what was accepted of a check stays while that check has not come to its end
  const S = P.createStore({ app: 'x' }), a = S.source({ id: 'x.a', kind: 'engine' }), b = S.source({ id: 'x.b', kind: 'engine' }), p = (id) => ({ id, code: 'k', severity: 'warning', text: id, about: [] }), kept = () => S.accepted({ prune: true }).map((q) => q.id);
  a.set([p('1'), p('2')]); b.set([p('1')]); S.accept('x.a:1', { by: 'Ana' }); a.set([], { failed: true }); S.accept('x.b:1'); same([kept(), S.counts().total], [['x.a:1', 'x.b:1'], 1], 'a check that failed: what was accepted of it stays, its list does not');
  a.set([p('1')]); same([kept(), S.counts().accepted], [['x.a:1', 'x.b:1'], 2], 'and holds when the check works again'); a.set([p('2')]); same(kept(), ['x.b:1'], 'one whose problem is gone is dropped as before');
  S.accept('x.a:2'); a.set([...Array.from({ length: 60000 }, (_, i) => p('n' + i)), p('2')]); ok(S.leftOut() === 1 && kept().includes('x.a:2'), 'nor one that may be among those left out', kept());
}

// ---- 6. how much a file may hold ----
{
  const m = frame(2), was = JSON.parse(m.toJSON()), c = m.state.connections[1], many = (n) => Array.from({ length: n }, (_, i) => ({ ...c, id: 'j' + (i + 1) }));
  ok(was.version < M.VERSION_MANY && was.version === JSON.parse(new M.Model(m.state).toJSON()).version, 'an ordinary model is saved as before', was.version);
  const with_ = (n) => { const q = new M.Model(M.starterState('n')); q.state = { ...m.state, connections: many(n) }; return q; };
  same([JSON.parse(with_(20000).toJSON()).version, JSON.parse(with_(20001).toJSON()).version], [was.version, 18], 'over what older programs keep: a version they refuse');
  ok(Old.olderModel(with_(20001), { built: B.build(m.state), marks: Mk.markParts(B.build(m.state)) }).why?.includes('20001'), 'and no copy is made for them');
  // a version kept with a name that has more, in a model that no longer does
  const Ver = await load('ver-rec.js'), big = with_(20050), kept = await Ver.packVersion(big.state), S = new M.Model(M.starterState('s')); S.load(m.toJSON()); const plain = JSON.parse(S.toJSON()).version, keep = (n) => S.change('v', (tx) => Ver.addVersion(tx, { name: 'All ' + n, date: '2026-12-24 10:00', n: { members: 1, conns: n, kg: 1 } }, kept, S.refFiles));
  keep(20000); const few = JSON.parse(S.toJSON()).version; keep(20050); same([plain < 12, few, JSON.parse(S.toJSON()).version, JSON.parse(S.toJSON({ refs: false })).version], [true, 12, 18, plain], 'a kept version with more: a file version older programs refuse; not the copy without the versions');
  ok(!Old.olderModel(S, { built: B.build(S.state), marks: Mk.markParts(B.build(S.state)) }).why, 'and the copy for them, which has no versions, is still made'); S.change('drop', (tx) => { for (const v of [...tx.s.versions]) Ver.removeVersion(tx, v.id); }); same(JSON.parse(S.toJSON()).version, plain, 'as before when it is deleted');
  same([(await Ver.openVersion(kept, M.readModel)).cut, (await Ver.openVersion(await Ver.packVersion(with_(M.FILE_MAX.connections + 1).state), M.readModel)).cut], [false, true], 'a kept version that holds more than this app opens says so');
  const r = new M.Model().load(JSON.stringify({ ...was, connections: many(M.FILE_MAX.connections + 3), levels: Array.from({ length: 205 }, (_, i) => ({ name: 'L' + i, z: i })) })); same([r.cut, r.left], [true, [{ what: 'connections', n: 3, max: M.FILE_MAX.connections }, { what: 'other', n: 5 }]], 'what does not fit, kind by kind'); same(new M.Model().load(m.toJSON()).left, [], 'nothing of an ordinary file');
  const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')); ok([...Object.keys(M.FILE_MAX), 'other'].every((k) => words['file.over.' + k]), 'each kind has its words');
}

// ---- 7. many things picked at once ----
{
  const s = structuredClone(frame(3).state); s.members.forEach((x, i) => { x.phase = 1 + i % 4; }); s.footings.forEach((x, i) => { x.phase = 1 + i % 3; });
  const refs = [...['member', 'conn', 'footing'].flatMap((kind, i) => [s.members, s.connections, s.footings][i].map((x) => ({ kind, id: x.id }))), { kind: 'picture', id: 'x' }, { kind: 'rcbar', id: 'y' }, { kind: 'member', id: 'none' }];
  same(refs.map(M.refPhases(s)), refs.map((r) => M.refPhase(s, r)), 'the phases of many are the phases of each');
  ok(new Set(refs.map(M.refPhases(s))).size > 3, 'and they are not all one');
}
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' checks' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
