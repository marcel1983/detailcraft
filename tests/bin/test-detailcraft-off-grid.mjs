#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-off-grid.mjs — a project with further grids: how far from its lines the steel off them stands, on plans and on a roof plane; how each
 * base plate is set; the elevation of a ray; the arc of angles past the bubbles; the model ref of a file opened again; a plumb cut that cannot reach.
 *   node bin/test-detailcraft-off-grid.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const G = await load('grids.js'), Md = await load('model.js'), D = await load('drawings.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } }, section = (s) => console.log('\n' + s);
const made = (m) => { const b = build(m.state), k = markParts(b); return { b, k, sheets: D.drawingSet(m.state, b, k, { date: '2026-01-01' }).sheets }; }, words = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);

const row = (l, a) => l.map((label, i) => ({ label, at: a[i] })), m = new Md.Model(Md.starterState('Off the grid'));
m.change('g', (tx) => { tx.putGrid({ name: 'W', kind: 'rect', at: [20000, 0], turn: 30, cross: 90, x: row(['11', '12', '13'], [0, 6000, 12000]), y: row(['P', 'Q'], [0, 8000]) });
  tx.putGrid({ name: 'R', kind: 'radial', at: [-12000, 4000], turn: 90, x: row(['R1', 'R2', 'R3', 'R4'], [0, 60, 120, 180]), y: row(['T', 'U'], [3000, 7000]) }); });
const [, W, R] = G.gridsOf(m.state), at = (g, a, b, z) => [...G.gridPoint(g, a, b), z];
m.change('s', (tx) => { const M = (type, profile, a, b, o = {}) => { const r = tx.addMember({ type, profile, start: a, end: b, ...o }); return r?.id ?? r; }, base = (c, p = {}) => tx.addConnection({ type: 'baseplate', column: c, params: { sx: 350, sy: 250, ...p } });
  for (const x of [0, 6000, 12000]) for (const y of [0, 8000]) base(M('column', 'W12x50', at(W, x, y, 0), at(W, x, y, y ? 6000 : 4000), { rotation: 30 }));
  for (const s of [0, 60, 120, 180]) base(M('column', 'HSS6x6x3/8', at(R, s, 7000, 0), at(R, s, 7000, 4000), { rotation: 90 + s }));
  base(M('column', 'W12x50', [0, 0, 0], [0, 0, 4000], { rotation: 90 })); base(M('column', 'W12x50', [6000, 0, 0], [6000, 0, 4000])); base(M('column', 'W12x50', [7500, 3500, 0], [7500, 3500, 4000], { rotation: 17 }));
  for (const y of [2000, 4000, 6000]) M('beam', 'W8x18', at(W, 0, y, 4000), at(W, 6000, y, 4000)); for (const y of [2000, 4000, 6000]) M('beam', 'W8x18', at(W, 6000, y, 4000), at(W, 12000, y, 4000));
  for (const x of [0, 6000, 12000]) M('beam', 'W14x30', at(W, x, 0, 4000), at(W, x, 8000, 4000)); for (const y of [0, 8000]) M('beam', 'W14x30', at(W, 0, y, 4000), at(W, 12000, y, 4000));
  M('beam', 'W12x26', [0, 0, 4000], [6000, 0, 4000]); M('beam', 'W12x26', [2200, 0, 4000], [6000, 3700, 4000]); M('beam', 'W10x22', at(R, 0, 7000, 4000), at(R, 60, 7000, 4000)); M('beam', 'W10x22', at(R, 25, 3000, 4000), at(R, 40, 5200, 4000));
  const s = 2000 / 8000, z = (y) => 4000 + y * s; for (const x of [0, 6000, 12000]) M('beam', 'W14x30', at(W, x, 0, 4000), at(W, x, 8000, 6000), { position: 'top' }); for (const y of [500, 2300, 4100, 5900, 7600]) M('beam', 'C10x20', at(W, 0, y, z(y)), at(W, 12000, y, z(y)), { position: 'bottom', rotation: 14.0362 });
  const { U } = G.gridWays(W), n = [U[1] * s, -U[0] * s, 1]; tx.putPlane({ name: 'Roof', o: at(W, 0, 0, 4000), u: [U[0], U[1], 0], n, sheet: true }); });
