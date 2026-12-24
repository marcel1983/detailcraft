#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tube-flange.mjs — a beam's flanges welded to a tube column, straight to its wall or to a plate round it (app/conn-tubeflange.js, app/aisc/kinds-tube.js):
 * the parts touch and none is in another, turned and mirrored; what is refused; the file version; and the strengths by AISC Design Guide 24 Example 4.3 and by hand.
 *   node bin/test-detailcraft-tube-flange.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); await load('conn-all.js');
const [M, B, G, K, Cl, X, KT, T, H, Pl, Old, Mk, Dr, Cn] = await Promise.all(['model.js', 'build.js', 'geom.js', 'conn-kinds.js', 'clash.js', 'aisc/check.js', 'aisc/kinds-tube.js', 'conn-tubeflange.js', 'aisc/hss.js', 'plate.js', 'older-copy.js', 'marks.js', 'drawings.js', 'connections.js'].map(load));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ': ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m, a + ' for ' + b), kip = 4448.2216;

function make({ col = 'HSS12x12x1/2', beam = 'W16x57', rot = 0, yaw = 0, wTube = 2, params = {}, rise = 0, position = 'middle', other = false } = {}) {
  const m = new M.Model(M.starterState()), c = Math.cos(yaw * Math.PI / 180), s = Math.sin(yaw * Math.PI / 180); let ids;
  const id = m.change('make', (tx) => { const column = tx.addMember({ type: 'column', profile: col, material: col.startsWith('HSS') ? 'A500 Gr. C' : 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot + yaw, position }), b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 3000], end: [5000 * c, 5000 * s, 3000 + rise], position: 'middle' }); ids = { column, b }; if (other) { const o = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 3000], end: [-5000 * c, -5000 * s, 3000], position: 'middle' }); tx.addConnection({ type: 'moment', beam: o, end: 'start', column, params: { flangeJoin: 1, weld: 6, wTube, ...params } }); } return tx.addConnection({ type: 'moment', beam: b, end: 'start', column, params: { flangeJoin: 1, weld: 6, ...(wTube ? { wTube } : {}), ...params } }); });
  const b = B.build(m.state); return { m, b, id, ids, say: b.problems.filter((q) => q.ref === id).map((q) => q.text), part: (k) => b.byId.get(id + '.' + k) };
}
const open = (j) => { const m = new M.Model(); m.load(JSON.stringify(j)); return m; };
const meets = (n) => { const S = Cl.solids(n.m.state, n.b), out = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const r = Cl.overlapOf(S[i], S[j], 0.5); if (r) out.push([S[i].id, S[j].id, r.depth]); } return out; };

// ---- the parts
for (const o of [{}, { yaw: 30 }, { rot: 90, col: 'HSS12x8x1/2' }, { rot: 0, col: 'HSS12x8x1/2' }, { yaw: 180 }, { params: { wBottom: 1 } }, { params: { wBack: 0 } }, { params: { rgSide: 60, rgExt: 150, rgT: 30 } }]) {
  const n = make(o), at = 'a plate round the tube ' + JSON.stringify(o), a = n.part('rg1'), z = n.part('rg2'); ok(a && z, at + ' is built', n.say); if (!a) continue;
  const hit = meets(n); ok(!hit.length, at + ': nothing is in anything else', hit);
  ok(a.outline.inner.length === 1 && a.mark !== '' && Pl.outlineArea(a.outline) > 0, at + ': one piece with an opening');
  const w = n.b.welds.filter((q) => q.conn === n.id); ok(w.filter((q) => q.kind === 'cjp').length === 2 && w.filter((q) => q.between.includes(a.id) && q.kind === 'fillet').length === 1, at + ': its welds', w.map((q) => q.kind + q.between));
  // the opening leaves the play all round: from the middle of the column to the opening's edges
  const C = n.b.byId.get(n.ids.column), { B: wide, H: deep } = T.tubeSides(C.profile, C.frame, [Math.cos((o.yaw || 0) * Math.PI / 180), Math.sin((o.yaw || 0) * Math.PI / 180), 0]), xs = a.outline.inner[0].map((q) => q[0]), ys = a.outline.inner[0].map((q) => q[1]);
  near(Math.max(...xs) - Math.min(...xs), deep + 4, 1e-6, at + ': the opening along the beam'); near(Math.max(...ys) - Math.min(...ys), wide + 4, 1e-6, at + ': and across'); const mid = G.toWorld(a.frame, (Math.max(...xs) + Math.min(...xs)) / 2, 0, 0, 0); near(Math.hypot(mid[0], mid[1]), 0, 1e-6, at + ': it stands on the column');
  const beam = n.b.byId.get(n.ids.b), bz = 3000 + beam.profile.d / 2 - beam.profile.tf; near(mid[2] - a.profile.t / 2, bz, 0.01, at + ': level with the inside of the flange, where its backing bar lies');
}
for (const o of [{}, { yaw: 45 }, { params: { rows: 4 } }]) { const n = make({ wTube: 1, ...o }), hit = meets(n); ok(n.part('plate') && !hit.length && !n.part('rg1'), 'straight to the wall ' + JSON.stringify(o), [n.say, hit]); }
{ const n = make({ other: true }); ok(n.say.some((s) => /meets|is .* in /i.test(s)) || n.say.length, 'two plates round the tube at one height are told', n.say); }
{ const way = (o) => { const n = make(o), q = (k) => n.b.byId.get(n.ids[k]); return T.tubeWay(q('column'), q('b'), 'start'); };   // the flat: 304.8 - 2 x 25.4 (or less) mm, and 203.2 - 2 x 25.4 on the short wall
  ok(way({}) === 1 && way({ beam: 'W14x90' }) === 2 && way({ col: 'HSS8x8x1/2' }) === 2, 'the button offers the wall to a flange that fits on it, else the plate', [way({}), way({ beam: 'W14x90' }), way({ col: 'HSS8x8x1/2' })]);
  for (const o of [{}, { beam: 'W14x90', col: 'HSS12x12x1/2' }, { col: 'HSS12x8x1/2' }, { col: 'HSS12x8x1/2', rot: 90 }]) { const n = make({ ...o, wTube: way(o) }); ok(n.part('plate'), 'and what is offered is built ' + JSON.stringify(o), n.say); } }
