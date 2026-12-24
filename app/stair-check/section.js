/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/section.js — nominal strengths of the sections a stair is made of, to ANSI/AISC 360-22. No DOM. N, mm, MPa, N·mm.
 *
 *   sectionFor(p, { fy, fu }) → S, or { why }      p: a profile (profiles.js). Channels, flat bars on edge, equal or unequal angles and solid rods are worked out here; I-shapes
 *                                                   and tubes by curve-check/section.js. S = { kind, own, A, J, x: { I, S, Z, r, D } (bending in the plane of the depth), y, fy, fu, … }
 *   frameSection(p, id)       → the section as frame/frame-model.js takes it, its depth upright
 *   bend(S, 'x' | 'y', { Lb }) · compress(S, { Lx, Ly, Lz }) · tense(S) · shear(S, 'z' | 'y') · twist(S, L)      → strength.js S() results, or null where there is none
 *   flangeTwist(S, mt, L)     → the normal stress in a channel's flange tips from a twist of mt per mm between places L apart held against it
 *   angleLeg(p, mat)          → an angle with one leg flat against what it carries, held along its length, bent about the other leg (F10): { I, y, Mn }
 *   bentPlate(segs, t, mat)   → a folded sheet bent along its folds (F12): { I, up, down, mn(sign) }
 * Cb is taken as 1 throughout (F1, allowed for every case).
 */
import { S as strength, E, SHEAR } from '../aisc/strength.js';
import { polySection, sectionOf as frameOf, torsionJ } from '../frame/frame-model.js';
import * as CK from '../curve-check/section.js';

const G = CK.G, PI = Math.PI, st = (eq, Rn, inputs, more) => strength(eq, Rn, 0.9, 1.67, inputs, more), min = (list) => list.reduce((a, b) => (b.Rn < a.Rn ? b : a));
const root = (fy) => Math.sqrt(E / fy);

export function frameSection(p, id) {
  const f = frameOf(p);
  if (p.kind === 'PL') { const b = p.b, t = p.t; return { id, name: p.name, A: b * t, Iy: t * b ** 3 / 12, Iz: b * t ** 3 / 12, J: torsionJ(p) }; }   // on edge
  if (p.kind === 'L') { const s = polySection(p.loops); return { id, name: p.name, A: f.A, Iy: s.Iyy, Iz: s.Izz, J: f.J }; }      // about its own legs; used where it only pulls or pushes
  return { id, name: p.name, A: f.A, Iy: f.Iy, Iz: f.Iz, J: f.J, ...(p.kind === 'I' || p.kind === 'RHS' || p.kind === 'CHS' ? { shape: shapeOf(p) } : {}) };
}
const shapeOf = (p) => (p.kind === 'I' ? { kind: 'I', d: p.d, bf: p.bf, tw: p.tw, tf: p.tf, r: p.r || 0, ...(p.welded ? { welded: true } : {}) } : p.kind === 'RHS' ? { kind: 'RHS', h: p.h, b: p.b, t: p.t, ...(p.ro ? { ro: p.ro } : {}) } : { kind: 'CHS', D: p.D, t: p.t });

export function sectionFor(p, { fy, fu }) {
  if (!p) return { why: 'section' };
  if (p.kind === 'C') return channel(p, fy, fu);
  if (p.kind === 'PL') return bar(p, fy, fu);
  if (p.kind === 'CHS' && p.D - 2 * p.t < 0.2) { const A = PI * p.D ** 2 / 4, I = PI * p.D ** 4 / 64, q = { I, S: I / (p.D / 2), Z: p.D ** 3 / 6, r: p.D / 4, D: p.D }; return { kind: 'ROD', own: true, D: p.D, A, J: 2 * I, fy, fu, x: q, y: q, why: {} }; }
  if (['I', 'RHS', 'CHS'].includes(p.kind)) { const s = CK.sectionOf(shapeOf(p), frameOf(p), { fy, fu }); return s.why === 'section' ? s : { ...s, own: false }; }
  if (p.kind === 'L') { const s = polySection(p.loops), h = p.h || p.b, A = p.area || s.A; return { kind: 'L', own: true, A, J: torsionJ(p), b: p.b, h, t: p.t, fy, fu, rx: Math.sqrt(Math.min(s.Iyy, s.Izz) / s.A), rz: Math.sqrt(s.I2 / s.A), x: { I: s.Iyy, r: Math.sqrt(s.Iyy / s.A), D: h }, y: { I: s.Izz, r: Math.sqrt(s.Izz / s.A), D: p.b }, why: {} }; }
  return { why: 'section' };
}

