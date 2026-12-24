/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-stock.js — the plate a shop has and can buy: sizes by thickness and steel, how many, the price, and what is left of earlier jobs with its outline. No DOM. It is the shop's, not the job's, so it is
 * kept on this computer (localStorage), as the NC machines are, and goes to another one as a file.
 *
 *   readStock(storage) → { list: [item (pnest-rec.js cleanStockItem)], log: [{ job, nest, sheet, src?, made: [ids] }], bad }       writeStock(storage, S) → saved?
 *   stockFile(S) → text        openStock(text) → S, throws a sentence        putItem(S, raw) → S · dropItem(S, id)
 *   due(S, state) → { take: [{ nest, sheet }], back: [entry] }      sheets cut in this model that the stock does not know of yet, and those it took that are not cut any more
 *   settleStock(S, state) → { S, took, back, made, short: [names], used: [names] }      brings it up to date: nothing is ever taken twice (the log), and a remnant that was already used is not taken back in silence
 *   reserved(state, but) → Map(stock id → how many the nestings of this model count on and have not cut)        outlineText(loop) / readOutline(text) '0,0 1500,0 1500,800 …'
 */
import { t } from './i18n.js';
import { cleanStockItem, NEST_MAX } from './pnest-rec.js';
import { cleanLoop } from './plate.js';

const KEY = 'detailcraft.plate-stock', FORMAT = 'detailcraft-plate-stock', BYTES = 4e6;
const cleanLog = (e) => (e && typeof e === 'object' && /^[0-9a-f]{16}$/.test(e.job) && /^pn-\d{1,16}$/.test(e.nest) && /^sh-\d{1,16}$/.test(e.sheet) ? { job: e.job, nest: e.nest, sheet: e.sheet, ...(/^st-\d{1,16}$/.test(e.src) ? { src: e.src } : {}), ...(e.was && cleanStockItem(e.was) ? { was: cleanStockItem(e.was) } : {}), made: (Array.isArray(e.made) ? e.made : []).slice(0, NEST_MAX.left).filter((v) => /^st-\d{1,16}$/.test(v)) } : null);
export function cleanStock(raw) {
  const seen = new Set(), list = [], q = raw && typeof raw === 'object' ? raw : {}; let bad = 0;
  for (const x of Array.isArray(q.list) ? q.list : []) { const c = list.length < NEST_MAX.stock ? cleanStockItem(x) : null; if (c && !seen.has(c.id)) { seen.add(c.id); list.push(c); } else bad++; }
  return { list, log: (Array.isArray(q.log) ? q.log : []).slice(-5000).map(cleanLog).filter(Boolean), bad };
}
export function readStock(storage) { let raw = null; try { raw = JSON.parse(String(storage?.getItem(KEY) || 'null')); } catch { /* not ours any more */ } return cleanStock(raw); }
export function writeStock(storage, S) { try { if (!storage) return false; storage.setItem(KEY, JSON.stringify({ list: S.list, log: S.log })); return true; } catch { return false; } }
export const stockFile = (S) => JSON.stringify({ format: FORMAT, version: 1, list: S.list, log: S.log }, null, 1);
export function openStock(text) {
  if (typeof text !== 'string' || text.length > BYTES) throw new Error(t('pnest.stock.err.big')); let j = null; try { j = JSON.parse(text); } catch { /* said below */ }
  if (!j || j.format !== FORMAT) throw new Error(t('pnest.stock.err.kind')); if (j.version !== 1) throw new Error(t('pnest.stock.err.newer')); return cleanStock(j);
}
const nextId = (S) => { let n = 0; for (const q of [...S.list.map((x) => x.id), ...S.log.flatMap((e) => [e.src || '', ...e.made])]) n = Math.max(n, Number(q.slice(3)) || 0); return 'st-' + (n + 1); };
export function putItem(S, raw) {
  const at = S.list.findIndex((x) => x.id === raw.id); if (at < 0 && S.list.length >= NEST_MAX.stock) throw new Error(t('prod.err.many', { max: NEST_MAX.stock })); const c = cleanStockItem({ ...raw, id: at < 0 ? nextId(S) : raw.id }); if (!c) throw new Error(t('pnest.stock.err.row'));
  return { ...S, list: at < 0 ? [...S.list, c] : S.list.map((x, i) => (i === at ? c : x)) };
}
export const dropItem = (S, id) => ({ ...S, list: S.list.filter((x) => x.id !== id) });

