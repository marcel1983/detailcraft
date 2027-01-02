/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-out.js — a clash check as a workbook and as a report on paper. No DOM. What was not checked is written on both.
 *
 *   clashSheets(res, state, { items }) → [{ name, rows, head }]        for writeXlsx
 *   clashPages(res, state, { items, pictures: Map(id → { data, pw, ph }), paper, date }) → [{ w, h, items }]   for toPdf: a page of rules and what was not checked, then two clashes a row with their pictures
 *   notChecked(res, state) → [sentence]        ruleRows(res, state) → [[rule, compared, found]]
 */
import { t, has } from './i18n.js';
import { clashItems, nearOf } from './clash-items.js';
import { noteOf } from './mas/confined-clash.js';
import { rulesOf, sayRule, sayGroup } from './clash-rules.js';
import { textWidth } from './pdf.js';

export const sayState = (x) => t('clash.state.' + x.state) + (x.again ? ' (' + t('clash.again') + ')' : '');
export const notChecked = (res, state = null) => res.notes.map((n) => t(has('clash.not.' + n.key) ? 'clash.not.' + n.key : 'clash.not.other', n.key === 'pairs' ? { list: n.fills.pairs.map((p) => p.map((g) => sayGroup(g, state)).join(' – ')).join(', ') } : n.fills));
export function ruleRows(res, state) { const by = new Map(res.checked.map((c) => [c.rule, c])); return rulesOf(state).map((r) => { const c = by.get(r.id); return [sayRule(r, state), !c || c.why === 'off' ? t('clash.rule.off') : c.why === 'empty' ? t('clash.rule.empty') : t('clash.rule.did', { a: c.a, b: c.b }), c && !c.why ? c.found : '']; }); }
export function clashSheets(res, state, { items = res.items } = {}) {
  const L = clashItems({ ...res, items }, state), src = new Map(items.map((x) => [x.id, x]));
  const rows = [['no', 'state', 'rule', 'a', 'b', 'd', 'near', 'x', 'y', 'z', 'since', 'note', 'by', 'when', 'ga', 'gb'].map((k) => t('clash.x.' + k))];
  L.forEach((c, i) => { const x = src.get(c.id), say = (p) => [p.group, p.mark, p.name, p.model].filter(Boolean).join(' · '); rows.push([i + 1, sayState(x), [c.ruleName, noteOf(x)].filter(Boolean).join('. '), say(c.pieces[0]), say(c.pieces[1]), c.kind === 'twice' ? 0 : x.through ? '' : c.distance, nearOf(state, c.point), ...c.point.map(Math.round), c.since, c.note, c.by, c.when, c.pieces[0].guid, c.pieces[1].guid]); });
  return [{ name: t('clash.x.sheet'), rows, head: 1 }, { name: t('clash.x.checked'), rows: [[t('clash.x.rule'), t('clash.x.compared'), t('clash.x.found')], ...ruleRows(res, state), [], [t('clash.not.title')], ...notChecked(res, state).map((s) => [s])], head: 1 }];
}
/** A text in lines no wider than w mm; a word that is too long is cut. */
function wrap(s, w, h) {
  const out = [], fits = (x) => textWidth(x, h) <= w; let l = '';
  for (let q of String(s).split(/\s+/)) { while (!fits(q) && q.length > 1) { let n = q.length; while (n > 1 && !fits(q.slice(0, n))) n--; if (l) { out.push(l); l = ''; } out.push(q.slice(0, n)); q = q.slice(n); } if (l && !fits(l + ' ' + q)) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; }
  if (l) out.push(l); return out;
}
export function clashPages(res, state, { items = res.items, pictures = new Map(), paper = 'A4', date = '' } = {}) {
  const [W, H] = /^ANSI|^ARCH/i.test(paper) ? [215.9, 279.4] : [210, 297], M = 14, pages = []; let pg, y;
  const text = (s, x, h, o = {}) => pg.items.push({ k: 'text', x, y, s: String(s), h, align: 'left', rot: 0, ...o }), rule = (yy, w = 0.18) => pg.items.push({ k: 'path', pts: [[M, yy], [W - M, yy]], closed: false, w, dash: null, fill: false });
  const page = () => { pg = { w: W, h: H, items: [] }; pages.push(pg); y = H - M - 4; text(t('clash.rep.title') + ' – ' + (state.name || ''), M, 4, { bold: true }); text(date, W - M, 3, { align: 'right' }); y -= 3; rule(y, 0.35); y -= 7; };
  const para = (s, h = 3, x = M, w = W - 2 * M, o = {}) => { for (const l of wrap(s, o.bold ? w * 0.94 : w, h)) { if (y < M + 10) page(); text(l, x, h, o); y -= h * 1.45; } };
  page(); const L = clashItems({ ...res, items }, state), count = {}; for (const x of items) count[x.state] = (count[x.state] || 0) + 1;
  para(t('clash.rep.sum', { n: items.length }) + ' ' + ['new', 'reviewed', 'accepted'].map((k) => t('clash.state.' + k) + ': ' + (count[k] || 0)).join(' · '), 3.4, M, W - 2 * M, { bold: true }); y -= 2; para(t('clash.x.checked'), 3.4, M, W - 2 * M, { bold: true });
  for (const [a, b, c] of ruleRows(res, state)) { const A = wrap(a, 100, 2.9), B = wrap(b, 58, 2.9), n = Math.max(A.length, B.length); if (y - n * 4.2 < M + 8) page(); for (let i = 0; i < n; i++) { if (A[i]) text(A[i], M, 2.9); if (B[i]) text(B[i], M + 104, 2.9); if (!i && c !== '') text(String(c), W - M, 2.9, { align: 'right' }); y -= 4.2; } }
  y -= 3; para(t('clash.not.title'), 3.4, M, W - 2 * M, { bold: true }); for (const s of notChecked(res, state)) para('– ' + s, 2.9);
  const PW = 74, PH = 50; page();
  L.forEach((c, i) => {
    if (y - PH - 6 < M) page(); const top = y, x = items[i], pic = pictures.get(c.id); if (pic) { const k = Math.min(PW / pic.pw, PH / pic.ph), w = pic.pw * k, h = pic.ph * k; pg.items.push({ k: 'image', x: M + (PW - w) / 2, y: top - PH + (PH - h) / 2 + 3, w, h, data: pic.data, pw: pic.pw, ph: pic.ph, alt: c.title }); } pg.items.push({ k: 'path', pts: [[M, top + 3], [M + PW, top + 3], [M + PW, top + 3 - PH], [M, top + 3 - PH]], closed: true, w: 0.18, dash: null, fill: false });
    if (!pic) { y = top - PH / 2; text(t('clash.rep.no-picture'), M + PW / 2, 2.6, { align: 'center' }); y = top; }
    const X = M + PW + 5, w = W - M - X, low = top - PH + 3, line = (s, h, o) => { for (const l of wrap(s, o?.bold ? w * 0.94 : w, h)) { if (y < low) return; text(l, X, h, o); y -= h * 1.4; } };
    y = top; line(`${i + 1}. ${sayState(x)}`, 3.3, { bold: true }); line(c.title, 3); line(c.ruleName, 2.6); if (noteOf(x)) line(noteOf(x), 2.6); line(nearOf(state, c.point) + ' (' + c.point.map(Math.round).join(', ') + ')', 2.6); if (c.note) line(c.note, 2.8); if (c.by) line([c.by, c.when].filter(Boolean).join(', '), 2.6); for (const p of c.pieces) if (p.guid) line('GlobalId ' + p.guid, 2.2);   // i18n-ignore: the name IFC gives it
    y = top - PH - 6;
  });
  if (!L.length) para(t('clash.rep.none'), 3);
  pages.forEach((p, i) => p.items.push({ k: 'text', x: W - M, y: M - 6, s: t('clash.rep.page', { n: i + 1, all: pages.length }), h: 2.6, align: 'right', rot: 0 })); return pages;
}
