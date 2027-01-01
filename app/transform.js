/* SPDX-License-Identifier: Apache-2.0 */
/**
 * transform.js — move, rotate and mirror a selection, and change a property on many members (0.4 D1). No DOM.
 *
 * A transform is { A (3×3, rows), t ([x, y, z]), det (±1), kind, deg?, phi? }: a point p goes to A·p + t.
 *   moveXf(dx, dy, dz)          translation
 *   rotateXf([cx, cy], deg)     about the vertical line through (cx, cy), counter-clockwise seen from above
 *   mirrorXf([x1, y1], [x2, y2]) in the vertical plane through two plan points (a grid line, two nodes)
 *   mirrorPlaneXf(p, n)         in any plane, by a point and its normal; an upright one is mirrorXf's. For steel only, as the next
 *   rotateAxisXf(p1, p2, deg)   about the line from p1 to p2 (any direction), by the right-hand rule: seen looking back from p2 to p1,
 *                               counter-clockwise. For steel only: concrete, a footing or a stair cannot lean, so transformRefs leaves them and says so.
 * Rotation about z and mirroring in a vertical plane keep levels level and footings upright.
 *
 * transformRefs(tx, state, refs, xf) — inside model.change: every selected member and footing goes through xf.
 * A member keeps its real section orientation: its new rotation (and, for a mirror, which way it faces) is worked
 * out from where the transform sends its (u, v) axes, so a turned column stays turned with the frame and a mirrored
 * channel faces the other way. A mirror makes the mirror image, which every section DetailCraft knows is itself
 * turned over (I, tube, plate: about v; channel: about u; equal angle: about its diagonal), so the image is the same
 * profile placed the other way round — holes and copes follow (flange hole offsets change side, a channel's top and
 * bottom swap). Connections are not stored geometry: they follow their members. Concrete elements (rc-move.js) take their openings, corbels, dapped ends
 * and the bars placed on them by hand with them; bars read from a file go when they are in refs. Returns
 *   { members, footings, stairs, rc, hand (bars placed by hand), loose (bars of a file), generic? (generic walls), masonry? (walls of block or brick), covers? (surfaces of sheets), connections (moved only with some of their members), notes[] }.
 * A pipe rack or platform whose every member moves goes along whole: its record is moved too, and with it its deck, guard rails and ladders.
 * Members that move without the rest of theirs (or lean) are detached from it, and a note says how many; plantMoves tells which, to ask first.
 *
 * snapOffset(raw, points, nodes, project, { mask, px, step }) — a drag's offset (D2): the held part's points snap onto a grid
 * node within px screen pixels (only nodes reachable in the drag's plane); otherwise the offset goes in `step` mm.
 *
 * manyPatchable(state, ids) / applyToMany(tx, state, ids, field, value) — one property on several members at once
 * (profile, plate thickness / width, material, position, rotation); members it does not apply to are counted.
 */
import { add, mul, frame, voffFor, dot, sub, toWorld } from './geom.js';
import { mirrorStuds } from './studs.js';
import { TWIN } from './double-angle.js';
import { getProfile, plateName } from './profiles.js';
import { membersOf, endsOf, kindHas, kindAsk } from './conn-kinds.js';
import { plateSizeError } from './connections.js';
import { build } from './build.js';
import { mirrorOutline } from './plate.js';
import { isPartCut, turnPartCut } from './part-cuts.js';
import { ownerOf, lineIn, reseat, bare } from './hand-welds.js';
import { moveMasonry, bodyOf } from './mas/mas-rec.js';
import { moveGeneric, edgesOf, footprint } from './gwall.js';
import { moveCover, movedDeck, linesOf as coverLines, cornersOf as coverCorners, letGo } from './cover/cover-rec.js';
import { mirrorPreps } from './prep.js';   // FX.1153
import { mirrorEdgeWeld } from './edge-weld.js';   // FX.1358
import { boltsWith } from './bolt-holes.js';
import { isGenTag } from './gen-kinds.js';
import { genMoves, moveGen, printsOf } from './gen-make.js';   // the forms of the generators follow their steel
import { clean as plantClean, build as plantBuild } from './plantsteel/plantsteel.js';
import { solve as stairSolve } from './steelstair/steelstair.js';
import { mirror2 } from './steelstair/stair-rec.js';
import { mirror3, outline3 } from './steelstair/rail-own.js';
import { outline2 } from './steelstair/stair-make.js';
import { lineOfMember, turnedOver, placeAt } from './curve-shape.js';   // a member rolled to runs or a helix
import { isRuled, askedOf } from './conn-by.js';
import { turnedAngles } from './conn-slots.js';   // slots typed by angle
import { mirrorShell } from './shell-part.js';   // a plate rolled, conical or twisted
import { turnHeld } from './analysis-held.js';   // the supports of the analysis
import { mirrored, pedSeat } from './foot-rec.js';   // the places of a footing's pedestals and starters
import { BARS } from './rebar.js';
import { setThrough } from './rc/handbars.js';
import { tilts, planTurn, moveConcrete, rcLines, rcPoints, listed } from './rc-move.js';   // concrete elements, and bars read from a file

const R = Math.PI / 180;
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function moveXf(dx, dy, dz) {
  const t = [dx, dy, dz].map(Number);
  if (t.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e6)) throw new Error('bad-offset');
  return { kind: 'move', A: I3, t, det: 1 };
}

export function rotateXf(center, deg) {
  const a = Number(deg) * R, [cx, cy] = center.map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(cx) || !Number.isFinite(cy)) throw new Error('bad-angle');
  const c = Math.cos(a), s = Math.sin(a);
  const A = [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  return { kind: 'rotate', A, t: [cx - (c * cx - s * cy), cy - (s * cx + c * cy), 0], det: 1, deg: Number(deg) };
}

