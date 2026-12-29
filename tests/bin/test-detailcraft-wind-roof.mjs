#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-wind-roof.mjs — wind on a roof by the ASCE 7 directional procedure, against examples that others published.
 *   node bin/test-detailcraft-wind-roof.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const W = await load('frame/wind-roof-asce7.js'), { PSF, MPH, FT, velocityPressure } = await load('frame/wind-asce7.js'), { SOURCES } = await load('frame/loads-sources.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, a + ' for ' + b);

// ---- the coefficients that worked examples print, to the decimals they give
for (const [who, hL, theta, neg, pos, lee] of [
  ['SkyCiv, 7-10', 0.516, 10.62, -0.89, -0.18, -0.51], ['SCIA, 7-10', 0.65625, 20.56, -0.48, -0.03, -0.6], ['StructSuite, 7-22', 0.6875, 26.57, -0.33, 0.15, -0.6],
  ['guide of ASCE, 7-10', 0.5, 14, -0.74, -0.18, -0.5], ['Struware, 7-10', 0.18, 18.43, -0.36, 0.14, -0.57], ['SkyCiv, 7-16', 0.232, 26.57, -0.2, 0.3, -0.6]]) {
  const c = W.roofCp(theta, hL); near(c.neg, neg, 0.0055, who + ': windward, uplift'); near(c.pos, pos, 0.0055, who + ': windward, the other value'); near(c.lee, lee, 0.0065, who + ': leeward');
}
ok(W.roofCp(9.9, 0.5) === null && W.roofCp(30.1, 0.5) === null, 'under 10° and above 30° the table is not used');
ok(W.roofZones(0.35).map((z) => z.neg).join() === '-0.9,-0.9,-0.5,-0.3' && W.roofZones(1.4).map((z) => z.neg).join() === '-1.3,-0.7,-0.7,-0.7', 'a low roof by its distance from the edge');

// ---- the pressures of the example of the guide of ASCE: 135 mph, exposure B, h 20 ft, monoslope of 14°, 40 ft along the wind; it prints qh 24.6 psf
{
  const g = { V: 135 * MPH, exposure: 'B', h: 20 * FT * 1000, L: 40 * FT * 1000, theta: 14, edition: '7-10' }, r = W.roofWind(g), psf = (v) => v / PSF, one = (cp, s) => r.cases.find((c) => c.cp === cp && Math.sign(c.gcpi) === s);
  near(psf(r.qh), 24.6, 0.15, 'velocity pressure'); ok(r.cases.length === 4, 'four cases');
  near(psf(one('neg', 1).windward), -19.9, 0.15, 'windward slope, pressure inside'); near(psf(one('neg', -1).windward), -11.0, 0.15, 'suction inside');
  near(psf(one('neg', 1).leeward), -14.9, 0.15, 'leeward slope, pressure inside'); near(psf(one('neg', -1).leeward), -6.0, 0.15, 'suction inside');
  const z = W.roofWind({ ...g, along: true, L: 80 * FT * 1000 }).cases[0].zones; ok(z.length === 4 && Math.abs(z[1].to - g.h) < 1e-6 && z[3].to === null, 'along the ridge: by the distance'); near(psf(z[0].p), 24.6 * (0.85 * -0.9 - 0.18), 0.15, 'and at the edge');
  near(r.qh, velocityPressure({ V: g.V, exposure: 'B', z: g.h, edition: '7-10' }), 1e-9, 'the same pressure as for the walls');
}
// ---- what it does not answer has no figure
const base = { V: 45, h: 6000, L: 18000, theta: 5.7 }, err = (o) => W.roofWind({ ...base, ...o }).error;
ok(err({ V: 0 }) === 'no-speed' && err({ V: undefined }) === 'no-speed' && err({ theta: 31 }) === 'steep' && err({ enclosure: 'open' }) === 'open' && err({ exposure: 'A' }) === 'choice' && err({ h: 0 }) === 'size', 'no speed, too steep, no walls, no such exposure: refused');
near(W.MIN_ROOF, 383.04, 0.05, 'the least load on a roof, 8 psf');
ok(['wind.roofCp', 'wind.roofFlat', 'wind.min8'].every((k) => new Set(SOURCES[k].urls.map((u) => new URL(u).hostname.replace(/^www\./, ''))).size >= 2 && SOURCES[k].urls.every(Boolean)), 'each has two sources or more');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
