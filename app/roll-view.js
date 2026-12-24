/* SPDX-License-Identifier: Apache-2.0 */
/**
 * roll-view.js — a rolled piece drawn as it comes from the rolls, to one scale, with what it is rolled and checked by (roll-data.js): on a part drawing, and on an assembly
 * drawing with the pieces welded to it where they really are. No DOM. Paper mm.
 *
 *   rolledOf({ part, subs, welds, offsets, notes }, kit) → what is to be drawn, worked out once, or null for a piece that is not rolled:
 *       part    the built part, as rolled · subs [{ part, mark }] what is welded to it, as built · welds [{ w, tail }] the welds to it
 *       kit     drawings.js KIT
 *       notes   lines written with it (the bender has to confirm; the project's own words on tolerance) · texts under its tables
 *   planRolled(R, w, h, { least, foot, letters }) → { n, … } how it goes in a room that size: 1:n; null when it does not, or smaller on the paper than `least` mm
 *       letters: the heights its tables may have
 *       foot: { w, h } the bottom left of that room, beside a title block that takes the rest of its width: tables go there, the views over it
 *   drawRolled(S, R, box, plan)    draws it in { x0, y0, x1, y1 }
 *   joined(lines) → lines that go on from one another, as polylines
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { lenText, dimStyle } from './dim-style.js';
import { partSolid, viewOf } from './solidview.js';
import { rolledPoint, stations, dirAt } from './curve.js';
import { rollFigures, placeAlong, spotOn, offLine } from './roll-data.js';
import { alongDim, radiusMark } from './curve-dims.js';
import { handTip } from './hand-welds.js';
import { weldForm } from './marks.js';
import { add, sub, mul, dot } from './geom.js';

const SCALES = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 500], CENTER = { w: 0.13, dash: [4, 1, 0.6, 1] }, THIN = { w: 0.18 };
const deg = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d) + '°', MOST_WELDS = 12, MOST_ROWS = 40;

export function rolledOf({ part, subs = [], welds = [], offsets = 0, notes = [] }, kit) {
  const D = rollFigures(part, { offsets }); if (!D) return null;
  const solids = [part, ...subs.map((q) => q.part)].map(partSolid), ends = solids.map((s) => s.ends.flatMap((q) => q.loops[0]));
  const places = subs.map((q, i) => ({ ...q, ...touch(part, D, ends[i + 1]) })).sort((a, b) => a.s - b.s);
  const views = D.views.map((v) => {
    const P = (p) => { const q = sub(p, v.o); return [dot(q, v.R), dot(q, v.U), dot(q, v.N)]; }, pts = [...ends.flat(), ...D.check.rows.map((r) => r.p)].map(P), rg = (k) => [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))];
    return { ...v, P, x: rg(0), y: rg(1) };
  });
  const own = ends[0].map(views[0].P), over = (k) => Math.max(...own.map((q) => q[k])) - Math.min(...own.map((q) => q[k]));
  return { part, D, kit, solids, ends, places, views, welds, notes: [...(D.helix ? [t('curve.said.confirm')] : []), ...notes], size: [over(0), over(1)] };
}

/** Where a piece touches the member: the middle of its corners nearest to the steel. */
function touch(part, D, pts) {
  const w = part.profile.width / 2, h = part.profile.depth / 2, cl = (v, m) => Math.max(-m, Math.min(m, v));
  const all = pts.map((p) => { const q = spotOn(part, p), s = Math.max(0, Math.min(D.dev, q.s)), u = cl(q.u, w), v = cl(q.v, h); return { s, u, v, d: Math.hypot(q.s - s, q.u - u, q.v - v) }; }), least = Math.min(...all.map((q) => q.d));
  const on = all.filter((q) => q.d < least + 1), mean = (k) => on.reduce((a, q) => a + q[k], 0) / on.length, s = mean('s'), u = mean('u'), v = mean('v'), a = placeAlong(part, s);
  return { s, p: add(a.p, add(mul(a.u, u), mul(a.v, v))) };
}

// ---- tables ----

