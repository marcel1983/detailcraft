/* SPDX-License-Identifier: Apache-2.0 */
/**
 * annotations.js — the notes, leaders, weld symbols and shapes a person puts on a sheet (state.annots), and the weld symbols of the model changed on one
 * sheet (state.sheetEdits of kind 'weld'); the records are sheet-state.js. No DOM. notes-ui.js places and edits them.
 *
 *   drawAnnots(sheet, ctx)   step 5 of the finish (sheet-context.js), after the views are where they go and before the hash. A record whose arrow, or one of whose
 *       arrows, has nothing to point at is not drawn: orphan(sheet, 'annots', id, why). Each one drawn has a region and a print 'note:<id>', so an issue keeps it and a
 *       new or changed one is clouded. Its items carry its id (`note`), which no hash and no file has. A weld symbol changed on the sheet: 'note:e<crc of its id>'
 *   findNote(rec, views, ctx) → { ok, view, at, ends: [[x, y]] } the paper points a record holds on to, or { ok: false, lost: [{ i, why }], at, ends } (i −1: `anchor`,
 *       else its place in `ends`; the points not found are null)
 *   drawNote(S, rec, at, ends) → draws a record on S (P, T, C) and returns how many items its arrows take; at: its anchor's paper point
 *   textLines(rec) → its text as printed, broken at `wrap`
 *   autoWeld(items, key, bare) → what a weld symbol drawn by the sheet looks like now: { tip, knee, end, dir, tail, at: [places of its items] } or null; bare: it has no arrow (weld-typ.js typSheet)
 *   weldEdit(rec, sheet, ctx) → { mark, welds, now, stale }: the symbol and the welds of the model a sheetEdits record is about; mark null: not on the sheet any more
 */
import { textWidth } from './pdf.js';
import { crc32 } from './zip.js';
import { resolveAnchor } from './sheet-anchor.js';
import { orphan } from './sheet-finish.js';
import { keyNow, frameOf } from './sheet-moves.js';
import { weldsChanged } from './sheet-context.js';
import { drawWeld, drawArrow, drawTail, formOf, sideOf, broken } from './weld-symbol.js';

export const NOTE_H = 2.5, WELD_H = 2;   // mm: the height of a text, and of a weld symbol's figures
const crc = (o) => crc32(new TextEncoder().encode(JSON.stringify(o))).toString(16).toUpperCase().padStart(8, '0');

export function textLines(rec) {
  const h = rec.h || NOTE_H, out = [];
  for (const para of String(rec.text || '').split('\n')) {
    if (!rec.wrap) { out.push(para.trimEnd()); continue; }
    let line = null;
    for (const word of para.split(' ')) { if (line !== null && textWidth(line + ' ' + word, h, rec.bold) <= rec.wrap) line += ' ' + word; else { if (line !== null) out.push(line); line = word; } }
    out.push(line ?? '');
  }
  return out;
}

export function findNote(rec, views, ctx) {
  const all = [rec.anchor, ...(rec.ends || [])].map((a) => resolveAnchor(a, rec.view, views, ctx)), lost = all.flatMap((r, i) => (r.ok ? [] : [{ i: i - 1, why: r.why }]));
  const [at, ...ends] = all.map((r) => (r.ok ? r.at : null));
  return { ok: !lost.length, view: all.find((r) => r.ok)?.view ?? null, at, ends, ...(lost.length ? { lost } : {}) };
}

