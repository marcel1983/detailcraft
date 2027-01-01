/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and refusal codes only; the app words them */
/**
 * gwall.js — the generic wall: a wall that only stands for something that is not detailed here. Pure: no DOM, no words. Millimetres.
 * It has no bars, no mark and no quantity. It is in a list of its own, state.genericWalls, so nothing that counts pieces sees it.
 *
 *   { id 'c<n>', phase, no, type: TYPES, name?, a: [x, y], b: [x, y], side?: 'left' | 'right', rise?, z0, z1, t, tops?, open? }
 *     no      its number, 1, 2, 3 …: what it is called by without a name of its own. No mark. The model gives it (numberedGeneric); its id can have 16 digits
 *     a, b    the ends of the line that was clicked. side: the body is to the left or the right of it, seen from a to b; without it the line is its middle
 *     rise    an arc: how far its middle is from the straight line a to b, + to the left. Less than a half circle. Without it the wall is straight
 *     tops    [start, end] or [start, end, at, peak], over z0, as in rc/outline.js; only when the top is not level. z1 is then the highest point
 *     open    [{ kind: 'door' | 'window' | 'hole', at, sill, w, h }]
 *     `at` of an opening and of the higher point is along the CENTRE line of the body, developed when it is curved
 *
 *   checkGeneric(x) → { ok, w } | { why, vars }     untrusted; w without id and phase      cleanGeneric(x) → w | null      patchGeneric(w, patch) → as checkGeneric
 *   usesGeneric(state)                              must the file say so (model.js)
 *   geoOf(w) → { L, R, sgn, c, at(s, off) → [x, y], T(s), N(s), of(p) → { s, off } }     the centre line; off is + to the left; R, sgn, c only of an arc (R of the centre line)
 *   pointAt(w, s, off, z)   sOf(w, p)   radiusOf(w) → of the clicked line, or null   asPanel(w) → unrolled, as a wall of rc-place.js   flatPoint(w, p) → p on that panel
 *   gwallFrom(p, q, opts) → { ok, w } | { why, vars }     arcRise(a, b, p)   arcOfRadius(a, b, R, p) → { ok, rise, R } | { why, vars }
 *   withEnds(w, a, b)   the radius stays                   withRadius(w, R, 'left' | 'right')   without R: straight          → as checkGeneric
 *   stations(w, tol) → [s]     planLoops(w, z, tol) → { solid: [loop], gaps: [{ kind, loop }] }     z null: not cut     a loop is a closed ring of [x, y], counter-clockwise
 *   topOf(w, s) → height of the top there, of the model    footprint(w) → points of its line and corners, for a box round it
 *   meshOf(w, tol) → { pos: [x, y, z, …], idx: [i, j, k, …], edges: [i, j, …] }     closed; edges: only the true ones, not those between the facets of an arc
 *   edgesOf(w, tol) → [[p, q]]
 *   splitGeneric(w, s) → { ok, first, second } | { why, vars }        moveGeneric(w, f, flipped) → w        alongside(w, v) → does one stand in the other
 *   numberedGeneric(w, list) → w with a number that none of the list has: its own when it is free, else the one after the highest
 *   numberOf(w, list) → '3', or '3 (2)' for the second one with that number: two persons drew at the same moment        nameOf(w, t, list)
 */
import { cleanTops, topAt, roofAt, minusLine, AT_PEAK, PEAK_OFF, STEEP } from './rc/outline.js';

export const TYPES = Object.freeze(['existing', 'drywall', 'masonry', 'facade', 'other']), OPEN_KINDS = Object.freeze(['door', 'window', 'hole']);
export const LIMITS = Object.freeze({ walls: 2000, tMin: 10, tMax: 2000, len: 100, high: 100, tall: 60000, inner: 50, radius: 500000, open: 50, openMin: 50, gap: 50, name: 40 });
export const GWALL_T = 150;
const NEAR = 0.01, FAR = 1e7, UP = 1e6, LIFT = 200;   // LIFT: cleanTops has its own least height, 300; here it is 100
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
const isNum = (v, most) => typeof v === 'number' && Math.abs(v) <= most, no = (why, vars = {}) => ({ why, vars });
const place = (p) => Array.isArray(p) && p.length >= 2 && isNum(p[0], FAR) && isNum(p[1], FAR);

// ---------------------------------------------------------------- the line

/** How far the middle of the body is from the clicked line, + to the left. */
export const offOf = (w) => (w.side === 'left' ? w.t / 2 : w.side === 'right' ? -w.t / 2 : 0);

