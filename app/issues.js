/* SPDX-License-Identifier: Apache-2.0 */
/**
 * issues.js — the drawing issue log (0.4 D17). No DOM.
 *
 * Every drawing sheet (drawings.js) has a content hash: CRC-32 of what is drawn on it (not an item's tags, vw and mk), title block and revision table
 * left out, so the date or the sheet count never count as a change. Issuing a sheet stores, in the model,
 *   state.issues: [{ sheet (drawings.js sheet id, e.g. "assembly:B1"), number (e.g. "A-B1"), rev, date (yyyy-mm-dd),
 *                    note, hash, id }]
 * The first issue of a sheet is revision A, then B, C … (I and O skipped, as drawing practice does; after Z: AA, AB …).
 * A sheet whose hash differs from the one at its last issue "needs re-issue".
 *
 *   nextRev(rev) → the letter after rev ('' → 'A')
 *   sheetLog(issues, sheetId) → that sheet's issues, oldest first
 *   sheetStatus(sheets, issues) → Map(sheet id → { issued, rev, date, note, changed, count })
 *   planIssue(sheets, issues, ids, { date, note }) → the new issue records (one per id; a sheet issued unchanged is left out
 *     unless `force`)
 *     A sheet may say { covers: [part marks on it], tbHash (what its title block says, when that is kept) }: both go in the record; copies = Map(sheet
 *     id → the hash its printed copy is kept by, issue-copies.js) gives the record's `copy`
 *     plain = the set's plain(): the sheets' hashes in no language, kept with the language they are issued in (sheet-lang.js)
 *     and revAfter: the highest revision its parts had on another sheet (part-sheets.js): its next one comes after it, and until then it counts as changed
 *     A part drawing says { qty: { mark: how many } }, which goes in the record, and qtyWas when it is another now (saidQty): the number stands in its title block, which
 *     the hash leaves out, and the shop cuts by it. The status then says { qtyWas, onlyQty (nothing else changed) }
 *   saidQty(issues, sheetId, marks, counts, kept) → { qty, qtyWas? } of a part drawing. An issue from before qty was kept goes by the pieces its kept mark names (kept-marks.js)
 *   laterRev(a, b) → the later of two revisions
 *   contentHash(items) → the hash of a sheet's drawn items (assembly, GA and part drawings alike)
 *   revsByNumber(issues) → Map(drawing number, and each part mark a sheet covers → its latest rev) for the KISS file's revision field
 *
 * Revision clouds (0.4 D19): an issue also stores `parts`, a print (CRC-32) of every part and footing drawn on the sheet
 * (drawings.js partPrints), of the welds of a welded-on part ('part:weld:<id>') and of the notes on it ('note:<id>'). An assembly drawing and
 * a site detail stand for several pieces: 'part:as:<print>' says what is drawn whichever of them it is drawn from (drawings.js samePieces). cloudBase(log, hash) picks what a sheet's clouds compare against: while the sheet has changed
 * since its last issue, that issue (the clouds show the coming revision); once it is issued, the issue before it (the
 * clouds stay on the revision that made them, as on a printed sheet). No base → no clouds (the first issue, or issues
 * made before 0.4 D19, which have no prints).
 */
// 0.10 BK.48: the revision letters are the shared issue history's (issuelog/history.js: moved there from here, the same rule)
import { nextRev } from './issuelog/history.js';
import { crc32 } from './zip.js';
import { locale } from './i18n.js';
export { nextRev };

/** A sheet's content hash: CRC-32 of what is drawn (pdf.js items), before the title block and revision table. */
export function contentHash(items) {
  const r = (v) => Math.round(v * 100) / 100;
  const flat = items.map((it) => it.k === 'text' ? ['t', it.s, r(it.x), r(it.y), r(it.h), r(it.rot || 0), it.align] : it.k === 'circle' ? ['c', r(it.c[0]), r(it.c[1]), r(it.r)] : it.k === 'image' ? ['i', r(it.x), r(it.y), r(it.w), r(it.h), it.hash || crc32(new TextEncoder().encode(it.data || ''))] : ['p', it.pts.map((p) => [r(p[0]), r(p[1])]), it.closed, it.dash]);
  return crc32(new TextEncoder().encode(JSON.stringify(flat))).toString(16).toUpperCase().padStart(8, '0');
}

/** The later of two revisions ('' the earliest): B after A, AA after Z. */
export const laterRev = (a, b) => ((a || '').length !== (b || '').length ? (a || '').length > (b || '').length : a > b) ? a || '' : b || '';

export const sheetLog = (issues, id) => (issues || []).filter((x) => x.sheet === id);

export function sheetStatus(sheets, issues) {
  const out = new Map();
  for (const sh of sheets) {
    const log = sheetLog(issues, sh.id);
    const last = log[log.length - 1];
    out.set(sh.id, last ? { issued: true, rev: last.rev, date: last.date, note: last.note, changed: last.hash !== sh.hash || (!!sh.revAfter && laterRev(last.rev, sh.revAfter) !== last.rev) || !!sh.qtyWas, ...(sh.qtyWas ? { qtyWas: sh.qtyWas, onlyQty: last.hash === sh.hash } : {}), count: log.length } : { issued: false, rev: '', date: '', note: '', changed: true, count: 0 });
  }
  return out;
}

export function saidQty(issues, id, marks, counts, kept) {
  const qty = Object.fromEntries(marks.map((m) => [m, counts.get(m) || 0])), last = (issues || []).findLast((x) => x.sheet === id);
  const was = last && Object.fromEntries(marks.map((m) => [m, last.qty?.[m] ?? (last.qty ? undefined : kept?.find((k) => k.id === 'part:' + m)?.ids.length)]).filter(([, n]) => n !== undefined));
  return { qty, ...(was && Object.keys(was).some((m) => was[m] !== qty[m]) ? { qtyWas: was } : {}) };
}

export function planIssue(sheets, issues, ids, { date, note = '', force = false, copies = null, plain = null } = {}) {
  const st = sheetStatus(sheets, issues);
  const out = [];
  for (const id of ids) {
    const sh = sheets.find((x) => x.id === id), s = st.get(id);
    if (!sh || (!force && s.issued && !s.changed)) continue;
    out.push({ sheet: id, number: sh.number, rev: nextRev(laterRev(s.rev, sh.revAfter)), date, note: String(note).slice(0, 60), hash: sh.drawnHash || sh.hash, ...(plain?.has(id) ? { lang: locale(), plain: plain.get(id) } : {}), ...(sh.prints ? { parts: { ...sh.prints, ...sh.says } } : {}),
      ...(sh.covers?.length ? { covers: [...sh.covers] } : {}), ...(sh.qty ? { qty: { ...sh.qty } } : {}), ...(sh.tbHash ? { tbHash: sh.tbHash } : {}), ...(copies?.get(id) ? { copy: copies.get(id) } : {}) });
  }
  return out;
}

export function cloudBase(log, hash) {
  const last = log[log.length - 1];
  if (!last) return null;
  const changed = last.hash !== hash;
  const base = changed ? last : log[log.length - 2];
  return base && base.parts ? { parts: base.parts, rev: changed ? nextRev(last.rev) : last.rev } : null;
}

export function revsByNumber(issues) {
  const m = new Map();
  for (const x of issues || []) for (const n of [x.number, ...(x.covers || [])]) m.set(n, x.rev);   // a sheet with several parts: each of them
  return m;
}
