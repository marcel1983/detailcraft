#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-arc.mjs — the curved concrete wall (rc/wall-arc.js): its lengths, concrete, bars, laps, openings, bending list, checks, what is refused, dividing, moving and mirroring. The sums are by hand. Invented examples only.
 *   node bin/test-detailcraft-rc-arc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
I.init({ strings: { ...words, 'rc.list.arc': 'arc, bent', 'rc.list.arc.site': 'arc, sprung', 'rc.draw.err.arc-top': 'arc top', 'rc.draw.err.arc-trim': 'arc trim', 'rc.draw.err.arc-mesh': 'arc mesh', 'rc.draw.err.arc-imported': 'arc imported', 'rc.chk.arc-tight': 'tight {r} {min}', 'rc.chk.arc-size': 'size {bar}', 'rc.chk.arc-gap': 'gap {gap}', 'rc.chk.arc-push': 'push', 'rc.chk.arc-lintel': 'lintel {n}', 'rc.chk.arc-ends': 'ends {bar} {count}' } });   // short ones, to be compared
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.05) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const El = await load('rc/elements.js'), Wa = await load('rc/wall-arc.js'), Br = await load('rc/bend-rule.js'), Ba = await load('rc/bars.js'), Rb = await load('rebar.js'), Gw = await load('gwall.js'), Cv = await load('concrete-volume.js'), Vo = await load('rc/volume.js');
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Pl = await load('rc-place.js'), Rm = await load('rc-move.js'), T = await load('transform.js'), B2 = await load('bars2.js'), Fr = await load('rc-frame.js');

const BARS = Rb.BARS, DOOR = { at: 2000, sill: 0, w: 900, h: 2100 }, C = 5656.854249, H = 1171.572875;   // R 4000, a quarter circle
const RAW = (o = {}) => ({ kind: 'wall', name: 'M-1', a: [0, 0], b: [C, 0], rise: H, z0: 0, z1: 3000, t: 250, cover: 40, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [DOOR], ends: { on: false }, trim: { bar: '#5' }, ...o });
const wall = (o) => { const r = El.cleanElement(RAW(o), BARS); if (!r.ok) throw new Error('refused ' + say(r)); return r.element; };
const SET = El.cleanSettings({}), ctx = { bars: BARS, settings: SET, elements: [] };
const bars = (e, s = {}) => El.elementBars(e, { ...ctx, settings: { ...SET, ...s } }), levels = (res) => res.groups.filter((g) => g.shape === 'arc' && !g.role.startsWith('trim')), ups = (res) => res.groups.filter((g) => g.shape === 'S' && g.bar === '#5' && !g.role.startsWith('trim'));
const volume = (e) => Vo.volumeOf(Cv.elementPieces(e)) / 1e9, perFace = (e, polys) => { const G = Gw.geoOf(e), by = new Map(); for (const p of polys) { const k = Math.round(G.of(p[0]).off); by.set(k, (by.get(k) || 0) + 1); } return by; };
const codes = (e, res = bars(e)) => El.checkElement(e, res, ctx).filter((c) => c.code.startsWith('arc-')).map((c) => c.code).sort();
const modelOf = (...els) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }), ids = []; m.change('made', (tx) => { for (const e of els) ids.push(tx.addRc(e)); }); return { m, ids }; };
/** What each bar is, without where it stands. */
const list = (res) => res.groups.map((g) => [g.role.replace(/^f[12]-/, ''), g.bar, g.shape, g.count, Math.round(g.length), g.form || '', ...Object.values(g.dims).map((v) => Math.round(v))].join('|')).sort();
/** The least cover of a bar drawn with its curves: to the two faces, and to the two ends. A level bar ends square to itself. */
function covers(e, g, polys = g.polys) {
  const G = Gw.geoOf(e), side = g.shape === 'arc' ? 0 : BARS.get(g.bar).db / 2, db = BARS.get(g.bar).db / 2; let face = Infinity, end = Infinity;
  for (const pts of polys) { const line = Ba.tessellate(pts, g.rc, 12, 0.02); line.slice(1).forEach((q, i) => { for (let k = 0; k <= 20; k++) { const p = line[i].map((v, j) => v + (q[j] - v) * k / 20), { off } = G.of(p), r = Math.hypot(p[0] - G.c[0], p[1] - G.c[1]), d = (s) => { const [x, y] = G.T(s), o = G.at(s); return (p[0] - o[0]) * x + (p[1] - o[1]) * y; }; face = Math.min(face, e.t / 2 - Math.abs(off) - db); if (r > 0) end = Math.min(end, d(0) - side, -d(G.L) - side); } }); }
  return { face, end };
}

