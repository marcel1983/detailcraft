/* SPDX-License-Identifier: Apache-2.0 */
/**
 * part-sheets.js — several small parts on one sheet (state.partSheets, sheet-state.js; sheetSetup.pack says which). No DOM. small-part.js draws each.
 *
 * Which part is on which sheet is stored, never worked out again: a new plate does not move the others, and an issued sheet stays as it is. A record's
 * `parts` are its cells, row by row from the top left: the id of one piece of a part mark, '' for a free cell. A part deleted leaves its cell empty. The cells
 * share the drawing area evenly, so how many there are and the paper say how large each is. `forms` has the print of each piece's form (kept-marks.js),
 * which finds an equal piece when the one named is deleted. `moved`: those a person put on it though they were issued on a sheet of their own; any other part
 * issued that way keeps its sheet. `movedRev`: the revision that sheet had then; issued again since, the part is on its own once more.
 *
 *   packPlan(good, byId, ctx) → who is where, or null when nothing is packed. good: shopSet's rows, one per part mark that can be drawn. { alone: the rows that
 *       keep their own sheet, no(row), total: the number of a sheet and how many there are }; the rest is packSheets'
 *   packSheets(sheets, ctx) → the part drawings as they are issued: those of their own, then the packed ones, { id 'parts:<id>', number, kind: 'shop',
 *       covers: [marks], partMarks, cells: [{ id: the piece drawn, name: the one the record names, which its views are called by, mark, box, n } | null], … } with the fields every sheet of shopSet has. issues.js planIssue stores
 *       `covers`, and revsByNumber gives each of those marks the sheet's revision. A part that does not fit its cell any more keeps a sheet of its own, which
 *       says why (`packWhy`), and its cell says where it is. revAfter: the highest revision a part of the sheet was issued with on another sheet
 *       A scale asked for that some parts do not fit at is in scaleNotes with their `marks`
 *   suggest(built, marks, info, { mode, moved }) → { sheets: [{ id | null, number, parts, forms, scale? }], drop: [ids], apart: [{ mark, why }], placed }:
 *       what packing would write; nothing is written. info: what shopSet is called with. mode 'add': only parts on no sheet yet, in the free cells of sheets
 *       not issued, then on new ones; 'again': the sheets not issued are filled afresh. moved: also the parts issued on a sheet of their own
 *   write(tx, plan, ctx) one undo step's work: the records, and what a person put on the sheets goes with its part. takeApart(tx, id, ctx) the parts of a sheet
 *       back to their own; ctx = { state, marks, built }. Both → how many things had no place to go: moved views and dimensions, mostly; and ctx.loose: how many notes
 *       and changed welds are on no sheet now, being about none of the parts
 *   cellParts(record's id, ctx), cellBoxes(record's id, ctx) → the parts on a sheet, and where
 *   marksOn(rec, state, marks) → the part marks a record's cells stand for
 *   PACK_DEFAULTS, packOf(state) → the project's settings; issuedIds(state) → Set of the packed sheets (their records' ids) with an issue
 *   Why a part keeps its own sheet: 'kind' 'large' 'issued' 'edited' 'alone' and small-part.js special and fitCell's: t('pack.why.<it>')
 */
import { t } from './i18n.js';
import { paperName } from './paper.js';
import { dimStyle, withDims, plateText, lenText } from './dim-style.js';
import { sheetLog, laterRev } from './issues.js';
import { optionsFor, recordsOf, sheetScale } from './sheet-context.js';
import { sheetOf, onOf, mover } from './sheet-anchor.js';
import { shopWelds } from './member-welds.js';
import { dimsFor } from './dim-rules.js';
import { drawTitle } from './title-layout.js';
import { printOf } from './kept-marks.js';
import { crc32 } from './zip.js';
import { weldForm } from './marks.js';
import { partLines } from './mark-notes.js';
import { paintLines } from './paint-notes.js';   // areas without paint
import { asmsOf, weldWays, weldLines, weldLine, shopRefusal } from './shop.js';
import { KIT } from './drawings.js';
import { fitCell, smallKind, special, viewId, CELL_SCALES } from './small-part.js';

export const PACK_DEFAULTS = Object.freeze({ kinds: ['plate', 'angle'], maxSize: [600, 400], minScale: 10, perSheet: 6, order: 'mark', group: false, sameScale: false });
export const packOf = (state) => ({ ...PACK_DEFAULTS, ...(state?.sheetSetup?.pack || {}) });
const COARSEST = 25;   // a cell already on a sheet is drawn down to this scale; the settings' smallest scale is for choosing the parts
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const sheetId = (id) => 'parts:' + id;
export const issuedIds = (state) => new Set((state?.issues || []).filter((x) => x.sheet.startsWith('parts:')).map((x) => x.sheet.slice(6)));
const formOf = (marks, mark) => printOf(marks.forms.get('part:' + mark) || mark);

