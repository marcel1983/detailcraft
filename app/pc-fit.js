/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-fit.js — a plane or a round bar through the points of a picked place of a cloud, and how well they lie on it. No DOM. Millimeters.
 *
 *   gather(C, at, radius, limit, most) → { pts: Float64Array (3 each, from `at`), n, all }
 *   fitPlane(pts, { kind: 'free' | 'upright' | 'level', near }) → { c (a point of it), n, slope (degrees from level), …HOW } | { why }        n up, or toward the side of `eye`
 *   fitCylinder(pts, { near }) → { a, b (the ends of what is seen of its axis), d (diameter), arc (degrees seen around it), …HOW } | { why }
 *     HOW = { rms, p95, most, used, all, off: [mm of each point, NaN = left out] }     points farther than `near` from the first try are left out, and counted: the table on the floor, the pipe behind
 *     why: 'few' | 'none' (nothing flat, nothing round) | 'line' (the points are in one line)
 *   eigen3(m) → [{ v, u }] from the least up
 */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
export function eigen3(m) {
  const a = m.map((r) => [...r]), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let s = 0; s < 60; s++) { let p = 0, q = 1; for (const [i, j] of [[0, 2], [1, 2]]) if (Math.abs(a[i][j]) > Math.abs(a[p][q])) { p = i; q = j; } if (Math.abs(a[p][q]) < 1e-14 * (Math.abs(a[0][0]) + Math.abs(a[1][1]) + Math.abs(a[2][2])) || a[p][q] === 0) break; const h = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(h || 1) / (Math.abs(h) + Math.sqrt(h * h + 1)), c = 1 / Math.sqrt(t * t + 1), n = t * c;
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - n * y; a[k][q] = n * x + c * y; } for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - n * y; a[q][k] = n * x + c * y; } for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - n * y; v[k][q] = n * x + c * y; } }
  return [0, 1, 2].map((i) => ({ v: a[i][i], u: [v[0][i], v[1][i], v[2][i]] })).sort((x, y) => x.v - y.v);
}
export function gather(C, at, radius, limit = null, most = 60000) {
  const out = []; let all = 0; C.forBall(at, radius, (x, y, z) => { if (limit && !limit.in(x, y, z)) return; all++; out.push(x - at[0], y - at[1], z - at[2]); }); if (all <= most) return { pts: Float64Array.from(out), n: all, all };
  const step = all / most, p = new Float64Array(3 * most); for (let i = 0; i < most; i++) { const j = 3 * Math.floor(i * step); p[3 * i] = out[j]; p[3 * i + 1] = out[j + 1]; p[3 * i + 2] = out[j + 2]; } return { pts: p, n: most, all };
}
const dice = () => { let s = 0x2545f491; return (n) => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; }; };
function moments(p, use) { let n = 0; const c = [0, 0, 0], m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; const N = p.length / 3; for (let i = 0; i < N; i++) if (!use || use[i]) { n++; for (let a = 0; a < 3; a++) c[a] += p[3 * i + a]; } if (!n) return { n, c, m }; for (let a = 0; a < 3; a++) c[a] /= n; for (let i = 0; i < N; i++) if (!use || use[i]) for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) m[a][b] += (p[3 * i + a] - c[a]) * (p[3 * i + b] - c[b]); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m[a][b] = (b >= a ? m[a][b] : m[b][a]) / n; for (let a = 0; a < 3; a++) for (let b = 0; b < a; b++) m[a][b] = m[b][a]; return { n, c, m }; }
/** How far the points used are from the shape: r(i) → signed mm. */
function told(N, use, r) { const l = [], off = new Float32Array(N); let s = 0; for (let i = 0; i < N; i++) { if (!use[i]) { off[i] = NaN; continue; } const e = Math.abs(off[i] = r(i)); l.push(e); s += e * e; } l.sort((a, b) => a - b); return { rms: Math.sqrt(s / (l.length || 1)), p95: l[Math.min(l.length - 1, Math.floor(0.95 * l.length))] || 0, most: l.at(-1) || 0, used: l.length, all: N, off }; }

