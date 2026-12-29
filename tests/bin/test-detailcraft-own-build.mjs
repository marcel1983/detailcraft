#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-build.mjs — joints made with a connection of the user's (app/own-def.js, own-solve.js, own-make.js, conn-own.js): where its
 * steel comes out on other sizes, faces, slopes, drawn from the other end, on the other side; what it refuses; the file, undo, copy, mirror, lock, cache.
 * Run: node bin/test-detailcraft-own-build.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [K, M, B, Mk, Clip, Tr, D, Pl, G, Cl, Fd, Pt, Pr] = await Promise.all(['conn-kinds.js', 'model.js', 'build.js', 'marks.js', 'clipboard.js', 'transform.js', 'own-def.js', 'own-places.js', 'geom.js', 'clash.js', 'field-details.js', 'plate.js', 'profiles.js'].map(load));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const near = (a, b, name, tol = 0.01) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const refused = (fn, name, has = '') => { let e = null; try { fn(); } catch (x) { e = x; } ok(!!e && e.message.includes(has), name, e?.message || 'it was taken'); return e?.message || ''; };

/** A plate on the column's flange beside the beam's web, with one row of bolts: a shear plate as a person would describe it. */
const TAB = {
  name: 'My shear plate', place: 'column', face: 'flange', slope: 20,
  nums: [{ key: 'gap', name: 'Gap', v: 12, min: 5, max: 40 }, { key: 'rows', name: 'Rows', v: 3, whole: true, min: 2, max: 8 }, { key: 'step', name: 'Spacing', v: 75 }, { key: 'edge', name: 'Edge', v: 35 }, { key: 't', name: 'Thickness', v: 10 }],
  ends: { beam: ['joint.x', '=gap'] },
  pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: '=t' }, z: { mid: ['beam.zm', 0], size: '=(rows-1)*step+2*edge' } }],
  bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: '=rows', step: '=step' }, d: 20, hole: 22, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }],
  welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, line: [[['joint.x', 0], ['p1.y1', 0], ['p1.z0', 0]], [['joint.x', 0], ['p1.y1', 0], ['p1.z1', 0]]] }],
};
function base({ beam = 'W12x26', col = 'W10x49', back = false, rise = 0, rot = 0, dir = [1, 0] } = {}) {
  const m = new M.Model(); let ids;
  m.change('x', (tx) => {
    const c = tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot, position: 'middle' });
    const a = [0, 0, 4000], b = [4000 * dir[0], 4000 * dir[1], 4000 + rise];
    ids = [tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: back ? b : a, end: back ? a : b, rotation: 0, position: 'top' }), c];
  });
  return { m, beam: ids[0], col: ids[1], end: back ? 'end' : 'start' };
}
const put = (x, def = TAB, extra = {}) => { let id; x.m.change('own', (tx) => { const own = tx.putOwn(def); id = tx.addConnection({ type: 'ownend', beam: x.beam, end: x.end, column: x.col, extra: { own, ...extra } }); }); return id; };
const made = (x, id) => { const b = B.build(x.m.state); return { b, p: b.byId.get(id + '.p1'), bolts: b.bolts.filter((q) => q.conn === id), welds: b.welds.filter((q) => q.conn === id), bad: b.problems.filter((q) => q.ref === id) }; };

