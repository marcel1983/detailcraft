/* SPDX-License-Identifier: Apache-2.0 */
/**
 * step-part.js — a built part (build.js) or a bolt as a solid with true surfaces, in the part's own axes: x along it, y across (u), z up its section (v),
 * the origin at its start in the middle of the section. No DOM. Millimeters.
 *
 *   partSolid(part) → { S, facets, notes: ['rolled' | 'edge' | 'bevel' | 'camber' | 'formed'] }      sectionLoops(profile) → loops [u, v, bulge], arcs as arcs
 *   studSolid(spec, head) → the same      a headed stud, its foot at 0
 *   boltSolid(b, detail) → { S, facets }   along z: the head's underside at 0, the grip below it
 *   closed(made) → { brep, flat }    the true faces (step-brep.js); flat: only flat ones could be made. Throws when it is not a solid
 *   partBrep(part) → the two in one, with the notes
 *   placeOf(part) → { O, X, Z }      where those axes stand in the model
 *   sameKey(part) → text             equal for parts that are the same piece of steel (not the mark: that is the caller's)
 */
import { prism, frustum, subtract, unite, flat, facet, planeOf, walk, back, areaOf, Surfaces } from './step-solid.js';
import { brep, off } from './step-brep.js';
import { outline, holeSpot, missesSteel } from './profiles.js';
import { bulgeThrough } from './plate.js';
import { filletLoop, copeIn, copeDepthAt } from './cope.js';
import { slotsOf, shapeOfCut } from './part-cuts.js';
import { slotLoop } from './slot.js';
import { coneDepth, partPreps } from './prep.js';
import { bendPoint, turnAt as rollTurn, onCut, axesAt, runsOf, along } from './curve.js';
import { lineOf, at as lineAt, stations as lineStations, sameWay } from './curve-line.js';
import { formed, turnAt as foldTurn } from './bend.js';
import { add3 as add, sub3 as sub, dot3 as dot, scale3 as mul, cross3 as cross } from './geom-vec.js';
import { shellFacets } from './shell-solid.js';   // a plate rolled, conical or twisted

const norm3 = (a) => mul(a, 1 / Math.hypot(...a));
const circle = (x, y, r) => [[x + r, y, 1], [x - r, y, 1]];

/** The section with its arcs: the outline is asked for twice, and a corner that only the finer one has is on an arc between its neighbors. */
export function sectionLoops(p) {
  if (p.kind === 'CHS') return [circle(0, 0, p.D / 2), circle(0, 0, p.D / 2 - p.t)];
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7, tidy = (l) => l.filter((q, i) => !near(q, l[(i + 1) % l.length]));
  const one = outline(p, 1).map(tidy), two = outline(p, 2).map(tidy);
  return one.map((l, k) => {
    const fine = two[k];
    if (fine.length === l.length) return l.map((q) => [q[0], q[1]]);
    let j = fine.findIndex((q) => near(q, l[0]));
    if (j < 0) return l.map((q) => [q[0], q[1]]);
    return l.map((q, i) => {
      const b = l[(i + 1) % l.length], m = fine[(j + 1) % fine.length];
      if (near(m, b)) { j++; return [q[0], q[1]]; }
      j += 2;
      return [q[0], q[1], bulgeThrough(q, m, b)];
    });
  });
}

