/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xch-in-ui.js — the window that looks at steel of another program before it enters the model: its section names against the catalog, a drawing of what would be placed, what was not
 * understood, and one step of undo. The readers are sdnf.js and cis2-read.js; the work on the records is xch-in.js.
 *   mountXchIn(ctx) → { read(file) }         ctx: { ST, root, print, edit, restoreFocus, bytesOf, setTool, setSelection, refuse(file) }
 */
import { t as tr, has as hasKey } from './i18n.js';
import { el } from './ui-util.js';
import { getProfile, CATALOG } from './profiles.js';
import { FILE_MAX } from './model.js';
import { readSdnf } from './sdnf.js';
import { readCis2 } from './cis2-read.js';
import { sectionTable, sizesApart, ownFrom, ready, planItems, alreadyThere, placeItems } from './xch-in.js';
import { handed, outItems } from './xch-out.js';
import { xchDialog, xchRow, readMap, writeMap, some, OUT_NAMES, IN_NAMES } from './xch-ui.js';
import { readNum } from './numtext.js';
import { rodSection } from './rod-section.js';

const NS = 'http://www.w3.org/2000/svg', svg = (n, a = {}, ...k) => { const e = document.createElementNS(NS, n); for (const [q, v] of Object.entries(a)) e.setAttribute(q, v); e.append(...k); return e; };
const VIEWS = { iso: (p) => [(p[0] - p[1]) * 0.866, -(p[0] + p[1]) * 0.5 - p[2]], plan: (p) => [p[0], -p[1]], front: (p) => [p[0], -p[2]], side: (p) => [p[1], -p[2]] }, DRAWN = 6000;

