#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-gusset-outline.mjs — the plate outline worked out from what it must hold (gusset-outline.js), and the faces of tubes a connection can bear on
 * (connections.js columnFace, supportFace). Run: node bin/test-detailcraft-gusset-outline.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const O = await load('gusset-outline.js'), C = await load('connections.js'), M = await load('model.js'), B = await load('build.js'), G = await load('geom.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const r3 = (l) => JSON.stringify(l, (k, v) => (typeof v === 'number' ? Math.round(v * 1e3) / 1e3 + 0 : v)), same = (a, b, name) => ok(r3(a) === r3(b), name, r3(a) + ' is not ' + r3(b));
const turned = (l) => l.every((a, i) => { const b = l[(i + 1) % l.length], c = l[(i + 2) % l.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0; });

same(O.convex([[0, 0], [10, 0], [5, 0], [10, 10], [0, 10], [4, 4], [0, 5]]), [[0, 0], [10, 0], [10, 10], [0, 10]], 'convex: no inner points, none on a side');
same([O.convex([[0, 0], [5, 5], [10, 10]]), O.convex([[1, 1]]), O.convex([[NaN, 0], [1, 1], [2, 0]])], [[], [], []], 'no outline round a line, a point or nonsense');
same(O.around([10, 20], 5), [[15, 25], [5, 25], [5, 15], [15, 15]], 'a bolt needs a square'); same(O.around([0, 0], 10, [1, 1])[0], [0, 14.142], 'turned with the brace');
const box = [[0, 0], [100, 0], [100, 80], [0, 80]];
same(O.clipFaces(box, [{ p: [20, 0], n: [1, 0] }]), [[20, 0], [100, 0], [100, 80], [20, 80]], 'cut by a face'); same(O.clipFaces(box, [{ p: [20, 0], n: [3, 0], gap: 5 }]).map((p) => p[0]), [25, 100, 100, 25], 'and kept off it');
same(O.clipFaces(box, [{ p: [120, 0], n: [1, 0] }]), [], 'nothing left'); same(O.clipFaces(box, [{ p: [0, 0], n: [0, 0] }]), box, 'a face without a direction is no face');
same(O.clipCorners(box, [[0, 0]], 10), { loop: [[0, 10], [10, 0], [100, 0], [100, 80], [0, 80]], left: [] }, 'a corner cut off'); same(O.clipCorners(box, [[0, 0], [99, 79, 5]], 50), { loop: [[0, 0], [100, 0], [100, 75], [95, 80], [0, 80]], left: [[0, 0]] }, 'not where its sides are too short; each with its own size');
same([O.stepUp(101, 5), O.stepUp(100, 5), O.stepUp(7.3, 0), O.stepUp(100.0000001, 5)], [105, 100, 7.3, 100], 'up to a step');
same(O.roundOut([[0, 0], [98, 0], [98, 71.5], [0, 71.5]], 5), [[0, 0], [100, 0], [100, 75], [0, 75]], 'sides set out'); same(O.roundOut([[3, 0], [98, 0], [98, 71.5], [3, 71.5]], 5, { fixed: [{ p: [3, 0], n: [1, 0] }] })[0], [3, 0], 'but not one on a face'); same(O.roundOut([[3, 0], [98, 0], [98, 71.5], [3, 71.5]], 5)[0], [0, 0], 'which else moves out');
ok(O.roundOut([[0, 0], [100, 0], [100, 50], [99.9, 50.2], [0, 51]], 25).every((p) => p[0] <= 100 + 1e-6 || p[0] <= 125), 'a tiny side between two');

// a brace at a corner, at many slopes: what it must hold is inside, the members' faces are kept, and it is convex
for (let deg = 20; deg <= 70; deg += 5) for (const step of [0, 5, 3.175]) for (const clip of [0, 20]) {
  const a = deg * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], c = [-d[1], d[0]], bolts = [], faces = [{ p: [160, 0], n: [1, 0] }, { p: [0, 150], n: [0, 1] }];
  for (let i = 0; i < 4; i++) for (const s of [-40, 40]) bolts.push({ p: [d[0] * (420 + 75 * i) + c[0] * s, d[1] * (420 + 75 * i) + c[1] * s], edge: 35, along: d });
  const need = [[160, 150], [160, 500], [560, 150]], q = O.gussetOutline({ need, bolts, faces, corners: [[160, 150]], clip, step }), tag = deg + ' degrees, step ' + step + ', clip ' + clip;
  ok(q.loop && turned(q.loop), tag + ': convex', r3(q)); ok(q.loop.every((p) => p[0] >= 160 - 1e-6 && p[1] >= 150 - 1e-6), tag + ': beside the members');
  ok(bolts.every((b) => O.roomIn(q.loop, b.p) > 34.99 || q.short.some((s) => s.p === b.p)), tag + ': the bolts have their edge, or it is said'); ok(need.slice(1).every((p) => O.roomIn(q.loop, p) > -1e-3), tag + ': all that is needed is in it');
  if (clip) ok(!q.left.length && q.loop.some((p) => Math.abs(p[0] - 160) < 1e-3 && Math.abs(p[1] - 170) < 1e-3), tag + ': the corner clipped', r3(q.loop));
  near(q.area, O.outlineArea(O.convex(q.loop)), tag);
}
function near(a, b, tag) { ok(Math.abs(a - b) < 1e-3, tag + ': its area', a + ' is not ' + b); }
same(O.gussetOutline({ need: [[0, 0]] }), { error: 'few' }, 'nothing to go round'); same(O.gussetOutline({ need: box, faces: [{ p: [200, 0], n: [1, 0] }] }), { error: 'none' }, 'the faces leave nothing');
same(O.gussetOutline({ need: box, bolts: [{ p: [10, 40], edge: 30 }], faces: [{ p: [0, 0], n: [1, 0] }] }).short, [{ p: [10, 40], edge: 30, has: 10 }], 'a bolt too near a face is said');

// ---- the faces of tubes ----
const at = (profile, dir, o = {}) => { const m = new M.Model(); let col; m.change('x', (tx) => { col = tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 3000], ...o }); }); const p = B.build(m.state).byId.get(col); return [C.columnFace(p, dir), p]; };
{
  const [i, ip] = at('W12x65', [0, 1, 0]), [w] = at('W12x65', [1, 0, 0]); const all = [i, w], web = all.find((f) => f.onWeb), fl = all.find((f) => !f.onWeb);
  same([web.off, web.wall, web.kind, fl.off, fl.wall, fl.flat], [ip.profile.tw / 2, ip.profile.tw, 'I', ip.profile.d / 2, ip.profile.tf, ip.profile.bf], 'an I-shape: its web and flange as before');
}
for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) for (const position of ['middle', 'top']) {
  const [f, p] = at('HSS8X4X1/4', dir, { position }), side = Math.abs(G.dot(dir, p.frame.u)) > 0.5, c = G.toWorld(p.frame, 1000, 0, 0, p.voff), on = G.add(G.mul(f.n, f.off), G.mul(f.across, f.mid));
  same(f.n, dir, 'a rectangular tube faces ' + dir); same([f.onWeb, f.wall, f.kind, f.flat], [false, p.profile.t, 'RHS', (side ? p.profile.depth : p.profile.width) - 2 * p.profile.ro], 'its wall and flat'); same([on[0], on[1]], [0, 1].map((k) => c[k] + dir[k] * (side ? p.profile.width : p.profile.depth) / 2), 'the middle of its face, ' + position);
}
for (const deg of [0, 30, 45, 100, 215]) for (const position of ['middle', 'top']) {
  const dir = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), 0], [f, p] = at('HSS6.625X0.280', dir, { position }), c = G.toWorld(p.frame, 1000, 0, 0, p.voff), on = G.add(G.mul(f.n, f.off), G.mul(f.across, f.mid));
  same([f.n, f.flat, f.wall, f.kind], [dir, 0, p.profile.t, 'CHS'], 'a round tube faces any way, ' + deg); same([on[0], on[1]], [0, 1].map((k) => c[k] + dir[k] * p.profile.depth / 2), 'where the ray leaves it, ' + deg + ' ' + position);
}
{   // supportFace at a tube girder, and what the builders say on tubes
  const joint = (type, support, beamCol, extra = {}) => { const m = new M.Model(); let ids; m.change('x', (tx) => { const s = beamCol === 'column' ? tx.addMember({ type: 'column', profile: support, start: [0, 0, 0], end: [0, 0, 4000] }) : tx.addMember({ type: 'beam', profile: support, start: [0, -2000, 3000], end: [0, 2000, 3000] }), b = tx.addMember({ type: 'beam', profile: 'W10x33', start: [0, 0, 3000], end: [4000, 0, 3000] }); ids = [s, b]; if (type) tx.addConnection({ type, beam: b, end: 'start', column: s, ...extra }); }); return [B.build(m.state), ...ids, m]; };
  const [b, s, q, m] = joint(null, 'HSS16X8X1/2', 'beam'), P = b.byId.get(s), beam = b.byId.get(q), f = C.supportFace({ end: 'start' }, { ...beam, m: m.state.members[1] }, { ...P, m: m.state.members[0] }, [1, 0, 0]);
  same([f.off, f.wall, f.onWeb, f.kind, f.girder?.half, f.n], [P.profile.width / 2, P.profile.t, false, 'RHS', P.profile.width / 2, [1, 0, 0]], 'a tube girder: its side wall'); same(f.girder.hi - f.girder.lo, P.profile.depth - 2 * P.profile.ro, 'and the flat of it');
  for (const type of ['endplate', 'sheartab', 'clipangle', 'moment']) for (const tube of ['HSS8X8X1/2', 'HSS8.625X0.322']) { const [t] = joint(type, tube, 'column'); ok(t.problems.length > 0 && t.problems.every((x) => /I-shape|column is a tube|closed tube|round column/.test(x.text)) && t.parts.length === 2, type + ' on ' + tube + ' is refused, and why', t.problems.map((x) => x.text).join(' ')); }
}
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
