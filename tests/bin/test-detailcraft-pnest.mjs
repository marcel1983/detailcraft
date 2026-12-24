#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-pnest.mjs — plates laid on sheets, the engine: made-up sets against a plain box layout written here, no overlap by a check of its own (points of a fine grid), the same twice, turning,
 * grain, openings, remnants, what has no place, pieces that stay, the time limit. DOM-free.   node bin/test-detailcraft-pnest.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const G = await load('pnest-geo.js'), R = await load('pnest-run.js'), K = await load('pnest-check.js'), { restOf } = await load('pnest-rest.js'), { loopArea, loopBox, tessellate, inPolygon } = await load('plate.js'), { SET } = await load('pnest-rec.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, `${JSON.stringify(a)?.slice(0, 300)} vs ${JSON.stringify(b)?.slice(0, 300)}`);
const dice = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const set = (o = {}) => ({ ...SET, effort: 1, ...o }), sheet = (L, W, o = {}) => ({ L, W, have: 0, buy: true, ...o }), box = (l, w) => ({ o: [[0, 0], [l, 0], [l, w], [0, w]] }), one = (shapes, n, stock, s = {}, more = {}) => ({ set: set(s), shapes, groups: [{ parts: n.map((q, k) => ({ k, n: q })), stock, ...more }] });
const areaOf = (s) => Math.abs(loopArea(s.o)) - (s.i || []).reduce((q, l) => q + Math.abs(loopArea(l)), 0);
/** Shapes as they come in steelwork: boxes, gussets, rings, angles, discs. */
function shapesOf(seed, n) {
  const r = dice(seed), v = (a, b) => Math.round((a + r() * (b - a)) / 5) * 5; return Array.from({ length: n }, () => { const k = r(), l = v(80, 700), w = v(60, 420); if (k < 0.4) return box(l, w); if (k < 0.65) return { o: [[0, 0], [l, 0], [l, 40], [40, w], [0, w]] }; if (k < 0.75) { const d = v(250, 600), e = d - 120; return { o: [[0, d / 2, 1], [d, d / 2, 1]], i: [[[d / 2 - e / 2, d / 2, 1], [d / 2 + e / 2, d / 2, 1]]] }; } if (k < 0.88) return { o: [[0, 0], [l, 0], [l, 60], [60, 60], [60, w + 60], [0, w + 60]] }; const d = v(100, 350); return { o: [[0, d / 2, 1], [d, d / 2, 1]], h: [[d / 2, d / 2, 22]] }; });
}
/** The plain way: boxes, tallest first, side by side on shelves, the lying ones turned. → how many sheets, or null when one does not fit */
function shelves(shapes, n, L, W, gap, edge) {
  const list = shapes.flatMap((s, k) => { const b = loopBox(s.o), a = Math.max(b.x1 - b.x0, b.y1 - b.y0), c = Math.min(b.x1 - b.x0, b.y1 - b.y0); return Array(n[k]).fill([a, c]); }).sort((a, b) => b[1] - a[1] || b[0] - a[0]), rows = [], sheets = [], w = L - 2 * edge, h = W - 2 * edge; if (list.some((q) => q[0] > w || q[1] > h)) return null;
  for (const [a, c] of list) { let q = rows.find((x) => x.x + a <= w + 1e-6 && x.h >= c); if (!q) { let s = sheets.find((x) => x.y + c <= h + 1e-6); if (!s) sheets.push(s = { y: 0 }); q = { x: 0, h: c }; s.y += c + gap; rows.push(q); } q.x += a + gap; } return sheets.length;
}
/** Own check of overlap: the points of a grid lie in one piece at most, and in the sheet. */
function points(job, r, step) {
  for (const s of r.sheets) { const g = job.groups[s.g], sh = s.sheet || g.stock[s.src], P = s.items.map((q) => { const p = G.placed(job.shapes[q.k], q); return { o: tessellate(p.o, 3), i: p.i.map((l) => tessellate(l, 3)), b: loopBox(p.o) }; }), rim = sh.out ? tessellate(sh.out) : null; for (const p of P) { if (p.b.x0 < -0.1 || p.b.y0 < -0.1 || p.b.x1 > sh.L + 0.1 || p.b.y1 > sh.W + 0.1) return 'off the sheet'; if (rim && p.o.some((q) => !inPolygon(q, rim))) return 'off the outline'; }
    for (let x = step / 2; x < sh.L; x += step) for (let y = step / 2; y < sh.W; y += step) { let n = 0; for (const p of P) if (x > p.b.x0 && x < p.b.x1 && y > p.b.y0 && y < p.b.y1 && inPolygon([x, y], p.o) && !p.i.some((l) => inPolygon([x, y], l))) n++; if (n > 1) return 'two at ' + x + ',' + y; } } return '';
}

{ // made-up sets, against the plain way
  let better = 0, worse = 0; const use = [];
  for (const [seed, turn] of [[1, '90'], [2, '90'], [3, 'any'], [4, '180'], [5, '90'], [6, 'none'], [7, 'any'], [8, '90']]) {
    const shapes = shapesOf(seed, 14), r0 = dice(seed + 50), n = shapes.map(() => 1 + Math.floor(r0() * 5)), job = one(shapes, n, [sheet(2440, 1220)], { turn }), gap = R.gapOf(job.set), edge = R.edgeOf(job.set), r = R.layOut(job), bad = K.checkAll(job, r); eq(bad, [], 'set ' + seed + ': the check finds nothing'); eq(points(job, r, 12), '', 'set ' + seed + ': no point in two pieces');
    eq(r.sheets.reduce((q, s) => q + s.items.length, 0), n.reduce((a, b) => a + b, 0), 'set ' + seed + ': all are there'); const plain = turn === '90' || turn === 'any' ? shelves(shapes, n, 2440, 1220, gap, edge) : null; if (plain !== null) { ok(r.sheets.length <= plain, 'set ' + seed + ': no more sheets than the plain way', r.sheets.length + ' vs ' + plain); if (r.sheets.length < plain) better++; else worse++; }
    use.push(shapes.reduce((q, s, k) => q + areaOf(s) * n[k], 0) / (r.sheets.length * 2440 * 1220)); if (seed < 3) eq(R.layOut(job).sheets, r.sheets, 'set ' + seed + ': the same twice');
  } ok(better >= 3, 'and fewer in most sets', better + ' fewer, ' + worse + ' equal'); ok(use.reduce((a, b) => a + b, 0) / use.length > 0.45, 'the sheets are well used', use.map((u) => u.toFixed(2)).join(' '));
}
{ // turning
  const L = box(900, 200), tall = [sheet(1000, 230), sheet(230, 1000)]; const a = R.layOut(one([L], [1], [tall[1]], { turn: 'none' })); eq([a.sheets.length, a.left[0]?.why], [0, 'turn'], 'may not be turned: no place, and why'); eq(R.layOut(one([L], [1], [tall[1]], { turn: '90' })).sheets.length, 1, 'with quarter turns it has');
  const s = { ...L, along: true }, b = R.layOut(one([s], [1], [tall[1]], { turn: 'any' })); eq([b.sheets.length, b.left[0]?.why], [0, 'turn'], 'one that must lie along the roll is never turned across it'); const c = R.layOut(one([{ ...box(300, 200), along: true }, box(280, 190)], [6, 6], [sheet(1500, 800)], { turn: 'any' })); ok(c.sheets.flatMap((q) => q.items).filter((q) => q.k === 0).every((q) => q.a % 180 === 0), 'among others too');
  const d = R.layOut(one([box(1300, 60)], [1], [sheet(1100, 1100)], { turn: 'any', edge: 0 })); eq(d.sheets.length, 1, 'a long one goes on aslant when any angle is allowed'); eq(K.checkAll(one([box(1300, 60)], [1], [sheet(1100, 1100)], { turn: 'any', edge: 0 }), d), [], 'and is on the sheet');
}
{ // small ones in the openings of large ones
  const ring = { o: box(800, 800).o, i: [[[100, 100], [700, 100], [700, 700], [100, 700]]] }, stock = [sheet(840, 840, { have: 1, buy: false })]; const a = R.layOut(one([ring, box(250, 250)], [1, 4], stock, { holes: true })), b = R.layOut(one([ring, box(250, 250)], [1, 4], stock, { holes: false })); eq([a.sheets.length, a.left.length], [1, 0], 'they go in'); eq([b.sheets[0].items.length, b.left[0].n, b.left[0].why], [1, 4, 'out'], 'not when it is not wanted');
  const small = R.layOut(one([ring, box(590, 590)], [1, 1], stock, { holes: true, kerf: 2, web: 6 })); eq(small.left[0]?.n, 1, 'not without the space between');
}
{ // stock: remnants first, what is on hand, then to buy, the cheapest
  const st = [sheet(2000, 1000, { price: 100 }), sheet(3000, 1500, { price: 180 }), sheet(1000, 500, { have: 1, buy: false, rest: true }), sheet(2000, 1000, { have: 1, buy: false })], r = R.layOut(one([box(450, 440)], [24], st)); eq(r.sheets.filter((s) => s.src === 2).length, 1, 'the remnant is used'); eq(r.sheets.filter((s) => s.src === 3).length, 1, 'and the sheet on hand'); ok(r.sheets.some((s) => s.bought), 'the rest is bought');
  eq(K.checkAll(one([box(450, 440)], [24], st), r), [], 'none more often than there is'); const poor = R.layOut(one([box(450, 440)], [24], st.slice(2))); ok(poor.left[0].why === 'out' && poor.left[0].n > 0, 'with nothing to buy: how many are left, and why'); const big = R.layOut(one([box(5000, 440)], [2], st)); eq([big.left[0].why, big.left[0].n, big.left[0].max], ['size', 2, [3000, 1500]], 'too long: the largest sheet is said'); eq(R.layOut(one([box(50, 40)], [2], [])).left[0].why, 'none', 'no sheet at all');
  const L = { o: [[0, 0], [1500, 0], [1500, 600], [700, 600], [700, 1200], [0, 1200]] }, shaped = [{ L: 1500, W: 1200, out: L.o, have: 1, buy: false, rest: true }], job = one([box(300, 250)], [12], shaped), q = R.layOut(job); ok(q.sheets[0].items.length >= 8, 'a shaped remnant is filled', q.sheets[0].items.length); eq([K.checkAll(job, q).length, points(job, q, 10)], [0, ''], 'and nothing lies on its missing corner');
}
{ // pieces that stay, and the check itself
  const shapes = [box(500, 300), box(200, 200)], stock = [sheet(2000, 1000)], held = [{ sheet: { L: 2000, W: 1000 }, items: [{ k: 0, x: 700, y: 300, a: 0, fix: true }, { k: 0, x: 1700, y: 400, a: 90, fix: true }] }], job = one(shapes, [2, 10], stock, {}, { held }), r = R.layOut(job); eq(r.sheets[0].items.filter((q) => q.fix), held[0].items, 'fixed ones do not move'); ok(r.sheets.length === 1 && r.sheets[0].items.length === 14, 'the rest goes round them', r.sheets.map((s) => s.items.length).join()); eq(points(job, r, 10), '', 'without running into them');
  const S = { L: 1000, W: 500 }, at = (x, y, a = 0) => ({ shape: shapes[1], x, y, a }), f = (l, o = { gap: 10, edge: 12 }) => K.checkSheet(S, l, o).map((q) => q.k); eq(f([at(20, 20), at(230, 20)]), [], 'ten between is fine'); eq(f([at(20, 20), at(225, 20)]), ['near'], 'five is too near'); eq(f([at(20, 20), at(100, 90)]), ['over'], 'over each other'); eq(f([at(5, 20)]), ['edge'], 'too near the edge'); eq(f([at(900, 20)]), ['out'], 'off the sheet'); eq(f([at(20, 20), at(20, 20)]), ['over'], 'one just on the other'); eq(f([at(0, 0), at(200, 0)], { gap: 0, edge: 0 }), [], 'with no space asked they may touch');
  const cheat = structuredClone(r); cheat.sheets[0].items.pop(); ok(K.checkAll(job, cheat).some((q) => q.k === 'lost'), 'a lost piece is found'); const twice = structuredClone(r), last = twice.sheets[0].items.at(-1); twice.sheets[0].items.push({ ...last }); ok(K.checkAll(job, twice).some((q) => q.k === 'twice') && K.checkAll(job, twice).some((q) => q.k === 'over'), 'and one too many');
}
{ // what can be kept
  const items = [G.placed(box(400, 980), { x: 10, y: 10, a: 0 })], [r] = restOf({ L: 2000, W: 1000 }, items, { clear: 2, min: [500, 300], steps: 2 }); ok(r && Math.abs(Math.abs(loopArea(r.out)) - (2000 - 412) * 1000) < 5000, 'what lies beside the pieces', r && Math.abs(loopArea(r.out))); eq(restOf({ L: 700, W: 400 }, [G.placed(box(500, 380), { x: 10, y: 10, a: 0 })], { clear: 2, min: [500, 300], steps: 2 }), [], 'too small is not kept');
}
{ // time and stop
  const shapes = shapesOf(9, 20), job = one(shapes, shapes.map(() => 6), [sheet(2440, 1220)], { effort: 3 }); let t = 0; const r = R.layOut({ ...job, set: { ...job.set, seconds: 5 } }, { now: () => (t += 40) }); ok(r.slow, 'past the time limit it says so'); eq(K.checkAll(job, r), [], 'with a whole result'); let n = 0, seen = 0; R.layOut(one(shapes, shapes.map(() => 2), [sheet(2440, 1220)]), { progress: (p) => { n++; seen = Math.max(seen, p.part); } }); ok(n > 2 && seen > 0 && seen <= 1.0001, 'it tells how far it is', n + ' ' + seen);
  // two steels: the time one of them does not need goes to the other, and the limit is told only when it did end the search
  const a = shapesOf(21, 14), two = { set: set({ effort: 1, seconds: 60 }), shapes: [...a, box(300, 200)], groups: [{ parts: a.map((_, k) => ({ k, n: 1 })), stock: [sheet(2440, 1220)], held: [] }, { parts: [{ k: a.length, n: 40 }], stock: [sheet(2440, 1220)], held: [] }] }; let calls = 0; const count = R.layOut(two, { now: () => (calls++, 0) }); ok(!count.slow, 'without a clock it goes on to the end');
  const first = { ...two, groups: [two.groups[0]] }; let c1 = 0; R.layOut(first, { now: () => (c1++, 0) }); const per = 60000 / (c1 * 2.6); let u = 0; const both = R.layOut(two, { now: () => (u += per) }); ok(!both.slow, 'its share was too short, the time left over was enough'); eq(both.sheets, count.sheets, 'and the answer is the same');
}
{ // a frame laid round the opening of the sheet itself is on steel; one whose opening does not clear it is not
  const L = [[0, 0], [2000, 0], [2000, 500], [1200, 500], [1200, 1200], [0, 1200]], S = { L: 2000, W: 1200, out: L, open: [[[300, 300], [500, 300], [500, 450], [300, 450]]] }, ring = { o: [[0, 0], [517, 0], [517, 300], [0, 300]], i: [[[50, 50], [467, 50], [467, 250], [50, 250]]] }, f = (x, y, o = { gap: 9, edge: 0 }) => K.checkSheet(S, [{ shape: ring, x, y, a: 0 }], o).map((q) => q.k);
  eq(f(164.04, 200.02), [], 'round the opening'); eq(f(120, 180), ['out'], 'its side runs into the opening'); eq(f(240, 330), ['out'], 'over a corner of it'); eq(f(245, 245, { gap: 9, edge: 12 }), ['edge'], 'nearer to it than the margin'); eq(K.checkSheet(S, [{ shape: { o: ring.o }, x: 164, y: 200, a: 0 }], { gap: 9, edge: 0 }).map((q) => q.k), ['out'], 'a whole plate over it');
  eq(K.checkSheet({ L: 2000, W: 1200, out: L }, [{ shape: { o: [[0, 0], [300, 0], [300, 300], [0, 300]] }, x: 1000, y: 300, a: 0 }], { gap: 9, edge: 0 }).map((q) => q.k), ['out'], 'over the inner corner of a sheet with a notch, no margin asked'); eq(K.checkSheet({ L: 2000, W: 1200, out: L }, [{ shape: { o: [[0, 0], [300, 0], [300, 300], [0, 300]] }, x: 900, y: 500, a: 0 }], { gap: 9, edge: 0 }), [], 'touching the notch is allowed');
  const shaped = [{ L: 2000, W: 1200, out: L, open: S.open, have: 5, buy: false }], oct = { o: [[60, 0], [196, 0], [256, 40], [256, 95], [196, 135], [60, 135], [0, 95], [0, 40]] }, shapes = [ring, box(155, 469), oct]; for (const [i, n] of [[2, 2, 1], [3, 1, 2], [1, 4, 3], [4, 0, 4]].entries()) { const job = one(shapes, n, shaped, { kerf: 2, web: 5, edge: 0, turn: 'none', holes: true }); eq(K.checkAll(job, R.layOut(job)), [], 'laid out ' + i); }
}
console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
