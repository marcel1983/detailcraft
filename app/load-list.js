/* SPDX-License-Identifier: Apache-2.0 */
/**
 * load-list.js — what goes with a truck load, what is wrong with it, sending and receiving it, and what is still to ship. No DOM. How things lie is load-fit.js.
 *
 *   ctx: { state, built, marks, pieces: [piece] (prod-state.js), prog, revs, homes (prod-part.js) }
 *   thingsOf(ctx, ids) → Map(id → thing) of load-fit.js
 *   placed(ctx, load) → { laid, res, bad } a load as it is now: check() of load-fit.js, and gone · changed · other (on another load) · sent · twice · empty · bundle (a bundle whose pieces are gone) · double (of one that was sent: left on another too)
 *   listOf(ctx, load) → { rows: [{ id, no, mark, name, pos: [..], n, len, kg, total, size, of? }], bolts, kg, all, n (pieces), frozen }      equal pieces in one row; of a load that was sent, as it was then
 *   remaining(ctx) → { rows: [{ mark, name, n, sent, got, planned, left, kg, leftKg, loads }], n, kg, leftN, leftKg, sentKg }
 *   putLoad(tx, raw) → id · dropLoad(tx, id) · sendLoad(tx, ctx, id, more) · unsend(tx, ctx, id, more) · receive(tx, ctx, id, more, missing ids) · unreceive(…) · putBundle(tx, raw) → id · dropBundle(tx, id)      refused in words
 *   bundleSize(ctx, ids) → { l, w, h } laid side by side in rows, a start for the user's own figures · bundleFaults(ctx, bundle) → [words]
 */
import { t } from './i18n.js';
import { looseNuts } from './gen-shop.js';
import { stageName } from './prod-rec.js';
import { compare, mark, takeBack, entryOf } from './prod-state.js';
import { partOf, boltRows } from './prod-part.js';
import { thingsFor, settle, check, outlineOf } from './load-fit.js';
import { twiceSent, leftOn } from './load-twice.js';
import { cleanLoad, cleanBundle, newId, putList, stagesOf, word, MAX } from './prod-rec.js';

