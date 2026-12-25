/* SPDX-License-Identifier: Apache-2.0 */
/**
 * small-part.js — a small part drawn whole in one cell of a sheet with several (part-sheets.js). No DOM. Paper mm, y up.
 *
 *   smallKind(part) → 'plate' | 'angle' | 'other', what sheetSetup.pack.kinds names
 *   special(part) → why a part is never put in a cell: 'bent' | 'rolled' | 'camber' | 'zone' (a protected zone) | 'saddle' | 'corners' (an outline of more than MAX_CORNERS), or null
 *   fitCell(part, info, { w, h }, o) → { n, draw(S, x0, y0) } the largest scale at which everything fits in a cell of that size, and what draws it with the
 *       cell's lower left corner at x0, y0; or { why }: 'room' it is larger than the cell at every scale tried · 'dims' it goes in, but its figures or
 *       symbols would run over each other · 'welds' it has more weld symbols than stay readable
 *       info: { mark, count, asmMark, welds, weld, weldLines, ctx }, as shop.js shopSet gives a part's own drawing, and name: the piece its views are named by
 *       o: { scale?: the scale asked for the sheet, coarsest: the last scale tried (1:n), exact?: only this one }
 *   viewId(kind, part) → the name of a cell's view: 'part' its face or elevation, 'leg' its flange or other leg, 'sect' its section
 *
 * A cell says all that the part's own drawing says (shop.js drawPart): the outline with its copes and cut ends, every hole and slot with the row of
 * dimensions that places it, the sizes, the bevels and countersinks, the weld symbols, the hole list, and in its heading the mark, how many, profile,
 * length, material, assembly and weights. Nothing is left out to make room: a cell is measured before it is drawn, and a part that does not fit has none.
 */
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { endX } from './geom.js';
import { edgeLines, isBent } from './profiles.js';
import { tessellate, radiusOf, outlineArea, outlinePerimeter } from './plate.js';
import { rowH, rowV, twoEnds } from './dimrows.js';
import { dimStyle, offNotes, spread as far, lenText, plateText, sizeText, holeText, weightText, weightUnit, weightCols } from './dim-style.js';
import { netWeight } from './net-weight.js';
import { pastCope, copeIn, copeSloped } from './cope.js';
import { endCutNotes, elevationOutline, slotNotes } from './end-cut.js';
import { slotsOf, slotsSeen, slotLines, slotStations, slotsInSection, notched } from './part-cuts.js';   // slots in tubes
import { carveLook } from './carve-view.js';   // cuts of any shape
import { edgeMarks, coneMarks, coneLines, endBevelRows } from './prep-draw.js';
import { partPreps, partCones, prepText, coneText, prepMark, coneMark } from './prep.js';
import { holeSize, slantNotes, slotDir, slotReach, slotRing, wallOf } from './slot.js';
import { drawMemberWelds } from './member-welds.js';
import { weldSpot, partLook, asmText } from './shop.js';
import { viewId } from './sheet-anchor.js';
export { viewId };

export const CELL_SCALES = [1, 2, 2.5, 5, 10, 15, 20, 25];
export const MAX_CORNERS = 12;
const WELD_SYMBOLS = 8;
const THIN = { w: 0.18 }, EDGE = { w: 0.5, closed: true }, HIDDEN = { w: 0.18, dash: [1.5, 1] }, CENTER = { w: 0.13, dash: [4, 1, 0.6, 1] };
const PAD = 2.5, HEAD = 2.3, PITCH = 3.7;   // a cell's margin; the heading's small lines
const ratio = (n) => '1:' + n;
const fmt1 = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10 + 0));
const gauge = (v) => (dimStyle().units === 'ftin' ? (v / 25.4).toFixed(3) + '"' : String(Math.round(v * 100) / 100 + 0));
const uniq = (vals) => { const s = [...vals].sort((a, b) => a - b), o = []; for (const v of s) if (!o.length || v - o[o.length - 1] > 0.5) o.push(v); return o; };
const HOLES_IN = { plate: 'shopdwg.holes.plate', web: 'shopdwg.holes.web', top: 'shopdwg.holes.top', bottom: 'shopdwg.holes.bottom' };
const HOLES_OF = { RHS: { 'web-1': 'shopdwg.holes.wall-near', web1: 'shopdwg.holes.wall-far' }, T: { web: 'shopdwg.holes.stem', top: 'shopdwg.holes.flange' }, L: { web: 'shopdwg.holes.leg-up', bottom: 'shopdwg.holes.leg-flat' } };

export const smallKind = (part) => (part.profile.kind === 'PL' ? 'plate' : part.profile.kind === 'L' ? 'angle' : 'other');
const corners = (o) => [o.pts, ...(o.inner || [])].reduce((n, l) => n + l.length, 0);
export function special(part) {
  if (part.bends || part.shell) return 'bent';
  if (part.curve || part.rolled) return 'rolled';
  if (part.camber) return 'camber';
  if (part.protect) return 'zone';
  if (part.endCuts?.start?.saddle || part.endCuts?.end?.saddle || part.endCuts?.start?.wrap || part.endCuts?.end?.wrap) return 'saddle';
  return part.outline && corners(part.outline) > MAX_CORNERS ? 'corners' : null;
}
/** A cell's views have the name of the piece its record names. */
const nameOf = (kind, part, info) => viewId(kind, info.name ? { id: info.name } : part);

