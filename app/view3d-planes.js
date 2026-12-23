/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view3d-planes.js — what view3d.js draws of the further grids (grids.js) and of the work plane (work-plane.js), and how it looks square at a plane.
 *
 *   drawMoreGrids(view, state)        their lines, arcs and bubbles, into view.root and view.box
 *   drawWorkPlane(view)               view.workPlane { …PLANE, name } as a see-through sheet with a frame, its two axes and its name, into view.overlay
 *   drawElevationMarks(view)          in an elevation: the lines that pass the plane as plumb ones with their bubbles, and the levels, in place of the marks
 *                                     made for looking from above. A lettered line of a model with one grid is left as it always was
 *   shownSpan(view, P)                as planeSpan, of what is within the depth of the view only
 *   planeCuts(P, depth) → [{ n, d }]  the two cuts of an elevation of a plane, `depth` mm each side; kept where n·p + d ≥ 0
 *   planeSpan(view, P) → { mid: [a, b, 0], w, h }   what the model takes on the plane, in its axes (mm)
 */
import * as THREE from 'three';
import { gridsOf, linesOf, levelsFor, straightLines } from './grids.js';
import { toPlane, fromPlane, upright, linePlane } from './work-plane.js';
import { dot } from './geom.js';

const PAD = 1500, BUBBLE = 700, v3 = (a) => new THREE.Vector3(...a);

/** The points of an arc of a ring, `past` mm further at each end when it does not go all the way round. */
export function arcPoints(l, past = 0) {
  const more = l.full ? 0 : past / l.r, a = l.full ? l.a0 : l.a0 - more, b = l.full ? l.a0 + Math.PI * 2 : l.a1 + more, n = Math.max(2, Math.ceil((b - a) / (Math.PI / 36)));
  return Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [l.c[0] + l.r * Math.cos(t), l.c[1] + l.r * Math.sin(t)]; });
}
export function drawMoreGrids(view, state) {
  const mark = (o) => { o.userData.gridMark = true; view.root.add(o); };
  for (const G of gridsOf(state)) {
    if (G.main) continue;
    const levels = levelsFor(G, state), lines = linesOf(G);
    levels.forEach((lv, i) => {
      const pts = [], seg = (a, b) => { pts.push(a[0], a[1], lv.z, b[0], b[1], lv.z); for (const p of [a, b]) view.box.expandByPoint(new THREE.Vector3(p[0], p[1], lv.z)); };
      for (const l of lines) {
        if (l.kind === 'arc') { const p = arcPoints(l, PAD); for (let k = 0; k + 1 < p.length; k++) seg(p[k], p[k + 1]); continue; }
        const low = l.ray ? 0 : PAD; seg([l.a[0] - l.d[0] * low, l.a[1] - l.d[1] * low], [l.b[0] + l.d[0] * PAD, l.b[1] + l.d[1] * PAD]);
        if (i) continue;
        const far = PAD + BUBBLE, p = l.ray ? [l.b[0] + l.d[0] * far, l.b[1] + l.d[1] * far] : [l.a[0] - l.d[0] * far, l.a[1] - l.d[1] * far];
        mark(view.bubble(l.say, [...p, lv.z]));
      }
      if (!i) for (const l of lines) if (l.kind === 'arc') { const t = l.full ? l.a0 + (G.x[1].at - G.x[0].at) * Math.PI / 360 : l.a0 - (PAD + BUBBLE) / l.r; mark(view.bubble(l.say, [l.c[0] + l.r * Math.cos(t), l.c[1] + l.r * Math.sin(t), lv.z])); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      mark(new THREE.LineSegments(geo, i ? view.mats.gridFaint : view.mats.grid));
    });
  }
}

export const planeCuts = (P, depth) => { const c = dot(P.n, P.o); return [{ n: P.n.map((v) => -v), d: c + depth }, { n: [...P.n], d: depth - c }]; };
export function planeSpan(view, P) {
  const b = view.box, at = b.isEmpty() ? [[-5000, -5000, 0], [5000, 5000, 3000]] : [[b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z]], lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (let i = 0; i < 8; i++) { const q = toPlane(P, [at[i & 1][0], at[(i >> 1) & 1][1], at[(i >> 2) & 1][2]]); for (const k of [0, 1]) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } }
  return { mid: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0], w: hi[0] - lo[0], h: hi[1] - lo[1], lo, hi };
}

