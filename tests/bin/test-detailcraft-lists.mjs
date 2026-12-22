#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-lists.mjs — the lists: net weights against hand values (net-weight.js), nuts, washers and their estimated weights, the weld
 * metal (fasteners.js), and every list in one workbook (xlsx.js, lists-xlsx.js), read back. DOM-free.
 *   node bin/test-detailcraft-lists.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Ds = await load('dim-style.js'), Rp = await load('report.js'), Nw = await load('net-weight.js');
const Fa = await load('fasteners.js'), Lx = await load('lists-xlsx.js'), Xl = await load('xlsx.js'), Ns = await load('nest.js'), Dw = await load('drawings.js'), Pr = await load('profiles.js'), { sampleModel } = await load('sample.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const RHO = 7850e-9, W16 = Pr.getProfile('W16x26');

const beam = (fn, profile = 'W16x26') => { const m = new Md.Model(Md.starterState('Net')); let id; m.change('s', (tx) => { id = tx.addMember({ type: 'beam', profile, start: [0, 0, 3000], end: [3000, 0, 3000] }); fn?.(tx, id); }); const b = build(m.state); return { m, b, p: b.byId.get(id), id }; };
const off = (p) => { const r = Nw.removed(p); return r.holes + r.copes + r.ends; };
{   // net weights
  const plain = beam(); near(Nw.netWeight(plain.p), plain.p.weight, 'a plain beam: net = gross');
  const hole = beam((tx, id) => { tx.addHole(id, { face: 'web', x: 900, y: 0, d: 22 }); tx.addHole(id, { face: 'top', x: 900, y: 40, d: 18 }); });
  near(off(hole.p), (Math.PI / 4) * (22 * 22 * W16.tw + 18 * 18 * W16.tf) * RHO, 'two drilled holes: their area by the web and by the flange');
  near(hole.p.weight, plain.p.weight, 'and the gross weight is what it was');
  // a square notch in the top flange 100 × 40: the flange and the web under it, by hand
  const cope = beam((tx, id) => tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 0 }));
  const area = W16.bf * W16.tf + W16.tw * (40 - W16.tf), got = Nw.removed(cope.p).copes / RHO / 100;
  near(got, area + 2 * (1 - Math.PI / 4) * W16.r ** 2, 'a 100 × 40 cope takes the flange, the web under it and the two fillets, mm² (the fillets are in short straight pieces)', 3);
  // an end cut at 45° to the web's plane: half of the wedge comes off a symmetric section
  const skew = beam((tx, id) => tx.addCut(id, { kind: 'skew', end: 'end', web: 45, flange: 0 })), loops = skew.p.profile.loops, sectionArea = Math.abs(loops[0].reduce((s, q, i, l) => { const r = l[(i + 1) % l.length]; return s + (q[0] * r[1] - r[0] * q[1]) / 2; }, 0));
  const reach = Math.max(Math.abs(skew.p.endCuts.end.ku) * W16.bf / 2, Math.abs(skew.p.endCuts.end.kv) * W16.d / 2);
  near(Nw.removed(skew.p).ends, sectionArea * reach * RHO, 'a 45° end: the section by half the wedge', 1e-3);
  const all = beam((tx, id) => { tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 0 }); tx.addHole(id, { face: 'web', x: 50, y: W16.d / 2 - 20, d: 22 }); });
  near(off(all.p), Nw.removed(cope.p).copes, 'a hole in the steel the cope took is not taken off twice');
}
const m = sampleModel(), built = build(m.state), marks = Mk.markParts(built), dims = (weights) => ({ ...Ds.DIM_DEFAULTS, weights }), NOBARS = { rows: [], bars: [], total: 0, byFooting: new Map() };
{   // which weight the lists show
  ok(Ds.DIM_DEFAULTS.weights === 'gross' && Ds.cleanDims({}).weights === 'gross' && Ds.cleanDims({ weights: 'net' }).weights === 'net' && Ds.cleanDims({ weights: 'x' }).weights === 'gross', 'gross unless chosen');
  const g = Mk.bomTables(marks, built.bolts, dims('gross'), built), n = Mk.bomTables(marks, built.bolts, dims('net'), built), b = Mk.bomTables(marks, built.bolts, dims('both'), built);
  ok(g.parts[0].length === 8 && n.parts[0].length === 8 && b.parts[0].length === 10 && /net/i.test(n.parts[0][6]) && !/net/i.test(g.parts[0].join()) && b.parts[0].slice(6).filter((x) => /net/i.test(x)).length === 2, 'the bill: gross, net or both, and the headings say which: ' + b.parts[0].join());
  const sum = built.parts.reduce((s, p) => s + Nw.netWeight(p), 0);
  near(b.totalNet, sum, 'the net total is the parts added up', 0.1); ok(b.totalNet < b.totalWeight && Number(b.parts.at(-1)[9]) === Math.round(b.totalNet * 10) / 10, 'less than gross, on the total line: ' + b.parts.at(-1));
  near(b.assemblies.slice(1).reduce((s, r) => s + Number(r[7]), 0), b.totalNet, 'the assemblies add up to the same', 0.5);
  ok(JSON.stringify(Mk.bomTables(marks, built.bolts, null).parts) === JSON.stringify(g.parts), 'asked for with no style: as before');
  const rep = Rp.phaseReport(m.state, built, marks, NOBARS), csv = (w) => Rp.reportCsv(rep, dims(w));
  ok(!/net/i.test(csv('gross').split('\n').slice(0, 3).join()) && /net/i.test(csv('net')) && /Gross weights do not/.test(csv('both')) && /holes, copes, cut ends and cutouts are taken off/.test(csv('net')) && /gross/i.test(csv('gross')), 'the weight report says which one it shows');
  const words = (w) => { const s = Dw.drawingSet(m.state, built, marks, { dims: dims(w) }).sheets; return s.flatMap((x) => x.items.filter((i) => i.k === 'text').map((i) => i.s)); };
  const wg = words('gross'), wn = words('net'), wb = words('both');
  ok(!wg.some((s) => /\bnet\b/.test(s)) && wg.includes('kg each') && wn.includes('kg each, net') && !wn.includes('kg each') && wb.includes('kg each') && wb.includes('kg, net'), 'the drawings\' part list the same');
  // side by side the list is wider: on a narrow sheet it must still end before the notes and the title block (W − 165)
  for (const [paper, W] of [['A4', 297], ['A3-P', 297]]) for (const s of Dw.drawingSet(m.state, built, marks, { dims: dims('both'), paper }).sheets.filter((x) => x.kind === 'assembly')) {
    const T = s.items.filter((i) => i.k === 'text'), heads = T.filter((i) => /^(kg, net|kg each, net|Paint m²)$/.test(i.s));
    ok(heads.length >= 2 && T.some((i) => i.s === 'kg') && heads.every((i) => i.x <= W - 165), paper + ' ' + s.id + ': the part list with both weights keeps clear of the notes: ' + heads.map((i) => i.x.toFixed(0)));
  }
}
{   // nuts, washers, weights
  const at = (d, len, kind = 'BOLT', more = {}) => ({ kind, d, length: len, grade: 'A325', grip: 30, ...more });
  near(Fa.boltKg(19.05, 50.8, 'A325'), 0.584 * 0.45359237, '3/4 × 2 A325: 58.4 lb per 100', 1e-9); near(Fa.boltKg(25.4, 76.2, 'A490'), 1.41 * 0.45359237, '1 × 3 A490: 141 lb per 100', 1e-9);
  near(Fa.washerKg(19.05, 'A325'), 0.048 * 0.45359237, 'a 3/4 washer: 4.8 lb per 100', 1e-9);
  ok(Fa.boltKg(20, 60, 'A325') === null && Fa.boltKg(19.05, 50, '8.8') === null && Fa.boltKg(19.05, 50, 'A307') === null, 'no weight for a metric size or another grade');
  const rows = Fa.fastenerRows([at(19.05, 50.8), at(19.05, 50.8), at(19.05, 63.5), at(20, 300, 'ANCHORBOLT', { grip: 0, proj: 60, plateWasher: true, grade: 'F1554 Gr 36' }), { kind: 'BOLT', d: 16, length: 50, grade: 'A325' }]);
  const n = (item) => rows.filter((r) => r.item === item).map((r) => r.count).join();
  ok(n('bolt') === '1,2,1' && n('rod') === '1' && n('nut') === '3,1' && n('washer') === '3', 'nuts and washers as the model has them: none on a loose bolt, no round washer under a plate washer: ' + JSON.stringify(rows.map((r) => [r.item, r.d, r.count])));
  near(rows.find((r) => r.item === 'bolt' && r.count === 2).kg, 2 * 0.584 * 0.45359237, 'a row weighs all of its bolts', 1e-9);
  const list = Mk.bomTables(marks, built.bolts, null, built).bolts, held = built.bolts.filter((b) => (b.kind === 'ANCHORBOLT' ? b.proj > 0 : b.grip > 0)).length, count = (word) => list.slice(1).filter((r) => r[0] === word).reduce((s, r) => s + Number(r[4]), 0);
  ok(count('Nut') === held && count('Washer') === held - built.bolts.filter((b) => b.plateWasher).length && list[0].length === 6, 'the bill\'s bolt list has them: ' + count('Nut') + ' nuts, ' + count('Washer') + ' washers');
  ok(/,Nut,|^Nut,/m.test(Rp.reportCsv(Rp.phaseReport(m.state, built, marks, NOBARS))) , 'and the report\'s CSV');
  near(Fa.weldMetal({ kind: 'fillet', size: 6, length: 1000, between: [] }, built).kg, 18 * 1000 * RHO, 'a 6 mm fillet 1 m long: 0.141 kg', 1e-9);
  near(Fa.weldMetal({ kind: 'pjp', length: 1000, groove: { depth: 10, angle: 45, root: 0 }, between: [] }, built).area, 50, 'a 10 mm deep 45° bevel: 50 mm²', 1e-9);
  ok(Fa.weldMetal({ kind: 'cjp', length: 100, between: [] }, built) === null && Fa.weldMetal({ kind: 'fillet', size: 0, length: 100, between: [] }, built) === null, 'no size, no estimate');
}
{   // the workbook
  ok(Xl.sheetNames(['A/B', 'a b', "'x'", '', 'y'.repeat(40)]).join('|') === 'A B|a b 2|x|Sheet|' + 'y'.repeat(31), 'sheet names a workbook takes');
  ok(Xl.colName(0) === 'A' && Xl.colName(26) === 'AA' && Xl.colName(701) === 'ZZ', 'column letters');
  ok(Lx.toNumber('12.5') === 12.5 && Lx.toNumber("1'-3 1/2\"") === 15.5 && Lx.toNumber('5/8"') === 0.625 && Lx.toNumber('PL12') === 'PL12', 'figures as numbers, feet and inches in inches');
  const nest = Ns.nestBars(Ns.piecesFromMarks(marks, built)), sheets = Lx.listSheets({ state: m.state, built, marks, schedule: NOBARS, nest, dims: dims('both') });
  ok(['Parts', 'Assemblies', 'Bolts', 'Weight by phase', 'Welds', 'Bars to buy', 'Bars and cuts', 'Plates to cut', 'Notes'].every((n) => sheets.some((s) => s.name === n)), 'a sheet for every list: ' + sheets.map((s) => s.name).join());
  const feet = Ns.plateCutTable(built, marks, { ...Ds.DIM_DEFAULTS, units: 'ftin' }), mm = Ns.plateCutTable(built, marks);
  ok(/ft²/.test(feet[0][7]) && feet.slice(1).every((r, i) => Math.abs(Number(r[7]) - Number(mm[i + 1][7]) / 0.09290304) < 0.002), 'the plates\' areas are in the unit their heading names: ' + feet[1][7] + ' ft² for ' + mm[1][7] + ' m²');
  ok(sheets.at(-1).rows.some(([r]) => /bolt holes not/.test(r)), 'the notes say what the plates\' weights leave in');
  const parts = sheets[0].rows; ok(parts.slice(1, -1).every((r) => r.slice(4).every((v) => typeof v === 'number')) && typeof parts[1][0] === 'string', 'weights, lengths and counts are numbers, marks are text');
  const bytes = Xl.writeXlsx(sheets, { date: new Date(2026, 0, 2) }), text = new TextDecoder().decode(bytes);
  ok(bytes[0] === 0x50 && bytes[1] === 0x4b && text.includes('<v>' + parts[1][7] + '</v>') && (text.match(/<worksheet /g) || []).length === sheets.length, 'the file holds the sheets with plain numbers');
  const odd = new TextDecoder().decode(Xl.writeXlsx([{ name: 'x', rows: [['h'], ['=1+1'], ['<&"'], [null]] }]));
  ok(odd.includes('t="inlineStr"><is><t xml:space="preserve">=1+1<') && odd.includes('&lt;&amp;&quot;') && !odd.includes('<f>'), 'text stays text, never a formula');
  if (process.env.XLSX_OUT) fs.writeFileSync(process.env.XLSX_OUT, bytes);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
