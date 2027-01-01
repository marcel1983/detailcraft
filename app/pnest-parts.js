/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-parts.js — the flat pieces of the model that are cut from plate: their true shape at full size, how many, how thick and of what steel. No DOM. Millimeters, kilograms.
 *
 *   flatOf(part) → { shape: { o, i?, h?, b?, f?, ap? }, L, W, area, notes: [{ x, y, text }] } or { why }      as in its own cutting file (cutfile.js), its box from 0,0; b: where its bend lines are along x; f: the lines a formed plate (shell.js)
 *                    is rolled or bent on, [[[x, y], [x, y]]]; ap: true when its pattern is only near the right one
 *   flatParts({ built, marks }, inIt = all) → { kinds: [{ key, m: mark, s: print, t, mat, shape, L, W, area, kg (each), ids, notes }], skip: [{ m, ids, why }] }     why: 'cuts' | 'shape' | 'steel' (a hole that is not on it, on-steel.js)
 *   groupsOf(kinds) → [{ t, mat, kinds }] by thickness, then steel        sameThick(a, b), sameSteel(a, b)
 *   splitAt(shape, x) → [left, right] or null        splicesFor(kind, max) → { at: [x…], shapes } a proposal to make a piece longer than the sheets from two or more, or null
 */
import { outlineOf, outlineArea, loopBox, loopArea, arcOf } from './plate.js';
import { elevationOutline, endCutNotes } from './end-cut.js';
import { dxfNotes } from './prep.js';
import { slotReach } from './slot.js';
import { slotsOf } from './part-cuts.js';
import { layoutOf, formedWords } from './shell-flat.js';
import { steelRefusal } from './on-steel.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, num = new Intl.Collator('en', { numeric: true });
export const sameThick = (a, b) => Math.abs(a - b) < 0.06;
export const steelKey = (s) => String(s || '').toUpperCase().replace(/[\s._-]+/g, '');
export const sameSteel = (a, b) => steelKey(a) === steelKey(b);

const KEPT = new WeakMap();
export function flatOf(part) {
  const had = KEPT.get(part); if (had) return had; const put = (v) => { KEPT.set(part, v); return v; };
  if ((part.cuts || []).some((c) => c.kind === 'cope') || slotsOf(part).length) return put({ why: 'cuts' });
  if (steelRefusal(part)) return put({ why: 'steel' });   // as its cutting file is not made either (cutfile.js)
  const o = part.endCuts && !part.outline ? { pts: elevationOutline(part, part.profile.b, true).loop } : outlineOf(part), box = loopBox(o.pts), X = box.x0, Y = box.y0, go = (l) => l.map((p) => (p[2] ? [r3(p[0] - X), r3(p[1] - Y), p[2]] : [r3(p[0] - X), r3(p[1] - Y)]));
  const shape = { o: go(o.pts) }, L = r3(box.x1 - X), W = r3(box.y1 - Y); if (!(L > 0) || !(W > 0) || !(Math.abs(loopArea(shape.o)) > 1)) return put({ why: 'shape' }); if (loopArea(shape.o) < 0) return put({ why: 'shape' });
  if (o.inner?.length) shape.i = o.inner.map(go);
  if (part.holes?.length) shape.h = part.holes.map((h) => [r3(h.x - X), r3(h.y - Y), r3(h.d), ...(h.slot ? [r3(h.slot.run), r3(h.slot.a)] : [])]);
  if (part.bends) shape.b = part.bends.bends.map((b) => r3(b.at - X));
  const notes = dxfNotes(part, '').map((n) => ({ x: r3(n.x - X), y: r3(n.y - part.profile.b / 2 - Y), text: n.text.replace(/^-/, '') }));
  if (part.endCuts && (part.outline || ['start', 'end'].some((e) => Math.abs(part.endCuts[e]?.kv || 0) > 1e-3))) endCutNotes(part).forEach((s, i) => notes.push({ x: 0, y: r3(W + 5 + 5 * i), text: s }));   // a bevel, which a flat cut cannot show
  if (part.shell) {
    const half = part.profile.b / 2, at = ([x, y]) => [r3(x - X), r3(y - half - Y)], f = layoutOf(part.shell).rows.slice(1, -1).map((q) => [at(q.a), at(q.b)]); if (f.length) shape.f = f; if (part.shell.err === null) shape.ap = true;
    formedWords(part, 'cutfile.formed').forEach((s) => notes.push({ x: 0, y: r3(W + 5 + 5 * notes.length), text: s }));
  }
  return put({ shape, L, W, area: outlineArea(o), notes });
}

export function flatParts({ built, marks }, inIt = () => true) {
  const by = new Map(), skip = new Map();
  for (const row of marks.parts) for (const id of row.ids) {
    const p = built.byId.get(id); if (!p || p.type !== 'plate' || p.profile.kind !== 'PL' || p.bought || !inIt(id, p)) continue;
    const f = flatOf(p); if (f.why) { const k = row.mark + '|' + f.why; (skip.get(k) || skip.set(k, { m: row.mark, ids: [], why: f.why }).get(k)).ids.push(id); continue; }
    const s = marks.print('shop', id), key = [row.mark, s, p.profile.t, steelKey(p.material)].join('|'); let q = by.get(key);
    if (!q) by.set(key, q = { key, m: row.mark, s, t: p.profile.t, mat: String(p.material || ''), shape: f.shape, L: f.L, W: f.W, area: f.area, notes: f.notes, kg: p.weight, ids: [] }); q.ids.push(id);
  }
  for (const q of by.values()) q.ids.sort(num.compare);
  return { kinds: [...by.values()].sort((a, b) => num.compare(a.m, b.m) || num.compare(a.ids[0], b.ids[0])), skip: [...skip.values()] };
}
export function groupsOf(kinds) {
  const out = []; for (const k of kinds) { let g = out.find((q) => sameThick(q.t, k.t) && sameSteel(q.mat, k.mat)); if (!g) out.push(g = { t: k.t, mat: k.mat, kinds: [] }); g.kinds.push(k); }
  return out.sort((a, b) => a.t - b.t || num.compare(a.mat, b.mat));
}

