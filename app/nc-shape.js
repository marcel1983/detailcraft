/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-shape.js — the outlines of a part's faces for its NC file, with what nc1.js alone does not write: slots in a rectangular tube's walls, weld
 * access holes, ends cut at an angle on any section, and bevels at the ends for groove welds. No DOM. Millimeters.
 *
 * DSTV NC, 7th edition 1998: every face of a section is a "plate" with its own outline, on the outside of the steel (p. 13); the faces' axes are those
 * of nc1.js. The angles of an end cut go in the header "in any case" (p. 9). A bevel's angle and the size left square go after the radius of the first
 * point of its edge (p. 14). The smallest x is 0 (p. 7): where the end's farthest corner of the section's box has no steel (an angle, a tee), x is
 * counted from the first steel and the length is the steel's own.
 *
 *   shapeOf(part, opt) → { contours, skew, x0, length, bevels: how many edges have one }, or { why: text }.
 *       opt.bevels: write the bevels of the ends; opt.move: an I-shape's x from its first steel too (one that had a file before keeps it as it was). x0: how much was taken off every x (holes and marks have to follow: shiftX)
 *   skewOf(part)  the header's four angles for any section       endPrep(part, end, inward) the values of an end's bevel, or null
 *   settle(pts)   a loop without points on top of each other
 */
import { t } from './i18n.js';
import { endX, clipLoopV } from './geom.js';
import { copedOutline, filletLoop, pastCope, copeIn, copeDepthAt, COPE_KINDS } from './cope.js';
import { slotsOf, shapeOfCut } from './part-cuts.js';
import { ncPrepValues } from './prep.js';
import { runOut } from './access-hole.js';
import { isCarve, cutFault } from './block-cut.js';   // cuts of any shape
import { carveWall } from './nc-carve.js';
import { cutTool, partSolid } from './step-part.js';
import { rbsBulge } from './rbs-cut.js';
import { inPolygon, tessellate, reverseLoop } from './plate.js';

const no = (key, part, more = {}) => ({ key, why: t('nc.why.' + key, { profile: part.profileName, ...more }) });
const ENDS = ['start', 'end'];
const DEG = 180 / Math.PI;

/** Which way y runs on the front face and on the bottom one, in the section's (u, v). */
const RUNS = { I: [[0, 1], [-1, 0]], RHS: [[0, 1], [-1, 0]], CHS: [[0, 1], [-1, 0]], C: [[0, -1], [1, 0]], LC: [[0, -1], [1, 0]], Z: [[0, -1], [1, 0]], L: [[1, 0], [0, 1]], T: [[-1, 0], [0, -1]], PL: [[1, 0], [0, 1]] };
export function skewOf(part) {
  const [web, flange] = RUNS[part.profile.kind], c = part.endCuts || {};
  const ang = (e, [u, v]) => (!c[e] || c[e].saddle ? 0 : -Math.atan(c[e].ku * u + c[e].kv * v) * DEG + 0);
  return [ang('start', web), ang('end', web), ang('start', flange), ang('end', flange)];
}

/** The faces of a section: [{ face, w, at(y) → [u, v] on the outside, side, t, web, turned }]; web: its outline has the copes' notches; turned: y runs down. */
export function facesOf(p) {
  const d = p.d, w = p.bf;
  switch (p.kind) {
    case 'I': return [{ face: 'v', w: d, web: true, at: (y) => [0, y - d / 2] }, { face: 'o', w, side: 'top', t: p.tf, at: (y) => [w / 2 - y, d / 2] }, { face: 'u', w, side: 'bottom', t: p.tf, at: (y) => [w / 2 - y, -d / 2] }];
    case 'RHS': return [{ face: 'v', w: p.h, web: true, at: (y) => [-p.b / 2, y - p.h / 2] }, { face: 'h', w: p.h, web: true, at: (y) => [p.b / 2, y - p.h / 2] },
      { face: 'o', w: p.b, side: 'top', t: p.t, at: (y) => [p.b / 2 - y, p.h / 2] }, { face: 'u', w: p.b, side: 'bottom', t: p.t, at: (y) => [p.b / 2 - y, -p.h / 2] }];
    case 'C': return [{ face: 'v', w: d, web: true, turned: true, at: (y) => [-w / 2, d / 2 - y] }, { face: 'o', w, side: 'bottom', t: p.tf, at: (y) => [y - w / 2, -d / 2] }, { face: 'u', w, side: 'top', t: p.tf, at: (y) => [y - w / 2, d / 2] }];
    case 'T': return [{ face: 'v', w, side: 'top', t: p.tf, at: (y) => [w / 2 - y, d / 2] }, { face: 'u', w: d, web: true, turned: true, at: (y) => [0, d / 2 - y] }];
    case 'L': { const h = p.h ?? p.b; return [{ face: 'v', w: p.b, at: (y) => [y - p.b / 2, -h / 2] }, { face: 'u', w: h, at: (y) => [-p.b / 2, y - h / 2] }]; }
    default: return [];
  }
}

