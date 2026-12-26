/* SPDX-License-Identifier: Apache-2.0 */
/**
 * one-flange.js — the heights of a beam's holes from one flange, each group of holes with a row of its own beside it (the word 'one' of sheet-says.js). No DOM. mm.
 * A row counts from the top flange as the sheet shows it (sheetSetup.heights 'bottom': from the other) and ends at its last hole: a rolled shape is not as deep as the tables say, so nothing is
 * measured from the other flange. The depth of the shape stands once, in brackets. A figure that finds no clear place is written in the notes, never left out.
 *
 *   heightsOf(X, G, { holes, edges, n, lean }) → HEIGHTS | null    X: { state, built, marks }, G: the assembly (drawings.js assemblyGeometry); holes: those to give; edges: are the plates' too; n: the scale of the
 *                                                 heights, 1:n. Null: the sheet stays as it was (a column, a brace, a web seen face on, a truss, a round tube, a rolled or a bent piece)
 *                                                 lean: the parts that a view square to them gives from the flange (lean-view.js). A hole of a plate that stands at an angle in plan has its true height in the view of the web
 *                                                 HEIGHTS: { bottom, half, of(v) → from the flange, at(d) → v, name, groups }
 *                                                 group: { kind: 'holes' | 'plate' | 'edge', x0, x1, at: [[x, v, r]], vals: [mm from the flange], marks, conns }
 *   putHeights(S, kit, H, view) → { lost: [group], x0, x1 }    draws the rows in the view of the web. view: { X, Y, n, xa, xb, id, edge: [x, x] where the flange starts and ends, area: { x0, x1 }, free: [boxes not to mind] };
 *                                                 lost: the groups without a clear place; x0, x1: how far the rows go on the paper
 *   clearLevel(H, { X, Y, n, xa, xb, right }) → y      where the sign of the marked end goes, on the paper: at mid depth, or the nearest height that no line of the rows at that end runs through
 *   gaugesOf(G, holes, n, below, on) → HEIGHTS        the holes of the flanges in the view from above or from below, across the beam: a row at each group, from the middle of the shape or from its back; on: which flange they are in, for the notes
 *   flangeSets(G, holes) → { far: Set, own, back, both } | null      a view from above shows the holes of both flanges: far: those drawn dashed (in the lower flange and not in the upper); own, back: the upper's and those of
 *                                                 the lower one alone, each to have rows of its own; both: [{ x, us, all }] the ones in both, one over the other. Null: a shape with one flange
 *   acrossSets(H, holes, more) → [{ vals, at: [[u, v, r]], side }]     the heights to give in a view along the beam: of the plates seen face on there, alike ones once. more: other heights (v)
 *   setsWide(sets)                                the room they take beside a section, paper mm
 *   putAcross(S, kit, H, sets, { U, V, x0, x1, id, both, n, wall }) → [set]     draws them, to the left of x0 or, with `both`, to either side; → those without room before `wall`
 *   heightNotes(H, lost, from, wide, view, flanges) → [text]     the notes on where the heights, and the gauges `wide`, count from in the view of the web, by its name, and the groups in `lost` in words; from: where the sheet's dimensions along the beam start; flanges: flangeSets', with `apart` where the lower flange has a view of its own
 *   inkOf(S, kit) → () → { words, lines }, through(line, box), hit(box, box)     what is on the sheet, does a line run through a box, do two boxes meet: also for hole-names.js
 */
import { dimStyle, dimRec, lenText } from './dim-style.js';
import { spacings } from './dimrows.js';
import { sigOf } from './dim-adjust.js';
import { oneHole } from './plate-locate.js';
import { isBeam } from './plan-says.js';
import { textWidth } from './pdf.js';
import { t } from './i18n.js';

const SAME = 0.6, FAR = 400, THIN = { w: 0.18 }, TICK = { w: 0.35 }, KINDS = new Set(['I', 'C', 'T', 'L', 'LC', 'Z', 'RHS']), MOST = 8;
const uniq = (l) => { const out = []; for (const v of [...l].sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > SAME) out.push(v); return out; };
const span = (l) => [Math.min(...l), Math.max(...l)];
const inTruss = ({ built }, id) => built.forms?.of.get(id)?.kind === 'truss';

