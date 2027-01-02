/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and refusal codes only; the app words them */
/**
 * wall-arc.js — the curved concrete wall: a wall of state.rc.elements with one more field, `rise` (as of a generic wall: how far the middle of its centre line is from the straight line a to b, + to the left).
 * Its line comes from gwall.js; here is what bars, lists and sheets ask beside that. Pure: no DOM, no words. Millimetres. Nothing here is a check of strength.
 * A concrete column has a `rise` too, of another meaning: whether something is an arc is asked with isArc and never by the field alone.
 *
 *   isArc(el)   usesArc(state)        is it a curved wall · has the model any, or a wall that says how its level bars are bent
 *   MEASURED                          where a radius and the width of an opening are measured until somebody chooses: THE place to change it. 'centre' | 'outer' | 'inner'. The record always has the centre line
 *   toCentre(R, t, at)  fromCentre    a radius given at a face → at the centre line, and back          widthToCentre(w, R, t, at)  widthFromCentre      the same for a width along the wall
 *   lengthOf(el)                      along its centre line, of any wall
 *   cleanRise(a, b, rise, t)          → { rise } (0: so flat that it is a straight wall) | { why: 'half' | 'inner', vars }      words: gwall.err.<why>
 *   arcEnds(el, a, b)                 → { ok, patch: { a, b, rise? } } | { why, vars }      other ends, the radius stays        arcRadius(el, R, side)  → { ok, patch: { rise } }: R at the centre line, side 'left' | 'right'; without R: straight
 *   flatOf(el)                        the unrolled wall: a at 0,0, b at its length, without rise and bend
 *   arcSays(el)                       { R, Ro, Ri, C, h, deg, L, Lo, Li, sgn, c }      radii and lengths at the centre line, the outer and the inner face
 *   setOut(el, most = 13)             [{ x, mid, outer, inner }]      offsets from the chord, x from its middle; null past the end of a face; the last one is the end of the chord
 *   arcBox(el)                        { o, ex, ey, ez, size, arc: true }      a box along the chord that holds it
 *   arcPieces(el)                     [convex piece of volume.js]      without its openings; the sum is the exact volume of the arc
 *   layerAt(G, t, n)                  { off, r, k }      of a layer n from face 0 (the left one): from the centre line, its radius, its length over that of the centre line
 *   uprightK(el, G, du, db)           { lo, hi }      k of the inner and the outer layer of upright bars, db thick, behind level ones of du: one layer when the wall has one
 *   levelBar(G, s0, s1, off, z)       { pts, rc, r, length, turn }      from s0 to s1 along the centre line; a vertex where the tangents meet, one for each 90 degrees or less
 *   arcForm(r, length, db, site)      { dims: { A, B, C }, length, radii, form, arc: true, site? }      A: radius to the outside, to 10 mm; B: chord and C: rise, out to out
 *   endU(o)                           { pts, leg, width } | null      a U-bar at an end: plain, turned so that its legs lie along the chord, as wide as the curve leaves room for. o: { G, t, low (the start), m (its web from the end), leg, cover, db, least (between its legs, center to center) }
 *   endRoom(o, jamb)                  the longest leg, o.leg at most, that ends at the cover before a side on the ray `jamb` from this end (along the centre line)
 *   endTie(o, jamb)                   { o, along, out, w, h }      the closed tie of a pier from this end to `jamb`, square to the ray of its middle; w, h between centre lines
 *   legGap(leg, r)                    how far the middle of a straight leg is from the arc through its ends
 *   legHits(groups, dbOf)             at how many places the straight legs of the U-bars run into an upright bar; their bends are not looked at
 *   arcChecks(el, info, note)         what is said of it beside the checks of any wall
 */
import { geoOf, stations, withEnds, withRadius, LIMITS } from '../gwall.js';
import { prism } from './volume.js';

export const MEASURED = Object.freeze({ radius: 'centre', width: 'centre' });
export const INNER_LEAST = 300, GAP_SAID = 10, PUSH = 20, LINTEL = 4;   // proposals of this program, not of a code: least radius at the inside of a level bar · gap that is told · radius over thickness · width of an opening over thickness
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, HAIR = 1e-6;

export const isArc = (el) => el?.kind === 'wall' && !!el.rise;
export const usesArc = (state) => !!state?.rc?.elements?.some((e) => e.kind === 'wall' && (!!e.rise || e.bend !== undefined));

