#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-mesh-points.mjs — welded mesh on a slab drawn by points (rc/mesh-ring.js): cases worked by hand, the slab by size laid both ways, every wire inside the laid area on odd outlines from each start corner, the marks and
 * the list to order, a record from before this was made, a slab over steel deck, the drawing, a mirror, the clash check. Invented examples only.
 *   node bin/test-detailcraft-mesh-points.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.0001) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const M = await load('rc/mesh.js'), G = await load('rc/mesh-ring.js'), El = await load('rc/elements.js'), Rd = await load('rc-detail.js'), Md = await load('model.js'), { build } = await load('build.js'), De = await load('cover/deck.js'), T = await load('transform.js'), Sh = await load('rc/sheets.js'), Pa = await load('paper.js'), Pdf = await load('pdf.js'), Rb = await load('rebar.js'), { ourPieces } = await load('clash-mesh.js'), { runNow } = await load('clash-run.js');
const TYPE = { dL: 8, dC: 8, pL: 200, pC: 200, length: 4800, width: 2400 }, KG = Math.PI / 4 * 64 * 7850e-9, sum = (l, f) => l.reduce((s, x) => s + f(x), 0), ring = (...p) => p, box = (w, h) => ring([0, 0], [w, 0], [w, h], [0, h]);
const L6 = ring([0, 0], [6000, 0], [6000, 2000], [4000, 2000], [4000, 4000], [0, 4000]), lay = (pts, mesh = {}, holes = [], cover = 25) => G.layRing({ U: Math.max(...pts.map((p) => p[0])), V: Math.max(...pts.map((p) => p[1])), t: 150, ring: pts, openings: holes }, { kind: 'slab', cover: { bot: cover, top: cover }, mesh: { bottom: M.cleanMesh({ type: TYPE, ...mesh }).layer } }, 'bottom');
const wires = (p) => [sum(p.runs.L, (w) => w[2] - w[1]), sum(p.runs.C, (w) => w[2] - w[1])].map((v) => Math.round(v * 10) / 10), bare = (L) => L.pieces.map((p) => [p.sheet, p.rect.map((v) => Math.round(v * 10) / 10), wires(p), p.mark]), mesh = (o = {}) => ({ bottom: { type: TYPE, ...o } });
const slab = (o = {}) => { const m = new Md.Model({ ...Md.emptyState('M'), uid: '0123456789abcdef' }); m.change('a', (tx) => tx.addRc({ kind: 'slab', x: 3000, y: 2000, z: 0, L: 6000, B: 4000, t: 150, cover: { top: 25, bot: 25 }, ...o })); return m; }, item = (m) => Rd.rcBuild(m.state).items[0], codes = (it) => it.checks.map((c) => c.code);
/** The area mesh is laid on, in m2: an overlap is once in it. The list, as that of a slab by size, counts it twice. */
const areaOf = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2), laid = (pts, holes = []) => sum(G.laidArea(pts, holes, 25), areaOf) / 1e6;
const inBoth = { x: 0, y: 0, outline: L6, mesh: mesh(), meshPts: true };

await part('by size, both ways', () => {
  const el = item(slab({ mesh: mesh() })), A = el.res.info.mesh[0]; near(A.weight, 110.96, 'as it was', 0.005);
  for (const o of [{}, { startCorner: 1 }, { startCorner: 2, stagger: true }, { startCorner: 3, shift: [300, -500] }, { lapEnd: 400, lapSide: 300, removed: [1], moved: { 0: [-150, 220] } }]) {
    const old = M.layMesh({ U: 6000, V: 4000, t: 150, openings: [[900, 800, 1700, 1500]] }, { kind: 'slab', cover: { bot: 25, top: 25 }, mesh: { bottom: M.cleanMesh({ type: TYPE, ...o }).layer } }, 'bottom'), now = lay(box(6000, 4000), o, [[900, 800, 1700, 1500]]), k = JSON.stringify(o);
    eq(now.pieces.map((p) => [p.sheet, p.rect.map(Math.round), p.nL, p.nC, Math.round(p.area)]), old.pieces.map((p) => [p.sheet, p.rect.map(Math.round), p.nL, p.nC, Math.round(p.area)]), k + ': the same pieces'); near(now.weight, old.weight, k + ': the same weight', 1e-6); eq([now.heights, now.n, now.sheets, now.removed], [old.heights, old.n, old.sheets, old.removed], k + ': heights and counts');
  }
});

