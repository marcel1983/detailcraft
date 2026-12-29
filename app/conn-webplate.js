/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-webplate.js — two more ways to hold a beam by its web. No DOM. Millimeters.
 *   end plate, epWay 1    a plate welded to both sides of the beam's web in the shop, bolted on site to a column's flange or web or to another beam's web. The beam's flanges
 *                         are coped where they would run into the girder's. The beam may slope and may meet the support at up to SKEW_MOST degrees from square in plan: its
 *                         end is then cut on the plate. On a rectangular tube column (epThru 1) the bolts go through both walls: snug tight, for shear
 *   thruFit(state, built) → [{ ref, text }]     bolts through a tube that cross others inside it, or whose nuts have no room
 *   clip angles, caSkew 1 plates bent on a brake in place of the angles, for a beam that meets its support at an angle in plan. Rolled angles are not opened or closed for it
 * The builders of the first ways are in connections.js.
 */
import { add, sub, mul, dot, cross, norm, frame } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { edgeMin, enMin } from './bolt-code.js';
import { defineParams, supportFace, copesAt, offWeb, numText as num, ceil5, PARAM_LABELS } from './connections.js';
import { extendKind, allParams, setting } from './conn-kinds.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

export const BENT_NEW = { caSkew: 0, bentT: 10, bentR: 0, bentLeg: 75, bentSide: 0, bentCut: 0 };
const COPE_GAP = 10, BEND_MOST = 45, SKEW_MOST = 30, RAD = Math.PI / 180;   // COPE_GAP: from a girder's flange to the cope; BEND_MOST, SKEW_MOST: degrees from square in plan; past 30 a fillet on the closed side of the web is under 60 degrees
const no = (key, more) => ({ problems: [t(key, more)] });

/** The beam's end and the face it meets: { B, C, dir, S, cope, lo, hi (what is left of the web), at(h out of the support, u across it, z over the beam's line) }, or { stop: the answer }. */
function ends(conn, ctx, out, gap, { slopes = false, tube = false } = {}) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column);
  if (!B || !C) return { stop: no('conn.err.part-missing') };
  if (B.profile.kind !== 'I' || (C.profile.kind !== 'I' && !(tube && C.profile.kind === 'RHS' && C.m.type === 'column'))) return { stop: no(slopes && B.profile.kind === 'I' && C.m.type === 'column' && ['RHS', 'CHS'].includes(C.profile.kind) ? 'ep.err.tube' : 'sj.err.wp-shapes') };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start, run = Math.hypot(O[0] - N[0], O[1] - N[1]), slope = slopes && Math.abs(O[2] - N[2]) > 1 && run > 1 ? (O[2] - N[2]) / run : 0, dir = norm(slope ? [O[0] - N[0], O[1] - N[1], 0] : sub(O, N));
  if (slope) return sloping(conn, B, C, N, dir, slope, out);
  if (Math.abs(N[2] - O[2]) > 1 || Math.abs(B.frame.u[2]) > 1e-6 || B.frame.v[2] < 0.9998) return { stop: no('sj.err.wp-level') };
  const S = supportFace(conn, B, C, dir);
  if (S.error) return { stop: no(S.error) };
  const cosA = dot(dir, S.n), bp = B.profile, gd = S.girder, stop = (S.off + out) / cosA, cope = gd && (gd.hitTop || gd.hitBottom) ? copesAt(conn, B, S, dir, stop, gap) : null, k = bp.d / 2 - bp.tf - (bp.r || 0);
  return { B, C, N, dir, S, cosA, bp, cp: C.profile, gd, cope, lo: cope ? cope.lo : -k, hi: cope ? cope.hi : k, z0: N[2] + B.voff };
}
/** The same for a beam that slopes: its section on the plumb plate is taller, and so is what is left of its web. No copes: they are made on level beams. */
function sloping(conn, B, C, N, dir, slope, out) {
  if (Math.abs(slope) > 0.5774) return { stop: no('conn.err.ep-level-only') };
  if (Math.abs(B.frame.u[2]) > 1e-6 || B.frame.v[2] < 0) return { stop: no('conn.err.ep-upright') };
  const S = supportFace(conn, B, C, dir); if (S.error) return { stop: no(S.error) };
  const cosA = dot(dir, S.n), bp = B.profile, tilt = Math.hypot(1, slope), k = (bp.d / 2 - bp.tf - (bp.r || 0)) * tilt, zAt = (h) => N[2] + B.voff * tilt + slope * h / cosA, z0 = zAt(S.off + out); let gd = S.girder;
  if (gd) {   // a girder: the whole beam has to pass between its flanges, or over or under them, as far as they reach
    const from = z0 - (N[2] + B.voff), cp = C.profile, mid = (gd.lo + gd.hi) / 2 + N[2] + B.voff, tip = Math.abs(slope * Math.sqrt(1 - Math.min(1, cosA * cosA))) * bp.bf / 2 / cosA, h2 = bp.d / 2 * tilt + tip + 5, zs = [S.off + out, gd.half + 5].map(zAt), hi = Math.max(...zs) + h2, lo = Math.min(...zs) - h2, tf = cp.tf ?? cp.t;
    if (hi > mid + cp.depth / 2 - tf || lo < mid - cp.depth / 2 + tf) return { stop: no('conn.err.gd-cope-level') };
    gd = { ...gd, lo: gd.lo - from, hi: gd.hi - from };   // from the beam's line at the plate
  }
  return { B, C, N, dir, S, cosA, bp, cp: C.profile, gd, cope: null, lo: -k, hi: k, z0, slope };
}
const faceName = (S, C) => (S.onWeb ? 'web' : dot(S.n, C.frame.v) > 0 ? 'top' : 'bottom');

