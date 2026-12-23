#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-hand.mjs — harder joints modeled by hand and made into a connection of the user's (app/own-read.js, own-propose.js, own-apart.js): pieces welded
 * to a bolted one whatever the order they were drawn in, assemblies whose pieces stand on one another, a triangular rib, a bracket on a column with no beam, ends and
 * plates that depend on the column's flanges, pieces alike on both sides, and one taken apart after a weld was added in the editor.
 * Run: node bin/test-detailcraft-own-hand.mjs. Exit 0 = pass.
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

const [T, E, S, K, C] = await Promise.all(['own-trial.js', 'own-edit.js', 'own-same.js', 'conn-kinds.js', 'constructability.js'].map(load));
const near = (a, b, name, tol = 0.6) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b), face = (m, id) => B.build(m.state).byId.get(id);
const col = (tx, profile, more = {}) => tx.addMember({ type: 'column', profile, material: 'A992', start: [0, 0, 0], end: [0, 0, 4000], rotation: 0, position: 'middle', ...more });
/** The same definition on other sections, by the trial copy: the joint, or why not. */
const on = (m, conn, own, sizes) => { const c = m.connection(conn), b = T.baseOf(m.state, c); return T.tryAt(T.withSizes(b, own, sizes), own); };

// ---- a bracket bolted to the column: what is welded to its back plate goes with it, whichever was drawn first ----
function bracket(order) {
  const m = new M.Model(); let c, b, ids = {}; m.change('c', (tx) => { c = col(tx, 'W12x65'); });
  const f = face(m, c).profile.d / 2, top = 2500;   // the shelf's top
  m.change('b', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W8x31', material: 'A992', start: [f + 25, 0, top], end: [3000, 0, top], rotation: 0, position: 'bottom' }); });
  const make = {
    back: (tx) => { ids.back = plate(tx, [f + 8, 0, top - 250], [f + 8, 0, top + 40], [1, 0, 0], 16, 200, { name: 'Back plate' }); },
    shelf: (tx) => { ids.shelf = plate(tx, [f + 16, 0, top - 8], [f + 196, 0, top - 8], [0, 0, 1], 16, 200, { name: 'Shelf' }); },
    rib: (tx) => { ids.rib = plate(tx, [f + 66, 0, top - 16], [f + 66, 0, top - 176], [0, 1, 0], 12, 100, { name: 'Rib' }); },
  };
  m.change('p', (tx) => { for (const k of order) make[k](tx); });
  const z = face(m, b), low = Math.min(z.start[2], z.start[2]) ; ok(Math.abs(low - top) < 200, 'the beam is on the shelf');
  for (const y of [-70, 70]) for (const h of [-215, -140]) bolt(m, [ids.back, c], [f + 16, y, top + h], [-1, 0, 0], { length: 65 });
  for (const y of [-60, 60]) bolt(m, [ids.shelf, b], [f + 110, y, top - 16], [0, 0, 1], { length: 55 });
  weld(m, ids.back, ids.shelf, [[f + 16, -100, top], [f + 16, 100, top]], { size: 8, sides: 'both' });
  weld(m, ids.back, ids.rib, [[f + 16, 6, top - 16], [f + 16, 6, top - 176]], { sides: 'both' }); weld(m, ids.shelf, ids.rib, [[f + 16, 6, top - 16], [f + 116, 6, top - 16]], { sides: 'both' });
  return { m, c, b, ids };
}
for (const order of [['back', 'shelf', 'rib'], ['rib', 'shelf', 'back'], ['shelf', 'back', 'rib']]) {
  const x = bracket(order), n = 'bracket drawn ' + order.join(', '), q = takeOver(x.m, n, Object.values(x.ids)); if (!q) continue;
  const at = Object.fromEntries(q.own.pieces.map((p) => [p.name, p])), nameOf = (k) => q.own.pieces.find((p) => p.key === k)?.name || k;
  same([at['Back plate'].on, nameOf(at.Shelf.on), ['Back plate', 'Shelf'].includes(nameOf(at.Rib.on))], [undefined, 'Back plate', true], n + ': the bolted plate carries the others');
}

// ---- two ears on the cap of a tube, all of it one assembly with the column ----
{
  const m = new M.Model(); let c, cap, ears; m.change('c', (tx) => { c = col(tx, 'HSS8x8x3/8', { material: 'A500 Gr B' }); });
  m.change('p', (tx) => {
    cap = plate(tx, [-160, 0, 4010], [160, 0, 4010], [0, 0, 1], 20, 320, { name: 'Cap' });
    ears = [1, -1].map((s) => plate(tx, [0, s * 51, 4020], [0, s * 51, 4180], [0, 1, 0], 12, 140, { name: s > 0 ? 'Ear' : 'Other ear' })); tx.setAttach([cap, ...ears], c, 6); for (const e of ears) tx.addHole(e, { face: 'plate', x: 100, y: 0, d: 24 });
  });
  const q = takeOver(m, 'ears on a cap', [ears[0], cap, ears[1]]); if (q) {
    const capKey = q.own.pieces.find((p) => p.name === 'Cap').key; same(q.own.pieces.filter((p) => /[Ee]ar/.test(p.name)).map((p) => p.on), [capKey, capKey], 'the ears stand on the cap'); same(q.own.pieces[0].name, 'Cap', 'and come after it');
    const w = B.build(m.state).welds.filter((x) => x.conn === q.conn), per = face(m, c).profile.perimeter; near(w.find((x) => x.between.includes(c)).length, per, 'the cap is welded round the tube', 1); same(w.filter((x) => !x.between.includes(c)).map((x) => Math.round(x.length)), [280, 280], 'each ear on both sides');
    const y = q.own.pieces.filter((p) => /[Ee]ar/.test(p.name)).map((p) => p.y), dist = JSON.stringify(y).match(/=-?(dist\d+)/g)?.map((s) => s.replace(/=-?/, '')); ok(dist?.length === 2 && dist[0] === dist[1] && y.every((s) => /column\.ym/.test(JSON.stringify(s))), 'both are held to the middle by one distance', JSON.stringify(y));
    const other = on(m, q.conn, q.own, { column: 'HSS10x10x3/8' }), ys = ears.map((_, i) => other.built?.parts.filter((p) => p.conn === 'j1' && p.role !== 'Cap')[i]?.start[1]).sort((a, b) => a - b); ok(other.ok, 'on another tube', other.why); near(ys[0], -51, 'the ears stay where they were'); near(ys[1], 51, 'the other too');
    const ap = Ap.planApart(m.state, q.conn); ok(ap.ok, 'it can be taken apart', ap.why);
  }
}

// ---- a plain triangular rib, drawn along any of its sides ----
for (const turn of [0, 1, 2]) for (const arc of [false, true]) {
  const m = new M.Model(); let c, seat, rib; m.change('c', (tx) => { c = col(tx, 'W10x49'); }); const f = face(m, c).profile.d / 2;
  m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [f + 15, 0, 2006], end: [3000, 0, 2006], rotation: 0, position: 'bottom' }));
  m.change('s', (tx) => { seat = plate(tx, [f, 0, 2000], [f + 150, 0, 2000], [0, 0, 1], 12, 160, { name: 'Seat' }); });
  // corners in the model, then the plate drawn along one of its sides
  const P = [[f, 0, 1994], [f + 140, 0, 1994], [f, 0, 1794]], A = P[turn], Z = P[(turn + 1) % 3], X = G.norm(G.sub(Z, A)), L = G.len(G.sub(Z, A)); m.change('r', (tx) => { rib = plate(tx, A, Z, [0, 1, 0], 12, 100, { name: 'Rib' }); });
  const F = face(m, rib).frame, q2 = P.map((p) => [G.dot(G.sub(p, A), F.x), G.dot(G.sub(p, A), F.u)]), l = [0, 1, 2].map((i) => q2[(turn + i) % 3]), pts = l.map((p, i) => [...p, ...(arc && (turn + i) % 3 === 1 ? [0.15 * (1)] : [])]);
  m.change('o', (tx) => { tx.updateMember(rib, { outline: { pts } }); tx.setAttach([seat, rib], c, 6); }); const n = 'a triangular rib, side ' + turn + (arc ? ', with an arc' : ''); void X; void L;
  const q = takeOver(m, n, [seat, rib]); if (!q) continue; const d = q.own.pieces.find((p) => p.name === 'Rib'); same([d.pts.length, Object.values(d.x).length], [3, 2], n + ': its three corners');
  const w = B.build(m.state).welds.filter((x) => x.conn === q.conn && x.between.includes(c)).map((x) => Math.round(x.length)).sort((a, b) => a - b); same(w, [320, 400], n + ': the welds on the column');
}
{ const m = new M.Model(); let c, p; m.change('c', (tx) => { c = col(tx, 'W10x49'); p = plate(tx, [130, 0, 1000], [230, 0, 1090], [0, 1, 0], 10, 100); tx.setAttach([p], c, 6); }); const r = R.readJoint(m.state, B.build(m.state), { pieces: [p] }); ok(/not square/.test(r.error || ''), 'a slanted rectangle is still refused', r.error); }

