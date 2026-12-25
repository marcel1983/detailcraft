/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-anchor.js — what a note, a weld symbol or a cut on a sheet holds on to, found again each time the sheets are made. Pure, no DOM.
 *
 *   sheetOf(rec, marks) → the sheet id a record ({ sheet, own?, piece? }) is on now. `own` is the sheet's main part: its present mark names the sheet, so a record follows its
 *       piece when the model is renumbered. `piece` says what that piece is (marks.js print: its form, whatever its marks are). When own is gone, or is another piece than that, the
 *       record is on the sheet of the pieces that are as `piece` says; with none of them, on own's as it is now, or, own being gone, on an id no sheet has: it is on no sheet.
 *       Without own, `sheet` as it was written
 *   rehome(tx, state, { marks, built, after }) → how many records it changed. Called with every edit of the model (model.js `follow`), before it is a step: state as it is now, marks and
 *       built as they were before it, after() → { marks, built } as they will be (without it only what is deleted is seen). It writes `piece` in the records made by the edit, and in those
 *       whose piece the edit changed. What is on the drawing of a piece that is deleted, or that is no more like the others with its mark, or in another phase than they are, goes to one of
 *       those that are as it was. When the drawing is made from another piece than before, its arrows, points in a view, cuts, marks and moved dimensions go to the same places of that one,
 *       which may lie turned over; what cannot be told is listed as lost. A cell of a packed sheet (partSheets) is named by the piece that stays as it was likewise
 *   viewId(kind, part) → the name of a view of a part in a packed sheet's cell (small-part.js): 'part' its face or elevation, 'leg' its flange or other leg, 'sect' its section
 *   mover(kind, from, to, world) → the same places of one piece on another, equal one: { turn, anchor(a) → the anchor there (null: that part has none),
 *       view(id), dim(record), edit(record) → the dimEdits or sheetEdits record with its key there (null: it has no place there), frame(f) }, or null. world: the { built, marks } both are in
 *   resolveAnchor(anchor, viewId, views, ctx) → { ok: true, at: [x, y] paper mm, view, part? } or { ok: false, why }
 *       why: 'view' the view is not on the sheet · 'part' the part is gone and no equal piece stands in its place · 'outside' the part is there but
 *       no longer reaches the point · 'grid' the grid line is gone. An anchor that is not found is an orphan: it is never put on the nearest thing.
 *       A part is the same one by its id; else an equal piece (the same mark, and the same profile and length where the anchor says them: its `piece`) that stands in the same place of the assembly (within 2 mm), or,
 *       on a part's own drawing, in the same way of lying. It must be drilled and cut the same way (`sig`), also turned over: a note on a hole goes to no piece without it.
 *   partAnchor(partId, view, at, ctx, from?) → the ANCHOR of a paper point on a part, at the part's middle in the depth of the view
 *   viewAnchor(view, at) → the ANCHOR of a paper point in a view, for what is not on a part
 *   viewAt(views, at) → the view under a paper point (the smallest), or null
 *   toView(view, world) → the point of the view (its model mm), toPaper(view, m) and toModel(view, at) between that and the paper
 *   layoutSig(part) → how a part is drilled and cut, as 8 hex digits
 *
 *   ctx = { state, built, marks } (sheet-context.js makes it for every set). ANCHOR: see sheet-state.js.
 *   view (sheet.views, made by drawings.js S.view): { id, box, ax, bx, ay, by: the paper place of a view point, as dim-adjust.js frame;
 *     o, R, U: the view's point of a world point w is [(w − o)·R, (w − o)·U]; space: 'world' | 'asm' | 'part', what an anchor's `asm` is measured in;
 *     face: a built-up member seen on its face; ids: the parts drawn in it (null: not known, any); part?(id): the part as this view draws it (a rolled
 *     member is drawn straight); off?(id): how far this view moves a part from its place in the model (world mm) }
 */
import { anchorPlace } from './grids.js';
import { crc32 } from './zip.js';
import { add, sub, dot, toWorld, toLocal } from './geom.js';
import { straight, rolledPoint } from './curve.js';
import { isPartCut, cutForm } from './part-cuts.js';
import { turnsOnto, weldForm } from './marks.js';
import { laysOn, turnOf } from './lies-on.js';
import { handTip } from './hand-welds.js';
import { sigOf } from './dim-adjust.js';

