// SPDX-License-Identifier: Apache-2.0
/**
 * rail-own.js: a railing by itself, without a stair (gen: 3): along a line of points, the edge of a slab or the top of beams. Host-free. Millimetres.
 *
 *   defaults3(rule)            clean3(rec) → { ok, stair } | { ok: false, error }        mirror3(rec) → the fields that change in the other hand
 *   build3(rec, { profileOf }) → { rec, gen: 3, parts, welds, bolts, problems, railing, feet: [{ key, p, size, length }] (posts to be welded to steel that is not the railing's own), stats }
 *   outline3(rec)            → { lines, box }        sections3(rec)
 *
 *   rec = { gen: 3, rule, x, y, z, dir, material (of the plates and bars), pts: [[a, b, z] …] (in its own axes: the edge one can fall from, or the middle of the beams; z = the walking surface), side ('L' | 'R': where one can
 *     fall, going along the points), stand ('slab' | 'steel'), under (from the walking surface down to what the posts stand on: a grating on beams), on: [ids of the model's members it stands on], phase, no (its number among the railings: 'RL-<no>'), rail }
 *   A line that ends where it begins goes round as one railing. A stretch between two points of different height climbs evenly.
 */
import { RULES, DEFAULT_RULE } from './steelstair.js';
import { cleanRail, mirrorRail, railDefaults, railAt, railSections } from './rail-rec.js';
import { railRule } from './rail-rules.js';
import { makeRailing, freshRailing } from './rail-make.js';
import { wrap } from './rail-stair.js';
import { makeKit } from './stair-kit.js';

const text = (v, d) => (typeof v === 'string' && v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40)) || d, fin = (v, lo, hi) => { const n = typeof v === 'number' || (typeof v === 'string' && v !== '') ? Number(v) : NaN; return Number.isFinite(n) && n >= lo && n <= hi ? n + 0 : null; };
export function defaults3(rule = DEFAULT_RULE) {
  return { gen: 3, rule, x: 0, y: 0, z: 0, dir: 0, material: 'A36', pts: [[0, 0, 0], [6000, 0, 0]], side: 'L', stand: 'slab', under: 0, rail: { ...railDefaults(rule), hand: 'none' } };
}
export function clean3(rec) {
  if (!rec || typeof rec !== 'object') return { ok: false, error: 'stair' };
  const rule = typeof rec.rule === 'string' && Object.hasOwn(RULES, rec.rule) ? rec.rule : DEFAULT_RULE, d = defaults3(rule), out = { gen: 3, rule };
  for (const k of ['x', 'y', 'z']) { const n = fin(rec[k] ?? 0, -1e7, 1e7); if (n === null) return { ok: false, error: k }; out[k] = n; }
  const dir = fin(rec.dir ?? 0, -1e5, 1e5); if (dir === null) return { ok: false, error: 'dir' }; out.dir = ((dir % 360) + 360) % 360;
  out.material = text(rec.material, d.material);
  if (!Array.isArray(rec.pts) || rec.pts.length < 2 || rec.pts.length > 60) return { ok: false, error: 'pts' };
  out.pts = [];
  for (const p of rec.pts) { if (!Array.isArray(p)) return { ok: false, error: 'pts' }; const q = [fin(p[0], -1e6, 1e6), fin(p[1], -1e6, 1e6), fin(p[2] ?? 0, -1e6, 1e6)]; if (q.includes(null)) return { ok: false, error: 'pts' }; const w = out.pts[out.pts.length - 1]; if (w && Math.hypot(q[0] - w[0], q[1] - w[1]) < 50) return { ok: false, error: 'pts' }; out.pts.push(q); }
  out.side = rec.side === 'R' ? 'R' : 'L'; out.stand = rec.stand === 'steel' ? 'steel' : 'slab'; out.under = fin(rec.under ?? 0, 0, 1000) ?? 0;
  if (Array.isArray(rec.on)) { const on = [...new Set(rec.on.filter((q) => typeof q === 'string' && /^[A-Za-z0-9_.-]{1,40}$/.test(q)))].slice(0, 60); if (on.length) out.on = on; }
  if (Number.isInteger(rec.phase) && rec.phase > 1 && rec.phase < 1000) out.phase = rec.phase;
  out.rail = cleanRail(rec.rail || d.rail, out) || d.rail;
  if (Number.isInteger(rec.no) && rec.no > 0 && rec.no < 10000) out.no = rec.no;
  return { ok: true, stair: out };
}
export const mirror3 = (rec) => ({ pts: rec.pts.map(([a, b, z]) => [a, -b + 0, z]), side: rec.side === 'L' ? 'R' : 'L', rail: mirrorRail(rec.rail) });
export const sections3 = (rec) => [...new Set(railSections(rec.rail))];

