/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-list.js — the lists of the sheets of roofs, walls and decks, of their screws, of the trims of their edges, of the gutters and downspouts of roofs, and of the pour stops of decks (stop-list.js). No DOM.
 *
 *   madeOf(X) → [made]                  X: { state, built } of the job, or of a part of it (scope.js): the surfaces that are in it
 *   coverGroups(X, by) → [{ key, title, list: [made] }]      by: 'all' | 'surface' | 'phase'
 *   countCovers(X, list) → { rows, screws, clips, sum, bare, blank, uncounted, theirs, nofix, noside, nosup, skew }
 *     rows       [{ k: a mark of marks.js, n, metres, covered, bought, kg }]       marks are those of the whole job, the counts only of `list`. metres in m, areas in m², kg null: not given
 *     screws     [{ size: '' = not given, use: 'support' | 'side' | 'clip': in the clips of a standing seam, n, more }]      more: the spares, worked out once on all of a size, as for the bolts (site-bolts.js sparePercent)
 *     clips      [{ kind: 'fixed' | 'sliding', n, more }]       of standing seams
 *     sum        { n, metres, covered, bought, waste, kg, noSky? }        waste: a part of 1; kg null as soon as the weight of a steel sheet is not given. noSky: how many skylight sheets are not in it, because theirs is not given
 *     bare       [made] with no sheets        blank: … whose weight is not given        uncounted: … with screws that nobody gave a number for        theirs: … of a standing seam without clips: its fixing is its supplier's, and the lists say that it is not counted
 *                of decks, which are not in uncounted: nofix: … with no fastener given        noside, nosup: … with those of the side laps, of the supports not given        skew: … over beams that are not square to the ribs, whose fasteners are not in the count        over: [mark] of sheets of decks that lie over the one beside them
 *   countOpens(X, list) → [{ m, w, h, treat: '' = not given, note, n }]      the openings in decks and what is done at them
 *   countTrims(X, list) → { rows, widths, close, screws, silent, rib, sum } | null: none        the trims that the surfaces of `list` hold. rows [{ k: of coverMarks().trims, edges, n, need, metres, kg }] need: how long the edges are, metres: what is bought, both in m        widths [{ flat, t, label, finish, colour, marks, metres, kg }] of the strips they are bent from
 *                close   { in, out } m of foam        silent   marks whose screws are not counted        rib   marks with the ribs of the sheet
 *   countDrains(X, list) → { gutters, downs, small, sum, noKg } | null: none        gutters [{ k: of coverMarks().gutters, edges, n, need, metres, kg }], downs [{ k: of .downs, count: how many downspouts, n, need, metres, kg }]: need how long they are, metres what is bought        small [{ what: 'hanger' | 'cap' | 'joint' | 'corner' | 'elbow' | 'shoe' | 'clip', n }] counted and not weighed
 *                sum    { n, metres, kg } of both: of those whose weight is known; noKg: of how many pieces it is not        kg of a row: null when it is not given
 *   gutterText(k), pipeText(k) → a gutter, a downspout of a mark in words: its form and its sizes
 *   shapeText(k) → the shape of a mark in words: of a skylight sheet with what it is and its material
 *   coverTables(X, { by, dims }) → [{ key, title, trims, widths: only when there are trims, sheets: [[text]] header first, screws with the clips before them, clips: is there any, sum: one line, notes: [text], gutters, downs, small: only when there are gutters, stops: only when a deck has pour stops, opens: only when there are openings in a deck }]      numeric: NUMERIC      in the units of the drawings
 *   coverCsv(X, o) → text
 *
 * They are counted for buying. That the screws hold, and that the purlins carry the sheets, is for whoever calculates the wind: the list says so. None of this is in the weight of the steel.
 */
import { t } from '../i18n.js';
import { withUnits, dimStyle, lenText, tenthText, weightText, metersText, areaText, headText } from '../dim-style.js';
import { sectionsCsv } from '../csv.js';
import { phaseTitle } from '../report.js';
import { sparePercent } from '../site-bolts.js';
import { coverMarks, pieceId } from './marks.js';
import { coverName, edgeName, trimName, skySays, drainName, pipeName, fastenerText } from './cover-words.js';
import { CLIPS } from './shapes.js';
import { EDGE_KEYS } from './trims.js';
import { EDGES } from './drains.js';
import { TREATS } from './deck.js';
import { countStops, stopTable, stopNotes, STOP_NUMBERS } from './stop-list.js';

