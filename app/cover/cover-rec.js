/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; cover-words.js words them */
/**
 * cover/cover-rec.js — the record of a surface of sheets: a roof slope, a wall or a deck. One record per surface; the sheets are worked out from it (lay.js) and are never kept. Pure: no DOM. Millimetres.
 *
 *   state.covers = [{ id 'l<n>', phase, no, kind, … }] and state.coverShapes = [{ id 'l<n>', … }] (shapes.js checkShape). Each is absent when it is empty; file version 66 only when one is there.
 *
 *     no        its number: what it is called by without a `name`                      kind     'roof' | 'wall' | 'deck'
 *     on        what it stands on: { gen, face } a slope or a wall of a building made by a form · { slab } a concrete slab · { steel: [ids] } members that were picked. Absent: it stays where it was drawn
 *     plane     { o, u, s }     u runs across the sheets, s along their ribs, uphill; u × s looks out. outline [[u, s], …]
 *               Both are needed without a host. With one, `outline` is there only when a person changed it, and `was: { plane, outline, doors?: [[u, s, w, h], …], treats? }` (treats: of a deck, { treat, note } of each of the doors) is the place it had when a person last changed the record or its form was made again (cover-build.js refreshPlaces), with the doors of its host
 *     shape     a key of shapes.js or the id of one of state.coverShapes               wide     the cover of one sheet, for a shape whose makers do not agree
 *     t, label, kg, finish, colour      thickness · the gauge as a NAME · weight of one metre of a sheet, typed. None is worked out from another here
 *     start 'left' | 'right' | 'middle' | u, way 1 | -1, last 'cut' | 'lap', ends 'lap' | 'butt', lap, bearing, max, min, step, siteHole, over { eave, ridge, left, right }, joints { column: [s] }      rules of lay.js
 *     open      [{ kind: 'door' | 'window' | 'hole' | 'skylight', u, s, w, h, treat?, note? }]   note: of a deck
 *                   u, s: its corner nearest to the origin
 *               a 'skylight' is no hole but a sheet of another material: one piece of a run, between the two supports nearest to s and s + h (lay.js lights). On a deck there is none, and it is a hole
 *     sky       { made, t, kg, colour }     its material in words, its thickness, the weight of one metre of a sheet and its colour: one for all the skylight sheets of a surface. What nobody typed is not given; nothing is taken from the steel sheets
 *     fix       { ends, field, edge, strip, stitch, screw, stitchScrew }     fix.js        edges   [{ edge, trim }]     edge: 'eave' | 'ridge' | 'left' | 'right' | 'base' | 'c<n>', the n-th line of the outline
 *     trims     [{ edge, trim, … }]     the ridge caps, drips, rakes, corners … of its edges: trims.js. File version 69
 *     drains    [{ edge, form, … }]     the gutters of a roof with their downspouts: drains.js. File version 72
 *     deck      { support, pattern, side, sideEvery, stops: the pour stops of its edges (stop-rec.js, file version 74), dir, low, places, cuts, treats }     a deck, file version 73; the last five are those of deck.js. On a slab its place is that of the slab at every build (deck.js slabFace), its sheets are butted, and `was` follows with every edit
 *
 *   checkCover(raw) → { ok, w } | { why, vars }     untrusted; w has no id and no phase      cleanCover(raw) → w | null      patchCover(w, patch, own) → as checkCover; null takes a field away; over, fix, sky and deck field by field. A wrong gutter in a patch is refused ('drain', vars of checkDrain and `is`: its why), and so is what is typed for a deck and cannot be (deck.js badDeck); one in a file is left out
 *   placeOf(w) → { plane, outline } | null    where it is, or was last       pointAt(plane, [u, s])      cornersOf(w)    linesOf(w)    middleOf(w)
 *   moveCover(w, p, mirror) → w with its place through p(point). A mirror image looks out on the image of the same side, so what was on the left is on the right      movedDeck(w, before, after, p, mirror) → a deck on its slab, with the slab before and after it was moved
 *   hostOf(state, w) → is what it stands on there?        settleCovers(state) → did it change anything: called by Model.change for every edit, so it is in the same undo step
 *        a form that let go of its steel: the surface stands on the purlins it was on · nothing left of its host: it stays where it was, by points
 *   rulesOf(w, shape, slope) → rules for lay.js: what the surface says itself, else what its shape says (shapes.js), at this slope in per cent (null: a wall)      fixOf(w, shape) → its screws, the same way
 *   holesOf(w) → the openings of its own that are holes: the last ones of `holes` and `clear` of what is made of it, in this order      lightsOf(w) → its skylight sheets as lay.js takes them, n: which of `open`, from 1
 *   kindAt(s, foot) → 'door' | 'window': what an opening of the building is, by where it begins above the foot of its wall
 *        usesCovers(state)      usesSkylights(state)      shapesUsed(covers, own) → those of state.coverShapes that they are made of
 */
