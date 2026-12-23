/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grids.js — the grids of a model: the one it always had (state.grids) and the further ones beside it (state.moreGrids): turned or skewed
 * straight grids and radial ones, each with its own zero, labels and levels. No DOM. Millimeters, degrees.
 *
 *   moreGrids: [{ id: 'a<n>', name, kind: 'rect', at: [x, y], turn, cross, x: [{ label, at, depth? }], y: […], levels?: [names] }
 *            or { id, name, kind: 'radial', at, turn, x: the rays [{ label, at: degrees }], y: the rings [{ label, at: radius }], levels? }]
 *   gridLevels: [names]   the levels the first grid stands on; absent = all of them, as `levels` of a further one
 *
 * As in the first grid, x are the numbered lines and y the lettered ones. In a straight grid `turn` is the direction of the lettered lines from X,
 * `cross` the angle from them to the numbered lines (90 = square), and `at` is measured along the lines of the other family from the grid's zero.
 *
 *   cleanGrid(raw, levels?) → { grid } | { why, fills }      untrusted; putGrid(state, raw, id, nextId), dropGrid(state, id), setGridLevels(state, names|null)
 *   readGrids(j, state, uid) → { dropped }                    from a file · usesGrids(state) does the file need version 10? · followLevels(state, map)
 *   lineSpacings(text), raysOf(labels, angles), ringsOf(labels, radii), rowOf(labels, spacings)   what is typed, as lines; throw a sentence
 *   gridsOf(state) → [G]      the first grid (id '') and the further ones; each { …grid, main, levels, saysX, saysY }: labels as they are written
 *   gridPoint(G, s, t), gridLocal(G, p) → [s, t]              a crossing in the building and back (a radial grid: degrees from its turn, radius)
 *   linesOf(G) → [LINE]       { key, grid, axis, label, say, depth, kind: 'line', o, d, a, b } a and b its ends; or { …, kind: 'arc', c, r, a0, a1, full } (radians)
 *   lineByKey(state, key) → LINE | null     'x:1', 'y:A' of the first grid, 'a3:x:11' of a further one
 *   moreNodes(state) → [{ p, gx, gy, level, grid }]           the crossings of the further grids on their levels
 *   anchorSays(state, anchor)                                 its lines as they are written
 *   anchorPlace(state, anchor)                                where a note held on a grid stands
 *   standsOn(G, levelName), levelsFor(G, state)
 *
 * A line is written with its own label; when any label of a further grid is also in a grid before it, all its lines have the grid's name before
 * them (W-1), so that no two lines of a model read alike.
 */
import { cleanElevDepth } from './elevdepth.js';
import { t } from './i18n.js';

export const GRID_MOST = Object.freeze({ grids: 20, lines: 60, nodes: 60000, label: 8, name: 8, far: 1e6, spacing: 200000, turn: 20 });
const R3 = (v) => Math.round(v * 1000) / 1000 + 0, R6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
const words = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, lo, hi) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const rad = (a) => a * Math.PI / 180, deg = (a) => a * 180 / Math.PI;
const bad = (why, fills = {}) => ({ why, fills });

