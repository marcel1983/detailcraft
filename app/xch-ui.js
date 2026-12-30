/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xch-ui.js — the window that sends steel to another program: solids (step-write.js), a neutral detailing file (sdnf.js) or a structural frame file (cis2-write.js). It says what goes, what
 * stays out and under which name each section is written, and afterwards what was written. Reading one is in xch-in-ui.js.
 *   mountXchOut(ctx) → { open(format) }         ctx: { ST, root, print, restoreFocus, download, safeName, selected() }
 *   xchDialog(ctx, { title, body, foot, close }) → the dialog element             readMap(key) / writeMap(key, map): section names remembered in this browser
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { partsOf } from './bcf-from.js';
import { outItems, handed } from './xch-out.js';
import { stepSteps } from './step-write.js';
import { writeSdnf } from './sdnf.js';
import { writeCis2 } from './cis2-write.js';

export const OUT_NAMES = 'cadcraft-detailcraft-xch-out', IN_NAMES = 'cadcraft-detailcraft-xch-in';
export function readMap(key) { try { const j = JSON.parse(globalThis.localStorage.getItem(key) || '{}'); return Object.fromEntries(Object.entries(j && typeof j === 'object' && !Array.isArray(j) ? j : {}).filter(([k, v]) => k && typeof v === 'string' && v && v.length <= 80).slice(0, 2000)); } catch { return {}; } }
export function writeMap(key, map) { try { globalThis.localStorage.setItem(key, JSON.stringify(Object.fromEntries(Object.entries(map).slice(-2000)))); } catch { /* for this time */ } }

