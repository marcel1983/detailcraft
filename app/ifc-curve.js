/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-curve.js — a rolled part (one arc, several runs or a helix) in an IFC file: its body, its openings and what is said of it. ifc.js writes it, ifc-curve-in.js reads it back. No DOM. Millimeters.
 *
 *   rolledBody(part, w) → { items: [entity], type }     w: { add, pt, dir, R, S, profileDef(profile, voff), DZ } of ifc.js; in the part's placement: X = u, Y = v, Z = x
 *        a straight run is an IfcExtrudedAreaSolid and a bend an IfcRevolvedAreaSolid of the same profile, end to end; a slanted end is cut by its plane, only on the runs that plane
 *        reaches. A helix, an end cut to sit on a tube and a cut that is no plane once it is rolled have no such solid: an IfcTriangulatedFaceSet, no point of it further than MESH_ERR away
 *   holeSeat(part, h, spot) → { c, axis, along }        where a hole is, once rolled (in the same axes)
 *   copeBody(part, c, w) → { items, type }              what a cope takes away, following the bend
 *   rolledProps(part) → [[name, type, value]]           for the "DetailCraft" property set; RolledShape (JSON) is for the way back: { v: 1, form: 'chord' | 'runs' | 'helix', curve, ends?, saddles?, section?, line? }
 */
import { axesAt, runsOf, rollData, along } from './curve.js';
import { shapeOf } from './curve-part.js';
import { endFace } from './curve-clash.js';
import { rolledMesh, MESH_ERR } from './curve-mesh.js';
import { copeDepthAt, copeSloped } from './cope.js';
import { add, sub, mul, dot, cross, norm } from './geom.js';
import { slotDir } from './slot.js';
import { CUSTOM_KINDS } from './profiles.js';

const OFF = 0.5;   // mm: a cut further than this from a plane is not written as one
const deg = 180 / Math.PI, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0;

/** The part's own axes [x, u, v] → those of its placement in the file. */
const turned = (q) => [q[1], q[2], q[0]];
const offset = (part) => (part.curve.kind ? 0 : part.voff || 0);
/** Part x at a length along the bar. */
function placeAlong(part, s) { const c = part.curve; if (c.kind) return s; const a0 = Math.asin(Math.max(-1, Math.min(1, -c.x0 / c.R))); return c.x0 + c.R * Math.sin(a0 + s / c.R); }
/** The axes at a length along the bar, in the placement's axes; o: the middle of the section (a member drawn by its top is off its line by the same all along, whichever way the bend turns). */
function seatAt(part, s) { const A = axesAt(part.curve, placeAlong(part, s)); return { o: add(turned(A.o), [0, offset(part), 0]), t: turned(A.ex), u: turned(A.eu), v: turned(A.ev) }; }
const devOf = (part) => (part.curve.kind ? part.length : part.curve.dev);
const inPlace = (part, w) => { const f = part.frame, d = sub(w, f.o); return [dot(d, f.u), dot(d, f.v), dot(d, f.x)]; }, wayIn = (part, w) => { const f = part.frame; return [dot(w, f.u), dot(w, f.v), dot(w, f.x)]; };

/** The runs of the bar from end to end: a cut's far corner can lie past the last bend, and the steel goes straight on there. */
function barRuns(part) {
  const L = devOf(part), l = runsOf(part).map((g) => ({ ...g })), line = (a, b) => ({ a, b, R: null, axis: null, side: 0, angle: 0, twist: 0 }); if (!l.length) return [line(0, L)];
  if (l[0].a > 1e-6) { if (l[0].R) l.unshift(line(0, l[0].a)); else l[0].a = 0; } const z = l[l.length - 1]; if (z.b < L - 1e-6) { if (z.R) l.push(line(z.b, L)); else z.b = L; }
  return l;
}

export const facesOf = (part) => ({ start: endFace(part, 'start'), end: endFace(part, 'end') });
export const isMesh = (part, F = facesOf(part)) => part.curve.kind === 'helix' || [F.start, F.end].some((q) => q && (q.S || q.off > OFF));

/** Numbers of a curve need more places than others: an angle of 1e-6 is 1 mm at a radius of a kilometer. */
const exact = (v) => { let s = String(Number((Math.abs(v) < 1e-15 ? 0 : v).toPrecision(15))); if (s.includes('e')) { const [m, e] = s.split('e'); s = (m.includes('.') ? m : m + '.') + 'E' + e; } else if (!s.includes('.')) s += '.'; return s; };
const way = (w, d) => w.add('IFCDIRECTION((' + d.map((v) => exact(r9(v))).join(',') + '))');
const at3 = (w, S) => w.add('IFCAXIS2PLACEMENT3D(' + w.pt(S.o) + ',' + way(w, S.t) + ',' + way(w, S.u) + ')');

