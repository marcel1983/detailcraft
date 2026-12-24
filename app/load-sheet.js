/* SPDX-License-Identifier: Apache-2.0 */
/**
 * load-sheet.js — a truck load on paper, in the project's title block: how it is loaded (from above, from the left side and from the back, each thing with its number and mark), and the shipping list with its
 * bolts, its numbers and seals, and a place to sign. Also the same list as rows for a workbook or CSV. No DOM.
 *
 *   loadSheets(ctx, load, info) → [sheet]        ctx as load-list.js; info { paper, block, office, dims, date, model }; 'load' sheets first, then 'list'
 *   listRows(ctx, load) → [[title, rows, numeric columns]]        remainingRows(rem) → { rows, numeric }
 *   layersOf(laid) → what lies in each layer, from the bed up
 *   cut(text, width, height) · lines(text, width, height) · grid(S, x, y, cols, rows) → the y under it: also for pnest-sheet.js
 *   boxesSeen(laid, 'top' | 'side' | 'back') → what each view shows of each box; loads-ui.js draws the same on the screen
 */
import { t } from './i18n.js';
import { KIT, SHEET } from './drawings.js';
import { lenText, sizeText, weightText, weightUnit, headText } from './dim-style.js';
import { rowLen } from './bolt-text.js';
import { textWidth } from './pdf.js';
import { word } from './prod-rec.js';
import { placed, listOf, sayBad } from './load-list.js';

const THIN = { w: 0.18 }, HID = { w: 0.13, dash: [1.2, 1] }, LIMIT = { w: 0.18, dash: [5, 1.5] }, kg = (v) => weightText(v, 1) + ' ' + weightUnit(), len = (v) => lenText(Math.round(v));
export const cut = (s, w, h) => { s = String(s ?? ''); if (textWidth(s, h) <= w) return s; while (s.length > 1 && textWidth(s + '…', h) > w) s = s.slice(0, -1); return s + '…'; };
export const lines = (text, w, h) => { const out = []; for (const p of String(text).split('\n')) { let l = ''; for (const q of p.split(' ')) { if (l && textWidth(l + ' ' + q, h) > w) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } out.push(cut(l, w, h)); } return out; };
export const boltName = (b) => (b.item === 'bolt' ? t('prod.bolt.bolt', { d: sizeText(b.d), l: rowLen(b) }) : b.item === 'rod' ? t('prod.bolt.rod', { d: sizeText(b.d), l: sizeText(b.l) }) : t('prod.bolt.' + b.item, { d: sizeText(b.d) }));

