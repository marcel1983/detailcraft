/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-column.js — the column at a prequalified connection: what the beam's flange does to it, its continuity plates, its panel zone and doublers, and the ratio of the
 * column's strength to the beam's. ANSI/AISC 341-22 E2 and E3, 358-22 6.7.2, 360-22 J10. No DOM. N, mm, MPa.
 *
 *   columnRows(C, d)      d: demand() of seismic-data.js
 *
 * The frame sways both ways, so each flange is pulled and pushed. The shear in the column is not taken off the panel zone's (safe side), and the shear strength is the one for a
 * frame analysed without the panel zones' own deformation (J10-9, J10-10).
 */
import { S, E, SHEAR } from './strength.js';
import { steel, dot, sub, mul, add } from './joints.js';
import { toWorld } from '../geom.js';
import { allParams, kindHas, kindAsk } from '../conn-kinds.js';
import { seismicOf } from '../conn-seismic.js';
import { expected, demand } from './seismic-data.js';
import { DUCTILE, PER, least, count } from './seismic-rows.js';
import { concentrated, toEnd, kOf } from './kinds.js';
import { stiffenersAt, doublers } from './stiffeners.js';
import { rowsOf, columnLines } from './seismic-ep.js';
import * as FF from './flange-forces.js';
import * as W from './weldgroup.js';

export function columnRows(C, d) {
  const { D, R } = C, { m, sup, kind, seis } = d, c = D.conn, b = m.prof, k = sup.prof, st = steel(C, c.column, 'support'); if (!st || D.info.face === 'web') return;
  const ep = !!{ '4e': 1, '4es': 1, '8es': 1 }[kind], pl = kind === 'bfp' ? C.own('top') : ep ? C.own('plate') : null, welded = !ep && kind !== 'bfp' && D.welds.some((w) => w.kind === 'cjp' && !w.hand && w.weld.zone === 0), tf = kind === 'bfp' && pl ? pl.prof.t : b.tf, arm = kind === 'bfp' ? b.d + tf : b.d - b.tf;
  const Pf = (welded ? 0.85 : 1) * d.Mf / arm, mid = m.on(m.away === m.f.x ? 0 : m.p.part.length), wide = kind === 'bfp' && pl ? pl.prof.b : b.bf, reinf = ep ? allParams(c).epReinf : 0, tp = ep && pl ? pl.prof.t : 0, lb = tf + reinf + 2 * tp;
  C.say('seis-column'); if (Pf > 0) C.say(welded ? 'seis-pf-web' : 'seis-pf');
  let plates = null, asked = false;
  for (const sg of [1, -1]) {
    const f = sup.part.frame, z = add(mid, mul(m.up, sg * arm / 2)), at = add(toWorld(f, dot(sub(z, f.o), f.x), 0, 0, sup.part.voff || 0), mul(m.away, k.d / 2)), end = toEnd(sup.part, at), T = stiffenersAt(C, { sup, at, lb: Math.max(lb, tf) }); plates ||= T;
    const o = { fyw: st.fy, fyf: st.fy, tw: k.tw, tf: k.tf, d: k.d, bf: k.bf, k: kOf(k), lb, end }, go = (P, all) => { if (all.some(([, s]) => Pf > s.phi * s.Rn)) asked = true; concentrated(C, sup, 'support', { P, lb: Math.max(lb, tf), at, wide, thick: tf, end, all }); };
    let bend = [];
    if (ep) { const q = rowsOf(C, d, sg); if (q) bend = flangeOf(C, d, { q, T, st, Pf, end, arm }); }
    else bend = [['flangeBending', FF.localBending({ ...o, b: wide })]];
    // 6.7-17 for an end plate: 6 k + l at the column web, one half of it near an end; it is J10-2 with the plate's own spread
    const near = end < k.d, yielding = ep ? S('358 6.7-17', (6 * (near ? 0.5 : 1) * kOf(k) + lb) * st.fy * k.tw, ...SHEAR, [['F_{yc}', st.fy, 'MPa'], ['t_{cw}', k.tw, 'mm'], ['k_c', kOf(k), 'mm'], ['l_b', lb, 'mm']]) : FF.webYielding(o);
    go(Pf, [...bend, ['webYielding', yielding]]); go(-Pf, [['webYielding', yielding], ['webCrippling', FF.webCrippling(o)]]);
  }
  const both = other(C, d); if (both.unknown) R.open('panelZone', 'support', '341 E3.6e', 'seis-other', { id: both.unknown });
  if (!ep) { const thin = k.tf < b.bf / 6; if (thin) asked = true; if (!plates) R.limit('colFlangeThin', 'support', '341 E3-7', k.tf, b.bf / 6, { unit: 'mm', least: true, inputs: [['b_{bf}', b.bf, 'mm']] }); }
  if (asked && !plates && !ep) count(C, 'continuity', '341 E3.6f.1', false);
  if (plates) continuity(C, d, plates, { two: !!both.d || !!both.unknown, t: Math.max(tf, both.d?.m.prof.tf || 0), wide: Math.max(wide, both.d?.m.prof.bf || 0), ep });
  panelRows(C, d, { st, arm, both }); if (seis.frame === 'smf') ratio(C, d, both); else if (!seis.frame) R.open('strongColumn', 'column', '341 E3-1', 'seis-frame');
}