/** The cells of a sheet: as many columns as make them nearest to 5 wide by 4 high, and the least left over. */
function gridOf(kit, count, cols = 0) {
  const A = kit.area(), W = A.x1 - A.x0, H = A.y1 - A.y0 - 2, off = (c) => { const r = Math.ceil(count / c); return Math.abs(Math.log(W / c / (H / r) / 1.25)) + (c * r - count) * 0.12; };
  if (!cols) for (let c = 1; c <= Math.min(12, count); c++) if (!cols || off(c) < off(cols) - 1e-9) cols = c;
  const rows = Math.ceil(count / cols), w = W / cols, h = H / rows;
  return { cols, rows, w, h, at: (i) => ({ x: A.x0 + (i % cols) * w, y: A.y1 - 2 - (Math.floor(i / cols) + 1) * h }) };
}

/** What a part's own drawing is given (shop.js shopSet), for its cell. */
function infoOf(row, part, ctx, here = null) {
  if (!ctx.weldsOf) { ctx.weldsOf = new Map(); for (const w of ctx.built.welds) for (const id of w.between) (ctx.weldsOf.get(id) || ctx.weldsOf.set(id, []).get(id)).push(w); }
  const { marks } = ctx, { weldsOf } = ctx, plate = part.profile.kind === 'PL', ways = weldWays(weldsOf, marks, row), welds = shopWelds(part, { weldsOf, byId: ctx.built.byId, marks, ways, state: ctx.state }), lines = weldLines(ways, marks, plate, 1e4, 99, here);
  if (lines.length && plate) for (const q of welds) q.mark = (q.mark + ' (' + ways[0].asm + ')').trim();
  return { ...ctx.info, ctx, mark: row.mark, count: row.count, asmMark: asmsOf(marks, row), welds, ways, weld: lines.length ? '' : weldLine(ctx.info, part, weldsOf.get(part.id), here), weldLines: [...lines, ...partLines(ctx, row, part), ...(ctx.state ? paintLines(ctx, row) : [])] };
}

/** Runs fn with a packed sheet's own paper and scale (fn is given all it has of its own). rec null: a sheet not made yet. */
function onPacked(ctx, rec, part, said, fn) {
  const { info, kit } = ctx, o = rec ? optionsFor(ctx, sheetId(rec.id), { kind: 'shop', part }) : {};
  return kit.withSheet({ paper: o.paper ?? rec?.paper ?? info.paper ?? 'A3', block: info.block || 'corner', office: info.office || null, dims: info.dims || dimStyle(), scale: o.scale || null, said }, () => fn(o));
}
/** fn in the dimension settings of one part of that sheet: the project's rules go by the kind of part (dim-rules.js). */
const styled = (ctx, id, part, fn) => { const d = dimsFor({ kind: 'shop', part }, id, ctx); return d ? withDims(d, fn) : fn(); };
/** A part's cell: at the largest scale that fits, or at the one asked for the sheet when it does. */
function cellOf(part, info, g, coarsest = COARSEST) {
  const r = fitCell(part, info, g, { coarsest });
  if (r.why) return r;
  let own = null;
  sheetScale('views', r.n, (n) => { const q = fitCell(part, info, g, { scale: n, exact: true }); if (q.why) return false; own = q; return true; });
  return own || r;
}

/**
 * Which rows a record's cells stand for: [{ row, part, id: the piece named } | null], none twice over all the records (`taken`). The piece named can be gone, or
 * be the one of several equal pieces that was changed and has a mark of its own now: on an issued sheet the cell stays with the mark it was issued with, as
 * long as that is the mark kept for it. After "Renumber everything" those marks are other pieces': then only the form tells, and a cell none answers to is empty.
 */
function cellsOf(rec, rows, ctx, taken) {
  const { marks, built, state } = ctx, last = sheetLog(state.issues, sheetId(rec.id)).at(-1)?.covers;
  const now = rec.parts.map((id) => id && marks.partMark.get(id)), here = new Set(now), out = (last || []).filter((m) => rows.has(m) && !here.has(m) && !taken.has(m));
  const kept = (id) => (state.keptMarks || []).filter((k) => k.id.startsWith('part:') && k.ids.includes(id) && rows.has(k.m)).map((k) => k.m), form = (id, m) => rec.forms?.[id] && formOf(marks, m) === rec.forms[id];
  return rec.parts.map((id, i) => {
    if (!id) return null;
    let mark = now[i];
    if (!last?.includes(mark)) { const free = out.filter((m) => !taken.has(m)); mark = free.find((m) => kept(id).includes(m)) || (mark && form(id, mark) ? mark : free.find((m) => form(id, m))) || mark; }
    if (!mark) mark = kept(id)[0] || [...rows.keys()].find((m) => form(id, m));   // the piece is gone: an equal one
    const row = rows.get(mark);
    if (!row || taken.has(mark)) return null;
    taken.add(mark);
    return { row, part: built?.byId.get(row.ids.includes(id) ? id : row.ids[0]), id };
  });
}
/** The cells of all the records: Map(record's id → cells). A part on two sheets (two people packed at once): the issued one has it, else the first. */
function allCells(recs, rows, ctx, taken = new Set()) {
  const done = issuedIds(ctx.state);
  return new Map([...recs].sort((a, b) => done.has(b.id) - done.has(a.id)).map((r) => [r.id, cellsOf(r, rows, ctx, taken)]));
}

