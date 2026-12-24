/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-curve-in.js — the rolled members of an IFC file, whichever program wrote it. ifc-import.js calls it. No DOM. Millimeters.
 *
 *   rolledIn(b, el, id, h) → { member, planes } | { why } | null      b: what ifc-import.js found in the element's body; h: its helpers (below); null: nothing rolled in it
 *        A body of IfcRevolvedAreaSolid and IfcExtrudedAreaSolid of one section, end to end and with no kink, is a member rolled in those runs: worked out from the solids themselves.
 *        A mesh is taken for one only with our own definition beside it (RolledShape) and when every corner of the mesh is on the member it says and the volume is that member's
 *   endsIn(member, planes, profile) → { cuts, lost, near }            the half spaces, as cuts of its ends
 *   seatOn(member, p, voff) → { f, l }                                a world point on a rolled member: f { o, x, u, v, len } the axes there, l { x, u, v } as holes are placed on it
 *   copeOn(member, profile, voff, pts, said) → a cope | null          pts: the corners of an opening in the world; said: what our file says of it, used only when the corners agree
 * Nothing in the file is taken on trust: every definition goes through cleanCurve, cleanCustom and cleanSaddle, and is checked against the drawn shape.
 */
import { cleanCurve } from './curve.js';
import { placeAt, lineOfMember, seenAt, mergeRuns } from './curve-shape.js';
import { cleanSaddle } from './saddle.js';
import { add, sub, mul, dot, cross, norm, len, frame, faceCut } from './geom.js';
import { getProfile, cleanCustom, plateName } from './profiles.js';

const deg = 180 / Math.PI, JOIN = 0.5, KINK = 2e-3, BOW = 10;   // mm and radians two solids may be off each other and still be one bar
/** A figure that is a hair from a round one is the round one (it went through a file). */
const neat = (v, step, by) => { const r = Math.round(v / step) * step; return Math.abs(r - v) < by ? Math.round(r * 1e9) / 1e9 : v; };
export const saidOf = (text) => { if (typeof text !== 'string' || text.length > 20000) return null; try { const o = JSON.parse(text); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };
const triple = (q) => Array.isArray(q) && q.length === 3 && q.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e8);

/** One solid as a run: { run, a, b } with a and b the axes { p, t, u, v } at its two ends; or { why }. */
function runOf(f, Mel, prof, h) {
  const { solid } = f, Ms = h.compose(h.compose(Mel, f.M), solid.Position ? h.axis3(h.ref(solid.Position)) : h.I4()), Mp = h.compose(Ms, prof.pos), O = mul(h.apply(Ms, prof.pos.O), h.toMm), U = norm(Mp.X), V = norm(Mp.Y), N = cross(U, V);
  let run, a, b;
  if (!f.turned) {
    const ext = norm(h.applyDir(Ms, h.dirOf(h.ref(solid.ExtrudedDirection)))), L = Number(h.val(solid.Depth)) * h.toMm; if (!(L > 0)) return { why: 'zero-length' };
    if (Math.abs(dot(ext, N)) < 1 - 1e-7) return { why: 'not-square' };
    run = { L }; a = { p: O, t: ext, u: U, v: V }; b = { p: add(O, mul(ext, L)), t: ext, u: U, v: V };
  } else {
    const ax = h.line(h.ref(solid.Axis)), C = mul(h.apply(Ms, h.coords(h.ref(ax?.Location))), h.toMm), d = norm(h.applyDir(Ms, ax?.Axis ? h.dirOf(h.ref(ax.Axis)) : [0, 0, 1])), th = Number(h.val(solid.Angle)) * h.toRad;
    const r = sub(O, C), arm = sub(r, mul(d, dot(r, d))), R = len(arm); if (!(th > 1e-7 && th < 2 * Math.PI - 1e-9) || !(R > 1)) return { why: 'zero-length' };
    const t = cross(d, mul(arm, 1 / R)), w = mul(arm, -1 / R), wu = dot(w, U), wv = dot(w, V);   // w: to the axis
    if (Math.abs(dot(t, N)) < 1 - 1e-6 || Math.max(Math.abs(wu), Math.abs(wv)) < 1 - 1e-6) return { why: 'revolved-axis' };
    const weak = Math.abs(wu) > Math.abs(wv), turn = (q) => add(add(mul(q, Math.cos(th)), mul(cross(d, q), Math.sin(th))), mul(d, dot(d, q) * (1 - Math.cos(th))));
    run = { R, a: th * deg, axis: weak ? 'weak' : 'strong', side: (weak ? wu : wv) > 0 ? -1 : 1 };
    a = { p: O, t, u: U, v: V }; b = { p: add(sub(O, arm), turn(arm)), t: turn(t), u: turn(U), v: turn(V) };
  }
  // the section read as it is drawn: a bar that runs the other way is walked from its other end
  if (dot(N, a.t) < 0) [a, b] = [{ ...b, t: mul(b.t, -1) }, { ...a, t: mul(a.t, -1) }];
  return { run, a, b };
}
/** The solids in the order they follow each other, or null when they are not one bar. */
function inOrder(list) {
  const meets = (p, q) => len(sub(p.b.p, q.a.p)) < JOIN && len(sub(p.b.t, q.a.t)) < KINK && len(sub(p.b.u, q.a.u)) < KINK, first = list.filter((q) => !list.some((p) => p !== q && meets(p, q)));
  if (first.length !== 1) return null; const out = [first[0]], left = new Set(list); left.delete(first[0]);
  while (left.size) { const next = [...left].filter((q) => meets(out[out.length - 1], q)); if (next.length !== 1) return null; out.push(next[0]); left.delete(next[0]); }
  return out;
}