/** The catalog draws a channel's flanges with one thickness. Rolled American ones thin out by 1 in 6 from the web to the tip, and the European UPN by 8 % (5 % over 300 mm): that takes a good part of what they are worth sideways. */
function tapered({ d, bf, tf, tw, family }) {
  const slope = family === 'C' || family === 'MC' ? 1 / 6 : family === 'UPN' ? (d > 300 ? 0.05 : 0.08) : 0, e = Math.min(tf * 0.8, slope * (bf - tw) / 2), a = tf + e, b = tf - e, h = d / 2;
  return [[[0, -h], [bf, -h], [bf, -h + b], [tw, -h + a], [tw, h - a], [bf, h - b], [bf, h], [0, h]]];
}
function channel(p, fy, fu) {
  const { d, bf, tf, tw } = p, s = polySection(tapered(p)), A = p.area || s.A, xb = s.cu, ho = d - tf, b = bf - tw / 2;   // xb: from the back of the web to the middle of its area
  const eo = 3 * b * b * tf / (6 * b * tf + ho * tw), Cw = tf * b ** 3 * ho ** 2 / 12 * (3 * b * tf + 2 * ho * tw) / (6 * b * tf + ho * tw);   // from the web's middle out to the shear center; thin walls
  const Sx = s.Iyy / (d / 2), Sy = s.Izz / (bf - xb), hw = d - 2 * tf, Zx = Math.min(1.25 * Sx, bf * tf * ho + tw * hw * hw / 4), half = (2 * bf * tf + hw * tw) / 2;
  // about the web: the line that halves the area, from the web's back
  const inWeb = half <= d * tw, a = inWeb ? half / d : tw + (half - d * tw) / (2 * tf), Zy = inWeb ? d * a * a / 2 + d * (tw - a) ** 2 / 2 + 2 * tf * (bf - tw) * ((bf + tw) / 2 - a) : d * tw * (a - tw / 2) + tf * (a - tw) ** 2 + tf * (bf - a) ** 2;
  const why = { comp: bf / tf > 0.56 * root(fy) || (d - 2 * (tf + (p.r || 0))) / tw > 1.49 * root(fy) ? 'slender' : null, bend: bf / tf > 0.38 * root(fy) ? 'flange' : null };
  return { kind: 'C', own: true, A, J: torsionJ(p), Cw, eo, ho, d, bf, tf, tw, xb, hw, k: p.k || tf + (p.r || tf), rts: Math.sqrt(Math.sqrt(s.Izz * Cw) / Sx), c: ho / 2 * Math.sqrt(s.Izz / Cw), xo: xb - tw / 2 + eo, fy, fu, why,
    x: { I: s.Iyy, S: Sx, Z: Zx, r: Math.sqrt(s.Iyy / s.A), D: d }, y: { I: s.Izz, S: Sy, Z: Zy, r: Math.sqrt(s.Izz / s.A), D: bf } };
}
function bar(p, fy, fu) {
  const d = p.b, t = p.t; return { kind: 'PL', own: true, A: d * t, J: torsionJ(p), d, t, fy, fu, why: {}, x: { I: t * d ** 3 / 12, S: t * d * d / 6, Z: t * d * d / 4, r: d / Math.sqrt(12), D: d }, y: { I: d * t ** 3 / 12, S: d * t * t / 6, Z: d * t * t / 4, r: t / Math.sqrt(12), D: t } };
}