export { countStops };

export const NUMERIC = Object.freeze({ sheets: [2, 5, 6, 7, 8, 9, 10, 11], screws: [2, 3, 4], trims: [3, 4, 7, 8, 9, 10, 11], widths: [0, 1, 5, 6], gutters: [3, 4, 7, 8, 9, 10, 11], downs: [2, 3, 4, 7, 8, 9, 10, 11], small: [1], stops: STOP_NUMBERS, opens: [1, 2, 3] }), BY = Object.freeze(['all', 'surface', 'phase']);
const DONE = ['weld', 'punch'];   // done on the site, and not bought: no spares
const USES = ['support', 'clip', 'side', 'trim'], byWord = new Intl.Collator('en', { numeric: true }).compare;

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
    const mark = of.get(pieceId(m, p)), q = by.get(mark) || by.set(mark, { n: 0, metres: 0, covered: 0, bought: 0, kg: 0 }).get(mark), l = p.order / 1000, buy = l * m.shape.cover / 1000, metre = p.sky ? m.sky.metre : m.metre, own = { n: 1, metres: l, covered: p.area / 1e6, bought: buy };
    for (const k of Object.keys(own)) { q[k] += own[k]; sum[k] += own[k]; } q.kg = q.kg === null || metre === null ? null : q.kg + l * metre; if (p.sky && metre === null) sum.noSky = (sum.noSky || 0) + 1; else sum.kg = sum.kg === null || metre === null ? null : sum.kg + l * metre;
  }
  const put = (size, use, n) => { const k = use + '|' + size, q = screws.get(k); if (q) q.n += n; else screws.set(k, { size, use, n }); }, name = (m, k) => (m.kind === 'deck' ? m.w.deck?.[k === 'screw' ? 'support' : 'side'] : m.given?.[k]) || '';
  const clips = {}; for (const { fix, ...m } of list) { if (fix?.clips) clips[fix.clips.kind] = (clips[fix.clips.kind] || 0) + fix.clips.n; if (fix?.support) put(fix.clips ? m.given?.screw || '' : name(m, 'screw'), fix.clips ? 'clip' : 'support', fix.support.n); if (fix?.side) put(name(m, 'stitchScrew'), 'side', fix.side.n); }
  for (const m of list) for (const q of m.trims || []) if (q.n && q.screws) put(q.screws.screw, 'trim', q.screws.n);
  const extra = (n) => Math.ceil(n * spare / 100 - 1e-9); sum.waste = sum.bought > 0 ? (sum.bought - sum.covered) / sum.bought : 0;
  return { rows: marks.filter((k) => by.has(k.mark)).map((k) => ({ k, ...by.get(k.mark) })), screws: [...screws.values()].filter((q) => q.n).sort((a, b) => USES.indexOf(a.use) - USES.indexOf(b.use) || byWord(a.size, b.size)).map((q) => ({ ...q, more: DONE.includes(q.size) ? 0 : extra(q.n) })), clips: CLIPS.filter((k) => clips[k]).map((kind) => ({ kind, n: clips[kind], more: extra(clips[kind]) })), sum, spare,
    bare: list.filter((m) => !m.laid.pieces.length), blank: list.filter((m) => m.laid.pieces.some((p) => !p.sky) && m.metre === null), theirs: list.filter((m) => m.laid.pieces.length && m.fix?.theirs), uncounted: list.filter((m) => m.laid.pieces.length && !m.fix?.theirs && (!m.fix?.support || (!m.fix.side && m.laid.columns > 1)) && m.kind !== 'deck'), ...deckGaps(list), over: [...new Set(list.filter((m) => m.kind === 'deck').flatMap((m) => m.laid.pieces.filter((p) => p.back).map((p) => of.get(pieceId(m, p)))))].sort(byWord) };
}
function deckGaps(list) {
  const D = list.filter((m) => m.kind === 'deck' && m.laid.pieces.length && !m.fix?.theirs), side = (m) => m.fix?.side || m.laid.columns < 2, none = (m) => !m.fix?.support && (!m.fix?.side || m.laid.columns < 2);
  return { nofix: D.filter(none), noside: D.filter((m) => !none(m) && !side(m)), nosup: D.filter((m) => !none(m) && !m.fix?.support), skew: D.filter((m) => m.skew?.length), along: D.filter((m) => m.along?.length && m.fix?.support) };
}
export function countOpens(X, list = madeOf(X)) {
  const by = new Map(); for (const m of list) for (const q of m.treats || []) { if (q.also && list.some((x) => x.id === q.also)) continue; const k = JSON.stringify([m.id, q.w, q.h, q.treat, q.note]), r = by.get(k); if (r) r.n++; else by.set(k, { m, w: q.w, h: q.h, treat: q.treat, note: q.note, n: 1 }); } return [...by.values()];
}
const treatText = (q) => (!q.treat ? t('cover.none') : TREATS.includes(q.treat) ? t('deck.treat.' + q.treat) : q.treat);