/** Holes along the beam in groups that one row can speak for: [{ l, x0, x1 }]; k: which way the row measures, 1 across, 2 up. A group ends where the next hole is far, or where two of their places across are so near that one could be read for the other. */
function groupsAlong(holes, k, n) {
  const cols = [], out = []; for (const h of [...holes].sort((a, b) => a.c[0] - b.c[0])) { const q = cols[cols.length - 1]; if (q && h.c[0] - q.x <= SAME) q.l.push(h); else cols.push({ x: h.c[0], l: [h] }); }
  const at = (l) => uniq(l.map((h) => h.c[k])), near = (a, b) => a.some((v) => b.some((w) => Math.abs(v - w) > SAME && Math.abs(v - w) < Math.max(5, 2 * n)));
  for (const q of cols) { const g = out[out.length - 1]; if (g && q.x - g.x1 <= FAR && !near(at(g.l), at(q.l))) { g.l.push(...q.l); g.x1 = q.x; } else out.push({ x0: q.x, x1: q.x, l: [...q.l] }); }
  return out;
}

/** Does a hole have its true place in a view along the beam? As drawings.js square(). */
const onEnd = (h) => Math.abs(h.a[0]) > (h.part.profile.kind === 'PL' ? 0.9999 : 0.99);
export function heightsOf(X, G, { holes, edges, n, lean = null }) {
  const { main, boxes } = G, p = G.section; if (G.face || !KINDS.has(p.kind) || !isBeam(X, G.asBuilt || main) || main.type !== 'beam' || G.asBuilt?.curve || main.bends || main.shell || inTruss(X, main.member ?? main.id)) return null;
  const bottom = X.state.sheetSetup?.heights === 'bottom', half = p.depth / 2, of = (v) => (bottom ? v + half : half - v), at = (d) => (bottom ? d - half : half - d), groups = [], face = holes.filter((h) => Math.abs(h.a[1]) > 0.99 || (h.part !== main && Math.abs(h.a[2]) < 0.01 && !onEnd(h))), own = face.filter((h) => h.part === main);
  const put = (kind, l, x0, x1, marks = []) => groups.push({ kind, x0, x1, at: l.map((h) => [h.c[0], h.c[2], h.d / 2]), vals: uniq(l.map((h) => of(h.c[2]))), marks, conns: [...new Set(l.map((h) => h.conn).filter(Boolean))] });
  for (const g of groupsAlong(own, 2, n)) put('holes', g.l, g.x0, g.x1);
  // plates seen face on whose holes are not the beam's: each plate's own; too many: the hole or two that place it, the rest are on its drawing
  const shown = new Set(); for (const b of boxes) {
    const all = face.filter((h) => h.part === b.part); if (!all.length) continue; shown.add(b); const l = all.filter((h) => !own.some((o) => Math.hypot(o.c[0] - h.c[0], o.c[2] - h.c[2]) <= SAME)); if (!l.length) continue;
    const few = uniq(l.map((h) => h.c[2])).length > MOST ? oneHole(l, main, boxes, 2) : l, [x0, x1] = span(few.map((h) => h.c[0])), twin = groups.find((q) => q.kind === 'plate' && Math.abs(q.x0 - x0) < SAME && Math.abs(q.x1 - x1) < SAME && String(q.vals.map(Math.round)) === String(uniq(few.map((h) => of(h.c[2]))).map(Math.round)));
    if (twin) { if (!twin.marks.includes(b.mark)) twin.marks.push(b.mark); } else put('plate', few, x0, x1, [b.mark]);
  }
  // the others by their edge on the side the heights count from. Not one that fits between the flanges, lies on one, or stands past it: its place is there to see
  if (edges) for (const b of boxes) {
    if (shown.has(b) || holes.some((h) => h.part === b.part && (onEnd(h) || lean?.has(b.part)))) continue; const [lo, hi] = span(b.pts.map((q) => q[2])), [x0, x1] = span(b.pts.map((q) => q[0])), v = bottom ? lo : hi, d = of(v), tf = p.tf || p.t || 0; if (Math.abs(d) < SAME || Math.abs(d - tf) < 1.1 || lo >= half - SAME || hi <= -half + SAME) continue;
    const twin = groups.find((q) => q.kind === 'edge' && Math.abs(q.x0 - x0) < 30 && Math.abs(q.x1 - x1) < 30 && Math.abs(q.vals[0] - d) < SAME); if (twin) { if (!twin.marks.includes(b.mark)) twin.marks.push(b.mark); continue; }
    groups.push({ kind: 'edge', x0, x1, at: [[x0, v, 0], [x1, v, 0]], vals: [d], marks: [b.mark], conns: b.part.conn ? [b.part.conn] : [] });
  }
  return { bottom, half, of, at, markOf: new Map(boxes.map((b) => [b.part, b.mark])), any: groups.length > 0 || holes.some((h) => Math.abs(h.a[0]) > 0.99), name: t(p.kind === 'I' || p.kind === 'C' || (p.kind === 'T' && !bottom) ? (bottom ? 'sheet.heights.bottom-flange' : 'sheet.heights.top-flange') : bottom ? 'sheet.heights.bottom' : 'sheet.heights.top'), groups };
}

