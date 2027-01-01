/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry, and names and values in the IFC file (a data format); the app words what coverNotes and readCover answer */
/**
 * cover/cover-ifc.js — the surfaces of sheets in an IFC4 file, and back: roofs, walls and decks with their trims, gutters, downspouts and pour stops. No DOM. Millimetres.
 * Written after everything else (ifc.js), so that no other line, number or GlobalId of the file changes for it: its place in the storeys is a relation of its own.
 *
 *   writeCovers(state, built, kit)      kit: what writeIfc writes with
 *   definitionOf(text) → what a "Definition" holds, or null        readCover(def) → null: not ours | { why, vars? } | { on, slab, cover, shapes, trims, lost: how many of its trims and gutters cannot be made again }      of a group of a file. Untrusted      why: 'version' | 'record' | what checkCover says
 *   bringCover(tx, got, { slab, phase }) → { id, points, bare? } | { why }      inside a change. bare: a deck without the slab that its pour stops need. slab: the id of its slab in this model, or none        points: it does not stand any more on what it stood on
 *   otherStops(state, said) → at how many edges the pour stops made here are not those of the file      after the import, with its steel. said: id of a surface → [{ key, gauge, over, len, weight }], what the file says of each, null where it does not
 *   coverNotes(P, scope) → ['deck-solid' | 'level-covers']      what the person is told of a file: P, a part of the job (scope.js) or all of it        coverParts(P) → how many elements there are of it in the file
 *   coverKeys(state, built, groups?) → [[seed of a GlobalId, id of the surface]]
 *   deckedSlabs(state, built) → Set of the ids of the slabs over a deck
 *   ribbons(folds, t), chains(folds), cutBody(made, piece, chain, t), stopBodies(stop), closed(tris), volumeOf(pts, tris)        for the tests
 *
 * One element for each sheet, run of trim, part of a gutter, leg of a downspout and run of pour stop. IFC4 ADD2 TC1, standards.buildingsmart.org: a roof sheet is an IfcCovering .ROOFING., a wall sheet .CLADDING., a trim .MOLDING. (ifccoveringtypeenum),
 * a gutter an IfcPipeSegment .GUTTER., a downspout .RIGIDSEGMENT. (ifcpipesegmenttypeenum). No page names steel deck: IfcPlate .SHEET. (ifcplatetypeenum) is the nearest, and a choice of this program; a pour stop, which goes with it, is the same with its own ObjectType. An edge of bent plate is a member, and written with the steel.
 * Shape: a sheet with square ends is one profile for all that are alike, placed with an IfcMappedItem; one that is cut askew or notched, and a gutter, is a faceted body of its own. They lie on the steel, without the 5 mm that the 3D view
 * leaves. Where nobody gave a thickness the body is 0.5 thick and there is no property Thickness. A trim under the sheets lies with its top on their underside, so within the purlin by its own thickness.
 * A pour stop has its outer face at the edge of the concrete and lies on the flange: its thickness is within the slab. Of one whose overhang nobody knows the leg is as long as it has to be on the flange, and there is no property Overhang.
 * The GlobalId of a piece comes from 'cover' + its piece id (marks.js); clash items have the same key. Weight and Pieces are as they are ordered, so that they add up to the lists.
 * The record of each surface is in an IfcGroup of its pieces. Coming back the surface is made from it again: what another program did to a sheet is not read. A form does not come back and steel gets new numbers, so what stands on those is
 * written by points; a deck on a slab says the GlobalId of its slab.
 */
import { foldsOf, fromOf, isPlain, ownStrips } from './body.js';
import { pointAt, letGo, holesOf, checkCover, shapesUsed, numberOf } from './cover-rec.js';
import { coversMade, wasOf } from './cover-build.js';
import { coverMarks, pieceId } from './marks.js';
import { cleanShape } from './shapes.js';
import { cleanTrimShape, trimShapesUsed } from './trims.js';
import { sectionAt, OFF } from './trim-body.js';
import { stopSection, stopAt } from './stop-body.js';
import { DRAIN } from './drains.js';
import { ringOf, sectionOf, pointOf, dropAt, stations } from './gutter-body.js';
import { add, sub, mul, dot, cross, norm } from '../geom.js';
import { build } from '../build.js';

const FORMAT = 'detailcraft-cover', VERSION = 1, THIN = 0.5, MOST = 5e6, SHARP = -0.9, r3 = (v) => Math.round(v * 1000) / 1000 + 0, isOwn = (k) => /^l\d+$/.test(k);
const KIND = { roof: ['IFCCOVERING', '.ROOFING.', 'ROOF SHEET', 'Roof sheets'], wall: ['IFCCOVERING', '.CLADDING.', 'WALL SHEET', 'Wall sheets'], deck: ['IFCPLATE', '.SHEET.', 'STEEL DECK', 'Steel deck'] };

