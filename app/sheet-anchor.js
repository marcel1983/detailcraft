/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-anchor.js — what a note, a weld symbol or a cut on a sheet holds on to, found again each time the sheets are made. Pure, no DOM.
 *
 *   sheetOf(rec, marks) → the sheet id a record ({ sheet, own? }) is on now. `own` is the sheet's main part: its present mark names the sheet,
 *       so a record follows its piece when the model is renumbered. Without own, or when that part is gone, `sheet` as it was written; but when the record says
 *       what its piece was (`piece`, marks.js: profile and length) and the mark is another one's now, an id no sheet has: the record is on no sheet
 *   rehome(tx, state, { marks, built }) → how many records it changed. Called with every edit of the model (model.js `follow`), before it is a step: state as it is now, marks and built as they were
 *       before it. What holds on to a piece the edit deletes goes to an equal one that stays, with the sheet; when none does, it says what the piece was. So it is
 *       told apart later, however the marks are given anew
 *   resolveAnchor(anchor, viewId, views, ctx) → { ok: true, at: [x, y] paper mm, view, part? } or { ok: false, why }
 *       why: 'view' the view is not on the sheet · 'part' the part is gone and no equal piece stands in its place · 'outside' the part is there but
 *       no longer reaches the point · 'grid' the grid line is gone. An anchor that is not found is an orphan: it is never put on the nearest thing.
 *       A part is the same one by its id; else an equal piece (the same mark, and the same profile and length where the anchor says them: its `piece`) that stands in the same place of the assembly (within 2 mm), or,
 *       on a part's own drawing, one drilled and cut the same way (`sig`), also turned over.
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

const TOL = 2;   // mm
const r2 = (v) => Math.round(v * 100) / 100 + 0;
const lost = (why) => ({ ok: false, why });
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function sheetOf(rec, marks) {
  const q = rec.own && marks && /^(assembly|shop):[^:]*(:.*)?$/.exec(rec.sheet);
  const mark = q && (q[1] === 'shop' ? marks.partMark : marks.asmMark).get(rec.own);
  if (mark) return q[1] + ':' + mark + (q[2] || '');
  if (q && rec.piece && marks.piece) {
    const name = /^[^:]*:([^:]*)/.exec(rec.sheet)[1], row = (q[1] === 'shop' ? (marks.all || marks).parts : (marks.all || marks).assemblies).find((r) => r.mark === name);
    if (row && marks.piece(row.ids[0]) !== rec.piece) return rec.sheet + '~' + rec.own;
  }
  return rec.sheet;
}
/** Where a view asked for is put, as a record of that sheet. */
export const onOf = (v) => ({ sheet: v.on, own: v.onOwn, piece: v.onPiece });

const LISTS = ['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'dimEdits'];
/** The part of the assembly of `to` that is where `id` is in the one of `from`, an equal assembly; `id` itself when it is in neither, null when there is none. */
function twin(id, from, to, ctx) {
  if (id === from) return to;
  const { built, marks } = ctx, A = marks.asmOf.get(from), B = marks.asmOf.get(to), v = { space: 'asm', ids: new Set() }, mid = (p) => placeOf(v, ctx, p, [p.length / 2, 0, 0]), part = built.byId.get(id);
  if (!part || A === B || marks.asmOf.get(id) !== A) return id;
  const at = mid(part), same = marks.partMark.get(id);
  return built.parts.find((p) => marks.asmOf.get(p.id) === B && marks.partMark.get(p.id) === same && apart(mid(p) || [Infinity, 0, 0], at) <= TOL)?.id || null;
}
/** The key of a mark or weld symbol on that other piece (drawings.js S.mark: kind, view, the parts it is about, …), or null. */
function twinKey(key, from, to, ctx) {
  const [kind, view, ids, ...rest] = key.split('|');
  if (!ids || !['mark', 'weld'].includes(kind)) return key;
  const [, list, n = ''] = /^(.*?)(#\d+)?$/.exec(ids), now = list.split('+').map((id) => (ctx.built.byId.has(id) ? twin(id, from, to, ctx) : id));
  return now.every(Boolean) ? [kind, view, now.sort().join('+') + n, ...rest].join('|') : null;
}

export function rehome(tx, s, { marks, built = null }) {
  if (!marks || !LISTS.some((k) => s[k]?.length)) return 0;
  const roots = new Set();
  for (const [k, l] of Object.entries(s)) if (Array.isArray(l) && !LISTS.includes(k)) for (const x of l) if (x?.id) roots.add(x.id);
  const alive = (id) => roots.has(String(id).split('.')[0]), was = (id) => marks.partMark.has(id) && !alive(id);
  /** A record's sheet and main part, when that part goes. */
  const place = (r) => {
    const q = r?.own && was(r.own) && /^(assembly|shop):[^:]*(:.*)?$/.exec(r.sheet), mark = q && (q[1] === 'shop' ? marks.partMark : marks.asmMark).get(r.own);
    if (!mark) return null;
    const heir = (q[1] === 'shop' ? marks.parts : marks.assemblies).find((x) => x.mark === mark)?.ids.find(alive), sheet = q[1] + ':' + mark + (q[2] || '');
    return heir ? { sheet, own: heir, piece: undefined } : r.piece ? null : { sheet, own: r.own, piece: marks.piece?.(r.own) || undefined };
  };
  /** An anchor on a part that goes says what it was: an equal piece in its place is found by it. */
  const hold = (a) => { const piece = a?.t === 'part' && was(a.part) && marks.piece?.(a.part), mark = piece && marks.partMark.get(a.part); return piece && (a.piece !== piece || a.mark !== mark) ? { ...a, piece, mark } : a; };
  let n = 0;
  for (const list of LISTS) for (const x of [...(s[list] || [])]) {
    let y = x;
    const at = list === 'userViews' ? null : place(x);
    if (at) y = { ...y, ...at };
    if (at && list === 'sheetEdits' && at.own !== x.own) { const key = built && !x.old ? twinKey(x.key, x.own, at.own, { built, marks }) : null; y = { ...y, ...(key ? { key } : { old: x.old || x.own }) }; }
    for (const k of ['anchor', 'c']) if (y[k]) { const a = hold(y[k]); if (a !== y[k]) y = { ...y, [k]: a }; }
    for (const k of ['ends', 'line']) if (y[k]) { const l = y[k].map(hold); if (l.some((a, i) => a !== y[k][i])) y = { ...y, [k]: l }; }
    if (list === 'userViews') {
      const src = place(x.src), on = x.on && place(onOf(x));
      if (src) y = { ...y, src: { ...x.src, ...src } };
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
      const p = turned(part, p0, turn), d = v.space === 'part' ? (sig && layoutSig(part, turn) === sig ? 0 : Infinity) : apart(placeOf(v, ctx, part, p) || [Infinity, 0, 0], asm);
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