/** A loop without two points at one place; a point keeps the bulge of the edge that leaves it. */
export function settle(pts) {
  const out = pts.filter((q, i) => { const n = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 0.006; });
  return out.map((q) => (q[2] ? [q[0], q[1], q[2]] : [q[0], q[1]]));
}

/** What a slot from the tube's end leaves on one wall, from its lower edge up: [[x, y, corner radius]]; null when it does not reach past the end's face there. */
function notch(s, y0, y1, X) {
  const start = s.open === 'start', tip = start ? s.x1 : s.x0, into = (x) => (start ? tip - x : x - tip);
  if (into(X(y0)) < 0.5 || into(X(y1)) < 0.5) return null;
  const r = s.round ? (y1 - y0) / 2 : 0;
  if (r && (into(X(y0)) < r || into(X(y1)) < r)) return null;   // its round end begins outside the steel
  return [[X(y0), y0, 0], [tip, y0, r], [tip, y1, r], [X(y1), y1, 0]];
}
/** An access hole on the web, y up from the flange's outside `edge` (dir 1: the bottom flange, −1: the top one). */
function accessNotch(c, part, X) {
  const p = part.profile, L = part.length, top = c.flange === 'top', start = c.end === 'start', y = (h) => (top ? p.d - p.tf - h : p.tf + h), x = (d) => (start ? d : L - d);
  const back = c.meet > 0, flat = back ? c.length - c.r : c.length - runOut(c), corner = back ? c.meet + c.h / Math.tan(c.slope / DEG) : flat + c.r * Math.tan(c.slope / DEG / 2), pts = [[X(y(0)), y(0), 0], [x(back ? c.meet : c.length), y(0), 0], [x(corner), y(c.h), c.r], [X(y(c.h)), y(c.h), 0]];
  const into = (q) => (start ? x(flat) - X(q) : X(q) - x(flat));
  if (into(y(0)) < 0.5 || into(y(c.h)) < 0.5) return null;
  return top ? pts.reverse() : pts;
}

/** A flange's outline with the radius cuts of its two tips, each as one arc; null when one does not lie whole in a straight edge. +u is at y = 0 (facesOf). */
function withTips(pts, tips, w, part) {
  let out = pts;
  for (const c of tips) {
    const s = shapeOfCut(c, part), y = c.side > 0 ? 0 : w, n = out.length, i = out.findIndex((a, k) => { const b = out[(k + 1) % n]; return !a[2] && Math.abs(a[1] - y) < 0.02 && Math.abs(b[1] - y) < 0.02 && Math.min(a[0], b[0]) < s.x0 - 0.5 && Math.max(a[0], b[0]) > s.x1 + 0.5; });
    if (i < 0) return null;
    const on = out[i][0] < out[(i + 1) % n][0], ends = on ? [s.x0, s.x1] : [s.x1, s.x0];
    out = [...out.slice(0, i + 1), [ends[0], y, -rbsBulge(c)], [ends[1], y], ...out.slice(i + 1)];   // the outline goes counterclockwise: into the steel is clockwise
  }
  return out;
}

