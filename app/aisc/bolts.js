/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/bolts.js — one bolt to ANSI/AISC 360-22 J3: shear, tension, both together, slip, bearing and tearout. No DOM. N, mm, MPa.
 *
 *   area(d); pretension(group, d) → N, Table J3.1 / J3.1M, or null
 *   holeKind(d, h) → 'std' | 'over' | 'short' | 'long' | null       Tables J3.3, J3.3M. h: { d, slot? { run } }: the hole's width and its slot
 *   boltShear({ d, stress, planes, long, filler, grip }) ; boltTension({ d, stress }) ; boltBoth({ d, stress, frv, method }) → S
 *   slip({ Tb, planes, fillers, hole, along, cls }) → S for one bolt; ksc({ T, Tb, n, method })
 *   bearing({ d, t, fu, deform, across }) ; tearout({ lc, t, fu, deform, across }) → S        across: a long slot square to the force
 *   clear(shape, h, dir) → { lc, to: 'edge' | 'hole' } the clear distance along the force, in the hole's own plane
 *       shape { edges: [[a, b]], holes: [{ x, y, d, slot? }] }
 */
import { S, IN, KIP, RUPTURE } from './strength.js';

export const area = (d) => Math.PI * d * d / 4;

const T31 = { 8: [12, 15], 10: [19, 24], 12: [28, 35], 14: [39, 49], 16: [51, 64], 18: [64, 80], 20: [81, 102], 22: [97, 121], 24: [118, 148] };       // sixteenths of an inch → kips: Group 120; 144 and 150
const T31M = { 12: [49, 72], 16: [91, 114], 20: [142, 179], 22: [176, 221], 24: [205, 257], 27: [267, 334], 30: [326, 408], 36: [475, 595] };          // mm → kN
const sixteenths = (d) => { const n = Math.round(d / IN * 16); return Math.abs(n * IN / 16 - d) < 0.06 ? n : 0; };
export function pretension(group, d) {
  const col = group === '120' ? 0 : group === '144' || group === '150' ? 1 : -1;
  if (col < 0) return null;
  const m = T31M[Math.round(d)], inch = T31[sixteenths(d)];
  if (m && Math.abs(Math.round(d) - d) < 0.05 && !(group === '144')) return m[col] * 1000;
  return inch ? inch[col] * KIP : null;
}

/** [standard, oversize, short slot (width, length), long slot length], inches by sixteenths of the bolt. */
const J33 = { 8: [9 / 16, 5 / 8, 11 / 16, 5 / 4], 10: [11 / 16, 13 / 16, 7 / 8, 25 / 16], 12: [13 / 16, 15 / 16, 1, 15 / 8], 14: [15 / 16, 17 / 16, 9 / 8, 35 / 16], 16: [9 / 8, 5 / 4, 21 / 16, 5 / 2] };
const J33M = { 12: [14, 16, 18, 30], 16: [18, 20, 22, 40], 20: [22, 24, 26, 50], 22: [24, 28, 30, 55], 24: [27, 30, 32, 60], 27: [30, 35, 37, 67], 30: [33, 38, 40, 75] };
export function holeSizes(d) {
  const n = sixteenths(d);
  if (J33[n]) return J33[n].map((v) => v * IN);
  if (n >= 18 && n % 2 === 0) return [d + IN / 8, d + IN * 5 / 16, d + IN * 3 / 8, 2.5 * d];
  const row = J33M[Math.round(d)];
  return row && Math.abs(d - Math.round(d)) < 0.05 ? row : d >= 36 ? [d + 3, d + 8, d + 10, 2.5 * d] : null;
}
const TOL = 0.3;   // mm: a hole typed as 20.6 for 13/16 in.
export function holeKind(d, h) {
  const s = holeSizes(d); if (!s) return null;
  const len = h.d + (h.slot?.run || 0);
  if (h.d < d) return null;
  if (!(h.slot?.run > 0)) return h.d <= s[0] + TOL ? 'std' : h.d <= s[1] + TOL ? 'over' : null;
  return h.d > s[0] + TOL ? null : len <= s[2] + TOL ? 'short' : len <= s[3] + TOL ? 'long' : null;
}

