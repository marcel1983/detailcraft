#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-read.mjs — a joint modeled by hand, or made by a connection, measured (app/own-read.js), made into a connection of the user's (own-propose.js),
 * put in the place of its pieces (own-use.js) and compared piece by piece with them (own-same.js): the same plates, holes, bolts, welds, weights and marks.
 * Run: node bin/test-detailcraft-own-read.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, Mk, R, P, U, Pl, H, Df, Tr, G, Ap] = await Promise.all(['model.js', 'build.js', 'marks.js', 'own-read.js', 'own-propose.js', 'own-use.js', 'plate.js', 'hand-welds.js', 'own-def.js', 'transform.js', 'geom.js', 'own-apart.js'].map(load));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));

// ---- modeling by hand ----
const plate = (tx, start, end, thick, t, w, more = {}) => tx.addMember({ type: 'plate', profile: 'PL' + t + 'x' + w, material: 'A36', start, end, position: 'middle', rotation: Pl.rotationFor(start, end, thick), ...more });
/** A hole through each of `ids` and a bolt, at a place and along a way. */
function bolt(m, ids, at, way, { d = 20, hole = 22, length = 50, grade = 'A325' } = {}) {
  const b = B.build(m.state);
  m.change('bolt', (tx) => {
    for (const id of ids) {
      const p = b.byId.get(id), q = G.toLocal(p.frame, at, p.voff), along = Math.abs(G.dot(p.frame.v, way)) > 0.9;
      const face = p.profile.kind === 'PL' ? 'plate' : along ? (q.v > 0 ? 'top' : 'bottom') : 'web';
      tx.addHole(id, { face, x: q.x, y: face === 'web' ? q.v : q.u, d: hole });
    }
    tx.addBolt({ d, length, grade, kind: 'BOLT', head: at, axis: way });
  });
}
function weld(m, a, b, path, more = {}) { m.change('weld', (tx) => tx.addWeld({ on: [a, b], at: H.seat(B.build(m.state).byId.get(b), path), type: 'fillet', size: 6, ...more })); }

/** Read, proposed, tried and put in place; every way it can differ is a failure. */
function takeOver(m, name, pieces, opt = {}) {
  const built = B.build(m.state), r = opt.conn ? R.readConnection(m.state, built, opt.conn) : R.readJoint(m.state, built, { pieces }); if (r.error) { ok(false, name + ': it is read', r.error); return null; }
  const { own, asks } = P.proposeOwn(r, { name }), c = Df.cleanOwn(own); if (c.error) { ok(false, name + ': the proposal is a definition', JSON.stringify(c.error)); return null; }
  const text = m.toJSON(), tried = U.tryOwn(m.state, built, r, own); same(m.toJSON(), text, name + ': trying changes nothing'); same(tried.differs, [], name + ': the same steel');
  if (!tried.ok) return { r, own, asks };
  // the marks, too: what a shop would cut twice has one mark
  const [ma, mb] = tried.marks(), names = (list, mk) => list.map((x) => mk.partMark.get(x.p.id)).sort(); if (!opt.conn) same(names(tried.is.list, mb).length, names(tried.was.list, ma).length, name + ': every piece has a mark');
  const sum = (l) => Math.round(l.reduce((s, x) => s + x.p.weight, 0) * 100) / 100; same(sum(tried.is.list), sum(tried.was.list), name + ': the weight');
  for (const a of asks) for (const o of a.options) { const q = U.tryOwn(m.state, built, r, P.answer(own, a.at, o)); same(q.differs, [], name + ': the same with the answer “' + o.text + '”'); }
  let made; m.change('own', (tx) => { made = U.putInPlace(tx, r, own); }); same(B.build(m.state).problems.filter((p) => p.ref === made.conn && !built.problems.some((q) => q.text === p.text)).map((p) => p.text), [], name + ': nothing to say');
  return { r, own, asks, conn: made.conn, id: made.own };
}