await part('by hand', () => {
  const L = lay(L6); M.assignMarks([L]); near(laid(L6), 19.5025, 'an L'); near(L.areaLaid / 1e6, 19.5025 + 0.25 * 1.95 + 0.25 * 3.95, 'and with its two laps'); eq(L.pieces.map(wires), [[59850, 57750], [14000, 15600], [39500, 36000]], 'its wires, sheet by sheet'); near(L.weight, 222700 * KG, 'its weight'); near(L.weight, 87.87, 'in kg', 0.005); near(M.meshList([L]).totals.areaBought / 1e6, 34.56, 'three sheets bought');
  near(laid(L6, [[1000, 1000, 2000, 1600]]), 18.82, 'less an opening 1000 x 600');
  const T = lay(ring([0, 0], [4000, 0], [0, 4000])); near(laid(ring([0, 0], [4000, 0], [0, 4000])), 7.6622, 'a triangle', 0.0001); near(wires(T.pieces[0])[0], 35290, 'its wires along', 2);
  const neck = ring([0, 0], [3000, 0], [3000, 980], [4000, 980], [4000, 0], [7000, 0], [7000, 2000], [4000, 2000], [4000, 1020], [3000, 1020], [3000, 2000], [0, 2000]), N = lay(neck); near(laid(neck), 11.505, 'nothing in a neck 40 wide'); eq(N.pieces.map((p) => [Math.round(p.length), Math.round(p.width)]).filter(([l, w]) => w === 1950).length, N.pieces.length, 'whole at both sides of it');
  const U = lay(ring([0, 0], [4000, 0], [4000, 2000], [2600, 2000], [2600, 500], [1400, 500], [1400, 2000], [0, 2000])); eq(U.pieces.length, 1, 'a U of one sheet is one piece');
  const V = lay(ring([0, 0], [1400, 0], [1400, 30], [2600, 30], [2600, 0], [4000, 0], [4000, 2000], [2600, 2000], [2600, 70], [1400, 70], [1400, 2000], [0, 2000])); M.assignMarks([V]); eq([V.pieces.length, V.pieces.map((p) => p.share), new Set(V.pieces.map((p) => p.sheet)).size], [2, [0.5, 0.5], 1], 'one sheet that falls in two'); near(M.meshList([V]).totals.areaBought / 1e6, 11.52, 'is bought once');
  const S = lay(ring([0, 0], [6000, 0], [6000, 200], [3000, 200], [3000, 3000], [0, 3000])); ok(S.dropped > 0 && S.lost > 0, 'a strip narrower than one pitch is left out, and its area said', [S.dropped, S.lost]); near(S.lost / 1e6, 1.4 * 0.15, 'from where the first sheet ends, 4550 along');
});