export function fitPlane(p, { kind = 'free', near = 10, eye = null } = {}) {
  const N = p.length / 3, use = new Uint8Array(N), rnd = dice(), at = (i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]; if (N < 10) return { why: 'few' }; let n = null, c = 0, best = 0; const step = Math.max(1, Math.floor(N / 2000));
  for (let k = 0; k < 400; k++) {
    const a = at(rnd(N)); let m; if (kind === 'level') m = [0, 0, 1]; else { const b = at(rnd(N)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; if (kind === 'upright') m = [u[1], -u[0], 0]; else { const w = at(rnd(N)); m = cross(u, [w[0] - a[0], w[1] - a[1], w[2] - a[2]]); } const l = len(m); if (!(l > 1e-6)) continue; m = m.map((v) => v / l); }
    const e = dot(m, a); let hit = 0; for (let i = 0; i < N; i += step) if (Math.abs(m[0] * p[3 * i] + m[1] * p[3 * i + 1] + m[2] * p[3 * i + 2] - e) <= near) hit++; if (hit > best) { best = hit; n = m; c = e; }
  }
  if (!n) return { why: 'line' }; const r = (i) => n[0] * p[3 * i] + n[1] * p[3 * i + 1] + n[2] * p[3 * i + 2] - c; let q = null;
  for (let k = 0; k < 12; k++) {
    let same = true; for (let i = 0; i < N; i++) { const u = Math.abs(r(i)) <= near ? 1 : 0; if (u !== use[i]) { use[i] = u; same = false; } } if (same && k) break; q = moments(p, use); if (q.n < 10) return { why: 'few' };
    if (kind === 'level') n = [0, 0, 1]; else if (kind === 'upright') { const { m } = q, a = 0.5 * Math.atan2(2 * m[0][1], m[0][0] - m[1][1]); if (m[0][0] + m[1][1] < 1) return { why: 'line' }; n = [-Math.sin(a), Math.cos(a), 0]; } else { const e = eigen3(q.m); if (e[1].v < 1e-3 * e[2].v || e[1].v < 1e-6) return { why: 'line' }; n = e[0].u; } c = dot(n, q.c);
  }
  if (q.n < 0.05 * N) return { why: 'none' }; const back = eye ? dot(n, eye) - c < 0 : n[2] < -1e-9 || (Math.abs(n[2]) <= 1e-9 && (n[0] < -1e-9 || (Math.abs(n[0]) <= 1e-9 && n[1] < 0))); if (back) { n = n.map((v) => -v); c = -c; } n = unit(n).map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
  return { c: q.c.map((v, i) => v + n[i] * (c - dot(n, q.c))), n, slope: Math.acos(Math.min(1, Math.abs(n[2]))) * 180 / Math.PI, ...told(N, use, r) };
}
/** Solves m x = v by elimination; null when it says nothing. */
export function solve(m, v) { const n = v.length, a = m.map((r, i) => [...r, v[i]]); for (let i = 0; i < n; i++) { let k = i; for (let j = i + 1; j < n; j++) if (Math.abs(a[j][i]) > Math.abs(a[k][i])) k = j; if (Math.abs(a[k][i]) < 1e-12) return null; [a[i], a[k]] = [a[k], a[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = a[j][i] / a[i][i]; if (f) for (let q = i; q <= n; q++) a[j][q] -= f * a[i][q]; } } return a.map((r, i) => r[n] / r[i]); }
export function fitCylinder(p, { near = 10 } = {}) {
  const N = p.length / 3; if (N < 30) return { why: 'few' }; const rnd = dice(), M0 = moments(p, null), size = Math.sqrt(M0.m[0][0] + M0.m[1][1] + M0.m[2][2]), id = (x, y, z) => x + ',' + y + ',' + z, C = (v) => Math.floor(v / cell), looks = [], S = Math.max(1, Math.floor(N / 20000)); let cell = Math.max(size / 12, 1e-3);
  // which way the surface looks at some of its points, from its neighbors: as few of them as will do, as a round thing is only flat near by
  for (let go = 0; go < 6 && looks.length < 100; go++, cell *= 1.4) { const grid = new Map(); looks.length = 0; for (let i = 0; i < N; i += S) { const k = id(C(p[3 * i]), C(p[3 * i + 1]), C(p[3 * i + 2])); const l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
    for (let k = 0; k < 500; k++) { const i = Math.floor(rnd(N) / S) * S, [x, y, z] = [C(p[3 * i]), C(p[3 * i + 1]), C(p[3 * i + 2])], l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of grid.get(id(x + a, y + b, z + c)) || []) { const e = Math.hypot(p[3 * j] - p[3 * i], p[3 * j + 1] - p[3 * i + 1], p[3 * j + 2] - p[3 * i + 2]); if (e <= cell && l.length < 900) l.push(p[3 * j], p[3 * j + 1], p[3 * j + 2]); } if (l.length < 30) continue; const e = eigen3(moments(Float64Array.from(l), null).m); if (e[1].v > 4 * e[0].v && e[1].v > 0.05 * e[2].v) looks.push([[p[3 * i], p[3 * i + 1], p[3 * i + 2]], e[0].u]); } }
  if (looks.length < 8) return { why: 'none' };
  // two of them give an axis and a radius; the one most points agree with
  let W = null, best = 0; const step = Math.max(1, Math.floor(N / 1500)), far = 20 * size;
  const count = (o, w, R) => { let h = 0; for (let i = 0; i < N; i += step) { const d = [p[3 * i] - o[0], p[3 * i + 1] - o[1], p[3 * i + 2] - o[2]], a = dot(d, w), e = Math.sqrt(Math.max(0, dot(d, d) - a * a)); if (Math.abs(e - R) <= near) h++; } return h; };
  for (let k = 0; k < 1500; k++) { const [a, n] = looks[rnd(looks.length)], [b, m] = looks[rnd(looks.length)], w0 = cross(n, m), l = len(w0); if (l < 0.15) continue; const w = w0.map((v) => v / l), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], mm = cross(m, w), den = dot(n, mm); if (Math.abs(den) < 0.1) continue; const s = dot(d, mm) / den, o = a.map((v, i) => v + s * n[i]), R = Math.abs(s); if (!(R > 0.5) || R > far) continue; const h = count(o, w, R) / (1 + R / far); if (h > best) { best = h; W = { o, w, R }; } }
  if (!W) return { why: 'none' }; let { o, w, R } = W; const use = new Uint8Array(N); let used = 0;
  for (let k = 0; k < 30; k++) {   // least squares of the distances: the axis turned and moved across itself, and the radius
    const e1 = unit(Math.abs(w[0]) < 0.8 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0])), e2 = cross(w, e1), J = Array.from({ length: 5 }, () => new Array(5).fill(0)), g = new Array(5).fill(0); let mid = 0; used = 0; const lim = Math.max(near, k < 4 ? near * 2 : near);
    for (let i = 0; i < N; i++) { const d = [p[3 * i] - o[0], p[3 * i + 1] - o[1], p[3 * i + 2] - o[2]], a = dot(d, w), x = dot(d, e1), y = dot(d, e2), q = Math.hypot(x, y); use[i] = q > 1e-9 && Math.abs(q - R) <= lim ? 1 : 0; if (use[i]) { used++; mid += a; } } if (used < 30) return { why: 'none' }; mid /= used; o = o.map((v, i) => v + mid * w[i]);
    for (let i = 0; i < N; i++) if (use[i]) { const d = [p[3 * i] - o[0], p[3 * i + 1] - o[1], p[3 * i + 2] - o[2]], a = dot(d, w) / size, x = dot(d, e1), y = dot(d, e2), q = Math.hypot(x, y), c = x / q, s = y / q, row = [-c, -s, -a * c, -a * s, -1], e = q - R; for (let u = 0; u < 5; u++) { g[u] -= row[u] * e; for (let v = 0; v < 5; v++) J[u][v] += row[u] * row[v]; } }
    for (let u = 0; u < 5; u++) J[u][u] *= 1 + 1e-9; const x = solve(J, g); if (!x || !x.every(Number.isFinite)) return { why: 'none' }; const cap = Math.min(1, 0.3 * size / (Math.hypot(...x) || 1)); o = o.map((v, i) => v + cap * (x[0] * e1[i] + x[1] * e2[i])); w = unit(w.map((v, i) => v + cap * (x[2] * e1[i] + x[3] * e2[i]) / size)); R += cap * x[4]; if (!(R > 0.5) || R > far) return { why: 'none' }; if (k > 5 && Math.hypot(...x) < 1e-4) break;
  }
  if (used < 0.15 * N) return { why: 'none' }; const e1 = unit(Math.abs(w[0]) < 0.8 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0])), e2 = cross(w, e1), ends = [], turn = [], r = (i) => { const d = [p[3 * i] - o[0], p[3 * i + 1] - o[1], p[3 * i + 2] - o[2]]; return Math.hypot(dot(d, e1), dot(d, e2)) - R; };
  for (let i = 0; i < N; i++) if (use[i]) { const d = [p[3 * i] - o[0], p[3 * i + 1] - o[1], p[3 * i + 2] - o[2]]; ends.push(dot(d, w)); turn.push(Math.atan2(dot(d, e2), dot(d, e1)) * 180 / Math.PI); } ends.sort((a, b) => a - b); const lo = ends[0], hi = ends.at(-1), T = Float64Array.from(turn).sort(), gap = T.reduce((m, v, i) => Math.max(m, i ? v - T[i - 1] : v + 360 - T.at(-1)), 0), arc = gap < 20 ? 360 : 360 - gap; if (arc < 40) return { why: 'none' };
  const up = Math.abs(w[2]) > 0.7 ? w[2] < 0 : Math.abs(w[0]) > Math.abs(w[1]) ? w[0] < 0 : w[1] < 0, A = o.map((v, i) => v + lo * w[i]), B = o.map((v, i) => v + hi * w[i]); return { a: up ? B : A, b: up ? A : B, d: 2 * R, arc, ...told(N, use, r) };
}
