// SPDX-License-Identifier: Apache-2.0
/**
 * rail-check.js: a railing as made (rail-make.js) against its rule set (rail-rules.js): heights, the largest ball that passes, the handrail's size, room, extensions. Host-free. Millimetres.
 *
 *   checkRailing(railing, ru) → [{ key, at (a stretch), have, min, max, ok (true | false | null: the rule set gives no figure, or it was not worked out), more }]
 *   largestBall(run, a, b, o) → { d, S, z } the largest circle that fits between a and b along the run, from the surface up to o.to, in the plumb plane of the railing opened out flat
 * keys: height, opening, opening-high, triangle, hand-height, hand-size, hand-clear, hand-into, hand-above, hand-below, hand-posts, toe (its height), toe-gap (under it). Loads are not checked here.
 */
import { surface } from './rail-line.js';

const near = (px, py, [x0, y0], [x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l)) : 0; return Math.hypot(px - x0 - t * dx, py - y0 - t * dy); };
const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

export function largestBall(run, a, b, { from = 0, to }) {
  const st = run.strip, bend = st.V.filter((v) => v.S > a - 400 && v.S < b + 400).map((v) => v.S), xs = [a - 400, ...bend, b + 400].filter((x, i, l) => !i || x - l[i - 1] > 1e-6).map((x) => Math.max(0, Math.min(st.len, x))).filter((x, i, l) => !i || x - l[i - 1] > 1e-6);
  const Z = (S) => { const V = st.V; for (let i = 0; i + 1 < V.length; i++) if (S <= V[i + 1].S + 1e-9 && V[i + 1].S > V[i].S) return V[i].p[2] + (V[i + 1].p[2] - V[i].p[2]) * (S - V[i].S) / (V[i + 1].S - V[i].S); return V[V.length - 1].p[2]; };
  const lines = [], polys = [], line = (P, r) => { for (let i = 0; i + 1 < P.length; i++) lines.push([P[i], P[i + 1], r]); };
  for (const l of run.lifts) if (l === run.lift || run.bays.some((q) => q.infill !== 'none' && q.b > a && q.a < b && (q.infill === 'rails' || q.infill === 'bars'))) line(xs.map((S) => [S, Z(S) + l]), (l === run.lift ? run.top.d : run.mid.d) / 2);
  for (const S of run.posts) if (S > a - 300 && S < b + 300) line([[S, Z(S) - 300], [S, Z(S) + run.h]], run.post.d / 2);
  for (const q of run.bars) if (q.S > a - 300 && q.S < b + 300) line([[q.S, Z(q.S) + run.low], [q.S, Z(q.S) + run.h]], q.d / 2);
  for (const c of run.cables) line([c[0], c[1]], c[2] / 2);
  for (const p of run.panels) polys.push(p);
  // what is under it: the floor or the stair's side, and the steps where they stand higher
  const topOf = (q, t) => q.leg.top?.(t) ?? surface(q.leg, t);
  for (const [i, q] of st.legs.entries()) {   // each stretch as far as the next one begins: at a corner the railing's line is longer or shorter than the edge
    const t0 = Math.max(i ? 0 : -q.S0, a - 400 - q.S0), t1 = Math.min((st.legs[i + 1]?.S0 ?? st.len) - q.S0, b + 400 - q.S0), n = Math.max(1, Math.ceil((t1 - t0) / 40)); if (t1 <= t0) continue;
    line(Array.from({ length: n + 1 }, (_, i) => t0 + (t1 - t0) * i / n).map((t) => [q.S0 + t, topOf(q, t)]), 0);
    if (q.leg.steps && (q.leg.over ?? 0) < 0) { const { g, n: m, z0, r, t: f } = q.leg.steps, P = []; for (let i = 0; i < m; i++) P.push([q.S0 + f + i * g, z0 + i * r], [q.S0 + f + i * g, z0 + (i + 1) * r]); line(P, 0); }
  }
  const dist = (x, y) => { let d = 1e9; for (const [p, q, r] of lines) { if (x < Math.min(p[0], q[0]) - d - r || x > Math.max(p[0], q[0]) + d + r) continue; d = Math.min(d, near(x, y, p, q) - r); } for (const p of polys) { if (inside(x, y, p.pts)) return p.mesh / 2; for (let i = 0; i < p.pts.length; i++) d = Math.min(d, near(x, y, p.pts[i], p.pts[(i + 1) % p.pts.length])); } return d; };
  const under = (S) => { const q = st.legAt(S); return topOf(q, q.t); };   // the ball is over what the railing stands on
  let best = { d: 0 }; const step = Math.min(18, Math.max(8, (b - a) / 40)), tops = [];
  for (let x = a; x <= b + 1e-6; x += step) for (let y = from ? Z(x) + from : under(x); y <= Z(x) + to; y += step) {
    if (y < under(x)) continue; const d = dist(x, y); if (d * 2 + 1.5 * step < best.d) continue; tops.push([d, x, y]); if (d * 2 > best.d) best = { d: d * 2, S: x, z: y };
  }
  for (const [d0, x0, y0] of tops.sort((p, q) => q[0] - p[0]).slice(0, 12)) {
    let d = d0, x = x0, y = y0; for (let s = step / 2; s > 0.05; s /= 2) for (let go = true; go;) { go = false; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + i * s, Y = y + j * s; if (X < a || X > b || Y < (from ? Z(X) + from : under(X)) || Y > Z(X) + to) continue; const e = dist(X, Y); if (e > d + 1e-6) { d = e; x = X; y = Y; go = true; } } }
    if (d * 2 > best.d) best = { d: d * 2, S: x, z: y };
  }
  return { ...best, z: (best.z ?? 0) - Z(best.S ?? a) };
}

