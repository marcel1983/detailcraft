/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/gutter-body.js — gutters and downspouts (made.gutters of gutter-build.js) as points, faces and lines: for the 3D view and for the drawings, so that the two cannot differ. Pure: no DOM, no three.js. Millimetres, in the axes of the model.
 *
 *   sectionOf(g) → [[x, z]]       the line of its sheet, from the top of its back on: x away from the building from the line of the edge, z from the top of its back (0) down. A half round in short straight pieces
 *   ringOf(g) → [[x, z]]          the same with its thickness, closed: outside and back along the inside. Where nobody gave one it is drawn 0.5 thick
 *   pointOf(g, u, x, z) → [x, y, z]     u in the axis of the surface, x and z as above, without its fall        dropAt(g, u) → how much lower it is there than at its high end
 *   gutterBody(g) → [{ key, part, faces: [[p × 4]], lines: [[p, p]] }]       one for each part, with its caps        key of a part: 'g.eave.1/2', for two of them have one record
 *   downBody(g, d) → [{ key, leg, faces, lines }]       one for each straight leg of a downspout (of g.downs)        pipeRing(pipe) → [[along, out]] its outline round its middle
 *   boxesOf(g), pipeBoxes(g, d) → [{ c, ax: [3], h: [3] }]      middle, axes and half sizes: for who looks whether they run into something
 */
import { add, sub, mul, dot, cross, norm } from '../geom.js';
import { legsOfGutter } from './drains.js';

const RAD = Math.PI / 180, ROUND = 12, THIN = 0.5, LIP = 3;
export function sectionOf(g) {
  const x0 = g.x0 ?? 0; if (g.form === 'half') { const r = g.w / 2, P = g.back > 0 ? [[x0, 0]] : []; for (let i = 0; i <= ROUND; i++) { const a = Math.PI * i / ROUND; P.push([x0 + r - r * Math.cos(a), -g.back - r * Math.sin(a)]); } if (g.lip > 0) P.push([x0 + g.w - g.lip, -g.back]); return P; }
  const P = [[x0 - (g.edge === 'valley' ? g.lip : 0), 0]]; for (const [l, a] of g.legs || legsOfGutter(g)) { const [x, z] = P.at(-1); P.push([x + l * Math.cos(a * RAD), z + l * Math.sin(a * RAD)]); } return P;
}
export function ringOf(g) {
  const P = sectionOf(g), t = g.t || THIN, n = P.length, N = P.slice(1).map((p, i) => { const d = [p[0] - P[i][0], p[1] - P[i][1]], l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; });   // to the inside of the channel
  const side = (k) => P.map((p, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], c = 1 + a[0] * b[0] + a[1] * b[1], s = c < 0.2 ? 1 / 0.2 : 1 / c; return [p[0] + (a[0] + b[0]) * s * k, p[1] + (a[1] + b[1]) * s * k]; }); return [...side(-t / 2), ...side(t / 2).reverse()];
}
/** How much lower it is at u than at its high end: every outlet is at one height, and from there it rises on both sides; or it goes down one way. */
export function dropAt(g, u) {
  if (!g.fall || !g.slope) return 0; const p = g.parts.find((q) => u >= q.u0 - 1e-6 && u <= q.u1 + 1e-6) || g.parts[u < g.parts[0].u0 ? 0 : g.parts.length - 1];
  if (g.slope !== 'mid') return g.fall / 1000 * Math.max(0, g.slope === 'left' ? u - p.u0 : p.u1 - u);
  const near = Math.min(...g.downs.filter((d) => d.legs.length && d.u >= p.u0 - 1e-6 && d.u <= p.u1 + 1e-6).map((d) => Math.abs(d.u - u))); return Number.isFinite(near) ? Math.max(0, g.drop - g.fall / 1000 * near) : 0;
}
export const lineAt = (g, u) => add(g.a, mul(sub(g.b, g.a), (u - g.uv[0]) / (g.uv[1] - g.uv[0])));
export function pointOf(g, u, x, z) { const p = lineAt(g, u); return [p[0] + g.h[0] * x, p[1] + g.h[1] * x, p[2] + g.top - g.a[2] + z]; }