const F0 = { O: [0, 0, 0], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
const X = [1, 0, 0], U = [0, 1, 0], V = [0, 0, 1];
/** The part's axes at x: itself for a straight one; turned with the steel for a rolled member or a bent plate. at(x, u, v) and dir(x, u, v). */
function axes(part) {
  if (part.curve?.kind) return (x) => ({ x, ...axesAt(part.curve, x) });
  if (part.curve) return (x) => { const c = part.curve, o = bendPoint(c, 0, 0, x), a = rollTurn(c, x), s = Math.sin(a), k = Math.cos(a), weak = c.axis === 'weak';
    // rolled about v (weak): x toward ∓u; about u (strong): x toward ∓v
    const ex = weak ? [k, s, 0] : [k, 0, -s], eu = weak ? [-s, k, 0] : U, ev = weak ? V : cross(ex, eu);
    return { x, o: [o[2], o[0], o[1]], ex, eu, ev }; };
  if (part.bends) return (x) => { const [v, along] = formed(part.bends, 0, x), a = foldTurn(part.bends, x); return { x, o: [along, 0, v], ex: [Math.cos(a), 0, Math.sin(a)], eu: U, ev: [-Math.sin(a), 0, Math.cos(a)] }; };
  return () => ({ x: 0, o: [0, 0, 0], ex: X, eu: U, ev: V });
}
const at = (A, x, u, v) => add(A.o, add(mul(A.ex, x - A.x), add(mul(A.eu, u), mul(A.ev, v))));

export function partSolid(part, nudge = 0, fine = 1) {
  const S = new Surfaces(fine), p = part.profile, L = part.length, R = Math.hypot(p.width, p.depth), notes = [], place = axes(part), far = 50 + 4 * R;
  let body;
  if (part.shell) { const made = shellFacets(S, part); return { S, facets: made.facets, notes: made.notes }; }
  if (part.outline) body = prism(S, [part.outline.pts, ...(part.outline.inner || [])], F0, -p.t / 2, p.t / 2);
  else if (part.bends) body = prism(S, [foldLoop(part.bends, p.t, L)], { O: [0, 0, 0], X, Y: V, Z: [0, -1, 0] }, -p.b / 2, p.b / 2);
  else {
    const loops = sectionLoops(p);
    if (part.curve) { body = rolled(S, part, loops); if (part.endCuts) notes.push('rolled'); }
    else {
      const end = (e) => { const c = part.endCuts?.[e]; if (!c) return e === 'start' ? 0 : L; if (c.saddle) return e === 'start' ? -1 : L + 1; return { c: c.x0, kx: c.ku, ky: c.kv }; };
      body = prism(S, loops, { O: [0, 0, 0], X: U, Y: V, Z: X }, end('start'), end('end'));
    }
  }
  const take = (tool) => { body = subtract(body, tool); };
  for (const e of part.outline || part.bends ? [] : ['start', 'end']) if (part.endCuts?.[e]?.saddle) take(saddleTool(S, part, e, far, nudge));
  const G = (A) => ({ O: A.o, X: A.ex, Y: A.ev, Z: mul(A.eu, -1) });   // seen from −u: x to the right, v up
  for (const c of (part.cuts || []).filter((q) => q.kind === 'cope')) {
    if (part.curve) { copeRolled(S, part, c, place, far).forEach(take); continue; }
    const s = c.end === 'start', A = place(s ? 0 : L), h = p.depth / 2, d1 = copeIn(c), k = (d1 - c.depth) / c.length, k0 = c.depth - k * far, up = c.side === 'top' ? 1 : -1;
    const x = (d) => (s ? d : L - d), pts = [[x(-far), up * (h - k0)], [x(c.length), up * (h - d1)], [x(c.length), up * (h + far)], [x(-far), up * (h + far)]];
    take(prism(S, [shift(filletLoop(pts, [0, c.r || 0, 0, 0]), A.x)], G(A), -R, R));
  }
  for (const c of slotsOf(part)) take(slotTool(S, part, c, place, far));
  for (const h of part.holes || []) {
    if (missesSteel(p, h, !!part.outline)) continue;
    const A = place(h.x), t = holeTool(S, part, h, A);
    for (const q of t) take(q);
  }
  const preps = part.bends ? [] : partPreps(part);
  for (const g of preps) { const t = prepTool(S, part, g); if (t) t.forEach(take); else if (!notes.includes('edge')) notes.push('edge'); }
  if (part.endBevels) notes.push('bevel');
  if (part.camber) notes.push('camber');
  return { S, facets: body, notes };
}
/** A cope of a rolled member: cut in the bar before it is rolled, so its long cut follows the curve. Straight tools end to end, each within 0.1 mm of it; the last one is square to the bar at the inside corner. */
function copeRolled(S, part, c, place, far) {
  const s = c.end === 'start', L = part.length, h = part.profile.depth / 2, R = Math.hypot(part.profile.width, part.profile.depth), up = c.side === 'top' ? 1 : -1, len = Math.min(c.length, L), bends = runsOf(part).filter((g) => g.R).map((g) => (part.curve.kind ? g : { ...g, a: 0, b: L })).filter((g) => (s ? g.a < len : g.b > L - len)), tight = Math.min(...bends.map((g) => g.R));
  const n = bends.length ? Math.max(1, Math.min(60, Math.ceil(len / Math.sqrt(8 * tight * 0.1)))) : 1, x = (d) => (s ? d : L - d), out = [];
  for (let i = 0; i < n; i++) {
    const d0 = len * i / n, d1 = len * (i + 1) / n, last = i === n - 1, A = place(x(n === 1 ? 0 : last ? d1 : (d0 + d1) / 2)), at = (d, past) => along(part, x(d)) - along(part, A.x) + (s ? past : -past), more = n === 1 ? 0 : (d1 - d0) / tight * R, v = (d) => up * (h - copeDepthAt(c, d)), a = i ? at(d0, -more) : at(0, -far), b = at(d1, last ? 0 : more), k = (copeIn(c) - c.depth) / c.length;
    const pts = [[a, i ? v(d0) + up * k * more : up * (h - c.depth + k * far)], [b, last ? up * (h - copeIn(c)) : v(d1) - up * k * more], [b, up * (h + far)], [a, up * (h + far)]];
    out.push(prism(S, [filletLoop(pts, [0, last ? c.r || 0 : 0, 0, 0])], { O: A.o, X: A.ex, Y: A.ev, Z: mul(A.eu, -1) }, -R, R));
  }
  return out;
}
const shift = (l, x) => (x ? l.map((q) => [q[0] - x, ...q.slice(1)]) : l);

/** The side of a bent plate with its bends as arcs: [x, v, bulge]. */
function foldLoop(B, t, L) {
  const xs = [0, ...B.bends.flatMap((b) => [b.s0, b.s1]).filter((x) => x > 1e-6 && x < L - 1e-6), L], face = (v) => xs.map((x) => { const [y, a] = formed(B, v, x); return [a, y]; });
  const bow = (x0, x1) => { const m = (x0 + x1) / 2, b = B.bends.find((q) => m > q.s0 && m < q.s1); return b ? Math.tan(b.sg * (x1 - x0) / b.rho / 4) : 0; };
  const lo = face(-t / 2), hi = face(t / 2), out = [];
  for (let i = 0; i < xs.length; i++) out.push([...lo[i], i + 1 < xs.length ? bow(xs[i], xs[i + 1]) : 0]);
  for (let i = xs.length - 1; i >= 0; i--) out.push([...hi[i], i ? -bow(xs[i - 1], xs[i]) : 0]);
  return out.filter((q, i) => { const n = out[(i + 1) % out.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 1e-6; }).map((q) => (Math.abs(q[2]) > 1e-9 ? q : [q[0], q[1]]));
}

/**
 * A member rolled to an arc: its section turned about the arc's axis. A side square to the axis stays flat, one along it is a cylinder, a slanted one a
 * cone, a fillet a torus. The facets are only where the corners are: step-brep.js puts the true surfaces back.
 */
function rolled(S, part, loops) {
  const c = part.curve; if (c.kind) return rolledRuns(S, part, loops);
  const L = part.length, k = c.rise >= 0 ? 1 : -1, weak = c.axis === 'weak', out = [], a = weak ? V : U;
  const place = (w) => (weak ? [c.x0, -(c.R - Math.abs(c.rise)) * k, w] : [c.x0, w, -(c.R - Math.abs(c.rise)) * k]);   // on the axis, at w along it
  const rad = (q) => c.R + k * (weak ? q[0] : q[1]), along = (q) => (weak ? q[1] : q[0]);
  const a0 = Math.asin(Math.max(-1, Math.min(1, -c.x0 / c.R))), a1 = Math.asin(Math.max(-1, Math.min(1, (L - c.x0) / c.R))), n = Math.min(400, Math.max(2, Math.ceil((a1 - a0) / (2 * Math.acos(1 - 0.25 / (Math.abs(c.R) + part.profile.depth))))));
  const xs = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? L : c.x0 + c.R * Math.sin(a0 + (a1 - a0) * i / n)));
  const pt = (x, [u, v]) => { const [U2, V2, X2] = bendPoint(c, u, v, part.endCuts ? onCut(part, x, u, v) : x); return [X2, U2, V2]; };
  const ws = loops.map((l, i) => { const w = walk(l); return (areaOf(w) > 0) === (i === 0) ? w : walk(back(l)); }), arcs = new Map();
  for (const w of ws) for (let i = 0; i < w.length; i++) {
    const p = w[i].p, q = w[(i + 1) % w.length].p, g = w[i].arc, dr = rad(q) - rad(p), dw = along(q) - along(p);
    let s = null;
    if (g) { if (!arcs.has(g)) arcs.set(g, S.add({ k: 'torus', o: place(along(g.c)), a, R: rad(g.c), r: g.r })); s = arcs.get(g); }
    else if (Math.abs(dw) > 1e-9) s = S.add(Math.abs(dr) < 1e-9 ? { k: 'cyl', o: place(along(p)), a, r: rad(p) } : { k: 'cone', o: place(along(p)), a, r: rad(p), t: dr / dw });
    for (let j = 0; j < n; j++) {
      const v = [pt(xs[j], p), pt(xs[j], q), pt(xs[j + 1], q), pt(xs[j + 1], p)];
      if (s === null) { flat(S, v, out); continue; }
      const quads = part.endCuts && (j === 0 || j === n - 1) ? [[v[0], v[1], v[2]], [v[0], v[2], v[3]]] : [v];
      for (const f of quads) { const m = mul(f.reduce(add), 1 / f.length), h = planeOf(f); if (h.area > 1e-9) out.push(facet(f, s, off(S.list[s], m).n.reduce((t, e, i2) => t + e * h.n[i2], 0) < 0)); }
    }
  }
  const T2 = new Surfaces();   // its two ends, cut into triangles as those of a straight one
  for (const f of prism(T2, loops, { O: [0, 0, 0], X: U, Y: V, Z: X }, 0, 1)) {
    const near0 = f.v.every((q) => q[0] === 0);
    if (!near0 && !f.v.every((q) => q[0] === 1)) continue;
    const v = f.v.map((q) => pt(near0 ? 0 : L, [q[1], q[2]]));
    if (part.endCuts?.[near0 ? 'start' : 'end']) flat(S, v, out);
    else { const x = near0 ? 0 : L, A = axes(part)(x), m = mul(A.ex, near0 ? -1 : 1); out.push({ v, ...S.plane(m, A.o[0] * m[0] + A.o[1] * m[1] + A.o[2] * m[2]), n: m, d: A.o[0] * m[0] + A.o[1] * m[1] + A.o[2] * m[2] }); }
  }
  return out;
}

