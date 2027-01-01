/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * mas/mas-lay.js — how a wall of pieces (mas-rec.js) is laid: its courses, its pieces, what is cut, and what would avoid the cuts. Pure: no DOM, no words. Millimetres.
 *
 *   layOf(w) → { L, H, N, courses: [{ n, z0, z1, pieces: [{ x0, x1, z0, z1, kind: 'whole' | 'half' | 'cut' }] }], fill: [{ n, h, over?, under? }] }     kept by the record; not to be written on
 *     x is from a, z from w.z0, both of the piece itself without joints; the pieces of a course by z0, then x0. N: how many courses have pieces
 *     fill   strips with no piece in them, to make up with mortar: h over course n. over, under: of which opening (its number in w.open) it is over the head or under the sill; neither: at the top
 *   countOf(w) → { whole, half, cuts: [{ l, h, n }] in whole mm, pieces, m2: net, mortar: m³ or null (not given); without waste }        netOf(w) → m²
 *   smallOf(w) → [l]     piers that are shorter than a quarter of a piece, each length once
 *   advise(w) → { cut, line, lower, upper, head, opens: [{ i, at, sill: [z], head: [z] }] }
 *     cut            is there a cut piece        line: the length by itself needs none        lower, upper: the nearest lengths at which the line of the wall has none (null: there is no such length, as where course 1 begins at another place)
 *     head           the upright joint, 6 to 12, with which this wall has no cut piece at all, or null
 *     opens          where an opening would meet the joints: `at`, null when it does, or has no such place in the wall; sills and heads on a course, below and above, none when it is on one
 *
 * The rules. Course n goes from (n-1)(h + joint) to n(h + joint) over z0, its joint at the bottom. Odd courses begin at the start, even ones half a module (l + head) before it, or at the same
 * place in stack bond; the pattern goes on over doors and windows. In a run between two ends or jambs: whole and half pieces when the upright joints can share the difference (each loses TIGHT at
 * most; they gain one joint together at most, and none gets over WIDE); else no piece is under a quarter of a piece, its neighbour gives what is missing; a run no longer than a piece is one piece, or two halves with their joint.
 * Beside an opening a course is cut straight at the jamb; under a sill and over a head that are not on a course stand pieces cut in height, when they are LEAST high and a quarter of the piece,
 * with an upright joint between them and the pieces at each jamb; a strip that is less than LEAST long between those joints is made up with mortar.
 * TIGHT, a quarter and LEAST are choices made here; WIDE is the joint that is usual at most with made pieces. Nothing of this is a check of strength.
 */
import { badOpening } from '../gwall.js';
import { bodyOf } from './mas-rec.js';

export const TIGHT = 1, WIDE = 12, LEAST = 20;
const E = 0.01, SAME = 1, r3 = (v) => Math.round(v * 1000) / 1000 + 0, lenOf = (w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);

/** The pieces of one run p to q, whose course has whole pieces at x0 + k(l + j). */
function runOf(p, q, x0, l, j) {
  const M = l + j, out = [];
  for (let k = Math.floor((p - x0) / M + 1e-9); x0 + k * M < q - E; k++) { const a = Math.max(p, x0 + k * M), b = Math.min(q, x0 + k * M + l); if (b - a > E) out.push(b - a); }
  return out.length ? fit(out, p, q, l, j) : [];
}
function fit(S, p, q, l, j) {
  const wide = Math.max(WIDE, j), least = l / 4, n = S.length - 1, left = () => q - p - S.reduce((s, v) => s + v, 0) - (S.length - 1) * j; let gap = left();
  const place = (g) => { const jj = S.length > 1 ? j + g / (S.length - 1) : j; let x = p; return S.map((v) => { const a = x; x += v + jj; return [r3(a), r3(a + v)]; }); };
  if (n) for (const i of [n, 0]) for (const to of [l, (l - j) / 2]) {   // an end piece that is whole or half but for little
    const d = S[i] - to; if (Math.abs(d) > E && gap + d >= -TIGHT * n - E && (gap + d <= TIGHT * n + E || (gap + d <= j + E && j + (gap + d) / n <= wide + E))) { S[i] = to; gap = left(); }
  }
  if (q - p <= l + TIGHT + E && !(n === 1 && S.every((v) => Math.abs(v - (l - j) / 2) <= E))) return [[r3(p), r3(Math.min(q, p + l))]];
  if (n && gap / n + j <= wide + E && gap >= -TIGHT * n - E && S[0] >= least - E && S[n] >= least - E) return place(gap);
  const mend = (i, o) => { const both = S[o] + S[i]; if (S[i] < least - E && both >= 2 * least) { S[i] = least; S[o] = both - least; } };   // an end under a quarter: its neighbour gives what is missing
  if (n) { mend(n, n - 1); mend(0, 1); gap = left(); }
  if (Math.abs(gap) <= E) return place(0);
  if (n && j + gap / n <= wide + E) return place(gap);
  const both = S[n] + gap - j;   // a gap that the joints cannot take: the last piece and a quarter take it
  if (both >= 2 * least) { S[n] = Math.min(l, both - least); S.push(both - S[n]); } else S[n] = Math.min(l, S[n] + gap);
  return place(left());
}