/** One grid from an untrusted value. levels: the names there are, when they are known: a name that is not among them is refused. */
export function cleanGrid(raw, levels = null) {
  if (!raw || typeof raw !== 'object') return bad('shape');
  const kind = raw.kind === 'radial' ? 'radial' : raw.kind === 'rect' ? 'rect' : null, name = words(raw.name, GRID_MOST.name);
  if (!kind) return bad('shape');
  if (!name) return bad('name');
  const at = Array.isArray(raw.at) ? raw.at.slice(0, 2).map((v) => num(v, -GRID_MOST.far, GRID_MOST.far)) : [];
  if (at.length !== 2 || at.includes(null)) return bad('zero');
  const turn = num(raw.turn ?? 0, -360, 360), cross = kind === 'rect' ? num(raw.cross ?? 90, GRID_MOST.turn, 180 - GRID_MOST.turn) : null;
  if (turn === null) return bad('turn');
  if (kind === 'rect' && cross === null) return bad('cross', { lo: GRID_MOST.turn, hi: 180 - GRID_MOST.turn });
  const out = { name, kind, at: at.map(R3), turn: R6(turn), ...(kind === 'rect' ? { cross: R6(cross) } : {}) };
  for (const axis of ['x', 'y']) {
    const list = raw[axis], which = axis;
    if (!Array.isArray(list) || !list.length) return bad('empty', { which });
    if (list.length > GRID_MOST.lines) return bad('many', { max: GRID_MOST.lines });
    const seen = new Set(), rays = kind === 'radial' && axis === 'x', rings = kind === 'radial' && axis === 'y', row = [];
    for (const g of list) {
      const label = words(g?.label, GRID_MOST.label), v = num(g?.at, rays ? -720 : rings ? 1 : -GRID_MOST.far, rays ? 720 : GRID_MOST.far);
      if (!label) return bad('label');
      if (v === null) return bad(rings ? 'ring' : 'at', { label });
      if (seen.has(label)) return bad('twice', { label });
      seen.add(label);
      const depth = cleanElevDepth(g.depth);
      row.push({ label, at: rays ? R6(v) : R3(v), ...(depth !== null && !rings ? { depth } : {}) });
    }
    row.sort((a, b) => a.at - b.at);
    if (row.some((g, i) => i && g.at - row[i - 1].at < (rays ? 0.01 : 0.5))) return bad('same', { which });
    if (rays && row[row.length - 1].at - row[0].at > 360 - 0.01) return bad('round');
    out[axis] = row;
  }
  if (Array.isArray(raw.levels)) {
    const on = [...new Set(raw.levels.slice(0, 200).map((v) => words(v, 40)).filter(Boolean))], known = levels ? on.filter((n) => levels.includes(n)) : on;
    if (known.length !== on.length || !on.length) return bad('levels');
    if (!levels || known.length < levels.length) out.levels = known;
  }
  return { grid: out };
}
/** The sentence for what cleanGrid refused. */
export const gridFault = ({ why, fills = {} }) => t('grids.err.' + why, { ...fills, ...(fills.which ? { which: t('grids.which.' + fills.which) } : {}) });

// ---- the model's list ----

