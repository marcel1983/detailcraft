#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-joint.mjs — the joints of a stair (steelstair/stair-joint*.js, stair-ship.js): the stored group, no steel in other steel, every bolt through its holes and with room for its head and
 * nut, slots for the drift, the floor beam and the concrete edge, posts, gussets, hangers, wall plates, a long flight split; a stair without the group as before; undo, sharing, copy, mirror. DOM-free.
 *   node bin/test-detailcraft-stair-joint.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), Cl = await load('clipboard.js'), Tr = await load('transform.js'), Live = await load('live.js'), { build } = await load('build.js'), { getProfile, holeSpot } = await load('profiles.js'), { clean2, defaults2, sectionsOf2 } = await load('steelstair/stair-rec.js'), { defaultJoints } = await load('steelstair/stair-joint-rec.js');
const { solid, between } = await load('clash-dist.js'), { rod, trianglesOf } = await load('clash-mesh.js'), { partSolid } = await load('solidview.js'), { build2 } = await load('steelstair/stair-make.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, String(JSON.stringify(a)).slice(0, 300) + ' not ' + String(JSON.stringify(b)).slice(0, 300)), near = (a, b, t, m) => ok(Math.abs(a - b) <= t, m, a + ' not ' + b);
const rec = (o = {}, j = {}) => { const d = defaults2(o.rule), r = clean2({ ...d, ...o, ...Object.fromEntries(['tread', 'land', 'hold', 'fin'].map((k) => [k, { ...d[k], ...o[k] }])), ...(j ? { joints: { ...defaultJoints(), ...j } } : {}) }); if (!r.ok) throw Error(r.error); return r.stair; };
const start = () => new Md.Model(Md.starterState('Made-up stair')), withStair = (o, j) => { const m = start(), id = m.change('s', (tx) => tx.addStair(rec(o, j))); return [m, id]; }, codes = (o, j, more = {}) => [...new Set(build2(rec(o, j), { profileOf: (n) => getProfile(n, RODS), ...more }).problems.map((p) => p.code))];
const RODS = (() => { const m = start(); m.change('s', (tx) => tx.addStair(rec({ hold: { kind: 'hangers' } }))); return m.state.profiles; })();
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), short = (id) => id.replace(/^[^.]*\./, '');

