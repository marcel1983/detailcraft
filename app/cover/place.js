/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; cover-ui.js words them */
/**
 * cover/place.js — what a click means for sheets: which face is under the pointer, the record of what was chosen, a surface by points, and the changes made by dragging. Pure: no DOM, no three.js. Millimetres.
 *
 *   faceAt(faces, { o, d }) → { face, p, u, s } | null            faces: allFaces (faces.js). The nearest one the ray meets, outside its doors
 *   faceKey(face) → a text that is the same for the same face after an edit                 taken(face, made) → id of the surface that covers most of it already, or null
 *   recordOf(face, choices) → a record for addCover               choices: { shape, wide, t, label, start, max, lap, over, fix, … } as in cover-rec.js; what is null or NaN is not given
 *   planeThrough([a, b, c, …], eye) → { plane, outline, kind } | { why: 'line' | 'off', vars }       three points fix it, the rest have to lie in it. eye: a wall looks to where one stands
 *   recordByPoints(points, eye, choices) → a record | { why, vars }
 *   sumUp([made]) → { n, longest, metres, weight, problems, noSky?, noSkyIn? }      weight: null as soon as one of them has none. noSky: how many skylight sheets are not in it, because nobody said what they weigh; metres are of them too. noSkyIn: [ids] of their surfaces, when those of another are in it
 *   openingFrom(made, p, q) → { u, s, w, h } | { why, vars }       two corners, on whole centimetres
 *   startAt(made, u) → the patch of a start line put there         jointsOf(made, key) → [{ s, u, cols }]       the end laps that can be moved: all alike, or only those of one column
 *   moveJoint(made, joint, s) → { s, patch } | null                it goes to the nearest support, and takes the other laps of its columns along as they are. Those of a skylight sheet stay where it is, and are not written down
 *   cutLine(made, u) → the nearest line between two sheets         divide(made, u) → { patch, more } | { why }        two surfaces with the same sheets as before
 *   reshape(w, shape, own) → the patch for another shape: what was said of the old one only (its weight, its width, its laps and screws as they were proposed) does not stay. What the new one says itself is not written on the surface
 *   unsaid(choices, shape, kind) → the same choices without what the shape says itself, so that the surface follows it
 *        Of a deck the joints go to `deck.cuts`, by their sheet and not by their column, and a part that was cut off keeps its start line (deck.js)
 *   byPoints(w) → the same surface that no longer follows what it stood on
 */
import { wasOf, LAP } from './cover-build.js';
import { shapeOf, proposed } from './shapes.js';
import { letGo, placeOf, rulesOf, holesOf, RANGE } from './cover-rec.js';
import { within, edgeOf } from './body.js';
import { columnsOf, startOf } from './deck.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const r1 = (v) => Math.round(v * 10) / 10 + 0, ten = (v) => Math.round(v / 10) * 10 + 0, span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
export const flat = ({ o, u, s }, p) => { const d = sub(p, o); return [dot(d, u), dot(d, s)]; };
const NEAR = 150, OFF = 50;   // mm: two surfaces this near are the same one; a point this far out of the plane was not meant for it

export const faceKey = (f) => (f.on.gen ? f.on.gen + '/' + f.on.face : f.on.slab ? f.on.slab : [...f.on.steel].sort().join());
export function faceAt(faces, { o, d }) {
  let best = null;
  for (const face of faces) {
    const n = cross(face.plane.u, face.plane.s), den = dot(d, n); if (Math.abs(den) < 1e-9) continue; const t = dot(sub(face.plane.o, o), n) / den; if (!(t > 0) || (best && t >= best.t)) continue;
    const p = o.map((v, i) => v + d[i] * t), [u, s] = flat(face.plane, p); if (within(face.ring, u, s) && !face.holes.some((h) => within(h, u, s))) best = { t, face, p, u, s };
  }
  return best && { face: best.face, p: best.p, u: best.u, s: best.s };
}
export function taken(face, covers) {
  const n = cross(face.plane.u, face.plane.s), [a, b] = span(face.ring, 0), [c, d] = span(face.ring, 1), full = (b - a) * (d - c); let sum = 0, id = null, most = 0;
  for (const m of covers || []) {
    const k = cross(m.plane.u, m.plane.s); if (Math.abs(dot(n, k)) < 0.999 || Math.abs(dot(sub(m.plane.o, face.plane.o), n)) > NEAR) continue;
    const P = m.ring.map(([u, s]) => flat(face.plane, m.plane.o.map((v, i) => v + m.plane.u[i] * u + m.plane.s[i] * s))), [u0, u1] = span(P, 0), [s0, s1] = span(P, 1), on = Math.max(0, Math.min(b, u1) - Math.max(a, u0)) * Math.max(0, Math.min(d, s1) - Math.max(c, s0));
    sum += on; if (on > most) { most = on; id = m.id; }
  }
  return sum >= full / 2 ? id : null;
}

