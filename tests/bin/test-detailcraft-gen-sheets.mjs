#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// test-detailcraft-gen-sheets.mjs — what the drawings and lists say of what a form made: setting-out sheets with their assemblies, places and warnings, portal frames set
// out, rails and outside stringers as one piece, the thread, nuts and washers of sag rods; plans too full for their paper; and words shared by the forms and the rest.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import('file://' + path.join(APP, f)).catch(() => ({})), words = (c) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + c + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') }); const tr = I.t;
const { Model, starterState, gridsFromSpacings, spacingsOf } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { markParts, bomTables } = await load('marks.js'), { drawingSet } = await load('drawings.js'), { shopSet } = await load('shop.js'), { phaseReport, reportTables } = await load('report.js'), { fieldTypes } = await load('field-details.js');
const Crowd = await load('sheet-crowd.js'), One = await load('gen-one-sheet.js');
let n = 0, bad = 0; const ok = (c, m) => { if (c) n++; else { bad++; console.log('  FAIL ' + m); } }, near = (a, b, e = 1) => Math.abs(a - b) <= e;
function make(rec, o = {}) { const m = new Model(starterState()); const r = m.change('g', (tx) => putGen(tx, { rec, tr })), b = build(m.state), marks = markParts(b, {}); return { m, r, b, marks, set: () => drawingSet(m.state, b, marks, { date: '2026-01-01', ...o }) }; }
const texts = (s) => (s ? s.items.filter((i) => i.k === 'text').map((i) => i.s) : []), all = (s) => texts(s).join(' '), gen = (set) => set.sheets.find((s) => s.kind === 'gen'), dims = (s, v) => (s?.dims || []).filter((d) => d.view === v).map((d) => d.value);
const inside = (s) => !s.items.some((i) => (i.k === 'path' ? i.pts : i.k === 'text' ? [[i.x, i.y]] : [i.c || [i.x, i.y]]).some((p) => p[0] < 0 || p[1] < 0 || p[0] > s.w || p[1] > s.h || !p.every(Number.isFinite)));

