/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols */
/**
 * anchor/rebar.js — anchor reinforcement in place of the concrete's breakout (ACI 318 17.5.2.1, both editions). No DOM. N, mm, MPa.
 *
 *   barsN(q, r, N) → { rows: [S…], … }      hairpins or stirrups beside the anchors: r { bar, legs (for the group), at (anchor to leg, clear in plan), top (cover over them), hook }
 *   barsV(q, r, V) → the same in shear      r { bar, legs, wrap: they go round the anchors and touch them }
 *
 * Both sides of the breakout surface have to develop the bar's whole yield strength: above it the hook of the stirrup (25.4.3) or a hairpin's bend round an
 * edge bar, below it a straight end (25.4.2). The surface falls 1 in 1.5 from the anchor's head, so what is left under it is hef − top − at/1.5 less the hook.
 * Lengths: rc/anchorage.js, whose clauses are ACI 318-19's; the 318-25 text of 25.4 was not compared, which the report says.
 */
import { S } from '../aisc/strength.js';
import { BARS } from '../rebar.js';
import { develop, hookDevelop } from '../rc/anchorage.js';
import { cite, factors } from './code.js';

export const barOf = (name) => BARS.get(name) || null;
const area = (b) => b.area ?? Math.PI / 4 * b.db * b.db;
const lengths = (q, b, fy) => { const o = { fc: q.fc, fy, lambda: q.lambda }, one = { db: b.db, area: area(b) }; return { ld: develop(one, o).value, ldh: hookDevelop(one, o).value }; };

export function barsN(q, r) {
  const b = barOf(r.bar); if (!b) return { why: 'aci-bar' };
  const f = factors(q.ed, { mode: 'bar' }), L = lengths(q, b, r.fy), drop = r.at / 1.5;
  // over the surface: from the bar's top to where the surface crosses it; under it: what is left down to the bar's end
  const above = q.hef - r.top - drop, below = r.deep - (q.hef - drop);
  return { s: S(cite(q.ed, '17.5.2.1.1'), r.legs * area(b) * r.fy, f.phi, null, [['A_s', r.legs * area(b), 'mm2'], ['f_y', r.fy, 'MPa']]), above, below, needTop: L.ldh, needLow: L.ld, far: r.at, most: 0.5 * q.hef, big: b.db > 16.1 };
}
export function barsV(q, r, c1) {
  const b = barOf(r.bar); if (!b) return { why: 'aci-bar' };
  const f = factors(q.ed, { mode: 'bar' }), L = lengths(q, b, r.fy);
  return { s: S(cite(q.ed, '17.5.2.1.2'), r.legs * area(b) * r.fy, f.phi, null, [['A_s', r.legs * area(b), 'mm2'], ['f_y', r.fy, 'MPa']]), have: r.long - (Number.isFinite(c1) ? c1 : 0), need: L.ld, big: b.db > 19.2 };
}
