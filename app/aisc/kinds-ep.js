/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-ep.js — end plates that carry a moment and are not prequalified: a beam's on a column's flange, two that join two pieces end to end, and those of a miter.
 * AISC Design Guide 39 with ANSI/AISC 360-22 J2, J3, J4 and J10; the numbers are in ep-moment.js. No DOM. N, mm.
 *
 *   platePull(C, D, side) → what was read, or null      side { m (endOfMember), pl, g, F, M (world: what the member puts on the plate), sup (the column) | null, first }
 *       the plate, its bolts and welds at the flange that is pulled, and the column behind them. first: the bolts' shear is told once for two plates
 *
 * Everything is measured on the plate: where it leans against the member (a sloped beam, a miter) the pull and the shear are those square to it and along it (Eqs. 3-31 and
 * 3-32), and the member's depth and flanges are as long as they are cut on it (Eq. 3-33 and Fig. 3-15). A haunch under the pushed flange takes that flange's place.
 */
import { S, E, IN, YIELD, SHEAR, RUPTURE, available } from './strength.js';
import { TINY, steel, boltSteel, boltsInPlane, slipRow, weldSizes, add, sub, mul, dot, cross, norm, len } from './joints.js';
import { toWorld } from '../geom.js';
import { onFace } from './describe.js';
import { defineCheck, checkOf, endOfMember, forceOf, uses, groupOf, holesOf, weldsOf, faceOf, kOf, toEnd, concentrated, panel, beside, beamWeb, webForces } from './kinds.js';
import { stiffenersAt, carry, fits } from './stiffeners.js';
import { kindOf, plateYp, columnYc, teeOf, pryRow, snug, gammaR, outside, FLUSH } from './ep-moment.js';
import { pretension } from './bolts.js';
import * as FF from './flange-forces.js';
import * as EL from './elements.js';
import * as W from './weldgroup.js';
import { holeKind } from './bolts.js';

/** What the holes of a part take out along the line u of a row (the Manual's d'): a slot across takes its length. odd: they are not the standard holes of the guide's tests. */
const opening = (g, part, face, u) => { const hs = holesOf(g, part.id), d = onFace(part, face, u), L = Math.hypot(...d) || 1, odd = hs.some((h) => holeKind(g.d, h) !== 'std'); return { odd, d: Math.max(...hs.map((h) => { const a = (h.slot?.a || 0) * Math.PI / 180, run = h.slot?.run > 0 ? h.slot.run * Math.abs(Math.cos(a) * d[0] + Math.sin(a) * d[1]) / L : 0; return h.d + run + (odd ? IN / 16 : 0); })) }; };
const WEB_RUN = 6 * IN, near = (a, b, e = 0.6) => Math.abs(a - b) <= e;

