/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lots-ui.js — the lots view of the Production tab (prod-ui.js): the lots with their weight, making one by a rule or from the pieces picked in the model, what a change of the model means for them, and the
 * lists, NC files and drawings of one lot. The engine is prod-lots.js and prod-part.js.
 *   mountLots(h) → { panel(), opened() }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { PIECE_TYPES } from './prod-rec.js';
import { byRule, ruleText, lotsOf, putLot, dropLot } from './prod-lots.js';
import { partOf } from './prod-part.js';
import { compare, entryOf, lastOf } from './prod-state.js';
import { stagesOf, stageName } from './prod-rec.js';
import { writeXlsx } from './xlsx.js';
import { toPdf } from './pdf.js';
import { zip } from './zip.js';

export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function mountLots(h) {
  const { ST, print, btn, field, input, select, table } = h, S = () => ST.model.state; let at = '', busy = false;
  const lot = (id) => S().lots?.find((l) => l.id === id), live = (l, n) => l.ids.map((id) => n.by.get(id)).filter(Boolean), kg = (list) => list.reduce((s, p) => s + p.kg, 0);
  const change = (label, fn) => { const ok = h.edit(label, (tx) => { fn(tx); return true; }); h.again(); return !!ok; };

  /** Making a lot, or changing its name and rule. */
  function form(was = null) {
    const n = h.now(), st = S(), R = structuredClone(was?.rule || {}), v = { name: was?.name || freeName(), note: was?.note || '', how: was ? (was.rule ? 'rule' : 'hand') : h.picked().length ? 'hand' : 'rule' }, some = h.picked(), info = el('p', { className: 'dc-note', role: 'status', dataset: { lotInfo: '' } }), on = lotsOf(st, n.pieces).of;
    const rule = () => ({ phases: R.phases || [], types: R.types || [], ...(R.gx?.every(Boolean) ? { gx: R.gx } : {}), ...(R.gy?.every(Boolean) ? { gy: R.gy } : {}), ...(R.lv?.every(Boolean) ? { lv: R.lv } : {}) });
    const ids = () => (v.how === 'rule' ? byRule(st, n.pieces, rule()).ids : was ? was.ids : some.map((p) => p.id)), taken = (l) => l.filter((id) => on.get(id)?.some((q) => q.id !== was?.id)), box = el('div', { className: 'dc-prod-rule' });
    const say = () => { const l = ids(), t = taken(l), r = v.how === 'rule' ? byRule(st, n.pieces, rule()) : { bad: [] }; info.textContent = r.bad.length ? tr('prod.lot.bad', { list: r.bad.join(', ') }) : tr('prod.lot.info', { n: l.length - t.length, kg: h.kg(kg(l.filter((id) => !t.includes(id)).map((id) => n.by.get(id)).filter(Boolean))) }) + (t.length ? ' ' + tr('prod.lot.taken', { n: t.length }) : ''); box.hidden = v.how !== 'rule'; };
    const many = (key, options) => el('div', { className: 'dc-prod-f' }, el('span', { className: 'dc-note' }, tr('prod.lot.r.' + key)), el('div', { className: 'dc-prod-many' }, ...options.map(([k, l]) => h.check(l, (R[key] || []).includes(k), (yes) => { R[key] = yes ? [...(R[key] || []), k] : R[key].filter((q) => q !== k); say(); }, { data: { lotRule: key + ':' + k } }))));
    const range = (key, names) => el('div', { className: 'dc-prod-f' }, el('span', { className: 'dc-note' }, tr('prod.lot.r.' + key, { a: names[0], b: names.at(-1) })), el('div', {}, ...[0, 1].flatMap((i) => [select([['', '–'], ...names.map((q) => [q, q])], R[key]?.[i] || '', (w) => { R[key] ||= ['', '']; R[key][i] = w; if (i === 0 && !R[key][1]) R[key][1] = w; say(); }, { label: tr('prod.lot.r.' + key, { a: names[0], b: names.at(-1) }) + ' ' + tr(i ? 'prod.lot.to' : 'prod.lot.from'), data: { lotRange: key + i } }), i ? null : ' – '])));
    box.append(many('phases', st.phases.map((p) => [p.n, p.n + (p.name ? ' ' + p.name : '')])), many('types', PIECE_TYPES.filter((k) => n.pieces.some((p) => p.type === k)).map((k) => [k, tr('rep.type.' + k)])), ...['x', 'y'].filter((k) => st.grids[k].length > 1).map((k) => range('g' + k, st.grids[k].map((g) => g.label))), ...(st.levels.length > 1 ? [range('lv', [...st.levels].sort((a, b) => a.z - b.z).map((l) => l.name))] : []), el('p', { className: 'dc-note' }, tr('prod.lot.r.hint')));
    const name = input(v.name, (w) => { v.name = w; }, { max: 60, data: { lotName: '' } }), how = select([['rule', tr('prod.lot.by-rule')], ['hand', was ? tr('prod.lot.as-is', { n: was.ids.length }) : tr('prod.lot.by-hand', { n: some.length })]], v.how, (w) => { v.how = w; say(); }, { data: { lotHow: '' } }), note = input(v.note, (w) => { v.note = w; }, { max: 300, data: { lotNote: '' } }); say();
    h.dialog(tr(was ? 'prod.lot.change' : 'prod.lot.new'), [field(tr('prod.lot.name'), name), field(tr('prod.lot.how'), how), box, field(tr('prod.col.note'), note), info], tr(was ? 'prod.save' : 'prod.lot.make'), () => {
      const all = ids(), free = all.filter((id) => !taken(all).includes(id)), use = v.how === 'rule' ? rule() : null; if (!was && !free.length) return tr(all.length ? 'prod.lot.err.all-taken' : v.how === 'rule' ? 'prod.lot.err.none' : 'prod.err.pick'); let id = null;
      if (!h.edit(tr(was ? 'prod.undo.lot-change' : 'prod.undo.lot'), (tx) => { id = putLot(tx, { ...(was || {}), name: name.value, note: note.value, ids: was ? was.ids : free, rule: use || undefined }); return true; })) return ST.model.state.lots?.some((l) => l.name.toLowerCase() === name.value.trim().toLowerCase() && l.id !== was?.id) ? tr('prod.lot.err.taken', { name: name.value }) : tr('prod.lot.err.name'); at = id; print(tr(was ? 'prod.lot.saved' : 'prod.lot.made', { name: lot(id).name, n: lot(id).ids.length, kg: h.kg(kg(live(lot(id), h.now()))) })); h.again(); return ''; }, name);
  }
  const freeName = () => { const names = new Set((S().lots || []).map((l) => l.name.toLowerCase())); let i = 1; while (names.has(tr('prod.lot.name-n', { n: i }).toLowerCase())) i++; return tr('prod.lot.name-n', { n: i }); };
  /** What the rule gives now against what is in the lot. */
  function diff(l, n) { const r = byRule(S(), n.pieces, l.rule), on = lotsOf(S(), n.pieces).of, was = new Set(l.ids), want = new Set(r.ids); return { bad: r.bad, add: r.ids.filter((id) => !was.has(id) && !on.has(id)), other: r.ids.filter((id) => !was.has(id) && on.has(id)), drop: l.ids.filter((id) => !want.has(id)) }; }
  async function renew(l) { const n = h.now(), d = diff(l, n), name = (ids) => h.places(ids.map((id) => n.by.get(id) || { pos: tr('prod.gone.piece'), place: '' })); if (d.bad.length) { print(tr('prod.lot.bad', { list: d.bad.join(', ') })); return; } if (!d.add.length && !d.drop.length) { print(tr('prod.lot.same', { name: l.name })); return; }
    if (await h.ask({ title: tr('prod.lot.renew'), text: [d.add.length && tr('prod.lot.in', { n: d.add.length, list: name(d.add) }), d.drop.length && tr('prod.lot.out', { n: d.drop.length, list: name(d.drop) }), d.other.length && tr('prod.lot.taken', { n: d.other.length })].filter(Boolean).join(' '), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('prod.lot.renew'), 'btn-plot']] }) !== 'yes') return; if (change(tr('prod.undo.lot-change'), (tx) => putLot(tx, { ...l, ids: [...l.ids.filter((id) => !d.drop.includes(id)), ...d.add] }))) print(tr('prod.lot.saved', { name: l.name })); }

  // ---- what the shop gets ----
  async function give(l, what) {
    if (busy) return; const n = h.now(), ids = live(l, n).map((p) => p.id); if (!ids.length) { print(tr('prod.lot.err.empty', { name: l.name })); return; } busy = true; print(tr('prod.lot.busy')); await new Promise((r) => { setTimeout(r, 20); });
    try {
      const part = partOf(n, ids, n.homes), stem = h.safeName() + ' ' + l.name.replace(/[\\/:*?"<>|]+/g, '-');
      if (what === 'lists') { if (await h.download(stem + '.xlsx', new Blob([writeXlsx([...h.listSheets(part), { name: tr('prod.x.about'), head: 0, rows: [[tr('prod.x.project'), S().name || ''], [tr('prod.lot'), l.name]] }])], { type: XLSX }))) print(tr('prod.lot.did.lists', { name: l.name })); }
      else if (what === 'nc') { const r = h.nc(part); if (!r.files.length) print(tr('app.export.nc.none2')); else if (await h.download(stem + ' NC.zip', new Blob([zip(r.files)], { type: 'application/zip' }))) print(tr('prod.lot.did.nc', { name: l.name, n: r.files.length }) + r.notes); }   // i18n-ignore: a file name
      else { const marks = new Set(part.marks.assemblies.map((a) => a.mark)), parts = new Set(part.marks.parts.map((p) => p.mark)), sheets = [...h.drawings().filter((s) => s.kind === 'assembly' && marks.has(s.id.slice('assembly:'.length).replace(/:r\d+$/, '').split('#')[0])), ...h.shopDrawings().filter((s) => (s.partMarks || [s.mark]).some((m) => parts.has(m)))]; if (!sheets.length) { print(tr('app.dwg.empty')); return; }
        const { bytes, missing } = await toPdf(sheets, { title: h.safeName() + ' ' + l.name }); if (await h.download(stem + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(tr('prod.lot.did.dwg', { name: l.name, n: sheets.length }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '')); }
    } catch (e) { print(tr('prod.failed', { error: String(e.message || e) })); } finally { busy = false; }
  }

  function one(l, n) {
    const list = live(l, n), gone = l.ids.length - list.length, st = stagesOf(S()), rows = new Map(); for (const p of list) (rows.get(p.mark) || rows.set(p.mark, []).get(p.mark)).push(p); const some = h.picked().filter((p) => !l.ids.includes(p.id)), out1 = h.picked().filter((p) => l.ids.includes(p.id)), d = l.rule ? diff(l, n) : null;
    return el('section', { className: 'dc-prod-one', dataset: { lotOne: l.id }, 'aria-label': l.name }, el('div', { className: 'dc-rep-head' }, el('h3', {}, l.name), btn(tr('prod.lot.change'), () => form(l), { link: true, data: { lotChange: '' } }), btn(tr('prod.show'), () => h.find(list), { link: true }), btn(tr('prod.lot.drop'), async () => { if (await h.ask({ title: tr('prod.lot.drop'), text: tr('prod.lot.drop.text', { name: l.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('prod.lot.drop'), 'btn-plot']] }) === 'yes') { at = ''; change(tr('prod.undo.lot-drop'), (tx) => dropLot(tx, l.id)); } }, { link: true, data: { lotDrop: '' } })),
      el('p', { className: 'dc-note' }, [l.rule ? tr('prod.lot.rule', { rule: ruleText(l.rule, S()) }) : tr('prod.lot.hand'), l.note].filter(Boolean).join(' · ')), gone ? el('p', { className: 'dc-note is-hard' }, tr('prod.lot.gone', { n: gone }), ' ', btn(tr('prod.lot.clear'), () => change(tr('prod.undo.lot-change'), (tx) => putLot(tx, { ...l, ids: list.map((p) => p.id) })), { link: true })) : null,
      d && (d.add.length || d.drop.length || d.bad.length) ? el('p', { className: 'dc-note is-hard' }, d.bad.length ? tr('prod.lot.bad', { list: d.bad.join(', ') }) : tr('prod.lot.differs', { add: d.add.length, drop: d.drop.length }), ' ', d.bad.length ? null : btn(tr('prod.lot.renew') + '…', () => renew(l), { link: true, data: { lotRenew: '' } })) : null,
      el('div', { className: 'dc-prod-form' }, btn(tr('prod.lot.lists'), () => give(l, 'lists'), { data: { lotLists: '' }, title: tr('prod.lot.lists.hint') }), btn(tr('prod.lot.nc'), () => give(l, 'nc'), { data: { lotNc: '' } }), btn(tr('prod.lot.dwg'), () => give(l, 'dwg'), { data: { lotDwg: '' }, title: tr('prod.lot.dwg.hint') }),
        btn(tr('prod.lot.add', { n: some.length }), () => { const on = lotsOf(S(), n.pieces).of, ids = some.filter((p) => !on.has(p.id)).map((p) => p.id); if (!ids.length) { print(tr('prod.lot.err.all-taken')); return; } if (change(tr('prod.undo.lot-change'), (tx) => putLot(tx, { ...l, ids: [...l.ids, ...ids] }))) print(tr('prod.lot.added', { n: ids.length, name: l.name }) + (ids.length < some.length ? ' ' + tr('prod.lot.taken', { n: some.length - ids.length }) : '')); }, { off: !some.length, data: { lotAdd: '' } }), btn(tr('prod.lot.take', { n: out1.length }), () => { const ids = new Set(out1.map((p) => p.id)); change(tr('prod.undo.lot-change'), (tx) => putLot(tx, { ...l, ids: l.ids.filter((id) => !ids.has(id)) })); }, { off: !out1.length, data: { lotTake: '' } })),
      table([tr('prod.col.mark'), tr('prod.col.what'), { n: tr('prod.col.qty') }, { n: tr('prod.li.total') }, tr('prod.f.state')], [...rows].sort((a, b) => compare(a[0], b[0])).map(([m, g]) => { const by = new Map(); for (const p of g) { const s = lastOf(st, entryOf(n.prog, p.id)); by.set(s, (by.get(s) || 0) + 1); } return el('tr', {}, el('td', {}, btn(m, () => h.find(g), { link: true })), el('td', {}, g[0].name), el('td', { className: 'n' }, String(g.length)), el('td', { className: 'n' }, h.kg(kg(g))), el('td', { className: 'wrap' }, [...by].map(([s, c]) => (s ? stageName(s) : tr('prod.none')) + (g.length > 1 ? ' ' + c : '')).join(', '))); }), { data: { lotPieces: '' } }));
  }
  function panel() {
    const n = h.now(), lots = S().lots || [], L = lotsOf(S(), n.pieces), out = []; if (!lot(at)) at = '';
    out.push(el('div', { className: 'dc-rep-head' }, btn(tr('prod.lot.new') + '…', () => form(), { main: true, data: { lotNew: '' } }), el('span', { className: 'dc-note' }, tr('prod.lot.what'))));
    if (lots.length) {
      const warn = (list, key, data) => (list.length ? el('p', { className: 'dc-note is-hard', dataset: { [data]: '' } }, tr(key, { n: list.length }) + ' ' + h.places(list) + ' ', btn(tr('prod.show'), () => h.find(list), { link: true })) : null); out.push(warn(L.none, 'prod.lot.none-n', 'lotNone'), warn(L.twice.map((q) => q.p), 'prod.lot.two-n', 'lotTwice'));
      out.push(table([tr('prod.lot'), tr('prod.lot.how'), { n: tr('prod.col.qty') }, { n: tr('prod.li.total') }], lots.map((l) => { const list = live(l, n); return el('tr', { className: at === l.id ? 'is-on' : '' }, el('td', {}, btn(l.name, () => { at = at === l.id ? '' : l.id; h.again(); }, { link: true, on: at === l.id, data: { lotOpen: l.id } })), el('td', { className: 'wrap' }, l.rule ? ruleText(l.rule, S()) : tr('prod.lot.hand')), el('td', { className: 'n' }, String(list.length)), el('td', { className: 'n' }, h.kg(kg(list)))); }), { data: { lotList: '' } })); if (at) out.push(one(lot(at), n));
    }
    return out.filter(Boolean);
  }
  return { panel, opened() { at = ''; busy = false; } };
}
