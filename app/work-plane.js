/* SPDX-License-Identifier: Apache-2.0 */
/**
 * work-plane.js — the planes a person draws in: of a level, of a grid line, through three points, on a face of the steel, or kept with a name
 * (state.workPlanes). No DOM. Millimeters.
 *
 *   PLANE = { key, o, u, v, n }     o its zero, u and v its two axes (right and up when one looks at it), n = u × v toward the eye
 *   workPlanes: [{ id: 'p<n>', name, o, u, n, depth?, sheet?: true }]     fixed: a plane does not follow the steel it was made from. sheet: an elevation of
 *                                                                        it is in the drawing set; depth: how far that one, and the view, look each side
 *   makePlane(o, u, n)              square axes from a zero, about a first axis and a normal; null when they say nothing
 *   levelPlane(level), linePlane(LINE)      LINE of grids.js; u runs along the line, v is up, seen as its elevation is
 *   throughPoints(a, b, c)          zero at a; the first axis toward b (level, in an upright plane); null when the three are in one line
 *   facePlane(part, p) → PLANE | { why }     the flat face of a built part nearest to p (d: how far). The first axis runs along the member (level when the face is upright)
 *   planeAt(state, key) → PLANE | null       'z:<level index>', 'x:1', 'y:A', 'a3:x:11', 'p7'
 *   toPlane(P, p) → [a, b, c]       c: off the plane, toward the eye;  fromPlane(P, a, b, c = 0);  onPlane(P, p): brought square onto it
 *   upright(P), level(P), about(P)  is it plumb, is it level, the way it looks in words' fills { turn, slope }
 *   snapIn(P, raw, points, spots, project, { px, step })     a drag's offset within the plane, as transform.js snapOffset does across a level
 *   cleanPlane(raw) → { plane } | { why };  putPlane(state, raw, id, nextId), dropPlane(state, id);  readPlanes(j, uid) → { list, dropped }
 */
import { add, sub, mul, dot, cross, len, norm, toLocal, toWorld } from './geom.js';
import { cleanElevDepth } from './elevdepth.js';
import { lineByKey } from './grids.js';
import { t } from './i18n.js';
import { partLine } from './curve-part.js';   // a rolled member

export const PLANES_MOST = 200;
const FLAT = 1e-6, near0 = (v) => (Math.abs(v) < 1e-9 ? 0 : v), tidy = (a) => a.map(near0);
const words = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

export function makePlane(o, u, n) {
  const N = norm(n), U0 = sub(u, mul(N, dot(u, N)));
  if (![...o, ...u, ...n].every(Number.isFinite) || len(n) < FLAT || len(U0) < FLAT * Math.max(1, len(u))) return null;
  const U = tidy(norm(U0)), Z = tidy(N);
  return { o: [...o], u: U, v: tidy(cross(Z, U)), n: Z };
}
export const upright = (P) => Math.abs(P.n[2]) < 1e-4;
export const level = (P) => Math.abs(P.n[2]) > 1 - 1e-8;
/** The axes a person expects: up is up in an upright plane; a level or a sloping one is seen from above. */
function settled(o, u, n) {
  const N = norm(n);
  if (Math.abs(N[2]) < 1e-4) { const side = norm([N[0], N[1], 0]); return makePlane(o, cross([0, 0, 1], side), side); }
  return makePlane(o, u, N[2] < 0 ? mul(N, -1) : N);
}
export const levelPlane = (l) => ({ o: [0, 0, l.z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] });
export const linePlane = (L) => ({ o: [L.o[0], L.o[1], 0], u: [L.d[0], L.d[1], 0], v: [0, 0, 1], n: tidy([L.d[1], -L.d[0], 0]) });
export function throughPoints(a, b, c) {
  const u = sub(b, a), w = sub(c, a), n = cross(u, w);
  if (len(u) < 1 || len(w) < 1 || len(n) < 1e-4 * len(u) * len(w)) return null;
  const N = norm(n);
  if (Math.abs(N[2]) >= 1e-4) return settled(a, u, N);
  const P = settled(a, u, N), right = Math.abs(dot(u, P.u)) > 1 ? dot(u, P.u) : dot(w, P.u);   // seen so that the second point, or else the third, is to the right
  return right < 0 ? makePlane(a, mul(P.u, -1), mul(P.n, -1)) : P;
}

