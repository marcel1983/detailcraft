/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-room.js: a stair with turns, landings and storeys against what is round it: the headroom over it, the opening it goes through, the levels it goes between, the steel its
 * landings are to be held by. No DOM. Millimeters. build.js asks for each such stair, the form (stair-dlg-ui.js) for one that is not in the model yet.
 *
 *   roomOf(rec, G, { id, parts, levels })  → { problems: [{ code, fills }], head: { v, need, flight, tread, under } | null, headRule (mm or null), opening: 'none' | 'ok' | 'bad', levels: 'typed' | 'ok' | 'off', carried: [{ land, v }] }
 *     G = steelstair/stair-make.js build2(rec); parts = the parts of the model as built (part.stair === id is this stair, left out: its own steel comes from G)
 *   nearSteel(rec, G, land, parts, far)    → [{ id (a member), part, v }] the steel within `far` of a landing's frame, the nearest first, 10 at most: what it may be held by
 *   nearHead(points, parts, far)             → the same for points of the stair: the top of a flight, the tops of the hangers (its joints: steelstair/stair-joint-rec.js)
 *   openingFor(rec, G)                     → the smallest opening the stair's steel goes through, one for all its floors, with the edge gap kept
 *
 * Headroom is measured plumb, from the line of the nosings and from the landings up to the steel over them: every part as the box round its section, a bent plate as the boxes
 * round its flat pieces. It is taken at three places across the width. A post or a hanger that stands on the way is no headroom. What the model does not hold as steel (slabs,
 * ceilings, pipes) is not seen, but for the slab round the opening, whose thickness is typed.
 */
import { frame, add, mul, sub, dot } from './geom.js';
import { getProfile } from './profiles.js';
import { lane, spot } from './steelstair/stair-path.js';
import { moreRule } from './steelstair/stair-rules.js';

const r1 = (v) => Math.round(v * 10) / 10;

/** The boxes round a part: [{ o, x, u, v, len, w, d }], along its line. */
function boxes(p, w, d) {
  const f = p.frame || frame(p.start, p.end, p.rotation), L = p.length ?? f.len, one = (o, x, v, len) => ({ o, x, u: f.u, v, len, w: w / 2, d: d / 2 });
  const o = add(f.o, mul(f.v, p.voff || 0)), list = Array.isArray(p.bends) ? p.bends : p.bends?.list;
  if (!list?.length) return [one(o, f.x, f.v, L)];
  const out = []; let at = o, x = f.x, v = f.v, s = 0;
  for (const b of list) {
    const arc = ((b.r ?? d) + d / 2) * Math.abs(b.angle) * Math.PI / 180, run = b.at - arc / 2 - s; out.push(one(at, x, v, run));
    const T = ((b.r ?? d) + d / 2) * Math.tan(Math.abs(b.angle) * Math.PI / 360), c = Math.cos(b.angle * Math.PI / 180), q = Math.sin(b.angle * Math.PI / 180), X = add(mul(x, c), mul(v, q)), V = sub(mul(v, c), mul(x, q));
    at = add(add(at, mul(x, run + T)), mul(X, T)); x = X; v = V; s = b.at + arc / 2;
  }
  out.push(one(at, x, v, L - s)); return out;
}
/** Where a plumb line up from p enters a box: the height over p, or null. */
function above(b, p) {
  const q = sub(p, b.o); let lo = 0, hi = Infinity;
  for (const [e, a, z] of [[b.x, 0, b.len], [b.u, -b.w, b.w], [b.v, -b.d, b.d]]) {
    const s = dot(q, e), k = e[2];
    if (Math.abs(k) < 1e-9) { if (s < a || s > z) return null; continue; }
    const t0 = (a - s) / k, t1 = (z - s) / k; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  }
  return hi > lo ? lo : null;
}
const reach = (b) => [0, 1, 2].map((i) => { const c = b.o[i] + b.x[i] * b.len / 2, h = Math.abs(b.x[i]) * b.len / 2 + Math.abs(b.u[i]) * b.w + Math.abs(b.v[i]) * b.d; return [c - h, c + h]; });