export function geoOf(w) {
  const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], C = Math.hypot(dx, dy), u = [dx / C, dy / C], n = [-u[1], u[0]], off0 = offOf(w);
  if (!w.rise) {
    const o = [w.a[0] + n[0] * off0, w.a[1] + n[1] * off0];
    return { L: C, C, R: null, sgn: 0, c: null, T: () => u, N: () => n, at: (s, off = 0) => [o[0] + u[0] * s + n[0] * off, o[1] + u[1] * s + n[1] * off],
      of: (p) => { const x = p[0] - o[0], y = p[1] - o[1]; return { s: x * u[0] + y * u[1], off: x * n[0] + y * n[1] }; } };
  }
  const h = Math.abs(w.rise), sgn = Math.sign(w.rise), R0 = (C * C / 4 + h * h) / (2 * h), R = R0 + sgn * off0, k = w.rise - sgn * R0;
  const c = [(w.a[0] + w.b[0]) / 2 + n[0] * k, (w.a[1] + w.b[1]) / 2 + n[1] * k], half = Math.asin(Math.min(1, C / (2 * R0))), L = 2 * half * R, mid = Math.atan2(n[1] * sgn, n[0] * sgn);
  const turn = (s) => mid + sgn * (half - s / R), out = (s) => { const q = turn(s); return [Math.cos(q), Math.sin(q)]; };
  return { L, C, R, R0, sgn, c, half, turn, N: (s) => out(s).map((v) => v * sgn), T: (s) => { const [x, y] = out(s); return [y * sgn, -x * sgn]; },
    at: (s, off = 0) => { const [x, y] = out(s), r = R + sgn * off; return [c[0] + x * r, c[1] + y * r]; },
    of: (p) => { const x = p[0] - c[0], y = p[1] - c[1]; let d = Math.atan2(y, x) - mid; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return { s: L / 2 - sgn * d * R, off: sgn * (Math.hypot(x, y) - R) }; } };
}
export const pointAt = (w, s, off = 0, z = w.z0) => [...geoOf(w).at(s, off), z];
export const sOf = (w, p) => geoOf(w).of(p);
export const radiusOf = (w) => (w.rise ? geoOf(w).R0 : null);
/** The wall unrolled along x from 0,0: a record that the functions of rc-place.js for openings take. Its cover is what an opening keeps to the ends and the top. */
export const asPanel = (w) => ({ kind: 'wall', a: [0, 0], b: [geoOf(w).L, 0], z0: w.z0, z1: w.z1, t: w.t, ...(w.tops ? { tops: w.tops } : {}), open: w.open || [], cover: LIMITS.gap });
export function flatPoint(w, p) { const { s, off } = sOf(w, p); return [s, off, p[2] ?? w.z0]; }
export const topOf = (w, s) => w.z0 + topAt(asPanel(w), s);

// ---------------------------------------------------------------- checks

/** The tops in order: { tops | null, high } or why not. */
function cleanTop(tops, L) {
  if (!Array.isArray(tops) || (tops.length !== 2 && tops.length !== 4) || !tops.every((v) => isNum(v, UP))) return no('tops');
  const up = (v, k) => tops.map((x, i) => (i === 2 ? x : r3(x + v * k)));
  if (Math.min(tops[0], tops[1]) < LIMITS.high - NEAR) return no('top-low', { min: LIMITS.high });
  const r = cleanTops(up(LIFT, 1), L);
  if (r.why) return no(r.why, r.vars);
  return { tops: r.tops && r.tops.map((x, i) => (i === 2 ? x : r3(x - LIFT))), high: r3(r.high - LIFT) };
}

/** Two openings keep a gap between them, beside or over one another. */
const close = (p, q) => p.at < q.at + q.w + LIMITS.gap - NEAR && q.at < p.at + p.w + LIMITS.gap - NEAR && p.sill < q.sill + q.h + LIMITS.gap - NEAR && q.sill < p.sill + p.h + LIMITS.gap - NEAR;
/** The first opening of the list that does not fit in the wall, or -1; `beside`: are they looked at against each other too. */
export function badOpening(w, list = w.open || [], beside = true) {
  const P = { ...asPanel(w), open: [] }, L = P.b[0], g = LIMITS.gap;
  return list.findIndex((o, i) => !(o.at >= g - NEAR && o.at + o.w <= L - g + NEAR && o.sill >= 0 && o.sill + o.h <= Math.min(roofAt(P, o.at, g), roofAt(P, o.at + o.w, g)) + NEAR) || (beside && list.some((q, k) => k < i && close(q, o))));
}

