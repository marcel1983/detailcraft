/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-section.js — a cold-formed channel or Z in an NC file. No DOM. Millimeters.
 *
 * DSTV NC, 7th edition 1998: the code C is a cold-formed channel, but the header has no line for its lips (p. 9), and a Z has no code. Any section can be
 * given with the code SO (special) and its outline in a PR block (p. 19), as the standard's own example of a Z purlin is (p. 17). So both are written that
 * way: PR in the Y, Z of p. 7, first quadrant, closed. The bends are short straight pieces with radius 0, as in that example: the standard's two
 * examples of PR run opposite ways round, so the sign of a radius would be a guess.
 * The section lies like the U of p. 7: Y = d/2 − v (from the top flange's outside down), Z = u + width/2. The web is then face v, the top flange
 * u (at Y = 0) and the bottom one o. An end cut at an angle is an SC block (p. 15): a point of the cut and the direction out of the steel, beside
 * the angles in the header. A piece with an SC has one for each end.
 *
 *   sectionFile(part) → { code, nums, skew, contours: [], holes, blocks, x0, length }
 */
import { endX } from './geom.js';
import { skewOf } from './nc-shape.js';
import { slotEnds } from './slot.js';

const f = (v, n = 12, d = 2) => (Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toFixed(d).padStart(n);

export function sectionFile(part) {
  const p = part.profile, w = p.width, h = p.depth, loop = p.loops[0], ends = loop.flatMap((q) => (part.endCuts ? [endX(part, 'start', ...q)] : [0])), far = loop.flatMap((q) => (part.endCuts ? [endX(part, 'end', ...q)] : [part.length]));
  const lo = Math.min(...ends), hi = Math.max(...far), x0 = part.endCuts ? lo : 0, length = part.endCuts ? hi - lo : part.length;
  let sec = loop.map(([u, v]) => [h / 2 - v, u + w / 2]);
  if (sec.reduce((s, q, i) => { const n = sec[(i + 1) % sec.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) < 0) sec = sec.reverse();
  sec = sec.filter((q, i) => Math.hypot(q[0] - sec[(i + 1) % sec.length][0], q[1] - sec[(i + 1) % sec.length][1]) > 0.006);
  const blocks = [{ type: 'PR', lines: [...sec, sec[0]].map(([y, z]) => '  +' + f(y) + f(z) + f(0)) }];
  if (part.endCuts) blocks.push({ type: 'SC', lines: ['start', 'end'].map((e) => {
    const c = part.endCuts[e] || { ku: 0, kv: 0 }, s = e === 'start' ? -1 : 1, n = [s, s * c.kv, -s * c.ku], l = Math.hypot(...n);   // out of the steel, in X, Y, Z: Y runs against v
    return '  ' + [endX(part, e, -w / 2, h / 2) - x0, 0, 0].map((v) => f(v)).join('') + n.map((v) => f(v / l, 11, 6)).join('');
  }) });
  const at = (hh, x, y) => (hh.face === 'web' ? ['v', x - x0, h / 2 - y] : [hh.face === 'top' ? 'u' : 'o', x - x0, y + w / 2]);
  const holes = part.holes.map((hh) => {
    if (!hh.slot) return [...at(hh, hh.x, hh.y), hh.d];
    const [a, b] = slotEnds(hh).map(([x, y]) => at(hh, x, y)), [s, e] = a[1] < b[1] - 0.005 || (Math.abs(a[1] - b[1]) <= 0.005 && a[2] <= b[2]) ? [a, b] : [b, a];
    const g = Math.atan2(e[2] - s[2], e[1] - s[1]) * 180 / Math.PI, up = Math.abs(g - 90) < 0.01;   // as nc1.js writes a slot
    return [...s, hh.d, up ? 0 : hh.slot.run, up ? hh.slot.run : 0, up || Math.abs(g) < 0.01 ? 0 : g];
  });
  return { code: 'SO', nums: [length, h, w, p.t, p.t, p.ri || 0, p.mass, p.perimeter / 1000], skew: skewOf(part), contours: [], holes, blocks, x0, length };
}