/** A row of sections joined: faces between each two, lines along their corners and round their ends. */
function joined(rows, closed) {
  const n = rows[0].length, m = closed ? n : n - 1, faces = [], lines = [];
  for (let j = 1; j < rows.length; j++) { const A = rows[j - 1], B = rows[j]; for (let i = 0; i < m; i++) faces.push([A[i], B[i], B[(i + 1) % n], A[(i + 1) % n]]); for (let i = 0; i < n; i++) lines.push([A[i], B[i]]); }
  for (const R of [rows[0], rows.at(-1)]) for (let i = 0; i < m; i++) lines.push([R[i], R[(i + 1) % n]]); return { faces, lines };
}
/** Where a part bends: at its ends, at its outlets and half way between them. */
export function stations(g, p) { const at = new Set([p.u0, p.u1]); if (g.fall && g.slope === 'mid') for (const d of g.downs) if (d.legs.length) for (const u of [d.u, ...d.share]) if (u > p.u0 + 1 && u < p.u1 - 1) at.add(u); return [...at].sort((a, b) => a - b); }
/** The cap of one end: from the corner at the bottom of its back to each piece of the line, and straight over from its lip to its back. */
function capOf(g, S, R) { const P = R.filter((_, i) => g.edge !== 'valley' || (S[i][0] > g.x0 - 1e-6 && S[i][0] < g.x0 + g.w + 1e-6)), n = P.length; return { faces: P.slice(2).map((_, i) => [P[1], P[i + 2], P[(i + 3) % n], P[(i + 3) % n]]), lines: [[P[n - 1], P[0]]] }; }
export function gutterBody(g) {
  const S = sectionOf(g); return g.parts.map((p, i) => {
    const at = stations(g, p), rows = at.map((u, j) => { const low = dropAt(g, u), k = j === 0 ? p.mitre[0] : j === at.length - 1 ? p.mitre[1] : 0; return S.map(([x, z]) => pointOf(g, u + k * x, x, z - low)); }), { faces, lines } = joined(rows, false), caps = [rows[0], rows.at(-1)].filter((_, k) => p.shut[k]).map((R) => capOf(g, S, R));
    return { key: g.key + '/' + (i + 1), part: i + 1, faces: [...faces, ...caps.flatMap((c) => c.faces)], lines: [...lines, ...caps.flatMap((c) => c.lines)] };
  });
}
export function pipeRing(p) { if (p.form === 'round') return Array.from({ length: 16 }, (_, i) => [p.a / 2 * Math.cos(i * Math.PI / 8), p.a / 2 * Math.sin(i * Math.PI / 8)]); const [a, b] = [p.a / 2, p.b / 2]; return [[-a, -b], [a, -b], [a, b], [-a, b]]; }
const wayOf = (g) => { const d = norm(sub(g.b, g.a)); return norm([d[0], d[1], 0]); };
export function downBody(g, d) {
  const along = wayOf(g), R = pipeRing(d.pipe); return d.legs.map((l, i) => { const x = norm(sub(l.b, l.a)), out = norm(cross(along, x)), put = (o) => R.map(([a, b]) => add(add(o, mul(along, a)), mul(out, b))); return { key: d.key, leg: i + 1, ...joined([put(l.a), put(l.b)], true) }; });
}
export function boxesOf(g) {
  const out = []; for (const p of g.parts) {
    const a = pointOf(g, p.u0, 0, 0), b = pointOf(g, p.u1, 0, 0), x = norm(sub(b, a)), y = [...g.h], n = cross(x, y), up = n[2] < 0 ? mul(n, -1) : n, mid = mul(add(a, b), 0.5), deep = Math.max(g.depth, g.back) + (g.drop || 0), L = Math.hypot(...sub(b, a)) / 2;
    const put = (x0, x1, z0, z1) => out.push({ c: add(add(mid, mul(y, (x0 + x1) / 2)), [0, 0, (z0 + z1) / 2]), ax: [x, y, up], h: [L, (x1 - x0) / 2, (z1 - z0) / 2] }); put(g.x0, g.x0 + g.w, -deep, 0); if (g.edge === 'valley' && g.lip > 0) { put(g.x0 - g.lip, g.x0, -LIP, 0); put(g.x0 + g.w, g.x0 + g.w + g.lip, -LIP, 0); }
  }
  return out;
}
export function pipeBoxes(g, d) { const along = wayOf(g); return d.legs.map((l) => { const x = norm(sub(l.b, l.a)); return { c: mul(add(l.a, l.b), 0.5), ax: [x, along, norm(cross(along, x))], h: [Math.hypot(...sub(l.b, l.a)) / 2, d.pipe.a / 2, d.pipe.b / 2] }; }); }
/** How deep two boxes are in each other; 0: they are apart. Separating axes: the three of each, and the nine square to one of each. */
export function into(A, B) {
  const d = sub(B.c, A.c); let least = Infinity; for (const q of [...A.ax, ...B.ax, ...A.ax.flatMap((a) => B.ax.map((b) => cross(a, b)))]) { const l = Math.hypot(...q); if (l < 1e-6) continue; const n = mul(q, 1 / l), r = (X) => X.ax.reduce((s, a, i) => s + Math.abs(dot(a, n)) * X.h[i], 0), g = r(A) + r(B) - Math.abs(dot(d, n)); if (g <= 0) return 0; least = Math.min(least, g); } return least;
}
