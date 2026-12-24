/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/stiffeners.js — a column's transverse stiffeners and web doublers as conn-stiff.js makes them, to ANSI/AISC 360-22 J10.8 and J10.9. No DOM. N, mm, MPa.
 *
 *   stiffenersAt(C, { sup, at, lb }) → null (none in line with the force) or { list, n, t, w, deep, full, st }      the connection's own `.cs` plates whose middle is inside
 *       the length lb the force is on; w: each one's width, wf: what of it touches the flange, lw: what of it touches the web, deep: how far they go over the clear depth (0 to 1)
 *   carry(C, sup, S, { P, R, size }) → { A }      rows for the stiffeners taking R, what the column alone does not hold of P (P < 0: pushed). A: what they can add
 *       T from another place than a column (kinds-miter.js) says what it is called (as) and how long it is (long)
 *   doublers(C, D, sup) → { t, plates, rows(V) }   the thickness they add to the web's shear (their steel counted down to the column's), and their own rows
 *
 * Taken: each stiffener takes the same share; its force goes in through its contact with the flange, clips left out, and out through its welds to the web. A force
 * from another beam on the column at the same level is not known here: kinds.js beside() says so.
 */
import { S, E, YIELD, available } from './strength.js';
import { dot, sub, toWorld } from '../geom.js';
import { steel } from './joints.js';
import { chord } from './describe.js';
import * as EL from './elements.js';
import * as W from './weldgroup.js';

export function stiffenersAt(C, { sup, at, lb }) {
  const D = C.D, f = sup.part.frame, x = (p) => dot(sub(p, f.o), f.x), k = sup.prof, clear = k.d - 2 * k.tf, list = [];
  for (const [id, p] of D.parts) {
    if (!id.startsWith(D.conn.id + '.cs')) continue;
    const mid = toWorld(p.part.frame, p.part.length / 2, 0, 0, p.part.voff || 0); if (Math.abs(x(mid) - x(at)) > Math.max(lb / 2, 0.5) + 0.05) continue;
    const h = p.prof.b / 2, side = dot(sub(toWorld(p.part.frame, 0, 0, 0, 0), toWorld(f, 0, 0, 0, sup.part.voff || 0)), f.u), web = dot(p.part.frame.u, f.u) * side > 0 ? -1 : 1;
    const near = dot(sub(at, toWorld(f, 0, 0, 0, sup.part.voff || 0)), f.v) * dot(sub(toWorld(p.part.frame, 0, 0, 0, 0), mid), f.v) > 0;   // does it touch the flange that is pushed or pulled
    const wf = chord(p.part, 'plate', [0.05, -web * (h - 1)], [0, 1])?.width || 0, lw = chord(p.part, 'plate', [p.part.length / 2, web * (h - 0.05)], [1, 0])?.width || 0; if (near && wf > 0 && lw > 0) list.push({ id, p, w: p.prof.b, wf, lw, t: p.prof.t, deep: p.part.length / clear, side: Math.sign(side) });
  }
  if (!list.length) return null;
  const least = (key) => Math.min(...list.map((q) => q[key]));
  return { list, n: list.length, pair: new Set(list.map((q) => q.side)).size === 2, t: least('t'), w: least('w'), wf: least('wf'), lw: least('lw'), deep: least('deep'), full: least('deep') > 0.985, st: steel(C, list[0].id, 'stiffener') };
}

/** Is what is there of the kind the limit state asks for: a pair for the flange's bending (J10.1), three quarters of the web for crippling (J10.3), all of it for buckling (J10.5), half of the section else (J10.8(c)). */
export function fits(key, S, k) {
  if (key === 'flangeBending' && !S.pair) return false;
  return key === 'webCrippling' ? S.deep >= 0.75 - 1e-3 : key === 'webBuckling' ? S.full : S.deep * (k.d - 2 * k.tf) + k.tf >= k.d / 2 - 0.5;
}

