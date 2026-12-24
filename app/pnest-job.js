/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-job.js — from the model to a nesting and back: which pieces, which sheets, what is kept of the last one, the record that comes out, its figures, and what is not right any more when the model
 * changed. No DOM. ctx: { state, built, marks }. The records are pnest-rec.js's, the shapes pnest-parts.js's.
 *
 *   partsFor(ctx, { from, not, but, already }) → { groups, skip, elsewhere: how many are on the sheets of another nesting, made: how many are in `already` (a Set of parts that Production says are cut) }
 *       but: the id of the nesting that is laid out again
 *   jobFor(ctx, { from, not, set, stock, keep, along: [marks that must lie along the roll], already }) → { job, ids, heads, stay, … }        keep: a nesting whose cut sheets and fixed pieces stay
 *   nestFrom(ctx, J, result, { id, name, date }) → the record, checked · throws when it was refused (checkAll)
 *   numbers(nest) → { groups: [{ t, mat, sheets, sizes, pieces, use, partKg, sheetKg, leftKg, scrapKg, price }], all }        useOf(nest, sheet)
 *   wrongIn(ctx, nest) → { by: Map(sheet id → [{ k: 'gone' | 'changed' | 'mark' | 'thick' | 'steel' | 'twice', m, now, i }]), n }        looseOf(ctx, nests) → pieces of the model on no sheet
 *   clashesOn(nest, sheet) → what runs into what on it (pnest-check.js), kept while the sheet is the same
 */
import { t } from './i18n.js';
import { flatParts, groupsOf, sameThick, sameSteel, splicesFor } from './pnest-parts.js';
import { cleanNest, cleanSet, cleanFrom } from './pnest-rec.js';
import { reserved } from './pnest-stock.js';
import { anglesOf, placed } from './pnest-geo.js';
import { restOf } from './pnest-rest.js';
import { checkAll, checkSheet } from './pnest-check.js';
import { gapOf, edgeOf, sheetArea } from './pnest-run.js';
import { makeFiller } from './pnest-fill.js';
import { loopArea } from './plate.js';
import { STEEL_DENSITY } from './profiles.js';

const kgOf = (area, th) => area * th * STEEL_DENSITY * 1e-9, areaOf = (s) => Math.abs(loopArea(s.o)) - (s.i || []).reduce((n, l) => n + Math.abs(loopArea(l)), 0);
const KEPT = new WeakMap();
/** Every flat piece of the model, kept while the marks are the same. */
export function allParts(ctx) { const had = KEPT.get(ctx.marks); if (had && had.built === ctx.built) return had.v; const v = flatParts(ctx); v.of = new Map(v.kinds.flatMap((k) => k.ids.map((id) => [id, k]))); KEPT.set(ctx.marks, { built: ctx.built, v }); return v; }
/** What a choice takes: (part id, part) → yes or no. A lot, a phase and picked pieces are whole assemblies. */
export function chosen(ctx, from) {
  const f = cleanFrom(from), asm = (id) => ctx.marks.asmOf.get(id) ?? id; if (f.k === 'all') return () => true;
  if (f.k === 'phase') return (id, p) => { const q = ctx.built.byId.get(asm(id)) || p; return (q.phase || 1) === f.v; };
  const ids = new Set(f.k === 'lot' ? ctx.state.lots?.find((l) => l.id === f.v)?.ids || [] : f.v); return (id) => ids.has(asm(id));
}
export function partsFor(ctx, { from, not = [], but = null, already = null }) {
  const all = allParts(ctx), inIt = chosen(ctx, from), busy = new Set((ctx.state.plateNests || []).filter((n) => n.id !== but).flatMap((n) => n.sheets.flatMap((s) => s.items.map((q) => q.id)))), out = new Set(not); let elsewhere = 0, made = 0;
  const kinds = all.kinds.map((k) => { const want = k.ids.filter((id) => inIt(id, ctx.built.byId.get(id))), mine = want.filter((id) => !already?.has(id) || busy.has(id)), ids = mine.filter((id) => !busy.has(id)); elsewhere += mine.length - ids.length; made += want.length - mine.length; return ids.length ? { ...k, ids, off: out.has(k.m) } : null; }).filter(Boolean);
  return { groups: groupsOf(kinds), skip: all.skip.map((q) => ({ ...q, ids: q.ids.filter((id) => inIt(id, ctx.built.byId.get(id))) })).filter((q) => q.ids.length), elsewhere, made };
}

