#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-masonry-sheet.mjs — the drawing of a wall of block or brick (mas/mas-sheet.js): its scale and sheets on three papers, the numbers of its courses, its cut pieces, its table and notes, in three languages, and no word over another. Invented examples only.
 *   node bin/test-detailcraft-masonry-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const read = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8')), LANGS = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, { ...read('en'), ...read(l) }])), speak = (l) => I.init({ locale: l, strings: LANGS[l] }); speak('en');
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const D = await load('drawings.js'), Ms = await load('mas/mas-sheet.js'), { countOf } = await load('mas/mas-lay.js'), Pc = await load('mas/mas-pieces.js'), Md = await load('model.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js'), { sampleModel } = await load('sample.js'), Ds = await load('dim-style.js'), { dimStyle } = Ds;
const P = { l: 390, h: 190, t: 120 }, BRICK = { l: 240, h: 60, t: 120 }, W = (o) => ({ id: 'i1', no: 1, phase: 1, a: [0, 0], b: [2775, 0], z0: 0, z1: 2400, piece: P, joint: 10, head: 10, bond: 'running', start: 'a', ...o }), WINDOW = { kind: 'window', at: 1990, sill: 800, w: 1210, h: 1200 };
const W1 = W(), W4 = W({ b: [5990, 0], open: [WINDOW] }), LONG = W({ b: [20000, 0], piece: BRICK }), HARD = W({ b: [6000, 0], z1: 2780, open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2100 }, { kind: 'window', at: 2000, sill: 900, w: 1500, h: 1100 }, { kind: 'hole', at: 4200, sill: 1500, w: 150, h: 150 }, { kind: 'hole', at: 4500, sill: 300, w: 400, h: 400 }], waste: { pieces: 5, mortar: 10 }, mortar: 20 });
const draw = (w, paper = 'A3', all = [w]) => D.withSheet({ paper, scale: null }, () => Ms.masonrySheets(D.KIT, { masonry: all }, {}, w, 0)), texts = (s) => s.S.items.filter((i) => i.k === 'text'), said = (s) => texts(s).map((i) => i.s).join(' '), look = (l) => l.map((s) => [s.id, s.number, s.scale]);

await part('the scale and the sheets', () => {
  eq(look(draw(W4, 'A1')), [['mas:i1', 'MW-01', '1:20']], 'A1'); eq(look(draw(W4, 'A3')), [['mas:i1', 'MW-01', '1:25']], 'A3: 5990 / 25 = 239.6'); eq(look(draw(W4, 'A4')), [['mas:i1', 'MW-01', '1:50'], ['mas:i1:2', 'MW-01.2', t('sheet.field.scales')]], 'A4: the count is on a sheet of its own');
  const l = draw(LONG); eq(look(l), [['mas:i1', 'MW-01', '1:50'], ['mas:i1:2', 'MW-01.2', '1:50']], 'brick, 20 m: two sheets, for at 1:100 a course would be 0.7'); ok(said(l[0]).includes('13250') && said(l[1]).includes('6750'), 'cut at a whole piece: 53 x 250', said(l[1])); ok(said(l[0]).includes('MW-01.2'), 'and the first says where it goes on'); ok(l[0].S.items.some((i) => i.dash?.length === 4), 'a match line'); ok(said(l[0]).includes(t('mas.dwg.count')) && !said(l[1]).includes(t('mas.dwg.count')), 'the count once');
  eq(look(draw(W({ b: [20000, 0] }))), [['mas:i1', 'MW-01', '1:100']], 'block, 20 m: one');
  const short = draw(W({ b: [6000, 0], z1: 12000, piece: BRICK })); eq(short.length, 2, 'a high one goes on above'); ok(said(short[0]).includes(t('mas.dwg.match.up', { no: 'MW-01.2' })), 'and says so');
});

