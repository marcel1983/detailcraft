/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-sheet.js — a nesting on paper, in the project's title block: first its lists, then each sheet with its pieces drawn true to shape, numbered in cutting order, and their table. No DOM.
 *   nestSheets(ctx, nest, info) → [sheet]        info { paper, block, office, dims, date, model } as load-sheet.js
 */
import { t } from './i18n.js';
import { KIT, SHEET } from './drawings.js';
import { weightText, weightUnit } from './dim-style.js';
import { lines, grid } from './load-sheet.js';
import { placed, holeLoop, turnLoop, chords } from './pnest-geo.js';
import { cutPlan, markOf, markSpot, bendLines } from './pnest-order.js';
import { useOf, sheetKg, clashesOn, wrongIn } from './pnest-job.js';
import { allTables, piecesTable, sheetName, sizeOf, sourceOf, steelOf, splicedIn, formedSay, pc } from './pnest-list.js';

const THIN = { w: 0.13 }, KEEP = { w: 0.25, dash: [3, 1.2] };
/** Width of a table's columns: as its texts need, together no more than w. */
function widths(rows, numeric, w, h = 2.3) { const n = rows[0].map((_, k) => Math.max(...rows.map((r) => String(r[k] ?? '').length)) * h * 0.62 + 4), sum = n.reduce((a, b) => a + b, 0), f = Math.min(1, w / sum); return rows[0].map((head, k) => ({ head, w: n[k] * f, right: numeric.includes(k) })); }

/** Where a remnant's name goes: in the tallest band of it that takes h, at its left edge; its own box may have a piece in the corner. */
function inRest(loop, h) {
  const ys = [...new Set(loop.map((p) => Math.round(p[1] * 10) / 10))].sort((a, b) => a - b); let best = null;
  for (let i = 0; i + 1 < ys.length; i++) { const y = (ys[i] + ys[i + 1]) / 2, xs = loop.flatMap((p, k) => { const q = loop[(k + 1) % loop.length]; return (p[1] - y) * (q[1] - y) < 0 ? [p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])] : []; }).sort((a, b) => a - b), tall = ys[i + 1] - ys[i]; if (xs.length > 1) { const got = { x: xs[0], y: ys[i], tall, wide: xs[xs.length - 1] - xs[0] }, good = Math.min(tall, h) * 1e4 + got.wide; if (!best || good > best.good) best = { ...got, good }; } }
  return best;
}
const restSize = (loop) => { const xs = loop.map((p) => p[0]), ys = loop.map((p) => p[1]); return mm(Math.max(...xs) - Math.min(...xs)) + ' x ' + mm(Math.max(...ys) - Math.min(...ys)); };
const mm = (v) => String(Math.round(v));

