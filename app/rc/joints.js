/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.joint-*, rc.chk.fit-*) */
/**
 * joints.js — where concrete beams meet columns, and which of two beams that cross in a column has its bars below. No DOM, no words. It counts only where the project says so (settings.fit).
 *
 *   beamPlaces(el, ctx) → { joints: [{ cols: [id], t0, t1 }], ends: [{ col, end }], unsure: [{ col, why, t }], touch: [id] }
 *     t: mm along the beam from its start. joints: a column the beam passes: it stands under the beam, goes up to the beam's top, and the beam goes on past both of its faces; t0 and t1 are where the
 *     beam's width first and last touches it. ends: the beam starts or stops inside the column. unsure: a column the beam touches that is not taken for a support, so the stirrups go on over it:
 *       'low' it ends under the beam or inside its depth: its ties do not reach through the joint · 'above' nothing stands under it: the beam carries it · 'side' the column is under less than two thirds of the beam's width, or the beam cuts only its corner
 *   spansOf(from, to, joints) → [[t0, t1]]       the clear spans between the faces
 *   across(el, box) → null | { t0, t1, over, all, top, low, m, n, cos }     where a beam meets an upright box { x, y, w, d, rot } (a column, a wall, another beam seen from above): t0, t1 along the beam as above; over: under two thirds
 *     of its width and not only at a corner; all: the whole width of the box is under the beam, and not only at a corner; top, low: the beam's top and soffit there; m, n: the middle of the box along and across the beam, in plan; cos: how far the box's w runs along the beam. null: they do not meet, or the beam is nearly upright
 *   arrange(ctx, plan) → Map(id → { drop, raise, top: [id], bot: [id], angle: [id], lean: [id], room: ['top' | 'bot'], clash: [{ role, other, ids, mm }] })
 *     Two level beams at a right angle whose bars would lie in one place inside a column: at the top one of them goes down, by what it takes to lie under the other's bars; at the bottom the other one goes
 *     up. top, bot: whose bars those are. angle: beams that cross here at another angle, left as they are. lean: one of the two is not level, not looked at. room: it would not fit in the beam, left as it is.
 *     clash: bars that still share a place, looked at last, bar by bar, with everything where it ends up: top against bottom (floors a little apart), side bars against any; nothing is moved for them. role: its own bars, other: those of `ids`, mm: by how much at most.
 *     plan(el, role, { drop, raise }) → { z (axis, in the world, at its start), db, ys, pieces: [{ s, e, y, off }], room }       the straight parts of the bars of a face, as elements.js places them; role 'skin': the side bars, null without any
 *     Who is below at the top: the beam with `under: true`; then the one whose top is lower; then the shallower one; then the one that does not run the way of settings.fit ('x' or 'y': within 45° of it);
 *     `under: false` goes above all. At the bottom the order is the other way about, by the level of the soffit first. It never depends on which beam was placed first: a building keeps one way.
 *   A bar is straight, so its level is one for the whole length: what one column asks for holds in all of them.
 */
const STEEP = 0.5, NEAR = 1, FOOT = 100, SQUARE = Math.sin(0.5 * Math.PI / 180), LEVEL = 0.005, ROOM = 25, HAIR = 0.01, SHARE = 0.1;
const turn = (c) => { const a = (c.rot || 0) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };

/** The beam seen from above: o its start, u along, v across; k: how much of the length is horizontal. */
function planOf(el) { const d = [0, 1, 2].map((i) => el.b[i] - el.a[i]), L = Math.hypot(...d), H = Math.hypot(d[0], d[1]); return { o: el.a, L, H, u: [d[0] / H, d[1] / H], v: [-d[1] / H, d[0] / H], k: H / L, rise: d[2] / L }; }
const at = (B, x, y) => { const p = x - B.o[0], q = y - B.o[1]; return [p * B.u[0] + q * B.u[1], p * B.v[0] + q * B.v[1]]; };
/** The part of a polygon on one side of a line across the beam. */
function side(poly, y, s) { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], p = s * (a[1] - y), q = s * (b[1] - y); if (p <= 0) out.push(a); if ((p < 0 && q > 0) || (p > 0 && q < 0)) out.push([a[0] + (b[0] - a[0]) * p / (p - q), y]); }); return out; }
const range = (l, k) => [Math.min(...l.map((p) => p[k])), Math.max(...l.map((p) => p[k]))];

