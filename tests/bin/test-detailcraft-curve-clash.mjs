#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-clash.mjs — rolled members in the clash check: the pieces and the mesh against the true fibers, copes and cut ends on them, what is told of steel, bolts, footings, concrete,
 * a reference model and a scan, none with their own connections, once for a pair, room for the wrench, what is offered to clear it, and the time it takes.
 *   node bin/test-detailcraft-curve-clash.mjs
 *
 * The truth is the steel itself: a point (u, v) of the section carried along the line (curve.js rolledPoint), and volumes by Pappus: area times the way the middle goes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), { rolledPoint, dirAt } = await load('curve.js'), Cl = await load('clash.js'), Fx = await load('clash-fix.js'), { rolledClash } = await load('curve-clash.js'), { rolledSoup, MESH_ERR } = await load('curve-mesh.js');
const { tidyBody } = await load('rmod-flat.js'), { solid, surfaceNear, insideOf } = await load('clash-dist.js'), { runNow } = await load('clash-run.js'), Ru = await load('clash-rules.js'), { constructability } = await load('constructability.js'), { endX } = await load('geom.js');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });
const S1 = runs({ L: 1000 }, bend(3000, 60), bend(2000, 80, 'weak', -1), { L: 500 }), V1 = runs({ L: 700 }, bend(4000, 40, 'strong'), { L: 500 }, bend(5000, 30, 'weak', -1)), H1 = helix(1500, 200, 2400), TIGHT = runs(bend(900, 170));
const put = (tx, profile, c, at = [0, 0, 3000], o = {}) => tx.addMember(c.kind ? { type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, [1, 0, 0]) : Sp.placeAt(c, at, [1, 0, 0], [0, 0, 1])), curve: c, ...o } : { type: 'beam', profile, position: 'top', start: at, end: [at[0] + 6000, at[1], at[2]], curve: c, ...o });
const model = (f) => { const m = new Md.Model(); let out; m.change('x', (tx) => { out = f(tx); }); return { m, out }; };
const ALL = [['s', S1], ['two planes', V1], ['helix', H1], ['tight', TIGHT], ['one arc', { rise: 600, axis: 'strong' }], ['one arc, the other way', { rise: -900, axis: 'weak' }]];
const look = (m) => { const built = build(m.state), marks = markParts(built); marks.footingMark ||= new Map(); return { state: m.state, built, marks }; };