/** The same for the holes of its flanges in a view from above or from below, across the beam: from the middle of the shape, or from the back of one that has its web at an edge. holes: those the view shows. */
export function gaugesOf(G, holes, n, below = false, on = '') {
  const p = G.section, back = ['C', 'L', 'LC', 'RHS'].includes(p.kind), zero = back ? -p.width / 2 : 0, of = (u) => u - zero;
  return { half: p.width / 2, of, at: (d) => zero + d, frame: below ? (u) => -u : (u) => u, back, name: t(p.kind === 'RHS' ? 'sheet.heights.side' : back ? 'sheet.heights.back' : 'sheet.heights.axis'), any: holes.length > 0,
    groups: groupsAlong(holes, 1, n).map((g) => ({ kind: 'flange', on, flange: on ? flangeName(G, on === 'own' ? 1 : -1) : '', x0: g.x0, x1: g.x1, at: g.l.map((h) => [h.c[0], h.c[1], h.d / 2]), vals: uniq(g.l.map((h) => of(h.c[1]))), marks: [], conns: [...new Set(g.l.map((h) => h.conn).filter(Boolean))] })) };
}

const FLANGES = { I: ['top-flange', 'bottom-flange'], C: ['top-flange', 'bottom-flange'], LC: ['top-flange', 'bottom-flange'], Z: ['top-flange', 'bottom-flange'], RHS: ['top-wall', 'bottom-wall'] };
export const flangeName = (G, v) => (FLANGES[G.section.kind] ? t('sheet.heights.' + FLANGES[G.section.kind][v > 0 ? 0 : 1]) : '');
export function flangeSets(G, holes) {
  if (!FLANGES[G.section.kind]) return null; const same = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) <= SAME, alike = (a, b) => same(a, b) && Math.abs(a.d - b.d) < 0.1 && Math.abs((a.run || 0) - (b.run || 0)) < 0.1 && (!a.run || Math.abs(a.along[0] - b.along[0]) < 0.01 || Math.abs(a.along[0] + b.along[0]) < 0.01);
  const flat = holes.filter((h) => Math.abs(h.a[2]) > 0.99), main = flat.filter((h) => h.part === G.main), own = main.filter((h) => h.c[2] > 0), low = main.filter((h) => h.c[2] <= 0), back = low.filter((h) => !own.some((o) => alike(o, h))), pairs = low.filter((h) => !back.includes(h));
  const far = new Set([...back, ...flat.filter((h) => h.part !== G.main && h.c[2] < 0 && back.some((o) => same(o, h)) && !own.some((o) => same(o, h)))]);   // with the plate under it, whose hole is the same one
  const both = uniq(pairs.map((h) => h.c[0])).map((x) => ({ x, us: uniq(pairs.filter((h) => Math.abs(h.c[0] - x) <= SAME).map((h) => h.c[1])), all: main.filter((h) => Math.abs(h.c[0] - x) <= SAME).every((h) => !back.includes(h) && (h.c[2] <= 0 || pairs.some((o) => alike(o, h)))) }));
  return { far, own, back, both, low: flangeName(G, -1) };
}
export function clearLevel(H, { X, Y, n, xa, xb, right }) {
  const mid = Y(0), at = [...H.groups.filter((g) => (right ? X(xb) - X(g.x1) < 14 : X(g.x0) - X(xa) < 14)).flatMap((g) => g.vals), 0].map((v) => Y(H.at(v))), room = H.half / n - 2, clear = (y) => at.every((v) => Math.abs(v - y) > 1.7);
  for (let d = 0; d <= room; d += 0.5) for (const y of d ? [mid + d, mid - d] : [mid]) if (clear(y)) return y; return mid;
}

