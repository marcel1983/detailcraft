#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-miter-weld.mjs — miters welded without plates and stiffeners in line with the other piece's inside flange (app/conn-miterweld.js): where every plate stands, its
 * welds and bevels, the file, and the corner's strength (app/aisc/kinds-miter.js) worked out by hand.
 *   node bin/test-detailcraft-miter-weld.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I18 = await load('i18n.js'); I18.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { Model, starterState } = Md, { build } = await load('build.js'); await load('conn-all.js'); const G = await load('geom.js'), X = await load('aisc/check.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, m, e = 0.01) => ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), m + ': ' + a + ' for ' + b);
const D = Math.PI / 180, turnZ = (a) => ([x, y, z]) => [x * Math.cos(a * D) - y * Math.sin(a * D), x * Math.sin(a * D) + y * Math.cos(a * D), z];
/** A post under a rafter that rises by `up` degrees, W18x50 both. */
function knee(params, { up = 0, turn = 0, prof = 'W18X50', prof2 = prof, flip = false, design = null } = {}) {
  const m = new Model(starterState()), T = turnZ(turn), P = (q) => T([flip ? -q[0] : q[0], q[1], q[2]]); let id, a, b;
  m.change('m', (tx) => { a = tx.addMember({ type: 'column', profile: prof, material: 'A992', start: P([0, 0, 0]), end: P([0, 0, 4000]), rotation: turn }); b = tx.addMember({ type: 'beam', profile: prof2, material: 'A992', start: P([0, 0, 4000]), end: P([5000 * Math.cos(up * D), 0, 4000 + 5000 * Math.sin(up * D)]) }); id = tx.addConnection({ type: 'mitre', a, aEnd: 'end', b, bEnd: 'start', params: { plates: 0, ...params } }); if (design) tx.setConnFields(id, { design }); });
  const J = { m, id, a, b, go: () => { const B = build(m.state); return Object.assign(J, { B, c: m.state.connections[0], own: (k) => B.parts.find((q) => q.id === id + '.' + k), warn: B.problems.map((q) => q.text) }); } }; return J.go();
}
const FULL = { mWeld: 1, stiffs: 1, stiffWay: 1, stiffT: 14, weld: 10, plateGrade: 'A572 Gr 50' }, TF = 0.57 * 25.4, DD = 18 * 25.4, TW = 0.355 * 25.4, FY = 344.74, plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
/** Two rafters that fall by `down` degrees from where they meet. */
function ridge(down, params, design) { const m = new Model(starterState()), c = 5000 * Math.cos(down * D), z = 5000 * Math.sin(down * D); let id; m.change('m', (tx) => { const [a, b] = [-1, 1].map((s) => tx.addMember({ type: 'beam', profile: 'W18X50', material: 'A992', start: s < 0 ? [-c, 0, 4000 - z] : [0, 0, 4000], end: s < 0 ? [0, 0, 4000] : [c, 0, 4000 - z] })); id = tx.addConnection({ type: 'mitre', a, aEnd: 'end', b, bEnd: 'start', params: { plates: 0, ...params } }); tx.setConnFields(id, { design }); }); return { m, id, B: build(m.state), c: m.state.connections[0] }; }
// ---- where the stiffeners stand: each lies in the slab of the other piece's inside flange, carried on; it goes from inner face to inner face of its own piece's flanges; none leaves its web
for (const o of [{}, { up: 15 }, { up: -12 }, { turn: 30 }, { turn: 200, up: 10 }, { flip: true, up: 8 }]) {
  const J = knee(FULL, o), name = JSON.stringify(o), A = J.B.byId.get(J.a), B = J.B.byId.get(J.b); ok(!J.warn.length, name + ': ' + J.warn);
  for (const [tag, P, Q] of [['a', A, B], ['b', B, A]]) for (const i of ['1', '2']) {
    const s = J.own('s' + tag + i); ok(!!s, name + ' has ' + tag + i); if (!s) continue; const c = G.toWorld(s.frame, s.length / 2, 0, 0, s.voff || 0), loc = (F, q) => { const d = G.sub(q, F.frame.o); return [G.dot(d, F.frame.x), G.dot(d, F.frame.u), G.dot(d, F.frame.v) - (F.voff || 0)]; };
    near(Math.abs(loc(Q, c)[2]), DD / 2 - TF / 2, name + ' ' + tag + i + ' in line with the other flange'); near(Math.abs(G.dot(s.frame.x, Q.frame.x)), 1, name + ' runs along it', 1e-6); near(Math.abs(loc(P, c)[1]), TW / 2 + s.profile.b / 2, name + ' on the web'); near(Math.abs(G.dot(s.frame.v, Q.frame.v)), 1, name + ' flat like it', 1e-6); near(loc(P, c)[2], 0, name + ' in the middle of the depth', 0.01);
    const g = Math.abs(G.dot(s.frame.x, P.frame.v)); near(s.length, (DD - 2 * TF) / g - 14 * Math.sqrt(1 - g * g) / g, name + ' its length'); near(s.outline.pts.length, 6, 'its two corners at the web are cut off');
  }
  const w = J.B.welds; ok(w.filter((q) => q.kind === 'cjp').length === 3 && w.filter((q) => q.kind === 'fillet').length === 8, name + ': welds'); const cut = J.B.byId.get(J.b).endBevels?.start; ok(cut?.angle === 45 && cut.web === 1 && cut.butt && !J.B.byId.get(J.a).endBevels, name + ': the rafter is beveled, not the post');
}
// ---- what cannot be made is told
ok(knee({ ...FULL, mGap: 6 }).warn.some((q) => /root opening/.test(q)), 'a wide gap'); ok(knee(FULL, { up: 60 }).warn.some((q) => /almost along/.test(q)) && !knee(FULL, { up: 60 }).own('sa1'), 'a flat bend: no stiffener in line'); ok(knee({ ...FULL, stiffT: 25 }).warn.some((q) => /no thicker/.test(q)), 'a thick stiffener'); ok(knee(FULL, { prof2: 'W21X50' }).warn.some((q) => /line up/.test(q)), 'two depths');
// ---- a miter with neither is the same file and the same steel as ever
{ const J = knee({ stiffs: 1 }), j = JSON.parse(J.m.toJSON()); ok(j.version <= 8 && !('mWeld' in j.connections[0].params) && !('stiffWay' in j.connections[0].params), 'an older miter: ' + j.version); const K = knee(FULL), k = JSON.parse(K.m.toJSON()); ok(k.version === Md.VERSION_JOINTS, 'a new one says so'); const n = new Model(); n.load(K.m.toJSON()); ok(n.toJSON() === K.m.toJSON(), 'read back it is the same'); k.connections[0].params.mWeld = 'x'; k.connections[0].params.stiffWay = 9; k.connections[0].params.mBevel = -1e9; n.load(JSON.stringify(k)); const q = n.state.connections[0].params; ok([undefined, 0, 1].includes(q.mWeld) && !(q.mBevel < 0), 'a bad file is cleaned: ' + JSON.stringify([q.mWeld, q.stiffWay, q.mBevel])); }
// ---- the corner by hand: M 300 kNm on a square one. F = M / (d - tf); panel J10-9 with no axial; the stiffeners take F
const CASE = (f, more = {}) => ({ method: 'LRFD', fexx: 482.633, cases: [{ name: '1', ...f }], ...more }), check = (J) => X.checkCases(J.m.state, J.c, J.B, J.c.design.cases), row = (r, id, place) => r.rows.find((q) => q.id === id && q.place === place && q.status !== 'not-checked'), open = (r) => r.rows.filter((q) => q.status === 'not-checked').map((q) => q.id + ' ' + q.why).join();
{ const F = 300e6 / (DD - TF), r = check(knee(FULL, { design: CASE({ M: 300 }) })), z = row(r, 'panelZone', 'corner-panel'); near(z?.required, F, 'the panel\'s shear', 2e-3); near(z?.available, 0.9 * 0.6 * FY * DD * TW, 'J10-9', 2e-3); near(row(r, 'tensionYield', 'corner-stiffener')?.required ?? row(r, 'compression', 'corner-stiffener')?.required, F, 'a stiffener pair takes the flange', 2e-3); ok(!open(r), 'nothing left open: ' + open(r));
  const w = row(r, 'weld', 'corner-stiffener-web'), s = knee(FULL).own('sa1'), clip = s.outline.pts.reduce((m, q) => Math.min(m, q[0] > 0 ? q[0] : m), 1e9); near(w?.available, 0.75 * 0.6 * 482.633 * 0.7071 * 10 * (s.length - 2 * clip) * 4, 'its welds to the web', 5e-3);
  const v = check(knee(FULL, { design: CASE({ M: 300, N: -200 }) })); near(row(v, 'panelZone', 'corner-panel')?.required, F + 100e3, 'and half of the push', 2e-3); }
// at 75 and 105 degrees the panel is longer and gives less: sqrt(3 / (3 + 4 cot²))
for (const up of [15, -15]) { const r = check(knee({ ...FULL, stiffT: 14 }, { up, design: CASE({ M: 300 }) })), cot = Math.tan(15 * D); near(row(r, 'panelZone', 'corner-panel')?.available, 0.9 * 0.6 * FY * DD * TW / Math.cos(15 * D) * Math.sqrt(3 / (3 + 4 * cot * cot)), 'the panel at ' + (90 + up), 2e-3); ok(r.assume.some(([k]) => k === 'miter-oblique'), 'and it is told'); }
// von Mises of that panel, by its edges: pure shear along both pairs of edges at an angle g has principal stresses t (cos g ± 1) / sin g
{ const { cornerPanel } = await load('aisc/kinds-miter.js'); for (const g of [60, 75, 90, 110]) { const tau = cornerPanel({ fy: 1, d: Math.sin(g * D), tw: 1, gamma: g * D, Py: 1, method: 'LRFD' }).Rn / 0.6 / Math.sqrt(3), p = [1, -1].map((s) => tau * (Math.cos(g * D) + s) / Math.sin(g * D)); near(Math.sqrt(p[0] ** 2 + p[1] ** 2 - p[0] * p[1]), 1, 'it yields at ' + g, 1e-6); } }
// without the stiffeners: 2 F sin 45 on the flange and the web; a flat bend holds, a square one does not
{ const r = check(knee({ mWeld: 1 }, { design: CASE({ M: 300 }) })), P = 2 * 300e6 / (DD - TF) * Math.SQRT1_2; near(row(r, 'flangeBending', 'beam-flange')?.required, P, 'what a square bend leaves', 2e-3); near(row(r, 'flangeBending', 'beam-flange')?.available, 0.9 * 6.25 * FY * TF * TF, 'J10-1', 2e-3); ok(r.summary.status === 'fail', 'does not hold'); const s = check(ridge(5, { mWeld: 1 }, CASE({ M: 150 }))); ok(s.summary.status === 'ok', 'a bend of 10 degrees holds: ' + open(s) + s.rows.filter((q) => q.status === 'fail').map((q) => q.id)); }
// turned, mirrored, the moment the other way: the same answers; far too much never passes
{ const dig = (r) => r.rows.map((q) => [q.id, q.place, q.status, q.eq, q.ratio?.toFixed(4)].join('|')).sort().join('\n'), at = (o, f) => check(knee(FULL, { up: 8, ...o, design: CASE(f) })); for (const f of [{ M: 200, V: 40, N: -60 }, { M: -200, V: 40, N: 60 }]) { const base = dig(at({}, f)); for (const [o, g] of [[{ turn: 37 }, f], [{ turn: 211 }, f], [{ flip: true }, { ...f, M: -f.M, V: -f.V }]]) ok(dig(at(o, g)) === base, JSON.stringify([o, f]) + ' is another answer'); }
  for (const f of [{ M: 1e5 }, { M: -1e5 }, { N: 1e5 }, { N: -1e5 }]) for (const params of [FULL, { mWeld: 1 }]) ok(check(knee(params, { design: CASE(f) })).summary.status !== 'ok', 'lets ' + JSON.stringify(f) + ' pass'); }
{ const r = check(knee({}, { design: CASE({ M: 100 }) })); ok(/mitre|weld-lines|not-built/.test(open(r)) && r.summary.status !== 'ok', 'nothing between the pieces is told: ' + open(r)); }
if (process.env.SHOW) for (const o of [{}, { up: 15 }, { up: -20 }, { turn: 30 }]) { const J = knee({ mWeld: 1, stiffs: 1, stiffWay: 1, stiffT: 14 }, o); console.log(JSON.stringify(o), J.warn, J.B.parts.map((q) => q.id + ' ' + q.profileName + ' ' + q.length.toFixed(1) + ' ' + JSON.stringify(q.frame.o.map(Math.round)) + JSON.stringify(q.frame.x.map((v) => +v.toFixed(3))) + JSON.stringify(q.endBevels || '')).join('\n'), J.B.welds.map((w) => [w.kind, w.size, Math.round(w.length), w.where, JSON.stringify(w.tip?.map(Math.round))].join(' '))); }
console.log(`miter-weld: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
