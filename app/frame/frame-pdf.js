/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-pdf.js — the frame analysis report as a PDF 1.4 (0.6 LC.4): report tables (frame-report.js) on A4 or Letter
 * landscape pages, carried over as many pages as they need, every page titled and numbered. Written by hand, no
 * library, no compression (text only: a few kB a page). Helvetica and Helvetica-Bold in WinAnsiEncoding; a character
 * outside Windows-1252 prints "?" and is counted (`missing`). DOM-free, imports nothing.
 *
 *   A table with `sketch: { height, lines: [[x0, y0, x1, y1, width]], texts: [[x, y, text]] }` (mm from the lower left corner of a band as wide as the table) has that drawing under its title.
 *   reportPdf(tables, { title, sub, paper: 'a4' | 'letter', page: (n, of) => text, continued, fit, foot }) → { bytes, pages, missing }
 *     fit: true (the report to review, report-short.js): every column of words wraps as far as the page asks, heads too, so that no table is wider than the page; a narrow one goes in two
 *       columns side by side; a row stays whole, and so do `keep` rows of a table that go together; `single`: never two columns.
 *     foot: a line at the foot of every page. Without them a report is what it always was.
 *     With fit, what is measured is what is printed (printedWidth).
 *   pageRoom(paper) → { w, h } mm of a page for a drawing with its title
 *
 * Widths are Helvetica's (the AFM table BimCraft's model-pdf.js uses: Adobe's Core 14 metrics, ASCII 32–126; other
 * characters count as a digit, bold as 1.05 × regular), so columns fit their contents and numbers line up on the right.
 */
const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const PAPER = { a4: [297, 210], letter: [279.4, 215.9] };
export const pageRoom = (paper) => { const [W, H] = PAPER[paper] || PAPER.a4; return { w: W - 30, h: H - 24 - 16 - 14 }; };
const K = 72 / 25.4;
// Windows-1252 bytes 0x80–0x9F that differ from Latin-1
const CP = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const SUB = { '⁴': '4', '−': '-', '≤': '<=', '≥': '>=', 'Δ': 'D', 'φ': 'phi', '√': 'sqrt', 'Ω': 'Omega', '∞': '>99', '′': "'", '″': '"' };

export function textWidth(s, size, bold = false) {
  let w = 0;
  for (const ch of String(s)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? HW[c - 32] : 556; }
  return w / 1000 * size * (bold ? 1.05 : 1);
}

/** What is printed for a text: the letters this font does not have, spelled out. */
const spelled = (s) => { let o = ''; for (const ch of String(s ?? '')) o += SUB[ch] ?? ch; return o; };
/** Widths of the letters past ASCII that are not those of the bare letter under the accent. */
const WIDE = { '‚': 222, 'ƒ': 556, '„': 333, '…': 1000, 'ˆ': 333, '‰': 1000, '‹': 333, 'Œ': 1000, '‘': 222, '’': 222, '“': 333, '”': 333, '•': 350, '—': 1000, '˜': 333, '™': 1000, '›': 333, 'œ': 944, '¡': 333, '¦': 260, '¨': 333, '©': 737, 'ª': 370, '¬': 584, '®': 737, '¯': 333, '°': 400, '±': 584, '²': 333, '³': 333, '´': 333, '¶': 537, '·': 278, '¸': 333, '¹': 333, 'º': 365, '¼': 834, '½': 834, '¾': 834, '¿': 611, 'Æ': 1000, 'Ð': 722, '×': 584, 'Ø': 778, 'Þ': 667, 'ß': 611, 'æ': 889, 'ì': 278, 'í': 278, 'î': 278, 'ï': 278, '÷': 584, 'ø': 611 };
/** The width of a text as it is printed: textWidth counts every letter past ASCII as a figure, and a letter that is spelled out as one. */
export function printedWidth(s, size, bold = false) {
  let w = 0; for (const ch of spelled(s)) { const c = ch.charCodeAt(0), base = c > 191 && c < 384 ? ch.normalize('NFD').charCodeAt(0) : c; w += WIDE[ch] ?? (base >= 32 && base <= 126 ? HW[base - 32] : 556); }
  return w / 1000 * size * (bold ? 1.05 : 1);
}

