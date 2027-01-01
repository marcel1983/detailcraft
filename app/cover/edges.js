/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; cover-words.js words them */
/**
 * cover/edges.js — the edges of the surfaces of sheets, looked at all together: what each stretch of them is (a ridge, an eave, a corner of two walls, the head of a door …), so that one that two surfaces share is there once. Pure: no DOM. Millimetres, degrees.
 *
 *   edgesOf(covers, has) → { runs: [run], seats: Map('l1/ridge' → [run]), over: Map(id → id), full: Set(id) }
 *     covers   the Map of coversMade (id → made), of all the job and never of a part of it: without its other slope a ridge would be a high side
 *     has      (id, edge) → 'trim' | 'none' | null      what the records of that surface say of that edge
 *     run = { id, edge, use, n, len, a: [x, y, z], b: [x, y, z], turn, out, normal, mate: { id, edge, normal } | null, mates: [id], gap: [its own, the other's | null], ends, on, twice: ['l2/ridge'], seats: ['l1/ridge', 'l2/ridge'] }
 *       id, edge   the surface that holds it, and the name of the edge on it: one of EDGE_KEYS, or 'valley', which takes no trim here        n   its number among those of this name
 *       use        what it is, for the choice of a trim: 'ridge' 'eave' 'high' 'rake' 'wall' 'corner' 'inside' 'base' 'top' 'end' 'head' 'jamb' 'sill' 'valley'
 *       a, b       the line where the trim bends, in the plane of the surface that holds it        out, normal   away from that surface, in its plane and square to it. Of an opening, out looks into it
 *       turn       the angle between the two outward faces. The second face of an eave, a high side or a rake is plumb, with a wall under it or without
 *       gap        how far short of the line where the two planes meet the sheets end, overhang included; less than 0: they go past it. null: on that side there is no end of a sheet
 *       ends       [{ id, side, gap }]      the same for every surface that ends there, with the side of its overhang (cover-rec.js `over`), for who wants to bring the sheets to the line; absent of an opening
 *       on         the record that holds it has a trim        twice   the records of the same edge on other surfaces that hold nothing because of this one        seats   every edge it lies on, its own first
 *     seats    the same runs by every surface they lie on        over   a surface that lies on an earlier one: no edge of it counts where they are one        full   surfaces that were left out: there are more sides than any building has
 *   EDGE_KEYS      edgeOk(key)      mirrorEdge(key) → what it is called in a mirror image
 *
 * An edge is known by its surface and its name, never by a number: a longer building, or a wall that gets a door, keeps its trims. So one name is for all the stretches of a kind on a surface.
 * Nothing here is stored. The side is where the edge looks to, as in lay.js outlineWith, so surfaces by points, on picked steel and of a form are all alike.
 */
import { dot, sub, cross } from '../geom.js';
import { outlineWith } from './lay.js';
import { pointAt } from './cover-rec.js';
import { EDGE_KEYS, mirrorEdge, edgeOk } from './trims.js';

export { EDGE_KEYS, mirrorEdge, edgeOk };
export const REACH = 600;   // mm from where two planes meet: with the steel of a form the sheets of a slope end 305 from the plane of the end wall, and those of two walls 305 and 203 from their corner; the eave of a canopy, 1500 and more from the wall, stays free
const SAME = 20, SHORT = 400, LEAST = 100, PARALLEL = 0.99999, ALONG = 0.999, MOST_SIDES = 6000, TIE = 1e-5;   // TIE: a side at 45° goes up or down whatever its last decimals are, or another surface beside it would give it another name. SAME: in one place, as in cover-build.js. SHORT: a bit beside a stretch where two meet, as of a rake past its wall, goes with it
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, neg = (a) => a.map((v) => -v + 0);
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180 / Math.PI, moved = (p, d, t) => p.map((v, i) => v + d[i] * t), signed = (P) => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Stretches of a line, [[from, to]]: without one, and what two have in common. */
const minus = (L, a, b) => L.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([x, y]) => y - x > 0.5)), both = (L, a, b) => L.map(([p, q]) => [Math.max(p, a), Math.min(q, b)]).filter(([x, y]) => y - x > 0.5);

