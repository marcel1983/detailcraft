/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/section.js — the section modulus of an angle welded round a tank together with the strip of shell the standard lets one count with it, about the upright axis: what a ring has against the wind. Worked out from its
 * rectangles, without the fillets of the angle. This way it gives every figure of tables 5.19a (details b, c and d) of API 650, 13th ed. No DOM. Millimeters.
 *
 *   ringZ({ a, b, t }, ts, above, below) → mm³       b: the level leg, its toe on the shell; a: the other leg, hanging from its outer edge; ts: the shell; above, below: the shell over the upper face and under the lower one
 *   edgeZ({ a, b, t }, ts, below, up, most) → mm³    a: the leg along the shell, b: the level one at its top, that stands `up` over the edge of the shell; below: the shell under its toe; most: how much of the leg a counts, when that gives less (without a piece near the shell the modulus can come out larger)
 *   pick(list, z(angle), need, least) → the lightest angle of [{ name, a, b, t, kg }] that has it, or null       least: [leg, thickness] it may not be under; none whose level leg is over 16 t, for that one needs supports
 */
const rect = (h, x0, x1) => ({ A: h * (x1 - x0), x: (x0 + x1) / 2, I: h * (x1 - x0) ** 3 / 12, x0, x1 });
function modulus(list) {
  const p = list.filter((q) => q.A > 0), A = p.reduce((s, q) => s + q.A, 0), x = p.reduce((s, q) => s + q.A * q.x, 0) / A, I = p.reduce((s, q) => s + q.I + q.A * (q.x - x) ** 2, 0), lo = Math.min(...p.map((q) => q.x0)), hi = Math.max(...p.map((q) => q.x1)); return I / Math.max(hi - x, x - lo);
}
export const ringZ = ({ a, b, t }, ts, above, below) => modulus([rect(Math.max(0, above) + t + Math.max(0, below), -ts, 0), rect(t, 0, b), rect(a - t, b - t, b)]);
export const edgeZ = ({ a, b, t }, ts, below, up = 0, most = Infinity) => Math.min(...[a, Math.min(a, most)].map((leg) => modulus([rect(Math.max(0, a - up) + Math.max(0, below), -ts, 0), rect(leg - t, 0, t), rect(t, 0, b)])));
/** A level leg over 16 times its thickness has to be held (5.9.4). */
export const BRACE = 16;
export function pick(list, z, need, least = null) {
  let best = null; for (const q of list) if (q.b <= BRACE * q.t + 1e-6 && (!least || (Math.min(q.a, q.b) + 0.005 >= least[0] && q.t + 0.005 >= least[1])) && (!best || q.kg < best.kg - 1e-9 || (Math.abs(q.kg - best.kg) <= 1e-9 && q.name < best.name)) && z(q) >= need) best = q; return best;
}