/** A table of texts: columns as wide as their words, figures to the right. rows[0]: the head. */
function grid(title, rows, H, { left = [0], note = '' } = {}) {
  const gap = 0.9 * H, ws = rows[0].map((_, c) => Math.max(...rows.map((r, i) => textWidth(r[c] ?? '', H, i === 0)))), lh = 1.6 * H, cols = ws.reduce((a, x) => a + x + gap, -gap), w = Math.max(cols, textWidth(title, H * 1.05, true), note ? textWidth(note, H) : 0);
  return { w, h: (rows.length + 1 + (note ? 1 : 0)) * lh + 1, draw(S, x, y) {
    S.T(title, x, y - H, H * 1.05, { bold: true });
    let yy = y - H - lh; if (note) { S.T(note, x, yy, H); yy -= lh; }
    rows.forEach((r, i) => { let xx = x; r.forEach((s, c) => { const l = left.includes(c); if (s) S.T(s, l ? xx : xx + ws[c], yy, H, { bold: i === 0, align: l ? 'left' : 'right' }); xx += ws[c] + gap; }); if (!i) S.P([[x, yy - 0.35 * H], [x + cols, yy - 0.35 * H]], THIN); yy -= lh; });
  } };
}
/** The same lying down: rows[i][0] names the row. */
function band(title, rows, H, note) {
  const gap = 0.9 * H, ws = rows[0].map((_, c) => Math.max(...rows.map((r) => textWidth(r[c] ?? '', H, c === 0)))), lh = 1.6 * H, cols = ws.reduce((a, x) => a + x + gap, -gap), w = Math.max(cols, textWidth(title, H * 1.05, true), note ? textWidth(note, H) : 0);
  return { w, h: (rows.length + 1 + (note ? 1 : 0)) * lh + 1, draw(S, x, y) {
    S.T(title, x, y - H, H * 1.05, { bold: true });
    let yy = y - H - lh; if (note) { S.T(note, x, yy, H); yy -= lh; }
    rows.forEach((r, i) => { let xx = x; r.forEach((s, c) => { S.T(s, c ? xx + ws[c] : xx, yy, H, { bold: c === 0 || i === 0, align: c ? 'right' : 'left' }); xx += ws[c] + gap; }); if (!i) S.P([[x, yy - 0.35 * H], [x + cols, yy - 0.35 * H]], THIN); yy -= lh; });
  } };
}
const pick = (a, b, w) => (a.w <= w || a.w <= b.w ? a : b);
/** The outside of a run in words, as the cut view of the piece shows it. */
const outside = (r) => t('roll.out.' + r.axis + (r.side < 0 ? '.minus' : '.plus'));