await part('courses and pieces', () => {
  const at = (s) => texts(s).filter((i) => /^\d+$/.test(i.s) && i.align === 'right' && i.h === 1.8).map((i) => +i.s), one = draw(W1)[0]; eq(at(one), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'each course has its number'); eq(at(draw(LONG)[0]), [5, 10, 15, 20, 25, 30, 34], 'every fifth and the last where they are 1.4 apart');
  const c = Ms.sumOf(W1); eq(c, { whole: 72, half: 6, cuts: [{ key: '375x190', l: 375, h: 190, n: 6, letter: 'a' }, { key: '175x190', l: 175, h: 190, n: 6, letter: 'b' }], pieces: 90, m2: 6.66 }, 'the count, and the letters');
  const words = texts(one).map((i) => i.s); for (const [x, full] of [['a', 'a  375'], ['b', 'b  175']]) eq([words.filter((s) => s === full).length, words.filter((s) => s === x).length], [1, 5], x + ': its length once, its letter on the others'); for (const s of [t('mas.dwg.whole'), '390 x 190', '72', '375 x 190', '175 x 190', '90', '6.66 m²']) ok(words.includes(s), 'the table: ' + s);
  for (const [k, w] of Object.entries({ W1, W4, LONG, HARD })) { const a = Ms.sumOf(w), b = countOf(w), m = (l) => l.map((q) => [q.l, q.h, q.n].join()).sort(); eq([a.whole, a.half, m(a.cuts), a.pieces], [b.whole, b.half, m(b.cuts), b.pieces], k + ': the same count as in the lists'); ok(Math.abs(a.m2 - b.m2) < 1e-6, k + ': and area', [a.m2, b.m2]); }
  const s = said(draw(W4)[0]); for (const x of ['sill 800, top of course 4', 'head 2000, top of course 10', '1210 x 1200', '5990', '2400']) ok(s.includes(x), 'a window: ' + x, s); ok(!s.includes(t('mas.dwg.cut')), 'no cut piece: nothing about them');
  const h = draw(HARD, 'A1')[0]; ok(said(h).includes('900, 100 over the top of course 4'), 'a sill that is not on a course', said(h)); ok(said(h).includes('0.285 m³') && said(h).includes('214'), '203 pieces and 5 %; 12.96 m2 x 20 l x 1.1'); ok(said(h).includes(t('mas.dwg.mortar.waste', { p: 10 })), 'with its waste, which is said'); const z = said(draw(W({ waste: { pieces: 0, mortar: 10 }, mortar: 20 }))[0]); ok(!z.includes('0 % of waste') || z.includes('10 % of waste') && !/\b0 % of waste/.test(z), 'no row for no waste of pieces', z);
  const strip = said(draw(W({ b: [5990, 0], open: [{ kind: 'window', at: 1990, sill: 820, w: 1210, h: 1000 }] }))[0]); ok(strip.includes(t('mas.dwg.fill.under', { h: '20', i: 1 })) && !/at course/.test(strip), 'a strip under an opening is said of the opening', strip.slice(0, 900)); ok(!said(draw(W1)[0]).includes(t('mas.dwg.mortar')), 'not given: not said');
});

