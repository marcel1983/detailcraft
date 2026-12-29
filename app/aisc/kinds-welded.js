/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-welded.js — beam flanges welded to the column (conn-moment.js flangeJoin 1), to ANSI/AISC 360-22: the flanges, the web bolted to its plate, welded to the column or
 * filleted to the plate, and the column: at its flange J10, at its web the two plates between its flanges. No DOM. N, mm.
 *
 * The flanges take the moment and the pull, the web the shear at the column's face. At a column's web the plates pass a flange's force to the column's two flanges along
 * their edges; what their weld to the web could take is not counted.
 */
import { S, YIELD } from './strength.js';
import { TINY, steel, weldRows, add, sub, mul, dot, len } from './joints.js';
import { toWorld } from '../geom.js';
import { defineCheck, endOfMember, uses, weldsOf, webForces, panel, beside, shearTab, lineMiddle, tabSupport } from './kinds.js';
import * as EL from './elements.js';
import * as W from './weldgroup.js';

defineCheck('gusset', (C) => C.R.open('joint', 'joint', '', 'clevis'), (c) => c.params?.clevis === 1);   // a round bar in a bought clevis (conn-tierod.js; not imported: the kinds of connection are to load in the order of conn-all.js)

defineCheck('moment', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column); if (!m || !sup) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M']); C.say('fr-welded');
  const k = m.prof, st = steel(C, c.beam, 'beam-flange'), web = steel(C, c.beam, 'beam-web'), Af = k.bf * k.tf, seats = [C.own('cw1'), C.own('cw2')], seated = !!(seats[0] && seats[1]), V = Math.abs(C.F.V); let most = 0;
  const flanges = [1, -1].map((sg, i) => (seated ? weldsOf(D, c.beam, seats[i].id) : weldsOf(D, c.beam, c.column)).find((w) => w.kind === 'cjp' && !w.hand && w.weld.zone === sg));
  if (flanges.includes(undefined)) C.R.open('weld', 'weld-flange', 'J2-4', 'not-built'); else C.say('cjp');
  for (const [i, sg] of [1, -1].entries()) {
    const F = sg * C.F.M / (k.d - k.tf) + C.F.N / 2; if (Math.abs(F) < TINY) continue; most = Math.max(most, Math.abs(F));
    if (st) { C.R.add('tensionYield', 'beam-flange', EL.grossTension({ A: Af, fy: st.fy }), Math.abs(F)); if (F > 0) C.R.add('tensionRupture', 'beam-flange', EL.netTension({ A: Af, fu: st.fu }), F); }
    if (seated) { seatRows(C, D, { sup, pl: seats[i], F, k }); continue; }
    const f = sup.part.frame, z = add(m.on(m.away === m.f.x ? 0 : m.p.part.length), mul(m.up, sg * (k.d - k.tf) / 2)), at = add(toWorld(f, dot(sub(z, f.o), f.x), 0, 0, sup.part.voff || 0), mul(m.away, sup.prof.d / 2));
    webForces(C, c.column, 'support', { P: F, lb: k.tf, at, wide: k.bf, pair: true });
  }
  if (!seated) panel(C, D, { sup, m, most });
  else if (most > TINY) {   // the column's two flanges are the web of the bending across it
    const cs = steel(C, c.column, 'support'), q = sup.prof; if (cs && q.bf / q.tf > 1.1 * Math.sqrt(1.2 * 200000 / cs.fy)) C.R.open('flangePanel', 'support', 'G6-1', 'shape'); else if (cs) C.R.add('flangePanel', 'support', S('G6-1', 0.6 * cs.fy * 2 * q.bf * q.tf, ...YIELD, [['F_y', cs.fy, 'MPa'], ['b_f', q.bf, 'mm'], ['t_f', q.tf, 'mm']]), most);
    if (beside(D, c, m, sup)) C.R.open('flangePanel', 'support', 'G6-1', 'panel-other');
  }
  // what the two access holes leave of the web carries the shear
  const holes = (m.p.part.cuts || []).filter((q) => q.kind === 'access' && q.end === c.end), hw = k.d - 2 * k.tf - holes.reduce((s, q) => s + q.h, 0); if (holes.length !== 2) C.R.open('shearYield', 'beam-web', 'J4-3', 'not-built'); else if (web && V > TINY) C.R.add('shearYield', 'beam-web', EL.grossShear({ A: hw * k.tw, fy: web.fy }), V);
  if (V <= TINY && most > 0) { for (const g of D.groups) C.used.add(g); return; }
  if (!p.wWeb) return shearTab(C, D, { concentric: true });
  for (const g of D.groups) C.used.add(g); C.say('erection-bolts');
  const joined = weldsOf(D, c.beam, c.column).find((w) => w.kind === 'cjp' && w.weld.zone === 0);
  if (p.wWeb === 1 && joined) { if (web && holes.length === 2) C.R.add('shearRupture', 'beam-web', EL.netShear({ A: hw * k.tw, fu: web.fu }), V); return; }   // the weld is as strong as the web: the plate is its backing
  webPlate(C, D, { m, sup, V, web });
}, (c) => (c.params?.flangeJoin || 0) === 1);

