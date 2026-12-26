/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-ui.js — what a window shows of the shop's server it works on (central.js): one button in the bar at the top that says whether the work is on the server, and its window: who is in, what
 * one may do here, what waits, what was put back and why, a copy to take away, a version with a name. Made only in such a window.
 *
 *   mountCentral(app, central, { root, fileHost, print, cover })      coverUp(root, name) → { say(text), done(), gone } while the project is on its way
 */
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { sortsText, mayText } from './central-words.js';
import { mountReserve } from './reserve-ui.js';
import { mountAsks } from './asks-ui.js';

const ICON = { on: 'bi-cloud-check', going: 'bi-cloud-arrow-up', away: 'bi-cloud-slash', out: 'bi-cloud-slash', joining: 'bi-cloud' };
/** What a person may do, in words. */
export const rightsText = (C) => (C.rights ? mayText(C) : '');
/** Why the server did not do it, in words. */
const errText = (e) => { const k = 'central.err.' + (e?.code || (e instanceof TypeError ? 'net' : 'failed')); return t(has(k) ? k : 'central.err.failed', { n: 0, why: '' }); };
const FINAL = { removed: 'removed', kept: 'kept', left: 'left', version: 'version', 'room-closed': 'damaged' };
export function statusText(C) {
  if (C.status === 'on') return C.waiting ? t('central.state.going', { n: C.waiting }) : t('central.state.on');
  if (C.status === 'away') return t(['signin', 'off'].includes(C.reason) ? 'central.state.' + C.reason : 'central.state.away') + (C.waiting ? ' ' + t(C.unkept ? 'central.state.unkept' : 'central.state.waits', { n: C.waiting }) : '');
  if (C.status === 'out') return t('central.state.' + (FINAL[C.reason] || 'other'), { name: C.name });
  return t('central.state.joining');
}

/** Until the project is here the window has only a new, empty model: it is covered, so that nobody takes it for the project or draws in it. */
export function coverUp(root, name) {
  const wait = el('div', { className: 'dc-central-wait', role: 'status', dataset: { centralWait: '' } }, el('strong', {}, t('central.wait.open', { name })), el('span', {}, t('central.wait.text'))), held = [...root.children].filter((k) => k.tagName !== 'DIALOG' && !k.inert);
  const hold = (e) => { if (e.target.closest?.('dialog, .app-bar')) return; e.stopPropagation(); if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^(Tab|F\d+)$/.test(e.key)) e.preventDefault(); };   // the keys of the program
  for (const k of held) k.inert = true; root.append(wait); addEventListener('keydown', hold, true);
  const c = { gone: false, say: (text) => wait.replaceChildren(el('strong', {}, name), el('span', {}, text)), done() { c.gone = true; wait.remove(); for (const k of held) k.inert = false; removeEventListener('keydown', hold, true); } }; return c;
}

const LISTS = { member: 'members', conn: 'connections', footing: 'footings', stair: 'stairs', rc: 'rc/elements', weld: 'welds' };
/** The one thing that is picked, as the history of the project names it (server/history.mjs), or ''. */
export const picked = (l) => (l?.length === 1 && Object.hasOwn(LISTS, l[0].kind) ? LISTS[l[0].kind] + '/#' + l[0].id : '');

