/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-items.js — the clashes of a check as plain data, for whoever writes them elsewhere (an issue file for other programs, a list, a report). No DOM, nothing of the screen.
 *
 *   clashItems(res, state) → [{ id, rule, ruleName, kind, state, title, note, by, when, since, distance (mm: + apart, − into each other), point [x, y, z] (mm, model),
 *     pieces: [{ guid (IFC GlobalId, '' when its file has none), name, mark, group, model ('' = this one) }], camera: { eye, dir, up, fov (degrees), span } (mm, z up) }]
 *     res: what clash-run.js returned, its items judged by clash-book.js
 *   cameraAt(point, span) → camera
 */
import { sayRule, sayGroup, rulesOf } from './clash-rules.js';
import { nameOf } from './clash-book.js';
import { t } from './i18n.js';

/** From the south-east and above, as the 3D view opens; the point in the middle and about `span` mm across. */
export function cameraAt(p, span = 2500) { const l = Math.hypot(1, -1.2, 0.9), away = [1 / l, -1.2 / l, 0.9 / l], far = span / (2 * Math.tan(22.5 * Math.PI / 180)) * 1.2, dir = away.map((v) => -v), h = Math.hypot(dir[0], dir[1]); return { eye: p.map((v, i) => v + away[i] * far), dir, up: [-dir[2] * dir[0] / h, -dir[2] * dir[1] / h, h], fov: 45, span }; }
export const spanOf = (x) => { const s = [x.a, x.b].map((p) => Math.max(...p.box.hi.map((v, i) => v - p.box.lo[i]))); return Math.max(800, Math.min(4000, 1.5 * Math.min(...s))); };
export const sayPiece = (p) => (p.side ? t('clash.side.' + p.side) + ' ' : '') + (nameOf(p) || p.key);
export const sayWhat = (x) => (x.kind === 'twice' ? t('clash.d.twice') : x.kind === 'wrench' ? t('clash.d.wrench', { free: x.free, n: x.n || 1 }) : x.d < -0.05 ? t('clash.d.in', { d: (-x.d).toFixed(1) }) : x.open ? t('clash.d.cross') : t('clash.d.apart', { d: Math.max(0, x.d).toFixed(1) }));
export function clashItems(res, state) {
  const rules = new Map(rulesOf(state).map((r) => [r.id, r])), piece = (p) => ({ guid: p.guid || '', name: p.name || '', mark: p.mark || '', group: p.group === 'ref' ? sayGroup('ref', state) : sayGroup(p.group, state), model: p.model || '' });
  return res.items.map((x) => { const r = rules.get(x.rule); return { id: x.id, rule: x.rule, ruleName: r ? sayRule(r, state) : x.rule, kind: x.kind, state: x.state || 'new', title: sayPiece(x.a) + ' – ' + sayPiece(x.b) + ': ' + sayWhat(x), note: x.note || '', by: x.by || '', when: x.when || '', since: x.since || '', distance: Math.round(x.d * 10) / 10, point: x.at.map((v) => Math.round(v * 10) / 10), pieces: [piece(x.a), piece(x.b)], camera: cameraAt(x.at, spanOf(x)) }; });
}