const jobOf = (state, built) => { const J = built.whole || { state, built }; return { state: J.state, built: J.built.covers ? J.built : { ...J.built, covers: coversMade(J.state, J.built) } }; };
const madeIn = (state, J) => (state.covers || []).map((c) => J.built.covers.get(c.id)).filter(Boolean);
export const deckedSlabs = (state, built) => new Set(((built?.whole?.state || state).covers || []).filter((w) => w.kind === 'deck' && w.on?.slab).map((w) => w.on.slab));
export function coverNotes({ state, built }, scope = null) {
  const over = deckedSlabs(state, built); return [...(over.size && state.rc?.elements?.some((e) => over.has(e.id)) ? ['deck-solid'] : []), ...(scope?.k === 'level' && (built.whole?.state || state).covers?.length ? ['level-covers'] : [])];
}
/** The pour stops that are pieces of their own. */
const sheetStops = (m) => (m.stops || []).filter((q) => q.kind !== 'plate' && q.len > 0.001);
/** [[what the GlobalId of an element is made from, the id of its surface]], the group of each surface too with `groups`. */
export function coverKeys(state, built, groups = false) {
  if (!state.covers?.length) return []; const J = jobOf(state, built);
  return madeIn(state, J).flatMap((m) => [...m.laid.pieces.map((p) => p.key), ...(m.trims || []).filter((q) => q.n).map((q) => q.key), ...(m.gutters || []).flatMap((g) => [...g.parts.map((_, i) => g.key + '/' + (i + 1)), ...g.downs.flatMap((d) => (d.pieces ? d.legs.map((_, i) => d.key + '/' + (i + 1)) : []))]), ...sheetStops(m).map((q) => q.key)].map((k) => ['cover' + m.id + '.' + k, m.id]).concat(groups ? [['covergroup' + m.id, m.id]] : []));
}
export const coverParts = ({ state, built }) => coverKeys(state, built).length;

// ---------------------------------------------------------------- sections and bodies

/** The folds of a sheet as lines that go on from one to the next; one that turns back on itself begins another, for its thickness would run through it. */
export function chains(folds) {
  const out = [], way = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; }, turn = (a, p, b) => { const u = way(a, p), v = way(p, b); return [u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]]; };
  for (const [a, b, c, d] of folds) { if (Math.hypot(c - a, d - b) < 1e-3) continue; const l = out.at(-1), e = l?.at(-1); if (e && Math.hypot(e[0] - a, e[1] - b) < 1e-3 && turn(l.at(-2), e, [c, d])[1] > SHARP) l.push([c, d]); else out.push([[a, b], [c, d]]); }
  return out.map((l) => l.filter((p, i) => !i || i === l.length - 1 || Math.abs(turn(l[i - 1], p, l[i + 1])[0]) > 1e-5));
}
/** A line moved to its left by k, its corners mitred. */
function offset(P, k) {
  const n = P.length, N = P.slice(1).map((p, i) => { const d = [p[0] - P[i][0], p[1] - P[i][1]], l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; });
  return P.map((p, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], s = 1 / Math.max(0.05, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * s * k, p[1] + (a[1] + b[1]) * s * k]; });
}
const signed = (P) => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Does a closed line run through itself? */
function meets(P) {
  const n = P.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = P[i], b = P[i + 1], c = P[j], d = P[(j + 1) % n]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true; } return false;
}
/** A bent line with its thickness, to its left: closed outlines, turning left. One, or one for each leg where the bends are too tight for the thickness. */
function thick(P, t) { const ring = (L) => { const q = [...L, ...offset(L, t).reverse()].map((p) => p.map(r3)); return signed(q) < 0 ? q.reverse() : q; }, one = ring(P); return P.length < 3 || !meets(one) ? [one] : P.slice(1).map((p, i) => ring([P[i], p])); }
export const ribbons = (folds, t) => chains(folds).flatMap((P) => thick(P, t));

/**
 * One of the lines of chains() over what the sheet really covers, as a closed body: x across, y along the ribs, z out. At each line along the ribs, where two strips meet, there is a wall only where one of them is missing, and both have the same corners.
 */
