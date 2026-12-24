/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-order.js — in which order a laid sheet is cut, where each cut starts, and where the marks to engrave go. No DOM. Millimeters, degrees.
 *
 *   cutPlan(nest, sheet) → { pieces: [item number in cutting order], cuts: [{ i, k: 'hole' | 'inside' | 'outside', round?: [x, y, d], loop, lead?: [[x, y], [x, y]] }], drill: [{ i, x, y, d }],
 *                            marks: [{ i, text, x, y, a, h }], noLead: how many cuts had no clear place for a lead-in, noMark: [item numbers whose mark had no room], length: mm cut }
 *     Of each piece the holes first, then its openings, its outline last; a piece that lies in an opening of another is cut before any of that other one, whose waste would carry it away.
 *     Outlines run clockwise and openings counter-clockwise: the piece is always to the right of the cut. The lines are the true edges: the machine sets off its own kerf.
 *   bendLines(shape) → where an unfolded plate is bent, or the lines a rolled, conical or twisted one is formed on
 *   markSpot(shape, text, h) → { x, y, a, h } the middle of a clear place for the text on the piece, or null
 */
import { arcOf, inPolygon, loopArea, loopBox, loopLength, reverseLoop } from './plate.js';
import { placed, holeLoop, turnLoop } from './pnest-geo.js';
import { edges, apart } from './pnest-check.js';

/** The bend lines of an unfolded plate, from edge to edge, and the forming lines of a formed one: [[[x, y], [x, y]]] on the shape. */
export function bendLines(shape) {
  const o = shape.b ? edges(shape.o) : []; return [...(shape.f || []), ...(shape.b || []).flatMap((x) => { const ys = o.flatMap((a, i) => { const b = o[(i + 1) % o.length]; return (a[0] <= x) !== (b[0] <= x) ? [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])] : []; }).sort((p, q) => p - q), out = []; for (let k = 0; k + 1 < ys.length; k += 2) out.push([[x, ys[k]], [x, ys[k + 1]]]); return out; })];
}
export const markOf = (s) => s.m + (s.sp ? ' (' + s.sp[0] + '/' + s.sp[1] + ')' : '');
const LETTER = 0.95;   // how wide a letter is of its height, with some room: every machine has its own letters
const SPOTS = new WeakMap();
export function markSpot(shape, text, tall) {
  const key = text + '|' + tall; let by = SPOTS.get(shape); if (!by) SPOTS.set(shape, by = new Map()); if (by.has(key)) return by.get(key);
  const o = edges(shape.o), gone = [...(shape.i || []), ...(shape.h || []).map(holeLoop)].map((l) => ({ p: edges(l), b: loopBox(l) })), b = loopBox(shape.o), W = b.x1 - b.x0, H = b.y1 - b.y0; let found = null;
  for (const h of [tall, tall * 0.8, tall * 0.6, tall * 0.4].filter((v) => v >= 3 || v === tall)) {
    const w = text.length * h * LETTER, pad = 1.5; let best = null;
    for (const a of W >= H ? [0, 90] : [90, 0]) {
      const x2 = (a ? h : w) / 2 + pad, y2 = (a ? w : h) / 2 + pad; if (2 * x2 > W || 2 * y2 > H) continue;
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) {
        const x = b.x0 + x2 + (W - 2 * x2) * i / 14, y = b.y0 + y2 + (H - 2 * y2) * j / 14, d = Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2); if (best && d >= best.d) continue;
        const box = [[x - x2, y - y2], [x + x2, y - y2], [x + x2, y + y2], [x - x2, y + y2]]; if (!inPolygon([x, y], o) || apart(box, o, 0.01) <= 0 || !box.every((p) => inPolygon(p, o))) continue;
        if (gone.some((g) => g.b.x0 < x + x2 && g.b.x1 > x - x2 && g.b.y0 < y + y2 && g.b.y1 > y - y2 && (inPolygon([x, y], g.p) || inPolygon(g.p[0], box) || apart(box, g.p, 0.01) <= 0))) continue; best = { x, y, a, h, d };
      }
      if (best) break;
    }
    if (best) { found = { x: best.x, y: best.y, a: best.a, h: Math.round(best.h * 10) / 10 }; break; }
  }
  by.set(key, found); return found;
}

/** The loop started a part f along edge i. */
function startAt(loop, i, f) {
  if (!f) return [...loop.slice(i), ...loop.slice(0, i)]; const a = loop[i], b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0), p = g ? [g.c[0] + g.r * Math.cos(g.a0 + g.sweep * f), g.c[1] + g.r * Math.sin(g.a0 + g.sweep * f)] : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], k = (q) => (g ? [Math.tan(g.sweep * q / 4)] : []);
  return [[...p, ...k(1 - f)], ...loop.slice(i + 1), ...loop.slice(0, i), [a[0], a[1], ...k(f)]];
}
/** The way to the left of the travel at a part f of edge i: away from the piece. */
function awayAt(loop, i, f) { const a = loop[i], b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0); let d = g ? ((t) => [-Math.sin(t) * Math.sign(g.sweep), Math.cos(t) * Math.sign(g.sweep)])(g.a0 + g.sweep * f) : [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; }

