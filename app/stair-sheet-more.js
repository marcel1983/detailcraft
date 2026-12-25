/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-sheet-more.js — the sheets of a stair with turns, landings and storeys (stair-sheet.js) that are mostly lists: the pieces with their marks and the order they go up in, bolts and
 * anchors; the treads; the cut list with weights. And what all of a stair's sheets are drawn with. No DOM.
 *   erectionSheets(X), treadSheets(X), cutSheets(X) → [sheet]
 *   orderOf(X)                                        → [{ id (the main part), key }] in the order of erection: what carries a landing, the landing, then the flight that comes to it
 *   seenView(X, S, id, parts, V, mx, my, { line })    the parts as they are seen, hidden lines left out, what is cut in thick lines
 *   boxIn(parts, at), listOf(S, x, y, rows, { right, room, h }) → y below, wrapTo(text, mm, h) → lines, zText(z)
 */
import { looseNuts } from './gen-shop.js';
import { placeOf } from './site-places.js';
import { t } from './i18n.js';
import { add, sub, mul, dot, cross, norm } from './geom.js';
import { worldCorners } from './plate.js';
import { dimStyle, plateText, lenText, sizeText, holeText, weightText, weightUnit, headText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { partSolid, viewOf } from './solidview.js';
import { textWidth } from './pdf.js';
import { fastenerTable, fastenerNotes } from './marks.js';

const THIN = { w: 0.18 }, Z = [0, 0, 1];
export const zText = (z) => (z > 0.05 ? '+' : z < -0.05 ? '−' : '±') + lenText(Math.abs(Math.round(z * 10) / 10));
export function wrapTo(text, mm, h) { const out = ['']; for (const w of String(text).split(' ')) { const l = out[out.length - 1], next = l ? l + ' ' + w : w; if (l && textWidth(next, h) > mm) out.push(w); else out[out.length - 1] = next; } return out; }
const SOLID = new WeakMap(), solidOf = (p) => SOLID.get(p) || SOLID.set(p, partSolid(p)).get(p);
/** The corners of a part as it is cut. */
export const cornersOf = (p) => { const e = p.bends ? null : solidOf(p).ends; return e ? e.flatMap((q) => q.loops[0]) : worldCorners(p); };
export function boxIn(parts, at) { const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }; for (const p of parts) for (const c of cornersOf(p)) { const [x, y] = at(c); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } return b; }
/** A table as wide as what is in it: the first row its heads; right: the columns of numbers. A last column wider than the room left is wrapped. */
export function listOf(S, x, y, rows, { right = [], room = Infinity, h = 2.1, total = false } = {}) {
  const R = new Set(right), gap = 3, last = rows[0].length - 1, w = rows[0].map((_, i) => Math.max(...rows.map((r, j) => textWidth(r[i] || '', h, !j)))), sum = () => w.reduce((a, v) => a + v + gap, -gap);
  let wide = -1; if (sum() > room) { wide = w.reduce((b, v, i) => (!R.has(i) && v > w[b] ? i : b), R.has(0) ? last : 0); w[wide] = Math.max(16, w[wide] - (sum() - room)); }
  const at = []; let cx = x; for (const [i, v] of w.entries()) { at.push(R.has(i) ? cx + v : cx); cx += v + gap; } const end = cx - gap;
  rows.forEach((r, j) => { const cells = r.map((c, i) => (i === wide ? wrapTo(c || '', w[i], h) : [c || ''])), n = Math.max(...cells.map((c) => c.length)); cells.forEach((c, i) => c.forEach((s, m) => S.T(s, at[i], y - m * (h + 0.9), h, { bold: !j || (total && j === rows.length - 1), align: R.has(i) ? 'right' : 'left' }))); y -= (n - 1) * (h + 0.9); if (!j || (total && j === rows.length - 2)) S.P([[x, y - 1.3], [end, y - 1.3]], THIN); y -= h * 1.9; });
  return y;
}
export function seenView(X, S, id, parts, V, mx, my, { line = { w: 0.25 }, tips = false } = {}) {
  const at = (p) => { const r = sub(p, V.o); return [dot(r, V.R), dot(r, V.U), dot(r, V.N)]; }, near = V.near ?? Infinity, seen = parts.filter((p) => cornersOf(p).some((c) => at(c)[2] < near)), r = viewOf(seen.map(solidOf), V), M = (p) => [mx(p[0]), my(p[1])];
  S.view(id, mx, my, [mx(V.win[0]), my(V.win[2]), mx(V.win[1]), my(V.win[3])], { o: V.o, R: V.R, U: V.U, space: 'world', ids: seen.map((p) => p.id) });
  for (const p of seen) S.region('part:' + p.id, cornersOf(p).map((c) => M(at(c))));
  for (const l of r.lines) S.P(l.map(M), line); for (const l of r.cut) S.P(l.map(M), { w: 0.4 });
  return tips ? r.tips.map((q) => ({ id: q.part.id ?? q.part, at: M(q.p) })) : r;
}