// ---- measuring what was drawn ----
/** The letters of a text, without the room around them. */
function letters(it) {
  const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0, c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0);
  const p = [[dx, 0], [dx + w, 0], [dx + w, 0.72 * it.h], [dx, 0.72 * it.h]].map(([u, v]) => [it.x + u * c - v * s, it.y + u * s + v * c]);
  return hull(p);
}
const hull = (p) => p.reduce((b, [x, y]) => ({ x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
const boxOf = (it) => (it.k === 'text' ? letters(it) : it.k === 'circle' ? hull([[it.c[0] - it.r, it.c[1] - it.r], [it.c[0] + it.r, it.c[1] + it.r]]) : hull(it.pts));
const around = (boxes) => hull(boxes.flatMap((b) => [[b.x0, b.y0], [b.x1, b.y1]]));
const meet = (a, b, by = 0.15) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > by && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > by;
/** Does the segment p–q go through the box? */
function through(p, q, b) {
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; }
    const m = (lo - v) / d, n = (hi - v) / d;
    t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
  }
  return t1 > t0;
}
/** Is every text of these items to be read? None over another, none under a line of a weld symbol that is not its own, no dimension's under a hole, no other's under a dimension's line. */
function readable(items) {
  const texts = items.filter((it) => it.k === 'text' && it.s.trim()).map((it) => ({ it, b: letters(it) }));
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (meet(texts[i].b, texts[j].b)) return false;
  for (const it of items) {
    if (it.k === 'path' && it.mk?.startsWith('weld|')) { for (const { it: s, b } of texts) if (s.mk !== it.mk && it.pts.some((p, i) => i && through(it.pts[i - 1], p, b))) return false; }
    else if (it.k === 'path' && it.dim) { for (const { it: s, b } of texts) if (!s.dim && it.pts.some((p, i) => i && through(it.pts[i - 1], p, b))) return false; }
    else if (it.k === 'circle' && !it.mk) { const b = boxOf(it); if (texts.some((q) => q.it.dim && meet(q.b, b))) return false; }
  }
  return true;
}

// ---- drawing ----
/** A hole seen face on, at scale s about its middle; returns its half width and height. */
function hole(S, c, h, s, st) {
  const r = Math.max(0.6, h.d / 2 * s);
  if (!h.slot) { S.C(c, r, { ...st, fill: null, hole: { d: h.d } }); return [r, r]; }
  const d = slotDir(h), half = h.slot.run / 2 * s;
  S.P(slotRing(c, r, half, d), { ...st, closed: true, hole: { d: h.d, run: h.slot.run, e: d } });
  return [r + half * Math.abs(d[0]), r + half * Math.abs(d[1])];
}
const conns = (part, hs, at) => (part.conn ? [part.conn] : hs.map((h) => (at ? [h[at], h.conn] : h.conn)));
/** What S draws from item `i` on, as one box. */
const since = (S, i) => around(S.items.slice(i).map(boxOf));

/** The face of a plate, or the elevation of a member, its lower left corner at x0, y0, with its dimensions and weld symbols. Returns how many welds are not drawn. */
function face(S, part, info, n, x0, y0) {
  const p = part.profile, L = part.length, flat = p.kind === 'PL', H = flat ? p.b : p.depth, h2 = H / 2, s = 1 / n, V = nameOf('part', part, info), o = part.outline, i0 = S.items.length;
  const ex = (x) => x0 + x * s, ey = (y) => y0 + (y + h2) * s, DS = dimStyle(), box = [ex(0), ey(-h2), ex(L), ey(h2)];
  const wall = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' ? p.tf : p.t;
  const holes = part.holes.filter((h) => (flat ? h.face === 'plate' : h.face === 'web')), across = flat ? [] : part.holes.filter((h) => h.face === 'top' || h.face === 'bottom');
  S.track.frame(V, ex, ey, box);
  S.view(V, ex, ey, box, partLook(part, flat ? 'u' : 'v'));
  S.toView(V); S.track.using(part.conn ? [part.conn] : null);
  const copes = part.cuts.filter((c) => c.kind === 'cope'), cope = (end, sd) => copes.find((c) => c.end === end && c.side === sd);
  const out = o ? null : elevationOutline(part, H, flat), carve = flat ? null : carveLook(part, 'front');
  if (o) for (const l of [o.pts, ...(o.inner || [])]) S.P(tessellate(l, 3).map(([x, y]) => [ex(x), ey(y)]), EDGE);
  else if (carve) for (const q of carve) S.P(q.pts.map(([x, y]) => [ex(x), ey(y)]), q.hidden ? HIDDEN : { w: 0.4 });
  else S.P(tessellate(out.loop).map(([x, y]) => [ex(x), ey(y)]), EDGE);
  if (!flat) { if (!carve) {
    const look = p.kind === 'RHS' || p.kind === 'CHS' ? HIDDEN : { w: 0.3 };   // a tube's walls are behind its face
    for (const [sd, y, own] of p.kind === 'T' || isBent(p) ? edgeLines(p, 'front').map((l) => [l.side, l.at, l.hidden ? HIDDEN : { w: 0.3 }]) : [['top', h2 - wall], ['bottom', -h2 + wall]]) {
      if (p.kind === 'L' && sd === 'top') continue;   // an angle's leg along v is the face itself
      const a = pastCope(cope('start', sd), L, out.x0(y), wall + 1e-9), b = pastCope(cope('end', sd), L, out.x1(y), wall + 1e-9);
      if (b > a) S.P([[ex(a), ey(y)], [ex(b), ey(y)]], own || look);
    }
  } } else for (const end of ['start', 'end']) {   // an end beveled through the thickness: the edge of the face that is cut back
    const c = part.endCuts?.[end]; if (!c || Math.abs(c.kv) * p.t < 0.5) continue;
    const v = (end === 'start') === c.kv > 0 ? p.t / 2 : -p.t / 2;
    S.P([-h2, h2].map((u) => [ex(endX(part, end, u, v)), ey(u)]), v > 0 ? { w: 0.3 } : HIDDEN);
  }
  for (const h of holes) {
    const c = [ex(h.x), ey(h.y)], [a, b] = hole(S, c, h, s, h.wall === 1 ? HIDDEN : { w: 0.3 });
    S.P([[c[0] - a - 1, c[1]], [c[0] + a + 1, c[1]]], CENTER);
    if (flat) S.P([[c[0], c[1] - b - 1], [c[0], c[1] + b + 1]], CENTER);
  }
  if (flat) { coneMarks({ part, mark: info.mark, ex, ey, rs: s, C: (c, r, st) => S.C(c, r, { ...st, fill: null }), T: S.T }); edgeMarks({ part, mark: info.mark, ex, ey, T: S.T, P: S.P }); }
  for (const h of across) {
    const up = h.face === 'top' ? 1 : -1, yA = up * h2, yB = up * (h2 - wall);
    for (const dx of [-h.d / 2 - slotReach(h), h.d / 2 + slotReach(h)]) S.P([[ex(h.x + dx), ey(yA)], [ex(h.x + dx), ey(yB)]], HIDDEN);
    S.P([[ex(h.x), ey(yA) + up * 1.5], [ex(h.x), ey(yB) - up * 1.5]], CENTER);
  }
  const slotted = !flat && slotsOf(part).length > 0;   // slots in a tube (part-cuts.js)
  if (slotted && !carve) for (const q of slotLines(part, 'front')) S.P(q.pts.map(([x, yy]) => [ex(x), ey(yy)]), q.hidden ? HIDDEN : { w: 0.35 });
  if (o) numbered(S, o, ex, ey);
  // a cope's size over or under it, kept inside the ends so that no extension line runs through it
  copes.forEach((c, i) => {
    const say = t(c.r > 0 ? 'shopdwg.cope-r' : 'shopdwg.cope', { length: lenText(c.length), depth: copeSloped(c) ? t('cope.depths', { end: lenText(c.depth), corner: lenText(copeIn(c)) }) : lenText(c.depth), r: lenText(c.r || 0) }), first = c.end === 'start';
    S.T(say, first ? ex(0) + 1 : ex(L) - 1, c.side === 'top' ? ey(h2) + 2.4 + i * 3 : ey(-h2) - 3.8 - i * 3, 2.2, { align: first ? 'left' : 'right' });
  });
  // the places along: the holes seen here and the corners of an outline, then the overall; up the right side the heights
  const pts = o && DS.edges ? [o.pts, ...(o.inner || [])].flat() : [], seen = DS.holes ? holes : [], own = part.conn ? [part.conn] : null;
  const upLow = flat ? twoEnds(seen, 'y', 'x', H, uniq) : null, ends = flat ? twoEnds(seen, 'x', 'y', L, uniq) : null;
  const xs = uniq([0, ...pts.map((q) => q[0]), ...(upLow ? upLow[0] : seen.map((h) => h.x)), ...(slotted && DS.holes ? slotStations(part, 'front') : []), L]), low0 = Math.min(ey(-h2), since(S, i0).y0);
  S.track.using(conns(part, seen, 'x'));
  let y = Math.min(ey(-h2) - far(8), low0 - far(4.2));
  if (xs.length > 2) y = rowH(S.row('h', V), { vals: xs, at: ex, line: y, from: ey(-h2) - 1, ord: o ? 'always' : 'need', lo: ex(0) - 8, hi: ex(L) + 8 }) - far(3.5);
  S.track.using(own);
  if (upLow) rowH(S.row('h', V), { vals: uniq([0, ...pts.map((q) => q[0]), ...upLow[1], L]), at: ex, line: ey(h2) + far(8), from: ey(h2) + 1, ord: 'never', lo: ex(0) - 8, hi: ex(L) + 8 });
  if (ends && DS.heights) rowV(S.row('v', V), { vals: uniq([-h2, ...pts.map((q) => q[1]), ...ends[0], h2]), at: ey, line: ex(0) - far(8), from: ex(0) - 1, ord: 'never', lo: ey(-h2) - 6, hi: ey(h2) + 6 });
  if (part.endCuts && !o) y = Math.min(y, low0 - far(13));
  if (DS.overall) S.dimH(ex(0), ex(L), y, xs.length > 2 ? y + far(3.5) - 0.5 : ey(-h2) - 1, L, V);
  const ys = DS.heights ? uniq([-h2, ...pts.map((q) => q[1]), ...(ends ? ends[1] : seen.map((h) => h.y)), ...(slotted && DS.holes ? slotsSeen(part, 'front').flatMap((q) => [q.y0, q.y1]) : []), h2]) : [-h2, h2];
  let x = ex(L) + far(ys.length > 2 ? 10 : 7), from = ex(L) + 1;
  if (ys.length > 2) { S.track.using(conns(part, seen, 'y')); from = rowV(S.row('v', V), { vals: ys, at: ey, line: x, from, ord: o ? 'always' : 'need', lo: ey(-h2) - 6, hi: ey(h2) + 6 }) + 0.5; x = from + far(4.5); S.track.using(own); }
  if (DS.overall) S.dimV(ey(-h2), ey(h2), x, from, H, V);
  // an end cut at an angle: how far its corners are from the part's end, over and under the view
  if (!o) for (const [end, at] of [['start', out.x0], ['end', out.x1]]) if (part.endCuts?.[end]) for (const v of [h2, -h2]) {
    const e = end === 'start' ? 0 : L, off = Math.abs(at(v) - e); if (off < 0.5) continue;
    S.dimH(Math.min(ex(e), ex(at(v))), Math.max(ex(e), ex(at(v))), v > 0 ? ey(h2) + 5 : ey(-h2) - 4.5, v > 0 ? ey(h2) + 1 : ey(-h2) - 1, off, V, end === 'start' ? -1 : 1);
  }
  S.track.using(null);
  const left = flat ? plateWelds(S, part, info, ex, ey, i0) : 0;
  S.toView(null);
  const top = since(S, i0).y1;
  S.inView(V, () => S.T(t(flat ? 'shopdwg.view.plate' : 'shopdwg.view.elevation') + ' ' + ratio(n), x0, top + 2.2, 2.4, { bold: true }));
  return { left, ex, ey };
}
/** The corners of an outline by their number in the point table, just outside each. */
function numbered(S, o, ex, ey) {
  let no = 0;
  [o.pts, ...(o.inner || [])].forEach((l, li) => l.forEach((p, i) => {
    const prev = l[(i + l.length - 1) % l.length], next = l[(i + 1) % l.length], u = (q) => { const d = [p[0] - q[0], p[1] - q[1]], m = Math.hypot(...d) || 1; return [d[0] / m, d[1] / m]; };
    const a = u(prev), b = u(next); let d = [a[0] + b[0], a[1] + b[1]]; const m = Math.hypot(...d); d = m > 1e-6 ? [d[0] / m, d[1] / m] : [0, 1];
    const sg = ((p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]) > 0 ? 1 : -1) * (li ? -1 : 1);
    S.T(String(++no), ex(p[0]) + sg * d[0] * 3, ey(p[1]) + sg * d[1] * 3 - 0.8, 2, { align: 'center', bold: true });
  }));
}
/** The welds of a plate as shop.js weldMarks draws them, clear of the dimensions; how many are too many. */
function plateWelds(sheet, part, info, ex, ey, i0) {
  const kit = info.ctx.kit, S = { ...sheet, taken: sheet.items.slice(i0).filter((it) => it.dim || it.k === 'text').map(boxOf) }, seen = new Set();
  const lines = sheet.items.slice(i0).filter((it) => it.k === 'path' && !it.dim && it.w >= 0.3), clear = (b) => !S.taken.some((q) => meet(q, b, 0));
  /** Off the plate's edges as well, where there is such a place. */
  const free = (b) => clear(b) && !lines.some((it) => it.pts.some((p, i) => (i || it.closed) && through(it.pts.at(i - 1), p, b)));
  /** Off its holes too: the circle of a weld all around beside a hole reads as one more hole. */
  const holes = sheet.items.slice(i0).filter((it) => !it.dim && !it.mk && (it.k === 'circle' || (it.k === 'path' && it.closed && it.w === 0.3 || it.dash === HIDDEN.dash && it.closed))).map(boxOf), open = (b) => free(b) && !holes.some((q) => meet(q, b, 0));
  let left = 0;
  for (const { w, other, mark } of info.welds || []) {
    const at = other && weldSpot(part, other, w), key = at && [Math.round(at.x), Math.round(at.y), w.kind, w.size, ...(w.hand ? [w.hand] : [])].join();
    if (!at || seen.has(key)) continue;
    if (seen.size >= WELD_SYMBOLS) { left++; continue; }
    seen.add(key);
    const tip = [ex(at.x), ey(at.y)];
    const look = { ...kit.weldLook(w), tail: mark || '', dir: at.x > part.length / 2 ? 1 : -1 };
    /** Tried on a sheet of its own: is there a place, and does the arrow get there without passing through a hole, as if it were about that one? */
    const fits = (test, reach, dir = look.dir, past = false) => {
      let found = false;
      const T = kit.sheetBuilder();
      kit.drawWeldSymbol({ ...T, taken: [...S.taken], open: (b) => { const ok = test(b); found ||= ok; return ok; } }, tip, w.size, { ...look, reach, dir });
      const line = T.items[0].pts;
      return found && (past || !holes.some((q) => line.some((p, i) => i && through(line[i - 1], p, { x0: q.x0 - 0.4, x1: q.x1 + 0.4, y0: q.y0 - 0.4, y1: q.y1 + 0.4 }))));
    };
    const tries = [[open, 6], [open, 12], [open, 18], [open, 25], [open, 32], [free, 6]], short = tries.find((q) => fits(...q));
    const [test, reach, dir = look.dir] = short || [18, 25, 32, 40].flatMap((r) => [[open, r], [open, r, -look.dir], [free, r], [free, r, -look.dir]]).find((q) => fits(...q)) || tries.find((q) => fits(q[0], q[1], look.dir, true)) || [clear, 6];
    look.dir = dir;
    S.open = test; look.reach = reach;
    S.mark('weld', kit.weldId(w), tip, () => kit.drawWeldSymbol(S, tip, w.size, look));
  }
  return left;
}