function lit(s, miss) {
  let out = '';
  for (let ch of String(s)) {
    if (SUB[ch]) ch = SUB[ch];
    for (const c of ch) {
      let code = CP[c] ?? c.codePointAt(0);
      if (code > 255 || (code >= 0x80 && code <= 0x9f && !CP[c])) { code = 63; miss.n++; }
      if (code === 40 || code === 41 || code === 92) out += '\\' + c;
      else if (code < 32 || code > 126) out += '\\' + code.toString(8).padStart(3, '0');
      else out += String.fromCharCode(code);   // a letter this font does not have is a question mark, not another letter
    }
  }
  return '(' + out + ')';
}
const n = (v) => { const s = (Math.abs(v) < 5e-5 ? 0 : v).toFixed(3); return s.replace(/\.?0+$/, '') || '0'; };

/** Widths of the columns of a table no wider than the room for it: numbers keep theirs, and the widest columns of words give way together. */
function fitWidths(tb, num, avail, size) {
  const word = (s, bold) => Math.max(0, ...String(s ?? '').split(/\s+/).map((w) => printedWidth(w, size, bold))), all = (c, f) => tb.rows.reduce((m, r) => Math.max(m, f(r[c] ?? '')), 0);
  const least = tb.head.map((h, c) => Math.max(word(h, true), num.has(c) ? all(c, (v) => printedWidth(v, size)) : Math.min(24, all(c, (v) => word(v)))) + 3.5);
  const full = tb.head.map((h, c) => Math.max(num.has(c) ? 0 : printedWidth(h, size, true), least[c] - 3.5, all(c, (v) => printedWidth(v, size))) + 3.5), sum = (a) => a.reduce((x, y) => x + y, 0);
  if (sum(full) <= avail) return { widths: full, tight: false };
  let lo = 0, hi = Math.max(...full); const at = (cap) => full.map((w, c) => Math.max(least[c], Math.min(w, cap)));
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (sum(at(m)) > avail) hi = m; else lo = m; }
  const out = at(lo), over = sum(out) - avail;
  return { widths: over > 1e-6 ? out.map((w) => w * avail / (avail + over)) : out, tight: over > 1e-6 };
}

