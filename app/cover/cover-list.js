/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-list.js — the lists of the sheets of roofs, walls and decks, and of their screws. No DOM.
 *
 *   madeOf(X) → [made]                  X: { state, built } of the job, or of a part of it (scope.js): the surfaces that are in it
 *   coverGroups(X, by) → [{ key, title, list: [made] }]      by: 'all' | 'surface' | 'phase'
 *   countCovers(X, list) → { rows, screws, clips, sum, bare, blank, uncounted, theirs }
 *     rows       [{ k: a mark of marks.js, n, metres, covered, bought, kg }]       marks are those of the whole job, the counts only of `list`. metres in m, areas in m², kg null: not given
 *     screws     [{ size: '' = not given, use: 'support' | 'side' | 'clip': in the clips of a standing seam, n, more }]      more: the spares, worked out once on all of a size, as for the bolts (site-bolts.js sparePercent)
 *     clips      [{ kind: 'fixed' | 'sliding', n, more }]       of standing seams
 *     sum        { n, metres, covered, bought, waste, kg }        waste: a part of 1; kg null as soon as the weight of one of them is not given
 *     bare       [made] with no sheets        blank: … whose weight is not given        uncounted: … with screws that nobody gave a number for        theirs: … of a standing seam without clips: its fixing is its supplier's, and the lists say that it is not counted
 *   coverTables(X, { by, dims }) → [{ key, title, sheets: [[text]] header first, screws with the clips before them, clips: is there any, sum: one line, notes: [text] }]      numeric: NUMERIC      in the units of the drawings
 *   coverCsv(X, o) → text
 *
 * They are counted for buying. That the screws hold, and that the purlins carry the sheets, is for whoever calculates the wind: the list says so. None of this is in the weight of the steel.
 */
import { t } from '../i18n.js';
import { withUnits, dimStyle, lenText, weightText, metersText, areaText, headText } from '../dim-style.js';
import { sectionsCsv } from '../csv.js';
import { phaseTitle } from '../report.js';
import { sparePercent } from '../site-bolts.js';
import { coverMarks, pieceId } from './marks.js';
import { coverName } from './cover-words.js';
import { CLIPS } from './shapes.js';

export const NUMERIC = Object.freeze({ sheets: [2, 5, 6, 7, 8, 9, 10, 11], screws: [2, 3, 4] }), BY = Object.freeze(['all', 'surface', 'phase']);
const USES = ['support', 'clip', 'side'], byWord = new Intl.Collator('en', { numeric: true }).compare;

/** What a part of the job is asked about marks: they are those of all of it. */
const whole = ({ state, built }) => built.whole || { state, built };
export function madeOf({ state, built }) { const all = whole({ state, built }).built.covers; return all ? (state.covers || []).map((w) => all.get(w.id)).filter(Boolean) : []; }

export function coverGroups(X, by = 'all') {
  const list = madeOf(X), all = whole(X).state.covers || []; if (by === 'surface') return list.map((m) => ({ key: m.id, title: coverName(m.w, all), list: [m] }));
  if (by !== 'phase') return [{ key: 'all', title: t('clist.all'), list }];
  const phases = new Map(); for (const m of list) { const n = m.w.phase || 1; (phases.get(n) || phases.set(n, []).get(n)).push(m); }
  return [...phases].sort((a, b) => a[0] - b[0]).map(([n, l]) => ({ key: String(n), title: phaseTitle((X.state.phases || []).find((p) => p.n === n) || { n, name: '' }), list: l }));
}

export function countCovers(X, list = madeOf(X)) {
  const J = whole(X), { rows: marks, of } = coverMarks(J.state, J.built), by = new Map(), screws = new Map(), spare = sparePercent(J.state), sum = { n: 0, metres: 0, covered: 0, bought: 0, waste: 0, kg: 0 };
  for (const m of list) for (const p of m.laid.pieces) {
    const mark = of.get(pieceId(m, p)), q = by.get(mark) || by.set(mark, { n: 0, metres: 0, covered: 0, bought: 0, kg: 0 }).get(mark), l = p.order / 1000, buy = l * m.shape.cover / 1000, own = { n: 1, metres: l, covered: p.area / 1e6, bought: buy };
    for (const k of Object.keys(own)) { q[k] += own[k]; sum[k] += own[k]; } for (const o of [q, sum]) o.kg = o.kg === null || m.metre === null ? null : o.kg + l * m.metre;
  }
  const put = (size, use, n) => { const k = use + '|' + size, q = screws.get(k); if (q) q.n += n; else screws.set(k, { size, use, n }); }, name = (m, k) => (m.kind === 'deck' ? m.w.deck?.[k === 'screw' ? 'support' : 'side'] : m.given?.[k]) || '';
  const clips = {}; for (const { fix, ...m } of list) { if (fix?.clips) clips[fix.clips.kind] = (clips[fix.clips.kind] || 0) + fix.clips.n; if (fix?.support) put(fix.clips ? m.given?.screw || '' : name(m, 'screw'), fix.clips ? 'clip' : 'support', fix.support.n); if (fix?.side) put(name(m, 'stitchScrew'), 'side', fix.side.n); }
  const extra = (n) => Math.ceil(n * spare / 100 - 1e-9); sum.waste = sum.bought > 0 ? (sum.bought - sum.covered) / sum.bought : 0;
  return { rows: marks.filter((k) => by.has(k.mark)).map((k) => ({ k, ...by.get(k.mark) })), screws: [...screws.values()].filter((q) => q.n).sort((a, b) => USES.indexOf(a.use) - USES.indexOf(b.use) || byWord(a.size, b.size)).map((q) => ({ ...q, more: extra(q.n) })), clips: CLIPS.filter((k) => clips[k]).map((kind) => ({ kind, n: clips[kind], more: extra(clips[kind]) })), sum, spare,
    bare: list.filter((m) => !m.laid.pieces.length), blank: list.filter((m) => m.laid.pieces.length && m.metre === null), theirs: list.filter((m) => m.laid.pieces.length && m.fix?.theirs), uncounted: list.filter((m) => m.laid.pieces.length && !m.fix?.theirs && (!m.fix?.support || (!m.fix.side && m.laid.columns > 1))) };
}

