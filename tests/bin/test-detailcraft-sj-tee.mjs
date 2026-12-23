#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-tee.mjs — a tee at a beam's end (conn-tee.js): at a column's flange and web, a girder's web and a rectangular tube, bolted and welded.
 * Run: node bin/test-detailcraft-sj-tee.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, post, girder, said, bad, K, Tpl } = X, T = { type: 'tee' };

for (const start of [true, false]) for (const [col, rot, deg] of [['W14x90', 0, 90], ['W14x90', 0, 270], ['W14x90', 0, 0], ['W14x90', 90, 90], ['W14x90', 30, 120], ['W14x90', 30, 30]]) for (const flip of [0, 1]) for (const p of [{}, { colJoin: 1 }, { colJoin: 2 }, { webWeld: 1 }]) {
  const x = post(col, [[deg, 0, { flip, ...p }]], { ...T, rot, start }), b = x.build(), name = 'tee ' + [col, rot, deg, start, flip].join(' ') + JSON.stringify(p);
  bad(b, x.m, name, { bolts: (p.webWeld ? 0 : 3) + (p.colJoin ? 0 : 6), welds: (p.webWeld ? 1 : 0) + (p.colJoin ? 2 : 0) });
  same(b.parts.find((q) => q.conn)?.attachTo, p.colJoin === 2 ? x.col : x.beams[0], name + ': goes with the member it is joined to in the shop');
}
for (const tube of ['HSS10X10X3/8', 'HSS8X8X3/8', 'HSS12X12X1/2', 'HSS12X8X3/8']) for (const [rot, deg] of [[0, 0], [0, 90], [30, 120], [90, 180]]) {
  const x = post(tube, [[deg]], { ...T, rot }), b = x.build(), name = 'tee ' + [tube, rot, deg].join(' '); bad(b, x.m, name, { bolts: 3, welds: 2 }); same(x.m.connection(x.c[0]).params.colJoin, 2, name + ': welded to the tube'); ok(b.bolts.every((q) => !q.shop), name + ': bolted on site');
}
for (const rise of [500, -500]) for (const col of ['W14x90', 'HSS12X12X1/2']) { const x = post(col, [[0, rise, { gWeb: 75, tee: 'WT6x20', rows: 2 }], [90, rise, { gWeb: 75, tee: 'WT6x20', rows: 2 }]], T); bad(x.build(), x.m, 'tee on a slope ' + rise + ' ' + col, { bolts: null }); }
for (const [dz, p] of [[150, {}], [0, { rows: 2 }]]) for (const start of [true, false]) { const x = girder('W24x76', 'W12x26', dz, 'tee', p, { start }); bad(x.build(), x.m, 'tee at a girder ' + dz, { bolts: 3 * (p.rows || 3), welds: 0 }); }
{
  const no = (x, re, name) => ok(re.test(said(x.build(), x.c[0]).join()) && !x.build().bolts.length, name, said(x.build(), x.c[0]).join());
  no(post('HSS8.625X0.322', [[0]], T), /round tube/, 'refused on a round tube'); no(post('HSS6X4X1/4', [[0]], T), /flat wall/, 'and where the wall is too narrow'); no(post('W14x90', [[20]], T), /square to the support/, 'and at an angle');
  no(post('W14x90', [[0, 0, { tee: 'W12x26' }]], T), /not a tee/, 'and with what is not a tee'); no(post('HSS12X12X1/2', [[0, 0, { colJoin: 0 }]], T), /nuts/, 'and bolted into a tube');
  const x = post('W14x90', [[0], [90]], T); x.m.change('no', (tx) => tx.removeConnections(x.c)); const free = K.kindOfType('tee').free(x.m.state, x.beams); same(free.length, 2, 'its command finds both ends');
  const y = post('HSS12X12X1/2', [[0]], T), plan = Tpl.planUse(y.m.state, Tpl.templateFromConn({ type: 'tee', params: K.DEFAULTS_OF.tee }, 'x'), y.c); same(plan.set[0].params.colJoin, 2, 'a template of a bolted one is welded at a tube');
}
await X.rounds('tee', () => post('W14x90', [[90, 0, { flip: 1 }], [180, 0, { webWeld: 1 }]], T));
await X.rounds('tee at a tube', () => post('HSS10X10X3/8', [[0], [90, 0, { colJoin: 1 }]], T));
X.end();
