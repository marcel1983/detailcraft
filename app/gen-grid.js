/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-grid.js — a portal frame on the lines of a grid (gen-portal.js): read from the first grid or a further one, turned too, and a grid made from it. No DOM.
 *
 *   A record's `on` says which: '<grid id>:<axis>', the grid's id empty for the first one, the axis whose lines the spans go from one to the next (x or y).
 *   gridChoices(state) → [on]        gridRead(state, on) → { origin [x, y], angle, spans, bays } or null
 *   Its first frame stands on the grid's first line, so bay 1 of the form is the grid's first.
 *   gridMoved(state, rec) → is the record no longer where its grid's lines are?       makeGrid(tx, rec, lines, { free }) → { on, swapped }: a further grid; or, when `free` (nothing in the
 *     model uses it: startingGrid) and the frames are square to it, the lines of the grid a new model starts with, in their place
 *   gridNames(state, rec, lines) → { frames: [name or ''], sides: [left, right] } or null: the grid lines the frames and the two walls stand on
 *   roofLevel(tx, rec, stats, name) → { name, z, all } or null      a level whose plan shows the roof, when none does; all: whether that one plan reaches over the whole of it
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
  // across y the spans run from the grid's last lettered line back to its first: so the frames, a quarter turn to the left of them, go from its first numbered line on
  const p = axis === 'x' ? gridPoint(g, x[0].at, y[0].at) : gridPoint(g, x[0].at, y[y.length - 1].at);
  return { origin: [r3(p[0]), r3(p[1])], angle: ((turn + (axis === 'x' ? 0 : 270)) % 360 + 360) % 360, spans: words(axis === 'x' ? steps(x) : steps(y).reverse()), bays: words(axis === 'x' ? steps(y) : steps(x)) };
}
export function gridMoved(state, rec) {
  if (!rec.on) return false;
  const g = gridRead(state, rec.on); if (!g) return true;
  const eq = (a, b) => { const p = spacings(a), q = spacings(b); return !!p && !!q && p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) < 0.5); };
  return Math.hypot(g.origin[0] - rec.origin[0], g.origin[1] - rec.origin[1]) > 0.5 || Math.abs(((g.angle - rec.angle + 540) % 360) - 180) > 0.001 || !eq(g.spans, rec.spans) || !eq(g.bays, rec.bays);
}
const letter = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
/** The grid a new model starts with, as it was given (model.js starterState), in a model where nothing stands on it. */
export function startingGrid(s, own = () => false) {
  const is = (l, labels, at) => l.length === at.length && l.every((g, i) => g.label === labels[i] && g.at === at[i] && g.depth === undefined);
  const some = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.values(v).some(some) : false);
  return is(s.grids.x, ['1', '2', '3'], [0, 6000, 12000]) && is(s.grids.y, ['A', 'B'], [0, 6000]) && !s.gridLevels && s.members.every(own) && !['footings', 'stairs', 'plant', 'moreGrids', 'workPlanes', 'annots', 'userViews', 'backgrounds', 'refModels', 'pointClouds', 'issues', 'rc'].some((k) => some(s[k]));
}
export function makeGrid(tx, rec, lines, { free = false } = {}) {
  const [ox, oy] = rec.origin, q = Math.round(rec.angle / 90) % 4;
  if (free && Math.abs(rec.angle - 90 * Math.round(rec.angle / 90)) < 1e-9 && Math.max(lines.x.length, lines.y.length) <= 60) {
    const line = (list, o, s, name) => list.map((v) => r3(o + s * v)).sort((a, b) => a - b).map((at, i) => ({ label: name(i), at })), num = (i) => String(i + 1);
    tx.setGrids(q % 2 ? { x: line(lines.y, ox, q === 1 ? -1 : 1, num), y: line(lines.x, oy, q === 1 ? 1 : -1, letter) } : { x: line(lines.x, ox, q ? -1 : 1, num), y: line(lines.y, oy, q ? -1 : 1, letter) });
    return { on: q === 0 ? ':x' : q === 3 ? ':y' : '', swapped: true };
  }
  const names = new Set((tx.s.moreGrids || []).map((g) => g.name.toUpperCase())); let name = 'P'; for (let i = 2; names.has(name); i++) name = 'P' + i;
  return { on: tx.putGrid({ name, kind: 'rect', at: rec.origin.slice(0, 2), turn: rec.angle, cross: 90, x: lines.x.map((at, i) => ({ label: String(i + 1), at })), y: lines.y.map((at, i) => ({ label: letter(i), at })) }) + ':x', swapped: false };
}
export function gridNames(state, rec, lines) {
  if (!lines) return null; const a = rec.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), W = (x, y) => [rec.origin[0] + c * x - s * y, rec.origin[1] + s * x + c * y], grids = gridsOf(state).filter(straight);
  /** The name of a grid's line that goes through both points. */
  const named = (p, q) => {
    for (const g of grids) for (const [axis, across] of [['x', 'y'], ['y', 'x']]) for (const l of g[axis]) {
      const u = axis === 'x' ? gridPoint(g, l.at, g[across][0].at) : gridPoint(g, g[across][0].at, l.at), v = axis === 'x' ? gridPoint(g, l.at, g[across][0].at + 1000) : gridPoint(g, g[across][0].at + 1000, l.at);
      if ([p, q].every((w) => Math.abs((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])) / 1000 < 1)) return (g.pre || '') + l.label;
    }
    return '';
  };
  const X = lines.x, Y = lines.y, L = X[X.length - 1], N = Y[Y.length - 1], out = { frames: Y.map((y) => named(W(0, y), W(L, y))), sides: [0, L].map((x) => named(W(x, 0), W(x, N))) };
  return [...out.frames, ...out.sides].some(Boolean) ? out : null;
}
const BAND = 1000;   // how far a level's plan looks up and down at most (drawings.js planSheet)
export function roofLevel(tx, rec, stats, name) {
  const lv = [...tx.s.levels].sort((a, b) => a.z - b.z), lo = rec.origin[2] + rec.h, hi = rec.origin[2] + stats.ridge + 250, seen = (z, below, above) => z - Math.min(BAND, (z - below) / 2) <= lo + 60 && z + Math.min(BAND, (above - z) / 2) >= hi;
  if (lv.some((l, i) => seen(l.z, lv[i - 1]?.z ?? -Infinity, lv[i + 1]?.z ?? Infinity))) return null;
  const z = Math.ceil(Math.max(lo, hi - BAND) / 10 - 1e-6) * 10; if (lv.some((l) => Math.abs(l.z - z) < 1)) return null;
  let n = name; for (let i = 2; lv.some((l) => l.name === n); i++) n = name + ' ' + i;
  tx.setLevels([...lv.map((l) => ({ ...l })), { name: n, z }]); const below = lv.filter((l) => l.z < z).pop()?.z ?? -Infinity, above = lv.find((l) => l.z > z)?.z ?? Infinity;
  return { name: n, z, all: seen(z, below, above) };
}