const crossings = (g, state) => g.x.length * g.y.length * (g.levels ? g.levels.length : state.levels.length);
/** Throws a sentence when the further grids of the state together are too many. */
function roomFor(state) {
  const l = state.moreGrids || [];
  if (l.length > GRID_MOST.grids) throw new Error(t('grids.err.list', { max: GRID_MOST.grids }));
  if (l.reduce((n, g) => n + crossings(g, state), 0) > GRID_MOST.nodes) throw new Error(t('grids.err.nodes', { max: GRID_MOST.nodes }));
}
export function putGrid(state, raw, id, nextId) {
  const list = state.moreGrids || [], was = id ? list.find((g) => g.id === id) : null;
  if (id && !was) throw new Error(t('grids.err.gone'));
  const r = cleanGrid(raw, state.levels.map((l) => l.name));
  if (r.why) throw new Error(gridFault(r));
  if (list.some((g) => g !== was && g.name.toLowerCase() === r.grid.name.toLowerCase())) throw new Error(t('grids.err.name-twice', { name: r.grid.name }));
  // a line made again under its label keeps the depth its elevation had
  if (was) for (const axis of ['x', 'y']) for (const g of r.grid[axis]) { const d = was[axis].find((o) => o.label === g.label)?.depth; if (g.depth === undefined && d !== undefined && !(axis === 'y' && r.grid.kind === 'radial')) g.depth = d; }
  const rec = { id: was ? was.id : nextId(), ...r.grid };
  state.moreGrids = was ? list.map((g) => (g === was ? rec : g)) : [...list, rec];
  roomFor(state);
  return rec;
}
export function dropGrid(state, id) {
  state.moreGrids = (state.moreGrids || []).filter((g) => g.id !== id);
  if (!state.moreGrids.length) delete state.moreGrids;
}
export function setGridLevels(state, names) {
  const all = state.levels.map((l) => l.name), on = names ? all.filter((n) => names.includes(n)) : all;
  if (!on.length) throw new Error(t('grids.err.levels'));
  if (on.length === all.length) delete state.gridLevels; else state.gridLevels = on;
}
/** The levels have changed: names maps an old name to its new one, or to null when it is gone. A grid never loses its last level without a word. */
export function followLevels(state, names) {
  const now = new Set(state.levels.map((l) => l.name)), next = (list) => [...new Set(list.map((n) => (names.has(n) ? names.get(n) : n)))].filter((n) => n && now.has(n));
  for (const g of state.moreGrids || []) if (g.levels) {
    const l = next(g.levels); if (!l.length) throw new Error(t('grids.err.last-level', { name: g.name }));
    if (l.length === now.size) delete g.levels; else g.levels = l;
  }
  if (state.gridLevels) { const l = next(state.gridLevels); if (!l.length) throw new Error(t('grids.err.last-level-main')); if (l.length === now.size) delete state.gridLevels; else state.gridLevels = l; }
  if (state.moreGrids) roomFor(state);
}
/** From a file (j), with the state's levels already read. */
export function readGrids(j, state, uid) {
  let dropped = 0; const names = new Set(), all = state.levels.map((l) => l.name), list = [];
  const raw = Array.isArray(j.moreGrids) ? j.moreGrids : [];
  let room = GRID_MOST.nodes;
  for (const x of raw.slice(0, GRID_MOST.grids)) {
    const r = cleanGrid(x, all), g = r.grid;
    if (!g || names.has(g.name.toLowerCase()) || crossings(g, state) > room) { dropped++; continue; }
    room -= crossings(g, state); names.add(g.name.toLowerCase()); list.push({ id: uid(x.id, 'a'), ...g });
  }
  dropped += Math.max(0, raw.length - GRID_MOST.grids);
  if (list.length) state.moreGrids = list;
  if (Array.isArray(j.gridLevels)) {
    const on = [...new Set(j.gridLevels.slice(0, 200))].filter((n) => all.includes(n));
    if (on.length && on.length < all.length) state.gridLevels = on; else if (!on.length) dropped++;
  }
  return { dropped };
}
const GRID_REF = /"g":"a\d+"/;
export const usesGrids = (s) => !!s.moreGrids?.length || !!s.gridLevels || [s.annots, s.userViews, s.sheetEdits].some((l) => l?.length && GRID_REF.test(JSON.stringify(l)));

// ---- what is typed ----

const pieces = (text) => String(text ?? '').split(/[\s,;]+/).filter(Boolean);
/** "6000 3x4500" as numbers, each over 0. */
export function lineSpacings(text, which, most = GRID_MOST.spacing) {
  const out = [];
  for (const w of pieces(text)) {
    const m = /^(\d{1,2})[x*](.+)$/i.exec(w), n = m ? Number(m[1]) : 1, v = Number(m ? m[2] : w);
    if (!Number.isFinite(v) || v <= 0 || v > most || !(n >= 1)) throw new Error(t('grids.err.number', { which, text: w.slice(0, 20) }));
    for (let i = 0; i < n && out.length <= GRID_MOST.lines; i++) out.push(v);
  }
  return out;
}
function rowOf0(labels, steps, which, first = 0) {
  const ls = pieces(labels);
  if (!ls.length) throw new Error(t('grids.err.empty', { which }));
  if (ls.length > GRID_MOST.lines) throw new Error(t('grids.err.many', { max: GRID_MOST.lines }));
  if (steps.length !== ls.length - 1) throw new Error(t('model.err.grid-spacings', { which, n: ls.length - 1 }));
  let at = first;
  return ls.map((label, i) => { if (i) at += steps[i - 1]; return { label: label.slice(0, GRID_MOST.label), at }; });
}
export const rowOf = (labels, text, which) => rowOf0(labels, lineSpacings(text, which), which);
export const raysOf = (labels, text) => { const which = t('grids.which.rays'); return rowOf0(labels, lineSpacings(text, which, 360), which); };
export function ringsOf(labels, text) {
  const which = t('grids.which.rings'), ls = pieces(labels), r = lineSpacings(text, which, GRID_MOST.far);
  if (!ls.length) throw new Error(t('grids.err.empty', { which }));
  if (r.length !== ls.length) throw new Error(t('grids.err.radii', { n: ls.length }));
  if (r.some((v, i) => i && v <= r[i - 1])) throw new Error(t('grids.err.radii-order'));
  return ls.map((label, i) => ({ label: label.slice(0, GRID_MOST.label), at: r[i] }));
}
export const spacingText = (row) => row.slice(1).map((g, i) => +(g.at - row[i].at).toFixed(3)).join(' ');