export function rotateAxisXf(p1, p2, deg) {
  const a = Number(deg) * R, o = p1.map(Number), d = [0, 1, 2].map((i) => Number(p2[i]) - o[i]), L = Math.hypot(...d);
  if (!Number.isFinite(a)) throw new Error('bad-angle');
  if (o.length !== 3 || o.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7) || !(L >= 1) || !Number.isFinite(L)) throw new Error('bad-axis');
  const [x, y, z] = d.map((n) => n / L), c = Math.cos(a), s = Math.sin(a), k = 1 - c;   // Rodrigues
  const A = [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  const Ao = [0, 1, 2].map((i) => A[i][0] * o[0] + A[i][1] * o[1] + A[i][2] * o[2]);
  return { kind: 'rotate3', A, t: [0, 1, 2].map((i) => o[i] - Ao[i]), det: 1, deg: Number(deg), axis: [x, y, z] };
}

export function mirrorXf(p1, p2) {
  const [x1, y1] = p1.map(Number), [x2, y2] = p2.map(Number);
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  if (!(L > 1e-6) || ![x1, y1].every(Number.isFinite)) throw new Error('bad-mirror');
  const ux = dx / L, uy = dy / L;
  // reflection across the line through p1 with direction (ux, uy): A = 2·d·dᵀ − I in plan, z kept
  const A = [[2 * ux * ux - 1, 2 * ux * uy, 0], [2 * ux * uy, 2 * uy * uy - 1, 0], [0, 0, 1]];
  const t = [x1 - (A[0][0] * x1 + A[0][1] * y1), y1 - (A[1][0] * x1 + A[1][1] * y1), 0];
  return { kind: 'mirror', A, t, det: -1, phi: Math.atan2(uy, ux) / R };
}

export function mirrorPlaneXf(p, n) {
  const o = p.map(Number), l = Math.hypot(...n.map(Number)); if (o.length !== 3 || !o.every(Number.isFinite) || !(l > 1e-9) || !Number.isFinite(l)) throw new Error('bad-mirror');
  const N = n.map((v) => Number(v) / l); if (Math.abs(N[2]) < 1e-9) return mirrorXf([o[0], o[1]], [o[0] - N[1], o[1] + N[0]]);
  const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (i === j ? 1 : 0) - 2 * N[i] * N[j])), k = 2 * dot(o, N);
  return { kind: 'mirror3', A, t: N.map((v) => v * k), det: -1, n: N };
}

export const applyPt = (xf, p) => [0, 1, 2].map((i) => xf.A[i][0] * p[0] + xf.A[i][1] * p[1] + xf.A[i][2] * p[2] + xf.t[i]);
export const applyDir = (xf, d) => [0, 1, 2].map((i) => xf.A[i][0] * d[0] + xf.A[i][1] * d[1] + xf.A[i][2] * d[2]);
const neg = (a) => [-a[0], -a[1], -a[2]];
const clean = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 1e6) / 1e6);
export const cleanPt = (p) => p.map(clean);
export const norm360 = (d) => clean(((d % 360) + 360) % 360) % 360;

/** The rotation (deg) whose frame on start → end has its v along `want`. */
function rotationFor(start, end, want) {
  const f0 = frame(start, end, 0);
  return norm360(Math.atan2(-dot(want, f0.u), dot(want, f0.v)) / R);
}

/**
 * One member through xf: { start, end, rotation, position, holes, cuts, curve?, note, turned }.
 * For a mirror the section is re-placed by its own symmetry (see the header); `kind` is the profile kind.
 */
export function transformMember(m, xf, kind, unequal = false, cutLength = m.curve?.kind ? lineOfMember(m).dev : Math.hypot(...sub(m.end, m.start))) {   // cutLength: the steel's length between its cut ends
  const f = frame(m.start, m.end, m.rotation);
  let start = applyPt(xf, m.start), end = applyPt(xf, m.end);
  const U = applyDir(xf, f.u), V = applyDir(xf, f.v);
  let wantV = V, position = m.position, holes = m.holes.map((h) => ({ ...h })), cuts = m.cuts.map((c) => ({ ...c }));
  const over = (how) => { cuts = cuts.map((c) => (isPartCut(c) ? turnPartCut(c, how) : c)); };
  let note = null, turned = false, S = [[-1, 0], [0, 1]];   // S: a direction (u, v) of the section on the image's section
  if (xf.det < 0) {
    if (kind === 'C' || kind === 'LC') {
      // channel (rolled or cold formed): the image is the channel turned over about u — v' = −V, top and bottom swap
      wantV = neg(V); S = [[1, 0], [0, -1]];
      position = m.position === 'top' ? 'bottom' : m.position === 'bottom' ? 'top' : m.position;
      for (const h of holes) {
        if (h.face === 'web') { h.y = -h.y; slopeOver(h); }
        else { if (h.face === 'top') h.face = 'bottom'; else if (h.face === 'bottom') h.face = 'top'; coneOver(h); }
      }
      for (const c of cuts) { if (isPartCut(c)) continue; if (c.side) c.side = c.side === 'top' ? 'bottom' : 'top'; if (c.web) c.web = -c.web; }
      over({ fv: true });
    } else if ((kind === 'L' && unequal) || kind === 'Z') {
      // unequal angle or Z: its legs (a Z's web and flanges) must stay on U and V, and U, V and the mirrored axis are left-handed, so the piece runs the other way
      // (the same piece of steel turned end for end, which is how a shop makes the opposite hand): holes and copes follow it
      [start, end] = [end, start]; S = [[1, 0], [0, 1]];
      for (const h of holes) { h.x = clean(cutLength - h.x); slopeOver(h); }   // holes are measured from the steel's cut start, which a connection may set back from the line's
      for (const c of cuts) if (!isPartCut(c)) c.end = c.end === 'start' ? 'end' : 'start';
      over({ L: cutLength, rev: true });
      turned = true;
    } else if (kind === 'L') {
      // equal angle: symmetric about its diagonal — u' = V, v' = U; the line keeps the section where it was
      wantV = U; S = [[0, 1], [1, 0]];
      for (const h of holes) h.face = h.face === 'web' ? 'bottom' : h.face === 'bottom' ? 'web' : h.face;   // the legs trade places
      for (const c of cuts) if (c.kind === 'skew') [c.web, c.flange] = [c.flange, c.web];
      over({ swap: true });
      if (m.position !== 'middle') note = 'angle-offset';
    } else {
      // I-shapes, tees, tubes, round tubes, plates, flats: symmetric about v — v' = V, u' = −U: flange and plate holes change side
      for (const h of holes) {
        if (h.face === 'web') { if (h.wall) h.wall = -h.wall; coneOver(h); }   // the near wall is now the far one
        else { h.y = -h.y; slopeOver(h); }
      }
      over({ fu: true });
      for (const c of cuts) { if (c.kind === 'skew' && c.flange) c.flange = -c.flange; if (c.kind === 'saddle') { c.turn = (180 - c.turn) % 180; c.offset = -c.offset || 0; } }   // a saddle cut's other tube is mirrored with it
    }
  }
  for (const h of holes) h.y = clean(h.y);
  if (m.curve?.kind && xf.det < 0) {   // its image bends to the image's side of the section, and a helix climbs the other way round; it is laid from the image of its first end
    const W = lineOfMember(m), q = W.at(turned ? W.dev : 0), sg = turned ? -1 : 1, side = add(mul(q.u, S[1][0]), mul(q.v, S[1][1]));
    const curve = turnedOver(m.curve, S, { swap: turned, flip: true });
    return { ...placeAt(curve, applyPt(xf, q.p), applyDir(xf, mul(q.x, sg)), applyDir(xf, side)), position, holes, cuts, note, turned, curve };
  }
  start = cleanPt(start); end = cleanPt(end);
  const rotation = rotationFor(start, end, wantV), studs = xf.det < 0 && m.studs ? mirrorStuds(m.studs, S[0][0]) : null;   // studs in ribs: left and right, and the way a group leans
  return { start, end, rotation, position, holes, cuts, note, turned, ...(studs ? { studs } : {}), ...(m.curve?.kind ? { curve: m.curve } : m.curve ? { curve: curveThrough(m.curve, f, xf, frame(start, end, rotation)) } : {}) };
}

