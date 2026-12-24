/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic.js — a moment connection that says it is one of the prequalified ones of ANSI/AISC 358-22 (conn-seismic.js): is it inside that chapter's limits, and do its design
 * steps hold? No DOM. N, mm, MPa.
 *
 *   seismicCheck(state, conn, built, D) → { rows, assume } or null (it names none)      rows as those of strength.js, each with seis: true
 *
 * No load case is needed: the forces are those of the beam's own hinge at its expected strength (358-22 2.4), so the rows have the resistance factors of 358-22 2.4.1 whichever
 * method the connection is checked with. What the engineer has to say is asked (c.design.seis: frame, lc, vg, slab, lb; and pr); without it a row says "not checked".
 * Here: the limits and the hinge. seismic-beam.js: reduced section, welded flanges and web, bolted flange plates; seismic-ep.js: end plates; seismic-column.js: the column. Every report asks for the engineer of record's review.
 */
import { allParams } from '../conn-kinds.js';
import { S, E } from './strength.js';
import { context, boltFit } from './joints.js';
import { describe } from './describe.js';
import { seismicOf } from '../conn-seismic.js';
import { LIMITS, wide, expected, demand } from './seismic-data.js';
import { kOf } from './kinds.js';
import { DUCTILE, most, least, count } from './seismic-rows.js';
import { tightened, holeRulesSeismic } from './holes.js';
import { weldedRows, plateRows } from './seismic-beam.js';
import { endPlateRows } from './seismic-ep.js';
import { columnRows } from './seismic-column.js';

export function seismicCheck(state, conn, built, D = null) {
  const kind = seismicOf(conn); if (!kind) return null; D ||= describe(state, conn, built);
  const C = context(D, { method: 'LRFD' }), d = demand(state, conn, built, D), R = C.R; for (const k of ['method', 'thread', 'fexx', 'deform']) C.assume.delete(k);
  tightened(C); C.say('seis-how'); C.say('seis-shop'); for (const text of D.bad) R.open('joint', 'joint', '', 'problem', { text });
  if (d.why === 'not-built' || ![...D.parts.values()].some((p) => p.own)) R.open('joint', 'joint', '', 'not-built');
  else {
    limits(C, d); if (d.why) R.open('seisForces', 'joint', '358 2.4', d.why, { grade: d.m.p.part.material || '' });
    else {
      if (d.Vg === null) R.open('seisForces', 'gravity', '358 2.4.4', 'seis-vg'); if (d.lcFrom === 'model') C.say('seis-lc-model', { mm: { l: d.lc } }); if (d.bothEnds) C.say('seis-both-ends');
      if (!D.design.thread) C.say('thread'); if (!(D.design.fexx > 0)) C.say('fexx');
      hingeRows(C, d); if (kind === 'bfp') plateRows(C, d); else if (kind === 'rbs' || kind === 'wufw') weldedRows(C, d); else endPlateRows(C, d);
      columnRows(C, d);
      if (D.welds.some((w) => w.hand)) R.open('weld', 'weld-hand', 'J2-4', 'hand-weld');
    }
  }
  boltFit(C, D); holeRulesSeismic(C, D);
  return { rows: worstOf(R.rows).map((r) => ({ ...r, seis: true })), assume: [...C.assume] };
}

/** The same limit state at the same place, from the other flange or the other way of the sway: the worse one. */
function worstOf(rows) {
  const out = [], at = new Map();
  for (const r of rows) { const k = r.status === 'not-checked' ? null : r.id + '|' + r.place + '|' + (r.least ? 'least' : ''), i = k === null ? undefined : at.get(k); if (i === undefined) { if (k) at.set(k, out.length); out.push(r); } else if (r.ratio > out[i].ratio) out[i] = r; }
  return out;
}

