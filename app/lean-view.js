/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lean-view.js — an end plate that leans, seen square to itself, on its assembly's sheet: its true size, its holes and slots, and where the beam stands on it. The end view of the
 * assembly looks along the beam, so that a plate that leans is shorter there and its holes are no circles. No DOM. mm; paper mm on the sheet.
 *
 *   leanPlates(G, all) → [box]      of assemblyGeometry's boxes, the end plates it is drawn for: leaning both ways, with slots, or over a haunch that is made at an angle.
 *                              One that only slopes, or only stands at an angle, is drawn as it always was, unless `all` (sheet-gen.js): then every one that leans
 *   leaning(b) → [across, up]  does a plate seen from the member's end look narrower, or lower, than it is? A box of assemblyGeometry's
 *   leanViews(kit, S, G, list, room) → [box]      drawn on S, each in the room(best) it finds; back come those that found none. kit.words: the title is part of its room; kit.whole (the words 'one' and 'names'): and so is the beam behind it, and a plate that is not at an end of the
 *                              member has its place in its title, from kit.zero, the left end of the sheet; kit.given(b): the figures along the member the sheet gives of it;
 *                              kit.from (heights of one-flange.js): the holes count from that flange, along the plate, and nothing goes to the other one; without a clear place they go to S.heightsLost
 *   leanSheet(kit, G, list, mark) → [sheet]       a sheet of their own for these; leanNo(mark): its number
 */
import { t } from './i18n.js';
import { add, sub, mul, dot, cross, toWorld } from './geom.js';
import { lenText } from './dim-style.js';
import { slotRing } from './slot.js';
import { textWidth } from './pdf.js';
import { putAcross, setsWide } from './one-flange.js';
import { leanStations } from './plate-locate.js';

export const LEAN = ':r5', leanNo = (mark) => 'A-' + mark + ' V';   // after the assembly's id, as asm-more-sheet.js has ':r3'
const plates = (G) => G.boxes.filter((b) => b.part.conn && b.part.id === b.part.conn + '.plate' && b.part.profile.kind === 'PL' && !b.part.outline && G.main.profile.kind === 'I' && G.main.type !== 'column' && Math.abs(b.n[0]) > 0.5 && Math.abs(b.n[0]) < 0.9999);
export const leaning = (b) => (b.part.profile.kind === 'PL' && Math.abs(b.n[0]) > 0.5 && Math.abs(b.n[0]) < 0.9999 ? [1, 2].map((k) => Math.abs(b.n[k]) > 0.01) : [false, false]);
export const leanPlates = (G, all = false) => plates(G).filter((b) => all || (Math.abs(b.n[1]) > 1e-3 && Math.abs(b.n[2]) > 1e-3) || G.holes.some((h) => h.part === b.part && h.run) || G.boxes.some((q) => q.part.id === b.part.conn + '.hfl'));

