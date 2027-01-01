/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; form-sheets-ui.js words them */
/**
 * cover/form-sheets.js — the sheets and trims of a building that is made by a form, asked in that form (gen-ui.js). No DOM. Millimetres.
 *
 * The form keeps nothing of it: a surface says itself what it stands on (cover-rec.js `on`), and only what is there counts. A surface that is there follows its building by itself and is not changed, but for its edges where new
 * sheets come beside it, when trims are asked for: a trim as the form proposes it goes when that edge is no more (the end of a wall that is a corner now), the trim of the new edge comes, and one that nobody changed by hand
 * goes on to reach it, on a side whose overhang nobody gave. So two goes make what one makes.
 *
 *   GROUPS = ['roof', 'side', 'end']      the slopes · the walls along the building · its end walls
 *   groupsOf(state, built, genId) → { roof | side | end: { faces, free, ids, on: 'all' | 'some' | 'none' }, trims, first: { roof?, wall? } }      built: with its `covers`
 *        faces    those it has now (faces.js)        free    those without sheets: a surface somebody put there another way covers one too        ids    the surfaces that stand on this form there, also of a face that is gone
 *        trims    has one of them a trim?        first    the first surface of a kind: new ones are made like it
 *   sheetsLike(kind, { first, fields }, own) → what a new surface is made of: what was typed in the form, else as the first one, else what the sheet tool begins with
 *   edgesIn(covers) → Set of 'l1/ridge'      the edges there are; of those no trim is proposed again
 *   putSheets(tx, genId, want) → { ids, trims, gone, kept, none }      in the edit that makes the building, after its steel and its footings. Without anything to do it touches nothing
 *        want   { on: { roof, side, end }: true puts sheets on every free face, else none is put; remove: [ids]; fields; first; trims, hadTrims; edges }
 *        ids    the new ones        trims    how many edges got one        gone    how many surfaces went        kept    how many trims stayed, though they were to go, because somebody gave them a size of their own        none    the groups that were asked for and have nothing to hold sheets
 *   trySheets(state, genId, want) → { ok, made: [all its surfaces], put } | { ok: false, error }      the same on a copy
 *   byHand(w) → did somebody change it after it was made? Who typed a thickness, it cannot say
 */
import { Model } from '../model.js';
import { build } from '../build.js';
import { coversMade } from './cover-build.js';
import { facesOf } from './faces.js';
import { recordOf, taken, unsaid } from './place.js';
import { proposeTrims, overhangs, edgesNow } from './trim-build.js';
import { TRIMS, proposalFor } from './trims.js';
import { shapeOf, proposed, lapFor, LAP } from './shapes.js';

export const GROUPS = Object.freeze(['roof', 'side', 'end']), START = Object.freeze({ shape: 'R101', start: 'left', max: 12000, eave: 50 });
const groupOf = (face) => (face[0] === 'S' ? 'roof' : 'LR'.includes(face) ? 'side' : 'end'), mine = (s, id) => (s.covers || []).filter((w) => w.on?.gen === id), given = (v) => v !== undefined && v !== null && v !== '' && !Number.isNaN(v);

export function groupsOf(state, built, id) {
  const gen = (state.gens || []).find((g) => g.id === id), all = gen ? facesOf(state, gen, built) : [], own = mine(state, id), made = [...(built?.covers?.values() || [])], out = {};
  for (const k of GROUPS) {
    const faces = all.filter((f) => groupOf(f.face) === k), ids = own.filter((w) => groupOf(w.on.face) === k).map((w) => w.id), free = faces.filter((f) => !own.some((w) => w.on.face === f.face) && !taken(f, made));
    out[k] = { faces, free, ids, on: free.length ? (free.length < faces.length ? 'some' : 'none') : faces.length || ids.length ? 'all' : 'none' };
  }
  const first = {}; for (const w of own) first[w.kind] ||= w; return { ...out, trims: own.some((w) => (w.trims || []).some((e) => e.trim !== 'none')), first };
}

export function sheetsLike(kind, { first = {}, fields: f = {} } = {}, own = []) {
  const found = first[kind] || first.roof || first.wall, had = found && shapeOf(found.shape, own) ? found : null, key = f.shape ?? had?.shape ?? START.shape, s = shapeOf(key, own), p = proposed(s), w = had && had.shape === key ? had : {}, same = !('t' in f || 'label' in f), roof = kind === 'roof';
  return { shape: key, wide: s?.cover ? null : 'wide' in f ? f.wide : w.wide ?? s?.covers?.[0] ?? null, t: same ? w.t : f.t, label: same ? w.label : f.label, kg: same ? w.kg : null, finish: had?.finish, colour: had?.colour,
    start: f.start ?? (['left', 'right'].includes(had?.start) ? had.start : START.start), max: f.max ?? w.max ?? p.max ?? START.max, lap: !roof || (p.follows && lapFor(s, null) !== null) ? null : p.lap ?? LAP, over: { eave: roof ? f.eave ?? START.eave : null }, fix: p.follows ? p.fix : { ...p.fix, stitch: null } };
}