/**
 * The parts on one packed sheet: [{ row, part, id: the piece its record names }], in the order of its cells; [] when there is no such sheet or nothing is left on it.
 * A state is not changed in place while its sheets are drawn, so what was found for one is kept.
 */
const found = new WeakMap();
export function cellParts(recId, ctx) {
  const recs = ctx.state?.partSheets, marks = ctx.marks;
  if (!recs?.some((r) => r.id === recId)) return [];
  let k = found.get(recs);
  if (!k || k.marks !== marks || k.issues !== ctx.state.issues) {
    const rows = new Map((marks.all || marks).parts.filter((r) => ctx.built.byId.has(r.ids[0]) && !shopRefusal(ctx.built.byId.get(r.ids[0]))).map((r) => [r.mark, r]));
    found.set(recs, k = { marks, issues: ctx.state.issues, by: allCells(recs, rows, ctx) });
  }
  return k.by.get(recId).filter(Boolean);
}
/** The boxes of the cells that have a part, inside kit.withSheet of the sheet's paper. */
export function cellBoxes(recId, ctx) {
  const rec = ctx.state?.partSheets?.find((r) => r.id === recId), named = new Set(cellParts(recId, ctx).map((c) => c.id));
  if (!rec) return [];
  const g = gridOf(ctx.kit, rec.parts.length, rec.cols);
  return rec.parts.flatMap((id, i) => { if (!named.has(id)) return []; const { x, y } = g.at(i); return [{ x0: x, y0: y, x1: x + g.w, y1: y + g.h }]; });
}

export function packPlan(good, byId, ctx) {
  const recs = ctx.state?.partSheets;
  if (!recs?.length) return null;
  const rows = new Map(good.map((r) => [r.mark, r])), numbers = new Set(), sheets = [], why = new Map();
  const byRec = allCells(recs, rows, ctx), last = new Map(), keeps = new Set((ctx.state.keptMarks || []).map((k) => k.id));
  for (const x of ctx.state.issues || []) for (const m of x.covers || (x.sheet.startsWith('shop:') ? [x.number] : [])) last.set(m, x);
  /** Issued on a sheet of its own since (it did not fit its cell then): it stays there, unless a person put it here all the same after that issue. A mark let go since (tx.releaseMarks) was another piece's then. */
  const apart = (c, rec) => { const x = last.get(c.row.mark); return x?.sheet === 'shop:' + c.row.mark && keeps.has('part:' + c.row.mark) && !(rec.moved?.includes(c.id) && [undefined, x.rev].includes(rec.movedRev?.[c.id])); };
  for (const rec of recs) {
    const cells = byRec.get(rec.id), first = cells.find(Boolean), said = [], miss = [];
    if (!first) continue;   // nothing of it is left in the model
    let number = rec.number; for (let i = 2; numbers.has(number); i++) number = rec.number + '-' + i;
    numbers.add(number);
    onPacked(ctx, rec, first.part, said, (o) => {
      const g = gridOf(ctx.kit, rec.parts.length, rec.cols);
      for (const c of cells) if (c) styled(ctx, sheetId(rec.id), c.part, () => { c.info = { ...infoOf(c.row, c.part, ctx, o.welds), name: c.id }; c.fit = apart(c, rec) ? { why: 'issued' } : c.part.bought ? { why: 'room' } : special(c.part) ? { why: special(c.part) } : cellOf(c.part, c.info, g); const q = said.splice(0)[0]; if (q && !c.fit.why) miss.push({ ...q, mark: c.row.mark }); if (c.fit.why) why.set(c.row.mark, { why: c.fit.why, number }); });
    });
    if (cells.some((c) => c && !c.fit.why)) sheets.push({ rec, number, cells, said: miss.length ? [{ which: miss[0].which, want: miss[0].want, used: Math.max(...miss.map((q) => q.used)), marks: miss.map((q) => q.mark) }] : [], part: first.part });
  }
  const packed = new Set(sheets.flatMap((s) => s.cells.filter((c) => c && !c.fit.why).map((c) => c.row.mark))), alone = good.filter((r) => !packed.has(r.mark)), at = new Map(alone.map((r, i) => [r.mark, i + 1]));
  return (ctx.pack = { alone, sheets, why, total: alone.length + sheets.length, no: (row) => at.get(row.mark) });
}

