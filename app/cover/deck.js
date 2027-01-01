/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; cover-words.js words them */
/**
 * cover/deck.js — steel deck: what its record has beside that of any surface of sheets (cover-rec.js), where it is under its slab, its start line, and what becomes of it when the slab is moved, turned or mirrored. Pure: no DOM, no steel (deck-supports.js). Millimetres, degrees.
 *
 *   Of a surface of kind 'deck', in `deck`, each absent when nobody gave it:
 *     dir      from the slab's own x to the ribs, turning left, 0 to 360. Only on a slab; absent: 0        low    the average width of a low rib, for a shape whose papers do not print it
 *     places   [mm] the fasteners across one sheet, from 0 to its cover, instead of `pattern`: never both
 *     cuts     { k: [s] }   joints put by hand. k: the sheet counted from the start line, also below it, so they stay with their sheet when the slab grows or the line is moved. A deck writes no `joints`
 *     treats   [{ x, y, treat?, note? }]   what is done at an opening of its slab: of the one that holds x, y, in the slab's own axes from its middle. One that holds none is left alone until the record is changed (tidyTreats)
 *   Under a slab level, outline and openings are the slab's at every build and are not copied. u and s are measured from the origin of the project, so that they are the same numbers for two slabs whose ribs run alike.
 *
 *   slabFace(el, w) → { kind, on, plane, ring, holes, edges: null, depthUnder } | null: no such slab      plane: the underside of slab and deck        depthUnder: the whole depth of the slab over it        holes: in the order of el.open
 *   wasUnder(el, w) → `was` of the record: where it is now                       dirOf(el, s) → `dir` of ribs that run along s
 *   checkDeck(raw, { slab, cover }) → the fields above, those that are right     badDeck(patch, w, own) → { why: 'deck-lap' | 'deck-low' | 'deck-places', vars } | null: why what somebody typed is refused
 *   lowOf(w, shape) → mm | null: not known. The drawn rib of a shape of the program is a picture, and nothing is taken from it
 *   PATTERNS   the patterns that two papers print, by shape        patternOk(pattern, shape)        ribsIn(shape) → the low ribs of one sheet, both its edges        layoutOf(w, shape) → what is counted (fix.js): the places, or a pattern that fits; null
 *   startOf(w, ring) → the start line as a number, ring: with its overhangs      columnsOf(w, ring, shape) → [k] of the columns of lay.js, in their order      jointsFrom(w, ring, shape) → { column: [s] } | null, of `cuts`
 *   placeOfDeck(state, w, made) → { id, plane, ring, start, cover, pitch } | null      alikeDecks(a, b)        gapOf(a, b) → how far apart        lineIn(a, b) → the start line of b in the u of a        offLine(a, b) → mm between their ribs
 *   startFor(state, w, covers) → the start of a new one: on the line of the nearest like it, else its left edge        lineUp(state, w, id, covers) → { start } on the line of that one        shareOut(w, ring, shape) → { start }: the first and the last strip alike
 *   seatDeck(w, m, before, after, p, mirror) → w on its slab after the slab went through p(point); m: what moveCover made of it. Ask cover-rec.js movedDeck        treatOf(w, open) → { treat: '' = not given, note }        tidyTreats(w, el)
 *   usesDecks(state) → is there a deck, or a slab without bottom bars (which is made for one): file version 73
 */
import { SHAPES, shapeOf, shapeWith, shapeProfile, lineText } from './shapes.js';
import { outlineWith } from './lay.js';
import { bodyOf } from '../rc/elements.js';
import { seatStops } from './stop-rec.js';