const same = (e, job, n, s) => e.job === job && e.nest === n && e.sheet === s;
export function due(S, state) {
  const nests = state.plateNests || [], cut = nests.flatMap((n) => n.sheets.filter((s) => s.cut).map((s) => ({ nest: n, sheet: s }))), here = new Set(cut.map((q) => q.nest.id + '/' + q.sheet.id)), mine = S.log.filter((e) => e.job === state.uid), known = new Set(mine.map((e) => e.nest + '/' + e.sheet));
  return { take: cut.filter((q) => !known.has(q.nest.id + '/' + q.sheet.id) && ((q.sheet.src && !q.sheet.buy) || q.sheet.left?.length)), back: mine.filter((e) => !here.has(e.nest + '/' + e.sheet)) };
}
export function settleStock(S0, state) {
  let S = { ...S0, list: S0.list.map((x) => ({ ...x })), log: [...S0.log] }; const { take, back } = due(S, state), out = { took: 0, back: 0, made: 0, short: [], used: [] };
  for (const e of back) {
    const gone = e.made.filter((id) => !S.list.some((x) => x.id === id && x.have > 0)); if (gone.length) { out.used.push(e.nest + '/' + e.sheet); continue; }   // its remnant went into another job: the person must look
    S.list = S.list.filter((x) => !e.made.includes(x.id)); if (e.src) { const x = S.list.find((q) => q.id === e.src); if (x) x.have++; else if (e.was) S.list.push({ ...e.was, have: 1 }); } S.log = S.log.filter((q) => q !== e); out.back++;
  }
  for (const { nest, sheet } of take) {
    const e = { job: state.uid, nest: nest.id, sheet: sheet.id, made: [] }, x = sheet.src && !sheet.buy ? S.list.find((q) => q.id === sheet.src) : null;
    if (sheet.src && !sheet.buy) { if (x && x.have > 0) { e.src = x.id; e.was = { ...x }; x.have--; out.took++; if (x.rest && !x.have && !x.buy) S.list = S.list.filter((q) => q !== x); } else out.short.push(sheet.name || Math.round(sheet.L) + ' x ' + Math.round(sheet.W)); }
    for (const r of sheet.left || []) { const x0 = Math.min(...r.o.map((p) => p[0])), y0 = Math.min(...r.o.map((p) => p[1])), o = r.o.map((p) => [p[0] - x0, p[1] - y0, ...(p[2] ? [p[2]] : [])]), L = Math.max(...o.map((p) => p[0])), W = Math.max(...o.map((p) => p[1])), box = o.length === 4 && o.every((p) => (p[0] < 0.01 || p[0] > L - 0.01) && (p[1] < 0.01 || p[1] > W - 0.01)); if (S.list.length + 1 > NEST_MAX.stock) break; const id = nextId({ list: S.list, log: [...S.log, e] }), c = cleanStockItem({ id, t: sheet.t, mat: sheet.mat, L, W, ...(box ? {} : { out: o }), have: 1, buy: false, rest: true, name: r.name, from: state.name }); if (c) { S.list.push(c); e.made.push(id); out.made++; } }
    S.log.push(e);
  }
  return { S, ...out };
}
export function reserved(state, but = () => false) { const out = new Map(); for (const n of state.plateNests || []) for (const s of n.sheets) if (s.src && !s.buy && !s.cut && !but(n, s)) out.set(s.src, (out.get(s.src) || 0) + 1); return out; }

export const outlineText = (loop) => loop.map((p) => Math.round(p[0] * 10) / 10 + ',' + Math.round(p[1] * 10) / 10).join(' ');
/** Corner by corner, x,y in mm from the lower left one → { L, W, out? } ; throws a sentence. */
export function readOutline(text) {
  const pts = String(text).trim().split(/[\s;]+/).filter(Boolean).map((s) => { const p = s.split(',').map(Number); return p.length === 2 && p.every(Number.isFinite) ? p : null; }); if (pts.length < 3 || pts.length > 200 || pts.includes(null)) throw new Error(t('pnest.stock.err.outline'));
  const c = cleanLoop(pts); if (c.error) throw new Error(t('pnest.stock.err.outline')); const x = c.loop.map((p) => p[0]), y = c.loop.map((p) => p[1]), x0 = Math.min(...x), y0 = Math.min(...y); return { L: Math.max(...x) - x0, W: Math.max(...y) - y0, out: c.loop.map((p) => [p[0] - x0, p[1] - y0]) };
}