const numberOk = (n) => Number.isInteger(n) && n > 0 && n < 1e6;
export function checkGeneric(x) {
  if (!x || typeof x !== 'object' || !place(x.a) || !place(x.b)) return no('what');
  const a = [r6(x.a[0]), r6(x.a[1])], b = [r6(x.b[0]), r6(x.b[1])], C = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!isNum(x.t, FAR) || x.t < LIMITS.tMin || x.t > LIMITS.tMax) return no('t', { min: LIMITS.tMin, max: LIMITS.tMax });
  if (!(C >= 1)) return no('short', { min: LIMITS.len });
  const given = x.rise ?? 0; if (!isNum(given, FAR)) return no('what');
  const rise = r6(given), t = r3(x.t), side = x.side === 'left' || x.side === 'right' ? x.side : null, line = { a, b, ...(side ? { side } : {}), ...(rise ? { rise } : {}), t };
  if (rise && !(Math.abs(rise) < C / 2)) return no('half');
  const G = geoOf(line);
  if (rise && G.R - t / 2 < LIMITS.inner - NEAR) return no('inner');
  if (rise && G.R > LIMITS.radius) return no('line');
  if (!(G.L >= LIMITS.len - NEAR)) return no('short', { min: LIMITS.len });
  if (typeof x.z0 === 'number' && Math.abs(x.z0) > UP && Number.isFinite(x.z0)) return no('far', { max: UP });
  if (!isNum(x.z0, UP)) return no('what');
  const z0 = r3(x.z0), high = (v) => typeof v === 'number' && Number.isFinite(v) && v - z0 > LIMITS.tall; let z1, tops = null;
  if (Array.isArray(x.tops) ? x.tops.some((v, i) => i !== 2 && high(v + z0)) : high(x.z1)) return no('tall', { max: LIMITS.tall });   // also when it is no height at all: it is a number, and that is what is wrong with it
  if (x.tops !== undefined && x.tops !== null) { const r = cleanTop(x.tops, G.L); if (r.why) return r; tops = r.tops; z1 = r3(z0 + r.high); } else { if (!isNum(x.z1, UP)) return no('what'); z1 = r3(x.z1); }
  if (z1 - z0 < LIMITS.high - NEAR) return no('height', { min: LIMITS.high });
  if (z1 - z0 > LIMITS.tall + NEAR || z1 > UP) return no('tall', { max: LIMITS.tall });
  let open = [];
  if (x.open !== undefined && x.open !== null) {
    if (!Array.isArray(x.open)) return no('what');
    if (x.open.length > LIMITS.open) return no('most', { n: LIMITS.open });
    for (const o of x.open) { if (!o || ![o.at, o.sill, o.w, o.h].every((v) => isNum(v, UP)) || o.w < LIMITS.openMin || o.h < LIMITS.openMin) return no('fit', { n: open.length + 1 }); open.push({ kind: OPEN_KINDS.includes(o.kind) ? o.kind : 'hole', at: r3(o.at), sill: r3(o.sill), w: r3(o.w), h: r3(o.h) }); }
  }
  const name = typeof x.name === 'string' ? x.name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, LIMITS.name).trim() : '';
  const w = { ...(numberOk(x.no) ? { no: x.no } : {}), type: TYPES.includes(x.type) ? x.type : 'other', ...(name ? { name } : {}), a, b, ...(side ? { side } : {}), ...(rise ? { rise } : {}), z0, z1, t, ...(tops ? { tops } : {}), ...(open.length ? { open } : {}) };
  const bad = badOpening(w); return bad < 0 ? { ok: true, w } : no('fit', { n: bad + 1 });
}
export function cleanGeneric(x) { const r = checkGeneric(x); return r.ok ? r.w : null; }

/** With other values; null takes a field away. A sloped top stays where it is in height when only the foot or the highest point is given. */
export function patchGeneric(w, patch) {
  const next = { ...w, ...patch }, up = (d) => w.tops.map((v, i) => (i === 2 ? v : v + d));
  if (w.tops && patch.tops === undefined) { const d = (patch.z1 === undefined ? 0 : patch.z1 - w.z1) + (patch.z0 === undefined ? 0 : w.z0 - patch.z0); next.tops = up(d); }
  if (patch.tops === null) delete next.tops;
  return checkGeneric(next);
}