/** The parts of a side of a box that others hide: [[from, to]], along k from a to b. */
function seen(a, b, hides) { let runs = [[a, b]]; for (const [p, q] of hides) runs = runs.flatMap(([s, e]) => (q <= s || p >= e ? [[s, e]] : [[s, Math.min(e, p)], [Math.max(s, q), e]].filter(([m, n]) => n - m > 1e-6))); return runs; }
const LOOKS = { top: ['x0', 'x1', 'y0', 'y1', (q) => q.z1], side: ['x0', 'x1', 'z0', 'z1', (q) => -q.y0], back: ['y0', 'y1', 'z0', 'z1', (q) => q.x1] };
/** The boxes of one view: [{ q, no, box: [a0, a1, b0, b1], show: [[[a, b], [a, b]]], hide: […], label: { a, b, w, h } | null }] in model mm. Whatever is nearer hides what is behind it. */
export function boxesSeen(laid, look) {
  const [a0, a1, b0, b1, near] = LOOKS[look], list = laid.map((q, i) => ({ q, no: i + 1, box: [q[a0], q[a1], q[b0], q[b1]], d: near(q) }));
  return list.map((p) => {
    const front = list.filter((o) => o !== p && (o.d > p.d + 0.5 || (Math.abs(o.d - p.d) <= 0.5 && o.no > p.no && look !== 'top'))), [A, B, C, D] = p.box, show = [], hide = [];
    const edge = (fixed, from, to, flat) => { const h = front.filter((o) => (flat ? o.box[2] + 0.5 < fixed && o.box[3] - 0.5 > fixed : o.box[0] + 0.5 < fixed && o.box[1] - 0.5 > fixed)).map((o) => (flat ? [o.box[0], o.box[1]] : [o.box[2], o.box[3]])), at = (v) => (flat ? [v, fixed] : [fixed, v]), runs = seen(from, to, h); runs.forEach(([s, e]) => show.push([at(s), at(e)])); let k = from; for (const [s, e] of [...runs, [to, to]].sort((x, y) => x[0] - y[0])) { if (s - k > 1e-6) hide.push([at(k), at(s)]); k = Math.max(k, e); } };
    edge(C, A, B, true); edge(D, A, B, true); edge(A, C, D, false); edge(B, C, D, false);
    const mid = (C + D) / 2, free = seen(A, B, front.filter((o) => o.box[2] < mid && o.box[3] > mid).map((o) => [o.box[0], o.box[1]])).sort((x, y) => y[1] - y[0] - x[1] + x[0])[0];
    return { ...p, show, hide, label: free ? { a: (free[0] + free[1]) / 2, b: mid, w: free[1] - free[0], h: D - C } : null };
  });
}
/** The layers, from the bed up: [[box number from 0]]. A thing is one layer above the highest layer it lies over. */
export function layersOf(laid) {
  const level = new Map(), order = laid.map((_, i) => i).sort((a, b) => laid[a].z0 - laid[b].z0), out = []; for (const i of order) { const p = laid[i]; let k = 0; for (const [j, v] of level) { const o = laid[j]; if (v >= k && o.z1 <= p.z0 + 0.5 && Math.min(o.x1, p.x1) - Math.max(o.x0, p.x0) > 0.5 && Math.min(o.y1, p.y1) - Math.max(o.y0, p.y0) > 0.5) k = v + 1; } level.set(i, k); (out[k] ||= []).push(i); }
  return out.map((l) => l.sort((a, b) => a - b));
}
const FEW = 24;   // with more things than this the hidden edges only make a gray field
/** Draws the three views with their dimensions; returns the numbers that had no room in any of them. */
function drawViews(S, now, load, { x, y, n, gap }) {
  const mm = (v) => v / n, L = load.L, all = Math.max(L + load.over, now.res.long), H = Math.max(load.H, now.res.top), top = y, side = top - mm(load.W) - gap, floor = side - mm(H), bx = x + mm(all) + 22, told = new Set();
  const views = [['top', x, top - mm(load.W), 'prod.view.top'], ['side', x, floor, 'prod.view.side'], ['back', bx, floor, 'prod.view.back']], cg = now.res.cg;
  for (const [look, X, Y, title] of views) {
    const at = ([a, b]) => [X + mm(a), Y + mm(b)], wide = look === 'back' ? load.W : L, tall = look === 'top' ? load.W : load.H;   // from above with the front at the left, the left side of the truck is at the bottom
    if (look === 'top') S.rect(X, Y, X + mm(wide), Y + mm(tall), { w: 0.5 }); else { S.P([[X, Y], [X + mm(wide), Y]], { w: 0.7 }); S.P([[X, Y], [X, Y + mm(tall)], [X + mm(wide), Y + mm(tall)], [X + mm(wide), Y]], LIMIT); }
    if (look !== 'back') { S.P([[X, Y - 1.5], [X, Y + mm(tall) + 1.5]], { w: 0.7 }); if (load.over) S.P([[X + mm(L), Y], [X + mm(L + load.over), Y], [X + mm(L + load.over), Y + mm(tall)], [X + mm(L), Y + mm(tall)]], LIMIT); }
    for (const p of boxesSeen(now.laid, look)) {
      if (now.laid.length <= FEW) p.hide.forEach((e) => S.P(e.map(at), HID)); p.show.forEach((e) => S.P(e.map(at), { w: 0.35 })); if (!p.label) continue;
      const w = mm(p.label.w) - 1, h = Math.min(2.6, mm(p.label.h) * 0.9), no = String(p.no), full = no + '  ' + p.q.thing.mark; if (h < 1.3) continue; const s = textWidth(full, h) <= w ? full : textWidth(no, h) <= w ? no : ''; if (!s) continue;
      const [px, py] = at([p.label.a, p.label.b]); S.T(s, px, py - h * 0.36, h, { align: 'center' }); told.add(p.no);
    }
    if (cg) { const [px, py] = at(look === 'top' ? [cg[0], cg[1]] : look === 'side' ? [cg[0], cg[2]] : [cg[1], cg[2]]); S.C([px, py], 1.6, { w: 0.35 }); S.P([[px - 2.6, py], [px + 2.6, py]], THIN); S.P([[px, py - 2.6], [px, py + 2.6]], THIN); }
    S.T(t(title), X, Y + mm(tall) + (look === 'top' ? 9 : 3), 2.6, { bold: true });
    if (look === 'top') { S.dimH(X, X + mm(L), Y + mm(tall) + 5, Y + mm(tall), L); S.dimV?.(Y, Y + mm(tall), X - 6, X, load.W); S.T(t('prod.view.front'), X - 1.5, Y - 4, 2.2); S.T(t('prod.view.left'), X + mm(L), Y - 4, 2.2, { align: 'right' }); S.T(t('prod.view.right'), X + mm(L), Y + mm(tall) + 1.4, 2.2, { align: 'right' }); }
    if (look === 'side') { if (now.laid.length) S.dimH(X, X + mm(now.res.long), Y - 6, Y, Math.round(now.res.long)); if (now.laid.length) S.dimV?.(Y, Y + mm(now.res.top), X - 6, X, Math.round(now.res.top)); }
  }
  return { floor: floor - 11, told };
}

