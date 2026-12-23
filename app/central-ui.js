/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-ui.js — what a window shows of the shop's server it works on (central.js): one button in the bar at the top that says whether the work is on the server, and its window: who is in, what
 * one may do here, what waits, what was put back and why, a copy to take away, a version with a name. Made only in such a window.
 *
 *   mountCentral(app, central, { root, fileHost, print })
 */
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { openDialog } from './notes-dialogs.js';

const ICON = { on: 'bi-cloud-check', going: 'bi-cloud-arrow-up', away: 'bi-cloud-slash', out: 'bi-cloud-slash', joining: 'bi-cloud' };
/** What a person may do, in words. */
export function rightsText(C) {
  if (!C.rights) return '';
  const what = C.rights.length ? C.rights.map((r) => t('central.right.' + r)).join(', ') : t('central.right.look');
  return t('central.may', { what }) + (C.phases ? ' ' + t('central.may.phases', { list: C.phases.join(', ') || '—' }) : '');
}
/** Why the server did not do it, in words. */
const errText = (e) => { const k = 'central.err.' + (e?.code || (e instanceof TypeError ? 'net' : 'failed')); return t(has(k) ? k : 'central.err.failed', { n: 0, why: '' }); };
const FINAL = { removed: 'removed', kept: 'kept', left: 'left', version: 'version', 'room-closed': 'damaged' };
export function statusText(C) {
  if (C.status === 'on') return C.waiting ? t('central.state.going', { n: C.waiting }) : t('central.state.on');
  if (C.status === 'away') return t(C.reason === 'signin' ? 'central.state.signin' : 'central.state.away') + (C.waiting ? ' ' + t(C.unkept ? 'central.state.unkept' : 'central.state.waits', { n: C.waiting }) : '');
  if (C.status === 'out') return t('central.state.' + (FINAL[C.reason] || 'other'), { name: C.name });
  return t('central.state.joining');
}

export function mountCentral(app, C, { root, fileHost, print }) {
  const icon = el('i', { className: 'bi bi-cloud', 'aria-hidden': 'true' }), word = el('span', { className: 'app-bar-btn-label' }), button = el('button', { type: 'button', className: 'app-bar-btn dc-central', dataset: { central: '' }, 'aria-haspopup': 'dialog', onclick: () => open() }, icon, word);
  const bar = document.querySelector('.app-bar'); if (!bar) return;
  bar.insertBefore(button, bar.querySelector('.app-bar-links, .app-bar-btn, .app-bar-fs'));
  let shown = null, told = '', soon = 0;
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
  function open() {
    if (shown) return;
    const body = el('div', { className: 'dc-central-body' }), d = shown = openDialog(root, { title: C.name, body: [body], buttons: [[null, t('note.close'), true]] });
    d.dlg.dataset.centralWindow = ''; d.fill = () => body.replaceChildren(...rows());
    d.fill(); d.done.then(() => { shown = null; });
  }
  function rows() {
    const out = [el('p', { className: 'dc-central-say', dataset: { centralState: C.status } }, statusText(C))], left = C.leftover();
    if (C.status === 'out') {
      if (C.reason === 'kept' && left) out.push(el('p', {}, t('central.kept.what', { n: left.pending.length, at: new Date(left.at).toLocaleString(document.documentElement.lang) })), el('p', { className: 'dc-central-do' }, left.copy ? btn(t('central.mine.save'), async () => { if ((await save(left.copy, file(stamp()))).ok) print(t('central.mine.saved')); }, 'save-left', true) : null, btn(t('central.kept.forget'), async () => { await C.dropLeft(); C.again(); }, 'forget')));
      else out.push(el('p', { className: 'dc-central-do' }, btn(t('central.again'), () => C.again(), 'again', true)));
    }
    if (C.reason === 'signin') out.push(el('p', {}, el('a', { href: '/?p=' + C.project, target: '_blank', rel: 'noopener' }, t('central.signin.link'))));
    if (C.rights) out.push(el('p', {}, rightsText(C)));
    if (C.status !== 'out') out.push(el('p', {}, C.people.length ? t('central.people', { list: [...new Set(C.people)].join(', ') }) : t('central.people.none')));
    if (C.others) out.push(el('p', {}, t('central.more', { n: C.others }), ' ', btn(t('central.more.do'), () => C.again(), 'more')));
    if (C.refused.length) {
      out.push(el('h3', {}, t('central.refused', { n: C.refused.length })), el('ul', { className: 'dc-central-list', tabIndex: 0 }, ...C.refused.slice(0, 50).map((r) => el('li', {}, r.text))));
      const mine = C.copyOfMine();
      if (mine) out.push(el('p', {}, t('central.mine.text')));
      out.push(el('p', { className: 'dc-central-do' }, mine ? btn(t('central.mine.save'), async () => { if ((await save(mine, file(stamp()))).ok) print(t('central.mine.saved')); }, 'save-mine') : null, btn(t('central.refused.clear'), () => { C.clearRefused(); shown?.fill(); }, 'clear')));
    }
    out.push(el('p', { className: 'dc-central-do' }, C.status === 'on' ? btn(t('central.copy'), takeCopy, 'copy') : null, C.status === 'on' && C.rights?.length ? btn(t('central.keep'), keep, 'keep') : null, el('a', { className: 'btn-line btn-sm-dc', href: '/?p=' + C.project, target: '_blank', rel: 'noopener', dataset: { centralDo: 'project' } }, t('central.page'))));
    return out;
  }
  function draw() {
    const going = C.status === 'on' && C.waiting > 0, key = going ? 'going' : C.status, n = new Set(C.people).size;
    // an edit is answered at once: the word changes only when it takes longer, so it does not flicker
    icon.className = 'bi ' + ICON[key]; button.dataset.state = key;
    word.textContent = t('central.bar.' + key, { n: C.waiting }) + (n && C.status === 'on' ? ' · ' + t('central.bar.people', { n }) : '');
    button.title = C.name + '. ' + statusText(C);
    shown?.fill();
    if ((C.status === 'away' || C.status === 'out') && told !== C.status + C.reason) { told = C.status + C.reason; print(statusText(C)); if (C.status === 'out' && C.reason !== 'left' && !shown) open(); }
    if (C.status === 'on') { if (told) print(t('central.state.again')); told = ''; }
  }
  C.on(() => { clearTimeout(soon); if (C.status === 'on' && C.waiting) soon = setTimeout(draw, 700); else draw(); });
  draw();
}
