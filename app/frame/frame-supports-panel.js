/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-supports-panel.js — the "Supports" block of the analysis panel: put one at the start, the end or any place of the selected members, and the list of all that were put by hand, each
 * with its place, what it holds and Remove; one that found no place says so. What each kind holds: frame-supports.js. The base of a column is also set beside its other ends (endsBlock).
 *
 *   supportsPanel(ui) → { block(frame) → node }      frame: the frame as it is now, or null
 *   ui = { el, t, C, host, head, btn, link, sel, field, note, table, td, current, change, rerender, nameOf, lenText, lenNum, ptText, parse(text) → mm | NaN, mark }
 *   host.pointOn(id, a) → [x, y, z] | null: a place of a member; an app that has it shows this block
 */
import { KINDS, DOF, NEAR, fixOf, kindOf, alongOf, turnsFree, putSupport, samePlace } from './frame-supports.js';

export function supportsPanel({ el, t, C, host, head, btn, link, sel, field, note, table, td, current, change, rerender, nameOf, lenText, lenNum, ptText, parse, mark }) {
  const form = { where: 'start', a: '', kind: 'pinned' };
  const along = (id) => { const m = host.member(id); return m ? alongOf(m.start, m.end) : -1; }, reach = (id) => host.memberReach?.(id) ?? host.memberLength?.(id) ?? null;
  const kindName = (k) => t('frame.sup.k-' + k.toLowerCase());

  /** A support of a kind at a place of a member: 'start', 'end' or mm from its start; null when it is past the end. */
  function make(id, where, kind) {
    const m = host.member(id), L = reach(id); let end = where === 'start' || where === 'end' ? where : null;
    if (!end) { if (!(where >= 0) || L === null || where > L + 0.5) return null; if (where <= NEAR) end = 'start'; else if (where >= L - NEAR) end = 'end'; }
    return { at: end ? [...m[end]] : host.pointOn(id, where), fix: fixOf(kind, along(id)), on: end ? { member: id, end } : { member: id, a: where } };
  }
  function add(ids) {
    const a = form.where === 'at' ? parse(form.a) : form.where, made = ids.map((id) => make(id, a, form.kind)), k = made.indexOf(null);
    if (k >= 0) { host.print(t('frame.ui.load-bad-at', { L: lenText(reach(ids[k]) ?? 0) })); return; }
    if (form.kind === 'free' && made.some((s) => s.on.end === undefined)) { host.print(t('frame.sup.free-end')); return; }
    change(t('frame.sup.undo-add'), (x) => { for (const s of made) x.supports = putSupport(x.supports, s); });
    host.print(t('frame.sup.added', { n: made.length, kind: kindName(form.kind), list: made.slice(0, 6).map((s) => nameOf(s.on.member) + ' ' + ptText(s.at)).join('; ') + (made.length > 6 ? ' …' : '') }) + (made.some((s) => turnsFree(form.kind, along(s.on.member))) ? ' ' + t('frame.sup.skew') : ''));
  }
  function putForm(ids) {
    if (!ids.length) return note(t('frame.sup.pick'), { 'data-fa-sup-pick': '' });
    const one = ids.length === 1 ? host.member(ids[0]) : null, at = (end) => t('frame.sup.at-' + end) + (one ? ' ' + ptText(one[end]) : '');
    return el('div', { className: 'fa-row', 'data-fa-sup-form': '' }, el('span', { className: 'fa-lead' }, one ? t('frame.sup.on', { name: one.label }) : t('frame.sup.on-many', { n: ids.length })),
      field(t('frame.sup.where'), sel(form.where, [['start', at('start')], ['end', at('end')], ['at', t('frame.sup.at-place')]], (v) => { form.where = v; rerender(); }, { 'data-fa-sup': 'where' })),
      form.where === 'at' ? field(t('frame.sup.from-start') + ' (' + mark + ')', el('input', { type: 'text', inputMode: 'decimal', className: C.input + ' fa-factor', value: form.a, 'data-fa-sup': 'a', oninput: (e) => { form.a = e.target.value; } })) : null,
      field(t('frame.sup.kind'), sel(form.kind, KINDS.filter((k) => k !== 'free' || form.where !== 'at').map((k) => [k, kindName(k)]), (v) => { form.kind = v; }, { 'data-fa-sup': 'kind' })),
      btn(t('frame.sup.add'), () => add(ids), { 'data-fa-sup-add': '' }));
  }

  function row(s, i, why) {
    const id = s.on?.member, m = id ? host.member(id) : null, mid = s.on?.a !== undefined, dir = m ? along(id) : -1, kind = s.k ? 'spring' : kindOf(s.fix, dir);
    const put = (fn) => change(t('frame.sup.undo-change'), (x) => { fn(x.supports[i]); });
    const place = !mid ? (s.on ? t('frame.sup.at-' + s.on.end) + ' ' : '') + ptText(s.at)
      : el('span', {}, el('input', { type: 'text', inputMode: 'decimal', className: C.input + ' fa-factor', value: lenNum(s.on.a), 'aria-label': t('frame.sup.from-start') + ' · ' + nameOf(id), 'data-fa-sup-a': String(i), onchange: (e) => {
        const v = parse(e.target.value), q = make(id, v, 'pinned'); if (!q) { host.print(t('frame.ui.load-bad-at', { L: lenText(reach(id) ?? 0) })); rerender(); return; }
        if (current().supports.some((o, k) => k !== i && samePlace(o, q))) { host.print(t('frame.sup.taken')); rerender(); return; }
        put((o) => { o.at = q.at; o.on = q.on; });
      } }), ' ' + mark + ' ' + ptText(s.at));
    const names = DOF.map((_, d) => t('frame.dof.' + d)), held = names.filter((_, d) => s.fix[d]);
    return el('tr', { 'data-fa-sup-row': String(i), 'data-fa-of': JSON.stringify(s.on || s.at), ...(why ? { 'data-fa-sup-why': why.kind } : {}) },
      td(m ? link(nameOf(id), () => host.select(id)) : id || '–'),
      el('td', {}, place, why ? el('p', { className: 'fa-warn' }, why.text) : null),
      el('td', {}, sel(kind, [...KINDS.filter((k) => k !== 'free' || !mid).map((k) => [k, kindName(k)]), ...(kind === 'own' || kind === 'spring' || (mid && kind === 'free') ? [[kind, kindName(kind)]] : [])], (v) => { if (v !== 'own' && v !== 'spring') put((o) => { o.fix = fixOf(v, dir); delete o.k; }); }, { 'aria-label': t('frame.sup.kind') + ' · ' + nameOf(id || ''), 'data-fa-sup-kind': String(i) }),
        el('details', { className: 'fa-held', 'data-fa-sup-holds': String(i) }, el('summary', {}, held.length ? t('frame.sup.holds', { list: held.join(', ') }) : t('frame.sup.holds-none')),
          ...names.map((name, d) => el('label', { className: 'fa-check' }, el('input', { type: 'checkbox', checked: !!s.fix[d], 'data-fa-sup-dof': i + ':' + d, onchange: (e) => { const on = e.target.checked; put((o) => { o.fix[d] = on; if (on && o.k) { o.k[d] = 0; if (!o.k.some((v) => v > 0)) delete o.k; } }); } }), ' ' + name)))),
      el('td', {}, link(t('frame.ui.remove'), () => change(t('frame.sup.undo-remove'), (x) => { x.supports.splice(i, 1); }), { 'data-fa-sup-remove': String(i), 'aria-label': t('frame.ui.remove') + ' · ' + nameOf(id || '') })));
  }

  function block(frame) {
    const a = current(), ids = host.selection().filter((id) => host.member(id)), lost = new Map((frame?.lost || []).filter((q) => q.support !== undefined).map((q) => [q.support, q]));
    const why = (s, i) => { const q = lost.get(i); if (q) return { kind: q.kind, text: t('frame.lost.' + q.kind, { member: q.member ? nameOf(q.member) : '', at: q.at ? ptText(q.at) : '', a: q.a !== undefined ? lenText(q.a) : '', L: q.L ? lenText(q.L) : '' }) }; return frame?.left?.supports.includes(i) ? { kind: 'left', text: t('frame.sup.left') } : null; };
    return el('div', { className: C.block + ' fa-supports', 'data-fa-supports': '', tabIndex: -1 }, head(t('frame.sup.h')), note(t('frame.sup.about')), putForm(ids),
      a.supports.length ? table([t('frame.ui.col-member'), t('frame.sup.where'), t('frame.sup.kind'), ''], [], a.supports.map((s, i) => row(s, i, why(s, i))), { 'data-fa-sup-table': '' }) : note(t('frame.sup.none')));
  }
  return { block };
}