/** Where a view of w × h mm goes: { x0, x1, y0, y1 }, clear of the title block, over it or beside it, whichever lets it be larger. l, r, b, t: the room its dimensions take; side: a list at the right. */
export function roomFor(kit, w, h, { l, r, b, t: top, side = 0 }) {
  const A = kit.area(), tb = kit.titleRoom(), x0 = A.x0 + l, x1 = A.x1 - side - r, y1 = A.y1 - top, size = (q) => (q.x1 - q.x0 < 20 || q.y1 - q.y0 < 20 ? Infinity : Math.max(kit.pickScale(w, q.x1 - q.x0), kit.pickScale(h, q.y1 - q.y0)));
  const over = { x0, x1, y0: A.y0 - 4 + b, y1 }, beside = { x0, x1: tb.w ? Math.min(x1, kit.SHEET.w - 14 - tb.w - r) : x1, y0: 14 + b, y1 }; return size(beside) < size(over) ? beside : over;
}
/** A point by the grids (site-places.js), its distances in the units of the sheet. */
export const spotText = (state, p) => { const q = state.grids?.x?.length && state.grids?.y?.length ? placeOf(state, p, add(p, [0, 0, 1])) : p.slice(0, 2).map((v) => lenText(Math.round(v))).join(', '); return dimStyle().units === 'ftin' ? q.replace(/([+−])(\d+)(?=\/|$)/g, (_, w, v) => w + lenText(Number(v))) : q; };
/** The pieces sent, in the order they go up. */
export function orderOf(X) {
  const { ctx: { marks }, own, st, G } = X, main = own.filter((p) => marks.asmOf.get(p.id) === p.id).map((p) => ({ id: p.id, key: p.id.slice(st.id.length + 1) })), out = [], used = new Set(), take = (test) => { for (const q of main) if (!used.has(q.id) && test(q.key)) { used.add(q.id); out.push(q); } }, of = (id, k) => k.startsWith(id) && !/^\d/.test(k.slice(id.length));
  const landing = (l) => { if (!l) return; take((k) => of(l.id, k) && /post|bracket|arm|rod/.test(k) && !/brace/.test(k)); take((k) => k === l.main); take((k) => of(l.id, k)); };
  for (const f of G.flights) { landing(G.landings.find((l) => l.id === f.below)); landing(G.landings.find((l) => l.id === f.above)); take((k) => k === f.main); take((k) => of(f.id, k) && /^f\d+stringerL\d+$/.test(k)); take((k) => of(f.id, k)); }
  for (const l of G.landings) landing(l); take(() => true); return out;
}
/** What a piece is called: the flight or the landing it is of, else its own name. */
function called(X, q) { const { G } = X, f = G.flights.find((x) => q.key === x.main || new RegExp('^' + x.id + 'stringerL\\d+$').test(q.key)), l = G.landings.find((x) => x.main === q.key), p = X.part(q.key); return f ? t('sheet.st.at.flight', { n: f.n }) + (q.key !== f.main ? ', ' + t('sheet.st.upper') : '') : l ? t('sheet.st.at.land', { n: l.n }) : /^r.*top\d+$/.test(q.key) ? t('sheet.st.at.line') : p.role; }

