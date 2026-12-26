/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-thick.js — how thick the steel is where a weld is, and in how many runs the weld is laid. No DOM. Millimeters.
 *
 *   jointThick(w, built) → { thin, thick } or null     the thinner and the thicker of the walls the weld joins: a plate's thickness; of a section the flange, the web or the wall that is there, found by
 *                                                      looking which of them lies within reach of the other part. null: not known (a rolled or shaped piece whose place on the section is not told)
 *   grooveThick(w, built) → [{ t, length }] or null    of a complete penetration weld: what is welded through, and how much of its length that is. More than one when it runs round a section whose
 *                                                      flanges and web are not alike. null: not known
 *   runsOf(w, built) → { n, each } or null                    n equal runs of `each` mm; null: only the sum is known (runs of several lengths)
 *   elementAt(part, point) → the thickness of the flange or the web nearest a place in the model
 */
import { toWorld, toLocal, endX } from './geom.js';
import { contactOf } from './weld-contact.js';

const r4 = (v) => Math.round(v * 1e4) / 1e4;
const same = (l) => l.every((v) => Math.abs(v - l[0]) < 1e-6);
/** The walls of a section in its own axes: [{ t, u: [from, to], v: [from, to], el }]; one wall with no place when they are all alike. */
function walls(p) {
  const d = p.depth / 2, b = p.bf / 2;
  if (p.kind === 'I' || p.kind === 'C') {
    const web = p.kind === 'I' ? [-p.tw / 2, p.tw / 2] : [-b, -b + p.tw];
    return [{ el: 'flange', t: p.tf, u: [-b, b], v: [d - p.tf, d] }, { el: 'flange', t: p.tf, u: [-b, b], v: [-d, -d + p.tf] }, { el: 'web', t: p.tw, u: web, v: [-d + p.tf, d - p.tf] }];
  }
  if (p.kind === 'T') return [{ el: 'flange', t: p.tf, u: [-b, b], v: [d - p.tf, d] }, { el: 'web', t: p.tw, u: [-p.tw / 2, p.tw / 2], v: [-d, d - p.tf] }];
  const t = p.t || p.tw || p.tf;
  return t > 0 ? [{ el: 'wall', t }] : [];
}
const wallT = (p, el) => { const q = walls(p).find((x) => x.el === el) || walls(p).find((x) => x.el === 'wall'); return q?.t || 0; };

/** Places spread over a part: the corners and the middles of a plate's edges on both faces, a section's outline at five places along it. In the model. */
function spread(part) {
  const out = [], put = (x, u, v) => out.push(toWorld(part.frame, x, u, v, part.voff)), P = part.profile;
  if (P.kind === 'PL') {
    const w = P.width / 2, L = part.length, loop = part.outline?.pts || [[0, -w], [L, -w], [L, w], [0, w]];
    loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; for (const k of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const v of [P.depth / 2, -P.depth / 2]) put(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, v); });
    return out;
  }
  for (const loop of P.loops || []) {
    const step = Math.max(1, Math.floor(loop.length / 40));
    for (let i = 0; i < loop.length; i += step) for (const k of [0, 1]) {
      const a = loop[i], b = loop[(i + 1) % loop.length], u = k ? (a[0] + b[0]) / 2 : a[0], v = k ? (a[1] + b[1]) / 2 : a[1], x0 = endX(part, 'start', u, v), x1 = endX(part, 'end', u, v);
      for (const q of [0, 0.25, 0.5, 0.75, 1]) put(x0 + (x1 - x0) * q, u, v);
    }
  }
  return out;
}
const near = (r, x, gap) => x >= r[0] - gap && x <= r[1] + gap;
/** Which walls of `a` the part `b` comes within `gap` of. */
function touched(a, b, gap) {
  const W = walls(a.profile); if (!W.length) return [];
  if (same(W.map((q) => q.t))) return [W[0]];
  const hit = new Set(), L = a.length;
  for (const p of spread(b)) { const q = toLocal(a.frame, p, a.voff); if (q.x < -gap || q.x > L + gap) continue; for (const w of W) if (near(w.u, q.u, gap) && near(w.v, q.v, gap)) hit.add(w); }
  const V = walls(b.profile), box = V[0]?.u ? V : [{ u: [-b.profile.width / 2, b.profile.width / 2], v: [-b.profile.depth / 2, b.profile.depth / 2] }];
  let x0 = 0, x1 = b.length; if (b.outline) { const xs = b.outline.pts.map((q) => q[0]), us = b.outline.pts.map((q) => q[1]); x0 = Math.min(...xs); x1 = Math.max(...xs); box[0] = { ...box[0], u: [Math.min(...us), Math.max(...us)] }; }
  for (const w of W) if (!hit.has(w)) for (const k of [0, 0.5, 1]) for (const i of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const j of [0, 1]) {   // and the ends of its own walls against the other
    const u = w.u[0] + (w.u[1] - w.u[0]) * i, v = w.v[j], u2 = w.u[j], v2 = w.v[0] + (w.v[1] - w.v[0]) * i;
    for (const [y, z] of [[u, v], [u2, v2]]) { const s = endX(a, 'start', y, z), e = endX(a, 'end', y, z), q = toLocal(b.frame, toWorld(a.frame, s + (e - s) * k, y, z, a.voff), b.voff); if (q.x >= x0 - gap && q.x <= x1 + gap && box.some((r) => near(r.u, q.u, gap) && near(r.v, q.v, gap))) hit.add(w); }
  }
  return [...hit];
}

