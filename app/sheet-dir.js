/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-dir.js — where north is on a plan and which way one looks on an elevation (the word 'dir' of sheet-says.js). No DOM.
 * Project north is up on every plan (the model's +y); true north is state.sheetSetup.north, degrees clockwise from there. While nobody has said it, the sheet says so and draws project north only.
 *
 *   azimuth(d)                 of a direction in the model, seen from above: degrees clockwise from project north, 0 to under 360; null for one that stands upright
 *   wayOf(d)                   the nearest of the eight directions: 0 north, 1 northeast … 7 northwest; null for an upright one
 *   wayWord(k)                 that direction in words
 *   lookWords(N)               which way an elevation looks, N pointing at the reader: 'Looking north', with the degrees when it is over 1° off one of the eight. A plane that leans more than
 *                              45°, or lies level, has no such direction: the words send to the plans
 *   northWords(north)          what the sign means
 *   northSign(north, h)        → { items, box } the sign round (0, 0), paper mm: items [{ pts, o } | { c, r, o } | { s, x, y, h, o }]; h: the size of its letters
 *   putNorth(S, kit, north, { area, ink })    draws it in the first corner of `area` that nothing drawn touches, nor `ink` ([[x, y], …] lines still to be drawn), then in any room there is, last in the band of the title; its box goes to
 *                              S.taken, so that the marks keep off. Before the marks → the items' first index
 *   bandNote(S, kit, s, beside)   a line of words in the band over the drawing, where no other words are; when it is full, with `beside`, next to the drawing where nothing is. After the title → the items' first index
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { freeRoom } from './freeroom.js';

const RAD = Math.PI / 180, R = 3.5, SAME = 0.05, H = 3;
export function azimuth(d) { return Math.hypot(d[0], d[1]) < 1e-6 ? null : (Math.atan2(d[0], d[1]) / RAD + 360) % 360; }
export function wayOf(d) { const a = azimuth(d); return a === null ? null : Math.round(a / 45) % 8; }
export const wayWord = (k) => t('sheet.dir.' + k);
export function lookWords(N) {
  if (Math.abs(N[2]) > Math.SQRT1_2 + 1e-9) return t('sheet.dir.turned');
  const d = [-N[0], -N[1], 0], k = wayOf(d), off = Math.abs((azimuth(d) - k * 45 + 540) % 360 - 180);
  return off <= 1 ? t('sheet.dir.look', { way: wayWord(k) }) : t('sheet.dir.look-off', { way: wayWord(k), a: String(Math.round(azimuth(d) * 10) / 10 % 360) });
}
/** Is true north said, and is it another direction than project north? */
const apart = (n) => n !== undefined && Math.min(n, 360 - n) > SAME;
export const northWords = (n) => (n === undefined ? t('sheet.dir.unsaid') : apart(n) ? t('sheet.dir.both', { a: String(n) }) : t('sheet.dir.same'));

const wordBox = (s, x, y, h, align) => { const w = textWidth(s, h, true), x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; return { x0: x0 - 0.3, x1: x0 + w + 0.3, y0: y - 0.25 * h, y1: y + h }; };
const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export function northSign(n) {
  const items = [{ c: [0, 0], r: R, o: { w: 0.25 } }], two = apart(n), at = (a, r, off = 0) => [Math.sin(a) * r + Math.cos(a) * off, Math.cos(a) * r - Math.sin(a) * off], words = [];
  const say = (s, x, y, h, align) => { items.push({ s, x, y, h, o: { align, bold: true } }); words.push(wordBox(s, x, y, h, align)); };
  const a = two ? n * RAD : 0;
  // the main one, filled on both sides of its axis: true north where it is said, else the project's
  items.push({ pts: [at(a, R + 1.2), at(a, -R * 0.75, 1.5), at(a, -R * 0.35), at(a, -R * 0.75, -1.5)], o: { w: 0.18, closed: true, fill: true } });
  const main = t(n === undefined ? 'sheet.dir.pn' : 'sheet.dir.n'), m = at(a, R + 3.2); say(main, m[0], m[1] - 0.36 * H, H, 'center');
  if (two) {
    items.push({ pts: [[0, -R], [0, R + 1.2]], o: { w: 0.18 } }, { pts: [[-0.6, R + 0.1], [0, R + 1.2], [0.6, R + 0.1]], o: { w: 0.18 } });
    const pn = t('sheet.dir.pn'), y = R + 1.8, mid = wordBox(pn, 0, y, 2.2, 'center'), side = Math.sin(a) >= 0 ? -1 : 1;
    if (!words.some((b) => meet({ ...b, x0: b.x0 - 1, x1: b.x1 + 1 }, mid))) say(pn, 0, y, 2.2, 'center'); else say(pn, side * 1.5, y - 1.2, 2.2, side < 0 ? 'right' : 'left');   // the two nearly the same way: beside its own arrow, away from the other
  }
  const pts = items.flatMap((q) => q.pts || (q.c ? [[-R, -R], [R, R]] : [])), all = [...pts.map(([x, y]) => ({ x0: x, x1: x, y0: y, y1: y })), ...words];
  return { items, box: { x0: Math.min(...all.map((b) => b.x0)), x1: Math.max(...all.map((b) => b.x1)), y0: Math.min(...all.map((b) => b.y0)), y1: Math.max(...all.map((b) => b.y1)) } };
}

/** Does a line from p to q touch a box? */
function through(p, q, b) {
  let s = 0, e = 1; const d = [q[0] - p[0], q[1] - p[1]];
  for (const [v, w, lo, hi] of [[p[0], d[0], b.x0, b.x1], [p[1], d[1], b.y0, b.y1]]) { if (Math.abs(w) < 1e-9) { if (v < lo || v > hi) return false; continue; } const m = (lo - v) / w, n = (hi - v) / w; s = Math.max(s, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); }
  return s <= e;
}
const inside = ([x, y], pts) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
/** What a box would lie on: words, circles and lines drawn, and the lines still to come. */
function covered(S, kit, ink, b) {
  const lines = (pts, closed) => pts.some((p, i) => (i + 1 < pts.length ? through(p, pts[i + 1], b) : closed && through(p, pts[0], b)));
  return S.taken.some((q) => meet(q, b)) || ink.some((l) => lines(l, true) || (l.length > 2 && inside([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], l))) || S.items.some((it) => (it.k === 'text' ? meet(kit.textBox(it.s, it.x, it.y, it.h, it), b) : it.k === 'circle' ? meet({ x0: it.c[0] - it.r, x1: it.c[0] + it.r, y0: it.c[1] - it.r, y1: it.c[1] + it.r }, b) : it.k === 'path' && lines(it.pts, it.closed)));
}
export function putNorth(S, kit, north, { area, ink = [] }) {
  const { items, box } = northSign(north), w = box.x1 - box.x0, h = box.y1 - box.y0, G = 1, from = S.items.length;
  const at = (x, y) => ({ x0: x, y0: y, x1: x + w, y1: y + h }), free = (b) => !covered(S, kit, ink, { x0: b.x0 - G, y0: b.y0 - G, x1: b.x1 + G, y1: b.y1 + G });
  let put = [[area.x1 - w, area.y1 - h - G], [area.x0, area.y1 - h - G], [area.x1 - w, area.y0 + G], [area.x0, area.y0 + G]].map(([x, y]) => at(x, y)).find(free);
  if (!put) {   // no corner: the nearest room to the top right that is large enough
    const boxes = [...S.taken, ...S.items.flatMap((it) => (it.k === 'text' ? [kit.textBox(it.s, it.x, it.y, it.h, it)] : it.k === 'path' ? [{ pts: it.pts }] : [])), ...ink.map((pts) => ({ pts }))].map((b) => (b.pts ? { x0: Math.min(...b.pts.map((p) => p[0])), x1: Math.max(...b.pts.map((p) => p[0])), y0: Math.min(...b.pts.map((p) => p[1])), y1: Math.max(...b.pts.map((p) => p[1])) } : b)).filter((b) => b.x1 - b.x0 < kit.SHEET.w - 25 || b.y1 - b.y0 < kit.SHEET.h - 25);
    const room = freeRoom(boxes, area, (a, b) => (a >= w + 2 * G + 1 && b >= h + 2 * G + 1 ? 1e6 - a * b : 0)); if (room) put = at((room.x0 + room.x1 - w) / 2, (room.y0 + room.y1 - h) / 2);
  }
  if (!put) put = at(kit.SHEET.w - 11.5 - w, kit.SHEET.h - 10.8 - h);   // over the drawing, at the right end of the title's band: the scale stays
  const dx = put.x0 - box.x0, dy = put.y0 - box.y0;
  for (const q of items) { if (q.c) S.C([dx, dy], q.r, q.o); else if (q.pts) S.P(q.pts.map(([x, y]) => [x + dx, y + dy]), q.o); else S.T(q.s, q.x + dx, q.y + dy, q.h, q.o); }
  S.taken.push({ x0: put.x0 - G, x1: put.x1 + G, y0: put.y0 - G, y1: put.y1 + G });
  return from;
}

export function bandNote(S, kit, s, beside = false) {
  const h = 2, area = kit.area(), from = S.items.length, words = S.items.flatMap((it) => (it.k === 'text' ? [kit.textBox(it.s, it.x, it.y, it.h, it)] : it.k === 'circle' ? [{ x0: it.c[0] - it.r - 1, x1: it.c[0] + it.r + 1, y0: it.c[1] - it.r - 1, y1: it.c[1] + it.r + 1 }] : []));
  const rows = (w) => { const l = kit.wrapped(s, w, h); return { l, w: Math.max(...l.map((q) => textWidth(q, h))) }; }, spots = [];
  for (const [w, most] of [[area.x1 - area.x0 - 4, 1], [170, 2], [110, 3], [75, 4]]) { const q = rows(w); if (q.l.length > most) continue; for (const up of [8.6, 13.2, 3.5]) for (const x of [area.x1 - q.w, area.x0 + 2]) spots.push({ ...q, x, y: area.y1 + up + (q.l.length - 1) * (up > 13 ? 0 : 1.4) }); }
  const box = (q) => ({ x0: q.x - 2, x1: q.x + q.w + 1, y0: q.y - 0.5 - (q.l.length - 1) * 2.8, y1: q.y + h + 0.4 }), high = kit.SHEET.h - 10.5;
  const low = () => {   // the band is full: a corner or an edge of the drawing's own area that nothing is drawn on, from the bottom up
    for (const { l, w } of [rows(170), rows(110), rows(75)]) if (l.length <= 5) for (let y = area.y0 + 1.5 + (l.length - 1) * 2.8; y < area.y1 - 3; y += 3) for (const x of [area.x0 + 2, area.x1 - w]) { const q = { l, w, x, y }; if (!covered(S, kit, [], box(q))) return q; }
    return null;
  };
  const q = spots.find((p) => { const b = box(p); return b.y1 < high && b.y0 > area.y1 - 0.5 && b.x0 >= area.x0 - 0.5 && !words.some((o) => meet(o, b)); }) || beside && low() || spots.find((p) => box(p).y1 < high) || spots[0];
  q.l.forEach((v, i) => S.T(v, q.x, q.y - i * 2.8, h));
  return from;
}
