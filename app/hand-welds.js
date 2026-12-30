/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hand-welds.js — welds a person puts in one by one, each with its place on the steel (state.welds). No DOM. Millimeters.
 *
 *   { id 'y<n>', no, on: [part id, part id], at, type, size?, sizeFar?, sides?, len?, pitch?, field?, allRound?, groove?, tail? }
 *     no        the number people know it by, 1, 2 …: given when it is put in and kept (weldName)
 *     on        the two parts it joins, by the ids build.js gives them ('m3', 'j7.plate', 's2.tread4'); the same one twice: the seam of a plate rolled until it closes on itself (shell.js)
 *     at        where it is, on one of the two:
 *                 { kind: 'edge', part, loop, edge, from, to, v, of, dir }   an edge of a plate's outline (loop 0 the outer one, 1… the cutouts; edge -1 all of the loop), from
 *                     `from` to `to` mm along it (to null: to its end; from below 0: the edge was cut back past where the weld starts, a problem); v 1 or -1: the face of the arrow side; of, dir: how many edges the loop had and which way this one ran
 *                     when it was picked, so an edge that is no longer the same one is seen
 *                 { kind: 'line', part, pts: [[x, u, v] …] }   a line on the part, in its own axes; x from the start of a member's line (a connection's part: from its own start)
 *     type      'fillet' | 'cjp' | 'pjp' | 'plug' | 'flare'
 *     size      a fillet's leg, a plug's diameter (or a slot's width); sizeFar: the far side's leg when it is another
 *     sides     'near' (absent) | 'far' | 'both' | 'stagger': near is the face the weld was put on
 *     len, pitch   intermittent: `len` of weld every `pitch`. Of a plug: a slot's length (absent: round) and the spacing (absent: one, in the middle of the line)
 *     reach     how far apart the two parts may stand in the model where it is, mm, when that is more than 5: a wide root opening, or lapped plates that lie flat in the model and are pressed together before they are welded (gen-tank-bottom.js; file version 24)
 *     field     made on site; allRound; groove: { angle, root?, depth?, throat?, bar?, double?, vee?, square? } as connections.js, vee: both edges beveled, half of the angle each; square: said to be without a bevel, so the symbol shows it with its opening (file version 24; without it a joint that has no angle is left to the shop); tail: words for the symbol's tail
 *
 * Its length is worked out from the parts at every build, so it follows a plate that is moved or made longer. When the edge is gone, or it no longer reaches, or the two parts
 * no longer touch there, the weld stays in the list as a problem and no metal is counted: it is never put somewhere else.
 *
 *   cleanHandWeld(raw)                 the record without its id, or null
 *   seams(a, b, { tol, memberOf, only, tag })     the places where two parts touch: [{ at, path (world), length, whole? }], longest first; only: just the lines of that one of the two;
 *                                      tag: just that line of a formed plate (shell-part.js shellLines)
 *   edgeLine(loop, i), touching(line, part, tol)     one edge of an outline as a line, its arc in steps; the stretches of a line (model) that lie on a part: [[from, to] …]
 *   walker(line)                       pointAt for a line that is asked for many points
 *   placeOf(part, at, member)          → { near, far, length } (world lines; far null: the same line) or { lost: 'edge' | 'range' | 'line' }
 *   seat(part, path, member)           the `at` of a world line on that part: an edge when it lies on one, else a line
 *   buildHandWelds(state, built)       → { welds, problems, places } (build.js); places: Map id → { near, far, runs, weld, problem }
 *   handMetal(w)                       the volume of a built one, mm³ (fasteners.js weldMetal)
 *   followWeld(at, was, now, profiles) the `at` after its member changed length or outline, or null when it goes with the member as it is
 *   renameWelds(list, map)             part ids after a split, a join or a paste: map(owner id, part id) → the new part id
 *   weldPlaceText(w)                   'edge 2, near side' …
 */
import { add, sub, mul, dot, len, frame, toWorld, toLocal, endX, voffFor } from './geom.js';
import { arcOf, arcStep, inPolygon, outlineOf, rectOutline, tessellate } from './plate.js';
import { followPreps } from './prep-follow.js';
import { getProfile } from './profiles.js';
import { lineOfMember } from './curve-shape.js';
import { partFrame } from './curve-build.js';   // a member rolled to runs or a helix
import { shellGap, shellLines, otherFace, closesOnItself } from './shell-part.js';   // a plate rolled, conical or twisted
import { worldMesh } from './shell-mesh.js';
import { boxOf, farFrom } from './shell-near.js';
import { shellOf } from './shell.js';
import { TWIN } from './double-angle.js';
import { elementAt } from './weld-thick.js';
import { slotsOf, slotEdges, slotDepth } from './part-cuts.js';   // slots in tubes
import { t } from './i18n.js';

export const HAND_TYPES = ['fillet', 'cjp', 'pjp', 'plug', 'flare'];
export const HAND_SIDES = ['near', 'far', 'both', 'stagger'];
export const MAX_HAND_WELDS = 20000, MAX_LINE = 200;
export const TOUCH = 5;      // mm: farther than this from the other part, a weld does not reach it
const MOST_REACH = 60;
const SAME_EDGE = Math.cos(Math.PI / 4);   // an edge that turned more than this is another one
const PART_RE = /^[a-z]\d+(\.[A-Za-z0-9_-]+)*$/;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const fin = (v, lo, hi) => { const n = typeof v === 'string' && !v.trim() ? NaN : Number(v); return v !== null && v !== undefined && Number.isFinite(n) && n >= lo && n <= hi ? r3(n) : null; };
/** The stored thing a part comes from: a member, a connection, a stair or a plant record. */
export const ownerOf = (partId) => String(partId).split('.')[0];

/** What people call one: its number. */
export const weldName = (w) => String(w?.no || w?.id || '');
/** The number for the next one of a list. */
export const nextNo = (list) => list.reduce((n, w) => Math.max(n, w.no || 0), 0) + 1;
/** A number as a file gives it, or null. */
export const cleanNo = (v) => (Number.isInteger(v) && v > 0 && v < 1e6 ? v : null);
/** Does a weld put in by hand join these two parts already? */
export const handJoined = (welds, a, b) => (welds || []).some((w) => w.on.includes(a) && w.on.includes(b));

function cleanAt(a, on) {
  if (!a || typeof a !== 'object' || !on.includes(a.part)) return null;
  if (a.kind === 'line') {
    if (!Array.isArray(a.pts) || a.pts.length < 2 || a.pts.length > MAX_LINE) return null;
    const pts = a.pts.map((p) => (Array.isArray(p) && p.length === 3 ? p.map((v) => fin(v, -1e6, 1e6)) : [null]));
    if (pts.some((p) => p.includes(null)) || lengthOf(pts) < 1) return null;
    return { kind: 'line', part: a.part, pts };
  }
  if (a.kind !== 'edge') return null;
  const loop = Number(a.loop ?? 0), edge = Number(a.edge), of = Number(a.of), from = fin(a.from ?? 0, -1e6, 1e6), to = a.to === null || a.to === undefined ? null : fin(a.to, -1e6, 1e6);
  if (!Number.isInteger(loop) || loop < 0 || loop > 100 || !Number.isInteger(edge) || edge < -1 || edge > 2000 || from === null || (a.to !== null && a.to !== undefined && to === null) || (to !== null && to - from < 1)) return null;
  const dir = Array.isArray(a.dir) && a.dir.length === 2 ? a.dir.map((v) => fin(v, -1, 1)) : [null];
  return { kind: 'edge', part: a.part, loop, edge, ...(edge < 0 ? { from: 0, to: null } : { from, to }), v: Number(a.v) < 0 ? -1 : 1, ...(Number.isInteger(of) && of > 0 && of <= 2000 ? { of } : {}), ...(edge >= 0 && !dir.includes(null) ? { dir } : {}), ...(a.lost === true ? { lost: true } : {}) };
}
function cleanGroove(g, both) {
  if (!g || typeof g !== 'object') return both ? { double: true } : null;
  const out = {}, angle = fin(g.angle, 0, 90), root = fin(g.root, 0, 100), depth = fin(g.depth, 0, 300), throat = fin(g.throat, 0, 300);
  if (angle) out.angle = angle;
  if (root) out.root = root;
  if (depth) out.depth = depth;
  if (throat) out.throat = throat;
  if (both) out.double = true; else if (g.bar === true) out.bar = true;
  if (angle && g.vee === true) out.vee = true;
  if (!angle && g.square === true) out.square = true;
  return Object.keys(out).length ? out : null;
}
/** Has it a form of groove a symbol draws: a bevel, or edges said to be square. */
export const shaped = (g) => !!(g?.angle || g?.square);
export function cleanHandWeld(raw) {
  if (!raw || typeof raw !== 'object' || !HAND_TYPES.includes(raw.type) || !Array.isArray(raw.on) || raw.on.length !== 2) return null;
  const on = raw.on.map(String);
  if (on.some((id) => id.length > 80 || !PART_RE.test(id))) return null;
  const at = cleanAt(raw.at, on);
  if (!at || (on[0] === on[1] && at.kind !== 'line')) return null;   // with itself: only the seam of a plate that is rolled until it closes
  const type = raw.type, out = { on, at, type }, two = type === 'fillet' || type === 'flare';
  let sides = HAND_SIDES.includes(raw.sides) ? raw.sides : 'near';
  if (sides === 'stagger' && !two) sides = 'both';
  if (type === 'plug' && sides === 'both') sides = 'near';
  const size = fin(raw.size, 0, 300), far = fin(raw.sizeFar, 0, 300), l = fin(raw.len, 1, 1e5), pitch = fin(raw.pitch, 1, 1e5);
  if (size && (type === 'fillet' || type === 'plug')) out.size = size;
  if (type === 'fillet' && far && far !== size && (sides === 'both' || sides === 'stagger')) out.sizeFar = far;
  if (type === 'plug') { if (l && l > (size || 0)) out.len = l; if (pitch) out.pitch = pitch; }
  else if (l && pitch && pitch > l) { out.len = l; out.pitch = pitch; }
  if (sides === 'stagger' && !out.pitch) sides = 'both';
  if (sides !== 'near') out.sides = sides;
  if (raw.field === true) out.field = true;
  if (raw.allRound === true || at.edge === -1 || (at.kind === 'line' && at.pts.length > 3 && len(sub(at.pts[0], at.pts.at(-1))) < 0.01)) out.allRound = true;   // a line that closes goes all round
  const g = type === 'fillet' ? null : cleanGroove(raw.groove, sides === 'both' && (type === 'cjp' || type === 'pjp'));
  if (g) out.groove = g;
  const tail = String(raw.tail ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  if (tail) out.tail = tail;
  const reach = fin(raw.reach, TOUCH, MOST_REACH); if (reach > TOUCH) out.reach = reach;
  return out;
}

// ---- lines ----
export const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - pts[i][k])), 0);
/** The piece of a line from a to b mm along it. */
export function cutLine(pts, a, b) {
  const out = [];
  let s = 0;
  const at = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], l = Math.hypot(...p.map((v, k) => v - q[k]));
    if (l < 1e-9) continue;
    const lo = Math.max(a, s), hi = Math.min(b, s + l);
    if (hi - lo > -1e-9 && lo <= s + l + 1e-9 && hi >= s - 1e-9) {
      if (!out.length) out.push(at(p, q, (lo - s) / l));
      if (hi - lo > 1e-9) out.push(at(p, q, (hi - s) / l));
    }
    s += l;
  }
  return out;
}
export const pointAt = (pts, d) => cutLine(pts, d, d)[0] || pts[0];
/** The same as pointAt for a line that is asked for many points: d → the point, its pieces measured once and the one that has d looked up. */
export function walker(pts) {
  const at = [], from = [], long = []; let s = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const q = pts[i + 1], l = Math.hypot(...pts[i].map((v, k) => v - q[k])); if (l < 1e-9) continue; at.push(i); from.push(s); long.push(l); s += l; }
  return (d) => {
    let lo = 0, hi = at.length; while (lo < hi) { const m = (lo + hi) >> 1; if (from[m] + long[m] - d > -1e-9) hi = m; else lo = m + 1; }   // the first piece that does not end before d
    for (; lo < at.length; lo++) {   // as cutLine tells it, to the last figure
      const s0 = from[lo], l = long[lo], a = Math.max(d, s0), b = Math.min(d, s0 + l); if (!(b - a > -1e-9 && a <= s0 + l + 1e-9 && b >= s0 - 1e-9)) continue;
      const p = pts[at[lo]], q = pts[at[lo] + 1], k = (a - s0) / l; return p.map((v, i) => v + (q[i] - v) * k);
    }
    return pts[0];
  };
}
/** One edge of a loop as a line, its arc in steps. */
export function edgeLine(loop, i) {
  const a = loop[i], b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0), out = [[a[0], a[1]]];
  if (g) { const n = Math.max(1, Math.ceil(Math.abs(g.sweep) / (6 * Math.PI / 180))); for (let k = 1; k < n; k++) { const w = g.a0 + g.sweep * k / n; out.push([g.c[0] + g.r * Math.cos(w), g.c[1] + g.r * Math.sin(w)]); } }
  out.push([b[0], b[1]]);
  return out;
}
const loopLine = (loop) => { const p = tessellate(loop, 6); return [...p, p[0]]; };
const dirOf = (loop, i) => { const a = loop[i], b = loop[(i + 1) % loop.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [r3((b[0] - a[0]) / l), r3((b[1] - a[1]) / l)]; };

// ---- a part ----
const isPlate = (p) => p.profile.kind === 'PL';
const formed = (p) => !!(p.curve || p.bends?.list?.length);
const POLYS = new WeakMap();
/** What the distance to a part needs: the loops of its face (a plate: along and across it; else its section). */
function polysOf(p) {
  let v = POLYS.get(p);
  if (!v) { const o = isPlate(p) ? outlineOf(p) : null; v = (o ? [o.pts, ...(o.inner || [])].map((l) => tessellate(l, arcStep(l, 6, 0.5, 730))) : p.profile.loops.map((l) => l.map((q) => [q[0], q[1]]))); POLYS.set(p, v); }
  return v;
}
function offPolys(polys, x, y) {
  if (inPolygon([x, y], polys[0]) && !polys.slice(1).some((h) => inPolygon([x, y], h))) return 0;
  let d = Infinity;
  for (const poly of polys) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, k = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
    d = Math.min(d, Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy));
  }
  return d;
}
/** How far a point is from the steel of a part (0 in it); null for a part rolled or bent, whose shape is not looked at here. */
export function gapTo(p, world, near = Infinity) {   // near: how far is of interest (a formed plate: farther is said as Infinity)
  if (formed(p) && !p.curve?.kind) return null;   // rolled to several runs or a helix: toLocal follows it
  if (p.shell) return shellGap(p, world, near);
  const l = toLocal(p.frame, world, p.voff || 0), polys = polysOf(p);
  if (isPlate(p)) return Math.hypot(offPolys(polys, l.x, l.u), Math.max(0, Math.abs(l.v) - p.profile.t / 2));
  const gap = Math.hypot(offPolys(polys, l.u, l.v), Math.max(0, endX(p, 'start', l.u, l.v) - l.x, l.x - endX(p, 'end', l.u, l.v)));
  return slotsOf(p).length ? Math.max(gap, slotDepth(p, l.x, l.u, l.v)) : gap;   // in a slot there is no steel
}
/** Where the x of a line is measured from: how far the start of the part is from the start of its member's line. */
const startOff = (part, member) => (member && !part.shell ? dot(sub(part.frame.o, member.start), part.frame.x) : 0);
const world = (p, q) => (p.shell ? toWorld(p.shellFrame, q[0], q[1], q[2]) : toWorld(p.frame, q[0], q[1], q[2], p.voff || 0));   // a formed plate's lines are in the frame of its member

