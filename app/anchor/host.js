/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — reasons and symbols; the words are aisc.why.* and aisc.as.* */
/**
 * anchor/host.js — the concrete an anchor group stands in: its edges and depth from the footing a base plate is tied to, or as typed. No DOM. mm, MPa.
 *
 *   hostOf(state, conn, anc, voff) → { why } | { from, fc, edges, ha, cover, turn, none, k }
 *       edges  from the middle of the column's foot along the concrete's own axes (area.js); turn: degrees from the plate's x (the column's depth) to the concrete's
 *              x, counter-clockwise from above; none: the typed sides left empty, taken as no edge near
 *       k      how much the plate can grow in the same shape inside the concrete, 1 down for 2 out (AISC 360-22 J8: A2 = k² A1), when the two are square to each other
 *   typedHost(anc, fcSaid, cover) → the same, as typed, for a wall or a beam
 *   anchorOf(anc, { d, embed, grade }) → { kind, hef, wide, below, Ase, Abrg, eh, fya, fu, ductile, post } | { why }     the rod as it is cast in
 *   common(anc, host) → the fields group.js takes that are the same for every load
 *   turned(pt, turn) → a point or a force from the plate's axes to the concrete's
 *   mpaOf(text) → f'c or null                a footing's concrete: '4000 psi', '28 MPa', 'C30/37'
 */
import { footOf, plateSize } from '../conn-base.js';
import { allParams } from '../conn-kinds.js';
import { boltStress, materialOf } from '../aisc/materials.js';
import { threadArea, nutArea, washerArea, nutWide, nutHigh } from './code.js';
import { SIDES } from './rec.js';
import { mpaOf, concreteOf, seatAt } from '../foot-rec.js';

export { mpaOf };
export const turned = ([x, y], deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, -x * s + y * c]; };

/** The concrete as typed: a wall, a beam, the side of a footing. */
export function typedHost(anc, fcSaid = null, cover = 75) {
  const edges = Object.fromEntries(SIDES.map((k) => [k, anc.edges?.[k] ?? Infinity])), none = SIDES.filter((k) => !Number.isFinite(edges[k])), fc = anc.fc || fcSaid;
  if (!fc) return { why: 'aci-fc' }; if (!anc.ha) return { why: 'aci-depth' };
  return { from: 'typed', fc, edges, ha: anc.ha, cover: anc.cover || cover, saidCover: !!anc.cover, turn: 0, none };
}
/** What a person has said, when nothing of it is missing. */
export const full = (o, keys) => (keys.every((k) => o[k] !== undefined) ? o : null);
export function hostOf(state, conn, anc, voff = 0, fcSaid = null) {
  const p = allParams(conn), F = footOf(state, conn, voff), S = plateSize(p);
  if (anc.from === 'typed') { const h = typedHost(anc, fcSaid); return h.why ? h : { ...h, k: grow(h.edges, h.ha, S) }; }
  const under = state.footings.find((x) => x.id === conn.extra?.footing); if (!under) return { why: 'aci-no-foot' }; if (!F) return { why: 'aci-no-foot' };
  // on a pedestal its sides are the edges; its height is the thickness, with the footing's when the rods go down into that
  const seat = seatAt(under, F.p[0], F.p[1]), f = seat.ped ? { ...seat, id: under.id, concrete: under.concrete, H: (p.embed || 0) + seat.cover > seat.ped.h ? seat.depth : seat.ped.h, mat: seat } : under;
  if (Math.abs(F.p[2] - (p.grout || 0) - f.top) > 0.5) return { why: 'aci-foot-off' };
  const r = (f.rotation || 0) * Math.PI / 180, a = [Math.cos(r), Math.sin(r)], d = [F.p[0] - f.x, F.p[1] - f.y], X = d[0] * a[0] + d[1] * a[1], Y = -d[0] * a[1] + d[1] * a[0], fc = anc.fc || fcSaid || concreteOf(f.concrete)?.fc;
  if (!fc) return { why: 'aci-fc' }; if (Math.abs(X) > f.L / 2 || Math.abs(Y) > f.B / 2) return { why: 'aci-foot-off' };
  const edges = { xp: f.L / 2 - X, xm: f.L / 2 + X, yp: f.B / 2 - Y, ym: f.B / 2 + Y }, turn = Math.round((r - Math.atan2(F.v[1], F.v[0])) * 180 / Math.PI * 1e6) / 1e6, q = ((turn % 180) + 180) % 180;
  const own = Math.min(q, 180 - q) < 0.01 ? S : Math.abs(q - 90) < 0.01 ? { ...S, length: S.width, width: S.length } : null;
  return { from: 'foot', footing: f.id, fc, edges, ha: f.H, cover: f.mat.cover, saidCover: true, turn, none: [], k: own ? grow(edges, f.H, own) : null, name: f.id };
}
/** The plate's shape grown about its middle until it meets an edge or the bottom at a slope of 1 in 2. */
const grow = (e, ha, S) => { const a = Math.min(e.xp, e.xm) / (S.length / 2), b = Math.min(e.yp, e.ym) / (S.width / 2), c = 1 + 4 * ha / Math.max(S.length, S.width); return Math.max(1, Math.min(a, b, c, 1e3)); };

export function anchorOf(anc, { d, embed, grade }) {
  if (anc.end === 'post') { const q = anc.post || {}; return { kind: 'post', d, hef: embed, wide: d, below: 0, Ase: 0, Abrg: 0, fya: 1, fu: 1, ductile: false, post: { ...q, ...Object.fromEntries(['np', 'nsa', 'vsa'].filter((k) => q[k]).map((k) => [k, q[k] * 1000])) } }; }
  const m = materialOf(grade, { product: 'rod', diameter: d }), b = m.ok ? null : boltStress(grade, { d, thread: 'N' }), st = m.ok ? { fya: m.fy, fu: m.fu } : b.ok && b.group === 'A307' ? { fya: 36 * 6.894757, fu: b.fu } : null;
  if (!st) return { why: 'aci-grade' };
  const th = threadArea(d); if (!th) return { why: 'aci-size' };
  // ASTM F1554 rods and A307 bolts are ductile steel elements (ACI 318 chapter 2; Design Guide 1, 4.3.2); another steel is not taken as one
  const ductile = /F1554|A307/i.test(grade), hook = anc.end === 'hook', w = !hook && anc.wash, tip = anc.tip || (hook ? d : nutHigh(d) + (w ? w.t : 0)), hef = embed - tip;
  if (!(hef > 0)) return { why: 'aci-short' }; if (hook && !anc.eh) return { why: 'aci-hook-said' };
  return { kind: hook ? 'hook' : 'headed', d, hef, below: tip, wide: hook ? d : w ? Math.max(w.side, nutWide(d)) : nutWide(d), Ase: th.A, Abrg: hook ? 0 : w ? washerArea(d, w.side, w.t) : nutArea(d), eh: anc.eh || 0, ...st, ductile, post: null };
}
export const common = (anc, host) => ({ ed: anc.ed || '19', fc: host.fc, edges: host.edges, ha: host.ha, cover: host.cover, lambda: anc.lam || 1, cracked: !anc.un, supN: !!anc.supN, supV: !!anc.supV, edgeBar: anc.bar || 0, redundant: !!anc.red, torqued: !!anc.torq, seis: anc.seis || null });
