#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cad.mjs — the DWG and DXF for an office: the sheets as layouts with the model at true size, compared with the sheets thing by thing (lib/cad-flat.mjs), the background of plans and
 * elevations at their place, and the set of layers. Invented examples only. DOM-free.
 *   node bin/test-detailcraft-cad.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
(await load('i18n.js')).init({ strings: strings('en') });
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), B = await load('title-block.js'), Md = await load('model.js');
const C = await load('cad-sheet.js'), S = await load('cad-set.js'), Bk = await load('cad-back.js'), X = await load('cad-dxf.js'), Ui = await load('cad-ui.js'), { atOneScale } = await load('sheet-context.js'), { DIM_DEFAULTS } = await load('dim-style.js'), { contentHash } = await load('issues.js'), { textWidth } = await load('pdf.js'), Uv = await load('user-views.js'), Cx = await load('sheet-context.js');
const lib = (d, f) => import(pathToFileURL(fs.existsSync(path.join(APP, d, f)) ? path.join(APP, d, f) : path.join(ROOT, 'lib', d, f)).href);
const { writeDwg } = await lib('dwg', 'write.js'), { readDwg } = await lib('dwg', 'read.js'), { readDxfModel } = await lib('dxfread', 'dxf-model.js'), { decodeDxfBytes, unescapeText } = await lib('dxfread', 'dxf-decode.js');
const F = await import(pathToFileURL(path.join(ROOT, 'lib/cad-flat.mjs')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + String(extra).slice(0, 400) : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' not ' + JSON.stringify(b));

const look = (state) => { const b = build(state), k = markParts(b, {}); k.footingMark = markFootings(state.footings, {}); return { state, b, k }; };
const sheetsOf = ({ state, b, k }, o = {}) => [...Dw.drawingSet(state, b, k, { date: '2026-12-21', sections: true, ...o }).sheets, ...Sh.shopSet(b, k, { state, model: 'Example', date: '2026-12-21', ...o }).sheets];
const dwg = (model, version) => { const w = writeDwg(model, { version }), M = readDwg(w.bytes); eq(w.report.notes, [], version + ': nothing left out'); M.blocks.forEach((q) => { q.record ??= q.recordHandle; }); return M; };
const dxf = (model) => { const M = readDxfModel(decodeDxfBytes(X.dxfBytes(X.cadDxf(model))).text); for (const q of M.blocks) for (const e of q.entities) { if (e.value) e.value = unescapeText(e.value); for (const a of e.attribs || []) a.value = unescapeText(a.value); } return M; };
/** A drawing against its sheets: every line, circle, word and slot within 0.002 mm of the paper. */
function same(M, sheets, set, name) {
  const u = set.units === 'in' ? 1 / 25.4 : 1; let n = 0;
  sheets.forEach((s, i) => { const sc = C.scalesOf(s), d = F.diff(F.flatSheet(s, (v) => sc.get(v)?.n || 0), F.flatLayout(M, i, u), 0.002, textWidth); n += d.n; ok(!d.bad, name + ', ' + s.number + ': as the sheet', JSON.stringify(Object.fromEntries(Object.entries(d.r).map(([k, v]) => [k, [v.missing.slice(0, 2), v.extra.slice(0, 2)]])))); });
  ok(n > 40 * sheets.length, name + ': the sheets have things to compare', n);
}
const sample = look(sampleModel().state);

{   // the sheets in the units, layouts and versions there are
  const before = sheetsOf(sample), hashes = before.map((s) => contentHash(s.items));
  for (const [o, units, start] of [[{}, 'mm', 'ncs'], [{ layout: 'stacked', paper: 'A1' }, 'mm', 'dc'], [{ dims: { ...DIM_DEFAULTS, units: 'ftin' }, paper: 'B' }, 'in', 'ncs']]) {
    const sheets = sheetsOf(sample, o), set = { ...S.freshSet(start), units }, r = C.cadModel(sheets, set, { title: 'Example' }), name = units + ' ' + (o.layout || 'standard');
    same(r.model, sheets, set, name);
    same(dwg(r.model, units === 'in' ? 'AC1018' : 'AC1032'), sheets, set, name + ', DWG'); same(dxf(r.model), sheets, set, name + ', DXF');
    const heights = new Set(sheets.flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => i.h))); ok(heights.size > 2, 'words of more than one height');
    ok(r.left.every((q) => q.why === 'two' || q.view === '3d'), 'only the 3D views and those at two scales are not in the model', JSON.stringify(r.left));
  }
  eq(before.map((s) => contentHash(s.items)), hashes, 'the sheets are not changed by it');
  const few = before.filter((x) => /^(GA-01|A-C1|A-B1)$/.test(x.number)), r = C.cadModel(few, S.freshSet(), {}); for (const v of S.CAD_VERSIONS) same(dwg(r.model, v), few, S.freshSet(), v);
}
{   // true size, dimensions, viewports
  const sheets = sheetsOf(sample), r = C.cadModel(sheets, S.freshSet(), {}), model = r.model.blocks[0].entities, dims = model.filter((e) => /^DIMENSION/.test(e.type)), styles = new Map(r.model.tables.dimstyles.map((d) => [d.name, d.vars]));
  const p = r.placed.find((q) => q.sheet === 'GA-01'); eq(p.at, [0, 0], 'the first plan is at the model\'s own coordinates');
  const grids = model.filter((e) => e.type === 'INSERT' && /^DC-GRID-BUBBLE/.test(e.block)).slice(0, 10).map((e) => e.insert); for (const x of [0, 6000, 12000]) ok(grids.some((q) => Math.abs(q.x - x) < 1e-6), 'the bubble of the grid line at ' + x);
  ok(dims.length > 100 && dims.filter((d) => d.text === '').length > 80, 'dimensions that measure by themselves', dims.length);
  for (const d of dims) { const v = styles.get(d.style); ok(v && v.DIMLFAC === 1 && Math.abs(v.DIMTXT * v.DIMSCALE / Number(/^DC-DIM-([\d.]+)/.exec(d.style)[1]) - v.DIMTXT) < 1e-9, 'the style ' + d.style + ' is that of its view'); }
  for (const b of r.model.blocks.filter((q) => /^\*Paper_Space/.test(q.name))) for (const [i, v] of b.entities.filter((e) => e.type === 'VIEWPORT').entries()) if (i) ok(Math.abs(v.viewHeight / v.height - Math.round(v.viewHeight / v.height * 10) / 10) < 1e-6 && v.status & 0x4000, 'a viewport at a scale of its sheet, locked');
  // no viewport shows a thing of another view: how much of the model is in it
  const box = (v) => { const s = v.viewHeight / v.height; return [v.viewCenter.x - v.width * s / 2, v.viewCenter.y - v.viewHeight / 2, v.viewCenter.x + v.width * s / 2, v.viewCenter.y + v.viewHeight / 2]; };
  const all = r.model.blocks.flatMap((b) => (/^\*Paper_Space/.test(b.name) ? b.entities.filter((e) => e.type === 'VIEWPORT').slice(1).map(box) : [])); let hits = 0;
  all.forEach((a, i) => all.slice(i + 1).forEach((q) => { if (a[0] < q[2] && q[0] < a[2] && a[1] < q[3] && q[1] < a[3]) hits++; })); eq(hits, 0, 'what the viewports show is apart');
}
{   // sheets with views at two scales, drawn at one
  const make = () => Dw.drawingSet(sample.state, sample.b, sample.k, { date: '2026-12-21', sections: true }).sheets, sheets = make(), two = Ui.twoScales(sheets), q = Ui.oneScaled(sheets, make);
  ok(two.length && two.length < sheets.length, 'the sample has some', two.map((s) => s.number)); eq(q.redrawn, two.map((s) => s.number), 'those are drawn anew'); eq(Ui.twoScales(q.sheets).length, 0, 'none is left');
  sheets.forEach((s, i) => ok(two.includes(s) ? q.sheets[i] !== s && q.sheets[i].number === s.number : q.sheets[i] === s, s.number + ': the others are the same sheet'));
  const r = C.cadModel(q.sheets, S.freshSet(), {}); ok(r.left.every((x) => x.view === '3d'), 'all the views are in the model'); same(r.model, q.sheets, S.freshSet(), 'one scale');
  eq(make().map((s) => s.hash), sheets.map((s) => s.hash), 'and the drawings are as before after it');
}
{   // a tube's templates, a logo, a title block of the office
  const m = new Md.Model(Md.starterState('Example')); let c, d; m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: 'HSS10.750x0.250', start: [0, 0, 0], end: [0, 0, 6000] }); d = tx.addMember({ type: 'beam', profile: 'HSS6.625x0.250', start: [0, 0, 3000], end: [1500, 0, 3000] }); tx.addCut(d, { kind: 'saddle', end: 'start', d: 273, angle: 90, turn: 90, offset: 0, shift: 0, gap: 0 }); });
  const LOGO = /const LOGO = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'bin/test-detailcraft-title-block.mjs'), 'utf8'))[1], office = { block: B.builtinBlock('generic'), company: 'Example Steel', logo: B.cleanLogo(LOGO), fields: { client: 'Example client' } };
  const sheets = sheetsOf(look(m.state), { office }), tpl = sheets.filter((s) => /:t\d$/.test(s.id)); ok(tpl.length > 0, 'the tube has a template', sheets.map((s) => s.id));
  const r = C.cadModel(sheets, S.freshSet(), {}); same(r.model, sheets, S.freshSet(), 'tubes'); ok(tpl.every((s) => r.placed.some((q) => q.id === s.id && q.n === 1)), 'a template is at 1:1 in the model');
  eq([...r.logos.values()].map((q) => q.name).length, 1, 'one logo file'); const M = dwg(r.model, 'AC1027'); same(M, sheets, S.freshSet(), 'tubes, DWG'); same(dxf(r.model), sheets, S.freshSet(), 'tubes, DXF');
  const weights = new Set(r.model.blocks.flatMap((b) => b.entities.map((e) => e.lineweight ?? -1))); ok([...weights].every((w) => w === -1 || S.WEIGHTS.includes(w)), 'only line weights that a file can hold', [...weights]);
}
{   // layers, colors, plot styles
  const sheets = sheetsOf(sample).slice(0, 3), names = (M) => M.tables.layers.map((l) => l.name), set = S.cleanSet({ ...S.freshSet(), ps: 'named', stb: 'office', layers: { ...S.freshSet().layers, steel: { name: 'ACERO Ñ', color: 5, w: 70, lt: '', plot: false, style: 'Heavy' }, fine: { name: 'acero ñ', color: 1 } } });
  eq(set.stb, 'office.stb', 'the ending of a plot style file'); eq(S.sameNames(set), ['acero ñ'], 'a name used twice is said');
  const r = C.cadModel(sheets, set, {}); for (const [n, M] of [['DWG', dwg(r.model, 'AC1032')], ['DXF', dxf(r.model)]]) { ok(names(M).filter((q) => q.toUpperCase() === 'ACERO Ñ').length === 1, n + ': two kinds with one name are one layer', names(M)); ok(names(M).includes('S-ANNO-DIMS'), n + ': the others have theirs'); }
  const l = r.model.tables.layers.find((q) => q.name === 'ACERO Ñ'); ok(l.color.index === 5 && l.lineweight === 70 && l.plot === false && l.plotStyleName === 'Heavy', 'the look of the first', JSON.stringify(l));
  ok(!C.cadModel(sheets, S.freshSet(), {}).model.tables.layers.some((q) => q.plotStyleName), 'no plot style names in a file plotted by color');
  // what is read is cleaned
  const bad = S.cleanSet({ v: 9, start: 'constructor', units: 'ft', format: '../x', ctb: 7, layers: { steel: { name: '<a>|*', color: 999, w: 33, lt: 'toString', plot: 1 }, cut: { name: '0' }, dims: { name: 'x'.repeat(900) }, __proto__: { name: 'q' } } }), f = S.freshSet();
  eq({ ...bad, layers: 0 }, { ...f, layers: 0 }, 'settings that are not ones are as in a fresh set'); eq(bad.layers.steel.name, 'a', 'signs that a layer cannot have are taken out'); eq([bad.layers.steel.color, bad.layers.steel.w, bad.layers.steel.lt, bad.layers.cut.name, bad.layers.dims.name.length], [7, 35, '', f.layers.cut.name, 120], 'a layer read');
  for (const x of [null, 5, 'a', [], { layers: [] }, { layers: { steel: null } }]) eq(S.cleanSet(x), f, 'nothing of use: a fresh set');
  eq(S.readSetFile(S.setFile(set, 'Example')), set, 'a settings file comes back the same'); for (const t of ['', '{', '{}', 'null', '{"detailcraft":"cad-layers"}', 'x'.repeat(2e5)]) eq(S.readSetFile(t), null, 'not a settings file');
}
{   // the background: every view at its place
  const sheets = Dw.drawingSet(sample.state, sample.b, sample.k, { date: '2026-12-21' }).sheets, r = Bk.backModel(sheets, S.freshSet(), {}); eq([r.views.length, r.skipped], [7, []], 'two plans and five elevations');
  /** Where the points of a view are in the building, through its insert. */
  const world = (M, e) => { const A = Bk.axesOf([e.extrusion.x, e.extrusion.y, e.extrusion.z]), c = Math.cos(e.rotation), s = Math.sin(e.rotation); return M.blocks.find((b) => b.name.toUpperCase() === e.block.toUpperCase()).entities.filter((q) => /^(LINE|LWPOLYLINE)$/.test(q.type) && /METL|MCUT/.test(q.layer)).flatMap((q) => q.vertices || [q.start, q.end]).map((p) => { const x = e.insert.x + p.x * c - p.y * s, y = e.insert.y + p.x * s + p.y * c, z = e.insert.z; return [0, 1, 2].map((i) => A.X[i] * x + A.Y[i] * y + A.N[i] * z); }); };
  for (const [n, M] of [['model', r.model], ['DWG', dwg(r.model, 'AC1032')], ['DXF', dxf(r.model)]]) {
    const ins = M.blocks.find((b) => /^\*model_space$/i.test(b.name)).entities.filter((e) => e.type === 'INSERT'); eq(ins.length, 7, n + ': one insert for each view');
    const at = Object.fromEntries(ins.map((e) => [e.layer, world(M, e)])), flat = (l, i, v) => l.length > 0 && l.every((p) => Math.abs(p[i] - v) < 1e-3);
    ok(flat(at['DC-VIEW-GA-01'], 2, 0) && flat(at['DC-VIEW-GA-02'], 2, 4000), n + ': a plan is at its level'); const ups = Object.entries(at).filter(([k]) => !/GA-0[12]$/.test(k)).map(([, l]) => l);
    ok(ups.filter((l) => flat(l, 1, 0) || flat(l, 1, 7000)).length === 2 && ups.filter((l) => [0, 6000, 12000].some((x) => flat(l, 0, x))).length === 3, n + ': an elevation is in the plane of its grid line');
    ok(ups.every((l) => Math.max(...l.map((p) => p[2])) > 3900 && Math.max(...l.map((p) => p[2])) < 4600 && Math.min(...l.map((p) => p[2])) > -200), n + ': and its heights are the building\'s', JSON.stringify(ups.map((l) => [Math.min(...l.map((p) => p[2])), Math.max(...l.map((p) => p[2]))])));
    const cols = sample.state.members.filter((q) => q.type === 'column').map((q) => q.start); ok(cols.every((c) => at['DC-VIEW-GA-01'].some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 200)), n + ': steel at each column');
  }
  const f = Bk.backModel(sheets, { ...S.freshSet(), elev: 'flat', units: 'in' }, {}), ins = f.model.blocks[0].entities; ok(ins.length === 2 && ins.every((e) => Math.abs(e.insert.z) < 1e-9), 'flat: the plans, at height 0');
  const l = S.freshSet(); l.layers.steel.name = 'DC-VIEW-GA-01'; const q = Bk.backModel([...sheets, sheets[0]], l, {}).model.tables.layers.map((x) => x.name.toUpperCase()); eq(q.length, new Set(q).size, 'each layer once, whatever the names');
}
{   // names of layers with letters that Windows-1252 does not have
  const set = S.freshSet(); set.layers.cut.name = 'СЕЧ'; set.layers.hole.name = 'БОЛ'; set.layers.dims.name = '标注'; set.ps = 'named'; set.layers.cut.style = 'Толстая';
  const sheets = sheetsOf(sample).filter((s) => /^(GA-0[12]|A-B1)$/.test(s.number)).map((s, i) => (i ? s : { ...s, number: 'План-1' })), r = C.cadModel(sheets, set, {}), text = X.cadDxf(r.model), bytes = X.dxfBytes(text), M = readDxfModel(decodeDxfBytes(bytes).text);
  ok(![...text].some((c) => c.codePointAt(0) > 255 && !'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'.includes(c)), 'every letter of a DXF is one its code page has');
  const lines = text.split('\r\n'), names = (code, from = 0) => new Set(lines.filter((_, i) => i % 2 && i > from && lines[i - 1].trim() === code).map((s) => unescapeText(s))), in8 = names('8'); for (const n of ['СЕЧ', 'БОЛ', '标注']) ok(in8.has(n), 'the layer ' + n + ' keeps its name', [...in8]);
  const table = new Set(M.tables.layers.map((l) => unescapeText(l.name))); ok([...in8].every((n) => n === '0' || table.has(n)), 'every layer that is used is in the table', [...in8].filter((n) => !table.has(n)));
  ok(names('3').has('Толстая') && names('3').has('План-1') && names('1').has('План-1'), 'names of a plot style and of a layout too'); same(dxf(r.model), sheets, set, 'other letters, DXF'); eq(dwg(r.model, 'AC1032').tables.layers.filter((l) => /СЕЧ|БОЛ|标注/.test(l.name)).length, 3, 'and in the DWG');
  const b = Bk.backModel(Dw.drawingSet(sample.state, sample.b, sample.k, { date: '2026-12-21' }).sheets.slice(0, 1).map((s) => ({ ...s, number: 'План-1' })), set, {}); ok(readDxfModel(decodeDxfBytes(X.dxfBytes(X.cadDxf(b.model))).text).tables.layers.some((l) => unescapeText(l.name) === 'DC-VIEW-План-1'), 'the layer of a view of the background');
}
{   // grids that are not square to the sheet, places off the grid: their spacings are dimensions
  const row = (l, a) => l.map((label, i) => ({ label, at: a[i] })), m = new Md.Model(sampleModel().state);
  m.change('g', (tx) => { tx.putGrid({ name: 'W', kind: 'rect', at: [20000, 5000], turn: 30, cross: 75, x: row(['11', '12', '13'], [0, 6000, 12000]), y: row(['P', 'Q'], [0, 8000]) }); tx.putGrid({ name: 'R', kind: 'radial', at: [-20000, 0], turn: 0, x: row(['R1', 'R2', 'R3', 'R4'], [0, 90, 180, 270]), y: row(['T', 'U'], [3000, 6000]) }); tx.addMember({ type: 'beam', profile: 'W10x12', start: [1500, 1500, 4000], end: [4700, 1500, 4000] }); });
  for (const dims of [null, { ...DIM_DEFAULTS, units: 'ftin' }]) {
    const W = look(m.state), sheets = Dw.drawingSet(W.state, W.b, W.k, { date: '2026-12-21', ...(dims ? { dims } : {}) }).sheets.filter((s) => ['plan', 'elevation', 'anchor'].includes(s.kind)), r = C.cadModel(sheets, S.freshSet(), {}), name = dims ? 'turned grids, feet' : 'turned grids';
    const D3 = dxf(r.model); same(r.model, sheets, S.freshSet(), name); same(D3, sheets, S.freshSet(), name + ', DXF'); same(dwg(r.model, 'AC1032'), sheets, S.freshSet(), name + ', DWG');
    const on = r.model.blocks[0].entities.filter((e) => e.type === 'DIMENSION'), turned = on.filter((d) => Math.abs(Math.sin(2 * d.angle)) > 0.1), k = dims ? 25.4 : 1, got = turned.map((d) => Math.round(d.measurement * k)); for (const v of [6000, 12000, 8000]) ok(got.includes(v), name + ': the spacing ' + v + ' is a dimension', got);
    ok(turned.every((d) => d.text === ''), name + ': their figures are what they measure', turned.map((d) => d.text));
    for (const e of [...turned, ...D3.blocks[0].entities.filter((q) => /^DIMENSION/.test(q.type) && Math.abs(Math.sin(2 * q.angle)) > 0.1)]) {   // drawn anew by a program: from the points it has, square to its line
      const w = [Math.cos(e.angle), Math.sin(e.angle)], x = [e.xline2.x - e.xline1.x, e.xline2.y - e.xline1.y], o = e.angle + Math.PI / 2, u = [Math.cos(o), Math.sin(o)], to = (p) => { const n = [-w[1], w[0]], t = ((e.defPoint.x - p.x) * n[0] + (e.defPoint.y - p.y) * n[1]) / (u[0] * n[0] + u[1] * n[1]); return [p.x + t * u[0], p.y + t * u[1]]; }, z = to(e.xline2);
      ok(Math.abs(Math.abs(x[0] * w[0] + x[1] * w[1]) - e.measurement * k) < 0.6, name + ': its points are as far apart as it says', [e.measurement, x]); ok(Math.hypot(z[0] - e.defPoint.x, z[1] - e.defPoint.y) < 0.6, name + ': and its line ends where it is drawn', [z, e.defPoint]); ok(!e.obliqueAngle, name + ': with no angle that programs read in two ways');
    }
    const bad = r.model.blocks[0].entities.filter((e) => e.type === 'TEXT' && e.layer !== 'S-ANNO-DIMS' && /^(R )?[\d'"\- /]+°?$/.test(e.value)); eq(bad.map((e) => [e.value, e.layer]), [], name + ': no figure outside the layer of the dimensions');
    const b = Bk.backModel(sheets, S.freshSet(), {}), ga = b.model.blocks.find((q) => q.name === 'DC-VIEW-GA-01'), far = ga.entities.filter((e) => e.type === 'LINE' && /DETL-FINE|MCUT|METL/.test(e.layer)); ok(far.every((e) => e.start.x > -1000 && e.start.x < 13000), name + ': nothing of a dimension in the background', far.filter((e) => e.start.x > 13000 || e.start.x < -1000).length);
    ok(!b.model.blocks.some((q) => q.entities.some((e) => e.layer === 'S-ANNO-DIMS')), name + ': nor its layer');
  }
}
{   // the marks of sections and details
  const m = new Md.Model(sampleModel().state), plan = () => { const W = look(m.state); return [W, Dw.drawingSet(W.state, W.b, W.k, { date: '2026-12-21', places: true }).sheets.find((s) => s.id === 'plan:Level 2')]; }, [W, p] = plan(), v = p.views[0], at = (x, y) => [v.box.x0 + (v.box.x1 - v.box.x0) * x, v.box.y0 + (v.box.y1 - v.box.y0) * y], c = { state: m.state, built: W.b, marks: W.k, recs: Cx.recordsOf(m.state, W.k), kit: Dw.KIT };
  const recs = [Uv.newSection(p, 'plan', [at(0.3, 1.02), at(0.3, -0.02)], 1, { name: 'B', depth: 1000, on: 'views:1' }, c), Uv.newDetail(p, 'plan', at(0.5, 0.95), 6, { name: '1', on: 'views:1' }, c)]; m.change('v', (tx) => recs.forEach((r) => tx.setSheetRecord('userViews', r)));
  const [, q] = plan(), before = Bk.backModel([p], S.freshSet(), {}), after = Bk.backModel([q], S.freshSet(), {}), count = (b) => b.model.blocks.find((x) => x.name === 'DC-VIEW-GA-02').entities.length; ok(q.items.length > p.items.length + 8, 'the plan has the marks'); eq(count(after), count(before), 'the background is as without them');
  const r = C.cadModel([q], S.freshSet(), {}), own = r.model.blocks[0].entities.filter((e) => e.layer === 'S-ANNO-SECT'); ok(own.some((e) => e.value === 'B') && own.some((e) => e.value === '1') && own.some((e) => e.lineweight === 50), 'in the layouts they have a layer of their own', own.map((e) => e.type)); same(r.model, [q], S.freshSet(), 'marks of sections');
  const A = C.cadModel(sheetsOf(sample).filter((s) => /^A-/.test(s.number)), S.freshSet(), {}).model.blocks[0].entities.filter((e) => e.layer === 'S-ANNO-SECT'); ok(A.some((e) => e.value === 'A') && A.some((e) => e.type === 'HATCH'), 'also those of an assembly');
}
{   // the title blocks: what each says as attributes, one block for those with the same lines
  const attrs = (M, i) => { const e = F.papersOf(M)[i].block.entities.find((q) => q.type === 'INSERT' && /^DC-TITLE/i.test(q.block)); return { block: e.block, ...Object.fromEntries(e.attribs.map((a) => [a.tag, a.value])) }; }, ptb = { use: true, project: 'Example yard', client: 'Example client', drawnBy: 'E. Drafter', revision: '1', labels: { client: 'Client', drawn_by: 'Drawn by' } };
  const m = new Md.Model(sampleModel().state), W0 = look(m.state), first = Dw.drawingSet(W0.state, W0.b, W0.k, { date: '2026-12-21' }).sheets;
  for (const o of [{}, { block: 'side' }, { office: { block: B.builtinBlock('generic'), company: 'Example Steel', fields: { client: 'Example client', project: 'Example yard', drawn: 'E. Drafter' } } }]) {
    const { state, b, k } = sample, ga = Dw.drawingSet(state, b, k, { date: '2026-12-21', titleBlock: ptb, ...o }).sheets, parts = Sh.shopSet(b, k, { state, model: 'Example', date: '2026-12-21', ...o }).sheets, sheets = [...ga, ...parts], r = C.cadModel(sheets, S.freshSet(), {}), name = o.office ? 'office block' : o.block || 'corner block';
    same(r.model, sheets, S.freshSet(), name);
    for (const [n, M] of [['model', r.model], ['DWG', dwg(r.model, 'AC1032')], ['DXF', dxf(r.model)]]) {
      const all = sheets.map((_, i) => attrs(M, i)), blocks = new Set(all.slice(0, ga.length).map((a) => a.block)), of = new Set(all.slice(ga.length).map((a) => a.block));
      ok(all.slice(0, ga.length).every((a, i) => a.NUMBER === ga[i].number && a.REV === '1' && a.PROJECT === 'Example yard' && a.CLIENT === 'Example client' && a.DRAWN === 'E. Drafter' && a.SCALE === ga[i].scale && a.DATE === '2026-12-21' && a.SHEET), name + ', ' + n + ': number, revision, project, client and drawn by are attributes', JSON.stringify(all[0]));
      ok(all.slice(ga.length).every((a, i) => a.NUMBER === parts[i].mark && /^\d/.test(a.LENGTH) && a.PROFILE && a.MATERIAL && a.QUANTITY === String(parts[i].count || 1)), name + ', ' + n + ': of a part too', JSON.stringify(all.at(-1)));
      ok(blocks.size === 1 && of.size === 1, name + ', ' + n + ': one block for the drawings and one for the parts', JSON.stringify([[...blocks], [...of]]));
    }
  }
  const log = first.flatMap((s, i) => ['A', 'B'].slice(0, i % 2 + 1).map((rev, j) => ({ id: 'i' + i + rev, sheet: s.id, rev, date: '2026-12-2' + j, note: j ? 'Holes moved' : 'For approval', hash: s.hash, parts: {} }))), state = { ...sample.state, issues: log }, sheets = Dw.drawingSet(state, sample.b, sample.k, { date: '2026-12-22' }).sheets, r = C.cadModel(sheets, S.freshSet(), {}), all = sheets.map((_, i) => attrs(r.model, i));
  same(r.model, sheets, S.freshSet(), 'issued sheets'); ok(all.every((a, i) => a.REV === 'AB'[i % 2] && a.REV1 === 'AB'[i % 2] && a.REV1_NOTE === ['For approval', 'Holes moved'][i % 2] && (i % 2 ? a.REV2 === 'A' : !a.REV2)), 'the table of revisions', JSON.stringify(all.slice(0, 2))); eq(new Set(all.map((a) => a.block)).size, 2, 'a block for each number of rows');
}
{   // sheets drawn anew when the model has changed since the window drew the others
  const m = new Md.Model(sampleModel().state), make = () => { const W = look(m.state); return Dw.drawingSet(W.state, W.b, W.k, { date: '2026-12-21' }).sheets; }, shown = make(), v0 = m.version, src = { sheets: () => shown, at: () => shown.findIndex((s) => /^A-B/.test(s.number)), remake: make, fresh: () => m.version === v0 };
  const said = (l) => l.map((s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('|')).join('|'), was = Ui.sheetsFor(src, { fix: true }); ok(was.redrawn.length && !was.changed && was.sheets.some((s) => shown.includes(s)), 'no change: only those with two scales are drawn anew');
  m.change('p', (tx) => { for (const q of m.state.members) if (q.type === 'beam') tx.updateMember(q.id, { profile: 'W21x50' }); });
  const now = Ui.sheetsFor(src, { fix: true }), words = said(now.sheets); ok(now.changed && /W21x50/i.test(words) && !/W16x26/i.test(words), 'a file has sheets of one state of the model'); ok(!Ui.sheetsFor(src).changed && Ui.sheetsFor(src).sheets === shown, 'without it, those of the window');
  const one = Ui.sheetsFor(src, { one: true, fix: true }); eq([one.sheets.length, one.sheets[0]?.id, one.changed], [1, shown[src.at()].id, true], 'also one alone');
  m.change('d', (tx) => tx.removeMembers ? tx.removeMembers(m.state.members.map((q) => q.id)) : m.state.members.slice().forEach((q) => tx.removeMember(q.id))); ok(Ui.sheetsFor(src, { one: true, fix: true }).gone, 'one that is no more is said');
}
{   // the words of the window, in the three languages
  const en = Object.keys(strings('en')).filter((k) => k.startsWith('cad.')); ok(en.length > 80, 'the window has words'); for (const k of S.KINDS) ok(en.includes('cad.kind.' + k.id), 'a word for ' + k.id); for (const k of Object.keys(S.LINETYPES)) if (k) ok(en.includes('cad.lt.' + k), 'a word for ' + k);
  for (const l of ['es-MX', 'es-ES']) { const s = strings(l); ok(en.every((k) => s[k]), l + ' has them all', en.filter((k) => !s[k])); }
}
ok(!!atOneScale, 'loaded');
console.log(`cad: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
