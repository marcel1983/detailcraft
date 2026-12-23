/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-state.js — the edits of the reference models (rmod-rec.js), inside model.change(label, (tx) => …), and their reading from a file. No DOM.
 *
 *   addRefModel(tx, rec) → id        setRefModel(tx, id, patch)        removeRefModel(tx, id)
 *   readRefModels(j, have) → { list, dropped, lost }        from a file; have: the fingerprints of the files that came with it
 * A locked one is shown or hidden, faded, colored and unlocked; it is not moved, replaced or deleted.
 */
import { t } from './i18n.js';
import { cleanRefModel, MAX_REFMODELS } from './rmod-rec.js';

const LOOK = new Set(['hidden', 'opacity', 'color', 'tint', 'tints', 'off', 'gone', 'locked', 'hash']), ID = /^rm-\d{1,9}$/;
/** By chance and not from the model's counter, and written so that no counter takes it for one of its own: the "Model ref" of the sheets does not change, and two people adding at once do not meet. */
function freshId(taken) { let v; do v = 'rm-' + Math.floor(1e8 + Math.random() * 9e8); while (taken.includes(v)); return v; }
const get = (s, id) => { const r = (s.refModels || []).find((x) => x.id === id); if (!r) throw new Error(t('rm.err.away')); return r; };
export function addRefModel(tx, rec) {
  const c = cleanRefModel(rec), s = tx.s, had = s.refModels || [];
  if (!c) throw new Error(t('rm.err.place')); if (had.length >= MAX_REFMODELS) throw new Error(t('rm.err.max', { max: MAX_REFMODELS }));
  const id = freshId(had.map((r) => r.id)); s.refModels = [...had, { id, ...c }]; return id;
}
export function setRefModel(tx, id, patch) {
  const s = tx.s, r = get(s, id); if (r.locked && !Object.keys(patch).every((k) => LOOK.has(k))) throw new Error(t('rm.err.locked', { name: r.name }));
  const c = cleanRefModel({ ...r, ...patch }); if (!c) throw new Error(t('rm.err.place'));
  s.refModels = s.refModels.map((x) => (x.id === id ? { id, ...c } : x));
}
export function removeRefModel(tx, id) {
  const s = tx.s, r = (s.refModels || []).find((x) => x.id === id); if (!r) return; if (r.locked) throw new Error(t('rm.err.locked', { name: r.name }));
  s.refModels = s.refModels.filter((x) => x.id !== id); if (!s.refModels.length) delete s.refModels;
}
export function readRefModels(j, have) {
  const raw = Array.isArray(j.refModels) ? j.refModels : [], list = []; let dropped = Math.max(0, raw.length - MAX_REFMODELS), lost = 0;
  for (const x of raw.slice(0, MAX_REFMODELS)) {
    const c = cleanRefModel(x); if (!c) { dropped++; continue; }
    if (c.hash && !have.has(c.hash)) { c.hash = ''; lost++; } if (c.was?.hash && !have.has(c.was.hash)) c.was.hash = '';
    list.push({ id: ID.test(x.id) && !list.some((r) => r.id === x.id) ? x.id : freshId([...raw.map((r) => r?.id), ...list.map((r) => r.id)]), ...c });
  }
  return { list, dropped, lost };
}