/** A column against a beam's strip: where along the beam, and how much of its width. */
function cover(B, el, c) {
  const [m, n] = at(B, c.x, c.y), r = Math.hypot(c.w, c.d) / 2; if (Math.abs(n) > el.w / 2 + r || m < -r || m > B.H + r) return null;
  const [cs, sn] = turn(c), box = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => at(B, c.x + i * c.w / 2 * cs - j * c.d / 2 * sn, c.y + i * c.w / 2 * sn + j * c.d / 2 * cs));
  const strip = side(side(box, el.w / 2, 1), -el.w / 2, -1); if (strip.length < 3) return null;
  const [u0, u1] = range(strip, 0), [v0, v1] = range(strip, 1); if (u1 - u0 < NEAR || v1 - v0 < NEAR || u1 < 0 || u0 > B.H) return null;
  const axis = [...side(side(box, HAIR, 1), -HAIR, -1)], chord = axis.length < 2 ? 0 : range(axis, 0)[1] - range(axis, 0)[0];
  const [w0, w1] = range(box, 1); return { u0, u1, wide: v1 - v0, chord, all: v1 - v0 >= w1 - w0 - HAIR };
}
const inPlan = (x, y, c, more = 0) => { const [cs, sn] = turn(c), p = x - c.x, q = y - c.y; return Math.abs(p * cs + q * sn) <= c.w / 2 + more && Math.abs(-p * sn + q * cs) <= c.d / 2 + more; };
/** Does something of the model stand right under a column: a footing, its pedestal, or another column. */
export function stands(c, ctx) {
  for (const f of ctx.footings || []) {
    const a = (f.rotation || 0) * Math.PI / 180, p = c.x - f.x, q = c.y - f.y, x = p * Math.cos(a) + q * Math.sin(a), y = -p * Math.sin(a) + q * Math.cos(a); if (Math.abs(x) > f.L / 2 || Math.abs(y) > f.B / 2) continue;
    if (Math.abs(f.top - c.z0) <= NEAR || (f.peds || []).some((d) => Math.abs(x - d.x) <= d.w / 2 && Math.abs(y - d.y) <= d.d / 2 && Math.abs(f.top + d.h - c.z0) <= NEAR)) return true;
  }
  return (ctx.elements || []).some((q) => q.kind === 'column' && q !== c && q.z0 < c.z0 - NEAR && q.z1 >= c.z0 - NEAR && inPlan(c.x, c.y, q));
}

