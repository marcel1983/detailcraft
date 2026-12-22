#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-aisc-materials.mjs — strengths for the AISC checks (app/aisc/materials.js): values and limits of the AISC Manual, 16th ed., Tables 2-4 to 2-6
 * and of 360-22 Table J3.2, every name the program itself uses, and "unknown" for everything else.
 * Run: node bin/test-detailcraft-aisc-materials.mjs. Exit 0 = pass.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const M = await import(pathToFileURL(path.join(APP, 'aisc/materials.js')).href);
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ': ' + extra : '')); } };
const IN = 25.4;
const is = (name, product, inches, fy, fu, table) => {
  const r = M.materialOf(name, { product, [product === 'rod' ? 'diameter' : 'thickness']: inches === undefined ? undefined : inches * IN });
  ok(r.ok && r.fyKsi === fy && r.fuKsi === fu && Math.abs(r.fy - fy * 6.894757) < 1e-3 && r.source.includes('Table ' + table) && /p\. |pp\. /.test(r.source), `${name}, ${product}, ${inches}`, JSON.stringify(r));
};
const not = (name, o, reason) => { const r = M.materialOf(name, o); ok(r.ok === false && r.status === 'unknown' && r.reason === reason && !('fy' in r) && !('fu' in r), `${name}, ${JSON.stringify(o)} is unknown (${reason})`, JSON.stringify(r)); };

is('A36', 'shape', undefined, 36, 58, '2-4'); is('A992', 'shape', 4.9, 50, 65, '2-4'); is('A572 Gr 50', 'shape', undefined, 50, 65, '2-4'); is('A572 Gr 65', 'shape', 2, 65, 80, '2-4');
is('A500 Gr B', 'hss', undefined, 46, 58, '2-4'); is('A500 Gr C', 'hss-rect', 0.5, 50, 62, '2-4'); is('A500 Gr C', 'hss-round', 0.5, 50, 62, '2-4'); is('A1085', 'hss', 0.5, 50, 65, '2-4'); is('A1085 Gr A', 'hss', 0.5, 50, 65, '2-4');
is('A53 Gr B', 'pipe', undefined, 35, 60, '2-4'); is('A913 Gr 65', 'shape', undefined, 65, 80, '2-4'); is('A913 Gr 80', 'shape', 3, 80, 95, '2-4'); is('A588', 'shape', undefined, 50, 70, '2-4');
is('A36', 'plate', 0.5, 36, 58, '2-5'); is('A36', 'plate', 8, 36, 58, '2-5'); is('A36', 'plate', 8.25, 32, 58, '2-5');
for (const [g, fy, fu, top] of [[42, 42, 60, 6], [50, 50, 65, 4], [55, 55, 70, 2.5], [60, 60, 75, 2.5], [65, 65, 80, 2]]) {
  is('A572 Gr ' + g, 'plate', top, fy, fu, '2-5'); not('A572 Gr ' + g, { product: 'plate', thickness: top * IN + 0.5 }, 'thickness');
}
is('A588', 'plate', 4, 50, 70, '2-5'); is('A588', 'plate', 4.5, 46, 67, '2-5'); is('A588', 'plate', 6, 42, 63, '2-5'); not('A588', { product: 'plate', thickness: 210 }, 'thickness');
is('A529 Gr 50', 'plate', 1, 50, 65, '2-5'); is('A529 Gr 50', 'bar', 3.5, 50, 65, '2-5'); not('A529 Gr 50', { product: 'plate', thickness: 30 }, 'thickness');
is('F1554 Gr 36', 'rod', 4, 36, 58, '2-6'); is('F1554 Gr 55', 'rod', 0.75, 55, 75, '2-6'); is('F1554 Gr 105', 'rod', 3, 105, 125, '2-6'); not('F1554 Gr 105', { product: 'rod', diameter: 3.5 * IN }, 'thickness');
is('A193 Gr B7', 'rod', 2.5, 105, 125, '2-6'); is('A193 B7', 'rod', 3, 95, 115, '2-6'); is('A449', 'rod', 1, 92, 120, '2-6'); is('A449', 'rod', 1.25, 81, 105, '2-6'); is('A449', 'rod', 1.75, 58, 90, '2-6');
not('A449', { product: 'rod', diameter: 41 }, 'thickness'); is('A36', 'rod', 1, 36, 58, '2-6');
ok(M.materialOf('A992', { product: 'shape' }).notes.includes('no-thickness-limit-printed') && M.materialOf('A992', { product: 'shape' }).to === null, 'no printed limit is told');
ok(M.materialOf('A36', { product: 'plate', thickness: 12 }).to === 8 * IN && M.materialOf('A36', { product: 'plate', thickness: 250 }).from === 8 * IN, 'the limits are given');