/** A slot seen the other way round on its face: its slope is the other way. */
function slopeOver(h) { if (h.slot) h.slot = { ...h.slot, a: (180 - h.slot.a) % 180 }; }
/** A countersink seen from the other side of its wall. */
function coneOver(h) { if (h.cone) h.cone = { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' }; }
/** A rolled member's curve: the arc goes to the side its image is on, which may be the section's other side, or its other axis (an equal angle's legs trade). */
function curveThrough(c, f, xf, nf) {
  const to = applyDir(xf, c.axis === 'weak' ? f.u : f.v), du = dot(to, nf.u), dv = dot(to, nf.v), weak = Math.abs(du) > Math.abs(dv);
  return { rise: c.rise * ((weak ? du : dv) < 0 ? -1 : 1), axis: weak ? 'weak' : 'strong' };
}

/**
 * How the places at a column's foot (x along the section's depth, y to its left seen from above) go to those of its mirror image, which has its own
 * depth again: [[a, b], [c, d]] with x' = a·x + b·y, y' = c·x + d·y.
 */
function footImage(was, m, xf) {
  const axes = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [[v[0] / l, v[1] / l, 0], [-v[1] / l, v[0] / l, 0]]; };
  const A = axes(was).map((q) => applyDir(xf, q)), B = axes(frame(m.start, m.end, m.rotation).v);
  return B.map((b) => A.map((a) => dot(a, b)));
}

/** An angle mirrored with a top/bottom position: its line moves so the steel lands where the image is. */
function angleShift(m, prof, out, xf) {
  const f = frame(m.start, m.end, m.rotation);
  const off = voffFor(m.position, prof.depth);
  const want = applyDir(xf, f.v).map((n) => n * off);           // where the section center went
  const nf = frame(out.start, out.end, out.rotation);
  const have = nf.v.map((n) => n * voffFor(m.position, prof.depth));
  const d = sub(want, have);
  out.start = cleanPt(out.start.map((n, i) => n + d[i]));
  out.end = cleanPt(out.end.map((n, i) => n + d[i]));
}

/**
 * What a move of refs does to the racks and platforms: { whole: the records that go along, loose: ids of members that would leave theirs }.
 */
export function plantMoves(state, refs, xf) {
  const ids = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id)), of = new Map(), whole = [], loose = [];
  for (const m of state.members) if (m.gen && !isGenTag(m.gen)) { const id = m.gen.split(':')[0]; if (!of.has(id)) of.set(id, []); of.get(id).push(m.id); }
  for (const [id, all] of of) {
    const go = all.filter((x) => ids.has(x)), rec = (state.plant || []).find((x) => x.id === id);
    // (a record has its limits: a platform moved to under 300 is none any more)
    if (rec && go.length === all.length && xf.A[2][2] > 1 - 1e-9 && plantThrough(rec.rec, xf, 0)) whole.push(rec); else loose.push(...go);
  }
  const g = genMoves(state, ids, xf);
  return { whole, loose: [...loose, ...g.loose], gens: g.whole };
}
/**
 * A rack's or platform's record through xf (`turn`: degrees in plan). A mirror image has its far side where the near one was: what is numbered or
 * named across it changes over, and so does what stands on its edges (hostedThrough).
 */
