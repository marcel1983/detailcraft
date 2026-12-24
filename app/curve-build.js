/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-build.js — what build.js needs of a member of several runs or a helix (curve-shape.js): what a connection sees of it, and the part it is cut to. No DOM.
 *
 * A connection's generator works on straight members. So for each connection the curved ones it looks at are shown to it as the straight member that touches
 * them where the joint is: the piece's own direction there, its own section axes. What it makes then fits the steel, and is put back on the real piece:
 *   tangentDrafts(state, c, drafts)  → the drafts for connection c (the same Map when none of them is curved)
 *   endFrame(m, end)                 → { o, x, u, v } at an end: o the end point, x the way the member runs (start to end). With m.curve.chordCut there, square
 *                                      to the line between the ends
 *   bentJoint(result, drafts)        → a generator's result, with a warning where a member bends within the connection
 *   curvedCut(d, asked)              → { a, b, endCuts, told } where the part starts and ends along the line, its cut ends (geom.js endX), and what to say
 *   offTangent(m, end, l)            → how far the piece leaves that straight member within l of the end (mm)
 * The one arc of curve.js is not here: its connections see its chord, as they always have.
 */
import { lineOf, at, pointOn } from './curve-line.js';
import { lineOfMember, rotationTo } from './curve-shape.js';
import { frame, add, mul, sub, dot, norm, cross, len, cutFace } from './geom.js';
import { kindHas, kindAsk, membersOf } from './conn-kinds.js';
import { t } from './i18n.js';
import { saddleFace, saddleX, saddleMisses } from './saddle.js';

export const isCurved = (m) => !!m?.curve?.kind;
const cutsChord = (m, end) => m.curve.chordCut === 'both' || m.curve.chordCut === end;

export function endFrame(m, end) {
  const W = lineOfMember(m), q = W.at(end === 'start' ? 0 : W.dev);
  if (!cutsChord(m, end)) return { o: q.p, x: q.x, u: q.u, v: q.v };
  const x = W.F.x, v0 = sub(q.v, mul(x, dot(q.v, x))), v = len(v0) > 0.1 ? norm(v0) : norm(sub(W.F.v, mul(x, dot(W.F.v, x))));
  return { o: q.p, x, u: cross(v, x), v };
}
/** The straight member that touches the piece at s (or at an end, `end`): a draft as build.js makes them. */
function touching(d, end, s) {
  const W = lineOfMember(d.m), q = end ? endFrame(d.m, end) : (({ p, x, u, v }) => ({ o: p, x, u, v }))(W.at(s)), l = W.dev, x0 = end === 'start' ? 0 : end === 'end' ? l : s;
  const start = add(q.o, mul(q.x, -x0)), stop = add(q.o, mul(q.x, l - x0));
  const { curve, ...m } = d.m;
  return { ...d, m: { ...m, start: end === 'start' ? d.m.start : start, end: end === 'end' ? d.m.end : stop, rotation: rotationTo(start, stop, q.v), position: 'middle' }, frame: { o: start, x: q.x, u: q.u, v: q.v, len: l }, voff: 0, touch: { W, s: x0, o: q.o, x: q.x } };
}
/** Where two members' lines come nearest, along the first: its own nearest places to points of the other, closed in on. */
function meetAt(W, O) {
  let lo = 0, hi = O.dev, best = 0;
  for (let k = 0; k < 4; k++) { let d = Infinity, i0 = 0; const n = 24; for (let i = 0; i <= n; i++) { const e = W.nearest(O.at(lo + (hi - lo) * i / n).p).d; if (e < d) { d = e; i0 = i; } } best = lo + (hi - lo) * i0 / n; const step = (hi - lo) / n; lo = Math.max(0, best - step); hi = Math.min(O.dev, best + step); }
  return W.nearest(O.at(best).p).s;
}