import { SHAPES, LAP, lineText, proposed, lapFor, isBare } from './shapes.js';
import { checkTrims, mirrorEdge } from './trims.js';
import { checkDrains, badDrain, mirrorDrain } from './drains.js';
import { DECK, checkDeck, badDeck, seatDeck, slabFace, wasUnder } from './deck.js';
import { cleanStop, livingIds } from './stop-rec.js';
import { numberedGeneric, numberOf } from '../gwall.js';   // the same way of giving the next number

export const LIMITS = Object.freeze({ covers: 1000, outline: 200, steel: 2000, open: 200, edges: 300, columns: 5000, joints: 50, name: 40, far: 1e7, side: 100 });
export const KINDS = Object.freeze(['roof', 'wall', 'deck']), COVER_OPENS = Object.freeze(['door', 'window', 'hole', 'skylight']);
/** What a number may be: [least, most]. */
export const RANGE = Object.freeze({ t: [0.1, 10], wide: [50, 3000], kg: [0.01, 200], lap: [0, 2000], bearing: [0, 1000], max: [100, 40000], min: [0, 10000], step: [0.1, 1000], siteHole: [0, 2000], over: [-5000, 20000], strip: [0, 20000], stitch: [10, 5000], count: [0, 60], sideEvery: [10, 5000], stop: [-5000, 5000], lip: [0, 150], leg: [10, 1000], stopStock: [300, 12000], weldSize: [1, 25], weldLen: [5, 1000], weldEvery: [25, 5000], size: [20, 200000] });
const SIDES = ['eave', 'ridge', 'left', 'right'], FAR = LIMITS.far, no = (why, vars = {}) => ({ why, vars }), isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const given = (v) => v !== undefined && v !== null && v !== '', isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), idOk = (v, letters) => typeof v === 'string' && new RegExp('^[' + letters + ']\\d{1,16}$').test(v);

// ---------------------------------------------------------------- checks

const triple = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => isNum(v) && Math.abs(v) <= FAR);
function checkPlane(x) {
  if (!isObj(x) || !triple(x.o) || !triple(x.u) || !triple(x.s)) return null;
  const lu = Math.hypot(...x.u), ls = Math.hypot(...x.s); if (lu < 1e-6 || ls < 1e-6) return null;
  let u = x.u, s = x.s;
  if (Math.abs(lu - 1) > 1e-8 || Math.abs(ls - 1) > 1e-8 || Math.abs(dot(u, s)) > 1e-8) {   // one that is right already is left as it is, so that reading it again changes nothing
    u = u.map((v) => v / lu); s = s.map((v) => v / ls); const k = dot(u, s); if (Math.abs(k) > 0.01) return null;
    s = s.map((v, i) => v - k * u[i]); const l = Math.hypot(...s); s = s.map((v) => v / l);
  }
  return { o: x.o.map(r6), u: u.map(r9), s: s.map(r9) };
}
/** Do two sides of the ring meet anywhere but at the corner they share? */
function crosses(P) {
  const n = P.length, turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), on = (a, b, p) => Math.min(a[0], b[0]) - 1e-6 <= p[0] && p[0] <= Math.max(a[0], b[0]) + 1e-6 && Math.min(a[1], b[1]) - 1e-6 <= p[1] && p[1] <= Math.max(a[1], b[1]) + 1e-6;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n], p = turn(a, b, c), q = turn(a, b, d), r = turn(c, d, a), s = turn(c, d, b);
    if (j === i + 1 || (i === 0 && j === n - 1)) { const [x, y, z] = j === i + 1 ? [a, b, d] : [c, d, b]; if (Math.abs(turn(x, y, z)) < 1e-6 && (x[0] - y[0]) * (z[0] - y[0]) + (x[1] - y[1]) * (z[1] - y[1]) > 0) return true; continue; }   // it turns back over itself
    if (((p > 0) !== (q > 0) && (r > 0) !== (s > 0) && p && q && r && s) || (Math.abs(p) < 1e-6 && on(a, b, c)) || (Math.abs(q) < 1e-6 && on(a, b, d)) || (Math.abs(r) < 1e-6 && on(c, d, a)) || (Math.abs(s) < 1e-6 && on(c, d, b))) return true;
  }
  return false;
}
/** → { P } or why not. A point twice in a row is one point. */
function checkOutline(x) {
  if (!Array.isArray(x) || x.length < 3) return no('outline');
  if (x.length > LIMITS.outline) return no('points', { n: LIMITS.outline });
  if (!x.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => isNum(v) && Math.abs(v) <= FAR))) return no('outline');
  const P = x.map((p) => p.map(r3)).filter((p, i, l) => { const q = l[(i + l.length - 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) >= 0.5; });
  const wide = (k) => Math.max(...P.map((p) => p[k])) - Math.min(...P.map((p) => p[k]));
  if (P.length < 3 || wide(0) < LIMITS.side || wide(1) < LIMITS.side) return no('small', { min: LIMITS.side });
  return crosses(P) ? no('cross') : { P };
}
function checkOn(x) {
  if (!isObj(x)) return null;
  if (idOk(x.gen, 'z')) return typeof x.face === 'string' && /^[A-Z]\d{0,3}$/.test(x.face) ? { gen: x.gen, face: x.face } : null;
  if (idOk(x.slab, 'a-z')) return { slab: x.slab };
  if (!Array.isArray(x.steel)) return null;
  const steel = [...new Set(x.steel.slice(0, LIMITS.steel).filter((id) => idOk(id, 'm')))]; return steel.length ? { steel } : null;
}
export const shapeOk = (v) => typeof v === 'string' && (Object.hasOwn(SHAPES, v) || idOk(v, 'l'));

