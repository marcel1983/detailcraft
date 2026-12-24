/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-dev-ui.js — the steel as it stands against the steel of the model: runs pc-dev.js in slices, colors the points, lists the pieces and writes the report (pc-dev-out.js).
 *
 *   mountAsBuilt(K) → { panel() → node, forget() }        K: pc-ui.js
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { devRun, colorOf, DEV_STOPS } from './pc-dev.js';
import { laidCloud } from './pc-geo.js';
import { boxLimit } from './pc-check.js';
import { ourPieces } from './clash-mesh.js';
import { devSheets, devPages, verdict, moved, whereIs, notes } from './pc-dev-out.js';
import { writeXlsx } from './xlsx.js';
import { toPdf } from './pdf.js';
import { localDay } from './numtext.js';

const REACH = [25, 50, 100, 150], ROWS = 200, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10 + 0).toFixed(1) : '\u2013');
export function mountAsBuilt(K) {
  const { ST, btn, row, ctx } = K; let tol = 10, reach = 50, only = false, plates = true, res = null, busy = null, shown = false, at = 0;
  const sign = () => JSON.stringify([ST.model.version, K.ready().yes.map(({ r }) => [r.id, r.k, r.p, r.q, r.up, r.b, r.box, r.boxOff])]);
  const stale = () => res && (res.model !== ST.model || res.sign !== sign());
  function paint(on) { shown = on && !!res; K.layer?.tell(shown ? new Map(res.clouds.map(({ r }, i) => [r.id, { d: res.far[i], tol }])) : null); }
  async function run() {
    const R = K.ready(); if (!R.yes.length) { K.print(tr('pc.none.shown')); return; } const sel = new Set(ctx.selected().map((r) => r.kind + ':' + r.id)); if (only && !sel.size) { K.print(tr('pc.dev.none-chosen')); return; }
    const groups = ['members', 'stairs', ...(plates ? ['plates'] : [])], pieces = ourPieces(ST.model.state, ST.built, { marks: ST.marks }).list.filter((p) => groups.includes(p.group) && (!only || sel.has(p.ref.kind + ':' + p.ref.id))); if (!pieces.length) { K.print(tr('pc.dev.no-steel')); return; }
    const clouds = R.yes.map(({ r, flat }) => ({ r, C: laidCloud(r, flat), limit: boxLimit(r) })), me = busy = { part: 0 }, was = sign(), model = ST.model; res = null; K.again(); const g = devRun({ pieces, clouds, reach });
    try { for (;;) { const n = g.next(); if (n.done) { res = { ...n.value, clouds, no: R.no, sign: was, model, only, plates, day: localDay() }; break; } me.part = n.value; const b = ctx.root.querySelector('[data-pc-dev-part]'); if (b) b.textContent = tr('pc.dev.running', { p: Math.floor(100 * n.value) }); await new Promise((f) => setTimeout(f, 0)); if (busy !== me) return; if (ST.model !== model) { busy = null; return; } } } finally { if (busy === me) busy = null; }
    if (stale()) { res = null; K.tell(tr('pc.dev.stale')); return; } paint(true); const c = count(); K.tell(tr('pc.dev.done', { n: res.rows.length, out: c.out, ok: c.ok, no: c.no + c.part }));
  }
  const count = () => { const c = { ok: 0, out: 0, part: 0, no: 0 }; for (const x of res.rows) c[verdict(x, tol)]++; return c; };
  const ranked = () => { const o = { out: 0, part: 1, ok: 2, no: 3 }; return [...res.rows].sort((a, b) => o[verdict(a, tol)] - o[verdict(b, tol)] || (b.p95 || 0) - (a.p95 || 0)); };
  function go(x) { const p = x.at || x.piece.box.lo.map((v, i) => (v + x.piece.box.hi[i]) / 2); if (ST.view?.mode !== '3d') ctx.setView('3d'); ST.view?.setSelection([x.piece.ref]); ST.view?.focusPoint(p, 2500); K.print(line(x)); }
  const line = (x) => tr('pc.dev.line', { piece: [x.piece.mark, x.piece.name].filter(Boolean).join(' \u00b7 '), p95: f1(x.p95), most: f1(x.most) });
  const out = (end) => ctx.safeName() + ' - ' + tr('pc.dev.file') + end, info = () => ({ tol, day: res.day, name: ST.model.state.name, state: ST.model.state });
  async function excel() { if (stale()) { K.print(tr('pc.dev.stale')); return; } const L = ranked(); if (await ctx.download(out('.xlsx'), new Blob([writeXlsx(devSheets(res, L, info()))], { type: XLSX }))) K.print(tr('pc.dev.saved', { n: L.length })); }
  async function pdf() { if (stale()) { K.print(tr('pc.dev.stale')); return; } const L = ranked(), pic = picture(), { bytes } = await toPdf(devPages(res, L, { ...info(), pic, paper: ST.settings?.paper || 'A4' }), { title: tr('pc.dev.title') }); if (await ctx.download(out('.pdf'), new Blob([bytes], { type: 'application/pdf' }))) K.print(tr('pc.dev.saved', { n: L.length })); }
  /** The view as it is now, with the colors on. */
  function picture() { const v = ST.view; if (!v) return null; const had = shown; if (!had) paint(true); v.renderNow(); const s = v.canvas, k = Math.min(1, 1400 / s.width), c = document.createElement('canvas'); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0, c.width, c.height); if (!had) paint(false); return { data: c.toDataURL('image/jpeg', 0.8), pw: c.width, ph: c.height }; }
  function legend() { const w = (v) => tr('bg.size.mm', { n: (v > 0 ? '+' : '') + Math.round(v * 10) / 10 }); return el('div', { className: 'dc-pc-legend', role: 'img', 'aria-label': tr('pc.dev.legend', { tol }) }, ...DEV_STOPS.map((s) => { const c = colorOf(s * tol * (Math.abs(s) === 1 ? 1.0001 : 1), tol); return el('span', {}, el('i', { style: { background: `rgb(${c.join(',')})` } }), w(s * tol)); }), el('span', {}, el('i', { style: { background: 'rgb(120,122,126)' } }), tr('pc.dev.far', { d: res.reach }))); }
  function panel() {
    const any = K.ready().yes.length > 0, old = stale(); if (old && shown) queueMicrotask(() => { if (shown && stale()) paint(false); });
    const body = [el('p', { className: 'dc-note' }, tr('pc.dev.note')), el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('pc.dev.tol'), ctx.numIn(tol, (v) => { tol = v; if (shown) paint(true); K.again(); }, { min: 0.5, max: 100 })), row(tr('pc.dev.reach'), K.sel(REACH.map((v) => [v, tr('bg.size.mm', { n: v })]), reach, (v) => { reach = Number(v); K.again(); }, { pcDevReach: '' }))),
      el('div', {}, K.check(tr('pc.dev.only'), only, (on) => { only = on; }, { pcDevOnly: '' }), K.check(tr('pc.dev.plates'), plates, (on) => { plates = on; }, { pcDevPlates: '' }), el('div', { className: 'dc-bg-acts' }, busy ? el('span', { dataset: { pcDevPart: '' } }, tr('pc.dev.running', { p: Math.floor(100 * busy.part) })) : btn(tr('pc.dev.run'), () => void run(), { main: true, off: !any, data: { pcDevRun: '' } }), ...(busy ? [btn(tr('pc.stop'), () => { busy = null; K.again(); }, { link: true })] : []))))];
    if (old) body.push(el('p', { className: 'dc-bg-warn', dataset: { pcDevStale: '' } }, tr('pc.dev.stale'))); else if (res) {
      const L = ranked(), c = count(), P = L.slice(at, at + ROWS); body.push(el('p', { className: 'dc-bg-size', dataset: { pcDevSum: '' } }, tr('pc.dev.sum', { n: L.length, ok: c.ok, out: c.out, part: c.part, no: c.no, tol })), ...notes(res).map((s) => el('p', { className: 'dc-note' }, s)), el('div', { className: 'dc-bg-acts' }, K.check(tr('pc.dev.colors'), shown, (on) => paint(on), { pcDevColors: '' }), btn(tr('pc.dev.excel'), () => void excel(), { data: { pcDevXlsx: '' } }), btn(tr('pc.dev.pdf'), () => void pdf(), { data: { pcDevPdf: '' } })), legend(),
        el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table dc-pc-dev', dataset: { pcDevTable: '' } }, el('thead', {}, el('tr', {}, ...['piece', 'says', 'p95', 'most', 'move', 'rest', 'seen', 'n'].map((k) => el('th', { scope: 'col', title: tr('pc.dev.h.' + k) }, tr('pc.dev.c.' + k))))), el('tbody', {}, ...P.map((x) => el('tr', { className: 'is-' + verdict(x, tol) }, el('td', {}, btn([x.piece.mark, x.piece.name].filter(Boolean).join(' \u00b7 ') || x.piece.key, () => go(x), { link: true }), el('div', { className: 'dc-note' }, whereIs(x, ST.model.state))), el('td', {}, tr('pc.dev.v.' + verdict(x, tol))), el('td', {}, f1(x.p95)), el('td', {}, f1(x.most)), el('td', {}, moved(x)), el('td', {}, f1(x.rest)), el('td', {}, Math.round(100 * x.seen) + ' %'), el('td', {}, String(x.n))))))),
        ...(L.length > ROWS ? [el('div', { className: 'dc-bg-acts' }, btn(tr('pc.dev.prev'), () => { at -= ROWS; K.again(); }, { off: !at }), btn(tr('pc.dev.next'), () => { at += ROWS; K.again(); }, { off: at + ROWS >= L.length }), el('span', { className: 'dc-note' }, `${at + 1}\u2013${Math.min(L.length, at + ROWS)} / ${L.length}`))] : []));
    }
    return el('details', { className: 'dc-bg-more dc-pc-asbuilt', open: !!(ST.pcOpen ||= {}).dev, ontoggle: (e) => { ST.pcOpen.dev = e.target.open; }, dataset: { pcFold: 'dev' } }, el('summary', {}, tr('pc.dev.title')), ...body);
  }
  return { panel, forget: () => { busy = null; res = null; at = 0; if (shown) paint(false); shown = false; } };
}
