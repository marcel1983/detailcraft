/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols */
/**
 * anchor/tension.js — cast-in and post-installed anchors in tension: ACI 318 17.6, both editions. No DOM. N, mm, MPa.
 *
 *   steelN(q) → S                         17.6.1.2 of one anchor
 *   breakoutN(q, idx, { by }) → S         17.6.2 of the anchors `idx` together; by 'N' (their pull, for ψec) or 'v' (their shear, for pryout). S.box: the area's data for the sketch
 *   pullout(q) → S | { why }              17.6.3 of one anchor
 *   blowouts(q, idx) → [{ S, N, edge }]   17.6.4: headed anchors deeper than 2.5 times their distance to an edge, one row for each edge they are near
 *
 * q is what group.js makes ready: { ed, a (the anchor: { kind, d, Ase, Abrg, eh, futa, ductile, … }), rods [{ x, y, N, v: [vx, vy] }], hef, fc, lambda, cracked, edges, supN,
 * supV, redundant, seis, comp: { z, ratio } | null, post }. S.nominal: before φ and before what an earthquake takes off, with ψa, which 318-25 has in the nominal strength itself.
 */
import { S } from '../aisc/strength.js';
import { cite, factors } from './code.js';
import { unionArea, apart, gaps, edgeFrom } from './area.js';

const root = (fc) => Math.sqrt(fc), sum = (l) => l.reduce((a, b) => a + b, 0);
/** φ of a concrete mode in tension: under earthquake three quarters of it (17.10.5.4). */
export const phiN = (q, mode) => { const f = factors(q.ed, { mode, ductile: q.a.ductile, post: !!q.post, cat: q.post?.cat, supN: q.supN, supV: q.supV, redundant: q.redundant }); return q.seis && ['breakN', 'pull', 'blow'].includes(mode) ? { ...f, phi: f.phi * 0.75 } : f; };
export const psiA = (f) => (f.psi === 1 ? [] : [['\\psi_a', f.psi, '']]);

export function steelN(q) {
  const f = phiN(q, 'steelN'), Nsa = q.post?.nsa ?? q.a.Ase * q.a.futa;
  return S(cite(q.ed, '17.6.1.2'), Nsa, f.phi, null, q.post?.nsa ? [] : [['A_{se,N}', q.a.Ase, 'mm2'], ['f_{uta}', q.a.futa, 'MPa']]);
}

export function breakoutN(q, idx, { by = 'N' } = {}) {
  const pts = idx.map((i) => q.rods[i]), e0 = edgeFrom(pts, q.edges), near = Object.values(e0).filter((c) => c < 1.5 * q.hef - 1e-6), f = phiN(q, by === 'N' ? 'breakN' : 'pry');
  // three or four edges nearer than 1.5 hef: a shorter depth stands in for it (17.6.2.1.2)
  const s = pts.length > 1 ? Math.max(gaps(pts.map((p) => p.x)), gaps(pts.map((p) => p.y))) : 0, h = near.length >= 3 ? Math.min(q.hef, Math.max(Math.max(...near) / 1.5, s / 3)) : q.hef, r = 1.5 * h;
  const { area, boxes } = unionArea(pts, r, q.edges), Aco = 9 * h * h, ANc = Math.min(area, pts.length * Aco);
  const kc = q.post ? q.post.kc || 7 : 10, deep = !q.post && q.a.kind !== 'hook' && h >= 280 && h <= 635, Nb = Math.max(kc * q.lambdaN * root(q.fc) * h ** 1.5, deep ? 3.9 * q.lambdaN * root(q.fc) * h ** (5 / 3) : 0);
  // how far the pull's middle is from the anchors' middle, each way
  const w = pts.map((p) => (by === 'N' ? p.N : Math.hypot(...p.v))), W = sum(w), mid = (k) => sum(pts.map((p) => p[k])) / pts.length, ecc = (k) => (pts.length > 1 && W > 0 ? Math.abs(sum(pts.map((p, i) => p[k] * w[i])) / W - mid(k)) : 0), ex = ecc('x'), ey = ecc('y'), pec = 1 / (1 + ex / r) / (1 + ey / r);
  const ca = Math.max(0, Math.min(...Object.values(e0))), ped = ca >= r ? 1 : 0.7 + 0.3 * ca / r, whole = !q.cracked && !q.seis, pc = whole ? (q.post ? (q.post.kc ? 1 : 1.4) : 1.25) : 1;
  const cac = q.post?.cac, pcp = q.post && whole && !q.supN && cac && ca < cac ? Math.max(ca, r) / cac : 1, cp = Math.min(1, pcp);
  const pcm = q.ed === '25' && by === 'N' && q.comp && q.comp.ratio > 0.8 && ca >= 1.5 * q.hef && 2 - q.comp.z / r > 1 ? 2 - q.comp.z / r : 1;
  const Rn = f.psi * ANc / Aco * pec * ped * pc * cp * pcm * Nb, n = by === 'N' ? 1 : q.hef < 65 ? 1 : 2;
  const inputs = [...(n > 1 || by !== 'N' ? [['k_{cp}', n, '']] : []), ...psiA(f), ['h_{ef}', q.hef, 'mm'], ...(h < q.hef ? [["h'_{ef}", h, 'mm']] : []), ['A_{Nc}', ANc, 'mm2'], ['A_{Nco}', Aco, 'mm2'], ['\\psi_{ec,N}', pec, ''], ['c_{a,min}', Number.isFinite(ca) ? ca : null, 'mm'], ['\\psi_{ed,N}', ped, ''], ['\\psi_{c,N}', pc, ''], ['\\psi_{cp,N}', cp, ''], ...(pcm > 1 ? [['\\psi_{cm,N}', pcm, '']] : []), ['N_b', Nb, 'N']].filter((i) => i[1] !== null);
  return S(cite(q.ed, by === 'N' ? (pts.length > 1 ? '17.6.2.1b' : '17.6.2.1a') : pts.length > 1 ? '17.7.3.1b' : '17.7.3.1a'), n * Rn, f.phi, null, inputs, { box: { boxes, idx, h, r }, load: W, Ncb: Rn, nominal: Rn });
}
/** The anchors that act together in tension (17.5.1.3.1): nearer than 3 hef. */
export const groupsN = (q, on) => apart(on.map((i) => q.rods[i]), 3 * q.hef).map((g) => g.map((k) => on[k]));