/** The section of a run: { name, turn } (turn: its catalog shape lies turned by 90 degrees, so u and v change), or { why }. */
function sectionOf(prof, h) {
  let turn = false;
  if (prof.kind === 'RECT') {
    const { x, y } = prof.dims, thin = Math.min(x, y), wide = Math.max(x, y); if (thin < 0.25 * wide) { const name = plateName(thin, wide); return getProfile(name) ? { name, turn: x < y } : { why: 'plate-range' }; }
    return { name: h.custom(prof.pname, { kind: 'FLAT', b: x, t: y }, 'FLAT ' + x.toFixed(1) + 'x' + y.toFixed(1)), turn };
  }
  let name = h.catalogMatch(prof.kind, prof.dims, prof.pname); if (!name) return { name: h.custom(prof.pname, { kind: prof.kind, ...prof.dims, ...(prof.kind === 'I' && !(prof.dims.r >= 0) ? { r: 0 } : {}) }, prof.kind + ' ' + Object.values(prof.dims).map((v) => Number(v).toFixed(1)).join('x')), turn };
  const pr = prof.kind === 'RHS' ? getProfile(name) : null; if (pr && !(Math.abs(pr.h - prof.dims.h) < 0.6 && Math.abs(pr.b - prof.dims.b) < 0.6)) turn = true;
  return { name, turn };
}
/** Our own numbers, when the drawn ones are the same. */
function asSaid(runs, said) {
  const c = said && cleanCurve(said.curve); if (c?.kind !== 'runs' || c.runs.length !== runs.length) return null;
  return c.runs.every((r, i) => { const q = runs[i]; return r.R ? q.R && r.axis === q.axis && r.side === q.side && Math.abs(r.R - q.R) < 0.01 + 1e-6 * r.R && Math.abs(r.a - q.a) / deg * r.R < 0.01 : q.L !== undefined && Math.abs(r.L - q.L) < 0.01; }) ? c.runs : null;
}
const far = (m) => [...m.start, ...m.end].some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7);