function tables(R, H, w) {
  const key = H + '|' + Math.round(w / 6), known = (R.tabs ||= new Map()).get(key); if (known) return known;
  const out = made(R, H, Math.round(w / 6) * 6); R.tabs.set(key, out); return out;
}
/** Lines of words, as a table. */
function wordy(lines, w, H, wrapped) {
  const all = lines.flatMap((s) => wrapped(s, Math.min(w, 190), H)), lh = 1.7 * H;
  return { w: Math.max(...all.map((s) => textWidth(s, H, true))), h: all.length * lh + 1, draw(S, x, y) { all.forEach((s, i) => S.T(s, x, y - H - i * lh, H, { bold: true })); } };
}
function made(R, H, w) {
  const { D, part } = R, L = lenText, out = [], C = D.check, col = (k) => t('roll.col.' + k);
  if (D.helix) {
    const h = D.helix, rows = [['helix.r', L(h.R)], ['helix.faces', L(h.inner) + ' / ' + L(h.outer)], ['helix.turn', deg(Math.abs(h.turn), 2) + ' ' + t(h.turn > 0 ? 'curve.way.ccw' : 'curve.way.cw')], ['helix.hand', t(h.right ? 'curve.hand.right' : 'curve.hand.left')], ['helix.h', L(Math.abs(h.H))], ['helix.pitch', L(h.pitch)], ['helix.climb', deg(h.climb, 2)], ['helix.dev', L(D.dev)], ['helix.plan', L(h.plan)], ['helix.bar', L(h.bar)], ['helix.out', outside(D.runs[0])], ['helix.twist', t('roll.helix.twist-of', { perm: deg(h.perM, 2), all: deg(h.twist, 1) })]].map(([k, v]) => [t('roll.' + k), v]);
    const half = Math.ceil(rows.length / 2), wide = grid(t('roll.t.helix'), [[col('what'), col('value'), '', col('what'), col('value')], ...rows.slice(0, half).map((r, i) => [...r, '', ...(rows[half + i] || ['', ''])])], H, { left: [0, 1, 2, 3, 4] });
    out.push(wide.w <= w ? wide : grid(t('roll.t.helix'), [[col('what'), col('value')], ...rows], H, { left: [0, 1] }));
  } else {
    const many = D.runs.length > 1, head = [...(many ? ['run'] : []), 'length', ...(many ? ['from', 'to'] : []), 'r', 'r-in', 'r-out', 'angle', 'chord', 'rise', ...(D.kind === 'space' ? ['plane'] : []), 'out'].map(col), dash = '–';
    const row = (r, i) => [...(many ? [String(i + 1)] : []), L(r.L), ...(many ? [L(r.a), L(r.b)] : []), ...(r.R ? [L(r.R), L(r.inner), L(r.outer), deg(r.angle, 2), L(r.chord), L(r.rise)] : [t('roll.straight'), dash, dash, dash, dash, dash]), ...(D.kind === 'space' ? [r.R ? t('roll.plane.' + r.axis) : dash] : []), r.R ? outside(r) : dash];
    const n = head.length - 1; out.push(grid(many ? t('roll.t.runs') : t('roll.t.arc'), [head, ...D.runs.map(row)], H, { left: D.kind === 'space' ? [n - 1, n] : [n] }));
  }
  const words = C.mode === 'turn' ? 'turn' : (C.face !== 'in' ? 'center' : C.both ? 'side' : 'in') + (C.mode === 'along' ? '.along' : ''), rows = C.rows, ax = D.kind === 'space';
  const lines = C.mode === 'turn' ? [['no', (r) => String(r.n)], ['turn', (r) => deg(r.turn)], ['along', (r) => L(r.s)], ['x', (r) => L(r.x)], ['y', (r) => L(r.y)], ['height', (r) => L(r.z)]]
    : [['no', (r) => String(r.n)], ...(C.mode === 'along' ? [['along', (r) => L(r.s)]] : []), [C.mode === 'along' ? 'x' : 'string', (r) => L(r.x)], [ax ? 'off-elev' : C.mode === 'along' ? 'y' : 'off', (r) => L(r.y)], ...(ax ? [['off-plan', (r) => L(r.z)]] : [])];
  const table = lines.map(([k, f]) => [col(k), ...rows.map(f)]), from = C.from.some((v) => v > 0.5) ? ' ' + t('roll.check.from', { a: L(C.from[0]), b: L(C.from[1]) }) : '', note = [C.mode === 'string' ? t(C.face === 'in' ? 'roll.check.len' : 'roll.check.line', { l: L(C.len) }) + from : '', !C.both && !ax ? '' : ax ? t('roll.check.up') : t('roll.check.both', { face: t('roll.out.' + D.axis + (D.side < 0 ? '.plus' : '.minus')), plus: t('roll.out.' + D.axis + (D.side < 0 ? '.minus' : '.plus')) })].filter(Boolean).join('  ');
  const title = t('roll.t.check.' + words); out.push(pick(band(title, table, H, note), grid(title, rows.length ? table[0].map((_, c) => table.map((r) => r[c])) : table, H, { left: [], note }), w));
  if (R.places.length) {
    const show = R.places.slice(0, MOST_ROWS), at = (q) => (C.mode === 'turn' ? null : offLine(C, q.p)), cells = show.map((q) => { const o = at(q); return [q.mark, L(q.s), ...(o ? [L(o.x), L(o.y), ...(ax ? [L(o.z)] : [])] : [])]; });
    const head = ['mark', 'along', ...(C.mode === 'turn' ? [] : ['string', ax ? 'off-elev' : 'off', ...(ax ? ['off-plan'] : [])])].map(col), half = cells.length > 8 ? Math.ceil(cells.length / 2) : 0, blank = head.map(() => '');
    const list = half ? [[...head, '', ...head], ...cells.slice(0, half).map((r, i) => [...r, '', ...(cells[half + i] || blank)])] : [head, ...cells];
    out.push(grid(t('roll.t.welded') + (R.places.length > show.length ? ' ' + t('sheet.field.more', { n: R.places.length - show.length }) : ''), list, H, { left: half ? [0, head.length + 1] : [0] }));
  }
  if (R.notes.length) out.push(wordy(R.notes, w, H, R.kit.wrapped));
  return out;
}
/** The tables side by side from the left, in as many lines as they need. */
function flow(list, w) {
  const at = []; let x = 0, y = 0, tall = 0;
  for (const b of list) { if (b.w > w) return null; if (x && x + b.w > w) { x = 0; y += tall + 2; tall = 0; } at.push({ b, x, y }); x += b.w + 7; tall = Math.max(tall, b.h); }
  return { at, h: y + tall };
}

// ---- the plan ----