export function tangentDrafts(state, c, drafts) {
  const own = membersOf(c), wide = kindHas(c, 'scans');
  if (wide ? !drafts.curved : !own.some((id) => isCurved(drafts.get(id)?.m))) return drafts;
  const out = new Map(drafts), ends = new Map(own.map((id) => [id, kindAsk(c, 'endAt', state, c, id) || null]));
  const point = (id, end) => { const m = drafts.get(id)?.m; return m && end ? m[end] : null; };
  let joint = null; for (const [id, end] of ends) joint ||= point(id, end);
  for (const [id, d] of drafts) {
    if (!isCurved(d.m) || !(wide || own.includes(id))) continue;
    let end = ends.get(id) || null, s = 0;
    if (!end) {
      const W = lineOfMember(d.m), guest = own.includes(id) ? (kindAsk(c, 'guests', c, id) || []).find((g) => drafts.has(g.id)) : null;
      const P = (guest && guest.end && point(guest.id, guest.end)) || (guest ? null : joint);
      if (P) s = W.nearest(P).s; else if (guest) s = meetAt(W, lineOfMember(drafts.get(guest.id).m)); else { out.delete(id); continue; }
      if (s <= 0.5) end = 'start'; else if (s >= W.dev - 0.5) end = 'end';   // it comes in at the very end
    }
    out.set(id, touching(d, end, s));
  }
  return out;
}

/** What a connection made (build.js generate) on members that bend within it: the same, and said where one leaves the straight line the pieces were made for by more than MUCH. */
const MUCH = 2;
export function bentJoint(r, drafts) {
  const told = [];
  for (const [id, d] of drafts) {
    if (!d.touch) continue; const { W, s, o, x } = d.touch;
    const pts = [...(r.holes || []).filter((h) => h.target === id).map((h) => h.world), ...(r.plates || []).filter((p) => p.attachTo === id && p.start).flatMap((p) => [p.start, p.end])]; let most = 0;
    for (const p of pts) { const l = dot(sub(p, o), x), at = Math.max(0, Math.min(W.dev, s + l)), q = sub(W.at(at).p, o), k = dot(q, x); most = Math.max(most, Math.sqrt(Math.max(0, dot(q, q) - k * k))); }
    if (most > MUCH) told.push(t('curve.warn.bent-joint', { name: d.m.name || d.m.profile, d: String(Math.round(most)) }));
  }
  return told.length ? { ...r, problems: [...(r.problems || []), ...told] } : r;
}
export function offTangent(m, end, l) {
  const W = lineOfMember(m), E = endFrame(m, end), q = W.at(end === 'start' ? Math.min(l, W.dev) : Math.max(0, W.dev - l)).p, d = sub(q, E.o);
  return Math.sqrt(Math.max(0, dot(d, d) - dot(d, E.x) ** 2));
}

/**
 * The part of a curved draft d: asked { start, end } each { by: a connection's setback, plane: a mitre's { p, n } or null, cut: an end cut of the member or null }.
 * Each end is a plane, set on the end's own frame, and the steel stops where its fibers meet it. Where the piece is straight there (or as good as: the plane
 * is less than FLAT off square) it is a cut of the bar like any other; else it is trimmed once it is rolled (`plane`).
 */
