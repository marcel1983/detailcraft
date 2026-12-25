/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-sheet.js — the sheets of a stair with turns, landings and storeys (steelstair/stair-make.js): the plan of each storey with its setting-out points, and the sections. No DOM.
 * The joints are in stair-sheet-joints.js; the order of erection, the treads, the cut list and what the sheets share in stair-sheet-more.js.
 *
 *   stairSheets(kit, ctx, st) → [sheet]       kit = drawings.js KIT; ctx { state, built, marks }; st = a record of state.stairs with gen: 2, or 3 (a railing by itself: only the sheets of the railing and its joints)
 *     ids: 'stair:<id>' (the plan of the first storey), 'stair:<id>:P2' … (the next ones), ':S' (sections), ':A1' (anchors), ':R1' … (where the railing stands), ':J1' … (joints), ':E1' … (erection), ':T1' … (treads), ':C1' … (cut list)
 *   sheetNoOf(id, state) → its number on the title block: 'ST-1-P1', 'ST-1-S' … (stair-model.js stairName)
 *
 * A plan is drawn the way the building's is, x to the right; a stair askew is turned by the smallest angle that sets it square to the sheet, and then has no dimensions to the grids: the table of
 * points has them. A section is cut through the middle of the first flight that runs that way.
 */
import { t } from './i18n.js';
import { add, sub, mul, dot, cross } from './geom.js';
import { getProfile } from './profiles.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { stairGeometry, steelOf } from './stair.js';
import { stairName } from './stair-model.js';
import { lane, spot } from './steelstair/stair-path.js';
import { anchorSheets } from './stair-sheet-anchors.js';
import { jointSheets } from './stair-sheet-joints.js';
import { railPlans } from './stair-sheet-rail.js';
import { roomFor, spotText, erectionSheets, treadSheets, cutSheets, seenView, boxIn, listOf, wrapTo, zText } from './stair-sheet-more.js';

const THIN = { w: 0.18 }, FINE = { w: 0.25 }, HEAVY = { w: 0.5 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] }, GRID = { w: 0.18, dash: [8, 1.5, 1, 1.5] }, Z = [0, 0, 1];
export function sheetNoOf(id, state) { const [, st, more] = id.split(':'), x = state.stairs?.find((q) => q.id === st); return (x ? stairName(state, x) : st) + '-' + (more || 'P1'); }

export function stairSheets(kit, ctx, st) {
  const { state, built } = ctx, geo = stairGeometry(st, (name) => getProfile(name, state.profiles), steelOf(built.parts)), G = geo.gen;
  if (!(st.gen === 3 ? G : G?.flights.length) || !built.parts.some((p) => p.stair === st.id)) return [];
  const own = built.parts.filter((p) => p.stair === st.id), X = { kit, ctx, st, geo, G, own, part: (key) => built.byId.get(st.id + '.' + key), name: stairName(state, st), W: worldOf(st) };
  X.title = (what, more = {}) => t('sheet.st.' + what, { id: X.name, ...more });
  X.sheet = (more, title, S, scale) => ({ id: 'stair:' + st.id + (more ? ':' + more : ''), kind: 'stair', title, subtitle: t('sheet.st.sub'), number: sheetNoOf('stair:' + st.id + (more ? ':' + more : ''), state), scale, S, sortKey: 0 });
  if (st.gen === 3) return [...railPlans(X), ...jointSheets(X)];
  return [...G.storeys.map((_, i) => planOf(X, i)), sectionsOf(X), ...anchorSheets(X), ...railPlans(X), ...jointSheets(X), ...erectionSheets(X), ...treadSheets(X), ...cutSheets(X)].filter(Boolean);
}
const worldOf = (st) => { const c = Math.cos(st.dir * Math.PI / 180), s = Math.sin(st.dir * Math.PI / 180); return ([a, b], z = 0) => [st.x + c * a - s * b, st.y + s * a + c * b, st.z + z]; };
const uniq = (list, tol = 1) => [...list].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > tol);
/** "10 x 285 = 2850": equal steps, and what they come to. */
const stepsText = (n, one, all) => (n > 1 ? t('sheet.st.steps', { n, v: lenText(Math.round(one * 10) / 10), all: lenText(Math.round(all * 10) / 10) }) : lenText(Math.round(all * 10) / 10));