await part('what it says of itself', () => {
  const dash = (s) => s.replace(/\s+/g, ' '), walls = { W1, W4, LONG, HARD, tiny: W({ b: [300, 0], z1: 300 }) };
  for (const l of Object.keys(LANGS)) { speak(l); for (const paper of ['A1', 'A3', 'A4']) for (const [k, w] of Object.entries(walls)) draw(w, paper).forEach((s, n) => {
    const where = `${k}, ${paper}, ${l}, ${n + 1}: `, all = dash(said(s)); for (const q of ['mas.dwg.nobars', 'mas.limits']) ok(all.includes(dash(t(q))), where + q, all.slice(-500)); ok(!all.includes(dash(t('mas.verify'))), where + 'nothing to verify of a typed piece'); ok(!/\bmas\.[a-z]|\{[a-z]+\}|undefined|NaN/.test(all), where + 'every word is there', all.match(/\bmas\.[a-z.]+|\{[a-z]+\}|undefined|NaN/)?.[0]);
    D.withSheet({ paper, scale: null }, () => {
      const T = texts(s).map((i) => [i.s, D.KIT.textBox(i.s, i.x, i.y, i.h, i)]), { w: pw, h: ph } = D.KIT.SHEET, A = D.KIT.area(), hit = []; T.forEach(([a, p], i) => { if (p.x0 < 10 || p.x1 > pw - 10 || p.y0 < A.y0 - 0.5 || p.y1 > ph - 10) hit.push('out: ' + a); for (let j = 0; j < i; j++) { const [b, q] = T[j], e = 0.4; if (q.x0 + e < p.x1 - e && p.x0 + e < q.x1 - e && q.y0 + e < p.y1 - e && p.y0 + e < q.y1 - e) hit.push(a + ' on ' + b); } }); eq(hit, [], where + 'no word over another, none off the sheet');
    });
  }); } speak('en');
  const own = W({ piece: Pc.pieceOf(Pc.PIECES.find((p) => p.proposal).key) }), us = W({ piece: Pc.pieceOf(Pc.PIECES.find((p) => !p.proposal).key) }); ok(said(draw(own)[0]).includes(t('mas.verify')), 'a proposal: verify it'); ok(!said(draw(us)[0]).includes(t('mas.verify')), 'sizes with two sources: no');
  const w2 = W({ id: 'i2', no: 2, a: [60, 60], b: [60, 3000] }), w3 = W({ id: 'i3', no: 3, a: [0, 150], b: [2775, 150] }), corner = (w, all) => said(draw(w, 'A3', all)[0]).includes(t('mas.dwg.corner', { names: '§' }).split('§')[1].split('.')[1].trim()); eq([corner(W1, [W1, w2]), corner(w2, [W1, w2]), corner(W1, [W1, w3])], [true, true, false], 'a corner is said on both sheets; walls 30 apart have none');
  const name = said(draw(W({ name: 'Gate <b>' }))[0]); ok(name.includes('Gate <b>'), 'its own name');
});