export function erectionSheets(X) {
  const { kit, ctx, st, own, G } = X, { built, marks } = ctx, S = kit.sheetBuilder(), A = kit.area(), order = orderOf(X), W = kit.SHEET.w; kit.frameOfSheet(S); const title = X.title('erect'); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true });
  const asm = order.map((q) => { const parts = own.filter((p) => marks.asmOf.get(p.id) === q.id), f = X.part(q.key).frame, pts = parts.flatMap(cornersOf), ext = [f.x, f.u, f.v].map((a) => { const v = pts.map((c) => dot(sub(c, f.o), a)); return Math.max(...v) - Math.min(...v); }).sort((a, b) => b - a); return { ...q, mark: marks.asmMark.get(q.id) || '', kg: parts.reduce((s, p) => s + p.weight, 0), l: ext[0], w: ext[1], z: Math.min(...pts.map((c) => c[2])), n: 1 }; }).reduce((l, q) => { const o = l[l.length - 1]; if (o && o.mark === q.mark && Math.max(o.l, q.l) < 300) o.n++; else l.push(q); return l; }, []); asm.forEach((q, i) => { q.no = i + 1; });   // small loose plates alike: one line
  // seen from over the stair's right foot, up to the left
  const org = X.W([0, 0]), side = G.landings[0]?.s || 1, a = sub(X.W([1, 0]), org), b = mul(sub(X.W([0, 1]), org), side), N = norm(add(add(mul(a, -0.55), mul(b, -0.8)), [0, 0, 0.62])), U = norm(sub(Z, mul(N, N[2]))), R = cross(U, N), at = (p) => { const r = sub(p, org); return [dot(r, R), dot(r, U)]; }, box = boxIn(own, at);
  const table = [['', t('sheet.gen.mark'), t('sheet.st.piece'), t('sheet.st.size'), weightUnit(), t('sheet.st.bottom')], ...asm.map((q) => [String(q.no), q.mark, called(X, q) + (q.n > 1 ? ' ×' + q.n : ''), lenText(Math.round(q.l)) + ' x ' + lenText(Math.round(q.w)), weightText(q.kg, 1), zText(q.z)])];
  const right = Math.min(150, (A.x1 - A.x0) * 0.4), room = { x0: A.x0 + 14, x1: A.x1 - right - 16, y0: A.y0 - 14, y1: A.y1 - 14 }, k = sheetScale('views', Math.max(kit.pickScale(box.x1 - box.x0, room.x1 - room.x0), kit.pickScale(box.y1 - box.y0, room.y1 - room.y0))), mx = (v) => (room.x0 + room.x1) / 2 + (v - (box.x0 + box.x1) / 2) / k, my = (v) => (room.y0 + room.y1) / 2 + (v - (box.y0 + box.y1) / 2) / k;
  S.inView('3d', () => {
    const tips = seenView(X, S, '3d', own, { o: org, R, U, N, win: [box.x0 - 20, box.x1 + 20, box.y0 - 20, box.y1 + 20], step: k }, mx, my, { line: { w: 0.18 }, tips: true });
    for (const q of asm) { const tip = tips.find((x) => x.id === q.id) || tips.find((x) => marks.asmOf.get(x.id) === q.id), p = X.part(q.key), c = at(mul(add(p.start, p.end), 0.5)), to = tip ? tip.at : [mx(c[0]), my(c[1])]; S.mark('mark', q.id, to, () => balloon(S, kit, q, to, room, !tip)); }
  });
  // the lists: at the right from the top, going on to a second sheet when they are long
  const x = A.x1 - right, all = [table.slice(1)], per = Math.floor((A.y1 - 4 - A.y0) / 4.2), from = S.items.length; let rows = all[0].slice(0, per), y = A.y1 - 2;
  S.T(t('sheet.st.order'), x, y + 5, 2.8, { bold: true }); y = listOf(S, x, y, [table[0], ...rows], { right: [0, 3, 4, 5], room: right }); S.says('order', rows, from);
  const nuts = looseNuts({ byId: built.byId, stairRooms: [...(built.stairRooms || [])].filter(([id]) => id === st.id) }), bolts = built.bolts.filter((q) => q.stair === st.id), bt = bolts.length || nuts.length ? fastenerTable(bolts, { cols: ['marks.col.fastener', 'marks.col.diameter', 'marks.col.length', 'marks.col.grade', 'marks.col.count', 'fast.col.kg'], bolt: 'marks.bolt', rod: 'marks.anchor-rod' }, [], nuts) : null;
  const notes = [t('sheet.st.note.order'), t('sheet.st.note.brace'), ...(bolts.length ? fastenerNotes(bolts) : [])], total = asm.reduce((s, q) => s + q.kg * q.n, 0), sheets = [X.sheet('E1', title, S, kit.ratio(k))];
  S.T(t('sheet.st.total', { n: asm.reduce((s, q) => s + q.n, 0), kg: weightText(total, 1) + ' ' + weightUnit() }), x, y - 1, 2.1, { bold: true }); y -= 8;
  let P = S, px = x, py = y, pw = right; const need = (bt ? bt.length * 4 + 8 : 0) + 24, rest = all[0].slice(per);
  if (rest.length || y - need < A.y0) { P = kit.sheetBuilder(); kit.frameOfSheet(P); const two = title + ' 2'; P.T(two, 22, kit.SHEET.h - 18, 4.2, { bold: true }); px = A.x0 + 7; py = A.y1 - 4; pw = Math.min(180, W - 60); sheets.push(X.sheet('E2', two, P, '—')); if (rest.length) { py = listOf(P, px, py, [table[0], ...rest.slice(0, per)], { right: [0, 3, 4, 5], room: pw }) - 6; if (py - need < A.y0) { px += pw + 12; py = A.y1 - 4; pw = Math.min(180, A.x1 - px); } } }
  if (bt) { const f2 = P.items.length; P.T(t('sheet.st.bolts'), px, py, 2.8, { bold: true }); py = listOf(P, px, py - 5, bt, { right: [1, 2, 4, 5], room: pw }) - 3; P.says('bolts', bt, f2); }
  for (const s of notes) for (const l of wrapTo(s, pw, 2.1)) { P.T(l, px, py, 2.1); py -= 3.5; }
  return sheets;
}
/** The number in the order and the mark, off the steel, with a line to the piece: dashed to one that the others hide. */
function balloon(S, kit, q, p, room, hidden) {
  const text = q.no + '  ' + q.mark, w = textWidth(text, 2.4, true), h = 2.4; let best = null;
  for (let r = 6; r <= 90 && !best; r += 3) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, x = p[0] + r * Math.cos(a), y = p[1] + r * Math.sin(a), x0 = Math.cos(a) >= 0 ? x + 0.8 : x - w - 0.8, b = { x0: x0 - 1.2, x1: x0 + w + 1.2, y0: y - 1.6, y1: y + 2.6 }; if (b.x0 < room.x0 - 10 || b.x1 > room.x1 + 14 || b.y0 < room.y0 - 10 || b.y1 > room.y1 + 10 || S.taken.some((o) => o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0) || kit.linesAt(S, text, x0, y - 0.8, h, { bold: true })) continue; best = { x, y, x0, b }; break; }
  if (!best) best = { x: p[0], y: p[1] + 3, x0: p[0], b: { x0: p[0], x1: p[0] + w, y0: p[1] + 2, y1: p[1] + 6 } };
  S.C(p, 0.4, { w: 0.18, fill: true }); S.P([p, [best.x, best.y]], hidden ? { w: 0.18, dash: [1.5, 1] } : THIN); S.P([[best.x0 - 0.8, best.y - 1.4], [best.x0 + w + 0.8, best.y - 1.4]], THIN); S.P([[best.x, best.y], [best.x, best.y - 1.4]], THIN); S.label(text, best.x0, best.y - 0.8 + 0.3, h, { bold: true }); S.taken.push(best.b);
}

