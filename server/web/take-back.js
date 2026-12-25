/* SPDX-License-Identifier: Apache-2.0 */
/**
 * take-back.js — taking changes back (server/web/): a person chooses which edits, of whom and from when to when, sees what that would change (plan-view.js), and only then says yes. What the others did stays.
 *
 *   await takeBack(project, again, { q })      again(): draws the page anew when something was done      q: the edit that joined a copy: that one, without choosing      qs: these, chosen in the history (history.js)
 */
import { el, put, t, api, btn, field, dialog, status, errText, when } from './parts.js';
import { planView, didList } from './plan-view.js';

export async function takeBack(id, again, { q = null, qs: given = null } = {}) {
  const box = el('div', {}), pick = el('div', {}), V = planView(box, id, { undo: true }), ticked = new Set(), base = 'p/' + id + '/takeback', button = () => box.closest('form')?.querySelector('[type=submit]'); let shown = [], asked = 0;
  const who = el('select', { onchange: () => void load() }), time = () => el('input', { type: 'datetime-local', onchange: () => void load() }), from = time(), to = time(), joined = el('input', { type: 'checkbox', onchange: () => void load() }), rows = el('div', {}), count = el('p', { className: 'note', role: 'status' }), said = el('p', { className: 'note' });
  const iso = (v, end) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(+d) ? new Date(+d + (end ? 59999 : 0)).toISOString() : ''; };
  const tell = () => { count.textContent = t('central.undo.ticked', { n: ticked.size }); };
  async function load() {
    const n = ++asked; let r; try { r = await api(base + '/list', { u: who.value, from: iso(from.value), to: iso(to.value, true), join: joined.checked }); } catch (e) { if (n === asked) put(rows, el('p', { className: 'say' }, errText(e))); return; } if (n !== asked) return;
    const was = who.value; put(who, el('option', { value: '' }, r.every ? t('central.undo.everybody') : t('central.undo.own')), ...(r.every ? r.people.map((p) => el('option', { value: p.u }, `${p.name || '—'} (${p.n})`)) : [])); who.value = r.people.some((p) => p.u === was) ? was : ''; who.disabled = !r.every;
    shown = r.edits; ticked.clear(); const boxes = [];   // only what is seen is chosen
    const row = (e) => { const c = el('input', { type: 'checkbox', value: String(e.q), 'aria-label': t('central.undo.tick', { by: e.by || '—', at: when(e.at) }), onchange: () => { if (c.checked) ticked.add(e.q); else ticked.delete(e.q); tell(); } }); boxes.push([c, e]); return el('tr', { dataset: { q: String(e.q) } }, el('td', {}, c), el('td', {}, when(e.at)), el('td', {}, e.by || '—'), el('td', {}, ...[e.join || e.undid ? el('strong', {}, e.label || t('central.join.label')) : null, ...(e.did?.length ? didList(e.did, e.things) : e.join || e.undid ? [] : [e.label || '—']), e.taken ? el('div', { className: 'note' }, t(e.taken.part ? 'central.undo.taken.part' : 'central.undo.taken', { by: e.taken.by || '—', at: when(e.taken.at) })) : null].filter(Boolean))); };
    const all = (on) => { for (const [c, e] of boxes) { c.checked = on; if (on) ticked.add(e.q); else ticked.delete(e.q); } tell(); };
    put(rows, shown.length ? [el('div', { className: 'foot start' }, btn(t('central.undo.tick.all'), () => all(true), { key: 'tick-all' }), btn(t('central.undo.tick.none'), () => all(false), { key: 'tick-none' })), el('div', { className: 'scroll tall', tabIndex: 0, role: 'region', 'aria-label': t('central.v.edits') }, el('table', {}, el('thead', {}, el('tr', {}, ...[t('central.undo.pick'), t('central.when'), t('central.who'), t('central.what')].map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...shown.map(row))))] : el('p', {}, t('central.undo.empty')));
    said.textContent = [r.more ? t('central.undo.list.more', { n: shown.length }) : '', r.stop && r.first ? t('central.undo.first.' + r.stop, { at: when(r.first) }) : r.stop === 'whole' ? t('central.undo.first.whole.none') : ''].filter(Boolean).join(' '); tell();
  }
  const choose = () => { V.reset(); put(box, pick); const b = button(); if (b) b.textContent = t('central.join.look'); };
  const see = async (qs) => { const r = await api(base, { qs }); V.show(r); if (q === null && !given) box.prepend(btn(t('central.undo.other'), choose, { key: 'other' })); };
  put(pick, el('div', { className: 'filters' }, field(t('central.join.f.by'), who), field(t('central.undo.from'), from), field(t('central.undo.to'), to), el('label', { className: 'check' }, joined, ' ', t('central.undo.joined'))), rows, count, said);
  const wait = dialog({ wide: true, title: t(q === null ? 'central.undo.title' : 'central.undo.copy.title'), ok: t('central.join.look'), body: [el('p', {}, t('central.undo.text')), box], submit: async (say) => {
    if (V.plan) return V.join(say);
    const qs = given || (q === null ? [...ticked] : [q]); if (!qs.length) { say(t('central.err.back-none')); return false; }
    say(t('central.wait')); try { await see(qs); } finally { say(''); } return false;
  } });
  const set = given || (q === null ? null : [q]); if (!set) { put(box, pick); void load(); } else { put(box, el('p', {}, t('central.wait'))); see(set).catch((e) => put(box, el('p', { className: 'say' }, errText(e)))); }
  const done = await wait; if (done) { await again(); status(done.things ? t('central.undo.done', { n: done.things }) : t('central.undo.nothing')); }
}