/** The values after the radius for an end's bevel (p. 14): +Phi cuts the outside, −Phi the inside, Y what stays square. inward: the bevel opens to the inside of this face. */
export function endPrep(part, end, inward) {
  const g = part.endBevels?.[end], T = part.profile.kind === 'I' ? part.profile.tf : part.profile.t;
  if (!g || !(g.angle > 0) || part.endCuts?.[end]) return null;
  const deep = g.depth > 0 ? g.depth : g.double ? T / 2 : T, y = Math.max(0, T - deep);
  return g.double ? [g.angle, y, -g.angle, y] : [inward ? -g.angle : g.angle, y];
}
const onEnd = (a, b, X) => Math.abs(a[0] - X(a[1])) < 0.02 && Math.abs(b[0] - X(b[1])) < 0.02 && Math.abs(a[1] - b[1]) > 0.02;

function plateShape(part) {
  const p = part.profile, L = part.length, h = p.b / 2, own = ncPrepValues(part);
  if (part.outline) return no('plate-end', part);
  const X = (end, y) => endX(part, end, y - h, 0) - (end === 'start' ? 1 : -1) * Math.abs(part.endCuts[end]?.kv || 0) * p.t / 2;   // the farthest of its two faces
  const prep = new Map(own);
  for (const [end, edge] of [['end', 1], ['start', 3]]) {
    const c = part.endCuts[end], lean = c ? c.kv * (end === 'start' ? 1 : -1) : 0;   // over 0: the front face is the shorter one
    if (Math.abs(lean) < 1e-4) continue;
    if (own.has(edge)) return no('plate-bevel', part);
    prep.set(edge, [Math.atan(lean / Math.hypot(1, c.ku)) * DEG, 0]);
  }
  return { contours: [{ face: 'v', pts: [[X('start', 0), 0], [X('end', 0), 0], [X('end', p.b), p.b], [X('start', p.b), p.b]], inner: [], prep }], bevels: prep.size - own.size };
}

/** The same for a part with cuts of any shape: from the steel that is left. */
function carvedEnds(part, xs) { let lo = Math.min(...xs), hi = Math.max(...xs); for (const f of partSolid({ ...part, holes: [], preps: null, endBevels: null }).facets) for (const q of f.v) { if (q[0] < lo) lo = q[0]; if (q[0] > hi) hi = q[0]; } return [lo, hi]; }
/** Where the steel itself starts and ends along the part: the outlines, and the section's corners behind them (the inside of an angle's toe), less what the copes took. */
function steelEnds(part, xs) {
  const h = part.profile.depth / 2, L = part.length;
  if (part.endCuts && part.profile.kind !== 'PL') for (const end of ENDS) {
    let left = part.profile.loops[0];
    for (const c of (part.cuts || []).filter((q) => q.kind === 'cope' && q.end === end)) {
      const top = c.side === 'top', deep = copeDepthAt(c, 0), gone = left.filter(([, v]) => (top ? h - v : v + h) < deep);
      xs.push(...gone.map((q) => (end === 'start' ? Math.max(c.length, endX(part, end, ...q)) : Math.min(L - c.length, endX(part, end, ...q)))));
      left = clipLoopV(left, top ? h - deep : deep - h, top);
    }
    xs.push(...left.map((q) => endX(part, end, ...q)));
  }
  return [Math.min(...xs), Math.max(...xs)];
}