export function checkCover(x) {
  if (!isObj(x) || !KINDS.includes(x.kind)) return no('what');
  if (!shapeOk(x.shape)) return no('shape');
  let bad = null; const num = (o, k, range = k, field = k) => { if (!given(o[k])) return {}; const [min, max] = RANGE[range]; if (!isNum(o[k]) || o[k] < min || o[k] > max) { bad ||= no('range', { field, min, max }); return {}; } return { [k]: r3(o[k]) }; };
  const one = (o, k, list) => (list.includes(o[k]) ? { [k]: o[k] } : {}), text = (o, k, most) => { const v = lineText(o[k], most); return v ? { [k]: v } : {}; }, full = (k, o) => (Object.keys(o).length ? { [k]: o } : {});
  const name = lineText(x.name, LIMITS.name), on = given(x.on) ? checkOn(x.on) : null; if (given(x.on) && !on) return no('host');
  const own = !on || !!on.steel, plane = own && given(x.plane) ? checkPlane(x.plane) : null; if (own && given(x.plane) && !plane) return no('plane');
  let outline = null, was = null;
  if (given(x.outline)) { const r = checkOutline(x.outline); if (r.why) return r; outline = r.P; }
  if (on && given(x.was)) { const p = checkPlane(x.was?.plane), r = checkOutline(x.was?.outline); if (!p || r.why) return no('plane'); const doors = (Array.isArray(x.was.doors) ? x.was.doors.slice(0, LIMITS.open) : []).filter((d) => Array.isArray(d) && d.length === 4 && d.every((v) => isNum(v) && Math.abs(v) <= FAR) && d[2] >= RANGE.size[0] && d[3] >= RANGE.size[0] && d[2] <= RANGE.size[1] && d[3] <= RANGE.size[1]).map((d) => d.map(r3)), said = x.kind === 'deck' && on.slab && doors.length && Array.isArray(x.was.treats) && x.was.treats.length === doors.length && x.was.doors.length === doors.length ? x.was.treats.map((q) => ({ treat: lineText(q?.treat, 60) || '', note: lineText(q?.note, 60) || '' })) : []; was = { plane: p, outline: r.P, ...(doors.length ? { doors } : {}), ...(said.some((q) => q.treat || q.note) ? { treats: said } : {}) }; }
  if (!on && !(plane && outline)) return no('place');
  const start = isNum(x.start) ? (Math.abs(x.start) <= FAR ? { start: r3(x.start) } : {}) : one(x, 'start', ['left', 'right', 'middle']);
  const over = isObj(x.over) ? Object.assign({}, ...SIDES.map((k) => num(x.over, k, 'over'))) : {}, joints = {};
  if (isObj(x.joints)) for (const k of Object.keys(x.joints).slice(0, LIMITS.columns)) { if (!/^[1-9]\d{0,3}$/.test(k) || !Array.isArray(x.joints[k])) continue; const l = [...new Set(x.joints[k].slice(0, LIMITS.joints).filter((v) => isNum(v) && Math.abs(v) <= FAR).map(r3))].sort((a, b) => a - b); if (l.length) joints[k] = l; }
  const open = [];
  if (given(x.open)) {
    if (!Array.isArray(x.open)) return no('what');
    if (x.open.length > LIMITS.open) return no('open', { n: LIMITS.open });
    for (const o of x.open) { if (!isObj(o) || !isNum(o.u) || !isNum(o.s) || Math.abs(o.u) > FAR || Math.abs(o.s) > FAR || [o.w, o.h].some((v) => !isNum(v) || v < RANGE.size[0] || v > RANGE.size[1])) return no('fit', { n: open.length + 1, min: RANGE.size[0] }); open.push({ kind: COVER_OPENS.includes(o.kind) && !(x.kind === 'deck' && o.kind === 'skylight') ? o.kind : 'hole', u: r3(o.u), s: r3(o.s), w: r3(o.w), h: r3(o.h), ...text(o, 'treat', 60), ...(x.kind === 'deck' ? text(o, 'note', 60) : {}) }); }
  }
  const lines = (outline || was?.outline)?.length || LIMITS.outline, edgeOk = (e) => typeof e === 'string' && (['eave', 'ridge', 'left', 'right', 'base'].includes(e) || (/^c(0|[1-9]\d{0,2})$/.test(e) && Number(e.slice(1)) < lines)), seen = new Set();
  const edges = (Array.isArray(x.edges) ? x.edges.slice(0, LIMITS.edges) : []).filter((e) => isObj(e) && edgeOk(e.edge) && !seen.has(e.edge) && seen.add(e.edge)).map((e) => ({ edge: e.edge, trim: lineText(e.trim, 40) }));
  const f = isObj(x.fix) ? x.fix : {}, count = (k) => { if (given(f[k]) && !Number.isInteger(f[k])) { bad ||= no('range', { field: 'fix.' + k, min: RANGE.count[0], max: RANGE.count[1] }); return {}; } return num(f, k, 'count', 'fix.' + k); };
  const fix = { ...count('ends'), ...count('field'), ...count('edge'), ...num(f, 'strip'), ...num(f, 'stitch'), ...text(f, 'screw', 60), ...text(f, 'stitchScrew', 60) };
  const q = isObj(x.sky) && x.kind !== 'deck' ? x.sky : {}, sky = { ...text(q, 'made', LIMITS.name), ...num(q, 't', 't', 'sky.t'), ...num(q, 'kg', 'kg', 'sky.kg'), ...text(q, 'colour', LIMITS.name) };
  const d = isObj(x.deck) ? x.deck : {}, slabEdge = (e) => edgeOk(e) || (x.kind === 'deck' && !!on?.slab && typeof e === 'string' && (e === 'all' || e === 'holes' || (/^c(0|[1-9]\d{0,2})$/.test(e) && Number(e.slice(1)) < LIMITS.outline))), stops = (Array.isArray(d.stops) ? d.stops.slice(0, LIMITS.edges) : []).map((q) => cleanStop(q, { edgeOk: slabEdge, num, one, text, wrong: (field, min, max) => { bad ||= no('range', { field, min, max }); } })).filter(Boolean);   // c<n>: a line of the slab, which may have more of them than a part of a divided deck
  const more = x.kind === 'deck' ? checkDeck(d, { slab: !!on?.slab, cover: given(x.wide) ? x.wide : SHAPES[x.shape]?.cover ?? null }) : {}, under = x.kind === 'deck' && !!on?.slab, deck = x.kind === 'deck' ? { ...text(d, 'support', 40), ...(more.places ? {} : text(d, 'pattern', 12)), ...text(d, 'side', 40), ...num(d, 'sideEvery'), ...(stops.length ? { stops } : {}), ...more } : {};
  const trims = x.kind === 'deck' ? [] : checkTrims(x.trims), drains = x.kind === 'roof' ? checkDrains(x.drains) : [];
  const w = { ...(Number.isInteger(x.no) && x.no > 0 && x.no < 1e6 ? { no: x.no } : {}), ...(name ? { name } : {}), kind: x.kind, ...(on ? { on } : {}), ...(plane ? { plane } : {}), ...(outline ? { outline } : {}), shape: x.shape, ...num(x, 'wide'), ...num(x, 't'), ...text(x, 'label', 12), ...num(x, 'kg'), ...text(x, 'finish', 40), ...text(x, 'colour', 40),
    ...start, ...one(x, 'way', [1, -1]), ...one(x, 'last', ['cut', 'lap']), ...(under ? {} : { ...one(x, 'ends', ['lap', 'butt']), ...num(x, 'lap') }), ...num(x, 'bearing'), ...num(x, 'max'), ...num(x, 'min'), ...num(x, 'step'), ...num(x, 'siteHole'), ...full('over', over), ...full('joints', joints), ...(open.length ? { open } : {}), ...full('sky', sky), ...full('fix', fix), ...(edges.length ? { edges } : {}), ...(trims.length ? { trims } : {}), ...(drains.length ? { drains } : {}), ...full('deck', deck), ...(was ? { was } : {}) };
  if (bad) return bad;
  return w.min !== undefined && w.max !== undefined && w.min >= w.max ? no('range', { field: 'min', min: 0, max: w.max }) : { ok: true, w };
}
export function cleanCover(x) { const r = checkCover(x); return r.ok ? r.w : null; }

