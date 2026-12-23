/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-diff-ui.js — what changed between a background and the revision before it: the switch that shows it in colors, how much, the places one by one, the words, the members that lie on
 * lines that are gone, and the list as a file. mountRefDiff(ctx) → { panel(r) → nodes } (ref-ui.js puts them in the card of a background that was replaced).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { place } from './ref-rec.js';
import { membersOnGone } from './ref-diff.js';

const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };   // what comes from the drawing is words, never a formula
export function mountRefDiff(ctx) {
  const { ST, print, btn } = ctx, many = 60;
  function panel(r) {
    const L = ctx.layer(), on = L?.compare === r.id, was = r.was.name || '?', out = [el('div', { className: 'dc-bg-acts' }, btn(tr(on ? 'bg.cmp.off' : 'bg.cmp.on', { was }), () => { if (!L) return; L.compare = on ? '' : r.id; L.sync(); ctx.again(); }, { on, off: !L, data: { bgCompare: '' } }),
      btn(tr('bg.cmp.forget', { was }), () => { if (L) L.compare = ''; if (ctx.change('bg.undo.forget', r, { was: undefined })) print(tr('bg.cmp.forgot')); }, { link: true, off: !!r.locked, data: { bgForget: '' } }))];
    if (!on) return out;
    const c = ctx.store.compare(r); if (!c) return [...out, el('p', { className: 'dc-note' }, tr('bg.open.reading'))];
    if (!c.diff) return [...out, el('p', { className: 'dc-bg-warn' }, c.state === 'none' ? tr('bg.cmp.none', { was }) : c.why)];
    const d = c.diff, P = place(r), at = (x, y) => P.at([x, y]).map((v) => Math.round(v)), hit = membersOnGone(ST.model.state, r, c.was, d, r.was.k);
    out.push(el('p', { dataset: { bgCounts: '' } }, el('span', { className: 'dc-bg-red' }, tr('bg.cmp.gone', { n: d.nGone })), ' · ', el('span', { className: 'dc-bg-green' }, tr('bg.cmp.added', { n: d.nAdded })), ' · ', tr('bg.cmp.words', { n: d.words.length }), ' · ', tr('bg.cmp.same', { n: d.same })));
    if (!d.nGone && !d.nAdded && !d.words.length) out.push(el('p', { className: 'dc-note' }, tr('bg.cmp.nothing')));
    if (d.shift) { const [a, b] = d.shift.map((v) => v * r.k); out.push(el('p', { className: 'dc-bg-warn', dataset: { bgShift: '' } }, tr('bg.cmp.shift', { d: Math.round(Math.hypot(a, b)) }), ' ', btn(tr('bg.cmp.shift.do'), () => { const p = P.on([r.bx, r.by]), q = P.on([r.bx + d.shift[0], r.by + d.shift[1]]); if (ctx.change('bg.undo.line', r, { x: r.x - (q[0] - p[0]), y: r.y - (q[1] - p[1]) })) print(tr('bg.cmp.shift.done')); }, { off: !!r.locked, data: { bgShiftDo: '' } }))); }
    if (d.layers.gone.length) out.push(el('p', { className: 'dc-note' }, tr('bg.cmp.layers.gone', { list: d.layers.gone.join(', ') }))); if (d.layers.added.length) out.push(el('p', { className: 'dc-note' }, tr('bg.cmp.layers.added', { list: d.layers.added.join(', ') })));
    if (hit.length) out.push(el('div', { className: 'dc-bg-warn', dataset: { bgHit: '' } }, el('p', {}, tr('bg.cmp.members', { n: hit.length }), ' ', btn(tr('bg.cmp.members.pick'), () => { ctx.setTool('select'); ctx.setSelection(hit.map((id) => ({ kind: 'member', id }))); }, { link: true, data: { bgHitPick: '' } })), el('p', { className: 'dc-note' }, hit.slice(0, 40).map((id) => ctx.member(id)).join(', ') + (hit.length > 40 ? ' …' : ''))));
    const go = (box) => () => { ctx.see?.(r); L.focus(r, box); }, rows = d.places.slice(0, many).map((p, i) => { const q = at((p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2); return el('tr', {}, el('td', {}, btn(String(i + 1), go(p.box), { link: true, data: { bgSpot: String(i) } })), el('td', {}, q.join(', ')), el('td', { className: 'n' }, String(p.gone)), el('td', { className: 'n' }, String(p.added)), el('td', { className: 'n' }, String(p.words))); });
    if (rows.length) out.push(el('details', { className: 'dc-bg-more', open: true }, el('summary', {}, tr('bg.cmp.places', { n: d.places.length + d.more })), el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['no', 'at', 'gone', 'added', 'words'].map((k, i) => el('th', { scope: 'col', className: i > 1 ? 'n' : '' }, tr('bg.cmp.col.' + k))))), el('tbody', {}, ...rows)), ...(d.places.length + d.more > many ? [el('p', { className: 'dc-note' }, tr('bg.cmp.more', { n: d.places.length + d.more - many }))] : [])));
    if (d.words.length) out.push(el('details', { className: 'dc-bg-more' }, el('summary', {}, tr('bg.cmp.words.title', { n: d.words.length })), el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['was', 'now', 'at'].map((k) => el('th', { scope: 'col' }, tr('bg.cmp.col.' + k))))), el('tbody', {}, ...d.words.slice(0, 200).map((w) => el('tr', {}, el('td', {}, w.was ?? ''), el('td', {}, w.now ?? ''), el('td', {}, btn(at(w.x, w.y).join(', '), go([w.x, w.y, w.x, w.y]), { link: true }))))))));
    out.push(el('p', {}, btn(tr('app.rep.csv'), () => {
      const line = (...v) => v.map(cell).join(','), T = [line(tr('bg.cmp.col.what'), tr('bg.cmp.col.was'), tr('bg.cmp.col.now'), 'x', 'y', 'z')];
      d.places.forEach((p, i) => (p.gone || p.added) && T.push(line(tr('bg.cmp.place', { n: i + 1 }), tr('bg.cmp.gone', { n: p.gone }), tr('bg.cmp.added', { n: p.added }), ...at((p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2)))); for (const w of d.words) T.push(line(tr('bg.cmp.word'), w.was ?? '', w.now ?? '', ...at(w.x, w.y))); for (const id of hit) { const m = ST.model.member(id); T.push(line(tr('bg.cmp.member'), ctx.member(id), '', ...m.start.map(Math.round))); }
      void ctx.download(ctx.safeName() + ' - ' + (r.name || 'drawing').replace(/[\\/:*?"<>|]+/g, '-') + '.csv', '\ufeff' + T.join('\r\n'), 'text/csv');
    }, { link: true, data: { bgCsv: '' } })));
    return out;
  }
  return { panel };
}