export function pullout(q) {
  const f = phiN(q, 'pull'), a = q.a, pcp = q.cracked || q.seis ? 1 : 1.4;
  if (q.post) return q.post.np ? S(cite(q.ed, '17.6.3.2.1'), f.psi * q.post.np, f.phi, null, [...psiA(f), ['N_p', q.post.np, 'N']], { nominal: f.psi * q.post.np }) : { why: 'aci-report' };
  if (a.kind === 'hook') {
    if (a.eh < 3 * a.d - 0.01) return { why: 'aci-hook' };
    const eh = Math.min(a.eh, 4.5 * a.d), Np = 0.9 * q.fc * eh * a.d; return S(cite(q.ed, '17.6.3.2.2b'), f.psi * pcp * Np, f.phi, null, [...psiA(f), ['e_h', eh, 'mm'], ['d_a', a.d, 'mm'], ["f'_c", q.fc, 'MPa'], ['\\psi_{c,P}', pcp, '']], { nominal: f.psi * pcp * Np });
  }
  const Np = 8 * a.Abrg * q.fc; return S(cite(q.ed, '17.6.3.2.2a'), f.psi * pcp * Np, f.phi, null, [...psiA(f), ['A_{brg}', a.Abrg, 'mm2'], ["f'_c", q.fc, 'MPa'], ['\\psi_{c,P}', pcp, '']], { nominal: f.psi * pcp * Np });
}

const ACROSS = { xp: ['yp', 'ym'], xm: ['yp', 'ym'], yp: ['xp', 'xm'], ym: ['xp', 'xm'] };
export function blowouts(q, idx) {
  if (q.post || q.a.kind === 'hook') return [];
  const f = phiN(q, 'blow'), out = [];
  for (const edge of ['xp', 'xm', 'yp', 'ym']) {
    const k = edge[0], t = k === 'x' ? 'y' : 'x', sg = edge[1] === 'p' ? 1 : -1, c1 = (p) => q.edges[edge] - sg * p[k], near = idx.filter((i) => q.hef > 2.5 * c1(q.rods[i]) && c1(q.rods[i]) > 0); if (!near.length) continue;
    // along the edge, those nearer than 6 ca1 together
    const l = [...near].sort((a, b) => q.rods[a][t] - q.rods[b][t]), sets = [[l[0]]];
    for (const i of l.slice(1)) { const g = sets.at(-1), last = q.rods[g.at(-1)]; if (q.rods[i][t] - last[t] < 6 * Math.min(c1(q.rods[i]), c1(last)) - 0.01) g.push(i); else sets.push([i]); }
    const single = (i) => { const p = q.rods[i], ca1 = c1(p), Nsb = 13 * ca1 * Math.sqrt(q.a.Abrg) * q.lambdaN * root(q.fc), ca2 = Math.min(q.edges[ACROSS[edge][0]] - p[t], q.edges[ACROSS[edge][1]] + p[t]), k2 = ca2 < 3 * ca1 ? (1 + Math.max(1, Math.min(3, ca2 / ca1))) / 4 : 1; return { ca1, Nsb, k2, ca2 }; };
    const worst = near.map((i) => ({ i, ...single(i) })).sort((a, b) => q.rods[b.i].N / (b.Nsb * b.k2) - q.rods[a.i].N / (a.Nsb * a.k2))[0];
    out.push({ edge, N: q.rods[worst.i].N, s: S(cite(q.ed, '17.6.4.1'), f.psi * worst.Nsb * worst.k2, f.phi, null, [...psiA(f), ['c_{a1}', worst.ca1, 'mm'], ['A_{brg}', q.a.Abrg, 'mm2'], ...(worst.k2 < 1 ? [['c_{a2}', worst.ca2, 'mm']] : [])], { nominal: f.psi * worst.Nsb * worst.k2 }) });
    for (const g of sets) if (g.length > 1) { const one = g.map(single).sort((a, b) => a.Nsb - b.Nsb)[0], s = q.rods[g.at(-1)][t] - q.rods[g[0]][t], few = new Set(g.map((i) => Math.round(q.rods[i][t]))).size, Rn = Math.min((1 + s / (6 * one.ca1)) * one.Nsb, few * one.Nsb); out.push({ edge, N: sum(g.map((i) => q.rods[i].N)), s: S(cite(q.ed, '17.6.4.2'), f.psi * Rn, f.phi, null, [...psiA(f), ['c_{a1}', one.ca1, 'mm'], ['s', s, 'mm'], ['A_{brg}', q.a.Abrg, 'mm2'], ['N_{sb}', one.Nsb, 'N']], { nominal: f.psi * Rn }) }); }
  }
  return out;
}