const away = (b, p) => { const d = sub(p, b.o), o = (v, a, z) => Math.max(a - v, 0, v - z); return Math.hypot(o(dot(d, b.x), 0, b.len), o(dot(d, b.u), -b.w, b.w), o(dot(d, b.v), -b.d, b.d)); };
const boxesOf = (p) => (p.profile.kind === 'PL' ? boxes(p, p.profile.b, p.profile.t) : boxes(p, p.profile.width, p.profile.depth));

export function nearSteel(rec, G, land, parts, far = 1500) {
  const c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), W = (p, z) => [rec.x + c * p[0] - s * p[1], rec.y + s * p[0] + c * p[1], rec.z + z], pts = [];
  for (const i of [0, 0.25, 0.5, 0.75, 1]) for (const [u, v] of [[land.D * i, land.v0], [land.D * i, land.v1], [0, land.v0 + (land.v1 - land.v0) * i], [land.D, land.v0 + (land.v1 - land.v0) * i]]) for (const z of [land.beamTop, land.beamBottom]) pts.push(W(spot(land, u, v), z));
  return nearHead(pts, parts, far);
}
export function nearHead(pts, parts, far = 1500) {
  const best = new Map();
  const lim = [0, 1, 2].map((k) => [Math.min(...pts.map((p) => p[k])) - far - 600, Math.max(...pts.map((p) => p[k])) + far + 600]);
  for (const p of parts) {
    if (!p.member || !p.profile || p.profile.kind === 'PL' || p.curve || [0, 1, 2].some((k) => Math.max(p.start[k], p.end[k]) < lim[k][0] || Math.min(p.start[k], p.end[k]) > lim[k][1])) continue;
    const v = Math.min(...boxesOf(p).flatMap((b) => pts.map((q) => away(b, q)))); if (v <= far && !(best.get(p.member)?.v <= v)) best.set(p.member, { id: p.member, part: p.id, v: r1(v) });
  }
  return [...best.values()].sort((a, b) => a.v - b.v).slice(0, 10);
}

