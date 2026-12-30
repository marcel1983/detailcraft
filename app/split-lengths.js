/* SPDX-License-Identifier: Apache-2.0 */
/**
 * split-lengths.js — where to cut something every given length, and where what is left over goes. Pure: no DOM, no words, no imports. Millimetres.
 *
 *   everyCuts(a, b, { len, gap, rest, least, most })  → { cuts, lengths } | { why, vars }
 *       a, b    where it begins and ends on its own line; the lengths are counted from there
 *       len     of each whole piece · gap: left open between two pieces · rest: 'end' | 'start' | 'both', where the shorter piece goes ('both': shared equally, one at each end)
 *       cuts    the middles of the gaps, on the same line as a and b · lengths: of the pieces, from a to b
 *       why     'len' the length is no number or less than a piece may be · 'long' it is not longer than one piece: nothing to cut · 'rest' what is left over does not make a piece (at both ends: 'rest-both', r = each)
 *               'many' more pieces than `most`
 *   piecesSaid(lengths, say)   → '3 × 6000 + 2400', from the start to the end
 *   cutRing(p, u, v, w, d)     → [[point, point], …]   the outline of a section w × d round p, drawn a little larger than it: the mark of a cut
 */
export const SLACK = 0.5;     // a length within this of a multiple is that multiple: the last piece takes the difference
const HAIR = 1e-6;

export function everyCuts(a, b, { len, gap = 0, rest = 'end', least = 10, most = 100 }) {
  const T = b - a; len = Number(len);
  if (!Number.isFinite(len) || len < least) return { why: 'len', vars: { min: least } };
  const n = Math.floor((T + gap + SLACK) / (len + gap)), left = T + gap - n * (len + gap);   // left: of T, after n pieces and the gaps between them
  if (!(n >= 1) || (n === 1 && left <= SLACK)) return { why: 'long', vars: { L: T, len } };
  const exact = left <= SLACK, both = rest === 'both', r = both ? (left - 2 * gap) / 2 : left - gap, count = n + (exact ? 0 : both ? 2 : 1);
  if (!exact && r < least - HAIR) return { why: both ? 'rest-both' : 'rest', vars: { n, len, left, r: Math.max(0, r), min: least } };
  if (count > most) return { why: 'many', vars: { n: count, max: most } };   // said before any list is made
  const whole = Array(n).fill(len), lengths = exact ? [...whole.slice(1), len + left] : both ? [r, ...whole, r] : rest === 'start' ? [r, ...whole] : [...whole, r], cuts = [];
  let at = a;
  for (const l of lengths.slice(0, -1)) { cuts.push(at + l + gap / 2); at += l + gap; }
  return { cuts, lengths };
}

export function piecesSaid(lengths, say) {
  const out = [];
  for (const l of lengths) { const s = say(l), last = out[out.length - 1]; if (last?.s === s) last.n++; else out.push({ s, n: 1 }); }
  return out.map((q) => (q.n > 1 ? q.n + ' × ' + q.s : q.s)).join(' + ');
}

export function cutRing(p, u, v, w, d) {
  const more = Math.max(w, d) * 0.12, W = w / 2 + more, D = d / 2 + more, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => p.map((x, j) => x + u[j] * i * W + v[j] * k * D));
  return c.map((q, i) => [q, c[(i + 1) % 4]]);
}
