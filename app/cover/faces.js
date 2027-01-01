/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only */
/**
 * cover/faces.js — the plane surfaces of a building that sheets can cover: the slopes and walls of a building made by a form, and any plane of purlins, girts or beams drawn by hand. No DOM. Millimetres.
 *
 *   facesOf(state, gen, built) → [{ face, kind: 'roof' | 'wall', plane: { o, u, s }, ring, holes, edges, h, gen }]
 *       face    'S1', 'S2', … the slopes from the left; two pieces of rafter in one plane are one slope · 'L', 'R' the walls along the building · 'F', 'B' its end walls (gen-portal-ends.js)
 *       plane   the outer face of the purlins, joists or girts as they are now, not the rafter. u × s looks out. u = 0 is the first frame (for an end wall the left column line) and s = 0 the eave of the steel
 *               (for a wall the foot), so a bay added at the far end moves nothing that was typed
 *       ring    [[u, s], …]    edges: what each side of it is, in the same order: 'eave' | 'valley' | 'ridge' | 'high' (the upper end of a single slope) | 'left' | 'right' | 'base' | 'top'
 *       holes   the clear openings of its doors and windows: a door from the foot of the wall, a window from its sill
 *     The surface goes along the purlins from end to end. A slope goes down to the outside of the girts of its wall, or over a canopy; a wall goes up to the underside of the roof sheets.
 *     Of a slope or a wall without purlins or girts there is no face: nothing would hold the sheets.
 *   steelFaces(built, { skip }) → [{ kind, plane, ring, holes, edges, steel: [ids] }]      planes of two or more bars that lie side by side and level, with a flat side in one plane. skip: Set of member ids
 *   faceOnSteel(built, ids, like) → the same for these bars alone, or null: they are in no plane any more. like: the plane it had; its origin and direction stay
 *   allFaces(state, built) → both, those of forms first, each with `on` for its record
 */
import { add, sub, mul, dot, cross } from '../geom.js';
import { buildGen, tagOf } from '../gen-kinds.js';
import { buildOpts, aroundOf } from '../gen-opts.js';
import { barsOf } from './supports.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, SAME = 3, RIDGE_GAP = 50, KINDS = ['portal', 'purlins'];

// ---------------------------------------------------------------- what a form says of itself

const forms = new Map();   // the text of a form → its frames, doors and windows: a colour that is changed does not build the frame again
function formOf(state, gen) {
  const opts = buildOpts(state, gen.rec), key = JSON.stringify([gen.rec, aroundOf(opts), state.profiles?.length || 0]); if (forms.has(key)) return forms.get(key);
  const r = buildGen(gen.rec, opts), f = r.problems.some((p) => p.hard) || !r.stats?.work ? null : { at: r.at || { origin: gen.rec.origin, angle: gen.rec.angle }, work: r.stats.work, doors: r.stats.layout?.doors || [], ends: r.stats.ends?.doors || [] };
  if (forms.size > 30) forms.clear(); forms.set(key, f); return f;
}
const tags = new WeakMap();
/** Which members each form made: Map form id → Map member id → key. Kept with the build: the list of members itself is changed in place during an edit. */
function madeBy(members, built) {
  if (!built?.parts) return new Map(); let by = tags.get(built.parts); if (by) return by; by = new Map();
  for (const m of members) { const [g, k] = tagOf(m.gen); if (g) (by.get(g) || by.set(g, new Map()).get(g)).set(m.id, k); }
  tags.set(built.parts, by); return by;
}
/** Bars at almost the same height count as one plane: the highest one that is not a stray. → { h, on } */
function planeOf(list) {
  const S = []; for (const q of [...list].sort((a, b) => a.h - b.h)) { const l = S.at(-1); if (l && q.h - l.list[0].h <= SAME) l.list.push(q); else S.push({ list: [q] }); }
  for (const l of S) l.L = l.list.reduce((t, q) => t + q.L, 0); const most = Math.max(...S.map((l) => l.L)), l = S.filter((q) => q.L >= 0.4 * most).at(-1);
  return l ? { h: l.list.reduce((t, q) => t + q.h * q.L, 0) / l.L, on: l.list } : null;
}
const mid = (q) => mul(add(q.a, q.b), 0.5), holeOf = (d, U) => { const [p, r] = [U(d.a), U(d.b)].sort((i, j) => i - j), z = d.sill || 0; return [[p, z], [r, z], [r, d.h], [p, d.h]]; };

