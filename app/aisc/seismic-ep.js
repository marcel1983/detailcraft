/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-ep.js — bolted extended end plates of ANSI/AISC 358-22 Chapter 6: four bolts (4E), four with stiffeners (4ES), eight with stiffeners (8ES). Table 6.1, the detailing
 * of 6.6 and the design steps of 6.7.1; the column's flange (6.7.2 steps 1 and 2) is asked for by seismic-column.js. No DOM. N, mm, MPa.
 *
 *   endPlateRows(C, d)            the rows of the plate, its bolts, stiffeners and welds
 *   rowsOf(C, d, sg) → { h, pfo, pfi, pb, de, g, bolts, … } or null      the bolt rows at the flange sg (1 the top one) when it is the one pulled: h from the middle of the other flange,
 *                                 the outermost first; null when they are not as many, or not where, the kind has them
 *   plateLines(kind, q) → Yp      yield line parameter of the plate, Tables 6.2 to 6.4       columnLines(eight, q) → Yc    of the column's flange, Tables 6.5 and 6.6
 */
import { allParams } from '../conn-kinds.js';
import { S, E } from './strength.js';
import { steel, boltSteel, dot, sub, mul, add } from './joints.js';
import { toWorld } from '../geom.js';
import { TABLE61 } from './seismic-data.js';
import { DUCTILE, BRITTLE, PER, most, least, count } from './seismic-rows.js';
import { groupOf, holesOf, weldsOf } from './kinds.js';
import * as BO from './bolts.js';
import * as W from './weldgroup.js';

/** Yp: { bp, g, pfi, pfo, pb, de, h }. */
export function plateLines(kind, { bp, g, pfi, pfo, pb, de, h }) {
  const s = Math.sqrt(bp * g) / 2, i = Math.min(pfi, s), [h1, h2, h3, h4] = h;
  if (kind === '4e') return bp / 2 * (h2 * (1 / i + 1 / s) + h1 / pfo - 0.5) + 2 / g * h2 * (i + s);
  if (kind === '4es') return de <= s ? bp / 2 * (h2 * (1 / i + 1 / s) + h1 * (1 / pfo + 1 / (2 * de))) + 2 / g * (h2 * (i + s) + h1 * (de + pfo)) : bp / 2 * (h2 * (1 / i + 1 / s) + h1 * (1 / s + 1 / pfo)) + 2 / g * (h2 * (i + s) + h1 * (s + pfo));
  return de <= s ? bp / 2 * (h1 / (2 * de) + h2 / pfo + h3 / i + h4 / s) + 2 / g * (h1 * (de + 0.75 * pb) + h2 * (pfo + pb / 4) + h3 * (i + 0.75 * pb) + h4 * (s + pb / 4)) + g
    : bp / 2 * (h1 / s + h2 / pfo + h3 / i + h4 / s) + 2 / g * (h1 * (s + pb / 4) + h2 * (pfo + 0.75 * pb) + h3 * (i + pb / 4) + h4 * (s + 0.75 * pb)) + g;
}
/** Yc: { bcf, g, c (between the two rows beside the beam's flange), pb, h, ts (the continuity plate's thickness; none: the flange has none) }. */
export function columnLines(eight, { bcf, g, c, pb, h, ts = 0 }) {
  const s = Math.sqrt(bcf * g) / 2, p = Math.min(s, (c - ts) / 2), [h1, h2, h3, h4] = h;
  if (!eight) return ts ? bcf / 2 * (h2 * (1 / s + 1 / p) + h1 * (1 / s + 1 / p)) + 2 / g * (h2 * (s + p) + h1 * (s + p)) : bcf / 2 * (h2 / s + h1 / s) + 2 / g * (h2 * (s + 0.75 * c) + h1 * (s + c / 4) + c * c / 2) + g / 2;
  return ts ? bcf / 2 * (h1 / s + h2 / p + h3 / p + h4 / s) + 2 / g * (h1 * (s + pb / 4) + h2 * (p + 0.75 * pb) + h3 * (p + pb / 4) + h4 * (s + 0.75 * pb) + pb * pb) + g
    : bcf / 2 * (h1 / s + h4 / s) + 2 / g * (h1 * (pb + c / 2 + s) + h2 * (pb / 2 + c / 4) + h3 * (pb / 2 + c / 2) + h4 * s) + g / 2;
}

