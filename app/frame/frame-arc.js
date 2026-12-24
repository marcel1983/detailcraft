/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-arc.js — a straight element that stands for a piece of a curved member. DOM-free, imports nothing. mm, radians.
 *
 * The frame has only straight elements (frame-solve.js). A curved member is a row of them with their nodes on its true center line; each may carry
 * the piece of the line it stands for, and then its results are read on that line and in the section's own axes there, not on the chord:
 *   member.arc = { ds, k, tau, x, n, y }   ds the true length · k 1 / radius · tau the twist of the line, radians a mm (a helix) · at its start, in the
 *                world: x the way it goes, n toward the center of the bend, y the section's local y (x and y as frame-model.js axesOf has them)
 *   member.bent = 1, 2 …                  which stretch between two joints of its curved member the element is in; on every element of one, bent or not
 * The line is the exact arc or helix: a turn about a fixed axis with a steady climb (the axis w = tau·x + k·b, b = x × n).
 *
 *   cleanArc(raw, Pi, Pj)       → untrusted → the arc, or null when it does not go from node to node (LOOSE mm)
 *   arcAt(arc, Pi, Pj, s)       → { p, ex, ey, ez } on the true line, s along it from the start (the nodes' own places at its ends)
 *   chordLoad(load, arc, chord) → the same load on the straight element: places and sizes are given along the true length, and the whole of it is kept
 *   lengthOf(m, chord)          → the true length of an element
 *   arcK, armOf, goesOn, stretches, innerNodes, bentDeflection: below
 */
const LOOSE = 5;            // mm: nodes are merged within 1 mm at each end
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, s, b, t, c, r) => [0, 1, 2].map((i) => a[i] * s + b[i] * t + c[i] * r);

/** The displacement along the line from its start, and where a direction of the start is turned to. */
function screw(arc, s) {
  const b = cross(arc.x, arc.n), W = [0, 1, 2].map((i) => arc.tau * arc.x[i] + arc.k * b[i]), w = Math.hypot(...W);
  if (!(w * arc.ds > 1e-12)) return { d: arc.x.map((v) => v * s), turn: (q) => q };
  const e = W.map((v) => v / w), f = w * s, c = Math.cos(f), n = Math.sin(f);
  const turn = (q) => mix(q, c, cross(e, q), n, e, dot(e, q) * (1 - c));
  const up = dot(arc.x, e), flat = arc.x.map((v, i) => v - up * e[i]);
  return { d: mix(e, up * s, flat, n / w, cross(e, flat), (1 - c) / w), turn };
}

export function arcAt(arc, Pi, Pj, s) {
  const a = screw(arc, s), end = screw(arc, arc.ds).d, f = s / arc.ds;
  const ex = a.turn(arc.x), ey = a.turn(arc.y);
  return { p: [0, 1, 2].map((i) => Pi[i] + a.d[i] + (Pj[i] - Pi[i] - end[i]) * f), ex, ey, ez: cross(ex, ey) };
}

export function cleanArc(raw, Pi, Pj) {
  if (!raw || typeof raw !== 'object') return null;
  const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  const dir = (v) => (Array.isArray(v) && v.length === 3 && v.every((q) => typeof q === 'number' && Number.isFinite(q)) && Math.abs(Math.hypot(...v) - 1) < 1e-6 ? [...v] : null);
  const arc = { ds: num(raw.ds, 1e-6, 1e7), k: num(raw.k, 0, 1), tau: num(raw.tau, -1, 1), x: dir(raw.x), n: dir(raw.n), y: dir(raw.y) };
  if (Object.values(arc).includes(null) || Math.abs(dot(arc.x, arc.n)) > 1e-6 || Math.abs(dot(arc.x, arc.y)) > 1e-6) return null;
  if (Math.hypot(arc.k, arc.tau) * arc.ds > Math.PI / 2) return null;      // too much of a turn for one straight element
  const d = screw(arc, arc.ds).d;
  return Math.hypot(...[0, 1, 2].map((i) => Pj[i] - Pi[i] - d[i])) <= LOOSE ? arc : null;
}