await part('its line', () => {
  const s = Wa.arcSays(wall());
  near(s.R, 4000, 'R', 0.06); near(s.L, 6283.2, 'centre line: 4000 x pi/2'); near(s.Lo, 6479.5, 'outer face: 4125 x pi/2'); near(s.Li, 6086.8, 'inner face: 3875 x pi/2'); near(s.deg, 90, 'a quarter', 0.01);
  near(Wa.widthFromCentre(900, 4000, 250, 'outer'), 928.1, 'a door of 900 at the outer face'); near(Wa.widthFromCentre(900, 4000, 250, 'inner'), 871.9, 'and at the inner one'); near(Wa.widthToCentre(928.125, 4000, 250, 'outer'), 900, 'and back');
  eq([Wa.toCentre(4125, 250, 'outer'), Wa.toCentre(3875, 250, 'inner'), Wa.toCentre(4000, 250), Wa.fromCentre(4000, 250, 'outer')], [4000, 4000, 4000, 4125], 'a radius given at a face');
  const so = Wa.setOut(wall()); near(so[0].mid, H, 'the crown', 0.001); near(so.at(-1).x, C / 2, 'up to the end of the chord', 0.001); eq(so.at(-1).mid, 0, 'where it is 0'); eq(so.at(-1).inner, null, 'the inner face ends before');
  for (const r of so) for (const [k, R] of [['mid', s.R], ['outer', s.Ro], ['inner', s.Ri]]) if (r[k] !== null) near(Math.hypot(r.x, r[k] + s.R - s.h), R, `${k} at ${r.x}: on its circle`, 0.001);
  ok(so.length <= 13 && Wa.setOut(wall({ b: [56569, 0], rise: 11716 })).length <= 13, 'never more than 13 rows');
  const F = El.panelFrame(wall()); near(F.U, 6283.2, 'its panel is the unrolled wall'); ok(!!F.arc && El.panelFrame(wall({ rise: 0 })).arc === undefined, 'and has its line');
  const B = El.bodyOf(wall()); near(B.size[0], 5833.6, 'box: 2 x 4125 x sin 45'); near(B.size[1], 3000, 'box: height'); near(B.size[2], 1385, 'box: 4125 - 3875 x cos 45', 0.1);
  for (const rise of [H, -H]) { const e = wall({ rise }), b = El.bodyOf(e), G = Gw.geoOf(e); for (const [s0, off] of [[0, 125], [0, -125], [G.L / 2, 125], [G.L / 2, -125], [G.L, 125], [G.L, -125]]) { const p = [...G.at(s0, off), 100], d = p.map((v, i) => v - b.o[i]), on = [b.ex, b.ey, b.ez].map((x) => x[0] * d[0] + x[1] * d[1] + x[2] * d[2]); ok(on.every((v, i) => v > -0.01 && v < b.size[i] + 0.01), `box of ${rise}: holds ${s0}, ${off}`, on); } }
});

await part('concrete', () => {
  near(volume(wall()), 4.2399, 'less the door of 0.9 x 2.1 x 0.25', 1e-4); near(volume(wall({ open: [] })), 4.7124, '6.2832 x 0.25 x 3', 1e-4); near(volume(wall({ rise: -H })), volume(wall()), 'curved the other way', 1e-9);
  near(volume(wall({ open: [DOOR, { at: 4000, sill: 900, w: 600, h: 600 }, { at: 4200, sill: 1800, w: 600, h: 600 }] })), 4.2399 - 0.18, 'windows one over part of the other', 1e-4);
});

await part('level bars', () => {
  const e = wall({ open: [] }), res = bars(e), g = levels(res).sort((a, b) => b.length - a.length), [o, i] = g; eq(g.length, 2, 'one form at each face');
  near(o.rc[0], 4078.65, 'outer: 4125 - 40 - 6.35'); near(o.length, 6326.7, 'outer: its length', 0.3); near(i.rc[0], 3921.35, 'inner: 3875 + 40 + 6.35'); near(i.length, 6079.6, 'inner: its length', 0.3);
  near(o.dims.A, 4090, 'outer: A'); near(o.dims.B, 5720, 'outer: B, the chord', 1); near(o.dims.C, 1177, 'outer: C, the rise', 1); near(i.dims.A, 3930, 'inner: A'); near(i.dims.B, 5498, 'inner: B', 1); near(i.dims.C, 1131, 'inner: C', 1);
  for (const q of g) { const c = covers(e, q); near(c.face, 40, q.form + ': cover at the face', 0.1); ok(c.end > 39.9, q.form + ': cover at the ends', c); eq(q.flat.length, q.polys.length, q.form + ': each bar also unrolled'); eq(q.arc, true, q.form + ': says that it is an arc'); }
  const pts = o.polys[0], dev = (tol) => { const G = Gw.geoOf(e), l = Ba.tessellate(pts, o.rc, 6, tol); return Math.max(...l.slice(1).map((p, k) => o.rc[0] - Math.hypot((p[0] + l[k][0]) / 2 - G.c[0], (p[1] + l[k][1]) / 2 - G.c[1]))); };
  ok(dev(1) <= 1 && dev(0) > 1, 'drawn within 1 mm of the arc', [dev(1), dev(0)]);
  const deep = wall({ a: [0, 0], b: [2 * 4000 * Math.sin(85 * Math.PI / 180), 0], rise: 4000 * (1 - Math.cos(85 * Math.PI / 180)), open: [] }), d = bars(deep, { stock: 15000 }); eq(levels(d).map((q) => [q.rc.length, q.polys[0].length]), [[2, 4], [2, 4]], '170 degrees: two arcs, and one bar');
  near(levels(d)[0].length, Ba.tessellate(levels(d)[0].polys[0], levels(d)[0].rc, 6, 0.01).reduce((s, p, k, l) => (k ? s + Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0), 0), 'as long as it is drawn', 0.5);
  const cut = bars(wall()); ok(cut.groups.filter((q) => q.shape === 'arc').every((q) => q.flat.every(([a, b]) => q.role.startsWith('trim') || a[1] > 2100 || b[0] <= 2000 - 39 || a[0] >= 2900 + 39)), 'the door stops them, at the cover of its sides on the unrolled wall');
});

await part('upright bars', () => {
  const e = wall({ open: [] }), res = bars(e), G = Gw.geoOf(e), all = ups(res).flatMap((g) => g.polys); eq([...perFace(e, all).values()], [22, 22], '22 at each face');
  const s = [...new Set(all.map((p) => G.of(p[0]).s.toFixed(3)))].map(Number).sort((a, b) => a - b); eq(s.length, 22, 'on the same rays'); near((s[1] - s[0]) * 4064.35 / 4000, 299.3, 'apart at the outer face', 0.15); near((s[1] - s[0]) * 3935.65 / 4000, 289.8, 'and at the inner one', 0.15);
  for (const g of ups(res)) ok(covers(e, g).end > 39.95, 'cover at the ends', covers(e, g)); near(Math.min(...ups(res).map((g) => covers(e, g).end)), 40, 'and no more than that at the inner layer', 0.1);
  const clear = bars(wall({ open: [], v: { bar: '#5', s: 300, rule: { k: 'clear', g: 200 } } })), q = [...new Set(ups(clear).flatMap((g) => g.polys).map((p) => G.of(p[0]).s.toFixed(3)))].map(Number).sort((a, b) => a - b); ok((q[1] - q[0]) * 3935.65 / 4000 - 15.9 >= 200 - 0.1, 'a clear gap is that of the inner layer', q[1] - q[0]);
});

