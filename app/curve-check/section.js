/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/section.js — nominal strengths of a rolled member's section to ANSI/AISC 360-22, with what AISC Design Guide 33 (2018) adds for the curve. No DOM. N, mm, MPa, N·mm.
 *
 *   sectionOf(shape, sec, mat) → S, or { why } when it is not one of: I-shapes as rolled, rectangular and round hollow sections
 *        shape, sec: frame-model.js' (shape kind I, RHS, CHS; A, Iy strong, Iz weak, J); mat { fy, fu }
 *        S = { kind, A, x: { I, S, Z, r, D }, y: { … }, J, Cw, rts, ho, Aflange, …, fy, E, G, why: { comp, bend: { x, y } } }     x: bending about the strong axis (in the plane of the web), y: the weak one
 *   curveOf(S, axis, R)      → what a bend of radius R in the plane of `axis` ('strong' | 'weak') does to it: { D, tight, kz (in plane), ki, kzo (out of plane), cr, eq }     DG33 6.7, 7.8
 *   tension(S) · compression(S, KL_r) · compressionE(S, Fe) · bending(S, about, { Lb, Cb, kz }) · shear(S, along, Lv) · torsion(S, L) · webPinch(S, R) → aisc/strength.js S() results
 *   elasticLtb(S, Lb)        → the moment at which a straight one buckles sideways under an even moment (DG33 6-13)
 */
import { S as strength, E } from '../aisc/strength.js';
import * as I from '../frame/frame-design-aisc.js';
import * as H from '../frame/frame-design-hollow.js';

export const G = 11200 * 6.894757293168;      // MPa: 11 200 ksi, 360-22 Symbols
const PI = Math.PI, YIELD = [0.9, 1.67];
const st = (eq, Rn, inputs, more) => strength(eq, Rn, ...YIELD, inputs, more);

export function sectionOf(shape, sec, { fy, fu }) {
  const k = Math.sqrt(E / fy), why = { comp: null, bend: { x: null, y: null } };
  if (shape?.kind === 'I' && !shape.welded) {
    const p = I.props(shape, sec);
    if (p.bt > 0.56 * k || p.htw > 1.49 * k) why.comp = 'slender';                                  // Table B4.1a cases 1 and 5
    const flange = p.bt > 1.0 * k ? 'slender' : null;
    why.bend = { x: p.htw > 3.76 * k ? 'web' : flange, y: flange };                                 // Table B4.1b cases 10 (slender) and 15 (noncompact)
    return { kind: 'I', A: p.A, J: p.J, Cw: p.Cw, rts: p.rts, ho: p.ho, d: p.d, bf: p.bf, tf: p.tf, tw: p.tw, h: p.hw, htw: p.htw, bt: p.bt, fy, fu, E, G, why,
      x: { I: p.Ix, S: p.Sx, Z: p.Zx, r: p.rx, D: p.d }, y: { I: p.Iy, S: p.Sy, Z: p.Zy, r: p.ry, D: p.bf } };
  }
  const hs = shape ? H.hollowShape({ shape }) : null; if (!hs) return { why: 'section' };
  const p = H.props(hs, sec);
  if (p.kind === 'CHS') {
    if (p.dt > 0.11 * E / fy) why.comp = 'slender';                                                 // Table B4.1a case 9
    if (p.dt > 0.31 * E / fy) why.bend = { x: 'slender', y: 'slender' };                                                 // Table B4.1b case 20
    const q = { I: p.Iy, S: p.Sx, Z: p.Zx, r: p.rx, D: p.D };
    return { kind: 'CHS', A: p.A, J: p.J, Cw: 0, D: p.D, t: p.t, dt: p.dt, C: PI * (p.D - p.t) ** 2 * p.t / 2, fy, fu, E, G, why, x: q, y: q };
  }
  if (Math.max(p.ht, p.bt) > 1.40 * k) why.comp = 'slender';                                        // Table B4.1a case 6
  why.bend = { x: p.bt > 1.40 * k || p.ht > 5.70 * k ? 'slender' : null, y: p.ht > 1.40 * k || p.bt > 5.70 * k ? 'slender' : null };   // Table B4.1b cases 17 and 19: the flange is the wall across the bending
  return { kind: 'RHS', A: p.A, J: p.J, Cw: 0, H: p.h, B: p.b, t: p.t, ht: p.ht, bt: p.bt, C: 2 * (p.b - p.t) * (p.h - p.t) * p.t - 4.5 * (4 - PI) * p.t ** 3, fy, fu, E, G, why,
    x: { I: p.Iy, S: p.Sx, Z: p.Zx, r: p.rx, D: p.h }, y: { I: p.Iz, S: p.Sy, Z: p.Zy, r: p.ry, D: p.b } };
}