export function rowsOf(C, d, sg) {
  const { D } = C, { m, kind } = d, pl = C.own('plate'), g = pl && groupOf(D, pl.id, D.conn.column)[0], b = m.prof, eight = kind === '8es'; if (!g) return null;
  const mid = m.on(m.away === m.f.x ? 0 : m.p.part.length), v = (q) => dot(sub(q, mid), m.up) * sg, u = (q) => dot(sub(q, mid), m.u), rows = new Map();   // up from the beam's line toward this flange
  for (const q of g.bolts) { const k = Math.round(v(q.at) * 10) / 10; rows.set(k, [...(rows.get(k) || []), q]); }
  const own = [...rows.entries()].filter(([y]) => y > 0).sort((a, z) => z[0] - a[0]), ys = own.map(([y]) => y), face = b.d / 2, half = eight ? 2 : 1;
  const L = pl.part.length, ends = [0, L].map((x) => v(toWorld(pl.part.frame, x, 0, 0, pl.part.voff || 0))), top = Math.max(...ends);
  if (ys.length !== 2 * half || ys.slice(0, half).some((y) => y < face) || ys.slice(half).some((y) => y > face - b.tf) || own.some(([, l]) => l.length !== 2)) return null;
  const gs = own.map(([, l]) => Math.abs(u(l[0].at) - u(l[1].at))), off = Math.max(...own.map(([, l]) => Math.abs(u(l[0].at) + u(l[1].at)) / 2)); if (Math.max(...gs) - Math.min(...gs) > 0.5 || off > 0.5) return null;
  const pbs = eight ? [ys[0] - ys[1], ys[2] - ys[3]] : [0]; if (Math.abs(pbs[0] - pbs.at(-1)) > 0.5) return null;
  return { pl, g: gs[0], group: g, ys, h: ys.map((y) => y + (b.d - b.tf) / 2), pfo: ys[half - 1] - face, pfi: face - b.tf - ys[half], pb: pbs[0], de: top - ys[0], out: top - face, bolts: own.flatMap(([, l]) => l), at: add(mid, mul(m.up, sg * (b.d - b.tf) / 2)), sg };
}

