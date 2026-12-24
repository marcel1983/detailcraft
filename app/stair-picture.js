/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-picture.js: the picture of a stair with turns, landings and storeys in its form: a plan of one storey and an elevation of all, with dimensions, before anything is made. No DOM.
 *
 *   stairPicture(rec, G, { storey, side, say, len, room, profileOf }) → { plan, elev }     each { items, box: [x0, y0, x1, y1], unit (a letter's height) }, y down, in millimeters
 *     item = { k: 'poly' | 'line', pts, c (class: steel, tread, land, open, floor, way, axis) } | { k: 'text', x, y, s, h, anchor, turn?, c? } | { k: 'dim', a, b, off, s, turn? }
 *     side 'front' (across the first climb) | 'end' (along it);  say(key, fills) the words, len(mm) a length as the model shows it
 */
import { lane, spot, DIRS } from './steelstair/stair-path.js';

const boxOf = (items) => { const b = [Infinity, Infinity, -Infinity, -Infinity], t = (x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }; for (const i of items) if (i.k === 'text') { const w = String(i.s).length * i.h * 0.3; if (i.turn) { t(i.x - i.h, i.y - w); t(i.x + i.h, i.y + w); } else { const s = i.anchor === 'start' ? 0 : i.anchor === 'end' ? -2 * w : -w; t(i.x + s, i.y - i.h); t(i.x + s + 2 * w, i.y + i.h * 0.3); } } else for (const p of i.pts || [i.a, i.b]) t(...p); return Number.isFinite(b[0]) ? b : [0, 0, 100, 60]; };
/** A dimension: its two ends, how far off it stands, its text. Horizontal or vertical. */
function dim(items, a, b, off, s, h) {
  const flat = Math.abs(a[1] - b[1]) < 1e-6 || Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]), p = flat ? [[a[0], a[1] + off], [b[0], a[1] + off]] : [[a[0] + off, a[1]], [a[0] + off, b[1]]], tick = h * 0.35;
  items.push({ k: 'line', pts: [a, p[0]], c: 'ext' }, { k: 'line', pts: [b, p[1]], c: 'ext' }, { k: 'line', pts: p, c: 'dim' }, ...p.map(([x, y]) => ({ k: 'line', pts: [[x - tick, y + tick], [x + tick, y - tick]], c: 'dim' })));
  const m = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]; items.push(flat ? { k: 'text', x: m[0], y: m[1] - h * 0.35, s, h, anchor: 'middle' } : { k: 'text', x: m[0] - h * 0.35, y: m[1], s, h, anchor: 'middle', turn: true });
}

export function stairPicture(rec, G, { storey = 1, side = 'front', say, len, room = null, profileOf = () => null }) {
  const high = (z) => (z + rec.z < -0.5 ? '−' : '+') + len(Math.abs(z + rec.z));   // a level of the building, with its sign
  return { plan: plan(rec, G, storey, say, len, high), elev: elevation(rec, G, side, len, room, profileOf, high) };
}

/** The railing's lines and posts of one storey, in the stair's own axes in plan. */
function railLines(rec, G, storey) {
  const s0 = G.storeys[storey - 1], c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), own = (p) => [c * (p[0] - rec.x) + s * (p[1] - rec.y), -s * (p[0] - rec.x) + c * (p[1] - rec.y)], out = [], here = (z) => z - rec.z > s0.s0 - 1 && z - rec.z < s0.s1 + 1;
  if (!s0) return out;
  for (const [st, posts] of [...(G.railing?.runs || []).map((r) => [r.strip, r.posts]), ...(G.railing?.hands || []).map((h) => [h.strip, []])]) {
    const pts = []; for (const [i, v] of st.V.entries()) { if (here(v.p[2])) pts.push(own(v.p)); else if (pts.length) break; if (i > 500) break; }
    if (pts.length > 1) out.push({ pts, posts: posts.map((S) => st.at(Math.max(0, Math.min(st.len, S))).p).filter((p) => here(p[2])).map(own) });
  }
  return out;
}

