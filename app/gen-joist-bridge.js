/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-joist-bridge.js — the bridging between the joists of one bay (gen-portal-joist.js, gen-portal-cross.js): how many rows, which are bolted, and what holds their ends. No DOM. Millimeters.
 *
 *   jbt, jbu       the kind of the rows and how they are fixed: code, as SJI and OSHA have them (level and welded, but diagonal and bolted where OSHA asks for it), or all of one kind, all welded or bolted; but the
 *                  rows that OSHA asks to be diagonal and bolted stay so, and that is told; where it is only to be on the safe side, what is chosen is made, and told. A level angle is bolted, and a diagonal one bolted or welded, to a clip on the chord. The truss of an anchor is always welded
 *   level row      an angle under the top chords and one over the bottom ones, welded on site, each beside a panel point of the other chord, where no bar is in its way
 *   diagonal row   between every two joists two angles that cross back to back, bolted where they cross and at each end to a clip on the chord; which rows are so: joist-bridging.js
 *   jup            a line over the bottom chords near their first panel points, at each end, for the wind that lifts the roof (SJI 100-2020 5.12); none where an ordinary row is there
 *   anchor         the last two joists at each end of the lines are one: crossed angles at every line, and a horizontal truss of angles under their top chords from one support to the other. OSHA 1926.751
 *                  takes that as a bridging terminus point, and it needs no wall
 * A piece that goes under a chord passes clear of the bars of the web. No strength is worked out.
 *
 *   bridgeSet(B, J, len) → { name, rows, kind, … } the rows a bay needs      bridging(B, J, sec, name, list, { len, from, along, up }) → [{ s, kind }] measured from the support
 *   list: [{ key, L, no, at: its place across them, p(s, h) }], side by side; from: where along them the span begins; along: the way across them
 */
import { add, mul, mm } from './gen-kit.js';
import { bridgingRule, rowSpacing, radii } from './joist-bridging.js';

const BRIDGE = 6000, CLIP = 6, TIGHT = 400, SLIM = 200, LEVEL = 300;   // the longest piece of a row; a clip's thickness; two joists nearer than TIGHT have no room for crossed angles; the most L/r of a diagonal and of a level piece (SJI 100-2020 5.5.2)
export const COUNTS = ['code', 'own'], TYPES = ['code', 'level', 'cross'], JOINTS = ['code', 'weld', 'bolt'];
const rowKind = (r) => r.jbt || 'code', levelBolted = (r) => r.jbu === 'bolt', crossBolted = (r) => r.jbu !== 'weld';   // as the standards have it: level rows welded, diagonal ones bolted

/** The rows of a bay: as SJI and OSHA have them, or as many as asked. */
export function bridgeSet({ rec }, J, len) {
  const name = J.own ? rec.jeq : J.named.name, R = bridgingRule(name, len), most = rowSpacing(J.deep, len, radii(J.top).u), apart = J.own ? Math.max(1, Math.ceil(len / most - 1e-6) - 1) : 0;   // the angles of a bought joist are not known, only drawn
  const need = Math.max(R.rows ?? 0, apart), own = rec.jbk === 'own', must = R.kind === 'mid' && R.known && !R.safe ? 'mid' : ['all', 'first'].includes(R.kind) ? 'all' : null, held = R.kind === 'any' || (rowKind(rec) !== 'level' && crossBolted(rec)), asked = own ? rec.jbr : Math.max(need, R.rows === null && !J.own ? 2 : 1), rows = R.kind === 'mid' && (held || must || rowKind(rec) === 'code') && asked && asked % 2 === 0 ? asked + 1 : asked;   // one of them has to be by midspan
  return { ...R, held, must, name, need, asked, rows, sure: R.rows !== null && !R.past };
}

