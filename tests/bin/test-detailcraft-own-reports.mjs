#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-own-reports.mjs — the shop's own report formats (orep-*.js): the same figures as the usual lists on every kind of model, in mm and in feet and inches; joining, filters,
 * groups, totals, order; the formulas; the strict cleaning; the workbook, the CSV and the pages. DOM-free.
 *   node bin/test-detailcraft-own-reports.mjs [--only <word of a model's name>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') });
const L = Object.assign({}, ...await Promise.all(['profiles.js', 'model.js', 'build.js', 'marks.js', 'nc1.js', 'ifc.js', 'shop.js', 'drawings.js', 'sample.js', 'rebar.js', 'weld-list.js', 'nest.js', 'report.js', 'clipboard.js', 'transform.js', 'dim-style.js', 'curve.js', 'bend.js', 'mark-rules.js'].map(load)));
const Fi = await load('orep-fields.js'), Tb = await load('orep-table.js'), Rc = await load('orep-rec.js'), Fo = await load('orep-formula.js'), St = await load('orep-start.js'), Pg = await load('orep-pages.js'), Ou = await load('orep-out.js'), Xl = await load('xlsx.js'), Cs = await load('csv.js'), Ds = await load('dim-style.js'), Lw = await load('lists-xlsx.js');
const { goldenModels } = await import(pathToFileURL(path.join(ROOT, 'tools/detailcraft-test/golden/models.mjs')).href);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)), near = (a, b, m, tol = 0.06) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const only = (() => { const i = process.argv.indexOf('--only'); return i < 0 ? '' : process.argv[i + 1]; })();
const fmt = (list, cols, more = {}) => { const r = Rc.cleanFormat({ id: 'rf-1', name: 'x', list, cols: Rc.colsOf(cols), ...more }); if (!r || r.left) throw new Error('format ' + JSON.stringify([list, cols, more, r])); return r.fmt; };
const ctxOf = (state, dims = { units: 'mm' }) => {
  const built = L.build(state), marks = L.markParts(built, L.markOpts(state));
  let schedule = { rows: [], byFooting: new Map() }; try { schedule = L.bendingSchedule(state.footings); } catch { /* no footings */ }
  return { state, built, marks, schedule, nest: L.nestBars(L.piecesFromMarks(marks, built)), dims, codes: 'dc', naming: 'imperial' };
};
const rowsOf = (T) => T.items.filter((x) => x.k === 'row').map((x) => x.cells), last = (T) => T.items.at(-1), sorted = (l) => l.map((r) => JSON.stringify(r)).sort();

