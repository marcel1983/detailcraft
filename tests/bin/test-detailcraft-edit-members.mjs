#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-edit-members.mjs — trim or extend, split, join, an array of holes (edit-members.js) and Select by properties (select-filter.js).
 * Every number is counted by hand from invented members: where the ends go, that holes, connections, welded parts and loads stay at the same
 * place in the model, what is refused and why, one undo step each, locked members, a saved file, the assistant's tools, the buttons and words.
 *   node bin/test-detailcraft-edit-members.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const strings = JSON.parse(read('lang/en.json'));
const { init, t } = await load('i18n.js');
init({ strings });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { getProfile } = await load('profiles.js'), { holeSpot } = await load('profiles.js');
const { endX } = await load('geom.js');
const E = await load('edit-members.js'), { filterMembers, combine } = await load('select-filter.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Array.isArray(a) ? a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol) : Math.abs(a - b) <= tol, `${m}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 600)); } };
/** fn is refused with that message, and the model is as it was. */
const refused = (m, fn, key, fills, what) => {
  const was = JSON.stringify(m.state), steps = m.undoStack.length;
  let said = null;
  try { m.change('x', fn); } catch (e) { said = e.message; }
  ok(said === t(key, fills), `${what}: said ${said}, want ${t(key, fills)}`);
  ok(JSON.stringify(m.state) === was && m.undoStack.length === steps, what + ': the model is as it was');
};
const make = (fn) => { const m = new Md.Model(Md.starterState('Edit')); const id = {}; m.change('make', (tx) => fn(tx, (k, o) => { id[k] = tx.addMember(o); return id[k]; }, id)); return { m, id }; };
const beam = (a, b, o = {}) => ({ type: 'beam', profile: 'W16x26', start: a, end: b, ...o });
/** Every hole of the model as a place in it, with its way through the steel: what an edit must not move. */
const places = (st, ids = null) => build(st).parts.filter((p) => !p.conn && (!ids || ids.includes(p.id))).flatMap((p) => p.holes.map((h) => {
  const f = p.frame, s = 1, q = holeWorld(p, h);
  return q.map((v) => Math.round(v * 10) / 10 * s + 0).join(',') + ' d' + h.d + (h.slot ? 's' + h.slot.run + slotWay(f, h) : '') + (h.cone ? 'c' + coneWay(f, h, p) : '');
})).sort();
function holeWorld(p, h) {
  const f = p.frame, prof = p.profile, web = h.face === 'web';
  const u = web ? 0 : h.y, v = web ? h.y : h.face === 'top' ? prof.depth / 2 : h.face === 'bottom' ? -prof.depth / 2 : 0;
  return [0, 1, 2].map((i) => f.o[i] + f.x[i] * h.x + f.u[i] * u + f.v[i] * (v + (p.voff || 0)));
}
/** The line a slot runs along, in the model (either way round). */
function slotWay(f, h) { const a = h.slot.a * Math.PI / 180, y = h.face === 'web' ? f.v : f.u, w = f.x.map((v, i) => Math.round((v * Math.cos(a) + y[i] * Math.sin(a)) * 100) + 0), g = w.find((v) => v) < 0 ? -1 : 1; return '[' + w.map((v) => v * g + 0).join() + ']'; }
/** The side a cone opens to, in the model. */
function coneWay(f, h) { const n = h.face === 'web' ? f.u : f.v, k = h.cone.side === 'far' ? 1 : -1; return n.map((x) => Math.round(x * k) + 0).join(''); }
const undoes = (m, was, what) => { m.undo(); ok(JSON.stringify(m.state) === was, what + ': one undo puts it back'); m.redo(); };

await part('trim', async () => {
  // a W12x50 column (d 310, tf 16.3, tw 9.4 or so: read from the profile) at x 6000, web facing along x (its flanges face the beam) and a beam that stops short of it
  const { m, id } = make((tx, add) => {
    add('C', { type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] });
    add('B', beam([0, 0, 3000], [5000, 0, 3000])); add('L', beam([1000, 0, 3500], [7000, 0, 3500]));
    tx.addHole('m2', { face: 'web', x: 500, y: 0, d: 22 }); tx.addHole('m2', { face: 'web', x: 4500, y: 20, d: 22, slot: { run: 20, a: 0 } });
  });
  const prof = getProfile('W12x50', []), wasHoles = places(m.state), was = JSON.stringify(m.state);
  const col = build(m.state).byId.get(id.C), alongX = Math.abs(col.frame.v[0]) > 0.5 ? prof.depth / 2 : prof.tw / 2;   // what the beam's line meets: the flange, or the web
  const r = m.change('trim', (tx) => E.trimMembers(tx, [id.B, id.L], { kind: 'member', id: id.C, at: 'face' }));
  near(m.member(id.B).end, [6000 - alongX, 0, 3000], 'a beam is extended to the face of the column it runs into');
  near(m.member(id.L).end, [6000 - alongX, 0, 3500], 'and one that runs past it is trimmed at the same face');
  near(m.member(id.B).start, [0, 0, 3000], 'the other end stays');
  ok(r.done.length === 2 && !r.skipped.length && !r.holes, 'both are done');
  ok(places(m.state).join() === wasHoles.join(), 'the holes are where they were');
  undoes(m, was, 'trim');
  m.change('trim', (tx) => E.trimMembers(tx, [id.B], { kind: 'member', id: id.C, at: 'line' }, { gap: 12 }));
  near(m.member(id.B).end, [5988, 0, 3000], 'to its centerline, 12 mm short');
  m.change('trim', (tx) => E.trimMembers(tx, [id.B], { kind: 'grid', axis: 'x', label: m.state.grids.x[1].label }, { end: 'end' }));
  near(m.member(id.B).end[0], m.state.grids.x[1].at, 'to a grid line');
  const lv = m.state.levels.at(-1);
  m.change('trim', (tx) => E.trimMembers(tx, [id.C], { kind: 'level', name: lv.name }, { end: 'end', gap: 25 }));
  near(m.member(id.C).end, [6000, 0, lv.z - 25], 'a column to a level, 25 mm under it');
  // the start moved: holes are measured from it, and stay where they are; what is on the steel that goes, goes
  const h0 = places(m.state, [id.B]);
  m.change('trim', (tx) => E.trimMembers(tx, [id.B], { kind: 'plane', p: [-200, 0, 0], n: [1, 0, 0] }, { end: 'start' }));
  ok(places(m.state, [id.B]).join() === h0.join() && m.member(id.B).holes[0].x === 700, 'extended at its start: the first hole is now 700 from it, at the same place');
  const c = m.change('trim', (tx) => E.trimMembers(tx, [id.B], { kind: 'plane', p: [1000, 0, 0], n: [1, 0, 0] }, { end: 'start' }));
  ok(c.holes === 1 && m.member(id.B).holes.length === 1 && places(m.state, [id.B]).join() === h0.filter((p) => !p.startsWith('500')).join(), 'trimmed past the first hole: that hole goes and is counted, the other stays');
  refused(m, (tx) => E.trimMembers(tx, [id.B], { kind: 'plane', p: [4505, 0, 0], n: [1, 0, 0] }, { end: 'start' }), 'edit.err.trim-hole', {}, 'through a hole');
  refused(m, (tx) => E.trimMembers(tx, [id.B], { kind: 'level', name: lv.name }), 'edit.err.parallel', {}, 'a level beam to a level');
  refused(m, (tx) => E.trimMembers(tx, [id.B], { kind: 'member', id: id.B }), 'edit.err.itself', {}, 'to itself');
  refused(m, (tx) => E.trimMembers(tx, [id.B], { kind: 'member', id: 'gone' }), 'edit.err.target', {}, 'to a member that is gone');
});