const has = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(v);
function chosen(c) { const out = {}; for (const [k, v] of Object.entries(c)) { if (v && typeof v === 'object' && !Array.isArray(v)) { const q = chosen(v); if (Object.keys(q).length) out[k] = q; } else if (has(v)) out[k] = v; } return out; }
export const recordOf = (face, choices) => ({ ...chosen(choices), kind: face.kind, on: face.on, was: wasOf(face) });

export function planeThrough(pts, eye = null) {
  const [a, b, c] = pts, x = c && cross(sub(b, a), sub(c, a)), far = c ? Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b))) : 0; if (!x || Math.hypot(...x) < far * 1) return { why: 'line', vars: {} };   // the third is at least a millimetre beside the line of the others
  let n = unit(x); const steep = Math.abs(n[2]) < 0.02; if (steep ? eye && dot(sub(eye, a), n) < 0 : n[2] < 0) n = n.map((v) => -v);
  const up = [0, 0, 1].map((v, i) => v - n[2] * n[i]); let u, s; if (Math.hypot(...up) < 0.005) { u = unit(sub(b, a)); s = cross(n, u); } else { s = unit(up); u = cross(s, n); }   // level: the ribs go square to the first line
  const plane = { o: [...a], u, s }, off = pts.findIndex((p) => Math.abs(dot(sub(p, a), n)) > OFF); if (off >= 0) return { why: 'off', vars: { d: Math.round(Math.abs(dot(sub(pts[off], a), n))) } };
  return { plane, outline: pts.map((p) => flat(plane, p)), kind: Math.abs(n[2]) < 0.3 ? 'wall' : 'roof' };
}
export function recordByPoints(pts, eye, choices) { const r = planeThrough(pts, eye); return r.why ? r : { ...chosen(choices), ...r }; }

export function sumUp(list) {
  const out = { n: 0, longest: 0, metres: 0, weight: 0, problems: [] };
  for (const m of list) { out.n += m.laid.pieces.length; out.longest = Math.max(out.longest, m.longest); out.metres += m.metres + (m.sky?.metres || 0); if (m.sky && m.sky.weight === null) out.noSky = (out.noSky || 0) + m.sky.n; out.weight = out.weight === null || m.weight === null ? null : out.weight + m.weight; for (const p of m.problems) out.problems.push({ ...p, id: m.id }); }
  const lit = list.filter((m) => m.sky), bare = lit.filter((m) => m.sky.weight === null); if (bare.length && bare.length < lit.length) out.noSkyIn = bare.map((m) => m.id); return out;
}

export function openingFrom(made, p, q) {
  const [a, b] = [flat(made.plane, p), flat(made.plane, q)].map((v) => v.map(ten)), o = { u: Math.min(a[0], b[0]), s: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) }, min = RANGE.size[0];
  return o.w < min || o.h < min ? { why: 'fit', vars: { n: (made.w.open?.length || 0) + 1, min } } : o;
}

/** The way the sheets are laid from the start line stays. */
const wayOf = (w) => w.way || (w.start === 'right' ? -1 : 1);
export const startAt = (made, u) => ({ start: ten(u), way: wayOf(made.w) });