const TOL = 2;   // mm
const r2 = (v) => Math.round(v * 100) / 100 + 0;
const lost = (why) => ({ ok: false, why });
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const OWNED = /^(assembly|shop):([^:]*)(:.*)?$/;
export function sheetOf(rec, marks) {
  const q = rec.own && marks && OWNED.exec(rec.sheet);
  if (!q) return rec.sheet;
  const at = (m) => q[1] + ':' + m + (q[3] || ''), mark = (q[1] === 'shop' ? marks.partMark : marks.asmMark).get(rec.own);
  if (!rec.piece || !marks.print) return mark ? at(mark) : rec.sheet;
  const equal = mark && marks.print(q[1], rec.own) === rec.piece ? mark : marks.markOf(q[1], rec.piece, mark || q[2]);
  return equal ? at(equal) : mark ? at(mark) : rec.sheet + '~' + rec.own;
}
/** Where a view asked for is put, as a record of that sheet. */
export const onOf = (v) => ({ sheet: v.on, own: v.onOwn, piece: v.onPiece });

/** Known by the piece its record names, not by the cell or by the equal piece drawn when that one is gone, so dimensions and notes stay with it; dim-adjust.js keeps names of up to 40 letters. */
export const viewId = (kind, part) => kind + ':' + (part.id.length <= 34 ? part.id : crc32(new TextEncoder().encode(part.id)).toString(16));

