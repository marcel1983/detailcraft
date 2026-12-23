/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-picture.js — the picture of a joint tried in the editor of the user's connections (own-trial.js): hidden lines removed, seen from a side. No DOM. Millimeters.
 *
 *   jointPicture(tried, { view, yaw, far, piece, mark }) → { box: [x0, y0, x1, y1], lines, cuts, breaks: [[p, q]], glow: [ring], marks: [[p, q]], at(x, y) → key of the piece there | null } or null
 *     view    'side' | 'front' | 'top' | 'space'; yaw: degrees the eye goes round, in space
 *     far     true: from the side, seen from the other side
 *     piece   the key of the piece, or of the group of bolts, to show in color
 *     mark    { axis, at }: a plane of the joint square to `axis`, drawn as a line where the view looks along it
 *   bestSide(tried) → { yaw, far }      the way that shows most of the pieces
 */
import { add, sub, mul, dot, cross, norm, toWorld } from './geom.js';
import { partSolid, boltSolids, viewOf } from './solidview.js';
import { world } from './own-frame.js';

const UP = [0, 0, 1], RAD = Math.PI / 180;
/** Away from the support, level: the way every view is named by. */
function outward(J) {
  const x = J.axes.x, l = Math.abs(x[2]) > 0.7 ? J.axes.z : x; return Math.hypot(l[0], l[1]) < 0.1 ? [1, 0, 0] : norm([l[0], l[1], 0]);
}
export function axesOf(J, view, yaw = 35, far = false) {
  const out = outward(J), left = cross(UP, out);
  if (view === 'side') return far ? { R: mul(out, -1), U: UP, N: cross(UP, out) } : { R: out, U: UP, N: cross(out, UP) };
  if (view === 'front') return { R: left, U: UP, N: out };
  if (view === 'top') return { R: out, U: left, N: UP };
  const a = yaw * RAD, e = 24 * RAD, h = add(mul(out, Math.cos(a)), mul(left, -Math.sin(a))), N = add(mul(h, Math.cos(e)), mul(UP, Math.sin(e))), R = norm(cross(UP, N));
  return { R, U: cross(N, R), N };
}
export function jointPicture(tried, { view = 'space', yaw = 35, far = false, piece = null, mark = null } = {}) {
  const { built, J, id } = tried; if (!J) return null;
  const { R, U, N } = axesOf(J, view, yaw, far), o = J.o, P2 = (p) => { const d = sub(p, o); return [dot(d, R), dot(d, U)]; };
  const mine = built.parts.filter((p) => p.conn === id), members = Object.values(J.roles).map((d) => built.byId.get(d.m.id)).filter(Boolean), bolts = built.bolts.filter((b) => b.conn === id);
  const all = [...members, ...mine].map((p) => ({ p, s: partSolid(p) })), pts = [];
  for (const { p, s } of all) if (p.conn === id) for (const f of s.ends) for (const l of f.loops) for (const q of l) pts.push(P2(q));
  // the members' sections where they meet, so that a joint of small pieces still shows what it holds
  for (const p of members) { const e = Object.values(J.mains || {}).find((m) => m.P.m.id === p.id), w = p.profile.width / 2, h = p.profile.depth / 2; for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (e) pts.push(P2(toWorld(p.frame, e.end === 'start' ? 0 : p.length, i * w, k * h, p.voff || 0))); else { const along = dot(sub(o, p.frame.o), p.frame.x); pts.push(P2(toWorld(p.frame, along, i * w, k * h, p.voff || 0))); } }
  for (const b of bolts) pts.push(P2(b.head), P2(add(b.head, mul(b.axis, Math.min(b.length, 150)))));
  let win = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]; const m = 0.12 * Math.max(win[1] - win[0], win[3] - win[2], 100) + 40; win = [win[0] - m, win[1] + m, win[2] - m, win[3] + m];
  const v = viewOf([...all.map((x) => x.s), ...bolts.flatMap(boltSolids)], { o, R, U, N, win, step: 12 });
  const glow = [], key = piece && id + '.' + piece, hit = all.find((x) => x.p.id === key);
  if (hit) for (const f of hit.s.faces) if (dot(f.n, N) !== 0) glow.push(f.loops[0].map(P2));
  const lit = tried.state.ownConns[0].bolts.find((g) => g.key === piece), marks = [];
  if (lit) for (const b of bolts) if (near(b, lit, J, tried)) { const r = b.d * 0.9, a = P2(b.head), e = P2(add(b.head, mul(b.axis, b.length))); glow.push([[a[0] - r, a[1] - r], [e[0] + r, a[1] - r], [e[0] + r, e[1] + r], [a[0] - r, e[1] + r]]); }
  if (mark && Math.abs(dot(J.axes[mark.axis], N)) < 0.05) {
    const i = ['x', 'y', 'z'].indexOf(mark.axis), q = [0, 0, 0]; q[i] = mark.at; const c = P2(world(J, q)), a = [dot(J.axes[mark.axis], R), dot(J.axes[mark.axis], U)], d = [-a[1], a[0]], L = Math.max(win[1] - win[0], win[3] - win[2]); if (Math.hypot(...a) > 0.95) marks.push([[c[0] - d[0] * L, c[1] - d[1] * L], [c[0] + d[0] * L, c[1] + d[1] * L]]);
  }
  return { box: [win[0], win[2], win[1], win[3]], lines: v.lines, cuts: v.cut, breaks: v.breaks, glow, marks, at: (x, y) => { const got = v.top(x, y); return typeof got === 'string' && got.startsWith(id + '.') ? got.slice(id.length + 1) : null; } };
}
/** Is bolt b one of group g? By its axis, size and what it goes through. */
function near(b, g, J, tried) {
  if (Math.abs(dot(b.axis, J.axes[g.axis])) < 0.99) return false;
  const p = g.through.find((q) => /^p\d/.test(q.on)), part = p && tried.built.byId.get(tried.id + '.' + p.on); if (!part) return true;
  return part.holes.some((h) => { const w = toWorld(part.frame, h.x, h.face === 'web' ? 0 : h.y, h.face === 'web' ? h.y : 0, part.voff || 0), d = sub(w, b.head), a = dot(d, b.axis); return Math.hypot(...sub(d, mul(b.axis, a))) < 1 && a > -60 && a < b.length + 5; });
}
/** Where the eye is best put first: the side on which more of the pieces are seen. */
export function bestSide(tried) {
  const seen = (o) => { const p = jointPicture(tried, o); if (!p) return 0; const [x0, y0, x1, y1] = p.box; let n = 0; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) if (p.at(x0 + (x1 - x0) * i / 24, y0 + (y1 - y0) * j / 24)) n++; return n; };
  return { yaw: seen({ yaw: -35 }) > seen({ yaw: 35 }) ? -35 : 35, far: seen({ view: 'side', far: true }) > seen({ view: 'side' }) };
}