const shapeOf = (k, set) => ({ m: k.m, s: k.s, t: k.t, mat: k.mat, kg: k.kg, ...k.shape, ...(set.roll && k.shape.b ? { along: true } : {}), ...(k.notes.length ? { note: k.notes.map((q) => [q.x, q.y, q.text]) } : {}) });
export function jobFor(ctx, { from, not = [], set: raw, stock, keep = null, along = [], already = null }) {
  const set = cleanSet(raw), P = partsFor(ctx, { from, not, but: keep?.id, already }), shapes = [], ids = [], index = new Map(), lie = new Set(along);
  const add = (s) => { const k = JSON.stringify(s); if (!index.has(k)) { index.set(k, shapes.length); shapes.push(s); ids.push([]); } return index.get(k); };
  // what stays: the sheets that are cut, and the pieces that were fixed, when they still are what they were
  const stay = [], hold = [], taken = new Set(); let freed = 0; const wrong = keep ? wrongIn(ctx, keep).by : new Map();
  for (const s of keep?.sheets || []) {
    const move = (list) => list.map((q) => ({ ...q, a: q.a || 0, k: add(keep.shapes[q.k]) })); if (s.cut) { stay.push({ ...s, items: move(s.items) }); for (const q of s.items) taken.add(q.id + '/' + (keep.shapes[q.k].sp?.[0] || 0)); continue; }
    const bad = new Set((wrong.get(s.id) || []).map((w) => w.i)), fixed = s.items.filter((q, i) => { if (!q.fix) return false; if (bad.has(i)) { freed++; return false; } return true; }); if (!fixed.length) continue; for (const q of fixed) taken.add(q.id + '/' + (keep.shapes[q.k].sp?.[0] || 0)); hold.push({ ...s, items: move(fixed) });
  }
  const held = new Set(hold.map((s) => s.id)), kept = new Set(stay.map((s) => s.id)), busy = reserved(ctx.state, (n, s) => n.id === keep?.id && !held.has(s.id) && !kept.has(s.id)), groups = [], heads = [], plans = new Map();
  for (const g of P.groups) {
    const own = stock.filter((q) => sameThick(q.t, g.t) && sameSteel(q.mat, g.mat)), sheets = own.map((q) => ({ L: q.L, W: q.W, ...(q.out ? { out: q.out } : {}), ...(q.open ? { open: q.open } : {}), have: Math.max(0, q.have - (busy.get(q.id) || 0)), buy: q.buy, price: q.price || 0, ...(q.rest ? { rest: true } : {}), id: q.id, name: q.name || '' })), parts = new Map(), most = own.filter((q) => !q.out).map((q) => [Math.max(q.L, q.W) - 2 * edgeOf(set), Math.min(q.L, q.W) - 2 * edgeOf(set)]).sort((a, b) => b[0] * b[1] - a[0] * a[1])[0];
    for (const kind of g.kinds) {
      if (kind.off) continue; const s = shapeOf(kind, set); if (lie.has(kind.m)) s.along = true; const spl = most && (kind.L > most[0] + 0.01 || kind.W > most[1] + 0.01) && !fitsOne(s, own, set) ? splicesFor(kind, most, {}) : null;
      const pieces = spl && set.splice ? spl.shapes.map((q, i) => ({ ...s, i: undefined, h: undefined, b: undefined, note: undefined, ...q, kg: kgOf(areaOf(q), kind.t), sp: [i + 1, spl.shapes.length, i ? spl.at[i - 1] : 0] })).map((q) => JSON.parse(JSON.stringify(q))) : [s];
      for (const one of pieces) { const mine = kind.ids.filter((id) => !taken.has(id + '/' + (one.sp?.[0] || 0)) && !(one.sp && taken.has(id + '/0')) && !(!one.sp && [1, 2, 3, 4, 5, 6, 7, 8].some((n) => taken.has(id + '/' + n)))); if (!mine.length) continue; const k = add(one); ids[k].push(...mine); parts.set(k, (parts.get(k) || 0) + mine.length); if (spl && !set.splice) plans.set(k, spl.at); }
    }
    const mineHeld = hold.filter((s) => sameThick(s.t, g.t) && sameSteel(s.mat, g.mat)); if (!parts.size && !mineHeld.length) continue; for (const s of mineHeld) s.done = true;
    groups.push({ parts: [...parts].map(([k, n]) => ({ k, n })), stock: sheets, held: mineHeld.map((s) => ({ sheet: s, items: s.items })) }); heads.push({ t: g.t, mat: g.mat });
  }
  stay.push(...hold.filter((s) => !s.done));   // nothing more to lay on these
  return { job: { set, shapes, groups }, ids, heads, stay, plans, P, set, freed, from: cleanFrom(from), not };
}
const fitsOne = (s, own, set) => { const F = makeFiller({ shapes: [s], angles: [anglesOf(s, set.turn, s.along)], gap: gapOf(set), edge: edgeOf(set), holes: false }); return own.some((q) => F.fits(0, q, set.turn === 'any' && !s.along ? Array.from({ length: 90 }, (_, i) => i * 2) : undefined)); };

