/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-tube.js — a beam's flanges welded to a rectangular tube or a box column (conn-tubeflange.js), to ANSI/AISC 360-22. No DOM. N, mm.
 *
 * wTube 1, straight to the wall: a flange is a plate across the tube. AISC Design Guide 24, 4.4 and its Example 4.3; the effective widths are K1-1 and K1-2 of the 2022 edition with J4.
 *   The flange lies on the flat of the wall, so the states of a flange as wide as the tube (its side walls crushed) do not come up.
 * wTube 2, a plate round the tube: neither AISC 360 nor Design Guide 24 has an equation for it. It is worked out by equilibrium, from what is welded: the only welds are along the two walls
 *   beside the beam, so each takes half of the flange's force F as shear along it. With that
 *     in front of the tube the plate is a beam in its own plane between those walls, rgExt deep:      M = F/2 (B/2 - bf/4), V = F/2
 *     beside the tube each side is pulled by F/2, off its middle by half its width s:                  N = F/2, M = N s/2   (Manual Eq. 9-1)
 *     the fillets, the tube's walls and the plate along them take F/2 a side.
 *   A field of forces in equilibrium that no part exceeds is a safe one as long as the parts are ductile and do not buckle: slender ones read "not checked".
 * Either way the two side walls between the flanges carry the couple as shear (G4), and what the column itself takes is its own check.
 */
import { S, E, YIELD, available } from './strength.js';
import { TINY, steel, sub, mul, dot, add } from './joints.js';
import { defineCheck, endOfMember, uses, weldsOf, beside, shearTab } from './kinds.js';
import { tubeSides, RING_PLAY } from '../conn-tubeflange.js';
import { allParams } from '../conn-kinds.js';
import * as EL from './elements.js';
import * as H from './hss.js';
import * as W from './weldgroup.js';

/** The limits of K1 for a plate across a rectangular tube. → why it is outside them | null */
export const crossLimits = ({ B, t, fy, fu }) => (B / t > 35 ? 'k-dt' : fy > 360.5 || fy / fu > 0.807 ? 'k-steel' : null);   // 0.8, and A500 Grade C (50 / 62) by name
/** Punching: the wall sheared round the flange, two lines across it (only Bep of each counts, K1-2) and its two ends, the flange's thickness each. */
export function punching({ B, t, fy, fu, Bp, tp }) {
  const Bep = Math.min(Bp, 10 / (B / t) * Bp), l = 2 * tp + 2 * Bep, inputs = [['B', B, 'mm'], ['t', t, 'mm'], ['B_{ep}', Bep, 'mm'], ['t_b', tp, 'mm']];
  return [S('J4-3, K1-2', 0.6 * fy * t * l, 1, 1.5, [['F_y', fy, 'MPa'], ...inputs]), S('J4-4, K1-2', 0.6 * fu * t * l, 0.75, 2, [['F_u', fu, 'MPa'], ...inputs])];
}
/** The two side walls as webs: G4-1 with G2-9 to G2-11, kv = 5. h: the depth less the corners. */
export function sideWalls({ H: d, t, fy }) {
  const h = d - 3 * t, x = h / t, k = Math.sqrt(5 * E / fy), Cv = x <= 1.1 * k ? 1 : x <= 1.37 * k ? 1.1 * k / x : 1.51 * 5 * E / (x * x * fy);
  return S('G4-1', 0.6 * fy * 2 * h * t * Cv, ...YIELD, [['F_y', fy, 'MPa'], ['h', h, 'mm'], ['t', t, 'mm'], ['C_{v2}', Cv, '']]);
}
/** What one flange's force F asks of the plate round the tube. B across, bf the beam's flange, s beside the tube. */
export const ringForces = ({ F, B, bf, s }) => ({ N: F / 2, Mfront: F / 2 * Math.max(0, B / 2 - bf / 4), Mside: F / 2 * s / 2 });

