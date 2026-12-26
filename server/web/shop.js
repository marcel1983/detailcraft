/* SPDX-License-Identifier: Apache-2.0 */
/** shop.js — the server's first page (server/web/): signing in, the projects, and the way to the people and the state. Everything it may show or do is decided by the server; this only shows it. */
import { S, el, put, t, api, btn, field, dialog, status, tell, errText, lang } from './parts.js';
import { showProject } from './project.js';
import { showPeople } from './people.js';
import { showState } from './state.js';
import { showRemoved } from './removed.js';
import { myPlaces } from './door.js';
import { mayText } from '/assets/apps/detailcraft/dev/central-words.js';

const main = document.getElementById('shop'), wanted = () => { const p = new URLSearchParams(location.search).get('p'); return /^[0-9a-f]{16}$/.test(p || '') ? p : null; };
const at = () => location.hash.slice(1);

function langPick() {
  const now = S.data.lang, s = el('select', { 'aria-label': t('central.lang'), onchange: () => { document.cookie = 'cc_lang=' + encodeURIComponent(s.value) + '; path=/; SameSite=Lax; max-age=31536000'; location.reload(); } }, ...Object.entries({ ...S.data.langs, ...(S.data.langs[now] ? {} : { [now]: new Intl.DisplayNames([now], { type: 'language' }).of(now) }) }).map(([k, v]) => el('option', { value: k, lang: k, selected: k === now }, v)));
  return s;
}
const plainWarning = () => (S.data.secure || S.data.local ? null : el('p', { className: 'warn' }, t(S.data.far ? 'central.plain.far' : 'central.plain')));

function signIn(why = '') {
  document.title = t('central.title');
  const name = el('input', { type: 'text', name: 'username', autocomplete: 'username', required: true, maxLength: 100, spellcheck: false }), pass = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true, maxLength: 200 }), say = el('p', { className: 'say', role: 'alert' }, why), go = el('button', { type: 'submit', className: 'main' }, t('central.signin'));
  const form = el('form', { className: 'card narrow', onsubmit: async (e) => {
    e.preventDefault(); say.textContent = ''; go.disabled = true;
    try { const r = await api('login', { name: name.value, password: pass.value }); S.user = r.user; S.token = r.token; pass.value = ''; start(); }
    catch (x) { say.textContent = x.code === 'wrong' ? t('central.err.wrong') : errText(x); pass.value = ''; pass.focus(); }
    go.disabled = false;
  } }, el('h1', {}, t('central.title')), el('p', {}, t('central.signin.text')), plainWarning(), field(t('central.name'), name), field(t('central.password'), pass), say, el('div', { className: 'foot' }, langPick(), go));
  put(main, form); name.focus();
}

function changePassword(first = false) {
  const old = el('input', { type: 'password', autocomplete: 'current-password', required: true, maxLength: 200 }), a = el('input', { type: 'password', autocomplete: 'new-password', required: true, maxLength: 200 }), b = el('input', { type: 'password', autocomplete: 'new-password', required: true, maxLength: 200 });
  const send = async () => { if (a.value !== b.value) throw Object.assign(new Error('twice'), { code: 'twice' }); const r = await api('password', { old: old.value, password: a.value }); S.user = r.user; return true; };
  const body = [field(t('central.password.old'), old), field(t('central.password.new'), a, t('central.password.rule', { n: 10 })), field(t('central.password.again'), b)];
  if (!first) return dialog({ title: t('central.password.change'), body, ok: t('central.password.do'), submit: send }).then((ok) => { if (ok) status(t('central.password.done')); });
  const say = el('p', { className: 'say', role: 'alert' });
  put(main, el('form', { className: 'card narrow', onsubmit: async (e) => { e.preventDefault(); try { await send(); start(); } catch (x) { say.textContent = errText(x); } } }, el('h1', {}, t('central.password.first')), el('p', {}, t('central.password.first.text')), plainWarning(), ...body, say, el('div', { className: 'foot' }, btn(t('central.signout'), signOut), el('button', { type: 'submit', className: 'main' }, t('central.password.do')))));
}
async function signOut() { try { await api('logout', {}); } catch { /* it is out in any case when the server is not there */ } S.user = null; signIn(); }