export function nestSheets(ctx, nest, info) {
  return KIT.withSheet({ paper: info.paper, block: info.block, office: info.office || null, dims: info.dims || null, scale: null }, () => {
    const A = KIT.area(), W = A.x1 - A.x0, room = KIT.titleRoom(), low = SHEET.strip ? A.y0 : 16, left = SHEET.strip ? A.x1 : SHEET.w - room.w - 16, pages = [], wrong = wrongIn(ctx, nest).by;
    const page = (kind, title, scale = '') => { const S = KIT.sheetBuilder(); KIT.frameOfSheet(S); S.T(title, A.x0, SHEET.h - 19, 4.2, { bold: true }); S.T([info.model, nest.date].filter(Boolean).join('   ·   '), A.x0, SHEET.h - 24, 2.5); pages.push({ S, kind, title, scale }); return S; };
    // ---- the lists ----
    let S = page('list', t('pnest.sheet.lists', { name: nest.name })), y = A.y1 - 3;
    for (const [title, rows, numeric, tab] of allTables(ctx, nest)) {
      if (tab === t('pnest.t.pieces')) continue; const wrap = tab === t('pnest.t.out') ? rows.flatMap((r, i) => (i ? lines(r[4], W * 0.6, 2.3).map((s, k) => (k ? ['', '', '', '', s] : [...r.slice(0, 4), s])) : [r])) : rows, cols = widths(wrap, numeric, W); let k = 1;
      while (k < wrap.length) { if (y - 18 < A.y0) { S = page('list', t('pnest.sheet.lists', { name: nest.name })); y = A.y1 - 4; } S.T(title, A.x0, y, 2.9, { bold: true }); y -= 5.5; const fit = Math.max(1, Math.floor((y - A.y0 - 3) / 4.6)), part = wrap.slice(k, k + fit); y = grid(S, A.x0, y, cols, part.map((r) => r.map((v) => String(v ?? '')))) - 10; k += fit; }
    }
    const bits = splicedIn(nest); for (const s of [...(bits.length ? lines(t('pnest.spliced', { list: bits.join(', ') }), W, 2.2) : []), ...formedSay(nest.shapes).flatMap((q) => lines(q, W, 2.2)), ...lines(t('pnest.sheet.note'), W, 2.2)]) { if (y < A.y0 + 4) { S = page('list', t('pnest.sheet.lists', { name: nest.name })); y = A.y1 - 4; } S.T(s, A.x0, y, 2.2); y -= 3.6; }
    // ---- each sheet ----
    nest.sheets.forEach((s, no) => {
      const n = KIT.SCALES.find((q) => s.L / q + 14 <= W && s.W / q + 26 <= (A.y1 - A.y0) * 0.85) || 1000, name = sheetName(nest, no), title = t('pnest.sheet.one', { name, steel: steelOf(s) }); let P1 = page('nest', title, '1:' + n); const X = A.x0 + 10, Y = A.y1 - 12 - s.W / n, on = ([x, y1]) => [X + x / n, Y + y1 / n], plan = cutPlan(nest, s), told = new Map(plan.pieces.map((i, k) => [i, k + 1]));
      const line = (l, o) => P1.P(chords(l, 0.02).map(on), { closed: true, ...o }); line(s.out || [[0, 0], [s.L, 0], [s.L, s.W], [0, s.W]], { w: 0.5 }); for (const l of s.open || []) line(l, { w: 0.5 });
      s.items.forEach((q, i) => {
        const shape = nest.shapes[q.k], g = placed(shape, q); line(g.o, { w: 0.3 }); for (const l of g.i) line(l, { w: 0.25 }); for (const h of g.h) if (h[3]) line(holeLoop(h), THIN); else P1.C(on(h), h[2] / 2 / n, { w: 0.13 });
        for (const l of bendLines(shape)) P1.P(turnLoop(l, q.a || 0, q.x, q.y).map(on), { w: 0.18, dash: [4, 1, 1, 1] });
        for (const [text, h] of [[told.get(i) + '  ' + markOf(shape), 2.2], [String(told.get(i)), 2.2]]) { const at = markSpot(shape, text, h * n); if (!at) continue; const [p] = turnLoop([[at.x, at.y]], q.a || 0, q.x, q.y); let a = (at.a + (q.a || 0)) % 360; if (a > 90.01 && a <= 270.01) a = (a + 180) % 360; const r = a * Math.PI / 180, hh = at.h / n, [px, py] = on(p); P1.T(text, px + Math.sin(r) * hh * 0.36, py - Math.cos(r) * hh * 0.36, hh, { align: 'center', rot: r }); break; }
      });
      for (const r of s.left || []) { line(r.o, KEEP); const at = inRest(r.o, 6 * n), [px, py] = on(at ? [at.x, at.y] : r.o[0]); P1.T(r.name + (at && at.wide / n > 40 ? '   ' + restSize(r.o) : ''), px + 2, py + Math.max(0.6, Math.min(2, (at?.tall || 0) / n / 2 - 1)), 2.2, { bold: true }); }
      P1.dimH(X, X + s.L / n, Y + s.W / n + 5, Y + s.W / n, s.L); P1.dimV?.(Y, Y + s.W / n, X - 6, X, s.W); let y1 = Y - 5;
      const facts = [sizeOf(s), sourceOf(s), t('pnest.fact.use', { p: pc(useOf(nest, s)) }), t('pnest.fact.kg', { kg: weightText(sheetKg(s), 1) + ' ' + weightUnit() }), t('pnest.fact.cut', { l: (plan.length / 1000).toFixed(1) + ' m' }), t('pnest.fact.gap', { kerf: nest.set.kerf, web: nest.set.web, edge: nest.set.edge }), ...(s.cut ? [t('pnest.cut.on', { d: s.cut.d || '' }).trim()] : [])];
      for (const l of lines(facts.join('   ·   '), W, 2.3)) { P1.T(l, A.x0, y1, 2.3); y1 -= 4; } for (const l of formedSay(s.items.map((q) => nest.shapes[q.k])).flatMap((q) => lines(q, W, 2.3))) { P1.T(l, A.x0, y1, 2.3); y1 -= 4; } for (const r of s.left || []) for (const l of lines(t('pnest.sheet.rest', { name: r.name, size: restSize(r.o), pts: r.o.map((p) => mm(p[0]) + ', ' + mm(p[1])).join('  ·  ') }), W, 2.3)) { P1.T(l, A.x0, y1, 2.3); y1 -= 4; } const bad = clashesOn(nest, s).length, old = wrong.get(s.id)?.length; for (const l of [bad && t('pnest.sheet.clash'), old && t('pnest.sheet.old')].filter(Boolean)) { P1.T('! ' + l, A.x0, y1, 2.6, { bold: true }); y1 -= 4.5; } y1 -= 3;
      const T = piecesTable(nest, s, plan), part = T.rows.map((r) => r.slice(0, 7).map(String)), cols = widths(part, T.numeric, W), wide = cols.reduce((m, c) => m + c.w, 0) + 6, body = part.slice(1); let at = 0, top = y1, x = A.x0;
      while (at < body.length) { const bottom = x + wide - 6 <= left ? low + 2 : A.y0, fit = Math.floor((top - bottom) / 4.6); if (x + wide - 6 > A.x1 + 0.5 || fit < 2) { P1 = page('nest', t('pnest.sheet.more', { name })); x = A.x0; top = A.y1 - 4; continue; } grid(P1, x, top, cols, body.slice(at, at + fit)); at += fit; x += wide; }
    });
    const number = 'CN-' + nest.name.replace(/\s+/g, '-');
    return pages.map((p, i) => { const log = Object.assign([], { status: '' }), own = number + (pages.length > 1 ? '-' + (i + 1) : ''); KIT.sheetTitle(p.S, { title: p.title, subtitle: '', number: own, plain: own, scale: p.scale, model: info.model || '', ref: '', date: info.date || '', no: i + 1 + ' / ' + pages.length, sheet: t('shopdwg.sheet-of', { n: i + 1, of: pages.length }) }, log, ''); return { id: 'nesting:' + nest.id + ':' + (i + 1), kind: p.kind, number: own, title: p.title, scale: p.scale, w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items: p.S.items, dims: p.S.dims }; });
  });
}