export function placeOf(part, at, member = null) {
  if (at.kind === 'line') {
    const off = startOff(part, member), pts = at.pts.map((q) => [q[0] - off, q[1], q[2]]);
    if (!formed(part)) { const near = pts.map((q) => world(part, q)); if (near.some((p) => gapTo(part, p) > TOUCH)) return { lost: 'line' }; }
    if (part.shell) return { near: pts.map((q) => world(part, q)), far: otherFace(part, pts)?.map((q) => world(part, q)) || null, length: lengthOf(pts) };
    const h = isPlate(part) ? part.profile.t / 2 : 0, flat = h > 0 && pts.every((q) => Math.abs(Math.abs(q[2]) - h) < 0.5 && Math.sign(q[2]) === Math.sign(pts[0][2]));
    return { near: pts.map((q) => world(part, q)), far: flat ? pts.map((q) => world(part, [q[0], q[1], -q[2]])) : null, length: lengthOf(pts) };
  }
  if (at.lost || !isPlate(part) || formed(part) || part.shell) return { lost: 'edge' };
  const o = outlineOf(part), loop = [o.pts, ...(o.inner || [])][at.loop];
  if (!loop || (at.of && at.of !== loop.length) || at.edge >= loop.length) return { lost: 'edge' };
  if (at.edge >= 0 && at.dir) { const d = dirOf(loop, at.edge); if (d[0] * at.dir[0] + d[1] * at.dir[1] < SAME_EDGE) return { lost: 'edge' }; }
  const whole = at.edge < 0 ? loopLine(loop) : edgeLine(loop, at.edge), L = lengthOf(whole), to = at.to ?? L;
  if (at.from < -0.5 || at.from > L - 1 || to > L + 0.5) return { lost: 'range', length: L };
  const line = cutLine(whole, Math.max(0, at.from), Math.min(to, L)), h = part.profile.t / 2 * at.v;
  return { near: line.map((q) => world(part, [q[0], q[1], h])), far: line.map((q) => world(part, [q[0], q[1], -h])), length: Math.min(to, L) - Math.max(0, at.from) };
}