export function treadSheets(X) {
  const { kit, ctx, st, G } = X, { built, marks } = ctx, by = new Map(), A = kit.area();
  for (const s of G.steps) { const p = X.part(s.key); if (!p) continue; const k = marks.partMark.get(p.id), q = by.get(k) || by.set(k, { mark: k, p, s, at: [], f: G.flights.find((f) => f.id === s.flight) }).get(k); q.at.push(s); }
  if (!by.size) return []; const list = [...by.values()], cols = Math.max(1, Math.floor((A.x1 - A.x0) / 180)), rows = Math.max(1, Math.floor((A.y1 - A.y0) / 100)), per = cols * rows, pages = Math.ceil(list.length / per), cw = (A.x1 - A.x0) / cols, ch = (A.y1 - A.y0) / rows, out = [];
  for (let k = 0; k < pages; k++) {
    const S = kit.sheetBuilder(), title = X.title('treads') + (pages > 1 ? ' ' + (k + 1) + ' / ' + pages : ''), scales = new Set(); kit.frameOfSheet(S); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true }); S.T(t('sheet.st.treads.sub'), 22, kit.SHEET.h - 23, 2.1);
    list.slice(k * per, (k + 1) * per).forEach((q, i) => {
      const x0 = A.x0 + (i % cols) * cw, y1 = A.y1 - 2 - Math.floor(i / cols) * ch, p = q.p, fx = X.part(q.f.main)?.frame.x || [1, 0, 0], go = norm([fx[0], fx[1], 0]), left = cross(Z, go), o = p.start;
      const mine = [p, ...built.parts.filter((x) => x.attachTo === p.id)], pair = built.parts.filter((x) => x.stair === st.id && x !== p && x.id !== p.id && x.id === p.id.replace('tread', 'riser')), solids = [...mine, ...pair];
      const end = { o, R: go, U: Z, N: mul(left, -1) }, top = { o, R: left, U: mul(go, -1), N: Z }, atE = (c) => { const r = sub(c, o); return [dot(r, end.R), dot(r, end.U)]; }, atT = (c) => { const r = sub(c, o); return [dot(r, top.R), dot(r, top.U)]; }, bE = boxIn(solids, atE), bT = boxIn(mine, atT), bP = boxIn([p], atE);
      const nE = sheetScale('details', Math.max(kit.pickScale(bE.x1 - bE.x0, cw * 0.36), kit.pickScale(bE.y1 - bE.y0, ch - 62))), nT = sheetScale('views', Math.max(kit.pickScale(bT.x1 - bT.x0, cw * 0.4), kit.pickScale(bT.y1 - bT.y0, ch - 55))); if (!q.s.bars) { scales.add(nE); scales.add(nT); }
      S.T(q.mark, x0 + 4, y1 - 5, 3.4, { bold: true }); S.T(t('sheet.st.tread.n', { n: q.at.length, name: p.role }), x0 + 6 + textWidth(q.mark, 3.4, true), y1 - 5, 2.4);
      const cy = y1 - 14 - (ch - 40) / 2, ex = x0 + 22 + cw * 0.18, tx = x0 + cw * 0.74, EX = (v) => ex + (v - (bE.x0 + bE.x1) / 2) / nE, EY = (v) => cy + (v - (bE.y0 + bE.y1) / 2) / nE, TX = (v) => tx + (v - (bT.x0 + bT.x1) / 2) / nT, TY = (v) => cy + (v - (bT.y0 + bT.y1) / 2) / nT, id = 'tread:' + q.mark;
      Object.assign(S.cad.scales, { [id]: nE, [id + ':top']: nT }); if (q.s.bars) boughtTread(S, kit, q, { x0, y1, cw, ch, cy, wide: p.length, deep: bP.x1 - bP.x0, id, scales }); else { S.inView(id, () => { const seen = viewOf(solids.map(solidOf), { ...end, win: [bE.x0 - 5, bE.x1 + 5, bE.y0 - 5, bE.y1 + 5], step: 2 }); for (const l of [...seen.lines, ...seen.cut]) S.P(l.map(([a, b]) => [EX(a), EY(b)]), { w: 0.35 }); S.region('part:' + p.id, [[EX(bE.x0), EY(bE.y0)], [EX(bE.x1), EY(bE.y1)]]);
        S.dimH(EX(bP.x0), EX(bP.x1), EY(bE.y0) - 7, EY(bE.y0) - 1, bP.x1 - bP.x0, id); S.dimV(EY(bP.y0), EY(bP.y1), EX(bE.x0) - 7, EX(bE.x0) - 1, bP.y1 - bP.y0, id, -1); if (pair.length) S.dimV(EY(bE.y0), EY(bE.y1), EX(bE.x1) + 8, EX(bE.x1) + 1, bE.y1 - bE.y0, id, 1); S.T(t('sheet.st.tread.end') + '  ' + kit.ratio(nE), ex, EY(bE.y1) + 4, 2.2, { align: 'center', bold: true }); });
      S.inView(id + ':top', () => { const seen = viewOf(mine.map(solidOf), { ...top, win: [bT.x0 - 5, bT.x1 + 5, bT.y0 - 5, bT.y1 + 5], step: 5 }); for (const l of seen.lines) S.P(l.map(([a, b]) => [TX(a), TY(b)]), { w: 0.35 }); S.dimH(TX(bT.x0), TX(bT.x1), TY(bT.y0) - 7, TY(bT.y0) - 1, bT.x1 - bT.x0, id); S.dimV(TY(bT.y0), TY(bT.y1), TX(bT.x1) + 7, TX(bT.x1) + 1, bT.y1 - bT.y0, id, 1); S.T(t('sheet.view.top') + '  ' + kit.ratio(nT), tx, TY(bT.y1) + 4, 2.2, { align: 'center', bold: true }); S.T(t('sheet.st.tread.front'), tx, TY(bT.y1) - 4, 2, { align: 'center' }); }); }
      const steps = [...new Set(q.at.map((s) => s.n))].map((n) => { const l = q.at.filter((s) => s.n === n && s.j > 0).map((s) => s.j), top = l.length < q.at.filter((s) => s.n === n).length; return [l.length ? t('sheet.st.tread.at', { n, steps: runs(l) }) : '', top ? t('sheet.st.tread.land', { n }) : ''].filter(Boolean).join('; '); }).join('; '), fill = G.fill.filter((f) => q.at.some((s) => s.flight === f.of && s.j === f.step)), m3 = fill.reduce((a, f) => a + f.m3, 0);
      const flat = p.bends ? [t('sheet.st.tread.flat', { l: lenText(Math.round(bandOf(p)[0] * 10) / 10), w: lenText(Math.round(bandOf(p)[1] * 10) / 10) })] : [], holes = q.s.bars ? [t('sheet.st.tread.bars', { h: lenText(q.s.bars.deep), t: sizeText(q.s.bars.t), p: lenText(q.s.bars.pitch) }), ...(q.s.ends ? [t('sheet.st.tread.ends', { t: sizeText(q.s.ends.t), h: lenText(q.s.ends.h), n: q.s.ends.at.length, d: holeText(q.s.ends.d) })] : [])] : p.holes.length ? [t('sheet.st.tread.holes', { n: p.holes.length, d: holeText(p.holes[0].d) })] : [];
      let y = y1 - ch + 17; for (const s of [steps, `${plateText(p.profileName)} x ${lenText(p.length)}  ${p.material}  ${weightText(p.weight, 1)} ${weightUnit()}`, ...flat, ...holes, ...(m3 ? [t('sheet.st.tread.fill', { v: weightText(m3 / q.at.length * 1000, 1), all: weightText(m3 * 1000, 0) })] : [])]) for (const l of wrapTo(s, cw - 10, 2.1)) { S.T(l, x0 + 4, y, 2.1); y -= 3.4; }
    });
    out.push(X.sheet('T' + (k + 1), title, S, scales.size === 1 ? kit.ratio([...scales][0]) : t('sheet.field.scales')));
  }
  return out;
}
/** A grating tread as its maker needs it: from its end, with the end plate and its holes, and from above, its bearing bars across the stair. The model has it as a sheet of its weight only. */
function boughtTread(S, kit, q, { x0, y1, cw, ch, cy, wide, deep, id, scales }) {
  const { bars, ends } = q.s, h = Math.max(bars.deep, ends?.h || 0), nE = sheetScale('details', Math.max(kit.pickScale(deep, cw * 0.36), kit.pickScale(h, ch - 62))), nT = sheetScale('views', Math.max(kit.pickScale(wide, cw * 0.36), kit.pickScale(deep, ch - 55))); scales.add(nE); scales.add(nT);
  Object.assign(S.cad.scales, { [id]: nE, [id + ':top']: nT });
  const ex = x0 + 22 + cw * 0.18, tx = x0 + cw * 0.74, EX = (v) => ex + (v - deep / 2) / nE, EY = (v) => cy + (h / 2 - v) / nE, TX = (v) => tx + (v - wide / 2) / nT, TY = (v) => cy + (deep / 2 - v) / nT, box = (X, Y, a, b, c, d) => [[X(a), Y(c)], [X(b), Y(c)], [X(b), Y(d)], [X(a), Y(d)]];   // EY, TY: down from the walking surface, back from the front
  S.inView(id, () => {
    S.P(box(EX, EY, 0, deep, 0, bars.deep), { w: ends ? 0.18 : 0.35, closed: true }); if (ends) S.P(box(EX, EY, 0, deep, 0, ends.h), { w: 0.35, closed: true }); S.region('part:' + q.p.id, [[EX(0), EY(h)], [EX(deep), EY(0)]]);
    for (const a of ends?.at || []) { const c = [EX(a), EY(ends.down)], r = ends.d / 2 / nE; S.C(c, r, { w: 0.25 }); S.P([[c[0] - r - 1, c[1]], [c[0] + r + 1, c[1]]], THIN); S.P([[c[0], c[1] - r - 1], [c[0], c[1] + r + 1]], THIN); }
    S.chainH([0, ...(ends?.at || []), deep], EX, EY(h) - 7, EY(h) - 1, -6, id); S.chainV(ends ? [h - ends.h, h - ends.down, h] : [0, h], (v) => EY(h - v), EX(0) - 7, EX(0) - 1, -6, id); if (ends) S.dimV(EY(bars.deep), EY(0), EX(deep) + 7, EX(deep) + 1, bars.deep, id, 1);
    S.T(t('sheet.st.tread.end') + '  ' + kit.ratio(nE), ex, EY(0) + 4, 2.2, { align: 'center', bold: true });
  });
  S.inView(id + ':top', () => {
    S.P(box(TX, TY, 0, wide, 0, deep), { w: 0.35, closed: true }); if (ends) for (const a of [ends.t, wide - ends.t]) S.P([[TX(a), TY(0)], [TX(a), TY(deep)]], THIN);
    const n = Math.floor(deep / bars.pitch), few = Math.min(n, 3); for (let i = 1; i <= few; i++) S.P([[TX(ends?.t || 0), TY(i * bars.pitch)], [TX(wide - (ends?.t || 0)), TY(i * bars.pitch)]], { w: 0.13 });
    S.dimH(TX(0), TX(wide), TY(deep) - 7, TY(deep) - 1, wide, id); S.dimV(TY(deep), TY(0), TX(wide) + 7, TX(wide) + 1, deep, id, 1); S.T(t('sheet.view.top') + '  ' + kit.ratio(nT), tx, TY(0) + 7, 2.2, { align: 'center', bold: true }); S.T(t('sheet.st.tread.front'), tx, TY(0) + 1.4, 2, { align: 'center' });
  });
}
const bandOf = (p) => [p.length, p.profile.b || p.profile.width];
/** 1, 2, 3, 5 → "1–3, 5". */
export function runs(list) { const l = [...new Set(list)].sort((a, b) => a - b), out = []; for (const v of l) { const q = out[out.length - 1]; if (q && v === q[1] + 1) q[1] = v; else out.push([v, v]); } return out.map(([a, b]) => (a === b ? String(a) : a + '–' + b)).join(', '); }

