/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-miter.js — a miter whose two pieces are welded to each other (conn-miterweld.js), by ANSI/AISC 360-22 J4 and J10. No DOM. N, mm.
 *
 * Both flanges and the web are complete penetration welds: the steel beside them governs. What is left to hold is the corner, where each flange's force changes direction:
 *   with stiffeners in line with the other piece's inside flange, each pair takes that flange's whole force across to the outside flange, and the two pairs and the two outside
 *       flanges frame a panel. Every edge of it gives it the same shear per length; where the pieces meet at an angle g that is not square, that shear leaves a pull and a push
 *       besides, and the panel yields at 1/sqrt(3 + 4 cot² g) of Fy in place of 1/sqrt(3) (von Mises, worked out from the edges' equilibrium). With g = 90° it is J10-9
 *   without them, what the bend leaves of a flange's force, 2 F sin(half the turn), is a concentrated force on the flange and the web behind it (J10.1 to J10.3)
 */
import { S, E, available, YIELD } from './strength.js';
import { TINY, steel, sub, mul, dot, cross, norm, len } from './joints.js';
import { defineCheck, checkOf, endOfMember, forceOf, uses, kOf } from './kinds.js';
import { toWorld } from '../geom.js';
import { chord } from './describe.js';
import { carry } from './stiffeners.js';
import * as FF from './flange-forces.js';

/** The panel's strength: J10-9 and J10-10 along an edge as long as the depth cut at the angle, less what the angle costs. */
export function cornerPanel({ fy, d, tw, gamma, Pr = 0, Py, method }) {
  const cot = 1 / Math.tan(gamma), k = Math.sqrt(3 / (3 + 4 * cot * cot)), z = FF.panelZone({ fy, dc: d / Math.sin(gamma), tw, Pr, Py, method });
  return Math.abs(cot) < 1e-3 ? z : { ...z, Rn: z.Rn * k, inputs: [...z.inputs, ['\\gamma', gamma * 180 / Math.PI, '°'], ['\\sqrt{3/(3+4\\cot^2\\gamma)}', k, '']] };
}

const other = checkOf('mitre');
defineCheck('mitre', (C, D) => {
  const c = D.conn, p = D.params, R = C.R, a = endOfMember(D, c.a, c.aEnd), b = endOfMember(D, c.b, c.bEnd); if (!a || !b) return other(C, D);
  uses(C, ['V', 'N', 'M']); const f = forceOf(C, a), sides = [{ m: a, F: f.F, M: f.M }, { m: b, F: mul(f.F, -1), M: mul(f.M, -1) }]; if (len(f.F) < TINY && len(f.M) < 1000) return;
  if (!D.welds.some((w) => w.kind === 'cjp')) return R.open('weld', 'weld-member', 'J2.1', 'not-built'); C.say('cjp'); C.say('ep-beam'); if (p.mGap > 3 + 1e-6) R.open('weld', 'weld-member', 'J2.1', 'miter-root');
  if (Math.abs(a.prof.d - b.prof.d) > 1.6 || Math.abs(a.prof.tf - b.prof.tf) > 1.6) return R.open('support', 'joint', 'J10', 'miter-sizes');
  const cos = Math.max(-1, Math.min(1, dot(a.away, b.away))), gamma = Math.acos(cos), turn = Math.PI - gamma, away = norm(mul([0, 1, 2].map((i) => a.away[i] + b.away[i]), -1));
  for (const s of sides) {
    const { m } = s, k = m.prof, h = k.d - k.tf, Mv = dot(s.M, cross(m.up, m.away)), inn = norm(sub(mul(away, -1), mul(m.away, -dot(away, m.away)))); s.N = dot(s.F, m.away); s.inn = inn; s.h = h;
    const up = Mv / h + s.N / 2, down = -Mv / h + s.N / 2; [s.inside, s.outside] = dot(inn, m.up) > 0 ? [up, down] : [down, up]; s.F1 = Math.abs(Mv) / h + Math.abs(s.N) / 2;   // over 0: pulled
  }
  const pairs = ['a', 'b'].map((q) => ['1', '2'].map((i) => C.own('s' + q + i))), line = p.stiffs > 0 && p.stiffWay === 1 && pairs.flat().every(Boolean);
  if (!line) {
    // the flanges bend by themselves
    C.say('miter-kink'); if (p.stiffs > 0) C.say('miter-square');
    sides.forEach(({ m, F1 }) => {
      const k = m.prof, st = steel(C, m.p.id, 'beam-web'), P = 2 * F1 * Math.sin(turn / 2); if (!st || P < TINY) return; const o = { fyw: st.fy, tw: k.tw, tf: k.tf, d: k.d, lb: 0 };
      R.add('flangeBending', 'beam-flange', FF.localBending({ fyf: st.fy, tf: k.tf, bf: k.bf }), P); R.add('webYielding', 'beam-web', FF.webYielding({ ...o, k: kOf(k) }), P); R.add('webCrippling', 'beam-web', FF.webCrippling(o), P);
    });
    return;
  }
  C.say('miter-panel'); if (Math.abs(gamma - Math.PI / 2) > 0.01) C.say('miter-oblique', { g: Math.round(gamma * 1800 / Math.PI) / 10 });
  sides.forEach((s, i) => {
    const { m } = s, k = m.prof, st = steel(C, m.p.id, 'beam-web'), them = sides[1 - i], F = Math.max(s.F1, them.F1); if (!st) return;
    if ((k.d - 2 * k.tf) / k.tw > 1.1 * Math.sqrt(5 * E / st.fy)) R.open('panelZone', 'corner-panel', 'G2-1', 'panel-slender');
    else R.add('panelZone', 'corner-panel', cornerPanel({ fy: st.fy, d: k.d, tw: k.tw, gamma, Pr: s.N, Py: st.fy * k.area, method: C.method }), F);
    // its stiffeners take the other piece's inside flange across
    const list = pairs[i].map((q) => {
      const g = q.part, h2 = q.prof.b / 2, mid = toWorld(g.frame, g.length / 2, 0, 0, g.voff || 0), web = dot(sub(m.on(0), mid), m.u) * dot(g.frame.u, m.u) > 0 ? 1 : -1;
      return { id: q.id, p: q, w: q.prof.b, t: q.prof.t, wf: chord(g, 'plate', [0.05, -web * (h2 - 1)], [0, 1])?.width || 0, lw: chord(g, 'plate', [g.length / 2, web * (h2 - 0.05)], [1, 0])?.width || 0 };
    }), least = (key) => Math.min(...list.map((q) => q[key])); if (!(least('wf') > 0 && least('lw') > 0)) return R.open('support', 'joint', 'J10.8', 'not-built');
    const T = { list, n: 2, pair: true, t: least('t'), w: least('w'), wf: least('wf'), lw: least('lw'), deep: 1, full: true, long: pairs[i][0].part.length, st: steel(C, list[0].id, 'corner-stiffener'), as: 'corner-stiffener' }; if (!T.st) return;
    R.limit('stiffSlender', T.as, 'Table B4.1a', T.w / T.t, 0.56 * Math.sqrt(E / T.st.fy), { inputs: [['b_s', T.w, 'mm'], ['t_s', T.t, 'mm'], ['F_y', T.st.fy, 'MPa']] });
    const P = (them.inside >= 0 ? 1 : -1) * Math.max(TINY, them.F1); carry(C, m.p, T, { P, R: Math.abs(P), t: k.tf, wide: k.bf, end: 0 });
  });
}, (c) => !(c.params?.plates ?? 1) && c.params?.mWeld === 1);