const mapOf = (list) => new Map((list || []).map((x) => [x.id, x]));
export const thingsOf = (ctx, ids) => thingsFor(ids, { pieces: mapOf(ctx.pieces), bundles: mapOf(ctx.state.bundles), built: ctx.built });
/** The pieces that are on each load: Map(piece id → [load]); a bundle's are on its load. One that did not arrive with its load is on it no more: it can go again. */
export function onLoads(state) {
  const out = new Map(), bundles = mapOf(state.bundles), add = (id, l) => { const q = out.get(id) || out.set(id, []).get(id); if (!q.includes(l)) q.push(l); }, came = (l, id) => !l.got?.miss?.includes(id);
  for (const l of state.loads || []) if (l.snap) l.snap.rows.forEach((r) => (r.of || [r]).forEach((q) => { if (came(l, q.id)) add(q.id, l); })); else l.items.forEach((q) => (bundles.get(q.id)?.ids || [q.id]).forEach((id) => add(id, l)));
  return out;
}
const TWICE = new WeakMap();   // the list of loads → what of it left twice: the same list is asked about for each load
/** What left on this load and on another one too. */
function doubles(state, load) {
  let all = TWICE.get(state.loads); if (!all) TWICE.set(state.loads, all = twiceSent(state)); const out = [];
  for (const q of all) { const other = q.a.id === load.id ? q.b : q.b.id === load.id ? q.a : null; if (!other) continue; const row = (id) => load.snap.rows.find((r) => r.id === id || r.of?.some((x) => x.id === id)); for (const id of q.ids) { const r = row(id), p = r.of?.find((x) => x.id === id) || r; out.push({ k: 'double', id: r.id, mark: p.pos || p.m, load: other.name }); } }
  return out;
}
export function placed(ctx, load) {
  if (load.snap) {   // as it left
    const at = mapOf(load.items), laid = load.snap.rows.map((r) => { const q = at.get(r.id) || { id: r.id, x: 0, y: 0 }; return { item: q, thing: { id: r.id, mark: r.pos || r.m, kg: r.kg, ids: r.of ? r.of.map((x) => x.id) : [r.id] }, x0: q.x, x1: q.x + r.l, y0: q.y, y1: q.y + r.w, z0: r.z, z1: r.z + r.h, held: true }; }), kg = laid.reduce((s, q) => s + q.thing.kg, 0);
    return { laid, res: { kg, all: kg + load.extra, cg: load.snap.cg || null, top: Math.max(0, ...laid.map((q) => q.z1)), long: Math.max(0, ...laid.map((q) => q.x1)), bad: [] }, bad: doubles(ctx.state, load) };
  }
  const things = thingsOf(ctx, load.items.map((q) => q.id)), laid = settle(load, things), res = check(load, laid), bad = [...res.bad], on = onLoads(ctx.state), here = mapOf(ctx.pieces), bundles = mapOf(ctx.state.bundles), seen = new Set();
  for (const q of load.items) {
    const th = things.get(q.id); if (!th) { bad.push({ k: 'gone', id: q.id, mark: q.m }); continue; }
    if (th.bundle) { if (!th.ids.length) bad.push({ k: 'empty', id: q.id }); else if (th.ids.length < th.bundle.ids.length) bad.push({ k: 'bundle', id: q.id, n: th.bundle.ids.length - th.ids.length }); }
    else if (q.s && q.s !== here.get(q.id).print) bad.push({ k: 'changed', id: q.id }); else if (q.m && q.m !== here.get(q.id).mark) bad.push({ k: 'mark', id: q.id, was: q.m });
    for (const id of th.ids) { if (seen.has(id)) bad.push({ k: 'twice', id: q.id, mark: here.get(id).pos }); seen.add(id); const other = (on.get(id) || []).find((l) => l.id !== load.id); if (other) bad.push({ k: other.snap ? 'sent' : 'other', id: q.id, mark: here.get(id).pos, load: other.name }); }
  }
  return { laid, res, bad, bundles };
}
/** What is wrong, in words. */
export function sayBad(bad, laid, len) {
  const name = (id) => { const i = laid.findIndex((q) => q.item.id === id); return i < 0 ? '' : laid[i].thing.mark + ' (' + t('prod.li.no') + ' ' + (i + 1) + ')'; };
  return t('prod.bad.' + bad.k, { mark: bad.mark || name(bad.id), load: bad.load || '', n: bad.n || 0, was: bad.was || '', is: ['long', 'high', 'front', 'side', 'across', 'along', 'wide'].includes(bad.k) ? len(bad.is) : bad.is ?? '', max: ['long', 'high', 'across', 'wide'].includes(bad.k) ? len(bad.max) : bad.max ?? '', pct: bad.pct ?? '', way: bad.way ? t('prod.way.' + bad.way) : '' });
}
/** What only warns and what cannot be sent. */
export const STOPS = Object.freeze(['gone', 'sent', 'twice', 'empty', 'bundle']);