/** A closed scalloped line round a ring of points, its arcs bulging outward. */
function cloudRing(ring) {
  let area = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; });
  const pts = area < 0 ? [...ring].reverse() : ring, out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) return;
    const n = Math.max(1, Math.round(L / 4)), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
    for (let s = 0; s < n; s++) for (let j = 0; j < 6; j++) { const f = (s + j / 6) / n, bulge = Math.sin(Math.PI * j / 6) * Math.min(1.3, L / n / 3); out.push([a[0] + (b[0] - a[0]) * f + nx * bulge, a[1] + (b[1] - a[1]) * f + ny * bulge]); }
  });
  return out;
}
const corners = ([x0, y0], [x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export function drawNote(S, rec, at, ends = []) {
  const o = [at[0] + (rec.off?.[0] || 0), at[1] + (rec.off?.[1] || 0)], pen = { w: rec.w || 0.35, dash: rec.dash?.length ? rec.dash : null }, tips = [at, ...ends];
  const arrows = 2 * tips.filter((p) => Math.hypot(p[0] - o[0], p[1] - o[1]) >= 0.3).length;   // each a line and its head
  if (rec.kind === 'weld') { drawWeld(S, { tips, knee: o, dir: (rec.off?.[0] || 0) < 0 ? -1 : 1, h: rec.h || WELD_H }, rec.weld); return arrows; }
  if (rec.kind === 'note' || rec.kind === 'leader') {
    const h = rec.h || NOTE_H, lines = textLines(rec), step = h * 1.45, w = Math.max(rec.wrap || 0, ...lines.map((l) => textWidth(l, h, rec.bold))), H = (lines.length - 1) * step + h, pad = rec.box ? h * 0.45 : 0;
    let x = o[0], y = o[1];   // the top left corner of the text
    if (rec.kind === 'leader') {
      // the arrow's line ends level with the first line of a text on its right, with the last line of one on its left
      const dir = (rec.off?.[0] || 0) < 0 ? -1 : 1, land = h * 1.1, gap = rec.box ? pad : h * 0.3;
      for (const tip of tips) drawArrow(S, tip, o, h * 0.8);
      S.P([o, [o[0] + dir * land, o[1]]], { w: 0.18 });
      x = dir > 0 ? o[0] + land + gap : o[0] - land - gap - w;
      y = o[1] + h / 2 + (dir > 0 ? 0 : (lines.length - 1) * step);
    }
    const al = rec.align || 'left', tx = al === 'center' ? x + w / 2 : al === 'right' ? x + w : x;
    lines.forEach((l, i) => { if (l.trim()) S.T(l, tx, y - h * 0.86 - i * step, h, { bold: !!rec.bold, align: al }); });
    if (rec.box) S.P(corners([x - pad, y - H - pad * 0.6], [x + w + pad, y + pad * 0.8]), { w: 0.25, closed: true });
    return rec.kind === 'leader' ? arrows : 0;
  }
  const pts = (rec.pts || []).map((p) => [o[0] + p[0], o[1] + p[1]]);
  if (rec.kind === 'line') S.P(pts, pen);
  else if (rec.kind === 'rect') S.P(corners(o, pts[0]), { ...pen, closed: true });
  else if (rec.kind === 'circle') S.C(o, Math.max(0.2, Math.hypot(rec.pts[0][0], rec.pts[0][1])), { ...pen, fill: null });
  else if (rec.kind === 'cloud') S.P(cloudRing(pts.length === 2 ? corners(...pts) : pts), { ...pen, closed: true });
  return 0;
}

/** The corners of the box round some display items. */
export function itemsBox(items) {
  const xs = [], ys = [], see = (x, y) => { xs.push(x); ys.push(y); };
  for (const it of items) {
    if (it.k === 'circle') { see(it.c[0] - it.r, it.c[1] - it.r); see(it.c[0] + it.r, it.c[1] + it.r); }
    else if (it.k === 'path') for (const p of it.pts) see(...p);
    else if (it.k === 'text') { const w = textWidth(it.s, it.h, it.bold), x0 = it.align === 'center' ? it.x - w / 2 : it.align === 'right' ? it.x - w : it.x; see(x0, it.y - 0.25 * it.h); see(x0 + w, it.y + it.h); }
  }
  return xs.length ? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } : null;
}
const boxPts = (b) => (b ? corners([b.x0, b.y0], [b.x1, b.y1]) : []);

/** What a reader sees of a note: not where it was last, nor what only helps to find its place again. Which plate its arrow is on goes by where that one stands, not by its id: the drawing can be made from an equal piece. */
function printOf(rec) {
  const bare = (a) => { if (!a) return a; const { mark, part, asm, sig, piece, ...x } = a; return asm ? { ...x, asm: asm.map((v) => Math.round(v) + 0) } : x; }, { id, sheet, own, piece: _, last, anchor, ends, ...x } = rec;
  return crc([Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)), bare(anchor), (ends || []).map(bare)]);
}