await part('trim: slanted, connected, locked', async () => {
  const { m, id } = make((tx, add) => {
    add('C', { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] });
    add('B', beam([0, 0, 3000], [5000, 0, 3000])); add('S', beam([3000, 3000, 3000], [3500, 500, 3000]));
    add('F', beam([0, 9000, 3000], [5000, 9000, 3000])); add('K', beam([0, 6000, 3000], [5000, 6000, 3000], { curve: { rise: 300 } }));
    tx.addConnection({ type: 'endplate', beam: 'm2', end: 'start', column: 'm1' }); tx.addConnection({ type: 'baseplate', column: 'm1' });
    tx.setLocked(['m4'], true);
  });
  const st = JSON.stringify(m.state);
  m.change('trim', (tx) => E.trimMembers(tx, [id.S], { kind: 'member', id: id.B, at: 'face' }, { fit: true }));
  const S = m.member(id.S), tw = getProfile('W16x26', []).tw, cut = S.cuts[0];
  ok(cut?.kind === 'skew' && Math.abs(Math.abs(cut.web || 0) + Math.abs(cut.flange || 0) - Math.atan(500 / 2500) * 180 / Math.PI) < 0.01, 'a beam that comes in at a slant is cut along the web it meets: ' + JSON.stringify(cut));
  const p = build(m.state).byId.get(id.S), box = getProfile('W16x26', []), f = p.frame, F = E.cutPlane(cut, S, box);
  const ys = [-1, 1].map((k) => k * box.width / 2).map((u) => F.c + F.ku * u).map((x, i) => S.start[1] + f.x[1] * x + f.u[1] * (i ? 1 : -1) * box.width / 2);
  near(ys, [tw / 2, tw / 2], 'both edges of its end lie on the web of the other');
  undoes(m, st, 'fit');
  refused(m, (tx) => E.trimMembers(tx, [id.B], { kind: 'plane', p: [500, 0, 0], n: [1, 0, 0] }), 'edit.err.trim-conn', { id: m.state.connections[0].id + ' (End plate connection)' }, 'the end with an end plate');
  refused(m, (tx) => E.trimMembers(tx, [id.F], { kind: 'plane', p: [500, 0, 0], n: [1, 0, 0] }), 'edit.err.locked', {}, 'a locked member');
  refused(m, (tx) => E.trimMembers(tx, [id.K], { kind: 'plane', p: [500, 0, 0], n: [1, 0, 0] }), 'edit.err.curved', {}, 'a rolled member');
  refused(m, (tx) => E.trimMembers(tx, [id.C], { kind: 'plane', p: [0, 0, 2500], n: [0, 0, 1] }, { end: 'end' }), 'edit.err.trim-off', { id: m.state.connections[0].id + ' (End plate connection)' }, 'the end plate would hang in the air');
  m.change('trim', (tx) => E.trimMembers(tx, [id.C], { kind: 'plane', p: [0, 0, -300], n: [0, 0, 1] }, { end: 'start' }));
  ok(m.state.connections.length === 2 && Math.abs(Math.min(...build(m.state).parts.filter((q) => q.conn === m.state.connections[1].id && q.kind !== 'member').map((q) => q.frame.o[2])) + 300) < 60, 'the base plate follows the foot of its column');
  const some = m.change('trim', (tx) => E.trimMembers(tx, [id.S, id.F], { kind: 'plane', p: [0, 0, 0], n: [0, 1, 0] }));
  ok(some.done.join() === id.S && some.skipped.length === 1 && some.skipped[0].why === t('edit.err.locked'), 'of two members the one that can be is done, and the other is told');
});