const { b, k, sheets } = made(m), of = (id) => sheets.find((s) => s.id === id), has = (say, ...l) => l.every((v) => say.includes(v));
section('plan');
{
  const s = of('plan:Level 2'), say = words(s);
  ok(has(say, '1500', '4500') && has(say, '3500', '2500'), 'a column off the grid, from the lines at its sides', say.join('|').slice(0, 400));
  ok(has(say, '2200') && has(say, '2300'), 'an askew beam by its ends, each from the nearest line');
  ok(say.filter((v) => v === '2000').length >= 2, 'the beams beside each other of a turned bay are one chain');
  ok(has(say, '1268', '1779', '1800') && Math.round(3000 * Math.sin(25 * Math.PI / 180)) === 1268 && Math.round(5200 * Math.sin(20 * Math.PI / 180)) === 1779, 'round a center: square to the nearest ray, and from the nearest ring');
  ok(!say.includes('0'), 'nothing for what is on its lines');
  const T = s.items.filter((i) => i.k === 'text' && ['1268', '1779', '1800', '2200', '2300'].includes(i.s)); ok(T.length === 5 && T.every((i) => i.x > 10 && i.x < s.w - 10 && i.y > 10 && i.y < s.h - 10), 'inside the frame, once each', T.map((i) => i.s).join());
}
section('roof plane');
{
  const s = sheets.find((q) => /^elevation:p/.test(q.id)), say = words(s), long = (v) => String(Math.round(v * Math.hypot(1, 0.25)));
  ok(has(say, long(500), long(1800), long(1700), long(400)), 'its purlins, along the slope', say.join('|').slice(0, 300));
  ok(!say.includes('R3') && has(say, 'P', 'Q'), 'only the grid lines by its steel');
}
section('elevation of a ray');
{
  const a = words(of(`elevation:${R.id}:x:R1`)), z = words(of(`elevation:${R.id}:x:R4`)), one = (l) => l.filter((v) => /HSS6x6x3\/8/.test(v)).length;
  ok(has(a, '3000', '4000', '7000', 'T', 'U') && a.some((v) => /center \(0\) is at the left/.test(v)), 'from the center, which has its line', a.join('|').slice(0, 300));
  ok(one(a) === 1 && one(z) === 1, 'without the column of the ray opposite', one(a) + ' ' + one(z));
}
section('anchor bolt plan');
{
  const s = of('anchors') || sheets.find((q) => /Anchor bolt plan/.test(q.title)), say = words(s);
  ok(has(say, 'Plate set', 'x along 1', 'x along A', 'x along P', 'x along Q', 'x along R1', 'x along R4', 'x at 17°'), 'each plate says which line its x runs along', say.join('|').slice(0, 700));
  ok(say.filter((v) => v === 'x').length === 1 && say.filter((v) => v === 'y').length === 1, 'and the pattern shows x and y');
  ok(say.some((v) => /Drawn with W12x50; also for HSS6x6x3\/8/.test(v)), 'a pattern that stands under two shapes says so');
}
section('angles past the bubbles');
{
  const wide = new Md.Model(Md.starterState('b')); wide.change('g', (tx) => tx.putGrid({ name: 'R', kind: 'radial', at: [-14000, 3500], turn: 90, x: row(['R1', 'R2', 'R3', 'R4', 'R5', 'R6'], [0, 6, 12, 18, 24, 60]), y: row(['T', 'U'], [3000, 6000]) }));
  const g = G.gridsOf(wide.state)[1]; wide.change('s', (tx) => { for (const x of [0, 6, 12, 18, 24, 60]) tx.addMember({ type: 'column', profile: 'W12x50', start: at(g, x, 6000, 0), end: at(g, x, 6000, 4000) }); });
  const three = new Md.Model({ ...Md.starterState('c'), grids: { x: row(['1', '2', '3', '4'], [0, 6000, 12000, 19500]), y: row(['A', 'B', 'C'], [0, 6000, 11000]) } }), rays = [0, 36, 72, 108, 144, 180];
  three.change('g', (tx) => { tx.putGrid({ name: 'W', kind: 'rect', at: [24000, 0], turn: 30, cross: 90, x: row(['5', '6', '7'], [0, 5000, 10000]), y: row(['D', 'E'], [0, 6000]) }); tx.putGrid({ name: 'R', kind: 'radial', at: [-12000, 5500], turn: 90, x: row(rays.map((v, i) => 'R' + (i + 1)), rays), y: row(['Q1', 'Q2'], [3000, 6000]) }); });
  { const g3 = G.gridsOf(three.state)[2]; three.change('s', (tx) => { for (const x of rays) for (const p of [{ type: 'column', end: 4000 }]) tx.addMember({ type: p.type, profile: 'HSS6x6x3/8', start: at(g3, x, 6000, 0), end: at(g3, x, 6000, p.end), rotation: 90 + x }); for (let i = 1; i < 6; i++) tx.addMember({ type: 'beam', profile: 'W12x50', start: at(g3, rays[i - 1], 6000, 4000), end: at(g3, rays[i], 6000, 4000) }); }); }
  for (const s of [...made(three).sheets.filter((q) => /^plan:/.test(q.id)), ...made(wide).sheets.filter((q) => /^plan:/.test(q.id)), of('plan:Level 2')]) {
    const balls = s.items.filter((i) => i.k === 'circle' && Math.abs(i.r - 4) < 0.01), arcs = s.items.filter((i) => i.k === 'path' && i.pts.length > 3), far = (c, p, q) => { const d = [q[0] - p[0], q[1] - p[1]], k = Math.max(0, Math.min(1, ((c[0] - p[0]) * d[0] + (c[1] - p[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1))); return Math.hypot(c[0] - p[0] - d[0] * k, c[1] - p[1] - d[1] * k); };
    const hit = balls.filter((c) => arcs.some((l) => l.pts.some((p, i) => i && far(c.c, l.pts[i - 1], p) < 3.9))); ok(balls.length > 4 && !hit.length, 'no arc through a bubble: ' + s.title, String(hit.length));
  }
}
section('a model that uses none of it');
{
  const p = new Md.Model(Md.starterState('plain')); p.change('s', (tx) => { tx.addMember({ type: 'beam', profile: 'W8x18', start: [0, 2000, 4000], end: [6000, 2000, 4000] }); });
  const w = words(made(p).sheets.find((s) => s.id === 'plan:Level 2')); ok(!w.includes('2000'), 'its plans are as they were');
}
section('model ref');
{
  const json = m.toJSON(), open = () => { const s = Md.readModel(json), q = s.state || s.model || s; const x = q instanceof Md.Model ? q : new Md.Model(q); x.takeIdBlock(); return x; }, a = open(), b2 = open(), c = open();
  ok(D.modelRef(a.state) === D.modelRef(b2.state) && D.modelRef(b2.state) === D.modelRef(c.state), 'the same file opened again has the same ref', [a, b2, c].map((q) => D.modelRef(q.state)).join());
  { const { sampleModel } = await load('sample.js'), x = sampleModel(), was = D.modelRef(x.state); ok(x.state.seq > 1 && was === D.modelRef({ ...x.state }), 'a model from here has the ref of its own number'); x.takeIdBlock(); ok(D.modelRef(x.state) === was, 'and opening it gives the same'); }
  c.change('n', (tx) => tx.addMember({ type: 'beam', profile: 'W8x18', start: [0, 1000, 4000], end: [6000, 1000, 4000] })); ok(D.modelRef(c.state) !== D.modelRef(a.state), 'and a change gives another');
}
section('plumb cut at the low end');
{
  const low = (cut, top = 'top') => { const q = new Md.Model(Md.starterState('r')); q.change('x', (tx) => { const id = (r) => r?.id ?? r, c = id(tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: 90 })), r = id(tx.addMember({ type: 'beam', profile: 'W14x30', position: top, start: [0, 0, 4000], end: [6000, 0, 5500] })); if (cut) tx.addCut(r, { kind: 'plumb', end: 'start' }); tx.addConnection({ type: 'sheartab', column: c, beam: r, end: 'start', params: {} }); }); return build(q.state).problems.map((x) => x.text); };
  ok(low(true).some((x) => /stops 80\.3 mm from the support, not 13\./.test(x)), 'it says how far off the beam stops', low(true).join(' | ')); ok(!low(false).length, 'and square, as it says, there is nothing to say', low(false).join(' | '));
}
section('purlins on a slope, not turned to it');
{
  const { turnedCrossings, freeCrossings } = await load('purlin.js'), q = new Md.Model(Md.starterState('p')), k = Math.atan(0.25) * 180 / Math.PI; let ids;
  q.change('x', (tx) => { const id = (r) => r?.id ?? r; ids = [id(tx.addMember({ type: 'beam', profile: 'W14x30', position: 'top', start: [0, 0, 4000], end: [0, 8000, 6000] })), id(tx.addMember({ type: 'beam', profile: 'C10x20', position: 'bottom', start: [-3000, 4000, 5000], end: [3000, 4000, 5000] }))]; });
  const t = turnedCrossings(q.state, [ids[1]]); ok(!freeCrossings(q.state).length && t.length === 1 && Math.abs(Math.abs(t[0].rot) - k) < 0.01, 'it says the Rotation that is missing', JSON.stringify(t));
  q.change('r', (tx) => tx.updateMember(ids[1], { rotation: t[0]?.rot || 0 })); ok(freeCrossings(q.state).length === 1 && !turnedCrossings(q.state, [ids[1]]).length, 'and with it there is a place for a cleat');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