/** 6.7.2 steps 1 and 2: the column's flange at the bolts. Gives the limit state the continuity plates are to help with. */
function flangeOf(C, d, { q, T, st, end, arm }) {
  const { R } = C, { sup, kind, m } = d, k = sup.prof, c = q.pfi + q.pfo + m.prof.tf, eight = kind === '8es', s = Math.sqrt(k.bf * q.g) / 2, one = { bcf: k.bf, g: q.g, c, pb: q.pb, h: q.h }, Y0 = columnLines(eight, one), Y1 = T?.pair ? columnLines(eight, { ...one, ts: T.t }) : null;
  const past = end - (q.ys[0] - (m.prof.d - m.prof.tf) / 2); if (past < s) R.open('colFlangeThick', 'support', '358 6.7-13', 'seis-col-end', { mm: { s } });
  const Y = Y1 || Y0; R.limit('colFlangeThick', 'support', '358 6.7-13', k.tf, Math.sqrt(1.11 * d.Mf / (DUCTILE[0] * st.fy * Y)), { unit: 'mm', least: true, inputs: [['M_f', d.Mf, 'Nmm'], ['F_{yc}', st.fy, 'MPa'], ['Y_c', Y, 'mm'], ['b_{cf}', k.bf, 'mm'], ['g', q.g, 'mm'], ['c', c, 'mm'], ['s', s, 'mm']] });
  return [['flangeBending', S('358 6.7-15', st.fy * Y0 * k.tf ** 2 / arm, ...DUCTILE, [['F_{yc}', st.fy, 'MPa'], ['Y_c', Y0, 'mm'], ['t_{cf}', k.tf, 'mm']])]];
}

