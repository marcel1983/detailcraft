/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-grid.js — a further grid (grids.js) proposed from the lines of a background: a straight one, turned or skewed, or a radial one from its rays and
 * arcs. No DOM, and nothing is made here: ref-make-ui.js shows the list first.
 *
 *   gridKind(r, flat, lines) → 'main' | 'rect' | 'radial'       what the lines chosen look like: along X and Y; in two directions; out of one point
 *   furtherGrid(state, r, flat, lines, kind) → { grid, rows, no: [{ i, why }], why }
 *     grid: { kind, at, turn, cross?, x: [{ label, at }], y: [...] } as cleanGrid takes it, without its name; null when it cannot be made (why: bg.make.no.<why>)
 *     rows: [{ key, axis, at, label, read, had, off, i }]   at: mm or degrees from the first one (a ring: its radius); off: how far (mm) the drawn line
 *           is from the one proposed, at its ends, when over 1; had: a grid line of the model that runs there already
 */
import { CURVE } from './ref-flat.js';
import { place, lieOn } from './ref-rec.js';
import { joined, labelAt, letters } from './ref-make.js';
import { straightLines } from './grids.js';

const deg = (a) => a * 180 / Math.PI, r2 = (v) => Math.round(v * 100) / 100 + 0, r5 = (v) => Math.round(v * 1e5) / 1e5 + 0;
const SAME = 0.1, AXIS = 0.086, FAR_OFF = 25, LEAST = 500, MOST = 200;   // degrees two lines of one family may differ; from X or Y, as ref-make.js; mm a line may be from the one proposed; mm of a grid line; lines looked at
const half = (a) => ((a % 180) + 180) % 180, apart = (a, b) => { const d = Math.abs(half(a) - half(b)); return Math.min(d, 180 - d); };

function straight(r, flat, lines) {
  const P = place(r), no = [], good = [];
  for (const i of lines) if (flat.flag[i] !== CURVE) good.push(i);
  const S = joined(flat, good, 3000 / r.k).map((s) => {
    const a = P.at(s.a), b = P.at(s.b), d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d);
    return { i: s.i, a, b, L, d: d.map((v) => v / L), way: half(deg(Math.atan2(d[1], d[0]))), ends: [labelAt(flat, s.a, [-s.d[0], -s.d[1]]), labelAt(flat, s.b, s.d)] };
  }).filter((s) => { if (s.L < LEAST) { no.push({ i: s.i, why: 'grid-short' }); return false; } return true; });
  if (S.length > MOST) S.splice(MOST).forEach((s) => no.push({ i: s.i, why: 'grid-many' }));
  return { S, no };
}
/** Lines that run the same way, together: [{ way, L, list }], the longest together first. */
function families(S) {
  const out = [];
  for (const s of [...S].sort((a, b) => b.L - a.L)) { const f = out.find((q) => apart(q.way, s.way) < SAME); if (f) { f.list.push(s); f.L += s.L; } else out.push({ way: s.way, L: s.L, list: [s] }); }
  return out.sort((a, b) => b.L - a.L);
}
/** The way of a family from all its lines, the long ones counting more. */
const wayOf = (f) => { let c = 0, s = 0; for (const q of f.list) { const a = q.way * Math.PI / 90; c += q.L * Math.cos(a); s += q.L * Math.sin(a); } return half(deg(Math.atan2(s, c)) / 2); };
const meet = (p, d, q, e) => { const D = d[0] * e[1] - d[1] * e[0]; if (Math.abs(D) < 1e-9) return null; const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / D; return [p[0] + d[0] * t, p[1] + d[1] * t]; };
const offLine = (p, c, d) => Math.abs((p[0] - c[0]) * d[1] - (p[1] - c[1]) * d[0]);