function plantThrough(rec, xf, turn) {
  const dz = xf.t[2], out = { ...rec, origin: applyPt(xf, rec.origin), angle: norm360(xf.det < 0 ? 2 * xf.phi - rec.angle : rec.angle + (turn || 0)), baseZ: clean(rec.baseZ + dz) };
  if (rec.kind === 'platform') out.z = clean(rec.z + dz);
  if (xf.det < 0) {
    const W = rec.kind === 'rack' ? rec.width : rec.spansY.reduce((a, b) => a + b, 0), a = out.angle * R, other = { A: 'B', B: 'A' };
    out.origin = [out.origin[0] + W * Math.sin(a), out.origin[1] - W * Math.cos(a), out.origin[2]];
    if (rec.kind === 'platform') { out.spansY = [...rec.spansY].reverse(); out.openings = rec.openings.map((o) => ({ ...o, y: W - o.y - o.h })); }
    else { out.braceSides = other[rec.braceSides] || rec.braceSides; if (rec.cantilever) out.cantilever = { ...rec.cantilever, side: other[rec.cantilever.side] }; }
  }
  out.origin = cleanPt(out.origin);
  return plantClean(out);
}
/** A guard rail's or ladder's record when the platform it stands on goes through xf. */
function hostedThrough(rec, host, xf) {
  const out = JSON.parse(JSON.stringify(rec));
  if (rec.kind === 'ladder') out.bottomZ = clean(rec.bottomZ + xf.t[2]);
  if (xf.det < 0) {
    const len = (e) => (e % 2 ? host.spansY : host.spansX).reduce((a, b) => a + b, 0), over = (e) => (e % 2 ? e : 2 - e);   // the edges along the platform trade places; every edge runs the other way
    if (rec.kind === 'ladder') { out.host.at = Math.max(0, len(rec.host.edge) - rec.host.at); out.host.edge = over(rec.host.edge); }
    else {
      out.host.edges = rec.host.edges.map(over).sort();
      out.gaps = rec.gaps.filter((g) => g.at < len(g.edge)).map((g) => { const L = len(g.edge), end = Math.min(L, g.at + g.width); return { edge: over(g.edge), at: L - end, width: Math.max(100, end - g.at) }; });
    }
  }
  return plantClean(out) || rec;
}
/** Moves plant record `p` (all its members have moved) and what stands on it. A mirror renames its members after the places they now have. Returns the members it could not name. */
function movePlant(tx, p, xf, turn) {
  const s = tx.s, was = p.rec, rec = plantThrough(was, xf, turn), mine = s.members.filter((m) => m.gen && m.gen.startsWith(p.id + ':'));
  if (!rec) return mine;
  const lost = [];
  if (xf.det < 0) {
    const free = plantBuild(rec).members, name = new Map(), near = (a, b) => Math.hypot(...sub(a, b)) < 1;
    for (const g of plantBuild(was).members) {
      const a = applyPt(xf, g.start), b = applyPt(xf, g.end), i = free.findIndex((n) => n.type === g.type && ((near(a, n.start) && near(b, n.end)) || (near(a, n.end) && near(b, n.start))));
      if (i >= 0) name.set(g.key, free.splice(i, 1)[0].key);
    }
    for (const m of mine) { const k = name.get(m.gen.slice(p.id.length + 1)); if (k) m.gen = p.id + ':' + k; else lost.push(m); }
    const gone = [...(p.detached || []).map((k) => name.get(k)).filter(Boolean), ...(lost.length ? free.map((g) => g.key) : [])];
    if (gone.length) p.detached = gone; else delete p.detached;
    for (const m of lost) delete m.gen;
  }
  for (const h of s.plant) if (h.rec.host?.plant === p.id) h.rec = hostedThrough(h.rec, was, xf);
  p.rec = rec;
  return lost;
}

/** MW.1513: the frame (and set path) of a placed bar through a transform. */
export function movedHand(b, xf) {
  const p = (q) => cleanPt(applyPt(xf, q)), d = (v) => applyDir(xf, v);
  // MW.1645: a bar's third coordinate is along x × y, which a mirror turns round
  const mirrored = xf.det < 0 && b.shape === 'K' && b.pts.some((q) => q.length === 3);
  // MW.1656: a crank square to the bar's plane is along that third direction too
  const cranks = xf.det < 0 && b.cranks?.some((c) => Math.abs(c.side) === 2) ? { cranks: b.cranks.map((c) => (Math.abs(c.side) === 2 ? { ...c, side: -c.side } : c)) } : {};
  return { ...cranks, ...(mirrored ? { pts: b.pts.map((q) => [q[0], q[1], -q[2] + 0]) } : {}), ...(b.set ? setThrough(b, BARS.get(b.bar), p, d, xf.det < 0) : { frame: { o: p(b.frame.o), x: d(b.frame.x), y: d(b.frame.y) } }) };
}

/**
 * Moves / rotates / mirrors every member and footing in refs, inside a model.change (tx). Connections in refs are
 * ignored (they follow their members); connections joining a moved and a staying member are counted.
 */
