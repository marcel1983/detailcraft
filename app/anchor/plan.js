/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — keys */
/**
 * anchor/plan.js — what the anchor plan says under a pattern whose concrete was given: the distance from the outer rods to each edge of the concrete, what ends the rods, and the
 * anchor reinforcement. The embedment and the projection are in the plan's own table. No DOM.
 *
 *   planWords(state, conn, voff, t, len) → [line]        nothing without `design.anc`
 *
 * The edges are on the plate's own x and y, as the pattern is drawn; where the concrete is not square to the plate only the nearest edge is told.
 */
import { rodPlaces } from '../conn-base.js';
import { allParams } from '../conn-kinds.js';
import { hostOf, turned } from './host.js';
import { EDGES } from './shear.js';

export function planWords(state, conn, voff, t, len) {
  const anc = conn.design?.anc; if (!anc) return [];
  const out = [], h = hostOf(state, conn, anc, voff, conn.design.fc || 28), p = allParams(conn);
  if (!h.why) {
    const pts = rodPlaces(conn).map((q) => turned([q.x ?? q[0], q.y ?? q[1]], h.turn)), gap = Object.fromEntries(Object.entries(EDGES).map(([k, [ax, s]]) => [k, h.edges[k] - Math.max(...pts.map((q) => s * q[ax === 'x' ? 0 : 1]))])), quarter = Math.round(h.turn / 90), square = Math.abs(h.turn - quarter * 90) < 0.01;
    // the plate's x+ lies on the concrete's side a quarter turn back for each quarter the concrete is turned
    const ring = ['xp', 'yp', 'xm', 'ym'], say = (k) => { const v = gap[ring[(((ring.indexOf(k) - quarter) % 4) + 4) % 4]]; return k[0] + (k[1] === 'p' ? '+ ' : '− ') + (Number.isFinite(v) ? len(v) : t('anc.far')); };
    if (square) out.push(t('anc.plan.edges', { list: ['xp', 'xm', 'yp', 'ym'].map(say).join(', ') })); else out.push(t('anc.plan.edge', { d: len(Math.min(...Object.values(gap))) }));
  }
  if (anc.end === 'post') out.push(t('anc.plan.post', { name: anc.post?.name || '?' })); else if (anc.end === 'hook') out.push(t('anc.plan.hook', { eh: anc.eh ? len(anc.eh) : '?' })); else if (anc.wash) out.push(t('anc.plan.wash', { s: len(anc.wash.side), t: len(anc.wash.t) })); else out.push(t('anc.plan.nut'));
  const q = (v) => (v === undefined ? '?' : len(v)), N = anc.barN, V = anc.shear === 'rods' && anc.barV;
  if (N) out.push(t('anc.plan.barN', { n: N.legs ?? '?', bar: N.bar || '?', at: q(N.at), top: q(N.top), deep: q(N.deep) }));
  if (V) out.push(t('anc.plan.barV', { n: V.legs ?? '?', bar: V.bar || '?', long: q(V.long) }));
  if (anc.shear === 'rods' && p.washerWeld > 0) out.push(t('anc.plan.weld'));
  return out;
}