export function facesOf(state, gen, built) {
  if (!gen || !KINDS.includes(gen.kind)) return [];
  const F = formOf(state, gen), own = madeBy(state.members, built).get(gen.id); if (!F || !own) return [];
  const a = (F.at.angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), O = F.at.origin, D = (d) => [c * d[0] - s * d[1], s * d[0] + c * d[1], d[2]].map((v) => v + 0), W = (p) => add(O, D(p)), back = (d) => [c * d[0] + s * d[1], -s * d[0] + c * d[1], d[2]];
  const bars = barsOf(built).filter((q) => own.has(q.id)).map((q) => ({ key: own.get(q.id), L: q.L, x: back(q.x), a: back(sub(q.a, O)), b: back(sub(q.b, O)), flats: q.flats.map((f) => ({ ...f, n: back(f.n), c: back(f.c) })) }));
  /** Those that go one way and are flat on the outside: how far out (from a point on the plane of the steel), and from where to where. */
  const along = (keys, way, n, from, ok = () => true) => bars.flatMap((q) => { if (!keys.test(q.key) || Math.abs(q.x[way]) < 0.9999 || !ok(q)) return []; const f = q.flats.find((v) => dot(v.n, n) > 0.9999); return f ? [{ h: dot(sub(q.a, from), n) + f.h, L: q.L, lo: Math.min(q.a[way], q.b[way]), hi: Math.max(q.a[way], q.b[way]), at: add(mid(q), f.c), w: f.w }] : []; });
  const range = (on) => [Math.min(...on.map((q) => q.lo)), Math.max(...on.map((q) => q.hi))];

  // the line of the steel, from the left: pieces of one slope together
  const line = []; for (const [p, q] of [...F.work.frame].map((l) => (l[0][0] <= l[1][0] ? l : [l[1], l[0]])).sort((x, y) => x[0][0] - y[0][0])) { const m = (q[1] - p[1]) / (q[0] - p[0]), l = line.at(-1); if (l && Math.abs(l.m - m) < 1e-4 && Math.abs(l.b[0] - p[0]) < 5 && Math.abs(l.b[1] - p[1]) < 5) l.b = q; else line.push({ a: p, b: q, m }); }
  const cols = F.work.cols, xL = cols[0] ?? line[0]?.a[0], xR = cols.at(-1) ?? line.at(-1)?.b[0], wall = {};
  for (const [w, x, k] of [['L', xL, -1], ['R', xR, 1]]) { if (x === undefined) continue; const P = planeOf(along(new RegExp('^(G' + w + '\\d|D' + w + '\\d+\\.h)'), 1, [k, 0, 0], [x, 0, 0])); if (P) wall[w] = { x: x + k * P.h, k, y: range(P.on) }; }

  // the slopes, each on its own plane
  const rec = gen.rec, can = (w) => (rec.can > 0 && [w, 'both'].includes(rec.cans) ? rec.can : 0);
  for (const [i, l] of line.entries()) {
    const k = Math.hypot(1, l.m); l.up = [-l.m / k, 0, 1 / k]; l.low = l.m >= -1e-9 ? 'a' : 'b'; const x0 = l.a[0] - (i ? 0 : can('left') + 100), x1 = l.b[0] + (i < line.length - 1 ? 0 : can('right') + 100);
    const P = planeOf(along(/^(P\d|PO[LR]|J)/, 1, l.up, [l.a[0], 0, l.a[1]], (q) => { const x = (q.a[0] + q.b[0]) / 2; return x > x0 && x < x1; }).filter((q) => q.h > -20 && q.h < 900)); if (P) { l.h = P.h; l.on = P.on; }
    l.z = (x) => l.a[1] + l.m * (x - l.a[0]) + (l.h || 0) * k;   // the height of the outer plane
  }
  const meet = line.slice(1).map((l, i) => { const p = line[i]; return Math.abs(p.m - l.m) < 1e-6 ? l.a[0] : l.a[0] + (p.z(l.a[0]) - l.z(l.a[0])) / (l.m - p.m); }), out = [];
  line.forEach((l, i) => {
    if (!l.on) return; const left = l.low === 'a', k = Math.hypot(1, l.m), dir = left ? 1 : -1, E = left ? l.a : l.b, H = left ? l.b : l.a, o = add([E[0], 0, E[1]], mul(l.up, l.h)), S = (x) => (x - o[0]) * dir * k, sv = [dir / k, 0, Math.abs(l.m) / k], uv = [0, -dir, 0], L = Math.abs(H[0] - E[0]) * k;
    const under = left ? i - 1 : i, over = left ? i : i - 1, inner = meet[under] !== undefined, top = meet[over] !== undefined, w = left ? 'L' : 'R', cx = can(left ? 'left' : 'right'), low = [0];
    if (!inner) { if (wall[w]) low.push(S(wall[w].x)); if (cx) low.push(S((left ? xL : xR) - dir * cx), ...l.on.map((q) => S(q.at[0]) - q.w / 2)); }
    const s0 = inner ? S(meet[under]) : Math.min(...low), far = left ? 'R' : 'L', sm = top ? S(meet[over]) : 0, s1 = top ? Math.min(sm, Math.max(L, sm - RIDGE_GAP)) : wall[far] ? Math.max(L, S(wall[far].x)) : L, [y0, y1] = range(l.on), [u0, u1] = left ? [-y1, -y0] : [y0, y1];
    out.push({ face: 'S' + (i + 1), kind: 'roof', plane: { o: W(o), u: D(uv), s: D(sv) }, ring: [[u0, s0], [u1, s0], [u1, s1], [u0, s1]], holes: [], edges: [inner ? 'valley' : 'eave', 'right', top ? 'ridge' : 'high', 'left'], h: l.h });
  });

  // the walls along the building
  const top = (x) => { const i = meet.findIndex((m) => x <= m), l = line[i < 0 ? line.length - 1 : i]; return l ? l.z(x) : null; };
  for (const w of ['L', 'R']) {
    const q = wall[w]; if (!q) continue; const z = top(q.x) ?? Math.max(...bars.filter((b) => b.key.startsWith('G' + w)).map((b) => b.a[2])), U = (y) => q.k * y, [u0, u1] = q.y.map(U).sort((i, j) => i - j);
    out.push({ face: w, kind: 'wall', plane: { o: W([q.x, 0, 0]), u: D([0, q.k, 0]), s: [0, 0, 1] }, ring: [[u0, 0], [u1, 0], [u1, z], [u0, z]], holes: F.doors.filter((d) => d.wall === w).map((d) => holeOf(d, U)), edges: ['base', 'right', 'top', 'left'], h: 0 });
  }
  // the end walls: up to the roof, peaks and valleys too
  for (const [w, k] of [['F', -1], ['B', 1]]) {
    const P = planeOf(along(new RegExp('^(G' + w + '\\d|D' + w + '\\d+\\.h)'), 0, [0, k, 0], [0, 0, 0])); if (!P || !line.length) continue; const [x0, x1] = range(P.on), U = (x) => -k * x, at = [x0, ...meet.filter((m) => m > x0 + 1 && m < x1 - 1), x1], roof = at.map((x) => [U(x), top(x)]); if (k < 0) roof.reverse();
    const [u0, u1] = [U(x0), U(x1)].sort((i, j) => i - j); out.push({ face: w, kind: 'wall', plane: { o: W([0, k * P.h, 0]), u: D([-k, 0, 0]), s: [0, 0, 1] }, ring: [[u0, 0], [u1, 0], ...roof], holes: F.ends.filter((d) => d.wall === w).map((d) => holeOf(d, U)), edges: ['base', 'right', ...roof.slice(1).map(() => 'top'), 'left'], h: 0 });
  }
  const tidy = (l) => l.map(([u, v]) => [r3(u), r3(v)]); return out.map((f) => ({ ...f, ring: tidy(f.ring), holes: f.holes.map(tidy), gen: gen.id }));
}