await part('split', async () => {
  const { m, id } = make((tx, add) => {
    add('C0', { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); add('C1', { type: 'column', profile: 'W12x50', start: [9000, 0, 0], end: [9000, 0, 4000] });
    add('B', beam([0, 0, 4000], [9000, 0, 4000], { name: 'Spine', rotation: 0 })); add('X', beam([4000, 0, 4000], [4000, 5000, 4000], { profile: 'W12x26' }));
    add('P', { type: 'plate', profile: 'PL10x100', start: [6000, 0, 4100], end: [6200, 0, 4100] });
    tx.setAttach(['m5'], 'm3', 6);
    tx.addHole('m3', { face: 'web', x: 1000, y: 10, d: 22 }); tx.addHole('m3', { face: 'top', x: 7000, y: 40, d: 18, cone: { D: 34, angle: 90, side: 'far' } });
    tx.addCut('m3', { kind: 'cope', end: 'end', side: 'top', length: 60, depth: 30 });
    tx.addConnection({ type: 'endplate', beam: 'm3', end: 'start', column: 'm1' }); tx.addConnection({ type: 'sheartab', beam: 'm3', end: 'end', column: 'm2' }); tx.addConnection({ type: 'sheartab', beam: 'm4', end: 'start', column: 'm3' });
  });
  const st0 = JSON.stringify(m.state), h0 = places(m.state), plates = (s) => build(s).parts.filter((p) => p.conn).map((p) => p.frame.o.map((v) => Math.round(v)).join()).sort().join(' ');
  const p0 = plates(m.state), [c0, c1, c2] = m.state.connections.map((c) => c.id);
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 5000 })), [a, b] = r.pieces;
  ok(r.pieces.length === 2 && a === id.B, 'two pieces, the first is the member itself');
  near([...m.member(a).start, ...m.member(a).end, ...m.member(b).start, ...m.member(b).end], [0, 0, 4000, 5000, 0, 4000, 5000, 0, 4000, 9000, 0, 4000], 'cut at 5000');
  ok(m.member(b).name === 'Spine' && m.member(b).profile === 'W16x26' && m.member(b).phase === 1, 'the new piece has the member’s name, profile and phase');
  ok(m.member(a).holes.length === 1 && m.member(b).holes.length === 1 && m.member(b).cuts.length === 1 && !m.member(a).cuts.length, 'each hole and the cope on the piece it sits on');
  ok(places(m.state).join() === h0.join(), 'every hole is where it was');
  ok(plates(m.state) === p0, 'and every connection plate');
  const by = (k) => m.connection(k);
  ok(by(c0).beam === a && by(c1).beam === b && by(c1).end === 'end' && by(c2).column === a, 'the connections are on the pieces they touch');
  ok(m.member(id.P).attach === b && m.member(id.P).weld === 6, 'the plate is welded to the second piece');
  undoes(m, st0, 'split');
  // and back
  const j = m.change('join', (tx) => E.joinMembers(tx, [b, a]));
  ok(m.state.members.length === 5 && places(m.state).join() === h0.join() && plates(m.state) === p0, 'joined again: one member less, holes and plates where they were');
  near([...m.member(j.id).start, ...m.member(j.id).end], [0, 0, 4000, 9000, 0, 4000], 'the length it had');
  ok(m.member(id.P).attach === j.id && m.state.connections.length === 3, 'the plate and the three connections are on it');
  // refusals (the first hole, measured from where the steel starts behind the end plate)
  const at1 = holeWorld(build(m.state).byId.get(id.B), m.member(id.B).holes[0])[0];
  ok(at1 > 1100 && at1 < 1200, 'the first hole is 1000 from the end plate, not from the column’s middle');
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: at1 + 5 }), 'edit.err.split-hole', {}, 'through a hole');
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 4000 }), 'edit.err.split-conn', { id: c2 + ' (Shear tab)' }, 'where a beam is connected');
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 6100 }), 'edit.err.split-welded', { name: id.P }, 'through a welded plate');
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 200, from: 'end' }), 'edit.err.split-cope', {}, 'through a cope');
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 9500 }), 'edit.err.split-off', {}, 'past its end');
  refused(m, (tx) => E.splitMembers(tx, [id.X], { kind: 'equal', n: 1 }), 'edit.err.pieces', { max: E.MAX_PIECES }, 'in one piece');
  m.change('lock', (tx) => tx.setLocked([id.B], true));
  refused(m, (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: 5000 }), 'edit.err.locked', {}, 'a locked member');
  refused(m, (tx) => E.splitMembers(tx, [id.P], { kind: 'equal', n: 2 }), 'edit.err.locked', {}, 'a plate welded to a locked member');
});

await part('split: equal, gap, crossing, point', async () => {
  const { m, id } = make((tx, add) => { add('A', beam([0, 0, 0], [6200, 0, 0])); add('B', beam([0, 3000, 0], [6200, 3000, 0])); add('X', beam([2000, -500, 0], [2000, 3500, 0])); });
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.A], { kind: 'equal', n: 3 }, { gap: 100 }));
  const xs = r.pieces.map((k) => [m.member(k).start[0], m.member(k).end[0]]);
  near(xs.flat(), [0, 2000, 2100, 4100, 4200, 6200], 'three equal pieces of 2000 with 100 between');
  m.change('split', (tx) => E.splitMembers(tx, [id.B], { kind: 'member', id: id.X }, { gap: 10 }));
  near(m.member(id.B).end[0], 1995, 'where another member crosses, half the gap to each side');
  const q = m.change('split', (tx) => E.splitMembers(tx, [id.X], { kind: 'point', p: [2500, 1200, 700] }));
  near(m.member(q.pieces[1]).start, [2000, 1200, 0], 'square to a point beside it');
});

