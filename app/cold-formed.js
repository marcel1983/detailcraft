/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cold-formed.js — the strength of a cold-formed channel or Z (kinds LC and Z of profiles.js) bent about the axis across its web. No DOM. N, mm, MPa.
 * A calculation aid: an engineer has to review it.
 *
 * The rules are those of AISI S100-16 (reaffirmed 2020, with supplement 2 of 2020), effective width method, LRFD. The effective widths, the yield moment and the shear strength are held in the tests
 * against the beam tables of the AISI Cold-Formed Steel Design Manual, 2002 edition, where these rules are the same.
 *
 *   coldSteel(name) → { fy } or null          the yield stress of an A653, A1003, A1008 or A1011 grade up to 60 ksi (above, steels stretch less and the rules change: A3.1)
 *   coldParts(p) → the flat widths and bends: { t, r, g, lip, a, b, c, h }       h: the flat depth of the web
 *   coldGross(p) → { A, Ix, Sx, Iy, J, Cw, xo }     of the mid-line; Cw and xo without the roundness of the corners
 *   coldEffective(p, f) → { Ie, Se, y, web, flange, lip } or { error }     Appendix 1, with the stress f in the outermost compressed fiber; web, flange, lip: the part of each that counts, 0 to 1
 *   coldInertia(p, M) → I for deflections
 *   localMoment(p, fy) → Mn, sideways held (F3.1) · lateralMoment(p, fy, Lb, Cb = 1) → { Mn, Fe }, held at the ends of Lb (F2.1) · distortMoment(p, fy) → { Mn, F, L } or null without a lip (F4.1, 2.3.3.3)
 *   upliftFactor(p, span, blanket = 152) → { R, out }: Table I6.2.1-1 for a simple span over a glass fiber blanket of that thickness, or for a continuous one where that is less; out: the limits of the section that are not met, then R is null
 *   shearStrength(p, fy) → Vn (G2.1) · PHI
 */
export const E = 203395, NU = 0.3, SHEAR_G = 77910, KSI = 6.894757, PHI = Object.freeze({ bend: 0.9, shear: 0.95 });
const PLATE = Math.PI ** 2 * E / (12 * (1 - NU * NU)), KV = 5.34;

