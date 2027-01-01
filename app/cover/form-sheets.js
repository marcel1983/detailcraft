/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; form-sheets-ui.js words them */
/**
 * cover/form-sheets.js — the sheets, trims and gutters of a building that is made by a form, asked in that form (gen-ui.js). No DOM. Millimetres.
 *
 * The form keeps nothing of it: a surface says itself what it stands on (cover-rec.js `on`), and only what is there counts. A surface that is there follows its building by itself and is not changed, but for its edges where new
 * sheets come beside it, when trims are asked for: a trim as the form proposes it goes when that edge is no more (the end of a wall that is a corner now), the trim of the new edge comes, and one that nobody changed by hand
 * goes on to reach it, on a side whose overhang nobody gave. So two goes make what one makes.
 * Gutters go the same way, after the trims: one for each eave and each level valley (gutter-build.js proposeDrains), as an edge and a form and nothing else. The sheets of a valley then end over its gutter, and go back to the overhang of the others when it goes.
 *
 *   GROUPS = ['roof', 'side', 'end']      the slopes · the walls along the building · its end walls
 *   groupsOf(state, built, genId) → { roof | side | end: { faces, free, ids, on: 'all' | 'some' | 'none' }, trims, drains, gutter, first: { roof?, wall? } }      built: with its `covers`
 *        faces    those it has now (faces.js)        free    those without sheets: a surface somebody put there another way covers one too        ids    the surfaces that stand on this form there, also of a face that is gone
 *        drains    has one of them a gutter?        gutter    the form of the first one at an eave        trims    has one of them a trim?        first    the first surface of a kind: new ones are made like it
 *   sheetsLike(kind, { first, fields }, own) → what a new surface is made of: what was typed in the form, else as the first one, else what the sheet tool begins with
 *        a surface that somebody changed by hand is left as it is: no trim of it comes or goes for new sheets, and an edge that it shares with another gets its trim on the other. left names those that this leaves open
 *   edgesIn(covers) → Set of 'l1/ridge'      the edges there are; of those no trim is proposed again
 *   cutsIn(covers) → Set of ids      the surfaces whose sheets end over a valley gutter as the form makes it: that overhang is not one that a person gave
 *   putSheets(tx, genId, want) → { ids, trims, gone, kept, none, left, gutters, wet, dry }      in the edit that makes the building, after its steel and its footings. Without anything to do it touches nothing
 *        want   { on: { roof, side, end }: true puts sheets on every free face, else none is put; remove: [ids]; fields; first; trims, hadTrims; edges; gutters, hadGutters; gutter: the form of new ones; turn: also of those there; cuts }
 *        ids    the new ones        trims    how many edges got one        gone    how many surfaces went        kept    how many trims stayed, though they were to go, because somebody gave them a size of their own        none    the groups that were asked for and have nothing to hold sheets        left    [ids] changed by hand, with an edge that has no trim or one it does not reach, or that would get a gutter
 *        gutters    how many edges got a gutter        wet    how many gutters stayed, as `kept`        dry    gutters were asked for, and there is no edge for one
 *   trySheets(state, genId, want) → { ok, made: [all its surfaces], put } | { ok: false, error }      the same on a copy
 *   byHand(w, { all, own, alone, cuts }) → did somebody change it after it was made? all: the surfaces of the project, own: its shapes
 *        What the form never gives says so at once: a name, openings, joints … and a colour, a finish or screws that are not those of the shape. alone: these last count only when the one beside it in its group (the other slope, the other side wall) has not
 *        the same. That is for the trims: a building painted in one colour still gets them; before a surface is removed each counts. What the form does give, a thickness, the longest sheet, a shape, an overhang …, says so when it is not what the form begins
 *        with, the one beside it has another, and no surface of the building has the same. So two that were changed alike, or the only one of its group, it cannot tell
 */
import { Model } from '../model.js';
import { build } from '../build.js';
import { coversMade } from './cover-build.js';
import { facesOf } from './faces.js';
import { recordOf, taken, unsaid } from './place.js';
import { proposeTrims, overhangs, edgesNow } from './trim-build.js';
import { TRIMS, proposalFor } from './trims.js';
import { FORMS, plainDrain } from './drains.js';
import { guttersNow, proposeDrains, sheetsBack, levelValley } from './gutter-build.js';
import { shapeOf, proposed, lapFor, LAP } from './shapes.js';

export const GROUPS = Object.freeze(['roof', 'side', 'end']), START = Object.freeze({ shape: 'R101', start: 'left', max: 12000, eave: 50 });
const groupOf = (face) => (face[0] === 'S' ? 'roof' : 'LR'.includes(face) ? 'side' : 'end'), mine = (s, id) => (s.covers || []).filter((w) => w.on?.gen === id), given = (v) => v !== undefined && v !== null && v !== '' && !Number.isNaN(v);