export function jointsOf(made, key = null) {
  const only = key ? Number(String(key).split('.')[0]) : null, by = [], mid = (l) => l.reduce((t, v) => t + v, 0) / l.length;
  for (const j of made.laid.joints) { if (only && j.col !== only) continue; const q = by.find((x) => Math.abs(x.s - j.s) < 1), p = made.laid.pieces.find((x) => x.col === j.col), u = (p.u0 + p.u1) / 2; if (q) { q.cols.push(j.col); q.us.push(u); } else by.push({ s: j.s, cols: [j.col], us: [u] }); }
  return by.map(({ s, cols, us }) => { const m = mid(us); return { s, cols, u: us.reduce((b, v) => (Math.abs(v - m) < Math.abs(b - m) ? v : b)) }; });
}
export function moveJoint(made, joint, s) {
  const to = made.supports.filter((q) => q.u0 <= joint.u && q.u1 >= joint.u).map((q) => q.s).reduce((b, v) => (b === null || Math.abs(v - s) < Math.abs(b - s) ? v : b), null); if (to === null) return null;
  const fixed = (c) => made.laid.joints.some((j) => j.sky && j.col === c && Math.abs(j.s - joint.s) < 1), cols = joint.cols.filter((c) => !fixed(c)); if (!cols.length) return null;
  const joints = { ...(made.w.joints || {}) }; for (const c of cols) joints[c] = [...new Set(made.laid.joints.filter((j) => j.col === c && !j.sky).map((j) => (Math.abs(j.s - joint.s) < 1 ? to : j.s)))].sort((a, b) => a - b);
  if (made.kind === 'deck') return { s: to, patch: { joints: null, deck: { cuts: cutsOf(made, joints) } } };
  return { s: to, patch: { joints } };
}

