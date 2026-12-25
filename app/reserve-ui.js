/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve-ui.js — reserving pieces for a time (reserve.js) in a window that works on the shop's server (central.js): from the right button's menu, the properties of what is picked and the window of the server. It asks the server,
 * which decides; what it shows is what the server has told every window. Loaded with central-ui.js.
 *
 *   mountReserve(app, C, { root, print, again })       C: central.js; again(): draws the properties again
 *   C.reserveMenu(refs) → entries for the menu of the right button       C.reserveProps(refs, body): puts it in the properties, at the top when somebody has what is picked       C.reserveRows(btn) → what stands in the window of the server
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { HOURS, keyOf, mayTouch, onWhat, pieces, together } from './reserve.js';
import { ReserveLayer, lookOf } from './reserve-view.js';
import { until, long, resErr, takenLines, notLines, say } from './reserve-words.js';

const LIST = { member: 'members', footing: 'footings', stair: 'stairs', rc: 'rc/elements' }, ON = { conn: 'connections', weld: 'welds' }, SOON = 30 * 60e3;

export function mountReserve(app, C, { root, print, again = () => {} }) {
  const view = app.view, layer = view ? (view.reserveLayer = new ReserveLayer(view)) : null, base = '/api/p/' + C.project + '/reserve', small = (label, onclick, key, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { reserveDo: key }, onclick }, label);
  const said = new Set(), now = () => C.serverNow(), live = () => C.held.list.filter((r) => now() < r.until), may = () => !!C.rights?.includes('detail');
  const keys = (refs) => (refs || []).filter((r) => Object.hasOwn(LIST, r.kind)).map((r) => keyOf(LIST[r.kind], r.id));
  /** Those that hold what is picked: of a joint or a weld, who has a piece it is on. */
  function holding(refs) {
    const out = new Map(), take = (k) => { const r = C.held.of(k, now()); if (r) out.set(r.id, r); }; for (const k of keys(refs)) take(k);
    for (const r of (refs || []).slice(0, 200)) if (Object.hasOwn(ON, r.kind)) { const x = (app.model.state[ON[r.kind]] || []).find((c) => c.id === r.id); if (x) for (const [k] of onWhat(app.model.state, ON[r.kind], x)) take(k); }
    return [...out.values()];
  }
  const line = (r) => (r.u === C.user ? t('reserve.line.own', { until: until(r.until, now()) }) : t('reserve.line', { by: r.by || t('live.someone'), until: until(r.until, now()) })) + (r.note ? ' · ' + r.note : '');
  const run = async (path, body) => (await C.post(base + path, body)).json();
  const tried = async (f, done) => { try { const r = await f(); print(done(r)); } catch (e) { print(resErr(e)); } };
  const giveBack = (r, ids = null) => tried(() => run('/' + r.id + (ids ? '/give' : '/end'), ids ? { ids } : {}), () => t('reserve.given', { n: pieces(ids ? ids.filter((k) => r.ids.includes(k)) : r.ids) }));

  async function ask(refs) {
    const groups = together(app.model.state, keys(refs)), ids = groups.flat(); if (!ids.length) return print(t('central.err.res-none'));
    let people = []; try { people = (await (await C.get(base)).json()).people || []; } catch { /* the server says it when it is asked */ }
    const hours = el('select', { className: 'dc-select', id: 'dc-res-hours' }, ...HOURS.map((h) => el('option', { value: String(h), selected: h === 8 }, long(h)))), note = el('input', { type: 'text', className: 'dc-input', id: 'dc-res-note', maxLength: 120 }), rest = el('div', { className: 'dc-reserve-taken', role: 'status' });
    const with_ = people.map((p) => { const c = el('input', { type: 'checkbox', value: p.id }); return el('label', { className: 'dc-tick' }, c, ' ', p.name); });
    const go = async (others = false) => {
      rest.replaceChildren(); d.tell('');
      try {
        const r = await run('', { ids, hours: Number(hours.value), note: note.value, with: with_.map((l) => l.querySelector('input')).filter((c) => c.checked).map((c) => c.value), rest: others });
        d.close(true); print([say('reserve.done', { n: r.n, until: until(r.until, now()) }), ...notLines(r)].join(' '));
      } catch (e) {
        d.tell(resErr(e)); if (e.code !== 'res-taken') return; const m = e.more || {}, l = takenLines(m, now()), rs = [...new Set((m.taken || []).map((x) => x.rs).filter(Boolean))];
        rest.replaceChildren(l.length ? el('ul', { className: 'dc-central-list' }, ...l.map((s) => el('li', {}, s)), m.takenN > l.length ? el('li', {}, t('reserve.taken.more', { n: m.takenN - l.length })) : null) : '', el('p', { className: 'dc-central-do' }, m.rest > 0 ? small(t('reserve.rest', { n: m.rest }), () => void go(true), 'rest', true) : null, ...rs.slice(0, 5).map((id) => C.held.list.find((r) => r.id === id)).filter(Boolean).map((r) => small(t('reserve.ask.of', { by: r.by }), () => void askFor(r), 'ask'))));
      }
    };
    const d = openDialog(root, { title: t('reserve.title'), body: [el('p', {}, t('reserve.what', { n: pieces(ids) })), pieces(ids) > keys(refs).length ? el('p', { className: 'dc-note' }, t('reserve.welded')) : null, el('p', {}, t('reserve.text')), el('p', {}, el('label', { for: 'dc-res-hours' }, t('reserve.hours.label')), ' ', hours), el('p', {}, el('label', { for: 'dc-res-note' }, t('reserve.note')), note),
      with_.length ? el('fieldset', { className: 'dc-reserve-with' }, el('legend', {}, t('reserve.with')), ...with_) : null, rest], buttons: [[null, t('app.ask.cancel')], [() => void go(), t('reserve.do'), true]] });
    d.dlg.dataset.reserve = ''; hours.focus();
  }
  function longer(r) {
    const hours = el('select', { className: 'dc-select', id: 'dc-res-longer' }, ...HOURS.map((h) => el('option', { value: String(h), selected: h === 8 }, long(h))));
    const d = openDialog(root, { title: t('reserve.longer'), body: [el('p', {}, line(r)), el('p', {}, t('reserve.longer.text')), el('p', {}, el('label', { for: 'dc-res-longer' }, t('reserve.longer.label')), ' ', hours)], buttons: [[null, t('app.ask.cancel')], [async () => { try { const q = await run('/' + r.id + '/longer', { hours: Number(hours.value) }); d.close(true); print([say('reserve.longer.done', { until: until(q.until, now()) }), ...notLines(q)].join(' ')); } catch (e) { d.tell(resErr(e)); } }, t('reserve.longer.do'), true]] });
    d.dlg.dataset.reserveLonger = '';
  }
  function askFor(r) {
    const note = el('input', { type: 'text', className: 'dc-input', id: 'dc-res-ask', maxLength: 120 });
    const d = openDialog(root, { title: t('reserve.ask.title', { by: r.by }), body: [el('p', {}, line(r)), el('p', {}, t('reserve.ask.text', { by: r.by })), el('p', {}, el('label', { for: 'dc-res-ask' }, t('reserve.note')), note)], buttons: [[null, t('app.ask.cancel')], [async () => { try { await run('/' + r.id + '/ask', { note: note.value }); d.close(true); print(t('reserve.ask.done', { by: r.by })); } catch (e) { d.tell(resErr(e)); } }, t('reserve.ask.do'), true]] });
    d.dlg.dataset.reserveAsk = ''; note.focus();
  }
  function letIn(r) {
    void (async () => { let people = []; try { people = (await (await C.get(base)).json()).people || []; } catch (e) { return print(resErr(e)); }
      const ticks = people.map((p) => { const c = el('input', { type: 'checkbox', value: p.id, checked: r.with.some((w) => w.u === p.id) }); return el('label', { className: 'dc-tick' }, c, ' ', p.name); });
      const d = openDialog(root, { title: t('reserve.with'), body: [el('p', {}, line(r)), el('p', {}, t('reserve.with.text')), ticks.length ? el('div', { className: 'dc-reserve-with' }, ...ticks) : el('p', {}, t('reserve.with.none'))], buttons: [[null, t('app.ask.cancel')], [async () => { try { await run('/' + r.id + '/with', { with: ticks.map((l) => l.querySelector('input')).filter((c) => c.checked).map((c) => c.value) }); d.close(true); print(t('reserve.with.done')); } catch (e) { d.tell(resErr(e)); } }, t('reserve.with.do'), true]] }); d.dlg.dataset.reserveWith = ''; })();
  }

  const online = () => C.status === 'on';
  C.reserveMenu = (refs) => {
    if (!C.rights) return []; const ks = keys(refs), held = holding(refs), own = held.filter((r) => r.u === C.user), others = held.filter((r) => !mayTouch(r, C.user)), free = ks.some((k) => C.held.of(k, now())?.u !== C.user); if (!ks.length && !held.length) return [];
    return [null, ...(may() && ks.length && free ? [{ id: 'reserve', label: t('reserve.menu'), run: () => void ask(refs), off: !online() }] : []), ...own.slice(0, 3).map((r) => { const l = together(app.model.state, ks).flat().filter((k) => r.ids.includes(k)), all = !l.length || l.length === r.ids.length; return { id: 'reserve-end', label: all ? t('reserve.end') : t('reserve.end.some', { n: pieces(l) }), run: () => void giveBack(r, all ? null : l), off: !online() }; }), ...others.slice(0, 3).filter((r) => may() && !r.asked.some((p) => p.u === C.user)).map((r) => ({ id: 'reserve-ask', label: t('reserve.ask.of', { by: r.by }), run: () => askFor(r), off: !online() }))];
  };
  const swatch = (r) => { const L = lookOf(C.held.list).get(r.u); return L ? el('span', { className: 'dc-reserve-who', style: `background:${L.color}`, 'aria-hidden': 'true' }, L.letters) : null; };
  const buttons = (r) => { if (!online()) return null; const own = r.u === C.user; return el('div', { className: 'dc-central-do' }, ...[own ? [small(t('reserve.end'), () => void giveBack(r), 'end'), small(t('reserve.longer.menu'), () => longer(r), 'longer'), small(t('reserve.with.menu'), () => letIn(r), 'with')] : !mayTouch(r, C.user) && may() ? r.asked.some((p) => p.u === C.user) ? [el('span', { className: 'dc-note' }, t('reserve.asked.own')), small(t('reserve.unask'), () => void tried(() => run('/' + r.id + '/unask', {}), () => t('reserve.unasked')), 'unask')] : small(t('reserve.ask'), () => askFor(r), 'ask') : r.u !== C.user && mayTouch(r, C.user) ? el('span', { className: 'dc-note' }, t('reserve.in')) : null].flat()); };
  C.reserveProps = (refs, body) => {
    if (!refs?.length || !C.rights) return; const l = holding(refs), ks = keys(refs), free = ks.length && may() && online() && ks.some((k) => !C.held.of(k, now())); if (!l.length && !free) return;
    body[l.length ? 'unshift' : 'push'](el('div', { className: 'dc-reserve' + (l.length ? ' is-held' : ''), dataset: { reserveProps: '' } }, ...l.slice(0, 5).map((r) => el('div', {}, el('p', { className: 'dc-reserve-line' }, swatch(r), line(r)), buttons(r))), l.length > 5 ? el('p', { className: 'dc-note' }, t('reserve.more', { n: l.length - 5 })) : null, free ? el('p', { className: 'dc-central-do' }, small(t('reserve.menu'), () => void ask(refs), 'reserve')) : null));
  };
  C.reserveRows = () => { const l = live(); return l.length ? [el('h3', {}, t('reserve.list', { n: l.length })), el('ul', { className: 'dc-reserve-list', tabIndex: 0 }, ...l.slice(0, 50).map((r) => el('li', {}, el('span', { className: 'dc-reserve-line' }, swatch(r), line(r), ' (' + t('reserve.pieces', { n: pieces(r.ids) }) + ')' + (r.asked.length && r.u === C.user ? ' · ' + t('reserve.asked.by', { list: r.asked.map((p) => p.by).join(', ') }) : '')), buttons(r)))), l.length > 50 ? el('p', {}, t('reserve.more', { n: l.length - 50 })) : ''] : []; };

  // ---- in the view: on and off, only while there is something to see ----
  const fit = document.querySelector('[data-act="fit"].dc-vbtn'), eye = el('button', { type: 'button', className: 'dc-vbtn btn-icon-cc', hidden: true, title: t('reserve.view'), 'aria-pressed': 'true', dataset: { reserveView: '' }, onclick: () => { const on = eye.getAttribute('aria-pressed') !== 'true'; eye.setAttribute('aria-pressed', String(on)); layer?.show(on); print(t(on ? 'reserve.view.on' : 'reserve.view.off')); } }, el('i', { className: 'bi bi-person-lock', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('reserve.view'))); fit?.before(eye);
  let was = null, stamp = '', propsAt = '';
  function look() {
    const l = live(), s = l.map((r) => [r.id, r.until, r.ids.length, r.asked.length, r.with.length].join('/')).join(' ') + '|' + C.status + '|' + (C.rights || []).join(); if (was === C.held.list && s === stamp) return; was = C.held.list; stamp = s;
    eye.hidden = !l.length; layer?.set(l, C.user); const p = holding(app.selected).map((r) => r.id + r.until + r.asked.length + r.with.length).join() + C.status + may(); if (p !== propsAt) { propsAt = p; again(); }
  }
  /** Half an hour before one of his ends it is said once, with what can be done. */
  function warn() { for (const r of C.held.list) if (r.u === C.user && r.until - now() < SOON && r.until > now() && r.until - r.from > SOON && !said.has(r.id + r.until)) { said.add(r.id + r.until); print(say('reserve.soon', { n: pieces(r.ids), until: until(r.until, now()) })); C.note(say('reserve.soon', { n: pieces(r.ids), until: until(r.until, now()) })); } }
  C.on(look); const timer = setInterval(() => { look(); warn(); }, 15e3); timer.unref?.(); look();
}
