/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-ui.js — the Plate nesting tab: the plates of the job, a phase, a lot or a selection laid on the shop's sheets, what comes out of it, and what is not right any more. One sheet is pnest-view.js, the
 * stock pnest-stock-ui.js, the engine pnest-job.js and pnest-run.js (in a worker, pnest-load.js).
 *   mountNesting(ctx) → { panel(), problems(), opened(), show(view) }        ctx: what prod-ui.js got, and kit: its `h` (btn, field, input, select, check, table, dialog, now, find, picked, len, kg, dims, who)
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { localDay } from './numtext.js';
import { headText } from './dim-style.js';
import { toPdf } from './pdf.js';
import { zip } from './zip.js';
import { sectionsCsv } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { numbered } from './lists-xlsx.js';
import { distinctNames } from './file-names.js';
import { XLSX } from './lots-ui.js';
import { lotName } from './prod-lots.js';
import { entryOf } from './prod-state.js';
import { SET, TURNS } from './pnest-rec.js';
import { partsFor, allParts, chosen, jobFor, nestFrom, numbers, wrongIn, looseOf, clashesOn, HARD } from './pnest-job.js';
import { newNestId, newName, putNest, dropNest, renameNest, cutSheet, uncutSheet, readyBy } from './pnest-state.js';
import { sheetName, sizeOf, steelOf, sheetsTable, weightTable, buyTable, outTable, allTables, splicedIn, formedSay, pc, mm } from './pnest-list.js';
import { sheetDxf } from './pnest-dxf.js';
import { nestSheets } from './pnest-sheet.js';
import { runNest } from './pnest-load.js';
import { mountSheetView } from './pnest-view.js';
import { mountStock } from './pnest-stock-ui.js';

