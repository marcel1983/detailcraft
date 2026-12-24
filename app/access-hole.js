/* SPDX-License-Identifier: Apache-2.0 */
/**
 * access-hole.js — the weld access hole in an I section's web, beside the end of a flange that is groove welded: a part cut (part-cuts.js). No DOM. mm.
 *
 *   { kind: 'access', end: 'start'|'end', flange: 'top'|'bottom', h, length, r, slope }
 *     h       its height from the inside of the flange
 *     length  from the part's farthest point at that end to where it runs out on the flange
 *     r, slope  it is h high to the end of its straight part, then an arc of radius r turns it down to a straight run at `slope` degrees to the flange
 *
 *   { …, meet }   the other shape, of AWS D1.8:2021 6.11.1.2: straight and level to the middle of the radius, round it, and back toward the end down to the flange, which it meets
 *     `meet` from the end; length is then to the far side of the radius, and slope follows from the rest (backSlope)
 *
 * AISC 360-22 J1.6 and Fig. C-J1.2 (rolled shapes): h at least the web's thickness and 3/4 in. (19 mm), no need for more than 2 in. (50 mm); 1 1/2 times
 * the web's thickness and 1 1/2 in. (38 mm) long from the toe of the flange's bevel; no arc of less than 3/8 in. (10 mm); room for the backing bar; both
 * ground and looked into where the flange is over 2 in. (50 mm). Here that length is held to the straight part, which is on the safe side.
 */
import { dot, sub, endX } from './geom.js';
import { defineCut, shapeOfCut } from './part-cuts.js';
import { t } from './i18n.js';
import { lenText } from './dim-style.js';

const D = Math.PI / 180, STEPS = 5, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
/** How much longer the hole is on the flange than its straight part: the arc and the slope. */
export const runOut = ({ h, r, slope }) => r * Math.sin(slope * D) + (h - r * (1 - Math.cos(slope * D))) / Math.tan(slope * D);
/** The slope at which a hole of the second shape comes back to the flange, degrees; NaN when no line from there touches its radius. a: to the middle of the radius. */
export function backSlope({ h, r, a, meet }) { const y = h - r, d = a - meet, R = Math.hypot(d, y); return r <= R ? (Math.acos(r / R) - Math.atan2(d, y)) / D : NaN; }
/** Its edge from the end of the straight part on: [[along, height from the flange]], the last one on the flange. */
function edge(c) {
  if (c.meet > 0) { const a = c.length - c.r, q = Math.PI - c.slope * D, n = 2 * STEPS; return [...Array.from({ length: n + 1 }, (_, i) => [a + c.r * Math.sin(q * i / n), c.h - c.r + c.r * Math.cos(q * i / n)]), [c.meet, 0]]; }
  const a = c.length - runOut(c), s = c.slope * D;
  return [...Array.from({ length: STEPS + 1 }, (_, i) => { const q = s * i / STEPS; return [a + c.r * Math.sin(q), c.h - c.r * (1 - Math.cos(q))]; }), [c.length, 0]];
}
const inner = (part) => part.profile.d / 2 - part.profile.tf;
const reach = (part) => part.profile.tw / 2 + (part.profile.r || 0) + 0.5;   // the web and the fillets beside it

