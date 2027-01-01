/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and numbers; the words a person reads come from the app's language file (rc.mesh.*) */
/**
 * mesh-ring.js — welded mesh laid on a slab that was drawn by points (outline.js): the same sheets in the same order as mesh.js lays on a slab by size, cut at its edges, sloped or not, and around its openings. No DOM, no words. Millimetres.
 *
 *   layRing(F, el, key)        → a laid layer as layMesh gives it, F with its ring (elements.js panelBars), and besides:
 *       cells: true            how the others know it        lost   mm² of what was left out: pieces narrower than one pitch, or without one weld
 *       a piece also has part (1, 2 … of its sheet), cells [[[u, v] …]] convex, counter-clockwise, edges [[p, q, cut]] (cut: not a side of the sheet), outline [[[u, v] …]] its loops, runs { L, C } its wires as mesh.js has them, form (what its mark is told by;
 *       absent of a plain rectangle, which has the mark it would have in any slab) and share: of the sheet it is bought with, for what one sheet falls apart in is bought once
 *   diagonalOf(piece)          → [p, q]     the line a drawing puts across a sheet, as much of it as is on the piece
 *   usesMeshPoints(state)      is there a slab by points whose mesh is laid (`meshPts`). One without it has its bars, as before this was made
 *
 * The laid area is the concrete less a strip as wide as the cover along every edge and around every opening. At an inner corner that strip is square, so the mesh stays a little farther away than it must.
 * It is kept as convex cells, and a sheet falls apart where they no longer share a side: a neck too narrow for a wire still holds two parts together here. No wire is added along a cut: the checks say so.
 */
import { STEEL_DENSITY, FACE_OF, heightsOf, sheetPlaces, wiresOf } from './mesh.js';

export const usesMeshPoints = (state) => !!state?.rc?.elements?.some((e) => e.kind === 'slab' && e.meshPts && e.outline && e.mesh);

const E = 1e-6, NEAR = 1e-3, areaOf = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
const boxOf = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))], rect = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];

/** P cut by the line from a to b: [its left part, its right part], null where there is none. */
function split(P, a, b) {
  const n = [a[1] - b[1], b[0] - a[0]], l = Math.hypot(...n) || 1, d = P.map((p) => ((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]) / l); if (d.every((v) => v >= -E)) return [P, null]; if (d.every((v) => v <= E)) return [null, P]; const L = [], R = [];
  P.forEach((p, i) => { const j = (i + 1) % P.length, q = P[j]; if (d[i] >= -E) L.push(p); if (d[i] <= E) R.push(p); if ((d[i] > E && d[j] < -E) || (d[i] < -E && d[j] > E)) { const k = d[i] / (d[i] - d[j]), x = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; L.push(x); R.push(x); } });
  return [L, R].map((Q) => (Q.length > 2 && areaOf(Q) > NEAR ? Q : null));
}
/** What is left of P outside C, both convex: in convex parts. */
function minus(P, C) { let left = P; const out = []; for (let i = 0; i < C.length && left; i++) { const [l, r] = split(left, C[i], C[(i + 1) % C.length]); if (r) out.push(r); left = l; } return left ? out : [P]; }
const common = (P, C) => C.reduce((q, a, i) => q && split(q, a, C[(i + 1) % C.length])[0], P), apart = (p, q) => p[0] > q[2] || q[0] > p[2] || p[1] > q[3] || q[1] > p[3];
/** The concrete as convex cells: in strips from corner to corner. */
function cellsOf(ring) {
  const vs = [...new Set(ring.map((p) => p[1]))].sort((a, b) => a - b), out = [];
  for (let i = 1; i < vs.length; i++) {
    const y0 = vs[i - 1], y1 = vs[i], m = (y0 + y1) / 2, L = ring.map((a, k) => [a, ring[(k + 1) % ring.length]]).filter(([a, b]) => (a[1] > m) !== (b[1] > m)).map(([a, b]) => { const x = (y) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); return { m: x(m), a: x(y0), b: x(y1) }; }).sort((p, q) => p.m - q.m);
    for (let k = 0; k + 1 < L.length; k += 2) { const P = [[L[k].a, y0], [L[k + 1].a, y0], [L[k + 1].b, y1], [L[k].b, y1]].filter((p, j, A) => { const q = A[(j + 1) % 4]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > E; }); if (P.length > 2 && areaOf(P) > NEAR) out.push(P); }
  }
  return out;
}
const strip = (a, b, e) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l * e, (b[1] - a[1]) / l * e], n = [-d[1], d[0]]; return [[a[0] - d[0] - n[0], a[1] - d[1] - n[1]], [b[0] + d[0] - n[0], b[1] + d[1] - n[1]], [b[0] + d[0] + n[0], b[1] + d[1] + n[1]], [a[0] - d[0] + n[0], a[1] - d[1] + n[1]]]; };
export function laidArea(ring, holes, e) {
  let C = cellsOf(ring).map((P) => [P, boxOf(P)]); const less = (B) => { const b = boxOf(B); C = C.flatMap((c) => { if (apart(c[1], b)) return [c]; const q = minus(c[0], B); return q.length === 1 && q[0] === c[0] ? [c] : q.map((P) => [P, boxOf(P)]); }); };
  ring.forEach((a, i) => less(strip(a, ring[(i + 1) % ring.length], e))); for (const h of holes) less(rect([h[0] - e, h[1] - e, h[2] + e, h[3] + e])); return C.map((c) => c[0]);
}

