#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar5-volume.mjs — the concrete of a project in m³ (rc/volume.js, concrete-volume.js): cases worked by hand, a volume sampled point by point on random models,
 * the report's tables, file, pages and workbook, what is not counted, and an element's sheet. Invented examples only.
 *   node bin/test-detailcraft-bar5-volume.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
I.init({ strings: words('en') });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + x)); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Rp = await load('report.js'), Lx = await load('lists-xlsx.js'), Ns = await load('nest.js'), Ph = await load('rc-phases.js');
const V = await load('rc/volume.js'), C = await load('concrete-volume.js'), { bodyOf } = await load('rc/elements.js'), Fr = await load('foot-rec.js'), Ds = await load('dim-style.js');

function made(m) {
  const built = build(m.state), rcb = Rd.rcBuild(m.state); built.rc = rcb;
  const marks = Mk.markParts(built, {}); marks.footingMark = Mk.markFootings(m.state.footings, {});
  const schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), rcb);
  return { state: m.state, built, marks, schedule, rcb, rep: Rp.phaseReport(m.state, built, marks, schedule), v: C.concreteVolumes(m.state, built, marks) };
}
const fresh = (fn, on = true) => { const m = new Md.Model(Md.emptyState('Concrete')); if (on) m.change('new way', (tx) => tx.setSheetSetup({ sheetGen: 3 })); m.change('made', fn); return m; };
const COL = (x, y, more = {}) => ({ kind: 'column', x, y, z0: 0, z1: 3000, w: 400, d: 400, ...more }), BEAM = (a, b, more = {}) => ({ kind: 'beam', a: [...a, 3000], b: [...b, 3000], w: 300, h: 600, ...more }), SLAB = (x, y, L, B, more = {}) => ({ kind: 'slab', x, y, z: 3000, L, B, t: 200, ...more });
const netOf = (v, kind) => v.rows.filter((r) => r.kind === kind).reduce((s, r) => s + r.net * r.count, 0);