/** What is wrong in the steel of a stair: a part in another by more than 0.6 mm, a bolt without two holes, a hole with nothing in it or off its part, a head or a nut in steel. */
function audit(b, sid, { told = new Set() } = {}) {
  const P = b.parts.filter((p) => p.stair === sid || p.member), B = b.bolts.filter((q) => q.stair === sid), S = new Map(), tol = 0.6, out = [], mk = (s) => { const t = trianglesOf(s.faces); return solid(t.pos, t.idx); }, so = (p) => S.get(p.id) || S.set(p.id, mk(partSolid(p))).get(p.id);
  const hit = (a, c) => { for (let k = 0; k < 3; k++) if (a.lo[k] > c.hi[k] - tol || c.lo[k] > a.hi[k] - tol) return 0; const r = between(a, c, { near: 0, tol: 0.05 }); return r && r.d < -tol ? -r.d : 0; };
  const H = new Map(P.map((p) => [p.id, p.holes.map((h) => { const s = holeSpot(p.profile, h), f = p.frame; return { h, c: add(add(add(f.o, f.x, h.x), f.u, s.u), f.v, s.v + (p.voff || 0)), ax: s.axis === 'u' ? f.u : f.v, used: 0 }; })]));
  const through = (p, o, x, L, r) => { let n = 0; for (const h of H.get(p.id)) { const v = add(h.c, o, -1), a = dot(v, x), off = Math.hypot(...add(v, x, -a)); if (a > -3 && a < L && off <= h.h.d / 2 - r + (h.h.slot ? h.h.slot.run / 2 : 0) + 0.2 && Math.abs(dot(h.ax, x)) > 0.99) { h.used++; n++; } } return n; };
  for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++) { const [a, c] = [P[i], P[k]], r = [[a, c], [c, a]].some(([p, q]) => /^ROD/.test(p.profileName) && through(q, p.frame.o, p.frame.x, p.length, p.profile.width / 2)); if (r) continue; const d = hit(so(a), so(c)); if (d && !told.has(short(a.id) + '|' + short(c.id))) out.push(`${a.id} in ${c.id}: ${d.toFixed(1)}`); }
  B.forEach((q, i) => {
    const rodd = q.kind === 'ANCHORBOLT', on = P.filter((p) => through(p, q.head, q.axis, q.length, q.d / 2)), grate = P.some((p) => p.bought); if (on.length < (rodd ? 1 : 2) && !grate) out.push(`bolt ${i} through ${on.map((p) => p.id).join() || 'nothing'}`);
    const shank = mk(rod(q.head, q.axis, rodd ? q.proj + q.grip : q.length, q.d / 2)), ends = rodd ? [mk(rod(q.head, q.axis, q.proj - 0.5, q.d * 0.9))] : [mk(rod(add(q.head, q.axis, -0.64 * q.d), q.axis, 0.64 * q.d - 0.1, q.d * 0.9)), mk(rod(add(q.head, q.axis, q.grip + 0.1), q.axis, q.d, q.d * 0.9))];
    for (const p of P) { if (!on.includes(p) && hit(shank, so(p))) out.push(`bolt ${i} in ${p.id}`); for (const e of ends) if (hit(e, so(p))) out.push(`head or nut of bolt ${i} (${on.map((x) => x.id).join()}) in ${p.id}`); }
  });
  for (const [id, l] of H) for (const h of l) { if (!h.used) out.push('hole with nothing in it: ' + id); const p = b.byId.get(id); if (h.h.x < h.h.d / 2 || h.h.x > p.length - h.h.d / 2) out.push('hole off ' + id); }
  return out;
}
const sound = (o, j, what, more) => { const [m, id] = withStair(o, j), b = build(m.state), r = audit(b, id, more); eq(r.slice(0, 4), [], what + ': nothing in other steel, every bolt in its holes'); return { m, id, b, st: b.parts.filter((p) => p.stair === id).map((p) => ({ ...p, key: short(p.id) })) }; };

console.log('the stored group');
{
  const d = rec({}, {}); eq(clean2(JSON.parse(JSON.stringify(d))).stair, d, 'cleaned again it is the same'); eq(rec({}, null).joints, undefined, 'a stair without it stays without');
  for (const [k, v] of [['bolt', 9], ['rows', 2.5], ['rows', 7], ['embed', 'x'], ['drift', -1], ['shipL', 1e9], ['footT', {}], ['anchor', NaN]]) { const r = clean2({ ...d, joints: { ...d.joints, [k]: v } }); eq([r.ok, r.error], [false, 'joints.' + k], 'refused and named: ' + k); }
  const x = clean2({ ...d, joints: { evil: '<b>', foot: 'glue', heads: { f1: 'm1', x: 'm2', f2: '../m', __proto__: null }, up: ['m3', 'm3', '<x>', 5], footSec: '\u0000L4x4x3/8' } }).stair.joints; eq([x.evil, x.foot, x.heads, x.up, x.footSec], [undefined, 'angle', { f1: 'm1' }, ['m3'], 'L4x4x3/8'], 'what it does not know is left out');
  for (const v of [null, 3, 'x', []]) eq(clean2({ ...d, joints: v }).stair.joints, undefined, 'no group from ' + JSON.stringify(v)); ok(sectionsOf2(d).includes('L6x4x3/8'), 'its section goes along');
}