/** The plate in its own face: x to the right and y up from its middle, as one looks at it from outside the beam. */
function lookAt(G, b) {
  const p = b.part, m = G.main, f = p.frame, end = b.center[0] < m.length / 2 ? 'start' : 'end', out = mul(m.frame.x, end === 'start' ? -1 : 1), n = dot(f.v, out) > 0 ? f.v : mul(f.v, -1), up = dot(f.x, m.frame.v) >= 0 ? f.x : mul(f.x, -1), right = cross(up, n);
  const mid = toWorld(f, p.length / 2, 0, 0, p.voff || 0), back = sub(mid, mul(n, p.profile.t / 2)), at = (w) => { const d = sub(w, mid); return [dot(d, right), dot(d, up)]; };
  const on = (u, v) => { const o = toWorld(m.frame, 0, u, v, m.voff || 0); return at(add(o, mul(m.frame.x, dot(sub(back, o), n) / dot(m.frame.x, n)))); };   // where a line of the beam meets the plate
  const dir = (v) => [dot(v, right), dot(v, up)], S = m.profile, h = S.depth / 2;
  return { end, W: p.profile.b, H: p.length, sec: S.loops.map((l) => l.map(([u, v]) => on(u, v))), top: on(0, h), low: on(0, -h),
    holes: G.holes.filter((q) => q.part === p).map((q) => { const w = toWorld(m.frame, q.c[0], q.c[1], q.c[2], m.voff || 0); return { at: at(w), r: q.d / 2, half: (q.run || 0) / 2, dir: q.run ? dir(add(add(mul(m.frame.x, q.along[0]), mul(m.frame.u, q.along[1])), mul(m.frame.v, q.along[2]))) : null }; }) };
}
const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.5), LEFT = 14, RIGHT = 20, UNDER = 17, OVER = 11;
/** Where a plate of the sheets with the words 'one' or 'names' stands, when that is not the end of the member: { x: from the left end of the sheet to where it meets the member, the figure of the sheet's rows nearest to that (kit.given), side }. null: at an end, where its plane cuts the line of the member. */
function standsAt(kit, G, b) {
  if (!kit.whole) return null; const L = G.main.length, t2 = b.part.profile.t, x = b.center[0] + (b.n[1] * b.center[1] + b.n[2] * b.center[2]) / b.n[0]; if (x < 2 * t2 || x > L - 2 * t2) return null;
  const c = leanStations(b, G.main.profile)?.contact || b.pts.map((q) => q[0]), m = (Math.min(...c) + Math.max(...c)) / 2, v = b.center[1]; return { x: (kit.given?.(b) || c).reduce((a, q) => (Math.abs(q - m) < Math.abs(a - m) ? q : a)) - (kit.zero || 0), side: Math.abs(v) < G.main.profile.width / 2 && b.pts.some((q) => q[1] < 0) && b.pts.some((q) => q[1] > 0) ? '' : v < 0 ? 'near' : 'far' };
}
const titleOf = (kit, g, b, n) => (g.stands ? t(g.stands.side ? 'sheet.lean.at-side' : 'sheet.lean.at', { mark: b.mark, x: lenText(g.stands.x), side: g.stands.side && t('sheet.paint.side.' + g.stands.side) }) : t('sheet.lean.title', { mark: b.mark, end: t('shopdwg.end.' + g.end) })) + '  ' + kit.ratio(n);
/** What is drawn round the plate's middle, [left, right, low, high]: the plate, and with kit.whole the beam behind it. */
const reach = (kit, g) => { const l = kit.whole ? g.sec.flat() : [], v = [0, 1].map((k) => [...l.map((q) => q[k]), (k ? g.H : g.W) / 2, -(k ? g.H : g.W) / 2]); return v.flatMap((q) => [Math.min(...q), Math.max(...q)]); };
/** Its heights from the flange that kit.from counts from, along the plate: those of its holes, or of its edge when it has none. */
const fromFlange = (kit, g) => { if (!kit.from) return null; const { bottom } = kit.from, zero = bottom ? g.low[1] : g.top[1], of = (v) => (bottom ? v - zero : zero - v), at = (d) => (bottom ? zero + d : zero - d), l = g.holes.length ? g.holes.map((h) => [h.at[0], h.at[1], h.r]) : [[-g.W / 2, (bottom ? -1 : 1) * g.H / 2, 0]]; return { H: { of, at }, sets: [{ vals: uniq(l.map((q) => of(q[1]))), at: l, side: -1, marks: [] }] }; };
const leftOf = (kit, g) => { const q = fromFlange(kit, g); return q ? setsWide(q.sets) + 3 : LEFT; };
/** The room it takes; with kit.words (sheet-gen.js) its title is part of it, in whatever language. */
const size = (kit, g, b, n) => [Math.max(((r) => (r[1] - r[0]) / n)(reach(kit, g)) + leftOf(kit, g) + RIGHT, ...(kit.words ? [textWidth(titleOf(kit, g, b, n), 2.4, true), textWidth(t('sheet.lean.sub2'), 1.9)] : [])), ((r) => (r[3] - r[2]) / n)(reach(kit, g)) + UNDER + OVER];