export function reportPdf(tables, { title = '', sub = '', paper = 'a4', page = (i, of) => i + ' / ' + of, continued = '', fit = false, foot = '' } = {}) {
  const [W, H] = PAPER[paper] || PAPER.a4, wide = fit ? printedWidth : textWidth;
  const miss = { n: 0 };
  const pages = [];
  let ops = null, y = 0;
  const left = 15, right = W - 15, top = H - 24, bottom = 16, size = 2.6, line = fit ? 3.8 : 4.2;
  const text = (s, x, yy, { sz = size, bold = false, align = 'left' } = {}) => {
    const w = wide(s, sz, bold);
    const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    // i18n-ignore: PDF operators
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${n(sz * K)} Tf ${n(x0 * K)} ${n(yy * K)} Td ${lit(s, miss)} Tj ET`);
  };
  const rule = (x0, x1, yy, w = 0.2) => ops.push(`${n(w * K)} w ${n(x0 * K)} ${n(yy * K)} m ${n(x1 * K)} ${n(yy * K)} l S`);
  let head = String(sub);      // with fit it stops short of the title
  if (fit) { const room = right - left - wide(title, 4.2, true) - 6; if (wide(head, 2.6) > room) { while (head && wide(head + '…', 2.6) > room) head = head.slice(0, -1); head += '…'; } }
  const newPage = () => {
    ops = [];
    pages.push(ops);
    text(title, left, H - 14, { sz: 4.2, bold: true });
    if (sub) text(head, right, H - 14, { sz: 2.6, align: 'right' });
    rule(left, right, H - 17, 0.35);
    y = top;
  };
  /** Wraps a long cell into lines no wider than `max` mm. */
  const wrap = (s, max, bold) => {
    const words = String(s).split(/\s+/), out = [];
    let cur = '';
    for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (cur && wide(nx, size, bold) > max) { out.push(cur); cur = w; } else cur = nx; }
    if (cur || !out.length) out.push(cur);
    return out;
  };
  /** The same, and a word too long for its column is cut. */
  const wrapFit = (s, max, bold) => wrap(s, max + 0.01, bold).flatMap((ln) => {
    const out = []; let cur = '';
    for (const ch of ln) { if (cur && wide(cur + ch, size, bold) > max + 0.01) { out.push(cur); cur = ch; } else cur += ch; }
    return [...out, cur];
  });
  /** A row taller than a page, in rows that are not. */
  const parts = (cells, most) => { const h = Math.max(...cells.map((c) => c.length)), out = []; for (let k = 0; k < h; k += most) out.push(cells.map((c) => (c.length > k ? c.slice(k, k + most) : ['']))); return out; };
  const HALF = (right - left - 10) / 2;
  /** One table with fit: as wide as the page or, when it is shorter so, in two columns side by side. A row, or `keep` rows that go together, stays whole. */
  const fitted = (tb) => {
    const num = new Set(tb.numeric || []), bare = !tb.head.some(Boolean), at = (cells, xs, widths, bold, yy) => cells.forEach((c, i) => c.forEach((q, k) => q && text(q, num.has(i) ? xs[i] + widths[i] - 3.5 : xs[i], yy - k * line, { bold, align: num.has(i) ? 'right' : 'left' })));
    const lay = (room) => {
      const { widths, tight } = fitWidths(tb, num, room, size), cut = (r, bold) => tb.head.map((_, i) => wrapFit(r[i] ?? '', widths[i] - 3.5, bold)), heads = bare ? [] : cut(tb.head, true), tall = bare ? 0 : Math.max(...heads.map((h) => h.length)), rows = tb.rows.flatMap((r) => parts(cut(r, false), Math.floor((top - bottom) / line) - 4 - tall)).map((cells) => ({ cells, h: Math.max(...cells.map((c) => c.length)) }));
      const blocks = []; for (let i = 0; i < rows.length; i += tb.keep || 1) { const list = rows.slice(i, i + (tb.keep || 1)); blocks.push({ list, h: list.reduce((q, r) => q + r.h, 0) }); }
      const xs = []; let x = 0; for (const w of widths) { xs.push(x); x += w; } return { widths, heads, tall, blocks, xs, wide: x - 3.5, tight, h: blocks.reduce((q, r) => q + r.h, 0) };
    };
    const g = tb.sketch;
    if (g) {
      if (y < top && y - g.height - 3 * line < bottom) newPage(); const y0 = y - line - g.height; text(tb.title, left, y, { sz: 3.2, bold: true });
      for (const [a, b, c, d, w] of g.lines) ops.push(`${n(w * K)} w ${n((left + a) * K)} ${n((y0 + b) * K)} m ${n((left + c) * K)} ${n((y0 + d) * K)} l S`);   // i18n-ignore: PDF operators
      for (const [a, b, q] of g.texts) { ops.push(`1 1 1 rg ${n((left + a - 0.3) * K)} ${n((y0 + b - 0.6) * K)} ${n((wide(q, 2.2) + 0.6) * K)} ${n(2.6 * K)} re f 0 0 0 rg`); text(q, left + a, y0 + b, { sz: 2.2 }); }   // i18n-ignore: PDF operators
      y = y0 - line;
    }
    if (!tb.rows.length) return;
    const one = lay(right - left), two = tb.rows.length >= 8 && !bare && !tb.single ? lay(HALF) : null, L = two && !two.tight && two.h / 2 < one.h * 0.85 ? two : one, cols = L === two ? 2 : 1, headH = (tb.title && !g ? line + 0.8 : 0) + (bare ? 0 : L.tall * line + 1);
    let from = 0, first = true;
    while (from < L.blocks.length) {
      const room = () => Math.floor((y - headH - bottom) / line + 1e-6) + 1; if (y < top && room() < Math.min(3, L.h) + L.blocks[from].h - 1) newPage();
      const most = room(), fill = (cap) => { const out = []; let k = from; for (let c = 0; c < cols; c++) { let h = 0; const a = k; while (k < L.blocks.length && h + L.blocks[k].h <= cap) h += L.blocks[k++].h; out.push(L.blocks.slice(a, k)); } return { out, k }; };
      let put = fill(most); if (cols > 1 && put.k === L.blocks.length) for (let c = 1; c < most; c++) { const q = fill(c); if (q.k === L.blocks.length) { put = q; break; } }
      if (put.k === from) put = { out: [[L.blocks[from]]], k: from + 1 };
      if (tb.title && !g) { text(tb.title + (first || !continued ? '' : ' ' + continued), left, y, { sz: 3.2, bold: true }); y -= line + 0.8; }
      const y0 = y; let low = y;
      put.out.forEach((list, c) => {
        if (!list.length) return; const x0 = left + c * (HALF + 10), xs = L.xs.map((x) => x + x0); y = y0;
        if (!bare) { at(L.heads, xs, L.widths, true, y); y -= (L.tall - 1) * line; rule(x0, x0 + L.wide, y - 1.3); y -= line + 1; }
        for (const b of list) for (const r of b.list) { at(r.cells, xs, L.widths, false, y); y -= r.h * line; } low = Math.min(low, y);
      });
      y = low; from = put.k; first = false;
    }
    y -= bare && !tb.title ? line * 0.6 : line;
  };
  newPage();
  for (const tb of tables) {
    if (tb.lineOnly) { for (const s of wrap(tb.title, right - left - 20, true)) { text(s, left, y, { sz: 3.2, bold: true }); y -= line; } y -= line; continue; }
    if (fit) { fitted(tb); continue; }
    const num = new Set(tb.numeric || []);
    const cols = tb.head.length;
    let widths = tb.head.map((h, c) => Math.max(textWidth(h, size, true), ...tb.rows.map((r) => textWidth(r[c] ?? '', size))) + 3.5);
    const avail = right - left;
    const total = widths.reduce((a, b) => a + b, 0);
    if (total > avail) {   // the widest text column wraps; numbers never do
      const c = widths.reduce((b, w, i) => (!num.has(i) && w > widths[b] ? i : b), widths.findIndex((_, i) => !num.has(i)));
      if (c >= 0) widths[c] = Math.max(30, widths[c] - (total - avail));
    }
    const xs = []; let x = left;
    for (const w of widths) { xs.push(x); x += w; }
    const head = (cont) => {
      text(tb.title + (cont && continued ? ' ' + continued : ''), left, y, { sz: 3.2, bold: true });
      y -= line + 0.8;
      tb.head.forEach((h, i) => text(h, num.has(i) ? xs[i] + widths[i] - 3.5 : xs[i], y, { bold: true, align: num.has(i) ? 'right' : 'left' }));
      rule(left, Math.min(right, x), y - 1.3);
      y -= line;
    };
    if (y - 3 * line < bottom || (tb.sketch && y - tb.sketch.height - 3 * line < bottom)) newPage();
    if (tb.sketch) {
      const g = tb.sketch, y0 = y - line - g.height; text(tb.title, left, y, { sz: 3.2, bold: true });
      for (const [a, b, c, d, w] of g.lines) ops.push(`${n(w * K)} w ${n((left + a) * K)} ${n((y0 + b) * K)} m ${n((left + c) * K)} ${n((y0 + d) * K)} l S`);   // i18n-ignore: PDF operators
      for (const [a, b, s] of g.texts) { ops.push(`1 1 1 rg ${n((left + a - 0.3) * K)} ${n((y0 + b - 0.6) * K)} ${n((textWidth(s, 2.2) + 0.6) * K)} ${n(2.6 * K)} re f 0 0 0 rg`); text(s, left + a, y0 + b, { sz: 2.2 }); }   // i18n-ignore: PDF operators
      y = y0 - line; if (!tb.rows.length) continue;
    }
    head(false);
    for (const r of tb.rows) {
      const cells = Array.from({ length: cols }, (_, i) => (num.has(i) ? [String(r[i] ?? '')] : wrap(r[i] ?? '', widths[i] - 3.5, false)));
      const hgt = Math.max(...cells.map((c) => c.length));
      if (y - (hgt - 1) * line < bottom) { newPage(); head(true); }
      cells.forEach((c, i) => c.forEach((s, k) => text(s, num.has(i) ? xs[i] + widths[i] - 3.5 : xs[i], y - k * line, { align: num.has(i) ? 'right' : 'left' })));
      y -= hgt * line;
    }
    y -= line;
  }
  pages.forEach((ops2, i) => { ops = ops2; text(page(i + 1, pages.length), right, 9, { sz: 2.2, align: 'right' }); if (foot) text(foot, left, 9, { sz: 2.2 }); });
  // assemble: catalog, pages, fonts, one content stream per page
  const objs = [];
  const add = (s) => { objs.push(s); return objs.length; };
  const catalog = add(''), pagesObj = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const ops2 of pages) {
    const body = '0 0 0 RG 0 0 0 rg\n' + ops2.join('\n');
    const content = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${n(W * K)} ${n(H * K)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title ${lit(title, miss)} /Producer (CadCraft) >>`);
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offs = [];
  objs.forEach((s, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return { bytes, pages: pages.length, missing: miss.n };
}
