/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-typ.js — the welds of an assembly sheet, those alike said once with how many they are (the word 'typ' of sheet-says.js). No DOM.
 * A weld of the assembly is in one group and a group has one symbol, so the counts of a sheet add up to its welds. Two welds are alike when all that the model says of them is the same but where they are:
 * the pieces by their marks, the kind of place, kind, size, length, sides, preparation and which way it opens, shop or site, what its tail says, its class, its treatment and its filler metal. What this file does not know
 * tells two welds apart; it never puts them together. AISC Detailing for Steel Construction, 3rd ed., p. 4-29 and 7-42: one symbol with "Typ" in its tail holds for all pieces with that mark on the
 * shipping piece, unless another one is shown.
 *
 *   typGroups(G, { marks, state, weldId, edits, own, shown }) → TY    G: drawings.js assemblyGeometry; edits: the sheetEdits records of the sheet's welds, those of its sheets of symbols with { page };
 *       own: the main part's id; shown: Set of the weldIds whose symbol says another weld than the model
 *     TY.groups    [{ key, welds, n, pair, mark, kin, view, by, away, page, rec, over, tell }]  pair: its welds are two and two, on both faces of a plate, its own or the one it is welded to: the symbol has both sides, and its count is of the places (timesOf); by: a person changed or moved this one, so it is drawn whatever its place; view: where that symbol was;
 *                  page: on which sheet of symbols that was done, where it stays; rec: that record; over: it says another weld; tell: its mark is said too, others being pointed at at the same place
 *     TY.clash     Set of the groups that are drawn and cannot be told from another one, or whose line runs over words: they go to the sheet of symbols
 *     TY.of        Map weld → its group · TY.idOf(w) the id of its symbol, no two alike
 *     TY.kinNotes(words, before) the words for a piece whose welds are not all alike: which of them are the others
 *   strictKey(w, state, asm) → what a weld is, as a text, without its place and its pieces
 *   lookOf(kit, g, w) → what drawWeldSymbol draws: the count in its tail, the flag of one made on site
 *   said(S, TY, g, w)   after its symbol is drawn: its entry in S.marks gets { typ: its count and mark, stands: the keys of all its welds }
 *   claimTyp(TY, G, cuts), inSection(TY, w, letter) → group or null    which lettered section says which
 *   placeTyp(kit, S, TY, tipOf, room) → the groups with no clear place. tipOf(w) → { tip, right, view?, top?, low? } or null
 *   typSheet(kit, { mark, groups, words, before }) → the sheet with the symbols that the assembly sheet has no clear place for, each with its pieces and places
 *   pageOf(id) → which sheet of symbols that is, from 0, or null · spotsOf(G, w) → points on the seam a weld runs along, as G has them; none when its length does not say which seams of its two pieces it has
 *   otherQuality(state, built, marks, row) → the note of an assembly some of whose pieces have welds of another class or treatment than the one that is drawn, or []
 *   plainTail(text, typ) → what the tail says without the count
 */
import { t } from './i18n.js';
import { dot, sub, len, toLocal } from './geom.js';
import { lenText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { crc32 } from './zip.js';
import { weldFrom, drawWeld } from './weld-symbol.js';
import { handTip, seams } from './hand-welds.js';
import { effective } from './weld-list.js';
import { fillerOf } from './weld-filler.js';
import { placedSymbols, sizeOf } from './member-welds.js';
import { itemBox, strokes, through } from './sheet-moves.js';

export const WELDS = ':r7', weldsNo = (mark) => 'A-' + mark + ' W';   // after the assembly's id, as asm-more-sheet.js has ':r3'
/** Which sheet of symbols of its assembly an id is of: 0 the first, or null. */
export const pageOf = (id) => { const q = /^assembly:.*:r7([1-9]\d{0,2})?$/.exec(id); return q ? +(q[1] || 0) : null; };
const fillOf = (state, w, asm) => (state ? fillerOf(state, { hand: w.hand, conn: w.conn, asm }, { field: !!w.field, kind: w.kind }).name : '');
/** What says which weld it is or where, not what: `hand` the id of one put in by hand, `where` its words in a language. */
const PLACE = new Set(['conn', 'between', 'where', 'whereKey', 'hand', 'id', 'key', 'member', 'at', 'tip', 'spot', 'path', 'pathFar', 'open', 'length', 'lineLength', 'zone', 'also', 'gen', 'stair', 'plant']);
const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, round(v[k])])) : v);
const crc = (o) => crc32(new TextEncoder().encode(JSON.stringify(o))).toString(16).toUpperCase().padStart(8, '0');