/** How much of the side a → b lies against a side of Q that runs the other way: [from, to] along it, or null. */
function against(a, b, Q) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < E) return null; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], off = (p) => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]), at = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  for (let j = 0; j < Q.length; j++) { const c = Q[j], d = Q[(j + 1) % Q.length]; if (off(c) > NEAR || off(d) > NEAR) continue; const s = Math.max(0, at(d)), e = Math.min(L, at(c)); if (e - s > NEAR) return [s, e]; }
  return null;
}
/** The cells that hang together, in groups. */
function groupsOf(C) {
  const B = C.map(boxOf).map((b) => [b[0] - NEAR, b[1] - NEAR, b[2] + NEAR, b[3] + NEAR]), left = new Set(C.keys()), out = [];
  while (left.size) { const first = left.values().next().value, g = [first]; left.delete(first); for (let i = 0; i < g.length; i++) for (const j of [...left]) if (!apart(B[g[i]], B[j]) && C[g[i]].some((a, k) => against(a, C[g[i]][(k + 1) % C[g[i]].length], C[j]))) { left.delete(j); g.push(j); } out.push(g.map((i) => C[i])); }
  return out;
}
/** The border of cells that hang together: [[p, q]], the body at its left, each side whole. */
function borderOf(C) {
  let S = C.flatMap((P, i) => P.flatMap((a, k) => {
    const b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let runs = L > NEAR ? [[0, L]] : []; for (let j = 0; j < C.length && runs.length; j++) if (j !== i) { const s = against(a, b, C[j]); if (s) runs = runs.flatMap(([x, y]) => [[x, Math.min(y, s[0])], [Math.max(x, s[1]), y]].filter(([m, n]) => n - m > NEAR)); }
    return runs.map((r) => r.map((t) => [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]));
  }));
  const meet = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 5 * NEAR, straight = (a, b, c) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return l > NEAR && Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < 5 * NEAR && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0; };
  for (let i = 0; i < S.length;) { const j = S.findIndex((s, k) => k !== i && meet(S[i][1], s[0]) && straight(S[i][0], s[0], s[1])); if (j < 0) { i++; continue; } S[i] = [S[i][0], S[j][1]]; S.splice(j, 1); if (j < i) i--; }
  const loops = [], left = [...S]; while (left.length) { const l = [left.shift()]; for (;;) { const j = left.findIndex((s) => meet(l.at(-1)[1], s[0])); if (j < 0 || meet(l.at(-1)[1], l[0][0])) break; l.push(left.splice(j, 1)[0]); } loops.push(l.map((s) => s[0])); }
  return { sides: S, loops };
}
/** Where the line at q across axis k runs over the cells. On a side of them it is as on the wider one of its two sides: it is at the cover there, and may be. */
function spans(C, k, q) {
  const o = 1 - k, S = []; for (const y of [q - NEAR, q + NEAR]) for (const P of C) { let lo = Infinity, hi = -Infinity; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[k] <= y) !== (b[k] <= y)) { const x = a[o] + (b[o] - a[o]) * (y - a[k]) / (b[k] - a[k]); lo = Math.min(lo, x); hi = Math.max(hi, x); } }); if (hi - lo > E) S.push([lo, hi]); }
  const out = []; for (const s of S.sort((m, n) => m[0] - n[0])) { const l = out.at(-1); if (l && s[0] <= l[1] + 2 * NEAR) l[1] = Math.max(l[1], s[1]); else out.push([...s]); } return out;
}
const mm = (v) => Math.round(Math.round(v * 100) / 100) + 0;   // in two steps, or a half millimetre goes up in one piece and down in the next