/** The plate on the beam's web alone. */
export function buildWebPlate(conn, ctx) {
  const p = allParams(conn), tube = p.epThru === 1, E = ends(conn, ctx, p.tp, COPE_GAP, { slopes: true, tube });
  if (E.stop) return E.stop;
  const { B, C, dir, S, cosA, bp, cp, gd, cope, lo, hi, z0, slope = 0 } = E, n = S.n, square = cosA > 0.9999, U = square ? B.frame.u : mul(cross([0, 0, 1], n), dot(cross([0, 0, 1], n), B.frame.u) < 0 ? -1 : 1), wall2 = tube && C.profile.kind === 'RHS';
  if (tube && !wall2) return no('ep.err.thru-tube');
  if (cosA < Math.cos((SKEW_MOST + 0.05) * RAD)) return no('sj.err.wp-far', { a: num(Math.round(Math.acos(cosA) / RAD * 10) / 10), max: SKEW_MOST });
  const lat = square ? 0 : (S.off + p.tp) * dot(dir, U) / cosA, N = square ? E.N : add(E.N, mul(U, lat)), twSeen = bp.tw / cosA;   // at an angle the web lands beside the support's line, and is seen wider
  const problems = [], face = S.off, rows = Math.max(1, Math.round(p.rows)), L = (rows - 1) * p.pitch + 2 * p.edge, ev = p.ev + (cope ? (lo + hi) / 2 : 0), at = (h, u, z) => { const q = add(N, add(mul(n, h), mul(U, u))); return [q[0], q[1], z0 + ev + z]; };
  if (L > hi - lo + 1e-6) return no('sj.err.wp-long', { l: num(L), clear: num(hi - lo) });
  if (gd && (ev + L / 2 > gd.hi + 1e-6 || ev - L / 2 < gd.lo - 1e-6)) return no('conn.warn.gd-tab-fit', { l: num(L), clear: num(gd.hi - gd.lo) });
  if (ev + L / 2 > hi + 1e-6 || ev - L / 2 < lo - 1e-6) problems.push(t('sj.warn.wp-off', { e: num(Math.max(ev + L / 2 - hi, lo - ev + L / 2)) }));
  const key = conn.id + '.plate', start = at(face + p.tp / 2, 0, -L / 2), end = at(face + p.tp / 2, 0, L / 2), f0 = frame(start, end, 0);
  const plate = { key, role: t('conn.role.endplate'), profileName: plateName(p.tp, p.width), material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(U, f0.v), dot(U, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam };
  const holes = [], bolts = [], deep = wall2 ? (Math.abs(dot(n, C.frame.u)) > 0.7 ? cp.width : cp.depth) : S.wall, grip = p.tp + deep, length = p.boltL || ceil5(grip + p.allowance), name = wall2 && Math.abs(dot(n, C.frame.u)) > 0.7 ? 'web' : faceName(S, C);
  for (let i = 0; i < rows; i++) for (const sg of [1, -1]) {
    const z = ((rows - 1) / 2 - i) * p.pitch, u = sg * p.gauge / 2;
    holes.push({ target: key, world: at(face + p.tp / 2, u, z), face: 'plate', d: p.hole }, { target: conn.column, world: at(face, u, z), face: name, d: p.hole });
    if (wall2 && name !== 'web') holes.push({ target: conn.column, world: at(face - deep, u, z), face: name === 'top' ? 'bottom' : 'top', d: p.hole });   // the far wall; a hole in a tube's side goes through both
    bolts.push({ conn: conn.id, d: p.boltD, length, grip, grade: p.grade, head: at(face + p.tp, u, z), axis: mul(n, -1), kind: 'BOLT', ...(wall2 ? { thru: true } : {}) });
  }
  const welds = [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, key], length: 2 * L, ...whereAt('sj.weld.wp-web'), both: true, zone: 0 }];
  // checks
  const d0 = p.hole, e2 = (p.width - p.gauge) / 2;
  if (p.edge < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(p.edge), min: num(1.2 * d0) }));
  if (e2 < enMin(1.2, d0)) problems.push(t('conn.warn.e2', { e: num(e2), min: num(1.2 * d0) }));
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (p.gauge < enMin(2.4, d0)) problems.push(t('conn.warn.gauge', { gauge: num(p.gauge), min: num(2.4 * d0) }));
  if (p.gauge / 2 - 0.85 * p.boltD < twSeen / 2 + p.weld) problems.push(t('conn.warn.gauge-tight'));
  const off = gd ? 0 : lat * Math.sign(dot(S.across, U) || 1) - S.mid;   // from the middle of the column's face to the middle of the plate
  if (wall2) {
    if (2 * Math.abs(off) + p.width > S.flat + 1e-6) problems.push(t('ep.warn.tube-flat', { w: num(Math.ceil(2 * Math.abs(off) + p.width)), flat: num(S.flat) }));
    if (p.shTight > 1) problems.push(t('ep.warn.thru-snug'));
  } else if (!square && !gd) {
    if (S.onWeb) {
      if (2 * Math.abs(off) + p.width > S.flat + 1e-6) problems.push(t('conn.warn.web-plate-wide', { w: num(Math.ceil(2 * Math.abs(off) + p.width)), clear: num(S.flat) }));
      const wide = Math.abs(dot(B.frame.u, U)) * bp.bf / 2 + Math.abs(off) + Math.max(0, cp.bf / 2 - face) * Math.abs(dot(dir, U)) / cosA; if (wide > cp.d / 2 - cp.tf + 1e-6) problems.push(t('sj.warn.bp-beam', { e: num(Math.ceil(wide - cp.d / 2 + cp.tf)) }));
    } else {
      const lines = [1, -1].map((sg) => Math.abs(off + sg * p.gauge / 2)); if (lines.some((g) => g - d0 / 2 < cp.tw / 2 + cp.r)) problems.push(t('conn.warn.holes-web'));
      if (lines.some((g) => g + d0 / 2 > cp.bf / 2)) problems.push(t('conn.warn.holes-off-flange')); if (Math.abs(off) + p.width / 2 > cp.bf / 2 + 1e-6) problems.push(t('conn.warn.plate-off-flange', { e: num(Math.abs(off) + p.width / 2 - cp.bf / 2) }));
    }
  } else if (S.onWeb && !gd) {
    if (p.width > S.flat + 1e-6) problems.push(t('conn.warn.web-plate-wide', { w: num(p.width), clear: num(S.flat) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
    offWeb(cp, -S.mid, p.width, bp.bf, problems);
  } else if (!gd) {
    if (p.gauge / 2 - d0 / 2 < cp.tw / 2 + cp.r) problems.push(t('conn.warn.holes-web'));
    if (p.gauge / 2 + d0 / 2 > cp.bf / 2) problems.push(t('conn.warn.holes-off-flange'));
    if (p.width > cp.bf + 1e-6) problems.push(t('conn.warn.plate-wide'));
  }
  const cut = !square || slope;   // its end is cut on the plate's outer face
  return { setbacks: cut ? [] : [{ member: conn.beam, end: conn.end, by: face + p.tp }], ...(cut ? { planes: [{ member: conn.beam, end: conn.end, n: mul(n, -1), p: add(E.N, mul(n, face + p.tp)) }] } : {}), ...(cope ? { cuts: cope.cuts.map((q) => ({ ...q, member: conn.beam })) } : {}), plates: [plate], holes, bolts, welds, problems: [...new Set(problems)], info: { face: S.onWeb ? 'web' : 'flange', skew: square ? 0 : Math.acos(Math.min(1, cosA)) / RAD, ...(slope ? { slope: Math.atan(Math.abs(slope)) / RAD } : {}), ...(wall2 ? { thru: true } : {}), ...(gd ? { girder: cope ? 'coped' : 'clear' } : {}) } };
}

/** Bent plates on the beam's web and the support, for a beam at any angle up to BEND_MOST from square. */
export function buildBentPlates(conn, ctx) {
  const p = allParams(conn), E = ends(conn, ctx, p.gap, p.gap);
  if (E.stop) return E.stop;
  const { B, C, N, S, dir, cosA, bp, cp, gd, cope, lo, hi, z0 } = E, n = S.n, U = B.frame.u, skew = Math.acos(Math.min(1, cosA)) / RAD;
  if (skew > BEND_MOST + 0.05) return no('sj.err.bp-far', { a: num(Math.round(skew * 10) / 10), max: BEND_MOST });
  const problems = [], T = p.bentT, r = p.bentR || 1.5 * T, face = S.off, weldOn = p.colJoin === 1 || p.colJoin === 2, shopCol = p.colJoin === 2, w = mul(cross([0, 0, 1], n), dot(cross([0, 0, 1], n), U) < 0 ? -1 : 1);   // w: along the support, to the beam's +u side
  const rows = Math.max(1, Math.round(p.rows)), L = (rows - 1) * p.pitch + 2 * p.edge, ev = p.ev + (cope ? (lo + hi) / 2 : 0), vs = Array.from({ length: rows }, (_, i) => ((rows - 1) / 2 - i) * p.pitch), cols = p.webCols > 1 ? 2 : 1;
  const flat = (q, z = 0) => [q[0], q[1], z0 + ev + z], w2 = bp.tw / 2, hit = face / cosA, webAt = Array.from({ length: cols }, (_, k) => hit + p.gWeb + k * p.webPitchX);   // hit: where the beam's line meets the face, along it
  if (L > hi - lo + 1e-6) return no('sj.err.wp-long', { l: num(L), clear: num(hi - lo) });
  if (gd && (ev + L / 2 > gd.hi + 1e-6 || ev - L / 2 < gd.lo - 1e-6)) return no('conn.warn.gd-tab-fit', { l: num(L), clear: num(gd.hi - gd.lo) });
  const plates = [], holes = [], bolts = [], welds = [], sides = p.sides === 1 ? [p.bentSide === 1 ? -1 : 1] : [1, -1], d0 = p.hole, name = faceName(S, C), reachOut = [];
  let near = Infinity, tight = Infinity;
  // the beam's end: square, every corner of it clear of the face by the gap; or cut along the support. endAt: how far out it is at the web's side sg
  const back = p.bentCut === 1 ? hit + p.gap / cosA : Math.max(...[-1, 1].map((k) => (face + p.gap - dot(mul(U, k * bp.width / 2), n)) / cosA)), endAt = (sg) => (p.bentCut === 1 ? (face + p.gap - sg * w2 * dot(U, n)) / cosA : back);
  sides.forEach((sg) => {
    // the plate's two flats at mid-thickness, seen from above, meet at K: one beside the web, one on the support
    const key = conn.id + '.bent' + (sg > 0 ? 1 : 2), off = w2 + T / 2, aK = (face + T / 2 - sg * off * dot(U, n)) / cosA, K = add(add(N, mul(dir, aK)), mul(U, sg * off)), side = mul(w, sg);
    const turn = Math.acos(Math.max(-1, Math.min(1, -dot(dir, side)))) / RAD, rho = r + T / 2, tan = rho * Math.tan(turn * RAD / 2), zone = rho * turn * RAD;   // turn: how far the plate is bent from flat
    const LA = webAt[cols - 1] - aK + p.edge, LB = weldOn ? p.bentLeg - T / 2 : p.gCol - T / 2 + p.edge, run = LA - tan + zone + LB - tan;
    if (LA - tan < 5 || LB - tan < 5) { problems.push(t('sj.warn.bp-short')); return; }
    const lap = aK + LA - Math.max(endAt(sg), aK + tan);   // how much of its flat lies on the web, which begins where the beam does
    if (p.webWeld && lap < 5) { problems.push(t('sj.warn.bp-lap', { label: PARAM_LABELS.gWeb, need: num(Math.ceil((p.gWeb + 4 * p.weld - lap) / 5) * 5) })); return; }
    // laid flat: from its end on the web to the bend, then on
    const start = flat(add(K, mul(dir, LA))), far = flat(add(K, mul(dir, LA - run))), f0 = frame(start, far, 0), up = [0, 0, 1], rot = Math.atan2(dot(up, f0.v), dot(up, f0.u)) / RAD, F = frame(start, far, rot), sign = dot(side, F.v) > 0 ? 1 : -1;
    plates.push({ key, role: t('sj.role.bent'), profileName: plateName(T, L), material: p.plateGrade || 'A36', start, end: far, rotation: rot, position: 'middle', attachTo: shopCol ? conn.column : conn.beam, bends: [{ at: LA - tan + zone / 2, angle: sign * turn, r }] });
    const onFlat = (x, z) => add(add(start, mul(F.x, x)), [0, 0, z]);   // a hole is told where it is on the flat plate
    if (!p.webWeld) for (const a of webAt) { const x = LA - (a - aK); near = Math.min(near, LA - tan - x); for (const z of vs) holes.push({ target: key, world: onFlat(x, z), face: 'plate', d: d0 }); }
    if (!weldOn) {
      const s = p.gCol - T / 2, x = LA - tan + zone + (s - tan), c = add(K, mul(side, s)), grip = T + S.wall;
      near = Math.min(near, s - tan);
      for (const z of vs) {
        const on = flat(add(c, mul(n, -T / 2)), z);
        holes.push({ target: key, world: onFlat(x, z), face: 'plate', d: d0 }, { target: conn.column, world: on, face: name, d: d0 });
        bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: add(on, mul(n, T)), axis: mul(n, -1), kind: 'BOLT' });
      }
      reachOut.push(dot(sub(c, N), w)); if (turn > 90) tight = Math.min(tight, (s - T / 2) * Math.sin((180 - turn) * RAD));   // a wrench between the two flats of the closed bend
    }
    const toe = flat(add(add(K, mul(side, LB)), mul(n, -T / 2)), L / 2);
    if (p.webWeld) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, key], length: L + 2 * lap, ...whereAt('sj.weld.bp-web') });
    if (weldOn) { welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, key], length: L + 2 * p.weld, ...whereAt('sj.weld.bp-toe'), tip: toe, edge: T, face: S.wall, ...(shopCol ? {} : { field: true }) }); reachOut.push(dot(sub(toe, N), w)); }
  });
  if (!plates.length) return { problems };
  if (!p.webWeld) for (const z of vs) for (const a of webAt) {
    const grip = bp.tw + T * sides.length, q = flat(add(N, mul(dir, a)), z);
    holes.push({ target: conn.beam, world: q, face: 'web', d: d0 });
    bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: add(q, mul(U, sides.includes(1) ? w2 + T : w2)), axis: mul(U, -1), kind: 'BOLT', ...(shopCol ? {} : { shop: true }) });
  }
  // checks
  const low = (e, code) => { if (e < enMin(1.2, d0)) problems.push(t(code, { e: num(Math.round(e * 10) / 10), min: num(1.2 * d0) })); }, webEdge = webAt[0] - back - (p.bentCut === 1 ? w2 * Math.tan(skew * RAD) : 0);
  low(p.edge, 'conn.warn.e1');
  if (!p.webWeld) low(webEdge, 'conn.warn.st-beam-edge');
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (cols > 1 && !p.webWeld && p.webPitchX < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.webPitchX), min: num(2.4 * d0) }));
  if (near < 0.85 * p.boltD) problems.push(t('sj.warn.bp-bend', { e: num(Math.round(near * 10) / 10), min: num(0.85 * p.boltD) }));
  if (tight < 1.4 * p.boltD) problems.push(t('sj.warn.bp-tight'));
  if (r < 1.5 * T - 1e-6) problems.push(t('sj.warn.bp-radius', { r: num(r), min: num(1.5 * T) }));
  if (ev + L / 2 > hi + 1e-6 || ev - L / 2 < lo - 1e-6) problems.push(t('sj.warn.wp-off', { e: num(Math.max(ev + L / 2 - hi, lo - ev + L / 2)) }));
  if (p.webWeld && shopCol) problems.push(t('sj.warn.ca-no-bolts'));
  if (shopCol && sides.length > 1) problems.push(t('sj.warn.ca-knife'));
  if (!gd) {   // from the middle of the column's face, which the beam's line meets beside it
    const mid = S.mid * Math.sign(dot(S.across, w) || 1), xs = reachOut.map((x) => x - mid), most = Math.max(...xs.map(Math.abs));
    if (S.onWeb) {
      if (most + (weldOn ? 0 : p.edge) > S.flat / 2 + 1e-6) problems.push(t('sj.warn.bp-web', { e: num(Math.ceil(most + (weldOn ? 0 : p.edge) - S.flat / 2)) }));
      const lat = hit * dot(dir, w) - mid, wide = Math.abs(dot(U, w)) * bp.bf / 2 + Math.abs(lat) + Math.max(0, cp.bf / 2 - face) * Math.abs(dot(dir, w)) / cosA;
      if (wide > cp.d / 2 - cp.tf + 1e-6) problems.push(t('sj.warn.bp-beam', { e: num(Math.ceil(wide - cp.d / 2 + cp.tf)) }));
    } else {
      if (!weldOn && xs.some((x) => Math.abs(x) - d0 / 2 < cp.tw / 2 + cp.r)) problems.push(t('conn.warn.holes-web'));
      if (!weldOn && most > cp.bf / 2 - enMin(1.2, d0)) problems.push(most + d0 / 2 > cp.bf / 2 ? t('conn.warn.holes-off-flange') : t('conn.warn.ca-flange-edge', { e: num(Math.round((cp.bf / 2 - most) * 10) / 10), min: num(1.2 * d0) }));
      if (weldOn && most + p.weld > cp.bf / 2 + 1e-6) problems.push(t('sj.warn.ca-flange', { w: num(Math.ceil(2 * (most + p.weld))), flat: num(cp.bf) }));
    }
  }
  return {
    setbacks: p.bentCut === 1 ? [] : [{ member: conn.beam, end: conn.end, by: back }], ...(p.bentCut === 1 ? { planes: [{ member: conn.beam, end: conn.end, n: mul(n, -1), p: add(N, mul(n, face + p.gap)) }] } : {}),
    ...(cope ? { cuts: cope.cuts.map((q) => ({ ...q, member: conn.beam })) } : {}), plates, holes, bolts, welds, problems: [...new Set(problems)], info: { face: S.onWeb ? 'web' : 'flange', skew, ...(gd ? { girder: cope ? 'coped' : 'clear' } : {}) },
  };
}

