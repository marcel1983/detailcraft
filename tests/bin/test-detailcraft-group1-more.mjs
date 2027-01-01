#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-group1-more.mjs — small faults found by using the member edits, camber, studs, net weights and drawings together: the weight
 * report's PDF in the units and weights of the list, a figure with nothing drawn through it, notes that only say what is so, one mark for a tube
 * bent up on either side, a camber that comes back from any number of pieces, a hole past the side of its flange, and a Z's flanges.
 *   node bin/test-detailcraft-group1-more.mjs [--build dev]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const { init, t } = await load('i18n.js');
init({ strings: words('en') });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), E = await load('edit-members.js');
const { drawingSet } = await load('drawings.js'), { shopSet } = await load('shop.js'), { sampleModel } = await load('sample.js'), { textWidth } = await load('pdf.js'), { spacings } = await load('dimrows.js');
const Nw = await load('net-weight.js'), P = await load('profiles.js'), { ncRefusal } = await load('nc1.js'), { ringDash } = await load('slot.js'), Ds = await load('dim-style.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 600)); } };
const make = (fn) => { const m = new Model(starterState('Made up')); let ids; m.change('make', (tx) => { ids = [fn(tx)].flat(); }); return { m, ids }; };
const beam = (o = {}) => ({ type: 'beam', profile: 'W21x44', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });
const cambered = (tx, camber, o) => { const id = tx.addMember(beam(o)); tx.updateMember(id, { camber }); return id; };
const Z = { name: 'Z200x70x2.5', kind: 'Z', d: 200, bf: 70, c: 20, lipA: 90, t: 2.5, ri: 4 };
const sheets = (m, o = {}) => { const b = build(m.state); return drawingSet(m.state, b, markParts(b), { date: '2026-12-22', ...o }).sheets; };
const items = (s) => s.S?.items || s.items, texts = (s) => items(s).filter((q) => q.k === 'text').map((q) => q.s);
/** The figures of equal spaces ("3 @ 75 = 225") that a line runs through. */
const crossed = (s) => {
  const out = [];
  for (const q of items(s)) if (q.k === 'text' && / @ /.test(q.s)) {
    const w = textWidth(q.s, q.h), [x0, x1, y0, y1] = Math.abs(q.rot) > 1 ? [q.x - q.h * 0.72, q.x, q.y - w / 2, q.y + w / 2] : [q.x - w / 2, q.x + w / 2, q.y, q.y + q.h * 0.72];
    for (const p of items(s)) if (p.k === 'path') for (let i = 0; i + 1 < p.pts.length; i++) {
      const [a, b] = [p.pts[i], p.pts[i + 1]];
      if (Math.max(a[0], b[0]) > x0 + 0.05 && Math.min(a[0], b[0]) < x1 - 0.05 && Math.max(a[1], b[1]) > y0 + 0.05 && Math.min(a[1], b[1]) < y1 - 0.05 && (Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6)) out.push(q.s);
    }
  }
  return out;
};

await part('the weight report as a PDF', async () => {
  const { reportSheets, phaseReport } = await load('report.js'), { mountExports } = await load('export-ui.js'), { m } = make((tx) => { const id = tx.addMember(beam()); tx.addHole(id, { face: 'web', x: 1000, y: 0, d: 22 }); return id; });
  const built = build(m.state), marks = markParts(built), schedule = { byFooting: new Map(), rows: [] };
  let blob; const run = async (dims) => { const x = mountExports({ print() {}, safeName: () => 'x', download: async (_, d) => { blob = d; return true; }, model: m, built, marks, schedule, settings: { paper: 'A3', dims: Ds.cleanDims(dims) } }); await x.exportReportPdf(); return blob.size; };
  const plain = await run({}), both = await run({ weights: 'both' }), ft = await run({ units: 'ftin' });
  ok(both > plain, 'net weights beside the gross ones make a longer page: ' + both + ' and ' + plain); ok(ft !== plain, 'feet and inches');
  const said = reportSheets(phaseReport(m.state, built, marks, schedule), { dims: Ds.cleanDims({ weights: 'both' }) }).flatMap(texts); ok(said.includes(t('rep.note.both')) || said.join(' ').includes(t('rep.note.both').slice(0, 40)), 'the note says both');
});

await part('nothing runs through the figure of equal spaces', () => {
  const m = sampleModel(), many = make((tx) => { const id = tx.addMember(beam({ profile: 'W16x26' })); for (let i = 0; i < 9; i++) tx.addHole(id, { face: 'web', x: 1000 + 200 * i, y: 0, d: 22 }); return id; }).m;
  let figures = 0;
  for (const [name, q] of [['sample', m], ['a row of holes', many]]) for (const dims of [{}, { h: 3 }, { style: 'chain' }, { units: 'ftin' }]) for (const layout of ['standard', 'stacked']) {
    const b = build(q.state), k = markParts(b), all = [...sheets(q, { dims, layout }), ...shopSet(b, k, { dims, date: '2026-12-22' }).sheets];
    figures += all.flatMap(texts).filter((s) => / @ /.test(s)).length;
    eq([...new Set(all.flatMap(crossed))], [], name + ', ' + layout + ' ' + JSON.stringify(dims));
  }
  ok(figures > 20, 'there are such figures: ' + figures); eq(spacings([0, 75, 150, 225]).map((s) => s.label), ['3 @ 75 = 225'], 'three spaces, one figure');
});

await part('what a sheet says', () => {
  const plates = t('sheet.dims-plates'), asm = (m) => texts(sheets(m).find((s) => s.kind === 'assembly')).join(' ');
  const { m } = make((tx) => { const id = tx.addMember(beam()); for (const x of [1000, 1060, 1120, 1300]) tx.addHole(id, { face: 'web', x, y: 0, d: 22 }); return id; });
  ok(!asm(m).includes(plates), 'no plates: nothing is said of their holes');
  m.change('p', (tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [2000, 0, 2990], end: [2000, 100, 2990] }); tx.addHole(p, { face: 'plate', x: 50, y: 20, d: 18 }); tx.setAttach([p], m.state.members[0].id, 6); });
  ok(asm(m).includes(plates), 'a plate with a hole of its own: said');
  const mill = /MILL CAMBER/, one = (profile) => asm(make((tx) => { tx.addProfile(Z); return cambered(tx, 20, { profile }); }).m);
  ok(mill.test(one('W21x44')) && /CAMBER 20 UP/.test(one(Z.name)) && !mill.test(one(Z.name)), 'a cold-formed section has no mill camber to turn up');
  // the title block's middle line ends where the footer starts
  const through = () => { const s = sheets(m)[0], foot = items(s).find((q) => q.k === 'text' && q.s === t('sheet.tb.footer')), w = textWidth(foot.s, foot.h); return items(s).some((q) => q.k === 'path' && q.pts.length === 2 && q.pts[0][0] === q.pts[1][0] && q.pts[0][0] > foot.x && q.pts[0][0] < foot.x + w && Math.min(q.pts[0][1], q.pts[1][1]) < foot.y + foot.h + 0.5); };
  for (const l of ['es-MX', 'es-ES']) { init({ strings: words(l) }); try { ok(!through(), l + ': nothing through the footer'); ok(!/\b1 (piezas|uds)/.test(sheets(m).concat(shopSet(build(m.state), markParts(build(m.state)), {}).sheets).flatMap(texts).join(' ')), l + ': not "1 piezas"'); } finally { init({ strings: words('en') }); } }
});

