/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/gutter-build.js — the gutters of the roofs and their downspouts as made: where they sit, in how many parts and pieces, where each downspout stands, what they weigh. Worked out again every time, as the sheets and the trims are. No DOM. Millimetres, kg.
 *
 *   guttersMade(out, state, built) → out      after trimsMade, in coversMade (cover-build.js). out: Map id → made, of ALL the surfaces
 *     made.gutters   [{ …run (edges.js), key, rec, form, legs, flat, w, back, front, lip, foot, depth, bottom, t, label, finish, colour, stock, lap, h, uv, x0, top, low, fall, slope, drop, parts, n, caps, corners, hangers, every, joints, more, metres, metre, weight, sheets, byHand, apart, notes, downs, size }]      absent when no surface of the job has a record
 *       key        'g.eave.1': edge and number of the run        legs    null: half round (gutter-body.js sectionOf has its line)
 *       h, uv      the level way out from the building; u of the surface at a and at b. Every u here is in the axis of the surface; every point is of the model
 *       x0, top, low      its back, from the line of the edge outwards: at the wall, or as far out as it takes for the sheets to end over its middle, on a steep roof before it, for they come down to no more than half its depth; z of the top of its back at the high end, and of its bottom there, both at `a`: a line that is not level takes them along (gutter-body.js pointOf)
 *       face, off  where its back would be at the wall, and how far it is from the sheets of the wall when it hangs farther out than that, or 0. null, 0: no wall
 *       miss       how far the sheets end beside it, or 0
 *       slope      0 level · 'mid' it falls from between two downspouts · 'left' | 'right' its high end        drop    how much lower its lowest point is        way    at which end it is high when the line of the edge is counted too, or 0: to the other end runs the water
 *       parts      [{ u0, u1, len, n, hangers: [u], caps, shut: [at u0, at u1], joint }]      shut: is there a cap      mitre: how much farther its end goes in u for each mm away from the building, at a corner      joint: an expansion joint at u1        more    how many times it goes on into another gutter, with one lap more        corners    corner pieces that are counted here
 *       sheets     [[x, z]]      the ends of the sheets over it        notes    ['high', 'hang']      that no rain runs to this side, that its hangers are farther apart than 914
 *       downs      [{ key: 'd.eave.1.2', n, u, x, share: [u0, u1] | null, far, col, moved, bad?, legs: [{ a, b, len, n }] from the gutter down, elbows, shoe, clips: [z], H, up, foot, pipe, pieces, metres, metre, weight }]      far: how long the gutter is that it carries        col    u of its column, or null        moved    how far it went from there for a door
 *                  bad: 'down-off' | 'down-short': it is not made, and not thrown away. It carries nothing: what would be its share is of the others
 *       size       gutter-size.js, or null: nobody gave a rain
 *     made.problems gets { why, vars, key, note? }      note: to be looked at, and not wrong
 *       'gut-gone' 'gut-twice' {other} 'gut-wall' (note: its edge ends against a higher wall) 'gut-side' the water of this edge does not run into it 'gut-short' {gap, over} of an eave: the sheets end before it, and the overhang with which they do not 'gut-miss' {gap} of a valley. A high side gets no water from its sheets 'gut-cover' 'gut-hit' {part} a member id 'gut-drip' 'gut-trim' 'gut-fall' {d} 'gut-front' 'gut-many'
 *       'down-none' 'down-off' 'down-hit' {part} 'down-roof' {other} it goes through the sheets of another roof 'down-joint' it stands on an expansion joint 'down-low' {l} so much of the gutter is lower than its last downspout 'down-out' {d} so far it stands out of the bottom of its gutter 'down-short' 'down-door' 'down-far' {l, most} 'down-free' no column was found
 *   guttersNow(covers) → what edgesOf says for the gutters, with { by }; kept while the surfaces are the same
 *   levelValley(run) → does it fall by no more than 1 in 200
 *   proposeDrains(covers, ids, form) → Map id → drains, with what these surfaces have already      a gutter for each eave and each level valley that no record speaks of; in a valley a box whatever the form is. Never for a high side
 *   sheetsBack(covers, id, edge = 'valley') → Map id → { over: { eave } }      the overhang with which the sheets of both slopes end 50 past the two sides of a valley gutter, in whole mm and never short of it. Empty: they do
 *   moreDowns(covers, state, built, id, edge) → { apart } | null      the greatest `apart` with which the aid finds enough: more downspouts, as few as do. null: there is none, or nothing to look for
 *
 * EACH PART IS COUNTED ALONE, and each straight leg of a downspout: what is left of a piece is not used for another. No allowance for bends, as of a trim.
 * What holds the hangers is not checked: these buildings have no strut at the eave, and the first purlin may be half a metre up the slope.
 */
import { add, sub, mul, dot, cross, norm } from '../geom.js';
import { tagOf } from '../gen-kinds.js';
import { edgesOf } from './edges.js';
import { outlineWith, strip } from './lay.js';
import { pointAt, RANGE } from './cover-rec.js';
import { piecesOf, trimMetre } from './trims.js';
import { sectionAt } from './trim-body.js';
import { DRAIN, FORMS, HANGERS, sizesOf, legsOfGutter, flatOfGutter, pipeOf, roundOf } from './drains.js';
import { REACH } from './edges.js';
import { lineAt, boxesOf, pipeBoxes, into, dropAt } from './gutter-body.js';
import { sizeGutter, factorOf } from './gutter-size.js';

// mm, all proposals (LAST: how far the lowest downspout may be from the low end; OVER: how far into the gutter the sheets end with the overhang that is asked for): how far under the sheet its top is, off the sheets of the wall, a downspout off the back of the gutter and beside a column and a door; how far the nearest row of columns may be; what counts as running into steel
const LOW = 5, OFF = 5, GAP = 10, BESIDE = 30, DOOR = 60, AWAY = 1500, FLAT = 5e-4, BACK = 3000, ROW = 300, INTO = 2, END = 100, STRAIGHT = 60, SHEET = 50, MOST = 200000, LEVEL = 1 / 200, SPARE = 30, LAST = 1000, OVER = 10, NECKS = [50, 100, 150, 200, 300];
const hasIn = (covers) => { const by = new Map(); for (const m of covers.values()) for (const q of m.w.drains || []) by.set(m.id + '/' + q.edge, q); return { by, has: (id, edge) => { const q = by.get(id + '/' + edge); return !q ? null : q.form === 'none' ? 'none' : 'trim'; } }; };
const spanOf = (v) => [Math.min(...v), Math.max(...v)], inner = (v, [a, b]) => v > a && v < b;
export const levelValley = (r) => Math.abs(r.b[2] - r.a[2]) <= r.len * LEVEL + 1e-6;