const POLY_BOX = new WeakMap(), polyBox = (polys) => { let b = POLY_BOX.get(polys); if (!b) POLY_BOX.set(polys, b = boxOf(polys.flatMap((o) => o.map((q) => [q[0], q[1], 0])))); return b; };
/** Is all of a line (world) farther than d from a part, by the boxes round the two? Yes only when it is sure; most lines of two parts are nowhere near the other. */
function clear(line, part, d) {
  if (part.shell) return farFrom(boxOf(line), worldMesh(part), d);
  if (part.curve || part.bends || part.frame.bent) return false;
  const l = line.map((p) => toLocal(part.frame, p, part.voff || 0)), plate = isPlate(part), a = boxOf(l.map((q) => (plate ? [q.x, q.u, q.v] : [q.u, q.v, 0]))), b = [...polyBox(polysOf(part))];
  if (plate) { b[4] = -part.profile.t / 2; b[5] = -b[4]; }   // a rolled one: its ends are not looked at
  return [0, 2, 4].some((k) => a[k] - b[k + 1] > d || b[k] - a[k + 1] > d);
}
/** The stretches of a line (world) that lie on a part: [[from, to] …], mm along it. own: the part the line is of, when slots may have taken some of it away. */
export function touching(line, part, tol, own = null) {
  const L = lengthOf(line);
  if (L < 1 || clear(line, part, tol + 1)) return [];
  const n = Math.max(4, Math.min(400, Math.ceil(L / 4))), at = walker(line), on = (d) => { const p = at(d), g = gapTo(part, p, 2 * tol + 1); return g !== null && g <= tol && (!own || gapTo(own, p) < 0.5); }, out = [];
  const edge = (a, b) => { const was = on(a); for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (on(m) === was) a = m; else b = m; } return (a + b) / 2; };   // where it comes on or goes off
  let from = null, was = false;
  for (let i = 0; i <= n; i++) {
    const d = L * i / n, now = on(d);
    if (now && !was) from = i ? edge(L * (i - 1) / n, d) : 0;
    if (!now && was) out.push([from, edge(L * (i - 1) / n, d)]);
    was = now;
  }
  if (was) out.push([from, L]);
  return out;
}

