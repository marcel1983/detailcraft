/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.aside*, rc.chk.share-*) */
/**
 * aside.js — the main bars of beams set beside the bars of the columns they pass (settings.fitGap), and which bars of a joint still share a place. No DOM, no words.
 *
 *   sideways(ctx, { placesOf, plan, barsOf }) → Map(id → { top, bot })      of the beams that touch a column; a layer: { ys, moved: [{ i, from, to }], tight, min, room, apart }
 *     plan(el, role) → { db, ys, cc, k, refused, pieces: [{ i, x0, x1, z, legs: [[x, z0, z1]] }] } | null       the bars of a face in the beam's own axes: x along it, y across, z up from its top
 *     barsOf(el) → groups       the bars of a column as they are drawn
 *     tight: bars that share a place and found no other · min: the clear distance that was kept · room: what every bar has at least to the columns' bars where not all of them could have the project's figure
 *     apart: { wide, most } when they would have passed but for the greatest spacing: what it is now and what is allowed; else null
 *   shares(ctx, { placesOf, barsOf }) → Map(id → [{ role, kind, other, with, n, mm }])       measured on the bars as they are drawn, wherever they ended up; n: how many bars of this element, mm: by how much at most
 *     kind: 'corner' a corner bar with an upright bar of a column · 'inner' another main bar with one · 'skin' a side bar with one · 'hook' with the hook of a column's bar · 'line' with the bars of a beam that
 *     runs the same way and has its end in the same column · 'leg' the hook of one of two beams that cross with the bars of the other · 'own' the hooks of the top and of the bottom of one beam · 'self' a side bar with a hook of its own beam · 'crowd' a side bar with another bar of its own beam that lies along it · 'col' (in the list of a column) with a beam's ·
 *           'near' no place shared, but less than fitGap to an upright bar of a column (mm: how much is left, the least)
 *
 * A bar is straight, so its place across the beam is one for its whole length: what all its columns ask for holds together. The least movement in all is taken; where the project's figure does not fit but less of it does, the bars pass with the most there is; a corner bar stays in the bend of the
 * stirrup (ACI 318-19 25.7.1.2). Between two bars of a layer no less than 25 mm or a bar (25.2.1; EN 1992-1-1 8.2 (2): 20 mm or a bar), and no more than the table 24.3.2 allows with fs = 2/3 fy
 * (24.3.2.1), unless they were nearer, or further apart, to begin with. The size of the aggregate, which 25.2.1 asks for too, is not known here. The room to a column's bar is the project's own figure: no clause gives one.
 * Not looked at: ties and stirrups (they are tied where they fit), the laps of the columns, starters of footings. Two level bars of beams that cross are joints.js's.
 */
import { tessellate } from './bars.js';
import { settle, inside } from './aside-place.js';

const SHARE = 0.1, EPS = 1e-6, STUCK = 1e6, CLOSE = 1e4, ROOM = 0.1;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, hold = (v) => Math.max(0, Math.min(1, v));

/** The distance between two straight pieces [p, q]. */
export function between([a, b], [c, d]) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), den = A * C - B * B;
  let s = den > 1e-9 * A * C ? hold((B * E - C * D) / den) : 0, t = C > 0 ? (B * s + E) / C : 0;
  if (t < 0) { t = 0; s = A > 0 ? hold(-D / A) : 0; } else if (t > 1) { t = 1; s = A > 0 ? hold((B - D) / A) : 0; }
  return Math.hypot(...w.map((x, i) => x + u[i] * s - v[i] * t));
}
const axes = (el) => { const ex = unit(sub(el.b, el.a)), ey = unit(cross([0, 0, 1], ex)); return { o: el.a, ex, ey, ez: cross(ex, ey) }; }, into = (F, p) => { const d = sub(p, F.o); return [dot(d, F.ex), dot(d, F.ey), dot(d, F.ez)]; };
const pairs = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);
/** In which way two beams run: 'same' within half a degree, 'cross' otherwise. */
const wayOf = (F, G) => (Math.abs(dot(F.ex, G.ex)) >= Math.cos(0.5 * Math.PI / 180) ? 'same' : 'cross');

