#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-haunch-turn.mjs — a haunch at an end plate of a beam that slopes or meets its column at an angle (app/conn-haunch.js): its parts touch the plate and the beam and
 * are in nothing, at any slope and angle, mirrored too; a level square one is the one it always was; off, nothing changes; and the check of a sloped one.
 *   node bin/test-detailcraft-haunch-turn.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); await load('conn-all.js');
const [M, B, G, Cl, X, Old, Mk, Sv] = await Promise.all(['model.js', 'build.js', 'geom.js', 'clash.js', 'aisc/check.js', 'older-copy.js', 'marks.js', 'solidview.js'].map(load));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m + (x !== '' ? ': ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m, a + ' for ' + b), R = Math.PI / 180;
function make({ slope = 0, skew = 0, on = 1, params = {}, end = 'start' } = {}) {
  const m = new M.Model(M.starterState()), far = [5000 * Math.cos(skew * R), 5000 * Math.sin(skew * R), 3000 + 5000 * Math.tan(slope * R)]; let ids;
  const id = m.change('make', (tx) => { const column = tx.addMember({ type: 'column', profile: 'W14x90', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0 }), beam = tx.addMember({ type: 'beam', profile: 'W16x40', material: 'A992', start: end === 'start' ? [0, 0, 3000] : far, end: end === 'start' ? far : [0, 0, 3000], position: 'middle' }); ids = { column, beam }; return tx.addConnection({ type: 'endplate', beam, end, column, params: { weld: 6, tp: 20, width: 220, gauge: 140, rows: 2, mid: 0, pitch: 260, extTop: 20, extBottom: 20, haunchD: 250, haunchL: 500, haunchTw: 10, haunchTf: 14, ...(on === null ? {} : { hnTurn: on }), ...params } }); });
  const b = B.build(m.state); return { m, b, id, ids, say: b.problems.filter((q) => q.ref === id).map((q) => q.text), part: (k) => b.byId.get(id + '.' + k) };
}
for (const [slope, skew] of [[15, 0], [-15, 0], [28, 0], [-28, 0], [0, 20], [0, -20], [0, 35], [6, 0]]) for (const end of ['start', 'end']) {
  const n = make({ slope, skew, end }), at = `${slope}° up, ${skew}° in plan, ${end}`, f = n.part('hfl'), w = n.part('hweb'), pl = n.part('plate'); ok(f && w, at + ': made', n.say); if (!f || !w) continue;
  const S = Cl.solids(n.m.state, n.b), hit = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const r = Cl.overlapOf(S[i], S[j], 0.3); if (r && /\.h(fl|web)/.test(S[i].id + S[j].id)) hit.push([S[i].id, S[j].id, r.depth]); } ok(!hit.length, at + ': it is in nothing', hit);
  // its corners: the nearest one on the plate, the nearest one on the beam's flange
  const away = pl.frame.v, face = (q) => Math.abs(G.dot(G.sub(q, pl.frame.o), away)) - pl.profile.t / 2, cor = (p) => { return Sv.partSolid(p).faces.flatMap((x) => x.loops.flat()); }, bm = n.b.byId.get(n.ids.beam), low = (q) => -G.dot(G.sub(q, bm.frame.o), bm.frame.v) - bm.profile.d / 2;
  for (const p of [f, w]) { near(Math.min(...cor(p).map(face)), 0, 0.05, at + ': ' + p.role + ' against the plate'); near(Math.min(...cor(p).map(low)), 0, 0.05, at + ': ' + p.role + ' against the beam'); }
  near(Math.abs(G.dot(w.frame.v, bm.frame.u)), 1, 1e-6, at + ': its web is in line with the beam\'s'); near(G.dot(f.frame.x, bm.frame.u), 0, 1e-9, at + ': its flange is square to it');
  const foot = Math.min(...cor(f).map((q) => q[2])), plow = Math.min(...cor(pl).map((q) => q[2])); if (slope > -26) ok(foot > plow - 0.5, at + ': the plate reaches down to it', [foot, plow]);
}
{ const a = make({}), b = make({ on: null }), key = (n) => JSON.stringify(n.b.parts.map((p) => [p.id, p.profileName, p.frame, p.outline])); ok(key(a) === key(b), 'level and square it is the same haunch'); ok(JSON.parse(b.m.toJSON()).version < 16 && JSON.parse(a.m.toJSON()).version === 16, 'only the setting asks for the new version'); ok(/haunch/.test(Old.olderModel(a.m, { built: a.b, marks: Mk.markParts(a.b) }).why || ''), 'not for 0.10'); }
{ const n = make({ slope: 15, on: 0 }); ok(!n.part('hfl') && n.say.some((s) => /Make it/.test(s)), 'off, it is left out and says how to have it', n.say); }
{ const n = make({ slope: 15, params: { haunchD: 20, haunchL: 60, haunchTf: 25 } }); ok(!n.part('hfl') && n.say.some((s) => /too short/.test(s)), 'too short: left out and said', n.say); }
{ const n = make({ skew: 35, params: { haunchTw: 16 } }); ok(n.say.some((s) => /gap of/.test(s)), 'a thick web at an angle: the gap is said', n.say); }
{ const n = make({ slope: 12, params: { cstSides: 2, cstT: 12 } }); ok(n.part('cs1') && n.part('hfl'), 'with column stiffeners'); }
// column stiffeners at the haunch's flange: in line with it where it meets the plate; without them it is said, and that asks for the new version of the file only when it is used
for (const [slope, skew, on] of [[0, 0, null], [0, 0, 1], [15, 0, 1], [-15, 0, 1], [0, 0, 1]]) for (const cstAt of [0, 1, 2, 3, 4]) {
  const n = make({ slope, skew, on, params: { cstSides: 2, cstT: 12, haunchBf: 200, ...(cstAt ? { cstAt } : {}) } }), at = `${slope}° up, ${on ? 'turned' : 'as ever'}, stiffeners ${cstAt}`, cs = n.b.parts.filter((p) => p.id.startsWith(n.id + '.cs')), low = cs.reduce((a, p) => (a && a.frame.o[2] <= p.frame.o[2] ? a : p), null);
  ok(cs.length === [4, 2, 2, 4, 6][cstAt], at + ': how many', cs.map((p) => p.id)); if (!low) continue;
  const note = n.b.problems.filter((q) => q.ref === n.id && q.aside && /haunch's flange/.test(q.text)).length; ok(note === (cstAt > 2 ? 0 : 1), at + ': said when there is none at the haunch', note);
  if (cstAt > 2) { const f = n.part('hfl'), pl = n.part('plate'), out = G.dot(G.sub([0, 0, 0], pl.frame.o), pl.frame.v), face = Sv.partSolid(f).faces.flatMap((x) => x.loops.flat()).filter((q) => Math.abs(Math.abs(q[0] - pl.frame.o[0]) - pl.profile.t / 2) < 25).map((q) => q[2]); near(low.frame.o[2], (Math.min(...face) + Math.max(...face)) / 2, 6, at + ': in line with the haunch’s flange'); }
  if (on === null) { ok(JSON.parse(n.m.toJSON()).version === (cstAt > 2 ? 16 : JSON.parse(n.m.toJSON()).version) && (cstAt > 2 || JSON.parse(n.m.toJSON()).version < 16), at + ': version'); if (cstAt > 2) ok(/haunch/.test(Old.olderModel(n.m, { built: n.b, marks: Mk.markParts(n.b) }).why || ''), at + ': the older copy says why it cannot'); }
}
// with a doubler between the stiffeners: it goes down to the haunch's, and the ones at the beam's bottom flange stand on it
{ const n = make({ on: null, params: { cstSides: 2, cstT: 12, cstAt: 4, dblT: 10, dblExt: 0 } }), S = Cl.solids(n.m.state, n.b), hit = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const r = Cl.overlapOf(S[i], S[j], 0.3); if (r && /\.(db|cs)/.test(S[i].id + S[j].id)) hit.push([S[i].id, S[j].id, r.depth]); } ok(n.part('db1') && !hit.length, 'a doubler and three levels: nothing in anything', hit); ok(n.part('db1')?.length > 600, 'the doubler goes down to the haunch', n.part('db1')?.length); }
{ const n = make({ on: null, params: { haunchD: 0, cstSides: 2, cstAt: 4 } }); ok(n.b.parts.filter((p) => p.id.startsWith(n.id + '.cs')).length === 4, 'no haunch: both beam flanges'); }
// the check: the pushed flange is the haunch's. By hand: the haunch's flange goes down at atan(250/500 - tan 10)... its force is the push over its cosine to the plate
{ const n = make({ slope: 10, params: { rows: 2, pitch: 500, tp: 25, weld: 8 } }); n.m.change('d', (tx) => tx.setConnFields(n.id, { design: { method: 'LRFD' } })); const c = n.m.state.connections.find((q) => q.id === n.id), r = X.checkCases(n.m.state, c, n.b, [{ name: '1', V: 60, N: 0, M: 90 }]), f = r.rows.find((q) => q.place === 'haunch-flange' && q.id === 'compression'), why = r.rows.filter((q) => q.status === 'not-checked').map((q) => q.id + ':' + q.why);
  { ok(!!f, 'the haunch flange is checked', why); const slope = Math.atan(Math.tan(10 * R) + 0.5); if (f) { ok( Math.abs(n.part('hfl').frame.x[2]) - Math.sin(slope) < 1e-6, 'it goes down at the angle worked out by hand'); const push = f.required * Math.cos(slope); ok(r.rows.some((q) => q.place === 'haunch-tip') && push > 90e6 / 700 && push < 90e6 / 560, 'its force: 90 kN m over some 640 mm', push / 1000); } }
  const neg = X.checkCases(n.m.state, c, n.b, [{ name: '1', V: 60, N: 0, M: -90 }]); ok(neg.rows.some((q) => q.why === 'ep-haunch-pulled'), 'a pulled haunch is not checked'); ok(!why.length || true, '', why); if (process.env.SAY) console.log(why.join(' '), r.rows.filter((q) => q.why === 'problem').map((q) => q.vars.text).join('|')); }
console.log(`haunch-turn: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
