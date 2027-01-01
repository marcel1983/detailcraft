/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/deck-sheet.js — the plan of the steel deck of a floor: all its decks seen from above with the building's own axes, the beams under them, the grid, the openings with what is done at them, the way of the ribs, equal
 * sheets as one band, joints and start lines; the sheets, the fastening and the concrete in tables, and a section through slab and deck from its own shape. No DOM.
 *
 *   floorsOf(state, built) → [{ id: 'deck:<lowest id>', z, ids }]      from the bottom up: decks under slabs, and level ones without (a slope under 1 %), at one height within 25 mm. Those on a slope stay with cover-sheet.js
 *   deckSheets(kit, state, built, floor, i) → [sheet] or null          kit: drawings.js KIT; kind 'cover', ids floor.id, 'deck:l3:2' …, numbers DP-01, DP-01.2 …: a series of their own, so no other drawing's number moves. i: which floor
 *        a sheet has `coverMarks`, the marks it shows (marks.js keptCovers)
 *   One sheet for all while the paper holds it: to 1:100 on a sheet like A3, to 1:200 on a larger one. Otherwise the floor is a key plan (when it has more than one deck), each deck has a sheet, and sections and tables have the last.
 *
 * No word is written over another: every word has a box, turned as the word is, and the next one looks for a place beside it, then farther off with a line to what it names. One without a place is not drawn, and a note names it and asks for a
 * larger paper. The lines are drawn last and stop beside the words. What is not checked here stands on every one of these sheets.
 *
 * Studs and pour stops: edge-draw.js. Of a floor that has none of them nothing here is another.
 *
 * Where an opening is, a chain of its own says: from edge to edge of its deck through the edges of its openings, along the building; of an opening that is turned with its deck, along the deck. What the triangle and the arrow mean is said where they are drawn.
 */
import { t } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { dot, cross } from '../geom.js';
import { lenText, tenthText, weightText, headText, dimStyle, dimRec, spread as far } from '../dim-style.js';
import { sigOf } from '../dim-adjust.js';
import { sheetScale } from '../sheet-context.js';
import { gridsOf, linesOf } from '../grids.js';
import { concreteVolumes } from '../concrete-volume.js';
import { edgeOf, pieceLines, foldsOf, within } from './body.js';
import { shapeOf, shapeProfile } from './shapes.js';
import { barsOf, flatOn } from './supports.js';
import { coverName } from './cover-words.js';
import { coverMarks, pieceId } from './marks.js';
import { layoutOf } from './cover-sheet.js';
import { unfixed, fixingSays, everySays, treatSays } from './deck-says.js';
import { edgePlan } from './edge-draw.js';

const THIN = { w: 0.13 }, LAPS = { w: 0.09 }, LINE = { w: 0.25 }, EDGE = { w: 0.5 }, SUP = { w: 0.18, dash: [3, 1.5] }, GRID = { w: 0.13, dash: [8, 1.5, 1, 1.5] }, SAME = 25, GAP = 46;   // GAP: how high a section is on paper
const YD3 = 0.764554857984, byWord = new Intl.Collator('en', { numeric: true }).compare, span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.5), cutText = (v) => (dimStyle().units === 'ftin' ? (v / YD3).toFixed(2) + ' yd³' : v.toFixed(2) + ' m³');
const slabId = (made) => (made.slab === undefined ? made.w.on?.slab : made.slab) || null;

export function floorsOf(state, built) {
  const L = []; for (const made of built?.covers?.values() || []) {
    if (made.kind !== 'deck' || !made.laid.pieces.length) continue; const n = cross(made.plane.u, made.plane.s), flat = n[2] > 0 && Math.hypot(n[0], n[1]) < 0.01 * n[2]; if (!flat) continue;
    const [u, s] = made.ring.reduce((q, p) => [q[0] + p[0] / made.ring.length, q[1] + p[1] / made.ring.length], [0, 0]); L.push({ id: made.id, z: made.plane.o[2] + made.plane.u[2] * u + made.plane.s[2] * s });
  }
  const out = []; for (const q of L.sort((a, b) => a.z - b.z || byWord(a.id, b.id))) { const f = out.at(-1); if (f && q.z - f.z <= SAME) f.ids.push(q.id); else out.push({ z: q.z, ids: [q.id] }); }
  return out.map(({ z, ids }) => { ids.sort(byWord); return { id: 'deck:' + ids[0], z, ids }; });
}