export function patchCover(w, patch, own = []) {
  const next = { ...w, ...patch }; for (const k of ['over', 'fix', 'sky', 'deck']) if (isObj(patch[k])) next[k] = { ...w[k], ...patch[k] };
  if (next.kind === 'deck' && isObj(patch.deck)) { if (given(patch.deck.places)) delete next.deck.pattern; else if (given(patch.deck.pattern)) delete next.deck.places; }   // what was typed last
  const wrong = badDeck(patch, next, own); if (wrong) return wrong;
  const bad = next.kind === 'roof' && badDrain(patch.drains); return bad ? no('drain', { ...bad.vars, is: bad.why }) : checkCover(next);
}
export const numberedCover = (w, list = []) => numberedGeneric(w, list);
export { numberOf };

// ---------------------------------------------------------------- its place

export function placeOf(w) { const plane = w?.plane || w?.was?.plane, outline = w?.outline || w?.was?.outline; return plane && outline ? { plane, outline } : null; }
export const pointAt = ({ o, u, s }, [a, b]) => [0, 1, 2].map((i) => o[i] + u[i] * a + s[i] * b);
export function cornersOf(w) { const p = placeOf(w); return p ? p.outline.map((q) => pointAt(p.plane, q)) : []; }
/** Its edge and its openings, as lines. */
export function linesOf(w) {
  const p = placeOf(w); if (!p) return []; const ring = (l) => l.map((q, i) => [pointAt(p.plane, q), pointAt(p.plane, l[(i + 1) % l.length])]);
  return [ring(p.outline), ...(w.open || []).map((o) => ring([[o.u, o.s], [o.u + o.w, o.s], [o.u + o.w, o.s + o.h], [o.u, o.s + o.h]]))].flat();
}
export function middleOf(w) { const p = placeOf(w); if (!p) return null; const mid = (k) => { const v = p.outline.map((q) => q[k]); return (Math.min(...v) + Math.max(...v)) / 2; }; return pointAt(p.plane, [mid(0), mid(1)]); }

