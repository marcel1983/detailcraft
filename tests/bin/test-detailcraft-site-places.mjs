#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-site-places.mjs — the table on an assembly drawing of where each one goes on site.
 *
 *   node bin/test-detailcraft-site-places.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Md = await load('model.js');
const { drawingSet } = await load('drawings.js'), { placeName, placeRows } = await load('site-places.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const grids = { x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }, { label: '3', at: 12000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 7000 }] };
const is = (a, b, want, what) => { const got = placeName(a, b, grids); ok(got === want, what, got); };
is([6000, 7000, 0], [6000, 7000, 4000], 'B/2', 'a column on a crossing');
is([6000, 7150, 0], [6000, 7150, 4000], 'B+150/2', 'a column off its grid');
is([0, 0, 4000], [6000, 0, 4000], 'A/1–2', 'a beam along a grid');
is([5800, 0, 4000], [200, 0, 4000], 'A/1–2', 'cut short of both columns and drawn backwards');
is([0, 1750, 4000], [6000, 1750, 4000], 'A+1750/1–2', 'a beam between grids');
is([6000, 7000, 4000], [6000, 0, 4000], 'A–B/2', 'a beam along a numbered grid');
is([0, 0, 0], [6000, 0, 4000], 'A/1–2', 'a brace in a grid\'s plane');
is([0, 0, 4000], [6000, 7000, 4000], 'A/1 – B/2', 'a member askew in plan');
is([12000, 0, 4000], [13500, 0, 4000], 'A/3–3+1500', 'an overhang');
ok(placeName([10, 20, 0], [10, 20, 3000], { x: [], y: [] }) === '20/10', 'without grids, the coordinates');

const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
{
  const { state } = sampleModel(), b = build(state), k = markParts(b), set = (o) => drawingSet(state, b, k, { date: '2026-12-21', ...o });
  const was = set({}), now = set({ places: true }), asm = now.sheets.filter((s) => s.kind === 'assembly');
  ok(now.sheets.every((s, i) => (s.kind === 'assembly') === (s.hash !== was.sheets[i].hash)), 'only the assembly drawings change');
  ok(set({}).sheets.every((s, i) => s.hash === was.sheets[i].hash), 'and the choice does not stay on for the next set');
  for (const row of k.assemblies) {
    const rows = placeRows(state, b, row.ids), sh = asm.find((s) => s.id === 'assembly:' + row.mark), tx = texts(sh);
    ok(rows.reduce((n, r) => n + r.count, 0) === row.count && rows.length > 0 && rows.every((r) => tx.includes(r.place)) && tx.includes(`${row.mark} on site (${row.count})`), row.mark + ': every one of them is listed on its drawing', JSON.stringify(rows));
  }
  const col = placeRows(state, b, k.assemblies.find((a) => b.byId.get(a.ids[0]).type === 'column').ids);
  ok(col.every((r) => r.from === 0 && r.to === 4000), 'a column\'s levels, foot first', JSON.stringify(col));
}
{
  // 100 like posts: more than an A3 sheet has room for
  const m = new Md.Model(Md.starterState('Many'));
  m.change('set', (tx) => { for (let i = 0; i < 100; i++) tx.addMember({ type: 'column', profile: 'W12x50', start: [i * 700, 0, 0], end: [i * 700, 0, 3000] }); });
  const b = build(m.state), k = markParts(b), mark = k.assemblies[0].mark, sheet = (paper) => drawingSet(m.state, b, k, { date: '2026-12-21', paper, places: true }).sheets.find((s) => s.id === 'assembly:' + mark);
  for (const paper of ['A3', 'A1', 'A4']) {
    const sh = sheet(paper), box = (i) => { const w = textWidth(i.s, i.h, i.bold), x = i.x - (i.align === 'center' ? w / 2 : i.align === 'right' ? w : 0); return [x, i.y, x + w, i.y + i.h * 0.75]; }, bs = sh.items.filter((i) => i.k === 'text' && !i.rot).map((i) => [box(i), i.s]);
    const hit = []; bs.forEach(([p, s], i) => bs.slice(i + 1).forEach(([q, r]) => { if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2) hit.push(s + ' / ' + r); }));
    const shown = texts(sh).filter((s) => /^A\/\d/.test(s)).length, more = texts(sh).map((s) => /^… and (\d+) more/.exec(s)?.[1]).find(Boolean);
    ok(hit.length === 0 && bs.every(([p]) => p[0] >= 5 && p[2] <= sh.w - 5), paper + ': nothing printed over another text or off the sheet', hit.slice(0, 3).join('; '));
    ok(shown + Number(more || 0) === 100 || (paper === 'A4' && shown === 0), paper + ': all listed, or the rest counted', shown + ' + ' + more);
  }
}
console.log(`site places: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