/** The part of the table's shear stress a long joint (end loaded, over 38 in.), a filler (J5.2a) and an A307 bolt's long grip leave. */
function shearFactor({ d, stress, long = 0, filler = 0, grip = 0 }) {
  let k = 1; const inputs = [];
  if (long > 38 * IN) { k *= 0.833; inputs.push(['L_{pattern}', long, 'mm'], ['f_{long}', 0.833, '']); }
  if (filler > IN / 4 + 0.01) { const f = Math.max(0.85, 1 - 0.4 * (filler / IN - 0.25)); k *= f; inputs.push(['t_{filler}', filler, 'mm'], ['f_{filler}', f, '']); }
  if (stress.group === 'A307' && grip > 5 * d) { const f = Math.max(0, 1 - 0.01 * Math.ceil((grip - 5 * d) / (IN / 16) - 1e-9)); k *= f; inputs.push(['f_{grip}', f, '']); }
  return { k, inputs };
}
export function boltShear(o) {
  const { d, stress, planes = 1 } = o, { k, inputs } = shearFactor(o), Fnv = stress.fnv * k, Ab = area(d);
  return S('J3-1', Fnv * Ab * planes, ...RUPTURE, [['d', d, 'mm'], ['F_{nv}', stress.fnv, 'MPa'], ...inputs, ['A_b', Ab, 'mm2'], ['n_s', planes, '']], { Fnv });
}
export function boltTension({ d, stress }) { const Ab = area(d); return S('J3-1', stress.fnt * Ab, ...RUPTURE, [['d', d, 'mm'], ['F_{nt}', stress.fnt, 'MPa'], ['A_b', Ab, 'mm2']]); }
/** Tension with shear; frv: the required shear stress, MPa. Fnv: as reduced in shear. */
export function boltBoth({ d, stress, frv, method, Fnv = stress.fnv }) {
  const lrfd = method !== 'ASD', f = lrfd ? 0.75 * Fnv : Fnv / 2, F = Math.max(0, Math.min(stress.fnt, 1.3 * stress.fnt - stress.fnt / f * frv)), Ab = area(d);
  return S(lrfd ? 'J3-3a' : 'J3-3b', F * Ab, ...RUPTURE, [['d', d, 'mm'], ['F_{nt}', stress.fnt, 'MPa'], ['F_{nv}', Fnv, 'MPa'], ['f_{rv}', frv, 'MPa'], ["F'_{nt}", F, 'MPa'], ['A_b', Ab, 'mm2']]);
}

/** Slip of one bolt. hole: the worst kind among the plies; along: a slot runs with the force. */
export function slip({ Tb, planes = 1, fillers = 0, hole = 'std', along = false, cls = 'A' }) {
  const mu = cls === 'B' ? 0.5 : 0.3, hf = fillers > 1 ? 0.85 : 1, Du = 1.13;
  const [phi, omega] = hole === 'long' ? [0.7, 2.14] : hole === 'over' || (hole === 'short' && along) ? [0.85, 1.76] : [1, 1.5];
  return S('J3-4', mu * Du * hf * Tb * planes, phi, omega, [['\\mu', mu, ''], ['D_u', Du, ''], ['h_f', hf, ''], ['T_b', Tb, 'N'], ['n_s', planes, '']]);
}
/** What a tension T on n bolts leaves of the slip resistance (J3-5a, J3-5b). */
export const ksc = ({ T, Tb, n, method }) => Math.max(0, 1 - (method === 'ASD' ? 1.5 : 1) * T / (1.13 * Tb * n));

