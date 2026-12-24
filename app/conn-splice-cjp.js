/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-splice-cjp.js — more of a splice welded through (spWay 3, conn-splice.js): tubes, channels, webs, and two sizes. No DOM. Millimeters.
 *   buildAround(conn, p, M, bev)      two tubes: one groove all round from outside, on a ring of flat bar inside, bent for a rectangular tube and rolled for a round one;
 *                                     two channels: the groove on the outside of both flanges and on the back of the web, its root gouged and welded from inside: no bar
 *   stepOf(a, b, sg, under, root, bevel) → { face, back, most, lands }     two flanges of different thickness edge to edge: the step on the side the weld is made from, the step
 *                                     on the side of the bar, the greatest step whose weld can be sloped 1 in SLOPE inside the groove's width, and do the edges meet at all
 *   shimFor(…) → plate                fills the step under the bar on the piece that is short of it
 * AWS D1.1:2020 4.8.1 asks no transition of a joint under static load unless the engineer does, 4.17.1.1 asks one of 1 in 2.5 where it is pulled over and over: here the weld is
 * always sloped so, and where the groove is too narrow for it the splice is refused. 7.9.1.2: the backing is in one piece over the weld's length, so a ring's ends are welded together.
 */
import { add, mul, dot, cross, frame } from './geom.js';
import { plateName } from './profiles.js';
import { numText as num } from './connections.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

export const SLOPE = 2.5, EVEN = 1.6;
const no = (key, more) => ({ problems: [t(key, more)] }), RAD = Math.PI / 180;

export function stepOf(a, b, under, root, bevel) {
  const ia = a.d / 2 - a.tf, ib = b.d / 2 - b.tf, thin = Math.min(a.tf, b.tf), out = Math.abs(a.d - b.d) / 2, inn = Math.abs(ia - ib);
  return { face: under ? inn : out, back: under ? out : inn, most: Math.floor((root + thin * Math.tan(bevel * RAD)) / SLOPE * 10) / 10, lands: Math.min(a.d, b.d) / 2 - Math.max(ia, ib) >= thin - EVEN };
}

/** A bar's fellow under it: as long, from the piece's end to the bar's edge. mid: the middle of the joint on the pieces' line; s: the way to the piece that is short of the bar. */
export function shimFor({ key, mid, out, s, V, U, off, thick, root, barW, l, material, attachTo }) {
  const w = Math.round((barW - root) / 2 * 10) / 10, at = (u) => add(mid, add(add(mul(out, s * (root / 2 + w / 2)), mul(U, u)), mul(V, off))), start = at(-l), end = at(l), f = frame(start, end, 0);
  return { key, role: t('sj.role.sp-shim'), profileName: plateName(Math.round(thick * 10) / 10, w), material, start, end, rotation: Math.atan2(-dot(V, f.u), dot(V, f.v)) / RAD, position: 'middle', attachTo };
}

/** The ring inside a tube: a flat bar set on edge along the walls, laid flat from the middle of one side. */
function ring(conn, p, tube, { mid, out, U, V, material, attachTo }) {
  const T = p.barT, rect = tube.kind === 'RHS', h = rect ? tube.h : tube.D, b = rect ? tube.b : tube.D, ri = rect ? Math.max(0, (tube.ro || 2 * tube.t) - tube.t) : tube.D / 2 - tube.t, r = ri - T;
  if (r < (rect ? T / 2 : 3 * T) - 1e-6) return { error: no('sj.err.sp-ring-thick', { t: num(T), most: num(Math.floor((rect ? ri / 1.5 : ri / 4) * 10) / 10) }) };
  const zone = (r + T / 2) * Math.PI / 2, flatB = rect ? b - 2 * tube.t - 2 * ri : 0.2, flatH = rect ? h - 2 * tube.t - 2 * ri : 0.2, L = 2 * flatB + 2 * flatH + 4 * zone, at = []; let x = flatB / 2;
  for (const flat of [flatH, flatB, flatH, flatB]) { at.push(x + zone / 2); x += zone + flat; }
  const start = add(mid, mul(V, h / 2 - tube.t - T / 2)), end = add(start, mul(U, L)), f = frame(start, end, 0), rot = Math.atan2(dot(out, f.v), dot(out, f.u)) / RAD, F = frame(start, end, rot), sg = dot(mul(V, -1), F.v) > 0 ? 1 : -1;
  return { plate: { key: conn.id + '.ring', role: t('sj.role.sp-ring'), profileName: plateName(T, p.barW), material, start, end, rotation: rot, position: 'middle', attachTo, bends: at.map((q) => ({ at: q, angle: sg * 90, r })) } };
}

export function buildAround(conn, p, { A, B, J, out, bEnd, apart }, { root, bevel, onA, bev }) {
  const a = A.profile, b = B.profile, tube = a.kind !== 'C', problems = [], V = A.frame.v, U = A.frame.u, mid = add(add(J, mul(out, apart / 2)), mul(V, A.voff)), plates = [];
  if (Math.abs(a.t - b.t) > EVEN && tube) return no('sj.err.sp-ring-step', { a: num(a.t), b: num(b.t) });
  if (!tube && (Math.abs(a.tf - b.tf) > EVEN || Math.abs(a.tw - b.tw) > EVEN || Math.abs(a.bf - b.bf) > 2 * EVEN + 2)) return no('sj.err.sp-chan-step');
  if (tube) {
    if (!(p.barT > 0 && p.barW > 0)) return no('moment.err.bar');
    const R = ring(conn, p, a.t >= b.t ? a : b, { mid, out, U, V, material: p.plateGrade || 'A36', attachTo: onA ? conn.b : conn.a }); if (R.error) return R.error;
    plates.push(R.plate);
    if (p.barW < root + 2 * 8) problems.push(t('moment.warn.bar-short', { w: num(p.barW) }));
    if ((bevel < 45 && root < 10 - 0.1) || root < 6 - 0.1) problems.push(t('sj.warn.sp-root', { a: num(bevel), r: num(root) }));
  }
  const weld = { conn: conn.id, kind: 'cjp', size: 0, between: [bev.member, bev.member === conn.a ? conn.b : conn.a], length: tube ? Math.min(a.perimeter, b.perimeter) : a.d + 2 * Math.min(a.bf, b.bf), ...whereAt(tube ? 'sj.weld.sp-tube' : 'sj.weld.sp-chan'), ...(tube ? { allRound: true } : {}), open: V,
    groove: { angle: bevel, root, ...(tube ? { bar: true } : {}) }, tip: add(mid, mul(V, Math.min(a.depth, b.depth) / 2)) };
  return { setbacks: [[conn.a, conn.aEnd], [conn.b, bEnd]].map(([member, end]) => ({ member, end, by: Math.max(0, (root - apart) / 2) })), plates, holes: [], bolts: [], welds: [weld], problems,
    bevels: [{ ...bev, groove: { kind: 'cjp', angle: bevel, depth: 0, butt: true } }] };
}
