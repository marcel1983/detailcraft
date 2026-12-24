/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-data.js — numbers of the prequalified moment connections: limits of ANSI/AISC 358-22, expected strengths and ductility of ANSI/AISC 341-22, and the forces a beam's
 * own hinge brings to its column. No DOM. N, mm, MPa.
 *
 *   LIMITS[kind]      { nominal (greatest W depth, in.), weight kg/m, tbf mm, span [SMF, IMF], column (W, in.), at (the section of 358 the limits are in) }
 *   TABLE61[kind]     of the end plates: name → [greatest, least] mm
 *   expected(name, product) → { ry, rt } or null (341-22 Table A3.2; not a guess for a grade that is not in it)
 *   wide(name)        'W18x50' → { nominal: 18, lb: 50 } or null for anything that is not a rolled W
 *   demand(state, conn, built, D) → what the hinge brings (358-22 2.4): { kind, seis, m, sup, bp, cp (props), by, cy, ry, rt, Cpr, Ze, Zx, Sh, lc, lcFrom, Lh, Mpr, Vg, Vh, Mf, Vu, why }
 *       why: a reason it cannot be worked out, or null
 *
 * Where a limit has an inch and a millimetre value, the looser of the two is held to: either edition of the table is AISC's.
 */
import { add, sub, dot, mul, toWorld } from '../geom.js';
import { props } from '../frame/frame-design-aisc.js';
import { allParams, kindHas } from '../conn-kinds.js';
import { seismicOf, plateStiffener } from '../conn-seismic.js';
import { describe } from './describe.js';
import { endOfMember } from './kinds.js';

const IN = 25.4;
export const LIMITS = Object.freeze({
  rbs: { nominal: 44, weight: 610, tbf: 2.125 * IN, span: [7, 5], column: 40, at: '358 5.3' },
  wufw: { nominal: 36, weight: 223.3, tbf: IN, span: [7, 5], column: 36, at: '358 8.3' },
  bfp: { nominal: 36, weight: 223.3, tbf: IN, span: [9, 7], column: 36, bare: 14, at: '358 7.3' },
  '4e': { span: [7, 5], column: 36, at: '358 6.3' }, '4es': { span: [7, 5], column: 36, at: '358 6.3' }, '8es': { span: [7, 5], column: 36, at: '358 6.3' },
});
const T = (maxIn, maxMm, minIn, minMm) => [Math.max(maxIn * IN, maxMm), Math.min(minIn * IN, minMm)];
export const TABLE61 = Object.freeze({
  '4e': { tbf: T(0.75, 19, 0.375, 10), bbf: T(9.25, 230, 6, 150), d: T(24, 600, 13.75, 350), tp: T(2.25, 57, 0.5, 13), bp: T(10.75, 270, 7, 180), g: T(6, 150, 4, 100), pf: T(4.5, 110, 1.5, 38) },
  '4es': { tbf: T(0.75, 19, 0.375, 10), bbf: T(9, 230, 6, 150), d: T(24, 600, 13.75, 350), tp: T(1.5, 38, 0.5, 13), bp: T(10.75, 270, 7, 180), g: T(6, 150, 3.25, 83), pf: T(5.5, 140, 1.75, 44) },
  '8es': { tbf: T(1, 25, 0.5625, 14), bbf: T(12.25, 310, 7.5, 190), d: T(36, 910, 18, 460), tp: T(2.5, 64, 0.75, 19), bp: T(15, 380, 9, 230), g: T(6, 150, 5, 130), pf: T(2, 51, 1.625, 41), pb: T(3.75, 95, 3.5, 89) },
});

const SHAPE = { A36: [1.5, 1.2], 'A529 Gr 50': [1.2, 1.2], 'A529 Gr 55': [1.1, 1.2], 'A572 Gr 50': [1.1, 1.1], 'A572 Gr 55': [1.1, 1.1], A588: [1.1, 1.1], 'A913 Gr 50': [1.1, 1.1], 'A913 Gr 60': [1.1, 1.1], 'A913 Gr 65': [1.1, 1.1], 'A913 Gr 70': [1.1, 1.1], A992: [1.1, 1.1] };
const PLATE = { A36: [1.3, 1.2], 'A572 Gr 42': [1.3, 1.0], 'A572 Gr 50': [1.1, 1.2], 'A572 Gr 55': [1.1, 1.2], A588: [1.1, 1.2] };
export function expected(name, product) { const t = product === 'plate' ? PLATE : SHAPE, r = Object.hasOwn(t, name) ? t[name] : null; return r && { ry: r[0], rt: r[1] }; }
export function wide(name) { const m = /^W(\d+)\s*[xX×]\s*([\d.]+)$/.exec(String(name).trim()); return m ? { nominal: Number(m[1]), lb: Number(m[2]) } : null; }