const hasLeg = (part) => part.profile.kind !== 'PL' && (part.holes.some((h) => h.face === 'top' || h.face === 'bottom') || slotsSeen(part, 'top').length > 0 || ['start', 'end'].some((e) => Math.abs(part.endCuts?.[e]?.ku || 0) > 1e-3));
/** The flange from above, or an angle's other leg, under the elevation: its middle where yTop leaves room for its title and its upper dimensions. */
function leg(S, part, info, n, x0, yTop) {
  const p = part.profile, L = part.length, h2 = p.depth / 2, bf = p.width, b2 = bf / 2, s = 1 / n, V = nameOf('leg', part, info), DS = dimStyle(), own = part.conn ? [part.conn] : null;
  const wall = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' ? p.tf : p.t, holes = part.holes.filter((h) => h.face === 'top' || h.face === 'bottom'), slant = ['start', 'end'].some((e) => Math.abs(part.endCuts?.[e]?.ku || 0) > 1e-3);
  const y0 = yTop - (slant ? 11 : Math.max(5, far(5))) - bf * s, ex = (x) => x0 + x * s, fy = (u) => y0 + (u + b2) * s, box = [ex(0), fy(-b2), ex(L), fy(b2)];
  const cope = (end) => part.cuts.find((c) => c.kind === 'cope' && c.end === end && c.side === 'top');
  S.track.frame(V, ex, fy, box); S.view(V, ex, fy, box, partLook(part, 'u')); S.toView(V); S.track.using(own);
  S.T(t(p.kind === 'L' ? 'shopdwg.view.leg-flat' : p.kind === 'T' ? 'shopdwg.view.tee-flange' : 'shopdwg.view.top-flange', { scale: ratio(n) }), x0, yTop - 2.6, 2.2, { bold: true });
  const e0 = (u) => pastCope(cope('start'), L, endX(part, 'start', u, h2), wall + 1e-9), e1 = (u) => pastCope(cope('end'), L, endX(part, 'end', u, h2), wall + 1e-9);
  const plan = [[e0(-b2), -b2], [e1(-b2), -b2], [e1(b2), b2], [e0(b2), b2]], slots = slotsSeen(part, 'top');
  const carve = carveLook(part, 'top');
  if (carve) for (const q of carve) S.P(q.pts.map(([x, u]) => [ex(x), fy(u)]), q.hidden ? HIDDEN : { w: 0.4 });
  else S.P((slots.length ? notched(part, 'top', plan) : plan).map(([x, u]) => [ex(x), fy(u)]), EDGE);
  if (!carve && slotsOf(part).length) for (const q of slotLines(part, 'top')) S.P(q.pts.map(([x, u]) => [ex(x), fy(u)]), q.hidden ? HIDDEN : { w: 0.35 });
  if (slant) for (const u of [b2, -b2]) for (const [q, x, sd] of [[e0(u), 0, -1], [e1(u), L, 1]]) if (Math.abs(q - x) > 0.5) S.dimH(Math.min(ex(q), ex(x)), Math.max(ex(q), ex(x)), u > 0 ? fy(u) + 3 : fy(u) - 4.5, u > 0 ? fy(u) + 0.5 : fy(u) - 1, Math.abs(q - x), V, sd);
  S.P([[ex(0) - 3, fy(0)], [ex(L) + 3, fy(0)]], CENTER);
  if (!carve) for (const l of edgeLines(p, 'top')) S.P([[ex(e0(l.at)), fy(l.at)], [ex(e1(l.at)), fy(l.at)]], l.hidden ? HIDDEN : { w: 0.3 });
  for (const h of holes) hole(S, [ex(h.x), fy(h.y)], h, s, h.face === 'top' || p.kind === 'L' ? { w: 0.3 } : HIDDEN);
  const seen = DS.holes ? holes : [], us = DS.heights ? uniq([...seen.map((h) => h.y), ...(DS.holes ? slots.flatMap((q) => [q.y0, q.y1]) : [])]) : [];
  S.track.using(conns(part, seen, 'y'));
  if (us.length || DS.overall) rowV(S.row('v', V), { vals: us.length ? uniq([-b2, ...us, b2]) : [-b2, b2], at: fy, line: ex(L) + far(8), from: ex(L) + 1, ord: 'need', lo: fy(-b2) - 6, hi: fy(b2) + 6 });
  S.track.using(conns(part, seen, 'x'));
  const along = (f) => uniq([0, ...seen.filter((h) => h.face === f).map((h) => h.x), ...(DS.holes ? slots.filter((q) => q.both || q.near === (f === 'top')).flatMap((q) => (q.open === 'start' ? [q.x1] : q.open === 'end' ? [q.x0] : [q.x0, q.x1])) : []), L]), a = along('top'), b = along('bottom'), same = a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 0.5);
  let under = fy(-b2) - (slant ? far(5) : 0);
  for (const [name, vals] of same ? [['both', a]] : [['top', a], ['bottom', b]]) {
    if (vals.length < 3) continue;
    const line = under - far(7), from = under === fy(-b2) ? under - 1 : line + 1.5;
    under = rowH(S.row('h', V), { vals, at: ex, line, from, ord: 'need', lo: ex(0) - 8, hi: ex(L) + 8 });
    if (!same && p.kind !== 'L') S.T(t('shopdwg.row.' + name), ex(0) - 3, line - 3, 1.9, { align: 'right' });
  }
  S.track.using(null); S.toView(null);
  return fy;
}

