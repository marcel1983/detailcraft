/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-hold.js — a large delete in a project of the shop's server is asked before it goes on the line (central.js). No DOM. What is large: central-guard.js.
 *
 *   holdLarge(client, { model, guard, manages, ask, why, changed, now }) → { asking (the edit it is about, or null), no() , merge(list) , again() }
 *        guard()     { on, who } as the server said, or null while it has not yet      manages()   may he manage the project
 *        ask(W)      W: judge() of central-guard.js → { done: Promise<yes?>, close() }        why(n, b)   why edit n is put back, for the words
 *        merge(list) what the server knows of his deletes and this window does not (he has two windows open)
 *
 * The edit is made on the screen at once, as every edit is. While the question is open it and every edit after it stay here: the server takes the edits of a window only in their order. Others' work goes on coming in, and the
 * client puts what waits on top of it again. Yes: the edit carries how many deletes he said yes to (`big`), and all that waited goes in its order. No: it is put back, with what waited behind it, which is named.
 * An edit kept from a window that was closed meanwhile has no `big`, so the next window asks again. Undo and redo go the same way; an undo during the question is a no.
 */
import { canDelete, goneOf, judge, Recent } from './central-guard.js';

export function holdLarge(client, { model, guard, manages, ask, why, changed = () => {}, now = Date.now }) {
  const send = client.sendEdit.bind(client), wait = new Set(), recent = new Recent(), own = () => client.pending.filter((p) => !p.by || p.by === client);
  let asked = null;
  /** What to do with an edit now: 'go' | 'later' (the model is still on its way) | judge(): to be asked. */
  function look(p) {
    if (p.big || p.free || !guard()?.on || !canDelete(p.ops)) return 'go';
    if (client.loading) return 'later';
    const w = p.weigh ||= goneOf(p.ops, p.inverse, model().state), W = judge(w.gone, w.left, recent.left(model().state, now()));
    if (W.large) return W;
    recent.add(w.gone, now()); p.free = true; return 'go';
  }
  function pump() {
    if (asked) return;
    for (const p of own()) {
      if (!wait.has(p.n)) continue;
      const W = look(p);
      if (W === 'later') return;
      if (W === 'go') { wait.delete(p.n); send(p); continue; }
      if (guard().who === 'manage' && !manages()) return back(p, { code: 'big-manage', num: W.n, of: W.of });
      return question(p, W);
    }
  }
  function question(p, W) {
    const q = asked = { p, W, ...ask(W) }; changed();
    q.done.then((yes) => {
      if (asked !== q) return;
      asked = null;
      if (!own().includes(p)) return pump();
      if (yes !== true) return back(p, { code: 'asked' });
      p.big = W.total; recent.clear(); pump(); changed();
    }, () => { if (asked === q) { asked = null; back(p, { code: 'asked' }); } });
  }
  /** Puts it back, and all that waits behind it. */
  function back(p, b) {
    for (const q of own()) if (wait.has(q.n) && q.n >= p.n) { const w = q === p ? b : { code: 'behind' }; wait.delete(q.n); why(q.n, w); client.inbox.push({ refuse: true, n: q.n, reason: w.code }); }
    client.flushSoon(); changed();
  }
  client.sendEdit = (p) => { if (client.tellSeen) p.seen ??= client.q; wait.add(p.n); pump(); };
  const H = {
    get asking() { return asked ? asked.p : null; },
    no() { if (!asked) return false; const q = asked; asked = null; q.close?.(); back(q.p, { code: 'asked' }); return true; },
    merge: (list) => recent.take(list, now()), again: pump,
  };
  client.on('loaded', () => { for (const p of own()) if (wait.has(p.n)) delete p.weigh; pump(); });
  const { undo, redo } = client; client.undo = () => (H.no() ? true : undo.call(client)); client.redo = () => (asked ? false : redo.call(client));
  return H;
}