await part('split and joined back, with every kind of connection', async () => {
  const { m } = make((tx) => {
    const col = (x, y) => tx.addMember({ type: 'column', profile: 'W12x50', start: [x, y, 0], end: [x, y, 8000] }), bm = (a, b, profile = 'W16x26') => tx.addMember(beam(a, b, { profile }));
    const C1 = col(0, 0), C2 = col(6000, 0), B1 = bm([0, 0, 4000], [6000, 0, 4000]), B2 = bm([0, 0, 8000], [6000, 0, 8000]), G = bm([0, 9000, 4000], [9000, 9000, 4000], 'W18x50'), G2 = bm([9000, 9000, 4000], [15000, 9000, 4000], 'W18x50'), F = bm([3000, 9000, 4000], [3000, 14000, 4000], 'W12x26');
    const R = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 4000], end: [6000, 0, 8000] });
    for (const c of [{ type: 'moment', beam: B1, end: 'start', column: C1 }, { type: 'clipangle', beam: B1, end: 'end', column: C2 }, { type: 'endplate', beam: B2, end: 'start', column: C1 }, { type: 'sheartab', beam: B2, end: 'end', column: C2 }, { type: 'baseplate', column: C1 }, { type: 'sheartab', beam: F, end: 'start', column: G }, { type: 'splice', a: G, aEnd: 'end', b: G2 }, { type: 'gusset', brace: R, end: 'start', support: C1 }]) tx.addConnection(c);
  });
  const r = (v) => Math.round(v * 10) / 10 + 0, sig = (st) => { const b = build(st); return JSON.stringify([b.problems.length, b.bolts.map((x) => (x.p || x.a || x.o || x.at || []).map(r).join()).sort(), b.parts.filter((p) => p.conn).map((p) => p.id + p.frame.o.map(r) + r(p.length)).sort(), Math.round(b.parts.reduce((k, p) => k + p.weight, 0) * 100)]); };
  const was = sig(m.state), ids = m.state.members.map((x) => x.id), n = m.state.members.length;
  let both = 0;
  for (const k of ids) for (const part_ of [0.41, 0.23]) {
    const M = m.member(k), L = Math.hypot(...M.end.map((v, i) => v - M.start[i]));
    const s = m.change('split', (tx) => E.splitMembers(tx, [k], { kind: 'distance', x: L * part_ })), one = sig(m.state) === was;
    m.change('join', (tx) => E.joinMembers(tx, s.pieces));
    if (one && sig(m.state) === was && m.state.members.length === n) both++; else ok(false, `${k} ${M.type} at ${part_}: split ${one}, joined ${sig(m.state) === was}`);
    m.undo(); m.undo();
  }
  ok(both === 2 * n, 'every bolt, plate and kilogram is the same in two pieces and in one: ' + both + ' of ' + 2 * n);
  m.change('gen', (tx) => tx.updateMember(ids[2], { gen: 'q9:beam1' }));
  ok(E.askedGen(m.state, ids) === 1, 'a rack’s member is counted, to ask first');
  m.change('split', (tx) => E.splitMembers(tx, [ids[2]], { kind: 'equal', n: 2 }));
  ok(!m.state.members.some((x) => x.gen), 'and its pieces are the person’s own');
});

await part('join', async () => {
  const { m, id } = make((tx, add) => {
    add('A', beam([0, 0, 0], [3000, 0, 0])); add('B', beam([7000, 0, 0], [3005, 0, 0]));   // drawn from the other end
    add('T', beam([7000, 0, 0], [9000, 0, 0], { rotation: 90 })); add('W', beam([7000, 0, 0], [9000, 0, 0], { profile: 'W12x26' })); add('G', beam([-2000, 0, 0], [0, 0, 0], { material: 'S355' }));
    add('U1', beam([0, 5000, 0], [3000, 5000, 0], { profile: 'C10x20' })); add('U2', beam([6000, 5000, 0], [3000, 5000, 0], { profile: 'C10x20' }));
    tx.addHole('m2', { face: 'web', x: 500, y: 30, d: 22, slot: { run: 30, a: 30 } }); tx.addHole('m2', { face: 'top', x: 800, y: 40, d: 18, cone: { D: 34, angle: 90, side: 'far' } });
    tx.addCut('m2', { kind: 'cope', end: 'start', side: 'top', length: 60, depth: 30 });
    tx.addConnection({ type: 'splice', a: 'm1', aEnd: 'end', b: 'm2' });
  });
  const st = JSON.stringify(m.state), h0 = places({ ...m.state, connections: [] });
  const r = m.change('join', (tx) => E.joinMembers(tx, [id.A, id.B]));
  ok(r.id === id.A && r.splices === 1 && !m.member(id.B) && !m.state.connections.length, 'the two are one and the splice between them is gone');
  near([...m.member(id.A).start, ...m.member(id.A).end], [0, 0, 0, 7000, 0, 0], 'over both and the 5 mm between');
  ok(places(m.state).join() === h0.join(), 'holes of a member drawn the other way stay where they are: ' + places(m.state).join(' ') + ' | ' + h0.join(' '));
  ok(m.member(id.A).holes[0].slot.a === 150, 'a slot at 30° is at 150° seen from the other side');
  ok(m.member(id.A).cuts[0]?.end === 'end' && m.member(id.A).cuts[0].side === 'top', 'the cope is at the far end');
  undoes(m, st, 'join');
  refused(m, (tx) => E.joinMembers(tx, [id.A]), 'edit.err.join-two', {}, 'one member');
  refused(m, (tx) => E.joinMembers(tx, [id.A, id.T]), 'edit.err.join-turned', {}, 'one turned');
  refused(m, (tx) => E.joinMembers(tx, [id.A, id.W]), 'edit.err.join-profile', {}, 'another profile');
  refused(m, (tx) => E.joinMembers(tx, [id.A, id.G]), 'edit.err.join-material', {}, 'another material');
  refused(m, (tx) => E.joinMembers(tx, [id.U1, id.U2]), 'edit.err.join-turned', {}, 'two channels that open to opposite sides');
  const { m: n, id: k } = make((tx, add) => { add('A', beam([0, 0, 0], [3000, 0, 0])); add('B', beam([3100, 0, 0], [6000, 0, 0])); add('D', beam([3000, 0, 0], [6000, 10, 0])); });
  refused(n, (tx) => E.joinMembers(tx, [k.A, k.B]), 'edit.err.join-apart', { max: E.JOIN_GAP }, '100 mm apart');
  refused(n, (tx) => E.joinMembers(tx, [k.A, k.D]), 'edit.err.join-line', {}, 'not in line');
});

