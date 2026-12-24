/* SPDX-License-Identifier: Apache-2.0 */
/**
 * load-fit.js — how pieces lie on a truck: their real outline, where each one rests, what does not fit, and a proposal. No DOM. Millimeters and kilograms; x from the front, y from the left side, z up from the bed.
 *
 *   outlineOf(piece, built) → { l, w, h, c: [x, u, v] }     the box around the steel in the main part's own axes, upright, and its center of weight from that box's corner; c is that of the parts, each at the middle of its box or area
 *   thingsFor(ids, { pieces: Map, bundles: Map, built }) → Map(id → { id, mark, l, w, h, c, kg, ids, bundle? })       what can be put on a load
 *   lying(thing, item) → { l, w, h, c }       turned on its side (t) or end for end (r)
 *   settle(load, things) → [{ item, thing, x0, x1, y0, y1, z0, z1, c: [x, y, z], under: [index], held: bool }]     in the order of the list: a piece rests on the highest thing under it, on timber
 *   check(load, laid, extra) → { kg, cg: [x, y, z] | null, top, long, wide, bad: [{ k, id?, …figures }] }        k: long wide high front side heavy no-kg held along across
 *   freeSpot(load, laid, thing) → { x, y, t } or null       the lowest place, then the one nearest the front, then the one that keeps the load in the middle
 *   propose(template, things, { most }) → { loads: [[item]], out: [{ thing, why: [{ k, is, max }] }] }        the longest and heaviest first; out: the ones too large for any
 */
import { partSolid } from './solidview.js';
import { shopStuds, studPoint } from './studs.js';
import { shellCenter } from './shell-part.js';
import { rolledMiddle } from './curve-part.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], r1 = (v) => Math.round(v * 10) / 10;
export const LEVEL = 100;   // mm: timber makes up this much between the tops of the things a piece rests on
const EPS = 0.5, KEPT = new WeakMap();

/** The middle of a part: of the box round its steel in its own axes; of a shaped plate, of its area; of a rolled member, of its line. */
function middle(p, pts) {
  if (p.shell) return shellCenter(p); if (p.curve) return rolledMiddle(p);
  const f = p.frame, ax = [f.x, f.u, f.v], m = ax.map((a) => { let lo = Infinity, hi = -Infinity; for (const q of pts) { const v = dot(sub(q, f.o), a); if (v < lo) lo = v; if (v > hi) hi = v; } return (lo + hi) / 2; });
  if (p.outline?.length > 2 && !p.bends) { let A = 0, x = 0, u = 0; p.outline.forEach(([a, b], i) => { const [c, d] = p.outline[(i + 1) % p.outline.length], k = a * d - c * b; A += k; x += (a + c) * k; u += (b + d) * k; }); if (Math.abs(A) > 1) { m[0] = x / 3 / A; m[1] = u / 3 / A; } }
  return [0, 1, 2].map((k) => f.o[k] + m[0] * f.x[k] + m[1] * f.u[k] + m[2] * f.v[k]);
}
export function outlineOf(piece, built) {
  let by = KEPT.get(built); if (!by) KEPT.set(built, by = new Map()); if (by.has(piece.id)) return by.get(piece.id);
  const main = built.byId.get(piece.id), F = (main.markAs === 'hr' ? piece.parts.map((id) => built.byId.get(id)).reduce((a, p) => (p.length > a.length + 1 ? p : a), main) : main).frame,   /* a railing lies along its longest tube, not along the short end it may start with */ ax = [F.x, F.u, F.v], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], sum = [0, 0, 0]; let kg = 0;
  const see = (p) => { const d = sub(p, F.o); for (let k = 0; k < 3; k++) { const v = dot(d, ax[k]); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } };
  const add = (p, w) => { const d = sub(p, F.o); for (let k = 0; k < 3; k++) sum[k] += w * dot(d, ax[k]); kg += w; };
  for (const id of piece.parts) { const p = built.byId.get(id); const all = partSolid(p).faces.flatMap((f) => f.loops.flat()); all.forEach(see); if (all.length) add(middle(p, all), p.weight); }
  const st = shopStuds(built, piece.id); if (st) for (const a of st.at) { const q = studPoint(main, st, a); add(q.foot, st.weight); see(q.foot.map((v, k) => v + q.up[k] * st.spec.length)); }
  const out = { l: r1(hi[0] - lo[0]), w: r1(hi[1] - lo[1]), h: r1(hi[2] - lo[2]), c: sum.map((v, k) => v / (kg || 1) - lo[k]) };
  by.set(piece.id, out); return out;
}