export function roomOf(rec, G, { id = null, parts = [], levels = [], profiles = [] } = {}) {
  const problems = [], need = rec.headroom || moreRule(rec.rule).headroom || null, out = { problems, head: null, headRule: need, opening: 'none', levels: 'typed', carried: [] };
  if (!G?.parts.length) return out;
  const c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), W = (p, z) => [rec.x + c * p[0] - s * p[1], rec.y + s * p[0] + c * p[1], rec.z + z];
  // ---- the points to measure from ----
  const pts = [], g = G.going, half = rec.width / 2, cross = [half - 20, 0, 20 - half];
  for (const f of G.flights) for (let j = 1; j <= f.risers; j++) for (const e of cross) { pts.push([W(lane(f, (j - 1) * g + 1, e), f.z0 + j * f.riser), f.n, j]); if (j < f.risers) pts.push([W(lane(f, (j - 0.5) * g, e), f.z0 + (j + 0.5) * f.riser), f.n, j]); }
  for (const l of G.landings) for (let u = 150; u <= l.D - 150 + 1; u += Math.max(200, (l.D - 300) / 4)) for (let v = l.v0 + 150; v <= l.v1 - 150 + 1; v += Math.max(200, (l.v1 - l.v0 - 300) / 6)) pts.push([W(spot(l, u, v), l.z), l.n, null]);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const [p] of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const top = z1 + (need || 2032) + 500, CELL = 600, grid = new Map(), secs = new Map(), prof = (n) => { if (!secs.has(n)) secs.set(n, getProfile(n, profiles)); return secs.get(n); };
  const put = (b, what) => { const [X, Y, Z] = reach(b); if (X[1] < x0 || X[0] > x1 || Y[1] < y0 || Y[0] > y1 || Z[1] < z0 || Z[0] > top) return; const e = { b, what }; for (let i = Math.floor(Math.max(X[0], x0) / CELL); i <= Math.floor(Math.min(X[1], x1) / CELL); i++) for (let j = Math.floor(Math.max(Y[0], y0) / CELL); j <= Math.floor(Math.min(Y[1], y1) / CELL); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); } };
  const plumb = (p) => Math.hypot(p.end[0] - p.start[0], p.end[1] - p.start[1]) < 0.02 * Math.abs(p.end[2] - p.start[2]);
  for (const p of G.parts) { if (p.markAs || (p.type === 'column' && plumb(p))) continue; const q = prof(p.profileName); if (q) for (const b of boxes(p, q.kind === 'PL' ? q.b : q.width, q.kind === 'PL' ? q.t : q.depth)) put(b, null); }
  let rolled = false;
  for (const p of parts) {
    if ((id && p.stair === id) || !p.profile || !p.start) continue;
    const m = Math.max(p.profile.width || 0, p.profile.depth || 0, p.profile.b || 0) + 50;
    if (Math.max(p.start[0], p.end[0]) + m < x0 || Math.min(p.start[0], p.end[0]) - m > x1 || Math.max(p.start[1], p.end[1]) + m < y0 || Math.min(p.start[1], p.end[1]) - m > y1 || Math.max(p.start[2], p.end[2]) + m < z0 || Math.min(p.start[2], p.end[2]) - m > top) continue;
    if (p.curve) { rolled = true; continue; }
    if (plumb(p) && p.profile.kind !== 'PL') continue;
    for (const b of boxes(p, p.profile.kind === 'PL' ? p.profile.b : p.profile.width, p.profile.kind === 'PL' ? p.profile.t : p.profile.depth)) put(b, p.profileName);
  }
  const seen = (v, n, j, under) => { if (!out.head || v < out.head.v - 0.05) out.head = { v: r1(v), need: need && r1(need), at: n, tread: j, under }; };
  for (const [p, n, j] of pts) for (const { b, what } of grid.get(Math.floor(p[0] / CELL) + ',' + Math.floor(p[1] / CELL)) || []) { const h = above(b, [p[0], p[1], p[2] + 30]); if (h !== null && h > 0) seen(h + 30, n, j, what || 'stair'); }
  // ---- the opening ----
  const op = rec.opening;
  if (op) {
    out.opening = 'ok'; const inv = (p) => { const dx = p[0] - rec.x, dy = p[1] - rec.y; return [c * dx + s * dy, -s * dx + c * dy, p[2] - rec.z]; }, inside = ([a, b]) => a > op.a - 1 && a < op.a + op.l + 1 && b > op.c - 1 && b < op.c + op.w + 1;
    for (const st of G.storeys) {   // the slab round it
      const bottom = st.s1 - op.slab; if (!op.slab) break;
      for (const [p, n, j] of pts) { const q = inv(p), h = bottom - q[2]; if (h > 30 && q[2] < bottom && !inside(q)) seen(h, n, j, 'slab'); }
      const over = overhang(rec, G, st.s1 - op.slab, st.s1, op.edge, op); if (over.length) { out.opening = 'bad'; for (const o of over) problems.push({ code: 'opening-' + o.side, fills: { v: r1(o.v), at: G.storeys.length > 1 ? st.n : null } }); }
      if (!op.shaft) for (const [code, v] of [['opening-short', shortOf(G, st, op)], ['foot-over', footOver(rec, G, st, op, inv)]]) if (v > (code === 'foot-over' ? 0.5 : 25)) { out.opening = 'bad'; problems.push({ code, fills: { v: r1(v), n: st.n } }); }
    }
    if (op.shaft) { const over = overhang(rec, G, -Infinity, Infinity, op.edge, op); if (over.length && out.opening === 'ok') { out.opening = 'bad'; for (const o of over) problems.push({ code: 'shaft-' + o.side, fills: { v: r1(o.v) } }); } }
  }
  if (out.head && need && out.head.v < need - 0.5) problems.push({ code: out.head.tread ? 'headroom' : 'headroom-land', fills: { v: out.head.v, need: out.head.need, n: out.head.at, tread: out.head.tread, under: out.head.under } });
  if (rolled) problems.push({ code: 'head-rolled', fills: {} });
  // ---- the levels ----
  if (rec.lv && levels.length) {
    out.levels = 'ok'; let z = rec.z; const has = (v) => levels.some((l) => Math.abs(l.z - v) < 0.6);
    for (const [i, st] of [{ rise: 0 }, ...rec.storeys].entries()) { z += st.rise; if (!has(z)) { out.levels = 'off'; problems.push({ code: i ? 'level' : 'level-foot', fills: { n: i, z: r1(z) } }); } }
  }
  // ---- the steel the landings are to be held by ----
  const by = new Map(); for (const sp of G.supports) if (sp.kind === 'structure' && sp.on?.length) { const k = sp.land; if (!by.has(k)) by.set(k, { on: sp.on, pts: [] }); by.get(k).pts.push(sp.p); }
  if (by.size) {
    const want = new Set([...by.values()].flatMap((q) => q.on)), made = new Map(); for (const p of parts) if (p.member && want.has(p.member)) { if (!made.has(p.member)) made.set(p.member, []); made.get(p.member).push(p); }
    for (const [land, q] of by) {
      const bs = q.on.flatMap((m) => (made.get(m) || []).flatMap((p) => boxes(p, p.profile.kind === 'PL' ? p.profile.b : p.profile.width, p.profile.kind === 'PL' ? p.profile.t : p.profile.depth))), n = G.landings.find((l) => l.id === land).n;
      if (!bs.length) { problems.push({ code: 'pick-gone', fills: { land: n } }); continue; }
      const far = Math.min(...q.pts.map((p) => Math.min(...bs.map((b) => away(b, p)))));
      out.carried.push({ land: n, v: r1(far) }); if (far > 300) problems.push({ code: 'pick-far', fills: { land: n, v: r1(far) } });
    }
  }
  return out;
}

