/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grid-draw.js — several grids on one plan: each with its lines or rings, its bubbles, its spacings measured along its own lines, the angles between
 * its rays and where it is set out from. For the plans and the anchor plan (drawings.js), when a further grid (grids.js) is on them. No DOM.
 *
 *   gridsOn(state, levels) → [G] | null      the grids that stand on any of those levels; null when that is the first grid alone, drawn as it always was
 *   layGrids(kit, grids, content) → { s, M, box, draw(S), notes(S) }     content: { pts } what else is on the plan, in model mm: [x, y]
 *     the scale and the place on the paper that leave room for all of it; M model → paper, box the paper box of the view
 *   bayDiagonals(G) → { bays: [{ a, b, c, d, ac, bd }], overall: { from, to, d, from2, to2, d2 } } | null    of a straight grid: corners and the two diagonals
 *     of each bay, which differ when the grid is not square; the ones from corner to corner
 *
 * Everything is laid out in paper millimeters at one scale, so what has to fit is known before a line is drawn. The bubbles and spacings of a family of
 * lines go to the end where they meet least: the other grids, the steel and what is there already; when both ends are taken they move further out.
 */
import { gridsOf, gridPoint, gridWays, linesOf, standsOn } from './grids.js';
import { dimStyle, lenText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { cadDim } from './cad-dim.js';

const CELL = 4, R = 4, BUBBLE = 10, FROM = 15, ROW = 19, STEP = 7;   // paper mm, as on a plan with one grid
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k], unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angText = (v) => String(Math.round(v * 100) / 100) + '°';

export function gridsOn(state, levels) {
  if (!state.moreGrids?.length && !state.gridLevels) return null;
  const on = gridsOf(state).filter((G) => (G.x.length || G.y.length) && levels.some((l) => standsOn(G, l.name)));
  return on.length === 1 && on[0].main ? null : on;
}

/** What is on the paper already, by cells: near enough to choose a side by. */
function field() {
  const cells = new Set(), key = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  return { put: (p) => cells.add(key(p[0], p[1])), hit(p) { let n = 0; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (cells.has(key(p[0] + i * CELL, p[1] + j * CELL))) n++; return n > 0; } };
}
const along = (a, b, put, step = 3) => { const n = Math.min(400, Math.max(1, Math.ceil(far(a, b) / step))); for (let i = 0; i <= n; i++) put([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
const within = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = [poly[i], poly[j]]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const arcPts = (c, r, a0, a1) => { const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 60))); return Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.cos(a0 + (a1 - a0) * i / n), c[1] + r * Math.sin(a0 + (a1 - a0) * i / n)]); };

/** The ground a grid covers, as a polygon (model mm). */
function ground(G, lines) {
  if (G.kind === 'radial') {
    const arcs = lines.filter((l) => l.kind === 'arc'), out = arcs[arcs.length - 1], inn = arcs.length > 1 ? arcs[0] : null;
    return out.full ? arcPts(out.c, out.r, 0, 2 * Math.PI) : [...arcPts(out.c, out.r, out.a0, out.a1), ...(inn ? arcPts(inn.c, inn.r, inn.a1, inn.a0) : [out.c])];
  }
  const ends = lines.flatMap((l) => [l.a, l.b]);
  if (!G.x.length || !G.y.length) return ends;
  const [x0, x1, y0, y1] = [G.x[0].at, G.x[G.x.length - 1].at, G.y[0].at, G.y[G.y.length - 1].at];
  return [gridPoint(G, x0, y0), gridPoint(G, x1, y0), gridPoint(G, x1, y1), gridPoint(G, x0, y1)];
}