/** What a view needs round it: its heading, the radii on the outside, the string and the dimensions on the inside. */
function around(R, i) {
  const { D } = R, busy = R.places.length || R.welds.length ? 8 : 0, V = R.views[i], cross = D.check.both ? 4 : 0;
  if (D.helix) return i ? { l: 12, r: 14, t: 11, b: 6 } : { l: 14, r: 14, t: 18, b: 10 };
  const up = dot(D.check.Y || V.U, V.U) >= 0, folds = D.check.mode === 'along';
  if (i) return { l: 10 + busy, r: 10 + busy, t: 13, b: 9 };
  return up ? { l: 12 + busy, r: 12 + busy, t: 23 + busy, b: folds ? 14 : 21 + cross } : { l: 12 + busy, r: 12 + busy, t: folds ? 22 : 29 + cross, b: 14 + busy };
}
export function planRolled(R, w, h, { least = 45, foot = null, letters = [2.8, 2.5, 2.2, 1.9] } = {}) {
  let best = null;
  const size = R.views.map((v, i) => ({ m: around(R, i), w: v.x[1] - v.x[0], h: v.y[1] - v.y[0] })), one = (q, n) => [q.w / n + q.m.l + q.m.r, q.h / n + q.m.t + q.m.b], up = h - (foot?.h || 0);
  for (const H of letters) {
    let low = [], high = [];
    if (foot) for (const b of tables(R, H, foot.w)) { const f = flow([...low, b], foot.w); if (f && f.h <= foot.h) low.push(b); else high.push(b); }
    if (foot && high.length) { const all = tables(R, H, w); high = high.map((b) => all[tables(R, H, foot.w).indexOf(b)]); }   // as wide as the sheet lets them
    if (!foot) high = tables(R, H, w);
    const T = flow(high, w), F = foot ? flow(low, foot.w) : null; if (!T || T.h > up - 30) continue;
    const vh = up - T.h - (T.at.length ? 3 : 0);
    const go = (n) => { const b = size.map((q) => one(q, n)); if (b.length === 1) return b[0][0] <= w && b[0][1] <= vh ? 'one' : null; return b[0][0] + b[1][0] <= w && Math.max(b[0][1], b[1][1]) <= vh ? 'beside' : Math.max(b[0][0], b[1][0]) <= w && b[0][1] + b[1][1] <= vh ? 'over' : null; };
    const n = SCALES.find(go); if (!n || Math.max(...size.map((q) => Math.max(q.w, q.h))) / n < least) continue;
    if (!best || n < best.n * 0.65) best = { n, H, T, F, foot, way: go(n), size };   // smaller words only for a much larger view
  }
  return best;
}

// ---- drawing it ----

/** Pieces of lines that go on from one another without a corner, as one. */
export function joined(lines) {
  const key = (p) => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20), by = new Map(), left = new Set(lines), out = [];
  for (const l of lines) for (const e of [0, 1]) { const k = key(l[e]); (by.get(k) || by.set(k, []).get(k)).push(l); }
  const next = (p, q) => {   // from p to q, and on
    const d = [q[0] - p[0], q[1] - p[1]], n = Math.hypot(...d) || 1; let best = null, c0 = Math.cos(0.35);
    for (const l of by.get(key(q)) || []) { if (!left.has(l)) continue; const e = key(l[0]) === key(q) ? 1 : 0, f = [l[e][0] - q[0], l[e][1] - q[1]], c = (f[0] * d[0] + f[1] * d[1]) / n / (Math.hypot(...f) || 1); if (c > c0) { c0 = c; best = [l, l[e]]; } }
    return best;
  };
  for (const l of lines) {
    if (!left.delete(l)) continue;
    const pts = [...l]; for (const end of [1, 0]) for (;;) { const [p, q] = end ? pts.slice(-2) : [pts[1], pts[0]], m = next(p, q); if (!m) break; left.delete(m[0]); if (end) pts.push(m[1]); else pts.unshift(m[1]); }
    out.push(pts);
  }
  return out;
}

export function drawRolled(S, R, box, plan) {
  const { n, T, F, foot, way, size } = plan, walls = [[-1e4, -1e4, box.x0, 1e4], [box.x1, -1e4, 1e4, 1e4], [-1e4, box.y1, 1e4, 1e4], [-1e4, -1e4, 1e4, box.y0 + (foot?.h || 0) + (T.at.length ? T.h : 0)]].map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1 })), w = box.x1 - box.x0, tops = R.views.map((_, i) => { const q = size[i], bw = q.w / n + q.m.l + q.m.r, bh = q.h / n + q.m.t + q.m.b; return { bw, bh }; });
  const gap = way === 'beside' ? (w - tops[0].bw - tops[1].bw) / 2 : 0;
  S.taken.push(...walls);   // its words stay in its room
  R.views.forEach((v, i) => {
    const q = size[i], x0 = way === 'beside' ? box.x0 + gap / 2 + i * (tops[0].bw + gap) : box.x0 + (w - tops[i].bw) / 2, y1 = way === 'over' && i ? box.y1 - tops[0].bh : box.y1;
    one(S, R, v, i, { n, X: (x) => x0 + q.m.l + (x - v.x[0]) / n, Y: (y) => y1 - q.m.t - (v.y[1] - y) / n, top: y1, left: way === 'one' ? Math.max(box.x0, Math.min(x0, box.x0 + 20)) : x0 });
  });
  for (const w0 of walls) S.taken.splice(S.taken.indexOf(w0), 1);
  const from = S.items.length;
  S.inView('rolled:tables', () => { for (const q of T.at) q.b.draw(S, box.x0 + q.x, box.y0 + (foot?.h || 0) + T.h - q.y); for (const q of F?.at || []) q.b.draw(S, box.x0 + q.x, box.y0 + F.h - q.y); });
  for (const it of S.items.slice(from)) if (it.k === 'text') S.taken.push(R.kit.textBox(it.s, it.x, it.y, it.h, it));
}

