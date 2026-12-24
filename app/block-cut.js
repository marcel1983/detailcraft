/* SPDX-License-Identifier: Apache-2.0 */
/**
 * block-cut.js — cuts of any shape in a member: three more kinds of part cut (part-cuts.js). No DOM. Millimeters, degrees.
 *
 *   { kind: 'block', look: 'u'|'v', turn?, side: ''|'+'|'-', depth?, pts: [[x, y, r?]], end | x, length }
 *       an outline seen along the section's u (from the side) or v (from above), y along the other axis; r: the radius of that corner.
 *       side '': through the whole section; '+' or '-': in from that side only, `depth` deep (left out: as far as the section's middle)
 *       end: it opens at that end: x is measured in from it, and it goes with that end. Without one: x is the middle of the outline from the part's
 *       start, and the outline's own x is measured from there. length: how far it goes along the part (made from pts)
 *       turn: on a round tube only, as a slot's
 *   { kind: 'plane', end, web, flange, reach }
 *       a flat cut at an end besides the end's own: its two angles from square, as an end cut's (web over 0: it takes more of the top; flange over 0: more
 *       of the +u side); reach: how far along the part it goes, at the corner it takes the most of
 *   { kind: 'bore', d, x, at, angle, offset }
 *       the round hole under a branch that sits on this tube, along the branch's axis: at: the side it is on, degrees round the section from +u toward
 *       +v (a rectangular tube: 0, 90, 180, 270); angle: between the branch as it leaves the tube and the part's x; x: where its axis meets the tube's
 *       (or passes it, `offset` to the side: along `at` turned 90 more)
 *
 * The three are one thing to all who use them: shape() gives `solid` { loop: [[x, y, bulge]], r0, r1 }, the outline pushed out past the steel wherever it
 * runs along its edge, and from where to where it goes along r. A bore has `bore` { P, A, R } besides, its true cylinder.
 *
 *   isCarve(c), carved(part)    is it one of these? has the part any?      carves(member)  has it what only file version 16 holds?
 *   blockOf(form, profile)      the cut a window's numbers make (the forms are listed there), or { error }
 *   cutFault(part)              null, or what is wrong with the part's cuts: 'off' (one takes nothing), 'end' (nothing is left of the section
 *                               somewhere), 'two' (more than one piece is left)
 *   loopOf(pts)                 the outline with its corner radii as arcs
 */
import { defineCut, sectionAt, shapeOfCut, slotsOf, cleanPartCut, axes, named } from './part-cuts.js';
import { filletLoop } from './cope.js';
import { tessellate, loopArea } from './plate.js';
import { t } from './i18n.js';
import { lenText } from './dim-style.js';

const D = Math.PI / 180, FAR = 1000, r3 = (v) => Math.round(v * 1000) / 1000 + 0, num = (v) => String(Math.round(v * 10) / 10 + 0);
export const MAX_POINTS = 40;
const KINDS = ['block', 'plane', 'bore'], ALL = ['I', 'C', 'L', 'T', 'RHS', 'CHS', 'LC', 'Z'];
export const isCarve = (c) => !!c && KINDS.includes(c.kind);
export const carved = (part) => !!part.cuts && part.cuts.length > 0 && part.cuts.some(isCarve);
/** Does a member of the model have what only file version 16 holds? */
export const carves = (m) => m.cuts?.length > 0 && m.cuts.some((c) => isCarve(c) || c.wrap || c.bevel);
/** The sections these cuts are made in. */
export const CARVE_KINDS = Object.freeze(ALL);

const halfAlong = (p, a) => (p.kind === 'CHS' ? p.D / 2 : Math.abs(a[0]) * p.width / 2 + Math.abs(a[1]) * p.depth / 2);
const axisOf = (deg) => [Math.cos(deg * D), Math.sin(deg * D)];
const reachOf = (p) => Math.hypot(p.width, p.depth);

export const loopOf = (pts) => filletLoop(pts, pts.map((q) => q[2] || 0));