const safe = (s) => String(s).replace(/[^\p{L}\p{N}.+-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export function mountNesting(ctx) {
  const { ST, print, kit } = ctx, S = () => ST.model.state, C = () => ({ state: S(), built: ST.built, marks: ST.marks }), again = () => { if (ST.reportTab === 'pnest') ctx.renderReport(); }; let view = 'nests', open = '', sheet = '', form = null, run = null, size = { L: '', W: '' };
  const { btn, field, input, select, check, table, dialog } = kit, nests = () => S().plateNests || [], nestNow = () => nests().find((n) => n.id === open) || nests().at(-1) || null, plain = (v) => Number(String(v).trim().replace(',', '.'));
  const h = { ...ctx, ...kit, again, name: (n, s) => sheetName(n, n.sheets.indexOf(s)), open: (id) => { sheet = id; again(); }, groups: () => partsFor(C(), { from: { k: 'all' } }).groups }, one = mountSheetView(h), stock = mountStock(h);
  /** The flat parts of pieces that Production says are cut already. */
  const already = () => { const n = kit.now(), out = new Set(); for (const p of n.pieces) if (entryOf(n.prog, p.id).st.has('cut')) for (const id of p.parts) out.add(id); return out; };

  // ---- a new one, or the rest again ----
  function start(nest = null) {
    const last = nests().at(-1); form = nest ? { id: nest.id, name: nest.name, from: nest.from, set: structuredClone(nest.set), not: new Set(nest.not || []), along: new Set(nest.shapes.filter((s) => s.along && !s.b).map((s) => s.m)) } : { id: '', name: newName(S()), from: { k: 'all' }, set: { ...structuredClone(last?.set || SET) }, not: new Set(), along: new Set() }; again(); queueMicrotask(() => ctx.root.querySelector('[data-pn-form] input')?.focus());
  }
  function scope() {
    const v = form.from.k === 'phase' ? 'phase:' + form.from.v : form.from.k === 'lot' ? 'lot:' + form.from.v : form.from.k, phases = [...new Set(kit.now().pieces.map((p) => p.phase))].sort((a, b) => a - b), picked = kit.picked();
    return select([['all', tr('pnest.from.all')], ...(phases.length > 1 || form.from.k === 'phase' ? phases.map((p) => ['phase:' + p, tr('pnest.from.phase', { n: p })]) : []), ...(S().lots || []).map((l) => ['lot:' + l.id, lotName(l.name)]), ['ids', tr('pnest.from.ids', { n: form.from.k === 'ids' ? form.from.v.length : picked.length })]], v, (q) => { const [k, w] = q.split(':'); form.from = k === 'phase' ? { k, v: Number(w) } : k === 'lot' ? { k, v: w } : k === 'ids' ? { k, v: kit.picked().map((p) => p.id) } : { k: 'all' }; again(); }, { data: { pnFrom: '' } });
  }
  const num = (key, lo, hi, o = {}) => field(tr('pnest.set.' + key), input(form.set[key], (raw) => { const v = plain(raw); if (raw === '' || !(v >= lo && v <= hi)) print(tr('pnest.err.range', { what: tr('pnest.set.' + key), lo, hi })); else form.set[key] = v; again(); }, { size: 5, data: { pnSet: key }, ...o }));
  function formPanel() {
    const s = form.set, P = partsFor(C(), { from: form.from, not: [...form.not], but: form.id || null, already: already() }), miss = stock.missing().filter((g) => P.groups.some((q) => q.t === g.t && q.mat === g.mat)), n = P.groups.reduce((q, g) => q + g.kinds.reduce((m, k) => m + (k.off ? 0 : k.ids.length), 0), 0), min = (i) => input(s.min[i], (raw) => { const v = plain(raw); if (v >= 50 && v <= 30000) s.min[i] = v; else print(tr('pnest.err.range', { what: tr('pnest.set.min'), lo: 50, hi: 30000 })); again(); }, { size: 5, label: tr('pnest.set.min' + i), data: { pnMin: String(i) } });
    const busy = !!run, kinds = P.groups.flatMap((g) => g.kinds.map((k) => ({ g, k })));
    return [el('fieldset', { className: 'dc-prod-form', dataset: { pnForm: '' }, disabled: busy }, el('legend', {}, form.id ? tr('pnest.again.title', { name: form.name }) : tr('pnest.new')), ...(form.id ? [el('p', { className: 'dc-note' }, tr('pnest.again.text'))] : [field(tr('pnest.f.name'), input(form.name, (v) => { form.name = v; }, { size: 10, max: 60, data: { pnName: '' } }))]), field(tr('pnest.f.from'), scope()),
      num('kerf', 0, 30), num('web', 0, 200), num('edge', 0, 200), field(tr('pnest.set.turn'), select(TURNS.map((k) => [k, tr('pnest.turn.' + k)]), s.turn, (v) => { s.turn = v; }, { data: { pnTurns: '' } })), field(tr('pnest.set.effort'), select([1, 2, 3].map((k) => [k, tr('pnest.effort.' + k)]), s.effort, (v) => { s.effort = Number(v); }, { data: { pnEffort: '' } })), num('seconds', 5, 900),
      check(tr('pnest.set.holes'), s.holes, (v) => { s.holes = v; }, { data: { pnSet: 'holes' } }), check(tr('pnest.set.roll'), s.roll, (v) => { s.roll = v; }, { data: { pnSet: 'roll' } }), check(tr('pnest.set.splice'), s.splice, (v) => { s.splice = v; }, { data: { pnSet: 'splice' } }),
      el('details', { className: 'dc-prod-more', open: !!form.more, ontoggle: (e) => { form && (form.more = e.target.open); } }, el('summary', {}, tr('pnest.more')), el('div', { className: 'dc-prod-form' }, field(tr('pnest.set.min'), el('span', {}, min(0), ' x ', min(1))), field(tr('pnest.set.steps'), select([1, 2, 3, 4].map((k) => [k, String(k)]), s.steps, (v) => { s.steps = Number(v); }, { data: { pnSteps: '' } })), num('lead', 0, 50), num('drill', 0, 100), num('text', 0, 50)))),
      el('p', { className: 'dc-prod-facts', dataset: { pnCount: '' } }, tr('pnest.count', { n, groups: P.groups.length }) + (P.elsewhere ? ' ' + tr('pnest.elsewhere', { n: P.elsewhere }) : '') + (P.made ? ' ' + tr('pnest.made', { n: P.made }) : '')), ...P.skip.map((q) => el('p', { className: 'is-hard' }, tr('pnest.skip.' + q.why, { m: q.m, n: q.ids.length }))),
      ...(miss.length ? [el('div', { className: 'dc-prod-form', dataset: { pnMissing: '' } }, el('p', { className: 'is-hard dc-prod-more' }, tr('pnest.stock.missing', { list: miss.map(steelOf).join('; ') })), field(tr('pnest.col.l'), input(size.L, (v) => { size.L = v; }, { size: 6, hint: '2440', data: { pnAddL: '' } })), field(tr('pnest.col.w'), input(size.W, (v) => { size.W = v; }, { size: 6, hint: '1220', data: { pnAddW: '' } })), btn(tr('pnest.stock.add-all', { n: miss.length }), () => { const L = plain(size.L), W = plain(size.W); if (!(L >= 50 && L <= 20000 && W >= 50 && W <= 20000)) { print(tr('pnest.stock.err.row')); return; } stock.addFor(miss, { L, W }); print(tr('pnest.stock.added', { n: miss.length })); }, { data: { pnAddAll: '' } }))] : []),
      el('div', { className: 'dc-prod-form' }, btn(tr('pnest.go'), go, { main: true, off: busy || !n && !form.id, data: { pnGo: '' } }), btn(tr('app.ask.cancel'), () => { if (run) run.cancel(); else { form = null; again(); } }, { data: { pnCancel: '' } }), el('span', { className: 'dc-note', role: 'status', dataset: { pnProgress: '' } }, busy ? tr('pnest.running', { p: 0, n: '–' }) : '')),
      ...(kinds.length ? [el('details', { className: 'dc-prod-more', open: !!form.list, ontoggle: (e) => { form && (form.list = e.target.open); } }, el('summary', {}, tr('pnest.parts')), table([tr('pnest.col.in'), tr('pnest.col.mark'), { n: tr('pnest.col.qty') }, { n: tr('pnest.col.t') }, tr('pnest.col.mat'), { n: tr('pnest.col.l') }, { n: tr('pnest.col.w') }, tr('pnest.col.roll')], kinds.map(({ g, k }) => el('tr', { className: k.off ? 'is-off' : '' }, el('td', {}, input(!k.off, (v) => { if (v) form.not.delete(k.m); else form.not.add(k.m); again(); }, { type: 'checkbox', off: busy, label: tr('pnest.in', { m: k.m }), data: { pnIn: k.m } })), el('td', {}, btn(k.m, () => kit.find(k.ids.map((id) => ({ id }))), { link: true })), el('td', { className: 'n' }, String(k.ids.length)), el('td', { className: 'n' }, mm(g.t)), el('td', {}, k.mat), el('td', { className: 'n' }, mm(k.L)), el('td', { className: 'n' }, mm(k.W)), el('td', {}, k.shape.b ? tr(form.set.roll ? 'pnest.roll.bent' : 'pnest.roll.off') : input(form.along.has(k.m), (v) => { if (v) form.along.add(k.m); else form.along.delete(k.m); }, { type: 'checkbox', off: busy, label: tr('pnest.roll.for', { m: k.m }), data: { pnAlong: k.m } })))), { data: { pnKinds: '' } }))] : [])];
  }
  async function go() {
    if (run) return; const f = form, keep = f.id ? nests().find((n) => n.id === f.id) : null, before = S().plateNests, model = ST.model, uid = S().uid; let J;
    try { J = jobFor(C(), { from: f.from, not: [...f.not], set: f.set, stock: stock.get().list, keep, along: [...f.along], already: already() }); } catch (e) { print(e.message); return; } if (!J.job.groups.length && !keep) { print(tr('pnest.none')); return; }
    run = runNest(J.job, (p) => { const q = ctx.root.querySelector('[data-pn-progress]'); if (q) q.textContent = tr('pnest.running', { p: Math.round(p.part * 100), n: p.sheets ?? '–' }); }); again();
    try {
      const r = await run.done; run = null; if (!r) { print(tr('pnest.cancelled')); again(); return; } if (ST.model !== model || S().uid !== uid || S().plateNests !== before) { print(tr('pnest.err.changed')); again(); return; }
      const c = { state: S(), built: ST.built, marks: ST.marks }; let made = null; const ok = ctx.edit(tr('pnest.undo.lay', { name: f.name }), (tx) => { made = putNest(tx, nestFrom(c, J, r, { id: f.id || newNestId(tx), name: f.name, date: localDay() })); return true; }); if (!ok || !made) { again(); return; }
      open = made.id; sheet = made.sheets[0]?.id || ''; form = null; one.forget(); const N = numbers(made).all; print([tr('pnest.done', { n: N.pieces, sheets: N.sheets, p: pc(N.use) }), r.slow && tr('pnest.slow'), r.here && tr('pnest.here'), J.freed && tr('pnest.freed', { n: J.freed }), made.out.length && tr('pnest.left', { n: made.out.reduce((q, o) => q + o.ids.length, 0) })].filter(Boolean).join(' '));
    } catch (e) { run = null; print(tr('pnest.failed', { error: e.message || String(e) })); } again();
  }

  // ---- out ----
  /** A sheet that has pieces over each other is never sent out; one with too little room only after a yes. */
  async function fine(nest, list, stop) {
    const bad = list.filter((s) => clashesOn(nest, s).some((f) => HARD.includes(f.k))), near = list.filter((s) => clashesOn(nest, s).length && !bad.includes(s)), old = wrongIn(C(), nest).by, stale = list.filter((s) => old.has(s.id)), names = (l) => l.map((s) => h.name(nest, s)).join(', ');
    if (bad.length && stop) { print(tr('pnest.err.over', { list: names(bad) })); return false; } const say = [near.length && tr('pnest.ask.near', { list: names(near) }), stale.length && tr('pnest.ask.old', { list: names(stale) }), bad.length && tr('pnest.ask.over', { list: names(bad) })].filter(Boolean); if (!say.length) return true;
    return await ctx.ask({ title: tr('pnest.ask'), text: say.join(' '), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('pnest.ask.yes'), 'btn-plot']] }) === 'yes';
  }
  async function dxf(nest, list) {
    if (!list.length || !await fine(nest, list, true)) return; const files = list.map((s) => ({ name: safe([h.name(nest, s), 't' + mm(s.t), s.mat].filter(Boolean).join(' ')) + '.dxf', data: sheetDxf(nest, s, [h.name(nest, s), steelOf(s), sizeOf(s), S().name].join(' - ')).data })), F = distinctNames(files).files;
    if (F.length === 1 ? await ctx.download(F[0].name, F[0].data, 'application/dxf') : await ctx.download(ctx.safeName() + ' ' + nest.name + ' DXF.zip', new Blob([zip(F)], { type: 'application/zip' }))) print(tr('pnest.dxf.done', { n: F.length }));
  }
  async function pdf(nest) {
    if (!await fine(nest, nest.sheets, false)) return; try { const P = kit.dims(() => nestSheets(C(), nest, ctx.sheetInfo())), { bytes, missing } = await toPdf(P, { title: ctx.safeName() + ' ' + nest.name }); if (await ctx.download(ctx.safeName() + ' ' + nest.name + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(tr('pnest.pdf.done', { n: P.length }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '')); } catch (e) { print(tr('prod.failed', { error: String(e.message || e) })); }
  }
  async function lists(nest, kind) {
    if (!await fine(nest, nest.sheets, false)) return; const T = kit.dims(() => allTables(C(), nest).map(([a, rows, ...r]) => [a, rows.map((q, i) => (i ? q : q.map((x) => headText(x)))), ...r])), stem = ctx.safeName() + ' ' + nest.name;
    if (kind === 'csv' ? await ctx.download(stem + '.csv', '\ufeff' + sectionsCsv(T.map(([a, rows]) => [a, rows])), 'text/csv') : await ctx.download(stem + '.xlsx', new Blob([writeXlsx(T.map(([, rows, numeric, name]) => ({ name, rows: numbered(rows, numeric) })))], { type: XLSX }))) print(tr('pnest.list.done'));
  }
  function cut(nest, s) {
    if (clashesOn(nest, s).some((f) => HARD.includes(f.k))) { print(tr('pnest.err.over', { list: h.name(nest, s) })); return; }
    const R = readyBy(S(), kit.now(), nest, s), old = wrongIn(C(), nest).by.has(s.id), some = (l) => { const by = new Map(); for (const p of l) by.set(p.pos, (by.get(p.pos) || 0) + 1); return [...by].slice(0, 12).map(([m, n]) => m + (n > 1 ? ' × ' + n : '')).join(', ') + (by.size > 12 ? ' …' : ''); }, v = { d: localDay(), by: kit.who(), note: '', also: false };
    dialog(tr('pnest.cut.title', { name: h.name(nest, s) }), [...(old ? [el('p', { className: 'is-hard' }, tr('pnest.sheet.old'))] : []), el('div', { className: 'dc-prod-form' }, field(tr('prod.col.date'), input(v.d, (q) => { v.d = q; }, { type: 'date', data: { pnCut: 'd' } })), field(tr('prod.col.by'), input(v.by, (q) => { v.by = q; }, { size: 14, max: 100, data: { pnCut: 'by' } })), field(tr('prod.col.note'), input('', (q) => { v.note = q; }, { size: 20, max: 200, data: { pnCut: 'note' } }))),
      el('p', {}, R.all.length ? tr('pnest.cut.all', { n: R.all.length, list: some(R.all) }) : tr('pnest.cut.all.none')), ...(R.wait.length ? [el('p', {}, tr('pnest.cut.wait', { list: some(R.wait) }))] : []), ...(R.mixed.length ? [el('p', {}, tr('pnest.cut.mixed', { list: some(R.mixed) })), check(tr('pnest.cut.also'), false, (q) => { v.also = q; }, { data: { pnCut: 'also' } })] : []), el('p', { className: 'dc-note' }, tr('pnest.cut.text'))], tr('pnest.cut.do'), () => {
      let r = null; try { if (!ctx.edit(tr('pnest.undo.cut', { name: h.name(nest, s) }), (tx) => { r = cutSheet(tx, kit.now(), nest.id, s.id, v, { also: v.also }); return true; })) return tr('pnest.err.gone'); } catch (e) { return e.message; } print(tr('pnest.cut.said', { name: h.name(nest, s), n: r.done }) + ' ' + stock.settle()); again(); return '';
    });
  }
  function uncut(nest, s) { let n = 0; if (ctx.edit(tr('pnest.undo.uncut', { name: h.name(nest, s) }), (tx) => { n = uncutSheet(tx, kit.now(), nest.id, s.id, { d: localDay(), by: kit.who() }); return true; })) print(tr('pnest.uncut.said', { name: h.name(nest, s), n }) + ' ' + stock.settle()); again(); }
  async function drop(nest) { if (await ctx.ask({ title: tr('pnest.drop'), text: tr('pnest.drop.text', { name: nest.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('pnest.drop'), 'btn-plot']] }) !== 'yes') return; if (ctx.edit(tr('pnest.undo.drop', { name: nest.name }), (tx) => { dropNest(tx, nest.id); return true; })) { open = ''; sheet = ''; } again(); }
  function rename(nest) { let v = nest.name; dialog(tr('pnest.rename'), [field(tr('pnest.f.name'), input(v, (q) => { v = q; }, { max: 60, data: { pnRename: '' } }))], tr('pnest.stock.save'), () => { let why = ''; const ok = ctx.edit(tr('pnest.undo.name'), (tx) => { try { renameNest(tx, nest.id, v); return true; } catch (e) { why = e.message; throw e; } }); again(); return ok ? '' : why || tr('pnest.err.gone'); }); }

  // ---- what is shown ----
  const tab = (T, data = {}, on = null) => table(T.rows[0].map((q, k) => (T.numeric.includes(k) ? { n: headText(q) } : headText(q))), T.rows.slice(1).map((r, i) => el('tr', { className: on?.(i) || '' }, ...r.map((v, k) => el('td', { className: T.numeric.includes(k) ? 'n' : 'wrap' }, v instanceof Node ? v : String(v))))), { data });
  function nestPanel(nest) {
    const c = C(), N = numbers(nest).all, old = wrongIn(c, nest), loose = looseOf(c, nests(), chosen(c, nest.from)), s = nest.sheets.find((q) => q.id === sheet) || nest.sheets[0] || null, i = nest.sheets.indexOf(s), out = [], B = kit.dims(() => buyTable(nest)), O = kit.dims(() => outTable(nest)), T = kit.dims(() => sheetsTable(nest)); sheet = s?.id || '';
    out.push(el('p', { className: 'dc-prod-facts', dataset: { pnFacts: '' } }, tr('pnest.facts', { sheets: N.sheets, buy: N.buy, n: N.pieces, p: pc(N.use), kg: kit.kg(N.partKg, 1), all: kit.kg(N.sheetKg, 1) })));
    if (old.n) out.push(el('p', { className: 'is-hard', role: 'status', dataset: { pnOld: '' } }, tr('pnest.old', { n: old.by.size, list: nest.sheets.map((q, k) => (old.by.has(q.id) ? sheetName(nest, k) : '')).filter(Boolean).join(', ') }))); if (loose.length) out.push(el('p', { className: 'is-hard', dataset: { pnLoose: '' } }, tr('pnest.loose', { n: loose.reduce((q, k) => q + k.ids.length, 0), list: loose.slice(0, 8).map((k) => k.m).join(', ') + (loose.length > 8 ? ' …' : '') })));
    out.push(el('div', { className: 'dc-prod-form' }, btn(tr('pnest.again') + '…', () => start(nest), { main: !!(old.n || loose.length || nest.out.length), data: { pnAgain: '' } }), btn(tr('pnest.pdf'), () => pdf(nest), { off: !s, data: { pnPdf: '' } }), btn(tr('pnest.dxf.all'), () => dxf(nest, nest.sheets), { off: !s, data: { pnDxfAll: '' } }), btn(tr('pnest.xlsx'), () => lists(nest, 'xlsx'), { data: { pnXlsx: '' } }), btn(tr('pnest.csv'), () => lists(nest, 'csv'), { data: { pnCsv: '' } }), btn(tr('pnest.rename') + '…', () => rename(nest), { data: { pnRenameGo: '' } }), btn(tr('pnest.drop') + '…', () => drop(nest), { data: { pnDrop: '' } })), el('p', { className: 'dc-note' }, tr('pnest.dxf.note')));
    const bits = splicedIn(nest); if (bits.length) out.push(el('p', { className: 'is-hard', dataset: { pnSpliced: '' } }, tr('pnest.spliced', { list: bits.join(', ') })));
    for (const q of formedSay(nest.shapes)) out.push(el('p', { className: 'dc-prod-facts', dataset: { pnFormed: '' } }, q));
    if (O.rows.length > 1) out.push(el('h3', { className: 'dc-prod-h' }, tr('pnest.t.out')), tab(O, { pnOut: '' }));
    if (nest.sheets.length) out.push(el('h3', { className: 'dc-prod-h' }, tr('pnest.t.sheets')), tab({ numeric: T.numeric, rows: T.rows.map((r, k) => (k ? r.map((v, q) => (q ? v : btn(v + (old.by.has(nest.sheets[k - 1].id) ? ' !' : ''), () => { sheet = nest.sheets[k - 1].id; again(); }, { link: true, on: k - 1 === i, data: { pnSheetGo: nest.sheets[k - 1].id } }))) : r)) }, { pnSheets: '' }, (k) => (k === i ? 'is-on' : '')));
    if (s) out.push(el('div', { className: 'dc-prod-form' }, btn(tr('pnest.prev'), () => { sheet = nest.sheets[i - 1].id; again(); }, { off: i < 1, data: { pnPrev: '' } }), btn(tr('pnest.next'), () => { sheet = nest.sheets[i + 1].id; again(); }, { off: i >= nest.sheets.length - 1, data: { pnNext: '' } }), btn(tr('pnest.dxf'), () => dxf(nest, [s]), { data: { pnDxf: '' } }), s.cut ? btn(tr('pnest.uncut'), () => uncut(nest, s), { data: { pnUncut: '' } }) : btn(tr('pnest.cut') + '…', () => cut(nest, s), { data: { pnCutGo: '' } })), ...one.panel(nest, s, i));
    out.push(el('h3', { className: 'dc-prod-h' }, tr('pnest.t.weight')), tab(kit.dims(() => weightTable(c, nest)), { pnWeight: '' }), el('p', { className: 'dc-note' }, tr('pnest.weight.note'))); if (B.rows.length > 1) out.push(el('h3', { className: 'dc-prod-h' }, tr('pnest.t.buy')), tab(B, { pnBuy: '' })); return out;
  }
  function panel() {
    const head = el('div', { className: 'dc-prod-views', role: 'group', 'aria-label': tr('pnest.tab') }, ...[['nests', tr('pnest.view.nests')], ['stock', tr('pnest.view.stock')]].map(([k, l]) => btn(l, () => { view = k; again(); ctx.root.querySelector(`[data-pn-view="${k}"]`)?.focus(); }, { on: view === k, data: { pnView: k } }))), focus = keep(), nest = nestNow(), body = [];
    if (view === 'stock') body.push(...stock.panel()); else {
      if (!form && nests().length) body.push(el('div', { className: 'dc-prod-form' }, field(tr('pnest.f.nest'), select(nests().map((n) => [n.id, n.name + (n.date ? ' · ' + n.date : '')]), nest.id, (v) => { open = v; sheet = ''; one.forget(); again(); }, { data: { pnNest: '' } })), btn(tr('pnest.new') + '…', () => start(), { data: { pnNew: '' } })));
      if (form) body.push(...formPanel()); else if (nest) body.push(...nestPanel(nest)); else if (!allParts(C()).kinds.length) body.push(el('p', { className: 'dc-note' }, tr('pnest.none'))); else body.push(el('p', { className: 'dc-note' }, tr('pnest.intro')), btn(tr('pnest.new') + '…', () => start(), { main: true, data: { pnNew: '' } }));
    }
    if (focus) queueMicrotask(focus); return [head, el('div', { className: 'dc-prod dc-pnest', dataset: { pnest: view } }, ...body)];
  }
  /** The control in use keeps the focus when the panel is drawn again. */
  function keep() { const a = document.activeElement; if (!a?.closest?.('[data-pnest]')) return null; const d = Object.entries(a.dataset || {}).find(([k]) => k.startsWith('pn')); if (!d) return null; return () => { const q = [...ctx.root.querySelectorAll('[data-pnest] *')].find((x) => x.dataset?.[d[0]] === d[1]); q?.focus({ preventScroll: true }); }; }
  function problems() {
    if (!nests().length || !ST.built.parts.length) return []; const c = C(), out = [], src = { kind: 'engine', name: 'detailcraft.nesting' }, add = (id, key, vars, ids) => out.push({ id: 'pnest:' + id, code: 'pnest.' + key, severity: 'warning', msg: { key: 'pnest.prob.' + key, vars }, text: tr('pnest.prob.' + key, vars), about: [...new Set(ids.map((q) => ST.marks.asmOf.get(q)).filter(Boolean))].slice(0, 50).map((id1) => ({ kind: 'member', id: id1, label: ST.marks.partMark.get(id1) || id1 })), source: src });
    for (const n of nests()) { const w = wrongIn(c, n); if (w.n) { const l = n.sheets.filter((s) => w.by.has(s.id)); add(n.id, 'old', { list: l.map((s) => h.name(n, s)).slice(0, 8).join(', ') + (l.length > 8 ? ' …' : '') }, l.flatMap((s) => w.by.get(s.id).map((q) => s.items[q.i].id))); } const o = n.sheets.filter((s) => clashesOn(n, s).some((f) => HARD.includes(f.k))); if (o.length) add(n.id + ':over', 'over', { list: o.map((s) => h.name(n, s)).slice(0, 8).join(', ') }, []); } return out;
  }
  return { panel, problems, opened() { run?.cancel(); form = null; open = ''; sheet = ''; one.forget(); }, show(v) { view = v || 'nests'; ST.reportTab = 'pnest'; ctx.renderReport(); } };
}