export function layRing(F, el, key) {
  const m = el.mesh?.[key]; if (!m) return null; const T = m.type, face = FACE_OF[key], e = face === 0 ? el.cover.bot : el.cover.top, { U, V } = F, W = U - 2 * e, H = V - 2 * e, flipU = (m.startCorner & 1) === 1, flipV = (m.startCorner & 2) === 2;
  const res = { key, face, cover: e, type: T, lapSide: m.lapSide, lapEnd: m.lapEnd, area: [e, e, U - e, V - e], flip: [flipU, flipV], pieces: [], sheets: 0, removed: 0, dropped: 0, tooMany: false, ...heightsOf(T, e, face, F.t), areaLaid: 0, weight: 0, cells: true, lost: 0 }; if (W <= 0 || H <= 0) return res;
  const turn = ([a, b]) => [flipU ? U - e - a : e + a, flipV ? V - e - b : e + b], back = ([u, v]) => [flipU ? U - e - u : u - e, flipV ? V - e - v : v - e];   // the corner it starts from, and the panel
  const all = laidArea(F.ring.map(back), F.openings.map((h) => boxOf([back([h[0], h[1]]), back([h[2], h[3]])])), e).map((P) => [P, boxOf(P)]), { list, tooMany } = sheetPlaces(m, W, H), removed = new Set(m.removed), sx = flipU ? -1 : 1, sy = flipV ? -1 : 1; res.tooMany = tooMany;
  const on = (a, b) => { const R = [a, b, a + T.length, b + T.width], Q = rect(R); return all.flatMap(([P, box]) => { if (apart(box, R)) return []; const q = common(P, Q); return q ? [q] : []; }); };
  for (const [k, c] of list.entries()) {   // k: its number is that of its place, with concrete there or not: those taken out or moved stay the same ones when a corner of the slab changes
    const mv = m.moved[k], sa = c.sa + (mv ? mv[0] * sx : 0), sb = c.sb + (mv ? mv[1] * sy : 0), C = on(sa, sb); if (!C.length) continue; res.sheets++; if (removed.has(k)) { res.removed++; continue; } const mine = [];
    for (const Q of groupsOf(C)) {
      const box = boxOf(Q.flat()), local = [box[0] - sa, box[1] - sb, box[2] - sa, box[3] - sb], length = box[2] - box[0], width = box[3] - box[1], area = sum(Q, areaOf), { bs, as } = wiresOf(T, local);
      const runs = { L: bs.flatMap((b) => spans(Q, 1, sb + b).map(([p, q]) => [b, p - sa, q - sa])), C: as.flatMap((a) => spans(Q, 0, sa + a).map(([p, q]) => [a, p - sb, q - sb])) };
      if (length < T.pC - E || width < T.pL - E || !runs.L.some(([b, p, q]) => runs.C.some(([a, r, s]) => a > p - NEAR && a < q + NEAR && b > r - NEAR && b < s + NEAR))) { res.dropped++; res.lost += area; continue; }
      const { sides, loops } = borderOf(Q), cut = ([p, q]) => ![[0, sa], [0, sa + T.length], [1, sb], [1, sb + T.width]].some(([i, v]) => Math.abs(p[i] - v) < NEAR && Math.abs(q[i] - v) < NEAR), plain = sides.length === 4 && Math.abs(area - length * width) < 1, r = boxOf([turn([box[0], box[1]]), turn([box[2], box[3]])]), lenL = sum(runs.L, (w) => w[2] - w[1]), lenC = sum(runs.C, (w) => w[2] - w[1]), weight = (lenL * T.dL ** 2 + lenC * T.dC ** 2) * Math.PI / 4 * STEEL_DENSITY * 1e-9;
      const edges = sides.map((s) => [turn(s[0]), turn(s[1]), cut(s)]), from = [flipU ? local[2] - as.at(-1) : as[0] - local[0], flipV ? local[3] - bs.at(-1) : bs[0] - local[1]];
      mine.push({ sheet: k, part: mine.length + 1, row: c.row, col: c.col, rect: r, local, length, width, full: plain && Math.abs(area - T.length * T.width) < 1, nL: new Set(runs.L.map((w) => w[0])).size, nC: new Set(runs.C.map((w) => w[0])).size, wireLength: lenL + lenC, weight, area, mark: '', runs, cells: Q.map((P) => (flipU !== flipV ? [...P].reverse() : P).map(turn)), edges, outline: loops.map((l) => l.map(turn)),
        ...(plain ? {} : { form: from.map(mm).join() + ' ' + edges.map((s) => s.slice(0, 2).map((p) => mm(p[0] - r[0]) + ',' + mm(p[1] - r[1])).sort().join('>')).sort().join(' ') }) });
    }
    for (const p of mine) { p.share = 1 / mine.length; res.areaLaid += p.area; res.weight += p.weight; } res.pieces.push(...mine);
  }
  return res;
}

export function diagonalOf(p) {
  const [a, b] = [[p.rect[0], p.rect[1]], [p.rect[2], p.rect[3]]], S = [], at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const P of p.cells) { let lo = 0, hi = 1; for (let i = 0; i < P.length; i++) { const c = P[i], d = P[(i + 1) % P.length], n = [c[1] - d[1], d[0] - c[0]], s = (a[0] - c[0]) * n[0] + (a[1] - c[1]) * n[1], r = (b[0] - a[0]) * n[0] + (b[1] - a[1]) * n[1]; if (Math.abs(r) < 1e-9) { if (s < 0) hi = -1; } else if (r > 0) lo = Math.max(lo, -s / r); else hi = Math.min(hi, -s / r); } if (hi - lo > E) S.push([lo, hi]); }
  const out = []; for (const s of S.sort((x, y) => x[0] - y[0])) { const l = out.at(-1); if (l && s[0] <= l[1] + 1e-5) l[1] = Math.max(l[1], s[1]); else out.push([...s]); } const best = out.reduce((m, s) => (!m || s[1] - s[0] > m[1] - m[0] ? s : m), null); return best ? best.map(at) : [a, a];
}
