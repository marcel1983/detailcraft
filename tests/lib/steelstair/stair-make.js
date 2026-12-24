// SPDX-License-Identifier: Apache-2.0
/**
 * stair-make.js: a stair with turns, landings and storeys (gen: 2) as parts, and what the railings, the joints, the drawings and the check hook on to. Host-free. Millimetres.
 *
 *   build2(rec, { profileOf, steel }) → G, or { error }     steel(member id, point) → the model's part of that member near the point (stair-joint-ends.js), when joints go to it
 *     parts, welds, bolts, problems   as steelstair.js build(): `hard` problems leave something unmade
 *     rec, going, pitch, k, half, storeys, flights, landings (stair-path.js solve2, with what stair-steps.js and stair-landing.js added), top
 *     steps   [{ flight, n, j, front, back, top, level, key }]     along the climb from the flight's first nosing; level = a level piece at a landing, not a step
 *     fill    [{ of, step, m3, kgm3 }]                             concrete in pans; not steel, in no list of parts
 *     lines   { stringers: [{ key (a part), flight, side, p, q }], nosings: [{ flight, p, q, k }], landings: [{ land, a, b }] }     center lines, in the model
 *     edges   [{ key, chain ('L' | 'R'), of (flight or landing id), kind ('flight' | 'landing'), side, pts: [[x, y, z] …], out: [x, y, 0], beam (a part), open (nothing of the stair beyond it) }]
 *             the edges of the walking surface to be guarded, up the stair; chain L is on the left going up, R on the right; each edge starts where the one before it ends, or next to it
 *     supports [{ key, land | flight, kind ('floor' | 'floor-edge' | 'post' | 'post-on-landing' | 'hanger' | 'wall' | 'structure'), p, beam (the part that comes down there), on }]
 *     rooms   [{ key, kind ('end' | 'bend' | 'gusset'), flight, side, part, to (a part, or 'floor' | 'floor-edge'), p, dir, gap }]     where a joint goes and the room left for it
 *     clips   how many grating clips; stats { risers, treadCount, flights, landings, height, run, width, fillKg, fillM3, size: { l, w } }
 *   outline2(rec, profileOf)  → { lines: [[p, q]] , box: [x0, y0, x1, y1] }      the stair as a few lines, for a ghost, without making its steel
 */
import { solve2, lane, spot } from './stair-path.js';
import { sizesOf, makeKit, r1 } from './stair-kit.js';
import { makeFlight } from './stair-steps.js';
import { makeLanding } from './stair-landing.js';
import { MORE } from './stair-more.js';

export function build2(rec, { profileOf = () => null, steel = null } = {}) {
  const Z = sizesOf(rec, profileOf), so = solve2(rec, Z);
  const G = { rec, gen: 2, ...so, parts: [], welds: [], bolts: [], steps: [], fill: [], clips: 0, lines: { stringers: [], nosings: [], landings: [] }, edges: [], supports: [], rooms: [], Z, steel };
  if (!Z.p) G.problems.push({ code: 'stringer', fills: { name: rec.stringer }, hard: true });
  else if (!['C', 'PL', 'RHS', 'I'].includes(Z.kind)) G.problems.push({ code: 'stringer-kind', fills: { name: rec.stringer }, hard: true });
  else if (!Z.two && !['RHS', 'I'].includes(Z.kind)) G.problems.push({ code: 'central-section', fills: { name: rec.stringer }, hard: true });
  const stop = G.problems.some((p) => p.hard);
  if (!stop) {
    const kit = makeKit(rec, G, profileOf);
    for (const f of G.flights) makeFlight(kit, G, f, Z);
    for (const l of G.landings) makeLanding(kit, G, l, Z);
    hooks(kit, G, Z);
    for (const m of MORE) if (m.make && rec[m.key] !== undefined) m.make(rec, G, kit);
  }
  return { ...G, stats: statsOf(G) };
}

