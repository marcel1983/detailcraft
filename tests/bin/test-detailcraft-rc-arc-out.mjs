#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-arc-out.mjs — the curved concrete wall (rc/wall-arc.js) in what the app gives out: its sheet (rc/arc-sheet.js), the plans of the floors, the body in 3D and in the clash check, what a
 * pointer, a window and a zone find of it, and the IFC file and back. Invented examples only.
 *   node bin/test-detailcraft-rc-arc-out.mjs [--build dev]
 * The wall of most of it: R 4000 at the center line, a quarter of a circle, 250 thick, 3000 high, a door of 900 x 2100 from 2000 along the center line.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang', 'en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), D = await load('drawings.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Sh = await load('rc/sheets.js'), P = await load('paper.js'), Pdf = await load('pdf.js'), Gw = await load('gwall.js'), A = await load('rc/wall-arc.js'), As = await load('rc/arc-sheet.js'), Ds = await load('rc/shape-sheet.js'), { rcPrints } = await load('rc-plan.js');

const DOOR = { at: 2000, sill: 0, w: 900, h: 2100 };
/** A wall of radius R over an angle, with its start at 0, 0 and its end along x; right: it curves to the other side. */
const WALL = (R = 4000, deg = 90, H = 3000, more = {}, right = false) => { const half = deg * Math.PI / 360; return { kind: 'wall', name: 'W', a: [0, 0], b: [2 * R * Math.sin(half), 0], rise: R * (1 - Math.cos(half)) * (right ? -1 : 1), z0: 0, z1: H, t: 250, cover: 40, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [DOOR], ...more }; };
const ends = (w) => { const { rise, ...rest } = w; return rest; }, C = 8000 * Math.SQRT1_2, RISE = 4000 * (1 - Math.SQRT1_2), CROWN = [C / 2, RISE];
const modelOf = (els, setup = {}) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }); m.change('l', (tx) => { tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'Roof', z: 3000 }]); tx.setSheetSetup({ planConcrete: true, ...setup }); }); m.change('w', (tx) => { for (const e of els) tx.addRc(e); }); return m; };
const full = (m) => { const built = build(m.state); built.rc = Rd.rcBuild(m.state); const marks = Mk.markParts(built); marks.footingMark = new Map(); return { m, state: m.state, built, marks, sch: Rd.mergeSchedule(Rb.bendingSchedule([]), built.rc) }; };
const elOf = (X) => X.state.rc.elements[0], plain = (x) => JSON.stringify(x, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
const real = !!elOf(full(modelOf([WALL()]))).rise; ok(real, 'the model keeps the arc of a concrete wall');

// ---------------------------------------------------------------- the sheet
/** Bars written by hand to what the sheet is promised of a group, so that it is tested by itself: [s, v, n], s along the center line, v over the foot, n from face 0. */
function byHand(w) {
  const G = Gw.geoOf(w), H = w.z1, groups = [], at = ([s, v, n]) => [...G.at(s, w.t / 2 - n), w.z0 + v], put = (role, bar, flat, more = {}) => groups.push({ role, bar, shape: 'S', flat, polys: flat.map((l) => l.map(at)), count: flat.length, length: 1000, rc: 0, ...more }), door = w.open[0];
  for (const [f, n] of [['f1', 46], ['f2', w.t - 46]]) {
    const r = G.R + G.sgn * (w.t / 2 - n), level = (v) => (door && v < door.sill + door.h + 46 && v > door.sill - 46 ? [[46, door.at - 46], [door.at + door.w + 46, G.L - 46]] : [[46, G.L - 46]]);
    const bars = Array.from({ length: 10 }, (_, i) => 46 + i * (H - 92) / 9).flatMap((v) => level(v).map(([p, q]) => [[p, v, n], [q, v, n]]));
    for (const long of [false, true]) { const l = bars.filter(([p, q]) => (q[0] - p[0] > G.L * 0.8) === long); if (!l.length) continue; put(f + '-h', '#4', l, { shape: 'arc', arc: true, form: 'R' + Math.round(r) }); const g = groups.at(-1), made = l.map(([p, q]) => A.levelBar(G, p[0], q[0], w.t / 2 - n, w.z0 + p[1])); g.polys = made.map((b) => b.pts); g.rc = made[0].rc; g.length = made[0].length; }
    put(f + '-v', '#5', Array.from({ length: 22 }, (_, i) => 60 + i * (G.L - 120) / 21).filter((s) => !door || s < door.at || s > door.at + door.w).map((s) => [[s, 40, n + (n < 100 ? 14 : -14)], [s, H - 40, n + (n < 100 ? 14 : -14)]]));
  }
  put('edge', '#4', Array.from({ length: 10 }, (_, i) => 46 + i * (H - 92) / 9).flatMap((v) => [[600, 46], [G.L - 600, G.L - 46]].map(([p, q]) => [[p, v, 46], [q, v, 46], [q, v, w.t - 46], [p, v, w.t - 46]])), { shape: 'U', rc: 44 });
  return { el: w, res: { groups, laps: [{ role: 'f1-h', bar: '#4', at: G.L / 2, provided: 625 }], marks: [], info: {}, body: {} }, marks: groups.map((group, i) => ({ group, mark: '4W' + (i + 1) })) };
}
const opts = (paper) => ({ paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true });
const sheetOf = (it, paper) => Sh.elementSheet({ notes: ['Clear cover 40 mm.'], n: 1, total: 1, ...it }, opts(paper));
const made = (w) => { const X = full(modelOf([w])), it = X.built.rc.items[0]; return { el: it.el, res: it.res, marks: X.sch.byElement.get(it.el.id) }; };
const scales = (s) => Object.fromEntries(s.items.flatMap((i) => { const m = i.k === 'text' && /^(Unrolled elevation|Plan|Section at the middle) 1:(\d+)/.exec(i.s); return m ? [[m[1][0], Number(m[2])]] : []; }));
const boxOf = (t) => { const w = Pdf.textWidth(t.s, t.h, t.bold), a = t.align === 'center' ? -w / 2 : t.align === 'right' ? -w : 0; return t.rot ? [t.x - t.h * 0.72, t.y + a, t.x, t.y + a + w] : [t.x + a, t.y, t.x + a + w, t.y + t.h * 0.72]; }, over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const texts = (s) => s.items.filter((i) => i.k === 'text'), has = (s, re) => texts(s).some((i) => re.test(i.s));
/** All of it in the frame, nothing on the title block, no word on another and none through the outline of the concrete. */
function readable(s, of, known = []) {
  const at = s.items.findIndex((i) => i.k === 'path' && i.closed && i.w === 0.5 && i.pts.length === 4 && i.pts[0][0] === 10 && i.pts[0][1] === 10), drawn = s.items.slice(0, at), tb = [s.w - 190, 10, s.w - 10, 46], pts = drawn.flatMap((i) => (i.k === 'path' ? i.pts : i.k === 'circle' ? [i.c] : [[boxOf(i)[0], boxOf(i)[1]], [boxOf(i)[2], boxOf(i)[3]]]));
  ok(pts.every(([x, y]) => x >= 10 && x <= s.w - 10 && y >= 10 && y <= s.h - 10), of + ': in the frame', pts.filter(([x, y]) => !(x >= 10 && x <= s.w - 10 && y >= 10 && y <= s.h - 10)).slice(0, 3)); ok(!pts.some(([x, y]) => x > tb[0] && y < tb[3]), of + ': nothing on the title block');
  const boxes = texts(s).map((t) => [t.s, boxOf(t)]), hit = boxes.flatMap(([a, x], i) => boxes.slice(i + 1).filter(([, y]) => over(x, y)).map(([b]) => a + ' / ' + b)); ok(!hit.length, of + ': no word on another', hit);
  const words = drawn.filter((i) => i.k === 'text').map((t) => [t.s, boxOf(t)]), thick = drawn.filter((i) => i.k === 'path' && i.w === 0.5).flatMap((i) => [...i.pts, i.pts[0]].slice(1).map((q, k) => [i.pts[k], q])), on = ([p, q], b) => Array.from({ length: 60 }, (_, k) => [0, 1].map((j) => p[j] + (q[j] - p[j]) * k / 59)).some((r) => r[0] > b[0] && r[0] < b[2] && r[1] > b[1] && r[1] < b[3]), struck = words.filter(([w, b]) => !known.includes(w) && thick.some((l) => on(l, b))).map(([w]) => w); ok(!struck.length, of + ': no word on the edge of the concrete', struck);
}

await part('the table', () => {
  const t = A.setOut(WALL()), at = (x) => t.find((c) => Math.abs(c.x - x) < 0.1); near(at(0).mid, 1171.573, 0.01, 'at the middle of the chord'); near(at(1000).mid, Math.sqrt(15e6) - 2828.427, 0.01, 'at 1000'); near(at(2000).mid, 635.674, 0.01, 'at 2000'); near(t.at(-1).x, C / 2, 0.01, 'its last place is the end'); eq(t.at(-1).mid, 0, 'where it is 0');
  near(at(1000).outer, Math.sqrt(4125 ** 2 - 1e6) - 2828.427, 0.01, 'the outer face'); near(at(1000).inner, Math.sqrt(3875 ** 2 - 1e6) - 2828.427, 0.01, 'the inner face'); eq(t.at(-1).inner, null, 'the inner face ends before the chord does');
  const s = sheetOf(byHand(WALL()), 'A3'), row = (k) => { const l = texts(s).find((i) => i.s === k && i.h === 2.2); return texts(s).filter((i) => i !== l && Math.abs(i.y - l.y) < 0.01 && i.x > l.x && i.align === 'right').sort((a, b) => a.x - b.x).map((i) => i.s); };
  eq(row('Center line'), ['1172', '1140', '1045', '880', '636', '294', '0'], 'on the sheet: at the center line, every 500'); eq(row('Inner face').at(-1), '–', 'no figure where a face has ended'); ok(has(s, /Opening 1: 928 wide at the outer face, 872 at the inner face\./), 'how wide the door is at the faces'); ok(has(s, /Dowels, corner bars/), 'what is not in it');
});

const BARE = ['long A4'];   // too long for its table on that paper
const THREE = { 'R 4000, a quarter': WALL(), 'R 8000, a quarter': WALL(8000, 90, 4000), 'R 6000, 172 degrees': WALL(6000, 172, 3500) }, WANT = { 'R 4000, a quarter A3': 25 };
const MORE = { 'to the right': WALL(4000, 90, 3000, {}, true), 'no opening': WALL(4000, 90, 3000, { open: [] }), 'very flat': WALL(60000, 8, 3000), 'small radius': WALL(700, 120, 2600, { open: [] }), long: WALL(40000, 60, 5000), high: WALL(3000, 90, 9000), turned: { ...WALL(), a: [1000, 2000], b: [1000 - C * 0.6, 2000 + C * 0.8] }, 'five openings': WALL(6000, 120, 3500, { open: [DOOR, { at: 600, sill: 900, w: 700, h: 900 }, { at: 4200, sill: 1000, w: 1200, h: 1000 }, { at: 4200, sill: 2400, w: 1200, h: 600 }, { at: 5600, sill: 1000, w: 300, h: 300 }] }) };
await part('the sheets, by bars written by hand', () => {
  for (const [name, w] of Object.entries({ ...THREE, ...MORE })) for (const paper of ['A1', 'A3', 'A4']) {
    const it = byHand(w), s = sheetOf(it, paper), of = name + ' ' + paper, n = scales(s), G = Gw.geoOf(w); readable(s, of); eq([...s.labels].sort(), it.marks.map((m) => m.mark).sort(), of + ': every mark is written'); ok(BARE.includes(of) ? has(s, /no room here/) && !has(s, /^Setting out/) : has(s, /^Setting out/) && n.P <= 200, of + ': with its table, and its plan not under 1:200, or a note', n); if (WANT[of]) eq(n.U, WANT[of], of + ': the scale of the elevation');
    const box = s.items.find((i) => i.k === 'path' && i.closed && i.w === 0.5).pts, wide = Math.max(...box.map((p) => p[0])) - Math.min(...box.map((p) => p[0])), high = Math.max(...box.map((p) => p[1])) - Math.min(...box.map((p) => p[1])); near(wide * n.U, G.L, 0.1, of + ': the elevation is as long as the arc'); near(high * n.U, w.z1, 0.1, of + ': and as high as the wall');
    ok(s.dims.some((d) => d.value === Math.round(G.C)) && s.dims.some((d) => d.value === Math.round(Math.abs(w.rise))), of + ': chord and rise are dimensions'); ok(has(s, new RegExp('^R ' + Math.round(G.R) + '$')), of + ': and its radius');
  }
});
await part('the unrolled elevation and the plan in their places', () => {
  const s = sheetOf(byHand(WALL()), 'A3'), n = scales(s), rings = s.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.5).map((i) => i.pts), [wall, door] = rings, x0 = Math.min(...wall.map((p) => p[0])), xs = door.map((p) => (p[0] - x0) * n.U); near(Math.min(...xs), 2000, 0.1, 'the door begins at 2000'); near(Math.max(...xs), 2900, 0.1, 'and ends at 2900');
  const curved = (sheet) => sheet.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.5 && i.pts.length > 6).map((i) => i.pts), sides = curved(s); eq(sides.length, 2, 'the plan: two pieces, one each side of the door');
  // the circle through three points of the long side of the larger piece has the radius of a face
  const big = sides.sort((a, b) => b.length - a.length)[0], R = (pts) => { const [a, b, c] = [pts[0], pts[pts.length >> 1], pts.at(-1)], l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; return l(a, b) * l(b, c) * l(a, c) / 4 / area * n.P; }, half = big.length / 2;
  eq([R(big.slice(0, half)), R(big.slice(half))].map(Math.round).sort(), [3875, 4125], 'its faces have their radii');
  const up = (w) => { const q = sheetOf(byHand(w), 'A3'), l = curved(q).flat(), ys = l.map((p) => p[1]), low = Math.min(...ys), lowest = l.filter((p) => p[1] < low + 1).map((p) => p[0]), mid = (Math.max(...l.map((p) => p[0])) + Math.min(...l.map((p) => p[0]))) / 2; return lowest.every((x) => Math.abs(x - mid) < 12) ? 'down' : 'up'; }; eq([up(WALL(4000, 90, 3000, { open: [] })), up(WALL(4000, 90, 3000, { open: [] }, true))], ['up', 'down'], 'it curves to the side it has in the model');
  const A1 = sheetOf(byHand(WALL(6000, 172, 3500)), 'A1'); ok(has(A1, /^172\.0°$/), 'where there is room the center of the arc is on the sheet, with the angle', scales(A1));
});
await part('no room', () => { const s = sheetOf(byHand(WALL(4000, 90, 40000)), 'A4'); readable(s, 'a tower'); ok(!has(s, /^Plan/) && has(s, /^Unrolled/) && texts(s).map((i) => i.s).join(' ').includes('radius 4000, chord 5657, rise 1172'), 'a wall 40 m high on A4 has no room for its plan: the note has what it would say'); const t = sheetOf(byHand(WALL(100000, 100, 3000)), 'A4'); ok(!has(t, /^Setting out/) && has(t, /no room here/), 'where the plan would be under 1:200 the table goes, and a note says so', scales(t)); });
if (real) await part('small walls on a small paper', () => {
  const two = [{ at: 800, sill: 0, w: 900, h: 2100 }, { at: 2300, sill: 900, w: 800, h: 1000 }], one = [{ at: 250, sill: 900, w: 1200, h: 1000 }];
  for (const [R, deg, open, most] of [[1500, 130, two, 50], [1500, 130, one, 50], [3000, 90, one, 75], [3000, 90, two, 75], [4000, 90, two, 75], [6000, 60, one, 75]]) { const s = sheetOf(made(WALL(R, deg, 2600, { open })), 'A4'), n = scales(s), of = [R, deg, open.length].join(' '); readable(s, of); ok(n.U <= most && n.S <= 75 && n.P <= 200 && has(s, /^Setting out/), of + ': the elevation stays large, and the table is there', n); }
  const s = sheetOf(made(WALL(4000, 90, 4000, { open: Array.from({ length: 5 }, (_, i) => ({ at: 300 + i * 1180, sill: 900, w: 600, h: 1000 })) })), 'A4'), n = scales(s); ok(n.U <= 125, 'with many openings: never a black spot for the sake of the table', n);
});
if (real) await part('the words of the plan', () => {   // the radius, the rise and the numbers of the openings: no line through them and no word on them
  const cross = ([p, q], b) => { let lo = 0, hi = 1; for (const j of [0, 1]) { const d = q[j] - p[j]; if (Math.abs(d) < 1e-9) { if (p[j] <= b[j] || p[j] >= b[j + 2]) return false; continue; } const [a, c] = [(b[j] - p[j]) / d, (b[j + 2] - p[j]) / d].sort((x, y) => x - y); lo = Math.max(lo, a); hi = Math.min(hi, c); } return hi > lo; };
  for (const right of [true, false]) for (const at of [300, 1500, 2050, 2700, 3400, 3870]) for (const [R, deg] of [[3000, 90], [6000, 45]]) for (const n of [100, 200]) {
    const w = WALL(R, deg, 2600, { open: [{ at, sill: 900, w: 600, h: 1000 }] }, right), v = As.planView(w, opts('A4'), { n }, Sh.sheetKit), list = v.items.filter((i) => i.k === 'text'), lines = v.items.filter((i) => i.k === 'path').flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((q, j) => [i.pts[j], q])), one = list.find((i) => i.s === '1'), b = boxOf(one); ok(!lines.some((l) => cross(l, b)) && !list.some((i) => i !== one && over(boxOf(i), b)), ['number', R, at, n, right].join(' '));
  }
  for (const at of [300, 2050, 3870]) for (const right of [true, false]) { const w = WALL(3000, 90, 2600, { open: [{ at, sill: 900, w: 600, h: 1000 }] }, right), s = sheetOf(made(w), 'A4'), lines = s.items.filter((i) => i.k === 'path').flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((q, j) => [i.pts[j], q])), list = texts(s); for (const word of ['R 3000', '879', '1']) for (const i of list.filter((q) => q.s === word)) { const b = boxOf(i); ok(!lines.some((l) => cross(l, b)) && !list.some((q) => q !== i && over(boxOf(q), b)), ['A4', at, right, word].join(' ')); } }
});
if (real) await part('the sheets, by the bars of the app', () => { for (const [name, w] of Object.entries({ ...THREE, ...MORE })) for (const paper of ['A1', 'A3', 'A4']) { const it = made(w), s = sheetOf(it, paper); readable(s, 'the app, ' + name + ' ' + paper, name === 'five openings' ? ['4W16', '5W10'] : []);   // these two stand between openings with no free place, as they do on the sheet of a straight wall with a sloped top
     eq([...s.labels].sort(), it.marks.map((m) => m.mark).sort(), 'the app, ' + name + ' ' + paper + ': every mark is written'); ok(it.res.groups.every((g) => g.flat?.length === g.polys.length), 'the app, ' + name + ': every bar is there unrolled'); } });