await part('a level on an elevation keeps its height clear', () => {
  const m = new Model({ ...starterState('Made up'), grids: { x: [0, 6000, 12000].map((at, i) => ({ label: String(i + 1), at })), y: [0, 3000, 6000, 9000].map((at, i) => ({ label: 'ABCD'[i], at })) } });
  m.change('m', (tx) => { for (const x of [0, 6000]) tx.addMember(beam({ profile: 'W16x26', start: [x, 9000, 4000], end: [x + 6000, 9000, 4000] })); tx.addMember({ type: 'column', profile: 'HP10x42', start: [6000, 9000, 0], end: [6000, 9000, 4000] }); });
  let seen = 0;
  for (const s of sheets(m).filter((q) => q.kind === 'elevation')) {
    const box = (q) => { const w = textWidth(q.s, q.h, q.bold), x = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; return [x, x + w, q.y, q.y + q.h * 0.72]; }, all = items(s).filter((q) => q.k === 'text' && !q.rot), levels = all.filter((q) => /^\+\d+$/.test(q.s)).map(box);
    for (const q of all.filter((x) => /W16x26/.test(x.s)).map(box)) ok(++seen && !levels.some((l) => l[0] < q[1] && l[1] > q[0] && l[2] < q[3] && l[3] > q[2]), s.id + ': a mark over a level');
  }
});

await part('dashes round a small hole', () => {
  for (const r of [0.3, 0.47, 1, 4]) { const d = ringDash([1.5, 1], r), n = 2 * Math.PI * r / (d[0] + d[1]); ok(Math.abs(n - Math.round(n)) < 0.02 && n > 3.9, 'a whole number of dashes at ' + r + ': ' + n); }
  eq(ringDash(null, 2), null, 'a full line stays one');
});

