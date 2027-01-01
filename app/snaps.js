/* SPDX-License-Identifier: Apache-2.0 */
/**
 * snaps.js — what the pointer catches while a point is asked for: a crossing of the grids, an end, a middle, a crossing of two pieces, the foot of a
 * perpendicular, a corner or an edge of the steel, a place along a member. No DOM: the view gives how points fall on the screen.
 *
 *   SNAP_KINDS                     the kinds a person can turn off, in the order of the panel
 *   sourcesOf(state, built, { hidden, off, concrete, generic }) → SRC      what there is to catch, made once for a model; concrete: also the walls (their
 *     center lines, at foot and top) and the corners and edges of walls and of the top of slabs, for the tools that draw them;
 *     generic: also the generic walls (gwall.js): their clicked line at foot and top, the corners of their ends, the long edges of a straight one
 *   catchPoint(SRC, { x, y, project, pxPerMm, radius, on, plane, base, along, seen, nodes, lines, step }) → { p, kind, id?, of?, off? } or null
 *     project(p) → { x, y, behind } screen px; pxPerMm(p): how large a millimeter is there; on: { grid, end, mid, cross, perp, corner, edge, line }: false = off
 *     plane: a work plane (work-plane.js): what is caught is brought square onto it, and `off` says from how far (mm) when it was not on it
 *     base: the point before, for the perpendicular; along: mm from the end of a member nearer to the pointer; seen(p): is it in what the view shows
 *     step: a place on a line falls on whole steps (mm) from its nearer end
 *     nodes: the grid crossings the view offers [{ p, gx, gy, level }]; lines: the grid lines [{ a, b, key }], at the height of the view
 * On a work plane a thing is caught where it falls on the plane, so the point is always under the pointer.
 * Points come before places on a line; of several, the nearest to the pointer, a grid crossing or an end first when they are together.
 */
import { pieceKey } from './view-hidden.js';
import { add, sub, mul, dot, len, toWorld } from './geom.js';
import { worldLoops } from './plate.js';
import { rolledPoint, stations } from './curve.js';
import { lineOfMember } from './curve-shape.js';
import { onPlane } from './work-plane.js';
import { shellCenter, shellLines } from './shell-part.js';   // a plate rolled, conical or twisted
import { worldMesh } from './shell-mesh.js';
import { panelFrame } from './rc/elements.js';   // a concrete wall or slab
import { isArc } from './rc/wall-arc.js';   // one on an arc is caught as a curved generic wall
import { boxSegs, ringSegs } from './winsel.js';
import { geoOf, pointAt, topOf } from './gwall.js';

import { bodyOf as masonryBody } from './mas/mas-rec.js';

export const SNAP_KINDS = ['grid', 'end', 'mid', 'cross', 'perp', 'corner', 'edge', 'line'];
const NEAR = 24, MEET = 5;   // so many pieces under the pointer are looked at; two lines this near (mm) meet
const RANK = { along: 0, grid: 0, end: 1, cross: 2, perp: 3, mid: 3, corner: 5 };