await part('odd outlines, from each corner', () => {
  const odd = { L: L6, slant: ring([0, 0], [7000, 900], [9000, 5200], [5200, 7400], [300, 6100]), star: ring([0, 3000], [3000, 2400], [4200, 0], [5300, 2500], [8600, 2900], [6100, 4700], [6900, 8000], [4300, 6000], [1700, 7900], [2500, 4800]) }, hole = [[4000, 3000, 4700, 3800]];
  const cross = (R, p) => { let c = false; R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; }, away = (R, p) => Math.min(...R.map((a, i) => { const b = R[(i + 1) % R.length], d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); }));
  for (const [k, R] of Object.entries(odd)) for (const o of [{}, { startCorner: 1 }, { startCorner: 2, stagger: true }, { startCorner: 3, shift: [350, 125] }, { startCorner: 1, removed: [1], moved: { 0: [200, -90], 2: [-130, 60] } }]) {
    const H = k === 'L' ? [] : hole, F = { O: [0, 0, 0], eu: [1, 0, 0], ev: [0, 1, 0], en: [0, 0, 1], U: Math.max(...R.map((p) => p[0])), V: Math.max(...R.map((p) => p[1])) }, L = lay(R, o, H), name = k + ' ' + JSON.stringify(o); let worst = 0, n = 0, len = 0;
    for (const p of L.pieces) { const W = M.meshWires(F, L, p); len += sum(W, ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])); for (const [a, b] of W) for (let i = 0; i <= 8; i++) { const q = [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]; n++; worst = Math.max(worst, cross(R, q) ? 25 - away(R, q) : 99, ...H.map((h) => 25 - Math.max(h[0] - q[0], q[0] - h[2], h[1] - q[1], q[1] - h[3]))); } }
    ok(worst < 0.01 && n > 500, name + ': every wire keeps its cover', [worst, n]); near(len, sum(L.pieces, (p) => p.wireLength), name + ': and its length is the one that is weighed', 1);
    near(sum(L.pieces, (p) => p.area), sum(L.pieces, (p) => Math.abs(sum(p.outline, (l) => l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2))), name + ': the outlines close, with the holes', 50);
    ok(!o.removed || !L.pieces.some((p) => p.sheet === 1), name + ': what is taken out is not there'); ok(L.pieces.every((p) => { const [a, b] = G.diagonalOf(p); return Math.hypot(b[0] - a[0], b[1] - a[1]) > 100; }), name + ': each has a line across it');
  }
  const hundred = Array.from({ length: 100 }, (_, i) => { const a = i / 50 * Math.PI, r = 20000 - (i % 2) * 1500; return [20000 + r * Math.cos(a), 20000 + r * Math.sin(a)]; }), L = lay(hundred); ok(L.pieces.length > 100 && L.areaLaid > 1.1e9, 'a hundred corners, 40 m across', [L.pieces.length, L.areaLaid]);
});

await part('marks', () => {
  const both = (a, b) => { const l = [lay(a), lay(b)]; M.assignMarks(l); return l; }, [a, b] = both(L6, [...L6].reverse()); const key = (L) => bare(L).map(String).sort(); eq(key(a), key(b), 'an outline listed the other way'); const [c, d] = both(L6, [...L6.slice(2), ...L6.slice(0, 2)]); eq(key(c), key(d), 'and from another corner');
  const tri = ring([0, 0], [2000, 0], [0, 2000]), other = ring([0, 0], [2000, 0], [2000, 2000]), [p, q, r] = (() => { const l = [lay(tri), lay(tri), lay(other)]; M.assignMarks(l); return l.map((x) => x.pieces[0].mark); })(); ok(p === q && p !== r, 'equal cuts share a mark, a mirrored one does not', [p, q, r]);
  const rect = [lay(box(3000, 2000)), M.layMesh({ U: 3000, V: 2000, t: 150, openings: [] }, { kind: 'slab', cover: { bot: 25, top: 25 }, mesh: { bottom: M.cleanMesh({ type: TYPE }).layer } }, 'bottom')]; M.assignMarks(rect); eq(rect[0].pieces[0].mark, rect[1].pieces[0].mark, 'a plain cut has the mark it has in a slab by size');
});

await part('the record', () => {
  const m = slab({ mesh: mesh() }), j = JSON.parse(m.toJSON()); j.rc.elements[0].outline = L6.map(([x, y]) => [x - 3000, y - 2000]); const old = new Md.Model(); old.load(JSON.stringify(j)); const it = item(old); eq([it.res.groups.length, it.res.info.mesh, codes(it).includes('outline-mesh'), G.usesMeshPoints(old.state)], [8, undefined, true, false], 'from before: its bars, and a check that says so');
  const text = old.toJSON(), back = new Md.Model(); back.load(text); eq(JSON.parse(back.toJSON()).rc, JSON.parse(text).rc, 'and it is saved as it was'); ok(!text.includes('meshPts'), 'without the new word');
  const now = slab(inBoth), jt = item(now); eq([now.state.rc.elements[0].meshPts, G.usesMeshPoints(now.state), jt.res.info.mesh.length, jt.res.info.mesh[0].cells], [true, true, 1, true], 'asked for: it is laid'); ok(!jt.res.groups.some((g) => /^bot-/.test(g.role)) && !codes(jt).includes('outline-mesh') && codes(jt).includes('mesh-cut-edge'), 'no bars in that layer', codes(jt)); near(jt.res.info.mesh[0].weight, 87.87, 'as it was by hand', 0.005);
  ok(!slab({ mesh: mesh(), meshPts: true }).state.rc.elements[0].meshPts && !slab({ x: 0, y: 0, outline: L6, meshPts: true }).state.rc.elements[0].meshPts, 'by size, or without mesh, there is nothing to ask for');
  let no = ''; try { slab({ x: 0, y: 0, outline: L6, mesh: mesh() }); } catch { no = 'refused'; } void no; eq([Rd.shapeClash(now.state.rc.elements[0], now.state.rc.elements[0]), Rd.shapeClash({ kind: 'slab' }, { kind: 'slab', outline: L6, mesh: {}, meshPts: true }), Rd.shapeClash({ kind: 'slab' }, { kind: 'slab', outline: L6, mesh: {} })], [null, null, 'outline-mesh'], 'mesh and points together only where it is asked for');
});