console.log('a flight and a landing on posts');
{
  const { b, st, m, id } = sound({ storeys: [{ rise: 3400 }], hold: { brace: 'all' } }, {}, 'usual choices'), key = (k) => st.find((p) => p.key === k), g = b.stairs, bolts = b.bolts.filter((q) => q.stair === id), rods = bolts.filter((q) => q.kind === 'ANCHORBOLT'); void g;
  eq(rods.length, 4 + 16, 'two anchors a foot, four a post'); ok(rods.every((q) => q.grade === 'F1554 Gr 36' && q.proj > 0 && q.length > 125), 'with length and projection');
  ok(key('f1stringerLfoot').profileName === 'L6x4x3/8' && key('f1stringerLfoot').type === 'angle', 'the foot is an angle'); eq(key('f1stringerLfoot').attachTo, id + '.f1stringerL', 'welded to its stringer'); eq(key('f1stringerLhi').attachTo, id + '.' + 'l1beamN', 'the tab goes with the landing');
  eq([key('l1postA').attachTo, key('l1postAbase').attachTo, key('l1postAcap').attachTo], [null, id + '.l1postA', id + '.l1postA'], 'a bolted post is a piece of its own with its plates'); eq(st.filter((p) => /gus/.test(p.key)).length, 12, 'a gusset at each end of each brace'); ok(!b.welds.some((w) => w.where === 'landing post to beam'), 'and no weld to the landing');
  const old = withStair({ storeys: [{ rise: 3400 }], hold: { brace: 'all' } }, null), ob = build(old[0].state); ok(ob.bolts.length === 0 && ob.parts.every((p) => !/foot|cap|gus|hi$/.test(p.id)), 'without the group none of it'); void m;
  const q = sound({ storeys: [{ rise: 3400 }], hold: { brace: 'all' } }, { post: 'weld' }, 'posts welded'); eq(q.st.find((p) => p.key === 'l1postA').attachTo, id + '.l1beamN', 'welded: with the landing');
}

console.log('other ways to join');
{
  for (const [o, j, what] of [[{ shape: 'half', storeys: [{ rise: 3400 }], stringer: 'C12x20.7' }, { end: 'plate', foot: 'plate', head: 'conc' }, 'end plates'], [{ shape: 'quarter', storeys: [{ rise: 3400 }], tread: { riser: 'open' }, stringer: 'PL12x300' }, { end: 'tab' }, 'flat bars'], [{ storeys: [{ rise: 3400 }], stringer: 'HSS12x4x1/4', tread: { riser: 'open' } }, { end: 'plate' }, 'tubes'], [{ storeys: [{ rise: 3400 }], stringer: 'W12x26' }, { end: 'tab', head: 'conc' }, 'wide flanges'],
    [{ storeys: [{ rise: 3400 }], stringer: 'HSS12x4x1/4' }, { end: 'weld' }, 'welded at the site'], [{ storeys: [{ rise: 3400 }], land: { deck: 'pan', beam: 'C8x11.5' }, stringer: 'C10x15.3' }, { end: 'plate' }, 'pans and a shallow beam'], [{ storeys: [{ rise: 3400 }], hold: { post: 'HSS6x4x1/4', brace: 'all' } }, {}, 'oblong posts'], [{ shape: 'half', storeys: [{ rise: 3200 }, { rise: 3200 }], floors: true }, {}, 'two storeys']]) sound(o, j, what);
  ok(codes({ stringer: 'HSS12x4x1/4', tread: { riser: 'open' } }, { end: 'tab' }).includes('instead-plate'), 'a tube has no web: told'); ok(codes({ stringer: 'HSS12x4x1/4', land: { beam: 'HSS10x4x1/4' } }, { end: 'plate' }).includes('joint-tube'), 'a tube to a tube is refused'); ok(codes({ stringer: 'PL12x300', tread: { riser: 'closed' } }, {}).includes('joint-room'), 'no room between closed risers: told, not made');
  ok(codes({}, { foot: 'none', end: 'none' }).filter((c) => ['foot-none', 'end-none', 'head-none'].includes(c)).length === 3, 'what is left out is told');
}

console.log('the drift');
{
  const { st, b } = sound({ storeys: [{ rise: 3400 }] }, { free: 'foot', foot: 'plate', drift: 25 }, 'a foot that slides'), p = st.find((q) => q.key === 'f1stringerLfoot'), w = st.filter((q) => /^f1stringerLwasher/.test(q.key)); eq(p.holes.map((h) => h.d), [68, 68], 'holes as large as the anchor, twice the slide and 2 mm'); eq(w.map((q) => q.holes[0].d), [18, 18], 'plate washers with a usual hole');
  const sq = Number(/x(\d+)/.exec(w[0].profileName)[1]); ok(sq / 2 >= 34 + 25, 'and still over the hole at the end of the slide', sq); ok(b.bolts.filter((q) => q.plateWasher).length === 4, 'the anchors know');
  ok(codes({}, { free: 'foot', drift: 12 }).includes('drift-min') && !codes({}, { free: 'foot', drift: 13 }).includes('drift-min'), 'under 13 mm is told (ASCE 7-22, 13.5.10)'); ok(codes({}, { free: 'head' }).includes('free-head'), 'a top that cannot slide is told');
}

