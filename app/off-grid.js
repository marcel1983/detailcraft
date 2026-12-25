/* SPDX-License-Identifier: Apache-2.0 */
/**
 * off-grid.js — on a plan or an elevation, how far from its grid lines a piece stands that is on none of them: what the erector sets it out by. No DOM.
 * drawings.js asks for it where the project has further grids (grids.js) or its mark rules say where each piece goes (`loc`), and where its sheets say so (the word 'spots' of sheet-says.js); the
 * sheets of any other model stay as they were.
 *
 *   wantsOffGrid(state, marks)
 *   hasLines(state)            has any of its grids lines both ways: without them there is nothing to measure from
 *   offOnPlan(state, prims, whole, z) → [DIM] · offOnElevation(E, prims, whole) → [DIM]   in the view's mm. prims: drawings.js gaContent. whole, by the word 'spots': (part) → does it count beside beams,
 *                              columns and braces, as a beam made of plates does. Then one that leans over 1 mm, or is rolled to an arc, is set out by its two ends: one figure for all of it would not be true.
 *                              A piece a plan shows cut through is set out where it passes z, the level of the plan; those that lean are also in `leans` of the list: [{ id, at: that place }]
 *                              The ends are those of its line in the model (whole.line(part) → [start, end]), not of the cut steel. A brace that rises along a grid line is set out on the elevation there; any other
 *                              is not drawn, for no elevation need show it, but is in `rising` of a plan's list: [id]
 *     DIM = { vals, U, at(v, w) → [x, y], lo, hi, piece: [ids] }        vals along U: from a grid line past the pieces beside each other to the next line, drawn somewhere from w = lo to hi
 *   drawOffGrid(S, kit, dims, M, prims, strict) → [DIM] not drawn     in the freest place of each; what is too short to be drawn at this scale is left out (its place is in the tables), and with
 *                              `strict` also what would go over other words: then it is drawn after the marks, and they stay where they are
 *   offNote({ state, built }, dims, prims, leans)     those in words: each piece by its mark and its place on the grid
 *   riseNote({ state, built }, ids, prims)   the braces no elevation may show, by their places
 *   leanNote({ state }, leans, prims)     that the distances of these pieces are the ones at the level of the plan
 *
 * Pieces beside each other between the same two lines are one chain. One that runs along no line is set out by its two ends, each from the nearest line of each direction.
 */