// ---------------------------------------------------------------- the steel it could run into

const KEPT = new WeakMap();
/** A plate that is cut to a shape, as the web of a tapered frame: boxes inside it, none of them more than 10 mm short of its edge. Its curved edges count as straight. */
function slicesOf(p, f, v0, v1) {
  const P = p.outline.pts.map((q) => [q[0], q[1]]), [x0, x1] = spanOf(P.map((q) => q[0])), out = []; for (const t of strip([P], x0, x1)) {
    const steep = Math.max(Math.abs(t.lo[1] - t.lo[0]), Math.abs(t.hi[1] - t.hi[0])), n = Math.max(1, Math.min(80, Math.ceil(steep / 10))), at = (v, k) => v[0] + (v[1] - v[0]) * k / n;
    for (let i = 0; i < n; i++) { const a = t.a + (t.b - t.a) * i / n, b = t.a + (t.b - t.a) * (i + 1) / n, lo = Math.max(at(t.lo, i), at(t.lo, i + 1)), hi = Math.min(at(t.hi, i), at(t.hi, i + 1)); if (hi - lo > 1 && b - a > 1e-3) out.push({ c: add(add(add(f.o, mul(f.x, (a + b) / 2)), mul(f.u, (lo + hi) / 2)), mul(f.v, (v0 + v1) / 2)), ax: [f.x, f.u, f.v], h: [(b - a) / 2, (hi - lo) / 2, (v1 - v0) / 2] }); }
  }
  return out;
}
/** The members as boxes, with the smallest box along the axes round each. */
function steelOf(state, built) {
  if (!built?.parts) return []; const had = KEPT.get(built.parts); if (had) return had; const tags = new Map(state.members.map((m) => [m.id, tagOf(m.gen)[1] || ''])), lows = new Map(state.members.map((m) => [m.id, Math.min(m.start?.[2] ?? Infinity, m.end?.[2] ?? Infinity)])), out = [];
  for (const p of built.parts) {
    const P = p.member && p.frame && p.length > ROW ? p.profile?.loops?.[0] : null; if (!P?.length || p.curve || p.bends || p.frame.bent) continue; const f = p.frame, [a0, a1] = spanOf(P.map((q) => q[0])), [b0, b1] = spanOf(P.map((q) => q[1]));
    const box = { c: add(add(add(f.o, mul(f.x, p.length / 2)), mul(f.u, (a0 + a1) / 2)), mul(f.v, (b0 + b1) / 2 + (p.voff || 0))), ax: [f.x, f.u, f.v], h: [p.length / 2, (a1 - a0) / 2, (b1 - b0) / 2] }; out.push({ id: p.member, key: tags.get(p.member) || '', low: lows.get(p.member), boxes: p.outline?.pts?.length > 2 ? slicesOf(p, f, b0 + (p.voff || 0), b1 + (p.voff || 0)) : null, box, r: [0, 1, 2].map((i) => box.ax.reduce((s, x, k) => s + Math.abs(x[i]) * box.h[k], 0)) });
  }
  KEPT.set(built.parts, out); return out;
}
const reachOf = (B) => [0, 1, 2].map((i) => spanOf(B.flatMap((b) => { const r = b.ax.reduce((s, x, k) => s + Math.abs(x[i]) * b.h[k], 0); return [b.c[i] - r, b.c[i] + r]; })));
const near = (steel, B) => { const R = reachOf(B); return steel.filter((q) => R.every(([lo, hi], i) => q.box.c[i] + q.r[i] > lo && q.box.c[i] - q.r[i] < hi)); };
/** The member that one of these boxes is deepest in, if it is more than 2 mm. */
function hitOf(B, steel) { let best = null; for (const q of near(steel, B)) for (const b of B) for (const k of q.boxes || [q.box]) { const d = into(b, k); if (d > INTO && d > (best?.d ?? 0)) best = { id: q.id, d }; } return best; }

// ---------------------------------------------------------------- where it sits

/** How much lower a plane is for each mm that one goes along h; less than 0: it rises. */
const fallOn = (n, h) => dot(n, h) / n[2];
/** One run with its record: where the gutter sits. null: the water does not run into it. */
function seatOf(run, rec, made, covers) {
  const s = sizesOf(rec), valley = run.edge === 'valley', d = mul(sub(run.b, run.a), 1 / run.len), flat = norm([d[0], d[1], 0]), side = [flat[1], -flat[0], 0], h = dot(side, run.out) < 0 ? mul(side, -1) : side, U = [run.a, run.b].map((p) => dot(sub(p, made.plane.o), made.plane.u)); if (Math.abs(U[1] - U[0]) < run.len / 10 || Math.hypot(d[0], d[1]) < 0.1) return null;
  const c = Math.abs(dot(run.out, h)), fall = fallOn(run.normal, h), z = (x) => -x * fall, mate = run.mate && covers.get(run.mate.id), wall = !valley && mate?.kind === 'wall' ? mate : null, gap = run.gap[0] ?? 0, over = made.rules.over?.eave || 0; let x0, top, sheets, face = null;
  if (valley) {
    const h2 = mul(h, -1), fall2 = run.mate ? fallOn(run.mate.normal, h2) : fall, c2 = Math.hypot(1, fall2); if (fall <= 0.001 && fall2 <= 0.001) return null; x0 = -s.w / 2; top = s.w / 2 * Math.max(0, Math.min(fall, fall2)) - LOW;   // the lower one of the two slopes
    sheets = [[-gap * c, gap * c * fall], ...(run.gap[1] === null ? [] : [[run.gap[1] / c2, run.gap[1] / c2 * fall2]])];
  } else { const end = -Math.max(0, gap) * c; const back = wall ? Math.min(0, gap) * c + OFF + (wall.shape?.depth || 0) + OFF : (run.edge === 'high' ? -(made.rules.over?.ridge || 0) : -over) * c + OFF; if (wall) face = back; x0 = Math.max(back, end - Math.min(s.w / 2, fall > 0 ? s.depth / 2 / fall : Infinity)); top = z(x0) - LOW; sheets = [[end, z(end)]]; }
  return { ...s, h, d, uv: U, x0, top: run.a[2] + top, low: run.a[2] + top - s.depth, sheets: sheets.map(([x, v]) => [x, run.a[2] + v]), wall, c, face, off: face !== null && x0 > face + 1e-6 ? x0 - face + OFF : 0 };
}

