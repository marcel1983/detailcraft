/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/trim-body.js — a trim as faces and lines: what the 3D view draws of it and what a click hits. Pure: no DOM, no three.js. Millimetres, in the axes of the model.
 *
 *   trimBody(q, d, d2) → { faces: [[[x, y, z] × 4]], lines: [[[x, y, z], [x, y, z]]] }
 *     q     one of made.trims (trim-build.js)        d    how high the ribs of the sheets it lies on are        d2   the same of the surface beside it; null: there are no sheets there
 *   sectionAt(q, d, d2) → [[x, y]]     the corners of its section: x away from the surface, from the line of the edge on; y out of it
 *   OFF      how far off the steel the sheets are drawn        WING   how wide each side of a cap with ribs is drawn
 *   rayAt(faces, o, v) → { t, n } | null      where a ray from o along v meets them first, in lengths of v, and the face there
 *
 * It goes straight from one end of its edge to the other and ends square: two that meet at a corner cross, as they do before somebody cuts them on site. Laps and hems are not drawn. One with the ribs of the sheet is drawn flat: how it is pressed nobody said.
 */
import { dot, sub, cross } from '../geom.js';

export const OFF = 5, WING = 225;
const CLEAR = 3, UNDER = 2, RAD = Math.PI / 180;   // mm: the sheets are drawn 5 off the steel (cover-view.js); a trim lies 3 over their ribs, or between the two. In a valley it lies under the sheets of both slopes

export function sectionAt(q, d = 0, d2 = null) {
  const legs = q.rib ? [[WING, 0], [WING, -q.turn]] : q.legs; if (!legs?.length) return [];
  const P = [[0, 0]]; for (const [l, a] of legs) { const [x, y] = P.at(-1); P.push([x + l * Math.cos(a * RAD), y + l * Math.sin(a * RAD)]); }
  const at = Math.min((q.bend || 2) - 1, legs.length), y = q.seat === 'under' ? UNDER : OFF + d + CLEAR, y2 = q.edge === 'valley' && q.seat === 'under' ? UNDER : d2 === null ? 0 : OFF + d2 + CLEAR, turn = legs[at] ? legs[at][1] - legs[at - 1][1] : 0, s = Math.sin(Math.abs(turn) * RAD), down = Math.sin(turn * RAD) <= 0;
  // the corner lies over both surfaces: where a line `y` over the one meets a line `y2` over the other
  const x = Math.abs(s) < 0.02 ? 0 : (y2 - y * Math.cos(turn * RAD)) / s * (down ? 1 : -1), most = y + y2, c = P[at]; return P.map((p) => [p[0] - c[0] + Math.max(-most, Math.min(most, x)), p[1] - c[1] + y]);
}
export function trimBody(q, d = 0, d2 = null) {
  const S = sectionAt(q, d, d2), put = (o, [x, y]) => o.map((v, i) => v + q.out[i] * x + q.normal[i] * y), A = S.map((p) => put(q.a, p)), B = S.map((p) => put(q.b, p)), legs = S.slice(1).map((_, i) => i);
  return { faces: legs.map((i) => [A[i], B[i], B[i + 1], A[i + 1]]), lines: [...S.map((_, i) => [A[i], B[i]]), ...legs.flatMap((i) => [[A[i], A[i + 1]], [B[i], B[i + 1]]])] };
}

export function rayAt(faces, o, v) {
  let best = null; for (const [a, b, , d] of faces) {   // each is a rectangle
    const e = sub(b, a), f = sub(d, a), n = cross(e, f), k = dot(n, v); if (Math.abs(k) < 1e-9) continue; const t = dot(n, sub(a, o)) / k; if (!(t > 0) || (best && t >= best.t)) continue;
    const p = sub(o.map((c, i) => c + v[i] * t), a), x = dot(p, e) / dot(e, e), y = dot(p, f) / dot(f, f); if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { const l = Math.hypot(...n); best = { t, n: n.map((c) => c / l) }; }
  }
  return best;
}