defineCut('access', {
  on: ['I'], refusal: 'moment.nc.access',
  clean(c) {
    if (c.meet !== undefined) {
      const [h, length, r, meet] = ['h', 'length', 'r', 'meet'].map((k) => Number(c[k])), a = length - r, slope = backSlope({ h, r, a, meet });
      if (!['start', 'end'].includes(c.end) || !['top', 'bottom'].includes(c.flange) || ![h, length, r, meet].every(Number.isFinite) || h < 5 || h > 500 || r < 1 || r >= h || length > 2000 || meet < 1 || a < 1 || !(slope >= 5 && slope <= 80)) return null;
      return { kind: 'access', end: c.end, flange: c.flange, h: r3(h), length: r3(length), r: r3(r), slope: r3(slope), meet: r3(meet) };
    }
    const [h, length, r, slope] = ['h', 'length', 'r', 'slope'].map((k) => Number(c[k]));
    if (!['start', 'end'].includes(c.end) || !['top', 'bottom'].includes(c.flange) || ![h, length, r, slope].every(Number.isFinite) || h < 5 || h > 500 || r < 1 || r > h || slope < 10 || slope > 80 || length > 2000 || length - runOut({ h, r, slope }) < 1) return null;
    return { kind: 'access', end: c.end, flange: c.flange, h: r3(h), length: r3(length), r: r3(r), slope: r3(slope) };
  },
  prisms(c, part) {
    if (c.h > 2 * inner(part)) return [];
    const L = part.length, from = c.end === 'start' ? (x) => x : (x) => L - x, l = edge(c), v = inner(part), up = c.flange === 'top', w = reach(part), len = Math.min(c.length, L);
    const high = (x) => { const d = from(x), i = l.findIndex((q) => q[0] >= d); return i === 0 ? c.h : i < 0 ? 0 : l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (d - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); };
    if (c.meet > 0) {   // over the flange until it meets it, then between the slope, or the radius, and the level edge
      const a = c.length - c.r, tan = Math.tan(c.slope * D), foot = a + c.r * Math.sin(c.slope * D), half = (d) => Math.sqrt(Math.max(0, c.r * c.r - (d - a) ** 2)), lo = (d) => (d <= c.meet ? 0 : d <= foot ? (d - c.meet) * tan : c.h - c.r - half(d)), hi = (d) => (d <= a ? c.h : c.h - c.r + half(d));
      const stops = [c.meet, foot, a, ...Array.from({ length: STEPS }, (_, i) => a + c.r * Math.sin(Math.PI / 2 * (i + 1) / STEPS)).filter((d) => d < c.length - 0.01)];
      return [{ x0: Math.min(from(0), from(len)), x1: Math.max(from(0), from(len)), r: [1, 0], q: [0, 1], r0: -w, r1: w, at: (x) => { const d = from(x); return up ? [v - hi(d), v - lo(d)] : [lo(d) - v, hi(d) - v]; }, stops: [...new Set(stops)].map(from).filter((x) => x > 0 && x < L) }];
    }
    return [{ x0: Math.min(from(0), from(len)), x1: Math.max(from(0), from(len)), r: [1, 0], q: [0, 1], r0: -w, r1: w, at: (x) => (up ? [v - high(x), v] : [-v, high(x) - v]), stops: l.slice(0, -1).map((q) => from(q[0])).filter((x) => x > 0 && x < L) }];
  },
  shape(c, part) {
    const L = part.length, s = c.end === 'start', X = (d) => (s ? d : L - d), v = inner(part), l = edge(c), up = c.flange === 'top', at = l.map(([d, h]) => [X(d), up ? v - h : h - v]), out = X(0);
    return { r: [1, 0], q: [0, 1], sides: [1, -1], x0: s ? 0 : L - c.length, x1: s ? c.length : L, y: (up ? 1 : -1) * (v - c.h / 2), width: c.h, round: 0, open: c.end, full: at[0][0], pts: up ? [[out, v - c.h], ...at, [out, v]] : [[out, -v], ...at.reverse(), [out, c.h - v]] };
  },
  turned: (c, { rev, fv }) => ({ ...c, end: rev ? (c.end === 'start' ? 'end' : 'start') : c.end, flange: fv ? (c.flange === 'top' ? 'bottom' : 'top') : c.flange }),
  form: (c, near) => [c.end, c.flange, near(c.h), near(c.length), near(c.r), near(c.slope, 1), ...(c.meet > 0 ? [near(c.meet)] : [])],
  /** From a connection: up, the way out of the flange in the model; run, how long its straight part is from the flange's end there. */
  local(c, part) {
    const top = dot(c.up, part.frame.v) > 0, v = (top ? 1 : -1) * inner(part), x = endX(part, c.end, 0, v), d = c.end === 'start' ? x : part.length - x;
    if (c.meet > 0) return { kind: 'access', end: c.end, flange: top ? 'top' : 'bottom', h: c.h, r: c.r, length: Math.max(0, d) + c.run + c.r, meet: Math.max(0, d) + c.meet };
    return { kind: 'access', end: c.end, flange: top ? 'top' : 'bottom', h: c.h, r: c.r, slope: c.slope, length: Math.max(0, d) + c.run + runOut(c) };
  },
  note: (c, part) => t(c.meet > 0 ? 'moment.cut.access-back' : 'moment.cut.access', { meet: lenText(c.meet || 0), end: t('moment.end.' + c.end), flange: t('moment.flange.' + c.flange), h: lenText(c.h), l: lenText(c.length), a: lenText(c.length - (c.meet > 0 ? c.r : runOut(c))), r: lenText(c.r), slope: String(Math.round(c.slope * 10) / 10) }),
});

