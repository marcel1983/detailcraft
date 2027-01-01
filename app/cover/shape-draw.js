/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; the texts come from who asks */
/**
 * cover/shape-draw.js — the drawing of a sheet profile in its window: lines and texts, with the same scale across and up, so the shape is never stretched. Pure: no DOM. y goes down, as on a screen.
 *
 *   scene = { w, h, items: [{ k: 'line', pts: [[x, y]], c } | { k: 'text', x, y, s, at: 'start' | 'middle' | 'end', c }] }      c: a class: sheet, other, mark, dim, ext, note, title
 *   profileScene(shape, o) → scene          for the window of one screen: the whole sheet with its cover, from rib to rib, and its total width, and the side lap of two sheets, larger. All sheets lie the same side up, and it says so
 *   sectionScene(shape, o) → scene          the whole sheet with its total width and its cover, and under it a part of it, larger, with the sizes of a rib
 *   lapsScene(shape, o) → scene             two sheets side by side, their side lap larger, and the end lap of two sheets along the slope
 *   thumbScene(shape) → scene               a small one, without texts
 *     o: { len(mm) → text, say(k, vars) → text, guessed: [k], mark: which leg (free), laps: [{ from, lap }] }       a size in `guessed` is not written: nobody gave it
 *   zoomOf(shape, mark) → [x0, x1]          the part that is drawn larger
 *   seamEdges(seam, high) → { flat, g, hook, over, under }          the edges of two standing seam sheets where they meet, each a line of [across, up] with the seam at 0: a scheme of how it is closed, for the window and for the layout drawing (cover-sheet.js)
 */
import { shapeProfile, measuresOf, ribsOf, countOf } from './shapes.js';
import { boxOf } from './legs.js';

const W = 720, M = 34, r2 = (v) => Math.round(v * 100) / 100 + 0;
const line = (c, ...pts) => ({ k: 'line', c, pts: pts.map((p) => p.map(r2)) }), text = (x, y, s, at = 'middle', c = 'dim') => ({ k: 'text', x: r2(x), y: r2(y), s: String(s), at, c });

/** A wave as round as it is, not with the few points that do for the model: it has a crest at 0. */
const round = (shape, pts) => { const P = measuresOf(shape).pitch, a = pts[0][0], b = pts.at(-1)[0], n = Math.min(4000, Math.ceil((b - a) / P * 48)); return Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return [x, shape.depth / 2 * (1 + Math.cos(2 * Math.PI * x / P))]; }); };
/** The section with its left edge at 0: a rib of a shape with equal ribs has its middle there, and a hem runs back. */
const outline = (shape) => { const p0 = shapeProfile(shape).pts, pts = shape.form === 'wave' ? round(shape, p0) : p0, x = Math.min(...pts.map((p) => p[0])), free = shape.form === 'free'; return { pts: pts.map((p) => [p[0] - x, p[1]]), first: free ? (shape.lapped && ribsOf(pts).at[0]) || 0 : -x }; };   // first: the middle of the first rib or wave, where the cover begins
/** The words of the cover: with how many ribs or waves it holds, when that is a whole number. */
const coverSays = (shape, say, d) => { const n = countOf(shape); return n !== null && Number.isInteger(n) ? say(shape.form === 'wave' ? 'cover.wave' : 'cover.rib', { d, n }) : say('cover', { d }); };
/** What of a line lies between x0 and x1: one or more lines. */
export function cutTo(pts, x0, x1) {
  const out = []; let now = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0]; let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-9) { if (a[0] < x0 || a[0] > x1) { now = null; continue; } } else { const p = (x0 - a[0]) / dx, q = (x1 - a[0]) / dx; t0 = Math.max(0, Math.min(p, q)); t1 = Math.min(1, Math.max(p, q)); if (t0 >= t1) { now = null; continue; } }
    const at = (t) => [a[0] + dx * t, a[1] + (b[1] - a[1]) * t]; if (!now || t0 > 0) { now = [at(t0)]; out.push(now); } now.push(at(t1)); if (t1 < 1) now = null;
  }
  return out;
}
const tick = (x, y) => line('dim', [x - 3, y + 3], [x + 3, y - 3]);
/** A dimension across, at y, from the points it measures. */
function across(x0, x1, y, from, s) { const tight = Math.abs(x1 - x0) < s.length * 6.4 + 4; return [line('ext', [x0, from[0]], [x0, y + 4]), line('ext', [x1, from[1] ?? from[0]], [x1, y + 4]), line('dim', [x0, y], [x1, y]), tick(x0, y), tick(x1, y), tight ? text(Math.max(x0, x1) + 6, y + 4, s, 'start') : text((x0 + x1) / 2, y - 4, s)]; }
function upright(x, y0, y1, s, from) { return [line('ext', [from, y0], [x - 4, y0]), line('ext', [from, y1], [x - 4, y1]), line('dim', [x, y0], [x, y1]), tick(x, y0), tick(x, y1), text(x - 7, (y0 + y1) / 2 + 4, s, 'end')]; }