await part('join: any direction', async () => {
  // each section along each axis, the second member drawn both ways, with holes on every face, a cone, a slot and one wall of a tube
  let n = 0;
  for (const [type, profile] of [['beam', 'W16x26'], ['column', 'W12x50'], ['brace', 'HSS6x4x1/4'], ['plate', 'PL12x200']]) for (const dir of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.6, 0, 0.8], [-0.6, 0.8, 0]]) for (const turn of [0, 90, 35]) for (const back of [0, 1]) {
    const P = (s) => dir.map((v) => v * s + 100), face = type === 'plate' ? ['plate'] : ['web', 'top', 'bottom'];
    const { m } = make((tx) => {
      const o = { type, profile, rotation: turn, position: 'middle' };
      tx.addMember({ ...o, start: P(0), end: P(2000) }); tx.addMember({ ...o, rotation: back ? -turn : turn, start: P(back ? 5000 : 2000), end: P(back ? 2000 : 5000) });   // seen from the other end a turn goes the other way
      for (const k of ['m1', 'm2']) face.forEach((f, i) => { tx.addHole(k, { face: f, x: 300 + 100 * i, y: 25, d: 18, slot: { run: 20, a: 30 } }); tx.addHole(k, { face: f, x: 900 + 100 * i, y: 25, d: 14, cone: { D: 20, angle: 90, side: 'far' } }); });
    });
    const h = places(m.state).join('|');
    try { m.change('join', (tx) => E.joinMembers(tx, ['m1', 'm2'])); } catch (e) { ok(false, `${type} ${dir} turned ${turn} back ${back}: ${e.message}`); continue; }
    if (places(m.state).join('|') !== h) ok(false, `${type} along ${dir} turned ${turn}${back ? ', the second drawn back' : ''}: holes moved: ${places(m.state).join(' ')} | ${h}`); else n++;
  }
  ok(n === 120, 'the holes stay in ' + n + ' of 120');
  const { m: q } = make((tx) => { for (const a of [[0, 3000], [6000, 3000]]) tx.addMember({ type: 'brace', profile: 'HSS6x4x1/4', position: 'middle', start: [a[0], 0, 0], end: [a[1], 0, 0] }); tx.addHole('m2', { face: 'web', wall: 1, x: 500, y: 10, d: 20 }); });
  const side = (st) => { const p = build(st).parts.find((x) => x.holes.length), h = p.holes[0]; return p.frame.u.map((v) => Math.round(v * h.wall) + 0).join(); }, was = side(q.state);
  q.change('join', (tx) => E.joinMembers(tx, ['m1', 'm2']));
  ok(side(q.state) === was, 'a hole in one wall of a tube stays in that wall');
});

await part('loads', async () => {
  const { m, id } = make((tx, add) => {
    add('A', beam([0, 0, 0], [6000, 0, 0])); add('B', beam([0, 3000, 0], [6000, 3000, 0]));
    tx.s.analysis = { beamEnds: 'pinned', braces: 'pinned', supports: [{ at: [6000, 0, 0], fix: 'pinned', on: { member: 'm1', end: 'end' } }], ends: [{ member: 'm1', end: 'end', kind: 'rigid' }], combos: [], design: { overrides: { m1: { Kz: 2 } } },
      cases: [{ id: 'l1', name: 'D', loads: [{ type: 'udl', member: 'm1', dir: 'Z', w: -10 }, { type: 'udl', member: 'm1', dir: 'z', w: 0, w2: -12, a: 0, b: 6000 }, { type: 'point', member: 'm1', dir: 'Z', P: -7, a: 4500 },
        { type: 'total', members: ['m1', 'm2'], dir: 'Z', F: -100, share: 'equal' }, { type: 'total', members: ['m1', 'm2'], dir: 'Z', F: -60, share: 'length' }] }] };
  });
  const was = structuredClone(m.state.analysis);
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.A], { kind: 'distance', x: 4000 })), [a, b] = r.pieces, A = m.state.analysis, L = A.cases[0].loads, of = (k, type, dir) => L.filter((l) => l.member === k && l.type === type && l.dir === dir);
  ok(of(a, 'udl', 'Z')[0].w === -10 && of(b, 'udl', 'Z')[0].w === -10 && of(a, 'udl', 'Z')[0].a === undefined, 'a load all along is on both pieces, all along');
  near([of(a, 'udl', 'z')[0].w, of(a, 'udl', 'z')[0].w2, of(b, 'udl', 'z')[0].w, of(b, 'udl', 'z')[0].w2], [0, -8, -8, -12], 'a load that grows keeps its values at the cut');
  ok(of(b, 'point', 'Z')[0]?.a === 500 && !of(a, 'point', 'Z').length, 'a point load at 4500 is 500 along the second piece');
  const tot = L.filter((l) => l.type === 'total');
  near(tot.reduce((s, l) => s + l.F, 0), -160, 'total loads keep their sum');
  ok(tot.find((l) => l.members.join() === [a, b].join())?.F === -50, 'the member’s half of an equal share is spread over its two pieces');
  ok(A.supports[0].on.member === b && A.ends.some((e) => e.member === b && e.end === 'end' && e.kind === 'rigid'), 'the support and the end rule at its end are on the second piece');
  ok(A.ends.some((e) => e.member === a && e.end === 'end' && e.kind === 'rigid') && A.ends.some((e) => e.member === b && e.end === 'start' && e.kind === 'rigid'), 'the cut is held rigid where free beam ends are pins');
  ok(A.design.overrides[b]?.Kz === 2, 'and the design settings go with both');
  const n = m.state.members.length;
  m.change('join', (tx) => E.joinMembers(tx, [a, b]));
  const J = m.state.analysis, JL = J.cases[0].loads.filter((l) => l.member === a), tri = JL.find((l) => l.dir === 'z');
  ok(m.state.members.length === n - 1 && JL.length === 3 && JL.find((l) => l.type === 'udl' && l.dir === 'Z').a === undefined, 'joined: the loads that ran on over the cut are one again ' + JSON.stringify(JL));
  near([tri.w, tri.w2, JL.find((l) => l.type === 'point').a], [0, -12, 4500], 'with the values and places they had');
  ok(J.ends.length === was.ends.length && J.ends[0].member === a && J.supports[0].on.member === a && !J.design.overrides[b], 'the end rules are as before the split');
  const c = m.change('trim', (tx) => E.trimMembers(tx, [a], { kind: 'plane', p: [4000, 0, 0], n: [1, 0, 0] }, { end: 'end' }));
  ok(c.loads === 1 && !m.state.analysis.cases[0].loads.some((l) => l.type === 'point'), 'a load on steel that is trimmed off goes and is counted');
  near(m.state.analysis.cases[0].loads.find((l) => l.dir === 'z').w2, -8, 'the load that grows ends at its value there');
});

