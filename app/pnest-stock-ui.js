/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-stock-ui.js — the plate stock of the shop on the screen (pnest-stock.js): sizes on hand and to buy, remnants with their outline, out to a file and back. Part of the Nesting tab (pnest-ui.js).
 *   mountStock(h) → { panel(), get(), missing() → groups of the job without any sheet, addFor(groups, { L, W }), settle(ask first?) → text of what it did }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { readStock, writeStock, stockFile, openStock, putItem, dropItem, due, settleStock, reserved, readOutline, outlineText } from './pnest-stock.js';
import { sameThick, sameSteel } from './pnest-parts.js';
import { mm, steelOf } from './pnest-list.js';
import { pathOf } from './pnest-view.js';

const store = () => { try { return window.localStorage; } catch { return null; } }, KIND = [{ description: 'JSON', extensions: ['.json'] }];
export function mountStock(h) {
  const { ST, print, btn, field, input, check, table, dialog } = h; let S = null; const state = () => ST.model.state;
  const get = () => (S = readStock(store())), save = (next) => { S = next; if (!writeStock(store(), S)) print(tr('pnest.stock.nosave')); h.again(); }, plain = (v) => Number(String(v).trim().replace(',', '.'));
  function form(x = null) {
    const g = h.groups()[0], v = x ? { ...x } : { t: g?.t ?? '', mat: g?.mat ?? '', L: '', W: '', have: 0, buy: true }; let outline = x?.out ? outlineText(x.out) : ''; const f = (key, k, o = {}) => field(tr('pnest.col.' + key), input(v[k] ?? '', (q) => { v[k] = q; }, { size: 8, data: { pnStock: k }, ...o }));
    dialog(tr(x ? 'pnest.stock.edit' : 'pnest.stock.add'), [el('div', { className: 'dc-prod-form' }, f('t', 't', {}), f('mat', 'mat', { max: 30 }), f('l', 'L'), f('w', 'W')), el('div', { className: 'dc-prod-form' }, f('have', 'have'), check(tr('pnest.stock.buy'), v.buy, (q) => { v.buy = q; }, { data: { pnStock: 'buy' } }), f('price', 'price'), f('name', 'name', { size: 14, max: 60 })), check(tr('pnest.stock.rest'), v.rest, (q) => { v.rest = q; }, { data: { pnStock: 'rest' } }),
      field(tr('pnest.stock.outline'), input(outline, (q) => { outline = q; }, { size: 44, max: 4000, hint: '0,0 1500,0 1500,600 700,600 700,1200 0,1200', data: { pnStock: 'outline' } })), el('p', { className: 'dc-note' }, tr('pnest.stock.outline.hint'))], tr('pnest.stock.save'), () => {
      try { const row = { id: v.id, t: plain(v.t), mat: String(v.mat).trim(), L: plain(v.L), W: plain(v.W), have: String(v.have).trim() === '' ? 0 : plain(v.have), buy: !!v.buy, rest: !!v.rest, name: v.name, from: v.from, ...(String(v.price ?? '').trim() ? { price: plain(v.price) } : {}) }; if (outline.trim()) Object.assign(row, outline === (x?.out ? outlineText(x.out) : '') ? { L: x.L, W: x.W, out: x.out, ...(x.open ? { open: x.open } : {}) } : readOutline(outline)); else { row.L = Math.max(plain(v.L), plain(v.W)); row.W = Math.min(plain(v.L), plain(v.W)); } if (!Number.isInteger(row.have) || row.have < 0 || ('price' in row && !(row.price > 0))) throw new Error(tr('pnest.stock.err.row')); save(putItem(get(), row)); return ''; } catch (e) { return e.message; }
    });
  }
  const missing = () => { const list = get().list.filter((q) => q.have > 0 || q.buy); return h.groups().filter((g) => !list.some((q) => sameThick(q.t, g.t) && sameSteel(q.mat, g.mat))); };
  function addFor(groups, { L, W }) { let next = get(); for (const g of groups) next = putItem(next, { t: g.t, mat: g.mat, L: Math.max(L, W), W: Math.min(L, W), have: 0, buy: true }); save(next); return groups.length; }
  function settle() {
    const r = settleStock(get(), state()); save(r.S); return [tr('pnest.stock.settled', { took: r.took, made: r.made, back: r.back }), r.short.length && tr('pnest.stock.short', { list: r.short.join(', ') }), r.used.length && tr('pnest.stock.used', { n: r.used.length })].filter(Boolean).join(' ');
  }
  async function open() {
    let f; try { f = await h.pickFile(KIND); } catch (e) { print(tr('file.open.failed', { error: String(e.message || e) })); return; } if (!f) return;
    try { if (f.bytes.length > 4e6) throw new Error(tr('pnest.stock.err.big')); const next = openStock(new TextDecoder().decode(f.bytes)); if (get().list.length && await h.ask({ title: tr('pnest.stock.open'), text: tr('pnest.stock.replace', { n: next.list.length, old: S.list.length }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('pnest.stock.replace.yes'), 'btn-plot']] }) !== 'yes') return; save(next); print(tr('pnest.stock.opened', { n: next.list.length }) + (next.bad ? ' ' + tr('pnest.stock.bad', { n: next.bad }) : '')); } catch (e) { print(e.message); }
  }
  /** A small picture of a remnant. */
  const shape = (q) => { if (!q.out) return ''; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `${-q.L * 0.03} ${-q.W * 0.03} ${q.L * 1.06} ${q.W * 1.06}`); s.setAttribute('class', 'dc-pnest-rest'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', tr('pnest.shaped')); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', pathOf(q.out) + (q.open || []).map(pathOf).join('')); p.setAttribute('fill-rule', 'evenodd'); p.setAttribute('transform', `translate(0 ${q.W}) scale(1 -1)`); s.append(p); return s; };
  function panel() {
    get(); const list = [...S.list].sort((a, b) => a.t - b.t || (a.mat < b.mat ? -1 : a.mat > b.mat ? 1 : 0) || Number(!!b.rest) - Number(!!a.rest) || b.L * b.W - a.L * a.W), D = due(S, state()), hold = reserved(state()), miss = missing();
    const drop = async (q) => { if (await h.ask({ title: tr('pnest.stock.drop'), text: tr('pnest.stock.drop.text', { what: steelOf(q) + ' ' + mm(q.L) + ' x ' + mm(q.W) }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('pnest.stock.drop'), 'btn-plot']] }) === 'yes') save(dropItem(get(), q.id)); };
    return [el('p', { className: 'dc-note' }, tr('pnest.stock.text')), ...(D.take.length || D.back.length ? [el('p', { className: 'is-hard', dataset: { pnDue: '' } }, tr('pnest.stock.due', { n: D.take.length, back: D.back.length }) + ' ', btn(tr('pnest.stock.settle'), () => print(settle()), { data: { pnSettle: '' } }))] : []), ...(miss.length ? [el('p', {}, tr('pnest.stock.missing', { list: miss.map(steelOf).join('; ') }))] : []),
      el('div', { className: 'dc-prod-form' }, btn(tr('pnest.stock.add') + '…', () => form(), { main: true, data: { pnStockAdd: '' } }), btn(tr('pnest.stock.file'), async () => { if (await h.download(tr('pnest.stock.name') + '.json', stockFile(get()), 'application/json')) print(tr('pnest.stock.saved', { n: S.list.length })); }, { off: !list.length, data: { pnStockOut: '' } }), btn(tr('pnest.stock.open') + '…', open, { data: { pnStockIn: '' } })),
      list.length ? table([{ n: tr('pnest.col.t') }, tr('pnest.col.mat'), { n: tr('pnest.col.l') }, { n: tr('pnest.col.w') }, tr('pnest.col.kind'), { n: tr('pnest.col.have') }, { n: tr('pnest.col.held') }, tr('pnest.col.buy'), { n: tr('pnest.col.price') }, tr('pnest.col.name'), ''], list.map((q) => el('tr', {}, el('td', { className: 'n' }, mm(q.t)), el('td', {}, q.mat), el('td', { className: 'n' }, mm(q.L)), el('td', { className: 'n' }, mm(q.W)), el('td', {}, tr(q.rest ? 'pnest.src.rest' : 'pnest.src.sheet'), ' ', shape(q)), el('td', { className: 'n' }, String(q.have)), el('td', { className: 'n' }, String(hold.get(q.id) || '')), el('td', {}, q.buy ? tr('pnest.yes') : ''), el('td', { className: 'n' }, q.price ? q.price.toFixed(2) : ''), el('td', {}, [q.name, q.from && q.from !== state().name ? q.from : ''].filter(Boolean).join(' · ')), el('td', {}, btn(tr('pnest.stock.edit'), () => form(q), { link: true, label: tr('pnest.stock.edit') + ' ' + steelOf(q) + ' ' + mm(q.L) + ' x ' + mm(q.W) }), ' ', btn(tr('pnest.stock.drop'), () => drop(q), { link: true, label: tr('pnest.stock.drop') + ' ' + steelOf(q) + ' ' + mm(q.L) + ' x ' + mm(q.W) })))), { data: { pnStockList: '' } }) : el('p', { className: 'dc-note' }, tr('pnest.stock.empty'))];
  }
  return { panel, get, missing, addFor, settle };
}
