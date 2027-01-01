/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/stop-plate.js — the edge of a slab made of bent plate: plate members of the model with one bend (bend.js), so that the shop marks, cuts and bends them as any other. They are made when a person asks for it and never by the build. No DOM. Millimetres.
 *
 *   platesFor(made, edge, { t = 6.35, r = t, max = 3048, back }) → [member records]      back: the odd piece at the other end. One piece after the other, butted; its length goes across the edge, its width along it. It lies on the flange and goes up at the edge of the concrete, its outer face flush with it
 *   makePlates(tx, made, edge, { t, r, max, material }) → [ids]      edge: null = each edge where a plate was asked for. What was made there before goes first. The record of that edge keeps the ids. In one tx, so one undo
 *   dropPlates(tx, made, edge) → how many went      platesFit(state, made) → [edge] where no plate is, or where they are not what they would be made like now, counted from either end, for a mirrored floor has them the other way round: nothing is changed by itself
 *
 * At a corner the pieces end at the edge of the slab: how they are cut and joined there is for the person. So is the size of the weld.
 */
import { zoneOf } from '../bend.js';
import { getProfile, plateName } from '../profiles.js';
import { withStop } from './stop-rec.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, NEAR = 0.5, LEAST = 100, PLATE = Object.freeze({ t: 6.35, max: 3048, widest: 5000 });   // 1/4 in and 10 ft: proposals
const plateEdges = (made) => [...new Set((made.stops || []).filter((q) => q.kind === 'plate').map((q) => q.edge))];
const isEdgePlate = (m) => m?.type === 'plate' && m.bends?.length === 1;

/** How wide each piece is: none of them a sliver. */
function widths(len, max) { const n = Math.max(1, Math.ceil(len / max - 1e-6)), rest = len - (n - 1) * max, L = Array(n).fill(max); L[n - 1] = rest; if (n > 1 && rest < LEAST) L[n - 1] = L[n - 2] = (max + rest) / 2; return L; }
export function platesFor(made, edge, { t = PLATE.t, r = t, max = PLATE.max, back = false } = {}) {
  const out = [], most = Math.min(max, PLATE.widest), bend = zoneOf({ at: 0, angle: 90, r }, t)[1];
  for (const q of made.stops || []) {
    if (q.edge !== edge || q.kind !== 'plate' || !q.over) continue; const leg = Math.max(0, q.over[1]) + q.leg, flat = 2 * bend + leg + q.high - 2 * (r + t), at = leg - r - t + bend, d = q.b.map((v, i) => (v - q.a[i]) / q.len); let u = 0;
    const W = widths(q.len, most); for (const w of back ? W.reverse() : W) { const p = q.a.map((v, i) => v + d[i] * (u + w / 2) + (i === 2 ? t / 2 : 0)); u += w; out.push({ type: 'plate', profile: plateName(t, r3(w)), position: 'middle', rotation: 0, start: p.map((v, i) => r3(v + q.in[i] * leg)), end: p.map((v, i) => r3(v + q.in[i] * (leg - flat))), bends: [{ at: r3(at), angle: 90, r: r3(r) }], ...(q.beams.length === 1 ? { on: q.beams[0] } : {}) }); }
  }
  return out;
}

const atOf = (q) => (q.hole ? { x: q.hole.x, y: q.hole.y, side: q.hole.side } : { edge: q.edge }), idsOf = (made, edge) => [...new Set((made.stops || []).filter((q) => q.edge === edge).flatMap((q) => q.ids))], alive = (state, ids) => ids.map((id) => state.members.find((m) => m.id === id)).filter(isEdgePlate);
export function makePlates(tx, made, edge = null, { material = null, ...o } = {}) {
  const all = []; let stops = made.w.deck?.stops || []; const old = [];
  for (const e of edge === null ? plateEdges(made) : [edge]) {
    const q = (made.stops || []).find((x) => x.edge === e && x.kind === 'plate'), L = q ? platesFor(made, e, o) : []; if (!L.length) continue; old.push(...alive(tx.s, idsOf(made, e)).map((m) => m.id)); const ids = [];
    for (const { on, ...m } of L) { const id = tx.addMember({ ...m, ...(material ? { material } : {}), phase: made.w.phase || 1 }); ids.push(id); if (on && tx.s.members.some((x) => x.id === on)) tx.setAttach([id], tx.s.members.find((x) => x.id === on).attach || on); }
    const { edge: _e, x: _x, y: _y, side: _s, ids: _i, ...said } = q.rec; stops = withStop(stops, atOf(q), { ...said, kind: 'plate', ids }); all.push(...ids);
  }
  if (!all.length) return all; if (old.length) tx.removeMembers(old); tx.editCover(made.id, { deck: { stops } }); return all;
}
export function dropPlates(tx, made, edge) { const ids = alive(tx.s, idsOf(made, edge)).map((m) => m.id); if (ids.length) tx.removeMembers(ids); return ids.length; }

export function platesFit(state, made) {
  return plateEdges(made).filter((edge) => {
    const M = alive(state, idsOf(made, edge)); if (!M.length) return (made.stops || []).some((q) => q.edge === edge && q.over); const P = M.map((m) => getProfile(m.profile, state.profiles)); if (P.some((p) => p?.kind !== 'PL')) return true;
    const t = P[0].t, r = M[0].bends[0].r ?? t, wide = Math.max(...P.map((p) => p.width)), max = M.length > 1 ? wide : Math.max(wide, PLATE.max), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= NEAR);
    return [false, true].every((back) => { const want = platesFor(made, edge, { t, r, max, back }), used = new Set(); return want.length !== M.length || want.some((w) => { const i = M.findIndex((m, k) => !used.has(k) && near(m.start, w.start) && near(m.end, w.end) && Math.abs(P[k].width - getProfile(w.profile, []).width) <= NEAR && Math.abs(P[k].t - t) < 0.01 && Math.abs(m.bends[0].at - w.bends[0].at) <= NEAR && Math.abs(m.bends[0].angle - 90) < 0.1 && !m.rotation); used.add(i); return i < 0; }); });
  });
}