/** Bolts through a tube, once all of them are known: two that cross inside it, and one whose end comes out where something else is bolted. */
export function thruFit(state, { bolts, parts }) {
  const list = bolts.filter((b) => b.thru); if (!list.length) return [];
  const out = [], told = new Set(), say = (ref, key, other) => { const k = ref + key + other; if (!told.has(k)) { told.add(k); out.push({ ref, text: t(key, { other }) }); } }, of = new Map(state.connections.map((c) => [c.id, c])), end = (b) => add(b.head, mul(b.axis, b.grip));
  for (const [i, a] of list.entries()) {
    for (const b of list.slice(i + 1)) {   // both level, at an angle: how far apart in height, where their lines cross
      if (Math.abs(a.head[2] - b.head[2]) >= (a.d + b.d) / 2 + 3 || Math.abs(dot(a.axis, b.axis)) > 0.99) continue;
      const w = sub(b.head, a.head), den = a.axis[0] * b.axis[1] - a.axis[1] * b.axis[0], s = (w[0] * b.axis[1] - w[1] * b.axis[0]) / den, u = (w[0] * a.axis[1] - w[1] * a.axis[0]) / den;
      if (s > 0 && s < a.length && u > 0 && u < b.length) say(b.conn, 'ep.warn.thru-cross', a.conn);
    }
    if (a.also) continue;
    const c = of.get(a.conn), at = add(end(a), mul(a.axis, 1)); if (!c) continue;
    for (const p of parts) {
      if (p.profile.kind !== 'PL' || p.conn === a.conn || p.curve || p.bends || !p.conn) continue;
      const q = sub(at, p.frame.o), x = dot(q, p.frame.x), u = dot(q, p.frame.u), v = dot(q, p.frame.v), r = a.d;   // the nut, about as wide as twice the bolt
      if (x > -r && x < p.length + r && Math.abs(u) < p.profile.b / 2 + r && Math.abs(v) < p.profile.t / 2 + a.d) say(a.conn, 'ep.warn.thru-nut', p.conn);
    }
  }
  return out;
}