import { gridsOf, gridLocal, gridPoint, gridWays } from './grids.js';
import { gridFor, placeOf } from './site-places.js';
import { dot, sub, toWorld } from './geom.js';
import { rolledPoint } from './curve.js';
import { t } from './i18n.js';
import { dimStyle, lenText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { cadDim } from './cad-dim.js';
import { isColumn } from './marked-end.js';
import { lineOf } from './plan-says.js';

const ON = 0.5, ALONG = 0.02, SHORT = 1.2, ASIDE = [7, 11, 15], NEAR = 150, PLACES = [0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8];   // mm; how far from its direction a piece may lean and still run along it; paper mm
const byAt = (list) => [...new Set(list.map((g) => g.at))].sort((a, b) => a - b), nearest = (ats, v) => ats.reduce((m, a) => (Math.abs(a - v) < Math.abs(m - v) ? a : m));
export const wantsOffGrid = (state, marks) => !!state.moreGrids?.length || !!marks.byRule?.loc;

export const hasLines = (state) => gridsOf(state).some((G) => G.x.length && G.y.length);

/** items: [{ at, lo, hi, id }] pieces along the lines `ats`. The chains that say where those off the lines are. */
function chains(ats, items, more) {
  const bays = new Map(), out = [];
  for (const q of items) {
    if (!ats.length || ats.some((a) => Math.abs(a - q.at) <= ON)) continue;
    const i = ats.findIndex((a) => a > q.at); if (!bays.has(i)) bays.set(i, []); bays.get(i).push(q);
  }
  for (const [i, list] of bays) {
    const groups = [];
    for (const q of list.sort((a, b) => b.hi - b.lo - (a.hi - a.lo) || a.at - b.at)) {   // those beside each other, the longest first
      const g = groups.find((x) => Math.min(x.hi, q.hi) - Math.max(x.lo, q.lo) >= Math.max(0, Math.min(x.hi - x.lo, q.hi - q.lo) * 0.5) - ON);
      if (g) { g.lo = Math.max(g.lo, q.lo); g.hi = Math.min(g.hi, q.hi); g.list.push(q); } else groups.push({ lo: q.lo, hi: q.hi, list: [q] });
    }
    const said = [];
    for (const g of groups.sort((a, b) => b.list.length - a.list.length || a.lo - b.lo)) {
      const own = [...new Set(g.list.map((q) => Math.round(q.at * 100) / 100))].sort((a, b) => a - b).filter((v, k, l) => !k || v - l[k - 1] > ON);
      if (own.every((v) => said.some((w) => Math.abs(v - w) <= ON))) continue;   // the same line of pieces farther along
      said.push(...own);
      const lo = i < 0 ? ats[ats.length - 1] : ats[i - 1], hi = i > 0 ? ats[i] : i === 0 ? ats[0] : undefined;
      out.push({ vals: [...(lo === undefined ? [] : [lo]), ...own, ...(hi === undefined ? [] : [hi])], lo: g.lo, hi: g.hi, piece: g.list.map((q) => q.id), ...more });
    }
  }
  return out;
}
/** The middle line of the steel beside a place on the member's line; of a rolled one and of a double angle, whose part is one of the two, that place. */
const tip = (p, e) => (p.curve || p.bends || p.pair ? e : toWorld(p.frame, dot(sub(e, p.frame.o), p.frame.x), 0, 0, p.voff || 0));
/** Where the middle line of a piece that stands passes a level: its end where it does not reach it. */
function atLevel(p, [a, b], z) {
  if (p.curve) { const at = (x) => rolledPoint(p, x, 0, 0); let lo = 0, hi = p.length; if (at(lo)[2] > at(hi)[2]) [lo, hi] = [hi, lo]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m)[2] < z) lo = m; else hi = m; } return at(hi); }
  const k = Math.min(1, Math.max(0, (z - a[2]) / (b[2] - a[2] || 1))); return a.map((v, i) => v + (b[i] - v) * k);
}
const apart = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), rises = (p) => p.type === 'brace' && Math.abs(p.end[2] - p.start[2]) > apart(p.start, p.end) * ALONG;
/** The pieces a view shows with a mark: [{ part, a, b, ends }] their middle line there; a = b for one seen on end; ends: those of the member, in the building. */
function piecesOf(prims, P, whole = null) {
  const seen = new Set(), out = [];
  for (const q of prims) {
    if (!q.tag || !q.part || seen.has(q.part.id) || !(['beam', 'column', 'brace'].includes(q.part.type) || whole?.(q.part))) continue; seen.add(q.part.id);
    const p = q.part, ends = whole ? (whole.line?.(p) || [p.start, p.end]).map((e) => tip(p, e)) : [p.start, p.end];
    if (q.section) { const s = P.z === undefined ? null : atLevel(p, ends, P.z), c = P(s || p.start); out.push({ part: p, a: c, b: c, ends: s ? [s] : ends, ...(s && (p.curve || apart(...ends) > 1) ? { leans: s } : {}) }); }
    else if (q.along && (whole || !(P.plan && rises(p)))) { const [a, b] = whole && p.pair ? ends.map(P.to) : q.along; out.push({ part: p, a, b, ends, ...(whole && p.curve ? { bent: true } : {}) }); }   // a brace that rises is set out on its elevation
  }
  return out;
}