/**
 * A member of several runs or a helix. A straight run has planes and cylinders, a bend the same surfaces as rolled() gives one arc; a helix is made of flat
 * triangles within 0.25 mm of it (its true faces are no cylinder, cone or torus): partBrep says so with flat: true.
 */
function rolledRuns(S, part, loops) {
  const c = part.curve, L = part.length, Q = lineOf(c), O = lineAt(Q, c.a).p, out = [], full = part.endCuts || {};
  const pt = (x, [u, v]) => { const [U2, V2, X2] = bendPoint(c, u, v, part.endCuts ? onCut(part, x, u, v) : x); return [X2, U2, V2]; };
  const ws = loops.map((l, i) => { const w = walk(l, S.fine); return (areaOf(w) > 0) === (i === 0) ? w : walk(back(l), S.fine); }), R = part.profile.width + part.profile.depth;
  const xs = lineStations(Q, c.a, c.a + L, { err: c.kind === 'helix' ? 0.25 / Math.max(1, S.fine) : 0.25, out: R / 2 }).map((s) => s - c.a);
  const mid = (j) => c.a + (xs[j] + xs[j + 1]) / 2, segs = Q.segs.map((g) => ({ g, faces: new Map() }));
  for (const [li, w] of ws.entries()) for (let j = 0; j + 1 < xs.length; j++) {
    const sg = segs.find((e, i) => mid(j) < e.g.s1 || i === segs.length - 1), g = sg.g, straightRun = g.kind === 'line', weak = g.axis === 'weak';
    const near = (full.start && xs[j] < 2 * R) || (full.end && xs[j + 1] > L - 2 * R);
    for (let i = 0; i < w.length; i++) {
      const p = w[i].p, q = w[(i + 1) % w.length].p, arc = w[i].arc, v = [pt(xs[j], p), pt(xs[j], q), pt(xs[j + 1], q), pt(xs[j + 1], p)], halves = () => (g.kind !== 'helix' || sameWay(...v) ? [[v[0], v[1], v[2]], [v[0], v[2], v[3]]] : [[v[0], v[1], v[3]], [v[1], v[2], v[3]]]);
      if (g.kind === 'helix') { for (const f of halves()) flat(S, f, out); continue; }
      const k = arc ? arc : li + ':' + i; let s = sg.faces.get(k);
      if (s === undefined) {
        const place = (a, b) => add(sub(g.F.p, O), add(mul(g.F.u, a), mul(g.F.v, b)));
        if (straightRun) s = arc ? S.add({ k: 'cyl', o: place(...arc.c), a: g.F.t, r: arc.r }) : null;
        else {
          const a = weak ? g.F.v : g.F.u, C = sub(g.C, O), rad = (e) => g.R + g.side * (weak ? e[0] : e[1]), along = (e) => (weak ? e[1] : e[0]), on = (h) => add(C, mul(a, h)), dr = rad(q) - rad(p), dw = along(q) - along(p);
          s = arc ? S.add({ k: 'torus', o: on(along(arc.c)), a, R: rad(arc.c), r: arc.r }) : Math.abs(dw) < 1e-9 ? null : S.add(Math.abs(dr) < 1e-9 ? { k: 'cyl', o: on(along(p)), a, r: rad(p) } : { k: 'cone', o: on(along(p)), a, r: rad(p), t: dr / dw });
        }
        sg.faces.set(k, s);
      }
      if (s === null) { flat(S, v, out); continue; }
      for (const f of near && !straightRun ? halves() : [v]) { const h = planeOf(f); if (h.area > 1e-9) out.push(facet(f, s, dot(off(S.list[s], mul(f.reduce(add), 1 / f.length)).n, h.n) < 0)); }
    }
  }
  for (const f of prism(new Surfaces(S.fine), loops, { O: [0, 0, 0], X: U, Y: V, Z: X }, 0, 1)) for (const e of [0, 1]) if (f.v.every((q) => q[0] === e)) {
    const v = f.v.map((q) => pt(e ? L : 0, [q[1], q[2]])), P = full[e ? 'end' : 'start']?.plane, A = axes(part)(e ? L : 0), m = P ? mul(P.n, dot(P.n, A.ex) * (e ? 1 : -1) < 0 ? -1 : 1) : mul(A.ex, e ? 1 : -1);
    if (full[e ? 'end' : 'start'] && !P) { flat(S, v, out); continue; }
    const d = dot(P ? P.p : A.o, m); out.push({ v, ...S.plane(m, d), n: m, d });
  }
  return out;
}

