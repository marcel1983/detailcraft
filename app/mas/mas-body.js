/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * mas/mas-body.js — a wall of block or brick (mas-rec.js) as bodies and lines in the model. No DOM. Millimetres.
 * The body is that of a generic wall (gwall.js): no geometry is written twice. The pieces are not drawn in the model: a thousand walls would be two hundred thousand of them. Their courses are lines on both faces.
 *
 *   piecesOf(w) → { mesh, edges, lines: [[p, q]] }      mesh: meshOf of gwall.js; edges: its true ones, [[p, q]]; lines: the top of each course on both faces, stopped at the openings
 *   courseLines(w, lay) → [{ n, z, runs: [[s0, s1]] }]  the same on the wall unrolled: z over its base, s from its start. The top of the last course is an edge of the wall, unless something is left over it
 */
import { meshOf, geoOf } from '../gwall.js';
import { bodyOf } from './mas-rec.js';
import { layOf } from './mas-lay.js';

const E = 0.5;

export function courseLines(w, lay = layOf(w)) {
  const open = [...(w.open || [])].sort((a, b) => a.at - b.at);
  return lay.courses.filter((c) => c.z1 < lay.H - E).map(({ n, z1: z }) => {
    const runs = []; let from = 0;
    for (const o of open) if (o.sill < z - E && o.sill + o.h > z + E) { if (o.at - from > E) runs.push([from, o.at]); from = Math.max(from, o.at + o.w); }
    if (lay.L - from > E) runs.push([from, lay.L]);
    return { n, z, runs };
  });
}

export function piecesOf(w) {
  const B = bodyOf(w), G = geoOf(B), mesh = meshOf(B), at = (i) => mesh.pos.slice(3 * i, 3 * i + 3), edges = [], lines = [];
  for (let i = 0; i < mesh.edges.length; i += 2) edges.push([at(mesh.edges[i]), at(mesh.edges[i + 1])]);
  for (const { z, runs } of courseLines(w)) for (const off of [-B.t / 2, B.t / 2]) for (const [p, q] of runs) lines.push([[...G.at(p, off), w.z0 + z], [...G.at(q, off), w.z0 + z]]);
  return { mesh, edges, lines };
}
