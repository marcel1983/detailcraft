/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-plan.js — a shop piece of a railing or handrail that turns in plan, seen from above: its second sheet, beside the one that has it opened out flat (rail-sheet.js), where a corner can not be seen. No DOM.
 *   pointsOf(parts, S)      → [{ p, kind ('end' | 'bend' | 'miter' | 'post' | 'joint'), turn (degrees in plan, + to the left), angle (degrees between the two tubes, in space), r, x, y, z }] the corners of the middle line of its rail:
 *                             parts = its tubes, S(p) = how far along the line a point is; x, y, z from the first one, x along the first straight, y to the left, z up
 *   turnsIn(points)         → true when it is not in one plumb plane
 *   railPlanSheet(kit, ctx, row, { parts, all, S, how }) → the sheet; id 'assembly:<mark>' + PLAN
 */
import { t } from './i18n.js';
import { sub, add, mul, dot, cross, norm } from './geom.js';
import { rolledPoint, dirAt, runsOf } from './curve.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { seenView, boxIn, listOf, wrapTo } from './stair-sheet-more.js';

export const PLAN = ':r2';   // after the drawing's id, as the sheet of a rolled view has ':r1' (roll-sheet.js): what looks for the assembly of a sheet leaves it out
const D = 180 / Math.PI, r1 = (v) => Math.round(v * 10) / 10, deg = (a) => String(r1(a)) + '°', len = (v) => Math.hypot(...v);

/** The middle line of one tube, corner to corner: its two ends and where the tangents of each bend meet. */
function lineOf(p) {
  if (!p.curve) return [{ p: p.start }, { p: p.end }];
  const out = [{ p: rolledPoint(p, 0, 0, 0) }];
  for (const r of runsOf(p)) if (r.R) out.push({ p: add(rolledPoint(p, r.a, 0, 0), mul(dirAt(p, r.a).x, r.R * Math.tan(Math.abs(r.angle) / 2))), r: r.R });
  out.push({ p: rolledPoint(p, p.length, 0, 0) }); return out;
}
/** Where the middle lines of two tubes meet, or null: they pass each other, or something stands between them. */
function meet(p, a, q, b) {
  const w = sub(q, p), c = dot(a, b), k = 1 - c * c; if (k < 1e-6) return len(sub(w, mul(a, dot(w, a)))) < 1 && len(w) < 2 ? mul(add(p, q), 0.5) : null;
  const s = (dot(w, a) - c * dot(w, b)) / k, r = (c * dot(w, a) - dot(w, b)) / k, x = add(p, mul(a, s)), y = add(q, mul(b, r)); return len(sub(x, y)) < 1.5 ? mul(add(x, y), 0.5) : null;
}
export function pointsOf(parts, S) {
  const chain = parts.map((p) => { const l = lineOf(p), back = S(l[0].p) > S(l[l.length - 1].p); return { l: back ? l.reverse() : l, d: Math.max(p.profile.depth, p.profile.width), s: S(mul(add(l[0].p, l[l.length - 1].p), 0.5)) }; }).sort((a, b) => a.s - b.s), out = [];
  for (const { l, d } of chain) for (const [i, e] of l.entries()) {
    const q = { ...e, kind: e.r ? 'bend' : 'end', go: i + 1 < l.length ? norm(sub(l[i + 1].p, e.p)) : null, come: i ? norm(sub(e.p, l[i - 1].p)) : null }, w = out[out.length - 1]; if (i || !w) { out.push(q); continue; }
    const m = meet(w.p, w.come, q.p, q.go); if (m && len(sub(m, w.p)) < 2 * d && len(sub(m, q.p)) < 2 * d) { Object.assign(w, { p: m, go: q.go, kind: Math.acos(Math.min(1, dot(w.come, q.go))) * D < 0.05 ? 'joint' : 'miter' }); continue; }   // the tubes are longer than their corner before they are cut
    w.kind = 'post'; out.push({ ...q, kind: 'post', come: w.come });
  }
  if (out.length < 2) return [];
  const flat = (v) => [v[0], v[1], 0]; let first = null;
  for (const q of out) {
    q.turn = 0; q.angle = 0; if (!q.come || !q.go) continue; q.angle = Math.acos(Math.max(-1, Math.min(1, dot(q.come, q.go)))) * D;
    if (len(flat(q.come)) > 0.05 && len(flat(q.go)) > 0.05) { const a = norm(flat(q.come)), b = norm(flat(q.go)); q.turn = Math.atan2(cross(a, b)[2], dot(a, b)) * D; }
  }
  for (let i = 0; i + 1 < out.length && !first; i++) { const v = flat(sub(out[i + 1].p, out[i].p)); if (len(v) > 5) first = norm(v); }
  const X = first || [1, 0, 0], Y = [-X[1], X[0], 0]; for (const q of out) { const v = sub(q.p, out[0].p); q.x = dot(v, X); q.y = dot(v, Y); q.z = v[2]; q.X = X; q.Y = Y; }
  return Object.assign(out, { X, Y });
}
export const turnsIn = (pts) => pts.some((q) => Math.abs(q.y ?? 0) > 5);

/** How a corner is made, in words. */
const madeText = (q) => (q.kind === 'bend' ? t('sheet.rail.p.bend', { a: deg(q.angle), r: sizeText(r1(q.r)) }) : q.kind === 'miter' ? t('sheet.rail.p.miter', { a: deg(q.angle / 2) }) : t('sheet.rail.p.' + q.kind));
const signed = (v) => (v < -0.05 ? '−' : '') + lenText(Math.abs(r1(v)));

