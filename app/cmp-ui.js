/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-ui.js — the Compare tab: the versions (ver-ui.js), the open model against one of them, another file or what was issued, the merge of two copies (cmp-merge-ui.js).
 *
 *   mountCompare(ctx) → { panel(), forget() another model was opened, issued(list) sheets were issued }
 *     ctx: { ST, root, print, edit, ask, renderReport, setTool, setView, setSelection, exists, download, safeName, fileHost, restoreFocus, author, confirmDiscard, setModel, live }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { Model, readModel, VERSION_LAST } from './model.js';
import { build } from './build.js';
import { markParts, markFootings } from './marks.js';
import { markOpts } from './mark-rules.js';
import { pocketForms } from './base-footing.js';
import { compareModels, CATS } from './cmp-diff.js';
import { reissue, sinceIssue } from './cmp-shop.js';
import { mountWords, sayWay, sayLeft, sayMark, kgText } from './cmp-words.js';
import { compareTables, compareSheets, compareCsv, comparePages, issueState, issuedRev, sheetState } from './cmp-out.js';
import { CompareLayer, CMP_COLORS, kindOf } from './cmp-view.js';
import { mountVersions, button } from './ver-ui.js';
import { mountMerge } from './cmp-merge-ui.js';
import { planPicked, putState, checked } from './ver-back.js';
import { withUnits, weightUnit, weightText } from './dim-style.js';
import { writeXlsx } from './xlsx.js';
import { toPdf } from './pdf.js';
import { localDay } from './numtext.js';

const GROUPS = 25, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', LISTS = ['members', 'connections', 'footings', 'stairs', 'gens', 'plant', 'rc', 'bolts', 'welds', 'grids', 'moreGrids', 'levels', 'workPlanes', 'phases', 'profiles', 'ownConns', 'settings'];
const pause = () => new Promise((r) => { setTimeout(r, 20); });
/** A state with what is built of it: what a comparison needs. */
export function madeOf(state) { const built = build(state), marks = markParts(built, markOpts(state)); marks.footingPits = pocketForms(built.footings); marks.footingMark = markFootings(state.footings, { ...markOpts(state), pits: marks.footingPits }); return { state, built, marks }; }