/** The lines of a part a weld can follow, in its own axes: { at, line }. A plate: its edges on both faces; else the corners along it, the outline of each end and the edges of a tube's slots. */
function linesOf(p, want = null) {
  const out = [];
  if (formed(p)) return out;
  if (p.shell) return shellLines(p, want);
  if (isPlate(p)) {
    const o = outlineOf(p), h = p.profile.t / 2;
    [o.pts, ...(o.inner || [])].forEach((loop, li) => {
      for (let i = 0; i < loop.length; i++) for (const v of [1, -1]) out.push({ at: { kind: 'edge', part: p.id, loop: li, edge: i, v, of: loop.length, dir: dirOf(loop, i) }, line: edgeLine(loop, i).map((q) => [q[0], q[1], h * v]) });
      for (const v of [1, -1]) out.push({ whole: true, at: { kind: 'edge', part: p.id, loop: li, edge: -1, v, of: loop.length }, line: loopLine(loop).map((q) => [q[0], q[1], h * v]) });
    });
    return out;
  }
  const poly = polysOf(p)[0], n = poly.length, turn = (i) => { const a = poly[(i + n - 1) % n], b = poly[i], c = poly[(i + 1) % n], w = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); };
  for (const end of ['start', 'end']) {
    const q = (a) => [endX(p, end, a[0], a[1]), a[0], a[1]];
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 12) out.push({ line: [q(a), q(b)] }); }
    out.push({ whole: true, line: [...poly, poly[0]].map(q) });
  }
  for (let i = 0; i < n; i++) if (turn(i) > Math.PI / 5) { const [u, v] = poly[i]; out.push({ line: [[endX(p, 'start', u, v), u, v], [endX(p, 'end', u, v), u, v]] }); }
  for (const line of slotEdges(p)) out.push({ line });
  return out;
}
/** The places of `seams` to choose from: an edge that touches on both faces is one of them. */
export const placesToChoose = (found) => found.filter((s) => !(s.at.kind === 'edge' && s.at.v < 0 && found.some((q) => q.two && ['part', 'loop', 'edge', 'from', 'to'].every((k) => q.at[k] === s.at[k]))));
/** The ends of those lines in the model: what a point picked for a line snaps to. */
export const cornersOn = (p) => linesOf(p).filter((c) => !c.whole).flatMap((c) => [c.line[0], c.line.at(-1)].map((q) => world(p, q)));
export function seams(a, b, { tol = 3, memberOf = () => null, only = null, tag = null } = {}) {
  const out = [];
  for (const [p, q] of [[a, b], [b, a]]) {
    if (only && p !== only) continue;
    const off = startOff(p, memberOf(p.member || p.id)), mine = [];   // the second angle of a pair is of the same member (buildHandWelds asks the same way)
    for (const c of linesOf(p, tag)) {
      if (tag && c.tag !== tag) continue;
      const path = c.line.map((x) => world(p, x)), L = lengthOf(path), runs = touching(path, q, tol, slotsOf(p).length ? p : null);
      if (c.whole) { if (runs.length === 1 && runs[0][1] - runs[0][0] > L - 0.5) mine.push({ at: c.at ? { ...c.at, from: 0, to: null } : { kind: 'line', part: p.id, pts: c.line.map((x) => [r3(x[0] + off), r3(x[1]), r3(x[2])]) }, path, length: L, whole: true, ...(c.tag ? { tag: c.tag } : {}) }); continue; }
      for (const [s, e] of runs) {
        if (e - s < Math.max(10, 3 * tol)) continue;   // an edge that only ends there
        const from = s < 1 ? 0 : r3(s), to = e > L - 1 ? null : r3(e), cut = cutLine(c.line, from, to ?? L);
        mine.push({ at: c.at ? { ...c.at, from, to } : { kind: 'line', part: p.id, pts: cut.map((x) => [r3(x[0] + off), r3(x[1]), r3(x[2])]) }, path: cut.map((x) => world(p, x)), length: (to ?? L) - from, ...(c.tag ? { tag: c.tag } : {}) });
      }
    }
    // an edge that touches on both faces is one place: the weld's sides say which
    const both = new Set(mine.filter((s) => s.at.kind === 'edge' && s.at.v < 0 && s.at.edge >= 0).map((s) => s.at.loop + ':' + s.at.edge + ':' + s.at.from + ':' + s.at.to));
    out.push(...mine.map((s) => (s.at.kind === 'edge' && s.at.v > 0 && both.has(s.at.loop + ':' + s.at.edge + ':' + s.at.from + ':' + s.at.to) ? { ...s, two: true } : s)));
  }
  return out.sort((x, y) => y.length - x.length || JSON.stringify(x.at).localeCompare(JSON.stringify(y.at)));
}