/** The trims of these surfaces. An edge of two surfaces is on the one that holds it, so the parts of a job add up to the whole. */
export function countTrims(X, list = madeOf(X)) {
  if (!list.some((m) => m.trims?.length)) return null; const J = whole(X), { trims: marks, of } = coverMarks(J.state, J.built), by = new Map(), wide = new Map(), close = { in: 0, out: 0 }, silent = new Set(), plus = (o, metres, kg) => { o.metres += metres ?? 0; o.kg = o.kg === null || kg === null ? null : o.kg + kg; }, sum = { n: 0, need: 0, metres: 0, kg: 0 };
  for (const m of list) for (const q of m.trims || []) {
    const mark = q.n && of.get(pieceId(m, { key: q.key + '.1' })); if (!mark) continue; const r = by.get(mark) || by.set(mark, { edges: new Set(), n: 0, need: 0, metres: 0, kg: 0 }).get(mark); r.edges.add(q.edge);
    for (const o of [r, sum]) { o.n += q.n; o.need += q.len / 1000; plus(o, q.metres, q.weight); } if (q.close) close[q.close.kind] += q.close.metres; if (!q.screws) silent.add(mark);
    if (!q.rib) { const key = JSON.stringify([q.flat, q.t, q.label, q.finish, q.colour]), s = wide.get(key) || wide.set(key, { flat: q.flat, t: q.t, label: q.label, finish: q.finish, colour: q.colour, marks: new Set(), metres: 0, kg: 0 }).get(key); s.marks.add(mark); plus(s, q.metres, q.weight); }
  }
  const rows = marks.filter((k) => by.has(k.mark)).map((k) => { const r = by.get(k.mark); return { k, ...r, edges: EDGE_KEYS.filter((e) => r.edges.has(e)) }; }); if (!rows.length) return null; const inOrder = (S) => rows.map((r) => r.k.mark).filter((k) => S.has(k));
  return { rows, widths: [...wide.values()].map((s) => ({ ...s, marks: inOrder(s.marks) })).sort((a, b) => b.flat - a.flat || (a.t ?? 99) - (b.t ?? 99) || byWord(a.finish + '|' + a.colour, b.finish + '|' + b.colour)), close, silent: inOrder(silent), rib: rows.filter((r) => r.k.rib).map((r) => r.k.mark), sum };
}

const SMALL = ['hanger', 'cap', 'joint', 'corner', 'elbow', 'shoe', 'clip'];
/** The gutters of these surfaces and their downspouts. One of two slopes is on the surface that holds it, as a trim is. */
export function countDrains(X, list = madeOf(X)) {
  if (!list.some((m) => m.gutters?.length)) return null; const J = whole(X), { gutters: G = [], downs: D = [], of } = coverMarks(J.state, J.built), by = new Map(), small = Object.fromEntries(SMALL.map((k) => [k, 0])), sum = { n: 0, metres: 0, kg: 0 }; let noKg = 0;
  const put = (mark, n, need, metres, kg, edge) => { const r = by.get(mark) || by.set(mark, { edges: new Set(), count: 0, n: 0, need: 0, metres: 0, kg: 0 }).get(mark); r.edges.add(edge); r.count++; r.n += n; r.need += need / 1000; r.metres += metres; r.kg = r.kg === null || kg === null ? null : r.kg + kg; sum.n += n; sum.metres += metres; if (kg === null) noKg += n; else sum.kg += kg; };
  for (const m of list) for (const g of m.gutters || []) {
    put(of.get(pieceId(m, { key: g.key + '.1' })), g.n, g.len, g.metres, g.weight, g.edge); small.hanger += g.hangers; small.cap += g.caps; small.joint += g.joints; small.corner += g.corners;
    for (const d of g.downs) { if (!d.pieces) continue; put(of.get(pieceId(m, { key: d.key + '.1' })), d.pieces, d.legs.reduce((s, l) => s + l.len, 0), d.metres, d.weight, g.edge); small.elbow += d.elbows; small.shoe += d.shoe; small.clip += d.clips.length; }
  }
  const rows = (l) => l.filter((k) => by.has(k.mark)).map((k) => { const r = by.get(k.mark); return { k, ...r, edges: EDGES.filter((e) => r.edges.has(e)) }; }); return { gutters: rows(G), downs: rows(D), small: SMALL.filter((k) => small[k]).map((what) => ({ what, n: small[what] })), sum, noKg };
}
export const gutterText = ({ edge, kind, sizes: { foot, ...s } }) => drainName({ ...s, ...(foot ? { foot } : {}), edge, form: kind }), pipeText = (k) => pipeName({ form: k.pipe, a: k.a, b: k.b });