/** How an end is cut: square, or its angle in the web and across the flanges. */
export function cutText(c, round = false) { if (!c) return t('sheet.st.square'); if (c.saddle) return t('sheet.st.cut.saddle'); const d = (k) => Math.round(Math.atan(Math.abs(k || 0)) * 1800 / Math.PI) / 10, w = d(c.kv), f = d(c.ku); return [w >= 0.1 ? t(round ? 'sheet.st.cut.up' : 'sheet.st.cut.web', { a: w }) : '', f >= 0.1 ? t(round ? 'sheet.st.cut.side' : 'sheet.st.cut.flange', { a: f }) : ''].filter(Boolean).join(' ') || t('sheet.st.square'); }
export function cutSheets(X) {
  const { kit, ctx: { marks }, own, G } = X, A = kit.area(), by = new Map(), mineIds = new Set(own.map((p) => p.id)); for (const p of own) { const k = marks.partMark.get(p.id) || p.id; (by.get(k) || by.set(k, []).get(k)).push(p); }
  const rows = [...by].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([k, l]) => { const p = l[0], names = [...new Set(l.map((q) => q.role))]; return [k, String(l.length), names[0] + (names.length > 1 ? ' +' + (names.length - 1) : ''), plateText(p.profileName), lenText(Math.round(p.length * 10) / 10), p.profile.kind === 'PL' ? '' : cutText(p.endCuts?.start, p.profile.kind === 'CHS'), p.profile.kind === 'PL' ? '' : cutText(p.endCuts?.end, p.profile.kind === 'CHS'), p.material, weightText(p.weight, 1), weightText(p.weight * l.length, 1)]; });
  const kg = own.reduce((s, p) => s + p.weight, 0), head = [t('sheet.parts.col.part'), t('sheet.parts.col.qty'), t('sheet.st.piece'), t('sheet.parts.col.profile'), t('sheet.parts.col.length'), t('sheet.st.cut.start'), t('sheet.st.cut.end'), t('sheet.parts.col.material'), headText(t('sheet.parts.col.kg-each')), weightUnit()], m3 = G.fill.reduce((a, f) => a + f.m3, 0), full = Math.floor((A.y1 - 6 - 18) / 3.99) - 3, short = Math.floor((A.y1 - 6 - A.y0) / 3.99) - 3;
  rows.push(['', String(own.length), t('marks.total'), '', '', '', '', '', '', weightText(kg, 1)]);
  const wide = A.x1 - A.x0 - 14 - (kit.SHEET.strip ? 0 : 164), per = wide > 200 ? full : short, pages = Math.ceil(rows.length / per), out = [];
  for (let k = 0; k < pages; k++) {
    const S = kit.sheetBuilder(), title = X.title('cut') + (pages > 1 ? ' ' + (k + 1) + ' / ' + pages : ''), mine = rows.slice(k * per, (k + 1) * per); kit.frameOfSheet(S); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true });
    listOf(S, A.x0 + 7, A.y1 - 4, [head, ...mine], { right: [1, 4, 8, 9], room: per === full ? wide : A.x1 - A.x0 - 14, total: k === pages - 1 }); S.says('cut', mine, 0);
    const x = per === full ? A.x0 + 7 + wide + 6 : A.x0 + 7; let y = per === full ? A.y1 - 4 : A.y0 - 10; const mates = own.filter((p) => { const a = marks.asmOf.get(p.id); return a && a !== p.id && !mineIds.has(a); }); for (const s of [t('sheet.st.note.cut'), ...(rows.some((r) => / \+\d+$/.test(r[2])) ? [t('sheet.st.note.more')] : []), ...(mates.length ? [t('sheet.st.note.mates', { n: mates.length, kg: weightText(mates.reduce((s, p) => s + p.weight, 0), 1) + ' ' + weightUnit() })] : []), ...(m3 ? [t('sheet.st.note.fill', { v: weightText(m3, 2), kg: weightText(G.fill.reduce((a, f) => a + f.m3 * f.kgm3, 0), 0) + ' ' + weightUnit() })] : [])]) for (const l of wrapTo(s, per === full ? 156 : 200, 2.1)) { S.T(l, x, y, 2.1); y -= 3.5; }
    out.push(X.sheet('C' + (k + 1), title, S, '—'));
  }
  return out;
}