export function chordLoad(l, arc, chord) {
  if (!arc) return l;
  const q = chord / arc.ds;
  if (l.type === 'point') return { ...l, a: l.a * q };
  return { ...l, w: l.w / q, ...(l.w2 !== undefined ? { w2: l.w2 / q } : {}), ...(l.a !== undefined ? { a: l.a * q } : {}), ...(l.b !== undefined ? { b: l.b * q } : {}) };
}

export const lengthOf = (m, chord) => (m.arc ? m.arc.ds : chord);

// 4-point Gauss-Legendre
const G4 = [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461], [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]];
/**
 * The 12 × 12 stiffness of the piece of arc itself between its two nodes, in the axes of its chord: { E, G, A, Iy, Iz, J } of the section, ax = frame-model.js
 * axesOf(Pi, Pj, roll). The end j is let go and the movements that six unit forces give it are added up along the true line from bending, twist and axial force
 * (the same three a straight element has); that flexibility turned over is its stiffness, and equilibrium gives the rest. A row of straight stiffnesses makes a
 * bar that is soft in twist too stiff or too soft by (length of an element / span)², whatever its angle; this one has none of that.
 */
export function arcK(arc, ax, Pi, Pj, { E, G, A, Iy, Iz, J }) {
  const own = (v) => [dot(v, ax.ex), dot(v, ax.ey), dot(v, ax.ez)], F = new Float64Array(36), C = [1 / (E * A), 1 / (G * J), 1 / (E * Iy), 1 / (E * Iz)];
  for (const [g, w] of G4) {
    const q = arcAt(arc, Pi, Pj, arc.ds * (g + 1) / 2), r = own([0, 1, 2].map((i) => Pj[i] - q.p[i])), x = own(q.ex), y = own(q.ey), z = own(q.ez);
    // the section's [N, T, My, Mz] of a unit force, then of a unit moment, along each axis at j: the moment of e at the arm r is r × e, and a · (r × e) = e · (a × r)
    const [bt, by, bz] = [x, y, z].map((a) => cross(a, r)), B = [[...x, 0, 0, 0], [...bt, ...x], [...by, ...y], [...bz, ...z]];
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { let v = 0; for (let i = 0; i < 4; i++) v += B[i][a] * B[i][b] * C[i]; F[a * 6 + b] += v * w * arc.ds / 2; }
  }
  const K = inverse(F), L = ax.L, k = new Float64Array(144);
  // what holds the start: the force turned round, and its moment about the start, whose arm is the chord, along x: x × (Fx, Fy, Fz) = (0, -Fz, Fy)
  const H = (row, b) => (row === 4 ? -(K[4 * 6 + b] - L * K[2 * 6 + b]) : row === 5 ? -(K[5 * 6 + b] + L * K[6 + b]) : -K[row * 6 + b]);
  for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) { k[(6 + a) * 12 + 6 + b] = K[a * 6 + b]; k[a * 12 + 6 + b] = k[(6 + b) * 12 + a] = H(a, b); }
  // k_ii = -(k_ij)·Hᵀ: the same turning of each row
  for (let a = 0; a < 6; a++) { const r = (b) => k[a * 12 + 6 + b]; for (let b = 0; b < 6; b++) k[a * 12 + b] = b === 4 ? -(r(4) - L * r(2)) : b === 5 ? -(r(5) + L * r(1)) : -r(b); }
  return k;
}
/** How far the middle of the arc is off the middle of its chord, in the chord's axes [y, z]: the loads act there, not on the chord. */
export function armOf(arc, ax, Pi, Pj) { const d = arcAt(arc, Pi, Pj, arc.ds / 2).p.map((v, i) => v - (Pi[i] + Pj[i]) / 2); return [dot(d, ax.ey), dot(d, ax.ez)]; }
/** A symmetric, positive 6 × 6 turned over (Gauss-Jordan; scaled, as its rows are of forces and of moments). */
function inverse(F) {
  const n = 6, d = Array.from({ length: n }, (_, i) => 1 / Math.sqrt(F[i * n + i])), a = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => F[i * n + j] * d[i] * d[j]), ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]]; const v = a[c][c]; for (let j = 0; j < 2 * n; j++) a[c][j] /= v;
    for (let r = 0; r < n; r++) if (r !== c && a[r][c]) { const f = a[r][c]; for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j]; }
  }
  const out = new Float64Array(36); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i * n + j] = (a[i][n + j] + a[j][n + i]) / 2 * d[i] * d[j];
  return out;
}

