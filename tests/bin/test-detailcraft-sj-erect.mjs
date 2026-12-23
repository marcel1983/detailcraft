#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-erect.mjs — two beams that share every bolt at a column's web or over a column are said (erect-share.js); elsewhere they are not.
 * Run: node bin/test-detailcraft-sj-erect.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { same, post, girder, K, B } = X;
const told = (x) => x.build().problems.filter((p) => /1926\.756/.test(p.text)).map((p) => p.ref), W = { epWay: 1, tp: 10, weld: 6, rows: 3 };

for (const [type, p] of [['clipangle', {}], ['endplate', W], ['tee', {}]]) {
  const far = type === 'tee' ? { flip: 1 } : {}, two = (a, b, dirs = [90, 270]) =>   /* a tee stands on one side of the web: on the same side of the column its bolts are the same */
    post('W14x90', [[dirs[0], 0, a], [dirs[1], 0, { ...b, ...far }]], { type });
  const web = two(p, p), at = told(web); same(at, [web.c[0]], type + ': two beams on a column\'s web with every bolt shared');
  same(told(two(p, { ...p, rows: p.rows ? 2 : 4 })).length, 0, type + ': one with a bolt of its own is not said');
  same(told(two(p, p, [0, 180])).length, 0, type + ': on the two flanges nothing is shared');
}
{
  const x = girder('W24x76', 'W12x26', 0, 'endplate', {}, { far: {} }); same(told(x), [], 'at a girder away from columns nothing is asked');
  x.m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 2390] })); same(told(x), [x.c[0]], 'over a column it is');
  x.m.change('r', (tx) => tx.updateConnection(x.c[1], { rows: x.m.connection(x.c[1]).params.rows - 1, ev: 37.5 })); same(told(x).length, 0, 'and not once one of them keeps two bolts');
}
X.end();