defineCheck('moment', (C, D) => {
  const c = D.conn, p = allParams(c), m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column); if (!m || !sup || !D.info.tube) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M']); C.say('fr-welded'); C.say('tube-column');
  const k = m.prof, q = tubeSides(sup.part.profile, sup.part.frame, m.away), st = steel(C, c.beam, 'beam-flange'), web = steel(C, c.beam, 'beam-web'), ws = steel(C, c.column, 'support'), dw = H.designWall(sup.part.material, sup.prof), Af = k.bf * k.tf, rings = [C.own('rg1'), C.own('rg2')], V = Math.abs(C.F.V), t = dw.t; let most = 0;
  if (dw.factor < 1) C.say('design-wall');
  const round = p.wTube === 2; if (round && !(rings[0] && rings[1])) C.R.open('plate', 'joint', '', 'not-built');
  const flanges = [1, -1].map((sg, i) => (round ? rings[i] && weldsOf(D, c.beam, rings[i].id) : weldsOf(D, c.beam, c.column))?.find((w) => w.kind === 'cjp' && !w.hand && w.weld.zone === sg)); if (flanges.includes(undefined)) C.R.open('weld', 'weld-flange', 'J2-4', 'not-built'); else C.say('cjp');
  if (round) C.say('ring-statics');
  for (const [i, sg] of [1, -1].entries()) {
    const F = sg * C.F.M / (k.d - k.tf) + C.F.N / 2, P = Math.abs(F); if (P < TINY) continue; most = Math.max(most, P);
    if (round) {
      if (st) { C.R.add('tensionYield', 'beam-flange', EL.grossTension({ A: Af, fy: st.fy }), P); if (F > 0) C.R.add('tensionRupture', 'beam-flange', EL.netTension({ A: Af, fu: st.fu }), F); }
      if (rings[i]) ringRows(C, D, { sup, pl: rings[i], P, F, k, q, ws, t }); continue;
    }
    if (!st || !ws) continue; const bad = crossLimits({ B: q.B, t, fy: ws.fy, fu: ws.fu }); if (bad) { C.R.open('wallLocal', 'support', 'K1-1', bad); continue; }
    if (k.bf < 0.25 * q.B) { C.R.open('wallLocal', 'support', 'K1-1', 'k-narrow'); continue; }
    // near an end of the column that nothing closes, half (K1.4)
    const f = sup.part.frame, z = add(m.on(0), mul(m.up, sg * (k.d - k.tf) / 2)), x = dot(sub(z, f.o), f.x), L = sup.part.length, lend = Math.min(x, L - x) - k.tf / 2, need = q.B * Math.sqrt(Math.max(0, 1 - k.bf / q.B)), half = lend < need ? (r) => ({ ...r, Rn: r.Rn / 2, eq: r.eq + ', K1.4', inputs: [...r.inputs, ['l_{end}', lend, 'mm']] }) : (r) => r;
    const eff = H.effectivePlate({ B: q.B, t, fy: ws.fy, Bp: k.bf, tp: k.tf, fyp: st.fy }); C.R.add('wallLocal', 'beam-flange', half(eff.s), P); if (F > 0) C.R.add('tensionRupture', 'beam-flange', half(EL.netTension({ A: eff.Be * k.tf, fu: st.fu })), F, { note: 'tube-width' });
    const [y, r] = punching({ B: q.B, t, fy: ws.fy, fu: ws.fu, Bp: k.bf, tp: k.tf }); C.R.add('punchYield', 'support', half(y), P); C.R.add('punchRupture', 'support', half(r), P);
  }
  if (ws && most > TINY) {   // the couple goes from one flange to the other through the two side walls
    const Py = ws.fy * sup.prof.area, s = sideWalls({ H: q.H, t, fy: ws.fy }), a = C.o.pr === null ? 0 : Math.abs(C.o.pr) / (C.method === 'ASD' ? Py / 1.6 : Py), z = a > 0.4 ? { ...s, eq: 'G4-1, J10-10', Rn: s.Rn * Math.max(0, 1.4 - a), inputs: [...s.inputs, ['P_r/P_y', a, '']] } : s;
    C.R.add('tubePanel', 'support', z, most); if (C.o.pr === null && most <= available(C.method, s)) { if (most <= 0.4 * available(C.method, s)) C.say('panel-full'); else C.R.open('tubePanel', 'support', 'J10-10', 'panel-axial'); }
    if (beside(D, c, m, sup)) C.R.open('tubePanel', 'support', 'G4-1', 'panel-other');
  }
  const holes = (m.p.part.cuts || []).filter((h) => h.kind === 'access' && h.end === c.end), hw = k.d - 2 * k.tf - holes.reduce((s, h) => s + h.h, 0); if (holes.length !== 2) C.R.open('shearYield', 'beam-web', 'J4-3', 'not-built'); else if (web && V > TINY) C.R.add('shearYield', 'beam-web', EL.grossShear({ A: hw * k.tw, fy: web.fy }), V);
  if (V <= TINY && most > 0) { for (const g of D.groups) C.used.add(g); return; }
  shearTab(C, D, { concentric: true });
}, (c) => c.params?.flangeJoin === 1 && (c.params?.wTube || 0) > 0);