const kept = new WeakMap();
export function layOf(w) { let r = kept.get(w); if (!r) { r = lay(w); kept.set(w, r); } return r; }
function lay(w) {
  const { l, h } = w.piece, j = w.head, M = l + j, C = h + w.joint, L = lenOf(w), H = w.z1 - w.z0, open = w.open || [], least = Math.max(LEAST, h / 4), half = (l - j) / 2, courses = [], fill = [], from = typeof w.start === 'number' ? w.start : 0;
  const kind = (d, hi) => (Math.abs(hi - h) > SAME ? 'cut' : Math.abs(d - l) <= SAME ? 'whole' : Math.abs(d - half) <= SAME ? 'half' : 'cut');
  for (let n = 1; n <= Math.ceil(H / C - 1e-6); n++) {
    const z0 = (n - 1) * C, z1 = Math.min(H, n * C), lo = z0 + w.joint, x = w.bond === 'stack' || n % 2 ? from : from - M / 2, pieces = [];
    if (z1 - lo < least - E) { if (z1 - z0 > E) fill.push({ n: n - 1, h: r3(z1 - z0) }); continue; }
    for (const c of cellsOf(open, lo, z1, L, j)) {
      if (c.hi - c.lo < least - E || c.c - c.a < LEAST - E && c.c - c.a < L - E) { fill.push({ n: n - 1, ...stripOf(open, c, z0) }); continue; }
      const P = w.start === 'b' ? runOf(L - c.c, L - c.a, x, l, j).map(([a, b]) => [r3(L - b), r3(L - a)]) : runOf(c.a, c.c, x, l, j);
      for (const [a, b] of P) pieces.push({ x0: a, x1: b, z0: r3(c.lo), z1: r3(c.hi), kind: kind(b - a, c.hi - c.lo) });
    }
    courses.push({ n, z0: r3(z0), z1: r3(z1), pieces: pieces.sort((p, q) => p.z0 - q.z0 || p.x0 - q.x0) });
  }
  return { L: r3(L), H: r3(H), N: courses.length, courses, fill };
}
/** What is full in a course from lo to hi, as rectangles { a, c, lo, hi }: cut straight at the jambs, those of one height joined. Where two of them meet at a jamb, the one over or under the opening is a joint shorter: the jamb itself is straight. */
function cellsOf(open, lo, hi, L, j) {
  const at = open.filter((o) => o.sill < hi - E && o.sill + o.h > lo + E); if (!at.length) return [{ a: 0, c: L, lo, hi }];
  const xs = [...new Set([0, L, ...at.flatMap((o) => [o.at, o.at + o.w])])].sort((p, q) => p - q), out = [];
  for (let i = 1; i < xs.length; i++) {
    const m = (xs[i - 1] + xs[i]) / 2; let z = lo;
    const put = (b) => { if (b - z > E) { const d = out.find((q) => q.c === xs[i - 1] && q.lo === z && q.hi === b); if (d) d.c = xs[i]; else out.push({ a: xs[i - 1], c: xs[i], lo: z, hi: b }); } };
    for (const o of at.filter((q) => q.at < m && m < q.at + q.w).sort((p, q) => p.sill - q.sill)) { put(o.sill); z = Math.max(z, o.sill + o.h); } put(hi);
  }
  const short = (c, x, end) => { const q = out.find((d) => d !== c && d[end === 'a' ? 'c' : 'a'] === x && d.lo < c.hi - E && c.lo < d.hi - E), in1 = (d) => at.some((o) => (o.at === x || o.at + o.w === x) && o.at < d.c && d.a < o.at + o.w); return !!q && in1(c) && (!in1(q) || c.lo > q.lo); };   // both by an opening of their own, one over a head and one under a sill: the upper one
  return out.map((c) => ({ ...c, a: c.a + (short(c, c.a, 'a') ? j : 0), c: c.c - (short(c, c.c, 'c') ? j : 0) }));
}
/** A strip that is too low for a piece: under a sill it takes the joint below it too. */
function stripOf(open, c, z0) {
  const beside = (z) => open.findIndex((o) => o.at < c.c - E && c.a < o.at + o.w - E && Math.abs(z(o)) < E), under = beside((o) => o.sill - c.hi), over = beside((o) => o.sill + o.h - c.lo);
  return under >= 0 ? { h: r3(c.hi - z0), under } : { h: r3(c.hi - c.lo), ...(over >= 0 ? { over } : {}) };
}