// By hand: columns 2 · 0.4 · 0.4 · 3 = 0.960; beam 5.6 · 0.3 · 0.6 = 1.008; slab 4.8 − 2 · 0.2 · 0.4 · 0.2 − 5.6 · 0.3 · 0.2 = 4.432; 6.400 in all, and 6.840 without taking anything off
{
  const r = made(fresh((tx) => { tx.addRc(SLAB(3000, 0, 6000, 4000)); tx.addRc(BEAM([0, 0], [6000, 0])); tx.addRc(COL(0, 0)); tx.addRc(COL(6000, 0)); }));
  near(r.v.total, 6.4, 1e-9, 'two columns, a beam and a slab'); near(netOf(r.v, 'column'), 0.96, 1e-9, 'the columns keep all of theirs'); near(netOf(r.v, 'beam'), 1.008, 1e-9, 'the beam between them'); near(netOf(r.v, 'slab'), 4.432, 1e-9, 'the slab beside both');
  near(r.v.rows.reduce((s, x) => s + x.gross, 0), 6.84, 1e-9, 'by themselves'); ok(r.rep.volume === r.v, 'the report has it, worked out once');
  const T = Rp.reportTables(r.rep).volume; ok(JSON.stringify(T.order) === JSON.stringify([['Strength', 'Concrete (m³)'], ['28 MPa', '6.400']]), 'what to order', JSON.stringify(T.order));
  ok(T.list.length === 6 && T.list.at(-1).slice(-3).join() === '6.840,0.440,6.400', 'the list adds up', T.list.at(-1).join()); ok(T.list.every((l) => l.length === T.list[0].length), 'every row has every column'); ok(T.notes.some((n) => /losses/.test(n)) && T.notes.some((n) => /Not counted/.test(n)), 'and says what it leaves out');
}
{
  const r = made(fresh((tx) => tx.addRc(SLAB(0, 0, 4000, 4000, { open: [{ x: 500, y: -300, w: 1000, h: 1000 }] })))); near(r.v.total, 3, 1e-9, 'a slab with an opening');
  const w = made(fresh((tx) => tx.addRc({ kind: 'wall', a: [0, 0], b: [3000, 4000], z0: 0, z1: 3000, t: 200, open: [{ at: 1000, sill: 1000, w: 1000, h: 800 }] }))); near(w.v.total, 3 - 0.16, 1e-9, 'a wall turned in plan with a window: 5 · 3 · 0.2 less 1 · 0.8 · 0.2');
}
// a footing turned 30°, two pedestals, a column on one of them and a tie beam that runs through the other: 1.8 · 1.8 · 0.4 = 1.296; pedestals 2 · 0.5 · 0.5 · 0.6 = 0.300
{
  const PED = { cover: 40, long: { bar: '#6', nw: 3, nd: 3, join: 'one', lap: 0 }, ties: { bar: '#3', hook: 135, s: 200, top: 2, low: 0, cross: false } }, f = { x: 1000, y: 2000, top: -600, L: 1800, B: 1800, H: 400, rotation: 30, concrete: '4000 psi', peds: [{ x: -400, y: 0, w: 500, d: 500, h: 600, ...PED }, { x: 400, y: 0, w: 500, d: 500, h: 600, ...PED }] };
  const m = fresh((tx) => { tx.addFooting(f); }), at = Fr.pedSeat(m.state.footings[0], 0); m.change('column', (tx) => { tx.addRc(COL(at.x, at.y, { rot: 30, z0: 0 })); });
  const r = made(m); near(netOf(r.v, 'footing'), 1.596, 1e-9, 'a footing with two pedestals'); near(netOf(r.v, 'footing'), Rb.footingVolume(m.state.footings[0]), 1e-9, 'as its own sheet says'); near(netOf(r.v, 'column'), 0.48, 1e-9, 'the column stands on it and takes nothing');
  const T = Rp.reportTables(r.rep).volume.order; ok(JSON.stringify(T.slice(1)) === JSON.stringify([['28 MPa', '0.480'], ['4000 psi (27.6 MPa)', '1.596'], ['Total', '2.076']]), 'each strength for itself', JSON.stringify(T));
  m.change('six more', (tx) => { for (let i = 1; i < 7; i++) tx.addFooting({ ...f, x: 1000 + 5000 * i }); }); const l = made(m).v.rows.filter((x) => x.kind === 'footing'); ok(l.length === 1 && l[0].count === 7, 'footings of one mark are one row');
  near(made(m).v.total, 7 * 1.596 + 0.48, 1e-9, 'times seven');
}
ok(C.strengthOf({ concrete: '210 kg/cm2' }).text === '210 kg/cm2 (20.6 MPa)' && C.strengthOf({ concrete: '28 MPa' }).key === '28|' && C.strengthOf({ concrete: '28 MPa type V' }).key !== '28|' && /30 MPa/.test(C.strengthOf({ concrete: 'C30/37' }).text), 'a strength is read as it is written, and one that cannot be read is not guessed');

