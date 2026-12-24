/* SPDX-License-Identifier: Apache-2.0 */
/** anchor/rec.js — what a person says of the concrete round anchors, read strictly: it lives with the stairs (steelstair/anchor-rec.js), whose folder takes nothing from outside itself. */
export { cleanAnc, cleanSites, ancTemplate, SIDES, SITES } from '../steelstair/anchor-rec.js';

/** A connection's design in a mirror image: the typed edges change places by M (transform.js footImage: x' = a x + b y, y' = c x + d y); null when nothing changes. */
export function mirrorDesign(design, M) {
  const e = design?.anc?.edges; if (!e) return null; const edges = {}, dir = { xp: [1, 0], xm: [-1, 0], yp: [0, 1], ym: [0, -1] };
  for (const k of ['xp', 'xm', 'yp', 'ym']) if (e[k] !== undefined) { const [x, y] = M.map((r) => r[0] * dir[k][0] + r[1] * dir[k][1]); edges[Math.abs(x) > Math.abs(y) ? (x > 0 ? 'xp' : 'xm') : y > 0 ? 'yp' : 'ym'] = e[k]; }
  return ['xp', 'xm', 'yp', 'ym'].every((k) => edges[k] === e[k]) ? null : { ...design, anc: { ...design.anc, edges } };
}
