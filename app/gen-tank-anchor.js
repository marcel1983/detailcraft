/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-anchor.js — the chairs round the foot of a tank and the rods that hold them (gen-tank.js): of each chair the top plate, cut to the curve of the shell, its two side plates, that stand on what the shell stands on, the plate
 * washer, and the rod with two nuts. No DOM. Millimeters. Their sizes come settled from tank/anchor.js. The chairs are one and the same piece, put in turned, so they have one mark.
 *
 *   buildTankChairs(K, rec, { D, ts, stats, set, chairs })      pieces QT<n> (top), QA<n>, QB<n> (sides), QW<n> (washer); welds QS<n>.1 .2 (top on the sides, both faces, shop), QC<n> (top to the shell), QV<n>.1 .2 (sides to the shell), QF<n>.1 .2 (sides to
 *       the bottom); rods QR<n>
 *     stats.chairs: the plan, with at (the angle of the first), clear { shell, base } (mm from the nearest seams), up (the top of the rod over the concrete), long (its length), kg (of the chairs; washers: of their plate washers)
 *   z = 0 is the upper face of what the shell stands on: the height of a chair counts from there
 */
import { mm, cutKg } from './gen-kit.js';
import { arcPath } from './gen-tank-plan.js';
import { turnFor, seamsAt, SEAM_CLEAR } from './tank-anchor.js';

