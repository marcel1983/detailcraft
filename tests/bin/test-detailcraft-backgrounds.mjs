#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-backgrounds.mjs — drawings somebody else made, laid under the model: the readers against each other (the same drawing as DWG and DXF), against the files this
 * program writes in the six DWG versions, and against made-up files of every kind; damaged and hostile files; where a point of the drawing comes in the model; the snaps; two revisions
 * compared; grid lines and members from lines; the model that carries them (save, open, undo, live, the older copy); 100,000 lines in time. Made-up examples and the repository's samples
 * only. DOM-free.   node bin/test-detailcraft-backgrounds.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js'); I18n.init({ strings: strings('en') }); const { t, has } = I18n;
const F = await load('ref-flat.js'), R = await load('ref-read.js'), C = await load('ref-rec.js'), S = await load('ref-state.js'), { RefIndex, crossOf } = await load('ref-index.js'), D = await load('ref-diff.js'), K = await load('ref-make.js'), Md = await load('model.js');
const { textToBinaryDxf } = await load('dxfread/dxf-binary.js'), { readDxfModel } = await load('dxfread/dxf-model.js'), { writeDwg, VERSIONS } = await load('dwg/write.js'), O = await load('dwgout.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, `${JSON.stringify(a)?.slice(0, 300)} vs ${JSON.stringify(b)?.slice(0, 300)}`);
const enc = (s) => new TextEncoder().encode(s), refused = (f) => { try { f(); return ''; } catch (e) { return e.key || 'thrown ' + e.message; } };
const rows = (f) => { const o = []; for (let i = 0; i < f.n; i++) { const q = [...f.xy.subarray(4 * i, 4 * i + 4)].map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4)); o.push(q.join() + ' ' + f.layers[f.lay[i]].name + ' ' + f.rgb[i]); } return o.sort(); };
/** A DXF from [code, value] pairs of its entities (and of its blocks, tables, header). */
const dxf = ({ ents = [], blocks = [], tables = [], header = [], ver = 'AC1015' }) => { const g = [[0, 'SECTION'], [2, 'HEADER'], [9, '$ACADVER'], [1, ver], ...header, [0, 'ENDSEC'], [0, 'SECTION'], [2, 'TABLES'], ...tables, [0, 'ENDSEC'], [0, 'SECTION'], [2, 'BLOCKS'], ...blocks, [0, 'ENDSEC'], [0, 'SECTION'], [2, 'ENTITIES'], ...ents, [0, 'ENDSEC'], [0, 'EOF']]; return g.map(([c, v]) => c + '\n' + v).join('\n') + '\n'; };
const line = (x1, y1, x2, y2, l = '0', more = []) => [[0, 'LINE'], [8, l], ...more, [10, x1], [20, y1], [30, 0], [11, x2], [21, y2], [31, 0]];
const text = (s, x, y, h = 200, l = '0', more = []) => [[0, 'TEXT'], [8, l], [10, x], [20, y], [30, 0], [40, h], [1, s], ...more];
const layers = (...ls) => [[0, 'TABLE'], [2, 'LAYER'], [70, ls.length], ...ls.flatMap(([n, c = 7, f = 0]) => [[0, 'LAYER'], [2, n], [70, f], [62, c], [6, 'CONTINUOUS']]), [0, 'ENDTAB']];
const read = (o, opts) => R.readDrawing(enc(typeof o === 'string' ? o : dxf(o)), opts), mm = [[9, '$INSUNITS'], [70, 4]];
const FIX = [path.join(ROOT, 'fixtures'), path.join(ROOT, 'tests/fixtures'), path.join(ROOT, '../fixtures')].find((p) => fs.existsSync(path.join(p, 'dwg'))), fix = (f) => new Uint8Array(fs.readFileSync(path.join(FIX, f)));

// ---- the copied readers are the ones of the library folder
for (const [a, b] of [['dwg', 'dwg'], ['dxfread', 'dxfread']]) { const d = path.join(ROOT, 'lib', b); if (fs.existsSync(d)) for (const f of fs.readdirSync(path.join(APP, a))) if (f.endsWith('.js') && fs.existsSync(path.join(d, f))) ok(fs.readFileSync(path.join(APP, a, f), 'utf8') === fs.readFileSync(path.join(d, f), 'utf8'), `${a}/${f} is the library's copy`); }

// ---- the same drawing as DWG and as DXF gives the same lines
if (FIX) for (const f of ['dwg/kitchen-equipment', 'dwg/df1-ocs-blocks', 'dwg/base-plan', 'cad/geometry-measure', 'cad/block-array', 'cad/kitchen-count', 'cad/no-units', 'showcase/cadcraft-pid-plant', 'showcase/cadcraft-sample-house', 'showcase/cadcraft-sample-asbuilt']) {
  const a = R.readDrawing(fix(f + '.dxf'));
  for (const v of ['.dwg', '-r2000.dwg']) if (fs.existsSync(path.join(FIX, f + v))) {
    const b = R.readDrawing(fix(f + v)), ra = rows(a), rb = rows(b); let off = 0; for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) off++;
    ok(ra.length === rb.length && off <= ra.length * 0.002, `${f}${v}: the same lines as its DXF`, `${ra.length} / ${rb.length}, ${off} not alike`);
    ok(a.texts.length === b.texts.length && a.texts.every((x, i) => x.s === b.texts[i].s && Math.hypot(x.x - b.texts[i].x, x.y - b.texts[i].y) < 1e-3), `${f}${v}: the same words at the same places`);
    ok(a.unitMm === b.unitMm && a.layers.filter((l) => l.off).length === b.layers.filter((l) => l.off).length, `${f}${v}: the same unit and layers`);
  }
} else ok(false, 'the samples are there');

