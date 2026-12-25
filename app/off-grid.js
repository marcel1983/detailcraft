/* SPDX-License-Identifier: Apache-2.0 */
/**
 * off-grid.js — on a plan or an elevation, how far from its grid lines a piece stands that is on none of them: what the erector sets it out by. No DOM.
 * drawings.js asks for it where the project has further grids (grids.js) or its mark rules say where each piece goes (`loc`), and where its sheets say so (the word 'spots' of sheet-says.js); the
 * sheets of any other model stay as they were.
 *
 *   wantsOffGrid(state, marks)
 *   hasLines(state)            has any of its grids lines both ways: without them there is nothing to measure from
 *   offOnPlan(state, prims, whole) → [DIM] · offOnElevation(E, prims, whole) → [DIM]   whole, by the word 'spots': (part) → does it count beside beams, columns and braces, as a beam made of
 *                              plates does. Then one that leans over 1 mm, or is rolled to an arc, is set out by its two ends: one figure for all of it would not be true          in the view's mm. prims: drawings.js gaContent
 *     DIM = { vals, U, at(v, w) → [x, y], lo, hi, piece: [ids] }        vals along U: from a grid line past the pieces beside each other to the next line, drawn somewhere from w = lo to hi
 *   drawOffGrid(S, kit, dims, M, prims, strict) → [DIM] not drawn     in the freest place of each; what is too short to be drawn at this scale is left out (its place is in the tables), and with
 *                              `strict` also what would go over other words: then it is drawn after the marks, and they stay where they are
 *   offNote({ state, built }, dims, prims)     those in words: each piece by its mark and its place on the grid
 *
 * Pieces beside each other between the same two lines are one chain. One that runs along no line is set out by its two ends, each from the nearest line of each direction.
 */
