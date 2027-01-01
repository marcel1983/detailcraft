/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/trim-own-ui.js — the window of a trim of the project's own (trims.js trimShapes): its name, its legs one by one (legs-ui.js), which angle follows the edge, and its drawing beside them. Nothing of the project changes until Save, and that is one step of undo.
 *
 *   mountTrimOwn(ctx) → { open({ id, from, more, done }) → the window | null }
 *     id       one of the project that is changed        from   { name, legs, follow, seat, back } to begin a new one from
 *     more(tx, id)   what is done in the same step when a new one is kept        done(id)   it is in the project now; null: it was deleted
 *   followed(f, was, now) → which leg follows the edge when the legs `was` become `now`; 0: none
 *   ctx: that of cover-ui.js
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { TRIM, checkTrimShape } from './trims.js';
import { flatWidth, reversed } from './legs.js';
import { legsTable } from './legs-ui.js';
import { trimScene } from './trim-draw.js';
import { trimWhy } from './cover-words.js';
import { unitsOf } from './unit-box.js';
import { sceneOn, newSvg } from './shape-ask.js';
import { freeName } from '../own-carry.js';

const json = (v) => JSON.stringify(v), whole = (L) => L.length > 0 && L.every((l) => Number.isFinite(l[0]) && Number.isFinite(l[1]));
/** It is still the same one when another comes before it, one goes, or all are turned round. The legs that stay are the same arrays (legs-ui.js). */
export function followed(f, was, now) {
  if (!f) return 0; if (was.length === now.length) return whole(was) && json(reversed(was)) === json(now) && json(was) !== json(now) ? was.length - f + 2 : f;
  let i = 0; while (i < was.length && i < now.length && was[i] === now[i]) i++; const g = now.length > was.length ? (i < f ? f + 1 : f) : i < f - 1 ? f - 1 : i === f - 1 ? 0 : f; return g >= 2 && g <= now.length ? g : 0;
}

