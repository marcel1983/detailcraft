/* SPDX-License-Identifier: Apache-2.0 */
/** parts.js — what the server's screens share (server/web/): the app's own element builder and words, requests with the page's token, a window that asks, times and sizes. Text from the server is text. */
import { el } from '/assets/apps/detailcraft/dev/ui-util.js';
import { t, has } from '/assets/apps/detailcraft/dev/i18n.js';
export { el, t, has };

export const S = { user: null, token: '', data: JSON.parse(document.getElementById('shop-data').textContent), onOut: () => {} };
export const lang = () => document.documentElement.lang;
export const when = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? '—' : d.toLocaleString(lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
export const size = (n) => { if (n === null || n === undefined) return "—"; const f = (v, d) => v.toLocaleString(lang(), { maximumFractionDigits: d }); return n >= 1e9 ? f(n / 1e9, 1) + " GB" : n >= 1e6 ? f(n / 1e6, 1) + " MB" : f(Math.max(1, n / 1e3), 0) + " KB"; };

/** The words for a refusal. */
export const errText = (e) => t(has('central.err.' + e.code) ? 'central.err.' + e.code : 'central.err.failed', { n: e.more?.seconds ?? e.more?.n ?? 10, why: e.more?.say || '', at: e.more?.at ? when(e.more.at) : '' });
export async function api(path, body, { file = null, blob = false } = {}) {
  let r;
  const init = body === undefined ? { headers: { 'X-DC-Program': S.data.build } } : { method: 'POST', headers: { 'X-DC-Program': S.data.build, 'X-DC-Token': S.token, 'Content-Type': 'application/octet-stream' }, body: file === null ? JSON.stringify(body) : new Blob([JSON.stringify(body) + '\n', file]) };
  try { r = await fetch('/api/' + path, init); } catch { throw Object.assign(new Error('net'), { code: 'net' }); }
  if (r.ok) return blob ? r : r.json();
  const j = await r.json().catch(() => ({}));
  if (j.error === 'signin' || j.error === 'token' || j.error === 'change') S.onOut(j.error);
  throw Object.assign(new Error(j.error || 'failed'), { code: j.error || 'failed', more: j });
}
export async function download(res, name) {
  const a = el('a', { href: URL.createObjectURL(await res.blob()), download: name.replace(/[\\/:*?"<>|]/g, '_') });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Puts these in a box in place of what is there; what is null is left out. */
export const put = (box, ...kids) => box.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

let n = 0;
export const btn = (label, onclick, { main = false, danger = false, key = '', ...more } = {}) => el('button', { type: 'button', className: main ? 'main' : danger ? 'danger' : '', dataset: key ? { do: key } : {}, onclick, ...more }, label);
export function field(label, input, note = '') { input.id ||= 'f' + (++n); if (note) input.setAttribute('aria-describedby', input.id + 'n'); return el('div', { className: 'field' }, el('label', { for: input.id }, label), input, note ? el('p', { className: 'note', id: input.id + 'n' }, note) : null); }
export const check = (label, on, onchange, more = {}) => { const i = el('input', { type: 'checkbox', checked: !!on, onchange, ...more }); return el('label', { className: 'check' }, i, ' ', label); };
export const table = (heads, rows, name) => el('div', { className: 'scroll', tabIndex: 0, role: 'region', 'aria-label': name }, el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...rows)));
/** A form in a window. submit(say) → true when it is done; what it throws is said in the window. */
export function dialog({ title, body = [], ok = '', danger = false, submit = null, wide = false }) {
  return new Promise((done) => {
    const say = el('p', { className: 'say', role: 'alert' }), go = ok ? el('button', { type: 'submit', className: danger ? 'danger' : 'main' }, ok) : null;
    const form = el('form', { method: 'dialog' }, el('h2', { id: 'dlg-h' + (++n) }, title), el('div', { className: 'dlg-body' }, ...body), say, el('div', { className: 'foot' }, btn(t(ok ? 'central.cancel' : 'central.close'), () => d.close()), go)), d = el('dialog', { className: wide ? 'wide' : '', 'aria-labelledby': 'dlg-h' + n }, form);
    let result = null;
    form.addEventListener('submit', async (e) => { e.preventDefault(); if (!submit) return d.close(); say.textContent = ''; go.disabled = true; try { result = await submit((s) => { say.textContent = s; }); if (result) d.close(); } catch (x) { say.textContent = errText(x); } go.disabled = false; });
    d.addEventListener('close', () => { d.remove(); done(result); });
    document.body.append(d); d.showModal();
  });
}
export const status = (s, bad = false) => { const p = document.getElementById('say'); p.textContent = s; p.className = bad ? 'bad' : ''; };
export const tell = (e) => status(errText(e), true);