/** Joints by column as joints by sheet, with those it has. */
function cutsOf(made, joints) { const K = columnsOf(made.w, edgeOf(made), made.shape), out = { ...(made.w.deck?.cuts || {}) }; for (const [c, l] of Object.entries(joints)) if (K[c - 1] !== undefined) out[K[c - 1]] = l; return out; }
const linesAcross = (made) => { const [a, b] = span(edgeOf(made), 0); return [...new Set(made.laid.pieces.flatMap((p) => [r1(p.u0), r1(p.u1)]))].filter((u) => u > a + 1 && u < b - 1); };
export const cutLine = (made, u) => linesAcross(made).reduce((b, v) => (b === null || Math.abs(v - u) < Math.abs(b - u) ? v : b), null);
function half(P, u, k) { const out = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = k * (p[0] - u), b = k * (q[0] - u); if (a >= 0) out.push(p); if ((a > 0 && b < 0) || (a < 0 && b > 0)) out.push([u, p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0])]); }); return out.filter((p, i, l) => { const q = l[(i + l.length - 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5; }); }
export function divide(made, at) {
  const u = cutLine(made, at); if (u === null) return { why: 'one' };
  const { w } = made, way = wayOf(w), plain = w.start === undefined || w.start === 'left' || w.start === 'right';
  const side = (k) => {   // k −1: what is left of the line, 1: what is right of it
    const [near, gone] = k < 0 ? ['left', 'right'] : ['right', 'left'], keeps = plain && (w.start === 'right') === (k > 0), from = keeps ? { start: w.start || 'left', way } : { start: u, way: k }, mine = made.laid.pieces.filter((p) => k * ((p.u0 + p.u1) / 2 - u) > 0);
    const cols = [...new Set(mine.map((p) => p.col))].map((c) => [c, mine.find((p) => p.col === c).u0]).sort((a, b) => from.way * (a[1] - b[1])).map(([c]) => c), joints = {}; cols.forEach((c, i) => { if (w.joints?.[c]) joints[i + 1] = w.joints[c]; });
    const over = { ...(w.over || {}) }; delete over[gone]; const meant = (o, l) => l.some((p) => { const m = (p.u0 + p.u1) / 2; return m >= o.u && m < o.u + o.w; }), here = (o) => (o.kind === 'skylight' && meant(o, made.laid.pieces) ? meant(o, mine) : k < 0 ? o.u < u : o.u + o.w > u), open = (w.open || []).filter(here),   // a skylight sheet goes with its columns
      edges = (w.edges || []).filter((e) => e.edge !== gone && !/^c\d/.test(e.edge));
    // at the cut there is no edge, and a half without the door has none of its edges. Of one that holds nothing nobody knows where it is, so both keep it
    const there = ({ edge }, list = made.trims) => { const runs = (list || []).filter((q) => q.edge === edge), least = ['head', 'jamb', 'sill'].includes(edge) ? 1 : 100; return !runs.length || runs.some((q) => { const v = [q.a, q.b].map((p) => k * (flat(made.plane, p.map((c, i) => c - q.out[i] * 2))[0] - u)), [lo, hi] = [Math.min(...v), Math.max(...v)]; return hi > 0 && (hi - lo < 1 || hi - Math.max(0, lo) > Math.min(least, (hi - lo) / 2)); }); };   // 2 mm on the sheets: one jamb may stand on the line of the cut
    const trims = (w.trims || []).filter((e) => e.edge !== gone && !e.edge.endsWith('.' + gone) && there(e)), drains = (w.drains || []).filter((e) => there(e, made.gutters)).map(({ downs, ...e }) => { const here = downs?.filter((d) => (k < 0 ? d.u < u : d.u >= u)); return downs && (here.length || !downs.length) ? { ...e, downs: here } : e; });   // each downspout goes where it stands; a half that is left without one gets its own again
    if (made.kind === 'deck') { const cuts = cutsOf(made, w.joints || {}), { cuts: _, ...deck } = w.deck || {}; return { outline: half(made.ring, u, k), start: startOf(w, edgeOf(made)), way, over, joints: {}, open, edges, deck: Object.keys(cuts).length ? { ...deck, cuts } : deck, near }; }   // both lie on the line it had
    return { outline: half(made.ring, u, k), ...from, over, joints, open, edges, ...(w.trims ? { trims } : {}), ...(w.drains ? { drains } : {}), near };
  };
  const blank = (o) => (Array.isArray(o) ? !o.length : o && typeof o === 'object' && !Object.keys(o).length), { near: _l, ...left } = side(-1), { near: _r, ...right } = side(1), { id, no, name, phase, ...rest } = w;
  return { u, patch: Object.fromEntries(Object.entries(left).map(([k, v]) => [k, blank(v) ? null : v])), more: Object.fromEntries(Object.entries({ ...rest, ...right }).filter(([, v]) => !blank(v))) };
}

export function reshape(w, shape, own = []) {
  const a = proposed(shapeOf(w.shape, own)), b = proposed(shapeOf(shape, own)), fix = {}, was = (v, said) => (v === undefined ? a.follows || said === undefined : v === said);   // what a person typed stays
  for (const k of ['ends', 'field', 'screw', 'stitchScrew', ...(a.follows || b.follows ? ['stitch'] : [])]) if (was(w.fix?.[k], a.fix[k]) && (a.follows || b.follows || a.fix[k] !== b.fix[k])) { const v = b.follows ? null : b.fix[k] ?? null; if (v !== null || w.fix?.[k] !== undefined) fix[k] = v; }
  const lap = a.follows ? (w.lap === undefined && !b.follows && w.kind === 'roof' ? { lap: b.lap ?? LAP } : {}) : w.lap !== undefined && w.lap === (a.lap ?? LAP) ? { lap: b.follows ? null : b.lap ?? LAP } : {}, max = b.max && w.max === 12000 ? { max: null } : {};   // 12 m is what the program begins with where nobody says how long they are made
  return { shape, wide: null, joints: null, ...(w.kind === 'deck' && w.deck ? { deck: { low: null, places: null, cuts: null } } : {}), kg: null, ...lap, ...max, ...(Object.keys(fix).length ? { fix } : {}), ...(w.sky?.kg === undefined ? {} : { sky: { kg: null } }) };
}
export function unsaid(c, shape, kind) {
  const p = proposed(shape); if (!p.follows) return c; const R = rulesOf({ kind }, shape), same = (v, s) => (v === s ? null : v);
  return { ...c, lap: shape.laps ? c.lap : same(c.lap, R.lap), max: same(c.max, R.max), fix: Object.fromEntries(Object.entries(c.fix || {}).map(([k, v]) => [k, same(v, p.fix[k])])) };
}

export function byPoints(w, made = null) { const said = w.kind === 'deck' && w.on?.slab ? (made?.treats || []).filter((q) => Number.isFinite(q.x)).map(({ treat, note }) => ({ treat, note })) : [], at = made && !made.lost ? { ...w, was: { ...wasOf({ plane: made.plane, ring: made.ring, holes: w.on?.gen || w.on?.slab ? made.clear.slice(0, made.clear.length - holesOf(w).length) : [] }, {}), ...(said.length ? { treats: said } : {}) } } : w; return placeOf(at) ? letGo({ ...at, plane: at.was?.plane || at.plane, outline: at.was?.outline || at.outline, was: at.was }, []) : null; }
