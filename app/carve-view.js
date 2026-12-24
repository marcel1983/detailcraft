/* SPDX-License-Identifier: Apache-2.0 */
/**
 * carve-view.js — a member with cuts of any shape (block-cut.js) on its drawings: its edges are taken from the steel that is left, seen square to one of
 * its sides, those behind it dashed. No DOM. Millimeters.
 *
 *   carveLook(part, view) → null when it has no such cut, or [{ pts: [[x, y], [x, y]], hidden }]   view: 'front' (y along v), 'top' or 'bottom' (y along u)
 */
import { partSolid, viewOf } from './solidview.js';
import { carved } from './block-cut.js';
import { mul, add } from './geom.js';

const SEEN = new WeakMap();
export function carveLook(part, view) {
  if (!carved(part) || part.profile.kind === 'PL') return null;
  const had = SEEN.get(part)?.[view]; if (had) return had;
  const f = part.frame, L = part.length, R = Math.hypot(part.profile.width, part.profile.depth), up = view === 'front' ? f.v : view === 'bottom' ? mul(f.u, -1) : f.u, N = view === 'front' ? mul(f.u, -1) : view === 'bottom' ? mul(f.v, -1) : f.v;
  const V = viewOf([partSolid(part)], { o: add(f.o, mul(f.v, part.voff || 0)), R: f.x, U: up, N, win: [-10, L + 10, -R, R], behind: part.id, step: Math.max(5, L / 400) });
  const flip = view === 'bottom' ? -1 : 1, line = (hidden) => (l) => ({ pts: l.map(([x, y]) => [x, y * flip]), hidden }), out = [...V.lines.map(line(false)), ...V.hidden.map(line(true))];
  SEEN.set(part, { ...SEEN.get(part), [view]: out });
  return out;
}