await part('bent in the shop or sprung', () => {
  const b = (n) => BARS.get(n), at = (n, r, l) => Br.shopBent(b(n), r, l);
  eq([at('#4', 4079, 6300), at('#5', 4079, 6300), at('#4', 3000, 5000), at('#4', 4079, 2900), at('H12', 4079, 6000), at('H10', 4079, 2000)], [false, true, true, true, true, false], 'the tables');
  eq(Br.shopBent(Rd.barOf('Ø11'), 4000, 6000), null, 'a size in no table'); eq([Br.sprung({ bend: 'shop' }, b('#4'), 4079, 6300), Br.sprung({ bend: 'site' }, b('#5'), 4079, 6300), Br.sprung({}, b('#4'), 4079, 6300)], [false, true, true], 'what the wall says comes first');
  const s = levels(bars(wall({ open: [] }))), h = levels(bars(wall({ open: [], bend: 'shop' }))); ok(s.every((g) => g.site === true) && h.every((g) => !g.site), 'on the bars', [s[0], h[0]].map((g) => g.form)); eq(s.map((g) => Math.round(g.length)), h.map((g) => Math.round(g.length)), 'the same lengths');
  const { m, ids } = modelOf(RAW({ open: [] })), rows = Rd.rcBuild(m.state).schedule.rows, arc = rows.filter((r) => r.shape === 'arc'); eq(arc.length, 2, 'two rows of the list'); ok(new Set(arc.map((r) => r.mark)).size === 2, 'with two marks'); eq([...new Set(arc.map((r) => Rb.beyondList(r)))], ['arc, sprung'], 'and said so'); ok(rows.every((r) => r.shape === 'arc' || !r.site), 'the others are not');
  m.change('bend', (tx) => tx.updateRc(ids[0], { bend: 'shop' })); eq([...new Set(Rd.rcBuild(m.state).schedule.rows.filter((r) => r.shape === 'arc').map((r) => Rb.beyondList(r)))], ['arc, bent'], 'bent when the wall says it'); ok(!!arc[0].roles.join().match(/4079|3921/), 'its radius is in words', arc[0].roles);
  const two = modelOf(RAW({ open: [] }), RAW({ a: [0, 9000], b: [C, 9000], open: [], bend: 'shop' })).m, r2 = Rd.rcBuild(two.state).schedule.rows.filter((r) => r.shape === 'arc'); eq(new Set(r2.map((r) => r.mark)).size, 4, 'a bent and a sprung bar of one size are two marks');
});

await part('a list that was sent', async () => {
  const Lr = await load('bar-list-rec.js'), Se = await load('bar-sent.js'), Rw = await load('bar-rows.js'), rows = Rd.rcBuild(modelOf(RAW({ open: [] })).m.state).schedule.rows.map((r) => ({ k: '0123456789ABCDEF', ...r, k: '0123456789ABCDEF' })), c = Lr.cleanBarList({ no: 1, at: '2026-01-01', rows: Se.listRows(rows) });
  eq([c.lost, c.rec.rows.length], [0, rows.length], 'keeps the bars of an arc'); eq(Rw.listedRows(c.rec).filter((r) => r.shape === 'arc').map((r) => Rb.beyondList(r)), ['arc, sprung', 'arc, sprung'], 'and that they are sprung');
});

await part('the ends', () => {
  const e = wall({ open: [], ends: { on: true, bar: '#4' } }), res = bars(e), g = res.groups.filter((q) => q.role === 'edge'); ok(g.length >= 1 && g.every((q) => q.shape === 'U'), 'U-bars', g.map((q) => q.shape)); eq(new Set(g.map((q) => [q.length, ...Object.values(q.dims)].map((v) => Math.round(v)).join())).size, 1, 'one form at both ends');
  for (const q of g) { const c = covers(e, q); ok(c.face > 39.9 && c.end > 39.9, 'their cover at every place', c); ok(c.face < 41.5, 'and hardly more', c); }
  const leg = Math.hypot(...g[0].polys[0][1].map((v, k) => v - g[0].polys[0][0][k])); near(res.info.arc.gap, leg ** 2 / 8 / 3921.35, 'how far the legs are from the level bars', 0.5); if (res.info.arc.gap > 10) ok(codes(e, res).includes('arc-gap'), 'told'); near(Wa.legGap(625, 3921), 12.5, 'a leg of 625', 0.05);
  const R = 375, a = Math.PI / 3, no = wall({ b: [2 * R * Math.sin(a), 0], rise: R * (1 - Math.cos(a)), open: [], ends: { on: true, bar: '#4' } }), nr = bars(no), made = nr.groups.filter((q) => q.role.startsWith('edge')); ok(made.length ? made.every((q) => covers(no, q).face > 39) : codes(no, nr).includes('arc-ends'), 'so tight that no U fits: none, and it is said', [made.length, codes(no, nr)]);
  const tie = wall({ open: [{ at: 300, sill: 0, w: 900, h: 2100 }], ends: { on: true, bar: '#4' } }), r = bars(tie), all = r.groups.filter((q) => q.role.startsWith('edge')); ok(r.groups.some((q) => q.role === 'edge-tie'), 'a pier of 300 has ties', all.map((q) => q.role)); for (const q of all) { const c = covers(tie, q); ok(c.face > 38 && c.end > 38, q.role + ': cover', c); }
  const low = bars(wall({ open: [], ends: { on: true, bar: '#4' }, rise: -H })); eq(list(low), list(res), 'curved the other way: the same bars');
});