function plan(rec, G, storey, say, len, high) {
  const items = [], g = G.going, flights = G.flights.filter((f) => f.storey === storey), lands = G.landings.filter((l) => l.storey === storey || (l.id === 'T' + (storey - 1))), flat = ([a, b]) => [a, -b], poly = (pts, c) => items.push({ k: 'poly', pts: pts.map(flat), c }), line = (pts, c) => items.push({ k: 'line', pts: pts.map(flat), c });
  const all = [...flights.flatMap((f) => [lane(f, -f.lo, G.half), lane(f, -f.lo, -G.half), lane(f, (f.risers - 1) * g + f.hi, G.half), lane(f, (f.risers - 1) * g + f.hi, -G.half)]), ...lands.flatMap((l) => [[0, l.v0], [l.D, l.v0], [0, l.v1], [l.D, l.v1]].map(([u, v]) => spot(l, u, v)))].map(flat);
  if (!all.length) return { items, box: [0, 0, 100, 60], unit: 10 };
  const X = all.map((p) => p[0]), Y = all.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), h = Math.max(x1 - x0, y1 - y0, 1500) / 30;
  for (const l of lands) { poly([[0, l.v0], [l.D, l.v0], [l.D, l.v1], [0, l.v1]].map(([u, v]) => spot(l, u, v)), l.storey === storey ? 'land' : 'under'); const m = flat(spot(l, l.D / 2, (l.v0 + l.v1) / 2)); if (l.storey === storey) { const s = say('stair.sc.pic.land', { n: l.n }), wide = DIRS[l.q][0] ? l.D : l.v1 - l.v0, k = Math.min(h * 0.9, wide / (0.6 * s.length)); items.push({ k: 'text', x: m[0], y: m[1], s, h: k, anchor: 'middle' }, { k: 'text', x: m[0], y: m[1] + k * 1.3, s: high(l.z), h: k, anchor: 'middle' }); } }
  for (const f of flights) {
    const E = (f.risers - 1) * g, W = rec.width / 2;
    for (const e of G.Z.two ? [1, -1] : []) poly([[-f.lo, W], [E + f.hi, W], [E + f.hi, G.half], [-f.lo, G.half]].map(([a, c]) => lane(f, a, e * c)), 'steel');
    if (!G.Z.two) poly([[-f.lo, G.Z.sw / 2], [E + f.hi, G.Z.sw / 2], [E + f.hi, -G.Z.sw / 2], [-f.lo, -G.Z.sw / 2]].map(([a, c]) => lane(f, a, c)), 'steel');
    for (let j = 0; j < f.risers; j++) line([lane(f, j * g, W), lane(f, j * g, -W)], 'tread');
    const to = E + Math.min(200, g * 0.6), A = lane(f, -Math.min(120, g * 0.4), 0), B = lane(f, to, 0), [dx, dy] = DIRS[f.q]; line([A, B], 'way'); line([[B[0] - dx * h - dy * h * 0.5, B[1] - dy * h + dx * h * 0.5], B, [B[0] - dx * h + dy * h * 0.5, B[1] - dy * h - dx * h * 0.5]], 'way');
    const m = flat(lane(f, E * 0.5, W * 0.5)); items.push({ k: 'text', x: m[0], y: m[1] + h * 0.35, s: say('stair.sc.pic.flight', { n: f.n, r: f.risers }), h: h * 0.9, anchor: 'middle', halo: true, ...(f.q % 2 ? { turn: true } : {}) });
  }
  for (const l of railLines(rec, G, storey)) { line(l.pts, 'rail'); for (const [x, y] of l.posts) poly([[x - 30, y - 30], [x + 30, y - 30], [x + 30, y + 30], [x - 30, y + 30]], 'post'); }
  const op = rec.opening; if (op) poly([[op.a, op.c], [op.a + op.l, op.c], [op.a + op.l, op.c + op.w], [op.a, op.c + op.w]], 'open');
  // dimensions: over all under and left; the run of the first flight, the landing, the width and the gap
  const f = flights[0], E = (f.risers - 1) * g, bottom = Math.max(y1, op ? -op.c : -Infinity), left = Math.min(x0, op ? op.a : Infinity), a = flat(lane(f, 0, 0)), b = flat(lane(f, E, 0)), W = rec.width / 2, along = f.q % 2 === 0;
  if (E > 0) { if (along) dim(items, [a[0], bottom], [b[0], bottom], h * 2, `${f.risers - 1} × ${len(g)} = ${len(E)}`, h); else dim(items, [left, a[1]], [left, b[1]], -h * 2, `${f.risers - 1} × ${len(g)} = ${len(E)}`, h); }
  for (const l of lands.filter((q) => q.storey === storey).slice(0, 1)) { const p = flat(spot(l, 0, 0)), q = flat(spot(l, l.D, 0)); if (Math.abs(q[0] - p[0]) > 1) dim(items, [p[0], bottom], [q[0], bottom], h * 2, len(l.D), h); }
  dim(items, [x0, bottom], [x1, bottom], h * 4.2, len(Math.round((x1 - x0) * 10) / 10), h);
  if (along) { const p = flat(lane(f, 0, W)), q = flat(lane(f, 0, -W)); dim(items, [left, p[1]], [left, q[1]], -h * 2, len(rec.width), h); const o = flights.find((u) => u !== f && (u.q + f.q) % 2 === 0 && Math.abs(flat(lane(u, 0, 0))[1] - a[1]) > rec.width * 0.6); if (o && rec.gap > 0) { const s = Math.sign(flat(lane(o, 0, 0))[1] - a[1]), y2 = a[1] + s * G.half; dim(items, [left, y2], [left, y2 + s * rec.gap], -h * 2, len(rec.gap), h); } }
  dim(items, [left, y0], [left, y1], -h * 4.2, len(Math.round((y1 - y0) * 10) / 10), h);
  return { items, box: boxOf(items), unit: h };
}