console.log('the floor of the building');
{
  const o = { shape: 'straight', storeys: [{ rise: 3000, risers: [17] }], going: 280, tread: { riser: 'open' } }, m = start(); let bm; m.change('b', (tx) => { bm = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'top', start: [16 * 280 + 150, -3000, 3000], end: [16 * 280 + 150, 3000, 3000] }); });
  const sid = m.change('s', (tx) => tx.addStair(rec(o, { head: 'steel', heads: { f1: bm }, free: 'head', drift: 20 }))), b = build(m.state), tab = b.byId.get(sid + '.f1stringerLhi'); ok(tab, 'a plate from the beam to the stringer'); eq(tab?.attachTo, bm, 'it goes with the beam'); eq(audit(b, sid), [], 'nothing in other steel'); ok(tab.holes.every((h) => h.slot?.run === 40 && h.slot.a % 180 === 0), 'slots along the climb', JSON.stringify(tab.holes)); ok(b.welds.some((w) => w.between.includes(bm) && w.stair === sid), 'welded to it');
  m.change('d', (tx) => tx.removeMembers([bm])); eq(m.stair(sid).joints.heads, undefined, 'the beam deleted: let go of'); ok(build(m.state).problems.some((p) => /pick the floor beam/.test(p.text)), 'and asked for'); m.undo(); eq(m.stair(sid).joints.heads, { f1: bm }, 'undone');
  const both = Cl.copyClip(m.state, [{ kind: 'stair', id: sid }, { kind: 'member', id: bm }]).clip; m.change('p', (tx) => Cl.pasteInto(tx, both, [0, 20000, 0])); const c = m.state.stairs[1].joints.heads.f1; ok(c && c !== bm && m.member(c), 'copied with its beam, it goes to the copy'); const alone = Cl.copyClip(m.state, [{ kind: 'stair', id: sid }]).clip; m.change('p', (tx) => Cl.pasteInto(tx, alone, [0, 40000, 0])); eq(m.state.stairs[2].joints.heads, undefined, 'copied alone, to none');
  m.change('f', (tx) => tx.updateMember(bm, { start: [16 * 280 + 900, -3000, 3000], end: [16 * 280 + 900, 3000, 3000] })); ok(build(m.state).problems.some((p) => /mm away from where a joint reaches/.test(p.text)), 'the beam moved off: told'); ok(!build(m.state).byId.get(sid + '.f1stringerLhi'), 'and no joint');
}

console.log('hangers and brackets');
{
  const { st, b } = sound({ storeys: [{ rise: 3400 }], hold: { kind: 'hangers' } }, { hang: 'conc' }, 'hangers from a slab'), rod1 = st.find((p) => p.key === 'l1rodA'), beam = st.find((p) => p.key === 'l1beamN'); ok(rod1.start[2] < beam.start[2] - 127 - 12, 'the rod goes through the beam and its washer plate'); eq(beam.holes.filter((h) => h.face !== 'web').length, 4, 'two holes in each flange'); eq(b.bolts.filter((q) => q.kind === 'ANCHORBOLT' && q.axis[2] > 0.9).length, 16, 'four anchors up at each');
  sound({ storeys: [{ rise: 3400 }], hold: { kind: 'brackets' } }, {}, 'brackets on a wall'); ok(codes({ hold: { kind: 'hangers' } }, {}).includes('hang-none'), 'hangers from nothing: told'); ok(codes({ hold: { kind: 'hangers' } }, { hang: 'steel' }).includes('hang-pick'), 'no steel picked: told');
  const m = start(); let ids; m.change('b', (tx) => { ids = [300, 1090].map((dx) => tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'top', start: [0, -2000, 0], end: [0, 4000, 0] })); }); const sid = m.change('s', (tx) => tx.addStair(rec({ storeys: [{ rise: 3400 }], hold: { kind: 'hangers' } }, { hang: 'steel', up: ids })));
  const rods = build(m.state).parts.filter((p) => /rod[A-D]$/.test(p.id)); m.change('mv', (tx) => ids.forEach((id, i) => { const x = rods[i].start[0]; tx.updateMember(id, { start: [x, -2000, 6000], end: [x, 4000, 6000] }); })); const h = build(m.state); eq(audit(h, sid), [], 'hung from beams: sound'); eq(h.parts.filter((p) => /rod[A-D]up$/.test(p.id)).length, 4, 'a plate at each top'); ok(h.welds.filter((w) => ids.some((id) => w.between.includes(id))).length === 4, 'welded to the beams');
}