await part('the frame carries the same, and a live session gets the same model', async () => {
  const An = await load('analysis.js'), Lv = await load('live-state.js'), CORE = Lv.stateCore({ lists: { members: 'id', 'members/*/holes': 'id', 'members/*/cuts': 'id', connections: 'id', spotWelds: 'id' }, personal: ['seq'], depth: 2 });   // as live.js has it
  const { m } = make((tx) => {
    for (const x of [0, 6000]) tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 4000] });
    tx.addMember(beam([0, 0, 4000], [6000, 0, 4000])); tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 0], end: [6000, 0, 4000] });
    for (const end of ['start', 'end']) tx.addConnection({ type: 'sheartab', beam: 'm3', end, column: end === 'start' ? 'm1' : 'm2' });
    tx.addHole('m3', { face: 'web', x: 4000, y: 0, d: 22 });
    const a = An.ANALYSIS_DEFAULTS(); a.beamEnds = 'pinned';
    a.cases[0].loads.push({ type: 'udl', member: 'm3', dir: 'Z', w: 0, w2: -8, a: 1000, b: 5000 }, { type: 'point', member: 'm3', dir: 'Z', P: -20000, a: 3500 }, { type: 'total', members: ['m3', 'm4'], dir: 'Z', F: -9000, share: 'equal' });
    tx.s.analysis = An.cleanAnalysis(a);
  });
  const held = () => { const { sol } = An.analyse(m.state, An.cleanAnalysis(m.state.analysis)), D = Array.isArray(sol.results) ? sol.results[0] : sol.results?.D || sol.results?.get?.('D') || Object.values(sol.results || {})[0]; return sol.ok ? Object.values(D.reactions).map((v) => Math.round(v / 10) + 0).filter(Boolean).join() : sol.error; };
  const other = (fn, what) => {
    const a = structuredClone(m.state); m.change('x', fn);
    const b = structuredClone(m.state), c = CORE.apply(structuredClone(a), CORE.diff(a, b)), sorted = (s) => { delete s.seq; for (const k of ['members', 'connections']) s[k].sort((p, q) => (p.id < q.id ? -1 : 1)); return Lv.canonical(s); };
    ok(sorted(b) === sorted(c), what + ': what is sent makes the same model for the others');
  };
  const was = held(); ok(was.split(',').length > 4, 'the frame is solved: ' + was);
  other((tx) => E.splitMembers(tx, ['m3', 'm4'], { kind: 'distance', x: 2500 }), 'split');
  ok(m.state.members.length === 6 && held() === was, 'the bases carry the same with the beam and the brace in two pieces each: ' + held() + ' | ' + was);
  other((tx) => E.joinMembers(tx, m.state.members.filter((x) => x.type === 'beam').map((x) => x.id)), 'join');
  ok(m.state.members.length === 5 && held() === was, 'and with the beam in one again');
  other((tx) => E.trimMembers(tx, ['m4'], { kind: 'plane', p: [300, 0, 0], n: [1, 0, 0] }, { end: 'start' }), 'trim');
});

await part('holes', async () => {
  const { m, id } = make((tx, add) => {
    add('A', beam([0, 0, 0], [3000, 0, 0])); add('P', { type: 'plate', profile: 'PL10x200', start: [0, 1000, 0], end: [400, 1000, 0] }); add('S', beam([0, 2000, 0], [150, 2000, 0]));
  });
  const st = JSON.stringify(m.state), pat = { x: 60, cols: 3, pitch: 80, rows: 2, gauge: 90, y: 0, d: 22 };
  const r = m.change('holes', (tx) => E.addHoleArray(tx, [id.A, id.P, id.S], pat));
  ok(r.holes === 12 && r.done.length === 2 && r.skipped[0].id === id.S && r.skipped[0].why === t('edit.err.holes-off'), 'six on the beam, six on the plate, none on the member too short for them');
  ok(m.member(id.A).holes.map((h) => h.x + '/' + h.y).join(' ') === '60/-45 60/45 140/-45 140/45 220/-45 220/45' && m.member(id.A).holes[0].face === 'web' && m.member(id.P).holes[0].face === 'plate', 'at their places, on each one’s main face');
  undoes(m, st, 'holes');
  refused(m, (tx) => E.addHoleArray(tx, [id.A], pat), 'edit.err.holes-there', {}, 'the same again');
  const e = m.change('holes', (tx) => E.addHoleArray(tx, [id.A], { ...pat, from: 'end', rows: 1 }));
  ok(e.holes === 3 && m.member(id.A).holes.slice(-3).map((h) => h.x).join() === '2780,2860,2940', 'from the end: the last hole 60 mm from it');
  refused(m, (tx) => E.addHoleArray(tx, [id.A], { ...pat, pitch: 20 }), 'edit.err.holes-pitch', {}, 'closer than their size');
  refused(m, (tx) => E.addHoleArray(tx, [id.A], { ...pat, face: 'plate' }), 'edit.err.holes-face', {}, 'a face it has not');
  refused(m, (tx) => E.addHoleArray(tx, [id.A], { ...pat, x: 500, rows: 5 }), 'edit.err.holes-off', {}, 'taller than the web');
  refused(m, (tx) => E.addHoleArray(tx, [id.A], { ...pat, cols: 0 }), 'edit.err.holes-count', { max: E.MAX_HOLES }, 'no columns');
});