await part('a tube bent up on either side', () => {
  const marksOf = (profile, o = [{}, {}], more = () => {}) => { const { m, ids } = make((tx) => { const l = o.map((q, i) => cambered(tx, 20, { profile, start: [0, 2000 * i, 3000], end: [6000, 2000 * i, 3000], rotation: 90 * i, ...q })); more(tx, l); return l; }), k = markParts(build(m.state)); return ids.map((id) => [k.partMark.get(id), k.asmMark.get(id)]); };
  for (const p of ['HSS8x8x3/8', 'HSS6.000x0.250']) { const [a, b] = marksOf(p); eq(a, b, p + ' at 0 and at 90: the same piece'); }
  { const [a, b] = marksOf('HSS8x4x3/8'); ok(a[0] !== b[0], 'a tube that is not square: two pieces'); }
  { const { m, ids } = make((tx) => [cambered(tx, 20, { profile: 'HSS8x8x3/8' }), cambered(tx, 25, { profile: 'HSS8x8x3/8', start: [0, 2000, 3000], end: [6000, 2000, 3000] })]), k = markParts(build(m.state)); ok(k.partMark.get(ids[0]) !== k.partMark.get(ids[1]), 'another camber is another piece'); }
  // a plate on the side that is bent up, and one on the side beside it: one tube, two assemblies
  const plate = (tx, id, y, z, side) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: side ? [1000, y + 107, z - 50] : [1000, y - 50, z + 5], end: side ? [1000, y + 107, z + 50] : [1000, y + 50, z + 5], rotation: 0 }); tx.setAttach([p], id, 6); };
  const [a, b] = marksOf('HSS8x8x3/8', [{ rotation: 0, position: 'middle' }, { rotation: 90, position: 'middle' }], (tx, l) => { plate(tx, l[0], 0, 3101.6, false); plate(tx, l[1], 2000, 3000, true); });
  ok(a[0] === b[0] && a[1] !== b[1], 'the plates tell the sides apart: ' + a + ' and ' + b);
});

await part('camber from many pieces', () => {
  for (const [camber, L, n] of [[50, 12000, 7], [75, 18000, 11], [20, 9000, 3], [30.5, 15000, 5], [40, 10000, 8]]) {
    const { m, ids } = make((tx) => [cambered(tx, camber, { end: [L, 0, 3000] }), cambered(tx, camber, { start: [0, 3000, 3000], end: [L, 3000, 3000] })]);
    let r; m.change('s', (tx) => { r = E.splitMembers(tx, [ids[0]], { kind: 'equal', n }); }); m.change('j', (tx) => { r = E.joinMembers(tx, r.pieces); });
    const k = markParts(build(m.state)); eq([m.member(r.id).camber, k.partMark.get(r.id)], [camber, k.partMark.get(ids[1])], `${camber} over ${L} in ${n} pieces`);
  }
});

await part('a hole past the side of its flange', () => {
  const one = (profile, h) => { const { m } = make((tx) => { const id = tx.addMember(beam({ profile, end: [3000, 0, 3000] })); tx.addHole(id, { x: 1000, d: 22, ...h }); return id; }), b = build(m.state), p = b.parts[0]; return [Nw.removed(p).holes > 0, b.problems.some((q) => /has no steel|not wholly on the steel/.test(q.text)), /no steel|not wholly on the steel/.test(ncRefusal(p) || '')]; };
  eq(one('C10x20', { face: 'top', y: 60 }), [false, true, true], 'beside a channel: no weight comes off, and it is said');
  eq(one('W16x26', { face: 'top', y: 95 }), [false, true, true], 'beside an I-shape'); eq(one('W16x26', { face: 'web', y: 230 }), [false, true, true], 'over its top');
  eq(one('W16x26', { face: 'top', y: 45 }), [true, false, false], 'in the flange'); eq(one('C10x20', { face: 'top', y: 10 }), [true, false, false], 'in a channel\'s');
});

await part('an array on a Z\'s flange', () => {
  const { m, ids } = make((tx) => { tx.addProfile(Z); return [tx.addMember(beam({ profile: Z.name })), tx.addMember(beam({ start: [0, 2000, 3000], end: [6000, 2000, 3000] }))]; }), prof = P.getProfile(Z.name, m.state.profiles);
  const [top, low] = ['top', 'bottom'].map((f) => E.faceMiddle(prof, f)); ok(top < -25 && top > -45 && low === -top, 'the two flanges\' middles: ' + top + ', ' + low); eq([E.faceMiddle(prof, 'web'), E.faceMiddle(P.getProfile('W16x26'), 'top')], [0, 0], 'other faces: 0');
  let r; for (const face of ['top', 'bottom']) m.change('h', (tx) => { r = E.addHoleArray(tx, [ids[0]], { face, x: 500, d: 14, cols: 3, pitch: 100 }); });
  eq(m.member(ids[0]).holes.map((h) => h.y), [top, top, top, low, low, low], 'left out, the rows are in the middle of the flange'); eq(r.holes, 3, 'added');
  let said = ''; try { m.change('h', (tx) => E.addHoleArray(tx, [ids[0]], { face: 'top', x: 900, y: 0, d: 14 })); } catch (e) { said = e.message; } eq(said, t('edit.err.holes-off'), 'a 0 that was typed is a 0');
  m.change('h', (tx) => E.addHoleArray(tx, [ids[1]], { x: 500, d: 14 })); eq(m.member(ids[1]).holes[0].y, 0, 'a web: its middle');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