/** The walls behind it, as from outside: what a downspout stands before. */
function wallsBehind(g, covers) {
  const out = []; for (const m of covers.values()) {
    if (m.kind !== 'wall' || m.lost || !m.plane) continue; const n = cross(m.plane.u, m.plane.s); if (dot(n, g.h) < 0.99) continue; const x = dot(sub(m.plane.o, g.a), g.h); if (x > 1 || x < -BACK) continue; const P = m.ring.map((p) => pointAt(m.plane, p)), u = spanOf(P.map((p) => uOf(g, p))), z = spanOf(P.map((p) => p[2])); if (z[0] > g.low - 1) continue;
    out.push({ m, x, face: x + OFF + (m.shape?.depth || 0), u, foot: z[0], open: (m.clear || []).map((H) => { const Q = H.map((p) => pointAt(m.plane, p)); return { u: spanOf(Q.map((p) => uOf(g, p))), top: Math.max(...Q.map((p) => p[2])) }; }) });
  }
  return out.sort((a, b) => b.x - a.x);
}
/** What stands behind it at u: the wall that is farthest out there, with those above and below it. A downspout runs down in front of all of them. */
function wallAt(W, u) { const l = W.filter((q) => inner(u, [q.u[0] - 1, q.u[1] + 1])), all = l.filter((q) => q.x > l[0].x - ROW); return all.length ? { all, foot: Math.min(...all.map((q) => q.foot)), open: all.flatMap((q) => q.open) } : null; }
const wayIn = (g) => { const l = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]); return [(g.b[0] - g.a[0]) / l, (g.b[1] - g.a[1]) / l, 0, l]; };
const uOf = (g, p) => { const [x, y, , l] = wayIn(g); return g.uv[0] + ((p[0] - g.a[0]) * x + (p[1] - g.a[1]) * y) / l * (g.uv[1] - g.uv[0]); };
/** The nearest row of columns behind it. */
function columnsOf(g, steel) {
  const [dx, dy] = wayIn(g), [lo, hi] = spanOf(g.uv), all = steel.flatMap(({ id, key, box, low }) => {
    if (Math.abs(box.ax[0][2]) < 0.9903 || box.h[0] < 500 || /^D/.test(key)) return []; const x = dot(sub(box.c, g.a), g.h), up = box.h[0] * Math.abs(box.ax[0][2]), u = uOf(g, box.c); if (x > 1 || x < -BACK || box.c[2] + up < g.low - AWAY || box.c[2] - up > g.low || u < lo - END || u > hi + END) return [];   // 8 degrees of plumb
    return [{ id, u, x, foot: Math.min(low ?? Infinity, box.c[2] - up), half: box.ax.reduce((s, a, i) => s + Math.abs(a[0] * dx + a[1] * dy) * box.h[i], 0) }];
  }), first = Math.max(...all.map((q) => q.x)), out = [];
  for (const q of all.filter((p) => p.x > first - ROW).sort((a, b) => a.u - b.u)) { const l = out.at(-1); if (l && q.u - l.u < ROW) { if (q.half > l.half) out[out.length - 1] = { ...q, x: l.x, foot: Math.min(l.foot, q.foot) }; } else out.push(q); }   // the plates of one column
  return out;
}

// ---------------------------------------------------------------- downspouts