/** The beam's end in plan: { skew in degrees from square to the support, girder, C, B } or null. */
function meets(state, c) {
  const of = (id) => state.members.find((m) => m.id === id), C = of(c.column), B = of(c.beam);
  if (!C || !B || !B[c.end]) return null;   // whether they meet at all the builder says: looking for it here would read the whole model once for every joint
  const cp = getProfile(C.profile, state.profiles), bp = getProfile(B.profile, state.profiles), f = frame(C.start, C.end, C.rotation || 0), d = norm(sub(B[c.end === 'start' ? 'end' : 'start'], B[c.end])), flat = Math.hypot(d[0], d[1]) || 1;
  const along = (v) => Math.abs((d[0] * v[0] + d[1] * v[1]) / flat), cos = C.type === 'beam' ? along(f.u) : Math.max(along(f.u), along(f.v));
  return { skew: Math.acos(Math.min(1, cos)) / RAD, girder: C.type === 'beam', cp, bp, level: Math.abs(d[2]) < 1e-3, web: C.type === 'beam' || along(f.u) > along(f.v), side: along(f.u) > along(f.v) };
}
/** A thin plate on the web with the rows that fit: what an end plate at a girder starts with. */
function webStart(state, c) {
  const M = meets(state, c);
  if (M && !M.girder && M.bp?.kind === 'I' && M.cp?.kind === 'RHS') {   // a tube column: bolts through it, on its flat
    const clear = M.bp.d - 2 * (M.bp.tf + (M.bp.r || 0)), flat = (M.side ? M.cp.depth : M.cp.width) - 2 * (M.cp.ro || 2 * M.cp.t), gauge = Math.max(60, Math.min(100, Math.floor((flat - 2 * 32) / 5) * 5));
    return { epWay: 1, epThru: 1, tp: 10, weld: 6, rows: Math.max(1, Math.min(8, Math.floor((clear - 2 * EDGE) / 75) + 1)), gauge, width: Math.min(200, Math.max(gauge + 64, Math.floor(flat / 5) * 5)) };
  }
  if (!M?.girder || M.bp?.kind !== 'I' || M.cp?.kind !== 'I') return {};
  const clear = M.bp.d - 2 * (M.bp.tf + (M.bp.r || 0)) - (M.cp.tf + (M.cp.r || 0)), rows = Math.max(1, Math.min(8, Math.floor((clear - 2 * EDGE) / 75) + 1));
  return { epWay: 1, tp: 10, weld: 6, rows };
}
/** Bent plates where the beam is not square to its support: bolts far enough from its square end. */
function bentStart(state, c) {
  const M = meets(state, c);
  if (!M || M.skew < 0.8 || M.skew > BEND_MOST + 0.05 || !M.level || M.bp?.kind !== 'I' || M.cp?.kind !== 'I') return {};
  const need = 13 / Math.cos(M.skew * RAD) + M.bp.bf / 2 * Math.tan(M.skew * RAD) + 28;
  return { caSkew: 1, gWeb: Math.max(75, Math.ceil(need / 5) * 5), gCol: 75 };
}