/** What a saddle cut takes away: the other tube, and all past its middle. */
function saddleTool(S, part, e, far, nudge) {
  const D = part.endCuts[e].saddle, s = e === 'start' ? 1 : -1, A = D.A, P = D.P;
  // across the other tube, toward this member: y; the third way: z = A × y
  let y = [s - A[0] * A[0] * s, -A[1] * A[0] * s, -A[2] * A[0] * s]; const l = Math.hypot(...y); y = mul(y, 1 / l);
  const x = cross(y, A), r = D.R + nudge, big = far + 4 * r + 500;
  return prism(S, [[[r, 0, 1], [-r, 0], [-r, -big], [r, -big]]], { O: P, X: x, Y: y, Z: A }, -big, big);
}

/** What a cut of part-cuts.js takes away, in the part's own [x, u, v]. */
export const cutTool = (S, part, c) => slotTool(S, part, c, axes(part), 50 + 4 * Math.hypot(part.profile.width, part.profile.depth));
function slotTool(S, part, c, place, far) {
  const s = shapeOfCut(c, part), L = part.length, mid = Math.max(0, Math.min(L, (s.x0 + s.x1) / 2)), A = place(mid), R = Math.hypot(part.profile.width, part.profile.depth);
  const dir = (q) => add(mul(A.eu, q[0]), mul(A.ev, q[1])), Y = dir(s.q), Z = cross(A.ex, Y), same = Z[0] * dir(s.r)[0] + Z[1] * dir(s.r)[1] + Z[2] * dir(s.r)[2] > 0;
  let loop, z0 = -R, z1 = R;
  if (s.bore) {   // a round one along a line of its own (block-cut.js): from the middle of the tube out
    const { P, A: D, R: r } = s.bore, y = norm3(cross(Math.abs(D[0]) > 0.9 ? V : X, D)); return prism(S, [circle(0, 0, r)], { O: P, X: cross(y, D), Y: y, Z: D }, 0, far + R / Math.max(0.3, Math.abs(Math.sin(Math.acos(D[0])))));
  }
  if (s.solid) return prism(S, [shift(s.solid.loop, A.x)], { O: A.o, X: A.ex, Y, Z }, ...(same ? [s.solid.r0, s.solid.r1] : [-s.solid.r1, -s.solid.r0]).map((z) => (Math.abs(z) > R - 1 ? 2 * z : z)));
  if (s.loop) {   // a radius cut in a flange's tip (rbs-cut.js): in its own flange only, with its arc
    const v = part.profile.d / 2 - part.profile.tf - (part.profile.r || 0) / 2, up = (s.sides[0] > 0) === same; loop = s.loop; z0 = up ? v : -R; z1 = up ? R : -v;
  } else if (s.pts) {   // an outline of its own (an access hole), its arc as an arc
    const w = part.profile.tw / 2 + (part.profile.r || 0) + 0.5; z0 = -w; z1 = w;
    loop = own(c, s, L, far);
  } else {
    const a = s.y - s.width / 2, b = s.y + s.width / 2, r = s.round || 0;
    const x0 = s.open === 'start' ? -far : s.x0, x1 = s.open === 'end' ? L + far : s.x1;
    loop = s.open === 'start' && r ? [[x0, a], [x1 - r, a, 1], [x1 - r, b], [x0, b]] : s.open === 'end' && r ? [[x0 + r, a], [x1, a], [x1, b], [x0 + r, b, 1]] : [[x0, a], [x1, a], [x1, b], [x0, b]];
    if (s.sides.length === 1) { const up = (s.sides[0] > 0) === same; z0 = up ? 0 : -R; z1 = up ? R : 0; }
  }
  return prism(S, [shift(loop, A.x)], { O: A.o, X: A.ex, Y, Z }, z0, z1);
}
function own(c, s, L, far) {
  if (!(c.r > 0) || !(c.slope > 0)) return s.pts;
  const st = c.end === 'start', x = (d) => (st ? d : L - d), up = c.flange === 'top', v0 = (up ? 1 : -1) * (s.pts.reduce((m, q) => Math.max(m, Math.abs(q[1])), 0)), v = (h) => (up ? v0 - h : v0 + h);
  const an = c.slope * Math.PI / 180, full = st ? s.full : L - s.full, e = [full + c.r * Math.sin(an), c.h - c.r * (1 - Math.cos(an))], turn = (st === up ? 1 : -1) * Math.tan(an / 4);
  if (c.meet > 0) { const g = Math.PI - an, a = c.length - c.r, to = [a + c.r * Math.sin(an), c.h - c.r - c.r * Math.cos(an)]; return [[x(-far), v(c.h)], [x(a), v(c.h), Math.sign(turn) * Math.tan(g / 4)], [x(to[0]), v(to[1])], [x(c.meet), v(0)], [x(-far), v(0)]]; }
  // from outside the end along the straight part, round the arc, down to the flange
  return [[x(-far), v(c.h)], [x(full), v(c.h), turn], [x(e[0]), v(e[1])], [x(c.length), v(0)], [x(-far), v(0)]];
}