export function groupsOf(state, built, id) {
  const gen = (state.gens || []).find((g) => g.id === id), all = gen ? facesOf(state, gen, built) : [], own = mine(state, id), made = [...(built?.covers?.values() || [])], out = {};
  for (const k of GROUPS) {
    const faces = all.filter((f) => groupOf(f.face) === k), ids = own.filter((w) => groupOf(w.on.face) === k).map((w) => w.id), free = faces.filter((f) => !own.some((w) => w.on.face === f.face) && !taken(f, made));
    out[k] = { faces, free, ids, on: free.length ? (free.length < faces.length ? 'some' : 'none') : faces.length || ids.length ? 'all' : 'none' };
  }
  const first = {}; for (const w of own) first[w.kind] ||= w; return { ...out, trims: own.some((w) => (w.trims || []).some((e) => e.trim !== 'none')), drains: own.some((w) => (w.drains || []).some(isWet)), gutter: own.flatMap((w) => w.drains || []).find((e) => e.edge === 'eave' && isWet(e))?.form || null, first };
}

export function sheetsLike(kind, { first = {}, fields: f = {} } = {}, own = []) {
  const found = first[kind] || first.roof || first.wall, had = found && shapeOf(found.shape, own) ? found : null, key = f.shape ?? had?.shape ?? START.shape, s = shapeOf(key, own), p = proposed(s), w = had && had.shape === key ? had : {}, same = !('t' in f || 'label' in f), roof = kind === 'roof';
  return { shape: key, wide: s?.cover ? null : 'wide' in f ? f.wide : w.wide ?? s?.covers?.[0] ?? null, t: same ? w.t : f.t, label: same ? w.label : f.label, kg: same ? w.kg : null, finish: had?.finish, colour: had?.colour,
    start: f.start ?? (['left', 'right'].includes(had?.start) ? had.start : START.start), max: f.max ?? w.max ?? p.max ?? START.max, lap: !roof || (p.follows && lapFor(s, null) !== null) ? null : p.lap ?? LAP, over: { eave: roof ? f.eave ?? START.eave : null }, fix: p.follows ? p.fix : { ...p.fix, stitch: null } };
}

const isWet = (e) => FORMS.includes(e.form), plain = (e) => !!TRIMS[e.trim] && Object.keys(e).length === 2 && proposalFor(TRIMS[e.trim].uses[0]) === e.trim;
const text = (v) => JSON.stringify(v && typeof v === 'object' ? Object.entries(v).filter(([, q]) => given(q)).sort(([a], [b]) => (a < b ? -1 : 1)) : given(v) ? v : null), NONE = text({}), SIDES = ['left', 'right', 'ridge'];
const fixFor = (w, own) => { const s = shapeOf(w.shape, own); if (!s) return null; const p = proposed(s); return text(unsaid({ fix: p.follows ? p.fix : { ...p.fix, stitch: null } }, s, w.kind).fix); };   // the screws that the form writes
export function byHand(w, { all = [], own = [], alone = false, cuts = null } = {}) {
  if (['name', 'outline', 'open', 'sky', 'joints', 'way', 'last', 'ends', 'bearing', 'min', 'step', 'siteHole', 'edges'].some((k) => w[k] !== undefined) || typeof w.start === 'number' || (w.trims || []).some((e) => !plain(e)) || (w.drains || []).some((e) => !plainDrain(e))) return true;
  const rest = w.on?.gen ? all.filter((q) => q.id !== w.id && q.on?.gen === w.on.gen) : [], pair = rest.filter((q) => groupOf(q.on.face) === groupOf(w.on.face)), near = pair.length ? pair : rest, fix = fixFor(w, own), shared = (k) => alone && near.length > 0 && near.every((q) => text(q[k]) === text(w[k]));
  if (['colour', 'finish'].some((k) => given(w[k]) && !shared(k)) || (fix !== null && ![fix, NONE].includes(text(w.fix || {})) && !shared('fix'))) return true;
  if (!pair.length) return false; const s = shapeOf(w.shape, own), p = s ? proposed(s) : {}, first = { shape: [START.shape], start: [START.start], max: [START.max, p.max], lap: [LAP, p.lap], wide: [s?.covers?.[0]] }, odd = (v, of, start = []) => given(v) && !start.includes(v) && !rest.some((q) => of(q).includes(v));
  return ['shape', 't', 'label', 'kg', 'wide', 'max', 'lap', 'start'].some((k) => odd(w[k], (q) => [q[k]], first[k])) || (!cuts?.has(w.id) && odd(w.over?.eave, (q) => [q.over?.eave], [START.eave])) || SIDES.some((k) => odd(w.over?.[k], (q) => SIDES.map((j) => q.over?.[j])));
}
export function cutsIn(covers) {
  const out = new Set(); if (![...(covers?.values() || [])].some((m) => m.w.drains?.some((e) => e.edge === 'valley' && plainDrain(e)))) return out; const { runs, by } = guttersNow(covers);
  for (const r of runs) if (r.edge === 'valley' && r.on && plainDrain(by.get(r.id + '/valley'))) { const back = sheetsBack(covers, r.id); for (const e of r.ends) if (e.side === 'eave' && !back.has(e.id) && (covers.get(e.id).w.over?.eave ?? 0) < 0) out.add(e.id); } return out;
}
export const edgesIn = (covers) => new Set(covers?.size ? edgesNow(covers).runs.flatMap((r) => r.seats) : []);

