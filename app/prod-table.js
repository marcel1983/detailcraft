/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-table.js — the status as a table for a shop without the app: written for it to fill in, and read back with a preview. No DOM. Reading the file is sheet-read.js.
 *
 *   ctx: { state, pieces, prog, revs, marks }
 *   statusRows(ctx, pieces) → { rows: [[cell]], numeric }     one row for each mark (and form): code, mark, what it is, phase, lot, quantity, length, weight, one column for each stage with how many are done, date, by, note
 *   readStatus({ rows, first }, ctx) → { list: [{ row, mark, more }], refused: [{ row, mark, why (words) }], skipped: [heading], same, form: 'wide' | 'long' }      throws Error with words when it is no such table
 *       more: [{ stage, from, to, ids }] pieces to mark (ids) or, when the file says fewer than the model, { …, less: true, ids } those to take back; with d, by, note of the row
 *   applyStatus(tx, ctx, read, { less, by }) → { done, back }
 * A row whose code is not that of the piece as it is now is refused: it was written before the piece changed.
 */
import { t } from './i18n.js';
import { headText, sizeText, weightText } from './dim-style.js';
import { readNum } from './numtext.js';
import { totals, nextFor, byPlace, compare, entryOf, mark, takeBack } from './prod-state.js';
import { stagesOf, stageName, isDay, word } from './prod-rec.js';

export const codeOf = (p) => p.print.slice(0, 8);
const COLS = ['code', 'mark', 'what', 'phase', 'lot', 'qty', 'length', 'each'];
/** The pieces that are the same for the shop: { mark, code, list }. */
export function alike(pieces) { const by = new Map(); for (const p of pieces) { const k = p.mark + '|' + codeOf(p); (by.get(k) || by.set(k, { mark: p.mark, code: codeOf(p), list: [] }).get(k)).list.push(p); } return [...by.values()].sort((a, b) => compare(a.mark, b.mark)); }

export function statusRows(ctx, pieces = ctx.pieces) {
  const stages = stagesOf(ctx.state), lots = new Map(); for (const l of ctx.state.lots || []) for (const id of l.ids) lots.set(id, [...(lots.get(id) || []), l.name]);
  const some = (list, f) => [...new Set(list.map(f).flat())].sort(compare).join(', '), head = [...COLS.map((k) => headText(t('prod.col.' + k))), ...stages.map(stageName), ...['date', 'by', 'note'].map((k) => t('prod.col.' + k))];
  const rows = alike(pieces).map(({ mark: m, code, list }) => { const [r] = totals(stages, list, ctx.prog), p = list[0]; return [code, m, p.name, some(list, (q) => String(q.phase)), some(list, (q) => lots.get(q.id) || []), list.length, sizeText(Math.round(p.length)), weightText(p.kg, 1), ...stages.map((s) => r.st[s.id].n), '', '', '']; });
  return { rows: [head, ...rows], numeric: [5, 6, 7, ...stages.map((_, i) => 8 + i)] };
}

/* i18n-ignore-start: words looked for in a file, in English and Spanish; the ones of the language in use are added */
const SAID = { code: ['code', 'codigo'], mark: ['mark', 'marca', 'assembly', 'assembly mark', 'conjunto', 'piece mark'], stage: ['stage', 'etapa', 'status', 'estado'], qty: ['quantity', 'qty', 'cantidad', 'cant', 'done', 'hechas', 'hecho'], date: ['date', 'fecha'], by: ['by', 'por', 'person', 'persona', 'name', 'nombre'], note: ['note', 'notes', 'nota', 'notas', 'remarks', 'observaciones'],
  what: [], phase: ['phase', 'fase'], lot: ['lot', 'lote'], length: ['length', 'largo', 'longitud'], each: ['weight', 'peso'] };