/** The corners of a part's steel along its two ends, and its edges, as [a, b] in the world. Nothing for a round, rolled or bent one. */
function edgesOf(part) {
  if (part.generic) {
    const w = part.generic, L = geoOf(w).L, h = w.t / 2, end = (s) => [[-h, w.z0], [h, w.z0], [h, topOf(w, s)], [-h, topOf(w, s)]].map(([off, z]) => pointAt(w, s, off, z)), A = end(0), B = end(L), round = (q) => q.map((p, i) => [p, q[(i + 1) % 4]]);
    return [...round(A), ...round(B), ...(w.rise ? [] : A.flatMap((p, i) => (i > 1 && w.tops?.length === 4 ? [] : [[p, B[i]]])))];
  }
  if (part.panel) {
    const F = part.panel;
    if (Math.abs(F.en[2]) > 0.5) { const q = (F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]]).map(([u, v]) => add(add(add(F.O, mul(F.eu, u)), mul(F.ev, v)), mul(F.en, F.t))); return q.map((a, i) => [a, q[(i + 1) % q.length]]); }   // a slab is drawn and stood on at its top: its underside is a few pixels away, and a wall from there would be a storey too low
    if (F.ring) return ringSegs(F.O, F.eu, F.ev, F.en, F.ring, F.t);
    return boxSegs(F.O, F.eu, F.ev, F.en, [0, F.U], [0, F.V], [0, F.t]);
  }
  if (part.shell) return shellLines(part).filter((l) => /^[01]/.test(l.tag)).map((l) => [l.line[0], l.line[l.line.length - 1]].map(([x, u, v]) => toWorld(part.shellFrame, x, u, v)));   // the straight edges at its seams
  if (part.curve?.kind && part.profile.kind !== 'CHS') { const w = part.profile.width / 2, d = part.profile.depth / 2, c = [[-w, -d], [w, -d], [w, d], [-w, d]]; return [0, part.length].flatMap((x) => { const q = c.map(([u, v]) => rolledPoint(part, x, u, v)); return q.map((a, i) => [a, q[(i + 1) % 4]]); }); }   // the outlines of its two ends
  if (part.curve || part.bends || part.profile.kind === 'CHS') return [];
  const f = part.frame, vo = part.voff || 0, w = part.profile.width / 2, d = part.profile.depth / 2;
  if (part.outline) {
    const T = part.profile.t / 2, [lo, hi] = [-T, T].map((v) => worldLoops(part, v)[0]), out = [];
    lo.forEach((a, i) => { const j = (i + 1) % lo.length; out.push([a, lo[j]], [hi[i], hi[j]], [a, hi[i]]); });
    return out;
  }
  const box = [[-w, -d], [w, -d], [w, d], [-w, d]], pts = (part.profile.loops?.[0] || []), real = ['I', 'RHS', 'PL', 'FLAT'].includes(part.profile.kind) ? box : box.filter(([u, v]) => pts.some((q) => Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 0.6));
  const ends = [0, part.length].map((x) => real.map(([u, v]) => toWorld(f, x, u, v, vo))), out = real.map((_, i) => [ends[0][i], ends[1][i]]);
  if (real.length === 4) for (const e of ends) for (let i = 0; i < 4; i++) out.push([e[i], e[(i + 1) % 4]]);
  return out;
}

/** The center lines of a wall: at its foot, and along its top, in two where it has a higher point. */
function wallLines(e, F) {
  const foot = [[...e.a, e.z0], [...e.b, e.z0]]; if (!e.tops) return [foot, [[...e.a, e.z1], [...e.b, e.z1]]];
  const [h0, h1, at, peak] = e.tops, a = [...e.a, e.z0 + h0], b = [...e.b, e.z0 + h1]; if (at === undefined) return [foot, [a, b]];
  const p = [e.a[0] + F.eu[0] * at, e.a[1] + F.eu[1] * at, e.z0 + peak]; return [foot, [a, p], [p, b]];
}

