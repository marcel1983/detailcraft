/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-sheet.js — the setting-out sheet of a form: a spiral stair's tread template and unfolded outside stringer, a truss's work points and camber. No DOM.
 * It says what the form says; a piece changed by hand is on its own sheets as it is. Portal frames: gen-frame-sheet.js. Which assemblies, where, and warnings: gen-sheet-more.js.
 *   genSheet(kit, { state, built, marks }, entry, i) → a sheet for drawings.js, or null      kit: { sheetBuilder, frameOfSheet, SHEET, ratio, pickScale } of drawings.js
 */
import { t } from './i18n.js';
import { frame, toWorld } from './geom.js';
import { tessellate } from './plate.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { buildGen, tagOf } from './gen-kinds.js';
import { buildOpts, aroundOf } from './gen-opts.js';
import { sheetNo } from './gen-shop.js';
import { frameSheet } from './gen-frame-sheet.js';
import { table, wrap, places, warnings } from './gen-sheet-more.js';
import { placeOf } from './site-places.js';

export const hasGenSheet = (g) => !!sheetNo(g);
const LINE = { w: 0.35 }, THIN = { w: 0.18 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] };
const deg = (a) => String(Math.round(a * 10) / 10) + '°';
const DONE = new WeakMap();   // a form is worked out once for all its sheets: an entry is replaced when it changes

export function genSheet(kit, ctx, g, i) {
  if (!hasGenSheet(g)) return null;
  const opts = buildOpts(ctx.state, g.rec), sig = aroundOf(opts), had = DONE.get(g.rec), r = had?.sig === sig ? had.r : buildGen(g.rec, opts); if (r !== had?.r) DONE.set(g.rec, { sig, r });
  if (r.problems.some((p) => p.hard) || (g.kind === 'purlins' && !r.stats.work.frame.length)) return null;   // girts alone: there is no frame to draw them on
  const S = kit.sheetBuilder(); kit.frameOfSheet(S);
  const title = t('sheet.gen.' + g.kind, { id: g.id }), H = kit.SHEET.h; S.T(title, 22, H - 18, 4.2, { bold: true });
  const scale = g.kind === 'spiral' ? spiral(kit, S, r, g, ctx) : g.kind === 'portal' ? frameSheet(kit, S, r, g, ctx) : g.kind === 'purlins' ? frameSheet(kit, S, r, { ...g, rec: { ...g.rec, ...r.at } }, ctx) : truss(kit, S, r, g, ctx);
  return { id: 'gen:' + g.id, kind: 'gen', title, subtitle: t('sheet.gen.sub'), number: sheetNo(g), scale, S, sortKey: i };
}