// ---- where a grid is ----

const MAIN = { id: '', kind: 'rect', at: [0, 0], turn: 0, cross: 90 };
/** Every grid of the model with its labels as they are written. */
export function gridsOf(state) {
  const used = new Set([...state.grids.x, ...state.grids.y].map((g) => g.label)), out = [{ ...MAIN, main: true, name: '', x: state.grids.x, y: state.grids.y, ...(state.gridLevels ? { levels: state.gridLevels } : {}), pre: '' }];
  for (const g of state.moreGrids || []) {
    const own = [...g.x, ...g.y].map((l) => l.label), pre = own.some((l) => used.has(l)) ? g.name + '-' : '';
    for (const l of own) used.add(pre + l);
    out.push({ ...g, main: false, pre });
  }
  return out;
}
/** The place of a note's or a section's grid anchor { g?, x?, y? } in the building: [x, y], or null when that grid or line is gone. g: a further grid's id. */
export function anchorPlace(state, a) {
  const G = gridsOf(state).find((q) => q.id === (a.g || '')); if (!G) return null;
  const at = (row, label) => (label ? row.find((g) => g.label === label)?.at : G.kind === 'radial' ? row[0].at : 0), x = at(G.x, a.x), y = at(G.y, a.y);
  return x === undefined || y === undefined ? null : gridPoint(G, x, y);
}
export function anchorSays(state, a) { const G = gridsOf(state).find((q) => q.id === (a.g || '')), pre = G?.pre || ''; return [a.x, a.y].filter(Boolean).map((l) => pre + l).join('-'); }
export const standsOn = (G, level) => !G.levels || G.levels.includes(level);
export const levelsFor = (G, state) => (G.levels ? state.levels.filter((l) => G.levels.includes(l.name)) : state.levels);
/** The directions of its lettered and its numbered lines. */
export function gridWays(G) {
  if (G.main) return { U: [1, 0], W: [0, 1] };
  const a = rad(G.turn), b = rad(G.turn + (G.cross ?? 90)), snap = (v) => (Math.abs(v) < 1e-12 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-12 ? Math.sign(v) : v);
  return { U: [Math.cos(a), Math.sin(a)].map(snap), W: [Math.cos(b), Math.sin(b)].map(snap) };
}
export function gridPoint(G, s, w) {
  if (G.main) return [s, w];
  if (G.kind === 'radial') { const a = rad(G.turn + s); return [R3(G.at[0] + w * Math.cos(a)), R3(G.at[1] + w * Math.sin(a))]; }
  const { U, W } = gridWays(G);
  return [R3(G.at[0] + s * U[0] + w * W[0]), R3(G.at[1] + s * U[1] + w * W[1])];
}
export function gridLocal(G, p) {
  if (G.main) return [p[0], p[1]];
  const x = p[0] - G.at[0], y = p[1] - G.at[1];
  if (G.kind === 'radial') {   // the angle nearest the middle of the rays, so that one a little before the first reads as a little before
    const mid = (G.x[0].at + G.x[G.x.length - 1].at) / 2, a = deg(Math.atan2(y, x)) - G.turn;
    return [a - 360 * Math.round((a - mid) / 360), Math.hypot(x, y)];
  }
  const { U, W } = gridWays(G), D = U[0] * W[1] - U[1] * W[0];
  return [(x * W[1] - y * W[0]) / D, (U[0] * y - U[1] * x) / D];
}
const span = (row) => (row.length ? [row[0].at, row[row.length - 1].at] : [0, 0]);
/** Does a ring go all the way round? When the opening is no wider than the widest bay. */
const allRound = (G) => { const a = G.x.map((g) => g.at), open = 360 - (a[a.length - 1] - a[0]); return a.length > 2 && open <= Math.max(...a.slice(1).map((v, i) => v - a[i])) + 0.02; };

