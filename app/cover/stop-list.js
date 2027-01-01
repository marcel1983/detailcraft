/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/stop-list.js — the list of the pour stops of steel decks. No DOM.
 *
 *   countStops(X, list) → { rows, sum, open, loose, plates } | null: none        X: { state, built } as of cover-list.js, list: [made]
 *     rows    [{ k: of coverMarks().stops, edges: [{ m, edge, hole? }], over: [least, most] | null, high, n, need, metres, kg, welds, typed, why }]      need, metres in m; kg null: no gauge. welds: how many of them
 *     sum     { n, need, metres, kg, welds }   kg: of those that have a gauge        open   how many stretches have none: by an engineer        loose   how many have no beam under them, so no welds        plates   how many edges are of bent plate: those are in the lists of the shop
 *   stopTable(C, { all }) → [[text]] header first        stopNotes(C) → [text]        STOP_NUMBERS   which columns are numbers
 *   edgeText(q) → an edge in words        overText(over) → its overhang, two when the beam is not parallel        gaugeText(gauge)
 */
import { t } from '../i18n.js';
import { dimStyle, lenText, tenthText, weightText, metersText, headText } from '../dim-style.js';
import { coverMarks, pieceId } from './marks.js';
import { coverName, edgeText, overText, gaugeText } from './cover-words.js';

export const STOP_NUMBERS = Object.freeze([1, 2, 4, 5, 6, 7, 8, 9, 10]);
export { edgeText, overText, gaugeText };

export function countStops(X, list = [...(X.built.covers?.values() || [])]) {
  if (!list.some((m) => m.stops?.length)) return null; const J = X.built.whole || X, { stops: marks = [], of } = coverMarks(J.state, J.built), by = new Map(), sum = { n: 0, need: 0, metres: 0, kg: 0, welds: 0 }, plates = new Set(); let open = 0, loose = 0;
  for (const m of list) for (const q of m.stops || []) {
    if (q.kind === 'plate') { plates.add(m.id + '/' + q.edge); continue; } const mark = of.get(pieceId(m, { key: q.key + '.1' })), r = by.get(mark) || by.set(mark, { edges: [], over: q.over && [...q.over], high: q.high, n: 0, need: 0, metres: 0, kg: 0, welds: 0, typed: q.typed, why: q.gauge ? null : q.why || null }).get(mark);
    if (!r.edges.some((e) => e.m === m && e.edge === q.edge)) r.edges.push({ m, edge: q.edge, ...(q.hole ? { hole: q.hole } : {}) }); if (q.over && r.over) r.over = [Math.min(r.over[0], q.over[0]), Math.max(r.over[1], q.over[1])]; if (!q.gauge) open++; if (!q.weld.n) loose++;
    for (const o of [r, sum]) { o.n += q.n; o.need += q.len / 1000; o.metres += q.metres; o.welds += q.weld.n; } r.kg = r.kg === null || q.weight === null ? null : r.kg + q.weight; sum.kg += q.weight ?? 0;
  }
  return { rows: marks.filter((k) => by.has(k.mark)).map((k) => ({ k, ...by.get(k.mark) })), sum, open, loose, plates: plates.size };
}

const kg = (v) => (v === null ? t('cover.none') : weightText(v, 1)), thin = (v) => (v === null ? t('cover.none') : dimStyle().units === 'ftin' ? (v / 25.4).toFixed(4) : String(Math.round(v * 1000) / 1000)), noteOf = (r) => (r.why ? t('stop.engineer') : r.typed ? t('stop.typed') : t('stop.table'));
export function stopTable(C, { all = [] } = {}) {
  const u = dimStyle().units === 'ftin' ? 'in' : 'mm', head = ['mark', 'gauge', 't', 'where', 'overhang', 'slab', 'flat', 'need', 'n', 'stock', 'kg', 'note'].map((k) => headText(t('clist.c.' + k, { u }))), many = new Set(C.rows.flatMap((r) => r.edges.map((e) => e.m.id))).size > 1;
  return [head, ...C.rows.map(({ k, ...r }) => [k.mark, k.gauge || t('cover.none'), thin(k.t), [...new Map(r.edges.map((e) => [e.m.id, e.m])).values()].map((m) => (many ? coverName(m.w, all) + ': ' : '') + r.edges.filter((e) => e.m === m).map(edgeText).join(', ')).join('; '), overText(r.over), tenthText(r.high), k.flat === null ? t('cover.none') : tenthText(k.flat), metersText(r.need, 1), String(r.n), lenText(k.stock), kg(r.kg), noteOf(r)]),
    ...(C.rows.length ? [[t('rep.total'), '', '', '', '', '', '', metersText(C.sum.need, 1), String(C.sum.n), '', kg(C.rows.every((r) => r.kg === null) ? null : C.sum.kg), '']] : [])];
}
export const stopNotes = (C) => [...(C.rows.length ? [headText(t('clist.note.stops')), ...(C.sum.welds ? [headText(t('clist.note.stop-weld', { n: C.sum.welds }))] : [])] : []), ...(C.loose ? [t('clist.note.stop-loose', { n: C.loose })] : []), ...(C.open ? [t('clist.note.stop-open', { n: C.open })] : []), ...(C.plates ? [t('clist.note.stop-plates', { n: C.plates })] : [])];
