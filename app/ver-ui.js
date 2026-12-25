/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ver-ui.js — the versions of the model kept with a name (ver-rec.js): the list in the Compare tab, keeping one, looking at one, bringing one back.
 *
 *   mountVersions(ctx) → { panel() → nodes, keep() asks for a name and keeps one, keepAs(name, note, more) → promise, load(id) → promise of { state }, issued(list) after sheets were issued, bringWhole(state, name) }
 *     ctx: { ST, root, print, edit, ask, again, download, safeName, restoreFocus, author, confirmDiscard, setModel, madeOf, compare(id), look(id | null), looking() → id | '' }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { Model, readModel, overFile, VERSION_LAST } from './model.js';
import { packVersion, openVersion, addVersion, setVersion, removeVersion, roomOf, VERSIONS_ROOM } from './ver-rec.js';
import { planWhole, putState, checked } from './ver-back.js';
import { localDay } from './numtext.js';
import { kgText } from './cmp-words.js';
import { undoesText } from './cmp-made.js';

const AT_ISSUE = 'dc-version-at-issue';
export const button = (label, onclick, o = {}) => el('button', { type: 'button', className: o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: !!o.off, title: o.title || '', dataset: o.data || {}, onclick }, label);
/** A dialog with a name and a note. → promise of { name, note } | null. */
export function askName(ctx, { title, text = '', name = '', note = '', ok }) {
  return new Promise((done) => {
    const n = el('input', { type: 'text', className: 'dc-input', id: 'dc-ver-name', maxLength: 80, value: name, dataset: { verName: '' } }), w = el('textarea', { className: 'dc-input', id: 'dc-ver-note', rows: 3, maxLength: 500, dataset: { verNote: '' } }), msg = el('p', { className: 'dc-own-msg is-bad', role: 'status' }); w.value = note; let out = null;
    const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-ver-h' }, el('form', { method: 'dialog' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-ver-h' }, title)), el('div', { className: 'dc-ask-text dlg-body-cc' }, ...(text ? [el('p', {}, text)] : []), el('label', { for: 'dc-ver-name' }, tr('ver.f.name')), n, el('label', { for: 'dc-ver-note' }, tr('ver.f.note')), w, msg), el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, button(tr('app.ask.cancel'), () => dlg.close()), el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { verOk: '' } }, ok))));
    dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (!n.value.trim()) { msg.textContent = tr('ver.err.name'); n.focus(); return; } out = { name: n.value.trim(), note: w.value.trim() }; dlg.close(); });
    dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); done(out); }); ctx.ST.lastFocus = document.activeElement; ctx.root.append(dlg); dlg.showModal(); n.focus(); n.select();
  });
}

