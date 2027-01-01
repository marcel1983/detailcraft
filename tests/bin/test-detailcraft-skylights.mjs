#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-skylights.mjs — skylight sheets in a roof or a wall: a piece of a run from support to support and no hole (cover/lay.js), their record, weight and marks, the lists, the drawing, the 3D layer, putting
 * them evenly (cover/sky.js), and that openings of a person and of the building are still told apart. Codes and keys, no sentences. Invented examples only.
 *   node bin/test-detailcraft-skylights.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const I = await load('i18n.js'), t = I.t; I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok([a].flat(3).length === [b].flat(3).length && [a].flat(3).every((v, i) => Math.abs(v - [b].flat(3)[i]) <= tol), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Fa = await load('cover/faces.js'), La = await load('cover/lay.js'), Cb = await load('cover/cover-build.js'), Cr = await load('cover/cover-rec.js'), Pl = await load('cover/place.js'), Mk = await load('cover/marks.js'), Cl = await load('cover/cover-list.js'), Sk = await load('cover/sky.js'), Ed = await load('cover/edges.js'), Cs = await load('cover/cover-sheet.js');

// four columns of 1000, 9000 long, supports every 1500 from 750 on
const S = [750, 2250, 3750, 5250, 6750, 8250].map((s) => ({ s, u0: 0, u1: 4000 })), flat = { ring: [[0, 0], [4000, 0], [4000, 9000], [0, 9000]], supports: S, shape: { cover: 1000, pitch: 200 } };
const lay = (lights, rules = {}, o = {}) => La.layCover({ ...flat, rules: { lap: 200, ...rules }, lights: lights.map((q, i) => ({ u: 1000, w: 1000, n: i + 1, ...q })), ...o }), col = (r, c = 2) => r.pieces.filter((p) => p.col === c).map((p) => [p.s0, p.s1]), why = (r) => r.problems.map((p) => [p.why, p.n]), lit = (r) => r.pieces.filter((p) => p.sky).map((p) => [p.key, p.len, p.sky]);

await part('a light is one piece of a run', () => {
  const r = lay([{ s: 3750, h: 1500 }]); eq(col(r), [[0, 3850], [3650, 5350], [5150, 9000]], 'from support to support, with the laps of the others'); eq([r.pieces.length, lit(r), r.problems], [6, [['2.2', 1700, 1]], []], 'one of six'); near([r.area.covered, r.area.bought].map((v) => v / 1e6), [36, 36.4], 'nothing is a hole', 1e-6); eq(r.joints.map((j) => [j.col, j.s, j.sky]), [[2, 3750, true], [2, 5250, true]], 'its joints are known');
  eq(lay([{ s: 3800, h: 1400 }]).pieces, r.pieces, 'its box only says which piece');
  const a = lay([], { max: 4000 }), b = lay([{ s: 3750, h: 1500 }], { max: 4000 }); eq([a.pieces.length, b.pieces.length, lit(b).length], [12, 12, 1], 'on joints that are there it costs nothing');
  eq(La.layCover({ ...flat, rules: { lap: 200, max: 4000 } }), a, 'no lights and an empty list are the same'); ok(!/sky/.test(JSON.stringify(a)), 'and nothing says so');
  const w = lay([{ u: 0, w: 3000, s: 3750, h: 1500 }]); eq(lit(w).map((q) => [q[0], q[2]]), [['1.2', 1], ['2.2', 1], ['3.2', 1]], 'a box over three sheets is three pieces'); eq(lay([{ w: 499, s: 3750, h: 1500 }]).problems, [{ why: 'sky-off', n: 1 }], 'one that no sheet has its middle in is told');
  eq(lit(lay([{ s: 2250, h: 3000 }])), [['2.2', 3200, 1]], 'over two spans it is still one piece');
  const k = lay([{ s: 2250, h: 1500 }, { s: 5250, h: 1500 }, { u: 2000, s: 2250, h: 1500 }, { u: 2000, s: 3750, h: 1500 }, { u: 2000, s: 5250, h: 1500 }]); eq([col(k, 2).length, col(k, 3).length, lit(k).length], [5, 5, 5], 'columns with the same joints and other lights are not taken for each other');
});

await part('what cannot be', () => {
  const two = lay([{ s: 2250, h: 1500 }, { s: 3750, h: 1500 }]); eq([col(two).length, why(two)], [4, []], 'two that share a support'); eq(why(lay([{ s: 2250, h: 1500 }, { s: 3750, h: 1500 }, { s: 3750, h: 1500 }])), [['sky-twice', 3]], 'the same one twice');
  const off = lay([{ s: 3700, h: 100 }]); eq([why(off), off.pieces.length], [[['sky-off', 1]], 4], 'not between two supports: plain sheets'); eq(why(lay([{ u: 0, w: 4000, s: 3700, h: 100 }])), [['sky-off', 1]], 'told once, over how many columns it goes');
  const top = lay([{ s: 6750, h: 1500 }]); eq(why(top), [['sky-edge', 1]], 'the sheet above is on one purlin only'); near(top.pieces.find((p) => p.key === '2.3').len, 850, 'and 850 long'); eq(top.problems[0].row, 3, 'which one is said');
  const long = lay([{ s: 2250, h: 4500 }, { s: 750, h: 1500 }], { max: 4000 }); eq([why(long).filter((q) => q[0] === 'sky-long'), lit(long).map((q) => q[2])], [[['sky-long', 1]], [2]], 'longer than the longest: not made, and the other one is'); ok(long.pieces.every((p) => p.len <= 4000), 'no sheet is too long for it');
  const seam = lay([{ s: 3750, h: 1500 }, { s: 6750, h: 1500 }], { one: true }); eq([why(seam), seam.pieces.length], [[['sky-seam', 1], ['sky-seam', 2]], 4], 'a standing seam has no end lap');
  const hole = (a, b, c = 1000, d = 2000) => ({ holes: [[[c, a], [d, a], [d, b], [c, b]]] }), L = [{ s: 3750, h: 1500 }]; eq([why(lay(L, {}, hole(4000, 4800))), why(lay(L, {}, hole(4000, 4800, 1500, 1800)))], [[['sky-off', 1]], [['sky-off', 1]]], 'nor is one made over an opening, whole or in part'); eq(lit(lay(L, {}, hole(0, 2000))).length, 1, 'over a door it is');
  eq(why(lay(L, { min: 2000, max: 5000 })), [], 'the shortest sheet is not asked of a light'); eq(why(lay(L, { ends: 'butt' })), [], 'butt joints'); eq(col(lay(L, { ends: 'butt' }))[1], [3750, 5250], 'have no laps');
});

await part('a light beside an end', () => {
  const end = (to, light, rules = {}, o = {}) => lay([light], rules, { ring: [[0, 0], [4000, 0], [4000, to], [0, to]], ...o }), top = { s: 6750, h: 1500 }, r = end(8300, top); eq([col(r), r.joints.map((j) => j.s), r.problems], [[[0, 6850], [6650, 8300]], [6750], []], 'no room for a lap above it: it goes on to the end, and no strip lies on it');
  eq(r.pieces.find((p) => p.sky).ends, ['joint', 'edge'], 'there it has an edge'); eq(col(end(8350, top)).length, 2, 'half a lap and no more is no room'); eq(col(end(8400, top)), [[0, 6850], [6650, 8350], [8150, 8400]], 'a little more is'); eq(col(end(8300, top, { ends: 'butt' })), [[0, 6750], [6750, 8250], [8250, 8300]], 'butt joints need none');
  eq(col(lay([{ s: 750, h: 1500 }], {}, { supports: [{ s: 60, u0: 0, u1: 4000 }, ...S] })).length, 3, 'one away from the eave is as it was'); eq(col(lay([{ s: 60, h: 690 }], {}, { supports: [{ s: 60, u0: 0, u1: 4000 }, ...S] })), [[0, 850], [650, 9000]], 'at the eave too');
  eq([col(end(8300, top, { joints: { 2: [6750, 8250] } })), col(end(8300, top, { joints: { 2: [3750, 8250] } }))], [[[0, 6850], [6650, 8300]], [[0, 3850], [3650, 6850], [6650, 8300]]], 'also with joints by hand'); eq(why(end(8300, top, { max: 1640 })).filter((q) => q[0] === 'sky-long'), [['sky-long', 1]], 'its whole length is what may be too long');
  const over = lay([{ s: 2250, h: 1500 }], {}, { holes: [[[1000, 1000], [2000, 1000], [2000, 2200], [1000, 2200]]] }); eq(over.pieces.filter((p) => p.sky).map((p) => [p.s0, p.s1, p.notches.length]), [[2200, 3850, 0]], 'over a window it begins at its edge and does not hang into it');
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }, bad = []; for (let i = 0; i < 3000; i++) { const s = [20 + rnd(400)]; while (s.at(-1) < 7000) s.push(s.at(-1) + 150 + rnd(1800)); const to = s.at(-1) + 2 + rnd(400), k = rnd(s.length - 1), q = end(to, { s: s[k], h: s[k + 1] - s[k] }, { max: 3000 + rnd(9000) }, { supports: s.map((v) => ({ s: v, u0: 0, u1: 4000 })) }); for (const p of q.pieces) if (p.sky && (p.s0 < 0 || p.s1 > to)) bad.push([s, to, k]); if (Math.abs(q.area.covered - 4000 * to) > 10) bad.push(['area', s, to]); } eq(bad.slice(0, 2), [], 'of 3000 at random none goes past the end');
});