// ---- a shear plate at a column, the beam cut short of it by hand ----
function tabJoint({ beam = 'W12x26', welds = 'attach' } = {}) {
  const m = new M.Model(); let c, b, p;
  m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }); });
  const f = B.build(m.state).byId.get(c).profile.d / 2;
  m.change('y', (tx) => { b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [f + 12, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); });
  const Q = B.build(m.state).byId.get(b).profile, y = Q.tw / 2 + 5, z = 4000 - Q.d / 2;
  m.change('z', (tx) => { p = plate(tx, [f + 55, y, z - 110], [f + 55, y, z + 110], [0, 1, 0], 10, 110); });
  if (welds === 'attach') m.change('w', (tx) => tx.setAttach([p], c, 6)); else weld(m, c, p, [[f, y + 5, z - 110], [f, y + 5, z + 110]], { sides: 'both' });
  for (const k of [-75, 0, 75]) bolt(m, [p, b], [f + 60, y + 5, z + k], [0, -1, 0]);
  return { m, c, b, p, f };
}
for (const welds of ['attach', 'line']) {
  const x = tabJoint({ welds }), n = 'shear plate, ' + welds, q = takeOver(x.m, n, [x.p]); if (!q?.conn) continue;
  same([q.r.place, q.r.face, q.r.groups.length, q.r.groups[0].spots.length, q.r.from.move.length], ['column', 'flange', 1, 3, 1], n + ': what was read');
  same([x.m.state.members.length, x.m.state.bolts.length, x.m.member(x.b).start, x.m.member(x.b).holes.length, (x.m.state.welds || []).length], [2, 0, [0, 0, 4000], 0, 0], n + ': the loose pieces are gone and the beam goes to the column\'s line');
  same(q.own.pieces[0].y.lo, ['beam.yw1', 0], n + ': it follows the web'); same(q.own.pieces[0].x.lo, ['joint.x', 0], n + ': and stands on the column');
  same(x.m.state.ownConns.length, 1, n + ': one definition'); x.m.undo(); same([x.m.state.members.length, x.m.state.bolts.length, x.m.state.ownConns?.length || 0], [3, 3, 0], n + ': undo brings the pieces back');
  // the same on a deeper beam, by the alternative that grows with the bolts
  const grow = q.asks.find((a) => a.options.some((o) => /grows with them/.test(o.text))); ok(!!grow, n + ': asked whether it grows with its bolts', JSON.stringify(q.asks.map((a) => a.text)));
}

// ---- joints made by the connections of the app ----
function pairModel({ a, b, col = 'W10x49', beam = 'W12x26', support = 'column', rise = 0, rot = 0, bottom = 0 }) {
  const m = new M.Model(); let s, q;
  m.change('x', (tx) => {
    s = support === 'column' ? tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot, position: 'middle' }) : tx.addMember({ type: 'beam', profile: col, material: 'A992', start: [0, -3000, 4000], end: [0, 3000, 4000], rotation: 0, position: 'top' });
    q = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 4000 - bottom], end: [4000, 0, 4000 - bottom + rise], rotation: 0, position: 'top' });
  });
  return { m, s, q };
}
const CASES = [
  ['end plate at a column', {}, 'endplate'], ['end plate at a web', { rot: 90 }, 'endplate'], ['shear tab at a column', {}, 'sheartab'], ['shear tab at a web', { rot: 90, col: 'W12x65' }, 'sheartab'], ['shear tab at a tube', { col: 'HSS8x8x3/8' }, 'sheartab', { tubeWay: 1 }],
  ['shear tab at a girder, coped', { support: 'girder', col: 'W18x50' }, 'sheartab'], ['shear tab at a girder, lower', { support: 'girder', col: 'W18x50', bottom: 60 }, 'sheartab'], ['clip angles at a column', {}, 'clipangle'], ['clip angles at a girder', { support: 'girder', col: 'W18x50' }, 'clipangle'], ['moment connection', {}, 'moment'],
];
for (const [name, geo, type, params] of CASES) {
  const x = pairModel(geo); let id; x.m.change('c', (tx) => { id = tx.addConnection({ type, beam: x.q, end: 'start', column: x.s, ...(params ? { params } : {}) }); });
  const b = B.build(x.m.state), hard = b.problems.filter((p) => p.hard); if (hard.length) { ok(false, name + ': the joint is made', hard[0].text); continue; }
  const was = b.parts.filter((p) => p.conn === id).length, q = takeOver(x.m, name, null, { conn: id }); if (!q?.conn) continue;
  const now = B.build(x.m.state); same([now.parts.filter((p) => p.conn === q.conn).length, x.m.state.connections.length], [was, 1], name + ': as many pieces, one joint');
}
{ // a splice, and a base plate
  const m = new M.Model(); let a, b, c, id; m.change('x', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [0, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); b = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [4000, 0, 4000], end: [8000, 0, 4000], rotation: 0, position: 'top' }); c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 3000, 0], end: [0, 3000, 4000], rotation: 0, position: 'middle' }); });
  m.change('s', (tx) => { id = tx.addConnection({ type: 'splice', a, aEnd: 'end', b, bEnd: 'start' }); }); takeOver(m, 'splice', null, { conn: id });
  m.change('f', (tx) => { id = tx.addConnection({ type: 'baseplate', column: c }); }); takeOver(m, 'base plate', null, { conn: id });
}