// ---- a piece longer than the sheets ----
/** Where an edge meets the line x = c: [[y, how far along the edge 0…1]]. */
function meets(a, b, c) {
  const g = arcOf(a, b, a[2] || 0); if (!g) return (a[0] - c) * (b[0] - c) < 0 ? [[a[1] + (b[1] - a[1]) * (c - a[0]) / (b[0] - a[0]), (c - a[0]) / (b[0] - a[0])]] : [];
  const u = (c - g.c[0]) / g.r; if (Math.abs(u) >= 1) return []; const v = Math.acos(u), out = [];
  for (const t of [v, -v]) { let d = ((t - g.a0) * Math.sign(g.sweep)) % (2 * Math.PI); if (d < 0) d += 2 * Math.PI; const f = d / Math.abs(g.sweep); if (f > 1e-9 && f < 1 - 1e-9) out.push([g.c[1] + g.r * Math.sin(t), f]); }
  return out.sort((p, q) => p[1] - q[1]);
}
export function splitAt(shape, c) {
  if (shape.o.some((p) => Math.abs(p[0] - c) < 0.5)) return null;
  const pts = [], cuts = []; shape.o.forEach((a, i) => {
    const b = shape.o[(i + 1) % shape.o.length], hit = meets(a, b, c), all = a[2] ? 4 * Math.atan(a[2]) : 0; let from = 0; const part = (f, p) => { const k = all ? Math.tan(all * (f - from) / 4) : 0; from = f; return k ? [p[0], p[1], k] : [p[0], p[1]]; };
    let at = a; for (const [y, f] of hit) { pts.push(part(f, at)); at = [c, y]; cuts.push(pts.length); } pts.push(part(1, at));
  });
  if (cuts.length !== 2) return null;
  const [i, j] = cuts, one = pts.slice(i, j), two = [...pts.slice(j), ...pts.slice(0, i)], end = (l, p) => [...l, [p[0], p[1]]], A = end(one, pts[j]), B = end(two, pts[i]);   // each closes along the cut
  const left = Math.min(...A.map((p) => p[0])) < c - 1e-6 && loopBox(A).x1 <= c + 1e-6 ? [A, B] : [B, A];
  const share = (l) => { const box = loopBox(l), go = (q) => q.map((p) => [r3(p[0] - box.x0), r3(p[1] - box.y0), ...(p[2] ? [p[2]] : [])]), inside = (x) => x > box.x0 && x < box.x1, s = { o: go(l) }; const inner = (shape.i || []).filter((q) => inside(q[0][0])), h = (shape.h || []).filter((q) => inside(q[0])), b = (shape.b || []).filter(inside); if (inner.length) s.i = inner.map(go); if (h.length) s.h = h.map(([x, y, ...q]) => [r3(x - box.x0), r3(y - box.y0), ...q]); if (b.length) s.b = b.map((x) => r3(x - box.x0)); return s; };
  if (left.some((l) => !(loopArea(l) > 1))) return null; return left.map(share);
}
/** Is the line x = c at least `room` away from every hole, opening and bend? */
function clearAt(shape, c, room) {
  return !(shape.h || []).some(([x, y, d, run, a]) => Math.abs(x - c) < d / 2 + (run ? slotReach({ slot: { run, a } }) : 0) + room) && !(shape.i || []).some((l) => { const b = loopBox(l); return c > b.x0 - room && c < b.x1 + room; }) && !(shape.b || []).some((x) => Math.abs(x - c) < room);
}
/** Not for a formed plate: its seams are chosen in its form (gen-shell.js). max: [longest, widest] that a sheet gives a piece (its margins taken off); the splice stays `room` away from holes, openings and bends. */
export function splicesFor(kind, max, { room = 100, least = 300 } = {}) {
  const { L, W, shape } = kind; if (shape.f || shape.ap) return null; const long = W <= max[1] + 0.01 ? max[0] : W <= max[0] + 0.01 ? max[1] : 0; if (!(long >= least) || L <= long) return null;
  for (let n = Math.ceil(L / long - 1e-9); n <= 8; n++) {
    const at = []; let from = 0, rest = { ...shape }, ok = true; const shapes = [];
    for (let k = 1; k < n; k++) {
      const aim = Math.round(L * k / n / 10) * 10; let x = null, two = null;
      for (let d = 0; d <= L / n / 2 && x === null; d += 10) for (const c of d ? [aim - d, aim + d] : [aim]) { if (c - from > long || c - from < least || L - c > long * (n - k) || L - c < least || !clearAt(rest, c - from, room)) continue; two = splitAt(rest, c - from); if (two) { x = c; break; } }
      if (x === null) { ok = false; break; } at.push(x); shapes.push(two[0]); rest = two[1]; from = x;
    }
    if (ok) return { at, shapes: [...shapes, rest] };
  }
  return null;
}