console.log('the steel and what stands for it');
/** How far a point is out of a piece (0 inside its box of steel): against its section's own outline. */
const outOf = (q, w) => { const d = w.map((v, i) => v - q.frame.o[i]), x = dot(d, q.frame.x), u = dot(d, q.frame.u), v = dot(d, q.frame.v); let e = Infinity; for (const l of q.loops) l.forEach((a, i) => { const b = l[(i + 1) % l.length], g = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((u - a[0]) * g[0] + (v - a[1]) * g[1]) / (g[0] ** 2 + g[1] ** 2 || 1))); e = Math.min(e, Math.hypot(u - a[0] - k * g[0], v - a[1] - k * g[1])); }); return Math.hypot(e, Math.max(0, -x, x - q.L)); };
for (const profile of ['W16x26', 'C10x20', 'L4x4x1/4', 'HSS6x4x1/4', 'HSS4.000x0.250', 'WT7x21.5']) for (const [name, c] of ALL) {
  const { m, out: id } = model((tx) => put(tx, profile, c)), p = build(m.state).byId.get(id), Q = rolledClash(p), M = rolledSoup(p), B = tidyBody(M.pos, M.idx), S = solid(M.pos, M.idx, { signed: true }); let worst = 0, off = 0;
  for (let i = 0; i <= 40; i++) for (const [u, v] of p.profile.loops[0].filter((_, k, l) => l.length < 9 || k % 7 === 0)) { const w = rolledPoint(p, p.length * i / 40, u, v); worst = Math.max(worst, Math.min(...Q.map((q) => outOf(q, w)))); if (i % 8 === 3) off = Math.max(off, surfaceNear(S, w).d); }
  ok(worst <= 0.55, `${profile} ${name}: no fiber further than 0.5 mm from its piece: ${worst}`); ok(off <= MESH_ERR + 0.01, `the mesh: ${off}`); ok(B.closed && B.vol > 0, 'one closed solid'); if (profile !== 'L4x4x1/4' && profile !== 'C10x20' && profile[1] !== 'T') near(B.vol / p.profile.area / p.curve.dev, 1, 0.016, 'its volume');
}
{ // a cope of a bar rolled to one arc about its strong axis, steep at its end
  const { m, out: id } = model((tx) => { const q = put(tx, 'W16x26', { rise: 2000, axis: 'strong' }); tx.addCut(q, { kind: 'cope', end: 'end', side: 'top', length: 250, depth: 60, r: 13 }); return q; }), b = build(m.state), p = b.byId.get(id), M = rolledSoup(p), B = tidyBody(M.pos, M.idx), T = solid(M.pos, M.idx, { signed: true }); let bad = 0;
  for (let x = 3; x < 400; x += 6) for (const d of [3, 50, 57, 63, 70]) { if (Math.abs(x - 250) < 14 && d > 40) continue; if (insideOf(T, rolledPoint(p, p.length - x, 0, p.profile.depth / 2 - d)) === (x < 250 && d < 60)) bad++; } eq([bad, B.closed ? 1 : 0], [0, 1], 'one arc: its cope as deep all along, and closed');
}
{ // copes, cut ends, holes
  const { m, out: id } = model((tx) => { const q = put(tx, 'W16x26', runs(bend(2500, 100, 'strong'))); tx.addCut(q, { kind: 'cope', end: 'start', side: 'top', length: 300, depth: 60 }); tx.addCut(q, { kind: 'skew', end: 'end', web: 40, flange: 0 }); tx.addHole(q, { face: 'web', x: 2000, y: 0, d: 40 }); return q; }), b = build(m.state), p = b.byId.get(id), S = Cl.solids(m.state, b, null), inP = (w) => Math.max(...S.map((q) => Cl.depthIn(q, w))), M = rolledSoup(p), T = solid(M.pos, M.idx, { signed: true });
  let bad = 0, n = 0; for (let i = 0; i < 400; i++) { const x = p.length * (i + 0.5) / 400; for (const v of [-190, -100, 0, 100, 150, 190]) { const x1 = endX(p, 'end', 0, v), cut = x > x1 || (x < 300 && v > p.profile.depth / 2 - 60); if (Math.abs(x - x1) < 3 || Math.abs(x - 300) < 25 || (Math.abs(v) < 25 && Math.abs(x - 2000) < 25)) continue; n++; const w = rolledPoint({ ...p, endCuts: null }, x, 0, v); if ((inP(w) > 0) === cut || insideOf(T, w) === cut) bad++; } }
  eq(bad, 0, 'the cope and the slanted end, by the point: of ' + n); ok(!insideOf(T, rolledPoint(p, 2000, 0, 0)), 'its hole');
  const t = model((tx) => { const q = put(tx, 'HSS4.000x0.250', runs({ L: 500 }, bend(2000, 60))); tx.addCut(q, { kind: 'saddle', end: 'start', d: 168.3, angle: 90, turn: 90, offset: 0, shift: 0, gap: 0 }); return q; }), tb = build(t.m.state), r = tb.byId.get(t.out), D = dirAt(r, 0), mid = tb.byId.get(t.out).curve, o = t.m.member(t.out).start, Q = Cl.solids(t.m.state, tb, null);
  let most = 0; for (let k = 0; k < 24; k++) for (let x = -20; x < 90; x += 2) { const a = k * Math.PI / 12, w = o.map((e, i) => e + D.x[i] * x + D.u[i] * 48 * Math.cos(a) + D.v[i] * 48 * Math.sin(a)), away = Math.hypot(...[0, 1, 2].map((i) => (w[i] - o[i]) * 1).map((e, i) => e - D.v[i] * dot(w.map((g, j) => g - o[j]), D.v))); if (Math.abs(away - 84.15) > 1) most += (Q.some((q) => Cl.depthIn(q, w) > 0)) !== away > 84.15 ? 1 : 0; } eq(most, 0, 'a tube cut to sit on another: the steel begins at that tube' + (mid ? '' : ''));
}