export const usesGeneric = (s) => !!(s?.genericWalls?.length || s?.sheetSetup?.genericWalls !== undefined || s?.clashRules?.some((r) => r.a === 'generic' || r.b === 'generic'));

// ---------------------------------------------------------------- from points

export function gwallFrom(p, q, { t = GWALL_T, side, z0, z1, rise, type = 'existing' } = {}) {
  if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1 && Math.abs((q[2] ?? 0) - (p[2] ?? 0)) >= 1) return no('vertical');
  return checkGeneric({ type, a: [p[0], p[1]], b: [q[0], q[1]], side, rise, z0, z1, t });
}
/** The arc from a to b through p. */
export function arcRise(a, b, p) {
  const C = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(C > 0)) return no('line');
  const u = [(b[0] - a[0]) / C, (b[1] - a[1]) / C], d = [p[0] - (a[0] + b[0]) / 2, p[1] - (a[1] + b[1]) / 2], x = d[0] * u[0] + d[1] * u[1], y = d[1] * u[0] - d[0] * u[1];
  if (Math.abs(y) < 1e-6) return no('line');
  const k = (x * x + y * y - C * C / 4) / (2 * y), R = Math.hypot(k, C / 2), rise = r6(k + Math.sign(y) * R);
  if (Math.abs(rise) >= C / 2) return no('half');
  return R > LIMITS.radius || !rise ? no('line') : { ok: true, rise, R };
}
/** The arc of that radius, to the side of the line that p is on. */
export function arcOfRadius(a, b, R, p) {
  const C = Math.hypot(b[0] - a[0], b[1] - a[1]), s = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0 ? -1 : 1;
  if (!(R > C / 2)) return no('radius', { min: Math.ceil(C / 2) });
  const rise = r6(s * riseIn(R, C)); return R > LIMITS.radius || !rise ? no('line') : Math.abs(rise) >= C / 2 ? no('radius', { min: Math.ceil(C / 2) }) : { ok: true, rise, R };
}
const riseIn = (R, C) => (C * C / 4) / (R + Math.sqrt(Math.max(0, R * R - C * C / 4)));   // R - √(R² - C²/4) without losing its last digits
export function withEnds(w, a, b) {
  if (!w.rise) return checkGeneric({ ...w, a, b });
  const R = radiusOf(w), C = Math.hypot(b[0] - a[0], b[1] - a[1]), rise = Math.sign(w.rise) * riseIn(R, C);
  return C / 2 < R && Math.abs(r6(rise)) < C / 2 ? checkGeneric({ ...w, a, b, rise }) : no('radius', { min: Math.ceil(C / 2) });
}
export function withRadius(w, R, to = 'left') {
  if (!R) { const { rise, ...rest } = w; return checkGeneric(rest); }
  const { a, b } = w, n = [a[1] - b[1], b[0] - a[0]], k = to === 'right' ? -1 : 1, r = arcOfRadius(a, b, R, [a[0] + n[0] * k, a[1] + n[1] * k]);
  return r.ok ? checkGeneric({ ...w, rise: r.rise }) : r;
}

// ---------------------------------------------------------------- its shape

/** The places along it where something begins or ends, with those between them that keep the facets of an arc within tol of its outer face. */
export function stations(w, tol = 1, more = [], G = geoOf(w)) {
  const own = [...(w.tops?.length === 4 ? [w.tops[2]] : []), ...more].filter((s) => s > 1e-3 && s < G.L - 1e-3).sort((p, q) => p - q), at = [0];
  for (const s of [...own, G.L]) if (s - at.at(-1) > 1e-3) at.push(s);
  if (!G.R) return at;
  const step = 2 * Math.acos(Math.max(0.5, 1 - tol / (G.R + w.t / 2))) * G.R;
  return at.flatMap((s, i) => { if (!i) return [s]; const from = at[i - 1], n = Math.max(1, Math.ceil((s - from) / step - 1e-9)); return Array.from({ length: n }, (_, k) => (k === n - 1 ? s : from + (s - from) * (k + 1) / n)); });
}
const jambs = (w) => (w.open || []).flatMap((o) => [o.at, o.at + o.w]);