export const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, ROWS = new WeakMap();
/** What is on the sheet: its words and its lines, as they grow. */
export function inkOf(S, kit) {
  const words = [], lines = []; let k = 0;
  return () => { for (; k < S.items.length; k++) { const it = S.items[k]; if (it.k === 'text') words.push(kit.textBox(it.s, it.x, it.y, it.h, it)); else if (it.k === 'circle') { const [x, y] = it.c, r = it.r, on = (a) => [x + r * Math.cos(a), y + r * Math.sin(a)]; lines.push([[x - r, y], [x + r, y]], [[x, y - r], [x, y + r]]); for (let i = 0; i < 8; i++) lines.push([on((i + 0.5) * Math.PI / 4), on((i + 1.5) * Math.PI / 4)]); } else if (it.k === 'path') it.pts.forEach((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); if (q) lines.push([p, q]); }); } return { words, lines }; };
}
export function through([p, q], b) {
  let s = 0, e = 1; for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) { if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; } const m = (lo - v) / d, n = (hi - v) / d; s = Math.max(s, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); }
  return e > s;
}

/**
 * A row of heights, worked out but not drawn: { pts, texts, boxes, reach } or null where it has no clear place. x: its line; side: where the figures go, −1 left, 1 right; from(k): the paper x where the k-th extension
 * line starts, `zero` that of the flange; chain: the spaces between the holes too, on the other side of the line.
 */
