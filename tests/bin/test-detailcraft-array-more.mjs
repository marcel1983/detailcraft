#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-array-more.mjs — copies in two directions and along a member (array-more.js), and the mirror image in any plane (transform.js mirrorPlaneXf):
 * every point of the steel lands where the plane sends it, holes and cuts with it. Run: node bin/test-detailcraft-array-more.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, A, T, SP, C, P, K, G] = await Promise.all(['model.js', 'build.js', 'array-more.js', 'transform.js', 'step-part.js', 'clipboard.js', 'profiles.js', 'block-cut.js', 'geom.js'].map(load)), { arrayInto } = await load('array.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b), why = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };

// two directions
{ const x = A.gridXfs(3, [1000, 0, 0], 2, [0, 2000, 100]); ok(x.length === 11, 'four by three less the original', x.length); ok(new Set(x.map((q) => q.t.join())).size === 11 && x.some((q) => q.t.join() === '3000,4000,200'), 'each in a place of its own');
  ok(why(() => A.gridXfs(2, [1000, 0, 0], 2, [-500, 0, 0])) === 'same-way' && why(() => A.gridXfs(0, [1, 0, 0], 2, [0, 5, 0])) === 'bad-count' && why(() => A.gridXfs(2, [0, 0, 0], 2, [0, 5, 0])) === 'bad-step', 'what makes no sense is refused'); }

// along a line, an arc given by its rise, runs, a helix
const mem = (o) => ({ start: [0, 0, 0], end: [6000, 0, 0], rotation: 0, position: 'middle', profile: 'HSS4.000x0.250', ...o });
{ const p = A.pathOf(mem({})), x = A.pathXfs(p, [500, 80, 0], { n: 5, step: 1000 }); ok(x.length === 5 && x.every((q, i) => Math.abs(q.t[0] - 1000 * (i + 1)) < 1e-3 && Math.abs(q.t[1]) < 1e-6 && q.det === 1), 'along a straight one'); ok(why(() => A.pathXfs(p, [500, 0, 0], { n: 6, step: 1000 })) === 'path-short', 'past its end: refused');
  near(A.pathXfs(p, [500, 0, 0], { n: 4, step: 0 }).at(-1).t[0], 5500, 0.01, 'spread to the end'); ok(A.pathXfs(p, [5000, 0, 0], { n: 4, step: -1000 }).at(-1).t[0] < -3999, 'and toward the start'); }
{ const m = mem({ curve: { rise: 800, axis: 'weak' } }), p = A.pathOf(m), mid = p.at(p.L / 2).p; near(Math.hypot(...p.at(0).p), 0, 1e-6, 'an arc from its start'); near(Math.hypot(mid[0] - 3000, 0), 0, 1e-6, 'its middle'); near(Math.abs(mid[1]) + Math.abs(mid[2]), 800, 1e-6, 'and rise');
  const model = new M.Model(); let id; model.change('a', (tx) => { id = tx.addMember({ type: 'beam', profile: 'HSS4.000x0.250', start: m.start, end: m.end, curve: m.curve, position: 'middle' }); }); const part = B.build(model.state).byId.get(id), Cu = await load('curve.js'), q = Cu.rolledPoint(part, 3000, 0, 0); near(Math.hypot(...q.map((v, i) => v - mid[i])), 0, 0.01, 'to the side the steel goes');
  const x = A.pathXfs(p, [0, 0, 0], { n: 4 }), R = (3000 ** 2 + 800 ** 2) / 1600; for (const t of x) { const at = T.applyPt(t, [0, 0, 0]); ok(Math.abs(Math.hypot(at[0] - 3000, at[1] - Math.sign(mid[1]) * (800 - R)) - R) < 1e-3, 'each copy on the arc', at.join()); } ok(Math.abs(x.at(-1).deg) > 50 && x.every((t) => t.A[2][2] === 1), 'turned with it, upright', x.at(-1).deg);
  ok(A.pathXfs(p, [0, 0, 0], { n: 4, turn: false }).every((t) => t.kind === 'move'), 'or not turned'); }
{ const model = new M.Model(); let post, rail; model.change('a', (tx) => { rail = tx.addMember({ type: 'beam', profile: 'HSS4.000x0.250', start: [0, 0, 3000], end: [6000, 0, 3000] }); post = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 3000] }); });
  const s = model.state, clip = C.readClip(C.copyClip(s, [{ kind: 'member', id: post }], {}).clip); let r; model.change('b', (tx) => { r = arrayInto(tx, clip, A.pathXfs(A.pathOf(s.members.find((q) => q.id === rail)), [0, 0, 1500], { n: 3, step: 2000 })); }); ok(r.members === 3 && model.state.members.slice(2).every((q, i) => Math.abs(q.start[0] - 2000 * (i + 1)) < 1e-6 && q.start[2] === 0), 'posts under a rail', JSON.stringify(model.state.members.map((q) => q.start))); model.undo(); ok(model.state.members.length === 2, 'one undo step'); }