// ---- portal frames: where the purlins, girts, sag rods and doors go ----
{
  const x = make({ kind: 'portal', bays: '5x6000', spans: '20000', sag: 1, girt: 'C8x11.5', doors: 'L2 3000x3000; R1 900x2100', rb: '1 5', grid: true }), s = gen(x.set()), w = all(s), P = x.m.state.members;
  ok(s?.number === 'PF-1' && inside(s), 'portal frames have a setting-out sheet'); ok(/500, 7 x 1347 = 9926/.test(w), 'the purlins along the slope, and how far the last one is: ' + (/Each slope[^=]*= \d+/.exec(w) || '')[0]); ok(/Wall L: 3 x 1500 = 4500/.test(w) && /Wall R/.test(w), 'the girts of both walls'); ok(/\+6000/.test(w) && /\+7018/.test(w), 'eave and ridge');
  ok(dims(s, 'above').filter((v) => v === 6000).length === 5 && dims(s, 'above').includes(30000) && dims(s, 'across').includes(20000), 'bays, length and span'); ok(texts(s).filter((q) => /^[A-F]$/.test(q)).length === 6 && /L \(1\)/.test(w) && /R \(2\)/.test(w), 'frames and walls by their grid lines'); ok(texts(s).includes('B–C') && texts(s).includes('3000 x 3000') && texts(s).includes('900 x 2100') && texts(s).includes('1500'), 'the doors: between which frames, how far, how big');
  ok(/threaded 80 mm/.test(w), 'and the form\'s own warnings: the sag rods');
  // against the steel itself: the first and last purlin of a slope, measured on it
  const mid = P.filter((m) => m.gen?.startsWith('z1:P1.') && m.type !== 'plate' && /P1\.\d+\.1$/.test(m.gen)); ok(mid.length === 8, 'eight purlins on a slope in the first bay');
  const two = gen(make({ kind: 'portal', spans: '12000 15000', bays: '4x7000', sag: 2, angle: 30, grid: true }).set()); ok(/Slope 1: 500, 4 x \d+/.test(all(two)) && /Slope 4: /.test(all(two)) && /P-A/.test(all(two)) && inside(two), 'slopes that differ are told one by one');
  const bare = gen(make({ kind: 'portal', purlin: '', girts: '', walls: 'none' }).set()); ok(bare && inside(bare) && !/Purlins/.test(all(bare)), 'without purlins nothing is said of them');
}
// ---- which assemblies, how many, where ----
{
  const x = make({ kind: 'truss', rows: '5x3000', origin: [0, 500, 4000], camber: 20 }), s = gen(x.set()), l = texts(s), mark = x.marks.assemblies.find((a) => a.count === 6)?.mark; ok(l.includes(mark) && l.includes('6'), 'the truss sheet: its assembly and how many: ' + mark); ok(l.includes('A+500/1–3') && l.includes('B+500/1–3') && l.includes('+4000'), 'and where each goes by the grid'); ok(/engineer must know/.test(all(s)), 'and that the work points are off the lines');
  const a = x.set().sheets.find((q) => q.id === 'assembly:' + mark); ok(/see sheet TR-1/.test(all(a)), 'the assembly sheet names the setting-out sheet');
}
{
  const x = make({ kind: 'spiral', stringer: true, origin: [3500, 2000, 0] }), set = x.set(), s = gen(set), w = all(s), of = (word) => set.sheets.find((q) => q.kind === 'assembly' && texts(q).some((t) => t.startsWith(word))), H = of('Handrail'), G = of('Guard rail'), O = of('Outside stringer');
  ok(/A\+2000\/2.2500/.test(w) && x.marks.assemblies.every((a) => texts(s).includes(a.mark)), 'the stair: the place of its post, and all its assemblies'); ok(/landing is held by the post only/.test(w), 'and what is left to join by hand');
  ok(H && G && O && [H, G, O].every(inside), 'handrail, guard and outside stringer have a sheet each'); if (H && G && O) {
    ok(H.items.length < 200 && !H.marks.some((m) => m.kind === 'weld') && /in one, not of the 48/.test(all(H)), 'the rail once, not its 48 pieces and 47 welds: ' + H.items.length); ok(/radius of 822 in plan, over 360/.test(all(H)) && /Slope 28\.2°, 5859 long/.test(all(H)) && /28\.2°, 5859 long/.test(w), 'its radius, slope and length, the same on both sheets'); ok(/SP-1/.test(all(H)) && /SP-1/.test(all(O)), 'and which sheet sets it out');
    const both = (v) => dims(s, 'stringer').includes(v) && dims(O, 'open').includes(v); ok(both(5588) && both(2769) && both(266), 'the stringer has the same length, rise and end on both sheets: ' + dims(s, 'stringer') + ' / ' + dims(O, 'open')); ok(/bend it 30° in plan at each of the 11/.test(all(O)), 'and how it is made');
    const box = (q) => { const p = q.items.filter((i) => i.k === 'path' && i.vw).flatMap((i) => i.pts); return p.some(([a, b]) => a > q.w - 180 && b < 52); }; ok(!box(G) && !box(H) && !box(O), 'nothing is drawn on the title block');
  }
  const tread = set.sheets.find((q) => q.kind === 'assembly' && q.title.includes(x.marks.assemblies.find((e) => e.count === 11)?.mark)), rings = (tread?.items || []).filter((i) => i.vw === 'end:end' && i.k === 'path' && i.closed && i.pts.length === 24); ok(rings.length >= 4, 'round balusters are round in the end view of a tread: ' + rings.length);
  const field = x.b.welds.filter((q) => q.kind === 'cjp' && q.field); ok(!field.length, 'no site butt welds between its panels: ' + field.length); const joints = fieldTypes(x.m.state, x.b, x.marks); ok(joints.length <= 6, 'and no detail twice: ' + joints.length);
  const near0 = make({ kind: 'spiral', stringer: true }), mem = near0.m.state.members.filter((m) => /:O\d+$/.test(m.gen)); near0.m.change('m', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [0, 900, 1000], end: [0, 1100, 1000], rotation: 0, position: 'middle', attach: mem[0].id }));
  const b2 = build(near0.m.state), mk = markParts(b2, {}); ok(One.oneSheet && drawingSet(near0.m.state, b2, mk, {}).sheets.filter((q) => q.kind === 'assembly').length === mk.assemblies.length && !drawingSet(near0.m.state, b2, mk, {}).sheets.some((q) => q.kind === 'assembly' && texts(q).some((v) => v.startsWith('Outside stringer, in one'))), 'with something put on it by hand it is drawn as any assembly');
}
// ---- the sag rods can be made and bought ----
{
  const x = make({ kind: 'portal', sag: 1 }), rods = x.m.state.members.filter((m) => m.profile === 'ROD 16'), row = x.marks.parts.find((p) => p.profile === 'ROD 16'), shop = shopSet(x.b, x.marks, { state: x.m.state, built: x.b, marks: x.marks }).sheets.find((s) => s.mark === row.mark), asm = x.set().sheets.find((s) => s.id === 'assembly:' + x.marks.asmMark.get(rods[0].id));
  for (const [s, what] of [[shop, 'part'], [asm, 'assembly']]) ok(/Thread 80 at each end/.test(all(s)) && /2 nuts and 2 washers/.test(all(s)), `the ${what} sheet of a sag rod: thread, nuts and washers`);
  const bolts = bomTables(x.marks, x.b.bolts, null, x.b).bolts, nut = bolts.find((r) => /^Nut, for sag/.test(r[0])), washer = bolts.find((r) => /^Washer, for sag/.test(r[0])); ok(nut?.[1] === '16' && nut[4] === String(4 * rods.length) && washer?.[4] === nut[4], 'the bolt list has them: ' + nut);
  const rep = JSON.stringify(reportTables(phaseReport(x.m.state, x.b, x.marks, { byFooting: new Map() }))); ok(rep.includes('Nut, for sag rods') && rep.includes('"' + 4 * rods.length + '"'), 'and the report by phases');
  const thick = make({ kind: 'portal', sag: 1, sagD: 36, purlin: '12ZS3.25x085' }), r = thick.m.state.members.find((m) => m.profile === 'ROD 36'); ok(r && /threaded 100 mm/.test(all(gen(thick.set()))), 'a thick rod has room for its nut');
  const plain = make({ kind: 'portal' }); ok(!JSON.stringify(bomTables(plain.marks, plain.b.bolts, null, plain.b).bolts).includes('sag'), 'without sag rods the list is as before'); ok(!('forms' in build(starterState())), 'a model without forms builds as before');
}
// ---- too full for its paper ----
if (!Crowd.crowd) ok(false, 'nothing says that a plan is too full'); else {
  const rec = { kind: 'portal', bays: '5x6000', spans: '20000', sag: 1, rb: '1 5', wb: '1 5', strut: 'C8x11.5', fly: '2 4' }, count = (paper) => make(rec, { paper }).set().sheets.reduce((q, s) => q + Crowd.crowd(s), 0), a3 = count('A3'), a1 = count('A1'); ok(a3 > 100 && a1 === 0, `words over words on A3 ${a3}, on A1 ${a1}`); ok(Crowd.crowd(gen(make(rec).set())) === 0 && Crowd.crowd(null) === 0, 'only plans and elevations are looked at');
}
// ---- the same words and ways as the rest ----
{
  let g = null; try { g = gridsFromSpacings('1 2 3 4 5 6', '5x6000', 'A B C', '6000 1*4500'); } catch { /* told below */ } ok(g ? spacingsOf(g.x) === '6000 6000 6000 6000 6000' : false, 'the grid panel takes 5x6000 as the forms do'); ok(g === null || (() => { try { gridsFromSpacings('1 2 3', '3x6000', 'A B', '6000'); return false; } catch (e) { return /one spacing between/.test(e.message); } })(), 'and still counts them');
  for (const l of ['es-MX', 'es-ES']) ok(!Object.entries(words(l)).some(([k, v]) => /^(sheet\.)?gen\./.test(k) && /ret[íi]cula/i.test(typeof v === 'string' ? v : JSON.stringify(v))), l + ': one word for a grid'); for (const l of ['en', 'es-MX', 'es-ES']) ok(/\{w\}.*\{r\}.*\{h\}.*\{g\}.*\{at\}/.test(words(l)['gen.cite.spiral'] || ''), l + ': the limits of the stair\'s code are in the reader\'s language');
  const ui = fs.readFileSync(path.join(APP, 'gen-ui.js'), 'utf8'); ok(/\[q\.gy, q\.gx\]\.filter\(Boolean\)\.join\('\/'\)/.test(ui), 'a crossing is C/2 as everywhere'); ok(/ccShellPhone\?\.close\(\)/.test(fs.readFileSync(path.join(APP, 'clash-follow-ui.js'), 'utf8')), 'on a phone, Show takes the list off the view');
}
console.log(n + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