/** The plate, the member's end on it and the rows of bolts, from the middle of the member toward the flange sg of its v axis. A text says why it is of no kind. */
export function readPlate(C, D, { m, pl, g }, sg) {
  const k = m.prof, f = pl.part.frame, n = dot(f.v, m.away) < 0 ? mul(f.v, -1) : f.v, cos = dot(n, m.away);
  if (cos < 0.5 || Math.abs(dot(n, m.u)) > 0.02) return 'ep-skew';
  const t = norm(sub(m.up, mul(n, dot(m.up, n)))), on = add(toWorld(f, pl.part.length / 2, 0, 0, pl.part.voff || 0), mul(n, pl.prof.t / 2)), p0 = m.on(0), mid = add(p0, mul(m.f.x, dot(sub(on, p0), n) / dot(m.f.x, n)));
  const v = (q) => dot(sub(q, mid), t) * sg, u = (q) => dot(sub(q, mid), m.u), d = k.d / cos, tf = k.tf / cos, half = d / 2, rows = new Map();
  for (const b of g.bolts) { const y = Math.round(v(b.at) * 10) / 10, key = [...rows.keys()].find((q) => near(q, y)) ?? y; rows.set(key, [...(rows.get(key) || []), b]); }
  const all = [...rows.entries()].sort((a, b) => b[0] - a[0]), us = [...new Set(g.bolts.map((b) => Math.round(Math.abs(u(b.at)) * 10) / 10))];
  if (all.some(([, l]) => l.length !== 2 || u(l[0].at) * u(l[1].at) > 0) || Math.max(...us) - Math.min(...us) > 0.6) return 'ep-rows';
  if (all.some(([y]) => Math.abs(y) > half - tf - g.d / 2 && Math.abs(y) < half + g.d / 2)) return 'ep-on-flange';
  // the flange that is pushed: the member's own, or a haunch's
  const hf = sg * dot(t, m.up) > 0 ? C.own('hfl') : null, foot = C.own('hfl') && !hf; if (foot) return 'ep-haunch-pulled';
  const slope = hf ? Math.abs(dot(hf.part.frame.x, n)) : 1, th = hf ? hf.prof.t / slope : tf, ends = [0, pl.part.length].map((x) => v(toWorld(f, x, 0, 0, pl.part.voff || 0))), hy = hf ? (() => { const x = hf.part.frame.x, o = toWorld(hf.part.frame, 0, 0, 0, hf.part.voff || 0); return v(add(o, mul(x, dot(sub(on, o), n) / dot(x, n)))); })() : -(half - tf / 2);
  const out = all.filter(([y]) => y > half), inner = all.filter(([y]) => y > 0 && y < half), pbOf = (a, b) => a[0] - b[0];
  let inn = inner.slice(0, 1); for (const r of inner.slice(1, 3)) { if (inn.length > 1 && !near(pbOf(inn[inn.length - 1], r), pbOf(inn[0], inn[1]), 1)) break; inn.push(r); }
  if (!inn.length) return 'ep-no-inner'; const st = [C.own('es1'), C.own('es2')].find((q) => q && v(toWorld(q.part.frame, q.part.length / 2, 0, 0, q.part.voff || 0)) > 0) || null;
  if (out.length === 2 && inn.length > 2) inn = inn.slice(0, 2);
  let kind = kindOf({ out: out.length, in: inn.length, stiff: !!st }); if (!kind) return 'ep-kind';
  const pbs = [...(out.length === 2 ? [pbOf(out[0], out[1])] : []), ...(inn.length > 1 ? [pbOf(inn[0], inn[1])] : [])]; if (pbs.length > 1 && !near(pbs[0], pbs[1], 1)) return 'ep-pitch';
  const list = [...out, ...inn], top = Math.max(...ends), bp = Math.min(pl.prof.b, k.bf + Math.max(pl.prof.t, IN)), gauge = 2 * us[0];
  const q = { kind, stiffened: st, rows: list, n, t, mid, sg, cos, d, tf, bf: k.bf, tw: k.tw, bp, g: gauge, pb: pbs[0] || 0, pfo: out.length ? out[out.length - 1][0] - half : 0, pfi: half - tf - inn[0][0], de: out.length ? top - out[0][0] : 0, ext: top - half, yT: half - tf / 2, yC: hy, hf, th, v, left: all.length > list.length, low: all.filter(([y]) => y < 0).flatMap(([, l]) => l), at: (y) => add(mid, mul(t, sg * y)) };
  if (kind === 'e13s' && q.de > Math.sqrt(bp * gauge) / 2) { q.kind = kind = 'e13'; q.spare = true; } else if (st && !kind.endsWith('s')) q.spare = true;   // a stiffener the tables do not have: what it adds is not counted
  q.arm = q.yT - q.yC; q.h = list.map(([y]) => y - q.yC); return q;
}

