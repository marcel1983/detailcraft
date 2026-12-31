/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plane-list.js — a level, a named plane or the work plane in use, chosen from a list: what the top of a wall (rc-place-ui.js) and a plate on a column (conn-hat-ui.js) are taken to.
 * A choice is 'l:<name of a level>', 'p<n>' a named plane, 'use' the work plane in use, or '' for none.
 */
import { t as tr } from './i18n.js';
import { planeAt } from './work-plane.js';

/** How the list has the plane in use. */
export function planeIn(ST) {
  const W = ST.workPlane; if (!W) return '';
  const l = /^z:/.test(W.key) && ST.model.state.levels[Number(W.key.slice(2))]; return l ? 'l:' + l.name : /^p\d+$/.test(W.key) ? W.key : 'use';
}
/** The plane of a choice: { P: { o, n } }, or { why: 'gone' }. */
export function planeOf(ST, k) {
  const s = ST.model.state, l = k.startsWith('l:') && s.levels.find((q) => q.name === k.slice(2)), P = l ? { o: [0, 0, l.z], n: [0, 0, 1] } : k === 'use' ? ST.workPlane?.P : /^p/.test(k) ? planeAt(s, k) : null;
  return P ? { P } : { why: 'gone' };
}
/** The choices of the list: [[choice, words]]. */
export function planeChoices(ST, mm) {
  const s = ST.model.state;
  return [['', '—'], ...s.levels.map((l) => ['l:' + l.name, tr('edit.to.level', { name: l.name, z: mm(l.z) })]), ...(s.workPlanes || []).map((q) => [q.id, tr('wp.plane.named', { name: q.name })]), ...(planeIn(ST) === 'use' ? [['use', ST.workPlane.name]] : [])];
}