const faceOff = (t, at) => (at === 'outer' ? t / 2 : at === 'inner' ? -t / 2 : 0);
export const toCentre = (R, t, at = MEASURED.radius) => R - faceOff(t, at);
export const fromCentre = (R, t, at = MEASURED.radius) => R + faceOff(t, at);
export const widthToCentre = (w, R, t, at = MEASURED.width) => w * R / (R + faceOff(t, at));
export const widthFromCentre = (w, R, t, at = MEASURED.width) => w * (R + faceOff(t, at)) / R;
export const lengthOf = (el) => (isArc(el) ? geoOf(el).L : Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]));

export function cleanRise(a, b, rise, t) {
  const C = Math.hypot(b[0] - a[0], b[1] - a[1]), h = r6(rise); if (!h || !(C > 0)) return { rise: 0 };
  if (Math.abs(h) >= C / 2) return { why: 'half', vars: {} };
  const { R } = geoOf({ a, b, rise: h }); if (R > LIMITS.radius) return { rise: 0 };
  return R - t / 2 < LIMITS.inner - 0.01 ? { why: 'inner', vars: {} } : { rise: h };
}
/** Only the line of it: what gwall.js asks of a whole wall is then always met. Its thickness too, which goes to 2000 there and to 3000 here: what the thickness has to do with the radius is asked after that (made). */
const lineOf = (el, over = {}) => ({ type: 'other', a: el.a, b: el.b, ...(el.rise ? { rise: el.rise } : {}), z0: 0, z1: 1000, t: LIMITS.tMin, ...over });
const made = (r, t, patch) => (!r.ok ? r : r.w.rise && geoOf(r.w).R - t / 2 < LIMITS.inner - 0.01 ? { why: 'inner', vars: {} } : { ok: true, patch: { ...patch, rise: r.w.rise } });
export function arcEnds(el, a, b) {
  if (!isArc(el)) return { ok: true, patch: { a, b } };
  return made(withEnds(lineOf(el), a, b), el.t, { a, b });
}
export function arcRadius(el, R, side = el.rise < 0 ? 'right' : 'left') {
  if (!R) return { ok: true, patch: { rise: 0 } };
  return made(withRadius(lineOf(el, { rise: undefined }), R, side), el.t, {});
}

export function flatOf(el) { const { rise, bend, ...rest } = el; return { ...rest, a: [0, 0], b: [lengthOf(el), 0] }; }

export function arcSays(el) {
  const G = geoOf(el), { R, C, L, sgn, c } = G, Ro = R + el.t / 2, Ri = R - el.t / 2, turn = L / R;
  return { R, Ro, Ri, C, h: Math.abs(el.rise), deg: turn * 180 / Math.PI, L, Lo: turn * Ro, Li: turn * Ri, sgn, c };
}

export function setOut(el, most = 13) {
  const { R, Ro, Ri, C, h } = arcSays(el), half = C / 2, sin = half / R, base = R - h, at = (r, x) => (x > r * sin + HAIR ? null : Math.sqrt(Math.max(0, r * r - x * x)) - base);
  const steps = [...(half <= 600 ? [100] : []), ...(half <= 1500 ? [250] : []), 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000], step = steps.find((s) => Math.ceil(half / s - 1e-6) + 1 <= most) || half;
  const xs = Array.from({ length: Math.ceil(half / step - 1e-6) }, (_, i) => i * step);
  return [...xs, half].map((x) => ({ x, mid: x === half ? 0 : at(R, x), outer: at(Ro, x), inner: at(Ri, x) }));
}

export function arcBox(el) {
  const { Ro, Ri, R, C, h, sgn } = arcSays(el), u = [(el.b[0] - el.a[0]) / C, (el.b[1] - el.a[1]) / C], left = [-u[1], u[0]], sin = C / 2 / R, base = R - h, half = Ro * sin, lo = Ri * base / R - base, hi = Ro - base;   // from the chord, towards the crown
  const top = sgn > 0 ? hi : -lo, x = C / 2 - half;
  return { o: [el.a[0] + u[0] * x + left[0] * top, el.a[1] + u[1] * x + left[1] * top, el.z0], ex: [u[0], u[1], 0], ey: [0, 0, 1], ez: [-left[0], -left[1], 0], size: [2 * half, el.z1 - el.z0, hi - lo], arc: true };
}

