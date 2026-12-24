// SPDX-License-Identifier: Apache-2.0
/**
 * rail-line.js: where the line of a railing goes: along the edges it guards, moved in from them, round the corners, up and down with the walking surface. Host-free. Millimetres, model coordinates.
 *
 *   leg = { key, kind ('flight' | 'landing' | 'slab' | 'own'), a, b (plan points of the edge, the way one goes), out ([x, y], away from the walking surface), slope: { t0, z0, t1, z1 } | null (the surface climbs
 *           from t0 to t1, measured from a, and is level before and after), z (the level when slope is null) }
 *   runsOfLegs(legs, same)   → [[leg …]]    legs that go on from one another, and same(p, q) is true
 *   linesOf(run, o)          → [strip]      o = { inset(leg) (toward the walking surface), turn, kink, r, d (the rail's size), jumps (a drop is bridged by a plumb piece), first, last (more line before the first leg's
 *                              start and after the last one's end; negative: less), ring (it ends where it begins), near (a slope that ends nearer than this to a corner post goes on to it), least ({ <leg>: how far a short side stands in at least }), say(code, fills) }
 *   strip = { V: [{ p: [x, y, z], S, kind ('end' | 'post' | 'corner' | 'kink'), leg, turn (degrees), t (how far the bend reaches along both sides), r, style }], len, legAt(S) → { leg, t }, at(S) → { p, dir, head, n, bend },
 *             cut(Sa, Sb) → the vertices of that stretch, near(p[, z]) → S, start, end ('end' | 'post': what it ends on), kinks, corners, raise (how much higher than asked its level part is) }; the list has `into` ({ <leg>: how far a short side stands in }) for the handrail
 *   S is measured in plan along the corners' own points; z is the walking surface (or the nosing line): the rails are lifted from it.
 *   fillet(V, i)             → { t } the reach of a bend at a vertex, by its style
 */
const R = Math.PI / 180;
export const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), len = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plan = (p) => [p[0], p[1]];

export function runsOfLegs(legs, same = () => true) {
  const out = [];
  for (const l of legs) { const run = out[out.length - 1], p = run?.[run.length - 1]; if (p && len(sub(p.b, l.a)) < 30 && same(p, l)) run.push(l); else out.push([l]); }
  return out;
}
/** The height of the walking surface at t along a leg. */
export const surface = (l, t) => { const s = l.slope; return !s ? l.z : t <= s.t0 ? s.z0 : t >= s.t1 ? s.z1 : s.z0 + (s.z1 - s.z0) * (t - s.t0) / (s.t1 - s.t0); };