export function platePull(C, D, side) {
  const { R } = C, { m, pl, g, F, M, sup = null, first = true } = side, k = m.prof, st = steel(C, pl.id, 'plate'), bs = boltSteel(C, g), Mv = dot(M, cross(m.up, m.away)); C.used.add(g);
  if (k.kind !== 'I') return R.open('epPlate', 'plate', 'DG39 3.4', 'shape') && null;
  const sg = Mv >= 0 ? 1 : -1, q = readPlate(C, D, side, sg); if (typeof q === 'string') { R.open('epPlate', 'plate', 'DG39 3.4', q); return null; }
  const Mr = Math.abs(Mv), N = dot(F, q.n), tp = pl.prof.t, L = q.arm, extra = Math.max(0, N) * -q.yC, Meq = Mr + extra, T = Meq / L, Cf = (Mr + N * -q.yC) / L - N, push = Math.max(Cf, Mr / L), i2 = [['M_r', Mr, 'Nmm'], ['T_r', N, 'N'], ['d-t_{bf}', L, 'mm']];
  if (extra > Mr / 2) R.open('epPlate', 'plate', 'DG39 3-30', 'ep-axial');   // the guide's limit: with more pull all the bolts are pulled
  if (D.far.length) { R.rows.splice(0, R.rows.length, ...R.rows.filter((r) => !(r.why === 'problem' && D.far.includes(r.vars.text)))); C.say('ep-far'); }   // the rows at the two flanges are far from each other in every one of the guide's plates
  C.say('ep-kind-' + q.kind); if (q.left) C.say('ep-rows-left'); if (q.spare) C.say('ep-stiff-spare'); if (q.cos < 0.9999) C.say('ep-lean'); if (q.hf) C.say('ep-haunch');
  // sizes the method was tested with
  if (Math.min(q.pfi, ...(q.pfo ? [q.pfo] : [])) < g.d / 2 + 5) R.open('epPlate', 'plate', 'DG39 4.2.2', 'ep-tight');
  for (const [key, val, l, mx] of outside(q.kind, { ...q, bp: pl.prof.b }, g.d)) R.open('epRange', 'plate', FLUSH(q.kind) ? 'DG39 Table 5-1' : 'DG39 Table 5-9', 'ep-range-' + key, { mm: { v: val, l, ...(Number.isFinite(mx) ? { m: mx } : {}) } });
  if (st && st.fy > 55 * 6.8948 + 0.5) R.open('epRange', 'plate', 'DG39 3.7.2', 'ep-steel');
  if (g.d > 1.5 * IN + 0.2) R.open('epRange', 'bolts', 'DG39 4.1.3', 'ep-bolt');
  if (bs && bs.group !== '120' && bs.group !== '150') R.open('epRange', 'bolts', 'DG39 4.1.3', 'ep-bolt');
  R.limit('epGauge', 'bolts', 'DG39 4-1', q.g, k.bf, { unit: 'mm', inputs: [['g', q.g, 'mm'], ['b_{bf}', k.bf, 'mm']] });

  // the plate, by its yield lines (5-5), and the column's flange (3-42, 3-43)
  const dims = [['b_p', q.bp, 'mm'], ['g', q.g, 'mm'], ['p_{fi}', q.pfi, 'mm'], ...(q.pfo ? [['p_{fo}', q.pfo, 'mm']] : []), ...(q.pb ? [['p_b', q.pb, 'mm']] : []), ...(q.kind.endsWith('s') ? [['d_e', q.de, 'mm']] : []), ...q.h.map((x, i) => ['h_' + (i + 1), x, 'mm'])], hole = opening(g, pl.part, 'plate', m.u), holeC = sup && opening(g, sup.part, faceOf(g, sup.id), m.u), odd = hole.odd || !!holeC?.odd;
  let thick = false; const tee = [];
  if (st) {
    const Yp = plateYp(q.kind, q), s = S('DG39 5-5', gammaR(q.kind) * st.fy * tp * tp * Yp, ...YIELD, [['F_{yp}', st.fy, 'MPa'], ['t_p', tp, 'mm'], ['Y_p', Yp, 'mm'], ['\\gamma_r', gammaR(q.kind), ''], ...dims, ...(N > TINY ? i2 : [])]);
    R.add('epPlate', 'plate', s, Meq, { unit: 'Nmm' }); thick = !odd && available(C.method, s) >= 1.1 * Meq; if (!thick) tee.push({ place: 'plate', t: tp, fy: st.fy, dh: hole.d, of: (i) => teeOf(q.kind, i, { ...q, tw: k.tw }) });
  }
  const col = sup && columnFlange(C, D, { q, sup, g, T, L }); if (sup && !col) thick = false; if (col) { thick &&= col.thick; if (!col.thick || odd) tee.push({ ...col.tee, dh: holeC.d }); }
  if (odd) R.open('boltHoles', 'plate', 'DG39 5-5', 'ep-holes');   // the lines the plate bends along go past standard holes in the guide: with others the prying is always counted, with the real openings

  // the bolts: with a thick plate and flange the full tension of each (3-20), else what the prying of the worse of the two leaves (3-28)
  if (bs && (st || col)) {
    const Tb0 = pretension(bs.group, g.d), least = snug(bs.group, g.d), part = C.tight ? (C.tight === 1 ? least : 1) : C.o.slip ? 1 : least || 1, Tb = (Tb0 || 0) * part, Pt = bs.fnt * Math.PI * g.d * g.d / 4; C.say(part === 1 ? 'ep-pretension' : 'ep-snug', part === 1 ? {} : { p: Math.round(part * 1000) / 10 }); if (C.tight === 1 && !least) R.open('boltTension', 'bolts', 'J3.2', bs.group === '120' ? 'ep-snug-size' : 'snug-pull');
    if (thick) R.add('epBolts', 'bolts', S('DG39 3-20', Pt * 2 * q.h.reduce((s, h) => s + h, 0), ...RUPTURE, [['F_{nt}', bs.fnt, 'MPa'], ['d_b', g.d, 'mm'], ['P_t', Pt, 'N'], ...q.h.map((x, i) => ['h_' + (i + 1), x, 'mm'])]), Meq, { unit: 'Nmm', note: 'ep-thick' });
    else if (!Tb0) R.open('epBolts', 'bolts', 'DG39 3-27', 'pretension');
    else {
      let Mq = 0, over = null; const P = [];
      q.h.forEach((h, i) => { let least = Pt; for (const x of tee) { const o = x.of(i); if (!o) { least = Math.min(least, Tb); continue; } const r = pryRow({ ...o, t: x.t, fy: x.fy, d: g.d, fnt: bs.fnt, dh: x.dh, Tb }); if (!r) { least = 0; continue; } least = Math.min(least, r.Pq); if (!over || r.over > over.r.over) over = { r, x }; } P.push(least); Mq += 2 * least * h; });
      if (over) R.limit('epPryShear', over.x.place === 'plate' ? 'plate' : 'support-flange', 'DG39 3-23', over.r.F / (over.r.wn * over.x.t), over.x.fy / Math.sqrt(3), { unit: 'MPa', inputs: [["F'", over.r.F, 'N'], ["w'", over.r.wn, 'mm'], ['t', over.x.t, 'mm']] });
      R.add('epBolts', 'bolts', S('DG39 3-28', Mq, ...RUPTURE, [['P_t', Pt, 'N'], ['T_b', Tb, 'N'], ...P.map((x, i) => ['P_{q' + (i + 1) + '}', x, 'N']), ...q.h.map((x, i) => ['h_' + (i + 1), x, 'mm'])]), Meq, { unit: 'Nmm', note: 'ep-thin' });
    }
  }
  // the part over the flange, where no stiffener holds it: the share of the rows that are there
  const nOut = q.h.length ? q.rows.filter(([y]) => y > q.d / 2).length : 0, nIn = q.rows.length - nOut;
  if (st && nOut && !q.kind.endsWith('s')) {
    const share = T * nOut / q.rows.length, An = tp * (q.bp - 2 * (hole.d + (hole.odd ? 0 : IN / 16))); R.add('shearYield', 'plate-ext', EL.grossShear({ A: q.bp * tp, fy: st.fy }), share); R.add('shearRupture', 'plate-ext', EL.netShear({ A: An, fu: st.fu }), share);
  }
  // the bolts at the pushed side take the shear
  const slide = sub(F, mul(q.n, N));
  if (first && len(slide) > TINY) {
    if (!q.low.length) R.open('boltShear', 'bolts', 'DG39 3.4', 'ep-no-low');
    else { const c = mul(q.low.reduce((s, b) => add(s, b.at), [0, 0, 0]), 1 / q.low.length), part = { ...g, bolts: q.low, c, pts: q.low.map((b) => { const r = sub(b.at, c); return [dot(r, g.e1), dot(r, g.e2)]; }) }, r = boltsInPlane(C, part, { F: slide, P: c }, { from: new Set([pl.id]), at: (id) => (id === pl.id || !sup ? 'plate' : 'support') }); C.say('ep-shear-low'); if (r) slipRow(C, part, r, 0); }
  }
  memberWelds(C, D, { q, m, pl, T, slide, nIn });
  if (q.kind.endsWith('s')) plateStiffener(C, D, { q, m, pl });
  if (q.hf) haunch(C, D, { q, m, pl, push });
  if (sup) columnWeb(C, D, { q, m, sup, pl, T, push, L, col });
  return { q, T, push, N, slide };
}