/** One grid at 1:n: { ink: points that must be on the paper, draw: [fn(S, kit, at)] }, all in paper mm from the model's zero. */
function layOne(G, n, taken, others) {
  const lines = linesOf(G), ink = [], draw = [], P = (p) => [p[0] / n, p[1] / n], bad = (p) => taken.hit(p) || others.some((o) => within(o, p));
  const see = (p, pad = 0) => ink.push([p[0] - pad, p[1] - pad], [p[0] + pad, p[1] + pad]);
  const line = (a, b) => draw.push((S, kit, at) => S.P([at(a), at(b)], kit.STYLE.grid));
  const bubble = (c, label) => { see(c, R + 0.5); for (const p of [c, add(c, [1, 0], R), add(c, [-1, 0], R), add(c, [0, 1], R), add(c, [0, -1], R)]) taken.put(p); draw.push((S, kit, at) => kit.gridBubble(S, at(c), label)); };
  const square = gridWays(G).U[0] === 1 && gridWays(G).W[1] === 1;

  if (G.kind !== 'radial') {
    for (const [axis, first] of [['y', -1], ['x', 1]]) {   // which end has the spacings when both are free: at the left, and at the top
      const fam = lines.filter((l) => l.axis === axis); if (!fam.length) continue;
      const rows = fam.length > 2 ? 2 : fam.length > 1 ? 1 : 0;
      const end = (side) => { const e = fam.map((l) => { const a = P(l.a), b = P(l.b); let d = unit(P([0, 0]), l.d); if (far(a, b) > 1e-6) d = unit(a, b); return side > 0 ? { q: b, d, l } : { q: a, d: [-d[0], -d[1]], l }; }); return e; };
      const hits = (e, out, deep) => { let c = 0; const [p, q] = [e[0], e[e.length - 1]]; for (const k of deep) along(add(p.q, p.d, k + out), add(q.q, q.d, k + out), (s) => { if (bad(s)) c++; }, 5); return c; };
      const strip = rows ? [6, BUBBLE, ROW, ...(rows > 1 ? [ROW + STEP] : [])] : [6, BUBBLE], [A, B] = [end(first), end(-first)];
      let main = A, other = B; if (hits(A, 0, strip) > hits(B, 0, strip)) [main, other] = [B, A];
      let out = 0, least = Infinity;   // the first free place on its better side, then on the other; when there is none, the one with the least in it
      const sides = [main, other];
      for (const e of sides) for (let k = 0; k <= 30 && least; k += 6) { const c = hits(e, k, strip); if (c < least) { least = c; out = k; if (e !== main) [main, other] = [other, main]; } }
      const spare = !hits(other, 0, [6, BUBBLE]) || !far(fam[0].a, fam[0].b);
      for (const e of [main, ...(spare && far(main[0].q, other[0].q) > 1 ? [other] : [])]) {
        const o = e === main ? out : 0;
        e.forEach(({ q, d, l }) => bubble(add(q, d, BUBBLE + o), l.say));
      }
      fam.forEach((l, i) => line(add(main[i].q, main[i].d, 6 + out), add(other[i].q, other[i].d, spare ? 6 : 2)));
      if (!rows) continue;
      const at0 = main.map((e) => add(e.q, e.d, out)), top = ROW + (rows > 1 ? STEP : 0) + 3;
      for (const [i, e] of main.entries()) for (const k of [ROW, top]) { see(add(at0[i], e.d, k), 1); }
      for (const k of [ROW, ...(rows > 1 ? [ROW + STEP] : [])]) along(add(at0[0], main[0].d, k), add(at0[at0.length - 1], main[main.length - 1].d, k), (p) => taken.put(p));
      const vals = fam.map((l) => l.at), view = G.main ? 'grids' : 'grids:' + G.id, sg = main === A ? first : -first;
      if (square) draw.push((S, kit, at) => { const p = at(at0[0]), k = axis === 'x' ? 1 : 0, base = p[k]; S[axis === 'x' ? 'chainH' : 'chainV'](vals, (v) => at([0, 0])[1 - k] + (v + (G.main ? 0 : G.at[1 - k])) / n, base + sg * ROW, base + sg * FROM, sg * STEP, view); });
      else draw.push((S, kit, at) => chain(S, kit, at0.map(at), main.map((e) => e.d), vals));
    }
    return { lines, ink, draw };
  }

  let past = 0; const c = P(G.at), rays = lines.filter((l) => l.ray), rings = lines.filter((l) => l.kind === 'arc'), out = rings[rings.length - 1], RO = out.r / n;
  for (const l of rays) {
    const d = [l.d[0], l.d[1]], q = add(c, d, RO), inn = rings.length > 1 ? add(c, d, rings[0].r / n) : c; let k = 0; while (k < 30 && bad(add(q, d, BUBBLE + k))) k += 6;
    past = Math.max(past, k);
    line(inn, add(q, d, 6 + k)); bubble(add(q, d, BUBBLE + k), l.say);
  }
  const wide = RO + 17 + past;   // the angles, past the bubble that stands farthest out
  if (rays.length > 1) {
    const as = rays.map((l) => (G.turn + l.at) * Math.PI / 180), arc = arcPts([0, 0], wide, as[0], as[as.length - 1]); for (const p of arc) { const q = [c[0] + p[0], c[1] + p[1]]; see(q, 5); taken.put(q); }
    draw.push((S, kit, at) => S.as('dim', () => {
      const o = at(c), H = dimStyle().h; S.P(arc.map((p) => [o[0] + p[0], o[1] + p[1]]), kit.STYLE.thin);
      for (const a of as) S.P([add(o, [Math.cos(a), Math.sin(a)], wide - 2), add(o, [Math.cos(a), Math.sin(a)], wide + 1.5)], kit.STYLE.thin);
      as.slice(1).forEach((a, i) => { const m = (a + as[i]) / 2, s = angText(rays[i + 1].at - rays[i].at), tight = (a - as[i]) * wide < textWidth(s, H) + 1; S.T(s, ...turned(add(o, [Math.cos(m), Math.sin(m)], wide + (tight && i % 2 ? 4 : 1)), m, H)); });
    }));
  }
  rings.forEach((l, i) => {
    const r = l.r / n;
    if (l.full) draw.push((S, kit, at) => S.C(at(c), r, { ...kit.STYLE.grid, fill: null })); else { const pts = arcPts(c, r, l.a0, l.a1); draw.push((S, kit, at) => S.P(pts.map(at), kit.STYLE.grid)); }
    let spot;
    if (l.full) {   // beside the ring, between two rays where there is room
      const gaps = rays.map((g, k) => { const next = rays[k + 1] || { at: rays[0].at + 360 }; return (G.turn + (g.at + next.at) / 2) * Math.PI / 180; }), at = (a) => add(c, [Math.cos(a), Math.sin(a)], r + R);
      spot = at(gaps.find((a) => !bad(at(a))) ?? gaps[i % gaps.length]);
    } else {
      const ends = [[l.a0, -1], [l.a1, 1]].map(([a, sg]) => ({ q: add(c, [Math.cos(a), Math.sin(a)], r), d: [-Math.sin(a) * sg, Math.cos(a) * sg] })), pick = [];
      for (const k of [0, 9, 18]) for (const e of ends) pick.push({ e, k });
      const { e, k } = pick.find(({ e, k }) => !bad(add(e.q, e.d, BUBBLE + k))) || pick[0];
      line(e.q, add(e.q, e.d, 6 + k)); spot = add(e.q, e.d, BUBBLE + k);
    }
    bubble(spot, l.say);
    const say = 'R ' + lenText(l.r), w = textWidth(say, 2.2); see(spot, R + 1); see(add(spot, [1, 0], R + 1 + w), 1);
    draw.push((S, kit, at) => { const [x, y] = at(spot); S.as('dim', () => S.labelFree(say, [[x + R + 0.8, y - 0.8, {}], [x - R - 0.8, y - 0.8, { align: 'right' }], [x, y + R + 1, { align: 'center' }], [x, y - R - 3, { align: 'center' }]], 2.2)); });
  });
  draw.push((S, kit, at) => { const o = at(c); S.as('grid', () => { S.P([add(o, [1, 0], -2), add(o, [1, 0], 2)], kit.STYLE.thin); S.P([add(o, [0, 1], -2), add(o, [0, 1], 2)], kit.STYLE.thin); }); });
  return { lines, ink, draw };
}

