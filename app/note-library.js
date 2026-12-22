/* SPDX-License-Identifier: Apache-2.0 */
/**
 * note-library.js — the person's own standard notes, to use again on any sheet of any model. No DOM. They stay in this browser (localStorage) or in a file the
 * person saves; a model has only the text of the notes put on its sheets.
 *
 *   readNotes(storage) → [text]; keepNotes(storage, list) → was it kept; cleanNotes(list) → texts, none empty, twice or too long
 *   notesFile(list) → the file's text; readNotesFile(text) → [text], or null when it is not one
 */
export const NOTES_KEY = 'detailcraft.standard-notes', NOTES_MAX = 300, NOTE_MAX = 2000;
const FORMAT = 'detailcraft-standard-notes';

export function cleanNotes(list) {
  const out = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    const s = typeof x === 'string' ? x.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, NOTE_MAX) : '';
    if (s && out.size < NOTES_MAX) out.add(s);
  }
  return [...out];
}
export function readNotes(storage) { try { return cleanNotes(JSON.parse(storage?.getItem(NOTES_KEY) || '[]')); } catch { return []; } }
export function keepNotes(storage, list) { try { storage.setItem(NOTES_KEY, JSON.stringify(cleanNotes(list))); return true; } catch { return false; } }
export const notesFile = (list) => JSON.stringify({ format: FORMAT, version: 1, notes: cleanNotes(list) }, null, 1) + '\n';
export function readNotesFile(text) {
  try { const j = JSON.parse(text); return j?.format === FORMAT && Number(j.version) <= 1 && Array.isArray(j.notes) ? cleanNotes(j.notes) : null; } catch { return null; }
}