export function curveOf(S, axis, R) {
  const D = (axis === 'weak' ? S.y : S.x).D, out = { D, R, ratio: R / D, tight: R / D < 10, kz: 1, ki: 1, kzo: 1, eq: '' };
  if (S.kind === 'I' && axis === 'strong') { out.kz = out.ki = Math.min(1, 9.20 / (8.80 + S.bf ** 2 / (R * S.tf))); out.eq = 'DG33 6-28'; }
  if (S.kind === 'RHS') { const w = (axis === 'weak' ? S.H : S.B) - S.t; out.kz = out.ki = Math.min(1, 8.24 / (7.44 + w ** 2 / (R * S.t))); out.eq = 'DG33 6-29'; }
  if (S.kind === 'CHS') { const cr = 4 * R * S.t / (S.D - S.t) ** 2, q = Math.sqrt(1 + cr * cr); out.cr = cr; out.kz = Math.min(1, cr / q); out.kzo = Math.min(1, 1.2 * cr / q); out.ki = 1 / (1 + 9 / (12 * cr * cr + 1)); out.eq = 'DG33 6-36'; out.eqo = 'DG33 7-46'; }
  return out;
}

export const tension = (S) => st('D2-1', S.fy * S.A, [['F_y', S.fy, 'MPa'], ['A_g', S.A, 'mm2']]);
/** From the elastic stress Fe at which it buckles (E3-2, E3-3). */
export function compressionE(S, Fe, inputs = []) {
  const short = S.fy / Fe <= 2.25, F = short ? 0.658 ** (S.fy / Fe) * S.fy : 0.877 * Fe;
  return st(short ? 'E3-2' : 'E3-3', F * S.A, [...inputs, ['F_e', Fe, 'MPa'], ['F_y', S.fy, 'MPa'], ['F_n', F, 'MPa'], ['A_g', S.A, 'mm2']], { Fe });
}
export const compression = (S, slender, inputs = []) => compressionE(S, PI * PI * S.E / slender ** 2, [...inputs, ['L_c/r', slender, '']]);
/** A straight length of a doubly symmetric open section, twisting (E4-2). */
export const twistFe = (S, Lz) => (PI * PI * S.E * S.Cw / Lz ** 2 + S.G * S.J) / (S.x.I + S.y.I);

export const elasticLtb = (S, Lb) => PI / Lb * Math.sqrt(S.E * S.y.I * S.G * S.J + (PI * S.E / Lb) ** 2 * S.y.I * S.Cw);