export function cutBody(m, p, P, t) {
  const O = offset(P, t), pts = [], tris = [], at = new Map(), lines = new Map(), strips = [], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], last = P.length - 1;
  const lineOf = (i, k) => { const key = k < 1e-7 ? String(i) : k > 1 - 1e-7 ? String(i + 1) : i + ':' + k.toFixed(6); if (!lines.has(key)) lines.set(key, { key, low: mix(P[i], P[Math.min(last, i + 1)], k), up: mix(O[i], O[Math.min(last, i + 1)], k), L: [], R: [] }); return lines.get(key); };
  const V = (l, s, up) => { const k = l.key + '|' + s + (up ? '+' : '-'); if (!at.has(k)) { const q = up ? l.up : l.low; at.set(k, pts.length); pts.push([q[0], s, q[1]].map(r3)); } return at.get(k); }, quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
  for (let i = 0; i < last; i++) {
    const a = P[i][0], b = P[i + 1][0], put = (k0, k1, lo, hi) => { lo = lo.map((v) => r3(v - p.s0)); hi = hi.map((v, j) => Math.max(lo[j], r3(v - p.s0))); if (hi[0] <= lo[0] && hi[1] <= lo[1]) return; const q = { A: lineOf(i, k0), B: lineOf(i, k1), lo, hi }; strips.push(q); if (hi[0] > lo[0]) q.A.R.push([lo[0], hi[0]]); if (hi[1] > lo[1]) q.B.L.push([lo[1], hi[1]]); };
    if (Math.abs(b - a) < 0.01) {   // upright: as long as the sheet is there
      const u = p.u0 + a, from = Math.max(p.u0, Math.min(p.u1 - 0.1, u - 0.05)), all = ownStrips(m, p, from, from + 0.1), one = all.find((q) => u >= q.a - 1e-6 && u <= q.b + 1e-6);
      for (const q of all) if (one && q.a === one.a) { const k = Math.max(0, Math.min(1, (u - q.a) / (q.b - q.a))), v = (l) => l[0] + (l[1] - l[0]) * k; put(0, 1, [v(q.lo), v(q.lo)], [v(q.hi), v(q.hi)]); }
    } else for (const q of ownStrips(m, p, p.u0 + Math.min(a, b), p.u0 + Math.max(a, b))) { const k = [q.a, q.b].map((u) => (u - p.u0 - a) / (b - a)); if (b > a) put(k[0], k[1], q.lo, q.hi); else put(k[1], k[0], [q.lo[1], q.lo[0]], [q.hi[1], q.hi[0]]); }
  }
  for (const l of lines.values()) l.at = [...new Set([...l.L, ...l.R].flat())].sort((a, b) => a - b);
  for (const { A, B, lo, hi } of strips) {
    const side = (l, j) => (hi[j] > lo[j] ? l.at.filter((s) => s >= lo[j] && s <= hi[j]) : [lo[j]]), a = side(A, 0), b = side(B, 1), part = (l, i) => (l.length < 2 ? 2 : (l[i] - l[0]) / (l.at(-1) - l[0])); let i = 0, j = 0;
    while (i < a.length - 1 || j < b.length - 1) { const left = j === b.length - 1 || (i < a.length - 1 && part(a, i + 1) <= part(b, j + 1)), c = left ? [A, a[i + 1]] : [B, b[j + 1]]; tris.push([V(A, a[i], 1), V(B, b[j], 1), V(...c, 1)], [V(...c, 0), V(B, b[j], 0), V(A, a[i], 0)]); if (left) i++; else j++; }
    quad(V(A, lo[0], 0), V(B, lo[1], 0), V(B, lo[1], 1), V(A, lo[0], 1)); quad(V(A, hi[0], 1), V(B, hi[1], 1), V(B, hi[1], 0), V(A, hi[0], 0));
  }
  for (const l of lines.values()) for (let i = 1; i < l.at.length; i++) { const [s, e] = [l.at[i - 1], l.at[i]], has = (q) => q.some(([a, b]) => a <= s && b >= e), a = has(l.L), b = has(l.R); if (a === b) continue; const q = [V(l, s, 0), V(l, e, 0), V(l, e, 1), V(l, s, 1)]; quad(...(a ? q : q.reverse())); }
  return { pts, tris };
}
/** Is every edge that of two triangles, once each way? */
export function closed(tris) { const E = new Set(); for (const q of tris) for (let i = 0; i < 3; i++) { const k = q[i] + ',' + q[(i + 1) % 3]; if (E.has(k)) return false; E.add(k); } for (const k of E) { const [a, b] = k.split(','); if (!E.has(b + ',' + a)) return false; } return E.size > 0; }
export const volumeOf = (pts, tris) => tris.reduce((v, [a, b, c]) => v + dot(pts[a], cross(pts[b], pts[c])), 0) / 6;
const facesOut = ({ pts, tris }) => (volumeOf(pts, tris) < 0 ? { pts, tris: tris.map(([a, b, c]) => [a, c, b]) } : { pts, tris });