export const netOf = (w) => (lenOf(w) * (w.z1 - w.z0) - (w.open || []).reduce((s, o) => s + o.w * o.h, 0)) / 1e6;
export function countOf(w) {
  const c = { whole: 0, half: 0 }, by = new Map(); let n = 0;
  for (const k of layOf(w).courses) for (const p of k.pieces) { n++; if (p.kind !== 'cut') { c[p.kind]++; continue; } const l = Math.round(p.x1 - p.x0), h = Math.round(p.z1 - p.z0), key = l + 'x' + h, q = by.get(key); if (q) q.n++; else by.set(key, { l, h, n: 1 }); }
  const m2 = netOf(w); return { ...c, cuts: [...by.values()].sort((p, q) => q.l - p.l || q.h - p.h), pieces: n, m2, mortar: w.mortar ? m2 * w.mortar / 1000 : null };
}
export function smallOf(w) { const S = new Set(); for (const k of layOf(w).courses) for (const p of k.pieces) if (p.x1 - p.x0 < w.piece.l / 4 - 0.5 && p.z1 > k.z1 - E && p.z0 < k.z0 + w.joint + E) S.add(Math.round(p.x1 - p.x0)); return [...S]; }

const noCuts = (w) => layOf(w).courses.every((k) => k.pieces.every((p) => p.kind !== 'cut'));
/** The line alone: two courses of that length, without openings. */
const lineOk = (w, L) => noCuts({ ...w, a: [0, 0], b: [L, 0], z0: 0, z1: 2 * (w.piece.h + w.joint), open: undefined });
export function advise(w) {
  const { l, h } = w.piece, j = w.head, M = l + j, step = w.bond === 'stack' ? M : M / 2, C = h + w.joint, L = lenOf(w), H = w.z1 - w.z0, cut = !noCuts(w), from = typeof w.start === 'number' ? w.start : 0, k = (L + j) / step;
  const good = (q) => { const v = r3(q * step - j); return v >= 100 && Math.abs(v - L) > SAME && lineOk(w, v) ? v : null; }, other = cut && !lineOk(w, L), lower = other ? good(Math.ceil(k - 1e-6) - 1) : null, upper = other ? good(Math.floor(k + 1e-6) + 1) : null; let head = null;
  if (cut) for (const n of new Set([Math.floor((L + j) / M), Math.ceil((L + j) / M)])) { const v = n > 1 ? r3((L - n * l) / (n - 1)) : 0; if (v >= 6 && v <= WIDE && Math.abs(v - j) > 0.05 && noCuts({ ...w, head: v }) && (head === null || Math.abs(v - j) < Math.abs(head - j))) head = v; }
  const body = bodyOf(w), turn = w.start === 'b', opens = (w.open || []).map((o, i) => {
    const fits = (q) => badOpening({ ...body, open: w.open.map((x, n) => (n === i ? { ...x, ...q } : x)) }) < 0, two = (v) => (Math.abs(v - Math.round(v / C) * C) > SAME && Math.abs(v - H) > SAME ? [Math.floor(v / C) * C, Math.ceil(v / C) * C].map(r3) : []);
    const s0 = turn ? L - o.at - o.w : o.at, near = []; for (const edge of [-j, -o.w]) for (let q = Math.floor((s0 - from - edge) / step) - 1, n = 0; n < 4; n++, q++) near.push(from + q * step + edge);   // one jamb meets the end of a piece, or the other one the beginning of one
    const at = near.some((v) => Math.abs(v - s0) <= SAME) ? null : near.map((v) => r3(turn ? L - v - o.w : v)).filter((v) => fits({ at: v })).sort((p, q) => Math.abs(p - o.at) - Math.abs(q - o.at))[0] ?? null;
    return { i, at, sill: two(o.sill).filter((v) => fits({ sill: v })), head: two(o.sill + o.h).filter((v) => v - o.sill >= 50 && fits({ h: r3(v - o.sill) })) };
  });
  return { cut, line: !cut || lineOk(w, L), lower, upper, head, opens };
}