export function moveCover(w, p, mirror = false) {
  const out = { ...w }, k = mirror ? -1 : 1, plane = ({ o, u, s }) => { const q = p(o), way = (d) => { const e = p(o.map((v, i) => v + d[i] * 1000)); return e.map((v, i) => (v - q[i]) / 1000); }; return { o: q, u: way(u).map((v) => v * k), s: way(s) }; };
  const ring = (l) => (mirror ? l.map(([u, s]) => [-u + 0, s]).reverse() : l), n = (w.outline || w.was?.outline)?.length || 0;
  if (w.plane) out.plane = plane(w.plane); if (w.outline) out.outline = ring(w.outline); if (w.was) out.was = { plane: plane(w.was.plane), outline: ring(w.was.outline), ...(w.was.doors ? { doors: mirror ? w.was.doors.map(([u, s, a, b]) => [-(u + a) + 0, s, a, b]) : w.was.doors } : {}), ...(w.was.treats ? { treats: w.was.treats } : {}) };
  if (!mirror) return out;
  const other = { left: 'right', right: 'left' }, swap = (e) => other[e] || (/^c\d/.test(e) && n ? 'c' + (2 * n - 2 - Number(e.slice(1))) % n : e), first = (start) => (start === 'right' ? -1 : 1);
  if (w.start !== undefined) out.start = typeof w.start === 'number' ? -w.start + 0 : swap(w.start); else out.start = 'right';
  const way = -(w.way || first(w.start)); if (way === first(out.start)) delete out.way; else out.way = way;
  if (w.over) out.over = Object.fromEntries(Object.entries(w.over).map(([e, v]) => [swap(e), v]));
  if (w.open) out.open = w.open.map((o) => ({ ...o, u: -(o.u + o.w) + 0 }));
  if (w.edges) out.edges = w.edges.map((e) => ({ ...e, edge: swap(e.edge) }));
  if (w.trims) out.trims = w.trims.map((e) => ({ ...e, edge: mirrorEdge(e.edge) }));
  if (w.drains) out.drains = w.drains.map(mirrorDrain);
  if (w.deck?.stops || w.deck?.cuts) out.deck = { ...w.deck, ...(w.deck.stops ? { stops: w.deck.stops.map((e) => ({ ...e, edge: swap(e.edge) })) } : {}), ...(w.deck.cuts ? { cuts: Object.fromEntries(Object.entries(w.deck.cuts).map(([c, l]) => [-c - 1, l])) } : {}) };
  return out;
}
export const movedDeck = (w, before, after, p, mirror = false) => seatDeck(w, moveCover(w, p, mirror), before, after, p, mirror);