export function transformRefs(tx, state, refs, xf) {
  const memberIds = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id));
  const footingIds = new Set(refs.filter((r) => r.kind === 'footing').map((r) => r.id));
  const stairIds = new Set(refs.filter((r) => r.kind === 'stair').map((r) => r.id));
  const notes = [], turned = new Set(), ruled = new Set(state.connections.filter((c) => c.by && membersOf(c).some((id) => memberIds.has(id)) && isRuled(c)).map((c) => c.id));
  let n = 0, nf = 0;
  // about a line that is not plumb, only steel turns: concrete, a footing or a stair would lean, so they stay and the note says how many
  const { go, stay } = whoGoes(state, refs, xf), ofKind = (kind) => new Set(go.filter((r) => r.kind === kind).map((r) => r.id));
  if (stay.length) { notes.push({ key: 'xf.note.upright', n: stay.length }); footingIds.clear(); stairIds.clear(); }
  const rcIds = ofKind('rc'), concrete = moveConcrete(state, rcIds, ofKind('rcbar'), xf);   // what cannot stand where it would go stops all of it, before anything is written
  if (concrete.sided.length) notes.push({ key: 'xf.note.slab-sides', n: concrete.sided.length, name: listed(concrete.sided) });
  if (concrete.swung) notes.push({ key: 'xf.note.fit', n: concrete.swung });
  const turn = planTurn(xf);   // in plan, for what stays upright
  // the steel as cut, before anything moves: only when a hole has to be measured from a piece's other end
  const isUnequal = (prof) => prof?.kind === 'L' && prof.h !== undefined && prof.h !== prof.b, endForEnd = (prof) => isUnequal(prof) || prof?.kind === 'Z';
  const { whole, loose, gens } = plantMoves(state, refs, xf), printed = new Map(gens.map((g) => [g.id, printsOf(state, g)]));
  // a surface of sheets goes with what it stands on, picked or not, and one by points when it is picked. A form that does not go whole (a mirror image is none) leaves its surface on the purlins under it
  const sheets = new Map(), formsKept = new Set(gens.map((g) => g.id)), picked = ofKind('cover'); let held = 0;
  for (const x of state.covers || []) {
    const { id, phase, ...w } = x, { on } = w, own = on?.gen ? state.members.filter((m) => m.gen?.split(':')[0] === on.gen) : [];
    const goes = !on ? picked.has(id) : on.gen ? own.length > 0 && own.every((m) => memberIds.has(m.id)) : on.slab ? rcIds.has(on.slab) : on.steel.every((q) => memberIds.has(q));
    if (goes) { const q = on?.gen && !formsKept.has(on.gen) ? letGo(w, own) : w; const slab = on?.slab && w.kind === 'deck' && state.rc.elements.find((e) => e.id === on.slab), to = (p) => applyPt(xf, p); if (q) sheets.set(id, slab ? movedDeck(q, slab, concrete.elements.get(on.slab) || slab, to, xf.det < 0) : moveCover(q, to, xf.det < 0)); } else if (picked.has(id)) held++;
  }
  if (held) notes.push({ key: 'cover.note.held', n: held });
  const bolts = boltsWith(state, memberIds).filter((b) => !memberIds.has(b.on)).map((b) => b.id);   // the bolts put in one by one that go through this steel only; one tied to a plate of it goes with that (moveTied)
  let made = null;   // the steel before the edit
  if (xf.det < 0 && state.members.some((m) => memberIds.has(m.id) && (m.holes.length || m.cuts.some(isPartCut)) && endForEnd(getProfile(m.profile, state.profiles)))) { try { made = build(state).byId; } catch { /* a model that does not build: the lines' own lengths */ } }
  // a mirror image turns a part's own axes over: a weld put in by hand is found again where its line's image is
  const imaged = []; let stood = null;
  if (xf.det < 0 && state.welds?.length) {
    const conns = new Map(state.connections.map((c) => [c.id, c])), goes = (own) => memberIds.has(own) || stairIds.has(own) || (conns.has(own) && membersOf(conns.get(own)).every((id) => memberIds.has(id)));
    const mine = state.welds.filter((w) => goes(ownerOf(w.at.part)));
    if (mine.length) { let was = made; try { was ||= build(state).byId; } catch { /* the lines of the members say it */ } stood = was; for (const w of mine) { const path = lineIn(w, state, was); if (path) imaged.push([w, path.map((p) => applyPt(xf, p)), was?.get(w.at.part) ? applyPt(xf, middleOf(was.get(w.at.part))) : null]); } }
  }
  // slots typed by angle: the frames of the pieces their angles are measured from, before they move (conn-slots.js)
  const angled = state.connections.filter((c) => ['shDir', 'shfDir', 'shwDir', 'shbDir'].some((k) => c.params[k] === 2)), seen = (list) => { const by = new Map(list.map((m) => [m.id, m])); return (id) => { const m = by.get(id); return m && { m, frame: frame(m.start, m.end, m.rotation) }; }; }, before = angled.length ? seen(state.members.map((m) => ({ ...m }))) : null, axesOf = new Map(angled.map((c) => [c.id, structuredClone(c)]));
  const depths = new Map(xf.det < 0 ? state.members.filter((m) => memberIds.has(m.id)).map((m) => [m.id, frame(m.start, m.end, m.rotation).v]) : []);   // where each one's depth pointed
  const was = new Map(state.members.filter((m) => memberIds.has(m.id)).map((m) => [m.id, { start: m.start, end: m.end }]));
  for (const m of state.members) {
    if (!memberIds.has(m.id)) continue;
    const prof = getProfile(m.profile, state.profiles);
    const out = transformMember(m, xf, prof?.kind, isUnequal(prof), made?.get(m.id)?.length);
    if (out.note === 'angle-offset' && prof) angleShift(m, prof, out, xf);
    // FX.1358: a mirrored plate's edge welds are renumbered from its shape before the mirror
    if (xf.det < 0 && prof?.kind === 'PL') for (const w of (state.edgeWelds || []).filter((q) => q.on === m.id)) tx.updateEdgeWeld(w.id, mirrorEdgeWeld(w, { outline: m.outline, length: Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1], m.end[2] - m.start[2]), profile: prof }));
    tx.updateMember(m.id, { rigid: true, start: out.start, end: out.end, rotation: out.rotation, position: out.position, holes: out.holes, cuts: out.cuts, ...(out.curve ? { curve: out.curve } : {}), ...(out.studs ? { studs: out.studs } : {}),
      ...(xf.det < 0 && m.shell ? { shell: mirrorShell(m.shell) } : {}),   // shell.js: the other hand
      ...(xf.det < 0 && m.outline ? { outline: mirrorOutline(m.outline), rigid: true } : {}),
      ...(xf.det < 0 && m.preps?.length && !['C', 'L'].includes(prof?.kind) ? { preps: mirrorPreps(m.preps, m.outline?.pts?.length || 4, !!m.outline) } : {}) });   // FX.1153: the edges follow the mirrored outline   // FX.852: the outline turns over with its holes
    if (out.turned) for (const c of state.connections) if (kindHas(c, 'turns') && endsOf(c).some(([id]) => id === m.id)) tx.swapConnectionEnd(c.id, m.id);   // its gusset stays on the same physical end
    if (out.turned) turned.add(m.id);
    n++;
  }
  // FX.1358: what is tied to a plate goes through the same transform as the plate
  tx.moveTied?.(memberIds, (p) => cleanPt(applyPt(xf, p)), (d) => applyDir(xf, d).map((v) => Math.round(v * 1e6) / 1e6 + 0));
  if (tx.s?.analysis?.supports?.some((x) => x.on && memberIds.has(x.on.member))) {   // the supports of the analysis turn with their members (analysis-held.js)
    const of = (list) => new Map(list.filter((m) => memberIds.has(m.id)).map((m) => [m.id, m])), q = turnHeld(tx.s.analysis.supports, [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => applyDir(xf, e)), was, of(tx.s.members), turned);
    if (q.supports !== tx.s.analysis.supports) tx.s.analysis = { ...tx.s.analysis, supports: q.supports };
    if (q.askew) notes.push({ key: 'xf.note.held-askew', n: q.askew });
  }
  // what a mirror puts on the other side of a connection (conn-kinds.js mirrored)
  if (xf.det < 0) for (const c of state.connections) { const p = kindAsk(c, 'mirrored', c, { moved: memberIds, turned, image: (id) => footImage(depths.get(id), tx.s.members.find((q) => q.id === id), xf) }); if (p) { const { extra, design, ...params } = p; tx.updateConnection(c.id, params); if (extra || design) tx.setConnFields(c.id, { ...(extra ? { extra } : {}), ...(design ? { design } : {}) }); } }
  // what a connection says in the directions of the model (conn-kinds.js worldTurn): it turns with its member
  for (const c of state.connections) { const p = kindAsk(c, 'worldTurn', c, { moved: memberIds, dir: (d) => applyDir(xf, d), at: (p) => applyPt(xf, p), was: (id) => was.get(id), now: (id) => tx.s.members.find((q) => q.id === id) }); if (p) tx.updateConnection(c.id, p); }
  for (const c of angled) if (membersOf(c).every((id) => memberIds.has(id))) { const p = turnedAngles(axesOf.get(c.id), tx.s.connections.find((q) => q.id === c.id), before, seen(tx.s.members), (v) => applyDir(xf, v)); if (p) tx.updateConnection(c.id, p); }
  if (ruled.size) for (const c of tx.s.connections) if (ruled.has(c.id)) tx.stampConnection(c.id, { r: c.by.r, q: askedOf(c) });   // one as its rule made it is still that, on its other side
  for (const p of whole) loose.push(...movePlant(tx, p, xf, turn).map((m) => m.id));
  if (bolts.length) { const by = new Set(bolts); for (const b of tx.s.bolts) if (by.has(b.id)) { b.head = cleanPt(applyPt(xf, b.head)); b.axis = applyDir(xf, b.axis).map((v) => Math.round(v * 1e6) / 1e6 + 0); } }
  let unbolted = 0;
  for (const g of gens) unbolted += moveGen(tx, g, printed.get(g.id), xf, turn, memberIds);
  if (unbolted) notes.push({ key: 'gen.note.unbolted', n: unbolted });
  for (const id of loose) tx.detachMember(id);
  if (loose.length) notes.push({ key: 'xf.note.detached', n: loose.length });
  for (const f of state.footings) {
    if (!footingIds.has(f.id)) continue;
    const p = cleanPt(applyPt(xf, [f.x, f.y, f.top]));
    let rotation = Number(f.rotation) || 0;
    if (turn !== null) rotation = norm360(rotation + turn);
    else if (xf.kind === 'mirror') rotation = norm360(2 * xf.phi - rotation);
    tx.updateFooting(f.id, { x: p[0], y: p[1], top: p[2], rotation, ...(xf.kind === 'mirror' ? mirrored(f) : {}) });
    nf++;
  }
  // a stair (0.4 D23): its foot moves; it turns with a rotation; a mirror sends its climb the mirrored way (a straight
  // stair is its own mirror image about its center line, but for a handrail on one side)
  let ns = 0;
  for (const x of state.stairs || []) {
    if (!stairIds.has(x.id)) continue;
    const p = cleanPt(applyPt(xf, [x.x, x.y, x.z]));
    let dir = Number(x.dir) || 0;
    if (turn !== null) dir = norm360(dir + turn);
    else if (xf.kind === 'mirror') dir = norm360(2 * xf.phi - dir);
    const rails = xf.det < 0 ? { left: 'right', right: 'left' }[x.rails] : null;
    tx.updateStair(x.id, { x: p[0], y: p[1], z: p[2], dir, ...(rails ? { rails } : {}), ...(xf.det < 0 && x.gen > 1 ? (x.gen === 3 ? mirror3 : mirror2)(x) : {}) });
    ns++;
  }
  if (imaged.length) {
    let now = null; try { now = build(tx.s).byId; } catch { /* as above */ }
    // a connection's plate is made anew where its kind puts it: a shear tab stays on the same face of the web, so it is not the image of the old one. Its weld goes with the plate
    // the two angles of a double angle, or of the bottom chord of a bought joist, change places: each weld goes with the one that lies where its own did
    const other = new Map(); if (now && stood) for (const m of tx.s.members) for (const [a, b] of [[m.id, m.id + TWIN], ...(m.joist ? [[m.id + '.b1', m.id + '.b2']] : [])]) { if (!memberIds.has(m.id) || ![a, b].every((id) => now.has(id) && stood.has(id))) continue; const at = applyPt(xf, middleOf(stood.get(a))), far = (id) => Math.hypot(...sub(middleOf(now.get(id)), at)); if (far(b) < far(a) - 0.01) { other.set(a, b); other.set(b, a); } }
    const swap = (id) => other.get(id) || id;
    tx.putWelds(imaged.map(([w0, path, mid]) => {
      const w = other.has(w0.at.part) || w0.on.some((id) => other.has(id)) ? { ...w0, on: w0.on.map(swap), at: { ...w0.at, part: swap(w0.at.part) } } : w0;
      const m = tx.s.members.find((q) => q.id === ownerOf(w.at.part)) || null, part = now?.get(w.at.part) || (m && bare(m, tx.s.profiles)); if (!part) return w;
      const at = reseat(w, part, path, m), by = at.lost && !m && mid ? sub(middleOf(part), mid) : null;
      return { ...w, at: by ? reseat(w, part, path.map((p) => add(p, by)), m) : at };
    }));
  }
  // MW.1513: a placed bar or set: its frame and its path go through the same transform
  const handIds = ofKind('rchand'), hands = new Map();
  for (const b of state.rc?.placed || []) if (handIds.has(b.id) || rcIds.has(b.host)) hands.set(b.id, movedHand(b, xf));   // those on an element that goes, too, once each
  if (hands.size) tx.updatePlacedMany(hands);
  if (concrete.elements.size || concrete.loose.size) tx.putConcrete(concrete);
  const gIds = ofKind('gwall'), walls = new Map((state.genericWalls || []).filter((w) => gIds.has(w.id)).map((w) => [w.id, moveGeneric(w, (p) => applyPt(xf, p), xf.det < 0)]));   // generic walls: a mirror changes the side that their body and their arc are on
  if (walls.size) tx.putGeneric(walls);
  const kIds = ofKind('masonry'), laid = new Map((state.masonry || []).filter((w) => kIds.has(w.id)).map((w) => [w.id, moveMasonry(w, (p) => applyPt(xf, p), xf.det < 0)]));
  if (laid.size) tx.putMasonry(laid);
  if (sheets.size) tx.putCovers(sheets);
  let split = 0;
  for (const c of state.connections) {
    const parts = membersOf(c);
    const moved = parts.filter((id) => memberIds.has(id)).length;
    if (moved && moved < parts.length) split++;
  }
  if (split) notes.push({ key: 'xf.note.split', n: split });
  return { members: n, footings: nf, stairs: ns, rc: concrete.elements.size, hand: hands.size, loose: concrete.loose.size, ...(walls.size ? { generic: walls.size } : {}), ...(laid.size ? { masonry: laid.size } : {}), ...(sheets.size ? { covers: sheets.size } : {}), connections: split, notes };
}
/** Which of refs go through xf, and which stay because they would lean: { go, stay }. A bar placed by hand stays with its element. */
export function whoGoes(state, refs, xf) {
  if (!tilts(xf)) return { go: refs, stay: [] };
  const rc = new Set(refs.filter((r) => r.kind === 'rc').map((r) => r.id)), held = new Set((state.rc?.placed || []).filter((b) => rc.has(b.host)).map((b) => b.id));
  const stays = (r) => ['footing', 'stair', 'rc', 'gwall', 'masonry'].includes(r.kind) || (r.kind === 'rchand' && held.has(r.id));
  return { go: refs.filter((r) => !stays(r)), stay: refs.filter(stays) };
}