export function seat(part, path, member = null, tol = 1) {
  if (isPlate(part) && !formed(part) && !part.shell) {
    const L = lengthOf(path), tries = [0, L / 2, L].map((d) => pointAt(path, d));
    const o = outlineOf(part), h = part.profile.t / 2, closed = len(sub(path[0], path[path.length - 1])) < tol;
    for (const [li, loop] of [o.pts, ...(o.inner || [])].entries()) {
      const local = tries.map((p) => toLocal(part.frame, p, part.voff || 0)), v = Math.sign(local[0].v) || 1;
      if (local.some((q) => Math.abs(q.v - v * h) > tol)) break;
      if (closed) { const whole = loopLine(loop); if (Math.abs(lengthOf(whole) - L) < 2 * tol && local.every((q) => alongLine(whole, [q.x, q.u], tol) !== null)) return { kind: 'edge', part: part.id, loop: li, edge: -1, from: 0, to: null, v, of: loop.length }; continue; }
      for (let i = 0; i < loop.length; i++) {
        const line = edgeLine(loop, i), l = lengthOf(line), ds = local.map((q) => alongLine(line, [q.x, q.u], tol));
        if (ds.includes(null)) continue;
        const a = Math.min(ds[0], ds[2]), b = Math.max(ds[0], ds[2]);
        return { kind: 'edge', part: part.id, loop: li, edge: i, from: a < tol ? 0 : r3(a), to: b > l - tol ? null : r3(b), v, of: loop.length, dir: dirOf(loop, i) };
      }
    }
  }
  const off = startOff(part, member);
  return { kind: 'line', part: part.id, pts: path.map((p) => { const q = toLocal(part.shellFrame || part.frame, p, part.voff || 0); return [r3(q.x + off), r3(q.u), r3(q.v)]; }) };
}
/** How far along a line in its plane a point is, or null when it is farther than tol from it. */
function alongLine(line, p, tol) {
  let s = 0, best = null, off = tol;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) continue;
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))), d = Math.hypot(p[0] - a[0] - k * (b[0] - a[0]), p[1] - a[1] - k * (b[1] - a[1]));
    if (d <= off) { off = d; best = s + k * l; }
    s += l;
  }
  return best;
}