/** Cuts of any shape, and slots that run into one another or into a cope: taken out of each wall as solids (nc-carve.js). */
export function shapeOf(part, opt = {}) {
  const all = slotsOf(part), own = all.filter(isCarve);
  if (own.length && cutFault(part)) return no('carve-two', part);
  const res = wallsOf(part, opt, all.filter((c) => !isCarve(c)), own); if (!res.key || !['slot-meet', 'slot-cope', 'slot-end', 'access'].includes(res.key)) return res;
  const again = wallsOf(part, opt, [], all); return again.why ? (own.length ? again : res) : { ...again, met: true };
}
/** The thickness of a wall, from its outline's plane inward: [z0, z1] along the outline's x × y, and which way is out. */
function wallAt(F, p) {
  const [a, b] = [F.at(0), F.at(1)], Y = [0, b[0] - a[0], b[1] - a[1]], Z = [0, -Y[2], Y[1]], mid = F.web && (p.kind === 'I' || p.kind === 'T'), t = F.t || (p.kind === 'C' ? p.tw : p.kind === 'I' || p.kind === 'T' ? p.tw : p.t);   // Z = x × Y
  const o = { v: [-1, 0], h: [1, 0], o: [0, 1], u: [0, -1] }, way = p.kind === 'L' ? (F.face === 'v' ? [0, -1] : [-1, 0]) : p.kind === 'T' ? (F.face === 'v' ? [0, 1] : [-1, 0]) : p.kind === 'C' ? { v: [-1, 0], o: [0, -1], u: [0, 1] }[F.face] : o[F.face];
  const out = Z[1] * way[0] + Z[2] * way[1] > 0 ? 1 : -1; return { O: [0, a[0], a[1]], X: [1, 0, 0], Y, out, t: mid ? [-t / 2, t / 2] : out > 0 ? [-t, 0] : [0, t] };
}
function carveFace(part, F, C, list) {
  const p = part.profile, A = wallAt(F, p), r = carveWall(C, A, A.t, (S) => list.map((c) => cutTool(S, part, c))); if (r.why) return no(r.why, part);
  const bend = p.kind === 'RHS' ? Math.max(p.ro || 0, p.t) : 0, was = (y) => C.pts.some((q) => Math.abs(q[1] - y) < 0.05), low = (q) => [q[1], F.w - q[1]].some((y) => y > 0.05 && y < bend - 0.01) && !was(q[1]);
  if (bend && [r.pts, ...r.inner].some((l) => l.some((q, i) => low(q) && (q[2] || Math.abs(l[(i + 1) % l.length][1] - q[1]) < 0.05 || Math.abs(l[(i + l.length - 1) % l.length][1] - q[1]) < 0.05)))) return no('slot-corner', part);
  return { ...C, ...r };
}
function wallsOf(part, opt, cuts, carves) {
  const p = part.profile, L = part.length, copes = (part.cuts || []).filter((c) => c.kind === 'cope');
  let bevels = 0, leans = 0, res;
  if (copes.length && !COPE_KINDS.includes(p.kind)) return no('cope', part);
  if (p.kind === 'PL') res = plateShape(part);
  else {
    const contours = [];
    for (const F of facesOf(p)) {
      const E = (end) => (y) => endX(part, end, ...F.at(y)), cope = (end, side) => copes.find((c) => c.end === end && c.side === side), notches = { start: [], end: [] }, inner = [], tips = [];
      const X = F.side ? (end) => (y) => pastCope(cope(end, F.side), L, E(end)(y), F.t) : E;
      for (const c of cuts) {
        if (c.kind === 'access') {
          if (F.face !== 'v') continue;
          if (c.h > p.d - 2 * p.tf) continue;   // the model cuts nothing either
          const n = cope(c.end, c.flange) ? null : accessNotch(c, part, E(c.end));
          if (!n) return no('access', part);
          notches[c.end].push(n); continue;
        }
        if (c.kind === 'rbs') { if (F.side === c.flange) tips.push(c); continue; }   // in the tip of a flange: put in its edge below
        const s = shapeOfCut(c, part), out = { v: [-1, 0], h: [1, 0], o: [0, 1], u: [0, -1] }[F.face], k = s.r[0] * out[0] + s.r[1] * out[1];
        if (Math.abs(k) < 0.7 || !s.sides.includes(k > 0 ? 1 : -1)) continue;
        const up = F.at(1).map((v, i) => v - F.at(0)[i]), sg = Math.sign(up[0] * s.q[0] + up[1] * s.q[1]), y = F.w / 2 + sg * s.y, y0 = y - s.width / 2, y1 = y + s.width / 2, bend = Math.max(p.ro || 0, p.t);
        if (y0 < bend - 0.01 || y1 > F.w - bend + 0.01) return no('slot-corner', part);
        if (!s.open) { inner.push([[s.x0, y0], [s.x1, y0], [s.x1, y1], [s.x0, y1]]); continue; }
        const cs = F.web ? [cope(s.open, 'bottom'), cope(s.open, 'top')] : [];
        if ((cs[0] && y0 < Math.max(cs[0].depth, copeIn(cs[0])) + 0.5) || (cs[1] && y1 > F.w - Math.max(cs[1].depth, copeIn(cs[1])) - 0.5)) return no('slot-cope', part);
        const n = notch(s, y0, y1, X(s.open));
        if (n) notches[s.open].push(n);
        else if (!(F.side && cope(s.open, F.side) && [y0, y1].every((q) => (s.open === 'start' ? X('start')(q) >= s.x1 : X('end')(q) <= s.x0)))) return no('slot-end', part);   // a cope took the whole wall there
      }
      for (const e of ENDS) {
        notches[e].sort((a, b) => a[0][1] - b[0][1]);
        if (notches[e].some((n, i, l) => i && n[0][1] < l[i - 1].at(-1)[1] + 0.5)) return no('slot-meet', part);
      }
      const flat = { start: notches.start.flat(), end: notches.end.flat() };
      let pts;
      if (F.web) {   // drawn with v up, as copedOutline takes it, then turned where the file's y runs down
        const y = F.turned ? (s) => F.w - s : (s) => s;
        pts = copedOutline(L, 0, F.w, copes, (s) => E('start')(y(s)), (s) => E('end')(y(s)), flat);
        if (F.turned) pts = reverseLoop(pts.map((q) => [q[0], F.w - q[1], ...(q[2] ? [-q[2]] : [])]));
      } else {
        // where a slanted face runs into a cope's square cut partway across, the corner between them
        const bend = (end) => { const c = F.side && cope(end, F.side), a = E(end)(0), b = E(end)(F.w), at = c ? pastCope(c, L, end === 'start' ? 0 : L, F.t) : 0, y = (at - a) / (b - a) * F.w; return c && Math.abs(b - a) > 1e-6 && y > 1e-6 && y < F.w - 1e-6 && X(end)(0) !== a !== (X(end)(F.w) !== b) ? [[at, y, 0]] : []; };
        const face = (end) => [[X(end)(0), 0, 0], ...[...bend(end), ...flat[end]].sort((a, b) => a[1] - b[1]), [X(end)(F.w), F.w, 0]];
        const all = [...face('end'), ...face('start').reverse()];
        pts = filletLoop(all, all.map((q) => q[2]));
      }
      if (tips.length) { pts = withTips(settle(pts), tips, F.w, part); if (!pts) return no('rbs', part); }
      pts = settle(pts);
      const poly = tessellate(pts), apart = (a, b) => a[1][0] < b[0][0] - 0.5 || b[1][0] < a[0][0] - 0.5 || a[2][1] < b[0][1] - 0.5 || b[2][1] < a[0][1] - 0.5;
      if (inner.some((l, i) => !l.every((q) => inPolygon(q, poly)) || poly.some((q) => inPolygon(q, l)) || inner.some((m, j) => j < i && !apart(l, m)))) return no('slot-meet', part);
      const prep = new Map();
      if (opt.bevels && (p.kind === 'RHS' || (p.kind === 'I' && !F.web))) for (const end of ENDS) {
        const v = endPrep(part, end, p.kind === 'I' && F.face === 'u' && !!part.endBevels?.[end]?.up);
        if (v) pts.forEach((a, i) => { if (onEnd(a, pts[(i + 1) % pts.length], X(end))) { prep.set(i, v); bevels++; } });
      }
      const made = { face: F.face, pts, inner: inner.map(reverseLoop), prep }, C = carves.length ? carveFace(part, F, made, carves) : made; if (C.why) return C;
      if (C.lean) leans += C.lean; contours.push(C);
    }
    res = { contours, bevels, ...(leans ? { leans } : {}) };
  }
  if (res.why) return res;
  const [lo, hi] = carves.length ? carvedEnds(part, res.contours.flatMap((c) => c.pts.map((q) => q[0]))) : steelEnds(part, res.contours.flatMap((c) => c.pts.map((q) => q[0]))), move = (p.kind !== 'I' || opt.move) && (Math.abs(lo) > 0.005 || Math.abs(hi - L) > 0.005);
  const x0 = move ? lo : 0, slide = (l) => l.map(([x, ...q]) => [x - x0, ...q]);
  if (hi - lo < 1) return no('short', part);
  if (move) res.contours = res.contours.map((c) => ({ ...c, pts: slide(c.pts), inner: c.inner.map(slide) }));
  return { ...res, skew: skewOf(part), x0, length: move ? hi - lo : L };
}