export function linesOf(run, o) {
  const say = o.say || (() => {}), headOf = (l) => unit(sub(l.b, l.a));
  // ---- the straights: legs in one line ----
  const straights = [];
  for (const l of run) {
    const h = headOf(l), a = sub(l.a, mul(l.out, o.inset(l))), last = straights[straights.length - 1];
    if (last && dot(last.h, h) > 0.99999 && Math.abs(dot(sub(a, last.o), last.n)) < 1) last.legs.push({ l, at: dot(sub(l.a, last.o), h) });
    else straights.push({ h, n: l.out, o: a, legs: [{ l, at: 0 }] });
  }
  for (const s of straights) { const e = s.legs[s.legs.length - 1]; s.long = e.at + len(sub(e.l.b, e.l.a)); s.lo = 0; s.hi = s.long; }
  straights[0].lo -= o.first || 0; straights[straights.length - 1].hi += o.last || 0;
  // ---- the corners ----
  const LEAST = { elbow: 40, miter: 15 }, straight = (style) => LEAST[style] || 1;   // what is kept straight between two of its bends, for a piece one can hold and weld
  const D = (th, style, r) => (style === 'miter' || style === 'post' ? o.d / 2 * Math.tan(th / 2) + 2 : r * Math.tan(th / 2));
  const kinksOf = (s) => {   // where the surface starts or stops climbing along this straight
    const out = []; for (const q of s.legs) if (q.l.slope && Math.abs(q.l.slope.z1 - q.l.slope.z0) > 0.5) { const { t0, z0, t1, z1 } = q.l.slope; out.push([q.at + t0, z0, 'up', (z1 - z0) / (t1 - t0)], [q.at + t1, z1, 'level', (z1 - z0) / (t1 - t0)]); }
    if (out.length && s.up0) { const k = out[0]; out[0] = [k[0] + s.up0 / k[3], k[1] + s.up0, k[2], k[3]]; }
    if (out.length && s.tilt) { const k = out[0], e = out[1]; out[0] = [s.lo, k[1], k[2], (e[1] - k[1]) / (e[0] - s.lo)]; e[3] = out[0][3]; }
    if (out.length && s.up1) { const e = out.length - 1, k = out[e]; out[e] = [k[0] + s.up1 / k[3], k[1] + s.up1, k[2], k[3]]; }
    return out;
  };
  const zAt = (s, x) => { const k = kinksOf(s); if (!k.length) return s.legs[0].l.z + (s.up0 || 0); for (let i = 0; i < k.length; i += 2) { const [t0, z0] = k[i], [t1, z1] = k[i + 1]; if (x <= t0) return z0; if (x < t1) return z0 + (z1 - z0) * (x - t0) / (t1 - t0); } return k[k.length - 1][1]; };
  const meet = (p, q) => {   // where two offset lines cross
    const d = p.h[0] * q.h[1] - p.h[1] * q.h[0], w = sub(q.o, p.o); if (Math.abs(d) < 1e-6) return null;
    return { x: (w[0] * q.h[1] - w[1] * q.h[0]) / d, y: (w[0] * p.h[1] - w[1] * p.h[0]) / d };
  };
  const corners = [];
  const lay = () => { corners.length = 0; for (let i = 0; i + 1 < straights.length; i++) { const p = straights[i], q = straights[i + 1], m = meet(p, q); if (!m) return false; p.hi = m.x; q.lo = m.y; corners.push({ i, th: Math.acos(Math.max(-1, Math.min(1, dot(p.h, q.h)))), style: o.turn, r: o.r }); } return true; };
  if (!lay()) return [];
  const last = straights[straights.length - 1], end = o.ring && straights.length > 1 ? meet(last, straights[0]) : null;   // a line that ends where it begins: one post stands at that corner
  if (o.turn !== 'post') for (let i = 1; i + 1 < straights.length; i++) {   // the short side of a well between two flights: the line stands into the landing as far as its bends ask
    const p = straights[i - 1], s = straights[i], q = straights[i + 1]; if (dot(p.h, q.h) > -0.99) continue;
    const L = s.hi - s.lo, r = o.turn === 'miter' ? 0 : o.turn === 'elbow' && L / 2 - o.r < LEAST.elbow / 2 ? L / 2 - 0.01 : Math.min(o.r, L / 2 - 0.01), t = D(Math.PI / 2, o.turn, r); if (o.turn !== 'miter' && r < o.d) continue;
    const kink = (m) => D(Math.atan2(m[1] ?? 0, 1), o.kink, o.r), k0 = kinksOf(p).pop(), k1 = kinksOf(q)[0], slopeOf = (st) => { const l = st.legs.find((x) => x.l.slope)?.l.slope; return l ? [0, (l.z1 - l.z0) / (l.t1 - l.t0)] : [0, 0]; };
    let lack = Math.max(k0 ? t + kink(slopeOf(p)) + 1 + straight(o.turn) - (p.hi - k0[0]) : 0, k1 ? t + kink(slopeOf(q)) + 1 + straight(o.turn) - (k1[0] - q.lo) : 0);
    lack = Math.max(lack, o.least?.[s.legs[0].l.key] || 0);
    if (lack > 0 && lack < 600) { s.o = sub(s.o, mul(s.n, lack)); s.into = lack; }
    if (r && r < o.r - 0.02) s.r = r;
  }
  lay(); if (end) { const m = meet(last, straights[0]); last.hi = m.x; straights[0].lo = m.y; }
  for (const c of corners) c.r = Math.min(c.r, straights[c.i].r ?? Infinity, straights[c.i + 1].r ?? Infinity);
  for (const s of straights) if (s.into > 30) say('rail-into', { v: Math.round(s.into), at: s.legs[0].l.key });
  // which corners can be gone round
  for (const c of corners) {
    const p = straights[c.i], q = straights[c.i + 1], za = zAt(p, p.hi), zb = zAt(q, q.lo); c.drop = zb - za; c.z = za; c.zb = zb;
    if (c.style === 'post') continue;
    const t = D(c.th, c.style, c.r), room = (s, end) => { const x = end ? s.hi : s.lo, all = [end ? s.lo : s.hi, ...kinksOf(s).map((k) => k[0])].map((k) => (end ? x - k : k - x)).filter((v) => v > -1e-6); return Math.min(...all); };
    const a = room(p, true), b = room(q, false), sloped = (s, x) => Math.abs(zAt(s, x + 1) - zAt(s, x - 1)) > 0.01 && kinksOf(s).some((k, i, l) => i % 2 === 0 && x > k[0] + 0.5 && x < l[i + 1][0] - 0.5);
    if (Math.abs(c.drop) > 1) { if (o.jumps && Math.abs(c.drop) >= (c.style === 'miter' ? 2 * o.d : 2 * c.r + 2) && !sloped(p, p.hi)) { c.jump = true; continue; } c.style = 'post'; continue; }
    if (sloped(p, p.hi) || sloped(q, q.lo) || a < t + straight(c.style) || b < t + straight(c.style)) { c.style = 'post'; say('rail-turn-tight', { v: Math.round(t), have: Math.round(Math.max(0, Math.min(a, b))), at: q.legs[0].l.key }); }
  }
  // a flight that levels out within a hand's width of a corner post: its rail goes straight on to the post, and what goes on from there starts as much higher, up to the next slope
  if (o.near) for (let i = 0; i + 1 < straights.length; i++) {
    if (corners[i].style !== 'post') continue; const p = straights[i], k = kinksOf(p).pop(); if (!k || k[3] <= 0) continue; const by = p.hi - k[0]; if (by < 0.6 || by > o.near) continue;
    let j = i + 1, ok = true; while (j < straights.length && !kinksOf(straights[j]).length) j++;
    if (straights[j]) { const q = kinksOf(straights[j]); if (q[0][3] <= 0 || q[0][0] + by * k[3] / q[0][3] > q[1][0] - 100) ok = false; } if (!ok) continue;
    const up = by * k[3]; p.up1 = up; for (let n = i + 1; n <= j && n < straights.length; n++) straights[n].up0 = up;
  }
  for (const c of corners) if (c.style === 'post') { const p = straights[c.i], q = straights[c.i + 1]; c.z = zAt(p, p.hi); c.zb = zAt(q, q.lo); c.drop = c.zb - c.z; if (Math.abs(c.drop) > 1) say('rail-drop', { v: Math.round(Math.abs(c.drop)), at: q.legs[0].l.key }); }
    else if (!c.jump) { c.z = zAt(straights[c.i], straights[c.i].hi); c.zb = zAt(straights[c.i + 1], straights[c.i + 1].lo); }
  // a flight that begins to climb a finger's width after a corner post: its rail climbs from the post on, a trifle flatter, not after a stub no one can weld
  straights.forEach((s, i) => { if (!(i ? corners[i - 1].style === 'post' : end)) return; const k = kinksOf(s)[0]; if (k && k[3] > 0 && k[0] - s.lo > 0.5 && k[0] - s.lo < o.d / 2 + (o.near || 74) - 50) s.tilt = true; });
  // ---- the strips ----
  const strips = []; let V = [], S = 0, legs = [], from = end ? 'post' : 'end';
  const put = (s, x, z, kind, more = {}) => { const p = [...add(s.o, mul(s.h, x)), z], w = V[V.length - 1]; if (w) S += len(sub(plan(p), plan(w.p))); V.push({ p, S, kind, h: s.h, n: s.n, ...more }); };
  const close = (to) => { const st = strip(V, legs, from, to); if (st.len > 1) strips.push(st); from = to; V = []; S = 0; legs = []; };
  straights.forEach((s, i) => {
    const c0 = corners[i - 1], c1 = corners[i], S0 = V.length ? S : 0;
    if (!V.length) put(s, s.lo, zAt(s, s.lo), c0 ? 'post' : 'end');
    for (const q of s.legs) legs.push({ leg: q.l, S0: S0 + q.at - s.lo, x0: q.at, s });   // t along the leg = S - S0
    for (const [x, z, way] of kinksOf(s)) if (x > s.lo + 0.5 && x < s.hi - 0.5) { const sl = s.legs.find((q) => q.l.slope && x >= q.at + q.l.slope.t0 - 1 && x <= q.at + q.l.slope.t1 + 1).l.slope, th = Math.atan((s.tilt && sl === s.legs.find((q) => q.l.slope).l.slope ? kinksOf(s)[0][3] : (sl.z1 - sl.z0) / (sl.t1 - sl.t0))); put(s, x, z, 'kink', { th: Math.abs(th), way, style: o.kink, r: o.kink === 'miter' ? 0 : o.r }); }
    if (!c1) { put(s, s.hi, zAt(s, s.hi), end ? 'post' : 'end'); close(end ? 'post' : 'end'); return; }
    const flat = { th: c1.th, style: c1.style, r: c1.style === 'miter' ? 0 : c1.r };
    if (c1.style === 'post') { put(s, s.hi, c1.z, 'post'); close('post'); }
    else if (c1.jump) { put(s, s.hi, c1.z, 'corner', { ...flat, th: Math.PI / 2, jump: 1 }); V.push({ ...V[V.length - 1], p: [...plan(V[V.length - 1].p), c1.zb], jump: 2, h: straights[i + 1].h, n: straights[i + 1].n }); }
    else put(s, s.hi, c1.z, 'corner', flat);
  });
  strips.into = Object.fromEntries(straights.filter((s) => s.into).map((s) => [s.legs[0].l.key, s.into]));
  return strips;

  function strip(V0, L, start, end) {
    const verts = V0.map((v) => ({ ...v, t: v.th ? D(v.th, v.style, v.r) : 0 })), total = verts[verts.length - 1].S;
    // a bend with no room between its neighbors is mitered
    for (let i = 1; i + 1 < verts.length; i++) { const v = verts[i]; if (v.kind !== 'kink' || v.style === 'miter') continue; const a = len(sub(v.p, verts[i - 1].p)) - verts[i - 1].t - (verts[i - 1].kind === 'post' ? o.d / 2 + 15 : 0), b = len(sub(verts[i + 1].p, v.p)) - verts[i + 1].t - (verts[i + 1].kind === 'post' ? o.d / 2 + 15 : 0); const room = v.style === 'elbow' ? LEAST.elbow : 0.5; if (v.t > a - room || v.t > b - room) { v.style = 'miter'; v.r = 0; v.t = D(v.th, 'miter'); say('rail-kink', {}); } }
    const seg = (S1) => { for (let i = 0; i + 2 < verts.length; i++) if (S1 < verts[i + 1].S - 1e-9 && verts[i + 1].S > verts[i].S) return i; for (let i = verts.length - 2; i > 0; i--) if (verts[i + 1].S > verts[i].S) return i; return 0; };
    const st = {
      V: verts, len: total, start, end, raise: Math.max(0, ...L.map((q) => q.s.up0 || 0)), legs: L, kinks: verts.filter((v) => v.kind === 'kink'), corners: verts.filter((v) => v.kind === 'corner' && v.jump !== 2),
      legAt: (x) => { let q = L[0]; for (const l of L) if (x >= l.S0 - 0.01) q = l; return { leg: q.leg, t: x - q.S0 }; },
      at(x) {
        for (const v of verts) if (v.kind === 'corner' && !v.jump && v.r && Math.abs(x - v.S) < v.t) {   // on the bend of a level corner
          const i = verts.indexOf(v), h0 = unit(sub(plan(v.p), plan(verts[i - 1].p))), h1 = unit(sub(plan(verts[i + 1].p), plan(v.p))), f = (x - v.S + v.t) / (2 * v.t), side = Math.sign(h0[0] * h1[1] - h0[1] * h1[0]), n0 = [-h0[1] * side, h0[0] * side], C = add(add(plan(v.p), mul(h0, -v.t)), mul(n0, v.r)), a = f * v.th * side, w = mul(n0, -1), p = add(C, mul([w[0] * Math.cos(a) - w[1] * Math.sin(a), w[0] * Math.sin(a) + w[1] * Math.cos(a)], v.r)), head = [h0[0] * Math.cos(a) - h0[1] * Math.sin(a), h0[0] * Math.sin(a) + h0[1] * Math.cos(a)];
          return { p: [...p, v.p[2]], dir: [...head, 0], head, n: null, bend: true };
        }
        const i = seg(x), a = verts[i], b = verts[i + 1], f = (x - a.S) / ((b.S - a.S) || 1), p = add(a.p, mul(sub(b.p, a.p), f)), dir = unit(sub(b.p, a.p)), head = unit(plan(dir)), k = verts.find((v) => v.kind === 'kink' && v.r && Math.abs(x - v.S) < v.t);
        if (k) {   // on the bend between slope and level, in the plumb plane
          const j = verts.indexOf(k), e0 = unit(sub(k.p, verts[j - 1].p)), e1 = unit(sub(verts[j + 1].p, k.p)), up = e1[2] > e0[2] ? 1 : -1, P0 = sub(k.p, mul(e0, k.t)), nn = [-e0[2] * k.h[0] * up, -e0[2] * k.h[1] * up, Math.hypot(e0[0], e0[1]) * up], C = add(P0, mul(nn, k.r)), dx = x - k.S - (C[0] - k.p[0]) * k.h[0] - (C[1] - k.p[1]) * k.h[1];
          const from0 = -k.t * Math.hypot(e0[0], e0[1]), to1 = k.t * Math.hypot(e1[0], e1[1]);
          if (x - k.S > from0 && x - k.S < to1 && Math.abs(dx) < k.r) { const z = C[2] - up * Math.sqrt(k.r * k.r - dx * dx), sl = up * dx / Math.sqrt(k.r * k.r - dx * dx); return { p: [p[0], p[1], z], dir: unit([k.h[0], k.h[1], sl]), head: k.h, n: k.n, bend: true }; }
        }
        return { p, dir, head, n: (Math.abs(x - a.S) < 1e-6 ? a : b).n && nOf(head, a, b), bend: false };
      },
      cut(Sa, Sb) { const P = st.at(Sa), Q = st.at(Sb), mid = verts.filter((v) => v.kind !== 'end' && v.kind !== 'post' && v.S > Sa + 0.01 && v.S < Sb - 0.01); return [{ p: P.p, kind: 'end' }, ...mid, { p: Q.p, kind: 'end' }]; },
      near(p, z) { let best = null, all = []; for (let i = 0; i + 1 < verts.length; i++) { const a = plan(verts[i].p), b = plan(verts[i + 1].p), w = sub(b, a), l = len(w); if (l < 0.01) continue; const f = Math.max(0, Math.min(1, dot(sub(p, a), w) / l / l)), d = len(sub(p, add(a, mul(w, f)))); const o = { d, S: verts[i].S + f * l, dz: Math.abs(verts[i].p[2] + (verts[i + 1].p[2] - verts[i].p[2]) * f - (z ?? 0)) }; all.push(o); if (!best || d < best.d - 1e-6) best = o; }
        if (z !== undefined && best) { const close = all.filter((o) => o.d < best.d + 60), low = Math.min(...close.map((o) => o.dz)); if (best.dz > low + 1000) best = close.filter((o) => o.dz <= low + 1000).reduce((a, b) => (b.d < a.d - 1e-6 ? b : a)); }   // z: the same line one storey up stands over itself
        return best; },
      clear: (x, by) => verts.every((v) => !(v.kind === 'kink' || v.kind === 'corner') || Math.abs(x - v.S) >= v.t + by - 1e-6),
    };
    return st;
  }
  function nOf(head) { for (const s of straights) if (dot(s.h, head) > 0.9999) return s.n; return [head[1], -head[0]]; }
}