/** The flat faces of a part's section as [{ n: [u, v], a, b }], a and b the ends of each side. */
function sides(profile) {
  const out = [];
  for (const loop of profile.loops || []) {
    let area = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const s = area < 0 ? -1 : 1;
    loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 1e-6) out.push({ a, b, L, n: [(b[1] - a[1]) / L * s, -(b[0] - a[0]) / L * s] }); });
  }
  const long = Math.max(0, ...out.map((q) => q.L)), least = Math.min(10, long / 4);
  return out.filter((q) => q.L >= least);
}
const apart = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); return Math.hypot(a[0] + d[0] * k - p[0], a[1] + d[1] * k - p[1]); };
export function facePlane(part, p) {
  if (part.bends || part.shell) return { why: 'bent' };
  if (part.curve) return rolledFace(part, p);
  const f = part.frame, q = toLocal(f, p, part.voff || 0), uv = [q.u, q.v], out = (n) => add(mul(f.u, n[0]), mul(f.v, n[1]));
  let best = null;
  const offer = (d, n, on) => { if (!best || d < best.d - 0.01) best = { d, n, on }; };
  if (part.profile.kind === 'CHS') { const r = Math.hypot(...uv); if (r > 1) { const n = uv.map((v) => v / r), R = part.profile.depth / 2; offer(Math.abs(r - R), out(n), toWorld(f, 0, n[0] * R, n[1] * R, part.voff || 0)); } }
  else if (part.outline) {   // a shaped plate: its two faces and its straight edges
    const T = part.profile.t / 2;
    for (const s of [-1, 1]) offer(Math.abs(q.v - s * T), mul(f.v, s), toWorld(f, 0, 0, s * T, part.voff || 0));
    const pts = part.outline.pts || []; let area = 0; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; });
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (a[2] || L < 5) return; const s = area < 0 ? -1 : 1, n = [(b[1] - a[1]) / L * s, -(b[0] - a[0]) / L * s]; offer(apart([q.x, q.u], a, b), add(mul(f.x, n[0]), mul(f.u, n[1])), toWorld(f, a[0], a[1], 0, part.voff || 0)); });
  } else for (const s of sides(part.profile)) offer(apart(uv, s.a, s.b), out(s.n), toWorld(f, 0, s.a[0], s.a[1], part.voff || 0));
  if (!part.outline) for (const end of ['start', 'end']) if (!part.endCuts?.[end]) offer(Math.abs(q.x - (end === 'start' ? 0 : part.length)), mul(f.x, end === 'start' ? -1 : 1), toWorld(f, end === 'start' ? 0 : part.length, 0, 0, part.voff || 0));
  if (!best || best.d > 25) return { why: 'none' };
  // the zero: the middle of the member's nearer end, brought onto the face; the first axis from there along the member
  const N = norm(best.n), along = Math.abs(dot(f.x, N)) > 0.99 ? (Math.abs(dot(f.v, N)) > 0.5 ? f.u : f.v) : f.x, base = toWorld(f, 0, 0, 0, part.voff || 0), far = toWorld(f, part.length, 0, 0, part.voff || 0);
  const P0 = Math.abs(N[2]) < 1e-4 ? settled(base, along, N) : makePlane(base, along, N);
  if (!P0) return { why: 'none' };
  let P = P0, o = base;
  if (Math.abs(N[2]) >= 1e-4 && P.v[1] + P.v[0] * 1e-3 < 0 && Math.abs(N[2]) > 0.99) { P = makePlane(base, mul(along, -1), N); o = far; }   // a level face: the second axis to the north, as on a plan
  else if (dot(P.u, f.x) < -0.5 || (Math.abs(dot(P.u, f.x)) <= 0.5 && base[2] > far[2])) o = far;
  const at = sub(o, mul(N, dot(sub(o, best.on), N)));
  return { ...makePlane(at, P.u, N), d: best.d };
}

/** On a rolled member: the face there, as a plane that touches it where one clicked, its zero there; round: true when the face curves away from it. */
function rolledFace(part, p) {
  const W = partLine(part), s = Math.max(0, Math.min(W.dev, W.nearest(p).s)), e = s < 30 ? 'start' : s > W.dev - 30 ? 'end' : null, S = W.at(e === 'start' ? 0 : e === 'end' ? W.dev : s), no = { start: true, end: true };
  if (e && !part.endCuts?.[e]) no[e] = null;
  const F = facePlane({ ...part, curve: null, voff: 0, length: 0, endCuts: no, frame: { o: S.p, x: S.x, u: S.u, v: S.v, len: 1 } }, p); if (F.why) return F;
  const a = dot(F.n, S.u), b = dot(F.n, S.v); if (Math.abs(dot(F.n, S.x)) > 0.9) return F;
  const n0 = add(mul(S.u, a), mul(S.v, b)), c0 = dot(n0, S.p), flat = [0, 0.13, 0.31, 0.5, 0.69, 0.87, 1].every((k) => { const Q = W.at(k * W.dev), n = add(mul(Q.u, a), mul(Q.v, b)); return dot(n, n0) > 1 - 1e-9 && Math.abs(dot(n0, Q.p) - c0) < 0.01; });
  return flat ? F : { ...F, round: true };
}