// the mirror image: volume by volume, point by point
/** The volume, the middle and the second moments of a part's steel in the world, from its closed surface; O: worked out about there. */
function steel(p, O) {
  let V = 0; const c = [0, 0, 0], I = [0, 1, 2].map(() => [0, 0, 0]);
  for (const f of SP.partSolid(p).facets) { const l = f.v.map((q) => G.toWorld(p.frame, q[0], q[1], q[2], p.voff).map((v, i) => v - O[i])); for (let i = 1; i + 1 < l.length; i++) { const T3 = [l[0], l[i], l[i + 1]], [a, b, d] = T3, det = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]); V += det / 6; const s = a.map((v, k) => v + b[k] + d[k]);
    for (let j = 0; j < 3; j++) { c[j] += det / 24 * s[j]; for (let k = 0; k < 3; k++) I[j][k] += det / 120 * (s[j] * s[k] + T3.reduce((z, q) => z + q[j] * q[k], 0)); } } }
  return { V, c: c.map((v) => v / V), r: I.map((l, j) => l.map((v, k) => v / V - c[j] / V * c[k] / V)) };
}
const COLD = [P.cleanCustom({ name: 'LC200', kind: 'LC', d: 200, bf: 70, c: 20, t: 2, ri: 3 }).profile, P.cleanCustom({ name: 'Z200', kind: 'Z', d: 200, bf: 70, c: 20, lipA: 50, t: 2, ri: 3 }).profile].filter(Boolean); ok(COLD.length === 2, 'two cold formed ones');
for (const [name, n, p0] of [['sloped', [0.3, 0.4, 1], [500, 200, 900]], ['level', [0, 0, 1], [0, 0, 2000]], ['steep and turned', [1, -0.7, 0.2], [100, 0, 0]]]) for (const prof of ['W12x50', 'C10x20', 'L4x4x1/2', 'L6x4x1/2', 'WT6x25', 'HSS6x4x1/4', 'HSS4.000x0.250', 'LC200', 'Z200']) {
  const profile = P.getProfile(prof, COLD); if (!profile) { ok(false, 'no ' + prof); continue; }
  const m = new M.Model(); let id; m.change('a', (tx) => { for (const q of COLD) if (q.name === prof) tx.setProfile ? tx.setProfile(q) : tx.addProfile(q); id = tx.addMember({ type: 'beam', profile: prof, start: [100, 50, 300], end: [1700, 500, 800], rotation: 25, position: 'middle' }); const face = profile.kind === 'CHS' ? 'top' : 'web'; tx.addHole(id, { face, x: 200, y: 12, d: 18 }); for (const q of [{ form: 'notch', end: 'end', look: 'u', edge: 'high', length: 90, depth: 40, r: 0 }, { form: 'opening', x: 500, y: 30, length: 60, width: 25, look: 'v', side: '-' }, { form: 'plane', end: 'start', web: 12, flange: 25, reach: 60 }]) { const k = K.blockOf(q, profile); if (k.cut) tx.addCut(id, k.cut); } });
  const b1 = B.build(m.state), p1 = b1.byId.get(id), before = b1.problems.length, xf = T.mirrorPlaneXf(p0, n); m.change('b', (tx) => T.transformRefs(tx, tx.s, [{ kind: 'member', id }], xf)); const b2 = B.build(m.state), p2 = b2.byId.get(id), one = steel(p1, [0, 0, 0]), want = T.applyPt(xf, one.c), have = steel(p2, [0, 0, 0]), A3 = xf.A, r = A3.map((a) => A3.map((b) => a.reduce((z, v, i) => z + b.reduce((y, w, j) => y + v * w * one.r[i][j], 0), 0)));
  const off = Math.hypot(...have.c.map((v, i) => v - want[i])), spin = Math.max(...r.flatMap((l, i) => l.map((v, j) => Math.abs(v - have.r[i][j]))));
  ok(p2.cuts.length >= 2 && Math.abs(have.V / one.V - 1) < 1e-4 && off < 0.05 && spin < 20, name + ', ' + prof + ': the same steel, in its image', [have.V / one.V, off.toFixed(3), spin.toFixed(1), p2.cuts.length].join(' ')); ok(b2.problems.length === before, name + ', ' + prof + ': builds');
}
ok(T.mirrorPlaneXf([5, 5, 0], [1, 0, 0]).kind === 'mirror', 'an upright plane is the mirror there was');
{ const m = new M.Model(); let f, c; m.change('a', (tx) => { f = tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 3000] }); }); let r; m.change('b', (tx) => { r = T.transformRefs(tx, tx.s, [{ kind: 'footing', id: f }, { kind: 'member', id: c }], T.mirrorPlaneXf([0, 0, 1000], [0, 0, 1])); }); ok(r.notes.some((q) => q.key === 'xf.note.upright') && m.state.footings[0].top === 0, 'a footing is not hung upside down, and it is said'); }
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' checks' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
