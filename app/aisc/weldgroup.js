/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/weldgroup.js — fillet and partial penetration welds to ANSI/AISC 360-22 J2, one line or a group of lines with any force. No DOM. N, mm, MPa.
 *
 *   segments [{ a: [x, y], b: [x, y], w, n, throat? }]    a line of weld in its plane: leg w, n of them side by side (2: both sides of a plate); throat: of a PJP
 *   elastic(segments, { Fx, Fy, Fz, Mx, My, Mz }) → { most, least, at, length, props }        least: at the end with the least; most: the greatest force per mm of throat area, MPa (all of it taken as shear on the
 *       throat), forces at the group's middle. No directional increase: it needs strain compatibility, which this method does not look at (J2.4(b)(3))
 *   instant(segments, [Fx, Fy], M, fexx) → { Rn, center }     the most the group carries along that force and moment, by the instantaneous center of
 *       rotation (the Manual's Part 8), every piece with its own direction and slip
 *   line({ length, w, n, fexx, angle }) → S              a straight weld with the force through its middle at `angle` to it: strain compatible (User Note to J2.4)
 *   endLoaded(length, w) → β (J2-1), the least of what a long weld in the force's direction keeps
 *   minFillet(t) → mm, Table J2.4; minThroat(t) → mm, Table J2.3; maxFillet(t) → mm (J2.2b(b))
 *   matchThickness({ w, n, fexx, fu }) → S-like: the thickness that is as strong as the weld (Manual Eqs. 9-6, 9-7)
 */
import { S, IN, RUPTURE } from './strength.js';

const R2 = Math.SQRT1_2;
export const throatOf = (s) => (s.throat > 0 ? s.throat : s.w * R2);
export const KSI70 = 70 * 6.894757293168;   // MPa: E70, which the Manual's tables are made for

export function minFillet(t) { return t <= 6.4 ? 3 : t <= IN / 2 + 0.31 ? IN * 3 / 16 : t <= IN * 3 / 4 + 0.01 ? 6 : IN * 5 / 16; }   // the table's own metric sizes 3 and 6 are under 1/8 and 1/4 in.: both are right
export function minThroat(t) { for (const [to, e] of [[1 / 4, 1 / 8], [1 / 2, 3 / 16], [3 / 4, 1 / 4], [3 / 2, 5 / 16], [9 / 4, 3 / 8], [6, 1 / 2]]) if (t <= to * IN + 0.31) return e * IN; return IN * 5 / 8; }
export const maxFillet = (t) => (t < 6.3 ? t : t - 1.6);
export const endLoaded = (L, w) => (L <= 100 * w ? 1 : L > 300 * w ? 180 * w / L : Math.min(1, 1.2 - 0.002 * L / w));
export const kds = (deg) => 1 + 0.5 * Math.sin(Math.min(90, Math.abs(deg)) * Math.PI / 180) ** 1.5;

export function line({ length, w, n = 1, fexx, angle = 0, throat = 0 }) {
  const te = throat > 0 ? throat : w * R2, k = throat > 0 ? 1 : kds(angle), b = throat > 0 || angle > 1 ? 1 : endLoaded(length, w);   // β: end loaded, that is along the force
  const inputs = [['w', w, 'mm'], ['n', n, ''], ['l', length, 'mm'], ['F_{EXX}', fexx, 'MPa'], ['k_{ds}', k, '']]; if (b < 1) inputs.push(['\\beta', b, '']);
  return S(b < 1 ? 'J2-1, J2-4' : 'J2-4', 0.6 * fexx * te * n * length * b * k, ...RUPTURE, inputs);
}

/** Length, area, middle and second moments of the lines, by their throats. */
export function props(segs) {
  let L = 0, A = 0, X = 0, Y = 0;
  const q = segs.map((s) => { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), a = l * throatOf(s) * (s.n || 1), m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]; L += l * (s.n || 1); A += a; X += a * m[0]; Y += a * m[1]; return { s, l, a, m }; });
  const c = [X / A, Y / A]; let Ix = 0, Iy = 0, Ixy = 0;
  for (const { s, a, m } of q) { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], x = m[0] - c[0], y = m[1] - c[1]; Ix += a * (dy * dy / 12 + y * y); Iy += a * (dx * dx / 12 + x * x); Ixy += a * (dx * dy / 12 + x * y); }
  return { L, A, c, Ix, Iy, Ixy, Ip: Ix + Iy };
}

export function elastic(segs, { Fx = 0, Fy = 0, Fz = 0, Mx = 0, My = 0, Mz = 0 }) {
  const p = props(segs); if (!(p.A > 0)) return null;
  const D = p.Ix * p.Iy - p.Ixy ** 2, bends = Math.abs(Mx) > 1e-6 || Math.abs(My) > 1e-6, small = 1e-9 * (p.Ip || 1) ** 2;
  if (bends && !(D > small)) {   // all on one line: it can only bend along itself
    const ang = Math.atan2(segs[0].b[1] - segs[0].a[1], segs[0].b[0] - segs[0].a[0]), about = -Mx * Math.sin(ang) + My * Math.cos(ang), across = Mx * Math.cos(ang) + My * Math.sin(ang);
    if (Math.abs(across) > 1e-6 * (Math.abs(about) + 1)) return null;
  }
  let most = -1, least = Infinity, at = null;
  for (const s of segs) for (const q of [s.a, s.b]) {
    const x = q[0] - p.c[0], y = q[1] - p.c[1];
    // σz = Fz/A + Mx·y/Ix − My·x/Iy, with the lines' own axes when they are turned (Ixy)
    let z = Fz / p.A;
    if (bends) {
      if (D > small) z += ((Mx * p.Iy + My * p.Ixy) * y - (My * p.Ix + Mx * p.Ixy) * x) / D;
      else { const ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), along = x * Math.cos(ang) + y * Math.sin(ang); z -= (-Mx * Math.sin(ang) + My * Math.cos(ang)) * along / p.Ip; }
    }
    const f = Math.hypot(Fx / p.A - Mz * y / p.Ip, Fy / p.A + Mz * x / p.Ip, z);
    if (f > most) { most = f; at = q; }
    least = Math.min(least, f);
  }
  return { most, least, at, length: p.L, props: p };
}
/** The elastic method's strength as a stress on the throat. */
export const elasticLimit = (fexx) => S('J2-4', 0.6 * fexx, ...RUPTURE, [['F_{EXX}', fexx, 'MPa'], ['k_{ds}', 1, '']]);