function figure(kit, S, g, b, n, x0, y1) {
  const [a0, a1, b0, b1] = reach(kit, g), cx = x0 + leftOf(kit, g) - a0 / n, cy = y1 - OVER - b1 / n, X = (v) => cx + v / n, Y = (v) => cy + v / n, pt = ([x, y]) => [X(x), Y(y)], id = 'lean:' + g.end, w2 = g.W / 2, h2 = g.H / 2;
  S.toView(id);
  S.T(titleOf(kit, g, b, n), x0, y1 - 3, 2.4, { bold: true }); S.T(t(kit.words ? 'sheet.lean.sub2' : 'sheet.lean.sub'), x0, y1 - 6.4, 1.9);
  S.rect(X(-w2), Y(-h2), X(w2), Y(h2), { w: 0.5 });
  for (const l of g.sec) S.P(l.map(pt), { ...kit.STYLE.hidden, closed: true });
  for (const h of g.holes) {
    const c = pt(h.at), r = Math.max(0.5, h.r / n), a = h.half / n, e = h.dir || [0, 0]; if (a) S.P(slotRing(c, r, a, e), { w: 0.3, closed: true }); else S.C(c, r, { w: 0.3 });
    S.P([[c[0] - r - 1 - a * Math.abs(e[0]), c[1]], [c[0] + r + 1 + a * Math.abs(e[0]), c[1]]], kit.STYLE.center); S.P([[c[0], c[1] - r - 1 - a * Math.abs(e[1])], [c[0], c[1] + r + 1 + a * Math.abs(e[1])]], kit.STYLE.center);
  }
  // across: the edges, the holes and the middle of the web; up: on the left the holes, on the right the beam's flanges at its web
  const chain = (vals, dim) => { for (let i = 1; i < vals.length; i++) dim(vals[i - 1], vals[i], i === 1 ? -1 : i === vals.length - 1 ? 1 : 0); }, us = uniq([-w2, ...g.holes.map((h) => h.at[0]), w2]), y0 = Y(b0), xr = X(a1), xl = X(a0);
  chain(us, (a, c, o) => S.dimH(X(a), X(c), y0 - 5, Y(-h2) - 1, c - a, id, o)); if (us.length > 2) S.dimH(X(-w2), X(w2), y0 - 15, y0 - 5.5, g.W, id);
  S.dimH(X(-w2), X(g.top[0]), y0 - 10, y0 - 5.5, Math.abs(g.top[0] + w2), id); S.P([[X(g.top[0]), y0 - 11], [X(g.top[0]), Y(h2) + 1]], kit.STYLE.center);
  const F = fromFlange(kit, g), own = uniq([-h2, ...g.holes.map((h) => h.at[1]), h2]);
  if (F) {   // from one flange on the left; the plate's own spaces on the right
    chain(own, (a, c, o) => S.dimV(Y(a), Y(c), xr + 6, X(w2) + 1, c - a, id, o)); S.dimV(Y(-h2), Y(h2), xr + 13, xr + 6.5, g.H, id);
    const q = putAcross(S, kit, F.H, F.sets, { U: X, V: Y, x0: xl, x1: xr, id, n, zero: -Math.min(...g.sec.flat().map((p) => p[0])), wall: { x0: x0 - 1, x1: Infinity } }); if (q.lost.length) (S.heightsLost ||= []).push(...q.lost.map((s) => ({ ...s, kind: 'across', marks: [b.mark], where: id })));
    S.toView(null); return;
  }
  chain(own, (a, c, o) => S.dimV(Y(a), Y(c), xl - 6, xl - 1, c - a, id, o));
  const vs = uniq([-h2, g.low[1], g.top[1], h2]); if (vs.length > 2) chain(vs, (a, c, o) => S.dimV(Y(a), Y(c), xr + 6, xr + 1, c - a, id, o)); S.dimV(Y(-h2), Y(h2), xr + 13, xr + 6.5, g.H, id);
  S.toView(null);
}
export function leanViews(kit, S, G, list, room) {
  return list.filter((b) => {
    const g = { ...lookAt(G, b), stands: standsAt(kit, G, b) }; for (const n of [5, 7.5, 10, 12.5, 15, 20]) { const [w, h] = size(kit, g, b, n), at = room((a, c) => (a >= w + 2 && c >= h + 2 ? 1e6 - a * c : 0)); if (at) { figure(kit, S, g, b, n, at.x0 + 1, at.y1 - 1); return false; } }
    return true;
  });
}
export function leanSheet(kit, G, list, mark) {
  if (!list.length) return []; const S = kit.sheetBuilder(), title = t('sheet.lean.sheet', { mark }), W = kit.SHEET.w, H = kit.SHEET.h; kit.frameOfSheet(S); S.T(title, 22, H - 18, 4.2, { bold: true });
  const gs = list.map((b) => ({ ...lookAt(G, b), stands: standsAt(kit, G, b) })), fits = (n) => gs.reduce((a, g, i) => a + size(kit, g, list[i], n)[0] + 6, 0) < W - 44 && Math.max(...gs.map((g, i) => size(kit, g, list[i], n)[1])) < H - 24 - kit.TB.h - 20, n = [2, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25].find(fits) || 50; let x = 22;
  gs.forEach((g, i) => { figure(kit, S, g, list[i], n, x, H - 24); x += size(kit, g, list[i], n)[0] + 6; }); return [{ id: 'assembly:' + mark + LEAN, kind: 'assembly', number: leanNo(mark), title, scale: kit.ratio(n), S, sortKey: 0 }];
}
