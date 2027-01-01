/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; the app words them */
/**
 * cover/stops.js — the edges of a slab on steel deck and the pour stops on them, as made: how far the slab goes past the steel, the gauge, the pieces, the welds. Worked out again every time, as the trims are; only the record (stop-rec.js) is kept. No DOM. Millimetres, kg, degrees.
 *
 *   stopEdges(state, built, made) → [{ key: 'c1' | 'h0.2', edge, hole?: { n, side, x, y, w, h }, a: [u, s], b: [u, s], len, d, in, rec, runs: [{ u0, u1, over: [least, most] | null, ids, bear, why?: 'beam' }], beside, turn0, turn1 }]
 *     every line of the slab under which the deck `made` is, and the sides of its openings; of the slab, and not of the deck: one drawn back from the edge has its stop at the edge of the concrete
 *       d, in    along the line and into the concrete, in the plane of the deck        rec    what was said of it, null: nothing
 *       over     from the edge of the flange to the edge of the slab; less than 0: the slab ends on the flange. Two when the beam is not parallel        ids   the beams        bear   how much flange there is under the slab, at the least
 *       beside   is another slab against some of it: that part is in no run        turn0, turn1   how far the edge turns at its ends: 90 an outer corner, −90 an inner one
 *   stopsMade(out, state, built) → out      a step of coversMade (cover-build.js). made.stops, absent when there is none:
 *     [{ key: 't.c1.0', edge, hole?, run, rec, kind: 'sheet' | 'plate', gauge, typed, table, t, why?, over, leg, lip, high, legs, flat, finish, stock, len, n, metres, metre, weight, weld: { n, len, every, total, size }, miter: [a, b], ends: ['out' | 'in' | 'on' | 'free', …], ids, beams, a, b, in }]
 *       gauge    null: by an engineer, and then t, metre and weight are too; why: 'thin' 'thick' 'empty' 'light' 'beam' of stop-table.js        table   what the table says, beside a typed one
 *       legs     [[length, angle]] (legs.js) from inside: on the flange and out, up the whole slab, and the lip, which goes back into the concrete and down. null while nobody knows the overhang        flat   of sharp corners, as of a trim
 *       n        pieces of `stock`, butted; each stretch counted alone        metres, weight   bought        miter   degrees off square at each end, of the leg and the lip; 0 at an inner corner, where nothing overlaps
 *       weld     n and total are 0 where no beam is under it: there is nothing to weld it to
 *       a, b, in    in the model: the lower edge of the concrete, and into it        ids   the members of a plate edge: those have no pieces here, for they are in the lists of the shop (stop-plate.js)
 *     made.problems gets { why, vars, key }: 'stop-engineer' { n } · 'stop-beam' { edge } · 'stop-light' · 'stop-thin' { is, min } · 'stop-leg' { is, min } · 'stop-deck' { d, edge } (in the place of 'deck-hang' there) · 'stop-plate' { n, edges }
 *   endDeck(made, edge) → a patch { over: { eave: −229.8 } } with which the deck ends at the edge of the flange, or null: that whole side of the deck has not one overhang
 *
 * The IFC file (cover-ifc.js) and the clash check (cover-clash.js) read made.stops and stop-body.js.
 */
import { levelsUnder, bearings } from './deck-supports.js';
import { slabFace, DECK } from './deck.js';
import { edgeOf } from './body.js';
import { pointAt } from './cover-rec.js';
import { flatWidth } from './legs.js';
import { piecesOf, trimMetre } from './trims.js';
import { gaugeFor, mmOf, thinner } from './stop-table.js';
import { STOP, stopFor } from './stop-rec.js';
import { platesFit } from './stop-plate.js';