const EDGE = 38;
defineParams({
  epWay: { label: 'sj.param.ep-way', help: 'sj.help.ep-way', choices: [0, 1] }, epThru: { label: 'ep.param.thru', help: 'ep.help.thru', choices: [0, 1] },
  caSkew: { label: 'sj.param.ca-skew', help: 'sj.help.ca-skew', choices: [0, 1] },
  bentT: { label: 'sj.param.bent-t' }, bentR: { label: 'sj.param.bent-r', help: 'sj.help.bent-r' }, bentLeg: { label: 'sj.param.bent-leg' },
  bentSide: { label: 'sj.param.bent-side', choices: [0, 1] }, bentCut: { label: 'sj.param.bent-cut', help: 'sj.help.bent-cut', choices: [0, 1] },
});
const WEB_USES = new Set(['epWay', 'epThru', 'shTight', 'shKind', 'shIn', 'shDir', 'shAng', 'tp', 'width', 'boltD', 'hole', 'grade', 'rows', 'pitch', 'gauge', 'allowance', 'weld', 'plateGrade', 'boltL', 'edge', 'ev']);
extendKind('endplate', {
  params: { epWay: 0, edge: EDGE, ev: 0, epThru: 0 }, columnsOnly: false,
  methods: [{ when: (c) => setting(c, 'epWay') === 1, build: buildWebPlate, analysis: 'pinned', called: 'endplate-web', en: false, breaks: 1, weldLines: () => 1 }],
  starts: webStart,
  fit(state, c, params) {
    const s = webStart(state, c), q = { ...params };
    if (q.epWay === 1) {   // through a tube, or not: what the column asks for
      const M = meets(state, c), thru = M?.cp?.kind === 'RHS' && !M.girder ? 1 : 0; if (!M?.cp || (q.epThru || 0) === thru) return { params: q, changes: [], skip: null };
      const from = q.epThru || 0; if (thru) q.epThru = 1; else delete q.epThru; return { params: q, changes: [{ key: 'epThru', from, to: thru, why: thru ? 'ep.why.tube' : 'ep.why.no-tube' }], skip: null };
    }
    if (!s.epWay) return null;   // over the whole end: fitEndPlate (conn-templates.js)
    return { params: { ...q, ...s }, changes: Object.keys(s).filter((key) => !s.epThru || (q[key] ?? 0) !== s[key]).map((key) => ({ key, from: q[key] ?? 0, to: s[key], why: s.epThru ? 'ep.why.tube' : 'sj.why.girder' })), skip: null };
  },
  hides: (p, k) => (p.epWay === 1 ? !WEB_USES.has(k) : k === 'edge' || k === 'ev' || k === 'epThru'),
});

const NOT_BENT = new Set(['angle', 'legs', 'slotCol', 'seat', 'seatAngle', 'seatLen', 'seatRows', 'seatGauge', 'seatG', 'topAngle', 'topLen', 'seatStiff', 'seatStT', 'seatStWeld', 'slotSeat']);
export const BENT = {
  method: { when: (c) => setting(c, 'caSkew') === 1 && c.params.seat !== 1, build: buildBentPlates, called: 'clipangle-bent' }, starts: bentStart,
  hides: (p, k) => (p.caSkew === 1 && p.seat !== 1 ? NOT_BENT.has(k) || (k === 'bentLeg' && !p.colJoin) || (k === 'bentSide' && p.sides !== 1) || (k === 'gCol' && p.colJoin > 0) : k !== 'caSkew' ? k in BENT_NEW : p.seat === 1),
};