/** The column's flange at the pulled flange: Appendix A, with the stiffeners the connection has there. */
function columnFlange(C, D, { q, sup, g, T, L }) {
  const { R } = C, k = sup.prof, st = steel(C, sup.id, 'support'); if (k.kind !== 'I') { R.open('epColFlange', 'support', 'DG39 3-43', 'shape'); return null; }
  if (faceOf(g, sup.id) === 'web') { R.open('support', 'support', 'DG39 3.7', 'ep-web'); return null; } if (!st) return null;
  const f = sup.part.frame, o = toWorld(f, 0, 0, 0, sup.part.voff || 0), across = g.bolts.map((b) => dot(sub(b.at, o), f.u)), mean = across.reduce((s, x) => s + x, 0) / across.length; if (Math.abs(mean) > 1) { R.open('epColFlange', 'support', 'DG39 3-43', 'ep-off'); return null; }
  const along = dot(f.x, q.t) * q.sg, s1 = dot(sub(q.at(q.rows[0][0]), o), f.x), top = along > 0 ? sup.part.length - s1 : s1, out = q.rows.filter(([y]) => y > q.d / 2).length, at = q.at(q.yT), T8 = stiffenersAt(C, { sup, at, lb: q.tf }), pair = T8 && T8.pair && fits('webYielding', T8, k), o0 = { g: q.g, out, h: q.h, c: q.pfo + q.tf + q.pfi, pb: q.pb, top };
  const strength = (bcf, more) => { const Yc = columnYc({ ...o0, bcf, ...more }); return { ...S('DG39 3-43', st.fy * k.tf * k.tf * Yc, ...YIELD, [['F_{yc}', st.fy, 'MPa'], ['t_{cf}', k.tf, 'mm'], ['Y_c', Yc, 'mm'], ['b_{cf}', bcf, 'mm'], ['g', q.g, 'mm'], ['c', o0.c, 'mm'], ['p_b', q.pb, 'mm'], ...(top < Math.sqrt(bcf * q.g) / 2 ? [['d_e', top, 'mm']] : []), ...q.h.map((x, i) => ['h_' + (i + 1), x, 'mm'])]), Yc }; };
  const plain = strength(k.bf, {}), need = T * L; let use = plain, stiff = null, bcf = k.bf;
  if (pair) {
    const mid = toWorld(T8.list[0].p.part.frame, T8.list[0].p.part.length / 2, 0, 0, T8.list[0].p.part.voff || 0), y = q.v(mid), pso = out ? q.rows[out - 1][0] - y - T8.t / 2 : 0, psi = y - T8.t / 2 - q.rows[out][0]; bcf = Math.min(k.bf, 2 * T8.w + k.tw + Math.max(k.tf, IN));
    if (psi > 0 && (!out || pso > 0)) { stiff = { pso, psi }; use = strength(bcf, { stiff: true, ...stiff }); const R0 = available(C.method, plain) / L; if (T > R0) carry(C, sup, T8, { P: T, R: T - R0, t: q.tf, wide: q.bf, end: toEnd(sup.part, at) }); }
  }
  R.add('epColFlange', 'support', use, need, { unit: 'Nmm', ...(stiff ? { note: 'stiffeners-add' } : {}) });
  // the tee of the flange: square to the web, or to a stiffener beside the bolt
  const s = Math.sqrt(bcf * q.g) / 2, side = (bcf - q.g) / 2, web = (q.g - k.tw) / 2, ys = q.rows.map(([y]) => y), end = Math.min(top, s);
  return { thick: available(C.method, use) >= 1.1 * need, tee: { place: 'support-flange', t: k.tf, fy: st.fy, of: (i) => {
    if (stiff && i === out) return { w: bcf / 2, b: Math.min(stiff.psi, web), most: Infinity }; if (stiff && out && i === out - 1) return { w: bcf / 2, b: Math.min(stiff.pso, web), most: Infinity };
    return { w: (i ? (ys[i - 1] - ys[i]) / 2 : end) + (i < ys.length - 1 ? (ys[i] - ys[i + 1]) / 2 : s), b: web, most: side };
  } } };
}