const plain = (e) => !!TRIMS[e.trim] && Object.keys(e).length === 2 && proposalFor(TRIMS[e.trim].uses[0]) === e.trim;
export const byHand = (w) => ['name', 'outline', 'open', 'sky', 'joints', 'way', 'last', 'ends', 'bearing', 'min', 'step', 'siteHole', 'edges'].some((k) => w[k] !== undefined) || typeof w.start === 'number' || (w.trims || []).some((e) => !plain(e));
export const edgesIn = (covers) => new Set(covers?.size ? edgesNow(covers).runs.flatMap((r) => r.seats) : []);

export function putSheets(tx, id, { on = {}, remove = [], fields = {}, first = {}, trims = false, hadTrims = false, edges = new Set() } = {}) {
  const there = new Set(mine(tx.s, id).map((w) => w.id)), off = remove.filter((k) => there.has(k)), out = { ids: [], trims: 0, gone: off.length, kept: 0, none: [] };
  if (off.length) tx.removeCovers(off);
  if (hadTrims && !trims) for (const w of mine(tx.s, id)) { if (!w.trims) continue; const stay = w.trims.filter((e) => !plain(e)); out.kept += stay.length; if (stay.length < w.trims.length) tx.editCover(w.id, { trims: stay.length ? stay : null }); }
  if (!GROUPS.some((k) => on[k] === true) && !(trims && mine(tx.s, id).length)) return out;
  const b = build(tx.s), made = () => coversMade(tx.s, b), now = made(), gen = tx.s.gens.find((g) => g.id === id), G = groupsOf(tx.s, { ...b, covers: now }, id); out.none = GROUPS.filter((k) => on[k] === true && !G[k].faces.length && !G[k].ids.length);
  for (const k of GROUPS) if (on[k] === true) for (const f of G[k].free) { const own = tx.s.coverShapes || [], c = sheetsLike(f.kind, { first, fields }, own); out.ids.push(tx.addCover({ ...recordOf({ ...f, on: { gen: id, face: f.face } }, unsaid(c, shapeOf(c.shape, own), f.kind)), phase: gen.phase || 1 })); }
  if (!trims) return out;
  const C = out.ids.length ? made() : now, runs = edgesNow(C).runs, shut = (seat) => hadTrims && runs.some((r) => r.seats.includes(seat) && r.seats.some((q) => edges.has(q)));   // one that somebody took away does not come back; an edge that is new gets its trim
  for (const [k, list] of proposeTrims(C, mine(tx.s, id).map((w) => w.id))) {
    const had = tx.s.covers.find((w) => w.id === k).trims || [], more = list.filter((e) => !had.some((q) => q.edge === e.edge) && !shut(k + '/' + e.edge)); if (!more.length) continue; out.trims += more.length; tx.editCover(k, { trims: [...had, ...more] });
  }
  if (!out.ids.length) return out; const E = edgesNow(C), here = edgesIn(C), was = new Set([...edges, ...edgesIn(now)]), old = mine(tx.s, id).filter((w) => !out.ids.includes(w.id));
  for (const w of old) { if (!w.trims || C.get(w.id)?.lost || E.full.has(w.id) || E.over.has(w.id)) continue; const stay = w.trims.filter((e) => !plain(e) || here.has(w.id + '/' + e.edge) || !was.has(w.id + '/' + e.edge)); if (stay.length < w.trims.length) tx.editCover(w.id, { trims: stay.length ? stay : null }); }
  const free = old.filter((w) => !byHand(w)), short = overhangs(now, free.map((w) => w.id));   // one that was short before is left so
  for (const [k, { over }] of overhangs(made(), [...out.ids, ...free.map((w) => w.id)])) { const w = free.find((q) => q.id === k), more = Object.entries(over).filter(([side]) => !w || (w.over?.[side] === undefined && short.get(k)?.over[side] === undefined)); if (more.length) tx.editCover(k, { over: Object.fromEntries(more) }); }
  return out;
}

export function trySheets(state, id, want) {
  const m = new Model(structuredClone(state)); let put; try { m.change('try', (tx) => { put = putSheets(tx, id, want); }); } catch (e) { return { ok: false, error: e.message }; }
  const own = new Set(mine(m.state, id).map((w) => w.id)); return { ok: true, put, state: m.state, made: own.size ? [...coversMade(m.state, build(m.state)).values()].filter((q) => own.has(q.id)) : [] };
}
