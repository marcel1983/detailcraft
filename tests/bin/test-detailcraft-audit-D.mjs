#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit-D.mjs — marks, rolled parts, mirrored parts, coped and angled ends, and drawings in feet and inches.
 *   node bin/test-detailcraft-audit-D.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
const { shopSet, shopDrawing } = await load('shop.js'), { writeNc1 } = await load('nc1.js'), D = await load('drawings.js');
const { transformRefs, mirrorXf } = await load('transform.js'), { readNum } = await load('numtext.js'), { withDims } = await load('dim-style.js');
const { applyEdits, frame } = await load('dim-adjust.js'), { toWorld } = await load('geom.js'), { bendPoint, straight } = await load('curve.js'), { copedOutline } = await load('cope.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const make = (f) => { const m = new Model(); let ids; m.change('x', (tx) => { ids = f(tx); }); const b = build(m.state); return { m, b, ids, k: markParts(b) }; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const beam = (tx, y, o = {}) => tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [0, y, 3000], end: [6000, y, 3000], ...o });
const saddle = (end, turn, o = {}) => ({ kind: 'saddle', end, d: 168.3, angle: 90, turn, offset: 0, shift: 0, gap: 0, ...o });
const same = (f, want, m) => { const { k, ids } = make(f), a = ids.map((id) => k.partMark.get(id)); eq(a[0] === a[1], want, m); };
const sameAsm = (f, want, m) => { const { k, ids } = make(f), a = ids.map((id) => k.asmMark.get(id)); eq(a[0] === a[1], want, m); };

console.log('part marks: the side a part is rolled to');
const roll = (a, b, o = {}, each = null) => (tx) => [a, b].map((curve, i) => { const id = beam(tx, i * 3000, { ...o, curve }); each?.(tx, id, i); return id; });
const up = { rise: 400, axis: 'strong' }, down = { rise: -400, axis: 'strong' };
same(roll(up, down, {}, (tx, id) => tx.addHole(id, { face: 'top', x: 3000, y: 40, d: 22 })), false, 'a hole outside the bend and one inside it');
same(roll(up, down), true, 'a plain beam either way up');
same(roll(up, down, {}, (tx, id, i) => tx.addHole(id, { face: i ? 'bottom' : 'top', x: 3000, y: 40, d: 22 })), true, 'the same beam turned over');
same(roll({ rise: 400, axis: 'weak' }, { rise: -400, axis: 'weak' }, { profile: 'C10x20' }), false, 'a channel toes out and toes in');
same(roll(up, { rise: -400, axis: 'weak' }, { profile: 'PIPE4STD' }), true, 'a round tube rolled any way');

console.log('part marks: saddle cuts');
const tubes = (...list) => (tx) => list.map((cuts, i) => { const id = tx.addMember({ type: 'brace', profile: 'PIPE4STD', position: 'middle', start: [0, i * 2000, 3000], end: [3000, i * 2000, 3000] }); for (const c of cuts) tx.addCut(id, c); return id; });
same(tubes([saddle('start', 0), saddle('end', 0)], [saddle('start', 0), saddle('end', 90)]), false, 'ends in line and ends a quarter turn apart');
same(tubes([saddle('start', 0), saddle('end', 30)], [saddle('start', 50), saddle('end', 80)]), true, 'the same tube turned 50° about itself');
same(tubes([saddle('start', 0), saddle('end', 30)], [saddle('start', 30), saddle('end', 0)]), false, 'left and right hand');
same(tubes([saddle('start', 20, { angle: 60 })], [saddle('end', 70, { angle: 60 })]), true, 'the same tube end for end');
same(tubes([saddle('start', 0, { angle: 60, offset: 20 })], [saddle('start', 0, { angle: 60, offset: -20 })]), false, 'off to one side and to the other');

console.log('assembly marks: how a plate lies');
const withPlate = (each, main = (tx, i) => beam(tx, i * 3000)) => (tx) => [0, 1].map((i) => { const id = main(tx, i); each(tx, id, i, i * 3000); return id; });
const plate = (tx, attach, start, end, hole = true) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start, end, attach }); if (hole) tx.addHole(p, { face: 'plate', x: 40, y: 0, d: 22 }); };
sameAsm(withPlate((tx, id, i, y) => plate(tx, id, [1500, y + 60, i ? 3100 : 2900], [1500, y + 60, i ? 2900 : 3100])), false, 'its hole up and its hole down');
sameAsm(withPlate((tx, id, i, y) => plate(tx, id, [1500, y + 60, i ? 3100 : 2900], [1500, y + 60, i ? 2900 : 3100], false)), true, 'no hole: drawn from either end');
sameAsm(withPlate((tx, id, i, y) => plate(tx, id, i ? [1400, y + 60, 3000] : [1500, y + 60, 2900], i ? [1600, y + 60, 3000] : [1500, y + 60, 3100], false)), false, 'upright and lying along the beam');
sameAsm(withPlate((tx, id, i, y) => plate(tx, id, i ? [4500, y - 60, 2900] : [1500, y + 60, 2900], i ? [4500, y - 60, 3100] : [1500, y + 60, 3100])), true, 'the whole assembly turned end for end');