export function coldSteel(name) {
  const m = /^\s*(?:ASTM\s*)?A(?:653|1003|1008|1011)\b.*?\b(?:Gr(?:ade)?\.?\s*)(\d{2})\b/i.exec(String(name || '')), k = m && Number(m[1]);
  return k >= 25 && k <= 60 ? { fy: Math.round(k * KSI) } : null;
}
export function coldParts(p) {
  const lip = p.c > 0, g = lip ? (p.kind === 'Z' ? p.lipA ?? 90 : 90) * Math.PI / 180 : 0, r = p.ri + p.t / 2, out = p.ri + p.t, k = Math.tan(g / 2);
  return { t: p.t, r, g, lip, a: p.d - 2 * out, b: p.bf - out - (lip ? out * k : 0), c: lip ? p.c - out * k : 0, h: p.d - 2 * out };
}
/** The pieces from the top fiber down: [length, depth of its middle, I about its own axis / t, distance from the web's mid-line, I about its own upright axis / t]. */
function pieces(p, q, { flange = q.b, lip = q.c } = {}) {
  const { r, g, a, b, t } = q, s = Math.sin(g), c = Math.cos(g), top = t / 2, bend = Math.PI * r / 2;
  const half = (bf, l) => {
    const P = [[bf, top, 0, r + b / 2, bf ** 3 / 12], [bend, top + r * (1 - 2 / Math.PI), 0.149 * r ** 3, r * (1 - 2 / Math.PI), 0.149 * r ** 3]];
    if (q.lip) {
      const u = g * r; P.push([u, top + r * (1 - s / g), (g + s * c) / 2 * r ** 3 - s * s / g * r ** 3, r + b + r * (1 - c) / g, (g - s * c) / 2 * r ** 3 - (1 - c) ** 2 / g * r ** 3]);
      P.push([l, top + r * (1 - c) + l / 2 * s, l ** 3 * s * s / 12, r + b + r * s + l / 2 * c, l ** 3 * c * c / 12]);
    }
    return P;
  };
  return [...half(flange, lip), [a, p.d / 2, a ** 3 / 12, 0, 0], ...half(q.b, q.c).map(([l, y, i, x, j]) => [l, p.d - y, i, x, j])];
}
const sum = (P, f) => P.reduce((n, q) => n + f(q), 0);
export function coldGross(p) {
  const q = coldParts(p), P = pieces(p, q), L = sum(P, (w) => w[0]), A = q.t * L, Ix = q.t * sum(P, (w) => w[2] + w[0] * (w[1] - p.d / 2) ** 2);
  const x = p.kind === 'Z' ? 0 : sum(P, (w) => w[0] * w[3]) / L;     // a Z's flanges point to opposite sides: its center is in the web
  return { A, Ix, Sx: Ix / (p.d / 2), Iy: q.t * sum(P, (w) => w[4] + w[0] * (w[3] - x) ** 2), J: q.t ** 3 * L / 3, ...warping(p, x) };
}
/** Shear center (from the center, along the axis of symmetry) and warping constant of the mid-line with sharp corners, by its sectorial areas. */
function warping(p, xc) {
  const t = p.t, g = p.c > 0 ? (p.kind === 'Z' ? p.lipA ?? 90 : 90) * Math.PI / 180 : 0, k = t / 2 * Math.tan(g / 2), w = (p.d - t) / 2, f = p.bf - t / 2 - (p.c > 0 ? k : 0), l = p.c > 0 ? p.c - k : 0, z = p.kind === 'Z' ? -1 : 1;
  const top = [[f + l * Math.cos(g), w - l * Math.sin(g)], [f, w], [0, w]], line = [...top, ...top.map(([x, y]) => [z * x, -y]).reverse()].filter((v, i, q) => !i || Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) > 1e-9);
  const seg = line.slice(1).map((b, i) => [line[i], b, Math.hypot(b[0] - line[i][0], b[1] - line[i][1])]), both = (u, v, l0) => l0 * (2 * u[0] * v[0] + 2 * u[1] * v[1] + u[0] * v[1] + u[1] * v[0]) / 6;
  const area = (px) => { let o = 0; return seg.map(([a, b]) => { const from = o; o += (a[0] - px) * b[1] - (b[0] - px) * a[1]; return [from, o]; }); };
  let px = 0; if (p.kind !== 'Z') { const O = area(0), Ix = seg.reduce((n, [a, b, l0]) => n + both([a[1], b[1]], [a[1], b[1]], l0), 0); px = seg.reduce((n, [a, b, l0], i) => n + both(O[i], [a[1], b[1]], l0), 0) / Ix; if (px > 0) px = -px; }
  const O = area(px), L = seg.reduce((n, q) => n + q[2], 0), mean = seg.reduce((n, q, i) => n + q[2] * (O[i][0] + O[i][1]) / 2, 0) / L;
  return { xo: p.kind === 'Z' ? 0 : px - xc, Cw: t * seg.reduce((n, q, i) => { const u = O[i].map((v) => v - mean); return n + both(u, u, q[2]); }, 0) };
}

