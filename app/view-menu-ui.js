/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-menu-ui.js — the menu of the right button in the model's view: what can be done with what is under the pointer or marked. A drag with that button
 * still moves the view, so the menu comes when the button is let go where it was pressed. The Menu key and Shift+F10 open it too.
 *   mountViewMenu({ canvas, root, items, pickAt }) → { open(x, y), close() }
 *     items()        [{ label, run, off? } | null (a line between two groups)], asked for each time
 *     pickAt(e)      marks what is under the pointer when it is not marked yet
 */
import { el } from './ui-util.js';

const STILL = 5;   // px
export function mountViewMenu({ canvas, root, items, pickAt }) {
  let box = null, down = null;
  const close = () => { if (!box) return; box.remove(); box = null; };
  function open(x, y) {
    close(); const list = items().filter((q, i, l) => q || (i && i < l.length - 1 && l[i - 1])); if (!list.some(Boolean)) return;
    box = el('div', { className: 'dc-viewmenu', role: 'menu', dataset: { viewMenu: '' } }, ...list.map((q) => (q ? el('button', { type: 'button', role: 'menuitem', disabled: !!q.off, dataset: { viewItem: q.id || '' }, onclick: () => { close(); q.run(); } }, q.label) : el('hr', {}))));
    box.addEventListener('keydown', (e) => {
      const l = [...box.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement);
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); canvas.focus?.(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length]?.focus(); }
    });
    box.addEventListener('contextmenu', (e) => e.preventDefault()); root.append(box);
    const r = box.getBoundingClientRect(); box.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 4)) + 'px'; box.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) + 'px';
    box.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => { close(); down = e.button === 2 && e.pointerType !== 'touch' ? { x: e.clientX, y: e.clientY } : null; }, true);
  window.addEventListener('pointerup', (e) => { const d = down; if (e.button !== 2 || !d) return; down = null; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > STILL) return; pickAt(e); open(e.clientX, e.clientY); }, true);
  for (const ev of ['pointerdown', 'focusin']) window.addEventListener(ev, (e) => { if (box && !box.contains(e.target)) close(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10') || document.activeElement !== document.body && document.activeElement !== canvas || document.querySelector('dialog[open]')) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); open(r.left + r.width / 2, r.top + r.height / 2); });
  return { open, close };
}