/** One run of the bar from a to b (its own length) with a profile: extruded, or turned about the bend's axis. */
function runSolid(part, g, a, b, profile, w) {
  const S = seatAt(part, a), pos = at3(w, S); if (!g.R) return w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + pos + ',' + w.DZ + ',' + w.R(b - a) + ')');
  const weak = g.axis === 'weak', c = weak ? [-g.side * g.R, 0, 0] : [0, -g.side * g.R, 0], d = weak ? [0, -g.side, 0] : [g.side, 0, 0];
  return w.add('IFCREVOLVEDAREASOLID(' + profile + ',' + pos + ',' + w.add('IFCAXIS1PLACEMENT(' + w.pt(c) + ',' + w.dir(d) + ')') + ',' + exact((b - a) / g.R) + ')');
}
const cutBy = (w, solid, n, p) => { const u = norm(Math.abs(n[2]) < 0.9 ? cross([0, 0, 1], n) : cross([1, 0, 0], n)); return w.add('IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,' + solid + ',' + w.add('IFCHALFSPACESOLID(' + w.add('IFCPLANE(' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt(p) + ',' + way(w, n) + ',' + way(w, u) + ')') + ')') + ',.F.)') + ')'); };
const faceSet = (w, P, tris) => w.add('IFCTRIANGULATEDFACESET(' + w.add('IFCCARTESIANPOINTLIST3D((' + P.map((p) => '(' + p.map(w.R).join(',') + ')').join(',') + '))') + ',$,.T.,(' + tris.map((q) => '(' + q.map((i) => i + 1).join(',') + ')').join(',') + '),$)');

/** The way out of the steel through an end's cut. */
const outward = (n, t, e) => (dot(n, t) * (e === 'start' ? -1 : 1) < 0 ? mul(n, -1) : n);

export function rolledBody(part, w) {
  const F = facesOf(part), voff = offset(part);
  if (isMesh(part, F)) { const M = rolledMesh({ ...part, cuts: [] }, { holes: false }); return { items: [faceSet(w, M.P.map(([x, u, v]) => [u, v + voff, x]), M.tris)], type: 'Tessellation' }; }
  const profile = w.profileDef(part.profile, 0), L = devOf(part), list = [], D = Math.hypot(part.profile.width, part.profile.depth);
  // how far a cut goes along the bar; a run it reaches that turns far is parted there, so the plane does not meet it again further on
  const to = { start: F.start ? Math.max(0, along(part, F.start.reach)) + 1 : 0, end: F.end ? Math.min(L, along(part, F.end.reach)) - 1 : L };
  for (const g of barRuns(part)) {
    const xs = [g.a, g.b], bend = g.R && (g.b - g.a) / g.R > 1.5; if (bend) for (const x of [to.start + D / 2, to.end - D / 2]) if (x > g.a + 1 && x < g.b - 1 && ((F.start && x === to.start + D / 2) || (F.end && x === to.end - D / 2))) xs.push(x);
    xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i++) list.push({ g, a: xs[i], b: xs[i + 1] });
  }
  const cut = !!(F.start || F.end); let far = null;
  const items = list.map(({ g, a, b }) => {
    let s = runSolid(part, g, a, b, profile, w), done = false;
    for (const e of ['start', 'end']) { const q = F[e]; if (!q || (e === 'start' ? a >= to.start : b <= to.end)) continue; const S = seatAt(part, e === 'start' ? 0 : L), out = outward(wayIn(part, q.n), S.t, e); s = cutBy(w, s, out, inPlace(part, q.p)); done = true; }
    // the kinds of a 'Clipping' body are cuts only: a run no cut reaches is cut by a plane far from everything
    if (cut && !done) { far ||= inPlace(part, part.frame.o)[2] - 4 * L - 10 * D; s = cutBy(w, s, [0, 0, -1], [0, 0, far]); }
    return s;
  });
  return { items, type: cut ? 'Clipping' : 'SweptSolid' };
}

export function holeSeat(part, h, spot) {
  const A = axesAt(part.curve, h.x), o = turned(A.o), x = turned(A.ex), u = turned(A.eu), v = turned(A.ev), axis = spot.axis === 'u' ? u : v, [c, s] = h.slot ? slotDir(h) : [1, 0];
  return { c: add(add(add(o, [0, offset(part), 0]), mul(u, spot.u)), mul(v, spot.v)), axis, along: h.slot ? norm(add(mul(x, c), mul(h.face === 'web' ? v : u, s))) : x };
}