/** What a cell says, to put a cloud round one that changed. */
const printCell = (c) => crc32(new TextEncoder().encode(JSON.stringify(!c ? '' : [c.row.mark, c.row.count, ...(Array.isArray(c.info.asmMark) ? [c.info.asmMark] : []), c.part.material, c.fit.why || '', formOf(c.info.ctx.marks, c.row.mark), c.info.welds.map((q) => [weldForm(q.w), q.mark]), c.info.weldLines]))).toString(16).toUpperCase().padStart(8, '0');

function drawSheet({ rec, number, cells, said, part }, nth, total, ctx) {
  const id = sheetId(rec.id), { info, kit } = ctx, on = cells.filter((c) => c && !c.fit.why), log = sheetLog(info.issues, id), rev = log.length ? log[log.length - 1].rev : '';
  return onPacked(ctx, rec, part, [], (o) => {
    const S = kit.sheetBuilder(), g = gridOf(kit, rec.parts.length, rec.cols), A = kit.area(), W = kit.SHEET.w, H = kit.SHEET.h;
    const all = (f) => { const v = [...new Set(on.map(f))]; return v.length === 1 ? v[0] : null; };
    const heading = t('pack.sheet.title'), what = withDims(o.dims || dimStyle(), () => [all((c) => (c.part.profile.kind === 'PL' ? 't = ' + thickText(c.part.profile.t) : plateText(c.part.profileName))), all((c) => c.part.material)].filter(Boolean).join('   '));   // in the units of this sheet
    S.P([[10, 10], [W - 10, 10], [W - 10, H - 10], [10, H - 10]], { w: 0.5, closed: true });
    S.T(heading + ' ' + number, A.x0, H - 20, 5, { bold: true });
    S.T(what || t('pack.sheet.sub', { n: on.length }), A.x0, H - 25.5, 2.8);
    const out = cells.map((c, i) => {
      const { x, y } = g.at(i), box = { x0: x, y0: y, x1: x + g.w, y1: y + g.h };
      if (c || log.some((q) => q.parts?.['note:cell.' + i])) {   // one emptied since an issue too
        S.region('note:cell.' + i, [[x + 3, y + 3], [x + g.w - 3, y + g.h - 3]]); S.prints.set('note:cell.' + i, printCell(c)); }
      if (!c) return null;
      if (c.fit.why) {
        S.P([[x, y], [x + g.w, y], [x + g.w, y + g.h], [x, y + g.h]], { w: 0.25, closed: true });
        S.T(c.row.mark, x + 2.5, y + g.h - 5.5, 4, { bold: true }); S.T(t('pack.cell.own', { mark: c.row.mark }), x + 2.5, y + g.h - 10.5, 2.3);
        return null;
      }
      styled(ctx, id, c.part, () => c.fit.draw(S, x, y));
      return { id: c.part.id, name: c.id, mark: c.row.mark, box, n: c.fit.n };
    });
    const n = out.filter(Boolean).map((c) => c.n), one = n.every((v) => v === n[0]) ? '1:' + n[0] : t('tb.shown'), covers = on.map((c) => c.row.mark);
    const title = (cx, sid, hash) => {
      const no = t('shopdwg.sheet-of', { n: nth, of: total }) + '   ' + paperName(kit.SHEET.key), f = info.office?.fields || {}, num = rev ? t('dwg.rev.number', { number, rev }) : number;
      let list = covers.join(', '); while (list.length > 70) list = list.replace(/,[^,]*$/, '') + ' …';
      return drawTitle(S, kit.SHEET, { id, title: heading, sheet: no, number, rev, date: info.date || '', scale: one, model: info.model || '', ref: '', project: f.project || '', client: f.client || '', drawn: f.drawn || '', status: '', revisions: log, mark: list }, cx)
        || kit.sheetTitle(S, { title: heading, subtitle: list, number: num, plain: number, scale: one, model: info.model || '', ref: '', date: info.date || '', no: nth + ' / ' + total, sheet: no }, log, hash);
    };
    const sheet = withDims(o.dims || dimStyle(), () => ctx.finish({ id, kind: 'shop', S, scale: { length: n[0], depth: n[0] }, heading: heading + ' (' + list3(covers) + ')', title, said, cells: out, w: W + kit.SHEET.strip, h: H, paper: kit.SHEET.key }));
    return { ...sheet, id, number, rev, covers, partMarks: [...covers], ids: on.flatMap((c) => c.row.ids), count: on.reduce((a, c) => a + c.row.count, 0), cells: out, scaleText: one };
  });
}
/** A thickness as the sheets write it: 9.5, or 3/8" in feet and inches. */
const thickText = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10));
const list3 = (m) => (m.length > 3 ? m.slice(0, 3).join(', ') + ' …' : m.join(', '));