/** Does an edge of the outline cross another, or run back over it? */
function crosses(l) {
  const n = l.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), on = (a, b, c) => Math.min(a[0], b[0]) <= c[0] + 1e-9 && Math.max(a[0], b[0]) >= c[0] - 1e-9 && Math.min(a[1], b[1]) <= c[1] + 1e-9 && Math.max(a[1], b[1]) >= c[1] - 1e-9;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = l[i], b = l[(i + 1) % n], c = l[j], d = l[(j + 1) % n], next = j === i + 1 || (i === 0 && j === n - 1);
    if (next) { const [p, q, s] = j === i + 1 ? [a, b, d] : [c, d, b]; if (Math.abs(side(p, q, s)) < 1e-9 && (s[0] - q[0]) * (p[0] - q[0]) + (s[1] - q[1]) * (p[1] - q[1]) > 0) return true; continue; }
    const s1 = side(a, b, c), s2 = side(a, b, d), s3 = side(c, d, a), s4 = side(c, d, b);
    if (s1 * s2 < 0 && s3 * s4 < 0) return true;
    if ((s1 === 0 && on(a, b, c)) || (s2 === 0 && on(a, b, d)) || (s3 === 0 && on(c, d, a)) || (s4 === 0 && on(c, d, b))) return true;
  }
  return false;
}
/** The points of an outline, checked: counterclockwise, none twice, none in line with its neighbors, from the first of them along the part. Null: it is no outline. */
function cleanPts(raw) {
  if (!Array.isArray(raw) || raw.length < 3 || raw.length > MAX_POINTS) return null;
  let l = [];
  for (const q of raw) {
    if (!Array.isArray(q)) return null;
    const x = Number(q[0]), y = Number(q[1]), r = Number(q[2] || 0);
    if (!(Math.abs(x) <= 1e6) || !(Math.abs(y) <= 5000) || !(r >= 0 && r <= 1000)) return null;
    l.push(r > 0 ? [r3(x), r3(y), r3(r)] : [r3(x), r3(y)]);
  }
  l = l.filter((q, i) => { const n = l[(i + 1) % l.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 0.05; });
  l = l.filter((b, i) => { const a = l[(i + l.length - 1) % l.length], c = l[(i + 1) % l.length], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); return Math.abs(k) > 1e-3 * Math.hypot(c[0] - a[0], c[1] - a[1]) || (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0; });
  if (l.length < 3 || crosses(l)) return null;
  if (loopArea(l) < 0) l.reverse();
  if (loopArea(l) < 1) return null;
  // a radius has room on both sides of its corner: what two corners need of the edge between them is no more than it has
  const n = l.length, need = l.map((b, i) => { if (!b[2]) return 0; const a = l[(i + n - 1) % n], c = l[(i + 1) % n], u = Math.atan2(b[1] - a[1], b[0] - a[0]), w = Math.atan2(c[1] - b[1], c[0] - b[0]); let k = Math.abs(w - u); if (k > Math.PI) k = 2 * Math.PI - k; return b[2] * Math.tan(k / 2); });
  if (l.some((b, i) => { const c = l[(i + 1) % n]; return need[i] + need[(i + 1) % n] > Math.hypot(c[0] - b[0], c[1] - b[1]) + 0.01; })) return null;
  return first(l);
}
/** The outline from its lowest x (and there its lowest y) on: one way only to write it. */
const first = (l) => { let k = 0; l.forEach((q, i) => { if (q[0] < l[k][0] - 0.02 || (q[0] < l[k][0] + 0.02 && q[1] < l[k][1])) k = i; }); return [...l.slice(k), ...l.slice(0, k)]; };

/** The outline where it is on the part: [x from the part's start, y, r]. */
const placed = (c, L) => (c.end === 'start' ? c.pts : c.end === 'end' ? c.pts.map(([x, ...q]) => [L - x, ...q]).reverse() : c.pts.map(([x, ...q]) => [c.x + x, ...q]));
/** The loop pushed out past the steel where it runs along the part's open end (x = out) or along the section's edge (|y| = half). */
function pushed(l, { out = null, dir = 0, half }) {
  const n = l.length, res = [];
  l.forEach((a, i) => {
    const b = l[(i + 1) % n]; res.push(a);
    if (a[2]) return;
    if (dir && (a[0] - out) * dir < 0.01 && (b[0] - out) * dir < 0.01) res.push([a[0] - dir * FAR, a[1]], [b[0] - dir * FAR, b[1]]);
    else for (const s of [1, -1]) if (a[1] * s > half - 0.01 && b[1] * s > half - 0.01) res.push([a[0], a[1] + s * FAR], [b[0], b[1] + s * FAR]);
  });
  return res;
}
/** What a block outline takes away, as prisms between the places where its edges change: [{ x0, x1, at, stops }]. */
function strips(pts, lo, hi) {
  const xs = [...new Set(pts.map((q) => r3(q[0])))].sort((a, b) => a - b), rows = [];
  for (let i = 1; i < xs.length; i++) {
    const x0 = xs[i - 1], x1 = xs[i], m = (x0 + x1) / 2, on = [];
    if (x1 - x0 < 0.002) continue;
    pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length]; if ((a[0] > m) === (b[0] > m)) return; const y = (x) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); on.push({ y0: y(x0), y1: y(x1), m: y(m) }); });
    on.sort((a, b) => a.m - b.m);
    for (let k = 0; k + 1 < on.length; k += 2) rows.push({ x0, x1, a: [on[k].y0, on[k + 1].y0], b: [on[k].y1, on[k + 1].y1], next: null, used: false });
  }
  for (const s of rows) s.next = rows.find((q) => Math.abs(q.x0 - s.x1) < 0.003 && [0, 1].every((k) => Math.abs(q.a[k] - s.b[k]) < 0.01)) || null;
  const out = [], heads = rows.filter((s) => !rows.some((q) => q.next === s));
  for (const h of heads) {
    const run = []; for (let s = h; s && !s.used; s = s.next) { s.used = true; run.push(s); }
    const x0 = Math.max(lo, run[0].x0), x1 = Math.min(hi, run.at(-1).x1);
    if (!(x1 - x0 > 0.01)) continue;
    const at = (x) => { const s = run.find((q) => x <= q.x1) || run.at(-1), k = Math.max(0, Math.min(1, (x - s.x0) / (s.x1 - s.x0))); return [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k]; };
    out.push({ x0, x1, at, stops: run.slice(1).map((s) => s.x0).filter((x) => x > x0 && x < x1), slides: run.some((s) => Math.abs(s.a[0] - s.b[0]) > 1e-6 || Math.abs(s.a[1] - s.b[1]) > 1e-6) });
  }
  return out;
}
const boxOf = (l) => [Math.min(...l.map((q) => q[0])), Math.min(...l.map((q) => q[1])), Math.max(...l.map((q) => q[0])), Math.max(...l.map((q) => q[1]))];