export function copeBody(part, c, w) {
  const L = devOf(part), start = c.end === 'start', len = start ? along(part, c.length) : L - along(part, part.length - c.length), up = c.side === 'top' ? 1 : -1, h = part.profile.depth / 2, wide = part.profile.width + 2, A = start ? 0 : L - len, B = start ? len : L;
  if (copeSloped(c)) {   // its long cut is no surface of revolution: a box that follows the bend, in plane pieces
    const n = Math.max(2, Math.ceil(len / 10)), P = [], tris = [];
    for (let i = 0; i <= n; i++) { const s = A + (B - A) * i / n, S = seatAt(part, s), x = placeAlong(part, s), d = copeDepthAt(c, start ? x : part.length - x), end = i === 0 && start ? -1 : i === n && !start ? 1 : 0; for (const [u, v] of [[-wide / 2, up * (h - d)], [wide / 2, up * (h - d)], [wide / 2, up * (h + 1)], [-wide / 2, up * (h + 1)]]) P.push(add(add(add(S.o, mul(S.t, end)), mul(S.u, u)), mul(S.v, v))); }
    const q = (a, b, e, d) => tris.push(...(up > 0 ? [[a, b, e], [a, e, d]] : [[a, e, b], [a, d, e]])); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; q(4 * i + k, 4 * i + m, 4 * i + 4 + m, 4 * i + 4 + k); } q(3, 2, 1, 0); q(4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3);
    return { items: [faceSet(w, P, tris)], type: 'Tessellation' };
  }
  const v0 = up * (h - c.depth), v1 = up * (h + 1), rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + w.add('IFCAXIS2PLACEMENT2D(' + w.pt([0, (v0 + v1) / 2]) + ',$)') + ',' + w.R(wide) + ',' + w.R(Math.abs(v1 - v0)) + ')'), runs = barRuns(part), items = [];
  if (part.curve.kind === 'helix') { return copeBody(part, { ...c, depthIn: c.depth + 0.06 }, w); }   // no solid turned about an axis there either
  runs.forEach((g) => { const a = Math.max(A, g.a), b = Math.min(B, g.b); if (b - a < 1e-6) return; items.push(runSolid(part, g, start && a === 0 ? -1 : a, !start && b === L ? L + 1 : b, rect, w)); });
  return { items, type: 'SweptSolid' };
}

/** A cope as it is kept with its opening: its length along the bar. */
export const copeSaid = (part, c) => JSON.stringify({ end: c.end, side: c.side, length: r6(c.end === 'start' ? along(part, c.length) : devOf(part) - along(part, part.length - c.length)), depth: c.depth, ...(copeSloped(c) ? { depthIn: c.depthIn } : {}), ...(c.r > 0 ? { r: c.r } : {}) });

export function rolledProps(part) {
  const F = facesOf(part), D = rollData(part), curve = shapeOf(part), mesh = isMesh(part, F), chord = !part.curve.kind && !F.start && !F.end, num = (n, v, t = 'IFCLENGTHMEASURE') => [n, t, v], A = seatAt(part, 0);
  const ends = {}, saddles = [], v3 = (q) => q.map(r9);
  for (const e of ['start', 'end']) {
    const q = F[e]; if (!q || !mesh) continue; const S = seatAt(part, e === 'start' ? 0 : devOf(part));
    if (q.S) { const c = part.endCuts[e].saddle, s = e === 'start' ? 1 : -1; saddles.push({ ...c.cut, end: e, shift: r6(s * (c.P[0] - (e === 'start' ? 0 : part.length))) }); } else ends[e] = { n: v3(outward(wayIn(part, q.n), S.t, e)), p: inPlace(part, q.p).map(r6), t: v3(S.t), ...(q.off > OFF ? { off: r6(q.off) } : {}) };
  }
  const said = { v: 1, form: chord ? 'chord' : curve.kind, curve, ...(chord && Math.abs(Math.abs(part.voff || 0) - part.profile.depth / 2) < 0.01 ? { line: part.voff < 0 ? 'top' : 'bottom' } : {}), ...(mesh ? { at: { o: A.o.map(r9), t: v3(A.t), v: v3(A.v) }, ...(Object.keys(ends).length ? { ends } : {}), ...(saddles.length ? { saddles } : {}), ...(part.profile.source === 'custom' && CUSTOM_KINDS[part.profile.kind] ? { section: { kind: part.profile.kind, ...Object.fromEntries(CUSTOM_KINDS[part.profile.kind].map((k) => [k, part.profile[k]])) } } : {}) } : {}) };
  const run = (g) => (g.R ? 'R ' + Math.round(g.R * 10) / 10 + ', ' + Math.round(g.angle * deg * 1000) / 1000 + ' deg, ' + g.axis + ' axis, ' + (g.side > 0 ? '+' : '-') : Math.round((g.b - g.a) * 10) / 10 + ' straight');   // i18n-ignore (a property value, a data format)
  return [['RolledShape', 'IFCTEXT', JSON.stringify(said)], ['RollKind', 'IFCLABEL', curve.kind === 'helix' ? 'helix' : curve.runs.length > 1 ? 'runs' : 'arc'], ...(D.helix ? [num('HelixRadius', D.helix.R), num('HelixTurn', D.helix.turn, 'IFCREAL'), num('HelixHeight', D.helix.H), num('HelixTwist', D.helix.twist, 'IFCREAL')] : [num('RollRadius', Math.min(...runsOf(part).filter((g) => g.R).map((g) => g.R)))]),
    num('RollChord', D.chord), num('RollRise', D.rise), num('DevelopedLength', devOf(part)), ...(D.axis ? [['RollAxis', 'IFCLABEL', D.axis]] : []), ...(curve.kind === 'runs' && curve.runs.length > 1 ? [['RollRuns', 'IFCTEXT', runsOf(part).map(run).join('; ')]] : []), ...(mesh ? [num('FacetTolerance', MESH_ERR)] : [])];
}