function ladder({ vals, y, x, side, from, zero, chain, rows = [] }, ink, taken, lim) {
  const H = dimStyle().h, all = uniq([0, ...vals]), figs = all.filter((v) => Math.abs(v) > SAME), wide = Math.max(...figs.map((v) => textWidth(lenText(Math.abs(v)), H))), bend = chain ? 3 : 2.4, tx = x + side * (bend + 0.5), reach = tx + side * wide; if (reach < lim.x0 || reach > lim.x1) return null;
  const { words, lines } = ink(), lo = Math.min(x, reach) - 0.6, hi = Math.max(x, reach) + 0.6, top = Math.max(...all.map(y)) + 6, low = Math.min(...all.map(y)) - 6, close = (b) => b.x0 < hi && b.x1 > lo && b.y0 < top && b.y1 > low;
  const W = [...words, ...taken].filter(close), L = lines.filter(([p, q]) => Math.min(p[0], q[0]) < hi && Math.max(p[0], q[0]) > lo && Math.min(p[1], q[1]) < top && Math.max(p[1], q[1]) > low), y0 = Math.min(...all.map(y)), y1 = Math.max(...all.map(y));
  // its own line is not over one that is there, nor over words
  if (L.some(([p, q]) => Math.abs(p[0] - q[0]) < 0.3 && Math.abs(p[0] - x) < 0.9 && Math.min(p[1], q[1]) < y1 - 0.5 && Math.max(p[1], q[1]) > y0 + 0.5) || W.some((b) => b.x0 < x + 0.4 && b.x1 > x - 0.4 && b.y0 < y1 && b.y1 > y0 || b.x0 < x + 0.75 && b.x1 > x - 0.75 && b.y0 < y(0) + 0.75 && b.y1 > y(0) - 0.75)) return null;
  const pts = [], texts = [], boxes = [], order = [...figs].sort((a, b) => y(b) - y(a)); let last = Infinity;
  for (const v of order) {
    const s = lenText(Math.abs(v)), w = textWidth(s, H), yv = y(v), place = (dy) => { const b = yv - 0.36 * H + dy, x0 = side > 0 ? tx : tx - w; return { b, box: { x0: x0 - 0.25, x1: x0 + w + 0.25, y0: b - 0.25, y1: b + 0.72 * H + 0.25 } }; };
    let ok = null; for (let k = 0; k <= (zero === null ? 7 : 12) && !ok; k++) for (const sg of k ? [1, -1] : [1]) { const q = place(sg * k * 0.4); if (q.box.y1 <= last && !W.some((b) => hit(b, q.box)) && !L.some((l) => through(l, q.box))) { ok = q; break; } }
    if (!ok) return null; last = ok.box.y0; boxes.push({ ...ok.box, figure: true }); texts.push([s, tx, ok.b, { align: side > 0 ? 'left' : 'right' }]);
    const ye = ok.b + 0.36 * H; pts.push([v, [[x + side * 1, yv], [x + side * bend, ye]]]);
  }
  for (let i = 0; i < all.length; i++) { const v = all[i], yv = y(v), a = Math.abs(v) > SAME ? from(v) : zero, l = a === null ? null : [[a, yv], [x, yv]]; if (!l) { pts.push([v, []]); continue; } for (const run of open(l, words)) pts.push([v, run]); }
  // a figure's own line runs through no other, and where rows stand side by side none is crossed by the lines of another
  const cuts = (a, b, l) => l.some(([, q]) => q.length && Math.abs(q[0][1] - q[1][1]) < 0.01 && Math.min(q[0][0], q[1][0]) < a + 1.2 && Math.max(q[0][0], q[1][0]) > a - 0.6 && q[0][1] > b[0] - 0.01 && q[0][1] < b[1] + 0.01);
  if (pts.some(([, l]) => l.length && Math.abs(l[0][0] - x) > 0.9 && Math.abs(l[0][0] - x) < 1.1 && [...boxes, ...W].some((b) => through(l, { x0: b.x0 + 0.3, x1: b.x1 - 0.3, y0: b.y0 + 0.3, y1: b.y1 - 0.3 }))) || rows.some((r) => cuts(r.x, [r.y0, r.y1], pts) || cuts(x, [y0, y1], r.pts))) return null;
  // the spaces: each by itself, one figure for several would stand over the lines of the holes between; one that does not fit, or that something runs through, is left out: the heights are there
  const gaps = !chain ? [] : spacings(all, false).map((s) => { const a = y(s.a), b = y(s.b), w = textWidth(s.label, H), m = (a + b) / 2, cx = side > 0 ? x - 0.8 : x + 0.9 + 0.72 * H, box = { x0: cx - 0.72 * H - 0.25, x1: cx + 0.25, y0: m - w / 2 - 0.3, y1: m + w / 2 + 0.3 }; return { a, b, size: s.b - s.a, label: s.label, cx, m, box, ok: Math.abs(a - b) >= w + 2.4 && !words.some((q) => hit(q, box)) && !lines.some((l) => through(l, box)) }; }).filter((q) => q.ok);
  return { x, side, y0, y1, vals: figs, all, pts, texts, boxes, reach, chain, gaps };
}
/** A level line in the pieces that leave the words it would run through clear. */
function open([[a, y], [b]], words) {
  let runs = [[Math.min(a, b), Math.max(a, b)]]; for (const w of words) if (w.y0 < y - 0.01 && w.y1 > y + 0.01) runs = runs.flatMap(([p, q]) => (w.x1 <= p || w.x0 >= q ? [[p, q]] : [[p, w.x0], [w.x1, q]].filter(([m, k]) => k - m > 0.4)));
  return runs.map((q) => (a <= b ? [[q[0], y], [q[1], y]] : [[q[1], y], [q[0], y]]));
}
/** Draws one. at: a height from the flange → the model's, so that the sheet's own tools find what it measures; sig: what tells it from another row alike. */
function draw(S, q, { y, id, from, sig, at, taken }) {
  const H = dimStyle().h, dims = []; S.track.begin(id, 'v', from, 'r' + sigOf(q.all.map(at)) + '@' + sig);
  S.P([[q.x, q.y0], [q.x, q.y1]], THIN); S.C([q.x, y(0)], 0.7, { w: 0.18, fill: null });
  for (const v of q.vals) S.P([[q.x - 0.9, y(v) - 0.9], [q.x + 0.9, y(v) + 0.9]], TICK);
  for (const [, l] of q.pts) if (l.length) S.P(l, THIN);
  for (const [s, x, yy, o] of q.texts) S.T(s, x, yy, H, o);
  for (const g of q.gaps) { const name = S.dimId(); S.P([[q.x, g.a], [q.x, g.b]], { ...THIN, dim: [name], dimRec: dimRec(name, 'v', from, g.size, g.b - g.a) }); S.T(g.label, g.cx, g.m, H, { align: 'center', rot: Math.PI / 2, dim: [name] }); }
  for (const v of q.vals) dims.push({ dir: 'v', value: Math.round(Math.abs(v)), view: id, from: 0 }); S.dims.push(...dims);
  S.track.end();
  const own = [...q.boxes, { x0: q.x - (q.chain && q.side > 0 ? 3.4 : 0.9), x1: q.x + (q.chain && q.side < 0 ? 3.4 : 0.9), y0: q.y0 - 0.9, y1: q.y1 + 0.9 }]; S.taken.push(...own); taken?.push(...own);
}
const styles = () => { const s = dimStyle().style; return s === 'running' ? [false] : [true, false]; };