/** One downspout at u, as it is made. */
function downAt(g, p, W, cols, u, { up, col = null, moved = 0, neck = 0 } = {}) {
  const gp = g.edge === 'valley' ? GAP : Math.min(GAP, Math.max(0, g.bottom - p.b)), w = wallAt(W, u), post = cols.reduce((a, q) => (!a || Math.abs(q.u - u) < Math.abs(a.u - u) ? q : a), null), from = g.edge === 'valley' ? 0 : g.form === 'half' ? g.x0 + g.w / 2 : g.x0 + gp + p.b / 2, base = lineAt(g, u), low = base[2] - g.a[2];
  const face = w ? Math.max(...w.all.map((q) => (q.m.id === g.wall?.id ? g.face + gp : q.face + GAP))) : null, to = g.edge === 'valley' ? post?.x ?? 0 : face !== null ? face + p.b / 2 : post ? post.x : from, D = from - to, bent = Math.abs(D) > STRAIGHT, x = bent || D < 0 ? to : from;
  const foot = w ? w.foot : g.floor ?? post?.foot ?? 0, rise = up ?? p.up, end = foot + rise, top = g.low + low - dropAt(g, u), H = top - end, lean = bent ? Math.abs(D) / Math.tan(p.angle * Math.PI / 180) : 0, at = (q, z) => [base[0] + g.h[0] * q, base[1] + g.h[1] * q, z], d = { u, x, col, moved, H, up: rise, foot, pipe: p };
  if (H - lean - neck < 1) return { ...d, bad: 'down-short', legs: [], elbows: 0, shoe: 0, clips: [] };
  const legs = (bent ? [...(neck ? [[at(from, top), at(from, top - neck)]] : []), [at(from, top - neck), at(x, top - neck - lean)], [at(x, top - neck - lean), at(x, end)]] : [[at(x, top), at(x, end)]]).map(([a, b], i) => { const len = Math.hypot(...sub(b, a)), short = bent && neck; return { a, b, len, n: short && !i ? 0 : piecesOf(len + (short && i === 1 ? neck : 0), p) }; }), tall = legs.at(-1).len, n = Math.ceil(tall / p.every - 1e-6);
  return { ...d, legs, elbows: bent ? 2 : 0, shoe: 1, clips: Array.from({ length: n + 1 }, (_, i) => end + tall * i / n), W: w };
}
/** The same, and where its sloped leg would run into the purlin at the eave of a canopy it goes straight down a little first. That neck is cut from the piece of the sloped leg. */
function fitAt(g, p, W, cols, steel, u, o = {}) {
  const d = downAt(g, p, W, cols, u, o); if (d.elbows && hitOf(pipeBoxes(g, d), steel)) for (const neck of NECKS) { const q = downAt(g, p, W, cols, u, { ...o, neck }); if (q.bad) break; if (!hitOf(pipeBoxes(g, q), steel)) return q; } return d;
}
/** Where a downspout could stand: at each column, beside what is open in the wall. */
function placesOf(g, p, W, cols, steel) {
  const [lo, hi] = spanOf(g.uv), mid = (lo + hi) / 2, edge = END + p.a / 2 + 1, within = (u) => (hi - lo > 2 * edge ? Math.max(lo + edge, Math.min(hi - edge, u)) : u), holes = W.flatMap((w) => w.open.filter((o) => { const k = wallAt(W, (o.u[0] + o.u[1]) / 2); return k?.all.includes(w) && o.top > k.foot + p.up; }).map((o) => [o.u[0] - DOOR - p.a / 2, o.u[1] + DOOR + p.a / 2])), shut = (u) => holes.find((q) => inner(u, q));
  const free = (u, from, reach = AWAY) => { const q = shut(u); if (!q) return u; return q.filter((v) => !shut(v) && Math.abs(v - from) <= reach && inner(v, [lo, hi])).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0]; };
  const hits = (q) => { const d = fitAt(g, p, W, cols, steel, q.u); return !d.legs.length || !!hitOf(pipeBoxes(g, d), steel); }, list = cols.flatMap((c) => {
    if (g.wall) { const u = free(within(c.u), c.u);   // a column at the very end of the gutter: as near to it as there is room
      return u === undefined ? [] : [{ u, col: c.u, moved: u - c.u }]; }
    const way = Math.sign(mid - c.u) || 1, by = c.half + BESIDE + p.a / 2, two = [way, -way].flatMap((k) => { const u = free(c.u + k * by, c.u); return u === undefined || !inner(u, [lo, hi]) ? [] : [{ u, col: c.u, moved: Math.abs(u - c.u - k * by) < 1e-6 ? 0 : u - c.u }]; }); if (two.length < 2) return two;
    return [hits(two[0]) && !hits(two[1]) ? two[1] : two[0]];
  });
  return { list: single(list, p), free, hits, even: !cols.length, col: (u) => cols.reduce((a, c) => (a === null || Math.abs(c.u - u) < Math.abs(a - u) ? c.u : a), null), wall: (u) => !!wallAt(W, u) };
}
/** Two columns behind one door give the same place beside it: of those that are so near the one that moved less. */
function single(list, p) { const out = []; for (const q of [...list].sort((a, b) => a.u - b.u)) { const l = out.at(-1); if (l && q.u - l.u < Math.max(ROW, p.a)) { if (Math.abs(q.moved) < Math.abs(l.moved)) out[out.length - 1] = q; } else out.push(q); } return out; }
/** Those of one part of the gutter: a column that stands at a joint serves the part on each side of it. Where it falls one way, there is one at its low end too. */
function placesIn(part, places, p, way) {
  const edge = END + p.a / 2, lo = part.u0 + edge + 1, hi = part.u1 - edge - 1, list = places.list.flatMap((q) => { if (q.u > lo - 1 && q.u < hi + 1) return [q]; const u = Math.max(lo, Math.min(hi, q.u)); return lo > hi || Math.abs(u - q.u) > 2 * edge + 2 || places.free(u, u) !== u || places.hits({ u }) ? [] : [{ ...q, u, moved: u - q.col }]; });
  if (way && lo < hi && !places.even) { const end = way === 'left' ? hi : lo, u = places.free(end, end); if (u !== undefined && inner(u, [lo - 1, hi + 1]) && places.wall(u) && !list.some((q) => Math.abs(q.u - end) <= LAST) && !places.hits({ u })) { const col = places.col(u); list.push({ u, col, moved: u - col }); } } return single(list, p);
}
/** What each of them carries: half way to the next one, or, in a gutter that falls one way, all that is above it. */
function sharesOf(part, downs, slope) {
  const D = [...downs].sort((a, b) => a.u - b.u), one = slope === 'left' || slope === 'right', cut = D.slice(1).map((q, i) => (slope === 'left' ? D[i].u : slope === 'right' ? q.u : (q.u + D[i].u) / 2)), at = [part.u0, ...cut, part.u1]; return D.map((q, i) => ({ ...q, one, share: [at[i], at[i + 1]], far: at[i + 1] - at[i] }));
}
function choose(part, places, p, apart, slope) {
  const L = part.u1 - part.u0, can = placesIn(part, places, p, slope), ideal = (n, j) => part.u0 + L * (slope === 'left' ? j + 1 : slope === 'right' ? j : j + 0.5) / n, least = Math.ceil(L / apart - 1e-6), mid = (part.u0 + part.u1) / 2;
  if (places.even) { const edge = END + p.a / 2 + 1, got = []; for (let j = 0; j < least; j++) { const v = Math.max(part.u0 + Math.min(edge, L / 2), Math.min(part.u1 - Math.min(edge, L / 2), ideal(least, j))), u = places.free(v, v); if (u !== undefined && !got.some((q) => Math.abs(q.u - u) < p.a)) got.push({ u, col: null, moved: u - v }); } return sharesOf(part, got, slope); }
  let best = [];   // of two that are as near the one farther out, so that both halves come out alike
  for (let n = Math.min(can.length, least); n >= 1 && n <= can.length; n++) {
    const left = [...can], got = []; for (let j = 0; j < n; j++) { const v = ideal(n, j); let i = 0; for (let k = 1; k < left.length; k++) { const d = Math.abs(left[k].u - v) - Math.abs(left[i].u - v); if (d < -1 || (d <= 1 && Math.abs(left[k].u - mid) > Math.abs(left[i].u - mid) + 1)) i = k; } got.push(...left.splice(i, 1)); }
    best = sharesOf(part, got, slope); if (Math.max(...best.map((q) => q.far)) <= apart + 1e-6) break;
  }
  return best;
}