export function grid(S, x, y, cols, rows, { h = 2.3, step = 4.6, bold = null } = {}) {   // cols: [{ head, w, right? }]
  let X = x; for (const c of cols) { S.T(cut(c.head, c.w - 1, h * 0.92), c.right ? X + c.w - 1 : X, y, h * 0.92, { bold: true, align: c.right ? 'right' : 'left' }); X += c.w; } S.P([[x, y - 1.5], [X, y - 1.5]], { w: 0.25 });
  rows.forEach((r, i) => { let X1 = x; const Y = y - (i + 1) * step; r.forEach((v, k) => { const c = cols[k]; if (v === null) S.rect(X1 + c.w - 4.4, Y - 0.6, X1 + c.w - 1.4, Y + 2.4, THIN); else S.T(cut(v, c.w - 1.5, h), c.right ? X1 + c.w - 1 : X1, Y, h, { align: c.right ? 'right' : 'left', bold: !!bold?.has(i) }); X1 += c.w; }); S.P([[x, Y - 1.3], [X, Y - 1.3]], { w: 0.09 }); });
  return y - rows.length * step;
}

export function loadSheets(ctx, load, info) {
  const now = placed(ctx, load), list = listOf(ctx, load), number = 'SH-' + (word(load.name, 40).replace(/\s+/g, '-') || load.id), pages = [], where = load.sent ? t(load.got ? 'prod.load.st.got' : 'prod.load.st.sent', { d: (load.got || load.sent).d || '' }).trim() : t('prod.load.st.plan');
  return KIT.withSheet({ paper: info.paper, block: info.block, office: info.office || null, dims: info.dims || null, scale: null }, () => {
    const A = KIT.area(), W = A.x1 - A.x0, room = KIT.titleRoom(), low = SHEET.strip ? A.y0 : 16, left = SHEET.strip ? A.x1 : SHEET.w - room.w - 16;   // beside the title block there is room too, up to `left`
    const page = (kind, title, scale = '') => { const S = KIT.sheetBuilder(); KIT.frameOfSheet(S); S.T(title, A.x0, SHEET.h - 19, 4.2, { bold: true }); S.T([info.model, where].filter(Boolean).join('   ·   '), A.x0, SHEET.h - 24, 2.5); pages.push({ S, kind, title, scale }); return S; };
    // ---- how it is loaded ----
    const gap = 20, all = Math.max(load.L + load.over, now.res.long), H = Math.max(load.H, now.res.top), n = KIT.SCALES.find((q) => (all + load.W) / q + 22 + 12 <= W && (load.W + H) / q + gap + 29 <= (A.y1 - A.y0) * 0.85) || 5000, S = page('load', t('prod.sheet.load', { name: load.name }), '1:' + n), v = drawViews(S, now, load, { x: A.x0 + 10, y: A.y1 - 15, n, gap }); let y = v.floor;
    const facts = [t('prod.fact.kg', { kg: kg(now.res.all), max: load.kg ? kg(load.kg) : '–' }), ...(now.res.cg ? [t('prod.fact.cg', { x: len(now.res.cg[0]), y: len(Math.abs(now.res.cg[1] - load.W / 2)), way: Math.round(now.res.cg[1] - load.W / 2) ? t('prod.way.' + (now.res.cg[1] < load.W / 2 ? 'left' : 'right')) : t('prod.way.middle') })] : []), t('prod.fact.wood', { h: len(load.wood) }), t('prod.fact.order')];
    S.T(cut(facts.join('   ·   '), W, 2.3), A.x0, y, 2.3); y -= 4.5; for (const b of now.bad) { const said = lines('! ' + sayBad(b, now.laid, len), W, 2.3); for (const l of said) { if (y < A.y0 + 6) break; S.T(l, A.x0, y, 2.3, { bold: true }); y -= 3.8; } }
    for (const l of lines(t('prod.sheet.yours'), W, 2.3)) { S.T(l, A.x0, y, 2.3); y -= 3.8; } y -= 3;
    const cols = [['no', 9, 1], ['mark', 27], ['x', 17, 1], ['y', 17, 1], ['z', 15, 1], ['kg', 19, 1]].map(([k, w, right]) => ({ head: headText(t('prod.ld.' + k)), w, right })), colW = cols.reduce((s, c) => s + c.w, 0) + 6, rows = now.laid.map((q, i) => [String(i + 1), ' ' + q.thing.mark + (q.item.t ? ' ' + t('prod.on-side') : ''), len(q.x0), len(q.y0), len(q.z0), weightText(q.thing.kg, 1)]);
    let at = 0, y0 = y, X = A.x0; while (at < rows.length) { const bottom = X + colW - 6 <= left ? low + 2 : A.y0, fit = Math.floor((y0 - bottom) / 4.6); if (X + colW - 6 > A.x1 + 0.5 || fit < 2) { page('load', t('prod.sheet.load-more', { name: load.name })); X = A.x0; y0 = A.y1 - 4; continue; } grid(pages.at(-1).S, X, y0, cols, rows.slice(at, at + fit)); at += fit; X += colW; }
    // ---- layer by layer, from above, when things lie on others ----
    const layers = layersOf(now.laid); if (layers.length > 1) {
      const all1 = Math.max(load.L + load.over, now.res.long), k = KIT.SCALES.find((q) => all1 / q + 12 <= W && 2 * (load.W / q + 15) <= A.y1 - A.y0 - 4) || 5000, high = load.W / k + 15; let P1 = null, y1 = 0;
      layers.forEach((l, i) => { if (!P1 || y1 - high < A.y0) { P1 = page('load', t('prod.sheet.layers', { name: load.name }), '1:' + k); y1 = A.y1 - 4; } const X0 = A.x0 + 6, Y0 = y1 - 5 - load.W / k; P1.T(t(i ? 'prod.view.layer' : 'prod.view.layer1', { n: i + 1, z: len(Math.min(...l.map((q) => now.laid[q].z0))), kg: kg(l.reduce((s, q) => s + now.laid[q].thing.kg, 0)) }), X0, y1 - 2, 2.6, { bold: true });
        P1.rect(X0, Y0, X0 + load.L / k, Y0 + load.W / k, { w: 0.18 }); P1.P([[X0, Y0 - 1.5], [X0, Y0 + load.W / k + 1.5]], { w: 0.7 }); for (const q of l) { const b = now.laid[q], x0 = X0 + b.x0 / k, x1 = X0 + b.x1 / k, y2 = Y0 + b.y0 / k, y3 = Y0 + b.y1 / k, h = Math.min(2.6, (y3 - y2) * 0.9), full = q + 1 + '  ' + b.thing.mark, one = h >= 1.2 && (textWidth(full, h) <= x1 - x0 - 1 ? full : textWidth(String(q + 1), h) <= x1 - x0 - 1 ? String(q + 1) : ''); P1.rect(x0, y2, x1, y3, { w: 0.35 }); if (one) P1.T(one, (x0 + x1) / 2, (y2 + y3) / 2 - h * 0.36, h, { align: 'center' }); }
        y1 -= high; });
    }
    // ---- the shipping list ----
    const say = (r, no, pad = '') => [no, pad + r.mark, r.name, r.pos.join(', '), String(r.n), len(r.len), r.of || !pad ? [r.l, r.w, r.h].map(len).join(' x ') : '', weightText(r.kg, 1), weightText(r.total, 1), pad ? '' : null], LC = [['no', 8, 1], ['mark', 24], ['what', 40], ['pos', 24], ['n', 10, 1], ['len', 17, 1], ['size', 36, 1], ['each', 14, 1], ['total', 15, 1], ['ok', 8, 1]], sum = LC.reduce((s, c) => s + c[1], 0), LCols = LC.map(([k, w, right]) => ({ head: (['no', 'n'].includes(k) ? '' : ' ') + headText(t('prod.li.' + k)), w: w * W / sum, right }));
    const LR = []; list.rows.forEach((r) => { LR.push(say(r, String(r.no))); (r.of || []).forEach((q) => LR.push(say(q, '', '   '))); }); LR.push(['', t('prod.li.sum'), '', '', String(list.n), '', '', '', weightText(list.kg, 1), '']); if (load.extra) LR.push(['', t('prod.li.extra'), '', '', '', '', '', '', weightText(load.extra, 1), '']);
    let P = page('list', t('prod.sheet.list', { name: load.name })), Y = A.y1 - 3; const need = (h) => { if (Y - h < A.y0) { P = page('list', t('prod.sheet.list-more', { name: load.name })); Y = A.y1 - 4; } };
    const info1 = [['to', load.to], ['date', load.date || load.sent?.d], ['carrier', load.carrier], ['driver', load.driver], ['plate', load.plate], ['seal', load.seal]], cw = W / 3; info1.forEach(([k, val], i) => { const x = A.x0 + (i % 3) * cw, yy = Y - Math.floor(i / 3) * 8; P.T(t('prod.f.' + k), x, yy, 1.9); P.T(cut(val || '', cw - 4, 2.7), x, yy - 3.6, 2.7, { bold: true }); P.P([[x, yy - 4.8], [x + cw - 4, yy - 4.8]], THIN); }); Y -= 20;
    const flow = (C, R) => { let k = 0; while (k < R.length) { need(14); const fit = Math.max(1, Math.floor((Y - A.y0) / 4.6)); const part = R.slice(k, k + fit); Y = grid(P, A.x0, Y, C, part, { bold: k + fit >= R.length && C === LCols ? new Set([part.length - 1 - (load.extra ? 1 : 0)]) : null }); k += fit; Y -= 9; } };
    flow(LCols, LR);
    if (list.bolts.length) { need(20); P.T(t('prod.li.bolts'), A.x0, Y, 2.9, { bold: true }); Y -= 6; const BC = [['what', 62], ['grade', 34], ['n', 18, 1], ['more', 26, 1], ['ok', 12, 1]].map(([k, w, right]) => ({ head: t('prod.lb.' + k), w, right })); flow(BC, list.bolts.map((b) => [boltName(b), b.g, String(b.n), b.more ? String(b.more) : '', null])); }
    if (load.notes) { const l = lines(load.notes, W, 2.4); for (const s of l) { need(5); P.T(s, A.x0, Y, 2.4); Y -= 4; } Y -= 3; }
    if (load.got?.miss?.length) { const by = new Map(load.snap.rows.flatMap((r) => (r.of || [r]).map((q) => [q.id, q.pos]))); for (const s of lines(t('prod.li.missing', { list: load.got.miss.map((id) => by.get(id)).filter(Boolean).join(', ') }), W, 2.6)) { need(5); P.T(s, A.x0, Y, 2.6, { bold: true }); Y -= 4.4; } }
    const foot = lines(t('prod.sheet.yours'), W, 2.2); need(26 + foot.length * 3.6); foot.forEach((s) => { P.T(s, A.x0, Y, 2.2); Y -= 3.6; }); Y -= 14; ['loaded', 'driver', 'received'].forEach((k, i) => { const x = A.x0 + i * cw; P.P([[x, Y], [x + cw - 8, Y]], { w: 0.25 }); P.T(t('prod.sign.' + k), x, Y - 3.6, 2.1); P.T(t('prod.sign.date'), x + cw * 0.62, Y - 3.6, 2.1); });
    return pages.map((p, i) => {
      const log = Object.assign([], { status: where }), no = t('shopdwg.sheet-of', { n: i + 1, of: pages.length }); KIT.sheetTitle(p.S, { title: p.title, subtitle: load.to ? cut(load.to, 90, 2.2) : '', number, plain: number, scale: p.scale, model: info.model || '', ref: '', date: load.sent?.d || info.date || '', no: i + 1 + ' / ' + pages.length, sheet: no }, log, '');
      return { id: 'shipping:' + load.id + ':' + (i + 1), kind: p.kind, number: number + (pages.length > 1 ? '-' + (i + 1) : ''), title: p.title, scale: p.scale, w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items: p.S.items, dims: p.S.dims, told: i ? undefined : v.told };
    });
  });
}