/** What is full over its foot between two stations, from below. */
function fullIn(el, m) {
  const H = el.z1 - el.z0, out = []; let from = 0;
  for (const o of (el.open || []).filter((q) => q.at < m && m < q.at + q.w).sort((p, q) => p.sill - q.sill)) { if (o.sill > from + HAIR) out.push([from, o.sill]); from = Math.max(from, o.sill + o.h); }
  if (H > from + HAIR) out.push([from, H]); return out;
}
export function arcPieces(el) {
  const G = geoOf(el), S = stations(el, 1, (el.open || []).flatMap((o) => [o.at, o.at + o.w]), G), h = el.t / 2;
  return S.slice(1).flatMap((s, i) => {
    const a = (s - S[i]) / G.R, k = a > 1e-4 ? Math.sqrt(a / Math.sin(a)) : 1, pt = (q, off) => { const p = G.at(q, off); return [G.c[0] + (p[0] - G.c[0]) * k, G.c[1] + (p[1] - G.c[1]) * k]; };   // k: a straight piece has the area of its sector
    const pts = [pt(S[i], -h), pt(s, -h), pt(s, h), pt(S[i], h)];
    return fullIn(el, (s + S[i]) / 2).map(([z0, z1]) => prism({ o: [0, 0, el.z0 + (z0 + z1) / 2], u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], width: z1 - z0, pts }));
  });
}

// ---------------------------------------------------------------- bars

export function layerAt(G, t, n) { const off = t / 2 - n, r = G.R + G.sgn * off; return { off, r, k: r / G.R }; }

export function uprightK(el, G, du, db) {
  const d = el.cover + du + db / 2, ks = (el.faces === 2 ? [d, el.t - d] : [el.t / 2 + du / 2]).map((n) => layerAt(G, el.t, n).k); return { lo: Math.min(...ks), hi: Math.max(...ks) };
}
export function levelBar(G, s0, s1, off, z) {
  const r = G.R + G.sgn * off, turn = (s1 - s0) / G.R, n = Math.max(1, Math.ceil(turn / (Math.PI / 2) - 1e-9)), step = (s1 - s0) / n, out = (r / Math.cos(turn / n / 2) - G.R) * G.sgn;
  return { pts: [[...G.at(s0, off), z], ...Array.from({ length: n }, (_, i) => [...G.at(s0 + (i + 0.5) * step, out), z]), [...G.at(s1, off), z]], rc: Array(n).fill(r), r, turn, length: r * turn };
}

const HALF = 0.01;   // radii often end in exactly half a millimetre (a cover of 40 and a bar of 25), and what the six decimals of the record leave must not say which way they are rounded: a wall that is turned keeps its marks
export function arcForm(r, length, db, site = false) {
  const half = length / r / 2, out = r + db / 2, near = Math.round(r + HALF);
  return { dims: { A: Math.round((out + HALF) / 10) * 10, B: 2 * out * Math.sin(half), C: out - (r - db / 2) * Math.cos(half) }, length, radii: [near], form: 'R' + near + (site ? ' site' : ''), arc: true, ...(site ? { site: true } : {}) };
}

export const legGap = (leg, r) => leg * leg / (8 * r);

/** An upright bar is a point in plan. Less than a millimetre is none: in a straight wall the legs touch these bars. */
export function legHits(groups, dbOf) {
  const up = groups.filter((g) => /-v$/.test(g.role)).flatMap((g) => g.polys.map((p) => ({ x: p[0][0], y: p[0][1], z: [p[0][2], p.at(-1)[2]].sort((a, b) => a - b), r: dbOf(g.bar) / 2 }))); let n = 0;
  for (const g of groups) if (g.role === 'edge') for (const p of g.polys) for (const [a, b] of [[p[0], p[1]], [p[3], p[2]]]) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), r = dbOf(g.bar) / 2 - 1;
    for (const q of up) { if (a[2] < q.z[0] || a[2] > q.z[1]) continue; const k = ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / l; if (k > 0 && k < l - g.rc && Math.abs((q.x - a[0]) * dy - (q.y - a[1]) * dx) / l < q.r + r) n++; }
  }
  return n;
}

