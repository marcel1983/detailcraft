#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-large-jobs.mjs — further grids, work planes, mark rules, backgrounds and NC files, together: grids made from the lines of a drawing, turned, skewed and
 * radial; drawings laid on those grids and planes; which point is caught; the order of the marks and the places on every grid; the names of the NC files; one model that uses
 * all of it, saved, opened, issued, sent out, shared and copied for 0.10. Made-up examples only. DOM-free.   node bin/test-detailcraft-large-jobs.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js'); I18n.init({ strings: strings('en') });
const Md = await load('model.js'), G = await load('grids.js'), W = await load('work-plane.js'), C = await load('ref-rec.js'), S = await load('ref-state.js'), RG = await load('ref-grid.js'), RP = await load('ref-places.js'), RS = await load('ref-snap.js');
const { CURVE } = await load('ref-flat.js'), { readDrawing } = await load('ref-read.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), { ncSet } = await load('nc-set.js'), { NC_DEFAULTS } = await load('nc-machine.js'), Sp = await load('site-places.js'), { olderModel } = await load('older-copy.js');
let pass = 0, fail = 0;
const plainIfc = (s) => s.replace(/'[0-9A-Za-z_$]{22}'/g, "''");   // its identifiers are letters by chance: one can hold "NaN"
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, `${JSON.stringify(a)?.slice(0, 400)} vs ${JSON.stringify(b)?.slice(0, 400)}`), near = (a, b, tol = 0.1) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const row = (labels, at) => labels.map((label, i) => ({ label, at: at[i] })), enc = (s) => new TextEncoder().encode(s), rad = (d) => d * Math.PI / 180;

// ---- a DXF from its pieces ----
const line = (a, b, l = 'GRID') => [[0, 'LINE'], [8, l], [10, a[0]], [20, a[1]], [30, 0], [11, b[0]], [21, b[1]], [31, 0]], text = (s, p, h = 250, l = 'TEXT') => [[0, 'TEXT'], [8, l], [10, p[0]], [20, p[1]], [30, 0], [40, h], [1, s]];
const arc = (c, r, a, b, l = 'GRID') => [[0, 'ARC'], [8, l], [10, c[0]], [20, c[1]], [30, 0], [40, r], [50, a], [51, b]], circle = (c, r, l = 'GRID') => [[0, 'CIRCLE'], [8, l], [10, c[0]], [20, c[1]], [30, 0], [40, r]];
const dxf = (ents) => enc([[0, 'SECTION'], [2, 'HEADER'], [9, '$ACADVER'], [1, 'AC1015'], [9, '$INSUNITS'], [70, 4], [0, 'ENDSEC'], [0, 'SECTION'], [2, 'ENTITIES'], ...ents.flat(), [0, 'ENDSEC'], [0, 'EOF']].map(([k, v]) => k + '\n' + v).join('\n') + '\n');
const rec = (o = {}) => C.cleanBackground({ name: 'plan.dxf', kind: 'dxf', mark: C.refMark(enc('x')), hash: '', plane: C.planeOfLevel(0), bx: 0, by: 0, x: 0, y: 0, rot: 0, k: 1, opacity: 1, ...o });
/** A grid drawn: its lines past its crossings, a bubble at one end of each with its name in it. */
function drawn(g, { bubble = 400, over = 1500, l = 'GRID', h = 250 } = {}) {
  const Q = { ...g, main: false, pre: '', id: 'a1' }, out = [];
  for (const L of G.linesOf(Q)) {
    if (L.kind === 'arc') { out.push(L.full ? circle(L.c, L.r, l) : arc(L.c, L.r, L.a0 * 180 / Math.PI, L.a1 * 180 / Math.PI, l)); continue; }
    const a = [L.a[0] - L.d[0] * over * (L.ray ? 0 : 1), L.a[1] - L.d[1] * over * (L.ray ? 0 : 1)], b = [L.b[0] + L.d[0] * over, L.b[1] + L.d[1] * over], c = [b[0] + L.d[0] * bubble, b[1] + L.d[1] * bubble];
    out.push(line(a, b, l), circle(c, bubble, l), text(L.label, [c[0] - h * 0.32 * L.label.length, c[1] - h / 2], h));
  }
  return out;
}
const on = (f, l, curves = true) => { const o = []; for (let i = 0; i < f.n; i++) if (f.layers[f.lay[i]].name === l && (curves || f.flag[i] !== CURVE)) o.push(i); return o; };
const points = (g) => { const Q = { ...g, main: false }; return g.x.flatMap((a) => g.y.map((b) => [a.label + '/' + b.label, ...G.gridPoint(Q, a.at, b.at)])).sort((a, b) => a[0].localeCompare(b[0])); };
const same = (g, h, tol = 0.1) => { const a = points(g), b = points(h); return a.length === b.length && a.every((p, i) => p[0] === b[i][0] && Math.hypot(p[1] - b[i][1], p[2] - b[i][2]) <= tol); };
const wing = { name: 'W', kind: 'rect', at: [20000, 5000], turn: 30, cross: 90, x: row(['11', '12', '13'], [0, 6000, 13500]), y: row(['P', 'Q'], [0, 8000]) }, skew = { ...wing, turn: -20, cross: 70 }, tank = { name: 'R', kind: 'radial', at: [-20000, 3000], turn: 15, x: row(['R1', 'R2', 'R3', 'R4'], [0, 40, 75, 120]), y: row(['A', 'B'], [4000, 9000]) };
const st = Md.starterState('Example');