const rowOf = (p, q = {}) => ({ id: p.id, m: p.mark, type: p.type, n: p.profile, pos: p.pos, len: Math.round(p.length * 10) / 10, kg: Math.round(p.kg * 100) / 100, l: q.l ?? 0, w: q.w ?? 0, h: q.h ?? 0, z: q.z ?? 0 });
/** The rows of a load as they are kept when it is sent. */
export function freeze(ctx, load) {
  const { laid, res } = placed(ctx, load), here = mapOf(ctx.pieces), r1 = (v) => Math.round(v * 10) / 10;
  const rows = laid.map((q) => { const box = { l: r1(q.x1 - q.x0), w: r1(q.y1 - q.y0), h: r1(q.z1 - q.z0), z: r1(q.z0) }, b = q.thing.bundle; return b ? { id: b.id, m: b.name, type: '', n: '', pos: b.name, len: b.l, kg: Math.round(q.thing.kg * 100) / 100, ...box, of: q.thing.ids.map((id) => rowOf(here.get(id))) } : rowOf(here.get(q.item.id), box); });
  return { rows, bolts: boltsOf(ctx, load, laid.flatMap((q) => q.thing.ids)), ...(res.cg ? { cg: res.cg.map(r1) } : {}) };
}
function boltsOf(ctx, load, ids) {
  if (load.bolts === 'none') return [];
  const site = (list) => list.filter((b) => !b.shop), own = partOf(ctx, ids, ctx.homes).built, from = load.bolts === 'all' ? ctx.built : own, k = (n) => Math.max(0, Math.ceil(n * load.spare / 100 - 1e-9));
  return [...boltRows(site(from.bolts), load.spare), ...looseNuts(from).map((q) => ({ item: q.item, d: q.d, l: null, g: '', n: q.count + k(q.count), more: k(q.count) }))];
}
const says = (type, profile) => [type && t('rep.type.' + (['beam', 'column', 'brace', 'plate', 'stringer', 'angle'].includes(type) ? type : 'beam')), profile].filter(Boolean).join(' ');
export function listOf(ctx, load) {
  const snap = load.snap || freeze(ctx, load), rows = [];
  const group = (list, into, size) => { const seen = new Map(); for (const r of list) { const k = [r.m, r.type, r.n, r.len, r.kg, ...(size ? [r.l, Math.min(r.w, r.h), Math.max(r.w, r.h)] : [])].join('|'), had = seen.get(k); if (had && !r.of) { had.n++; had.total += r.kg; had.ids.push(r.id); if (r.pos !== r.m) had.pos.push(r.pos); } else { const row = { id: r.id, ids: [r.id], mark: r.m, name: r.of ? t('prod.bundle') : says(r.type, r.n), pos: r.pos !== r.m ? [r.pos] : [], n: 1, len: r.len, kg: r.kg, total: r.kg, l: r.l, w: r.w, h: r.h, ...(r.of ? { of: group(r.of, [], false) } : {}) }; seen.set(r.of ? r.id : k, row); into.push(row); } } return into.sort((a, b) => !!a.of - !!b.of || compare(a.mark, b.mark)); };
  group(snap.rows, rows, true); rows.forEach((r, i) => { r.no = i + 1; });
  const kg = snap.rows.reduce((s, r) => s + r.kg, 0), n = snap.rows.reduce((s, r) => s + (r.of ? r.of.length : 1), 0);
  return { rows, bolts: snap.bolts, kg, all: kg + load.extra, n, frozen: !!load.snap };
}

export function remaining(ctx) {
  const on = onLoads(ctx.state), rows = new Map(), sum = { n: 0, kg: 0, leftN: 0, leftKg: 0, sentKg: 0 };
  for (const p of ctx.pieces) {
    const r = rows.get(p.mark) || rows.set(p.mark, { mark: p.mark, name: p.name, n: 0, sent: 0, got: 0, planned: 0, left: 0, kg: 0, leftKg: 0, loads: new Set() }).get(p.mark), loads = on.get(p.id) || [], gone = loads.find((l) => l.snap);
    r.n++; r.kg += p.kg; sum.n++; sum.kg += p.kg; for (const l of loads) r.loads.add(l.name);
    if (gone) { r.sent++; if (gone.got) r.got++; sum.sentKg += p.kg; } else { r.left++; r.leftKg += p.kg; sum.leftN++; sum.leftKg += p.kg; if (loads.some((l) => !l.snap)) r.planned++; }
  }
  return { rows: [...rows.values()].map((r) => ({ ...r, loads: [...r.loads].sort(compare) })).sort((a, b) => compare(a.mark, b.mark)), ...sum };
}

