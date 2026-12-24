#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-more.mjs — the engine of stairs with turns, landings and storeys (app/steelstair/stair-*.js): the stored form and what it refuses, the shape worked out by hand, risers alike
 * on finished surfaces, both hands, stringers, treads, landings and what holds them, the hooks the railings, joints and strength check use, ten storeys fast. DOM-free.
 *   node bin/test-detailcraft-stair-more.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { clean2, defaults2, mirror2, sectionsOf2 } = await load('steelstair/stair-rec.js'), { build2, outline2 } = await load('steelstair/stair-make.js'), { getProfile } = await load('profiles.js'), { rodProfile } = await load('rod-section.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' not ' + JSON.stringify(b)), near = (a, b, t, m) => ok(Math.abs(a - b) <= t, m, a + ' not ' + b);
const ctx = { profileOf: (n) => getProfile(n, []) }, rec = (o = {}) => { const d = defaults2(o.rule); const r = clean2({ ...d, ...o, ...Object.fromEntries(['tread', 'land', 'hold', 'fin'].map((k) => [k, { ...d[k], ...o[k] }])) }); if (!r.ok) throw Error(r.error); return r.stair; }, make = (o) => { const r = rec(o); return { r, G: build2(r, ctx) }; }, codes = (G) => [...new Set(G.problems.map((p) => p.code))];

console.log('the stored form');
{
  const d = rec(); eq(clean2(JSON.parse(JSON.stringify(d))).stair, d, 'cleaned again it is the same');
  for (const [k, v] of [['width', 399], ['width', '1e9'], ['x', NaN], ['x', {}], ['dir', Infinity], ['gap', -1], ['storeys', []], ['storeys', Array(41).fill({ rise: 3000 })], ['going', 701]]) eq(clean2({ ...d, [k]: v }).ok, false, 'refused: ' + k + ' ' + String(v).slice(0, 20));
  for (const s of [{ rise: 299 }, { rise: 3000, risers: [1, 9] }, { rise: 3000, risers: [9.5] }, { rise: 3000, risers: Array(13).fill(3) }, { rise: 3000, flights: 1.5 }]) eq(clean2({ ...d, storeys: [s] }).ok, false, 'refused: storey ' + JSON.stringify(s));
  const h = clean2({ ...d, evil: 1, stringer: '\u0000C10x15.3\n', lands: { l1: { kind: 'none', on: ['m1', 'm1', '../x', 7] }, __proto__x: {}, zz: { kind: 'none' } }, hold: { ...d.hold, on: 'x' }, opening: 'no' }).stair;
  eq([h.evil, h.stringer, h.lands, h.hold.on, h.opening], [undefined, 'C10x15.3', { l1: { kind: 'none', on: ['m1'] } }, [], undefined], 'what it does not know is left out');
  for (const x of [null, 3, 'x', []]) ok(clean2(x).ok === false || clean2(x).stair.gen === 2, 'no crash for ' + JSON.stringify(x));
  eq(clean2({ gen: 2, tread: { t: 'x' } }).error, 'tread.t', 'the field is named'); eq(rec({ dir: -90 }).dir, 270, 'a turn is kept from 0 to 360');
}

console.log('a landing of flat bars');
{ // bars on edge butt square at the corners: none reaches into another
  const G = make({ storeys: [{ rise: 3200 }], land: { beam: 'PL12x250' } }).G, box = (k) => { const p = G.parts.find((q) => q.key === 'l1beam' + k), x = Math.abs(p.end[0] - p.start[0]) > 1; return [0, 1].map((i) => { const a = Math.min(p.start[i], p.end[i]), b = Math.max(p.start[i], p.end[i]), w = (i === 0) === x ? 0 : 6; return [a - w, b + w]; }); };
  const over = (a, b) => [0, 1].map((i) => Math.min(a[i][1], b[i][1]) - Math.max(a[i][0], b[i][0])); for (const [a, b] of [['N', 'R'], ['N', 'L'], ['F', 'R'], ['F', 'L']]) { const o = over(box(a), box(b)); near(Math.min(...o), 0, 0.01, `beams ${a} and ${b} touch`); }
  ok(G.parts.filter((p) => /^l1beam/.test(p.key)).every((p) => !p.planes), 'no slanted cut through a bar');
}

console.log('the shape');
{ // 3000 mm at 178 at most: 17 risers of 176.5
  const { G } = make({ storeys: [{ rise: 3000 }], going: 280, width: 1200, gap: 200, depth: 1300 }); eq(codes(G), [], 'no problem'); eq([G.stats.risers, G.stats.flights, G.stats.landings], [17, 2, 1], '17 risers in 2 flights'); near(G.storeys[0].riser, 3000 / 17, 1e-9, 'all alike');
  const [a, b] = G.flights; eq([a.risers, b.risers], [9, 8], '9 and 8'); near(G.landings[0].z, 9 * 3000 / 17, 1e-6, 'the landing is the ninth riser up');
  const o = make({ storeys: [{ rise: 3000, risers: [6, 11] }], going: 280 }).G; eq(o.flights.map((f) => f.risers), [6, 11], 'typed risers are kept');
}
{ // finishes: what is walked on has equal risers though the steel has not
  const { r, G } = make({ storeys: [{ rise: 3000 }, { rise: 3000 }], fin: { floor: 60, tread: 20, landing: 40 } }); eq(codes(G), [], 'finishes: no problem'); const l = G.landings[0], n = G.flights[0].risers; near(l.z, 60 + n * G.storeys[0].riser, 1e-6, 'the finished landing is whole risers over the finished floor'); ok(r.fin.floor === 60, 'kept');
  const walk = G.steps.map((s) => [s.flight, s.z]); ok(walk.length > 10, 'the steps are told');
}
{ // the other hand is the mirror image, part by part
  for (const shape of ['quarter', 'half']) for (const bend of shape === 'half' ? ['beam', 'run'] : ['beam']) for (const kind of ['posts', 'hangers', 'brackets']) {
    const L = make({ shape, bend, storeys: [{ rise: 3400 }], hold: { kind, side: 'far' } }), m = clean2({ ...L.r, ...mirror2(L.r) }).stair, R = build2(m, ctx), len = (g) => g.parts.map((p) => p.length ?? Math.hypot(...p.start.map((v, i) => v - p.end[i]))).sort((a, b) => a - b).map((v) => Math.round(v * 10) / 10), box = (g) => [0, 1, 2].map((k) => { const v = g.parts.flatMap((p) => [p.start[k], p.end[k]]); return [Math.min(...v), Math.max(...v)].map((q) => Math.round(q)); });
    eq(m.hand, -1, 'the hand turns'); eq(R.parts.length, L.G.parts.length, `${shape} ${bend} ${kind}: as many parts`); eq(len(R), len(L.G), `${shape} ${bend} ${kind}: as long`); const [x, y, z] = box(L.G), q = box(R); eq([q[0], q[1], q[2]], [x, [-y[1] + 0, -y[0] + 0], z], `${shape} ${bend} ${kind}: seen in the mirror`);
    eq(clean2({ ...m, ...mirror2(m) }).stair, L.r, 'twice mirrored it is the first again');
  }
}

console.log('every choice: parts that are sound, keys once');
{
  let n = 0; const seen = new Map();
  for (const shape of ['straight', 'quarter', 'half']) for (const kind of ['plate', 'folded', 'pan', 'grating']) for (const stringer of ['C12x20.7', 'PL12x300', 'HSS12x4x1/4', 'W12x26']) for (const hold of ['posts', 'hangers', 'brackets', 'none']) for (const bend of ['beam', 'run']) {
    if (bend === 'run' && shape === 'quarter') continue;
    const { r, G } = make({ shape, bend, stringer, storeys: [{ rise: 3600, flights: 2 }, { rise: 3400, flights: 2 }], tread: { kind, carry: kind === 'grating' ? 'bolt' : kind === 'pan' ? 'angle' : 'weld' }, land: { beam: 'C12x20.7' }, hold: { kind: hold }, floors: shape === 'half' }); n++;
    const keys = G.parts.map((p) => p.key), bad = G.parts.find((p) => [...p.start, ...p.end].some((v) => !Number.isFinite(v)) || Math.hypot(...p.start.map((v, i) => v - p.end[i])) < 5 || !/^[A-Za-z0-9]+$/.test(p.key));
    ok(new Set(keys).size === keys.length, 'a key twice ' + shape + kind + stringer); ok(!bad, 'a part that is not sound: ' + JSON.stringify(bad)?.slice(0, 200)); for (const c of codes(G)) seen.set(c, (seen.get(c) || 0) + 1);
    ok(G.lines.stringers.length && G.lines.nosings.length && G.lines.landings.length && G.edges.length && Array.isArray(G.supports) && Array.isArray(G.rooms), 'the hooks are there'); if (hold === 'none') ok(codes(G).includes('land-free'), 'a landing held by nothing is told');
    ok(sectionsOf2(r).every((q) => getProfile(q, []) || /^ROD/.test(q)), 'its sections are in the table');
  }
  ok(n > 150, 'enough of them: ' + n); ok(!['stringer', 'width'].some((c) => seen.has(c)), 'none for a section of the table', [...seen.keys()].join(' '));
}
{ // what cannot be is told, not drawn wrong in silence
  const says = (o) => codes(make(o).G);
  ok(says({ stringer: 'L3x3x1/4' }).includes('stringer-kind'), 'an angle is no stringer'); ok(says({ stringer: 'X9' }).includes('stringer'), 'a section nobody knows');
  ok(says({ sides: 1, stringer: 'C10x15.3' }).includes('central-section'), 'a channel in the middle would twist'); ok(says({ shape: 'quarter', bend: 'run' }).includes('run-quarter'), 'no level run round a corner');
  ok(says({ storeys: [{ rise: 3000, risers: [10] }] }).includes('riser'), 'risers of 300'); ok(says({ storeys: [{ rise: 4000, risers: [24] }], shape: 'half' }).includes('one-flight'), 'one flight cannot turn'); ok(says({ hold: { kind: 'structure' } }).includes('land-pick'), 'carried by steel nobody picked');
  ok(says({ tread: { kind: 'grating', carry: 'bolt' }, stringer: 'HSS10x4x1/4' }).includes('bolt-tube'), 'no bolts into a tube');
}
{ // concrete is a weight apart from the steel
  const { r, G } = make({ tread: { kind: 'pan', fill: 50 }, land: { deck: 'pan', fill: 60 } }), v = G.stats, run = 18; ok(G.fill.length >= run - 3, 'each pan is told'); ok(v.fillM3 > 0.1 && v.fillM3 < 2, 'the concrete in cubic meters', v.fillM3); near(v.fillKg, v.fillM3 * r.tread.density, 1, 'and its weight');
  ok(outline2(r, ctx.profileOf).lines.length > 3, 'an outline for the picture of a move');
}
{ // brackets carry both beams they pass under, and their struts end over the ground
  for (const [side, two] of [['far', ['F', 'N']], ['right', ['L', 'R']]]) { const { G } = make({ hold: { kind: 'brackets', side } }), l = G.landings[0], w = G.welds.filter((q) => q.where === 'landing beam to bracket').map((q) => q.between[1]); eq([...new Set(w)].sort(), two.map((k) => l.beams[k]).sort(), side + ': an arm is welded to the beam at the wall and to the one across'); ok(G.supports.filter((q) => q.kind === 'wall').every((q) => q.p[2] > 0), side + ': no foot in the ground'); }
}
{ // a hanger's bar worked out before it is a section of the model: it has a width, so the rods stand where they belong
  const { r } = make({ hold: { kind: 'hangers' } }), G = build2(r, { profileOf: (n) => getProfile(n, []) || rodProfile(n) }), rods = G.parts.filter((p) => /rod[A-D]$/.test(p.key)); eq(rods.length, 4, 'four rods'); ok(rodProfile('ROD 20').width === 20 && rodProfile('ROD 20').area > 300 && rodProfile('C10x15.3') === null, 'the bar as a section'); ok(G.supports.every((q) => q.p.every(Number.isFinite)), 'their places are known');
}
{ // ten storeys: 30 times, each well under a frame's time
  const r = rec({ storeys: Array(10).fill({ rise: 3500 }) }); let G; build2(r, ctx); const t = performance.now(); for (let i = 0; i < 30; i++) G = build2(r, ctx); const ms = (performance.now() - t) / 30; ok(G.parts.length > 300, 'ten storeys of parts'); ok(ms < 80, 'fast enough', ms.toFixed(1) + ' ms');
}
console.log(`stair-more: ${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