/** One view: the steel, its holes, its lines, and what it is dimensioned by. */
function one(S, R, v, i, { n, X, Y, top, left }) {
  const { D, part, kit } = R, C = D.check, M = (p) => { const q = v.P(p); return [X(q[0]), Y(q[1])]; }, id = v.id, pad = 50, L = lenText;
  S.inView(id, () => {
    const b = [X(v.x[0]), Y(v.y[0]), X(v.x[1]), Y(v.y[1])];
    S.track.frame(id, X, Y, b);
    S.view(id, X, Y, b, { o: v.o, R: v.R, U: v.U, space: 'world', ids: [part, ...R.places.map((q) => q.part)].map((p) => p.id), part: (k) => (k === part.id ? part : R.places.find((q) => q.part.id === k)?.part || null) });
    const { lines } = viewOf(R.solids, { o: v.o, R: v.R, U: v.U, N: v.N, win: [v.x[0] - pad, v.x[1] + pad, v.y[0] - pad, v.y[1] + pad], step: Math.max(5, n) });
    for (const l of joined(lines)) S.P(l.map(([x, y]) => [X(x), Y(y)]), { w: 0.35 });
    if (R.places.length) { S.region('part:' + part.id, [[b[0], b[1]], [b[2], b[3]]]); for (const q of R.places) S.region('part:' + q.part.id, partSolid(q.part).ends.flatMap((e) => e.loops[0]).map(M)); }
    holes(S, R, v, X, Y, n);
    // the center line, and where one run meets the next
    const xs = stations(part.curve, 0, part.length), bare = { ...part, endCuts: null };
    S.P(xs.map((x) => M(rolledPoint(bare, x, 0, 0))), CENTER);
    const paper = (d) => { const q = [dot(d, v.R), dot(d, v.U)], l = Math.hypot(...q); return l > 1e-6 ? [q[0] / l, q[1] / l] : [0, 1]; };
    const flat = D.kind === 'flat', seen = (r) => !D.helix && r.R && (flat || (r.axis === 'strong') === (v.key === 'elevation'));   // the plane it bends in is the one shown, or near it
    if (C.mode !== 'turn') checkLines(S, R, v, i, M, id); else helixLines(S, R, v, M, id, X, Y);
    D.joints.forEach((s, k) => {
      const a = placeAlong(part, s), axis = D.axis || (v.key === 'elevation' ? 'strong' : 'weak'), d = paper(axis === 'weak' ? a.u : a.v), p = M(a.p), h = (axis === 'weak' ? part.profile.width : part.profile.depth) / 2 / n + 2, sg = dot(a[axis === 'weak' ? 'u' : 'v'], C.Y || v.U) < 0 ? -1 : 1;
      S.P([[p[0] - d[0] * h, p[1] - d[1] * h], [p[0] + d[0] * h, p[1] + d[1] * h]], { w: 0.25 });
      if (i && !flat) return;
      const tip = [p[0] + sg * d[0] * h, p[1] + sg * d[1] * h]; S.mark('mark', part.id + ':T' + (k + 1), tip, () => S.labelFree(t('roll.tangent', { s: L(s) }), spots(tip, sg < 0 ? [-d[0], -d[1]] : d, 2.4), 2.4, [tip]));
    });
    D.runs.forEach((r, k) => {
      const a = placeAlong(part, (r.a + r.b) / 2), many = D.runs.length > 1;
      if (D.helix) return;
      if (!r.R) { if (i) return; const d = paper(D.axis === 'weak' ? a.u : a.v), p = M(a.p), sg = d[1] < 0 ? -1 : 1, h = (D.axis === 'weak' ? part.profile.width : part.profile.depth) / 2 / n + 2.5, q = [p[0] + sg * d[0] * h, p[1] + sg * d[1] * h]; S.mark('mark', part.id + ':R' + (k + 1), p, () => S.labelFree(t('roll.run-straight', { i: k + 1, l: L(r.L) }), spots(q, [sg * d[0], sg * d[1]], 2.4), 2.4, [p])); return; }
      if (!seen(r)) return;
      radiusMark(S, kit, part.id + ':R' + (k + 1), M(a.p), paper(mul(r.axis === 'weak' ? a.u : a.v, r.side)), many ? t('roll.run-arc', { i: k + 1, r: L(r.R), a: deg(r.angle) }) : t('roll.arc', { r: L(r.R), a: deg(r.angle) }), { must: true, h: 2.6 });
    });
    for (const [s, k] of [[0, 'start'], [D.dev, 'end']]) { const a = placeAlong(part, s), d = paper(mul(a.x, s ? 1 : -1)), p = M(a.p); S.mark('mark', part.id + ':' + k, p, () => S.labelFree(t('roll.' + k), spots([p[0] + d[0] * 1.5, p[1] + d[1] * 1.5], d, 2.4), 2.4, [p])); }
    marksOf(S, R, i, M);
    S.T(t('roll.v.' + v.key) + '  1:' + n, left, top - 4.5, 3.2, { bold: true });
    S.T(t(D.helix && i ? 'roll.seen.axis' : 'roll.seen.' + v.key) + (flat && D.runs.filter((r) => r.R).length === 1 ? '  ' + t('shopdwg.roll.side.' + D.axis + (D.side < 0 ? '.minus' : '.plus')) + '.' : ''), left, top - 8.6, 2.4);
  });
}
/** Places for a word at a point, going out along d. */
const spots = (p, d, h) => [1, 3, 6, 9, 13].flatMap((r) => [0, 0.5, -0.5].map((a) => { const c = Math.cos(a), s = Math.sin(a), e = [d[0] * c - d[1] * s, d[0] * s + d[1] * c], q = [p[0] + e[0] * r, p[1] + e[1] * r]; return [q[0], q[1] - (e[1] < -0.5 ? 0.9 * h : e[1] > 0.5 ? 0 : 0.36 * h), { align: e[0] > 0.5 ? 'left' : e[0] < -0.5 ? 'right' : 'center' }]; }));

