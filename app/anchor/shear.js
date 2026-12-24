/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols */
/**
 * anchor/shear.js — anchors in shear: ACI 318 17.7, both editions. No DOM. N, mm, MPa. `q` as in tension.js.
 *
 *   steelV(q) → S                        17.7.1.2 of one anchor (0.8 of it over built-up grout)
 *   edgeBreak(q, idx, edge, { par }) → S | null      17.7.2 of the anchors `idx`, one row, towards an edge; par: the shear runs along that edge (17.7.2.1(c))
 *   edgeRows(q) → [{ edge, s, V, ratio, parts }]     every edge with the shear towards it and along it, from every row of anchors
 *
 * Rows of anchors behind each other: each row is checked with the shear of the anchors up to it, so the row nearest the edge has its share and the
 * farthest all of it (cases 1 and 2 of Figure R17.7.2.1b). When plain large holes leave the shear to the front row alone, only that row has any: case 3.
 * A shear at an angle: towards and along the same edge are put together as the root of the sum of the squares of their two ratios. The code gives the two
 * strengths and no rule for both at once; this is never less than either alone.
 * q.stiff (welded to a plate thick enough): 0.66 in place of 0.60, and only where the rest of 17.7.2.2.2 holds: anchors 65 mm apart or more, the row farthest from the edge, and
 * no corner nearer than 1.5 hef, since the reinforcement asked for there is not known.
 */
import { S } from '../aisc/strength.js';
import { cite, factors } from './code.js';
import { apart, runs, gaps } from './area.js';
import { psiA } from './tension.js';

export function steelV(q) {
  const f = factors(q.ed, { mode: 'steelV', ductile: q.a.ductile }), k = q.a.kind === 'stud' ? 1 : 0.6, g = q.grout ? 0.8 : 1, V = q.post?.vsa ?? k * q.a.Ase * q.a.futa;
  return S(cite(q.ed, q.post?.vsa ? '17.7.1.2' : q.a.kind === 'stud' ? '17.7.1.2a' : '17.7.1.2b'), g * V, f.phi, null, [...(q.post?.vsa ? [] : [['A_{se,V}', q.a.Ase, 'mm2'], ['f_{uta}', q.a.futa, 'MPa']]), ...(g < 1 ? [['0.80', g, '']] : [])]);
}

export const EDGES = { xp: ['x', 1, 'y'], xm: ['x', -1, 'y'], yp: ['y', 1, 'x'], ym: ['y', -1, 'x'] };
const nearest = (l) => Math.min(Infinity, ...l.flatMap((p, i) => l.slice(0, i).map((o) => Math.hypot(p.x - o.x, p.y - o.y))));
const thick = (q, pts, k, sg, side) => !!q.stiff && side > 1.5 * q.hef && nearest(q.rods) >= 65 - 0.01 && Math.min(...q.rods.map((p) => sg * p[k])) > sg * pts[0][k] - 1;
export function edgeBreak(q, idx, edge, { par = false, V = null } = {}) {
  const [k, sg, t] = EDGES[edge], pts = idx.map((i) => q.rods[i]), c0 = q.edges[edge] - sg * pts[0][k]; if (!Number.isFinite(c0)) return null;
  const ts = pts.map((p) => p[t]), hi = q.edges[t + 'p'], lo = -q.edges[t + 'm'], a = Math.max(0, Math.min(hi - Math.max(...ts), Math.min(...ts) - lo)), far = Math.max(hi - Math.max(...ts), Math.min(...ts) - lo);
  let c1 = Math.max(0, c0); const thin = q.ha < 1.5 * c1 && far < 1.5 * c1; if (thin) c1 = Math.min(c1, Math.max(far / 1.5, q.ha / 1.5, gaps(ts) / 3));   // 17.7.2.1.2
  const f = factors(q.ed, { mode: 'breakV', supV: q.supV, post: !!q.post }), r = 1.5 * c1, AVco = 4.5 * c1 * c1, AVc = Math.min(runs(ts, r, lo, hi) * Math.min(q.ha, r), pts.length * AVco);
  const le = Math.min(q.hef, 8 * q.a.d), sq = Math.sqrt(q.fc) * q.lambdaV * c1 ** 1.5, first = (thick(q, pts, k, sg, a) ? 0.66 : 0.6) * (le / q.a.d) ** 0.2 * Math.sqrt(q.a.d) * sq, Vb = Math.min(first, 3.7 * sq);
  const w = pts.map((p) => Math.abs(V ? V(p) : 1)), W = w.reduce((x, y) => x + y, 0), ecc = W > 0 ? Math.abs(ts.reduce((s, x, i) => s + x * w[i], 0) / W - ts.reduce((s, x) => s + x, 0) / ts.length) : 0;
  const pec = 1 / (1 + ecc / r), ped = par || a >= r ? 1 : 0.7 + 0.3 * a / r, pc = q.seis || q.cracked ? [1, 1.2, 1.4][q.edgeBar || 0] : 1.4, ph = q.ha < r ? Math.sqrt(r / q.ha) : 1;
  const Rn = c1 > 0 ? (par ? 2 : 1) * f.psi * AVc / AVco * pec * ped * pc * ph * Vb : 0;
  return S(cite(q.ed, par ? '17.7.2.1c' : pts.length > 1 ? '17.7.2.1b' : '17.7.2.1a'), Rn, f.phi, null, [...psiA(f), ['c_{a1}', c0, 'mm'], ...(c1 < c0 ? [["c'_{a1}", c1, 'mm']] : []), ['A_{Vc}', AVc, 'mm2'], ['A_{Vco}', AVco, 'mm2'], ['\\psi_{ec,V}', pec, ''], ['\\psi_{ed,V}', ped, ''], ['\\psi_{c,V}', pc, ''], ['\\psi_{h,V}', ph, ''], ['\\ell_e', le, 'mm'], ['V_b', Vb, 'N']], { nominal: Rn / f.psi, c1, run: [Math.max(lo, Math.min(...ts) - r), Math.min(hi, Math.max(...ts) + r)], at: c0, idx });
}