/** 358-22 x.3 and 341-22 D1.1, D1.2, A3.1: the beam and the column. */
function limits(C, d) {
  const { kind, seis, m, sup } = d, L = LIMITS[kind], R = C.R, b = m.prof, k = sup.prof, smf = seis.frame === 'smf', W1 = wide(b.name), W2 = wide(k.name), by = m.p.mat, cy = sup.mat, eb = by.ok ? expected(by.name, 'shape') : null, ec = cy.ok ? expected(cy.name, 'shape') : null;
  if (!seis.frame) R.open('seisFrame', 'joint', '341 E2, E3', 'seis-frame');
  if (!W1) R.open('joint', 'beam', L.at, 'seis-rolled'); else { if (L.nominal) most(C, 'nominal', L.at + '.1(2)', W1.nominal, L.nominal, ''); if (L.weight) most(C, 'weight', L.at + '.1(3)', W1.lb * 1.48816, L.weight, 'kg/m'); }
  if (L.tbf) most(C, 'tbf', L.at + '.1(4)', b.tf, L.tbf);
  if (seis.frame && d.lc > 0) least(C, 'span', L.at + '.1(5)', d.lc / b.d, L.span[smf ? 0 : 1], '');
  if (!W2) R.open('joint', 'column', L.at, 'seis-rolled'); else if (L.bare && seis.slab === undefined && W2.nominal > L.bare) R.open('preqMax', 'dim-column', L.at + '.2(3)', 'seis-slab'); else most(C, 'column', L.at + '.2(3)', W2.nominal, L.bare && seis.slab !== true ? L.bare : L.column, '');
  if (C.D.info.face === 'web') count(C, 'column-flange', L.at + '.2(2)', 0);
  if (by.ok) R.limit('seisSteel', 'beam', '341 A3.1', by.fy, 50 * 6.894757293168 + 0.5, { unit: 'MPa' });
  if (!by.ok || !eb) R.open('ductFlange', 'beam', '341 Table D1.1b', 'seis-ry', { grade: m.p.part.material || '' }); if (!cy.ok || !ec) R.open('ductFlange', 'column', '341 Table D1.1b', 'seis-ry', { grade: sup.part.material || '' });
  if (seis.frame) {
    const slim = (f, e) => Math.sqrt(E / (e.ry * f)), p = allParams(C.D.conn), out = kind === 'rbs' ? b.bf - 2 * endOfThirds(p) : b.bf, h = (q) => (q.d - 2 * kOf(q)) / q.tw;
    // a web with a pull or push: Ca = Pr / (Ry Fy Ag), LRFD
    const web = (Ca, s) => (smf ? 2.5 : 5.4) * Math.max(0, 1 - Ca) ** 2.3 * s, inF = (q, f, e, bf = q.bf) => [['b_f', bf, 'mm'], ['t_f', q.tf, 'mm'], ['F_y', f, 'MPa'], ['R_y', e.ry, '']], inW = (q, f, e, Ca) => [['h', q.d - 2 * kOf(q), 'mm'], ['t_w', q.tw, 'mm'], ['F_y', f, 'MPa'], ['R_y', e.ry, ''], ['C_a', Ca, '']];
    if (eb) { const s = slim(by.fy, eb); C.say('seis-beam-axial'); R.limit('ductFlange', 'beam', '341 Table D1.1b', out / 2 / b.tf, (smf ? 0.3 : 0.38) * s, { inputs: inF(b, by.fy, eb, out) }); R.limit('ductWeb', 'beam', '341 Table D1.1b', h(b), web(0, s), { inputs: inW(b, by.fy, eb, 0) }); }
    if (ec) { const s = slim(cy.fy, ec); R.limit('ductFlange', 'column', '341 Table D1.1b', k.bf / 2 / k.tf, (smf ? 0.3 : 0.38) * s, { inputs: inF(k, cy.fy, ec) }); if (C.o.pr === null) R.open('ductWeb', 'column', '341 Table D1.1b', 'seis-pr'); else { const Ca = C.o.pr / (ec.ry * cy.fy * k.area); R.limit('ductWeb', 'column', '341 Table D1.1b', h(k), web(Ca, s), { inputs: inW(k, cy.fy, ec, Ca) }); } }
    if (eb && d.bp) { const l = (smf ? 0.086 : 0.17) * d.bp.ry * E / (eb.ry * by.fy); if (seis.lb > 0) R.limit('seisBrace', 'beam', smf ? '341 D1.2b' : '341 D1.2a', seis.lb, l, { unit: 'mm', inputs: [['r_y', d.bp.ry, 'mm'], ['F_y', by.fy, 'MPa'], ['R_y', eb.ry, '']] }); else R.open('seisBrace', 'beam', smf ? '341 D1.2b' : '341 D1.2a', 'seis-lb', { mm: { l } }); }
  }
  slabRows(C, d, { L, W1, smf });
  if (seis.slab === true && kind !== 'rbs' || seis.slab === true && W1 && W1.nominal <= 36 && W1.lb <= 302 && W2 && W2.nominal <= 36) C.say('seis-slab'); else R.open('seisBraceNear', 'beam', L.at + '.1(7)', 'seis-brace');
}
/** A concrete slab beside an end plate (358-22 6.2) or, in a special frame, beside flange plates (7.2): how deep the beam, where the studs begin, and what the model cannot say. */
function slabRows(C, { kind, seis, m }, { W1, smf }) {
  const R = C.R, ep = kind !== 'bfp' && kind !== 'rbs' && kind !== 'wufw'; if (!ep && !(kind === 'bfp' && smf)) return;
  if (ep && W1) { if (seis.slab === true) least(C, 'slab-depth', '358 6.2(1)', W1.nominal, 24, ''); else if (seis.slab === undefined && W1.nominal < 24) R.open('preqMin', 'dim-slab-depth', '358 6.2(1)', 'seis-slab-ep'); }
  if (seis.slab !== true) return;
  const studs = ep ? C.D.built?.studs?.get(m.p.part.id)?.at : null, face = m.away === m.f.x ? 0 : m.p.part.length, past = 1.5 * m.prof.d;
  if (studs?.length) least(C, 'slab-studs', '358 6.2(2)', Math.min(...studs.map((q) => Math.abs(q.x - face))) + C.D.conn.params.tp, past);
  R.open('seisSlabGap', 'joint', ep ? '358 6.2(3), 2.3.4' : '358 7.2, 2.3.4', ep ? 'seis-slab-gap-ep' : 'seis-slab-gap', { mm: { l: past } });
}
/** How much a radius cut takes off each tip at the ends of its middle two thirds. */
function endOfThirds({ rbsB: b, rbsC: c }) { if (!(c > 0)) return 0; const Rr = (4 * c * c + b * b) / (8 * c); return Math.sqrt(Rr * Rr - (b / 3) ** 2) - (Rr - c); }