// ---------------------------------------------------------------- the plans of the floors
if (real) await part('the plans', () => {
  const sheets = (m) => { const X = full(m); return D.drawingSet(X.state, X.built, X.marks, { date: 'd' }).sheets.filter((s) => s.kind === 'plan'); }, [s] = sheets(modelOf([WALL()])), v = s.views.find((q) => q.id === 'plan'), at = ([x, y]) => [(x - v.ax) / v.bx, (y - v.ay) / v.by], G = Gw.geoOf(WALL());
  const thick = s.items.filter((i) => i.rl === 'concrete' && i.pts && i.w === 0.5); ok(thick.length > 0, 'the wall is on the plan'); let worst = 0; for (const i of thick) for (const p of i.pts) { const r = Math.hypot(at(p)[0] - G.c[0], at(p)[1] - G.c[1]); if (G.of(at(p)).s > 1 && G.of(at(p)).s < G.L - 1) worst = Math.max(worst, Math.min(Math.abs(r - 4125), Math.abs(r - 3875))); } ok(worst < 1, 'its outline is on both arcs', worst);
  for (const i of thick) for (const [k, p] of i.pts.slice(1).entries()) { const m = at([0, 1].map((j) => (p[j] + i.pts[k][j]) / 2)), r = Math.hypot(m[0] - G.c[0], m[1] - G.c[1]), q = G.of(m); if (q.s > 5 && q.s < G.L - 5 && Math.abs(q.off) > 120) worst = Math.max(worst, Math.min(Math.abs(r - 4125), Math.abs(r - 3875))); } ok(worst <= 1.01, 'and within 1 mm of them between its corners', worst); ok(s.items.some((i) => i.k === 'text' && /^W\s/.test(i.s)), 'with its name');
  const words = s.items.filter((i) => i.k === 'text' && i.rl === 'concrete').map(boxOf); ok(words.length > 0, 'its name has a place');
  const print = (w) => [...rcPrints(modelOf([w]).state).values()][0]; ok(print(WALL()) !== print(ends(WALL())) && print(WALL()) !== print(WALL(4000, 90, 3000, {}, true)) && print(WALL()) !== print({ ...WALL(), rise: 1100 }), 'its print changes with the rise and its side'); eq(print(WALL()), print(WALL()), 'and not by itself');
  // a generic wall across the crown is hidden where the concrete is; along the chord it is not
  const g = (w, y) => { const m = modelOf([w]); m.change('g', (tx) => tx.addGeneric({ type: 'existing', a: [500, y], b: [C - 500, y], z0: 0, z1: 2500, t: 100 })); return sheets(m)[0].items.filter((i) => i.rl === 'generic').length; }; ok(g(WALL(4000, 90, 3000, { open: [] }), RISE) > g(WALL(4000, 90, 3000, { open: [] }), 200), 'a generic wall stops at the arc', [g(WALL(4000, 90, 3000, { open: [] }), RISE), g(WALL(4000, 90, 3000, { open: [] }), 200)]);
});