export function packSheets(sheets, ctx) {
  const plan = ctx.pack, covered = (ctx.state?.issues || []).some((x) => x.covers);
  if (!plan && !covered) return sheets;
  if (plan) for (const s of sheets) { const q = !s.template && plan.why.get(s.mark); if (q) s.packWhy = q; }
  const all = [...sheets, ...(plan ? plan.sheets.map((s, i) => drawSheet(s, plan.alone.length + i + 1, plan.total, ctx)) : [])];
  // the next revision of a drawing comes after every one its parts had on another sheet: p1 rev A is never two drawings
  for (const s of all) {
    if (s.template) continue;
    const own = new Set(s.covers || [s.mark]); let last = '';
    for (const x of ctx.state?.issues || []) if (x.sheet !== s.id && (x.covers ? x.covers.some((m) => own.has(m)) : x.sheet.startsWith('shop:') && own.has(x.number))) last = laterRev(last, x.rev);
    if (last) s.revAfter = last;
  }
  return all;
}

// ---- choosing what goes on which sheet ----
/** Has a person put something on this part's own drawing? It would not be on a packed one. */
function edited(ctx) {
  const { state, marks } = ctx, out = new Set();
  for (const k of ['dimEdits', 'sheetEdits', 'annots', 'sheetOpts']) for (const x of state[k] || []) out.add(sheetOf(x, marks));
  for (const v of state.userViews || []) { if (v.on) out.add(sheetOf(onOf(v), marks)); if (v.src) out.add(sheetOf(v.src, marks)); }
  return (mark) => out.has('shop:' + mark);
}
const across = (p) => (p.profile.kind === 'PL' ? p.profile.b : Math.max(p.profile.depth, p.profile.width));
const thick = (p) => p.profile.t || p.profile.tw || 0;
const ORDER = {
  mark: () => 0,
  thickness: (a, b) => thick(a.part) - thick(b.part) || natural(a.part.profileName, b.part.profileName),
  profile: (a, b) => natural(a.part.profileName, b.part.profileName) || a.part.length - b.part.length,
  size: (a, b) => b.part.length * across(b.part) - a.part.length * across(a.part),
};
const groupOf = (p) => (p.profile.kind === 'PL' ? 'PL' + p.profile.t : p.profileName) + '|' + p.material;

