/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes only */
/**
 * cover/supports.js — what a surface of sheets is screwed to, read from the steel as it is made and not from the form that made it: a purlin moved by hand, one drawn by hand and a floor beam are read the same way.
 * No DOM. Millimetres.
 *
 *   barsOf(built) → [{ id, m, a, b, x, L, flats, part }]      the straight bars of the model that a sheet could lie on; no plates, no round ones, nothing rolled or bent. Kept with `built`, so ask as often as needed
 *       flats   [{ n, h, c, w }]  its flat sides: which way each looks, how far out it is from the bar's line, where its middle is across (a vector from the line) and how wide it is
 *   flatOn(bar, n, leans) → the flat side that looks along n, or null        leans: of a deck, also one that is not turned to its slope, while it is no more than TILT off and its edges are within 5 mm of the deck
 *   supportsOf(built, plane, ring, { only, apart }) → [{ s, u0, u1, width, id, ids }]      for lay.js: s is the middle of the flange, where the screws go, and not the back of the purlin
 *       only    a Set of member ids: nothing else is looked at        apart   of a deck: two beams side by side with air between them are two lines, for a sheet can end on either and not between them. The two angles of one member stay one. And a beam that stands upright holds it on a slight slope (flatOn)
 *       What lies in the plane within 5 mm and crosses the ribs. Two angles side by side (the chord of a joist) are one line; so are purlins one after the other, lapped or with the gap of a joint between them.
 */
import { add, sub, mul, dot, cross } from '../geom.js';

const NEAR = 5, ACROSS = 20, SIDE = 60, REACH = 110, LINE = 3;
export const JOINT_GAP = 130;   // two purlins end to end over a frame: their gap, and the plates or the web between them
const NOT = new Set(['PL', 'FLAT', 'CHS', 'ROD', 'PIPE', 'BAR']), LEAST = 25;

/** The flat sides of a section, in the bar's own axes [u, v]: along its hull, in one piece and long enough to lay a sheet on. The tips of two flanges are no side. */
function sides(part) {
  const P = part.profile.loops?.[0] || [], out = []; if (P.length < 3) return out;
  for (const n of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const of = (p) => p[0] * n[0] + p[1] * n[1], at = (p) => (n[1] ? p[0] : p[1]), h = Math.max(...P.map(of)); let lo = 0, hi = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (of(p) > h - 0.6 && of(q) > h - 0.6 && Math.abs(at(p) - at(q)) > hi - lo) { lo = Math.min(at(p), at(q)); hi = Math.max(at(p), at(q)); } });
    if (hi - lo >= LEAST) out.push({ n, h, mid: (lo + hi) / 2, w: hi - lo });
  }
  return out;
}
const kept = new WeakMap(), shapes = new WeakMap();
export function barsOf(built) {
  if (!built?.parts) return []; const had = kept.get(built.parts); if (had) return had;
  const out = [];
  for (const p of built.parts) {
    if (!p.member || !p.profile || NOT.has(p.profile.kind) || p.curve || p.bends || p.outline || p.shell || (p.attachTo && p.attachTo !== p.member) || !(p.length > 300)) continue;
    const f = p.frame, vo = p.voff || 0, a = f.o, b = add(f.o, mul(f.x, p.length)); let S = shapes.get(p.profile); if (!S) shapes.set(p.profile, S = sides(p));
    out.push({ id: p.member, part: p, a, b, x: f.x, L: p.length, flats: S.map(({ n, h, mid, w }) => { const k = n[1] ? 1 : 0; return { n: k ? mul(f.v, n[1]) : mul(f.u, n[0]), h: h + (k ? n[1] * vo : 0), c: k ? add(mul(f.u, mid), mul(f.v, n[1] * h + vo)) : add(mul(f.v, mid + vo), mul(f.u, n[0] * h)), w }; }) });
  }
  kept.set(built.parts, out); return out;
}
export const TILT = 0.1;   // the beams of a flat roof stand upright and step up with its slope. So much, and NEAR at the edge of the flange, is what we propose: no paper that we know gives a figure
export const leanOf = (f, n) => { const c = dot(f.n, n); return f.w / 2 * Math.sqrt(Math.max(0, 1 - c * c)) / c; };   // how far the edges of a flange are off when its middle touches
const best = (bar, n) => bar.flats.reduce((p, q) => (!p || dot(q.n, n) > dot(p.n, n) ? q : p), null);
export const flatOn = (bar, n, leans = false) => { const f = bar.flats.find((q) => dot(q.n, n) > 0.99995); if (f || !leans) return f || null; const q = best(bar, n), c = q ? dot(q.n, n) : 0; return c > 0 && Math.sqrt(1 - c * c) <= TILT * c && leanOf(q, n) <= NEAR ? q : null; };   // within half a degree, or as said of TILT
/** The one that nearly looks along n, within 20 degrees, whether a deck may lie on it or not. */
export const nearly = (bar, n) => { const q = best(bar, n); return q && dot(q.n, n) > 0.94 ? q : null; };