export function carry(C, sup, T, { P, R, t, wide, end }) {
  const { st, n } = T, k = sup.prof, place = T.as || 'stiffener', web = steel(C, sup.id, 'support'); if (!st || !web) return { A: 0 };
  const rows = [], put = (id, s, need) => { rows.push(available(C.method, s) * R / need); C.R.add(id, place, s, need); };
  if (wide > 0) C.R.limit('stiffWidth', place, 'J10.8(a)', T.w + k.tw / 2, wide / 3, { unit: 'mm', least: true, inputs: [['b_s', T.w, 'mm'], ['t_w', k.tw, 'mm'], ['b_f', wide, 'mm']] });
  C.R.limit('stiffThick', place, 'J10.8(b)', T.t, Math.max(t / 2, T.w / 16), { unit: 'mm', least: true, inputs: [['t_f', t, 'mm'], ['b_s', T.w, 'mm']] });
  // in through the flange
  const A = n * T.wf * T.t, one = C.D.welds.filter((w) => !w.hand && ((w.a === sup.id && w.b === T.list[0].id) || (w.b === sup.id && w.a === T.list[0].id)));
  put(P > 0 ? 'tensionYield' : 'compression', P > 0 ? EL.grossTension({ A, fy: st.fy }) : S('J4-6', st.fy * A, ...YIELD, [['F_y', st.fy, 'MPa'], ['A_g', A, 'mm2']]), R);
  if (P > 0) put('tensionRupture', EL.netTension({ A, fu: st.fu }), R);
  const onFlange = one.find((w) => /to-flange|col-stiffener/.test(w.weld.whereKey || '')), onWeb = C.D.welds.find((w) => !w.hand && (w.a === T.list[0].id || w.b === T.list[0].id) && /to-web|to-doubler|col-stiffener/.test(w.weld.whereKey || ''));
  const lines = (w, l, angle) => { const s = W.line({ length: l, w: w.size, n: 2, fexx: C.o.fexx, angle }); return { ...s, Rn: s.Rn * n, inputs: [...s.inputs, ['n', n, '']] }; };
  if (!onFlange) C.R.open('weld', place + '-flange', 'J10.8', 'not-built'); else if (onFlange.kind === 'cjp') C.say('cjp'); else { const s = lines(onFlange, T.wf, 90); rows.push(available(C.method, s)); C.R.add('weld', place + '-flange', s, R); }
  // and out into the web: along both sides of each stiffener, all of it at this end
  if (!onWeb) C.R.open('weld', place + '-web', 'J10.8', 'not-built'); else { const s = lines(onWeb, T.lw, 0); rows.push(available(C.method, s)); C.R.add('weld', place + '-web', s, R); }
  put('shearYield', EL.grossShear({ A: n * T.lw * T.t, fy: st.fy }), R); put('shearRupture', EL.netShear({ A: n * T.lw * T.t, fu: st.fu }), R);
  // pushed over the whole depth: a short column with a strip of the web (J4.4, E6.2)
  if (P < 0 && T.full) {
    if (!T.pair) C.R.open('stiffColumn', place, 'E6.2', 'stiff-one'); else {
      const strip = (end < k.d ? 12 : 25) * k.tw, Ac = n * T.w * T.t + strip * k.tw, I = T.t * (2 * T.w + k.tw) ** 3 / 12 + (strip - T.t) * k.tw ** 3 / 12, h = T.long || k.d - 2 * k.tf;
      C.R.add('stiffColumn', place, EL.compression({ A: Ac, r: Math.sqrt(I / Ac), Lc: 0.75 * h, fy: Math.min(st.fy, web.fy) }), Math.abs(P));
    }
  }
  return { A: Math.min(...rows) };
}

/** What a column's doublers add: a thickness of the column's own steel, and the rows that say whether they and their welds can. */
export function doublers(C, D, sup) {
  const list = ['db1', 'db2'].map((k) => C.own(k)).filter(Boolean); if (!list.length) return null;
  const web = steel(C, sup.id, 'support'), st = steel(C, list[0].id, 'doubler'); if (!web || !st) return { t: 0, rows: () => {} };
  const k = sup.prof, td = list[0].prof.t, use = Math.min(1, st.fy / web.fy), t = list.length * td * use;
  return {
    t, plates: list,
    rows(V) {
      const w = list[0].prof.b, share = Math.max(0, V) * (td * use) / (k.tw + t), side = D.welds.find((q) => !q.hand && (q.a === list[0].id || q.b === list[0].id) && q.weld.whereKey !== 'stiff.weld.doubler-end' && q.weld.whereKey !== 'stiff.weld.doubler-stiffener');
      C.R.limit('doublerThin', 'doubler', 'G2-3', w / td, 1.1 * Math.sqrt(5.34 * E / st.fy), { inputs: [['h', w, 'mm'], ['t_w', td, 'mm'], ['F_y', st.fy, 'MPa']] });   // under it the plate yields in shear and does not buckle
      if (!side) C.R.open('weld', 'weld-doubler', 'J10.9', 'not-built'); else if (side.kind === 'cjp') C.say('cjp');
      else { const l = list[0].part.length; C.R.add('weld', 'weld-doubler', W.line({ length: l, w: side.size, n: 1, fexx: C.o.fexx }), share / k.d * l, { note: 'doubler-flow' }); }   // the shear along each side, as it is across the plate
    },
  };
}