// ---- the files this program writes: a plan of the sample, in the six versions and as DXF
{
  const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js');
  const st = sampleModel().state, b = build(st), k = markParts(b, {}); k.footingMark = markFootings(st.footings, {});
  const plan = Dw.drawingSet(st, b, k, { date: '2026-12-21' }).sheets?.[1] || Dw.drawingSet(st, b, k, { date: '2026-12-21' })[1], M = O.sheetModel(plan, { title: 'Example' }), d = R.readDrawing(enc(O.sheetDxf(plan, { title: 'Example' }).text)), rd = rows(d);
  ok(d.n > 100 && d.texts.length > 20 && d.unitMm === null, 'a sheet of ours as DXF is read (it does not say its unit: the person is asked)', d.n);
  for (const v of Object.keys(VERSIONS)) { const w = R.readDrawing(writeDwg(M, { version: v }).bytes), rw = rows(w); let off = 0; for (let i = 0; i < rd.length; i++) if (rd[i] !== rw[i]) off++; ok(w.cad === R.DWG_YEARS[v] && rw.length === rd.length && off <= rd.length * 0.002, `and as DWG ${R.DWG_YEARS[v]}`, `${rw.length} / ${rd.length}, ${off}`); eq(w.texts.map((x) => x.s).sort(), d.texts.map((x) => x.s).sort(), 'with its words'); }
  const bytes = writeDwg(M, { version: 'AC1018' }).bytes, cut = bytes.slice(0, bytes.length >> 1); ok(['dwg', 'dwg-part'].includes(refused(() => R.readDrawing(cut))), 'a DWG cut in half is refused');
  let quiet = 0, tried = 0; for (const v of ['AC1015', 'AC1018', 'AC1032']) { const good = writeDwg(M, { version: v }).bytes, full = rows(R.readDrawing(good)).length; for (let q = 0; q < 12; q++) { const x = good.slice(); for (let i = 0; i < 40; i++) x[Math.floor(x.length * (0.1 + 0.07 * q)) + i] ^= 0xa5; tried++; try { const g = R.readDrawing(x); if (g.n < full) quiet++; } catch (e) { if (!e.key) quiet++; } } }
  ok(quiet === 0, `a DWG with damaged bytes is refused, or read whole: never with lines missing`, `${quiet} of ${tried}`);
}

// ---- kinds of files
eq(['AC1032xx', 'AC1009', '%PDF-1.7', '\ufeff0\nSECTION\n', '  0\r\nSECTION\r\n', '999\nmade by hand\n0\nSECTION\n', 'PK\u0003\u0004', '{}'].map((s) => R.kindOf(enc(s))), ['dwg', 'dwg', 'pdf', 'dxf', 'dxf', 'dxf', '', ''], 'what a file is, by what is in it');
{
  const T = dxf({ ents: [...line(0, 0, 6000, 0), ...text('A', 0, 0)], header: mm }), b = R.readDrawing(textToBinaryDxf(T)); ok(b.n === 1 && b.texts.length === 1 && b.xy[2] === 6000, 'a binary DXF');
  eq(refused(() => R.readDrawing(enc(T.slice(0, T.length - 40)))), 'cut', 'a DXF without its end is refused'); eq(refused(() => R.readDrawing(enc('hello'))), 'kind', 'something else is refused'); eq(refused(() => R.readDrawing(new Uint8Array(0))), 'empty', 'an empty file');
  for (const v of ['AC1009', 'AC1012', 'AC1014', 'AC1006', 'AC1040']) eq(refused(() => R.readDrawing(enc(v + '\0'.repeat(200)))), 'dwg-version', `a DWG ${v} is refused by its version`);
  // R12: no handles, no subclasses, POLYLINE with VERTEX
  const old = read({ ver: 'AC1009', ents: [[0, 'POLYLINE'], [8, 'W'], [66, 1], [70, 1], ...[[0, 0], [100, 0], [100, 50]].flatMap(([x, y]) => [[0, 'VERTEX'], [8, 'W'], [10, x], [20, y]]), [0, 'SEQEND'], ...line(0, 0, 10, 10)] }); ok(old.n === 4 && old.unitMm === null, 'an R12 DXF: a closed polyline and a line, and no unit made up', old.n);
}