const STAGE_SAID = { drawn: ['dibujado', 'dibujada'], issued: ['emitido', 'emitida'], cut: ['cortado', 'cortada'], fitted: ['armado', 'armada', 'fit up'], welded: ['soldado', 'soldada'], painted: ['pintado', 'pintada'], inspected: ['inspeccionado', 'inspeccionada'], shipped: ['despachado', 'despachada', 'enviado', 'enviada'], received: ['recibido', 'recibida'], erected: ['montado', 'montada'] };
/* i18n-ignore-end */
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The columns of the first row that has a mark and either stages or a stage and a quantity. */
function header(rows, stages) {
  const names = new Map(); for (const [k, l] of Object.entries(SAID)) for (const w of [...l, plain(headText(t('prod.col.' + k)))]) if (w && !names.has(w)) names.set(w, k);
  const st = new Map(); for (const s of stages) for (const w of [plain(stageName(s)), s.name ? '' : s.id, ...(s.name ? [] : STAGE_SAID[s.id] || [])]) if (w && !st.has(w)) st.set(w, s.id);
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const at = {}, cols = new Map(), skipped = [], twice = []; rows[i].forEach((v, c) => { const w = plain(v); if (!w) return; if (st.has(w)) { if ([...cols.values()].includes(st.get(w))) twice.push(String(v)); else cols.set(c, st.get(w)); } else if (names.has(w)) { if (at[names.get(w)] === undefined) at[names.get(w)] = c; } else skipped.push(String(v)); });
    if (at.mark !== undefined && (cols.size || (at.stage !== undefined && at.qty !== undefined))) return { i, at, cols, st, skipped, twice, form: cols.size ? 'wide' : 'long' };
  }
  return null;
}
/** A day as people write it: 2026-04-13, 13/04/2026, or a workbook's number. null: not one; 'both': 03/04/2026 can be two days. */
export function readDay(v) {
  if (typeof v === 'number') { if (!(v >= 36526 && v < 73051)) return null; return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10); }
  const s = String(v ?? '').trim().replace(/[ T]\d{1,2}:\d{2}(:\d{2})?.*$/, ''); if (!s) return ''; let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s); const as = (y, mo, d) => { const x = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0'); return isDay(x) ? x : null; };
  if (m) return as(m[1], m[2], m[3]); m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s); if (!m) return null; const [a, b] = [Number(m[1]), Number(m[2])]; if (a === b) return as(m[3], a, b); if (a > 12) return as(m[3], b, a); if (b > 12) return as(m[3], a, b); return as(m[3], a, b) ? 'both' : null;
}
const count = (v) => { if (v === '' || v === null || v === undefined) return null; const r = typeof v === 'number' ? { ok: true, value: v } : readNum(String(v)), n = r.ok && !r.unit ? r.value : NaN; return Number.isInteger(n) && n >= 0 ? n : NaN; };

