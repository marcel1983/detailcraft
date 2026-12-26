/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-pages.js — own report formats: the table (orep-table.js makeTable) laid out on pages, for the PDF and for the preview, which are the same pages. No DOM.
 *
 *   pagesOf(T, fmt, { paper, logo, values }) → { pages: [display lists for pdf.js toPdf and sheet-canvas.js], warns, size: [w, h], cut }
 *     paper: the drawings' sheet, for a format that does not say its own (Letter beside inch sheets, else A4)       logo: { data, w, h } of the office or null
 *     values: what the {fields} of the heading and the foot stand for (FIELDS); page and pages are filled in here
 *     cut: true when the list is longer than MOST pages, or has more than MOST_TEXTS on them: the pages stop there, it is said, and no PDF is made of them
 *     T.sub: lines under the title, on every page (weld-report-out.js)
 *   FIELDS, fillLines(text, values) → the lines, without those whose fields are all empty
 *
 * Every page has the heading, the column headings and the group it is in. A text with no room is carried to the next line, never cut; when a column is narrower than a word of it, that is said.
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { wrap } from './cmp-out.js';
import { fillText, PROJECT_FIELDS } from './title-block.js';
import { SIZES, TEXT, headOf, footOf } from './orep-rec.js';

export const FIELDS = Object.freeze([...PROJECT_FIELDS, 'title', 'model', 'date', 'page', 'pages']);
const ONE = /\{([A-Za-z][\w.-]{0,29})\}/g;
export function fillLines(text, values) {
  return String(text || '').split('\n').filter((l) => { const f = [...l.matchAll(ONE)].map((m) => m[1]); return l.trim() && (!f.length || f.some((k) => Object.hasOwn(values, k) && String(values[k] ?? '').trim())); }).map((l) => fillText(l, values));
}
export function pageSize(fmt, paper = '') { const [a, b] = SIZES[fmt.page?.size] || (/^(ANSI|ARCH)/i.test(paper) ? SIZES.letter : SIZES.A4); return fmt.page?.up ? [a, b] : [b, a]; }