export function zoomOf(shape, mark = null) {
  const { pts } = outline(shape), { wide, high } = boxOf(pts), { at } = ribsOf(pts), m = measuresOf(shape), step = at.length > 1 ? at[1] - at[0] : m.pitch && m.pitch < wide ? m.pitch : wide, span = Math.min(wide, Math.max(step * 1.7, high * 4, 60));
  let x0 = 0; if (mark && shape.legs?.[mark - 1]) { const a = pts[mark - 1], b = pts[mark]; x0 = Math.max(0, Math.min(wide - span, (a[0] + b[0]) / 2 - span / 2)); } return [r2(x0), r2(x0 + span)];
}
const placed = (pts, k, x, y) => pts.map((p) => [x + p[0] * k, y - p[1] * k]);

/** The whole sheet with its widths. → { y, k, x, next } */
function wholeSheet(items, shape, { len, say, guessed }) {
  const { pts, first } = outline(shape), { wide, high } = boxOf(pts), m = measuresOf(shape), rough = m.rough && shape.form !== 'seam', known = (...k) => !k.some((q) => guessed.includes(q));
  const k = Math.min((W - 2 * M) / wide, 90 / high), x = (W - wide * k) / 2, y = 26 + high * k, a = x + first * k; items.push(text(M / 2, 14, say('whole'), 'start', 'title'), line('sheet', ...placed(pts, k, x, y))); let next = y + 22;
  if (known('cover', 'pitch', 'legs')) {
    if (m.cover && known('sideLap') && (m.cover < wide - 0.5 || shape.form !== 'free')) { items.push(...across(a, a + m.cover * k, next, [y + 3], coverSays(shape, say, len(m.cover)))); next += 22; }
    if (shape.form !== 'seam') { items.push(...across(x, x + wide * k, next, [y + 3], say(rough && shape.sideLap === undefined ? 'total.about' : 'total', { d: len(wide) }))); next += 16; } else next -= 6;
  }
  return { k, x, y, next };
}