export function thingsFor(ids, { pieces, bundles, built }) {
  const out = new Map();
  for (const id of ids) {
    const b = bundles.get(id), p = pieces.get(id);
    if (b) { const own = b.ids.map((q) => pieces.get(q)).filter(Boolean); out.set(id, { id, mark: b.name, l: b.l, w: b.w, h: b.h, c: [b.l / 2, b.w / 2, b.h / 2], kg: own.reduce((s, q) => s + q.kg, b.tare), ids: own.map((q) => q.id), bundle: b }); }
    else if (p) out.set(id, { id, mark: p.pos, piece: p, kg: p.kg, ids: [id], ...outlineOf(p, built) });
  }
  return out;
}
export function lying(q, { t = false, r = false } = {}) {
  let { l, w, h, c } = q; if (t) { [w, h] = [h, w]; c = [c[0], q.h - c[2], c[1]]; } if (r) c = [l - c[0], w - c[1], c[2]]; return { l, w, h, c };
}

const over = (a, b) => a.x0 < b.x1 - EPS && a.x1 > b.x0 + EPS && a.y0 < b.y1 - EPS && a.y1 > b.y0 + EPS;
/** What a box in plan rests on: how high, which ones, and whether they are on both sides of its center of weight. */
function rest(box, c, laid, wood) {
  let top = 0; const hit = []; laid.forEach((q, i) => { if (over(box, q)) { hit.push(i); if (q.z1 > top) top = q.z1; } });
  if (!hit.length) return { z: wood, under: [], held: true };
  const on = hit.filter((i) => laid[i].z1 >= top - LEVEL), span = (k0, k1) => [Math.min(...on.map((i) => Math.max(box[k0], laid[i][k0]))), Math.max(...on.map((i) => Math.min(box[k1], laid[i][k1])))], [a, b] = span('x0', 'x1'), [p, q] = span('y0', 'y1');
  return { z: top + wood, under: on, held: a <= c[0] && b >= c[0] && p <= c[1] && q >= c[1] };
}
function lay(item, thing, laid, wood) {
  const g = lying(thing, item), box = { x0: item.x, x1: item.x + g.l, y0: item.y, y1: item.y + g.w }, c = [item.x + g.c[0], item.y + g.c[1]], s = rest(box, c, laid, wood);
  return { item, thing, ...box, z0: s.z, z1: s.z + g.h, c: [...c, s.z + g.c[2]], under: s.under, held: s.held };
}
export function settle(load, things) {
  const out = []; for (const item of load.items) { const thing = things.get(item.id); if (thing) out.push(lay(item, thing, out, load.wood)); } return out;
}

const tooLarge = (T, q) => { const out = [], small = Math.min(q.w, q.h), large = Math.max(q.w, q.h), high = T.H - T.wood; if (q.l > T.L + T.over + EPS) out.push({ k: 'long', is: q.l, max: T.L + T.over });
  if (small > T.W + EPS || small > high + EPS || (large > T.W + EPS && large > high + EPS)) { if (small > T.W + EPS) out.push({ k: 'wide', is: small, max: T.W }); else out.push({ k: 'high', is: large > T.W + EPS ? large : small, max: high }); }
  if (T.kg > 0 && q.kg + T.extra > T.kg + 0.05) out.push({ k: 'heavy', is: q.kg, max: T.kg - T.extra }); return out; };

