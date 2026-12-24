/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-build.js — what build.js needs for the pieces of a railing (steelstair/rail-tube.js): a round end that sits on another tube, a tube bent in one piece, a panel with an outline, a panel that is not steel. No DOM.
 *
 *   railPart(q, profile)  → { fields (over the part build.js makes: frame, length, start, end, endCuts, curve, rotation, outline, profile), a0 (how far its start moved), told: [text key …] } or { error: text key }, or
 *                           null: an ordinary piece
 *   railHoles(q, a0, length, plate) → its holes as build.js keeps them (one said from the piece's end is measured from its start)
 *   railFeet(feet, stair, drafts) → { on: [{ key, on (a member's id), size, length, p }] the posts that stand on members of the model the railing was put on, lost (how many stand on none of them) }
 */
import { frame, add, sub, mul, dot, cross, len } from './geom.js';
import { saddleFit, saddleFace, saddleX, saddleMisses } from './saddle.js';
import { curvedCut, partFrame, endFrame } from './curve-build.js';
import { placeAt } from './curve-shape.js';

const unit = (a) => { const l = len(a); return l ? mul(a, 1 / l) : a; }, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, D = 180 / Math.PI;

/** The runs of a line with round bends, and where it stands: the section's v up at its start. */
function bent({ pts, r }) {
  const runs = [], T = pts.slice(1).map((p, i) => unit(sub(p, pts[i]))), up = [0, 0, 1], v0 = Math.abs(T[0][2]) > 0.999 ? null : unit(sub(up, mul(T[0], T[0][2])));
  let V = v0; if (!V) { const q = T.find((t) => Math.abs(t[2]) < 0.999) || [1, 0, 0]; V = unit([q[0], q[1], 0]); }
  const V0 = V; let before = 0;
  for (let i = 0; i < T.length; i++) {
    const L = len(sub(pts[i + 1], pts[i])), th = i + 1 < T.length ? Math.acos(Math.max(-1, Math.min(1, dot(T[i], T[i + 1])))) : 0, t = th ? r[i] * Math.tan(th / 2) : 0, s = L - before - t;
    if (s > 0.01) runs.push({ L: r6(s) }); else if (s < -0.02) return null;
    if (th > 1e-5) {
      const w = unit(sub(T[i + 1], mul(T[i], dot(T[i], T[i + 1])))), U = cross(V, T[i]), a = dot(w, V), b = dot(w, U);
      if (Math.min(Math.abs(a), Math.abs(b)) > 2e-3) return null;   // a bend in one of the section's two planes only
      const strong = Math.abs(a) > Math.abs(b), k = cross(T[i], w), turn = (q) => add(add(mul(q, Math.cos(th)), mul(cross(k, q), Math.sin(th))), mul(k, dot(k, q) * (1 - Math.cos(th))));
      runs.push({ R: r6(r[i]), a: r6(th * D), axis: strong ? 'strong' : 'weak', side: (strong ? a : b) < 0 ? 1 : -1 }); V = unit(turn(V));
    }
    before = t;
  }
  return { curve: { kind: 'runs', runs }, at: placeAt({ kind: 'runs', runs }, pts[0], T[0], V0) };
}

export function railPart(q, profile) {
  const told = [], fields = {};
  if (q.density) fields.profile = { ...profile, density: q.density, mass: profile.mass * q.density / 7850 };
  if (q.shape) return { fields: { ...fields, outline: { pts: q.shape.map((p) => p.map((v) => Math.round(v * 1000) / 1000 + 0)) } }, a0: 0, told };
  if (!q.saddles && !q.line) return Object.keys(fields).length ? { fields, a0: 0, told } : null;
  const cutAt = (F, end) => {   // the saddle cut of one end, or null
    const b = q.saddles?.[end]; if (!b) return null;
    const c = saddleFit({ E: F.o, x: F.x, u: F.u, v: F.v, s: end === 'start' ? 1 : -1 }, b); if (!c) { told.push('stair.sc.prob.rail-cope-flat'); return null; }
    return { ...c, kind: 'saddle', end, gap: 0 };
  };
  if (q.line) {
    const B = bent(q.line); if (!B) return { error: 'stair.sc.prob.rail-bend' };
    const f = frame(B.at.start, B.at.end, B.at.rotation), d = { m: { curve: B.curve, start: B.at.start, end: B.at.end, rotation: B.at.rotation, cuts: [] }, profile, frame: f, voff: 0 };
    const W = endsOf(d), cut = { start: cutAt(W.start, 'start'), end: cutAt(W.end, 'end') };
    const K = curvedCut(d, { start: { by: 0, plane: q.planes?.start || null, cut: cut.start }, end: { by: 0, plane: q.planes?.end || null, cut: cut.end } });
    if (K.error) return { error: K.error };
    const P = partFrame(d, K.a, K.b, K.start);
    return { fields: { ...fields, frame: P.frame, curve: P.curve, length: P.frame.len, start: K.start, end: K.end, endCuts: K.endCuts, rotation: B.at.rotation }, a0: K.a, told: [...told, ...K.told] };
  }
  const f = frame(q.start, q.end, q.rotation), w = profile.width / 2, h = profile.depth / 2, box = [[-w, -h], [w, -h], [w, h], [-w, h]], faces = {}; let a = 0, b = f.len;
  for (const end of ['start', 'end']) {
    const pl = q.planes?.[end], cut = pl ? null : cutAt({ ...f, o: end === 'start' ? q.start : q.end }, end);
    if (pl) {
      const nx = dot(pl.n, f.x); if (end === 'start' ? nx > -0.1 : nx < 0.1) return { error: 'build.err.cut-plane' };
      const F = { c: dot(pl.n, sub(pl.p, f.o)) / nx, ku: -dot(pl.n, f.u) / nx, kv: -dot(pl.n, f.v) / nx }, xs = profile.kind === 'CHS' ? [-1, 1].map((k) => F.c + k * w * Math.hypot(F.ku, F.kv)) : box.map(([u, v]) => F.c + F.ku * u + F.kv * v); if (end === 'start') a = Math.min(...xs); else b = Math.max(...xs); faces[end] = F;
    } else if (cut) {
      const S = saddleFace(cut, end === 'start' ? 0 : f.len), xs = profile.loops.flatMap((l) => l.map(([u, v]) => saddleX(S, u, v)));
      if (cut.d < profile.depth - 0.1 || profile.loops[0].some(([u, v]) => saddleMisses(S, u, v))) told.push('stair.sc.prob.rail-cope-wide');
      if (end === 'start') a = Math.min(...xs); else b = Math.max(...xs); faces[end] = { c: end === 'start' ? a : b, ku: 0, kv: 0, saddle: { ...S, cut } };
    }
  }
  if (b - a < 1) return { error: 'build.err.cut-to-nothing' };
  const o = add(f.o, mul(f.x, a)), face = (F) => (F ? { x0: F.c - a, ku: F.ku, kv: F.kv, ...(F.saddle ? { saddle: { ...F.saddle, P: [F.saddle.P[0] - a, F.saddle.P[1], F.saddle.P[2]] } } : {}) } : null), s = face(faces.start), e = face(faces.end);
  return { fields: { ...fields, frame: { ...f, o, len: b - a }, length: b - a, start: o, end: add(o, mul(f.x, b - a)), endCuts: s || e ? { start: s, end: e } : null }, a0: a, told };
}
const endsOf = (d) => ({ start: endFrame(d.m, 'start'), end: endFrame(d.m, 'end') });

export const railHoles = (q, a0, length, plate) => (q.holes || []).map((h) => ({ face: plate ? 'plate' : h.face, x: Math.round((h.end === 'end' ? length - h.x : h.end === 'start' ? h.x : h.x - a0) * 1000) / 1000, y: h.y, d: h.d, conn: null }));

/** The member a post stands on: of those the person picked, the one whose top is under it. */
export function railFeet(feet, stair, drafts) {
  const out = []; let lost = 0;
  for (const ft of feet || []) {
    let best = null;
    for (const id of stair.on || []) { const d = drafts.get(id); if (!d) continue; const l = sub(ft.p, d.frame.o), x = dot(l, d.frame.x), u = dot(l, d.frame.u), v = dot(l, d.frame.v), far = Math.max(0, -x, x - d.frame.len), side = Math.min(Math.abs(Math.abs(v - (d.voff || 0)) - d.profile.depth / 2) + Math.max(0, Math.abs(u) - d.profile.width / 2), Math.abs(Math.abs(u) - d.profile.width / 2) + Math.max(0, Math.abs(v - (d.voff || 0)) - d.profile.depth / 2)); const e = far + side; if (!best || e < best.e) best = { e, id }; }
    if (best && best.e < 12) out.push({ ...ft, on: best.id }); else lost++;
  }
  return { on: out, lost };
}