export function planLoops(w, z = null, tol = 1) {
  const G = geoOf(w), h = w.t / 2, cut = z === null ? [] : (w.open || []).filter((o) => w.z0 + o.sill < z && z < w.z0 + o.sill + o.h).sort((p, q) => p.at - q.at), S = stations(w, tol, cut.flatMap((o) => [o.at, o.at + o.w]), G);
  const loop = (p, q) => { const at = [p, ...S.filter((s) => s > p + 1e-3 && s < q - 1e-3), q]; return [...at.map((s) => G.at(s, -h)), ...at.reverse().map((s) => G.at(s, h))]; };
  const solid = [], gaps = []; let from = 0;
  for (const o of cut) { if (o.at > from) solid.push(loop(from, o.at)); gaps.push({ kind: o.kind, loop: loop(o.at, o.at + o.w) }); from = Math.max(from, o.at + o.w); }   // those of a concrete wall can lie over one another
  if (G.L > from) solid.push(loop(from, G.L)); return { solid, gaps };
}
/** Points all round it, in plan: enough for a box or a picture of where it is. */
export function footprint(w) { return planLoops(w, null, 50).solid[0]; }

export function meshOf(w, tol = 1) {
  const G = geoOf(w), S = stations(w, tol, jambs(w), G), P = asPanel(w), h = w.t / 2, n = S.length - 1, pos = [], idx = [], edges = [], known = new Map(), peak = w.tops?.length === 4 ? w.tops[2] : null;
  const top = S.map((s) => w.z0 + topAt(P, s));
  /** What is full in a column, from below; null is the top. */
  const runs = Array.from({ length: n }, (_, i) => { const m = (S[i] + S[i + 1]) / 2, out = []; let from = w.z0; for (const o of (w.open || []).filter((q) => q.at < m && m < q.at + q.w).sort((p, q) => p.sill - q.sill)) { if (w.z0 + o.sill > from) out.push([from, w.z0 + o.sill]); from = Math.max(from, w.z0 + o.sill + o.h); } out.push([from, null]); return out; });
  const breaks = S.map((_, i) => [...new Set([w.z0, top[i], ...[runs[i - 1], runs[i]].flatMap((l) => (l || []).flat()).filter((z) => z !== null)])].sort((p, q) => p - q));
  /** The corner at a station and a height; side 1 is the left face. */
  const V = (i, z, side) => { const k = i + '|' + z + '|' + side; let v = known.get(k); if (v === undefined) { v = pos.length / 3; known.set(k, v); pos.push(...G.at(S[i], side * h), z); } return v; };
  const tri = (a, b, c, turned) => idx.push(a, turned ? c : b, turned ? b : c), line = (a, b) => edges.push(a, b), high = (z, i) => (z === null ? top[i] : z);
  runs.forEach((list, i) => {
    for (const [lo, hi] of list) {
      const A = breaks[i].filter((z) => z >= lo && z <= high(hi, i)), B = breaks[i + 1].filter((z) => z >= lo && z <= high(hi, i + 1));
      for (const side of [1, -1]) {   // the two faces: a strip between the heights at both stations
        const p = A.map((z) => V(i, z, side)), q = B.map((z) => V(i + 1, z, side)); let j = 0, k = 0;
        while (j < p.length - 1 || k < q.length - 1) { if (k >= q.length - 1 || (j < p.length - 1 && A[j + 1] <= B[k + 1])) { tri(p[j], p[j + 1], q[k], side < 0); j++; } else { tri(p[j], q[k + 1], q[k], side < 0); k++; } }
        line(p[0], q[0]); line(p.at(-1), q.at(-1));
      }
      for (const [y0, y1, up] of [[lo, lo, false], [high(hi, i), high(hi, i + 1), true]]) { const a = V(i, y0, 1), b = V(i, y0, -1), c = V(i + 1, y1, -1), d = V(i + 1, y1, 1); tri(a, b, c, !up); tri(a, c, d, !up); }
    }
  });
  const full = (i, z) => i >= 0 && i < n && runs[i].some(([lo, hi]) => lo < z && z < (hi ?? Infinity));
  S.forEach((s, i) => {
    const Z = breaks[i], in2 = (k) => (k < 0 || k >= Z.length - 1 ? [false, false] : [full(i - 1, (Z[k] + Z[k + 1]) / 2), full(i, (Z[k] + Z[k + 1]) / 2)]);
    Z.forEach((z, k) => {
      const [l, r] = in2(k), [dl, dr] = in2(k - 1);
      if ((l + r + dl + dr) % 2 || (s === peak && k === Z.length - 1)) line(V(i, z, 1), V(i, z, -1));
      if (l === r) return;
      const a = V(i, z, -1), b = V(i, z, 1), c = V(i, Z[k + 1], 1), d = V(i, Z[k + 1], -1); tri(a, b, c, !l); tri(a, c, d, !l); line(a, d); line(b, c);
    });
  });
  return { pos, idx, edges };
}
/** Its true edges as lines [[p, q]], for a ghost and for what a window takes. */
export function edgesOf(w, tol = 20) { const m = meshOf(w, tol), at = (i) => m.pos.slice(3 * i, 3 * i + 3); return Array.from({ length: m.edges.length / 2 }, (_, i) => [at(m.edges[2 * i]), at(m.edges[2 * i + 1])]); }