/** Where a line of a plane is inside a ring: [[from, to]] along v, which is one long. */
function inside(P, g, v) {
  const X = [], side = (p) => v[0] * (p[1] - g[1]) - v[1] * (p[0] - g[0]);
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = side(p), b = side(q); if ((a > 0) === (b > 0)) return; const t = a / (a - b); X.push((p[0] + (q[0] - p[0]) * t - g[0]) * v[0] + (p[1] + (q[1] - p[1]) * t - g[1]) * v[1]); });
  X.sort((x, y) => x - y); return X.flatMap((x, i) => (i % 2 || i + 1 >= X.length ? [] : [[x, X[i + 1]]]));
}
/** The ring counter-clockwise and without corners that are none, so that a side is one side. */
function tidy(ring) { const P = signed(ring) < 0 ? [...ring].reverse() : [...ring]; return P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], x = [p[0] - a[0], p[1] - a[1]], y = [b[0] - p[0], b[1] - p[1]]; return Math.abs(x[0] * y[1] - x[1] * y[0]) > 1e-5 * Math.hypot(...x) * Math.hypot(...y); }); }

function sidesOf(m, k) {
  const R = tidy(m.ring), E = outlineWith(R, m.rules?.over), n = cross(m.plane.u, m.plane.s), way3 = ([a, b]) => m.plane.u.map((v, i) => v * a + m.plane.s[i] * b);
  return R.flatMap((p, i) => {
    const q = R[(i + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) return []; const v = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], o = [v[1], -v[0]], e = E[i], f = E[(i + 1) % E.length];
    return [{ m, k, i, n, L, p, v, o, way: Math.abs(o[1]) >= Math.abs(o[0]) - TIE ? (o[1] > 0 ? 'up' : 'low') : o[0] > 0 ? 'right' : 'left', A: pointAt(m.plane, p), d: way3(v), out: way3(o), over: (e[0] - p[0]) * o[0] + (e[1] - p[1]) * o[1],
      ext: [(p[0] - e[0]) * v[0] + (p[1] - e[1]) * v[1], (f[0] - q[0]) * v[0] + (f[1] - q[1]) * v[1]], free: [[0, L]], st: [] }];   // ext: how much longer the overhang of the side before it and of the one after it make this one
  });
}
const along = (a, P) => dot(sub(P, a.A), a.d), on = (a, t) => moved(a.A, a.d, t);
/** Where two planes meet: a point of the line and its direction. */
function meet(na, pa, nb, pb) { const nn = dot(na, nb), k = 1 - nn * nn, ca = dot(na, pa), cb = dot(nb, pb); return { p: na.map((v, i) => v * (ca - cb * nn) / k + nb[i] * (cb - ca * nn) / k), d: unit(cross(na, nb)) }; }
const ROOF = { up: 'high', low: 'eave', left: 'left', right: 'right' }, WALL = { up: 'top', low: 'base', left: 'left', right: 'right' }, USES = { roof: { left: 'rake', right: 'rake' }, wall: { left: 'end', right: 'end' } };
const isRoof = (a) => a.m.kind === 'roof', keyOf = (a) => (isRoof(a) ? ROOF : WALL)[a.way], useOf = (a) => USES[a.m.kind]?.[keyOf(a)] || keyOf(a);
/** The turn to the plumb face beside a roof: 90 at a rake, 90 less the slope at an eave, 90 and the slope at a high side. */
const plumb = (a) => { const h = [a.out[0], a.out[1], 0]; return isRoof(a) && Math.hypot(...h) > 0.01 ? angle(a.n, unit(h)) : 90; };