export function cutPlan(nest, sheet) {
  const { set } = nest, items = sheet.items, P = items.map((q) => { const s = placed(nest.shapes[q.k], q); return { s, o: edges(s.o), b: loopBox(s.o), open: s.i.map(edges) }; }), inside = items.map(() => []), top = new Set(items.keys());
  P.forEach((p, i) => P.forEach((q, j) => { if (i !== j && p.b.x0 > q.b.x0 && p.b.x1 < q.b.x1 && p.b.y0 > q.b.y0 && p.b.y1 < q.b.y1 && [...q.open, ...q.s.h.filter((h) => h[2] > 30).map((h) => edges(holeLoop(h)))].some((l) => inPolygon(p.o[0], l))) { inside[j].push(i); top.delete(i); } }));
  // from one end of the sheet to the other, in strips as wide as a hand reaches, up one and down the next
  const strip = Math.max(300, sheet.L / 12), at = (i) => [Math.floor(P[i].b.x0 / strip), P[i].b.y0], sort = (l) => l.sort((a, b) => { const [p, q] = [at(a), at(b)]; return p[0] - q[0] || (p[0] % 2 ? q[1] - p[1] : p[1] - q[1]) || P[a].b.x0 - P[b].b.x0 || a - b; });
  const pieces = [], done = new Set(), go = (i) => { if (done.has(i)) return; done.add(i); for (const j of sort([...inside[i]])) go(j); pieces.push(i); }; for (const i of sort([...top])) go(i); for (const i of items.keys()) go(i);
  const cuts = [], drill = [], marks = [], noMark = []; let noLead = 0, length = 0;
  const rim = edges(sheet.out || [[0, 0], [sheet.L, 0], [sheet.L, sheet.W], [0, sheet.W]]), room = Math.max(set.kerf / 2, 0.5), far = set.kerf / 2 + Math.max(set.kerf, 1), leads = [];
  /** Where a lead-in of the asked length, or half of it, touches nothing: [loop from there, lead]. */
  function lead(i, loop, kind, most = Infinity) {
    const own = kind === 'outside' ? P[i].o : edges(loop), spots = []; loop.forEach((_, k) => { for (const f of [0.5, 0.25, 0.75]) spots.push([k, f]); });
    for (const len of [set.lead, set.lead / 2].map((v) => Math.min(v, most)).filter((v) => v >= 1)) for (const [k, f] of spots.slice(0, 60)) {
      const n = awayAt(loop, k, f), l = startAt(loop, k, f), p = [l[0][0], l[0][1]], q = [p[0] + n[0] * len, p[1] + n[1] * len], near = [p[0] + n[0] * 0.05, p[1] + n[1] * 0.05], line = [near, q], b = [Math.min(p[0], q[0]) - far, Math.max(p[0], q[0]) + far, Math.min(p[1], q[1]) - far, Math.max(p[1], q[1]) + far];
      if (kind === 'outside' ? !inPolygon(q, rim) || apart(line, rim, room) < room || inPolygon(q, own) : !inPolygon(q, own)) continue; if (apart([q, [p[0] + n[0] * len * 0.6, p[1] + n[1] * len * 0.6]], own, len) < Math.min(len * 0.5, room)) continue;
      if ((sheet.open || []).some((o) => inPolygon(q, edges(o)) || apart(line, edges(o), room) < room)) continue;
      if (P.some((r, j) => j !== i && r.b.x0 < b[1] && r.b.x1 > b[0] && r.b.y0 < b[3] && r.b.y1 > b[2] && (inPolygon(q, r.o) && !r.open.some((o) => inPolygon(q, o)) || apart(line, r.o, far) < far || r.open.some((o) => apart(line, o, far) < far)))) continue;
      if (leads.some((o) => apart(line, o, far) < far)) continue; leads.push(line); return { loop: l, lead: [q, p] };
    }
    noLead++; return { loop };
  }
  for (const i of pieces) {
    const { s } = P[i], shape = nest.shapes[items[i].k], put = (k, loop, more = {}) => { length += loopLength(loop); const L = set.lead > 0 ? lead(i, loop, k, more.most) : { loop }; if (L.lead) length += Math.hypot(L.lead[0][0] - L.lead[1][0], L.lead[0][1] - L.lead[1][1]); cuts.push({ i, k, ...(more.round ? { round: more.round } : {}), ...L }); };
    for (const h of s.h) { if (!h[3] && h[2] <= set.drill + 1e-9) { drill.push({ i, x: h[0], y: h[1], d: h[2] }); continue; } put('hole', holeLoop(h), { most: h[2] / 2, ...(h[3] ? {} : { round: h.slice(0, 3) }) }); }
    for (const l of s.i) put('inside', loopArea(l) > 0 ? l : reverseLoop(l)); put('outside', reverseLoop(s.o));
    if (set.text > 0) { const text = markOf(shape), at1 = markSpot(shape, text, set.text); if (!at1) noMark.push(i); else { const [p] = turnLoop([[at1.x, at1.y]], items[i].a || 0, items[i].x, items[i].y); let a = (at1.a + (items[i].a || 0)) % 360; if (a > 90.01 && a <= 270.01) a = (a + 180) % 360; marks.push({ i, text, x: p[0], y: p[1], a, h: at1.h }); } }
  }
  return { pieces, cuts, drill, marks, noLead, noMark, length };
}