const middleOf = (p) => toWorld(p.frame, p.length / 2, 0, 0, p.voff || 0);

/** Lines of the selection (members as their axes, footings as their outline at the top) relative to a base point. */
export function ghostLines(state, refs, base) {
  const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
  const rel = (p) => [p[0] - base[0], p[1] - base[1], p[2] - base[2]];
  const out = [];
  for (const m of state.members) if (ids.has('member:' + m.id)) out.push([rel(m.start), rel(m.end)]);
  for (const f of state.footings) {
    if (!ids.has('footing:' + f.id)) continue;
    const a = (Number(f.rotation) || 0) * R, c = Math.cos(a), s = Math.sin(a);
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [f.x + c * i * f.L / 2 - s * j * f.B / 2, f.y + s * i * f.L / 2 + c * j * f.B / 2, f.top]);
    for (let i = 0; i < 4; i++) out.push([rel(k[i]), rel(k[(i + 1) % 4])]);
    (f.peds || []).forEach((_, n) => { const q = pedSeat(f, n), r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [q.x + c * i * q.L / 2 - s * j * q.B / 2, q.y + s * i * q.L / 2 + c * j * q.B / 2, q.top]); for (let i = 0; i < 4; i++) out.push([rel(r[i]), rel(r[(i + 1) % 4])]); });
  }
  for (const x of state.stairs || []) if (ids.has('stair:' + x.id)) out.push(...stairOutline(x).map(([a, b]) => [rel(a), rel(b)]));
  for (const g of state.rc?.placed || []) if (ids.has('rchand:' + g.id)) { const q = handPoints(g); for (let i = 1; i < q.length; i++) out.push([rel(q[i - 1]), rel(q[i])]); }   // MW.1513
  for (const e of state.rc?.elements || []) if (ids.has('rc:' + e.id)) out.push(...rcLines(e).map(([a, b]) => [rel(a), rel(b)]));
  for (const g of state.rc?.loose || []) if (ids.has('rcbar:' + g.id)) for (let i = 1; i < g.pts.length; i++) out.push([rel(g.pts[i - 1]), rel(g.pts[i])]);
  for (const w of state.genericWalls || []) if (ids.has('gwall:' + w.id)) out.push(...edgesOf(w).map(([a, b]) => [rel(a), rel(b)]));
  for (const w of state.masonry || []) if (ids.has('masonry:' + w.id)) out.push(...edgesOf(bodyOf(w)).map(([a, b]) => [rel(a), rel(b)]));
  for (const w of state.covers || []) if (ids.has('cover:' + w.id)) out.push(...coverLines(w).map(([a, b]) => [rel(a), rel(b)]));
  return out;
}
/** MW.1513: the line a placed bar or set is drawn and moved by: a set's path, a single bar's first leg. */
export const handPoints = (b) => (b.set ? b.set.path : [b.frame.o, b.frame.o.map((v, i) => v + b.frame.x[i] * (b.dims.A || 500))]);

