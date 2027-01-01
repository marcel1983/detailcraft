/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/stop-body.js — a pour stop as faces and lines, as trim-body.js does of a trim: for the 3D view, a click, a section, and whoever needs its place. Pure: no DOM, no three.js. Millimetres, in the axes of the model.
 *
 *   stopSection(q) → [[x, z]]      its corners from the inside: x into the concrete from its edge, z over the flange. While nobody knows the overhang, with its leg alone. [] of a plate edge: that is a member
 *   stopBody(q, off = 0) → { faces: [[[x, y, z] × 4]], lines: [[[x, y, z], [x, y, z]]] }      q: one of made.stops (stops.js)        off: so much higher, where a view would not tell it from the flange
 *        An outer corner is mitred, an inner one is square. A line across it where two pieces are butted. Thickness is not drawn
 */
import { STOP } from './stop-rec.js';

const RAD = Math.PI / 180;
export function stopSection(q) {
  if (q.kind === 'plate') return []; const legs = q.legs || [[q.leg, 0], [q.high, 90], ...(q.lip > 0 ? [[q.lip, -135]] : [])], P = [[legs[0][0], 0]]; for (const [l, a] of legs) { const [x, z] = P.at(-1); P.push([x - l * Math.cos(a * RAD), z + l * Math.sin(a * RAD)]); } return P.map((p) => p.map((v) => Math.round(v * 1000) / 1000 + 0));
}
export function stopBody(q, off = 0) {
  const S = stopSection(q); if (!S.length || !(q.len > 0)) return { faces: [], lines: [] }; const d = q.b.map((v, i) => (v - q.a[i]) / q.len), put = (u, [x, z]) => q.a.map((v, i) => v + d[i] * u + q.in[i] * x + (i === 2 ? z + off : 0)), cut = q.miter.map((a) => Math.tan(Math.min(80, a) * RAD));
  const from = (x) => Math.min(x * cut[0], q.len), to = (x) => Math.max(from(x), q.len - x * cut[1]), A = S.map((p) => put(from(p[0]), p)), B = S.map((p) => put(to(p[0]), p)), legs = S.slice(1).map((_, i) => i), joints = []; for (let u = q.stock || STOP.stock; u < q.len - 1; u += q.stock || STOP.stock) joints.push(u);
  return { faces: legs.map((i) => [A[i], B[i], B[i + 1], A[i + 1]]), lines: [...S.map((_, i) => [A[i], B[i]]), ...legs.flatMap((i) => [[A[i], A[i + 1]], [B[i], B[i + 1]], ...joints.filter((u) => [i, i + 1].every((k) => u >= from(S[k][0]) && u <= to(S[k][0]))).map((u) => [put(u, S[i]), put(u, S[i + 1])])])] };
}
