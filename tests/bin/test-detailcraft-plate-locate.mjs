#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-plate-locate.mjs — assembly drawings that place each welded plate by one hole (asmDims 'locate').
 *
 *   node bin/test-detailcraft-plate-locate.mjs
 *
 * A 4 m beam with plates standing on it: holes centred on the plate, holes to one side, and two leaning plates.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Dw = await load('drawings.js'), P = await load('plate-locate.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 0.6) => Math.abs(a - b) <= t;

function beamWith(plates) {
  const m = new Md.Model(Md.starterState('Plates'));
  let beam; const ids = [];
  m.change('set', (tx) => {
    beam = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 4000], end: [4000, 0, 4000] });
    for (const x of [300, 380]) tx.addHole(beam, { face: 'web', x, y: 0, d: 17.5 });
    for (const q of plates) { const id = tx.addMember({ type: 'plate', position: 'middle', ...q.m }); ids.push(id); for (const [x, y] of q.h || []) tx.addHole(id, { face: 'plate', x, y, d: 20.6 }); }
    tx.setAttach(ids, beam, 5);
  });
  const b = build(m.state), marks = Mk.markParts(b), G = Dw.assemblyGeometry(b, marks, beam);
  const sheet = (o) => Dw.drawingSet(m.state, b, marks, { date: '2026-12-21', paper: 'A1', ...o }).sheets.find((s) => s.id === 'assembly:' + marks.asmMark.get(beam));
  return { m, G, main: b.byId.get(beam), ids, b, sheet };
}
const text = (sh, re) => sh.items.some((i) => i.k === 'text' && re.test(i.s));

// plates along the beam's web plane: length up, width along x
const flat = (x, h, rot) => ({ m: { profile: 'PL10x300', start: [x, 0, 4000], end: [x, 0, 4200], rotation: rot }, h });
let R = beamWith([flat(1500, [], 0)]);
const rot = Math.abs(R.G.boxes[0].n[1]) > 0.9 ? 0 : 90;   // its face to the front
const cen = [-105, -35, 35, 105].map((y) => [120, y]), side = [-105, -35, 35].map((y) => [120, y]);
R = beamWith([flat(1500, cen, rot), flat(2600, side, rot)]);
ok(R.G.boxes.every((q) => Math.abs(q.n[1]) > 0.99), 'the plates show their face in the front view');
{
  const seen = P.oneHole(R.G.holes, R.main, R.G.boxes, 0), of = (i) => seen.filter((h) => h.part.id === R.ids[i]).map((h) => Math.round(h.c[0])).sort((a, b) => a - b);
  ok(of(0).join() === '1395', 'centred holes: the first one only', of(0).join());
  ok(of(1).length === 2 && of(1)[1] - of(1)[0] === 140, 'holes to one side: the first and the last', of(1).join());
  ok(seen.filter((h) => h.part === R.main).length === 2, 'the holes of the main part all stay');
}
// a plate that leans 10° along the beam, on one side of it; and the same across the beam
const lean = (b) => Math.tan(b * Math.PI / 180);
{
  const Q = beamWith([{ m: { profile: 'PL20x150', start: [2000, 0, 4000], end: [2000 + 300 * lean(10), 0, 4300], rotation: 90 - rot } }, { m: { profile: 'PL20x150', start: [3000, 0, 4000], end: [3000, 0, 4300], rotation: 90 - rot } }]);
  const [a, sq] = Q.G.boxes, l = P.leanStations(a, Q.G.section), xs = a.pts.map((q) => q[0]);
  ok(Math.abs(a.n[0]) > 0.9 && l, 'the plate leans along the beam', JSON.stringify(a.n));
  ok(l && near(l.contact[1] - l.contact[0], 20 / Math.cos(10 * Math.PI / 180), 0.1), 'its two faces where it meets the beam', JSON.stringify(l));
  ok(l && near((l.contact[0] + l.contact[1]) / 2, 2000, 1), 'measured at the flange', JSON.stringify(l));
  ok(l && near(l.far, Math.max(...xs), 0.01) && l.far > 2050, 'and its farthest point', JSON.stringify(l));
  ok(P.leanStations(sq, Q.G.section) === null, 'a square plate has none');
  const sh = Q.sheet({ asmDims: 'locate', dims: { style: 'running' } }), was = Q.sheet({ asmDims: 'plates', dims: { style: 'running' } });
  ok(text(sh, new RegExp('^' + Math.round(l.far) + '$')) && text(sh, new RegExp('^' + Math.round(l.contact[0]) + '$')), 'both positions are on the sheet');
  ok(text(sh, /sloping plate has two positions/) && !text(was, /sloping plate/), 'and a note says what they are');
}
{
  const one = R.sheet({ asmDims: 'locate', dims: { style: 'running' } }), all = R.sheet({ dims: { style: 'running' } }), plates = R.sheet({ asmDims: 'plates', dims: { style: 'running' } });
  ok(text(one, /^1395$/) && !text(one, /^1465$/) && text(all, /^1465$/) && !text(plates, /^1395$/), 'one hole of the plate is on the sheet, all of them with every hole chosen, none with plates only');
  ok(text(one, /^300$/) && text(one, /^380$/), 'the beam\'s own holes are all there');
  ok(one.items.filter((i) => i.k === 'circle').length === all.items.filter((i) => i.k === 'circle').length, 'every hole is still drawn');
  ok(text(one, /placed by one hole/), 'a note says where the rest are');
  ok(R.sheet({ dims: { style: 'running' } }).hash === all.hash, 'the choice does not stay on for the next set');
}
console.log(`plate locate: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