function holeTool(S, part, h, A) {
  const p = part.profile, q = holeSpot(p, h), r = h.d / 2, web = h.face === 'web', tube = p.kind === 'RHS' || p.kind === 'CHS', out = [];
  const loop = (h.slot ? slotLoop({ ...h, x: 0 }) : circle(0, h.y, r));
  // seen from −u the web's (x, v) turns the other way round
  const F = web ? { O: A.o, X: A.ex, Y: A.ev, Z: mul(A.eu, -1) } : { O: A.o, X: A.ex, Y: A.eu, Z: A.ev }, O = add(F.O, mul(F.X, h.x - A.x));
  let a, b;
  if (h.face === 'plate') { a = -p.t / 2 - 1; b = p.t / 2 + 1; }
  else if (web) { const c = -q.u, w = tube && !h.wall ? p.width / 2 + 1 : tube ? p.width / 4 : q.t / 2 + (p.r || p.ri || 0) + 1; a = c - w; b = c + w; if (tube && h.wall) { a = h.wall > 0 ? -p.width / 2 - 1 : 0; b = h.wall > 0 ? 0 : p.width / 2 + 1; } }
  else { const up = h.face === 'top', deep = tube ? p.depth / 2 : Math.min(p.depth / 2, q.t + (p.r || p.ri || 0) + 1), top = p.depth / 2 + 1; a = up ? p.depth / 2 - deep : -top; b = up ? top : deep - p.depth / 2; }
  if (p.kind === 'Z' && !web) { a = q.v - q.t / 2 - (p.ri || 0) - 1; b = q.v + q.t / 2 + (p.ri || 0) + 1; }
  out.push(prism(S, [loop], { ...F, O }, a, b));
  if (h.cone && h.cone.D > h.d && !h.slot) {
    const deep = Math.min(coneDepth(h.d, h.cone), q.steel), k = Math.tan(h.cone.angle * Math.PI / 360), near = h.cone.side !== 'far';
    // the side the drawing looks at: +v of a plate, −u of a web, outside of a flange
    let z = h.face === 'plate' ? [p.t / 2, -p.t / 2] : web ? (h.wall ? (h.wall > 0 ? [-p.width / 2 + p.t, -p.width / 2] : [p.width / 2, p.width / 2 - p.t]) : tube ? [p.width / 2, -p.width / 2] : [-q.u + q.t / 2, -q.u - q.t / 2]) : (h.face === 'top' ? [p.depth / 2, p.depth / 2 - q.t] : [-p.depth / 2, -p.depth / 2 + q.t]);
    z = near ? z[0] : z[1];
    const inward = h.face === 'bottom' ? (near ? 1 : -1) : near ? -1 : 1, C = { ...F, O: add(O, mul(F.Y, h.y)) };
    const lip = 0.5, r0 = h.cone.D / 2 + lip * k, r1 = Math.max(0.05, h.cone.D / 2 - (deep + 0.02 / k) * k);   // it starts outside the face and ends just inside the hole
    const zs = [z - inward * lip, z + inward * (deep + 0.02 / k)];
    out.push(zs[0] < zs[1] ? frustum(S, C, r0, r1, zs[0], zs[1]) : frustum(S, C, r1, r0, zs[1], zs[0]));
  }
  return out;
}