const LISTS = ['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'dimEdits'];
/** Is a main part drawn with its face to the front (drawings.js assemblyGeometry): a plate that is the main part of a built-up member, or has its own outline? */
export const onFace = (main, subs) => main.type === 'plate' && !main.conn && !!(main.outline || (subs && main.asmAs));
/**
 * How the piece `to` lies on `from`, an equal one (kind 'assembly': with all that is welded to it): { turn (TURNS), id(part id) → the one in its place, or null }, or null when
 * it cannot be told.
 */
function matchOf(kind, from, to, { built, marks }) {
  const a = built.byId.get(from), b = built.byId.get(to);
  if (!a || !b) return null;
  const nameOf = (q) => ['id', 'rv', 'ru', 'rx'][TURNS.indexOf(q)], ways = turnsOnto(a, b), turns = TURNS.filter((q) => ways.includes(nameOf(q)));
  if (kind === 'shop') return turns.length ? { turn: turns[0], id: (x) => (x === from ? to : null), twin: joinedTo(a, b, turns, built, marks) } : null;
  const sure = new Set((laysOn({ marks }, from)(to) || []).map(turnOf)); turns.sort((p, q) => sure.has(nameOf(q)) - sure.has(nameOf(p)));   // first those that lay what is welded to it as it lies, not only at its place
  const ctx = { built, marks }, v = { space: 'asm', ids: new Set() }, mid = (p) => placeOf(v, ctx, p, [p.length / 2, 0, 0]), all = (id) => built.parts.filter((p) => p.id !== id && marks.asmOf.get(p.id) === id), A = all(from), B = all(to).map((p) => [p, mid(p), marks.partMark.get(p.id)]);
  for (const turn of turns) {
    const ids = new Map([[from, to]]), free = new Set(B);
    for (const p of A) { const at = turned(straight(b), mid(p), turn), same = marks.partMark.get(p.id), q = [...free].find((c) => c[2] === same && apart(c[1], at) <= TOL); if (!q) break; free.delete(q); ids.set(p.id, q[0].id); }
    if (ids.size === A.length + 1) return { turn, id: (x) => ids.get(x) || null };
  }
  return null;
}
/**
 * What is welded to the piece b in the place of each part welded to a, an equal one: (part id) → id or null. Its welds are the same; where several have them, it is the one in the same
 * place, whichever way b lies.
 */
function joinedTo(a, b, turns, built, marks) {
  const joins = (p) => {
    const by = new Map();
    for (const w of built.welds || []) if (w.between.includes(p.id)) for (const id of w.between) if (id !== p.id && built.byId.has(id)) (by.get(id) || by.set(id, []).get(id)).push(JSON.stringify([weldForm(w), w.zone || 0]));
    return [...by].map(([id, l]) => {   // where it meets the piece: the point of its line nearest to the piece's middle, in the piece's own coordinates
      const o = built.byId.get(id), mid = toWorld(p.frame, p.length / 2, 0, 0, p.voff), s = Math.max(0, Math.min(o.length, dot(sub(mid, o.frame.o), o.frame.x))), q = toLocal(p.frame, toWorld(o.frame, s, 0, 0, o.voff), p.voff);
      return { id, is: l.sort().join(), mark: marks.partMark.get(id), at: [q.x, q.u, q.v] };
    });
  };
  const A = joins(a), B = joins(b);
  return (id) => {
    const x = id === a.id ? null : A.find((q) => q.id === id); if (!x) return id === a.id ? b.id : null;
    const like = B.filter((q) => q.is === x.is), there = like.length < 2 ? like : turns.flatMap((t) => { const p = turned(b, x.at, t); return like.filter((q) => apart(q.at, p) <= TOL); });
    return (there.find((q) => q.mark === x.mark) || there[0])?.id || null;
  };
}
/** The id of the weld put in by hand that is on one piece (`to`: an assembly's main part, or a part) what `hand` is on an equal one: made the same way, at the same place of it. Or null. */
export function handTwin(hand, from, to, { built, marks }, turn = [false, false, false]) {
  const is = built.welds.find((w) => w.hand === hand), F = built.byId.get(from), T = built.byId.get(to), at = (w, p) => { const q = toLocal(p.frame, handTip(w), p.voff || 0); return [q.x, q.u, q.v]; };
  if (!is || !F || !T) return null;
  const goal = turned(T, at(is, F), turn), form = JSON.stringify(weldForm(is)), on = (w) => w.between.some((id) => id === to || marks.asmOf.get(id) === to);
  const best = built.welds.filter((w) => w.hand && on(w) && JSON.stringify(weldForm(w)) === form).map((w) => [apart(at(w, T), goal), w.hand]).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= TOL ? best[1] : null;
}
/** The key of a mark or weld symbol on that other piece (drawings.js S.mark: kind, view, the parts it is about, …), or null. */
function twinKey(key, on, w, from, to) {
  const { marks } = w;
  const [kind, view, ids, ...rest] = key.split('|');
  if (!ids || !['mark', 'weld'].includes(kind)) return key;
  const [, list, n = ''] = /^(.*?)(#\d+)?$/.exec(ids), now = list.split('+').map((id) => (on.twin ? on.twin(id) : id === from || marks.asmOf.get(id) === marks.asmOf.get(from) ? on.id(id) : id));
  const hand = kind === 'weld' && /^y\d+/.exec(rest[2] || '')?.[0], twin = hand && handTwin(hand, from, to, w, on.turn);
  if (twin) rest[2] = rest[2].replace(hand, twin);
  return now.every(Boolean) && twin !== null ? [kind, view, now.sort().join('+') + n, ...rest].join('|') : null;
}

/** What a turn (TURNS) does to the coordinates a view measures: how its two axes lie in the piece (0 along it, 1 across, 2 the other way across), by the view's name. */
function axesOf(view, shop, plate, face) {
  if (/^(part|leg|sect|flange|section)(:|$)/.test(view) && shop) return /^(leg|flange)/.test(view) ? [0, 1] : /^sect/.test(view) ? [1, 2] : [0, plate ? 1 : 2];
  const [hi, lo] = face ? [1, 2] : [2, 1];   // a built-up member seen on its face: u stands up in the elevation
  return view === 'front' || view === 'stack:F' ? [0, hi] : ['top', 'bottom', 'stack:T', 'stack:B'].includes(view) ? [0, lo] : /^(end|sec)(:|$)/.test(view) ? [lo, hi] : null;
}
export function mover(kind, from, to, w) {
  const m = matchOf(kind, from, to, w), a = w.built.byId.get(from), main = w.built.byId.get(to);
  if (!m) return null;
  const { built, marks } = w, shop = kind === 'shop', turn = m.turn, L = straight(main).length, v = { space: 'asm', ids: new Set() };
  const subs = shop ? [] : built.parts.filter((q) => q.id !== to && marks.asmOf.get(q.id) === to), face = !shop && onFace(main, subs.length), plate = main.profile.kind === 'PL';
  // which marks stand at each end: an end view's row is the second of its name only where both ends have one
  const at = shop ? [] : subs.map((q) => [placeOf(v, w, q, [q.length / 2, 0, 0])[0] > L / 2, marks.partMark.get(q.id)]), ends = [false, true].map((e) => at.filter((q) => q[0] === e).map((q) => q[1]).sort().join());
  const swaps = (n) => turn[0] && (/^end:(start|end)$/.test(n) || (n === 'end' && !!at.length)), other = (n) => (swaps(n) && n !== 'end' ? (n === 'end:end' ? 'end:start' : 'end:end') : n);
  /** Its view there: the other end's when it lies end for end. A lettered section of such a piece has another letter, not known here: no view has the name it gets, unless what is in it is known by its part. */
  const view = (n, byPart = false) => (turn[0] && !byPart && n?.startsWith('sec:') ? 'sec:~' + n.slice(4).replace(/^~/, '') : other(n || ''));
  /** What becomes of a view's two coordinates: 0 as they are, -1 the other way, the length: measured from the other end. The two ends are seen from opposite sides. */
  const flips = (n) => axesOf(n, shop, plate, face)?.map((i, k) => (i === 0 ? (turn[0] ? L : 0) : turn[i] !== (k === 0 && swaps(n)) ? -1 : 0));
  const put = (c, f) => (f === 0 ? c : f < 0 ? -c + 0 : f - c);
  const point = (n, q) => { const f = flips(n); return f ? q.map((c, k) => put(c, f[k])) : q; };
  const anchor = (x) => {
    if (x?.t === 'view') { const n = view(x.view), p = point(x.view, x.m); return n === x.view && p === x.m ? x : { ...x, view: n, m: p.map(r2) }; }
    const id = x?.t === 'part' ? m.id(x.part) : null;
    if (!id) return x?.t === 'part' ? null : x;
    const part = built.byId.get(x.part), there = built.byId.get(id), p0 = x.from === 'end' ? [part.length - x.p[0], x.p[1], x.p[2]] : x.p;
    let p = turned(shop ? straight(there) : there, p0, turn);
    if (!shop) { const goal = turned(straight(main), placeOf(v, w, part, p0), turn); p = TURNS.map((q) => turned(there, p0, q)).find((q) => apart(placeOf(v, w, there, q), goal) <= TOL); }
    if (!p) return null;
    const asm = shop ? p : placeOf({ ...v, face }, w, there, p), end = p[0] > there.length / 2 ? 'end' : 'start';
    return { ...x, part: id, p: [end === 'end' ? there.length - p[0] : p[0], p[1], p[2]].map(r2), from: end, asm: asm.map(r2), mark: marks.partMark.get(id), piece: marks.piece(id), sig: layoutSig(there) };
  };
  /** A moved or added dimension: the row's name has the places it goes through (dim-adjust.js), in the order they lie. */
  const dim = (x) => {
    if (x.add) {
      const { view: n, dir, off } = x.add, k = dir === 'h' ? 0 : 1, f = flips(n) || [0, 0], [p, q] = [x.add.a, x.add.b].map((c) => point(n, c)).sort((i, j) => i[k] - j[k]), add = { view: view(n), dir, a: p, b: q, off: f[1 - k] ? -off + 0 : off };
      return { ...x, key: '+' + add.view + '|' + dir + '|' + sigOf(p) + '|' + sigOf(q), add };
    }
    const [n, dir, name, ...rest] = x.key.split('|'), q = /^([crd])([^#]*)(#\d+)?$/.exec(name || ''), f = flips(n)?.[dir === 'h' ? 0 : 1] || 0;
    if (!q) return { ...x, key: [view(n), dir, name, ...rest].filter((s) => s !== undefined).join('|') };
    const sig = q[1] === 'd' || !f ? q[2] : sigOf(q[2].split(',').map((c) => put(Number(c), f)).reverse());
    let no = q[3] || '';
    if (n === 'end' && turn[0] && ends[0] && ends[1] && (ends[0] === ends[1] || q[1] === 'd') && (!no || no === '#1')) no = no ? '' : '#1';   // the other end's
    return { ...x, key: [view(n), dir, q[1] + sig + no, ...rest].join('|') };
  };
  /** A moved mark or weld symbol, or a moved view; null when it has no place there. */
  const edit = (x) => {
    if (x.kind === 'view') return { ...x, key: view(x.key) };
    const key = twinKey(x.key, m, w, from, to), [k, n, ...rest] = key ? key.split('|') : [];
    return key ? { ...x, key: [k, view(n, true), ...rest].join('|') } : null;
  };
  const frame = (f) => { const dir = (d) => d.map((q, i) => (turn[i] ? -q : q) + 0); return turn.some(Boolean) ? { ...f, o: turned(straight(main), f.o, turn), R: dir(f.R), U: dir(f.U), N: dir(f.N) } : f; };
  return { turn, anchor, view, dim, edit, frame };
}

export function rehome(tx, s, { marks, built = null, after = null }) {
  const packed = s.partSheets?.length;
  if (!marks || !(packed || LISTS.some((k) => s[k]?.length))) return 0;
  const roots = new Set(), put = tx.put, now = tx.steel === false ? { marks, built } : after?.() || null, matches = new Map(), rowsOf = new Map(), phases = new Map();
  for (const [k, l] of Object.entries(s)) if (Array.isArray(l) && !LISTS.includes(k) && k !== 'partSheets') for (const x of l) if (x?.id) roots.add(x.id);
  const alive = (id) => (now ? now.marks.partMark.has(id) : roots.has(String(id).split('.')[0])), was = (id) => marks.partMark.has(id) && !alive(id);
  /** The phases a piece and what is welded to it are made in, where the marks go by them. */
  const phaseOf = (w, kind, id) => {
    if (!w.marks.phased || !w.built) return '';
    const p = w.built.byId.get(id), own = p?.phase || 1;
    if (kind === 'shop') return String(own);
    if (!phases.has(w)) { const by = new Map(); for (const q of w.built.parts) { const a = w.marks.asmOf.get(q.id); if (a && a !== q.id) (by.get(a) || by.set(a, []).get(a)).push(q.phase || 1); } phases.set(w, by); }
    return [own, ...(phases.get(w).get(id) || []).sort()].join();
  };
  const old = { built, marks }, phased = !!(built && now?.built && now.marks.phased), before = phased && !marks.phased ? { built, marks: { ...marks, phased: true } } : old;
  /** Did it lose its mark to equal pieces that were sent to production (sent-marks.js)? What is on their sheet stays there, with one of them. */
  const left = (kind, id) => {
    if (!s.sendings?.length || !now) return false;
    const row = rowOf(old, kind, id), mark = (q) => (kind === 'shop' ? now.marks.partMark : now.marks.asmMark).get(q);
    return !!row && mark(id) !== row.mark && marks.print(kind, id) === now.marks.print(kind, id) && row.ids.some((q) => mark(q) === row.mark);
  };
  /** Is it as it was: the same form, made in the same phase? */
  const same = (kind, id) => (now ? !left(kind, id) && now.marks.print(kind, id) === marks.print?.(kind, id) && (!phased || phaseOf(before, kind, id) === phaseOf(now, kind, id)) : alive(id));
  /** The row a piece is in: its first is the one the drawing is made from. */
  const rowOf = (w, kind, id) => {
    const k = kind + (w === now ? '|now' : '|old');
    if (!rowsOf.has(k)) rowsOf.set(k, new Map((kind === 'shop' ? w.marks.parts : w.marks.assemblies).flatMap((r) => r.ids.map((q) => [q, r]))));
    return rowsOf.get(k).get(id);
  };
  /** The places of one piece on another one, in the model as it was or, when they are equal only since this edit, as it is now. */
  const match = (kind, from, to) => {
    const k = [kind, from, to].join('|'), w = marks.print?.(kind, from) && marks.print(kind, from) === marks.print(kind, to) ? old : now;
    if (!matches.has(k)) matches.set(k, w?.built?.byId.has(from) && w.built.byId.has(to) && w.marks.print(kind, from) === w.marks.print(kind, to) ? mover(kind, from, to, w) : null);
    return matches.get(k);
  };
  /**
   * What changes in a record's sheet and main part: { sheet, own, piece, moves?: [mover] from the piece it was drawn from, and from the record's own, to the one it is drawn from
   * now, gone?: there is no telling where things are on that one } or null. fresh: it was written in this edit.
   */
  const place = (r, fresh) => {
    const q = r?.own && OWNED.exec(r.sheet), kind = q && q[1], row = q && rowOf(old, kind, r.own);
    if (!row) return null;
    const is = marks.print ? marks.print(kind, r.own) : undefined, at = { sheet: r.sheet, own: r.own }, drawn = row.ids[0], stays = same(kind, r.own);
    const heir = stays ? r.own : row.ids.find((id) => id !== r.own && same(kind, id)) || (now?.marks.partMark.has(r.own) ? r.own : null);
    if (!heir) return { ...at, sheet: kind + ':' + row.mark + (q[3] || ''), piece: is };   // it is gone, and so are all that were like it
    // the piece its sheet is made from now, which can lie another way than the one it was made from
    const next = now ? rowOf(now, kind, heir)?.ids[0] || heir : heir, piece = now ? now.marks.print(kind, heir) : is, turns = next !== drawn;
    const from = [...new Set([drawn, r.own])].filter((id) => id !== next), moves = turns || !stays ? from.map((id) => match(kind, id, next)).filter(Boolean) : [];
    if (stays && (!turns || (same(kind, drawn) && !(match(kind, drawn, next)?.turn.some(Boolean) ?? true)))) return fresh && r.piece !== is ? { ...at, piece: is } : null;
    if (heir === r.own && !turns) return piece === r.piece ? null : { ...at, piece };
    const mark = (kind === 'shop' ? now?.marks.partMark : now?.marks.asmMark)?.get(next) || row.mark;
    return { sheet: kind + ':' + mark + (q[3] || ''), own: next, piece, moves, gone: turns && !match(kind, drawn, next), turns };
  };
  /** An anchor on a part that goes says what it was: an equal piece in its place is found by it. */
  const hold = (a) => {
    const piece = a?.t === 'part' && was(a.part) && marks.piece?.(a.part), mark = piece && marks.partMark.get(a.part), part = piece && built?.byId.get(a.part), sig = part && !part.curve ? layoutSig(part) : a?.sig;
    return piece && (a.piece !== piece || a.mark !== mark || a.sig !== sig) ? { ...a, piece, mark, sig } : a;
  };
  /** An anchor on the piece its sheet was drawn from, on the equal one it is drawn from now. */
  const carried = (moves, turns = true) => (a) => {
    if (a?.t === 'view') return turns && moves?.[0] ? moves[0].anchor(a) : a;
    if (a?.t === 'part') for (const m of moves || []) { const b = m.anchor(a); if (b) return now?.marks.partMark.has(b.part) ? { ...b, mark: now.marks.partMark.get(b.part) } : b; }
    return hold(a);
  };
  const anchors = (y, move) => {
    for (const k of ['anchor', 'c']) if (y[k]) { const a = move(y[k]); if (a !== y[k]) y = { ...y, [k]: a }; }
    for (const k of ['ends', 'line']) if (y[k]) { const l = y[k].map(move); if (l.some((a, i) => a !== y[k][i])) y = { ...y, [k]: l }; }
    return y;
  };
  const save = (list, y, was) => { if (list === 'dimEdits') tx.setDimEdit(y, was); else tx.setSheetRecord(list, y, was); };
  let n = 0;
  // the cells of the packed sheets first: what is on one goes by its piece's name
  const cells = new Map();
  if (packed) {
    const named = new Set(s.partSheets.flatMap((r) => r.parts));
    for (const r of [...s.partSheets]) {
      const by = new Map();
      for (const id of r.parts) {
        const row = id && !same('shop', id) && rowOf(old, 'shop', id), to = row && row.ids.find((q) => !named.has(q) && same('shop', q)), m = to && match('shop', id, to);
        if (m) { by.set(id, { to, m }); named.add(to); }   // one deleted too: a changed weld symbol speaks of the piece that is there
      }
      if (!by.size) continue;
      const put = (id) => by.get(id)?.to || id, y = { ...r, parts: r.parts.map(put) };
      if (r.forms) y.forms = Object.fromEntries(Object.entries(r.forms).map(([id, f]) => [put(id), f]));
      if (r.moved) y.moved = r.moved.map(put);
      if (r.movedRev) y.movedRev = Object.fromEntries(Object.entries(r.movedRev).map(([id, f]) => [put(id), f]));
      cells.set('parts:' + r.id, new Map([...by].flatMap(([id, q]) => ['part', 'leg', 'sect'].map((k) => [viewId(k, { id }), { ...q, id, view: viewId(k, { id: q.to }) }]))));
      tx.setSheetRecord('partSheets', y, r.id); n++;
    }
  }
  /** A record of a packed sheet, when the cell it is in has another name now. */
  const inCell = (list, x) => {
    const by = cells.get(list === 'userViews' ? x.src?.sheet : x.sheet), name = (v) => by.get(v)?.view || v;
    if (!by || list === 'sheetOpts') return x;
    const of = (v) => by.get(v), part = (a) => (a?.t === 'part' ? [...by.values()].find((c) => c.id === a.part) : null), move = (a) => { const c = a?.t === 'view' ? of(a.view) : part(a), b = c && c.m.anchor(a); return !b ? a : b.t === 'view' ? { ...b, view: name(b.view) } : { ...b, mark: now?.marks.partMark.get(b.part) || b.mark }; };
    if (list === 'dimEdits') { const c = of(x.key.replace(/^\+/, '').split('|')[0]); if (!c) return x; const y = c.m.dim(x), v = x.key.replace(/^\+/, '').split('|')[0]; return { ...y, key: y.key.replace(v, c.view), ...(y.add ? { add: { ...y.add, view: c.view } } : {}) }; }
    if (list === 'sheetEdits') { const v = x.kind === 'view' ? x.key : x.key.split('|')[1], c = of(v), y = c && c.m.edit(x); return y ? anchors({ ...y, key: y.key.replace(v, c.view) }, move) : x; }
    if (list === 'userViews') { const c = of(x.src.view); return c ? { ...anchors(x, (a) => (a?.t === 'view' ? { ...a, view: name(a.view) } : move(a))), src: { ...x.src, view: c.view }, ...(x.frame ? { frame: c.m.frame(x.frame) } : {}) } : x; }
    return anchors(of(x.view) ? { ...x, view: name(x.view) } : x, move);
  };
  for (const list of LISTS) for (const x of [...(s[list] || [])]) {
    const fresh = put?.has(list + '|' + x.id), views = list === 'userViews', at = place(views ? x.src : x, fresh), first = at?.moves?.[0] && at.turns && !at.gone ? at.moves[0] : null, move = carried(at?.moves, !!first);
    let y = inCell(list, x);
    if (at && !views) y = { ...y, sheet: at.sheet, own: at.own, piece: at.piece };
    if (list === 'sheetEdits' && at?.moves && (first || at.own !== x.own)) { const to = !x.old && (first || at.moves[0])?.edit(x); y = { ...y, ...(to ? { key: to.key } : { old: x.old || x.own }) }; }
    if (list === 'dimEdits' && first) { const d = first.dim(x); y = { ...y, key: d.key, ...(d.add ? { add: d.add } : {}) }; }
    if (list === 'annots' && first && x.view) y = { ...y, view: first.view(x.view, x.anchor?.t === 'part') };
    if (list === 'sheetEdits' && x.kind !== 'view') { const ids = (x.key.split('|')[2] || '').replace(/#\d+$/, '').split('+'); if (ids.some(was)) { const names = ids.map((id) => marks.partMark.get(id)).join(' – '); if (y.names !== names && ids.every((id) => marks.partMark.has(id))) y = { ...y, names }; } }   // what it was about, for the list of what is left out
    y = anchors(y, views ? (a) => (a?.t === 'view' ? a : move(a)) : move);   // a cut's own points in a view lie in its frame, which is turned
    if (views) {
      const on = x.on && place(onOf(x), fresh);
      if (at) y = { ...y, src: { ...y.src, sheet: at.sheet, own: at.own, piece: at.piece, ...(first ? { view: first.view(x.src.view, x.c?.t === 'part') } : {}) } };
      if (first && x.frame) y = { ...y, frame: first.frame(x.frame) };
      if (on) y = { ...y, on: on.sheet, onOwn: on.own, onPiece: on.piece };
    }
    if (y === x) continue;
    n++; save(list, y, x.id);
  }
  return n;
}

export const toPaper = (v, m) => [v.ax + v.bx * m[0], v.ay + v.by * m[1]];
export const toModel = (v, p) => [(p[0] - v.ax) / v.bx, (p[1] - v.ay) / v.by];
export const toView = (v, w) => { const d = sub(w, v.o); return [dot(d, v.R), dot(d, v.U)]; };
export function viewAt(views, p) {
  let best = null, area = Infinity;
  for (const v of views || []) { const b = v.box, a = (b.x1 - b.x0) * (b.y1 - b.y0); if (p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1 && a < area) { best = v; area = a; } }
  return best;
}

const world = (part, p) => (part.curve && !part.rolled ? rolledPoint(part, ...p) : toWorld(part.frame, p[0], p[1], p[2], part.voff));
/** A world point in an assembly's own coordinates (drawings.js assemblyGeometry). */
const inMain = (main, w, face) => { const l = toLocal(main.frame, w, main.voff); return face ? [l.x, -l.v, l.u] : [l.x, l.u, l.v]; };
const drawn = (v, ctx, id) => v.part?.(id) || (v.space === 'part' ? straight(ctx.built.byId.get(id)) : ctx.built.byId.get(id));
/** Where this view has the point p of a part (world mm). */
const spotOf = (v, part, p) => { const w = world(part, p), d = v.off?.(part.id); return d ? add(w, d) : w; };
/** That point in what `asm` is measured in; for a part this view does not draw, in its own assembly. */
function placeOf(v, ctx, part, p) {
  if (v.space === 'part') return p;
  if (v.space !== 'asm') return spotOf(v, part, p);
  const shown = !v.ids || v.ids.has(part.id), main = ctx.built.byId.get(ctx.marks.asmOf.get(part.id));
  return main ? inMain(straight(main), shown ? spotOf(v, part, p) : world(part, p), v.face) : null;
}

/** How far a part reaches in its own x, u, v. */
function reach(part) {
  const P = part.profile, o = part.outline?.pts, w = P.width / 2, d = P.depth / 2;
  const u = o ? o.map((q) => q[1]) : [-w, w], x = o ? o.map((q) => q[0]) : [0, part.length];
  for (const e of ['start', 'end']) { const c = part.endCuts?.[e]; if (c && Number.isFinite(c.x0)) for (const a of [-w, w]) for (const b of [-d, d]) x.push(c.x0 + (c.ku || 0) * a + (c.kv || 0) * b); }
  return [[Math.min(...x), Math.max(...x)], [Math.min(...u), Math.max(...u)], [-d, d]];
}
const inside = (part, p) => reach(part).every(([lo, hi], i) => p[i] >= lo - TOL && p[i] <= hi + TOL);

/** The ways an equal piece may lie: as it is, turned end for end about v or u, or about its own axis (marks.js). */
const TURNS = [[false, false, false], [true, true, false], [true, false, true], [false, true, true]];
const turned = (part, p, [x, u, v]) => [x ? part.length - p[0] : p[0], u ? -p[1] : p[1], v ? -p[2] : p[2]];
export function layoutSig(part, turn = TURNS[0]) {
  const plain = turn === TURNS[0], swap = { top: 'bottom', bottom: 'top' };
  if (!plain && (part.cuts?.length || part.endCuts || part.outline || part.preps?.length || part.bends || part.holes.some((h) => h.wall || h.cone))) return '';   // told apart only as they lie
  const hole = (h) => { const web = h.face === 'web', p = turned(part, web ? [h.x, 0, h.y] : [h.x, h.y, 0], turn); return [turn[2] && swap[h.face] || h.face, Math.round(p[0]), Math.round(web ? p[2] : p[1]) + 0, r2(h.d)].join(); };
  const say = [part.holes.map(hole).sort(), ...(plain ? [(part.cuts || []).map((c) => (isPartCut(c) ? [c.kind, ...cutForm(c, Math.round)] : [c.kind, c.end, c.side, Math.round(c.length), Math.round(c.depth)])), part.outline ? part.outline.pts.map((q) => q.map(Math.round)) : 0] : [[], 0])];
  return crc32(new TextEncoder().encode(JSON.stringify(say))).toString(16).toUpperCase().padStart(8, '0');
}

/** The part an anchor is on in this view, and the anchor's point on it: { part, p } or null. */
function partOf(a, v, ctx) {
  const at = (part) => (a.from === 'end' ? [part.length - a.p[0], a.p[1], a.p[2]] : a.p);
  const own = ctx.built.byId.has(a.part) ? drawn(v, ctx, a.part) : null;
  if (own && (!v.ids || v.ids.has(a.part))) return { part: own, p: at(own) };
  // the part is gone, or it is an equal piece this sheet does not draw: the piece in its place
  const mark = own ? ctx.marks.partMark.get(a.part) : a.mark, piece = !own && ctx.marks.piece ? a.piece : '', asm = own ? placeOf(v, ctx, own, at(own)) : a.asm, sig = own ? layoutSig(own) : a.sig;
  if (!(mark || piece) || !asm) return null;
  let best = null;
  for (const id of v.ids || ctx.built.byId.keys()) {
    if (id === a.part || (piece ? ctx.marks.piece(id) !== piece : ctx.marks.partMark.get(id) !== mark)) continue;   // a mark can be another piece's by now, and an equal piece have another mark
    const part = drawn(v, ctx, id), p0 = own ? at(own) : at(part);
    for (const turn of TURNS) {
      const p = turned(part, p0, turn), now = sig ? layoutSig(part, turn) : '', d = v.space === 'part' ? (sig && now === sig ? 0 : Infinity) : now && now !== sig ? Infinity : apart(placeOf(v, ctx, part, p) || [Infinity, 0, 0], asm);
      if (d <= TOL && (!best || d < best.d)) best = { part, p, d };
      if (d === 0) break;
    }
  }
  return best;
}

export function resolveAnchor(a, viewId, views, ctx) {
  if (a?.t === 'paper') return { ok: true, at: a.at, view: null };
  const v = (views || []).find((q) => q.id === (a?.t === 'view' ? a.view : viewId));
  if (!a || !v) return lost('view');
  if (a.t === 'view') return { ok: true, at: toPaper(v, a.m), view: v.id };
  if (a.t === 'grid') {
    const p = v.space === 'world' ? anchorPlace(ctx.state, a) : null;
    return p ? { ok: true, at: toPaper(v, toView(v, [...p, a.z])), view: v.id } : lost('grid');
  }
  const got = partOf(a, v, ctx);
  if (!got) return lost('part');
  if (!inside(got.part, got.p)) return lost('outside');
  return { ok: true, at: toPaper(v, toView(v, spotOf(v, got.part, got.p))), view: v.id, part: got.part.id };
}

export function partAnchor(id, v, paper, ctx, from = null) {
  const part = ctx.built.byId.has(id) && drawn(v, ctx, id);
  if (!part) return null;
  const goal = toModel(v, paper), see = (p) => toView(v, spotOf(v, part, p)), off = (p) => { const q = see(p); return [goal[0] - q[0], goal[1] - q[1]]; };
  // from the middle of the part (of a rolled one: from its nearest station), across the view only: the depth stays
  let p = [part.length / 2, 0, 0];
  if (part.curve && !part.rolled) for (let i = 0, d = Infinity; i <= 60; i++) { const q = [part.length * i / 60, 0, 0], e = Math.hypot(...off(q)); if (e < d) { d = e; p = q; } }
  for (let turn = 0; turn < 12; turn++) {
    const e = off(p), base = see(p);
    if (Math.hypot(...e) < 1e-4) break;
    const J = [0, 1, 2].map((k) => { const q = [...p]; q[k] += 1; const s = see(q); return [s[0] - base[0], s[1] - base[1]]; });
    const A = J.reduce((m, j) => m + j[0] * j[0], 0), B = J.reduce((m, j) => m + j[0] * j[1], 0), C = J.reduce((m, j) => m + j[1] * j[1], 0), D = A * C - B * B;
    if (D < 1e-9) return null;
    const k = [(C * e[0] - B * e[1]) / D, (A * e[1] - B * e[0]) / D];
    p = p.map((x, i) => x + J[i][0] * k[0] + J[i][1] * k[1]);
  }
  if (!inside(part, p)) return null;
  const end = from || (p[0] > part.length / 2 ? 'end' : 'start');
  return { t: 'part', part: id, mark: ctx.marks.partMark.get(id) || '', p: [end === 'end' ? part.length - p[0] : p[0], p[1], p[2]].map(r2), from: end, asm: placeOf(v, ctx, part, p).map(r2), ...(ctx.marks.piece ? { piece: ctx.marks.piece(id) } : {}), sig: layoutSig(part) };
}
export const viewAnchor = (v, paper) => ({ t: 'view', view: v.id, m: toModel(v, paper).map(r2) });
