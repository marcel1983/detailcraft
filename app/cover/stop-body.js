/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/stop-body.js — a pour stop as faces and lines, as trim-body.js does of a trim: for the 3D view, a click, a section, and whoever needs its place. Pure: no DOM, no three.js. Millimetres, in the axes of the model.
 *
 *   stopSection(q) → [[x, z]]      its corners from the inside: x into the concrete from its edge, z over the flange. While nobody knows the overhang, with its leg alone. [] of a plate edge: that is a member
 *   stopBody(q, off = 0) → { faces: [[[x, y, z] × 4]], lines: [[[x, y, z], [x, y, z]]] }      q: one of made.stops (stops.js)        off: so much higher, where a view would not tell it from the flange
 *        An outer corner is mitred, an inner one is square. A line across it where two pieces are butted. Thickness is not drawn
 *   stopSkin(q, k, g) → faces      the same, k further into the concrete (less than 0: further out), each leg g shorter at its four sides: for the clash check (cover-clash.js). A leg no longer than that has none
 */
import { STOP } from './stop-rec.js';

const RAD = Math.PI / 180;
export function stopSection(q) {
  if (q.kind === 'plate') return []; const legs = q.legs || [[q.leg, 0], [q.high, 90], ...(q.lip > 0 ? [[q.lip, -135]] : [])], P = [[legs[0][0], 0]]; for (const [l, a] of legs) { const [x, z] = P.at(-1); P.push([x - l * Math.cos(a * RAD), z + l * Math.sin(a * RAD)]); } return P.map((p) => p.map((v) => Math.round(v * 1000) / 1000 + 0));
}
/** Where a place of its section is in the model, and how far along the edge it goes at a corner. */
export function stopAt(q, off = 0) {
  const d = q.b.map((v, i) => (v - q.a[i]) / q.len), cut = q.miter.map((a) => Math.tan(Math.min(80, a) * RAD)), from = (x) => Math.min(x * cut[0], q.len);
  return { put: (u, [x, z]) => q.a.map((v, i) => v + d[i] * u + q.in[i] * x + (i === 2 ? z + off : 0)), from, to: (x) => Math.max(from(x), q.len - x * cut[1]) };
}
export function stopSkin(q, k, g) {
  const S = stopSection(q); if (!S.length || !(q.len > 0)) return []; const { put, from, to } = stopAt(q);
  return S.slice(1).flatMap((b, i) => { const a = S[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (!(l > 2 * g)) return []; const P = [[a, g], [b, -g]].map(([p, v]) => [p[0] + d[0] * v, p[1] + d[1] * v]), ends = P.map(([x]) => [from(x) + g, to(x) - g]); return ends.some(([u, v]) => v <= u) ? [] : [[[ends[0][0], P[0]], [ends[0][1], P[0]], [ends[1][1], P[1]], [ends[1][0], P[1]]].map(([u, [x, z]]) => put(u, [x + d[1] * k, z - d[0] * k]))]; });
}
export function stopBody(q, off = 0) {
  const S = stopSection(q); if (!S.length || !(q.len > 0)) return { faces: [], lines: [] }; const { put, from, to } = stopAt(q, off);
  const A = S.map((p) => put(from(p[0]), p)), B = S.map((p) => put(to(p[0]), p)), legs = S.slice(1).map((_, i) => i), joints = []; for (let u = q.stock || STOP.stock; u < q.len - 1; u += q.stock || STOP.stock) joints.push(u);
  return { faces: legs.map((i) => [A[i], B[i], B[i + 1], A[i + 1]]), lines: [...S.map((_, i) => [A[i], B[i]]), ...legs.flatMap((i) => [[A[i], A[i + 1]], [B[i], B[i + 1]], ...joints.filter((u) => [i, i + 1].every((k) => u >= from(S[k][0]) && u <= to(S[k][0]))).map((u) => [put(u, S[i]), put(u, S[i + 1])])])] };
}