const runs = (off, long, whole) => off <= (whole ? Math.min(1, long) : long * ALONG);   // does it run along the lines
export function offOnPlan(state, prims, whole = null, z = 0) {
  const at = (a) => [a[0], a[1]]; at.plan = true; at.to = at; if (whole) at.z = z; const by = new Map(), out = []; out.leans = []; out.rising = [];
  for (const q of piecesOf(prims, at, whole)) { if (q.leans) out.leans.push({ id: q.part.id, at: q.leans }); const G = gridFor(state, q.part.start, q.part.end); if (!by.has(G.id)) by.set(G.id, { G, list: [] }); by.get(G.id).list.push(q); }
  for (const { G, list } of by.values()) {
    const X = byAt(G.x), Y = byAt(G.y); if (!X.length || !Y.length) continue;
    if (G.kind === 'radial') { const up = list.filter((q) => rises(q.part) && q.a !== q.b); out.rising.push(...up.filter((q) => !onLine(G, X, Y, q.ends)).map((q) => q.part.id)); radial(G, X, Y, list.filter((q) => !up.includes(q)), out); continue; }
    const { U, W } = gridWays(G), alongX = { U, at: (v, w) => gridPoint(G, v, w) }, alongY = { U: W, at: (v, w) => gridPoint(G, w, v) }, acrossX = [], acrossY = [], ends = [];
    const both = (tips, id, p, q) => { for (const e of tips) ends.push({ e: gridLocal(G, e), id, from: (p[1] + q[1]) / 2, side: (p[0] + q[0]) / 2 }); };
    for (const { part, a, b, bent, ends: tips } of list) {
      const p = gridLocal(G, a), q = gridLocal(G, b), d = [Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])], id = part.id, span = (i) => ({ lo: Math.min(p[i], q[i]), hi: Math.max(p[i], q[i]) });
      if (a === b) { acrossX.push({ at: p[0], ...span(1), id }); acrossY.push({ at: p[1], ...span(0), id }); }
      else if (whole && rises(part)) { if (!onLine(G, X, Y, tips)) out.rising.push(id); }
      else if (whole && isColumn(part)) both(tips, id, p, q);   // where each of its ends is
      else if (!bent && runs(d[0], d[1], whole)) acrossX.push({ at: (p[0] + q[0]) / 2, ...span(1), id });
      else if (!bent && runs(d[1], d[0], whole)) acrossY.push({ at: (p[1] + q[1]) / 2, ...span(0), id });
      else both(tips, id, p, q);
    }
    out.push(...chains(X, acrossX, alongX), ...chains(Y, acrossY, alongY));
    const said = new Set();
    for (const { e: [s, w], id, from, side } of ends) for (const [v, o, l, dir, away] of [[s, w, X, alongX, w - from], [w, s, Y, alongY, s - side]]) {
      const g = nearest(l, v), key = [dir === alongX, g, Math.round(v), Math.round(o)].join(); if (Math.abs(g - v) <= ON || said.has(key)) continue; said.add(key);
      out.push({ vals: g < v ? [g, v] : [v, g], lo: o, hi: o, point: away < 0 ? -1 : 1, piece: [id], ...dir });
    }
  }
  return out;
}
/** Does a piece from one of these places to the other stand over a line of the grid that runs straight, so that there is an elevation that shows it, or go from crossing to crossing. */
function onLine(G, X, Y, tips) {
  const spin = (q) => (G.kind === 'radial' ? q[1] * Math.PI / 180 : 1), at = (ats, v, k) => ats.some((g) => Math.abs(v - g) * k <= ON); if (tips.every((e) => { const q = gridLocal(G, e); return at(X, q[0], spin(q)) && at(Y, q[1], 1); })) return true;
  const l = tips.map((e) => gridLocal(G, e)), on = (ats, i, k = () => 1) => ats.some((g) => l.every((q) => Math.abs(q[i] - g) * k(q) <= ON));
  return G.kind === 'radial' ? on(X, 0, (q) => q[1] * Math.PI / 180) : on(X, 0) || on(Y, 1);
}
/** Round a center: how far an end is from the nearest ray, square to it, and from the nearest ring. */
function radial(G, X, Y, list, out) {
  const said = new Set();
  for (const { part, ends } of list) for (const e of ends.length > 1 && ends[0][0] === ends[1][0] && ends[0][1] === ends[1][1] ? [ends[0]] : ends) {
    const [s, r] = gridLocal(G, e); if (r < 1) continue;
    const ray = nearest(X, s), off = r * Math.sin((s - ray) * Math.PI / 180), foot = r * Math.cos((s - ray) * Math.PI / 180), ring = nearest(Y, r), a = (G.turn + ray) * Math.PI / 180, b = (G.turn + s) * Math.PI / 180, id = part.id;
    const put = (key, d) => { if (!said.has(key)) { said.add(key); out.push({ piece: [id], point: 1, lo: 0, hi: 0, ...d }); } };
    if (Math.abs(off) > ON) { const n = [-Math.sin(a), Math.cos(a)], c = [G.at[0] + foot * Math.cos(a), G.at[1] + foot * Math.sin(a)]; put(['ray', ray, Math.round(off), Math.round(foot)].join(), { vals: off > 0 ? [0, off] : [off, 0], U: n, at: (v, w) => [c[0] + n[0] * v - Math.cos(a) * w, c[1] + n[1] * v - Math.sin(a) * w] }); }
    if (Math.abs(r - ring) > ON) { const n = [Math.cos(b), Math.sin(b)]; put(['ring', ring, Math.round(r), Math.round(s * 100)].join(), { vals: r > ring ? [ring, r] : [r, ring], U: n, at: (v, w) => [G.at[0] + n[0] * v - n[1] * w, G.at[1] + n[1] * v + n[0] * w] }); }
  }
}

