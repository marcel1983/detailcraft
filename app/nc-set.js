/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-set.js — every NC file of a model by a machine's choices (nc-machine.js), their names, and what is told of each part mark. No DOM.
 *
 *   ncSet({ built, marks, order, opt, pieces }) → { files: [{ name, data }], rows, skipped, unmarked, unsigned, pieces }
 *       rows: [{ mark, count, part, why } | { mark, count, part, files: [names], text, has, unmarked, unsigned }], one for each part mark
 *       skipped, unmarked, unsigned: the marks with no file, without the outlines of welded pieces, without their own mark
 *       pieces: a shop splice's { files, skipped, pieces } (splice-nc.js), put with the rest
 */
import { markOutlines } from './nc1.js';
import { ncFile } from './nc-file.js';
import { placesOf } from './nc-places.js';
import { NC_DEFAULTS, fileName } from './nc-machine.js';

const NONE = { outlines: [], under: [], differ: false };
export const hasSign = (data) => /^SI\r$/m.test(data);   // the part mark is in this NC1 file

/** One part mark's file, or why it has none. */
export function ncRow(row, { built, order, opt = NC_DEFAULTS }) {
  const part = built.byId.get(row.ids[0]), out = { mark: row.mark, count: row.count, part };
  const make = (count, id = row.ids[0]) => {
    const it = built.byId.get(id), ko = opt.marks === 'none' ? NONE : opt.marks === 'all' ? placesOf(opt.each === 'piece' ? [id] : row.ids, built) : markOutlines(opt.each === 'piece' ? [id] : row.ids, built);
    return { ko, ...ncFile(it, { order, mark: row.mark, count, phase: String(it.phase || 1), outlines: ko.outlines, under: ko.under }, opt) };
  };
  if (!part) return { ...out, why: '' };
  const f = make(opt.each === 'piece' ? 1 : row.count);
  if (f.why) return { ...out, why: f.why };
  return { ...out, text: f.text, has: f.has, unmarked: f.ko.differ, unsigned: opt.sign && !hasSign(f.text), more: opt.each === 'piece' ? row.ids.slice(1).map((id) => make(1, id).text) : [] };
}

export function ncSet({ built, marks, order, opt = NC_DEFAULTS, pieces = null }) {
  const taken = new Set(), files = [], rows = [];
  for (const r of marks.parts) {
    const q = ncRow(r, { built, order, opt });
    rows.push(q);
    if (!q.text) continue;
    const word = { mark: r.mark, order, phase: q.part.phase || 1, profile: q.part.profileName, material: q.part.material, count: opt.each === 'piece' ? 1 : r.count }, many = opt.each === 'piece' && r.count > 1;
    q.files = [q.text, ...q.more].map((data, i) => {
      const piece = r.mark + (many ? '-' + (i + 1) : ''), pattern = many && !opt.name.includes('{piece}') ? opt.name.replace('{mark}', '{piece}') : opt.name, name = fileName(pattern, { ...word, piece }, taken) + '.' + opt.ext;
      files.push({ name, data }); return name;
    });
  }
  const extra = pieces ? pieces.files.map((f) => ({ ...f, name: fileName('{mark}', { mark: f.name.replace(/\.nc1$/, '') }, taken) + '.' + opt.ext })) : [];
  const lost = (list) => list.filter((f) => !hasSign(f.data)).map((f) => f.name.replace(/\.[^.]+$/, ''));
  return {
    files: [...files, ...extra], rows, pieces: pieces?.pieces || [],
    skipped: [...rows.filter((r) => !r.text).map((r) => r.mark), ...(pieces?.skipped || [])], unmarked: rows.filter((r) => r.unmarked).map((r) => r.mark),
    unsigned: opt.sign ? [...rows.filter((r) => r.unsigned).map((r) => r.mark), ...lost(extra)] : [],
  };
}