/** The bevels of one edge: a wedge along it. A curved edge is not cut (said). */
function prepTool(S, part, g) {
  const pts = (part.outline || { pts: [[0, -part.profile.b / 2], [part.length, -part.profile.b / 2], [part.length, part.profile.b / 2], [0, part.profile.b / 2]] }).pts, n = pts.length;
  if (g.a[2]) return null;
  const { geo, tk } = g, d = [(g.b[0] - g.a[0]) / g.len, (g.b[1] - g.a[1]) / g.len, 0], inw = [-d[1], d[0], 0];   // the outline runs counterclockwise: the steel is on the left
  const turn = (i) => { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
  const out = [], run = geo.run + 1, x0 = turn(g.edge) > 0 && !pts[(g.edge + n - 1) % n][2] ? -run : 0, x1 = g.len + (turn((g.edge + 1) % n) > 0 && !g.b[2] ? run : 0);
  const sides = geo.two ? [1, -1] : [g.side === 'far' ? -1 : 1], slope = geo.depth / geo.run;
  for (const s of sides) {
    const h = s * tk / 2, k = s * geo.depth;   // from the land's edge up the slope past the face
    const tri = [[-1, h - k - s * slope], [geo.run + 1, h + s * slope], [-1, h + s * slope]];
    out.push(prism(S, [tri], { O: [g.a[0], g.a[1], 0], X: inw, Y: V, Z: cross(inw, V) }, ...(cross(inw, V)[0] * d[0] + cross(inw, V)[1] * d[1] > 0 ? [x0, x1] : [-x1, -x0])));
  }
  return out;
}

/** A bolt, its head's underside at z = 0 and the grip below: head and nut as hexagons, the shank round. */
export function boltSolid(b, { head, nut, across, length, nutAt, washer = 0, washerOd = 0 }) {
  const S = new Surfaces(), r = b.d / 2, hex = (z0, z1, w) => prism(S, [Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i, q = w / Math.sqrt(3); return [q * Math.cos(a), q * Math.sin(a)]; })], F0, z0, z1);
  let f = prism(S, [circle(0, 0, r)], F0, -length, head / 2);
  if (head > 0) f = unite(f, hex(0, head, across));
  if (washer > 0) f = unite(f, prism(S, [circle(0, 0, washerOd / 2)], F0, nutAt, nutAt + washer));   // between the steel and the nut, which reaches into it here so that they are one solid
  if (nut > 0) f = unite(f, hex(nutAt - nut, nutAt + washer / 2, across));
  return { S, facets: f };
}

