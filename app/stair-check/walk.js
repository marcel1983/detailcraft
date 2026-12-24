/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/walk.js — vibration of a flight by AISC Design Guide 11 (2nd ed.), 4.3. No DOM. N, mm; the result a share of g.
 *
 *   frequency({ I, W, L })                  → Hz: 4-7. I: of all its stringers, mm4; W: the weight that swings, N; L: along the slope, mm
 *   accel({ f, W, cos, beta, way })         → { a, limit, R, gamma, f }: 4-8 with Table 4-5; way 'normal' (steps at up to 2.5 Hz) | 'rapid' (up to 4 Hz)
 *   checkWalk(cx)                           flights that go straight from one place that holds them to the next, with level pieces of no more than a fifth of it
 */
import { E } from '../aisc/strength.js';
import { G_ACC } from '../frame/frame-model.js';
import * as X from './section.js';

const Q0 = 168 * 4.4482216152605;   // N: the guide's walker
const WAY = { normal: { R: () => 0.7, gamma: 0.29, limit: 0.017 }, rapid: { R: (f) => (f <= 8 ? 0.5 : 0.7), gamma: 0.19, limit: 0.03 } };
export const frequency = ({ I, W, L }) => Math.PI / 2 * Math.sqrt(G_ACC * 1000 * E * I / (W * L ** 3));
/** The mode's shape at the walker and at who feels it: the middle, 1. */
export function accel({ f, W, cos, beta, way }) { const w = WAY[way], R = w.R(f), build = 1 - Math.exp(-100 * beta); return { a: 0.62 * Math.exp(-w.gamma * f) * R * Q0 * cos * cos / (beta * W) * build, limit: w.limit, R, gamma: w.gamma }; }

export function checkWalk(cx) {
  const { rec, G, set, F, sol, fam, profileOf, steelOf, assume } = cx, FM = fam.of('walk');
  for (const f of G.flights) {
    const mine = F.chains.filter((c) => c.kind === 'stringer' && c.flights.includes(f.n)), c = mine[0], who = { what: 'flight', n: f.n }; if (!c || c.flights[0] !== f.n) continue;
    const spans = sol.sag(c), long = spans.reduce((a, b) => (b.len > a.len ? b : a), spans[0]), slope = c.lines.filter((l) => Math.abs(l.b[2] - l.a[2]) > 50).reduce((a, l) => a + Math.min(l.len, long.len), 0), p = profileOf(c.part.profileName), mat = steelOf(p, c.part.material);
    if (slope < 0.8 * long.len) { FM.look(who, (Q) => Q.open('walk', 'flight', 'DG11 4.3', 'walk-shape')); continue; }
    const S = mat && X.sectionFor(p, mat); if (!S?.kind) continue; const l = F.loads.flights.find((q) => q.n === f.n), n = G.Z.two ? 2 : 1, plan = long.plan || long.len * Math.cos(f.angle * Math.PI / 180), W = (l.dead / 1000 * rec.width + 2 * set.guardD) * plan + n * (p.mass || S.A * 7.85e-3) * G_ACC / 1000 * long.len, L = long.len, cos = plan / L, I = n * S.x.I, fz = frequency({ I, W, L });
    FM.look(who, (Q) => {
      const inp = [['I_t', I, 'mm4'], ['W_s', W, 'N'], ['L_s', L, 'mm']];
      Q.limit('walk', 'plumb', 'DG11 4-7', fz, 5, { least: true, unit: 'Hz', inputs: inp });
      for (const way of set.rapid ? ['normal', 'rapid'] : ['normal']) { const q = accel({ f: fz, W, cos, beta: set.beta, way }); Q.limit('walk', way === 'rapid' ? way : 'walking', 'DG11 4-8', q.a * 100, q.limit * 100, { unit: '%g', vars: { fix: '' }, inputs: [['f_n', fz, 'Hz'], ['\\beta', set.beta, ''], ['R', q.R, ''], ['\\gamma', q.gamma, ''], ['W_s', W, 'N']] }); }
      const Iy = S.y.I, fy = frequency({ I: n * Iy, W, L }), tied = n === 2 && cx.brace?.has(f.n);
      if (tied) assume.add('walk-side'); else Q.limit('walk', 'side', 'DG11 4-7', fy, 2.5, { least: true, unit: 'Hz', inputs: [['I_t', n * Iy, 'mm4'], ['W_s', W, 'N'], ['L_s', L, 'mm']] });
    }, { fix: 'stringer' });
    assume.add('walk'); if (!set.rapid) assume.add('walk-normal');
  }
}