/** The beam at its hinge and at the column: 358-22 2.4, 2.5. */
function hingeRows(C, d) {
  const { m, kind } = d, b = m.prof, fy = d.by.fy, h = (b.d - 2 * kOf(b)) / b.tw, r = Math.sqrt(E / fy), inputs = [['C_{pr}', d.Cpr, ''], ['R_y', d.ry, ''], ['F_y', fy, 'MPa'], ['Z_e', d.Ze, 'mm3'], ['M_{pr}', d.Mpr, 'Nmm'], ['S_h', d.Sh, 'mm'], ['L_h', d.Lh, 'mm'], ['V_h', d.Vh, 'N']];
  if (kind === 'rbs') { const Mpe = d.ry * fy * d.Zx; C.R.add('seisFaceMoment', 'beam', S('358 5.7-7', Mpe, ...DUCTILE, inputs), d.Mf, { unit: 'Nmm' }); }
  const Vn = 0.6 * fy * b.d * b.tw; if (h <= 2.24 * r) C.R.add('webShear', 'beam', S('G2-1', Vn, 1, 1.5, [...inputs, ['d', b.d, 'mm'], ['t_w', b.tw, 'mm']]), d.Vu); else if (h <= 1.1 * Math.sqrt(5.34) * r) C.R.add('webShear', 'beam', S('G2-1, G2-3', Vn, 0.9, 1.67, [...inputs, ['d', b.d, 'mm'], ['t_w', b.tw, 'mm']]), d.Vu); else C.R.open('webShear', 'beam', 'G2-4', 'shape');
}