/** What is done to a sheet besides cutting it to length. */
export const cutsText = (k) => [k.ripped ? t('clist.cut.ripped') : '', k.cuts.length ? t('clist.cut.notch') : '', k.site ? t('clist.cut.site') : ''].filter(Boolean).join(', ');
/** A sheet is thinner than the sixteenth of an inch that lengths are written to. */
const thin = (v) => (v === null ? t('cover.none') : dimStyle().units === 'ftin' ? (v / 25.4).toFixed(4) : String(v)), unit = () => (dimStyle().units === 'ftin' ? 'in' : 'mm');
const kgText = (v) => (v === null ? t('cover.none') : weightText(v, 1));

function tablesOf(X, g) {
  const C = countCovers(X, g.list), all = whole(X).state.covers || [], names = (l) => l.map((m) => coverName(m.w, all)).join(', '), { sum } = C, held = C.clips.length > 0 || C.theirs.length > 0, off = t('clist.not-counted');
  const line = (a, q) => [...a, String(q.n), metersText(q.metres, 1), areaText(q.covered, 1), areaText(q.bought, 1), kgText(q.kg)];
  const sheets = [['mark', 'shape', 't', 'label', 'colour', 'len', 'wide', 'n', 'metres', 'covered', 'bought', 'kg', 'cuts'].map((k) => headText(t('clist.c.' + k, { u: unit() }))),
    ...C.rows.map((r) => [...line([r.k.mark, r.k.shape, thin(r.k.t), r.k.label, [r.k.finish, r.k.colour].filter(Boolean).join(', '), lenText(r.k.len), lenText(r.k.wide)], r), cutsText(r.k)]),
    ...(C.rows.length ? [[...line([t('rep.total'), '', '', '', '', '', ''], sum), '']] : [])];
  const screws = [['size', 'use', 'n', 'spare', 'total'].map((k) => t('clist.s.' + (k === 'size' && held ? 'piece' : k))), ...C.clips.map((q) => [t('clist.clip.' + q.kind), t('clist.use.support'), String(q.n), String(q.more), String(q.n + q.more)]), ...(C.theirs.length ? [[t('clist.theirs'), t('clist.use.support'), off, off, off]] : []), ...C.screws.map((q) => [q.size || t('cover.none'), t('clist.use.' + q.use), String(q.n), String(q.more), String(q.n + q.more)])];
  const notes = [...(C.bare.length ? [t('clist.note.bare', { list: names(C.bare) })] : []), ...(C.blank.length ? [t('clist.note.blank', { list: names(C.blank) })] : []), ...(C.uncounted.length ? [t('clist.note.uncounted', { list: names(C.uncounted) })] : []), ...(C.theirs.length ? [t('clist.note.theirs', { list: names(C.theirs) })] : []), ...(C.screws.length ? [t('clist.note.spare', { p: C.spare })] : []), ...(C.clips.length ? [t('clist.note.clips')] : []), t('clist.note.steel'), t('cover.note')];
  return { key: g.key, title: g.title, sheets, screws, clips: held, notes, sum: headText(t('clist.sum', { covered: areaText(sum.covered, 1), bought: areaText(sum.bought, 1), waste: (sum.waste * 100).toFixed(1) })) + ' ' + (sum.kg === null ? t('clist.sum.noweight') : headText(t('clist.sum.weight', { kg: kgText(sum.kg) }))) };
}
export const coverTables = (X, { by = 'all', dims = null } = {}) => withUnits(dims || dimStyle(), () => coverGroups(X, by).map((g) => tablesOf(X, g)));

export function coverCsv(X, o = {}) {
  const T = coverTables(X, o), many = T.length > 1; return sectionsCsv(T.flatMap((g) => [[(many ? g.title + ': ' : '') + t('clist.sheets'), [...g.sheets, [g.sum]]], ...(g.screws.length > 1 ? [[(many ? g.title + ': ' : '') + t(g.clips ? 'clist.fixing' : 'clist.screws'), g.screws]] : []), ...(many ? [] : [[t('xlsx.notes'), g.notes.map((s) => [s])]])]).concat(many ? [[t('xlsx.notes'), [...new Set(T.flatMap((g) => g.notes))].map((s) => [s])]] : []));
}