// ---- more joints by hand ----
const faces = (m, id) => { const p = B.build(m.state).byId.get(id); return p; };
/** A seat: an angle under the beam with a stiffener plate of its own shape, bolted to the bottom flange. */
function seatJoint({ col = 'W10x49', beam = 'W12x26' } = {}) {
  const m = new M.Model(); let c, b, seat, stiff;
  m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }); });
  const C = faces(m, c), f = C.profile.d / 2; m.change('y', (tx) => { b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [f + 15, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); });
  const Q = faces(m, b).profile, low = 4000 - Q.d;
  m.change('s', (tx) => {
    seat = plate(tx, [f, 0, low - 6], [f + 120, 0, low - 6], [0, 0, 1], 12, 160, { name: 'Seat' });
    stiff = plate(tx, [f + 50, 0, low - 12], [f + 50, 0, low - 162], [0, 1, 0], 10, 100, { name: 'Stiffener', outline: { pts: [[0, 50], [0, -50], [150, 50]] } });
  });
  const S = faces(m, stiff), wide = S.frame.u[0] > 0 ? 1 : -1;
  m.change('o', (tx) => { tx.updateMember(stiff, { outline: { pts: [[0, -50 * wide], [0, 50 * wide], [50, 50 * wide], [150, -20 * wide], [150, -50 * wide]] } }); tx.setAttach([seat], c, 8); });
  weld(m, c, stiff, [[f, 5, low - 12], [f, 5, low - 162]], { sides: 'both' }); weld(m, seat, stiff, [[f, 5, low - 12], [f + 100, 5, low - 12]], { sides: 'both' });
  for (const s of [-1, 1]) bolt(m, [seat, b], [f + 75, s * 50, low - 12], [0, 0, 1], { d: 16, hole: 18, length: 45 });
  return { m, c, b, ids: [seat, stiff] };
}
{ const x = seatJoint(), q = takeOver(x.m, 'seat with a stiffener', x.ids); if (q) { same(q.own.pieces.map((p) => [p.name, p.on]), [['Seat', 'support'], ['Stiffener', q.own.pieces[1].on]], 'seat: the names are kept'); same(q.own.pieces[1].pts.length, 5, 'seat: its shape'); same(q.own.bolts.length, 1, 'seat: one group'); } }
/** Two angles bolted to the beam's web and to a girder, the beam coped. */
function angleJoint() {
  const m = new M.Model(); let g, b, two;
  m.change('x', (tx) => { g = tx.addMember({ type: 'beam', profile: 'W18x50', material: 'A992', start: [0, -3000, 4000], end: [0, 3000, 4000], rotation: 0, position: 'top' }); });
  const tw = faces(m, g).profile.tw; m.change('y', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [tw / 2 + 12, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); tx.addCut(b, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 35 }); });
  const Q = faces(m, b).profile, z = 4000 - Q.d / 2 - 15, L = 101.6;
  m.change('z', (tx) => {
    two = [1, -1].map((s) => { const id = tx.addMember({ type: 'beam', profile: 'L4x4x3/8', material: 'A36', start: [tw / 2 + L / 2, s * (Q.tw / 2 + L / 2), z - 100], end: [tw / 2 + L / 2, s * (Q.tw / 2 + L / 2), z + 100], rotation: 0, position: 'middle' }); return id; });
  });
  // turned until the heel is at the web and the girder
  for (const [i, id] of two.entries()) for (const rot of [0, 90, 180, 270]) { m.change('r', (tx) => tx.updateMember(id, { rotation: rot })); const p = faces(m, id), [u0, v0] = [Math.min(...p.profile.loops[0].map((q) => q[0])), Math.min(...p.profile.loops[0].map((q) => q[1]))], heel = G.toWorld(p.frame, 0, u0, v0, p.voff); if (Math.abs(heel[0] - tw / 2) < 1 && Math.abs(heel[1] - (i ? -1 : 1) * Q.tw / 2) < 1) break; }
  const t = 9.525; for (const k of [-60, 0, 60]) { bolt(m, [two[0], b, two[1]], [tw / 2 + 60, Q.tw / 2 + t, z + k], [0, -1, 0], { length: 60 }); }
  for (const s of [1, -1]) for (const k of [-60, 0, 60]) bolt(m, [two[s > 0 ? 0 : 1], g], [tw / 2 + t, s * (Q.tw / 2 + 65), z + k], [-1, 0, 0], { length: 55 });
  return { m, ids: two };
}
{ const x = angleJoint(), q = takeOver(x.m, 'two angles at a girder', x.ids); if (q) { same([q.r.place, q.r.pieces.length, q.own.copes.length, q.own.bolts.map((b) => b.through.length)], ['girder', 2, 1, [3, 2, 2]], 'angles: what was read'); } }
{ // a column's foot by hand, with a wing plate on each side
  const m = new M.Model(); let c, base, w; m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 20], end: [0, 0, 4000], rotation: 0, position: 'middle' }); base = plate(tx, [-200, 0, 10], [200, 0, 10], [0, 0, 1], 20, 350); });
  const h = faces(m, c).profile.bf / 2; m.change('y', (tx) => { w = [1, -1].map((s) => plate(tx, [-150, s * (h + 6), 95], [150, s * (h + 6), 95], [0, 1, 0], 12, 150)); tx.setAttach([base, ...w], c, 8); });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.change('h', (tx) => tx.addHole(base, { face: 'plate', x: 200 + sx * 150, y: sy * 125, d: 27 }));
  const q = takeOver(m, 'a foot with wing plates', [base, ...w]); if (q) same([q.r.place, q.own.bolts[0]?.open, q.own.pieces.length], ['foot', true, 3], 'foot: holes without bolts are kept');
}
{ // two beams end to end, plates on both sides of the web
  const m = new M.Model(); let a, b, two; m.change('x', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [0, 0, 4000], end: [3995, 0, 4000], rotation: 0, position: 'top' }); b = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [4005, 0, 4000], end: [8000, 0, 4000], rotation: 0, position: 'top' }); });
  const Q = faces(m, a).profile, z = 4000 - Q.d / 2; m.change('y', (tx) => { two = [1, -1].map((s) => plate(tx, [3850, s * (Q.tw / 2 + 5), z], [4150, s * (Q.tw / 2 + 5), z], [0, 1, 0], 10, 250)); });
  for (const X of [3900, 3960, 4040, 4100]) for (const k of [-80, 0, 80]) bolt(m, [...two, X < 4000 ? a : b], [X, Q.tw / 2 + 10, z + k], [0, -1, 0], { length: 55 });
  const q = takeOver(m, 'two beams end to end', two); if (q) same([q.r.place, q.own.bolts.length, Object.keys(q.own.ends || {}).length], ['pair', 2, 2], 'pair: what was read');
}

