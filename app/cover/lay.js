/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; the app words them */
/**
 * cover/lay.js — how the sheets lie on one plane surface: where each begins and ends, how long it is ordered, and what does not work. Pure: no DOM, no model. Millimetres.
 *
 *   layCover({ ring, holes, lights, supports, shape, rules }) → { pieces, joints, problems, columns, area: { covered, bought, waste } }
 *     u runs across the sheets, s along their ribs, uphill
 *     ring      [[u, s], …] the edge of the surface, either way round            holes      [[[u, s], …], …] doors, windows and other openings in it
 *     lights    [{ u, s, w, h, n }] skylight sheets, n: what each is called by. Which piece is meant: in every column whose middle is in the box, the one from the support nearest to s to the one nearest to s + h. It is a sheet like the others, with a joint at each end, and has `sky: n`; its joints have `sky: true`. Where the run ends within half a lap of that support there is no joint: it goes on to the end of the run, for the sheet beyond would lie on it whole
 *     supports  [{ s, u0, u1, width?, id? }] purlins, girts or beams that cross the ribs, by the line of their screws
 *     shape     { cover, pitch } (shapes.js)
 *     rules     { start: 'left' | 'right' | 'middle' | u, way: 1 | -1, last: 'cut' | 'lap', ends: 'lap' | 'butt', lap, bearing, max, min, step, over: { eave, ridge, left, right }, joints: { column: [s] }, siteHole, spans3, one, rims }
 *       siteHole  a hole no larger than this, both ways, is cut on site and leaves the sheet whole       spans3   a deck: over three spans or more where that costs no more sheets       one   a standing seam: one piece from end to end, whatever its length       rims   a deck: its slab goes past the beams at its sides and at its openings
 *   piece = { col, row, key: '4.2', u0, u1, s0, s1, len, order, wide, back, kind: 'whole' | 'cut' | 'lap', site, notches: [{ u0, u1, s0, s1, site }], ends: ['edge' | 'joint', …], spans, gap, area, long? }       gap: the greatest distance between two supports next to each other under it, 0 with fewer than two
 *     col counts from the start line the way the sheets are laid, row from below. u0, u1: what it covers of its own. back: how far it goes under or over the sheet beside it, by whole ribs ('lap')
 *     s0, s1: exact, laps included; len = s1 - s0; order: rounded up to the step. site: an end is not square, so it is cut on site and ordered to its longest side. wide: of the sheet as it is ordered to be, after ripping
 *   joints   [{ col, s, id, kind }]      problems   [{ why, col?, row?, … }]
 *     why: 'what' the edge is no edge · 'reach' no support near enough, so this sheet is longer than the longest · 'joint-off' a joint moved by hand is on no support or makes a sheet too long: the calculated one is used
 *          'short' under the shortest · 'narrow' the flange is less than two bearings wide at a butt joint · 'bare' no support under it · 'check' the areas do not add up (a fault of this program)
 *          'seam' one piece (`one`) is longer than the longest, and it cannot be lapped
 *          of a light (n), each once: 'sky-off' not between two supports, or an opening is in its way · 'sky-twice' it lies over an earlier one · 'sky-long' with it some sheet would be longer than the longest · 'sky-seam' a standing seam has no end laps: those four are not made · 'sky-edge' the sheet beside it is left on one support
 *   linesOf(supports), supportsAcross(lines, run, free) → what holds a strip, for who looks for a place for a light (sky.js)
 *   outlineWith(ring, over) → the ring with its edges moved out      areaOf(ring)
 *
 * Joints are only on supports. Of all the ways to divide a column the one is taken with the fewest sheets, then the fewest different lengths, then (a deck) the fewest sheets over less than three spans, then the
 * shortest longest sheet.
 */
const EPS = 1e-6, SAME_S = 3, ON_SUPPORT = 10, SHORT_BY = 160, BETWEEN = 130, MOST_WAYS = 300;   // SHORT_BY: a jamb and the gap beside it; BETWEEN: two purlins end to end over a frame
export const MOST_COLUMNS = 5000;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const signed = (P) => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const areaOf = (ring) => Math.abs(signed(ring));
const isRing = (P) => Array.isArray(P) && P.length >= 3 && P.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) && areaOf(P) > 1;