/** The outline of a tread from the center of the post, its middle line along +x, its front edge below (the side one comes from, seen from above, whichever way it climbs). */
function treadOutline(r, g) {   // → { ring, marks }: the line, and its corners to mark out
  const T = r.stats.tread, half = T.step / 2 * Math.PI / 180, m = r.members.find((x) => x.key === 'T1');
  if (!m) { const c = [[T.ri, -half], [T.R, -half], [T.R, half], [T.ri, half]].map(([q, a]) => [q * Math.cos(a), q * Math.sin(a)]); return { ring: c, marks: c }; }
  const f = frame(m.start, m.end, m.rotation), mid = -(g.rec.angle * Math.PI / 180 + T.hand * half);
  const turn = (list) => list.map(([x, u]) => { const w = toWorld(f, x, u, 0, 0), p = [w[0] - g.rec.origin[0], w[1] - g.rec.origin[1]]; return [p[0] * Math.cos(mid) - p[1] * Math.sin(mid), (p[0] * Math.sin(mid) + p[1] * Math.cos(mid)) * T.hand]; });
  const c = turn(m.outline.pts), ccw = c.reduce((s, p, i) => { const q = c[(i + 1) % c.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0, l = ccw ? c : c.reverse();
  const k = l.reduce((best, p, i) => (p[0] < T.R / 2 && (l[best][0] >= T.R / 2 || p[1] < l[best][1]) ? i : best), 0);   // the first is the inner end of the front edge
  return { ring: turn(tessellate(m.outline.pts)), marks: [...l.slice(k), ...l.slice(0, k)] };
}
function spiral({ SHEET, ratio, pickScale }, S, r, g, ctx) {
  const s = r.stats, T = s.tread, rec = g.rec, W = SHEET.w, H = SHEET.h, half = T.step / 2;
  S.T(t('sheet.gen.spiral.sub', { n: s.n, r: lenText(s.riser), turn: deg(s.turn), step: deg(T.step), way: t('gen.c.spiral.hand.' + rec.hand), rise: lenText(rec.rise) }), 22, H - 24, 2.6);
  S.T(t('sheet.gen.spiral.at', { at: placeOf(ctx.state, rec.origin, [rec.origin[0], rec.origin[1], rec.origin[2] + 1]), z: lenText(rec.origin[2]), a: deg(rec.angle) }), 22, H - 28.5, 2.1);
  // ---- the tread ----
  const { ring, marks } = treadOutline(r, g), ys = ring.map((p) => p[1]), wide = Math.max(...ys) - Math.min(...ys), nt = sheetScale('details', Math.max(pickScale(T.R + 40, W * 0.46), pickScale(wide, H * 0.33))), ox = 40, oy = H - 62 - Math.max(...ys) / nt, X = (v) => ox + v / nt, Y = (v) => oy + v / nt;
  S.T(t('sheet.gen.tread', { s: ratio(nt), n: T.count }), 22, H - 34, 2.8, { bold: true });
  S.toView('tread', nt);
  S.P(ring.map(([x, y]) => [X(x), Y(y)]), { ...LINE, closed: true });
  const ray = (a, to = T.R) => S.P([[X(0), Y(0)], [X(to * Math.cos(a * Math.PI / 180)), Y(to * Math.sin(a * Math.PI / 180))]], AXIS); ray(0, T.R + 20); ray(-half); ray(half);
  S.C([X(0), Y(0)], T.ri / nt, THIN); S.C([X(0), Y(0)], 0.5, { w: 0.25 });
  // points to mark out: the corners, then the balusters
  const corner = marks, far = Math.max(...ring.map((p) => p[0])), outer = corner.filter((p) => p[0] > T.R / 2).map((p) => p[1]), span = [Math.min(...outer), Math.max(...outer)];
  const pts = [...corner.map((p, k) => [String(k + 1), p]), ...T.balAt.map((a, k) => ['b' + (k + 1), [T.Rb * Math.cos((a - half) * Math.PI / 180), T.Rb * Math.sin((a - half) * Math.PI / 180)]])];
  for (const [name, [x, y]] of pts) { const b = name[0] === 'b'; if (b) { S.C([X(x), Y(y)], T.balD / 2 / nt, { w: 0.25 }); S.P([[X(x) - 1.5, Y(y)], [X(x) + 1.5, Y(y)]], THIN); S.P([[X(x), Y(y) - 1.5], [X(x), Y(y) + 1.5]], THIN); } const out = x > T.R / 2; S.T(name, X(x) + (b ? -T.balD / 2 / nt - 1.5 : out ? 1.6 : -1.6), Y(y) + (b ? -0.8 : y > 0 ? 1 : -2.6), 2.2, { align: b || !out ? 'right' : 'left' }); }
  const low = Y(Math.min(...ys)), right = X(Math.max(...ring.map((p) => p[0])));
  S.dimH(X(0), X(T.ri), low - 7, Y(0) - T.ri / nt, T.ri, 'tread', -1); S.dimH(X(0), X(far), low - 14, low, far, 'tread');
  if (T.balAt.length) S.dimH(X(0), X(T.Rb * Math.cos((T.balAt[T.balAt.length - 1] - half) * Math.PI / 180)), Y(Math.max(...ys)) + 6, Y(Math.max(...ys)), T.Rb * Math.cos((T.balAt[T.balAt.length - 1] - half) * Math.PI / 180), 'tread');
  S.dimV(Y(span[0]), Y(span[1]), right + 10, right, span[1] - span[0], 'tread', 1);
  S.toView(null);
  let y = table(S, W * 0.66, H - 38, [t('sheet.gen.point'), 'x', 'y'], pts.map(([n, p]) => [n, lenText(Math.round(p[0] * 10) / 10), lenText(Math.round(p[1] * 10) / 10)]), [0, 40, 66]) - 3;
  const notes = [t('sheet.gen.tread.axes'), t('sheet.gen.tread.' + T.kind, { t: sizeText(T.t), bar: sizeText(T.bar), bt: sizeText(T.barT) }), ...(T.over > 0 && T.kind !== 'grating' ? [t('sheet.gen.tread.over', { o: sizeText(T.over) })] : []), ...(T.straight ? [t('sheet.gen.tread.straight', { c: lenText(T.chord) })] : [])];
  if (s.railRoll) notes.push(t('sheet.gen.rail', { r: lenText(s.railRoll.R), p: lenText(s.railRoll.plan), a: deg(s.railRoll.pitch), l: lenText(s.railRoll.length) }));
  notes.push(...warnings(r));
  for (const n of notes) for (const l of wrap(n, 62)) { S.T(l, W * 0.66, y, 2.1); y -= 3.6; }
  places(S, ctx, g, { x: W * 0.66, y: y - 3, w: 100, floor: 60 });
  // ---- the outside stringer, unfolded ----
  const o = s.stringer; let out = ratio(nt);
  if (o) {
    const tall = o.rise + o.depth, top = low - 26, room = [W - 205 - 34, top - 32 - 8], no = sheetScale('views', Math.max(pickScale(o.length, room[0]), pickScale(tall, room[1]))), bx = 34, by = top - 8 - tall / no, XX = (v) => bx + v / no, YY = (v) => by + v / no; out += ' / ' + ratio(no);
    S.T(t('sheet.gen.stringer', { s: ratio(no) }), 22, top - 2, 2.8, { bold: true });
    S.toView('stringer', no);
    const cut = Math.min(o.rise, Math.max(0, 5 - o.low)), foot = cut ? [[0, cut], [cut * o.length / o.rise, cut]] : [[0, 0]];   // 5 mm clear of the floor
    S.P([...foot, [o.length, o.rise], [o.length, tall], [0, o.depth]].map(([x, z]) => [XX(x), YY(z)]), { ...LINE, closed: true });
    for (let k = 1; k <= o.count; k++) { const x = o.length * k / o.count, z = o.rise * k / o.count; if (k < o.count) S.P([[XX(x), YY(z)], [XX(x), YY(z + o.depth)]], { w: 0.13, dash: [1.5, 1] }); const zt = k * o.riser - o.low - o.riser * 0; S.P([[XX(x - o.length / o.count), YY(zt)], [XX(x), YY(zt)]], THIN); }
    S.dimH(XX(0), XX(o.length), YY(0) - 9, YY(0), o.length, 'stringer'); S.dimV(YY(cut), YY(o.depth), XX(0) - 7, XX(0), Math.round(o.depth - cut), 'stringer', -1); S.dimV(YY(o.rise), YY(tall), XX(o.length) + 14, XX(o.length), o.depth, 'stringer', 1); S.dimV(YY(0), YY(o.rise), XX(o.length) + 7, XX(o.length), o.rise, 'stringer', 1);
    S.toView(null);
    let q = YY(0) - 18; for (const l of wrap(t('sheet.gen.stringer.note', { t: sizeText(rec.st), r: lenText(rec.R), a: deg(o.angle), n: o.count, c: lenText(o.chord) }), 130)) { S.T(l, 22, q, 2.1); q -= 3.6; }
  }
  return out;
}

function truss({ SHEET, ratio, pickScale }, S, r, g, ctx) {
  const { state, marks } = ctx;
  const s = r.stats, w = s.work, W = SHEET.w, H = SHEET.h, all = [...w.nodes.T, ...w.nodes.B], x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), z0 = Math.min(...all.map((p) => p[2])), z1 = Math.max(...all.map((p) => p[2]));
  const camber = s.ordinates.length, n = sheetScale('views', Math.max(pickScale(x1 - x0, W - 90), pickScale(z1 - z0, H - 150))), ox = 45, oy = H - 62 - (z1 - z0) / n, X = (v) => ox + (v - x0) / n, Y = (v) => oy + (v - z0) / n;
  S.T(t('sheet.gen.truss.sub', { l: lenText(g.rec.span), h: lenText(s.height), n: s.panels }), 22, H - 24, 2.6); S.T(t('sheet.gen.work', { s: ratio(n) }), 22, H - 34, 2.8, { bold: true });
  places(S, ctx, g, { x: W * 0.62, y: H - 16, w: W * 0.38 - 18, floor: oy + (z1 - z0) / n + 8 });
  S.toView('work', n);
  for (const ck of ['T', 'B']) S.P(w.nodes[ck].map((p) => [X(p[0]), Y(p[2])]), LINE);
  for (const [a, b] of w.webs) S.P([[X(a[0]), Y(a[2])], [X(b[0]), Y(b[2])]], { w: 0.25 });
  for (const p of all) S.C([X(p[0]), Y(p[2])], 0.7, { w: 0.25 });
  // each piece's mark by its middle, as it is in the model
  const a = g.rec.angle * Math.PI / 180, o = g.rec.origin, along = (p) => (p[0] - o[0]) * Math.cos(a) + (p[1] - o[1]) * Math.sin(a);
  const mids = w.nodes.B.slice(1).map((p, k) => X((p[0] + w.nodes.B[k][0]) / 2)), clear = (x) => mids.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b));   // a chord's words between two panel points, off the dimension lines
  for (const m of state.members) {
    const [id, key] = tagOf(m.gen); if (id !== g.id || !/^(t1\.)?(T|B|V|D|E)[\d.]+$/.test(key)) continue;
    const mark = marks.partMark.get(m.id); if (!mark) continue;
    const p = [X(along(m.start)), Y(m.start[2] - o[2])], q = [X(along(m.end)), Y(m.end[2] - o[2])], k = key.replace('t1.', '')[0], chord = k === 'T' || k === 'B', up = k === 'T' ? 2 : k === 'B' ? -4.2 : -0.8;
    S.T(chord ? `${mark}  ${m.profile}` : mark, chord ? clear((p[0] + q[0]) / 2) : (p[0] + q[0]) / 2 + 1.5, (p[1] + q[1]) / 2 + up, 2.1, { align: chord ? 'center' : 'left' });
  }
  const bottom = Math.min(...w.nodes.B.map((p) => Y(p[2])));
  S.chainH(w.nodes.B.map((p) => p[0]), X, bottom - 12, bottom, -8, 'work');
  for (const k of [0, w.nodes.T.length - 1]) { const h = w.nodes.T[k][2] - w.nodes.B[k][2]; if (h > 1) S.dimV(Y(w.nodes.B[k][2]), Y(w.nodes.T[k][2]), X(w.nodes.T[k][0]) + (k ? 14 : -14), X(w.nodes.T[k][0]), h, 'work', k ? 1 : -1); }
  S.toView(null);
  let y = bottom - 32; const tops = w.nodes.T.map((p, k) => [String(k), lenText(Math.round(p[0] - x0)), lenText(Math.round(p[2] - w.nodes.B[k][2])), ...(camber ? [lenText(s.ordinates[k][1])] : [])]), per = Math.max(4, Math.floor((y - 24) / 4)), heads = [t('sheet.gen.point'), t('sheet.gen.along'), t('sheet.gen.high'), ...(camber ? [t('sheet.gen.camber')] : [])], step = camber ? [0, 28, 48, 72] : [0, 28, 48];
  for (let c = 0; c * per < tops.length && 22 + c * 80 + step[step.length - 1] < W - 184; c++) table(S, 22 + c * 80, y, heads, tops.slice(c * per, c * per + per), step);
  const nx = W - 178; let ny = Math.min(y, 96); for (const note of [t('sheet.gen.truss.lines'), ...(camber ? [t('sheet.gen.truss.camber', { c: lenText(g.rec.camber) })] : []), ...warnings(r)]) for (const l of wrap(note, 88)) { S.T(l, nx, ny, 2.1); ny -= 3.6; }
  return ratio(n);
}