/** A member's section with its sizes, no more than 24 mm on the paper; its top at yTop and its left at x0. */
function section(S, part, info, x0, yTop) {
  const p = part.profile, W = p.width, D = p.depth, n = CELL_SCALES.concat([30, 40, 50]).find((q) => Math.max(W, D) / q <= 24) || 100, s = 1 / n, V = nameOf('sect', part, info);
  const wall = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' ? p.tf : p.t, CX = x0 + 8 + W / 2 * s, CY = yTop - 5 - D / 2 * s, web = part.holes.filter((h) => h.face === 'web');
  S.toView(V, n);
  S.T(t('shopdwg.view.section', { scale: ratio(n) }), x0, yTop - 2.2, 2.2, { bold: true });
  for (const loop of p.loops) S.P(loop.map(([u, v]) => [CX + u * s, CY + v * s]), EDGE);
  if (slotsOf(part).length) for (const loop of slotsInSection(part)) S.P(loop.map(([u, v]) => [CX + u * s, CY + v * s]), { ...HIDDEN, closed: true });
  const wu = p.kind === 'C' || p.kind === 'LC' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0, wh = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' || isBent(p) ? p.tw / 2 : p.kind === 'L' ? p.t / 2 : W / 2;
  for (const y of uniq(web.map((h) => h.y))) {
    const at = web.filter((h) => Math.abs(h.y - y) < 0.5), one = at.every((h) => h.wall === at[0].wall) ? wallOf(p, at[0]) : null, u0 = one ? one.u : wu, half = one ? one.t / 2 : wh;
    S.P([[CX + (u0 - half) * s - 3, CY + y * s], [CX + (u0 + half) * s + 3, CY + y * s]], CENTER);
  }
  for (const h of part.holes) if (h.face === 'top' || h.face === 'bottom') { const v = h.face === 'top' ? D / 2 : -D / 2, g = Math.sign(v); S.P([[CX + h.y * s, CY + v * s + 2 * g], [CX + h.y * s, CY + (v - g * wall) * s - 2 * g]], CENTER); }
  S.dimH(CX - W / 2 * s, CX + W / 2 * s, CY - D / 2 * s - 6, CY - D / 2 * s - 1, W, V, 1);
  S.dimV(CY - D / 2 * s, CY + D / 2 * s, CX - W / 2 * s - 5, CX - W / 2 * s - 1, D, V, 1);
  const says = [];
  if (p.kind === 'L' || p.kind === 'RHS' || p.kind === 'CHS') says.push('t = ' + fmt1(p.t));
  if (p.kind === 'T') says.push('tw = ' + fmt1(p.tw) + '   tf = ' + fmt1(p.tf));   // i18n-ignore (symbols)
  if (isBent(p)) {
    says.push('t = ' + gauge(p.t) + '   R = ' + gauge(p.ri));   // i18n-ignore (symbols)
    if (p.kind === 'Z') says.push(t('shopdwg.z-flange', { bf: fmt1(p.bf) }));
    if (p.c > 0) says.push(t('shopdwg.lip', { c: fmt1(p.c), a: String(Math.round((p.kind === 'Z' ? p.lipA ?? 90 : 90) * 10) / 10) }));
  }
  says.forEach((q, i) => S.T(q, x0, CY - D / 2 * s - 11.5 - 3.5 * i, 2.2));
  S.toView(null);
}