/** Where a text centered over point p goes, written square to the way `a` (radians) and never upside down: the arguments of S.T after the text. */
function turned(p, a, H) {
  let rot = a - Math.PI / 2; while (rot > Math.PI / 2 + 1e-6) rot -= Math.PI; while (rot <= -Math.PI / 2 + 1e-6) rot += Math.PI;
  const up = [-Math.sin(rot), Math.cos(rot)], out = Math.cos(a) * up[0] + Math.sin(a) * up[1] < 0 ? -H : 0;   // read from the other side: its foot is away from the center
  return [p[0] + up[0] * out, p[1] + up[1] * out, H, { align: 'center', rot }];
}
/** Spacings along lines that are not square to the sheet: a chain and the whole, their ends on the lines produced. */
function chain(S, kit, q, d, vals) { S.as('dim', () => rows(S, kit, q, d, vals)); }
function rows(S, kit, q, d, vals) {
  const thin = kit.STYLE.thin, H = dimStyle().h, last = q.length - 1, way = unit(q[0], q[last]); let rot = Math.atan2(way[1], way[0]); if (rot > Math.PI / 2 + 1e-6) rot -= Math.PI; else if (rot <= -Math.PI / 2 + 1e-6) rot += Math.PI;
  const up = [-Math.sin(rot), Math.cos(rot)], tick = [Math.cos(rot + Math.PI / 4) * 1.27, Math.sin(rot + Math.PI / 4) * 1.27], top = ROW + (last > 1 ? STEP : 0), whole = S.cadDims(1), each = last > 1 ? S.cadDims(last) : [];
  q.forEach((p, i) => { const end = i === 0 || i === last, to = end ? top : ROW; S.P([add(p, d[i], FROM), add(p, d[i], to + 1.5)], { ...thin, cd: [...each.slice(Math.max(0, i - 1), i + 1), ...(end ? whole : [])] }); });
  const one = (i, j, k, cd, n = 0) => {
    const a = add(q[i], d[i], k), b = add(q[j], d[j], k), s = lenText(vals[j] - vals[i]), short = far(a, b) < textWidth(s, H) + 1, m = add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], up, 0.8 + (short && n % 2 ? H + 0.6 : 0));
    S.P([a, b], { ...thin, cd, cdRec: cadDim(vals[j] - vals[i], [a, b], [add(q[i], d[i], FROM), add(q[j], d[j], FROM)]) }); for (const p of [a, b]) S.P([add(p, tick, -1), add(p, tick, 1)], { w: 0.35, cd });
    S.T(s, m[0], m[1], H, { align: 'center', rot, cd });
  };
  if (last > 1) for (let i = 1; i <= last; i++) one(i - 1, i, ROW, [each[i - 1]], i);
  one(0, last, top, whole);
}