await part('in the units of the project', () => {
  const d = dimStyle(), s = said(draw(W4)[0]); ok(!/['"]/.test(s.replace(/"[^"]*"/g, '')), 'millimetres: no feet', s.slice(0, 200)); ok(d.units !== 'ftin', 'the style of this test is metric');
});

await part('the same unit of mortar as in the lists', async () => {
  const Li = await load('mas/mas-list.js'), w = W({ waste: { pieces: 0, mortar: 10 }, mortar: 20 }); Ds.withDims({ units: 'ftin' }, () => { const row = texts(draw(w)[0]).map((i) => i.s).find((s) => /ft³|yd³/.test(s)), note = Li.masonryTables({ state: { masonry: [w] } }, { dims: { ...dimStyle(), units: 'ftin' } })[0].notes.join(' '); ok(row?.endsWith('ft³') && note.includes(row), 'feet and inches: cubic feet in both', [row, note]); });
});

await part('in the set of drawings', () => {
  const m = sampleModel(), full = (state) => { const built = Bu.build(state); built.rc = Rd.rcBuild(state); const marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return D.drawingSet(state, built, marks, { date: '2026-12-24' }).sheets; }, strip = ({ id, no, phase, ...w }) => w, bare = full(JSON.parse(JSON.stringify(m.state)));
  let ids; m.change('w', (tx) => { ids = [W4, W1].map((w) => tx.addMasonry(strip(w))); }); const a = full(m.state), mas = (l) => l.filter((s) => s.kind === 'masonry'); eq(a.slice(0, bare.length).map((s) => [s.id, s.number, s.hash]), bare.map((s) => [s.id, s.number, s.hash]), 'every other drawing stays'); eq(mas(a).map((s) => [s.id, s.number]), ids.map((id, i) => ['mas:' + id, 'MW-0' + (i + 1)]), 'last, with numbers of their own'); eq(a.slice(bare.length).every((s) => s.kind === 'masonry'), true, 'nothing after them');
  m.change('w', (tx) => tx.updateMasonry(ids[1], { z1: 2600 })); const b = full(m.state), was = mas(a).map((s) => JSON.stringify(s.items) + s.hash), now = mas(b).map((s) => JSON.stringify(s.items) + s.hash); eq([now[0] === was[0], now[1] === was[1]], [true, false], 'a change of wall 2 is no revision of the drawing of wall 1, nor another number of its model on it');
});
await part('lines, figures and rows', () => {
  const of = (w, paper, units) => Ds.withDims({ units }, () => draw(w, paper)), segs = (s) => s.S.items.filter((i) => i.k === 'path').flatMap((i) => i.pts.slice(1).map((b, k) => [i.pts[k], b, i.w]));
  for (const units of ['mm', 'ftin']) for (const paper of ['A1', 'A3', 'A4']) for (const [k, w] of Object.entries({ W4, HARD })) { const l = of(w, paper, units), where = k + ', ' + paper + ', ' + units + ': ';
    Ds.withDims({ units }, () => l.forEach((s) => { const long = segs(s).filter(([a, b, wd]) => wd < 0.5 && wd > 0.1 && Math.hypot(a[0] - b[0], a[1] - b[1]) > 15), bad = texts(s).filter((i) => i.h >= 1.8).filter((i) => { const q = D.KIT.textBox(i.s, i.x, i.y, i.h, i), B = { x0: q.x0 + 0.4, x1: q.x1 - 0.4, y0: q.y0 + 0.4, y1: q.y1 - 0.4 }; return long.some(([a, b]) => (Math.abs(a[0] - b[0]) < 1e-6 ? a[0] > B.x0 && a[0] < B.x1 && Math.min(a[1], b[1]) < B.y1 && Math.max(a[1], b[1]) > B.y0 : Math.abs(a[1] - b[1]) < 1e-6 && a[1] > B.y0 && a[1] < B.y1 && Math.min(a[0], b[0]) < B.x1 && Math.max(a[0], b[0]) > B.x0)); }); eq(bad.map((i) => i.s), [], where + 'no long line goes through a word'); }));
    Ds.withDims({ units }, () => l.forEach((s) => { const F = texts(s).filter((i) => i.dim).map((i) => { const q = D.KIT.textBox(i.s, i.x, i.y, i.h, i); return { s: i.s, x0: q.x0 + 0.4, x1: q.x1 - 0.4, y0: q.y0 + 0.4, y1: q.y1 - 0.4 }; }), lines = s.S.items.filter((i) => i.k === 'path' && i.dim).flatMap((i) => i.pts.slice(1).map((b, k) => [i.pts[k], b])), hit = [];
      F.forEach((q, i) => { for (const [a, b] of lines) if (Math.max(a[0], b[0]) > q.x0 && Math.min(a[0], b[0]) < q.x1 && Math.max(a[1], b[1]) > q.y0 && Math.min(a[1], b[1]) < q.y1) { hit.push('line: ' + q.s); break; } for (const p of F.slice(0, i)) if (Math.max(q.x0 - p.x1, p.x0 - q.x1, q.y0 - p.y1, p.y0 - q.y1) < 0.6) hit.push(p.s + ' beside ' + q.s); }); ok(F.length || s !== l[0], where + 'it has figures'); eq(hit, [], where + 'no line of a dimension goes through a figure, and none runs into the next'); }));
    ok(!l.some((s) => texts(s).some((i) => /\d$/.test(i.s) && texts(s).some((j) => j !== i && /^\d+\/\d+"/.test(j.s) && Math.abs(j.x - i.x) < 1 && Math.abs(i.y - j.y - 3) < 0.1))), where + 'no figure is cut in two');
    for (const s of l.slice(1)) ok(!texts(s).some((i) => i.s === t('mas.dwg.mortar')) || texts(s).some((i) => i.s === t('rep.total')), where + 'the total and what is under it stay together'); }
  eq(of(HARD, 'A3', 'mm').length, 1, 'a long count closes up before it takes another sheet');
});

console.log(`test-detailcraft-masonry-sheet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