export function endPlateRows(C, d) {
  const { D, R } = C, { kind, m, by, sup } = d, c = D.conn, p = allParams(D.conn), b = m.prof, pl = C.own('plate'), L = TABLE61[kind], T = '358 Table 6.1', stiff = kind !== '4e';
  if (!pl) return R.open('joint', 'joint', '', 'not-built'); if (p.haunchD > 0) R.open('joint', 'joint', '', 'haunch');
  const st = steel(C, pl.id, 'plate'), tp = pl.prof.t, bp = pl.prof.b, inTable = (dim, v) => { const [hi, lo] = L[dim.startsWith('pf') ? 'pf' : dim]; most(C, dim, T, v, hi); least(C, dim, T, v, lo); };
  for (const [dim, v] of [['tbf', b.tf], ['bbf', b.bf], ['d', b.d], ['tp', tp], ['bp', bp]]) inTable(dim, v);
  least(C, 'bp-beam', '358 6.6.3', bp, b.bf); const holes = groupOf(D, pl.id, c.column)[0]; if (!holes) return R.open('epBolt', 'bolts', '358 6.7-3', 'no-bolts'); C.used.add(holes);
  const grade = holes.grade || '', db = holes.d; count(C, 'bolt-grade', '358 4.1', /A325|A490|F1852|F2280/i.test(grade)); C.say('seis-pretension');
  // welds: groove welds of the flanges without a bar, a fillet inside each; no access holes; the web's (6.6.6)
  const on = weldsOf(D, pl.id, c.beam).filter((w) => !w.hand), cjp = on.filter((w) => w.kind === 'cjp' && w.weld.zone); C.say('cjp');
  count(C, 'flange-welds', '358 6.6.6', cjp.length, 2); if (cjp.length) count(C, 'no-bar', '358 6.6.6', !cjp.some((w) => w.weld.groove?.bar)); count(C, 'no-holes', '358 6.6.6', !(m.p.part.cuts || []).some((q) => q.kind === 'access' && q.end === c.end)); least(C, 'reinf', '358 6.6.6', Math.min(...[1, -1].map((sg) => on.find((w) => w.weld.whereKey === 'endplate.weld.reinf' && w.weld.zone === sg)?.size || 0)), 8);
  const ww = on.find((w) => w.kind === 'fillet' && w.weld.whereKey !== 'endplate.weld.reinf' && w.weld.whereKey !== 'endplate.weld.stiff-flange'); if (!ww) R.open('weld', 'weld-web', '358 6.6.6', 'not-built'); else { const s = W.line({ length: 1, w: ww.size, n: 2, fexx: C.o.fexx, angle: 90 }), k = 100; R.add('weld', 'weld-web', { ...s, Rn: s.Rn * k, eq: '358 6.6.6, J2-4' }, by.fy * b.tw * k, PER); }
  if (stiff) stiffenerRows(C, d, { pl, st });
  for (const sg of [1, -1]) {
    const q = rowsOf(C, d, sg); if (!q) { R.open('epBolt', 'bolts', T, 'seis-rows'); continue; }
    inTable('g', q.g); inTable('pfi', q.pfi); inTable('pfo', q.pfo); if (kind === '8es') { inTable('pb', q.pb); least(C, 'pb', '358 6.6.2', q.pb, 8 / 3 * db); }
    most(C, 'g-beam', '358 6.6.1', q.g, b.bf); for (const [dim, v] of [['pfi', q.pfi], ['pfo', q.pfo]]) least(C, dim, '358 6.6.2', v, db + (db <= 25.4 ? 12.7 : 19.05) - 0.3);
    const bs = boltSteel(C, holes), sum = q.h.reduce((s, x) => s + x, 0), Ffu = d.Mf / (b.d - b.tf), bpe = Math.min(bp, b.bf + 25.4);
    if (bs) { const need = Math.sqrt(2 * d.Mf / (Math.PI * BRITTLE[0] * bs.fnt * sum)); R.limit('epBolt', 'bolts', kind === '8es' ? '358 6.7-4' : '358 6.7-3', db, need, { unit: 'mm', least: true, inputs: [['M_f', d.Mf, 'Nmm'], ['F_{nt}', bs.fnt, 'MPa'], ...q.h.map((x, i) => ['h_' + (i + 1), x, 'mm'])] }); }
    if (st) {
      const Yp = plateLines(kind, { ...q, bp: bpe }); R.limit('epThick', 'plate', '358 6.7-5', tp, Math.sqrt(1.11 * d.Mf / (DUCTILE[0] * st.fy * Yp)), { unit: 'mm', least: true, inputs: [['M_f', d.Mf, 'Nmm'], ['F_{yp}', st.fy, 'MPa'], ['Y_p', Yp, 'mm'], ['b_p', bpe, 'mm'], ['g', q.g, 'mm'], ['p_{fi}', q.pfi, 'mm'], ['p_{fo}', q.pfo, 'mm'], ['d_e', q.de, 'mm']] });
      if (kind === '4e') { const An = tp * (bpe - 2 * Math.max(...holesOf(holes, pl.id).map((h) => h.d + 1.6))); R.add('shearYield', 'plate-ext', S('358 6.7-7', 0.6 * st.fy * bpe * tp, ...DUCTILE, [['F_{yp}', st.fy, 'MPa'], ['b_p', bpe, 'mm'], ['t_p', tp, 'mm'], ['F_{fu}', Ffu, 'N']]), Ffu / 2); R.add('shearRupture', 'plate-ext', S('358 6.7-8', 0.6 * st.fu * An, ...BRITTLE, [['F_{up}', st.fu, 'MPa'], ['A_n', An, 'mm2'], ['F_{fu}', Ffu, 'N']]), Ffu / 2); }
    }
    // the bolts at the pushed flange take the shear
    const nb = q.bolts.length, Ab = BO.area(db); if (bs) R.add('boltShear', 'bolts', S('358 6.7-11', nb * bs.fnv * Ab, ...BRITTLE, [['n_b', nb, ''], ['F_{nv}', bs.fnv, 'MPa'], ['A_b', Ab, 'mm2']]), d.Vu);
    const ys = [...new Set(holes.bolts.map((x) => Math.round(dot(sub(x.at, m.on(0)), m.up) * sg * 10) / 10))].sort((x, z) => x - z), f = sup.part.frame, along = dot(f.x, m.up) * sg, colAt = (x) => { const s = dot(sub(x, toWorld(f, 0, 0, 0, sup.part.voff || 0)), f.x); return along > 0 ? [s, sup.part.length - s] : [sup.part.length - s, s]; };
    for (const [id, place, t] of [[pl.id, 'plate', tp], [c.column, 'support', sup.prof.tf]]) {
      const mat = steel(C, id, place); if (!mat) continue; let worst = null;
      for (const way of [1, -1]) {
        let sum2 = 0, lcs = []; for (const x of q.bolts) { const h = x.plies.find((z) => z.id === id)?.h; if (!h) continue; const y = Math.round(dot(sub(x.at, m.on(0)), m.up) * sg * 10) / 10, i = ys.indexOf(y), nxt = ys[i + way], edge = id === pl.id ? (way > 0 ? q.out + b.d / 2 - y : Infinity) : colAt(x.at)[way > 0 ? 1 : 0], lc = nxt !== undefined ? Math.abs(nxt - y) - h.d : edge - h.d / 2; lcs.push(lc); sum2 += Math.min(1.2 * lc, 2.4 * db) * t * mat.fu; }
        if (!worst || sum2 < worst.Rn) worst = { Rn: sum2, lc: Math.min(...lcs) };
      }
      R.add('boltBearing', place, S('358 6.7-12', worst.Rn, ...BRITTLE, [['n_b', nb, ''], ['F_u', mat.fu, 'MPa'], ['t', t, 'mm'], ['d_b', db, 'mm'], ['l_{c,min}', worst.lc, 'mm']]), d.Vu);
    }
  }
}