// ---- what it comes to ----
/** The stretches of weld on one side of a line L long: [[from, to] …]. */
export function stretches(w, L, far = false) {
  if (!(w.pitch > 0 && w.len > 0)) return [[0, L]];
  const s = far && w.sides === 'stagger' ? w.pitch / 2 : 0, n = Math.floor((L - s - w.len) / w.pitch + 1e-6) + 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => [s + i * w.pitch, s + i * w.pitch + w.len]);
}
/** The middles of plug or slot welds along a line L long. */
export const plugsAt = (w, L) => (w.pitch > 0 ? Array.from({ length: Math.floor(L / w.pitch + 1e-6) + 1 }, (_, i) => i * w.pitch) : [L / 2]);

/** Is a line (world) on the seam where a plate rolled all the way round closes on itself? Both of its edges are then beside it. */
export function onOwnSeam(part, line) {
  if (!closesOnItself(part)) return false;
  const L = lengthOf(line), all = shellLines(part), sides = ['0', '1'].map((e) => all.filter((c) => c.tag[0] === e).map((c) => c.line.map((q) => world(part, q))));
  const off = (path, p) => { let d = Infinity; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = sub(path[i + 1], a), k = Math.max(0, Math.min(1, dot(sub(p, a), b) / (dot(b, b) || 1))); d = Math.min(d, len(sub(p, add(a, mul(b, k))))); } return d; };
  return [0.02, 0.5, 0.98].every((k) => { const p = pointAt(line, L * k); return sides.every((l) => Math.min(...l.map((path) => off(path, p))) <= TOUCH + (part.shell.rec.gap || 0)); });
}
export function buildHandWelds(state, built) {
  const problems = [], welds = [], places = new Map(), list = state.welds || [];
  if (!list.length) return { welds, problems, places };
  const heads = new Map(state.members.map((m) => [m.id, m])), derived = new Map(built.welds.map((w) => [[...w.between].sort().join('|'), w]));
  const root = (id) => { const seen = new Set(); let p = built.byId.get(id); while (p?.attachTo && built.byId.has(p.attachTo) && !seen.has(p.id)) { seen.add(p.id); p = built.byId.get(p.attachTo); } return p?.id; };
  for (const w of list) {
    const told = [], say = (key, hard = true, fills = {}) => { const text = t('hweld.prob.' + key, { id: weldName(w), ...fills }); told.push(text); problems.push({ ref: w.id, text, hard }); };
    const keep = (x) => places.set(w.id, { ...x, problem: told[0] || '' });
    const parts = w.on.map((id) => built.byId.get(id)), gone = w.on.find((id, i) => !parts[i]);
    if (gone) { say('part', true, { part: gone }); keep({}); continue; }
    const on = parts[w.on.indexOf(w.at.part)], other = parts[1 - w.on.indexOf(w.at.part)], P = placeOf(on, w.at, on.member ? heads.get(on.member) : null);
    if (P.lost) { say(P.lost, true, P.length ? { l: String(Math.round(P.length)) } : {}); keep({}); continue; }
    if (on === other && !onOwnSeam(on, P.near)) { say('self', true, { part: on.id }); keep({ near: P.near, far: P.far }); continue; }
    const L = P.length, F = P.far || P.near, spots = [0.02, 0.5, 0.98].map((k) => { const g = [P.near, F].map((line) => gapTo(other, pointAt(line, L * k))); return g.includes(null) ? 0 : Math.min(...g); }), off = spots.filter((g) => g > (w.reach || TOUCH)).length;
    if (off === spots.length) { say('apart', true, { gap: String(Math.round(Math.min(...spots))) }); keep({ near: P.near, far: P.far }); continue; }
    if (off) say('part-way', false);
    if (w.type !== 'plug' && w.len > L) { say('short', true, { l: String(Math.round(L)), len: String(w.len) }); keep({ near: P.near, far: P.far }); continue; }
    const groove = w.type === 'cjp' || w.type === 'pjp', runs = { near: [], far: [] };
    // a line on the edge of a section has one side: the metal is not there twice
    const single = !P.far && !groove && (w.sides === 'both' || w.sides === 'stagger'), sides = single ? 'near' : w.sides || 'near';
    if (single) say('one-side', false);
    if (w.type === 'plug') { const h = w.len ? w.len / 2 : 0; runs.near = plugsAt(w, L).map((d) => [Math.max(0, d - h), Math.min(L, d + h)]); runs.plugs = plugsAt(w, L).length; }
    else { if (sides !== 'far') runs.near = stretches(w, L); if (sides !== 'near' && !groove) runs.far = stretches(w, L, true); if (groove && sides === 'far') { runs.far = runs.near.length ? runs.near : stretches(w, L); runs.near = []; } }
    const sum = (r) => r.reduce((s, [a, b]) => s + b - a, 0), nearL = sum(runs.near), farL = sum(runs.far);
    // the first of the two is the one that carries: what the other is welded to in the shop
    const [a, b] = parts, up = a.attachTo === b.id || (a.attachTo && !b.attachTo && root(a.id) === b.id), one = root(a.id) === root(b.id);
    if (!one && !w.field) say('shop');
    const own = derived.get([a.id, b.id].sort().join('|'));
    if (own) say(own.member ? 'twice-asm' : 'twice', false);   // the one "Weld into one assembly" gives, or a connection's
    const plate = isPlate(on) ? on : isPlate(other) ? other : null, both = sides === 'both' || sides === 'stagger';
    const rec = {
      hand: w.id, conn: a.conn || b.conn || null, kind: w.type, ...(w.size ? { size: w.size } : {}), ...(w.sizeFar && !single ? { sizeFar: w.sizeFar } : {}), between: up ? [b.id, a.id] : [a.id, b.id],
      length: w.type === 'plug' ? runs.plugs * (w.len || 0) : nearL + farL, lineLength: L, where: w.tail || '', sides, both: both && !groove, thick: plate ? plate.profile.t : elementAt(on, pointAt(P.near, L / 2)) || on.profile.tf || on.profile.t || 0,   // the wall of the section it is on: its web is not its flange
     
      ...(w.allRound ? { allRound: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}), ...(w.field ? { field: true } : {}), ...(w.len ? { len: w.len } : {}), ...(w.pitch ? { pitch: w.pitch } : {}), ...(w.tail ? { tail: w.tail } : {}),
      sideLengths: [nearL, farL], ...(w.type === 'plug' ? { count: runs.plugs } : {}), path: P.near, ...(P.far ? { pathFar: P.far } : {}),
    };
    if (!rec.conn) delete rec.conn;
    welds.push(rec);
    keep({ near: P.near, far: P.far, runs, weld: rec });
  }
  return { welds, problems, places };
}