export function mountXchIn(ctx) {
  const { ST, print } = ctx;
  async function read(file) {
    const sdnf = /\.(sdn|sdnf|sdf)$/i.test(file.name); let got; print(tr('xch.in.reading', { file: file.name }));
    try {
      if (file.size > 200e6) throw Object.assign(new Error('size'), { code: 'size' });
      const b = await ctx.bytesOf(file), bytes = b instanceof Uint8Array ? b : new Uint8Array(b);
      if (sdnf) got = readSdnf(decode(bytes)); else got = readCis2(bytes);
    } catch (e) { const k = 'xch.err.' + (sdnf ? 'sdnf.' : 'cis2.') + (e.code || 'other'); print(tr('xch.err.read', { file: file.name, why: hasKey(k) ? tr(k, { more: e.more || '' }) : tr('xch.err.other') })); await ctx.refuse(file); return; }
    if (!got.items.length) { print(tr('xch.err.read', { file: file.name, why: tr('xch.err.cis2.empty') })); return; }
    look(file, got);
  }
  /** Text of an old program: UTF-8 when it is, else the Western letters of the time. */
  function decode(bytes) { try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); } }

  function look(file, got) {
    const custom = ST.model.state.profiles, back = Object.fromEntries(Object.entries(readMap(OUT_NAMES)).map(([here, there]) => [there.toUpperCase(), here])), kept = { ...back, ...readMap(IN_NAMES) }, table = sectionTable(got.items, custom, kept), made = table.filter((r) => r.own).map((r) => r.own);
    let view = 'iso', shift = [0, 0, 0], start = false, skip = true, now = null, steel = null; const listId = 'dc-xch-cat';
    const sums = el('p', { role: 'status', dataset: { xchSum: '' } }), pic = el('div', { className: 'dc-xch-pic' }), outs = el('div', {}), go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { xchIn: 'go' }, onclick: () => place() });
    const moved = () => (shift.some((v) => v) ? got.items.map((it) => { const m = (p) => [p[0] + shift[0], p[1] + shift[1], p[2] + shift[2], ...p.slice(3)]; return { ...it, ...(it.kind === 'member' ? { start: m(it.start), end: m(it.end) } : { loops3: it.loops3.map((l) => l.map(m)) }), holes: (it.holes || []).map((h) => ({ ...h, at: m(h.at) })) }; }) : got.items);
    function count() {
      const r = ready(moved(), table), plan = planItems(r.go, table, [...custom, ...made], { fromStart: start }), good = plan.filter((q) => q.member), here = skip ? alreadyThere(good, ST.model.state.members, steel ||= outItems(ST.built, ST.marks).items) : new Set(), take = good.filter((_, i) => !here.has(i)), room = FILE_MAX.members - ST.model.state.members.length;
      const why = new Map(); for (const q of [...r.out, ...plan.filter((x) => !x.member)]) { const l = why.get(q.why) || []; l.push(q.item.mark || q.item.section || q.item.ref); why.set(q.why, l); } const unsure = take.filter((q) => q.unsure).length;
      now = { take, custom: made.filter((p) => take.some((q) => q.member.profile === p.name)) };
      go.disabled = !take.length || take.length > room; go.textContent = tr('xch.in.go', { n: take.length }); sums.textContent = tr('xch.in.sum', { n: take.length, all: got.items.length }); draw();
      const hand = take.some((q) => q.item.kind === 'member' && (handed(getProfile(q.member.profile, [...custom, ...made])) || (q.item.cp && ![2, 5, 8].includes(q.item.cp))));
      outs.replaceChildren(...[take.length > room ? el('p', { className: 'dc-warn' }, tr('xch.in.room', { max: FILE_MAX.members, n: Math.max(0, room) })) : null, here.size ? el('p', { className: 'dc-note', dataset: { xchHere: '' } }, tr('xch.in.here', { n: here.size })) : null, ...[...why].map(([k, l]) => el('p', { className: 'dc-warn' }, tr('xch.why.' + k, { n: l.length, list: some(l, 8) }))), unsure ? el('p', { className: 'dc-warn' }, tr('xch.in.unsure', { n: unsure })) : null, hand ? el('p', { className: 'dc-warn' }, tr('xch.in.handed')) : null].filter(Boolean));
    }
    function draw() {
      const f = VIEWS[view], lines = [], room = [1e99, 1e99, -1e99, -1e99], put = (p) => { const q = f(p); room[0] = Math.min(room[0], q[0]); room[1] = Math.min(room[1], q[1]); room[2] = Math.max(room[2], q[0]); room[3] = Math.max(room[3], q[1]); return q; };
      const old = ST.model.state.members.slice(0, DRAWN).map((m) => [put(m.start), put(m.end)]), each = now.take.slice(0, DRAWN);
      for (const q of each) { const it = q.item, m = q.member; if (it.kind === 'plate') lines.push([it.loops3[0].map(put), 'plate']); else lines.push([[put(m.start), put(m.end)], m.type]); }
      const w = Math.max(1, room[2] - room[0]), h = Math.max(1, room[3] - room[1]), pad = Math.max(w, h) * 0.05 + 10, d = (l, z) => 'M' + l.map((p) => p.map((v) => Math.round(v)).join(' ')).join('L') + (z ? 'Z' : '');
      const s = svg('svg', { viewBox: [room[0] - pad, room[1] - pad, w + 2 * pad, h + 2 * pad].map(Math.round).join(' '), role: 'img', 'aria-label': tr('xch.in.pic') }, svg('path', { class: 'dc-xch-old', d: old.map((l) => d(l)).join('') }), ...['column', 'beam', 'brace', 'plate'].map((k) => svg('path', { class: 'dc-xch-' + k, d: lines.filter((l) => l[1] === k).map((l) => d(l[0], k === 'plate')).join('') })));
      pic.replaceChildren(lines.length || old.length ? s : el('p', { className: 'dc-note' }, tr('xch.in.nothing')));
    }
    // ---- the table of sections ----
    const body = el('tbody', {}), paint = () => body.replaceChildren(...table.map(row));
    function row(r) {
      const own = r.name && !getProfile(r.name, custom) ? ownFrom(r.name, r.dims) : null, input = el('input', { type: 'text', className: 'dc-input', value: r.to, list: listId, autocomplete: 'off', placeholder: tr('xch.in.pick'), 'aria-label': tr('xch.in.pick.for', { name: r.name || tr('xch.in.noname') }), dataset: { xchTo: r.name } });
      input.addEventListener('change', () => {
        const v = input.value.trim(), had = v && getProfile(v, custom), bar = had ? null : rodSection(v), p = had || bar; if (v && (!p || p.kind === 'PL')) { input.setAttribute('aria-invalid', 'true'); print(tr('xch.in.notcat', { name: v })); return; }
        r.to = p ? p.name : ''; r.how = p ? (bar ? 'rod' : 'kept') : 'none'; r.own = bar; if (bar && !made.some((q) => q.name === bar.name)) made.push(bar); r.differs = sizesApart(p, r.dims); paint(); count(); body.querySelector('[data-xch-to="' + CSS.escape(r.name) + '"]')?.focus();
      });
      const say = r.how === 'own' ? tr('xch.how.own') : tr('xch.how.' + r.how), btns = [];
      if (r.how === 'like') btns.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { xchYes: r.name }, onclick: () => { r.how = 'kept'; paint(); count(); } }, tr('xch.in.yes', { name: r.to })));
      if (own && r.how !== 'own') btns.push(el('button', { type: 'button', className: 'dc-linkbtn', dataset: { xchOwn: r.name }, onclick: () => { r.own = own; if (!made.some((p) => p.name === own.name)) made.push(own); r.to = own.name; r.how = 'own'; r.differs = []; paint(); count(); } }, tr('xch.in.own')));
      return el('tr', { className: r.how === 'none' || r.how === 'like' ? 'is-open' : '' }, el('td', {}, r.name || tr('xch.in.noname')), el('td', { className: 'n' }, String(r.n)), el('td', {}, input), el('td', {}, el('span', { className: r.how === 'none' || r.how === 'like' ? 'dc-bg-red' : '' }, say), r.differs.length ? el('div', { className: 'dc-bg-red' }, tr('xch.in.differs', { list: r.differs.map(([k, a, b]) => k + ' ' + Math.round(a * 10) / 10 + ' / ' + Math.round(b * 10) / 10).join('; ') })) : null, ...btns));
    }
    paint();
    const views = el('div', { className: 'dc-xch-views', role: 'group', 'aria-label': tr('xch.in.view') }, ...Object.keys(VIEWS).map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(k === view), dataset: { xchView: k }, onclick: () => { view = k; for (const b of views.children) b.setAttribute('aria-pressed', String(b.dataset.xchView === k)); draw(); } }, tr('xch.view.' + k))));
    const box = (id, on, key, change) => { const i = el('input', { type: 'checkbox', checked: on, id: 'dc-xch-' + id, dataset: { xchIn: id }, onchange: () => { change(i.checked); count(); } }); return el('p', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, tr(key))); };
    const phase = el('select', { className: 'dc-select', dataset: { xchIn: 'phase' } }, ...ST.model.state.phases.map((p) => el('option', { value: p.n, selected: p.n === ST.curPhase }, p.name || tr('phase.default', { n: p.n })))), off = ['X', 'Y', 'Z'].map((k, i) => { const q = el('input', { type: 'text', className: 'dc-input', inputMode: 'decimal', value: '0', size: 8, 'aria-label': tr('xch.in.move') + ' ' + k, dataset: { xchMove: k }, onchange: () => { const v = readNum(q.value); if (!Number.isFinite(v) || Math.abs(v) > 1e7) { q.setAttribute('aria-invalid', 'true'); return; } q.removeAttribute('aria-invalid'); shift[i] = v; count(); } }); return q; });
    const notes = got.notes.map((n) => el('li', {}, tr(hasKey('xch.note.' + n.key) ? 'xch.note.' + n.key : 'xch.note.packet', { n: n.n }) + (n.more?.filter(Boolean).length ? ' (' + n.more.filter(Boolean).slice(0, 6).join(', ') + (n.n > n.more.length ? ', …' : '') + ')' : '')));
    const dlg = xchDialog(ctx, { title: tr('xch.in.title', { file: file.name }), foot: [go], body: [
      el('p', {}, tr('xch.in.lead', { format: got.format, members: got.items.filter((i) => i.kind === 'member').length, plates: got.items.filter((i) => i.kind === 'plate').length })),
      el('div', { className: 'dc-bg-body' },
        el('div', {}, table.length ? el('h3', {}, tr('xch.in.sections')) : null, table.length ? el('div', { className: 'dc-bcf-scroll' }, el('table', { className: 'dc-table dc-xch-sect' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, tr('xch.col.file')), el('th', { scope: 'col', className: 'n' }, tr('xch.col.n')), el('th', { scope: 'col' }, tr('xch.col.here')), el('th', { scope: 'col' }, tr('xch.col.how')))), body)) : null,
          box('skip', skip, 'xch.in.skip', (v) => { skip = v; }), box('start', start, 'xch.in.start', (v) => { start = v; }), xchRow(tr('phase.prop'), phase), el('div', { className: 'dc-bg-row' }, el('span', {}, tr('xch.in.move')), el('div', { className: 'dc-xch-move' }, ...off))),
        el('div', {}, views, pic, el('p', { className: 'dc-note' }, tr('xch.in.legend')))),
      sums, outs, notes.length ? el('details', { open: true, dataset: { xchNotes: '' } }, el('summary', {}, tr('xch.in.notes')), el('ul', { className: 'dc-bg-notes' }, ...notes)) : el('p', { className: 'dc-note' }, tr('xch.in.allread')), el('p', { className: 'dc-note' }, tr('xch.in.check')),
      el('datalist', { id: listId }, ...[...custom.map((p) => p.name), ...[...CATALOG.values()].map((p) => p.name)].slice(0, 4000).map((n) => el('option', { value: n })))] });
    count(); print(tr('bcf.read.look', { file: file.name }));

    function place() {
      const { take } = now, own = now.custom; let r; const ph = Number(phase.value) || 1;
      const mem = readMap(IN_NAMES); for (const t of table) if (t.how === 'kept' && t.name) mem[t.name.toUpperCase()] = t.to; writeMap(IN_NAMES, mem);
      dlg.close(); if (ctx.edit(tr('xch.undo.in', { file: file.name }), (tx) => { r = placeItems(tx, take, { phase: ph, custom: own }); return r.ids.length ? true : false; }) === null || !r) return;
      ctx.setTool('select'); ctx.setSelection(r.ids.map((id) => ({ kind: 'member', id }))); ST.view?.fit();
      const said = tr('xch.in.done', { n: r.ids.length, file: file.name }), rows = [said, r.holes ? tr('xch.in.done.holes', { n: r.holes }) : null, r.lostHoles ? tr('xch.in.done.lost', { n: r.lostHoles }) : null, ...r.failed.slice(0, 20).map((f) => tr('xch.in.done.failed', { mark: f.mark || f.ref, why: hasKey('xch.why.' + f.why) ? tr('xch.why.' + f.why, { n: 1, list: f.mark || f.ref }) : f.why })), r.failed.length > 20 ? tr('xch.in.done.more', { n: r.failed.length - 20 }) : null, tr('xch.in.done.next')].filter(Boolean);
      print(said); xchDialog(ctx, { title: tr('xch.in.done.title'), wide: false, close: tr('app.ok'), foot: [], body: [el('ul', { className: 'dc-bg-notes', dataset: { xchPlaced: '' } }, ...rows.map((t) => el('li', {}, t))), notes.length ? el('details', {}, el('summary', {}, tr('xch.in.notes')), el('ul', { className: 'dc-bg-notes' }, ...notes)) : null] });
    }
  }
  return { read };
}