function elevation(rec, G, side, len, room, profileOf, high) {
  const items = [], c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), I = side === 'end' ? 1 : 0, F = side === 'end' ? 0 : 1, sg = side === 'end' ? -1 : 1;
  const own = (p) => [c * (p[0] - rec.x) + s * (p[1] - rec.y), -s * (p[0] - rec.x) + c * (p[1] - rec.y), p[2] - rec.z], flat = (q) => [sg * q[I], -q[2]], shapes = [], secs = new Map();
  for (const p of G.parts) {
    const pr = secs.get(p.profileName) ?? secs.set(p.profileName, profileOf(p.profileName)).get(p.profileName); if (!pr) continue;
    if (p.markAs === 'hr' && (p.line || !/(top|low|mid|post|bar|cable|panel|side|toe|hand)\d+$/.test(p.key))) {   // a bent rail by its middle line; caps, brackets and sleeves are too small to show
      if (p.line) { const m = p.line.pts.map((q) => flat(own(q))); shapes.push({ pts: m, k: 'line', c: 'rail', far: own(p.line.pts[0])[F] }); } continue;
    } const a = own(p.start), b = own(p.end), plate = pr.kind === 'PL';
    if (p.type === 'plate' && !/stringer/.test(p.key)) {   // a tread, a deck, a riser: its edge as a line
      const A = flat(a), B = flat(b), far = (a[F] + b[F]) / 2; if (Math.hypot(A[0] - B[0], A[1] - B[1]) > 60 && !p.bends) shapes.push({ pts: [A, B], k: 'line', c: 'plate', far });
      else if (p.bends || plate) { const st = G.steps.find((q) => q.key === p.key), f = st && G.flights.find((q) => q.id === st.flight); if (st) { const q = [lane(f, st.front, 0), lane(f, st.back, 0), lane(f, st.back, rec.width / 2), lane(f, st.front, -rec.width / 2)]; const xs = q.map((v) => sg * v[I]); shapes.push({ pts: [[Math.min(...xs), -st.top], [Math.max(...xs), -st.top]], k: 'line', c: 'plate', far }); } }
      continue;
    }
    const A = flat(a), B = flat(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = (plate ? pr.b : pr.depth) / 2, up = p.type === 'column';
    if (L < 30) { const w = (plate ? pr.t : pr.width) / 2; shapes.push({ pts: [[A[0] - w, A[1] - d], [A[0] + w, A[1] - d], [A[0] + w, A[1] + d], [A[0] - w, A[1] + d]], k: 'poly', c: up ? 'post' : 'steel', far: (a[F] + b[F]) / 2 }); continue; }
    const n = [-(B[1] - A[1]) / L * d, (B[0] - A[0]) / L * d], cut = (P, pl) => { const N = pl && [c * pl.n[0] + s * pl.n[1], -s * pl.n[0] + c * pl.n[1], pl.n[2]], N2 = N && [sg * N[I], -N[2]], dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], k = N2 && N2[0] * dir[0] + N2[1] * dir[1], Q = pl && flat(own(pl.p)); return [1, -1].map((e) => { const X = [P[0] + e * n[0], P[1] + e * n[1]]; if (!pl || Math.abs(k) < 0.1) return X; const t = ((Q[0] - X[0]) * N2[0] + (Q[1] - X[1]) * N2[1]) / k; return [X[0] + dir[0] * t, X[1] + dir[1] * t]; }); };
    const [a1, a2] = cut(A, p.planes?.start), [b1, b2] = cut(B, p.planes?.end); shapes.push({ pts: [a1, b1, b2, a2], k: 'poly', c: up ? 'post' : /tread/.test(p.key) ? 'small' : 'steel', far: (a[F] + b[F]) / 2 });
  }
  shapes.sort((p, q) => sg * (q.far - p.far)); items.push(...shapes.map(({ far, ...q }) => q));
  if (!items.length) return { items, box: [0, 0, 100, 60], unit: 10 };
  const b0 = boxOf(items), wide = b0[2] - b0[0], tall = b0[3] - b0[1], h = Math.max(wide, tall, 1500) / 32, x0 = b0[0], x1 = b0[2], op = rec.opening;
  // the floors, with the slab round the opening where one is given
  for (const [i, z] of [0, ...G.storeys.map((q) => q.s1)].entries()) {
    const y = -z, [o0, o1] = op ? (I ? [op.c, op.c + op.w] : [op.a, op.a + op.l]) : [], w = h * 5;
    items.push({ k: 'line', pts: [[x0 - w, y], [i && op ? Math.min(sg * o0, sg * o1) : x1 + w, y]], c: 'floor' }); if (i && op) { items.push({ k: 'line', pts: [[Math.max(sg * o0, sg * o1), y], [x1 + w, y]], c: 'floor' }); for (const [p, q] of [[x0 - w, Math.min(sg * o0, sg * o1)], [Math.max(sg * o0, sg * o1), x1 + w]]) if (op.slab && q > p) items.push({ k: 'poly', pts: [[p, y], [q, y], [q, y + op.slab], [p, y + op.slab]], c: 'slab' }); }
    items.push({ k: 'text', x: x1 + w, y: y - h * 0.3, s: high(z), h, anchor: 'start' });
  }
  for (const q of G.storeys) { dim(items, [x0, -q.s0], [x0, -q.s1], -h * 5.4, len(q.s1 - q.s0), h); const y = -(q.s0 + q.s1) / 2; if (G.storeys.length <= 12) items.push({ k: 'text', x: x0 - h * 2.2, y, s: `${q.N} × ${len(Math.round(q.riser * 10) / 10)}`, h: h * 0.9, anchor: 'middle', turn: true }); }
  const head = room?.head; if (head && head.at) { const f = head.tread && G.flights.find((q) => q.n === head.at); if (f) { const p = lane(f, (head.tread - 1) * G.going, 0), X = sg * p[I], z = f.z0 + head.tread * f.riser, bad = head.need && head.v < head.need - 0.5; items.push({ k: 'line', pts: [[X, -z], [X, -z - head.v]], c: bad ? 'bad' : 'head' }, { k: 'text', x: X + h * 0.4, y: -z - head.v / 2, s: len(head.v), h, anchor: 'start', c: bad ? 'bad' : 'head', halo: true }); } }
  return { items, box: boxOf(items), unit: h };
}