export function autoWeld(items, key, bare = false) {
  const at = items.flatMap((it, i) => (it.mk === key ? [i] : [])), own = at.map((i) => items[i]), lead = own.find((it) => it.k === 'path' && !it.closed);
  if (!lead) return null;
  if (bare) { const [knee, end] = lead.pts, i = own.findIndex((it, n) => it.k === 'path' && !it.closed && it.pts.length === 3 && Math.hypot(it.pts[1][0] - end[0], it.pts[1][1] - end[1]) < 0.01 && own[n + 1]?.k === 'text'); return { tip: knee, knee, end, dir: end[0] < knee[0] ? -1 : 1, tail: i >= 0 ? own[i + 1].s : '', tailAt: i >= 0 ? at[i + 1] : -1, flag: own.some((it) => it.fill && it.closed), at }; }
  // the arrow's line first (drawings.js drawWeldSymbol; the site symbol draws it and the reference line in one)
  const one = lead.pts.length === 3 && Math.abs(lead.pts[1][1] - lead.pts[2][1]) < 1e-6, knee = one ? lead.pts[1] : lead.pts.at(-1);
  const ref = one ? lead.pts.slice(1) : own.find((it) => it !== lead && it.k === 'path' && it.pts.length === 2 && Math.hypot(it.pts[0][0] - knee[0], it.pts[0][1] - knee[1]) < 0.01 && Math.abs(it.pts[1][1] - knee[1]) < 1e-6)?.pts;
  const end = ref ? ref[1] : [knee[0] + 6, knee[1]], dir = end[0] < knee[0] ? -1 : 1;
  const i = own.findIndex((it, n) => it.k === 'path' && !it.closed && it.pts.length === 3 && Math.hypot(it.pts[1][0] - end[0], it.pts[1][1] - end[1]) < 0.01 && own[n + 1]?.k === 'text');
  return { tip: lead.pts[0], knee, end, dir, tail: i >= 0 ? own[i + 1].s : '', tailAt: i >= 0 ? at[i + 1] : -1, flag: one && own.some((it) => it.fill && it.closed && it.pts.some((p) => p[1] > knee[1] + 4)), at };
}

export function weldEdit(rec, sheet, ctx, weldId = ctx.kit?.weldId) {
  const key = keyNow(rec, sheet, ctx), mark = (sheet.marks || sheet.S?.marks || []).find((m) => m.key === key) || null, welds = mark ? ctx.built.welds.filter((w) => weldId(w) === mark.id) : [], now = welds.length ? formOf(welds) : '';
  return { mark, welds, now, stale: !!(rec.over && mark && rec.was !== now) };
}

/** Does the segment a–b pass through the box? */
function through(b, [x, y], [u, v]) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[x, u - x, b.x0, b.x1], [y, v - y, b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    const q = [(lo - p) / d, (hi - p) / d]; t0 = Math.max(t0, Math.min(...q)); t1 = Math.min(t1, Math.max(...q));
  }
  return t0 <= t1;
}
/**
 * Where a changed symbol's reference line starts. It keeps the place of the one it takes when nothing is under it there; being taller or longer it may lie on
 * the steel or on another text: then the place near it, farther from the steel, that covers least. One a person moved is left where it was put.
 */