export function bend(S, about, { Lb = 0 } = {}) {
  if (S.why?.bend && (typeof S.why.bend === 'string' || S.why.bend[about])) return null;
  if (!S.own) return CK.bending(S, about, { Lb });
  const q = S[about], fy = S.fy, base = [['F_y', fy, 'MPa'], ['Z', q.Z, 'mm3']];
  if (S.kind === 'ROD') return st('F11-2', Math.min(fy * q.Z, 1.6 * fy * q.S), base);
  if (S.kind === 'PL') {
    if (about === 'y') return st('F11-1', Math.min(fy * q.Z, 1.5 * fy * q.S), base);
    const Mp = Math.min(fy * q.Z, 1.5 * fy * q.S), k = Lb * S.d / S.t ** 2, more = [...base, ['L_b', Lb, 'mm'], ['L_bd/t^2', k, '']];
    if (k <= 0.08 * E / fy) return st('F11-1', Mp, base);
    if (k <= 1.9 * E / fy) return st('F11-3', Math.min(Mp, (1.52 - 0.274 * k * fy / E) * fy * q.S), more);
    return st('F11-4', Math.min(Mp, 1.9 * E / k * q.S), more);
  }
  if (S.kind !== 'C') return null;
  if (about === 'y') return st('F6-1', Math.min(fy * q.Z, 1.6 * fy * q.S), base);
  const Mp = fy * q.Z, Lp = 1.76 * S.y.r * root(fy); if (Lb <= Lp) return st('F2-1', Mp, base);
  const a = S.J * S.c / (q.S * S.ho), f = 0.7 * fy / E, Lr = 1.95 * S.rts / f * Math.sqrt(a + Math.sqrt(a * a + 6.76 * f * f)), more = [...base, ['L_b', Lb, 'mm'], ['L_p', Lp, 'mm'], ['L_r', Lr, 'mm']];
  if (Lb <= Lr) return st('F2-2', Math.min(Mp, Mp - (Mp - 0.7 * fy * q.S) * (Lb - Lp) / (Lr - Lp)), more);
  const s = (Lb / S.rts) ** 2, F = PI * PI * E / s * Math.sqrt(1 + 0.078 * a * s); return st('F2-3', Math.min(Mp, F * q.S), [...more, ['F_{cr}', F, 'MPa']]);
}