/** A part of a gutter: its sheet with its thickness, and the caps of its two ends, each a body. Points from `o`. */
export function gutterBodies(g, p, o) {
  const at = stations(g, p), ring = ringOf(g), N = ring.length, t = g.t || THIN, wide = (j) => (j === 0 ? p.mitre[0] : j === at.length - 1 ? p.mitre[1] : 0), put = (P, j, du = 0) => P.map(([x, z]) => sub(pointOf(g, at[j] + du + wide(j) * x, x, z - dropAt(g, at[j])), o).map(r3)), tris = [], quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
  for (let j = 1; j < at.length; j++) for (let k = 0; k < N; k++) { const a = (j - 1) * N, b = j * N, n = (k + 1) % N; quad(a + k, a + n, b + n, b + k); }
  const end = (at.length - 1) * N; for (let k = 0; k + 1 < N / 2; k++) { quad(N - 1 - k, N - 2 - k, k + 1, k); quad(end + k, end + k + 1, end + N - 2 - k, end + N - 1 - k); }
  const S = sectionOf(g).filter(([x]) => g.edge !== 'valley' || (x > g.x0 - 1e-6 && x < g.x0 + g.w + 1e-6)), n = S.length;   // a cap as gutter-body.js draws it: from the corner at the bottom of its back
  const cap = (j, du) => { const T = []; for (let i = 0; i + 2 < n; i++) { const [b, c] = [i + 2, (i + 3) % n]; T.push([1, b, c], [n + c, n + b, n + 1]); } for (let i = 0; i < n; i++) { const k = (i + 1) % n; T.push([k, i, n + i], [k, n + i, n + k]); } return { pts: [...put(S, j), ...put(S, j, du)], tris: T }; };
  const way = Math.sign(p.u1 - p.u0) || 1; return [{ pts: at.flatMap((_, j) => put(ring, j)), tris }, ...(p.shut[0] && n > 2 ? [cap(0, way * t)] : []), ...(p.shut[1] && n > 2 ? [cap(at.length - 1, -way * t)] : [])].map(facesOut);
}
/** A run of pour stop with its thickness, mitred as stop-body.js draws it. Points from its lower corner. */
export function stopBodies(q) {
  const { put, from, to } = stopAt(q); return thick(stopSection(q), -(q.t || THIN)).map((P) => {
    const n = P.length, tris = [], quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]), at = (end) => P.map((p) => sub(put(end(p[0]), p), q.a).map(r3));
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; quad(k, j, n + j, n + k); } for (let k = 0; k + 1 < n / 2; k++) { quad(n - 1 - k, n - 2 - k, k + 1, k); quad(n + k, n + k + 1, 2 * n - 2 - k, 2 * n - 1 - k); }
    return facesOut({ pts: [...at(from), ...at(to)], tris });
  });
}
/** The section of a trim, on sheets that lie on the steel: sectionAt is made for the 3D view, where they lie OFF over it. */
export function trimSection(q, d, d2) { const S = sectionAt(q, d - OFF, d2 === null ? null : d2 - OFF); if (q.seat !== 'under' || S.length < 2) return S; const c = S[Math.min((q.bend || 2) - 1, S.length - 1)], x = q.edge === 'valley' ? c[0] : 0; return S.map((p) => [p[0] - x, p[1] - c[1]]); }   // only down: how far out it stands is over the sheets beside it

// ---------------------------------------------------------------- writing

/** What the file says of a surface, to make it again from. */
function recordOf(m, state, seed, lost = 0) {
  const { id: _, phase: _p, ...w } = structuredClone(m.w), { on } = w; let cover = w;
  if (on && !on.slab) { const { plane: _a, outline: _b, ...rest } = w, own = holesOf(w).length; cover = letGo({ ...rest, was: wasOf({ plane: m.plane, ring: m.ring, holes: m.clear.slice(0, m.clear.length - own) }, w) }, []) || w; }
  const shapes = shapesUsed([w], state.coverShapes), trims = trimShapesUsed([w], state.trimShapes);
  return { format: FORMAT, version: VERSION, ...(on ? { on: on.slab ? 'slab' : on.gen ? 'form' : 'steel' } : {}), ...(on?.slab ? { slab: seed('rc' + on.slab) } : {}), cover, ...(shapes.length ? { shapes } : {}), ...(trims.length ? { trimShapes: trims } : {}), ...(lost ? { lost } : {}) };
}

