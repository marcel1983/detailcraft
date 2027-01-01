/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/cover-build.js — a surface of sheets as made: where it is now, what holds it, every sheet of it, screws and weight. No DOM. Millimetres, kg.
 *
 *   coversMade(state, built, { cache, trims }) → Map id → made      once after build.js; a surface that nothing touched is taken from the cache (a Map that lives as long as the caller wants), so an edit lays only what it changed
 *                                                            with their trims (trim-build.js) and gutters (gutter-build.js); `trims: false` where these are not all the surfaces of the job, for an edge is what it is by what lies beside it
 *   makeCover(state, built, w, face) → made                  one, also of a record that is not in the model yet. face: what facesOf gave, when it is known
 *     made = { id, w, kind, plane, ring, holes, clear, supports, shape, rules, t, given, laid, fix, edges, slope, metre, metres, weight, longest, lost, problems: [{ why, vars, key? }], sky? }
 *       holes    as they are cut: a door goes on through the overhang under it        clear    the same without that: their own sizes
 *       t        how thick: typed, or from the table of its shape; null: not given        given    its screws as they are counted, typed or from its shape (cover-rec.js fixOf)
 *       slope    in per cent; null for a wall        metre   kg of one metre of a sheet, or null: not given, and then weight is null too        metres, weight, longest   as ordered, whole sheets
 *       sky      { n, metres, metre, weight, t, made, colour } of its skylight sheets, metre and weight null: not given; absent when none is laid. metre and metres above are those of the other sheets, weight is of these too when it is known, longest is of all
 *       slab, dir, low, above, levels, skew, along, tilted, treats, depth, bars, loose, out     of a deck: deck-supports.js deckFacts
 *       stops    of a deck under a slab with pour stops: stops.js
 *       lost     'face' when what it stands on has no such surface now: it is shown where it was, as an outline, and no sheets are laid        key   of the sheet it is about
 *     why: those of lay.js, and 'lost', 'shape' (its shape is gone), 'wide' (its cover has to be typed), 'what' (no room for a sheet, or too many: lay.js, MOST_SHEETS), 'slope' (flatter than its makers say), 'lap' (a lap shorter than they say), 'longest' (a sheet longer than its maker makes), 'half' (its cover ends at half a wave, so its sheets do not meet: shapes.js halfWave), 'spacing' (supports farther apart than its supplier says: once, at the worst sheet), 'twice' (another surface, vars.other, has sheets in the same place), and those of a deck: deck-supports.js
 *   placeNow(state, built, w) → { plane, outline, doors? } | null      for `was`: the place it has now, and the doors of its host      wasOf(face, w)
 *   refreshPlaces(tx, genId)       after a form is made again: where its surfaces were is where they are now, so that they stay there when the building goes (cover-rec.js letGo)
 */
import { build } from '../build.js';
import { tagOf } from '../gen-kinds.js';
import { layCover } from './lay.js';
import { countFix } from './fix.js';
import { SHAPES, LAP, shapeOf, shapeWith, kgPerMetre, lapFor, thickOf, spanFor, halfWave } from './shapes.js';
import { placeOf, rulesOf, fixOf, pointAt, holesOf, lightsOf } from './cover-rec.js';
import { within, edgeOf } from './body.js';
import { facesOf, faceOnSteel } from './faces.js';
import { supportsOf } from './supports.js';
import { deckOnSteel } from './deck-steps.js';
import { trimsMade } from './trim-build.js';
import { guttersMade } from './gutter-build.js';
import { slabFace, startOf, jointsFrom, layoutOf } from './deck.js';
import { deckFacts, deckProblems, decksTogether } from './deck-supports.js';
import { stopsMade } from './stops.js';

export { LAP };
export const MOST_SHEETS = 200000;   // of a whole project: far more than any building has, and a file that asks for millions does not hold the page
const SAME = 20;   // mm: sheets this near are in one place; the two skins of an insulated wall are farther apart
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const holeOf = (o) => [[o.u, o.s], [o.u + o.w, o.s], [o.u + o.w, o.s + o.h], [o.u, o.s + o.h]];