// ---- changing them ----
function put(tx, key, pre, raw, clean, taken) {
  const list = tx.s[key] || [], name = word(raw.name, 60), at = list.findIndex((x) => x.id === raw.id); if (!name) throw new Error(t('prod.lot.err.name'));
  if (list.some((x, i) => i !== at && x.name.toLowerCase() === name.toLowerCase())) throw new Error(t(taken, { name })); if (at < 0 && list.length >= MAX[key]) throw new Error(t('prod.err.many', { max: MAX[key] }));
  const rec = clean({ ...raw, name, id: at < 0 ? newId(tx, list, pre) : raw.id }); if (!rec) throw new Error(t('prod.err.bad')); putList(tx, key, at < 0 ? [...list, rec] : list.map((x, i) => (i === at ? rec : x))); return rec.id;
}
export function putLoad(tx, raw) {
  const was = tx.s.loads?.find((l) => l.id === raw.id); if (was?.snap) throw new Error(t('prod.load.err.sent', { name: was.name })); const { sent, got, snap, ...rest } = raw; void sent; void got; void snap;
  if (rest.items?.length > MAX.items) throw new Error(t('prod.err.many', { max: MAX.items })); return put(tx, 'loads', 'ld', rest, cleanLoad, 'prod.load.err.taken');
}
const loadOf = (tx, id) => { const l = tx.s.loads?.find((x) => x.id === id); if (!l) throw new Error(t('prod.err.bad')); return l; };
const swap = (tx, id, fn) => putList(tx, 'loads', tx.s.loads.map((l) => (l.id === id ? cleanLoad(fn(l)) : l)));
export function dropLoad(tx, id) { const l = loadOf(tx, id); if (l.snap) throw new Error(t('prod.load.err.sent', { name: l.name })); putList(tx, 'loads', tx.s.loads.filter((x) => x.id !== id)); }
const what = ({ d, by, note }) => ({ d, by, note });
const stage = (state, id) => stagesOf(state).some((s) => s.id === id);
export function sendLoad(tx, ctx, id, more = {}) {
  const l = loadOf(tx, id); if (l.snap) throw new Error(t('prod.load.err.sent', { name: l.name })); const now = placed(ctx, l), stop = now.bad.find((b) => STOPS.includes(b.k)); if (!now.laid.length) throw new Error(t('prod.load.err.empty')); if (stop) throw new Error(sayBad(stop, now.laid, String));
  const snap = freeze(ctx, l); swap(tx, id, (x) => ({ ...x, snap, sent: what(more) })); const ids = snap.rows.flatMap((r) => (r.of ? r.of.map((q) => q.id) : [r.id]));
  return stage(tx.s, 'shipped') ? mark(tx, ctx, ids, ['shipped'], { ...what(more), note: [t('prod.load') + ' ' + l.name, more.note].filter(Boolean).join(' · ') }) : 0;
}
export const idsOf = (l) => (l.snap ? l.snap.rows.flatMap((r) => (r.of ? r.of.map((q) => q.id) : [r.id])) : []);
/** What left on another load too: that it left stays true when this one is taken back, or came without it. */
const elsewhere = (state, l) => new Set((state.loads || []).filter((x) => x.id !== l.id && x.snap).flatMap((x) => [...leftOn(x)]));
export function unsend(tx, ctx, id, more = {}) {
  const l = loadOf(tx, id); if (l.got) throw new Error(t('prod.load.err.got', { name: l.name })); const ids = idsOf(l).filter((x) => !elsewhere(tx.s, l).has(x)); swap(tx, id, ({ snap, sent, got, ...x }) => { void snap; void sent; void got; return x; }); return takeBack(tx, ctx, ids, ['shipped'], what(more));
}
export function receive(tx, ctx, id, more = {}, missing = []) {
  const l = loadOf(tx, id); if (!l.snap) throw new Error(t('prod.load.err.not-sent', { name: l.name })); if (l.got) throw new Error(t('prod.load.err.got', { name: l.name })); const ids = idsOf(l), miss = ids.filter((x) => missing.includes(x)); swap(tx, id, (x) => ({ ...x, got: { ...what(more), ...(miss.length ? { miss } : {}) } }));
  const said = { ...what(more), note: [t('prod.load') + ' ' + l.name, more.note].filter(Boolean).join(' · ') }; if (miss.length) { const also = elsewhere(tx.s, l); takeBack(tx, ctx, miss.filter((x) => !also.has(x)), ['shipped'], said); }   // not shipped after all: it can go on another load
  return stage(tx.s, 'received') ? mark(tx, ctx, ids.filter((x) => !miss.includes(x)), ['received'], said) : 0;
}
export function unreceive(tx, ctx, id, more = {}) {
  const l = loadOf(tx, id), miss = l.got?.miss || [], on = onLoads(tx.s), again = miss.flatMap((x) => on.get(x) || [])[0]; if (again) throw new Error(t('prod.load.err.again', { name: again.name }));
  const ids = idsOf(l).filter((x) => !miss.includes(x)); swap(tx, id, ({ got, ...x }) => { void got; return x; }); if (miss.length && stage(tx.s, 'shipped')) mark(tx, ctx, miss, ['shipped'], what(more)); return takeBack(tx, ctx, ids, ['received'], what(more));
}

