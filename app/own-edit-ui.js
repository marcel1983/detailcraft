/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-edit-ui.js — the editor of the user's connections: five steps beside a picture of the joint, which is made again after every change by the same code as
 * the model. Nothing of the model changes until Save, and that is one undo step; the editor has an undo of its own.
 *
 *   mountOwnEditor(ctx) → openOwnEditor({ own, reading, asks, id, conn, uid })
 *     reading, asks    a joint that was measured (own-read.js, own-propose.js): a new connection, that can take its place
 *     id               a connection of the project being changed; conn: the joint one came from, to try it on
 *     neither          one of the computer's list, or a copy: saved as a new one of the project
 *   ctx: { ST, print, edit, ask, root, restoreFocus, materialOptions, profileOptions, setSelection, storage, joint(id), done() }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { cleanOwn, OWN_MOST } from './own-def.js';
import { ownFault, joinedWith } from './own-state.js';
import { tryOwn, putInPlace, changePlan } from './own-use.js';
import { baseOf, sampleBase, tryAt } from './own-trial.js';
import { jointPicture, bestSide } from './own-picture.js';
import { drawJoint, spotOf } from './own-picture-ui.js';
import { freeName } from './own-carry.js';
import { keep } from './own-library.js';
import { mountOwnFields } from './own-edit-fields.js';
import { ownSteps } from './own-edit-steps.js';
import { withoutSpare } from './own-edit.js';
import { trySteps } from './own-edit-try.js';

