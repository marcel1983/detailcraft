/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-held.js — what holds each end of the length a member can buckle over, and whether a column with K = 1 stands in a frame that may sway. Nothing here
 * changes a length or a strength: frame-design.js works them out and this file says what they rest on. DOM-free, imports nothing.
 *
 *   heldBy(joints, node, part, e, by) → [{ kind, id }]     what keeps a node of the drawn member `part` in the direction e. `by`: the members that run near enough that way
 *                                          kind: 'support' (id: the node) · 'spring' (a support that gives; k: N/mm, null where something else holds it too) · 'floor' (it holds in plan) · 'member' (id: the drawn member) ·
 *                                          'end' (id: a member met there that runs another way: the length is taken to stop at it) · 'free' (nothing)
 *   swayAsk(joints, prep, k, runs, set) → [y, z]           for each local direction: a column that would lean that way, with K = 1 that nobody confirmed
 *                                          runs: heldRuns of frame-design.js; set = { free: [y, z], said: [y, z] }  (said: K was typed, or the person said the frame is braced)
 *   softSpring(ends, L, N, M, h) → is one of these ends held by a spring alone, softer than a brace has to be? L: the length between them, N: the push, M: the moment over it, h: between flanges (N, mm)
 *   BRACED = ['both', 'strong', 'weak']    what a person may say of the frame (analysis.design.braced): K = 1 holds for both ways, or for one of them
 *   saidOf(design, own) → [weak, strong]   is K of each axis the person's own: typed other than 1, given to the member, or confirmed
 *   lengthEnds(rows) → Map(drawn member → [{ id, Lcy, Lcz, lb, strong: [heldBy…], weak: [heldBy…] }])     one for each different stretch
 *
 * A column is not asked about when it cannot lean, or when K = 1 is its own: both its ends are held by supports in that direction (a spring gives, so it is no answer), or it turns freely at both
 * (it leans on the others, and the others are asked). An end free to move has its own answer (free-end-k).
 * AISC 360-22 C2 asks for the second-order forces, the imperfections and the lowered stiffness together before K = 1 may be used in a frame that sways, so a
 * second-order run alone does not answer it. (Appendix 7 has the ways with K.) EN 1993-1-1 5.2.2 likewise.
 *
 * A spring holds a length when it is as stiff as AISC 360-22 Appendix 6 asks of a point brace: 8 Pr / (φ Lbr) for the push (Eq. A-6-4a) and 10 Mr Cd / (φ Lbr ho) for the moment (Eq. A-6-8a),
 * φ = 0.75, both added for a member that has the two; Cd = 2, the larger. EN 1993-1-1 gives no figure of its own for it, and the same one is used.
 */
export const BRACED = Object.freeze(['both', 'strong', 'weak']);
const along = (h, e) => e.reduce((s, v, a) => s + (h?.[a] ? v * v : 0), 0);

export function heldBy(joints, node, part, e, by) {
  const out = [], sup = joints.sup.get(node);
  if (along(sup?.move, e) > 0.01) {
    // the softest spring that has to hold it: not one beside a floor or a member that does
    const soft = sup.k.filter((k, a) => k > 0 && e[a] * e[a] > 0.01 && !sup.fix[a] && !(joints.floors.has(node) && a < 2)), k = soft.length && !by.length ? Math.min(...soft) : null;
    out.push(k !== null || !(along(sup.fix, e) > 0.01) ? { kind: 'spring', id: node, k } : { kind: 'support', id: node });
  }
  if (joints.floors.has(node) && e[0] * e[0] + e[1] * e[1] > 0.01) out.push({ kind: 'floor', id: '' });
  for (const id of by) out.push({ kind: 'member', id });
  if (!out.length) for (const id of joints.parts.get(node) || []) if (id !== part) out.push({ kind: 'end', id });
  return out.length ? out : [{ kind: 'free', id: '' }];
}

export const softSpring = (ends, L, N, M = 0, h = 0) => ends.some((list) => list.some((q) => q.kind === 'spring' && q.k !== null && q.k * 0.75 * L < 8 * Math.max(0, N) + (h > 0 ? 20 * M / h : 0)));

export const saidOf = (design, own = {}) => [['kz', 'weak'], ['ky', 'strong']].map(([k, way]) => own[k] !== undefined || Math.abs(design[k] - 1) > 1e-9 || design.braced === 'both' || design.braced === way);

/** Does the end `end` of piece q turn freely about the axis r (local y: 4, local z: 5)? */
function turns(joints, q, end, part, axis, r) {
  const m = joints.members[q], node = m[end];
  if (m.rel[end][r]) return true;
  if (joints.slabs.has(node) || along(joints.sup.get(node)?.turn, axis) > 0.01) return false;
  for (const p of joints.parts.get(node) || []) for (const k of joints.pieces.get(p)) {
    if (k === q) continue;
    const o = joints.members[k];
    for (const s of ['i', 'j']) if (o[s] === node && !(o.rel[s][4] && o.rel[s][5])) return false;
  }
  return true;
}

export function swayAsk(joints, prep, k, runs, { free, said }) {
  const ax = prep.mem[k].ax, part = joints.members[k].from?.part || joints.members[k].id;
  if (!(Math.abs(ax.ex[2]) > 0.7)) return [false, false];
  return [0, 1].map((c) => {
    if (free[c] || said[c]) return false;
    const list = runs[c].list, a = list[0], b = list[list.length - 1], e = c ? ax.ez : ax.ey;
    const fixed = (q, end) => along(joints.sup.get(joints.members[q][end])?.fix, e) > 0.99;
    if (fixed(a, 'i') && fixed(b, 'j')) return false;
    // leaning in local z it turns about local y, and the other way about
    const axis = c ? ax.ey : ax.ez, r = c ? 4 : 5;
    return !(turns(joints, a, 'i', part, axis, r) && turns(joints, b, 'j', part, axis, r));
  });
}

export function lengthEnds(rows) {
  const out = new Map();
  for (const m of rows) {
    if (!m.Lcy || !m.held) continue;
    const list = out.get(m.part) || [], q = { id: m.part, Lcy: m.Lcy, Lcz: m.Lcz, lb: m.lb, weak: m.held[0], strong: m.held[1] };
    out.set(m.part, list);
    if (!list.some((o) => JSON.stringify(o) === JSON.stringify(q))) list.push(q);
  }
  return out;
}