await part('over steel deck', () => {
  const floor = (o) => { const m = new Md.Model({ ...Md.emptyState('Deck'), uid: '0123456789abcdef' }); let s; m.change('a', (tx) => { s = tx.addRc({ kind: 'slab', x: 0, y: 0, z: 4000, t: 165.1, L: 6000, B: 4000, outline: L6, meshPts: true, mesh: { ...mesh(), top: { type: TYPE } }, cover: { bot: 25, top: 25 }, ...o }); }); m.change('d', (tx) => { const F = De.slabFace(m.state.rc.elements.find((e) => e.id === s), { deck: { dir: 0 } }); tx.addCover({ kind: 'deck', on: { slab: s }, was: { plane: F.plane, outline: F.ring }, shape: 'C3', t: 0.749, label: '22', deck: { dir: 0 } }); }); return item(m); };
  const a = floor(); eq(a.res.info.mesh.map((L) => L.key), ['top'], 'only the top layer'); ok(codes(a).includes('mesh-deck-bottom') && !codes(a).includes('mesh-deck-low'), 'and a check says why', codes(a)); near(a.res.info.mesh[0].n.outer, 165.1 - 29, 'from the top of the slab');
  ok(codes(floor({ cover: { bot: 25, top: 80 } })).includes('mesh-deck-low'), 'one that would reach under the top of the deck'); ok(!codes(floor({ mesh: { top: { type: TYPE } }, bot: { on: false } })).includes('mesh-deck-bottom'), 'nothing to say where no bottom mesh is asked for');
});

await part('moved and mirrored', () => {
  const m = slab({ ...inBoth, mesh: mesh({ shift: [200, 100] }) }), el = m.state.rc.elements[0], A = item(m).res.info.mesh[0]; m.change('t', (tx) => tx.updateRc(el.id, { rot: 30, x: 5000 })); const B = item(m).res.info.mesh[0]; eq(bare(B), bare(A), 'turned: the same mesh');
  const images = (m) => { const q = item(m).res.info; return q.mesh.flatMap((L) => L.pieces.flatMap((p) => M.meshWires(q.frame, L, p))); }, far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
  for (const [k, xf] of [['moved', T.moveXf(1234.5, -678.9, 321)], ['turned', T.rotateXf([1000, 2000, 0], 37)], ['mirrored', T.mirrorXf([0, 500, 0], [1000, 500, 0])], ['mirrored askew', T.mirrorXf([700, 500, 0], [1566, 1000, 0])]]) for (const o of [{ shift: [200, 100] }, { startCorner: 2, stagger: true, removed: [1], moved: { 0: [30, 40] } }]) {
    const n = slab({ ...inBoth, mesh: mesh(o) }), a = images(n); n.change('move', (tx) => T.transformRefs(tx, tx.s, [{ kind: 'rc', id: n.state.rc.elements[0].id }], xf)); const left = images(n); let hit = 0; eq(left.length, a.length, k + ': as many wires');
    for (const w of a) { const [p, q] = [w[0], w[1]].map((v) => T.applyPt(xf, v)), i = left.findIndex((v) => Math.min(Math.max(far(p, v[0]), far(q, v[1])), Math.max(far(p, v[1]), far(q, v[0]))) < 1); if (i >= 0) { hit++; left.splice(i, 1); } } eq([hit, n.state.rc.elements[0].meshPts], [a.length, true], k + ': every wire at its image');
  }
});