// ---- what is refused
const why = (o, re, name) => { const n = make(o); ok(!n.part('plate') && n.say.some((s) => re.test(s)), name, n.say); };
why({ wTube: 0 }, /Choose under/, 'an old joint at a tube stays refused, and says what to choose'); why({ rise: 500 }, /only to a level beam/, 'a sloped beam'); why({ wTube: 1, col: 'HSS6x6x1/2' }, /flat of the tube/, 'a flange wider than the flat'); why({ col: 'HSS10.750x0.500' }, /rectangular tube/, 'a round tube'); why({ params: { rgExt: 10 } }, /at least 40 mm/, 'a plate that does not reach'); why({ params: { wWeb: 1 } }, /bolted/, 'a welded web'); why({ position: 'top', rot: 90 }, /middle/, 'a tube beside its line');
// ---- the file, copies
{ const n = make({}), j = JSON.parse(n.m.toJSON()); ok(j.version === 16, 'file version 16', j.version); const back = B.build(open(j).state); ok(back.byId.get(n.id + '.rg1') && back.parts.length === n.b.parts.length, 'it opens as it was'); ok(/tube column/.test(Old.olderModel(n.m, { built: n.b, marks: Mk.markParts(n.b) }).why || ''), 'not for 0.10');
  const plain = make({ col: 'W14x90' , wTube: 0 }); ok(JSON.parse(plain.m.toJSON()).version < 16, 'a wide flange asks for nothing new', JSON.parse(plain.m.toJSON()).version); const bad = JSON.parse(JSON.stringify(j)); Object.assign(bad.connections[0].params, { wTube: 'x', rgSide: -5, rgT: 1e9 }); const q = K.allParams(open(bad).state.connections[0]); ok([0, 1, 2].includes(q.wTube) && q.rgSide >= 0 && q.rgT < 1e6, 'rubbish is cleaned', q.rgT); }
{ const n = make({}), k = Mk.markParts(n.b); k.footingMark = new Map(); ok(k.partMark.get(n.id + '.rg1') === k.partMark.get(n.id + '.rg2'), 'the two plates are one mark'); const as = k.assemblies.find((a) => a.ids.includes(n.ids.column)); ok(as && Dr.assemblyGeometry(n.b, k, n.ids.column), 'and are drawn with the column'); }