export const DECK = Object.freeze({ bear: 38, lap: 50, max: 12000, min: 1800, siteHole: 300, strip: 300, over: 50, level: 25, near: 1000, line: 2 });   // bear 1 1/2 in: INT, LANL. lap 2 in of lapped ends, and over, the concrete above the deck, 2 in: two papers each. max, min, siteHole and strip are proposals
export const TREATS = Object.freeze(['none', 'sheet', 'bars', 'framed']);
/** Cover / fasteners across it: INT and the 2021 catalog of another maker draw them alike. C15i, L25 and typed shapes have none: their places are typed. */
export const PATTERNS = Object.freeze({ B: ['36/7', '36/5', '36/4'], C15: ['36/7', '36/5', '36/4'], C2: ['36/4'], C3: ['36/4'], N: ['24/4'] });
const LOW = 20, MOST_K = 5000, MOST_CUTS = 50, MOST_TREATS = 200, FAR = 1e7, INCH = 25.4, E = 1e-6;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), given = (v) => v !== undefined && v !== null && v !== '';
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r4 = (v) => Math.round(v * 1e4) / 1e4 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
export const turned = (deg) => r4(((r4(deg % 360) % 360) + 360) % 360);
const pointIn = ({ o, u, s }, [a, b]) => [0, 1, 2].map((i) => o[i] + u[i] * a + s[i] * b), flatIn = ({ o, u, s }, p) => { const d = sub(p, o); return [dot(d, u), dot(d, s)]; };

// ---------------------------------------------------------------- the record

const placesOk = (l) => Array.isArray(l) && l.length >= 2 && l.length <= 40 && l.every((v) => isNum(v) && v >= 0 && v <= 3000) && l[0] === 0 && l.every((v, i) => !i || v > l[i - 1]);
export function checkDeck(x, { slab = false, cover = null } = {}) {
  const d = isObj(x) ? x : {}, out = {}, cuts = {};
  if (slab && isNum(d.dir)) out.dir = turned(d.dir); if (isNum(d.low) && d.low >= LOW && d.low <= 3000) out.low = r3(d.low);
  if (placesOk(d.places) && (!cover || Math.abs(d.places.at(-1) - cover) <= 1)) out.places = d.places.map(r3);
  if (isObj(d.cuts)) for (const k of Object.keys(d.cuts).filter((q) => /^(0|-?[1-9]\d{0,3})$/.test(q) && Math.abs(q) <= MOST_K && Array.isArray(d.cuts[q])).map(Number).sort((a, b) => a - b)) { const l = [...new Set(d.cuts[k].slice(0, MOST_CUTS).filter((v) => isNum(v) && Math.abs(v) <= FAR).map(r3))].sort((a, b) => a - b); if (l.length) cuts[k] = l; }
  if (Object.keys(cuts).length) out.cuts = cuts;
  if (slab && Array.isArray(d.treats)) { const l = d.treats.slice(0, MOST_TREATS).flatMap((q) => { if (!isObj(q) || !isNum(q.x) || !isNum(q.y) || Math.abs(q.x) > FAR || Math.abs(q.y) > FAR) return []; const note = lineText(q.note, 60), treat = TREATS.includes(q.treat) ? q.treat : null; return treat || note ? [{ x: r3(q.x), y: r3(q.y), ...(treat ? { treat } : {}), ...(note ? { note } : {}) }] : []; }); if (l.length) out.treats = l; }
  return out;
}
/** patch: what was typed; w: the whole record with it. What was not touched is not refused. */
export function badDeck(patch, w, own = []) {
  if (w?.kind !== 'deck') return null; const no = (why, vars = {}) => ({ why, vars }), s = shapeWith(shapeOf(w.shape, own), w.wide), d = isObj(patch?.deck) ? patch.deck : {};
  if (w.on?.slab && patch?.ends === 'lap') return no('deck-lap');
  if (given(d.low)) { const max = s ? r3(s.pitch - LOW) : 3000; if (!isNum(d.low) || d.low < LOW || d.low > max) return no('deck-low', { min: LOW, max }); }
  if (given(d.places) && (!placesOk(d.places) || (s?.cover && Math.abs(d.places.at(-1) - s.cover) > 1))) return no('deck-places', { max: s?.cover ?? 0 });
  return null;
}
export const usesDecks = (s) => !!s?.covers?.some((w) => w.kind === 'deck') || !!s?.rc?.elements?.some((e) => e.kind === 'slab' && e.bot?.on === false);

// ---------------------------------------------------------------- its shape