export function mountCentral(app, C, { root, fileHost, print, again = () => {}, cover = { gone: true } }) {
  const icon = el('i', { className: 'bi bi-cloud', 'aria-hidden': 'true' }), word = el('span', { className: 'app-bar-btn-label' }), button = el('button', { type: 'button', className: 'app-bar-btn dc-central', dataset: { central: '' }, 'aria-haspopup': 'dialog', onclick: () => open() }, icon, word);
  const bar = document.querySelector('.app-bar'); if (!bar) return;
  bar.insertBefore(button, bar.querySelector('.app-bar-links, .app-bar-btn, .app-bar-fs'));
  let shown = null, told = '', soon = 0; mountReserve(app, C, { root, print, again }); mountAsks(app, C, { root, print, open: () => open(), shut: () => shown?.close(null) });
  const btn = (label, onclick, key, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { centralDo: key }, onclick }, label);
  const save = (data, name) => fileHost.save({ target: null, data, name, types: [{ description: 'DetailCraft', extensions: ['.detailcraft'] }] });
  const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}`; };
  const file = (more = '') => C.name.replace(/[\\/:*?"<>|]/g, '_') + (more ? ' ' + more : '') + '.detailcraft';

  async function takeCopy() {
    try { const r = await C.post('/api/p/' + C.project + '/copy', {}), s = await save(await r.text(), file(stamp())); if (s.ok) print(t('central.copy.done')); }
    catch (e) { print(errText(e)); }
  }
  async function keep() {
    const input = el('input', { type: 'text', className: 'dc-input', maxLength: 120, id: 'dc-central-label' });
    const d = openDialog(root, { title: t('central.keep.title'), body: [el('p', {}, t('central.keep.text')), el('p', {}, el('label', { for: 'dc-central-label' }, t('central.keep.name')), input)], buttons: [[null, t('app.ask.cancel')], [async () => { if (!input.value.trim()) { d.tell(t('central.keep.empty')); input.focus(); return; } try { await C.post('/api/p/' + C.project + '/keep', { label: input.value.trim() }); d.close(true); print(t('central.keep.done', { name: input.value.trim() })); } catch (e) { d.tell(errText(e)); } }, t('central.keep.do'), true]] });
    input.focus();
  }
  /** The question before a large delete (central-hold.js): Cancel is chosen at first, and closing the window is a no. */
  C.answerWith((W) => {
    const d = openDialog(root, { title: t('central.big.title'), body: [el('p', {}, t(W.g === 'joints' ? 'central.big.text.joints' : 'central.big.text', { n: W.n, of: W.of, list: sortsText(W.sorts) })), W.earlier ? el('p', {}, t('central.big.earlier', { n: W.earlier })) : null, el('p', {}, t('central.big.kept'))], buttons: [[false, t('app.ask.cancel'), true], [true, t('central.big.do')]] });
    d.dlg.dataset.centralBig = ''; d.dlg.querySelector('.dc-dlg-foot button').focus();
    return { done: d.done, close: () => d.close(false) };
  });
  function open() {
    if (shown) return;
    const body = el('div', { className: 'dc-central-body' }), d = shown = openDialog(root, { title: C.name, body: [body], buttons: [[null, t('note.close'), true]] });
    d.dlg.dataset.centralWindow = ''; d.fill = () => body.replaceChildren(...rows());
    d.fill(); d.done.then(() => { shown = null; C.askSeen(); });
  }
  function rows() {
    const out = [el('p', { className: 'dc-central-say', dataset: { centralState: C.status } }, statusText(C))], left = C.leftover(), one = picked(app.selected);
    if (C.status === 'out') {
      if (C.reason === 'kept' && left) out.push(el('p', {}, t('central.kept.what', { n: left.pending.length, at: new Date(left.at).toLocaleString(document.documentElement.lang) })), el('p', { className: 'dc-central-do' }, left.copy ? btn(t('central.mine.save'), async () => { if ((await save(left.copy, file(stamp()))).ok) print(t('central.mine.saved')); }, 'save-left', true) : null, btn(t('central.kept.forget'), async () => { await C.dropLeft(); C.again(); }, 'forget')));
      else out.push(el('p', { className: 'dc-central-do' }, btn(t('central.again'), () => C.again(), 'again', true)));
    }
    if (C.notice && C.status !== 'out') out.push(el('p', { dataset: { centralNotice: '' } }, C.notice));
    if (C.reason === 'signin') out.push(el('p', {}, el('a', { href: '/?p=' + C.project, target: '_blank', rel: 'noopener' }, t('central.signin.link'))));
    if (C.rights) out.push(el('p', {}, rightsText(C)));
    if (C.status !== 'out') out.push(el('p', {}, C.people.length ? t('central.people', { list: [...new Set(C.people)].join(', ') }) : t('central.people.none')));
    out.push(...C.askRows(), ...C.reserveRows());
    if (C.others) out.push(el('p', {}, t('central.more', { n: C.others }), ' ', btn(t('central.more.do'), () => C.again(), 'more')));
    if (C.told.length) out.push(el('h3', {}, t('central.told', { n: C.told.length })), el('ul', { className: 'dc-central-list', tabIndex: 0, dataset: { centralTold: '' } }, ...C.told.slice(0, 50).map((r) => el('li', {}, r.text))), C.refused.length ? '' : el('p', { className: 'dc-central-do' }, btn(t('central.refused.clear'), () => { C.clearRefused(); shown?.fill(); }, 'clear')));
    if (C.refused.length) {
      out.push(el('h3', {}, t('central.refused', { n: C.refused.length })), el('ul', { className: 'dc-central-list', tabIndex: 0 }, ...C.refused.slice(0, 50).map((r) => el('li', {}, r.text))), ...C.askDo());
      const mine = C.copyOfMine();
      if (mine) out.push(el('p', {}, t('central.mine.text')));
      out.push(el('p', { className: 'dc-central-do' }, mine ? btn(t('central.mine.save'), async () => { if ((await save(mine, file(stamp()))).ok) print(t('central.mine.saved')); }, 'save-mine') : null, btn(t('central.refused.clear'), () => { C.clearRefused(); shown?.fill(); }, 'clear')));
    }
    out.push(el('p', { className: 'dc-central-do' }, C.status === 'on' ? btn(t('central.copy'), takeCopy, 'copy') : null, C.status === 'on' && C.rights?.length ? btn(t('central.keep'), keep, 'keep') : null, el('a', { className: 'btn-line btn-sm-dc', href: '/?p=' + C.project, target: '_blank', rel: 'noopener', dataset: { centralDo: 'project' } }, t('central.page')), one ? el('a', { className: 'btn-line btn-sm-dc', href: '/?p=' + C.project + '&piece=' + encodeURIComponent(one), target: '_blank', rel: 'noopener', dataset: { centralDo: 'history' } }, t('central.hist.of-piece')) : null));
    return out;
  }
  function draw() {
    const going = C.status === 'on' && C.waiting > 0, key = going ? 'going' : C.status, n = new Set(C.people).size;
    // an edit is answered at once: the word changes only when it takes longer, so it does not flicker
    icon.className = 'bi ' + ICON[key]; button.dataset.state = key;
    word.textContent = t('central.bar.' + key, { n: C.waiting }) + (n && C.status === 'on' ? ' · ' + t('central.bar.people', { n }) : '') + C.askCount();
    button.title = C.name + '. ' + statusText(C);
    shown?.fill();
    if ((C.status === 'away' || C.status === 'out') && told !== C.status + C.reason) { told = C.status + C.reason; print(statusText(C)); if (C.status === 'out' && C.reason !== 'left' && !shown) open(); }
    if (C.status === 'on') { if (told) print(t('central.state.again')); told = ''; }
  }
  const here = () => { if (cover.gone) return; if (C.status === 'on') { cover.done(); print(t('central.opened', { name: C.name, n: app.model.state.members.length })); } else if (C.status !== 'joining') cover.say(statusText(C)); };
  C.on(here); here();
  C.on(() => { clearTimeout(soon); if (C.status === 'on' && C.waiting) soon = setTimeout(draw, 700); else draw(); });
  draw();
}