/* ---- words with a box: four corners, turned as the word is ---- */
const axes = (q) => [[q[1][0] - q[0][0], q[1][1] - q[0][1]], [q[3][0] - q[0][0], q[3][1] - q[0][1]]];
/** Do two of them meet? Both are rectangles, turned any way. */
export function meets(a, b) {
  for (const k of [0, 1]) { const [p, q] = span(a, k), [r, s] = span(b, k); if (p >= s || r >= q) return false; }
  for (const d of [...axes(a), ...axes(b)]) { const on = (Q) => { const v = Q.map((p) => p[0] * d[0] + p[1] * d[1]); return [Math.min(...v), Math.max(...v)]; }, [p, q] = on(a), [r, s] = on(b); if (p >= s - 1e-9 || r >= q - 1e-9) return false; }
  return true;
}
/** From where to where, of 0 … 1, a line is in such a box; null when it is not. */
function passes(a, b, Q) {
  let lo = 0, hi = 1; for (const d of axes(Q)) { const v = Q.map((p) => p[0] * d[0] + p[1] * d[1]), m = Math.min(...v), n = Math.max(...v), p = a[0] * d[0] + a[1] * d[1], e = b[0] * d[0] + b[1] * d[1] - p; if (Math.abs(e) < 1e-9) { if (p <= m || p >= n) return null; continue; } const x = (m - p) / e, y = (n - p) / e; lo = Math.max(lo, Math.min(x, y)); hi = Math.min(hi, Math.max(x, y)); } return hi - lo > 1e-9 ? [lo, hi] : null;
}
function cutBy(a, b, boxes) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; let L = [[0, 1]]; for (const q of boxes) { const c = passes(a, b, q); if (c) L = L.flatMap(([s, e]) => [[s, Math.min(e, c[0])], [Math.max(s, c[1]), e]].filter(([x, y]) => (y - x) * l > 0.2)); } return L.map((q) => q.map(at));
}
const boxAt = (c, w, h, a) => { const x = [Math.cos(a) * w / 2, Math.sin(a) * w / 2], y = [-Math.sin(a) * h / 2, Math.cos(a) * h / 2]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c[0] + i * x[0] + j * y[0], c[1] + i * x[1] + j * y[1]]); };
/** An angle to read by: never upside down. */
const readable = (a) => { let v = a % Math.PI; if (v > Math.PI / 2 + 1e-6) v -= Math.PI; if (v <= -Math.PI / 2 + 1e-6) v += Math.PI; return Math.abs(v) < 1e-9 ? 0 : v; };
const steps = (to, by) => { const L = [0]; for (let v = by; v <= to; v += by) L.push(v, -v); return L; };
/** The part of a line in a box [x0, x1, y0, y1]. */
const inBox = (a, b, [x0, x1, y0, y1]) => { const c = passes(a, b, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; return c && [at(c[0]), at(c[1])]; };

export function deckSheets(kit, state, built, floor, i = 0) {
  const all = state.covers || [], A = kit.area(), { of, rows: known } = coverMarks(state, built), rowOf = new Map(known.map((k) => [k.mark, k])), slabs = new Map((state.rc?.elements || []).map((e) => [e.id, e])), areas = floor.ids.map((id) => built.covers?.get(id)).filter((m) => m?.laid.pieces.length).map(areaOf1); if (!areas.length) return null;
  const edges = edgePlan(kit, state, built, areas), homeless = new Set(), placed = new Set();   // homeless: beams whose number of studs found no place on any plan
  const top = Math.max(floor.z, ...areas.map((a) => a.slab?.z ?? -Infinity)), level = (state.levels || []).find((l) => Math.abs(l.z - top) <= SAME), where = level?.name || (top >= 0 ? '+' : '') + lenText(top), no = 'DP-' + String(i + 1).padStart(2, '0'), under = areas.some((a) => a.slab), sub = t(under ? 'deck.menu' : 'deck.sub.roof'), titled = (k, v) => (under ? t('deck.plan.' + k, v) : t('deck.plan.roof', v) + (v.name ? ': ' + v.name : '')), out = [], W = A.x1 - A.x0, H = A.y1 - A.y0;
  const title = titled('title', { level: where }), blocks = () => [...tables(areas), ...(edges ? [edges.stopsList(areas), edges.studsList([...homeless].filter((k) => !placed.has(k)))].filter(Boolean) : []), ...sections(areas)], SAID = { THIN, side: Math.max(92, Math.min(120, W * 0.15)) };

  // all of it on one sheet: the plan, beside it notes and tables, and the sections under it
  const wide = W > 500, big = H > 130 && W > 300, room = [A.x0, A.x1 - SAID.side - 5, A.y0 + GAP + 8, A.y1]; let one = null; if (big) { const n = Math.max(wide ? 50 : 0, scaleFor(areas, room, true)); if (n <= (wide ? 200 : 100)) one = n; }
  if (one) {
    const S = start(title), v = view(S, areas, room, one, 'all'), B = (room1(v, areas), blocks()), x = A.x1 - SAID.side, cells = Math.max(1, Math.floor((room[1] - room[0]) / 78)), cell = Math.min(90, (room[1] - room[0]) / cells), from = S.items.length, left = flow(S, [notes(areas, v), ...B.filter((b) => !b.draw)], [[x, A.y1 - 1, SAID.side, A.y1 - 1 - A.y0]]), D = B.filter((b) => b.draw);
    S.P([[room[0], A.y0 + GAP + 5], [room[1], A.y0 + GAP + 5]], THIN); D.slice(0, cells).forEach((b, k) => b.draw(S, room[0] + k * cell + 2, A.y0 + GAP + 3, cell - 6, GAP)); S.says('cover.list', saidOf(areas), from); push(S, title, kit.ratio(v.n), marksOf(areas)); rest([...left, ...D.slice(cells)], false);
  } else {
    if (areas.length > 1) plan(areas, 'key', title, []);
    for (const a of areas) plan([a], 'area', titled('area', { level: where, name: a.name }), marksOf([a])); rest(blocks(), true);
  }
  return out;

  function push(S, name, scale, marks) { const k = out.length + 1; S.toView(null); out.push({ id: floor.id + (k > 1 ? ':' + k : ''), kind: 'cover', number: no + (k > 1 ? '.' + k : ''), title: name, subtitle: sub, scale, S, sortKey: i, coverMarks: marks, decks: floor.ids }); }
  function start(name) { const S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(name, A.x0 + 2, A.y1 + 8, 3.5, { bold: true }); return S; }
  /** A plan on a sheet of its own: under it what has to be said on each of them. How much that is depends on what finds no room, so it is asked again. */
  function plan(list, mode, name, marks) {
    let high = 0, S, v, N; for (let k = 0; k < 3; k++) { S = start(name); const r = [A.x0, A.x1, A.y0 + high, A.y1]; v = view(S, list, r, scaleFor(list, r, mode !== 'key'), mode); N = notes(list, v); const need = heightOf(N, W) + 2; if (need <= high + 0.01) break; high = need; } room1(v, list);
    flow(S, [N], [[A.x0 + 2, A.y0 + high - 1, W - 4, high + 20]]); push(S, name, kit.ratio(v.n), marks);
  }
  function room1(v, list) { if (!edges || !v.edge) return; for (const k of v.edge.studs) homeless.add(k); for (const k of edges.beams(list)) if (!v.edge.studs.includes(k)) placed.add(k); }
  /** Tables and sections that have no place yet, in columns on further sheets. */
  function rest(list, notes1) {
    for (let guard = 0; list.length && guard < 40; guard++) {
      const name = titled('lists', { level: where }), S = start(name), cols = Math.max(1, Math.floor((W + 6) / 90)), cw = (W + 6) / cols - 6, N = notes(areas, { lost: [] }), low = heightOf(N, W - 4) + 2; flow(S, [N], [[A.x0 + 2, A.y0 + low - 1, W - 4, low + 20]]);
      const before = list.length, had = JSON.stringify(list.map((b) => b.rows?.length)); list = flow(S, list, Array.from({ length: cols }, (_, k) => [A.x0 + k * (cw + 6), A.y1 - 1, cw, H - low - 3])); push(S, name, t('sheet.field.scales'), notes1 || guard === 0 ? marksOf(areas) : []); if (list.length === before && had === JSON.stringify(list.map((b) => b.rows?.length))) break;
    }
  }

  /** One deck as the plan needs it: p(u, s) is the place in the building. */
  function areaOf1(made) {
    const { o, u, s } = made.plane, p = (a, b) => [0, 1].map((k) => o[k] + u[k] * a + s[k] * b), E = edgeOf(made), slab = slabs.get(slabId(made)) || null, own = shapeOf(made.w.shape, state.coverShapes), { start: st } = made.rules, W1 = made.shape.cover, [u0, u1] = span(E, 0), [s0, s1] = span(E, 1);
    const line = typeof st !== 'number' || !(W1 > 0) ? st : st < u0 - 1 ? st + Math.ceil((u0 - 1 - st) / W1) * W1 : st > u1 + 1 ? st - Math.ceil((st - u1 - 1) / W1) * W1 : st;   // the line of a deck that goes on from its neighbour may lie beside it: whole sheets from there is the first line on it
    const bare = unfixed(made), holes = made.clear.map((h, k) => ({ h, treat: (made.treats || []).find((q) => q.hole === k) || null })).filter(({ h }) => { const [a, b] = span(h, 0), [c, e] = span(h, 1); return b > u0 && a < u1 && e > s0 && c < s1; });
    return { made, id: made.id, name: coverName(made.w, all), E, ring: E.map(([a, b]) => p(a, b)), p, u: u.slice(0, 2), s: s.slice(0, 2), u0, u1, s0, s1, slab, own, G: layoutOf(made, of), bare, holes, start: typeof line === 'number' ? line : st === 'middle' ? (u0 + u1) / 2 : st === 'right' ? u1 : u0, above: slab ? made.above ?? slab.t - made.shape.depth : null };
  }
  function marksOf(list) { return [...new Set(list.flatMap((a) => a.made.laid.pieces.map((p) => of.get(pieceId(a.made, p)))).concat(edges ? edges.marks(list) : []))].sort(byWord); }
  function saidOf(list) { return list.map((a) => [a.name, a.own?.name || '', a.made.t ?? null, a.made.w.label || '', a.made.w.deck || {}, a.slab?.t ?? null, a.made.fix || null, a.made.metre ?? null, marksOf([a])]).concat(edges ? [edges.said(list)] : []); }

  /** What the chains of a plan go through, for each axis of the building; decks turned another way have theirs beside them. */
  function chainsOf(list) {
    const rows = { h: [], v: [] }, own = []; for (const a of list) for (const k of ['u', 's']) {
      const e = a[k], vals = k === 'u' ? uniq(a.G.columns.flatMap((c) => Array.from({ length: c.n + 1 }, (_, j) => c.u0 + (c.u1 - c.u0) * j / c.n))) : uniq([a.s0, a.s1, ...a.made.supports.map((q) => q.s).filter((v) => v > a.s0 + 1 && v < a.s1 - 1), ...a.made.laid.joints.map((j) => j.s)]), way = Math.abs(e[0]) > 0.99999 ? 'h' : Math.abs(e[1]) > 0.99999 ? 'v' : null; if (!way) { own.push({ a, k, vals }); continue; }
      const at = uniq(vals.map((v) => (k === 'u' ? a.p(v, a.s0) : a.p(a.u0, v))[way === 'h' ? 0 : 1])), same = rows[way].find((r) => r.vals.length === at.length && r.vals.every((v, j) => Math.abs(v - at[j]) < 1)); if (!same) rows[way].push({ a, vals: at });
    }
    const lost = []; for (const a of list) {   // where its openings are
      const on = { h: [], v: [], u: [], s: [] }, past = (P, k, [lo, hi]) => span(P, k).filter((v) => v > lo + 1 && v < hi - 1), sq = (P) => P.every((p, i) => { const q = P[(i + 1) % P.length]; return Math.abs(p[0] - q[0]) < 0.5 || Math.abs(p[1] - q[1]) < 0.5; });
      for (const { h } of a.holes) { const P = h.map(([x, y]) => a.p(x, y)); if (sq(P)) for (const [way, k] of [['h', 0], ['v', 1]]) on[way].push(...past(P, k, span(a.ring, k))); else if (sq(h)) for (const [k, i] of [['u', 0], ['s', 1]]) on[k].push(...past(h, i, span(a.E, i))); else lost.push(t('deck.plan.dims', { name: lenText(span(h, 0)[1] - span(h, 0)[0]) + ' x ' + lenText(span(h, 1)[1] - span(h, 1)[0]) })); }
      for (const [way, k] of [['h', 0], ['v', 1]]) if (on[way].length) { const [lo, hi] = span(a.ring, k), vals = uniq([lo, ...on[way], hi]); if (!rows[way].some((r) => r.vals.length === vals.length && r.vals.every((v, j) => Math.abs(v - vals[j]) < 1))) rows[way].push({ a, vals, open: true }); }
      for (const [k, i] of [['u', 0], ['s', 1]]) if (on[k].length) own.push({ a, k, vals: uniq([...span(a.E, i), ...on[k]]), open: true });
    }
    for (const way of ['h', 'v']) {   // those that are not one over the other share a line; then the whole of each, and of the floor
      const k = way === 'h' ? 0 : 1, [lo, hi] = span(list.flatMap((a) => a.ring), k), lines = [], put = (c) => { const l = lines.find((q) => q.every((z) => z.vals.at(-1) <= c.vals[0] + 1 || z.vals[0] >= c.vals.at(-1) - 1)); if (l) l.push(c); else lines.push([c]); }; for (const c of rows[way].sort((p, q) => !!p.open - !!q.open || p.vals[0] - q.vals[0])) put(c);
      if (rows[way].length && !rows[way].some((c) => runsOf(c.vals).length < 2 && Math.abs(c.vals[0] - lo) < 1 && Math.abs(c.vals.at(-1) - hi) < 1)) lines.push([{ vals: [lo, hi] }]); rows[way] = lines;
    }
    return { rows, own, lost };
  }
  function runsOf(vals) { const L = []; for (let k = 1; k < vals.length; k++) { const d = vals[k] - vals[k - 1], q = L.at(-1); if (q && Math.abs(q.d - d) < 1) { q.b = vals[k]; q.n++; } else L.push({ a: vals[k - 1], b: vals[k], d, n: 1 }); } return L; }
  /** The room around a plan: for the chains under it and to its right, and the grid over it and to its left. */
  function marginsOf(list, dims) { const g = gridsOf(state).some((q) => linesOf(q).length), C = dims ? chainsOf(list) : null, round = !C?.own.length ? 0 : C.own.some((c) => c.open) ? 23 + far(8.5) : 20, deep = (n) => (n ? 5 + n * far(8.5) : 5); return { l: Math.max(g ? 19 : 5, round), t: Math.max(g ? 19 : 5, round), b: Math.max(deep(C?.rows.h.length || 0), round), r: Math.max(deep(C?.rows.v.length || 0), round), C }; }
  function scaleFor(list, [x0, x1, y0, y1], dims) { const P = list.flatMap((a) => a.ring), m = marginsOf(list, dims), [a, b] = span(P, 0), [c, d] = span(P, 1); return Math.max(kit.pickScale(b - a, x1 - x0 - m.l - m.r), kit.pickScale(d - c, y1 - y0 - m.t - m.b)); }

  /** The floor, or some of its decks, in the room [x0, x1, y0, y1] at 1:n. mode: 'all' or 'area' with everything, 'key' only outlines, grid and arrows. → { n, lost: what was not written, first, ways: a start line and an arrow are on it } */
  function view(S, list, room, n0, mode) {
    const n = sheetScale('views', n0), [x0, x1, y0, y1] = room, P = list.flatMap((a) => a.ring), m = marginsOf(list, mode !== 'key'), [a0, a1] = span(P, 0), [b0, b1] = span(P, 1), ox = x0 + m.l + (x1 - x0 - m.l - m.r - (a1 - a0) / n) / 2, oy = y0 + m.b + (y1 - y0 - m.t - m.b - (b1 - b0) / n) / 2, M = ([x, y]) => [ox + (x - a0) / n, oy + (y - b0) / n], lost = [...(m.C?.lost || [])], boxes = [], leads = [], ticks = [], lines = [], V = 'deck', from = S.items.length, full = mode !== 'key';
    let first = false, ways = false; const draw = (pts, o) => { for (let k = 1; k < pts.length; k++) lines.push([pts[k - 1], pts[k], o]); }, loop = (pts, o) => draw([...pts, pts[0]], o), inside = (q) => q.every(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1), free = (q) => inside(q) && !boxes.some((z) => meets(z, q)) && !leads.some(([a, b]) => passes(a, b, q)), solid = (pts) => S.P(pts, { w: 0.1, closed: true, fill: true });
    S.toView(V, n); const X0 = M([a0, b0]), X1 = M([a1, b1]), shut = list.flatMap((a) => a.holes.map(({ h }) => h.map(([u, s]) => M(a.p(u, s)))));
    for (const a of list) { a.M = (u, s) => M(a.p(u, s)); a.on = (q) => q.every((p) => { const r = [(p[0] - ox) * n + a0, (p[1] - oy) * n + b0], o = a.p(0, 0), d = [r[0] - o[0], r[1] - o[1]]; return within(a.E, d[0] * a.u[0] + d[1] * a.u[1], d[0] * a.s[0] + d[1] * a.s[1]); }) && !shut.some((h) => meets(h, q)); a.has = (p) => { const o = a.p(0, 0), d = [(p[0] - ox) * n + a0 - o[0], (p[1] - oy) * n + b0 - o[1]]; return within(a.E, d[0] * a.u[0] + d[1] * a.u[1], d[0] * a.s[0] + d[1] * a.s[1]) && !shut.some((h) => within(h, ...p)); }; }   // on: a box of words, has: a point

    // the grid, with its names over the floor and to its left
    S.as('grid', () => { for (const g of gridsOf(state)) for (const l of linesOf(g)) {
      if (l.kind !== 'line') continue; const o = M(l.o), d = l.d, up = Math.abs(d[1]) > Math.abs(d[0]), q = inBox([o[0] - d[0] * 4000, o[1] - d[1] * 4000], [o[0] + d[0] * 4000, o[1] + d[1] * 4000], [X0[0] - 8, X1[0] + (up ? 8 : 2), X0[1] - (up ? 2 : 8), X1[1] + 8]); if (!q) continue;
      const e = (up ? q[0][1] > q[1][1] : q[0][0] < q[1][0]) ? q : [q[1], q[0]], w = up ? (d[1] > 0 ? 1 : -1) : d[0] > 0 ? -1 : 1, c = [e[0][0] + w * d[0] * 4, e[0][1] + w * d[1] * 4], box = boxAt(c, 8.6, 8.6, 0); if ((up ? e[0][1] < X1[1] : e[0][0] > X0[0])) continue; if (!free(box)) { lost.push(l.say); continue; } kit.gridBubble(S, c, l.say); boxes.push(box); draw(e, GRID);
    } });
    // the beams under it
    for (const [a, b] of beamsIn([a0 - 300, a1 + 300, b0 - 300, b1 + 300])) draw([M(a), M(b)], SUP);
    if (full) chains();
    for (const a of list) {
      loop(a.ring.map(M), EDGE); for (const { h } of a.holes) { const q = h.map(([u, s]) => a.M(u, s)); loop(q, LINE); draw([q[0], q[2]], THIN); draw([q[1], q[3]], THIN); }
      if (full) { const seen = new Set(); for (const p of a.made.laid.pieces) for (const [c, d] of pieceLines(a.made, p)) { const key = [c, d].map((q) => q.map(Math.round).join()).sort().join('|'); if (seen.has(key)) continue; seen.add(key); draw([a.M(...c), a.M(...d)], LAPS); }
        for (const g of a.G.groups) for (const u of [g.u0, g.u1]) draw([a.M(u, g.s0), a.M(u, g.s1)], LINE); for (const j of a.made.laid.joints) { const p = a.made.laid.pieces.find((q) => q.col === j.col); if (p) draw([a.M(p.u0, j.s), a.M(p.u1, j.s)], { w: 0.35 }); } }
      if (full && a.start >= a.u0 - 1 && a.start <= a.u1 + 1) { const c = a.M(a.start, a.s0), e = a.M(a.start, a.s1), d = [(e[0] - c[0]) / Math.hypot(e[0] - c[0], e[1] - c[1]), (e[1] - c[1]) / Math.hypot(e[0] - c[0], e[1] - c[1])], q = [c, [-1.2, -2.2], [1.2, -2.2]].map((v, k) => (k ? [c[0] + d[0] * v[1] - d[1] * v[0], c[1] + d[1] * v[1] + d[0] * v[0]] : v)); first = true; solid(q); boxes.push(boxAt([c[0] - d[0] * 1.2, c[1] - d[1] * 1.2], 2.4, 2.4, Math.atan2(d[1], d[0]))); if (a.start > a.u0 + 1 && a.start < a.u1 - 1) draw([c, e], GRID); }
    }
    if (full) for (const a of list) for (const q of a.holes) if (!list.some((z) => z !== a && z.id === q.treat?.also)) opening(a, q);
    for (const a of list) arrowOf(a); if (full) for (const a of list) for (const g of a.G.groups) band(a, g); const edge = full && edges ? edges.draw({ M, n, put, lead, draw, crossed: (q) => ticks.some(([a, b]) => passes(a, b, q)) }, list) : null; if (edge?.stops) lost.push(t('clist.stops'));
    for (const [a, b, o] of lines) for (const q of cutBy(a, b, boxes)) S.P(q, o); S.toView(null);
    S.says(mode === 'key' ? 'cover.key' : 'cover.view', [list.map((a) => [a.ring.map((p) => p.map(Math.round)), a.holes.map(({ h, treat }) => [h.map((p) => p.map(Math.round)), treat?.treat || '', treat?.note || '']), Math.round(a.start), ...(full ? [a.G.groups.map((g) => [g.mark, g.n, ...[g.u0, g.u1, g.s0, g.s1].map(Math.round)])] : [])]), ...(edge ? edges.said(list) : [])], from); return { n, lost, first, ways, edge, counted: !!edge && edges.studs(list) };

    /** Lines of words in one box, its middle at c, turned by a. */
    function sizeOf(L) { return [Math.max(...L.map((l) => textWidth(l.s, l.h, l.bold))) + 1.2, L.reduce((v, l) => v + l.h * 1.45, 0) + 0.3]; }
    function write(L, c, a, box) { let y = sizeOf(L)[1] / 2; for (const l of L) { y -= l.h * 1.1; S.label(l.s, c[0] - Math.sin(a) * y, c[1] + Math.cos(a) * y, l.h, { align: 'center', bold: !!l.bold, ...(a ? { rot: a } : {}) }); y -= l.h * 0.35; } boxes.push(box); }
    /** In one of these places [c, turned by], the first that is free and that `test` likes. */
    function put(L, spots, test = () => true) { const [w, h] = sizeOf(L); for (const [c, a] of spots) { const q = boxAt(c, w, h, a); if (free(q) && test(q)) { write(L, c, a, q); return true; } } return false; }
    /** Away from it, with a line to one of these tips: first where no edge of a deck goes through the words. */
    function lead(L, tips, most = 70, test = () => true) {
      const [w, h] = sizeOf(L), rims = list.flatMap((a) => a.ring.map((p, i) => [M(p), M(a.ring[(i + 1) % a.ring.length])])); for (const clean of [true, false]) for (let r = 5; r < most; r += 3.5) for (let k = 0; k < 24; k++) { const a = Math.PI * (k * 7 % 24) / 12, d = [Math.cos(a), Math.sin(a)]; for (const p of tips) {
        const c = [p[0] + d[0] * (r + w / 2), p[1] + d[1] * (r + h / 2)], q = boxAt(c, w, h, 0); if (!free(q) || !test(q) || (clean && rims.some(([m, o]) => passes(m, o, q))) || shut.some((z) => meets(z, q)) && r < most / 2) continue; const e = [Math.max(c[0] - w / 2, Math.min(c[0] + w / 2, p[0])), Math.max(c[1] - h / 2, Math.min(c[1] + h / 2, p[1]))]; if (boxes.some((z) => passes(p, e, z)) || leads.some(([m, o]) => crossing(m, o, p, e))) continue;
        write(L, c, 0, q); leads.push([p, e]); S.C(p, 0.4, { w: 0.18, fill: true }); S.P([p, e], { w: 0.18 }); return true;
      } } return false;
    }
    /** The ways a word may be turned on a deck: level, upright, and along and across its ribs. */
    function turns(a) { return [...new Set([0, Math.PI / 2, readable(Math.atan2(a.s[1], a.s[0])), readable(Math.atan2(a.u[1], a.u[0]))].map((v) => +v.toFixed(6)))].map((v) => (Math.abs(v - Math.PI / 2) < 1e-5 ? Math.PI / 2 : v)); }

    function opening(a, { h, treat }) {
      const [u0, u1] = span(h, 0), [s0, s1] = span(h, 1), c = a.M((u0 + u1) / 2, (s0 + s1) / 2), x = Math.abs(a.u[0]) > 0.7, L = [{ s: (x ? [u1 - u0, s1 - s0] : [s1 - s0, u1 - u0]).map(lenText).join(' x '), h: 2.2 }, ...treatSays(treat).map((s, k) => ({ s, h: k ? 2 : 2.2 }))], Q = h.map(([u, s]) => a.M(u, s)), on = (q) => q.every((p) => within(Q, ...p));
      if (!put(L, turns(a).map((v) => [c, v]), on) && !lead(L, [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.8], [0.5, 0.2]].map(([f, g]) => a.M(u0 + (u1 - u0) * f, s0 + (s1 - s0) * g)))) lost.push(L.map((l) => l.s).join(' '));
    }
    /** Which way the ribs go, with what the deck is. */
    function arrowOf(a) {
      const w = a.made.w, t1 = a.made.t, L = [{ s: a.name, h: 2.8, bold: true }, { s: [a.own?.name, w.label, t1 ? (dimStyle().units === 'ftin' ? t('deck.plan.thick', { t: (t1 / 25.4).toFixed(4) + '"' }) : t('cdwg.thick', { t: t1 })) : t('cdwg.no-t')].filter(Boolean).join(', '), h: 2.2 }, ...(a.slab ? [{ s: t('deck.plan.slab', { t: lenText(a.slab.t) }), h: 2.2 }] : [])], F = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88], spots = F.flatMap((g) => F.map((f) => [f, g])).sort((p, q) => Math.hypot(p[0] - 0.5, p[1] - 0.5) - Math.hypot(q[0] - 0.5, q[1] - 0.5)), on = (l) => turns(a).flatMap((v) => spots.map(([f, g]) => [a.M(a.u0 + (a.u1 - a.u0) * f, a.s0 + (a.s1 - a.s0) * g), v])), before = boxes.length;
      const ok = put(L, on(), a.on) || put(L.slice(0, 2), on(), a.on) || put(L.slice(0, 1), on(), a.on), c = ok ? boxes[before].reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[1] / 4], [0, 0]) : tipIn(a, a.u0, a.u1, a.s0, a.s1); if (!ok && !lead(L, [c]) && !lead(L.slice(0, 1), [c])) lost.push(a.name);
      const reach = ok ? passes([c[0] - a.s[0] * 500, c[1] - a.s[1] * 500], [c[0] + a.s[0] * 500, c[1] + a.s[1] * 500], boxes[before]) : [0.5, 0.5], half = (reach[1] - reach[0]) * 500 + (full ? 9 : 7), ends = [-1, 1].map((k) => { let l = half; while (l > 2 && !a.on(boxAt([c[0] + a.s[0] * k * (l + 0.5), c[1] + a.s[1] * k * (l + 0.5)], 0.4, 0.4, 0))) l -= 1; return l > 2 ? [c[0] + a.s[0] * k * l, c[1] + a.s[1] * k * l] : c; });
      draw(ends, { w: 0.5 }); ends.forEach((e, k) => { const d = k ? 1 : -1, q = [e, ...[1, -1].map((m) => [e[0] - a.s[0] * d * 3 + a.u[0] * m * 1.1, e[1] - a.s[1] * d * 3 + a.u[1] * m * 1.1])]; if (!boxes.some((z) => q.some((p) => passes(p, e === p ? q[1] : e, z)))) { ways = true; solid(q); boxes.push(boxAt([e[0] - a.s[0] * d * 1.5, e[1] - a.s[1] * d * 1.5], 3, 2.2, Math.atan2(a.s[1], a.s[0]))); } });
    }
    /** A place on a strip of sheets that is in no opening: what a line to it points at. */
    function tipIn(a, u0, u1, s0, s1) { for (const g of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) for (const f of [0.5, 0.3, 0.7]) { const p = a.M(u0 + (u1 - u0) * f, s0 + (s1 - s0) * g); if (a.has(p) && !boxes.some((z) => within(z, ...p))) return p; } return a.M((u0 + u1) / 2, (s0 + s1) / 2); }
    /** Equal sheets side by side: "DK1  10 @ 914", and how long they are. */
    function band(a, g) {
      const k = rowOf.get(g.mark) || {}, over = overOf(a.made, g.mark), first = g.n > 1 ? `${g.mark}  ${g.n} @ ${lenText((g.u1 - g.u0) / g.n)}` : g.mark, L = [{ s: first, h: 2.5, bold: true }, { s: 'L = ' + lenText(k.len ?? g.s1 - g.s0), h: 2 }, ...(k.ripped ? [{ s: t('deck.plan.ripped', { w: lenText(k.wide) }), h: 2 }] : []), ...(over ? [{ s: t('deck.plan.over', { d: lenText(over) }), h: 2 }] : []), ...(k.site ? [{ s: t('clist.cut.site'), h: 2 }] : [])], F = [0.5, 0.42, 0.58, 0.33, 0.67, 0.25, 0.75, 0.17, 0.83, 0.1, 0.9], T = turns(a), middle = (g.u0 + g.u1) / 2, small = L.map((l) => ({ ...l, h: Math.min(2, l.h) }));
      const spots = F.flatMap((f) => (g.n > 2 ? [middle, g.u0 + (g.u1 - g.u0) * 0.3, g.u0 + (g.u1 - g.u0) * 0.7] : [middle]).flatMap((u) => T.map((v) => [a.M(u, g.s0 + (g.s1 - g.s0) * f), v]))), B = [[g.u0, g.s0], [g.u1, g.s0], [g.u1, g.s1], [g.u0, g.s1]].map((q) => a.M(...q)), on = (q) => a.on(q) && q.every((p) => within(B, ...p)), before = boxes.length, ok = [L, L.slice(0, 2), small, small.slice(0, 1)].some((l) => put(l, spots, on));
      if (ok) { const c = boxes[before].reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[1] / 4], [0, 0]), o = a.M(0, 0), at = ((c[0] - o[0]) * a.s[0] + (c[1] - o[1]) * a.s[1]) * n; if (g.n > 1) { const E = [a.M(g.u0, at), a.M(g.u1, at)]; draw(E, THIN); E.forEach((e, j) => { const d = j ? -1 : 1, q = [e, ...[1, -1].map((m) => [e[0] + a.u[0] * d * 2 + a.s[0] * m * 0.5, e[1] + a.u[1] * d * 2 + a.s[1] * m * 0.5])]; if (!boxes.some((z) => q.some((p) => within(z, ...p)))) { solid(q); boxes.push(boxAt([e[0] + a.u[0] * d, e[1] + a.u[1] * d], 2, 1, Math.atan2(a.u[1], a.u[0]))); } }); } return; }
      const tip = [tipIn(a, g.u0, g.u1, g.s0, g.s1)]; if (!lead(small, tip, 40) && !lead(small.slice(0, 1), tip)) lost.push(first);
    }

    /** All the chains: under the floor and to its right, and beside the decks that are turned. */
    function chains() {
      for (const [way, e, nrm, base] of [['h', [1, 0], [0, -1], X0[1]], ['v', [0, 1], [1, 0], X1[0]]]) { let off = 7; for (const row of m.C.rows[way]) { let deep = 0; for (const c of row) deep = Math.max(deep, chain(c.vals.map((v) => (way === 'h' ? M([v, 0])[0] : M([0, v])[1])), c.vals, (v, o) => (way === 'h' ? [v, base - o] : [base + o, v]), off, e, nrm, way, base)); off += far(6) + deep; } }
      const turned = new Map(); for (const c of m.C.own) (turned.get(c.a) || turned.set(c.a, []).get(c.a)).push(c);
      for (const [a, L] of turned) for (const k of ['u', 's']) {
        const C = L.filter((c) => c.k === k); if (!C.length) continue; const { vals } = C[0], more = C.length > 1 ? far(8.5) + 3 : 0, along = k === 'u' ? a.u : a.s, side = k === 'u' ? a.s : a.u, [lo, hi] = k === 'u' ? [a.s0, a.s1] : [a.u0, a.u1], at = (v, w) => (k === 'u' ? a.M(v, w) : a.M(w, v)), d = [-1, 1].find((w) => { const edge = w < 0 ? lo : hi, c = at((vals[0] + vals.at(-1)) / 2, edge), q = boxAt([c[0] + side[0] * w * (7 + more / 2), c[1] + side[1] * w * (7 + more / 2)], (vals.at(-1) - vals[0]) / n, 12 + more, Math.atan2(along[1], along[0])); return !list.some((z) => z !== a && (z.ring.some((p) => within(q, ...M(p))) || q.some((p) => within(z.ring.map(M), ...p)))); }); if (!d) { lost.push(t('deck.plan.dims', { name: a.name })); continue; }
        const o = at(0, d < 0 ? lo : hi); let off = 7; for (const c of C) off += far(6) + chain(c.vals.map((v) => v / n), c.vals, (v, w) => [o[0] + along[0] * v + side[0] * d * w, o[1] + along[1] * v + side[1] * d * w], off, along, [side[0] * d, side[1] * d], null, 0);
      }
    }
    /** One chain at `off` from its edge; at(v, off) is a place on paper. A figure without room between its ticks stands outside with a line to its span. → how much deeper it got by that */
    function chain(P, vals, at, off, e, nrm, way, from) {
      const h = dimStyle().h, a = readable(Math.atan2(e[1], e[0])), up = [-Math.sin(a), Math.cos(a)], R = way ? S.row(way, V) : { P: S.P, T: S.T, dimId: S.dimId, rec() {}, begin() {}, end() {} }, where1 = new Map(vals.map((v, k) => [v, P[k]])); let deep = 0; for (const r of runsOf(vals)) {
        const p = where1.get(r.a), q = where1.get(r.b), c = (p + q) / 2, each = `${r.n} x ${lenText(r.d)}`, room = Math.abs(q - p), say = r.n < 2 ? lenText(r.b - r.a) : textWidth(each + ' = ' + lenText(r.b - r.a), h) + 1.5 < room ? each + ' = ' + lenText(r.b - r.a) : each, w = textWidth(say, h) + 1, id = R.dimId(), dim = [id], thin = { ...kit.STYLE.thin, dim }; R.begin(way, from, 'd' + sigOf([r.b - r.a]));
        for (const v of [p, q]) { for (const l of cutBy(at(v, 1.2), at(v, off + 1.5), boxes)) { R.P(l, thin); ticks.push(l); } const [x, y] = at(v, off), f = [(e[0] + nrm[0]) * 0.9, (e[1] + nrm[1]) * 0.9]; R.P([[x - f[0], y - f[1]], [x + f[0], y + f[1]]], { w: 0.35, dim }); } leads.push([at(p, off), at(q, off)]); R.P([at(p, off), at(q, off)], { ...thin, ...(way ? { dimRec: dimRec(id, way, from, r.b - r.a, q - p) } : {}) });
        const text = (z) => { const b = boxAt(z, w, h * 1.25, a); if (!inside(b) || boxes.some((v) => meets(v, b))) return false; R.T(say, z[0] - up[0] * h * 0.36, z[1] - up[1] * h * 0.36, h, { align: 'center', dim, ...(a ? { rot: a } : {}) }); boxes.push(b); return true; }, line = at(c, off); let ok = w < room && text([line[0] + up[0] * (h * 0.63 + 0.5), line[1] + up[1] * (h * 0.63 + 0.5)]);
        for (let k = 0; k < 2 && !ok; k++) { const o = off + 2 + h * 0.63 + k * (h * 1.25 + 0.4); for (const v of steps(30, 1.5)) if (text(at(c + v, o))) { ok = true; deep = Math.max(deep, o + h * 0.63 - off - 1); const z = at(c + v, o - h * 0.63); for (const l of cutBy(line, z, boxes)) R.P(l, { ...THIN, dim }); break; } } if (!ok) lost.push(say); R.rec(Math.round(r.b - r.a)); R.end();
      }
      return deep;
    }
  }
  /** How far a sheet of this mark lies over the one beside it: a last strip too narrow to be fixed goes back over its neighbour by whole ribs. */
  function overOf(made, mark) { return Math.abs(made.laid.pieces.find((p) => p.back && of.get(pieceId(made, p)) === mark)?.back || 0); }
  function crossing(a, b, c, d) { const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0; }
  /** The beams and joists that lie under the deck, whether they hold it or not: their lines, in [x0, x1, y0, y1]. */
  function beamsIn(box) { const seen = new Set(), L = [], on = (b) => areas.some(({ made: { plane: { o, u, s } } }) => { const k = cross(u, s), f = Math.abs(dot(b.x, k)) * b.L > 5 ? null : flatOn(b, k, true), h = f ? dot(b.a.map((v, i) => v + f.c[i] - o[i]), k) : null; return h !== null && h >= -160 && h <= 30; }); for (const b of barsOf(built)) { if (!on(b)) continue; const q = inBox(b.a.slice(0, 2), b.b.slice(0, 2), box); if (!q) continue; const key = q.flat().map(Math.round).join(); if (!seen.has(key)) { seen.add(key); L.push(q); } } return L; }

  /* ---- tables: blocks of rows, [{ rows: [{ h, draw(S, x, y, w) }], head }], and sections, [{ h, draw(S, x, y, w, h) }] ---- */
  function words(s, bold = false, h = bold ? 2.6 : 2.2) { return { bold, h1: h, s, high: (w) => kit.wrapped(s, w, h * (bold ? 1.06 : 1)).length * h * 1.5 + (bold ? 0.6 : 0.4), draw(S, x, y, w) { for (const l of kit.wrapped(s, w, h * (bold ? 1.06 : 1))) { y -= h * 1.2; S.T(l, x, y, h, { bold }); y -= h * 0.3; } } }; }
  function notes(list, { lost, first, ways, counted }) {
    const bare = list.filter((a) => a.bare), N = new Map(); for (const s of lost) N.set(s, (N.get(s) || 0) + 1);
    return { rows: [words(t('deck.unchecked'), true), ...(bare.length ? [words((bare.length < areas.length || list.length < areas.length ? bare.map((a) => a.name).join(', ') + ': ' : '') + t('deck.nofix'), true)] : []), ...(lost.length ? [words(t('cdwg.no-room', { list: [...N].sort((a, b) => byWord(a[0], b[0])).map(([s, n]) => (n > 1 ? s + ' (' + n + ')' : s)).join('; ') }), true)] : []), ...(first ? [words(t('deck.plan.start'))] : []), ...(ways ? [words(t('deck.plan.way'))] : []), ...(counted ? [words(t('deck.plan.studs.how')), ...edges.kinds(list).map((s) => words(s))] : [])] };
  }
  function heightOf(b, w) { return b.rows.reduce((v, r) => v + r.high(w), 0) + 3; }
  /** Blocks one under the other in these columns [x, top, wide, high]; a long one goes on in the next with its heading once more. → what has no room */
  function flow(S, list, cols) {
    const left = []; let k = 0, y = cols[0][1], fresh = true; const next = () => { k++; fresh = true; if (k < cols.length) y = cols[k][1]; return k < cols.length; }; for (let j = 0; j < list.length; j++) {
      const b = list[j]; if (k >= cols.length) { left.push(b); continue; } const bottom = () => cols[k][1] - cols[k][3];
      if (b.draw) { if (y - GAP - 4 < bottom() && (fresh || !next())) { left.push(b); continue; } const [x, , w] = cols[k]; b.draw(S, x, y, Math.min(w, 92), GAP); y -= GAP + 5; fresh = false; continue; }
      const head = b.head || [], rows = [...b.rows]; while (rows.length) {
        const [x, , w] = cols[k], lead = [...head, rows[0]].reduce((v, r) => v + r.high(w), 0); if (y - lead < bottom() && !fresh) { if (!next()) break; continue; } if (y - lead < bottom() && fresh && cols[k][3] > lead) { if (!next()) break; continue; }
        for (const r of head) { r.draw(S, x, y, w); y -= r.high(w); } do { const r = rows.shift(); r.draw(S, x, y, w); y -= r.high(w); fresh = false; } while (rows.length && y - rows[0].high(w) >= bottom()); if (rows.length && !next()) break;
      }
      y -= 3; if (rows.length) left.push({ ...b, rows });
    }
    return left;
  }
  function tables(list) { return [sheetsTable(list), fastening(list), ...concrete(list)]; }
  function sheetsTable(list) {
    const N = new Map(); for (const a of list) for (const p of a.made.laid.pieces) { const k = of.get(pieceId(a.made, p)); N.set(k, (N.get(k) || 0) + 1); }
    const at = [0, 0.24, 0.44, 0.63, 1], align = ['left', 'right', 'right', 'right', 'right'], wide = [0.14, 0.11, 0.19, 0.18, 0.35], cells = (L, bold, tail = '') => ({ high: (w) => Math.max(...L.map((s, k) => kit.wrapped(s, w * wide[k], 2.3).length)) * 3.3 + (tail ? kit.wrapped(tail, w - 6, 2).length * 3 : 0) + 0.5, draw(S, x, y, w) { const n = Math.max(...L.map((s, k) => { const q = kit.wrapped(s, w * wide[k], 2.3); q.forEach((l, j) => S.T(l.trim(), x + at[k] * w, y - 2.6 - j * 3.3, 2.2, { align: align[k], bold })); return q.length; })); if (tail) kit.wrapped(tail, w - 6, 2).forEach((l, j) => S.T(l, x + 4, y - n * 3.3 - 2.2 - j * 3, 2)); if (bold) S.P([[x, y - n * 3.3 - 0.3], [x + w, y - n * 3.3 - 0.3]], THIN); } });
    const kg = (v) => (v === null || v === undefined ? t('cover.none') : weightText(v, 1)), rows = [...N].sort((a, b) => byWord(a[0], b[0])).map(([m, n]) => { const k = rowOf.get(m); return { m, n, k, kg: k.metre === null || k.metre === undefined ? null : k.metre * k.len / 1000 * n }; }), sum = rows.some((r) => r.kg === null) ? null : rows.reduce((v, r) => v + r.kg, 0);
    return { head: [words(t('cdwg.table'), true), cells([t('cdwg.h.mark'), t('cdwg.h.n'), t('cdwg.h.len'), t('cdwg.h.wide'), headText(t('clist.c.kg'))], true)], rows: [...rows.map((r) => cells([r.m, String(r.n), lenText(r.k.len), lenText(r.k.wide), kg(r.kg)], false, [r.k.ripped ? t('deck.plan.ripped', { w: lenText(r.k.wide) }) : '', ...list.map((a) => overOf(a.made, r.m)).filter(Boolean).slice(0, 1).map((d) => t('deck.plan.over', { d: lenText(d) })), r.k.cuts?.length ? t('clist.cut.notch') : '', r.k.site ? t('clist.cut.site') : ''].filter(Boolean).join(', '))), cells([t('rep.total'), String(rows.reduce((v, r) => v + r.n, 0)), '', '', kg(sum)], true)] };
  }
  function fastening(list) {
    const rows = []; for (const a of list) {
      const L = fixingSays(a.made), same = rows.find((r) => a.bare && r.bare); if (same) same.names.push(a.name); else rows.push({ bare: a.bare, names: [a.name], L });
    }
    return { head: [words(t('deck.plan.fastening'), true)], rows: rows.flatMap((r) => [words(r.names.join(', '), false, 2.3), ...r.L.map((s) => words(s))]) };
  }
  function concrete(list) {
    const ids = [...new Set(list.map((a) => a.slab?.id).filter(Boolean))]; if (!ids.length) return []; const v = concreteVolumes(state, built, null), R = ids.map((id) => v?.rows.find((r) => r.ids.includes(id))).filter(Boolean); if (!R.length) return [];
    return [{ head: [words(t('deck.plan.concrete'), true)], rows: R.map((r) => words(t(r.solid ? 'deck.plan.concrete.solid' : 'deck.plan.concrete.row', { name: r.name, v: cutText(r.net) }))) }];
  }

  /** The sections this floor needs: slab and deck of each shape and depth, the joint of two sheets on a beam, and their side lap. */
  function sections(list) {
    const seen = new Set(), L = [], say = (Q, x, y, w, h, name, k, lines) => { Q.toView(null); Q.T(name + '   ' + kit.ratio(k), x, y - 3, 2.5, { bold: true }); let v = y - h + lines.length * 3 - 1.5; for (const s of lines) { Q.T(s, x, v, 2.1); v -= 3; } }, once = (k) => !seen.has(k) && seen.add(k), ribs = (a) => t('cdwg.s.ribs', { p: lenText(a.made.shape.pitch), d: lenText(a.made.shape.depth) }), rough = (a) => (shapeProfile(a.made.shape).rough ? [t('cdwg.rough')] : []);
    const fold = (Q, shape, from, wide, X, Y, up = 0) => { for (const [a, b, c, d] of foldsOf(shape, from, wide)) Q.P([[X(a), Y(b) + up], [X(c), Y(d) + up]], { w: 0.45 }); };
    for (const a of list) {
      const { made } = a, s = made.shape, D = s.depth, mesh = a.slab?.mesh?.top || null, T = a.slab?.t ?? D, stud = edges?.stud(a) || null; if (!once('slab|' + [made.w.shape, s.cover, a.slab?.t, JSON.stringify(mesh?.type || 0), a.slab?.cover?.top, ...(stud ? [stud.text] : [])])) continue;
      L.push({ draw(Q, x, y, w, h) {
        const wide = Math.min(s.cover, Math.max(250, Math.min(600, s.pitch * 1.5))), lines = [...[[a.own?.name, ...(a.slab ? [t('deck.above', { d: tenthText(a.above) })] : [])].filter(Boolean).join('. '), ribs(a), ...rough(a), ...(mesh ? [t('deck.plan.mesh', { name: mesh.type?.name || '', d: lenText(a.slab.cover.top) })] : []), ...(stud ? [stud.text] : [])].flatMap((q) => kit.wrapped(q, w, 2.1))], high = h - 7 - lines.length * 3, k = sheetScale('details', Math.max(kit.pickScale(wide, w - 18), kit.pickScale(T, high - 2))), x0 = x + 17, yb = y - 6 - high / 2 - T / k / 2, X = (v) => x0 + v / k, Y = (v) => yb + v / k; Q.toView('deck:slab', k);
        fold(Q, s, 0, wide, X, Y); if (stud) stud.draw(Q, X, Y, s.pitch < wide - 40 ? s.pitch : 0); if (a.slab) { Q.P([[X(0), Y(T)], [X(wide), Y(T)]], { w: 0.35 }); for (const v of [0, wide]) Q.P([[X(v), Y(0)], [X(v), Y(T)]], THIN); if (mesh) { const m = T - a.slab.cover.top, q = mesh.type || {}; Q.P([[X(0), Y(m)], [X(wide), Y(m)]], { w: 0.25 }); for (let v = (q.pL || 150) / 2; v < wide; v += q.pL || 150) Q.C([X(v), Y(m) - 0.5], 0.4, { w: 0.18, fill: true }); } }
        Q.chainV(a.slab && T > D + 1 ? [0, D, T] : [0, D], Y, X(0) - 4, X(0) - 1, -5, 'deck:slab'); say(Q, x, y, w, h, t(a.slab ? 'deck.plan.d.slab' : 'deck.plan.d.deck'), k, lines);
      } });
    }
    if (edges) L.push(...edges.sections(list, say));
    for (const a of list) {
      const j = a.made.laid.joints.find((q) => a.made.supports.some((z) => Math.abs(z.s - q.s) < 1)) || a.made.laid.joints[0], s = a.made.shape, T = a.slab?.t ?? s.depth; if (!j || !once('butt|' + [a.made.w.shape, T])) continue; const b = a.made.supports.find((z) => Math.abs(z.s - j.s) < 1), f = b?.width || 0;
      L.push({ draw(Q, x, y, w, h) {
        const lines = kit.wrapped(t('cdwg.s.butt'), w, 2.1), high = h - 16 - lines.length * 3, wide = Math.max(300, f * 1.6), k = sheetScale('details', Math.max(kit.pickScale(wide, w - 4), kit.pickScale(T + 60, high))), cx = x + w / 2, yb = y - 15 - high / 2 - (T - 60) / k / 2, X = (v) => cx + v / k, Y = (v) => yb + v / k; Q.toView('deck:butt', k); for (const d of [-1, 1]) { Q.P([[X(d * wide / 2), Y(0)], [X(0) + d * 0.3, Y(0)], [X(0) + d * 0.3, Y(s.depth)], [X(d * wide / 2), Y(s.depth)]], { w: 0.4 }); }
        if (a.slab) Q.P([[X(-wide / 2), Y(T)], [X(wide / 2), Y(T)]], { w: 0.35 }); if (f) { Q.P([[X(-f / 2), Y(0) - 0.3], [X(f / 2), Y(0) - 0.3], [X(f / 2), Y(-12) - 0.3], [X(-f / 2), Y(-12) - 0.3]], { w: 0.25, closed: true }); for (const d of [-4, 4]) Q.P([[X(d), Y(-12) - 0.3], [X(d), Y(-60)]], { w: 0.25 }); Q.chainH([-f / 2, 0, f / 2], X, Y(T) + 4, Y(T) + 1, 5, 'deck:butt'); } say(Q, x, y, w, h, t('cdwg.d.butt'), k, lines);
      } });
    }
    for (const a of list) {
      const s = a.made.shape, d = a.made.w.deck?.sideEvery || 0; if (a.made.laid.columns < 2 || !once('side|' + [a.made.w.shape, d])) continue;
      L.push({ draw(Q, x, y, w, h) {
        const lines = [everySays(a.made), ...rough(a)].flatMap((q) => kit.wrapped(q, w, 2.1)), high = h - 7 - lines.length * 3, reach = Math.min(s.cover, Math.max(100, Math.min(300, s.pitch * 0.9))), k = sheetScale('details', Math.max(kit.pickScale(2 * reach, w - 4), kit.pickScale(s.depth, high - 4))), cx = x + w / 2, yb = y - 6 - high / 2 - s.depth / k / 2, X = (v) => cx + v / k, Y = (v) => yb + v / k; Q.toView('deck:side', k);
        fold(Q, s, s.cover - reach, reach, (v) => X(v - reach), Y, 0.7); fold(Q, s, 0, reach, X, Y); const e = foldsOf(s, 0, 1)[0]?.[1] || 0; Q.P([[X(0), Y(e) + 0.7], [X(0) + Math.max(1.5, 20 / k), Y(e) + 0.7]], { w: 0.45 }); say(Q, x, y, w, h, t('cdwg.d.side'), k, lines);
      } });
    }
    return L;
  }
}
