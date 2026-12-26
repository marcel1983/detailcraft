/* SPDX-License-Identifier: Apache-2.0 */
/**
 * site-bolts.js — the bolts that are put in on site, by the place they go to, and how many of each size to send with some to spare. No DOM.
 *
 *   jointPlaces(X) → { list, of }            X: { state, built, marks }. list: boltJoints (bolt-joints.js) with { joined: the marks of what it holds, place: on the grid, level: its name or null, z }
 *                                            of a joint between members the place is that of the joint's own name (conn-names.js), of any other the middle of its bolts, or the grids of the column among
 *                                            what they hold. of: Map(bolt → its joint). Kept while the model is the same.
 *                                            With holes, for some of the bolts: built with only those, and their boltedHoles(); not kept
 *   levelText(joint) → the level's name, or how high it is
 *   siteBolts(X, { spare }) → { rows, total, count, spare }
 *     rows   [{ joint, level, place, joined, item: 'bolt' | 'rod', d, length, grade, std?, tight, n }] a size of a joint each, by level, place and what is joined; the anchor rods after all the others.
 *            Every bolt of the model that is not put in at the shop (`shop`) is in one row, and once: one that holds a beam at each side of a web has the three marks
 *     total  [{ item, d, l, g, n, more }] of prod-part.js boltRows, made of all of them at once: spares are of each size, not of each joint; the nuts and washers with them, those of rods without a bolt too
 *     count  { site, rods, shop, all, shared: held at two sides of a web, loose: with no nut in the model, none: through no piece, plain: with no tightening said }
 *   heights(joints) → Map(levelText → the lowest height it is said of), what goes by level is put in order with
 *   siteTables(R) → { rows, total: [[text]] header first, numeric: { rows, total }, notes }      in the units in use
 *   sitePages(R) → [T, T]      the same for paper: what orep-pages.js pagesOf takes, how many to send first, then by place under a line for each level, the anchor rods last
 *   sparePercent(state) → what the project says (sheet-says.js siteSpare), or SPARE
 * Which bolts go on site is not worked out here: the joints say what is bolted at the shop.
 */
import { t } from './i18n.js';
import { boltJoints } from './bolt-joints.js';
import { jointAt, levelAt } from './conn-names.js';
import { placeOf } from './site-places.js';
import { membersOf } from './conn-kinds.js';
import { boltRows } from './prod-part.js';
import { hardwareOf } from './fasteners.js';
import { looseNuts } from './gen-shop.js';
import { tightWord } from './slot-notes.js';
import { lenText, sizeText, headText } from './dim-style.js';
import { boltLen, rowLen } from './bolt-text.js';

export const SPARE = 2, SPARE_MAX = 20;
const KEPT = new WeakMap(), byWord = new Intl.Collator('en', { numeric: true }).compare;

export function jointPlaces({ state, built, marks }, holes = undefined) {
  const had = !holes && KEPT.get(built); if (had && had.marks === marks && had.state === state) return had.out;
  const members = new Map(state.members.map((m) => [m.id, m])), conns = new Map(state.connections.map((c) => [c.id, c])), look = { member: (id) => members.get(id) || null, connection: (id) => conns.get(id) || null }, of = new Map();
  const markOf = (id) => marks.asmMark.get(id) || marks.partMark.get(id) || '';
  // those through nothing are one joint there; here each by itself, where it is
  const list = boltJoints({ built, marks, holes }).flatMap((g) => (g.key === 'none' ? g.bolts.map((b, i) => ({ ...g, key: 'none' + (i ? '#' + (i + 1) : ''), bolts: [b], at: b.head })) : [g])).map((g) => {
    const c = g.conn && conns.get(g.conn), ids = g.pieces.length || !c ? g.pieces : [...new Set(membersOf(c).map((id) => marks.asmOf.get(id) || id))];
    let at = c && jointAt(state, c, look);
    if (!at) { const col = ids.map((id) => built.byId.get(id)).find((p) => p?.type === 'column'), m = col && (members.get(col.member ?? col.id) || col), p = m && Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1]) < 1 ? [m.start[0], m.start[1], g.at[2]] : g.at; at = { place: placeOf(state, p, p), level: levelAt(state, g.at[2]), z: g.at[2] }; }
    const q = { ...g, joined: ids.map(markOf).filter(Boolean).sort(byWord).join(' / '), place: at.place, level: at.level?.name ?? null, z: at.level ? at.level.z : at.z }; for (const b of g.bolts) of.set(b, q); return q;
  });
  const out = { list, of }; if (!holes) KEPT.set(built, { marks, state, out }); return out;
}
export const levelText = (q) => q.level ?? lenText(Math.round(q.z));
/** The lowest height each text of levelText is said of: two joints that read the same are at one height, and the order goes by it. */
export function heights(list) { const m = new Map(); for (const q of list) { const k = levelText(q), had = m.get(k); if (had === undefined || q.z < had) m.set(k, q.z); } return m; }
export const sparePercent = (state) => state.sheetSetup?.siteSpare ?? SPARE;