export function edgesOf(covers, has = () => null) {
  const list = [], S = [], full = new Set(), over = new Map();
  for (const m of covers.values()) { if (m.lost || m.kind === 'deck' || !m.plane) continue; const mine = sidesOf(m, list.length); if (S.length + mine.length > MOST_SIDES) { full.add(m.id); continue; } const P = m.ring.map((p) => pointAt(m.plane, p)); list.push({ m, n: cross(m.plane.u, m.plane.s), sides: mine, box: [0, 1, 2].map((i) => [Math.min(...P.map((p) => p[i])) - REACH, Math.max(...P.map((p) => p[i])) + REACH]) }); S.push(...mine); }
  const close = (x, y) => x.box.every((b, i) => b[0] <= y.box[i][1] && b[1] >= y.box[i][0]);

  // two sides that lie along each other, the nearest first
  const Q = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const X = list[i], Y = list[j], nn = dot(X.n, Y.n); if (!close(X, Y)) continue; const one = Math.abs(nn) > PARALLEL; if (one && Math.abs(dot(sub(Y.m.plane.o, X.m.plane.o), X.n)) > SAME) continue; const M = one ? null : meet(X.n, X.m.plane.o, Y.n, Y.m.plane.o);
    for (const a of X.sides) for (const b of Y.sides) {
      if (Math.abs(dot(a.d, b.d)) < ALONG) continue; const ends = [along(a, b.A), along(a, on(b, b.L))], lo = Math.max(0, Math.min(...ends)), hi = Math.min(a.L, Math.max(...ends)); if (hi - lo < LEAST) continue;
      if (one) { if (Math.abs(dot(sub(b.A, a.A), a.out)) <= SAME) Q.push({ a, b, lo, hi, D: 0, what: dot(a.out, b.out) < 0 ? 'join' : 'over' }); continue; }
      if (Math.abs(dot(a.d, M.d)) < ALONG) continue; const ta = dot(sub(M.p, a.A), a.out), tb = dot(sub(M.p, b.A), b.out); if (Math.abs(ta) > REACH || Math.abs(tb) > REACH) continue;
      if (isRoof(a) !== isRoof(b) && (isRoof(a) ? b.way === 'up' && tb < -LEAST : a.way === 'up' && ta < -LEAST)) continue;   // a wall that goes on above the roof: the roof runs into it, and its top is free
      Q.push({ a, b, lo, hi, ta, tb, D: 1 + Math.abs(ta) + Math.abs(tb), what: 'pair' });
    }
  }
  Q.sort((x, y) => x.D - y.D);
  const st = [], put = (z) => { st.push(z); for (const a of z.at.keys()) a.st.push(z); }, seat = (s, key, t) => ({ s, key, t });
  const pairOf = ({ a, b, ta, tb }) => {
    const convex = dot(a.out, b.n) > 0, turn = angle(a.n, b.n); if (isRoof(a) && isRoof(b)) { const k = convex ? 'ridge' : 'valley'; return { use: k, turn, seats: [seat(a, k, ta), seat(b, k, tb)] }; }
    if (!isRoof(a) && !isRoof(b)) { const k = convex ? 'corner' : 'inside', e = (s) => k + '.' + (s.way === 'left' || s.way === 'right' ? s.way : s.o[0] < 0 ? 'left' : 'right'); return { use: k, turn, seats: [seat(a, e(a), ta), seat(b, e(b), tb)] }; }
    const [f, w, tf, tw] = isRoof(a) ? [a, b, ta, tb] : [b, a, tb, ta]; return w.way === 'low' ? { use: 'wall', turn: angle(f.n, dot(w.n, f.out) > 0 ? neg(w.n) : w.n), seats: [seat(f, 'wall.' + keyOf(f), tf)], by: w, tw } : { use: useOf(f), turn: plumb(f), seats: [seat(f, keyOf(f), tf)], by: w, tw };
  };
  for (const q of Q) for (const [x, y] of both(q.a.free, q.lo, q.hi)) {
    const v = [along(q.b, on(q.a, x)), along(q.b, on(q.a, y))]; for (const [u0, u1] of both(q.b.free, Math.min(...v), Math.max(...v))) {
      if (u1 - u0 < LEAST) continue; const w = [along(q.a, on(q.b, u0)), along(q.a, on(q.b, u1))], x0 = Math.min(...w), x1 = Math.max(...w); q.b.free = minus(q.b.free, u0, u1);
      if (q.what === 'over') { over.set(q.b.m.id, over.get(q.b.m.id) || q.a.m.id); put({ seats: [], at: new Map([[q.b, [u0, u1]]]) }); continue; }
      q.a.free = minus(q.a.free, x0, x1); put({ meets: q.what === 'pair', ...(q.what === 'pair' ? pairOf(q) : { seats: [] }), at: new Map([[q.a, [x0, x1]], [q.b, [u0, u1]]]) });
    }
  }
  // what is left and runs into the middle of another surface
  for (const X of list) for (const Y of list) {
    if (X === Y || !close(X, Y) || Math.abs(dot(X.n, Y.n)) > PARALLEL || (isRoof(X) && isRoof(Y))) continue; const M = meet(X.n, X.m.plane.o, Y.n, Y.m.plane.o), flat = (p) => [dot(p, Y.m.plane.u), dot(p, Y.m.plane.s)];
    for (const a of X.sides) {
      const t = dot(sub(M.p, a.A), a.out); if (!a.free.length || Math.abs(dot(a.d, M.d)) < ALONG || Math.abs(t) > REACH) continue;
      for (const [x, y] of inside(Y.m.ring, flat(sub(moved(a.A, a.out, t), Y.m.plane.o)), flat(a.d))) for (const [x0, x1] of both(a.free, x, y)) {
        if (x1 - x0 < LEAST) continue; a.free = minus(a.free, x0, x1); const joint = isRoof(a) || (isRoof(Y) && a.way === 'low');
        put({ meets: true, use: 'wall', turn: angle(a.n, dot(Y.n, a.out) > 0 ? neg(Y.n) : Y.n), seats: joint ? [seat(a, isRoof(a) ? 'wall.' + keyOf(a) : 'base', t)] : [], into: Y, at: new Map([[a, [x0, x1]]]) });   // a wall that ends under a roof or against another wall is closed by that one
      }
    }
  }
  for (const a of S) for (const [x, y] of a.free) {
    const by = y - x < SHORT && a.st.find((z) => z.meets && [z.at.get(a)].some((v) => Math.abs(v[1] - x) < 1 || Math.abs(v[0] - y) < 1)); if (by) { const v = by.at.get(a); v[0] = Math.min(v[0], x); v[1] = Math.max(v[1], y); continue; }
    put({ use: useOf(a), turn: plumb(a), seats: [seat(a, keyOf(a), null)], at: new Map([[a, [x, y]]]) });
  }

  // who holds each stretch: the first surface whose record has a trim, else the one where the person wants none, else the first
  const runs = [], held = new Set();
  for (const z of st) {
    if (!z.seats.length) continue; z.seats.sort((x, y) => x.s.k - y.s.k); const says = (q) => has(q.s.m.id, q.key); z.hold = z.seats.find((q) => says(q) === 'trim') || z.seats.find((q) => says(q) === 'none') || z.seats[0]; held.add(z.hold.s.m.id + '/' + z.hold.key);
    const h = z.hold.s, spans = z.seats.map(({ s }) => { const v = [...z.at.get(s)]; if (v[0] < 1) v[0] -= s.ext[0]; if (v[1] > s.L - 1) v[1] += s.ext[1]; return s === h ? v : [along(h, on(s, v[0])), along(h, on(s, v[1]))].sort((p, q) => p - q); }); z.span = [Math.min(...spans.map((v) => v[0])), Math.max(...spans.map((v) => v[1]))];
    // an opening that reaches the edge takes the trim away there, where no sheet of either surface is left. A skylight is a sheet too
    const gone = z.seats.map(({ s }) => (s.m.clear || []).flatMap((P, i, l) => { const own = (s.m.w?.open || [])[i - (l.length - (s.m.w?.open?.length || 0))]; return own?.kind === 'skylight' ? [] : inside(P, [s.p[0] - s.o[0], s.p[1] - s.o[1]], s.v); }).map((v) => (s === h ? v : [along(h, on(s, v[0])), along(h, on(s, v[1]))].sort((p, q) => p - q)))); z.cuts = gone.length < 2 ? gone[0] : gone[0].flatMap(([p, q]) => both(gone[1], p, q));
  }
  const nos = new Map(), push = (r) => { const k = r.id + '/' + r.edge, n = (nos.get(k) || 0) + 1; nos.set(k, n); runs.push({ ...r, n, on: has(r.id, r.edge) === 'trim' }); };
  const SIDE = { up: 'ridge', low: 'eave', left: 'left', right: 'right' }, endOf = (s, gap) => ({ id: s.m.id, side: SIDE[s.way], gap }), endsOf = (z) => [...z.seats.filter((q) => q.t !== null).map((q) => endOf(q.s, gapOf(z, q))), ...(z.by ? [endOf(z.by, z.tw - z.by.over)] : [])];
  const gapOf = (z, q) => (q.t === null ? 0 : q.t - q.s.over), shiftOf = (z) => { const { t, s } = z.hold; return t === null ? s.over : ['ridge', 'valley', 'corner', 'inside', 'wall'].includes(z.use) ? t : Math.max(t, s.over); };
  for (const { m, n, sides } of list) {
    for (const a of sides) {
      let c = null; const out = [], mine = a.st.filter((z) => z.hold?.s === a).sort((x, y) => x.span[0] - y.span[0]);
      for (const z of mine) {
        const other = z.seats.find((q) => q !== z.hold), mate = other ? { id: other.s.m.id, edge: other.key, normal: other.s.n, gap: gapOf(z, other) } : z.by ? { id: z.by.m.id, edge: null, normal: z.by.n, gap: z.tw - z.by.over } : z.into ? { id: z.into.m.id, edge: null, normal: z.into.n, gap: null } : null;
        const one = { edge: z.hold.key, use: z.use, turn: z.turn, span: z.span, cuts: z.cuts, shift: shiftOf(z), gap: gapOf(z, z.hold), mates: mate ? [mate] : [], ends: endsOf(z), lost: z.seats.filter((q) => q !== z.hold) };
        if (c && c.edge === one.edge && c.use === one.use && Math.abs(c.turn - one.turn) < 0.5 && one.span[0] - c.span[1] < 1) { c.span = [c.span[0], Math.max(c.span[1], one.span[1])]; c.cuts = [...c.cuts, ...one.cuts]; c.shift = Math.max(c.shift, one.shift); c.gap = Math.max(c.gap, one.gap); c.mates.push(...one.mates); c.ends.push(...one.ends); c.lost.push(...one.lost); } else out.push(c = one);
      }
      for (const r of out) {
        const gaps = r.mates.map((q) => q.gap).filter((v) => v !== null), mate = r.mates[0], keys = [...new Set(r.lost.map((q) => q.s.m.id + '/' + q.key))], line = moved(a.A, a.out, r.shift);
        for (const [x, y] of r.cuts.reduce((l, [p, q]) => minus(l, p, q), [r.span])) if (y - x >= 1) push({ id: m.id, edge: r.edge, use: r.use, len: y - x, a: moved(line, a.d, x), b: moved(line, a.d, y), turn: r.turn, out: a.out, normal: n, mate: mate ? { id: mate.id, edge: mate.edge, normal: mate.normal } : null, mates: [...new Set(r.mates.map((q) => q.id))], gap: [r.gap, gaps.length ? Math.max(...gaps) : null], ends: r.ends, twice: keys.filter((k) => !held.has(k) && has(...k.split('/')) === 'trim'), seats: [m.id + '/' + r.edge, ...keys] });
      }
    }
    if (m.kind === 'wall') for (const r of openingsOf(m)) push({ id: m.id, ...r, turn: 90, normal: n, mate: null, mates: [], gap: [0, null], twice: [], seats: [m.id + '/' + r.edge] });
  }
  const seats = new Map(); for (const r of runs) for (const k of r.seats) (seats.get(k) || seats.set(k, []).get(k)).push(r);
  return { runs, seats, over, full };
}

