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
const C = await load('cad-sheet.js'), S = await load('cad-set.js'), Bk = await load('cad-back.js'), X = await load('cad-dxf.js'), Ui = await load('cad-ui.js'), { atOneScale } = await load('sheet-context.js'), { DIM_DEFAULTS } = await load('dim-style.js'), { contentHash } = await load('issues.js');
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
  sheets.forEach((s, i) => { const sc = C.scalesOf(s), d = F.diff(F.flatSheet(s, (v) => sc.get(v)?.n || 0), F.flatLayout(M, i, u)); n += d.n; ok(!d.bad, name + ', ' + s.number + ': as the sheet', JSON.stringify(Object.fromEntries(Object.entries(d.r).map(([k, v]) => [k, [v.missing.slice(0, 2), v.extra.slice(0, 2)]])))); });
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
{   // the words of the window, in the three languages
  const en = Object.keys(strings('en')).filter((k) => k.startsWith('cad.')); ok(en.length > 80, 'the window has words'); for (const k of S.KINDS) ok(en.includes('cad.kind.' + k.id), 'a word for ' + k.id); for (const k of Object.keys(S.LINETYPES)) if (k) ok(en.includes('cad.lt.' + k), 'a word for ' + k);
  for (const l of ['es-MX', 'es-ES']) { const s = strings(l); ok(en.every((k) => s[k]), l + ' has them all', en.filter((k) => !s[k])); }
}
ok(!!atOneScale, 'loaded');
console.log(`cad: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
