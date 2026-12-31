/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; the app words them */
/**
 * cover/legs.js — a bent sheet as a row of straight legs: what a sheet with a shape of its own is made of, and what a trim is made of. It knows nothing of ribs, laps or roofs. Pure: no DOM, no words. Millimetres, degrees.
 *
 *   legs = [[length, angle], …]    angle: which way the leg goes: 0 along the sheet, 90 up, -90 down, 180 back. Lengths are along the middle of the thickness, from corner to corner
 *   checkLegs(raw, { back }) → { ok, legs, pts } | { why, vars }     untrusted. back: how far it may run back, in mm, or absent: any way it likes (a trim)
 *     why: 'legs' none, or too many · 'leg' {n} its length or its angle · 'fold' {n} it lies flat on the leg before it · 'cross' {a, b} two legs cross or touch · 'back' {n} it runs back too far
 *   pointsOf(legs) → [[x, y], …]      its corners: the lowest is at 0, and so is the one farthest to the left
 *   legsFrom(pts) → legs              boxOf(pts) → { wide, high }
 *   flatWidth(legs) → mm              the width of the flat sheet it is bent from. HOW A BEND COUNTS: as a sharp corner, with nothing taken off. A round bend needs a little less: of radius R (at the middle of the
 *                                     thickness) and turn a it is R (2 tan(a / 2) - a) less, which for a 45 degree bend of 5 mm is 0.2 mm. An outline with round bends, from a drawing, is counted as it is drawn
 *   bendsOf(legs) → [{ n, turn }]     the corners: before leg n, and how far it turns (up is more than 0)
 *   flipped(legs)  reversed(legs)     upside down; from right to left
 *   repeated(legs, n) → the same legs n times, one after the other
 *   simplify(pts, tol) → pts          fewer corners, none of them farther than tol from where the line was
 */
export const LEGS = Object.freeze({ most: 300, min: 0.5, max: 5000, gap: 0.1 });   // gap: two legs nearer than this touch
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, isNum = (v) => typeof v === 'number' && Number.isFinite(v), no = (why, vars = {}) => ({ why, vars }), RAD = Math.PI / 180;
/** From -180 (not reached) to 180. */
const turned = (a) => { const v = ((a % 360) + 360) % 360; return r3(v > 180 ? v - 360 : v); };

export function pointsOf(legs) {
  const P = [[0, 0]]; for (const [l, a] of legs) { const [x, y] = P.at(-1); P.push([x + l * Math.cos(a * RAD), y + l * Math.sin(a * RAD)]); }
  const x0 = Math.min(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])); return P.map(([x, y]) => [r3(x - x0), r3(y - y0)]);
}
export const legsFrom = (pts) => pts.slice(1).map((p, i) => { const q = pts[i]; return [r3(Math.hypot(p[0] - q[0], p[1] - q[1])), turned(Math.atan2(p[1] - q[1], p[0] - q[0]) / RAD)]; });
export const boxOf = (pts) => { const of = (k) => { const v = pts.map((p) => p[k]); return r3(Math.max(...v) - Math.min(...v)); }; return { wide: of(0), high: of(1) }; };
export const flatWidth = (legs) => r3(legs.reduce((s, [l]) => s + l, 0));
export const bendsOf = (legs) => legs.slice(1).map(([, a], i) => ({ n: i + 2, turn: turned(a - legs[i][1]) })).filter((b) => Math.abs(b.turn) > 0.01);
export const flipped = (legs) => legs.map(([l, a]) => [l, turned(-a)]);
export const repeated = (legs, n) => Array.from({ length: Math.max(1, Math.round(n)) }, () => legs.map((l) => [...l])).flat().slice(0, LEGS.most);
export const reversed = (legs) => [...legs].reverse().map(([l, a]) => [l, turned(-a)]);

const off = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - k * x, p[1] - a[1] - k * y); };
function apart(a, b, c, d) {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  return Math.min(off(a, c, d), off(b, c, d), off(c, a, b), off(d, a, b));
}

export function checkLegs(x, { back = null } = {}) {
  if (!Array.isArray(x) || !x.length || x.length > LEGS.most) return no('legs', { most: LEGS.most });
  const legs = []; for (const q of x) {
    if (!Array.isArray(q) || !isNum(q[0]) || !isNum(q[1]) || q[0] < LEGS.min || q[0] > LEGS.max || Math.abs(q[1]) > 360) return no('leg', { n: legs.length + 1, min: LEGS.min, max: LEGS.max });
    legs.push([r3(q[0]), turned(q[1])]);
  }
  const pts = pointsOf(legs);
  for (let i = 1; i < legs.length; i++) if (Math.abs(turned(legs[i][1] - legs[i - 1][1])) > 179.5) return no('fold', { n: i + 1 });
  for (let i = 0; i < legs.length; i++) for (let j = i + 2; j < legs.length; j++) if (apart(pts[i], pts[i + 1], pts[j], pts[j + 1]) < LEGS.gap) return no('cross', { a: i + 1, b: j + 1 });
  if (back !== null) { let far = pts[0][0]; for (let i = 1; i < pts.length; i++) { far = Math.max(far, pts[i][0]); if (far - pts[i][0] > back + 0.01) return no('back', { n: i, max: r3(back) }); } }
  return { ok: true, legs, pts };
}

export function simplify(pts, tol) {
  const keep = new Set([0, pts.length - 1]), left = [[0, pts.length - 1]];
  while (left.length) { const [a, b] = left.pop(); let far = tol, at = -1; for (let i = a + 1; i < b; i++) { const d = off(pts[i], pts[a], pts[b]); if (d > far) { far = d; at = i; } } if (at > 0) { keep.add(at); left.push([a, at], [at, b]); } }
  return pts.filter((_, i) => keep.has(i));
}
