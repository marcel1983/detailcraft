/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-items.js — the clashes of a check as plain data, for whoever writes them elsewhere (an issue file for other programs, a list, a report). No DOM, nothing of the screen.
 *
 *   clashItems(res, state) → [{ id, pair (which two pieces, whatever the rule), sig (clash-book.js), near (where, in words), rule, ruleName, kind, state, title, note, by, when, since, distance (mm: + apart, − into each other), point [x, y, z] (mm, model),
 *     pieces: [{ guid (IFC GlobalId, '' when its file has none), name, mark, group, model ('' = this one) }], camera: { eye, dir, up, fov (degrees), span } (mm, z up) }]
 *     res: what clash-run.js returned, its items judged by clash-book.js
 *   cameraAt(point, span) → camera      nearOf(state, point) → where that is, in words
 */
import { sayRule, sayGroup, rulesOf } from './clash-rules.js';
import { nameOf } from './clash-book.js';
import { moreNodes } from './grids.js';
import { t } from './i18n.js';

/** From the south-east and above, as the 3D view opens; the point in the middle and about `span` mm across. */
export function cameraAt(p, span = 2500) { const l = Math.hypot(1, -1.2, 0.9), away = [1 / l, -1.2 / l, 0.9 / l], far = span / (2 * Math.tan(22.5 * Math.PI / 180)) * 1.2, dir = away.map((v) => -v), h = Math.hypot(dir[0], dir[1]); return { eye: p.map((v, i) => v + away[i] * far), dir, up: [-dir[2] * dir[0] / h, -dir[2] * dir[1] / h, h], fov: 45, span }; }
/** Where it is for who looks for it in the building: the nearest grid crossing, how far from it, and the height. */
export function nearOf(s, p) {
  const by = (l, v) => l.reduce((b, g) => (!b || Math.abs(g.at - v) < Math.abs(b.at - v) ? g : b), null), x = by(s.grids.x, p[0]), y = by(s.grids.y, p[1]); let name = x && y ? y.label + '/' + x.label : '', d = name ? Math.hypot(x.at - p[0], y.at - p[1]) : Infinity;
  if (s.moreGrids) for (const n of moreNodes(s)) { const e = Math.hypot(n.p[0] - p[0], n.p[1] - p[1]); if (e < d) { d = e; name = n.gy + '/' + n.gx; } }
  return name ? t('clash.near', { grid: name, d: (d / 1000).toFixed(2), z: Math.round(p[2]) }) : p.map(Math.round).join(', ');
}
export const spanOf = (x) => { const s = [x.a, x.b].map((p) => Math.max(...p.box.hi.map((v, i) => v - p.box.lo[i]))); return Math.max(800, Math.min(4000, 1.5 * Math.min(...s))); };
export const sayPiece = (p) => (p.side ? t('clash.side.' + p.side) + ' ' : '') + (nameOf(p) || p.key);
/** Against a laser scan: how many of its points say so. */
const ofPoints = (x) => (x.b.group === 'cloud' || x.a.group === 'cloud' ? ' (' + t('clash.d.points', { n: x.n || 1 }) + ')' : '');
export const sayWhat = (x) => sayHow(x) + ofPoints(x);
const sayHow = (x) => (x.kind === 'twice' ? t('clash.d.twice') : x.through ? t('clash.through') : x.kind === 'wrench' ? t('clash.d.wrench', { free: x.free, n: x.n || 1 }) : x.d < -0.05 ? t('clash.d.in', { d: (-x.d).toFixed(1) }) : x.open ? t('clash.d.cross') : t('clash.d.apart', { d: Math.max(0, x.d).toFixed(1) }));
const partOf = (key) => (/^part./.test(key) ? key.slice(4) : /^footing./.test(key) ? 'footing:' + key.slice(7) : '');
/** The two pieces of keys (clash-mesh.js), whatever the rule: parts and footings as clash.js names them; those of a reference model without the number it has in this model, which is another when two people each add the same file. */
export const pairOf = (a, b) => [a, b].map((k) => partOf(k) || k.replace(/^ref:rm-\d+:/, 'ref:')).sort().join('|');
export function clashItems(res, state) {
  const rules = new Map(rulesOf(state).map((r) => [r.id, r])), piece = (p) => ({ guid: p.guid || '', name: p.name || '', mark: p.mark || '', group: p.group === 'ref' ? sayGroup('ref', state) : sayGroup(p.group, state), model: p.model || '' });
  return res.items.map((x) => { const r = rules.get(x.rule); return { id: x.id, pair: pairOf(x.a.key, x.b.key), sig: x.sig, near: nearOf(state, x.at), rule: x.rule, ruleName: r ? sayRule(r, state) : x.rule, kind: x.kind, state: x.state || 'new', again: !!x.again, title: sayPiece(x.a) + ' – ' + sayPiece(x.b) + ': ' + sayWhat(x), note: x.note || '', by: x.by || '', when: x.when || '', since: x.since || '', distance: Math.round(x.d * 10) / 10, point: x.at.map((v) => Math.round(v * 10) / 10), pieces: [piece(x.a), piece(x.b)], camera: cameraAt(x.at, spanOf(x)) }; });
}