await part('end bars that cannot be bent, and those that run into others', () => {
  const at = (R, deg, o) => { const a = deg * Math.PI / 360; return wall({ b: [2 * R * Math.sin(a), 0], rise: R * (1 - Math.cos(a)), open: [], ...o }); }, us = (r) => r.groups.filter((g) => g.role === 'edge'), count = (r) => us(r).reduce((n, g) => n + g.polys.length, 0);
  for (const [R, t, bar] of [[1500, 200, '#5'], [1500, 200, '#4'], [4000, 150, '#5'], [2000, 150, '#4'], [8000, 200, '#5']]) { const e = at(R, 45, { t, faces: 1, ends: { on: true, bar } }), r = bars(e), c = El.checkElement(e, r, ctx).find((x) => x.code === 'arc-ends'), flat = bars(wall({ a: [0, 0], b: [Gw.geoOf(e).L, 0], rise: 0, open: [], t, faces: 1, ends: { on: true, bar } })); eq([count(r), c?.status, c?.vars.count], [0, 'fail', count(flat)], [R, t, bar].join(' ') + ': none is drawn, and it is said'); ok(!El.checkElement(e, r, ctx).some((x) => x.code === 'edge') && !r.info.arc.legs, 'nothing more is said of them'); }   // out to out a U of #5 needs 2 x 47.6 + 2 x 15.9 = 127
  for (const t of [200, 225, 250, 300]) for (const bar of ['#3', '#4', '#5']) for (const R of [2000, 4000, 8000]) { const e = at(R, 45, { t, ends: { on: true, bar } }), b = BARS.get(bar); for (const g of us(bars(e))) ok(g.dims.A >= 2 * g.rc + b.db - 0.01 && covers(e, g).face > 39.9, [t, bar, R].join(' ') + ': wide enough for its two bends, with its cover', [g.dims, g.rc]); }
  const e = wall({ open: [], ends: { on: true, bar: '#4' } }), r = bars(e); eq(r.info.arc.legs, 88, 'legs of 825 at 4000: in each of the 22 U-bars both legs run into 2 vertical bars'); eq(El.checkElement(e, r, ctx).find((c) => c.code === 'arc-legs')?.vars, { n: 88 }, 'and it is said');
  const far = wall({ b: [20000, 0], rise: 500, open: [], ends: { on: true, bar: '#4' } }); ok(!codes(far, bars(far)).some((c) => c === 'arc-legs' || c === 'arc-gap'), 'nothing is said on a wide curve'); const s = wall({ rise: 0, open: [], ends: { on: true, bar: '#4' } }); ok(!codes(s, bars(s)).some((c) => c.startsWith('arc-')), 'nor of a straight wall');
});

await part('laps', () => {
  const e = wall({ a: [0, 0], b: [14142.1, 0], rise: 2929, open: [] }), res = bars(e), g = levels(res); ok(g.length >= 2 && g.every((q) => q.length <= SET.stock + 1), 'no bar longer than the stock', g.map((q) => q.length)); const P = bars({ ...e, lapPlan: { mode: 'at', at: [7000], free: [], draw: 'ticks' } }), G = Gw.geoOf(e); ok(P.marks.length > 0 && P.marks.every((m) => m.pts.every((p) => Math.abs(G.of(p).off) < 90)), 'the marks of laps, in the wall', P.marks.length);
  const mid = P.marks.map((m) => G.of(m.pts[0]).s), c = (Math.min(...mid) + Math.max(...mid)) / 2; near(c, 7000, 'a lap typed at 7000 is there, along the centre line', 1);
  const tall = wall({ z1: 15000, open: [] }), hi = bars(tall), v = hi.groups.filter((q) => q.bar === '#5' && q.shape === 'S'); ok(v.length >= 2 && v.every((q) => q.length <= SET.stock + 1 && covers(tall, q).face > 39), 'upright bars with laps', v.map((q) => [q.length, covers(tall, q)]));
  const s = bars(wall({ a: [0, 0], b: [Gw.geoOf(e).L, 0], rise: 0, open: [] })); eq(g.reduce((n, q) => n + q.count, 0), s.groups.filter((q) => q.bar === '#4').reduce((n, q) => n + q.count, 0), 'as many pieces as the straight wall as long');
});

await part('so flat that it is straight', () => {
  const f = wall({ rise: 0.1 }); ok(!('rise' in f), 'no rise is kept'); eq(JSON.stringify(f), JSON.stringify(wall({ rise: undefined })), 'the record of the straight wall'); eq(JSON.stringify(bars(f).groups), JSON.stringify(bars(wall({ rise: undefined })).groups), 'and its bars');
  ok(!('bend' in wall({ rise: 0, bend: 'shop' })) && wall({ bend: 'x' }).bend === undefined, 'nor how its bars are bent');
  eq([El.cleanElement(RAW({ rise: C / 2 }), BARS), El.cleanElement(RAW({ rise: 3000 }), BARS), El.cleanElement(RAW({ b: [300, 0], rise: 100, open: [] }), BARS), El.cleanElement(RAW({ tops: [3000, 2500] }), BARS)].map((r) => r.ok || [r.code, r.vars.why]), [['arc', 'half'], ['arc', 'half'], ['arc', 'inner'], ['arc', 'arc-top']], 'what it cannot be');
  ok(El.cleanElement(RAW({ tops: [3000, 3000] }), BARS).ok, 'two equal heights are a level top');
});