import { gridsOf, gridLocal, gridPoint, gridWays } from './grids.js';
import { gridFor, placeOf } from './site-places.js';
import { t } from './i18n.js';
import { dimStyle, lenText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { cadDim } from './cad-dim.js';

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
/** The pieces a view shows with a mark: [{ part, a, b }] their middle line there; a = b for one seen on end. */
function piecesOf(prims, P, whole = null) {
  const seen = new Set(), out = [];
  for (const q of prims) {
    if (!q.tag || !q.part || seen.has(q.part.id) || !(['beam', 'column', 'brace'].includes(q.part.type) || whole?.(q.part))) continue; seen.add(q.part.id);
    const p = q.part, up = Math.abs(p.end[2] - p.start[2]), flat = Math.hypot(p.end[0] - p.start[0], p.end[1] - p.start[1]);
    if (q.section) { const c = P(p.start, p.end); out.push({ part: p, a: c, b: c }); }
    else if (q.along && !(p.type === 'brace' && P.plan && up > flat * ALONG)) out.push({ part: p, a: q.along[0], b: q.along[1], ...(whole && p.curve ? { bent: true } : {}) });   // a brace that rises is set out on its elevation
  }
  return out;
}

const runs = (off, long, whole) => off <= (whole ? Math.min(1, long) : long * ALONG);   // does it run along the lines
export function offOnPlan(state, prims, whole = null) {
  const at = (a) => [a[0], a[1]]; at.plan = true; const by = new Map(), out = [];
  for (const q of piecesOf(prims, at, whole)) { const G = gridFor(state, q.part.start, q.part.end); if (!by.has(G.id)) by.set(G.id, { G, list: [] }); by.get(G.id).list.push(q); }
  for (const { G, list } of by.values()) {
    const X = byAt(G.x), Y = byAt(G.y); if (!X.length || !Y.length) continue;
    if (G.kind === 'radial') { radial(G, X, Y, list, out); continue; }
    const { U, W } = gridWays(G), alongX = { U, at: (v, w) => gridPoint(G, v, w) }, alongY = { U: W, at: (v, w) => gridPoint(G, w, v) }, acrossX = [], acrossY = [], ends = [];
    for (const { part, a, b, bent } of list) {
      const p = gridLocal(G, a), q = gridLocal(G, b), d = [Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])], id = part.id, span = (i) => ({ lo: Math.min(p[i], q[i]), hi: Math.max(p[i], q[i]) });
      if (a === b) { acrossX.push({ at: p[0], ...span(1), id }); acrossY.push({ at: p[1], ...span(0), id }); }
      else if (!bent && runs(d[0], d[1], whole)) acrossX.push({ at: (p[0] + q[0]) / 2, ...span(1), id });
      else if (!bent && runs(d[1], d[0], whole)) acrossY.push({ at: (p[1] + q[1]) / 2, ...span(0), id });
      else for (const e of [part.start, part.end]) ends.push({ e: gridLocal(G, e), id, from: (p[1] + q[1]) / 2, side: (p[0] + q[0]) / 2 });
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
/** Round a center: how far an end is from the nearest ray, square to it, and from the nearest ring. */
function radial(G, X, Y, list, out) {
  const said = new Set();
  for (const { part } of list) for (const e of part.start[0] === part.end[0] && part.start[1] === part.end[1] ? [part.start] : [part.start, part.end]) {
    const [s, r] = gridLocal(G, e); if (r < 1) continue;
    const ray = nearest(X, s), off = r * Math.sin((s - ray) * Math.PI / 180), foot = r * Math.cos((s - ray) * Math.PI / 180), ring = nearest(Y, r), a = (G.turn + ray) * Math.PI / 180, b = (G.turn + s) * Math.PI / 180, id = part.id;
    const put = (key, d) => { if (!said.has(key)) { said.add(key); out.push({ piece: [id], point: 1, lo: 0, hi: 0, ...d }); } };
    if (Math.abs(off) > ON) { const n = [-Math.sin(a), Math.cos(a)], c = [G.at[0] + foot * Math.cos(a), G.at[1] + foot * Math.sin(a)]; put(['ray', ray, Math.round(off), Math.round(foot)].join(), { vals: off > 0 ? [0, off] : [off, 0], U: n, at: (v, w) => [c[0] + n[0] * v - Math.cos(a) * w, c[1] + n[1] * v - Math.sin(a) * w] }); }
    if (Math.abs(r - ring) > ON) { const n = [Math.cos(b), Math.sin(b)]; put(['ring', ring, Math.round(r), Math.round(s * 100)].join(), { vals: r > ring ? [ring, r] : [r, ring], U: n, at: (v, w) => [G.at[0] + n[0] * v - n[1] * w, G.at[1] + n[1] * v + n[0] * w] }); }
  }
}

/**
 * E: { cross, rows } lines that stand upright and that lie level in the view, as elevations.js gives them; at: where the plane is, toward the viewer; leans: it is not upright.
 * On a plane that leans only what lies on it (NEAR) is set out: a beam a story below is seen through it, not at its distance.
 */
export function offOnElevation(E, prims0, whole = null) {
  const prims = E.leans ? prims0.filter((q) => q.depth && Math.max(q.depth[0] - E.at, E.at - q.depth[1]) <= NEAR) : prims0;
  const X = byAt(E.cross || []), Y = byAt(E.rows || []), up = [], level = [];
  for (const { part, a, b } of piecesOf(prims, () => null, whole)) {
    if (!a) continue;
    const d = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])], span = (i) => ({ lo: Math.min(a[i], b[i]), hi: Math.max(a[i], b[i]), id: part.id });
    if (runs(d[0], d[1], whole)) up.push({ at: (a[0] + b[0]) / 2, ...span(1) }); else if (runs(d[1], d[0], whole)) level.push({ at: (a[1] + b[1]) / 2, ...span(0) });
  }
  return [...chains(X, up, { U: [1, 0], at: (v, w) => [v, w] }), ...chains(Y, level, { U: [0, 1], at: (v, w) => [w, v] })];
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
const NAMED = 6;
export function offNote({ state, built }, dims, prims) {
  const tag = new Map(prims.filter((q) => q.tag && q.part).map((q) => [q.part.id, q.tag])), all = [...new Set(dims.flatMap((d) => d.piece))].map((id) => { const p = built.byId.get(id); return tag.get(id) + ' ' + placeOf(state, p.start, p.end); });
  return t(all.length > NAMED ? 'sheet.spots.more' : 'sheet.spots.out', { list: all.slice(0, NAMED).join('; '), n: all.length - NAMED });
}