export function putHeights(S, kit, H, view) {
  const { X, Y, n, xa, xb, id, edge, area, free = [], taken: more = null } = view, ink = inkOf(S, kit), y = (d) => Y(H.at(d)), rows = ROWS.get(S.items) || [], main = (g) => g.kind === 'holes' || g.kind === 'flange'; ROWS.set(S.items, rows);
  const lost = [], taken = () => [...S.taken, ...(more || [])].filter((b) => !free.includes(b)), out = { x0: X(xa), x1: X(xb) }, own = H.groups.filter(main), L = own.find((g) => X(g.x0) - X(xa) < 14), R = [...own].reverse().find((g) => X(xb) - X(g.x1) < 14 && g !== L);
  const rank = { holes: 0, plate: 1, edge: 2 }, order = [L, R, ...own.filter((g) => g !== L && g !== R), ...H.groups.filter((g) => !main(g)).sort((a, b) => rank[a.kind] - rank[b.kind])].filter(Boolean);
  for (const g of order) {
    if (g.vals.some((v) => Math.abs(v) > SAME && Math.abs(v) / n < 1.2)) { lost.push(g); continue; }   // too near the flange to be read at this scale
    const tries = [], a = X(g.x0), b = X(g.x1), r = Math.max(...g.at.map((q) => q[2])) / n + 1.4, ends = g === L ? [-1] : g === R ? [1] : g.kind === 'edge' && a - X(xa) < 6 ? [-1] : g.kind === 'edge' && X(xb) - b < 6 ? [1] : [];
    for (const side of ends) for (const chain of styles()) for (const d of chain ? [7, 8.5, 10] : [3.6, 5, 7, 9, 12]) tries.push({ side, chain, x: side < 0 ? out.x0 - d : out.x1 + d, zero: side < 0 ? Math.min(X(edge[0]), X(xa)) === X(edge[0]) ? X(xa) - 1 : X(edge[0]) - 1 : Math.max(X(edge[1]), X(xb)) === X(edge[1]) ? X(xb) + 1 : X(edge[1]) + 1, end: true });
    for (let k = 0; k <= 12; k += 0.75) for (const side of g.on === 'back' ? [-1, 1] : [1, -1]) tries.push({ side, chain: false, x: side > 0 ? b + r + k : a - r - k, zero: null });
    let q = null, o = null; for (const c of tries) {
      const start = (v) => { const l = g.at.filter((e) => Math.abs(H.of(e[1]) - v) <= SAME), s = c.side; const e = l.reduce((m, w) => (s * w[0] > s * m[0] ? w : m)); return X(e[0]) + s * (e[2] / n + (e[2] ? 1.2 : 0.8)); };
      q = ladder({ vals: g.vals, y, x: c.x, side: c.side, from: start, zero: c.zero, chain: c.chain, rows }, ink, taken(), area); if (q) { o = { c, from: start(g.vals[0]) }; break; }
    }
    if (!q) { lost.push(g); continue; }
    S.track.using(g.conns); draw(S, q, { y, id, from: o.from, at: H.frame ? (d) => H.frame(H.at(d)) : H.at, sig: o.c.end && g === L ? 'L' : o.c.end && g === R ? 'R' : String(Math.round(g.x0 * 2) / 2), taken: more }); S.track.using(null);
    if (o.c.side < 0 && (o.c.end || q.reach < out.x0 + 0.6)) out.x0 = Math.min(out.x0, q.reach, q.x) - 1; else if (o.c.side > 0 && (o.c.end || q.reach > out.x1 - 0.6)) out.x1 = Math.max(out.x1, q.reach, q.x) + 1; rows.push({ x: q.x, y0: q.y0, y1: q.y1, side: q.side, group: g, reach: q.reach, pts: q.pts });
  }
  return { lost, ...out };
}