/** Is member k of a model a further element of the same stretch of a curved member as the one before it? Lists show a stretch once. */
export const goesOn = (members, k) => !!members[k].bent && !!members[k - 1]?.bent && members[k - 1].bent === members[k].bent && members[k - 1].from?.part === members[k].from?.part && members[k - 1].j === members[k].i;

/** The elements of a model as lists show them: [[k]] for a straight one, [[k, k + 1 …]] for a stretch of a curved member. */
export function stretches(members) {
  const out = [];
  members.forEach((_, k) => { if (goesOn(members, k)) out[out.length - 1].push(k); else out.push([k]); });
  return out;
}
/** The nodes inside a stretch, which no list needs to show. */
export function innerNodes(members) {
  const out = new Set();
  members.forEach((m, k) => { if (goesOn(members, k)) out.add(m.i); });
  return out;
}

/**
 * How far a curved member moves off the straight lines between its joints. list = its elements in order; joints = frame-design.js jointsOf's answer.
 * Between every two of its joints (its ends, where another member meets it, where it is held): the largest distance of a place from where it would be
 * if the line between the two had only moved with them, over the span: the largest straight distance between two places of that part. An end that
 * nothing holds or meets is measured from the joint next to it.
 *   → { value, L (mm, the span), x (mm along the member from its start), free }
 */
export function bentDeflection(prep, list, diagrams, joints) {
  const S = [], mark = [], free = [];
  const open = (nd) => !joints?.held.has(nd) && (joints?.parts.get(nd)?.size ?? 2) < 2;
  let s = 0;
  list.forEach((k, i) => {
    const e = prep.mem[k], d = diagrams[i], { ex, ey, ez } = e.ax, o = prep.P[e.i], m = prep.model.members[k];
    if (i === 0) { mark.push(0); free.push(open(m.i)); }
    d.x.forEach((x, q) => {
      if (i && q === 0) return;
      const A = d.axes ? d.axes[q] : [ex, ey, ez], p = d.base ? d.base[q] : [0, 1, 2].map((a) => o[a] + ex[a] * x);
      S.push({ s: s + x, p, u: [0, 1, 2].map((a) => A[0][a] * d.dx[q] + A[1][a] * d.dy[q] + A[2][a] * d.dz[q]) });
    });
    s += lengthOf(m, e.ax.L);
    if (i === list.length - 1 || !open(m.j)) { mark.push(S.length - 1); free.push(open(m.j)); }
  });
  const far = (a, b) => { let L = 0; const step = Math.max(1, Math.floor((b - a) / 60)); for (let i = a; i <= b; i += step) for (let j = i + step; j <= b; j += step) L = Math.max(L, Math.hypot(S[i].p[0] - S[j].p[0], S[i].p[1] - S[j].p[1], S[i].p[2] - S[j].p[2])); return Math.max(L, Math.hypot(...[0, 1, 2].map((q) => S[a].p[q] - S[b].p[q]))); };
  let best = { value: 0, L: far(0, S.length - 1), x: 0, free: false };
  const take = (value, L, x, f) => { if (L > 0 && value / L > best.value / best.L) best = { value, L, x, free: f }; };
  const over = (a, b, base, f) => { let v = 0, x = 0; for (let i = a; i <= b; i++) { const w = Math.hypot(...[0, 1, 2].map((q) => S[i].u[q] - base(i, q))); if (w > v) { v = w; x = S[i].s; } } if (v > 0) take(v, far(a, b), x, f); };
  const n = mark.length, lo = free[0] && n > 2 ? 1 : 0, hi = free[n - 1] && n - 1 > lo ? n - 2 : n - 1;
  if (lo > 0) over(mark[0], mark[1], (_, q) => S[mark[1]].u[q], true);
  if (hi < n - 1) over(mark[hi], mark[n - 1], (_, q) => S[mark[hi]].u[q], true);
  for (let a = lo; a < hi; a++) for (let b = a + 1; b <= hi; b++) {
    const i = mark[a], j = mark[b];
    over(i, j, (r, q) => S[i].u[q] + (S[j].u[q] - S[i].u[q]) * (S[r].s - S[i].s) / (S[j].s - S[i].s), false);
  }
  return best;
}