export function strictKey(w, state = null, asm = null) {
  const q = state ? effective(state, { conn: w.conn || null, asm }) : { cls: '', treatment: '' };
  return JSON.stringify([!!w.hand, ...Object.keys(w).filter((k) => !PLACE.has(k) && w[k] !== undefined && w[k] !== false && w[k] !== null && w[k] !== '').sort().map((k) => [k, round(w[k])]), Math.round(w.length || 0), Math.round(w.lineLength || 0), q.cls, q.treatment, ...[fillOf(state, w, asm)].filter(Boolean)]);
}

/** Of a weld in its assembly: the pieces it joins but for the main one, the kind of place, and its middle along it. */
function placeOf(G, w, half) {
  const on = [...new Set(w.between)].map((id) => G.boxes.find((b) => b.part.id === id)).filter(Boolean), b = on.at(-1), L = G.main.length;
  const pt = w.hand || w.spot ? G.handAt(w) : null, r = (i) => { const v = b.pts.map((q) => q[i]); return [Math.min(...v), Math.max(...v)]; };
  if (!b) return { on, x: pt ? pt[0] : L / 2, side: '', kind: 'self', end: 0 };
  const [x0, x1] = r(0), [u0, u1] = r(1), [v0, v1] = r(2), end = x1 <= 2 ? -1 : x0 >= L - 2 ? 1 : 0, x = pt ? pt[0] : end < 0 ? 0 : end > 0 ? L : (x0 + x1) / 2;
  const kind = end ? 'end' : v0 >= half - 2 ? 'top' : v1 <= -half + 2 ? 'bottom' : 'web', side = kind === 'end' || (u0 + u1) / 2 > -0.5 && (u0 + u1) / 2 < 0.5 ? '' : u0 + u1 < 0 ? 'N' : 'F';
  return { on, b, x, side, kind, end };
}
/** Which way it opens, along the member from its end inward, so that both ends of a beam are alike, and across it as it is; and on which side of its piece a weld put in by hand is, in the piece's own axes. */
function wayOf(G, w, at) {
  const sg = (v) => (Math.abs(v) < 0.1 ? 0 : Math.sign(v)), out = at.end > 0 || (!at.end && at.b && Math.min(...at.b.pts.map((q) => q[0])) + Math.max(...at.b.pts.map((q) => q[0])) > 2 * G.main.length - 60) ? -1 : 1, F = G.main.frame, ax = G.face ? [F.x, F.v.map((n) => -n), F.u] : [F.x, F.u, F.v];
  const open = w.open ? ax.map((a, i) => Math.round(dot(w.open, a) * 10) / 10 * (i ? 1 : out) + 0) : 0;
  if (!w.hand || !at.b) return [open];
  const r = (v) => Math.round((Math.abs(v) + 0.37) / 5), tip = handTip(w), area = (q) => q.length * (q.profile.width || q.profile.depth || 0), least = at.on.reduce((a, c) => (area(c.part) < area(a.part) ? c : a)).part;   // the smaller piece says which of its edges it is; where along the larger one is a place, and places are told, not grouped by
  return [open, ...at.on.map(({ part: q }) => {
    const l = toLocal(q.frame, tip, q.voff || 0); if (q.profile.kind !== 'PL' || q.bends || q.curve || q.shell) return [l.u, l.v].map((v) => (Math.abs(v) < 1 ? 0 : sg(v)) + 0);
    return [...(q === least ? [r(l.x - q.length / 2), r(l.u)] : []), ...(Math.abs(l.v) < 1 ? [] : ax.map((a, k) => Math.round(dot(q.frame.v, a) * Math.sign(l.v) * 5) * (k ? 1 : out) + 0))];   // along which edge, whichever way it is turned, and to which side of the plate
  })];
}