/** What is done to a sheet besides cutting it to length. */
export const cutsText = (k) => [k.ripped ? t('clist.cut.ripped') : '', k.cuts.length ? t('clist.cut.notch') : '', k.site ? t('clist.cut.site') : ''].filter(Boolean).join(', ');
export const shapeText = (k) => (k.sky ? t('sky.row', { shape: k.shape }) + (k.made ? ', ' + k.made : '') : k.shape);
/** A sheet is thinner than the sixteenth of an inch that lengths are written to. */
const thin = (v) => (v === null ? t('cover.none') : dimStyle().units === 'ftin' ? (v / 25.4).toFixed(4) : String(v)), unit = () => (dimStyle().units === 'ftin' ? 'in' : 'mm');
const kgText = (v) => (v === null ? t('cover.none') : weightText(v, 1)), colourText = (k) => [k.finish, k.colour].filter(Boolean).join(', ');
/** Mark, what it is and where, its strip, and what is bought of it; and how many metres of each strip, for who cuts them from a coil. */
function trimTables(C, own) {
  const none = t('cover.none'), hemText = (k) => { const l = (k.hem || []).filter((v) => v > 0).map(tenthText); return l.length ? ', ' + t('clist.hem', { d: l.join(' + ') }) : ''; }, head = (l) => l.map((k) => headText(t('clist.c.' + k, { u: unit() })));
  return { trims: [head(['mark', 'trim', 'where', 'flat', 't', 'label', 'colour', 'need', 'n', 'stock', 'bought.m', 'kg']), ...C.rows.map(({ k, ...r }) => [k.mark, trimName(k.trim, own) + hemText(k), r.edges.map(edgeName).join(', '), k.rib ? none : tenthText(k.flat), thin(k.t), k.label, colourText(k), metersText(r.need, 1), String(r.n), k.rib ? none : lenText(k.stock), k.rib ? none : metersText(r.metres, 1), kgText(r.kg)]), [t('rep.total'), '', '', '', '', '', '', metersText(C.sum.need, 1), String(C.sum.n), '', metersText(C.sum.metres, 1), kgText(C.sum.kg)]],
    widths: [head(['flat', 't', 'label', 'colour', 'marks', 'bought.m', 'kg']), ...C.widths.map((s) => [tenthText(s.flat), thin(s.t), s.label, colourText(s), s.marks.join(', '), metersText(s.metres, 1), kgText(s.kg)])] };
}
/** As the trims: mark, what it is, its strip, and what is bought of it. And the small parts, which are only counted. */
function drainTables(C) {
  const head = (l) => l.map((k) => headText(t('clist.c.' + k, { u: unit() }))), body = (k, r) => [tenthText(k.flat), thin(k.t), k.label, colourText(k), metersText(r.need, 1), String(r.n), lenText(k.stock), metersText(r.metres, 1), kgText(r.kg)], total = (l, wide, title) => { const of = (k) => l.reduce((s, r) => s + (r[k] ?? 0), 0), kg = l.filter((r) => r.kg !== null); return [title, ...Array(wide).fill(''), metersText(of('need'), 1), String(of('n')), '', metersText(of('metres'), 1), kg.length ? kgText(of('kg')) : t('cover.none')]; };
  return { gutters: [head(['mark', 'gutter', 'where', 'flat', 't', 'label', 'colour', 'need.gutter', 'n', 'stock', 'bought.m', 'kg']), ...C.gutters.map(({ k, ...r }) => [k.mark, gutterText(k), r.edges.map((e) => t('drain.edge.' + e)).join(', '), ...body(k, r)]), total(C.gutters, 6, t('rep.total'))],
    downs: [head(['mark', 'down', 'downs', 'flat', 't', 'label', 'colour', 'need.down', 'n', 'stock', 'bought.m', 'kg']), ...C.downs.map(({ k, ...r }) => [k.mark, pipeText(k), String(r.count), ...body(k, r)]), total(C.downs, 6, t('rep.total'))], small: [head(['part', 'n']), ...C.small.map((q) => [t('drain.' + q.what), String(q.n)])] };
}
const drainNotes = (C, trims) => [t('clist.note.gutters'), t('clist.note.gutter-small'), t('clist.note.gutter-hang'), ...(C.gutters.some((r) => r.k.kind === 'k') ? [t('clist.note.gutter-k')] : []), ...(trims ? [t('clist.note.gutter-site')] : []), ...(C.noKg ? [t('clist.note.gutter-blank', { n: C.noKg })] : [])];
function trimNotes(C) {
  const foam = ['in', 'out'].filter((k) => C.close[k] > 0).map((k) => t('clist.foam.' + k, { m: metersText(C.close[k], 1) })); return [t('clist.note.trims'), ...(C.silent.length ? [t('clist.note.trim-screws', { list: C.silent.join(', ') })] : []), ...(C.rib.length ? [t('clist.note.trim-rib', { list: C.rib.join(', ') })] : []), ...(foam.length ? [headText(t('clist.note.foam', { list: foam.join(', ') }))] : [])];
}