const LEVEL = 5, INSIDE = 600, GAP = 600, SLANT = Math.cos(10 * Math.PI / 180), TOUCH = 25, SAME = 1, LEAST = 1, PASS = 10, E = 1e-6;   // GAP: a column or a corner between two beams. SLANT: a beam more than 10 degrees off does not run along the edge
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r1 = (v) => Math.round(v * 10) / 10 + 0, dot = (a, b) => a[0] * b[0] + a[1] * b[1], add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k], span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
const signed = (P) => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Stretches of a line, [[from, to]]. */
const minus = (L, M) => M.reduce((l, [a, b]) => l.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([x, y]) => y - x > E)), L), both = (L, M) => L.flatMap(([p, q]) => M.map(([a, b]) => [Math.max(p, a), Math.min(q, b)]).filter(([x, y]) => y - x > E));
const joined = (L) => [...L].sort((a, b) => a[0] - b[0]).reduce((out, [a, b]) => { const l = out.at(-1); if (l && a - l[1] <= 0.5) l[1] = Math.max(l[1], b); else out.push([a, b]); return out; }, []);
/** Where the line from g along d (one long) is inside a ring. */
function inside(P, g, d) {
  const X = [], off = (p) => d[0] * (p[1] - g[1]) - d[1] * (p[0] - g[0]); P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = off(p), b = off(q); if ((a > 0) === (b > 0)) return; const k = a / (a - b); X.push((p[0] + (q[0] - p[0]) * k - g[0]) * d[0] + (p[1] + (q[1] - p[1]) * k - g[1]) * d[1]); });
  X.sort((x, y) => x - y); return X.flatMap((x, i) => (i % 2 || i + 1 >= X.length ? [] : [[x, X[i + 1]]]));
}
const slabsOf = (state) => (state.rc?.elements || []).filter((e) => e.kind === 'slab');

/** The lines themselves. */
function linesOf(el, face) {
  const line = (P, i, sg, more) => { const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], turn = (p, q, r) => { const u = [q[0] - p[0], q[1] - p[1]], v = [r[0] - q[0], r[1] - q[1]]; return r1(sg * Math.atan2(u[0] * v[1] - u[1] * v[0], dot(u, v)) * 180 / Math.PI); }, N = P.length; return { ...more, a, b, len, d, in: [-d[1] * sg + 0, d[0] * sg + 0], turn0: turn(P[(i + N - 1) % N], a, b), turn1: turn(a, b, P[(i + 2) % N]) }; };
  const R = face.ring, sg = Math.sign(signed(R)) || 1; return [...R.map((_, i) => line(R, i, sg, { key: 'c' + i, edge: 'c' + i, next: 'c' + (i + 1) % R.length })), ...face.holes.flatMap((P, n) => { const o = el.open[n], s = -(Math.sign(signed(P)) || 1); return P.map((_, side) => line(P, side, s, { key: `h${n}.${side}`, edge: `h${n}.${side}`, next: `h${n}.${(side + 1) % 4}`, hole: { n, side, x: o.x, y: o.y, w: o.w, h: o.h } })); })];
}
/** Of two decks under one slab each has the part of an edge that it is nearest to. */
function shareOf(e, parts, mine) {
  if (!parts) return [[0, e.len]]; let free = [[0, e.len]]; const own = [];
  for (const h of [1, 250, 500, DECK.near]) for (const p of parts) { const l = both(free, inside(p.ring, add(e.a, e.in, h), e.d)); if (p.id === mine) own.push(...l); free = minus(free, l); } return joined(own);
}
/** The beams that run along it: the one farthest out at each place. */
function beamsAlong(e, levels) {
  const at = (p) => { const v = [p[0] - e.a[0], p[1] - e.a[1]]; return [dot(v, e.d), dot(v, e.in)]; };
  return levels.flatMap((g) => {
    const A = at(g.a), B = at(g.b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), c = Math.abs(B[0] - A[0]) / L; if (!(c >= SLANT)) return []; const [p, q] = A[0] < B[0] ? [A, B] : [B, A], half = g.w / 2 / c, k = (q[1] - p[1]) / (q[0] - p[0]), over = (u) => p[1] - half + (u - p[0]) * k, u0 = Math.max(0, p[0]), u1 = Math.min(e.len, q[0]); if (u1 - u0 < LEAST) return [];
    const o = [over(u0), over(u1)]; return Math.min(...o) < INSIDE && Math.max(...o) + 2 * half > 0 ? [{ id: g.id, u0, u1, over, wide: 2 * half }] : [];   // one under the other side of an opening holds nothing of this side
  });
}
function runsOf([from, to], beams) {
  const cuts = [...new Set([from, to, ...beams.flatMap((b) => [b.u0, b.u1]).filter((u) => u > from && u < to)])].sort((a, b) => a - b), S = [];
  for (let i = 1; i < cuts.length; i++) {
    const u0 = cuts[i - 1], u1 = cuts[i], m = (u0 + u1) / 2, b = beams.filter((q) => q.u0 < m && q.u1 > m).sort((p, q) => p.over(m) - q.over(m))[0], o = b && [b.over(u0), b.over(u1)], s = b ? { u0, u1, o, ids: [b.id], bear: Math.min(...o.map((v) => b.wide + Math.min(0, v))) } : { u0, u1, o: null, ids: [] }, l = S.at(-1);
    if (l && !l.o && !s.o) l.u1 = u1; else S.push(s);
  }
  const slope = (s) => (s.o[1] - s.o[0]) / (s.u1 - s.u0), alike = (p, q) => Math.abs(p.o[1] - q.o[0]) <= SAME && Math.abs(slope(p) - slope(q)) * 1000 <= SAME, most = (s) => Math.max(...s.o), plus = (p, q) => ({ u0: p.u0, u1: q.u1, o: [p.o[0], q.o[1]], ids: [...new Set([...p.ids, ...q.ids])], bear: Math.min(p.bear, q.bear) }), out = [];
  for (let i = 0; i < S.length; i++) {
    const s = S[i], l = out.at(-1), n = S[i + 1]; if (!s.o) { if (s.u1 - s.u0 > GAP || (!l?.o && !n)) { out.push(s); continue; } if (l?.o && n && alike(l, n)) { out[out.length - 1] = plus(l, n); i++; } else if (!n || (l?.o && most(l) >= most(n))) l.u1 = s.u1; else n.u0 = s.u0; continue; }
    if (l?.o && alike(l, s)) out[out.length - 1] = plus(l, s); else out.push(s);
  }
  return out.map((s) => ({ u0: r3(s.u0), u1: r3(s.u1), over: s.o ? [Math.min(...s.o), Math.max(...s.o)].map(r3) : null, ids: s.ids, ...(s.o ? { bear: r1(s.bear) } : { bear: null, why: 'beam' }) }));
}