/** The worst of an edge for the shear along `dir` ('x' | 'y') of it, with the anchors behind each other. */
function worstRow(q, edge, dir, par) {
  const [k, sg] = EDGES[edge], j = dir === 'x' ? 0 : 1, on = q.rods.map((p, i) => i).filter((i) => Math.abs(q.rods[i].v[j]) > 1e-9), V = (p) => p.v[j]; if (!on.length) return null;
  const rows = []; for (const i of [...on].sort((a, b) => sg * (q.rods[b][k] - q.rods[a][k]))) { const l = rows.at(-1); if (l && Math.abs(q.rods[l[0]][k] - q.rods[i][k]) < 1) l.push(i); else rows.push([i]); }
  let worst = null, before = 0;
  for (const row of rows) {
    const mine = row.reduce((s, i) => s + Math.abs(V(q.rods[i])), 0), c1 = q.edges[edge] - sg * q.rods[row[0]][k]; if (!Number.isFinite(c1)) return null;
    const load = before + mine; before = load;
    for (const g of apart(row.map((i) => q.rods[i]), Math.max(3 * c1, 1)).map((x) => x.map((n) => row[n]))) {
      const s = edgeBreak(q, g, edge, { par, V }), part = load * g.reduce((a, i) => a + Math.abs(V(q.rods[i])), 0) / mine, ratio = part / (s.phi * s.Rn || 1e-9); if (!worst || ratio > worst.ratio) worst = { s, V: part, ratio };
    }
  }
  return worst;
}
export function edgeRows(q) {
  const tot = [0, 1].map((j) => q.rods.reduce((s, p) => s + p.v[j], 0)), out = [];
  for (const edge of ['xp', 'xm', 'yp', 'ym']) {
    if (!Number.isFinite(q.edges[edge])) continue;
    const [k, sg, t] = EDGES[edge], j = k === 'x' ? 0 : 1, to = sg * tot[j] > 1 ? worstRow(q, edge, k, false) : null, along = Math.abs(tot[1 - j]) > 1 ? worstRow(q, edge, t, true) : null; if (!to && !along) continue;
    const both = Math.hypot(to?.ratio || 0, along?.ratio || 0), main = !along || (to && to.ratio >= along.ratio) ? to : along;
    out.push({ edge, s: main.s, V: both * main.s.phi * main.s.Rn, ratio: both, both: !!(to && along) });
  }
  return out;
}