/** A stair as lines: its plan rectangle at the foot (width × run) and the climb up its middle. */
export function stairOutline(x) {
  if (x.gen === 3) return outline3(x).lines;
  if (x.gen === 2) return outline2(x, (n) => getProfile(n, [])).lines;
  const a = (Number(x.dir) || 0) * R, c = Math.cos(a), s = Math.sin(a);
  const run = x.gen ? Math.max(0, stairSolve(x).run) || 0 : (Math.max(2, Math.ceil(x.rise / x.maxRiser - 1e-9)) - 1) * x.going;
  const P = (al, ac, up) => [x.x + c * al - s * ac, x.y + s * al + c * ac, x.z + up];
  const q = [P(0, -x.width / 2, 0), P(run, -x.width / 2, 0), P(run, x.width / 2, 0), P(0, x.width / 2, 0)];
  return [...q.map((p, i) => [p, q[(i + 1) % 4]]), [P(0, 0, 0), P(run, 0, x.rise)]];
}

/** The plan center of the selection (for "rotate about the selection's middle"). */
export function selectionCenter(state, refs) {
  const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); z0 = Math.min(z0, p[2]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
  for (const m of state.members) if (ids.has('member:' + m.id)) { take(m.start); take(m.end); }
  for (const f of state.footings) if (ids.has('footing:' + f.id)) take([f.x, f.y, f.top]);
  for (const x of state.stairs || []) if (ids.has('stair:' + x.id)) for (const [a, b] of stairOutline(x)) { take(a); take(b); }
  for (const g of state.rc?.placed || []) if (ids.has('rchand:' + g.id)) handPoints(g).forEach(take);   // MW.1513
  for (const e of state.rc?.elements || []) if (ids.has('rc:' + e.id)) rcPoints(e).forEach(take);
  for (const g of state.rc?.loose || []) if (ids.has('rcbar:' + g.id)) g.pts.forEach(take);
  for (const w of state.genericWalls || []) if (ids.has('gwall:' + w.id)) footprint(w).forEach((p) => take([p[0], p[1], w.z0]));
  for (const w of state.masonry || []) if (ids.has('masonry:' + w.id)) footprint(bodyOf(w)).forEach((p) => take([p[0], p[1], w.z0]));
  for (const w of state.covers || []) if (ids.has('cover:' + w.id)) coverCorners(w).forEach(take);
  if (!Number.isFinite(x0)) return null;
  return [clean((x0 + x1) / 2), clean((y0 + y1) / 2), clean(z0)];
}