await part('openings', () => {
  const e = wall({ open: [] }), r = Pl.fitOpening(e, { at: 6000, sill: 900, w: 200, h: 600 }); ok(r.ok && !r.pushed && r.open.at === 6000, 'one at 6000, past the length of the chord', r); ok(El.cleanElement(RAW({ open: [{ at: 6000, sill: 900, w: 200, h: 600 }] }), BARS).ok, 'and the model takes it'); eq(El.cleanElement(RAW({ open: [{ at: 6100, sill: 900, w: 200, h: 600 }] }), BARS).vars?.why, 'fit', 'one past the end');
  const G = Gw.geoOf(e), p = [...G.at(3000, 100), 1500], q = Pl.openingAt(e, p, { kind: 'hole' }); ok(q.ok && q.open.at === 2700 && q.open.sill === 1200, 'a click on its face', q); near(Pl.placeOn(e, p).u, 3000, 'on the ray', 0.001);
  const d = wall(), rect = Pl.openingRect(d, DOOR), off = rect.map((x) => G.of(x).off); ok(rect.length > 4 && off.every((v) => Math.abs(v) < 0.01), 'its ring is on the curve', rect.length); ok(Pl.openingRect(d, DOOR, { plan: true }).every((x) => Math.abs(Math.abs(G.of(x).off) - 125) < 0.01), 'and in plan at the two faces');
  const mid = Pl.gripsOf(d).find((x) => x.part === 'mid'); near(G.of(mid.p).s, 2450, 'its grip', 0.01); near(Math.abs(mid.n[0] * G.N(2450)[0] + mid.n[1] * G.N(2450)[1]), 1, 'square to the wall there', 1e-9); const dr = Pl.dragOpening(d, 0, 'mid', [...G.at(3450), 1050]); ok(dr.ok && dr.open.at === 3000, 'dragged along it', dr);
  eq(Pl.wallAt([{ id: 'r1', ...e }], [C / 2, 0], { reach: 50 }), null, 'the middle of the chord is not in the wall'); ok(!!Pl.wallAt([{ id: 'r1', ...e }], [...G.at(1000, 60)], {}), 'a place in its thickness is');
  eq(Pl.cutAt(e, [C / 2, H], {}).snapped, 'mid', 'its middle is caught'); const c = Pl.cutAt(e, [...G.at(1500), 0], { lines: [{ a: [G.at(1540)[0], -5000], b: [G.at(1540)[0], 5000] }] }); near(c.s, 1540, 'where a grid line crosses it', 0.01);
});

await part('everything inside', () => {   // a trimmer of #5 lies on the line of the #4 level bars, as in a straight wall: 1.6 nearer to the face
  for (const [o, n] of [[{}, 'with the door'], [{ rise: -H }, 'the other way'], [{ faces: 1 }, 'one face'], [{ open: [DOOR, { at: 4000, sill: 900, w: 1200, h: 1200 }], ends: { on: true, bar: '#4' } }, 'with a window and ends']]) {
    const e = wall(o), G = Gw.geoOf(e), res = bars(e); for (const g of res.groups) { const c = covers(e, g); ok(c.face > (g.role === 'trim-u' ? 38.3 : 39.8) && c.end > 39.2, n + ': cover of ' + g.role, c); eq(g.flat?.length, g.polys.length, n + ': unrolled ' + g.role); ok(g.polys.every((p, i) => g.shape === 'arc' || p.every((q, k) => { const f = g.flat[i][k], m = G.at(f[0], e.t / 2 - f[2]); return Math.hypot(q[0] - m[0], q[1] - m[1]) < 0.01 && Math.abs(q[2] - f[1]) < 0.01; })), n + ': the same places ' + g.role); }
    const s = bars(wall({ ...o, a: [0, 0], b: [G.L, 0], rise: 0 })), sum = (r, f) => r.groups.filter(f).reduce((q, g) => q + g.count, 0); for (const k of ['trim-u', 'trim-v']) eq(sum(res, (g) => g.role === k), sum(s, (g) => g.role === k), n + ': as many of ' + k + ' as the straight wall as long');
  }
});

await part('divided', () => {
  const e = wall({ open: [] }), r = Pl.splitWall(e, Gw.geoOf(e).L / 2, {}); ok(r.ok, 'in the middle', r); for (const q of [r.first, r.second]) { const G = Gw.geoOf(q); near(G.C, 3061.5, 'chord: 8000 x sin 22.5', 0.1); near(q.rise, 304.5, 'rise: 4000 x (1 - cos 22.5)', 0.1); near(G.L, 3141.6, 'length', 0.1); near(G.R, 4000, 'radius', 0.1); ok(El.cleanElement(q, BARS).ok, 'is a wall'); }
  near(volume(El.cleanElement(r.first, BARS).element) + volume(El.cleanElement(r.second, BARS).element), volume(e), 'the same concrete', 1e-5); const d = Pl.splitWall(wall(), 4000, {}); eq([d.first.open.length, d.second.open.length, d.first.open[0].at], [1, 0, 2000], 'the door stays in its piece'); eq(Pl.splitWall(wall(), 2400, {}).why, 'opening', 'not through a door');
  const n = Pl.splitWall(wall({ open: [], v: { bar: '#5', s: 300, rule: { k: 'fixed', n: 22 } } }), 3141.6, {}); eq([n.first.v.rule.n, n.second.v.rule.n], [12, 12], 'a number of bars: no farther apart than they were');
  const { m, ids } = modelOf(RAW({ open: [] })); m.change('cut', (tx) => tx.splitRc(ids[0], 3000)); eq(m.state.rc.elements.length, 2, 'by the model'); ok(m.state.rc.elements.every((q) => Math.abs(Gw.geoOf(q).R - 4000) < 0.1), 'both on the same circle');
  ok(Pl.crossesCut(e, 3141.6, [[...Gw.geoOf(e).at(3000), 500], [...Gw.geoOf(e).at(3300), 500]]) && !Pl.crossesCut(e, 3141.6, [[...Gw.geoOf(e).at(1000), 500], [...Gw.geoOf(e).at(1300), 500]]), 'a bar placed by hand that goes through the cut');
});