// ---- a bracket on a column, no beam yet: anywhere along it, and more than one ----
for (const h of [600, 2100, 3300]) {
  const m = new M.Model(); let c, two; m.change('c', (tx) => { c = col(tx, 'W10x49'); }); const f = face(m, c).profile.d / 2;
  m.change('p', (tx) => { two = [plate(tx, [f, 0, h], [f + 150, 0, h], [0, 0, 1], 16, 180, { name: 'Shelf' }), plate(tx, [f + 60, 0, h - 8], [f + 60, 0, h - 158], [0, 1, 0], 12, 120, { name: 'Rib' })]; tx.setAttach(two, c, 6); tx.addConnection({ type: 'baseplate', column: c }); });
  const q = takeOver(m, 'a bracket at ' + h, two); if (!q) continue; same([q.own.place, q.own.adds], [h < 2000 ? 'foot' : 'top', true], h + ': it only adds steel');
  const dist = q.own.nums.find((n) => n.key.startsWith('dist')); ok(!!dist, h + ': its height is a number', JSON.stringify(q.own.nums)); const at = (id) => B.build(m.state).parts.find((p) => p.conn === id && p.role === 'Shelf')?.start[2];
  near(at(q.conn), h, h + ': where it was'); let second; m.change('two', (tx) => { second = tx.addConnection({ type: 'ownfoot', column: c, end: m.connection(q.conn).end, extra: { own: q.id, set: { [dist.key]: dist.v + 400 } } }); });
  near(Math.abs(at(second) - h), 400, h + ': a second one, higher or lower'); let e = null; try { m.change('three', (tx) => tx.addConnection({ type: 'ownfoot', column: c, end: m.connection(q.conn).end, extra: { own: q.id } })); } catch (x) { e = x; } ok(!!e, h + ': not twice in the same place');
  same(B.build(m.state).problems.filter((p) => p.hard).length, 0, h + ': nothing is refused'); const lone = structuredClone(m.state); lone.connections = lone.connections.filter((x) => x.type !== 'baseplate'); same([K.footed(m.state).has(c), K.footed(lone).has(c)], [true, false], h + ': it does not stand for a base plate');
}