export function lowOf(w, shape) {
  if (!shape) return null; if (isNum(shape.low)) return shape.low; const { pitch: P, depth: D } = shape, typed = w?.deck?.low; if (isNum(typed) && typed >= LOW && typed <= P - LOW) return typed;
  if (Object.hasOwn(SHAPES, shape.key ?? '') || shape.form === 'seam' || !(P > 0) || !(D > 0)) return null; let low = null;
  if (shape.form === 'wave') low = P / 2; else if (shape.form !== 'free') low = shape.top === undefined ? null : P - (shape.top + shape.base) / 2;
  else {   // what has no concrete under it, by its legs: one that goes back over itself is taken off again
    const { pts } = shapeProfile(shape), W = shape.cover, foot = Math.min(...pts.map((p) => p[1])); let gone = 0;
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], d = b[0] - a[0]; if (Math.abs(d) < E) continue; const at = (x) => a[1] + (b[1] - a[1]) * (x - a[0]) / d - foot, x0 = Math.max(0, Math.min(W, a[0])), x1 = Math.max(0, Math.min(W, b[0])); gone += (x1 - x0) * (at(x0) + at(x1)) / 2; }
    low = P * (1 - gone / (W * D));
  }
  return low > 0 && low < P ? r3(low) : null;
}
export const ribsIn = (shape) => Math.round(shape.cover / shape.pitch) + 1;
export function patternOk(pattern, shape) {
  const m = /^(\d{2,4})\/(\d{1,2})$/.exec(pattern || ''); if (!m || !(shape?.cover > 0) || m[2] < 2) return false; const wide = Number(m[1]);
  return [wide, wide * INCH].some((v) => Math.abs(v - shape.cover) <= INCH) && m[2] - 1 <= shape.cover / shape.pitch + 0.01;
}
export const layoutOf = (w, shape) => { const { places, pattern } = w.deck || {}; return places ? (Math.abs(places.at(-1) - shape.cover) <= 1 ? places : null) : patternOk(pattern, shape) ? pattern : null; };

// ---------------------------------------------------------------- under its slab