/** The string (or the line on the floor), the numbered points, the chord of the center line and the rise. */
function checkLines(S, R, v, i, M, id) {
  const keep = (o, s) => { const w = textWidth(s, dimStyle().h) / 2 + 0.6; S.taken.push({ x0: o.text[0] - w, x1: o.text[0] + w, y0: o.text[1] - 0.6, y1: o.text[1] + dimStyle().h + 0.4 }); };   // nothing is written on a figure
  const { D, part } = R, C = D.check, L = lenText, [A, B] = C.ends, a = M(A), b = M(B), axis = i ? C.Z : C.Y, y2 = (d) => [dot(d, v.R), dot(d, v.U)], up = y2(axis), folds = C.mode === 'along', shut = Math.hypot(b[0] - a[0], b[1] - a[1]) < 2;
  if (!shut) S.P([a, b], { w: 0.25, dash: [3, 1, 0.6, 1] });
  const d = shut ? [1, 0] : [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])];
  const all = C.rows.map((r) => M(r.p)), mid0 = [0, 1].map((k) => all.reduce((s, q) => s + q[k], 0) / all.length);
  for (const r of C.rows) {
    const p = M(r.p), y = i ? r.z : r.y, foot = M(add(A, mul(C.X, r.x)));
    if (!folds) S.P([foot, p], { w: 0.13 }); S.C(p, 0.45, { w: 0.18, fill: true });
    const sg = y < -0.5 ? 1 : -1, e = [mid0[0] - p[0], mid0[1] - p[1]], el = Math.hypot(...e) || 1, tip = r.n === 1 ? -2.8 : r.n === C.rows.length ? 3.2 : 0, q = folds ? [p[0] + e[0] / el * 3, p[1] + e[1] / el * 3 - 0.8] : [foot[0] + d[0] * tip + up[0] * sg * 1.8, foot[1] + d[1] * tip + up[1] * sg * 1.8 + (up[1] * sg < 0 ? -1.8 : 0)];
    number(S, R, r.n, [q, ...(folds ? [] : [[-sg, 0], [sg, -2.6], [sg, 2.6], [-sg, 3], [sg, -5], [sg, 5]].map(([z, m]) => [foot[0] + d[0] * (tip + m) + up[0] * z * 1.8, foot[1] + d[1] * (tip + m) + up[1] * z * 1.8 + (up[1] * z < 0 ? -1.8 : 0)]))]);
  }
  if (shut || i) return;
  const left = [-d[1], d[0]], inn = up[0] * left[0] + up[1] * left[1] > 0 ? -1 : 1, mid = C.rows[(C.rows.length - 1) / 2], past = Math.max(0, ...R.ends.flat().map((q) => { const z = M(q); return inn * ((z[0] - a[0]) * left[0] + (z[1] - a[1]) * left[1]); }));   // how far the steel reaches past that line, on the dimensions' side
  if (!folds) { const label = t(C.face === 'in' ? 'roll.dim.string' : 'roll.dim.chord', { l: L(C.len) }); keep(alongDim(S, id, a, b, { off: inn * (past + 7.5), value: C.len, label, from: inn * 1 }), label); }
  if (C.face === 'in') {   // the chord of the center line, farther out
    const p = M(placeAlong(part, 0).p), q = M(placeAlong(part, D.dev).p), down = (z) => (z[0] - a[0]) * left[0] + (z[1] - a[1]) * left[1], far = inn < 0 ? Math.min(down(p), down(q)) : Math.max(down(p), down(q));
    const label = t('roll.dim.chord', { l: L(D.chord) });
    keep(alongDim(S, id, p, q, { off: (past + (folds ? 8 : 14.5)) * inn - far * (Math.abs(q[1] - p[1]) < 0.05 ? 1 : 0), value: D.chord, label, from: inn }), label);
  }
  if (!folds && !C.both && mid.y > 0.5) { const f = M(add(A, mul(C.X, mid.x))), p = M(mid.p); if (Math.hypot(p[0] - f[0], p[1] - f[1]) >= 3) { const o = alongDim(S, id, f, p, { off: 0, value: mid.y, side: 1 }); S.taken.push({ x0: o.text[0] - 3, x1: o.text[0] + 3, y0: o.text[1] - 2, y1: o.text[1] + 3 }); } }
}
/** A point's number at the first of the places where no line or word is, else at the first. */
function number(S, R, n, places) {
  const s = String(n), box = ([x, y]) => ({ x0: x - 1.6, x1: x + 1.6, y0: y - 0.6, y1: y + 2.4 }), q = places.find((p) => S.open(box(p)) && !R.kit.linesAt(S, s, p[0], p[1], 2.2, { align: 'center' }, 0.3)) || places[0];
  S.T(s, q[0], q[1], 2.2, { align: 'center' }); S.taken.push(box(q));
}
/** A helix: its axis, the radius in plan, the numbered points and, seen from the side, its height. */
function helixLines(S, R, v, M, id, X, Y) {
  const { D, part, kit } = R, C = D.check, H = D.helix, c = M(C.center), L = lenText, plan = v.key === 'plan', rows = C.rows;
  if (plan) { for (const [e, f] of [[4, 0], [0, 4]]) S.P([[c[0] - e, c[1] - f], [c[0] + e, c[1] + f]], CENTER); for (const r of [rows[0], rows.at(-1)]) S.P([c, M(r.p)], CENTER); }
  for (const r of rows) {
    const p = M(r.p), d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...d) || 1, full = r.n > 1 && r.turn >= 360 - 1e-6, e = [d[0] / l, d[1] / l];
    S.C(p, 0.45, { w: 0.18, fill: true });
    number(S, R, r.n, plan ? [0, 2.4, -2.4, 4.5, -4.5].flatMap((k) => [4, 6.5, -6, 9].map((z) => { const m = z < 0 ? z : z + (full ? 4 : 0); return [p[0] - e[0] * m - e[1] * k, p[1] - e[1] * m + e[0] * k - 0.8]; }))
      : [3, 5, 8, 11].flatMap((k) => [[1, -1], [-1, 1], [1, 1], [-1, -1], [1, 0], [-1, 0]].map(([x, y]) => [p[0] + x * k, p[1] + y * k * 0.9 - 0.8])));
  }
  if (plan) { const a = placeAlong(part, D.dev * 0.5), p = M(a.p), d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...d) || 1; radiusMark(S, kit, part.id + ':R1', p, [d[0] / l, d[1] / l], t('roll.arc-plan', { r: L(H.R), a: deg(Math.abs(H.turn)) }), { must: true, h: 2.6 }); return; }
  const p = M(rows[0].p), q = M(rows.at(-1).p), x1 = X(v.x[1]) + 7, sg = q[1] > p[1] ? -1 : 1, x0 = X(v.x[1]) + 1, clear = part.profile.width / 2 / Math.abs(1 / (X(1) - X(0))) + 4;
  if (Math.abs(q[1] - p[1]) > 3) alongDim(S, id, [x0, p[1]], [x0, q[1]], { off: sg * (x1 - x0), value: Math.abs(H.H), from: [p, q].map((e) => sg * Math.min(0, e[0] + clear - x0)) });
  S.P([[c[0], Y(v.y[0]) - 2], [c[0], Y(v.y[1]) + 2]], CENTER);
}