/** The records of all the surfaces of the file. Under a form a downspout with no wall behind it ends over the floor of the building; by points, over the foot of its column. Where that is another height, the record says another one over the foot, and the pipe ends where it did. A member comes back as long as it is cut, so its foot is that of the piece. */
function recordsOf(list, state, built, J, seed, lost) {
  const out = new Map(list.map((m) => [m.id, recordOf(m, J.state, seed, lost.get(m.id))])), wet = list.filter((m) => m.w.on?.gen && m.gutters?.some((g) => g.downs.some((d) => d.legs.length))); if (!wet.length) return out;
  const then = coversMade({ ...state, members: state.members.map((q) => { const p = built.byId.get(q.id); return p?.start && p.end ? { ...q, start: p.start, end: p.end } : q; }), covers: state.covers.map((c) => { const r = out.get(c.id)?.cover; return r && !r.on ? { ...r, id: c.id, phase: c.phase } : c; }) }, { ...built, parts: [...built.parts] } /* a list of its own: gutter-build.js keeps what it knows of the steel by its list */), end = (d) => d.legs.at(-1)?.b[2];
  for (const m of wet) for (const r of out.get(m.id).cover.drains || []) {
    const was = new Map(m.gutters.flatMap((g) => g.downs.map((d) => [d.key, d]))), by = (then.get(m.id)?.gutters || []).filter((g) => g.edge === r.edge).flatMap((g) => g.downs).flatMap((d) => { const k = was.has(d.key) ? end(d) - end(was.get(d.key)) : NaN; return Number.isFinite(k) ? [{ d, k: r3(k) }] : []; }).sort((a, b) => a.k - b.k), mid = by[by.length >> 1]?.k || 0, less = (up, k) => r3(Math.max(0, up - k));   // columns with unlike base plates: the one in the middle
    for (const q of r.downs || []) { const x = by.find((y) => Math.abs(y.d.u - q.u) < 0.01); if (x && Math.abs(x.k) > 0.01 && (q.up !== undefined || Math.abs(x.k - mid) > 0.01)) q.up = less(x.d.up, x.k); }
    if (Math.abs(mid) > 0.01) r.pipe = { ...r.pipe, up: less(r.pipe?.up ?? DRAIN.pipe.up, mid) };
  }
  return out;
}

/** Of a part of the job: how many trims and gutters of each surface need one beside it that is not in the file. They are in the file, and cannot be made again from it. */
function lostIn(state, J) {
  const has = new Set((state.covers || []).map((c) => c.id)), all = J.state.covers || [], out = new Map(); if (all.every((c) => has.has(c.id))) return out; const then = coversMade({ ...J.state, covers: all.filter((c) => has.has(c.id)) }, J.built), keys = (m) => [...(m?.trims || []).filter((q) => q.n), ...(m?.gutters || [])].map((q) => q.key);
  for (const id of has) { const left = new Set(keys(then.get(id))), n = keys(J.built.covers.get(id)).filter((k) => !left.has(k)).length; if (n) out.set(id, n); } return out;
}