// ---- AISC Design Guide 24, Example 4.3: W16x57 on HSS10x10x1/2, Fy 46 / 50 ksi: 70.8 kips on 1.98 in. of flange
const I = 25.4, ksi = 6.8947573;
{ const e = H.effectivePlate({ B: 10 * I, t: 0.465 * I, fy: 46 * ksi, Bp: 7.12 * I, tp: 0.715 * I, fyp: 50 * ksi }); near(e.s.Rn / kip, 70.8, 0.15, 'Example 4.3: the flange'); near(e.Be / I, 1.981, 0.01, 'and how much of it counts'); }
// punching by hand: Bep = 10 / 21.505 x 7.12 = 3.311 in.; l = 2 (0.715 + 3.311) = 8.052 in.; 0.6 x 46 x 0.465 x 8.052 = 103.3 kips
near(KT.punching({ B: 10 * I, t: 0.465 * I, fy: 46 * ksi, fu: 58 * ksi, Bp: 7.12 * I, tp: 0.715 * I })[0].Rn / kip, 103.3, 0.2, 'punching');
// side walls by hand: h = 10 - 1.395 = 8.605 in., h/t = 18.5 < 1.1 sqrt(5 x 29000 / 46) = 61.8; 0.6 x 46 x 2 x 8.605 x 0.465 = 220.9 kips
near(KT.sideWalls({ H: 10 * I, t: 0.465 * I, fy: 46 * ksi }).Rn / kip, 220.9, 0.3, 'side walls'); ok(KT.sideWalls({ H: 500, t: 4, fy: 345 }).inputs.at(-1)[1] < 1, 'thin walls buckle');
// the plate round the tube by hand: F 400 kN, B 304.8, bf 180, s 80: N 200 kN; front 200 (152.4 - 45) = 21480 kN mm; side 200 x 40 = 8000 kN mm
{ const r = KT.ringForces({ F: 400e3, B: 304.8, bf: 180, s: 80 }); near(r.N, 200e3, 1, 'each side'); near(r.Mfront, 21.48e6, 1e3, 'in front'); near(r.Mside, 8e6, 1, 'beside'); }
const check = (n, cs, design = {}) => { n.m.change('d', (tx) => tx.setConnFields(n.id, { design: { method: 'LRFD', ...design } })); const c = n.m.state.connections.find((q) => q.id === n.id); return X.checkCases(n.m.state, c, n.b, [{ name: '1', ...cs }]); }, row = (r, id, pl) => r.rows.find((q) => q.id === id && (!pl || q.place === pl));
{ const n = make({ wTube: 1 }), r = check(n, { V: 60, N: 0, M: 40 }), k = n.b.byId.get(n.ids.b).profile, w = row(r, 'wallLocal'); if (!w) console.log(r.rows.map((q) => [q.id, q.place, q.why, q.vars?.text].join(' ')).join('\n')); near(w.required, 40e6 / (k.d - k.tf), 1, 'the flange force'); ok(row(r, 'punchYield') && row(r, 'tubePanel') && row(r, 'boltShear'), 'every state is there', r.rows.map((q) => q.id + ':' + q.why)); ok(r.assume.some(([a]) => a === 'tube-column'), 'and what is not is told');
  const big = check(n, { V: 60, N: 0, M: 400 }); ok(big.summary.status !== 'ok' && row(big, 'wallLocal').ratio > 1, 'the wall gives long before the beam', row(big, 'wallLocal').ratio); }
{ const n = make({}), r = check(n, { V: 60, N: 0, M: 120 }, { pr: 200 }), k = n.b.byId.get(n.ids.b).profile, F = 120e6 / (k.d - k.tf), w = row(r, 'weld', 'weld-ring'), q = n.b.byId.get(n.ids.column).profile, l = q.depth - 2 * (q.ro || 2 * q.t);
  near(w.required, F, 1, 'the weld takes the flange force'); near(w.available, 0.75 * 0.6 * 70 * ksi * 4 * l * 8 * Math.SQRT1_2, 200, 'four lines of 8 mm along the two walls'); const T_ = n.part('rg1').profile.t; near(row(r, 'ringFront').available, 0.9 * 36 * ksi * T_ * 98 * 98 / 4, 1e5, 'in front of the tube, 98 mm deep'); ok(r.rows.every((x) => x.status !== 'not-checked'), 'nothing is left open', r.rows.filter((x) => x.status === 'not-checked').map((x) => x.id + ' ' + x.why)); ok(r.assume.some(([a]) => a === 'ring-statics'), 'and it says how it was worked out');
  const n2 = make({ params: { rgT: 6 } }); ok(row(check(n2, { V: 60, N: 0, M: 20 }), 'plateBuckling')?.why === 'ring-thin', 'a thin plate is not checked');
  const a = check(make({ yaw: 180 }), { V: 60, N: 0, M: 120 }, { pr: 200 }); near(row(a, 'ringSide').ratio, row(r, 'ringSide').ratio, 1e-6, 'the same the other way round'); }
console.log(`tube-flange: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