export function sourcesOf(state, built, { hidden = new Set(), off = null, concrete = false, generic = false } = {}) {
  const lines = [], solids = [], drawn = new Map(state.members.map((m) => [m.id, m]));
  for (const p of built?.parts || []) {
    if (hidden.has(p.phase || 1) || off?.(pieceKey(p))) continue;
    if (p.shell) { const c = shellCenter(p), m = worldMesh(p); solids.push({ part: p, c, r: Math.max(...m.P.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]))) + 1, e: null }); const d = p.member && drawn.get(p.member); if (d && !d.attach) { drawn.delete(d.id); lines.push({ id: d.id, a: d.start, b: d.end, mid: mul(add(d.start, d.end), 0.5), bent: false }); } continue; }
    const a = toWorld(p.frame, 0, 0, 0, p.voff || 0), b = toWorld(p.frame, p.length, 0, 0, p.voff || 0), c = mul(add(a, b), 0.5);
    solids.push({ part: p, c, r: p.curve || p.outline || p.bends ? p.length + p.profile.width : Math.hypot(p.length, p.profile.width, p.profile.depth) / 2 + 1, e: null });
    const m = p.member && drawn.get(p.member); if (!m) continue;
    drawn.delete(m.id);
    if (m.type === 'plate' && m.attach) continue;
    if (m.curve?.kind) { const W = lineOfMember(m), xs = stations({ ...m.curve, a: 0, dev: W.dev }, 0, W.dev); lines.push({ id: m.id, a: m.start, b: m.end, mid: W.at(W.dev / 2).p, bent: true, pts: xs.map((s) => W.at(s).p), W }); continue; }
    lines.push({ id: m.id, a: m.start, b: m.end, mid: p.curve ? rolledPoint(p, p.length / 2, 0, 0) : mul(add(m.start, m.end), 0.5), bent: !!p.curve });
  }
  const rc = new Set();
  const addGeneric = (w) => {
    const G = geoOf(w), on = G.of(w.a).off, at = (s, z) => pointAt(w, s, on, z), row = (z) => ({ id: w.id, a: at(0, z(0)), b: at(G.L, z(G.L)), mid: at(G.L / 2, z(G.L / 2)), bent: !!w.rise }); rc.add(w.id);
    solids.push({ part: { rc: w.id, generic: w }, c: pointAt(w, G.L / 2, 0, (w.z0 + w.z1) / 2), r: Math.hypot(G.L, w.t, w.z1 - w.z0) / 2 + 1, e: null });
    lines.push(row(() => w.z0), { ...row((s) => topOf(w, s)), ...(w.tops?.length === 4 ? { bent: true } : {}) });   // bent: only its ends and its middle are caught
  };
  for (const e of (concrete && state.rc?.elements) || []) {
    if ((e.kind !== 'wall' && e.kind !== 'slab') || hidden.has(e.phase || 1) || off?.('rc:' + e.id)) continue;
    if (isArc(e)) { addGeneric(e); continue; }
    const F = panelFrame(e); rc.add(e.id);
    solids.push({ part: { rc: e.id, panel: F }, c: add(add(add(F.O, mul(F.eu, F.U / 2)), mul(F.ev, F.V / 2)), mul(F.en, F.t / 2)), r: Math.hypot(F.U, F.V, F.t) / 2 + 1, e: null });
    if (e.kind === 'wall') for (const [a, b] of wallLines(e, F)) lines.push({ id: e.id, a, b, mid: mul(add(a, b), 0.5), bent: false });
  }
  for (const [kind, w] of generic ? [...(generic === 'masonry' ? [] : state.genericWalls || []).map((x) => ['gwall', x]), ...(state.masonry || []).map((x) => ['masonry', { ...masonryBody(x), id: x.id, phase: x.phase }])] : []) {   // those of block and brick have the same body
    if (!hidden.has(w.phase || 1) && !off?.(kind + ':' + w.id)) addGeneric(w);
  }
  return { lines, solids, rc };
}

/** How far along a rolled member's line the pointer is, on the piece `l` of it (sourcesOf pts). */
const spotOn = (l) => cut(l.W.nearest(add(l.a, mul(sub(l.b, l.a), l.k))).s, 0, l.W.dev);
const cut = (v, a, b) => Math.max(a, Math.min(b, v));
/** Where the pointer is along a line on the screen: { d: px from it, k: 0 to 1 }. */
function beside(A, B, x, y) { const dx = B.x - A.x, dy = B.y - A.y, l = dx * dx + dy * dy, k = l > 1e-9 ? cut(((x - A.x) * dx + (y - A.y) * dy) / l, 0, 1) : 0; return { d: Math.hypot(A.x + dx * k - x, A.y + dy * k - y), k }; }
/** Where two lines meet: the middle of where they are nearest, when that is within MEET and on both. */
function meet(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), q = A * C - B * B;
  if (q < 1e-9 * A * C) return null;
  const s = (B * E - C * D) / q, r = (A * E - B * D) / q, t1 = MEET / Math.sqrt(A), t2 = MEET / Math.sqrt(C);
  if (s < -t1 || s > 1 + t1 || r < -t2 || r > 1 + t2) return null;
  const p = add(a, mul(u, s)), o = add(c, mul(v, r));
  return len(sub(p, o)) <= MEET ? p : null;   // on the first one, exactly
}