export function layGrids(kit, grids, { pts }) {
  const further = grids.filter((G) => !G.main), whole = kit.area(), area = { ...whole, y1: whole.y1 - further.length * 3.2 }, lines = grids.map((G) => linesOf(G)), grounds = grids.map((G, i) => ground(G, lines[i])), main = grids.find((G) => G.main && G.x.length && G.y.length);
  const all = [...pts, ...grounds.flat()], box = { x0: Math.min(...all.map((p) => p[0])), y0: Math.min(...all.map((p) => p[1])), x1: Math.max(...all.map((p) => p[0])), y1: Math.max(...all.map((p) => p[1])) };
  const lay = (n) => {
    const taken = field(); for (const p of pts) taken.put([p[0] / n, p[1] / n]);
    const paper = grounds.map((g) => g.map((p) => [p[0] / n, p[1] / n])), got = grids.map((G, i) => layOne(G, n, taken, paper.filter((_, k) => k !== i && paper[k].length > 2)));
    const ink = [[box.x0 / n - 3, box.y0 / n - 3], [box.x1 / n + 3, box.y1 / n + 3], ...got.flatMap((g) => g.ink)];
    return { got, x0: Math.min(...ink.map((p) => p[0])), y0: Math.min(...ink.map((p) => p[1])), x1: Math.max(...ink.map((p) => p[0])), y1: Math.max(...ink.map((p) => p[1])) };
  };
  const W = area.x1 - area.x0, H = area.y1 - area.y0, laid = new Map(), at = (n) => laid.get(n) || laid.set(n, lay(n)).get(n);
  const s = sheetScale('views', kit.SCALES.find((n) => (box.x1 - box.x0) / n <= W && (box.y1 - box.y0) / n <= H && at(n).x1 - at(n).x0 <= W && at(n).y1 - at(n).y0 <= H) || kit.SCALES[kit.SCALES.length - 1]);
  const L = at(s), o = [area.x0 + (W - (L.x1 - L.x0)) / 2 - L.x0, area.y0 + (H - (L.y1 - L.y0)) / 2 - L.y0], put = (p) => [o[0] + p[0], o[1] + p[1]], M = (p) => put([p[0] / s, p[1] / s]);
  return {
    s, M, box: [...M([box.x0, box.y0]), ...M([box.x1, box.y1])],
    draw(S) { for (const g of L.got) for (const fn of g.draw) fn(S, kit, put); },
    /** Where each further grid is set out from, a line each under the sheet's heading. */
    notes(S) {
      further.forEach((G, i) => {
        const first = G.kind === 'radial' ? G.at : gridPoint(G, G.x[0].at, G.y[0].at), from = main ? [main.x[0].at, main.y[0].at] : [0, 0], sg = (v) => (v < 0 ? '−' : '') + lenText(Math.abs(v));
        const text = t(G.kind === 'radial' ? 'grids.sheet.center' : G.cross === 90 ? 'grids.sheet.zero' : 'grids.sheet.skew', { grid: G.name, node: G.kind === 'radial' ? '' : G.pre + G.y[0].label + '/' + G.pre + G.x[0].label, x: sg(first[0] - from[0]), y: sg(first[1] - from[1]), from: main ? main.y[0].label + '/' + main.x[0].label : '0, 0', a: angText(G.kind === 'radial' ? (G.turn + G.x[0].at) % 360 : G.turn), ray: G.pre + G.x[0].label, b: angText(G.cross ?? 90) });
        S.label(text, whole.x0 + 2, whole.y1 + 0.3 - 3.2 * i, 2);
      });
    },
  };
}

export function bayDiagonals(G) {
  if (G.kind === 'radial' || G.x.length < 2 || G.y.length < 2) return null;
  const at = (i, j) => gridPoint(G, G.x[i].at, G.y[j].at), name = (i, j) => G.pre + G.y[j].label + '/' + G.pre + G.x[i].label, bays = [], [m, k] = [G.x.length - 1, G.y.length - 1];
  for (let i = 1; i <= m; i++) for (let j = 1; j <= k; j++) { const [a, b, c, d] = [at(i - 1, j - 1), at(i, j - 1), at(i, j), at(i - 1, j)]; bays.push({ a, b, c, d, ac: far(a, c), bd: far(b, d) }); }
  return { bays, overall: { from: name(0, 0), to: name(m, k), d: far(at(0, 0), at(m, k)), from2: name(m, 0), to2: name(0, k), d2: far(at(m, 0), at(0, k)) } };
}