// ---------------------------------------------------------------- divided, moved, named

export function splitGeneric(w, s) {
  const G = geoOf(w), L = G.L, least = LIMITS.len; if (!(s >= least - NEAR && s <= L - least + NEAR)) return no('short', { min: least });
  const hit = (w.open || []).find((o) => s > o.at - LIMITS.gap + NEAR && s < o.at + o.w + LIMITS.gap - NEAR); if (hit) return no('opening', { at: Math.round(hit.at) });
  if (w.tops?.length === 4 && Math.abs(s - w.tops[2]) <= AT_PEAK) s = w.tops[2]; else if (w.tops?.length === 4 && Math.abs(s - w.tops[2]) < PEAK_OFF - NEAR) return no('peak', { min: PEAK_OFF });
  const p = G.at(s, -offOf(w)), [t0, t1] = w.tops ? minusLine(w.tops, s, L) : [], own = (a, b, tops, from, to) => {
    const { rise, tops: _, open, ...rest } = w, C = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return checkGeneric({ ...rest, a, b, ...(rise ? { rise: G.sgn * riseIn(G.R0, C) } : {}), ...(tops ? { tops } : {}), open: (open || []).filter((o) => o.at >= from && o.at < to).map((o) => ({ ...o, at: o.at - from })) });
  };
  const first = own(w.a, p, t0, 0, s), second = own(p, w.b, t1, s, Infinity);
  return first.why ? first : second.why ? second : { ok: true, first: first.w, second: second.w };
}

/** Would one of them stand in the other along the same line, as a wall over a part of itself? Walls that cross, meet at their ends or stand side by side do not. */
export function alongside(w, v) {
  if (!(Math.min(w.z1, v.z1) - Math.max(w.z0, v.z0) > 1) || !w.rise !== !v.rise) return false;
  const far = (k) => { const pad = w.t + v.t + Math.abs(w.rise || 0) + Math.abs(v.rise || 0); return Math.max(w.a[k], w.b[k]) + pad < Math.min(v.a[k], v.b[k]) || Math.max(v.a[k], v.b[k]) + pad < Math.min(w.a[k], w.b[k]); };
  if (far(0) || far(1)) return false;
  const G = geoOf(w), V = geoOf(v), p = [0, G.L / 2, G.L].map((s) => V.of(G.at(s))), off = p.map((q) => q.off), s = p.map((q) => q.s);
  return Math.max(...off) - Math.min(...off) < 1 && Math.abs(off[0]) < (w.t + v.t) / 2 - 1 && Math.min(Math.max(...s), V.L) - Math.max(Math.min(...s), 0) > 1;
}

/** Somewhere else: f takes a point [x, y, z] to its new place. flipped: f is a mirror; then what was left is right. */
export function moveGeneric(w, f, flipped = false) {
  const a = f([w.a[0], w.a[1], w.z0]), b = f([w.b[0], w.b[1], w.z0]), up = a[2] - w.z0, out = { ...w, a: [r6(a[0]), r6(a[1])], b: [r6(b[0]), r6(b[1])], z0: r3(w.z0 + up), z1: r3(w.z1 + up) };
  if (flipped) { if (w.rise) out.rise = -w.rise; if (w.side) out.side = w.side === 'left' ? 'right' : 'left'; }
  return out;
}

export function numberedGeneric(w, list = []) {
  let most = 0, taken = !w.no; for (const x of list) { if (x.no > most) most = x.no; if (x.no === w.no) taken = true; }
  return taken ? { no: most + 1, ...w, no: most + 1 } : w;
}
export function numberOf(w, list = []) {
  const no = w.no || list.findIndex((x) => x.id === w.id) + 1 || 1; let twin = 1; for (const x of list) { if (x.id === w.id) break; if (x.no === no) twin++; }
  return no + (twin > 1 ? ` (${twin})` : '');
}
/** Its own name, or its number and type. The number is no mark, and on no drawing. */
export const nameOf = (w, t, list = []) => w.name || t('gwall.name.n', { n: numberOf(w, list), type: t('gwall.type.' + w.type) });
export { STEEP, PEAK_OFF };