await part('moved and mirrored', () => {
  const e = { id: 'r1', phase: 1, ...wall({ ends: { on: true, bar: '#4' } }) }, was = list(bars(e)), xf = T.mirrorXf([0, 500, 0], [1000, 900, 0]), one = Rm.movedRc(e, xf), two = Rm.movedRc(one, xf);
  near(one.rise, -H, 'mirrored it curves the other way', 1e-6); near(volume(one), volume(e), 'the same volume', 1e-9); eq(list(bars(one)), was, 'the same bars'); const { id, phase, ...rest } = e; for (const k of ['a', 'b']) two[k].forEach((v, i) => near(v, rest[k][i], 'twice: as before', 1e-4)); near(two.rise, H, 'twice: its rise', 1e-9);
  for (const [n, x] of [['moved', T.moveXf(1234, -567, 300)], ['turned 30', T.rotateXf([100, 200, 0], 30)]]) { const q = Rm.movedRc(e, x); eq(q.rise, e.rise, n + ': its rise'); eq(list(bars(q)), was, n + ': its bars'); const a = bars(e).groups[0].polys[0][0], b = bars(q).groups[0].polys[0][0], w = T.applyPt(x, a); ok(Math.hypot(...w.map((v, i) => v - b[i])) < 0.01, n + ': they go with it', [w, b]); }
  const L = Rm.rcLines(e); ok(L.length > 8 && L.flat().every((p) => Math.abs(Gw.geoOf(e).of(p).off) < 0.01), 'drawn along its line while it is dragged', L.length); ok(Rm.rcSpot(e) !== Rm.rcSpot({ ...e, rise: -H }) && Rm.rcSpot(e) === Rm.rcSpot({ ...e, a: e.b, b: e.a, rise: -H }), 'its spot: the other way round is the same place');
});

await part('changed in the model', () => {
  const { m, ids } = modelOf(RAW({ b: [6000, 0], rise: undefined, open: [] })), el = () => m.state.rc.elements[0], r = Wa.arcRadius(el(), 5000, 'left'); ok(r.ok, 'a radius typed', r); m.change('curve', (tx) => tx.updateRc(ids[0], r.patch)); near(el().rise, 1000, 'R 5000 on a chord of 6000', 0.001); near(Gw.geoOf(el()).L, 6435, 'its length');
  eq(Wa.arcRadius(el(), 2500).why, 'radius', 'one too small for the chord'); const q = Wa.arcEnds(el(), [0, 0], [5000, 0]); m.change('ends', (tx) => tx.updateRc(ids[0], q.patch)); near(Gw.geoOf(el()).R, 5000, 'other ends keep the radius', 0.01);
  const no = (patch, word) => { const before = JSON.stringify(m.state.rc); eq(thrown(() => m.change('no', (tx) => tx.updateRc(ids[0], patch))), word, 'refused: ' + word); eq(JSON.stringify(m.state.rc), before, word + ': nothing changed'); };
  no({ tops: [3000, 2500] }, 'arc top'); no({ mesh: { near: { type: { name: 'x', length: 6000, width: 2400, d1: 6, d2: 6, s1: 150, s2: 150 } } } }, 'arc mesh'); no({ rise: 2500 }, t('gwall.err.half'));
  m.change('straight', (tx) => tx.updateRc(ids[0], { rise: 0 })); ok(!('rise' in el()), 'and straight again');
  const e = wall(); eq([Pl.topsPatch(e, [3000, 2000]).why, Pl.peakAdd(e).why, Pl.dragTop(e, 't0', [0, 0, 2500]).why, Pl.trimTo(e, []).why, Pl.topGripsOf(e).length], ['arc-top', 'arc-top', 'arc-top', 'arc-trim', 0], 'its top'); const imp = { ...wall(), bars: 'imported' }; eq([Rd.shapeClash({ ...imp, rise: undefined }, imp), Rd.shapeClash(imp, { ...imp, rise: 900 }), Rd.shapeClash(imp, { ...imp, name: 'x' }), Rd.shapeClash(imp, { ...imp, z1: 3500 })], ['arc-imported', 'arc-imported', null, null], 'a wall whose bars came from a file');
  const a = Rd.rcAnchor({ rc: { elements: [{ id: 'r1', ...e }] } }, { kind: 'rc', id: 'r1' }); near(Math.abs(Gw.geoOf(e).of(a).off), 125, 'its mark stands at its face', 0.01);
  const made = Pl.wallFrom([0, 0, 0], [C, 0, 0], { t: 250, z0: 0, z1: 3000, rise: H }); ok(made.ok && made.e.rise === H, 'drawn', made); eq([Pl.wallFrom([0, 0], [C, 0], { z0: 0, z1: 3000, rise: 3000 }).why, Pl.wallFrom([0, 0], [C, 0], { z0: 0, z1: 3000, rise: 3000 }).arc], ['half', true], 'not half a circle'); ok(Pl.wallOutline([0, 0], [C, 0], 250, 0, H).length > 8 && Pl.wallOutline([0, 0], [C, 0], 250, 0).length === 4, 'its outline');
  const n = new Md.Model(); n.load(modelOf(RAW()).m.toJSON()); eq(n.state.rc.elements[0].rise, H, 'kept by the file');
});

