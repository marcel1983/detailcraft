/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-typ.js — the welds of an assembly sheet, those alike said once with how many they are (the word 'typ' of sheet-says.js). No DOM.
 * A weld of the assembly is in one group and a group has one symbol, so the counts of a sheet add up to its welds. Two welds are alike when all that the model says of them is the same but where they are:
 * the pieces by their marks, the kind of place, kind, size, length, sides, preparation and which way it opens, shop or site, what its tail says, its class and its treatment. What this file does not know
 * tells two welds apart; it never puts them together. AISC Detailing for Steel Construction, 3rd ed., p. 4-29 and 7-42: one symbol with "Typ" in its tail holds for all pieces with that mark on the
 * shipping piece, unless another one is shown.
 *
 *   typGroups(G, { marks, state, weldId, edits, own }) → TY    G: drawings.js assemblyGeometry; edits: the sheetEdits records of the sheet's welds; own: the main part's id
 *     TY.groups    [{ key, welds, n, pair, mark, kin, view, by, away }]  pair: its welds are two and two, on both faces of a plate, its own or the one it is welded to: the symbol has both sides, and its count is of the places (timesOf); by: a person changed or moved this one, so it is drawn whatever its place; view: where that symbol was
 *     TY.of        Map weld → its group · TY.idOf(w) the id of its symbol, no two alike
 *     TY.kinNotes(words, before) the words for a piece whose welds are not all alike: which of them are the others
 *   strictKey(w, state, asm) → what a weld is, as a text, without its place and its pieces
 *   lookOf(kit, g, w) → what drawWeldSymbol draws: the count in its tail, the flag of one made on site
 *   said(S, TY, g, w)   after its symbol is drawn: its entry in S.marks gets { typ: its count and mark, stands: the keys of all its welds }
 *   claimTyp(TY, G, cuts), inSection(TY, w, letter) → group or null    which lettered section says which
 *   placeTyp(kit, S, TY, tipOf, room) → the groups with no clear place. tipOf(w) → { tip, right, view?, top?, low? } or null
 *   typSheet(kit, { mark, groups, words, before }) → the sheet with the symbols that the assembly sheet has no clear place for, each with its pieces and places
 *   plainTail(text, typ) → what the tail says without the count
 */
import { t } from './i18n.js';
import { dot, sub, len, toLocal } from './geom.js';
import { lenText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { crc32 } from './zip.js';
import { weldFrom, drawWeld } from './weld-symbol.js';
import { handTip } from './hand-welds.js';
import { effective } from './weld-list.js';
import { placedSymbols } from './member-welds.js';

export const WELDS = ':r7', weldsNo = (mark) => 'A-' + mark + ' W';   // after the assembly's id, as asm-more-sheet.js has ':r3'
/** What says which weld it is or where, not what: `hand` the id of one put in by hand, `where` its words in a language. */
const PLACE = new Set(['conn', 'between', 'where', 'whereKey', 'hand', 'id', 'key', 'member', 'at', 'tip', 'spot', 'path', 'pathFar', 'open', 'length', 'lineLength', 'zone', 'also', 'gen', 'stair', 'plant']);
const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, round(v[k])])) : v);
const crc = (o) => crc32(new TextEncoder().encode(JSON.stringify(o))).toString(16).toUpperCase().padStart(8, '0');

