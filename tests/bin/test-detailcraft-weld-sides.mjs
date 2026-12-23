#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-weld-sides.mjs — a weld said to be on both sides has the symbol of both sides on the assembly drawing.
 *
 *   node bin/test-detailcraft-weld-sides.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
/** The model's welds, and the assembly drawing of the part `id` stands in. */
function drawn(m, id) {
  const b = build(m.state), marks = markParts(b), mark = marks.asmMark.get(marks.asmOf.get(id));
  return { welds: b.welds, sheet: drawingSet(m.state, b, marks, { date: '2026-01-01' }).sheets.find((s) => s.id === 'assembly:' + mark) };
}
/** The fillet triangles of the symbol whose arrow is at w: below its reference line and over it, with the size written beside each. */
function triangles(sheet, w) {
  const near = (p) => Math.abs(p[0] - w.x) < 20 && p[1] > w.y - 1 && p[1] < w.y + 26;
  const tri = sheet.items.filter((x) => x.k === 'path' && x.closed && !x.fill && x.pts.length === 3 && near(x.pts[0]) && Math.abs(Math.abs(x.pts[1][1] - x.pts[0][1]) - 2.6) < 1e-6);
  return { below: tri.filter((x) => x.pts[1][1] < x.pts[0][1]).length, over: tri.filter((x) => x.pts[1][1] > x.pts[0][1]).length,
    sizes: tri.filter((x) => sheet.items.some((q) => q.k === 'text' && q.s === String(w.size) && Math.abs(q.x - (x.pts[0][0] - 0.8)) < 1e-6 && Math.abs(q.y - x.pts[0][1]) < 3)).length };
}

{   // a plate welded on by hand
  const m = new Md.Model(Md.starterState('Plate'));
  let plate;
  m.change('set', (tx) => {
    const col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] });
    plate = tx.addMember({ type: 'plate', profile: 'PL12x120', position: 'middle', start: [-140, 64, 2000], end: [140, 64, 2000], rotation: 0 });
    tx.setAttach([plate], col, 6);
  });
  const { welds, sheet } = drawn(m, plate), w = sheet.welds[0], tri = triangles(sheet, w);
  ok(welds.length === 1 && welds[0].both === true && Math.round(welds[0].length) === 280, 'a plate welded on by hand: on both sides, its length as it was', JSON.stringify(welds));
  ok(sheet.welds.length === 1 && w.both === true && tri.below === 1 && tri.over === 1, 'one symbol, with a fillet under and over its line', JSON.stringify([sheet.welds, tri]));
  ok(tri.sizes === 2, 'the size is written on both sides');
}
{   // an end plate, all round: as it was
  const m = new Md.Model(Md.starterState('End plate'));
  let beam;
  m.change('set', (tx) => {
    const col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] });
    beam = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000] });
    tx.addConnection({ type: 'endplate', beam, end: 'start', column: col });
  });
  const { sheet } = drawn(m, beam), w = sheet.welds[0], tri = triangles(sheet, w);
  ok(sheet.welds.length === 1 && w.allAround && !w.both && tri.below === 1 && tri.over === 0, 'a weld all round keeps its symbol', JSON.stringify([sheet.welds, tri]));
}
{   // a stair's treads
  const m = new Md.Model(Md.starterState('Stair'));
  let id;
  m.change('set', (tx) => { id = tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000, width: 1000 }); });
  id = id || m.state.stairs[0].id;
  const { welds, sheet } = drawn(m, id + '.stringerL');
  ok(welds.length > 10 && welds.every((w) => w.both === true), 'treads: every weld is on both sides', String(welds.length));
  ok(sheet.welds.length > 0 && sheet.welds.every((w) => w.both), 'and so are their symbols', JSON.stringify(sheet.welds.slice(0, 2)));
}
{   // every weld whose words say both sides is marked so where it is made
  const src = ['build.js', 'connections.js', 'stair.js'].flatMap((f) => fs.readFileSync(path.join(APP, f), 'utf8').split('\n').map((s, i) => [f + ':' + (i + 1), s]));
  const said = Object.keys(strings).filter((k) => /^(conn|build|stair)\.weld\./.test(k) && /both sides/i.test(strings[k]));
  const made = src.filter(([, s]) => s.includes('size:') && said.some((k) => s.includes("t('" + k + "')"))), bad = made.filter(([, s]) => !/both: true/.test(s));
  ok(said.length >= 7 && made.length >= said.length, 'the welds said to be on both sides are found', said.join() + ' ' + made.length);
  ok(bad.length === 0, 'none is left with one side only', bad.map((b) => b[0]).join());
}
console.log(`weld sides: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