/** The lines of a grid. A line's o is its place at the other family's zero (a ray's: the center) and d its way, as its elevation is read from left to right. */
export function linesOf(G) {
  const key = (axis, g) => (G.main ? '' : G.id + ':') + axis + ':' + g.label, one = (axis, g, more) => ({ key: key(axis, g), grid: G.id, axis, label: g.label, say: G.pre + g.label, at: g.at, ...(g.depth ? { depth: g.depth } : {}), ...more });
  if (G.kind === 'radial') {
    const out = G.y[G.y.length - 1].at, inn = G.y.length > 1 ? G.y[0].at : 0, full = allRound(G);
    return [...G.x.map((g) => { const a = rad(G.turn + g.at), d = [Math.cos(a), Math.sin(a)].map((v) => (Math.abs(v) < 1e-12 ? 0 : v)); return one('x', g, { kind: 'line', ray: true, o: [...G.at], d, a: gridPoint(G, g.at, inn), b: gridPoint(G, g.at, out) }); }),
      ...G.y.map((g) => one('y', g, { kind: 'arc', c: [...G.at], r: g.at, a0: rad(G.turn + G.x[0].at), a1: rad(G.turn + G.x[G.x.length - 1].at), full }))];
  }
  const { U, W } = gridWays(G), [x0, x1] = span(G.x), [y0, y1] = span(G.y);
  return [...G.x.map((g) => one('x', g, { kind: 'line', o: gridPoint(G, g.at, 0), d: W, a: gridPoint(G, g.at, y0), b: gridPoint(G, g.at, y1) })),
    ...G.y.map((g) => one('y', g, { kind: 'line', o: gridPoint(G, 0, g.at), d: U, a: gridPoint(G, x0, g.at), b: gridPoint(G, x1, g.at) }))];
}
export function lineByKey(state, key) {
  const m = /^(?:(a\d+):)?([xy]):(.+)$/s.exec(String(key)); if (!m) return null;
  const G = gridsOf(state).find((g) => g.id === (m[1] || '')); if (!G || !G[m[2]].some((g) => g.label === m[3])) return null;
  return { ...linesOf(G).find((l) => l.axis === m[2] && l.label === m[3]), G };
}
/** Straight lines of every grid, or null: a ring has no plane of its own. */
export const straightLines = (state) => gridsOf(state).flatMap((G) => linesOf(G).filter((l) => l.kind === 'line').map((l) => ({ ...l, G })));

export function moreNodes(state) {
  const out = [];
  for (const G of gridsOf(state)) {
    if (G.main) continue;
    const row = G.x.flatMap((gx) => G.y.map((gy) => ({ q: gridPoint(G, gx.at, gy.at), gx: G.pre + gx.label, gy: G.pre + gy.label })));
    for (const lv of levelsFor(G, state)) for (const n of row) out.push({ p: [n.q[0], n.q[1], lv.z], gx: n.gx, gy: n.gy, level: lv.name, grid: G.id });
  }
  return out;
}
/** The crossing of a further grid a point stands on, as 'A/1', or null. */
export function moreNodeAt(state, p) {
  for (const G of gridsOf(state)) {
    if (G.main) continue;
    for (const gx of G.x) for (const gy of G.y) { const q = gridPoint(G, gx.at, gy.at); if (Math.abs(q[0] - p[0]) < 0.5 && Math.abs(q[1] - p[1]) < 0.5) return G.pre + gy.label + '/' + G.pre + gx.label; }
  }
  return null;
}
/** How far the grid whose crossing is at p is turned there, in degrees (a radial one: its ray), as { name, turn }; null on the first grid, off every crossing, or not turned. */
export function gridTurnAt(state, p) {
  const near = (q) => Math.abs(q[0] - p[0]) < 0.5 && Math.abs(q[1] - p[1]) < 0.5;
  for (const G of gridsOf(state)) for (const gx of G.x) if (G.y.some((gy) => near(gridPoint(G, gx.at, gy.at)))) {
    const a = G.main ? 0 : G.turn + (G.kind === 'radial' ? gx.at : 0), turn = +(a - 360 * Math.round(a / 360)).toFixed(6) + 0;
    return turn ? { name: G.name, turn } : null;
  }
  return null;
}