export function catchPoint(src, { x, y, project, pxPerMm, radius = 18, on = {}, plane = null, base = null, along = 0, seen = () => true, nodes = [], lines = [], step = 0 }) {
  const is = (k) => on[k] !== false, found = [], put = (p) => (plane ? onPlane(plane, p) : p.map((v) => Math.round(v * 1000) / 1000 + 0));
  const offer = (kind, p, more = {}) => {
    const q = put(p), s = project(q); if (s.behind) return;   // where it will be, not where it comes from: the point goes where the pointer is
    const d = Math.hypot(s.x - x, s.y - y); if (d > radius || !seen(p)) return;
    const off = plane ? len(sub(p, q)) : 0;
    found.push({ score: d + RANK[kind] * 1.5, d, kind, p: q, ...(off > 0.5 ? { off } : {}), ...more });
  };
  if (is('grid')) for (const n of nodes) offer('grid', n.p, { node: n });
  // the members under the pointer, and the grid lines
  const under = [];
  const on3 = (p) => (plane ? onPlane(plane, p) : p);
  const look = (a, b, more, list = under, reach = radius) => {
    const fa = on3(a), fb = on3(b), A = project(fa), B = project(fb); if (A.behind || B.behind) return; const q = beside(A, B, x, y); if (q.d > reach) return;
    if (q.k > 0 && q.k < 1) { const M = project(mul(add(fa, fb), 0.5)), km = beside(A, B, M.x, M.y).k, r = km / (1 - km); if (km > 0.001 && km < 0.999) q.k = q.k / (r - q.k * r + q.k); }   // seen in perspective, the half of the line is not in the middle of it
    list.push({ a, b, ...q, ...more });
  };
  for (const l of src.lines) {
    if (is('end')) { offer('end', l.a, { id: l.id }); offer('end', l.b, { id: l.id }); }
    if (is('mid')) offer('mid', l.mid, { id: l.id });
    if (!l.bent) look(l.a, l.b, { id: l.id });
    else if (l.W) {   // rolled to several runs or a helix: the piece of its line that is nearest to the pointer; the place itself is worked out on the line
      const near = []; for (let i = 1; i < l.pts.length; i++) look(l.pts[i - 1], l.pts[i], { id: l.id, W: l.W }, near);
      if (near.length) under.push(near.reduce((m, q) => (q.d < m.d ? q : m)));
    }
  }
  for (const l of lines) look(l.a, l.b, { key: l.key });
  under.sort((p, q) => p.d - q.d); under.length = Math.min(under.length, NEAR);
  // on the plane a line is where it falls on it
  const flat = plane ? under.map((l) => ({ ...l, a: onPlane(plane, l.a), b: onPlane(plane, l.b) })) : under, runs = flat.map((l) => len(sub(l.b, l.a)) > 1);
  if (along > 0) for (const l of under) if (l.id) { const L = l.W ? l.W.dev : len(sub(l.b, l.a)); if (along <= L) { const far = l.W ? spotOn(l) > L / 2 : l.k > 0.5, p = l.W ? l.W.at(far ? L - along : along).p : add(far ? l.b : l.a, mul(sub(far ? l.a : l.b, far ? l.b : l.a), along / L)), q = put(p), off = plane ? len(sub(p, q)) : 0; if (seen(p)) found.push({ score: l.d - radius, d: l.d, kind: 'along', p: q, id: l.id, ...(off > 0.5 ? { off } : {}) }); } }
  if (is('cross')) {
    for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
      if (!runs[i] || !runs[j] || (flat[i].key && flat[j].key)) continue;   // two grid lines: that is a crossing of the grid
      const p = meet(flat[i].a, flat[i].b, flat[j].a, flat[j].b), W = !plane && (flat[i].W || flat[j].W); if (p) offer('cross', W ? W.at(W.nearest(p).s).p : p, { of: [flat[i].id || flat[i].key, flat[j].id || flat[j].key] });
    }
    if (plane) for (const l of under) if (l.id) { const a = dot(sub(l.a, plane.o), plane.n), b = dot(sub(l.b, plane.o), plane.n); if (a * b < 0) offer('cross', add(l.a, mul(sub(l.b, l.a), a / (a - b))), { id: l.id, through: true }); }
  }
  if (is('perp') && base) flat.forEach((l, i) => {
    if (!runs[i]) return;
    if (l.W) { const s = l.W.nearest(base).s; if (s >= 0 && s <= l.W.dev && len(sub(l.W.at(s).p, base)) > 1) offer('perp', l.W.at(s).p, { id: l.id }); return; }
    const d = sub(l.b, l.a), k = dot(sub(base, l.a), d) / dot(d, d), p = add(l.a, mul(d, k));
    if (k >= 0 && k <= 1 && len(sub(p, base)) > 1) offer('perp', p, { id: l.id });
  });
  // the steel itself
  const edges = [];
  if (is('corner') || is('edge')) for (const s of src.solids) {
    const at = on3(s.c), c = project(at); if (c.behind && s.r < 1e4) continue;
    if (Math.hypot(c.x - x, c.y - y) > s.r * pxPerMm(at) * 1.5 + radius) continue;
    const id = s.part.member || s.part.rc || '';
    for (const [a, b] of (s.e ||= edgesOf(s.part))) {
      if (is('corner')) { offer('corner', a, { id }); offer('corner', b, { id }); }
      if (is('edge')) look(a, b, { id }, edges, radius * 0.6);
    }
  }
  // the foot and the top of a wall fall on one place of a level: the one that is on it is said
  const nearer = (q, m) => q.score < m.score - 1e-6 || (q.score < m.score + 1e-6 && (q.off || 0) < (m.off || 0) && !!src.rc?.has(q.id) && src.rc.has(m.id));
  const best = (l) => l.reduce((m, q) => (!m || nearer(q, m) ? q : m), null), hit = best(found);
  if (hit) { const { score, d, node, ...rest } = hit; return node ? { ...node, ...rest, p: rest.p } : rest; }
  // no point: a place on a line, where the pointer is, in steps from the nearer end
  const evened = (l) => { const L = len(sub(l.b, l.a)); if (!(step > 0) || L < step) return l.k; const d = Math.round(Math.min(l.k, 1 - l.k) * L / step) * step / L; return l.k > 0.5 ? 1 - d : d; };
  const onW = (l) => { const s = spotOn(l), D = l.W.dev, d = step > 0 && D >= step ? Math.round(Math.min(s, D - s) / step) * step : Math.min(s, D - s); return l.W.at(s > D / 2 ? D - d : d).p; };   // in steps along the line itself
  const spot = (kind, l) => { const p = l.W ? onW(l) : add(l.a, mul(sub(l.b, l.a), evened(l))); if (!seen(p)) return; const q = put(p), off = plane ? len(sub(p, q)) : 0; found.push({ score: l.d + (kind === 'edge' ? 2 : 0), kind, p: q, ...(l.id ? { id: l.id } : { of: [l.key] }), ...(off > 0.5 ? { off } : {}) }); };
  if (is('line')) for (const l of under) if (l.d <= radius * 0.6) spot('line', l);
  if (is('edge')) for (const l of edges) spot('edge', l);
  const at = best(found); if (!at) return null;
  const { score, ...rest } = at; return rest;
}