// ---- the same figures as today's lists, on every model there is ----
const Gm = await load('gen-make.js'), Se = await load('prod-state.js'), Lo = await load('prod-lots.js'), Ll = await load('load-list.js');
const own = (fn) => () => { const m = new L.Model(L.starterState('Own')); fn(m); return m; }, form = (m, rec) => m.change('g', (tx) => Gm.putGen(tx, { rec, tr: I.t }));
const EXTRA = {
  'stairs and railings': { make: own((m) => m.change('s', (tx) => { tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000 }); tx.addStair({ gen: 1, x: 9000, y: 0, z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor', rails: 'left' }); tx.addStair({ gen: 1, x: 18000, y: 0, z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor', rails: 'left' }); })) },
  'portal with sag rods': { make: own((m) => form(m, { kind: 'portal', sag: 2, bays: '5000' })) },
  'truss of double angles': { make: own((m) => form(m, { kind: 'truss', top: '2L4x4x3/8x3/8', bottom: '2L4x4x3/8x3/8', vert: '2L2x2x1/4x3/8', diag: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8', joint: 'gusset' })) },
  'conical shell': { make: own((m) => form(m, { kind: 'shell', shape: 'cone' })) },
  'phases, grades, studs, footings': { make: own((m) => m.change('x', (tx) => {
    for (let i = 0; i < 6; i++) tx.addMember({ type: 'beam', profile: i < 3 ? 'W16x26' : 'HSS6x6x1/4', material: i % 2 ? 'A992' : 'A36', start: [0, i * 1500, 3000], end: [6000 + (i % 3) * 500, i * 1500, 3000], phase: 1 + (i % 2), ...(i < 2 ? { camber: 25, studs: { d: 19, length: 100, where: i ? 'shop' : 'field' } } : {}), ...(i > 3 ? { finish: 'HDG' } : {}) });
    for (const material of ['A992', 'A36']) tx.addMember({ type: 'beam', profile: 'L4x4x1/4', material, start: [0, 15000 + material.length * 500, 3000], end: [2000, 15000 + material.length * 500, 3000] });
    tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 20000, 3000], end: [13500, 20000, 3000] });   // longer than any stock
    tx.addFooting({ x: 0, y: 0, top: 0, L: 3000, B: 2000, H: 500 }); tx.addFooting({ x: 6000, y: 0, top: 0, L: 1500, B: 1500, H: 400 });
    tx.setNumbering({ rules: { v: 1, grade: false } });
  })) },
};
const TOOLS = path.join(ROOT, 'tools/detailcraft-test'), models = Object.entries({ ...goldenModels(L, [TOOLS, path.join(ROOT, '..')]), ...EXTRA }).filter(([name, m]) => name.includes(only) && !(m.big && !only)); let n = 0;
for (const [name, one] of models) for (const units of ['mm', 'ftin']) {
  const model = one.make(); if (!model) continue; const state = model.state;
  const dims = { ...Ds.DIM_DEFAULTS, units, weights: 'both' }, c = ctxOf(state, dims), say = name + ' ' + units; n++;
  const B = L.bomTables(c.marks, c.built.bolts, dims, c.built), make = (list, cols, more) => Tb.makeTable(fmt(list, cols, more), c);
  if (c.marks.parts.length) {
    const T = make('parts', ['mark', 'type', 'profile', 'material', 'length', 'count', 'each', 'weight', 'neach', 'net']);
    const want = B.parts.slice(1, -1).map((r) => r.slice(0, 10));
    eq(rowsOf(T).filter((r, i) => JSON.stringify(r) !== JSON.stringify(want[i])).slice(0, 2), [], say + ': the parts, line by line; first of the bill ' + JSON.stringify(want.find((r, i) => JSON.stringify(r) !== JSON.stringify(rowsOf(T)[i]))));
    eq(rowsOf(T).length, want.length, say + ': as many parts'); eq(last(T).cells.slice(5), [B.parts.at(-1)[5], '', B.parts.at(-1)[7], '', B.parts.at(-1)[9]], say + ': the totals of the parts');
    const A = make('asm', ['mark', 'mainpart', 'members', 'count', 'each', 'weight', 'neach', 'net']); eq(sorted(rowsOf(A)), sorted(B.assemblies.slice(1)), say + ': the assemblies');
    const R = L.phaseReport(state, c.built, c.marks, c.schedule), RT = L.reportTables(R, dims), P = make('parts', ['count', 'weight', 'net', 'paint'], { group: [{ f: 'phase' }] }), of = new Map(P.items.filter((x) => x.k === 'sub').map((x) => [x.text, x.cells]));
    for (const [i, p] of R.phases.entries()) { if (!p.rows.length) continue; const q = of.get('Subtotal, ' + L.phaseTitle(p)) || [], s = RT.summary[i + 1]; eq(q[0], s[1], say + ': the parts of a phase'); near(Number(q[1]), Number(s[2]), say + ': the weight of a phase', 0.11); near(Number(q[2]), Number(s[3]), say + ': its net weight', 0.11); near(Number(q[3]), Number(s[4]), say + ': its paint', 0.011); }
  }
  const bolts = make('bolts', ['item', 'dia', 'length', 'grade', 'count', 'weight']); eq(sorted(rowsOf(bolts)), sorted(B.bolts.slice(1)), say + ': the bolts, nuts, washers and studs');
  const W = L.weldRows(state, c.built, c.marks), ws = make('welds', ['mark', 'parts', 'kind', 'size', 'length', 'class', 'treatment', 'name', 'weight'], { each: true }); eq(rowsOf(ws).length, W.length, say + ': a line for each weld');
  if (W.length) Ds.withUnits(dims, () => eq(rowsOf(ws).map((r) => r.filter((_, i) => i !== 3 && i !== 4)).slice(0, 400), W.map((r) => ['mark', 'parts', 'kind', 'class', 'treatment', 'name', 'kg'].map((k) => L.cellText(r, k))).slice(0, 400), say + ': the welds'));
  if (W.length) near(ws.items.at(-1).raws[8] ?? 0, W.reduce((s, r) => s + (Number(r.kg) || 0), 0) * (units === 'ftin' ? Ds.LB : 1), say + ': the weld metal', 1e-6);
  const pl = L.plateCutTable(c.built, c.marks, dims), plates = make('plates', ['mark', 'thick', 'material', 'length', 'width', 'shape', 'count', 'aeach', 'each', 'weight']); if (pl.length) { eq(rowsOf(plates).map((r) => r.join('|')), pl.slice(1, -1).map((r) => r.join('|')), say + ': the plates to cut'); eq([last(plates).cells[6], last(plates).cells[9]], [pl.at(-1)[6], pl.at(-1)[9]], say + ': their totals'); } else eq(plates.count, 0, say + ': no plates');
  const C = L.cutListTables(c.nest, dims), stock = make('stock', ['bars', 'pieces', 'length-bought', 'used', 'waste']), bars = make('bars', ['profile', 'bar', 'stock', 'cuts', 'drop', 'keep'], { each: true }), tot = C.summary.at(-1);
  if (c.nest.groups.some((g) => g.bars.length)) { eq(last(stock).cells, [tot[3], String(c.nest.groups.reduce((s, g) => s + g.bars.reduce((a, b) => a + b.cuts.length, 0), 0)), tot[4], tot[5], tot[6]], say + ': the bars to buy'); eq(rowsOf(bars), C.bars.slice(1), say + ': the bars and their cuts'); eq(last(make('cuts', ['mark', 'count'])).cells[1], last(stock).cells[1], say + ': the cuts one by one'); }
  if (c.schedule.rows?.length) { const S = L.scheduleTable(c.schedule.rows), rb = Tb.makeTable(fmt('rebar', ['mark', 'rsize', 'shape', 'a', 'b', 'c', 'count', 'length', 'run', 'each', 'weight', 'role'], { units: { len: 'mm', kg: 'kg' }, each: true }), c); eq(rowsOf(rb).map((r) => r.join('|')), S.slice(1).filter((r) => !r.isTotal).map((r) => r.filter((_, i) => i !== 9 && i !== 10).join('|')), say + ': the concrete bars'); eq(last(rb).cells[10], S.at(-1)[12], say + ': their weight'); }
}
ok(n >= 28 || only, 'on every sample model: ' + n);