/** Zx (props of the frame design) and ry of an I section, fillets counted. Its torsion constant is not asked for: that one takes long to work out. */
function profileProps({ d, bf, tw, tf, r = 0, area }) {
  const hc = d - 2 * tf, F = (1 - Math.PI / 4) * r * r, Iz = tf * bf ** 3 / 6 + hc * tw ** 3 / 12 + 4 * F * (tw / 2 + 0.2234 * r) ** 2, A = area > 0 ? area : 2 * bf * tf + hc * tw + 4 * F;
  return props({ d, bf, tw, tf, r }, { A, Iy: 0, Iz, J: 0 });
}
/** How far the hinge is from the column's face: 5.7-5, 6.7-1 and 6.7-2, 7.5-5, 8.6. */
export function hinge(c, bp) {
  const p = allParams(c), k = seismicOf(c);
  if (k === 'rbs') return p.rbsA + p.rbsB / 2; if (k === 'wufw') return 0;
  if (k === 'bfp') return p.gap + p.fpFirst + (Math.max(1, Math.round(p.fpRows)) - 1) * p.fpPitch;
  return k === '4e' ? Math.min(bp.d / 2, 3 * bp.bf) : plateStiffener(p).l + p.tp;
}
/** From the column's middle to the face, or the web, that a beam running along `away` meets. */
const faceOff = (part, away) => (part.profile.kind !== 'I' ? null : Math.abs(dot(away, part.frame.v)) > 0.7 ? part.profile.d / 2 : part.profile.tw / 2);
const centre = (part, q) => toWorld(part.frame, dot(sub(q, part.frame.o), part.frame.x), 0, 0, part.voff || 0);

/** The clear distance between the columns at a beam's two ends, as modeled; null when the other end has no connection to a column. */
export function clearSpan(state, conn, built) {
  const beam = built.byId.get(conn.beam), end = conn.end === 'start' ? 'end' : 'start', o = state.connections.find((q) => q !== conn && q.id !== conn.id && q.beam === conn.beam && q.end === end && q.column && kindHas(q, 'beamEnd')), A = built.byId.get(conn.column), B = o && built.byId.get(o.column); if (!beam || !A || !B) return null;
  if (state.members.find((m) => m.id === o.column)?.type !== 'column') return null;
  const x = beam.frame.x, a = faceOff(A, x), b = faceOff(B, x); if (a === null || b === null) return null;
  const at = (s) => add(beam.frame.o, mul(x, s)); return { l: Math.abs(dot(sub(centre(A, at(0)), centre(B, at(beam.length))), x)) - a - b, other: o };
}

export function demand(state, conn, built, D = null) {
  const kind = seismicOf(conn); if (!kind) return null; D ||= describe(state, conn, built);
  const c = conn, seis = D.design.seis || {}, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column), out = { kind, seis, m, sup, D, why: null }; if (!m || !sup || m.prof.kind !== 'I' || sup.prof.kind !== 'I') return { ...out, why: 'not-built' };
  const bp = profileProps(m.prof), cp = profileProps(sup.prof), by = m.p.mat, cy = sup.mat, e = by.ok ? expected(by.name, 'shape') : null; Object.assign(out, { bp, cp, by, cy });
  if (!by.ok || !e) return { ...out, why: 'seis-ry' };
  const Zx = bp.Zx, p = allParams(D.conn), Ze = kind === 'rbs' ? Zx - 2 * p.rbsC * m.prof.tf * (m.prof.d - m.prof.tf) : Zx, Cpr = kind === 'wufw' ? 1.4 : Math.min(1.2, (by.fy + by.fu) / (2 * by.fy)), Mpr = Cpr * e.ry * by.fy * Ze, Sh = hinge(c, m.prof), span = clearSpan(state, c, built);
  Object.assign(out, { ...e, Zx, Ze, Cpr, Mpr, Sh }); const lc = seis.lc > 0 ? seis.lc : span?.l || null; if (!(lc > 0)) return { ...out, why: 'seis-lc' };
  const other = span?.other && seismicOf(span.other) ? hinge(span.other, m.prof) : null, Lh = lc - Sh - (other ?? Sh); Object.assign(out, { lc, lcFrom: seis.lc > 0 ? 'typed' : 'model', bothEnds: other === null, Lh }); if (!(Lh > 0)) return { ...out, why: 'seis-lh' };
  const Vg = seis.vg !== undefined ? seis.vg * 1e3 : null, Vh = 2 * Mpr / Lh + (Vg || 0), Mf = Mpr + Vh * Sh; return { ...out, Vg, Vh, Mf, Vu: Vh };
}
