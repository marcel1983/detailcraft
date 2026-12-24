/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols */
/**
 * anchor/lug.js — a shear lug under a base plate: ACI 318 17.11 (φ 0.65 for bearing and for breakout; 318-25 has ψa in the breakout) for the concrete and
 * AISC 360-22 with Design Guide 1, 3rd ed., 4.3.3 for its steel and weld. No DOM. N, mm, MPa.
 *
 *   lugRows(R, i) → { T: what its moment adds to the anchors' pull, box, A: the area that presses (Aef,sl) }
 *   i { ed, V, dir: [x, y] of the shear on the concrete's axes, w (along the plate, square to the shear), t, deep (under the plate), grout, fy, fu, weld (leg), fexx, tp, fyp,
 *       fc, lambda, cracked, supV, edgeBar, seis, edges, ha, hef, anchors (how many), pulled, P (N pushed down), pull, nNsa, Abp, lever }
 *       lever   from the rods in tension to the middle of what presses (DG1 4.7-5): the lug's moment over it is the anchors' share
 */
import { S, YIELD, SHEAR, RUPTURE } from '../aisc/strength.js';
import { cite, factors, fcMost } from './code.js';
import { EDGES } from './shear.js';
import { psiA } from './tension.js';

export function lugRows(R, i) {
  const c = (s) => cite(i.ed, s), V = Math.abs(i.V), hsl = i.deep - i.grout, fc = Math.min(i.fc, fcMost(false)); if (V < 1) return { T: 0 };
  if (!(hsl > 0)) { R.open('lugBear', 'concrete', c('17.11.1.1'), 'lug-grout'); return { T: 0 }; }
  if (i.anchors < 4) R.open('lugBear', 'concrete', c('17.11.1.1.2'), 'lug-four');
  if (i.pulled) { R.limit('lugDeep', 'anchors', c('17.11.1.1.8'), i.hef / hsl, 2.5, { least: true, inputs: [['h_{ef}', i.hef, 'mm'], ['h_{sl}', hsl, 'mm']] }); if (i.csl > 0) R.limit('lugFar', 'anchors', c('17.11.1.1.8'), i.hef / i.csl, 2.5, { least: true, inputs: [['h_{ef}', i.hef, 'mm'], ['c_{sl}', i.csl, 'mm']] }); }
  // only what is within two lug thicknesses of the plate, less the grout, presses on the concrete with its whole strength (17.11.2.1.1)
  const h = Math.min(hsl, Math.max(0, 2 * i.t)), A = h * i.w, psi = i.pull > 1 ? Math.max(0, 1 - i.pull / (i.nNsa || 1e-9)) : i.P > 1 ? Math.min(2, 1 + 4 * i.P / (i.Abp * fc)) : 1;
  R.add('lugBear', 'concrete', S(c('17.11.2.1'), 1.7 * fc * A * psi, factors(i.ed, { mode: 'lug' }).phi, null, [["f'_c", fc, 'MPa'], ['A_{ef,sl}', A, 'mm2'], ['\\psi_{brg,sl}', psi, '']]), V);
  // breakout towards each edge the shear goes to, and along those beside it
  const f = factors(i.ed, { mode: 'lugBreak', supV: i.supV }), pc = i.seis || i.cracked ? [1, 1.2, 1.4][i.edgeBar || 0] : 1.4; let worst = null;
  for (const edge of ['xp', 'xm', 'yp', 'ym']) {
    const [k, sg, tk] = EDGES[edge], comp = k === 'x' ? i.dir[0] : i.dir[1]; if (!Number.isFinite(i.edges[edge])) continue;
    const to = sg * comp > 0.7, par = Math.abs(comp) < 0.3; if (!to && !par) continue;
    const across = par ? i.t : i.w, c0 = i.edges[edge] - (to ? i.t / 2 : 0), sides = [i.edges[tk + 'p'], i.edges[tk + 'm']]; if (!(c0 > 0)) continue;   // along an edge: from the lug's middle (17.11.3.2)
    let c1 = c0; const a = sides.map((x) => x - across / 2), thin = i.ha < 1.5 * c1 && Math.max(...a) < 1.5 * c1; if (thin) c1 = Math.min(c1, Math.max(Math.max(...a) / 1.5, i.ha / 1.5));
    const r = 1.5 * c1, L = across + Math.min(r, a[0]) + Math.min(r, a[1]), H = Math.min(i.ha, h + r), Af = par ? 0 : h * across, AVc = L * H - Af, AVco = 4.5 * c1 * c1, Vb = 3.7 * (i.lambda || 1) * Math.sqrt(fc) * c1 ** 1.5;
    const ca2 = Math.max(0, Math.min(...a)), ped = par || ca2 >= r ? 1 : 0.7 + 0.3 * ca2 / r, ph = i.ha < r ? Math.sqrt(r / i.ha) : 1, s = S(c(par ? '17.11.3.2' : '17.11.3.1'), (par ? 2 : 1) * f.psi * AVc / AVco * ped * pc * ph * Vb, f.phi, null, [...psiA(f), ['c_{a1}', c0, 'mm'], ...(h < hsl ? [['h_{ef,sl}', h, 'mm']] : []), ['A_{Vc}', AVc, 'mm2'], ['A_{Vco}', AVco, 'mm2'], ['\\psi_{ed,V}', ped, ''], ['\\psi_{c,V}', pc, ''], ['\\psi_{h,V}', ph, ''], ['V_b', Vb, 'N']]);
    const ratio = V / (s.phi * s.Rn); if (!worst || ratio > worst.ratio) worst = { s, ratio, edge, c1, run: [-Math.min(sides[1], across / 2 + r), Math.min(sides[0], across / 2 + r)], at: c0 };
  }
  if (worst) R.add('lugBreak', 'concrete', worst.s, V, { note: 'aci-edge-' + worst.edge });
  // its steel: a cantilever from the plate, bent by the shear at the middle of the concrete it presses on
  const arm = i.grout + h / 2, M = V * arm;
  const Z = i.w * i.t * i.t / 4, y = S('J4.5', i.fy * Z, ...YIELD, [['F_y', i.fy, 'MPa'], ['b_{sl}', i.w, 'mm'], ['t_{sl}', i.t, 'mm']]), u = S('J4.5', i.fu * Z, ...RUPTURE, [['F_u', i.fu, 'MPa'], ['b_{sl}', i.w, 'mm'], ['t_{sl}', i.t, 'mm']]), sy = S('J4-3', 0.6 * i.fy * i.w * i.t, ...SHEAR, [['F_y', i.fy, 'MPa'], ['A_{gv}', i.w * i.t, 'mm2']]), su = S('J4-4', 0.6 * i.fu * i.w * i.t, ...RUPTURE, [['F_u', i.fu, 'MPa'], ['A_{nv}', i.w * i.t, 'mm2']]);
  const least = (a, b) => (a.phi * a.Rn <= b.phi * b.Rn ? a : b), sb = least(y, u), sv = least(sy, su);
  R.add('lugBend', 'lug', sb, M, { unit: 'Nmm' }); R.add('lugShear', 'lug', sv, V);
  R.limit('lugBoth', 'lug', 'M 9-1', M / (sb.phi * sb.Rn) + (V / (sv.phi * sv.Rn)) ** 4, 1);
  const rv = V / (2 * i.w), rm = M / ((i.t + 2 * i.weld / 3) * i.w); if (i.weld > 0) R.add('lugWeld', 'lug', S('J2-4', 0.6 * i.fexx * 0.7071 * i.weld, ...RUPTURE, [['F_{EXX}', i.fexx, 'MPa'], ['w', i.weld, 'mm']]), Math.hypot(rv, rm), { unit: 'N/mm' }); else R.open('lugWeld', 'lug', 'J2-4', 'weld-lines');
  R.limit('lugPlate', 'plate', 'DG1 4.3.3', i.tp, i.t, { unit: 'mm', least: true });
  R.add('lugPlateBend', 'plate', S('DG1 4-14', i.fyp * i.tp * i.tp / 4, ...YIELD, [['F_y', i.fyp, 'MPa'], ['t_p', i.tp, 'mm']]), M / i.w / 2, { unit: 'Nmm/mm' });
  return { T: i.lever > 0 ? M / i.lever : 0, box: worst, psi, h, M, A };
}