let serial = 0;
export function xchDialog(ctx, { title, body, foot, wide = true, close = tr('app.ask.cancel'), closed }) {
  const h = 'dc-xch-h' + (++serial), dlg = el('dialog', { className: 'dc-dialog' + (wide ? ' dc-xch-dlg' : ' dc-report-dlg'), 'aria-labelledby': h, dataset: { xch: '' } }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: h }, title)), el('div', { className: 'dc-report-body dlg-body-cc' }, ...body.filter(Boolean)),
    el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: (foot.length ? 'btn-line' : 'btn-plot') + ' btn-sm-dc', dataset: { xchClose: '' }, onclick: () => dlg.close() }, close), ...foot));
  ctx.ST.lastFocus = document.activeElement; dlg.addEventListener('close', () => { closed?.(); dlg.remove(); ctx.restoreFocus(); }); ctx.root.append(dlg); dlg.showModal(); return dlg;
}
export const xchRow = (label, input, note) => { input.id ||= 'dc-xch-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: input.id }, label), el('div', {}, input, note ? el('span', { className: 'dc-note' }, note) : null)); };
export const some = (list, n = 12) => { const c = new Map(); for (const m of list) c.set(m, (c.get(m) || 0) + 1); const l = [...c].map(([m, k]) => m + (k > 1 ? ' ×' + k : '')); return l.slice(0, n).join(', ') + (l.length > n ? ', …' : ''); };

export function mountXchOut(ctx) {
  const { ST, print } = ctx, LEFT = ['rolled', 'bent', 'cuts', 'access', 'bevel', 'camber', 'sheets', 'studs', 'joists'], EXT = { step: '.stp', sdnf: '.sdn', cis2: '.stp' };
  let last = 'step', busy = false;

  function open(format = last) {
    if (!ST.built.parts.length) { print(tr('app.export.nothing')); return; }
    if (busy) { print(tr('xch.out.busy')); return; }
    const picked = partsOf(ST.built, ctx.selected()), phases = ST.model.state.phases, names = readMap(OUT_NAMES);
    const sel = (opts, now, key, change) => el('select', { className: 'dc-select', dataset: { xchOut: key }, onchange: change }, ...opts.map(([v, l]) => el('option', { value: v, selected: v === now }, l)));
    const kind = sel(['step', 'sdnf', 'cis2'].map((k) => [k, tr('xch.fmt.' + k)]), format, 'format', () => say()), scope = sel([['all', tr('xch.scope.all', { n: ST.built.parts.length })], ...(picked.size ? [['picked', tr('xch.scope.picked', { n: picked.size })]] : []), ...(phases.length > 1 ? phases.map((p) => ['p' + p.n, tr('xch.scope.phase', { name: p.name || tr('phase.default', { n: p.n }) })]) : [])], picked.size ? 'picked' : 'all', 'scope', () => say());
    const bolts = el('input', { type: 'checkbox', checked: true, id: 'dc-xch-bolts', dataset: { xchOut: 'bolts' } }), sheets = el('input', { type: 'checkbox', checked: true, id: 'dc-xch-sheets', dataset: { xchOut: 'sheets' }, onchange: () => say() });
    const info = el('div', { dataset: { xchSays: '' } }), tick = (i, key) => el('p', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, tr(key))), boltRow = tick(bolts, 'xch.out.bolts'), sheetRow = tick(sheets, 'xch.out.sheets');
    const idsNow = () => { const s = scope.value; return s === 'all' ? null : s === 'picked' ? picked : new Set(ST.built.parts.filter((p) => String(p.phase || 1) === s.slice(1)).map((p) => p.id)); };
    let got = null;
    const list = (...rows) => el('ul', { className: 'dc-bg-notes' }, ...rows.filter(Boolean).map((r) => el('li', {}, r)));
    function say() {
      const k = kind.value, ids = idsNow(); boltRow.hidden = k !== 'step'; sheetRow.hidden = k === 'step'; got = null;
      if (k === 'step') {
        const n = ids ? ids.size : ST.built.parts.length; go.disabled = !n;
        info.replaceChildren(el('h3', {}, tr('xch.goes')), list(tr('xch.step.goes', { n }), tr('xch.step.goes2')), el('h3', {}, tr('xch.stays')), list(tr('xch.step.stays'), ST.built.parts.some((p) => p.camber && (!ids || ids.has(p.id))) ? tr('xch.left.camber.step') : null)); return;
      }
      got = outItems(ST.built, ST.marks, { ids, sheets: sheets.checked }); const M = got.items.filter((i) => i.kind === 'member'), P = got.items.length - M.length, by = new Map(); go.disabled = !got.items.length;
      for (const m of M) { const r = by.get(m.section) || { n: 0, handed: handed(m.part.profile) }; r.n++; by.set(m.section, r); }
      const holesIn = M.reduce((n, m) => n + m.holes.length, 0), lefts = LEFT.filter((q) => got.left[q].length).map((q) => tr('xch.left.' + q, { n: got.left[q].length, list: some(got.left[q]) }));
      const input = (name) => { const i = el('input', { type: 'text', className: 'dc-input', maxLength: 32, value: names[name] || name, 'aria-label': tr('xch.out.as.for', { name }), dataset: { xchName: name }, onchange: () => { const v = i.value.trim(); if (!v || v === name) { delete names[name]; i.value = name; } else names[name] = v; clash(); } }); return i; };
      const twice = el('p', { className: 'dc-warn', hidden: true }), clash = () => { const seen = new Map(), bad = []; for (const n of by.keys()) { const w = (names[n] || n).toUpperCase(); if (seen.has(w)) bad.push(seen.get(w) + ' = ' + n); else seen.set(w, n); } twice.hidden = !bad.length; twice.textContent = bad.length ? tr('xch.out.same', { list: bad.join('; ') }) : ''; }; clash();
      info.replaceChildren(...[el('h3', {}, tr('xch.goes')), list(tr('xch.out.members', { n: M.length }), tr('xch.out.plates', { n: P }), tr('xch.' + k + '.goes')), el('h3', {}, tr('xch.stays')), list(tr('xch.' + k + '.stays'), k === 'sdnf' && holesIn ? tr('xch.left.holes', { n: holesIn }) : null, ...lefts),
        [...by.values()].some((r) => r.handed) ? el('p', { className: 'dc-warn' }, tr('xch.handed')) : null,
        by.size ? el('details', { open: by.size <= 8, dataset: { xchNames: '' } }, el('summary', {}, tr('xch.out.names')), el('p', { className: 'dc-note' }, tr('xch.out.names.lead')), el('div', { className: 'dc-bcf-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, tr('xch.col.here')), el('th', { scope: 'col', className: 'n' }, tr('xch.col.n')), el('th', { scope: 'col' }, tr('xch.col.as')))), el('tbody', {}, ...[...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([name, r]) => el('tr', {}, el('td', {}, name), el('td', { className: 'n' }, String(r.n)), el('td', {}, input(name))))))), twice) : null].filter(Boolean));
    }
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { xchOut: 'go' }, onclick: () => { const k = kind.value, ids = idsNow(), withBolts = bolts.checked, s = scope.value; document.activeElement?.blur?.(); last = k; writeMap(OUT_NAMES, names); dlg.close(); void (k === 'step' ? sendStep(ids, withBolts, s) : sendList(k, got, names)); } }, tr('xch.out.go'));
    const dlg = xchDialog(ctx, { title: tr('xch.out.title'), body: [el('div', { className: 'dc-bg-form' }, xchRow(tr('xch.out.format'), kind), xchRow(tr('xch.out.scope'), scope)), boltRow, sheetRow, info, el('p', { className: 'dc-note' }, tr('xch.try'))], foot: [go] }); say(); kind.focus();
  }

  const report = (title, rows) => xchDialog(ctx, { title, body: [el('ul', { className: 'dc-bg-notes', dataset: { xchReport: '' } }, ...rows.filter(Boolean).map((r) => el('li', {}, r))), el('p', {}, tr('xch.try'))], foot: [], wide: false, close: tr('app.ok') });
  const marksOf = (ids) => some(ids.map((id) => ST.marks.partMark.get(id) || id));

  async function sendStep(ids, withBolts, scope) {
    busy = true; let r;
    const refs = new Set(ctx.selected().map((q) => q.kind + q.id)), hasAll = (c) => { const m = ST.built.parts.filter((p) => p.conn === c); return m.length > 0 && m.every((p) => ids.has(p.id)); };
    const bolts = !withBolts ? false : !ids ? true : new Set(ST.built.bolts.filter((b) => (scope[0] === 'p' && scope !== 'picked' ? 'p' + (b.phase || 1) === scope : b.conn ? hasAll(b.conn) || refs.has('conn' + b.conn) : b.stair ? refs.has('stair' + b.stair) : false)));
    try {
      const work = stepSteps(ST.built, ST.marks, { ids, bolts, name: ST.model.state.name || 'model' }), version = ST.model.version; let t0 = performance.now(), q;
      while (!(q = work.next()).done) if (performance.now() - t0 > 60) { print(tr('xch.step.working', { done: q.value.done, of: q.value.of })); await new Promise((done) => setTimeout(done)); t0 = performance.now(); if (ST.model.version !== version) { print(tr('xch.out.changed')); return; } }
      r = q.value;
    } catch (e) { print(tr('xch.out.failed', { why: String(e.message || e) })); return; } finally { busy = false; }
    if (!r.data) { print(tr('xch.step.none')); return; }
    const file = ctx.safeName() + '.stp', R = r.report; if (!(await ctx.download(file, new Blob([r.data], { type: 'application/step' })))) return;
    print(tr('xch.step.done', { file, n: R.parts }));
    report(file, [tr('xch.step.rep', { n: R.parts, asm: R.assemblies, shapes: R.shapes }), R.bolts ? tr('xch.step.rep.bolts', { n: R.bolts }) : null, R.studs ? tr('xch.step.rep.studs', { n: R.studs }) : null, R.flat.length ? tr('xch.step.rep.flat', { n: R.flat.length, list: marksOf(R.flat) }) : null, R.failed.length ? tr('xch.step.rep.failed', { n: R.failed.length, list: marksOf(R.failed) }) : null, R.rolled.length ? tr('xch.step.rep.rolled', { n: R.rolled.length }) : null, ...['edge', 'camber', 'formed'].filter((k) => R.notes.has(k)).map((k) => tr('xch.step.note.' + k)), tr('xch.step.stays')]);
  }
  async function sendList(k, got, names) {
    const name = ST.model.state.name || 'model', as = (s) => (Object.hasOwn(names, s) ? names[s] : s), file = ctx.safeName() + (k === 'cis2' ? ' (CIS2)' : '') + EXT[k]; let data, R;   // i18n-ignore: a file name
    try { if (k === 'sdnf') { const w = writeSdnf(got.items, { name, names: as }); data = w.text; R = w.report; } else { const w = writeCis2(got.items, ST.built, { name, names: as }); data = w.data; R = w.report; } } catch (e) { print(tr('xch.out.failed', { why: String(e.message || e) })); return; }
    if (!(await ctx.download(file, new Blob([data], { type: 'text/plain' })))) return;
    print(tr('xch.out.done', { file, members: R.members, plates: R.plates }));
    report(file, [tr('xch.out.members', { n: R.members }), tr('xch.out.plates', { n: R.plates }), tr('xch.out.holes', { n: R.holes + (R.slots || 0) }), k === 'cis2' ? tr('xch.cis2.rep', { asm: R.assemblies, bolts: R.bolts, welds: R.welds }) : null, k === 'cis2' && R.weldsLeft ? tr('xch.cis2.rep.welds', { n: R.weldsLeft }) : null, k === 'sdnf' && R.holesLeft ? tr('xch.left.holes', { n: R.holesLeft }) : null, R.straightened ? tr('xch.out.straight', { n: R.straightened }) : null, R.trimmed ? tr('xch.out.trimmed', { n: R.trimmed }) : null, ...LEFT.filter((q) => got.left[q].length).map((q) => tr('xch.left.' + q, { n: got.left[q].length, list: some(got.left[q]) }))]);
  }
  return { open };
}