/** The column's web at both flange forces (3.7.6 and J10), its panel zone, and what its stiffeners and doublers have to take. */
function columnWeb(C, D, { q, m, sup, pl, T, push, L }) {
  const k = sup.prof, st = steel(C, sup.id, 'support'); if (!st || k.kind !== 'I' || D.info.face === 'web') return; const w = flangeWeld(D, m, pl, q.sg)?.kind === 'fillet' ? flangeWeld(D, m, pl, q.sg).size : 0, both = beside(D, D.conn, m, sup);
  for (const [P, y, tb, wide] of [[T, q.yT, q.tf, q.bf], [-push, q.yC, q.th, q.hf ? q.hf.prof.b : q.bf]]) {
    if (Math.abs(P) < TINY) continue; const at = q.at(y), end = toEnd(sup.part, at), lb = tb + 2 * w + 2 * pl.prof.t, kc = kOf(k), Ct = end < k.d ? 0.5 : 1, o = { fyw: st.fy, tw: k.tw, tf: k.tf, d: k.d, lb, end };
    const all = [['webYielding', S('DG39 3-46', st.fy * k.tw * (6 * Ct * kc + lb), ...SHEAR, [['F_{yc}', st.fy, 'MPa'], ['t_{cw}', k.tw, 'mm'], ['k_c', kc, 'mm'], ['l_b', lb, 'mm'], ['C_t', Ct, '']])]];
    if (P < 0) { all.push(['webCrippling', FF.webCrippling(o)]); if (both) all.push(['webBuckling', FF.webBuckling({ ...o, h: k.d - 2 * kc })]); }
    concentrated(C, sup, 'support', { P, lb: tb, at, wide, thick: tb, end, all });
  }
  if ((k.d - 2 * k.tf) / k.tw > 1.1 * Math.sqrt(5 * E / st.fy)) return C.R.open('panelZone', 'support', 'G2-1', 'panel-slender');   // it would buckle before it yields: J10.6 is not for it
  panel(C, D, { sup, m, most: Math.max(T, push) });
}