/** How deep a cut goes along r in this section. */
function deep(c, p, r) {
  const R = reachOf(p), h = halfAlong(p, r);
  if (!c.side) return [-R, R];
  const in0 = c.depth > 0 ? h - c.depth : 0;
  return c.side === '+' ? [in0, R] : [-R, -in0];
}
/** The outline of one of the three on this part, and how far it goes along r. */
function outlineOn(c, part) {
  const L = part.length, p = part.profile;
  if (c.kind === 'block') { const a = axes(c.look, c.turn), [r0, r1] = deep(c, p, a.r), pts = placed(c, L); return { ...a, pts, r0, r1, half: halfAlong(p, a.q), loop: loopOf(pts) }; }
  if (c.kind === 'plane') {
    const ku = Math.tan(c.flange * D), kv = Math.tan(c.web * D), k = Math.hypot(ku, kv), q = k > 1e-9 ? [ku / k, kv / k] : [0, 1], r = [q[1], -q[0]], R = reachOf(p), most = p.kind === 'CHS' ? k * p.D / 2 : Math.abs(ku) * p.width / 2 + Math.abs(kv) * p.depth / 2, c0 = c.reach - most, y0 = k > 1e-9 ? -c0 / k : -R;
    const pts = y0 > -R ? [[0, y0], [c0 + k * R, R], [0, R]] : [[0, -R], [c0 - k * R, -R], [c0 + k * R, R], [0, R]], on = c.end === 'start' ? pts : pts.map(([x, y]) => [L - x, y]).reverse();
    return { r, q, pts: loopArea(on) < 0 ? [...on].reverse() : on, r0: -R, r1: R, half: R, loop: on };
  }
  return boreOn(c, part);
}
/** A bore: its outline as it is seen square to the tube's axis, at the wall's middle; `outer`: at the outside. */
function boreOn(c, part) {
  const p = part.profile, a = c.at * D, r = [r9(Math.cos(a)), r9(Math.sin(a))], q = [-r[1], r[0]], th = c.angle * D, R = c.d / 2, n = 48, round = p.kind === 'CHS', h = halfAlong(p, r), wall = p.t;
  const at = (back) => Array.from({ length: n }, (_, i) => { const f = 2 * Math.PI * i / n, y = c.offset + R * Math.sin(f), k = round ? Math.sqrt(Math.max(0, (h - back) ** 2 - y * y)) : h - back; return [c.x + (k * Math.cos(th) + R * Math.cos(f)) / Math.sin(th), y]; });
  return { r, q, pts: at(wall / 2), outer: at(0), r0: 0, r1: reachOf(p), half: halfAlong(p, q), loop: at(wall / 2), bore: { P: [c.x, c.offset * q[0], c.offset * q[1]], A: [Math.cos(th), Math.sin(th) * r[0], Math.sin(th) * r[1]], R } };
}
const r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;