export function bridging(B, J, sec, name, list, { len, from, along, up }) {
  const { rec, K } = B, set = bridgeSet(B, J, len), n = set.rows; if (!n || list.length < 2) return [];
  const { L } = list[0], w = sec.width, wide = Math.max(sec.width, sec.depth), inner = L.tops.slice(1, -1), near = (l, s) => l.reduce((a, c) => (Math.abs(c - s) < Math.abs(a - s) ? c : a)), down = up.map((q) => -q), ry = radii(sec).min;
  const gaps = list.slice(1).map((q, i) => ({ a: list[i], b: q, g: q.at - list[i].at, i })), broad = gaps.filter((q) => q.g >= TIGHT), d = rec.cb;
  const lb = levelBolted(rec), xb = crossBolted(rec); if (((xb || set.must) && sec.depth < 2.6 * d + sec.t) || (lb && sec.width < 2.6 * d + sec.t)) { K.say('joist-bridge-small', { name: sec.name, d: mm(d) }, true); return []; }
  const far = Math.max(...gaps.map((q) => q.g)); if (far / ry > LEVEL || Math.hypot(far, J.deep) / 2 / ry > SLIM) K.say('joist-bridge-slim', { name: sec.name, l: mm(far) });
  // ---- where they are ----
  const busy = [], free = (s, h) => s - h > L.tops[0] && s + h < L.tops[L.tops.length - 1] && !busy.some((q) => s + h > q[0] && s - h < q[1]), hold = (s, h) => { busy.push([s - h, s + h]); return s; }, flat = wide / 2 + (lb ? CLIP + 62 + 0.8 * d : 5), thick = CLIP + Math.max(wide + 5, 68);   // a nut and a socket on it
  const cross = (s, first = 1) => { for (let k = 0; k < 60; k++) for (const g of [first, -first]) { const v = s + g * k * 10; if (free(v, thick)) return hold(v, thick); } return null; };   // the free place nearest to s for crossed angles
  const all = !['any', 'mid'].includes(set.kind), mid = (k) => k === (n - 1) / 2, rows = Array.from({ length: n }, (_, k) => {
    const must = set.must === 'all' || (set.must === 'mid' && mid(k)), cross = must || (rowKind(rec) === 'code' ? all || (set.kind === 'mid' && mid(k)) : rowKind(rec) === 'cross');   // what OSHA asks for stays, whatever is chosen
    return { s: from + len * (k + 1) / (n + 1), kind: cross ? 'cross' : 'level', bolted: must || (cross ? xb : lb) };
  });
  const told = () => { K.say('joist-bridges', { n }, true); return []; };
  for (const r of rows) if (r.kind === 'level') { r.top = near(L.bots, r.s); r.low = near(inner.length ? inner : L.tops, r.top); }
  const flats = rows.filter((r) => r.kind === 'level'); if (['top', 'low'].some((e) => new Set(flats.map((r) => r[e])).size < flats.length)) return told();
  for (const r of flats) { hold(r.top, flat); hold(r.low, flat); }
  for (const r of rows) if (r.kind === 'cross') { r.x = cross(r.s); if (r.x === null || Math.abs(r.x - r.s) > len / (n + 1) / 2) return told(); }
  const ups = []; if (rec.jup) for (const e of [0, 1]) {   // beside the first panel point of the bottom chord, as near as the bars let it, toward midspan
    const way = e ? -1 : 1, b = L.bots[e ? L.bots.length - 1 : 0], step = Math.abs(L.tops[1] - L.tops[0]), rise = (0.55 * J.bot.depth + w) / (J.deep - 0.45 * (J.bot.depth + J.top.depth)), off = Math.min(step / 2, step / 2 * rise + rec.jw + flat);
    if (rows.some((r) => Math.abs((r.low ?? r.x) - b) <= Math.max(step, 600))) continue; if (e && L.bots.length < 2) continue;
    const r = { s: b + way * off, kind: 'up', low: b + way * off, way }; if (!free(r.low, flat)) continue; hold(r.low, flat); ups.push(r);
  }
  const lines = [...rows, ...ups], ends = broad.length ? [...new Set([broad[0], broad[broad.length - 1]])] : [];
  for (const r of lines) if (r.kind !== 'cross') { const c = r.top ?? r.low, first = r.way || (r.low > r.top ? -1 : 1), mid = L.tops[r.way > 0 ? 1 : L.tops.length - 2]; r.x = cross(r.way && Math.abs(mid - c) < 600 ? mid : c, first); if (r.x === null || Math.abs(r.x - c) > 700) { K.say('joist-anchor-room', {}); r.x = null; } }
  const wall = (c) => rec.jw / 2 + (c.leg?.t ?? c.tf ?? c.t), e = Math.ceil(1.6 * d), S = norm3(sub3(list[0].p(1, 0), list[0].p(0, 0)));
  // ---- the level rows ----
  const tie = (k, q, s, low, way) => {   // a level angle bolted to a clip on the side of the chord, behind the leg that stands; way: the side of the joist where the angle goes on
    const chord = low ? J.bot : J.top, nn = low ? up : down, V = cross3(along, nn), F = wall(chord), a = F + 4 + e, g = (w + sec.t) / 2, y = (h) => (low ? J.deep - h : h), id = k + 'c' + q.no, on = (x, h) => add(add(q.p(s, y(h)), mul(along, way * x)), mul(V, -(sec.depth + CLIP) / 2)), h0 = legOf(chord) + 2, h1 = chord.depth + g + e;
    K.plate(id, { loop: [on(F, h0), on(a + e, h0), on(a + e, h1), on(F, h1)], n: V, t: CLIP, material: 'A36', name: 'gen.name.bridgeclip', attach: q.key }); if (J.own) K.weld(id + 'w', id, low ? q.key + 'b' : q.key, { size: 3, most: 2 });
    K.through(k + '.' + q.no, { at: add(on(a, chord.depth + g), mul(V, CLIP / 2 + sec.t)), axis: mul(V, -1), grip: sec.t + CLIP, d, hole: d + 2, on: [k, id] });
  };
  const groups = (l) => { const out = [[l[0]]]; l.slice(1).forEach((q, i) => { const c = out[out.length - 1]; c.push(q); if (i < l.length - 2 && l[i + 2].at - c[0].at > BRIDGE) out.push([q]); }); return out; };   // one ends and the next begins on the same joist
  const level = (key, l, s, low, open = true) => { const parts = groups(l); parts.forEach((c, j) => {
    const h = low ? J.deep - J.bot.depth : J.top.depth, nn = low ? up : down, end = (q, sg, past) => add(add(q.p(s, h), mul(along, sg * (past ? 80 : -5))), mul(nn, w / 2)), k = key + (low ? 'b' : 't') + (j + 1);
    K.bar(k, { type: 'brace', profile: sec.name, material: 'A36', a: end(c[0], -1, open && !j), b: end(c[c.length - 1], 1, open && j === parts.length - 1), u: nn, name: 'gen.name.bridging' });
    if (lb) { c.forEach((q, i) => tie(k, q, s, low, i && i === c.length - 1 ? -1 : 1)); return; }
    for (const q of c) K.weld(k + '.' + q.no, k, low && J.own ? q.key + 'b' : q.key, { size: 3, field: true, most: 4, ...(low && !J.own ? { of: 'b' } : {}) });   // a bought joist is one member: its bottom chord is a part of it
  }); };
  // ---- crossed angles between two joists ----
  const seats = (g) => {   // where the bolts at the ends are: [from the joist's middle, from the outside of the chord], the same above and below
    const [T, F] = [J.top, J.bot].reduce((a, c) => [Math.max(a[0], legOf(c)), Math.max(a[1], wall(c))], [0, 0]); let a = F + e + 4, h = T + e + 3;
    for (let i = 0; i < 12; i++) { const x = g - 2 * a, y = J.deep - 2 * h, l = Math.hypot(x, y), cx = x / l, cy = Math.abs(y) / l; a = F + 4 + e * cx + sec.depth / 2 * cy; h = T + 3 + e * cy + sec.depth / 2 * cx; }
    return g - 2 * a > 4 * e && J.deep - 2 * h > 2 * e ? { a, h, F, T } : null;
  };
  const xs = (key, q, s, bolts = xb) => {
    const G = seats(q.g); if (!G) { K.say('joist-bridge-steep', {}, true); return; }
    const at = (j, a, h) => add(j.p(s, h), mul(along, a)), P = { a: [at(q.a, G.a, G.h), at(q.b, -G.a, J.deep - G.h)], b: [at(q.a, G.a, J.deep - G.h), at(q.b, -G.a, G.h)] };
    for (const [k, g] of [['a', 1], ['b', -1]]) {
      const [p, z] = P[k], dir = norm3(sub3(z, p)), nn = mul(S, g), id = key + k;
      K.bar(id, { type: 'brace', profile: sec.name, material: 'A36', a: add(add(p, mul(dir, -e)), mul(nn, w / 2)), b: add(add(z, mul(dir, e)), mul(nn, w / 2)), u: nn, name: 'gen.name.bridging' });
      [[q.a, 1, k === 'b', p], [q.b, -1, k === 'a', z]].forEach(([j, way, low, c], i) => {
        const id2 = id + 'c' + (i + 1), chord = low ? J.bot : J.top, F = wall(chord), y = (h) => (low ? J.deep - h : h), on = (a, h) => add(at(j, way * a, y(h)), mul(nn, -CLIP / 2)), h0 = legOf(chord) + 2, a1 = G.a + e, h1 = Math.max(G.h + e, h0 + 30), host = low && J.own ? j.key + 'b' : j.key;
        K.plate(id2, { loop: [on(F, h0), on(a1, h0), on(a1, h1), on(F, h1)], n: S, t: CLIP, material: 'A36', name: 'gen.name.bridgeclip', attach: j.key }); if (J.own) K.weld(id2 + 'w', id2, host, { size: 3, most: 2 });
        if (!bolts) { K.weld(id + 'f' + (i + 1), id, id2, { size: 3, field: true, most: 2 }); return; }
        K.through(id + (i + 1), { at: add(c, mul(nn, sec.t)), axis: mul(nn, -1), grip: sec.t + CLIP, d, hole: d + 2, on: [id, id2] });
      });
    }
    if (!bolts) { K.weld(key + 'm', key + 'a', key + 'b', { size: 3, field: true, most: 2 }); return; }
    K.through(key + 'm', { at: add(mul(add(P.a[0], P.a[1]), 0.5), mul(S, sec.t)), axis: mul(S, -1), grip: 2 * sec.t, d, hole: d + 2, on: [key + 'a', key + 'b'] });
  };
  lines.forEach((r, k) => {
    const key = name + '.' + (r.kind === 'up' ? 'u' + (r.way > 0 ? 1 : 2) : k + 1);
    if (r.kind === 'level') level(key, list, r.top, 0); if (r.kind !== 'cross') level(key, list, r.low, 1); if (r.x === null) return;
    for (const q of r.kind === 'cross' ? broad : ends) xs(key + '.x' + (q.i + 1), q, r.x, r.kind === 'cross' ? r.bolted : xb);
    if (r.kind === 'cross') for (const q of gaps) if (!broad.includes(q)) { K.say('joist-bridge-tight', { l: mm(q.g) }); level(key + '.s' + (q.i + 1), [q.a, q.b], near(L.bots, r.x), 0, false); level(key + '.s' + (q.i + 1), [q.a, q.b], near(inner.length ? inner : L.tops, r.x), 1, false); }
  });
  // ---- the truss that holds the last two joists together ----
  const shut = [...flats.map((r) => r.top), ...((rowKind(rec) !== 'code' || lb) && broad.length < gaps.length ? rows.filter((r) => r.kind === 'cross').map((r) => near(L.bots, r.x)) : [])];   // also the level pieces that a crossed row has between two close joists
  for (const q of ends) truss(B, J, sec, name + '.h' + (q.i + 1), q, { L, bars: shut.map((s) => [s - flat, s + flat]), xs: lines.map((r) => r.x).filter((x) => x !== null), seat: seats(q.g), along, down, ry, shared: ends.length > 1 && ends[0].b === ends[1].a ? ends[0].b : null });
  if (!ends.length) K.say('joist-anchor-room', {});
  return lines.map((r) => ({ s: Math.round(((r.kind === 'cross' ? r.x : r.top ?? r.low) - from) * 10) / 10, kind: r.kind, bolted: r.bolted ?? lb })).sort((a, b) => a.s - b.s);
}

