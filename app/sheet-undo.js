/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-undo.js — undo and redo by the keys in a drawings window. The app's own keys rest while a window is open, and behind it nobody would see a change of the
 * model undone: only what was done in the window since it opened goes back. No DOM.
 *
 *   sheetSteps(model()) → { counted(edit) → edit, which remembers that a step was made; undo(), redo() → the step's label, or null; clear() a window opened }
 *   undoKey(e) → 'undo' | 'redo' | null: what a key event asks for; null in a field with text, which has its own
 */
export function sheetSteps(model) {
  let done = 0, undone = 0;
  const step = (how, can) => { const m = model(); if (!can || !m[how === 'undo' ? 'canUndo' : 'canRedo']) return null; const label = m[how](); if (label === null) return null; const d = how === 'undo' ? 1 : -1; done -= d; undone += d; return label; };
  return {
    counted: (edit) => (...a) => { const v = model().version, r = edit(...a); if (r && model().version !== v) { done++; undone = 0; } return r; },
    undo: () => step('undo', done > 0),
    redo: () => step('redo', undone > 0),
    clear() { done = 0; undone = 0; },
  };
}

export function undoKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const x = e.target;
  if (x?.isContentEditable || x?.tagName === 'TEXTAREA' || (x?.tagName === 'INPUT' && !/^(checkbox|radio|button|color|range)$/.test(x.type))) return null;
  const k = String(e.key).toLowerCase();
  return k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' && !e.shiftKey ? 'redo' : null;
}