await part('cuts at an angle, copes and holes in the way', async () => {
  const skewed = () => make((tx, add) => { add('A', beam([0, 0, 0], [3000, 0, 0])); add('B', beam([0, 2000, 0], [3000, 2000, 0])); tx.addCut('m1', { kind: 'skew', end: 'end', web: 60, flange: 0, back: 0 }); });
  const { m, id } = skewed();   // tan 60° × 398.8 deep: the end is cut back 690 mm at one edge
  refused(m, (tx) => E.splitMembers(tx, [id.A], { kind: 'distance', x: 2600 }), 'edit.err.split-cope', {}, 'a split through a slanted end');
  refused(m, (tx) => E.trimMembers(tx, [id.A], { kind: 'plane', p: [300, 0, 0], n: [1, 0, 0] }, { end: 'end' }), 'edit.err.trim-cope', {}, 'trimmed to less than its slanted end takes');
  m.change('split', (tx) => E.splitMembers(tx, [id.A], { kind: 'distance', x: 2200 }));
  ok(m.state.members.length === 3, 'clear of the slant it is split');
  refused(m, (tx) => E.addHoleArray(tx, [m.state.members[2].id], { from: 'end', x: 60, y: 0, d: 22 }), 'edit.err.holes-off', {}, 'a hole where the slanted end has no steel');
  // an end cut along a plane at 45° in plan through x 2910: a flange hole at y 60 is past it (it ends at 2850 there), its pair at -60 is not (2970)
  const { m: f, id: g } = make((tx, add) => { add('A', beam([0, 0, 0], [3000, 0, 0])); for (const y of [60, -60]) tx.addHole('m1', { face: 'top', x: 2900, y, d: 22 }); });
  const st = JSON.stringify(f.state), P = (x) => ({ kind: 'plane', p: [x, 0, 0], n: [1, 1, 0] }), r = f.change('fit', (tx) => E.trimMembers(tx, [g.A], P(2910), { end: 'end', fit: true }));
  ok(r.holes === 1 && f.member(g.A).holes.length === 1, 'the hole past the slanted end goes and is counted');
  const p = build(f.state).byId.get(g.A), h = p.holes[0]; ok(h.x < endX(p, 'end', h.y, 0) - 50, 'the other is on steel');
  f.undo(); ok(JSON.stringify(f.state) === st, 'one undo');
  refused(f, (tx) => E.trimMembers(tx, [g.A], P(2965), { end: 'end', fit: true }), 'edit.err.trim-hole', {}, 'a slanted end through a hole');
  // copes and holes that are there
  const { m: c, id: k } = make((tx, add) => { add('A', beam([0, 0, 0], [3000, 0, 0])); tx.addCut('m1', { kind: 'cope', end: 'start', side: 'top', length: 150, depth: 120 }); tx.addHole('m1', { face: 'web', x: 60, y: -100, d: 22 }); });
  refused(c, (tx) => E.addHoleArray(tx, [k.A], { x: 60, y: 100, d: 22 }), 'edit.err.holes-off', {}, 'a hole in a cope');
  refused(c, (tx) => E.addHoleArray(tx, [k.A], { x: 60, y: 40, face: 'top', d: 22 }), 'edit.err.holes-off', {}, 'a flange hole where the flange is coped away');
  refused(c, (tx) => E.addHoleArray(tx, [k.A], { x: 70, y: -100, d: 22 }), 'edit.err.holes-over', {}, 'a hole that runs into another');
  refused(c, (tx) => E.addHoleArray(tx, [k.A], { x: 60, y: -100, d: 26 }), 'edit.err.holes-over', {}, 'a larger hole over one that is there');
  ok(c.change('h', (tx) => E.addHoleArray(tx, [k.A], { x: 60, y: -20, d: 22 })).holes === 1 && c.change('h', (tx) => E.addHoleArray(tx, [k.A], { x: 60, y: 40, face: 'bottom', d: 22 })).holes === 1, 'under the cope, and in the other flange, they go in');
});

await part('neighbours that are locked, and weld settings', async () => {
  const { m, id } = make((tx, add) => {
    add('C', { type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] }); add('A', beam([0, 0, 3000], [6000, 0, 3000])); add('B', beam([0, 3000, 3000], [6000, 3000, 3000])); add('D', beam([-3000, 3000, 3000], [0, 3000, 3000]));
    tx.addConnection({ type: 'endplate', beam: 'm2', end: 'end', column: 'm1' }); tx.setLocked(['m1'], true); tx.setWeldOverride('asm', 'm3', { cls: 'EXC4' });
  });
  refused(m, (tx) => E.splitMembers(tx, [id.A], { kind: 'equal', n: 2 }), 'edit.err.locked-other', { name: id.C }, 'its connection to a locked column would go to the new piece');
  const j = m.change('join', (tx) => E.joinMembers(tx, [id.D, id.B]));
  ok(j.id === id.D && m.state.weldQc?.asm?.[id.D]?.cls === 'EXC4' && !m.state.weldQc.asm[id.B], 'the execution class of the member that goes stays on the joined one');
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.A, id.D], { kind: 'distance', x: 2000 }));
  ok(r.done.join() === id.D && r.skipped[0].why === t('edit.err.locked-other', { name: id.C }), 'of two, the one held by a locked member is left and told, the other is split');
  m.change('cls', (tx) => tx.setWeldOverride('asm', r.pieces[1], { cls: 'EXC2' }));
  refused(m, (tx) => E.joinMembers(tx, r.pieces), 'edit.err.join-weld', {}, 'two execution classes');
});