export function beamPlaces(el, ctx) {
  const B = planOf(el), lean = el.h * B.rise, high = el.h * B.k, out = { joints: [], ends: [], unsure: [], touch: [] }, found = []; if (!(B.k > STEEP)) return out;   // nearly upright: not a beam over columns
  for (const c of ctx.elements || []) {
    if (c.kind !== 'column') continue;
    const q = cover(B, el, c); if (!q) continue;
    const mid = Math.min(B.H, Math.max(0, (q.u0 + q.u1) / 2)), top = B.o[2] + mid * B.rise / B.k, low = top - high; if (c.z1 < low - NEAR || c.z0 > top + NEAR) continue;
    out.touch.push(c.id);
    // a leaning beam's stirrups lean too: the foot of one stands further along than its head
    const t0 = (q.u0 - Math.max(0, lean)) / B.k, t1 = (q.u1 - Math.min(0, lean)) / B.k, end = q.u0 <= NEAR && q.u1 >= -NEAR ? 0 : q.u0 <= B.H + NEAR && q.u1 >= B.H - NEAR ? 1 : null;
    const full = c.z1 >= top - NEAR && c.z0 <= low + NEAR, over = q.wide >= el.w * 2 / 3 - HAIR && q.chord >= Math.min(c.w, c.d) / 2 - HAIR, borne = c.z0 < low - FOOT || stands(c, ctx);
    found.push({ c, t0, t1, end, full, over, borne, reaches: c.z1 >= low - NEAR && c.z0 < low - NEAR });
  }
  for (const q of found) if (q.end !== null && q.over && q.full) out.ends.push({ col: q.c.id, end: q.end });
  const under = (q) => q.borne || found.some((x) => x !== q && x.borne && x.reaches && inPlan(q.c.x, q.c.y, x.c));   // the column beside the beam's depth may stand on the one under the beam
  const mid = found.filter((q) => q.end === null), good = mid.filter((q) => q.full && q.over && under(q)).sort((a, b) => a.t0 - b.t0);
  for (const q of good) { const last = out.joints.at(-1); if (last && q.t0 < last.t1) { last.t1 = Math.max(last.t1, q.t1); last.cols.push(q.c.id); } else out.joints.push({ cols: [q.c.id], t0: q.t0, t1: q.t1 }); }
  for (const q of mid) {
    if (good.includes(q) || out.joints.some((j) => q.t0 < j.t1 && q.t1 > j.t0)) continue;
    const why = !under(q) ? 'above' : !q.over ? 'side' : 'low';
    out.unsure.push({ col: q.c.id, why, t: Math.round((q.t0 + q.t1) / 2) });
  }
  return out;
}

export function across(el, c) {
  const B = planOf(el), q = B.k > STEEP ? cover(B, el, c) : null; if (!q) return null; const lean = el.h * B.rise, mid = Math.min(B.H, Math.max(0, (q.u0 + q.u1) / 2)), top = B.o[2] + mid * B.rise / B.k, [m, n] = at(B, c.x, c.y), [cs, sn] = turn(c), deep = q.chord >= Math.min(c.w, c.d) / 2 - HAIR;
  return { t0: (q.u0 - Math.max(0, lean)) / B.k, t1: (q.u1 - Math.min(0, lean)) / B.k, over: deep && q.wide >= el.w * 2 / 3 - HAIR, all: deep && q.all, top, low: top - el.h * B.k, m, n, cos: cs * B.u[0] + sn * B.u[1] };
}

export function spansOf(from, to, joints) {
  const out = []; let s = from;
  for (const j of joints) { if (j.t0 > s + HAIR) out.push([s, Math.min(j.t0, to)]); s = Math.max(s, j.t1); }
  if (to > s + HAIR || !out.length) out.push([s, to]);
  return out;
}