export function supportsOf(built, plane, ring, { only = null, apart = false } = {}) {
  const { o, u, s } = plane, n = cross(u, s), box = (k) => { const v = ring.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; }, U = box(0), S = box(1), all = [];
  for (const q of barsOf(built)) {
    if ((only && !only.has(q.id)) || Math.abs(dot(q.x, n)) * q.L > NEAR || Math.abs(dot(q.x, s)) * q.L > ACROSS) continue;
    const a = sub(q.a, o); if (Math.abs(dot(a, n)) > 1500) continue; const f = flatOn(q, n, apart); if (!f || Math.abs(dot(a, n) + (apart ? dot(f.c, n) : f.h)) > NEAR) continue;
    const c = add(a, f.c), e = add(c, mul(q.x, q.L)), at = (dot(c, s) + dot(e, s)) / 2, x = [dot(c, u), dot(e, u)].sort((i, j) => i - j);
    if (x[1] < U[0] || x[0] > U[1] || at + f.w / 2 < S[0] || at - f.w / 2 > S[1]) continue;
    all.push({ id: q.id, ids: [q.id], lo: at - f.w / 2, hi: at + f.w / 2, u0: x[0], u1: x[1], mid: at });
  }
  return joined(all, apart);
}

const TOUCH = 2;   // mm: no gap to speak of
function joined(all, apart) {
  all.sort((p, q) => p.mid - q.mid || p.u0 - q.u0);
  const over = (p, q) => Math.min(p.u1, q.u1) - Math.max(p.u0, q.u0), pairs = [];
  for (const q of all) {   // side by side: one line in the middle of both
    let p = null; for (let i = pairs.length - 1; i >= 0 && q.mid - pairs[i].mid < 400; i--) if (over(pairs[i], q) > 0.5 * Math.min(pairs[i].u1 - pairs[i].u0, q.u1 - q.u0) && q.lo - pairs[i].hi < (apart && pairs[i].id !== q.id ? TOUCH : SIDE)) { p = pairs[i]; break; }
    if (!p) { pairs.push({ ...q }); continue; }
    p.lo = Math.min(p.lo, q.lo); p.hi = Math.max(p.hi, q.hi); p.mid = (p.lo + p.hi) / 2; p.u0 = Math.min(p.u0, q.u0); p.u1 = Math.max(p.u1, q.u1); p.ids.push(...q.ids);
  }
  const rows = [];   // of one line: at the same height, or lapped, when the next one is beside the last by its flange
  for (const q of pairs.sort((a, b) => a.mid - b.mid || a.u0 - b.u0)) {
    let r = null; for (let i = rows.length - 1; i >= 0 && !r; i--) { if (q.mid - rows[i].top > REACH) { if (q.mid - rows[i].top > 2 * REACH) break; continue; } if (rows[i].some((p) => Math.abs(p.mid - q.mid) <= LINE || (over(p, q) > 0 && Math.abs(p.mid - q.mid) <= REACH && !(apart && over(p, q) > 0.5 * Math.min(p.u1 - p.u0, q.u1 - q.u0))))) r = rows[i]; }
    if (!r) rows.push(r = Object.assign([], { top: q.mid })); r.push(q); r.top = Math.max(r.top, q.mid);
  }
  const out = [];
  for (const r of rows) {
    const L = r.reduce((t, q) => t + q.u1 - q.u0, 0), at = r.reduce((t, q) => t + q.mid * (q.u1 - q.u0), 0) / L; let l = null;
    for (const q of r.sort((a, b) => a.u0 - b.u0)) { if (l && q.u0 - l.u1 <= JOINT_GAP) { l.u1 = Math.max(l.u1, q.u1); l.width = Math.min(l.width, q.hi - q.lo); l.ids.push(...q.ids); } else out.push(l = { s: at, u0: q.u0, u1: q.u1, width: q.hi - q.lo, id: q.id, ids: [...q.ids] }); }
  }
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0; return out.map((q) => ({ ...q, ids: [...new Set(q.ids)], s: r3(q.s), u0: r3(q.u0), u1: r3(q.u1), width: r3(q.width) })).sort((a, b) => a.s - b.s || a.u0 - b.u0);
}
