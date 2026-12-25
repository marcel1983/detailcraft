/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-ui.js — the Production tab: where each piece is in the shop and on site, the pieces to look at again after a change, the stages, and the model in the color of its stage. Its other views are lots-ui.js,
 * loads-ui.js and prod-files-ui.js. The engine is prod-state.js.
 *
 *   mountProduction(ctx) → { send(ids?) the window "Send to production" (send-ui.js), panel(), problems(), paint(view) before the model is drawn, opened(), show(view), kit: the `h` below, for pnest-ui.js }
 *     ctx: { ST, root, stage (the 3D view's element), print, edit, ask, renderReport, redraw(), setTool, setSelection, selected(), refForPart, download, safeName, restoreFocus, author(), pickFile(types) → { name, bytes }, dims(),
 *            sheetInfo() → { paper, block, office, dims, date, model }, drawings() → sheets, shopDrawings() → sheets, listSheets(part) , nc(part) → { files, notes } }
 *   A view gets `h`: { ...ctx, now() → what prod-state.js and load-list.js ask for, btn, field, input, select, table, dialog, picked() → [piece], find(pieces), len, kg, last(k, v) → what was typed last }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { localDay } from './numtext.js';
import { withUnits, lenText, weightText, weightUnit } from './dim-style.js';
import { stagesOf, stageName, cleanStages, usesProduction, STAGES, COLORS, MAX } from './prod-rec.js';
import { piecesOf, revsOf, progress, totals, entryOf, lastOf, nextFor, byPlace, compare, mark, takeBack, stillGood, giveTo, heirs } from './prod-state.js';
import { boltHomes } from './prod-part.js';
import { lotsOf } from './prod-lots.js';
import { placed, sayBad } from './load-list.js';
import { alike } from './prod-table.js';
import { readCode } from './prod-labels.js';
import { mountLots } from './lots-ui.js';
import { mountLoads } from './loads-ui.js';
import { mountProdFiles } from './prod-files-ui.js';
import { mountSendings } from './send-ui.js';
import { sendProblems } from './send-check.js';

const NONE = '#b9c0c8', CHECK = '#e6007e', ROWS = 150;
let uid = 0;
export function mountProduction(ctx) {
  const { ST, print } = ctx, S = () => ST.model.state; let kept = null, view = 'status', paintOn = '', only = null, all = false, ticked = new Set(), at = '';
  const filter = { phase: '', lot: '', stage: '', text: '', by: 'phase' }, form = { stage: '', n: '', d: '', by: null, note: '', before: false }, typed = new Map();
  /** All of it as the model is now. */
  function now() {
    if (kept && kept.state === S() && kept.marks === ST.marks && kept.built === ST.built) return kept;
    const state = S(), pieces = piecesOf(state, ST.built, ST.marks), revs = revsOf(state); let homes = null;
    return (kept = { state, built: ST.built, marks: ST.marks, pieces, revs, by: new Map(pieces.map((p) => [p.id, p])), prog: progress(state, pieces, revs, ST.marks), get homes() { return (homes ||= boltHomes(state, ST.built, pieces)); } });
  }
  const again = () => { if (ST.reportTab === 'prod') ctx.renderReport(); };
  const btn = (label, onclick, o = {}) => el('button', { type: 'button', className: o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: !!o.off, title: o.title || '', ...(o.label ? { 'aria-label': o.label } : {}), ...(o.on === undefined ? {} : { 'aria-pressed': String(o.on) }), dataset: o.data || {}, onclick }, label);
  const field = (label, input) => { input.id ||= 'dc-pr-' + (++uid); return el('div', { className: 'dc-prod-f' }, el('label', { className: 'dc-note', for: input.id }, label), input); };
  const input = (value, on, o = {}) => { const q = el('input', { type: o.type || 'text', className: 'dc-input', value: value ?? '', ...(o.size ? { size: o.size } : {}), ...(o.max ? { maxLength: o.max } : {}), ...(o.label ? { 'aria-label': o.label } : {}), ...(o.hint ? { placeholder: o.hint } : {}), disabled: !!o.off, dataset: o.data || {} }); q.addEventListener('change', () => on(o.type === 'checkbox' ? q.checked : q.value, q)); if (o.type === 'checkbox') { q.className = ''; q.checked = !!value; } return q; };
  const select = (options, value, on, o = {}) => { const q = el('select', { className: 'dc-select', ...(o.label ? { 'aria-label': o.label } : {}), disabled: !!o.off, dataset: o.data || {}, onchange: () => on(q.value) }, ...options.map(([v, l]) => el('option', { value: String(v), selected: String(v) === String(value) }, l))); return q; };
  const check = (label, value, on, o = {}) => el('label', { className: 'dc-prod-check' }, input(value, on, { ...o, type: 'checkbox' }), ' ', label);
  const table = (heads, rows, o = {}) => el('div', { className: 'dc-prod-scroll' }, el('table', { className: 'dc-table dc-prod-table', dataset: o.data || {} }, el('thead', {}, el('tr', {}, ...heads.map((q) => el('th', { scope: 'col', className: q?.n ? 'n' : '' }, q?.n ?? q)))), el('tbody', {}, ...rows)));
  /** A dialog with a form; ok(dialog) gives the words of what is wrong, or nothing when it is done. */
  function dialog(title, body, yes, ok, first) {
    const no = el('p', { className: 'dc-note is-hard', role: 'alert' }), id = 'dc-pr-h' + (++uid), dlg = el('dialog', { className: 'dc-dialog dc-ask dc-prod-dlg', 'aria-labelledby': id }, el('form', { method: 'dialog' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id }, title)), el('div', { className: 'dc-ask-text dlg-body-cc' }, ...body, no),
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, btn(tr('app.ask.cancel'), () => dlg.close(), { data: { key: 'cancel' } }), el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { key: 'yes' } }, yes))));
    dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const why = ok(); if (why) { no.textContent = why; return; } dlg.close(); }); dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); }); ST.lastFocus = document.activeElement; ctx.root.append(dlg); dlg.showModal(); (first || dlg.querySelector('input,select,textarea,button'))?.focus();
  }
  const dims = (fn) => withUnits(ctx.dims(), fn), len = (v) => dims(() => lenText(Math.round(v))), kg = (v, d = 0) => dims(() => weightText(v, d) + ' ' + weightUnit());
  /** The pieces that are picked in the model: of a connection or a stair, those its parts are in. */
  function picked() {
    const refs = ctx.selected(), n = now(), ids = new Set(), want = { member: new Set(), conn: new Set(), stair: new Set() }; for (const r of refs) want[r.kind]?.add(r.id); if (!refs.length) return [];
    for (const p of ST.built.parts) if (want.member.has(p.member) || want.conn.has(p.conn) || want.stair.has(p.stair)) ids.add(ST.marks.asmOf.get(p.id)); return n.pieces.filter((p) => ids.has(p.id));
  }
  /** Shows pieces in the model. */
  function find(pieces) { const refs = pieces.map((p) => { const q = ST.built.byId.get(p.id); return q?.stair ? { kind: 'stair', id: q.stair } : ctx.refForPart(p.id); }).filter(Boolean), seen = new Set(); if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(refs.filter((r) => { const k = r.kind + r.id; return !seen.has(k) && seen.add(k); })); }
  const h = { ...ctx, now, btn, field, input, select, check, table, dialog, picked, find, len, kg, again, dims, last: (k, v) => (v === undefined ? typed.get(k) ?? '' : void typed.set(k, v)), who: () => typed.get('by') ?? ctx.author(), may: (right) => !ST.central?.active || !ST.central.rights || ST.central.rights.includes(right), places: (l) => { const s = l.map((p) => p.pos + (p.place ? ' ' + p.place : '')); return s.slice(0, 8).join(', ') + (s.length > 8 ? ' … +' + (s.length - 8) : ''); } };
  h.painting = () => paintOn; h.paintBy = turn;
  const lots = mountLots(h), loads = mountLoads(h), files = mountProdFiles(h), sent = mountSendings(h);

  // ---- the color of the stage ----
  function colorOf(id) { const n = now(), e = entryOf(n.prog, id), s = lastOf(stagesOf(S()), e); return !s ? NONE : [...e.st.values()].some((v) => v.bad.length) ? CHECK : s.color; }
  function paint(v = ST.view) {
    if (!v) return; const on = paintOn;
    if (!on) { v.partColor = null; v.paintKey = ''; legend(); return; } const own = on === 'sent' ? sent.colors() : null, by = new Map(now().pieces.map((p) => [p.id, own ? own.get(p.id) || NONE : colorOf(p.id)])); v.partColor = (p) => by.get(ST.marks.asmOf.get(p.id)) || ''; v.paintKey = [...by].map(([id, c]) => id + c).join(''); legend(by);
  }
  function legend(by = null) {
    ctx.stage.querySelector('[data-prod-legend]')?.remove(); if (!by) return; const count = new Map(); for (const c of by.values()) count.set(c, (count.get(c) || 0) + 1); if (paintOn === 'sent') { const free = count.get(NONE) || 0; ctx.stage.append(el('div', { className: 'dc-prod-legend', dataset: { prodLegend: 'sent' }, role: 'note' }, el('strong', {}, tr('send.legend')), el('ul', {}, ...[...(free ? [{ color: NONE, name: tr('send.legend.not'), n: free }] : []), ...sent.legend()].map((q) => el('li', {}, el('span', { className: 'dc-prod-dot', style: 'background:' + q.color }), q.name + ' (' + q.n + ')'))), btn(tr('prod.legend.off'), () => turn(''), { link: true }))); return; }
    const st = stagesOf(S()), per = new Map(); for (const [id, c] of by) { const s = c === NONE ? '' : c === CHECK ? '!' : lastOf(st, entryOf(now().prog, id)).id; per.set(s, (per.get(s) || 0) + 1); }
    const row = (c, name, n) => el('li', {}, el('span', { className: 'dc-prod-dot', style: 'background:' + c }), name + ' (' + n + ')'); ctx.stage.append(el('div', { className: 'dc-prod-legend', dataset: { prodLegend: '' }, role: 'note' }, el('strong', {}, tr('prod.legend')), el('ul', {}, ...(per.get('') ? [row(NONE, tr('prod.none'), per.get(''))] : []), ...st.filter((s) => per.get(s.id)).map((s) => row(s.color, stageName(s), per.get(s.id))), ...(per.get('!') ? [row(CHECK, tr('prod.check.short'), per.get('!'))] : [])), btn(tr('prod.legend.off'), () => turn(''), { link: true })));
  }
  function turn(on) { paintOn = on; paint(); ctx.redraw(); again(); }

  // ---- marking ----
  const more = () => ({ d: form.d || localDay(), by: form.by ?? h.who(), note: form.note });
  /** The pieces to mark: those picked, or of each ticked mark as many as asked, the first without the stage. */
  function target(stage, back) {
    const n = now(); if (only === 'picked') return { list: picked(), short: [] }; const list = [], short = []; for (const g of alike(n.pieces)) { if (!ticked.has(g.mark + '|' + g.code)) continue; const free = back ? g.list.filter((p) => entryOf(n.prog, p.id).st.has(stage)).sort(byPlace) : nextFor(g.list, n.prog, stage), want = form.n === '' ? free.length : Number(form.n); list.push(...free.slice(0, want)); if (want > free.length) short.push(g.mark + ' (' + free.length + ')'); } return { list, short };
  }
  function doMark(back) {
    const st = stagesOf(S()), stage = st.find((s) => s.id === form.stage) || st[0]; if (form.n !== '' && !(Number.isInteger(Number(form.n)) && Number(form.n) > 0)) { print(tr('prod.err.n')); return; } if (only !== 'picked' && !ticked.size) { print(tr('prod.err.tick')); return; }
    const { list, short } = target(stage.id, back); if (!list.length) { print(tr(only === 'picked' && !picked().length ? 'prod.err.pick' : back ? 'prod.err.none-back' : 'prod.err.none-left', { stage: stageName(stage) })); return; }
    const ids = list.map((p) => p.id), stages = !back && form.before ? st.slice(0, st.indexOf(stage) + 1).map((s) => s.id) : [stage.id]; let n = 0;
    if (ctx.edit(tr(back ? 'prod.undo.back' : 'prod.undo.mark', { stage: stageName(stage) }), (tx) => { n = back ? takeBack(tx, now(), ids, stages, more()) : mark(tx, now(), ids, stages, more()); return true; })) print(!n ? tr('prod.said.same', { stage: stageName(stage) }) : tr(back ? 'prod.said.back' : 'prod.said.mark', { n, stage: stageName(stage), list: h.places(list) }) + (short.length ? ' ' + tr('prod.said.short', { list: short.join(', ') }) : ''));
    form.note = ''; again();
  }
  /** What a stage in doubt says, in words. */
  const sayWhy = (w) => tr('prod.why.' + w.k, { was: w.was || '–', now: w.now || '', no: w.no || '' });

  function checks(n) {
    const out = [], { check: list, gone } = n.prog; if (!list.length && !gone.length) return out; const st = stagesOf(S()), names = (ids) => ids.map((id) => st.find((s) => s.id === id)).filter(Boolean).map(stageName).join(', ');
    out.push(el('h3', { className: 'dc-prod-h is-hard' }, tr('prod.check.title', { n: list.length + gone.length })), el('p', { className: 'dc-note' }, tr('prod.check.text')));
    const did = (ids, label, fn) => { let k = 0; if (ctx.edit(label, (tx) => { k = fn(tx, now()); return true; })) print(tr('prod.check.done', { n: k })); again(); }, groups = new Map();
    for (const c of list) { const k = JSON.stringify([c.p.mark, c.why, c.st]); (groups.get(k) || groups.set(k, []).get(k)).push(c); }
    const row = (who, why, stages, buttons) => el('tr', {}, el('td', {}, who), el('td', { className: 'wrap' }, why), el('td', { className: 'wrap' }, stages), el('td', { className: 'wrap' }, ...buttons.flatMap((b) => [b, ' ']))), rows = [];
    for (const g of [...groups.values()].slice(0, 60)) { const ids = g.map((c) => c.p.id), changed = g[0].why.some((w) => w.k === 'changed'); rows.push(row(btn(g[0].p.pos + (g.length > 1 ? ' … (' + g.length + ')' : ''), () => find(g.map((c) => c.p)), { link: true }), g[0].why.map(sayWhy).join(' '), names(g[0].st), [btn(tr('prod.check.ok'), () => did(ids, tr('prod.undo.ok'), (tx, c) => stillGood(tx, c, ids, more())), { title: tr('prod.check.ok.hint'), data: { prodOk: '' } }), btn(tr('prod.check.back'), () => did(ids, tr('prod.undo.back', { stage: names(g[0].st) }), (tx, c) => takeBack(tx, c, ids, g[0].st, more())), { title: tr('prod.check.back.hint'), data: { prodBack: '' } }), ...(changed ? [btn(tr('prod.check.give'), () => give(ids), { title: tr('prod.check.give.hint'), data: { prodGive: '' } })] : [])])); }
    const lost = new Map(); for (const g of gone) { const k = JSON.stringify([g.m, g.s, g.st, g.why]); (lost.get(k) || lost.set(k, []).get(k)).push(g); }
    for (const g of [...lost.values()].slice(0, 60)) { const ids = g.map((q) => q.id), on = g[0].why.on; rows.push(row((g[0].m || '?') + (g.length > 1 ? ' (' + g.length + ')' : ''), on ? tr('prod.why.on', { mark: on }) : tr('prod.why.gone'), names(g[0].st), [btn(tr('prod.check.forget'), () => did(ids, tr('prod.undo.back', { stage: names(g[0].st) }), (tx, c) => takeBack(tx, c, ids, g[0].st, more())), { title: tr('prod.check.forget.hint'), data: { prodForget: '' } }), btn(tr('prod.check.give'), () => give(ids), { title: tr('prod.check.give.hint'), data: { prodGive: '' } })])); }
    out.push(table([tr('prod.col.mark'), tr('prod.check.col.why'), tr('prod.check.col.stages'), ''], rows, { data: { prodCheck: '' } })); if (groups.size > 60 || lost.size > 60) out.push(el('p', { className: 'dc-note' }, tr('prod.more', { n: Math.max(0, groups.size - 60) + Math.max(0, lost.size - 60) }))); return out;
  }
  /** The steel made for these goes to equal pieces that have nothing done yet. */
  function give(ids) {
    const n = now(), used = new Set(), pairs = []; for (const id of ids) { const to = heirs(n, id).find((p) => !used.has(p.id)); if (to) { used.add(to.id); pairs.push([id, to]); } } if (!pairs.length) { print(tr('prod.give.none')); return; }
    const pick = pairs.map(([id, to]) => { const l = heirs(n, id).slice(0, 200); return [id, select(l.map((p) => [p.id, p.pos + ' ' + p.place]), to.id, () => {}, { label: tr('prod.give.to') })]; });
    dialog(tr('prod.give.title'), [el('p', {}, tr('prod.give.text', { n: pairs.length, all: ids.length })), ...pick.map(([id, q]) => field(tr('prod.give.of', { mark: n.by.get(id)?.pos || entryOf(n.prog, id).log.at(-1)?.m || '' }), q))], tr('prod.give.yes'), () => { let k = null; ctx.edit(tr('prod.undo.give'), (tx) => { k = giveTo(tx, now(), pick.map(([id, q]) => [id, q.value]), more()); return true; }); if (k === null) return tr('prod.err.give'); print(tr('prod.give.done', { n: k })); again(); return ''; });
  }

  // ---- the stages ----
  function editStages() {
    const used = new Set((S().prodLog || []).flatMap((e) => e.st)), list = stagesOf(S()).map((s) => ({ ...s })), box = el('div', { className: 'dc-prod-stages' }); let next = 0;
    const draw = (focus = null) => { box.replaceChildren(...list.map((s, i) => el('div', { className: 'dc-prod-stage' }, el('input', { type: 'color', value: s.color, 'aria-label': tr('prod.stages.color', { name: stageName(s) }), onchange: (e) => { s.color = e.target.value; } }), input(s.name || (STAGES.some((q) => q.id === s.id) ? stageName(s) : ''), (v) => { const w = v.trim(); if (STAGES.some((q) => q.id === s.id) && w === tr('prod.stage.' + s.id)) delete s.name; else s.name = w; }, { max: 40, label: tr('prod.stages.name', { n: i + 1 }), data: { stageName: s.id } }),
      btn('↑', () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); draw(i - 1); }, { off: !i, label: tr('prod.stages.up', { name: stageName(s) }) }), btn('↓', () => { list.splice(i + 1, 0, list.splice(i, 1)[0]); draw(i + 1); }, { off: i === list.length - 1, label: tr('prod.stages.down', { name: stageName(s) }) }), btn('×', () => { list.splice(i, 1); draw(Math.max(0, i - 1)); }, { off: used.has(s.id) || list.length < 2, title: used.has(s.id) ? tr('prod.stages.used') : '', label: tr('prod.stages.drop', { name: stageName(s) }) }))),
      btn(tr('prod.stages.add'), () => { let id; do id = 'own-' + (++next); while (list.some((s) => s.id === id) || used.has(id)); list.push({ id, name: '', color: COLORS[list.length % COLORS.length] }); draw(list.length - 1); }, { off: list.length >= MAX.stages, data: { stageAdd: '' } })); if (focus !== null) box.children[focus]?.querySelector('input:not([type=color])')?.focus(); };
    draw(); dialog(tr('prod.stages.title'), [el('p', { className: 'dc-note' }, tr('prod.stages.text')), box], tr('prod.stages.save'), () => {
      const said = list.map((s) => (s.name ?? stageName(s)).toLowerCase()); if (list.some((s) => s.name === '')) return tr('prod.stages.err.name'); if (new Set(said).size < said.length) return tr('prod.stages.err.twice'); const same = JSON.stringify(cleanStages(list).list) === JSON.stringify(STAGES);
      if (!ctx.edit(tr('prod.undo.stages'), (tx) => { if (same) delete tx.s.prodStages; else tx.s.prodStages = cleanStages(list).list; return true; })) return tr('prod.err.bad'); print(tr('prod.stages.done')); again(); return ''; });
  }

  // ---- the panel ----
  function shown(n) {
    const st = stagesOf(S()), L = lotsOf(S(), n.pieces).of, code = filter.text.includes('|') ? readCode(filter.text) : null, q = (code ? (n.pieces.some((p) => p.pos === code.pos) ? code.pos : code.mark) : filter.text).trim().toLowerCase(), [how, id] = filter.stage.split(':');
    return n.pieces.filter((p) => { if (filter.phase && String(p.phase) !== filter.phase) return false; if (filter.lot && !(filter.lot === '-' ? !L.has(p.id) : L.get(p.id)?.some((l) => l.id === filter.lot))) return false; if (q && !(code ? p.pos.toLowerCase() === q || p.mark.toLowerCase() === q : p.mark.toLowerCase().includes(q) || p.pos.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))) return false;
      if (!filter.stage) return true; const e = entryOf(n.prog, p.id); return how === 'at' ? (lastOf(st, e)?.id || '') === id : how === 'no' ? !e.st.has(id) : [...e.st.values()].some((v) => v.bad.length); });
  }
  function history(n) {
    const g = alike(n.pieces).find((q) => q.mark + '|' + q.code === at); if (!g) return []; const st = stagesOf(S()), of = new Set(g.list.map((p) => p.id)), list = (S().prodLog || []).filter((e) => e.ids.some((id) => of.has(id)) || e.to?.some((id) => of.has(id))), pos = (id) => n.by.get(id)?.pos || '?', where = (id) => { const p = n.by.get(id); return p ? (p.pos === p.mark ? p.place || p.mark : p.pos) : tr('prod.gone.piece'); };
    return [el('h3', { className: 'dc-prod-h' }, tr('prod.hist.title', { mark: g.mark }), ' ', btn(tr('prod.hist.close'), () => { at = ''; again(); }, { link: true })), list.length ? table(['date', 'what', 'pieces', 'mark', 'by', 'note'].map((k) => tr('prod.hist.' + k)), list.slice(-200).reverse().map((e) => el('tr', {}, el('td', {}, e.d || ''), el('td', { className: 'wrap' }, tr('prod.hist.k.' + e.k, { stage: e.st.map((s) => { const q = st.find((x) => x.id === s); return q ? stageName(q) : s; }).join(', ') })), el('td', { className: 'wrap' }, e.k === 'to' ? e.ids.map((id, i) => (of.has(id) || of.has(e.to[i]) ? where(id) + ' → ' + where(e.to[i]) : '')).filter(Boolean).join(', ') : e.ids.filter((id) => of.has(id)).slice(0, 12).map(where).join(', ')), el('td', {}, e.m), el('td', {}, e.by || ''), el('td', { className: 'wrap' }, e.note || ''))), { data: { prodHistory: '' } }) : el('p', { className: 'dc-note' }, tr('prod.hist.none', { mark: pos(g.list[0].id) }))];
  }
  function status() {
    const n = now(), st = stagesOf(S()), out = []; form.stage = st.some((s) => s.id === form.stage) ? form.stage : (st.find((s) => s.id === 'cut') || st[0]).id; const lotList = S().lots || [], L = lotsOf(S(), n.pieces).of;
    out.push(el('div', { className: 'dc-rep-head' }, check(tr('prod.paint'), paintOn === 'stage', (on) => turn(on ? 'stage' : ''), { data: { prodPaint: '' } }), btn(tr('prod.stages.title') + '…', editStages, { link: true, data: { prodStages: '' } }), ...(S().issues?.length ? [btn(tr('prod.issued.take'), fromIssues, { link: true, title: tr('prod.issued.hint'), data: { prodIssued: '' } })] : [])), ...checks(n));
    // totals
    const key = { phase: (p) => { const q = S().phases.find((x) => x.n === p.phase); return p.phase + (q?.name ? ' ' + q.name : ''); }, lot: (p) => L.get(p.id)?.map((l) => l.name) || [tr('prod.lot.none')], type: (p) => tr('rep.type.' + p.type) }[filter.by], T = totals(st, n.pieces, n.prog, key).sort((a, b) => compare(a.key, b.key)), whole = totals(st, n.pieces, n.prog)[0], cell = (r, s) => { const q = r.st[s.id]; return el('td', { className: 'n', title: tr('prod.cell', { n: q.n, all: r.n, kg: kg(q.kg) }) }, q.n || q.check ? el('span', { className: 'dc-prod-bar', style: `--p:${Math.round(100 * q.kg / (r.kg || 1))}%;--c:${s.color}` }, q.n + '/' + r.n + (q.check ? ' +' + q.check + '?' : '')) : '–', q.n ? el('small', {}, kg(q.kg)) : null); };
    out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('prod.totals')), select(['phase', 'lot', 'type'].map((k) => [k, tr('prod.by.' + k)]), filter.by, (v) => { filter.by = v; again(); }, { label: tr('prod.totals'), data: { prodBy: '' } })), table([tr('prod.by.' + filter.by), { n: tr('prod.col.qty') }, { n: dims(weightUnit) }, ...st.map((s) => ({ n: stageName(s) }))], [...T, ...(T.length > 1 ? [{ ...whole, key: tr('prod.li.sum') }] : [])].map((r) => el('tr', { className: r.st === whole.st ? 'total' : '' }, el('td', {}, r.key), el('td', { className: 'n' }, String(r.n)), el('td', { className: 'n' }, dims(() => weightText(r.kg, 0))), ...st.map((s) => cell(r, s)))), { data: { prodTotals: '' } }));
    if (n.prog.check.length) out.push(el('p', { className: 'dc-note' }, tr('prod.totals.check')));
    // what is shown
    out.push(el('div', { className: 'dc-prod-form' }, field(tr('prod.f.find'), input(filter.text, (v) => { filter.text = v; again(); }, { size: 16, hint: tr('prod.f.find.hint'), data: { prodFind: '' } })), field(tr('prod.by.phase'), select([['', tr('prod.all')], ...S().phases.map((p) => [p.n, p.n + (p.name ? ' ' + p.name : '')])], filter.phase, (v) => { filter.phase = v; again(); }, { data: { prodPhase: '' } })), ...(lotList.length ? [field(tr('prod.by.lot'), select([['', tr('prod.all')], ['-', tr('prod.lot.none')], ...lotList.map((l) => [l.id, l.name])], filter.lot, (v) => { filter.lot = v; again(); }))] : []),
      field(tr('prod.f.state'), select([['', tr('prod.all')], ['at:', tr('prod.none')], ...(n.prog.check.length ? [['!:', tr('prod.check.short')]] : []), ...st.map((s) => ['at:' + s.id, tr('prod.f.at', { stage: stageName(s) })]), ...st.map((s) => ['no:' + s.id, tr('prod.f.no', { stage: stageName(s) })])], filter.stage, (v) => { filter.stage = v; again(); }, { data: { prodState: '' } }))));
    const G = alike(shown(n)), whole1 = new Map(alike(n.pieces).map((g) => [g.mark + '|' + g.code, g.list])); ticked = new Set([...ticked].filter((k) => whole1.has(k))); const some = picked();
    // marking
    out.push(el('fieldset', { className: 'dc-prod-form', dataset: { prodForm: '' } }, el('legend', {}, tr('prod.mark.title')), field(tr('prod.f.which'), select([['ticked', tr('prod.f.ticked', { n: ticked.size })], ['picked', tr('prod.f.picked', { n: some.length })]], only || 'ticked', (v) => { only = v === 'picked' ? v : null; again(); }, { data: { prodWhich: '' } })), field(tr('prod.f.stage'), select(st.map((s) => [s.id, stageName(s)]), form.stage, (v) => { form.stage = v; }, { data: { prodStage: '' } })), ...(only ? [] : [field(tr('prod.f.n'), input(form.n, (v) => { form.n = v.trim(); }, { size: 4, hint: tr('prod.all'), data: { prodN: '' } }))]),
      field(tr('prod.col.date'), input(form.d || localDay(), (v) => { form.d = v; }, { type: 'date', data: { prodDate: '' } })), field(tr('prod.col.by'), input(form.by ?? h.who(), (v) => { form.by = v; h.last('by', v); }, { size: 12, max: 100, data: { prodBy1: '' } })), field(tr('prod.col.note'), input(form.note, (v) => { form.note = v; }, { size: 18, max: 300, data: { prodNote: '' } })), check(tr('prod.f.before'), form.before, (v) => { form.before = v; }, { data: { prodBefore: '' } }),
      btn(tr('prod.mark'), () => doMark(false), { main: true, data: { prodMark: '' } }), btn(tr('prod.back'), () => doMark(true), { data: { prodUnmark: '' } })));
    const rows = (all ? G : G.slice(0, ROWS)).map((g) => { const k = g.mark + '|' + g.code, full = whole1.get(k), [r] = totals(st, g.list, n.prog); return el('tr', {}, el('td', {}, el('input', { type: 'checkbox', checked: ticked.has(k), 'aria-label': tr('prod.tick', { mark: g.mark }), dataset: { prodTick: g.mark }, onchange: (e) => { if (e.target.checked) ticked.add(k); else ticked.delete(k); if (only) only = null; again(); } })), el('td', {}, btn(g.mark, () => { find(g.list); at = k; again(); }, { link: true, title: tr('prod.mark.show') })), el('td', {}, g.list[0].name), el('td', { className: 'n' }, g.list.length + (full.length > g.list.length ? '/' + full.length : '')), el('td', { className: 'n' }, dims(() => weightText(r.kg, 0))), ...st.map((s) => cell(r, s))); }), tickAll = G.length > 0 && G.every((g) => ticked.has(g.mark + '|' + g.code));
    out.push(...history(n), table([el('input', { type: 'checkbox', checked: tickAll, 'aria-label': tr('prod.tick.all'), dataset: { prodTickAll: '' }, onchange: (e) => { for (const g of G) if (e.target.checked) ticked.add(g.mark + '|' + g.code); else ticked.delete(g.mark + '|' + g.code); again(); } }), tr('prod.col.mark'), tr('prod.col.what'), { n: tr('prod.col.qty') }, { n: dims(weightUnit) }, ...st.map((s) => ({ n: stageName(s) }))], rows, { data: { prodMarks: '' } })); if (!G.length) out.push(el('p', { className: 'dc-note' }, tr('prod.empty.filter'))); if (!all && G.length > ROWS) out.push(btn(tr('prod.more.show', { n: G.length }), () => { all = true; again(); }, { link: true })); return out;
  }
  /** Marks as issued the pieces whose assembly drawing has been issued. */
  function fromIssues() { const n = now(), st = stagesOf(S()).find((s) => s.id === 'issued'); if (!st) { print(tr('prod.issued.no-stage')); return; } const list = n.pieces.filter((p) => n.revs.has('A-' + p.mark) && !entryOf(n.prog, p.id).st.has('issued')); if (!list.length) { print(tr('prod.issued.none')); return; } let k = 0; if (ctx.edit(tr('prod.undo.mark', { stage: stageName(st) }), (tx) => { k = mark(tx, now(), list.map((p) => p.id), ['issued'], more()); return true; })) print(tr('prod.said.mark', { n: k, stage: stageName(st), list: h.places(list) })); again(); }

  function panel() {
    const views = [['status', tr('prod.view.status')], ['lots', tr('prod.view.lots')], ['loads', tr('prod.view.loads')], ['files', tr('prod.view.files')], ['sent', tr('send.view')]], out = [el('div', { className: 'dc-prod-views', role: 'group', 'aria-label': tr('prod.tab') }, ...views.map(([k, l]) => btn(l, () => { view = k; again(); ctx.root.querySelector(`[data-prod-view="${k}"]`)?.focus(); }, { on: view === k, data: { prodView: k } })))];
    if (!ST.built.parts.length) return [...out, el('p', { className: 'dc-note' }, tr('prod.empty'))]; const focus = keep(); const body = view === 'lots' ? lots.panel() : view === 'loads' ? loads.panel() : view === 'files' ? files.panel() : view === 'sent' ? sent.panel() : status(); if (focus) queueMicrotask(focus); return [...out, el('div', { className: 'dc-prod', dataset: { prod: view } }, ...body)];
  }
  /** The control in use keeps the focus when the panel is drawn again. */
  function keep() { const a = document.activeElement, box = a?.closest?.('[data-prod]'); if (!box) return null; const d = Object.entries(a.dataset || {})[0]; if (!d) return null; const same = (q) => q.dataset[d[0]] === d[1], n = [...box.querySelectorAll('input,select,button,textarea,g')].filter(same).indexOf(a); return () => { const b = ctx.root.querySelector('[data-prod]'), q = b && [...b.querySelectorAll('input,select,button,textarea,g')].filter(same)[n]; q?.focus({ preventScroll: true }); }; }

  function problems() {
    if ((!usesProduction(S()) && !S().sendings?.length) || !ST.built.parts.length) return []; const n = now(), out = [], src = { kind: 'engine', name: 'detailcraft.production' }, add = (id, severity, key, vars, pieces) => out.push({ id: 'prod:' + id, code: 'prod.' + key, severity, msg: { key: 'prod.prob.' + key, vars }, text: tr('prod.prob.' + key, vars), about: pieces.slice(0, 50).map((p) => ({ kind: 'member', id: p.id, label: p.pos })), source: src }), some = (l) => l.slice(0, 6).map((p) => p.pos).join(', ') + (l.length > 6 ? ' … (' + l.length + ')' : '');
    if (S().sendings?.length) for (const q of sendProblems(n, ST.model)) add(q.id, q.severity, 'send-' + q.key, q.vars, q.pieces.map((id) => n.by.get(id)).filter(Boolean));
    if (n.prog.check.length) { const l = n.prog.check.map((c) => c.p); add('check', 'warning', 'check', { list: some(l) }, l); } if (n.prog.gone.length) add('gone', 'warning', 'gone', { list: [...new Set(n.prog.gone.map((g) => g.m))].slice(0, 6).join(', ') }, []);
    if (S().lots?.length) { const L = lotsOf(S(), n.pieces); if (L.none.length) add('no-lot', 'note', 'no-lot', { list: some(L.none) }, L.none); if (L.twice.length) add('two-lots', 'warning', 'two-lots', { list: some(L.twice.map((q) => q.p)) }, L.twice.map((q) => q.p)); }
    for (const l of S().loads || []) if (l.snap ? l.snap.rows.length : l.items.length) { const p = placed(n, l); if (p.bad.length) add('load:' + l.id, p.bad.every((b) => ['no-kg'].includes(b.k)) ? 'note' : 'warning', 'load', { name: l.name, what: sayBad(p.bad[0], p.laid, len) + (p.bad.length > 1 ? ' (+' + (p.bad.length - 1) + ')' : '') }, []); } return out;
  }
  return { panel, problems, paint, kit: h, opened() { kept = null; ticked.clear(); only = null; at = ''; paintOn = ''; Object.assign(filter, { phase: '', lot: '', stage: '', text: '' }); loads.opened(); files.opened(); lots.opened(); sent.opened(); }, send: (ids) => { view = 'sent'; sent.start(ids); }, show(v) { view = v || view; ST.reportTab = 'prod'; ctx.renderReport(); } };
}