export function rolledIn(b, el, id, h) {
  const all = b.all || [], Mel = el.ObjectPlacement ? h.placement(h.ref(el.ObjectPlacement)) : h.I4(), said = saidOf(h.props(id)?.RolledShape);
  if (all.length === 1 && all[0].cls === 'IfcTriangulatedFaceSet') return said ? meshIn(all[0], Mel, id, said, h) : null;
  if (!all.length || all.length > 200 || !all.some((f) => f.turned) || all.some((f) => !f.solid || f.tapered)) return null;
  const profs = all.map((f) => { const pd = h.line(h.ref(f.solid.SweptArea)); return pd ? h.readProfile(pd, id) : { why: h.t('ifcimp.why.no-profile') }; }), bad = profs.find((p) => p.why); if (bad) return { why: bad.why };
  const sec = (p) => JSON.stringify([p.kind, p.dims && Object.entries(p.dims).map(([k, v]) => [k, Math.round(v * 100) / 100])]);
  if (profs[0].kind === 'SHAPE') return { why: h.t('ifcimp.why.not-extrusion', { cls: 'IfcRevolvedAreaSolid' }) };
  if (profs.some((p) => sec(p) !== sec(profs[0]))) return { why: h.t('ifcimp.why.solids', { n: all.length }) };
  const list = all.map((f, i) => runOf(f, Mel, profs[i], h)), no = list.find((q) => q.why); if (no) return { why: h.t('ifcimp.why.' + no.why) };
  const bar = inOrder(list); if (!bar) return { why: h.t('ifcimp.why.rolled-ends', { n: all.length }) };
  const S = sectionOf(profs[0], h); if (S.why) return { why: h.t('ifcimp.why.' + S.why) }; if (!S.name) return { why: h.t('ifcimp.why.profile-hold') };
  const pr = h.profile(S.name); if (!pr) return { why: h.t('ifcimp.why.profile-hold') };
  let runs = mergeRuns(bar.map((q) => q.run)).map((r) => (r.R ? { ...r, R: neat(r.R, 0.001, 2e-4), a: neat(r.a, 1e-6, 1e-7) } : { L: neat(r.L, 0.001, 1e-4) })), A = bar[0].a, position = 'middle';
  const own = asSaid(runs, said); if (own) runs = own;
  if (S.turn) { runs = runs.map((r) => (!r.R ? r : r.axis === 'weak' ? { ...r, axis: 'strong', side: -r.side } : { ...r, axis: 'weak' })); A = { ...A, u: A.v, v: mul(A.u, -1) }; }
  // one bend and square ends: an arc between two points, as members with a rise are. More runs, or an end cut: along its own line
  const single = runs.length === 1 && (said ? said.form === 'chord' : !b.planes.length), g = runs[0], x = single ? g.a / deg / 2 : 0;
  const arc = single && cleanCurve({ rise: Math.round(g.R * (1 - Math.cos(x)) * 1000) / 1000 * g.side, axis: g.axis }), curve = arc || cleanCurve({ kind: 'runs', runs });
  if (!curve) return { why: h.t('ifcimp.why.zero-length') };
  const m = placeAt(curve, A.p, A.t, A.v, arc ? 2 * g.R * Math.sin(x) : 0);
  if (arc && !S.turn && ['top', 'bottom'].includes(said?.line)) {   // drawn by its top or its bottom: the line goes back there
    position = said.line; const by = mul(frame(m.start, m.end, m.rotation).v, position === 'top' ? pr.depth / 2 : -pr.depth / 2); m.start = add(m.start, by); m.end = add(m.end, by);
  }
  if (far(m)) return { why: h.t('ifcimp.why.far') };
  const member = { profile: S.name, ...m, position, curve };
  return { member, planes: b.planes.map((q) => ({ n: norm(h.applyDir(Mel, q.n)), p: mul(h.apply(Mel, q.p), h.toMm) })), saddles: [], missed: b.missed };
}