// ---- at a column's web: the beam ends past the flanges, and so does the plate ----
{
  const m = new M.Model(); let c, b, p; m.change('c', (tx) => { c = col(tx, 'W14x90', { rotation: 90 }); }); const C0 = face(m, c).profile, tip = C0.bf / 2, web = C0.tw / 2, x0 = tip + 12;
  m.change('b', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W18x50', material: 'A992', start: [x0, 0, 3000], end: [5000, 0, 3000], rotation: 0, position: 'top' }); }); const Q = face(m, b).profile, z = 3000 - Q.d / 2, y = Q.tw / 2 + 5, end = x0 + 100;
  m.change('p', (tx) => { p = plate(tx, [web, y, z], [end, y, z], [0, 1, 0], 10, 295, { name: 'Shear plate' }); tx.setAttach([p], c, 8); }); for (const k of [-112.5, -37.5, 37.5, 112.5]) bolt(m, [p, b], [end - 40, y + 5, z + k], [0, -1, 0], { length: 55 });
  const q = takeOver(m, 'at a web', [p]); if (q) {
    same(q.own.ends.beam[0], 'support.x1', 'the end is held to the flange tips'); same(q.own.pieces[0].x.hi, ['beam.x0', 100], 'the plate reaches past the end of the beam'); ok(q.asks.some((a) => a.at === 'ends.beam' && a.options.length === 2) && q.asks.some((a) => a.at === 'pieces.p1.x' && a.options.length === 2), 'both are asked', JSON.stringify(q.asks.map((a) => a.at)));
    const other = on(m, q.conn, q.own, { support: 'W14x145' }), P = other.built.byId.get('j1.p1'), S1 = other.built.byId.get(c).profile; ok(other.ok, 'at a wider column', other.why); near(P?.length > P?.profile.b ? P.length : P?.profile.b, S1.bf / 2 + 12 + 100 - S1.tw / 2, 'the plate is longer there', 1); same(other.says, [], 'and nothing runs into the flanges');
    near(B.build(m.state).welds.find((w) => w.conn === q.conn).length, 590, 'the weld is as long as the plate is high, on both sides');
    const small = on(m, q.conn, q.own, { support: 'W10x49', beam: 'W12x26' }); ok([small.why, ...small.says].some((s) => /same space|flange|outside/.test(s)), 'too tall for a small beam: it is said', JSON.stringify([small.why, small.says]));
  }
}

// ---- a weld added in the editor, then taken apart ----
{
  const m = new M.Model(); let c, b; m.change('c', (tx) => { c = col(tx, 'W10x49'); b = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 0, 3000], end: [4000, 0, 3000], rotation: 0, position: 'top' }); });
  const DEF = { name: 'Tab and rib', place: 'column', face: 'flange', nums: [], ends: { beam: ['joint.x', 12] }, pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: 10 }, z: { mid: ['beam.zm', 0], size: 220 } }, { key: 'p2', name: 'Rib', on: 'support', steel: 'A36', thick: '+z', long: '+x', x: { lo: ['joint.x', 0], size: 80 }, y: { lo: ['p1.y1', 0], size: 60 }, z: { mid: ['p1.zm', 40], size: 8 } }],
    bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: 3, step: 80 }, d: 16, hole: 18, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }], welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, along: true }] };
  const a = E.addWeld(E.addWeld(DEF, 'p2', 'support').own, 'p2', 'p1').own; let id; m.change('j', (tx) => { id = tx.addConnection({ type: 'ownend', beam: b, end: 'start', column: c, extra: { own: tx.putOwn(a) } }); });
  const was = B.build(m.state), w = was.welds.filter((x) => x.conn === id); same(w.map((x) => Math.round(x.length)), [440, 120, 160], 'each weld is as long as its pieces touch, on both sides'); same(was.problems.filter((x) => x.ref === id).map((x) => x.text), [], 'nothing to say');
  const plan = Ap.planApart(m.state, id); ok(plan.ok, 'it can be taken apart', plan.why); if (plan.ok) { let got; m.change('a', (tx) => { got = Ap.takeApart(tx, was, m.state, id); }); const r = R.readJoint(m.state, B.build(m.state), { pieces: got }); ok(!r.error, 'and read again', r.error); if (!r.error) same(U.tryOwn(m.state, B.build(m.state), r, P.proposeOwn(r, { name: 'Again' }).own).differs, [], 'and made again'); }
}
void S; void C;
console.log('own-hand: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