export function bearing({ d, t, fu, deform = true, across = false }) {
  const [eq, c] = across ? ['J3-6e', 2] : deform ? ['J3-6a', 2.4] : ['J3-6b', 3];
  return S(eq, c * d * t * fu, ...RUPTURE, [['d', d, 'mm'], ['t', t, 'mm'], ['F_u', fu, 'MPa']]);
}
export function tearout({ lc, t, fu, deform = true, across = false }) {
  const [eq, c] = across ? ['J3-6f', 1] : deform ? ['J3-6c', 1.2] : ['J3-6d', 1.5];
  return S(eq, c * lc * t * fu, ...RUPTURE, [['l_c', lc, 'mm'], ['t', t, 'mm'], ['F_u', fu, 'MPa']]);
}

/** The two round ends of a hole or a slot. */
const ends = (h) => { const r = (h.slot?.run || 0) / 2; if (!r) return [[h.x, h.y]]; const a = (h.slot.angle || 0) * Math.PI / 180; return [[h.x - r * Math.cos(a), h.y - r * Math.sin(a)], [h.x + r * Math.cos(a), h.y + r * Math.sin(a)]]; };
/** Along dir from h's middle at the distance `o` to its side: how far to the front of the opening h2, or null when the line misses it. first: the nearer face, else the farther. */
function cut(h2, p, dir, o, first) {
  const n = [-dir[1], dir[0]], r = h2.d / 2, E2 = ends(h2).map(([x, y]) => [(x - p[0]) * dir[0] + (y - p[1]) * dir[1], (x - p[0]) * n[0] + (y - p[1]) * n[1] - o]);
  const hit = [];
  for (const [s, q] of E2) if (Math.abs(q) < r) { const w = Math.sqrt(r * r - q * q); hit.push(s - w, s + w); }
  if (E2.length > 1) {   // the straight sides of a slot
    const [a, b] = E2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [-(b[1] - a[1]) / L * r, (b[0] - a[0]) / L * r];
    for (const sg of [1, -1]) { const A = [a[0] + sg * m[0], a[1] + sg * m[1]], B = [b[0] + sg * m[0], b[1] + sg * m[1]]; if (A[1] * B[1] < 0) hit.push(A[0] + (B[0] - A[0]) * A[1] / (A[1] - B[1])); }
  }
  return hit.length ? (first ? Math.min(...hit) : Math.max(...hit)) : null;
}
/**
 * The clear distance from the hole h to the next hole or edge ahead of the force. It is taken along three lines, through the hole's middle and at half the
 * bolt's diameter to each side (what tears out is that wide), and the least of them counts: on a slanted edge that is less than the middle's.
 */
export function clear(shape, h, dir, d) {
  const L = Math.hypot(...dir), u = [dir[0] / L, dir[1] / L], n = [-u[1], u[0]], p = [h.x, h.y];
  let lc = Infinity, to = null;
  for (const o of [0, d / 2 * 0.999, -d / 2 * 0.999]) {
    const from = cut({ ...h }, p, u, 0, false);   // the front of its own hole, on the middle line (as the Specification measures it)
    for (const [a, b] of shape.edges) {
      const A = [(a[0] - p[0]) * u[0] + (a[1] - p[1]) * u[1], (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1] - o], B = [(b[0] - p[0]) * u[0] + (b[1] - p[1]) * u[1], (b[0] - p[0]) * n[0] + (b[1] - p[1]) * n[1] - o];
      if (A[1] * B[1] > 0 || A[1] === B[1]) continue;
      const s = A[0] + (B[0] - A[0]) * A[1] / (A[1] - B[1]);
      if (s > 0 && s - from < lc - 1e-9) { lc = s - from; to = 'edge'; }
    }
    for (const q of shape.holes) {
      if (q === h || (Math.abs(q.x - h.x) < 0.1 && Math.abs(q.y - h.y) < 0.1)) continue;
      const s = cut(q, p, u, o, true);
      if (s !== null && s > 0 && s - from < lc - 1e-9) { lc = s - from; to = 'hole'; }
    }
  }
  return { lc: Math.max(0, lc), to };
}