function meshIn(f, Mel, id, said, h) {
  const off = { why: h.t('ifcimp.why.rolled-mesh') }, curve = cleanCurve(said.curve), at = said.at, props = h.props(id); if (!curve?.kind || !at || ![at.o, at.t, at.v].every(triple)) return off;
  const list = h.line(h.ref(f.item.Coordinates)), M = h.compose(Mel, f.M), P = (list?.CoordList || []).map((p) => mul(h.apply(M, p.map((v) => Number(h.val(v)))), h.toMm)), tris = (f.item.CoordIndex || []).map((q) => q.map((v) => Number(h.val(v)) - 1));
  if (P.length < 8 || P.length > 2e6 || P.some((p) => p.length !== 3 || !p.every(Number.isFinite)) || tris.some((q) => q.length !== 3 || q.some((i) => !(P[i])))) return off;
  let name = typeof props.Profile === 'string' ? props.Profile : ''; const own = said.section && cleanCustom({ ...said.section, name: name || 'x' });
  if (own?.ok) { const { source, name: _n, ...sizes } = own.profile; name = h.custom(name, Object.fromEntries(Object.entries({ ...said.section }).filter(([k]) => k !== 'name')), 'rolled ' + JSON.stringify(said.section)) || ''; }
  const pr = name && h.profile(name); if (!pr) return { why: h.t('ifcimp.why.profile-hold') };
  const wo = (q) => mul(h.apply(Mel, q.map((v) => v / h.toMm)), h.toMm), wd = (q) => norm(h.applyDir(Mel, q)), m = placeAt(curve, wo(at.o), wd(at.t), wd(at.v)); if (far(m)) return { why: h.t('ifcimp.why.far') };
  const member = { profile: pr.name, ...m, position: 'middle', curve }, W = lineOfMember(member); if (!W) return off;
  const tol = 1, D = pr.width + pr.depth, O = P[0]; let lo = Infinity, hi = -Infinity;
  for (const p of P) { const q = W.nearest(p); if (Math.abs(q.u) > pr.width / 2 + tol || Math.abs(q.v) > pr.depth / 2 + tol) return off; lo = Math.min(lo, q.s); hi = Math.max(hi, q.s); if (q.s <= 0 || q.s >= W.dev) { const S = W.at(q.s); if (Math.abs(dot(sub(p, S.p), S.x)) > tol + D * 1e-3) return off; } }
  const vol = Math.abs(tris.reduce((s, [a, c, e]) => s + dot(sub(P[a], O), cross(sub(P[c], O), sub(P[e], O))), 0)) / 6, cutAway = said.ends || said.saddles ? pr.area * 4 * D : 0;
  const loose = 0.03 + Math.max(0, ...W.L.segs.map((g) => g.k || 0)) * D / 4;   // a section heavier on one side holds more steel, or less, than its area times the line
  const short = (e) => tol + (said.ends?.[e] || (Array.isArray(said.saddles) && said.saddles.some((c) => c?.end === e)) ? D : 0);   // a round section does not reach the corners its cut is measured to
  if (lo > short('start') || hi < W.dev - short('end') || vol > pr.area * W.dev * (1 + loose) || vol < pr.area * W.dev * (1 - loose) - cutAway) return off;
  const planes = ['start', 'end'].flatMap((e) => { const q = said.ends?.[e]; return q && triple(q.n) && triple(q.p) && len(q.n) > 0.5 ? [{ n: wd(q.n), p: wo(q.p), e, off: q.off > 0 && q.off < 1e4 ? q.off : 0 }] : []; }), saddles = (Array.isArray(said.saddles) ? said.saddles.slice(0, 2) : []).map((c) => cleanSaddle({ ...c, kind: 'saddle' })).filter(Boolean);
  return { member, planes, saddles, missed: false };
}

export function endsIn(member, got, pr) {
  const W = lineOfMember(member), cuts = [...got.saddles], half = Math.hypot(pr.width, pr.depth) / 2, seen = []; let lost = got.missed, near = 0;   // near: how far a cut that was no plane is from the one it came in as
  const n = Math.max(8, Math.min(400, Math.ceil(W.dev / 100))), line = Array.from({ length: n + 1 }, (_, i) => W.at(W.dev * i / n).p);
  for (const q of got.planes) {
    if (line.every((p) => dot(q.n, sub(p, q.p)) < -half - 5)) continue;   // it takes nothing off
    if (seen.some((o) => Math.abs(dot(o.n, q.n)) > 1 - 1e-8 && Math.abs(dot(q.n, sub(o.p, q.p))) < 0.05)) continue; seen.push(q);   // the same cut, on the next run too
    const of = (e) => { const S = W.at(e === 'start' ? 0 : W.dev), nx = dot(q.n, S.x); return { e, nx, by: (nx < 0 ? e === 'start' : e === 'end') && Math.abs(nx) > 0.1 ? Math.abs(dot(q.n, sub(q.p, S.p)) / nx) : Infinity }; };
    const { e, nx, by } = q.e ? of(q.e) : [of('start'), of('end')].sort((a, b) => a.by - b.by)[0]; if (!Number.isFinite(by) || cuts.some((c) => c.end === e)) { lost = true; continue; }
    const like = seenAt(member, e), f = frame(like.start, like.end, like.rotation || 0), F = { c: dot(q.n, sub(q.p, f.o)) / nx, ku: -dot(q.n, f.u) / nx, kv: -dot(q.n, f.v) / nx };
    { const s = e === 'start' ? 1 : -1, over = Math.abs(F.ku) * pr.width / 2 + Math.abs(F.kv) * pr.depth / 2 - s * (F.c - (e === 'start' ? 0 : f.len)); if (over > 0 && over < (q.e ? BOW : 2)) F.c += s * over; }   // an end cut before the piece was rolled: the plane nearest to it can stand a little past the end
    const c = faceCut(F, e, f, pr.width, pr.depth, e === 'start' ? 0 : f.len);
    if (c) { cuts.push(c); near = Math.max(near, q.off || 0); } else if (c === null) lost = true;
  }
  return { cuts, lost, near };
}