/** A headed stud, its foot at z = 0 and its head up. */
export function studSolid({ d, length }, { D, T }) { const S = new Surfaces(); return { S, facets: unite(prism(S, [circle(0, 0, d / 2)], F0, 0, length - T / 2), prism(S, [circle(0, 0, D / 2)], F0, length - T, length)) }; }

export function closed({ S, facets }) {
  try { return { brep: brep(S, facets), flat: false }; } catch (e) {
    if (e.name !== 'BrepError') throw e;
    const T = new Surfaces(), l = [];
    for (const f of facets) flat(T, f.v, l);
    return { brep: brep(T, l), flat: true, why: e.message };
  }
}

/**
 * A part's true faces. Tried again with other facets when a corner cannot be worked out from the first ones; two tubes as wide as each other only touch in
 * places, so a saddle cut may be made 0.02 mm wider. When nothing helps, flat facets; and when those are not closed either it throws.
 */
export function partBrep(part) {
  const saddle = !!(part.endCuts?.start?.saddle || part.endCuts?.end?.saddle), tries = [[0, 1], ...(saddle ? [[0.02, 1], [0.05, 1], [0.05, 1.7]] : []), [0, 1.37], [0, 1.83], [0, 0.71]];
  let first = null;
  if (part.curve?.kind === 'helix') {   // flat facets in any case: with others when a hole or a cope meets the first ones along an edge
    let why; for (const fine of [1, 1.37, 1.83, 2.6, 1.13, 0.71]) { const made = partSolid(part, 0, fine); try { return { ...closed(made), flat: true, notes: made.notes }; } catch (e) { if (e.name !== 'BrepError') throw e; why ||= e; } }
    throw why;
  }
  for (const [nudge, fine] of tries) {
    const made = partSolid(part, nudge, fine);
    first ||= made;
    try { return { brep: brep(made.S, made.facets), flat: false, notes: made.notes }; } catch (e) { if (e.name !== 'BrepError') throw e; }
  }
  return { ...closed(first), notes: first.notes };
}