await part('a column has a rise of another kind', () => {
  const col = { kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 400, d: 400, rise: 300 }; ok(!Wa.isArc(col) && Wa.isArc(wall()) && !Wa.isArc(wall({ rise: 0 })), 'only a wall is an arc'); const S = (...e) => ({ rc: { elements: e, settings: SET } });
  ok(Wa.usesArc(S(wall())) && !Wa.usesArc(S(col)) && !Wa.usesArc(S(wall({ rise: 0 }))) && !Wa.usesArc({}), 'usesArc'); ok(!B2.usesBars7(S(wall())) && B2.usesBars7(S(col)), 'the file says so of the column alone, as before');
  eq(Object.keys(Fr).includes('frameMakes') && Fr.frameMakes ? JSON.stringify(Fr.frameMakes(S(wall()))) === JSON.stringify(Fr.frameMakes(S(wall({ rise: 0 })))) : true, true, 'nor is the wall counted with them');
});

await part('what is said of it', () => {
  const at = (Ri) => { const R = Ri + 125, a = Math.PI / 3; return wall({ b: [2 * R * Math.sin(a), 0], rise: R * (1 - Math.cos(a)), open: [] }); }; ok(codes(at(250)).includes('arc-tight'), '250 + 40 is under 300'); ok(!codes(at(262)).includes('arc-tight'), '262 + 40 is not');
  ok(codes(wall()).includes('arc-push') && !codes(wall({ b: [C * 2, 0], rise: H * 2 })).includes('arc-push') && !codes(wall({ faces: 1 })).includes('arc-push'), 'R under 20 t with two faces'); eq(codes(wall({ open: [{ at: 2000, sill: 0, w: 1100, h: 2100 }] })).filter((c) => c === 'arc-lintel').length, 1, 'an opening over 4 t wide'); ok(!codes(wall()).includes('arc-lintel'), 'and not one of 900');
  eq(codes(wall({ rise: 0 })), [], 'nothing of a straight wall');
  const big = Rb.BARS.has('#14') ? wall({ u: { bar: '#14', s: 300 }, open: [] }) : null; if (big) ok(!codes(big).includes('arc-size'), '#14 is in the table');
  const un = { ...wall({ open: [] }), u: { bar: 'Ø11', s: 300 } }, map = { get: (n) => Rd.barOf(n), has: (n) => !!Rd.barOf(n), values: () => BARS.values() }, c2 = { ...ctx, bars: map }, say2 = (e) => El.checkElement(e, El.elementBars(e, c2), c2).filter((c) => c.code === 'arc-size').length; eq([say2(un), say2({ ...un, bend: 'site' })], [1, 0], 'a size in no table, until somebody says it');
});

await part('a beam on it', () => {
  const beam = (o) => { const r = El.cleanElement({ kind: 'beam', w: 300, h: 500, ...o }, BARS); if (!r.ok) throw new Error(say(r)); return { id: 'b', ...r.element }; }, Sb = (R) => R, e = { id: 'w', ...wall({ open: [] }) };
  const spans = async (b, w) => (await load('rc/seismic-beam.js')).beamSpans(b, { elements: [b, w], footings: [], bars: BARS, settings: SET }, { supInfo: [{}, {}], joints: [], L: Math.hypot(...b.b.map((v, i) => v - b.a[i])) });
  return Promise.all([spans(beam({ a: [C / 2, -3000, 3400], b: [C / 2, 3000, 3400] }), e), spans(beam({ a: [C / 2, -3000, 3400], b: [C / 2, 800, 3400] }), e), spans(beam({ a: [C / 2, -3000, 3400], b: [C / 2, 3000, 3400] }), { id: 'w', ...wall({ open: [{ at: 2700, sill: 1000, w: 900, h: 1900 }] }) })]).then(([a, n]) => {
    const s = a.supports[0]; eq(a.supports.length, 1, 'one support where it crosses'); if (s) { near((s.t0 + s.t1) / 2, 3000 + H, 'at the curve and not at the chord', 2); near(s.t1 - s.t0, 250, 'as long as the wall is thick', 12); } eq(n.supports.length, 0, 'one that ends over the chord is not on it');
  });
});

await part('over 2000 thick', () => {   // the line of a wall goes through gwall.js, whose own walls are at most 2000 thick
  const a = Math.PI / 6, e = wall({ b: [20000 * Math.sin(a), 0], rise: 10000 * (1 - Math.cos(a)), t: 2500, open: [] }), r = Pl.splitWall(e, 5000, {}), two = r.ok ? [r.first, r.second].map((q) => El.cleanElement(q, BARS).element) : [];
  eq([r.ok, two.map((q) => Wa.isArc(q)), two.map((q) => Math.round(Gw.geoOf(q).R))], [true, [true, true], [10000, 10000]], 'divided: two arcs of the same radius'); near(two.reduce((s, q) => s + volume(q), 0), volume(e), 'and the same concrete', 1e-4); near(volume(e), 10.47198 * 2.5 * 3, 'by hand: 10000 x pi/3 x 2.5 x 3', 1e-3);
  const n = Wa.arcEnds(e, [0, 0], [9000, 0]); ok(n.ok, 'other ends', n); near(Gw.geoOf({ ...e, ...n.patch }).R, 10000, 'keep the radius', 0.05); const q = Wa.arcRadius(e, 12000); ok(q.ok, 'another radius', q);
  const near2 = wall({ b: [2000, 0], rise: 300, t: 1000, open: [] }); eq(Wa.arcRadius(near2, 1100).ok, true, '1100 less 500 is enough at the inner face'); eq([Wa.arcRadius({ ...near2, t: 2200 }, 1100).why, Wa.arcRadius({ ...near2, t: 2200 }, 1149).why, Wa.arcRadius({ ...near2, t: 2200 }, 1150).ok], ['inner', 'inner', true], 'and it is asked with the real thickness: 50 is the least');
});