export function suggest(built, marks, info, { mode = 'again', moved = false } = {}) {
  const { state } = info, kit = KIT, ctx = { state, built, marks, recs: recordsOf(state, marks), kit, info }, pack = packOf(state), done = issuedIds(state), recs = state.partSheets || [], apart = [], taken = new Set(), isEdited = edited(ctx);
  const good = marks.parts.filter((r) => built.byId.has(r.ids[0]) && !shopRefusal(built.byId.get(r.ids[0]))), rows = new Map(good.map((r) => [r.mark, r]));
  const keep = recs.filter((r) => mode === 'add' || done.has(r.id)), open = [], free = recs.filter((r) => !keep.includes(r)), group = (c) => (pack.group ? groupOf(c.part) : '');
  const was = allCells(keep, rows, ctx, taken);
  for (const r of keep) if (!done.has(r.id)) open.push({ rec: r, cells: was.get(r.id) });
  const own = new Set((state.issues || []).filter((x) => x.sheet.startsWith('shop:')).map((x) => x.sheet.slice(5)));   // an issued mark is kept, so its sheet is still this one
  const cands = [];
  onPacked(ctx, null, null, [], () => {
    const g = gridOf(kit, pack.perSheet), [m1, m2] = [Math.max(...pack.maxSize), Math.min(...pack.maxSize)];
    for (const row of good) {
      if (taken.has(row.mark)) continue;
      const part = built.byId.get(row.ids[0]), say = (why) => apart.push({ mark: row.mark, profile: part.profileName, why }), L = part.length, W = across(part);
      if (!pack.kinds.includes(smallKind(part))) { if (smallKind(part) !== 'other') say('kind'); continue; }
      if (Math.max(L, W) > m1 + 0.01 || Math.min(L, W) > m2 + 0.01) { if (smallKind(part) !== 'other') say('large'); continue; }   // every beam of the model is not news
      const odd = special(part); if (odd) { say(odd); continue; }
      if (own.has(row.mark) && !moved) { say('issued'); continue; }
      if (isEdited(row.mark)) { say('edited'); continue; }
      const [cell, f] = styled(ctx, 'parts:', part, () => { const q = infoOf(row, part, ctx); return [q, fitCell(part, q, g, { coarsest: pack.minScale })]; });
      if (f.why) { say(f.why); continue; }
      cands.push({ row, part, info: cell, n: f.n, g });
    }
  });
  const by = ORDER[pack.order] || ORDER.mark;
  cands.sort((a, b) => (pack.group ? natural(group(a), group(b)) : 0) || by(a, b) || natural(a.row.mark, b.row.mark));
  const sheets = [], left = [...cands], id = (c) => c.part.id;
  // the free cells of the sheets not issued yet
  for (const { rec, cells } of open) {
    const first = cells.find(Boolean), kind = first ? group(first) : null, parts = [...rec.parts], forms = { ...rec.forms }, over = [...(rec.moved || [])];
    let changed = false;
    const g = onPacked(ctx, rec, null, [], () => gridOf(kit, rec.parts.length, rec.cols));
    for (let i = 0; i < parts.length; i++) {
      if (cells[i]) continue;
      const k = left.findIndex((c) => (kind === null || group(c) === kind) && !onPacked(ctx, rec, null, [], () => styled(ctx, sheetId(rec.id), c.part, () => cellOf(c.part, c.info, g))).why);
      if (k < 0) continue;
      const [c] = left.splice(k, 1);
      delete forms[parts[i]]; parts[i] = id(c); forms[id(c)] = formOf(marks, c.row.mark); changed = true; if (own.has(c.row.mark)) over.push(id(c));
    }
    if (changed) sheets.push({ id: rec.id, number: rec.number, parts, forms, moved: over, movedRev: rec.movedRev });
  }
  const used = new Set([...marks.partMark.values(), ...marks.asmMark.values(), ...keep.map((r) => r.number), ...(state.issues || []).filter((x) => !free.some((r) => sheetId(r.id) === x.sheet)).map((x) => x.number)]);
  let no = 0, alone = 0; const number = () => { let s; do s = 'S-' + String(++no).padStart(2, '0'); while (used.has(s)); return s; };
  for (let i = 0; i < left.length;) {
    const take = [left[i++]];
    while (i < left.length && take.length < pack.perSheet && (!pack.group || group(left[i]) === group(take[0]))) take.push(left[i++]);
    if (take.length < 2 && pack.perSheet > 1) { apart.push({ mark: take[0].row.mark, profile: take[0].part.profileName, why: 'alone' }); alone++; continue; }   // one part on a sheet for several is its own drawing, smaller
    const n = pack.sameScale && take.length > 1 ? CELL_SCALES.find((q) => q >= Math.max(...take.map((c) => c.n)) && q <= pack.minScale && onPacked(ctx, null, null, [], () => take.every((c) => !styled(ctx, 'parts:', c.part, () => fitCell(c.part, c.info, c.g, { scale: q, exact: true })).why))) : 0;
    sheets.push({ id: free.shift()?.id || null, number: number(), parts: [...take.map(id), ...Array(pack.perSheet - take.length).fill('')], forms: Object.fromEntries(take.map((c) => [id(c), formOf(marks, c.row.mark)])), moved: take.filter((c) => own.has(c.row.mark)).map(id), ...(n ? { scale: { views: n } } : {}) });
  }
  return { sheets, drop: free.map((r) => r.id), apart, placed: cands.length - alone, kept: keep.length, mode };
}

const changedWeld = (e) => e.kind === 'weld' && !!(e.over || e.tail || e.ends || e.hide) && !!e.key;   // of sheetEdits: annots have no key
const VIEWS = ['part', 'leg', 'sect'], ANOTHER = { part: 'part', leg: 'flange', sect: 'section' };   // a cell's views, and what they are called on a part's own drawing
/**
 * What a person put on these packed sheets (records), taken to where each part is now: to(partId) → { sheet, own?, id?: the piece its cell there names, over?: a mover (sheet-anchor.js)
 * from the piece the cell was drawn from, when it is drawn from another one there } | null. left: the records (ids) that go; dealt: those whose cells have other parts now, these too.
 * A note goes with the part it is on, in whose view it is held, or with the view a person put there. One held by the paper is about none that can be told: beside another part it
 * would be read as that one's. It is kept, on no sheet, and listed as such (sheet-lost.js strays), as is one on a part that is gone, or a weld changed there; ctx.loose says how many. A
 * weld symbol changed there, a mark moved or hidden, a dimension hidden or added is that on its part's own drawing too; where the drawing has no such row it is listed as
 * lost there. Only the place of a view or of a row of dimensions is let go, made for the cell: those of the other sheet stand elsewhere. → how many were
 */