// ---------------------------------------------------------------- body, clash, pointer, window, zone
await part('the body', () => {
  const { pos, idx } = Gw.meshOf(WALL(), 1), p = (i) => pos.slice(3 * i, 3 * i + 3), e = new Map(); let v = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => p(idx[i + k])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); for (let k = 0; k < 3; k++) { const q = idx[i + k] + '>' + idx[i + (k + 1) % 3]; e.set(q, (e.get(q) || 0) + 1); } }
  eq(idx.length / 3, 316, 'triangles'); near(v / 6e9, 4.2387, 0.0001, 'what it holds'); ok([...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1), 'closed');
});
if (real) await part('the clash check', async () => {
  const Cm = await load('clash-mesh.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), pipe = { type: 'beam', profile: 'HSS4X4X1/4', start: [C / 2 - 800, 0, 1500], end: [C / 2 + 800, 0, 1500] };
  const go = (w, more = []) => { const m = modelOf([w]); if (more.length) m.change('p', (tx) => { for (const x of more) tx.addMember(x); }); const X = full(m); return { X, r: runNow({ ...X, rules: Ru.firstRules(m.state) }).items }; }, own = (l, g) => l.filter((x) => [x.a, x.b].some((p) => p.group === g)).length, bare = (w) => ({ ...w, open: [] });
  eq(own(go(bare(WALL()), [pipe]).r, 'concrete'), 0, 'a pipe along the middle of the chord is clear of the arc'); ok(own(go(bare(ends(WALL())), [pipe]).r, 'concrete') > 0, 'and in the straight wall'); ok(own(go(bare(WALL()), [{ ...pipe, start: [C / 2, RISE - 800, 1500], end: [C / 2, RISE + 800, 1500] }]).r, 'concrete') > 0, 'one through the crown is found');
  const bars = (w) => go(w).r.filter((x) => x.a.group === 'rebar' && x.b.group === 'rebar'); ok(bars(WALL()).length <= bars(ends(WALL())).length, 'the bars of it among themselves: no more than in the straight wall', [bars(WALL()).length, bars(ends(WALL())).length]);
  const { X } = go(WALL()), G = Gw.geoOf(elOf(X)); let worst = 0; for (const p of Cm.ourPieces(X.state, X.built, {}).list.filter((q) => q.key.startsWith('rcbar'))) { const g = X.built.rc.items[0].res.groups[Number(p.key.split(':')[1])]; if (!g.arc) continue; const { pos } = p.mesh(), ring = pos.length / 24; const mid = Array.from({ length: ring }, (_, i) => [0, 1].map((k) => Array.from({ length: 8 }, (_, j) => pos[3 * (8 * i + j) + k]).reduce((a, b) => a + b, 0) / 8)); for (let i = 1; i < ring; i++) { const r = Math.hypot((mid[i][0] + mid[i - 1][0]) / 2 - G.c[0], (mid[i][1] + mid[i - 1][1]) / 2 - G.c[1]); worst = Math.max(worst, Math.min(...g.radii.map((q) => Math.abs(q - r)))); } } ok(worst > 0 && worst < 1.6, 'its level bars are within 1 mm of their arcs (the radius is listed to 1 mm)', worst);
});
if (real) await part('pointer, window and zone', async () => {
  const Sn = await load('snaps.js'), Ws = await load('winsel.js'), Zo = await load('zones.js'), X = full(modelOf([WALL()])), el = elOf(X), flat = (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false }), src = Sn.sourcesOf(X.state, X.built, { concrete: true }), pick = (x, y) => Sn.catchPoint(src, { ...flat([x, y]), project: flat, pxPerMm: () => 0.1, radius: 8 });
  const crown = pick(...CROWN); ok(crown?.kind === 'mid' && crown.id === el.id && Math.hypot(crown.p[0] - CROWN[0], crown.p[1] - CROWN[1]) < 0.01, 'the middle of the arc is caught', crown); eq(pick(C / 2, 0), null, 'the middle of the chord is not'); ok(pick(0, 0)?.kind === 'end', 'its start is', pick(0, 0)); ok(pick(-88.4, -88.4)?.kind !== 'corner' && pick(...Gw.geoOf(el).at(0, 125))?.kind === 'corner', 'and a corner of its end', pick(...Gw.geoOf(el).at(0, 125)));
  const items = Ws.selectionItems(X.state, X.built), take = (x, y, r, mode) => Ws.windowSelect(items, flat, Ws.rectPath(flat([x - r, y - r]), flat([x + r, y + r])), mode).length, all = Ws.windowSelect(items, flat, Ws.rectPath(flat([-200, -200]), flat([C + 200, 1400])), 'window'); eq(all.length, 1, 'a window round it takes it'); eq(Ws.windowSelect(items, flat, Ws.rectPath(flat([-200, -200]), flat([C + 200, 1200])), 'window').length, 0, 'not one that leaves the crown out'); eq(take(...CROWN, 200, 'crossing'), 1, 'one that touches the crown does');
  const zone = (x, y) => Zo.cleanZone({ name: 'Z', z: null, edge: 0, pts: [[x - 550, y - 550], [x + 550, y - 550], [x + 550, y + 550], [x - 550, y + 550]].map((p) => p.map(Math.round)) }).zone, place = Zo.placeIn(X.state, 'rc/elements', el); ok(Zo.touches(zone(...CROWN), place), 'a zone at the crown has it'); const wide = Zo.cleanZone({ name: 'Z', z: null, edge: 0, pts: [[-300, -300], [C + 300, -300], [C + 300, 1000], [-300, 1000]].map((p) => p.map(Math.round)) }).zone; ok(!Zo.covered([wide], place), 'a zone that ends under the crown has not all of it');
});

