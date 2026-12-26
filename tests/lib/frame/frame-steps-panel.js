/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-steps-panel.js — the five steps of the analysis panel on the page (frame-steps.js says what each tells of itself), and what the panel keeps when it is drawn again. The panel is
 * made anew at every change of the model or of the selection, of a colleague's too, so without this a step would close, a half-typed number would go, and the keyboard would lose its place.
 *
 *   stepsPanel({ el, t }) → { draw(bodies, states, head) → [nodes] }
 *       bodies: { step: [nodes] }; states: stepStates(…); head: nodes over the steps. Each step is a <details>: it opens with Enter or Space as with a click. The first is open to begin with
 *
 * Kept: which <details> are open; what is typed and not yet taken (a field is taken when it is left, so it is taken then); the field or button that has the keyboard, with its
 * cursor; how far a wide table is moved sideways. A control is known again by its data marks, its name or its words, and its place among those that are the same.
 *
 * What is typed is never put in a field of something else. Where a field is one of a row (or of what is selected), the row has `data-fa-of`: what it is about (the id of a case, a support with its place), not its
 * number in the list. When that row is gone, or another one of the same words came or went, what was half typed goes with it, and the keyboard is not put in the field that took its place.
 */
import { STEPS, stepText } from './frame-steps.js';

const CONTROL = 'button, input, select, textarea, summary, a', all = (nodes, s) => nodes.flatMap((q) => [...(q.matches?.(s) ? [q] : []), ...(q.querySelectorAll?.(s) || [])]);
/** A data mark in a row that says what it is about: without the number of the row, which is another one when a row before it goes. */
const bare = (k, v) => (k === 'data-fa-point-at' ? '' : v.replace(/^\d+/, ''));
/** What an element is known by, before its place among the same ones. of: what its row is about. */
function nameOf(e, of = null) {
  const marks = [...(e.attributes ? [...e.attributes].map((q) => [q.name, q.value]) : Object.entries(e.attrs || {}))].filter(([k]) => k.startsWith('data-') && k !== 'data-fa-step-state').map(([k, v]) => k + '=' + (of === null ? v : bare(k, v))).sort().join('|');
  if (marks) return e.tagName + ':' + marks;
  if (e.tagName === 'SUMMARY') return 'SUMMARY:' + nameOf(e.parentNode);
  if (e.tagName === 'DETAILS') return 'DETAILS:' + (e.querySelector('summary')?.textContent || '');
  return e.tagName + ':' + (e.getAttribute('aria-label') || (e.closest('label') || e).textContent || '');
}
/** Map(what it is → element), for controls: { e, key, same (how many are called so), place, n (its place in the list whatever its row is about, and how many there are) }. */
function controls(list) {
  const out = new Map(), n = new Map(), up = (k) => { n.set(k, (n.get(k) || 0) + 1); return n.get(k) - 1; };
  for (const e of list) { const of = e.closest('[data-fa-of]')?.getAttribute('data-fa-of') ?? null, name = nameOf(e, of), own = 'of ' + of + ' ' + name, q = { e, of, own, name, key: own + '#' + up(own), place: name + '#' + up(name) }; out.set(q.key, q); }
  for (const q of out.values()) Object.assign(q, { same: n.get(q.own), n: n.get(q.name) });
  return out;
}
/** The control that is `was` now: the one of the same thing; for the keyboard also (loose) the one in its place, when no row came or went or it is a button; and for what is open. */
function sameOne(ctl, was, loose = false) {
  const q = ctl.get(was.key); if (q && q.same === was.same) return q.e;
  return loose ? [...ctl.values()].find((x) => x.place === was.place && (x.n === was.n || x.e.tagName === 'BUTTON' || (x.e.tagName === 'DETAILS' && was.of === null)))?.e : undefined;
}
function named(list) { const n = new Map(), out = new Map(); for (const e of list) { const k = nameOf(e), i = n.get(k) || 0; n.set(k, i + 1); out.set(k + '#' + i, e); } return out; }