const ROLES = ['top', 'bot', 'skin'];
/** Notes in `adj` which bars of two beams that cross still share a place, each pair of bars where one goes over the other in plan. */
function shared(crossing, { near, adj, plan, angleOf }) {
  const layers = new Map(crossing.map((q) => [q, ROLES.map((role) => { const p = plan(q.el, role, adj.get(q)); if (!p) return null; const zs = p.pieces.flatMap((c) => [c.s, c.e].map((x) => p.z + c.off + x * q.B.rise)); return { role, p, lo: Math.min(...zs) - p.db / 2, hi: Math.max(...zs) + p.db / 2 }; }).filter(Boolean)]));
  const say = (q, role, other, id, mm) => { const l = adj.get(q).clash, f = l.find((c) => c.role === role && c.other === other); if (!f) l.push({ role, other, ids: [id], mm }); else { if (!f.ids.includes(id)) f.ids.push(id); f.mm = Math.max(f.mm, mm); } };
  for (const a of crossing) for (const b of near.get(a)) {
    if (!(b.i > a.i) || !adj.has(b)) continue; const kind = angleOf(a, b); if (kind === 'same') continue;   // in one line: they do not cross
    const [u0, v0] = at(a.B, b.B.o[0], b.B.o[1]), c = a.B.u[0] * b.B.u[0] + a.B.u[1] * b.B.u[1], s = a.B.u[0] * b.B.u[1] - a.B.u[1] * b.B.u[0];   // b in a's plan: where it starts, and the way it runs
    for (const A of layers.get(a)) for (const C of layers.get(b)) {
      if (Math.min(A.hi, C.hi) - Math.max(A.lo, C.lo) <= SHARE) continue;
      let mm = 0; const ra = A.p.db / 2, rb = C.p.db / 2;
      for (const p of A.p.pieces) for (const q of C.p.pieces) {
        const y = (p.y - v0 - q.y * c) / s, x = u0 + y * c - q.y * s; if (x < p.s - rb || x > p.e + rb || y < q.s - ra || y > q.e + ra) continue;
        mm = Math.max(mm, ra + rb - Math.abs(A.p.z + p.off + x * a.B.rise - C.p.z - q.off - y * b.B.rise));
      }
      if (mm <= SHARE) continue;
      if (A.role === C.role && A.role !== 'skin') {   // said already: no room to move them, or an angle that is not worked out
        if (kind === 'other') { for (const [f, g] of [[a, b], [b, a]]) if (!adj.get(f).angle.includes(g.el.id)) adj.get(f).angle.push(g.el.id); continue; }
        if (adj.get(a).room.includes(A.role) || adj.get(b).room.includes(A.role)) continue;
      }
      say(a, A.role, C.role, b.el.id, mm); say(b, C.role, A.role, a.el.id, mm);
    }
  }
}