const WAYS = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] };
export function slabFace(el, w) {
  if (el?.kind !== 'slab') return null; const { o, ex, ey, size: [a, b], ring, openings = [] } = bodyOf(el), dir = w?.deck?.dir || 0, [c, s] = WAYS[dir] || [Math.cos(dir * Math.PI / 180), Math.sin(dir * Math.PI / 180)];
  const way = (p, q) => [ex[0] * p + ey[0] * q + 0, ex[1] * p + ey[1] * q + 0, 0], plane = { o: [0, 0, r6(el.z - el.t)], u: way(s, -c), s: way(c, s) }, at = ([p, q]) => flatIn(plane, [0, 1].map((k) => o[k] + ex[k] * p + ey[k] * q).concat(plane.o[2])).map(r6);
  return { kind: 'deck', on: { slab: el.id }, plane, ring: (ring || [[0, 0], [a, 0], [a, b], [0, b]]).map(at), holes: openings.map(([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(at)), edges: null, depthUnder: el.t };
}
export function wasUnder(el, w) {
  const F = slabFace(el, w); if (!F) return null; const box = (P) => { const [u0, u1] = span(P, 0), [s0, s1] = span(P, 1); return [u0, s0, u1 - u0, s1 - s0].map(r3); };
  return { plane: { o: F.plane.o, u: F.plane.u.map(r9), s: F.plane.s.map(r9) }, outline: (w.outline || F.ring).map((p) => p.map(r3)), ...(F.holes.length ? { doors: F.holes.map(box), ...treatsOf(w, el.open) } : {}) };
}
/** What is done at each opening, in their order, for when the slab goes and they become the deck's own (cover-rec.js letGo). Nothing where nobody said anything. */
const treatsOf = (w, open) => { const l = open.map((o) => treatOf(w, o)); return l.some((q) => q.treat || q.note) ? { treats: l } : {}; };
export const dirOf = (el, s) => { const { ex, ey } = bodyOf(el); return turned(Math.atan2(dot(s, ey), dot(s, ex)) * 180 / Math.PI); };
const holds = (e, { x, y, w, h }) => Math.abs(e.x - x) <= w / 2 && Math.abs(e.y - y) <= h / 2;
export function treatOf(w, open) { const q = (w.deck?.treats || []).findLast((e) => holds(e, open)); return { treat: q?.treat || '', note: q?.note || '' }; }
export function tidyTreats(w, el) {
  const l = w.deck?.treats; if (!l || !el) return w; const left = l.filter((e) => el.open.some((o) => holds(e, o))); if (left.length === l.length) return w;
  const { treats, ...rest } = w.deck, deck = left.length ? { ...rest, treats: left } : rest, { deck: _, ...q } = w; return Object.keys(deck).length ? { ...w, deck } : q;
}

/** What is measured in its u and s goes along, and is measured again from the new slab. The middle of the slab is what is compared, and not the origin: the turn of a slab is a rounded number, and far away that is a long way. */
export function seatDeck(w, m, before, after, p, mirror = false) {
  const A = slabFace(before, w); if (!A || after?.kind !== 'slab') return m;
  const k = mirror ? -1 : 1, mid = [0, 1].map((i) => { const [a, b] = span(A.ring, i); return (a + b) / 2; }), at = pointIn(A.plane, mid), q = p(at), s = sub(p(at.map((v, i) => v + A.plane.s[i] * 1000)), q), dir = dirOf(after, s);
  const deck = { ...m.deck }; if (dir || w.deck?.dir !== undefined) deck.dir = dir; const B = slabFace(after, { deck }), to = flatIn(B.plane, q), du = to[0] - k * mid[0], ds = to[1] - mid[1], out = { ...m };
  if (typeof m.start === 'number') out.start = m.start + du; if (m.outline) out.outline = m.outline.map(([u, v]) => [u + du, v + ds]); if (m.open) out.open = m.open.map((o) => ({ ...o, u: o.u + du, s: o.s + ds }));
  if (deck.cuts) deck.cuts = Object.fromEntries(Object.entries(deck.cuts).map(([c, l]) => [c, l.map((v) => v + ds)]));
  const own = (el) => { const t = el.rot * Math.PI / 180; return [Math.cos(t), Math.sin(t)]; }, [c, n] = own(before), [c1, n1] = own(after), spot = ([x, y]) => { const g = p([before.x + x * c - y * n, before.y + x * n + y * c, before.z]), a = g[0] - after.x, b = g[1] - after.y; return [a * c1 + b * n1, b * c1 - a * n1]; };
  if (deck.treats) deck.treats = deck.treats.map((e) => { const [x, y] = spot([e.x, e.y]); return { ...e, x, y }; });
  if (w.deck?.stops) { const N = A.ring.length, z = spot([0, 0]); deck.stops = seatStops(w.deck.stops, { swap: (e) => (!mirror ? e : { left: 'right', right: 'left' }[e] || (/^c\d/.test(e) ? 'c' + (((2 * N - 2 - Number(e.slice(1))) % N) + N) % N : e)), at: spot, way: (v) => spot(v).map((q, i) => q - z[i]) }); }   // by the lines of the slab, also in a part with an outline of its own
  if (typeof out.start === 'number') out.start = r3(out.start); if (out.outline) out.outline = out.outline.map((q) => q.map(r3)); if (out.open) out.open = out.open.map((o) => ({ ...o, u: r3(o.u), s: r3(o.s) }));
  if (deck.cuts) deck.cuts = Object.fromEntries(Object.entries(deck.cuts).map(([c, l]) => [c, l.map(r3)])); if (deck.treats) deck.treats = deck.treats.map((e) => ({ ...e, x: r3(e.x), y: r3(e.y) }));
  if (Object.keys(deck).length) out.deck = deck; return { ...out, was: wasUnder(after, out) };
}

// ---------------------------------------------------------------- the start line

export function startOf(w, ring) { const [a, b] = span(ring, 0); return typeof w.start === 'number' ? w.start : w.start === 'right' ? b : w.start === 'middle' ? (a + b) / 2 : a; }
/** As lay.js columnsOf counts them: what is no wider than a hair is no column there. */
export function columnsOf(w, ring, shape) {
  const W = shape.cover, [lo, hi] = span(ring, 0), from = startOf(w, ring), k0 = Math.floor((lo - from) / W + E), k1 = Math.ceil((hi - from) / W - E), out = []; if (!(W > 0) || k1 - k0 > MOST_K) return out;
  for (let k = k0; k < k1; k++) if (Math.min(hi, from + (k + 1) * W) - Math.max(lo, from + k * W) >= E) out.push(k); const way = w.way || (w.start === 'right' ? -1 : 1); return way < 0 ? out.reverse() : out;
}
export function jointsFrom(w, ring, shape) { const C = w.deck?.cuts; if (!C) return null; const out = {}; columnsOf(w, ring, shape).forEach((k, i) => { if (C[k]) out[i + 1] = C[k]; }); return out; }

export function placeOfDeck(state, w, made = null) {
  if (w?.kind !== 'deck') return null; const shape = made?.shape || shapeWith(shapeOf(w.shape, state.coverShapes), w.wide), F = made ? { plane: made.plane, ring: made.ring } : w.on?.slab ? slabFace((state.rc?.elements || []).find((e) => e.id === w.on.slab), w) : null, plane = F?.plane || w.plane || w.was?.plane, outline = made ? F.ring : w.outline || F?.ring || w.was?.outline;
  if (!plane || !outline || !shape?.cover) return null; const ring = outlineWith(outline, w.over); return { id: w.id, plane, ring, start: startOf(w, ring), cover: shape.cover, pitch: shape.pitch };
}
const middle = ({ plane, ring }) => pointIn(plane, [0, 1].map((k) => { const [a, b] = span(ring, k); return (a + b) / 2; }));
/** In one plane, of the same sheets, with ribs that run alike, either way round. */
export function alikeDecks(a, b) {
  const n = cross(a.plane.u, a.plane.s), m = cross(b.plane.u, b.plane.s); return Math.abs(a.cover - b.cover) < 0.5 && Math.abs(a.pitch - b.pitch) < 0.5 && Math.abs(dot(a.plane.s, b.plane.s)) > 0.9999984 && Math.abs(dot(n, m)) > 0.99999 && Math.abs(dot(sub(middle(b), a.plane.o), n)) <= DECK.level;
}
export function gapOf(a, b) { const Q = b.ring.map((p) => flatIn(a.plane, pointIn(b.plane, p))), d = [0, 1].map((k) => { const [p, q] = span(a.ring, k), [r, s] = span(Q, k); return Math.max(0, r - q, p - s); }); return Math.hypot(...d); }
export function lineIn(a, b) { const s = flatIn(b.plane, middle(a))[1]; return flatIn(a.plane, pointIn(b.plane, [b.start, s]))[0]; }
export function offLine(a, b) { const W = a.cover, d = (((lineIn(a, b) - a.start) % W) + W) % W; return Math.min(d, W - d); }
const nearTo = (v, was, W) => r3(v + Math.round((was - v) / W) * W);

export function startFor(state, w, covers = null) {
  const a = placeOfDeck(state, w); if (!a) return 0; const [lo] = span(a.ring, 0); let best = null;
  for (const x of state.covers || []) { if (x.id === w.id) continue; const b = placeOfDeck(state, x, covers?.get(x.id)); if (!b || !alikeDecks(a, b)) continue; const d = gapOf(a, b); if (!best || d < best.d) best = { d, b }; }
  if (!best) return r3(lo); const v = lineIn(a, best.b); return r3(v - Math.ceil((v - lo) / a.cover - E) * a.cover);
}
/** The line nearest to the one it has: then no joint goes over to another sheet. */
export function lineUp(state, w, id, covers = null) { const a = placeOfDeck(state, w, covers?.get(w.id)), x = (state.covers || []).find((q) => q.id === id), b = x && placeOfDeck(state, x, covers?.get(id)); return a && b && alikeDecks(a, b) ? { start: nearTo(lineIn(a, b), a.start, a.cover) } : null; }
export function shareOut(w, ring, shape) { const W = shape.cover, [lo, hi] = span(ring, 0), n = Math.floor((hi - lo) / W + E), rest = hi - lo - n * W; return { start: nearTo(rest < E * W ? lo : lo + (n ? rest + W : rest) / 2, startOf(w, ring), W) }; }