/** A chain of dimensions along 'h' or 'v' at `at`, away from `from`; said: [{ a, b, text }] the stretches that say more than their length. */
function chain(S, dir, vals, map, at, from, view, said = [], over = 0) {
  if (vals.length < 2) return; const avoid = [], mid = (vals[0] + vals[vals.length - 1]) / 2, near = (a, b) => Math.abs(a - b) < 1.5;
  for (let i = 1; i < vals.length; i++) {
    const [a, b] = [vals[i - 1], vals[i]], s = said.find((q) => near(q.a, a) && near(q.b, b)), out = (a + b) / 2 < mid ? -1 : 1, text = s ? s.text : lenText(Math.round((b - a) * 10) / 10);
    (dir === 'h' ? S.dimH : S.dimV)(map(a), map(b), at, from, b - a, view, out, avoid, text);
  }
  if (over && vals.length > 2) (dir === 'h' ? S.dimH : S.dimV)(map(vals[0]), map(vals[vals.length - 1]), at + over, from, vals[vals.length - 1] - vals[0], view);
}

function planOf(X, i) {
  const { kit, ctx, st, G, own, W } = X, { state, marks } = ctx, S = kit.sheetBuilder(), s = G.storeys[i], n = i + 1, AREA = kit.area(); kit.frameOfSheet(S);
  const flights = G.flights.filter((f) => f.storey === n), lands = G.landings.filter((l) => l.storey === n), ids = [...flights, ...lands].map((q) => q.id), mine = own.filter((p) => ids.some((id) => p.id.slice(st.id.length + 1).startsWith(id) && !/^\d/.test(p.id.slice(st.id.length + 1 + id.length))));
  const title = X.title('plan', { n: G.storeys.length > 1 ? t('sheet.st.storey', { n }) : '' }).trim(), f0 = flights[0];
  S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true });
  S.T(t('sheet.st.about', { n: s.N, r: lenText(Math.round(s.riser * 10) / 10), g: lenText(Math.round(G.going * 10) / 10), w: lenText(st.width), rise: lenText(Math.round(s.H * 10) / 10), pitch: Math.round(G.pitch * 10) / 10 }), 22, kit.SHEET.h - 24, 2.6);
  let d = ((st.dir % 90) + 90) % 90; if (d > 45) d -= 90; const c = Math.cos(d * Math.PI / 180), q = Math.sin(d * Math.PI / 180), square = Math.abs(d) < 0.01;
  const V = { o: [st.x, st.y, st.z], R: [c, q, 0], U: [-q, c, 0], N: Z }, at = (p) => { const r = sub(p, V.o); return [dot(r, V.R), dot(r, V.U)]; }, A = (p, z = 0) => at(W(p, z)), box = boxIn(mine, at), op = st.opening && !st.opening.shaft && Math.abs(s.z1 - G.storeys[i].z1) < 1 ? st.opening : null, hole = op ? [[op.a, op.c], [op.a + op.l, op.c], [op.a + op.l, op.c + op.w], [op.a, op.c + op.w]] : [];
  for (const q of hole) { const [x, y] = A(q); box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); }
  // the nearest grid lines, when they are near enough to be drawn
  const near = (axis, v, size) => { if (!square) return null; const list = state.grids?.[axis] || []; let g = null; for (const l of list) if (!g || Math.abs(l.at - v) < Math.abs(g.at - v)) g = l; return g && Math.abs(g.at - v) < 0.6 * size + 1500 ? { label: g.label, v: g.at - (axis === 'x' ? st.x : st.y) } : null; };
  const foot = W(f0.foot, 0), size = Math.max(box.x1 - box.x0, box.y1 - box.y0), gx = near('x', foot[0], size), gy = near('y', foot[1], size);
  const win = { x0: Math.min(box.x0, gx ? gx.v : Infinity), x1: Math.max(box.x1, gx ? gx.v : -Infinity), y0: Math.min(box.y0, gy ? gy.v : Infinity), y1: Math.max(box.y1, gy ? gy.v : -Infinity) };
  const side = Math.min(118, (AREA.x1 - AREA.x0) * 0.3), w = win.x1 - win.x0, h = win.y1 - win.y0, room = roomFor(kit, w, h, { l: 34, r: 22, b: 36, t: 32, side }), k = sheetScale('views', Math.max(kit.pickScale(w, room.x1 - room.x0), kit.pickScale(h, room.y1 - room.y0)));
  const X0 = (room.x0 + room.x1) / 2, Y0 = (room.y0 + room.y1) / 2, mx = (v) => X0 + (v - (win.x0 + win.x1) / 2) / k, my = (v) => Y0 + (v - (win.y0 + win.y1) / 2) / k, M = (p) => [mx(p[0]), my(p[1])];
  S.inView('plan', () => {
    seenView(X, S, 'plan', mine, { ...V, win: [box.x0 - 20, box.x1 + 20, box.y0 - 20, box.y1 + 20], step: k }, mx, my, { line: FINE });
    if (hole.length) S.P(hole.map((q) => M(A(q))), { w: 0.25, dash: [3, 1.2], closed: true });
    const L = mx(box.x0), Rr = mx(box.x1), B = my(box.y0), T = my(box.y1), sides = { B: new Set(), T: new Set(), L: new Set(), R: new Set() }, said = { h: [], v: [] };
    const mid = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
    // what goes along each side: the run of each flight and the depth of its landing beside it, its width at its free end
    for (const f of flights) {
      const run = (f.risers - 1) * G.going, a = A(lane(f, 0, 0)), b = A(lane(f, run, 0)), flat = Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]), ax = flat ? 0 : 1, cen = (a[1 - ax] + b[1 - ax]) / 2, row = flat ? (cen <= mid[1] ? 'B' : 'T') : cen <= mid[0] ? 'L' : 'R';
      for (const p of [a, b]) sides[row].add(p[ax]); said[flat ? 'h' : 'v'].push({ a: Math.min(a[ax], b[ax]), b: Math.max(a[ax], b[ax]), text: stepsText(f.risers - 1, G.going, run) });
      for (const l of lands) for (const u of [0, l.D]) { const p = A(spot(l, u, 0)), along = Math.abs(A(spot(l, 1000, 0))[ax] - A(spot(l, 0, 0))[ax]) > 500; if (along && (f.above === l.id || f.below === l.id)) sides[row].add(p[ax]); }
      const free = f.below ? b : a, end = free[ax] <= mid[ax] ? (flat ? 'L' : 'B') : flat ? 'R' : 'T'; for (const e of [-1, 1]) sides[end].add(A(lane(f, 0, e * st.width / 2))[1 - ax]);
    }
    for (const l of lands) { const e = [l.v0, l.v1].map((v) => A(spot(l, l.D, v))), flat = Math.abs(e[1][0] - e[0][0]) > Math.abs(e[1][1] - e[0][1]), ax = flat ? 0 : 1, far = A(spot(l, l.D, 0))[1 - ax], row = flat ? (far <= mid[1] ? 'B' : 'T') : far <= mid[0] ? 'L' : 'R'; if (!sides[row].size) for (const p of e) sides[row].add(p[ax]); }
    const lo = { B: B - 10, T: T + 10, L: L - 10, R: Rr + 10 }, past = (v, edge, sg) => (v !== null && (v - edge) * sg > -1 && (v - edge) * sg < 24 ? v + 8 * sg : edge + 10 * sg);   // clear of a grid line that runs where the dimensions would stand
    if (gy) { lo.B = past(my(gy.v), B, -1); lo.T = past(my(gy.v), T, 1); } if (gx) { lo.L = past(mx(gx.v), L, -1); lo.R = past(mx(gx.v), Rr, 1); }
    for (const [r, dir, map, from, sg] of [['B', 'h', mx, B - 1.5, -1], ['T', 'h', mx, T + 1.5, 1], ['L', 'v', my, L - 1.5, -1], ['R', 'v', my, Rr + 1.5, 1]]) chain(S, dir, uniq(sides[r]), map, lo[r], from, 'plan', said[dir], 7.5 * sg);
    // the grids, and how far the stair is from them
    const ref = A(lane(f0, 0, 0)), edge = A(lane(f0, 0, -st.width / 2)), flat0 = Math.abs(A(lane(f0, 1000, 0))[0] - ref[0]) > 500, rx = flat0 ? ref[0] : edge[0], ry = flat0 ? edge[1] : ref[1];
    if (gx) { const y = lo.B - 17, x = mx(gx.v); S.P([[x, y - 1], [x, lo.T + 14]], GRID); kit.gridBubble(S, [x, lo.T + 18], gx.label); if (Math.abs(gx.v - rx) > 1) S.dimH(Math.min(x, mx(rx)), Math.max(x, mx(rx)), lo.B - 15, B - 1.5, Math.abs(gx.v - rx), 'plan', gx.v < rx ? -1 : 1); }
    if (gy) { const y = my(gy.v), x = lo.L - 15; S.P([[x - 2, y], [lo.R + 12, y]], GRID); kit.gridBubble(S, [x - 6, y], gy.label); if (Math.abs(gy.v - ry) > 1) S.dimV(Math.min(y, my(ry)), Math.max(y, my(ry)), x, L - 1.5, Math.abs(gy.v - ry), 'plan', gy.v < ry ? -1 : 1); }
    // the way up, what each flight is
    for (const f of flights) {
      const run = (f.risers - 1) * G.going, p = M(A(lane(f, 0, 0))), e = M(A(lane(f, run, 0))), len = Math.hypot(e[0] - p[0], e[1] - p[1]), u = [(e[0] - p[0]) / len, (e[1] - p[1]) / len], v = [-u[1], u[0]];
      S.C(p, 0.9, THIN); S.P([[p[0] + 0.9 * u[0], p[1] + 0.9 * u[1]], e], THIN); S.P([[e[0] - 3 * u[0] + v[0], e[1] - 3 * u[1] + v[1]], e, [e[0] - 3 * u[0] - v[0], e[1] - 3 * u[1] - v[1]]], { ...THIN, closed: true, fill: true });
      const mark = marks.asmMark.get(marks.asmOf.get(st.id + '.' + f.main)) || '', text = [mark, t('sheet.st.up', { n: f.risers, r: lenText(Math.round(f.riser * 10) / 10) })].filter(Boolean).join('  '), on = M(A(lane(f, run * 0.55, st.width * 0.27)));
      S.mark('mark', st.id + '.' + f.main, on, () => plate(S, kit, text, on, Math.abs(u[1]) > Math.abs(u[0])));
    }
    for (const l of lands) { const on = M(A(spot(l, l.D / 2, (l.v0 + l.v1) / 2))), mark = marks.asmMark.get(marks.asmOf.get(st.id + '.' + l.main)) || ''; S.mark('mark', st.id + '.' + l.main, on, () => { plate(S, kit, mark, [on[0], on[1] + 2.6]); plate(S, kit, zText(st.z + l.z), [on[0], on[1] - 2.2]); }); }
    // where the sections are cut
    for (const [j, cut] of cutsOf(G).entries()) if (cut.f.storey === n) { const f = cut.f, run = (f.risers - 1) * G.going; for (const [p, sg] of [[lane(f, 0, 0), -1], [lane(f, run, 0), 1]]) { const m = M(A(p)), e = M(A(lane(f, (sg > 0 ? run : 0) + 100 * sg, 0))), l = Math.hypot(e[0] - m[0], e[1] - m[1]), u = [(e[0] - m[0]) / l, (e[1] - m[1]) / l], flat = Math.abs(u[0]) > 0.5, at0 = flat ? [u[0] > 0 ? Rr + 1.8 : L - 1.8, m[1]] : [m[0], u[1] > 0 ? T + 1.8 : B - 1.8], to = [at0[0] + 5 * u[0], at0[1] + 5 * u[1]], g = A([0, 0]), look = A(cut.look), v = [Math.sign(Math.round(look[0] - g[0])), Math.sign(Math.round(look[1] - g[1]))];
      S.as('cut', () => { S.P([at0, to], HEAVY); S.P([to, [to[0] + 3.4 * v[0], to[1] + 3.4 * v[1]]], FINE); S.P([[to[0] + 5.4 * v[0], to[1] + 5.4 * v[1]], [to[0] + 3.4 * v[0] - v[1], to[1] + 3.4 * v[1] - v[0]], [to[0] + 3.4 * v[0] + v[1], to[1] + 3.4 * v[1] + v[0]]], { ...FINE, closed: true, fill: true }); S.T('ABCD'[j], at0[0] + 2 * u[0] - (v[0] > 0 ? 2.4 : v[0] ? -1.2 : 1), at0[1] + 2 * u[1] + (v[1] > 0 ? -3.6 : v[1] ? 1.2 : -1), 3, { bold: true }); }); } }
    // the points the stair is set out from
    const pts = [...flights.flatMap((f) => [[f, 1, 'L'], [f, -1, 'R']].map(([x, sg, e]) => ({ p: W(lane(x, 0, sg * st.width / 2), x.z0 + x.riser), what: t('sheet.st.pt.flight.' + e, { n: x.n }) }))), ...lands.flatMap((l) => [[l.v1, 'L'], [l.v0, 'R']].map(([v, e]) => ({ p: W(spot(l, l.D, v), l.z), what: t('sheet.st.pt.land.' + e, { n: l.n }) }))), ...[hole[0], hole[2]].filter(Boolean).map((q, j) => ({ far: 9, p: W(q, s.z1), what: t('sheet.st.pt.hole.' + (j ? 'far' : 'near')) }))];
    pts.forEach((z, j) => { const m = M(at(z.p)); S.P([[m[0] - 1.1, m[1] - 1.1], [m[0] + 1.1, m[1] + 1.1]], FINE); S.P([[m[0] - 1.1, m[1] + 1.1], [m[0] + 1.1, m[1] - 1.1]], FINE); const to = [m[0] < X0 ? -1 : 1, m[1] < Y0 ? -1 : 1]; const out = z.far || 3.8, q0 = [m[0] + out * to[0], m[1] + (z.far ? 1.5 : 3.2) * to[1]]; clearOf(S, { x0: q0[0] - 1.7, x1: q0[0] + 1.7, y0: q0[1] - 1.7, y1: q0[1] + 1.7 }); S.C(q0, 1.7, { ...THIN, fill: null }); S.T(String(j + 1), q0[0], q0[1] - 0.8, 2, { align: 'center' }); });
    const x = AREA.x1 - side, y1 = kit.SHEET.h - 34, from = S.items.length; S.T(t('sheet.st.pts'), x, y1, 2.8, { bold: true });
    const rows = pts.map((z, j) => [String(j + 1), z.what, spotText(state, z.p), zText(z.p[2])]);
    let y = listOf(S, x, y1 - 5, [['', t('sheet.st.pts.what'), t('sheet.places.place'), t('sheet.st.level')], ...rows], { right: [3], room: side }) - 5; S.says('points', rows, from);
    const more = [t('sheet.st.note.points'), ...(op ? [t('sheet.st.note.hole', { l: lenText(op.l), w: lenText(op.w), t: lenText(op.slab) })] : []), ...(G.railing?.groups.length ? [t('sheet.st.note.rail')] : []), t('sheet.st.note.finish'), ...(square ? [] : [t('sheet.st.note.askew', { a: String(Math.round(d * 100) / 100) })]), ...(st.fin && (st.fin.tread || st.fin.landing || st.fin.floor) ? [t('sheet.st.note.fin', { a: sizeText(st.fin.floor), b: sizeText(st.fin.tread), c: sizeText(st.fin.landing) })] : []), t('sheet.st.note.check')];
    for (const s0 of more) for (const l of wrapTo(s0, side, 2.1)) { S.T(l, x, y, 2.1); y -= 3.5; }
  });
  return X.sheet(i ? 'P' + n : '', title, S, kit.ratio(k));
}
/** Words over the lines of a view, on a cleared strip: the lines under them are taken out. */
function plate(S, kit, text, [x, y], up = false) {
  if (!text) return; const o = up ? { align: 'center', rot: Math.PI / 2 } : { align: 'center' }, at = up ? [x + 0.8, y] : [x, y - 0.8], b = kit.textBox(text, ...at, 2.4, o); clearOf(S, { x0: b.x0 - 0.6, x1: b.x1 + 0.6, y0: b.y0 - 0.6, y1: b.y1 + 0.6 }); S.label(text, ...at, 2.4, o);
}
function clearOf(S, b) {
  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i]; if (it.k !== 'path' || it.pts.length !== 2 || it.dim) continue; const [p, q] = it.pts, d = [q[0] - p[0], q[1] - p[1]]; let lo = 0, hi = 1;
    for (const [s, v, a, z] of [[p[0], d[0], b.x0, b.x1], [p[1], d[1], b.y0, b.y1]]) { if (Math.abs(v) < 1e-9) { if (s < a || s > z) lo = 2; continue; } const [m, n] = [(a - s) / v, (z - s) / v]; lo = Math.max(lo, Math.min(m, n)); hi = Math.min(hi, Math.max(m, n)); }
    if (hi - lo < 1e-6) continue; const at = (k) => [p[0] + d[0] * k, p[1] + d[1] * k], out = []; if (lo > 1e-6) out.push({ ...it, pts: [p, at(lo)] }); if (hi < 1 - 1e-6) out.push({ ...it, pts: [at(hi), q] }); S.items.splice(i, 1, ...out);
  }
}

