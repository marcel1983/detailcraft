/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-own-later.mjs — the user's own connections after they are made: what is said before they are put at a place, a copy for a build that has none,
 * what a live session lets in, how a weld goes, what a piece is on, the words for places, and the assembly drawing's weld symbols and places. Made-up models only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), maybe = (f) => load(f).catch(() => ({}));
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [Pl, R, P, U, M, B, Mk, E, Tr, Dr, Lv, Tx, So] = await Promise.all(['plate.js', 'own-read.js', 'own-propose.js', 'own-use.js', 'model.js', 'build.js', 'marks.js', 'own-edit.js', 'own-trial.js', 'drawings.js', 'live.js', 'own-edit-try.js', 'own-solve.js'].map(load)), Old = await maybe('own-older.js');
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + String(extra).slice(0, 500) : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const part = (name, f) => { try { f(); } catch (e) { ok(false, name, e.message); } };

// ---- a tab on a column's face, with a rib on it ----
const TAB = { key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: 10 }, z: { mid: ['beam.zm', 0], size: 220 } };
const RIB = { key: 'p2', name: 'Rib', on: 'support', steel: 'A36', thick: '+z', long: '+x', x: { lo: ['joint.x', 0], size: 80 }, y: { lo: ['p1.y1', 0], size: 60 }, z: { mid: ['p1.zm', 40], size: 8 } };
const DEF = { name: 'Tab', place: 'column', face: 'flange', nums: [], ends: { beam: ['joint.x', 12] }, pieces: [TAB], bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: 3, step: 80 }, d: 16, hole: 18, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }], welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, along: true }] };
const frame = (beams = ['W12x26']) => { const m = new M.Model(), ids = []; m.change('m', (tx) => beams.forEach((p, i) => { const y = i * 3000, c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, y, 0], end: [0, y, 5000], rotation: 0, position: 'middle' }); ids.push([tx.addMember({ type: 'beam', profile: p, material: 'A992', start: [0, y, 3000], end: [4000, y, 3000], rotation: 0, position: 'top' }), c]); })); return { m, ids }; };
const put = (m, def, [beam, column]) => { let id; m.change('j', (tx) => { id = tx.addConnection({ type: 'ownend', beam, end: 'start', column, extra: { own: tx.putOwn(def), ...(def.adds ? { adds: 1 } : {}) } }); }); return id; };