await part('filter', async () => {
  const { m, id } = make((tx, add) => {
    add('B1', beam([0, 0, 0], [3000, 0, 0])); add('B2', beam([0, 1000, 0], [6000, 1000, 0], { profile: 'W12x26' })); add('B3', beam([0, 2000, 0], [6000, 2000, 0], { material: 'S355', phase: 2 }));
    add('C1', { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); add('P1', { type: 'plate', profile: 'PL10x100', start: [1000, 0, 200], end: [1200, 0, 200] });
    tx.addConnection({ type: 'baseplate', column: 'm4' }); tx.setAttach(['m5'], 'm1'); tx.setLocked(['m1'], true);
  });
  const B = build(m.state), marks = markParts(B), name = new Map(Object.entries(id).map(([k, v]) => [v, k]));
  const f = (crit, o = {}) => filterMembers(m.state, crit, { built: B, marks, ...o })?.map((x) => name.get(x.id)).join();
  ok(f({}) === undefined && filterMembers(m.state, { profile: ' , ' }) === null, 'nothing asked: null');
  ok(f({ types: ['beam'] }) === 'B1,B2,B3', 'by type');
  ok(f({ profile: 'w12*' }) === 'B2,C1' && f({ profile: 'W16x26, PL*' }) === 'B1,B3,P1' && f({ profile: 'W1' }) === '', 'by profile: * and commas');
  ok(f({ types: ['beam'], profile: 'W12*' }) === 'B2' && f({ types: ['column'], profile: 'W16*', match: 'any' }) === 'B1,B3,C1', 'all of them, or any');
  ok(f({ material: 's355' }) === 'B3' && f({ phases: [2] }) === 'B3', 'by material and phase');
  ok(f({ min: 3000, max: 5999 }) === 'B1,C1' && f({ max: 200 }) === 'P1', 'by length, ends counted');
  ok(f({ locked: true }) === 'B1,P1' && f({ connected: true }) === 'C1' && f({ connected: false, types: ['beam'] }) === 'B1,B2,B3', 'locked with its assembly; with and without connections');
  ok(f({ mark: marks.partMark.get(id.B2) }) === 'B2' && f({ mark: marks.asmMark.get(id.B1) + ',nothing' }).includes('P1'), 'by part mark, and by assembly mark');
  ok(f({ types: ['beam'] }, { hidden: new Set([2]) }) === 'B1,B2' && f({ phases: [2] }, { hidden: new Set([2]) }) === 'B3', 'a hidden phase is left out unless it is asked for');
  const t0 = Date.now(); ok(f({ profile: '*'.repeat(200) + 'q' }) === '' && f({ profile: '*1*x*6' }) === 'B1,B2,B3' && f({ profile: 'W16x26*26' }) === '' && Date.now() - t0 < 2000, 'many *s are no trouble, and two words do not share a letter');
  const cur = [{ kind: 'member', id: id.B1 }, { kind: 'footing', id: 'f1' }], got = [m.member(id.B1), m.member(id.B2)], ids = (l) => l.map((r) => name.get(r.id) || r.id).join();
  ok(ids(combine(cur, got, 'replace')) === 'B1,B2' && ids(combine(cur, got, 'add')) === 'B1,f1,B2' && ids(combine(cur, got, 'remove')) === 'f1' && ids(combine(cur, got, 'keep')) === 'B1', 'replace, add, remove, keep');
});

await part('the assistant, the page and the words', async () => {
  const { m, id } = make((tx, add) => { add('A', beam([0, 0, 3000], [5000, 0, 3000])); add('C', { type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] }); });
  let sel = [];
  const Ag = await load('agents.js'), T = Object.fromEntries(Ag.detailTools({ model: () => m, built: () => build(m.state), marks: () => markParts(build(m.state)), selected: () => sel, select: (r) => { sel = r; return r.length; }, busy: () => null }).map((x) => [x.name, x]));
  const a = T.member_trim.run({ ids: [id.A], to: { member: id.C, at: 'line' } });
  near(a.members[0].end, [6000, 0, 3000], 'member_trim');
  ok(m.undoStack.at(-1).label === 'Assistant: trim members', 'is a step named as the assistant’s');
  const s = T.member_split.run({ ids: [id.A], pieces: 2 });
  ok(s.pieces.length === 2 && T.member_join.run({ ids: s.pieces.map((p) => p.id) }).joined === 2, 'member_split and member_join');
  ok(T.hole_array_add.run({ ids: [id.A], x: 100, d: 22, cols: 2, pitch: 80 }).added === 2, 'hole_array_add');
  T.selection_filter.run({ types: ['column'] }); ok(sel.length === 1 && sel[0].id === id.C, 'selection_filter selects');
  { const F = Ag.detailTools({ model: () => m, built: () => build(m.state), marks: () => markParts(build(m.state)), selected: () => [], select: (x) => x.length, busy: () => null, hidden: () => new Set([1]) }).find((x) => x.name === 'selection_filter'), g = F.run({ types: ['column'] }); ok(g.matching === 0 && g.leftOutHiddenPhases === 1, 'and leaves out, and counts, what is in a hidden phase'); }
  let said = ''; try { T.member_split.run({ ids: [id.A] }); } catch (e) { said = e.message; } ok(/one of/.test(said), 'member_split says what it needs');
  // the file reads back the same
  const back = new Md.Model(Md.readModel(m.toJSON()).state); ok(places(back.state).join() === places(m.state).join() && back.state.members.length === m.state.members.length, 'saved and opened again');
  const ui = read('ui.inc'), dc = read('detailcraft.js'), { COMMANDS, STYLES } = await load('input-detailcraft.js');
  for (const k of ['trim', 'split', 'join', 'holes-array', 'select-filter']) {
    ok(ui.includes(`data-act="${k}"`) && dc.includes(`case '${k}'`), k + ' is in Edit › More and does something');
    if (COMMANDS) ok(COMMANDS.some((c) => c.id === 'edit.' + k), k + ' is a command');
    if (STYLES) for (const [n, st] of Object.entries(STYLES)) if (st.tabs) ok(JSON.stringify(st.tabs).includes('edit.' + k), `${k} has a place in the ${n} style`);
  }
  // every message the two modules and the page's side use is there, in the three languages
  const used = new Set([...read('edit-members.js').matchAll(/no\('([a-z-]+)'/g)].map((x) => 'edit.err.' + x[1]));
  for (const x of read('edit-ui.js').matchAll(/tr\('((?:edit|filter)\.[a-z.-]+[a-z])'/g)) used.add(x[1]);
  ok(used.size > 90, 'the words are found: ' + used.size);
  for (const l of ['en', 'es-MX', 'es-ES']) { const d = JSON.parse(read(`lang/${l}.json`)), miss = [...used].filter((k) => !(k in d)); ok(!miss.length, l + ' lacks ' + miss.join(', ')); }
});

console.log(`detailcraft edit members: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