function roomFor(S, { tip, knee, dir }, weld, paper) {
  const up = knee[1] >= tip[1] ? 1 : -1, reach = Math.abs(knee[0] - tip[0]) || 5, w = paper?.w || Infinity, h = paper?.h || Infinity, texts = [], lines = [];
  // from the other side of the joint its arrow would say another thing, unless both sides and both parts have the same
  const turn = !broken(weld) && JSON.stringify(sideOf(weld.arrow)) === JSON.stringify(sideOf(weld.other)) ? 0 : 30;
  for (const it of S.items) {
    if (it.k === 'text') { const c = Math.cos(it.rot || 0), n = Math.sin(it.rot || 0), l = boxPts(itemsBox([it])).map(([x, y]) => [it.x + (x - it.x) * c - (y - it.y) * n, it.y + (x - it.x) * n + (y - it.y) * c]); texts.push({ x0: Math.min(...l.map((p) => p[0])), x1: Math.max(...l.map((p) => p[0])), y0: Math.min(...l.map((p) => p[1])), y1: Math.max(...l.map((p) => p[1])) }); }
    else if (it.k === 'path') it.pts.forEach((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); if (q) lines.push([p, q]); });
    else if (it.k === 'circle') lines.push([[it.c[0] - it.r, it.c[1]], [it.c[0] + it.r, it.c[1]]], [[it.c[0], it.c[1] - it.r], [it.c[0], it.c[1] + it.r]]);
  }
  const at = (d, y, more = 0, side = up) => {
    const k = [tip[0] + d * (reach + more), y], b = drawWeld({ P() {}, C() {}, T() {} }, { knee: k, dir: d, h: WELD_H }, weld), over = { x0: b.x0 - 0.3, x1: b.x1 + 0.3, y0: b.y0 - 0.3, y1: b.y1 + 0.3 }, gap = side > 0 ? b.y0 - tip[1] : tip[1] - b.y1;
    const on = texts.some((q) => q.x0 < over.x1 && q.x1 > over.x0 && q.y0 < over.y1 && q.y1 > over.y0), out = b.x0 < 11 || b.x1 > w - 11 || b.y0 < 11 || b.y1 > h - 11;
    return { knee: k, dir: d, gap, cost: (out ? 40 : 0) + (gap < 0.5 ? 10 : 0) + (on ? 10 : 0) + Math.min(6, 2 * lines.filter(([p, q]) => through(over, p, q)).length) + (texts.some((q) => through(q, tip, k)) ? 3 : 0) + Math.abs(y - knee[1]) * 0.12 + more * 0.1 + (d === dir ? 0 : 0.5 + turn) + (side === up ? 0 : 1 + turn) };
  };
  const here = at(dir, knee[1]);
  if (here.cost < 0.01) return here;
  // the nearest it can be over its arrow, and under it, and on from there
  const low = [up, -up].map((side) => [side, side === up && here.gap >= 0.8 ? knee[1] : tip[1] + side * (0.8 - at(dir, tip[1], 0, side).gap)]);
  return [here, ...low.flatMap(([side, y0]) => [0, 1.5, 3, 5, 7, 10, 13, 17, 21, 25].flatMap((more) => [0, 6, 12].flatMap((far) => [dir, -dir].map((d) => at(d, y0 + side * more, far, side)))))].reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a));
}

/** A symbol a person moved keeps its place; a longer one drawn there still ends inside the frame. */
function inFrame(sheet, { knee, dir }, weld) {
  const b = drawWeld({ P() {}, C() {}, T() {} }, { knee, dir, h: WELD_H }, weld), f = frameOf(sheet), into = (lo, hi, a, z) => (lo < a + 1 ? a + 1 - lo : hi > z - 1 ? z - 1 - hi : 0);
  return { knee: [knee[0] + into(b.x0, b.x1, f.x0, f.x1), knee[1] + into(b.y0, b.y1, f.y0, f.y1)], dir };
}

