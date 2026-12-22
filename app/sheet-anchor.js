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
 *       whose piece the edit changed. What is on the drawing of a piece that is deleted, or that is no more like the others with its mark, goes to one of those that are as it was, its
 *       arrows, cuts and marks on the same places of that one (which may lie turned over)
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
import { crc32 } from './zip.js';
import { add, sub, dot, toWorld, toLocal } from './geom.js';
import { straight, rolledPoint } from './curve.js';
import { turnsOnto } from './marks.js';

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
  const turns = TURNS.filter((_, i) => turnsOnto(a, b).includes(['id', 'rv', 'ru', 'rx'][i]));
  if (kind === 'shop') return turns.length ? { turn: turns[0], id: (x) => (x === from ? to : null) } : null;
  const ctx = { built, marks }, v = { space: 'asm', ids: new Set() }, mid = (p) => placeOf(v, ctx, p, [p.length / 2, 0, 0]), all = (id) => built.parts.filter((p) => p.id !== id && marks.asmOf.get(p.id) === id), A = all(from), B = all(to).map((p) => [p, mid(p), marks.partMark.get(p.id)]);
  for (const turn of turns) {
    const ids = new Map([[from, to]]), free = new Set(B);
    for (const p of A) { const at = turned(straight(b), mid(p), turn), same = marks.partMark.get(p.id), q = [...free].find((c) => c[2] === same && apart(c[1], at) <= TOL); if (!q) break; free.delete(q); ids.set(p.id, q[0].id); }
    if (ids.size === A.length + 1) return { turn, id: (x) => ids.get(x) || null };
  }
  return null;
}
/** The key of a mark or weld symbol on that other piece (drawings.js S.mark: kind, view, the parts it is about, …), or null. */
function twinKey(key, on, { marks }, from) {
  const [kind, view, ids, ...rest] = key.split('|');
  if (!ids || !['mark', 'weld'].includes(kind)) return key;
  const [, list, n = ''] = /^(.*?)(#\d+)?$/.exec(ids), now = list.split('+').map((id) => (id === from || marks.asmOf.get(id) === marks.asmOf.get(from) ? on.id(id) : id));
  return now.every(Boolean) ? [kind, view, now.sort().join('+') + n, ...rest].join('|') : null;
}

export function rehome(tx, s, { marks, built = null, after = null }) {
  if (!marks || !LISTS.some((k) => s[k]?.length)) return 0;
  const roots = new Set(), put = tx.put, now = tx.steel === false ? { marks, built } : after?.() || null, ctx = { built, marks }, matches = new Map();
  for (const [k, l] of Object.entries(s)) if (Array.isArray(l) && !LISTS.includes(k)) for (const x of l) if (x?.id) roots.add(x.id);
  const alive = (id) => (now ? now.marks.partMark.has(id) : roots.has(String(id).split('.')[0])), was = (id) => marks.partMark.has(id) && !alive(id);
  const match = (kind, from, to) => { const k = [kind, from, to].join('|'); if (!matches.has(k)) matches.set(k, built ? matchOf(kind, from, to, ctx) : null); return matches.get(k); };
  /** What changes in a record's sheet and main part: { sheet, own, piece, from?: the piece it was on, when it goes to an equal one } or null. fresh: it was written in this edit. */
  const place = (r, fresh) => {
    const q = r?.own && OWNED.exec(r.sheet), kind = q && q[1], mark = q && (kind === 'shop' ? marks.partMark : marks.asmMark).get(r.own);
    if (!mark) return null;
    const is = marks.print ? marks.print(kind, r.own) : undefined, same = (id) => (now ? now.marks.print(kind, id) === is : alive(id)), at = { sheet: r.sheet, own: r.own };
    if (same(r.own)) return fresh && r.piece !== is ? { ...at, piece: is } : null;
    // it is gone, or another piece now: what is on its drawing stays with those that are as it was
    const heir = (kind === 'shop' ? marks.parts : marks.assemblies).find((x) => x.mark === mark)?.ids.find((id) => id !== r.own && same(id));
    if (heir) return { sheet: kind + ':' + ((kind === 'shop' ? now?.marks.partMark : now?.marks.asmMark)?.get(heir) || mark) + (q[3] || ''), own: heir, piece: is, from: r.own, kind };
    const next = now?.marks.print(kind, r.own);
    return next ? { ...at, piece: next } : { ...at, sheet: kind + ':' + mark + (q[3] || ''), piece: is };
  };
  /** An anchor on a part that goes says what it was: an equal piece in its place is found by it. */
  const hold = (a) => {
    const piece = a?.t === 'part' && was(a.part) && marks.piece?.(a.part), mark = piece && marks.partMark.get(a.part), part = piece && built?.byId.get(a.part), sig = part && !part.curve ? layoutSig(part) : a?.sig;
    return piece && (a.piece !== piece || a.mark !== mark || a.sig !== sig) ? { ...a, piece, mark, sig } : a;
  };
  /** An anchor on the piece its sheet was drawn from, on the equal one it is drawn from now. */
  const carried = (at) => (a) => {
    const m = at?.from && a?.t === 'part' && match(at.kind, at.from, at.own), id = m && m.id(a.part);
    if (!id) return hold(a);
    const part = built.byId.get(a.part), other = built.byId.get(id), shop = at.kind === 'shop', p0 = a.from === 'end' ? [part.length - a.p[0], a.p[1], a.p[2]] : a.p, main = built.byId.get(at.own), v = { space: 'asm', ids: new Set() };
    let p = turned(shop ? straight(other) : other, p0, m.turn);
    if (!shop) { const goal = turned(straight(main), placeOf(v, ctx, part, p0), m.turn); p = TURNS.map((q) => turned(other, p0, q)).find((q) => apart(placeOf(v, ctx, other, q), goal) <= TOL); }
    if (!p) return hold(a);
    const asm = shop ? p : placeOf({ ...v, face: onFace(main, built.parts.some((q) => q.id !== main.id && marks.asmOf.get(q.id) === main.id)) }, ctx, other, p), end = p[0] > other.length / 2 ? 'end' : 'start';
    return { ...a, part: id, p: [end === 'end' ? other.length - p[0] : p[0], p[1], p[2]].map(r2), from: end, asm: asm.map(r2), mark: now?.marks.partMark.get(id) || marks.partMark.get(id), piece: marks.piece(id), sig: layoutSig(other) };
  };
  let n = 0;
  for (const list of LISTS) for (const x of [...(s[list] || [])]) {
    const fresh = put?.has(list + '|' + x.id), views = list === 'userViews', at = place(views ? x.src : x, fresh), move = carried(at);
    let y = x;
    if (at && !views) y = { ...y, sheet: at.sheet, own: at.own, piece: at.piece };
    if (at?.from && list === 'sheetEdits') { const m = !x.old && match(at.kind, at.from, at.own), key = m ? twinKey(x.key, m, ctx, at.from) : null; y = { ...y, ...(key ? { key } : { old: x.old || x.own }) }; }
    if (list === 'sheetEdits' && x.kind !== 'view') { const ids = (x.key.split('|')[2] || '').replace(/#\d+$/, '').split('+'); if (ids.some(was)) { const names = ids.map((id) => marks.partMark.get(id)).join(' – '); if (y.names !== names && ids.every((id) => marks.partMark.has(id))) y = { ...y, names }; } }   // what it was about, for the list of what is left out
    for (const k of ['anchor', 'c']) if (y[k]) { const a = move(y[k]); if (a !== y[k]) y = { ...y, [k]: a }; }
    for (const k of ['ends', 'line']) if (y[k]) { const l = y[k].map(move); if (l.some((a, i) => a !== y[k][i])) y = { ...y, [k]: l }; }
    if (views) {
      const on = x.on && place(onOf(x), fresh), m = at?.from && match(at.kind, at.from, at.own);
      if (at) y = { ...y, src: { ...x.src, sheet: at.sheet, own: at.own, piece: at.piece } };
      if (m && x.frame && m.turn.some(Boolean)) { const f = x.frame, main = straight(built.byId.get(at.own)), dir = (d) => d.map((q, i) => (m.turn[i] ? -q : q) + 0); y = { ...y, frame: { ...f, o: turned(main, f.o, m.turn), R: dir(f.R), U: dir(f.U), N: dir(f.N) } }; }
      if (on) y = { ...y, on: on.sheet, onOwn: on.own, onPiece: on.piece };
    }
    if (y === x) continue;
    n++;
    if (list === 'dimEdits') tx.setDimEdit(y, x.id); else tx.setSheetRecord(list, y, x.id);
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
  const say = [part.holes.map(hole).sort(), ...(plain ? [(part.cuts || []).map((c) => [c.kind, c.end, c.side, Math.round(c.length), Math.round(c.depth)]), part.outline ? part.outline.pts.map((q) => q.map(Math.round)) : 0] : [[], 0])];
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
    const line = (axis, label) => (label ? ctx.state.grids[axis].find((g) => g.label === label)?.at : 0), x = line('x', a.x), y = line('y', a.y);
    return v.space !== 'world' || x === undefined || y === undefined ? lost('grid') : { ok: true, at: toPaper(v, toView(v, [x, y, a.z])), view: v.id };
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
