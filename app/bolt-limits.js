/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-limits.js — bolt spacing and edge distances on the finished parts, to AISC 360-22 or EN 1993-1-8. No DOM. Millimeters.
 *
 *   boltLimits(state, built) → [{ ref, text }]   problems for build.js: every bolt held to AISC (bolt-code.js); of those held to EN, the ones
 *     no connection made (a stair's, a loose bolt), for a connection's generator gives the EN 1993-1-8 warnings of its own
 *   edgeMore(d, hole, slot) → C2 of Table J3.5 / J3.5M
 *   boltedHoles(built, wanted) → every hole with the bolt that goes through it
 *   freeEdges(part, face) → [[a, b]]     the free edges a hole on that face can be near, in the hole's own x, y
 *   farApart(problem) → it says that two bolts of a row are farther apart than J3.6(a) lets them
 *   onlyPreferred(problem) → it says what the Specification's User Note prefers (3 d), not what it asks for
 *   holeFault(part, h) → null | 'off' (its middle is not on the steel) | 'cut' (an edge cuts it) | 'round' (it runs into a fillet, a flange or the round corner of a tube)
 *
 * Every hole a bolt goes through is looked at where it is in the finished part, whichever connection, stair or loose bolt it belongs to:
 *   J3.4  centers of two holes at least 2 2/3 d apart, 3 d preferred (User Note); at least d of steel between two holes or slots
 *   J3.5  center to an edge in any direction: Table J3.4 or J3.4M for a standard hole, plus C2 of Table J3.5 or J3.5M for an oversized one
 *         or a slot that runs toward that edge. Table note [a] lets the engineer go lower when J3.11 and J4 are satisfied, but under one
 *         diameter only by approval: that is said apart
 *   J3.6  of a plate, an angle, a tee's stem or a flange: the nearest edge at most 12 t and 6 in. (150 mm) from the bolt nearest to it (a bolt inside
 *         a group, with others between it and the edge, is not told); the bolts of one row between plates,
 *         or a plate and a shape, that both hold, at most 24 t of the thinner part and 12 in. (300 mm) apart, (a), painted or not exposed. (b), bare
 *         weathering steel, is not looked at: the model does not say what is painted
 * To EN 1993-1-8 Table 3.3 only the smallest distances: 1.2 d0 to an edge (1.5 d0 from a slot's axis and the middles of its round ends) and
 * 2.2 d0 between centers, its smaller spacing, since the model does not say which way the bolts are loaded (2.4 d0 across the load).
 * A diameter the metric table has no row for takes the next larger one's value; an inch bolt is one within 0.06 mm of a sixteenth in the table.
 * Anchor rods are held to J3.4 and J3.5 only; plate washers to nothing. Parts that are only bolted on (angles, web plates, fillers: `loose`) are looked at as the rest. The heel of an angle, a bend of a cold-formed shape, the back of a channel's web and the faces of
 * flanges and tube walls are not edges.
 */
import { t } from './i18n.js';
import { seismicOf } from './conn-seismic.js';
import { cellKey } from './cells.js';
import { add, mul, sub, dot, toWorld, endX } from './geom.js';
import { holeSpot, isBent, missesSteel } from './profiles.js';
import { straight } from './curve.js';
import { formed } from './bend.js';
import { elevationOutline } from './end-cut.js';
import { tessellate, rectOutline, inPolygon } from './plate.js';
import { pastCope } from './cope.js';
import { slotsOf, edgesOnFace, inSlot } from './part-cuts.js';   // slots in tubes
import { slotEnds, slotDir } from './slot.js';
import { boltCode, connCode, minEdge, inch } from './bolt-code.js';
export { boltCode, underCode, enMin } from './bolt-code.js';   // where version 0.17 has them
export const minEdgeAISC = (d) => minEdge(d).min;   // its name there

const IN = 25.4, TOL = 0.05;   // half a millimeter for the 3 d that is only preferred
/** AISC 360-22 Table J3.3, inches: diameter in sixteenths → standard hole, short slot's and long slot's length; from 1 1/8 in.: d + 1/8, d + 3/8, 2.5 d. */
const J33 = { 8: [9 / 16, 11 / 16, 5 / 4], 10: [11 / 16, 7 / 8, 25 / 16], 12: [13 / 16, 1, 15 / 8], 14: [15 / 16, 9 / 8, 35 / 16], 16: [9 / 8, 21 / 16, 5 / 2] };
/** AISC 360-22 Table J3.3M, mm: [diameter, standard hole, short slot's length, long slot's length]; from M36: d + 3, d + 10, 2.5 d. */
const J33M = [[12, 14, 18, 30], [16, 18, 22, 40], [20, 22, 26, 50], [22, 24, 30, 55], [24, 27, 32, 60], [27, 30, 37, 67], [30, 33, 40, 75]];

/** The holes a bolt can have: { std, short, long } (diameter, and slots' overall lengths). */
function holesFor(d) {
  const n = inch(d);
  if (n) return J33[n] ? { std: J33[n][0] * IN, short: J33[n][1] * IN, long: J33[n][2] * IN } : { std: d + IN / 8, short: d + 3 * IN / 8, long: 2.5 * d };
  const row = J33M.find(([m]) => Math.abs(d - m) < TOL);
  return row ? { std: row[1], short: row[2], long: row[3] } : d >= 36 - TOL ? { std: d + 3, short: d + 10, long: 2.5 * d } : { std: d + (d < 24 ? 2 : 3), short: d + (d < 22 ? 6 : 8), long: 2.5 * d };   // a size with no row: the clearances of the rows beside it
}
/** What Table J3.5 / J3.5M adds to the edge distance: { round: for an oversized hole, slot: for a slot that runs toward the edge }. */
export function edgeMore(d, hole, slot = 0) {
  const n = inch(d), H = holesFor(d), over = hole > H.std + 0.3;
  const small = n ? n <= 14 : d <= 22 + TOL, mid = n ? n === 16 : d <= 24 + TOL;
  const round = !over ? 0 : n ? (small ? IN / 16 : IN / 8) : small ? 2 : 3;
  if (!(slot > 0)) return { round, slot: 0 };
  const L = slot + hole;
  if (L <= H.short + 0.3) return { round, slot: n ? (small || mid ? IN / 8 : 3 * IN / 16) : small || mid ? 3 : 5 };
  return { round, slot: Math.max(0, 0.75 * d - Math.max(0, H.long - L) / 2) };
}

const PREFERRED = new WeakSet();
/** Is this problem of boltLimits only what a User Note prefers, and not a limit? */
export const onlyPreferred = (p) => PREFERRED.has(p);
const FAR = new WeakSet();
/** Is it that two bolts of a row are far apart (J3.6(a))? An end plate's groups at the two flanges are, and its strength check says so in its own way. */
export const farApart = (p) => FAR.has(p);
const EDGES = new WeakMap(), SPOTS = new WeakMap(), NEAR = new WeakMap();   // a part build() keeps from one edit to the next keeps its edges, where its holes are in the model and how near each is to an edge
export function freeEdges(part, face) {
  if (!EDGES.has(part)) EDGES.set(part, {});
  const had = EDGES.get(part);
  return had[face] || (had[face] = [...edgesOf(straight(part), face), ...slotEdges(part, face)]);
}
/** The edges of a tube's slots on that face; one in one wall only says which (`wall`). */
const slotEdges = (part, face) => (slotsOf(part).length ? edgesOnFace(part, face).map(([e, wall]) => (wall ? Object.assign(e, { wall }) : e)) : []);
/** The edges a hole is measured to: not those in the other wall. */
const edgesFor = (edges, h) => (h.wall && edges.some((g) => g.wall) ? edges.filter((g) => !g.wall || g.wall === h.wall) : edges);
function edgesOf(p, face) {
  const k = p.profile, h2 = k.depth / 2, ring = (l) => l.map((q, i) => [q, l[(i + 1) % l.length]]);
  if (k.kind === 'PL') {
    const o = p.outline || (p.endCuts ? { pts: elevationOutline(p, k.b, true).loop } : rectOutline(p.length, k.b));
    return [o.pts, ...(o.inner || [])].flatMap((l) => ring(tessellate(l, 3)));
  }
  const flat = (v) => ([a, b]) => Math.abs(a[1] - v) < 1e-3 && Math.abs(b[1] - v) < 1e-3;
  if (face === 'web') return ring(tessellate(elevationOutline(p).loop, 3)).filter((e) => (k.kind === 'T' || !flat(-h2)(e)) && (k.kind === 'L' || !flat(h2)(e)));   // an angle's leg ends in its toe and a tee's stem in its tip; other webs in a flange
  const w2 = k.width / 2, v = face === 'top' ? h2 : -h2, tf = k.kind === 'RHS' ? k.t : k.tf || 0;
  const end = (e, u) => pastCope((p.cuts || []).find((c) => c.kind === 'cope' && c.end === e && c.side === face), p.length, endX(p, e, u, v), tf);
  const a = [[end('start', -w2), -w2], [end('start', w2), w2]], b = [[end('end', -w2), -w2], [end('end', w2), w2]];
  const out = [a, b];
  // the sides that end in a free edge: +u, and -u. A flange with a lip has none there: its bend goes on
  if (['I', 'C', 'L', 'T'].includes(k.kind) || (isBent(k) && !k.c && (k.kind === 'LC' || face === 'bottom'))) out.push([a[1], b[1]]);
  if (k.kind === 'I' || k.kind === 'T' || (k.kind === 'Z' && !k.c && face === 'top')) out.push([a[0], b[0]]);
  return out;
}
/** Is a hole's center past the edge of the part: beside a plate, in a cutout, over a flange's side, past the end? */
function offSteel(part, face, h) {
  const p = straight(part), k = p.profile;
  if (k.kind === 'PL' && p.outline) return !inPolygon([h.x, h.y], tessellate(p.outline.pts, 3)) || (p.outline.inner || []).some((l) => inPolygon([h.x, h.y], tessellate(l, 3)));
  if (missesSteel(k, h)) return true;
  if (slotsOf(p).length && inSlot(p, h.x, face === 'web' ? (h.wall || 1) * k.width / 2.02 : holeSpot(k, h).u, face === 'web' ? h.y : (face === 'top' ? 1 : -1) * k.depth / 2.02)) return true;
  const s = holeSpot(k, h), half = face === 'web' ? k.depth / 2 : k.kind === 'PL' ? k.b / 2 : k.width / 2;
  return Math.abs(h.y) > half || h.x < endX(p, 'start', s.u, s.v) || h.x > endX(p, 'end', s.u, s.v);
}
/** Is a hole whole, with flat steel all round it? */
export function holeFault(part, hole) {
  const h = part.curve ? { ...hole, x: straight(part).holes[part.holes.indexOf(hole)].x } : hole, { face } = h, k = part.profile, r = h.d / 2;
  if (offSteel(part, face, h)) return 'off';
  const at = slotEnds(h), y = at.map((q) => Math.abs(q[1])), hi = Math.max(...y) + r, lo = Math.min(...y) - r;
  if (edgesFor(freeEdges(part, face), h).some((g) => at.some((c) => toEdge(c, g).e < r - TOL))) return 'cut';
  if (face === 'web' && (k.kind === 'I' || k.kind === 'C') && hi > k.depth / 2 - (k.tf || 0) - (k.r || 0) + TOL) return 'round';
  if (face !== 'web' && k.kind === 'I' && (lo < k.tw / 2 + (k.r || 0) - TOL || at[0][1] * at[1][1] < 0)) return 'round';
  if (k.kind === 'RHS' && hi > (face === 'web' ? k.depth : k.width) / 2 - 2 * k.t + TOL) return 'round';
  return null;
}
/** How far point q is from the edge a → b, and the way there. */
function toEdge(q, [a, b]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, s = l2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0;
  const x = a[0] + s * dx - q[0], y = a[1] + s * dy - q[1];
  return { e: Math.hypot(x, y), to: [x, y], n: l2 > 0 ? [-dy / Math.sqrt(l2), dx / Math.sqrt(l2)] : [1, 0] };
}
/** The clear distance between two holes or slots, edge to edge. */
function between(a, b) {
  const A = slotEnds(a), B = slotEnds(b);
  return Math.min(toEdge(A[0], B).e, toEdge(A[1], B).e, toEdge(B[0], A).e, toEdge(B[1], A).e) - (a.d + b.d) / 2;
}

/** The id of a connection's filler or pack; a splice's too: ft, fb, w1 or w2 and the side it is on. */
export const FILL = /\.(?:fill|shim|pack|(?:f[tb]|w[12])[ab]$)/i;
const CELL = 100, REACH = 30;   // a bolt is looked for within REACH of its line: more than any clearance, less than two bolts' spacing would confuse
const r1 = (v) => String(Math.round(v * 10) / 10 + 0);

/** Where a part's holes are in the model: [{ h, at, axis (the way it is drilled), steel, cell }]. */
function spotsOf(part) {
  const had = SPOTS.get(part); if (had && had.length === part.holes.length && had.every((q, i) => q.h === part.holes[i])) return had;
  const f = part.frame, out = part.holes.map((h) => {
    const s = holeSpot(part.profile, h), [bv, bx] = part.bends ? formed(part.bends, s.v, h.x) : [s.v, h.x], at = toWorld(f, bx, s.u, bv, part.voff);
    return { h, at, axis: s.axis === 'u' ? f.u : part.bends ? null : f.v, steel: s.steel, cell: cellKey(Math.floor(at[0] / CELL), Math.floor(at[1] / CELL), Math.floor(at[2] / CELL)) };
  });
  SPOTS.set(part, out); return out;
}
/** The bolts that go through each hole: [{ part, h, bolt, along (how far along the bolt, from its head), t }]. */
export function boltedHoles(built, wanted) {
  const cells = new Map(), bolts = built.bolts, NONE = [];
  bolts.forEach((b, i) => {
    if (!wanted(b)) return;
    const tip = add(b.head, mul(b.axis, b.length)), lo = [0, 1, 2].map((k) => Math.floor((Math.min(b.head[k], tip[k]) - REACH) / CELL)), hi = [0, 1, 2].map((k) => Math.floor((Math.max(b.head[k], tip[k]) + REACH) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = cellKey(x, y, z), l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); }
  });
  const out = [];
  if (!cells.size) return out;
  for (const part of built.parts) {
    if (!part.holes.length || part.washer || (part.bought && !((part.type === 'plate' || part.type === 'angle') && built.byId?.get(part.within)?.joist))) continue;   // a plate washer (conn-slots.js) is not one of the plies; a forged clevis (conn-tierod.js) is its maker's to size; a clip or a seat angle on a bought joist is a ply
    for (const { h, at, axis, steel, cell } of spotsOf(part)) {
      let best = null, off = Infinity, deep = 0;
      for (const i of cells.get(cell) || NONE) {
        const b = bolts[i], d = sub(at, b.head), along = dot(d, b.axis);
        if (along < -REACH || along > b.length + REACH || Math.abs(dot(b.axis, axis || b.axis)) < 0.7) continue;
        const o = Math.hypot(...sub(d, mul(b.axis, along)));
        if (o < off && o <= (h.d + (h.slot?.run || 0)) / 2 + 0.5) { off = o; best = b; deep = along; }
      }
      if (best && !(part.loose && best.kind === 'ANCHORBOLT')) out.push({ part, h, at, bolt: best, along: deep, t: h.face === 'web' && part.profile.kind === 'RHS' ? part.profile.t : part.profile.kind === 'CHS' ? part.profile.t : steel });
    }
  }
  return out;
}

/** How near a hole is to the edges of its part, for a bolt d: near, beside (that edge), bad (the edge it falls most short of: { e, min, c2 }) or null. */
function toEdges(part, h, d, base, edges) {
  const more = edgeMore(d, h.d, h.slot?.run || 0), dir = h.slot ? slotDir(h) : null, off = offSteel(part, h.face, h);
  let near = Infinity, beside = null, bad = null;
  for (const g of edgesFor(edges, h)) {
    const { e: gap, to, n } = toEdge([h.x, h.y], g), e = off ? 0 : gap, way = gap > 1e-6 ? [to[0] / gap, to[1] / gap] : n;
    if (e < near) { near = e; beside = g; }
    const slotted = dir && Math.abs(dir[0] * way[0] + dir[1] * way[1]) > Math.SQRT1_2 ? more.slot : 0, c2 = Math.max(more.round, slotted), min = base.min + c2;
    if (e < min - TOL && (!bad || min - e > bad.min - bad.e)) bad = { e, min, c2 };
  }
  return { near, beside, bad };
}

/** Five bolts or more on one circle, as in a round flange: their row goes round it, and two that face each other are not neighbors. In order, the first one again at the end; or null. */
function circled(group) {
  const n = group.length; if (n < 5) return null; const x = group.reduce((a, q) => a + q.h.x, 0) / n, y = group.reduce((a, q) => a + q.h.y, 0) / n, r = group.map((q) => Math.hypot(q.h.x - x, q.h.y - y)); if (Math.max(...r) - Math.min(...r) > 0.5) return null;
  const l = [...group].sort((a, b) => Math.atan2(a.h.y - y, a.h.x - x) - Math.atan2(b.h.y - y, b.h.x - x)); return [...l, l[0]];
}

export function boltLimits(state, built) {
  const conns = new Map((state.connections || []).map((c) => [c.id, c])), codes = new Map();
  const codeOf = (b) => { if (!b.conn) return boltCode(state, b.grade); if (!codes.has(b.conn)) codes.set(b.conn, connCode(state, conns.get(b.conn))); return codes.get(b.conn); };
  const all = boltedHoles(built, (b) => !b.conn || codeOf(b) === 'aisc' || !!conns.get(b.conn)?.extra?.own), holes = all.filter((q) => codeOf(q.bolt) === 'aisc');
  const worst = new Map();   // one line for each kind, connection and part: the worst of its places
  const named = new Set(state.connections.filter((c) => c.type === 'endplate' && seismicOf(c)).map((c) => c.id));   // their rows are held to AISC 358-22 Table 6.1, which spaces them round the beam's flanges
  const say = (by, kind, x, key, fills) => {
    const ref = by.bolt.conn || by.part.member || by.bolt.stair || by.part.conn || null, k = [kind, ref, by.part.role || by.part.id].join('|'), had = worst.get(k);
    if (!had || x > had.x + 1e-9) worst.set(k, { x, ref, key, fills: { part: by.part.role || by.part.name || by.part.id, ...fills } });
  };
  const columnGap = (c, a, b) => { const p = c?.type === 'capplate' && a * b < 0 && built.parts.find((q) => q.id === c.column)?.profile; return p ? Math.max(p.depth, p.width) + 2 * (c.params.weld + 1.25 * c.params.boltD + 5) + 12 : 0; };   // a cap plate's two groups have the column between them: as far apart as that needs
  const byFace = (list) => {   // the holes come part by part
    const out = []; let part = null, own = [];
    for (const q of list) { if (q.part !== part) { part = q.part; own = []; } const l = own.find((x) => x[0].h.face === q.h.face); if (l) l.push(q); else { const x = [q]; own.push(x); out.push(x); } }
    return out;
  };
  // a rolled part is measured as it is cut, along its center line
  const placed = (part, h) => (part.curve ? { ...h, x: straight(part).holes[part.holes.indexOf(h)].x } : h);
  if (holes.length < all.length) for (const list of byFace(all.filter((q) => codeOf(q.bolt) === 'en'))) {
    const { part, h: { face } } = list[0], edges = freeEdges(part, face), hs = list.map((q) => ({ q, h: placed(part, q.h) }));
    hs.forEach(({ q, h }, i) => {
      const k = h.slot ? 1.5 : 1.2, min = k * h.d, e = offSteel(part, face, h) ? 0 : Math.min(Infinity, ...edgesFor(edges, h).flatMap((g) => slotEnds(h).map((c) => toEdge(c, g).e)));
      if (e < min - TOL) say(q, 'edge', min - e, 'conn.warn.en-edge', { e: r1(e), k: String(k), min: r1(min) });
      for (const o of hs.slice(i + 1)) {
        if ((h.wall && o.h.wall && h.wall !== o.h.wall) || o.q.bolt === q.bolt) continue;
        const s = Math.hypot(h.x - o.h.x, h.y - o.h.y), least = 2.2 * Math.max(h.d, o.h.d);
        if (s < least - TOL) say(q, 'space', least - s, 'conn.warn.en-space', { s: r1(s), min: r1(least) });
      }
    });
  }
  const thin = new Map();   // the thinnest part each bolt goes through, and which parts (their ids, one for each hole)
  const ends = new Map(), filler = (q) => { const e = ends.get(q.bolt); return (q.part.loose || (q.part.conn && FILL.test(q.part.id))) && q.part.profile.kind === 'PL' && q.along > e[0] + 0.1 && q.along < e[1] - 0.1; };   // a plate put between what a bolt joins is not one of the parts J3.6 holds together
  for (const q of holes) { const e = ends.get(q.bolt); if (!e) ends.set(q.bolt, [q.along, q.along]); else { e[0] = Math.min(e[0], q.along); e[1] = Math.max(e[1], q.along); } }
  for (const q of holes) if (!filler(q)) { const had = thin.get(q.bolt) || { t: Infinity, in: [] }; had.t = Math.min(had.t, q.t); had.in.push(q.part.id); thin.set(q.bolt, had); }
  const faces = byFace(holes);

  for (const list of faces) {
    const { part, h: { face } } = list[0], edges = freeEdges(part, face);
    const hs = list.map((q) => ({ q, h: placed(part, q.h), d: q.bolt.d, rod: q.bolt.kind === 'ANCHORBOLT' })).sort((a, b) => a.h.x - b.h.x || a.h.y - b.h.y);
    for (const { q, h, d, rod } of hs) {   // J3.5 and J3.6: to the edges
      const base = minEdge(d); let kept = NEAR.get(q.h);
      if (!kept || kept.part !== part || kept.d !== d) NEAR.set(q.h, kept = { part, d, ...toEdges(part, h, d, base, edges) });
      const { near, beside, bad } = kept;
      if (bad && bad.e < d - TOL) say(q, 'edge', 1e4 + bad.min - bad.e, 'conn.warn.aisc-edge-d', { e: r1(bad.e), d: r1(d), min: r1(bad.min), table: base.table });
      else if (bad) say(q, 'edge', bad.min - bad.e, bad.c2 ? 'conn.warn.aisc-edge-c2' : 'conn.warn.aisc-edge', { e: r1(bad.e), min: r1(bad.min), table: base.table, ...(bad.c2 ? { more: r1(bad.c2), table2: base.table.replace('J3.4', 'J3.5') } : {}) });
      const flat = part.profile.kind === 'PL' || part.profile.kind === 'L' || part.profile.kind === 'T' || (face !== 'web' && (part.profile.kind === 'I' || part.profile.kind === 'C')), cap = base.table === 'J3.4' ? 6 * IN : 150, max = Math.min(12 * q.t, cap);
      if (!rod && flat && !filler(q) && beside && near > max + TOL && !hs.some((x) => x.h !== h && toEdge([x.h.x, x.h.y], beside).e < near - 1)) say(q, 'edge-max', near / max, 'conn.warn.aisc-edge-max', { e: r1(near), max: r1(max), t: r1(q.t), cap: r1(cap) });
    }
    const dMax = Math.max(...hs.map((x) => x.d)), reach = Math.max(0, ...hs.map((x) => x.h.slot?.run || 0)) + 3 * dMax;
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length && hs[j].h.x - hs[i].h.x <= reach; j++) {   // J3.4: between two holes
      const a = hs[i], b = hs[j], s = Math.hypot(a.h.x - b.h.x, a.h.y - b.h.y), d = Math.max(a.d, b.d);
      if ((a.h.wall && b.h.wall && a.h.wall !== b.h.wall) || a.q.bolt === b.q.bolt) continue;
      const min = 8 * d / 3, clear = between(a.h, b.h);
      if (s < min - TOL) say(a.q, 'space', 1e4 + min - s, 'conn.warn.aisc-space', { s: r1(s), min: r1(min) });
      else if (clear < d - TOL) say(a.q, 'space', 1e3 + d - clear, 'conn.warn.aisc-clear', { s: r1(clear), min: r1(d) });
      else if (s < 3 * d - 0.5) say(a.q, 'space', 3 * d - s, 'conn.warn.aisc-space3', { s: r1(s), min: r1(3 * d) });
    }
    if (part.profile.kind !== 'PL' || filler(list[0])) continue;   // J3.6 (a): along a row, a plate on a plate or on a shape
    const rows = new Map();
    for (const x of hs) if (!x.rod && thin.get(x.q.bolt).in.some((id, i, l) => id !== l[0])) { const k = x.q.bolt.conn || x.q.bolt.stair || ''; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(x); }
    for (const [by, group] of rows) {
      if (named.has(by)) continue;
      const lines = (across, along) => { const m = new Map(); for (const x of group) { const k = Math.round(x.h[across]); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m.values()].map((l) => l.sort((a, b) => a.h[along] - b.h[along])); };
      const xs = lines('y', 'x'), ys = lines('x', 'y'), most = (l) => Math.max(...l.map((q) => q.length)), long = most(xs) >= most(ys) ? 'x' : 'y';   // the row runs the way it has more bolts
      const ring = circled(group); for (const l of ring ? [ring] : long === 'x' ? xs : ys) for (let i = 1; i < l.length; i++) {
        const A = thin.get(l[i - 1].q.bolt).in; if (!thin.get(l[i].q.bolt).in.some((id) => id !== part.id && A.includes(id))) continue;   // the same two parts: a stringer's bolts from one tread to the next hold nothing together
        const s = ring ? Math.hypot(l[i].h.x - l[i - 1].h.x, l[i].h.y - l[i - 1].h.y) : l[i].h[long] - l[i - 1].h[long], th = Math.min(thin.get(l[i].q.bolt).t, thin.get(l[i - 1].q.bolt).t), cap = minEdge(l[i].d).table === 'J3.4' ? 12 * IN : 300, max = Math.min(24 * th, cap);
        if (s <= columnGap(conns.get(by), l[i - 1].h.x - part.length / 2, l[i].h.x - part.length / 2)) continue;
        if (s > max + TOL) say(l[i].q, 'space-max', s / max, 'conn.warn.aisc-space-max', { s: r1(s), max: r1(max), t: r1(th), cap: r1(cap) });
      }
    }
  }
  return [...worst.values()].map((w) => { const p = { ref: w.ref, text: t(w.key, w.fills) }; if (w.key === 'conn.warn.aisc-space3') PREFERRED.add(p); if (w.key === 'conn.warn.aisc-space-max') FAR.add(p); return p; });
}