export function putBundle(tx, raw) {
  const other = (tx.s.bundles || []).filter((b) => b.id !== raw.id), twice = raw.ids.find((id) => other.some((b) => b.ids.includes(id))); if (twice) throw new Error(t('prod.bundle.err.twice', { name: other.find((b) => b.ids.includes(twice)).name })); if (!raw.ids.length) throw new Error(t('prod.err.none'));
  return put(tx, 'bundles', 'bn', raw, cleanBundle, 'prod.bundle.err.taken');
}
export function dropBundle(tx, id) { const l = (tx.s.loads || []).find((x) => x.items.some((q) => q.id === id)); if (l) throw new Error(t('prod.bundle.err.load', { load: l.name })); putList(tx, 'bundles', (tx.s.bundles || []).filter((b) => b.id !== id)); }
export function bundleSize(ctx, ids) {
  const here = mapOf(ctx.pieces), box = ids.map((id) => here.get(id)).filter(Boolean).map((p) => outlineOf(p, ctx.built)).map((q) => ({ l: q.l, w: Math.max(q.w, q.h), h: Math.min(q.w, q.h) })).sort((a, b) => b.w - a.w); if (!box.length) return null;
  const area = box.reduce((s, q) => s + q.w * q.h, 0), wide = Math.max(box[0].w, Math.sqrt(area)); let w = 0, h = 0, x = 0, row = 0; for (const q of box) { if (x && x + q.w > wide + 0.5) { h += row; x = 0; row = 0; } x += q.w; w = Math.max(w, x); row = Math.max(row, q.h); } h += row;
  const up = (v) => Math.ceil(v / 10) * 10; return { l: up(Math.max(...box.map((q) => q.l))), w: up(w), h: up(h) };
}
export function bundleFaults(ctx, b, len = String) {
  const here = mapOf(ctx.pieces), list = b.ids.map((id) => here.get(id)), out = [], live = list.filter(Boolean); if (live.length < list.length) out.push(t('prod.bundle.gone', { n: list.length - live.length })); for (const o of ctx.state.bundles || []) { const both = o.id !== b.id ? live.filter((p) => o.ids.includes(p.id)) : []; if (both.length) out.push(t('prod.bundle.two', { list: both.slice(0, 6).map((p) => p.pos).join(', '), name: o.name })); } if (!live.length) return out;
  const box = live.map((p) => ({ p, ...outlineOf(p, ctx.built) })), long = box.find((q) => q.l > b.l + 0.5), wide = box.find((q) => Math.min(q.w, q.h) > Math.min(b.w, b.h) + 0.5 || Math.max(q.w, q.h) > Math.max(b.w, b.h) + 0.5);
  if (long) out.push(t('prod.bundle.long', { mark: long.p.pos, is: len(long.l), max: len(b.l) })); if (wide) out.push(t('prod.bundle.wide', { mark: wide.p.pos })); return out;
}
/** The pieces that are on no load and not shipped, for a proposal: a bundle that is on none counts as one thing. */
export function free(ctx, among = null) {
  const on = onLoads(ctx.state), used = new Set((ctx.state.loads || []).flatMap((l) => l.items.map((q) => q.id))), out = [], packed = new Set(), want = among && new Set(among);
  for (const b of ctx.state.bundles || []) { b.ids.forEach((id) => packed.add(id)); if (!used.has(b.id) && b.ids.some((id) => ctx.pieces.some((p) => p.id === id) && !on.has(id)) && (!want || b.ids.some((id) => want.has(id)))) out.push(b.id); }
  for (const p of ctx.pieces) if (!packed.has(p.id) && !on.has(p.id) && (!want || want.has(p.id)) && !entryOf(ctx.prog, p.id).st.has('shipped')) out.push(p.id);
  return out;
}

/** The steps of the shop before 'shipped' that this job uses and that pieces of a load do not have yet: [{ stage, n, marks }]. A step nobody marked anywhere is not one of the job's; drawing and issuing are not work on the steel. */
export function notReady(ctx, load) {
  const list = stagesOf(ctx.state), end = list.findIndex((s) => s.id === 'shipped'), ids = [...thingsOf(ctx, load.items.map((q) => q.id)).values()].flatMap((q) => q.ids), used = new Set(); for (const q of ctx.prog.by.values()) for (const s of q.st.keys()) used.add(s);
  return list.slice(0, Math.max(0, end)).filter((s) => !['drawn', 'issued'].includes(s.id) && used.has(s.id)).map((s) => { const no = ids.filter((id) => !entryOf(ctx.prog, id).st.has(s.id)), pos = new Map(ctx.pieces.map((p) => [p.id, p.pos])); return { stage: stageName(s), n: no.length, marks: [...new Set(no.map((id) => pos.get(id)))].sort(compare) }; }).filter((q) => q.n);
}
