/* SPDX-License-Identifier: Apache-2.0 */
/**
 * seismic-detail.js — the site detail of a prequalified moment connection (conn-seismic.js): it has many welds, each with a size and a reason of its own, so it gets a
 * sheet's room, every weld its symbol and every figure its own place. No DOM.
 *
 *   isLarge(g) → is this detail (field-details.js) one of them?
 *   detailWelds(kit, S, g, r, view, { view: its name, x0, x1, y0, y1 }) → how many welds have no symbol: the notes have them all. r: { X, Y, loc } of drawings.js detailView
 *   figures(S, dir, vals, at, line) → how far out the row reaches: the figures of a row of bolts, none of them beside a space that is not its own
 */
import { t } from './i18n.js';
import { toWorld, endX, dot, sub, len } from './geom.js';
import { worldCorners } from './plate.js';
import { weldFrom } from './weld-symbol.js';
import { weldForm } from './marks.js';
import { handTip } from './hand-welds.js';
import { rowH, rowV } from './dimrows.js';
import { seismicOf } from './conn-seismic.js';
import { placedSymbols } from './member-welds.js';

export const isLarge = (g) => !!seismicOf(g.conn);
const MOST = 14;

/** Where a weld is seen in the view across the joint, [right, up] in millimeters from the joint; null when it is not known. */
function tipOf(w, g, r, view) {
  if (w.hand) return r.loc(handTip(w));
  const on = w.between.map((id) => g.parts.find((p) => p.id === id) || g.plates.find((p) => p.id === id)), beam = on.find((p) => p?.type === 'beam'), plate = on.find((p) => p && g.plates.includes(p));
  const sign = beam ? Math.sign(beam.frame.v[2] || 1) : 1, end = beam && (len(sub(beam.start, g.o)) < len(sub(beam.end, g.o)) ? 'start' : 'end'), at = (v) => r.loc(toWorld(beam.frame, endX(beam, end, 0, v), 0, v, beam.voff || 0));
  if (beam && w.zone !== undefined && (w.zone || w.kind === 'cjp' || w.whereKey === 'conn.weld.f-web')) {
    const d = beam.profile.d / 2, tf = beam.profile.tf;
    if (!w.zone) return at(sign * d * (w.kind === 'cjp' ? 0.42 : 0.3));   // the web's
    const up = w.zone * sign, in0 = w.whereKey === 'endplate.weld.reinf' ? d - tf : w.open && dot(w.open, beam.frame.v) * up < 0 ? d - tf : d;
    return at(up * in0);
  }
  if (!plate) return null;
  const q = worldCorners(plate).map(r.loc), xs = q.map((c) => c[0]), ys = q.map((c) => c[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], top = (y0 + y1) / 2 > 0;
  if (w.whereKey === 'endplate.weld.stiff-flange') return [x0 + (x1 - x0) * 0.6, top ? y0 : y1];
  if (w.whereKey === 'endplate.weld.stiff-plate') return [x0, top ? y0 + (y1 - y0) * 0.6 : y0 + (y1 - y0) * 0.4];
  if (w.whereKey === 'moment.weld.bar') return [x0, y0];   // under it, the flange's own weld is over it
  const flat = Math.abs(dot(plate.frame.v, view.U)) > 0.9;
  if (flat) return [on.some((p) => p?.type === 'column') || !beam ? x0 : x1, top ? y1 : y0];   // a flange plate, a backing bar: at the column, or at its far end on the beam
  return beam ? [x1, y0 + (y1 - y0) * 0.2] : [x0, y0 + (y1 - y0) * 0.3];   // the plate on the web: its far edge on the beam, its near one on the column
}

export function detailWelds(kit, S, g, r, view, room) {
  const by = new Map(), ends = g.as === 'endplate', site = new Set(g.fieldWelds); let left = 0;
  for (const w of [...g.fieldWelds, ...g.shopWelds]) {
    const tip = tipOf(w, g, r, view); if (!tip) { left++; continue; }
    const field = site.has(w), sym = !w.zone && !g.parts.some((p) => w.between.every((id) => id === p.id)) && g.plates.some((p) => w.between.includes(p.id) && (Math.abs(dot(p.frame.v, view.U)) > 0.9 || /stiff/.test(w.whereKey || '')));
    const k = JSON.stringify([field, weldForm(w), w.whereKey?.replace(/top|bottom/, '') || '', !(ends || sym) && (w.zone || 0), ...(w.hand ? [w.hand] : [])]);   // above and below alike: one symbol, typical
    (by.get(k) || by.set(k, []).get(k)).push({ w, tip, field });
  }
  const [x0, x1, y0, y1] = [r.X(view.win[0]), r.X(view.win[1]), r.Y(view.win[2]), r.Y(view.win[3])], mid = (view.win[2] + view.win[3]) / 2;
  const list = [...by.values()].map((l) => {
    const { w, tip, field } = l.sort((a, b) => b.tip[1] - a.tip[1])[0], typ = l.length > 1 ? t('sheet.weld.typ') : '', p = [r.X(tip[0]), r.Y(tip[1])];
    const look = field ? { hand: { ...weldFrom(w), field: true }, ...(typ ? { tail: typ } : {}) } : { ...kit.weldLook(w), ...(typ ? { tail: typ } : {}) };
    return { n: l.length, view: room.view, w, tip: p, top: y1, low: tip[1] < mid ? y0 : null, look, dir: tip[0] < 0 && !w.between.some((id) => g.parts.some((q) => q.id === id && q.type === 'beam')) ? -1 : 1 };
  });
  const got = placedSymbols(S, kit, list, room, MOST);
  return left + list.reduce((n, q) => n + q.n, 0) - got.reduce((n, q) => n + q.n, 0);
}

export function figures(S, dir, places, map, line) {
  const zero = places[0], vals = places.map((v) => Math.round((v - zero) * 10) / 10), at = (v) => map(v + zero), all = vals[vals.length - 1], dim = dir === 'h' ? S.dimH : S.dimV;
  if (vals.length < 3) { dim(at(0), at(all), line - 4, line - 1, all, 'field'); return line - 4; }
  const out = (dir === 'h' ? rowH : rowV)(S.row(dir, 'field'), { vals, at, line: line - 4, from: line - 1, ord: 'need' }), long = out < line - 6;   // long: the running positions stand under the row, the overall size after them
  dim(at(0), at(all), long ? out - 4 : line - 9, long ? out - 0.8 : line - 1, all, 'field'); return long ? out - 4 : line - 9;
}