const flangeWeld = (D, m, pl, sg) => { const l = weldsOf(D, pl.id, m.p.id).filter((w) => !w.hand && !/endplate\.weld/.test(w.weld.whereKey || '')); return l.find((w) => w.weld.zone === sg) || l.find((w) => w.weld.allRound) || null; };
/** The member's flange and web to its plate (3.7.3): the flange's force or 0.60 of its yield, the web beside the pulled bolts, and the web for the shear. */
function memberWelds(C, D, { q, m, pl, T, slide, nIn }) {
  const { R } = C, k = m.prof, st = steel(C, m.p.id, 'beam-flange'), asd = C.method === 'ASD', l = weldsOf(D, pl.id, m.p.id).filter((w) => !w.hand), w = flangeWeld(D, m, pl, q.sg), web = l.find((x) => x.kind === 'fillet' && (x.weld.zone === 0 || x.weld.allRound)); if (!st) return;
  const Af = k.bf * k.tf, Ff = T / q.cos; C.say('ep-beam');
  if (!w) R.open('weld', 'weld-flange', 'J2-4', 'not-built');
  else if (w.kind === 'cjp') C.say('cjp');
  else {
    const need = Math.max(Math.min(Ff, st.fy * Af / (asd ? 1.5 : 1)), (asd ? 0.4 : 0.6) * st.fy * Af), full = 2 * k.bf - k.tw - 2 * (k.r || 0);
    if (w.kind === 'pjp') { if (!(w.size > 0)) R.open('weld', 'weld-flange', 'J2-4', 'weld-size'); else { R.add('weld', 'weld-flange', S('Table J2.5', 0.6 * C.o.fexx * w.size * k.bf, 0.8, 1.88, [['F_{EXX}', C.o.fexx, 'MPa'], ['E', w.size, 'mm'], ['l', k.bf, 'mm']]), need, { note: 'ep-weld' }); } }
    else if (!(w.size > 0)) R.open('weld', 'weld-flange', 'J2-4', 'weld-size'); else { weldSizes(C, { ...w, lines: [] }, 'weld-flange'); R.add('weld', 'weld-flange', W.line({ length: full, w: w.size, n: 1, fexx: C.o.fexx, angle: 90 }), need, { note: 'ep-weld' }); }
  }
  // the web beside the pulled bolts, no farther than 6 in. past the last row (3.7.3)
  const clear = q.d - 2 * q.tf, run = Math.min(clear, q.d / 2 - q.tf - q.rows[q.rows.length - 1][0] + WEB_RUN), Tw = T * nIn / q.rows.length, bw = steel(C, m.p.id, 'beam-web'), V = len(slide), left = Math.min(clear - run, q.d / 2 - q.tf); if (!bw) return;
  R.add('tensionYield', 'beam-web', EL.grossTension({ A: run * k.tw, fy: bw.fy }), Tw);
  if (!web || !(web.size > 0)) return R.open('weld', 'weld-web-pull', 'J2-4', web ? 'weld-size' : 'not-built');
  R.add('weld', 'weld-web-pull', W.line({ length: run, w: web.size, n: 2, fexx: C.o.fexx, angle: 90 }), Math.max(Tw, (asd ? 0.4 : 0.6) * bw.fy * k.tw * run), { note: 'ep-weld' });
  if (V > TINY) { if (left < 25) R.open('weld', 'weld-web-shear', 'DG39 3.7.3', 'ep-shallow'); else { R.add('weld', 'weld-web-shear', W.line({ length: left, w: web.size, n: 2, fexx: C.o.fexx }), V); R.add('baseShear', 'beam-web', EL.netShear({ A: left * k.tw, fu: bw.fu }), V); } }
}