/** The corners of an outline: number, X, Y and the radius of the edge that follows, from the lower left corner of its box as in the NC and DXF files. */
function points(S, part, x0, yTop) {
  const o = part.outline, w = part.profile.b, col = dimStyle().units === 'ftin' ? [7, 17, 17, 15] : [7, 13, 13, 12], at = (i) => x0 + col.slice(0, i).reduce((a, q) => a + q, 0);
  let y = yTop - 2.2;
  S.T(t('shopdwg.points'), x0, y, 2.4, { bold: true });
  y -= 3.8;
  const round = [o.pts, ...(o.inner || [])].some((l) => l.some((p) => p[2])), head = [t('shopdwg.points.no'), 'X', 'Y', ...(round ? [t('shopdwg.points.r')] : [])];
  head.forEach((q, i) => S.T(q, at(i), y, 2, { bold: true }));
  S.P([[x0, y - 1], [at(head.length), y - 1]], THIN);
  let no = 0;
  for (const l of [o.pts, ...(o.inner || [])]) l.forEach((p, i) => {
    const r = p[2] ? radiusOf(p, l[(i + 1) % l.length], p[2]) : 0;
    y -= 3.3; [String(++no), fmt1(p[0]), fmt1(p[1] + w / 2), r ? fmt1(r) : ''].forEach((q, k) => q && S.T(q, at(k), y, 2));
  });
}