/** The other roofs whose sheets this downspout goes through. */
function roofOf(g, d, roofs) {
  const a = d.pipe.a / 2, b = d.pipe.b / 2, [x, y] = wayIn(g), at = [[0, 0], [a, b], [a, -b], [-a, b], [-a, -b]].map(([i, j]) => [x * i + g.h[0] * j, y * i + g.h[1] * j, 0]);
  return roofs.find((m) => { if (g.seats.some((k) => k.startsWith(m.id + '/'))) return false; const n = cross(m.plane.u, m.plane.s), P = outlineWith(m.ring, m.rules?.over); return d.legs.some((l) => at.some((v) => { const p = add(l.a, v), q = add(l.b, v), i = dot(sub(p, m.plane.o), n), j = dot(sub(q, m.plane.o), n); if (i * j >= 0) return false; const c = sub(add(p, mul(sub(q, p), i / (i - j))), m.plane.o), r = [dot(c, m.plane.u), dot(c, m.plane.s)]; return within(P, r) && !(m.clear || []).some((H) => within(H, r)); })); })?.id ?? null;
}
const within = (P, [u, s]) => { let is = false; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if ((p[1] > s) !== (q[1] > s) && u < p[0] + (q[0] - p[0]) * (s - p[1]) / (q[1] - p[1])) is = !is; }); return is; };

// ---------------------------------------------------------------- one gutter