/** The point most of the lines run to, and the lines that do. */
function center(S) {
  let best = null;
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    if (apart(S[i].way, S[j].way) < 1) continue;
    const c = meet(S[i].a, S[i].d, S[j].a, S[j].d); if (!c) continue;
    const on = S.filter((s) => offLine(c, s.a, s.d) <= FAR_OFF), off = on.reduce((n, s) => n + offLine(c, s.a, s.d), 0);
    if (!best || on.length > best.on.length || (on.length === best.on.length && off < best.off)) best = { c, on, off };
    if (best.on.length === S.length && best.off < 1) return best;
  }
  if (!best) return null;
  // the point nearest to all of them
  let a = 0, b = 0, c = 0, x = 0, y = 0;
  for (const s of best.on) { const n = [-s.d[1], s.d[0]], k = n[0] * s.a[0] + n[1] * s.a[1]; a += n[0] * n[0]; b += n[0] * n[1]; c += n[1] * n[1]; x += n[0] * k; y += n[1] * k; }
  const D = a * c - b * b; return { ...best, c: Math.abs(D) < 1e-9 ? best.c : [(x * c - y * b) / D, (a * y - b * x) / D] };
}
/** The radii of the arcs chosen that go round c: [{ at, i }]. The rest of an arc counts too, so a click on any piece of it is enough; a grid bubble is not one. */
function rings(r, flat, lines, c, no) {
  const P = place(r), q = flat.xy, at = (i) => { const a = P.at([q[4 * i], q[4 * i + 1]]), b = P.at([q[4 * i + 2], q[4 * i + 3]]), u = [a[0] - c[0], a[1] - c[1]], v = [b[0] - c[0], b[1] - c[1]], R = Math.hypot(...u); return Math.abs(R - Math.hypot(...v)) <= Math.max(1, R * 1e-5) ? { R, turn: Math.abs(deg(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]))) } : null; };
  const out = [], few = [], strange = [];
  for (const i of lines) {
    if (flat.flag[i] !== CURVE) continue;
    const g = at(i); if (!g || g.R < 100) { strange.push(i); continue; }
    if (![...out, ...few].some((o) => Math.abs(o.R - g.R) < 5)) {
      let turn = 0; for (let j = 0; j < flat.n; j++) if (flat.flag[j] === CURVE && flat.lay[j] === flat.lay[i]) { const h = at(j); if (h && Math.abs(h.R - g.R) < 1) turn += h.turn; }
      (turn >= 10 ? out : few).push({ R: g.R, i });
    }
  }
  if (strange.length + few.length) no.push({ i: (strange[0] ?? few[0].i), why: 'grid-ring', n: strange.length + few.length });
  return out.sort((a, b) => a.R - b.R).map((o) => ({ at: r2(o.R), i: o.i }));
}

export function gridKind(r, flat, lines) {
  const { S } = straight(r, flat, lines); if (!S.length || S.every((s) => apart(s.way, 0) < AXIS || apart(s.way, 90) < AXIS)) return lines.some((i) => flat.flag[i] === CURVE) && S.length > 1 && center(S) && rings(r, flat, lines, center(S).c, []).length ? 'radial' : 'main';
  const F = families(S); return F.length > 2 && (center(S)?.on.length || 0) > S.length / 2 ? 'radial' : 'rect';
}