/** The holes, where they are on the rolled piece: a frame that touches it at each one's place, for drawings.js holeGeom. */
function holes(S, R, v, X, Y, n) {
  const list = [], dir = (a) => [dot(a, v.R), dot(a, v.U), dot(a, v.N)];
  for (const p of [R.part, ...R.places.map((q) => q.part)]) for (const h of p.holes || []) {
    let q = p; if (p.curve && !p.rolled) { const d = dirAt(p, h.x), o = rolledPoint({ ...p, endCuts: null }, h.x, 0, 0); q = { ...p, curve: null, voff: 0, frame: { ...p.frame, bent: undefined, x: d.x, u: d.u, v: d.v, o: sub(o, mul(d.x, h.x)) } }; }
    const g = R.kit.holeGeom(q, h); list.push({ c: v.P(g.c), a: dir(g.axis), t: g.t, d: g.d, ...(g.run ? { run: g.run, along: dir(g.along) } : {}) });
  }
  R.kit.drawHoles(S, list, 0, 1, 2, X, Y, 1 / n);
}

/** What is welded to it: the marks, and the weld symbols, where they really are. */
function marksOf(S, R, i, M) {
  const done = [];
  for (const q of R.places) {
    const tip = M(middle(q.part)); if (done.some((d) => d.mark === q.mark && Math.hypot(d.tip[0] - tip[0], d.tip[1] - tip[1]) < 5)) continue;
    done.push({ mark: q.mark, tip }); const c = M(placeAlong(R.part, q.s).p), out = [tip[0] - c[0], tip[1] - c[1]], l = Math.hypot(...out);   // away from the member first
    S.mark('mark', q.part.id, tip, () => S.labelFree(q.mark, [...(l > 1.5 ? spots(tip, [out[0] / l, out[1] / l], 2.4).slice(3) : []), ...[2.5, 5, 8, 11, 14].flatMap((k) => [[tip[0], tip[1] + k, { align: 'center' }], [tip[0] + k, tip[1], {}], [tip[0] - k, tip[1], { align: 'right' }], [tip[0], tip[1] - k - 2, { align: 'center' }]])], 2.4, [tip]));
  }
  if (i) return;
  const said = new Set(); let count = 0;
  for (const { w, tail } of R.welds) {
    const q = R.places.find((x) => w.between.includes(x.part.id)); if (!q || count >= MOST_WELDS) continue;
    const key = q.mark + '|' + JSON.stringify(weldForm(w)) + (w.zone || 0); if (said.has(key)) continue;
    said.add(key); count++;
    const p = w.hand ? handTip(w) : w.spot || q.p, tip = M(p), c = (M(placeAlong(R.part, 0).p)[0] + M(placeAlong(R.part, R.D.dev).p)[0]) / 2;
    S.mark('weld', R.kit.weldId(w), tip, () => S.weldSymbol(tip, w.size, { ...R.kit.weldLook(w), ...(tail ? { tail } : {}), ...clearOf(S, R, tip, tip[0] < c ? -1 : 1) }));
  }
}
/** Which way a weld symbol goes from its joint, so that it stands clear of the steel. */
function clearOf(S, R, tip, want) {
  const ways = [5, 9, 14, 20].flatMap((reach) => [0, 5, 10, 16].flatMap((lift) => [[want, 1], [-want, 1], [want, -1], [-want, -1]].map(([dir, up]) => ({ dir, lift, reach, below: up < 0 })))).sort((a, b) => a.reach + a.lift - b.reach - b.lift);
  const free = ({ dir, lift, reach, below }) => {
    const y = tip[1] + (below ? -1 : 1) * (6 + lift), x0 = tip[0] + dir * reach, x1 = x0 + dir * 15;
    if (!S.open({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: y - 3.2, y1: y + 3.2 })) return false;
    for (let f = 0.1; f < 0.95; f += 0.05) { const x = tip[0] + dir * reach * f, z = tip[1] + (y - tip[1]) * f; if (!S.open({ x0: x, x1: x, y0: z, y1: z })) return false; }
    return [-2.6, -0.6, 1].every((h) => !R.kit.linesAt(S, 'MMMMMMM', x0, y + h, 2, { align: dir < 0 ? 'right' : 'left' }));
  };
  return ways.find(free) || ways[0];
}
const middle = (p) => { const l = partSolid(p).ends.flatMap((e) => e.loops[0]); return [0, 1, 2].map((k) => l.reduce((a, q) => a + q[k], 0) / l.length); };
