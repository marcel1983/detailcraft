/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-mesh.js — a formed plate (shell.js) as a closed solid of plane faces, for the views, the files and the clash check. No DOM. Millimeters.
 *   meshOf(V) → { P: [[u, v, z]], faces: [{ v: [index], kind: 'out' | 'in' | 'A' | 'B' | '0' | '1' | 'R' (the rim of a disc) | 'hole', n }], edges: [{ a, b, f: [face, face], sharp }] }
 *       points in the member's frame as in shell.js; a face's points run counter-clockwise seen from outside the steel; kept with V
 *   worldMesh(part) → the same with its points in the model, for a part of build.js
 *   volumeOf(mesh) → mm³
 * The plate is cut in strips along its rulings, more of them round an opening, so that every edge of a face is the edge of one other face.
 */
import { add, sub, mul, dot, cross, norm, len, toWorld } from './geom.js';
import { tessellate } from './plate.js';

const FLAT = 2e-4;   // how far a corner may be off a face's plane before the face is made of triangles

export function meshOf(V) {
  if (V.mesh) return V.mesh;
  const { n, t } = V, { s0, s1 } = V.edges, first = Math.min(s0.sA, s0.sB), last = Math.max(s1.sA, s1.sB), base = V.flatWays ? [0, 1] : [0, 0.25, 0.5, 0.75, 1];
  const ruling = (s) => [V.flat(s, 0), V.flat(s, 1)], lineAt = (e, s) => { const p = V.flat(e.sA, 0), q = V.flat(e.sB, 1); return crossAt(ruling(s), p, q); };
  // the openings: from ruling to ruling, a lower and an upper side
  const holes = V.ops.map((o) => {
    const poly = tessellate(o.loop, 5), at = poly.map((p) => V.find(p[0], p[1])), lo = at.reduce((a, b) => (b.s < a.s ? b : a)), hi = at.reduce((a, b) => (b.s > a.s ? b : a));
    const xs = Array.from({ length: 17 }, (_, i) => (i === 0 ? lo.s : i === 16 ? hi.s : (lo.s + hi.s) / 2 - (hi.s - lo.s) / 2 * Math.cos(Math.PI * i / 16)));
    return { lo: lo.s, hi: hi.s, xs, at: (s) => { if (s <= lo.s + 1e-9) return [lo.f, lo.f]; if (s >= hi.s - 1e-9) return [hi.f, hi.f]; const [a, b] = ruling(s), fs = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], d = [b[0] - a[0], b[1] - a[1]], e = [q[0] - p[0], q[1] - p[1]], den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-12) return; const w = [p[0] - a[0], p[1] - a[1]], k = (w[0] * d[1] - w[1] * d[0]) / den; if (k >= -1e-9 && k <= 1 + 1e-9) fs.push((w[0] * e[1] - w[1] * e[0]) / den); }); return [Math.min(...fs), Math.max(...fs)]; } };
  });
  const seen = new Set([first, last]); for (const b of V.breaks) if (b > first && b < last) seen.add(b); for (const s of [s0.sA, s0.sB, s1.sA, s1.sB]) seen.add(s); for (const h of holes) for (const s of h.xs) seen.add(s);
  if (V.rim) { const k = 2 * Math.max(8, Math.min(24, Math.ceil(Math.PI / 4 / Math.acos(1 - 0.25 / Math.max(1, V.rim.r))))); for (let i = 1; i < k; i++) seen.add((first + last) / 2 - (last - first) / 2 * Math.cos(Math.PI * i / k)); }
  const X = [...seen].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 1e-7 || holes.some((h) => s === h.lo || s === h.hi)).filter((s, i, l) => !i || s > l[i - 1]);
  const bounds = (s) => { if (V.rim) return V.rim.at(s); let lo = 0, hi = 1; for (const [e, sg] of [[s0, 1], [s1, -1]]) { const a = Math.min(e.sA, e.sB), b = Math.max(e.sA, e.sB); if (b - a < 1e-9 || s < a - 1e-9 || s > b + 1e-9) continue; const f = s <= a + 1e-9 ? (e.sA === a ? 0 : 1) : s >= b - 1e-9 ? (e.sA === b ? 0 : 1) : lineAt(e, s); if ((e.sB - e.sA) * sg > 0) hi = Math.min(hi, f); else lo = Math.max(lo, f); } return [lo, hi]; };
  const cols = X.map((s) => { const [lo, hi] = bounds(s), on = holes.map((h) => (s >= h.lo && s <= h.hi ? h.at(s) : null)), fs = [...base.filter((f) => f > lo + 1e-9 && f < hi - 1e-9), lo, hi, ...on.filter(Boolean).flat()].sort((a, b) => a - b).filter((f, i, l) => !i || f - l[i - 1] > 1e-9); return { s, lo, hi, on, fs }; });
  const P = [], ids = new Map(), spots = new Map(), middle = (k, f) => V.mid(cols[k].s, f), id = (k, f, out) => { const c = cols[k], g = c.fs.reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a)), key = k + '|' + g + '|' + out; let i = ids.get(key); if (i === undefined) { const p = V.place(c.s, g, out ? t / 2 : -t / 2), at = p.map((v) => Math.round(v * 1e4)).join() + out + (k > 0.7 * cols.length ? 'z' : k < 0.3 * cols.length ? 'a' : ''); i = spots.get(at); if (i === undefined) { i = P.length; P.push(p); spots.set(at, i); } ids.set(key, i); } return i; };   // the rulings of a flat side may all start at one point
  const faces = [], put = (v, kind) => {
    v = v.filter((p, i) => p !== v[(i + v.length - 1) % v.length]); if (v.length < 3) return;
    const N = normalOf(v.map((i) => P[i])); if (!N) return;
    if (v.every((i) => Math.abs(dot(sub(P[i], P[v[0]]), N)) < FLAT)) { faces.push({ v, kind, n: N }); return; }
    if (v.length === 4) { const q = len(sub(P[v[0]], P[v[2]])) <= len(sub(P[v[1]], P[v[3]])) ? [[v[0], v[1], v[2]], [v[0], v[2], v[3]]] : [[v[1], v[2], v[3]], [v[1], v[3], v[0]]]; for (const w of q) { const m = normalOf(w.map((i) => P[i])); if (m) faces.push({ v: w, kind, n: m }); } }
  };
  const strip = (kl, L, kr, R, out) => {   // a piece between two rulings: one plane face when it is one, else triangles from the one side to the other
    const l = L.map((f) => id(kl, f, out)), r = R.map((f) => id(kr, f, out)), all = [...r, ...[...l].reverse()].filter((p, i, q) => p !== q[(i + q.length - 1) % q.length]), way = out ? all : [...all].reverse(), N = normalOf(way.map((i) => P[i])), kind = out ? 'out' : 'in'; if (!N) return;
    if (way.every((i) => Math.abs(dot(sub(P[i], P[way[0]]), N)) < FLAT)) { faces.push({ v: way, kind, n: N }); return; }
    let i = 0, j = 0; const tri = (a, b, c) => { const v = out ? [a, b, c] : [c, b, a], m = a === b || b === c || a === c ? null : normalOf(v.map((q) => P[q])); if (m) faces.push({ v, kind, n: m }); };
    while (i < l.length - 1 || j < r.length - 1) { const goR = i === l.length - 1 || (j < r.length - 1 && len(sub(middle(kr, R[j + 1]), middle(kl, L[i]))) <= len(sub(middle(kl, L[i + 1]), middle(kr, R[j]))) + 1e-9); if (goR) { tri(l[i], r[j], r[j + 1]); j++; } else { tri(l[i], r[j], l[i + 1]); i++; } }
  };
  const side = (k0, f0, k1, f1, kind) => put([id(k1, f1, true), id(k0, f0, true), id(k0, f0, false), id(k1, f1, false)], kind);
  const between = (c, a, b) => c.fs.filter((f) => f >= a - 1e-10 && f <= b + 1e-10);
  for (let k = 0; k + 1 < cols.length; k++) {
    const a = cols[k], b = cols[k + 1], mid = (a.s + b.s) / 2, on = holes.map((h, i) => (mid > h.lo && mid < h.hi ? { a: a.on[i], b: b.on[i] } : null)).filter(Boolean).sort((p, q) => p.a[0] + p.b[0] - q.a[0] - q.b[0]);
    const edge = (up) => { if (V.rim) return 'R'; for (const [e, tag] of [[s0, '0'], [s1, '1']]) { const x = Math.min(e.sA, e.sB), y = Math.max(e.sA, e.sB); if (mid > x && mid < y && ((e.sB - e.sA) * (tag === '0' ? 1 : -1) > 0) === up) return tag; } return up ? 'B' : 'A'; };
    let lo = [a.lo, b.lo], kind = edge(false);
    for (const h of [...on, null]) {
      const hi = h ? [h.a[0], h.b[0]] : [a.hi, b.hi], top = h ? 'hole' : edge(true), L = between(a, lo[0], hi[0]), R = between(b, lo[1], hi[1]);
      strip(k, L, k + 1, R, true); strip(k, L, k + 1, R, false); side(k, lo[0], k + 1, lo[1], kind); side(k + 1, hi[1], k, hi[0], top);
      if (h) { lo = [h.a[1], h.b[1]]; kind = 'hole'; }
    }
  }
  // the seams that lie on one ruling
  for (const [k, tag] of [[0, '0'], [cols.length - 1, '1']]) { const c = cols[k], fs = c.fs; if (c.hi - c.lo < 1e-9) continue; const l = tag === '0' ? [...fs].reverse() : fs; put([...l.map((f) => id(k, f, true)).reverse(), ...l.map((f) => id(k, f, false))], tag); if (faces[faces.length - 1]?.kind !== tag || faces.filter((q) => q.kind === tag).length === 0) for (let i = 0; i + 1 < l.length; i++) side(k, l[i], k, l[i + 1], tag); }
  // the edges, each with the two faces it is between
  const by = new Map(); faces.forEach((f, i) => f.v.forEach((p, j) => { const q = f.v[(j + 1) % f.v.length], key = p < q ? p * 1e7 + q : q * 1e7 + p, e = by.get(key); if (e) e.f.push(i); else by.set(key, { a: p, b: q, f: [i] }); }));
  const edges = [...by.values()]; for (const e of edges) { const [p, q] = e.f.map((i) => faces[i]); e.sharp = !p || !q || ((p.kind !== q.kind || (p.kind !== 'out' && p.kind !== 'in')) && dot(p.n, q.n) < 0.8); }
  return (V.mesh = { P, faces, edges });
}
function normalOf(p) { let n = [0, 0, 0]; for (let i = 1; i + 1 < p.length; i++) n = add(n, cross(sub(p[i], p[0]), sub(p[i + 1], p[0]))); return len(n) > 1e-7 ? norm(n) : null; }
function crossAt([a, b], p, e) { const d = [e[0] - p[0], e[1] - p[1]], w = [b[0] - a[0], b[1] - a[1]]; return ((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / (w[0] * d[1] - w[1] * d[0]); }

const WORLD = new WeakMap();
export function worldMesh(part) {
  let m = WORLD.get(part); if (m) return m; const q = meshOf(part.shell), f = part.shellFrame, dir = (v) => add(add(mul(f.u, v[0]), mul(f.v, v[1])), mul(f.x, v[2]));
  m = { P: q.P.map((p) => toWorld(f, p[2], p[0], p[1])), faces: q.faces.map((g) => ({ ...g, n: dir(g.n) })), edges: q.edges }; WORLD.set(part, m); return m;
}
/** A face as triangles of its point numbers. Its points may lie on one line along a side, so no triangle is made of three of those. */
export function trianglesOf(face, P) {
  const v = face.v; if (v.length === 3) return [v]; const out = [], l = [...v], turn = (a, b, c) => dot(cross(sub(P[b], P[a]), sub(P[c], P[b])), face.n);
  while (l.length > 3) {
    let best = -1, most = 0; for (let i = 0; i < l.length; i++) { const a = l[(i + l.length - 1) % l.length], b = l[i], c = l[(i + 1) % l.length], k = turn(a, b, c) / (len(sub(P[a], P[b])) * len(sub(P[b], P[c])) + 1e-30); if (k > most + 1e-12 && okLeft(l, i, turn)) { most = k; best = i; } }
    if (best < 0) best = 0; out.push([l[(best + l.length - 1) % l.length], l[best], l[(best + 1) % l.length]]); l.splice(best, 1);
  }
  out.push(l); return out;
}
/** Is what is left still a face with an area, not all on one line? */
function okLeft(l, i, turn) { const r = l.filter((_, j) => j !== i); return r.some((_, j) => turn(r[j], r[(j + 1) % r.length], r[(j + 2) % r.length]) > 1e-9); }
export const volumeOf = (m) => m.faces.reduce((s, f) => s + trianglesOf(f, m.P).reduce((q, [a, b, c]) => q + dot(m.P[a], cross(m.P[b], m.P[c])) / 6, 0), 0);
