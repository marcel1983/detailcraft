/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/sway.js — a landing that hangs on rods can swing sideways when the flights do not hold it. No DOM. N, mm.
 *
 *   holdSway(F)            looks at the frame of stairFrame() with its whole weight taken sideways; where a hung landing would swing further than SWING it is held there, that way only:
 *                          F.model.supports and F.holds get { kind: 'sway', node, key, name: { what: 'landing', n }, way: 0 | 1 }. The forces are then those of a landing that something holds, and
 *                          what has to hold it is a reaction of its own and a row that reads "not checked" (joints.js). Returns how many
 *   swings(model)          { code, node, dof } of a frame that does not stand, also when rounding hides it from the solver, which then finds numbers of no meaning; or null
 */
import { solveFrame } from '../frame/frame-solve.js';
import { cleanFrame } from '../frame/frame-model.js';

/** Further than this under its whole weight sideways, mm, nothing holds it; and a frame that goes this far is a mechanism. */
const SWING = 500, FAR = 1e5, SOFT = 1;
const SETS = ['HX', 'HY'].map((id) => ({ id, kind: 'case' }));

export function holdSway(F) {
  const hung = F.chains.filter((c) => c.kind === 'hanger' && c.land && c.nodes.length).map((c) => ({ c, id: c.nodes[0].id })); if (!hung.length) return 0;
  const at = new Map(F.model.nodes.map((n, i) => [n.id, i])), have = new Map(F.model.supports.map((s) => [s.node, s])), stays = [];
  const fixed = (id, way) => have.get(id)?.fix[way] || stays.some((s) => s.id === id && s.way === way), fixOf = (id) => [0, 1, 2, 3, 4, 5].map((i) => fixed(id, i));
  for (let round = 0; round < 3 * hung.length; round++) {
    // a very soft spring at each rod lets a loose landing go far instead of having no answer
    const ids = new Set(hung.map((h) => h.id)), supports = [...F.model.supports.filter((s) => !ids.has(s.node)), ...[...ids].map((id) => { const fix = fixOf(id); return { node: id, fix, k: [0, 1, 2, 3, 4, 5].map((i) => (i < 2 && !fix[i] ? SOFT : 0)) }; })];
    const sol = solveFrame(cleanFrame({ ...F.model, supports }).model, { sets: SETS }); if (!sol.ok) break;
    let far = null; for (const [way, k] of [[0, 'HX'], [1, 'HY']]) { const u = sol.results['case:' + k].u; for (const h of hung) { const v = Math.abs(u[6 * at.get(h.id) + way]); if (v > SWING && !fixed(h.id, way) && (!far || v > far.v * 1.001)) far = { v, h, way }; } }
    if (!far) break; stays.push({ id: far.h.id, way: far.way, c: far.h.c });
  }
  for (const s of stays) {
    const was = F.model.supports.find((q) => q.node === s.id), fix = [0, 1, 2, 3, 4, 5].map((i) => i === s.way); if (was) was.fix = was.fix.map((v, i) => v || fix[i]); else F.model.supports.push({ node: s.id, fix });
    F.holds.push({ node: s.id, kind: 'sway', key: s.c.key + ':sway' + s.way, name: { what: 'landing', n: s.c.land.n }, way: s.way });
  }
  return stays.length;
}

export function swings(model) {
  const sol = solveFrame(cleanFrame(model).model, { sets: SETS }); if (!sol.ok) return { code: sol.error.code, node: sol.error.node, dof: sol.error.dof };
  let far = FAR, out = null; for (const k of ['HX', 'HY']) { const u = sol.results['case:' + k].u; for (let i = 0; i < u.length; i++) if (i % 6 < 3 && !(Math.abs(u[i]) < far)) { far = Math.abs(u[i]); out = { code: 'mechanism', node: model.nodes[Math.floor(i / 6)].id, dof: i % 6 }; } }
  return out;
}