export function stopEdges(state, built, made) {
  const el = made.slab && !made.lost && slabsOf(state).find((e) => e.id === made.slab); if (!el) return []; const face = slabFace(el, made.w), { plane } = face, flat = ({ plane: p, ring }) => ring.map((q) => { const g = pointAt(p, q), v = [0, 1, 2].map((i) => g[i] - plane.o[i]); return [plane.u, plane.s].map((d) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2]); }), U = span(face.ring, 0), S = span(face.ring, 1);
  const parts = made.w.outline ? [...(state.covers || []).filter((w) => w.kind === 'deck' && w.on?.slab === el.id && w.outline && w.id !== made.id).map((w) => ({ id: w.id, no: (state.covers || []).indexOf(w), ring: flat({ plane: slabFace(el, w).plane, ring: w.outline }) })), { id: made.id, no: (state.covers || []).findIndex((w) => w.id === made.id), ring: made.ring }].sort((a, b) => a.no - b.no) : null;
  const others = slabsOf(state).filter((e) => e.id !== el.id && Math.abs(e.z - el.z) <= TOUCH).map((e) => flat(slabFace(e, { deck: { dir: 0 } }))).filter((P) => { const a = span(P, 0), b = span(P, 1); return a[0] < U[1] + TOUCH && a[1] > U[0] - TOUCH && b[0] < S[1] + TOUCH && b[1] > S[0] - TOUCH; }), levels = levelsUnder(built, plane, face.ring).filter((q) => !q.lean && Math.abs(q.off) <= LEVEL);
  return linesOf(el, face).map((e) => {
    if (!(e.len >= LEAST)) return null; const g = add(e.a, e.in, 1); let L = minus(both(shareOf(e, parts, made.id), inside(face.ring, g, e.d)), face.holes.filter((_, n) => n !== e.hole?.n).flatMap((P) => inside(P, g, e.d))); if (L.some(([a]) => a <= 1.5)) L[0][0] = 0; if (L.length && L.at(-1)[1] >= e.len - 1.5) L.at(-1)[1] = e.len;   // 1 inside the line it is a little shorter
    const near = joined(others.flatMap((P) => [1, 8, 16, TOUCH - 0.1].flatMap((h) => inside(P, add(e.a, e.in, -h), e.d)))), left = minus(L, near).filter(([a, b]) => b - a > SAME); if (!left.length && !near.length) return null; const beams = beamsAlong(e, levels);
    const at = e.hole ? { open: e.hole, side: e.hole.side } : { edge: e.edge }; return { ...e, rec: stopFor(made.w.deck?.stops, at), runs: left.flatMap((l) => runsOf(l, beams)), beside: both(L, near).length > 0 };
  }).filter(Boolean);
}

