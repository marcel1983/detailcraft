/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-protect.js — the protected zone of a prequalified moment connection (conn-seismic.js) on the drawings: where it ends, its name and what may not be done in it. No DOM.
 *
 *   drawZones(S, part, { X, Y, h2 })   on a view of the beam's web: X(x along the part), Y(v), h2 half its depth
 *   zoneNotes(part)                          the note for the part's own sheet and its assembly's: [text] or []
 *   fieldZone(S, r, view, g), fieldZoneNote(g) → [text]   the zone of the beam of a site detail, on its view, and its note
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { lenText } from './dim-style.js';
import { itemBox } from './sheet-moves.js';
import { toWorld, dot } from './geom.js';
import { zonesOf, seismicOf } from './conn-seismic.js';

const LIMIT = { w: 0.5, dash: [5, 1, 1, 1] }, EDGE = { w: 0.25, dash: [2.5, 1.2] };

/** The name at the first place clear of what is there, else over the member. */
function nameIt(S, text, spots, at) {
  const H = 2.2, w = textWidth(text, H), n = S.taken.length, there = S.items.filter((q) => q.k === 'text' || q.k === 'circle').map((q) => { const b = itemBox(q); return { x0: b.x0 - 0.4, x1: b.x1 + 0.4, y0: b.y0 - 0.4, y1: b.y1 + 0.4 }; });
  S.taken.push(...there); S.labelFree(text, spots.map(([x, y]) => [x - w / 2, y, {}]), H, at); S.taken.splice(n, there.length);
}

/** ends: how far the beam is drawn, paper x, when the view cuts it. */
function band(S, text, x0, x1, limit, ylo, yhi, ends = null) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), d = 1.2, mid = (a + b) / 2, h = yhi - ylo, over = [2.4, 5, 7.6].flatMap((e) => [[mid, yhi + e], [mid, ylo - e - 2]]);
  S.P([[a, ylo - d], [b, ylo - d]], EDGE); S.P([[a, yhi + d], [b, yhi + d]], EDGE);
  for (const x of limit) S.P([[x, ylo - 3], [x, yhi + 3]], LIMIT);
  if (textWidth(text, 2.2) < b - a - 1) return nameIt(S, text, [...[0.72, 0.6, 0.3, 0.2, 0.45, 0.85].map((f) => [mid, ylo + h * f - 0.8]), ...over]);
  // too short for its name: beside its end, with a line to it, where the steel goes on; else led to
  const w = textWidth(text, 2.2), x = limit[0], d1 = x === a ? -1 : 1, free = x === undefined || (ends && (d1 > 0 ? x + w + 4 > ends[1] : x - w - 4 < ends[0])) ? [] : [0.72, 0.6, 0.85, 0.3, 0.2].map((f) => ylo + h * f - 0.8).filter((y) => S.open({ x0: x + d1 * 2 + (d1 < 0 ? -w - 1 : 0), x1: x + d1 * 2 + (d1 > 0 ? w + 1 : 0), y0: y - 0.6, y1: y + 2.6 }));
  if (free.length) { const y = free[0]; S.P([[x + d1 * 2.6, y + 0.8], [x - d1 * 1.5, y + 0.8]], { w: 0.18 }); S.P([[x - d1 * 1.5, y + 0.8], [x - d1 * 0.1, y + 1.25], [x - d1 * 0.1, y + 0.35]], { w: 0.18, closed: true, fill: true }); return S.label(text, x + d1 * 3 + (d1 < 0 ? -w : 0), y, 2.2); }
  nameIt(S, text, over, [[mid, ylo + h * 0.6], [mid, ylo + h * 0.35], [a + (b - a) * 0.85, ylo + h * 0.6]]);
}
const name = (len) => t('sheet.zone.name', { len: lenText(Math.round(len)) });

export function drawZones(S, part, { X, Y, h2 }) {
  if (!part.protect) return;
  for (const [a, b] of zonesOf(part)) band(S, name(b - a), X(a), X(b), [a <= 0 ? X(b) : X(a)], Y(-h2), Y(h2));
}
export const zoneNotes = (part) => (part.protect ? [t('sheet.zone.note', { len: zonesOf(part).map(([a, b]) => lenText(Math.round(b - a))).join(' / ') })] : []);

/** The beam of a site detail that has a protected zone there: { beam, len, start } or null. */
function zoneOf(g) { const c = g.conn, beam = c && seismicOf(c) && g.parts.find((p) => p.id === c.beam), len = beam?.protect?.[c.end]; return len ? { beam, len, start: c.end === 'start' } : null; }
export const fieldZoneNote = (g) => { const z = zoneOf(g); return z ? [t('sheet.zone.field', { len: lenText(Math.round(z.len)) })] : []; };

export function fieldZone(S, r, view, g) {
  const z = zoneOf(g); if (!z) return; const { beam, len, start } = z;
  const [x0, x1, y0, y1] = view.win, h = beam.profile.depth / 2, at = (x, v) => r.loc(toWorld(beam.frame, x, 0, v, beam.voff || 0)), a = at(start ? 0 : beam.length, -h), b = at(start ? 0 : beam.length, h), e = at(start ? len : beam.length - len, 0);
  if (Math.abs(dot(beam.frame.x, view.R)) < 0.99) return;
  const cut = Math.max(x0, Math.min(x1, e[0])), seen = Math.abs(cut - e[0]) < 0.5;
  band(S, name(len), r.X(a[0]), r.X(cut), seen ? [r.X(cut)] : [], Math.max(r.Y(y0), r.Y(Math.min(a[1], b[1]))), Math.min(r.Y(y1), r.Y(Math.max(a[1], b[1]))), [r.X(x0), r.X(x1)]);
}
