/* SPDX-License-Identifier: Apache-2.0 */
/**
 * site-places.js — where each assembly of a mark goes on site, for the table on its drawing (drawingSet's `places`). No DOM.
 *
 *   placeName(a, b, grids)          a member from a to b (model mm) named by the grids, letters first as on the anchor plan:
 *                                   a column 'A/1'; a beam along grid A 'A/1–2'; off a grid 'B+1500/1–2'; askew 'A/1 – B/3'
 *   placeOf(state, a, b)            the same by the grid of the model it stands in: the first one, or a further one (grids.js) when it is inside that
 *   placeRows(state, built, ids, marks) [{ pos?, place, count, from, to }] of the assemblies with those main parts: like ones together,
 *                                   by place; from and to are the levels of the member's two ends (a column's foot first).
 *                                   With marks whose rules number each one (marks-by-rule.js): a row each, with its own mark in `pos`
 *
 * A place is measured on the member's own line, not on the cut steel. Along its length the end of a member is named by the grid it
 * reaches (REACH, as a beam stops short of the column's axis); across it, any distance off the grid is said.
 */
import { gridsOf, gridLocal } from './grids.js';
import { t } from './i18n.js';

const REACH = 450, ON = 0.5;

function axisName(v, list, slack) {
  if (!list?.length) return String(Math.round(v));
  const g = list.reduce((b, x) => (Math.abs(x.at - v) < Math.abs(b.at - v) ? x : b)), d = Math.round(v - g.at);
  return Math.abs(v - g.at) <= slack || d === 0 ? g.label : g.label + (d > 0 ? '+' : '−') + Math.abs(d);
}

export function placeName(a, b, grids) {
  const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), plan = Math.hypot(dx, dy);
  const upright = plan < 1 || plan < Math.abs(b[2] - a[2]) * 0.02;
  const alongX = !upright && dy <= plan * 0.02, alongY = !upright && dx <= plan * 0.02, sx = alongX ? REACH : ON, sy = alongY ? REACH : ON;
  const at = (p) => [axisName(p[1], grids.y, sy), axisName(p[0], grids.x, sx)];
  const [ya, xa] = at(a), [yb, xb] = at(b), pair = (p, q) => (p === q ? p : p + '–' + q);
  if (upright) return ya + '/' + xa;
  if (alongX) { const [p, q] = a[0] <= b[0] ? [xa, xb] : [xb, xa]; return ya + '/' + pair(p, q); }
  if (alongY) { const [p, q] = a[1] <= b[1] ? [ya, yb] : [yb, ya]; return pair(p, q) + '/' + xa; }
  return pair(ya + '/' + xa, yb + '/' + xb).replace('–', ' – ');
}

/** How far a point is outside a grid, and from its nearest lines, mm. */
function standsIn(G, p) {
  if (!G.x.length || !G.y.length) return G.main ? [0, 0] : [Infinity, Infinity];
  const [s, w] = gridLocal(G, p), ray = G.kind === 'radial' ? w * Math.PI / 180 : 1, low = G.kind === 'radial' && G.y.length === 1 ? 0 : G.y[0].at;
  const past = (v, lo, hi) => Math.max(lo - v, v - hi, 0), near = (v, row) => Math.min(...row.map((g) => Math.abs(g.at - v)));
  return [past(s, G.x[0].at, G.x[G.x.length - 1].at) * ray + past(w, low, G.y[G.y.length - 1].at), near(s, G.x) * ray + near(w, G.y)];
}
/** The grid a piece from a to b is named by: the one it is inside of; of several, the one with a line nearest; as good as each other, the first. */
export function gridFor(state, a, b) {
  const all = gridsOf(state); if (all.length === 1) return all[0];
  let best = null;
  for (const G of all) {
    if (!G.x.length || !G.y.length) continue;
    const [oa, na] = standsIn(G, a), [ob, nb] = standsIn(G, b), out = oa + ob, q = { G, out: out < 1 ? 0 : out, near: na + nb };
    if (!best || q.out < best.out - 1 || (q.out < best.out + 1 && q.near < best.near - 1)) best = q;
  }
  return best ? best.G : all[0];
}
export function placeOf(state, a, b) {
  if (!state.moreGrids?.length) return placeName(a, b, state.grids || { x: [], y: [] });
  const G = gridFor(state, a, b); if (G.main) return placeName(a, b, state.grids);
  const said = (row) => row.map((g) => ({ ...g, label: G.pre + g.label })), x = said(G.x), y = said(G.y), at = (p) => gridLocal(G, p);
  if (G.kind !== 'radial') return placeName([...at(a), a[2]], [...at(b), b[2]], { x, y });
  // by its ray and its ring, off a ray by the distance to it
  let [sa, ra] = at(a), [sb, rb] = at(b); if (ra < 1) sa = sb; if (rb < 1) sb = sa;
  const plan = Math.hypot(a[0] - b[0], a[1] - b[1]), upright = plan < 1 || plan < Math.abs(a[2] - b[2]) * 0.02;
  if (ra < 1 && upright) return t('grids.center', { grid: G.name });
  const out = !upright && Math.abs(sa - sb) * Math.PI / 180 * Math.max(ra, rb) <= plan * 0.02, round = !upright && !out && Math.abs(ra - rb) <= plan * 0.02;
  const ray = (s, r) => { const g = x.reduce((m, q) => (Math.abs(q.at - s) < Math.abs(m.at - s) ? q : m)), d = (s - g.at) * Math.PI / 180 * r; return axisName(d, [{ label: g.label, at: 0 }], round ? REACH : ON); };
  const ring = (r) => axisName(r, y, out ? REACH : ON), pair = (p, q, by = '–') => (p === q ? p : p + by + q);
  if (upright) return ring(ra) + '/' + ray(sa, ra);
  if (out) return pair(...(ra <= rb ? [ra, rb] : [rb, ra]).map(ring)) + '/' + ray(ra > rb ? sa : sb, Math.max(ra, rb));
  if (round) { const [p, q] = sa <= sb ? [[sa, ra], [sb, rb]] : [[sb, rb], [sa, ra]]; return ring((ra + rb) / 2) + '/' + pair(ray(...p), ray(...q)); }
  return pair(ring(ra) + '/' + ray(sa, ra), ring(rb) + '/' + ray(sb, rb), ' – ');
}

export function placeRows(state, built, ids, marks = null) {
  const members = new Map((state.members || []).map((m) => [m.id, m])), out = new Map();
  for (const id of ids) {
    const p = built.byId.get(id);
    if (!p) continue;
    let { start: a, end: b } = members.get(p.member ?? p.id) || p;
    const steep = Math.abs(b[2] - a[2]) > Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (steep && a[2] > b[2]) [a, b] = [b, a];
    const row = { place: placeOf(state, a, b), from: Math.round(a[2]), to: Math.round(b[2]) }, pos = marks?.byRule?.no ? marks.byRule.posOf(id) : '', k = [pos, row.place, row.from, row.to].join('|');
    if (out.has(k)) out.get(k).count++; else out.set(k, { ...(pos ? { pos } : {}), ...row, count: 1 });
  }
  return [...out.values()].sort((p, q) => (p.pos ? p.pos.localeCompare(q.pos, 'en', { numeric: true }) : 0) || p.place.localeCompare(q.place, 'en', { numeric: true }) || p.from - q.from || p.to - q.to);
}