console.log('where it is, not where its chord is');
for (const [name, c] of ALL) {
  const at = (off, more = {}) => { const { m, out } = model((tx) => { const a = put(tx, 'W16x26', c), p = build(tx.s).byId.get(a), q = rolledPoint(p, p.length * 0.45, 0, 0), D = dirAt(p, p.length * 0.45), o = q.map((v, i) => v + D.u[i] * off), l = Math.abs(D.v[2]) > 0.3 ? D.v : D.v; return { a, b: tx.addMember({ type: 'column', profile: 'HSS4.000x0.250', position: 'middle', start: o.map((v, i) => v - l[i] * 2000), end: o.map((v, i) => v + l[i] * 2000), ...more }) }; }); const M = look(m); return { ...M, ...out, hit: Cl.clashCheck(M.state, M.built).clashes.filter((q) => [q.aPart, q.bPart].includes(out.b)) }; };
  const h = at(0); eq(h.hit.length, 1, name + ': a post through it: told once'); eq([at(60).hit.length, at(118).hit.length, at(125).hit.length, at(-125).hit.length], [1, 1, 0, 0], 'and to the millimeter where it ends');   // half a flange 69.9 and half a tube 50.8
  const R = runNow({ ...h, rules: Ru.DEFAULT_RULES }); ok(R.items.some((i) => i.rule && [i.a.part, i.b.part].includes(h.b)), 'the rules tell it'); ok(!R.notes.some((n) => n.key === 'curved' || n.key === 'chord'), 'and say nothing of a curve');
  const G = runNow({ ...at(140), rules: [{ id: 'c', kind: 'clear', a: 'members', b: 'members', gap: 25 }] }).items; eq(G.length, 1, 'a clearance to a rolled member'); near(G[0]?.d, 140 - 69.85 - 50.8, 0.6, 'the distance itself');
}
{ // footings, concrete, a loose bolt, another member's chord
  const { m, out } = model((tx) => { const a = put(tx, 'W16x26', { rise: 2000, axis: 'strong' }, [0, 0, 3000]); tx.addFooting?.({ x: 3000, y: 0, top: 3100, L: 1000, B: 1000, H: 400 }); return a; }), M = look(m), hit = Cl.clashCheck(M.state, M.built).clashes; eq(hit.length, 0, 'a block under the middle of an arch, where only its chord is: nothing'); ok(m.state.footings.length === 1 && out, 'there is one');
  const B = (dv) => { const q = model((tx) => { const a = put(tx, 'W16x26', { rise: 900, axis: 'strong' }), h = 1500; tx.addHole(a, { face: 'web', x: h, y: 0, d: 22 }); const p = build(tx.s).byId.get(a), D = dirAt(p, h), w = rolledPoint(p, h, 0, 0); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: w.map((v, i) => v - D.u[i] * 20 + D.v[i] * dv), axis: D.u }); return a; }), L = look(q.m); return Fx.boltClashes(L.state, L.built).length; }; eq([B(0), B(60)], [0, 1], 'a bolt in the hole where it is once rolled, and one beside it');
}

