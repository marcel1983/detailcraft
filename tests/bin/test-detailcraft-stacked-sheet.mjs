#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-stacked-sheet.mjs — the assembly drawing as three stacked views, each with its own dimensions.
 *
 *   node bin/test-detailcraft-stacked-sheet.mjs
 *
 * An 8 m column with a base plate and stiffeners and drilled tabs at two floors.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js'), R = await load('stacked-rows.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' for ' + JSON.stringify(b));

function column({ profile = 'W12x50', near = true, length = 8000, edit = null } = {}) {
  const m = new Md.Model(Md.starterState('Column')); let col;
  m.change('set', (tx) => {
    col = tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, length] });
    const ids = [], pl = (p, a, b, rotation, holes = []) => { const id = tx.addMember({ type: 'plate', profile: p, position: 'middle', start: a, end: b, rotation }); ids.push(id); for (const [x, y] of holes) tx.addHole(id, { face: 'plate', x, y, d: 20.6 }); };
    pl('PL25x400', [-225, 0, -12.5], [225, 0, -12.5], 0, [[50, -150], [50, 150], [400, -150], [400, 150]]);
    for (const [z, w] of [[3600, 260], [length - 300, 320]]) {
      for (const d of [-190, 190]) for (const s of near ? [-1, 1] : [1]) pl('PL12x120', [-140, s * 64, z + d], [140, s * 64, z + d], 0);
      for (const s of [-1, 1]) pl('PL10x280', [0, s * 5, z], [0, s * w, z], 90, [[w - 50, -90], [w - 50, 0], [w - 50, 90]]);
    }
    tx.setAttach(ids, col, 6);
    if (edit) edit(tx, col);
  });
  const b = build(m.state), k = markParts(b);
  return { G: Dw.assemblyGeometry(b, k, col), k, set: (o) => Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A1', sections: true, ...o }), sheet(o) { return this.set(o).sheets.find((s) => s.kind === 'assembly'); } };
}
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), stacked = (s) => ['T', 'F', 'B'].every((v) => s.dims.some((d) => d.view === 'stack:' + v));
const box = (i) => { const w = textWidth(i.s, i.h, i.bold), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return i.rot ? [i.x - 0.75 * i.h, i.y + d, i.x, i.y + d + w] : [i.x + d, i.y, i.x + d + w, i.y + 0.75 * i.h]; };
const overprint = (s) => { const bs = s.items.filter((i) => i.k === 'text' && (!i.rot || Math.abs(i.rot - Math.PI / 2) < 1e-6)).map((i) => [box(i), i.s]), hit = []; bs.forEach(([p, a], i) => bs.slice(i + 1).forEach(([q, c]) => { if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2) hit.push(a + ' / ' + c); })); return hit; };
const round = (l) => l.map((r) => r.map(Math.round)), [T, F, B] = R.VIEWS;

{   // what each view dimensions
  const { G } = column(), plates = [-25, 0, 3404, 3416, 3784, 3796, 7504, 7516, 7884, 7896, 8000];
  const t = R.viewRows(G, T), f = R.viewRows(G, F), b = R.viewRows(G, B);
  same(round(t.above), [plates], 'the flange view: both faces of each plate, from the cut end, the base plate negative');
  same(t.below, [], 'nothing under it when both sides are alike');
  same(round(f.below), [plates], 'the web view: the plates within the flanges, under it');
  same(round(b.above), [[-25, 0, 3460, 3510, 3740, 7560, 7610, 7840, 8000]], 'the other flange: the tabs, their edges and one hole');
  same(Math.round(b.total[0]) + ',' + Math.round(b.total[b.total.length - 1]), '-25,8000', 'the overall row, end to end');
}
{   // the sheet
  const Q = column(), was = Q.sheet({}), s = Q.sheet({ layout: 'stacked', places: true }), all = texts(s);
  ok(!stacked(was) && stacked(s), 'three views with dimensions, only when asked for');
  ok(Q.sheet({}).hash === was.hash, 'the choice does not stay on for the next set');
  same(overprint(s), [], 'no text over another');
  ok(s.items.filter((i) => i.k === 'text').every((i) => { const q = box(i); return q[0] > 10 && q[1] > 10 && q[2] < 831 && q[3] < 584; }), 'all of it inside the frame');
  for (const v of ['T', 'F', 'B']) { const h = s.dims.filter((d) => d.view === 'stack:' + v && d.dir === 'h').map((d) => d.value); ok(h.reduce((a, d) => a + d, 0) % 8025 === 0, 'the chains of view ' + v + ' add up to the length', h.join()); }
  ok(all.some((x) => /^2- .*\(B\/S\)$/.test(x)), 'like plates once, with their number and side');
  const notes = (l) => l.filter((x) => /weld|holes? /i.test(x) && x.length > 14).map((x) => x.trim());
  for (const n of notes(texts(was))) if (!/dimension/i.test(n)) ok(all.some((x) => x.trim() === n), 'the shop notes of the usual drawing are on it', n);
  const names = Q.k.parts.map((p) => p.mark).filter((x) => texts(was).includes(x)); ok(names.length > 3 && names.every((x) => all.some((q) => q.includes(x))), 'every part named', names.join());
  const order = (o) => Q.set(o).sheets.map((q) => q.id).join(); ok(order({}) === order({ layout: 'stacked' }), 'the sheets keep their order');
}
{   // one side only
  const s = texts(column({ near: false }).sheet({ layout: 'stacked' })); ok(s.some((x) => /\((N|F)\/S\)$/.test(x)), 'near or far side said', s.filter((x) => /\/S\)/.test(x)).join());
}
{   // where the usual drawing stays
  ok(!stacked(column().sheet({ layout: 'stacked', paper: 'A3' })), 'a sheet too small for it');
  const lone = column(); ok(lone.set({ layout: 'stacked' }).sheets.filter((x) => x.kind === 'part').length === lone.set({}).sheets.filter((x) => x.kind === 'part').length, 'the part drawings are as they were');
  ok(stacked(column({ profile: 'HSS8x8x3/8' }).sheet({ layout: 'stacked' })), 'a tube has it too');
}
{   // a hole of the main part is in the row of the face it is on
  const Q = column({ edit: (tx, id) => { tx.addHole(id, { face: 'web', x: 2000, y: 0, d: 20.6 }); tx.addHole(id, { face: 'top', x: 5000, y: 60, d: 20.6 }); } }), { G } = Q, s = Q.sheet({ layout: 'stacked' });
  ok(s.dims.some((d) => d.dir === 'v' && d.value === 60), 'its distance from the axis, with no plate near it');
  ok(texts(s).filter((x) => /^1- .*20\.6/.test(x)).length === 2, 'and its size, on each view that sees one', texts(s).filter((x) => /20\.6/.test(x)).join());
  ok(R.viewRows(G, F).above.some((r) => r.some((x) => Math.abs(x - 2000) < 1)), 'web holes over the web view', JSON.stringify(round(R.viewRows(G, F).above)));
  ok([T, B].some((v) => R.viewRows(G, v).below.some((r) => r.some((x) => Math.abs(x - 5000) < 1))), 'flange holes under their flange');
  ok(!R.viewRows(G, F).above.some((r) => r.some((x) => Math.abs(x - 5000) < 1)), 'and not on the web view');
}
console.log(`stacked-sheet: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