export function checkRailing(G, ru) {
  const out = [], row = (key, at, have, { min = null, max = null } = {}, more = {}) => out.push({ key, at, have: have === null ? null : Math.round(have * 10) / 10, min, max, ok: have === null || (min === null && max === null) ? null : (min === null || have >= min - 0.55) && (max === null || have <= max + 0.05), ...more });
  for (const run of G.runs) {
    const at = run.legs[0].key; row('height', at, run.h, { min: ru.guard });
    const hand = ru.asHand && run.legs.every((l) => !G.hands.some((h) => h.legs.includes(l))); if (hand && run.legs.some((l) => l.slope)) row('hand-height', at, run.h, ru.asHand, { top: true });
    const seen = new Map(); let low = { d: -1 }, high = { d: -1 };
    for (const b of run.bays) {
      const k = [b.infill, Math.round((b.b - b.a) * 10), ...run.strip.V.filter((v) => v.S > b.a && v.S < b.b).map((v) => Math.round((v.S - b.a) * 10)), Math.round((run.strip.at((b.a + b.b) / 2).dir[2]) * 1000), run.strip.legAt((b.a + b.b) / 2).leg.kind].join(); if (seen.has(k)) continue; seen.set(k, 1);
      const hi = ru.high?.from ?? Infinity, l = largestBall(run, b.a, b.b, { to: Math.min(run.h, hi) }); if (l.d > low.d) low = { ...l, at: run.strip.legAt(l.S ?? b.a).leg.key };
      if (run.h > hi) { const q = largestBall(run, b.a, b.b, { from: hi, to: run.h }); if (q.d > high.d) high = { ...q, at: run.strip.legAt(q.S ?? b.a).leg.key }; }
    }
    if (low.d >= 0) row('opening', low.at, low.d, { max: ru.opening === null ? null : ru.opening - 0.1 }, { up: Math.round(low.z) });
    if (high.d >= 0) row('opening-high', high.at, high.d, { max: ru.high.opening - 0.1 }, { up: Math.round(high.z) });
  }
  for (const q of new Map((G.toes || []).map((t) => [t.at, t])).values()) { row('toe', q.at, q.h, { min: ru.toe }); row('toe-gap', q.at, q.gap, { max: ru.toeGap }); }
  for (const h of G.hands) {
    const at = h.legs[0].key, s = h.size, r = ru.handrail; row('hand-height', at, h.h, r || {});
    if (s.round) row('hand-size', at, s.d, ru.round || {}); else if (ru.other) { const round = 2 * (s.w + s.d), side = Math.max(s.w, s.d); row('hand-size', at, side, { min: ru.other.side[0], max: ru.other.side[1] }); row('hand-round', at, round, { min: ru.other.round[0], max: ru.other.round[1] }); } else row('hand-size', at, s.d);
    row('hand-clear', at, h.gap, { min: ru.clear }); if (h.into > 0 && !['own', 'slab'].includes(h.legs[0].kind)) row('hand-into', at, h.into, { max: ru.into });
    const span = h.holds.length > 1 ? Math.max(...h.holds.slice(1).map((v, i) => v - h.holds[i]), h.holds[0], h.strip.len - h.holds[h.holds.length - 1]) : h.strip.len; row('hand-posts', at, span);
  }
  return out;
}