{   // figures with a separator: thousands in psi, decimals in MPa
  const s = (c) => C.strengthOf({ concrete: c }), same = (a, b) => ok(s(a).key === s(b).key, a + ' is ' + b, JSON.stringify([s(a), s(b)]));
  for (const c of ['3,000 psi', '3.000 psi', '3 000 psi', '3\u00a0000 psi', "3'000 psi", '3,000.0 psi', '3000psi']) same(c, '3000 psi'); same('4,000 PSI', '4000 psi'); same('5.000 psi', '5000 psi'); same('28,0 MPa', '28 MPa'); same('27,5 MPa', '27.5 MPa'); same('C 30/37', 'C 30/37');
  ok(s('3,000 psi').text === '3,000 psi (20.7 MPa)' && s('28,0 MPa').text === '28 MPa' && s('27,5 MPa').key === '27.5|', 'written as typed, with the right figure', JSON.stringify([s('3,000 psi'), s('28,0 MPa')]));
  ok(s('type 4 3000 psi').key.startsWith('20.7|') && s('0 psi').text === '0 psi' && s('10,000 psi').key === '68.9|', 'and other words, zero and five figures', JSON.stringify([s('type 4 3000 psi'), s('0 psi')]));
  const Fo = await load('foundation.js'), Ho = await load('anchor/host.js'); near(Fo.strengthOf({ concrete: '4,500 psi' }).fc, 4500 * 0.00689476, 1e-9, 'the design of a footing reads it'); near(Fo.strengthOf({ concrete: '28,5 MPa' }).fc, 28.5, 1e-9, 'and a decimal comma'); near(Fo.strengthOf({ concrete: '4000 psi' }).fc, 27.57904, 1e-9, 'the others as before'); ok(Fo.strengthOf({ concrete: '' }).fc === null, 'none: none is made up');
  for (const s of ['210 kg/cm2', '210 kg/cm²', 'f\'c 210 kgf/cm2', '210kg/cm^2', '210,0 Kg / cm2']) near(Fo.strengthOf({ concrete: s }).fc, 210 * 0.0980665, 1e-9, 'kilograms by square centimetre: ' + s);
  // laps on sheets that may be out keep the older reading, and that is said
const base = fresh((tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 16000, B: 2000, H: 500, lap: { stock: 6000, len: 0 } })).state.footings[0], lap = (c, o = {}) => Rb.footingProblems({ ...base, concrete: c, ...o }).filter((q) => / as (4500 psi|28.5 MPa|20.6 MPa):/.test(q.text)).map((q) => q.text).join(' | ');
  ok(/as 4500 psi:/.test(lap('4,500 psi')) && /as 28.5 MPa:/.test(lap('28,5 MPa')) && !lap('4500 psi') && !lap('good') && !lap('4,500 psi', { lap: undefined }) && /as 20.6 MPa:/.test(lap('210 kg/cm2')) && Rb.footingProblems({ ...base, concrete: '4,500 psi' }).find((q) => / as (4500 psi|28.5 MPa|20.6 MPa):/.test(q.text)).aside, 'laps that read the figure short: said, with how to write it', lap('4,500 psi'));
}

