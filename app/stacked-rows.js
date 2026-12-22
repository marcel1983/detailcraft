/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stacked-rows.js — what each view of a stacked assembly sheet dimensions (drawingSet's `layout: 'stacked'`), and the rows it does it with.
 * No DOM. Model coordinates are the assembly's own, [x, u, v]: x from the main part's cut start, which is 0; a base plate is before it.
 *
 *   VIEWS                       the three views, from the top of the sheet down: the flange (T, from +v), the web (F, from −u) and the
 *                               other flange (B, from −v): w is what goes up on the paper, z what comes towards the reader
 *   viewRows(G, view)           { above, below, total }: rows of stations along x. Each names both faces of the plates it places, so the
 *                               thickness and the clear distance between plates are there to read:
 *                                 T   above, the plates that pass the flange on that side; below, those on the other side when they
 *                                     differ, and the holes of this flange
 *                                 F   above, holes of the web and plates seen face on, with one hole; below, the plates within the flanges
 *                                 B   above, the plates seen face on past the flange, with one hole; below, the holes of this flange
 *                               a plate that leans gets its faces where it meets the member and its farthest point (plate-locate.js)
 *   viewColumns(G, view, node)  chains across the member beside one group of plates: hole gauges from the axis, then what sticks out
 *   groupsOf(G, nodes)          the groups of plates, and of holes with no plate by them
 *   labelsOf(G, view, nodes)    [{ text, parts, up, hidden }]: "2- p5" once for like plates of a group, on the web view with the side
 *                               they are on: (N/S) near, (F/S) far, (B/S) both
 *   rowBoth / colChain          draw them (dimrows.js draws the other sheets' rows)
 */
import { leanStations } from './plate-locate.js';
import { textWidth } from './pdf.js';
import { dimStyle, dimRec, lenText } from './dim-style.js';
import { sigOf } from './dim-adjust.js';

export const VIEWS = [
  { id: 'T', w: (q) => q[1], z: (q) => q[2], wk: 1, zk: 2, ws: 1, zs: 1, face: 'top' },
  { id: 'F', w: (q) => q[2], z: (q) => -q[1], wk: 2, zk: 1, ws: 1, zs: -1, face: 'web' },
  { id: 'B', w: (q) => -q[1], z: (q) => -q[2], wk: 1, zk: 2, ws: -1, zs: -1, face: 'bottom' },
];
const span = (l) => [Math.min(...l), Math.max(...l)];
export const uniq = (l, tol = 1.5) => { const out = []; for (const v of [...l].sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > tol) out.push(v); return out; };
const xs = (b) => span(b.pts.map((q) => q[0]));
const across = (b) => Math.abs(b.n[0]) > 0.7, faceOn = (b, view) => Math.abs(b.n[view.zk]) > 0.7;
const atEnd = (b, L) => { const [a, z] = xs(b); return across(b) && (z <= 5 || a >= L - 5); };
/** One place of a row of holes, or its first and last when they are not centred on the plate. */
const oneOrTwo = (v, [a, z]) => { const u = uniq(v, 0.6); return u.length < 2 ? u : u.every((p) => u.some((q) => Math.abs(p + q - a - z) < 1.5)) ? [u[0]] : [u[0], u[u.length - 1]]; };
const holesOf = (G, b) => G.holes.filter((h) => h.part === b.part);
const mainHoles = (G, view) => G.holes.filter((h) => h.part === G.main && Math.abs(h.a[view.zk]) > 0.99 && (view.id === 'F' || h.c[2] * view.zs > 0));

/** The faces of a plate across the member along x; leaning, where it meets the member, and in a view that shows it lean its farthest point too. */
function faces(G, b, view) {
  const l = leanStations(b, G.section);
  return !l ? xs(b) : l.k === view.wk ? [...l.contact, l.far] : l.contact;
}

export function viewRows(G, view) {
  const L = G.main.length, [xa, xb] = G.ext[0], half = G.section.width / 2, above = [], below = [];
  const ends = (v) => [...(xa < -0.6 ? [xa] : []), 0, ...v, L, ...(xb > L + 0.6 ? [xb] : [])];
  const add = (l, v) => { const u = uniq(v.filter((x) => x > 0.6 && x < L - 0.6)); if (u.length) l.push(ends(u)); };
  const mid = G.boxes.filter((b) => across(b) && !atEnd(b, L)), wide = (b) => { const [a, z] = span(b.pts.map((q) => q[1])); return a < -half - 5 || z > half + 5; };
  const flat = G.boxes.filter((b) => faceOn(b, view)), place = (l) => l.flatMap((b) => [...xs(b), ...oneOrTwo(holesOf(G, b).filter((h) => Math.abs(h.a[view.zk]) > 0.99).map((h) => h.c[0]), xs(b))]);
  const up = (b) => { const [a, z] = span(b.pts.map(view.w)); return a + z >= -6; }, own = mainHoles(G, view).map((h) => h.c[0]);
  const same = (p, q) => { const a = uniq(p), b = uniq(q); return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1.5); };
  if (view.id === 'F') {
    const drilled = flat.filter((b) => holesOf(G, b).length), inside = mid.filter((b) => !wide(b));
    add(above, [...own, ...place(drilled)]);
    add(below, [...(inside.length ? inside : mid).flatMap((b) => faces(G, b, view)), ...flat.filter((b) => !drilled.includes(b)).flatMap(xs)]);
  } else if (view.id === 'T') {
    const a = mid.filter((b) => wide(b) && up(b)).flatMap((b) => faces(G, b, view)), z = mid.filter((b) => wide(b) && !up(b)).flatMap((b) => faces(G, b, view));
    add(above, a.length ? a : z);
    if (a.length && !same(a, z)) add(below, z);
    add(below, own);
  } else {
    const a = place(flat.filter(up)), z = place(flat.filter((b) => !up(b)));
    add(above, a.length ? a : z);
    if (a.length && z.length && !uniq(z).every((v) => a.some((q) => Math.abs(q - v) < 1.5))) add(below, z);
    add(below, own);
  }
  return { above, below, total: ends([]) };
}

export function viewColumns(G, view, node) {
  const h = (view.id === 'F' ? G.section.depth : G.section.width) / 2, cols = [];
  const own = mainHoles(G, view).filter((q) => q.c[0] > node.x0 - 70 && q.c[0] < node.x1 + 70).map((q) => view.w(q.c));
  if (own.length) cols.push([0, ...own]);
  const drilled = node.boxes.filter((b) => faceOn(b, view)).flatMap((b) => oneOrTwo(holesOf(G, b).filter((q) => Math.abs(q.a[view.zk]) > 0.99).map((q) => view.w(q.c)), span(b.pts.map(view.w))));
  if (drilled.length) cols.push([0, ...drilled]);
  const [a, z] = span(node.boxes.flatMap((b) => b.pts.map(view.w)));
  if (a < -h - 0.6 || z > h + 0.6) cols.push([Math.min(a, -h), -h, h, Math.max(z, h)]);
  return cols.map((c) => uniq(c, 0.6)).filter((c) => c.length > 1);
}

/** The groups to dimension across the member: those of its plates, and the main part's holes that stand away from all of them. In order. */
export function groupsOf(G, nodes) {
  const out = [...nodes];
  let g = null;
  for (const x of G.holes.filter((h) => h.part === G.main).map((h) => h.c[0]).sort((a, b) => a - b)) {
    if (nodes.some((n) => x > n.x0 - 70 && x < n.x1 + 70)) { g = null; continue; }
    if (g && x - g.x1 < 400) g.x1 = x; else out.push(g = { x0: x, x1: x, boxes: [] });
  }
  return out.sort((a, b) => a.x0 - b.x0);
}

export function labelsOf(G, view, nodes) {
  const out = [], half = (view.id === 'F' ? G.section.depth : G.section.width) / 2;
  for (const node of nodes) {
    const by = new Map();
    for (const b of node.boxes) {
      const [a, z] = span(b.pts.map(view.id === 'F' ? view.z : view.w)), side = view.id === 'F' ? (z <= 6 ? -1 : a >= -6 ? 1 : 0) : a + z > 6 ? 1 : a + z < -6 ? -1 : 0;
      const k = b.mark + (view.id === 'F' ? '' : '|' + side);
      (by.get(k) || by.set(k, []).get(k)).push({ b, side });
    }
    for (const l of by.values()) {
      const near = l.filter((e) => e.side > 0), far = l.filter((e) => e.side < 0), both = view.id === 'F' && near.length && far.length, show = both ? (near.length >= far.length ? near : far) : l;
      const suffix = view.id !== 'F' ? '' : both ? ' (B/S)' : near.length ? ' (N/S)' : far.length ? ' (F/S)' : '';
      const top = Math.max(...show.flatMap((e) => e.b.pts.map(view.z)));
      out.push({ text: (show.length > 1 ? show.length + '- ' : '') + l[0].b.mark + suffix, parts: show.map((e) => e.b), up: view.id === 'F' ? 0 : l[0].side, hidden: view.id === 'F' ? !near.length && far.length > 0 : show.every((e) => { const w = span(e.b.pts.map(view.w)); return top < G.section.depth / 2 - 1 && w[0] > -half - 1 && w[1] < half + 1; }) });
    }
  }
  return out;
}

// ---- drawing ----
const THIN = { w: 0.13 }, TICK = { w: 0.3 }, hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const figure = (v) => { const r = Math.round(v); return (r < 0 ? '−' : '') + lenText(Math.abs(r)); };
/** A vertical line from y0 to y1 left open where it would run through a figure. */
function openLine(P, x, y0, y1, boxes, style) {
  let runs = [[Math.min(y0, y1), Math.max(y0, y1)]];
  for (const b of boxes) if (b.x0 < x && b.x1 > x) runs = runs.flatMap(([a, z]) => [[a, Math.min(z, b.y0)], [Math.max(a, b.y1), z]].filter(([p, q]) => q - p > 0.3));
  for (const [a, z] of runs) P([[x, a], [x, z]], style);
}

/** How far a row reaches outwards from its line, and where each running figure stands (one behind the other where they are close). */
function levels(vals, at) {
  const H = dimStyle().h, text = vals.map(figure), wide = Math.max(...text.map((s) => textWidth(s, H))) + 1.6, p = vals.map(at), lv = [];
  p.forEach((x, i) => { let n = 0; for (let j = i - 1; j >= 0; j--) if (x - p[j] < H + 0.9) n = Math.max(n, lv[j] + 1); lv.push(n); });
  return { H, text, wide, p, lv, reach: H * 1.6 + (Math.max(...lv) + 1) * wide };
}
export const rowReach = (vals, at) => levels(vals, at).reach;

/** A chain with the running positions at the end of its extension lines, outwards (dir 1 up, −1 down). from(v): where a line starts. taken: boxes to keep off. */
export function rowBoth(draw, { vals, at, line: y, dir: d, from, taken = [] }) {
  const { H, text, wide, p, lv, reach } = levels(vals, at), { P, T } = draw, gap = H * 1.6, own = [], put = [];
  draw.begin?.('h', y - d * 4, 'r' + sigOf(vals));
  vals.forEach((v, i) => { const c = y + d * (gap + lv[i] * wide + (wide - 1.6) / 2), w = textWidth(text[i], H); put.push([text[i], p[i] - 0.8, c - w / 2, { rot: Math.PI / 2 }]); own.push({ x0: p[i] - 0.9 - H * 0.75, x1: p[i] - 0.7, y0: c - w / 2 - 0.3, y1: c + w / 2 + 0.3 }); });
  for (let i = 1; i < vals.length; i++) {
    const n = Math.round(vals[i]) - Math.round(vals[i - 1]), s = lenText(n), w = textWidth(s, H), m = (p[i] + p[i - 1]) / 2;
    if (!n) continue;
    const box = (x, yy) => ({ x0: x - w / 2 - 0.4, x1: x + w / 2 + 0.4, y0: yy - 0.2, y1: yy + H * 0.75 + 0.3 }), clear = (b) => !own.some((o) => hit(o, b)) && !taken.some((o) => hit(o, b));
    const tries = p[i] - p[i - 1] > w + 1 ? [[m, y + 0.8]] : [...(i === 1 ? [[p[0] - w / 2 - 1.2, y + 0.8]] : i === vals.length - 1 ? [[p[i] + w / 2 + 1.2, y + 0.8]] : []), ...[0, 1, 2, 3, 4].flatMap((k) => [0, -1.5, 1.5, -3, 3].map((dx) => [m + dx, y - d * (1 + k * (H + 0.6)) - (d > 0 ? H : 0)]))];
    const [tx, ty] = tries.find(([a, b]) => clear(box(a, b))) || tries[0], id = draw.dimId?.();
    own.push(box(tx, ty));
    P([[p[i - 1], y], [p[i], y]], { ...THIN, ...(id ? { dim: [id], dimRec: dimRec(id, 'h', from(vals[i]), n, p[i] - p[i - 1]) } : {}) });
    T(s, tx, ty, H, { align: 'center', ...(id ? { dim: [id] } : {}) });
    draw.rec(n, {});
  }
  vals.forEach((v, i) => { openLine(P, p[i], from(v) + d, y + d * (gap + (lv[i] + 1) * wide - 0.8), own, THIN); P([[p[i] - 0.8, y - 0.8], [p[i] + 0.8, y + 0.8]], TICK); });
  for (const [s, x, yy, o] of put) T(s, x, yy, H, o);
  taken.push(...own);
  draw.end?.();
  return reach;
}

/**
 * The figures of a chain across the member, measured from its axis: its own edges (at −half and half) at half its rounded size, every other place
 * rounded. So its width is one figure all over the sheet, what is left at each side is alike, to half a millimetre (97.5 | 205 | 97.5), and the chain adds up.
 */
export function acrossFigures(vals, half) {
  const at = vals.map((v) => (Math.abs(Math.abs(v) - half) < 0.3 ? Math.sign(v) * Math.round(2 * half) / 2 : Math.round(v)));
  return at.slice(1).map((v, i) => v - at[i]);
}
export const acrossText = (n) => (dimStyle().units !== 'ftin' && n % 1 ? String(n) : lenText(n));

/** A chain across the member: line at paper x, extension lines from `from`. No running figures. cross: paper y of the lines that run through it.
 * half: half the member's size this way (acrossFigures). */
export function colChain(draw, { vals, at, line: x, from, taken = [], cross = [], half }) {
  const H = dimStyle().h, { P, T } = draw, p = vals.map(at), figures = acrossFigures(vals, half), own = [], sg = Math.sign(from - x) || 1;
  draw.begin?.('v', from, 'r' + sigOf(vals));
  for (const y of p) { P([[from, y], [x - sg * 1.2, y]], THIN); P([[x - 0.8, y - 0.8], [x + 0.8, y + 0.8]], TICK); }
  for (let i = 1; i < vals.length; i++) {
    const n = figures[i - 1], s = acrossText(n), w = textWidth(s, H), m = (p[i] + p[i - 1]) / 2;
    if (!n) continue;
    const box = (yy, right) => ({ x0: right ? x + 0.6 : x - 0.9 - H * 0.75, x1: right ? x + 0.9 + H * 0.75 : x - 0.6, y0: yy - w / 2 - 0.3, y1: yy + w / 2 + 0.3 }), clear = (b) => ![...own, ...taken].some((o) => hit(o, b));
    const free = (yy) => !cross.some((c) => c > yy - w / 2 - 0.3 && c < yy + w / 2 + 0.3), slack = (p[i] - p[i - 1] - w) / 2 - 0.8, slide = [m]; for (let d = 0.5; d <= slack; d += 0.5) slide.push(m + d, m - d);
    const tries = p[i] - p[i - 1] > w + 0.6 ? [...slide.filter(free), ...slide].map((yy) => [yy, false]) : [...(i === 1 ? [[p[0] - w / 2 - 1.2, false]] : i === vals.length - 1 ? [[p[i] + w / 2 + 1.2, false]] : []), [m, true], ...[2, -2, 4, -4, 6, -6].flatMap((dy) => [[m + dy, true], [m + dy, false]])];
    const [ty, right] = tries.find(([a, b]) => clear(box(a, b))) || tries[0], id = draw.dimId?.();
    own.push(box(ty, right));
    P([[x, p[i - 1]], [x, p[i]]], { ...THIN, ...(id ? { dim: [id], dimRec: dimRec(id, 'v', from, n, p[i] - p[i - 1]) } : {}) });
    T(s, right ? x + 0.8 + H * 0.75 : x - 0.8, ty, H, { align: 'center', rot: Math.PI / 2, ...(id ? { dim: [id] } : {}) });
    draw.rec(n, {});
  }
  taken.push(...own, { x0: x - 1, x1: x + 1, y0: p[0] - 1, y1: p[p.length - 1] + 1 });
  draw.end?.();
}