/** The stiffener of the plate at the pulled flange: 3-36, 4-4 and its welds. */
function plateStiffener(C, D, { q, m, pl }) {
  const { R } = C, s = q.stiffened, st = steel(C, s.id, 'plate-stiffener'), by = steel(C, m.p.id, 'beam-web'), t = s.prof.t, h = s.prof.b; if (!st || !by) return;
  R.limit('stiffThick', 'plate-stiffener', 'DG39 3-36', t, m.prof.tw * by.fy / st.fy, { unit: 'mm', least: true, inputs: [['t_{bw}', m.prof.tw, 'mm']] });
  R.limit('stiffLong', 'plate-stiffener', 'DG39 4-4', s.part.length, h / Math.tan(Math.PI / 6) - 1, { unit: 'mm', least: true, inputs: [['h_{st}', h, 'mm']] });
  R.limit('stiffSlender', 'plate-stiffener', 'DG39 3-37', h / t, 0.56 * Math.sqrt(E / st.fy), { inputs: [['h_{st}', h, 'mm'], ['t_s', t, 'mm'], ['F_{ys}', st.fy, 'MPa']] });
  const PER = { note: 'per-100' }, asd = C.method === 'ASD';
  for (const [id, place, angle, need] of [[pl.id, 'stiff-plate', 90, asd ? 1 / 1.5 : 1], [m.p.id, 'stiff-flange', 0, asd ? 0.4 : 0.6]]) {
    const w = weldsOf(D, id, s.id).find((x) => !x.hand); if (!w) R.open('weld', place, 'J2-4', 'not-built'); else if (w.kind === 'cjp') C.say('cjp'); else R.add('weld', place, W.line({ length: 100, w: w.size, n: 2, fexx: C.o.fexx, angle }), need * st.fy * t * 100, PER);
  }
}

/** A haunch under the pushed flange: its flange takes the whole force from its tip to the plate, and leans on the beam's web at the tip. */
function haunch(C, D, { q, m, pl, push }) {
  const { R } = C, f = q.hf, st = steel(C, f.id, 'haunch-flange'), x = f.part.frame.x, c = Math.abs(dot(x, q.n)), P = push / c, sin = Math.sqrt(Math.max(0, 1 - dot(x, m.away) ** 2)), up = P * sin, A = f.prof.b * f.prof.t, web = C.own('hweb'); if (!st) return;
  R.add('compression', 'haunch-flange', S('J4-6', st.fy * A, ...YIELD, [['F_y', st.fy, 'MPa'], ['A_g', A, 'mm2']]), P);
  R.limit('haunchSlender', 'haunch-flange', 'Table B4.1a', f.prof.b / 2 / f.prof.t, 0.56 * Math.sqrt(E / st.fy), { inputs: [['b', f.prof.b / 2, 'mm'], ['t', f.prof.t, 'mm']] });
  for (const [id, place] of [[pl.id, 'weld-haunch-plate'], [m.p.id, 'weld-haunch-tip']]) { const w = weldsOf(D, id, f.id).find((y) => !y.hand && y.kind === 'fillet'); if (!w || !(w.size > 0)) R.open('weld', place, 'J2-4', 'not-built'); else R.add('weld', place, W.line({ length: Math.min(f.prof.b, m.prof.bf), w: w.size, n: 2, fexx: C.o.fexx, angle: 90 }), P); }
  if (web) { const hs = steel(C, web.id, 'haunch-web'), by = steel(C, m.p.id, 'beam-web'); if (hs && by) R.limit('haunchWeb', 'haunch-web', 'DG39 3-36', web.prof.t, m.prof.tw * by.fy / hs.fy, { unit: 'mm', least: true, inputs: [['t_{bw}', m.prof.tw, 'mm']] }); }
  // at the tip
  const ends = [0, f.part.length].map((s) => toWorld(f.part.frame, s, 0, 0, f.part.voff || 0)), tip = ends.sort((a, b) => dot(sub(b, a), m.away))[0]; webForces(C, m.p.id, 'haunch-tip', { P: -up, lb: f.prof.t / Math.max(0.1, sin), at: tip });
}