console.log('rolled parts: which side is outside');
{
  const say = (rise, axis, profile = 'W16x26') => { const { b, ids } = make((tx) => [beam(tx, 0, { profile, curve: { rise, axis } })]), p = b.byId.get(ids[0]); return { dwg: texts(shopDrawing(p, { mark: 'b1' })).join('\n'), nc: writeNc1(p, { mark: 'b1' }) }; };
  const a = say(400, 'strong'), b = say(-400, 'strong'), c = say(400, 'weak'), d = say(-400, 'weak');
  ok(/TOP OF THE ELEVATION IS THE OUTSIDE/.test(a.dwg) && /BOTTOM OF THE ELEVATION IS THE OUTSIDE/.test(b.dwg), 'strong axis');
  ok(/BACK OF THE ELEVATION IS THE OUTSIDE/.test(c.dwg) && /FACING YOU IN THE ELEVATION IS THE OUTSIDE/.test(d.dwg), 'weak axis');
  ok(/FACE o OUTSIDE/.test(a.nc) && /FACE o INSIDE/.test(b.nc) && /FACE v INSIDE/.test(c.nc) && /FACE v OUTSIDE/.test(d.nc), 'the NC file names the face');
  ok(/FACE u OUTSIDE/.test(say(400, 'strong', 'C10x20').nc), "a channel's top flange is face u");
}

console.log('mirrored parts stay mirror images');
{
  const run = (o, each) => { const m = new Model(); let id; m.change('a', (tx) => { id = tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [1000, 0, 3000], end: [5000, 0, 3000], ...o }); each?.(tx, id); }); const at = () => { const p = build(m.state).byId.get(id); return { p }; }; const before = at(); m.change('m', (tx) => transformRefs(tx, tx.s, [{ kind: 'member', id }], mirrorXf([0, 0], [0, 1000]))); return [before, at()]; };
  const mid = ({ p }) => { const [u, v, x] = bendPoint(p.curve, 0, 0, p.length / 2); return toWorld(p.frame, x, u, v, p.voff); };
  for (const axis of ['strong', 'weak']) { const [a, b] = run({ curve: { rise: 300, axis } }).map(mid); ok(Math.hypot(a[0] + b[0], a[1] - b[1], a[2] - b[2]) < 0.01, 'a rolled beam, ' + axis + ' axis: ' + a + ' / ' + b); }
  const wallAt = ({ p }) => toWorld(p.frame, p.holes[0].x, p.holes[0].wall * p.profile.width / 2, p.holes[0].y, p.voff);
  const [a, b] = run({ profile: 'HSS6x4x1/4' }, (tx, id) => tx.addHole(id, { face: 'web', x: 700, y: 20, d: 18, wall: 1 })).map(wallAt);
  ok(Math.hypot(a[0] + b[0], a[1] - b[1], a[2] - b[2]) < 0.01, 'a hole in one wall of a tube: ' + a + ' / ' + b);
}