function hooks(kit, G, Z) {
  const { rec } = kit, W2 = Z.two ? G.half : rec.width / 2, g = G.going;
  for (const f of G.flights) {
    const P = (a, c, z) => kit.W(lane(f, a, c), z), [hx, hy] = kit.H(f.q), E = (f.risers - 1) * g, zE = f.z1, below = G.landings.find((l) => l.id === f.below), above = G.landings.find((l) => l.id === f.above);
    G.lines.nosings.push({ flight: f.id, p: P(0, 0, f.z0 + f.riser), q: P(E, 0, zE), k: f.k });
    for (const q of f.pieces) {
      const c = q.sg * (rec.width / 2 + Z.sw / 2), z = (a) => q.z0 + (a - q.a0) * q.dz / q.da;
      G.lines.stringers.push({ key: q.key, flight: f.id, side: q.side, p: P(q.from, c, z(q.from)), q: P(q.to, c, z(q.to)) });
    }
    for (const side of Z.two ? ['L', 'R'] : ['C']) {
      const mine = f.pieces.filter((q) => q.side === side); if (!mine.length) continue;
      const c = mine[0].sg * (rec.width / 2 + Z.sw / 2), low = mine.reduce((a, b) => (b.from < a.from ? b : a)), high = mine.reduce((a, b) => (b.to > a.to ? b : a)), z = (q, a) => q.z0 + (a - q.a0) * q.dz / q.da;
      if (!(below?.through && below.turn === 'on')) {
        const p = P(low.from, c, z(low, low.from)), to = below ? (below.through ? below.beams.F : headOf(below, 'before')) : 'floor';
        G.rooms.push({ key: low.key + ':lo', kind: 'end', flight: f.id, side, part: low.key, to, p, dir: kit.vec([-hx, -hy, 0]), gap: below ? rec.fit : 0 });
        if (!below) G.supports.push({ key: low.key + ':lo', flight: f.id, kind: 'floor', p, beam: low.key, on: null });
      }
      if (!(above?.through && above.turn === 'on')) {
        const p = P(high.to, c, z(high, high.to)), to = above ? (above.through ? above.beams.F : above.beams.N) : 'floor-edge';
        G.rooms.push({ key: high.key + ':hi', kind: 'end', flight: f.id, side, part: high.key, to, p, dir: kit.vec([hx, hy, 0]), gap: rec.fit });
        if (!above) G.supports.push({ key: high.key + ':hi', flight: f.id, kind: 'floor-edge', p, beam: high.key, on: null });
      }
      for (const q of mine) if (/[ab]$/.test(q.key)) { const up = q.key.endsWith('b'), a = up ? q.from : q.to; G.rooms.push({ key: q.key + ':bend', kind: 'bend', flight: f.id, side, part: q.key, to: q.key.slice(0, -1), p: P(a, c, z(q, a)), dir: kit.vec([hx, hy, 0]), gap: 0 }); }
    }
  }
  /** The beam a flight that leaves a framed landing starts from. */
  function headOf(l, _) { return l.turn === 'on' ? l.beams.F : l.turn === 'half' ? l.beams.N : l.s > 0 ? l.beams.L : l.beams.R; }
  // ---- the edges to guard, up the stair, left and right ----
  const edge = (chain, of, kind, side, pts, out, beam, open = true) => { if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < 20) return; G.edges.push({ key: of + side, chain, of, kind, side, pts, out: kit.vec(out), beam, open }); };
  for (const f of G.flights) {
    const [hx, hy] = kit.H(f.q), E = (f.risers - 1) * g, P = (a, c, z) => kit.W(lane(f, a, c), z), l = G.landings.find((q) => q.id === f.above);
    for (const [side, sg] of [['L', 1], ['R', -1]]) {
      const c = sg * W2, pts = [...(f.lo > 1 ? [P(-f.lo, c, f.z0)] : []), P(0, c, f.z0 + f.riser), P(E, c, f.z1), ...(f.hi > 1 ? [P(E + f.hi, c, f.z1)] : [])];
      edge(side, f.id, 'flight', side, pts, [-hy * sg, hx * sg, 0], Z.two ? f.id + 'stringer' + side : null);
    }
    if (!l) continue;
    const Q = (u, v) => kit.W(spot(l, u, v), l.z), [x, y] = kit.H(l.q), out = (u, v) => [x * u - y * v, y * u + x * v, 0], D = l.D, B = l.beams, two = 2 * G.half + rec.gap;
    const add = (chain, side, a, b, o, beam) => edge(chain, l.id, 'landing', side, [Q(...a), Q(...b)], out(...o), beam);
    if (l.turn === 'on') { add('L', 'left', [0, W2], [D, W2], [0, 1], B.L); add('R', 'right', [0, -W2], [D, -W2], [0, -1], B.R); }
    else if (l.turn === 'quarter') {
      const s = l.s, inn = s > 0 ? 'L' : 'R', far = s > 0 ? 'R' : 'L', c0 = D - 2 * G.half, S = s > 0 ? B.L : B.R, O = s > 0 ? B.R : B.L;
      add(inn, 'inner', [0, s * W2], [c0, s * W2], [0, s], S);
      add(far, 'outer', [0, -s * W2], [D, -s * W2], [0, -s], O); add(far, 'far', [D, -s * W2], [D, s * W2], [1, 0], B.F);
    } else {   // half a turn, or the landing at the top
      const s = l.s, inn = s > 0 ? 'L' : 'R', far = s > 0 ? 'R' : 'L', wide = l.v1 - l.v0 > 2 * G.half + 1, vEnd = wide ? s * (two + W2) : s * W2, S = s > 0 ? B.L : B.R, O = s > 0 ? B.R : B.L;
      if (wide) add(inn, 'near', [0, s * W2], [0, l.before ? s * (two - W2) : vEnd], [-1, 0], l.through ? null : B.N);
      add(far, 'outer', [0, -s * W2], [D, -s * W2], [0, -s], O);
      if (l.kind === 'top') {   // the floor it leads to is beyond one of its sides: which one is for the person to say. Its side goes on from the near edge, as one line
        G.edges.push({ key: l.id + 'far', chain: far, of: l.id, kind: 'landing', side: 'far', pts: [Q(D, -s * W2), Q(D, vEnd)], out: kit.vec(out(1, 0)), beam: B.F, open: false });
        add(inn, 'side', [0, vEnd], [D, vEnd], [0, s], S);
      } else { add(far, 'far', [D, -s * W2], [D, vEnd], [1, 0], B.F); add(far, 'side', [D, vEnd], [0, vEnd], [0, s], S); }
    }
    G.lines.landings.push({ land: l.id, a: Q(0, (l.v0 + l.v1) / 2), b: Q(D, (l.v0 + l.v1) / 2) });
  }
}

