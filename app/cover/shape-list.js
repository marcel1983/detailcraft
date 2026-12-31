/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the app words them (cover.file.*) */
/**
 * cover/shape-list.js — shapes of sheets out of a project: a file that can be shared, and "my list" on this computer. No DOM. What is read is untrusted: each shape goes through checkShape (shapes.js).
 *
 *   toFile(shapes) → text                { format, version, shapes: [{ name, source, … }] }, without numbers of a project
 *   fromFile(text) → { list, dropped: [{ name, why, vars }] } | { error: 'big' | 'bad' | 'newer' | 'none' }
 *   readMine(storage) → { list, locked }          storage: localStorage or a stand-in. locked: the list there is of a newer program, or damaged, and is not written over
 *   writeMine(storage, list) → was it kept        withShape(list, s) → the list with it, in the place of the one of that name       without(list, name)
 *   wouldReplace(list, s) → the one of that name when it says something else, or null      sameShape(a, b)
 */
import { checkShape, isSeamed, lineText, OWN } from './shapes.js';

export const FILE_FORMAT = 'detailcraft-sheet-profiles', FILE_VERSION = 2, FILE_BYTES = 4e6, MINE_KEY = 'detailcraft.sheet-profiles';
const bare = (s) => { const r = checkShape(s); return r.ok ? r.s : null; }, nameOf = (s) => lineText(s?.name, OWN.name), low = (s) => nameOf(s).toLowerCase();
/** The same whatever the order in which it was written. */
const plain = (v) => (Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, plain(v[k])])) : v);
export const sameShape = (a, b) => nameOf(a) === nameOf(b) && JSON.stringify(plain(bare(a))) === JSON.stringify(plain(bare(b)));   // the name first: a long list of long shapes from a file is not checked again for each pair

/** Version 2 only for what a build before it would leave out (shapes.js isSeamed): any other list stays one that it can read. */
export function toFile(list) { const shapes = list.map(bare).filter(Boolean); return JSON.stringify({ format: FILE_FORMAT, version: shapes.some(isSeamed) ? FILE_VERSION : 1, shapes }, null, 1); }
export function fromFile(text) {
  if (typeof text !== 'string') return { error: 'bad' }; if (text.length > FILE_BYTES) return { error: 'big' };
  let j; try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { error: 'bad' }; }
  if (!j || typeof j !== 'object' || j.format !== FILE_FORMAT || !Number.isInteger(j.version) || j.version < 1) return { error: 'bad' }; if (j.version > FILE_VERSION) return { error: 'newer' }; if (!Array.isArray(j.shapes)) return { error: 'bad' };
  const list = [], dropped = [];
  for (const x of j.shapes.slice(0, OWN.most * 2)) { const r = checkShape(x), i = r.ok ? list.findIndex((q) => low(q) === low(r.s)) : -1; if (i >= 0) list[i] = r.s; else if (r.ok && list.length < OWN.most) list.push(r.s); else dropped.push({ name: lineText(x?.name, OWN.name), why: r.why || 'many', vars: r.vars || { n: OWN.most } }); }
  return list.length ? { list, dropped } : { error: 'none', dropped };
}

export function readMine(storage) {
  let text = null; try { text = storage?.getItem(MINE_KEY) ?? null; } catch { return { list: [], locked: true }; } if (!text) return { list: [], locked: !storage };
  const r = fromFile(text), empty = r.error === 'none' && !r.dropped.length; return { list: r.list || [], locked: !!r.error && !empty };
}
export function writeMine(storage, list) { if (readMine(storage).locked) return false; try { storage.setItem(MINE_KEY, toFile(list.slice(0, OWN.most))); return true; } catch { return false; } }
export function withShape(list, s) { const x = bare(s); if (!x) return list; const i = list.findIndex((q) => low(q) === low(x)); return i < 0 ? [...list, x].slice(0, OWN.most) : list.map((q, k) => (k === i ? x : q)); }
export const without = (list, name) => list.filter((q) => low(q) !== String(name).toLowerCase());
export function wouldReplace(list, s) { const had = list.find((q) => low(q) === low(s)); return had && !sameShape(had, s) ? had : null; }