export function mountTrimOwn(ctx) {
  const { ST, print, root } = ctx, own = () => ST.model.state.trimShapes || [], uses = (id) => (ST.model.state.covers || []).reduce((n, w) => n + (w.trims || []).filter((q) => q.trim === id).length, 0);
  const btn = (label, onclick, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, label);
  const free = (name, except = null, more = []) => { const l = [...own().filter((q) => q.id !== except), ...more], n = freeName(name, l); return n.length <= TRIM.name ? n : freeName(name.slice(0, TRIM.name - 6).trim(), l); };

  function open({ id = null, from = null, more = null, done = null } = {}) {
    const was = id ? own().find((q) => q.id === id) : null; if (id && !was) { print(tr('trim.k.gone')); return null; }
    const src = was || from || { name: '', legs: [] }, model = ST.model, U = unitsOf(ctx.dims()), nf = (v) => Number(v).toLocaleString(locale(), { maximumFractionDigits: 1 }), D = { name: was || !src.name ? src.name : free(src.name, null, [{ name: src.name }]), legs: src.legs.map((l) => [...l]), follow: src.follow || 0, seat: src.seat === 'under' ? 'under' : 'over', back: !!src.back }, start = json(D), G = { mark: null, down: false, wait: false, focus: null, bad: new Map() };
    const svg = newSvg('dc-tr-svg', tr('trim.picture', { name: D.name || tr('trim.own.title') })), flat = el('p', { className: 'dc-note', dataset: { trFlat: '' } }), body = el('div', { className: 'dc-own-page', dataset: { trBody: '' } }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { trMsg: '' } });
    const dlg = el('dialog', { className: 'dc-dialog dc-own dc-sp dc-tr-own', 'aria-labelledby': 'dc-tr-h', dataset: { trEditor: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-tr-h' }, tr(was ? 'trim.own.title.edit' : 'trim.own.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), dataset: { trClose: '' }, onclick: () => void leave() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-own-cols dlg-body-cc' }, el('div', { className: 'dc-own-left' }, svg, flat), body), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, ...(was ? [btn(tr('app.btn.delete'), () => remove(), { trDelete: '' }, 'btn-line btn-danger')] : []), el('span', { className: 'dc-own-gap' }), btn(tr('app.ask.cancel'), () => void leave(), { trCancel: '' }), btn(tr('trim.own.save'), () => save(), { trSave: '' }, 'btn-plot'))));
    const say = (text, bad = false) => { msg.textContent = text || ''; msg.classList.toggle('is-bad', !!bad); }, wrong = (text, i) => { if (i?.id) G.bad.set(i.id, [i.value, text]); say(text, true); };
    const made = () => ({ name: D.name, legs: D.legs, ...(D.follow ? { follow: D.follow } : {}), ...(D.seat === 'under' ? { seat: 'under' } : {}), ...(D.back ? { back: true } : {}), ...(was?.source ? { source: was.source } : {}) });
    function picture() { const s = whole(D.legs) ? trimScene(D.legs, { len: (v) => (U.ft ? U.len(v) : nf(v)), say: (k) => tr('trim.d.' + k), mark: G.mark, back: D.back }) : null; if (s) sceneOn(svg, s); flat.textContent = s ? tr('trim.flat') + ': ' + (U.ft ? U.len(flatWidth(D.legs)) : tr('cover.mm', { v: nf(flatWidth(D.legs)) })) : ''; }
    const why = () => { const r = checkTrimShape({ ...made(), name: D.name || '-' }); return r.ok ? '' : U.run(() => trimWhy(r)); };   // a name may still come
    function again() { G.bad.clear(); picture(); say(whole(D.legs) ? why() : '', true); later(); }
    /** The page is drawn again when the pointer is up, so that a press on a button is not lost under it. */
    function later() { if (G.down) G.wait = true; else setTimeout(render, 0); }
    const up = () => { G.down = false; if (G.wait) { G.wait = false; setTimeout(render, 0); } }; dlg.addEventListener('pointerdown', () => { G.down = true; }, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    function render() {
      if (!dlg.isConnected) return; const a = document.activeElement, had = a && body.contains(a) ? a.id : null, top = body.scrollTop; body.replaceChildren(...page()); body.scrollTop = top; for (const [k, [text]] of G.bad) { const i = [...body.querySelectorAll('input')].find((x) => x.id === k); if (i) { i.value = text; i.setAttribute('aria-invalid', 'true'); } }
      const want = G.focus || had; G.focus = null; if (want) [...body.querySelectorAll('input,select,button')].find((x) => x.id === want)?.focus();
    }
    function setLegs(l) { const grew = l.length > D.legs.length, i = l.findIndex((q) => q[0] === null); D.follow = followed(D.follow, D.legs, l); D.legs = l; if (grew && i >= 0) G.focus = 'dc-tr-l-l' + (i + 1); if (G.mark > l.length) G.mark = null; again(); }
    function pick(k) { if (G.mark === k) return; G.mark = k; picture(); for (const r of body.querySelectorAll('tr[data-leg]')) r.classList.toggle('is-on', r.dataset.leg === String(k)); }
    function page() {
      const row = (label, input) => el('div', { className: 'dc-own-row' }, el('label', { for: input.id }, label), el('div', { className: 'dc-own-in' }, input)), n = was ? uses(id) : 0;
      const name = el('input', { type: 'text', className: 'dc-input', id: 'dc-tr-name', value: D.name, maxLength: TRIM.name, autocomplete: 'off' }); name.addEventListener('change', () => { D.name = name.value.trim(); say(''); });
      const follow = el('select', { className: 'dc-select', id: 'dc-tr-follow' }, el('option', { value: '0' }, tr('trim.follow.none')), ...D.legs.slice(1).map((_, i) => el('option', { value: String(i + 2) }, tr('trim.leg', { n: i + 2 })))); follow.value = String(D.follow); follow.addEventListener('change', () => { D.follow = Number(follow.value); });
      const under = el('input', { type: 'checkbox', id: 'dc-tr-under', checked: D.seat === 'under' }); under.addEventListener('change', () => { D.seat = under.checked ? 'under' : 'over'; }); const back = el('input', { type: 'checkbox', id: 'dc-tr-back', checked: D.back }); back.addEventListener('change', () => { D.back = back.checked; picture(); });
      return [...(n ? [el('p', { className: 'dc-note', dataset: { trUses: '' } }, tr('trim.own.uses', { n }))] : []), row(tr('app.f.name'), name), legsTable({ legs: D.legs, U, id: 'dc-tr-l', picked: G.mark, wrong, set: setLegs, pick }), row(tr('trim.follow.of'), follow), el('p', { className: 'dc-note' }, tr('trim.follow.how')), el('label', { className: 'dc-own-tick', for: 'dc-tr-under' }, under, ' ', tr('trim.under')), el('label', { className: 'dc-own-tick', for: 'dc-tr-back' }, back, ' ', tr('trim.back'))];
    }
    async function leave() { if (json(D) !== start) { const a = await ctx.ask({ title: tr('own.ed.leave'), text: tr('trim.own.leave'), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.ed.leave.yes'), 'btn-line']] }); if (a !== 'yes') return false; } dlg.close(); return true; }
    function remove() {
      const n = uses(id); if (n) { say(tr('trim.err.used', { n }), true); return; }
      if (ST.model === model && own().some((q) => q.id === id) && ctx.edit(tr('trim.undo.own'), (tx) => { tx.removeTrimShape(id); return true; }) === null) { say(tr('cover.sp.not-saved'), true); return; } dlg.close(); done?.(null);
    }
    function save() {
      if (ST.model !== model) { dlg.close(); return; } if (G.bad.size) { const [k, [, text]] = [...G.bad][0]; G.focus = k; render(); say(text, true); return; }
      const r = checkTrimShape(made()); if (!r.ok) { G.focus = r.why === 'name' ? 'dc-tr-name' : r.vars?.n ? 'dc-tr-l-l' + r.vars.n : null; render(); say(U.run(() => trimWhy(r)), true); return; }
      const at = was && own().some((q) => q.id === id) ? id : null, name = free(D.name, at); if (name !== D.name) { const text = tr('trim.own.taken', { name: D.name, free: name }); D.name = name; G.focus = 'dc-tr-name'; render(); say(text, true); return; }   // at null: somebody deleted it meanwhile, so it is a new one
      const k = ctx.edit(tr('trim.undo.own'), (tx) => { if (at) { tx.editTrimShape(at, { follow: null, seat: null, back: null, ...r.s }); return at; } const x = tx.addTrimShape(r.s); more?.(tx, x); return x; });
      if (k === null) { say(tr('cover.sp.not-saved'), true); return; } dlg.close(); print(tr('trim.own.kept', { name: r.s.name })); done?.(at || k);
    }
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); void leave(); });
    dlg.addEventListener('close', () => { window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); dlg.remove(); const a = ST.lastFocus, b = a?.isConnected === false && a.id ? document.getElementById(a.id) : null; if (b) ST.lastFocus = b; ctx.restoreFocus(); });   // the panel was made again: the same button of the new one
    ST.lastFocus = document.activeElement; root.append(dlg); picture(); render(); dlg.showModal(); [...body.querySelectorAll('input')].find((x) => x.id === 'dc-tr-name')?.focus(); return dlg;
  }
  return { open };
}
