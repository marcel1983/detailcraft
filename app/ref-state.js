/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-state.js — the edits of the backgrounds (ref-rec.js), inside model.change(label, (tx) => …), and their reading from a file. No DOM.
 *
 *   addBackground(tx, rec) → id          setBackground(tx, id, patch)          removeBackground(tx, id)
 *   readBackgrounds(j, uid) → { list, files, dropped, lost }        from a file; lost: how many were kept in the model and are not in it any more
 *   keptSize(model) → characters of the files kept now
 * A locked one is shown or hidden, faded and its layers switched, and unlocked; nothing else.
 */
import { t } from './i18n.js';
import { cleanBackground, readRefFiles, fileHash, MAX_BACKGROUNDS } from './ref-rec.js';

const LOOK = new Set(['hidden', 'opacity', 'gray', 'over', 'on', 'off', 'locked', 'hash']);
export function addBackground(tx, rec) {
  const c = cleanBackground(rec), s = tx.s;
  if (!c) throw new Error(t('bg.err.bad'));
  if ((s.backgrounds || []).length >= MAX_BACKGROUNDS) throw new Error(t('bg.err.max', { max: MAX_BACKGROUNDS }));
  const id = tx.nextId('u');
  s.backgrounds = [...(s.backgrounds || []), { id, ...c }];
  return id;
}
export function setBackground(tx, id, patch) {
  const s = tx.s, r = (s.backgrounds || []).find((x) => x.id === id);
  if (!r) throw new Error(t('bg.err.gone'));
  if (r.locked && !Object.keys(patch).every((k) => LOOK.has(k))) throw new Error(t('bg.err.locked', { name: r.name }));
  const c = cleanBackground({ ...r, ...patch });
  if (!c) throw new Error(t('bg.err.place'));
  s.backgrounds = s.backgrounds.map((x) => (x.id === id ? { id, ...c } : x));
}
export function removeBackground(tx, id) {
  const s = tx.s, r = (s.backgrounds || []).find((x) => x.id === id);
  if (!r) return;
  if (r.locked) throw new Error(t('bg.err.locked', { name: r.name }));
  s.backgrounds = s.backgrounds.filter((x) => x.id !== id);
  if (!s.backgrounds.length) delete s.backgrounds;
}
export function readBackgrounds(j, uid) {
  const raw = Array.isArray(j.backgrounds) ? j.backgrounds : [], files = raw.length ? readRefFiles(j.refFiles) : [], have = new Set(files.map(fileHash)), list = [];
  let dropped = Math.max(0, raw.length - MAX_BACKGROUNDS), lost = 0;
  for (const x of raw.slice(0, MAX_BACKGROUNDS)) {
    const c = cleanBackground(x);
    if (!c) { dropped++; continue; }
    if (c.hash && !have.has(c.hash)) { c.hash = ''; lost++; }
    if (c.was?.hash && !have.has(c.was.hash)) c.was.hash = '';
    list.push({ id: uid(x.id, 'u'), ...c });
  }
  return { list, files, dropped, lost };
}
/** The fingerprints of the files the backgrounds of a state name. */
export const namedFiles = (s) => [...new Set((s.backgrounds || []).flatMap((r) => [r.hash, r.was?.hash]).filter(Boolean))];
export const keptSize = (m) => namedFiles(m.state).reduce((n, h) => n + (m.refFiles.get(h)?.length || 0), 0);
/** How many files the backgrounds say are in the model are not in this window (too large for a live session to send). */
export const notHere = (m) => namedFiles(m.state).filter((h) => !m.refFiles.has(h));
