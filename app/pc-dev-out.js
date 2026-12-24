/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-dev-out.js — the steel as it stands (pc-dev.js) as a workbook and as a report on paper. No DOM. What was not measured is written on both as not checked.
 *
 *   verdict(row, tol) → 'ok' | 'out' | 'part' (within, but less than half its length has points: not checked for the rest) | 'no' (not seen, or on less than LEAST_SEEN of its length: not checked)
 *   whereIs(row, state) → 'A/2, 0.1 m from it, z 2000'        moved(row) → 'X +4 Y –2 Z ?' (? = its seen faces do not tell)        notes(res) → [sentence]
 *   devSheets(res, rows, { tol, day, name, state }) → sheets of writeXlsx       devPages(res, rows, { tol, day, name, state, pic, paper }) → pages of toPdf
 */
import { t } from './i18n.js';
import { nearOf } from './clash-items.js';
import { textWidth } from './pdf.js';
import { colorOf, DEV_STOPS } from './pc-dev.js';

const f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10 + 0).toFixed(1) : '\u2013'), r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 + 0 : ''), sign = (v) => (Number.isFinite(v) ? (v >= 0.05 ? '+' : v <= -0.05 ? '\u2013' : '') + Math.abs(v).toFixed(1) : '?');
/** With points on less of its length than this a piece is not checked: they may be of the floor, or of what stands beside it. */
export const LEAST_SEEN = 0.2;
export const verdict = (x, tol) => (!Number.isFinite(x.p95) || x.seen < LEAST_SEEN ? 'no' : x.p95 > tol ? 'out' : x.seen < 0.5 ? 'part' : 'ok');
/** Where the piece is: its nearest grid crossing. */
export const whereIs = (x, state) => nearOf(state, x.piece.box.lo.map((v, i) => (v + x.piece.box.hi[i]) / 2));
export const moved = (x) => (x.move ? ['X', 'Y', 'Z'].map((c, a) => c + ' ' + sign(x.move[a])).join('  ') : '\u2013');
export function notes(res) {
  const sp = Math.max(...res.clouds.map(({ C }) => C.spacing)); return [t('pc.dev.n.reach', { d: res.reach }), ...(sp > 0 ? [t('pc.dev.n.spacing', { d: f1(sp) })] : []), ...res.clouds.filter(({ limit }) => limit).map(({ r }) => t('pc.dev.n.box', { name: r.name || t('pc.unnamed') })), ...res.no.map((x) => t('clash.not.cloud-' + x.why, { name: x.name })), ...(res.only ? [t('pc.dev.n.only')] : []), ...(res.plates ? [] : [t('pc.dev.n.plates')]), t('pc.dev.n.method')];
}
export function devSheets(res, L, { tol, day, name, state }) {
  const head = ['mark', 'piece', 'near', 'says', 'p95', 'most', 'mean', 'x', 'y', 'z', 'rest', 'seen', 'n', 'ax', 'ay', 'az', 'guid'].map((k) => t('pc.dev.x.' + k)), rows = L.map((x) => [x.piece.mark, x.piece.name, whereIs(x, state), t('pc.dev.v.' + verdict(x, tol)), r1(x.p95), r1(x.most), r1(x.mean), ...[0, 1, 2].map((a) => r1(x.move?.[a] ?? NaN)), r1(x.rest), Math.round(100 * x.seen), x.n, ...(x.at || ['', '', '']).map((v) => (v === '' ? '' : Math.round(v))), x.piece.guid]);
  return [{ name: t('pc.dev.x.sheet'), rows: [head, ...rows], head: 1 }, { name: t('pc.dev.x.how'), rows: [[t('pc.dev.title'), name], [t('pc.dev.x.day'), day], [t('pc.dev.tol'), tol], [t('pc.dev.reach'), res.reach], ...res.clouds.map(({ r }) => [t('pc.dev.x.scan'), r.name]), [], ...notes(res).map((s) => [s])], head: 1 }];
}
function wrap(s, w, h) { const out = []; let l = ''; for (let q of String(s).split(/\s+/)) { while (textWidth(q, h) > w && q.length > 1) { let n = q.length; while (n > 1 && textWidth(q.slice(0, n), h) > w) n--; if (l) { out.push(l); l = ''; } out.push(q.slice(0, n)); q = q.slice(n); } if (l && textWidth(l + ' ' + q, h) > w) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } if (l) out.push(l); return out; }
export function devPages(res, L, { tol, day, name, state, pic = null, paper = 'A4' }) {
  const [W, H] = /^ANSI|^ARCH/i.test(paper) ? [215.9, 279.4] : [210, 297], M = 14, pages = [], LOW = M + 6, COL = [[0, 'l'], [58, 'l'], [96, 'r'], [111, 'r'], [116, 'l'], [167, 'r'], [W - 2 * M, 'r']]; let pg, y;
  const text = (s, x, h, o = {}) => pg.items.push({ k: 'text', x, y, s: String(s), h, align: 'left', rot: 0, ...o }), rule = (w = 0.18) => pg.items.push({ k: 'path', pts: [[M, y], [W - M, y]], closed: false, w, dash: null, fill: false });
  const page = () => { pg = { w: W, h: H, items: [] }; pages.push(pg); y = H - M - 4; text(t('pc.dev.title') + ' \u2013 ' + (name || ''), M, 4, { bold: true }); text(day, W - M, 3, { align: 'right' }); y -= 3; rule(0.35); y -= 7; };
  const para = (s, h = 3, o = {}) => { for (const l of wrap(s, (W - 2 * M) * (o.bold ? 0.94 : 1), h)) { if (y < LOW) page(); text(l, M, h, o); y -= h * 1.45; } };
  page(); const n = { ok: 0, out: 0, part: 0, no: 0 }; for (const x of L) n[verdict(x, tol)]++; para(t('pc.dev.sum', { n: L.length, ...n, tol }), 3.4, { bold: true }); y -= 1; for (const { r } of res.clouds) para(t('pc.dev.x.scan') + ': ' + r.name, 2.9); for (const s of notes(res)) para('\u2013 ' + s, 2.8); y -= 2;
  if (pic) { const w = W - 2 * M, k = Math.min(w / pic.pw, 110 / pic.ph), pw = pic.pw * k, ph = pic.ph * k; if (y - ph - 12 < LOW) page(); pg.items.push({ k: 'image', x: M + (w - pw) / 2, y: y - ph, w: pw, h: ph, data: pic.data, pw: pic.pw, ph: pic.ph, alt: t('pc.dev.title') }); y -= ph + 6; }
  if (y < LOW + 12) page(); const cell = (W - 2 * M) / DEV_STOPS.length; DEV_STOPS.forEach((s, i) => { const c = colorOf(s * tol * (Math.abs(s) === 1 ? 1.0001 : 1), tol); text((s > 0 ? '+' : '') + Math.round(s * tol * 10) / 10 + ' mm ' + t('pc.dev.color.' + (c[1] > 150 && c[0] < 60 ? 'green' : s > 0 ? (s > 1 ? 'red' : 'yellow') : s < -1 ? 'blue' : 'cyan')), M + i * cell, 2.3); }); y -= 8;
  const row = (c, o = {}) => { c.forEach((s, i) => { const [x, a] = COL[i]; text(s, M + x, 2.6, { align: a === 'r' ? 'right' : 'left', ...o }); }); y -= 4; }, head = () => { row(['piece', 'says', 'p95', 'most', 'move', 'rest', 'seen'].map((k) => t('pc.dev.c.' + k)), { bold: true }); y += 2.4; rule(); y -= 4; }; if (y < LOW + 20) page(); head();
  for (const x of L) { const a = wrap([x.piece.mark, x.piece.name].filter(Boolean).join(' \u00b7 ') || x.piece.key, 55, 2.6).concat(wrap(whereIs(x, state), 55, 2.6)), b = wrap(t('pc.dev.v.' + verdict(x, tol)), 26, 2.6), k = Math.max(a.length, b.length); if (y - 4 * k < LOW) { page(); head(); } for (let i = 0; i < k; i++) row(i ? [a[i] || '', b[i] || ''] : [a[0], b[0] || '', f1(x.p95), f1(x.most), moved(x), f1(x.rest), Math.round(100 * x.seen) + ' %']); }
  pages.forEach((p, i) => p.items.push({ k: 'text', x: W - M, y: M - 6, s: t('clash.rep.page', { n: i + 1, all: pages.length }), h: 2.6, align: 'right', rot: 0 })); return pages;
}