/**
 * E: { cross, rows, to } lines that stand upright and that lie level in the view, as elevations.js gives them; to(p): a place of the building in the view; at: where the plane is, toward the viewer; leans: it is not upright.
 * On a plane that leans only what lies on it (NEAR) is set out: a beam a story below is seen through it, not at its distance.
 */
export function offOnElevation(E, prims0, whole = null) {
  const prims = E.leans ? prims0.filter((q) => q.depth && Math.max(q.depth[0] - E.at, E.at - q.depth[1]) <= NEAR) : prims0;
  const X = byAt(E.cross || []), Y = byAt(E.rows || []), up = [], level = [], ends = [], said = new Set();
  for (const { part, a, b, bent, ends: tips } of piecesOf(prims, Object.assign(() => null, { to: E.to }), whole)) {
    if (!a) continue;
    const d = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])], span = (i) => ({ lo: Math.min(a[i], b[i]), hi: Math.max(a[i], b[i]), id: part.id });
    const own = whole && (rises(part) || isColumn(part)), stands = runs(d[0], d[1], whole);   // a beam that is aslant or runs along no line is set out on the plan
    if (bent && (own || E.leans) || own && !stands && !(E.leans && runs(d[1], d[0], whole))) {
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const e of tips.map(E.to)) for (const [i, l] of [[0, X], [1, Y]]) {
        if (!l.length) continue; const v = e[i], o = e[1 - i], g = nearest(l, v), key = [i, g, Math.round(v), Math.round(o)].join(); if (Math.abs(g - v) <= ON || said.has(key)) continue; said.add(key);
        ends.push({ vals: g < v ? [g, v] : [v, g], lo: o, hi: o, point: o < mid[1 - i] ? -1 : 1, piece: [part.id], U: i ? [0, 1] : [1, 0], at: i ? (n, w) => [w, n] : (n, w) => [n, w] });
      }
    } else if (stands) up.push({ at: (a[0] + b[0]) / 2, ...span(1) }); else if (runs(d[1], d[0], whole)) level.push({ at: (a[1] + b[1]) / 2, ...span(0) });
  }
  return [...chains(X, up, { U: [1, 0], at: (v, w) => [v, w] }), ...chains(Y, level, { U: [0, 1], at: (v, w) => [w, v] }), ...ends];
}