/** The surface it stands on, as it is now. null: there is none. undefined: it stands on nothing that moves it. */
function faceOf(state, built, w, known) {
  if (w.on?.gen) { const g = (state.gens || []).find((q) => q.id === w.on.gen); return (g && known(g).find((f) => f.face === w.on.face)) || null; }
  if (w.on?.steel) return (w.kind === 'deck' ? deckOnSteel : faceOnSteel)(built, w.on.steel, (w.was || w).plane);
  if (w.on?.slab && w.kind === 'deck') return slabFace(slabOf(state, w), w);
  return undefined;
}
const slabOf = (state, w) => (w.on?.slab ? (state.rc?.elements || []).find((e) => e.id === w.on.slab) : null) || null;
const SAID = ['name', 'no', 'id', 'phase', 'finish', 'colour', 'was', 'edges', 'trims', 'drains'];   // no sheet lies otherwise for these. Its own ones: the colour of its skylight sheets is in what is made
const textOf = (w) => JSON.stringify(w, function (k, v) { return this === w && SAID.includes(k) ? undefined : v; });

export function makeCover(state, built, w, face, { cache = null, full = false } = {}) {
  if (face === undefined && w.on?.slab) face = faceOf(state, built, w);
  const old = placeOf(w), base = { id: w.id, w, kind: w.kind }, at = face ? { plane: face.plane, outline: w.outline || face.ring } : old; if (!at) return null;
  const lost = face === null ? 'face' : null, own = shapeOf(w.shape, state.coverShapes), shape = shapeWith(own, w.wide), n = cross(at.plane.u, at.plane.s), slope = Math.abs(n[2]) < 0.02 ? null : Math.hypot(n[0], n[1]) / Math.abs(n[2]) * 100;
  const holes = [...(face && !w.outline ? face.holes : (face?.holes || []).filter((h) => inBox(h, at.outline))), ...holesOf(w).map(holeOf)], supports = lost ? [] : supportsOf(built, at.plane, at.outline, { apart: w.kind === 'deck' });
  const deck = w.kind === 'deck', facts = deck ? deckFacts(state, built, w, { plane: at.plane, ring: at.outline, holes: face?.holes || [], clear: holes, supports, shape, el: lost ? null : slabOf(state, w), whole: face?.ring || null }) : null;
  const key = JSON.stringify([textOf(w), at, holes, supports, shape, lost, full, ...(deck ? [facts] : [])]), had = cache?.get(w.id); if (had?.key === key) return { ...had.made, ...base };
  const rules = rulesOf(w, shape, slope), given = fixOf(w, own), clear = holes, open = holes.map((h) => pastEdge(h, at.outline, rules.over)), problems = [], stop = lost ? 'lost' : !own ? 'shape' : !shape.cover ? 'wide' : full ? 'what' : facts?.out === 'all' ? 'deck-off' : null; if (stop) problems.push({ why: stop, vars: {} });
  if (deck && !stop) { const more = jointsFrom(w, edgeOf({ ring: at.outline, rules }), shape); if (more) rules.joints = { ...rules.joints, ...more }; }
  const laid = stop ? { pieces: [], joints: [], problems: [], columns: 0, area: { covered: 0, bought: 0, waste: 0 } } : layCover({ ring: at.outline, holes: open, lights: lightsOf(w), supports, shape, rules: deck ? { ...rules, rims: true } : rules });
  for (const { why, col, row, ...vars } of laid.problems) if (!deck || why !== 'bare') problems.push({ why, vars, ...(col ? { key: row ? col + '.' + row : (laid.pieces.find((p) => p.col === col)?.key ?? '') } : {}) });
  const bare = deck ? laid.problems.filter((p) => p.why === 'bare') : []; if (bare.length && (supports.length || !facts.tilted.length)) problems.push({ why: 'deck-bare', vars: { n: bare.length }, key: bare[0].col + '.' + bare[0].row });   // once, with how many. When what is there is not turned to the slope, that is what is said
  const steel = laid.pieces.filter((p) => !p.sky), lights = laid.pieces.filter((p) => p.sky), run = (l) => l.reduce((q, p) => q + p.order, 0) / 1000;   // what the paper of a steel sheet says is not said of another material
  if (!stop && w.kind !== 'deck') {
    const flat = own.minSlope || own.laps?.[0].from;   // where its table of laps begins, nothing flatter was thought of
    if (w.kind === 'roof' && slope !== null && flat && slope < flat - 0.05) problems.push({ why: 'slope', vars: { is: Math.round(slope * 10) / 10, min: flat } });
    const least = lapFor(own, slope) ?? (own.lap || LAP); if (w.kind === 'roof' && rules.ends === 'lap' && laid.joints.length && rules.lap < least - 0.5) problems.push({ why: 'lap', vars: { is: rules.lap, min: least } });
  }
  if (own?.maxLen) for (const p of steel) if (p.order > own.maxLen + 0.5 && !(p.long && rules.max <= own.maxLen)) problems.push({ why: 'longest', vars: { len: p.order, max: own.maxLen }, key: p.key });   // the surface allows more than its maker makes, or it is ordered in steps that go past it. One that no support cuts short is told as such already
  const half = own && !Object.hasOwn(SHAPES, own.key) ? halfWave(own) : null; if (half) problems.push({ why: 'half', vars: { n: half.n, a: Math.floor(half.n), b: Math.ceil(half.n) } });
  const most = own ? spanFor(own, w) : null, worst = most === null ? null : steel.reduce((a, p) => (p.gap > (a?.gap ?? 0) ? p : a), null); if (worst && worst.gap > most + 1) problems.push({ why: 'spacing', vars: { is: Math.round(worst.gap), max: most }, key: worst.key });   // only what its supplier says is compared: no strength
  const metre = own ? kgPerMetre(shape, w) : null, metres = run(steel), sky = lights.length ? { n: lights.length, metres: run(lights), metre: w.sky?.kg ?? null, weight: w.sky?.kg === undefined ? null : run(lights) * w.sky.kg, t: w.sky?.t ?? null, made: w.sky?.made || '', colour: w.sky?.colour || '' } : null, fix = laid.pieces.length ? countFix({ laid, supports, shape, fix: given, ends: rules.ends, lap: rules.lap, deck: deck ? { ...w.deck, pattern: layoutOf(w, shape), from: startOf(w, edgeOf({ ring: at.outline, rules })) } : null }) : null;
  const made = { ...base, plane: at.plane, ring: at.outline, holes: open, clear, supports, shape, rules, t: w.t ?? thickOf(own, w), given: given || null, laid, fix, edges: face && !w.outline ? face.edges : null, slope: slope === null ? null : Math.round(slope * 100) / 100, metre, metres, weight: metre === null ? null : metres * metre + (sky?.weight ?? 0), longest: laid.pieces.reduce((m, p) => Math.max(m, p.order), 0), lost, problems, ...(sky ? { sky } : {}), ...facts };
  if (deck && !stop) problems.push(...deckProblems(made));
  cache?.set(w.id, { key, made }); return made;
}
/** An opening that reaches the edge of the surface goes on through the overhang: no strip of sheet is left under a door. */
function pastEdge(h, ring, over = {}) {
  const [a, b, c, d] = [0, 1].flatMap((k) => { const v = ring.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }), up = (v) => Math.max(0, v || 0); if (![over.left, over.right, over.eave, over.ridge].some((v) => v > 0)) return h;
  return h.map(([u, s]) => [Math.abs(u - a) < 1 ? u - up(over.left) : Math.abs(u - b) < 1 ? u + up(over.right) : u, Math.abs(s - c) < 1 ? s - up(over.eave) : Math.abs(s - d) < 1 ? s + up(over.ridge) : s]);
}
const inBox = (h, ring) => { const b = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }; return [0, 1].every((k) => { const p = b(h, k), q = b(ring, k); return p[1] > q[0] && p[0] < q[1]; }); };