// phases: the strengths by phase, in the order of the phases
{
  const r = made(fresh((tx) => { tx.addPhase('Up'); tx.addRc(COL(0, 0)); tx.addRc(COL(5000, 0, { phase: 2 })); tx.addRc(COL(9000, 0, { phase: 2 })); })), T = Rp.reportTables(r.rep).volume;
  ok(T.order.slice(1).map((x) => x.slice(2).join()).join() === '0.480,0.960,1.440' && T.order[2][1].includes('Up') && T.order[3][1] === 'All phases', 'by phase', JSON.stringify(T.order)); ok(T.list.every((l) => l.length === T.list[0].length), 'every row has every column'); ok(T.list.at(-1).at(-1) === '1.440', 'and the total');
}
// what is not counted is said: bars of a file with a host, an element drawn twice, one with its bars only
{
  const m = fresh((tx) => { tx.addRc(COL(0, 0)); tx.addRc(COL(0, 0)); }); m.state.rc.loose = [{ id: 'x1', bar: '#5', db: 15.875, pts: [[0, 0, 0], [900, 0, 0]], rc: 0, mark: '', host: { guid: 'g', cls: 'IFCBEAM', name: 'B-7' } }];
  const r = made(m); near(r.v.total, 0.48, 1e-9, 'the same column twice is one column'); ok(r.v.inside.length === 1, 'and it is said'); ok(r.v.left.length === 1 && /B-7/.test(r.v.left[0]), 'bars of a file name what they are in', r.v.left.join());
  m.state.rc.elements[1].bars = 'imported'; const q = made({ state: { ...m.state } }); ok(q.v.left.length === 2 && q.v.rows.length === 1, 'one with its bars only is named and not counted');
}
// an older project has the report it had; a lot of steel has none
{
  const f = (tx) => { tx.addRc(COL(0, 0)); }, old = made(fresh(f, false)), now = made(fresh(f)); ok(!old.rep.volume && !Rp.reportTables(old.rep).volume && !/m³/.test(Rp.reportCsv(old.rep)), 'nothing of it in an older project');
  ok(!Rp.phaseReport(now.state, now.built, now.marks, Ph.NO_BARS).volume, 'nor in a lot of steel');
  const csv = Rp.reportCsv(now.rep), pages = Rp.reportSheets(now.rep, {}); ok(csv.includes('Concrete to order') && csv.includes('0.480'), 'in the file'); ok(pages.some((p) => p.items.some((i) => i.s === 'Concrete to order')), 'and on the pages');
  const S = Lx.listSheets({ ...now, nest: Ns.nestBars(Ns.piecesFromMarks(now.marks)) }); ok(S.find((s) => s.name === 'Concrete to order')?.rows[1][1] === 0.48, 'a number in the workbook', S.map((s) => s.name).join());
  const ft = Rp.reportTables(now.rep, { ...Ds.dimStyle(), units: 'ftin' }).volume; ok(ft.order[0][1].includes('yd³') && ft.order[1][1] === '0.628', 'cubic yards in feet and inches: 0.48 / 0.7646', ft.order.join());
}
{   // the pans of a stair: beside the total, in the unit of the table, whichever was asked for first
  const R2 = await load('steelstair/stair-rec.js'), start = R2.defaults2 || R2.start2 || R2.fresh2, d = start ? start() : { gen: 2 }, rec = R2.clean2({ ...d, gen: 2, tread: { ...(d.tread || {}), kind: 'pan' } });
  const r = made(fresh((tx) => { tx.addRc(COL(0, 0)); tx.addStair(rec.stair || rec.rec || rec.v || rec); })), ft = { ...Ds.dimStyle(), units: 'ftin' }, pans = (l) => l.filter((n) => /pans/.test(n)).join(), v = (s) => Number(/([\d.]+) (yd³|m³) in the pans/.exec(s)?.[1]);
  const a = pans(Rp.reportTables(r.rep).volume.notes), b = pans(Rp.reportTables(r.rep, ft).volume.notes); ok(/ m³ in/.test(a) && / yd³ in/.test(b) && !/m³/.test(b), 'the pans in yards beside a table in yards', a + ' / ' + b); near(v(b), v(a) / 0.764554857984, 0.002, 'and the same volume');
  ok(/yd³ in the pans/.test(Rp.reportCsv(r.rep, ft)), 'in the file too'); ok(/ m³ in/.test(pans(Rp.reportTables(r.rep).volume.notes)), 'and back in m³');
}
{
  const r = made(fresh((tx) => { tx.addRc(BEAM([0, 0], [6000, 0])); tx.addRc(COL(0, 0)); })), note = C.volumeNote(r.state, r.built, r.marks), [b, c] = r.state.rc.elements; ok(note(c.id) === 'Concrete: 0.480 m³.', 'a column\'s sheet', note(c.id)); ok(/^Concrete: 1\.044 m³ \(1\.080 by itself, less 0\.036/.test(note(b.id)), 'a beam\'s', note(b.id)); ok(note('nobody') === '', 'nothing for what is not there');
}

// ---- random models against a volume sampled point by point: heights along vertical lines, worked out box by box ----
let seed = 90210; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = (a, b) => a + (b - a) * rnd();
const inBox = (b, p) => [b.ex, b.ey, b.ez].every((e, i) => { const h = (p[0] - b.o[0]) * e[0] + (p[1] - b.o[1]) * e[1] + (p[2] - b.o[2]) * e[2]; return h >= 0 && h <= b.size[i]; });
const parts = (el) => { const B = bodyOf(el); return { B, holes: (B.openings || []).map(([a, b, c, d]) => ({ ...B, o: [0, 1, 2].map((k) => B.o[k] + B.ex[k] * a + B.ey[k] * b), size: [c - a, d - b, B.size[2]] })) }; };
let worst = 0, order = 0;
for (let k = 0; k < 24; k++) {
  const turn = k % 4 === 0 ? 0 : U(0, 360), off = [U(-8e4, 8e4), U(-8e4, 8e4)], tw = k % 3 === 0 ? 0 : k % 3 === 1 ? 0.02 : 4, c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), W = (x, y) => [off[0] + c * x - s * y, off[1] + s * x + c * y], els = [];
  for (const [x, y] of [[0, 0], [5000, 0], [0, 4000], [5000, 4000]]) { const [X, Y] = W(x, y); els.push(COL(X, Y, { w: U(250, 700), d: U(250, 700), rot: turn + U(-1, 1) * tw, z1: 3000 - (k % 5 ? 0 : U(0, 300)) })); }
  els.push({ kind: 'wall', a: W(0, 4000), b: W(5000, 4000), z0: 0, z1: 3000, t: U(150, 300), open: [{ at: 1500, sill: 1900, w: 1000, h: 900 }] });
  for (const [a, b] of [[[0, 0], [5000, 0]], [[0, 0], [0, 4000]], [[5000, 0], [5000, 4000]], [[0, 4000], [5000, 4000]], [[0, 0], [5000, 4000]]]) els.push({ kind: 'beam', a: [...W(...a), 3000], b: [...W(...b), 3000 - (k % 2 ? U(0, 250) : 0)], w: U(200, 450), h: U(300, 700) });
  { const [x, y] = W(2500, 2000); els.push(SLAB(x, y, 6200, 5100, { rot: turn + tw, t: U(120, 250), open: [{ x: 500, y: 900, w: 900, h: 700 }] })); }
  const m = fresh((tx) => els.forEach((e) => tx.addRc(e))), list = m.state.rc.elements, sum = (l) => [...V.shares(l.map((el, i) => ({ id: i, pieces: C.elementPieces(el) }))).values()].reduce((a, x) => a + x.net, 0) / 1e9, v = sum(list);
  order = Math.max(order, Math.abs(sum([...list].reverse()) - v), Math.abs(sum([...list].sort(() => rnd() - 0.5)) - v));
  const P = list.map(parts), n = 90, lo = [-900, -900], hi = [5900, 4900], cell = (hi[0] - lo[0]) * (hi[1] - lo[1]) / (n * n); let mm3 = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, y] = W(lo[0] + (hi[0] - lo[0]) * (i + rnd()) / n, lo[1] + (hi[1] - lo[1]) * (j + rnd()) / n), Z = 60;
    for (let q = 0; q < Z; q++) { const z = -5 + 3010 * (q + rnd()) / Z; if (P.some(({ B, holes }) => inBox(B, [x, y, z]) && !holes.some((h) => inBox(h, [x, y, z])))) mm3 += cell * 3010 / Z; }
  }
  worst = Math.max(worst, Math.abs(mm3 / 1e9 / v - 1)); near(made(m).v.total, v, 0.01, 'the table and the volume agree');
}
ok(worst < 0.01, 'random models agree with the sampled volume to 1 %', worst); ok(order < 2e-4, 'and the total is the same in whatever order the places are given out, to 0.2 liters', order);
{
  const m = fresh((tx) => { for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { tx.addRc(COL(i * 5000, j * 5000)); if (i < 11) tx.addRc(BEAM([i * 5000, j * 5000], [i * 5000 + 5000, j * 5000])); if (j < 11) tx.addRc(BEAM([i * 5000, j * 5000], [i * 5000, j * 5000 + 5000])); } tx.addRc(SLAB(27500, 27500, 55000, 55000)); });
  const built = build(m.state), t0 = performance.now(), v = C.concreteVolumes(m.state, built, null), ms = performance.now() - t0; near(v.total, 144 * 0.48 + 264 * 4.6 * 0.18 + 0.2 * (55 * 55 - (100 * 0.16 + 40 * 0.08 + 4 * 0.04) - 4.6 * (220 * 0.3 + 44 * 0.15)), 0.002, 'a floor of 144 columns and 264 beams'); ok(ms < 4000, 'in good time', Math.round(ms) + ' ms');
}
console.log(`bar5-volume: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