/** The weld symbols of this sheet that a person changed on it: another weld, another tail, more arrows, or none at all. Moving them is sheet-moves.js. */
function changeWelds(sheet, ctx, recs) {
  const S = sheet.S;
  const hidden = new Set((sheet.adjust?.moves?.hidden || []).map((h) => h.rec)), taken = new Set(), named = new Map(), here = weldsChanged(ctx, sheet.id);
  /** Its name for the revision clouds: by the marks of what it joins, the same when the drawing is made from an equal piece. */
  const nameOf = (key) => { const [k, view, ids = '', ...rest] = key.split('|'), s = crc([k, view, ids.replace(/#\d+$/, '').split('+').map((id) => ctx.marks.partMark.get(id) || id).sort(), rest.join('|').replace(/#\d+$/, '')]), n = named.get(s) || 0; named.set(s, n + 1); return 'note:e' + (n ? crc([s, n]) : s); };
  for (const rec of recs) {
    if (hidden.has(rec.id)) continue;   // sheet-moves.js took it off
    const { mark, stale } = weldEdit(rec, sheet, ctx), known = S.orphans.some((o) => o.id === rec.id);
    if (!mark || taken.has(mark.key) || (mark.stands?.length > 1 && !rec.hide)) {   // one symbol for many (weld-typ.js) never says what was changed for one of them
      if (!known) orphan(sheet, 'sheetEdits', rec.id, 'mark'); continue; }
    const unsure = !stale && rec.over && !here.has(mark.id);   // the words of the sheet would not say what this symbol does: the model's is drawn, and the change is listed
    if (stale || unsure) orphan(sheet, 'sheetEdits', rec.id, stale ? 'stale' : 'mark');   // stale: the model says another weld now, and that one is drawn
    taken.add(mark.key);
    const seen = autoWeld(S.items, mark.key, mark.bare);
    if (!seen) continue;   // hidden already
    const drop = (which) => { const rest = S.items.filter((_, i) => !which.has(i)); S.items.length = 0; for (const it of rest) S.items.push(it); };
    if (rec.hide) { drop(new Set(seen.at)); continue; }
    const ends = (rec.ends || []).map((a) => resolveAnchor(a, mark.view, S.views, ctx)), found = ends.filter((r) => r.ok).map((r) => r.at);
    if (found.length < ends.length && !known && !stale && !unsure) orphan(sheet, 'sheetEdits', rec.id, 'end');
    const over = !stale && !unsure && rec.over;
    if (!over && !rec.tail && !found.length) continue;
    if (over) drop(new Set(seen.at));
    const n0 = S.items.length;
    S.inView(mark.view || null, () => {
      if (over) drawWeld(S, { tips: mark.bare ? found : [seen.tip, ...found], ...(mark.bare && !rec.d ? { knee: seen.knee, dir: seen.dir } : rec.d ? inFrame(sheet, seen, over) : (({ knee, dir }) => ({ knee, dir }))(roomFor(S, seen, over, ctx.kit?.SHEET))), h: WELD_H }, over);
      else {
        for (const tip of found) drawArrow(S, tip, seen.knee, WELD_H);
        if (rec.tail && seen.tailAt >= 0) S.items[seen.tailAt] = { ...S.items[seen.tailAt], s: rec.tail };
        else if (rec.tail) drawTail(S, seen.end, seen.dir, rec.tail, WELD_H);
      }
      for (let i = n0; i < S.items.length; i++) S.items[i].mk = mark.key;   // still that weld's symbol
      const key = nameOf(mark.key);
      S.region(key, boxPts(itemsBox(S.items.filter((it) => it.mk === mark.key && !(it.k === 'path' && it.pts[0] === seen.tip)))));
      S.prints.set(key, crc([over || 0, rec.tail || '', rec.ends?.length || 0]));
    });
  }
}

/**
 * A text or a weld symbol that would run off the sheet, back inside its frame as far as it takes: its place is so far from what it is about, and that one moved, or it is on another sheet
 * now. Its arrows stay where they point. Lines and shapes are left: they are about what is under them.
 */
function onSheet(sheet, rec, f) {
  if (!['note', 'leader', 'weld'].includes(rec.kind)) return rec;
  const items = [], S = { P(pts) { items.push({ k: 'path', pts }); }, C(c, r) { items.push({ k: 'circle', c, r }); }, T(s, x, y, h, o = {}) { items.push({ k: 'text', s: String(s), x, y, h, align: o.align || 'left', bold: !!o.bold }); } };
  const b = itemsBox(items.slice(drawNote(S, rec, f.at, f.ends))), e = frameOf(sheet);
  if (!b || (b.x0 >= e.x0 && b.x1 <= e.x1 && b.y0 >= e.y0 && b.y1 <= e.y1)) return rec;
  const into = (lo, hi, a, z) => (hi - lo > z - a - 2 ? 0 : lo < a ? a + 1 - lo : hi > z ? z - 1 - hi : 0), off = rec.off || [0, 0];
  return { ...rec, off: [off[0] + into(b.x0, b.x1, e.x0, e.x1), off[1] + into(b.y0, b.y1, e.y0, e.y1)] };
}

export function drawAnnots(sheet, ctx) {
  const welds = (ctx.recs.sheetEdits?.get(sheet.id) || []).filter((r) => r.kind === 'weld' && (r.over || r.tail || r.ends || r.hide)), notes = ctx.recs.annots?.get(sheet.id) || [], S = sheet.S;
  if (welds.length && ctx.built) changeWelds(sheet, ctx, welds);
  for (const rec of notes) {
    const f = findNote(rec, S.views, ctx);
    if (!f.ok) { orphan(sheet, 'annots', rec.id, f.lost[0].why); continue; }
    S.inView(f.view, () => {
      const n0 = S.items.length, n = drawNote(S, onSheet(sheet, rec, f), f.at, f.ends);
      for (let i = n0; i < S.items.length; i++) S.items[i].note = rec.id;
      S.region('note:' + rec.id, boxPts(itemsBox(S.items.slice(n0 + n))));
      S.prints.set('note:' + rec.id, printOf(rec));
    });
  }
}