await part('joints moved by hand', () => {
  const at = (light, by) => lay([light], { joints: { 2: by } }).joints.filter((j) => j.col === 2).map((j) => j.s); eq(at({ s: 3750, h: 1500 }, [2250]), [2250, 3750, 5250], 'they stay, with those of the light'); eq(at({ s: 2250, h: 3000 }, [3750, 6750]), [2250, 5250, 6750], 'but for what lies inside it'); eq(at({ s: 2250, h: 1500 }, [2250]), [2250, 3750], 'one place is one joint');
});

const FLAT = { o: [0, 0, 5000], u: [1, 0, 0], s: [0, 1, 0] }, WALL = { o: [0, 0, 0], u: [1, 0, 0], s: [0, 0, 1] }, rec = (o = {}) => ({ kind: 'roof', shape: 'R101', t: 0.5, plane: FLAT, outline: [[0, 0], [8064, 0], [8064, 9000], [0, 9000]], ...o }), L1 = { kind: 'skylight', u: 1008, s: 3000, w: 1008, h: 1500 };
await part('the record', () => {
  const w = Cr.cleanCover(rec({ open: [L1], sky: { made: ' GRP ', t: 1.5, kg: 1.8, colour: 'clear', x: 1 } })); eq(w.sky, { made: 'GRP', t: 1.5, kg: 1.8, colour: 'clear' }, 'its four words'); eq(Cr.checkCover(rec({ sky: { t: 0 } })).why, 'range', 'a thickness of nothing'); eq(Cr.checkCover(rec({ sky: { kg: 500 } })).vars.field, 'sky.kg', 'a weight that is none, and which field'); eq('sky' in Cr.cleanCover(rec({ sky: { made: '', t: null } })), false, 'an empty one is left out');
  eq(Cr.patchCover(w, { sky: { kg: 2 } }).w.sky, { made: 'GRP', t: 1.5, kg: 2, colour: 'clear' }, 'one field alone'); eq(Cr.patchCover(w, { sky: { kg: null } }).w.sky, { made: 'GRP', t: 1.5, colour: 'clear' }, 'taken away'); eq('sky' in Cr.patchCover(w, { sky: null }).w, false, 'and all of it');
  const d = Cr.cleanCover(rec({ kind: 'deck', open: [L1], sky: { kg: 2 } })); eq([d.open[0].kind, 'sky' in d], ['hole', false], 'a deck has none'); eq([rec(), rec({ open: [{ ...L1, kind: 'hole' }] }), rec({ open: [L1] }), rec({ sky: { kg: 1 } })].map((q) => Cr.usesSkylights({ covers: [Cr.cleanCover(q)] })), [false, false, true, true], 'which files have them'); eq(Cr.usesSkylights({}), false, 'none');
  eq([Cr.holesOf({ open: [L1, { ...L1, kind: 'door' }] }).map((o) => o.kind), Cr.lightsOf({ open: [{ ...L1, kind: 'door' }, L1] }).map((q) => q.n), Cr.holesOf({}), Cr.lightsOf(null)], [['door'], [2], [], []], 'holes and lights apart'); eq(Cr.cleanCover(w), w, 'read again it is the same');
  eq(Pl.reshape(w, 'R72').sky, { kg: null }, 'for another shape its weight does not stay'); eq('sky' in Pl.reshape(Cr.cleanCover(rec()), 'R72'), false, 'and without one nothing is said');
});

