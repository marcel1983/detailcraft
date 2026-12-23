/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-diff.js — two revisions of one drawing: which lines and words are gone and which are new. No DOM. Both are compared where they lie (the same 0,0 and turn).
 *
 *   compareDrawings(was, now, { kWas, kNow, tol }) →
 *     { gone: Uint8Array (a 1 for each line of `was` that is not in `now`), added: Uint8Array (for each line of `now`), nGone, nAdded, same,
 *       words: [{ was, now, x, y }]   changed, gone (now null) or new (was null), at a place of `now`'s drawing
 *       layers: { gone: [name], added: [name] },  shift: [dx, dy] | null  (units of `now`: nearly all of it is the same but moved by this),
 *       places: [{ box, gone, added, words }] (units of `now`), more }
 *     k: mm per unit of each (a revision may be in other units); tol: mm two lines may be apart and still be the same (1 by default)
 *   membersOnGone(state, r, was, now, diff, kWas) → [member ids] that lie on a line that is gone
 * A line is looked for on its own layer when the other drawing has that layer too: a beam taken away is gone even though a grid line still runs there. The same line on another layer is the same. Where there are no layers, the color stands for them.
 * A line that is only cut in two, joined, or longer than it was is not "gone" where the other drawing still has it; what is new of it is told as new.
 */
import { RefIndex } from './ref-index.js';
import { place } from './ref-rec.js';