console.log('a coped end cut at an angle');
{
  const { b, ids } = make((tx) => { const id = beam(tx, 0); tx.addCut(id, { kind: 'skew', end: 'end', web: 30, flange: 0, back: 0 }); tx.addCut(id, { kind: 'cope', end: 'end', side: 'top', length: 300, depth: 50 }); return [id]; }), p = b.byId.get(ids[0]);
  const h = p.profile.d, face = (y) => p.endCuts.end.x0 + p.endCuts.end.kv * (y - h / 2), nc = writeNc1(p, { mark: 'b1' }).split('\n');
  const v = nc.slice(nc.indexOf('AK') + 1).filter((l) => /^ {2}v/.test(l)).map((l) => l.slice(3).trim().split(/\s+/).map(Number));
  ok(v.some(([x, y]) => Math.abs(y - (h - 50)) < 0.1 && Math.abs(x - face(h - 50)) < 0.1), 'the NC contour meets the slanted face under the cope: ' + JSON.stringify(v));
  ok(v.every(([x, y]) => x <= face(y) + 0.1), 'nothing past the slanted face');
  const loop = (cut) => copedOutline(1000, 0, 200, [{ end: 'end', side: 'top', length: 100, depth: 50 }], () => 0, (y) => 1000 - cut * y);
  eq(loop(0), [[0, 0], [1000, 0], [1000, 150], [900, 150], [900, 200], [0, 200]], 'a square end as before');
  eq(loop(1), [[0, 0], [1000, 0], [800, 200], [0, 200]], 'a face past the cope leaves nothing of it');
  eq(loop(0.6).map((q) => q.map(Math.round)), [[0, 0], [1000, 0], [910, 150], [900, 150], [900, 167], [880, 200], [0, 200]], 'a face across the short cut');
}