// ---------------------------------------------------------------- IFC
if (real) await part('the IFC file', async () => {
  const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), WI = await load('ifc/api.js'), X = full(modelOf([WALL(4000, 90, 3000, { bend: 'shop' }), WALL(6000, 60, 3000, { name: 'V', a: [0, 9000], b: [6000, 9000], rise: -6000 * (1 - Math.cos(Math.PI / 6)) })])), out = (q) => writeIfc(q.state, q.built, q.marks, q.sch, { now: new Date('2026-01-01T00:00:00Z') }), text = out(X);
  eq(text.split('"format":"detailcraft-rc-arc"').length + text.split('\\"format\\":\\"detailcraft-rc-arc\\"').length - 2, 2, 'each under the name of an arc'); ok(!/"format":"detailcraft-rc"/.test(text) && !/undefined|NaN/.test(text.replace(/'[0-9A-Za-z_$]{22}'/g, '')), 'none as a straight wall, and nothing is missing'); ok(out(X) === text, 'twice the same file');
  const S = full(modelOf([ends(WALL())])), flat = out(S); ok(/"format":"detailcraft-rc"/.test(flat.replace(/\\"/g, '"')) && !/detailcraft-rc-arc/.test(flat), 'a straight wall keeps the name it had');
  // its plan: two arcs whose middles are on the faces
  const lines = new Map([...text.matchAll(/^(#\d+)=\s*(\w+)\((.*)\);\s*$/gm)].map((m) => [m[1], [m[2], m[3]]])), nums = (s) => [...s.matchAll(/\((-?[\d.E+-]+),(-?[\d.E+-]+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]), body = [...lines.values()].find(([k, v]) => k === 'IFCWALL' && /'W'/.test(v)), ids = (s) => s.match(/#\d+/g) || [], reach = (id, want, seen = new Set()) => { if (seen.has(id)) return null; seen.add(id); const l = lines.get(id); if (!l) return null; if (l[0] === want) return l[1]; for (const q of ids(l[1])) { const r = reach(q, want, seen); if (r) return r; } return null; };
  const shape = ids(body[1]).map((q) => lines.get(q)?.[0] === 'IFCPRODUCTDEFINITIONSHAPE' && q).find(Boolean), pts = nums(reach(shape, 'IFCCARTESIANPOINTLIST2D')), curve = reach(shape, 'IFCINDEXEDPOLYCURVE'); eq([curve.split('IFCARCINDEX').length - 1, curve.split('IFCLINEINDEX').length - 1], [2, 2], 'its plan: two arcs and two ends'); eq([...new Set(pts.map(([x, y]) => Math.round(Math.hypot(x, y) * 100) / 100))].sort(), [3875, 4125], 'every point of it on a face, from the center of the arc');
  const { sectorOf } = await load('gwall-ifc.js'), G = Gw.geoOf(WALL()); near(Math.abs(sectorOf(G)(0, G.L, 125)[0][2]), Math.tan(Math.PI / 8), 1e-9, 'bulge of a quarter circle'); eq(text.split('=IFCOPENINGELEMENT(').length - 1, 2, 'a door in each');
  const api = new WI.IfcAPI(); await api.Init(); const r = await importIfc(WI, api, new TextEncoder().encode(text)), bare = (s) => s.rc.elements.map(({ id, ...e }) => e); eq(bare(r.state), bare(X.state), 'they come back as they were, arc and choice of bending'); eq(r.state.rc.loose?.length || 0, 0, 'no bar of theirs loose'); const B = full({ state: r.state }), marks = (q) => q.sch.rows.map((w) => [w.mark, w.count, w.length, w.form]); eq(marks(B), marks(X), 'with the same marks');
});

await part('no line goes through a word', () => {
  const Ss = { 'R 4000, a quarter': WALL(), 'R 6000, 172 degrees': WALL(6000, 172, 3500), 'five openings': MORE['five openings'] };
  for (const [name, w] of Object.entries(Ss)) { const it = made(w); for (const paper of ['A1', 'A3', 'A4']) {   // with its real bars, laps and all
    const s = sheetOf(it, paper), lines = s.items.filter((i) => i.k === 'path').flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((q, k) => [i.pts[k], q])), on = texts(s).filter((t) => { const b = boxOf(t), e = 0.05; return lines.some(([p, q]) => Ds.crosses(p, q, [b[0] + e, b[1] + e, b[2] - e, b[3] - e])); }); readable(s, name + ', its own bars, ' + paper); eq(on.map((t) => t.s), [], name + ' ' + paper + ': no line through a word');
  } }
});

console.log(`rc-arc-out: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
