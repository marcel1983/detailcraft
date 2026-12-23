/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-labels.js — a label for each piece: its mark large, what it is, its weight, its lot and load, and a QR code (qr.js) with MARK|PIECE|PROJECT|CODE. No DOM.
 *   labelPages(ctx, pieces, { size, paper, project }) → sheets for toPdf        size: a key of SIZES, one label on each page of its own size, or many on a sheet of paper ('a4', 'letter')
 *   codeText(piece, project) → what the QR says · readCode(text) → { mark, pos, code } | null, of what a reader typed in
 */
import { t } from './i18n.js';
import { lenText, unitText, weightText, weightUnit } from './dim-style.js';
import { textWidth } from './pdf.js';
import { qrCode, qrPaths } from './qr.js';
import { codeOf } from './prod-table.js';
import { onLoads } from './load-list.js';
import { word } from './prod-rec.js';

export const SIZES = Object.freeze({ '100x50': { w: 100, h: 50 }, '100x70': { w: 100, h: 70 }, '70x40': { w: 70, h: 40 } }), PAPERS = Object.freeze({ a4: { w: 210, h: 297, cols: 2, rows: 5 }, letter: { w: 215.9, h: 279.4, cols: 2, rows: 5 } });
const clean = (s, n) => { let x = word(s, n).replace(/\|/g, '/'); while (new TextEncoder().encode(x).length > n) x = [...x].slice(0, -1).join(''); return x; };
export const codeText = (p, project = '') => [clean(p.mark, 60), clean(p.pos, 80), clean(project, 50), codeOf(p)].join('|');
export function readCode(text) { const q = String(text).trim().split('|'); return q.length === 4 && q[0] && /^[0-9A-F]{8}$/i.test(q[3]) ? { mark: q[0], pos: q[1], code: q[3].toUpperCase() } : null; }

function label(items, p, { x, y, w, h, project, lots, loads }) {
  const T = (s, X, Y, size, o = {}) => { s = String(s); while (s.length > 1 && textWidth(s, size, o.bold) > o.max) s = s.slice(0, -1); items.push({ k: 'text', s, x: X, y: Y, h: size, align: 'left', rot: 0, bold: !!o.bold }); }, k = h / 50, q = qrCode(codeText(p, project)), side = Math.min(h - 8 * k, w * 0.42), quiet = side * 4 / (q.size + 8), left = w - side - 6 * k;
  items.push(...qrPaths(q, x + w - side - 2 * k + quiet, y + (h - side) / 2 + quiet, side - 2 * quiet)); let big = 13 * k; while (big > 4 && textWidth(p.mark, big, true) > left) big *= 0.94;
  T(p.mark, x + 4 * k, y + h - 4 * k - big, big, { bold: true, max: left }); let Y = y + h - 4 * k - big - 6.5 * k; const row = (s, size = 3.2, bold = false) => { if (s && Y > y + 2 * k) { T(s, x + 4 * k, Y, size * k, { max: left, bold }); Y -= (size + 1.9) * k; } };
  if (p.pos !== p.mark) row(p.pos, 4, true); row(p.name); row(unitText(lenText(Math.round(p.length)) + ' mm') + '   ' + weightText(p.kg, 1) + ' ' + weightUnit()); row(project, 2.8); row([lots && (lots.toLowerCase().startsWith(t('prod.lot').toLowerCase()) ? lots : t('prod.lot') + ': ' + lots), loads && t('prod.load') + ': ' + loads].filter(Boolean).join('   '), 2.8);
}
export function labelPages(ctx, pieces, { size = '100x50', project = '' } = {}) {
  const lots = new Map(), on = onLoads(ctx.state); for (const l of ctx.state.lots || []) for (const id of l.ids) lots.set(id, [...(lots.get(id) || []), l.name]); const say = (p) => ({ project, lots: (lots.get(p.id) || []).join(', '), loads: (on.get(p.id) || []).map((l) => l.name).join(', ') }), own = SIZES[size];
  if (own) return pieces.map((p) => { const items = []; label(items, p, { x: 0, y: 0, w: own.w, h: own.h, ...say(p) }); return { ...own, items }; });
  const P = PAPERS[size] || PAPERS.a4, n = P.cols * P.rows, W = (P.w - 14) / P.cols, H = (P.h - 14) / P.rows, out = [];
  for (let i = 0; i < pieces.length; i += n) { const items = []; pieces.slice(i, i + n).forEach((p, k) => { const x = 7 + (k % P.cols) * W, y = P.h - 7 - (Math.floor(k / P.cols) + 1) * H; items.push({ k: 'path', pts: [[x, y], [x + W, y], [x + W, y + H], [x, y + H]], w: 0.1, dash: [1, 1.5], closed: true, fill: false }); label(items, p, { x: x + 2, y: y + 2, w: W - 4, h: H - 4, ...say(p) }); }); out.push({ w: P.w, h: P.h, items }); }
  return out;
}