// ---- grids from the lines of a drawing ----
for (const [g, kind, what] of [[wing, 'rect', 'turned'], [skew, 'rect', 'skewed'], [tank, 'radial', 'radial']]) {
  const f = readDrawing(dxf(drawn(g))), all = on(f, 'GRID'), F = RG.furtherGrid(st, rec(), f, all, kind);
  eq(RG.gridKind(rec(), f, on(f, 'GRID', false)), kind, what + ': seen for what it is');
  ok(F.grid && !F.why && same(F.grid, g), what + ': its crossings and names are those drawn', JSON.stringify([F.why, F.grid, F.no.slice(0, 3)]).slice(0, 500));
  ok(!G.cleanGrid({ ...F.grid, name: 'W' }).why && F.rows.every((q) => !q.off), what + ': the model takes it, and no line is off');
  // the same drawing at another scale, turned and moved, as a background is
  const r = rec({ k: 25.4, rot: 37, bx: 100, by: -40, x: 5000, y: 700 }), P = C.place(r), f2 = readDrawing(dxf(drawn({ ...g, at: g.at.map((v) => v / 25.4), x: g.x.map((q) => ({ ...q, at: g.kind === 'radial' ? q.at : q.at / 25.4 })), y: g.y.map((q) => ({ ...q, at: q.at / 25.4 })) }, { bubble: 16, over: 60, h: 10 })));
  const G2 = RG.furtherGrid(st, r, f2, on(f2, 'GRID'), kind).grid, want = points(g).map(([n, x, y]) => [n, ...P.at([x / 25.4, y / 25.4])]);
  ok(G2 && points(G2).every((p, i) => p[0] === want[i][0] && near([p[1], p[2]], [want[i][1], want[i][2]], 0.2)), what + ': through a background that is scaled, turned and moved');
}
{
  const f = readDrawing(dxf(drawn(tank))), only = on(f, 'GRID', false), F = RG.furtherGrid(st, rec(), f, only, 'radial'); eq([F.why, F.rows.length], ['grid-rings', 4], 'rays alone: it asks for a ring');
  const one = on(f, 'GRID').find((i) => f.flag[i] === CURVE && Math.abs(Math.hypot(f.xy[4 * i] + 20000, f.xy[4 * i + 1] - 3000) - 9000) < 1); eq(RG.furtherGrid(st, rec(), f, [...only, one], 'radial').grid?.y.map((q) => q.at), [9000], 'one click on an arc is enough for its ring');
  const bub = RG.furtherGrid(st, rec(), f, on(f, 'GRID'), 'radial'); eq(bub.grid.y.length, 2, 'a bubble round the center line of a ray is no ring'); ok(bub.no.some((q) => q.why === 'grid-ring'), 'and that is said');
  const main = readDrawing(dxf([[0, 6000].map((x) => line([x, 0], [x, 9000])), [0, 9000].map((y) => line([0, y], [6000, y]))].flat())); eq(RG.gridKind(rec(), main, on(main, 'GRID')), 'main', 'square to X and Y: the first grid');
  eq(RG.furtherGrid(st, rec(), main, on(main, 'GRID').slice(0, 2), 'rect').why, 'grid-one-way', 'lines of one direction are not a grid'); eq(RG.furtherGrid(st, rec({ plane: C.planeOfGrid('y', 0) }), main, on(main, 'GRID'), 'rect').why, 'grid-plane', 'nor those of an upright drawing');
  eq(RG.furtherGrid(st, rec(), main, on(main, 'GRID'), 'radial').why, 'grid-rings', 'a square one is no radial grid by itself'); eq(RG.furtherGrid(st, rec(), main, [], 'rect').why, 'grid-one-way', 'nothing chosen');
  const thin = readDrawing(dxf([line([0, 0], [9000, 0]), line([0, 0], [9000, 1500])])); eq(RG.furtherGrid(st, rec(), thin, on(thin, 'GRID'), 'rect').why, 'grid-narrow', 'two directions nearly the same');
  const cross = readDrawing(dxf([[0, 45, 90].map((a) => line([-9000 * Math.cos(rad(a)), -9000 * Math.sin(rad(a))], [9000 * Math.cos(rad(a)), 9000 * Math.sin(rad(a))])), [circle([0, 0], 6000)]].flat())), X = RG.furtherGrid(st, rec(), cross, on(cross, 'GRID'), 'radial'); eq(X.grid?.x.map((q) => q.at), [0, 45, 90, 180, 225, 270], 'lines right across the center are rays on both sides of it') ;
}
{ // by chance: turned and skewed grids of any size, their lines in any order and drawn either way
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; let bad = '';
  for (let q = 0; q < 60 && !bad; q++) {
    const steps = (n) => { let v = 0; return Array.from({ length: n }, (_, i) => (v += i ? 1500 + Math.round(rnd() * 90000) / 10 : 0)); }, nx = 1 + Math.floor(rnd() * 6), ny = 1 + Math.floor(rnd() * 5), g = { kind: 'rect', name: 'q', at: [rnd() * 8e4 - 4e4, rnd() * 8e4 - 4e4].map(Math.round), turn: Math.round(rnd() * 1000) / 10 - 50, cross: 60 + Math.round(rnd() * 60), x: steps(nx).map((at, i) => ({ label: String(i + 1), at })), y: steps(ny).map((at, i) => ({ label: 'ABCDEF'[i], at })) };
    const lines = drawn(g).map((e) => (e[0][1] === 'LINE' && rnd() < 0.5 ? line([e[5][1], e[6][1]], [e[2][1], e[3][1]]) : e)).sort(() => rnd() - 0.5), f = readDrawing(dxf(lines)), F = RG.furtherGrid(st, rec(), f, on(f, 'GRID', false), 'rect');
    if (!F.grid || !same(F.grid, g, 0.5)) bad = JSON.stringify([F.why, g, F.grid]).slice(0, 700);
  }
  ok(!bad, 'sixty grids by chance come back', bad);
}