const STEPS = ['pieces', 'joint', 'follows', 'nums', 'try'], VIEWS = ['space', 'side', 'front', 'top'];
export function mountOwnEditor(ctx) {
  const { ST, print, root } = ctx;
  return function openOwnEditor({ own, reading = null, asks = [], id = null, conn = null, dirty = false }) {
    const S = { own, name: own.name, step: 0, view: 'space', yaw: 35, piece: null, mark: null, undo: [], redo: [], tried: null, base: null, where: '', down: false, wait: false, changed: dirty, pic: null };
    const first = { ...own }, spare0 = new Set(own.nums.map((n) => n.key));   // what was proposed and is not used in the end is left out when saved
    const X = {
      ctx, id, reading, first, own: () => S.own, tried: () => S.tried, open: new Set(), answers: new Map(asks.filter((q) => q.options.length).map((q) => [q.at, 0])), asks: () => asks.filter((q) => !/^p/.test(q.at.split('.')[1]) || S.own.pieces.some((p) => p.key === q.at.split('.')[1])),
      name: (v) => { if (v === undefined) return S.name; S.name = v; S.changed = true; title(); }, fid: (n) => 'dc-own-' + n, piece: () => S.piece, base: () => S.base, setBase: (b, where) => { S.base = b; S.where = where; again(); }, where: () => S.where,
      box: () => { const a = document.activeElement; return a?.classList.contains('dc-own-n') && dlg.contains(a) ? a : null; }, materials: () => ctx.materialOptions(), profiles: () => ctx.profileOptions(),
      kept: (key) => !!id && own.nums.some((n) => n.key === key) && joinedWith(ST.model.state, id).length > 0,
      say, set, redraw: later, show: (key) => { if (S.piece === key && !S.mark) return; S.piece = key; S.mark = null; picture(); for (const c of body.querySelectorAll('[data-own-card]')) c.classList.toggle('is-on', c.dataset.ownCard === key); },
      mark: (axis, plane) => { const at = S.tried?.spot(plane); S.mark = at === null || at === undefined ? null : { axis, at }; picture(); },
    };
    const F = mountOwnFields(X), last = trySteps(X, F), pages = { ...ownSteps(X, F), try: last.page, options: last.options };

    // ---- the window ----
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'dc-own-svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', tr('own.ed.picture'));
    svg.addEventListener('click', (e) => { const p = S.pic && spotOf(svg, e), k = p && S.pic.at(...p); if (!k) return; if (S.step === 1 || S.step > 2) S.step = 0; X.open.clear(); X.open.add(k); S.piece = k; S.mark = null; render(); picture(); body.querySelector('[data-own-card="' + k + '"]')?.scrollIntoView({ block: 'nearest' }); });
    const views = VIEWS.map((v) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownView: v }, onclick: () => { S.view = v; picture(); } }, tr('own.view.' + v)));
    const turn = [['-', -30, 'bi-arrow-counterclockwise'], ['+', 30, 'bi-arrow-clockwise']].map(([k, by, icon]) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownTurn: k }, 'aria-label': tr(by < 0 ? 'own.view.left' : 'own.view.right'), title: tr(by < 0 ? 'own.view.left' : 'own.view.right'), onclick: () => { S.view = 'space'; S.yaw = (S.yaw + by + 360) % 360; picture(); } }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' })));
    const fold = el('button', { type: 'button', className: 'btn-line btn-sm-dc dc-own-fold', 'aria-expanded': 'true', dataset: { ownFold: '' }, onclick: () => { const no = dlg.classList.toggle('is-nopic'); fold.setAttribute('aria-expanded', String(!no)); fold.textContent = tr(no ? 'own.ed.pic.show' : 'own.ed.pic.hide'); } }, tr('own.ed.pic.hide'));   // on a phone the steps get its room
    const says = el('ul', { className: 'dc-msgs dc-own-says', 'aria-live': 'polite', dataset: { ownSays: '' } }), whereP = el('p', { className: 'dc-note dc-own-where' });
    const tabs = STEPS.map((s, i) => el('button', { type: 'button', role: 'tab', className: 'dc-own-tab', id: 'dc-own-tab-' + s, 'aria-controls': 'dc-own-body', dataset: { ownStep: s }, onclick: () => go(i) }, el('span', { className: 'dc-own-tabn', 'aria-hidden': 'true' }, String(i + 1)), el('span', {}, tr('own.step.' + s))));
    const tablist = el('div', { className: 'dc-own-tabs', role: 'tablist', 'aria-label': tr('own.ed.steps'), onkeydown: (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); go((S.step + (e.key === 'ArrowRight' ? 1 : STEPS.length - 1)) % STEPS.length); tabs[S.step].focus(); } }, ...tabs);
    const body = el('div', { className: 'dc-own-page', id: 'dc-own-body', role: 'tabpanel', dataset: { ownBody: '' } }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { ownMsg: '' } });
    const undoB = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownUndo: '' }, onclick: () => step(S.undo, S.redo, 'own.ed.undone') }, tr('own.ed.undo')), redoB = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownRedo: '' }, onclick: () => step(S.redo, S.undo, 'own.ed.redone') }, tr('own.ed.redo'));
    const back = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownBack: '' }, onclick: () => go(S.step - 1) }, tr('own.ed.back')), next = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { ownNext: '' }, onclick: () => (S.step < 4 ? go(S.step + 1) : void save(false)) }, '');
    const another = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownAnother: '' }, onclick: () => void save(true) }, tr('own.ed.save-other')), h = el('h2', { className: 'dc-h', id: 'dc-own-h' });
    const dlg = el('dialog', { className: 'dc-dialog dc-own', 'aria-labelledby': 'dc-own-h', dataset: { ownEditor: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, h, el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), dataset: { ownClose: '' }, onclick: () => void leave() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), tablist,
      el('div', { className: 'dc-own-cols dlg-body-cc' }, el('div', { className: 'dc-own-left' }, svg, el('div', { className: 'dc-own-views' }, ...views, ...turn, fold), whereP, says), body),
      msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, undoB, redoB, el('span', { className: 'dc-own-gap' }), back, another, next)));

    // ---- what happens ----
    function say(text, bad = false) { msg.textContent = text || ''; msg.classList.toggle('is-bad', !!bad); }
    const title = () => { h.textContent = tr(id ? 'own.ed.title.change' : 'own.ed.title.new', { name: S.name || tr('own.ed.unnamed') }); };
    function set(to) {
      const r = cleanOwn({ ...to, name: S.own.name || S.name || 'x' }); if (r.error) { say(tr('own.ed.kept', { why: ownFault(r.error, to) }), true); later(); return false; }
      if (JSON.stringify(r.own) === JSON.stringify(S.own)) { say(''); later(); return true; }
      S.undo.push(S.own); if (S.undo.length > 200) S.undo.shift(); S.redo = []; S.own = r.own; S.changed = true; say(''); again(); return true;
    }
    function step(from, to, key) { if (!from.length) return; to.push(S.own); S.own = from.pop(); X.answers.clear(); again(); say(tr(key)); }
    /** Made again and drawn again. */
    function again() { S.tried = S.base ? tryAt(S.base, S.own) : null; if (S.piece && ![...S.own.pieces, ...S.own.bolts].some((x) => x.key === S.piece)) S.piece = null; S.mark = null; picture(); verdict(); later(); }
    function picture() {
      let pic = null; try { pic = S.tried && jointPicture(S.tried, { view: S.view, yaw: S.yaw, far: S.far, piece: S.piece, mark: S.mark }); } catch (e) { console.warn('DetailCraft: no picture of the joint', e); }
      S.pic = pic; drawJoint(svg, pic); for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.ownView === S.view));
    }
    function verdict() {
      const T = S.tried; whereP.textContent = tr('own.ed.on-what', { where: S.where });
      says.replaceChildren(...(!T ? [el('li', { className: 'is-hard' }, tr('own.ed.no-base'))] : [T.ok ? el('li', { className: 'is-ok' }, tr('own.ed.made-ok')) : el('li', { className: 'is-hard' }, T.why), ...T.says.map((s) => el('li', {}, s))]));
    }
    /** The page is drawn again when the pointer is up, so that a press on a button is not lost under it. */
    function later() { if (S.down) S.wait = true; else setTimeout(render, 0); }
    dlg.addEventListener('pointerdown', () => { S.down = true; }, true);
    const up = () => { S.down = false; if (S.wait) { S.wait = false; setTimeout(render, 0); } }; window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    function render() {
      if (!dlg.isConnected) return; const a = document.activeElement, had = a && body.contains(a) ? { id: a.id, data: { ...a.dataset }, s: a.selectionStart } : null, top = body.scrollTop, name = STEPS[S.step];
      body.replaceChildren(...pages[name](), ...(name === 'try' ? [] : [F.names()])); body.scrollTop = top; body.setAttribute('aria-labelledby', 'dc-own-tab-' + name);
      tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === S.step)); b.tabIndex = i === S.step ? 0 : -1; }); title();
      undoB.disabled = !S.undo.length; redoB.disabled = !S.redo.length; back.disabled = !S.step; another.hidden = !(id && S.step === 4); const n = id ? joinedWith(ST.model.state, id).length : 0;
      next.textContent = S.step < 4 ? tr('own.ed.next', { step: tr('own.step.' + STEPS[S.step + 1]) }) : n ? tr('own.ed.save-all', { n }) : tr('own.ed.save');
      if (had) { const f = had.id ? document.getElementById(had.id) : Object.keys(had.data).length ? [...body.querySelectorAll('button')].find((b) => Object.entries(had.data).every(([k, v]) => b.dataset[k] === v)) : null; if (f) { f.focus({ preventScroll: true }); try { if (typeof had.s === 'number') f.setSelectionRange(had.s, had.s); } catch { /* a list has no place in it */ } } }
    }
    function go(i) { S.step = Math.max(0, Math.min(4, i)); S.mark = null; body.scrollTop = 0; render(); body.scrollTop = 0; tabs[S.step].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    async function leave() {
      if (S.changed) { const a = await ctx.ask({ title: tr('own.ed.leave'), text: tr('own.ed.leave.text'), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.ed.leave.yes'), 'btn-line']] }); if (a !== 'yes') return; }
      dlg.close();
    }
    /** One undo step in the model: the connection, and the joint in the place of what it was made from, or every joint made with it. */
    async function save(other) {
      if (body.querySelector('[aria-invalid="true"]')) { say(tr('own.ed.fix-first'), true); return; }
      const m = ST.model, state = m.state, name = S.name.trim().slice(0, OWN_MOST.name), O = pages.options, into = id && !other ? id : null, list = (state.ownConns || []).filter((d) => d.id !== into);
      if (!name) { go(0); say(tr('own.fix.no-name'), true); return; }
      if (list.some((d) => d.name.toLowerCase() === name.toLowerCase())) { S.name = freeName(name, list); S.changed = true; go(0); say(tr('own.ed.name-taken', { name, free: S.name }), true); return; }
      const { id: _i, uid, rev, ...plain } = reading ? withoutSpare(S.own, spare0) : S.own, rec = { ...plain, name, ...(into ? { uid } : !id && uid && !(state.ownConns || []).some((d) => d.uid === uid) ? { uid } : {}) };
      if (!S.tried?.ok) { const a = await ctx.ask({ title: tr('own.ed.save'), text: tr('own.ed.save-bad', { why: S.tried?.why || '' }), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.ed.save-anyway'), 'btn-line']] }); if (a !== 'yes') return; }
      let made = null, out = null;
      try {
        if (into) { const p = changePlan(state, into, rec); if (p.error) throw new Error(p.error); out = m.change(tr('own.undo.change', { name }), (tx) => tx.putOwn(rec, into)); made = { own: into, plan: p }; }
        else if (reading && O.place) { const t = tryOwn(state, ST.built, reading, rec); if (!t.state || !t.ok && !t.was) throw new Error(tr('own.ed.no-place', { why: t.differs.join('; ') })); out = m.change(tr('own.undo.place', { name }), (tx) => { made = putInPlace(tx, reading, rec); return made; }); }
        else out = m.change(tr('own.undo.save', { name }), (tx) => { made = { own: tx.putOwn(rec) }; return made; });
      } catch (e) { say(e.message || String(e), true); return; }
      if (out === undefined && !made) return;
      let kept = ''; if (O.keep) { try { keep(ctx.storage(), m.state, made.own); kept = ' ' + tr('own.kept'); } catch (e) { kept = ' ' + e.message; } }
      dlg.close();
      if (made.conn) ctx.setSelection([{ kind: 'conn', id: made.conn }]);
      print((made.plan ? tr('own.changed', { name, n: made.plan.change.length }) + (made.plan.cannot.length ? ' ' + tr('own.changed.cannot', { n: made.plan.cannot.length }) : '') : tr(made.conn ? 'own.saved.place' : 'own.saved', { name })) + kept);
      ctx.done?.(made);
    }
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); void leave(); });
    dlg.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !/^(text|)$/.test(e.target.type || '')) { e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) redoB.click(); else undoB.click(); } });
    dlg.addEventListener('close', () => { window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); dlg.remove(); ctx.restoreFocus(); });

    // ---- the joint it is tried on first: where it was made, a joint that has it, or made-up members ----
    if (reading) { const t = tryOwn(ST.model.state, ST.built, reading, { ...own, name: freeName(own.name || 'x', ST.model.state.ownConns || []) }), c = t.state?.connections.find((x) => x.id === t.conn); if (c) { S.base = baseOf(t.state, c); S.where = tr('own.try.first'); } X.differs = t.differs; }
    const mine = conn || (id && joinedWith(ST.model.state, id)[0]?.id); if (!S.base && mine) { const c = ST.model.connection(mine); if (c) { S.base = baseOf(ST.model.state, c); S.where = ctx.joint(c); } }
    if (!S.base) { S.base = sampleBase(ST.model.state, own); S.where = tr('own.try.sample'); }
    X.firstBase = S.base; X.firstWhere = S.where;
    ST.lastFocus = document.activeElement; root.append(dlg); title(); again(); try { if (S.tried) Object.assign(S, bestSide(S.tried)); picture(); } catch { /* seen from the usual side */ } render(); dlg.showModal(); document.getElementById(X.fid('name'))?.select();
  };
}