const shaped = (p) => !!(p.curve || p.shell || p.bends);
/** Joints that say themselves which wall of the member they are on. */
const ON = { 'conn.weld.f-web': 'web', 'stiff.weld.to-web': 'web', 'stiff.weld.to-flange': 'flange', 'stiff.weld.to-flange-cjp': 'flange', 'mitre.weld.to-web': 'web', 'mitre.weld.to-flange': 'flange', 'mitre.weld.web': 'web', 'sj.weld.sp-web': 'web', 'moment.weld.web': 'web', 'endplate.weld.stiff-flange': 'flange' };
const gapOf = (w) => 3 + (w.groove?.root || 0) + (w.across || 0) + (w.reach || 0);
const wallOn = (w) => ON[w.whereKey] || (w.zone === 1 || w.zone === -1 ? 'flange' : w.zone === 0 ? 'web' : null);

export function elementAt(part, p) {
  const W = walls(part.profile); if (!W.length) return 0;
  if (same(W.map((q) => q.t)) || shaped(part)) return same(W.map((q) => q.t)) ? W[0].t : 0;
  const q = toLocal(part.frame, p, part.voff), out = (r, x) => Math.max(r[0] - x, x - r[1], 0);
  return W.map((w) => [Math.hypot(out(w.u, q.u), out(w.v, q.v)), w.t]).sort((a, b) => a[0] - b[0])[0][1];
}
export function jointThick(w, built) {
  const [a, b] = w.between.map((id) => built.byId.get(id)); if (!a || !b) return null;
  const all = [];
  if (w.hand && w.path?.length) { const m = w.path.length > 1 ? w.path[Math.floor((w.path.length - 1) / 2)].map((v, i) => (v + w.path[Math.floor((w.path.length - 1) / 2) + 1][i]) / 2) : w.path[0]; for (const p of [a, b]) all.push(elementAt(p, m)); }
  else {
    const el = wallOn(w);
    for (const [p, q, i] of [[a, b, 0], [b, a, 1]]) {
      const W = walls(p.profile), one = W.length && same(W.map((x) => x.t));
      if (one) all.push(W[0].t); else if (el && i === 0) all.push(wallT(p.profile, el)); else if (shaped(p) || shaped(q)) all.push(0); else { const l = touched(p, q, gapOf(w)).map((x) => x.t); if (l.length) all.push(...l); else all.push(0); }
    }
  }
  return all.length && all.every((t) => t > 0) ? { thin: r4(Math.min(...all)), thick: r4(Math.max(...all)) } : null;
}
export function grooveThick(w, built) {
  if (w.kind !== 'cjp') return null;
  const [a, b] = w.between.map((id) => built.byId.get(id)); if (!a || !b) return null;
  const one = (t) => (t > 0 ? [{ t, length: w.length }] : null);
  if (w.hand) return one(w.thick);
  if (w.whereKey === 'sj.weld.sp-chan') { const p = a.profile, web = w.length - 2 * p.bf; return p.tf > 0 && p.tw > 0 && web > 0 ? [{ t: p.tf, length: 2 * p.bf }, { t: p.tw, length: web }] : null; }
  const el = ON[w.whereKey] && !/^(stiff|endplate|conn)\./.test(w.whereKey) ? ON[w.whereKey] : w.zone === 1 || w.zone === -1 ? 'flange' : w.zone === 0 ? 'web' : null; if (el) return one(wallT(a.profile, el));   // the beveled piece is the first

  if (b.profile.kind === 'PL') return one(b.profile.t);
  const q = walls(b.profile), p = walls(a.profile); return q.length && p.length && same(q.map((x) => x.t)) && same(p.map((x) => x.t)) ? one(Math.min(q[0].t, p[0].t)) : null;
}