// ---- where a drawing lies ----
const make = (fn) => { const m = new Md.Model(Md.starterState('Example')); m.change('make', (tx) => fn(tx, m)); return m; };
const M = make((tx) => { tx.putGrid(wing); tx.putGrid(tank); tx.putPlane({ name: 'Roof', o: [0, 0, 4000], u: [1, 0, 0], n: [0, -Math.sin(rad(20)), Math.cos(rad(20))] }); }), ids = M.state.moreGrids.map((g) => g.id);
{
  const all = RP.placesOf(M.state), n = M.state.levels.length + 2 * G.straightLines(M.state).length + 1; eq([all.length, new Set(all.map((p) => p[0])).size, new Set(all.map((p) => p[1])).size], [n, n, n], 'every level, both sides of every straight line, every named plane, each with a name of its own');
  ok(all.every((p) => RP.homeOf(M.state, p[2])?.value === p[0]), 'each is known again for what it is', all.filter((p) => RP.homeOf(M.state, p[2])?.value !== p[0]).map((p) => p[1] + ' ' + RP.homeOf(M.state, p[2])?.label).join('; '));
  ok(all.every((p) => { const w = RP.workOf(p[2]); return w && near(w.u, p[2].u, 1e-9) && near(w.v, p[2].v, 1e-9); }), 'and can be drawn in, seen the same way'); ok(all.every((p) => rec({ plane: p[2] })), 'and kept');
  for (const [axis, side] of [['x', 0], ['x', 1], ['y', 0], ['y', 1]]) { const g = M.state.grids[axis][1], old = C.planeOfGrid(axis, g.at, side), now = RP.homeOf(M.state, old); ok(now?.side === side && near(now.plane.u, old.u, 1e-9) && now.label === I18n.t('bg.on.' + axis + side, { label: g.label }), 'a line of the first grid as before: ' + axis + side); }
  ok(RP.whereSays(M.state, C.planeOfLevel(1234)).includes('1234') && RP.whereSays(M.state, C.planeOf3([0, 0, 0], [1, 1, 0], [0, 0, 5])) === I18n.t('bg.on.plane'), 'where nothing of the model is, that is said');
  const T = G.lineByKey(M.state, ids[0] + ':x:12'), up = RP.placesOf(M.state).find((p) => p[0] === T.key + '.0')[2], q = RP.spotAt(M.state, up, 'middle', 1500), at = C.place(rec({ plane: up, x: q.x, y: q.y })).at([0, 0]); ok(near(at, [(T.a[0] + T.b[0]) / 2, (T.a[1] + T.b[1]) / 2, M.state.levels[0].z + 1500]), 'in the middle of a turned line, standing on the lowest level', at.join());
  const roof = RP.placesOf(M.state).at(-1)[2], z = RP.spotAt(M.state, roof, 'middle'), p = C.place(rec({ plane: roof, x: z.x, y: z.y })).at([0, 0]), mid = (l) => (l[0].at + l.at(-1).at) / 2; ok(near(p.slice(0, 2), [mid(M.state.grids.x), mid(M.state.grids.y)]) && Math.abs(p[2] - 4000 - p[1] * Math.tan(rad(20))) < 0.1, 'on a sloping plane, over the middle of the grid');
}
{ // a drawing of the wing alone, drawn square with its own 0,0: laid on the turned grid its lines are the grid's
  const lv = C.planeOfLevel(M.state.levels[1].z), says = RP.spotsOf(M.state, lv).map((s) => s[0]); eq(says, ['zero', 'middle', 'g:' + ids[0], 'g:' + ids[1]], 'on a level: also on each further grid'); eq(RP.spotsOf(M.state, C.planeOfGrid('y', 0)).length, 2, 'not on an upright plane');
  const own = drawn({ ...wing, at: [0, 0], turn: 0 }), f = readDrawing(dxf(own)), B = f.main, k = 1, bx = (B[0] + B[2]) / 2, by = (B[1] + B[3]) / 2, to = RP.spotAt(M.state, lv, 'g:' + ids[0]), a = rad(to.rot), r = rec({ plane: lv, bx, by, x: to.x + bx * k * Math.cos(a) - by * k * Math.sin(a), y: to.y + bx * k * Math.sin(a) + by * k * Math.cos(a), rot: to.rot });
  const Gw = G.gridsOf(M.state)[1]; ok(near(C.place(r).at([6000, 8000]), [...G.gridPoint(Gw, 6000, 8000), lv.o[2]]), 'its crossing 12/Q is the one of the model');
  const F = RG.furtherGrid(M.state, r, f, on(f, 'GRID'), 'rect'); ok(same(F.grid, wing) && F.rows.every((q) => q.had === q.label), 'and the lines there already are told by name', JSON.stringify(F.rows.map((q) => [q.label, q.had])));
  M.change('off', (tx) => tx.putGrid({ ...wing, levels: [M.state.levels[0].name] }, ids[0])); ok(!RP.spotsOf(M.state, lv).some((s) => s[0] === 'g:' + ids[0]), 'a grid that does not stand on that level is not offered'); M.undo();
}