export function acrossSets(H, holes, more = []) {
  const by = new Map(), of = new Map(); for (const h of holes) (of.get(h.part) || of.set(h.part, []).get(h.part)).push(h);
  for (const l of of.values()) { const vals = uniq(l.map((h) => H.of(h.c[2]))), k = vals.map((v) => Math.round(v * 2)).join(), at = l.map((h) => [h.c[1], h.c[2], h.d / 2]), mark = H.markOf?.get(l[0].part) || '', g = by.get(k); if (g) { g.at.push(...at); g.marks.push(mark); } else by.set(k, { vals, at, marks: [mark] }); }
  const rest = uniq(more.map(H.of)).filter((v) => ![...by.values()].some((g) => g.vals.some((w) => Math.abs(v - w) <= SAME))); if (rest.length) by.set('more', { vals: rest, at: [], marks: [] });
  return [...by.values()].map((g) => ({ ...g, marks: [...new Set(g.marks)], side: Math.sign(g.at.reduce((s, q) => s + q[0], 0)) || -1 }));
}
/** Sets that go on one side made one where every height of the two is the same or far enough from the others to be told apart. */
const joined = (sets, n) => sets.reduce((out, s) => { const q = out.find((o) => o.vals.every((v) => s.vals.every((w) => Math.abs(v - w) <= SAME || Math.abs(v - w) >= Math.max(5, 3.4 * n)))); if (q) { q.vals = uniq([...q.vals, ...s.vals]); q.at.push(...s.at); q.marks = [...new Set([...q.marks, ...s.marks])]; } else out.push({ ...s, vals: [...s.vals], at: [...s.at], marks: [...s.marks] }); return out; }, []);
const wideOf = (s) => Math.max(...s.vals.map((v) => textWidth(lenText(Math.abs(v)), dimStyle().h)));
export const setsWide = (sets) => sets.reduce((w, s) => w + wideOf(s) + (sets.length < 2 ? 11 : 7.6), 0) + 1;
export function putAcross(S, kit, H, sets, { U, V, x0, x1, id, both = false, n, wall = { x0: 11, x1: Infinity }, zero: far = 0 }) {
  const ink = inkOf(S, kit), y = (d) => V(H.at(d)), lost = [], reach = [x0, x1], left = [], right = [];
  for (const s of sets) (both && sets.length > 1 && s.side > 0 ? right : left).push(s); if (!left.length && right.length > 1) left.push(right.shift());
  for (const [i, list] of [joined(left, n), joined(right, n)].entries()) list.forEach((s, k) => {
    const side = i ? 1 : -1; let q = null, start = null;
    for (const chain of list.length < 2 ? styles() : [false]) for (const d of chain ? [7, 8.5] : k ? [2.4, 3.6] : [4, 5.5, 7]) { if (q) break;
      start = (v) => { const l = s.at.filter((e) => Math.abs(H.of(e[1]) - v) <= SAME); if (!l.length) return i ? x1 + 1 : x0 - 1; const e = l.reduce((m, w) => (side * U(w[0]) > side * U(m[0]) ? w : m)); return U(e[0]) + side * (e[2] / n + 1.2); };
      q = ladder({ vals: s.vals, y, x: reach[i] + side * d, side, from: start, zero: i ? U(far) + 1 : U(-far) - 1, chain }, ink, S.taken, wall); }
    if (!q) { lost.push(s); return; }
    draw(S, q, { y, id, from: start(s.vals[0]), at: H.at, sig: 'S' + i + k }); reach[i] = side < 0 ? Math.min(q.reach, q.x) - 0.5 : Math.max(q.reach, q.x) + 0.5;
  });
  return { lost, x0: reach[0], x1: reach[1] };
}