// ---------------------------------------------------------------- what it stands on

/** Of these members, those that lie under it and across its ribs, as purlins, girts and joists do. */
export function steelUnder(w, members) {
  const p = placeOf(w); if (!p) return []; const { o, u, s } = p.plane, n = cross(u, s), box = [0, 1].map((k) => { const v = p.outline.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; }), out = [];
  for (const m of members) {
    const d = m.end.map((v, i) => v - m.start[i]), L = Math.hypot(...d); if (!(L > 1) || Math.abs(dot(d, u)) / L < 0.995) continue;
    const a = m.start.map((v, i) => v - o[i]), b = m.end.map((v, i) => v - o[i]), high = dot(a.map((v, i) => (v + b[i]) / 2), n), at = (dot(a, s) + dot(b, s)) / 2, x = [dot(a, u), dot(b, u)];
    if (high > 20 || high < -400 || at < box[1][0] - 100 || at > box[1][1] + 100 || Math.max(...x) < box[0][0] || Math.min(...x) > box[0][1]) continue;
    out.push(m.id); if (out.length === LIMITS.steel) break;
  }
  return out;
}
export const holesOf = (w) => (w?.open || []).filter((o) => o.kind !== 'skylight');
export const lightsOf = (w) => (w?.open || []).flatMap(({ kind, u, s, w: wide, h }, i) => (kind === 'skylight' ? [{ u, s, w: wide, h, n: i + 1 }] : []));
export const kindAt = (s, foot) => (s > foot + 1 ? 'window' : 'door');
/** Without its host: on steel when some of it is there, else by points. null: nobody knows where it was. */
export function letGo(w, members = []) {
  if (w.kind === 'deck' && w.on?.slab) { const { deck: { dir, treats, ...deck } = {}, ...rest } = w; w = { ...rest, ends: 'butt', deck }; }   // its sheets stay as they are
  const p = placeOf(w); if (!p) return null; const { on, was, plane, outline, ...own } = w, foot = Math.min(...(was?.outline || []).map((q) => q[1])), steel = steelUnder(w, members), at = { plane: p.plane, outline: p.outline }, open = [...(own.open || []), ...(was?.doors || []).flatMap(([u, s, a, b], i) => (w.kind === 'deck' && [[0, u, a], [1, s, b]].some(([k, from, l]) => { const v = p.outline.map((q) => q[k]); return from >= Math.max(...v) || from + l <= Math.min(...v); }) ? [] : [{ kind: w.kind === 'deck' ? 'hole' : kindAt(s, foot), u, s, w: a, h: b, ...was.treats?.[i] }]))].slice(0, LIMITS.open), rest = { ...own, ...(open.length ? { open } : {}) };   // the doors and windows of the building stay open
  return cleanCover(steel.length ? { ...rest, on: { steel }, ...at, was: at } : { ...rest, ...at });
}
const hosts = (s) => ({ gens: new Set((s.gens || []).map((g) => g.id)), slabs: new Set((s.rc?.elements || []).filter((e) => e.kind === 'slab').map((e) => e.id)), steel: new Set((s.members || []).map((m) => m.id)) });
const stands = (on, h) => !on || (on.gen ? h.gens.has(on.gen) : on.slab ? h.slabs.has(on.slab) : on.steel.some((id) => h.steel.has(id)));
export const hostOf = (state, w) => stands(w.on, hosts(state));
export function settleCovers(state) {
  if (!state.covers) return false;
  const h = hosts(state), seen = new Set(); let changed = false, bent = null; const plates = () => (bent ||= new Set((state.members || []).filter((m) => m.type === 'plate' && m.bends?.length === 1).map((m) => m.id)));
  const list = state.covers.flatMap((c) => {
    const x = livingIds(c, plates, seen), { on } = x; if (x !== c) changed = true;   // an edge plate that somebody deleted, or that a copy of a deck only names
    if (x.kind === 'deck' && on?.slab && h.slabs.has(on.slab)) { const was = wasUnder(state.rc.elements.find((e) => e.id === on.slab), x); if (JSON.stringify(was) === JSON.stringify(x.was)) return [x]; changed = true; return [{ ...x, was }]; }   // it goes with its slab, however that is changed
    if (!on || (stands(on, h) && !on.steel?.some((id) => !h.steel.has(id)))) return [x];
    changed = true; const { id, phase, ...w } = x, left = on.steel?.filter((q) => h.steel.has(q)), next = left?.length ? { ...w, on: { steel: left } } : letGo(w, on.gen ? state.members : []); return next ? [{ id, phase, ...next }] : [];
  });
  if (list.length) state.covers = list; else delete state.covers;
  return changed;
}

