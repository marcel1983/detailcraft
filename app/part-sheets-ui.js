/* SPDX-License-Identifier: Apache-2.0 */
/**
 * part-sheets-ui.js — a sheet's own paper and scale, in both sheet dialogs, and the window that puts small parts together on sheets (part-sheets.js), in
 * the shop drawings'. The buttons go in the bar's slot 'pack' (sheet-tools.js says what a tool and its host are).
 *
 *   packTool(host) → the tool
 *   scalesOf(sheet) → which of its scales can be chosen (sheet-context.js sheetScale), [] for a sheet at full size
 *   ownRecord(sheet) → { sheet, own? }, what its options are stored under · scaleOf(text) → 1:n as typed (12, 1:12, 3/4"=1'), or null
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { PAPER_KEYS, paperLabel } from './paper.js';
import { readNum, lengthMm } from './numtext.js';
import { withUnits, lenText, plateText } from './dim-style.js';
import { drawOptions } from './sheet-state.js';
import { recordsOf } from './sheet-context.js';
import { sheetLog } from './issues.js';
import { packOf, suggest, write, takeApart, marksOn } from './part-sheets.js';
import { crowd } from './sheet-crowd.js';

const LIST = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 200, 250, 500];
const KINDS = { plan: ['views'], elevation: ['views'], approval: ['views'], anchor: ['views', 'details'], field: ['views'], assembly: ['views', 'depth', 'width', 'sections', 'ends'], stair: ['views', 'details'], shop: ['views', 'depth', 'width', 'sections'] };

export const scalesOf = (s) => (!s || s.template ? [] : s.covers ? ['views'] : KINDS[s.kind] || []);
/** The pages of the field work list have one setting; a tube end's full size template has its part's. */
export const ownRecord = (s) => (s.kind === 'field' ? { sheet: 'field:1' } : { sheet: s.id.replace(/^(shop:.+):t\d+$/, '$1').replace(/^((?:shop|assembly):.+):r\d+$/, '$1'), ...(s.own || (s.template && s.partId) ? { own: s.own || s.partId } : {}) });
export function scaleOf(text) {
  const s = String(text ?? '').trim(), q = s.split('=');
  if (q.length === 2) { const a = lengthMm(q[0]), b = lengthMm(q[1]); return a > 0 && b > 0 ? ok(b / a) : null; }   // 1 1/2" = 1'-0"
  const r = readNum(s.replace(/^1\s*:\s*/, ''));
  return r.ok ? ok(r.value) : null;
}
const ok = (n) => (n >= 0.5 && n <= 10000 ? Math.round(n * 100) / 100 : null);
const button = (text, onclick, o = {}) => el('button', { type: 'button', className: o.cls || 'btn-line btn-sm-dc', disabled: !!o.off, ...(o.id ? { dataset: { pack: o.id } } : {}), onclick }, text);