/** The stiffeners over the flanges: 6.6.4, 6.7-9, 6.7-10 and their weld to the plate. */
function stiffenerRows(C, d, { pl }) {
  const { D, R } = C, { m, by } = d, b = m.prof, list = ['es1', 'es2'].map((k) => C.own(k)).filter(Boolean); count(C, 'plate-stiffeners', '358 6.6.4', list.length, 2);
  for (const q of list) {
    const st = steel(C, q.id, 'plate-stiffener'), hst = q.prof.b, t = q.prof.t; if (!st) continue; least(C, 'lst', '358 6.6-1', q.part.length, hst / Math.tan(Math.PI / 6)); least(C, 'ts', '358 6.7-9', t, b.tw * by.fy / st.fy);
    R.limit('stiffSlender', 'plate-stiffener', '358 6.7-10', hst / t, 0.56 * Math.sqrt(E / st.fy), { inputs: [['h_{st}', hst, 'mm'], ['t_s', t, 'mm'], ['F_{ys}', st.fy, 'MPa']] });
    const w = weldsOf(D, pl.id, q.id).find((x) => !x.hand), wf = weldsOf(D, D.conn.beam, q.id).find((x) => !x.hand);
    if (w?.kind === 'cjp') C.say('cjp'); else if (t > 10 + 0.05) count(C, 'stiff-cjp', '358 6.6.6(6)', false); else if (w) { const s = W.line({ length: 100, w: w.size, n: 2, fexx: C.o.fexx, angle: 90 }); R.add('weld', 'stiff-plate', { ...s, eq: '358 6.6.6(6), J2-4' }, st.fy * t * 100, PER); } else R.open('weld', 'stiff-plate', '358 6.6.6(6)', 'not-built');
    if (wf?.kind === 'fillet') { const s = W.line({ length: 100, w: wf.size, n: 2, fexx: C.o.fexx }); R.add('weld', 'stiff-flange', { ...s, eq: '358 6.7.1, J2-4' }, 0.6 * st.fy * t * 100, PER); } else if (!wf) R.open('weld', 'stiff-flange', '358 6.7.1', 'not-built');
  }
}