// ---- where it comes out ----
for (const s of [{}, { back: true }, { beam: 'W16x36', col: 'W14x90' }, { dir: [0, 1], rot: 90 }, { dir: [-1, 0] }]) {
  const x = base(s), id = put(x), r = made(x, id), n = JSON.stringify(s), half = r.b.byId.get(x.col).profile.d / 2, tw = r.b.byId.get(x.beam).profile.tw;
  ok(!!r.p, n + ': the plate is made', r.bad.map((q) => q.text).join(' ')); if (!r.p) continue;
  const dir = s.dir || [1, 0], out = (p) => p[0] * dir[0] + p[1] * dir[1], right = (p) => p[0] * -dir[1] + p[1] * dir[0], B0 = r.b.byId.get(x.beam);
  near(r.p.length, 220, n + ': as tall as its rows ask'); near(r.p.profile.t, 10, n + ': its thickness'); near(out(r.p.start), half + 55, n + ': it stands on the flange');
  near(Math.abs(right(r.p.start)), tw / 2 + 5, n + ': beside the web'); near(right(r.p.start), tw / 2 + 5, n + ': always on the same side of a person who looks at the column');
  near((r.p.start[2] + r.p.end[2]) / 2, 4000 - B0.profile.d / 2, n + ': on the middle of the beam');
  same([r.bolts.length, r.p.holes.length, B0.holes.length, r.bolts[0].length], [3, 3, 3, Math.ceil((10 + tw + 30) / 5) * 5], n + ': three bolts, their holes and the length for this web');
  near(r.bolts[0].grip, 10 + tw, n + ': the grip'); near(r.welds[0].length, 440, n + ': the weld on both sides');
  near(Math.min(out(B0.start), out(B0.end)), half + 12, n + ': the beam stops at its gap');
  same(r.bad.map((q) => q.text), [], n + ': nothing to say');
}
{ // a slope: the plate stays plumb, the bolts on the beam's own line, the nearest corner of the beam at its gap
  const far = { ...TAB, pieces: [{ ...TAB.pieces[0], x: { lo: ['joint.x', 0], size: 150 } }], bolts: [{ ...TAB.bolts[0], a: { at: [['joint.x', 100]] } }] };
  ok(/cut open by an edge of the beam/.test(made(...(() => { const x = base({ rise: 700 }); return [x, put(x)]; })()).bad.map((q) => q.text).join()), 'a hole the slanted end of the beam cuts open is refused');
  const x = base({ rise: 700 }), id = put(x, far), r = made(x, id), C = r.b.byId.get(x.col), P = r.b.byId.get(x.beam), k = 700 / 4000;
  ok(!!r.p && Math.abs(r.p.frame.x[2]) > 0.9999, 'on a slope the plate is plumb', r.bad.map((q) => q.text).join(' '));
  if (r.p) {
    const mid = r.bolts[1].head, on = G.toLocal(P.frame, mid, P.voff); near(on.v, 0, 'its middle bolt is on the beam\'s line');
    const h = P.profile.d / 2, w = P.profile.bf / 2, x0 = Math.min(...[[-w, -h], [w, h], [-w, h], [w, -h]].map(([u, v]) => G.toWorld(P.frame, 0, u, v, P.voff)[0])); near(x0, C.profile.d / 2 + 12, 'the nearest corner stops at the gap');
  }
  x.m.change('steep', (tx) => tx.updateMember(x.beam, { end: [4000, 0, 5600] }));
  const bad = made(x, id).bad; ok(bad.some((q) => q.hard && /slopes up to 20°; this beam slopes 21\.8°/.test(q.text)), 'steeper than it may be is refused with both numbers', bad.map((q) => q.text).join());
}
{ // own numbers, the other side, limits, several faults
  const x = base(), id = put(x, TAB, { set: { rows: 4, gap: 20 }, side: 1 }), r = made(x, id), tw = r.b.byId.get(x.beam).profile.tw;
  same([r.bolts.length, Math.round(r.p.length)], [4, 295], 'a joint has its own numbers'); near(r.p.start[1], -(tw / 2 + 5), 'on the other side');
  const say = (extra) => { x.m.change('y', (tx) => tx.setConnFields(id, { extra: { own: x.m.connection(id).extra.own, ...extra } })); const q = made(x, id); ok(!q.p && !q.bolts.length, 'nothing is made: ' + JSON.stringify(extra)); return q.bad.map((z) => z.text).join(' '); };
  ok(/“Gap” is 2; it may not be less than 5/.test(say({ set: { gap: 2 } })), 'less than the least'); ok(/whole number/.test(say({ set: { rows: 2.5 } })), 'half a row');
  ok(/outside the steel of the beam/.test(say({ set: { rows: 8 } })), 'rows that run off the web'); ok(/size of 0/.test(say({ set: { t: 0 } })), 'a plate of no thickness');
  x.m.change('z', (tx) => tx.setConnFields(id, { extra: { own: x.m.connection(id).extra.own } })); ok(!!made(x, id).p, 'put back, it is made again');
}
{ // places that do not serve
  const text = (s, def = TAB) => { const x = base(s), r = made(x, put(x, def)); ok(!r.p, 'not made ' + JSON.stringify(s)); return r.bad.map((q) => q.text).join(' '); };
  ok(/for a column's flange; this beam meets the web/.test(text({ rot: 90 })), 'at the web'); ok(/square to its support; this one is 8\.1° off/.test(text({ dir: [1, 1 / 7] })), 'skewed', text({ dir: [1, 1 / 7] }));
  ok(/for a level beam; this one slopes 8\.5°/.test(text({ rise: 600 }, { ...TAB, slope: undefined })), 'a slope that was not allowed');
  ok(/On a sloped beam only the middle/.test(text({ rise: 600 }, { ...TAB, pieces: [{ ...TAB.pieces[0], z: { hi: ['beam.z1', -40], size: 220 } }] })), 'the top of a sloped beam cannot be followed');
  ok(/has none/.test(text({ beam: 'L4x3x1/4' }, { ...TAB, pieces: [{ ...TAB.pieces[0], z: { lo: ['beam.zi0', 0], hi: ['beam.zi1', 0] } }] })), 'a face the section does not have');
  ok(/goes round in a circle/.test(text({}, { ...TAB, bolts: [{ ...TAB.bolts[0], b: { mid: ['p1.zm', 0], n: 3, step: 75 } }], pieces: [{ ...TAB.pieces[0], z: { lo: ['b1.z0', -35], hi: ['b1.z1', 35] } }] })), 'a plate that follows the bolts that follow it');
}

// ---- the model: file, undo, cache, copy, turn, mirror, delete, lock ----
{
  const x = base(); same(JSON.parse(x.m.toJSON()).version, 2, 'without one the file is written as before'); ok(!('ownConns' in JSON.parse(x.m.toJSON())), 'and says nothing of them');
  const id = put(x), text = x.m.toJSON(), j = JSON.parse(text); same([j.version, j.ownConns.length, j.connections[0].extra], [10, 1, { own: j.ownConns[0].id }], 'the file holds the definition once and the joint its name');
  const y = new M.Model(); same(y.load(text).warnings, [], 'it opens without a word'); same(JSON.parse(y.toJSON()).ownConns, j.ownConns, 'and is written the same');
  const cache = {}, own = j.ownConns[0].id, strip = (b) => JSON.stringify(b.parts.map((p) => [p.id, p.start, p.end, p.profileName, p.holes, p.weight])) + JSON.stringify(b.bolts) + JSON.stringify(b.welds) + JSON.stringify(b.problems);
  B.build(x.m.state, { cache }); x.m.change('thicker', (tx) => tx.putOwn({ ...TAB, nums: TAB.nums.map((n) => (n.key === 't' ? { ...n, v: 16 } : n)) }, own));
  same(strip(B.build(x.m.state, { cache })), strip(B.build(x.m.state)), 'with a cache the joints follow the definition'); near(made(x, id).p.profile.t, 16, 'thicker at once');
  same([x.m.state.ownConns[0].rev, x.m.state.ownConns[0].uid, x.m.state.ownConns[0].id], [2, j.ownConns[0].uid, own], 'it is the same connection, once changed');
  x.m.undo(); near(made(x, id).p.profile.t, 10, 'undo'); same(strip(B.build(x.m.state, { cache })), strip(B.build(x.m.state)), 'with the cache too'); x.m.redo(); near(made(x, id).p.profile.t, 16, 'redo'); x.m.undo();
  refused(() => x.m.change('no', (tx) => tx.removeOwn(own)), 'one in use stays', 'is used at 1 joint'); refused(() => x.m.change('no', (tx) => tx.putOwn(TAB)), 'a name is used once', 'already has');
  refused(() => x.m.change('no', (tx) => tx.addConnection({ type: 'ownend', beam: x.beam, end: 'end', column: x.col })), 'no joint without a definition'); refused(() => x.m.change('no', (tx) => tx.addConnection({ type: 'ownpair', a: x.beam, aEnd: 'end', b: x.col, bEnd: 'end', extra: { own } })), 'nor of another sort of place', 'another sort');
  refused(() => put(x), 'one connection holds an end'); 
  // the definition is gone from the file: the joint stays, unmade, and says it
  const z = new M.Model(); z.load(JSON.stringify({ ...j, ownConns: [] })); const lost = made({ m: z }, id); ok(z.state.connections.length === 1 && !lost.p && lost.bad.some((q) => q.hard && /is not in the model/.test(q.text)), 'a joint whose definition is gone is kept and told'); same(JSON.parse(z.toJSON()).version, 10, 'its file is still of this version');
  let next; z.change('n', (tx) => { next = tx.putOwn({ ...TAB, name: 'Another' }); }); ok(next !== own, 'a new one never takes the name of the lost one', next);
  // locked
  x.m.change('lock', (tx) => tx.setLocked([x.col], true)); refused(() => x.m.change('no', (tx) => tx.putOwn({ ...TAB, slope: 10 }, own)), 'one used at a locked member does not change'); x.m.change('unlock', (tx) => tx.setLocked([x.col], false));
  // copied into another model, twice, and into one with another of that name
  const { clip } = Clip.copyClip(x.m.state, [{ kind: 'member', id: x.beam }, { kind: 'member', id: x.col }]), c2 = Clip.readClip(JSON.stringify(clip)), to = new M.Model();
  for (const dx of [0, 9000]) to.change('p', (tx) => Clip.pasteInto(tx, c2, [dx, 0, 0])); same([to.state.connections.length, to.state.ownConns.length, B.build(to.state).problems.filter((q) => q.hard).length], [2, 1, 0], 'pasted twice, the definition is there once');
  const other = new M.Model(); other.change('q', (tx) => tx.putOwn({ ...TAB, slope: 5 })); other.change('p', (tx) => Clip.pasteInto(tx, c2, [0, 0, 0])); same(other.state.ownConns.map((d) => d.name), ['My shear plate', 'My shear plate (2)'], 'another one of that name is not mixed up with it');
}
{ // turned and mirrored: the same steel, turned and mirrored
  const all = (x, id) => { const r = made(x, id); return [...r.p ? [r.p.start, r.p.end] : [], ...r.bolts.map((q) => q.head)]; }, set = (l) => l.map((p) => p.map((v) => (Math.round(v * 10) / 10 + 0).toFixed(1)).join()).sort();
  for (const [name, xf, map] of [['turned', Tr.rotateXf([0, 0, 0], 90), ([a, b, c]) => [-b, a, c]], ['mirrored', Tr.mirrorXf([0, -500, 0], [0, 500, 0]), ([a, b, c]) => [-a, b, c]], ['mirrored along the beam', Tr.mirrorXf([-500, 0, 0], [500, 0, 0]), ([a, b, c]) => [a, -b, c]]]) {
    const x = base(), id = put(x), was = all(x, id);
    x.m.change('t', (tx) => Tr.transformRefs(tx, x.m.state, [{ kind: 'member', id: x.beam }, { kind: 'member', id: x.col }], xf));
    same(set(all(x, id)), set(was.map(map)), name + ': every corner and bolt');
  }
}
{ // a foot, a top and two beams end to end, none of them the same on both sides: turned and mirrored
  const box = (key, on, thick, long, x, y, z, more = {}) => ({ key, name: key, on, steel: 'A36', thick, long, x, y, z, ...more }), PLATE = box('p1', 'column', '+x', '+z', { hi: ['joint.x', 0], size: 20 }, { mid: ['column.ym', 30], size: 300 }, { mid: ['column.zm', 40], size: 400 }), weld = { on: ['column', 'p1'], kind: 'fillet', size: 6, both: true, along: true };
  const FOOT = { name: 'Foot', place: 'foot', nums: [], pieces: [PLATE], bolts: [{ key: 'b1', axis: 'x', dir: -1, a: { at: [['p1.y0', 40], ['p1.y1', -60]] }, b: { at: [['p1.z0', 50], ['p1.z1', -45]] }, skip: [[0, 0]], d: 20, hole: 27, grade: 'F1554 Gr 36', rod: { proj: 80, embed: 300 }, through: [{ on: 'p1' }] }], welds: [weld] };
  const TOP = { name: 'Top', place: 'top', nums: [], pieces: [{ ...PLATE, z: { mid: ['column.zm', 40], size: 400 } }], bolts: [{ key: 'b1', axis: 'x', open: true, a: { at: [['p1.y0', 40]] }, b: { at: [['p1.z0', 50], ['p1.z1', -45]] }, d: 22, hole: 22, through: [{ on: 'p1' }] }], welds: [weld] };
  const PAIR = { name: 'Pair', place: 'pair', nums: [], ends: { a: ['joint.x', 5], b: ['joint.x', -5] }, pieces: [box('p1', 'a', '+y', '+x', { lo: ['joint.x', -140], hi: ['joint.x', 130] }, { lo: ['a.yw1', 0], size: 8 }, { mid: ['a.zm', 12], size: 180 })], bolts: [[1, 'a', [35, 95]], [2, 'b', [-45, -105]]].map(([i, on, at]) => ({ key: 'b' + i, axis: 'y', a: { at: at.map((v) => ['joint.x', v]) }, b: { mid: ['p1.zm', 0], n: 2, step: 70 }, d: 16, hole: 18, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on }] })), welds: [] };
  const pts = (m, id) => { const b = B.build(m.state); return { bad: b.problems.filter((q) => q.ref === id).map((q) => q.text), list: [...b.parts.filter((q) => q.conn === id).flatMap((q) => Pt.worldCorners(q)), ...b.bolts.filter((q) => q.conn === id).flatMap((q) => [q.head, G.add(q.head, G.mul(q.axis, q.length))]), ...b.parts.flatMap((q) => q.holes.filter((h) => h.conn === id).map((h) => { const w = Pr.holeSpot(q.profile, h); return G.toWorld(q.frame, h.x, w.u, w.v, q.voff || 0); }))] }; };
  const set = (l) => l.map((q) => q.map((v) => (Math.round(v * 5) / 5 + 0).toFixed(1)).join()).sort();
  for (const def of [FOOT, TOP, PAIR]) for (const rot of [0, 90, 25]) for (const flip of [false, true]) for (const [name, xf] of [['turned 90', Tr.rotateXf([0, 0, 0], 90)], ['turned 40', Tr.rotateXf([100, 0, 0], 40)], ['mirrored across x', Tr.mirrorXf([0, -500, 0], [0, 500, 0])], ['mirrored across y', Tr.mirrorXf([-500, 0, 0], [500, 0, 0])], ['mirrored on a slant', Tr.mirrorXf([0, 0, 0], [500, 300, 0])]]) {
    if (def === PAIR && rot === 25) continue;
    const m = new M.Model(); let id; m.change('x', (tx) => {
      const own = tx.putOwn(def);
      if (def === PAIR) { const [a, b] = [[[0, 0, 4000], [3000, 0, 4000]], [[3000, 0, 4000], [6000, 0, 4000]]].map((q, i) => tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: q[flip && i ? 1 : 0], end: q[flip && i ? 0 : 1], rotation: 0, position: 'top' })); id = tx.addConnection({ type: 'ownpair', a, aEnd: 'end', b, bEnd: flip ? 'end' : 'start', extra: { own } }); }
      else { const c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, flip ? 4000 : 0], end: [0, 0, flip ? 0 : 4000], rotation: rot, position: 'middle' }); id = tx.addConnection({ type: 'ownfoot', column: c, end: (def === FOOT) === !flip ? 'start' : 'end', extra: { own } }); }
    });
    const was = pts(m, id), n = def.name + (flip ? ' (drawn the other way)' : '') + ' at ' + rot + '°, ' + name; if (was.bad.length || !was.list.length) { ok(false, n + ': it is made', was.bad.join()); continue; }
    m.change('t', (tx) => Tr.transformRefs(tx, m.state, m.state.members.map((q) => ({ kind: 'member', id: q.id })), xf)); same(set(pts(m, id).list), set(was.list.map((q) => Tr.applyPt(xf, q))), n);
  }
}
{ // where one can go: the free ends that are like its own place, and why not at the others
  const m = new M.Model(), at = {}; m.change('x', (tx) => {
    for (const [k, x, r] of [['c1', 0, 0], ['c2', 5000, 0], ['c3', 10000, 90]]) at[k] = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [x, 0, 0], end: [x, 0, 6000], rotation: r, position: 'middle' });
    at.b1 = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 0, 4000], end: [5000, 0, 4000], rotation: 0, position: 'top' }); at.b2 = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [5000, 0, 4000], end: [10000, 0, 4000], rotation: 0, position: 'top' }); at.own = tx.putOwn(TAB);
    tx.addConnection({ type: 'endplate', beam: at.b1, end: 'start', column: at.c1 });
  });
  const own = m.state.ownConns[0], free = Pl.freePlaces(m.state, own); same(free.map((j) => [j.beam, j.end, j.column]).sort(), [[at.b1, 'end', at.c2], [at.b2, 'start', at.c2]], 'free ends at a column\'s flange: not the one that has a connection, not the one at a web');
  same(Pl.freePlaces(m.state, own, { ids: [at.b2] }).map((j) => j.beam), [at.b2], 'only among the marked members'); m.change('all', (tx) => { for (const j of free) tx.addConnection({ type: 'ownend', beam: j.beam, end: j.end, column: j.column, extra: { own: at.own } }); }); same([B.build(m.state).problems.filter((q) => q.hard).length, Pl.freePlaces(m.state, own).length], [0, 0], 'put at all of them, none is left');
  const foot = { name: 'F', place: 'foot', nums: [], pieces: [{ key: 'p1', name: 'P', on: 'column', steel: 'A36', thick: '+x', long: '+z', x: { hi: ['joint.x', 0], size: 20 }, y: { mid: ['column.ym', 0], size: 300 }, z: { mid: ['column.zm', 0], size: 400 } }], bolts: [], welds: [] }; let f; m.change('f', (tx) => { f = tx.putOwn(foot); tx.addConnection({ type: 'baseplate', column: at.c1 }); }); same(Pl.freePlaces(m.state, m.state.ownConns.find((d) => d.id === f)).map((j) => j.column), [at.c2, at.c3], 'a foot with a base plate is not free');
}
{ // what the other outputs make of it
  const x = base({ beam: 'W16x36' }), id = put(x), r = made(x, id), marks = Mk.markParts(r.b); ok(!!marks.partMark.get(id + '.p1'), 'the plate has a mark'); same(marks.asmOf.get(id + '.p1'), x.col, 'it is welded to the column');
  same(Cl.clashCheck(x.m.state, r.b).clashes?.length ?? 'no list', 0, 'nothing runs into anything');
  const f = Fd.fieldTypes(x.m.state, r.b, marks); same([f.length, f[0]?.bolts.length], [1, 3], 'it has a field detail');
}
console.log('own-build: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
