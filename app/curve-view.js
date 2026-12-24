/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-view.js — a member of several runs or a helix (curve-line.js) on the drawings. No DOM.
 *
 *   curvedPrims(part, view, P, tag, STYLE)   → its lines for a plan or an elevation, as drawings.js gaContent gives those of the others (view, P: its own)
 *   bandOf(part, xs, P)                      → { center, loops, width, corners }: its center line at the places xs, its outline (curve-outline.js: the outer one first, then what is
 *                                              open within it), its width as seen (view mm)
 *   besideArc(arc, loops, w)                 → [[x, y, { align, rot }] …] places for a word w wide along a curved line (paper mm): over it and under it, clear of all of the member's
 *                                              own outline as far as the word reaches
 *   laidStraight(asBuilt, main, subs, welds) → { subs, welds }: what is welded on, each moved as one body to where it is on the bar as cut (`main`, curve.js straight), for the shop's
 *                                              views of the assembly. The parts keep their ids; the model's own are not changed
 *
 * Which plan and which elevation: a member whose line stays level is on the plan of its level, cut at the plan's band. One that climbs is dashed by its center line on
 * the plan of the level its highest point is on, as a sloped straight one. One that goes straight up through the level is cut there. An elevation has it, whole,
 * when more than half of its line is within the elevation's band; and cuts it where it goes through the band square to the sheet.
 */
import { rolledPoint, stations, dirAt } from './curve.js';
import { lineOf, reach } from './curve-line.js';
import { seenOutline } from './curve-outline.js';
import { toWorld, toLocal, add, sub, mul, dot } from './geom.js';

const FLANGED = { I: [1, -1], C: [1, -1], T: [1] };

export function bandOf(part, xs, P) {
  const w = part.profile.width / 2, d = part.profile.depth / 2, box = [[-w, -d], [w, -d], [w, d], [-w, d]];
  const center = xs.map((x) => P(rolledPoint(part, x, 0, 0))), hi = [], lo = [], corners = []; let width = 0, n = null;
  xs.forEach((x, i) => {
    // across the line as it is seen there; where it is seen end on, as at the place before
    const a = center[Math.max(0, i - 1)], b = center[Math.min(center.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 0.5 || !n) n = l > 1e-6 ? [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] : [0, 1];
    const c = box.map(([u, v]) => rolledPoint(part, x, u, v)), q = c.map(P), k = q.map((p) => p[0] * n[0] + p[1] * n[1]), top = Math.max(...k), low = Math.min(...k);
    hi.push(q[k.indexOf(top)]); lo.push(q[k.indexOf(low)]); corners.push(...c); width = Math.max(width, top - low);
  });
  return { center, get loops() { return seenOutline(part, xs, P) || [[...hi, ...lo.reverse()]]; }, width, corners };
}

/** Where the line is within the band: [[x0, x1] …] along the part, to 0.1 mm. */
function within(part, z, lo, hi) {
  const xs = stations(part.curve, 0, part.length), inn = (x) => { const v = z(x); return v >= lo - 1e-6 && v <= hi + 1e-6; }, out = []; let from = null;
  const edge = (a, b) => { const was = inn(a); while (b - a > 0.1) { const m = (a + b) / 2; if (inn(m) === was) a = m; else b = m; } return (a + b) / 2; };
  xs.forEach((x, i) => {
    const now = inn(x);
    if (now && from === null) from = i ? edge(xs[i - 1], x) : x;
    if (!now && from !== null) { out.push([from, edge(xs[i - 1], x)]); from = null; }
  });
  if (from !== null) out.push([from, part.length]);
  return out;
}

export function curvedPrims(part, view, P, tag, STYLE) {
  const c = part.curve, L = lineOf(c), f = part.frame, prims = [], at = (x) => rolledPoint({ ...part, endCuts: null }, x, 0, 0), z = (x) => dot(at(x), view.A), all = () => stations(c, 0, part.length);
  const depthOf = (pts) => { const d = pts.map((p) => dot(p, view.N)); return [Math.min(...d), Math.max(...d)]; };
  const home = dot(at(0), view.A), A = [dot(view.A, f.x), dot(view.A, f.u), dot(view.A, f.v)], own = reach(L, A, 0, 0, c.a, c.a), r = reach(L, A, 0, 0, c.a, c.a + part.length).map((v) => v - own[0] + home);
  const say = (band) => ({ along: [band.center[0], band.center[band.center.length - 1]], arc: band.center, across: band.width });
  const cutAt = (x) => { for (const loop of part.profile.loops) prims.push({ kind: 'loop', pts: loop.map(([u, v]) => P(rolledPoint(part, x, u, v))), style: STYLE.outline, part, ...(prims.length ? {} : { tag }), section: true, depth: [z(x), z(x)] }); };
  const outline = (xs, named) => {
    const band = bandOf(part, xs, P), depth = depthOf(band.corners);
    if (band.width / view.scaleHint < 0.8) prims.push({ kind: 'line', pts: band.center, style: STYLE.thick, part, tag: named ? tag : '', ...say(band), depth });
    else band.loops.forEach((pts, i) => prims.push(i ? { kind: 'line', pts: [...pts, pts[0]], style: STYLE.outline, owner: part.id, depth } : { kind: 'loop', pts, style: STYLE.outline, part, tag: named ? tag : '', ...say(band), depth }));
    if (band.width / view.scaleHint >= 0.8 && FLANGED[part.profile.kind] && xs.every((x) => Math.abs(dot(dirAt(part, x).v, view.N)) < 0.05))
      for (const sg of FLANGED[part.profile.kind]) prims.push({ kind: 'line', pts: xs.map((x) => P(rolledPoint(part, x, 0, sg * (part.profile.depth / 2 - part.profile.tf)))), style: STYLE.thin, owner: part.id, depth });
  };
  const level = r[1] - r[0] <= Math.max(1, 0.02 * part.length), parts = within(part, z, view.lo, view.hi);
  const through = parts.map(([a, b]) => (a + b) / 2).filter((x) => Math.abs(dot(dirAt(part, x).x, view.N)) >= 0.98);
  if (view.kind === 'plan') {
    if (level) { const long = parts.reduce((m, q) => (!m || q[1] - q[0] > m[1] - m[0] ? q : m), null); parts.forEach((q) => outline(stations(c, q[0], q[1]), q === long)); return prims; }
    if (through.length) { through.forEach(cutAt); return prims; }
    if (r[1] < view.lo || r[1] > view.hi) return prims;
    const band = bandOf(part, all(), P);
    return [{ kind: 'line', pts: band.center, style: { w: 0.35, dash: [3, 1.5] }, part, tag, ...say(band), across: 0, depth: depthOf(band.corners) }];
  }
  const inside = parts.reduce((s, q) => s + q[1] - q[0], 0);
  if (inside > part.length / 2 || (level && inside > 0 && parts.length === 1 && parts[0][1] - parts[0][0] >= part.length - 0.2)) outline(all(), true);
  else through.forEach(cutAt);
  return prims;
}

export function besideArc(arc, loops, w) {
  const ink = loops.flatMap((l) => l.flatMap((a, i) => { const b = l[(i + 1) % l.length], n = Math.min(400, Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])))); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }));
  const far = [0]; for (let i = 1; i < arc.length; i++) far.push(far[i - 1] + Math.hypot(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]));
  const L = far.at(-1), at = (s) => { const k = Math.max(1, far.findIndex((v) => v >= s - 1e-9)), a = arc[k - 1], b = arc[k] || a, f = far[k] > far[k - 1] ? (s - far[k - 1]) / (far[k] - far[k - 1]) : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  if (!(L > 1)) return [];
  const out = [];
  for (const k of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
    const p = at(L * k), a = at(Math.max(0, L * k - w / 2)), b = at(Math.min(L, L * k + w / 2)); let g = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (g > Math.PI / 2 + 1e-6) g -= Math.PI; else if (g <= -Math.PI / 2 + 1e-6) g += Math.PI;
    const c = Math.cos(g), s = Math.sin(g), hs = ink.map((q) => [(q[0] - p[0]) * c + (q[1] - p[1]) * s, (q[1] - p[1]) * c - (q[0] - p[0]) * s]).filter((q) => Math.abs(q[0]) < w / 2 + 1 && Math.abs(q[1]) < 25).map((q) => q[1]), top = Math.max(0, ...hs), low = Math.min(0, ...hs);
    for (const off of [top + 1.2, low - 3.4, top + 4.2, low - 6.4]) out.push([p[0] - s * off, p[1] + c * off, { align: 'center', rot: g }]);
  }
  return out;
}