console.log('their own connections');
const TYPES = ['endplate', 'sheartab', 'clipangle', 'tee'];
for (const [name, c] of [['a straight end', runs({ L: 800 }, bend(5000, 45), { L: 800 })], ['a bent end', runs(bend(6000, 50))], ['two planes', V1], ['one arc', { rise: 700, axis: 'strong' }], ['one arc about the weak axis', { rise: 700, axis: 'weak' }]]) for (const type of TYPES) {
  const make = (curved) => model((tx) => { const a = put(tx, 'W16x26', c), M = tx.s.members.find((q) => q.id === a), t = Sp.seenAt(M, 'end'), d = t.end.map((v, i) => t.start[i] - v), col = tx.addMember({ type: 'column', profile: 'W10x49', start: [M.end[0], M.end[1], M.end[2] - 3000], end: [M.end[0], M.end[1], M.end[2] + 1500], rotation: Math.atan2(d[1], d[0]) * 180 / Math.PI }); if (!curved) { const { curve, ...plain } = t; tx.updateMember(a, { curve: null, start: plain.start, end: plain.end, rotation: plain.rotation }); } try { tx.addConnection({ type, beam: a, end: 'end', column: col }); } catch { return null; } return { a, col }; });
  const told = (q) => { const M = look(q.m), key = (r) => [r.aPart, r.bPart].map((x) => (x === q.out.a ? 'beam' : x === q.out.col ? 'column' : 'piece')).sort().join('|') + (r.kind === 'bolt' ? '|bolt' : ''); return { steel: Cl.clashCheck(M.state, M.built).clashes.map((r) => [key(r), r.depth]), bolts: Fx.boltClashes(M.state, M.built).map((r) => [key(r), r.depth]), cons: constructability(M.state, M.built).filter((r) => /access/.test(r.code)).length, hard: M.built.problems.filter((p) => p.hard).length, off: Math.max(0, ...M.built.problems.map((p) => Number(/curves (\d+) mm away/.exec(p.text)?.[1] || 0))) }; };
  const a = make(true), b = make(false); if (!a.out || !b.out) { ok(false, type + ' cannot be made here'); continue; } const A = told(a), Z = told(b); if (Z.hard || A.hard) continue;
  ok((A.off || A.steel.length <= Z.steel.length) && A.steel.every((r) => (A.off && r[1] < A.off + 2) || Z.steel.some((s) => s[0] === r[0] && Math.abs(s[1] - r[1]) < 2)), `${name}, ${type}: no clash the straight one has not, but where the piece bends within it, which is said: ${JSON.stringify([A.steel, Z.steel])}`); ok(A.bolts.length <= Z.bolts.length, `its bolts: ${JSON.stringify([A.bolts, Z.bolts])}`); ok(A.cons <= Z.cons + 1, `room for the wrench: ${A.cons}, ${Z.cons}`);
}
{ // the end of one is in the way of nothing: base plate, splice
  const { m } = model((tx) => { const c = runs(bend(3000, 60, 'strong')), id = tx.addMember({ type: 'column', profile: 'HSS6x6x3/8', position: 'middle', ...Sp.placeAt(c, [0, 0, 0], [0, 0, 1], [0, 1, 0]), curve: c }); tx.addConnection({ type: 'baseplate', column: id, params: {} }); }), M = look(m); eq(Cl.clashCheck(M.state, M.built).clashes, [], 'a base plate at a bent foot');
}

console.log('what is offered');
{
  const { m } = model((tx) => { const a = put(tx, 'W16x26', { rise: 500, axis: 'strong' }); tx.addMember({ type: 'column', profile: 'W10x49', start: [6050, 0, 0], end: [6050, 0, 6000] }); return a; }), M = look(m), C = Cl.clashCheck(M.state, M.built).clashes, r = Fx.reviewClashes(M.state, M.built, M.marks, C), f = r.flatMap((g) => g.places.map((p) => Fx.fixOf(r, p))); ok(C.length > 0 && f.every((q) => !q || q.kind === 'connect'), 'a rolled one is not cut back or moved: its curve would be another: ' + JSON.stringify(f));
}

console.log('time');
{
  const now = () => { const u = process.cpuUsage(); return Math.round((u.user + u.system) / 1000); };   // this program's own time: others may keep the machine busy
  const { m } = model((tx) => { for (let i = 0; i < 200; i++) put(tx, i % 2 ? 'W16x26' : 'HSS4.000x0.250', [S1, H1, { rise: 700, axis: 'strong' }][i % 3], [(i % 20) * 3000, Math.floor(i / 20) * 3000, (i % 7) * 40]); }), M = look(m), t0 = now(), n = Cl.clashCheck(M.state, M.built).clashes.length, t1 = now(), R = runNow({ ...M, rules: [{ id: 'c', kind: 'clear', a: 'members', b: 'members', gap: 25 }] }), t2 = now();
  console.log(`  200 rolled members in a heap: ${n} clashes in ${t1 - t0} ms; clearances of 25 mm by their true distance (${R.items.length}) in ${t2 - t1} ms`); ok(t1 - t0 < 30000 && t2 - t1 < 120000, 'within reason');
}

console.log(`\ndetailcraft curved members, clash: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