/** The walls of a section that may buckle by themselves before the whole does (E7): [[width, thickness, λr, c1, c2, how many]]. */
function walls(S) {
  const k = root(S.fy);
  if (S.kind === 'RHS') return [[S.ht * S.t, S.t, 1.40 * k, 0.2, 1.38, 2], [S.bt * S.t, S.t, 1.40 * k, 0.2, 1.38, 2]];
  if (S.kind === 'I') return [[S.bf / 2, S.tf, 0.56 * k, 0.22, 1.49, 4], [S.htw * S.tw, S.tw, 1.49 * k, 0.18, 1.31, 1]];
  if (S.kind === 'C') return [[S.bf, S.tf, 0.56 * k, 0.22, 1.49, 2], [S.hw, S.tw, 1.49 * k, 0.18, 1.31, 1]];
  return null;
}
/** The area that still works when the section is pressed to Fn: E7-2, E7-3, E7-5. */
export function effectiveArea(S, Fn) {
  let A = S.A; for (const [b, t, lr, c1, c2, n] of walls(S) || []) { const l = b / t; if (l <= lr * Math.sqrt(S.fy / Fn)) continue; const q = Math.sqrt((c2 * lr / l) ** 2 * S.fy / Fn); A -= n * t * (b - Math.min(b, b * (1 - c1 * q) * q)); }
  return A;
}
const fromFe = (S, Fe, inputs, eq = '') => {
  const short = S.fy / Fe <= 2.25, F = short ? 0.658 ** (S.fy / Fe) * S.fy : 0.877 * Fe, Ae = effectiveArea(S, F), cut = Ae < S.A - 1e-6;
  return st([cut ? 'E7-1' : '', eq, short ? 'E3-2' : 'E3-3'].filter(Boolean).join(', '), F * Ae, [...inputs, ['F_e', Fe, 'MPa'], ['F_y', S.fy, 'MPa'], ['F_n', F, 'MPa'], ['A_g', S.A, 'mm2'], ...(cut ? [['A_e', Ae, 'mm2']] : [])]);
};
/** Lx, Ly: between places held in the plane of the depth and square to it; Lz: between places held against twist. */
export function compress(S, { Lx, Ly = Lx, Lz = Ly }) {
  if (S.why?.comp && !walls(S)) return null;
  const fe = (L, r) => PI * PI * E / (Math.max(L, 1) / r) ** 2, a = fe(Lx, S.x.r), b = fe(Ly, S.y.r), out = [fromFe(S, Math.min(a, b), [['L_c/r', a < b ? Lx / S.x.r : Ly / S.y.r, '']])];
  if (S.kind === 'C') { const ro2 = S.xo ** 2 + (S.x.I + S.y.I) / S.A, H = 1 - S.xo ** 2 / ro2, z = (PI * PI * E * S.Cw / Math.max(Lz, 1) ** 2 + G * S.J) / (S.A * ro2); out.push(fromFe(S, (a + z) / (2 * H) * (1 - Math.sqrt(1 - 4 * a * z * H / (a + z) ** 2)), [['F_{ez}', z, 'MPa'], ['H', H, '']], 'E4-3')); }
  else if (S.kind === 'I') out.push(fromFe(S, CK.twistFe(S, Math.max(Lz, 1)), [], 'E4-2'));
  return min(out);
}
/** An angle that is one of a row of braces, held by one leg (E5(a)). */
export function compressAngle(S, L) { const q = L / S.rx, KL = q <= 80 ? 72 + 0.75 * q : 32 + 1.25 * q; return S.b / S.t > 0.45 * root(S.fy) || S.h / S.t > 0.45 * root(S.fy) ? null : fromFe(S, PI * PI * E / KL ** 2, [['L_c/r', KL, '']], q <= 80 ? 'E5-1' : 'E5-2'); }
export const tense = (S) => st('D2-1', S.fy * S.A, [['F_y', S.fy, 'MPa'], ['A_g', S.A, 'mm2']]);
/** A threaded rod: its thread governs (J3-1 with Table J3.2). */
export const thread = (S) => strength('J3-1', 0.75 * S.fu * PI * S.D ** 2 / 4, 0.75, 2, [['d', S.D, 'mm'], ['F_u', S.fu, 'MPa']]);

export function shear(S, along) {
  if (!S.own) return CK.shear(S, along);
  const f = 0.6 * S.fy, kq = (kv) => Math.sqrt(kv * E / S.fy), cv2 = (l, kv) => (l <= 1.10 * kq(kv) ? 1 : l <= 1.37 * kq(kv) ? 1.10 * kq(kv) / l : 1.51 * kv * E / (l * l * S.fy));
  if (S.kind === 'C') {
    if (along === 'y') { const c = cv2(S.bf / S.tf, 1.2); return st('G6-1', 2 * f * S.bf * S.tf * c, [['b_f', S.bf, 'mm'], ['t_f', S.tf, 'mm'], ['C_{v2}', c, '']]); }
    const l = S.hw / S.tw, c = l <= 1.10 * kq(5.34) ? 1 : 1.10 * kq(5.34) / l; return st('G2-1', f * S.d * S.tw * c, [['F_y', S.fy, 'MPa'], ['A_w', S.d * S.tw, 'mm2'], ['C_{v1}', c, '']]);
  }
  if (S.kind === 'PL') { const c = along === 'z' ? cv2(S.d / S.t, 5) : 1; return st('G4-1', f * S.A * c, [['A_w', S.A, 'mm2'], ['C_{v2}', c, '']]); }
  if (S.kind === 'L') { const b = along === 'z' ? S.h : S.b, c = cv2(b / S.t, 1.2); return st('G3-1', f * b * S.t * c, [['b', b, 'mm'], ['t', S.t, 'mm'], ['C_{v2}', c, '']]); }
  return null;
}
export const twist = (S, L) => (S.own ? null : CK.torsion(S, L));