export function strictKey(w, state = null, asm = null) {
  const q = state ? effective(state, { conn: w.conn || null, asm }) : { cls: '', treatment: '' };
  return JSON.stringify([!!w.hand, ...Object.keys(w).filter((k) => !PLACE.has(k) && w[k] !== undefined && w[k] !== false && w[k] !== null && w[k] !== '').sort().map((k) => [k, round(w[k])]), Math.round(w.length || 0), Math.round(w.lineLength || 0), q.cls, q.treatment]);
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

export function typGroups(G, { marks, state = null, weldId, edits = [], own = G.main.id }) {
  const ids = new Map(), seen = new Map(), half = (G.section || G.main.profile).depth / 2, groups = [], by = new Map(), of = new Map(), at = new Map();
  for (const w of G.welds) { const base = weldId(w), n = seen.get(base) || 0; seen.set(base, n + 1); ids.set(w, base + (n ? '#' + n : '')); at.set(w, placeOf(G, w, half)); }
  const recs = new Map(); for (const r of edits) if (r.kind === 'weld') { const [, view, ...rest] = r.key.split('|'); recs.set(rest.join('|'), { r, view }); }
  const markOf = (w) => { const l = [...new Set(w.between)].filter((id) => id !== own); return (l.length ? l : [own]).map((id) => marks.partMark.get(id) || '').sort().join(' + '); };
  for (const w of G.welds) {
    const q = at.get(w), rec = recs.get(ids.get(w)), changed = !!rec && !!(rec.r.over || rec.r.tail || rec.r.ends), kin = JSON.stringify([markOf(w), w.between.includes(own), q.kind, w.whereKey || '', w.zone || 0]);
    const base = JSON.stringify([kin, strictKey(w, state, own), wayOf(G, w, q)]), key = base + (changed ? ids.get(w) : '');
    let g = by.get(key); if (!g) { by.set(key, g = { key, base, n0: strictKey(w, state, own), kin, mark: markOf(w), welds: [], view: changed ? rec.view : null, by: changed, away: false }); groups.push(g); }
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
    if (!open.length) { g.by = true; g.view = recs.get(ids.get(g.welds[0])).view; continue; }
    if (open.length < g.welds.length && !g.by) g.not = new Set(g.welds.filter((w) => !open.includes(w)));
    if (!led.length) continue;
    const parts = led.map((w) => ({ ...g, key: g.key + ids.get(w), welds: [w], lead: w, by: true, view: recs.get(ids.get(w)).view }));
    for (const w of g.welds) if (!led.includes(w)) parts.reduce((a, b) => (Math.abs(at.get(b.lead).x - at.get(w).x) < Math.abs(at.get(a.lead).x - at.get(w).x) ? b : a)).welds.push(w);
    groups.splice(groups.indexOf(g), 1, ...parts);
  }
  const same = new Map(); for (const g of groups) { g.n = g.welds.length; for (const w of g.welds) of.set(w, g); (same.get(g.kin) || same.set(g.kin, []).get(g.kin)).push(g); }
  for (const l of same.values()) l.forEach((g, i) => { g.others = new Set(l.map((o) => o.base)).size - 1; g.region = 'typ_' + crc([g.kin, i]); g.print = [crc(g.base), g.n]; });   // region: the same name when what it says changes, so a revision clouds it
  const spots = (g, before) => { const m = new Map(); for (const w of g.pair ? g.welds.slice(0, g.n / 2) : g.welds) { const q = at.get(w), s = lenText(q.x + before) + (q.side ? ' (' + q.side + '/S)' : ''); m.set(s, { x: q.x, n: (m.get(s)?.n || 0) + 1 }); } return [...m].sort((a, b) => a[1].x - b[1].x).map(([s, q]) => (q.n > 1 ? q.n + ' x ' : '') + s).join(', '); };
  const more = (g, l) => {   // what its symbol does not show and the others have otherwise
    const w = g.welds[0], q = (v) => effective(state || {}, { conn: v.conn || null, asm: own }), unlike = (f) => l.some((o) => String(f(o.welds[0])) !== String(f(w))), out = [];
    if (unlike((v) => Math.round(v.length || 0))) out.push(t('typ.long', { l: lenText(Math.round(w.length || 0)) }));
    if (unlike((v) => !!v.field)) out.push(t(w.field ? 'typ.field' : 'typ.shop'));
    if (unlike((v) => q(v).cls)) out.push(q(w).cls ? t('typ.class', { c: q(w).cls }) : t('typ.class.none'));
    if (unlike((v) => q(v).treatment)) out.push(q(w).treatment || t('typ.treat.none'));
    return out.length ? ', ' + out.join(', ') : '';
  };
  const kinNotes = (words, before = 0) => [...same.values()].flatMap((all) => {
    const by = new Map(); for (const g of all) { const had = by.get(g.base); by.set(g.base, had ? { ...had, welds: [...had.welds, ...g.welds], n: had.n + g.n } : g); }   // those a person moved apart are still alike
    const l = [...by.values()], most = Math.max(...l.map((g) => g.n)), usual = l.filter((g) => g.n === most).length === 1; if (l.length < 2) return [];
    // not told: what every one of those pieces has alike, as the two lines along an angle
    const piece = (w) => [...w.between].sort().join('+'), pieces = new Set(l.flatMap((g) => g.welds.map(piece))), every = (g) => { const n = new Map(); for (const w of g.welds) n.set(piece(w), (n.get(piece(w)) || 0) + 1); return n.size === pieces.size && new Set(n.values()).size === 1; };
    return l.filter((g) => (!usual || g.n < most) && !every(g)).map((g) => t('typ.only', { mark: g.mark, weld: words(g.welds[0]) + more(g, l), places: spots(g, before) }));
  });
  return { groups, of, at, idOf: (w) => ids.get(w), kinNotes, spots, more: (g) => more(g, same.get(g.kin)) };
}

/** How many places its symbol stands for: a symbol with both sides says two welds in each. */
export const timesOf = (g) => (g.pair ? g.n / 2 : g.n);
/** "TYP. (8)" with the mark of the piece; the mark alone where another piece with that mark is welded otherwise. */
export const typText = (g) => (timesOf(g) > 1 ? t('mweld.typ', { mark: g.mark, n: timesOf(g) }) : g.others > 0 ? g.mark : '');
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
export function placeTyp(kit, S, TY, tipOf, room) {
  const left = TY.groups.filter((g) => !g.done && !g.away && !g.sec), one = { ...kit, weldId: TY.idOf }, ends = new Map(TY.groups.map((g) => [g, g.welds.map((w) => tipOf(w)?.tip).filter(Boolean)])), list = left.map((g) => {
    const all = g.welds.filter((w) => stands(g, w)).map((w) => ({ w, at: tipOf(w) })).filter((q) => q.at); if (!all.length) return null;
    // two arrows at one point do not say which is which: where it can, it points at a place that no other group has
    const alone = all.filter((q) => ![...ends].some(([o, l]) => o !== g && l.some((p) => Math.hypot(p[0] - q.at.tip[0], p[1] - q.at.tip[1]) < 1.5))), seen = alone.length ? alone : all;
    const apart = seen.filter((q, i) => seen.findIndex((o) => Math.hypot(o.at.tip[0] - q.at.tip[0], o.at.tip[1] - q.at.tip[1]) < 1 && (!shaped(q.w) || o.at.right === q.at.right)) === i), pick = apart.length > 4 ? [0, 1, 2, 3].map((i) => apart[Math.round(i * (apart.length - 1) / 3)]) : apart, q = pick[0];
    const only = shaped(q.w) ? pick.filter((o) => o.at.right === q.at.right) : pick;   // a groove's arrow comes from the side it opens to
    return { g, view: q.at.view || room.view, w: q.w, tip: q.at.tip, ...(only.length > 1 ? { tips: only.map((o) => o.at.tip), ws: only.map((o) => o.w) } : {}), top: q.at.top ?? room.top, low: q.at.low ?? null, look: lookOf(kit, g, q.w), dir: q.at.right ? 1 : -1 };
  }).filter(Boolean).sort((a, b) => (b.w.field ? 2 : 0) + (shaped(b.w) ? 1 : 0) - (a.w.field ? 2 : 0) - (shaped(a.w) ? 1 : 0));
  const marksFrom = S.marks.length; placedSymbols(S, one, list, { ...room, quick: true }, room.most || 16);
  // what placedSymbols drew: each symbol's entry gets its count
  for (const m of S.marks.slice(marksFrom)) {
    const w = [...TY.of.keys()].find((q) => TY.idOf(q) === m.id), g = TY.of.get(w), items = S.items.filter((it) => it.mk === m.key); m.typ = typText(g); m.n = g.n; m.stands = g.welds.map((q) => ['weld', m.view, TY.idOf(q)].join('|')); m.id = kit.weldId(w); g.done = true;
    S.says(g.region, g.print, S.items.length); S.saying.at(-1).items = items;
  }
  if (room.force) for (const q of list) if (!q.g.done && q.g.by) {   // changed, moved or hidden by a person: it is drawn, and goes where that person put it
    const n = S.items.length; S.inView(q.view, () => S.mark('weld', TY.idOf(q.w), q.tip, () => S.weldSymbol(q.tip, q.w.size, { ...q.look, dir: q.dir }))); said(S, TY, q.g, q.w, n, kit.weldId);
  }
  return TY.groups.filter((g) => !g.done && !g.away && !g.sec);
}

export function typSheet(kit, { mark, TY, words, before = 0 }) {
  const out = [], { w: W, h: H } = kit.SHEET, rows = TY.groups.filter((g) => g.away), title = t('typ.sheet.title', { mark }); let S = null, y = 0;
  const page = () => { S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(title, 22, H - 18, 4.2, { bold: true }); S.T(t('typ.sheet.how'), 22, H - 26, 2.4); y = H - 36; const k = out.length; out.push({ id: 'assembly:' + mark + WELDS + (k || ''), kind: 'assembly', number: weldsNo(mark) + (k ? k + 1 : ''), title, scale: '—', S, sortKey: 0 }); };
  page();
  for (const g of rows) {
    const w = g.welds[0], one = weldFrom(w), look = g.pair ? { ...one, other: { ...one.arrow } } : one, own = [look.tail, typText(g)].filter(Boolean).join(' '), sym = { ...look, ...(w.field ? { field: true } : {}), ...(own ? { tail: own } : {}) }, none = { P() {}, C() {}, T() {} }, b = drawWeld(none, { tips: [], knee: [0, 0], dir: 1, h: 2 }, sym), x = 26 - b.x0, tx = Math.max(26 + b.x1 - b.x0 + 8, 90);
    const say = (words(w) + TY.more(g) + ': ' + t(g.pair ? 'typ.at.both' : 'typ.at', { n: timesOf(g), places: TY.spots(g, before) })).split(' ').reduce((l, s) => { const last = l.at(-1); if (last && textWidth(last + ' ' + s, 2.4) <= W - 16 - tx) l[l.length - 1] = last + ' ' + s; else l.push(s); return l; }, []), tall = Math.max(b.y1 - b.y0, say.length * 4) + 5;
    if (y - tall < Math.max(16, kit.TB.h + 16)) page();
    const n = S.items.length, ky = y - b.y1; S.mark('weld', TY.idOf(w), [x, ky], () => { drawWeld(S, { tips: [], knee: [x, ky], dir: 1, h: 2 }, sym); S.welds.push({ x, y: ky, size: w.size }); }); said(S, TY, g, w, n, kit.weldId);
    say.forEach((q, i) => S.T(q, tx, y - 3 - 4 * i, 2.4)); y -= tall;
  }
  return out;
}