/** Where a bar may not lie: the piece s of it, moved across the beam, against another bar's piece q with less than `far` between their axes. [y0, y1] or null: the distance to a straight piece is convex, so it is one stretch. */
function ban(s, q, far) {
  const lo = Math.min(q[0][1], q[1][1]) - far, hi = Math.max(q[0][1], q[1][1]) + far; for (const k of [0, 2]) if (Math.min(s[0][k], s[1][k]) - far >= Math.max(q[0][k], q[1][k]) || Math.max(s[0][k], s[1][k]) + far <= Math.min(q[0][k], q[1][k])) return null;
  if (Math.abs(q[0][1] - q[1][1]) < EPS) { const y = (q[0][1] + q[1][1]) / 2, d = between([[s[0][0], y, s[0][2]], [s[1][0], y, s[1][2]]], q), w = d < far - EPS ? Math.sqrt(far * far - d * d) : 0; return w ? [y - w, y + w] : null; }   // upright, or along the beam: all of it at one place across
  const at = (y) => between([[s[0][0], y, s[0][2]], [s[1][0], y, s[1][2]]], q); let a = lo, b = hi;
  for (let n = 0; n < 60 && b - a > 1e-7; n++) { const m = a + (b - a) / 3, k = b - (b - a) / 3; if (at(m) <= at(k)) b = k; else a = m; }
  const mid = (a + b) / 2; if (at(mid) >= far - EPS) return null;
  const edge = (out) => { let x = mid, y = out; for (let n = 0; n < 60 && Math.abs(x - y) > 1e-7; n++) { const m = (x + y) / 2; if (at(m) < far) x = m; else y = m; } return y; };
  return [edge(lo - 1), edge(hi + 1)];
}

