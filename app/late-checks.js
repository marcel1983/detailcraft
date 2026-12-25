/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here: the caller says "checking" */
/**
 * late-checks.js — the checks that come after the picture (Problems: draft joints, congestion, what a wrench or a torch cannot reach …). No DOM.
 *
 * An edit first shows the model; then these run in turn, a few milliseconds at a time, so the window goes on answering. A new edit stops the turn that is running and
 * starts it again: what a check has kept (its own cache) is not lost. A check gives its list only when it is whole: half a list is never shown.
 *
 *   const L = lateChecks({ onState(busy, left) })
 *   L.start([{ id, run() → list | generator whose return value is the list, done(list) }])   all of them, in this order; what was waiting is dropped
 *   L.busy()                     has any of them still to end? What the lists say is then from before the last edit
 *   L.settle()                   runs what is left at once (for who must answer now: a report asked for by a script)
 *   L.whenDone() → Promise       resolves when nothing is left, also when more edits come in between
 * A check that fails leaves its last list, and is told to `onError(id, error)`.
 */
const isSteps = (r) => !!r && typeof r.next === 'function' && typeof r[Symbol.iterator] === 'function';

export function lateChecks({ slice = 10, wait = null, now = () => performance.now(), onState = () => {}, onError = () => {} } = {}) {
  const later = wait || ((f) => { const h = setTimeout(f, 0); return () => clearTimeout(h); });
  let queue = [], steps = null, stop = null, waiting = [], was = false, inside = false;
  const tell = () => { const b = queue.length > 0; if (b !== was) { was = b; onState(b, queue.length); } if (!b && waiting.length) { const w = waiting; waiting = []; for (const f of w) f(); } };
  /** One step of the first check. */
  function step() {
    const q = queue[0];
    let list;
    try {
      if (!steps) { const r = q.run(); if (isSteps(r)) { steps = r; return; } list = r; }
      else { const r = steps.next(); if (!r.done) return; list = r.value; }
    } catch (e) { onError(q.id, e); queue.shift(); steps = null; return; }
    queue.shift(); steps = null;
    try { q.done(list); } catch (e) { onError(q.id, e); }
  }
  function work(until) {
    if (inside) return;
    inside = true;
    try { while (queue.length && now() < until) step(); } finally { inside = false; }
  }
  const turn = () => { stop = null; work(now() + slice); if (queue.length && !stop) stop = later(turn); tell(); };
  return {
    start(list) { queue = [...list]; steps = null; stop?.(); stop = queue.length ? later(turn, true) : null; tell(); },   // a turn that was waiting goes: the picture of this edit comes before it
    busy: () => queue.length > 0,
    settle() { if (!queue.length || inside) return; work(Infinity); stop?.(); stop = null; tell(); },
    whenDone: () => (queue.length ? new Promise((r) => waiting.push(r)) : Promise.resolve()),
  };
}

/** After the picture: the first turn waits until the frame with the edit is drawn (or a quarter of a second, in a window that draws no frames); the others only until the page is free. */
export const afterFrame = (f, first) => {
  let h = 0, r = 0, off = false;
  const go = () => { if (off) return; off = true; clearTimeout(h); if (r) cancelAnimationFrame(r); f(); };
  if (first && typeof requestAnimationFrame === 'function') { r = requestAnimationFrame(() => { r = 0; if (!off) h = (clearTimeout(h), setTimeout(go, 0)); }); h = setTimeout(go, 250); }
  else h = setTimeout(go, 0);
  return () => { off = true; clearTimeout(h); if (r) cancelAnimationFrame(r); };
};