console.log('feet and inches');
for (const s of ['12\'-6"', '12’-6”', '12′-6″', '12ft-6in', '12 feet-6 in', "12'6"]) near(readNum(s).value, 3810, 0.001, s);
near(readNum('2*3ft').value, 1828.8, 0.001, '2*3ft'); near(readNum('6-1/2').value, 6.5, 1e-9, '6-1/2');
{
  const imp = { units: 'ftin' }, { b, k, m } = make((tx) => {
    const id = beam(tx, 0); tx.addCut(id, { kind: 'skew', end: 'end', web: 30, flange: 0, back: 0 }); tx.addHole(id, { face: 'web', x: 700, y: 0, d: 25.4 });
    const t = tx.addMember({ type: 'brace', profile: 'PIPE4STD', position: 'middle', start: [0, 2000, 3000], end: [3000, 2000, 3000] }); tx.addCut(t, saddle('start', 0)); return [id, t];
  });
  const shop = shopSet(b, k, { dims: imp }).sheets, all = shop.map((s) => texts(s).join('\n')).join('\n');
  ok(/at 90°/.test(all) && !/"°/.test(all), 'the angle of a saddle cut is an angle');
  ok(/Ø1"/.test(all) && !/Ø25/.test(all), 'hole diameters'); ok(!/in mm|" mm/.test(all), 'no millimeters said over inches');
  const cut = all.split('\n').find((s) => /30\.0/.test(s)); ok(cut && /"/.test(cut), 'the note of an angled end: ' + cut);
  const asm = D.drawingSet(m.state, b, k, { dims: imp }).sheets.filter((s) => s.kind === 'assembly').map((s) => texts(s).join('\n')).join('\n');
  ok(/saddle cut to sit on/i.test(asm), 'the assembly sheet says the tube is cut to sit on another'); ok(/Ø1"/.test(asm), 'holes on the assembly sheet');
  const r = withDims(imp, () => applyEdits({ items: [{ k: 'path', pts: [[0, 0], [20, 0]], w: 0.5 }], dims: [] }, [], [{ key: 'q', add: { view: 'part', dir: 'h', a: [0, 0], b: [2000, 0], off: -8 } }], [frame('part', (x) => x / 100, (y) => y / 100, [0, 0, 20, 5])]));
  ok(r.items.some((i) => i.s === '6\'-6 3/4"'), 'a dimension added by hand');
}

console.log('sheets');
{
  const { b, k, ids } = make((tx) => { const id = beam(tx, 0, { curve: { rise: 900, axis: 'strong' } }); tx.addHole(id, { face: 'web', x: 1000, y: 0, d: 22 }); plate(tx, id, [1500, 60, 2900], [1500, 60, 3100], false); return [id]; });
  const G = D.assemblyGeometry(b, k, ids[0]), flat = straight(b.byId.get(ids[0]));
  near(G.main.length, flat.length, 1e-6, 'a rolled part has its developed length on the assembly sheet'); near(G.holes.find((h) => h.part === G.main).c[0], flat.holes[0].x, 1e-6, 'and its holes where its own drawing has them');
  const xs = G.boxes[0].pts.map((q) => q[0]); ok(G.boxes[0].center[0] > 1550 && Math.max(...xs) - Math.min(...xs) < 101, 'a plate moves along with it, not stretched');
}
{
  const print = (o, cut) => { const { b, k, ids } = make((tx) => { const id = beam(tx, 0, o); if (cut) tx.addCut(id, cut); return [id]; }); const r = D.partPrints(b, k); return [r.detail.get('part:' + ids[0]), r.ga.get('part:' + ids[0])]; };
  const differ = (a, b, m) => ok(a[0] !== b[0] && a[1] !== b[1], m);
  differ(print({ curve: { rise: 900, axis: 'strong' } }), print({ curve: { rise: 600, axis: 'strong' } }), 'a cloud for another rise');
  differ(print({}, { kind: 'skew', end: 'end', web: 30, flange: 0, back: 0 }), print({}, { kind: 'skew', end: 'end', web: -30, flange: 0, back: 0 }), 'a cloud for an end cut the other way');
}
{
  const bends = [1, 2, 3, 4, 5, 6].map((i) => ({ at: 150 * i, angle: i % 2 ? 90 : -90, r: 12 }));
  const { b, ids } = make((tx) => [tx.addMember({ type: 'plate', profile: 'PL6x200', start: [0, 0, 0], end: [1050, 0, 0], bends })]), p = b.byId.get(ids[0]);
  const notes = p.bends ? writeNc1(p, { mark: 'p1' }).split('\n').filter((l) => /BENDS/.test(l)) : [];
  ok(notes.length > 1 && notes.every((l) => l.trim().length <= 50) && bends.every((q) => notes.some((l) => l.includes(q.at + ' '))), 'every bend is in the NC file: ' + notes.join(' | '));
}
{
  const { b, k } = make((tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x600', start: [0, 0, 0], end: [2000, 0, 0] }); for (let i = 0; i < 11; i++) tx.addMember({ type: 'plate', profile: 'PL10x' + (50 + i), start: [100 + i * 170, 0, 5], end: [100 + i * 170, 0, 105], attach: p }); return [p]; });
  const p = b.parts.find((q) => q.profileName === 'PL10x600'), welds = b.parts.filter((q) => q !== p).map((q, i) => ({ w: { kind: 'fillet', size: 6 }, other: q, mark: 'p' + (i + 2) }));
  const s = texts(shopDrawing(p, { mark: 'p1', welds })); eq(k.parts.length, 12, 'twelve different plates');
  ok(s.includes('p9') && s.some((q) => /^\+3 more welds/.test(q)), 'eleven welds: eight symbols and a note of the other three');
}
console.log('where the parts of a rolled or round piece are listed');
{
  const { b, k } = make((tx) => [beam(tx, 0, { curve: up })]), p = b.parts[0], dev = p.curve.dev;
  const { steelUsd } = await load('usd-detailcraft.js');
  near(Number(/cadcraft:length = ([\d.]+)/.exec(String(steelUsd(b, k, { format: 'usda', name: 'x' }).data))?.[1]), dev / 1000, 1e-3, 'USD: the length it is cut to');
  const G = D.assemblyGeometry(b, k, p.id); near(G.ext[0][1] - G.ext[0][0], dev, 0.1, 'the assembly\'s length is the developed one, once');
}
{
  const { b, ids } = make((tx) => { const id = tx.addMember({ type: 'column', profile: 'PIPE4STD', start: [0, 0, 0], end: [0, 0, 3000] }); tx.addHole(id, { face: 'web', x: 500, y: 0, d: 18 }); return [id]; });
  const p = b.byId.get(ids[0]), g = D.holeGeom(p, p.holes[0]);
  near(g.t, p.profile.D, 1e-6, 'a hole through the side of a round tube has its thickness');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