// ---- geometry
{
  const f = read({ header: mm, ents: [[0, 'ARC'], [8, '0'], [10, 100], [20, 0], [40, 50], [50, 0], [51, 90], [0, 'LWPOLYLINE'], [8, '0'], [90, 2], [70, 0], [10, 0], [20, 0], [42, 1], [10, 200], [20, 0]] });
  let bad = 0; for (let i = 0; i < f.n; i++) { const [x, y] = f.xy.subarray(4 * i); const a = Math.abs(Math.hypot(x - 100, y) - 50), b = Math.abs(Math.hypot(x - 100, y) - 100); if (Math.min(a, b) > 1e-6) bad++; } ok(!bad && f.n === 12 + 24, 'an arc and a bulge lie on their circles', bad + ' ' + f.n); ok(Math.min(...f.xy) < -99, 'a positive bulge goes to the right of the line (below)');
  const m = read({ ents: [[0, 'CIRCLE'], [8, '0'], [10, 10], [20, 5], [40, 1], [210, 0], [220, 0], [230, -1]] }); near((m.box[0] + m.box[2]) / 2, -10, 'a circle seen from behind is mirrored');
  // a block turned, scaled, twice inside, on layer 0 → takes the layer of its insert; ByBlock color
  const blocks = [[0, 'BLOCK'], [8, '0'], [2, 'IN'], [70, 0], [10, 1], [20, 0], [30, 0], ...line(1, 0, 2, 0, '0', [[62, 0]]), [0, 'ENDBLK'], [0, 'BLOCK'], [8, '0'], [2, 'OUT'], [70, 0], [10, 0], [20, 0], [30, 0], [0, 'INSERT'], [8, '0'], [2, 'IN'], [62, 0], [10, 10], [20, 0], [30, 0], [0, 'ENDBLK']];
  const b = read({ tables: layers(['0'], ['S', 3], ['HID', 1, 1], ['OFF', -5]), blocks, ents: [[0, 'INSERT'], [8, 'S'], [62, 1], [2, 'OUT'], [10, 100], [20, 100], [30, 0], [41, 2], [42, 2], [43, 2], [50, 90], [0, 'INSERT'], [8, 'HID'], [2, 'OUT'], [10, 0], [20, 0], [30, 0], ...line(0, 0, 5, 5, 'OFF')] });
  eq([...b.xy.subarray(0, 4)].map((v) => Math.round(v * 1e6) / 1e6 + 0), [100, 120, 100, 122], 'a block in a block, turned and scaled'); ok(b.layers[b.lay[0]].name === 'S' && b.rgb[0] === 0xff0000, 'its lines on layer 0 are on the layer of the insert, in its color');
  ok(b.layers.find((l) => l.name === 'HID').off && b.layers.find((l) => l.name === 'OFF').off && !b.layers.find((l) => l.name === 'S').off, 'a frozen layer and one switched off begin hidden'); ok(b.layers[b.lay[1]].name === 'HID', 'and a block on a frozen layer is hidden whole');
  const loop = [[0, 'BLOCK'], [2, 'X'], [70, 0], [10, 0], [20, 0], [0, 'INSERT'], [2, 'X'], [10, 1], [20, 0], [0, 'ENDBLK']]; eq(refused(() => read({ blocks: loop, ents: [[0, 'INSERT'], [2, 'X'], [10, 0], [20, 0]] })), 'depth', 'a block that has itself in it is refused');
  const bomb = []; for (let i = 0; i < 12; i++) bomb.push([0, 'BLOCK'], [2, 'B' + i], [70, 0], [10, 0], [20, 0], ...(i ? Array.from({ length: 10 }, (_, q) => [[0, 'INSERT'], [2, 'B' + (i - 1)], [10, q], [20, 0]]).flat() : line(0, 0, 1, 1)), [0, 'ENDBLK']); eq(refused(() => read({ blocks: bomb, ents: [[0, 'INSERT'], [2, 'B11'], [10, 0], [20, 0]] })), 'lines', 'blocks that multiply without end are refused');
  eq(refused(() => read({ blocks, ents: [[0, 'INSERT'], [2, 'IN'], [10, 0], [20, 0], [70, 30000], [71, 30000], [44, 1], [45, 1]] })), 'lines', 'and an array of 900 million');
  const n = read({ ents: [...line(1e300, 0, 1e301, 1), ...line(NaN, 0, 4, 4), ...line(0, 0, 9, 9), [0, '3DSOLID'], [8, '0'], [0, 'HELIX'], [8, '0'], [0, 'INSERT'], [8, '0'], [2, 'NOWHERE'], [10, 0], [20, 0]] }); ok(n.notes.some((x) => x.key === 'broken') && n.notes.some((x) => x.key === 'kind' && x.what === '3DSOLID') && n.notes.some((x) => x.key === 'kind' && x.what === 'HELIX') && n.notes.some((x) => x.key === 'noblock' && x.what === 'NOWHERE'), 'what is not shown is named', JSON.stringify(n.notes));
  for (const x of new Set([...n.notes, ...f.notes].map((q) => q.key))) ok(has('bg.note.' + x), 'and there are words for ' + x);
  const w = read({ ents: [...text('%%c20 {x} \\P%%d', 0, 0), [0, 'MTEXT'], [8, '0'], [10, 0], [20, 1000], [40, 100], [41, 0], [71, 1], [1, '{\\fArial|b0;W16x26}\\PLINE \\H2x;two \\S1/2; \\U+00B0']] }); eq(w.texts.map((x) => x.s), ['\u00d820 {x} \\P\u00b0', 'W16x26', 'LINE two 1/2 \u00b0'], 'the codes in the words are read');
  near(w.texts[1].y, 900, 'MTEXT hangs from its top'); const c = read({ ents: text('A', 5, 5, 100, '0', [[72, 1], [73, 2], [11, 500], [21, 500], [31, 0]]) }).texts[0]; near(c.y, 450, 'a centered word: its middle at its point'); ok(c.x < 480 && c.x > 440, 'on both sides', c.x);
  const x = read({ ents: [...line(0, 0, 100, 0), ...line(0, 100, 100, 100), [0, 'XLINE'], [8, '0'], [10, 50], [20, 50], [30, 0], [11, 0], [21, 1], [31, 0]] }); ok(x.n === 3 && x.xy[8] === 50 && x.xy[9] < 0 && x.xy[11] > 100, 'a line without end goes past the drawing and stops');
  const pr = read({ header: mm, tables: layers(['0']), ents: line(0, 0, 1, 1) }, {}); ok(pr.unitMm === 1 && read({ header: [[9, '$INSUNITS'], [70, 1]], ents: line(0, 0, 1, 1) }).unitMm === 25.4 && read({ header: [[9, '$INSUNITS'], [70, 0]], ents: line(0, 0, 1, 1) }).unitMm === null, 'the unit the file says, or none');
  ok(read({ ents: [...line(0, 0, 1, 1), ...Array.from({ length: 200 }, (_, i) => line(i, 0, i, 100)).flat(), ...line(0, 0, 1e7, 1e7)] }).main[2] < 400, 'a stray line far away does not make the drawing small');
}