const list = (l) => l.map((v) => lenText(Math.abs(v))).join(', ');
export function heightNotes(H, lost, from, wide = null, view = t('sheet.view.front'), flanges = null) {
  const X = (g) => uniq(g.at.map((q) => q[0])).map((x) => lenText(x - from)).join(', '), out = H.any ? [t('sheet.heights.note', { from: H.name, view })] : []; if (wide) out.push(t(wide.back ? 'sheet.heights.gauges-back' : 'sheet.heights.gauges', { from: wide.name }));
  const across = (l) => l.map((v) => (l.some((w) => w < 0) ? t(v < 0 ? 'sheet.heights.near' : 'sheet.heights.away', { v: lenText(Math.abs(v)) }) : lenText(v))).join(', '), where = (l) => l.map((q) => lenText(q.x - from)).join(', ');
  if (flanges?.far.size) out.push(t('sheet.heights.dashed', { flange: flanges.low }));
  if (flanges && !flanges.apart) { const all = flanges.both.filter((q) => q.all); if (all.length) out.push(t('sheet.heights.both', { at: where(all) })); if (wide) for (const q of flanges.both.filter((e) => !e.all)) out.push(t('sheet.heights.both-some', { at: where([q]), h: across(q.us.map(wide.of)), from: wide.name })); }
  const parted = lost.flatMap((g) => {   // each set of heights with the places that have it: holes in rows that are not alike are not said together
    if (g.kind !== 'holes' && g.kind !== 'flange') return [g]; const by = new Map(); for (const x of uniq(g.at.map((q) => q[0]))) { const at = g.at.filter((q) => Math.abs(q[0] - x) <= SAME), vals = uniq(at.map((q) => (g.kind === 'flange' ? wide : H).of(q[1]))), k = vals.map((v) => Math.round(v * 2)).join(), e = by.get(k); if (e) e.at.push(...at); else by.set(k, { ...g, at, vals }); } return [...by.values()];
  });
  for (const g of parted) out.push(t(g.kind === 'edge' ? 'sheet.heights.edge' : g.kind === 'plate' ? 'sheet.heights.plate' : g.kind === 'across' ? 'sheet.heights.across' : g.kind === 'flange' ? (g.flange ? 'sheet.heights.flange-of' : 'sheet.heights.flange') : 'sheet.heights.holes', { flange: g.flange || '', at: g.kind === 'across' ? '' : g.kind === 'edge' ? lenText(g.x0 - from) : X(g), mark: g.marks?.join(', ') || '', from: g.kind === 'flange' ? wide.name : H.name, h: g.kind === 'flange' ? across(g.vals) : list(g.vals) }) + (g.kind !== 'flange' && g.vals.some((v) => v < 0) ? ' ' + t(H.bottom ? 'sheet.heights.under' : 'sheet.heights.over') : ''));
  return out;
}