function carry(tx, state, recs, to, left, dealt, ctx) {
  const parts = recs.flatMap((r) => r.parts.filter(Boolean)), from = new Map(recs.map((r) => [sheetId(r.id), r])), views = new Map(parts.flatMap((id) => VIEWS.map((k) => [viewId(k, { id }), { id, kind: k }])));
  let without = 0;
  ctx.loose = 0;
  for (const list of ['annots', 'dimEdits', 'sheetEdits']) for (const x of [...(state[list] || [])]) {
    if (!from.has(x.sheet)) continue;
    const name = list === 'annots' ? x.view || x.anchor?.view : list === 'dimEdits' ? x.key.replace(/^\+/, '').split('|')[0] : x.kind === 'view' ? x.key : x.key.split('|')[1], v = views.get(name), id = v?.id || (x.anchor?.t === 'part' && parts.includes(x.anchor.part) ? x.anchor.part : null), rec = from.get(x.sheet), lost = left.has(rec.id);
    if (list === 'annots') {
      const paper = [x.anchor, ...(x.ends || [])].some((a) => a?.t === 'paper'), put = !id && /^uv:/.test(name || '') && (state.userViews || []).find((q) => 'uv:' + q.id === name && q.on === x.sheet), go = put ? homeOf(put, from, to, left) : undefined;
      if (paper ? dealt.has(rec.id) : put ? go === null : lost && !(id && to(id))) { ctx.loose++; tx.setSheetRecord(list, { ...x, sheet: sheetId(rec.number) }); continue; }
      if (go) tx.setSheetRecord(list, { ...x, sheet: go.sheet, ...(go.own ? { own: go.own } : {}) });
      if (paper || go) continue;
    }
    const at = id && to(id);
    const drop = () => { without++; if (list === 'dimEdits') tx.setDimEdit({ sheet: x.sheet, key: x.key }, x.id); else tx.dropSheetRecords(list, [x.id]); };
    if (!at) {
      if (lost && changedWeld(x)) { ctx.loose++; tx.setSheetRecord(list, { ...x, sheet: sheetId(rec.number) }, x.id); } else if (lost) drop();
      continue;
    }
    if (at.sheet === x.sheet && (!at.id || !v || at.id === v.id)) continue;
    if (at.own && (list === 'sheetEdits' ? x.kind === 'view' : list === 'dimEdits' && !x.hide && !x.add)) { drop(); continue; }
    const m = v && at.over, { id: was, ...y } = structuredClone(x), other = at.own ? ANOTHER[v?.kind || 'part'] : v && at.id && at.id !== v.id ? viewId(v.kind, at) : null;   // on its own drawing the views have other names
    if (m) {
      Object.assign(y, list === 'dimEdits' ? m.dim(y) : list === 'sheetEdits' ? m.edit(y) || {} : {});
      if (y.anchor) y.anchor = m.anchor(y.anchor) || y.anchor;
      if (y.ends) y.ends = y.ends.map((a) => m.anchor(a) || a);
    }
    if (other) {
      if (y.view) y.view = other;
      if (y.key) y.key = y.key.replace(name, other);
      if (y.add) y.add.view = other;
      for (const a of [y.anchor, ...(y.ends || [])]) if (a?.t === 'view' && a.view === name) a.view = other;
    }
    if (list === 'sheetEdits' && y.ends) y.ends = y.ends.filter((a) => a.t !== 'paper');   // an arrow to a place of the other sheet's paper
    y.sheet = at.sheet; if (at.own) y.own = at.own;
    if (list === 'annots') tx.setSheetRecord(list, { ...y, id: was }); else if (list === 'dimEdits') tx.setDimEdit(y, was); else tx.setSheetRecord(list, y, was);
  }
  return without;
}
/** The row each piece named in these records stands for: Map(id → row). */
function rowsNamed(recs, { state, marks }) {
  const all = allCells(state.partSheets || [], new Map(marks.parts.map((r) => [r.mark, r])), { state, marks });
  return new Map(recs.flatMap((r) => all.get(r.id)).filter(Boolean).map((c) => [c.id, c.row]));
}
export const marksOn = (rec, state, marks) => [...rowsNamed([rec], { state, marks }).values()].map((r) => r.mark);
/** Where a section or detail put on one of these sheets goes: { sheet, own? }, null: a sheet of its own, or undefined: it stays. With the part it is cut in when that one leaves the sheet; else, when the sheet goes, with its first part. */
function homeOf(v, from, to, left) {
  const on = from.get(v.on), q = v.src && from.has(v.src.sheet) && /^(part|leg|sect):(.+)$/.exec(v.src.view), at = q && to(q[2]);
  if (!on || !(left.has(on.id) || (at && v.on === v.src.sheet && at.sheet !== v.on))) return undefined;
  return at || on.parts.map((id) => id && to(id)).find(Boolean) || null;
}
/** The sections and details cut in the cells of these sheets, or put on them, likewise. */
function carryViews(tx, state, recs, to, left) {
  const from = new Map(recs.map((r) => [sheetId(r.id), r]));
  for (const x of state.userViews || []) {
    const cut = x.src && from.get(x.src.sheet), on = from.get(x.on);
    if (!cut && !on) continue;
    const y = structuredClone(x), q = cut && /^(part|leg|sect):(.+)$/.exec(x.src.view), at = q && to(q[2]);
    if (at) {
      if (at.over) { if (y.frame) y.frame = at.over.frame(y.frame); if (y.c && y.c.t !== 'view') y.c = at.over.anchor(y.c) || y.c; if (y.line) y.line = y.line.map((a) => (a.t === 'view' ? a : at.over.anchor(a) || a)); }
      y.src = { sheet: at.sheet, ...(at.own ? { own: at.own } : {}), view: at.own ? ANOTHER[q[1]] : viewId(q[1], at.id ? at : { id: q[2] }) };
      for (const a of [y.c, ...(y.line || [])]) if (a?.t === 'view' && a.view === x.src.view) a.view = y.src.view;
    }
    const go = on && homeOf(x, from, to, left);
    if (go !== undefined) { y.on = go ? go.sheet : null; delete y.at; delete y.onOwn; delete y.onPiece; if (go?.own) y.onOwn = go.own; }
    if (JSON.stringify(x) !== JSON.stringify(y)) tx.setSheetRecord('userViews', y);
  }
}
/** How things on the cell of a piece are carried over to a drawing of `next`; null when it is the same piece, or not known. */
const overTo = (row, id, next, { built, marks }) => { const was = row.ids.includes(id) ? id : row.ids[0]; return built && was !== next && built.byId.has(was) && built.byId.has(next) ? mover('shop', was, next, { built, marks }) : null; };
/** A part's own drawing is made from the first of its pieces. */
const ownSheet = (rows, ctx) => (id) => { const r = rows.get(id); return r ? { sheet: 'shop:' + r.mark, own: ctx.built ? r.ids[0] : r.ids.includes(id) ? id : r.ids[0], over: overTo(r, id, r.ids[0], ctx) } : null; };
/** The revisions the own sheets of these parts were last issued with. */
const revsOf = (ids, { state, marks }) => Object.fromEntries(ids.map((id) => [id, sheetLog(state.issues, 'shop:' + marks.partMark.get(id)).at(-1)?.rev]).filter((q) => q[1]));