// ---- the definition of one joint in the place of others modeled by hand: turned, mirrored ----
{
  const x = tabJoint(), first = R.readJoint(x.m.state, B.build(x.m.state), { pieces: [x.p] }), { own } = P.proposeOwn(first, { name: 'Tab' });
  const all = [x.c, x.b, x.p].map((id) => ({ kind: 'member', id })), move = (xf) => { const m = new M.Model(structuredClone(x.m.state)); m.change('t', (tx) => Tr.transformRefs(tx, m.state, all, xf)); m.state.bolts = m.state.bolts.map((b) => ({ ...b, head: Tr.applyPt(xf, b.head), axis: Tr.applyDir(xf, b.axis) })); return m; };
  for (const [name, xf, side] of [['turned 90', Tr.rotateXf([0, 0, 0], 90), 0], ['turned 37', Tr.rotateXf([500, 0, 0], 37), 0], ['turned round', Tr.rotateXf([0, 0, 0], 180), 0], ['mirrored', Tr.mirrorXf([0, -500, 0], [0, 500, 0]), 1], ['mirrored along the beam', Tr.mirrorXf([-500, 0, 0], [500, 0, 0]), 1]]) {
    const m = move(xf), b = B.build(m.state);
    const r = R.readJoint(m.state, b, { pieces: [x.p] }); ok(!r.error, name + ': it is read', r.error); if (r.error) continue;
    same(U.tryOwn(m.state, b, r, own, { side }).differs, [], name + ': the first one\'s definition makes it'); ok(U.tryOwn(m.state, b, r, own, { side: 1 - side }).differs.length > 0, name + ': on the other side it is told apart');
  }
}
// ---- on another beam: by hand there, and by the definition with its numbers ----
{
  const x = tabJoint(), { own } = P.proposeOwn(R.readJoint(x.m.state, B.build(x.m.state), { pieces: [x.p] }), { name: 'Tab' });
  for (const beam of ['W16x36', 'W18x50']) { const y = tabJoint({ beam }), b = B.build(y.m.state), r = R.readJoint(y.m.state, b, { pieces: [y.p] }); same(U.tryOwn(y.m.state, b, r, own).differs, [], 'the same shear plate at a ' + beam); }
}

