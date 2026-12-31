/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-set.js — every NC file of a model by a machine's choices (nc-machine.js), their names, and what is told of each part mark. No DOM.
 *
 *   ncSet({ built, marks, order, opt, pieces }) → { files: [{ name, data }], rows, skipped, bought, unmarked, unsigned, pieces, renamed }
 *       rows: [{ mark, count, part, why } | { mark, count, part, files: [names], text, has, unmarked, unsigned }], one for each part mark
 *       skipped, bought, unmarked, unsigned: the marks with no file, those of what is bought to size, such as grating, without the outlines of welded pieces, without their own mark
 *       renamed: [[the name it would have, the name it has]] of files whose names differ only in capitals, or are kept by the system (file-names.js)
 *       pieces: a shop splice's { files, skipped, pieces } (splice-nc.js), put with the rest
 * The file of a mark names every steel grade its pieces have (marks-by-rule.js asRow); that of one piece its own. Where each assembly has a number of its own (B5/2)
 * and the part has the assembly's mark, the file of that piece is B5-2, not a number counted another way.
 */
import { distinctNames } from './file-names.js';
import { markOutlines } from './nc1.js';
import { ncFile } from './nc-file.js';
import { placesOf } from './nc-places.js';
import { NC_DEFAULTS, fileName } from './nc-machine.js';

const NONE = { outlines: [], under: [], differ: false };
export const hasSign = (data) => /^SI\r$/m.test(data);   // the part mark is in this NC1 file

/** One part mark's file, or why it has none. */
export function ncRow(row, { built, marks = null, order, opt = NC_DEFAULTS }) {
  const part = built.byId.get(row.ids[0]), out = { mark: row.mark, count: row.count, part };
  const make = (count, id = row.ids[0]) => {
    const it = built.byId.get(id), ko = opt.marks === 'none' ? NONE : opt.marks === 'all' ? placesOf(opt.each === 'piece' ? [id] : row.ids, built) : markOutlines(opt.each === 'piece' ? [id] : row.ids, built);
    return { ko, ...ncFile(opt.each === 'piece' ? it : marks?.byRule?.asRow(it) ?? it, { order, mark: row.mark, count, phase: String(it.phase || 1), outlines: ko.outlines, under: ko.under }, opt) };
  };
  if (!part) return { ...out, why: '' };
  const f = make(opt.each === 'piece' ? 1 : row.count);
  if (f.why) return { ...out, why: f.why };
  return { ...out, text: f.text, has: f.has, unmarked: f.ko.differ, unsigned: opt.sign && !hasSign(f.text), more: opt.each === 'piece' ? row.ids.slice(1).map((id) => make(1, id).text) : [] };
}

export function ncSet({ built, marks, order, opt = NC_DEFAULTS, pieces = null }) {
  const files = [], rows = [], R = marks.byRule, isNo = (r) => !!R?.no && r.ids.every((id) => R.no.has(id) && marks.asmMark.get(id) === r.mark);
  for (const r of marks.parts) {
    const q = ncRow(r, { built, marks, order, opt });
    rows.push(q);
    if (!q.text) continue;
    const word = { mark: r.mark, order, phase: q.part.phase || 1, profile: q.part.profileName, material: (opt.each === 'piece' ? q.part : R?.asRow(q.part) ?? q.part).material, count: opt.each === 'piece' ? 1 : r.count }, many = opt.each === 'piece' && r.count > 1, no = many && isNo(r);
    q.files = [q.text, ...q.more].map((data, i) => {
      const piece = r.mark + (many ? '-' + (no ? R.no.get(r.ids[i]) : i + 1) : ''), pattern = many && !opt.name.includes('{piece}') ? opt.name.replace('{mark}', '{piece}') : opt.name, own = built.byId.get(r.ids[i]), name = fileName(pattern, { ...word, ...(many ? { material: own.material, phase: own.phase || 1 } : {}), piece }, null) + '.' + opt.ext;
      files.push({ name, data }); return name;
    });
  }
  const extra = pieces ? pieces.files.map((f) => ({ ...f, name: fileName('{mark}', { mark: f.name.replace(/\.nc1$/, '') }, null) + '.' + opt.ext })) : [];
  const D = distinctNames([...files, ...extra]); let k = 0;
  for (const q of rows) if (q.files) q.files = q.files.map(() => D.files[k++].name);
  const lost = (list) => list.filter((f) => !hasSign(f.data)).map((f) => f.name.replace(/\.[^.]+$/, ''));
  return {
    files: D.files, renamed: D.changed, rows, pieces: pieces?.pieces || [],
    skipped: [...rows.filter((r) => !r.text && !r.part?.bought).map((r) => r.mark), ...(pieces?.skipped || [])], bought: rows.filter((r) => r.part?.bought).map((r) => r.mark), unmarked: rows.filter((r) => r.unmarked).map((r) => r.mark),
    unsigned: opt.sign ? [...rows.filter((r) => r.unsigned).map((r) => r.mark), ...lost(D.files.slice(files.length))] : [],
  };
}