const D2R = Math.PI / 180, STEEL = 7.85e-6;
/** The marks compare chairs to a whole millimeter: a place that falls on a half would round one way in one chair and the other way in the next, turned one. It moves by some hundredths, seen from this end and from the other (L away). */
const near = (v) => Math.abs(v - Math.floor(v) - 0.5) < 0.015, off = (v, L = 0, more = [0]) => [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06].map((d) => v + d).find((q) => more.every((m) => !near(q + m) && !near(L - q - m))) ?? v;
export function buildTankChairs(K, rec, { D, ts, stats, set, chairs }) {
  if (!rec.chairs || !chairs) return; const C = rec.chairs, s = chairs.size, n = chairs.n, d = chairs.d, Ro = D / 2 + ts[0] / 2, step = 360 / n, half = off(s.a / 2 + s.g / 2, s.a, [0, s.j / 2, s.j]) - s.a / 2, y1 = half + s.j, low = set.ring ? set.ring.t : set.bottom.t, h0 = s.h - s.c, seams = seamsAt(stats, rec.bottom.dir ?? 0, Ro + 30);
  if (s.e - d / 2 <= stats.beyond + (set.ring ? set.ring.Ro - set.bottom.R : 0) + 0.5) { K.say('tank-chair-rod', { e: mm(s.e), min: mm(chairs.size.least.bottom) }, true); return; }
  if (s.f < d / 4 || s.a < 2 * y1 + 5 || h0 < 60 || s.g < d + 6) { K.say('tank-chair-size', { a: mm(s.a), b: mm(s.b), g: mm(s.g), h: mm(s.h) }, true); return; }
  if (s.ws / 2 > s.e - 3 || s.kf < s.clip + 3) { K.say('tank-chair-room', { e: mm(s.e), k: mm(s.kf), min: mm(s.clip + 3) }, true); return; }
  if (s.proj < s.least.proj - 0.05) { K.say('tank-chair-short', { v: mm(s.proj), min: mm(s.least.proj) }, true); return; }
  const top = rec.courses[0].h - 20, ring = rec.rings ? rec.rings.at[0] - 20 - (K.sec(rec.rings.sec)?.depth ?? 0) : Infinity;   // under the ring the rod has to go in too
  if (s.h > top) { K.say('tank-chair-high', { h: mm(s.h), most: mm(top) }, true); return; } if (s.h + s.proj > ring) { K.say('tank-chair-ring', { h: mm(s.h), p: mm(s.proj), v: mm(s.h + s.proj), most: mm(ring) }, true); return; }
  if (step * D2R * Ro < s.a + 50) { K.say('tank-chair-many', { n, a: mm(s.a) }, true); return; }
  const first = turnFor(n, [...seams.shell, ...seams.base], Ro, s.a / 2, C.at), from = (l) => turnFor(n, l, Ro, s.a / 2, first.at).clear, clear = { shell: from(seams.shell), base: from(seams.base) }, hold = rec.ship === 'one' ? 'C1.1' : null, field = rec.ship === 'one' ? {} : { field: true };
  const t0 = first.at * D2R, X = [Math.cos(t0), Math.sin(t0)], Y = [-X[1], X[0]], at = (x, y, z) => [X[0] * x + Y[0] * y, X[1] * x + Y[1] * y, z], face = (y) => Math.sqrt(Ro * Ro - y * y), xo = Ro + s.b;
  const bulge = -Math.tan(Math.asin(s.a / 2 / Ro) / 2);   // the edge against the shell: an arc, hollow, a quarter of whose sweep this is the tangent of
  const mat = C.mat, zt = off(s.h - s.c / 2), turn = (i) => i * step * D2R, spin = (p, i) => { const c = Math.cos(turn(i)), q = Math.sin(turn(i)); return [p[0] * c - p[1] * q, p[0] * q + p[1] * c, p[2]]; }, xe = face(s.a / 2), xs = face(half), foot = xs + s.kf, Lt = xo - xe, tip = 2 * (xe + off((xs + Ro + s.kt) / 2 - xe, Lt)) - xs, w0 = xe + off(xs - xe + 2, Lt), w1 = xe + off(tip - xe - 0.5, Lt), zs = zt - off(zt - h0);
  const side = (y) => [at(xs + s.clip, y, 0), at(foot, y, 0), ...(tip - foot > 1 ? [at(tip, y, h0 - Math.min(20, h0 / 4))] : []), at(tip, y, h0), at(xs, y, h0), at(xs, y, s.clip)];
  let kg = 0, washers = 0; for (let i = 0; i < n; i++) {
    const k = (p) => `Q${p}${i + 1}`, like = (p) => (i ? { like: { of: `Q${p}1`, turn: turn(i), up: 0 } } : {}), on = hold ? { attach: hold } : { attach: k('T') }, W = (key, a, b, o, path) => K.weld(key, a, b, { ...o, path: path.map((p) => spin(p, i)) });
    K.plate(k('T'), { loop: [at(face(s.a / 2), -s.a / 2, zt), at(xo, -s.a / 2, zt), at(xo, s.a / 2, zt), [...at(face(s.a / 2), s.a / 2, zt), bulge]], n: [0, 0, 1], t: s.c, material: mat, name: 'gen.name.tank-chair', holes: [{ at: at(Ro + s.e, 0, zt), d: chairs.hole }], ...(hold ? { attach: hold } : {}), ...like('T') });
    for (const [p, y] of [['A', -(half + s.j / 2)], ['B', half + s.j / 2]]) K.plate(k(p), { loop: side(y), n: [Y[0], Y[1], 0], t: s.j, material: mat, name: 'gen.name.tank-chair-side', ...on, ...like(p) });
    const zw = s.h + s.wt / 2, u = s.ws / 2; K.plate(k('W'), { loop: [[-u, -u], [u, -u], [u, u], [-u, u]].map(([x, y]) => at(Ro + s.e + x, y, zw)), n: [0, 0, 1], t: s.wt, material: mat, name: 'gen.name.tank-chair-washer', holes: [{ at: at(Ro + s.e, 0, zw), d: d + 2 }], ...like('W') });
    // in the shop the top plate goes on its two sides, both faces of each; on site the chair is welded to the shell and to the bottom from outside
    [['A', -1], ['B', 1]].forEach(([p, w], q) => { W(`QS${i + 1}.${q + 1}`, k(p), k('T'), { type: 'fillet', size: s.wTop, sides: 'both' }, [at(w0, w * y1, zs), at(w1, w * y1, zs)]);
      W(`QF${i + 1}.${q + 1}`, k(p), baseAt(i, w * y1), { type: 'fillet', size: s.w, ...field }, [at(xs + s.clip, w * y1, 0), at(foot, w * y1, 0)]); W(`QV${i + 1}.${q + 1}`, k(p), shellAt(i, w * y1), { type: 'fillet', size: s.w, ...field, reach: 2 }, [at(face(y1), w * y1, s.clip), at(face(y1), w * y1, h0)]); });
    const c = shellAt(i, 0), w = Math.asin(s.a / 2 / Ro), a = t0 + turn(i); K.weld(`QC${i + 1}`, k('T'), c, { type: 'fillet', size: s.w, ...field, path: arcPath(Ro, a - w, a + w, s.h) });
    const len = s.proj + s.h + low + (C.grout ?? 0) + (C.embed ?? 0); K.bolt(`QR${i + 1}`, { d, length: Math.round(len * 10) / 10, grade: C.grade, kind: 'ANCHORBOLT', at: spin(at(Ro + s.e, 0, s.h + s.proj), i), axis: [0, 0, -1], proj: Math.round((s.proj - s.wt) * 10) / 10, onPlate: true, lock: true });
  }
  /** The plate of the first course that the chair meets there, and what it stands on: by the angle, for the weld has to name them. */
  function shellAt(i, y) { const a = (((first.at + i * step + Math.atan2(y, Ro) / D2R - stats.turn(0)) % 360) + 360) % 360; return `C1.${Math.min(stats.n, Math.floor(a / stats.step) + 1)}`; }
  function baseAt(i, y) { const a = (first.at + i * step) * D2R + Math.atan2(y, Ro + s.kf), r = Ro + (s.clip + s.kf) / 2;
    if (stats.ring) { const w = ((a / D2R - stats.ring.turn) % 360 + 360) % 360; return `A${Math.min(stats.ring.n, Math.floor(w * stats.ring.n / 360) + 1)}`; } if (!stats.bottom?.at) return 'B1.1';
    const b = a - (rec.bottom.dir ?? 0) * D2R, x = r * Math.cos(b), z = r * Math.sin(b), row = stats.bottom.at.find((q) => z <= q.y1 + 5) || stats.bottom.at.at(-1), j = row.xs.filter((v) => x > v).length; return `B${row.i + 1}.${j + 1}`; }
  for (const m of K.members) if (/^Q[TABW]/.test(m.key)) { const p = K.profileOf(m.profile), o = m.outline?.pts, L = Math.hypot(...m.end.map((v, i) => v - m.start[i])), w = o ? cutKg(o, p.t) : L * p.width * p.t * STEEL; kg += w; if (m.key[1] === 'W') washers += w; }
  const up = s.proj + s.h + low + (C.grout ?? 0), long = up + (C.embed ?? 0), rods = n * Math.PI / 4 * d * d * long * STEEL; stats.chairs = { ...chairs, at: first.at, clear, up, long, kg, washers, rodsKg: rods, low };
  if (Math.min(clear.shell, clear.base) < SEAM_CLEAR - 0.5) K.say('tank-chair-seam', { d: mm(Math.max(0, Math.min(clear.shell, clear.base))), min: String(SEAM_CLEAR) });
  if (C.embed === null) K.say('tank-chair-embed'); if (C.grout === null) K.say('tank-chair-grout');
}
