/* SPDX-License-Identifier: Apache-2.0 */
/**
 * save-file.js — what is known after a file was written: which version of the model it holds, and whether an export was saved at all. No DOM.
 *
 *   writeModel(host, model, { target, name, types }) → host.js save()'s result. The model is marked saved at the version that was sent: an edit
 *       made while the file was being written stays unsaved
 *   saved(result, print) → boolean   the end of a download: true when it was saved. A failure is said; the person closing the window is not one.
 *       A host that answers nothing (undefined) has saved it
 */
import { t as tr } from './i18n.js';

export async function writeModel(host, model, o) {
  const version = model.version;
  const r = await host.save({ ...o, data: model.toJSON() });
  if (r.ok) model.markSaved(version);
  return r;
}

export function saved(r, print) {
  if (!r || r.ok) return true;
  if (!r.cancelled) print(tr('file.save.failed', { error: String(r.error?.message || r.error || '') }));
  return false;
}

/** This window's part in a session is over before another model opens here: the host ends it for everyone, anyone else leaves. False when none is running. */
export function leaveSession(client) {
  if (!client || client.final) return false;
  if (client.role === 'host') { try { client.end(); } catch { /* not connected */ } }
  client.leave();
  return true;
}