for (const n of ['A572 Gr. 50', 'ASTM A572 Grade 50', 'A572-50', 'a572 gr50', 'A572/A572M Gr 50', 'A572M Gr 345', ' A572  Gr  50 ']) is(n, 'plate', 1, 50, 65, '2-5');
for (const n of ['A500', 'A572', 'A53', 'F1554', 'A913', 'A500 Gr E', 'A500 Gr B/C', 'A36 Gr 50', 'A992 Gr 65', 'S275', 'S355', '8.8', '', undefined, null, 'A5722', 'steel', 'constructor', 'A36 or A992', 'A1043 Gr 50']) not(n, { product: 'plate', thickness: 10 }, 'grade');
not('A36', undefined, 'product'); not('A992', { product: 'plate', thickness: 10 }, 'product'); not('A500 Gr C', { product: 'pipe' }, 'product'); not('A53 Gr B', { product: 'hss' }, 'product'); not('A36', { product: 'constructor' }, 'product');
for (const thickness of [undefined, null, NaN, 0, -5, '10']) not('A36', { product: 'plate', thickness }, 'thickness');
for (const n of M.materialNames()) ok(['shape', 'plate', 'hss', 'pipe', 'rod'].some((p) => M.materialOf(n, { product: p, thickness: 12, diameter: 24 }).ok), n + ' is found by its own name');
// the names the program offers
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { MATERIALS } = await load('model.js');
for (const n of MATERIALS.filter((x) => /^A/.test(x))) ok(M.materialOf(n, { product: /^A500/.test(n) ? 'hss' : 'shape' }).ok, 'the member grade ' + n);
for (const n of MATERIALS.filter((x) => /^S/.test(x))) not(n, { product: 'shape', thickness: 10 }, 'grade');

// ---- bolts
const bolt = (name, d, group, t, n, x) => {
  const r = M.boltStress(name, { d });
  ok(r.ok && r.group === group && r.fntKsi === t && r.fnvNKsi === n && r.fnvXKsi === x && r.source.includes('J3.2') && Math.abs(r.fnt - t * M.KSI) < 1e-9, name + ', ' + d, JSON.stringify(r));
};
for (const n of ['A325', 'ASTM A325', 'F3125 Gr A325', 'F3125/F3125M Grade A325', 'A325M', 'F1852', 'A325 Type 3', 'A325-SC']) bolt(n, 19.05, '120', 90, 54, 68);
bolt('A490', 38.1, '150', 113, 68, 84); bolt('F2280', 25.4, '150', 113, 68, 84); bolt('F3148', 25.4, '144', 108, 65, 81); bolt('F3148 Gr 144', 25.4, '144', 108, 65, 81); bolt('A307', 16, 'A307', 45, 27, 27); bolt('A307 Gr A', 16, 'A307', 45, 27, 27); bolt('A325', 12, '120', 90, 54, 68);
bolt('F1554 Gr 36', 19.05, 'threaded', 0.75 * 58, 0.45 * 58, 0.563 * 58); bolt('A36', 25.4, 'threaded', 43.5, 0.45 * 58, 0.563 * 58);
ok(M.boltStress('A325-N', { d: 20 }).fnvKsi === 54 && M.boltStress('A325', { d: 20, thread: 'X' }).fnvKsi === 68 && M.boltStress('A325X', { d: 20 }).fnvKsi === 68, 'threads in or out');
ok(M.boltStress('A325', { d: 20 }).fnv === null && M.boltStress('A325-SC', { d: 20 }).fnv === null && M.boltStress('A325', { d: 20, thread: 'maybe' }).fnv === null, 'threads not said: no shear stress');
ok(M.boltStress('A307', { d: 20 }).fnvKsi === 27 && M.boltStress('A307', { d: 20 }).notes.includes('long-grip'), 'A307 has one shear stress');
const nob = (name, o, reason) => { const r = M.boltStress(name, o); ok(!r.ok && r.reason === reason && !('fnt' in r), `bolt ${name} ${JSON.stringify(o)} is unknown (${reason})`, JSON.stringify(r)); };
for (const n of ['8.8', '10.9', 'A326', '', undefined, 'A325T', 'A325 or A490', 'F3125', 'F3125 Gr 8.8', 'F1554']) nob(n, { d: 20 }, 'grade');
nob('A325', { d: 42 }, 'diameter'); nob('A325', { d: 10 }, 'diameter'); nob('A325', undefined, 'diameter'); nob('F3148', { d: 36 }, 'diameter'); nob('F1554 Gr 105', { d: 90 }, 'diameter'); nob('A992', { d: 20 }, 'product');
// one bolt of Design Guide 29, p. 45: 7/8 in., threads out, two planes; and in tension
const b = M.boltStress('A325-X', { d: 22.225 }), Ab = Math.PI * 22.225 ** 2 / 4, kip = 4448.2216;
ok(Math.abs(2 * 0.75 * b.fnv * Ab / kip - 61.3) < 0.06 && Math.abs(0.75 * b.fnt * Ab / kip - 40.6) < 0.06, 'Design Guide 29, p. 45: 61.3 and 40.6 kips');

console.log(`aisc-materials: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