function tablesOf(X, g) {
  const C = countCovers(X, g.list), B = countTrims(X, g.list), D = countDrains(X, g.list), O = countOpens(X, g.list), P = countStops(X, g.list), all = whole(X).state.covers || [], names = (l) => l.map((m) => coverName(m.w, all)).join(', '), { sum } = C, held = C.clips.length > 0 || C.theirs.length > 0, decks = g.list.some((m) => m.kind === 'deck'), off = t('clist.not-counted');
  const line = (a, q) => [...a, String(q.n), metersText(q.metres, 1), areaText(q.covered, 1), areaText(q.bought, 1), kgText(q.kg)];
  const sheets = [['mark', 'shape', 't', 'label', 'colour', 'len', 'wide', 'n', 'metres', 'covered', 'bought', 'kg', 'cuts'].map((k) => headText(t('clist.c.' + k, { u: unit() }))),
    ...C.rows.map((r) => [...line([r.k.mark, shapeText(r.k), thin(r.k.t), r.k.label, [r.k.finish, r.k.colour].filter(Boolean).join(', '), lenText(r.k.len), lenText(r.k.wide)], r), cutsText(r.k)]),
    ...(C.rows.length ? [[...line([t('rep.total'), '', '', '', '', '', ''], sum), '']] : [])];
  const screws = [['size', 'use', 'n', 'spare', 'total'].map((k) => t('clist.s.' + (k !== 'size' ? k : held ? 'piece' : decks ? 'fastener' : k))), ...C.clips.map((q) => [t('clist.clip.' + q.kind), t('clist.use.support'), String(q.n), String(q.more), String(q.n + q.more)]), ...(C.theirs.length ? [[t('clist.theirs'), t('clist.use.support'), off, off, off]] : []), ...C.screws.map((q) => [(q.use === 'trim' ? q.size : fastenerText(q.size)) || t('cover.none'), t('clist.use.' + q.use), String(q.n), String(q.more), String(q.n + q.more)]), ...[['support', [...C.nofix, ...C.nosup]], ['side', [...C.nofix.filter((m) => m.laid.columns > 1), ...C.noside]]].flatMap(([use, l]) => (l.length ? [[t('cover.none'), t('clist.use.' + use), t('cover.none'), t('cover.none'), t('cover.none')]] : []))];   // of a deck it is said, and not left out: nobody lays it without
  const sky = C.rows.some((r) => r.k.sky), notes = [...(sky ? [t('sky.step')] : []), ...(sum.noSky ? [skySays(madeOf(X).some((m) => m.sky && m.sky.weight !== null) ? C.rows.filter((r) => r.k.sky && r.kg === null).map((r) => r.k.mark) : null)] : []), ...(sky ? [t('sky.screws')] : []), ...(C.bare.length ? [t('clist.note.bare', { list: names(C.bare) })] : []), ...(C.blank.length ? [t('clist.note.blank', { list: names(C.blank) })] : []), ...(C.uncounted.length ? [t('clist.note.uncounted', { list: names(C.uncounted) })] : []), ...(C.theirs.length ? [t('clist.note.theirs', { list: names(C.theirs) })] : []), ...(C.nofix.length ? [(C.nofix.length < g.list.length ? names(C.nofix) + ': ' : '') + t('deck.nofix')] : []), ...(C.nosup.length ? [t('clist.note.deck-nosup', { list: names(C.nosup) })] : []), ...(C.noside.length ? [t('clist.note.deck-noside', { list: names(C.noside) })] : []), ...(C.over.length ? [t('clist.note.deck-over', { list: C.over.join(', ') })] : []), ...(C.skew.length ? [t('clist.note.deck-skew', { list: names(C.skew) })] : []), ...(C.along.length ? [t('clist.note.deck-along', { list: names(C.along) })] : []), ...(C.screws.some((q) => !DONE.includes(q.size)) ? [t('clist.note.spare', { p: C.spare })] : []), ...(C.clips.length ? [t('clist.note.clips')] : []), t('clist.note.steel'), ...(B ? trimNotes(B) : []), ...(D ? drainNotes(D, B?.rows.some((r) => r.edges.some((e) => /left|right/.test(e)))) : []), ...(P ? stopNotes(P) : []), ...(!decks || g.list.some((m) => m.kind !== 'deck') ? [t('cover.note')] : []), ...(decks ? [t('deck.unchecked')] : [])];
  return { key: g.key, title: g.title, sheets, ...(B ? trimTables(B, whole(X).state.trimShapes) : {}), ...(D ? drainTables(D) : {}), ...(P?.rows.length ? { stops: stopTable(P, { all }) } : {}), ...(O.length ? { opens: [['surface', 'side1', 'side2', 'n', 'treat', 'note'].map((k) => headText(t('clist.c.' + k, { u: unit() }))), ...O.map((q) => [coverName(q.m.w, all), lenText(q.w), lenText(q.h), String(q.n), treatText(q), q.note])] } : {}), screws, clips: held, ...(decks && !held ? { fixing: t('clist.fasteners') } : {}), notes, sum: headText(t('clist.sum', { covered: areaText(sum.covered, 1), bought: areaText(sum.bought, 1), waste: (sum.waste * 100).toFixed(1) })) + ' ' + (sum.kg === null ? t('clist.sum.noweight') : headText(t('clist.sum.weight', { kg: kgText(sum.kg) }))) };
}
export const coverTables = (X, { by = 'all', dims = null } = {}) => withUnits(dims || dimStyle(), () => coverGroups(X, by).map((g) => tablesOf(X, g)));