const plates = (own, t, label) => ({ t: own.t ?? (own.label && own.label !== label ? null : t), label: own.label || (own.t === undefined || own.t === t ? label : '') });   // a gauge is a name and not a thickness
function makeGutter(run, rec, made, X) {
  const g0 = seatOf(run, rec, made, X.covers); if (!g0) return null; const w = made.w, { d: _d, ...seat } = g0, sheet = plates(rec, made.t ?? null, w.label || ''), p0 = pipeOf(rec), own = rec.pipe || {}, pipe = { ...p0, ...plates(own, sheet.t, sheet.label), finish: own.finish || rec.finish || w.finish || '', colour: own.colour || rec.colour || w.colour || '' };
  const stock = rec.stock ?? DRAIN.stock, lap = rec.lap ?? DRAIN.lap, every = rec.every ?? DRAIN.every, apart = rec.apart ?? DRAIN.apart, legs = legsOfGutter(seat), flat = flatOfGutter(seat), [lo, hi] = spanOf(seat.uv), count = Math.max(1, Math.ceil(run.len / (rec.part ?? DRAIN.part) - 1e-6)), fall = rec.fall || 0;
  const parts = Array.from({ length: count }, (_, i) => { const u0 = lo + (hi - lo) * i / count, u1 = lo + (hi - lo) * (i + 1) / count, len = run.len / count, n = Math.ceil(len / every - 1e-6); return { u0, u1, len, n: 0, hangers: Array.from({ length: n + 1 }, (_, k) => u0 + (u1 - u0) * k / n), shut: [true, true], mitre: [0, 0], caps: 2, joint: i < count - 1 }; });
  const g = { ...run, run: run.n, ...seat, key: `g.${run.edge}.${run.n}`, rec, form: rec.form, legs, flat, ...sheet, finish: rec.finish || w.finish || '', colour: rec.colour || w.colour || '', stock, lap, fall, slope: fall ? rec.high || 'mid' : 0, way: 0, drop: 0, parts, n: 0, caps: 0, corners: 0, miss: 0, hangers: parts.reduce((s, q) => s + q.hangers.length, 0), every, joints: count - 1, more: 0, metre: trimMetre(flat, sheet.t), byHand: !!rec.downs, apart, notes: [...(run.edge === 'high' ? ['high'] : []), ...(every > HANGERS ? ['hang'] : [])], pipe, downs: [], floor: X.floor(w) };
  const W = g.edge === 'valley' ? [] : wallsBehind(g, X.covers), steel = X.steel, cols = columnsOf(g, steel); let picked;
  const tilt = (g.b[2] - g.a[2]) / (seat.uv[1] - seat.uv[0]), net = tilt + (g.slope === 'left' ? -fall / 1000 : g.slope === 'right' ? fall / 1000 : 0), way = Math.abs(net) <= (g.slope === 'mid' ? fall / 1000 : FLAT) ? 0 : net < 0 ? 'left' : 'right', places = placesOf(g, pipe, W, cols, steel), say = []; g.way = way;   // an edge that falls itself takes its gutter along
  if (rec.downs) picked = parts.map((q, i) => sharesOf(q, rec.downs.filter((d) => d.u >= lo + pipe.a / 2 - 1e-6 && d.u <= hi - pipe.a / 2 + 1e-6 && d.u >= (i ? q.u0 : -Infinity) && (d.u < q.u1 || i === count - 1)).map((d) => ({ u: d.u, up: d.up, col: places.col(d.u), moved: 0 })), way));
  else picked = parts.map((q) => choose(q, places, pipe, apart, way));
  // one that is not made carries nothing: the others have its share, and a part may be left without any. How low the gutter gets hangs on that, and how high a downspout is on how low it gets
  const fits = new Map(); let live = picked; for (;;) {
    g.downs = live.flat().map((q) => ({ ...q, legs: [1] })); if (fall) g.drop = fall / 1000 * (g.slope === 'mid' ? Math.max(0, ...live.flat().map((q) => Math.max(q.share[1] - q.u, q.u - q.share[0]))) : Math.max(...parts.map((q) => q.u1 - q.u0)));
    for (const q of live.flat()) fits.set(q.u, fitAt(g, pipe, W, cols, steel, q.u, q)); const left = live.map((l, i) => sharesOf(parts[i], l.filter((q) => !fits.get(q.u).bad), way)); if (left.flat().length === live.flat().length) break; live = left;
  }
  const all = picked.flatMap((l, i) => l.map((q) => live[i].find((v) => v.u === q.u) || { ...q, share: null, far: 0 })), ends = way ? live.flatMap((l, i) => (l.length ? [way === 'left' ? [l.at(-1).u, parts[i].u1 - l.at(-1).u] : [l[0].u, l[0].u - parts[i].u0]] : [])).filter(([, l]) => l > LAST) : [];
  const perMetre = trimMetre(roundOf(pipe), pipe.t); g.downs = all.map((q, i) => { const d = fits.get(q.u), n = i + 1, pieces = d.legs.reduce((s, l) => s + l.n, 0), metres = pieces * pipe.stock / 1000; const { W: wall, ...rest } = d, D = { key: `d.${g.edge}.${g.run}.${n}`, n, ...rest, share: q.share, far: q.far, pieces, metres, metre: perMetre, weight: perMetre === null ? null : metres * perMetre };
    if (D.bad) say.push(['down-short', {}, D.key, true]); else { const hit = hitOf(pipeBoxes(g, D), steel); if (hit) say.push(['down-hit', { part: hit.id }, D.key]); if (wall?.open.some((o) => o.top > d.foot + d.up && q.u > o.u[0] - pipe.a / 2 && q.u < o.u[1] + pipe.a / 2)) say.push(['down-door', {}, D.key, true]); const roof = roofOf(g, D, X.roofs); if (roof) say.push(['down-roof', { other: roof }, D.key]); if (parts.some((v) => v.joint && Math.abs(v.u1 - q.u) < pipe.a / 2 + GAP)) say.push(['down-joint', {}, D.key]); const at = D.elbows ? dot(sub(D.legs[0].a, g.a), g.h) : D.x, out = Math.max(g.x0 - at, at - g.x0 - g.bottom) + pipe.b / 2; if (out > 1) say.push(['down-out', { d: out }, D.key]); const low = ends.find((v) => v[0] === q.u); if (low) say.push(['down-low', { l: low[1] }, D.key, true]); }
    if (q.far > apart + 0.5) say.push(['down-far', { l: q.far, most: apart }, D.key, true]); return D; });
  const bare = live.some((l) => !l.length); if ((!rec.downs || rec.downs.length) && picked.some((l) => !l.length)) say.push(['down-none', {}, g.key]); if (!rec.downs && places.even) say.push(['down-free', {}, g.key, true]);
  // does the water fall into it, and is there steel in its way
  const inX = g.edge !== 'eave' ? null : g.sheets[0][0] - g.x0; if (inX !== null && inX <= 0) { g.miss = -inX; say.push(['gut-short', { gap: -inX, over: Math.ceil(((made.rules.over?.eave || 0) + (OVER - inX) / g.c) / 5 - 1e-6) * 5 }, g.key]); }
  if (g.edge === 'valley') { const off = g.sheets.map(([x], i) => (i ? x : -x)), far = Math.max(...off) - g.w / 2; if (far >= 0) { g.miss = far; say.push(['gut-miss', { gap: far }, g.key]); } if (off.some((v) => v < -0.5)) say.push(['gut-cover', {}, g.key]); }
  const hit = hitOf(boxesOf(g), steel); if (hit) say.push(['gut-hit', { part: hit.id }, g.key]); if (g.drop > g.depth - SPARE + 1e-6) say.push(['gut-fall', { d: g.drop }, g.key, true]); if (g.front > g.back + 1e-6) say.push(['gut-front', {}, g.key, true]);
  if (g.edge === 'valley' ? g.seats.some((k) => { const [id, e] = k.split('/'); return X.covers.get(id)?.w.trims?.some((q) => q.edge === e && q.trim !== 'none'); }) : g.edge === 'eave' && !drips(g, made)) say.push([g.edge === 'valley' ? 'gut-trim' : 'gut-drip', {}, g.key, true]);
  g.size = rec.rain ? sizeGutter({ ...sizesOf(rec), pipe, slope: made.slope ?? 0, rain: rec.rain, bare, low: ends.length > 0, miss: g.miss > 0, downs: areasOf(g, made, X) }) : null; g.say = say; g.wall = g.wall?.id ?? null; delete g.floor; return g;
}
/** Does the trim of this edge end over the gutter? Also true when there is none. */
function drips(g, made) {
  const q = (made.trims || []).find((x) => x.edge === g.edge && x.legs && Math.hypot(...sub(x.a, g.a)) + Math.hypot(...sub(x.b, g.b)) < 2 * REACHES); if (!q) return true; const S = sectionAt(q, made.shape?.depth || 0, null), [x, y] = S.at(-1), at = dot(sub(add(add(q.a, mul(q.out, x)), mul(q.normal, y)), g.a), g.h); return at > g.x0 && at < g.x0 + g.w;
}
const REACHES = 1000;
/** The roof whose water comes down a falling valley to the gutter of an eave, m² with the factor of each slope: [{ u, area }]. Where the eaves of both slopes meet it, nobody knows how much goes to which: all of it is counted in each. A valley with a gutter of its own has downspouts of its own. */
function valleysOn(g, { valleys, covers, wet }) {
  const [lo, hi] = spanOf(g.uv); return g.edge !== 'eave' ? [] : valleys.flatMap((r) => {
    if (!r.seats.some((k) => k.startsWith(g.id + '/')) || r.seats.some((k) => wet.get(k)?.form === 'box' && !(wet.get(k).downs?.length === 0))) return []; const u = uOf(g, r.a[2] < r.b[2] ? r.a : r.b); if (u < lo - REACH || u > hi + REACH) return [];
    return [{ u: Math.max(lo, Math.min(hi, u)), area: [...new Set(r.seats.map((k) => k.slice(0, k.indexOf('/'))))].reduce((sum, id) => {
      const m = covers.get(id), on = (p) => [dot(sub(p, m.plane.o), m.plane.u), dot(sub(p, m.plane.o), m.plane.s)], [p, q] = [on(r.a), on(r.b)].sort((a, b) => a[0] - b[0]), k = factorOf(m.slope ?? 0), cos = Math.abs(cross(m.plane.u, m.plane.s)[2]); if (q[0] - p[0] < 1) return sum; if (k === null) return NaN; const at = (v) => p[1] + (q[1] - p[1]) * (v - p[0]) / (q[0] - p[0]);   // what lies up the slope from it
      return sum + strip([outlineWith(m.ring, m.rules?.over)], p[0], q[0]).reduce((s, t) => s + (t.b - t.a) * (Math.max(0, t.hi[0] - Math.max(t.lo[0], at(t.a))) + Math.max(0, t.hi[1] - Math.max(t.lo[1], at(t.b)))) / 2, 0) * cos * k / 1e6;
    }, 0) }];
  });
}
/** The roof that each of them drains, seen from above: m². */
function areasOf(g, made, X) {
  const from = valleysOn(g, X), P = outlineWith(made.ring, made.rules?.over), cos = Math.abs(cross(made.plane.u, made.plane.s)[2]), area = (a, b) => (b - a < 1e-6 ? 0 : strip([P], a, b).reduce((s, t) => s + (t.b - t.a) * (t.hi[0] - t.lo[0] + t.hi[1] - t.lo[1]) / 2, 0) * cos / 1e6), k = g.len / Math.abs(g.uv[1] - g.uv[0]) / 1000;
  const live = g.downs.filter((d) => d.legs.length), mine = (u) => live.reduce((a, d) => { const off = (q) => Math.max(q.share[0] - u, u - q.share[1], 0); return !a || off(d) < off(a) ? d : a; }, null);
  return live.map((d) => { const V = from.filter((v) => mine(v.u) === d), more = (L) => L.reduce((s, v) => s + v.area, 0); return { len: d.far * k, area: area(...d.share), valley: more(V), sides: [[d.share[0], d.u], [d.u, d.share[1]]].map(([a, b], i) => [(b - a) * k, area(a, b), more(V.filter((v) => (v.u > d.u) === !!i))]) }; });
}