export function planeAt(state, key) {
  const k = String(key || '');
  if (/^z:\d+$/.test(k)) { const l = state.levels[Number(k.slice(2))]; return l ? { key: k, ...levelPlane(l) } : null; }
  if (/^p\d+$/.test(k)) { const w = (state.workPlanes || []).find((p) => p.id === k); return w ? { key: k, ...makePlane(w.o, w.u, w.n), depth: w.depth, name: w.name } : null; }
  const L = lineByKey(state, k);
  return L && L.kind === 'line' ? { key: k, ...linePlane(L), depth: L.depth, line: L } : null;
}
export const toPlane = (P, p) => { const d = sub(p, P.o); return [dot(d, P.u), dot(d, P.v), dot(d, P.n)]; };
const R3 = (v) => Math.round(v * 1000) / 1000 + 0;
export const fromPlane = (P, a, b, c = 0) => add(add(P.o, mul(P.u, a)), add(mul(P.v, b), mul(P.n, c))).map(R3);
export const onPlane = (P, p) => sub(p, mul(P.n, dot(sub(p, P.o), P.n))).map(R3);
export function about(P) { const slope = Math.acos(Math.min(1, Math.abs(P.n[2]))) * 180 / Math.PI, turn = Math.atan2(P.u[1], P.u[0]) * 180 / Math.PI; return { slope: Math.round(slope * 100) / 100, turn: Math.round(turn * 100) / 100 + 0 }; }

export function snapIn(P, raw, points, spots, project, { px = 18, step = 10 } = {}) {
  let best = null;
  const seen = spots.map((n) => ({ n, s: project(n) })).filter((q) => !q.s.behind);
  for (const p of points) {
    const s = project(add(p, raw)); if (s.behind) continue;
    for (const q of seen) {
      const d = sub(q.n, p); if (Math.abs(dot(d, P.n)) > 0.5) continue;   // not reachable within the plane
      const k = Math.hypot(q.s.x - s.x, q.s.y - s.y); if (k <= px && (!best || k < best.k)) best = { k, d, n: q.n, p };
    }
  }
  if (best) return { offset: best.d.map(R3), node: best.n, point: best.p };
  const by = (w) => Math.round(dot(raw, w) / step) * step;
  return { offset: add(mul(P.u, by(P.u)), mul(P.v, by(P.v))).map(R3), node: null, point: null };
}

// ---- kept with a name ----

export function cleanPlane(raw) {
  if (!raw || typeof raw !== 'object') return { why: 'shape' };
  const name = words(raw.name), vec = (a, m) => (Array.isArray(a) && a.length === 3 && a.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m) ? a : null);
  if (!name) return { why: 'name' };
  const o = vec(raw.o, 1e7), u = vec(raw.u, 1e4), n = vec(raw.n, 1e4), P = o && u && n && makePlane(o, u, n);
  if (!P) return { why: 'shape' };
  const depth = cleanElevDepth(raw.depth), r = (a) => a.map((v) => Math.round(v * 1e9) / 1e9 + 0);
  return { plane: { name, o: P.o.map(R3), u: r(P.u), n: r(P.n), ...(depth !== null ? { depth } : {}), ...(raw.sheet === true ? { sheet: true } : {}) } };
}
export function putPlane(state, raw, id, nextId) {
  const list = state.workPlanes || [], was = id ? list.find((p) => p.id === id) : null;
  if (id && !was) throw new Error(t('wp.err.gone'));
  const r = cleanPlane(raw); if (r.why) throw new Error(t('wp.err.' + r.why));
  if (list.some((p) => p !== was && p.name.toLowerCase() === r.plane.name.toLowerCase())) throw new Error(t('wp.err.twice', { name: r.plane.name }));
  if (!was && list.length >= PLANES_MOST) throw new Error(t('wp.err.many', { max: PLANES_MOST }));
  const rec = { id: was ? was.id : nextId(), ...r.plane };
  state.workPlanes = was ? list.map((p) => (p === was ? rec : p)) : [...list, rec];
  return rec;
}
export function dropPlane(state, id) { state.workPlanes = (state.workPlanes || []).filter((p) => p.id !== id); if (!state.workPlanes.length) delete state.workPlanes; }
export function readPlanes(j, uid) {
  const raw = Array.isArray(j.workPlanes) ? j.workPlanes : [], list = [], names = new Set(); let dropped = Math.max(0, raw.length - PLANES_MOST);
  for (const x of raw.slice(0, PLANES_MOST)) { const { plane } = cleanPlane(x); if (!plane || names.has(plane.name.toLowerCase())) { dropped++; continue; } names.add(plane.name.toLowerCase()); list.push({ id: uid(x.id, 'p'), ...plane }); }
  return { list, dropped };
}