export function rulesOf(w, shape, slope = 0) {
  if (w.kind === 'deck') return deckRules(w, shape);
  const p = proposed(shape), { start, way, last = 'cut', ends = 'lap', lap = p.follows ? lapFor(shape, w.kind === 'wall' ? null : slope) ?? LAP : p.lap ?? 0, bearing = 0, max = p.max ?? 12000, min = 0, step = 1, siteHole = 0, over = {}, joints = {} } = w;
  return { ...(start === undefined ? {} : { start }), ...(way ? { way } : {}), last, ends, lap, bearing, max, min, step, siteHole, over, joints, spans3: false, ...(shape?.form === 'seam' ? { one: true } : {}) };
}
/** Under a slab the sheets are butted. Its `cuts` become joints where the outline is known (cover-build.js). */
function deckRules(w, shape) {
  const p = proposed(shape), slab = !!w.on?.slab, { start, way, last = 'cut', ends = 'lap', lap = p.follows ? lapFor(shape, 0) ?? DECK.lap : p.lap ?? DECK.lap, bearing = DECK.bear, max = p.max ?? DECK.max, min = max > DECK.min ? DECK.min : 0, step = 1, siteHole = DECK.siteHole, over = {}, joints = {} } = w;
  return { ...(start === undefined ? {} : { start }), ...(way ? { way } : {}), last, ends: slab ? 'butt' : ends, lap: slab ? 0 : lap, bearing, max, min, step, siteHole, over, joints, spans3: true, ...(shape?.form === 'seam' ? { one: true } : {}) };
}
/** Of a standing seam only the name of the screw of its clips counts: what the surface says of screws through the sheet is kept, for another shape, and not used. */
export const fixOf = (w, shape) => { const p = proposed(shape); if (shape?.form === 'seam') { const screw = isBare(shape) ? null : w.fix?.screw || p.fix.screw; return screw ? { screw } : undefined; } return p.follows && w.kind !== 'deck' ? { ...p.fix, ...w.fix } : w.fix; };   // a deck has its fasteners in `deck`
export const usesCovers = (s) => !!(s?.covers?.length || s?.coverShapes?.length);
export const usesSkylights = (s) => !!s?.covers?.some((w) => w.sky || w.open?.some((o) => o.kind === 'skylight'));
export const shapesUsed = (covers, own = []) => { const ids = new Set(covers.map((w) => w.shape)); return (own || []).filter((q) => ids.has(q.id)); };