// ---- what a format can do ----
const F0 = { units: 'mm' };
if (!only) {
  const c = ctxOf(EXTRA['phases, grades, studs, footings'].make().state), make = (list, cols, more) => Tb.makeTable(fmt(list, cols, more), c), col = (T, i) => rowsOf(T).map((r) => r[i]);
  { // lines alike are one line, and what is not known is said
    const all = make('parts', ['profile', 'count', 'weight']), by = make('parts', ['profile', 'steel', 'count', 'weight']); eq(rowsOf(all).length, 4, 'by section: a line for each'); eq(rowsOf(by).length, 7, 'by section and grade'); eq(last(all).cells.slice(1), last(by).cells.slice(2), 'the same totals either way');
    eq(make('parts', ['profile'], { each: true }).count, c.built.parts.length, 'not put together: a line for each piece'); const mixed = make('parts', ['mark', 'material', 'count']); ok(rowsOf(mixed).some((r) => / /.test(r[1]) || /\//.test(r[1])), 'the material of a mark of two grades is said as the bill says it: ' + col(mixed, 1));
    const st = make('stock', ['profile', 'bars']); ok(st.notes.some((x) => /longer than any stock/.test(x) && x.includes(c.marks.partMark.get(c.built.parts.at(-1).id))), 'a piece no bar is long enough for is said: ' + st.notes);
    const b = make('bolts', ['item', 'count', 'weight']); ok(rowsOf(b).some((r) => /Shear stud \(shop\)/.test(r[0])), 'the studs are in the bolt list');
  }
  { // filters: on the pieces, on the lines, any of them
    const W = (where, more) => make('parts', ['profile', 'type', 'count'], { where, ...more }), sum = (T) => Number(last(T)?.cells[2] || 0);
    eq([sum(W([{ f: 'profile', op: 'starts', v: 'w' }])), sum(W([{ f: 'profile', op: 'is', v: 'w16x26; W12x26' }])), sum(W([{ f: 'profile', op: 'not', v: 'W16x26' }])), sum(W([{ f: 'profile', op: 'has', v: 'x26;zzz' }])), sum(W([{ f: 'finish', op: 'empty' }])), sum(W([{ f: 'finish', op: 'full' }]))], [4, 4, 6, 4, 7, 2], 'texts');
    eq([sum(W([{ f: 'length', op: 'gt', v: 7000 }])), sum(W([{ f: 'length', op: 'ge', v: 7000 }])), sum(W([{ f: 'length', op: 'eq', v: 7000 }])), sum(W([{ f: 'length', op: 'lt', v: 6500 }])), sum(W([{ f: 'length', op: 'ne', v: 7000 }]))], [1, 3, 2, 4, 7], 'lengths, to the millimeter'); eq(sum(W([{ f: 'type', op: 'is', v: 'column' }])), 0, 'a type by its code'); ok(W([{ f: 'type', op: 'is', v: 'column' }]).warns.some((x) => /filters leave nothing/.test(x)), 'and it is said that nothing is left');
    eq(rowsOf(W([{ f: 'count', op: 'ge', v: 3 }])).length, 2, 'a quantity is looked at after lines alike are put together'); eq(rowsOf(W([{ f: 'count', op: 'ge', v: 4 }, { f: 'profile', op: 'is', v: 'W12x26' }], { any: true })).map((r) => r[0]), ['W12x26'], 'any of them, one on a quantity');
    eq(rowsOf(W([{ f: 'profile', op: 'is', v: 'W12x26' }, { f: 'profile', op: 'starts', v: 'HSS' }], { any: true })).length, 2, 'any of two');
  }
  { // groups, subtotals, order
    const T = make('parts', ['mark', 'count', 'weight'], { group: [{ f: 'phase' }, { f: 'profile', desc: true }], sort: [{ c: 'c3', desc: true }] }), g = T.items.filter((x) => x.k === 'group').map((x) => x.level + x.text); eq(g, ['0Phase 1', '1Profile: W16x26', '1Profile: W12x26', '1Profile: L4x4x1/4', '1Profile: HSS6x6x1/4', '0Phase 2', '1Profile: W16x26', '1Profile: HSS6x6x1/4'], 'phases, and in each the sections the other way round');
    const subs = T.items.filter((x) => x.k === 'sub'), top = subs.filter((x) => x.level === 0); near(top.reduce((s, x) => s + x.raws[2], 0), last(T).raws[2], 'the subtotals of the phases are the total', 1e-6); near(subs.filter((x) => x.level === 1).reduce((s, x) => s + x.raws[2], 0), last(T).raws[2], 'and so are those inside them', 1e-6); eq(subs.length, 8, 'one for each group');
    const S = make('parts', ['mark', 'length'], { sort: [{ c: 'c2' }] }), l = S.items.filter((x) => x.k === 'row').map((x) => x.raws[1]); eq(l, [...l].sort((a, b) => a - b), 'in the order of their length'); eq(make('parts', ['no', 'mark'], { group: [{ f: 'phase' }] }).items.filter((x) => x.k === 'row').map((x) => x.cells[0]), make('parts', ['mark'], { group: [{ f: 'phase' }] }).items.filter((x) => x.k === 'row').map((_, i) => String(i + 1)), 'numbered through the whole list'); eq(make('parts', ['mark', 'count'], { totals: false }).items.at(-1).k, 'row', 'no total when it is not wanted');
    const marks = col(make('parts', ['mark'], { sort: [{ c: 'c1' }] }), 0); ok(marks.join() === [...marks].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join(), 'marks by their number: b2 before b10');
  }
  { // units and decimals
    const T = make('parts', ['length', 'weight', 'run', 'paint'], { units: { len: 'ftin', kg: 'lb', area: 'ft2' } }), r = T.items.find((x) => x.k === 'row'), p = c.marks.parts[0]; eq([r.cells[0], T.cols.map((x) => x.head)], [Ds.withUnits({ units: 'ftin' }, () => Ds.lenText(p.length)), ['Length', 'Weight (lb)', 'Total length (ft)', 'Paint area (ft²)']], 'feet and inches, pounds, square feet'); near(r.raws[0], p.length / 25.4, 'and inches for the workbook', 1e-9); eq(T.cols[0].xhead, 'Length (in)', 'which says so');
    const U = make('parts', ['length', { f: 'length', u: 'm', d: 2, label: 'Largo' }, { f: 'weight', u: 't' }, { f: 'weight', d: 0, nu: true }]), q = U.items[0]; eq([q.cells[1], U.cols[1].head, U.cols[2].head, U.cols[3].head], [(q.raws[0] / 1000).toFixed(2), 'Largo (m)', 'Weight (t)', 'Weight'], 'a unit, decimals and a name of its own'); ok(/^\d+$/.test(q.cells[3]), 'no decimals');
  }
  { // computed columns, in the units of the format
    const T = make('parts', ['mark', 'weight', { f: '=', x: '{weight} * 1.05', label: 'With waste', sum: true }, { f: '=', x: 'roundup({run} / 12; 0)' }], { units: { kg: 'lb' } }), r = T.items.filter((x) => x.k === 'row'); ok(r.every((x) => Math.abs(x.raws[2] - x.raws[1] * 1.05) < 1e-9), 'the weight and 5 %'); near(last(T).raws[2], last(T).raws[1] * 1.05, 'with a total', 1e-6); ok(r.every((x) => x.raws[3] === Math.ceil(x.raws[1] === null ? 0 : Math.round(c.marks.parts.find((p) => p.mark === x.cells[0]).length * c.marks.parts.find((p) => p.mark === x.cells[0]).count) / 12000 - 1e-9)), 'rounded up, meters'); eq(last(T).cells[3], '', 'no total unless asked');
    const Z = make('parts', ['mark', { f: '=', x: '{weight} / ({count} - {count})' }]); ok(rowsOf(Z).every((r2) => r2[1] === '') && Z.warns.some((x) => /could not be worked out/.test(x)), 'a division by zero is empty, and said');
  }
  { // a stage and a field this model does not have
    const T = make('asm', ['mark', { f: 'st.galv' }], {}); ok(T.warns.some((x) => /galv/.test(x)) && rowsOf(T).every((r) => r[1] === ''), 'a stage of another model: empty and said'); const N = make('changes', ['piece']); ok(N.notes.some((x) => /Compare/.test(x)) && !N.count, 'no comparison open: said');
  }
  { // production, lots, trucks
    const m = L.sampleModel(), full = () => { const x = ctxOf(m.state), pieces = Se.piecesOf(m.state, x.built, x.marks), revs = Se.revsOf(m.state); return { ...x, pieces, revs, by: new Map(pieces.map((p) => [p.id, p])), prog: Se.progress(m.state, pieces, revs, x.marks) }; };
    let k = full(); const ids = k.pieces.filter((p) => p.mark === 'B1').map((p) => p.id); m.change('d', (tx) => { Se.mark(tx, k, ids.slice(0, 2), ['cut'], { d: '2026-05-04' }); Lo.putLot(tx, { name: 'L1', ids: ids.slice(0, 3) }); Lo.putLot(tx, { name: 'L2', ids: ids.slice(2) }); Ll.putLoad(tx, { name: 'T1', items: [{ id: ids[0], x: 0, y: 0, z: 0 }] }); }); k = full();
    const T = Tb.makeTable(fmt('asm', ['mark', 'stage', 'st.cut', 'lot', 'truck', 'count'], { where: [{ f: 'mark', op: 'is', v: 'B1' }] }), k), r = rowsOf(T); eq(r.reduce((s, x) => s + Number(x[5]), 0), 4, 'the four beams'); eq(r.filter((x) => x[1] === 'Cut' && x[2] === '2026-05-04').reduce((s, x) => s + Number(x[5]), 0), 2, 'two of them cut, with the day'); eq(r.map((x) => x[4]).filter(Boolean), ['T1'], 'one on a truck'); ok(r.some((x) => x[3] === 'L1, L2') && T.notes.some((x) => /more than one lot/.test(x)), 'one in two lots, and it is said');
    const B = Tb.makeTable(fmt('bolts', ['item', 'count'], { group: [{ f: 'truck' }] }), k), sum = B.items.filter((x) => x.k === 'sub').reduce((s, x) => s + x.raws[1], 0); eq(sum, last(B).raws[1], 'every bolt goes with one truck or none'); const J = Tb.makeTable(fmt('bolts', ['item', 'dia', 'length', 'grade', 'count'], { group: [{ f: 'joint' }] }), k); eq(J.items.filter((x) => x.k === 'group').length, new Set(k.built.bolts.map((b) => b.conn)).size, 'bolts joint by joint, two at one place kept apart: ' + J.items[0].text);
    const S = Tb.makeTable(fmt('parts', ['mark', 'count'], { where: [{ f: 'st.cut', op: 'full' }] }), k); ok(S.count > 0 && Number(last(S).cells[1]) < k.built.parts.length, 'the parts of what is cut');
  }
  { // both languages, and back
    const es = { locale: 'es-MX', strings: words('es-MX') }; const was = I.catalog(); I.init(es); const T = make('parts', ['mark', 'type', 'weight'], { group: [{ f: 'phase' }] }); I.init(was); eq([T.cols.map((x) => x.head), rowsOf(T)[0][1], T.items[0].text, last(T).text], [['Marca', 'Tipo', 'Peso (kg)'], 'Viga', 'Fase 1', 'Total'], 'in Spanish');
  }
  for (const loc of ['en', 'es-MX', 'es-ES']) { I.init({ locale: loc, strings: words(loc) }); for (const l of Fi.LISTS) { const names = [...Fi.fieldsOf(l, c.state).keys()].map((k) => Fi.fieldName(l, k, c.state)); ok(new Set(names.map((x) => x.toLowerCase())).size === names.length && !names.some((x) => /^orep|[\[\]{}]/.test(x)), loc + ', ' + l + ': every field has a name of its own: ' + names.filter((x, i) => names.indexOf(x) !== i || /^orep/.test(x))); } for (const s of St.starts()) { const q = Rc.cleanFormat(s); ok(q && !q.left && JSON.stringify(q.fmt) === JSON.stringify(Rc.cleanFormat(q.fmt).fmt), loc + ': the ready format is sound: ' + s.name); if (loc === 'en') { const T = Tb.makeTable(q.fmt, c); ok(!T.warns.some((x) => /formula|has nothing called/.test(x)), s.name + ': ' + T.warns); } } ok(!I.missing().filter((x) => /^orep/.test(x)).length, loc + ': no word missing: ' + I.missing().filter((x) => /^orep/.test(x))); }
  I.init({ strings: words('en') });
}

// ---- every type a piece of a joint can have has its word: the clip angle had none, and the lists said "rep.type.angle" ----
{ const src = ['connections.js', 'conn-brace-ends.js', 'steelstair/stair-joint-kit.js', 'build.js'].map((f) => fs.readFileSync(path.join(APP, f), 'utf8')).join('\n'), used = new Set([...src.matchAll(/ type: '(column|beam|brace|stringer|plate|angle)'/g)].map((m) => m[1]));
  ok(used.has('angle'), 'angles are read from the joints');
  for (const loc of ['en', 'es-MX', 'es-ES']) { const w = words(loc); for (const k of used) ok(!!w['rep.type.' + k], loc + ': word for ' + k); }
}


console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