/** 341-22 E3.6f.2: continuity plates that are there. */
function continuity(C, d, T, { two, t, wide, ep }) {
  const { R, D } = C, { sup } = d, k = sup.prof, st = T.st, e = st && expected(T.list[0].p.mat.name, 'plate'), id = T.list[0].id; if (!st) return;
  count(C, 'cont-pair', '341 E3.6f.2', T.pair && T.full); least(C, 'cont-wide', '341 E3.6f.2(a)', 2 * T.w + k.tw, Math.min(wide, k.bf) - 0.5); least(C, 'cont-t', '341 E3.6f.2(b)', T.t, (two ? 0.75 : 0.5) * t);
  if (e) R.limit('stiffSlender', 'stiffener', '341 E3-9', T.w / T.t, 0.56 * Math.sqrt(E / (e.ry * st.fy)), { inputs: [['b', T.w, 'mm'], ['t', T.t, 'mm'], ['F_y', st.fy, 'MPa'], ['R_y', e.ry, '']] }); else R.open('stiffSlender', 'stiffener', '341 E3-9', 'seis-ry', { grade: T.list[0].p.part.material || '' });
  const ws = D.welds.filter((w) => !w.hand && (w.a === id || w.b === id)), on = ws.find((w) => /to-flange|col-stiffener/.test(w.weld.whereKey || '')), web = ws.find((w) => /to-web|to-doubler|col-stiffener/.test(w.weld.whereKey || ''));
  if (on?.kind === 'cjp') C.say('cjp');
  else if (on && ep && T.t <= 10) { const s = W.line({ length: T.wf, w: on.size, n: 2, fexx: C.o.fexx, angle: 90 }); R.add('weld', 'cont-flange', { ...s, eq: '358 6.4(3), J2-4' }, st.fy * T.wf * T.t); }
  else if (on) least(C, 'cont-weld', '341 E3.6f.2(c)', on.size, 0.75 * T.t); else R.open('weld', 'cont-flange', '341 E3.6f.2(c)', 'not-built');
  if (!web) return R.open('weld', 'cont-web', '341 E3.6f.2(c)', 'not-built');
  // the least of what the plate's two edges on the flanges with a beam can pull, of its own shear at the web, and of the web's (or the doubler's) shear
  const own = C.own('db1') || C.own('db2'), doubler = /to-doubler/.test(web.weld.whereKey || '') && own, cs = steel(C, sup.id, 'support'), ds = doubler ? steel(C, own.id, 'doubler') : cs; if (!cs || !ds) return;
  const parts = [(two ? 2 : 1) * 0.9 * st.fy * T.wf * T.t, 0.6 * st.fy * T.lw * T.t, 0.6 * ds.fy * T.lw * (doubler ? own.prof.t : k.tw)], need = Math.min(...parts);
  if (web.kind !== 'fillet') return C.say('cjp'); const s = W.line({ length: T.lw, w: web.size, n: 2, fexx: C.o.fexx }); R.add('weld', 'cont-web', { ...s, eq: '341 E3.6f.2(c), J2-4' }, need);
}

/** The beam on the other face of the column at the same level: { d: its own demand } when it is one of these too, { unknown: its connection } when it may bring a moment nobody can tell, {} for none. */
function other(C, d) {
  const { D } = C, { m, sup } = d, c = D.conn, x = sup.part.frame.x, z0 = dot(m.on(0), x);
  for (const o of D.state.connections) {
    if (o.id === c.id || o.column !== c.column || !kindHas(o, 'beamEnd')) continue; const part = D.built.byId.get(o.beam); if (!part) continue;
    const way = mul(part.frame.x, o.end === 'end' ? -1 : 1), z = dot(toWorld(part.frame, o.end === 'end' ? part.length : 0, 0, 0, part.voff || 0), x); if (Math.abs(z - z0) > (m.prof.d + part.profile.depth) / 2 + 100 || Math.abs(dot(way, m.away)) < 0.3 || kindAsk(o, 'analysis', o) === 'pinned') continue;
    if (dot(way, m.away) > -0.999 || !seismicOf(o)) return { unknown: o.id }; const q = demand(D.state, o, D.built); return q && !q.why && Math.abs(z - z0) < 1 ? { d: q, id: o.id } : { unknown: o.id };
  }
  return {};
}