/** Each flange as a beam on its side: the twist as a pair of forces, one along each flange (no help from the section's own twisting stiffness). */
export function flangeTwist(S, mt, L) { const Sf = S.tf * S.bf ** 2 / 6, M = mt / S.ho * L * L / 8; return { f: M / Sf, M, inputs: [['m_t', mt, 'N'], ['L', L, 'mm'], ['h_o', S.ho, 'mm'], ['S_f', Sf, 'mm3']] }; }

/** leg flat on top of it (its `b`), the other hanging; the tip of the hanging leg pulls (`tip` 'tension') or is pressed. */
export function angleLeg(p, { fy }, tip = 'tension') {
  const s = polySection(p.loops), h = p.h || p.b, low = Math.min(...p.loops[0].map((q) => q[1])), c = s.cv - low, far = Math.max(c, h - c), I = s.Iyy, Sc = I / far, My = fy * Sc, l = h / p.t, r = root(fy);   // the corner is low in the catalog's outline: the toe is `far`
  const inputs = [['F_y', fy, 'MPa'], ['S_c', Sc, 'mm3'], ['h/t', l, '']];
  if (tip === 'tension' || l <= 0.54 * r) return { I, S: Sc, c, s: st('F10-1', 1.5 * My, inputs) };
  if (l <= 0.91 * r) return { I, S: Sc, c, s: st('F10-6', Math.min(1.5 * My, fy * Sc * (2.43 - 1.72 * l / r)), inputs) };
  return { I, S: Sc, c, s: st('F10-7', 0.71 * E / l ** 2 * Sc, inputs) };
}

/** segs: [{ w, dir: 'flat' | 'up' | 'down' }] along the sheet, a fold between two; the flat one is the longest. The folds' curves are taken as sharp corners. */
export function bentPlate(segs, t, { fy }) {
  let x = 0, z = 0, parts = [];
  for (const g of segs) { if (g.dir === 'flat') { parts.push({ b: g.w, h: t, x: x + g.w / 2, z }); x += g.w; } else { const s = g.dir === 'up' ? 1 : -1; parts.push({ b: t, h: g.w, x, z: z + s * g.w / 2 }); z += s * g.w; } }
  const A = parts.reduce((a, q) => a + q.b * q.h, 0), zc = parts.reduce((a, q) => a + q.b * q.h * q.z, 0) / A, I = parts.reduce((a, q) => a + q.b * q.h ** 3 / 12 + q.b * q.h * (q.z - zc) ** 2, 0);
  const top = Math.max(...parts.map((q) => q.z + q.h / 2)) - zc, bot = zc - Math.min(...parts.map((q) => q.z - q.h / 2)), r = root(fy);
  /** The stress at which a leg with one free edge buckles, as F6-4 and between its limits F6-2 with the yield moment. */
  const local = (l) => (l <= 0.38 * r ? fy : l <= 1.0 * r ? fy * (1 - 0.3 * (l - 0.38 * r) / (0.62 * r)) : Math.min(0.7 * fy, 0.69 * E / l ** 2));
  function mn(sag) {   // sag: the top is pressed
    let best = { F: fy, S: I / Math.max(top, bot), l: 0 };
    for (const q of parts) {
      const flat = q.b > q.h || q.h === t, at = flat ? q.z : sag ? q.z + q.h / 2 : q.z - q.h / 2, y = sag ? at - zc : zc - at; if (y <= 1e-6) continue;   // pulled
      const l = (flat ? q.b : q.h) / t, F = local(l), M = F * I / y; if (M < best.F * best.S) best = { F, S: I / y, l };
    }
    return st(best.F < fy ? 'F12-4' : 'F12-2', best.F * best.S, [['F_n', best.F, 'MPa'], ['S', best.S, 'mm3'], ...(best.l ? [['b/t', best.l, '']] : [])]);
  }
  return { I, A, top, bot, mn };
}