// ---- on a slope: by hand there, and by a definition made at a level beam that may climb ----
for (const rise of [300, 600]) {
  const m = new M.Model(), k = rise / 4000, cos = Math.cos(Math.atan(k)); let c, b, p;
  m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }); }); const f = faces(m, c).profile.d / 2, x0 = f + 12;
  m.change('y', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [x0, 0, 4000 + x0 * k], end: [4000, 0, 4000 + rise], rotation: 0, position: 'top' }); });
  const Q = faces(m, b).profile, y = Q.tw / 2 + 5, z = 4000 + (f + 60) * k - Q.d / 2 / cos; m.change('z', (tx) => { p = plate(tx, [f + 55, y, z - 110], [f + 55, y, z + 110], [0, 1, 0], 10, 110); tx.setAttach([p], c, 6); }); for (const q of [-75, 0, 75]) bolt(m, [p, b], [f + 60, y + 5, z + q], [0, -1, 0]);
  const flat = tabJoint(), { own } = P.proposeOwn(R.readJoint(flat.m.state, B.build(flat.m.state), { pieces: [flat.p] }), { name: 'Tab' }), built = B.build(m.state), r = R.readJoint(m.state, built, { pieces: [p] }); ok(!r.error, 'slope ' + rise + ': it is read', r.error); if (r.error) continue;
  same(U.tryOwn(m.state, built, r, { ...own, slope: 15 }).differs, [], 'slope ' + rise + ': the level one\'s definition makes the same steel'); ok(U.tryOwn(m.state, built, r, own).differs.length === 1, 'slope ' + rise + ': not when it is for level beams'); same(U.tryOwn(m.state, built, r, P.proposeOwn(r, { name: 'Own' }).own).differs, [], 'slope ' + rise + ': and one made there too');
}

// ---- what is refused, in words ----
{
  const say = (name, fn, has) => { const x = tabJoint(), ids = fn(x) || [x.p], text = x.m.toJSON(), r = R.readJoint(x.m.state, B.build(x.m.state), { pieces: ids }); ok(!!r.error && has.test(r.error), name, r.error || 'it was read'); same(x.m.toJSON(), text, name + ': nothing changed'); };
  say('a piece not square to the joint', (x) => { x.m.change('q', (tx) => { const m = tx.s.members.find((q) => q.id === x.p); tx.updateMember(x.p, { end: [m.end[0] + 30, m.end[1], m.end[2]] }); }); }, /not square/);
  say('nothing marked', () => ['none'], /./);
  say('pieces and no members', (x) => { x.m.change('q', (tx) => tx.removeMembers([x.c, x.b])); }, /./);
  say('an edge preparation', (x) => { x.m.change('q', (tx) => { tx.removeBolts(null); tx.addPrep(x.p, { edge: 0, type: 'bevel', angle: 45, land: 2, gap: 2 }); }); }, /./);
  const x = tabJoint(); same(R.sortMarked(x.m.state, [x.p, x.b, x.c]), { pieces: [x.p], members: [x.b, x.c] }, 'what is a piece and what a member');
}
// ---- taken apart, changed by hand, and made again ----
for (const [n, make] of [['shear plate', () => { const x = tabJoint({ welds: 'line' }); return [x.m, [x.p]]; }], ['shear plate, welded on', () => { const x = tabJoint(); return [x.m, [x.p]]; }], ['seat', () => { const x = seatJoint(); return [x.m, x.ids]; }], ['angles', () => { const x = angleJoint(); return [x.m, x.ids]; }]]) {
  const [m, ids] = make(), q = takeOver(m, n + ' (apart)', ids); if (!q?.conn) continue; const text = m.toJSON(), plan = Ap.planApart(m.state, q.conn); same(m.toJSON(), text, n + ': planning changes nothing'); ok(plan.ok, n + ': it can be taken apart', plan.why); if (!plan.ok) continue;
  let got; m.change('apart', (tx) => { got = Ap.takeApart(tx, B.build(m.state), m.state, q.conn); }); same([got.length, m.state.connections.length, m.state.ownConns.length], [ids.length, 0, 1], n + ': loose pieces, the definition kept');
  const b = B.build(m.state), r = R.readJoint(m.state, b, { pieces: got }); ok(!r.error, n + ': the pieces are read again', r.error); if (!r.error) same(U.tryOwn(m.state, b, r, P.proposeOwn(r, { name: n + ' again' }).own).differs, [], n + ': and made again');
}

console.log('own-read: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