// ---- dragging (D2) ----

/**
 * raw: the pointer's offset in mm (already in the drag's plane); points: the held part's own points (member ends,
 * footing center); nodes: grid nodes [x, y, z]; project(p) → { x, y, behind } screen px; mask: which axes the drag moves
 * ([1, 1, 0] across a plan, [1, 0, 1] in an elevation, [0, 0, 1] up and down). Returns { offset, node, point }.
 */
export function snapOffset(raw, points, nodes, project, { mask = [1, 1, 1], px = 18, step = 10 } = {}) {
  let best = null;
  // PERF.81: a node's screen place does not depend on which dragged point is asked about, so it is worked out once (it was once per point per node)
  const seen = new Map();
  const place = (n) => { let s = seen.get(n); if (!s) { s = project(n); seen.set(n, s); } return s; };
  for (const p of points) {
    const q = [p[0] + raw[0], p[1] + raw[1], p[2] + raw[2]];
    const sq = project(q);
    if (sq.behind) continue;
    for (const n of nodes) {
      const d = [n[0] - p[0], n[1] - p[1], n[2] - p[2]];
      if (d.some((v, i) => !mask[i] && Math.abs(v) > 0.5)) continue;          // not reachable in this drag's plane
      const sn = place(n);
      if (sn.behind) continue;
      const k = Math.hypot(sn.x - sq.x, sn.y - sq.y);
      if (k <= px && (!best || k < best.k)) best = { k, d, n, p };
    }
  }
  if (best) return { offset: best.d.map((v, i) => (mask[i] ? clean(v) : 0)), node: best.n, point: best.p };
  return { offset: raw.map((v, i) => (mask[i] ? clean(Math.round(v / step) * step) : 0)), node: null, point: null };
}

// ---- one property on many members ----

export const MANY_FIELDS = ['profile', 'plateT', 'plateW', 'material', 'position', 'rotation', 'camber', 'studs', 'finish'];   // studs: a whole layout (studs.js), or null to take them off

/**
 * For each field: { value (shared) | varies: true, applies (members it can change), skipped (members it can't) }.
 * Profile and position are for beams, columns and braces; plate thickness and width for plates.
 */
export function manyPatchable(state, ids) {
  const set = new Set(ids);
  const mem = state.members.filter((m) => set.has(m.id));
  const out = {};
  const gather = (field, ok, get) => {
    const use = mem.filter(ok);
    const vals = [...new Set(use.map(get).map((v) => (typeof v === 'number' ? clean(v) : v)))];
    out[field] = { applies: use.length, skipped: mem.length - use.length, varies: vals.length > 1, value: vals.length === 1 ? vals[0] : null };
  };
  const plateDim = (m, k) => getProfile(m.profile, state.profiles)?.[k];
  gather('profile', (m) => m.type !== 'plate', (m) => m.profile);
  gather('plateT', (m) => m.type === 'plate', (m) => plateDim(m, 't'));
  gather('plateW', (m) => m.type === 'plate' && !m.outline && !m.shell, (m) => plateDim(m, 'b'));   // a shaped plate's width is its outline's
  gather('material', () => true, (m) => m.material);
  gather('finish', () => true, (m) => m.finish || '');
  gather('position', (m) => m.type !== 'plate' && !m.curve?.kind, (m) => m.position);
  gather('rotation', (m) => m.curve?.kind !== 'helix', (m) => m.rotation);
  gather('camber', (m) => m.type === 'beam' && !m.curve, (m) => m.camber || 0);   // a rolled beam has none (studs.js)
  gather('studs', (m) => m.type === 'beam' && !m.curve, (m) => (m.studs ? JSON.stringify(m.studs) : ''));
  return out;
}

/** Sets one field on every member in ids it applies to (inside model.change). Returns { changed, skipped }. */
export function applyToMany(tx, state, ids, field, value) {
  if (!MANY_FIELDS.includes(field)) throw new Error('unknown-field');
  const set = new Set(ids);
  let changed = 0, skipped = 0;
  for (const m of state.members) {
    if (!set.has(m.id)) continue;
    let patch = null;
    if (field === 'profile' && m.type !== 'plate') patch = { profile: value };
    else if ((field === 'plateT' || field === 'plateW') && m.type === 'plate' && !(field === 'plateW' && (m.outline || m.shell))) {
      const p = getProfile(m.profile, state.profiles);
      const t = field === 'plateT' ? Number(value) : p?.t ?? 20, w = field === 'plateW' ? Number(value) : p?.b ?? 200;
      if (!(t > 0 && w > 0)) throw new Error(plateSizeError(field === 'plateT' ? 'tp' : 'width', Number(value)));
      patch = { profile: plateName(t, w) };
    } else if (field === 'material' || field === 'finish') patch = { [field]: value };
    else if (field === 'position' && m.type !== 'plate' && !m.curve?.kind) patch = { position: value };
    else if (field === 'rotation' && m.curve?.kind !== 'helix') patch = { rotation: Number(value) };
    else if ((field === 'camber' || field === 'studs') && m.type === 'beam' && !m.curve) patch = { [field]: value || null };
    if (!patch) { skipped++; continue; }
    if (m.gen && field !== 'camber' && field !== 'studs' && field !== 'finish') tx.detachMember(m.id);   // it no longer is as its rack or platform makes it (the panel asks first)
    tx.updateMember(m.id, patch);
    changed++;
  }
  return { changed, skipped };
}

/** Section outline of a member in world space at station x (for tests: a mirror must give the mirror image). */
export function worldSection(m, prof, x = 0) {
  const f = frame(m.start, m.end, m.rotation);
  const voff = voffFor(m.position, prof.depth);
  return prof.loops[0].map(([u, v]) => [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.u[i] * u + f.v[i] * (v + voff)));
}