/** The plate on the web, welded to the column and, on its three free sides, to the web: the shear is at the column's face, or at its web's. */
function webPlate(C, D, { m, sup, V, web }) {
  const c = D.conn, plate = C.own('plate'), w = plate && weldsOf(D, plate.id, c.column).find((x) => !x.hand && x.lines.length), own = plate && weldsOf(D, plate.id, c.beam).find((x) => !x.hand && x.kind === 'fillet'); if (!plate || !w || !own) return C.R.open('weld', plate ? 'weld-support' : 'plate', 'J2-4', 'not-built');
  const st = steel(C, plate.id, 'plate'), wc = lineMiddle(w.lines), F = mul(m.up, -C.F.V), H = plate.part.length, t = plate.prof.t, far = Math.max(...[0, H].flatMap((x) => [1, -1].map((s) => dot(sub(toWorld(plate.part.frame, x, s * plate.prof.b / 2, 0, 0), wc), m.away)))), end = Math.min(Math.abs(dot(sub(m.on(m.away === m.f.x ? 0 : m.p.part.length), wc), m.away)), far - 1);
  if (st) { C.R.add('shearYield', 'plate', EL.grossShear({ A: H * t, fy: st.fy }), V); C.R.add('shearRupture', 'plate', EL.netShear({ A: H * t, fu: st.fu }), V); }
  weldRows(C, w, 'weld-support', { F, P: wc }, m.away);
  const q = (s, z) => add(wc, add(mul(m.away, s), mul(m.up, z * H / 2))), lines = [[q(end, 1), q(far, 1)], [q(far, 1), q(far, -1)], [q(far, -1), q(end, -1)]], listed = lines.reduce((s, [a, b]) => s + len(sub(b, a)), 0);
  C.say('web-weld-turn');
  weldRows(C, { ...own, known: Math.abs(listed - own.weld.length) < Math.max(10, 0.05 * listed), sides: 1, lines }, 'weld-web', { F, P: wc }, m.u, { edge: t });
  if (web) C.R.add('baseShear', 'beam-web', EL.netShear({ A: H * m.prof.tw, fu: web.fu }), V);
  tabSupport(C, D, { sup, plate, w, m, F, P: wc, V, N: 0, R: 0 });
}

/** A plate between the column's flanges with a beam's flange on it. */
function seatRows(C, D, { sup, pl, F, k }) {
  const q = sup.prof, st = steel(C, pl.id, 'cont-plate'), cs = steel(C, sup.id, 'support'), P = Math.abs(F), place = 'cont-plate', clear = q.d - 2 * q.tf, b = Math.min(k.bf, clear), w = weldsOf(D, pl.id, sup.id).find((x) => !x.hand); C.say('seat-flanges'); if (!st) return;
  C.R.limit('stiffThick', place, 'J10.8(b)', pl.prof.t, k.tf / 2, { unit: 'mm', least: true, inputs: [['t_f', k.tf, 'mm']] });
  const A = b * pl.prof.t; C.R.add('tensionYield', place, EL.grossTension({ A, fy: st.fy }), P); if (F > 0) C.R.add('tensionRupture', place, EL.netTension({ A, fu: st.fu }), P);
  // the length of an edge on a flange of the column, from its outline
  const pts = pl.part.outline?.pts || [], h = pl.prof.b / 2, xs = pts.filter((x) => x[1] > h - 0.05).map((x) => x[0]), l = xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0; if (!w || w.kind !== 'fillet' || !(l > 0)) return C.R.open('weld', 'weld-cont', 'J2-4', w ? 'weld-lines' : 'not-built');
  const s = W.line({ length: l, w: w.size, n: 4, fexx: C.o.fexx }); C.R.add('weld', 'weld-cont', s, P);
  C.R.add('shearYield', place, EL.grossShear({ A: 2 * l * pl.prof.t, fy: st.fy }), P); C.R.add('shearRupture', place, EL.netShear({ A: 2 * l * pl.prof.t, fu: st.fu }), P);
  if (cs) C.R.add('baseShear', 'support', EL.netShear({ A: 2 * l * q.tf, fu: cs.fu }), P);
}
