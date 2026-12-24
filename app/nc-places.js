/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-places.js — where the pieces welded to a part sit on its flat faces, for the marks a machine puts there (KO punched, PU powder: DSTV NC, 7th
 * edition 1998, p. 12). No DOM. Millimeters. nc1.js ncOutlines has the plates on an I-shape; this has every welded piece on every flat face of an
 * I-shape, channel, angle, tee, rectangular tube or flat plate: a column on its base plate, a cleat on a tube, a stiffener on a plate. A round tube
 * has no flat face, and a bent plate is marked before it is bent: neither gets any.
 *
 *   placesOf(ids, built) → { outlines: [{ face, pts }], under, differ }, as nc1.js markOutlines: one file serves every piece of a mark, so when they do
 *       not all have their pieces at the same places there are none (`differ`), and `under` says where the part mark should not go.
 */
import { toLocal, toWorld, endX } from './geom.js';
import { arcBetween, onCut } from './curve.js';
import { solidsOf, matesOf, hull, clipTo, sameOutlines, boxOf } from './nc1.js';
import { turnsOnto } from './marks.js';

const TOL = 1;
/** The flat faces: [{ face, n: [nu, nv] out of the steel, at, y(u, v) → the file's y, w its width }]. */
function flats(part) {
  const p = part.profile;
  const F = (face, n, at, y, w) => ({ face, n, at, y, w });
  if (p.kind === 'I') { const y = (u, v) => v + p.d / 2, z = (u) => p.bf / 2 - u; return [F('v', [-1, 0], p.tw / 2, y, p.d), F('h', [1, 0], p.tw / 2, y, p.d), F('o', [0, 1], p.d / 2, z, p.bf), F('u', [0, -1], p.d / 2, z, p.bf)]; }
  if (p.kind === 'RHS') { const y = (u, v) => v + p.h / 2, z = (u) => p.b / 2 - u; return [F('v', [-1, 0], p.b / 2, y, p.h), F('h', [1, 0], p.b / 2, y, p.h), F('o', [0, 1], p.h / 2, z, p.b), F('u', [0, -1], p.h / 2, z, p.b)]; }
  if (p.kind === 'C') { const y = (u, v) => p.d / 2 - v, z = (u) => u + p.bf / 2; return [F('v', [1, 0], p.tw - p.bf / 2, y, p.d), F('h', [-1, 0], p.bf / 2, y, p.d), F('o', [0, -1], p.d / 2, z, p.bf), F('u', [0, 1], p.d / 2, z, p.bf)]; }
  if (p.kind === 'T') { const y = (u) => p.bf / 2 - u, z = (u, v) => p.d / 2 - v; return [F('h', [0, 1], p.d / 2, y, p.bf), F('v', [0, -1], p.tf - p.d / 2, y, p.bf), F('u', [1, 0], p.tw / 2, z, p.d), F('o', [-1, 0], p.tw / 2, z, p.d)]; }
  if (p.kind === 'L') { const h = p.h ?? p.b, y = (u) => u + p.b / 2, z = (u, v) => v + h / 2; return [F('v', [0, 1], p.t - h / 2, y, p.b), F('h', [0, -1], h / 2, y, p.b), F('u', [-1, 0], p.b / 2, z, h), F('o', [1, 0], p.t - p.b / 2, z, h)]; }
  if (p.kind === 'PL' && !part.bends && !part.shell) { const y = (u) => u + p.b / 2; return [F('v', [0, 1], p.t / 2, y, p.b), F('h', [0, -1], p.t / 2, y, p.b)]; }
  return [];
}
/** The points of a piece in the model, one list for each flat of it: a plate's as nc1.js takes them, a section's two ends (its outline, then the same at the far end). */
function pointsOf(q) {
  if (q.profile.kind === 'PL') return solidsOf(q).map((pts) => ({ pts, half: pts.length / 2 }));
  if (q.curve) return [];
  const loop = q.profile.loops[0], at = (end) => loop.map(([u, v]) => toWorld(q.frame, q.endCuts ? onCut(q, end === 'start' ? 0 : q.length, u, v) : endX(q, end, u, v), u, v, q.voff || 0));
  return [{ pts: [...at('start'), ...at('end')], half: loop.length }];
}
/** Each welded piece's touch on the part: its points on the plane of a face, in the part's own [x, u, v]. */
function touches(part, built) {
  const F = flats(part), out = [];
  if (!F.length) return out;
  for (const id of matesOf(built).get(part.id) || []) {
    const q = built.byId.get(id);
    if (!q?.profile) continue;
    const solids = pointsOf(q).map((s) => ({ half: s.half, pts: s.pts.map((c) => { const l = toLocal(part.frame, c, part.voff || 0); return [l.x, l.u, l.v]; }) }));
    for (const f of F) {
      const on = (c) => Math.abs(c[1] * f.n[0] + c[2] * f.n[1] - f.at) < TOL, flat = (s) => [s.pts.slice(0, s.half), s.pts.slice(s.half)].find((h) => h.every(on) && s.pts.filter(on).length === s.half);
      const list = solids.length > 1 && !flat(solids[0]) ? solids.slice(1) : solids.slice(0, 1);
      for (const s of list) { const own = flat(s), pts = own || s.pts.filter(on); if (pts.length >= 3) out.push({ pts, own: !!own }); }
    }
  }
  return out;
}
/** Touches as outlines in the file's x, y. turn: how the piece is laid on the one the file is written for (marks.js), L its length. */
function written(list, part, turn = '') {
  const F = flats(part), L = part.length, rev = turn === 'rv' || turn === 'ru', fu = turn === 'rv' || turn === 'rx', fv = turn === 'ru' || turn === 'rx', ax = (x) => (part.curve ? arcBetween(part.curve, 0, x) : x), out = [];
  for (const { pts: raw, own } of list) {
    const pts3 = raw.map(([x, u, v]) => [rev ? L - x : x, fu ? -u : u, fv ? -v : v]);
    for (const f of F) {
      if (!pts3.every((c) => Math.abs(c[1] * f.n[0] + c[2] * f.n[1] - f.at) < TOL)) continue;
      let pts = pts3.map(([x, u, v]) => [x, f.y(u, v)]);
      if (!own) pts = hull(pts); else if (pts.reduce((t, q, i) => { const n = pts[(i + 1) % pts.length]; return t + q[0] * n[1] - n[0] * q[1]; }, 0) < 0) pts.reverse();
      pts = clipTo(pts, [0, 0, L, f.w]).filter((c, n, l) => Math.hypot(c[0] - l[(n + 1) % l.length][0], c[1] - l[(n + 1) % l.length][1]) > 0.005);
      if (pts.length < 3) continue;
      const [x0, y0, x1, y1] = boxOf(pts);
      if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue;
      const first = pts.reduce((b, c, n) => (c[0] < pts[b][0] - 0.005 || (c[0] < pts[b][0] + 0.005 && c[1] < pts[b][1]) ? n : b), 0);
      out.push({ face: f.face, pts: [...pts.slice(first), ...pts.slice(0, first)].map(([x, y]) => [ax(x), y]) });
    }
  }
  return out.sort((a, b) => (a.face < b.face ? -1 : a.face > b.face ? 1 : a.pts[0][0] - b.pts[0][0] || a.pts[0][1] - b.pts[0][1]));
}

export function placesOf(ids, built) {
  const parts = ids.map((id) => built.byId.get(id)), [first] = parts, outlines = written(touches(first, built), first), under = [...outlines];
  let differ = false;
  for (const q of parts.slice(1)) {
    const own = touches(q, built);
    if (!own.length && !outlines.length) continue;
    const seen = q.outline ? [written(own, q)] : turnsOnto(q, first).map((v) => written(own, q, v));
    if (seen.some((o) => sameOutlines(o, outlines))) continue;
    differ = true; under.push(...(seen[0] || []));
  }
  return differ ? { outlines: [], under, differ } : { outlines, under: [], differ };
}