const oneSided = (w) => w.hand && w.kind === 'fillet' && w.sides === 'near' && w.path?.length === 2 && !w.pitch && !w.allRound && !w.tail && !w.sizeFar;
/** Has each of these welds one of the others across the thickness of one of its two plates, along the same edge? */
function bothFaces(G, list, others) {
  const free = new Set(others), plates = (w) => [...new Set(w.between)].map((id) => (id === G.main.id ? G.main : G.boxes.find((q) => q.part.id === id)?.part)).filter((b) => b?.profile.kind === 'PL' && !b.bends && !b.curve && !b.shell);
  const onIt = (w, o, b) => {
    const [p, q] = w.path, [r, s] = len(sub(o.path[0], p)) < len(sub(o.path[1], p)) ? o.path : [o.path[1], o.path[0]], d = sub(r, p), e = sub(s, q), n = len(d);
    return len(sub(d, e)) < 1.5 && n > b.profile.t - 1 && n < b.profile.t + 2 * w.size + 2 && Math.abs(dot(d, b.frame.v)) > 0.98 * n;
  };
  return list.every((w) => { const l = plates(w), mate = [...free].find((o) => o.between.every((id) => w.between.includes(id)) && l.some((b) => onIt(w, o, b))); return !!mate && free.delete(mate); });
}