const M = 12, GAP = 2.4, STOP = Symbol('stop');
/** A few columns by their headings, short. */
const some = (l) => l.slice(0, 5).map((c) => (c.head.length > 30 ? c.head.slice(0, 29) + '…' : c.head)).join(', ') + (l.length > 5 ? ' …' : '');
export const MOST = 1000, MOST_TEXTS = 600000;
export function pagesOf(T, fmt, { paper = '', logo = null, values = {} } = {}) {
  const [W, H] = pageSize(fmt, paper), h = fmt.page?.h || TEXT, line = h * 1.45, box = !!fmt.page?.box, room = W - 2 * M, warns = [], pages = [], head = headOf(fmt), foot = footOf(fmt), write = T.cols.some((c) => c.f === 'tick' || c.f === 'blank'), least = write ? Math.max(6.5, line + 2) : line + 1;
  const V = { ...values, title: T.title }, memo = new Map(), wide = (s, bold) => { const k = (bold ? '*' : '') + s; let w = memo.get(k); if (w === undefined) memo.set(k, w = textWidth(s, h, bold)); return w; };
  // ---- the columns' widths
  const floor = T.cols.map(() => 0), want = T.cols.map((c, i) => {
    if (c.f === 'tick') floor[i] = 8; if (c.f === 'blank') floor[i] = 20;
    let w = Math.max(floor[i], wide(c.head, true) / (c.head.includes(' ') ? 1.6 : 1)); for (const word of c.head.split(/\s+/)) floor[i] = Math.max(floor[i], wide(word, true)); w = Math.max(w, floor[i]);
    for (const it of T.items) if (it.cells) { const s = it.cells[i]; if (!s) continue; const bold = it.k !== 'row'; w = Math.max(w, wide(s, bold)); if (c.num || !/\s/.test(s)) floor[i] = Math.max(floor[i], wide(s, bold)); else for (const q of s.split(/\s+/)) floor[i] = Math.max(floor[i], wide(q, bold)); }
    return Math.min(w, Math.max(floor[i], 95)) + GAP;
  });
  let ws = T.cols.map((c, i) => c.w || want[i]); const sum = (l) => l.reduce((a, b) => a + b, 0), auto = T.cols.map((c) => !c.w), min = T.cols.map((c, i) => c.w || floor[i] + GAP);
  if (sum(ws) > room) {
    if (sum(min) <= room) { const over = ws.map((w, i) => w - min[i]), k = (room - sum(min)) / sum(over); ws = min.map((w, i) => w + over[i] * k); }
    else { warns.push(t('orep.warn.wide', { need: Math.ceil(sum(min)), room: Math.floor(room) })); const k = room / sum(min); ws = min.map((w) => w * k); }
  } else { const spare = room - sum(ws), own = sum(ws.filter((_, i) => auto[i])); if (own > 0) { const k = 1 + Math.min(0.5, spare / own); ws = ws.map((w, i) => (auto[i] ? w * k : w)); }
    const free = T.cols.map((c, i) => i).filter((i) => auto[i] && T.cols[i].f === 'blank'), rest = room - sum(ws); if (free.length && rest > 0) for (const i of free) ws[i] += Math.min(110, rest / free.length); }   // room to write in
  if (T.cols.some((c, i) => c.w && c.w < floor[i])) warns.push(t('orep.warn.narrow', { names: some(T.cols.filter((c, i) => c.w && c.w < floor[i])) }));
  const xs = []; let right = M; for (const w of ws) { xs.push(right); right += w; }
  // ---- a page
  let pg, y; const mark = logo && head.logo && logo.w > 0 && logo.h > 0 ? (() => { const k = Math.min(45 / logo.w, 15 / logo.h); return { w: logo.w * k, h: logo.h * k }; })() : null;
  const text = (s, x, yy, o = {}) => pg.items.push({ k: 'text', x, y: yy, s: String(s), h, align: 'left', rot: 0, bold: false, ...o }), rule = (a, b, w) => pg.items.push({ k: 'path', pts: [a, b], closed: false, w, dash: null, fill: false }), flat = (yy, w, x1 = right) => rule([M, yy], [x1, yy], w);
  const L = fillLines(head.left, V).flatMap((s, i) => wrap(s, room / 2 - (mark ? mark.w + 4 : 0), i ? 2.6 : 3.2).map((q) => [q, i ? 2.6 : 3.2, !i])), R = fillLines(head.right, V).flatMap((s) => wrap(s, room / 2 - 4, 2.6)), title = [...wrap(T.title, room, 4.2), ...(T.sub || []).flatMap((s) => wrap(s, room, 3).map((q) => ({ q })))], top = Math.max(mark ? mark.h : 0, L.reduce((a, [, z]) => a + z * 1.45, 0), R.length * 3.8);
  const headLines = T.cols.map((c, i) => wrap(c.head, ws[i] - GAP + 0.01, h)), tallest = Math.max(2, Math.floor((H - 2 * M - 14 - top - title.length * 5) * 0.4 / line));
  if (headLines.some((l) => l.length > tallest)) { warns.push(t('orep.warn.heads', { names: some(T.cols.filter((c, i) => headLines[i].length > tallest)) })); headLines.forEach((l, i) => { if (l.length > tallest) headLines[i] = [...l.slice(0, tallest - 1), '…']; }); }   // a heading that leaves no room for the list
  const headH = Math.max(...headLines.map((l) => l.length)) * line + 1.6, bottom = M + 6;
  const put = (s, i, yy, bold) => { const c = T.cols[i]; text(s, c.al === 'r' ? xs[i] + ws[i] - GAP / 2 : c.al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + GAP / 2, yy, { bold, align: { r: 'right', c: 'center' }[c.al] || 'left' }); };
  const walls = (a, b, all = true) => { if (!box) return; for (const x of all ? [...xs, right] : [M, right]) rule([x, a], [x, b], 0.13); };
  let now = [], texts = 0;   // the groups the page is in; how much is on the pages before
  function page() {
    texts += pg?.items.length || 0; if (pages.length >= MOST || texts > MOST_TEXTS) throw STOP;
    pg = { w: W, h: H, items: [] }; pages.push(pg); let yy = H - M + 2;
    if (mark) pg.items.push({ k: 'image', x: M, y: yy - mark.h, w: mark.w, h: mark.h, data: logo.data, pw: logo.w, ph: logo.h, alt: '' });
    { let a = yy; for (const [s, z, bold] of L) { a -= z * 1.2; text(s, M + (mark ? mark.w + 4 : 0), a, { h: z, bold }); a -= z * 0.25; } a = yy; for (const s of R) { a -= 3.1; text(s, W - M, a, { h: 2.6, align: 'right' }); a -= 0.7; } }
    yy -= top + 1; for (const s of title) { yy -= 5; text(s.q ?? s, M, yy, { h: s.q === undefined ? 4.2 : 3, bold: true }); } y = yy - 3;
  }
  function heads() {
    flat(y, 0.35); const a = y; headLines.forEach((l, i) => l.forEach((s, j) => put(s, i, a - (j + 1) * line + h * 0.3, true))); y -= headH; flat(y, 0.25); walls(a, y);
  }
  const groupLine = (g, more) => { const l = wrap(g.text + (more ? ' ' + t('orep.more') : ''), room - g.level * 4, h * 1.1); const a = y; for (const s of l) { y -= line * 1.15; text(s, M + 1 + g.level * 4, y + h * 0.35, { h: h * 1.1, bold: true }); } y -= 0.8; flat(y, box ? 0.13 : 0.05); walls(a, y, false); };
  const start = () => { page(); heads(); now.forEach((g) => groupLine(g, true)); };
  /** A line of the table: cells [[lines]], carried over pages when it is taller than what is left. */
  function row(cells, { bold = false, bar = 0.05, ticks = false } = {}) {
    let L2 = cells;
    for (;;) {
      const n = Math.max(1, ...L2.map((l) => l.length)), need = Math.max(least, n * line + 1); let fits = need;
      if (y - need < bottom) { const fresh = H - M - top - title.length * 5 - 8 - headH - bottom - now.length * line * 1.3; if (need <= fresh || y - bottom < 6 * line) { start(); if (need <= y - bottom) continue; } const k = Math.max(1, Math.floor((y - bottom - 1) / line)); if (k < n) { draw(L2.map((l) => l.slice(0, k)), k * line + 1); L2 = L2.map((l) => l.slice(k)); start(); continue; } fits = y - bottom; }
      draw(L2, Math.max(fits === need ? need : fits, 1)); return;
    }
    function draw(l, tall) {
      const a = y, first = a - (tall > line + 1.5 && Math.max(1, ...l.map((q) => q.length)) === 1 ? (tall - line) / 2 : 0) - line + h * 0.3;
      l.forEach((q, i) => { q.forEach((s, j) => put(s, i, first - j * line, bold)); if (ticks && T.cols[i].f === 'tick') { const s = Math.min(h * 1.6, tall - 1.6), x = xs[i] + (ws[i] - s) / 2, b = a - (tall + s) / 2; pg.items.push({ k: 'path', pts: [[x, b], [x + s, b], [x + s, b + s], [x, b + s]], closed: true, w: 0.18, dash: null, fill: false }); } });
      y -= tall; flat(y, box ? 0.13 : bar); walls(a, y);
    }
  }
  /** A subtotal or the total: its words run over the empty cells beside them. */
  function closing(it) {
    const cells = it.cells.map((s) => (s ? [s] : [])), at = it.at; if (at < 0) { const l = wrap(it.text, room, h); if (y - (l.length + 1) * line < bottom) start(); for (const s of l) { y -= line; text(s, M + 1, y + h * 0.3, { bold: true }); } y -= 0.8; row(cells, { bold: true, bar: it.k === 'total' ? 0.35 : 0.18 }); return; }
    let e = at + 1; while (e < cells.length && !cells[e].length) e++; const span = (e < cells.length ? xs[e] : right) - xs[at] - GAP, l = wrap(it.text, span, h), tall = Math.max(least, l.length * line + 1); if (y - tall < bottom) start();
    const a = y; l.forEach((s, j) => text(s, xs[at] + GAP / 2, a - (j + 1) * line + h * 0.3 - (l.length === 1 && tall > line + 1.5 ? (tall - line) / 2 : 0), { bold: true }));
    cells.forEach((q, i) => q.forEach((s) => put(s, i, a - line + h * 0.3 - (l.length === 1 && tall > line + 1.5 ? (tall - line) / 2 : 0), true))); y -= tall; walls(a, y, false); flat(y, it.k === 'total' ? 0.35 : 0.18);
  }
  let cut = false; try { fill(); } catch (e) { if (e !== STOP) throw e; cut = true; warns.push(t('orep.warn.pages', { n: pages.length })); }
  function fill() {
    start();
    T.items.forEach((it, i) => {
      if (it.k === 'group') {
        now = now.slice(0, it.level); let deep = i; while (T.items[deep]?.k === 'group') deep++;   // not left alone at the foot of a page
        if (it.page || y - (deep - i) * line * 1.5 - 2 * least < bottom) start(); groupLine(it, false); now.push(it); return;
      }
      if (it.k === 'row') row(it.cells.map((s, c) => (s ? wrap(s, ws[c] - GAP + 0.01, h) : [])), { ticks: true }); else closing(it);
    });
    // ---- after the table
    now = []; const plain = (s, z, bold) => { for (const q of wrap(s, room, z)) { if (y - z * 1.5 < bottom) page(); y -= z * 1.45; text(q, M, y, { h: z, bold }); } };
    if (!T.items.length) { y -= 2; plain(t('orep.none'), h, false); }
    if (fmt.note) { y -= 3; for (const s of fmt.note.split('\n')) plain(s, h, false); }
    if (T.notes.length) { y -= 3; for (const s of T.notes) plain(s, Math.min(h, 2.2), false); }
    if (fmt.sign?.length) { const each = (room - 8) / 2; fmt.sign.forEach((s, i) => { if (i % 2 === 0) { if (y - 16 < bottom) page(); y -= 14; } const x = M + (i % 2) * (each + 8), l = wrap(s, each * 0.5, h), w = Math.max(...l.map((q) => textWidth(q, h))) + 2; l.forEach((q, j) => text(q, x, y + (l.length - 1 - j) * line)); rule([x + w, y - 0.6], [x + each, y - 0.6], 0.18); }); }
  }
  pages.forEach((p, i) => { pg = p; const v = { ...V, page: i + 1, pages: pages.length }; rule([M, M + 1], [W - M, M + 1], 0.13); fillLines(foot.left, v).slice(0, 1).forEach((s) => text(s, M, M - 3, { h: 2.2 })); fillLines(foot.right, v).slice(0, 1).forEach((s) => text(s, W - M, M - 3, { h: 2.2, align: 'right' })); });
  return { pages, warns, size: [W, H], cut };
}