export function furtherGrid(state, r, flat, lines, kind) {
  if (lieOn(r).kind !== 'level') return { grid: null, rows: [], no: [], why: 'grid-plane' };
  const { S, no } = straight(r, flat, lines), there = straightLines(state), dry = (why) => ({ grid: null, rows: [], no, why });
  const hadAt = (p, d) => there.find((l) => Math.abs(l.d[0] * d[1] - l.d[1] * d[0]) < 0.002 && offLine(p, l.o, l.d) < 5)?.say || '';
  const named = (rows, make) => { const used = new Set(rows.map((g) => g.read).filter(Boolean)); let n = 0; for (const g of rows) { if (g.read) g.label = g.read; else { let l; do l = make(n++); while (used.has(l)); used.add(l); g.label = l; } } return rows; };
  const row = (axis, o) => ({ key: axis + o.at, axis, had: '', off: 0, read: '', ...o });

  if (kind === 'radial') {
    const C = center(S); if (!C || C.on.length < 2) return dry('grid-rays');
    for (const s of S) if (!C.on.includes(s)) no.push({ i: s.i, why: 'grid-center' });
    const rays = [];
    for (const s of C.on) {   // a line across the center is a ray on each side of it
      const far = [s.a, s.b].map((p) => Math.hypot(p[0] - C.c[0], p[1] - C.c[1])), side = [(s.a[0] - C.c[0]) * s.d[0] + (s.a[1] - C.c[1]) * s.d[1] < 0, (s.b[0] - C.c[0]) * s.d[0] + (s.b[1] - C.c[1]) * s.d[1] > 0];
      for (const e of [0, 1]) { if (!side[e] || (far[e] < LEAST && far[1 - e] >= LEAST)) continue; const p = e ? s.b : s.a, a = r5((deg(Math.atan2(p[1] - C.c[1], p[0] - C.c[0])) + 360) % 360), had = rays.find((q) => { const d = Math.abs(q.a - a); return Math.min(d, 360 - d) < 0.05; }); if (had) { had.read ||= s.ends[e]; continue; } rays.push({ a, read: s.ends[e], off: r2(offLine(C.c, s.a, s.d)), d: s.d, i: s.i }); }
    }
    rays.sort((a, b) => a.a - b.a); let first = 0, wide = -1;   // the first ray is the one after the widest opening
    rays.forEach((q, k) => { const w = (q.a - rays[(k + rays.length - 1) % rays.length].a + 360) % 360 || 360; if (w > wide + 0.01) { wide = w; first = k; } });
    const T = rays[first].a, R = rings(r, flat, lines, C.c, no), order = [...rays.slice(first), ...rays.slice(0, first)];
    const x = named(order.map((q) => row('x', { at: r5((q.a - T + 360) % 360), read: q.read, off: q.off > 1 ? q.off : 0, had: hadAt(C.c, q.d), i: q.i })), (n) => String(n + 1)), y = named(R.map((q) => row('y', q)), letters), rows = [...x, ...y];
    if (!y.length) return { grid: null, rows, no, why: 'grid-rings' };
    return { grid: { kind: 'radial', at: C.c.map(r2), turn: T, x, y }, rows, no, why: '' };
  }

  const F = families(S); if (F.length < 2) return dry('grid-one-way');
  const two = F.slice(0, 2); for (const f of F.slice(2)) for (const s of f.list) no.push({ i: s.i, why: 'grid-third' });
  if (apart(two[0].way, two[1].way) < 20) return dry('grid-narrow');
  // which are the lettered lines: the ones with letters beside them; without names, the ones nearer to X
  const says = (f) => f.list.reduce((n, s) => { const w = s.ends[0] || s.ends[1]; return n + (!w ? 0 : /^\d/.test(w) ? 1 : -1); }, 0), a = says(two[0]) - says(two[1]);
  const [U, W] = (a ? a < 0 : apart(two[0].way, 0) <= apart(two[1].way, 0)) ? two : [two[1], two[0]];
  let turn = wayOf(U); if (turn > 90 + 1e-9) turn -= 180;
  let to = wayOf(W); while (to < turn) to += 180; while (to >= turn + 180) to -= 180;
  const cross = to - turn, dir = (v) => [Math.cos(v * Math.PI / 180), Math.sin(v * Math.PI / 180)], u = dir(turn), w = dir(to), mid = (s) => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], o = mid(U.list[0]);
  const along = (list, own, other) => {   // each line by where its middle, carried along its family, meets the other axis through o
    const got = []; for (const s of list) { const p = meet(o, other, mid(s), own), at = (p[0] - o[0]) * other[0] + (p[1] - o[1]) * other[1], had = got.find((g) => Math.abs(g.at - at) < 5); if (had) { had.read ||= s.ends[0] || s.ends[1]; continue; } got.push({ at, read: s.ends[0] || s.ends[1], off: r2(Math.max(offLine(s.a, p, own), offLine(s.b, p, own))), had: hadAt(p, own), i: s.i }); }
    return got.sort((p, q) => p.at - q.at);
  };
  const X = along(W.list, w, u), Y = along(U.list, u, w), x0 = X[0].at, y0 = Y[0].at, zero = [o[0] + u[0] * x0 + w[0] * y0, o[1] + u[1] * x0 + w[1] * y0];
  const x = named(X.map((g) => row('x', { ...g, at: r2(g.at - x0), off: g.off > 1 ? g.off : 0 })), (n) => String(n + 1)), y = named(Y.map((g) => row('y', { ...g, at: r2(g.at - y0), off: g.off > 1 ? g.off : 0 })), letters);
  return { grid: { kind: 'rect', at: zero.map(r2), turn: r5(turn), cross: r5(cross), x, y }, rows: [...x, ...y], no, why: '' };
}
