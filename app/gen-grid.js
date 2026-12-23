/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-grid.js — a portal frame on the lines of a grid (gen-portal.js): read from the first grid or a further one, turned too, and a grid made from it. No DOM.
 *
 *   A record's `on` says which: '<grid id>:<axis>', the grid's id empty for the first one, the axis whose lines the spans go from one to the next (x or y).
 *   gridChoices(state) → [on]        gridRead(state, on) → { origin [x, y], angle, spans, bays } or null
 *   gridMoved(state, rec) → is the record no longer where its grid's lines are?       makeGrid(tx, rec, lines) → the new grid's `on`
 */
import { gridsOf, gridPoint } from './grids.js';
import { r3, spacings } from './gen-kit.js';

export const ON = /^(a\d{1,16})?:[xy]$/;
const straight = (g) => g.kind !== 'radial' && Math.abs((g.cross ?? 90) - 90) < 1e-6 && g.x.length > 1 && g.y.length > 1;
export const gridChoices = (state) => gridsOf(state).filter(straight).flatMap((g) => [g.id + ':x', g.id + ':y']);
const steps = (l) => l.slice(1).map((g, i) => r3(g.at - l[i].at));
const words = (list) => { const out = []; for (const d of list) { const l = out[out.length - 1]; if (l && l.d === d) l.n++; else out.push({ d, n: 1 }); } return out.map((q) => (q.n > 1 ? q.n + 'x' + q.d : String(q.d))).join(' '); };
export function gridRead(state, on) {
  if (!ON.test(on || '')) return null;
  const [id, axis] = on.split(':'), g = gridsOf(state).find((q) => (q.id || '') === id); if (!g || !straight(g)) return null;
  const turn = g.turn || 0, x = [...g.x].sort((a, b) => a.at - b.at), y = [...g.y].sort((a, b) => a.at - b.at);
  // across y the frames' own y runs against the grid's x: the first frame is on its last line
  const p = axis === 'x' ? gridPoint(g, x[0].at, y[0].at) : gridPoint(g, x[x.length - 1].at, y[0].at);
  return { origin: [r3(p[0]), r3(p[1])], angle: ((turn + (axis === 'x' ? 0 : 90)) % 360 + 360) % 360, spans: words(axis === 'x' ? steps(x) : steps(y)), bays: words(axis === 'x' ? steps(y) : steps(x).reverse()) };
}
export function gridMoved(state, rec) {
  if (!rec.on) return false;
  const g = gridRead(state, rec.on); if (!g) return true;
  const eq = (a, b) => { const p = spacings(a), q = spacings(b); return !!p && !!q && p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) < 0.5); };
  return Math.hypot(g.origin[0] - rec.origin[0], g.origin[1] - rec.origin[1]) > 0.5 || Math.abs(((g.angle - rec.angle + 540) % 360) - 180) > 0.001 || !eq(g.spans, rec.spans) || !eq(g.bays, rec.bays);
}
const letter = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
export function makeGrid(tx, rec, lines) {
  const names = new Set((tx.s.moreGrids || []).map((g) => g.name.toUpperCase())); let name = 'P'; for (let i = 2; names.has(name); i++) name = 'P' + i;
  return tx.putGrid({ name, kind: 'rect', at: rec.origin.slice(0, 2), turn: rec.angle, cross: 90, x: lines.x.map((at, i) => ({ label: String(i + 1), at })), y: lines.y.map((at, i) => ({ label: letter(i), at })) }) + ':x';
}