export function putSheets(tx, id, want = {}) {
  const cuts = want.cuts || (mine(tx.s, id).some((w) => w.drains?.length) ? cutsIn(coversMade(tx.s, build(tx.s))) : new Set()), out = lay(tx, id, { ...want, cuts }); if (want.gutters || want.hadGutters || cuts.size) drain(tx, id, { ...want, cuts }, out); return out;
}
/** The gutters, once the sheets and trims are there. */
function drain(tx, id, { gutters = false, hadGutters = false, gutter = null, turn = false, edges = new Set(), cuts, remove = [] }, out) {
  const own = () => mine(tx.s, id); if (!own().length) { out.dry = gutters; return; } const b = build(tx.s), made = () => coversMade(tx.s, b), { hand } = out, left = new Set(out.left), put = (w, l) => tx.editCover(w.id, { drains: l.length ? l : null }), ends = (k, v) => tx.editCover(k, { over: { eave: v } });
  let E = guttersNow(made()); for (const w of own()) {
    if (!w.drains) continue; const stay = w.drains.filter((e) => !plainDrain(e) || (gutters && (E.seats.has(w.id + '/' + e.edge) || !edges.has(w.id + '/' + e.edge)))); if (!gutters) out.wet += stay.filter(isWet).length; if (stay.length < w.drains.length) { if (gutters && hand.has(w.id)) left.add(w.id); else put(w, stay); }
  }
  if (gutters) {
    if (gutter && turn) for (const w of own()) { const l = (w.drains || []).map((e) => (e.edge === 'eave' && plainDrain(e) ? { ...e, form: gutter } : e)); if (text(l) === text(w.drains || [])) continue; if (hand.has(w.id)) left.add(w.id); else put(w, l); }
    const C = made(), form = gutter || 'box', ids = own().map((w) => w.id), at = new Set(ids), runs = guttersNow(C).runs, shut = (seat) => hadGutters && runs.some((r) => r.seats.includes(seat) && r.seats.some((q) => edges.has(q))), fresh = (k, l) => { const had = tx.s.covers.find((w) => w.id === k).drains || []; return [had, l.filter((e) => !had.some((q) => q.edge === e.edge) && !shut(k + '/' + e.edge))]; };
    out.dry = !runs.some((r) => (r.use === 'eave' || (r.use === 'valley' && levelValley(r))) && r.seats.some((k) => at.has(k.split('/')[0])));
    for (const [k, l] of proposeDrains(C, ids.filter((x) => !hand.has(x)), form)) { const [had, more] = fresh(k, l); if (more.length) { out.gutters += more.length; tx.editCover(k, { drains: [...had, ...more] }); } }
    const D = made(); if (hand.size) for (const [k, l] of proposeDrains(D, ids.filter((x) => hand.has(x)), form)) if (fresh(k, l)[1].length) left.add(k);
    for (const w of own()) if (w.drains?.some((e) => e.edge === 'valley' && plainDrain(e))) for (const [k, { over }] of sheetsBack(D, w.id)) if (at.has(k) && over.eave !== undefined) { if (hand.has(k)) left.add(k); else ends(k, over.eave); }
  }
  // where no valley gutter is any more, the sheets go on as those of the other eaves do
  E = guttersNow(made()); const wet = new Set(E.runs.filter((r) => r.edge === 'valley' && r.on).flatMap((r) => r.ends.map((e) => e.id))), back = own().find((w) => w.kind === 'roof' && !cuts.has(w.id) && !wet.has(w.id))?.over?.eave ?? START.eave; for (const w of own()) if (cuts.has(w.id) && !wet.has(w.id)) ends(w.id, back);
  out.left = own().map((w) => w.id).filter((k) => left.has(k));
}
function lay(tx, id, { on = {}, remove = [], fields = {}, first = {}, trims = false, hadTrims = false, edges = new Set(), cuts = null } = {}) {
  const there = new Set(mine(tx.s, id).map((w) => w.id)), off = remove.filter((k) => there.has(k)), out = { ids: [], trims: 0, gone: off.length, kept: 0, none: [], left: [], gutters: 0, wet: 0, dry: false }, all = tx.s.covers || [], hand = new Set(mine(tx.s, id).filter((w) => !off.includes(w.id) && byHand(w, { all, own: tx.s.coverShapes || [], alone: true, cuts })).map((w) => w.id)); Object.defineProperty(out, 'hand', { value: hand });   // for the gutters
  if (off.length) tx.removeCovers(off);
  if (hadTrims && !trims) for (const w of mine(tx.s, id)) { if (!w.trims) continue; const stay = w.trims.filter((e) => !plain(e)); out.kept += stay.length; if (stay.length < w.trims.length) tx.editCover(w.id, { trims: stay.length ? stay : null }); }
  if (!GROUPS.some((k) => on[k] === true) && !(trims && mine(tx.s, id).length)) return out;
  const b = build(tx.s), made = () => coversMade(tx.s, b), now = made(), gen = tx.s.gens.find((g) => g.id === id), G = groupsOf(tx.s, { ...b, covers: now }, id); out.none = GROUPS.filter((k) => on[k] === true && !G[k].faces.length && !G[k].ids.length);
  for (const k of GROUPS) if (on[k] === true) for (const f of G[k].free) { const own = tx.s.coverShapes || [], c = sheetsLike(f.kind, { first, fields }, own); out.ids.push(tx.addCover({ ...recordOf({ ...f, on: { gen: id, face: f.face } }, unsaid(c, shapeOf(c.shape, own), f.kind)), phase: gen.phase || 1 })); }
  if (!trims) return out;
  const C = out.ids.length ? made() : now, runs = edgesNow(C).runs, shut = (seat) => hadTrims && runs.some((r) => r.seats.includes(seat) && r.seats.some((q) => edges.has(q)));   // one that somebody took away does not come back; an edge that is new gets its trim
  const fresh = (k, list) => { const had = tx.s.covers.find((w) => w.id === k).trims || []; return [had, list.filter((e) => !had.some((q) => q.edge === e.edge) && !shut(k + '/' + e.edge))]; };
  for (const [k, list] of proposeTrims(C, mine(tx.s, id).map((w) => w.id).filter((k) => !hand.has(k)))) {
    const [had, more] = fresh(k, list); if (!more.length) continue; out.trims += more.length; tx.editCover(k, { trims: [...had, ...more] });
  }
  const open = new Set(), tell = () => { if (hand.size) { for (const [k, list] of proposeTrims(made(), [...hand])) if (fresh(k, list)[1].length) open.add(k); out.left = [...hand].filter((k) => open.has(k)); } return out; };
  if (!out.ids.length) return tell(); const E = edgesNow(C), here = edgesIn(C), was = new Set([...edges, ...edgesIn(now)]), old = mine(tx.s, id).filter((w) => !out.ids.includes(w.id));
  for (const w of old) { if (!w.trims || C.get(w.id)?.lost || E.full.has(w.id) || E.over.has(w.id)) continue; const stay = w.trims.filter((e) => !plain(e) || here.has(w.id + '/' + e.edge) || !was.has(w.id + '/' + e.edge)); if (stay.length === w.trims.length) continue; if (hand.has(w.id)) open.add(w.id); else tx.editCover(w.id, { trims: stay.length ? stay : null }); }
  const free = old.filter((w) => !hand.has(w.id)), short = overhangs(now, old.map((w) => w.id));   // one that was short before is left so
  const last = made(), lacks = (w, k, over) => Object.entries(over).filter(([side]) => !w || (w.over?.[side] === undefined && short.get(k)?.over[side] === undefined)); for (const [k, { over }] of overhangs(last, [...hand])) if (lacks(old.find((q) => q.id === k), k, over).length) open.add(k);
  for (const [k, { over }] of overhangs(last, [...out.ids, ...free.map((w) => w.id)])) { const more = lacks(free.find((q) => q.id === k), k, over); if (more.length) tx.editCover(k, { over: Object.fromEntries(more) }); }
  return tell();
}

export function trySheets(state, id, want) {
  const m = new Model(structuredClone(state)); let put; try { m.change('try', (tx) => { put = putSheets(tx, id, want); }); } catch (e) { return { ok: false, error: e.message }; }
  const own = new Set(mine(m.state, id).map((w) => w.id)); return { ok: true, put, state: m.state, made: own.size ? [...coversMade(m.state, build(m.state)).values()].filter((q) => own.has(q.id)) : [] };
}
