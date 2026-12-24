/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-merge-ui.js — putting a colleague's copy and the open model together (cmp-merge.js): the start both came from, what is taken, and what the two do not agree on, one by one.
 *
 *   mountMerge(ctx) → { start({ model, name }), open(), panel() → nodes, forget() }
 *     ctx: { ST, print, edit, ask, again, madeOf, versions (ver-ui.js), units, fileHost, download, safeName }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { Model, readModel, VERSION_LAST } from './model.js';
import { merge3, ownNumbers, sameJob, commonVersion, carryTexts } from './cmp-merge.js';
import { compareModels } from './cmp-diff.js';
import { mountWords } from './cmp-words.js';
import { openVersion } from './ver-rec.js';
import { putState, checked } from './ver-back.js';
import { build } from './build.js';
import { toCsv } from './csv.js';
import { button } from './ver-ui.js';
import { isProd, sayRecord, undoesText } from './cmp-made.js';
import { stagesOf, stageName } from './prod-rec.js';
import { marksOn } from './load-twice.js';

const MOST = 200, pause = () => new Promise((r) => { setTimeout(r, 20); });
export function mountMerge(ctx) {
  const { ST, print } = ctx; let T = null, at = 0;   // T: { model, name, start, startName, version, choices, mine: words, theirs: words, r }
  const forget = () => { T = null; }, stale = () => T && T.r && at !== ST.model.version;
  async function start(f) {
    if (sameJob(ST.model.state, f.model.state)) { print(tr('mrg.err.uid')); await ctx.ask({ title: tr('mrg.title'), text: tr('mrg.err.uid'), buttons: [['cancel', tr('gen.dlg.close'), 'btn-plot']] }); return; }
    T = { model: f.model, name: f.name, choices: new Map(), busy: true }; ctx.again(); const v = commonVersion(ST.model.state, f.model.state), text = v && (ST.model.refFiles.get(v.hash) || f.model.refFiles.get(v.hash)); if (text) { try { await from((await openVersion(text, readModel)).state, tr('mrg.start.version', { name: v.name, date: v.date }), true); return; } catch (e) { print(e.message); } } T.busy = false; ctx.again();
  }
  async function pickStart(readFile) { const f = await readFile(); if (!f || !T) return; if (sameJob(ST.model.state, T.model.state, f.model.state)) { print(tr('mrg.err.start')); return; } await from(f.model.state, tr('mrg.start.file', { name: f.name }), false); }
  async function from(state, name, version) {
    const q = T; T.given ||= T.model.state; { const o = ownNumbers(state, ST.model.state, T.given, { version, build }); T.model.state = o.state; T.numbers = o.n; } T.start = state; T.startName = name; T.version = version; T.choices = new Map(); T.busy = true; ctx.again(); await pause(); if (T !== q) return; const S = ctx.madeOf(state), M = { state: ST.model.state, built: ST.built, marks: ST.marks }, Y = ctx.madeOf(T.model.state); await pause(); if (T !== q) return;
    const said = (X) => { const R = compareModels(S, X, { way: 'ids' }), W = mountWords(R, S, X), by = new Map(R.rows.map((r) => [(r.list === 'rc' ? 'rc.elements:' : r.list === 'grids' ? 'grids.' : r.list + ':') + (r.id || r.was), r])); return { R, W, by }; }; T.mine = said(M); T.theirs = said(Y); T.busy = false; again();
  }
  function again() { at = ST.model.version; T.r = merge3(T.start, ST.model.state, T.model.state, T.choices, { version: T.version }); ctx.again(); }
  const stagesText = (ids) => ids.map((id) => stagesOf(ST.model.state).find((s) => s.id === id) || stagesOf(T.model.state).find((s) => s.id === id)).filter(Boolean).map(stageName).join(', ') || tr('cmp.made.nothing');
  const some = (l) => { const u = [...new Set(l)]; return u.slice(0, 12).join(', ') + (u.length > 12 ? ' …' : ''); }, onLoad = (l) => tr(l.sent?.d ? 'mrg.truck.on.day' : 'mrg.truck.on', { load: l.name, date: l.sent?.d || '' });
  const title = (q) => { if (q.why === 'order') return tr('mrg.order.title', { n: q.pieces.length }); if (q.why === 'truck') return tr('mrg.truck.title', { n: q.pieces.length, list: some(marksOn(q.m, q.pieces)) }); if (isProd(q.list)) return sayRecord(q.list, q.m || q.t || q.a, ST.model.state); const said = (X, r) => [X.W.title(r), X.W.place(r)].filter(Boolean).join(', '), one = (X) => { const r = X.by.get(q.list + ':' + q.id); return r ? said(X, r) : ''; }, made = (x, X) => (x && (q.list === 'members' || q.list === 'connections') ? said(X, { list: q.list, b: x, a: x, state: 'added', changes: [], mark: marksOf(X).partMark.get(x.id) || '', wasMark: '' }) : ''); return one(T.mine) || one(T.theirs) || made(q.m, T.mine) || made(q.t, T.theirs) || (['backgrounds', 'refModels', 'pointClouds'].includes(q.list) ? tr('central.thing.' + q.list) : tr('cmp.l.' + (q.list.startsWith('rc') ? 'rc' : q.list.startsWith('grids') ? 'grids' : ['issues', 'versions', 'keptMarks', 'topics', 'clashBook'].includes(q.list) ? q.list : ['profiles', 'phases', 'levels', 'footings', 'stairs', 'gens', 'plant', 'bolts', 'welds', 'ownConns', 'moreGrids', 'workPlanes', 'settings'].includes(q.list) ? q.list : 'settings'))) + ' ' + (q.list === 'settings' ? '' : q.list === 'profiles' ? (q.m || q.t || q.a)?.name : q.list === 'issues' ? q.id.replace('|', ' ') : ['levels', 'grids.x', 'grids.y', 'rc.meshTypes'].includes(q.list) ? q.id : ''); };
  const marksOf = (X) => (X === T.mine ? ST.marks : X.marks || (X.marks = ctx.madeOf(T.model.state).marks));
  function did(q, side) { if (q.why === 'truck') return onLoad(side === 'mine' ? q.m : q.t); if (q.why === 'order') { const by = new Map(); for (const p of q.pieces) { const k = stagesText(p.ends[side]); (by.get(k) || by.set(k, []).get(k)).push(p.m || '?'); } return [...by].slice(0, 12).map(([k, l]) => [...new Set(l)].slice(0, 12).join(', ') + ' (' + l.length + '): ' + k).join('; ') + (by.size > 12 ? ' …' : ''); } const X = T[side], x = side === 'mine' ? q.m : q.t, id = q.why === 'twice' || q.why === 'end' ? x?.id : q.id, r = X.by.get(q.list + ':' + id); if (!x && q.why !== 'needs') return tr('mrg.did.gone'); if (r?.state === 'changed') return X.W.changes({ ...r, changes: r.changes.filter((c) => c.cat !== 'mark') }).join('. ') || tr('mrg.did.changed'); if (r?.state === 'added') return tr('mrg.did.added'); return q.a && x ? tr('mrg.did.changed') : x ? tr('mrg.did.has') : tr('mrg.did.none'); }
  const word = (q, o) => (q.why === 'needs' ? tr('mrg.o.needs.' + o) : q.why === 'only' ? tr('mrg.o.only.' + o) : q.why === 'order' ? tr('mrg.o.order.' + o) : q.why === 'truck' ? tr('mrg.o.truck.' + o, { load: (o === 'mine' ? q.m : q.t).name, other: (o === 'mine' ? q.t : q.m).name }) : tr('mrg.o.' + o));
  const renamedText = (R) => R.names.map((n) => (n.now === null ? tr('mrg.same-name', { what: tr('cmp.l.' + n.list), was: n.was }) : tr('mrg.renamed', { what: tr('cmp.l.' + n.list), was: n.was, now: n.now })));
  async function apply() {
    if (stale()) { again(); print(tr('mrg.moved')); return; } if (T.r.open) { print(tr('mrg.open', { n: T.r.open })); return; } const q = T, next = q.r.state, name = q.name;
    try {
      checked(next, readModel, VERSION_LAST); const old = new Map(); for (const S of [ST.built, build(q.model.state)]) for (const p of S.problems) old.set(p.text, 1); const after = ctx.madeOf(next), fresh = after.built.problems.filter((p) => !old.has(p.text)), text = [tr('mrg.sum', { mine: q.r.took.mine, theirs: q.r.took.theirs, asks: q.r.asks.length }), fresh.length ? tr('mrg.problems', { n: fresh.length }) + ' ' + fresh.slice(0, 3).map((p) => p.text).join(' ') : '', ...undoesText({ state: ST.model.state, built: ST.built, marks: ST.marks }, after), ...renamedText(q.r), tr('mrg.keep.text')].filter(Boolean);
      const a = await ctx.ask({ title: tr('mrg.title'), text: el('span', { className: 'dc-ver-lines' }, ...text.map((s) => el('span', {}, s))), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('mrg.do.only'), 'btn-line'], ['keep', tr('mrg.do.keep'), 'btn-plot']] }); if ((a !== 'yes' && a !== 'keep') || T !== q) return; if (stale()) { again(); print(tr('mrg.moved')); return; }
      if (a === 'keep') { if (!(await ctx.versions.keepAs(tr('mrg.keep.name', { name }).slice(0, 80)))) return; q.r = merge3(q.start, ST.model.state, q.model.state, q.choices, { version: q.version }); at = ST.model.version; if (q.r.open) { ctx.again(); return; } }
      const state = q.r.state, n = q.r.took.theirs, lost = carryTexts(ST.model, q.model, state); T = null; if (!ctx.edit(tr('mrg.undo', { name }), (tx) => { putState(tx, checked(state, readModel, VERSION_LAST)); return true; })) { T = q; ctx.again(); return; } print(tr('mrg.done', { name, n }) + (lost ? ' ' + tr('mrg.lost', { n: lost }) : '')); ctx.again();
    } catch (e) { print(e.message || String(e)); }
  }
  /** Everything that is taken, thing by thing. */
  const logRows = () => T.r.log.filter((x) => x.what !== 'asked').map((x) => { const X = T[x.side], r = X.by.get(x.list + ':' + x.id); return [tr('mrg.side.' + x.side), tr('cmp.s.' + x.what), isProd(x.list) ? sayRecord(x.list, [ST.model.state, T.model.state, T.start].map((s) => s[x.list]?.find((q) => q.id === x.id)).find(Boolean), ST.model.state) : r ? X.W.title(r) : tr('mrg.other') + ' ' + x.id, r ? X.W.changes(r).join('; ') : '']; });
  async function csv() { const rows = [['side', 'what', 'piece', 'change'].map((k) => tr('mrg.col.' + k)), ...ctx.units(logRows), ...T.r.asks.map((q) => [tr('mrg.ask'), q.choice ? word(q, q.choice) : tr('mrg.not-yet'), title(q), tr('mrg.why.' + q.why)])]; await ctx.download(ctx.safeName() + ' - ' + tr('mrg.file') + '.csv', '\ufeff' + toCsv(rows), 'text/csv'); }
  function panel() {
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', { dataset: { mrgTitle: '' } }, tr('mrg.head', { name: T.name })), button(tr('app.ask.cancel'), () => { T = null; ctx.again(); }, { link: true, data: { mrgCancel: '' } }))]; if (T.busy) { out.push(el('p', { className: 'dc-note' }, tr('cmp.running'))); return out; } const pick = button(tr(T.start ? 'mrg.start.other' : 'mrg.start.pick'), () => void pickStart(ctx.readFile), { main: !T.start, link: !!T.start, data: { mrgStart: '' } });
    if (!T.start) { out.push(el('p', {}, tr('mrg.start.need')), pick); return out; } if (stale()) { T.r = merge3(T.start, ST.model.state, T.model.state, T.choices, { version: T.version }); at = ST.model.version; }
    const R = T.r, side = (id, s) => el('div', {}, el('strong', {}, tr('mrg.side.' + s) + ': '), id); out.push(el('p', {}, T.startName + ' ', pick), ...(T.version ? [el('p', { className: 'dc-note' }, tr('mrg.version.note'))] : []), ...(R.older ? [el('p', { className: 'dc-warn', dataset: { mrgOlder: '' } }, tr('mrg.older'))] : []), el('p', { dataset: { mrgSum: '' } }, tr('mrg.sum', { mine: R.took.mine, theirs: R.took.theirs, asks: R.asks.length })), ...(T.numbers ? [el('p', { className: 'dc-note', dataset: { mrgNumbers: '' } }, tr('mrg.numbers', { n: T.numbers }))] : []), ...renamedText(R).slice(0, 20).map((s) => el('p', { className: 'dc-warn', dataset: { mrgRenamed: '' } }, s)));
    if (R.asks.length) { const all = (o) => { for (const q of R.asks) if (!q.choice) T.choices.set(q.key, q.options.includes(o) ? o : o === 'mine' || o === 'theirs' ? 'keep' : q.options[0]); again(); }; out.push(el('div', { className: 'dc-bg-acts' }, el('strong', { dataset: { mrgOpen: '' } }, tr('mrg.open', { n: R.open })), button(tr('mrg.rest.mine'), () => all('mine'), { off: !R.open, link: true, data: { mrgRest: 'mine' } }), button(tr('mrg.rest.theirs'), () => all('theirs'), { off: !R.open, link: true, data: { mrgRest: 'theirs' } })));
      out.push(...R.asks.slice(0, MOST).map((q, i) => el('fieldset', { className: 'dc-mrg-ask', dataset: { mrgAsk: q.key } }, el('legend', {}, title(q)), el('p', { className: 'dc-note' }, tr('mrg.why.' + q.why)), ...(q.why === 'needs' ? [] : [side(did(q, 'mine'), 'mine'), side(did(q, 'theirs'), 'theirs')]), el('div', { className: 'dc-bg-acts' }, ...q.options.map((o) => { const r = el('input', { type: 'radio', name: 'dc-mrg-' + i, id: 'dc-mrg-' + i + o, checked: q.choice === o, dataset: { mrgPick: o } }); r.addEventListener('change', () => { T.choices.set(q.key, o); again(); }); return el('span', { className: 'dc-bg-check' }, r, ' ', el('label', { for: r.id }, word(q, o))); }))))); if (R.asks.length > MOST) out.push(el('p', { className: 'dc-note' }, tr('cmp.more-rows', { n: R.asks.length - MOST }))); }
    const L = logRows(); out.push(el('details', { className: 'dc-bg-more', dataset: { mrgLog: '' } }, el('summary', {}, tr('mrg.log', { n: L.length })), el('table', { className: 'dc-table' }, el('tbody', {}, ...L.slice(0, 500).map((r) => el('tr', {}, ...r.map((c) => el('td', {}, c)))))), ...(L.length > 500 ? [el('p', { className: 'dc-note' }, tr('cmp.more-rows', { n: L.length - 500 }))] : [])), el('div', { className: 'dc-bg-acts' }, button(tr('mrg.do'), () => void apply(), { main: true, off: !!R.open, data: { mrgDo: '' } }), button(tr('mrg.csv'), () => void csv(), { link: true, data: { mrgCsv: '' } }))); return out;
  }
  return { start, open: () => !!T, panel, forget };
}