export function readStatus({ rows, first }, ctx) {
  const stages = stagesOf(ctx.state), H = header(rows, stages); if (!H) throw new Error(t('prod.read.no-head', { mark: headText(t('prod.col.mark')), list: stages.slice(0, 3).map(stageName).join(', ') })); if (H.twice.length) throw new Error(t('prod.read.twice', { name: H.twice[0] }));
  const groups = new Map(), one = new Map(); for (const g of alike(ctx.pieces)) (groups.get(g.mark.toLowerCase()) || groups.set(g.mark.toLowerCase(), []).get(g.mark.toLowerCase())).push(g); for (const p of ctx.pieces) if (p.pos !== p.mark) one.set(p.pos.toLowerCase(), p);
  const list = [], refused = [], seen = new Map(); let same = 0;
  for (let i = H.i + 1; i < rows.length; i++) {
    const r = rows[i], get = (k) => (H.at[k] === undefined ? '' : r[H.at[k]] ?? ''), row = first[i], m = word(String(get('mark')).replace(/^'/, ''), 80); if (!r.some((v) => v !== '')) continue; const no = (why, fills = {}) => refused.push({ row, mark: m, why: t('prod.read.' + why, fills) });
    if (!m) { if ([...H.cols.keys()].some((c) => r[c] !== '' && r[c] !== undefined) || get('stage') !== '') no('no-mark'); continue; }
    const code = word(String(get('code')).replace(/^'/, ''), 20).toUpperCase(); let g = groups.get(m.toLowerCase()); const piece = !g && one.get(m.toLowerCase()); if (piece) g = [{ mark: piece.mark, code: codeOf(piece), list: [piece] }]; if (!g) { no('unknown', { mark: m }); continue; }
    if (code) { const q = g.find((x) => x.code === code || (/^\d+$/.test(code) && x.code === code.padStart(8, '0'))); if (!q) { no('code', { mark: m }); continue; } g = [q]; } if (g.length > 1) { no('forms', { mark: m }); continue; }
    const day = readDay(get('date')); if (day === null) { no('day', { date: String(get('date')).slice(0, 30) }); continue; } if (day === 'both') { no('day-both', { date: String(get('date')).slice(0, 30) }); continue; }
    const want = []; if (H.form === 'wide') for (const [c, s] of H.cols) want.push([s, r[c]]); else { const s = H.st.get(plain(get('stage'))); if (!s) { no('stage', { stage: String(get('stage')).slice(0, 40) }); continue; } want.push([s, get('qty')]); }
    const pieces = g[0].list, more = []; let bad = false;
    for (const [s, v] of want) {
      const n = count(v), name = stageName(stages.find((x) => x.id === s)); if (n === null) continue; if (Number.isNaN(n)) { no('number', { stage: name, value: String(v).slice(0, 30) }); bad = true; break; } if (n > pieces.length) { no('many', { stage: name, n, all: pieces.length }); bad = true; break; }
      const key = g[0].mark + '|' + g[0].code + '|' + (piece?.id || '') + '|' + s; if (seen.has(key)) { no('again', { mark: m, stage: name, row: seen.get(key) }); bad = true; break; }
      const good = pieces.filter((p) => { const e = entryOf(ctx.prog, p.id).st.get(s); return e && !e.bad.length; }), doubt = pieces.filter((p) => entryOf(ctx.prog, p.id).st.get(s)?.bad.length); if (n === good.length) { more.push(null, key); continue; }
      if (n > good.length) { if (n - good.length > pieces.length - good.length - doubt.length) { no('check', { stage: name, n: doubt.length }); bad = true; break; } more.push({ stage: s, from: good.length, to: n, ids: nextFor(pieces, ctx.prog, s, n - good.length).map((p) => p.id) }, key); }
      else more.push({ stage: s, from: good.length, to: n, less: true, ids: good.sort(byPlace).slice(n).map((p) => p.id) }, key);
    }
    if (bad) continue; for (let k = 1; k < more.length; k += 2) seen.set(more[k], row); const own = more.filter((q) => q && typeof q === 'object'); if (own.length) list.push({ row, mark: m, more: own, d: day, by: word(get('by'), 100), note: word(get('note'), 300) }); else same++;
  }
  if (!list.length && !refused.length && !same) throw new Error(t('prod.read.empty')); return { list, refused, skipped: H.skipped, same, form: H.form };
}
export function applyStatus(tx, ctx, read, { less = false, by = '', day = '' } = {}) {
  let done = 0, back = 0; for (const r of read.list) { const said = { d: r.d || day, by: r.by || by, note: r.note };
    const groups = new Map(); for (const q of r.more) if (!q.less) for (const id of q.ids) groups.set(id, [...(groups.get(id) || []), q.stage]); const by1 = new Map(); for (const [id, st] of groups) { const k = st.join('|'); (by1.get(k) || by1.set(k, { st, ids: [] }).get(k)).ids.push(id); }
    for (const q of by1.values()) { mark(tx, ctx, q.ids, q.st, said); done += q.ids.length * q.st.length; } if (less) for (const q of r.more) if (q.less) { takeBack(tx, ctx, q.ids, [q.stage], said); back += q.ids.length; } }
  return { done, back };
}