export function sectionScene(shape, { len, say, guessed = [], mark = null } = {}) {
  const { pts, first } = outline(shape), { high } = boxOf(pts), m = measuresOf(shape), items = [], no = new Set(guessed), known = (...k) => !k.some((q) => no.has(q));
  const { k, x, y, next } = wholeSheet(items, shape, { len, say, guessed }), put = (l, c, kk, xx, yy) => { for (const p of l) items.push(line(c, ...placed(p, kk, xx, yy))); };
  // a part of it, larger
  const [z0, z1] = zoomOf(shape, mark), q = Math.min((W - 190) / (z1 - z0), 150 / high), X = 110 - z0 * q, capt = next + 24, Y0 = capt + 34, Y = Y0 + high * q, on = (v) => X + v * q;
  items.push(text(M / 2, capt, say('part'), 'start', 'title')); put(cutTo(pts, z0, z1), 'sheet', q, X, Y);
  if (mark && shape.legs?.[mark - 1]) { put([pts.slice(mark - 1, mark + 1)], 'mark', k, x, y); put([pts.slice(mark - 1, mark + 1)], 'mark', q, X, Y); }
  if (known('depth', 'legs')) items.push(...upright(on(z0) - 18, Y0, Y, len(shape.form === 'free' ? high : shape.depth), on(z0) + 2));
  let low = Y + 24, from = Y + 3; const { at } = ribsOf(pts), seen = at.filter((v) => v >= z0 && v <= z1);
  if (shape.form === 'free') { if (known('legs')) { const n = shape.legs.length, small = n > 80; shape.legs.forEach(([l], i) => { const a = pts[i], b = pts[i + 1], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (c[0] < z0 || c[0] > z1 || small || l * q < 9) return; const t = Math.atan2(b[1] - a[1], b[0] - a[0]); items.push(text(on(c[0]) - Math.sin(t) * 10, Y - c[1] * q - Math.cos(t) * 10 + 4, String(i + 1), 'middle', i + 1 === mark ? 'mark' : 'note')); }); } }
  else {
    if (shape.top !== undefined && seen.length) { const c = seen[0]; items.push(...across(on(c - shape.top / 2), on(c + shape.top / 2), Y0 - 12, [Y0 - 2], len(shape.top)), ...across(on(c - shape.base / 2), on(c + shape.base / 2), low, [Y + 3], len(shape.base))); from = low + 4; low += 22; }   // the lines of the spacing begin under the width of the base: they do not run through its figure
    if (known('pitch')) { const a = shape.form === 'wave' ? [first, first + m.pitch] : seen.length > 1 ? seen : at.length > 1 ? at : null; if (a && a[1] <= z1 + 0.01) items.push(...across(on(a[0]), on(a[1]), low, [from], len(m.pitch))); }
  }
  return { w: W, h: Math.ceil(low + 14), items };
}

/** One closed at 90 goes over to the side, at 180 down again too; one that snaps shut has a barb, and the other sheet goes over it like a cap. */
export function seamEdges(seam, D) {
  const flat = D * 1.7, g = Math.max(1.5, D * 0.05), hook = D * 0.28; if (seam === 'snap') return { flat, g, hook, under: [[-flat, 0], [-g, 0], [-g, D - g], [-g - hook * 0.7, D - hook * 1.2]], over: [[flat, 0], [g, 0], [g, D + g], [-g - hook, D + g], [-g - hook, D - hook * 1.7], [-g - hook * 0.45, D - hook * 1.5]] };
  return { flat, g, hook, over: [[-flat, 0], [-g, 0], [-g, D + g], [hook, D + g], ...(seam === 180 ? [[hook + g, D + g], [hook + g, D - hook]] : [])], under: [[flat, 0], [g, 0], [g, D - g], [hook - g, D - g]] };
}
/** The seam of two sheets, larger, with how it is closed. → how low it goes */
function seamLap(items, shape, { say }, capt) {
  const { flat, over, under } = seamEdges(shape.seam, shape.depth), high = shape.depth * 1.05, q = Math.min((W - 160) / (2 * flat), 120 / high), Y = capt + 20 + high * q, left = shape.seam === 'snap' ? under : over;
  items.push(text(M / 2, capt, say('seam'), 'start', 'title')); for (const p of [under, over]) items.push(line(p === left ? 'sheet' : 'other', ...placed(p, q, W / 2, Y))); return Y + 8;
}

/** Two sheets where one lies over the other, larger; the sheet that was laid first is under it. → how low it goes */
function sideLap(items, shape, { len, say, guessed }, capt) {
  const { pts } = outline(shape), { wide, high } = boxOf(pts), m = measuresOf(shape), C = m.cover ?? wide, put = (p, c, k, x, y) => { if (p.length > 1) items.push(line(c, ...placed(p, k, x, y))); }, next1 = pts.map((p) => [p[0] + C, p[1]]), no = guessed.some((g) => ['cover', 'pitch', 'legs', 'sideLap'].includes(g));   // the sheet beside it, the same side up
  const lap = wide - C, room = Math.max(lap, high * 2, 40) * 0.45, z0 = Math.max(0, C - room), z1 = Math.min(C + wide, wide + room), q = Math.min((W - 160) / (z1 - z0), 110 / high), X = (W - (z1 - z0) * q) / 2 - z0 * q, Y0 = capt + 18, Y = Y0 + high * q, on = (v) => X + v * q;
  items.push(text(M / 2, capt, say('side'), 'start', 'title')); for (const p of cutTo(next1, z0, z1)) put(p, 'other', q, X, Y + 3); for (const p of cutTo(pts, z0, z1)) put(p, 'sheet', q, X, Y - 3);
  const low = Y + 26; if (!no && lap > 0.5) items.push(...across(on(C), on(wide), low, [Y + 6], say(m.rough && shape.sideLap === undefined ? 'lap.about' : 'lap', { d: len(lap) }))); return low;
}