const hall = (o = {}) => { const m = new Md.Model(Md.starterState('Hall')); let id; m.change('b', (tx) => { id = Ge.putGen(tx, { rec: { kind: 'portal', bays: '2x6000', ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', ...o }, tr: t }).id; }); return { m, id }; };
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; };
const clad = (h, face, o = {}) => { const f = Fa.allFaces(h.m.state, Bu.build(h.m.state)).find((q) => q.on.face === face); return h.m.change('c', (tx) => tx.addCover({ ...Pl.recordOf(f, { shape: 'R101', t: 0.5 }), ...o })); };
/** A slope with three lights, over its third span. */
const roof = (o = {}, sky) => { const h = hall(), id = clad(h, 'S1', { over: { eave: 50 }, ...o }), m0 = built(h.m).covers.get(id), q = Sk.skyEvenly(m0, { every: 4, first: 2, spans: [3] }); h.m.change('o', (tx) => tx.editCover(id, { open: q.open, ...(sky ? { sky } : {}) })); return { ...h, gen: h.id, id, m0, q }; };

await part('a roof with three', () => {
  const X = roof(), M = built(X.m).covers.get(X.id), orders = {}; for (const p of M.laid.pieces) orders[p.order] = (orders[p.order] || 0) + 1; eq([X.m0.laid.pieces.length, M.laid.pieces.length, M.problems], [12, 18, []], '12 sheets become 18'); near([X.q.open[0].s, X.q.open[0].s + X.q.open[0].h], [3307.008, 4710.511], 'between two purlins'); eq(orders, { 1604: 3, 3641: 3, 4611: 3, 9455: 9 }, 'as long as worked by hand');
  near([M.metres, M.sky.metres, M.sky.n], [109.851, 4.812, 3], 'metres of each', 0.001); near(M.weight, 525.6, 'the weight is of the steel', 0.1); eq([M.sky.metre, M.sky.weight, M.longest], [null, null, 9455], 'theirs is not given'); eq([M.holes.length, M.clear.length], [0, 0], 'none is a hole');
  const sum = Pl.sumUp([M]); near([sum.metres, sum.weight, sum.noSky], [114.663, 525.6, 3], 'the sum says what is not in it', 0.1); eq('noSky' in Pl.sumUp([X.m0]), false, 'and nothing without them');
  const [N] = [...built(roof({}, { kg: 1.5, made: 'GRP', t: 1.2 }).m).covers.values()]; near([N.sky.weight, N.weight], [7.2, 532.8], 'typed: 1.5 kg for a metre', 0.1); eq(N.sky.t, 1.2, 'its own thickness'); const [Z] = [...built(roof({ t: undefined }, { kg: 1.5 }).m).covers.values()]; eq([Z.weight, Z.metre], [null, null], 'without the weight of the steel there is no total');
});

await part('marks and lists', () => {
  const X = roof({}, { made: 'GRP' }), b = built(X.m), K = Mk.coverMarks(X.m.state, b), G = { state: X.m.state, built: b }; eq(K.rows.map((k) => [k.mark, k.ids.length, !!k.sky]), [['RS1', 8, false], ['RS2', 3, false], ['RS3', 3, false], ['RS4', 1, false], ['SK1', 3, true]], 'one mark for the three'); eq([K.rows[4].t, K.rows[4].metre, K.rows[4].made, 'sky' in K.rows[0]], [null, null, 'GRP', false], 'nothing of the steel is said of them');
  const cache = new Map(), Q = roof({}, { kg: 1.5, colour: 'clear' }), kept1 = () => { const q = Bu.build(Q.m.state); return Cb.coversMade(Q.m.state, q, { cache }).get(Q.id); }, first = kept1(); Q.m.change('c', (tx) => tx.editCover(Q.id, { sky: { colour: 'white' } })); eq([first.sky.colour, kept1().sky.colour], ['clear', 'white'], 'another colour of theirs is not kept from before'); Q.m.change('c', (tx) => tx.editCover(Q.id, { colour: 'Red' })); const last = kept1(); ok(last.laid === kept1().laid && last.w.colour === 'Red', 'one of the steel lays nothing again');
  const P = hall(), id = clad(P, 'S1', { over: { eave: 50 } }), b0 = built(P.m), kept = Mk.keptCovers(P.m.state, b0, null), T0 = Cl.coverTables({ state: P.m.state, built: b0 })[0], KEYS = ['sky.step', 'sky.noweight', 'sky.screws'].map((k) => t(k)); ok(!T0.notes.some((s) => KEYS.includes(s)), 'nothing is said of them where there are none');
  P.m.change('i', (tx) => tx.keepMarks(kept)); P.m.change('o', (tx) => tx.editCover(id, { open: X.q.open })); eq(Mk.coverMarks(P.m.state, built(P.m)).rows.filter((k) => k.len === 9455).map((k) => k.mark), ['RS1', 'RS2'], 'issued marks hold');
  const C = Cl.countCovers(G); eq([C.sum.n, C.sum.noSky, C.blank.length], [18, 3, 0], 'all are counted'); near([C.sum.kg, C.sum.metres], [525.6, 114.663], 'the total is of the steel', 0.1); eq(C.rows[4].kg, null, 'its own row is empty');
  const T = Cl.coverTables(G)[0], row = T.sheets.find((r) => r[0] === 'SK1'); eq([row[1], Cl.shapeText(K.rows[0])], [t('sky.row', { shape: K.rows[4].shape }) + ', GRP', K.rows[0].shape], 'it says what it is'); ok(KEYS.every((s) => T.notes.includes(s)), 'and not to step on it', T.notes); const csv = Cl.coverCsv(G); ok(csv.includes(KEYS[0]) && csv.includes('SK1'), 'so does the CSV');
  const Y = roof({}, { kg: 1.5 }), D = Cl.countCovers({ state: Y.m.state, built: built(Y.m) }); near([D.sum.kg, D.rows[4].kg], [532.8, 7.2], 'with its weight', 0.1); eq('noSky' in D.sum, false, 'nothing is missing');
});

await part('a report of a person’s own', async () => {
  const X = roof({}, { kg: 1.5 }), O = await load('orep-rows.js'), R = O.rowsOf('sheets', { state: X.m.state, built: built(X.m) }), q = R.rows.filter((r) => r.mark === 'SK1'); eq(q.length, 3, 'one by one'); near(q[0].weight, 1.604 * 1.5, 'with their own weight', 0.001); eq(q[0].shape, t('sky.row', { shape: R.rows[0].shape }), 'called what they are'); const bare = roof(), B = O.rowsOf('sheets', { state: bare.m.state, built: built(bare.m) }), none = (l) => l.some((s) => s.s === t('sky.noweight') && s.f === 'weight'); eq([none(B.notes), none(R.notes)], [true, false], 'that their weight is not given is said, and only then'); ok(R.notes.includes(t('sky.step')), 'not to step on them'); near(R.rows.reduce((s, r) => s + r.weight, 0), 532.8, 'the same total', 0.1);
});

await part('openings are told apart', () => {
  const h = hall({ doors: 'L1 3000x3000' }), id = clad(h, 'L'), M0 = built(h.m).covers.get(id), sup = [...new Set(M0.supports.map((q) => q.s))].sort((a, b) => a - b), door = M0.clear[0].map((p) => p[0]), free = M0.laid.pieces.filter((p) => p.kind === 'whole' && (p.u0 > Math.max(...door) + 100 || p.u1 < Math.min(...door) - 100)), a = free[1], z = free.at(-1);
  const win = { kind: 'window', u: a.u0, s: 1000, w: 1000, h: 900 }, light = { kind: 'skylight', u: z.u0, s: sup[0], w: 1008, h: sup[1] - sup[0] };
  for (const open of [[win, light], [light, win]]) {
    h.m.change('o', (tx) => tx.editCover(id, { open })); const b = built(h.m), M = b.covers.get(id), E = Ed.edgesOf(b.covers), n = (k) => E.runs.filter((r) => r.edge === k).length; eq([M.clear.length, M.laid.pieces.filter((p) => p.sky).length], [2, 1], 'the door and the window are holes, the light is not'); eq([n('head'), n('jamb'), n('sill')], [2, 4, 1], 'a door has no sill, a window has'); near(E.runs.find((r) => r.edge === 'sill').len, 1000, 'its own');
    ok(Cs.detailsOf(M).some((d) => d.key === 'head' && d.door), 'the detail is of the door'); eq(Pl.byPoints(M.w, M).open.map((o) => o.kind).sort(), ['door', 'skylight', 'window'], 'without the building each is there once');
    h.m.change('gone', (tx) => Ge.dropGen(tx, h.id)); eq(h.m.state.covers[0].open.map((o) => o.kind).sort(), ['door', 'skylight', 'window'], 'also when it goes'); h.m.undo();
  }
  const was = { plane: WALL, outline: [[0, 0], [8000, 0], [8000, 5000], [0, 5000]], doors: [[1000, 0, 1000, 2000], [3000, 1000, 1500, 1200]] }, q = Cr.letGo(Cr.cleanCover({ kind: 'wall', shape: 'R101', on: { gen: 'z1', face: 'L' }, was })); eq(q.open.map((o) => [o.kind, o.s]), [['door', 0], ['window', 1000]], 'a hole of the building that begins above the floor is a window');
  const E = Ed.edgesOf(new Map([['l1', { id: 'l1', kind: 'wall', w: { open: [] }, plane: WALL, ring: was.outline, rules: {}, clear: [[[3000, 1000], [4500, 1000], [4500, 2200], [3000, 2200]]], holes: [], laid: { pieces: [] } }]])); near(E.runs.filter((r) => r.edge === 'sill').map((r) => r.len), [1500], 'and has its sill trim');
});

await part('divide, mirror, let go', () => {
  const X = roof(), M = built(X.m).covers.get(X.id), n = (m) => m.laid.pieces.filter((p) => p.sky).length, b = Bu.build(X.m.state), face = { plane: M.plane, ring: M.ring, holes: [], edges: M.edges }, make = (r) => { ok(r.ok, 'a record', r); return Cb.makeCover(X.m.state, b, r.w, face); };
  for (const k of [2, 3, 6]) { const u = M.laid.pieces.find((p) => p.col === k).u1, r = Pl.divide(M, u), L = make(Cr.patchCover(M.w, r.patch)), R = make(Cr.checkCover(r.more)); eq([n(L) + n(R), [...L.problems, ...R.problems].filter((p) => p.why.startsWith('sky')).length, (L.w.open?.length || 0) + (R.w.open?.length || 0)], [3, 0, 3], 'divided after sheet ' + k + ': each light once'); }
  const p2 = M.laid.pieces.find((p) => p.col === 2), wide = { ...M, w: { ...M.w, open: [{ kind: 'skylight', u: M.laid.pieces[0].u0, s: 3307.008, w: 4032, h: 1403.5 }] } }, r = Pl.divide(wide, p2.u1); eq([r.patch.open.length, r.more.open.length], [1, 1], 'a box over the cut is in both'); eq(n(make(Cr.patchCover(wide.w, r.patch))) + n(make(Cr.checkCover(r.more))), 4, 'and each of its sheets once');
  const back = (w) => ({ plane: w.was.plane, ring: w.was.outline, holes: [], edges: M.edges }), W = Cr.moveCover(M.w, (p) => [-p[0], p[1], p[2]], true); eq([W.open.length, Cr.lightsOf(W).length], [3, 3], 'mirrored it has them'); const V = La.layCover({ ring: back(W).ring, lights: Cr.lightsOf(W), supports: M.supports.map((q) => ({ ...q, u0: -q.u1, u1: -q.u0 })), shape: M.shape, rules: Cr.rulesOf(W, M.shape, 10) }); eq([V.pieces.filter((p) => p.sky).map((p) => p.len), V.problems], [M.laid.pieces.filter((p) => p.sky).map((p) => p.len), []], 'and they are laid');
  const j = Pl.jointsOf(M, '2.1')[0]; eq(Pl.moveJoint(M, j, 2000), null, 'the joint of a light is not moved: the light is');
  const H = Cb.makeCover(X.m.state, b, { ...M.w, max: 7000 }, face), g = Pl.jointsOf(H).find((q) => q.cols.length > 3), to = Pl.moveJoint(H, g, g.s - 1400); ok(to && Object.keys(to.patch.joints).length >= 9 && !H.laid.joints.some((q) => q.sky && to.patch.joints[q.col]?.some((s) => Math.abs(s - q.s) < 1)), 'those of the others are, and a light writes none of its own', [g, to]);
  X.m.change('gone', (tx) => Ge.dropGen(tx, X.gen, { steel: false })); const Q = built(X.m).covers.get(X.id); eq([n(Q), Q.problems.filter((p) => p.why.startsWith('sky'))], [3, []], 'when the form lets go they are where they were');
});

await part('a purlin near the ridge', () => {
  const X = hall({ pr: 50 }), id = clad(X, 'S1', { over: { eave: 50 } }), M = built(X.m).covers.get(id), q = Sk.skyEvenly(M, { every: 4, first: 2, spans: [Sk.spansIn(M).length] }); X.m.change('o', (tx) => tx.editCover(id, { open: q.open })); const N = built(X.m).covers.get(id), hi = Math.max(...N.laid.pieces.filter((p) => !p.sky).map((p) => p.s1)); eq([N.sky.n, N.laid.pieces.filter((p) => p.sky).every((p) => p.s1 === hi), N.problems], [3, true, []], 'a purlin 50 from the ridge: the lights end with the sheets');
});

await part('putting them evenly', () => {
  const X = roof(), M = X.m0; eq([Sk.spansIn(M).length, Sk.skyProposal(M)], [6, { every: 4, first: 2, spans: [4] }], 'six spans: the fourth'); eq([Sk.spansFor(6, 2), Sk.spansFor(10, 3), Sk.spansFor(2), Sk.spansFor(1), Sk.spansFor(0)], [[3, 5], [3, 6, 8], [2], [1], []], 'rows, never the first and the last');
  const at = (q) => q.open.map((o) => M.laid.pieces.find((p) => Math.abs(p.u0 - o.u) < 1).col), one = Sk.skyEvenly(M, Sk.skyProposal(M)); eq([at(one), one.n], [[2, 6, 10], 3], 'every fourth from the second'); const two = Sk.skyEvenly(M, { every: 4, first: 2, spans: [3, 5] }); eq(two.n, 6, 'two rows');
  eq(at(Sk.skyEvenly(M, { every: 1, first: 11, spans: [4] })), [11], 'the ripped sheet gets none'); const again = { ...M, w: { ...M.w, open: one.open } }; eq(Sk.skyEvenly(again, Sk.skyProposal(M)).n, 0, 'those that are there are left out'); eq(Sk.skyEvenly(again, { every: 2, first: 2, spans: [4] }).open.length, 5, 'and the rest comes to them');
  eq([Sk.skyEvenly(M, { every: 4, first: 99, spans: [4] }), Sk.skyEvenly(again, Sk.skyProposal(M)).last], [{ open: [], n: 0, last: 11 }, undefined], 'a number that no whole sheet has is told apart from a place that is taken');
  const full = { ...M, w: { ...M.w, open: Array.from({ length: 198 }, () => ({ kind: 'hole', u: 0, s: 0, w: 50, h: 50 })) } }; eq(Sk.skyEvenly(full, Sk.skyProposal(M)), { why: 'sky-many', vars: { n: 200 } }, '201 openings: refused, and nothing is cut off');
  const b = Cb.makeCover(X.m.state, Bu.build(X.m.state), { ...M.w, open: two.open }, { plane: M.plane, ring: M.ring, holes: [], edges: null }); eq([b.sky.n, b.problems], [6, []], 'all of them are made');
  const u = M.laid.pieces.find((p) => p.col === 5).u0, box = [u, 3307.008, 1008, 1403.503]; near(Object.values(Sk.skyAt(M, { u: u + 50, s: 3400, w: 900, h: 1200 })), box, 'one drawn by hand is put on the sheet and the purlins'); near(Object.values(Sk.skyAt(M, { u: u + 300, s: 3900, w: 100, h: 100 })), box, 'a small one means the span it is in'); eq([Sk.skyAt(M, { u: 50000, s: 3400, w: 900, h: 1200 }), Sk.skyAt({ ...M, rules: { ...M.rules, one: true } }, { u, s: 3400, w: 900, h: 1200 })], [null, null], 'beside the roof, and on a standing seam, there is none');
  const h = hall({ doors: 'L1 3000x3000' }), id = clad(h, 'L'), W = built(h.m).covers.get(id), q = Sk.skyEvenly(W, { every: 1, first: 1, spans: [1, 2] }), Z = Cb.makeCover(h.m.state, Bu.build(h.m.state), { ...W.w, open: q.open }, { plane: W.plane, ring: W.ring, holes: W.clear, edges: null }); ok(q.n > 0 && q.n < 22, 'a wall: none where the door is', q.n); eq([Z.sky?.n, Z.problems.filter((p) => p.why === 'sky-off')], [q.n, []], 'and every one is made');
});

await part('the drawing', async () => {
  const Dr = await load('drawings.js'), Mr = await load('marks.js'), Nm = await load('numbering.js'), set = (m, o) => { const b = built(m); return Dr.drawingSet(m.state, b, (Nm.markParts || Mr.markParts)(b), o).sheets.filter((s) => s.kind === 'cover'); }, texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), thin = (s) => s.items.filter((i) => i.k === 'path' && i.w === 0.09).length;
  const X = roof({ fix: { ends: 4, field: 4, stitch: 600 }, max: 7000 }, { made: 'GRP' });
  for (const paper of ['A4', 'A3', 'A1']) {
    const A = set(X.m, { paper }); ok(A.length && A.every((s) => texts(s).includes(t('sky.step'))), paper + ': each sheet says not to step on it', A.map(texts)); ok(A[0].coverMarks.includes('SK1') && texts(A[0]).some((s) => s === 'SK1' || s.endsWith(' SK1')), 'its mark is on it'); ok(thin(A[0]) > 10, 'hatched', thin(A[0]));
    ok(A.every((s) => s.items.every((i) => (i.pts || [i.c || [i.x, i.y]]).every(([x, y]) => x >= 5 && y >= 5 && x <= s.w - 5 && y <= s.h - 5))), 'nothing is outside the frame');
  }
  for (const paper of ['A4', 'A3', 'A1']) { const [A] = set(X.m, { paper }), T = A.items.filter((i) => i.k === 'text'), at = (s) => T.find((i) => i.s === s), sec = A.items.filter((i) => i.dimRec && i.vw === 'cover' && Math.abs(i.pts[0][0] - i.pts[1][0]) < 1e-6), laps = A.dims.filter((d) => d.dir === 'v' && d.view === 'cover').map((d) => d.value); ok(laps.filter((v) => v === 200).length === 2 && laps.includes(1204), paper + ': the laps of the lights and what is between them', laps);
    const f = T.find((i) => i.s === '1204'), line = sec.find((i) => i.dim[0] === f.dim[0]), y = line.pts.map((p) => p[1]), led = A.items.find((i) => i.k === 'path' && i.w === 0.13 && !i.dimRec && i.dim?.includes(f.dim[0]) && Math.abs(i.pts[0][0] - line.pts[0][0]) < 0.01); ok(led ? Math.abs(led.pts[0][0] - line.pts[0][0]) < 0.01 && Math.abs(led.pts[0][1] - (y[0] + y[1]) / 2) < 0.01 : f.y > Math.min(...y) && f.y < Math.max(...y) && Math.abs(f.x - line.pts[0][0]) < 2, paper + ': 1204 is at its place or has a line to it', [f.x, f.y, line.pts]);
    ok(at(t('sky.step')).y - at(t('clist.screws')).y > 5, paper + ': the words about the lights stand apart from the next heading'); }
  const text = texts(set(X.m, { paper: 'A1' })[0]).join(' '); ok(text.includes(t('cover.v.open.skylight')) && text.includes('GRP'), 'its row says what it is', text);
  const M = built(X.m).covers.get(X.id), e = Cs.detailsOf(M).find((q) => q.key === 'endlap'); ok(M.laid.joints.some((q) => !q.sky && q.s === e.at), 'the end lap is that of two steel sheets', e);
  X.m.change('o', (tx) => tx.editCover(X.id, { open: null, sky: null })); ok(set(X.m).every((s) => !texts(s).includes(t('sky.step')) && !thin(s)), 'nothing of it without one');
});

await part('in the 3D view', async () => {
  ok(/this\.mats\.sky\s*=/.test(fs.readFileSync(path.join(APP, 'view3d.js'), 'utf8')), 'the real view has their material');
  const THREE = await import('three'), { CoverLayer } = await load('cover/cover-view.js'), mats = Object.fromEntries(['pick', 'pickSky', 'cover', 'sky', 'pickLine', 'edge', 'pickGlass', 'markFill', 'markLine'].map((k) => [k, new THREE.Material()])), view = { scene: new THREE.Scene(), mats, selection: [], built: null, hiddenPhases: new Set(), off: null, render() {} }, L = new CoverLayer(view, 0.001), X = roof(), near1 = { sees: () => true, px: () => 0.1 }; view.built = built(X.m); L.sync();
  const of = (mat) => { let n = 0; L.group.traverse((o) => { if (o.isInstancedMesh && o.material === mat) n += o.count; }); return n; }; eq([of(mats.cover), of(mats.sky)], [15, 3], 'their own look'); view.selection = [{ kind: 'cover', id: X.id }]; L.lit(); eq([of(mats.pick), of(mats.pickSky), of(mats.sky)], [15, 3, 0], 'selected with the rest, and told from the steel ones'); view.selection = []; L.lit(); L.look(near1); eq(L.drawn().ribs, 18, 'with the same ribs');
  L.show([view.built.covers.get(X.id)]); eq(of(mats.pickGlass), 18, 'tried as any other'); L.show([]);
  X.m.change('h', (tx) => tx.editCover(X.id, { siteHole: 200, open: [...X.q.open, { kind: 'hole', u: X.q.open[0].u + 300, s: 3800, w: 150, h: 150 }] })); view.built = built(X.m); L.sync(); L.look(near1); const odd = []; L.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material === mats.sky) odd.push(o); }); ok(odd.length >= 1, 'one with a hole cut on site has it too', odd.length); eq(of(mats.sky), 2, 'beside the two others');
});

await part('the file, the clipboard, two that work on it, and a comparison', async () => {
  const Cp = await load('clipboard.js'), Lv = await load('live.js'), m = new Md.Model(Md.starterState('S')), v = (q) => JSON.parse(q.toJSON()).version, copy = (o) => JSON.parse(JSON.stringify(o)); let id;
  m.change('a', (tx) => { id = tx.addCover({ kind: 'roof', shape: 'R101', plane: { o: [0, 0, 5000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [6000, 0], [6000, 6000], [0, 6000]], open: [{ kind: 'hole', u: 500, s: 500, w: 500, h: 500 }] }); }); const bare = m.toJSON(), ref = [{ kind: 'cover', id }]; eq([v(m), Cp.copyClip(m.state, ref).clip.version], [66, Cp.CLIP_COVER], 'without one both say what they said');
  m.change('s', (tx) => tx.editCover(id, { sky: { made: 'GRP', kg: 2 } })); eq(v(m), 71, 'a material raises it'); m.undo(); eq(m.toJSON(), bare, 'undone, every byte as before'); m.change('l', (tx) => tx.editCover(id, { open: [{ kind: 'skylight', u: 1219, s: 1000, w: 1219, h: 1500 }], sky: { made: 'GRP', t: 1.2, kg: 2, colour: 'Clear' } })); eq([v(m), Md.VERSION_SKY], [71, 71], 'so does a light');
  const n = new Md.Model(Md.starterState('N')); n.load(m.toJSON()); eq(n.state.covers, m.state.covers, 'read back whole'); const { clip } = Cp.copyClip(m.state, ref); eq(clip.version, Cp.CLIP_SKY, 'the clipboard'); let r; n.change('p', (tx) => { r = Cp.pasteInto(tx, Cp.readClip(copy(clip)), [0, 20000, 0]); }); const w = n.state.covers.find((q) => q.id === r.refs[0].id); eq([w.sky, w.open.map((o) => o.kind)], [{ made: 'GRP', t: 1.2, kg: 2, colour: 'Clear' }, ['skylight']], 'pasted with its light and its material');
  const a = new Md.Model(Md.starterState('A')), b = new Md.Model(Md.starterState('B')); for (const q of [a, b]) q.load(m.toJSON()); const sent = [], live = [a, b].map((q) => Lv.createLive(() => q)); live.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  a.change('k', (tx) => tx.editCover(id, { sky: { kg: 3 } })); for (const s of sent.splice(0)) { ok(!live[1].validate(s.ops), 'let in'); live[1].apply(copy(s.ops), 'remote'); } eq(b.state.covers[0].sky, a.state.covers[0].sky, 'the other one has it too');
  for (const l of ['en', 'es-MX', 'es-ES']) { const S1 = JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); eq(['sky.row', 'sky.step', 'sky.noweight', 'sky.screws', 'cover.err.sky-many', ...['off', 'twice', 'long', 'seam', 'edge'].map((k) => 'cover.prob.sky-' + k), ...['made', 't', 'kg', 'colour'].map((k) => 'cover.f.sky.' + k)].filter((k) => !S1[k]), [], l + ': every word'); }
});

console.log(`test-detailcraft-skylights: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