/** The heads, jambs and sills of the doors and windows of a wall, each on the line of its opening: `clear`, for `holes` go on through the overhang. */
function openingsOf(m) {
  const own = m.w?.open || [], R = tidy(m.ring), all = (m.clear || []).map((P, i, l) => { const o = own[i - (l.length - own.length)], of = (k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }; return { kind: o ? o.kind : 'door', u: of(0), s: of(1) }; }).filter((h) => h.kind !== 'skylight');
  const ring = (h) => [[h.u[0], h.s[0]], [h.u[1], h.s[0]], [h.u[1], h.s[1]], [h.u[0], h.s[1]]], alike = (h, q) => [0, 1].every((i) => Math.abs(h.u[i] - q.u[i]) < 50 && Math.abs(h.s[i] - q.s[i]) < 50), L = all.filter((h, i) => !all.slice(0, i).some((q) => alike(h, q))), out = [];   // a door typed over the one of the building is that door
  for (const h of L) {
    if (h.kind !== 'door' && h.kind !== 'window') continue;
    for (const [edge, p, v, o] of [['head', [h.u[0], h.s[1]], [1, 0], [0, -1]], ['jamb', [h.u[0], h.s[0]], [0, 1], [1, 0]], ['jamb', [h.u[1], h.s[0]], [0, 1], [-1, 0]], ...(h.kind === 'window' ? [['sill', [h.u[0], h.s[0]], [1, 0], [0, 1]]] : [])]) {
      const far = edge === 'jamb' ? h.s[1] - h.s[0] : h.u[1] - h.u[0], beside = [p[0] - o[0], p[1] - o[1]];   // where there is no sheet right beside it, outside the wall or in another opening, there is nothing to trim
      let left = inside(R, beside, v).flatMap(([x, y]) => both([[0, far]], x, y)); for (const q of L) if (q !== h) for (const [x, y] of inside(ring(q), beside, v)) left = minus(left, x, y);
      const at = (t) => pointAt(m.plane, [p[0] + v[0] * t, p[1] + v[1] * t]); for (const [x, y] of left) out.push({ edge, use: edge, len: y - x, a: at(x), b: at(y), out: m.plane.u.map((c, i) => c * o[0] + m.plane.s[i] * o[1]) });
    }
  }
  return out;
}