console.log('a flight too long to send');
{
  const o = { shape: 'straight', storeys: [{ rise: 3400, risers: [20] }], tread: { riser: 'open' } }, { st, b, id, m } = sound(o, { head: 'conc', shipL: 3500 }, 'split'), one = build(withStair(o, { head: 'conc' })[0].state), kg = (l) => l.reduce((a, p) => a + p.weight, 0);
  const lo = st.find((p) => p.key === 'f1stringerL'), up = st.find((p) => p.key === 'f1stringerL2'); ok(lo && up && lo.length < 3700 && up.length < 3700, 'two pieces, each short enough'); eq(up.attachTo, null, 'the upper one is a piece of its own'); eq([...new Set(st.filter((p) => /tread/.test(p.key)).map((p) => p.attachTo))].sort(), [id + '.f1stringerL', id + '.f1stringerL2'], 'each with its treads');
  near(kg(st.filter((p) => !/splice/.test(p.key))), kg(one.parts), 1, 'as heavy as in one'); eq(b.welds.length, one.welds.length, 'as many welds'); ok(b.welds.every((w) => { const [p, q] = w.between.map((k) => b.byId.get(k)); return p && q; }), 'on parts that are there');
  ok(codes({ ...o, tread: { riser: 'closed' } }, { shipL: 3500 }).includes('ship-closed'), 'with closed risers it is told'); ok(codes(o, { shipL: 3500, split: false }).includes('ship-long'), 'not wanted: told'); ok(codes({ width: 3000, storeys: [{ rise: 3400 }] }, {}).includes('ship-land'), 'a landing too large is told'); void m;
}

console.log('kept, undone, shared, mirrored');
{
  const [m, id] = withStair({ storeys: [{ rise: 3400 }] }, {}), f = m.toJSON(), q = new Md.Model(); eq(q.load(f).warnings || [], [], 'opens'); eq(q.toJSON(), f, 'the same file'); eq(JSON.parse(f).version, 15, 'file 15');
  m.change('j', (tx) => tx.updateStair(id, { joints: { ...m.stair(id).joints, end: 'plate' } })); eq(m.stair(id).joints.end, 'plate', 'changed'); m.undo(); eq(m.toJSON(), f, 'undone'); m.change('j', (tx) => tx.updateStair(id, { joints: null })); eq(m.stair(id).joints, undefined, 'taken away');
  const a = start(), c = start(), la = Live.createLive(() => a), lb = Live.createLive(() => c), wire = []; la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); let sid; a.change('c', (tx) => { sid = tx.addStair(rec({}, { head: 'conc' })); }); const { ops } = wire.pop(); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); eq(c.stair(sid), a.stair(sid), 'the other person has them');
  a.change('c', (tx) => tx.updateStair(sid, { joints: { ...a.stair(sid).joints, bolt: 20 } })); ok(lb.validate(JSON.parse(JSON.stringify(wire.pop().ops).replaceAll('"bolt":20', '"bolt":900'))) !== null, 'a bolt nobody could type is refused');
  for (const shape of ['half', 'quarter']) { const [x, k] = withStair({ shape, storeys: [{ rise: 3400 }], hold: { brace: 'all' } }, { end: 'plate' }), p0 = build(x.state); x.change('m', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'stair', id: k }], Tr.mirrorXf([0, 0], [1000, 0]))); const p1 = build(x.state), w = (b) => Math.round(b.parts.reduce((s, p) => s + p.weight, 0)); eq([p1.parts.length, p1.bolts.length, w(p1)], [p0.parts.length, p0.bolts.length, w(p0)], shape + ' mirrored: as many, as heavy'); eq(audit(p1, k), [], 'and sound'); }
}
console.log(`stair-joint: ${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