export function check(load, laid) {
  const bad = [], kg = laid.reduce((s, q) => s + q.thing.kg, 0), at = [0, 1, 2].map((k) => laid.reduce((s, q) => s + q.thing.kg * q.c[k], 0) / (kg || 1)), on = (id, k, is, max) => bad.push({ k, id, is: Math.round(is), max: Math.round(max) });
  for (const q of laid) {
    const id = q.item.id; if (q.x0 < -EPS) on(id, 'front', -q.x0, 0); if (q.x1 > load.L + load.over + EPS) on(id, 'long', q.x1, load.L + load.over);
    if (q.y0 < -EPS || q.y1 > load.W + EPS) on(id, 'side', Math.max(-q.y0, q.y1 - load.W), 0); if (q.z1 > load.H + EPS) on(id, 'high', q.z1, load.H); if (!q.held) bad.push({ k: 'held', id });
  }
  const all = kg + load.extra; if (!(load.kg > 0)) { if (laid.length) bad.push({ k: 'no-kg' }); } else if (all > load.kg + 0.05) bad.push({ k: 'heavy', is: Math.round(all), max: Math.round(load.kg) });
  if (kg > 0) {
    const dl = at[0] - load.L / 2, da = at[1] - load.W / 2; if (Math.abs(dl) > load.L * load.offL / 100 + EPS) bad.push({ k: 'along', is: Math.round(Math.abs(dl)), pct: Math.round(1000 * Math.abs(dl) / load.L) / 10, max: load.offL, way: dl < 0 ? 'front' : 'back' });
    if (Math.abs(da) > load.offA + EPS) bad.push({ k: 'across', is: Math.round(Math.abs(da)), max: load.offA, way: da < 0 ? 'left' : 'right' });
  }
  return { kg, all, cg: kg > 0 ? at : null, top: Math.max(0, ...laid.map((q) => q.z1)), long: Math.max(0, ...laid.map((q) => q.x1)), bad };
}

/** Ways to lay it: upright, unless it would tip over (much higher than wide); then on its side if it goes in. */
function ways(T, q) { const flat = q.h > 2.5 * q.w, list = flat ? [true, false] : [false, true]; return list.filter((t) => { const g = lying(q, { t }); return g.w <= T.W + EPS && g.h + T.wood <= T.H + EPS; }); }
const same = (a, b) => Math.abs(a - b) < EPS;
export function freeSpot(T, laid, q) {
  if (tooLarge(T, q).length) return null; const kg = laid.reduce((s, p) => s + p.thing.kg, 0); if (T.kg > 0 && kg + q.kg + T.extra > T.kg + 0.05) return null;
  const side = laid.reduce((s, p) => s + p.thing.kg * (p.c[1] - T.W / 2), 0); let best = null;
  for (const [turn, t] of ways(T, q).entries()) {
    const g = lying(q, { t }), xs = new Set([0]), ys = new Set([0, (T.W - g.w) / 2, T.W - g.w]);
    for (const p of laid) { xs.add(p.x0); xs.add(p.x1 + T.gap); ys.add(p.y0); ys.add(p.y1 + T.gap); ys.add(p.y0 - T.gap - g.w); ys.add(p.y1 - g.w); }
    for (const x of xs) {
      if (x < -EPS || x + g.l > T.L + T.over + EPS) continue;
      for (const y of ys) {
        if (y < -EPS || y + g.w > T.W + EPS) continue;
        const s = lay({ id: q.id, x, y, t }, q, laid, T.wood); if (s.z1 > T.H + EPS || !s.held) continue;
        if (laid.some((p) => p.z0 < s.z1 - EPS && p.z1 > s.z0 + EPS && p.x0 < s.x1 - EPS && p.x1 > s.x0 + EPS && p.y0 < s.y1 + T.gap - EPS && p.y1 > s.y0 - T.gap + EPS)) continue;   // beside another: the gap stays free
        const off = Math.abs(side + q.kg * (s.c[1] - T.W / 2)) / (kg + q.kg || 1), k = [turn, s.z0, x, off, y];
        if (!best || less(k, best.k)) best = { k, x: r1(x), y: r1(y), ...(t ? { t: true } : {}) };
      }
    }
  }
  if (!best) return null; const { k, ...spot } = best; return spot;
}
const less = (a, b) => { for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) return a[i] < b[i]; return false; };