// ---- which point is caught ----
{
  const N = RS.nearerCatch, s = { kind: 'end' }, e = { kind: 'edge' }, g = { kind: 'end', ref: 'u1' }, o = { kind: 'on', ref: 'u1' };
  eq([N(s, 5, g, 4), N(s, 9, g, 4), N(e, 1, g, 12), N(s, 12, o, 0), N(null, 0, o, 3), N(s, 3, null), N(e, 6, o, 1), N({ kind: 'along' }, 9, g, 0).kind], [s, g, g, s, o, s, o, 'along'], 'a point before a place on a line; the steel and the grid first when together; a typed distance always');
  const away = { kind: 'end', off: 900 }; eq([N(away, 1, g, 2), N(away, 1, g, 9), N(s, 1, g, 2)], [g, away, s], 'steel far behind the work plane does not take the place of a point drawn on it');
  eq([RS.refKinds({}).length, RS.refKinds({ ref: false }), RS.refKinds({ end: false, line: false })], [6, null, ['cross', 'center', 'mid']], 'what is turned off is off for a background too');
}

// ---- the order of the marks, on every grid ----
const at = (g, s, w, z = 0) => [...G.gridPoint({ ...g, main: false }, s, w), z], look = (m) => { const built = build(m.state), o = R.markOpts(m.state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(m.state.footings, o); return { built, marks }; };
{
  const m = make((tx) => { tx.putGrid(wing); tx.putGrid(tank); }), id = {}, L = [3000, 3001, 3002, 3003, 3004, 3005];
  m.change('c', (tx) => { const col = (p, h) => tx.addMember({ type: 'column', profile: 'W10x49', start: p, end: [p[0], p[1], h] }); id.far = col(at(wing, 13500, 0), L[0]); id.r3 = col(at(tank, 75, 4000), L[1]); id.near = col(at(wing, 0, 8000), L[2]); id.r1 = col(at(tank, 0, 9000), L[3]); id.main = col([m.state.grids.x[1].at, 0, 0], L[4]); id.mid = col(at(wing, 6000, 0), L[5]); });
  m.change('r', (tx) => tx.setNumbering({ rules: { v: 1, order: 'gridx', base: { part: { column: { pre: 'C', start: 1 } } } } })); const { built, marks } = look(m), mk = (k) => marks.partMark.get(id[k]);
  eq(['main', 'near', 'mid', 'far', 'r1', 'r3'].map(mk), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'], 'along each grid in turn: the first one, the turned one, the rays');
  eq(['near', 'far', 'r1'].map((k) => Sp.placeRows(m.state, built, [id[k]], marks)[0].place), ['Q/11', 'P/13', 'R-B/R-R1'], 'and each is placed by its own grid');
  m.change('n', (tx) => tx.setNumbering({ rules: { v: 1, order: 'gridy', pos: true } })); const k2 = look(m).marks; eq(['main', 'mid', 'far', 'near'].map((k) => k2.partMark.get(id[k])), ['c1', 'c2', 'c3', 'c4'], 'by the lettered lines: P before Q') ;
}

// ---- the names of the NC files ----
{
  const m = make((tx) => { for (let i = 0; i < 3; i++) tx.addMember({ type: 'beam', profile: 'W12x26', material: i === 1 ? 'A36' : 'A992', start: [0, 9000 - i * 3000, 3000], end: [4000, 9000 - i * 3000, 3000] }); }), id = m.state.members.map((q) => q.id);
  const go = (rules, opt = {}) => { m.change('r', (tx) => tx.setNumbering({ rules: { v: 1, ...rules } })); const { built, marks } = look(m); return { marks, ...ncSet({ built, marks, order: 'X', opt: { ...NC_DEFAULTS, ...opt } }) }; };
  const A = go({ base: { part: { beam: { pre: 'V', start: 100 } } }, sep: '-', grade: false }); eq(A.files.map((f) => f.name), ['V-100.nc1'], 'the mark by the rules is the name'); ok(/A36/.test(A.files[0].data) && /A992/.test(A.files[0].data), 'one file for two grades names both', A.files[0].data.slice(0, 120));
  const B = go({ main: 'asm', grade: false, pos: true, order: 'gridy' }, { each: 'piece' }), grade = (f) => (/A36/.test(f.data) ? 'A36' : 'A992'); eq(B.files.map((f) => f.name).sort(), ['B1-1.nc1', 'B1-2.nc1', 'B1-3.nc1'], 'one file a piece');
  ok(id.every((q) => { const f = B.files.find((x) => x.name === B.marks.byRule.posOf(q).replace('/', '-') + '.nc1'); return f && grade(f) === m.state.members.find((x) => x.id === q).material; }), 'the file B1-2 is the piece B1/2, with its own steel');
  const D = go({}, { each: 'piece', name: '{mark}_{material}' }); ok(D.files.every((f) => f.name.includes(grade(f))), 'a name that says the steel says that of its piece', D.files.map((f) => f.name).join());
  const E = go({ base: { part: { beam: { pre: 'COM', start: 1 } } } }); eq([E.files[0].name, E.renamed.length], ['COM1 (2).nc1', E.files.length === 2 ? 2 : 1], 'a name the system keeps is changed, and told');
  const F = go({ base: { part: { beam: { pre: 'x', start: 1 }, plate: { pre: 'X', start: 1 } } } }); ok(new Set(F.files.map((f) => f.name.toLowerCase())).size === F.files.length && F.rows.every((r) => !r.files || r.files.every((n) => F.files.some((f) => f.name === n))), 'the list names the files as they are saved');
}

// ---- one model that uses all of it ----
{
  const { sampleModel } = await load('sample.js'), D = await load('drawings.js'), Sh = await load('shop.js'), Is = await load('issues.js'), K = await load('kept-marks.js'), Rb = await load('rebar.js'), { sheetDxf } = await load('dwgout.js'), { toPdf } = await load('pdf.js'), { listSheets } = await load('lists-xlsx.js'), { writeIfc } = await load('ifc.js'), { kissFile } = await load('kiss.js'), { steelUsd } = await load('usd-detailcraft.js'), { createLive } = await load('live.js'), Ns = await load('nest.js');
  await load('conn-all.js');
  const again = (text) => { const q = new Md.Model(); q.load(text); return q.toJSON(); }, plain = again(sampleModel('Example yard').toJSON()), bytes = dxf(drawn({ ...wing, at: [0, 0], turn: 0 })), packed = await C.packFile(bytes);
  const fill = (live = null) => {
  const m = new Md.Model(), id = {}; m.load(plain); live?.(m);
  const go = (what, fn) => { let r; m.change(what, (tx) => { r = fn(tx); }); return r; }, lv = m.state.levels[1];
  id.wing = go('grid', (tx) => tx.putGrid({ ...wing, x: wing.x, levels: m.state.levels.map((l) => l.name) })); id.tank = go('grid', (tx) => tx.putGrid(tank)); id.roof = go('plane', (tx) => tx.putPlane({ name: 'Roof', o: [0, 0, lv.z], u: [1, 0, 0], n: [0, -Math.sin(rad(10)), Math.cos(rad(10))] }));
  const hash = m.refFiles.put(packed), roof = RP.placesOf(m.state).at(-1)[2], side = RP.placesOf(m.state).find((p) => p[0] === id.wing + ':x:12.0')[2];
  for (const [n, plane] of [['level', C.planeOfLevel(lv.z)], ['roof', roof], ['side', side]]) id[n] = go('drawing', (tx) => S.addBackground(tx, rec({ name: n + '.dxf', plane, hash, mark: C.refMark(bytes), rot: n === 'level' ? wing.turn : 0, x: n === 'level' ? wing.at[0] : 0, y: n === 'level' ? wing.at[1] : 0 })));
  go('steel', (tx) => {
    const col = (g, s, w, turn) => tx.addMember({ type: 'column', profile: 'W10x49', start: at(g, s, w, 0), end: at(g, s, w, lv.z), rotation: turn, finish: 'Galvanized' });
    id.c1 = col(wing, 0, 0, 30); id.c2 = col(wing, 6000, 0, 30); id.c3 = col(tank, 0, 4000, 15); id.c4 = col(tank, 40, 4000, 55);
    id.b1 = tx.addMember({ type: 'beam', profile: 'W12x26', start: at(wing, 0, 0, lv.z), end: at(wing, 6000, 0, lv.z) }); id.b2 = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A36', start: at(tank, 0, 4000, lv.z), end: at(tank, 40, 4000, lv.z) });
    for (const [b, a, z] of [['b1', 'c1', 'c2'], ['b2', 'c3', 'c4']]) { tx.addConnection({ type: 'endplate', beam: id[b], end: 'start', column: id[a] }); tx.addConnection({ type: 'endplate', beam: id[b], end: 'end', column: id[z] }); }
  });
  go('rules', (tx) => tx.setNumbering({ rules: { v: 1, base: { part: { column: { pre: 'C', start: 101 } }, asm: { column: { pre: 'COL', start: 1 }, beam: { pre: 'BM', start: 1 } } }, sep: '-', main: 'asm', grade: false, finish: true, order: 'gridx', pos: true, loc: true } })); return { m, id, go, hash };
  };
  const { m, id, go, hash } = fill();
  const shape = (s) => JSON.stringify(s), draw = (q) => { const l = look(q); return { ...l, set: D.drawingSet(q.state, l.built, l.marks, {}) }; }, A = draw(m), json = again(m.toJSON()), j = JSON.parse(json);
  ok(j.version === Md.VERSION_LARGE && j.moreGrids.length === 2 && j.workPlanes.length === 1 && j.backgrounds.length === 3 && j.refFiles.length === 1 && j.numbering.rules, 'one file, one version; the same drawing used three times is in it once', [j.version, j.refFiles?.length].join());
  ok(!A.built.problems.length, 'it is built without a warning', shape(A.built.problems.slice(0, 3)));
  const back = new Md.Model(), told = back.load(json); eq(told.warnings, [], 'opened without a warning'); eq(back.toJSON(), json, 'opened as it was saved'); ok(back.refFiles.get(hash) === packed, 'with its drawing'); const B = draw(back); const bare = (q) => shape(q).replace(/"(s|ref)":"[0-9A-F]{8}"/g, '');   // the ref of the model is another after the first time it is read, as ever
  eq([bare(B.set.sheets) === bare(A.set.sheets), [...B.marks.asmMark]], [true, [...A.marks.asmMark]], 'the same sheets and marks');
  // undo all of it, and again
  const steps = m.undoStack.length; for (let i = 0; i < steps; i++) m.undo(); eq(again(m.toJSON()), plain, 'undone: the file of before, version and all'); for (let i = 0; i < steps; i++) m.redo(); eq(again(m.toJSON()), json, 'and done again');
  // shared
  const wire = [], other = new Md.Model(); other.load(plain); const LB = createLive(() => other), one = fill((q) => createLive(() => q).bind({ c: 1, on() {}, localChange: (x) => wire.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }));
  let bad = null; for (const w of wire) { bad ||= LB.validate(w.ops); if (!bad) LB.apply(w.ops, 'remote'); } eq(bad, null, 'every step is let through'); const C2 = draw(other); eq([other.state.moreGrids, other.state.workPlanes, other.state.backgrounds, other.state.numbering].map(shape), [one.m.state.moreGrids, one.m.state.workPlanes, one.m.state.backgrounds, one.m.state.numbering].map(shape), 'the other window has all of it'); eq([...C2.marks.asmMark].sort(), [...look(one.m).marks.asmMark].sort(), 'and numbers the same'); eq(C2.marks.assemblies.map((q) => q.mark), A.marks.assemblies.map((q) => q.mark), 'as one who works alone'); ok(other.refFiles.get(hash) === packed, 'with the drawing');
  // the marks and places on every grid
  const row1 = (k) => A.marks.assemblies.find((r) => r.ids.includes(id[k])), place = (k) => Sp.placeRows(m.state, A.built, [id[k]], A.marks)[0]; eq(['c1', 'c3', 'c4'].map((k) => place(k).place), ['P/11', 'R-A/R-R1', 'R-A/R-R2'], 'places'); eq([row1('c3').mark, row1('c4').mark], [row1('c3').mark, row1('c3').mark], 'two equal columns, turned as their rays, have one mark');
  ok(['c3', 'c4'].every((k) => /^COL-\d+\/\d$/.test(A.marks.byRule.posOf(id[k]))) && A.marks.byRule.posOf(id.c3) !== A.marks.byRule.posOf(id.c4), 'and each its own position');
  const words = (s) => s.sheets.flatMap((q) => q.items).filter((i) => i.k === 'text').map((i) => i.s), W1 = words(A.set); ok(['11', 'P', 'R-R1', 'R-A'].every((w) => W1.includes(w)) && W1.some((w) => w.startsWith(row1('c3').mark + '/')) && W1.some((w) => w === 'Grid R: its center is at x −20000, y 3000 from A/1, its line R-R1 at 15° from the X direction, counter-clockwise'), 'the sheets name the lines of every grid and the position of each piece', W1.filter((w) => /^Grid/.test(w)).slice(0, 4).join(' | '));
  // sent out
  const shop = Sh.shopSet(A.built, A.marks, { state: m.state }), sheets = [...A.set.sheets, ...shop.sheets], nc = ncSet({ built: A.built, marks: A.marks, order: 'X', opt: { ...NC_DEFAULTS, each: 'piece' } }), sched = Rb.bendingSchedule(m.state.footings);
  ok(nc.files.length > 10 && new Set(nc.files.map((f) => f.name.toLowerCase())).size === nc.files.length && ['c1', 'c3', 'c4'].every((k) => nc.files.some((f) => f.name === A.marks.byRule.posOf(id[k]).replace('/', '-') + '.nc1')), 'an NC file for each piece, by its position', ['c1', 'c3', 'c4', 'b2'].map((k) => A.marks.byRule.posOf(id[k])) + ' ' + nc.files.map((f) => f.name).join().slice(0, 300));
  const pdf = await toPdf(sheets); ok(pdf.bytes?.length > 50000 && !pdf.missing?.size && !pdf.missing?.length, 'PDF', shape([pdf.bytes?.length, pdf.missing])); ok(sheets.every((s) => { const d = sheetDxf(s); return /EOF\s*$/.test(typeof d === 'string' ? d : d.text || new TextDecoder().decode(d.data || d)); }), 'DXF of every sheet');
  const ifc = String(writeIfc(m.state, A.built, A.marks, sched, { now: new Date('2026-01-01T00:00:00Z') })), api = new (await load('ifc/api.js')).IfcAPI(); await api.Init(); const r = await (await load('ifc-import.js')).importIfc(await load('ifc/api.js'), api, new TextEncoder().encode(ifc)); eq([r.state.moreGrids?.length, r.state.members.filter((q) => q.type !== 'plate').length, r.state.members.filter((q) => q.finish === 'Galvanized').length], [2, m.state.members.length, 4], 'IFC there and back');
  const lists = listSheets({ state: m.state, built: A.built, marks: A.marks, schedule: sched, nest: Ns.nestBars(Ns.piecesFromMarks(A.marks, A.built)) }); ok(lists.length > 2 && shape(lists).includes(row1('c3').mark), 'lists'); const kiss = kissFile(m.state, A.built, A.marks, { metric: true }); ok((kiss.text || kiss.data || String(kiss)).includes(row1('c3').mark), 'KISS'); ok(shape(steelUsd(A.built, A.marks)).includes(row1('c3').mark), 'USD');
  ok(![...words(shop), ...W1, plainIfc(ifc), shape(lists)].some((w) => /undefined|NaN|\[object/.test(w)), 'no broken word in any of it');
  // issued, and read in another language
  const ids2 = sheets.map((q) => q.id); go('issue', (tx) => { tx.addIssues(Is.planIssue(sheets, [], ids2, { date: '2026-01-02', plain: new Map([...A.set.plain(), ...shop.plain()]) })); tx.keepMarks(K.keptFrom(A.marks, m.state.footings)); });
  const changed = () => { const q = draw(m), all = [...q.set.sheets, ...Sh.shopSet(q.built, q.marks, { state: m.state, issues: m.state.issues }).sheets], stt = Is.sheetStatus(all, m.state.issues); return all.filter((x) => stt.get(x.id).changed).map((x) => x.id); }; eq(changed(), [], 'issued: nothing is said to have changed');
  for (const l of ['es-MX', 'es-ES']) { I18n.init({ strings: { ...strings('en'), ...strings(l) }, locale: l }); eq(changed(), [], 'nor read in ' + l); } I18n.init({ strings: strings('en') });
  go('hide', (tx) => S.setBackground(tx, id.level, { hidden: true, opacity: 0.2 })); eq(changed(), [], 'a background is no part of a sheet'); go('off', (tx) => S.removeBackground(tx, id.side)); eq(changed(), [], 'nor when it is taken out');
  // a copy for 0.10
  const now = look(m), O = olderModel(m, now), o = JSON.parse(O.model.toJSON({ refs: false })); ok(!O.why && o.version < 10 && !['moreGrids', 'workPlanes', 'backgrounds', 'refFiles'].some((k) => k in o) && !o.numbering?.rules, 'the copy for 0.10 has none of it', O.why || o.version); eq([o.members.length, o.connections.length, o.issues.length], [m.state.members.length, m.state.connections.length, m.state.issues.length], 'all the steel and the issues are in it');
  const w8 = (s) => Math.round(build(s).parts.reduce((n, p) => n + p.weight, 0) * 100), om = new Md.Model(); om.load(shape(o)); eq(w8(om.state), w8(m.state), 'the same steel'); ok(m.state.moreGrids.length === 2 && m.state.backgrounds.length === 2 && m.state.numbering.rules, 'and this model keeps all it had');
  // hostile pieces of the same file
  const evil = JSON.parse(json); evil.moreGrids[0].turn = '<script>'; evil.moreGrids.push(...Array(500).fill(evil.moreGrids[1])); evil.workPlanes[0].n = [0, 0, 0]; evil.backgrounds[0].plane = { o: [1e99, 0, 0] }; evil.numbering.rules.sep = '/'; let e2 = null; try { e2 = Md.readModel(evil); } catch (x) { ok(false, 'a spoiled file does not stop it', x.message); } if (e2) { ok(e2.warnings.length >= 3 && e2.state.members.length === m.state.members.length && (e2.state.moreGrids || []).length < 60, 'what is unsound is left out and said', shape([e2.warnings.length, e2.state.moreGrids?.length])); ok(draw(new Md.Model(e2.state)).set.sheets.length > 5, 'and the rest is drawn'); }
}

{ // names that look like the ids of the model go through a shared session as they are, and two people who work at once end with the same model
  const { createLive } = await load('live.js'), wire = [], a = new Md.Model(Md.starterState('Example')), b = new Md.Model(Md.starterState('Example')), LB = createLive(() => b), look2 = (m) => JSON.stringify([m.state.moreGrids, m.state.workPlanes, m.state.backgrounds, m.state.numbering, m.state.members]);
  createLive(() => a).bind({ c: 1, on() {}, localChange: (x) => wire.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const hash = a.refFiles.put(await C.packFile(dxf([line([0, 0], [900, 0], 'm1')])));
  a.change('g', (tx) => tx.putGrid({ ...wing, name: 'a7', x: row(['m1', 'm2', 'p1'], [0, 6000, 13500]), y: row(['a1', 'u2'], [0, 8000]) })); a.change('p', (tx) => tx.putPlane({ name: 'm3', o: [0, 0, 100], u: [1, 0, 0], n: [0, 0, 1] })); a.change('u', (tx) => S.addBackground(tx, rec({ name: 'm1', hash, off: ['m1'] })));
  a.change('n', (tx) => tx.setNumbering({ rules: { v: 1, rows: [{ of: 'part', name: 'm1', pre: 'a', start: 1 }] } })); a.change('m', (tx) => tx.addMember({ type: 'column', name: 'm1', profile: 'W10x49', finish: 'm2', start: [0, 0, 0], end: [0, 0, 3000] }));
  let bad = null; for (const w of wire) { bad ||= LB.validate(w.ops); if (!bad) LB.apply(w.ops, 'remote'); } eq(bad, null, 'let through'); eq(look2(b), look2(a), 'names like ids stay names');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