export function typGroups(G, { marks, state = null, weldId, edits = [], own = G.main.id, shown = null }) {
  const ids = new Map(), seen = new Map(), half = (G.section || G.main.profile).depth / 2, groups = [], by = new Map(), of = new Map(), at = new Map();
  for (const w of G.welds) { const base = weldId(w), n = seen.get(base) || 0; seen.set(base, n + 1); ids.set(w, base + (n ? '#' + n : '')); at.set(w, placeOf(G, w, half)); }
  const recs = new Map(); for (const r of [...edits].sort((a, b) => (a.page === undefined ? 1 : 0) - (b.page === undefined ? 1 : 0))) if (r.kind === 'weld' && (r.over || r.tail || r.ends || r.hide || r.d)) {   // the assembly sheet's own last: it counts before one of the sheet of symbols
    const [, view, ...rest] = r.key.split('|'); recs.set(rest.join('|'), { r, view }); }
  const markOf = (w) => { const l = [...new Set(w.between)].filter((id) => id !== own); return (l.length ? l : [own]).map((id) => marks.partMark.get(id) || '').sort().join(' + '); };
  for (const w of G.welds) {
    const q = at.get(w), rec = recs.get(ids.get(w)), changed = !!rec && !!(rec.r.over || rec.r.tail || rec.r.ends), kin = JSON.stringify([markOf(w), w.between.includes(own), q.kind, w.whereKey || '', w.zone || 0]);
    const base = JSON.stringify([kin, strictKey(w, state, own), wayOf(G, w, q)]), key = base + (changed ? ids.get(w) : '');
    let g = by.get(key); if (!g) { by.set(key, g = { key, base, n0: strictKey(w, state, own), kin, mark: markOf(w), welds: [], view: changed ? rec.view : null, by: changed, away: false, ...(changed ? { rec: rec.r, page: rec.r.page, over: !!rec.r.over && !!shown?.has(weldId(w)) } : {}) }); groups.push(g); }
    g.welds.push(w);
  }
  // the two fillets of a plate, one on each face of it and alike in all: one symbol with both its sides
  for (const g of [...groups]) {
    if (g.by || g.pair || !groups.includes(g) || !g.welds.every(oneSided)) continue;
    const mate = groups.find((o) => o !== g && !o.by && !o.pair && o.kin === g.kin && o.n0 === g.n0 && o.welds.length === g.welds.length && bothFaces(G, g.welds, o.welds));
    if (mate) { g.welds.push(...mate.welds); g.pair = true; g.base += mate.base; g.key += mate.key; groups.splice(groups.indexOf(mate), 1); }
  }
  // one that a person moved stands for its group; of two of them each has the welds nearer to it. One that is hidden stands only when all are
  for (const g of [...groups]) {
    const led = g.by ? [] : g.welds.filter((w) => { const q = recs.get(ids.get(w)); return q && q.r.d && !q.r.hide; }), open = g.welds.filter((w) => !recs.get(ids.get(w))?.r.hide);
    if (!open.length) { const q = recs.get(ids.get(g.welds[0])); g.by = true; g.view = q.view; g.page = q.r.page; continue; }
    if (open.length < g.welds.length && !g.by) g.not = new Set(g.welds.filter((w) => !open.includes(w)));
    if (!led.length) continue;
    const parts = led.map((w) => ({ ...g, key: g.key + ids.get(w), welds: [w], lead: w, by: true, view: recs.get(ids.get(w)).view, page: recs.get(ids.get(w)).r.page }));
    for (const w of g.welds) if (!led.includes(w)) parts.reduce((a, b) => (Math.abs(at.get(b.lead).x - at.get(w).x) < Math.abs(at.get(a.lead).x - at.get(w).x) ? b : a)).welds.push(w);
    groups.splice(groups.indexOf(g), 1, ...parts);
  }
  const same = new Map(); for (const g of groups) { g.n = g.welds.length; for (const w of g.welds) of.set(w, g); (same.get(g.kin) || same.set(g.kin, []).get(g.kin)).push(g); }
  for (const g of groups) if (g.page !== undefined) g.away = true;
  const unlike = (g) => (g.over ? g.key : g.base);   // one that says another weld is not like those it was with
  for (const l of same.values()) l.forEach((g, i) => { g.others = new Set(l.map(unlike)).size - 1; g.region = 'typ_' + crc([g.kin, i]); g.print = [crc(g.base), g.n]; });   // region: the same name when what it says changes, so a revision clouds it
  const spots = (g, before) => { const m = new Map(); for (const w of g.pair ? g.welds.slice(0, g.n / 2) : g.welds) { const q = at.get(w), s = lenText(q.x + before) + (q.side ? ' (' + q.side + '/S)' : ''); m.set(s, { x: q.x, n: (m.get(s)?.n || 0) + 1 }); } return [...m].sort((a, b) => a[1].x - b[1].x).map(([s, q]) => (q.n > 1 ? q.n + ' x ' : '') + s).join(', '); };
  const more = (g, l) => {   // what its symbol does not show and the others have otherwise
    const w = g.welds[0], q = (v) => effective(state || {}, { conn: v.conn || null, asm: own }), unlike = (f) => l.some((o) => String(f(o.welds[0])) !== String(f(w))), out = [];
    if (unlike((v) => Math.round(v.length || 0))) out.push(t('typ.long', { l: lenText(Math.round(w.length || 0)) }));
    if (unlike((v) => !!v.field)) out.push(t(w.field ? 'typ.field' : 'typ.shop'));
    if (unlike((v) => q(v).cls)) out.push(q(w).cls ? t('typ.class', { c: q(w).cls }) : t('typ.class.none'));
    if (unlike((v) => q(v).treatment)) out.push(q(w).treatment || t('typ.treat.none'));
    if (unlike((v) => fillOf(state, v, own))) { const f = fillOf(state, w, own); out.push(f ? t('typ.fill', { f }) : t('typ.fill.none')); }
    return out.length ? ', ' + out.join(', ') : '';
  };
  const kinNotes = (words, before = 0) => [...same.values()].flatMap((all) => {
    const by = new Map(); for (const g of all) { const had = by.get(unlike(g)); by.set(unlike(g), had ? { ...had, welds: [...had.welds, ...g.welds], n: had.n + g.n } : g); }   // those a person moved apart are still alike
    const l = [...by.values()], most = Math.max(...l.map((g) => g.n)), usual = l.filter((g) => g.n === most).length === 1; if (l.length < 2) return [];
    // not told: what every one of those pieces has alike, as the two lines along an angle
    const piece = (w) => [...w.between].sort().join('+'), pieces = new Set(l.flatMap((g) => g.welds.map(piece))), every = (g) => { const n = new Map(); for (const w of g.welds) n.set(piece(w), (n.get(piece(w)) || 0) + 1); return n.size === pieces.size && new Set(n.values()).size === 1; };
    return l.filter((g) => (!usual || g.n < most) && !every(g)).map((g) => t('typ.only', { mark: g.mark, weld: g.over ? t('typ.own') : words(g.welds[0]) + more(g, l), places: spots(g, before) }));
  });
  return { G, clash: new Set(), groups, of, at, idOf: (w) => ids.get(w), kinNotes, spots, more: (g) => more(g, same.get(g.kin)) };
}

