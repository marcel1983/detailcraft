#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-nc-crossed.mjs — a short piece whose slanted ends meet has no NC file, in plain words; any other keeps the file it had.
 *   node bin/test-detailcraft-nc-crossed.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { ncFile } = await load('nc-file.js'), { writeNc1 } = await load('nc1.js'), { sampleModel } = await load('sample.js'), { markParts } = await load('marks.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const info = { order: 'x', mark: 'B1', count: 1 };
const file = (profile, L, a, b) => { const m = new Md.Model(Md.starterState('n')); m.change('x', (tx) => { const r = tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [L, 0, 0] }), id = r?.id ?? r; if (a) tx.addCut(id, { kind: 'skew', end: 'start', web: a[0], flange: a[1], back: 0 }); if (b) tx.addCut(id, { kind: 'skew', end: 'end', web: b[0], flange: b[1], back: 0 }); }); const p = build(m.state).parts.find((q) => q.type === 'beam'); return { p, ...ncFile(p, info) }; };

const bad = file('W12x26', 344, [13, 43], [-44, -41]); ok(!bad.text && /outline would cross itself/.test(bad.why || ''), 'a short beam whose ends meet is refused', String(bad.why || bad.text?.slice(0, 80)));
const tube = file('HSS6x6x3/8', 200, [45, 0], [45, 0]), turned = file('HSS6x6x3/8', 200, [45, 0], [-45, 0]); ok(/cross itself/.test(tube.why || '') && !!turned.text, 'and a short tube, only when its ends lean toward each other', [tube.why, turned.why].join(' | '));
for (const L of [900, 3000]) { const q = file('W12x26', L, [13, 43], [-44, -41]); ok(q.text && q.text === writeNc1(q.p, { ...info, sign: true }), 'the same cuts on ' + L + ' mm: the file as ever', q.why); }
for (const [n, m] of [['the sample', sampleModel()]]) { const b = build(m.state), all = markParts(b).parts.map((r) => b.byId.get(r.ids[0])).map((p) => ncFile(p, info)); ok(all.length > 5 && !all.some((q) => /cross itself/.test(q.why || '')), n + ': nothing refused for this', String(all.length)); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