/** Each edge moved out by what its side says: the side is where the edge looks to. */
export function outlineWith(ring, over = {}) {
  if (!['eave', 'ridge', 'left', 'right'].some((k) => over?.[k])) return ring;
  const P = signed(ring) < 0 ? [...ring].reverse() : ring, n = P.length, L = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, N = [(b[1] - a[1]) / l, (a[0] - b[0]) / l], d = over[Math.abs(N[1]) >= Math.abs(N[0]) ? (N[1] < 0 ? 'eave' : 'ridge') : N[0] < 0 ? 'left' : 'right'] || 0; return { N, c: N[0] * a[0] + N[1] * a[1] + d, d }; });
  return P.map((p, i) => { const A = L[(i + n - 1) % n], B = L[i], det = A.N[0] * B.N[1] - A.N[1] * B.N[0]; return Math.abs(det) < 1e-9 ? [p[0] + B.N[0] * B.d, p[1] + B.N[1] * B.d] : [(A.c * B.N[1] - A.N[1] * B.c) / det, (A.N[0] * B.c - A.c * B.N[0]) / det]; });
}

// ---- a strip of the surface, as pieces with straight ends ----

/** What the rings leave of the strip u0…u1: trapezoids { a, b, lo: [at a, at b], hi: [at a, at b] }. The first ring is the edge, the others are holes. */
export function strip(rings, u0, u1) {
  const at = new Set([u0, u1]), lines = [];
  rings.forEach((P, k) => P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (p[0] > u0 + EPS && p[0] < u1 - EPS) at.add(p[0]); if (Math.abs(p[0] - q[0]) > EPS && Math.max(p[0], q[0]) > u0 && Math.min(p[0], q[0]) < u1) lines.push({ k, x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y: (u) => p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0]), m: (q[1] - p[1]) / (q[0] - p[0]) }); }));
  for (let i = 0; i < lines.length; i++) for (let j = 0; j < i; j++) { const A = lines[i], B = lines[j]; if (A.k === B.k || Math.abs(A.m - B.m) < 1e-12) continue; const u = (B.y(0) - A.y(0)) / (A.m - B.m); if (u > Math.max(u0, A.x0, B.x0) + EPS && u < Math.min(u1, A.x1, B.x1) - EPS) at.add(u); }   // where a hole crosses the edge
  const U = [...at].sort((p, q) => p - q), out = [];
  for (let i = 1; i < U.length; i++) {
    const a = U[i - 1], b = U[i], m = (a + b) / 2; if (b - a < EPS) continue;
    const here = lines.filter((l) => l.x0 < m && l.x1 > m).map((l) => ({ l, y: l.y(m) })).sort((p, q) => p.y - q.y), inside = rings.map(() => false); let from = null;
    for (const { l } of here) { const was = inside[0] && !inside.some((v, k) => k && v); inside[l.k] = !inside[l.k]; const is = inside[0] && !inside.some((v, k) => k && v); if (!was && is) from = l; else if (was && !is && l.y(m) - from.y(m) > EPS) out.push({ a, b, lo: [from.y(a), from.y(b)], hi: [l.y(a), l.y(b)] }); }
  }
  return out;
}
const size = (t) => (t.b - t.a) * (t.hi[0] - t.lo[0] + t.hi[1] - t.lo[1]) / 2;
/** Those that touch, together: one run of sheets each. */
function runsOf(T) {
  const left = [...T], out = [];
  while (left.length) {
    const run = [left.shift()];
    for (let i = 0; i < run.length; i++) for (let j = left.length - 1; j >= 0; j--) { const p = run[i], q = left[j], [L, R] = p.b <= q.a + EPS ? [p, q] : [q, p]; if (Math.abs(L.b - R.a) < EPS && Math.min(L.hi[1], R.hi[0]) - Math.max(L.lo[1], R.lo[0]) > EPS) run.push(...left.splice(j, 1)); }
    out.push(run);
  }
  return out;
}
/** The part of a trapezoid between two heights. */
function areaBetween(t, s0, s1) {
  let P = [[t.a, t.lo[0]], [t.b, t.lo[1]], [t.b, t.hi[1]], [t.a, t.hi[0]]];
  for (const [k, v] of [[1, s0], [-1, s1]]) { const f = (p) => k * (p[1] - v), o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = f(p), b = f(q); if (a >= 0) o.push(p); if ((a > 0 && b < 0) || (a < 0 && b > 0)) o.push([p[0] + (q[0] - p[0]) * a / (a - b), v]); }); P = o; if (P.length < 3) return 0; }
  return areaOf(P);
}