const colsOf = (ctx, placesOf, el) => placesOf(el).touch, keyed = (list) => new Map(list.map((e) => [e.id, e]));
export function sideways(ctx, { placesOf, plan, barsOf }) {
  const S = ctx.settings, gap = S.fitGap, aci = S.code !== 'ec2', out = new Map(), beams = (ctx.elements || []).filter((e) => e.kind === 'beam' && e.bars !== 'imported').map((el) => ({ el, F: axes(el), cols: colsOf(ctx, placesOf, el) })).filter((b) => b.cols.length), byId = keyed(ctx.elements || []), at = new Map();
  for (const b of beams) for (const c of b.cols) at.set(c, [...(at.get(c) || []), b]);
  const posts = new Map(), postsOf = (id) => { if (!posts.has(id)) posts.set(id, barsOf(byId.get(id)).filter((g) => g.role === 'long').flatMap((g) => g.polys.flatMap((q) => pairs(q).map((s) => ({ s, r: ctx.bars.get(g.bar).db / 2 }))))); return posts.get(id); };
  for (const b of beams) { b.rows = {}; for (const role of ['bot', 'top']) { const p = plan(b.el, role); b.rows[role] = { ...p, now: p.ys }; } }
  /** The pieces of bar i of a layer at y: along the beam, and its hooks. */
  const bits = (q, i, y) => q.pieces.filter((p) => p.i === i).flatMap((p) => [{ s: [[p.x0, y, p.z], [p.x1, y, p.z]], leg: false }, ...p.legs.map(([x, z0, z1]) => ({ s: [[x, y, z0], [x, y, z1]], leg: true }))]);
  const world = (F, s) => s.map((p) => [0, 1, 2].map((k) => F.o[k] + F.ex[k] * p[0] + F.ey[k] * p[1] + F.ez[k] * p[2]));
  const solve = (b, role, again) => {
    const L = b.rows[role], ys = L.ys, n = ys.length, r = L.db / 2, F = b.F, posts = b.cols.flatMap((c) => postsOf(c)).map((q) => ({ s: q.s.map((p) => into(F, p)), far: r + q.r + gap, hit: r + q.r - SHARE, gap: true }));
    const others = [...new Set(b.cols.flatMap((c) => at.get(c)))].filter((q) => q !== b).flatMap((q) => ['bot', 'top'].map((k) => {
      const M = q.rows[k], same = wayOf(F, q.F) === 'same', wait = same && !M.out, bars = M.now.flatMap((y, i) => (wait && i && i < M.now.length - 1 ? [] : bits(M, i, y))   // what a beam in the same line has between its corners will be set after this one, and beside it
        .map((p) => ({ s: world(q.F, p.s).map((v) => into(F, v)), leg: p.leg, r: M.db / 2 })));
      if (!same) return bars.map((p) => ({ ...p, far: r + p.r + gap, hit: r + p.r - SHARE, gap: true, legOnly: !p.leg }));   // two level bars: one over the other or not at all (joints.js)
      const clear = Math.max(aci ? 25 : 20, L.db, M.db), ends = [0, n - 1].flatMap((i) => bits(L, i, ys[i])); if (ends.some((e) => bars.some((p) => between(e.s, p.s) < r + p.r - SHARE))) return [];   // its corner bars are in one place with the other's and cannot leave it: moving the rest would help nobody
      return bars.map((p) => ({ ...p, far: r + p.r + clear, hit: r + p.r - SHARE }));
    }).flat()), hard = [...posts, ...others];
    const pitch = n > 1 ? Math.min(...ys.slice(1).map((y, i) => y - ys[i])) : 0, wide = n > 1 ? Math.max(...ys.slice(1).map((y, i) => y - ys[i])) : 0, fs = S.fy * 2 / 3, least = Math.max(aci ? 25 : 20, L.db), most = aci ? Math.min(380 * 280 / fs - 2.5 * L.cc, 300 * 280 / fs) : Infinity;
    const alike = new Map(), shapes = L.ys.map((y, i) => JSON.stringify(L.pieces.filter((p) => p.i === i).map((p) => [p.x0, p.x1, p.z, p.legs])));
    /** What bar i may not lie in; room: how much of the project's figure has to be left at a column's bar, the rest is paid for and not forbidden. */
    const bansFor = (i, room) => { const k = room + shapes[i]; if (!alike.has(k)) alike.set(k, bits(L, i, 0).flatMap((e) => hard.filter((q) => !q.legOnly || e.leg).flatMap((q) => { const a = ban(e.s, q.s, q.far); if (!a) return []; const less = q.gap && room < gap, h = ban(e.s, q.s, less ? q.far - gap + room : q.hit); return [[...a, CLOSE, less], ...(h ? [[...h, STUCK]] : [])]; }))); return alike.get(k); };
    const blocked = (i, y, c = CLOSE, room = gap) => inside(bansFor(i, room), y, c), stuck = (l, room = gap) => l.filter((y, i) => i && i < n - 1 && blocked(i, y, STUCK, room)).length, pmin = Math.min(pitch, least + L.db), pmax = Math.max(wide, most), lean = F.ey[0] + 1.0001 * F.ey[1] >= 0 ? 1 : -1, set = (room, far = pmax) => settle(ys, { pmin, pmax: far, bans: (i) => bansFor(i, room), lean });
    if (again && !L.now.some((y, i) => i && i < n - 1 && blocked(i, y))) return; L.now = ys; L.room = gap; L.apart = null;
    if (n > 2 && ys.some((y, i) => i && i < n - 1 && blocked(i, y))) {
      L.now = set(gap); const left = stuck(L.now);
      if (left) {   // not all of them pass with the room asked for: with the most there is, in tenths of a millimeter
        const few = set(ROOM), n0 = stuck(few, ROOM); if (n0 < left) { let lo = 1, hi = Math.ceil(gap / ROOM); L.now = few; while (hi - lo > 1) { const m = (lo + hi) >> 1, l = set(m * ROOM); if (stuck(l, m * ROOM) <= n0) { lo = m; L.now = l; } else hi = m; } L.room = lo * ROOM; }
        if (n0 && Number.isFinite(pmax) && stuck(set(ROOM, Infinity), ROOM) < n0) L.apart = { wide, most };   // it is the greatest spacing that stops them
      }
    }
    const moved = L.now.flatMap((y, i) => (Math.abs(y - ys[i]) > 1e-3 ? [{ i, from: ys[i], to: y }] : [])), stay = L.now.map((y, i) => i).filter((i) => Math.abs(L.now[i] - ys[i]) <= 1e-3); L.out = { ys: L.now, moved, tight: stay.filter((i) => i && i < n - 1 && blocked(i, ys[i], STUCK)).length, min: least, room: L.room, apart: L.apart };
  };
  for (const again of [false, true]) for (const b of beams) for (const role of ['bot', 'top']) solve(b, role, again);   // the second time round only what a later one came to stand against
  for (const b of beams) out.set(b.el.id, { bot: b.rows.bot.out, top: b.rows.top.out });
  return out;
}

