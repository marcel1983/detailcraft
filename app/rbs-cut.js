/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rbs-cut.js — the radius cut of a reduced beam section: one tip of one flange of an I section, cut back along an arc. A part cut (part-cuts.js). No DOM. mm.
 *
 *   { kind: 'rbs', end: 'start'|'end', flange: 'top'|'bottom', side: 1|-1, x, b, c }
 *     side  the tip at +u or −u      x  from the part's farthest point at that end to where the cut begins
 *     b     how long it is           c  how deep it is at its middle
 *
 * The arc's radius is (4 c² + b²) / (8 c), AISC 358-22 5.8. A whole reduced section is four of these: both tips of both flanges. The 3D view, the
 * weights, the drawings and IFC take the arc as STEPS straight pieces; STEP and NC files have the arc itself.
 */
import { dot, sub } from './geom.js';
import { defineCut, slotsOf } from './part-cuts.js';
import { t } from './i18n.js';
import { lenText } from './dim-style.js';

const STEPS = 16, OVER = 2, r3 = (v) => Math.round(v * 1000) / 1000 + 0;   // OVER: how far past the tip the tool goes
export const rbsRadius = ({ b, c }) => (4 * c * c + b * b) / (8 * c);
/** How deep the cut is s from its beginning. */
export function rbsDepth({ b, c }, s) { const R = rbsRadius({ b, c }), d = s - b / 2; return Math.max(0, Math.sqrt(Math.max(0, R * R - d * d)) - (R - c)); }
/** The arc as a bulge (plate.js): tan of a quarter of its angle. */
export const rbsBulge = ({ b, c }) => 2 * c / b;
const places = (c) => Array.from({ length: STEPS + 1 }, (_, i) => c.b * i / STEPS);

defineCut('rbs', {
  on: ['I'], refusal: 'moment.nc.rbs',
  clean(c) {
    const [x, b, d] = ['x', 'b', 'c'].map((k) => Number(c[k])), side = Number(c.side);
    if (!['start', 'end'].includes(c.end) || !['top', 'bottom'].includes(c.flange) || ![1, -1].includes(side) || ![x, b, d].every(Number.isFinite) || x < 0 || x > 5000 || b < 10 || b > 5000 || d < 1 || d > b / 2 || d > 500) return null;
    return { kind: 'rbs', end: c.end, flange: c.flange, side, x: r3(x), b: r3(b), c: r3(d) };
  },
  prisms(c, part) {
    const L = part.length, half = part.profile.bf / 2, from = c.end === 'start' ? (s) => s : (s) => L - s, R = part.profile.depth + part.profile.width, up = c.flange === 'top', v = part.profile.d / 2 - part.profile.tf - (part.profile.r || 0);
    if (c.x + c.b > L || 2 * c.c > half * 2 - part.profile.tw) return [];   // it does not fit: nothing is cut, and the connection says so
    const at = (x) => { const e = half - rbsDepth(c, from(x) - c.x); return c.side > 0 ? [e, half + OVER] : [-half - OVER, -e]; };
    return [{ x0: Math.min(from(c.x), from(c.x + c.b)), x1: Math.max(from(c.x), from(c.x + c.b)), r: [0, 1], q: [1, 0], r0: up ? v : -R, r1: up ? R : -v, at, stops: places(c).slice(1, -1).map((s) => from(c.x + s)) }];
  },
  shape(c, part) {
    const L = part.length, half = part.profile.bf / 2, s = c.end === 'start', x0 = s ? c.x : L - c.x - c.b, x1 = x0 + c.b, sg = c.side, arc = places(c).map((d) => [x0 + d, sg * (half - rbsDepth(c, d))]);
    const out = sg * (half + OVER), pts = sg > 0 ? [...arc, [x1, out], [x0, out]] : [[x0, out], [x1, out], ...[...arc].reverse()];
    // loop: the same with the arc itself, the way STEP and NC files have it
    const loop = sg > 0 ? [[x0, half, rbsBulge(c)], [x1, half], [x1, out], [x0, out]] : [[x0, out], [x1, out], [x1, -half, rbsBulge(c)], [x0, -half]];
    return { r: [0, 1], q: [1, 0], sides: [c.flange === 'top' ? 1 : -1], x0, x1, y: sg * (half - c.c / 2), width: c.c, round: 0, open: null, tip: sg, arc, pts, loop };
  },
  turned: (c, { rev, fu, fv }) => ({ ...c, end: rev ? (c.end === 'start' ? 'end' : 'start') : c.end, side: fu ? -c.side : c.side, flange: fv ? (c.flange === 'top' ? 'bottom' : 'top') : c.flange }),
  form: (c, near) => [c.end, c.flange, c.side, near(c.x), near(c.b), near(c.c)],
  /** From a connection: up, out and at in the model: out of the flange, toward the tip, and the point of the part's line where the cut begins. */
  local(c, part) {
    const f = part.frame, d = dot(sub(c.at, f.o), f.x);
    return { kind: 'rbs', end: c.end, flange: dot(c.up, f.v) > 0 ? 'top' : 'bottom', side: dot(c.out, f.u) > 0 ? 1 : -1, x: c.end === 'start' ? d : part.length - d, b: c.b, c: c.c };
  },
  // the four are one thing to the shop: said once for an end when they are alike
  note(c, part) {
    const all = slotsOf(part).filter((q) => q.kind === 'rbs' && q.end === c.end), alike = all.length === 4 && all.every((q) => Math.abs(q.x - c.x) + Math.abs(q.b - c.b) + Math.abs(q.c - c.c) < 0.05);
    if (alike && all[0] !== c && JSON.stringify(all[0]) !== JSON.stringify(c)) return '';
    return t(alike ? 'moment.cut.rbs' : 'moment.cut.rbs-one', { end: t('moment.end.' + c.end), flange: t('moment.flange.' + c.flange), a: lenText(c.x), b: lenText(c.b), c: lenText(c.c), r: lenText(rbsRadius(c)) });
  },
});

/** An opening of a file ({ ext, loop, depth } in the model's mm) as a radius cut of this member, or null when it is none. */
export function rbsFromLoop({ ext, loop, depth }, pr, f, voff) {
  if (pr.kind !== 'I' || Math.abs(dot(ext, f.v)) < 0.9998 || loop.length < STEPS || !(depth > 0)) return null;
  const q = loop.map((w) => { const g = sub(w, f.o); return [dot(g, f.x), dot(g, f.u), dot(g, f.v) - voff]; }), us = q.map((p) => p[1]), side = us.reduce((s, u) => s + u, 0) > 0 ? 1 : -1, half = pr.bf / 2;
  if (Math.min(...us.map((u) => u * side)) <= pr.tw / 2 || Math.abs(Math.max(...us.map((u) => u * side)) - half - OVER) > 0.2) return null;
  const xs = q.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), end = x0 < f.len - x1 ? 'start' : 'end', mid = q[0][2] + dot(ext, f.v) * depth / 2, r2 = (v) => Math.round(v * 100) / 100;
  const c = { kind: 'rbs', end, flange: mid > 0 ? 'top' : 'bottom', side, x: r2(end === 'start' ? x0 : f.len - x1), b: r2(x1 - x0), c: r2(half - Math.min(...us.map((u) => u * side))) };
  if (!(c.b > 0) || !(c.c > 0) || c.x < 0) return null;
  return q.every(([x, u]) => { const d = half - u * side; return d < -OVER + 0.2 || Math.abs(d - rbsDepth(c, x - x0)) < 0.2; }) ? c : null;
}
