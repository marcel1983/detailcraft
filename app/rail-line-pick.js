/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-line-pick.js: the line of a railing by itself taken from beams of the model. No DOM.
 *
 *   lineOfBeams(parts, ids) → { pts: [[x, y, z] …] (world; the middle of the beams' tops, one after another), ring } or null when they are not one line from end to end
 *     parts = the built parts (build.js); beams that end short of each other at a column or a cope are joined where their middle lines meet
 */
import { toWorld } from './geom.js';

const GAP = 700, LEVEL = 2, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function lineOfBeams(parts, ids) {
  const segs = [];
  for (const id of ids) {
    const p = parts.find((q) => q.id === id && q.member); if (!p || p.curve || !p.profile || !p.frame) return null;
    if (Math.abs(p.frame.x[2]) > 0.95) return null;   // a column
    const up = Math.abs(p.frame.v[2]) * p.profile.depth / 2 + Math.abs(p.frame.u[2]) * p.profile.width / 2, at = (x) => { const w = toWorld(p.frame, x, 0, 0, p.voff || 0); return [w[0], w[1], w[2] + up]; };
    segs.push([at(0), at(p.length)]);
  }
  if (!segs.length) return null;
  const line = [segs.shift()];
  while (segs.length) {
    const tail = line[line.length - 1][1], head = line[0][0]; let best = null;
    segs.forEach((s, i) => { for (const [d, w, flip] of [[far(tail, s[0]), 'tail', false], [far(tail, s[1]), 'tail', true], [far(head, s[1]), 'head', false], [far(head, s[0]), 'head', true]]) if (!best || d < best.d - 1e-6) best = { d, w, flip, i }; });
    if (best.d > GAP) return null;
    const [s] = segs.splice(best.i, 1), q = best.flip ? [s[1], s[0]] : s; if (best.w === 'tail') line.push(q); else line.unshift(q);
  }
  /** Where two of them meet: their middle lines crossed, or half way between when they run on in one line. Null when they cannot be one line. */
  const meet = (a, b) => {
    const da = [a[1][0] - a[0][0], a[1][1] - a[0][1]], db = [b[1][0] - b[0][0], b[1][1] - b[0][1]], La = Math.hypot(...da), Lb = Math.hypot(...db), k = (da[0] * db[1] - da[1] * db[0]) / La / Lb; let p;
    if (Math.abs(k) < 0.02) { const off = Math.abs((b[0][0] - a[1][0]) * da[1] - (b[0][1] - a[1][1]) * da[0]) / La; if (off > 1 || da[0] * db[0] + da[1] * db[1] < 0) return null; p = [(a[1][0] + b[0][0]) / 2, (a[1][1] + b[0][1]) / 2]; } else { const t = ((b[0][0] - a[0][0]) * db[1] - (b[0][1] - a[0][1]) * db[0]) / (da[0] * db[1] - da[1] * db[0]); p = [a[0][0] + da[0] * t, a[0][1] + da[1] * t]; if (far(p, a[1]) > GAP || far(p, b[0]) > GAP) return null; }
    const zOf = (s, L) => s[0][2] + (s[1][2] - s[0][2]) * far(s[0], p) / L * Math.sign((p[0] - s[0][0]) * (s[1][0] - s[0][0]) + (p[1] - s[0][1]) * (s[1][1] - s[0][1]) || 1), za = zOf(a, La), zb = zOf(b, Lb); return Math.abs(za - zb) > LEVEL ? null : [...p, za];
  };
  const pts = [line[0][0]]; for (let i = 0; i + 1 < line.length; i++) { const p = meet(line[i], line[i + 1]); if (!p) return null; pts.push(p); }
  pts.push(line[line.length - 1][1]); let ring = false;
  if (line.length > 2 && far(pts[0], pts[pts.length - 1]) < GAP) { const p = meet(line[line.length - 1], line[0]); if (p) { pts[0] = p; pts[pts.length - 1] = p.slice(); ring = true; } }
  // points in the middle of one straight stretch are not corners
  const keep = pts.filter((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return true; const L = far(a, b), t = far(a, p) / (L || 1); return !(L > 1 && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L < 1 && Math.abs(p[2] - a[2] - (b[2] - a[2]) * t) < 0.5); });
  return { pts: keep, ring };
}