export function write(tx, plan, ctx) {
  const { state, marks, built = null } = ctx;
  const gone = new Set(plan.drop), redone = (state.partSheets || []).filter((r) => gone.has(r.id) || (plan.mode === 'again' && plan.sheets.some((s) => s.id === r.id)));
  let without = 0;
  const where = new Map(), scales = [], named = rowsNamed(redone, { state, marks });   // before the records change
  for (const s of plan.sheets) {
    const id = tx.setSheetRecord('partSheets', { ...(s.id ? { id: s.id } : {}), number: s.number, parts: s.parts, forms: s.forms, moved: s.moved, movedRev: { ...revsOf(s.moved || [], { state, marks }), ...(s.movedRev || {}) } });
    for (const p of s.parts) if (p) where.set(p, sheetId(id));
    if (s.scale) scales.push({ sheet: sheetId(id), scale: s.scale });
  }
  if (redone.length) {
    const back = ownSheet(named, { built, marks }), from = new Set(redone.map((r) => sheetId(r.id)));
    const to = (id) => { const now = where.has(id) ? id : named.get(id)?.ids.find((q) => where.has(q)); return now ? { sheet: where.get(now), id: now, over: now !== id ? overTo(named.get(id), id, now, { built, marks }) : null } : back(id); };
    const dealt = new Set(redone.filter((r) => gone.has(r.id) || JSON.stringify(plan.sheets.find((s) => s.id === r.id).parts) !== JSON.stringify(r.parts)).map((r) => r.id));
    without = carry(tx, state, redone, to, gone, dealt, ctx); carryViews(tx, state, redone, to, gone);
    tx.dropSheetRecords('sheetOpts', [...from]);   // filled afresh, they start with the project's paper and scale
  }
  if (gone.size) tx.dropSheetRecords('partSheets', [...gone]);
  for (const x of scales) tx.setSheetRecord('sheetOpts', x);
  return without;
}
export function takeApart(tx, id, ctx) {
  const { state, marks, built = null } = ctx, rec = (state.partSheets || []).find((r) => r.id === id); if (!rec) return 0;
  const to = ownSheet(rowsNamed([rec], { state, marks }), { built, marks }), left = new Set([id]), without = carry(tx, state, [rec], to, left, left, ctx); carryViews(tx, state, [rec], to, left);
  tx.dropSheetRecords('sheetOpts', [sheetId(id)]);
  tx.dropSheetRecords('partSheets', [id]);
  return without;
}