async function showProjects(box) {
  const { projects } = await api('projects'), off = el('div', {}); if (S.user.admin) await showRemoved(off, () => showProjects(box)).catch(tell);
  put(box, el('div', { className: 'head' }, el('h1', {}, t('central.projects')), S.user.admin ? btn(t('central.new'), make, { main: true, key: 'new' }) : null),
    projects.length ? el('ul', { className: 'projects' }, ...projects.map((p) => el('li', { className: 'card' }, el('h2', {}, p.name), el('p', {}, p.in.length ? t('central.in', { list: p.in.join(', ') }) : t('central.in.none')), el('p', { className: 'note' }, mayText(p)),
      el('div', { className: 'foot' }, el('a', { className: 'button', href: '#p/' + p.id, 'aria-label': t('central.more.of', { name: p.name }) }, t('central.more.about')), el('a', { className: 'button main', href: '/p/' + p.id, 'aria-label': t('central.open.of', { name: p.name }) }, t('central.open')))))) : el('p', { className: 'card' }, t(S.user.admin ? 'central.projects.none.admin' : 'central.projects.none')), off);
}
function make() {
  const name = el('input', { type: 'text', required: true, maxLength: 80 }), file = el('input', { type: 'file', accept: '.detailcraft,.json' });
  file.addEventListener('change', () => { if (file.files[0] && !name.value) name.value = file.files[0].name.replace(/\.(detailcraft|json)$/i, '').slice(0, 80); });
  dialog({ title: t('central.new'), ok: t('central.new.do'), body: [el('p', {}, t('central.new.text')), field(t('central.new.file'), file, t('central.new.file.note')), field(t('central.new.name'), name)], submit: async (say) => {
    const f = file.files[0]; if (f && f.size > 200e6) throw Object.assign(new Error('large'), { code: 'large' });
    say(t('central.wait')); const r = await api('projects', { name: name.value }, { file: f || '' }); say('');
    return r;
  } }).then((r) => { if (!r) return; location.hash = 'p/' + r.id; if (r.warnings?.length) dialog({ title: t('central.new.warnings'), body: [el('ul', {}, ...r.warnings.map((w) => el('li', {}, w)))] }); });
}

const decoded = (s) => { try { return decodeURIComponent(s); } catch { return ''; } };
let run = 0;
async function route() {
  if (!S.user || S.user.mustChange) return;
  const mine = ++run, here = at(), box = el('div', { className: 'page' }, el('p', {}, t('central.wait'))), tab = (hash, label) => el('a', { href: '#' + hash, 'aria-current': here.split('/')[0] === hash || (hash === 'projects' && /^(p\/|$)/.test(here)) ? 'page' : null }, label);
  put(main, el('header', {}, el('strong', {}, t('central.title')), el('nav', { 'aria-label': t('central.title') }, tab('projects', t('central.projects')), S.user.admin ? tab('people', t('central.people.title')) : null, S.user.admin ? tab('state', t('central.state.title')) : null),
    el('span', { className: 'who' }, S.user.shown), langPick(), btn(t('central.places.mine'), () => myPlaces(), { key: 'places' }), btn(t('central.password.change'), () => changePassword(), { key: 'password' }), btn(t('central.signout'), signOut, { key: 'signout' })), el('p', { id: 'say', role: 'status' }), box);
  document.title = t('central.title');
  try {
    const p = /^p\/([0-9a-f]{16})(?:\?piece=([^&?]{1,200}))?$/.exec(here), inner = el('div', { className: 'page' });
    if (p) await showProject(inner, p[1], p[2] ? decoded(p[2]) : ''); else if (here === 'people' && S.user.admin) await showPeople(inner); else if (here === 'state' && S.user.admin) await showState(inner); else await showProjects(inner);
    if (mine === run) box.replaceWith(inner);
  } catch (e) { if (mine === run) { put(box, el('p', { className: 'card' }, errText(e)), btn(t('central.projects'), () => { location.hash = 'projects'; if (here === 'projects' || !here) route(); })); } }
}
function start() {
  if (S.user.mustChange) return changePassword(true);
  const p = wanted(); if (p) { const piece = new URLSearchParams(location.search).get('piece'); history.replaceState(null, '', '/#p/' + p + (piece ? '?piece=' + encodeURIComponent(piece.slice(0, 60)) : '')); }
  route();
}
S.onOut = (why) => { if (why === 'change') return changePassword(true); if (S.user) { S.user = null; signIn(t('central.err.signin')); } };
addEventListener('hashchange', route);
addEventListener('unhandledrejection', (e) => { if (e.reason?.code) { e.preventDefault(); if (document.getElementById('say')) tell(e.reason); } });
void lang;
try { const me = await api('me'); if (me.user) { S.user = me.user; S.token = me.token; start(); } else signIn(wanted() ? t('central.signin.first') : ''); } catch (e) { put(main, el('p', { className: 'card' }, errText(e))); }