/** Off the line at a point, in the plan: to the outside of a corner, else square to it. */
function offLine(q) {
  const flat = (v) => (v ? [dot(v, q.X), dot(v, q.Y)] : [0, 0]), a = flat(q.come), b = flat(q.go), d = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(...d); if (q.come && q.go && l > 0.3 && Math.hypot(...a) > 0.05 && Math.hypot(...b) > 0.05) return d.map((e) => e / l);
  const g = Math.hypot(...b) > 0.05 ? b : a, m = Math.hypot(...g); return m > 0.05 ? [-g[1] / m, g[0] / m] : [0.7071, 0.7071];
}
export function railPlanSheet(kit, { marks }, row, { pts, all, tubes }) {
  const S = kit.sheetBuilder(), { SHEET, TB } = kit, W = SHEET.w, H = SHEET.h; kit.frameOfSheet(S);
  const at = (p) => { const v = sub(p, pts[0].p); return [dot(v, pts.X), dot(v, pts.Y)]; }, box = boxIn(all, at), side = Math.min(150, W * 0.38), room = { x0: 40, x1: W - 16 - side - 24, y0: Math.max(18, 0) + 30, y1: H - 52 };
  const wide = box.x1 - box.x0, high = box.y1 - box.y0, k = sheetScale('views', Math.max(kit.pickScale(wide, room.x1 - room.x0), kit.pickScale(high, room.y1 - room.y0))), mx = (v) => (room.x0 + room.x1) / 2 + (v - (box.x0 + box.x1) / 2) / k, my = (v) => (room.y0 + room.y1) / 2 + (v - (box.y0 + box.y1) / 2) / k;
  S.T(t('sheet.rail.p.title'), 22, H - 18, 4.2, { bold: true }); S.T(t('sheet.rail.p.sub', { s: kit.ratio(k) }), 22, H - 27, 2.8, { bold: true });
  S.inView('plan', () => {
    seenView(null, S, 'plan', all, { o: pts[0].p, R: pts.X, U: pts.Y, N: [0, 0, 1], win: [box.x0 - 20, box.x1 + 20, box.y0 - 20, box.y1 + 20], step: k }, mx, my, { line: { w: 0.25 } });
    S.P(pts.map((q) => [mx(q.x), my(q.y)]), { w: 0.13, dash: [4, 1, 0.6, 1] });
    const c = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2], stack = [];
    pts.forEach((q, i) => {   // a number off each corner: those over one another in plan beside each other
      const a = [mx(q.x), my(q.y)]; let v = offLine(q); if (q.kind !== 'miter' && q.kind !== 'bend' && v[0] * (q.x - c[0]) + v[1] * (q.y - c[1]) < 0) v = v.map((e) => -e); let n = 5.5; while (stack.some((s) => Math.hypot(s[0] - a[0] - v[0] * n, s[1] - a[1] - v[1] * n) < 4.2) && n < 60) n += 4.2;
      const b = [a[0] + v[0] * n, a[1] + v[1] * n]; stack.push(b); S.P([a, [b[0] - v[0] * 1.9, b[1] - v[1] * 1.9]], { w: 0.13 }); S.C(b, 1.9, { w: 0.18 }); S.T(String(i + 1), b[0], b[1] - 0.8, 2.1, { align: 'center' });
    });
    const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 2), xs = uniq(pts.map((q) => q.x)), ys = uniq(pts.map((q) => q.y));
    if (xs.length > 1) S.chainH(xs, mx, my(box.y0) - 14, my(box.y0) - 3, -7, 'plan'); if (ys.length > 1) S.chainV(ys, my, mx(box.x0) - 14, mx(box.x0) - 3, -7, 'plan');
    for (const p of tubes) { const m = marks.partMark.get(p.id), w = p.curve ? rolledPoint(p, p.length * 0.3, 0, 0) : mul(add(p.start, p.end), 0.5), [a, b] = at(w); if (m) S.labelFree(m, [[mx(a) + 3, my(b) + 3, {}], [mx(a) + 3, my(b) - 5, {}], [mx(a) - 3, my(b) + 3, { align: 'right' }], [mx(a) - 3, my(b) - 5, { align: 'right' }], [mx(a) + 8, my(b) + 8, {}]], 2.2, [[mx(a), my(b)]], true); }
  });
  const x = W - 16 - side, rows = pts.map((q, i) => [String(i + 1), signed(q.x), signed(q.y), signed(q.z), Math.abs(q.turn) < 0.05 ? '' : t(q.turn > 0 ? 'sheet.rail.p.left' : 'sheet.rail.p.right', { a: deg(Math.abs(q.turn)) }), madeText(q)]), from = S.items.length;
  S.T(t('sheet.rail.p.points'), x, H - 34, 2.8, { bold: true }); let y = listOf(S, x, H - 39, [['', 'x', 'y', 'z', t('sheet.rail.p.turn'), t('sheet.rail.p.made')], ...rows], { right: [1, 2, 3], room: side }) - 4; S.says('points', rows, from);
  const low = all.some((p) => /(mid|low)\d+$/.test(p.id)); for (const s of [t('sheet.rail.p.axes'), ...(rows.some((q, i) => pts[i].kind === 'miter') ? [t('sheet.rail.p.plane')] : []), ...(low ? [t('sheet.rail.p.low')] : []), t('sheet.rail.p.flat', { mark: 'A-' + row.mark })]) { for (const l of wrapTo(s, y < TB.h + 16 ? Math.min(side, 100) : side, 2.1)) { S.T(l, x, y, 2.1); y -= 3.5; } y -= 1; }
  return { id: 'assembly:' + row.mark + PLAN, kind: 'assembly', number: 'A-' + row.mark + ' P', title: t('sheet.rail.p.sheet', { mark: row.mark }), scale: kit.ratio(k), S, sortKey: 0 };
}