export function build3(rec, { profileOf = () => null } = {}) {
  const G = { rec, gen: 3, parts: [], welds: [], bolts: [], problems: [], edges: [], feet: [], railing: freshRailing() }, kit = makeKit(rec, G, profileOf), ru = railRule(rec.rule), steel = rec.stand === 'steel', n = rec.pts.length;
  const opt = { ...rec.rail, ...(steel ? { fix: 'top' } : {}) }, sg = rec.side === 'L' ? 1 : -1, legs = [], ring = n > 3 && Math.hypot(rec.pts[0][0] - rec.pts[n - 1][0], rec.pts[0][1] - rec.pts[n - 1][1]) < 1 && Math.abs(rec.pts[0][2] - rec.pts[n - 1][2]) < 0.5;
  if (steel && rec.rail.fix !== 'top') kit.say('rail-own-top', {});
  for (let i = 0; i + 1 < n; i++) {
    const p = rec.pts[i], q = rec.pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = kit.W(p, p[2]), b = kit.W(q, q[2]), out = kit.vec([-(q[1] - p[1]) / L * sg, (q[0] - p[0]) / L * sg, 0]), k = (q[2] - p[2]) / L, key = 'e' + (i + 1), own = railAt({ ...opt, L: 'guard', R: 'guard' }, key, rec.side);
    legs.push({ key, kind: 'own', side: rec.side, a: a.slice(0, 2), b: b.slice(0, 2), out: out.slice(0, 2), opt: { ...own, fix: opt.fix }, solid: !steel, z: a[2], slope: Math.abs(q[2] - p[2]) > 0.5 ? { t0: 0, z0: a[2], t1: L, z1: b[2] } : null, over: Math.abs(q[2] - p[2]) > 0.5 ? 0 : undefined, wide: Infinity, flat: false,
      foot: (t) => ({ z: a[2] + k * t - rec.under, key: null, deep: 200, slope: Math.abs(k) > 1e-6 ? k : 0 }) });
    G.edges.push({ key, chain: rec.side, of: key, kind: 'own', side: '', pts: [a, b], out, beam: null, open: true });
  }
  if (!steel && legs.some((l) => l.slope) && opt.slab === 'base') kit.say('rail-base-slope', {});
  if (steel && legs.length && opt.inset < 0) for (const l of legs) l.opt.inset = 0;
  makeRailing(kit, G, legs, ru, { ring }); wrap(kit, G, ru);
  const run = G.railing.runs.reduce((a, r) => a + r.strip.len, 0) || G.railing.hands.reduce((a, r) => a + r.strip.len, 0);
  return { ...G, storeys: [], flights: [], landings: [], stats: { risers: 0, treadCount: 0, height: 0, run, posts: G.parts.filter((p) => /post\d+$/.test(p.key)).length } };
}
export function outline3(rec) {
  const c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), W = ([a, b, z], up = 0) => [rec.x + c * a - s * b, rec.y + s * a + c * b, rec.z + z + up], h = rec.rail.h || 1067, lines = [], P = rec.pts;
  P.forEach((p, i) => { lines.push([W(p), W(p, h)]); if (i) lines.push([W(P[i - 1]), W(p)], [W(P[i - 1], h), W(p, h)]); });
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  return { lines, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