// ---- where it lies
{
  const base = { name: 'a.dxf', kind: 'dxf', mark: C.refMark(enc('x')), hash: '', plane: C.planeOfLevel(4000), bx: 1000, by: 2000, x: 6000, y: 0, rot: 0, k: 25.4, opacity: 0.6 }, r = C.cleanBackground(base); ok(!!r, 'a record');
  eq(C.place(r).at([1000, 2000]), [6000, 0, 4000], 'the base point lies where it is said'); eq(C.place(r).at([1001, 2000]), [6025.4, 0, 4000], 'at its scale');
  const q = { ...r, ...C.turnedAbout(r, [6000, 0], 90) }; eq(C.place(q).at([1001, 2000]).map((v) => +v.toFixed(9)), [6000, 25.4, 4000], 'turned'); const bk = C.place(q).back([6000, 25.4, 4000]); near(bk[0], 1001, 'and back'); near(bk[1], 2000, 'and back');
  const s = { ...r, ...C.scaledAbout(r, [0, 0], 2) }; near(C.place(s).at([1000, 2000])[0], 12000, 'scaled about a point'); near(s.k, 50.8, 'its scale');
  const al = { ...r, ...C.linedUp(r, [0, 0], [100, 100], [1000, 0], [100, 900]) }, P = C.place(al), Q = C.place(r); near(P.on(Q.in([0, 0]))[0], 100, 'lined up: the first point on its place'); near(P.on(Q.in([1000, 0]))[1], 1100, 'the second one that way, the size kept'); ok(C.linedUp(r, [0, 0], [1, 1], [0, 0], [5, 5]) === null, 'not with one point twice');
  eq(C.lieOn({ plane: C.planeOfGrid('y', 6000) }), { kind: 'grid', axis: 'y', at: 6000, side: 0 }, 'upright on a lettered line'); eq(C.lieOn({ plane: C.planeOfGrid('x', 3000, 1) }), { kind: 'grid', axis: 'x', at: 3000, side: 1 }, 'on a numbered one, from behind');
  const p3 = C.planeOf3([0, 0, 0], [1000, 0, 0], [0, 700, 700]); near(p3.v[2], Math.SQRT1_2, 'a plane through three points'); ok(C.planeOf3([0, 0, 0], [1000, 0, 0], [2000, 0, 0]) === null, 'not through three on a line');
  for (const bad of [{ k: 0 }, { k: Infinity }, { x: 1e9 }, { plane: { o: [0, 0, 0], u: [1, 0, 0], v: [1, 0, 0] } }, { mark: 'zzz' }, { kind: 'exe' }, { by: '5' }]) ok(C.cleanBackground({ ...base, ...bad }) === null, 'a bad record is refused: ' + JSON.stringify(bad));
  const cl = C.cleanBackground({ ...base, name: '<b>\u202ex\n', opacity: 9, on: ['a', 5, 'a'], off: ['a', 'b'], evil: 1, was: { name: 'o', mark: base.mark, k: 1 } }); ok(cl.name === '<b> x' && cl.opacity === 1 && cl.on.join() === 'a' && cl.off.join() === 'b' && !('evil' in cl) && cl.was.k === 1, 'and what is odd in one is cleaned', JSON.stringify(cl));
}

