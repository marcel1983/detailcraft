#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-camber-studs.mjs — composite floor beams (studs.js): camber as a shop note and shear studs on the top flange, in the model, the marks, the
 * drawings, the lists, IFC, KISS, the picks of the crane and the assistant's tools; and that a model without them comes out as before.
 *   node bin/test-detailcraft-camber-studs.mjs
 *
 * Worked by hand, on a W21x44 9000 long (flange 165.1 x 11.4, depth 525.8): from 150 to 150 at 300 there are 8700 / 300 + 1 = 30 places. A 19 x 125 stud is
 * a shank of 19 x 115.5 and a head of 32 x 9.5: π/4 (361 x 115.5 + 1024 x 9.5) = 40 388 mm³, 0.3170 kg.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
// 'three' as the page's import map has it; its mouse controls are not needed here
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : s.startsWith('three/addons/') ? { url: 'data:text/javascript,export class OrbitControls {}', format: 'module', shortCircuit: true } : n(s, c); }`));
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Sd = await load('studs.js'), Md = await load('model.js'), { build } = await load('build.js'), { markParts, bomTables } = await load('marks.js'), D = await load('drawings.js'), Sh = await load('shop.js'), Rp = await load('report.js');
const { writeIfc } = await load('ifc.js'), Rb = await load('rebar.js'), { kissFile, readKiss } = await load('kiss.js'), Tf = await load('transform.js'), { copyClip, readClip, pasteInto } = await load('clipboard.js'), { picks } = await load('erection.js'), Ag = await load('agents.js'), Nc = await load('nc1.js');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const says = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
const make = (f) => { const m = new Md.Model(); let ids; m.change('x', (tx) => { ids = f(tx); }); const b = build(m.state); return { m, b, ids, k: markParts(b), p: b.byId.get([ids].flat()[0]) }; };
const beam = (tx, y = 0, o = {}) => tx.addMember({ type: 'beam', profile: 'W21x44', position: 'top', start: [0, y, 3000], end: [9000, y, 3000], ...o });
const S1 = { d: 19, length: 125, rows: 1, mode: 'uniform', spacing: 300, e1: 150, e2: 150 }, S2 = { ...S1, rows: 2, gage: 80 };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), has = (s, re) => texts(s).some((x) => re.test(x));
const sheets = (q, o = {}) => D.drawingSet(q.m.state, q.b, Object.assign(q.k, { footingMark: new Map() }), o).sheets;
const why = (q) => q.b.problems.map((x) => x.text).join(' | ');
const exportIfc = (q) => writeIfc(q.m.state, q.b, Object.assign(q.k, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) });

console.log('setting out');
{
  const at = (s, L = 9000) => Sd.studPlaces(Sd.cleanStuds(s), L);
  const u = at(S1).xs; eq([u.length, u[0], u[1], u[29]], [30, 150, 450, 8850], 'a spacing');
  eq(at({ ...S1, spacing: 290 }).xs.length, 31, '8700 / 290 = 30 spaces'); eq(at({ ...S1, spacing: 400 }).xs.at(-1), 8550, 'a spacing that does not fit whole stops short of the end distance');
  const c = at({ ...S2, mode: 'count', n: 24 }); eq([c.xs.length, c.xs[0], c.xs[11], c.uneven], [12, 150, 8850, false], '24 in two rows: 12 places, end to end');
  eq([at({ ...S2, mode: 'count', n: 25 }).xs.length, at({ ...S2, mode: 'count', n: 25 }).uneven], [13, true], '25 in two rows is said');
  const z = at({ ...S1, mode: 'zones', e1: 0, e2: 0, zones: [{ n: 10, len: 3000 }, { n: 5, len: 3000 }, { n: 10, len: 0 }] });
  eq([z.xs.length, z.xs[0], z.xs[1], z.xs[10], z.xs[11], z.xs[24], z.over], [25, 150, 450, 3300, 3900, 8850, false], 'zones: 300, then 600, then the rest at 300');
  eq(at({ ...S1, mode: 'zones', zones: [{ n: 10, len: 9000 }] }).over, true, 'a zone past the end is said'); eq(at(S1, 200).xs, [], 'no room');
  eq(Sd.parseZones('12 x 2500; 6x3000 ;12'), [{ n: 12, len: 2500 }, { n: 6, len: 3000 }, { n: 12, len: 0 }], 'zones typed'); eq(Sd.parseZones('12 by 3'), null, 'not zones'); eq(Sd.zonesText([{ n: 12, len: 2500 }, { n: 4, len: 0 }]), '12 x 2500; 4', 'and written');
  eq(Sd.cleanStuds({ ...S1, d: 19.05 }).d, 19, '3/4 in is the 19 mm stud'); eq([Sd.cleanStuds({ ...S1, d: 21 }), Sd.cleanStuds({ ...S2, gage: 20 }), Sd.cleanStuds({ ...S1, spacing: 0 }), Sd.cleanStuds({ ...S1, mode: 'zones', zones: [] }), Sd.cleanStuds('x')], [null, null, null, null, null], 'what cannot be made');
  near(Sd.studWeight(Sd.cleanStuds(S1)), 0.3170, 5e-5, 'one stud weighs');
}

console.log('the model');
{
  const { m, ids } = make((tx) => beam(tx)), set = (p) => m.change('y', (tx) => tx.updateMember(ids, p)), it = () => m.member(ids);
  const bare = JSON.stringify(m.state.members[0]);
  set({ camber: 20, studs: S2 }); eq([it().camber, it().studs.rows, it().studs.where], [20, 2, 'shop'], 'kept');
  const saved = m.toJSON(), text = typeof saved === 'string' ? saved : JSON.stringify(saved), back = Md.readModel(text).state.members[0]; eq([back.camber, back.studs], [20, it().studs], 'saved and opened');
  m.undo(); eq(JSON.stringify(m.state.members[0]), bare, 'one undo step'); m.redo(); eq(it().camber, 20, 'and redone');
  set({ camber: 0, studs: null }); eq(JSON.stringify(m.state.members[0]), bare, 'taken off leaves nothing');
  ok(/camber/i.test(says(() => set({ camber: -5 }))) && /camber/i.test(says(() => set({ camber: 900 }))), 'a camber out of range is refused'); ok(/studs/i.test(says(() => set({ studs: { ...S1, d: 21 } }))), 'studs that cannot be made are refused'); eq(JSON.stringify(m.state.members[0]), bare, 'and nothing changes');
  set({ camber: 20 }); ok(/rolled/.test(says(() => set({ curve: { rise: 300, axis: 'strong' } }))), 'camber, then rolled: refused'); set({ camber: 0, curve: { rise: 300, axis: 'strong' } }); ok(/rolled/.test(says(() => set({ camber: 20 }))), 'rolled, then camber: refused'); ok(/rolled/.test(says(() => set({ studs: S1 }))), 'studs on a rolled beam: refused');
  set({ curve: null, camber: 20, studs: S1 }); m.change('l', (tx) => tx.setLocked([ids], true)); ok(says(() => set({ camber: 30 })) && says(() => set({ studs: null })), 'a locked beam keeps both');
  const c = make((tx) => tx.addMember({ type: 'column', profile: 'W10x33', start: [0, 0, 0], end: [0, 0, 3000], camber: 20, studs: S1 })); eq([c.m.state.members[0].camber, c.m.state.members[0].studs], [undefined, undefined], 'not on a column');
  const o = JSON.parse(text); o.members[0].studs.d = 21; o.members[0].camber = 'x'; const r = Md.readModel(JSON.stringify(o)).state.members; eq([r.length, r[0].camber, r[0].studs], [1, undefined, undefined], 'a file with bad ones opens, without them');
  const clip = readClip(copyClip(m.state, [{ kind: 'member', id: ids }]).clip), n = new Md.Model(); n.change('p', (tx) => pasteInto(tx, clip)); eq([n.state.members[0].camber, n.state.members[0].studs], [20, it().studs], 'copied and pasted');
}

console.log('the parts, and what is on the flange');
{
  const q = make((tx) => beam(tx, 0, { camber: 20, studs: S2 })), st = q.b.studs.get(q.ids);
  eq([st.at.length, st.at[0], st.side, st.off], [60, { x: 150, u: -40 }, 1, 0], '30 places in two rows'); eq(q.b.problems, [], 'nothing to say'); eq(q.p.camber, { c: 20, axis: 'v', s: 1 }, 'camber up');
  const a = Sd.studPoint(q.p, st, st.at[0]); near(a.foot[2], 3000, 1e-6, 'on the top of the steel'); eq(a.up, [0, 0, 1], 'standing up');
  const turned = make((tx) => beam(tx, 0, { rotation: 180, position: 'middle', studs: S1, camber: 20 })), t2 = turned.b.studs.get(turned.ids), f2 = Sd.studPoint(turned.p, t2, t2.at[0]); near(f2.foot[2], 3000 + turned.p.profile.depth / 2, 1e-6, 'turned half round: still on the flange that is up'); near(f2.up[2], 1, 1e-9, 'and standing up'); eq(turned.p.camber.s, -1, 'and its camber is up');
  ok(/no flange/.test(why(make((tx) => beam(tx, 0, { rotation: 90, studs: S1 })))), 'on its side: no top flange'); ok(/flat top/.test(why(make((tx) => beam(tx, 0, { profile: 'L4x4x1/4', studs: S1 })))), 'an angle'); ok(/no room/.test(why(make((tx) => beam(tx, 0, { studs: { ...S1, e1: 5000, e2: 5000 } })))), 'no room');
  // a column 254 x 247 standing on the beam at mid-length, its foot at the top of the steel: it covers 4376 to 4624, where 4350 and 4650 stand clear
  const post = (o) => make((tx) => { const id = beam(tx, 0, { studs: { ...S1, ...o } }); tx.addMember({ type: 'column', profile: 'W10x33', position: 'middle', start: [4500, 0, 3000], end: [4500, 0, 6000] }); tx.addMember({ type: 'plate', profile: 'PL20x300', position: 'bottom', start: [4300, 0, 3000], end: [4700, 0, 3000] }); return id; });
  const h = post({}); ok(/2 shear studs meet/.test(why(h)), 'a base plate from 4300 to 4700 has two in it: ' + why(h)); eq(h.b.studs.get(h.ids).at.length, 30, 'they stay'); const l = post({ clear: true }); eq([l.b.studs.get(l.ids).at.length, l.b.studs.get(l.ids).off], [28, 2], 'or are left out'); ok(/2 shear studs left out/.test(why(l)), 'and it is said');
  const cope = make((tx) => { const id = beam(tx, 0, { studs: S1 }); tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 200, depth: 40 }); return id; }); ok(/1 shear stud meets.*cope/.test(why(cope)), 'in a cope'); const hole = make((tx) => { const id = beam(tx, 0, { studs: S1 }); tx.addHole(id, { face: 'top', x: 460, y: 10, d: 22 }); tx.addHole(id, { face: 'bottom', x: 750, y: 0, d: 22 }); return id; }); ok(/1 shear stud meets.*hole/.test(why(hole)), 'at a hole of the top flange, not of the bottom one');
  // the splice plates of two beams end to end
  const sp = make((tx) => { const a1 = beam(tx, 0, { studs: { ...S1, mode: 'count', n: 30 } }), b1 = beam(tx, 0, { start: [9000, 0, 3000], end: [18000, 0, 3000] }); tx.addConnection({ type: 'splice', a: a1, aEnd: 'end', b: b1 }); return a1; }); ok(/1 shear stud meets .*(plate|bolt)/.test(why(sp)), 'on the splice plate, which reaches 230 back from the end: ' + why(sp));
  // with the cache of the app: a change to the neighbour alone is seen, one that goes back is too
  const cache = {}, m = h.m, first = build(m.state, { cache }); m.change('z', (tx) => tx.removeMembers(m.state.members.filter((x) => x.type !== 'beam').map((x) => x.id))); eq(build(m.state, { cache }).problems, [], 'the post gone, the cached beam has nothing in its way'); m.undo(); eq(build(m.state, { cache }).problems, first.problems, 'and back');
}

console.log('the limits of the codes');
{
  const lim = (o, prof = 'W21x44') => why(make((tx) => beam(tx, 0, { profile: prof, studs: { ...S1, ...o } })));
  eq(lim({}), '', '19 x 125 at 300'); ok(/4 diameters, 76 mm/.test(lim({ length: 75 })), 'I8.2: 75 is under 4 x 19'); eq(lim({ length: 76 }), '', '76 is not');
  ok(/6 diameters, 114 mm/.test(lim({ spacing: 113 })), 'I8.2d: 113 along the beam'); eq(lim({ spacing: 114 }), '', '114'); eq(lim({ spacing: 76, slab: 'perp' }), '', '4 diameters with the ribs across the beam'); ok(/4 diameters, 76 mm/.test(lim({ spacing: 75, slab: 'perp' })), 'and no less');
  ok(/900 mm/.test(lim({ spacing: 1000 })), 'the most, 900'); ok(/rows of studs are 75 mm apart/.test(lim({ rows: 2, gage: 75 })), 'across the beam');
  ok(/solid slabs only/.test(lim({ d: 22, spacing: 300, slab: 'parallel' })), 'I8.1: 22 mm on deck'); eq(lim({ d: 22 }), '', 'in a solid slab');
  // W12x16: flange 6.7 thick (2.5 x 6.7 = 16.8, 19 / 3 = 6.3): 19 over the web in one row, not in two, nor through a deck (AWS D1.1:2020 9.2.7); W8x10: 5.2, under 6.3, nowhere; W21x44 flange 165.1: 2 rows at 120: 82.55 - 60 - 9.5 = 13 from the edge, 22 needed
  eq(lim({}, 'W12x16'), '', 'a thin flange, over the web'); eq(lim({ slab: 'perp' }, 'W12x16'), '', 'shop studs are not welded through the deck'); ok(/through a deck: 2\.5 times the thickness.*9\.2\.7/.test(lim({ slab: 'perp', where: 'field' }, 'W12x16')), 'through a deck: ' + lim({ slab: 'perp', where: 'field' }, 'W12x16')); ok(/2\.5 times the thickness.*I8\.1/.test(lim({ rows: 2, gage: 76 }, 'W12x16')), 'and off the web'); ok(/a third of the diameter, 6\.3 mm/.test(lim({}, 'W8x10')), 'AWS 9.2.7, over the web too: ' + lim({}, 'W8x10')); ok(/13\.1 mm from the edge|13 mm from the edge/.test(lim({ rows: 2, gage: 120 })) && /22 mm is the least/.test(lim({ rows: 2, gage: 120 })), 'AWS 9.4.5: ' + lim({ rows: 2, gage: 120 }));
}

console.log('marks');
{
  const two = (a, b) => { const q = make((tx) => [beam(tx, 0, a), beam(tx, 3000, b)]); return [new Set(q.ids.map((i) => q.k.partMark.get(i))).size, new Set(q.ids.map((i) => q.k.asmMark.get(i))).size]; };
  eq(two({}, {}), [1, 1], 'alike'); eq(two({ camber: 20 }, { camber: 20 }), [1, 1], 'the same camber'); eq(two({ camber: 20 }, { camber: 25 }), [2, 2], 'another camber is another piece'); eq(two({ camber: 20 }, {}), [2, 2], 'so is none'); eq(two({ camber: 20 }, { camber: 20.4 }), [2, 2], '0.4 more is not the same camber');
  eq(two({ camber: 20 }, { camber: 20, rotation: 180 }), [1, 1], 'turned over, an I with camber is the same piece'); eq(two({ camber: 20, profile: 'C10x20' }, { camber: 20, profile: 'C10x20', rotation: 180 }), [1, 1], 'a channel turned end for end over its web is too');
  eq(two({ camber: 20 }, { camber: 20, start: [9000, 3000, 3000], end: [0, 3000, 3000] }), [1, 1], 'drawn from the other end');
  eq(two({ studs: S1 }, { studs: S1 }), [1, 1], 'the same shop studs'); eq(two({ studs: S1 }, {}), [1, 2], 'shop studs: one part, two assemblies'); eq(two({ studs: S1 }, { studs: { ...S1, length: 100 } }), [1, 2], 'another height'); eq(two({ studs: { ...S1, where: 'field' } }, {}), [1, 1], 'field studs do not change the piece');
  const off = { ...S1, spacing: 400 }; eq(two({ studs: off }, { studs: off, start: [9000, 3000, 3000], end: [0, 3000, 3000] }), [1, 1], 'drawn from the other end, the same piece turned'); eq(two({ studs: off }, { studs: { ...off, e1: 450, e2: 150 } }), [1, 1], 'the same places counted from the other end'); eq(two({ studs: off }, { studs: { ...off, e1: 200 } }), [1, 2], 'moved 50');
  const q = make((tx) => beam(tx, 0, { studs: S1 })), n = make((tx) => beam(tx)); near(q.k.assemblies[0].weight - n.k.assemblies[0].weight, 30 * 0.3170, 0.002, 'the assembly weighs its studs'); eq(q.k.parts[0].unitWeight, n.k.parts[0].unitWeight, 'the part does not');
  near(picks(q.m.state, q.b, q.k)[0].weight, q.k.assemblies[0].weight, 1e-9, 'the crane lifts them');
}

console.log('drawings');
{
  const q = make((tx) => beam(tx, 0, { camber: 20, studs: S2 })), sh = sheets(q), a = sh.find((s) => s.kind === 'assembly'), pl = sh.find((s) => s.kind === 'plan'), bare = make((tx) => beam(tx)), b0 = sheets(bare).find((s) => s.kind === 'assembly');
  ok(has(a, /CAMBER 20 UP.*NATURAL MILL CAMBER UP/), 'the note'); ok(has(a, /^c = 20$/) && has(a, /not to scale/), 'the sketch'); ok(has(a, /60 shear studs Ø19 x 125 in 2 rows 80 apart, welded in the shop/), 'the studs'); ok(has(a, /^29 @ 300 = 8700$/), 'their row: ' + texts(a).filter((x) => /@/.test(x))); ok(has(a, /^Studs$/), 'named');
  eq(a.items.filter((i) => i.k === 'circle').length, 120, 'in plan, a shank and a head each'); ok(has(a, /^80$/), 'the distance between the rows'); ok(has(a, /^125$/), 'their height over the steel'); ok(has(a, /^studs$/), 'in the part list');
  const word = pl && texts(pl).find((x) => /W21x44/.test(x)); ok(/\[60\] c = 20$/.test(word || ''), 'on the framing plan: ' + word); ok(pl && has(pl, /number of shear studs/), 'and what it means');
  ok(!has(b0, /CAMBER|studs/i) && b0.items.every((i) => i.k !== 'circle'), 'nothing of it on a plain beam');
  const f = make((tx) => beam(tx, 0, { studs: { ...S2, where: 'field' } })), fa = sheets(f).find((s) => s.kind === 'assembly'); ok(has(fa, /welded in the field/) && fa.items.every((i) => i.k !== 'circle') && !has(fa, /^studs$/), 'field studs: a note only on the shop sheet'); ok(texts(sheets(f).find((s) => s.kind === 'plan')).some((x) => /\[60\]/.test(x)), 'and their number on the plan');
  const ft = sheets(q, { dims: { units: 'ftin' } }).find((s) => s.kind === 'assembly'); ok(has(ft, /^c = 13\/16"$/), 'in feet and inches: ' + texts(ft).filter((x) => /^c = /.test(x)));
  // 250 mm is no whole sixteenth: the row still says how many spaces there are
  const fz = make((tx) => beam(tx, 0, { studs: { ...S1, spacing: 250 } })); ok(has(sheets(fz, { dims: { units: 'ftin' } }).find((s) => s.kind === 'assembly'), /^34 @ 9 13\/16"± = 27'-10 11\/16"$/), 'equal spaces in feet and inches: ' + texts(sheets(fz, { dims: { units: 'ftin' } }).find((s) => s.kind === 'assembly')).filter((x) => /@/.test(x)));
  // the sketch stays out of the front and top views, whatever the sheet
  for (const o of [{}, { dims: { units: 'ftin' } }, { paper: 'A4' }, { paper: 'A1' }]) { const s = sheets(q, o).find((x) => x.kind === 'assembly'), arc = s.items.find((i) => i.k === 'path' && i.pts.length === 17), end = s.items.filter((i) => i.k === 'circle').map((i) => i.c); if (arc) ok(arc.pts[0][0] > Math.max(...end.map((c) => c[0])) || arc.pts[8][1] < Math.min(...end.map((c) => c[1])), 'the sketch clear of the views ' + JSON.stringify(o)); }
  for (const paper of ['A4', 'A1']) { const s = sheets(q, { paper }).find((x) => x.kind === 'assembly'); ok(has(s, /CAMBER 20/) && s.items.every((i) => i.k !== 'path' || i.pts.every((p) => p.every(Number.isFinite))), paper); }
  // every word of the sheets inside the frame, in the three languages and both units
  const { textWidth } = await load('pdf.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
  for (const l of ['es-MX', 'es-ES', 'en']) { I18n.init({ strings: words(l) }); for (const dims of [undefined, { units: 'ftin' }]) for (const z of [q, f]) { const s = sheets(z, { dims }).find((x) => x.kind === 'assembly'), out = s.items.filter((i) => i.k === 'text' && !i.rot).filter((i) => { const w = textWidth(i.s, i.h, i.bold), x = i.x - (i.align === 'center' ? w / 2 : i.align === 'right' ? w : 0); return x < 10 || x + w > s.w - 10; }).map((i) => i.s); eq(out, [], l + ': past the frame'); } }
  const part = Sh.shopDrawing(q.p, { mark: 'b1', count: 1 }); ok(has(part, /CAMBER 20 UP/) && has(part, /^c = 20$/), 'the part drawing: the note and the sketch'); ok(!has(Sh.shopDrawing(bare.p, { mark: 'b1' }), /camber/i), 'not on a plain one');
  const back = make((tx) => beam(tx, 0, { camber: 20, rotation: 180 })), arc = (s) => { const c = s.items.filter((i) => i.k === 'path' && i.pts.length === 17)[0].pts; return Math.sign(c[8][1] - c[0][1]); }; eq([arc(part), arc(Sh.shopDrawing(back.p, { mark: 'b1' }))], [1, -1], 'the sketch bends to the side that is up');
  const pr = (o) => { const x = make((tx) => beam(tx, 0, o)), r = D.partPrints(x.b, x.k); return [r.detail.get('part:' + x.ids), r.ga.get('part:' + x.ids)]; }, none = pr({}), cam = pr({ camber: 20 }), fld = pr({ studs: { ...S1, where: 'field' } }), shp = pr({ studs: S1 }); ok(cam[0] !== none[0] && cam[1] !== none[1], 'a camber is a change to cloud on both'); ok(fld[0] === none[0] && fld[1] !== none[1], 'field studs: on the plan only'); ok(shp[0] !== none[0] && shp[1] !== none[1], 'shop studs: on both');
  const nc = (p) => Nc.writeNc1(p, { mark: 'b1', count: 1, date: '' }); eq(nc(q.p), nc(bare.p), 'the NC file is the straight beam\'s');
}

console.log('small sheets, close figures, tenths, live editing');
{
  const { textWidth } = await load('pdf.js'), over = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.2, box = (i) => { const w = textWidth(i.s, i.h, i.bold), x = i.x - (i.align === 'center' ? w / 2 : i.align === 'right' ? w : 0); return i.rot ? { x0: i.x - i.h * 0.75, x1: i.x, y0: i.y - (i.align === 'center' ? w / 2 : i.align === 'right' ? w : 0), y1: i.y + (i.align === 'center' ? w / 2 : i.align === 'right' ? 0 : w) } : { x0: x, x1: x + w, y0: i.y, y1: i.y + i.h * 0.75 }; };
  const q = make((tx) => { const c = [0, 9000].map((x) => tx.addMember({ type: 'column', profile: 'W10x49', position: 'middle', start: [x, 0, 0], end: [x, 0, 3500] })), b = beam(tx, 0, { camber: 12.7, studs: S2 }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c[0] }); tx.addConnection({ type: 'endplate', beam: b, end: 'end', column: c[1] }); return b; }), of = (paper) => sheets(q, { paper }).find((s) => s.kind === 'assembly' && has(s, /CAMBER/));
  for (const paper of ['A4', 'A3']) {
    const s = of(paper), T = s.items.filter((i) => i.k === 'text'), B = T.map(box), hits = []; B.forEach((a, i) => B.slice(i + 1).forEach((b, k) => { if (over(a, b)) hits.push(T[i].s + ' | ' + T[i + 1 + k].s); })); eq(hits, [], paper + ': no word over another');
    const run = T.find((i) => /^28 @ 300 = 8400$/.test(i.s)), r = box(run); eq(s.items.filter((i) => i.k === 'path' && i.pts.length === 2 && Math.abs(i.pts[0][0] - i.pts[1][0]) < 2 && i.pts.some((p) => p[0] > r.x0 && p[0] < r.x1) && Math.max(i.pts[0][1], i.pts[1][1]) > r.y0 + 0.2 && Math.min(i.pts[0][1], i.pts[1][1]) < r.y1).length, 0, paper + ': no station drawn through the figure of the run');
    ok(has(s, /CAMBER 12\.7 UP/) && has(s, /^c = 12\.7$/), 'half an inch reads 12.7 on a sheet in mm, not 13');
  }
  const two = make((tx) => [beam(tx, 0, { camber: 20 }), beam(tx, 3000, { camber: 20.4 })]); eq(bomTables(two.k, []).parts.slice(1, 3).map((r) => r.at(-1)).sort(), ['20', '20.4'], 'two marks, two figures in the list');
  // a beam with camber welded under another: its own note on the assembly
  const sub = make((tx) => { const g = beam(tx); return [g, tx.addMember({ type: 'beam', profile: 'W8x31', position: 'bottom', start: [1000, 0, 3000], end: [5000, 0, 3000], camber: 12, attach: g })]; }); ok(has(sheets(sub).find((s) => s.kind === 'assembly'), /^b1: CAMBER 12 UP/), 'the camber of a welded-on beam is on the assembly drawing');
  // what another person's window sends is held to the same rules
  const live = (await load('live.js')).createLive(() => two.m), put = (k, v) => live.validate([{ o: 'put', path: ['members', '#' + two.ids[0], k], v }]); eq([put('camber', 25), put('camber', 900), put('curve', { rise: 300, axis: 'strong' }), put('studs', Sd.cleanStuds(S2)), put('studs', { ...Sd.cleanStuds(S2), d: 21 })], [null, 'invalid', 'invalid', null, 'invalid'], 'live editing');
  live.apply([{ o: 'put', path: ['members', '#' + two.ids[0], 'studs'], v: Sd.cleanStuds(S2) }], 'remote'); eq(build(two.m.state).studs.get(two.ids[0]).at.length, 60, 'and studs that come that way are built');
}

console.log('lists');
{
  const q = make((tx) => [beam(tx, 0, { camber: 20, studs: S2 }), beam(tx, 3000, { studs: { ...S1, where: 'field' } })]), T = bomTables(q.k, q.b.bolts, null, Sd.studList(q.b));
  eq(T.parts[0].at(-1), 'Camber (mm)', 'the bill of materials has a camber column'); eq(T.parts.slice(1, 3).map((r) => r.at(-1)).sort(), ['', '20'], 'and its values'); eq(T.bolts.slice(1).map((r) => [r[0], r[1], r[2], r[4]]), [['Shear stud (shop)', '19', '125', '60'], ['Shear stud (field)', '19', '125', '30']], 'the studs, shop and field apart'); ok(T.assemblies.some((r) => / \+ 60 studs$/.test(r[2])), 'and in the assembly');
  const n = make((tx) => beam(tx)); eq(bomTables(n.k, n.b.bolts, null, Sd.studList(n.b)), bomTables(n.k, n.b.bolts), 'none: the lists as before'); eq(bomTables(n.k, []).parts[0].length, 8, 'and no column');
  const rep = Rp.phaseReport(q.m.state, q.b, q.k, Rb.bendingSchedule([])), csv = Rp.reportCsv(rep); ok(/Camber/.test(csv) && /Shear stud \(shop\),19,125,,60/.test(csv), 'the report by phase'); ok(Rp.reportSheets(rep).some((s) => has(s, /Shear stud \(field\)/)), 'and its pages');
  const kf = kissFile(q.m.state, q.b, q.k, { metric: true }), kt = readKiss(kf.text || kf); eq(kt.problems, [], 'the KISS file reads'); ok(kt.records.some((r) => r[0] === 'D' && /camber 20 mm up/i.test(r.join())), 'with the camber'); eq(kt.records.filter((r) => /^STUD /.test(r[7] || '')).map((r) => [r[3], r[5], r[7]]), [[q.k.asmMark.get(q.ids[0]), '60', 'STUD 19X125'], ['FIELD', '30', 'STUD 19X125']], 'and the studs');
}

console.log('IFC');
{
  const q = make((tx) => [beam(tx, 0, { camber: 20, studs: S2 }), beam(tx, 3000, { studs: { ...S1, where: 'field' } })]), ifc = exportIfc(q), pegs = ifc.match(/IFCMECHANICALFASTENER\([^\n]*STUDSHEARCONNECTOR/g) || []; eq(pegs.length, 90, 'a fastener for each stud'); ok(/'Camber',\$,IFCLENGTHMEASURE\(20\.\)/.test(ifc), 'the camber is a property');
  const agg = ifc.match(/IFCRELAGGREGATES\([^\n]*\n?/g).filter((l) => l.split('#').length > 50); eq(agg.length, 1, 'the shop studs are in their beam\'s assembly'); ok(!/STUDSHEAR|Camber|ShearStud/.test(exportIfc(make((tx) => beam(tx)))), 'a plain beam says nothing');
  const W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init(); const r = await (await load('ifc-import.js')).importIfc(W, api, new TextEncoder().encode(ifc)), mem = r.state.members; eq(mem.map((x) => [x.camber || 0, x.studs?.rows, x.studs?.where]), [[20, 2, 'shop'], [0, 1, 'field']], 'read back'); eq([(r.state.bolts || []).length, r.report.notConverted], [0, []], 'its studs come with the beam, not as loose bolts');
  eq(new Set(pegs.map((l) => /'([^']{22})'/.exec(l)[1])).size, 90, 'each with an id of its own');
}

console.log('many at once, a mirror, the assistant');
{
  const { m, ids } = make((tx) => [beam(tx, 0, { studs: S2 }), beam(tx, 3000), beam(tx, 6000, { curve: { rise: 300, axis: 'strong' } }), tx.addMember({ type: 'column', profile: 'W10x33', start: [0, 0, 0], end: [0, 0, 3000] })]);
  eq([Tf.manyPatchable(m.state, ids).camber.applies, Tf.manyPatchable(m.state, ids).camber.value], [2, 0], 'the straight beams'); eq(m.change('c', (tx) => Tf.applyToMany(tx, m.state, ids, 'camber', 15)), { changed: 2, skipped: 2 }, 'a camber for all'); eq(m.state.members.map((x) => x.camber || 0), [15, 15, 0, 0], 'on them only');
  m.change('s', (tx) => Tf.applyToMany(tx, m.state, ids, 'studs', m.state.members[0].studs)); eq(m.state.members.map((x) => !!x.studs), [true, true, false, false], 'studs for all'); m.undo(); m.undo(); eq(m.state.members.map((x) => [x.camber || 0, !!x.studs]), [[0, true], [0, false], [0, false], [0, false]], 'each one undo step');
  for (const profile of ['W21x44', 'C10x20', 'HSS8x4x1/4']) { const z = make((tx) => beam(tx, 0, { profile, camber: 20, studs: { ...S1, spacing: 400 } })); z.m.change('m', (tx) => Tf.transformRefs(tx, tx.s, [{ kind: 'member', id: z.ids }], Tf.mirrorXf([4000, 0], [4000, 1000]))); const b = build(z.m.state), s = b.studs.get(z.ids), a = s.at.map((x) => Sd.studPoint(b.byId.get(z.ids), s, x)); near(Math.max(...a.map((x) => x.foot[0])), 7850, 0.01, profile + ' mirrored: the first place, 150 from its end, is 150 from it still'); ok(a.every((x) => Math.abs(x.foot[2] - 3000) < 0.01 && x.up[2] > 0.999), profile + ': on top'); }
  const q = make((tx) => beam(tx)), app = { model: () => q.m, built: () => build(q.m.state), marks: () => markParts(build(q.m.state)), busy: () => null, selected: () => [] }, tool = Object.fromEntries(Ag.detailTools(app).map((x) => [x.name, x])), run = (n, a) => tool[n].run(a, {});
  let r = run('member_set', { id: q.ids, camber: 20, studs: { length: 125, rows: 2, gage: 80 } }); eq([r.camber, r.studs.made, r.studs.d], [20, 60, 19], 'member_set'); r = run('member_set', { id: q.ids, studs: { where: 'field' } }); eq([r.studs.rows, r.studs.where], [2, 'field'], 'fields left out are kept'); r = run('member_set', { id: q.ids, camber: 0, studs: { remove: true } }); eq([r.camber, r.studs], [undefined, undefined], 'taken off');
  r = run('member_add', { type: 'beam', start: [0, 5000, 3000], end: [6000, 5000, 3000], profile: 'W21x44', camber: 12, studs: { mode: 'count', n: 20 } }); eq([q.m.member(r.id).camber, build(q.m.state).studs.get(r.id).at.length], [12, 20], 'member_add'); ok(says(() => run('member_add', { type: 'column', start: [0, 0, 0], end: [0, 0, 3000], camber: 12 })), 'not on a column'); ok(says(() => run('member_set', { id: q.ids, studs: { d: 21 } })), 'nor a stud that cannot be made');
}

console.log('the Properties panel and the 3D view');
{
  // ---- a page small enough for the panel, as in test-detailcraft-audit2-ui.mjs ----
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  removeEventListener() {}
  dispatchEvent(e) { for (const f of this.on[e.type] || []) f(e); return true; }
  click() { this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} }); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase())] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...c) { for (const x of c) if (x instanceof Node) this.children.push(x); else this.own += String(x); }
  prepend(...c) { this.children.unshift(...c.filter((x) => x instanceof Node)); }
  replaceChildren(...c) { this.children = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.children = []; this.own = String(v); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  querySelectorAll(s) { const tags = s.split(',').map((x) => x.trim().toUpperCase()); return [...this.walk()].filter((n) => tags.includes(n.tagName)); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  focus() {}
}
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html') };
globalThis.Node = Node; globalThis.HTMLElement = Node;
globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: { getItem: () => null, setItem() {} } };
  const { mountMemberProps } = await load('member-props-ui.js'), { el } = await load('ui-util.js'), { m, ids } = make((tx) => beam(tx)), said = [];
  const input = (v, set, o = {}) => { const n = el('input', {}); n.id = o.id; n.value = v; n.set = set; return n; }, select = (list, v, set, o = {}) => { const n = el('select', {}); n.id = o.id; n.value = v; n.list = list; n.set = set; return n; }, ST = { model: m, settings: {} };
  const edit = (l, f) => { try { const r = m.change(l, f); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } };
  const known = { ST, print: (x) => said.push(x), edit, field: (x, i) => [i], numIn: input, textIn: input, selectIn: select, phaseField: () => [], profileOptions: () => [], materialOptions: () => [], positionOptions: [], ROW_START: [], xfBlock: () => [], r1: (x) => Math.round(x * 10) / 10, kg: (x) => x.toFixed(1), mm: String, commitBoxes: () => true };
  const P = mountMemberProps(new Proxy(known, { get: (o, k) => (k in o ? o[k] : k === 'plateUi' ? new Proxy({}, { get: () => () => [] }) : () => null) }));
  const panel = () => { ST.built = build(m.state); ST.marks = markParts(ST.built); return [(P.memberProps || Object.values(P)[0])(m.member(ids))].flat(9).filter((n) => n instanceof Node).flatMap((n) => [n, ...n.walk()]); };
  const box = (id) => panel().find((n) => (n.id || n.attrs.id) === id), it = () => m.member(ids);
  box('dc-camber').set(20); eq(it().camber, 20, 'the camber box'); panel().find((n) => 'studsAdd' in n.dataset).click(); eq(it().studs.spacing, 300, 'Add studs');
  box('dc-stud-rows').set(2); ok(it().studs.rows === 2 && it().studs.gage >= 76, 'two rows get a distance'); box('dc-stud-d').set('22'); eq(it().studs.d, 22, 'the diameter is a number'); box('dc-stud-where').set('field'); eq(it().studs.where, 'field', 'field');
  const n0 = build(m.state).studs.get(ids).at.length; box('dc-stud-mode').set('count'); eq(it().studs.n, n0, 'a total number starts from the ones there are'); box('dc-stud-mode').set('zones'); box('dc-stud-zones').set('12 x 2500; 6 x 3000; 12'); eq(build(m.state).studs.get(ids).at.length, 30, 'zones'); box('dc-stud-zones').set('12 by 3'); ok(/do not read/.test(said.pop() || ''), 'zones that do not read are told'); eq(it().studs.zones.length, 3, 'and nothing changes');
  ok(/30 studs/.test(box('dc-stud-data').textContent), 'how many, and their weight'); panel().find((n) => 'studsRemove' in n.dataset).click(); ok(!it().studs && it().camber === 20, 'taken off');
  // the 3D view, with the real library: one instanced mesh for each size, the matrix of a stud at its foot, kept while no stud changes
  const THREE = await import(VENDOR + '/three/current/three.module.js'), { SteelView, ...V } = await load('view3d.js'), View = SteelView || Object.values(V).find((x) => x?.prototype?.studMeshes);
  const w = make((tx) => [beam(tx, 0, { studs: S2 }), beam(tx, 3000, { studs: { ...S1, length: 100 } })]), view = { hiddenPhases: new Set(), pickables: [], root: new THREE.Group(), mats: { bolt: new THREE.MeshBasicMaterial() }, showBolts: true }, call = (b, old) => View.prototype.studMeshes.call(view, b, old);
  const a = call(w.b), M4 = new THREE.Matrix4(); eq(a.meshes.map((x) => x.count), [60, 30], 'a mesh for each size'); a.meshes[0].getMatrixAt(0, M4); const tip = new THREE.Vector3(0, 125, 0).applyMatrix4(M4); eq([tip.x, tip.y, tip.z].map((x) => +x.toFixed(3)), [150, -40, 3125].map((x) => +x.toFixed(3)), 'the top of the first stud');
  eq(a.meshes[0].userData.bolts[0].member, w.ids[0], 'picking it picks its beam'); ok(call(build(w.m.state), a) === a, 'kept while no stud changes'); w.m.change('r', (tx) => tx.updateMember(w.ids[1], { studs: null })); const c = call(build(w.m.state), a); eq([c.meshes.length, view.root.children.length, view.pickables.length], [1, 1, 1], 'the old ones go');
  eq(call(build(make((tx) => beam(tx)).m.state)).meshes, [], 'none');
}

console.log(`\ndetailcraft camber and studs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