await part('the drawing', () => {
  const TEN = [[-5000, -3000], [1500, -3500], [5000, -500], [5000, 2500], [2500, 2500], [2500, 800], [600, 800], [600, 3300], [-2000, 4000], [-5000, 1800]];
  const sheetOf = (o) => { const m = slab(o), rb = Rd.rcBuild(m.state), it = rb.items[0]; return { it, s: Sh.elementSheet({ el: it.el, res: it.res, marks: Rd.mergeSchedule(Rb.bendingSchedule([]), rb).byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: Pa.paperOf('A3'), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true }) }; };
  for (const [k, o] of [['an L', { x: 0, y: 0, outline: L6 }], ['a U with an opening', { x: 0, y: 0, outline: ring([0, 0], [8000, 0], [8000, 6000], [5500, 6000], [5500, 2000], [2500, 2000], [2500, 6000], [0, 6000]), open: [{ x: 1200, y: 1300, w: 900, h: 700 }] }], ['ten corners', { x: 0, y: 0, outline: TEN }], ['bottom and top', { x: 0, y: 0, outline: TEN, mesh: { ...mesh(), top: { type: TYPE, startCorner: 3 } } }], ['mesh under, bars over', { x: 0, y: 0, outline: L6, top: { on: true } }]]) {
    const { it, s } = sheetOf({ mesh: mesh(), meshPts: true, ...o }), texts = s.items.filter((i) => i.k === 'text'), two = it.res.info.mesh.length > 1, marks = it.res.info.mesh.flatMap((L) => L.pieces.map((p) => p.mark + (two && L.key === 'top' ? ' top' : ''))), put = texts.filter((t) => /^M\d+[a-z]*( top)?$/.test(t.s));
    eq(put.map((t) => t.s).sort(), [...marks].sort(), k + ': each piece with its mark, once'); const laps = texts.filter((t) => /250/.test(t.s) && /lap/i.test(t.s) && !/side/i.test(t.s)).length; ok(laps >= 1, k + ': a lap is written', texts.map((t) => t.s).join('|'));
    const at = put.map((t) => { const w = Pdf.textWidth(t.s, t.h, t.bold), x = t.align === 'center' ? t.x - w / 2 : t.align === 'right' ? t.x - w : t.x; return [x, t.y, x + w, t.y + t.h * 0.7]; }); ok(at.every((a, i) => at.every((b, j) => i >= j || a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1])), k + ': no mark on another', at);
  }
});