/** The lines the weld itself lies on (world), side by side and stretch by stretch: what the 3D view and the IFC show. A plug's are its slot, or a round one's way through the part. */
export function runLines(place) {
  const { near, far, runs } = place;
  if (!runs) return [];
  if (runs.plugs) return runs.near.map(([a, b]) => (b - a > 1 ? cutLine(near, a, b) : [pointAt(near, a), pointAt(far || near, a)]));
  return [...runs.near.map(([a, b]) => cutLine(near, a, b)), ...runs.far.map(([a, b]) => cutLine(far || near, a, b))];
}

/** The metal of one, mm³: each side by its own size and length, so nothing is counted twice. */
export function handMetal(w) {
  const g = w.groove, tan = g?.angle > 0 ? (g.vee ? 2 * Math.tan(g.angle * Math.PI / 360) : Math.tan(g.angle * Math.PI / 180)) : 0, [a, b] = w.sideLengths, L = a + b;
  if (w.kind === 'fillet') return ((w.size || 0) ** 2 * a + (w.sizeFar || w.size || 0) ** 2 * b) / 2;
  if (w.kind === 'plug') { const d = w.size || 0, deep = g?.depth || w.thick; return w.count * deep * (Math.PI * d * d / 4 + Math.max(0, (w.len || d) - d) * d); }
  if (w.kind === 'pjp') return tan && g.depth > 0 ? L * (g.double ? 2 : 1) * ((g.root || 0) * g.depth + g.depth * g.depth * tan / 2) : 0;
  if (w.kind === 'cjp') return tan && w.thick > 0 ? L * ((g.root || 0) * w.thick + w.thick * w.thick * tan / (g.double ? 4 : 2)) : 0;
  return 0;   // a flare groove: its metal depends on the bend it lies in, which is not worked out
}

/** The point of a weld put in by hand its arrow goes to: the middle of its line, or a corner of one that goes all round; on the side that is welded. */
export const handTip = (w) => { const p = w.sides === 'far' && w.pathFar ? w.pathFar : w.path, n = p.length; return len(sub(p[0], p[n - 1])) < 1 ? p.reduce((a, q) => (q[2] > a[2] + 0.5 ? q : a)) : pointAt(p, lengthOf(p) / 2); };

// ---- edits around it ----
const loopsOf = (m, profiles) => { const f = frame(m.start, m.end, m.rotation), o = m.outline || rectOutline(f.len, getProfile(m.profile, profiles)?.b || 0); return { f, loops: [o.pts, ...(o.inner || [])] }; };
/**
 * How far the start of a member has gone along it, over its steel, by an edit: 0 when all of it moved together. Both ends moved and another length: the steel that was there is still
 * where it was. Turned as well: measured from the end that stayed.
 */