/** 1.1: how much of a width w counts under the stress f. */
const part = (w, t, k, f) => { if (!(f > 0) || !(w > 0)) return 1; const l = Math.sqrt(f / (k * PLATE * (t / w) ** 2)); return l <= 0.673 ? 1 : (1 - 0.22 / l) / l; };
/** 1.3: a flange with a lip: its own share, and that of the lip because it is slender for its work. */
function edged(p, q, f) {
  const wt = q.b / q.t, S = 1.28 * Math.sqrt(E / f); if (wt <= 0.328 * S) return { flange: 1, ri: 1 };
  const t4 = q.t ** 4, Ia = Math.min(399 * t4 * (wt / S - 0.328) ** 3, t4 * (115 * wt / S + 5)), Is = q.c ** 3 * q.t * Math.sin(q.g) ** 2 / 12, ri = Math.min(1, Is / Ia), n = Math.max(1 / 3, 0.582 - wt / (4 * S)), D = p.c / q.b;
  const k = Math.min(4, (D <= 0.25 ? 3.57 : 4.82 - 5 * D) * ri ** n + 0.43); return { flange: part(q.b, q.t, k, f), ri, short: Is < Ia };
}
export function coldEffective(p, f) {
  const q = coldParts(p), t = q.t, wt = q.b / t;
  // Table B4.1-1, and the lips that Table 1.3-1 covers
  if (!(q.b > 0) || !(q.a > 0) || q.h / t > 200 || p.ri / t > 10 || (q.lip ? wt > 90 || p.c / p.bf > 0.7 || p.c / q.b > 0.8 || q.g < 40 * Math.PI / 180 || q.g > 140 * Math.PI / 180 : wt > 60)) return { error: 'slender' };
  let y = p.d / 2, out = null;
  const edge = q.lip ? edged(p, q, f) : { flange: part(q.b, t, 0.43, f), ri: 1 };
  if (edge.short && wt > 60) return { error: 'slender' };
  for (let i = 0; i < 60; i++) {
    const lipF = f * (y - t / 2 - q.r * (1 - Math.cos(q.g))) / y, lip = q.lip ? part(q.c, t, 0.43, lipF) * edge.ri : 1, P = pieces(p, q, { flange: q.b * edge.flange, lip: q.c * lip });
    // the web, 1.1.2
    const top = p.ri + t, f1 = f * (y - top) / y, f2 = -f * (p.d - y - top) / y, psi = Math.abs(f2 / f1), k = 4 + 2 * (1 + psi) ** 3 + 2 * (1 + psi), be = q.a * part(q.a, t, k, f1), b1 = be / (3 + psi), b2 = p.d / p.bf <= 4 ? (psi > 0.236 ? be / 2 : be - b1) : be / (1 + psi) - b1, comp = y - top, gone = Math.max(0, comp - b1 - b2);
    if (gone > 0) P.push([-gone, top + b1 + gone / 2, -(gone ** 3) / 12, 0, 0]);
    const L = sum(P, (w) => w[0]), now = sum(P, (w) => w[0] * w[1]) / L, Ie = t * (sum(P, (w) => w[2] + w[0] * w[1] ** 2) - now * now * L);
    out = { Ie, y: now, Se: Ie / Math.max(now, p.d - now), web: 1 - gone / comp, flange: edge.flange, lip };
    if (Math.abs(now - y) < 1e-4 * p.d) break; y = now;
  }
  return out;
}
export const localMoment = (p, fy) => { const e = coldEffective(p, fy); return e.error ? null : e.Se * fy; };
/** The stiffness for how far it moves under the moment M: with what counts of the section at the stress that M gives. */
export function coldInertia(p, M) {
  let lo = 1, hi = 500; for (let i = 0; i < 40; i++) { const f = (lo + hi) / 2, e = coldEffective(p, f); if (e.error) return null; if (e.Se * f < M) lo = f; else hi = f; }
  return coldEffective(p, hi).Ie;
}
export function lateralMoment(p, fy, Lb, Cb = 1) {
  const g = coldGross(p), ro2 = g.Ix / g.A + g.Iy / g.A + g.xo ** 2, ey = Math.PI ** 2 * E * g.Iy / g.A / (Lb * Lb), st = (SHEAR_G * g.J + Math.PI ** 2 * E * g.Cw / (Lb * Lb)) / (g.A * ro2), z = p.kind === 'Z';
  const Fe = Cb * (z ? Math.PI ** 2 * E * p.d * (g.Iy / 2) / (2 * g.Sx * Lb * Lb) : Math.sqrt(ro2) * g.A / g.Sx * Math.sqrt(ey * st));       // F2.1.3-2, F2.1.1-1
  const Fn = Fe >= 2.78 * fy ? fy : Fe > 0.56 * fy ? 10 / 9 * fy * (1 - 10 * fy / (36 * Fe)) : Fe, e = coldEffective(p, Fn); return e.error ? null : { Mn: e.Se * Fn, Fe };
}
/** The flange with its lip turns about its corner with the web. What the sheet holds of that is left out, which is on the safe side. */
export function distortMoment(p, fy) {
  if (!(p.c > 0)) return null; const { t } = p, th = (p.kind === 'Z' ? p.lipA ?? 90 : 90) * Math.PI / 180, k = Math.tan(th / 2), h = p.d, b = p.bf - t / 2 - t / 2 * k, d = p.c - t / 2 * k, C = Math.cos(th), S = Math.sin(th), n = b + d, pi = Math.PI;
  const A = n * t, J = (b + d) * t ** 3 / 3, Ix = t * (t * t * b * b + 4 * b * d ** 3 - 4 * b * d ** 3 * C * C + t * t * b * d + d ** 4 - d ** 4 * C * C) / (12 * n), Iy = t * (b ** 4 + 4 * d * b ** 3 + 6 * d * d * b * b * C + 4 * d ** 3 * b * C * C + d ** 4 * C * C) / (12 * n), Ixy = t * b * d * d * S * (b + d * C) / (4 * n);
  const xo = (b * b - d * d * C) / (2 * n), hx = -(b * b + 2 * d * b + d * d * C) / (2 * n), yo = -d * d * S / (2 * n), arm = xo - hx, I = (Ix - Ixy * Ixy / Iy) * arm * arm;
  const L = (4 * pi ** 4 * h * (1 - NU * NU) / t ** 3 * I + pi ** 4 * h ** 4 / 720) ** 0.25, q = pi / L, r = L / h;
  const fe = q ** 4 * E * I + q * q * SHEAR_G * J, we = E * t ** 3 / (12 * (1 - NU * NU)) * (3 / h + q * q * 19 * h / 60 + q ** 4 * h ** 3 / 240);
  const fg = q * q * (A * (arm * arm * (Ixy / Iy) ** 2 - 2 * yo * arm * Ixy / Iy + hx * hx + yo * yo) + Ix + Iy), wg = h * t * pi * pi / 13440 * ((45360 * (1 - 2) + 62160) * r * r + 448 * pi * pi + (53 + 3 * (1 - 2)) * pi ** 4 / (r * r)) / (pi ** 4 + 28 * pi * pi * r * r + 420 * r ** 4);
  const F = (fe + we) / (fg + wg), My = coldGross(p).Sx * fy, l = Math.sqrt(fy / F); return { F, L, Mn: l <= 0.673 ? My : (1 - 0.22 / l) / l * My };
}
/** The sheet is screwed to the flange in tension and the other one is free: a share of the moment. Of the limits, those of the section and its span; what the sheet, its screws and the insulation have to be is for a person. */
export function upliftFactor(p, span, blanket = 152) {
  const inch = p.d / 25.4, z = p.kind === 'Z', q = coldParts(p), out = [];
  for (const [k, ok] of [['depth', inch <= 12.001], ['lip', p.c > 0], ['web', p.d / p.t >= 60 && p.d / p.t <= 170], ['shape', p.d / p.bf >= 2.8 && p.d / p.bf <= 5.5], ['flange', p.bf >= 53.9], ['flat', q.b / p.t >= 16 && q.b / p.t <= 43], ['span', span <= 10058.4]]) if (!ok) out.push(k);
  return { out, R: out.length ? null : Math.min((inch <= 6.5 ? 0.7 : inch <= 8.5 ? 0.65 : z ? 0.5 : 0.4) * (1 - 0.0004 * blanket), z ? 0.7 : 0.6) };
}
export function shearStrength(p, fy) {
  const q = coldParts(p), s = q.h / q.t, l = Math.sqrt(E * KV / fy), F = s <= l ? 0.6 * fy : s <= 1.51 * l ? 0.6 * Math.sqrt(E * KV * fy) / s : PLATE * KV / (s * s); return F * q.h * q.t;
}