// ---------------------------------------------------------------- all of them

const alike = (g) => JSON.stringify([g.form, g.legs, g.w, g.back, g.lip, g.t, g.label, g.finish, g.colour, g.stock, g.lap]);
/** Both end in the plane that halves the corner. */
const mitreOf = (g, o) => { const c = 1 + dot(g.h, o.h), d = sub(g.b, g.a); return c < 0.2 ? 0 : dot(mul(d, 1 / Math.hypot(d[0], d[1])), o.h) / c * Math.sign(g.uv[1] - g.uv[0]); };
/** Where two gutters touch: in one line they go on into each other, without caps and with one lap more; round a corner there is one corner piece. */
function meetings(list) {
  const E = list.flatMap((g) => [[g, 'a', g.uv[0] < g.uv[1] ? 0 : 1], [g, 'b', g.uv[0] < g.uv[1] ? 1 : 0]].map(([q, k, end]) => ({ g: q, p: q[k], part: q.parts[end && q.parts.length - 1], end, way: wayIn(q), done: false }))), by = new Map(), cell = (p) => p.map((v) => Math.floor(v / SHEET));
  for (const e of E) {
    const c = cell(e.p); let m = null; for (let i = 0; i < 27 && !m; i++) m = (by.get([c[0] + i % 3 - 1, c[1] + Math.floor(i / 3) % 3 - 1, c[2] + Math.floor(i / 9) - 1].join()) || []).find((x) => !x.done && x.g !== e.g && Math.hypot(...sub(x.p, e.p)) < SHEET) || null;
    if (m) { const line = Math.abs(m.way[0] * e.way[0] + m.way[1] * e.way[1]) > 0.99985; if (line && alike(m.g) === alike(e.g)) { m.part.more = (m.part.more || 0) + 1; m.g.more++; } else if (!line) m.g.corners++; if (!line || alike(m.g) === alike(e.g)) { for (const [q, o] of [[m, e], [e, m]]) { q.part.caps--; q.part.shut[q.end] = false; if (!line) q.part.mitre[q.end] = mitreOf(q.g, o.g); q.done = true; } continue; } }
    const k = c.join(); (by.get(k) || by.set(k, []).get(k)).push(e);
  }
}
/** Two eaves at a falling valley: the sheets end beside its line, the gutters go on to the corner. Ends up to CORNER from where their lines cross are moved there. */
const CORNER = 250;
function cornered(runs) {
  const E = runs.flatMap((r) => [['a', 'b'], ['b', 'a']].map(([k, o]) => ({ r, k, p: r[k], d: norm(sub(r[k], r[o])) }))), to = new Map();
  E.forEach((A, i) => { for (let j = i + 1; j < E.length; j++) {
    const B = E[j], v = sub(B.p, A.p); if (A.r === B.r || Math.abs(v[0]) > 2 * CORNER || Math.abs(v[1]) > 2 * CORNER || Math.abs(v[2]) > SHEET || Math.hypot(...v) < 1) continue; const c = A.d[0] * B.d[1] - A.d[1] * B.d[0]; if (Math.abs(c) < 0.1) continue;
    const s = (v[0] * B.d[1] - v[1] * B.d[0]) / c, t = (v[0] * A.d[1] - v[1] * A.d[0]) / c; if (Math.min(s, t) < -1 || Math.max(s, t) > CORNER) continue; for (const [e, l] of [[A, s], [B, t]]) to.set(e.r, { ...to.get(e.r), [e.k]: add(e.p, mul(e.d, l)) });
  } });
  return runs.map((r) => { const q = to.get(r); if (!q) return r; const n = { ...r, ...q }; n.len = Math.hypot(...sub(n.b, n.a)); return n; });
}
const sizeOf = (r, rec) => { const s = rec.stock ?? DRAIN.stock; return r.len / (s - (rec.lap ?? DRAIN.lap)) + r.len / (rec.every ?? DRAIN.every) + r.len / (rec.part ?? DRAIN.part) + r.len / (rec.apart ?? DRAIN.apart); };