await part('a radius that ends in half a millimeter', () => {
  const e = { id: 'r1', phase: 1, ...wall({ t: 225, u: { bar: 'H10', s: 200 }, v: { bar: 'H12', s: 300 }, open: [] }) }, forms = new Set(), ids = []; near(levels(bars(e))[0].rc[0] % 1, 0.5, '4112.5 - 40 - 5', 1e-4);
  const turned = Array.from({ length: 18 }, (_, i) => Rm.movedRc(e, T.rotateXf([0, 0, 0], i * 10))); for (const q of turned) forms.add(levels(bars(q)).map((g) => g.form + ' ' + g.dims.A).sort().join('/')); eq([...forms].length, 1, 'the same forms however it is turned');
  const { m } = modelOf(...turned.slice(0, 6).map(({ id, phase, ...q }) => q)), rows = Rd.rcBuild(m.state).schedule.rows.filter((r) => r.shape === 'arc'); eq(rows.map((r) => r.count).sort(), [rows[0].count, rows[0].count], 'six equal walls: two rows of curved bars');
});

await part('one layer of bars', () => {
  const at = (R, deg, o) => { const a = deg * Math.PI / 360; return wall({ b: [2 * R * Math.sin(a), 0], rise: (o.side || 1) * R * (1 - Math.cos(a)), open: [], faces: 1, ...o }); };
  const a = at(500, 90, { u: { bar: 'H16', s: 300 }, v: { bar: 'H20', s: 300 } }), up = bars(a).groups.filter((g) => g.bar === 'H20'); ok(up.length && up.every((g) => covers(a, g).end > 39.9), 'the cover at the ends is kept, curved to the left', up.map((g) => covers(a, g)));
  for (const side of [1, -1]) { const e = at(800, 175, { side, t: 400, u: { bar: 'H16', s: 300 }, v: { bar: 'H20', s: 300 } }), G = Gw.geoOf(e), P = bars(e).groups.filter((g) => g.bar === 'H20').flatMap((g) => g.polys.map((p) => G.of(p[0]))).sort((p, q) => p.s - q.s), gaps = P.slice(1).map((p, i) => (p.s - P[i].s) * (G.R + G.sgn * p.off) / G.R); ok(gaps.length > 3 && Math.max(...gaps) <= 300.01, 'no farther apart than typed, side ' + side, Math.max(...gaps)); }
});

await part('two openings one over the other', () => {
  const e = wall({ open: [DOOR, { at: 2500, sill: 1000, w: 900, h: 1000 }] }), area = (l) => Math.abs(l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2e6, { solid, gaps } = Gw.planLoops(e, 1200); eq([solid.length, gaps.length], [2, 2], 'in plan two pieces of wall'); near(solid.reduce((s, l) => s + area(l), 0), (6.2832 - 1.4) * 0.25, 'without the 1400 of both', 1e-3);
  const M = Gw.meshOf(e), P = (i) => M.pos.slice(3 * i, 3 * i + 3), on = new Map(); let v = 0; for (let i = 0; i < M.idx.length; i += 3) { const q = M.idx.slice(i, i + 3), [a, b, c] = q.map(P); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6e9; q.forEach((x, k) => { const y = q[(k + 1) % 3]; on.set(x + '>' + y, (on.get(x + '>' + y) || 0) + 1); }); }
  eq([...on].filter(([k, n]) => (on.get(k.split('>').reverse().join('>')) || 0) !== n).length, 0, 'its body is closed'); near(v, volume(e), 'and has the concrete of the list', 0.003); near(volume(e), 4.2399 - (0.9 * 1 - 0.4 * 1) * 0.25, 'by hand', 1e-4);
});

await part('the sheet for the bender', async () => {
  const Sh = await load('rc/sheets.js'), Su = await load('bar-sent-ui.js'), { textWidth } = await load('pdf.js'), { paperOf } = await load('paper.js'), rows = (o) => Rd.rcBuild(modelOf(RAW({ open: [], ...o })).m.state).schedule.rows, o = { paper: paperOf('a3'), textWidth, w: t, model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: (s) => s, scheduleDims: Rb.scheduleDims, codesName: '', n: 1, total: 1 };
  const said = (o2) => { const r = rows(o2); return Sh.bendingSheets(r, { ...o, listNotes: Sh.bendNotes(r, t) })[0].items.filter((i) => i.k === 'text').map((i) => i.s); }, whole = (l) => l.join(' '), A = said({ bend: 'site' }), B = said({ bend: 'shop' });
  eq([A.filter((s) => s === 'arc *').length, B.filter((s) => s === 'arc *').length, B.filter((s) => s === 'arc').length], [2, 0, 2], 'a star at each bar that comes straight'); ok(whole(A).includes('comes straight. Do not bend it') && !whole(B).includes('comes straight'), 'and what it says'); ok([A, B].every((l) => whole(l).includes('A is the radius to the outside of the bar')), 'and what A, B and C are');
  { const arcs = Sh.bendingSheets(rows({ bend: 'shop' }), o)[0].items.filter((i) => i.k === 'path' && i.w === 0.35 && i.pts.length > 4).map((i) => i.pts); eq(arcs.length, 2, 'a sketch of each'); ok(arcs.every((l) => Math.abs(l[0][1] - l.at(-1)[1]) < 0.01 && l[l.length >> 1][1] > l[0][1] + 1), 'with its chord level and its middle up', arcs.map((l) => [l[0], l.at(-1)])); }
  eq(Sh.bendNotes(rows({ rise: 0 }), t), [], 'nothing of it with straight walls'); eq(typeof Su.changeSheets, 'function', 'the sheet of changes');
  const R = rows({ bend: 'site' }).filter((r) => r.site), ch = Su.changeSheets({ rows: R.map((r) => ({ m: r.mark, row: { m: r.mark, b: r.bar, s: r.shape, d: r.dims, L: r.length, n: r.count, site: true }, was: 1, now: 2, why: 'count' })) }, { ...o, title: 'x', sub: 'y' }); ok(JSON.stringify(ch).includes('arc *') && whole(ch[0].items.filter((i) => i.k === 'text').map((i) => i.s)).includes('Do not bend it'), 'also on the sheet of what changed');
});

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