const prisms = (c, part) => { const S = outlineOn(c, part), fine = S.bore || c.kind === 'plane' ? S.pts : tessellate(S.loop, 15); return strips(fine, 0, part.length).map((s) => ({ ...s, r: S.r, q: S.q, r0: S.r0, r1: S.r1 })); };
function shape(c, part) {
  const S = outlineOn(c, part), l = S.bore ? S.outer : tessellate(S.loop, 15), [x0, y0, x1, y1] = boxOf(l), L = part.length, open = c.end || null;
  return { r: S.r, q: S.q, sides: S.r0 < 0 && S.r1 > 0 ? [1, -1] : S.r1 > 0 ? [1] : [-1], x0: Math.max(0, x0), x1: Math.min(L, x1), y: (y0 + y1) / 2, width: y1 - y0, round: 0, open, pts: l, corners: S.bore ? [] : S.pts,
    solid: { loop: S.bore || c.kind === 'plane' ? pushed(S.loop, { out: open === 'end' ? L : 0, dir: open ? (open === 'start' ? 1 : -1) : 0, half: Infinity }) : pushed(S.loop, { out: open === 'end' ? L : 0, dir: open ? (open === 'start' ? 1 : -1) : 0, half: S.half }), r0: S.r0, r1: S.r1 }, ...(S.bore ? { bore: S.bore, outer: S.outer } : {}) };
}
/**
 * What a cut takes of a round tube's outside, unrolled: loops of [x, angle], the angle 0 at the front (−u) and growing toward +v, never with a jump.
 * An edge is followed in steps short enough for a full-size template.
 */