await part('the top layer is dashed, as the title says', () => {
  const O = ring([0, 0], [9000, 0], [9000, 6000], [7000, 8000], [0, 8000]), T2 = { type: { ...TYPE }, lapSide: 200, lapEnd: 300, shift: [700, 400] };
  for (const [k, mesh2] of [['both', { bottom: { type: TYPE, lapSide: 200, lapEnd: 200 }, top: T2 }], ['top', { top: T2 }], ['bottom', { bottom: { type: TYPE } }]]) {
    const m = slab({ x: 0, y: 0, outline: O, open: [{ x: 3000, y: 3000, w: 1200, h: 1000 }], meshPts: true, mesh: mesh2 }), rb = Rd.rcBuild(m.state), it = rb.items[0], s = Sh.elementSheet({ el: it.el, res: it.res, marks: Rd.mergeSchedule(Rb.bendingSchedule([]), rb).byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: Pa.paperOf('A1'), textWidth: Pdf.textWidth, w: (q, v) => I.t(q, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true });
    const words = s.items.filter((i) => i.k === 'text').map((i) => i.s), sE = 1 / Number(/1:(\d+)/.exec(words.find((w) => /^Plan 1/.test(w)))[1]), paths = s.items.filter((i) => i.k === 'path'), con = paths.find((p) => p.closed && p.w >= 0.5 && p.pts.length === 5), X = Math.min(...con.pts.map((p) => p[0])), Y = Math.min(...con.pts.map((p) => p[1])), lines = new Map();
    for (const p of paths) if (!p.closed && p.w === 0.3 && p.pts.length === 2) { const q = p.pts.map(([x, y]) => [(x - X) / sE, (y - Y) / sE].map(Math.round).join()).sort().join(' '); lines.set(q, [...(lines.get(q) || []), !!p.dash]); }
    for (const L of it.res.info.mesh) { let n = 0, bad = 0; for (const p of L.pieces) for (const e of p.edges) { const q = lines.get([e[0], e[1]].map((v) => v.map(Math.round).join()).sort().join(' ')); if (!q) continue; n++; if (!q.includes(L.key === 'top')) bad++; } ok(n > 15 && !bad, k + ': every side of the ' + L.key + ' sheets, cut or not', [n, bad]); }
    const tops = words.filter((w) => / top$/.test(w)), note = words.some((w) => w === I.t('rc.sheet.mesh.top.note', { word: 'top' })); if (k === 'both') { ok(tops.includes('Mesh lap 300 top') && tops.includes('Mesh lap 200 top') && words.filter((w) => w === 'Mesh lap 200').length === 2, 'the laps of each layer apart', words.filter((w) => /lap/.test(w))); ok(note, 'and a note says what the word is'); } else eq([tops.length, note], [0, false], k + ': alone it needs no word');
  }
});

await part('nothing on the words of the drawing', () => {
  const box = (i) => { const w = Pdf.textWidth(i.s, i.h, i.bold), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return { i, c: Math.cos(i.rot || 0), n: Math.sin(i.rot || 0), b: [d + 0.05, 0.05, d + w - 0.05, 0.7 * i.h - 0.05] }; };
  const on = ({ i, c, n, b }, p, q) => { const [a, e] = [p, q].map(([x, y]) => [(x - i.x) * c + (y - i.y) * n, (y - i.y) * c - (x - i.x) * n]); let t0 = 0, t1 = 1; for (const k of [0, 1]) { const d = e[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < b[k] || a[k] > b[k + 2]) return false; continue; } const s = [(b[k] - a[k]) / d, (b[k + 2] - a[k]) / d].sort((x, y) => x - y); t0 = Math.max(t0, s[0]); t1 = Math.min(t1, s[1]); } return t1 > t0; };
  const sides = ({ i, c, n, b }) => [[0, 1], [2, 1], [2, 3], [0, 3]].map(([u, v]) => [i.x + b[u] * c - b[v] * n, i.y + b[u] * n + b[v] * c]).map((p, k, l) => [p, l[(k + 1) % 4]]);
  const U = ring([0, 0], [8000, 0], [8000, 6000], [5500, 6000], [5500, 2000], [2500, 2000], [2500, 6000], [0, 6000]), cut = ring([0, 0], [9000, 0], [9000, 3500], [6000, 7000], [0, 7000]), wide = ring([0, 0], [30000, 0], [30000, 14000], [22000, 20000], [0, 20000]);
  for (const [k, o] of [['bars over it', { outline: cut, open: [{ x: 3000, y: 3000, w: 1200, h: 1000 }], mesh: mesh() }], ['two layers', { outline: U, open: [{ x: 1200, y: 1300, w: 900, h: 700 }], mesh: { ...mesh(), top: { type: TYPE } } }], ['30 by 20 m', { outline: wide, open: [{ x: 8000, y: 6000, w: 3000, h: 2400 }, { x: 20000, y: 12000, w: 600, h: 600 }], top: { on: false }, mesh: mesh() }]]) for (const paper of ['A1', 'A3', 'A4']) {
    const m = slab({ x: 0, y: 0, meshPts: true, ...o }), rb = Rd.rcBuild(m.state), it = rb.items[0], s = Sh.elementSheet({ el: it.el, res: it.res, marks: Rd.mergeSchedule(Rb.bendingSchedule([]), rb).byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: Pa.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true });
    const T = s.items.filter((i) => i.k === 'text' && i.s.trim()).map(box), bad = [], said = k + ', ' + paper; T.forEach((a, i) => { if (T.some((b, j) => i !== j && sides(b).some(([p, q]) => on(a, p, q)))) bad.push('over another: ' + a.i.s); if (s.items.some((l) => l.k === 'path' && l.pts.some((p, j) => (j || l.closed) && on(a, l.pts.at(j - 1), p)))) bad.push('under a line: ' + a.i.s); if (sides(a).some(([[x, y]]) => x < 10 || y < 10 || x > s.w - 10 || y > s.h - 10)) bad.push('off the sheet: ' + a.i.s); });
    eq(bad, [], said + ': no word over another, under a line or off the sheet'); const told = new Map(); for (const a of T) { const q = /^(?:(\d+) )?(M\d+[a-z]*(?: top)?)$/.exec(a.i.s); if (q) told.set(q[2], (told.get(q[2]) || 0) + Number(q[1] || 1)); } const want = new Map(), both = it.res.info.mesh.length > 1; for (const L of it.res.info.mesh) for (const p of L.pieces) { const n = p.mark + (both && L.key === 'top' ? ' top' : ''); want.set(n, (want.get(n) || 0) + 1); } eq([...told].sort(), [...want].sort(), said + ': and every piece is told');
  }
});