function boxOf(G) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const take = ([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const f of G.flights) { const E = (f.risers - 1) * G.going; for (const a of [-f.lo, E + f.hi]) for (const c of [-G.half, G.half]) take(lane(f, a, c)); }
  for (const l of G.landings) for (const u of [0, l.D]) for (const v of [l.v0, l.v1]) take(spot(l, u, v));
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : [0, 0, 0, 0];
}

function statsOf(G) {
  const [x0, y0, x1, y1] = boxOf(G), m3 = G.fill.reduce((a, f) => a + f.m3, 0), run = Math.max(0, ...G.flights.map((f) => (f.risers - 1) * G.going));
  return { risers: G.flights.reduce((a, f) => a + f.risers, 0), treadCount: G.steps.filter((s) => !s.level).length, flights: G.flights.length, landings: G.landings.length, height: G.rec.storeys.reduce((a, s) => a + s.rise, 0), run, width: G.rec.width, fillM3: Math.round(m3 * 1e4) / 1e4, fillKg: r1(G.fill.reduce((a, f) => a + f.m3 * f.kgm3, 0)), size: { l: r1(x1 - x0), w: r1(y1 - y0), a: r1(x0), c: r1(y0) } };
}

export function outline2(rec, profileOf = () => null) {
  const G = solve2(rec, sizesOf(rec, profileOf)), c = Math.cos(rec.dir * Math.PI / 180), s = Math.sin(rec.dir * Math.PI / 180), W = (p, z) => [rec.x + c * p[0] - s * p[1], rec.y + s * p[0] + c * p[1], rec.z + z], lines = [];
  for (const f of G.flights) { const E = (f.risers - 1) * G.going, a = -f.lo, b = E + f.hi, h = G.half; for (const e of [h, -h]) lines.push([W(lane(f, 0, e), f.z0 + f.riser), W(lane(f, E, e), f.z1)]); lines.push([W(lane(f, a, h), f.z0), W(lane(f, a, -h), f.z0)], [W(lane(f, b, h), f.z1), W(lane(f, b, -h), f.z1)]); }
  for (const l of G.landings) { const q = [[0, l.v0], [l.D, l.v0], [l.D, l.v1], [0, l.v1]].map(([u, v]) => W(spot(l, u, v), l.z)); q.forEach((p, i) => lines.push([p, q[(i + 1) % 4]])); }
  return { lines, box: boxOf(G) };
}
