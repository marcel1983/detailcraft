/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-older.js — a copy of a model for a build that has no connections of the user's (before file version 9): the joints made with one become the loose plates,
 * bolts and welds they are made of. No DOM.
 *
 *   withoutOwn(state) → { model, n } with n joints taken apart and no definitions, or { why }: a joint that cannot be, and the reason. The state given is not changed
 */
import { Model } from './model.js';
import { build } from './build.js';
import { takeAll, differsFrom } from './own-apart.js';
import { OWN_TYPES } from './conn-own.js';
import { t } from './i18n.js';

export function withoutOwn(state) {
  const ids = state.connections.filter((c) => OWN_TYPES.includes(c.type)).map((c) => c.id), copy = structuredClone(state), locked = new Set(copy.members.filter((m) => m.locked).map((m) => m.id)), no = (id, why) => ({ why: t('own.older.no', { id, why }) });
  for (const m of copy.members) delete m.locked;   // the copy is another file: what is locked here is locked there again
  const model = new Model(copy);
  if (ids.length) {
    const built = build(state), bad = ids.find((id) => !built.infos.has(id) || built.problems.some((p) => p.ref === id && p.hard)); if (bad) return no(bad, built.problems.find((p) => p.ref === bad && p.hard)?.text || '');
    let got; try { model.change('older', (tx) => { got = takeAll(tx, built, state, ids); }); } catch (e) { return { why: t('own.older.no-any', { why: e.message }) }; }
    const after = build(model.state); for (const g of got) { const d = differsFrom(built, after, state, g); if (d.length) return no(g.id, d.join('; ')); }
  }
  delete model.state.ownConns; for (const m of model.state.members) if (locked.has(m.id)) m.locked = true;
  return { model, n: ids.length };
}