export function packTool(host) {
  const { ctx, kind, sheet, state, commit } = host;
  let which = 'views', drawn = '', dlg = null, bad = '';
  const dims = () => drawOptions(state(), ctx.settings).dims;

  // ---- a sheet's paper and scale ----
  const record = (s) => { const id = ownRecord(s).sheet; return recordsOf(state(), ctx.marks).sheetOpts.get(id) || null; };
  function put(s, label, change) {
    const was = record(s), { id, ...x } = was || {};
    commit(tr(label), (tx) => tx.setSheetRecord('sheetOpts', { ...x, ...ownRecord(s), ...change(x) }, id || null));
  }
  function setScale(s, v) {
    let n = v === '' ? null : Number(v);
    if (v === 'other') {
      const typed = window.prompt(tr('pack.scale.ask'), '1:' + (record(s)?.scale?.[which] || 10));
      if (typed === null) { drawn = ''; host.sync(); return; }
      n = scaleOf(typed);
      if (!n) { drawn = ''; bad = tr('pack.scale.bad', { text: typed.slice(0, 40) }); host.sync(); bad = ''; return; }
    }
    put(s, 'pack.undo.scale', (x) => { const scale = { ...x.scale }; if (n) scale[which] = n; else delete scale[which]; return { scale }; });
  }
  function panel(slot) {
    const s = sheet(), can = scalesOf(s);
    if (!s || (!can.length && !s.template)) { slot.hidden = true; return; }
    if (!can.includes(which)) which = can[0] || 'views';
    const full = kind === 'shop' ? 0 : crowd(s), rec = record(s), own = rec?.paper || '', n = rec?.scale?.[which] || '', miss = (s.scaleNotes || []).map((q) => (q.marks ? tr('pack.scale.miss-parts', { want: q.want, marks: q.marks.join(', ') }) : tr('pack.scale.miss', { what: tr('pack.scale.' + q.which), want: q.want, used: q.used }))).concat(full ? [tr('pack.crowd', { n: full })] : []), why = s.packWhy ? tr('pack.own', { number: s.packWhy.number, why: tr('pack.why.' + s.packWhy.why) }) : '';
    const now = JSON.stringify([s.id, which, own, n, miss, why, s.paper, bad]);
    if (now === drawn && !slot.hidden) return;   // the pointer moved: a list that is open stays open
    drawn = now; slot.hidden = false;
    const option = (v, text, cur) => el('option', { value: v, selected: v === cur }, text), id = 'dc-pack-' + kind + '-';
    const papers = [...new Set([...PAPER_KEYS, ...(own ? [own] : [])])];
    const paper = el('select', { id: id + 'paper', className: 'dc-select dc-paper-sel', title: tr('pack.paper.title'), dataset: { pack: 'paper' }, onchange: () => put(sheet(), 'pack.undo.paper', () => ({ paper: paper.value || undefined })) },
      option('', tr('pack.paper.project'), own), ...papers.map((k) => option(k, paperLabel(k), own)));
    const list = [...new Set([...LIST, ...(n ? [n] : [])])].sort((a, b) => a - b);
    const scale = el('select', { id: id + 'scale', className: 'dc-select dc-paper-sel', title: tr('pack.scale.title'), dataset: { pack: 'scale' }, onchange: () => setScale(sheet(), scale.value) },
      option('', tr('pack.scale.auto'), String(n)), ...list.map((v) => option(String(v), '1:' + v, String(n))), option('other', tr('pack.scale.other'), String(n)));
    const of = el('select', { id: id + 'which', className: 'dc-select dc-paper-sel', dataset: { pack: 'which' }, onchange: () => { which = of.value; host.sync(); } }, ...can.map((k) => option(k, tr('pack.scale.' + k) + (rec?.scale?.[k] ? ' 1:' + rec.scale[k] : ''), which)));
    const hid = (k, text) => el('label', { className: 'visually-hidden', for: id + k }, text);
    slot.replaceChildren(hid('paper', tr('pack.paper.label')), paper,
      ...(can.length > 1 ? [hid('which', tr('pack.scale.which')), of] : []), ...(can.length ? [hid('scale', tr('pack.scale.label')), scale] : []),
      ...(kind === 'shop' ? [button(tr('pack.open'), open, { id: 'open' })] : []),
      ...(miss.length || why || bad ? [el('span', { className: 'dc-note', role: 'status', dataset: { pack: 'note' } }, [bad, ...miss, why].filter(Boolean).join(' '))] : []));
  }

  // ---- small parts together ----
  let form = null, moved = false, timer = 0, body = null, status = null, was = null;
  const tell = (text) => { status.textContent = text; };
  function shell() {
    if (dlg) return;
    status = el('p', { className: 'dc-note', role: 'status', dataset: { pack: 'status' } });
    body = el('div', { className: 'dc-tb-body' });
    dlg = el('dialog', { className: 'dc-dialog dc-tb', 'aria-labelledby': 'dc-pack-h', dataset: { packWin: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-pack-h' }, tr('pack.win.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      body, status));
    dlg.addEventListener('close', () => { clearTimeout(timer); drawn = ''; host.sync(); (host.bar.querySelector('[data-pack="open"]') || was)?.focus?.(); });
    document.body.append(dlg);
  }
  function open() {
    shell(); was = document.activeElement; form = { ...packOf(state()) }; moved = false; tell(''); show();
    if (!dlg.open) dlg.showModal();
  }
  /** What is asked for, as state.sheetSetup.pack. */
  const planned = (mode) => { const st = { ...state(), sheetSetup: { ...state().sheetSetup, pack: form } }; return suggest(ctx.built, ctx.marks, { ...ctx.shopInfo(st), state: st }, { mode, moved }); };
  const later = () => { clearTimeout(timer); timer = setTimeout(count, 150); };
  let out = null, kept = null, buttons = null;
  /** What packing would do, and which parts keep their own sheet. */
  function count() {
    if (!dlg.open) return;
    const p = planned('again'), some = (n, k) => tr('pack.win.' + k, { n });
    out.textContent = form.kinds.length ? some(p.placed, 'parts') + ' ' + some(p.sheets.length, 'sheets') + (p.kept ? ' ' + some(p.kept, 'kept') : '') : tr('pack.win.nokind');
    buttons.again.disabled = !p.sheets.length && !p.drop.length;
    kept.replaceChildren(...(p.apart.length ? [el('summary', {}, some(p.apart.length, 'apart')), el('div', { className: 'dc-tb-items' }, ...p.apart.map((x) => el('div', { className: 'dc-tb-item' }, el('span', {}, x.mark), el('span', {}, withUnits(dims(), () => plateText(x.profile))), el('span', { className: 'dc-note' }, tr('pack.why.' + x.why)))))] : []));
    kept.hidden = !p.apart.length;
  }
  const looseOf = (w) => (w.loose ? ' ' + tr('pack.win.loose', { n: w.loose }) : '');
  function go(mode) {
    if (!form.kinds.length) { tell(tr('pack.win.nokind')); return; }
    const p = planned(mode), w = { state: state(), marks: ctx.marks, built: ctx.built };
    if (!p.sheets.length && !p.drop.length) { tell(tr('pack.win.nothing')); return; }
    if (!commit(tr(mode === 'add' ? 'pack.undo.add' : 'pack.undo.again'), (tx) => { tx.setSheetSetup({ pack: form }); write(tx, p, w); })) return;
    show(); tell(tr('pack.win.done', { parts: tr('pack.win.parts', { n: p.placed }), sheets: tr('pack.win.sheets', { n: p.sheets.length }) }) + looseOf(w)); turnTo(p.sheets[0]?.number);
  }
  /** Shows one sheet in the dialog behind. */
  function turnTo(number) {
    const sel = host.canvas.closest('dialog')?.querySelector('[data-shop-sheet]'), at = number && sel ? [...sel.options].find((o) => o.textContent.startsWith(number + ' — ')) : null;
    if (at) { sel.value = at.value; sel.dispatchEvent(new Event('change')); }
  }
  function show() {
    const row = (id, label, ...inputs) => { inputs[0].id = 'dc-pack-w-' + id; return el('div', { className: 'dc-tb-row' }, el('label', { for: inputs[0].id }, label), ...inputs); };
    const check = (id, label, on, set) => { const c = el('input', { type: 'checkbox', checked: on, dataset: { packSet: id }, onchange: () => { set(c.checked); later(); } }); return el('label', {}, c, ' ' + label); };
    const say = (v) => withUnits(dims(), () => lenText(v));
    const length = (i) => { const c = el('input', { type: 'text', className: 'dc-input dc-tb-num', value: say(form.maxSize[i]), 'aria-label': tr(i ? 'pack.win.width' : 'pack.win.length'), dataset: { packSet: 'size' + i }, onchange: () => { const r = readNum(c.value); if (r.ok && r.value >= 1 && r.value <= 1e5) { form.maxSize = form.maxSize.map((v, k) => (k === i ? r.value : v)); tell(''); later(); } else tell(tr('pack.win.badsize')); c.value = say(form.maxSize[i]); } }); return c; };
    const select = (id, options, cur, set) => { const c = el('select', { className: 'dc-select', dataset: { packSet: id }, onchange: () => { set(c.value); later(); } }, ...options.map(([v, text]) => el('option', { value: String(v), selected: String(v) === String(cur) }, text))); return c; };
    const cur = state(), recs = cur.partSheets || [];
    out = el('p', { role: 'status', dataset: { pack: 'count' } }); kept = el('details', { dataset: { pack: 'apart' } });
    buttons = { again: button(tr(recs.length ? 'pack.win.again' : 'pack.win.pack'), () => go('again'), { id: 'again', cls: 'btn-plot btn-sm-dc' }), add: button(tr('pack.win.add'), () => go('add'), { id: 'add', off: !recs.length }) };
    body.replaceChildren(
      el('p', { className: 'dc-note' }, tr('pack.win.intro')),
      el('div', { className: 'dc-tb-row', role: 'group', 'aria-label': tr('pack.win.kinds') }, el('span', {}, tr('pack.win.kinds')), ...['plate', 'angle', 'other'].map((k) => check('kind-' + k, tr('pack.kind.' + k), form.kinds.includes(k), (on) => { form.kinds = ['plate', 'angle', 'other'].filter((q) => (q === k ? on : form.kinds.includes(q))); }))),
      row('size', tr('pack.win.size'), length(0), el('span', { 'aria-hidden': 'true' }, '×'), length(1)),
      row('per', tr('pack.win.per'), select('per', [...new Set([2, 3, 4, 6, 8, 9, 12, 15, 16, 20, form.perSheet])].sort((a, b) => a - b).map((v) => [v, String(v)]), form.perSheet, (v) => { form.perSheet = Number(v); })),
      row('scale', tr('pack.win.scale'), select('scale', [...new Set([1, 2, 2.5, 5, 10, 15, 20, 25, form.minScale])].sort((a, b) => a - b).map((v) => [v, '1:' + v]), form.minScale, (v) => { form.minScale = Number(v); })),
      row('order', tr('pack.win.order'), select('order', ['mark', 'thickness', 'profile', 'size'].map((k) => [k, tr('pack.order.' + k)]), form.order, (v) => { form.order = v; })),
      el('div', { className: 'dc-tb-row' }, el('span', {}), check('group', tr('pack.win.group'), form.group, (on) => { form.group = on; })),
      el('div', { className: 'dc-tb-row' }, el('span', {}), check('same', tr('pack.win.same'), form.sameScale, (on) => { form.sameScale = on; })),
      el('div', { className: 'dc-tb-row' }, el('span', {}), check('moved', tr('pack.win.moved'), moved, (on) => { moved = on; })),
      out, kept, el('div', { className: 'dc-actions' }, buttons.again, buttons.add),
      ...(recs.length ? [el('h3', { className: 'dc-h' }, tr('pack.win.now')), el('div', { className: 'dc-tb-items', dataset: { pack: 'list' } }, ...recs.map((r) => {
        const log = sheetLog(cur.issues, 'parts:' + r.id), rev = log.length ? log[log.length - 1].rev : '', marks = marksOn(r, cur, ctx.marks).join(', ');
        return el('div', { className: 'dc-tb-item' }, el('span', {}, r.number + (rev ? ' ' + tr('issue.tag.rev', { rev }) : '')), el('span', { className: 'dc-note' }, marks || tr('pack.win.empty')),
          el('span', {}, button(tr('pack.win.show'), () => { dlg.close(); turnTo(r.number); }, { off: !marks }), ' ', button(tr('pack.win.apart-b'), () => {
            if (rev && !window.confirm(tr('pack.win.apart-ask', { number: r.number, rev }))) return;
            let gone = 0;
            const w = { state: state(), marks: ctx.marks, built: ctx.built };
            if (commit(tr('pack.undo.apart'), (tx) => { gone = takeApart(tx, r.id, w); })) { show(); tell(tr('pack.win.apart-done', { number: r.number }) + (gone ? ' ' + tr('pack.win.apart-gone', { n: gone }) : '') + looseOf(w)); }
          })));
      }))] : []));
    out.textContent = tr('pack.win.count'); buttons.again.disabled = true; later();
  }
  return { id: 'pack', panel, changed() { drawn = ''; } };
}
