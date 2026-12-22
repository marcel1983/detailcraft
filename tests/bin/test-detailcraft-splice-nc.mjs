#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-splice-nc.mjs — NC1 files for the pieces of spliced members, and the root opening of their welds.
 *
 *   node bin/test-detailcraft-splice-nc.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), N = await load('nest.js'), X = await load('splice-nc.js'), { readNc1 } = await load('nc1.js'), T = await load('project-template.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 0.06) => Math.abs(a - b) <= t, sum = (l) => l.reduce((a, b) => a + b, 0);

// two kinds of 13 m beam that differ in one hole near the end, a 13 m tube, and a short beam that needs no splice
const m = new Md.Model(Md.starterState('Splices'));
m.change('set', (tx) => {
  const beam = (y, L, x, profile = 'W12x26', material = 'A992') => { const id = tx.addMember({ type: 'beam', profile, material, start: [0, y, 4000], end: [L, y, 4000] }); if (x) tx.addHole(id, { face: 'web', x, y: 0, d: 20.6 }); return id; };
  beam(0, 13000, 60); beam(1000, 13000, 60); beam(2000, 13000, 90); beam(3000, 13000, 0, 'HSS6x6x1/4', 'A500 Gr C'); beam(4000, 3000, 60);
});
const b = build(m.state), marks = markParts(b), nest = (gap) => N.nestBars(N.piecesFromMarks(marks, b), { stock: { '*': [6000], 'W*': [12000] }, kerf: 5, trim: 10, splice: { min: 1000, gap } });
for (const gap of [0, 6]) {
  const res = nest(gap), cuts = res.groups.flatMap((g) => g.bars.flatMap((q) => q.cuts)).filter((c) => c.of), by = new Map();
  for (const c of cuts) by.set(c.mark + c.of, [...(by.get(c.mark + c.of) || []), c]);
  ok(by.size === 4 && [...by.values()].every((l) => near(sum(l.map((c) => c.length)) + gap * (l.length - 1), 13000)), gap + ' mm root: the pieces and their openings make up the member', [...by.values()].map((l) => sum(l.map((c) => c.length))).join());
  ok(N.spliceList(res).every((r) => near(r.length, 13000)), gap + ' mm root: the list of splices gives the member\'s own length');
  ok(res.groups.every((g) => g.bars.every((q) => near(q.used, sum(q.cuts.map((c) => c.length))) && q.used + q.drop + 5 * q.cuts.length + 10 <= q.stock + 5.1)), gap + ' mm root: the bars add up');
}
{
  const res = nest(6), pieces = X.splicePieces(res), n = sum(res.groups.flatMap((g) => g.bars.map((q) => q.cuts.filter((c) => c.of).length)));
  ok(sum(pieces.map((p) => p.count)) === n && pieces.every((p) => sum(p.of.map((u) => u.count)) === p.count), 'every piece is counted once');
  ok(pieces.map((p) => p.code).join() === pieces.map((p, i) => 'TR-' + String(i + 1).padStart(2, '0')).join(), 'numbered TR-01 on');
  ok(new Set(pieces.map((p) => [p.profile, p.material, p.length].join())).size === pieces.length, 'like pieces share a number, different ones never do');
  ok(pieces.some((p) => new Set(p.of.map((u) => u.mark)).size > 1), 'also when they go to parts of different marks', JSON.stringify(pieces.map((p) => p.of.map((u) => u.mark))));
  ok(!X.splicePieces(res, ['TR-01', 'tr-02'.toUpperCase()]).some((p) => ['TR-01', 'TR-02'].includes(p.code)), 'a mark in use is not given to a piece');
  const nc = X.spliceNc(res, b, marks, { order: 'Job' });
  ok(nc.files.length === pieces.length && !nc.skipped.length, 'a file for each', nc.skipped.join());
  for (const [i, f] of nc.files.entries()) {
    const r = readNc1(f.data), p = pieces[i];
    ok(f.name === p.code + '.nc1' && near(r.header?.length ?? r.length, p.length, 0.11) && !/^BO/m.test(f.data) && new RegExp('^  ' + p.count + '$', 'm').test(f.data), p.code + ': its length, how many, and no holes', JSON.stringify(Object.keys(r)));
  }
  const table = X.spliceTable(pieces);
  ok(table.length === pieces.length + 1 && table.every((r) => r.length === 6) && / of \d\)/.test(table[1][5]), 'the table says where each goes', table[1].join(' | '));
}
ok(T.builtinTemplate('latam-steel-building').settings.nest.spliceGap === 6 && T.builtinTemplate('default').settings.nest.spliceGap === 0, 'a template carries the root opening');
console.log(`splice nc: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