export function listRows(ctx, load) {
  const list = listOf(ctx, load), num = (v) => sizeText(Math.round(v)), row = (r, no, inside = '') => [no, r.mark, r.name, r.pos.join(', '), r.n, num(r.len), num(r.l), num(r.w), num(r.h), weightText(r.kg, 1), weightText(r.total, 1), inside], heads = ['no', 'mark', 'what', 'pos', 'n', 'len', 'l', 'w', 'h', 'each', 'total', 'in'].map((k) => headText(t('prod.li.' + k)));
  const rows = [heads, ...list.rows.flatMap((r) => [row(r, r.no), ...(r.of || []).map((q) => row({ ...q, l: 0, w: 0, h: 0 }, '', r.mark).map((c, i) => (i >= 6 && i <= 8 ? '' : c)))]), ['', t('prod.li.sum'), '', '', list.n, '', '', '', '', '', weightText(list.kg, 1), ''], ...(load.extra ? [['', t('prod.li.extra'), '', '', '', '', '', '', '', '', weightText(load.extra, 1), '']] : [])];
  const facts = [['name', load.name], ['to', load.to], ['date', load.date || load.sent?.d], ['carrier', load.carrier], ['driver', load.driver], ['plate', load.plate], ['seal', load.seal], ['notes', load.notes]].filter(([, v]) => v).map(([k, v]) => [t('prod.f.' + k), v]);
  return [[t('prod.sheet.list', { name: load.name }), rows, [0, 4, 5, 6, 7, 8, 9, 10]], ...(list.bolts.length ? [[t('prod.li.bolts'), [['what', 'grade', 'n', 'more'].map((k) => t('prod.lb.' + k)), ...list.bolts.map((b) => [boltName(b), b.g, b.n, b.more || ''])], [2, 3], t('prod.x.bolts')]] : []), [t('prod.load'), [[t('prod.load'), load.name], ...facts.slice(1)], []]];
}
export const remainingRows = (rem) => ({ rows: [['mark', 'what', 'n', 'sent', 'got', 'planned', 'left', 'total', 'left-kg', 'loads'].map((k) => headText(t('prod.re.' + k))), ...rem.rows.map((r) => [r.mark, r.name, r.n, r.sent, r.got, r.planned, r.left, weightText(r.kg, 1), weightText(r.leftKg, 1), r.loads.join(', ')]), [t('prod.li.sum'), '', rem.n, '', '', '', rem.leftN, weightText(rem.kg, 1), weightText(rem.leftKg, 1), '']], numeric: [2, 3, 4, 5, 6, 7, 8] });