/** Joints whose welds are not said to be on both sides, and yet are in this many equal runs. */
const TIMES = { 'sj.weld.sp-bar': 1, 'conn.weld.mo-cjp': 1, 'stiff.weld.doubler-long': 2, 'stiff.weld.doubler-side': 2, 'stiff.weld.doubler-end': 2, 'conn.weld.purlin': 2, 'conn.weld.tube-plate': 4, 'conn.weld.haunch-flange': 2, 'sj.weld.sp-web': 1, 'moment.weld.bar': 1, 'moment.weld.bar-ring': 1, 'moment.weld.bar-wall': 1, 'moment.weld.ring': 4,
  'sj.weld.tee-flange': 1, 'moment.weld.top': 1, 'moment.weld.bottom': 1, 'moment.weld.web': 1, 'moment.weld.wall-top': 1, 'moment.weld.wall-bottom': 1, 'moment.weld.seat-top': 1, 'moment.weld.seat-bottom': 1, 'moment.weld.ring-top': 1, 'moment.weld.ring-bottom': 1, 'moment.weld.reinf': 1, 'moment.weld.tab-side': 1, 'mitre.weld.outside': 1, 'mitre.weld.inside': 1, 'mitre.weld.web': 1, 'sj.weld.sp-flange': 1, 'conn.weld.ep-flange': 1, 'stiff.weld.doubler-stiffener': 1 };
/** Welds on both sides whose runs are not all as long: to a web and to flanges in one, or through both walls. */
const UNEVEN = new Set(['conn.weld.col-stiffener', 'conn.weld.mitre-stiffener', 'conn.weld.mo-web', 'conn.weld.stiffener', 'conn.weld.seat-stiff', 'mitre.weld.to-flange']);
export function runsOf(w, built) {
  if (!(w.length > 0)) return null; if (w.member) return contactOf(w, built).runs;
  if (w.hand) {
    const [a, b] = w.sideLengths || [w.length, 0]; if (w.kind === 'plug') return w.count ? { n: w.count, each: w.len } : null;
    if (w.pitch > 0 && w.len > 0) { const n = (a + b) / w.len; return Math.abs(n - Math.round(n)) < 1e-3 ? { n: Math.round(n), each: w.len } : null; }
    return a > 0 && b > 0 ? (Math.abs(a - b) < 0.5 ? { n: 2, each: a } : null) : { n: 1, each: a + b };
  }
  if (UNEVEN.has(w.whereKey) || (w.stair && w.both && !w.whereKey && !w.oneSide)) return null;
  if (w.whereKey === 'conn.weld.tab') { const p = built?.byId.get(w.between[1]); if (!p || w.length / 2 > Math.max(p.length, p.profile.width || 0) + 1) return null; }   // a full depth tab is welded to the flanges as well
  const n = TIMES[w.whereKey] || (w.both ? 2 : w.allRound ? 1 : 0); return n ? { n, each: laidLength(w, built) / n } : null;
}
/** The whole length of a weld, every side of it: what is laid down. A piece made one assembly with another has what touches (weld-contact.js); three welds of the stairs (stair.js) name one side of the two; `laid`: a weld whose length is told for its strength in another way (stair-landing.js). */
export const laidLength = (w, built) => (w.member ? contactOf(w, built).mm : (w.laid || w.length) * (w.both && w.oneSide ? 2 : 1));