// ---- the columns ----

/** The strips of the sheets, in the order they are laid. */
function columnsOf(lo, hi, shape, rules, inner = [lo, hi]) {   // inner: where the surface is without its overhangs, which nothing holds
  const W = shape.cover, P = shape.pitch || W, given = typeof rules.start === 'number' && Number.isFinite(rules.start), way = rules.way === -1 || rules.way === 1 ? rules.way : rules.start === 'right' ? -1 : 1;
  const from = given ? rules.start : rules.start === 'middle' ? (lo + hi) / 2 : rules.start === 'right' ? hi : lo;
  const k0 = Math.floor((lo - from) / W + EPS), k1 = Math.ceil((hi - from) / W - EPS), out = [];
  if (k1 - k0 > MOST_COLUMNS) return null;
  for (let k = k0; k < k1; k++) {
    const a = Math.max(lo, from + k * W), b = Math.min(hi, from + (k + 1) * W); if (b - a < EPS) continue;
    const rest = b - a, part = rest < W - EPS, lap = part && k1 - k0 > 1 && (rules.last === 'lap' || Math.min(b, inner[1]) - Math.max(a, inner[0]) < P - EPS), back = lap ? Math.floor((W - rest) / P + EPS) * P : 0;   // a strip with less than one rib over the supports cannot be fixed: the whole sheet goes back over its neighbour
    const atLow = part && from + k * W < lo - EPS;   // it is the low side that was cut off, so the sheet beside it is the higher one
    out.push({ u0: a, u1: b, back, toward: back ? (atLow ? 1 : -1) : 0, kind: !part ? 'whole' : back ? 'lap' : 'cut', wide: r3(rest + back) });
  }
  return way < 0 ? out.reverse() : out;
}

// ---- the joints of one run ----

/** Where a run is at one height: [[u, u]]. */
function widthAt(run, s) {
  const out = [];
  for (const t of run) {
    let a = t.a, b = t.b;
    for (const [y, k] of [[t.lo, 1], [t.hi, -1]]) { const p = k * (s - y[0]), q = k * (s - y[1]); if (p < -EPS && q < -EPS) { b = a; break; } if (Math.abs(p - q) < EPS) continue; const u = t.a + (t.b - t.a) * p / (p - q); if (p < 0) a = Math.max(a, u); else if (q < 0) b = Math.min(b, u); }
    if (b - a > 0.01) out.push([a, b]);
  }
  return out;
}
/** The lines of support, from below: what lies at one height is one line. */
export function linesOf(supports) {
  const lines = []; for (const p of [...supports].sort((a, b) => a.s - b.s)) { const l = lines.at(-1); if (l && p.s - l.s <= SAME_S) l.parts.push(p); else lines.push({ s: p.s, parts: [p] }); }
  for (const l of lines) l.parts.sort((a, b) => a.u0 - b.u0); return lines;
}
/** Those that go across a run where they meet it: pieces of one line with a joint between them count as one. On a side a girt may end before the sheet does, at the jamb of a door, and at the sides of the surface
 *  the purlins end where the overhang begins: free = { lo, hi, left, right }, the sides and how far the sheets go past them.
 *  A slab goes past the steel at any of its sides and says nowhere by how much: free.rim(u, s, ±1), does the surface end at this side of the strip there. Then what ends short of it holds the strip while it goes under its middle, as bearings() of deck-supports.js has it. */
