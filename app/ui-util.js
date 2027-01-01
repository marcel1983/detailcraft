/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ui-util.js — small DOM helpers (copied from the CadCraft drafting app; an app never imports another's folder).
 * el() is the only way model text reaches the page: children are appended as text nodes
 * (textContent semantics), never parsed as HTML. An opened model file is untrusted input.
 */
import { makeEl, fillDlWith, bytes, num, fmt, frame } from './ui-util-core.js';
export { bytes, num, fmt, frame };

export const el = makeEl();   // PERF.74: the shared builder with this app's own rules (ui-util-core.js)

export function fillDl(dl, rows) { fillDlWith(el, dl, rows); }

/**
 * For a panel that is drawn anew when a value is typed. The box says so before the next one has the focus, by Tab or by a click: drawn at once, that next box would be gone, and what is typed for it would go nowhere. So while a box says it, the drawing waits until the focus has moved.
 *   afterTyping(panel, draw) → () => void        draws at once, but in such a moment right after it, once
 */
export function afterTyping(panel, draw) {
  let busy = false, due = false; panel.addEventListener('change', ({ target: i }) => { if (busy || !(i?.tagName === 'TEXTAREA' || (i?.tagName === 'INPUT' && !/^(checkbox|radio|range|file|color)$/.test(i.type || 'text')))) return; busy = true; setTimeout(() => { busy = false; if (due) { due = false; draw(); } }, 0); }, true);
  return () => { if (busy) due = true; else draw(); };
}

