/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-roof.js — the plates of the cone roof of a tank (gen-tank.js): petals that lie on the angle at the top of the shell, low and high by turns, and the cap over their inner ends, with their welds. No DOM. Millimeters.
 * Where they lie and how they are divided is worked out in tank/roof.js; what is asked for is in tank-roof.js.
 *
 * What carries it, when it is asked for: gen-tank-roof-frame.js.
 *
 * Plates that lap lie flat on one another in the model: every second petal is one thickness higher all along, and the cap one more. At the angle the high ones stand over it by a thickness: on site they are drawn down before
 * they are welded, as the lapped plates of a bottom are, and their weld has a reach for it (hand-welds.js).
 *
 *   buildTankRoof(K, rec, { D, ts, stats, set })      pieces Y<petal>.<piece from the edge>, YC (cap); welds YS<petal>.<piece>.<petal>.<piece> (laps), YJ<petal>.<piece> (between the pieces of a petal), YE<petal>.<angle> (round the edge),
 *       YK (the seam of the cap), YR<petal> (round the cap)
 *     stats.roof { ...planRoof, plates, kg (petals), kgCap, CA, by 'typed' | 'calc', rows (roofRows), dead }
 */
import { mm } from './gen-kit.js';
import { shellOf } from './shell.js';
import { MAX_SHELLS, sayShell } from './shell-part.js';
import { plateName } from './profiles.js';
import { bevelOf, fitsSheet } from './gen-shell.js';
import { groove } from './gen-tank-shell.js';
import { shared, arcPath } from './gen-tank-plan.js';
import { legsOf } from './tank-settle.js';
import { planRoof, roofRows, thinRoof, petalPlate, petalHeight } from './tank/roof.js';
import { nextPlate } from './tank/shell.js';
import { withRoof, roofFails } from './tank/roof-words.js';
import { buildRoofFrame } from './gen-tank-roof-frame.js';

const D2R = Math.PI / 180, STEEL = 7.85e-6, SHORT = 20;
const one = (v) => String(Math.round(v * 10) / 10), two = (v) => String(Math.round(v * 100) / 100);

