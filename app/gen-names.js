/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-names.js — what is written in the picture of portal frames: the number of each bay, the letters of the two walls, and the grid lines the frames and walls
 * (with F and B at the end walls) stand on, so that a door or a brace can be told by its bay; and where each door lands, in words. No DOM.
 *   namesOf(state, rec, made) → [{ at: [x, y, z], text, kind: 'bay' | 'wall' | 'grid' }]      made: what putGen gave (its `lines`), state: the model it was made in
 *   doorsAt(state, rec, made) → [{ wall: 'L' | 'R', bay, from, to, line, sill? }]             from, to: the grid lines of the bay's two frames; line: the wall's; sill: of a window
 *                                and the windows of the end walls: { wall: 'F' | 'B', bay, sill, a, b }        a, b: how far they are from the left wall, for no grid line stands at a wind post
 */
import { t } from './i18n.js';
import { gridNames } from './gen-grid.js';
import { readDoors } from './gen-portal.js';
import { splitDoors } from './gen-portal-ends.js';

const world = (rec) => { const a = rec.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [ox, oy, oz] = rec.origin; return (x, y, z) => [ox + c * x - s * y, oy + s * x + c * y, oz + z]; };
const NAMED = new Set(['portal', 'purlins']);   // purlins on steel of the model: `made.at` says where its frames are
export function namesOf(state, rec, made) {
  const l = made.lines; if (!NAMED.has(rec.kind) || !l) return []; rec = { ...rec, ...made.at };
  const W = world(rec), L = l.x[l.x.length - 1], N = l.y[l.y.length - 1], g = gridNames(state, rec, l), off = Math.max(1200, L * 0.08), out = [];
  l.y.slice(1).forEach((y, i) => out.push({ at: W(-off, (l.y[i] + y) / 2, 0), text: String(i + 1), kind: 'bay' }));
  out.push({ at: W(0, N + off * 0.6, 0), text: 'L' + (g?.sides[0] ? ' (' + g.sides[0] + ')' : ''), kind: 'wall' }, { at: W(L, N + off * 0.6, 0), text: 'R' + (g?.sides[1] ? ' (' + g.sides[1] + ')' : ''), kind: 'wall' });
  if (made.stats?.ends) for (const [text, y, on] of [['F', -off * 0.6, rec.ends !== 'back'], ['B', N + off * 0.6, rec.ends !== 'front']]) if (on) out.push({ at: W(L / 2, y, 0), text: text + ': ' + t('gen.wall.' + text), kind: 'wall' });   // B alone would read as a grid line
  if (g) l.y.forEach((y, i) => { if (g.frames[i]) out.push({ at: W(-off, y, 0), text: g.frames[i], kind: 'grid' }); });
  return out;
}
export function doorsAt(state, rec, made) {
  const l = made.lines; if (!NAMED.has(rec.kind) || !l || !rec.doors) return []; rec = { ...rec, ...made.at };
  const g = gridNames(state, rec, l), bays = l.y.slice(1).map((y, i) => y - l.y[i]);
  const ends = (made.stats?.ends?.doors || []).filter((d) => d.sill !== undefined).map((d) => ({ wall: d.wall, bay: d.bay + 1, sill: d.sill, a: d.a - l.x[0], b: d.b - l.x[0] }));
  return [...(readDoors(rec.ends ? splitDoors(rec.doors).sides : rec.doors, bays) || []).map((d) => ({ wall: d.wall, bay: d.bay + 1, from: g?.frames[d.bay] || '', to: g?.frames[d.bay + 1] || '', line: g?.sides[d.wall === 'L' ? 0 : 1] || '', ...(d.sill === undefined ? {} : { sill: d.sill }) })), ...ends];
}