export function shares(ctx, { placesOf, barsOf, infoOf }) {
  const out = new Map(), byId = keyed(ctx.elements || []), cache = new Map(), add = (id, x) => { const l = out.get(id) || out.set(id, []).get(id), k = l.find((q) => q.role === x.role && q.kind === x.kind && q.other === x.other && q.with === x.with); if (k) { k.bars.add(x.bar); k.mm = Math.max(k.mm, x.mm); } else l.push({ role: x.role, kind: x.kind, other: x.other, with: x.with, bars: new Set([x.bar]), mm: x.mm }); };
  /** The pieces of an element's bars as drawn: their box, which bar each is of, whether it stands in a corner of the stirrups, whether it is a hook. */
  const piecesOf = (id) => {
    if (cache.has(id)) return cache.get(id); const el = byId.get(id), beam = el.kind === 'beam', F = beam ? axes(el) : null, info = beam ? infoOf(el) : null, l = [];
    for (const g of barsOf(el)) { if (!(beam ? ['top', 'bot', 'skin'] : ['long']).includes(g.role)) continue; const r = ctx.bars.get(g.bar).db / 2;
      g.polys.forEach((pts, n) => { const [, y, z] = beam ? into(F, pts[0]) : [0, 0, 0], lv = Math.round(z * 10), ends = beam && g.role !== 'skin' ? info[g.role]?.ys : null, corner = !!ends && (Math.abs(y - ends[0]) < 0.5 || Math.abs(y - ends.at(-1)) < 0.5); for (const s of pairs(tessellate(pts, g.rc, 6))) { const d = unit(sub(s[1], s[0])), leg = g.shape !== 'Z' && Math.abs(beam ? dot(d, F.ex) : d[2]) < 0.999;   // with the bend
           l.push({ s, r, role: g.role, lv, bar: beam ? g.role + '|' + (ends ? ends.findIndex((v) => Math.abs(v - y) < 0.5) : (y < 0 ? 'a' : 'b') + lv) : g.bar + g.shape + n, corner, leg, box: [0, 1, 2].flatMap((k) => [Math.min(s[0][k], s[1][k]) - r, Math.max(s[0][k], s[1][k]) + r]) }); } }); }
    cache.set(id, l); return l;
  };
  const beams = (ctx.elements || []).filter((e) => e.kind === 'beam' && e.bars !== 'imported'), at = new Map(); for (const b of beams) for (const c of colsOf(ctx, placesOf, b)) at.set(c, [...(at.get(c) || []), b.id]);
  const gap = ctx.settings.fitGap, done = new Set(), look = (a, b, each, air = 0) => { const A = piecesOf(a), B = piecesOf(b); for (const p of A) for (const q of B) { if (p.box[0] - air >= q.box[1] || q.box[0] >= p.box[1] + air || p.box[2] - air >= q.box[3] || q.box[2] >= p.box[3] + air || p.box[4] - air >= q.box[5] || q.box[4] >= p.box[5] + air) continue; const mm = p.r + q.r - between(p.s, q.s); if (mm > SHARE - air) each(p, q, mm); } };
  for (const [c, ids] of at) for (const id of ids) {
    const close = new Map(), hit = new Set(); look(id, c, (p, q, mm) => { if (mm <= SHARE) { if (!q.leg && p.role !== 'skin' && -mm < gap - 1e-3) close.set(p.bar, Math.min(close.get(p.bar) ?? Infinity, Math.max(0, -mm))); return; } hit.add(p.bar); add(id, { role: p.role, kind: q.leg ? 'hook' : p.role === 'skin' ? 'skin' : p.corner ? 'corner' : 'inner', other: c, with: 'long', bar: p.bar, mm }); add(c, { role: 'long', kind: 'col', other: id, with: p.role, bar: q.bar, mm }); }, gap); for (const [bar, mm] of close) if (!hit.has(bar)) add(id, { role: bar.split('|')[0], kind: 'near', other: c, with: 'long', bar, mm: -mm });
    if (!done.has(id)) { done.add(id); look(id, id, (p, q, mm) => { if (p.role === 'bot' && q.role === 'top') add(id, { role: 'bot', kind: 'own', other: id, with: 'top', bar: p.bar, mm }); else if (p.role === 'skin' && (q.role !== 'skin' || (p.bar < q.bar && p.lv !== q.lv))) add(id, { role: 'skin', kind: q.leg ? 'self' : 'crowd', other: id, with: 'own', bar: p.bar, mm }); }); }
    for (const o of ids) {
      const k = id + '|' + o; if (o <= id || done.has(k)) continue; done.add(k); const same = wayOf(axes(byId.get(id)), axes(byId.get(o))) === 'same';
      look(id, o, (p, q, mm) => { if (!same && !p.leg && !q.leg) return; const kind = same ? 'line' : 'leg'; add(id, { role: p.role, kind, other: o, with: q.role, bar: p.bar, mm }); add(o, { role: q.role, kind, other: id, with: p.role, bar: q.bar, mm }); });
    }
  }
  for (const l of out.values()) for (const q of l) { q.n = q.bars.size; q.mm = q.kind === 'near' ? -q.mm : q.mm; delete q.bars; }
  return out;
}