/** One plate round the tube. */
function ringRows(C, D, { sup, pl, P, F, k, q, ws, t }) {
  const place = 'ring', T = pl.prof.t, st = steel(C, pl.id, place), p = allParams(D.conn), s = p.rgSide, e = p.rgExt - RING_PLAY, r = ringForces({ F: P, B: q.B, bf: k.bf, s }), l = q.H - 2 * q.ro, w = weldsOf(D, pl.id, sup.id).find((x) => !x.hand && x.kind === 'fillet'); if (!st) return;
  C.R.limit('stiffThick', place, 'J10.8(b)', T, k.tf / 2, { unit: 'mm', least: true, inputs: [['t_f', k.tf, 'mm']] });
  const b = Math.min(k.bf, 2 * (q.B / 2 + RING_PLAY + s)); C.R.add('tensionYield', place, EL.grossTension({ A: b * T, fy: st.fy }), P); if (F > 0) C.R.add('tensionRupture', place, EL.netTension({ A: b * T, fu: st.fu }), P);
  // slender parts would buckle before the plate yields
  if (s / T > 0.45 * Math.sqrt(E / st.fy) || q.B * e / (T * T) > 0.08 * E / st.fy) C.R.open('plateBuckling', place, 'F11-1', 'ring-thin');
  C.R.add('ringFront', place, S('F11-1', st.fy * T * e * e / 4, ...YIELD, [['F_y', st.fy, 'MPa'], ['t', T, 'mm'], ['d', e, 'mm'], ['B', q.B, 'mm'], ['b_f', k.bf, 'mm']]), r.Mfront, { unit: 'Nmm' });
  C.R.add('shearYield', place, EL.grossShear({ A: Math.min(e, l) * T, fy: st.fy }), P / 2); C.R.add('shearRupture', place, EL.netShear({ A: Math.min(e, l) * T, fu: st.fu }), P / 2);
  const pc = available(C.method, EL.grossTension({ A: s * T, fy: st.fy })), mc = available(C.method, S('F11-1', st.fy * T * s * s / 4, ...YIELD, [])); C.R.limit('ringSide', place, 'M 9-1', r.Mside / mc + (r.N / pc) ** 2, 1, { inputs: [['P_r', r.N, 'N'], ['P_c', pc, 'N'], ['M_r', r.Mside, 'Nmm'], ['M_c', mc, 'Nmm']] });
  if (!w || !(l > 0)) return C.R.open('weld', 'weld-ring', 'J2-4', w ? 'weld-lines' : 'not-built');
  C.R.add('weld', 'weld-ring', W.line({ length: l, w: w.size, n: 4, fexx: C.o.fexx }), P);
  if (ws) { const [y, u] = H.wallShear({ t, l, n: 4, fy: ws.fy, fu: ws.fu }); C.R.add('wallShearYield', 'support', y, P); C.R.add('wallShearRupture', 'support', u, P); }
}