export function writeCovers(state, built, { w, S, R, seed, storeyFor, place, body, DZ }) {
  if (!state.covers?.length) return;
  const J = jobOf(state, built), marks = coverMarks(J.state, J.built).of, inside = new Map(), maps = new Map(), sets = new Map(), groups = [], lost = lostIn(state, J);
  const Z0 = w.once('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)'), SAME = w.once('IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,' + w.pt([0, 0, 0]) + ',$,$)');
  const push = (profile, L) => w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + Z0 + ',' + DZ + ',' + R(r3(L)) + ')'), ring = (P) => { const l = P.map((p) => w.pt(p)); return w.once('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.once('IFCPOLYLINE((' + [...l, l[0]].join(',') + '))') + ')'); };
  const rep = (items, type) => w.add('IFCSHAPEREPRESENTATION(' + body + ",'Body'," + S(type) + ',(' + items.join(',') + '))'), shape = (r) => w.add('IFCPRODUCTDEFINITIONSHAPE($,$,(' + r + '))');
  /** One body for all that are alike. */
  const mapped = (key, make) => { let m = maps.get(key); if (!m) maps.set(key, m = w.add('IFCREPRESENTATIONMAP(' + Z0 + ',' + rep(make(), 'SweptSolid') + ')')); return shape(rep([w.add('IFCMAPPEDITEM(' + m + ',' + SAME + ')')], 'MappedRepresentation')); };
  const facets = (list) => shape(rep(list.map(({ pts, tris }) => w.add('IFCTRIANGULATEDFACESET(' + w.add('IFCCARTESIANPOINTLIST3D((' + pts.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))') + ',$,' + (closed(tris) ? '.T.' : '.F.') + ',(' + tris.map((q) => '(' + q.map((i) => i + 1).join(',') + ')').join(',') + '),$)')), 'Tessellation'));
  const given = (v) => v !== null && v !== undefined && v !== '', props = (key, ids, name, list) => {
    const ps = list.filter((q) => given(q[2])).map(([n, type, v]) => w.once('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + type + '(' + (type === 'IFCBOOLEAN' ? (v ? '.T.' : '.F.') : type === 'IFCINTEGER' ? String(Math.round(v)) : typeof v === 'number' ? R(v) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed(key)) + ',$,' + S(name) + ',$,(' + ps.join(',') + '))'); w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed(key + ':rel')) + ',$,$,$,(' + ids.join(',') + '),' + set + ')');
  };
  for (const m of madeIn(state, J)) {
    const ids = [], { plane } = m, n = cross(plane.u, plane.s), name = m.w.name || KIND[m.kind][3] + ' ' + numberOf(m.w, J.state.covers), phase = m.w.phase || 1, [cls, type, what] = KIND[m.kind], order = (k, metre) => (given(metre) && k > 0 ? k * metre : null);
    /** key: of its piece id. low: the height of its lowest point. lp, shp: its place and shape, once its storey is known. say: what its property set says. */
    const put = (cls, type, what, key, mark, low, lp, shp, say) => {
      const pid = m.id + '.' + key, st = storeyFor(low), id = w.add(cls + '(' + [S(seed('cover' + pid)), '$', S(mark), '$', S(what), lp(st), shp(), S(pid), type].join(',') + ')'); ids.push(id); (inside.get(st) || inside.set(st, []).get(st)).push(id);
      const all = [['Mark', 'IFCLABEL', mark], ['Surface', 'IFCLABEL', name], ...say, ['Phase', 'IFCINTEGER', phase]], k = m.id + JSON.stringify(all); (sets.get(k) || sets.set(k, { pid, cls, mark, all, ids: [] }).get(k)).ids.push(id);
    };
    const size = (k, v) => [k, 'IFCPOSITIVELENGTHMEASURE', v > 0 ? v : null], text = (k, v) => [k, 'IFCLABEL', v], sheet = (q) => [size('Thickness', q.t), text('Gauge', q.label), text('Finish', q.finish), text('Colour', q.colour)];
    for (const p of m.laid.pieces) {
      const q = p.sky ? { t: m.sky.t, colour: m.sky.colour } : { t: m.t, label: m.w.label, finish: m.w.finish, colour: m.w.colour }, t = q.t || (p.sky ? m.t : 0) || THIN, from = fromOf(m, p), wide = p.u1 - p.u0, L = p.s1 - p.s0, o = add(pointAt(plane, [p.u0, p.s0]), mul(n, (p.row - 1) * t)), folds = foldsOf(m.shape, from, wide);   // one that lies over another is higher by what it is thick
      const low = Math.min(...[p.u0, p.u1].flatMap((u) => [p.s0, p.s1].map((s) => pointAt(plane, [u, s])[2]))), plain = isPlain(p), bodies = plain ? null : chains(folds).map((P) => cutBody(m, p, P, t)).filter((b) => b.tris.length); if (bodies && !bodies.length) continue;
      put(cls, type, p.sky ? 'SKYLIGHT SHEET' : what, p.key, marks.get(pieceId(m, p)), low, (st) => (plain ? place(st, o, plane.s, mul(plane.u, -1)) : place(st, o, n, plane.u)), () => (plain ? mapped(['s', m.w.shape, m.shape.cover, from.toFixed(2), r3(wide), r3(L), t].join('|'), () => ribbons(folds, t).map((P) => push(ring(P.map(([x, y]) => [-x + 0, y]).reverse()), L))) : facets(bodies)),
        [text('Shape', m.shape.name), ...(p.sky ? [text('Material', m.sky.made)] : []), ...sheet(q), size('Length', p.order), size('Width', p.wide), ['Weight', 'IFCMASSMEASURE', order(p.order / 1000, p.sky ? m.sky.metre : m.metre)]]);
    }
    for (const q of m.trims || []) {
      const d2 = q.mate ? J.built.covers.get(q.mate.id)?.shape?.depth ?? null : null, sec = q.n ? trimSection(q, m.shape?.depth || 0, d2) : [], L = Math.hypot(...sub(q.b, q.a)); if (sec.length < 2 || !(L > 0.001)) continue;
      const z = mul(sub(q.b, q.a), 1 / L), hand = dot(cross(z, q.out), q.normal) > 0 ? 1 : -1, P = thick(sec, (q.t || THIN) * (q.seat === 'under' ? -1 : 1)).map((l) => { const k = l.map(([x, y]) => [x * hand + 0, y]); return hand < 0 ? k.reverse() : k; });
      put('IFCCOVERING', '.MOLDING.', 'TRIM', q.key, marks.get(pieceId(m, { key: q.key + '.1' })), Math.min(q.a[2], q.b[2]), (st) => place(st, q.a, z, mul(q.out, hand)), () => mapped(JSON.stringify(['t', P, r3(L)]), () => P.map((l) => push(ring(l), L))), [text('Shape', q.name || q.trim), ...sheet(q), size('Length', L), ['Pieces', 'IFCINTEGER', q.n], ['Weight', 'IFCMASSMEASURE', q.weight > 0 ? q.weight : null]]);
    }
    for (const g of m.gutters || []) {
      const mark = marks.get(pieceId(m, { key: g.key + '.1' })), along = norm([g.b[0] - g.a[0], g.b[1] - g.a[1], 0]);
      g.parts.forEach((p, i) => { const o = pointOf(g, p.u0, 0, 0); put('IFCPIPESEGMENT', '.GUTTER.', 'GUTTER', g.key + '/' + (i + 1), mark, Math.min(...[p.u0, p.u1].map((u) => pointOf(g, u, 0, -g.depth - dropAt(g, u))[2])), (st) => place(st, o, [0, 0, 1], [1, 0, 0]), () => facets(gutterBodies(g, p, o)), [text('Shape', { box: 'Box', half: 'Half round', k: 'K' }[g.form]), ...sheet(g), size('Length', p.len), size('Width', g.w), ['Pieces', 'IFCINTEGER', p.n], ['Weight', 'IFCMASSMEASURE', order(p.n * g.stock / 1000, g.metre)]]); });
      for (const d of g.downs) if (d.pieces) d.legs.forEach((l, i) => {
        const L = Math.hypot(...sub(l.b, l.a)), q = d.pipe, t = q.t || THIN; if (!(L > 0.001)) return;
        put('IFCPIPESEGMENT', '.RIGIDSEGMENT.', 'DOWNSPOUT', d.key + '/' + (i + 1), marks.get(pieceId(m, { key: d.key + '.1' })), Math.min(l.a[2], l.b[2]), (st) => place(st, l.a, norm(sub(l.b, l.a)), along), () => mapped(['d', q.form, q.a, q.b, t, r3(L)].join('|'), () => [push(w.once(q.form === 'round' ? 'IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,$,$,' + R(q.a / 2) + ',' + R(t) + ')' : 'IFCRECTANGLEHOLLOWPROFILEDEF(.AREA.,$,$,' + [q.a, q.b, t].map(R).join(',') + ',$,$)'), L)]), [text('Shape', q.form === 'round' ? 'Round' : 'Rectangular'), ...sheet(q), size('Length', L), size('Width', q.a), ...(q.form === 'round' ? [] : [size('Depth', q.b)]), ['Pieces', 'IFCINTEGER', l.n || null], ['Weight', 'IFCMASSMEASURE', order((l.n || 0) * q.stock / 1000, d.metre)]]);
      });
    }
    for (const q of sheetStops(m)) put('IFCPLATE', '.SHEET.', 'POUR STOP', q.key, marks.get(pieceId(m, { key: q.key + '.1' })), Math.min(q.a[2], q.b[2]), (st) => place(st, q.a, [0, 0, 1], [1, 0, 0]), () => facets(stopBodies(q)), [...sheet({ t: q.t, label: q.gauge, finish: q.finish }), size('Length', q.len), size('Height', q.high), size('Overhang', q.over?.[1]), ['Pieces', 'IFCINTEGER', q.n], ['Weight', 'IFCMASSMEASURE', q.weight > 0 ? q.weight : null]]);
    groups.push({ m, ids, name, what: what === 'STEEL DECK' ? what : what + 'S', phase });
  }
  for (const { pid, cls, mark, all, ids } of sets.values()) {
    props('coverset' + pid, ids, 'DetailCraft', all);
    if (cls !== 'IFCPIPESEGMENT') props('covercommon' + pid, ids, cls === 'IFCPLATE' ? 'Pset_PlateCommon' : 'Pset_CoveringCommon', [['Reference', 'IFCIDENTIFIER', mark], ...(cls === 'IFCPLATE' ? [] : [['Finish', 'IFCTEXT', all.find(([n]) => n === 'Finish')?.[2]], ['IsExternal', 'IFCBOOLEAN', true]])]);
  }
  const records = recordsOf(groups.map((q) => q.m), state, built, J, seed, lost);
  for (const { m, ids, name, what, phase } of groups) {
    const id = w.add('IFCGROUP(' + [S(seed('covergroup' + m.id)), '$', S(name), '$', S(what)].join(',') + ')'); if (ids.length) w.add('IFCRELASSIGNSTOGROUP(' + S(seed('covergroup' + m.id + ':of')) + ',$,$,$,(' + ids.join(',') + '),$,' + id + ')');   // one of which no sheet could be laid is there too: it has to come back
    props('coverdef' + m.id, [id], 'DetailCraft', [['Definition', 'IFCTEXT', JSON.stringify(records.get(m.id))], ['Phase', 'IFCINTEGER', phase]]);
  }
  for (const [st, list] of inside) w.add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + S(seed('covercontain' + st.lv.name)) + ',$,$,$,(' + list.join(',') + '),' + st.id + ')');
}

// ---------------------------------------------------------------- reading back

/** One that is ours and cannot be read, or is too long to be one, is still told apart from none: then it is said. */
export function definitionOf(text) { const s = String(text ?? ''), broken = s.slice(0, 200).includes(FORMAT) ? { format: FORMAT, version: null } : null; if (broken && s.length > MOST) return broken; try { return JSON.parse(s); } catch { return broken; } }
export function readCover(def) {
  if (def?.format !== FORMAT) return null; if (typeof def.version === 'number' && def.version > VERSION) return { why: 'version' }; if (def.version !== VERSION) return { why: 'record' };
  const list = (x, clean) => new Map((Array.isArray(x) ? x.slice(0, 200) : []).flatMap((q) => { const s = typeof q?.id === 'string' && isOwn(q.id) ? clean(q) : null; return s ? [[q.id, s]] : []; })), shapes = list(def.shapes, cleanShape), trims = list(def.trimShapes, cleanTrimShape);
  const r = checkCover(def.cover); if (!r.ok) return { why: r.why, vars: r.vars }; if (isOwn(r.w.shape) && !shapes.has(r.w.shape)) return { why: 'shape' };
  return { on: ['form', 'steel', 'slab'].includes(def.on) ? def.on : null, slab: typeof def.slab === 'string' ? def.slab : null, cover: r.w, shapes, trims, lost: Number.isInteger(def.lost) && def.lost > 0 ? Math.min(def.lost, 1000) : 0 };
}
/** The id of a shape of its own in this model: one that says the same, or a new one under a name that is free. */
function shapeIn(list = [], s, put) {
  const text = ({ id, name, ...rest }) => JSON.stringify(rest), base = s.name, same = list.find((q) => text(q) === text(s) && (q.name === base || q.name.startsWith(base.slice(0, 34).trim() + ' ('))); if (same) return same.id;
  let name = base, k = 2; while (list.some((q) => q.name === name)) name = base.slice(0, 34).trim() + ' (' + k++ + ')'; return put({ ...s, name });
}
export function bringCover(tx, { on, cover, shapes, trims }, { slab = null, phase = 1 } = {}) {
  let w = { ...cover }, points = on === 'form' || on === 'steel'; const bare = !!w.deck?.stops && !!w.on?.slab && !slab;
  if (w.deck?.stops) w.deck = { ...w.deck, stops: w.deck.stops.map(({ ids: _, ...q }) => q) };   // the plates of an edge have other numbers here, and one of those may be another plate's
  if (w.on) { if (w.on.slab && slab) w.on = { slab }; else { points = true; w = letGo(w, []); if (!w) return { why: 'place' }; } }
  if (isOwn(w.shape)) w.shape = shapeIn(tx.s.coverShapes, shapes.get(w.shape), (q) => tx.addCoverShape(q));
  if (w.trims) { w.trims = w.trims.filter((q) => !isOwn(q.trim) || trims.has(q.trim)).map((q) => (isOwn(q.trim) ? { ...q, trim: shapeIn(tx.s.trimShapes, trims.get(q.trim), (x) => tx.addTrimShape(x)) } : q)); if (!w.trims.length) delete w.trims; }
  return { id: tx.addCover({ ...w, phase }), points, ...(bare ? { bare } : {}) };
}
/** Stops are worked out from the beams beside them, and in a part of the job those may be missing, or be others. An overhang of 0 or less is not in the file: there the weight tells one on a beam from one with no beam. */
export function otherStops(state, said) {
  const made = coversMade(state, build(state)), near = (a, b, tol) => (a === null || b === null ? a === b : Math.abs(a - b) <= tol), edgeOf = (k) => k.slice(0, k.lastIndexOf('.')); let n = 0;
  for (const [id, list] of said) {
    const left = new Map(sheetStops(made.get(id) || {}).map((q) => [q.key, q])), other = new Set();
    for (const f of list) { const q = left.get(f.key), over = q?.over?.[1] > 0 ? q.over[1] : null; left.delete(f.key); if (!q || (q.gauge || null) !== f.gauge || !near(over, f.over, 1) || !near(q.len, f.len, 1) || !near(q.weight > 0 ? q.weight : null, f.weight, 0.01 + (q.weight || 0) * 0.005)) other.add(edgeOf(f.key)); }
    for (const k of left.keys()) other.add(edgeOf(k)); n += other.size;
  }
  return n;
}