export function mountVersions(ctx) {
  const { ST, print } = ctx, S = () => ST.model.state, list = () => S().versions || [], one = (id) => list().find((v) => v.id === id), has = (v) => ST.model.refFiles.has(v.hash), now = () => { const d = new Date(); return localDay(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const atIssue = () => { try { return localStorage.getItem(AT_ISSUE) === '1'; } catch { return false; } }; let busy = false;
  async function keepAs(name, note = '', more = {}) {
    if (busy) return false; if (overFile(ST.model.state)) { print(tr('ver.err.over-keep')); return false; } busy = true; const m = ST.model, v = m.version;
    try {
      const n = { members: m.state.members.length, conns: m.state.connections.length, kg: ST.built.parts.reduce((s, p) => s + p.weight, 0) }, text = await packVersion(m.state); if (ST.model !== m) return false; if (m.version !== v) { print(tr('ver.moved')); return false; }
      const ok = ctx.edit(tr('ver.undo.keep'), (tx) => { addVersion(tx, { name, note, by: ctx.author(), date: now(), n, ...more }, text, m.refFiles); return true; }); if (ok) print(tr(ctx.central?.() ? 'ver.kept.central' : 'ver.kept', { name }) + (ctx.live() && text.length > 6e5 ? ' ' + tr('ver.live.big') : '')); return !!ok;
    } finally { busy = false; }
  }
  async function keep() { const q = await askName(ctx, { title: tr('ver.keep.title'), text: tr('ver.keep.text'), ok: tr('ver.keep.ok') }); if (q) { await keepAs(q.name, q.note); ctx.again(); } }
  async function load(id, part = false) { const v = one(id), text = v && ST.model.refFiles.get(v.hash); if (!text) throw new Error(tr('ver.err.away')); const q = await openVersion(text, readModel); if (q.cut && !part) throw new Error(tr('ver.err.over')); return q; }   // part: also when not all of it can be opened, and that is said
  async function issued(L) { if (!atIssue() || !L.length) return; const revs = [...new Set(L.map((x) => x.rev))].join(', '); await keepAs(tr('ver.issue.name', { rev: revs, date: L[0].date }), tr('ver.issue.note', { n: L.length, sheets: L.slice(0, 20).map((x) => x.number).join(', ') + (L.length > 20 ? ' …' : '') }), { issue: true }); }
  const guard = (f) => async (...a) => { try { await f(...a); } catch (e) { print(e.message || String(e)); } };

  async function bringWhole(state, name) {
    const made = S().prodLog?.length ? undoesText({ state: S(), built: ST.built, marks: ST.marks }, ctx.madeOf(planWhole(S(), state))) : [];
    const a = await ctx.ask({ title: tr('ver.back.title', { name }), text: made.length ? el('span', { className: 'dc-ver-lines' }, ...[tr('ver.back.text'), ...made].map((s) => el('span', {}, s))) : tr('ver.back.text'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('ver.back.only'), 'btn-line'], ['keep', tr('ver.back.keep'), 'btn-plot']] }); if (a !== 'yes' && a !== 'keep') return false;
    if (a === 'keep' && !(await keepAs(tr('ver.back.name', { name }).slice(0, 80)))) return false; if (!ctx.edit(tr('ver.undo.back', { name }), (tx) => { putState(tx, checked(planWhole(tx.s, state), readModel, VERSION_LAST)); return true; })) return false; ctx.look(null); print(tr('ver.back.done', { name })); return true;
  }
  const back = guard(async (v) => { const { state } = await load(v.id); await bringWhole(state, v.name); });
  const fileOf = (v, state) => { const m = new Model(state); m.state = { ...state, name: (S().name + ' - ' + v.name).slice(0, 80) }; return m.toJSON(); };
  const save = guard(async (v) => { const { state } = await load(v.id), name = ctx.safeName() + ' - ' + v.name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim() + '.detailcraft'; if (await ctx.download(name, new Blob([fileOf(v, state)], { type: 'application/json' }))) print(tr('ver.saved', { file: name })); });
  const open = guard(async (v) => { const { state, warnings, cut } = await load(v.id, true); if (!(await ctx.confirmDiscard())) return; const m = new Model(); m.load(fileOf(v, state)); m.takeIdBlock(); ctx.setModel(m); print([tr('ver.opened', { name: v.name }), ...(cut ? warnings : [])].join(' ')); });
  const change = async (v) => { const q = await askName(ctx, { title: tr('ver.edit.title'), name: v.name, note: v.note || '', ok: tr('ver.edit.ok') }); if (q) ctx.edit(tr('ver.undo.name'), (tx) => { setVersion(tx, v.id, q); return true; }); };
  const drop = (v) => { if (ctx.edit(tr('ver.undo.drop'), (tx) => { removeVersion(tx, v.id); return true; })) print(tr('ver.dropped', { name: v.name })); };

  function panel() {
    const L = [...list()].reverse(), at = ctx.looking(), chars = roomOf(S(), ST.model.refFiles), box = el('input', { type: 'checkbox', id: 'dc-ver-issue', checked: atIssue(), dataset: { verIssue: '' } }); box.addEventListener('change', () => { try { localStorage.setItem(AT_ISSUE, box.checked ? '1' : '0'); } catch { /* private window: it holds until the page is closed */ } });
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('ver.title')), button(tr('ver.keep'), () => void keep(), { data: { verKeep: '' } }), el('span', { className: 'dc-bg-check' }, box, ' ', el('label', { for: 'dc-ver-issue' }, tr('ver.at-issue'))))];
    if (!L.length) { out.push(el('p', { className: 'dc-note', dataset: { verNone: '' } }, tr('ver.none'))); return out; }
    out.push(el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table', dataset: { versions: '' } }, el('thead', {}, el('tr', {}, ...['name', 'date', 'by', 'size', 'act'].map((k) => el('th', { scope: 'col' }, tr('ver.col.' + k))))), el('tbody', {}, ...L.map((v) => { const off = !has(v); return el('tr', { className: at === v.id ? 'is-at' : '', dataset: { version: v.id } },
      el('td', { className: 'dc-ver-name' }, el('strong', {}, v.name), ...(v.note ? [el('div', { className: 'dc-note' }, v.note)] : []), ...(off ? [el('div', { className: 'dc-warn' }, tr('ver.away'))] : [])), el('td', {}, v.date), el('td', {}, v.by || ''), el('td', {}, tr('ver.size', { n: v.n.members, w: kgText(v.n.kg) })),
      el('td', { className: 'dc-ver-acts' }, button(tr('ver.compare'), () => ctx.compare(v.id), { off, data: { verCompare: v.id } }), button(tr(at === v.id ? 'ver.look.end' : 'ver.look'), () => ctx.look(at === v.id ? null : v.id), { off, link: true, data: { verLook: v.id } }), button(tr('ver.back'), () => void back(v), { off, link: true, data: { verBack: v.id } }), button(tr('ver.open'), () => void open(v), { off, link: true, data: { verOpen: v.id } }), button(tr('ver.save'), () => void save(v), { off, link: true, data: { verSave: v.id } }), button(tr('ver.edit'), () => void change(v), { link: true, data: { verEdit: v.id } }), button(tr('app.btn.delete'), () => drop(v), { link: true, data: { verDrop: v.id } }))); })))));
    out.push(el('p', { className: 'dc-note' }, tr('ver.room', { mb: Math.max(0.1, chars / 1e6).toFixed(1), all: VERSIONS_ROOM / 1e6 }))); return out;
  }
  return { panel, keep, keepAs, load, issued, bringWhole, name: (id) => one(id)?.name || '' };
}
