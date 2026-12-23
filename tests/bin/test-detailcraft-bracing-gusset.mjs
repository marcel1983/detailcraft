#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-bracing-gusset.mjs — the present gusset with a slotted tube: the weld in the list is as long as the steel that touches, a lap that is too
 * short or too long is said, a gusset made before the slots stays as it was, and a slot with a round end comes back from our own IFC file at any angle.
 * Run: node bin/test-detailcraft-bracing-gusset.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, G, Mk, Ifc, IfcIn, Rb, W, C, K, S] = await Promise.all(['model.js', 'build.js', 'geom.js', 'marks.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'connections.js', 'conn-kinds.js', 'slot.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };

const made = (profile, deg, params) => {
  const m = new M.Model(M.starterState('Gusset')), a = deg * Math.PI / 180; let j;
  m.change('make', (tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 8000] }), b = tx.addMember({ type: 'brace', profile, start: [0, 0, 3000], end: [4000 * Math.sin(a), 0, 3000 + 4000 * Math.cos(a)] });
    j = tx.addConnection({ type: 'gusset', brace: b, end: 'start', support: c, params });
  });
  const b = B.build(m.state);
  return { m, j, b, tube: b.parts.find((p) => p.type === 'brace'), plate: b.byId.get(j + '.gusset'), weld: b.welds.find((w) => w.conn === j && w.whereKey === 'conn.weld.knife'), say: b.problems.map((p) => p.text).join(' | ') };
};
/** How much of the tube's walls lies on the gusset: 1 mm steps along each wall. */
const touches = ({ tube, plate }) => {
  const n = plate.frame.v, q = G.norm(G.cross(n, tube.frame.x)), pr = tube.profile, flat = Math.abs(G.dot(tube.frame.u, n)) > 0.7, half = (pr.kind === 'CHS' ? Math.sqrt(pr.D ** 2 - plate.profile.t ** 2) : flat ? pr.depth : pr.width) / 2; let l = 0;
  for (const sg of [-1, 1]) for (let x = 0.5; x < 1000; x++) { const p = G.toLocal(plate.frame, G.add(G.toWorld(tube.frame, x, 0, 0, tube.voff), G.mul(q, sg * half)), 0); if (p.x >= 0 && p.x <= plate.length && Math.abs(p.u) <= plate.profile.b / 2) l += 2; }
  return l;
};
for (const profile of ['HSS4x4x1/4', 'HSS6x4x1/4', 'HSS6.625x0.280']) for (const deg of [25, 45, 60]) {
  const q = made(profile, deg, { slotCut: 1 }), l = touches(q);
  ok(Math.abs(q.weld.length - l) <= 9 && q.weld.length >= 800, `${profile} at ${deg}°: the weld is as long as the steel that touches`, q.weld.length + ' is not ' + l);
}
ok(made('HSS4x4x1/4', 45, {}).weld.length === 800, 'a gusset from before the slots keeps its length');
ok(/laps 60 mm.*101\.6 mm.*U = 0\.\d/.test(made('HSS4x4x1/4', 45, { slotCut: 1, lap: 60 }).say), 'a short lap is said', made('HSS4x4x1/4', 45, { slotCut: 1, lap: 60 }).say);
ok(/more than half/.test(made('HSS4x4x1/4', 45, { slotCut: 1, lap: 2500 }).say), 'one past the middle of the brace too');
ok(!/laps/.test(made('HSS4x4x1/4', 45, { slotCut: 1 }).say), 'the usual lap is not');
// U by hand: HSS6x6 (h = w = 152.4, wall 5.92), plate 12, lap 200: b = 70.2; (2·70.2² + 5.92·152.4 − 2·5.92²) / (2·152.4 + 4·70.2 − 4·5.92) = 10688.2 / 561.92 = 19.021; x = 51.18; U = 0.744
ok(Math.abs(C.tubeLag({ kind: 'RHS', t: 5.92 }, { h: 152.4, w: 152.4, tp: 12, lap: 200 }) - 0.744) < 0.0006, 'shear lag of a square tube', C.tubeLag({ kind: 'RHS', t: 5.92 }, { h: 152.4, w: 152.4, tp: 12, lap: 200 }));
// round, D = 168.3, no plate thickness: x = 2R/π = 53.57; lap 168.3: x/l = 0.3183; U = (1 + 0.3183^3.2)^−10 = 1.02565^−10 = 0.776
ok(Math.abs(C.tubeLag({ kind: 'CHS', t: 7 }, { h: 168.3, w: 168.3, tp: 0, lap: 168.3 }) - 0.776) < 0.0006, 'and of a round one', C.tubeLag({ kind: 'CHS', t: 7 }, { h: 168.3, w: 168.3, tp: 0, lap: 168.3 }));
{
  const { m, j } = made('HSS10x10x3/8', 45, {}), c = m.connection(j);
  ok(K.newOne(m.state, { type: 'gusset', brace: c.brace, end: 'start', support: c.support }).params.lap === 255, 'a new gusset laps no less than the tube is deep');
}
{   // round slot ends, out and in
  const api = new W.IfcAPI(); await api.Init(); let lost = [];
  for (const profile of ['HSS4x4x1/4', 'HSS6.625x0.280']) for (let deg = 20; deg <= 70; deg += 5) for (const tp of [9.525, 12.7]) {
    const { m, b } = made(profile, deg, { slotCut: 1, slotEnd: 1, tp }), r = await IfcIn.importIfc(W, api, new TextEncoder().encode(Ifc.writeIfc(m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') })));
    const was = b.parts.find((p) => p.type === 'brace').cuts[0], now = r.state.members.find((x) => x.type === 'brace')?.cuts?.[0];
    if (!now || now.round !== 1 || Math.abs(now.width - was.width) > 0.02 || Math.abs(now.length - was.length) > 0.05) lost.push([profile, deg, tp].join());
  }
  ok(!lost.length, 'slots with a round end come back from the IFC file', lost.join(' '));
}
const q = Math.SQRT2 - 1, l6 = [[-10, -5], [10, -5, q], [15, 0, q], [10, 5], [-10, 5, q], [-15, 0, q]], at = S.slotOfLoop(l6);
ok(at && at.r === 5 && at.run === 20 && !at.c.some(Math.abs), 'half circles in two pieces are a slot', JSON.stringify(at));
ok(!S.slotOfLoop([[-10, -5], [10, -5, q], [15, 0, q], [10, 5], [-10, 5]]) && !S.slotOfLoop([[0, 0, q], [5, 5], [0, 10], [-10, 10], [-10, 0], [-5, 0]]), 'other outlines are not');
console.log(`bracing-gusset: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