export function arrange(ctx, plan) {
  const out = new Map(), S = ctx.settings, beams = (ctx.elements || []).filter((e) => e.kind === 'beam' && e.bars !== 'imported').map((el, i) => ({ el, i, B: planOf(el) })), byCol = new Map();
  for (const q of beams) for (const c of ctx.placesOf(q.el).touch) byCol.set(c, [...(byCol.get(c) || []), q]);
  const near = new Map(), pair = (a, b) => { if (!near.has(a)) near.set(a, new Set()); near.get(a).add(b); };
  for (const l of byCol.values()) for (const a of l) for (const b of l) if (a !== b) pair(a, b);
  const level = (q) => Math.abs(q.B.rise) <= LEVEL, crossing = [...near.keys()].filter(level).sort((a, b) => a.i - b.i);
  const adj = new Map(crossing.map((q) => [q, { drop: 0, raise: 0, top: [], bot: [], angle: [], lean: [], room: [], clash: [] }]));
  /** The place in plan that the bars of `a` and `b` share, along each of them; null where they do not meet. */
  const meet = (a, b, A, C) => {
    const wide = (P) => [Math.min(...P.ys) - P.db / 2, Math.max(...P.ys) + P.db / 2], long = (P) => [Math.min(...P.pieces.map((p) => p.s)), Math.max(...P.pieces.map((p) => p.e))];
    const along = (X, Y, W, M) => { const [u0, v0] = at(X.B, Y.B.o[0], Y.B.o[1]), s = Y.B.v[0] * X.B.u[0] + Y.B.v[1] * X.B.u[1], w = W.map((v) => u0 + v * s).sort((p, q) => p - q), [m, n] = long(M); return w[0] < n && w[1] > m ? w : null; };
    const x = along(a, b, wide(C), A), y = along(b, a, wide(A), C); return x && y ? { x, y } : null;
  };
  const span = (P, [t0, t1]) => { const l = P.pieces.filter((p) => p.s < t1 && p.e > t0).map((p) => P.z + p.off); return l.length ? [Math.min(...l) - P.db / 2, Math.max(...l) + P.db / 2] : null; };
  const angleOf = (a, b) => { const c = Math.abs(a.B.u[0] * b.B.u[0] + a.B.u[1] * b.B.u[1]); return c <= SQUARE ? 'square' : c >= Math.cos(0.5 * Math.PI / 180) ? 'same' : 'other'; };
  for (const [q, l] of near) if (!level(q)) { const ids = [...l].filter((p) => angleOf(q, p) !== 'same').map((p) => p.el.id); if (ids.length) out.set(q.el.id, { drop: 0, raise: 0, top: [], bot: [], angle: [], lean: ids, room: [], clash: [] }); }
  const flag = (q) => (q.el.under === true ? 1 : q.el.under === false ? -1 : 0), way = (q) => { const a = Math.round(((Math.atan2(q.B.u[1], q.B.u[0]) * 180 / Math.PI + 45 + 360) % 180) * 1e4) / 1e4; return (a < 90 ? 'x' : 'y') === S.fit ? 0 : 1; }, r = Math.round;
  const by = (...keys) => (a, b) => { for (const k of keys) { const d = k(a) - k(b); if (d) return d; } return a.i - b.i; }, z = (q) => r(q.el.a[2]), h = (q) => q.el.h;
  const tops = [...crossing].sort(by(flag, (q) => -z(q), (q) => -h(q), way)), bots = [...crossing].sort(by((q) => -flag(q), (q) => r(q.el.a[2] - q.el.h), h, (q) => -way(q)));
  const run = (order, role, key, s) => {   // s: the way it moves: -1 down, 1 up. The first of the order stays, each of the others clears those before it
    let changed = false; const done = [];
    for (const q of order) {
      const m = adj.get(q), list = done.filter((p) => near.get(q).has(p)), was = m[key]; let need = was;
      const mine = plan(q.el, role, m); let again = !m.room.includes(role);
      while (again) {
        again = false;
        for (const p of list) {
          const P = plan(p.el, role, adj.get(p)), x = meet(q, p, mine, P); if (!x) continue;
          const a = span(mine, x.x), b = span(P, x.y); if (!a || !b) continue; const lift = s * (need - was), lo = a[0] + lift, hi = a[1] + lift; if (s < 0 ? hi <= b[0] + HAIR || lo >= b[1] + ROOM : lo >= b[1] - HAIR || hi <= b[0] - ROOM) continue;   // on its own side already, or far off on the other: just over the bars it is to go under is not good enough, one end of a building would be the other way about
          const kind = angleOf(q, p); if (kind === 'same') continue; if (kind === 'other') { for (const [f, g] of [[q, p], [p, q]]) if (!adj.get(f).angle.includes(g.el.id)) adj.get(f).angle.push(g.el.id); continue; }
          need += s < 0 ? hi - b[0] : b[1] - lo; again = true;
        }
      }
      if (need - was > HAIR) { if (plan(q.el, role, { ...m, [key]: need }).room < ROOM) { m.room.push(role); m[key] = 0; m[role] = []; } else m[key] = need; changed = true; }
      done.push(q);
    }
    return changed;
  };
  for (let n = 0; n < 8; n++) if (![run(tops, 'top', 'drop', -1), run(bots, 'bot', 'raise', 1)].some(Boolean)) break;   // a shorter stirrup has shorter hooks, and so other laps: looked at again until nothing moves
  const whose = (q, m, role, key, s) => {   // the beams its bars now lie against
    const mine = plan(q.el, role, m); return [...near.get(q)].filter((p) => { if (!level(p) || angleOf(q, p) !== 'square') return false; const P = plan(p.el, role, adj.get(p)), x = meet(q, p, mine, P), a = x && span(mine, x.x), b = x && span(P, x.y); return a && b && (s < 0 ? b[0] - a[1] > -1 && b[0] - a[1] < m[key] + 1 : a[0] - b[1] > -1 && a[0] - b[1] < m[key] + 1); }).sort((a, b) => a.i - b.i).map((p) => p.el.id);
  };
  for (const [q, m] of adj) { if (m.drop) m.top = whose(q, m, 'top', 'drop', -1); if (m.raise) m.bot = whose(q, m, 'bot', 'raise', 1); }
  shared(crossing, { near, adj, plan, angleOf });
  for (const [q, m] of adj) if (m.drop || m.raise || m.angle.length || m.room.length || m.clash.length) out.set(q.el.id, m);
  return out;
}