export function tubePatches(c, part) {
  const S = outlineOn(c, part), R = part.profile.D / 2, D2 = Math.PI / 90, near = (a, to) => a - 2 * Math.PI * Math.round((a - to) / 2 / Math.PI), out = [];
  const ang = (g, y) => { const k = g * Math.sqrt(Math.max(0, R * R - y * y)); return Math.atan2(S.r[1] * k + S.q[1] * y, -(S.r[0] * k + S.q[0] * y)); };
  const lay = (g, l) => { const mid = ang(g, 0), pts = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], f = (y) => Math.asin(Math.max(-1, Math.min(1, y / R))), n = Math.max(1, Math.ceil(Math.abs(f(b[1]) - f(a[1])) / D2)); for (let k = 0; k < n; k++) { const y = k ? R * Math.sin(f(a[1]) + (f(b[1]) - f(a[1])) * k / n) : a[1], m = Math.abs(b[1] - a[1]) > 1e-9 ? (y - a[1]) / (b[1] - a[1]) : 0; pts.push([a[0] + (b[0] - a[0]) * m, near(ang(g, y), mid)]); } }); out.push(pts); };
  if (S.bore) { if (S.outer.every((q) => Math.abs(q[1]) < R)) lay(1, S.outer); return out; }
  const list = prisms(c, part), whole = tessellate(S.loop, 5), stop = (r) => (Math.abs(r) < R ? [Math.sqrt(R * R - r * r), -Math.sqrt(R * R - r * r)] : []), ys = [...new Set([-R, ...stop(S.r0), ...stop(S.r1), R])].sort((a, b) => a - b);
  for (const g of [1, -1]) for (let i = 1; i < ys.length; i++) {
    const [ya, yb] = [ys[i - 1], ys[i]], k = g * Math.sqrt(Math.max(0, R * R - ((ya + yb) / 2) ** 2)); if (yb - ya < 1e-6 || k < S.r0 || k > S.r1) continue;
    if (c.kind === 'block' && !c.end && whole.every((q) => q[1] >= ya && q[1] <= yb)) { lay(g, whole); continue; }
    for (const P of list) {   // from place to place along the part, between the band's edges
      const L = part.length, xs = [P.x0, ...(P.stops || []), P.x1], lo = [], hi = [];
      for (let j = 0; j < xs.length; j++) { const [a, b] = P.at(xs[j]); lo.push([xs[j], a]); hi.push([xs[j], b]); }
      for (const l of clampBand(lo, hi, ya, yb)) lay(g, l.flatMap((a, i) => { const b = l[(i + 1) % l.length], out = a[0] < 0.001 && b[0] < 0.001 ? -50 : a[0] > L - 0.001 && b[0] > L - 0.001 ? L + 50 : null; return out === null ? [a] : [a, [out, a[1]], [out, b[1]]]; }));   // past the part's own end
    }
  }
  return out;
}
/** Between two lines over the same places (lo under hi), what lies in ya ≤ y ≤ yb: loops, from piece to piece where it comes and goes. */
function clampBand(lo, hi, ya, yb) {
  const xs = new Set(lo.map((q) => q[0])), val = (l, x) => { let i = l.findIndex((q) => q[0] >= x); if (i <= 0) i = i < 0 ? l.length - 1 : 1; const [a, b] = [l[i - 1], l[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); };
  for (const l of [lo, hi]) for (let i = 1; i < l.length; i++) for (const y of [ya, yb]) { const [a, b] = [l[i - 1], l[i]]; if ((a[1] - y) * (b[1] - y) < 0) xs.add(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
  const at = [...xs].sort((a, b) => a - b), out = []; let run = null;
  const end = () => { if (run) { const up = [...run.hi].reverse(), l = [...run.lo, ...up].filter((q, i, all) => { const n = all[(i + 1) % all.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 1e-6; }); if (l.length > 2) out.push(l); } run = null; };
  for (let i = 1; i < at.length; i++) {
    const m = (at[i - 1] + at[i]) / 2, a = Math.max(ya, val(lo, m)), b = Math.min(yb, val(hi, m)); if (b - a < 1e-6) { end(); continue; }
    const c = (x) => [Math.max(ya, Math.min(yb, val(lo, x))), Math.max(ya, Math.min(yb, val(hi, x)))];
    if (!run) { const [p, q] = c(at[i - 1]); run = { lo: [[at[i - 1], p]], hi: [[at[i - 1], q]] }; }
    const [p, q] = c(at[i]); run.lo.push([at[i], p]); run.hi.push([at[i], q]);
  }
  end(); return out;
}
const inRange = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const swap = (end, rev) => (rev ? (end === 'start' ? 'end' : 'start') : end);
const flip = (p, fu, fv) => [fu ? -p[0] : p[0], fv ? -p[1] : p[1]];

defineCut('block', {
  on: ALL, refusal: 'block.nc.plain',
  clean(c) {
    let pts = cleanPts(c.pts), turn = r3(Number(c.turn) || 0); const depth = Number(c.depth || 0), side = c.side || '';
    if (!pts || !['u', 'v'].includes(c.look) || !['', '+', '-'].includes(side) || !inRange(depth, 0, 5000) || !inRange(turn, 0, 179.999)) return null;
    const head = { kind: 'block', look: c.look, ...(turn > 0 ? { turn } : {}), side, ...(side && depth > 0 ? { depth: r3(depth) } : {}) };
    if (c.end !== undefined && c.end !== null && c.end !== '') {
      if (!['start', 'end'].includes(c.end)) return null;
      const lo = Math.min(...pts.map((q) => q[0])), hi = Math.max(...pts.map((q) => q[0]));
      if (Math.abs(lo) > 0.011 || !(hi > 0.5 && hi <= 1e5)) return null;   // it opens at the end
      pts = first(pts.map(([x, ...q]) => [Math.abs(x) < 0.011 ? 0 : x, ...q]));
      return { ...head, pts, end: c.end, length: r3(hi) };
    }
    const x = Number(c.x), lo = Math.min(...pts.map((q) => q[0])), hi = Math.max(...pts.map((q) => q[0])), mid = r3((lo + hi) / 2);
    if (!inRange(x, -1e6, 1e6) || hi - lo > 1e5) return null;
    return { ...head, pts: mid ? pts.map(([a, ...q]) => [r3(a - mid), ...q]) : pts, x: r3(x + mid), length: r3(hi - lo) };
  },
  prisms, shape,
  turned(c, { L, rev, fu, fv, swap: legs }) {   // swap: an equal angle's legs trade places
    const a = axes(c.look, c.turn), way = (d) => flip(legs ? [d[1], d[0]] : d, fu, fv), n = named(way(a.r), way(a.q)), { turn: _t, ...rest } = c, mirror = !c.end && rev;
    const pts = c.pts.map(([x, y, ...q]) => [mirror ? r3(-x) : x, r3(n.qs * y), ...q]);
    return { ...rest, look: n.plane, ...(n.turn ? { turn: n.turn } : {}), side: c.side && n.rs < 0 ? (c.side === '+' ? '-' : '+') : c.side, pts, ...(c.end ? { end: swap(c.end, rev) } : { x: rev ? r3(L - c.x) : c.x }) };
  },
  form(c, near) { const pts = first(c.pts.map((q) => [near(q[0]), near(q[1]), ...(q[2] ? [near(q[2])] : [])])); return [c.end || near(c.x), c.look, near(c.turn || 0, 0.1), c.side, near(c.depth || 0), pts.map((q) => q.join(':')).join(' ')]; },
  note(c, part, before = 0) {
    const S = outlineOn(c, part), b = boxOf(S.pts), at = (q) => '(' + lenText(q[0]) + ', ' + lenText(q[1] + S.half) + (q[2] ? ', R' + lenText(q[2]) : '') + ')';   // heights from the section's lower edge, as a sheet reads them
    const where = t('block.look.' + (c.turn ? 'turned' : c.look), { a: num(c.turn || 0) }) + (c.side ? ', ' + t(c.depth > 0 ? 'block.side.deep' : 'block.side.half', { side: t('block.side.' + (c.look === 'u' ? 'u' : 'v') + c.side), depth: lenText(c.depth || 0) }) : '');
    const n = S.pts.length, end = c.end ? t('shopdwg.end.' + c.end) : '';
    if (n === 4 && S.pts.every((q, i) => { const s = S.pts[(i + 1) % 4]; return Math.abs(q[0] - s[0]) < 0.01 || Math.abs(q[1] - s[1]) < 0.01; })) {
      const r = Math.max(...S.pts.map((q) => q[2] || 0)), size = { length: lenText(b[2] - b[0]), width: lenText(b[3] - b[1]), r: r ? ' R' + lenText(r) : '', where, end, x: lenText(before + b[0]), y: lenText(b[1] + S.half) };
      return t(c.end ? 'block.note.notch' : 'block.note.opening', size);
    }
    return t(c.end ? 'block.note.end' : 'block.note.shape', { end, where, pts: first(S.pts).map(at).join(' ') });
  },
});

defineCut('plane', {
  on: ALL, refusal: 'block.nc.plain',
  clean(c) {
    const web = Number(c.web || 0), flange = Number(c.flange || 0), reach = Number(c.reach);
    if (!['start', 'end'].includes(c.end) || !inRange(web, -88, 88) || !inRange(flange, -88, 88) || !inRange(reach, 0.5, 1e5) || Math.max(Math.abs(web), Math.abs(flange)) < 0.5) return null;
    return { kind: 'plane', end: c.end, web: r3(web), flange: r3(flange), reach: r3(reach), length: r3(reach) };
  },
  prisms, shape,
  turned(c, { rev, fu, fv, swap: legs }) { const [web, flange] = legs ? [c.flange, c.web] : [c.web, c.flange]; return { ...c, end: swap(c.end, rev), web: (fv ? -web : web) + 0, flange: (fu ? -flange : flange) + 0 }; },
  form: (c, near) => [c.end, near(c.web, 0.1), near(c.flange, 0.1), near(c.reach)],
  note: (c) => t('block.note.plane', { end: t('shopdwg.end.' + c.end), web: num(c.web), flange: num(c.flange), reach: lenText(c.reach) }),
});

defineCut('bore', {
  on: ['CHS', 'RHS'], refusal: 'block.nc.plain',
  clean(c) {
    const d = Number(c.d), x = Number(c.x), at = r3(((Number(c.at) % 360) + 360) % 360), angle = Number(c.angle ?? 90), offset = Number(c.offset || 0);
    if (!inRange(d, 5, 5000) || !inRange(x, -1e6, 1e6) || !Number.isFinite(at) || !inRange(angle, 20, 160) || !inRange(offset, -2500, 2500)) return null;
    return { kind: 'bore', d: r3(d), x: r3(x), at: at === 360 ? 0 : at, angle: r3(angle), offset: r3(offset), length: r3(d / Math.sin(angle * D)) };
  },
  fits: (c, p) => (p.kind === 'CHS' ? Math.abs(c.offset) + c.d / 2 <= p.D / 2 - p.t - 0.5 : c.at % 90 === 0 && Math.abs(c.offset) + c.d / 2 <= (c.at % 180 ? p.b : p.h) / 2 - Math.max(p.ro || 0, p.t) + 0.01),
  prisms, shape,
  turned(c, { L, rev, fu, fv }) {
    let at = c.at, offset = c.offset; if (fu) { at = 180 - at; offset = -offset; } if (fv) { at = -at; offset = -offset; }
    return { ...c, at: r3(((at % 360) + 360) % 360), offset: offset + 0, x: rev ? r3(L - c.x) : c.x, angle: rev ? r3(180 - c.angle) : c.angle };
  },
  form: (c, near) => [near(c.d), near(c.x), near(c.at, 0.1), near(c.angle, 0.1), near(c.offset)],
  /** x is where the branch's axis meets the tube's: a shop marks the hole on the outside of the wall, where a leaning branch has its middle elsewhere. */
  note(c, part, before = 0) {
    const p = part.profile, flat = p.kind === 'RHS', h = flat ? halfAlong(p, axisOf(c.at)) : Math.sqrt(Math.max(0, (p.D / 2) ** 2 - c.offset ** 2)), at = (deg) => t('block.side.' + ['u+', 'v+', 'u-', 'v-'][Math.round(deg / 90) % 4]);
    const off = Math.abs(c.offset) > 0.05 ? ' ' + (flat ? t('block.note.bore-off', { off: lenText(Math.abs(c.offset)), side: at(c.at + (c.offset > 0 ? 90 : 270)) }) : t('slot.off', { off: lenText(Math.abs(c.offset)) })) : '', say = { d: num(c.d), x: lenText(before + c.x + h / Math.tan(c.angle * D)), angle: num(c.angle), off };
    return flat ? t('block.note.bore-wall', { ...say, side: at(c.at) }) : t('block.note.bore', { ...say, at: num(c.at) });
  },
});

const area = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const steel = (groups) => groups.reduce((s, g) => s + g.reduce((a, l) => a + area(l), 0), 0);
const FAULT = new WeakMap();
/** What is wrong with the cuts of these kinds in a part. The answer is kept with the part. */
export function cutFault(part, pieces) {
  if (FAULT.has(part)) return FAULT.get(part);
  const list = slotsOf(part), whole = steel([part.profile.loops.map((l, k) => ((area(l) > 0) === (k === 0) ? l : [...l].reverse()))]); let bad = null;
  const xs = [...new Set(list.flatMap((c) => { const s = shapeOfCut(c, part); return [s.x0 + 0.05, (s.x0 + s.x1) / 2, s.x1 - 0.05, ...(s.pts || []).map((q) => q[0] + 0.05), ...(s.pts || []).map((q) => q[0] - 0.05)]; }))].filter((x) => x > 0 && x < part.length).sort((a, b) => a - b);
  for (const c of list.filter(isCarve)) { const alone = { ...part, cuts: [c] }, s = shapeOfCut(c, part), at = [0.02, 0.2, 0.5, 0.8, 0.98].map((k) => s.x0 + (s.x1 - s.x0) * k); if (!(s.x1 > s.x0) || at.every((x) => steel(sectionAt(alone, x)) > whole - 0.01)) bad ||= 'off'; }
  if (!bad && xs.some((x) => steel(sectionAt(part, x)) < 0.02 * whole)) bad = 'end';
  if (!bad && pieces) { const n = pieces(part); if (n > 1) bad = 'two'; }
  FAULT.set(part, bad);
  return bad;
}

/**
 * The cut that a window's numbers make in a section { width, depth, kind }: { cut } or { error: a key of block.err.* }. y is typed from the lower edge (seen
 * from the side) or from the edge at −u (seen from above), as a drawing is read; the cut keeps it from the middle.
 *   form 'notch'    end, look, edge ('high'|'low'), length, depth, depthIn (at the inside corner), r, side, deep
 *        'skewed'   end, look, long, short (how far it goes at the two edges of the face: high, low), side, deep
 *        'corner'   end, look, edge, along, across, side, deep
 *        'opening'  look, x, y (its middle), length, width, r, side, deep
 *        'outline'  look, end or none, pts [[x, y, r]], side, deep
 *        'plane'    end, web, flange, reach
 */
export function blockOf(f, p) {
  if (f.form === 'plane') { const cut = { kind: 'plane', end: f.end, web: f.web, flange: f.flange, reach: f.reach }; return done(cut); }
  const H = (f.look === 'u' ? p.depth : p.width) / 2, base = { kind: 'block', look: f.look, side: f.side || '', depth: f.deep || 0 }, hi = f.edge !== 'low', y = (d) => (hi ? H - d : d - H), at = (l) => (hi ? l : l.map(([x, v, ...q]) => [x, v, ...q]).reverse());
  if (f.form === 'notch') { const din = f.depthIn > 0 ? f.depthIn : f.depth; if (!(f.length > 0) || !(f.depth > 0)) return { error: 'size' }; if (Math.max(din, f.depth) >= 2 * H - 0.5 && !f.side) return { error: 'whole' }; return done({ ...base, end: f.end, pts: at([[0, y(f.depth)], [f.length, y(din), ...(f.r > 0 ? [f.r] : [])], [f.length, y(0)], [0, y(0)]]) }); }
  if (f.form === 'skewed') { if (!(f.long >= 0) || !(f.short >= 0) || !(Math.max(f.long, f.short) > 0)) return { error: 'size' }; if (!f.side) return { error: 'side' }; return done({ ...base, end: f.end, pts: [[0, -H], [f.short, -H], [f.long, H], [0, H]] }); }
  if (f.form === 'corner') { if (!(f.along > 0) || !(f.across > 0)) return { error: 'size' }; return done({ ...base, end: f.end, pts: at([[0, y(f.across)], [f.along, y(0)], [0, y(0)]]) }); }
  if (f.form === 'opening') { if (!(f.length > 0) || !(f.width > 0)) return { error: 'size' }; const r = f.r > 0 ? [f.r] : [], a = f.length / 2, b = f.width / 2, m = f.y - H; return done({ ...base, x: f.x, pts: [[-a, m - b, ...r], [a, m - b, ...r], [a, m + b, ...r], [-a, m + b, ...r]] }); }
  if (f.form === 'outline') return done({ ...base, ...(f.end ? { end: f.end } : { x: 0 }), pts: (f.pts || []).map(([x, v, ...q]) => [x, v - H, ...q]) });
  return { error: 'size' };
}
function done(cut) { const c = cleanPartCut(cut); return c ? { cut: c } : { error: cut.kind === 'plane' ? 'plane' : 'outline' }; }
