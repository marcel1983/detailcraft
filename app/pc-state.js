/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-state.js — the edits of the point clouds (pc-rec.js), inside model.change(label, (tx) => …), and their reading from a file. No DOM.
 *
 *   addCloud(tx, rec) → id        setCloud(tx, id, patch)        removeCloud(tx, id)        readClouds(j) → { list, dropped }
 * A locked one is shown, hidden, colored, limited and unlocked; it is not moved, read in another way or deleted.
 */
import { t } from './i18n.js';
import { cleanCloud, MAX_CLOUDS } from './pc-rec.js';

const HOLD = new Set(['k', 'up', 'b', 'p', 'q', 'mark', 'kind', 'how', 'name']), ID = /^pc-\d{1,9}$/;
/** By chance and not from the model's counter, as rmod-state.js does: the "Model ref" of the sheets does not change, and two people adding at once do not meet. */
function freshId(taken) { let v; do v = 'pc-' + Math.floor(1e8 + Math.random() * 9e8); while (taken.includes(v)); return v; }
export function addCloud(tx, rec) {
  const c = cleanCloud(rec), s = tx.s, had = s.pointClouds || []; if (!c) throw new Error(t('pc.err.place')); if (had.length >= MAX_CLOUDS) throw new Error(t('pc.err.max', { max: MAX_CLOUDS }));
  const id = freshId(had.map((r) => r.id)); s.pointClouds = [...had, { id, ...c }]; return id;
}
export function setCloud(tx, id, patch) {
  const s = tx.s, r = (s.pointClouds || []).find((x) => x.id === id); if (!r) throw new Error(t('pc.err.away')); if (r.locked && Object.keys(patch).some((k) => HOLD.has(k))) throw new Error(t('pc.err.locked', { name: r.name }));
  const c = cleanCloud({ ...r, ...patch }); if (!c) throw new Error(t('pc.err.place')); s.pointClouds = s.pointClouds.map((x) => (x.id === id ? { id, ...c } : x));
}
export function removeCloud(tx, id) {
  const s = tx.s, r = (s.pointClouds || []).find((x) => x.id === id); if (!r) return; if (r.locked) throw new Error(t('pc.err.locked', { name: r.name }));
  s.pointClouds = s.pointClouds.filter((x) => x.id !== id); if (!s.pointClouds.length) delete s.pointClouds;
}
export function readClouds(j) {
  const raw = Array.isArray(j.pointClouds) ? j.pointClouds : [], list = []; let dropped = Math.max(0, raw.length - MAX_CLOUDS);
  for (const x of raw.slice(0, MAX_CLOUDS)) { const c = cleanCloud(x); if (!c) { dropped++; continue; } list.push({ id: ID.test(x.id) && !list.some((r) => r.id === x.id) ? x.id : freshId([...raw.map((r) => r?.id), ...list.map((r) => r.id)]), ...c }); }
  return { list, dropped };
}