/** The plan of the stair between two heights, in its own axes: [{ a0, a1, c0, c1, meets: the side of it that comes to the floor }]. */
function plans(rec, G, zA, zB) {
  const out = [], sd = G.Z?.sd || 250;
  for (const f of G.flights) {
    if (!f.below && f.s0 > zB - 1) continue;   // it stands on this floor: nothing of it is lower
    const E = (f.risers - 1) * G.going, at = (z) => (z - f.z0 - f.riser) / f.k, a = Math.max(-f.lo - (f.below ? 0 : G.going), at(zA) - 60 / f.k - 1), b = Math.min(E + f.hi, at(zB) + (sd + 60) / f.k * 1.2); if (!(b > a) || f.z0 > zB + 1 || f.z1 < zA - 1) continue;
    const q = [[a, G.half], [a, -G.half], [b, G.half], [b, -G.half]].map(([u, v]) => lane(f, u, v)), ends = !f.above && b > E + f.hi - 1; out.push({ box: boxOf(q), meets: ends ? f.q : null });
  }
  for (const l of G.landings) { const lowest = (l.beamBottom ?? l.z - 300); if (l.z < zA - 1 || lowest > zB + 1) continue; out.push({ box: boxOf([[0, l.v0], [l.D, l.v0], [0, l.v1], [l.D, l.v1]].map(([u, v]) => spot(l, u, v))), meets: null, floor: l.kind !== 'mid' && Math.abs(l.slab - zB) < 1 }); }
  return out;
}
const boxOf = (q) => [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
/** By how much the stair stands over the edges of an opening, each side: a0 and a1 along the first flight's climb (its foot, its end), c1 left and c0 right of it. */
function overhang(rec, G, zA, zB, edge, op) {
  const out = { foot: 0, end: 0, left: 0, right: 0 }, take = (k, v) => { out[k] = Math.max(out[k], v); };
  for (const { box: [a0, c0, a1, c1], meets, floor } of plans(rec, G, zA, zB)) { const e = (q) => (meets === q || floor ? 0 : edge); take('foot', op.a + e(2) - a0); take('end', a1 - (op.a + op.l - e(0))); take('right', op.c + e(3) - c0); take('left', c1 - (op.c + op.w - e(1))); }
  return Object.entries(out).filter(([, v]) => v > 0.5).map(([side, v]) => ({ side, v }));
}
/** How far the last flight of a storey ends short of the floor's edge it is to be fixed to, or 0. */
function shortOf(G, st, op) {
  const f = G.flights.find((q) => q.storey === st.n && !q.above); if (!f) return 0; const p = lane(f, (f.risers - 1) * G.going + f.hi, 0);
  return [op.a + op.l - p[0], op.c + op.w - p[1], p[0] - op.a, p[1] - op.c][f.q];
}
/** How far in over the opening the foot of the flight that starts on this floor stands: its anchors, or where its stringers end when it has none. */
function footOver(rec, G, st, op, inv) {
  let most = 0; for (const f of G.flights) {
    if (f.below || Math.abs(f.s0 - st.s1) > 1) continue; const from = Math.min(...f.pieces.map((q) => q.from)), at = G.bolts.filter((b) => b.kind === 'ANCHORBOLT' && b.axis[2] < -0.9).map((b) => inv(b.head)).filter((q) => Math.abs(q[2] - st.s1) < 150 && [0, 1].every((i) => Math.abs(q[i] - f.foot[i]) < G.half + 400));
    for (const [a, c] of at.length ? at : [lane(f, from, G.half), lane(f, from, -G.half)]) most = Math.max(most, Math.min(a - op.a, op.a + op.l - a, c - op.c, op.c + op.w - c));
  }
  return most;
}
export function openingFor(rec, G, { slab = 150, edge = 13, shaft = false } = {}) {
  let a0 = Infinity, c0 = Infinity, a1 = -Infinity, c1 = -Infinity; const need = rec.headroom || moreRule(rec.rule).headroom || 0, take = (q, by = 0) => { a0 = Math.min(a0, q[0] - by); c0 = Math.min(c0, q[1] - by); a1 = Math.max(a1, q[2] + by); c1 = Math.max(c1, q[3] + by); };
  for (const st of shaft ? [G.storeys[G.storeys.length - 1]] : G.storeys) {   // every floor has the same opening
    for (const { box: b, meets, floor } of plans(rec, G, shaft ? -Infinity : st.s1 - slab, shaft ? Infinity : st.s1)) { const e = (q) => (meets === q || floor ? 0 : edge); take([b[0] - e(2), b[1] - e(3), b[2] + e(0), b[3] + e(1)]); }
    // … and as much further toward the foot as the headroom under the slab's edge asks for
    if (shaft || !need) continue; for (const f of G.flights.filter((q) => q.storey === st.n)) for (let j = 1; j <= f.risers; j++) if (st.s1 - slab - (f.z0 + j * f.riser) < need && f.z0 + j * f.riser < st.s1) { const w = rec.width / 2; take(boxOf([lane(f, (j - 1) * G.going, w), lane(f, (j - 1) * G.going, -w)])); }
    for (const l of G.landings) if (l.z < st.s1 - 1 && l.z > st.s1 - slab - need) take(boxOf([[0, l.v0], [l.D, l.v0], [0, l.v1], [l.D, l.v1]].map(([u, v]) => spot(l, u, v))), edge);
  }
  if (!Number.isFinite(a0)) return null;
  const up = (v) => Math.ceil(v * 10 - 1e-6) / 10, dn = (v) => Math.floor(v * 10 + 1e-6) / 10; return { a: dn(a0), c: dn(c0), l: up(a1 - dn(a0)), w: up(c1 - dn(c0)), slab, edge, shaft };
}