export function siteBolts(X, { spare = sparePercent(X.state) } = {}) {
  const { built } = X, rows = [], site = built.bolts.filter((b) => !b.shop), isRod = (b) => b.kind === 'ANCHORBOLT';
  const all = jointPlaces(X).list, high = heights(all), list = [...all].sort((a, b) => high.get(levelText(a)) - high.get(levelText(b)) || byWord(a.place, b.place) || byWord(a.joined, b.joined));
  for (const g of list) {
    const by = new Map();
    for (const b of g.bolts) if (!b.shop) { const k = [b.kind, b.d, b.length, b.grade, b.tight || 0, b.std ? 1 : 0].join('|'), had = by.get(k); if (had) had.n++; else by.set(k, { joint: g, level: g.level, place: g.place, joined: g.joined, item: isRod(b) ? 'rod' : 'bolt', kind: b.kind, d: b.d, length: b.length, grade: b.grade || '', ...(b.std ? { std: 1 } : {}), tight: b.tight || 0, n: 1 }); }
    rows.push(...[...by.values()].sort((a, b) => a.d - b.d || a.length - b.length || byWord(a.grade, b.grade)));
  }
  const more = (n) => Math.max(0, Math.ceil(n * spare / 100 - 1e-9)), num = (test) => site.reduce((s, b) => s + (test(b) ? 1 : 0), 0);
  return {
    rows: [...rows.filter((r) => r.item !== 'rod'), ...rows.filter((r) => r.item === 'rod')], spare,
    total: [...boltRows(site, spare), ...looseNuts(built).map((q) => ({ item: (q.of || 'sag') + '.' + q.item, d: q.d, l: null, g: '', n: q.count + more(q.count), more: more(q.count) }))],
    count: { site: site.length, rods: num(isRod), shop: built.bolts.length - site.length, all: built.bolts.length, shared: num((b) => b.also), loose: num((b) => !hardwareOf(b).nuts), none: list.filter((g) => !g.pieces.length).reduce((s, g) => s + g.bolts.filter((b) => !b.shop).length, 0), plain: num((b) => !isRod(b) && !tightWord(b.tight)) },
  };
}

const itemWord = (k) => t(k === 'bolt' ? 'marks.bolt' : k === 'rod' ? 'marks.anchor-rod' : 'fast.' + k);
export function siteTables(R) {
  const head = (l) => l.map((k) => headText(t(k))), { count: n } = R;
  return {
    rows: [head(['sbolt.c.level', 'sbolt.c.place', 'sbolt.c.joined', 'marks.col.fastener', 'marks.col.diameter', 'marks.col.length', 'marks.col.grade', 'sbolt.c.tight', 'marks.col.count']),
      ...R.rows.map((r) => [levelText(r.joint), r.place, r.joined, itemWord(r.item), sizeText(r.d), boltLen(r), r.grade, tightWord(r.tight), String(r.n)])],
    total: [head(['marks.col.fastener', 'marks.col.diameter', 'marks.col.length', 'marks.col.grade', 'sbolt.c.model', 'sbolt.c.spare', 'sbolt.c.send']),
      ...R.total.map((q) => [itemWord(q.item), sizeText(q.d), q.l === null ? '' : rowLen(q), q.g, String(q.n - q.more), String(q.more), String(q.n)])],
    numeric: { rows: [4, 5, 8], total: [1, 2, 4, 5, 6] },
    notes: [...(n.loose ? [t('sbolt.note.bare', { n: n.loose })] : []), t('sbolt.note.spare', { p: R.spare }), t('sbolt.note.level'), ...(n.shop ? [t('sbolt.note.shop', { n: n.shop })] : []), ...(n.shared ? [t('sbolt.note.shared', { n: n.shared })] : []), ...(n.plain ? [t('sbolt.note.tight', { n: n.plain })] : []), ...(n.none ? [t('sbolt.note.none', { n: n.none })] : [])],
  };
}
/** Text tables as orep-pages.js wants them; lines: { group } | { row } | { total, row }. */
const paged = (title, head, numeric, lines, notes = []) => ({ title, sub: [], notes, count: lines.length, cols: head.map((h, i) => ({ f: 'x', type: numeric.includes(i) ? 'q' : 's', head: h, xhead: h, num: numeric.includes(i), al: numeric.includes(i) ? 'r' : 'l', w: null, dec: null, sum: false })),
  items: lines.map((l) => (l.group !== undefined ? { k: 'group', level: 0, text: l.group } : { k: l.total ? 'total' : 'row', level: 0, text: l.total || '', at: 0, cells: l.row, raws: l.row.map(() => null) })) });
export function sitePages(R) {
  const T = siteTables(R), rows = [], cut = (r) => r.slice(1); let was = null;
  R.rows.forEach((r, i) => { const g = (r.item === 'rod' ? t('sbolt.rods') + ': ' : '') + (r.level ?? t('sbolt.high', { z: levelText(r.joint) })); if (g !== was) rows.push({ group: was = g }); rows.push({ row: cut(T.rows[i + 1]) }); });
  if (rows.length) rows.push({ total: t('sbolt.all'), row: ['', '', '', '', '', '', '', String(R.count.site)] });
  return [paged(t('sbolt.title') + ': ' + t('sbolt.t.total'), T.total[0], T.numeric.total, T.total.slice(1).map((row) => ({ row })), T.notes), paged(t('sbolt.t.rows'), cut(T.rows[0]), T.numeric.rows.map((i) => i - 1), rows)];
}