export function mountCompare(ctx) {
  const { ST, print } = ctx, picked = new Set(), F = { what: 'all', list: '', cat: '', states: new Set(['added', 'gone', 'moved', 'changed']), text: '' }; let base = null, A = null, C = null, seen3d = 'off', section = 'changes', at = '', busy = '', groups = GROUPS, looked = '', ver = -1, onlyIssued = null;
  const again = () => { if (ST.reportTab === 'compare') ctx.renderReport(); }, units = (f) => withUnits(ST.inForce?.dims || ST.settings?.dims, f), stale = () => !!(C || onlyIssued) && ver !== ST.model.version;
  const layer = () => { const v = ST.view; if (!v) return null; if (!v.cmpLayer) { v.cmpLayer = new CompareLayer(v); v.cmpLayer.onPick = (r) => go(r, true); } return v.cmpLayer; };
  const now = () => ({ state: ST.model.state, built: ST.built, marks: ST.marks }), name = () => ctx.safeName() + ' - ' + tr('cmp.file');
  const V = mountVersions({ ...ctx, again, compare: (id) => void withVersion(id), look: (id) => void look(id), looking: () => looked }), G = mountMerge({ ...ctx, again, madeOf, versions: V, units, readFile });

  // ---- the comparison ----
  async function run(b) {
    if (busy) return; busy = tr('cmp.running'); base = b; A = null; C = null; onlyIssued = null; picked.clear(); at = ''; looked = ''; groups = GROUPS; layer()?.hide(); again(); await pause(); const m = ST.model;
    try {
      const state = await b.load(); if (ST.model !== m) return; await pause(); const a = madeOf(state); await pause(); if (ST.model !== m) return; const t0 = performance.now(), B = now(), R = compareModels(a, B); A = a; ver = m.version;
      C = { R, W: mountWords(R, a, B), again: reissue(R, a, B), issued: sinceIssue(B), from: b.name, to: tr('cmp.now') }; const c = R.counts; print(tr('cmp.done', { name: b.name, n: c.added + c.gone + c.changed, s: ((performance.now() - t0) / 1000).toFixed(1) })); if (seen3d !== 'off') show();
    } catch (e) { print(tr('cmp.failed', { error: e.message || String(e) })); base = null; } finally { busy = ''; again(); }
  }
  const withVersion = (id) => run({ kind: 'version', id, name: V.name(id), load: async () => (await V.load(id)).state });
  async function readFile() { let files; try { files = await ctx.fileHost().openFile({ types: [{ description: 'DetailCraft', extensions: ['.detailcraft', '.json'] }] }); } catch (e) { print(tr('file.open.failed', { error: e.message || String(e) })); return null; } const f = files?.[0]; if (!f) return null; if (f.size > 400 * 1024 * 1024) { print(tr('app.file.too-big')); return null; } const m = new Model(); try { const { warnings } = m.load(await f.text()); return { model: m, name: f.name.replace(/\.(detailcraft|json)$/i, ''), warnings }; } catch (e) { print(tr('app.file.open.error', { file: f.name, error: e.message })); return null; } }
  async function withFile() { const f = await readFile(); if (f) { await run({ kind: 'file', name: f.name, load: async () => f.model.state }); if (f.warnings.length) print(f.warnings.join(' ')); } }
  function withIssued() { onlyIssued = sinceIssue(now()); C = null; A = null; base = { kind: 'issued', name: tr('cmp.base.issued') }; ver = ST.model.version; section = 'issued'; layer()?.hide(); again(); }
  const redo = () => { if (base?.kind === 'issued') withIssued(); else if (base) void run(base); };
  function forget() { base = null; A = null; C = null; onlyIssued = null; picked.clear(); looked = ''; seen3d = 'off'; ST.view?.cmpLayer?.hide(); G.forget(); }

  // ---- seeing it ----
  function show() { const l = layer(); if (!l) return; if (seen3d === 'off' || !C) { l.hide(); return; } if (ST.view.mode !== '3d' && seen3d === 'side') ctx.setView('3d'); l.show({ mode: seen3d, rows: C.R.rows.filter((r) => !r.only), A, B: now(), R: C.R }); if (seen3d === 'side') ST.view.fit(); }
  async function look(id) { if (!id) { looked = ''; layer()?.hide(); if (C) show(); again(); return; } if (!ST.view) return; busy = tr('ver.opening'); again(); await pause(); try { const a = madeOf((await V.load(id)).state); looked = id; if (ST.view.mode !== '3d') ctx.setView('3d'); layer().show({ mode: 'old', rows: [], A: a, B: now() }); ST.view.fit(); globalThis.ccShellPhone?.close(); print(tr('ver.looking', { name: V.name(id) })); } catch (e) { print(e.message || String(e)); } finally { busy = ''; again(); } }
  function go(r, quiet = false) {
    at = r.key; const v = ST.view, ref = r.list === 'members' ? { kind: 'member', id: r.id } : r.list === 'connections' ? { kind: 'conn', id: r.id } : r.list === 'footings' ? { kind: 'footing', id: r.id } : r.list === 'stairs' ? { kind: 'stair', id: r.id } : null; if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(r.state !== 'gone' && ref && ctx.exists(ref) ? [ref] : []);
    if (v && !quiet) { if (seen3d === 'off') { seen3d = 'over'; } if (v.mode !== '3d') ctx.setView('3d'); if (!layer().on) show(); layer().focus(r); globalThis.ccShellPhone?.close(); } layer()?.mark(r); print(units(() => C.W.title(r) + ': ' + C.W.state(r) + (r.changes.length ? '. ' + C.W.changes(r).slice(0, 3).join('. ') : ''))); if (quiet) { const i = groupList().findIndex(([, L]) => L.includes(r)); if (i >= groups) groups = i + 1; } again(); ctx.root.querySelector(`[data-cmp-row="${CSS.escape(r.key)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  const rows = () => { const q = F.text.trim().toLowerCase(); return C.R.rows.filter((r) => !r.only && F.states.has(kindOf(r)) && (F.what === 'all' || (F.what === 'shop' ? r.shop || r.asm : r[F.what])) && (!F.list || r.list === F.list) && (!F.cat || r.changes.some((c) => c.cat === F.cat)) && (!q || [C.W.title(r), r.mark, r.wasMark, C.W.group(r.group), r.b?.profile, r.a?.profile].some((s) => String(s || '').toLowerCase().includes(q)))); };
  function groupList() { const m = new Map(); for (const r of rows()) (m.get(r.group) || m.set(r.group, []).get(r.group)).push(r); const mark = (g) => { const x = C.R.groups.get(g); return x ? x.mark || x.wasMark : '\uffff'; }; return [...m].sort((a, b) => mark(a[0]).localeCompare(mark(b[0]), 'en', { numeric: true })); }

  // ---- bringing back what was picked ----
  async function bring() {
    if (stale()) { print(tr('cmp.stale')); return; } const L = C.R.rows.filter((r) => picked.has(r.key)), M = { ...C.R.match, rows: C.R.rows }; if (!L.length) return; if (M.shift) { print(tr('ver.pick.shift')); return; }
    try {
      let n = 9e14; const p = planPicked(ST.model.state, A.state, L, M, (x) => x + ++n); checked(p.state, readModel, VERSION_LAST); const old = new Map(); for (const q of ST.built.problems) old.set(q.text, (old.get(q.text) || 0) + 1); const fresh = build(p.state).problems.filter((q) => { const k = old.get(q.text) || 0; old.set(q.text, k - 1); return k <= 0; }); const joint = (id) => { const c = ST.model.connection(id), r = c && { list: 'connections', b: c, state: 'changed', changes: [] }; return r ? C.W.title(r) : id; };
      const lines = [tr('ver.pick.text', { n: L.length, name: base.name }), ...(p.also.length ? [tr('ver.pick.also', { what: p.also.slice(0, 12).map((r) => C.W.title(r)).join(', '), n: p.also.length })] : []), ...p.notes.map((q) => tr('ver.note.' + q.k, { n: q.n, names: q.names.map((x) => (q.k.startsWith('joints') ? joint(x) : x)).join(', ') })), ...(fresh.length ? [tr('ver.pick.problems', { n: fresh.length }) + ' ' + fresh.slice(0, 3).map((q) => q.text).join(' ')] : []), tr('ver.pick.undo')];
      if (await ctx.ask({ title: tr('ver.pick.title'), text: el('span', { className: 'dc-ver-lines' }, ...lines.map((s) => el('span', {}, s))), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('ver.pick.ok'), 'btn-plot']] }) !== 'yes' || stale()) return;
      const b = base; if (ctx.edit(tr('ver.undo.pick', { n: L.length }), (tx) => { putState(tx, checked(planPicked(tx.s, A.state, L, M, (x) => tx.nextId(x)).state, readModel, VERSION_LAST)); return true; })) { const s = tr('ver.pick.done', { n: L.length }); await run(b); print(s); }
    } catch (e) { print(e.message || String(e)); }
  }

  // ---- reports ----
  const tables = () => units(() => compareTables(C || { issued: onlyIssued, from: base.name, to: tr('cmp.now'), W: null }, { rows: C ? rows() : null }));
  const filtered = () => (C && rows().length !== C.R.rows.filter((r) => !r.only).length ? ' ' + tr('cmp.x.some') : '');
  async function excel() { if (stale()) return print(tr('cmp.stale')); const f = name() + '.xlsx'; if (await ctx.download(f, new Blob([writeXlsx(compareSheets(tables()))], { type: XLSX }))) print(tr('cmp.x.saved', { file: f }) + filtered()); }
  async function csv() { if (stale()) return print(tr('cmp.stale')); const f = name() + '.csv'; if (await ctx.download(f, '\ufeff' + compareCsv(tables()), 'text/csv')) print(tr('cmp.x.saved', { file: f }) + filtered()); }
  async function pdf() { if (stale()) return print(tr('cmp.stale')); const f = name() + '.pdf', { bytes, missing } = await toPdf(comparePages(tables(), { title: tr('cmp.rep.title'), paper: ST.settings?.paper || 'A4', date: localDay(), model: ST.model.state.name }), { title: tr('cmp.rep.title') }); if (await ctx.download(f, new Blob([bytes], { type: 'application/pdf' }))) print(tr('cmp.x.saved', { file: f }) + filtered() + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '')); }

  // ---- the tab ----
  const sel = (opts, v, f, label, data) => { const s = el('select', { className: 'dc-select', 'aria-label': label, dataset: data }, ...opts.map(([a, b]) => el('option', { value: a }, b))); s.value = v; s.addEventListener('change', () => { f(s.value); groups = GROUPS; again(); }); return s; };
  const table = (head, body, numeric = []) => el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { scope: 'col', className: numeric.includes(i) ? 'n' : '' }, h)))), el('tbody', {}, ...body)));
  const chip = (k, s) => el('span', { className: 'dc-cmp-chip', style: `--c:${CMP_COLORS[k]}` }, s);
  function changes() {
    const G0 = groupList(), n = G0.reduce((s, [, L]) => s + L.length, 0), W = C.W, all = G0.flatMap(([, L]) => L), lists = LISTS.filter((k) => C.R.rows.some((r) => r.list === k && !r.only)), cats = CATS.filter((k) => C.R.rows.some((r) => !r.only && r.changes.some((c) => c.cat === k))), out = [], text = el('input', { type: 'search', className: 'dc-input', value: F.text, placeholder: tr('cmp.find'), 'aria-label': tr('cmp.find'), dataset: { cmpFind: '' } }); text.addEventListener('change', () => { F.text = text.value; groups = GROUPS; again(); });
    out.push(el('div', { className: 'dc-bg-acts', dataset: { cmpFilters: '' } }, ...['added', 'gone', 'moved', 'changed'].map((k) => { const i = el('input', { type: 'checkbox', id: 'dc-cmp-s-' + k, checked: F.states.has(k), dataset: { cmpState: k } }); i.addEventListener('change', () => { if (i.checked) F.states.add(k); else F.states.delete(k); groups = GROUPS; again(); }); return el('span', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, chip(k, tr('cmp.s.' + k)), ' (' + C.R.rows.filter((r) => !r.only && kindOf(r) === k).length + ')')); }),
      sel([['all', tr('cmp.what.all')], ['shop', tr('cmp.what.shop')], ['erect', tr('cmp.what.erect')], ['weight', tr('cmp.what.weight')]], F.what, (v) => { F.what = v; }, tr('cmp.what'), { cmpWhat: '' }), sel([['', tr('cmp.list.all')], ...lists.map((k) => [k, tr('cmp.l.' + k)])], lists.includes(F.list) ? F.list : (F.list = ''), (v) => { F.list = v; }, tr('cmp.list'), { cmpList: '' }), sel([['', tr('cmp.cat.all')], ...cats.map((k) => [k, tr('cmp.cat.' + k)])], cats.includes(F.cat) ? F.cat : (F.cat = ''), (v) => { F.cat = v; }, tr('cmp.cat'), { cmpCat: '' }), text));
    const P = C.R.rows.filter((r) => picked.has(r.key)); out.push(el('div', { className: 'dc-bg-acts' }, button(tr('cmp.pick.all'), () => { for (const r of all) picked.add(r.key); again(); }, { link: true, off: !n, data: { cmpPickAll: '' } }), button(tr('cmp.pick.none'), () => { picked.clear(); again(); }, { link: true, off: !P.length }), el('span', { className: 'dc-note' }, tr('cmp.picked', { n: P.length })), button(tr('ver.pick'), () => void bring(), { off: !P.length || stale(), title: tr('ver.pick.tip'), data: { cmpBring: '' } }), el('span', { className: 'dc-note', dataset: { cmpShown: '' } }, tr('cmp.shown', { n }))));
    if (!n) { out.push(el('p', { className: 'dc-note', dataset: { cmpNone: '' } }, tr(C.R.rows.some((r) => !r.only) ? 'cmp.none.filter' : 'cmp.none.same'))); return out; }
    const body = []; for (const [g, L] of G0.slice(0, groups)) { const x = C.R.groups.get(g); body.push(el('tr', { className: 'dc-cmp-group', dataset: { cmpGroup: g } }, el('th', { colSpan: 8, scope: 'colgroup' }, W.group(g), ...(x?.changes && x.state === 'changed' ? [' ', el('span', { className: 'dc-note' }, tr('cmp.g.redraw'))] : []))));
      for (const r of L.slice(0, 200)) { const i = el('input', { type: 'checkbox', checked: picked.has(r.key), 'aria-label': tr('cmp.pick', { what: W.title(r) }), dataset: { cmpPick: r.key } }); i.addEventListener('change', () => { if (i.checked) picked.add(r.key); else picked.delete(r.key); again(); }); body.push(el('tr', { className: at === r.key ? 'is-at' : '', dataset: { cmpRow: r.key } }, el('td', {}, i), el('td', {}, chip(kindOf(r), W.state(r))), el('td', {}, W.title(r)), el('td', {}, W.place(r)), el('td', { className: 'dc-cmp-what' }, ...(W.changes(r).map((s) => el('div', {}, s))), ...(r.how && r.how !== 'id' && C.R.match.way === 'ids' ? [el('div', { className: 'dc-note' }, W.how(r))] : [])), el('td', {}, W.effects(r).filter((s) => s !== kgText(r.kg, true)).join(', ')), el('td', { className: 'n' }, r.weight ? kgText(r.kg, true) : ''), el('td', {}, r.at || r.list === 'members' ? button(tr('cmp.show'), () => go(r), { link: true, off: !ST.view, data: { cmpGo: r.key } }) : ''))); } if (L.length > 200) body.push(el('tr', {}, el('td', { colSpan: 8 }, tr('cmp.more-rows', { n: L.length - 200 })))); }
    out.push(table(['', tr('cmp.col.state'), tr('cmp.col.piece'), tr('cmp.col.place'), tr('cmp.col.change'), tr('cmp.col.effect'), tr('cmp.col.kg', { unit: weightUnit() }), ''], body, [6])); if (G0.length > groups) out.push(button(tr('cmp.more', { n: Math.min(100, G0.length - groups) }), () => { groups += 100; again(); }, { data: { cmpMore: '' } })); return out;
  }
  const small = (key, n, make) => { const all = ST['cmpAll' + key]; return [...make(all ? n : Math.min(n, 60)), ...(n > 60 && !all ? [button(tr('cmp.all-rows', { n }), () => { ST['cmpAll' + key] = true; again(); }, { link: true })] : [])]; };
  function againBox() {
    const X = C.again, W = C.W, cell = (...c) => c.map((v) => el('td', {}, v)), out = []; if (!X.sheets.length && !X.lists.length) return [el('p', { className: 'dc-note' }, tr('cmp.again.none'))];
    const order = { assembly: 0, part: 1, plan: 2, elevation: 3, anchor: 4, field: 5, stair: 6, gen: 7 }, L = [...X.sheets].sort((a, b) => (b.rev ? 1 : 0) - (a.rev ? 1 : 0) || order[a.kind] - order[b.kind]); out.push(el('h4', {}, tr('cmp.x.sheets') + ' (' + L.length + ')'), ...small('S', L.length, (k) => [table(['sheet', 'why', 'pieces', 'issued'].map((c) => tr('cmp.col.' + c)), L.slice(0, k).map((s) => el('tr', { dataset: { cmpSheet: s.id }, className: s.rev ? 'dc-cmp-issued' : '' }, ...cell(W.sheet(s), sheetState(s)), el('td', { className: 'n' }, s.n || ''), el('td', {}, issuedRev(s)))), [2])]), el('p', { className: 'dc-note' }, tr('cmp.again.plans')));
    if (X.nc.length) out.push(el('h4', {}, tr('cmp.x.nc') + ' (' + X.nc.length + ')'), ...small('N', X.nc.length, (k) => [el('ul', { className: 'dc-bg-notes', dataset: { cmpNc: '' } }, ...X.nc.slice(0, k).map((m) => el('li', {}, sayMark(m))))])); if (X.lists.length) out.push(el('h4', {}, tr('cmp.x.lists')), el('p', { dataset: { cmpLists: '' } }, X.lists.map((k) => tr('cmp.li.' + k)).join(', ')));
    const M = X.marks.filter((m) => m.state !== 'changed'); if (M.length) out.push(el('details', { className: 'dc-bg-more' }, el('summary', {}, tr('cmp.x.marks') + ' (' + M.length + ')'), el('ul', { className: 'dc-bg-notes' }, ...M.slice(0, 500).map((m) => el('li', {}, sayMark(m)))))); return out;
  }
  function issuedBox(L) {
    if (!L?.length) return [el('p', { className: 'dc-note', dataset: { cmpIssuedNone: '' } }, tr('cmp.issued.none'))]; const order = { changed: 0, gone: 1, unknown: 2, same: 3 }, X = [...L].sort((a, b) => order[a.state] - order[b.state]), pick = (r) => { const by = ST.built.byId, refs = [...new Set(r.ids.map((id) => by.get(id)).filter(Boolean).map((p) => (p.member ? 'member:' + p.member : p.conn ? 'conn:' + p.conn : '')))].filter(Boolean).map((s) => ({ kind: s.split(':')[0], id: s.slice(s.indexOf(':') + 1) })).filter(ctx.exists); if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(refs); const p = by.get(r.ids[0]); if (p && ST.view) { if (ST.view.mode !== '3d') ctx.setView('3d'); ST.view.focusPoint(p.start.map((v, i) => (v + p.end[i]) / 2), Math.max(2000, p.length * 1.6)); } };
    return [el('p', { className: 'dc-note' }, tr('cmp.issued.note')), ...small('I', X.length, (k) => [table(['sheet', 'rev', 'date', 'why', 'pieces', 'lost'].map((c) => tr('cmp.col.' + c)).concat(''), X.slice(0, k).map((r) => el('tr', { dataset: { cmpIssued: r.sheet, state: r.state } }, el('td', {}, r.number || r.sheet), el('td', {}, r.rev), el('td', {}, r.date), el('td', { className: r.state === 'changed' || r.state === 'gone' ? 'dc-warn' : '' }, issueState(r)), el('td', { className: 'n' }, r.ids.length || ''), el('td', { className: 'n' }, r.lost.length || ''), el('td', {}, r.ids.length ? button(tr('cmp.show'), () => pick(r), { link: true, data: { cmpIssuedGo: r.sheet } }) : ''))), [4, 5])])];
  }
  function weightBox() { const Wt = C.R.weight, kg = (v) => weightText(v), row = (w, cls = '') => { const d = w.b - w.a; return el('tr', { className: cls }, el('td', {}, w.name), el('td', {}, w.material), ...[w.na, w.nb, kg(w.a), kg(w.b), Math.abs(d) < 0.05 ? '' : (d > 0 ? '+' : '\u2212') + kg(Math.abs(d))].map((v) => el('td', { className: 'n' }, String(v)))); }; return [table(['section', 'material', 'before', 'now', 'kg-before', 'kg-now', 'diff'].map((k) => tr('cmp.col.' + k, { unit: weightUnit() })), [...Wt.rows.map((w) => row(w)), row({ name: tr('cmp.total'), material: '', na: Wt.rows.reduce((s, w) => s + w.na, 0), nb: Wt.rows.reduce((s, w) => s + w.nb, 0), a: Wt.a, b: Wt.b }, 'total')], [2, 3, 4, 5, 6]), el('p', { className: 'dc-note' }, tr('cmp.weight.note'))]; }
  function result() {
    const out = [], c = C?.R.counts; out.push(el('div', { className: 'dc-rep-head' }, el('h3', { dataset: { cmpTitle: '' } }, tr('cmp.against', { name: base.name })), button(tr('cmp.again'), redo, { off: !!busy, data: { cmpAgain: '' } }), button('PDF', () => void pdf(), { data: { cmpPdf: '' } }), button('Excel', () => void excel(), { data: { cmpExcel: '' } }), button('CSV', () => void csv(), { data: { cmpCsv: '' } }), button(tr('cmp.close'), () => { forget(); again(); }, { link: true, data: { cmpClose: '' } })));
    if (stale()) out.push(el('p', { className: 'dc-warn', dataset: { cmpStale: '' } }, tr('cmp.stale')));
    if (C) { const d = C.R.weight.b - C.R.weight.a; out.push(el('p', { dataset: { cmpCounts: '' } }, tr('cmp.sum', { added: c.added, gone: c.gone, changed: c.changed }) + ' ' + tr('cmp.sum.kg', { a: kgText(C.R.weight.a), b: kgText(C.R.weight.b), d: Math.abs(d) < 0.05 ? kgText(0) : kgText(d, true) }) + (c.mark ? ' ' + tr('cmp.sum.mark', { n: c.mark }) : '')), el('p', { className: 'dc-note', dataset: { cmpWay: '' } }, [...sayWay(C.R), sayLeft()].join(' ')));
      if (ST.view) out.push(el('div', { className: 'dc-bg-acts', role: 'group', 'aria-label': tr('cmp.3d') }, el('span', {}, tr('cmp.3d')), ...['off', 'over', 'side'].map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(seen3d === k), dataset: { cmp3d: k }, onclick: () => { if (stale() && k !== 'off') { print(tr('cmp.stale')); return; } seen3d = k; show(); again(); } }, tr('cmp.3d.' + k))), ...(seen3d === 'off' ? [] : ['added', 'gone', 'moved', 'changed'].map((k) => chip(k, tr('cmp.s.' + k)))), ...(seen3d === 'side' ? [el('span', { className: 'dc-note' }, tr('cmp.3d.side.note'))] : []))); }
    const tabs = C ? ['changes', 'again', 'issued', 'weight'] : ['issued']; if (!tabs.includes(section)) section = tabs[0]; if (tabs.length > 1) out.push(el('div', { className: 'dc-bg-acts', role: 'group', 'aria-label': tr('cmp.sections') }, ...tabs.map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(section === k), dataset: { cmpSection: k }, onclick: () => { section = k; again(); } }, tr('cmp.sec.' + k)))));
    out.push(...(section === 'changes' ? changes() : section === 'again' ? againBox() : section === 'weight' ? weightBox() : issuedBox(C ? C.issued : onlyIssued))); return out;
  }
  function panel() {
    if (!C && !looked && ST.view?.cmpLayer?.on) ST.view.cmpLayer.hide(); if (stale() && ST.view?.cmpLayer?.on && !looked) { ST.view.cmpLayer.hide(); seen3d = 'off'; }
    return units(() => [...(busy ? [el('p', { className: 'dc-note', role: 'status', dataset: { cmpBusy: '' } }, busy)] : []), ...(looked ? [el('p', { className: 'dc-warn', dataset: { verLooking: '' } }, tr('ver.looking', { name: V.name(looked) }) + ' ', button(tr('ver.look.end'), () => void look(null), { data: { verLookEnd: '' } }))] : []), ...(G.open() ? G.panel() : [...V.panel(), el('div', { className: 'dc-bg-acts' }, button(tr('cmp.file.btn'), () => void withFile(), { off: !!busy, data: { cmpFile: '' } }), button(tr('cmp.issued.btn'), withIssued, { off: !!busy || !ST.model.state.issues?.length, title: ST.model.state.issues?.length ? '' : tr('cmp.issued.none'), data: { cmpIssuedBtn: '' } }), button(tr('mrg.btn'), async () => { const f = await readFile(); if (f) await G.start(f); }, { off: !!busy, data: { mrgBtn: '' } })), ...(base && (C || onlyIssued) ? result() : busy ? [] : [el('p', { className: 'dc-note' }, tr('cmp.intro'))])])]);
  }
  return { panel, forget, issued: (L) => V.issued(L), versions: V, last: () => C, readFile };
}