const FLAT = 0.5;
export function curvedCut(d, asked) {
  const m = d.m, P = d.profile, W = lineOfMember(m), L = W.L, F = d.frame, told = [], ends = {}, w = P.width / 2, h = P.depth / 2, box = [[-w, -h], [w, -h], [w, h], [-w, h]], home = (p) => { const q = sub(p, F.o); return [dot(q, F.x), dot(q, F.u), dot(q, F.v)]; }, way = (q) => [dot(q, F.x), dot(q, F.u), dot(q, F.v)];
  for (const end of ['start', 'end']) {
    const { by, plane, cut } = asked[end], E = endFrame(m, end), E0 = { ...E, len: W.dev }, s0 = end === 'start' ? 0 : L.dev, dir = end === 'start' ? 1 : -1, chord = cutsChord(m, end);
    let face = { c: dir * by, ku: 0, kv: 0 }, saddle = null;   // x = c + ku·u + kv·v along E from the end point
    if (plane) {
      const nx = dot(plane.n, E.x);
      if (end === 'start' ? nx > -0.1 : nx < 0.1) { told.push('build.err.cut-plane'); return { error: 'build.err.cut-plane' }; }
      face = { c: dot(plane.n, sub(plane.p, E.o)) / nx, ku: -dot(plane.n, E.u) / nx, kv: -dot(plane.n, E.v) / nx };
    } else if (cut?.kind === 'saddle') {
      if (P.kind !== 'CHS') told.push('build.err.saddle-round');
      else {
        const S = saddleFace(cut, dir * by), xs = P.loops.flatMap((l) => l.map(([u, v]) => saddleX(S, u, v)));
        if (P.loops[0].some(([u, v]) => saddleMisses(S, u, v))) told.push('build.warn.saddle-miss');
        if (cut.d + 2 * cut.gap < P.depth - 0.01) told.push('build.warn.saddle-wider');
        const deep = Math.max(...xs) - Math.min(...xs); if (at(L, end === 'start' ? 0.01 : L.dev - 0.01).k && offTangent(m, end, deep) > 1) told.push('curve.warn.saddle');
        saddle = { ...S, cut: { ...cut } }; face = { c: end === 'start' ? Math.min(...xs) : Math.max(...xs), ku: 0, kv: 0 };
      }
    } else if (cut) face = cutFace({ ...cut, back: 0 }, E0, P.width, P.depth, dir * (by + (cut.back || 0))) || face;
    // the plane, and where the four corner fibers of the piece meet it
    const n = sub(E.x, add(mul(E.u, face.ku), mul(E.v, face.kv))), p = add(E.o, mul(E.x, face.c)), pl = home(p), nl = way(n);
    const hit = ([u, v]) => { let s = s0 + face.c + face.ku * u + face.kv * v; for (let i = 0; i < 40; i++) { const off = (x) => { const q = pointOn(L, x, u, v); return (q[0] - pl[0]) * nl[0] + (q[1] - pl[1]) * nl[1] + (q[2] - pl[2]) * nl[2]; }, f = off(s), g = (off(s + 0.01) - off(s - 0.01)) / 0.02; if (Math.abs(g) < 0.05) return NaN; const q = f / g; s -= Math.max(-200, Math.min(200, q)); if (Math.abs(q) < 1e-9) return s; } return NaN; };
    const xs = box.map(hit), mid = hit([0, 0]);
    if (![...xs, mid].every(Number.isFinite) || xs.some((x) => Math.abs(x - s0) > L.dev)) return { error: 'curve.err.trim' };
    const lo = Math.min(...xs), hi = Math.max(...xs), straightThere = isStraight(L, Math.min(lo, s0), Math.max(hi, s0));
    if (saddle) ends[end] = { at: s0 + face.c, saddle };
    else if (hi - lo < (straightThere ? 1e-6 : FLAT) && !(chord && hi - lo > 0.01)) ends[end] = { at: end === 'start' ? hi : lo };   // square to the piece
    else {
      const ku = (xs[1] + xs[2] - xs[0] - xs[3]) / (4 * w), kv = (xs[2] + xs[3] - xs[0] - xs[1]) / (4 * h), c = (xs[0] + xs[1] + xs[2] + xs[3]) / 4;
      ends[end] = { at: end === 'start' ? lo : hi, c, ku, kv, ...(straightThere ? {} : { plane: { pl, nl } }) };
    }
  }
  const a = ends.start.at, b = ends.end.at;
  if (b - a < 1) return { error: 'build.err.cut-to-nothing' };
  const o = at(L, a).p, face = (e) => {
    if (e.saddle) return { x0: e.at - a, ku: 0, kv: 0, saddle: { ...e.saddle, P: [e.saddle.P[0] + (e === ends.end ? L.dev : 0) - a, e.saddle.P[1], e.saddle.P[2]] } };
    return e.c === undefined ? null : { x0: e.c - a, ku: e.ku, kv: e.kv, ...(e.plane ? { plane: { p: e.plane.pl.map((v, i) => r6(v - o[i])), n: e.plane.nl.map((v) => r9(v)) } } : {}) };
  };
  const s = face(ends.start), e = face(ends.end), point = (q) => add(F.o, add(mul(F.x, q[0]), add(mul(F.u, q[1]), mul(F.v, q[2]))));
  return { a, b, endCuts: s || e ? { start: s, end: e } : null, told, start: point(o), end: point(at(L, b).p) };
}
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;
const isStraight = (L, a, b) => L.segs.every((g, i) => !g.k || g.s1 <= a + 1e-6 || g.s0 >= b - 1e-6);

/** The curve of a part that runs from a to b along its member's line, and the frame it stands in (geom.js). */
export function partFrame(d, a, b, start) {
  const c = { ...d.m.curve, a, dev: b - a };
  return { curve: c, frame: { o: start, x: d.frame.x, u: d.frame.u, v: d.frame.v, len: b - a, bent: c } };
}