await part('the number of a sheet', () => {   // what was taken out or moved stays the same sheet when a corner changes
  const at = (pts, o) => new Map(lay(pts, o).pieces.map((p) => [p.sheet, p.rect.map(Math.round)])), whole = ring([0, 0], [14000, 0], [14000, 6000], [0, 6000]), cut = ring([5000, 0], [14000, 0], [14000, 6000], [0, 6000], [0, 2600], [5000, 2600]), A = at(whole), B = at(cut); ok(B.size < A.size, 'a corner cut away takes a sheet with it', [A.size, B.size]);
  for (const [k, r] of B) ok(r[0] >= A.get(k)[0] - 1 && r[1] >= A.get(k)[1] - 1 && r[2] <= A.get(k)[2] + 1 && r[3] <= A.get(k)[3] + 1, 'sheet ' + k + ' is where it was', [r, A.get(k)]);
  const last = Math.max(...A.keys()), C = at(cut, { removed: [last] }); eq([...C.keys()], [...B.keys()].filter((k) => k !== last), 'the one taken out is still that one');
});

await part('a sliver of nothing', () => {
  const m = slab({ x: 0, y: 0, meshPts: true, mesh: mesh(), outline: ring([0, 0], [6000, 0], [6000, 200], [3000, 200], [3000, 3000], [0, 3000]) }); ok(codes(item(m)).includes('mesh-sliver'), 'one of 0.21 m2 is told');
  const tiny = slab({ x: 0, y: 0, meshPts: true, mesh: mesh(), outline: ring([0, 0], [5000, 0], [5000, 60], [3000, 60], [3000, 3000], [0, 3000]) }), L = item(tiny).res.info.mesh[0]; ok(L.dropped > 0 && L.lost < 5000, 'one that is next to nothing', [L.dropped, L.lost]); ok(!codes(item(tiny)).includes('mesh-sliver'), 'is not');
});