function panelRows(C, d, { st, arm, both }) {
  const { D, R } = C, { sup, m, seis } = d, k = sup.prof, imf = seis.frame === 'imf', db = doublers(C, D, sup), list = db?.plates || [];
  if (imf) { C.say('seis-imf-panel'); } else {
    const o = both.d, need = d.Mf / arm + (o ? o.Mf / (o.kind === 'bfp' ? o.m.prof.d + (o.D.parts.get(o.D.conn.id + '.top')?.prof.t || 0) : o.m.prof.d - o.m.prof.tf) : 0), Py = st.fy * k.area;
    const zone = (Pr) => { const z = FF.panelZone({ fy: st.fy, dc: k.d, tw: k.tw + (db?.t || 0), Py, Pr, method: 'LRFD' }); return { ...z, phi: 1, omega: 1.5, eq: '341 E3.6e, ' + z.eq, inputs: [...z.inputs, ...(db?.t ? [['t_{db}', db.t, 'mm']] : []), ...(o ? [['M_{f2}', o.Mf, 'Nmm']] : [])] }; };
    if (C.o.pr !== null) R.add('panelZone', 'support', zone(C.o.pr), need);
    else { const none = zone(0), full = zone(Py); if (need > none.Rn || need <= full.Rn) { if (need <= full.Rn) C.say('panel-full'); R.add('panelZone', 'support', need > none.Rn ? none : full, need); } else { R.add('panelZone', 'support', none, need); R.open('panelZone', 'support', '341 E3.6e', 'panel-axial'); } }
    db?.rows(need);
  }
  // E3-6: each one thick enough not to buckle on its own
  if (!seis.frame) return R.open('panelThin', 'support', '341 E3-6', 'seis-frame'); if (imf) return;
  const dz = m.prof.d - 2 * m.prof.tf, wz = k.d - 2 * k.tf, t = (dz + wz) / 90, lim = (place, v) => R.limit('panelThin', place, '341 E3-6', v, t, { unit: 'mm', least: true, inputs: [['d_z', dz, 'mm'], ['w_z', wz, 'mm']] }); lim('support', k.tw); for (const q of list) lim('doubler', q.prof.t);
  if (!list.length) return;
  const q = list[0], ds = steel(C, q.id, 'doubler'), deep = Math.max(m.prof.d, both.d?.m.prof.d || 0), stopped = !(allParams(D.conn).dblExt > 0); least(C, 'doubler-t', '341 E3.6e', q.prof.t, 6); if (!stopped) least(C, 'doubler-past', '341 E3.6e.3', (q.part.length - deep) / 2, 150);
  const ws = D.welds.filter((w) => !w.hand && (w.a === q.id || w.b === q.id)), side = ws.find((w) => /stiff\.weld\.doubler(-long|-side)?$/.test(w.weld.whereKey || ''));
  if (!side) R.open('weld', 'doubler-side', '341 E3.6e.3', 'not-built'); else if (side.kind === 'cjp') C.say('cjp'); else if (ds) { const s = W.line({ length: 100, w: side.size, n: 1, fexx: C.o.fexx }); R.add('weld', 'doubler-side', { ...s, eq: '341 E3.6e.3, J2-4' }, 0.6 * ds.fy * q.prof.t * 100, PER); }
  const ends = ws.find((w) => w.weld.whereKey === 'stiff.weld.doubler-stiffener'); if (stopped && ends && ds) { const s = W.line({ length: 100, w: ends.size, n: 1, fexx: C.o.fexx }); R.add('weld', 'doubler-ends', { ...s, eq: '341 E3.6e.3(b), J2-4' }, 0.75 * 0.6 * ds.fy * q.prof.t * 100, PER); } else if (stopped) R.open('weld', 'doubler-ends', '341 E3.6e.3(b)', 'not-built');
}

/** 341-22 E3.4a: the column stronger than the beams at the joint. */
function ratio(C, d, both) {
  const { R } = C, { cp, cy, sup, m } = d, k = sup.prof, eq = '341 E3-1'; if (both.unknown) return R.open('strongColumn', 'column', eq, 'seis-other', { id: both.unknown }); if (C.o.pr === null) return R.open('strongColumn', 'column', eq, 'seis-pr'); if (!cy.ok) return;
  const f = sup.part.frame, z = dot(sub(m.on(0), f.o), f.x), n = [z, sup.part.length - z].filter((l) => l > m.prof.d).length, Mbe = [d, both.d].filter(Boolean).reduce((s, q) => s + q.Mpr + q.Vh * (q.Sh + k.d / 2), 0), Mpc = n * cp.Zx * (cy.fy - C.o.pr / k.area), inputs = [['Z_c', cp.Zx, 'mm3'], ['F_{yc}', cy.fy, 'MPa'], ['P_r', C.o.pr, 'N'], ['A_g', k.area, 'mm2'], ['n_c', n, ''], ['\\Sigma M_{pc}', Mpc, 'Nmm'], ['\\Sigma M_{be}', Mbe, 'Nmm']];
  C.say(n === 2 ? 'seis-two-columns' : 'seis-one-column'); if (n === 1 && Mpc <= Mbe && C.o.pr < 0.3 * cy.fy * k.area) return R.open('strongColumn', 'column', eq, 'seis-top', { v: (Mpc / Mbe).toFixed(2) });
  R.limit('strongColumn', 'column', eq, Mpc / Mbe, 1, { least: true, inputs });
}
