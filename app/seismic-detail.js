/* SPDX-License-Identifier: Apache-2.0 */
/**
 * seismic-detail.js — the site detail of a prequalified moment connection (conn-seismic.js): it has many welds, each with a size and a reason of its own, so it gets a
 * sheet's room, every weld its symbol and every figure its own place. No DOM.
 *
 *   isLarge(g) → is this detail (field-details.js) one of them?
 *   detailWelds(kit, S, g, r, view, { view: its name, x0, x1, y0, y1 }) → how many welds have no symbol: the notes have them all. r: { X, Y, loc } of drawings.js detailView
 *   isSeismicAssembly(G, built) → has this shop assembly (drawings.js assemblyGeometry) a part of such a connection? Its joints are crowded the same way.
 *       room.typ: the state, with the word 'typ' of sheet-says.js: only welds alike in all are one, and it says how many they are
 *   asmTip(G, w, at) → where a weld of such an assembly is pointed at
 *   assemblyWelds(kit, S, G, { X, Y, h2, tf, L, marks, view, x1, y1, title }) → how many places have no symbol; alike welds share one, which says whose it is and how many there are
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
import { strictKey } from './weld-typ.js';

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
  if (/^moment\.weld\.bar/.test(w.whereKey || '')) return [x0, y0];   // under it, the flange's own weld is over it
  const flat = Math.abs(dot(plate.frame.v, view.U)) > 0.9;
  if (flat) return [on.some((p) => p?.type === 'column') || !beam ? x0 : x1, top ? y1 : y0];   // a flange plate, a backing bar: at the column, or at its far end on the beam
  return beam ? [x1, y0 + (y1 - y0) * 0.2] : [x0, y0 + (y1 - y0) * 0.3];   // the plate on the web: its far edge on the beam, its near one on the column
}

export function detailWelds(kit, S, g, r, view, room) {
  const by = new Map(), ends = g.as === 'endplate', site = new Set(g.fieldWelds); let left = 0;
  for (const w of [...g.fieldWelds, ...g.shopWelds]) {
    const tip = tipOf(w, g, r, view); if (!tip) { left++; continue; }
    const field = site.has(w), sym = !w.zone && !g.parts.some((p) => w.between.every((id) => id === p.id)) && g.plates.some((p) => w.between.includes(p.id) && (Math.abs(dot(p.frame.v, view.U)) > 0.9 || /stiff/.test(w.whereKey || '')));
    const k = JSON.stringify([field, weldForm(w), w.whereKey?.replace(/top|bottom/, '') || '', !(ends || sym) && (w.zone || 0), ...(w.hand ? [w.hand] : []), ...(room.typ ? [strictKey(w, room.typ)] : [])]);   // above and below alike: one symbol, typical
    (by.get(k) || by.set(k, []).get(k)).push({ w, tip, field });
  }
  const [x0, x1, y0, y1] = [r.X(view.win[0]), r.X(view.win[1]), r.Y(view.win[2]), r.Y(view.win[3])], mid = (view.win[2] + view.win[3]) / 2;
  const list = [...by.values()].map((l) => {
    const { w, tip, field } = l.sort((a, b) => b.tip[1] - a.tip[1])[0], typ = l.length > 1 ? t('sheet.weld.typ') + (room.typ ? ' (' + l.length + ')' : '') : '', p = [r.X(tip[0]), r.Y(tip[1])];
    const look = field ? { hand: { ...weldFrom(w), field: true }, ...(typ ? { tail: typ } : {}) } : { ...kit.weldLook(w), ...(typ ? { tail: typ } : {}) };
    return { n: l.length, view: room.view, w, tip: p, top: y1, low: tip[1] < mid ? y0 : null, look, dir: tip[0] < 0 && !w.between.some((id) => g.parts.some((q) => q.id === id && q.type === 'beam')) ? -1 : 1 };
  });
  const got = placedSymbols(S, kit, list, room, MOST);
  return left + list.reduce((n, q) => n + q.n, 0) - got.reduce((n, q) => n + q.n, 0);
}

export const isSeismicAssembly = (G, built) => { const ids = new Set(built.welds.filter((w) => w.dc && w.conn && !w.hand).map((w) => w.conn)); return G.welds.some((w) => ids.has(w.conn)); };   // each of them has a demand critical weld, the others none

/** Where a weld of such an assembly is pointed at in its front view, and the mark of the piece: { tip, name }; null when it is on none. */
export function asmTip(G, w, { X, Y, h2, tf, L, marks }) {
    const on = w.between.map((id) => G.boxes.find((b) => b.part.id === id)).filter(Boolean); if (!on.length) return null;
    let tip, name = marks.partMark.get(on[on.length - 1].part.id);
    if (w.hand || w.spot) { const q = G.handAt(w); tip = [X(q[0]), Y(q[2])]; }
    else {
      const b = /stiff-plate$/.test(w.whereKey || '') ? on.find((o) => Math.abs(o.n[0]) < 0.7) || on[0] : on[0], xs = b.pts.map((q) => q[0]), vs = b.pts.map((q) => q[2]), [a0, a1, v0, v1] = [Math.min(...xs), Math.max(...xs), Math.min(...vs), Math.max(...vs)], first = (a0 + a1) / 2 < L / 2;
      name = marks.partMark.get(b.part.id);
      let x = (a0 + a1) / 2, v = Math.min(v1, h2);
      if (/stiff-plate$/.test(w.whereKey || '')) { x = first ? a0 : a1; v = v0 > 0 ? v0 + (v1 - v0) * 0.6 : v0 + (v1 - v0) * 0.4; }   // the plate's stiffener, along the end plate
      else if (w.zone !== undefined && (a0 < -0.5 || a1 > L + 0.5 || w.zone)) { x = first ? Math.min(Math.max(0, a1), L) : Math.max(0, Math.min(L, a0)); if (a1 - a0 > 60) x = (a0 + a1) / 2; v = w.zone ? w.zone * (w.whereKey === 'endplate.weld.reinf' ? h2 - tf : h2) : 0; }
      else if (on.length > 1) { x = Math.abs(on[0].n[0]) > 0.7 ? (a0 + a1) / 2 : a0; v = v0 + (v1 - v0) * 0.7; }   // two plates, a doubler plate's end and a stiffener
      else if (v0 >= h2 - 0.5) v = h2; else if (v1 <= -h2 + 0.5) v = -h2;
      else if (w.kind !== 'cjp') v = v0 + (v1 - v0) * 0.6;   // to the web; to the flanges: at the corner
      tip = [X(x), Y(v)];
    }
    return { tip, name };
}
export function assemblyWelds(kit, S, G, { X, Y, h2, tf, L, marks, view, x1, y1, title }) {
  const by = new Map(); let left = 0;
  for (const w of G.welds) {
    const at = asmTip(G, w, { X, Y, h2, tf, L, marks }); if (!at) { left++; continue; }
    const { tip, name } = at;
    const k = JSON.stringify([name, weldForm(w), w.whereKey || '', !!w.zone, ...(w.hand ? [w.id] : [])]);
    (by.get(k) || by.set(k, []).get(k)).push({ w, tip, name });
  }
  const top = Math.max(...S.items.filter((it) => it.vw === view && it !== title && it.k === 'path' && !it.dim).flatMap((it) => it.pts.map((q) => q[1]))), mid = X(L / 2), under = Y(-h2 * 0.5);
  const list = [...by.values()].map((l) => {   // a web's weld at an end plate: its symbol may stand on the web, which is empty there
    const { w, tip, name } = l.sort((a, b) => b.tip[1] - a.tip[1] || a.tip[0] - b.tip[0])[0], look = kit.weldLook(w);
    const tips = l.map((o) => o.tip).filter((p, i, a) => p[1] > under && a.findIndex((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 1) === i), half = Math.ceil(tips.length / 2);
    return { n: l.length, view, w, tip, ...(tips.length > 1 ? { tips: [...new Set([tips[0], tips[tips.length - 1], tips[half - 1], tips[half]])] } : {}), ...(w.whereKey === 'conn.weld.f-web' ? { top: tip[1], low: tip[1] } : { top, low: null }), look: { ...look, tail: l.length > 1 ? t('mweld.typ', { mark: name, n: l.length }) : name }, dir: tip[0] < mid ? 1 : -1 };
  });
  const got = placedSymbols(S, kit, list, { x0: 13, x1, y1, title, away: 45 }, MOST);
  return left + list.reduce((n, q) => n + q.n, 0) - got.reduce((n, q) => n + q.n, 0);
}

export function figures(S, dir, places, map, line) {
  const zero = places[0], vals = places.map((v) => Math.round((v - zero) * 10) / 10), at = (v) => map(v + zero), all = vals[vals.length - 1], dim = dir === 'h' ? S.dimH : S.dimV;
  if (vals.length < 3) { dim(at(0), at(all), line - 4, line - 1, all, 'field'); return line - 4; }
  const out = (dir === 'h' ? rowH : rowV)(S.row(dir, 'field'), { vals, at, line: line - 4, from: line - 1, ord: 'need' }), long = out < line - 6;   // long: the running positions stand under the row, the overall size after them
  dim(at(0), at(all), long ? out - 4 : line - 9, long ? out - 0.8 : line - 1, all, 'field'); return long ? out - 4 : line - 9;
}