// ---------------------------------------------------------------- what is made on them

const kindOf = (e) => (e.rec ? e.rec.kind || 'sheet' : 'none');
/** How a run ends: at a corner where the next edge has a stop that reaches it too, or not. */
function endOf(by, e, run, k) {
  const at = k ? run.u1 >= e.len - 1 : run.u0 <= 1, turn = k ? e.turn1 : e.turn0, n = at && (k ? by.get(e.next) : [...by.values()].find((q) => q.next === e.key)); if (!n || kindOf(n) !== kindOf(e) || !n.runs.some((r) => (k ? r.u0 <= 1 : r.u1 >= n.len - 1))) return ['free', 0];
  return Math.abs(turn) < 1 ? ['on', 0] : turn > 0 ? ['out', r3(turn / 2)] : ['in', 0];
}
function makeStop(made, e, run, i, ends, lambda) {
  const { rec } = e, kind = kindOf(e), high = made.depth, over = run.over || (rec.over === undefined ? null : [rec.over, rec.over]), leg = rec.leg ?? STOP.leg, lip = rec.lip ?? STOP.lip, len = r3(run.u1 - run.u0), at = (u) => pointAt(made.plane, add(e.a, e.d, u)).map(r3), { u, s } = made.plane;
  const own = { key: `t.${e.key}.${i}`, edge: e.edge, ...(e.hole ? { hole: e.hole } : {}), run: i, rec, kind, over, leg, high, len, beams: run.ids, a: at(run.u0), b: at(run.u1), in: [0, 1, 2].map((k) => u[k] * e.in[0] + s[k] * e.in[1]), ends: ends.map((q) => q[0]), ids: rec.ids || [] };
  if (kind === 'plate') return { ...own, gauge: null, typed: false, table: null, t: null, lip: 0, legs: null, flat: null, finish: rec.finish || '', stock: null, n: 0, metres: 0, metre: null, weight: null, weld: null, miter: [0, 0], ...(over ? {} : { why: 'beam' }) };
  const T = gaugeFor(high, over ? over[1] : null, { lambda }), gauge = rec.gauge || T.gauge || null, t = mmOf(gauge), legs = over ? [[r3(Math.max(0, over[1]) + leg), 0], [high, 90], ...(lip > 0 ? [[lip, -135]] : [])] : null, flat = legs && flatWidth(legs), stock = rec.stock ?? STOP.stock, n = piecesOf(len, { stock, lap: 0 }), metres = n * stock / 1000, metre = trimMetre(flat, t);
  const w = { size: null, len: STOP.weldLen, every: STOP.weldEvery, ...rec.weld }, welds = run.ids.length ? Math.floor(len / w.every + E) + 1 : 0; return { ...own, gauge, typed: !!rec.gauge, table: T.gauge || null, t, ...(T.why ? { why: T.why } : {}), lip, legs, flat, finish: rec.finish || '', stock, n, metres, metre, weight: metre === null ? null : metres * metre, weld: { ...w, n: welds, total: r3(welds * w.len) }, miter: ends.map((q) => q[1]) };
}
/** How far the deck goes past the flange at the middle of a run, towards the edge; less than 0: it ends on it. */
function past(edge, e, run) { const l = inside(edge, add(e.a, e.d, (run.u0 + run.u1) / 2), e.in).find((q) => q[1] > 1); return l ? (run.over[0] + run.over[1]) / 2 - l[0] : -Infinity; }