/** The names of the remnants of a sheet, and their outlines. */
export function leftOf(nest, sheet, no) { return restOf(sheet, sheet.items.map((q) => placed(nest.shapes[q.k], q)), { clear: Math.max(nest.set.kerf, 1), min: nest.set.min, steps: nest.set.steps }).slice(0, 5).map((r, i) => ({ name: nest.name + '-' + String(no).padStart(2, '0') + '-R' + (i + 1), o: r.out })); }
export function nestFrom(ctx, J, r, { id, name, date = '' }) {
  const bad = checkAll(J.job, r); if (bad.length) throw new Error(t('pnest.err.check', { what: t('pnest.fault.' + bad[0].k, { a: '', b: '', d: '' }).replace(/\s+/g, ' ').trim(), n: bad.length }));
  const give = J.ids.map((l) => [...l]), sheets = [...J.stay]; let next = Math.max(0, ...J.stay.map((s) => +s.id.slice(3)), ...J.job.groups.flatMap((g) => g.held.map((h) => +h.sheet.id.slice(3))));
  for (const s of r.sheets) {
    const g = J.job.groups[s.g], from = s.sheet || g.stock[s.src], items = s.items.map((q) => (q.fix ? q : { ...q, id: give[q.k].shift() })), h = J.heads[s.g];
    if (s.sheet) { sheets.push({ ...s.sheet, items, left: undefined }); continue; } sheets.push({ id: 'sh-' + (++next), t: h.t, mat: h.mat, L: from.L, W: from.W, ...(from.out ? { out: from.out } : {}), ...(from.open ? { open: from.open } : {}), src: from.id, name: from.name, ...(from.rest ? { rest: true } : {}), ...(s.bought ? { buy: true } : {}), ...(from.price > 0 ? { price: from.price } : {}), items });
  }
  const out = r.left.map((q) => ({ k: q.k, ids: give[q.k].splice(0, q.n), why: q.why, L: q.L, W: q.W, max: q.max, at: J.plans.get(q.k) }));
  const nest = { id, name, date, set: J.set, from: J.from, not: J.not, shapes: J.job.shapes, sheets, out }; nest.sheets = nest.sheets.map((s, i) => (s.cut ? s : { ...s, left: leftOf(nest, s, i + 1) })); return checked(nest);
}
/** The record as a file gives it back; only the shapes that are still used stay in it. */
export function checked(nest) {
  const used = new Map(), at = (k) => { if (!used.has(k)) used.set(k, used.size); return used.get(k); }, sheets = nest.sheets.map((s) => ({ ...s, items: s.items.map((q) => ({ ...q, k: at(q.k) })) })), out = nest.out.filter((q) => q.ids.length).map((q) => ({ ...q, k: at(q.k) })), shapes = [...used.keys()].map((k) => nest.shapes[k]);
  const c = cleanNest({ ...nest, shapes, sheets, out }); if (!c || c.out.length !== out.length) throw new Error(t('pnest.err.record')); return c;
}