export function supportsAcross(lines, run, free) {
  return lines.flatMap(({ s, parts }) => {
    const W = widthAt(run, s); if (!W.length) return [];
    for (const [a, b] of W) {
      const near = Math.max(ON_SUPPORT, Math.min(SHORT_BY, (b - a) / 3)), from = a + near + (a < free.lo + 1 ? free.left : 0), until = b - near - (b > free.hi - 1 ? free.right : 0), on = parts.filter((p) => p.u1 > a + EPS && p.u0 < b - EPS); if (!on.length) return [];
      let to = on[0].u1; for (const p of on) if (p.u0 <= to + BETWEEN) to = Math.max(to, p.u1); const first = on[0].u0, left = first > from, right = to < until; if (!left && !right) continue;
      if (!free.rim || (left && !free.rim(a, s, -1)) || (right && !free.rim(b, s, 1)) || first >= (a + b) / 2 || to <= (a + b) / 2) return [];
    }
    const lo = Math.min(...W.map((q) => q[0])), hi = Math.max(...W.map((q) => q[1])), on = parts.filter((p) => p.u1 > lo && p.u0 < hi), wide = on.map((p) => p.width).filter((v) => Number.isFinite(v)); return [{ s, id: on[0]?.id, width: wide.length ? Math.min(...wide) : null }];
  });
}
/** The best joints between lo and hi, or null when no way keeps every sheet under the longest. at: [s] of the supports between, rising. sky: [{ a, b }] lights, with a joint at each end of theirs; the shortest length is not for them. */
function divide(lo, hi, at, R, all, sky = []) {
  const pts = [lo, ...at, hi], n = pts.length - 1, half = R.ends === 'lap' ? R.lap / 2 : 0, long = (i, j) => pts[j] - pts[i] + (i ? half : 0) + (j < n ? half : 0), order = (l) => Math.ceil(l / R.step - 1e-9) * R.step;
  const over = (i, j) => sky.some((q) => [q.a, q.b].some((s) => s > pts[i] + EPS && s < pts[j] - EPS)), light = (i, j) => sky.some((q) => Math.abs(q.a - pts[i]) < EPS && Math.abs(q.b - pts[j]) < EPS), fits = (i, j) => { const l = long(i, j); return l <= R.max + EPS && (!R.min || l >= R.min - EPS || light(i, j)) && !over(i, j); };
  const need = new Array(n + 1).fill(Infinity); need[n] = 0;   // how many sheets it takes from here to the end
  for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n; j++) if (need[j] + 1 < need[i] && fits(i, j)) need[i] = need[j] + 1;
  if (!Number.isFinite(need[0])) return null;
  const spans = (i, j) => all.filter((s) => s > pts[i] - EPS && s < pts[j] + EPS).length - 1;
  let ways = [{ i: 0, joints: [], lens: [], weak: 0, longest: 0 }];
  const better = (p, q) => p.lens.length - q.lens.length || p.weak - q.weak || p.longest - q.longest;
  for (let left = need[0]; left > 0; left--) {
    const next = new Map();
    for (const w of ways) for (let j = w.i + 1; j <= n; j++) {
      if (need[j] !== left - 1 || !fits(w.i, j)) continue; const l = long(w.i, j);
      const o = order(l), lens = w.lens.includes(o) ? w.lens : [...w.lens, o].sort((a, b) => a - b), q = { i: j, joints: j < n ? [...w.joints, pts[j]] : w.joints, lens, weak: w.weak + (R.spans3 && spans(w.i, j) < 3 ? 1 : 0), longest: Math.max(w.longest, l) }, k = j + '|' + lens.join(), had = next.get(k);
      if (!had || better(q, had) < 0) next.set(k, q);
    }
    ways = [...next.values()].sort(better); if (ways.length > MOST_WAYS) ways.length = MOST_WAYS;
  }
  return ways[0]?.joints || null;
}