const PIECES = 24;
function pieces(segs, c) {
  const out = [];
  for (const s of segs) {
    const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), k = Math.max(4, Math.ceil(PIECES * l / Math.max(...segs.map((q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]))))), t = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l];
    if (!(l > 1e-9)) continue;
    for (let i = 0; i < k; i++) { const f = (i + 0.5) / k; out.push({ x: s.a[0] + f * (s.b[0] - s.a[0]) - c[0], y: s.a[1] + f * (s.b[1] - s.a[1]) - c[1], t, A: l / k * throatOf(s) * (s.n || 1), w: s.w || s.throat / R2 }); }
  }
  return out;
}
function turned(P, o, sg, fexx) {
  let crit = Infinity;
  const q = P.map((p) => {
    const dx = p.x - o[0], dy = p.y - o[1], r = Math.hypot(dx, dy) || 1e-9, d = [-sg * dy / r, sg * dx / r], th = Math.acos(Math.min(1, Math.abs(d[0] * p.t[0] + d[1] * p.t[1]))) * 180 / Math.PI;
    const du = Math.min(1.087 * (th + 6) ** -0.65, 0.17) * p.w, dm = 0.209 * (th + 2) ** -0.32 * p.w;
    crit = Math.min(crit, du / r); return { p, r, d, th, dm };
  });
  let X = 0, Y = 0, Mo = 0;
  for (const { p, r, d, th, dm } of q) { const pr = crit * r / dm, R = 0.6 * fexx * (1 + 0.5 * Math.sin(th * Math.PI / 180) ** 1.5) * Math.max(0, pr * (1.9 - 0.9 * pr)) ** 0.3 * p.A; X += R * d[0]; Y += R * d[1]; Mo += R * (p.x * d[1] - p.y * d[0]); }
  return { X, Y, Mo };
}
export function instant(segs, F, M, fexx) {
  const pr = props(segs); if (!(pr.A > 0)) return null;
  const P = pieces(segs, pr.c), Pf = Math.hypot(...F), size = Math.sqrt(pr.Ip / pr.A) || 1, sg = Math.sign(M) || 1;
  if (Pf < 1e-9 * Math.abs(M) / size) {   // a moment alone: the center where the forces cancel
    let o = [0, 0]; for (let i = 0; i < 300; i++) { const t = turned(P, o, sg, fexx), k = size / (Math.abs(t.Mo) / size + 1e-9) * 0.7; if (Math.hypot(t.X, t.Y) < 1e-7 * Math.abs(t.Mo) / size) break; o = [o[0] + sg * t.Y * k, o[1] - sg * t.X * k]; }
    const t = turned(P, o, sg, fexx); return Math.hypot(t.X, t.Y) < 1e-3 * Math.abs(t.Mo) / size ? { Mn: Math.abs(t.Mo), Rn: 0, center: [o[0] + pr.c[0], o[1] + pr.c[1]] } : null;
  }
  const u = [F[0] / Pf, F[1] / Pf], e = Math.max(Math.abs(M) / Pf, 1e-4 * size) * sg, unit = 0.6 * fexx * pr.A;
  let o = [-sg * u[1] * pr.Ip / pr.A / Math.abs(e), sg * u[0] * pr.Ip / pr.A / Math.abs(e)];
  const err = (q) => { const t = turned(P, q, sg, fexx), along = t.X * u[0] + t.Y * u[1]; return { along, f: [(-t.X * u[1] + t.Y * u[0]) / unit, (t.Mo - e * along) / size / unit] }; };
  let best = err(o);
  for (let i = 0; i < 300 && Math.hypot(...best.f) > 1e-9; i++) {
    const h = 1e-5 * (size + Math.hypot(...o)), a = err([o[0] + h, o[1]]).f, b = err([o[0], o[1] + h]).f;
    const J = [[(a[0] - best.f[0]) / h, (b[0] - best.f[0]) / h], [(a[1] - best.f[1]) / h, (b[1] - best.f[1]) / h]], D = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (!(Math.abs(D) > 1e-30)) break;
    const step = [-(J[1][1] * best.f[0] - J[0][1] * best.f[1]) / D, -(-J[1][0] * best.f[0] + J[0][0] * best.f[1]) / D];
    let next = null; for (let k = 1; k > 1e-7; k /= 2) { const q = [o[0] + k * step[0], o[1] + k * step[1]], t = err(q); if (Math.hypot(...t.f) < Math.hypot(...best.f)) { next = [q, t]; break; } }
    if (!next) break; [o, best] = next;
  }
  if (Math.hypot(...best.f) > 1e-4 || !(best.along > 0)) return null;
  return { Rn: best.along, center: [o[0] + pr.c[0], o[1] + pr.c[1]] };
}

/** The thickness of a part whose shear rupture is as strong as the fillets on it: n 1 one side of it, 2 both. */
export const matchThickness = ({ w, n = 1, fexx, fu }) => n * 0.6 * fexx * w * R2 / (0.6 * fu);