/** about 'x' (strong) or 'y'. Lb: between places held sideways and against twist (0: held all along); kz: DG33's share of Z that is left. */
export function bending(S, about, { Lb = 0, Cb = 1, kz = 1, eqk = '' } = {}) {
  const q = S[about], fy = S.fy, Z = kz * q.Z, Sx = kz * q.S, r = Math.sqrt(S.E / fy), Mp = about === 'y' && S.kind === 'I' ? Math.min(fy * Z, 1.6 * fy * Sx) : fy * Z, all = [];
  const base = [['F_y', fy, 'MPa'], ['Z', q.Z, 'mm3'], ...(kz < 1 ? [['k', kz, '']] : [])];
  const put = (eq, Mn, inputs = []) => all.push(st(eq, Mn, [...base, ...inputs]));
  if (S.kind === 'I') {
    put(about === 'x' ? 'F2-1' : 'F6-1', Mp);
    const lp = 0.38 * r, lr = 1.0 * r;
    if (S.bt > lp) put(about === 'x' ? 'F3-1' : 'F6-2', Mp - (Mp - 0.7 * fy * Sx) * (S.bt - lp) / (lr - lp), [['b_f/2t_f', S.bt, '']]);
    if (about === 'x' && Lb > 0) {
      const Lp = 1.76 * S.y.r * r, a = S.J / (S.x.S * S.ho), b = 0.7 * fy / S.E, Lr = 1.95 * S.rts / b * Math.sqrt(a + Math.sqrt(a * a + 6.76 * b * b));
      if (Lb > Lp && Lb <= Lr) put('F2-2', Math.min(Mp, Cb * (Mp - (Mp - 0.7 * fy * Sx) * (Lb - Lp) / (Lr - Lp))), [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_p', Lp, 'mm'], ['L_r', Lr, 'mm']]);
      else if (Lb > Lr) { const s = (Lb / S.rts) ** 2, F = Cb * PI * PI * S.E / s * Math.sqrt(1 + 0.078 * a * s); put('F2-3', Math.min(Mp, F * Sx), [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_r', Lr, 'mm'], ['F_cr', F, 'MPa']]); }
      else if (Cb < 1) { put('F2-2', Cb * Mp, [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_p', Lp, 'mm']]); }      // an opening moment on a curve buckles it sooner than a straight one (DG33 6-12a, minus)
    }
  } else if (S.kind === 'RHS') {
    put('F7-1', Mp);
    const [f, w] = about === 'x' ? [S.bt, S.ht] : [S.ht, S.bt];
    if (f > 1.12 * r) put('F7-2', Math.min(Mp, Mp - (Mp - fy * Sx) * (f / r - 1.12) / (1.40 - 1.12)), [['b/t_f', f, '']]);
    if (w > 2.42 * r) put('F7-6', Math.min(Mp, Mp - (Mp - fy * Sx) * (w / r - 2.42) / (5.70 - 2.42)), [['h/t_w', w, '']]);
    if (Lb > 0 && about === 'x' && S.H > S.B + 1) {
      const root = Math.sqrt(S.J * S.A), Lp = 0.13 * S.E * S.y.r * root / Mp, Lr = 2 * S.E * S.y.r * root / (0.7 * fy * Sx);
      if (Lb > Lp && Lb <= Lr) put('F7-10', Math.min(Mp, Cb * (Mp - (Mp - 0.7 * fy * Sx) * (Lb - Lp) / (Lr - Lp))), [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_p', Lp, 'mm'], ['L_r', Lr, 'mm']]);
      else if (Lb > Lr) put('F7-11', Math.min(Mp, 2 * S.E * Cb * root / (Lb / S.y.r)), [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_r', Lr, 'mm']]);
      else if (Cb < 1) put('F7-10', Cb * Mp, [['C_b', Cb, ''], ['L_b', Lb, 'mm'], ['L_p', Lp, 'mm']]);
    }
  } else {
    put('F8-1', Mp);
    if (S.dt > 0.07 * S.E / fy) put('F8-2', Math.min(Mp, (0.021 * S.E / S.dt + fy) * q.S * kz), [['D/t', S.dt, '']]);
  }
  const least = all.reduce((a, b) => (b.Rn < a.Rn ? b : a));
  return { ...least, note: kz < 1 ? 'bent-k' : null, vars: { eq: eqk } };
}

/** along 'z' (in the web's plane, or a tube's depth) or 'y'. Lv: from the largest shear to none (a round tube). */
export function shear(S, along, Lv = 0) {
  const f = 0.6 * S.fy, kq = (kv) => Math.sqrt(kv * S.E / S.fy);
  /** Cv2 of a plate b/t with kv (G2-9 to G2-11). */
  const cv2 = (l, kv) => (l <= 1.10 * kq(kv) ? 1 : l <= 1.37 * kq(kv) ? 1.10 * kq(kv) / l : 1.51 * kv * S.E / (l * l * S.fy));
  if (S.kind === 'I') {
    if (along === 'y') { const c = cv2(S.bt, 1.2); return st('G6-1', 2 * f * S.bf * S.tf * c, [['b_f', S.bf, 'mm'], ['t_f', S.tf, 'mm'], ['C_v2', c, '']]); }
    const Aw = S.d * S.tw, stocky = S.htw <= 2.24 * Math.sqrt(S.E / S.fy), c = stocky || S.htw <= 1.10 * kq(5.34) ? 1 : 1.10 * kq(5.34) / S.htw, i = [['F_y', S.fy, 'MPa'], ['A_w', Aw, 'mm2'], ['C_v1', c, ''], ['h/t_w', S.htw, '']];
    return stocky ? strength('G2-1', f * Aw, 1, 1.5, i) : st('G2-1', f * Aw * c, i);
  }
  if (S.kind === 'RHS') { const l = along === 'z' ? S.ht : S.bt, Aw = 2 * l * S.t * S.t, c = cv2(l, 5); return st('G4-1', f * Aw * c, [['A_w', Aw, 'mm2'], ['C_v2', c, '']]); }
  const F = Math.min(f, Math.max(1.60 * S.E / (Math.sqrt(Math.max(Lv, 1) / S.D) * S.dt ** 1.25), 0.78 * S.E / S.dt ** 1.5));
  return st('G5-1', F * S.A / 2, [['F_cr', F, 'MPa'], ['A_g', S.A, 'mm2']]);
}

/** A closed section in twist (H3-1). L: its length. */
export function torsion(S, L) {
  const f = 0.6 * S.fy; let F, eq;
  if (S.kind === 'CHS') { F = Math.min(f, Math.max(1.23 * S.E / (Math.sqrt(L / S.D) * S.dt ** 1.25), 0.60 * S.E / S.dt ** 1.5)); eq = 'H3-1'; }
  else if (S.kind === 'RHS') {
    const l = Math.max(S.ht, S.bt), k = Math.sqrt(S.E / S.fy); if (l > 260) return null;
    F = l <= 2.45 * k ? f : l <= 3.07 * k ? f * 2.45 * k / l : 0.458 * PI * PI * S.E / l ** 2; eq = 'H3-1';
  } else return null;
  return st(eq, F * S.C, [['F_cr', F, 'MPa'], ['C', S.C, 'mm3']]);
}

/** The web of an I squeezed between its flanges by a moment that closes the curve (DG33 6-31). */
export const webPinch = (S, R) => st('DG33 6-31', 2 * S.E * R * S.tw ** 3 / (3 * S.h), [['R', R, 'mm'], ['t_w', S.tw, 'mm'], ['h', S.h, 'mm']]);
/** One flange on its own, sideways (DG33 7-33, 7-34): a compact one. */
export const flange = (S) => (S.bt <= 0.38 * Math.sqrt(S.E / S.fy) ? st('DG33 7-33', S.fy * S.tf * S.bf ** 2 / 4, [['F_y', S.fy, 'MPa'], ['b_f', S.bf, 'mm'], ['t_f', S.tf, 'mm']]) : null);