/** Class and treatment are given by joint or by piece and take no part in the mark, so equal pieces can differ in them. */
const BY_ASM = new WeakMap();
export function otherQuality(state, built, marks, row) {
  if (row.ids.length < 2 || !state.weldQc || !(state.weldQc.conn || state.weldQc.asm)) return [];
  let by = BY_ASM.get(built.welds); if (by?.marks !== marks) { by = { marks, of: new Map() }; BY_ASM.set(built.welds, by); for (const w of built.welds) { const l = new Set(w.between.map((id) => marks.asmOf.get(id) || id)), [a] = l; if (l.size === 1) (by.of.get(a) || by.of.set(a, []).get(a)).push(w); } }
  const says = (id) => JSON.stringify((by.of.get(id) || []).map((w) => { const q = effective(state, { conn: w.conn || null, asm: id }); return JSON.stringify([w.between.map((p) => marks.partMark.get(p) || '').sort(), w.whereKey || '', w.zone || 0, Math.round(w.length || 0), q.cls, q.treatment]); }).sort()), own = says(row.ids[0]), n = row.ids.slice(1).filter((id) => says(id) !== own).length;
  return n ? [t('typ.qc', { n, total: row.ids.length, mark: row.mark })] : [];
}

/** How many places its symbol stands for: a symbol with both sides says two welds in each. */
export const timesOf = (g) => (g.pair ? g.n / 2 : g.n);
/** "TYP. (8)" with the mark of the piece; the mark alone where another piece with that mark is welded otherwise. */
export const typText = (g) => (timesOf(g) > 1 ? t('mweld.typ', { mark: g.mark, n: timesOf(g) }) : g.others > 0 || g.tell ? g.mark : '');
export function lookOf(kit, g, w) {
  const tail = typText(g), one = weldFrom(w), look = g.pair ? { ...kit.weldLook(w), hand: { ...one, other: { ...one.arrow } } } : !w.hand && w.field ? { hand: { ...one, field: true } } : kit.weldLook(w);
  return { ...look, ...(tail ? { tail } : {}) };
}
export const plainTail = (text, typ) => (typ && text?.endsWith(typ) ? text.slice(0, -typ.length).trim() : text || '');