function startShift(f0, f1, s, e, was, now) {
  if (!s || (e && Math.abs(f0.len - f1.len) < 0.5)) return 0;
  return dot(f0.x, f1.x) > 0.9999 ? dot(sub(now.start, was.start), f1.x) : e ? 0 : f0.len - f1.len;
}
export function followWeld(at, was, now, profiles) {
  const moved = (a, b) => Math.hypot(...[0, 1, 2].map((i) => a[i] - b[i])) > 0.01, f0 = frame(was.start, was.end, was.rotation), f1 = frame(now.start, now.end, now.rotation);
  const s = moved(was.start, now.start), e = moved(was.end, now.end), outline = JSON.stringify(was.outline || 0) !== JSON.stringify(now.outline || 0);
  const straight = dot(f0.x, f1.x) > 0.9999 && dot(f0.u, f1.u) > 0.9999, shift = startShift(f0, f1, s, e, was, now);
  const t0 = getProfile(was.profile, profiles), t1 = getProfile(now.profile, profiles);
  if (at.kind === 'line') {
    if (was.shell || now.shell) return null;
    const onFace = t0?.kind === 'PL' && t1?.kind === 'PL' && t0.t !== t1.t && at.pts.every((q) => Math.abs(Math.abs(q[2]) - t0.t / 2) < 0.5);   // it stays on the face
    const [dx, du] = outline && straight && s ? [f1.x, f1.u].map((d) => dot(sub(now.start, was.start), d)) : [shift, 0];
    return onFace || dx || du ? { ...at, pts: at.pts.map((q) => [r3(q[0] - dx), r3(q[1] - du), onFace ? r3(Math.sign(q[2]) * t1.t / 2) : q[2]]) } : null;
  }
  const wide = !was.outline && !now.outline && t0?.b !== t1?.b;   // a plate without a shape of its own, wider or narrower: its ends start elsewhere
  if (at.lost || (!outline && !shift && !wide && s === e)) return null;
  const A = loopsOf(was, profiles), B = loopsOf(now, profiles), old = A.loops[at.loop], next = B.loops[at.loop];
  if (!old || !next) return { ...at, lost: true };
  let edge = at.edge;
  if (edge < 0) return !outline || old.length === next.length ? null : { ...at, of: next.length, ...(at.loop ? { lost: true } : {}) };   // all round it: round the new outline
  if (outline) {
    // the new loop in the axes of the old one
    const back = (p) => { const l = toLocal(f0, toWorld(f1, p[0], p[1], 0)); return [l.x, l.u, ...p.slice(2)]; };
    const r = followPreps([{ edge: at.edge, id: 'g0', type: 'v' }], old, next.map(back));
    if (r.lost || r.preps.length !== 1) return { ...at, lost: true };
    edge = r.preps[0].edge;
  }
  const out = { ...at, edge, of: next.length, dir: dirOf(next, edge) };
  if (at.from || at.to !== null) {   // a part of the edge stays where it is on the steel; one the edge no longer reaches is a problem at either end (placeOf), never made shorter
    const w = (F, p) => toWorld(F, p[0], p[1], 0), a = old[at.edge], b = next[edge];
    const d = outline ? dot(sub(w(f1, b), w(f0, a)), add(mul(f1.x, out.dir[0]), mul(f1.u, out.dir[1]))) : (b[0] - a[0] + shift) * out.dir[0] + (b[1] - a[1]) * out.dir[1];
    out.from = r3(at.from - d);
    if (Math.abs(out.from) < 0.01) out.from = 0;
    if (at.to !== null) out.to = r3(at.to - d);
  }
  return out;
}
/** A member's part as its line gives it, without what connections cut back: enough to find a weld's place on it. */
export function bare(m, profiles) {
  const profile = getProfile(m.profile, profiles), f = frame(m.start, m.end, m.rotation);
  if (profile && m.curve?.kind) { const dev = lineOfMember(m).dev; return { id: m.id, member: m.id, profile, voff: voffFor(m.position, profile.depth), length: dev, ...partFrame({ m, frame: f }, 0, dev, m.start) }; }
  return profile && { id: m.id, member: m.id, profile, frame: f, voff: voffFor(m.position, profile.depth), length: f.len, ...(m.outline ? { outline: m.outline } : {}), ...(m.curve ? { curve: m.curve } : {}), ...(m.bends ? { bends: { list: m.bends } } : {}), ...(m.shell ? { shell: shellOf(m.shell, f.len, profile.t), shellFrame: f } : {}) };
}
/** The line of a stored weld in the model, or null when it has no place now. byId: the parts of a build, as far as they are there. */
export function lineIn(w, state, byId = null) {
  const m = state.members.find((x) => x.id === w.at.part), of = m || state.members.find((x) => x.id + TWIN === w.at.part), part = byId?.get(w.at.part) || (m && bare(m, state.profiles)), P = part && placeOf(part, w.at, of || null);   // of: a line on the second angle of a pair is measured from the member's start too
  return P?.near || null;
}
/** The `at` of the same world line on another member (a piece of the one it was on, or the one that has taken it in), with the face it is on. */
export function reseat(w, part, path, m = null) {
  const at = seat(part, path, m);
  return at.kind === 'line' && w.at.kind === 'edge' && placeOf(part, at, m).lost ? { ...w.at, part: part.id, lost: true } : at;
}
export function renameWelds(list, map) {
  return list.map((w) => {
    const to = new Map(w.on.map((id) => [id, map(ownerOf(id), id)]));
    return { ...w, on: w.on.map((id) => to.get(id)), at: { ...w.at, part: to.get(w.at.part) } };
  });
}

export function weldPlaceText(w) {
  const a = w.at, side = t('hweld.side.' + (w.sides || 'near'));
  if (a.kind === 'line') return t('hweld.place.line', { side });
  return t(a.edge < 0 ? 'hweld.place.round' : a.loop ? 'hweld.place.cutout' : 'hweld.place.edge', { n: a.edge + 1, hole: a.loop, side });
}