/** An opening of a file ({ ext, loop } in the model's mm) as an access hole of this member, or null when it is none. */
export function accessFromLoop({ ext, loop }, pr, f, voff) {
  if (pr.kind !== 'I' || Math.abs(dot(ext, f.u)) < 0.9998 || loop.length < 6) return null;
  const L = f.len, part = { profile: pr, length: L, frame: f }, v0 = inner(part), q = loop.map((w) => { const g = sub(w, f.o); return [dot(g, f.x), dot(g, f.v) - voff]; }), xs = q.map((a) => a[0]), vs = q.map((a) => a[1]);
  const start = Math.min(...xs) < 0.5, top = Math.abs(Math.max(...vs) - v0) < 0.2; if (start === Math.max(...xs) > L - 0.5 || (!top && Math.abs(Math.min(...vs) + v0) > 0.2)) return null;
  {   // the second shape: it meets the flange nearer the end than its far side
    const g = q.map(([x, v]) => [start ? x : L - x, v0 - (top ? v : -v)]), far = Math.max(...g.map((p) => p[0])), foot = Math.max(...g.filter((p) => p[1] < 0.2).map((p) => p[0])), h = Math.max(...g.map((p) => p[1]));
    if (foot > 0.5 && far - foot > 1 && g.find((p) => p[0] === far)[1] > 1) {
      const a = Math.max(...g.filter((p) => Math.abs(p[1] - h) < 0.02).map((p) => p[0])), r2 = (n) => Math.round(n * 100) / 100, c = { kind: 'access', end: start ? 'start' : 'end', flange: top ? 'top' : 'bottom', h: r2(h), length: 0, r: 0, meet: r2(foot) };
      const by = g.find((p) => p[0] > a + 0.5 && p[1] > h / 2 && p[1] < h - 0.05); if (!by) return null; const dx = by[0] - a, dy = h - by[1]; c.r = r2((dx * dx + dy * dy) / (2 * dy)); c.length = r2(a + c.r); c.slope = backSlope({ h: c.h, r: c.r, a, meet: c.meet });
      if (!(c.r > 0 && c.slope >= 5)) return null; const mine = shapeOfCut(c, part).pts;
      return q.every(([x, v]) => (start ? x < 0.5 : x > L - 0.5) || mine.some((p) => Math.hypot(p[0] - x, p[1] - v) < 0.3)) ? { ...c, slope: r2(c.slope) } : null;
    }
  }
  const l = q.map(([x, v]) => [start ? x : L - x, v0 - (top ? v : -v)]).filter(([d]) => d > 0.5).sort((a, b) => a[0] - b[0]), h = Math.max(...l.map((a) => a[1])), end = l.at(-1), bend = l.at(-2); if (l.length < 3 || Math.abs(end[1]) > 0.2) return null;
  const slope = Math.atan2(bend[1] - end[1], end[0] - bend[0]) / D, a = Math.max(...l.filter((p) => Math.abs(p[1] - h) < 0.02).map((p) => p[0])), s = slope * D;
  const r = (end[0] - a - h / Math.tan(s)) / (Math.sin(s) - (1 - Math.cos(s)) / Math.tan(s)), c = { kind: 'access', end: start ? 'start' : 'end', flange: top ? 'top' : 'bottom', h: Math.round(h * 100) / 100, length: Math.round(end[0] * 100) / 100, r: Math.round(r * 100) / 100, slope: Math.round(slope * 100) / 100 };
  if (!(c.r > 0) || !(runOut(c) < c.length)) return null;
  const mine = shapeOfCut(c, part).pts;   // every corner of the opening is one of the hole's
  return q.every(([x, v]) => (start ? x < 0.5 : x > L - 0.5) || mine.some((p) => Math.hypot(p[0] - x, p[1] - v) < 0.3)) ? c : null;
}