/** The plan at a place along the centre line: x along it from a to b, y from the centre of the arc. */
function onRay(G, s) { const p = G.at(s, 0), o = [(p[0] - G.c[0]) / G.R, (p[1] - G.c[1]) / G.R], T = G.T(s); return { o, T, at: (x, y) => [G.c[0] + o[0] * y + T[0] * x, G.c[1] + o[1] * y + T[1] * x] }; }
const rims = ({ G, t, cover, db }) => [G.R - t / 2 + cover + db / 2, G.R + t / 2 - cover - db / 2];
/** Both legs are square to the ray of their middle. The inner one comes nearest to its face there and the outer one at its two ends, so the U is narrower than in a straight wall by what the curve takes.
 *  turn: from the end of the wall to that ray; ends: to the end of the inner leg, which is the farther one. */
function legsOf(o, leg) {
  const [ri, ro] = rims(o), l = leg - o.db / 2, q = ro * ro - l * l / 4; if (!(q > 0)) return null;
  const far = Math.hypot(ri, l / 2), half = Math.atan2(l / 2, ri);
  return { l, ri, far, turn: half + Math.asin(Math.min(1, o.m / far)), half, w: Math.floor(Math.sqrt(q) - ri + o.db + HAIR) - o.db };   // whole millimetres, so that the two ends have one mark
}
export function endU(o) {
  const { G, low, leg } = o, q = legsOf(o, leg); if (!q || q.w < (o.least ?? 0) || q.w <= o.db) return null;
  const s = q.turn * G.R, F = onRay(G, low ? s : G.L - s), way = low ? 1 : -1, a = -way * q.l / 2, inner = [F.at(-a, q.ri), F.at(a, q.ri)], outer = [F.at(-a, q.ri + q.w), F.at(a, q.ri + q.w)], [p, r] = G.sgn > 0 ? [outer, inner] : [inner, outer];   // face 0 first
  return { pts: [p[0], p[1], r[1], r[0]], leg, width: q.w + o.db };
}
export function endRoom(o, jamb) {
  const fits = (leg) => { const q = legsOf(o, leg); if (!q) return false; const left = jamb / o.G.R - q.turn - q.half; return left > 0 && q.far * Math.sin(Math.min(left, Math.PI / 2)) >= o.cover - HAIR; };
  if (fits(o.leg)) return o.leg; let a = 0, b = o.leg; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (fits(m)) a = m; else b = m; } return Math.floor(a + HAIR);
}
export function endTie(o, jamb) {
  const { G, low } = o, [ri, ro] = rims(o), half = jamb / G.R / 2, w = 2 * (ri * Math.sin(half) - o.m) / Math.cos(half), F = onRay(G, low ? jamb / 2 : G.L - jamb / 2), way = low ? 1 : -1, h = Math.sqrt(Math.max(0, ro * ro - w * w / 4)) - ri;
  return { o: F.at(0, ri + h / 2), along: [F.T[0] * way, F.T[1] * way, 0], out: [F.o[0] * G.sgn, F.o[1] * G.sgn, 0], w, h };   // out: towards face 0
}

export function arcChecks(el, info, note) {
  const G = geoOf(el), out = [], A = info.arc; if (!A) return out;
  const inside = Math.min(...info.layers.map((L) => layerAt(G, el.t, L.dirs.u.nPos).r - A.db / 2));
  if (inside < INNER_LEAST - 0.01) out.push({ id: 'arc-tight', code: 'arc-tight', clause: '', status: 'fail', severity: 'warning', vars: { r: Math.round(inside), min: INNER_LEAST } });
  for (const bar of A.unknown || []) out.push({ ...note('arc-size:' + bar, 'arc-size', '', { bar }), ask: true });
  if (A.ends) out.push({ id: 'arc-ends', code: 'arc-ends', clause: '', status: 'fail', severity: 'warning', vars: { bar: el.ends.bar, count: A.ends } });
  if (A.gap > GAP_SAID) out.push({ ...note('arc-gap', 'arc-gap', '', { gap: Math.round(A.gap * 10) / 10 }), ask: true });
  if (A.gap > GAP_SAID && A.legs) out.push({ ...note('arc-legs', 'arc-legs', '', { n: A.legs }), ask: true });
  if (el.faces === 2 && G.R < PUSH * el.t) out.push(note('arc-push', 'arc-push', ''));
  (el.open || []).forEach((o, i) => { if (o.w > LINTEL * el.t) out.push(note('arc-lintel:' + i, 'arc-lintel', '', { n: i + 1 })); });
  return out;
}