export function coversMade(state, built, { cache = null, trims = true } = {}) {
  const out = new Map(), faces = new Map(), known = (g) => { if (!faces.has(g.id)) faces.set(g.id, facesOf(state, g, built)); return faces.get(g.id); }; let n = 0;
  for (const w of state.covers || []) { const m = makeCover(state, built, w, faceOf(state, built, w, known), { cache, full: n >= MOST_SHEETS }); if (m) { out.set(w.id, m); n += m.laid.pieces.length; } }
  if (cache) for (const id of cache.keys()) if (!out.has(id)) cache.delete(id);
  for (const [id, m] of decksTogether(out, state)) out.set(id, m);
  stopsMade(out, state, built);   // the pour stops of the decks under a slab
  return trims ? guttersMade(trimsMade(sayTwice(out), state), state, built) : sayTwice(out);
}
/** Two surfaces in one place, as when two people each cover it: their sheets would be bought twice. It is said of the later one. */
function sayTwice(out) {
  const L = [...out.values()].filter((m) => m.laid.pieces.length).map((m) => ({ m, n: cross(m.plane.u, m.plane.s), box: [0, 1, 2].map((i) => { const v = edgeOf(m).map((p) => pointAt(m.plane, p)[i]); return [Math.min(...v), Math.max(...v)]; }) })), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const on = (a, b) => a.laid.pieces.find((p) => { const q = pointAt(a.plane, [(p.u0 + p.u1) / 2, (p.s0 + p.s1) / 2]).map((v, i) => v - b.plane.o[i]), u = dot(q, b.plane.u), s = dot(q, b.plane.s); return within(b.ring, u, s) && !b.holes.some((h) => within(h, u, s)); });
  for (let j = 1; j < L.length; j++) for (let i = 0; i < j; i++) {
    const a = L[i], b = L[j]; if (a.box.some((q, k) => q[1] < b.box[k][0] || q[0] > b.box[k][1]) || Math.abs(dot(a.n, b.n)) < 0.999 || (a.m.kind === 'deck') !== (b.m.kind === 'deck')) continue;
    if (Math.abs(dot(b.m.plane.o.map((v, k) => v - a.m.plane.o[k]), a.n)) > SAME) continue; const p = on(b.m, a.m); if (!p && !on(a.m, b.m)) continue;
    b.m = { ...b.m, problems: [...b.m.problems, { why: 'twice', vars: { other: a.m.id }, ...(p ? { key: p.key } : {}) }] }; out.set(b.m.id, b.m); break;
  }
  return out;
}

export function placeNow(state, built, w) { const f = faceOf(state, built, w, (g) => facesOf(state, g, built)); return f ? wasOf(f, w) : w.was || placeOf(w); }
export const wasOf = (f, w = {}) => ({ plane: f.plane, outline: w.outline || f.ring, ...(f.holes.length ? { doors: f.holes.map((P) => { const [u0, u1, s0, s1] = [0, 1].flatMap((k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }); return [u0, s0, u1 - u0, s1 - s0]; }) } : {}) });

export function refreshPlaces(tx, genId) {
  const st = tx.s, mine = (st.covers || []).filter((w) => w.on?.gen === genId), gen = (st.gens || []).find((g) => g.id === genId); if (!mine.length || !gen) return;
  const members = st.members.filter((m) => !m.attach && m.type === 'beam' && tagOf(m.gen)[0] === genId), faces = facesOf(st, gen, build({ ...st, members, connections: [], footings: [], stairs: [], bolts: [], plant: [], welds: [] }));
  const map = new Map(); for (const w of mine) { const f = faces.find((q) => q.face === w.on.face); if (f) { const { id, phase, ...rest } = w; map.set(id, { ...rest, was: wasOf(f, w) }); } }
  if (map.size) tx.putCovers(map);
}