export function laidStraight(asBuilt, main, subs, welds) {
  const f = main.frame, vo = main.voff || 0, D = (x) => dirAt(asBuilt, x), mid = (p) => toWorld(p.frame, p.length / 2, 0, 0, p.voff || 0), moves = new Map(), byConn = new Map();
  for (const p of subs) { const at = toLocal(asBuilt.frame, mid(p), vo).x; const k = p.conn || p.id; (byConn.get(k) || byConn.set(k, []).get(k)).push([p, at]); }
  for (const list of byConn.values()) {   // the pieces of one connection go together, unless they are far apart
    const xs = list.map((q) => q[1]), lo = Math.min(...xs), hi = Math.max(...xs), one = hi - lo < 2 * asBuilt.profile.depth + 200;
    for (const [p, x] of list) {
      const s = one ? (lo + hi) / 2 : x, d = D(s), o = toWorld(asBuilt.frame, s, 0, 0, vo), to = toWorld(f, s, 0, 0, vo);
      const dir = (q) => add(add(mul(f.x, dot(q, d.x)), mul(f.u, dot(q, d.u))), mul(f.v, dot(q, d.v)));
      moves.set(p.id, { dir, point: (q) => add(to, dir(sub(q, o))) });
    }
  }
  const own = (q) => { const l = toLocal(asBuilt.frame, q, vo); return toWorld(f, l.x, l.u, l.v, vo); };   // on the member itself
  const part = (p) => { const m = moves.get(p.id), F = p.frame; return { ...p, frame: { ...F, o: m.point(F.o), x: m.dir(F.x), u: m.dir(F.u), v: m.dir(F.v) }, start: m.point(p.start), end: m.point(p.end), ...(p.shellFrame ? { shellFrame: { ...p.shellFrame, o: m.point(p.shellFrame.o), x: m.dir(p.shellFrame.x), u: m.dir(p.shellFrame.u), v: m.dir(p.shellFrame.v) } } : {}) }; };
  const weld = (w) => {
    const m = w.between.map((id) => moves.get(id)).find(Boolean), pt = m ? m.point : own, pts = (l) => l && l.map(pt);
    return { ...w, ...(w.path ? { path: pts(w.path) } : {}), ...(w.pathFar ? { pathFar: pts(w.pathFar) } : {}), ...(w.spot ? { spot: pt(w.spot) } : {}), ...(w.tip ? { tip: pt(w.tip) } : {}), ...(w.open && m ? { open: m.dir(w.open) } : {}) };
  };
  return { subs: subs.map(part), welds: welds.map(weld) };
}