const surroundings = (out, state, built) => { const gens = new Map((state.gens || []).map((q) => [q.id, q])); const { by, runs } = guttersNow(out); return { covers: out, steel: steelOf(state, built), wet: by, roofs: [...out.values()].filter((m) => m.kind === 'roof' && !m.lost && m.plane), valleys: runs.filter((r) => r.use === 'valley' && !levelValley(r)), floor: (w) => { const q = w.on?.gen && gens.get(w.on.gen); if (!q) return null; const feet = [...out.values()].filter((m) => m.kind === 'wall' && !m.lost && m.w.on?.gen === q.id).flatMap((m) => m.ring.map((p) => pointAt(m.plane, p)[2])); return feet.length ? Math.min(...feet) : q.rec.on || q.rec.level ? null : q.rec.origin?.[2] ?? null; } }; };   // the base of its building; of one on a level or on other steel the foot of its column says it
export function guttersMade(out, state, built) {
  if (![...out.values()].some((m) => m.w.drains?.length)) return out;   // most jobs: nothing is looked at
  const { by, runs, seats, over, full } = guttersNow(out), X = surroundings(out, state, built), list = [], said = new Map(), say = (id, why, key, vars = {}, note = false) => (said.get(id) || said.set(id, []).get(id)).push({ why, vars, key, ...(note ? { note: true } : {}) }), told = new Set(); let sum = 0;
  for (const r of cornered(runs.filter((q) => q.on && ['eave', 'valley', 'high'].includes(q.edge)))) {
    const rec = by.get(r.id + '/' + r.edge), made = out.get(r.id), k = r.id + '/' + r.edge; if ((sum += sizeOf(r, rec)) > MOST) { if (!told.has(k)) say(r.id, 'gut-many', `g.${r.edge}.1`); told.add(k); continue; }
    const g = makeGutter(r, rec, made, X); if (g) list.push(g); else say(r.id, 'gut-side', `g.${r.edge}.${r.n}`);
  }
  meetings(list); const mine = new Map();
  for (const g of list) { for (const p of g.parts) { p.n = piecesOf(p.len + (p.more || 0) * g.lap, g); delete p.more; } g.n = g.parts.reduce((s, p) => s + p.n, 0); g.caps = g.parts.reduce((s, p) => s + p.caps, 0); g.metres = g.n * g.stock / 1000; g.weight = g.metre === null ? null : g.metres * g.metre; for (const [why, vars, key, note] of g.say) say(g.id, why, key, vars, note); delete g.say; (mine.get(g.id) || mine.set(g.id, []).get(g.id)).push(g); }
  for (const m of out.values()) for (const rec of m.w.drains || []) {
    if (!FORMS.includes(rec.form) || m.lost) continue; const k = m.id + '/' + rec.edge, key = `g.${rec.edge}.1`, here = seats.get(k), got = (mine.get(m.id) || []).filter((g) => g.edge === rec.edge); if (full.has(m.id)) { say(m.id, 'gut-many', key); continue; }
    if (!here) { if (over.has(m.id)) say(m.id, 'gut-twice', key, { other: over.get(m.id) }); else if (seats.has(m.id + '/wall.' + rec.edge)) say(m.id, 'gut-wall', key, {}, true); else say(m.id, 'gut-gone', key); continue; }
    const r = here.find((q) => q.twice.includes(k)); if (r) say(m.id, 'gut-twice', key, { other: r.id });
    // one that lies on no run of its edge is said once, and kept
    if (got.length && rec.downs) { const g = got[0], a = (rec.pipe?.a ?? DRAIN.pipe.a) / 2, off = rec.downs.filter((d) => !got.some((q) => { const [lo, hi] = spanOf(q.uv); return d.u >= lo + a - 1e-6 && d.u <= hi - a + 1e-6; })); for (const d of off) { const n = g.downs.length + 1, pipe = g.downs[0]?.pipe || pipeOf(rec); g.downs.push({ key: `d.${g.edge}.${g.run}.${n}`, n, u: d.u, x: null, col: null, moved: 0, H: 0, up: d.up ?? pipe.up, foot: null, pipe, bad: 'down-off', legs: [], elbows: 0, shoe: 0, clips: [], share: null, far: 0, pieces: 0, metres: 0, metre: null, weight: 0 }); say(m.id, 'down-off', g.downs.at(-1).key); } }
  }
  for (const [id, m] of out) out.set(id, { ...m, gutters: mine.get(id) || [], ...(said.has(id) ? { problems: [...m.problems, ...said.get(id)] } : {}) });   // another object, as for the trims: what the cache keeps of the sheets stays as it is
  return out;
}

const NOW = new WeakMap();
export function guttersNow(covers) { let q = NOW.get(covers); if (!q) { const { by, has } = hasIn(covers); NOW.set(covers, q = { ...edgesOf(covers, has), by }); } return q; }

// ---------------------------------------------------------------- proposals

export function proposeDrains(covers, ids = [...covers.keys()], form = 'box') {
  const { by, runs } = guttersNow(covers), want = new Set(ids), next = new Map();
  for (const r of runs) {
    if (r.use !== 'eave' && !(r.use === 'valley' && levelValley(r))) continue; if (r.seats.some((k) => by.has(k))) continue; const at = r.seats.find((k) => want.has(k.split('/')[0])); if (!at) continue; const [id, edge] = [at.slice(0, at.indexOf('/')), at.slice(at.indexOf('/') + 1)], l = next.get(id) || [...(covers.get(id).w.drains || [])];
    if (!l.some((q) => q.edge === edge)) l.push({ edge, form: edge === 'valley' ? 'box' : form }); next.set(id, l);
  }
  return next;
}
export function sheetsBack(covers, id, edge = 'valley') {
  const out = new Map(), { by, seats } = guttersNow(covers); for (const r of seats.get(id + '/' + edge) || []) {
    const rec = r.seats.map((k) => by.get(k)).find((q) => q && q.form !== 'none') || { edge, form: 'box' }, { w } = sizesOf(rec);
    for (const e of r.ends) { const m = covers.get(e.id), n = cross(m.plane.u, m.plane.s), to = Math.max(0, w / 2 - Math.min(SHEET, w / 4)) / Math.abs(n[2]), was = m.w.over?.[e.side] || 0, v = Math.ceil(was + e.gap - to - 1e-6), had = out.get(e.id)?.over[e.side]; if (v !== was && v >= RANGE.over[0] && v <= RANGE.over[1]) out.set(e.id, { over: { ...out.get(e.id)?.over, [e.side]: Math.min(v, had ?? v) } }); }
  }
  return out;
}
export function moreDowns(covers, state, built, id, edge) {
  const made = covers.get(id), list = (made?.gutters || []).filter((g) => g.edge === edge), rec = list[0]?.rec; if (!rec?.rain || rec.downs || list.some((g) => g.size?.closed) || list.every((g) => g.size?.ok)) return null;
  const X = surroundings(covers, state, built), longest = Math.max(...list.map((g) => g.parts[0].len)), now = Math.max(...list.flatMap((g) => g.downs.map((d) => d.far))); let had = null;
  for (let n = 1; n <= DRAIN.most; n++) {   // from few to many; what gives the same places as the one before is not looked at twice
    const apart = Math.floor(longest / n); if (apart < 1000) return null; if (apart >= now) continue; const G = list.map((g) => makeGutter(g, { ...rec, apart }, made, X)), at = JSON.stringify(G.map((g) => g.downs.map((d) => d.u))); if (at === had) continue; had = at; if (G.every((g) => g.size.ok)) return { apart };
  }
  return null;
}