/** Everything the views do not say, in lines no wider than w: [{ s, h, bold }]. */
function notes(part, info, w) {
  const p = part.profile, flat = p.kind === 'PL', groups = new Map(), out = [], say = (s, h = 2.2, bold = false) => { for (const q of fold(s, w, h, bold)) out.push({ s: q, h, bold }); };
  for (const h of part.holes) { const k = (flat ? 'plate' : h.face === 'web' ? 'web' + (h.wall || '') : h.face) + '|' + holeSize(h, holeText); groups.set(k, (groups.get(k) || 0) + 1); }
  if (!groups.size) say(t('shopdwg.holes') + ': ' + t('shopdwg.holes.none'));
  for (const [k, n] of groups) { const [where, d] = k.split('|'), at = HOLES_OF[p.kind]?.[where] || HOLES_IN[where]; say(at ? t(at, { n, d }) : n + ' x Ø' + d + ' ' + where); }
  for (const q of slantNotes(part, holeText)) say(q);
  for (const q of coneLines(part)) say(q);
  for (const g of partPreps(part)) say(t('shopdwg.prep.row', { mark: prepMark(info.mark, g.n), edge: g.edge + 1, len: fmt1(g.len), text: prepText(g) }));
  for (const h of partCones(part)) say(t('shopdwg.cone.row', { mark: coneMark(info.mark, h.n), text: coneText(h.d, h.cone) }));
  for (const q of [...endBevelRows(part), ...endCutNotes(part), ...slotNotes(part)]) say(q);
  if (info.weld) say(t('shopdwg.weld', { weld: info.weld }));
  for (const q of info.weldLines || []) say(q);
  for (const q of offNotes(part.holes.length > 0)) say(t(q));
  if (part.outline) {
    if (!dimStyle().holes) for (const h of part.holes) say(t('shopdwg.hole.at', { d: holeSize(h, fmt1), x: fmt1(h.x), y: fmt1(h.y + p.b / 2) }));   // no row says where they are
    say(t('shopdwg.area', { area: (outlineArea(part.outline) / 1e6).toFixed(4), cut: lenText(outlinePerimeter(part.outline)) }));
    say(t('shopdwg.origin'));
  }
  return out;
}
const fold = (text, w, h, bold) => { const out = []; for (const q of text.trim().split(/ +/)) { const l = out[out.length - 1]; if (l !== undefined && textWidth(l + ' ' + q, h, bold) <= w) out[out.length - 1] = l + ' ' + q; else out.push(q); } return out; };
/** The heading's lines under the mark: whole statements, as many on a line as go. */
function heading(part, info, w) {
  const c = weightCols(), kg = (v) => weightText(v) + ' ' + weightUnit(), net = c.net ? netWeight(part) : 0, n = info.count || 1, mass = (k) => (!c.net ? kg(part.weight * k) : t(c.gross ? 'wt.both' : 'wt.net', { gross: kg(part.weight * k), net: kg(net * k) }));
  const flat = part.profile.kind === 'PL';
  const says = [plateText(part.profileName) + ' x ' + lenText(part.length), ...(flat ? ['t = ' + (part.tells ? sizeText : fmt1)(part.profile.t)] : []), part.material, ...(info.asmMark ? [t('shopdwg.tb.assembly') + ' ' + asmText(info.asmMark, w - textWidth(t('shopdwg.tb.assembly') + ' ', HEAD), HEAD)] : []), t('shopdwg.tb.weight-each') + ' ' + mass(1), ...(n > 1 ? [t('shopdwg.tb.total') + ' ' + mass(n)] : [])], out = [];
  for (const q of says.flatMap((s) => fold(s, w, HEAD))) { const l = out[out.length - 1]; if (l !== undefined && textWidth(l + '    ' + q, HEAD) <= w) out[out.length - 1] = l + '    ' + q; else out.push(q); }
  return out;
}