/**
 * Angles that go to and fro under the top chords of two joists, from one support to the other: as few as are not too slender and leave little out. They meet a chord where the bars of its web are away from it,
 * do not cross a level row (`bars`), and pass the crossed angles of a line (`xs`) only where those are lower.
 */
function truss({ rec, K }, J, sec, name, { a, b, g }, { L, bars, xs, seat, along, down, ry, shared }) {
  const w = sec.depth, long = SLIM * ry, F = rec.jw / 2 + (J.top.leg?.t ?? J.top.tf ?? J.top.t) + 8; if (g >= long * 0.97) { K.say('joist-anchor-slim', { name: sec.name, l: mm(g) }); return; }
  const most = Math.sqrt(long * long - g * g), last = L.tops.length - 1, step = L.tops[1] - L.tops[0], low = J.top.depth + sec.width, ht = 0.45 * J.top.depth, hb = J.deep - 0.45 * J.bot.depth, side = step / 2 * (1 - (low - ht) / (hb - ht)) - rec.jw / 2 - 5;   // how far from a panel point of the bottom chord the bars leave room under the top one
  const pitch = seat ? (J.deep - 2 * seat.h) / (g - 2 * seat.a) : 0, clear = seat ? seat.a + (low + 5 + w / 2 * Math.hypot(1, pitch) - seat.h) / pitch : 0, thick = sec.width + CLIP + 3;   // nearer to a joist than `clear` the crossed angles are as high as these
  const passes = (s0, s1, half) => xs.every((x) => { if (x + thick < s0 - half || x - thick > s1 + half) return true; const l = s1 - s0, at = (s) => g * (s - s0) / l, more = w / 2 * Math.hypot(g, l) / l; return at(x - thick) - more >= clear && at(x + thick) + more <= g - clear; });
  const marks = [[-Infinity, L.tops[0]], ...[...bars].sort((p, q) => p[0] - q[0]), [L.tops[last], Infinity]]; let on = 0, n = 0;
  marks.slice(1).forEach((z, i) => {
    const lo = marks[i][1], hi = z[0], off = Array.from({ length: 7 }, (_, k) => (k - 3) * side / 4), sites = L.bots.flatMap((v) => off.map((o) => ({ s: v + o, o: Math.abs(o) }))).filter((q) => q.s > lo && q.s < hi).sort((p, q) => p.s - q.s), runs = []; if (hi - lo < 150) return;
    for (const p of sites) for (const q of sites) {
      const l = q.s - p.s; if (l < 60 || l > most) continue; const cos = g / Math.hypot(g, l), tan = l / g, half = w / 2 / cos + F * tan; if (p.s - half < lo || q.s + half > hi || Math.max(p.o, q.o) > side - w / 2 / cos - rec.jw / 2 * tan || !passes(p.s, q.s, half)) continue;
      runs.push({ s0: p.s, s1: q.s, half, own: 1 + (l / most) ** 2 / 2 });
    }
    runs.sort((p, q) => q.s0 - p.s0);
    runs.forEach((r, k) => { r.best = 2 * (hi - r.s1) / step; r.next = null; for (let m = 0; m < k; m++) { const q = runs[m]; if (q.s0 - r.s1 < r.half + q.half + 3) continue; const v = 2 * (q.s0 - r.s1) / step + q.best; if (v < r.best) { r.best = v; r.next = q; } } r.best += r.own; });
    let r = runs.reduce((p, q) => (!p || q.best + 2 * (q.s0 - lo) / step < p.best + 2 * (p.s0 - lo) / step ? q : p), null); if (!r) { if (hi - lo > 1.5 * step) K.say('joist-anchor-room', {}); return; }
    for (; r; r = r.next) {
      const [p, q] = on ? [b, a] : [a, b], P = p.p(r.s0, J.top.depth), Q = q.p(r.s1, J.top.depth), dir = norm3(sub3(Q, P)), c = Math.abs(dot3(dir, along)), past = (j) => (j === shared ? -3 - w / 2 * Math.sqrt(1 - c * c) : F) / c, key = name + '.' + (++n);   // three joists: the two trusses meet under the middle one
      K.bar(key, { type: 'brace', profile: sec.name, material: 'A36', a: add(add(P, mul(dir, -past(p))), mul(down, sec.width / 2)), b: add(add(Q, mul(dir, past(q))), mul(down, sec.width / 2)), u: down, name: 'gen.name.bridging' });
      for (const j of [a, b]) K.weld(key + '.' + j.no, key, j.key, { size: 3, field: true, most: 4 }); on = 1 - on;
    }
  });
}
const legOf = (c) => { const l = c.leg || c, t = l.t ?? l.tf; return t + (l.ri ?? l.r ?? t); };
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm3 = (a) => mul(a, 1 / Math.hypot(...a)), cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** What is said of the bridging of all the bays. */
export function sayBridging(B, J, bays) {
  const { rec, K } = B, sets = [...new Set(bays.map((l) => Math.round(l)))].map((l) => ({ l, ...bridgeSet(B, J, l) })), M = (l) => String(Math.round(l / 10) / 100);
  if (!sets.some((q) => q.rows)) { K.say('joist-no-bridge', {}); return; }
  for (const q of sets) {
    const l = M(q.l); if (!q.rows) continue;
    if (q.past) K.say('joist-bridge-past', { name: q.name, l, most: M(q.most * 304.8) }); else if (!q.sure) K.say(J.own ? 'joist-bridge-own' : 'joist-bridge-unknown', { ...(J.own ? {} : { name: q.name }), n: q.rows, l });
    else if (q.rows < q.need) K.say('joist-bridge-few', { n: q.rows, need: q.need, name: q.name, l }); else K.say('joist-bridge-rows', { n: q.rows, name: q.name, l });
    if (q.long) K.say('joist-bridge-long', { name: q.name, l, most: M(q.long) });
    if (!q.held && q.must) K.say('joist-bridge-fixed-' + q.must, { l });
    if (!q.held && !q.must) K.say(q.kind === 'other' ? 'joist-bridge-other-own' : 'joist-bridge-not-safe', { l }); else if (q.safe) K.say('joist-bridge-long-mid', { l }); else if (q.kind === 'mid') K.say(q.known ? 'joist-bridge-mid' : 'joist-bridge-safe', { l }); else if (q.kind !== 'any') K.say('joist-bridge-' + q.kind, { l });
  }
  if (!K.problems.some((q) => /^joist-anchor/.test(q.code))) K.say('joist-bridge-end', {}); if (!rec.jup) K.say('joist-no-uplift', {}); if (!J.own) K.say('joist-bridge-low', {});
}