const MADE = new WeakMap();   // of each surface made: its edges, for endDeck
export function stopsMade(out, state, built) {
  for (const [id, m] of out) {
    if (m.kind !== 'deck' || !m.slab || m.lost || m.out === 'all' || !m.w.deck?.stops?.length) continue; const edges = stopEdges(state, built, m), by = new Map(edges.map((e) => [e.key, e])), lambda = state.rc?.settings?.lambda ?? 1, list = [], P = [], say = (why, vars, key) => P.push({ why, vars, ...(key ? { key } : {}) }), edge = edgeOf(m), worst = { leg: null, deck: new Map(), thin: new Map() }, held = [];
    for (const e of edges) { if (kindOf(e) === 'none') continue; e.runs.forEach((run, i) => {
      const q = makeStop(m, e, run, i, [0, 1].map((k) => endOf(by, e, run, k)), lambda); list.push(q); if (!run.over) return;
      const rests = Math.min(q.leg, run.bear); if (rests < STOP.legMin - 0.05 && !(worst.leg?.is <= r1(rests))) worst.leg = { is: r1(rests), key: q.key }; if (e.hole) return;   // at an opening the sheets are cut at the concrete, and that is right
      held.push([e, run]); const d = past(edge, e, run); if (d > PASS && !worst.deck.has(e.edge)) worst.deck.set(e.edge, { d: r1(d), key: q.key });
    }); }
    const S = list.filter((q) => q.kind === 'sheet'), none = S.filter((q) => !q.gauge && ['thin', 'thick', 'empty'].includes(q.why)), dark = S.filter((q) => !q.gauge && q.why === 'light'); if (none.length) say('stop-engineer', { n: none.length }, none[0].key); if (dark.length) say('stop-light', {}, dark[0].key);
    for (const k of new Set(list.filter((q) => q.over === null).map((q) => q.edge))) say('stop-beam', { edge: k }, list.find((q) => q.over === null && q.edge === k).key);
    for (const q of S) if (q.typed && thinner(q.gauge, q.table)) { const k = q.gauge + '/' + q.table; if (!worst.thin.has(k)) { worst.thin.set(k, 1); say('stop-thin', { is: q.gauge, min: q.table }, q.key); } }
    if (worst.leg) say('stop-leg', { is: worst.leg.is, min: STOP.legMin }, worst.leg.key); for (const [k, q] of worst.deck) say('stop-deck', { d: q.d, edge: k }, q.key);
    const made = { ...m, ...(list.length ? { stops: list } : {}) }, bad = platesFit(state, made); if (bad.length) say('stop-plate', { n: bad.length, edges: bad }, list.find((q) => q.edge === bad[0]).key);
    made.problems = [...hangsLeft(m, held), ...P]; MADE.set(made, edges); out.set(id, made);
  }
  return out;
}
/** What is said of a sheet that goes far past its last beam is said of the stop where there is one. */
function hangsLeft(m, held) {
  if (!held.length || !m.problems.some((p) => p.why === 'deck-hang')) return m.problems; const by = new Map(m.laid.pieces.map((p) => [p.key, p]));
  const here = (b) => { const p = by.get(b.key), q = [(p.u0 + p.u1) / 2, b.end ? p.s1 : p.s0]; return held.some(([e, r]) => { const v = [q[0] - e.a[0], q[1] - e.a[1]], u = dot(v, e.d), x = dot(v, e.in); return e.in[1] * (b.end ? -1 : 1) > 0.5 && u >= r.u0 - 1 && u <= r.u1 + 1 && x <= r.over[1] + 1; }); }, left = bearings(m).filter((b) => b.hang > b.width / 2 + PASS && !here(b));
  return m.problems.flatMap((p) => { if (p.why !== 'deck-hang') return [p]; const b = left.find((q) => Math.round(q.hang) === p.vars.len); return b ? [{ ...p, key: b.key }] : []; });
}

export function endDeck(made, edge) {
  const edges = MADE.get(made), e = edges?.find((q) => q.edge === edge && !q.hole); if (!e) return null; const k = Math.abs(e.d[1]) < 1e-4 ? 1 : Math.abs(e.d[0]) < 1e-4 ? 0 : -1; if (k < 0) return null; const first = e.in[k] > 0, [lo, hi] = span(made.ring, k), line = first ? lo : hi, on = (p) => Math.abs(p[k] - line) < 1; if (!on(e.a)) return null;
  const all = edges.filter((q) => !q.hole && on(q.a) && on(q.b)), runs = all.flatMap((q) => (kindOf(q) === 'none' ? [] : q.runs)), side = made.ring.reduce((n, p, i) => { const q = made.ring[(i + 1) % made.ring.length]; return n + (on(p) && on(q) ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0); }, 0);
  if (!runs.length || runs.some((r) => !r.over) || runs.reduce((n, r) => n + r.u1 - r.u0, 0) < side - 2) return null; const v = runs.flatMap((r) => r.over), most = Math.max(...v); return most - Math.min(...v) > SAME || most <= 0 ? null : { over: { [k ? (first ? 'eave' : 'ridge') : first ? 'left' : 'right']: r3(-most) } };
}