const WAYS = ['under', 'beside', 'tail'];   // where what goes with the views stands: section to their right and notes under · all to their right · all under them
/** Draws the cell with its lower left corner at x0, y0; says what it took of it and how many welds have no symbol. */
function compose(S, part, info, w, h, n, way, x0, y0) {
  const i0 = S.items.length, xl = x0 + PAD, xr = x0 + w - PAD, room = xr - xl;
  let y = y0 + h - PAD - 3;
  S.T(info.mark || '', xl, y, 4, { bold: true });
  S.T(t('pack.cell.qty', { n: info.count || 1 }), xr, y, 3, { align: 'right', bold: true });
  for (const q of heading(part, info, room)) { y -= PITCH; S.T(q, xl, y, HEAD); }
  y -= 2;
  S.P([[xl, y], [xr, y]], THIN);
  const p = part.profile, flat = p.kind === 'PL', side = flat ? !!part.outline : true;
  /** The views at a corner: their box, and the welds left over. */
  const views = (T, x, yy) => {
    const i = T.items.length, a = face(T, part, info, n, x, yy);
    let fy = null, left = a.left;
    if (!flat) {
      if (hasLeg(part)) fy = leg(T, part, info, n, x, since(T, i).y0 - 2.5);
      const at = { part: nameOf('part', part, info), flange: nameOf('leg', part, info) };   // member-welds.js knows a drawing's views by these names
      left = drawMemberWelds({ ...T, inView: (id, fn) => T.inView(at[id] || id, fn), toView: (id) => T.toView(at[id] || id) }, part, { ex: a.ex, ey: a.ey, fy, info }) || 0;
    }
    return { b: since(T, i), left };
  };
  const box = (fn) => { const T = info.ctx.kit.sheetBuilder(); const r = fn(T); return { ...r, b: around(T.items.map(boxOf)) }; };
  const extra = (T, x, yy) => (flat ? points(T, part, x, yy) : section(T, part, info, x, yy));
  const v0 = box((T) => views(T, 0, 0)), e0 = side ? box((T) => extra(T, 0, 0)) : null, vw = v0.b.x1 - v0.b.x0, vh = v0.b.y1 - v0.b.y0, ew = e0 ? e0.b.x1 - e0.b.x0 : 0, eh = e0 ? e0.b.y1 - e0.b.y0 : 0;
  const GAP = 4, top = y - 2.5, right = way === 'under' && e0 ? vw + GAP + ew : way === 'beside' ? room : vw;
  const vx = way === 'beside' ? xl : xl + Math.max(0, (room - right) / 2);
  const got = views(S, vx - v0.b.x0, top - v0.b.y1);
  const put = (x, yy) => extra(S, x - e0.b.x0, yy - e0.b.y1), write = (x, yy, wide) => { let q = yy; for (const l of notes(part, info, wide)) { q -= l.h + 1.3; S.T(l.s, x, q, l.h, { bold: l.bold }); } return q; };
  if (way === 'under') { if (e0) put(vx + vw + GAP, top); write(xl, top - Math.max(vh, eh) - 1, room); }
  else if (way === 'beside') { const x = xl + vw + GAP; let q = top; if (e0) { put(x, q); q -= eh + 1.5; } write(x, q + 1, Math.max(25, xr - x)); }
  else { const q = top - vh - GAP / 2; if (e0) put(xr - ew, q); write(xl, q + 1, e0 ? Math.max(25, room - ew - GAP) : room); }
  return { b: since(S, i0), left: got.left };
}

export function fitCell(part, info, { w, h }, { scale = null, coarsest = 25, exact = false } = {}) {
  const kit = info.ctx.kit;
  let why = 'room';
  const at = (n) => {
    if (Math.max(1, part.length) / n > w - 2 * PAD || (part.profile.kind === 'PL' ? part.profile.b : part.profile.depth) / n > h - 12) return null;
    for (const way of WAYS) {
      const S = kit.sheetBuilder(), { b, left } = compose(S, part, info, w, h, n, way, 0, 0);
      if (left) { why = 'welds'; return null; }
      if (b.x0 < 0.8 || b.x1 > w - 0.8 || b.y0 < 0.8 || b.y1 > h) continue;
      if (!readable(S.items)) { why = 'dims'; continue; }
      return { n, draw: (S1, x0, y0) => { S1.P([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], { w: 0.25, closed: true }); compose(S1, part, info, w, h, n, way, x0, y0); } };
    }
    return null;
  };
  if (exact) return at(scale) || { why };
  for (const n of CELL_SCALES) { if (n > coarsest) break; const r = at(n); if (r) return r; }
  return { why };
}
