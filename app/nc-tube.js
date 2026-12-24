/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-tube.js — a round tube unrolled, for its NC file and for a drawing at full size to wrap round it. No DOM. Millimeters.
 *
 * DSTV NC, 7th edition 1998, p. 14: a round tube's one "plate" is the development of its outside surface, as wide as the outside perimeter, on face v.
 * So y runs round the tube, as it is seen from outside with x to the right: from the front (the section's −u side) up toward +v. The standard does not
 * say where y = 0 is. It makes no other piece (a tube turned about its own axis is the same tube), so the line is put where nothing is cut, and the
 * place is said in degrees round the tube, counted like those of the saddle template: 0 on top (+v), 90 at the front.
 *
 *   unrolled(part, { bevels }) → { contours: [{ face: 'v', pts, inner, prep }], holes: [['v', x, y, d, …slot]], x0, length, around, seam, openings, bevels, yAt(u, v) }
 *       or { why }. holes: those a drill makes from outside, square to the wall. A hole off the tube's middle, or a slotted one across it, is an
 *       opening with its true unrolled edge (`openings` counts them): a drill square to the wall would not make it.
 *   needsUnroll(part) → has it anything a plain drawing from the front cannot say?
 */
import { t } from './i18n.js';
import { endX } from './geom.js';
import { slotsOf, shapeOfCut } from './part-cuts.js';
import { slotLoop } from './slot.js';
import { tessellate, loopArea, inPolygon } from './plate.js';
import { endPrep, settle } from './nc-shape.js';
import { isCarve, cutFault, tubePatches } from './block-cut.js';   // cuts of any shape
import { carveWall } from './nc-carve.js';
import { prism } from './step-solid.js';

const TAU = 2 * Math.PI, STEP = Math.PI / 60, no = (key, part, more = {}) => ({ why: t('nc.why.' + key, { profile: part.profileName, ...more }) });
export const needsUnroll = (part) => part.profile.kind === 'CHS' && !!((part.holes || []).length || part.endCuts || slotsOf(part).length);

export function unrolled(part, { bevels = false } = {}) {
  const p = part.profile, R = p.D / 2, L = part.length, holes = part.holes || [];
  if ((part.cuts || []).some((c) => c.kind === 'cope')) return no('cope', part);
  /** The wall on side g of a reach r, at q across it: its angle, 0 at the front, + toward +v. */
  const ang = (r, qh, g, q) => { const k = g * Math.sqrt(Math.max(0, R * R - q * q)), u = r[0] * k + qh[0] * q, v = r[1] * k + qh[1] * q; return Math.atan2(v, -u); };
  // everything cut, as runs of [x, angle] with the angles one after the other (never a jump at the back)
  const near = (a, to) => a - TAU * Math.round((a - to) / TAU), items = [];
  const put = (type, mid, list, more = {}) => { const pts = list.map(([x, a]) => [x, near(a, mid)]), as = pts.map((q) => q[1]); items.push({ type, mid, pts, a0: Math.min(...as), a1: Math.max(...as), ...more }); };
  const carves = slotsOf(part).filter(isCarve), sheets = []; if (carves.length && cutFault(part)) return no('carve-two', part);
  for (const c of carves) for (const list of tubePatches(c, part)) { const as = list.map((q) => q[1]), a0 = Math.min(...as), a1 = Math.max(...as); sheets.push(list); if (c.kind !== 'plane' && a1 - a0 < TAU * 0.7) items.push({ type: 'carve', pts: [], a0, a1 }); }
  for (const c of slotsOf(part)) {
    if (isCarve(c)) continue;
    const s = shapeOfCut(c, part), q0 = s.y - s.width / 2, q1 = s.y + s.width / 2;
    if (Math.max(Math.abs(q0), Math.abs(q1)) > R - 0.5) return no('tube-side', part);
    for (const g of s.sides) {
      const at = (q) => ang(s.r, s.q, g, q), mid = at(s.y), rad = s.round, from = s.open === 'start' ? 1 : -1, tip = s.open === 'start' ? s.x1 : s.x0;
      if (rad && rad > s.x1 - s.x0) return no('slot-end', part);
      const N = Math.max(8, Math.ceil(Math.abs(near(at(q1), mid) - near(at(q0), mid)) / (STEP / 2)));
      const across = Array.from({ length: N + 1 }, (_, i) => { const f = rad ? -Math.cos(Math.PI * i / N) : 2 * i / N - 1, q = s.y + f * s.width / 2; return [q, tip - (rad ? from * rad * (1 - Math.sqrt(Math.max(0, 1 - f * f))) : 0)]; });
      if (s.open) put('notch', mid, (rad ? across : [across[0], across[N]]).map(([q, x]) => [x, at(q)]), { end: s.open });
      else put('opening', mid, [[s.x0, at(q0)], [s.x1, at(q0)], [s.x1, at(q1)], [s.x0, at(q1)]]);
    }
  }
  const slope = (h) => (h.slot ? ((h.slot.a % 180) + 180) % 180 : 0);
  let openings = 0;
  for (const h of holes) {
    const [r, qh, sides] = h.face === 'web' ? [[1, 0], [0, 1], h.wall ? [h.wall] : [1, -1]] : [[0, 1], [1, 0], [h.face === 'top' ? 1 : -1]];
    const square = Math.abs(h.y) <= 0.5 && (!h.slot || Math.min(slope(h), 180 - slope(h)) < 0.01), loop = square ? null : (h.slot ? tessellate(slotLoop(h), 5) : Array.from({ length: 48 }, (_, i) => [h.x + h.d / 2 * Math.cos(i * TAU / 48), h.y + h.d / 2 * Math.sin(i * TAU / 48)]));
    const run = h.slot ? h.slot.run : 0;
    if (Math.abs(h.y) + (h.d + (square ? 0 : run)) / 2 > R - 0.5 && (square ? h.d / 2 > R - 0.5 : loop.some((q) => Math.abs(q[1]) > R - 0.5))) return no('tube-side', part);
    for (const g of sides) {
      const mid = ang(r, qh, g, h.y);
      if (square) { const half = h.d / 2 / R; put('hole', mid, [[h.x - run / 2 - h.d / 2, mid - half], [h.x + run / 2 + h.d / 2, mid + half]], { x: h.x, d: h.d, run }); }
      else { put('opening', mid, loop.map(([x, q]) => [x, ang(r, qh, g, q)])); openings++; }
    }
  }
  // the line it is cut open along: the first place from the back round with 5 mm of whole wall on both sides, else the widest there is
  const room = (a) => Math.min(Infinity, ...items.map((i) => { const m = (i.a0 + i.a1) / 2, half = (i.a1 - i.a0) / 2; return (Math.abs(near(a - m, 0)) - half) * R; }));
  const lines = Array.from({ length: 72 }, (_, k) => Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU / 72), seam = lines.find((a) => room(a) >= 5) ?? lines.reduce((b, a) => (room(a) > room(b) ? a : b));
  if (room(seam) < 0.5) return no('tube-full', part);
  const a0 = near(seam, -Math.PI / 2 - 1e-9), H = TAU * R, Y = (a) => { const d = (a - a0) % TAU; return (d < 0 ? d + TAU : d) * R; }, X = (end, y) => { const a = a0 + y / R; return endX(part, end, -R * Math.cos(a), R * Math.sin(a)); };
  const laid = items.filter((i) => i.type !== 'carve').map((i) => { const y = Y((i.a0 + i.a1) / 2), m = (i.a0 + i.a1) / 2, pts = i.pts.map(([x, a]) => [x, y + (a - m) * R]), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); return { ...i, y, pts, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });

  // the two ends, from y = 0 up
  const side = (end) => {
    const cut = laid.filter((i) => i.type === 'notch' && i.end === end).sort((a, b) => a.box[1] - b.box[1]), ys = part.endCuts?.[end] ? Array.from({ length: 121 }, (_, i) => i * H / 120) : [0, H], s = end === 'start' ? 1 : -1, out = [];
    for (const n of cut) {
      n.pts.sort((a, b) => a[1] - b[1]);
      if (n.pts.some((q) => (q[0] - X(end, q[1])) * s < 0.5)) return null;
      n.box[end === 'start' ? 0 : 2] = X(end, n.y);
    }
    let at = 0;
    for (const n of [...cut, null]) {
      const [lo, hi] = n ? [n.box[1], n.box[3]] : [Infinity, Infinity];
      for (; at < ys.length && ys[at] < lo - 0.05; at++) out.push([X(end, ys[at]), ys[at]]);
      if (!n) break;
      out.push([X(end, lo), lo], ...n.pts, [X(end, hi), hi]);
      while (at < ys.length && ys[at] <= hi + 0.05) at++;
    }
    return out;
  };
  const A = side('start'), B = side('end');
  if (!A || !B) return no('slot-end', part);
  for (let i = 0; i < laid.length; i++) for (let j = 0; j < i; j++) { const a = laid[i].box, b = laid[j].box; if (a[0] < b[2] + 0.1 && a[2] > b[0] - 0.1 && a[1] < b[3] + 0.1 && a[3] > b[1] - 0.1 && !(laid[i].type === 'hole' && laid[j].type === 'hole')) return no('slot-meet', part); }
  let pts = settle([...B, ...A.reverse()]);
  let inner = laid.filter((i) => i.type === 'opening').map((i) => { const l = settle(i.pts); return loopArea(l) > 0 ? l.reverse() : l; });
  if (inner.some((l) => !l.every((q) => inPolygon(q, pts)))) return no('slot-meet', part);
  if (sheets.length) {   // cuts of any shape, taken out of the unrolled wall
    const W = carveWall({ pts, inner }, { O: [0, 0, 0], X: [1, 0, 0], Y: [0, 1, 0], out: 1 }, [-p.t, 0], (S) => sheets.flatMap((l) => [-1, 0, 1].map((k) => l.map(([x, a]) => [x, (a - a0) * R + k * H])).filter((q) => q.some((w) => w[1] > 0) && q.some((w) => w[1] < H)).map((q) => prism(S, [q], { O: [0, 0, 0], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] }, -p.t - 5, 5))));
    if (W.why) return no(W.why, part); pts = W.pts; inner = W.inner;
    if (laid.some((i) => i.type === 'hole' && Array.from({ length: 12 }, (_, k) => [(k % 2 ? 1 : -1) * i.run / 2 + i.x + i.d / 2 * Math.cos(k), i.y + i.d / 2 * Math.sin(k)]).some((q) => !inPolygon(q, pts) || inner.some((l) => inPolygon(q, l))))) return no('hole-out', part);
  }
  if (laid.some((i) => i.type === 'hole' && !inPolygon([i.x, i.y], pts))) return no('hole-out', part);
  const prep = new Map();
  if (bevels) for (const end of ['start', 'end']) {
    const v = endPrep(part, end, false);
    if (v) pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (Math.abs(a[0] - X(end, a[1])) < 0.02 && Math.abs(b[0] - X(end, b[1])) < 0.02 && Math.abs(a[1] - b[1]) > 0.02) prep.set(i, v); });
  }
  // the smallest x is 0 (p. 7): the corner of the tube's box, where a slanted end starts, has no steel
  const xs = pts.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs), x0 = (part.endCuts || sheets.length) && Math.abs(lo) > 0.005 ? lo : 0, slide = (l) => l.map(([x, ...q]) => [x - x0, ...q]);
  if (hi - lo < 1) return no('short', part);
  return {
    contours: [{ face: 'v', pts: slide(pts), inner: inner.map(slide), prep }],
    holes: laid.filter((i) => i.type === 'hole').map((i) => ['v', i.x - i.run / 2 - x0, i.y, i.d, ...(i.run ? [i.run, 0, 0] : [])]),
    x0, length: part.endCuts || sheets.length ? hi - lo : L, around: H, seam: Math.round((((90 - a0 * 180 / Math.PI) % 360) + 360) % 360), openings, bevels: prep.size ? 1 : 0,
    yAt: (u, v) => Y(Math.atan2(v, -u)),
  };
}