export function profileScene(shape, { len, say, guessed = [] } = {}) {
  const items = [], o = { len, say, guessed }, { next } = wholeSheet(items, shape, o), seam = shape.form === 'seam', low = (seam ? seamLap : sideLap)(items, shape, o, next + 28); items.push(text(M / 2, low + 30, say(seam ? 'scheme' : 'same-side'), 'start', 'note'));
  return { w: W, h: Math.ceil(low + 42), items };
}

export function lapsScene(shape, { len, say, guessed = [], laps = [] } = {}) {
  const { pts, first } = outline(shape), { wide, high } = boxOf(pts), m = measuresOf(shape), { rough } = m, C = m.cover ?? wide, items = [], no = guessed.some((g) => ['cover', 'pitch', 'legs', 'sideLap'].includes(g)), put = (p, c, k, x, y) => { if (p.length > 1) items.push(line(c, ...placed(p, k, x, y))); };
  const next1 = pts.map((p) => [p[0] + C, p[1]]);   // the sheet beside it
  const all = C + wide, k = Math.min((W - 2 * M) / all, 80 / high), x = (W - all * k) / 2, y = 30 + high * k; items.push(text(M / 2, 14, say('two'), 'start', 'title')); put(next1, 'other', k, x, y + 2); put(pts, 'sheet', k, x, y - 2); let next = y + 26;
  if (!no) { items.push(...across(x + first * k, x + (first + C) * k, next, [y + 4], coverSays(shape, say, len(C))), ...across(x + C * k, x + all * k, next, [y + 4], say(rough ? 'total.about' : 'total', { d: len(wide) }))); next += 8; }
  let low = sideLap(items, shape, { len, say, guessed }, next + 28);
  // along the slope: the upper sheet lies over the lower one
  const row = laps.find((r) => Number.isFinite(r?.lap) && r.lap > 0 && Number.isFinite(r.from)); low += 38; items.push(text(M / 2, low, say('end'), 'start', 'title'));
  if (row) {
    const L = row.lap, e = Math.min((W - 160) / (L * 2.4), 1.2), a = Math.atan(Math.min(row.from, 40) / 100), mid = [W / 2, low + 58], turn = (u, v) => [mid[0] + u * Math.cos(a) + v * Math.sin(a), mid[1] - u * Math.sin(a) + v * Math.cos(a)], h = L * e / 2, end = L * e * 1.2;
    items.push(line('other', turn(-end, 3), turn(h, 3)), line('sheet', turn(-h, -3), turn(end, -3))); const d = 24; for (const u of [-h, h]) items.push(line('ext', turn(u, 6), turn(u, d + 4))); items.push(line('dim', turn(-h, d), turn(h, d)), tick(...turn(-h, d)), tick(...turn(h, d)));
    const t = turn(0, d + 15); items.push(text(t[0], t[1], say('from', { p: row.from, d: len(L) }))); low = Math.max(mid[1] + end * Math.sin(a), t[1]) + 8;
  } else { items.push(text(W / 2, low + 26, say('end.none'), 'middle', 'note')); low += 36; }
  return { w: W, h: Math.ceil(low + 8), items };
}

export function thumbScene(shape) {
  const { pts } = outline(shape), [z0, z1] = zoomOf(shape), { high } = boxOf(pts), w = 120, h = 44, k = Math.min((w - 8) / (z1 - z0), (h - 10) / high), x = (w - (z1 - z0) * k) / 2 - z0 * k, y = (h + high * k) / 2;
  return { w, h, items: cutTo(pts, z0, z1).map((p) => line('sheet', ...placed(p, k, x, y))) };
}