export function coverCsv(X, o = {}) {
  const T = coverTables(X, o), many = T.length > 1; return sectionsCsv(T.flatMap((g) => [[(many ? g.title + ': ' : '') + t('clist.sheets'), [...g.sheets, [g.sum]]], ...(g.trims ? [[(many ? g.title + ': ' : '') + t('clist.trims'), g.trims], ...(g.widths.length > 1 ? [[(many ? g.title + ': ' : '') + t('clist.widths'), g.widths]] : [])] : []), ...['gutters', 'downs', 'small'].flatMap((k) => (g[k]?.length > 1 ? [[(many ? g.title + ': ' : '') + t('clist.drain.' + k), g[k]]] : [])), ...(g.stops ? [[(many ? g.title + ': ' : '') + t('clist.stops'), g.stops]] : []), ...(g.opens ? [[(many ? g.title + ': ' : '') + t('clist.deck.opens'), g.opens]] : []), ...(g.screws.length > 1 ? [[(many ? g.title + ': ' : '') + (g.fixing || t(g.clips ? 'clist.fixing' : 'clist.screws')), g.screws]] : []), ...(many ? [] : [[t('xlsx.notes'), g.notes.map((s) => [s])]])]).concat(many ? [[t('xlsx.notes'), [...new Set(T.flatMap((g) => g.notes))].map((s) => [s])]] : []));
}