export function layCover({ ring, holes = [], lights = [], supports = [], shape, rules = {} }) {
  const none = (why) => ({ pieces: [], joints: [], problems: [{ why }], columns: 0, area: { covered: 0, bought: 0, waste: 0 } }), num = (v, d) => (Number.isFinite(v) && v > 0 ? v : d);
  if (!isRing(ring) || !(shape?.cover > 0)) return none('what');
  const R = { ends: rules.ends === 'butt' ? 'butt' : 'lap', lap: num(rules.lap, 0), bearing: num(rules.bearing, 0), max: num(rules.max, 12000), min: num(rules.min, 0), step: num(rules.step, 1), spans3: !!rules.spans3, siteHole: num(rules.siteHole, 0), one: !!rules.one };
  const edge = outlineWith(ring, rules.over), us = edge.map((p) => p[0]), free = { lo: Math.min(...us), hi: Math.max(...us), left: num(rules.over?.left, 0), right: num(rules.over?.right, 0) }, cols = columnsOf(Math.min(...us), Math.max(...us), shape, rules, [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0]))]); if (!cols) return none('what');
  const box = (P) => [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1]))];
  const all = (holes || []).filter(isRing).map((P) => ({ P, box: box(P) })), small = all.filter(({ box: b }) => R.siteHole && b[1] - b[0] <= R.siteHole + EPS && b[3] - b[2] <= R.siteHole + EPS), large = all.filter((h) => !small.includes(h)); if (rules.rims) free.rim = (u, s, k) => !within(edge, [u + k, s]) || large.some((h) => within(h.P, [u + k, s]));
  const lines = linesOf((supports || []).filter((p) => [p?.s, p?.u0, p?.u1].every(Number.isFinite))), pieces = [], joints = [], problems = [], known = new Map(); let covered = 0;
  const told = new Set(), tell = (why, n, at = {}) => { const k = why + n; if (!told.has(k)) { told.add(k); problems.push({ why, ...at, n }); } }, met = new Set(), sky0 = R.one ? [] : lights; if (R.one) for (const L of lights) tell('sky-seam', L.n);
  cols.forEach((c, i) => {
    const col = i + 1, { u0, u1 } = c, near = large.filter(({ box: b }) => b[1] > u0 + EPS && b[0] < u1 - EPS), T = strip([edge, ...near.map((h) => h.P)], u0, u1), byHand = (rules.joints?.[col] || []).filter(Number.isFinite).sort((a, b) => a - b);
    // one that goes back over its neighbour is held under all of its width, also where what it covers of its own hangs over the side
    const wide = c.back ? [c.toward < 0 ? u0 - c.back : u0, c.toward < 0 ? u1 : u1 + c.back] : null, whole = wide ? runsOf(strip([edge, ...large.filter(({ box: b }) => b[1] > wide[0] + EPS && b[0] < wide[1] - EPS).map((h) => h.P)], ...wide)) : [];
    covered += T.reduce((s, t) => s + size(t), 0); let row = 0; const runs = runsOf(T), lit = lightsOn(col, c, runs, near);
    const half = R.ends === 'lap' ? R.lap / 2 : 0;
    for (const run of runs.sort((p, q) => Math.min(...p.flatMap((t) => t.lo)) - Math.min(...q.flatMap((t) => t.lo)))) {
      const lo = Math.min(...run.flatMap((t) => t.lo)), hi = Math.max(...run.flatMap((t) => t.hi)), a0 = Math.min(...run.map((t) => t.a)), a1 = Math.max(...run.map((t) => t.b)), here = whole.filter((q) => q.some((t) => run.some((r) => t.a < r.b - EPS && t.b > r.a + EPS && Math.min(t.hi[0], r.hi[0]) > Math.max(t.lo[0], r.lo[0])))).flatMap((q) => supportsAcross(lines, q, free)).filter((l) => l.s > lo - EPS && l.s < hi + EPS).reduce((l, q) => (l.some((p) => p.s === q.s) ? l : [...l, q]), supportsAcross(lines, run, free)).sort((p, q) => p.s - q.s), between = here.filter((l) => l.s > lo + 1 && l.s < hi - 1);
      if (!here.length) problems.push({ why: 'bare', col, row: row + 1 });
      let sky = []; for (const L of lit.get(run) || []) {
        const by = (v) => between.reduce((q, l) => (q === null || Math.abs(l.s - v) < Math.abs(q - v) ? l.s : q), null), a = by(L.s), b = by(L.s + L.h);
        if (a === null || b - a < 1 || near.some(({ box: q }) => q[2] < b - 1 && q[3] > a + 1)) tell('sky-off', L.n, { col }); else if (sky.some((q) => q.a < b - EPS && q.b > a + EPS)) tell('sky-twice', L.n, { col }); else sky.push({ n: L.n, a: a - half < lo + EPS ? lo : a, b: b + half > hi - EPS ? hi : b });
      }
      const inLight = (S, s) => S.some((q) => s > q.a + EPS && s < q.b - EPS), endsOf = (S) => S.flatMap((q) => [q.a, q.b]).filter((s) => s > lo && s < hi);
      let cuts = null; const hand = R.one ? [] : byHand.filter((s) => s > lo && s < hi && !inLight(sky, s)); if (R.one) cuts = [];
      if (hand.length) {
        const on = hand.map((s) => between.reduce((q, l) => (Math.abs(l.s - s) <= ON_SUPPORT && (!q || Math.abs(l.s - s) < Math.abs(q.s - s)) ? l : q), null)), at = on.map((l) => l?.s), ends = [lo, ...(sky.length ? [...new Set([...at, ...endsOf(sky)])].sort((a, b) => a - b) : at), hi];
        if (on.every(Boolean) && new Set(on).size === on.length && ends.slice(1).every((s, k) => s - ends[k] + (k ? half : 0) + (k < ends.length - 2 ? half : 0) <= R.max + EPS)) cuts = ends.slice(1, -1); else problems.push({ why: 'joint-off', col, at: hand });
      }
      if (!cuts) {
        const key = [r3(lo), r3(hi), ...between.map((l) => r3(l.s)), ...here.map((l) => r3(l.s)), ...sky.map((q) => r3(q.a) + '+' + r3(q.b))].join(); let had = known.get(key);
        if (!had) {
          const on = here.map((l) => l.s), go = (S) => { const at = between.map((l) => l.s).filter((s) => !inLight(S, s)); return !S.length && hi - lo <= R.max + EPS ? [] : divide(lo, hi, at, R, on, S) || divide(lo, hi, at, { ...R, min: 0 }, on, S); };
          let kept = sky, best = go(sky); if (!best && sky.length) { kept = []; for (const q of sky) if (go([...kept, q])) kept.push(q); best = go(kept); } known.set(key, had = { cuts: best, off: sky.map((q) => !kept.includes(q)) });   // those that leave no way are not made, and the rest of the column is
        }
        cuts = had.cuts; for (const [i, q] of sky.entries()) if (had.off[i]) tell('sky-long', q.n, { col }); sky = sky.filter((q, i) => !had.off[i]);
      }
      if (!cuts) cuts = reachOn(lo, hi, between.map((l) => l.s), R, half);
      const marks = [lo, ...cuts, hi], lightAt = (k) => sky.find((q) => Math.abs(q.a - marks[k - 1]) < EPS && Math.abs(q.b - marks[k]) < EPS);
      for (const s of cuts) { const l = between.find((q) => q.s === s); joints.push({ col, s: r3(s), id: l?.id, kind: R.ends, ...(endsOf(sky).includes(s) ? { sky: true } : {}) }); if (R.ends === 'butt' && R.bearing && l && l.width !== null && l.width < 2 * R.bearing - EPS) problems.push({ why: 'narrow', col, s: r3(s), id: l.id, width: l.width, need: 2 * R.bearing }); }
      for (let k = 1; k < marks.length; k++) {
        row++; const s0 = marks[k - 1] - (k > 1 ? half : 0), s1 = marks[k] + (k < marks.length - 1 ? half : 0), len = s1 - s0, own = run.map((t) => areaBetween(t, marks[k - 1], marks[k])), area = own.reduce((p, q) => p + q, 0);
        const cutIn = [...near, ...small.filter(({ box: b }) => b[1] > u0 + EPS && b[0] < u1 - EPS)].filter(({ box: b }) => b[3] > s0 + EPS && b[2] < s1 - EPS && !(b[0] <= a0 + EPS && b[1] >= a1 - EPS && !small.some((h) => h.box === b)));
        const slanted = (side, v) => run.some((t) => { const y = t[side]; return y.some((q) => (side === 'lo' ? q > v + 0.5 && q < s1 - 0.5 : q < v - 0.5 && q > s0 + 0.5)) && !onHole(near, t, side); });
        const p = { col, row, key: col + '.' + row, u0: r3(Math.max(u0, a0)), u1: r3(Math.min(u1, a1)), s0: r3(s0), s1: r3(s1), len: r3(len), order: r3(Math.ceil(len / R.step - 1e-9) * R.step), wide: c.wide, back: c.back * c.toward + 0, kind: c.kind, site: (k === 1 && slanted('lo', lo)) || (k === marks.length - 1 && slanted('hi', hi)) || a0 > u0 + 0.5 || a1 < u1 - 0.5,
          notches: cutIn.map((h) => ({ u0: r3(Math.max(u0, h.box[0])), u1: r3(Math.min(u1, h.box[1])), s0: r3(Math.max(s0, h.box[2])), s1: r3(Math.min(s1, h.box[3])), site: small.includes(h) })), ends: [k > 1 ? 'joint' : 'edge', k < marks.length - 1 ? 'joint' : 'edge'], ...spansOf(here.filter((l) => l.s > marks[k - 1] - EPS && l.s < marks[k] + EPS)), area: r3(area) }, light = lightAt(k); if (light) p.sky = light.n;
        if (len > R.max + EPS) { p.long = true; problems.push({ why: R.one ? 'seam' : 'reach', col, row, len: p.len, max: R.max }); } else if (R.min && len < R.min - EPS && !light) problems.push({ why: 'short', col, row, len: p.len, min: R.min });
        pieces.push(p); if (!light && p.spans < 1) for (const q of [lightAt(k - 1), lightAt(k + 1)]) if (q) tell('sky-edge', q.n, { col, row });
      }
    }
  });
  for (const L of sky0) if (!met.has(L.n)) tell('sky-off', L.n);   // beside the surface
  // the program checks itself: what the sheets cover is the surface less its holes
  const sum = pieces.reduce((s, p) => s + p.area, 0), inside = large.every(({ P }, i) => P.every((q) => within(edge, q)) && large.every((h, k) => k <= i || h.box[0] >= large[i].box[1] || h.box[1] <= large[i].box[0] || h.box[2] >= large[i].box[3] || h.box[3] <= large[i].box[2])), want = inside ? areaOf(edge) - large.reduce((s, h) => s + areaOf(h.P), 0) : covered;
  if (Math.abs(sum - want) > Math.max(10, want * 1e-6)) problems.push({ why: 'check', sum: r3(sum), want: r3(want) });
  const bought = pieces.reduce((s, p) => s + p.order * shape.cover, 0);
  return { pieces, joints, problems, columns: cols.length, area: { covered: r3(sum), bought: r3(bought), waste: bought > 0 ? r3((bought - sum) / bought) : 0 } };

  /** The lights of a column by the run each is in, the one with the most of it: Map run → [light]. An opening that reaches into one leaves no room for it. */
  function lightsOn(col, { u0, u1 }, runs, near) {
    const out = new Map(), mid = (u0 + u1) / 2;
    for (const L of sky0) {
      if (mid < L.u || mid >= L.u + L.w) continue; met.add(L.n); const top = L.s + L.h, part = (run) => Math.min(top, Math.max(...run.flatMap((t) => t.hi))) - Math.max(L.s, Math.min(...run.flatMap((t) => t.lo))), run = runs.reduce((b, q) => (!b || part(q) > part(b) ? q : b), null);
      if (!run || part(run) < EPS || near.some(({ box: b }) => b[2] < top - ON_SUPPORT && b[3] > L.s + ON_SUPPORT)) tell('sky-off', L.n, { col }); else (out.get(run) || out.set(run, []).get(run)).push(L);
    }
    return out;
  }
}
const spansOf = (L) => ({ spans: Math.max(0, L.length - 1), gap: r3(L.reduce((m, l, i) => (i ? Math.max(m, l.s - L[i - 1].s) : 0), 0)) });
/** Is this end of the trapezoid the edge of a hole and not of the surface: then the notch says it. */
function onHole(near, t, side) { const m = (t.a + t.b) / 2, y = (t[side][0] + t[side][1]) / 2; return near.some(({ P }) => P.some((p, i) => { const q = P[(i + 1) % P.length]; if ((p[0] - m) * (q[0] - m) > 0 || Math.abs(p[0] - q[0]) < EPS) return false; return Math.abs(p[1] + (q[1] - p[1]) * (m - p[0]) / (q[0] - p[0]) - y) < 0.01; })); }
const within = (P, [u, s]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (s - a[1]) - (b[1] - a[1]) * (u - a[0])) / l, k = ((u - a[0]) * (b[0] - a[0]) + (s - a[1]) * (b[1] - a[1])) / (l * l); if (d < 0.01 && k > -1e-6 && k < 1 + 1e-6) return true; if ((a[1] > s) !== (b[1] > s) && u < (b[0] - a[0]) * (s - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** When some gap between supports is longer than the longest sheet: joints where they can be, and the sheet over that gap is said to be too long. */
function reachOn(lo, hi, at, R, half) {
  const out = []; let from = lo;
  while (hi - from + (from > lo ? half : 0) > R.max + EPS) { const can = at.filter((s) => s > from + 1), good = can.filter((s) => s - from + (from > lo ? half : 0) + half <= R.max + EPS), s = good.at(-1) ?? can[0]; if (s === undefined) break; out.push(s); from = s; }
  return out;
}