export function buildTankRoof(K, rec, { D, ts, stats }) {
  const R = rec.roof; if (!R) return; const stop = (code, fills = {}) => K.say('tank-roof-' + code, fills, true);
  if (rec.cover !== 'supported') { stop(rec.cover === 'self' ? 'self' : 'cover'); return; } if (!rec.top || !stats.top) { stop('angle'); return; }
  const v = stats.calc?.v ?? null, api = v?.code === 'api650-13', CA = R.ca ?? rec.liquid.ca, least = api ? thinRoof(v, CA ?? 0) : null, own = R.t ?? (least === null ? null : nextPlate(v.stock.ts, (x) => x + 0.24 >= least && x + 0.01 >= 4.7625 + (CA ?? 0)));
  if (own === null) { stop('thick'); return; } const c = rec.courses.length - 1, legs = legsOf(K.sec(rec.top.sec), rec.top.leg === 'up'), roof = { ...R, t: own };
  const P = planRoof({ D, ts: ts[c], high: stats.high, legs, turn: rec.top.turn, weld: rec.top.weld, sheet: { l: rec.stock.l, w: rec.stock.w, tl: 2 * rec.stock.trimL, tw: 2 * rec.stock.trimW }, gap: rec.vj.gap, roof, fits: fitsSheet });
  if (P.why) { const [code, f] = P.why; if (code === 'shape') K.say('shape', { why: sayShell(f.bad) }, true); else stop(code, Object.fromEntries(Object.entries(f).map(([k, x]) => [k, typeof x === 'number' ? mm(x) : x]))); return; }
  const { n, step, up, sin, cos, t } = P, k = P.k, made = K.members.filter((m) => m.shell).length; if (made + n * k + 1 > MAX_SHELLS) { K.say('tank-many', { n: made + n * k + 1, max: MAX_SHELLS }, true); return; }

  const bev = bevelOf(rec.vj, t), hold = rec.ship === 'one' ? { attach: 'C1.1' } : {}, field = rec.ship === 'one' ? {} : { field: true }, profile = K.profileOf(plateName(t, 100)), zm = P.top + t / 2 * cos, key = (i, j) => `Y${i + 1}.${j + 1}`, turn = (i) => rec.seam + (i + 0.5) * step, low = (i) => i % 2 === 0; let kg = 0;
  for (let i = 0; i < n; i++) P.cuts[low(i) ? 0 : 1].forEach((q, j) => {
    const shell = petalPlate(P, q, { ...(bev && j ? { bev0: { ...bev, side: 'out' } } : {}), ...(bev && j < k - 1 ? { bev1: { ...bev, side: 'out' } } : {}) }), H = petalHeight(P, q), V = shellOf(shell, H, t), z = zm + q[0] * sin + (low(i) ? 0 : up), a = turn(i) * D2R;
    K.bar(key(i, j), { type: 'plate', profile: plateName(t, V.w), material: R.mat, a: [0, 0, z], b: [0, 0, z + H], u: [Math.cos(a), Math.sin(a), 0], shell, name: 'gen.name.tank-roof', ...hold }); kg += V.area * profile.t * STEEL;
  });
  // ---- the laps: a fillet along the edges of the high ones, on the low ones ----
  const rho = (d) => (P.rm - d * cos) / cos, x = P.lap / 2, off = (d) => Math.asin(x / rho(d)) / cos;   // the edge is straight in the pattern: how far it is from the seam, as an angle round the axis
  const under = (d, a, z) => { const r = P.rm - d * cos - t / 2 * sin; return [r * Math.cos(a), r * Math.sin(a), z + zm + d * sin - t / 2 * cos]; }, from = off(0);
  for (let i = 1; i < n; i += 2) for (const s of [-1, 1]) {
    const beside = (i + s + n) % n, seam = (turn(i) + s * step / 2) * D2R; P.cuts[1].forEach((q, j) => P.cuts[0].forEach((o, m) => {
      const a = Math.max(q[0], o[0]), b = Math.min(q[1], o[1]); if (b - a < 1) return;
      K.weld(`YS${i + 1}.${j + 1}.${beside + 1}.${m + 1}${n === 2 && s > 0 ? '-1' : ''}`, key(i, j), key(beside, m), { type: 'fillet', size: t, path: Array.from({ length: 9 }, (_, g) => { const d = a + (b - a) * g / 8; return under(d, seam + s * off(d), up); }), ...field, ...(b - a < SHORT ? { maybe: true } : {}) });
    }));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < k; j++) K.weld(`YJ${i + 1}.${j + 1}`, key(i, j), key(i, j + 1), { ...groove(rec.vj, [bev, bev]), edge: 'B+', tol: Math.min(5, rec.vj.gap + 1.5), most: 1, ...field });
  // ---- round the edge, on the angle; the high ones between the laps ----
  const T = stats.top; for (let i = 0; i < n; i++) {
    const l = low(i), o = l ? from : -from, span = [(turn(i) - step / 2) * D2R - o, (turn(i) + step / 2) * D2R + o], z = P.top + (l ? 0 : up);
    for (let j = 0; j < T.n; j++) shared(span, [(T.turn + j * T.step) * D2R + T.gap / 2, (T.turn + (j + 1) * T.step) * D2R - T.gap / 2]).forEach(([a, b], g) => {
      const len = (b - a) * P.Rb; if (len > 1) K.weld(`YE${i + 1}.${j + 1}${g ? '-' + g : ''}`, key(i, 0), `T${j + 1}`, { type: 'fillet', size: t, path: arcPath(P.Rb, a, b, z), ...field, ...(l ? {} : { reach: Math.max(6, Math.ceil(up + 1)) }), ...(len < SHORT ? { maybe: true } : {}) });
    });
  }
  // ---- the cap ----
  const C = P.cap, Cg = Math.max(2, rec.vj.gap), rc = C.r, Hc = (rc - C.tip) * P.tan, zc = zm + (P.rm - rc) * P.tan + 2 * up, shell = { kind: 'cone', s0: { r: rc }, s1: { r: C.tip }, from: 0, to: 360, gap: Cg, k: 0.5, ...(bev ? { bev: { ...bev, side: 'out' } } : {}) }, V = shellOf(shell, Hc, t);
  if (V.bad) { K.say('shape', { why: sayShell(V.bad) }, true); return; } if (!fitsSheet(V, { l: rec.stock.l, w: rec.stock.w, tl: 2 * rec.stock.trimL, tw: 2 * rec.stock.trimW })) { stop('cap-stock', { d: mm(C.d) }); return; }
  const ac = turn(1) * D2R; K.bar('YC', { type: 'plate', profile: plateName(t, V.w), material: R.mat, a: [0, 0, zc], b: [0, 0, zc + Hc], u: [Math.cos(ac), Math.sin(ac), 0], shell, name: 'gen.name.tank-cap', ...hold });
  K.weld('YK', 'YC', 'YC', { ...groove({ ...rec.vj, gap: Cg }, [bev, bev]), edge: '1+', tol: Math.min(5, Cg + 1.5), most: 1, ...field });
  { const r = rc - t / 2 * sin, z = zc - t / 2 * cos, o = off((P.rm - rc) / cos); for (let i = 0; i < n; i++) { const a = (turn(i) - step / 2) * D2R, b = (turn(i) + step / 2) * D2R, l = low(i), s = l ? [a + o, b - o] : [a - o, b + o]; if ((s[1] - s[0]) * r > 1) K.weld(`YR${i + 1}`, 'YC', key(i, k - 1), { type: 'fillet', size: t, path: arcPath(r, s[0], s[1], z), ...field, ...(l ? { reach: Math.max(6, Math.ceil(up + 1)) } : {}) }); } }

  stats.roof = { ...P, plates: n * k + 1, kg, kgCap: V.area * profile.t * STEEL, CA: CA ?? null, by: R.t === null ? 'calc' : 'typed', rows: roofRows(P, { v, roof, CA: CA ?? null }) }; if (roof.frame && !buildRoofFrame(K, rec, { D, ts, stats, legs }, stats.roof, roof)) return; if (stats.calc) stats.calc = withRoof(stats.calc, stats.roof);
  K.say('tank-roof-made', { n, l: one(P.L), w: one(P.w), t: two(t) }); const bad = roofFails(stats.roof, rec.units, (q) => q).length; if (bad) K.say('tank-roof-bad', { n: bad }); if (!api) K.say('tank-roof-unread');
}