part('what is said before it is put', () => {
  const { m, ids } = frame(['W12x26', 'W12x26']); const own = { ...DEF, id: 'd1', pieces: [TAB, { ...RIB, y: { lo: ['p1.y0', 2], size: 60 } }] };
  const places = ids.map(([beam, column]) => ({ beam, end: 'start', column })), before = m.toJSON(), told = Tr.saysAt(m.state, own, places); same(m.toJSON(), before, 'asking changes nothing');
  same(told.size, 2, 'an answer for each place'); for (const p of places) { const a = told.get(JSON.stringify(p)); ok(a.mixed && a.says.length, 'two pieces in the same space are told before it is put', JSON.stringify(a)); }
  const clean = Tr.saysAt(m.state, { ...DEF, id: 'd1' }, places); for (const p of places) same(clean.get(JSON.stringify(p)), { says: [], mixed: false }, 'and nothing where there is nothing to say');
  const id = put(m, own, ids[0]), real = [...new Set(B.build(m.state).problems.filter((p) => p.ref === id).map((p) => p.text))]; same(told.get(JSON.stringify(places[0])).says, real, 'the same words as once it is there');
  const g = Tx.groupPlaces(m.state, places.map((place) => ({ place, where: 'here' })), new Map([[JSON.stringify(places[0]), { says: ['x'], mixed: true }]])); same(g.map((q) => [q.says.length, q.mixed]), [[0, false], [1, true]], 'places with a warning are a group of their own, after the others');
});
part('a try that cannot be kept', () => {
  const { m, ids } = frame(), id = put(m, DEF, ids[0]), base = Tr.baseOf(m.state, m.connection(id)); ok(Tr.tryAt(base, { ...DEF, id: 'd1' }).ok, 'the good one can');
  const r = Tr.tryAt(base, { ...DEF, id: 'd1', pieces: [{ ...RIB, on: 'p1' }, TAB] }); ok(!r.ok && r.why, 'a definition that would not be kept is not said to be right', JSON.stringify([r.ok, r.why]));
});
part('a copy for a build without them', () => {
  const { m, ids } = frame(['W12x26', 'W16x36']); const own = { ...DEF, pieces: [TAB, RIB], welds: [...DEF.welds, { on: ['support', 'p2'], kind: 'fillet', size: 6, both: true, along: true }] }; const id = put(m, own, ids[0]);
  const text = m.toJSON(), steel = (s) => { const b = B.build(s); return [b.parts.map((p) => p.profile.name + ' ' + Math.round(p.length) + ' ' + p.holes.length).sort(), b.bolts.length, Math.round(b.parts.reduce((n, p) => n + p.weight, 0) * 10)]; };
  const r = Old.withoutOwn(m.state); ok(!r.why, 'it can be made', r.why); same(r.n, 1, 'one joint'); same(m.toJSON(), text, 'the model itself stays'); same(steel(r.model.state), steel(m.state), 'the same steel');
  const out = r.model.toJSON(), j = JSON.parse(out); ok(j.version <= JSON.parse(text).version, 'the file is of a version an older build reads', j.version); ok(!/ownend|ownConns|"own"/.test(out), 'nothing of them is left'); ok(!j.connections.some((c) => c.id === id), 'nor the joint');
  const f = frame(), round = E.weldGoes(DEF, 0, 'around').own; put(f.m, round, f.ids[0]); const a = Old.withoutOwn(f.m.state); ok(!a.why, 'also with a plate welded all round', a.why);
  if (!a.why) { const w = B.build(a.model.state).welds; same(w.map((x) => [Math.round(x.length), !!x.allRound]), [[460, true]], 'whose weld stays one, all round'); const r = R.readJoint(a.model.state, B.build(a.model.state), { pieces: a.model.state.members.filter((x) => x.type === 'plate').map((x) => x.id) }); ok(!r.error, 'and it is read again', r.error); if (!r.error) same(U.tryOwn(a.model.state, B.build(a.model.state), r, P.proposeOwn(r, { name: 'Again' }).own).differs, [], 'and made again the same'); }
  const bad = structuredClone(m.state); bad.connections[0].extra.own = 'd99'; const q = Old.withoutOwn(bad); ok(!!q.why && !q.model, 'a joint that is not made stops the copy, and why is said', JSON.stringify(q.why));
});
part('live', () => {
  const { m, ids } = frame(), id = put(m, DEF, ids[0]), a = { m, id, L: Lv.createLive(() => m) }, c = m.connection(id), id2 = 'j900';
  same(a.L.validate([{ o: 'put', path: ['connections', '#' + a.id, 'extra'], v: { ...c.extra } }]), null, 'an edit that changes nothing of it is let in');
  same(a.L.validate([{ o: 'put', path: ['ownConns', '#' + c.extra.own, 'adds'], v: true }]), 'invalid', 'a definition that no longer holds the end its joints hold is not let in');
  same(a.L.validate([{ o: 'add', path: ['connections'], id: id2, v: { ...structuredClone(c), id: id2 }, at: a.m.state.connections.length }]), 'invalid', 'nor a second joint on the same beam end');
});
part('a weld and what a piece is on', () => {
  const two = { ...DEF, pieces: [TAB, RIB], welds: [...DEF.welds, { on: ['support', 'p2'], kind: 'fillet', size: 6, both: true, along: true }] };
  const r = E.weldGoes(two, 1, 'around').own, w = r.welds[1]; ok(w.around && !w.along && !w.both, 'all round', JSON.stringify(w)); const b = E.weldGoes(r, 1, 'along').own.welds[1]; ok(b.along && b.both && !b.around, 'and back', JSON.stringify(b));
  const len = (d) => { const q = frame(), id = put(q.m, d, q.ids[0]); return B.build(q.m.state).welds.filter((x) => x.conn === id).map((x) => Math.round(x.length)); }; ok(len(r)[1] > len(two)[1], 'all round is longer than the two sides', JSON.stringify([len(r), len(two)]));
  const on = E.putOn({ ...two, pieces: [RIB, TAB] }, 'p2', 'p1'); same(on.own?.pieces.map((p) => p.key), ['p1', 'p2'], 'a piece goes after the one it is put on'); const back = E.putOn(on.own, 'p1', 'p2'); ok(!!back.why && !back.own, 'a circle is refused with words', JSON.stringify(back.why));
});
part('words for a place on a tube', () => {
  const text = (kind) => So.planeText({ name: '', place: 'column', made: { support: kind } }, 'support.xi1'); ok(/flange/.test(text('W10x49')), 'a flange on an I', text('W10x49')); ok(!/flange/.test(text('HSS8x8x3/8')) && /wall/.test(text('HSS8x8x3/8')), 'a wall on a tube', text('HSS8x8x3/8'));
});
part('ears on a cap', () => {
  const m = new M.Model(); let c; m.change('c', (tx) => { c = tx.addMember({ type: 'column', profile: 'HSS8x8x3/8', material: 'A500 Gr B', start: [0, 0, 0], end: [0, 0, 1500], rotation: 0, position: 'middle' }); });
  const plate = (tx, start, end, thick, t, w, name) => tx.addMember({ type: 'plate', profile: 'PL' + t + 'x' + w, material: 'A36', start, end, position: 'middle', rotation: Pl.rotationFor(start, end, thick), name });
  let got; m.change('p', (tx) => { const cap = plate(tx, [-160, 0, 1510], [160, 0, 1510], [0, 0, 1], 20, 320, 'Cap'), ears = [1, -1].map((q) => plate(tx, [0, q * 51, 1520], [0, q * 51, 1680], [0, 1, 0], 12, 140, 'Ear')); tx.setAttach([cap, ...ears], c, 7); got = [cap, ...ears]; });
  const r = R.readJoint(m.state, B.build(m.state), { pieces: got }); m.change('o', (tx) => U.putInPlace(tx, r, P.proposeOwn(r, { name: 'Ears' }).own)); const b = B.build(m.state); same(b.welds.length, 3, 'the cap and the ears are welded'); ok(b.welds.filter((w) => w.spot).length === 2, 'the ears to the cap', JSON.stringify(b.welds.map((w) => w.between)));
  const k = Mk.markParts(b, { perPhase: true }); k.footingMark = new Map(); const s = Dr.drawingSet(m.state, b, k, { date: '2026-01-01' }).sheets.find((x) => x.kind === 'assembly'), text = s.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(text.filter((x) => x === '7').length === 3, 'the weld between two pieces has its symbol too, a size on each side', JSON.stringify(text)); ok(text.includes('90') && text.includes('57'), 'and the ears their places across the cap', JSON.stringify(text));
});
part('the assembly drawing', () => {
  const own = { ...DEF, pieces: [TAB, { ...RIB, on: 'p1' }], welds: [...DEF.welds, { on: ['p1', 'p2'], kind: 'fillet', size: 7, both: true, along: true }] }, { m, ids } = frame(); put(m, own, ids[0]);
  const sheet = (s) => { const b = B.build(s), k = Mk.markParts(b, { perPhase: true }); k.footingMark = new Map(); return Dr.drawingSet(s, b, k, { date: '2026-01-01' }).sheets.find((x) => x.kind === 'assembly' && x.items.some((i) => i.k === 'text' && /W10x49/.test(i.s))); };
  const s = sheet(m.state), says = (q) => q.items.filter((i) => i.k === 'text' && i.mk && /weld/.test(i.mk)).map((i) => i.s); ok(says(s).filter((x) => x === '7').length === 2, 'a weld between two pieces has its symbol, once', JSON.stringify(says(s)));
  const plain = sheet((() => { const f = frame(); f.m.change('t', (tx) => { tx.addConnection({ type: 'sheartab', beam: f.ids[0][0], end: 'start', column: f.ids[0][1] }); }); return f.m.state; })());
  const rows = (q) => q.dims.filter((d) => JSON.stringify(d).includes('top')).length; ok(rows(s) > rows(plain), 'a plate off the middle has its place across the member in the top view', rows(s) + ' and ' + rows(plain));
});
console.log('own-later: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