await part('a small paper, and the laps', () => {
  const O = ring([0, 0], [12000, 0], [14000, 2000], [14000, 9000], [10000, 12000], [3000, 11000]), open = [{ x: 7000, y: 3000, w: 2500, h: 2500 }, { x: 10800, y: 7000, w: 600, h: 1200 }], cm = { type: { ...TYPE, length: 3000, width: 1500 } };
  const draw = (o, paper) => { const m = slab({ x: 0, y: 0, outline: O, open, meshPts: true, ...o }), rb = Rd.rcBuild(m.state), it = rb.items[0]; return { it, s: Sh.elementSheet({ el: it.el, res: it.res, marks: Rd.mergeSchedule(Rb.bendingSchedule([]), rb).byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: Pa.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true }) }; };
  { const { s } = draw({ mesh: { bottom: { type: { dL: 6.35, dC: 6.35, pL: 150, pC: 150, length: 6000, width: 2400 } } } }, 'A3'), all = JSON.stringify(s); ok(all.includes('wires 6.35 at 150 along, 6.35 at 150 across'), 'a wire of 6.35 is told as it is on the drawing'); const C = draw({ mesh: { bottom: { type: { dL: 6.35, dC: 6.35, pL: 150, pC: 150, length: 6000, width: 2400 } } } }, 'A3').it.res.info.mesh[0]; eq([C.heights.outer, C.heights.inner].map((v) => +(v - C.cover).toFixed(3)), [3.175, 9.525], 'its centres: half a wire, and one and a half'); ok([C.heights.outer, C.heights.inner].every((v) => v % 1 && all.includes(String(Math.round(v * 10) / 10))), 'and the drawing tells them to the tenth', JSON.stringify(C.heights) + all.match(/Cent[^"]*/)?.[0]); }
  for (const [k, o] of [['two layers', { mesh: { ...mesh(), top: { type: TYPE } } }], ['two sizes', { mesh: { bottom: cm, top: { type: TYPE } } }], ['small sheets, both layers', { mesh: { bottom: cm, top: cm } }], ['small sheets, bars over them', { mesh: { bottom: cm }, top: { on: true } }]]) for (const paper of ['A4', 'A3', 'A1']) {
    const { it, s } = draw(o, paper), name = k + ', ' + paper, T = s.items.filter((i) => i.k === 'text' && i.s.trim()), put = (i) => { const w = Pdf.textWidth(i.s, i.h, i.bold), u = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, r = i.rot || 0; return [u, u + w].map((v) => [i.x + v * Math.cos(r), i.y + v * Math.sin(r)]); };
    eq(T.filter((i) => put(i).some(([x, y]) => x < 10 || y < 10 || x > s.w - 10 || y > s.h - 10)).map((i) => i.s), [], name + ': on the sheet'); const frame = s.items.filter((i) => i.k === 'path' && i.pts.some(([x, y]) => x < 9.9 || y < 9.9 || x > s.w - 9.9 || y > s.h - 9.9)).length; eq(frame, 0, name + ': and every line');
    const title = s.items.findIndex((i) => i.k === 'path' && i.closed && Math.abs(i.pts[0][0] - 10) < 0.01 && Math.abs(i.pts[0][1] - 10) < 0.01), over = s.items.slice(0, title).filter((i) => i.k === 'text' && put(i).some(([x, y]) => x > s.w - 190 && y < 46)); eq(over.map((i) => i.s), [], name + ': none over the title block');
    const marks = T.filter((i) => /^(?:\d+ )?M\d+[a-z]*( top)?$/.test(i.s)).reduce((n, i) => n + Number(/^(\d+) /.exec(i.s)?.[1] || 1), 0), all = it.res.info.mesh.reduce((n, L) => n + L.pieces.length, 0), miss = all - marks, flat = T.map((i) => i.s).join(' '), said = miss ? new RegExp('(^|\\D)' + miss + ' small piece').test(flat) : !/small piece/.test(flat); ok(said, name + ': a piece without its mark is told', [all, marks, flat.slice(0, 200)]);
    const words = T.filter((i) => /^Mesh lap 250( top)?$/.test(i.s)); ok(words.length >= 2, name + ': a lap each way', words.length);
    const sE = 1 / s.scale, rings = s.items.filter((i) => i.k === 'path' && i.closed && i.pts.length === 4), hole = rings.find((i) => { const [a, , c] = i.pts; return Math.abs(Math.abs(c[0] - a[0]) - 2500 * sE) < 0.01 && Math.abs(Math.abs(c[1] - a[1]) - 2500 * sE) < 0.01; }); ok(hole, name + ': the opening is found');
    if (hole) { const X = hole.pts.map((p) => p[0]), Y = hole.pts.map((p) => p[1]); ok(!words.some((i) => { const [a, b] = put(i), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; return x > Math.min(...X) && x < Math.max(...X) && y > Math.min(...Y) && y < Math.max(...Y); }), name + ': and no lap is told in it'); }
  }
});

await part('the clash check', () => {
  const m = slab(inBoth), b = build(m.state); b.rc = Rd.rcBuild(m.state); const l = ourPieces(m.state, b).list.filter((p) => p.key.startsWith('rcmesh')); eq(l.length, 3, 'a piece for each piece of a sheet'); ok(l.every((p) => p.group === 'rebar' && p.mark), 'with its mark');
  const t = Md && runNow({ state: m.state, built: b, rules: [{ id: 'r', kind: 'touch', a: 'rebar', b: 'rebar', gap: 1 }] }); ok(t.checked[0].a > 3, 'it runs', t.checked);
  const s = slab({ mesh: mesh() }), c = build(s.state); c.rc = Rd.rcBuild(s.state); ok(!ourPieces(s.state, c).list.some((p) => p.key.startsWith('rcmesh')), 'mesh by size is not looked at, as before');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
