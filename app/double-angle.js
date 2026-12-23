/* SPDX-License-Identifier: Apache-2.0 */
/**
 * double-angle.js — the double angle '2L': one member made of two equal angles back to back, a gap apart (the gusset between them). No DOM. Millimeters.
 *
 * Its name says it all, as the AISC Manual writes it: 2L4x4x3/8x3/8 is two L4x4x3/8 with 3/8 in. between them. Unequal legs end in LLBB (long legs back
 * to back) or SLBB (short ones); without either, the long ones. The gap of a US angle is in inches unless it ends in MM (2L4x4x3/8x12MM); a metric angle's is in mm.
 *
 * Section: the backs are square to u, so the gusset lies along v; the outstanding legs are at the bottom. Its outline is one loop round both angles, joined by a
 * seam without width, so its area, its middle and whether a point is in it come out right wherever an outline is read.
 * In a build it is two parts, each an angle with its own frame, length, holes, mark and drawing (twoAngles): the member's own id, and that id with TWIN after it,
 * turned end for end, so that the two are the same piece whenever their holes are.
 *
 *   readDouble(name, angle) → the section (before profiles.js finishes it) or null; angle(name) → a finished angle
 *   doubleName(angle, gap, slbb) → its name
 *   twoAngles(P, f, voff, a, b) → [{ suffix, frame, rotation, start, end }] for the pair cut from a to b along the line of the frame f
 *   legFace(P)  the hole face of the back to back legs on each angle
 */
import { frame, add, mul, dot } from './geom.js';

export const TWIN = '.2';
const RE = /^2(L.+)X(\d+(?:\.\d+)?|\d+\/\d+|\d+-\d+\/\d+)(MM)?(LLBB|SLBB)?$/;
export const DOUBLE_RE = /^2L\s*\d/i;
const r2 = (v) => Math.round(v * 100) / 100;

const inch = (s) => { const [a, b] = s.includes('-') ? s.split('-') : ['0', s], [n, d] = b.split('/'); return Number(a) + (d ? n / d : Number(n)); };

export function readDouble(name, angle) {
  const m = String(name).toUpperCase().replace(/\s+/g, '').match(RE), leg = m && angle(m[1]);
  if (!leg || leg.kind !== 'L' || /^2L/i.test(leg.name)) return null;
  const us = leg.source === 'aisc', gap = us && !m[3] ? inch(m[2]) * 25.4 : Number(m[2]);
  if (!(gap >= 0) || gap > 100) return null;
  const h = leg.h ?? leg.b, even = h === leg.b, slbb = m[4] === 'SLBB' && !even, back = slbb ? Math.min(h, leg.b) : Math.max(h, leg.b), out = slbb ? Math.max(h, leg.b) : Math.min(h, leg.b), g = gap / 2, y = -back / 2, t = leg.t;
  // from the seam at the bottom of the right angle round it, and round the left one
  const loop = [[g, y], [g + out, y], [g + out, y + t], [g + t, y + t], [g + t, y + back], [g, y + back], [g, y], [-g, y], [-g, y + back], [-g - t, y + back], [-g - t, y + t], [-g - out, y + t], [-g - out, y], [-g, y]];
  return { name: doubleName(leg, gap, slbb), family: '2L', kind: '2L', source: leg.source, leg, gap, slbb, t, back, out, loops: [loop], area: 2 * leg.area, ...(leg.massPub !== undefined ? { massPub: 2 * leg.massPub } : {}) };
}
export function doubleName(leg, gap, slbb = false) {
  const us = leg.source === 'aisc', six = gap / 25.4 * 16, base = us ? leg.name : 'L' + leg.name.replace(/^[A-Z]+/i, '').replace(/\.0$/, ''), uneven = (leg.h ?? leg.b) !== leg.b;
  let g = String(r2(gap));
  if (us) {
    if (Math.abs(six - Math.round(six)) > 0.005) g += 'MM';
    else { let n = Math.round(six) % 16, d = 16; const w = Math.floor(Math.round(six) / 16); while (n && n % 2 === 0) { n /= 2; d /= 2; } g = n ? (w ? w + '-' : '') + n + '/' + d : String(w); }
  }
  return '2' + base + 'x' + g + (uneven ? (slbb ? 'SLBB' : 'LLBB') : '');
}
export const legFace = (P) => (P.slbb ? 'bottom' : 'web');

export function twoAngles(P, f, voff, a, b) {
  const L = b - a, off = P.gap / 2 + P.out / 2;
  // long legs back to back the first angle is the right one, seen along the member; short legs, the left one: the one that is not turned end for end
  const sides = P.slbb ? [{ u: -off, x: 1, U: f.v, V: mul(f.u, -1) }, { u: off, x: -1, U: f.v, V: f.u }] : [{ u: off, x: 1, U: f.u, V: f.v }, { u: -off, x: -1, U: mul(f.u, -1), V: f.v }];
  return sides.map((s, i) => {
    const at = (x) => add(add(f.o, mul(f.x, x)), add(mul(f.u, s.u), mul(f.v, voff))), start = at(s.x > 0 ? a : b), end = at(s.x > 0 ? b : a), g = frame(start, end, 0);
    return { suffix: i ? TWIN : '', frame: { o: start, x: mul(f.x, s.x), u: s.U, v: s.V, len: L }, rotation: Math.atan2(-dot(s.V, g.u), dot(s.V, g.v)) * 180 / Math.PI + 0, start, end };
  });
}