// ---- the snaps, and speed with 100,000 lines
{
  const ents = [...line(0, 0, 6000, 0), ...line(3000, -1000, 3000, 1000), [0, 'CIRCLE'], [8, '0'], [10, 9000], [20, 0], [40, 400]], f = read({ ents }), ix = new RefIndex(f), s = (p, r = 100, o) => ix.snap(p, r, o);
  eq(s([20, 30]).kind + s([20, 30]).p, 'end0,0', 'an end'); eq(s([3010, 20]).kind, 'cross', 'a crossing before a middle at the same place'); eq(s([3005, 990]).kind, 'end', 'the end of the other'); eq(s([9010, 10]).kind, 'center', 'the center of a circle'); eq(s([1500, 40]).kind + s([1500, 40]).p, 'on1500,0', 'a point on a line'); ok(s([1500, 400]) === null, 'nothing far away');
  ok(new RefIndex(f, new Uint8Array(f.layers.length)).near([0, 0], 100) === null, 'a hidden layer is not found'); eq(crossOf(Float64Array.from([0, 0, 10, 0, 0, 1, 10, 1]), 0, 1), null, 'lines side by side do not cross');
  const N = 100000, out = []; let v = 1; const rnd = () => (v = (v * 48271) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const x = rnd() * 2e5, y = rnd() * 1e5; out.push(`0\nLINE\n8\nL${i % 20}\n10\n${x.toFixed(3)}\n20\n${y.toFixed(3)}\n11\n${(x + rnd() * 3000).toFixed(3)}\n21\n${(y + (i % 2 ? 0 : rnd() * 3000)).toFixed(3)}`); }
  const big = `0\nSECTION\n2\nENTITIES\n${out.join('\n')}\n0\nENDSEC\n0\nEOF\n`, t0 = performance.now(), g = R.readDrawing(enc(big)), t1 = performance.now(), gx = new RefIndex(g), t2 = performance.now(); let hit = 0; for (let i = 0; i < 2000; i++) if (gx.snap([rnd() * 2e5, rnd() * 1e5], 200)) hit++; const t3 = performance.now();
  ok(g.n > 99900 && hit > 1500, '100,000 lines', g.n + ' ' + hit); ok(t1 - t0 < 15000, 'read in time', Math.round(t1 - t0) + ' ms'); ok(t2 - t1 < 3000, 'indexed in time', Math.round(t2 - t1) + ' ms'); ok((t3 - t2) / 2000 < 5, 'and a snap is found at once', ((t3 - t2) / 2000).toFixed(3) + ' ms'); console.log(`  100,000 lines: read ${Math.round(t1 - t0)} ms, indexed ${Math.round(t2 - t1)} ms, a snap ${((t3 - t2) / 2000).toFixed(3)} ms`);
  let slow = 0; for (let i = 0; i < 300; i++) { const p = [rnd() * 2e5, rnd() * 1e5], a = gx.near(p, 150); let b = Infinity; for (let j = 0; j < g.n; j++) { const x = g.xy, dx = x[4 * j + 2] - x[4 * j], dy = x[4 * j + 3] - x[4 * j + 1], q = Math.max(0, Math.min(1, ((p[0] - x[4 * j]) * dx + (p[1] - x[4 * j + 1]) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(x[4 * j] + q * dx - p[0], x[4 * j + 1] + q * dy - p[1])); } if (Math.abs((a?.d ?? Infinity) - b) > 1e-6 && b <= 150) slow++; } ok(!slow, 'and it is the nearest one', slow);
  const h = read(big.replace('10\n', '10\n1')), t4 = performance.now(), df = D.compareDrawings(g, h, { tol: 1 }), t5 = performance.now(); ok(df.nGone === 1 && df.nAdded === 1, 'one line of 100,000 changed is found', df.nGone + ' ' + df.nAdded); ok(t5 - t4 < 15000, 'in time', Math.round(t5 - t4)); console.log(`  compared in ${Math.round(t5 - t4)} ms`);
}

// ---- two revisions
{
  const A = [...line(0, 0, 6000, 0), ...line(0, 5000, 6000, 5000), ...line(0, 0, 0, 5000), ...line(6000, 0, 6000, 5000), ...text('W16x26', 2000, 100), ...text('W12x50', 100, 2000)], B = [...line(6000, 0, 3000, 0), ...line(3000, 0, 0, 0), ...line(0, 5000, 7500, 5000), ...line(0, 0, 0, 5000), ...line(6000, 0, 6000, 4000), ...line(3000, 0, 3000, 5000), ...text('W18x35', 2000, 100), ...text('W12x50', 100, 2000)];
  const a = read({ ents: A, header: mm }), b = read({ ents: B, header: mm }), d = D.compareDrawings(a, b);
  eq([...d.gone], [0, 0, 0, 1], 'gone: only the line that is shorter now (one cut in two is still there, and so is one made longer)'); eq([...d.added], [0, 0, 1, 0, 0, 1], 'new: the one that goes on farther and the one across'); eq(d.words.map((w) => [w.was, w.now]), [['W16x26', 'W18x35']], 'a word changed'); ok(d.places.length > 0 && !d.shift, 'places to look at');
  const e = D.compareDrawings(a, read({ ents: A.map(([c, v]) => [c, [10, 11].includes(c) ? v + 777 : v]), header: mm })); ok(e.shift && Math.abs(e.shift[0] - 777) < 2 && Math.abs(e.shift[1]) < 2, 'a drawing moved as a whole is told', JSON.stringify(e.shift));
  const same = D.compareDrawings(a, a); ok(!same.nGone && !same.nAdded && !same.words.length && !same.places.length, 'nothing changed: nothing is said');
  { const two = (l1, l2) => read({ ents: [...line(0, 0, 9000, 0, 'GRID'), ...(l1 ? line(1000, 0, 5000, 0, l1) : []), ...line(0, 500, 9000, 500, l2)], header: mm }), x = D.compareDrawings(two('BEAM', 'BEAM'), two('', 'BEAM')), y = D.compareDrawings(two('BEAM', 'BEAM'), two('STEEL', 'BEAM'));
    eq([x.nGone, x.nAdded], [1, 0], 'a beam taken away is gone, though a grid line runs there'); eq([y.nGone, y.nAdded], [0, 0], 'a line whose layer changed is the same line'); }
  const inch = read({ ents: A.map(([c, v]) => [c, [10, 20, 11, 21, 40].includes(c) ? v / 25.4 : v]), header: [[9, '$INSUNITS'], [70, 1]] }), u = D.compareDrawings(a, inch, { kWas: 1, kNow: 25.4 }); ok(!u.nGone && !u.nAdded && !u.words.length, 'the same drawing in inches is the same');
  const m = new Md.Model(Md.starterState('x')); let id; m.change('b', (tx) => { id = tx.addMember({ type: 'beam', start: [6000, 0, 4000], end: [6000, 5000, 4000] }); tx.addMember({ type: 'beam', start: [0, 0, 4000], end: [6000, 0, 4000] }); });
  const r = C.cleanBackground({ name: 'a', kind: 'dxf', mark: C.refMark(enc('x')), hash: '', plane: C.planeOfLevel(4000), bx: 3000, by: 0, x: 3000, y: 0, rot: 0, k: 1, opacity: 1 }); eq(D.membersOnGone(m.state, r, a, d, 1), [id], 'the member on the line that is gone'); eq(D.membersOnGone(m.state, { ...r, plane: C.planeOfLevel(0) }, a, d, 1), [], 'not one of another level');
}

// ---- grid lines and members from its lines
{
  const ents = [...[0, 7000, 13500].flatMap((x, i) => [...line(x, -2000, x, 9000, 'GRID'), ...text(String(i + 1), x - 80, 9300, 250)]), ...[['A', 0], ['B', 8000]].flatMap(([l, y]) => [...line(-2000, y, 4000, y, 'GRID'), ...line(4100, y, 15000, y, 'GRID'), ...text(l, -2600, y - 100, 250)]), ...line(0, 0, 3000, 3000, 'GRID'), ...line(20, 0, 6990, 0, 'BEAM'), ...text('W16 X 26 (12)', 2500, 80, 200), ...line(0, 0, 0, 8000, 'BEAM'), ...text('W18X35', -80, 3000, 200, '0', [[50, 90]]), ...line(7000, 0, 7000, 50, 'BEAM'), ...line(0, 0, 20, 0, 'X')];
  const f = read({ header: mm, ents }), of = (l) => { const o = []; for (let i = 0; i < f.n; i++) if (f.layers[f.lay[i]].name === l) o.push(i); return o; }, st = Md.starterState('x'), r = C.cleanBackground({ name: 'a', kind: 'dxf', mark: C.refMark(enc('x')), hash: '', plane: C.planeOfLevel(4000), bx: 0, by: 0, x: 0, y: 0, rot: 0, k: 1, opacity: 1 });
  const g = K.gridRows(st, r, f, of('GRID')); eq(g.x.map((q) => [q.label, q.at, q.read]), [['1', 0, '1'], ['2', 7000, '2'], ['3', 13500, '3']], 'numbered lines with their names'); eq(g.y.map((q) => [q.label, q.at, q.read]), [['A', 0, 'A'], ['B', 8000, 'B']], 'lettered ones, their pieces joined'); eq(g.no.map((q) => q.why), ['grid-slope'], 'one at an angle is refused');
  eq(K.gridRows(st, { ...r, plane: C.planeOfGrid('y', 0) }, f, of('GRID')).no[0].why, 'grid-plane', 'not from an upright drawing'); const no = K.gridRows(st, { ...r, rot: 90 }, f, of('GRID').slice(0, 1)); ok(no.y.length === 1 && no.y[0].label === '1', 'turned with the drawing');
  m1: { const m = K.memberRows(st, r, f, of('BEAM'), { profile: 'W12x50' }); eq(m.rows.map((q) => [q.type, q.profile, q.read]), [['beam', 'W16x26', 'W16 X 26 (12)'], ['beam', 'W18x35', 'W18X35']], 'members with the section written along the line'); eq(m.no.map((q) => [q.why, q.n]), [['short', 1]], 'a short one is refused'); eq(m.rows[0].start, [20, 0, 4000], 'an end is where the line ends'); eq(m.rows[0].notes, [{ key: 'near', d: 20 }], 'and it is said that it stops short of the crossing'); const s = K.memberRows(st, r, f, of('BEAM'), { snap: 50 }); eq([s.rows[0].start, s.rows[0].notes[0]], [[0, 0, 4000], { key: 'moved', d: 20 }], 'moved only when asked, and told'); }
  const mo = new Md.Model(st); mo.change('m', (tx) => tx.addMember({ type: 'beam', start: [0, 8000, 4000], end: [0, 0, 4000] })); eq(K.memberRows(mo.state, r, f, of('BEAM')).no.map((q) => q.why).sort(), ['short', 'there'], 'a member that is there already is not made again');
  const up = K.memberRows(st, { ...r, plane: C.planeOfGrid('y', 0) }, f, of('GRID')); eq([...new Set(up.rows.map((q) => q.type))].sort(), ['beam', 'brace', 'column'], 'on an upright drawing: columns, beams, braces'); ok(up.rows.every((q) => q.type !== 'column' || q.start[2] < q.end[2]), 'a column from its foot up');
  for (const [w, n] of [['W16x26', 'W16x26'], ['W16X26 [20] c=3/4"', 'W16x26'], ['HSS 6 X 6 X 1/4', 'HSS6x6x1/4'], ['PL20x200', 'PL20x200'], ['NOTE 12', undefined], ['ELEV 4000', undefined], ['3-12x50', undefined]]) eq(K.profileIn(w)?.name, n, 'read in "' + w + '"');
}

// ---- in the model
{
  const bytes = enc(dxf({ ents: line(0, 0, 100, 100), header: mm })), packed = await C.packFile(bytes), rec = { name: 'plan.dxf', kind: 'dxf', mark: C.refMark(bytes), hash: '', plane: C.planeOfLevel(0), bx: 0, by: 0, x: 0, y: 0, rot: 0, k: 1, opacity: 0.6 };
  ok(C.packedText(packed), 'a packed file'); eq([...await C.unpackFile(packed, 1e6)], [...bytes], 'and unpacked'); let bomb = ''; try { await C.unpackFile(await C.packFile(new Uint8Array(3e6)), 1e6); } catch { bomb = 'stopped'; } eq(bomb, 'stopped', 'a small text that would grow without end is stopped');
  { const q = new Md.Model(Md.starterState('x')), Dr = await import(APP + '/drawings.js'), was = Dr.modelRef(q.state); q.change('add', (tx) => { S.addBackground(tx, rec); }); eq(Dr.modelRef(q.state), was, 'the ref on the sheets does not change for a background'); }
  const m = new Md.Model(Md.starterState('x')), plain = m.toJSON(); let id; const h = m.refFiles.put(packed); m.change('add', (tx) => { id = S.addBackground(tx, { ...rec, hash: h }); }); const j = JSON.parse(m.toJSON()); ok(j.version === Md.VERSION_LARGE && j.refFiles.length === 1 && j.backgrounds[0].hash === h && id.startsWith('u'), 'kept in the file, as version 10');
  const m2 = new Md.Model(); const w = m2.load(m.toJSON()); ok(!w.warnings.length && m2.refFiles.get(h) === packed, 'and read back'); eq(m2.state.backgrounds, m.state.backgrounds, 'the same');
  const lost = Md.readModel({ ...j, refFiles: [] }); ok(lost.state.backgrounds[0].hash === '' && lost.warnings.length === 1, 'a file that is not there is told, and the background stays as linked'); const odd = Md.readModel({ ...j, backgrounds: [{ ...j.backgrounds[0], k: -1 }, 5, ...Array(60).fill(j.backgrounds[0])], refFiles: ['<script>', 7, ...j.refFiles] }); ok(odd.state.backgrounds.length === 28 && new Set(odd.state.backgrounds.map((b) => b.id)).size === 28 && odd.refFiles.length === 1, 'odd ones are left out', odd.state.backgrounds.length);
  const say = (f) => { try { m.change('x', f); return ''; } catch (e) { return e.message; } };
  m.change('lock', (tx) => S.setBackground(tx, id, { locked: true })); ok(say((tx) => S.setBackground(tx, id, { x: 5 })) && say((tx) => S.removeBackground(tx, id)) && !say((tx) => S.setBackground(tx, id, { opacity: 0.3, hidden: true })), 'a locked one stays where it is, and can be faded and hidden'); m.change('unlock', (tx) => S.setBackground(tx, id, { locked: false }));
  m.change('gone', (tx) => S.removeBackground(tx, id)); eq(JSON.parse(m.toJSON()).version, JSON.parse(plain).version, 'without it the file is what it was'); ok(!('backgrounds' in JSON.parse(m.toJSON())) && !('refFiles' in JSON.parse(m.toJSON())), 'with nothing left in it'); for (let i = 0; i < 6; i++) { m.refFiles.put('AAA' + i); m.change('n', (tx) => tx.setName('n' + i)); } ok(m.refFiles.get(h) === packed && m.refFiles.size <= 4, 'the file stays while undo can bring it back'); for (let i = 0; i < 7; i++) m.undo(); ok(m.state.backgrounds?.length === 1 && JSON.parse(m.toJSON()).refFiles.length === 1, 'and undo brings it back');
  ok(!('backgrounds' in JSON.parse(m.toJSON({ refs: false }))) && JSON.parse(m.toJSON({ refs: false })).version < 10 && m.state.backgrounds.length === 1, 'the copy for an older build goes without it');
  // live: two windows
  const { createLive } = await load('live.js'), a = new Md.Model(), b = new Md.Model(); a.load(plain); b.load(plain); const la = createLive(() => a), lb = createLive(() => b), wire = [];
  la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const ha = a.refFiles.put(packed); a.change('add', (tx) => S.addBackground(tx, { ...rec, hash: ha })); eq(lb.validate(wire[0].ops), null, 'live: a background is let through'); lb.apply(wire[0].ops, 'remote'); ok(b.state.backgrounds?.length === 1 && b.refFiles.get(ha) === packed, 'and is in the other window, with its file');
  const op = wire[0].ops.find((o) => o.path?.[0] === 'backgrounds'); eq(lb.validate([{ ...op, path: ['backgrounds'], v: { ...rec, id: 'u77', k: 0 } }]), 'invalid', 'a bad one is refused');
  const snap = la.snapshot(), c = new Md.Model(), lc = createLive(() => c); lc.load(snap); ok(c.state.backgrounds?.length === 1 && c.refFiles.get(ha) === packed, 'and so has one who comes later', Object.keys(lc).join());
}

// ---- the lines of a PDF
{
  const { pdfLines } = await load('ref-pdf-lines.js'), OPS = { save: 1, restore: 2, transform: 3, constructPath: 4, stroke: 5, closeStroke: 6, fillStroke: 7, eoFillStroke: 8, closeFillStroke: 9, closeEOFillStroke: 10, fill: 11, eoFill: 12, endPath: 13, paintFormXObjectBegin: 14, paintFormXObjectEnd: 15, beginMarkedContentProps: 16, beginMarkedContent: 17, endMarkedContent: 18 };
  const steps = [[1], [3, [2, 0, 0, 2, 10, 0]], [16, ['OC', { type: 'OCG', id: 'g1' }]], [4, [5, [Float32Array.from([0, 0, 0, 1, 10, 0, 1, 10, 5, 4])]]], [18], [2], [4, [13, [Float32Array.from([0, 0, 0, 1, 99, 99])]]], [4, [5, [Float32Array.from([0, 0, 0, 2, 0, 1, 1, 1, 1, 0])]]], [2], [2]];
  const L = pdfLines({ fnArray: steps.map((s) => s[0]), argsArray: steps.map((s) => s[1]) }, OPS, [1, 0, 0, 1, 0, 0], { layerOf: () => 3 }); eq([...L.xy.subarray(0, 12)], [10, 0, 30, 0, 30, 0, 30, 10, 30, 10, 10, 0], 'lines through the matrices of the page, and closed'); ok(L.n === 3 + 8 && L.lay[0] === 3 && L.lay[4] === 0, 'with their layer; a clip is no line; a curve in pieces', L.n); ok(pdfLines({ fnArray: steps.map((s) => s[0]), argsArray: steps.map((s) => s[1]) }, OPS, [1, 0, 0, 1, 0, 0], { max: 2 }).n === 0, 'too many: none, not some');
  const V = [path.join(ROOT, 'public_html/assets/vendor/pdfjs/6.3.289/build')].find((p) => fs.existsSync(path.join(p, 'pdf.mjs')));
  if (V && FIX) {   // the real reader, with what an older Node does not have yet
    Promise.try ??= (f, ...x) => new Promise((r) => r(f(...x))); Uint8Array.prototype.toHex ??= function () { return Buffer.from(this).toString('hex'); }; Map.prototype.getOrInsertComputed ??= function (k, f) { if (!this.has(k)) this.set(k, f(k)); return this.get(k); }; Math.sumPrecise ??= (x) => [...x].reduce((p, q) => p + q, 0);
    const warn = console.warn, log = console.log; console.warn = () => {}; console.log = (...x) => { if (!/^Warning/.test(x[0])) log(...x); };
    try { const P = await import(pathToFileURL(path.join(V, 'pdf.mjs')).href); P.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(V, 'pdf.worker.mjs')).href; const doc = await P.getDocument({ data: fix('showcase/cadcraft-substation-rev-B.pdf'), isEvalSupported: false }).promise, page = await doc.getPage(1), q = pdfLines(await page.getOperatorList(), P.OPS, [25.4 / 72, 0, 0, 25.4 / 72, 0, 0]); ok(q.n > 1000 && !q.more, 'a real page', q.n + ' ' + q.more); let out = 0; for (let i = 0; i < q.n; i++) if (Math.max(...q.xy.subarray(4 * i, 4 * i + 4)) > 1200) out++; ok(out < q.n * 0.01, 'its lines on the paper (1189 × 841 mm)', out); await doc.loadingTask?.destroy?.(); }
    catch (e) { ok(false, 'a real page is read', e.message); } finally { console.warn = warn; console.log = log; }
  }
}

{ // a page that would hold the app while it is painted is known before: many pieces of one path right across the paper; not many short ones, nor many paths
  const { pdfLines } = await load('ref-pdf-lines.js'), OPS = { constructPath: 4, stroke: 5, fill: 11 }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const heavy = (paths, how = 5) => pdfLines({ fnArray: paths.map(() => 4), argsArray: paths.map((d) => [how, [Float32Array.from(d)]]) }, OPS, [1, 0, 0, 1, 0, 0], { tall: 300 }), across = (n) => [0, 0, 0, ...Array.from({ length: n }, () => [1, rnd() * 200, rnd() * 300]).flat()];
  ok(heavy([across(40000)]).heavy && heavy([across(40000)], 11).heavy, 'one path of 40,000 lines across the page, drawn or filled'); ok(!heavy([across(3000)]).heavy, '3,000 are painted'); ok(!heavy(Array.from({ length: 40000 }, () => across(1))).heavy, 'and so are 40,000 separate lines');
  ok(heavy([[0, 0, 0, ...Array.from({ length: 50000 }, () => [2, ...Array.from({ length: 6 }, () => rnd() * 300)]).flat()]]).heavy, '50,000 curves in one'); let x = 100, y = 100; ok(!heavy([[0, x, y, ...Array.from({ length: 300000 }, () => [1, x += rnd() - 0.5, y += rnd() - 0.5]).flat()]]).heavy, 'a long contour of short steps is painted');
}
{ // impossible angles, and blocks put a million times
  const t0 = Date.now(), ends = (a, b) => read({ header: mm, ents: [[0, 'ARC'], [8, '0'], [10, 0], [20, 0], [40, 50], [50, a], [51, b], ...line(0, 0, 100, 100)] });
  const good = ends(0, 90), odd = ends(0, '1e300'), far = ends('1e18', 90), turns = ends(720, 810); ok(good.n > 5 && !good.notes.length, 'an arc'); eq([turns.n, turns.notes.length], [good.n, 0], 'an arc that begins two turns on is the same');
  for (const f of [odd, far]) ok(f.n >= 1 && f.n < 100, 'the rest is read with an impossible arc in it', f.n); ok(far.notes.some((n) => n.key === 'broken'), 'and it is said');
  const ent = (e) => ({ tables: {}, blocks: [{ name: '*Model_Space', record: 'r', entities: [{ layer: '0', ...e }] }] }), O = { x: 0, y: 0, z: 0 };
  for (const s of [1e300, 1e10, -1e300]) { const f = F.flatten(ent({ type: 'ELLIPSE', center: O, majorAxis: { x: 10, y: 0, z: 0 }, ratio: 0.5, startParam: s, endParam: 1 })); ok(f.n < 100, 'an ellipse from ' + s, f.n); const h = F.flatten(ent({ type: 'HATCH', loops: [{ edges: [{ type: 'ellipse', center: O, majorAxis: { x: 10, y: 0 }, ratio: 0.5, startAngle: 0, endAngle: s }] }] })); ok(h.n < 100, 'one round a hatch', h.n); }
  const many = { tables: {}, blocks: [{ name: '*Model_Space', record: 'r', entities: [{ layer: '0', type: 'INSERT', block: 'B', insert: O, cols: 600, rows: 600 }] }, { name: 'B', record: 'b', entities: Array.from({ length: 3000 }, () => ({ layer: '0', type: 'POINT', position: O })) }] };
  eq(refused(() => F.flatten(many)), 'pieces', 'a block of points put 360,000 times is refused'); ok(Date.now() - t0 < 15000, 'all of it in a moment', Date.now() - t0);
}

{ // the words the screens use are there, in the three languages; the store reads a file once and tells one that is missing or is another
  const files = fs.readdirSync(APP).filter((f) => /^ref-.*\.js$/.test(f)), used = new Set(files.flatMap((f) => [...fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/'(bg\.[\w.-]*[\w])'(?! \+)/g)].map((m) => m[1]))), langs = ['en', 'es-MX', 'es-ES'].map((l) => [l, strings(l)]);
  ok(used.size > 60, 'the words were found', used.size); for (const [l, w] of langs) eq([...used].filter((k) => !(k in w) && !(k + '0' in w && k + '1' in w)), [], 'every word is in ' + l);
  const en = langs[0][1], holes = (x) => [...String(x).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(); for (const [l, w] of langs.slice(1)) eq(Object.keys(en).filter((k) => k.startsWith('bg.') && (!(k in w) || holes(w[k]) !== holes(en[k]))), [], 'the same places to fill in, in ' + l);
  const { createRefStore } = await load('ref-store.js'), m = new Md.Model(Md.starterState('x')), bytes = enc(dxf({ ents: line(0, 0, 100, 100), header: mm })); let reads = 0;
  const st = createRefStore({ model: () => m, changed() {}, words: (e) => String(e?.key || 'bad'), load: async (b) => { reads++; return R.readDrawing ? R.readDrawing(b) : { layers: [], n: 0 }; } }), f = { mark: C.refMark(bytes), hash: '' }, read1 = async (q) => { const end = Date.now() + 60000; while (st.look(q).state === 'wait' && Date.now() < end) await new Promise((r) => setTimeout(r, 5)); return st.look(q).state; };   // until it is read, however long a loaded computer takes
  eq(st.look(f).state, 'none', 'a linked file nobody gave is not here'); st.give(enc('another file')); eq(st.look(f).state, 'none', 'another file is not taken for it');
  st.give(bytes); st.look(f); st.look(f); eq([await read1(f), reads], ['ok', 1], 'the right one is, and it is read once');
  const h = m.refFiles.put(await C.packFile(enc('not the file it says'))); eq(st.look({ mark: 'ffff', hash: h }).state, 'wait', 'one kept in the model is unpacked'); eq(await read1({ mark: 'ffff', hash: h }), 'bad', 'and refused when it is not the file the background names');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