const scaled = (f, k) => { if (k === 1) return f; const m = (a) => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * k; return o; }; return { ...f, xy: m(f.xy), pts: m(f.pts), main: f.main?.map((v) => v * k) || null, box: f.box?.map((v) => v * k) || null, texts: f.texts.map((t) => ({ ...t, x: t.x * k, y: t.y * k, vx: t.vx * k, vy: t.vy * k })) }; };
/** Whether the line i of a lies on lines of the other drawing all along. */
function covered(xy, i, ix, tol, mate) {
  const ax = xy[4 * i], ay = xy[4 * i + 1], dx = xy[4 * i + 2] - ax, dy = xy[4 * i + 3] - ay, L = Math.hypot(dx, dy), steps = Math.min(64, Math.max(2, Math.ceil(L / (tol * 400)))), o = ix.f.xy;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, x = ax + dx * t, y = ay + dy * t; let hit = false;
    ix.hits([x, y], tol, (j) => { if (hit || !mate(i, j)) return; const ex = o[4 * j + 2] - o[4 * j], ey = o[4 * j + 3] - o[4 * j + 1], M = Math.hypot(ex, ey); if (Math.min(L, M) <= 6 * tol || Math.abs(dx * ey - dy * ex) <= L * M * 0.14) hit = true; });   // short pieces of a curve may be cut at other angles
    if (!hit) return false;
  }
  return true;
}
/** What each line is drawn with: its layer, or its color where there are no layers (most PDF). */
const pens = (f) => { const up = f.layers.map((l) => (l.name || '').toUpperCase()), o = new Array(f.n); for (let i = 0; i < f.n; i++) o[i] = up[f.lay[i]] || '\u0000' + f.rgb[i]; return o; };
/** Whether the line j of b may stand for the line i of a: with the same pen, when b draws on it. */
function mates(a, b) {
  const A = pens(a), B = pens(b), drawn = new Set(B); return (i, j) => A[i] === B[j] || !drawn.has(A[i]);
}
/** `twin`: is told every line of b that takes the place of one of a, once. */
function unmatched(a, b, tol, dx = 0, dy = 0, mate = () => true, twin = null) {
  const q = 2 * tol, key = (x, y) => Math.floor(x / q) * 73856093 ^ Math.floor(y / q) * 19349663, map = new Map(), B = b.xy, A = a.xy, next = new Int32Array(b.n).fill(-1);
  for (let j = 0; j < b.n; j++) { const k = key((B[4 * j] + B[4 * j + 2]) / 2, (B[4 * j + 1] + B[4 * j + 3]) / 2), h = map.get(k); if (h !== undefined) next[j] = h; map.set(k, j); }
  const out = new Uint8Array(a.n);
  for (let i = 0; i < a.n; i++) {
    const x1 = A[4 * i] + dx, y1 = A[4 * i + 1] + dy, x2 = A[4 * i + 2] + dx, y2 = A[4 * i + 3] + dy, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, near = (p, r) => Math.abs(p - r) <= tol; let hit = false;
    for (let u = -1; u <= 1 && !hit; u++) for (let v = -1; v <= 1 && !hit; v++) for (let j = map.get(key(mx + u * q, my + v * q)) ?? -1; j >= 0; j = next[j]) {
      const p = B[4 * j], r = B[4 * j + 1], s = B[4 * j + 2], t = B[4 * j + 3];
      if ((near(p, x1) && near(r, y1) && near(s, x2) && near(t, y2)) || (near(p, x2) && near(r, y2) && near(s, x1) && near(t, y1))) { if (!mate(i, j)) continue; hit = true; twin?.(j); break; }
    }
    if (!hit) out[i] = 1;
  }
  return out;
}
const count = (u) => { let n = 0; for (const v of u) n += v; return n; };
/** The one move most lines agree on, when the lines are the same but for it. */
function shiftOf(a, b, tol) {
  const key = (f, i) => { let dx = f.xy[4 * i + 2] - f.xy[4 * i], dy = f.xy[4 * i + 3] - f.xy[4 * i + 1]; if (dx < -tol || (Math.abs(dx) <= tol && dy < 0)) { dx = -dx; dy = -dy; } return Math.round(dx / tol) + ',' + Math.round(dy / tol); };
  const long = (f) => { const v = []; for (let i = 0; i < f.n; i++) { const L = Math.hypot(f.xy[4 * i + 2] - f.xy[4 * i], f.xy[4 * i + 3] - f.xy[4 * i + 1]); if (L > 20 * tol) v.push([L, i]); } return v.sort((p, q) => q[0] - p[0]).slice(0, 3000).map((x) => x[1]); };
  const by = new Map(), votes = new Map(), ls = long(b), mid = (f, i) => [(f.xy[4 * i] + f.xy[4 * i + 2]) / 2, (f.xy[4 * i + 1] + f.xy[4 * i + 3]) / 2];
  for (const j of ls) { const k = key(b, j), l = by.get(k); if (!l) by.set(k, [j]); else if (l.length < 12) l.push(j); }
  let best = null;
  for (const i of long(a)) { const p = mid(a, i), used = new Set(); for (const j of by.get(key(a, i)) || []) { const q = mid(b, j), d = [q[0] - p[0], q[1] - p[1]], k = Math.round(d[0] / tol) + ',' + Math.round(d[1] / tol); if (used.has(k)) continue; used.add(k); const v = votes.get(k) || { n: 0, d }; v.n++; votes.set(k, v); if (!best || v.n > best.n) best = v; } }
  return best && best.n >= 3 && Math.hypot(...best.d) > tol ? best.d : null;
}
export function compareDrawings(was0, now0, { kWas = 1, kNow = 1, tol = 1 } = {}) {
  const was = scaled(was0, kWas), now = scaled(now0, kNow), iw = new RefIndex(was), inn = new RefIndex(now), there = mates(was, now), back = mates(now, was), gone = unmatched(was, now, tol, 0, 0, there), added = unmatched(now, was, tol, 0, 0, back);
  const nw = pens(was), nn = pens(now), lone = unmatched(now, was, tol, 0, 0, (i, j) => nn[i] === nw[j]);
  const moved = unmatched(was, now, tol, 0, 0, (i, j) => gone[i] && lone[j], (j) => { lone[j] = added[j] = 0; }); for (let i = 0; i < was.n; i++) if (gone[i] && !moved[i]) gone[i] = 0;   // only its layer changed
  let shift = null; const g0 = count(gone);
  if (g0 > 0.5 * was.n && was.n > 3) { const d = shiftOf(was, now, tol); if (d && count(unmatched(was, now, tol * 1.5, ...d)) < 0.4 * g0) shift = d.map((v) => v / kNow); }
  for (let i = 0; i < was.n; i++) if (gone[i] && covered(was.xy, i, inn, tol, there)) gone[i] = 0;
  for (let i = 0; i < now.n; i++) if (added[i] && covered(now.xy, i, iw, tol, back)) added[i] = 0;
  const words = wordsOf(was, now, tol), names = (a, b) => a.layers.filter((l) => l.name && !b.layers.some((x) => x.name === l.name)).map((l) => l.name).slice(0, 100);
  const { places, more } = placesOf(was, now, gone, added, words, tol), un = (v) => v / kNow;
  return { gone, added, nGone: count(gone), nAdded: count(added), same: now.n - count(added), words: words.map((w) => ({ ...w, x: un(w.x), y: un(w.y) })), layers: { gone: names(was, now), added: names(now, was) }, shift, places: places.map((p) => ({ ...p, box: p.box.map(un) })), more };
}
function wordsOf(was, now, tol) {
  const say = (t) => t.s.replace(/\s+/g, ' ').trim(), h = (t) => Math.hypot(t.vx, t.vy), left = new Map(), out = [];
  now.texts.forEach((t, i) => { const k = say(t); if (k) { const l = left.get(k); if (l) l.push(i); else left.set(k, [i]); } });
  const used = new Set(), gone = [];
  for (const t of was.texts) { const k = say(t); if (!k) continue; let j = -1; for (const i of left.get(k) || []) { const q = now.texts[i]; if (!used.has(i) && Math.hypot(q.x - t.x, q.y - t.y) <= Math.max(tol, h(t))) { j = i; break; } } if (j >= 0) used.add(j); else gone.push(t); }
  const news = now.texts.map((t, i) => ({ t, i })).filter((x) => !used.has(x.i) && say(x.t));
  for (const t of gone) { let best = null; for (const x of news) if (!x.done) { const d = Math.hypot(x.t.x - t.x, x.t.y - t.y); if (d <= Math.max(tol, 0.6 * h(t)) && (!best || d < best.d)) best = { d, x }; } if (best) { best.x.done = true; out.push({ was: say(t), now: say(best.x.t), x: best.x.t.x, y: best.x.t.y }); } else out.push({ was: say(t), now: null, x: t.x, y: t.y }); }
  for (const x of news) if (!x.done) out.push({ was: null, now: say(x.t), x: x.t.x, y: x.t.y });
  return out;
}
/** What is changed, gathered into places: neighbors on a coarse grid are one. */
function placesOf(was, now, gone, added, words, tol) {
  const B = now.main || was.main; if (!B) return { places: [], more: 0 };
  const c = Math.max((B[2] - B[0]) / 40, (B[3] - B[1]) / 40, 10 * tol), cells = new Map(), key = (i, j) => i + ',' + j;
  const add = (box, what) => { const k = key(Math.floor((box[0] + box[2]) / 2 / c), Math.floor((box[1] + box[3]) / 2 / c)); const p = cells.get(k) || { box: [...box], gone: 0, added: 0, words: 0 }; p.box = [Math.min(p.box[0], box[0]), Math.min(p.box[1], box[1]), Math.max(p.box[2], box[2]), Math.max(p.box[3], box[3])]; p[what]++; cells.set(k, p); };
  const see = (f, mark, what) => { for (let i = 0; i < f.n; i++) if (mark[i]) { const q = f.xy; add([Math.min(q[4 * i], q[4 * i + 2]), Math.min(q[4 * i + 1], q[4 * i + 3]), Math.max(q[4 * i], q[4 * i + 2]), Math.max(q[4 * i + 1], q[4 * i + 3])], what); } };
  see(was, gone, 'gone'); see(now, added, 'added'); for (const w of words) add([w.x, w.y, w.x, w.y], 'words');
  const seen = new Set(), places = [];
  for (const k of cells.keys()) {
    if (seen.has(k)) continue; seen.add(k); const todo = [k], sum = { box: [Infinity, Infinity, -Infinity, -Infinity], gone: 0, added: 0, words: 0 };
    while (todo.length) { const q = todo.pop(), p = cells.get(q), [i, j] = q.split(',').map(Number); sum.box = [Math.min(sum.box[0], p.box[0]), Math.min(sum.box[1], p.box[1]), Math.max(sum.box[2], p.box[2]), Math.max(sum.box[3], p.box[3])]; for (const w of ['gone', 'added', 'words']) sum[w] += p[w]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const n = key(i + u, j + v); if (cells.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } } }
    places.push(sum);
  }
  places.sort((a, b) => b.gone + b.added + b.words - a.gone - a.added - a.words);
  return { places: places.slice(0, 200), more: Math.max(0, places.length - 200) };
}
export function membersOnGone(state, r, was, diff, kWas = r.k, tol = 25) {
  const n = diff.nGone; if (!n) return [];
  const pick = []; for (let i = 0; i < was.n; i++) if (diff.gone[i]) pick.push(i);
  const xy = new Float64Array(4 * n), P = place({ ...r, k: 1 }), f = kWas; pick.forEach((i, j) => { for (let q = 0; q < 4; q++) xy[4 * j + q] = was.xy[4 * i + q] * f; });
  let box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < 4 * n; i += 2) box = [Math.min(box[0], xy[i]), Math.min(box[1], xy[i + 1]), Math.max(box[2], xy[i]), Math.max(box[3], xy[i + 1])];
  const ix = new RefIndex({ n, xy, lay: new Uint16Array(n), layers: [{}], pts: new Float64Array(0), ptLay: [], ptKind: [], main: box }), out = [], Q = place({ ...r, k: 1, bx: r.bx * r.k, by: r.by * r.k });
  for (const m of state.members) {
    const off = (p) => Math.abs((p[0] - r.plane.o[0]) * P.n[0] + (p[1] - r.plane.o[1]) * P.n[1] + (p[2] - r.plane.o[2]) * P.n[2]); if (off(m.start) > 1500 || off(m.end) > 1500) continue;   // on this plane or close to it (a beam lies under its level)
    const a = Q.back(m.start), b = Q.back(m.end), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 100) continue;
    let on = 0; for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) { let hit = false; ix.hits([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], tol, (j) => { const ex = xy[4 * j + 2] - xy[4 * j], ey = xy[4 * j + 3] - xy[4 * j + 1]; if (Math.abs((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) <= L * Math.hypot(ex, ey) * 0.02) hit = true; }); if (hit) on++; }
    if (on >= 3) out.push(m.id);
  }
  return out;
}