export const placeOf = (part) => ({ O: add(part.frame.o, mul(part.frame.v, part.voff || 0)), X: part.frame.x, Z: part.frame.v });

const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
export function sameKey(part) {
  const p = part.profile, num = (o) => (Array.isArray(o) ? o.map(num) : typeof o === 'number' ? r4(o) : o && typeof o === 'object' ? Object.keys(o).filter((k) => k !== 'id' && k !== 'conn' && k !== 'ref' && k !== 'cut').sort().map((k) => [k, num(o[k])]) : o ?? null);
  return JSON.stringify(num([p.name, p.kind, p.width, p.depth, p.t, p.area, part.length, (part.holes || []).map(({ face, x, y, d, slot, cone, wall }) => [face, x, y, d, slot, cone, wall]), part.cuts || [], part.endCuts, part.outline, part.bends?.list, part.curve, ...(part.shell ? [[part.shell.rec, part.shell.H]] : []), part.preps, part.camber?.c]));
}

/** How many pieces a part's cuts leave (block-cut.js cutFault). Asked again for the same part, it is not worked out again. */
const PIECES = new Map();
export function piecesOf(part) {
  const bare = { ...part, holes: [], preps: null }, key = sameKey(bare); if (PIECES.has(key)) return PIECES.get(key);
  let n; try { n = partBrep(bare).brep.solids.length; } catch { n = 1; }   // what cannot be worked out is said by the file that needs it
  if (PIECES.size > 4000) PIECES.clear(); PIECES.set(key, n); return n;
}