export function seatOn(m, p, voff = 0) {
  const W = lineOfMember(m), q = W.nearest(sub(p, mul(W.F.v, voff))), S = W.at(q.s), own = m.curve.kind;
  const past = q.s <= 0 || q.s >= W.dev ? dot(sub(sub(p, mul(W.F.v, voff)), S.p), S.x) : 0, x = (own ? q.s : dot(sub(S.p, W.F.o), W.F.x)) + past;
  return { f: { o: S.p, x: S.x, u: S.u, v: S.v, len: own ? W.dev : W.F.len }, l: { x, u: q.u, v: q.v }, s: q.s + past, dev: W.dev };
}

export function copeOn(m, pr, voff, pts, said) {
  if (!pts.length || pts.length > 1e5 || !['I', 'C', 'T'].includes(pr.kind)) return null;
  const Q = pts.map((p) => seatOn(m, p, voff)), dev = Q[0].dev, h = pr.depth / 2, lo = (k) => Math.min(...Q.map(k)), hi = (k) => Math.max(...Q.map(k)), s0 = lo((q) => q.s), s1 = hi((q) => q.s), v0 = lo((q) => q.l.v), v1 = hi((q) => q.l.v);
  const start = s0 <= 0.5, end = s1 >= dev - 0.5, top = v1 >= h - 0.5, bottom = v0 <= -h + 0.5;
  if (start === end || top === bottom || lo((q) => q.l.u) > -pr.width / 2 + 0.5 || hi((q) => q.l.u) < pr.width / 2 - 0.5) return null;
  const R = (v) => Math.round(v * 100) / 100, c = { kind: 'cope', end: start ? 'start' : 'end', side: top ? 'top' : 'bottom', length: R(start ? s1 : dev - s0), depth: R(top ? h - v0 : v1 + h) };
  let square = Q.every((q) => Math.abs(q.l.v - (top ? v0 : v1)) < 0.6 || Math.abs(q.l.v) > h - 0.6);
  if (said && said.end === c.end && said.side === c.side && ['length', 'depth'].every((k) => typeof said[k] === 'number') && Math.abs(said.length - c.length) < 1.1) {
    const deep = typeof said.depthIn === 'number' ? Math.max(said.depth, said.depthIn) : said.depth; if (Math.abs(deep - c.depth) < 1.1) { c.length = said.length; c.depth = said.depth; if (typeof said.depthIn === 'number') c.depthIn = said.depthIn; if (typeof said.r === 'number') c.r = said.r; square = true; }
  }
  if (!square) return null;
  if (!m.curve.kind) { const W = lineOfMember(m), s = c.end === 'start' ? c.length : W.dev - c.length, x = dot(sub(W.at(s).p, W.F.o), W.F.x); c.length = R(c.end === 'start' ? x : W.F.len - x); }   // on an arc between two points a length runs along its chord
  return c;
}
/** The corners of an opening's solids in the world: rectangles swept straight or round an axis, or a mesh. Null when it is something else. */
export function openingCorners(b, el, h) {
  const all = b.all || (b.solid ? [b] : []), Mel = el.ObjectPlacement ? h.placement(h.ref(el.ObjectPlacement)) : h.I4(), out = [];
  for (const f of all) {
    if (f.cls === 'IfcTriangulatedFaceSet') { const M = h.compose(Mel, f.M), list = h.line(h.ref(f.item.Coordinates))?.CoordList || []; if (list.length > 1e5) return null; for (const p of list) { const q = mul(h.apply(M, p.map((v) => Number(h.val(v)))), h.toMm); if (q.length !== 3 || !q.every(Number.isFinite)) return null; out.push(q); } continue; }
    if (!f.solid || f.tapered) return null; const pd = h.line(h.ref(f.solid.SweptArea)), prof = pd && h.readProfile(pd, 0); if (prof?.kind !== 'RECT') return null;
    const r = runOf(f, Mel, prof, h); if (r.why) return null; for (const e of [r.a, r.b]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(add(add(e.p, mul(e.u, i * prof.dims.x / 2)), mul(e.v, j * prof.dims.y / 2)));
  }
  return out;
}