// ---- figures ----
export const useOf = (nest, s) => s.items.reduce((n, q) => n + areaOf(nest.shapes[q.k]), 0) / sheetArea(s);
export const sheetKg = (s) => kgOf(sheetArea(s), s.t);
export function numbers(nest) {
  const by = new Map(), blank = () => ({ sheets: 0, buy: 0, pieces: 0, partKg: 0, sheetKg: 0, leftKg: 0, price: 0, priced: true, sizes: new Map() }), all = blank();
  for (const s of nest.sheets) {
    const k = s.t + '|' + s.mat; if (!by.has(k)) by.set(k, { t: s.t, mat: s.mat, ...blank() }); const part = s.items.reduce((n, q) => n + kgOf(areaOf(nest.shapes[q.k]), s.t), 0), left = (s.left || []).reduce((n, r) => n + kgOf(Math.abs(loopArea(r.o)), s.t), 0);
    for (const g of [by.get(k), all]) { g.sheets++; g.pieces += s.items.length; g.partKg += part; g.sheetKg += sheetKg(s); g.leftKg += left; if (s.buy) { g.buy++; if (s.price) g.price += s.price; else g.priced = false; } const z = (s.buy ? 'buy' : s.rest ? 'rest' : 'have') + '|' + Math.round(s.L * 10) / 10 + ' x ' + Math.round(s.W * 10) / 10 + '|' + s.t + '|' + s.mat; g.sizes.set(z, (g.sizes.get(z) || 0) + 1); }
  }
  const end = (g) => ({ ...g, use: g.sheetKg ? g.partKg / g.sheetKg : 0, scrapKg: g.sheetKg - g.partKg - g.leftKg }); return { groups: [...by.values()].map(end), all: end(all) };
}

// ---- after the model changed ----
export function wrongIn(ctx, nest) {
  const { of } = allParts(ctx), by = new Map(), seen = new Map(); let n = 0; for (const q of ctx.state.plateNests || []) for (const s of q.sheets) for (const it of s.items) { const u = it.id + '/' + (q.shapes[it.k].sp?.[0] || 0); seen.set(u, (seen.get(u) || 0) + 1); }
  for (const s of nest.sheets) { const list = []; s.items.forEach((q, i) => { const was = nest.shapes[q.k], now = of.get(q.id), say = (k, x = '') => list.push({ k, m: was.m, now: x, i }); if (!now) say('gone'); else if (!sameThick(now.t, was.t)) say('thick', now.t); else if (!sameSteel(now.mat, was.mat)) say('steel', now.mat); else if (now.s !== was.s) say('changed', now.m); else if (now.m !== was.m) say('mark', now.m); else if (seen.get(q.id + '/' + (was.sp?.[0] || 0)) > 1) say('twice'); }); if (list.length) { by.set(s.id, list); n += list.length; } }
  return { by, n };
}
/** The pieces of the model that are on no sheet of these nestings and not said to fit nowhere: [kind with its ids]. */
export function looseOf(ctx, nests, inIt = () => true) { const on = new Set(nests.flatMap((n) => [...n.sheets.flatMap((s) => s.items.map((q) => q.id)), ...n.out.flatMap((q) => q.ids)])), not = new Set(nests.flatMap((n) => n.not || [])); return allParts(ctx).kinds.map((k) => ({ ...k, ids: k.ids.filter((id) => !on.has(id) && inIt(id, ctx.built.byId.get(id))) })).filter((k) => k.ids.length && !not.has(k.m)); }

const SEEN = new WeakMap();
export function clashesOn(nest, s) { const id = JSON.stringify([nest.set.kerf, nest.set.web, nest.set.edge]), had = SEEN.get(s.items); if (had && had.id === id && had.shapes === nest.shapes) return had.list; const list = checkSheet(s, s.items.map((q) => ({ ...q, a: q.a || 0, shape: nest.shapes[q.k] })), { gap: gapOf(nest.set), edge: edgeOf(nest.set) }); SEEN.set(s.items, { id, shapes: nest.shapes, list }); return list; }
export const HARD = ['over', 'out'];