const meets = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
/** Does a piece run along the row, on it or so close that its two edges and the texts would mix? (paper mm) */
const runsBy = (l, a, u, long) => { const to = (p) => [(p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], (p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1]], p = to(l.a), q = to(l.b); return Math.abs(p[1]) < 4 && Math.abs(q[1]) < 4 && Math.max(p[0], q[0]) > 1 && Math.min(p[0], q[0]) < long - 1; };
export function drawOffGrid(S, kit, dims, M, prims, strict = false) {
  const left = [], H = dimStyle().h, lines = prims.filter((q) => q.along).map((q) => ({ id: q.part?.id, a: M(q.along[0]), b: M(q.along[1]) }));
  for (const D of dims) {
    const o = M(D.at(D.vals[0], D.lo)), z = M(D.at(D.vals[D.vals.length - 1], D.lo)), long = Math.hypot(z[0] - o[0], z[1] - o[1]), k = long / (D.vals[D.vals.length - 1] - D.vals[0]);
    if (D.vals.some((v, i) => i && (v - D.vals[i - 1]) * k < SHORT) || !(long > 0)) { left.push(D); continue; }
    const u = [(z[0] - o[0]) / long, (z[1] - o[1]) / long], n = [-u[1], u[0]]; let rot = Math.atan2(u[1], u[0]); if (rot > Math.PI / 2 + 1e-6) rot -= Math.PI; else if (rot <= -Math.PI / 2 + 1e-6) rot += Math.PI;
    const up = [-Math.sin(rot), Math.cos(rot)], texts = D.vals.slice(1).map((v, i) => { const s = lenText(v - D.vals[i]), w = textWidth(s, H), room = (v - D.vals[i]) * k; return { s, w, room, mid: ((v + D.vals[i]) / 2 - D.vals[0]) * k }; });
    const ends = []; for (const q of texts) { let r = 0; while (ends[r] > q.mid - q.w / 2 - 0.6) r++; ends[r] = q.mid + q.w / 2; q.lift = r * (H + 0.6); }   // too close: one row higher
    const place = (base, aside) => {   // the row through `base`, moved aside
      const at = (d, l = 0) => [base[0] + u[0] * d + n[0] * aside + up[0] * l, base[1] + u[1] * d + n[1] * aside + up[1] * l], a = at(0), b = at(long);
      const boxes = texts.map((q) => kit.textBox(q.s, ...at(q.mid, 0.8 + q.lift), H, { align: 'center', rot }));
      return { at, a, b, boxes, aside, cost: boxes.filter((x) => !S.open(x)).length * 4 + lines.filter((l) => meets(a, b, l.a, l.b) && !D.piece.includes(l.id)).length * 2 + lines.filter((l) => runsBy(l, a, u, long)).length * 6, free: () => boxes.every((x) => S.open(x)) && !S.taken.some((x) => meets(a, b, [x.x0, x.y0], [x.x1, x.y1]) || meets(a, b, [x.x0, x.y1], [x.x1, x.y0])) };
    };
    const spots = D.point ? ASIDE.flatMap((v) => { const s = Math.sign(n[0] * (M(D.at(D.vals[0], D.lo + 1000))[0] - o[0]) + n[1] * (M(D.at(D.vals[0], D.lo + 1000))[1] - o[1])) * D.point; return [place(o, v * s), place(o, -v * s)]; })
      : D.hi - D.lo < 1 ? ASIDE.flatMap((v) => [place(o, v), place(o, -v)]) : (strict ? [...PLACES, 0.12, 0.88, 0.06, 0.94] : PLACES).map((f) => place(M(D.at(D.vals[0], D.lo + (D.hi - D.lo) * f)), 0));
    const able = strict ? spots.filter((q) => q.free()) : spots; if (!able.length) { left.push(D); continue; }
    const best = able.reduce((m, q) => (q.cost < m.cost ? q : m)), thin = kit.STYLE.thin;
    S.mark('off', [...D.piece].sort().join(' '), best.a, () => S.as('dim', () => {
      const ids = S.cadDims(texts.length), at = D.vals.map((v) => best.at((v - D.vals[0]) * k)), side = Math.sign(best.aside) * 1.5, foot = D.vals.map((v) => { const p = M(D.at(v, D.lo)); return [p[0] + n[0] * side, p[1] + n[1] * side]; });   // in a CAD file each space is a dimension
      if (best.aside) for (const [p, e, j] of [[o, best.a, 0], [z, best.b, ids.length - 1]]) { const l = Math.sign(best.aside); S.P([[p[0] + n[0] * l * 1.5, p[1] + n[1] * l * 1.5], [e[0] + n[0] * l * 1.5, e[1] + n[1] * l * 1.5]], { ...thin, cd: [ids[j]] }); }
      S.P([best.a, best.b], { ...thin, cd: ids, cdRec: ids.map((_, i) => cadDim(D.vals[i + 1] - D.vals[i], [at[i], at[i + 1]], best.aside ? [foot[i], foot[i + 1]] : [at[i], at[i + 1]])) });
      for (const [j, v] of D.vals.entries()) { const p = best.at((v - D.vals[0]) * k), c = [Math.cos(rot + Math.PI / 4) * 1.27, Math.sin(rot + Math.PI / 4) * 1.27]; S.P([[p[0] - c[0], p[1] - c[1]], [p[0] + c[0], p[1] + c[1]]], { w: 0.35, cd: ids.slice(Math.max(0, j - 1), j + 1) }); }
      texts.forEach((q, i) => { S.T(q.s, ...best.at(q.mid, 0.8 + q.lift), H, { align: 'center', rot, cd: [ids[i]] }); S.taken.push(best.boxes[i]); S.dims.push({ dir: 'a', value: Math.round(D.vals[i + 1] - D.vals[i]), view: 'off-grid' }); });
    }));
  }
  return left;
}
const NAMED = 6, tagsOf = (prims) => new Map(prims.filter((q) => q.tag && q.part).map((q) => [q.part.id, q.tag]));
/** The place of a piece on the grid; of one that leans a little, of each end: one name for both would not be true. */
function whereIs(X, p) {
  const { state } = X, [a, b] = lineOf(X, p), far = apart(a, b), foot = a[2] <= b[2] ? [a, b] : [b, a];
  return far > 1 && far < Math.abs(b[2] - a[2]) * ALONG ? foot.map((e) => placeOf(state, e, e)).join(' – ') : placeOf(state, a, b);
}
export function offNote(X, dims, prims, leans = []) {
  const tag = tagsOf(prims), all = [...new Set(dims.flatMap((d) => d.piece))].map((id) => { const l = leans.find((q) => q.id === id); return tag.get(id) + ' ' + (l ? placeOf(X.state, l.at, l.at) : whereIs(X, X.built.byId.get(id))); });
  return t(all.length > NAMED ? 'sheet.spots.more' : 'sheet.spots.out', { list: all.slice(0, NAMED).join('; '), n: all.length - NAMED });
}
export function riseNote(X, ids, prims) {
  const tag = tagsOf(prims), all = ids.map((id) => tag.get(id) + ' ' + whereIs(X, X.built.byId.get(id)));
  return t(all.length > NAMED ? 'sheet.spots.rise-more' : 'sheet.spots.rise', { list: all.slice(0, NAMED).join('; '), n: all.length - NAMED });
}
export function leanNote({ state }, leans, prims) {
  const tag = tagsOf(prims), all = [...new Set(leans.map((q) => tag.get(q.id) + ' ' + placeOf(state, q.at, q.at)))];
  return t(all.length > NAMED ? 'sheet.spots.leans-more' : 'sheet.spots.leans', { list: all.slice(0, NAMED).join('; '), n: all.length - NAMED });
}
