/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-brace-ends.js — how the end of a brace is held on a gusset, one row for each shape of brace (kind 'bracing', conn-bracing.js). No DOM. Millimeters.
 *
 *   L    one leg on the gusset, bolted or welded            2L   the gusset between the two backs, bolted through all three or welded
 *   T    the flange on the gusset, bolts on both sides of the stem, or welded     C    the web's back on the gusset, bolted or welded
 *   I    the web in the gusset's plane: an angle at each side of the gusset on the outside of each flange ("claw" angles), and web plates; bolted
 *   RHS, CHS   slotted over the gusset and welded            PL   flat on the gusset, bolted or welded
 *
 * Coordinates: s along the brace from the foot of the work point on its line, into the brace; q across it in the gusset's plane; z along the gusset's normal n.
 *
 *   attach(B, set, line, tp) → { error } or
 *     { mode, z       the gusset's middle plane as this brace wants it
 *       body: [q0, q1], deep: [z0, z1]     what the brace takes across, and out of the plane
 *       ahead         { by, q: [q0, q1], z: [z0, z1] } parts that reach toward the joint past the brace's end, or null
 *       square        how far short of the brace's end the gusset has to stop, cut square to it, or null when it goes on under the brace
 *       make(s0) → { plates, holes, bolts, welds, problems, need: [[s, q]], pts: [[s, q]], corner: { s, q0, q1 }, tail(loop) } }
 *     need, pts: what the gusset has to reach, and its bolts; corner: the far edge of that; tail(reach): what depends on the gusset's outline,
 *     { cuts, welds, problems }, with reach(q) → how far along s the gusset goes on the line q
 *   line: { id, end, key, conn, at(s, q, z) → a point of the model, d, q, n, z (the brace's own line along n), u } — see conn-bracing.js
 */
import { frame, add, sub, mul, dot, cross } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { tubeSlots, square, tubeLag } from './connections.js';
import { TWIN, legFace } from './double-angle.js';
import { enMin } from './bolt-code.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

export const num = (v) => String(Number(Number(v).toFixed(1)));
export const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
const IN = 25.4, S1 = [1, -1];
/** Workable gages in angle legs, AISC Manual, 16th ed., Table 1-7A: leg → [g, g1, g2], inches. */
const GAGE = { 12: [6, 3, 2.5], 10: [5, 3, 2.5], 8: [4.5, 3, 3], 7: [4, 2.5, 3], 6: [3.5, 2.25, 2.5], 5: [3, 2, 2], 4: [2.5], 3.5: [2], 3: [1.75], 2.5: [1.375], 2: [1.125] };
const gageRow = (leg) => GAGE[Math.round(leg / IN * 100) / 100];
/** Where the bolts are in an angle's leg, from its heel: one line or two. Typed, else the workable gage of a US angle, else the middle of the leg. */
export function legLines(leg, cols, g = 0, g2 = 0) {
  const row = gageRow(leg);
  if (cols < 2) return [g || (row ? row[0] * IN : leg / 2)];
  const a = g || (row?.length > 1 ? row[1] * IN : leg / 3);
  return [a, a + (g2 || (row?.length > 1 ? row[2] * IN : leg / 3))];
}

/** An angle (a catalog name) with its heel at `heel` (the middle of its length), its legs along u and v: a plate row for build.js. */
export function angleRow(key, role, a, heel, u, v, L, more) {
  const x = cross(u, v), c = add(heel, add(mul(u, a.b / 2), mul(v, (a.h ?? a.b) / 2))), start = sub(c, mul(x, L / 2)), end = add(c, mul(x, L / 2)), f0 = frame(start, end, 0);
  return { key, type: 'angle', ifc: 'IfcMember', role, profileName: a.name, start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', ...more };
}
/** A flat plate round the point c, L along x and w across it, its thickness along n. */
export function flatRow(key, role, c, x, n, L, w, tp, more) {
  const start = sub(c, mul(x, L / 2)), end = add(c, mul(x, L / 2)), f0 = frame(start, end, 0);
  return { key, role, profileName: plateName(tp, w), start, end, rotation: Math.atan2(-dot(n, f0.u), dot(n, f0.v)) * 180 / Math.PI, position: 'middle', ...more };
}
export const boltOf = (conn, p, grip, head, axis, more = {}) => ({ conn, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head, axis, kind: 'BOLT', ...more });

/** A fillet along the edge of steel t thick: AISC 360-22 J2.2b, no larger than t when it is under 6 mm (1/4 in.), else 2 mm less (1/16 in.); to EN, no larger than the edge it is on. */
export function edgeWeld(size, t0) {
  const en = enMin(1, 1) > 0, max = en || t0 < IN / 4 - 0.01 ? t0 : t0 - IN / 16;
  return size > max + 0.05 ? [t(en ? 'brac.warn.weld-edge' : 'brac.warn.weld-edge-aisc', { w: num(size), t: num(t0), max: num(Math.floor(max * 10 + 1e-6) / 10) })] : [];
}
const steps = (n, d) => Array.from({ length: n }, (_, i) => i * d);
const count = (v, most = 40) => Math.min(most, Math.max(1, Math.round(v)));
const empty = () => ({ plates: [], holes: [], bolts: [], welds: [], problems: [], need: [], pts: [] });
/** Warnings of a bolt group, for bolts held to EN (AISC's distances are measured on the finished parts). */
function spacing(p, rows, across, out) {
  const d0 = p.hole, e = p.braceEdge;
  if (e < enMin(1.2, d0)) out.push(t('conn.warn.e1', { e: num(e), min: num(1.2 * d0) }));
  if (rows > 1 && p.bracePitch < enMin(2.2, d0)) out.push(t('conn.warn.pitch', { pitch: num(p.bracePitch), min: num(2.2 * d0) }));
  if (across && across < enMin(2.4, d0)) out.push(t('conn.warn.pitch', { pitch: num(across), min: num(2.4 * d0) }));
}

/** What lies flat on one side of the gusset: qs the bolt lines across it, zs their steel's middle, steel its thickness, side +1 when the brace is on the +n side; edges [q0, q1] of the flat; thick: of the edge its weld goes along, 0 when that is no edge (a channel's flange). */
function lap(line, p, tp, z, { qs, steel, side, edges, face, body, deep, targets = [line.id], both = false, thick = steel }) {
  const welded = p.brJoin === 1, rows = count(p.bolts), long = welded ? p.brLap : 2 * p.braceEdge + (rows - 1) * p.bracePitch;
  return {
    mode: welded ? 'weld' : 'bolt', z, body, deep, ahead: null, square: null, long,
    make(s0) {
      const r = empty(), key = line.gusset, sides = both ? S1 : [side];
      if (!welded) {
        const grip = tp + steel * sides.length;
        for (const s of steps(rows, p.bracePitch)) for (const q of qs) {
          const at = (off) => line.at(s0 + p.braceEdge + s, q, z + off);
          sides.forEach((sd) => r.holes.push({ target: both && sd < 0 ? targets[1] : targets[0], world: at(sd * (tp + steel) / 2), face, d: p.hole }));
          r.holes.push({ target: key, world: at(0), face: 'plate', d: p.hole });
          r.bolts.push(boltOf(line.conn, p, grip, at(sides[0] * (tp / 2 + steel)), mul(line.n, -sides[0])));
          r.pts.push([s0 + p.braceEdge + s, q]);
        }
        const [e0, e1] = edges, near = Math.min(...qs.map((q) => Math.min(q - e0, e1 - q)));
        if (near < enMin(1.2, p.hole)) r.problems.push(t('conn.warn.gu-toe', { e: num(near), min: num(1.2 * p.hole) }));
        spacing(p, rows, qs.length > 1 ? Math.abs(qs[1] - qs[0]) : 0, r.problems);
      } else {
        const m = p.brMargin;
        r.need.push([s0, body[0] - m], [s0, body[1] + m], [s0 + p.brLap, body[0] - m], [s0 + p.brLap, body[1] + m]);
        if (p.brWeld && p.brLap < 4 * p.brWeld) r.problems.push(t('brac.warn.weld-short', { l: num(p.brLap), min: num(4 * p.brWeld) }));
        if (thick) r.problems.push(...edgeWeld(p.brWeld, thick));
        r.tail = (reach) => {
          const l = edges.map((q) => Math.max(0, reach(q) - s0));
          return { cuts: [], problems: [], welds: sides.map((sd, i) => ({ conn: line.conn, kind: 'fillet', size: p.brWeld, between: [targets[both ? i : 0], key], length: l[0] + l[1], ...whereAt('conn.weld.brac-lap') })) };
        };
      }
      const out = welded ? p.brMargin : p.braceEdge;
      r.corner = { s: s0 + long, q0: Math.min(body[0] - (welded ? out : 0), ...qs.map((q) => q - out)), q1: Math.max(body[1] + (welded ? out : 0), ...qs.map((q) => q + out)) };
      if (!welded) r.need.push([r.corner.s, r.corner.q0], [r.corner.s, r.corner.q1]);
      return r;
    },
  };
}

const two = (cols, mid, g) => (cols < 2 ? [mid] : [mid - g / 2, mid + g / 2]);
const SHAPES = {
  L(B, p, line, tp) {
    const b = B.profile, U = B.frame.u, V = B.frame.v, onU = Math.abs(dot(V, line.n)) > 0.999, onV = Math.abs(dot(U, line.n)) > 0.999, hu = b.width / 2, hv = b.depth / 2;
    if (!onU && !onV) return { error: t('conn.err.gu-turn') };
    const leg = onU ? b.b : b.h ?? b.b, W = onU ? U : V, N = onU ? V : U, h = onU ? hu : hv, sN = Math.sign(dot(N, line.n)), sQ = Math.sign(dot(W, line.q)), off = B.voff;
    const mid = onU ? 0 : sQ * off, zAt = (x) => line.z + sN * (x + (onU ? off : 0)), back = zAt(-(onU ? hv : hu)), lines = legLines(leg, count(p.brCols, 2), p.braceGauge, p.brColG), q = (x) => mid + sQ * (x - h);
    const edges = [q(0), q(leg)].sort((x, y) => x - y);
    const r = lap(line, p, tp, back - sN * tp / 2, { qs: lines.map(q), steel: b.t, side: sN, edges, face: onU ? 'bottom' : 'web', body: edges, deep: [zAt(-h2(b, onU)), zAt(h2(b, onU))].sort((x, y) => x - y) });
    return heel(r, p, b, lines);
  },
  '2L'(B, p, line, tp) {
    const b = B.profile, U = B.frame.u, V = B.frame.v;
    if (Math.abs(dot(U, line.n)) < 0.999) return { error: t('brac.err.2l-turn') };
    if (Math.abs(b.gap - tp) > 0.11) return { error: t('brac.err.2l-gap', { gap: num(b.gap), tp: num(tp) }) };
    const sQ = Math.sign(dot(V, line.q)), sN = Math.sign(dot(U, line.n)), mid = sQ * B.voff, lines = legLines(b.back, count(p.brCols, 2), p.braceGauge, p.brColG), q = (x) => mid + sQ * (x - b.back / 2), edges = [q(0), q(b.back)].sort((x, y) => x - y);
    // the first angle is at +u with the long legs back to back, at -u with the short ones
    const first = (b.slbb ? -1 : 1) * sN, targets = first > 0 ? [line.id, line.id + TWIN] : [line.id + TWIN, line.id];
    const r = heel(lap(line, p, tp, line.z, { qs: lines.map(q), steel: b.t, side: 1, edges, face: legFace(b), body: edges, deep: [line.z - b.width / 2, line.z + b.width / 2], targets, both: true }), p, b, lines);
    if (r.error) return r;
    const make = r.make;
    r.make = (s0) => stitches(make(s0), B, p, line, s0 + (p.brJoin === 1 ? p.brLap : 2 * p.braceEdge + (count(p.bolts) - 1) * p.bracePitch), lines.map(q), mid, targets);
    return r;
  },
  T(B, p, line, tp) {
    const b = B.profile, sN = dot(B.frame.v, line.n);
    if (Math.abs(sN) < 0.999) return { error: t('brac.err.t-turn') };
    const sg = Math.sign(sN), face = line.z + sg * (b.depth / 2 + B.voff), half = (b.bf + b.tw) / 4, g = p.braceGauge || Math.round(2 * half), w = [-b.bf / 2, b.bf / 2];
    const r = lap(line, p, tp, face + sg * tp / 2, { qs: [-g / 2, g / 2], steel: b.tf, side: -sg, edges: w, face: 'top', body: w, deep: [face, face - sg * b.d].sort((x, y) => x - y) });
    if (p.brJoin !== 1 && g / 2 - 0.85 * p.boltD < b.tw / 2 + (b.r || 0)) r.warn = t('brac.warn.stem', { g: num(g), min: num(b.tw + 2 * (b.r || 0) + 1.7 * p.boltD) });
    return r;
  },
  C(B, p, line, tp) {
    const b = B.profile, sN = dot(B.frame.u, line.n);
    if (Math.abs(sN) < 0.999) return { error: t('brac.err.c-turn') };
    const sg = Math.sign(sN), back = line.z - sg * b.bf / 2, mid = Math.sign(dot(B.frame.v, line.q)) * B.voff, cols = count(p.brCols, 2), g = p.braceGauge || ceil5(b.d / 2 - 2.5), w = [mid - b.d / 2, mid + b.d / 2];
    const r = lap(line, p, tp, back - sg * tp / 2, { qs: two(cols, mid, g), steel: b.tw, thick: 0, side: sg, edges: w, face: 'web', body: w, deep: [back, back + sg * b.bf].sort((x, y) => x - y) });
    if (p.brJoin !== 1 && cols > 1 && g / 2 + 0.85 * p.boltD > b.d / 2 - 1.5 * b.tf) r.warn = t('brac.warn.flange', { g: num(g), max: num(b.d - 3 * b.tf - 1.7 * p.boltD) });
    return r;
  },
  PL(B, p, line, tp) {
    const b = B.profile, sN = dot(B.frame.v, line.n);
    if (Math.abs(sN) < 0.999) return { error: t('conn.err.gu-turn') };
    const side = p.brSide === 1 ? -1 : 1, z = line.z + Math.sign(sN) * B.voff, cols = count(p.brCols, 2), g = p.braceGauge || ceil5(b.b / 2 - 2.5), w = [-b.b / 2, b.b / 2];
    return lap(line, p, tp, z - side * (b.t + tp) / 2, { qs: two(cols, 0, g), steel: b.t, side, edges: w, face: 'plate', body: w, deep: [z - b.t / 2, z + b.t / 2] });
  },
  RHS: tube, CHS: tube,
  I: claw,
};
const h2 = (b, onU) => (onU ? b.depth : b.width) / 2;
/** Bolts too near an angle's heel to go in: the other leg is in the way of the head. */
function heel(r, p, b, lines) {
  if (!r.error && p.brJoin !== 1 && lines[0] - 0.85 * p.boltD < b.t) r.warn = t('conn.warn.gu-heel');
  return r;
}

function stitches(r, B, p, line, from, qs, mid, targets) {
  const b = B.profile, n = Math.min(40, Math.max(0, Math.round(p.brStitch))), half = line.len / 2 - (from - line.s0);
  if (!n) { r.problems.push(t('brac.warn.no-stitch')); return r; }
  const w = Math.max(75, 2 * p.braceEdge), step = half / (n + 0.5);
  if (step < w + p.braceEdge) { r.problems.push(t('brac.warn.stitch-room', { n })); return r; }
  for (let i = 1; i <= n; i++) {
    const s = from - p.braceEdge + i * step, key = line.key + '.stitch' + i, at = (q, z) => line.at(s, q, line.z + z);
    r.plates.push(flatRow(key, t('conn.role.brac-stitch'), at(mid, 0), line.q, line.n, b.back, w, b.gap, { material: p.plateGrade || 'A36', attachTo: line.id, loose: true }));
    for (const q of qs) {
      r.holes.push({ target: key, world: at(q, 0), face: 'plate', d: p.hole }, ...S1.map((sd, k) => ({ target: targets[k], world: at(q, sd * (b.gap + b.t) / 2), face: legFace(b), d: p.hole })));
      r.bolts.push(boltOf(line.conn, p, b.gap + 2 * b.t, at(q, b.gap / 2 + b.t), mul(line.n, -1), { shop: true, stitch: true }));
    }
  }
  return r;
}

/** A tube slotted over the gusset. */
function tube(B, p, line, tp) {
  const b = B.profile;
  if (!square(B, line.n)) return { error: t('brac.err.tube-turn') };
  const off = mul(B.frame.v, B.voff), mid = dot(off, line.q), z = line.z + dot(off, line.n), flat = b.kind === 'CHS' || Math.abs(dot(B.frame.u, line.n)) > 0.7, w = flat ? b.depth : b.width, h = flat ? b.width : b.depth, body = [mid - w / 2, mid + w / 2];
  const wall = b.kind === 'CHS' ? Math.sqrt(Math.max(0, w * w - tp * tp)) / 2 : w / 2;
  return {
    mode: 'slot', z, body, deep: [z - h / 2, z + h / 2], ahead: null, square: null, long: p.brLap,
    make(s0) {
      const r = empty(), m = p.brMargin, q = [body[0] - m, body[1] + m];
      r.need.push([s0, q[0]], [s0, q[1]], [s0 + p.brLap, q[0]], [s0 + p.brLap, q[1]]);
      r.corner = { s: s0 + p.brLap, q0: q[0], q1: q[1] };
      if (p.brLap > line.len / 2) r.problems.push(t('conn.warn.gu-lap-long', { lap: num(p.brLap), half: num(line.len / 2) }));
      else if (p.brLap < w - 0.05) r.problems.push(t('conn.warn.gu-lap', { lap: num(p.brLap), h: num(w), u: String(Math.round(100 * tubeLag(b, { h, w, tp, lap: p.brLap })) / 100) }));
      if (p.brWeld && m < 2 * p.brWeld) r.problems.push(t('brac.warn.margin', { m: num(m), min: num(2 * p.brWeld) }));
      r.tail = (reach) => {
        const deep = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => reach(mid + k * w / 2)), ...reach.corners(body[0], body[1])), l = S1.map((sd) => Math.max(0, reach(mid + sd * wall) - s0));
        const cut = tubeSlots({ type: 'gusset', brace: line.id, end: line.end, params: { slotCut: 1, slotGap: p.slotGap, slotEnd: p.slotEnd } }, B, { tip: line.at(deep, mid, z), d: line.d, n: line.n, t: tp });
        return { cuts: cut.cuts, problems: cut.problems, welds: [{ conn: line.conn, kind: 'fillet', size: p.brWeld, between: [line.id, line.gusset], length: 2 * (l[0] + l[1]), ...whereAt('conn.weld.knife') }] };
      };
      return r;
    },
  };
}

/** A wide flange with its web in the gusset's plane: two angles on the outside of each flange hold the gusset between them; plates at both sides of the web. */
function claw(B, p, line, tp) {
  const b = B.profile, a = getProfile(p.brClaw);
  if (Math.abs(dot(B.frame.u, line.n)) < 0.999) return { error: t('brac.err.w-turn') };
  if (a?.kind !== 'L') return { error: t('brac.err.angle', { name: p.brClaw || '?' }) };
  const V = B.frame.v, mid = dot(V, line.q) * B.voff, h = b.d / 2, rows = count(p.bolts), e = p.braceEdge, run = (rows - 1) * p.bracePitch, gap = p.brSplit, legN = a.h ?? a.b;
  const gN = legLines(legN, 1, p.braceGauge)[0], gF = legLines(a.b, 1, p.brColG)[0], wide = h + legN, L = 2 * run + 4 * e + gap, tw = p.brWebT, z = line.z;
  return {
    mode: 'claw', z, body: [mid - h, mid + h], deep: [z - b.bf / 2, z + b.bf / 2], ahead: { by: gap + run + 2 * e, q: [mid - wide - a.t, mid + wide + a.t], z: [z - tp / 2 - a.b, z + tp / 2 + a.b] }, square: gap, long: 0,
    make(s0) {
      const r = empty(), more = { material: p.plateGrade || 'A36', attachTo: line.id, loose: true }, sG = s0 - gap, name = (k) => line.key + '.' + k, at = line.at, cS = s0 - gap / 2;
      const on = steps(rows, p.bracePitch), G = on.map((s) => sG - e - s), F = on.map((s) => s0 + e + s);
      let k = 0;
      for (const fq of S1) {
        const face = Math.sign(dot(V, line.q)) * fq > 0 ? 'top' : 'bottom', q0 = mid + fq * h, keys = S1.map((fz) => {
          const key = name('claw' + (++k));
          r.plates.push(angleRow(key, t('conn.role.brac-claw'), a, at(cS, q0, z + fz * tp / 2), mul(line.n, fz), mul(line.q, fq), L, more));
          for (const s of F) {
            const zb = z + fz * (tp / 2 + gF);
            r.holes.push({ target: key, world: at(s, q0 + fq * a.t / 2, zb), face: 'bottom', d: p.hole }, { target: line.id, world: at(s, q0 - fq * b.tf / 2, zb), face, d: p.hole });
            r.bolts.push(boltOf(line.conn, p, a.t + b.tf, at(s, q0 + fq * a.t, zb), mul(line.q, -fq), { shop: true }));
          }
          return key;
        });
        for (const s of G) {
          S1.forEach((fz, i) => r.holes.push({ target: keys[i], world: at(s, q0 + fq * gN, z + fz * (tp + a.t) / 2), face: 'web', d: p.hole }));
          r.holes.push({ target: line.gusset, world: at(s, q0 + fq * gN, z), face: 'plate', d: p.hole });
          r.bolts.push(boltOf(line.conn, p, tp + 2 * a.t, at(s, q0 + fq * gN, z + tp / 2 + a.t), mul(line.n, -1)));
          r.pts.push([s, q0 + fq * gN]);
        }
      }
      if (b.bf / 2 - tp / 2 - gF < enMin(1.2, p.hole)) r.problems.push(t('conn.warn.ca-flange-edge', { e: num(b.bf / 2 - tp / 2 - gF), min: num(1.2 * p.hole) }));
      if (tp / 2 + gF + 0.6 * p.boltD > b.bf / 2) r.problems.push(t('brac.err.claw-wide', { name: a.name, bf: num(b.bf) }));
      if (tp / 2 + gF - 0.85 * p.boltD < b.tw / 2 + (b.r || 0)) r.problems.push(t('brac.warn.claw-web'));
      if (Math.min(legN - gN, a.b - gF) < enMin(1.2, p.hole)) r.problems.push(t('conn.warn.gu-toe', { e: num(Math.min(legN - gN, a.b - gF)), min: num(1.2 * p.hole) }));
      for (const g of [gF, gN]) if (g - 0.85 * p.boltD < a.t) { r.problems.push(t('conn.warn.gu-heel')); break; }
      if (tw > 0) {
        const gw = p.brWebG, w = gw + 2 * e, fill = Math.round((tp - b.tw) / 2 * 100) / 100, thin = Math.abs(fill) >= 0.8, room = b.d - 2 * b.tf - 2 * (b.r || 0), base = Math.max(tp, b.tw) / 2;
        const f = thin ? Math.abs(fill) : 0, plates = S1.map((fz, i) => { const key = name('web' + (i + 1)); r.plates.push(flatRow(key, t('conn.role.brac-web'), at(cS, mid, z + fz * (base + tw / 2)), line.d, line.n, L, w, tw, more)); return key; });
        const onG = fill < 0, fills = thin ? S1.map((fz, i) => { const key = name('fill' + (i + 1)), list = onG ? G : F; r.plates.push(flatRow(key, t('conn.role.sp-filler'), at((list[0] + list[rows - 1]) / 2, mid, z + fz * (base - f / 2)), line.d, line.n, run + 2 * e, w, f, more)); return key; }) : [];
        if (w > room + 0.01) r.problems.push(t('brac.err.web-room', { w: num(w), room: num(room) }));
        for (const [list, target, steel, filled, shop] of [[G, line.gusset, tp, thin && onG, false], [F, line.id, b.tw, thin && !onG, true]]) for (const s of list) for (const q of [mid - gw / 2, mid + gw / 2]) {
          r.holes.push(...S1.map((fz, i) => ({ target: plates[i], world: at(s, q, z + fz * (base + tw / 2)), face: 'plate', d: p.hole })), { target, world: at(s, q, z), face: target === line.id ? 'web' : 'plate', d: p.hole });
          if (filled) r.holes.push(...S1.map((fz, i) => ({ target: fills[i], world: at(s, q, z + fz * (base - f / 2)), face: 'plate', d: p.hole })));
          r.bolts.push(boltOf(line.conn, p, 2 * base + 2 * tw, at(s, q, z + base + tw), mul(line.n, -1), shop ? { shop: true } : {}));
          if (!shop) r.pts.push([s, q]);
        }
      }
      spacing(p, rows, tw > 0 ? p.brWebG : 0, r.problems);
      const w = h + gN + e;
      r.corner = { s: sG, q0: mid - w, q1: mid + w };
      r.need.push([sG, mid - w], [sG, mid + w]);
      return r;
    },
  };
}

export const HOLDS = Object.keys(SHAPES);
export function attach(B, set, line, tp) {
  const f = SHAPES[B.profile.kind];
  return f ? f(B, set, line, tp) : { error: t('brac.err.shape', { profile: B.profile.name }) };
}