/** One section for each way the flights run: through the middle of the first one, looking to the side the stair turns to. */
function cutsOf(G) {
  const out = []; for (const f of G.flights) { if (out.some((c) => c.f.q % 2 === f.q % 2)) continue; const l = G.landings.find((x) => x.id === f.above) || G.landings.find((x) => x.id === f.below), s = l?.s || 1, a = lane(f, 0, 0), b = lane(f, 0, s); out.push({ f, look: [b[0] - a[0], b[1] - a[1]] }); }
  return out;
}

function sectionsOf(X) {
  const { kit, ctx, st, G, own, W } = X, { built, marks } = ctx, S = kit.sheetBuilder(), AREA = kit.area(), cuts = cutsOf(G); kit.frameOfSheet(S);
  const title = X.title('section'); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true });
  const org = W([0, 0]), dirOf = (v) => sub(W(v), org), views = cuts.map((c, i) => { const N = mul(dirOf(c.look), -1), R = cross(Z, N), o = W(lane(c.f, 0, 0)), at = (p) => { const r = sub(p, o); return [dot(r, R), r[2]]; }; return { ...c, letter: 'ABCD'[i], o, R, U: Z, N, at, box: boxIn(own, at) }; });
  const GAP = 62, w = views.reduce((a, v) => a + v.box.x1 - v.box.x0 + 400, 0), z0 = Math.min(...views.map((v) => v.box.y0), 0), z1 = Math.max(...views.map((v) => v.box.y1)), room = { x0: AREA.x0 + 24, x1: AREA.x1 - 30, y0: AREA.y0 + 16, y1: AREA.y1 - 6 };
  const k = sheetScale('views', Math.max(kit.pickScale(w, room.x1 - room.x0 - GAP * (views.length - 1)), kit.pickScale(z1 - z0 + 150, room.y1 - room.y0))), my = (z) => (room.y0 + room.y1) / 2 + (z - (z0 + z1) / 2) / k; let x = (room.x0 + room.x1 - w / k - GAP * (views.length - 1)) / 2;
  const near = (a, b) => Math.abs(a - b) < 1.5;
  views.forEach((v, j) => {
    const left = x + 200 / k, mx = (a) => left + (a - v.box.x0) / k, right = mx(v.box.x1), id = 'sec:' + v.letter; x = right + 200 / k + GAP;
    S.inView(id, () => {
      S.T(t('sheet.st.cut.view', { a: v.letter }) + '  ' + kit.ratio(k), (left + right) / 2, my(z1) + 9, 2.8, { bold: true, align: 'center' });
      seenView(X, S, id, own, { ...v, near: 0.5, far: -Infinity, win: [v.box.x0 - 20, v.box.x1 + 20, z0 - 20, z1 + 20], step: k }, mx, my, { line: FINE });
      // the floors
      for (const [i, z] of [0, ...G.storeys.map((s) => s.z1 - (s.fin || 0))].entries()) {
        const f = i ? G.flights.filter((q) => q.storey === i).pop() : v.f, top = G.landings.find((l) => l.storey === i && l.kind !== 'mid'), run = (f.risers - 1) * G.going; if (i && top?.kind === 'top') continue;
        const e = v.at(W(lane(f, i ? run + (top ? top.D : 0) : -G.going, 0)))[0], h = v.at(W(lane(f, (i ? run : -G.going) + (i ? 1000 : -1000), 0)))[0] - v.at(W(lane(f, i ? run : -G.going, 0)))[0], sg = Math.sign(Math.round(h)) || (e > (v.box.x0 + v.box.x1) / 2 ? 1 : -1);
        const a = mx(i ? e : v.box.x0 - 180), b = i ? a + sg * 16 : mx(v.box.x1 + 180); S.P([[a, my(z)], [b, my(z)]], HEAVY); for (let u = Math.min(a, b) + 1; u < Math.max(a, b) - 1; u += 3) S.P([[u + 1.6, my(z) - 0.3], [u, my(z) - 2]], THIN);
      }
      // heights: every landing and floor, and the risers between them
      if (!j) {
        const zs = uniq(G.flights.flatMap((f) => [f.z0, f.z1])), said = G.flights.map((f) => ({ a: f.z0, b: f.z1, text: stepsText(f.risers, f.riser, f.z1 - f.z0) })); chain(S, 'v', zs, my, left - 12, left - 2, id, said, -8);
      }
      if (j === views.length - 1) for (const z of uniq(G.flights.flatMap((f) => [f.z0, f.z1]))) { const y = my(z), a = right + 8; S.P([[right + 2, y], [a + 20, y]], THIN); S.P([[a, y], [a - 1.6, y + 2.4], [a + 1.6, y + 2.4]], { ...THIN, closed: true }); S.T(zText(st.z + z), a + 3, y + 0.8, 2.4); }
      // lengths, under the first storey
      let row = 0; const seenRows = new Set(); for (const f of G.flights) if (f.q % 2 === v.f.q % 2 && f.storey === v.f.storey) { const xs = new Set(), said = []; const run = (f.risers - 1) * G.going, [a, b] = [0, run].map((u) => v.at(W(lane(f, u, 0)))[0]).sort((p, q) => p - q); xs.add(a); xs.add(b); said.push({ a, b, text: stepsText(f.risers - 1, G.going, run) }); for (const l of G.landings) if ((l.id === f.above || l.id === f.below) && l.storey === f.storey) for (const e of l.q % 2 === f.q % 2 ? [[0, 0], [l.D, 0]] : [[0, l.v0], [0, l.v1]]) xs.add(v.at(W(spot(l, ...e)))[0]); const k0 = uniq(xs).map(Math.round).join(); if (seenRows.has(k0)) continue; seenRows.add(k0); chain(S, 'h', uniq(xs), mx, my(z0) - 11 - 7.5 * row++, my(z0) - 3, id, said); }
      // slope, stringer, headroom
      const seen = G.flights.filter((f) => f.q % 2 === v.f.q % 2 && f.storey === v.f.storey);
      seen.forEach((f, i) => { const run = (f.risers - 1) * G.going, u = run * (i ? 0.62 : 0.4), s = X.part(f.main), m = v.at(st.sides === 1 && s ? add(s.start, mul(sub(s.end, s.start), i ? 0.62 : 0.4)) : W(lane(f, u, 0), f.z0 + f.riser + u * f.k + 25)), p = [mx(m[0]), my(m[1])], mark = marks.asmMark.get(marks.asmOf.get(st.id + '.' + f.main)) || ''; if (!s) return;
        S.mark('mark', s.id, p, () => S.labelFree(`${mark}  ${s.profileName}  ${Math.round(f.angle * 10) / 10}°`, [[p[0], p[1] - 0.8, { align: 'center' }]], 2.4, [p])); });
      const head = built.stairRooms?.get(st.id)?.head;
      if (head && !j) S.T(t(head.tread ? 'sheet.st.head' : 'sheet.st.head.land', { v: lenText(Math.round(head.v)), n: head.at, tread: head.tread, need: head.need ? lenText(Math.round(head.need)) : '—' }), AREA.x0 + 7, AREA.y0 - 12, 2.2);
    });
  });
  const notes = [t('sheet.st.note.section'), t('sheet.st.note.finish'), t('sheet.st.note.check')]; let y = AREA.y0 - 16; for (const s of notes) for (const l of wrapTo(s, AREA.x1 - AREA.x0 - 180, 2.1)) { S.T(l, AREA.x0 + 7, y, 2.1); y -= 3.5; }
  return X.sheet('S', title, S, kit.ratio(k));
}
