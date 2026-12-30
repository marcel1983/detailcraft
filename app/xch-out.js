/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xch-out.js — the built steel as plain records for the exchange files (sdnf.js, cis2-write.js). No DOM. Millimeters, model axes.
 *
 *   outItems(built, marks, { ids?: Set of part ids, sheets: true | false }) → { items, left: { rolled, bent, cuts, access, bevel, camber, joists, pads }, holes }
 *   item of a straight rolled piece = { kind: 'member', ref, part (built), type, role, mark, asm (its assembly's part id), main (it is the main piece), section, grade,
 *     start, end (the middle of the section at each end: the real steel), x, up, across (unit; x × across = up), length, holes }
 *   item of a flat plate = { kind: 'plate', ref, …, section, grade, thickness, normal, loops3: [outer, …inner] (points of the middle plane, [X, Y, Z, bulge]), x, across, holes }
 *   hole = { at (the middle of the steel it goes through), dir (unit), d, depth (from the first face to the last), slot?: { run, way (unit) } }
 * What a file of beams and plates has no word for is counted in `left`, by reason, one for each piece.
 */
import { toWorld } from './geom.js';
import { outlineOf } from './plate.js';
import { holeSpot } from './profiles.js';

const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const turnIn = (a, b, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [0, 1, 2].map((i) => a[i] * c + b[i] * s); };

export function outItems(built, marks, { ids = null, sheets = true } = {}) {
  const items = [], left = { rolled: [], bent: [], cuts: [], access: [], bevel: [], camber: [], sheets: [], studs: [], joists: [] }; let holes = 0;
  for (const p of built.parts) {
    if ((ids && !ids.has(p.id)) || (p.within && built.byId.get(p.within)?.joist)) continue;
    const f = p.frame, flat = p.profile.kind === 'PL', mark = marks.partMark.get(p.id) || p.name || p.id;
    if (p.curve) { left.rolled.push(mark); continue; }
    if (p.bends || p.shell) { left.bent.push(mark); continue; }
    if (flat && !sheets && p.conn) { left.sheets.push(mark); continue; }
    if ((p.cuts || []).some((c) => c.kind === 'access')) left.access.push(mark);
    if ((p.cuts || []).some((c) => c.kind !== 'access') || p.endCuts?.start || p.endCuts?.end) left.cuts.push(mark);
    if (p.preps?.length || p.endBevels?.start || p.endBevels?.end) left.bevel.push(mark);
    if (p.camber) left.camber.push(mark); if (p.joist) left.joists.push(mark);   // one piece by its name
    if (p.embed) left.studs.push(mark);   // a plate cast into concrete goes, its studs do not
    const at = (x, u, v) => toWorld(f, x, u, v, p.voff || 0), asm = marks.asmOf.get(p.id) || p.attachTo || p.id;
    const one = { ref: p.id, part: p, type: p.type, role: p.role || p.type, mark, asm, main: asm === p.id, asmMark: marks.asmMark.get(asm) || mark, section: p.profileName, grade: p.material || '', length: p.length, x: f.x, up: f.v, across: f.u };
    one.holes = (p.holes || []).map((h) => {
      const s = holeSpot(p.profile, h), web = s.axis === 'u';
      return { at: at(h.x, s.u, s.v), dir: web ? f.u : f.v, d: h.d, depth: s.t, ...(h.slot ? { slot: { run: h.slot.run, way: turnIn(f.x, web ? f.v : f.u, h.slot.a || 0) } } : {}) };
    });
    holes += one.holes.length;
    if (flat) {
      const o = outlineOf(p), world = (l) => l.map((q) => [...at(q[0], q[1], 0), q[2] || 0]);
      items.push({ ...one, kind: 'plate', thickness: p.profile.t, normal: f.v, loops3: [o.pts, ...(o.inner || [])].map(world) });
    } else {   // the ends of the steel in the middle of the section: a skewed or saddled one where its cut meets the middle
      const x0 = (e, d) => { const c = p.endCuts?.[e]; return c && Number.isFinite(c.x0) ? c.x0 : d; };
      items.push({ ...one, kind: 'member', start: at(x0('start', 0), 0, 0), end: at(x0('end', p.length), 0, 0) });
    }
  }
  return { items, left, holes };
}

/** Whether a section looks the same seen from both ends: a channel, an angle or a lipped shape does not, and the formats' texts do not say which way it is seen. */
export const handed = (p) => !!p && ['C', 'L', 'LC', 'Z'].includes(p.kind);
export { plus as moved };