export function propose(T, things, { most = 40 } = {}) {
  const loads = [], out = [], no = new Map(), shape = (q) => [q.l, q.w, q.h, q.kg, ...q.c].join(), left = [...things].sort((a, b) => (same(a.l, b.l) ? 0 : b.l - a.l) || b.kg - a.kg || (a.id < b.id ? -1 : 1));
  for (const q of left) {
    const why = tooLarge(T, q); if (why.length) { out.push({ thing: q, why }); continue; } let done = false;
    const like = shape(q); let full = no.get(like); if (!full) no.set(like, full = new Map());   // one just like it found no room on that load, and nothing was put on it since
    for (const l of loads) { if (full.get(l) === l.laid.length) continue; const s = l.laid.length < 400 && freeSpot(T, l.laid, q); if (!s) full.set(l, l.laid.length); if (s) { const item = { id: q.id, ...s }; l.items.push(item); l.laid.push(lay(item, q, l.laid, T.wood)); done = true; break; } }
    if (done) continue; if (loads.length >= most) { out.push({ thing: q, why: [{ k: 'loads', max: most }] }); continue; }
    const l = { items: [], laid: [] }, s = freeSpot(T, l.laid, q); if (!s) { out.push({ thing: q, why: [{ k: 'held' }] }); continue; } const item = { id: q.id, ...s }; l.items.push(item); l.laid.push(lay(item, q, l.laid, T.wood)); loads.push(l);
  }
  return { loads: loads.map((l) => centered(T, l)), out };
}
/** Groups of things that lie one behind the other without touching in plan: each can go to another place along the truck with all that rests on it. */
function groupsOf(laid, gap) {
  const out = []; for (const i of laid.map((_, k) => k).sort((a, b) => laid[a].x0 - laid[b].x0)) { const q = laid[i], g = out.at(-1); if (g && q.x0 < g.x1 - EPS) { g.at.push(i); g.x1 = Math.max(g.x1, q.x1); } else out.push({ at: [i], x0: q.x0, x1: q.x1 }); }
  for (const g of out) { g.kg = g.at.reduce((s, i) => s + laid[i].thing.kg, 0); g.m = g.at.reduce((s, i) => s + laid[i].thing.kg * (laid[i].c[0] - g.x0), 0); g.l = g.x1 - g.x0; } return { groups: out, gap: Math.max(gap, 0) };
}
function* orders(list) { if (list.length < 2) { yield list; return; } for (let i = 0; i < list.length; i++) for (const rest of orders([...list.slice(0, i), ...list.slice(i + 1)])) yield [list[i], ...rest]; }
/** The whole load moved, as far as there is room: to one side for its weight to be in the middle of the bed, and back only as much as the limit along it asks. When that is not enough, what lies one behind the
 *  other changes places. */
function centered(T, { items, laid }) {
  const kg = laid.reduce((s, q) => s + q.thing.kg, 0) || 1, at = (k) => laid.reduce((s, q) => s + q.thing.kg * q.c[k], 0) / kg, side = T.W / 2 - at(1), lo = Math.min(...laid.map((q) => q.y0)), hi = Math.max(...laid.map((q) => q.y1)), end = Math.max(...laid.map((q) => q.x1)), most = T.L * T.offL / 100;
  const dy = Math.max(-lo, Math.min(T.W - hi, side)), back = (x, last) => Math.max(0, Math.min(Math.floor(Math.max(T.L, last) - last + 1e-6), Math.ceil(T.L / 2 - most - x))), past = (x) => Math.max(0, Math.abs(x - T.L / 2) - most);   // never past the end of the bed: only whole millimeters that are there
  let dx = back(at(0), end), move = laid.map(() => dx);
  if (past(at(0) + dx) > EPS) {
    const { groups, gap } = groupsOf(laid, T.gap); let best = past(at(0) + dx);
    if (groups.length > 1 && groups.length <= 6) for (const list of orders(groups)) {
      let x = 0, m = 0; const from = list.map((g, i) => { if (i) x += gap; const v = x; m += g.m + g.kg * v; x += g.l; return v; }); if (x > Math.max(T.L, end) + EPS) continue; const d = back(m / kg, x), off = past(m / kg + d);
      if (off < best - EPS) { best = off; list.forEach((g, i) => { for (const k of g.at) move[k] = from[i] + d - g.x0; }); }
    }
  }
  return items.map((q, i) => ({ ...q, x: r1(q.x + move[i]) + 0, y: r1(q.y + dy) + 0 }));
}