export function said(S, TY, g, w, from = S.items.length, weldId = null) {
  const m = S.marks.at(-1), view = m.view;
  m.typ = typText(g); m.n = g.n; m.stands = g.welds.map((q) => ['weld', view, TY.idOf(q)].join('|')); m.id = weldId ? weldId(w) : m.id.replace(/#\d+$/, ''); g.done = true;
  S.says(g.region, g.print, from);
}

const shaped = (w) => !!w.groove?.angle;
/** May this weld's symbol be the one of its group? */
const stands = (g, w) => (!g.lead || w === g.lead) && !g.not?.has(w);
/** The groups that the lettered sections say, each in the first one that shows a weld of it. */
export function claimTyp(TY, G, cuts) {
  for (const c of cuts) for (const b of c.boxes) for (const w of G.welds) { const g = TY.of.get(w); if (!g.sec && !g.away && (!g.view || g.view === 'sec:' + c.letter) && stands(g, w) && w.between.includes(b.part.id) && !(w.spot && w.between[1] !== b.part.id)) g.sec = c.letter; }
}
/** Is a weld one of those that this section says? */
export const inSection = (TY, w, letter) => { const g = TY.of.get(w); return g.sec === letter && stands(g, w) ? g : null; };
const SEAMS = new WeakMap(), near = (p, q, d = 1.5) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;
/**
 * Of the seams between two pieces, those that a weld of this length must have. The model gives such a weld its length, not its lines: the seams are taken by their lengths, and only those count that are in
 * every way of making up the length, all of that length together. 454 mm of 191, 191, 36, 36, 36, 36 has both of 191; 72 mm has two of 36, and nobody can say which.
 */
export function surely(all, L) {
  const by = []; for (const s of [...all].sort((a, b) => b.length - a.length)) { const l = by.at(-1); if (l && l[0].length - s.length < 0.7) l.push(s); else by.push([s]); }
  const most = by.slice(0, 7), ways = (want) => { const out = []; let steps = 0; (function add(i, rest, n) { if (++steps > 20000) return; if (i === most.length) { if (Math.abs(rest) <= 3) out.push({ n, off: Math.abs(rest) }); return; } for (let c = 0; c <= most[i].length && rest - c * most[i][0].length > -3.01; c++) add(i + 1, rest - c * most[i][0].length, [...n, c]); })(0, want, []); const least = Math.min(...out.map((q) => q.off)); return steps > 20000 ? [] : out.filter((q) => q.off <= least + 1); };
  const one = ways(L), l = one.length ? one : ways(L / 2);   // a line that stands for both sides of a plate
  return l.length ? most.filter((q, i) => l.every((o) => o.n[i] === q.length)).flat() : [];
}
/** Points on the seams that a weld of a connection or of a stair is sure to run along (surely). */
export function spotsOf(G, w) {
  if (w.hand || w.spot || w.between.length !== 2 || w.between[0] === w.between[1] || G.asBuilt.curve || !w.length) return [];
  if (!SEAMS.has(w)) {
    const [a, b] = w.between.map((id) => (id === G.main.id ? G.main : G.placed.find((p) => p.id === id)));
    SEAMS.set(w, a && b ? surely(seams(a, b), w.length).filter((s) => s.path.length === 2).flatMap(({ path: [p, q] }) => [0.5, 0.3, 0.7].map((f) => p.map((v, i) => v + (q[i] - v) * f))) : []);
  }
  return SEAMS.get(w).map(G.at);
}
/**
 * Two arrows at one point do not say which weld is which. all: Map group → [{ w, tip, … }] where each could point. A group that has a place without another one keeps to those; one that has none gets places
 * on its own seam, clear of the others'; where there are none it says its mark too (tell). to(p) → { tip, … } of a point of G; d: how near is the same place.
 */
function toldApart(G, all, to, d = 1.5, ends = all) {
  const free = (g, l, of) => l.filter((q) => ![...ends.keys()].some((o) => o !== g && of(o).some((p) => near(p.tip, q.tip, d)))), out = new Map([...all].map(([g, l]) => [g, free(g, l, (o) => ends.get(o))])), stuck = [...all.keys()].filter((g) => !out.get(g).length && all.get(g).length);
  const own = new Map(stuck.map((g) => [g, all.get(g).slice(0, 6).flatMap((q) => spotsOf(G, q.w).map((p) => ({ ...q, ...to(p) })))]));
  for (const g of stuck) { const l = free(g, own.get(g), (o) => (own.get(o)?.length ? own.get(o) : ends.get(o))); if (l.length) out.set(g, l); else { out.set(g, all.get(g)); g.tell = true; } }
  return out;
}
/** In a lettered section: out, a Map group → { w, g, at }, with each arrow at a place of its own (toldApart), the one farthest to the right. */
export function apartInSection(G, out) {
  const all = new Map([...out].map(([g, q]) => [g, [{ w: q.w, tip: q.at }]])), told = toldApart(G, all, ([, u, v]) => ({ tip: [u, v] }), 31);   // 31: what 1.5 on paper is at 1:20, the smallest that a section is drawn at
  for (const [g, l] of told) out.get(g).at = l.reduce((a, q) => (q.tip[0] > a.tip[0] + 0.5 ? q : a)).tip;
}
/** After the symbols of a view stand: those that cannot be told from another one there, and with `words` those whose line runs over words. */
export function unclear(S, TY, view, words = false) {
  const mine = S.marks.filter((m) => m.kind === 'weld' && m.stands && m.view === view).map((m) => ({ m, g: TY.groups.find((g) => g.welds.some((w) => TY.idOf(w) === m.key.split('|').slice(2).join('|'))) })).filter((q) => q.g);
  mine.forEach((a, i) => { for (const b of mine.slice(i + 1)) if (a.g !== b.g && near(a.m.tip, b.m.tip) && (a.g.mark === b.g.mark || !typText(a.g) || !typText(b.g))) { const g = b.g.by ? a.g : b.g; if (!g.by) TY.clash.add(g); } });
  if (!words) return;
  const said = S.items.filter((it) => it.k === 'text').map((it) => ({ mk: it.mk, b: itemBox(it) }));
  for (const { m, g } of mine) if (!g.by) { const lead = S.items.find((it) => it.mk === m.key && it.k === 'path' && !it.closed); if (lead && strokes(lead).some(([p, q]) => said.some((o) => o.mk !== m.key && through(p, q, o.b)))) TY.clash.add(g); }
}
/** How much room it needs: also with what a person had it say. */
const roomFor = (kit, g, q) => { const r = g.rec, l = [q, ...(r?.tail ? [{ ...q, look: { ...q.look, tail: r.tail } }] : []), ...(r?.over ? [{ ...q, look: { hand: r.over } }] : [])].map((o) => sizeOf(o, kit)); return [Math.max(...l.map((o) => o[0])), [0, 1].map((k) => Math.max(...l.map((o) => o[1][k])))]; };
export function placeTyp(kit, S, TY, tipOf, room) {
  const left = TY.groups.filter((g) => !g.done && !g.away && !g.sec), one = { ...kit, weldId: TY.idOf }, tips = (l) => l.map((w) => ({ w, at: tipOf(w) })).filter((q) => q.at).map((q) => ({ ...q, tip: q.at.tip })), told = toldApart(TY.G, new Map(left.map((g) => [g, tips(g.welds.filter((w) => stands(g, w)))])), room.to, 1.5, new Map(TY.groups.map((g) => [g, tips(g.welds)])));
  const list = left.map((g) => {
    const seen = told.get(g).map((q) => ({ w: q.w, at: { ...q.at, tip: q.tip } })); if (!seen.length) return null;
    const apart = seen.filter((q, i) => seen.findIndex((o) => Math.hypot(o.at.tip[0] - q.at.tip[0], o.at.tip[1] - q.at.tip[1]) < 1 && (!shaped(q.w) || o.at.right === q.at.right)) === i), pick = apart.length > 4 ? [0, 1, 2, 3].map((i) => apart[Math.round(i * (apart.length - 1) / 3)]) : apart, q = pick[0];
    const only = shaped(q.w) ? pick.filter((o) => o.at.right === q.at.right) : pick;   // a groove's arrow comes from the side it opens to
    const it = { g, view: q.at.view || room.view, w: q.w, tip: q.at.tip, ...(only.length > 1 ? { tips: only.map((o) => o.at.tip), ws: only.map((o) => o.w) } : {}), top: q.at.top ?? room.top, low: q.at.low ?? null, look: lookOf(kit, g, q.w), dir: q.at.right ? 1 : -1 };
    return g.rec ? { ...it, seen: { size: roomFor(kit, g, it) } } : it;
  }).filter(Boolean).sort((a, b) => (b.g.by ? 4 : 0) + (b.w.field ? 2 : 0) + (shaped(b.w) ? 1 : 0) - (a.g.by ? 4 : 0) - (a.w.field ? 2 : 0) - (shaped(a.w) ? 1 : 0));   // what a person changed has its place on this sheet: it finds it first
  const marksFrom = S.marks.length; placedSymbols(S, one, list, { ...room, quick: true }, room.most || 16);
  // what placedSymbols drew: each symbol's entry gets its count
  for (const m of S.marks.slice(marksFrom)) {
    const w = [...TY.of.keys()].find((q) => TY.idOf(q) === m.id), g = TY.of.get(w), items = S.items.filter((it) => it.mk === m.key); m.typ = typText(g); m.n = g.n; m.stands = g.welds.map((q) => ['weld', m.view, TY.idOf(q)].join('|')); m.id = kit.weldId(w); g.done = true;
    S.says(g.region, g.print, S.items.length); S.saying.at(-1).items = items;
  }
  if (room.force) for (const q of list) if (!q.g.done && q.g.by) {   // changed, moved or hidden by a person: it is drawn, and goes where that person put it
    const n = S.items.length; S.inView(q.view, () => S.mark('weld', TY.idOf(q.w), q.tip, () => S.weldSymbol(q.tip, q.w.size, { ...q.look, dir: q.dir }))); said(S, TY, q.g, q.w, n, kit.weldId);
  }
  for (const v of new Set(list.map((q) => q.view))) unclear(S, TY, v);
  return [...TY.groups.filter((g) => !g.done && !g.away && !g.sec), ...TY.clash];
}

export function typSheet(kit, { mark, TY, words, before = 0 }) {
  const out = [], { w: W, h: H } = kit.SHEET, title = t('typ.sheet.title', { mark }), none = { P() {}, C() {}, T() {} }, top = H - 36, foot = Math.max(16, kit.TB.h + 16);
  const rows = TY.groups.filter((g) => g.away).map((g) => {
    const w = g.lead || g.welds.find((q) => stands(g, q)) || g.welds[0], one = weldFrom(w), look = g.pair ? { ...one, other: { ...one.arrow } } : one, own = [look.tail, typText(g)].filter(Boolean).join(' '), sym = { ...look, ...(w.field ? { field: true } : {}), ...(own ? { tail: own } : {}) };
    const all = [sym, ...(g.rec?.tail ? [{ ...sym, tail: g.rec.tail }] : []), ...(g.rec?.over ? [g.rec.over] : [])].map((q) => drawWeld(none, { tips: [], knee: [0, 0], dir: 1, h: 2 }, q)), b = { x0: Math.min(...all.map((q) => q.x0)), x1: Math.max(...all.map((q) => q.x1)), y0: Math.min(...all.map((q) => q.y0)), y1: Math.max(...all.map((q) => q.y1)) }, tx = Math.max(26 + b.x1 - b.x0 + 8, 90), places = TY.spots(g, before);
    const say = ((g.over ? g.mark + ': ' + t('typ.own') : words(w) + TY.more(g)) + ': ' + t(g.pair ? 'typ.at.both' : 'typ.at', { n: timesOf(g), places })).split(' ').reduce((l, s) => { const last = l.at(-1); if (last && textWidth(last + ' ' + s, 2.4) <= W - 16 - tx) l[l.length - 1] = last + ' ' + s; else l.push(s); return l; }, []);
    return { g, w, sym, b, tx, say, places, tall: Math.max(b.y1 - b.y0, say.length * 4) + 5 };
  });
  // one that a person changed stays on the page where that was done; the others fill the pages in their order
  const kept = new Map(); for (const r of rows) if (r.g.page !== undefined) (kept.get(r.g.page) || kept.set(r.g.page, []).get(r.g.page)).push(r);
  const rest = rows.filter((r) => r.g.page === undefined);
  for (let k = 0; rest.length || kept.size; k = rest.length ? k + 1 : Math.min(...kept.keys())) {
    const on = kept.get(k) || []; kept.delete(k); let y = top - on.reduce((a, r) => a + r.tall, 0);
    while (rest.length && (y - rest[0].tall >= foot || !on.length)) { y -= rest[0].tall; on.push(rest.shift()); }
    if (!on.length) continue;
    const S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(title, 22, H - 18, 4.2, { bold: true }); S.T(t('typ.sheet.how'), 22, H - 26, 2.4); y = top;
    out.push({ id: 'assembly:' + mark + WELDS + (k || ''), kind: 'assembly', number: weldsNo(mark) + (k ? k + 1 : ''), title, scale: '—', S, sortKey: 0 });
    for (const { g, w, sym, b, tx, say, places, tall } of on.sort((p, q) => rows.indexOf(p) - rows.indexOf(q))) {
      const n = S.items.length, x = 26 - b.x0, ky = y - b.y1; S.mark('weld', TY.idOf(w), [x, ky], () => { drawWeld(S, { tips: [], knee: [x, ky], dir: 1, h: 2 }, sym); S.welds.push({ x, y: ky, size: w.size }); }); said(S, TY, g, w, n, kit.weldId);
      Object.assign(S.marks.at(-1), { bare: true, place: places.split(', ')[0] });   // a symbol without an arrow: which weld it is about is said in words
      say.forEach((q, i) => S.T(q, tx, y - 3 - 4 * i, 2.4)); y -= tall;
    }
  }
  return out;
}