// ---------------------------------------------------------------- planes of steel that no form made

const APART = 4500, LEAST = 500, CLOSE = 1500;
/** Groups of bars that go one way and are flat on one plane. ids: these alone, whatever lies between them. */
function planes(bars, { ids = null } = {}) {
  const dirs = [], out = [];
  for (const q of bars) {
    if (Math.abs(q.x[2]) > 0.01 || q.L < LEAST) continue;
    for (const f of q.flats) {
      if (f.n[2] < 0.3 && Math.abs(f.n[2]) > 0.02) continue;   // it looks down, or lies back so far that it is neither a roof nor a wall
      let g = dirs.find((d) => Math.abs(dot(d.x, q.x)) > 0.99999 && dot(d.n, f.n) > 0.99999); if (!g) dirs.push(g = { x: q.x, n: f.n, list: [] }); g.list.push({ q, f, H: dot(q.a, g.n) + f.h });
    }
  }
  for (const g of dirs) {
    g.list.sort((a, b) => a.H - b.H); const level = []; for (const v of g.list) { const l = level.at(-1); if (l && v.H - l[0].H <= SAME) l.push(v); else level.push([v]); }
    let s = cross(g.n, g.x); if (Math.abs(s[2]) > 1e-3 ? s[2] < 0 : Math.abs(s[1]) > 1e-3 ? s[1] < 0 : s[0] < 0) s = mul(s, -1); const u = cross(s, g.n).map((v) => v + 0); s = s.map((v) => v + 0);
    for (const l of level) {
      if (l.length < 2) continue; const H = l.reduce((t, v) => t + v.H, 0) / l.length, o = mul(g.n, H);
      const on = l.map(({ q, f }) => { const p = add(q.a, f.c), e = add(p, mul(q.x, q.L)), x = [dot(p, u), dot(e, u)].sort((a, b) => a - b), at = dot(p, s); return { id: q.id, u0: x[0], u1: x[1], at, lo: at - f.w / 2, hi: at + f.w / 2 }; }).sort((a, b) => a.at - b.at);
      const root = on.map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
      if (!ids) on.forEach((p, i) => { for (let j = i + 1; j < on.length && on[j].at - p.at <= APART; j++) if (Math.min(p.u1, on[j].u1) - Math.max(p.u0, on[j].u0) > (on[j].at - p.at < 150 ? -150 : 300)) root[find(j)] = find(i); });
      const sets = new Map(); on.forEach((p, i) => { const k = ids ? 0 : find(i); (sets.get(k) || sets.set(k, []).get(k)).push(p); });
      for (const set of sets.values()) {
        const lo = Math.min(...set.map((p) => p.lo)), hi = Math.max(...set.map((p) => p.hi)), u0 = Math.min(...set.map((p) => p.u0)), u1 = Math.max(...set.map((p) => p.u1)); if (set.at(-1).at - set[0].at < 200 || hi - lo < LEAST) continue;
        out.push({ kind: g.n[2] > 0.3 ? 'roof' : 'wall', plane: { o, u, s }, n: g.n, u0, u1, lo, hi, steel: [...new Set(set.map((p) => p.id))] });
      }
    }
  }
  return out;
}
/** Two of them that nearly meet, at a ridge or in a valley, are taken to where they do. */
function reachOut(f, all) {
  const g = { ...f, edges: ['eave', 'right', 'high', 'left'] }; if (f.kind === 'wall') { g.edges = ['base', 'right', 'top', 'left']; return g; }
  for (const q of all) {
    if (q.kind !== 'roof' || Math.abs(dot(q.plane.u, f.plane.u)) < 0.9999 || dot(q.n, f.n) > 0.99999) continue; const cut = (A, B) => { const k = dot(A.plane.s, B.n); return Math.abs(k) < 1e-6 ? NaN : dot(sub(B.plane.o, A.plane.o), B.n) / k; }, a = cut(f, q), b = cut(q, f), k = Math.sign(dot(q.plane.u, f.plane.u)), [v0, v1] = [q.u0 * k, q.u1 * k].sort((i, j) => i - j);
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.min(v1, f.u1) - Math.max(v0, f.u0) < LEAST) continue;
    if (a > f.hi - 20 && a - f.hi < CLOSE && b > q.hi - 20 && b - q.hi < CLOSE) { g.hi = Math.max(f.hi, a - 20); g.edges[2] = 'ridge'; }
    else if (a < f.lo + 20 && f.lo - a < CLOSE && b < q.lo + 20 && q.lo - b < CLOSE) { g.lo = a; g.edges[0] = 'valley'; }
  }
  return g;
}
/** A plane with its ends → the face. like: the plane it had. deck-steps.js finishes its own with it. */
export const finish = (g, like = null) => {
  let P = g.plane, o = add(P.o, add(mul(P.u, g.u0), mul(P.s, g.lo))), du = g.u0, ds = g.lo;
  if (like && dot(like.u, P.u) > 0.9998 && dot(like.s, P.s) > 0.9998) { o = sub(like.o, mul(g.n, dot(sub(like.o, P.o), g.n))); const d = sub(o, P.o); du = dot(d, P.u); ds = dot(d, P.s); }
  const [u0, u1, s0, s1] = [g.u0 - du, g.u1 - du, g.lo - ds, g.hi - ds].map(r3); return { kind: g.kind, plane: { o, u: P.u, s: P.s }, ring: [[u0, s0], [u1, s0], [u1, s1], [u0, s1]], holes: [], edges: g.edges, steel: g.steel };
};
const raw = new WeakMap();
const rawOf = (built) => { if (!built?.parts) return []; let l = raw.get(built.parts); if (!l) raw.set(built.parts, l = planes(barsOf(built))); return l; };
export function steelFaces(built, { skip = new Set() } = {}) {
  const l = (skip.size ? planes(barsOf(built).filter((q) => !skip.has(q.id))) : rawOf(built)); return l.map((f) => finish(reachOut(f, l)));
}
export function faceOnSteel(built, ids, like = null) {
  const want = new Set(ids), l = planes(barsOf(built).filter((q) => want.has(q.id)), { ids: want }); if (!l.length) return null;
  const n = like && cross(like.u, like.s), near = (f) => f.steel.length + (n ? 1e4 * dot(f.n, n) - Math.min(1e3, Math.abs(dot(sub(like.o, f.plane.o), f.n))) / 100 : f.n[2] * 10); const f = l.reduce((p, q) => (near(q) > near(p) ? q : p)); return finish(reachOut(f, rawOf(built)), like);
}

export function allFaces(state, built) {
  const out = [], skip = new Set(), by = madeBy(state.members, built);
  for (const g of state.gens || []) { const l = facesOf(state, g, built); if (!l.length) continue; for (const f of l) out.push({ ...f, on: { gen: g.id, face: f.face } }); for (const id of by.get(g.id).keys()) skip.add(id); }
  for (const f of steelFaces(built, { skip })) out.push({ ...f, on: { steel: f.steel } }); return out;
}