/** The plane the elevation looks at, when it needs marks of its own; or null. */
const ownMarks = (view) => (view.mode !== 'elevation' ? null : view.modeOpts.grid ? (view.state?.moreGrids ? linePlane({ o: [0, view.modeOpts.grid.at], d: [1, 0] }) : null) : view.modeOpts.plane || null);
export function shownSpan(view, P) {
  const d = view.elevDepth(), lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], put = (a) => { for (const k of [0, 1]) { lo[k] = Math.min(lo[k], a[k]); hi[k] = Math.max(hi[k], a[k]); } };
  for (const n of view.activeNodes()) put(toPlane(P, n.p));
  for (const r of view.inc?.parts?.values() || []) { const b = r.wbox, at = [[b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z]], q = Array.from({ length: 8 }, (_, i) => toPlane(P, [at[i & 1][0], at[(i >> 1) & 1][1], at[(i >> 2) & 1][2]])), c = q.map((a) => a[2]); if (Math.min(...c) <= d && Math.max(...c) >= -d) q.forEach(put); }
  if (!(hi[0] - lo[0] > 500)) return planeSpan(view, P);
  return { mid: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0], w: hi[0] - lo[0] + 3000, h: Math.max(hi[1] - lo[1] + 3000, 3000), lo, hi };
}
export function drawElevationMarks(view) {
  const P = ownMarks(view), G = view.elevMarks; view.clearGroup(G);
  view.root.traverse((o) => { if (o.userData.gridMark) { if (P) o.visible = false; else if (typeof o.userData.levelZ !== 'number') o.visible = true; } });
  if (view.nodePoints) view.nodePoints.visible = !P;
  if (!P || !view.state) return;
  const s = view.state, at = view.activeNodes();
  if (at.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((n) => n.p), 3)); G.add(new THREE.Points(g, view.mats.node)); }
  if (!upright(P) || !s.levels.length) return;
  const z0 = s.levels[0].z, z1 = s.levels[s.levels.length - 1].z, by = [];
  for (const l of straightLines(s)) {   // where it passes the plane, when it does so on its own length
    const q = l.d[0] * P.n[0] + l.d[1] * P.n[1]; if (Math.abs(q) < 1e-6) continue;
    const t = ((P.o[0] - l.o[0]) * P.n[0] + (P.o[1] - l.o[1]) * P.n[1]) / q, p = [l.o[0] + l.d[0] * t, l.o[1] + l.d[1] * t], e = [l.a, l.b].map((v) => (v[0] - l.o[0]) * l.d[0] + (v[1] - l.o[1]) * l.d[1]);
    if (t < Math.min(...e) - PAD || t > Math.max(...e) + PAD) continue;
    const u = toPlane(P, [...p, 0])[0], near = by.find((b) => Math.abs(b.u - u) < 1); if (near) near.say += ' ' + l.say; else by.push({ u, p, say: l.say });
  }
  const pts = [], line = (a, b) => pts.push(...a, ...b), span = shownSpan(view, P), u0 = Math.min(span.lo[0], ...by.map((b) => b.u)) - PAD, u1 = Math.max(span.hi[0], ...by.map((b) => b.u)) + PAD;
  for (const b of by) { line([...b.p, z0 - 1700], [...b.p, z1 + 800]); G.add(view.bubble(b.say, [...b.p, z0 - 2050])); }
  for (const l of s.levels) { line(fromPlane(P, u0, l.z - P.o[2]), fromPlane(P, u1, l.z - P.o[2])); G.add(view.label(l.name + ' (' + Math.round(l.z) + ')', fromPlane(P, u1 + 200, l.z - P.o[2]), 'start')); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); G.add(new THREE.LineSegments(geo, view.mats.gridFaint));
}

const COLOR = 0xb0168f;   // no other thing of the view has it
export function drawWorkPlane(view) {
  const P = view.workPlane; if (!P) return;
  const { lo, hi, w, h } = planeSpan(view, P), pad = Math.max(500, Math.min(2000, Math.max(w, h) * 0.04)), at = (a, b) => v3(fromPlane(P, a, b));
  const c = [at(lo[0] - pad, lo[1] - pad), at(hi[0] + pad, lo[1] - pad), at(hi[0] + pad, hi[1] + pad), at(lo[0] - pad, hi[1] + pad)], M = view.mats;
  M.wpSheet ||= new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false });
  M.wpLine ||= new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.9, depthTest: false });
  const put = (o, order = 18) => { o.renderOrder = order; view.overlay.add(o); return o; }, geo = (pts) => new THREE.BufferGeometry().setFromPoints(pts);
  put(new THREE.Mesh(geo([c[0], c[1], c[2], c[0], c[2], c[3]]), M.wpSheet), 1);
  put(new THREE.LineLoop(geo(c), M.wpLine));
  // the two axes, from its zero (or from the nearest place of the sheet to it)
  const L = Math.max(600, Math.min(3000, Math.max(w, h) * 0.12)), clamp = (v, k) => Math.max(lo[k] - pad, Math.min(hi[k] + pad - L, v)), o = [clamp(0, 0), clamp(0, 1)], t = L * 0.12;
  put(new THREE.LineSegments(geo([[o[0], o[1]], [o[0] + L, o[1]], [o[0] + L, o[1]], [o[0] + L - t, o[1] + t / 2], [o[0] + L, o[1]], [o[0] + L - t, o[1] - t / 2],
    [o[0], o[1]], [o[0], o[1] + L], [o[0], o[1] + L], [o[0] + t / 2, o[1] + L - t], [o[0], o[1] + L], [o[0] - t / 2, o[1] + L - t]].map(([a, b]) => at(a, b))), M.wpLine));
  const say = (text, a, b, size) => { const s = view.label(text, fromPlane(P, a, b), 'center', size); s.material.color.set(COLOR); put(s, 25); };
  say('x′', o[0] + L * 1.12, o[1], L * 0.16); say('y′', o[0], o[1] + L * 1.12, L * 0.16);   // i18n-ignore (axes)
  if (P.name) { const s = view.label(P.name, fromPlane(P, lo[0] - pad, hi[1] + pad), 'start', Math.max(300, L * 0.18)); s.center.set(0, -0.2); s.material.color.set(COLOR); put(s, 25); }
}