// ---------------------------------------------------------------------------------------------------------------- the kinds

const plainEnd = checkOf('endplate'), hasMoment = (C) => Math.abs(C.F.M) > 1000;
defineCheck('endplate', (C, D) => {
  const c = D.conn, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column), pl = C.own('plate'); if (!hasMoment(C) || !m || !sup || !pl || m.prof.kind !== 'I') return plainEnd(C, D);
  uses(C, ['V', 'N', 'M']); const g = groupOf(D, pl.id, c.column)[0]; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  platePull(C, D, { m, pl, g, ...forceOf(C, m), sup });
  if ((m.p.part.cuts || []).some((q) => q.kind === 'cope')) beamWeb(C, m, null, [0, 0, 0], m.on(m.away === m.f.x ? 0 : m.p.part.length), { lc: m.prof.d });
}, () => true);

// two pieces joined end to end by a plate on each (conn-splice.js, spWay 2): each plate against the other
const plainEnds = checkOf('splice', { params: { spWay: 2 } });
defineCheck('splice', (C, D) => {
  const c = D.conn, a = endOfMember(D, c.a, c.aEnd), ea = C.own('ea'), eb = C.own('eb'), pb = D.parts.get(c.b); if (!hasMoment(C) || !a || !ea || !eb || !pb || a.prof.kind !== 'I') return plainEnds(C, D);
  uses(C, ['V', 'N', 'M', 'H']); const g = groupOf(D, ea.id, eb.id)[0]; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  const b = endOfMember(D, c.b, dot(pb.part.frame.x, a.away) < 0 ? 'start' : 'end'); bothPlates(C, D, { a, b, ea, eb, g });
}, (c) => (c.params?.spWay || 0) === 2);
/** The plate of each piece with what its piece puts on it; the bolts between them once. */
function bothPlates(C, D, { a, b, ea, eb, g }) {
  const { F, M } = forceOf(C, a), one = platePull(C, D, { m: a, pl: ea, g, F, M }), two = platePull(C, D, { m: b, pl: eb, g, F: mul(F, -1), M: mul(M, -1), first: false });
  return [one, two];
}

/** A miter with end plates: each plate leans against its member (3.6), and is the diagonal of the corner: along it goes what two flange forces that meet at an angle leave. */
const plainMitre = checkOf('mitre');
defineCheck('mitre', (C, D) => {
  const c = D.conn, p = D.params, a = endOfMember(D, c.a, c.aEnd), b = endOfMember(D, c.b, c.bEnd), pa = C.own('pa'), pb = C.own('pb'); if (!a || !b || !pa || !pb) return plainMitre(C, D);
  uses(C, ['V', 'N', 'M']); const g = groupOf(D, pa.id, pb.id)[0]; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts'); if (p.mGap > 0.5) C.R.open('joint', 'joint', '', 'mitre-gap');
  if (!hasMoment(C)) { C.R.open('epPlate', 'plate', 'DG39 3.4', 'mitre-no-m'); C.used.add(g); return; }
  bothPlates(C, D, { a, b, ea: pa, eb: pb, g }).forEach((r, i) => {
    if (!r) return; const pl = [pa, pb][i], st = steel(C, pl.id, 'plate'), { q } = r, P = Math.max(r.T, r.push) * Math.sqrt(Math.max(0, 1 - q.cos * q.cos)) / q.cos; if (!st || P < TINY) return; C.say('mitre-diagonal');
    const A = q.bp * pl.prof.t, dh = Math.max(...holesOf(g, pl.id).map((h) => h.d)) + IN / 16; C.R.add('mitreDiagonal', 'plate', S('J4-1', st.fy * A, ...YIELD, [['F_y', st.fy, 'MPa'], ['A_g', A, 'mm2'], ['\\theta', Math.acos(q.cos) * 180 / Math.PI, '°']]), P);
    C.R.add('tensionRupture', 'plate', EL.netTension({ A: (q.bp - 2 * dh) * pl.prof.t, fu: st.fu }), P);
  });
}, (c) => !!(c.params?.plates ?? 1));
