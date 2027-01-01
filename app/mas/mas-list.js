/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-list.js — the lists of walls of block or brick: pieces, cuts, what is bought, mortar; and what the Problems panel says of them. No DOM.
 *
 *   wallsOf(X) → [w]                       X: { state, built? } of the job, or of a part of it (scope.js): the walls that are in it
 *   masonryGroups(X, by) → [{ key, title, list: [w] }]      by: BY 'all' | 'wall' | 'phase'
 *   countWalls(list, walls) → {            walls: those of the whole job, which the places of castillos hang on (confined.js)
 *        { rows, cuts, buy, m2, mortar, unsaid }
 *     rows     [{ w, whole, half, cut, m2, cuts }] one for each wall        cuts     [{ piece, l, h, n }]
 *     buy      [{ piece, whole, half, cut, n: how many are laid, waste: has one of its walls some, order }]     a half counts as a piece of its own, a cut one takes a whole piece, and nothing is used twice
 *     mortar   m³ with its waste, of the walls that say how much they take, or null: none does             unsaid   [w] those that do not
 *   masonryTables(X, { by, dims }) → [{ key, title, walls, cuts, buy, concrete?: of confined walls: [[text]] header first, notes: [text] }]      numeric: NUMERIC      in the units of the drawings
 *   masonryCsv(X, o) → text
 *   cornersIn(walls) → [[w, v]]            those that stand in one another, or NEAR at most apart in plan, over a common height: their corner is not worked out, and the pieces of it are in both counts; but for two confined ones (confined.js solved)
 *   masonryProblems(state) → [{ code: 'mas-corner' | 'mas-fill' | 'mas-small' | those of confined.js confinedProblems, ids, text }]       all of them are notes
 *
 * Counted for buying, and not in any weight. Each list begins with what is not checked.
 */
import { t } from '../i18n.js';
import { withUnits, dimStyle, lenText, tenthText, areaText, headText, unitText } from '../dim-style.js';
import { sectionsCsv } from '../csv.js';
import { phaseTitle } from '../report.js';
import { footprint } from '../gwall.js';
import { bodyOf } from './mas-rec.js';
import { countOf, layOf, smallOf } from './mas-lay.js';
import { toVerify } from './mas-pieces.js';
import { masName, pieceText, mortarText } from './mas-words.js';
import { confinedCount, confinedSmall, confinedFill, confinedQty, confinedProblems, solved } from './confined.js';   // with castillos and dalas
import { codeNotes } from './confined-words.js';

export const BY = Object.freeze(['all', 'wall', 'phase']), NUMERIC = Object.freeze({ walls: [2, 3, 4, 5], cuts: [1, 2, 3], buy: [1, 2, 3, 4, 6], concrete: [1, 3, 4, 5, 6] }), NEAR = 20;
const all = (X) => (X.built?.whole?.state || X.state).masonry || [], YD3 = 0.764554857984, isConf = (w) => w.way === 'confined', open = (walls) => cornersIn(walls).filter(([a, b]) => !solved(a, b, walls));
export const wallsOf = (X) => X.state.masonry || [];

export function masonryGroups(X, by = 'all') {
  const list = wallsOf(X); if (by === 'wall') return list.map((w) => ({ key: w.id, title: masName(w, all(X)), list: [w] }));
  if (by !== 'phase') return [{ key: 'all', title: t('clist.all'), list }];
  const phases = new Map(); for (const w of list) { const n = w.phase || 1; (phases.get(n) || phases.set(n, []).get(n)).push(w); }
  return [...phases].sort((a, b) => a[0] - b[0]).map(([n, l]) => ({ key: String(n), title: phaseTitle((X.state.phases || []).find((p) => p.n === n) || { n, name: '' }), list: l }));
}

const pieceKey = ({ l, h, t: d, key }) => JSON.stringify([key || '', d, h, l]);
export function countWalls(list, walls = list) {
  const buy = new Map(), cuts = new Map(), unsaid = []; let m2 = 0, mortar = null;
  const rows = list.map((w) => {
    const c = isConf(w) ? confinedCount(w, walls) : countOf(w), cut = c.cuts.reduce((s, q) => s + q.n, 0), k = pieceKey(w.piece), waste = (w.waste?.pieces || 0) / 100, b = buy.get(k) || buy.set(k, { piece: w.piece, whole: 0, half: 0, cut: 0, n: 0, waste: false, order: 0 }).get(k);
    b.whole += c.whole; b.half += c.half; b.cut += cut; b.n += c.pieces; b.order += c.pieces * (1 + waste); if (waste) b.waste = true; m2 += c.m2;
    for (const q of c.cuts) { const key = k + q.l + 'x' + q.h, r = cuts.get(key); if (r) r.n += q.n; else cuts.set(key, { piece: w.piece, ...q }); }
    if (c.mortar === null) unsaid.push(w); else mortar = (mortar || 0) + c.mortar * (1 + (w.waste?.mortar || 0) / 100);
    return { w, whole: c.whole, half: c.half, cut, m2: c.m2, cuts: c.cuts };
  });
  return { rows, cuts: [...cuts.values()], buy: [...buy.values()].map((b) => ({ ...b, order: Math.ceil(b.order - 1e-6) })), m2, mortar, unsaid };
}

const head = (l) => l.map((k) => headText(t('mas.c.' + k)));
function tablesOf(X, g) {
  const C = countWalls(g.list, all(X)), conf = g.list.filter(isConf), names = (l) => l.map((w) => masName(w, all(X))).join(', '), sum = (k) => C.rows.reduce((s, r) => s + r[k], 0), extra = [...new Set(g.list.filter((w) => w.mortar).map((w) => w.waste?.mortar || 0))], meet = open(all(X)).filter((p) => p.some((w) => g.list.some((q) => q.id === w.id)));
  const mortar = C.mortar === null ? t('mas.mortar.none') : t('mas.mortar.sum', { v: mortarText(C.mortar) }) + (extra.some((p) => p > 0) ? ' ' + t('mas.mortar.waste', { p: extra.sort((a, b) => a - b).join(' / ') }) : '') + (C.unsaid.length ? ' ' + t('mas.mortar.some', { list: names(C.unsaid) }) : '');
  return { key: g.key, title: g.title,
    walls: [head(['wall', 'piece', 'whole', 'half', 'cut', 'net']), ...C.rows.map((r) => [masName(r.w, all(X)), pieceText(r.w.piece), String(r.whole), String(r.half), String(r.cut), areaText(r.m2)]), ...(C.rows.length > 1 ? [[t('rep.total'), '', String(sum('whole')), String(sum('half')), String(sum('cut')), areaText(C.m2)]] : [])],
    cuts: [head(['piece', 'length', 'height', 'n']), ...C.cuts.map((q) => [pieceText(q.piece), lenText(q.l), lenText(q.h), String(q.n)])],
    buy: [head(['piece', 'whole', 'half', 'cut', 'laid', 'waste', 'order']), ...C.buy.map((b) => [pieceText(b.piece), String(b.whole), String(b.half), String(b.cut), String(b.n), t(b.waste ? 'mas.waste.in' : 'mas.waste.none'), String(b.order)])], ...(conf.length ? { concrete: concreteOf(conf, all(X), dimStyle().units === 'ftin') } : {}),
    notes: [t('mas.limits'), t('mas.list.once'), mortar, ...(meet.length ? [t('mas.list.corner', { list: meet.map((p) => names(p)).join('; ') })] : []), ...(g.list.some((w) => toVerify(w.piece)) ? [t('mas.verify')] : []), t('mas.list.weight'), ...(conf.length ? [t('mas.list.bars'), t('mas.list.teeth'), ...codeNotes(X.built?.whole?.state || X.state)] : [])] };
}
/** Castillos and dalas by type: their number, sides, length, concrete and forms. */
function concreteOf(list, walls, ft) {
  const by = new Map(), sum = (k) => [...by.values()].reduce((s, r) => s + r[k], 0), v = (m3) => (ft ? m3 / YD3 : m3).toFixed(3); for (const w of list) { const q = confinedQty(w, walls); for (const r of q.rows) { const had = by.get(r.type); if (had) for (const k of ['n', 'len', 'm3', 'form']) had[k] += r[k]; else by.set(r.type, { ...r, fc: q.fc }); } }
  const rows = [...by.values()].sort((a, b) => b.type.localeCompare(a.type, 'en', { numeric: true }) * (a.type[0] === b.type[0] ? -1 : 1));   // castillos first
  return [head(['type', 'n', 'size', 'run', 'm3', 'fc', 'form']).map((h) => (ft ? h.replace('m³', 'yd³') : h)), ...rows.map((r) => [r.type, String(r.n), r.size.map(tenthText).join(' × '), lenText(r.len), v(r.m3), String(r.fc), areaText(r.form)]), [t('rep.total'), '', '', '', v(sum('m3')), '', areaText(sum('form'))]];
}
export const masonryTables = (X, { by = 'all', dims = null } = {}) => withUnits(dims || dimStyle(), () => masonryGroups(X, by).map((g) => tablesOf(X, g)));

export function masonryCsv(X, o = {}) {
  const T = masonryTables(X, o), many = T.length > 1, title = (g, k) => (many ? g.title + ': ' : '') + t('mas.list.' + k);
  return sectionsCsv([[t('mas.limits'), []], ...T.flatMap((g) => ['walls', 'cuts', 'buy', 'concrete'].filter((k) => g[k]?.length > 1).map((k) => [title(g, k), g[k]])), [t('xlsx.notes'), [...new Set(T.flatMap((g) => g.notes.slice(1)))].map((s) => [s])]]);
}

// ---------------------------------------------------------------- where two of them meet

/** How far two convex outlines are apart in plan; 0: they touch or stand in one another. */
function apart(P, Q) {
  const sides = (A) => A.map((p, i) => [p, A[(i + 1) % A.length]]), split = ([p, q]) => { const n = [q[1] - p[1], p[0] - q[0]], on = (A) => A.map((r) => r[0] * n[0] + r[1] * n[1]), a = on(P), b = on(Q); return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a); };
  if (![...sides(P), ...sides(Q)].some(split)) return 0;
  const near = (r, [p, q]) => { const d = [q[0] - p[0], q[1] - p[1]], k = Math.max(0, Math.min(1, ((r[0] - p[0]) * d[0] + (r[1] - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); return Math.hypot(r[0] - p[0] - k * d[0], r[1] - p[1] - k * d[1]); };
  return Math.min(...[[P, Q], [Q, P]].flatMap(([A, B]) => A.flatMap((r) => sides(B).map((s) => near(r, s)))));
}
const met = new WeakMap();
export function cornersIn(walls) {
  const had = met.get(walls); if (had) return had;
  const B = walls.map((w) => { const P = footprint(bodyOf(w)), of = (k) => P.map((p) => p[k]); return { w, P, x0: Math.min(...of(0)), x1: Math.max(...of(0)), y0: Math.min(...of(1)), y1: Math.max(...of(1)) }; }).sort((a, b) => a.x0 - b.x0), out = [], at = new Map(walls.map((w, i) => [w, i]));
  B.forEach((a, i) => { for (let k = i + 1; k < B.length && B[k].x0 <= a.x1 + NEAR; k++) { const b = B[k]; if (b.y0 <= a.y1 + NEAR && a.y0 <= b.y1 + NEAR && Math.min(a.w.z1, b.w.z1) - Math.max(a.w.z0, b.w.z0) > 1 && apart(a.P, b.P) <= NEAR) out.push(at.get(a.w) < at.get(b.w) ? [a.w, b.w] : [b.w, a.w]); } });
  out.sort((p, q) => at.get(p[0]) - at.get(q[0]) || at.get(p[1]) - at.get(q[1])); met.set(walls, out); return out;
}

export function masonryProblems(state) {
  const walls = state.masonry || [], name = (w) => masName(w, walls), out = open(walls).map(([a, b]) => ({ code: 'mas-corner', ids: [a.id, b.id], text: t('mas.prob.corner', { a: name(a), b: name(b) }) }));
  for (const w of walls) {
    for (const f of isConf(w) ? confinedFill(w, walls) : layOf(w).fill) { const i = f.over ?? f.under; out.push({ code: 'mas-fill', ids: [w.id], text: unitText(t('mas.prob.fill' + (f.over !== undefined ? '-over' : f.under !== undefined ? '-under' : ''), { wall: name(w), h: lenText(f.h), n: i === undefined ? f.n : i + 1 })) }); }
    for (const l of isConf(w) ? confinedSmall(w, walls) : smallOf(w)) out.push({ code: 'mas-small', ids: [w.id], text: unitText(t('mas.prob.small', { wall: name(w), l: lenText(l) })) });
  }
  if (walls.some(isConf)) out.push(...confinedProblems(walls)); return out;
}
