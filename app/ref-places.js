/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-places.js — where a background (ref-rec.js) can lie in a model with further grids and named work planes, and how that is said. No DOM. Millimeters.
 *
 *   placesOf(state, own) → [[value, label, plane]]      the levels; both sides of every straight grid line, of the first grid and the further ones; the named
 *                                                       planes; own: the work plane in use when it has no name ({ P, name })
 *   samePlane(a, b)                                     one plane, seen from either side
 *   homeOf(state, plane) → { key, side, label } | null  what of the model the plane is: key as work-plane.js planeAt has it; side 1: seen from behind
 *   whereSays(state, plane) → text                      the same for the lists, or that nothing of the model is there now
 *   workOf(plane) → PLANE                               as a work plane to draw in
 *   spotsOf(state, plane) → [[value, label]]            where on it a drawing can be put: 'zero', 'middle', and on a level the zero of each further grid
 *   spotAt(state, plane, value, half) → { x, y, rot, on: 'zero' | 'middle' }     on: which point of the drawing goes there; half: half its height, mm
 */
import { t } from './i18n.js';
import { dot, sub, cross } from './geom.js';
import { gridsOf, straightLines, standsOn } from './grids.js';
import { linePlane, makePlane, planeAt, upright } from './work-plane.js';
import { lieOn, planeOfLevel } from './ref-rec.js';

const flat = ({ o, u, v }) => ({ o: [...o], u: [...u], v: [...v] }), back = (P) => ({ o: [...P.o], u: P.u.map((x) => -x + 0), v: [...P.v] });
const normal = (P) => cross(P.u, P.v);
export function samePlane(a, b) { const n = normal(b); return Math.abs(dot(normal(a), n)) > 1 - 1e-9 && Math.abs(dot(sub(a.o, b.o), n)) < 0.5; }

function all(state) {
  const out = state.levels.map((l, i) => ({ key: 'z:' + i, value: 'L' + i, side: 0, label: t('bg.on.level', { name: l.name, z: String(Math.round(l.z)) }), plane: planeOfLevel(l.z) })), at = { x: 0, y: 0 };
  const lines = straightLines(state), main = [...lines.filter((l) => l.G.main && l.axis === 'y'), ...lines.filter((l) => l.G.main && l.axis === 'x')];
  for (const l of [...main, ...lines.filter((q) => !q.G.main)]) {
    const P = flat(linePlane(l)), n = l.G.main ? l.axis + at[l.axis]++ : l.key;
    for (const side of [0, 1]) out.push({ key: l.key, value: n + '.' + side, side, label: t((l.G.main && l.axis === 'y' ? 'bg.on.y' : 'bg.on.x') + side, { label: l.say }), plane: side ? back(P) : P });
  }
  for (const w of state.workPlanes || []) out.push({ key: w.id, value: w.id, side: 0, label: t('bg.on.named', { name: w.name }), plane: flat(planeAt(state, w.id)) });
  return out;
}
export function placesOf(state, own = null) {
  return [...all(state).map((q) => [q.value, q.label, q.plane]), ...(own ? [['own', t('bg.on.named', { name: own.name }), flat(own.P)]] : [])];
}
export function homeOf(state, plane) {
  const n = normal(plane); let best = null;
  for (const q of all(state)) { if (!samePlane(plane, q.plane)) continue; const front = dot(n, normal(q.plane)) > 0; if (front) return q; best ||= q; }   // a level seen from below, a named plane seen from behind: the plane, all the same
  return best;
}
export function whereSays(state, plane) {
  const q = homeOf(state, plane); if (q) return q.label;
  const L = lieOn({ plane });
  return L.kind === 'level' ? t('bg.on.nolevel', { z: String(Math.round(L.z)) }) : L.kind === 'grid' ? t('bg.on.nogrid', { at: String(Math.round(L.at)) }) : t('bg.on.plane');
}
export const workOf = (plane) => makePlane(plane.o, plane.u, normal(plane));

// ---- where on it ----
const turnedGrids = (state, plane) => { const L = lieOn({ plane }), lv = L.kind === 'level' && state.levels.find((l) => Math.abs(l.z - L.z) < 0.5); return L.kind === 'level' ? gridsOf(state).filter((G) => !G.main && (!lv || standsOn(G, lv.name))) : []; };
export const spotsOf = (state, plane) => [['zero', t(['level', 'grid'].includes(lieOn({ plane }).kind) ? 'bg.at.zero' : 'bg.at.zero.plane')], ['middle', t('bg.at.middle')], ...turnedGrids(state, plane).map((G) => ['g:' + G.id, t(G.kind === 'radial' ? 'bg.at.center' : 'bg.at.grid', { name: G.name })])];
export function spotAt(state, plane, value, half = 0) {
  const G = String(value).startsWith('g:') && turnedGrids(state, plane).find((g) => 'g:' + g.id === value);
  if (G) return { x: G.at[0], y: G.at[1], rot: ((G.turn % 360) + 360) % 360, on: 'zero' };
  if (value !== 'middle') return { x: 0, y: 0, rot: 0, on: 'zero' };
  const mid = (l) => (l.length ? (l[0].at + l[l.length - 1].at) / 2 : 0), m = [mid(state.grids.x), mid(state.grids.y)], z0 = state.levels[0]?.z || 0, n = normal(plane), at = (p) => { const d = sub(p, plane.o); return [dot(d, plane.u), dot(d, plane.v)]; };
  if (lieOn({ plane }).kind === 'level') return { x: m[0], y: m[1], rot: 0, on: 'middle' };
  if (upright({ n })) {   // along a line of a grid: the middle of the line; otherwise square across from the middle of the grid. It stands on the lowest level
    const l = straightLines(state).find((q) => !q.G.main && samePlane(plane, linePlane(q))), p = l ? [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2, z0] : [...m, z0], [x, y] = at(p);
    return { x, y: y + half, rot: 0, on: 'middle' };
  }
  const z = plane.o[2] - ((m[0] - plane.o[0]) * n[0] + (m[1] - plane.o[1]) * n[1]) / n[2], [x, y] = at([...m, z]);   // a sloping one: over the middle of the grid
  return { x, y, rot: 0, on: 'middle' };
}