export function stepsPanel({ el, t }) {
  const doc = typeof document === 'undefined' ? null : document, typed = new WeakSet();      // typed: fields written in and not left yet
  let last = [], hand = null, tab = 0;           // hand: where the pointer last went down (null: the keyboard was used since)
  doc?.addEventListener?.('pointerdown', (e) => { hand = e.target; }, { capture: true, passive: true });
  doc?.addEventListener?.('keydown', (e) => { hand = null; tab = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0; if (tab) setTimeout(() => { tab = 0; }, 0); }, { capture: true, passive: true });

  function take() {
    if (!last.length || !last[0].querySelectorAll) return null;
    const open = [...controls(all(last, 'details')).values()].map((q) => ({ ...q, open: q.e.open })), ctl = controls(all(last, CONTROL)), wide = new Map([...named(all(last, '.fa-wrap'))].filter(([, e]) => e.scrollLeft).map(([k, e]) => [k, e.scrollLeft]));
    let at = null; const half = [], on = doc?.activeElement;
    for (const q of ctl.values()) {
      const { e } = q, was = typed.has(e);
      if (was) { half.push({ ...q, value: e.value }); typed.delete(e); }
      if (e === on && (!hand || e === hand || e.contains(hand))) { at = { ...q, half: was }; try { at.sel = [e.selectionStart, e.selectionEnd]; } catch { /* no cursor in this kind of field */ } }
    }
    return { open, half, wide, at };
  }
  /** A field that was half typed: it is taken when it is left, as it would have been. */
  function again(e, value) {
    e.value = value; typed.add(e);
    e.addEventListener('blur', () => { if (typed.has(e)) { typed.delete(e); e.dispatchEvent(new Event('change', { bubbles: true })); } });
  }
  function put(nodes, was) {
    if (was) { const now = controls(all(nodes, 'details')); for (const o of was.open) { const e = sameOne(now, o, true); if (e) e.open = o.open; } }
    if (!last.length) { const d = nodes.find((q) => q.getAttribute?.('data-fa-step') === STEPS[0]); if (d) d.open = true; }
    for (const q of nodes) { q.addEventListener?.('input', (e) => typed.add(e.target)); q.addEventListener?.('change', (e) => typed.delete(e.target), true); }      // before the field's own: it may draw the panel again at once
    if (!was) return;
    const ctl = was.half.length || was.at ? controls(all(nodes, CONTROL)) : null, on = was.at && sameOne(ctl, was.at, !was.at.half);
    for (const h of was.half) { const e = sameOne(ctl, h); if (e && e.value !== h.value) again(e, h.value); }
    if (!was.at && !was.wide.size) return;
    const way = tab;
    queueMicrotask(() => {      // now it is on the page
      for (const [k, e] of was.wide.size ? named(all(nodes, '.fa-wrap')) : []) if (was.wide.has(k)) e.scrollLeft = was.wide.get(k);
      let e = on; if (!e || !e.isConnected || (doc.activeElement && doc.activeElement !== doc.body)) return;
      if (way) { const shown = [...ctl.values()].map((q) => q.e).filter((q) => !q.disabled && (q === e || q.offsetParent)), next = shown[shown.indexOf(e) + way]; if (next) e = next; }      // it was left with Tab: go on to the next one
      e.focus({ preventScroll: !way });
      if (e === on && was.at.sel?.[0] !== null && was.at.sel) try { e.setSelectionRange(...was.at.sel); } catch { /* as above */ }
    });
  }

  function draw(bodies, states, head = []) {
    const was = take();
    const steps = STEPS.map((k, i) => {
      const q = states[k];
      return el('details', { className: 'fa-step', 'data-fa-step': k }, el('summary', {}, el('span', { className: 'fa-step-no', 'aria-hidden': 'true' }, String(i + 1)), el('h3', {}, t('frame.step.h-' + k)), ' ', el('span', { className: 'fa-step-state', 'data-fa-step-state': k }, ...q.flatMap((x, j) => [...(j ? [' · '] : []), x.warn ? el('span', { className: 'is-warn' }, stepText([x], t)) : stepText([x], t)]))),
        el('div', { className: 'fa-step-body' }, ...bodies[k].filter(Boolean)));
    });
    const nodes = [...head, ...steps];
    put(nodes, was); last = nodes;
    return nodes;
  }
  return { draw };
}
