/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-sheet.js — the drawings to lay the sheets of a roof, a wall or a deck by: the surface as one looks at it from outside, square on, so that every length is true, with the grid, what holds it, each sheet with
 * its mark, the laps, the openings, the first sheet and the way of laying; the sheets on it in a table, the rule of the screws, and the details that this surface has, drawn from its own shape and steel. No DOM.
 *
 *   coverSheets(kit, state, built, w, i) → [sheet] or null       kit: drawings.js KIT; kind 'cover', ids 'cover:<id>', 'cover:<id>:2' … for the details that have no room on the first
 *     a sheet has `coverMarks`, the marks it shows (marks.js keptCovers), and a number of its own, SH-02: the number in the name of its surface, so that no other drawing's number moves
 *   layoutOf(made, marks) → { groups: [{ mark, n, u0, u1, s0, s1, row }], columns: [{ n, wide, u0, u1 }], laps: [s] }      equal neighbours together
 *   detailsOf(made, state) → [{ key, … }]      which details there are: 'side', 'screws', 'endlap' or 'butt', the lower and the upper end, the side edge, and the head and the jamb of an opening; of a standing seam 'seam' in the place of the first two, with its clip, if it has any: a scheme
 *
 * The trims of its edges (trim-sheet.js) are on it too: a heavy line and a mark on each edge, the section of each mark in the room of a detail, and in the details the trim that is there. Without trims not a line of the drawing is another.
 *
 * So are its gutters and downspouts (gutter-sheet.js): the gutter along its edge, or the pipes in front of a wall, with their marks under it, a section for each mark of gutter and a table. Without them not a line is another either.
 *
 * A skylight sheet is drawn as a sheet, hatched, and each sheet of a surface that has one says not to step on it. Without one not a line is another.
 *
 * On a surface with openings or skylights no figure of a chain lies on another: one that has no room between its ticks stands beside the chain, read level, with a line to its own span, and the next chain begins where they end. What does not fit in an
 * opening or in a sheet stands under the surface with a line to it, and the lines stop beside what is written on them. The room for all of it is known before the scale is (roomAt). What has no room there either is not written over
 * other words: a note names it and asks for a larger paper.
 *
 * Of a steel deck on a slope it says what the plan of a level one says (deck-says.js): what is not checked, its fastening with the places that were typed, and what is done at each opening.
 *
 * The sizes of the ribs are drawn as they are on file; where no two papers print them the detail says "indicative". Nothing here says that the screws resist the wind, and the drawing says so.
 */
import { t } from '../i18n.js';
import { dot, sub, add, mul, cross } from '../geom.js';
import { textWidth } from '../pdf.js';
import { lenText, areaText, headText, dimStyle, dimRec, spread as far } from '../dim-style.js';
import { sigOf } from '../dim-adjust.js';
import { spread } from '../dimrows.js';
import { sheetScale } from '../sheet-context.js';
import { gridsOf, linesOf } from '../grids.js';
import { edgeOf, pieceLines, foldsOf, fromOf, within } from './body.js';
import { shapeOf, shapeProfile, topAt, isBare } from './shapes.js';
import { seamEdges } from './shape-draw.js';
import { numberOf, holesOf, kindAt } from './cover-rec.js';
import { coverName, edgeName } from './cover-words.js';
import { coverMarks, pieceId } from './marks.js';
import { unfixed, fixingSays, everySays, treatSays } from './deck-says.js';
import { trimsOn, edgeMarks, heavyEdges, trimBox, byMark, trimLine } from './trim-sheet.js';
import { guttersOn, wetRoom, drawWet, wetBoxes, wetBox, wetNotes, wetSaid } from './gutter-sheet.js';

const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.5), span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, byWord = new Intl.Collator('en', { numeric: true }).compare;
const bent1 = (P, i) => P.map((p) => p[i]);   // the places of a section, along one axis
const THIN = { w: 0.13 }, LINE = { w: 0.25 }, EDGE = { w: 0.5 }, SUP = { w: 0.18, dash: [3, 1.5] }, HID = { w: 0.13, dash: [1.5, 1] }, GRID = { w: 0.13, dash: [8, 1.5, 1, 1.5] };

/** Sheets side by side with the same mark and the same ends are one group. */
export function layoutOf(made, of) {
  const L = made.laid, P = [...L.pieces].sort((a, b) => a.row - b.row || a.s0 - b.s0 || a.u0 - b.u0), groups = [], columns = [];
  for (const p of P) { const mark = of.get(pieceId(made, p)), g = groups.find((q) => q.mark === mark && q.row === p.row && Math.abs(q.u1 - p.u0) < 1 && Math.abs(q.s0 - p.s0) < 1 && Math.abs(q.s1 - p.s1) < 1); if (g) { g.u1 = p.u1; g.n++; } else groups.push({ mark, n: 1, u0: p.u0, u1: p.u1, s0: p.s0, s1: p.s1, row: p.row }); }
  const C = new Map(); for (const p of P) { const c = C.get(p.col); if (c) { c.u0 = Math.min(c.u0, p.u0); c.u1 = Math.max(c.u1, p.u1); } else C.set(p.col, { u0: p.u0, u1: p.u1 }); }
  for (const c of [...C.values()].sort((a, b) => a.u0 - b.u0)) { const wide = c.u1 - c.u0, g = columns.at(-1); if (g && Math.abs(g.wide - wide) < 0.5) { g.n++; g.u1 = c.u1; } else columns.push({ n: 1, wide, ...c }); }
  return { groups, columns, laps: uniq(L.joints.map((j) => j.s)) };
}

/** Where along a sheet its mark may stand, the best first; the finer steps are for one beside a door. */
const PLACES = [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.8, 0.2, ...Array.from({ length: 40 }, (_, i) => 0.5 + (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1) * 0.02)];
const doorOf = (made, H) => span(H, 1)[0] <= span(made.ring, 1)[0] + 1;
/** What an opening is called: as the person said, and a door or a window when it came with the building. */
const calledOf = (made, H) => { const own = holesOf(made.w), k = made.clear.indexOf(H) - (made.clear.length - own.length); return 'cover.v.open.' + (k >= 0 ? own[k].kind : kindAt(span(H, 1)[0], span(made.ring, 1)[0])); };
/** What a skylight sheet is, in words. */
const skySays = (w) => [t('cover.v.open.skylight'), w.sky?.made].filter(Boolean).join(', ');
const ROW = 3.6, LEAD = 3.4;   // from one line of words under the surface to the next; from a chain to the figures beside it
/** From where to where, of 0 … 1, the line a … b is in the box [x0, x1, y0, y1]; null when it is not. */
function passes(a, b, q) {
  let lo = 0, hi = 1; for (const k of [0, 1]) { const d = b[k] - a[k], m = q[2 * k], n = q[2 * k + 1]; if (Math.abs(d) < 1e-9) { if (a[k] <= m || a[k] >= n) return null; continue; } const s = (m - a[k]) / d, e = (n - a[k]) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); } return hi - lo > 1e-9 ? [lo, hi] : null;
}
/** What is left of the line a … b beside these boxes, whichever way it goes. */
function cutBy(a, b, boxes) {
  const d = [b[0] - a[0], b[1] - a[1]], at = (f) => [a[0] + d[0] * f, a[1] + d[1] * f]; let L = [[0, 1]]; for (const q of boxes) { const c = passes(a, b, q); if (c) L = L.flatMap(([s, e]) => [[s, Math.min(e, c[0])], [Math.max(s, c[1]), e]].filter(([y, z]) => (z - y) * Math.hypot(...d) > 0.2)); }
  return L.map(([s, e]) => [at(s), at(e)]);
}
const meets = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2], turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), crossing = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
const steps = (to, by) => { const L = [0]; for (let v = by; v <= to; v += by) L.push(v, -v); return L; };
/** What this surface has details of. Each says where it is cut. */
export function detailsOf(made) {
  const { w, laid, shape, rules, ring } = made, out = [], P = laid.pieces; if (!P.length) return out;
  const E = edgeOf(made), [r0, r1] = span(ring, 0), [b0, b1] = span(ring, 1), [e0, e1] = span(E, 0), S = made.supports, wall = made.kind === 'wall', names = made.edges || [], low = names.find((k) => ['eave', 'valley', 'base'].includes(k)) || (wall ? 'base' : 'low'), high = names.find((k) => ['ridge', 'high', 'top'].includes(k)) || (wall ? 'top' : 'high'), fix = made.kind === 'deck' ? {} : made.given || {};
  const seam = shape.form === 'seam'; if (seam) out.push({ key: 'seam' });
  if (laid.columns > 1 && !seam) out.push({ key: 'side', stitch: made.kind === 'deck' ? w.deck?.sideEvery : fix.stitch });
  if (fix.ends > 0 || fix.field > 0) out.push({ key: 'screws', ends: fix.ends || 0, field: fix.field || 0 });
  const j = laid.joints.find((q) => !q.sky) || laid.joints[0]; if (j) { const q = P.find((p) => p.col === j.col) || P[0]; out.push({ key: rules.ends === 'lap' && rules.lap > 0 ? 'endlap' : 'butt', at: j.s, u: (q.u0 + q.u1) / 2, lap: rules.ends === 'lap' ? rules.lap : 0 }); }
  // the lower and the upper end, where the most sheets end square
  const near = (end) => { const all = P.filter((p) => p.ends[end ? 1 : 0] === 'edge' && !p.notches.some((h) => !h.site && (end ? h.s1 >= p.s1 - 1 : h.s0 <= p.s0 + 1))), want = end ? b1 : b0, q = all.find((p) => Math.abs((end ? p.s1 : p.s0) - want) < 1 + Math.abs((end ? rules.over.ridge : rules.over.eave) || 0)) || all[0]; return q && { u: (q.u0 + q.u1) / 2, s: end ? q.s1 : q.s0, site: q.site }; };
  const hold = (u, s, up) => S.filter((q) => q.u0 < u && q.u1 > u && (up ? q.s >= s - 1 : q.s <= s + 1)).sort((a, b) => (up ? a.s - b.s : b.s - a.s))[0] || null;
  for (const end of [0, 1]) { const q = near(end), h = q && hold(q.u, q.s, !end); if (q && h && !(end && q.site)) out.push({ key: end ? high : low, u: q.u, edge: q.s, line: end ? b1 : b0, hold: h, up: !end }); }
  if (e1 - e0 > shape.cover * 0.2) out.push({ key: wall ? 'corner' : 'gable', at: e1, line: r1, piece: P.reduce((a, p) => (p.u1 > a.u1 + 0.5 ? p : a)), over: e1 - r1 });
  const H = made.clear.find((h) => within(ring, span(h, 0).reduce((a, b) => a + b) / 2, span(h, 1).reduce((a, b) => a + b) / 2)); if (H) {
    const [h0, h1] = span(H, 0), [, top] = span(H, 1), mid = (h0 + h1) / 2, up = P.find((p) => p.u0 < mid && p.u1 > mid && p.s0 >= top - 1), h = up && hold(mid, top, true); if (h) out.push({ key: 'head', u: mid, edge: top, line: top, hold: h, up: true, door: doorOf(made, H) });
    const side = P.find((p) => !p.site && p.u1 > h1 + 1 && p.u0 < h1 + 2 && p.s0 < top - 1 && p.u1 - Math.max(p.u0, h1) > 20); if (side) out.push({ key: 'jamb', at: h1, piece: side, right: true, left: side.u1 - Math.max(side.u0, h1), ripped: side.u0 < h1 - 1 || side.wide < shape.cover - 1 });
  }
  return out;
}

export function coverSheets(kit, state, built, w, i = 0) {
  const made = built.covers?.get(w.id); if (!made?.laid.pieces.length) return null;
  const { of } = coverMarks(state, built), all = state.covers || [], name = coverName(w, all), own = shapeOf(w.shape, state.coverShapes), wall = made.kind === 'wall', G = layoutOf(made, of), marks = new Map(), A = kit.area(), S = kit.sheetBuilder(), E = edgeOf(made), n3 = cross(made.plane.u, made.plane.s);
  for (const p of made.laid.pieces) { const k = of.get(pieceId(made, p)), q = marks.get(k); if (q) q.n++; else marks.set(k, { mark: k, n: 1, len: p.order, wide: p.wide, ripped: p.wide < made.shape.cover - 0.5, notch: p.notches.some((h) => !h.site), site: p.site, ...(p.sky ? { sky: skySays(w) } : {}) }); }
  const SKY = made.laid.pieces.filter((p) => p.sky), skyMarks = [...marks.values()].filter((q) => q.sky).map((q) => q.mark);
  const rows = [...marks.values()].sort((a, b) => byWord(a.mark, b.mark)), no = 'SH-' + String(numberOf(w, all)).padStart(2, '0'), id = 'cover:' + w.id, sub2 = t('xlsx.sheeting'), ON = trimsOn(made, built, of), BARE = [], LOST = [], bent = byMark(ON), WET = guttersOn(made, built, of), plain = [...detailsOf(made), ...bent], out = [], noOf = (x) => 'SH-' + String(numberOf(x, all)).padStart(2, '0');
  const tall = A.y1 - A.y0, side = Math.min(92, (A.x1 - A.x0) * 0.32), vx1 = A.x1 - side - 5, cell = 60, line = 52, row = Math.max(1, Math.floor((vx1 - A.x0) / cell)), big = 78, [eu0, eu1] = span(E, 0), [es0, es1] = span(E, 1), holes = made.clear.filter((h) => { const a = span(h, 0), b = span(h, 1); return a[1] > eu0 && a[0] < eu1 && b[1] > es0 && b[0] < es1; });
  const busy = holes.length > 0 || SKY.length > 0 || WET.any, CUTS = gridCuts(), one = tall > 130 && (plain.length || WET.any) ? line : 0, scaleIn = (q) => Math.max(kit.pickScale(eu1 - eu0, vx1 - A.x0 - q.left - q.right), kit.pickScale(es1 - es0, tall - one - 4 - q.top - q.foot)); let n = scaleIn(roomAt(0)); if (busy) for (let k = 0; k < 6; k++) { const m = scaleIn(roomAt(n)); if (m <= n) break; n = m; }
  n = sheetScale('views', n); const ROOM = roomAt(n), { left, right, top, foot } = ROOM;
  const cols = Math.max(1, Math.floor((A.x1 - A.x0) / big)), lines = Math.max(1, Math.floor(tall / 70)), per = cols * lines, cw = (A.x1 - A.x0) / cols, ch = tall / lines, most = one ? Math.max(1, Math.floor((tall - 4 - top - foot - (es1 - es0) / n) / line)) : 0;
  const wet = wetBoxes(kit, WET, (i) => (plain.length + i < most * row ? [54, 40] : [cw - 6, ch - 6])), D = [...plain, ...wet];   // under the view the smallest room that a detail has, on a sheet of details all there is
  const bands = one ? Math.max(1, Math.min(Math.ceil(D.length / row), most)) : 0, band = bands * line, fits = bands * row;   // the details stand under the view: in two rows when it leaves room for them

  kit.frameOfSheet(S);
  S.T(t('cdwg.title', { name }), A.x0 + 2, A.y1 + 8, 3.5, { bold: true });
  S.T([own?.name, made.t ? lenThin(made.t) : t('cdwg.no-t'), w.label ? t('clist.c.label') + ' ' + w.label : '', [w.finish, w.colour].filter(Boolean).join(', '), made.slope === null ? t('cdwg.seen') : t('cdwg.seen.slope', { p: made.slope })].filter(Boolean).join('.  '), A.x0 + 2, A.y1 + 3.5, 2.2);
  const from = S.items.length; view(A.x0, A.y0 + band + (band ? 4 : 0), vx1, A.y1); const upTo = S.items.length; S.says('cover.view', [G.groups.map((g) => [g.mark, g.n, g.u0, g.u1, g.s0, g.s1].map((v) => (typeof v === 'number' ? Math.round(v) : v))), made.clear.map((h) => h.map((p) => p.map(Math.round))), made.supports.map((q) => Math.round(q.s)), ...(ON.length ? [ON.map((z) => [z.mark, z.edge, z.segs.map((g) => g.map((p) => p.map(Math.round)))])] : []), ...(SKY.length ? [['sky', skyMarks]] : []), ...(WET.any ? [['wet', wetSaid(WET)]] : []), ...(made.treats?.length ? [made.treats.map((q) => [q.treat, q.note])] : [])], from);
  table(A.x1 - side, A.y1 - 2, side); S.says('cover.list', [rows, made.given || null, made.t ?? null, w.finish || '', w.colour || '', ...(SKY.length ? [w.sky || {}] : []), ...(made.kind === 'deck' ? [w.deck || {}, made.fix || null, made.along || []] : [])], upTo);
  const here = D.slice(0, fits), more = D.slice(fits); if (here.length) { S.P([[A.x0, A.y0 + band], [vx1, A.y0 + band]], THIN); const wide = (vx1 - A.x0) / row; here.forEach((d, k) => detail(S, d, A.x0 + (k % row) * wide + 2, A.y0 + band - 2 - Math.floor(k / row) * line, Math.min(wide, 90) - 4, line - 3)); }
  S.toView(null);
  out.push({ id, kind: 'cover', number: no, title: t('cdwg.title', { name }), subtitle: sub2, scale: kit.ratio(n), S, sortKey: i, coverMarks: [...rows.map((r) => r.mark), ...bent.map((d) => d.mark), ...new Set(wet.flatMap((d) => d.marks))] });
  for (let k = 0; k * per < more.length; k++) {
    const Q = kit.sheetBuilder(); kit.frameOfSheet(Q); Q.T(t('cdwg.title.details', { name }), A.x0 + 2, A.y1 + 8, 3.5, { bold: true }); if (SKY.length) Q.T(t('sky.step'), A.x0 + 2, A.y1 + 3.5, 2.2);
    more.slice(k * per, (k + 1) * per).forEach((d, m) => detail(Q, d, A.x0 + (m % cols) * cw + 2, A.y1 - 2 - Math.floor(m / cols) * ch, cw - 6, ch - 6)); Q.toView(null);
    out.push({ id: id + ':' + (k + 2), kind: 'cover', number: no + '.' + (k + 2), title: t('cdwg.title.details', { name }), subtitle: sub2, scale: t('sheet.field.scales'), S: Q, sortKey: i, coverMarks: [...new Set(more.slice(k * per, (k + 1) * per).flatMap((d) => (d.key === 'trim' ? [d.mark] : d.marks || [])))] });   // issued alone, it keeps the marks it shows
  }
  return out;

  function lenThin(v) { return t('cdwg.thick', { t: v }); }

  /** The words of n equal steps d: with their sum only where the line, long on the paper, has room for it. */
  function equal(n, d, sum, long) { const each = `${n} x ${lenText(d)}`, all = each + ' = ' + lenText(sum); return n < 2 ? lenText(sum) : textWidth(all, 2.5) + 1 < long ? all : each; }

  /** Dimensions one after the other, without the whole: equal ones side by side are one, '9 x 1445 = 13005'. */
  function chain(way, vals, F, at, from, V) {
    const avoid = [], L = runsOf(vals), mid = (vals[0] + vals.at(-1)) / 2; for (const q of L) {
      S[way](F(q.a), F(q.b), at, from, q.b - q.a, V, (q.a + q.b) / 2 < mid ? -1 : 1, avoid, equal(q.n, q.d, q.b - q.a, Math.abs(F(q.b) - F(q.a))));
    }
  }
  /** What is left of an upright or a level line beside these boxes [x0, x1, y0, y1]: a mark is not read through a line. */
  function beside(a, b, boxes) {
    const v = Math.abs(a[0] - b[0]) < 1e-6 ? 1 : Math.abs(a[1] - b[1]) < 1e-6 ? 0 : -1; if (v < 0) return [[a, b]]; const c = a[1 - v]; let L = [[Math.min(a[v], b[v]), Math.max(a[v], b[v])]];
    for (const q of boxes) { const [lo, hi] = v ? [q[2], q[3]] : [q[0], q[1]], [p, r] = v ? [q[0], q[1]] : [q[2], q[3]]; if (c > p && c < r) L = L.flatMap(([s, e]) => [[s, Math.min(e, lo)], [Math.max(s, hi), e]].filter(([y, z]) => z - y > 0.2)); }
    return L.map((q) => q.map((z) => (v ? [c, z] : [z, c])));
  }

  /** Thin lines at 45 degrees in the box [x0, x1, y0, y1], and none through these others. */
  function hatch(Q, [x0, x1, y0, y1], boxes = [], step = 2.5) {
    for (let c = Math.ceil((y0 - x1) / step) * step; c < y1 - x0; c += step) {
      let L = [[Math.max(x0, y0 - c), Math.min(x1, y1 - c)]]; for (const [a, b, d, e] of boxes) { const lo = Math.max(a, d - c), hi = Math.min(b, e - c); if (hi > lo) L = L.flatMap(([p, q]) => [[p, Math.min(q, lo)], [Math.max(p, hi), q]]); }
      for (const [p, q] of L) if (q - p > 0.3) Q.P([[p, p + c], [q, q + c]], { w: 0.09 });
    }
  }

  /** What is written in an opening, at [x0, x1, y0, y1] on paper: its name and its size in the middle of it, when they fit, in the box `at`, with the diagonals beside them. */
  function inOpening(h, [x0, x1, y0, y1]) {
    const [a, b] = span(h, 0), [c, d] = span(h, 1), size = lenText(b - a) + ' x ' + lenText(d - c), say = t(calledOf(made, h)), more = made.kind === 'deck' ? treatSays(made.treats?.find((q) => q.hole === made.clear.indexOf(h))) : [], up = more.length * 1.55, tw = Math.max(...[size, say, ...more].map((s) => textWidth(s, 2.2))), x = (x0 + x1) / 2, y = (y0 + y1) / 2, fits = tw + 2.4 < x1 - x0 && y1 - y0 > 8 + 2 * up, at = [x - tw / 2 - 0.5, x + tw / 2 + 0.5, y - 3.5 - up, y + 2.9 + up];   // more: what is done at an opening of a deck
    return { size, say, more, up, fits, x, y, at, lines: [[[x0, y0], [x1, y1]], [[x0, y1], [x1, y0]]].flatMap(([p, q]) => cutBy(p, q, fits ? [at] : [])) };
  }

  /** The grid lines whose upright plane cuts the surface, from p to q in its own axes. flat: across the sheets. */
  function gridCuts() {
    const [u0, u1, s0, s1] = [eu0, eu1, es0, es1], out = []; for (const G1 of gridsOf(state)) for (const l of linesOf(G1)) if (l.kind === 'line') {
      const m = [l.d[1], -l.d[0], 0], a = dot(m, made.plane.u), b = dot(m, made.plane.s), c = dot(m, sub([...l.o, 0], made.plane.o)), size = Math.hypot(a, b); if (size < 0.05) continue;
      const cut = []; if (Math.abs(a) > 1e-6) for (const s of [s0, s1]) cut.push([(c - b * s) / a, s]); if (Math.abs(b) > 1e-6) for (const u of [u0, u1]) cut.push([u, (c - a * u) / b]);
      const P = cut.filter(([u, s]) => u > u0 - 600 && u < u1 + 600 && s > s0 - 600 && s < s1 + 600).sort((p, q) => q[1] - p[1] || p[0] - q[0]); if (P.length < 2) continue;
      const flat = Math.abs(b) > Math.abs(a), p = flat ? P.reduce((q, r) => (r[0] < q[0] ? r : q)) : P[0], q = flat ? P.reduce((z, r) => (r[0] > z[0] ? r : z)) : P.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1) continue; out.push({ p, q, flat, say: l.say });
    }
    return out;
  }

  /** The room around the surface at 1:k, and where the figures of its chains stand, from its lower left corner. k 0: as if all had room between their ticks. */
  function roomAt(k) {
    if (!busy || !k) return { left: 26, right: holes.length ? 22 : 14, top: holes.length ? 24 : 16, foot: 25 }; const X = (u) => (u - eu0) / k, Y = (s) => (s - es0) / k, flat = CUTS.filter((c) => c.flat).map((c) => Y(c.p[1])), up = CUTS.filter((c) => !c.flat).flatMap((c) => [X(c.p[0]), X(c.q[0])]), wide = (L) => Math.max(0, ...L.filter((q) => !q.fits).map((q) => q.tw));
    const ends = alongIn(), L = ends.length > 2 ? aside(ends, Y, [...flat, 0, Y(es1)], false) : [], held = supportsIn(), R = held.length > 2 ? aside(held, Y) : [], wl = wide(L), wr = wide(R), total = Math.max(11, wl ? 6 + LEAD + wl + 1.4 + far(3) : 0), all = figured([es0, es1], Y, flat).map((q) => (q.q - q.p < q.tw + 2 ? q : { ...q, fits: true })), wt = wide(all), W = wetRoom(WET, k);   // where a grid line has to go through the whole, it stops beside it
    const shut = shutIn(X, Y), count = holes.filter((h, i) => !inOpening(h, shut[i]).fits).length + marksAt(X, Y, shut, k).filter((g) => g.where === 'out').length, drop = count ? ROW * Math.min(count > 20 ? 7 : 5, count + 1) : 0, q = { L, R, all, total, left: Math.max(26, total + (flat.length ? 15 : 5), wt ? total + LEAD + wt + (flat.length ? 9.5 : 1) : 0), drop, count, wet: W, foot: 25 + drop + W.low }; if (!holes.length) return { ...q, right: Math.max(14, wr ? 6 + LEAD + wr + 1.5 : 0), top: 16 + W.top };
    const next = wr ? 6 + LEAD + wr + 6.8 : 14, O = aside(opensIn(1), Y), T = above(opensIn(0), X, up), wo = wide(O); return { ...q, O, T, next, right: Math.max(next + 8, wo ? next + LEAD + wo + 1.5 : 0), top: (T[0]?.up ? Math.max(24, 15 + far(4.2) + Math.max(...T.map((z) => z.tw))) : 24 + Math.max(0, ...T.map((z) => z.row - 1)) * far(3.4)) + W.top };
  }
  /** What the chains go through: the ends of the sheets with their laps, what holds them, and the openings up (k 1) and across (k 0). */
  function alongIn() { const at = E.map((p) => p[1]).filter((s) => s > es0 + 1 && s < es1 - 1), col = [...new Map(made.laid.pieces.filter((p) => !p.site).map((p) => [p.col, 0])).keys()].map((c) => made.laid.pieces.filter((p) => p.col === c)).sort((a, b) => b.length - a.length)[0] || []; return uniq([es0, es1, ...at, ...(made.laid.joints.length ? col.flatMap((p) => [p.s0, p.s1]) : [])]); }
  function supportsIn() { return uniq([es0, ...uniq(made.supports.map((q) => q.s)).filter((s) => s > es0 + 1 && s < es1 - 1), es1]); }
  function opensIn(k) { const [a, b] = k ? [es0, es1] : [eu0, eu1]; return uniq([a, ...holes.flatMap((h) => span(h, k)), b].filter((v) => v >= a && v <= b)); }
  function shutIn(X, Y) { return holes.map((h) => { const [a, b] = span(h, 0), [c, d] = span(h, 1); return [X(a), X(b), Y(c), Y(d)]; }); }

  /** Dimensions one after the other; same: equal ones side by side are one. */
  function runsOf(vals, same = true) { const L = []; for (let k = 1; k < vals.length; k++) { const d = vals[k] - vals[k - 1], q = L.at(-1); if (same && q && Math.abs(q.d - d) < 1) { q.b = vals[k]; q.n++; } else L.push({ a: vals[k - 1], b: vals[k], d, n: 1 }); } return L; }
  /** The same with their figures: p … q on paper, c the middle of the figure along the chain, clear of the grid lines `lines`; fits: there is room for it between the ticks. */
  function figured(vals, F, lines, same) {
    const h = dimStyle().h; return runsOf(vals, same).map((r) => { const p = F(r.a), q = F(r.b), label = equal(r.n, r.d, r.b - r.a, q - p), tw = textWidth(label, h), mid = (p + q) / 2, slack = (q - p - tw - 2) / 2, c = slack < 0 ? undefined : steps(slack, 0.5).map((v) => mid + v).find((v) => !lines.some((g) => Math.abs(g - v) < tw / 2 + 0.5)); return { ...r, p, q, mid, label, tw, fits: c !== undefined, c: c ?? mid, row: 0 }; });
  }
  /** The figures of a chain that goes up: those without room one over the other beside it, in its order, between the grid lines if they all go there, and under the chain over the surface. */
  function aside(vals, Y, lines = [], same = true) {
    const L = figured(vals, Y, lines, same), gap = dimStyle().h + 0.9, at = [-Infinity, ...[...lines].sort((a, b) => a - b), Infinity], of = (a, b) => L.filter((q) => !q.fits && q.mid > a && q.mid <= b), edges = at.slice(1).some((b, i) => of(at[i], b).length * gap > b - at[i] + 0.01) ? [-Infinity, Infinity] : at;
    for (let i = 1; i < edges.length; i++) { const some = of(edges[i - 1], edges[i]), all = gap * (some.length - 1), lo = edges[i - 1] + gap / 2, hi = Math.min(edges[i] - gap / 2, Math.max(Y(es1) + 3, lo + all)); spread(some.map((q) => q.mid), gap, Math.max(Math.min(0, hi - all), lo), hi).forEach((v, k) => { some[k].c = v; }); } return L;
  }
  /** The figures of the chain over the surface: those without room in rows over it, clear of each other, of their lines and of the grid. When not all of them find a place so, all stand upright side by side, each with a line to its span. */
  function above(vals, X, lines) {
    const L = figured(vals, X, lines), half = (q) => q.tw / 2 + 0.6, put = L.filter((q) => q.fits), on = (q, c, row, r) => q.mid + (Math.max(c - q.tw / 2, Math.min(c + q.tw / 2, q.mid)) - q.mid) * r / row;
    for (const q of L) if (!q.fits) {
      const all = [1, 2, 3, 4].flatMap((row) => steps(36, 1.5).map((v) => ({ row, c: q.mid + v, cost: Math.abs(v) + row * 3 }))).sort((a, b) => a.cost - b.cost);
      Object.assign(q, (({ row, c }) => ({ row, c }))(all.find(({ row, c }) => !lines.some((g) => Math.abs(g - c) < half(q)) && !put.some((z) => (z.row === row ? Math.abs(z.c - c) < half(q) + half(z) : z.row < row ? Math.abs(on(q, c, row, z.row) - z.c) < half(z) : Math.abs(on(z, z.c, z.row, row) - c) < half(q)))) || { row: 0 })); put.push(q);
      if (!q.row) { const at = spread(L.map((z) => z.mid), dimStyle().h + 0.9); return L.map((z, i) => ({ ...z, fits: false, up: true, row: 1, c: at[i] })); }
    }
    return L;
  }
  /** Where the figure of one is written: [x, y, how] as S.T takes it, and its box. */
  function figureAt(dir, r, o, line, sg) {
    const h = dimStyle().h, c = o + r.c, y = line + far(0.8) + r.row * far(3.4), w = r.tw / 2, up = h * 0.72; if (dir === 'v') return r.fits ? { at: [line - far(0.8), c, { align: 'center', rot: Math.PI / 2 }], box: [line - far(0.8) - up, line - far(0.8), c - w, c + w] } : { at: [line + sg * LEAD, c - h * 0.36, { align: sg > 0 ? 'left' : 'right' }], box: [line + (sg > 0 ? LEAD : -LEAD - r.tw), line + (sg > 0 ? LEAD + r.tw : -LEAD), c - up / 2, c + up / 2] };
    return r.up ? { at: [c + up / 2, y, { align: 'left', rot: Math.PI / 2 }], box: [c - up / 2, c + up / 2, y, y + r.tw] } : { at: [c, y, { align: 'center' }], box: [c - w, c + w, y, y + up] };
  }
  /** Draws them: the chain at `line` with its thin lines from `from`; o: where the surface begins on paper. The thin lines stop beside the figures of all the chains, `boxes`. */
  function figures(dir, L, o, line, from, V, boxes, Q = S) {
    const R = Q.row(dir, V), sg = line < from ? -1 : 1, v = dir === 'v', pt = (a, b) => (v ? [b, a] : [a, b]), h = dimStyle().h, thinTo = (a, b, o) => { for (const l of cutBy(a, b, boxes)) R.P(l, o); }; for (const r of L) {
      const id = Q.dimId(), dim = [id], [p, q, c, m] = [r.p, r.q, r.c, r.mid].map((z) => o + z), thin = { ...kit.STYLE.thin, dim }, d = r.b - r.a; R.begin(dir, from, 'd' + sigOf([d])); const at = figureAt(dir, r, o, line, sg).at; for (const e of [p, q]) thinTo(pt(e, from), pt(e, line + sg * 1.5), thin);
      R.P([pt(p, line), pt(q, line)], { ...thin, dimRec: dimRec(id, dir, from, d, q - p) }); for (const e of [p, q]) { const [x, y] = pt(e, line); R.P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim }); }
      if (!r.fits) thinTo(...(v ? [[line, m], [line + sg * (LEAD - 0.5), c]] : [[m, line], [r.up ? c : Math.max(c - r.tw / 2, Math.min(c + r.tw / 2, m)), at[1] - 0.5]]), { ...THIN, dim }); R.T(r.label, at[0], at[1], h, { ...at[2], dim });
      R.rec(Math.round(d)); R.end();
    }
  }

  /** The line with two heads under the mark of equal sheets. */
  function arrow(a, b, y) { S.P([[a, y], [b, y]], THIN); for (const [q, m] of [[a, 1], [b, -1]]) S.P([[q, y], [q + m * 2, y + 0.5], [q + m * 2, y - 0.5]], { w: 0.1, closed: true, fill: true }); }
  /** What is left of it beside these boxes: it ends where a mark is written over its end. */
  function arrowBy(a, b, y, boxes) { for (let k = 0; k < 4; k++) for (const [x0, x1, y0, y1] of boxes) if (y + 0.5 > y0 && y - 0.5 < y1) { if (x0 < a + 2 && x1 > a) a = x1 + 0.3; if (x1 > b - 2 && x0 < b) b = x0 - 0.3; } return b - a > 5 ? [a, b, y] : null; }

  /** Where the mark of a group of sheets stands: 'level' or 'up' in it at m, y, beside its 'end', or 'out' of it. */
  function markAt(g, X, Y, shut, k) {
    const say = g.n > 1 ? g.n + ' x ' + g.mark : g.mark, a = X(g.u0), b = X(g.u1), mid = (a + b) / 2, tw = textWidth(say, 2.5, true), tv = textWidth(say, 2, true), long = (g.s1 - g.s0) / k, half = Y((g.s0 + g.s1) / 2), over = (m, hw, y, hh) => shut.some((q) => m - hw < q[1] && m + hw > q[0] && y - hh < q[3] && y + hh > q[2]), hit = (m, hw, y, hh) => over(m, hw, y, hh) || made.supports.some((q) => Y(q.s) > y - hh && Y(q.s) < y + hh);
    const free = (m, hw, hh) => PLACES.map((f) => Y(g.s0 + (g.s1 - g.s0) * f)).find((y) => !hit(m, hw, y, hh) && y - hh > Y(g.s0) && y + hh < Y(g.s1)) ?? (busy && over(m, hw, half, hh) ? null : half), q = { say, a, b, mid, tw, tv, long };
    if (tw + 1.5 < b - a && long > 5) { const y = free(mid, tw / 2 + 0.5, 2.6); if (y !== null) return { ...q, where: 'level', y }; }
    if ((b - a) / g.n > 2.4 && tv + 1 < long) { const m = a + (b - a) / g.n * (Math.floor((g.n - 1) / 2) + 0.5), y = free(m, 1.2, tv / 2 + 0.4); if (y !== null) return { ...q, where: 'up', m, y }; }
    return { ...q, where: Math.abs(g.s1 - es1) < 1 || (!busy && Math.abs(g.s0 - es0) < 1 && Math.abs(X(startOf()) - mid) > 40) ? 'end' : 'out' };
  }
  /** All of them. On a busy one those beside their ends keep clear of each other, to the left, to the right or in a second row; the rest is out. */
  function marksAt(X, Y, shut, k) {
    const all = G.groups.map((g) => markAt(g, X, Y, shut, k)), put = [], over = wetRoom(WET, k).top; if (busy) for (const q of all) if (q.where === 'end') {
      const spot = (holes.length ? [0] : [0, 1]).flatMap((row) => [-1, 1].map((way) => { const x = q.mid + way * 1.2, y = Y(es1) + 1.3 + over + row * 2.6; return { way, x, y, at: [way < 0 ? x - q.tv - 0.8 : x, way < 0 ? x : x + q.tv + 0.8, y - 0.3, y + 1.9], line: [[q.mid, Y(es1)], [x, y]] }; })).find((z) => !put.some((p) => meets(p.at, z.at) || passes(...z.line, p.at) || passes(...p.line, z.at))); if (spot) { put.push(spot); q.spot = spot; } else q.where = 'out';
    }
    return all;
  }
  function startOf() { const { start: st } = made.rules; return typeof st === 'number' ? Math.min(eu1, Math.max(eu0, st)) : st === 'middle' ? (eu0 + eu1) / 2 : st === 'right' ? eu1 : eu0; }

  /**
   * Words without room where they belong, [{ say, h, bold, box, sheet: it is a sheet, and the line begins on it and in no opening }]: in a row under the surface, the first at y, or on the sheets beside their box when that is far, with a line from the box that goes through no other word. It goes straight, or down to
   * `edge` first. In the order that leaves the fewest lines through words, and those stop beside them. One without a place is not written: it goes to LOST. `boxes`: what is written on the sheets, and then those of them too; `by`: what is written beside them. → how many rows it took
   */
  function outside(list, { lo, hi, edge, y, rows, P, shut, boxes, by }) {
    const on = (q) => [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]].every(([u, v]) => within(P, u, v)) && !shut.some((z) => meets(z, q)), known = [...S.taken.map((z) => [z.x0, z.x1, z.y0, z.y1]), ...boxes, ...by];
    const all = list.map((q) => {
      const tw = textWidth(q.say, q.h, q.bold), big = q.h * 0.72, [x0, x1, y0, y1] = q.box, m = [(x0 + x1) / 2, (y0 + y1) / 2], spots = [], put = (x, b, row) => { const box = [x - tw / 2 - 0.5, x + tw / 2 + 0.5, b - 0.6, b + big + 0.5]; if (!known.some((z) => meets(z, box)) && (row >= 0 || on(box))) spots.push({ x, y: b, row, box, far: Math.abs(x - m[0]) / 2 + Math.abs(b - m[1]) + (row < 0 ? 25 : 0) }); };
      for (const v of steps(70, 1.5)) if (m[0] + v - tw / 2 > lo && m[0] + v + tw / 2 < hi) for (let r = 0; r < rows; r++) put(m[0] + v, y - r * ROW, r); for (const d of [1.6, 4, 7, 11, 16, 22]) for (const v of steps(tw / 2 + (x1 - x0) / 2 + 4, 1.5)) for (const b of [y1 + d, y0 - d - big]) put(m[0] + v, b, -1);
      const tips = [0.5, 0.38, 0.62, 0.26, 0.74, 0.14, 0.86, 0.06, 0.94].flatMap((f) => (q.sheet ? [0.12, 0.3, 0.5, 0.8, 0.93] : [0.5, 0.2, 0.8]).map((g) => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * g])), dry = q.sheet ? tips.filter(([u, v]) => !shut.some((z) => u > z[0] && u < z[1] && v > z[2] && v < z[3])) : tips;
      return { ...q, tw, m, spots: spots.sort((a, b) => a.far - b.far), tips: dry.length ? dry : tips, end: (p, z) => [Math.max(p.x - tw / 2 + 1, Math.min(p.x + tw / 2 - 1, z[0])), p.y + big / 2 < m[1] ? p.y + big + 0.5 : p.y - 0.6] };
    });
    const many = all.length > 24, lay = (order) => {   // of very many not every way is tried
      const lines = [], put = [], words = [...known]; let bad = 0; for (const q of order) {
        let best = null, left = many ? 30 : Infinity; for (const p of q.spots) {
          if (put.some((z) => meets(z.p.box, p.box)) || lines.some(([a, b]) => passes(a, b, p.box))) continue; if (!left--) break; let way = null;
          for (const z of q.tips) { const e = q.end(p, z); way = [[z, e], ...(p.row < 0 ? [] : [[z, [z[0], edge], e], [z, [e[0], edge], e]])].find((l) => l.slice(1).every((b, i) => !words.some((w) => passes(l[i], b, w)) && !lines.some(([c, d]) => crossing(c, d, l[i], b)))); if (way) break; }
          if (way || !best) best = { q, p, way: way || [q.tips[0], q.end(p, q.tips[0])], bad: way ? 0 : 1 }; if (way) break;
        }
        if (!best) { bad += 5; continue; }
        bad += best.bad; put.push(best); words.push(best.p.box); best.way.slice(1).forEach((b, i) => lines.push([best.way[i], b]));
      }
      return { put, bad, lost: order.filter((q) => !put.some((z) => z.q === q)) };
    };
    const sorted = (f) => [...all].sort((a, b) => f(a) - f(b)); let best = null; for (const order of [(q) => -q.box[2], (q) => q.m[0], (q) => -q.m[0], (q) => q.tw, (q) => -q.tw, (q) => q.box[2]].slice(0, many ? 2 : 6).map(sorted)) { const r = lay(order); if (!best || r.bad < best.bad) best = r; if (!r.bad) break; }
    LOST.push(...best.lost.map((q) => q.say)); const words = [...known, ...best.put.map((z) => z.p.box)]; for (const { q, p, way, bad } of best.put) { S.C(way[0], 0.4, { w: 0.18, fill: true }); for (const l of bad ? way.slice(1).flatMap((b, i) => cutBy(way[i], b, words)) : [way]) S.P(l, { w: 0.18 }); S.label(q.say, p.x, p.y, q.h, { align: 'center', bold: !!q.bold }); if (p.row < 0) boxes.push(p.box); } return Math.max(0, ...best.put.map((z) => z.p.row + 1));
  }

  /** The surface in the room x0 … x1, y0 … y1, at 1:n. */
  function view(x0, y0, x1, y1) {
    const [u0, u1] = [eu0, eu1], [s0, s1] = [es0, es1], k = n, W = (u1 - u0) / k, H = (s1 - s0) / k, ox = x0 + left + (x1 - x0 - left - right - W) / 2, oy = y0 + foot + (y1 - y0 - top - foot - H) / 2, X = (u) => ox + (u - u0) / k, Y = (s) => oy + (s - s0) / k, V = 'cover', wl = ROOM.wet?.low || 0, wt = ROOM.wet?.top || 0;   // what the gutters take under and over it
    S.toView(V, k);
    const way = made.rules.way ?? (made.rules.start === 'right' ? -1 : 1), start = startOf(), before = S.items.length;
    S.as('grid', () => { for (const { p, q, flat, say } of CUTS) { const e = flat ? [X(p[0]) - (left - 7), Y(p[1])] : [X(p[0]), Y(s1) + top - 9]; S.P([e, [X(q[0]) + (flat ? 2 : 0), Y(q[1]) - (flat ? 0 : 2)]], GRID); kit.gridBubble(S, flat ? [e[0] - 4, e[1]] : [e[0], e[1] + 4], say); } });
    // the marks first: the lines stop beside them. The dimensions on the right keep their room
    S.taken.push({ x0: X(u1) + 0.5, x1: X(u1) + right, y0: Y(s0) - 6, y1: Y(s1) + 6 }); const axes = S.items.slice(before).filter((i) => i.k === 'path'), arrows = [], loose = new Set(busy ? axes : []), boxes = [], shut = shutIn(X, Y), inner = shut.map((r, i) => inOpening(holes[i], r)), outs = [];
    const fx = X(start), first = t('cdwg.first'), out1 = way > 0 ? Math.min(fx, X(u1) - 14 - textWidth(first, 2.2)) : Math.max(fx, X(u0) + 14 + textWidth(first, 2.2)), back = busy && out1 !== fx, tx = back ? fx - way * 2.5 : out1 + way * 11.5, ax = back ? fx : out1; let low = wl; if (busy) { S.taken.push({ x0: fx - 1.5, x1: fx + 1.5, y0: Y(s0) - foot, y1: Y(s0) - wl }); boxes.push(...inner.filter((q) => q.fits).map((q) => q.at)); }
    const marked = marksAt(X, Y, shut, k), led = []; for (const [i, g] of G.groups.entries()) {
      const { say, where, a, b, mid, tw, tv, long, m, y, spot } = marked[i];
      if (where === 'level') {
        S.label(say, mid, y + 0.3, 2.5, { align: 'center', bold: true }); boxes.push([mid - tw / 2 - 0.7, mid + tw / 2 + 0.7, y - 0.4, y + 2.7]);
        if (g.n > 1) { const at = S.items.length; arrow(a + 0.4, b - 0.4, y - 1); if (busy) { S.items.slice(at).forEach((i) => loose.add(i)); arrows.push([a + 0.4, b - 0.4, y - 1]); } }
      } else if (where === 'up') { S.label(say, m + 0.75, y, 2, { align: 'center', rot: Math.PI / 2, bold: true }); boxes.push([m - 1, m + 1, y - tv / 2 - 0.5, y + tv / 2 + 0.5]); }
      else if (where === 'end') {   // too narrow for its mark, which then stands beside its end
        const up = Math.abs(g.s1 - s1) < 1, e = [mid - 1.2, up ? Y(s1) + 1.3 : Y(s0) - 2.6], p = [mid, Y(up ? s1 : s0) + (up ? -1 : 1) * Math.min(4, long / 2)]; if (spot) { e[0] = spot.x; e[1] = spot.y; boxes.push(spot.at); } const r = spot?.way > 0;
        S.C(p, 0.4, { w: 0.18, fill: true }); S.P([p, e], { w: 0.18 }); if (busy) led.push(S.items.at(-1)); S.label(say, e[0] + (r ? 0.4 : -0.4), up ? e[1] : e[1] - 1.4, 2, { align: r ? 'left' : 'right', bold: true });
      } else if (busy) outs.push({ say, h: 2.2, bold: true, sheet: true, box: [a, b, Y(g.s0), Y(g.s1)] }); else S.labelFree(say, [[b + 1, Y(g.s1) + 1.2, {}]], 2.2, [[mid, Y(g.s0 + (g.s1 - g.s0) * 0.8)]], true);
    }
    const tall = dimStyle().h * 0.36 + 0.4, chains = busy ? [['v', ROOM.L, oy, X(u0) - 6], ['v', ROOM.all, oy, ROOM.L.length ? X(u0) - ROOM.total : X(u0) - 6], ['v', ROOM.R, oy, X(u1) + 6], ...(holes.length ? [['h', ROOM.T, ox, Y(s1) + 5 + wt], ['v', ROOM.O, oy, X(u1) + ROOM.next]] : [])] : [], figs = chains.flatMap(([dir, L, o, line], i) => L.map((r) => figureAt(dir, r, o, line, i < 2 ? -1 : 1).box.map((z, k) => z + (k % 2 ? 0.1 : -0.1)))),
      by = busy ? ROOM.L.filter((q) => !q.fits).map((q) => [X(u0) - 6.5 - LEAD - q.tw, X(u0) - 5.5 - LEAD, oy + q.c - tall, oy + q.c + tall]) : [];   // the figures of the chains, and those to the left
    if (WET.any) LOST.push(...drawWet(kit, S, WET, { X, Y, k, foot: Y(s0), boxes, view: V, start: fx }));
    const trims = S.items.length; if (ON.length) BARE.push(...edgeMarks(kit, S, ON, { X, Y, E, shut, boxes, inner: inner.map((q) => ({ lines: q.lines, texts: q.fits ? [q.at] : [] })) }));
    if (busy) led.push(...S.items.slice(trims).filter((i) => i.k === 'path')); led.forEach((i) => loose.add(i)); inner.forEach((q, i) => { if (!q.fits) outs.push({ say: [q.say + ' ' + q.size, ...q.more].join(', '), h: 2.2, box: shut[i] }); }); if (outs.length) low = wl + ROW * outside(outs, { lo: x0 + 1, hi: X(u1) + 2, edge: Y(s0) - 1.1 - wl, y: Y(s0) - 4.2 - wl, rows: Math.round(ROOM.drop / ROW) - 1, P: E.map(([u, s]) => [X(u), Y(s)]), shut, boxes, by });
    if (busy) {   // the grid, the lines of the trims and the arrows once more, beside what is written
      const kept = S.items.splice(before).filter((i) => !loose.has(i)); S.as('grid', () => { for (const l of axes) for (const q of cutBy(l.pts[0], l.pts[1], [...boxes, ...by])) S.P(q, GRID); }); S.items.push(...kept); for (const l of led) for (const q of cutBy(l.pts[0], l.pts[1], boxes)) S.items.push({ ...l, pts: q }); for (const z of arrows) { const q = arrowBy(...z, boxes); if (q) { const from = S.items.length; arrow(...q); for (const i of S.items.splice(from)) for (const p of i.fill ? [i.pts] : cutBy(i.pts[0], i.pts[1], boxes)) S.items.push({ ...i, pts: p }); } }
    }
    const put = (a, b, o) => { for (const l of beside(a, b, boxes)) S.P(l, o); };
    for (const q of made.supports) put([X(Math.max(q.u0, u0 - 300)), Y(q.s)], [X(Math.min(q.u1, u1 + 300)), Y(q.s)], SUP);
    // every sheet's edges, each drawn once; the end that lies under another sheet is hidden
    const seen = new Set(), under = new Set(made.laid.pieces.filter((p) => p.ends[1] === 'joint' && made.rules.ends === 'lap').map((p) => [p.u0, p.u1, p.s1].map(Math.round).join()));
    for (const p of made.laid.pieces) for (const [a, b] of pieceLines(made, p)) {
      const key = [a, b].map((q) => q.map(Math.round).join()).sort().join('|'); if (seen.has(key)) continue; seen.add(key);
      const hid = Math.abs(a[1] - b[1]) < 0.5 && Math.abs(a[1] - p.s1) < 0.5 && under.has([p.u0, p.u1, p.s1].map(Math.round).join()); put([X(a[0]), Y(a[1])], [X(b[0]), Y(b[1])], hid ? HID : LINE);
    }
    for (const p of SKY) hatch(S, [X(p.u0), X(p.u1), Y(p.s0), Y(p.s1)], boxes);
    S.P(E.map(([u, s]) => [X(u), Y(s)]), { ...EDGE, closed: true });
    holes.forEach((h, i) => { const { size, say, more, up, fits, x, y, lines } = inner[i]; S.P(h.map(([u, s]) => [X(u), Y(s)]), { ...EDGE, closed: true }); for (const l of lines) S.P(l, THIN); if (fits) [say, size, ...more].forEach((s, j) => S.T(s, x, y + up + 0.5 - j * 3.1, 2.2, { align: 'center' })); });
    if (ON.length) heavyEdges(S, ON, X, Y);
    // the first sheet and the way of laying, under the words that are there
    const fy = Y(s0) - 3.4 - low;
    const f0 = Y(s0) - wl; if (wl) S.P([[fx, Y(s0)], [fx, f0]], THIN); S.P([[fx, f0 - 0.3], [fx - 1.1, f0 - 2.3], [fx + 1.1, f0 - 2.3]], { w: 0.18, closed: true, fill: true }); S.P([...(low ? [[fx, f0 - 2.3]] : []), [fx, fy], [ax + way * 10, fy]], { w: 0.25 }); S.P([[ax + way * 10, fy], [ax + way * 7.6, fy + 0.8], [ax + way * 7.6, fy - 0.8]], { w: 0.1, closed: true, fill: true }); S.T(first, tx, fy - 0.8, 2.2, { align: (way > 0) !== back ? 'left' : 'right' });
    let said = figs; if (busy) { const all = said = [...figs, ...S.items.slice(before).filter((i) => i.k === 'text').map((i) => { const b = kit.textBox(i.s, i.x, i.y, i.h, i), w = textWidth(i.s, i.h, i.bold) / 2, m = (b.x0 + b.x1) / 2, c = (b.y0 + b.y1) / 2, up = i.h * 0.36; return i.rot ? [m - up, m + up, c - w, c + w] : [m - w, m + w, i.y - 0.1, i.y + 2 * up]; })]; for (const i of S.items.splice(before)) { const L = i.k !== 'path' || i.fill || i.closed || i.w >= 0.5 || !i.pts.slice(1).some((b, k) => all.some((q) => passes(i.pts[k], b, q))) ? null : i.pts.slice(1).flatMap((b, k) => cutBy(i.pts[k], b, all)); if (L) L.forEach((pts) => S.items.push({ ...i, pts })); else S.items.push(i); } }   // what still goes through a word
    // across: the columns, the start when it is inside, the whole width; the openings above. Along: sheets and laps, supports, openings
    const fromY = Y(s0) - 6 - low, B = Y(s0) - 12 - low, avoid = []; if (G.columns.length > 1 || G.columns[0].n > 1) for (const c of G.columns) S.dimH(X(c.u0), X(c.u1), B, fromY, c.u1 - c.u0, V, c.u0 < (u0 + u1) / 2 ? -1 : 1, avoid, equal(c.n, c.wide, c.u1 - c.u0, X(c.u1) - X(c.u0)));
    if (Math.abs(start - u0) > 1 && Math.abs(start - u1) > 1) { S.chainH([u0, start, u1], X, B - 5, fromY, -5, V); } else S.dimH(X(u0), X(u1), B - 5, fromY, u1 - u0, V);
    const L = X(u0) - 6; if (!busy) { const held = supportsIn(); S.chainV(alongIn(), Y, L, X(u0) - 1.5, -5, V); if (held.length > 2) chain('dimV', held, Y, X(u1) + 6, X(u1) + 1.5, V); } else {
      const from = [X(u0) - 1.5, X(u0) - ([s0, s1].some((s) => by.some((q) => q[2] < Y(s) && q[3] > Y(s))) ? ROOM.total - 3 : 1.5), X(u1) + 1.5, Y(s1) + wt + (marked.some((g) => g.where === 'end') ? 3.5 : 1.5), X(u1) + ROOM.next - 6]; chains.forEach(([dir, L, o, line], i) => figures(dir, L, o, line, from[i], V, said));
    }
    S.toView(null);
  }

  /** The sheets of this surface, the rule of its screws and what it does not say. */
  function table(x, y, wide) {
    S.toView('cover:list'); S.T(t('cdwg.table'), x, y - 2.5, 2.8, { bold: true }); y -= 8; const head = ['mark', 'len', 'wide', 'n', 'cuts'].map((k) => t('cdwg.h.' + k)), at = [0, 0.32, 0.51, 0.69, 0.73].map((f) => x + f * wide), align = ['left', 'right', 'right', 'right', 'left'];
    const notes = notesOf(), room = y - A.y0 - 9 - notes.reduce((q, [s, o, sky]) => q + kit.wrapped(s, wide - (sky ? 9 : 0), o ? 2.6 : 2.2).length * 3.3 + (sky ? 4 : 1.4), 0), cuts = rows.map((r) => kit.wrapped([r.sky || '', r.ripped ? t('clist.cut.ripped') : '', r.notch ? t('clist.cut.notch') : '', r.site ? t('clist.cut.site') : ''].filter(Boolean).join(', '), x + wide - at[4], 2.2)), high = cuts.map((c) => 4 + Math.max(0, c.length - 1) * 3), sum = (n) => high.slice(0, n).reduce((a, b) => a + b, 0), put = (r, bold) => { r.forEach((s, k) => { if (s) S.T(s, at[k], y, 2.2, { align: align[k], bold }); }); };
    let n = rows.length; if (sum(n) > Math.max(12, room)) do n--; while (n > 1 && sum(n) + 4 > Math.max(12, room)); const list = rows.slice(0, n);
    put(head, true); S.P([[x, y - 1.3], [x + wide, y - 1.3]], THIN); y -= 4.4;
    list.forEach((r, i) => { put([r.mark, lenText(r.len), lenText(r.wide), String(r.n), cuts[i][0]]); cuts[i].slice(1).forEach((s, k) => S.T(s, at[4], y - (k + 1) * 3, 2.2)); y -= high[i]; });
    if (list.length < rows.length) { S.T(t('cdwg.more', { n: rows.length - list.length }), x, y, 2.2); y -= 4; }
    S.P([[x, y + 2.6], [x + wide, y + 2.6]], THIN); y -= 0.6; put([t('rep.total'), '', '', String(made.laid.pieces.length), headText(t('cdwg.m2', { a: areaText(made.laid.area.covered / 1e6, 1) }))], true); y -= 7;
    for (const [s, bold, sky] of notes) { if (sky) { const b = [x, x + 7, y - 0.6, y + 2.4]; hatch(S, b, [], 1.5); S.P([[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]], { ...THIN, closed: true }); } for (const q of kit.wrapped(s, wide - (sky ? 9 : 0), bold ? 2.6 : 2.2)) { S.T(q, x + (sky ? 9 : 0), y, bold ? 2.6 : 2.2, { bold }); y -= 3.3; } y -= sky ? 4 : 1.4; }
    S.toView(null);
  }
  function notesOf() {
    const deck = made.kind === 'deck', fix = made.given || {}, seam = made.shape.form === 'seam', out1 = [...(SKY.length ? [[t('sky.step'), true, true]] : []), ...(deck ? [[t('deck.unchecked'), true], [t('clist.fasteners'), true], ...fixingSays(made).map((s) => [s, unfixed(made)])] : [[t(seam ? 'clist.fixing' : 'clist.screws'), true]])], put = (k, v) => out1.push([t('cdwg.fix.' + k, v), false]);
    if (!deck) { if (isBare(made.shape)) { put('one.bare', {}); put('theirs', {}); } else if (seam) { out1.push([t('cdwg.fix.one'), false]); const c = made.shape.clips; if (c) out1.push([clipSays(c), false]); if (fix.screw) put('clipscrew', { s: fix.screw }); } else { if (fix.ends > 0) put('ends', { n: fix.ends }); if (fix.field > 0) put('field', { n: fix.field }); if (fix.strip > 0 && fix.edge > 0) put('edge', { n: fix.edge, d: lenText(fix.strip) }); }
    const every = seam ? 0 : fix.stitch; if (every > 0) put('side', { d: lenText(every) }); const on = seam ? null : fix.screw, by = seam ? null : fix.stitchScrew; if (on) put('on', { s: on }); if (by) put('by', { s: by });
    if (!made.fix?.theirs && (!made.fix?.support || (!made.fix.side && made.laid.columns > 1))) put(seam ? 'clip.none' : 'none', {}); }
    if (ON.length) { out1.push([t('cdwg.t.title'), true]); out1.push([t('cdwg.t.note', { marks: bent.map((d) => d.mark).join(', ') }), false]); if (BARE.length) out1.push([t('cdwg.t.no-room', { list: [...new Set(BARE.map((z) => z.mark + ' (' + edgeName(z.edge) + ')'))].join(', ') }), false]); }
    if (WET.any) out1.push(...wetNotes(WET));
    if (LOST.length) { const N = new Map(); for (const s of LOST) N.set(s, (N.get(s) || 0) + 1); out1.push([t('cdwg.no-room', { list: [...N].sort((a, b) => byWord(a[0], b[0])).map(([s, n]) => (n > 1 ? s + ' (' + n + ')' : s)).join(', ') }), true]); }
    if (made.problems.length) out1.push([t('cdwg.problems'), true]);
    if (!deck) out1.push([t('cover.note'), false]); return out1;
  }

  /** One detail in a room w × h with its upper left corner at (x, y). */
  function detail(Q, d, x, y, w1, h) {
    if (d.key === 'trim') { trimBox(kit, Q, d, x, y, w1, h, noOf); return; } if (d.key === 'gutter' || d.key === 'drains') { wetBox(kit, Q, d, x, y, w1, h, noOf, built); return; }
    const Z = trimOf(d), V = 'cover:' + d.key, rough = shapeProfile(made.shape).rough && ['side', 'screws', 'gable', 'corner', 'jamb'].includes(d.key), say = saysOf(d).concat(rough ? [t('cdwg.rough')] : [], Z ? [trimLine(Z)] : []), lines = say.flatMap((s) => kit.wrapped(s, w1, 2.1)); let yy = y - 3;
    const name1 = t('cdwg.d.' + d.key + (d.key === 'seam' && isBare(made.shape) ? '.bare' : '')), room = h - 7 - lines.length * 3 - 2, cx = x + w1 / 2, cy = yy - 3 - room / 2, k = ({ side: profile, seam: seamed, screws: whole, gable: across, corner: across, jamb: across }[d.key] || along)();
    Q.toView(null); Q.T(name1 + '   ' + kit.ratio(k), x, yy, 2.5, { bold: true }); yy = y - h + lines.length * 3 - 2; for (const s of lines) { Q.T(s, x, yy, 2.1); yy -= 3; }

    /** The lap between two sheets, across the ribs: the last rib of one over the first of the next. */
    function profile() {
      const { pts } = shapeProfile(made.shape), W = made.shape.cover, reach = Math.max((made.shape.form !== 'free' ? made.shape.pitch : Math.min(made.shape.pitch, 400, made.shape.lapped ? 400 : (made.shape.sideLap || 0) + 2 * made.shape.depth)) * (made.shape.form === 'wave' ? 1.6 : 0.85), 40), k1 = sheetScale('details', kit.pickScale(2 * reach, w1 - 4)), X = (v) => cx + (v - W) / k1, Y = (v, up) => cy - made.shape.depth / 2 / k1 + v / k1 + up; Q.toView(V, k1);
      if (made.shape.form === 'free') { const at = W + (made.shape.at || 0), Xa = (v) => cx + (v - at) / k1, lines = (off, up) => { let L = []; const end = () => { if (L.length > 1) Q.P(L, { w: 0.4 }); L = []; }; for (let m = 1; m < pts.length; m++) { const q = within1(pts[m - 1], pts[m], at - reach - off, at + reach - off); if (!q) { end(); continue; } if (!L.length) L.push([Xa(q[0][0] + off), Y(q[0][1], up)]); L.push([Xa(q[1][0] + off), Y(q[1][1], up)]); if (q[2]) end(); } end(); }; lines(0, 0.8); lines(W, 0); screw(Xa(at), Y(topAt(pts, at), 0.8)); return k1; }
      const cut = (off, lo, hi, up) => { const L = []; for (let m = 1; m < pts.length; m++) { const [a, b] = [pts[m - 1], pts[m]].map(([u, v]) => [u + off, v]), p = Math.max(a[0], lo), q = Math.min(b[0], hi); if (q - p < 1e-6 && Math.abs(b[0] - a[0]) > 1e-6) continue; const g = (u) => a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (u - a[0]) / (b[0] - a[0])); if (!L.length) L.push([X(p), Y(g(p), up)]); L.push([X(q), Y(g(q), up)]); } return L; };
      Q.P(cut(0, W - reach, W + reach, 0.8), { w: 0.4 }); Q.P(cut(W, W - reach, W + reach, 0), { w: 0.4 }); screw(X(W), Y(topAt(pts, W), 0.8)); return k1;   // on the rib or on the crest: all sheets lie the same side up
    }
    /** The seam of two standing seam sheets with a clip in it, on its support. A scheme: the seam and the clip are of their maker, and only the height, how it is closed, and how many clips and screws are known. One that snaps shut: the edge of one sheet has a barb, and the other goes over it like a cap. Without clips none is drawn. */
    function seamed() {
      const D = made.shape.depth, { flat, g, hook, over, under } = seamEdges(made.shape.seam, D), k1 = sheetScale('details', Math.max(kit.pickScale(2 * flat, w1 - 14), kit.pickScale(D * 1.9, room - 4))), X = (v) => cx + 3 + v / k1, Y = (v) => cy + (v - D * 0.35) / k1, line = (o, ...p) => Q.P(p.map(([u, v]) => [X(u), Y(v)]), o); Q.toView(V, k1); line({ w: 0.4 }, ...over); line({ w: 0.4 }, ...under);
      if (!isBare(made.shape)) { line({ w: 0.35 }, [flat * 0.62, -g], [0, -g], [0, D], [(made.shape.seam === 'snap' ? -0.5 : 0.7) * hook, D]);   // the clip: its foot on the support, under the sheet, and its head in the seam
      const s = flat * 0.42, w = D * 0.05; line({ w: 0.18, closed: true, fill: true }, [s - w, g * 0.2], [s + w, g * 0.2], [s + w, -g], [s - w, -g]); line({ w: 0.3 }, [s, -g], [s, -D * 0.45]); }
      line({ w: 0.2 }, [-flat, -2 * g], [flat, -2 * g]); line({ w: 0.2 }, [-flat, -D * 0.6], [flat, -D * 0.6]);
      Q.dimV(Y(0), Y(D), X(-flat) - 4, X(-flat) - 1, D, V, -1, []); return k1;
    }
    /** The part of a fold between two lines across: [from, to, was its end cut off]. */
    function within1(a, b, lo, hi) { const d = b[0] - a[0]; if (Math.abs(d) < 1e-6) return a[0] >= lo && a[0] <= hi ? [a, b, false] : null; const put = (x) => Math.max(lo, Math.min(hi, x)), x0 = put(a[0]), x1 = put(b[0]), at = (x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / d]; return Math.abs(x1 - x0) < 1e-6 ? null : [at(x0), at(x1), x1 !== b[0]]; }
    function screw(px, top) { Q.P([[px, top + 1.1], [px, top - 3]], { w: 0.35 }); Q.P([[px - 0.9, top + 0.5], [px + 0.9, top + 0.5], [px + 0.9, top + 1.2], [px - 0.9, top + 1.2]], { w: 0.18, closed: true, fill: true }); }
    /** How many screws a whole sheet has on a support: a count, no places. */
    function whole() {
      const { pts } = shapeProfile(made.shape), W = made.shape.cover, two = d.ends > 0 && d.field > 0 && d.ends !== d.field, list = two ? [d.ends, d.field] : [d.ends || d.field], k1 = sheetScale('details', kit.pickScale(Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])), w1 - 2)); Q.toView(V, k1);
      list.forEach((n1, r) => { const base = cy + (two ? (r ? -7 : 5) : -1), X = (v) => cx + (v - W / 2) / k1; Q.P(pts.map(([u, v]) => [X(u), base + v / k1]), { w: 0.3 }); for (let m = 0; m < n1; m++) { const px = X(W * (m + 0.5) / n1), py = base + made.shape.depth / k1; Q.P([[px, py + 4], [px, py + 1]], { w: 0.25 }); Q.P([[px, py + 0.6], [px - 0.6, py + 2], [px + 0.6, py + 2]], { w: 0.1, closed: true, fill: true }); } if (two) Q.T(t(r ? 'cdwg.fix.field' : 'cdwg.fix.ends', { n: n1 }), cx - w1 / 2, base - 3.6, 1.8); });
      return k1;
    }
    /** A cut along the ribs, through what holds the sheet: a roof lies, a wall stands with its outside to the left. */
    function along() {
      const lapped = d.key === 'endlap' || d.key === 'butt', depth = made.shape.depth, bend = Z ? Z.cut(0, d.u) : [], far = (i, f, v) => f(v, ...bent1(bend, i)), near = lapped ? [d.at] : [d.edge, d.line, d.hold.s], reach = lapped ? Math.max(d.lap / 2, 60) + 80 : 110, lo = far(1, Math.min, Math.min(...near) - (lapped ? reach : d.up ? 40 : reach)), hi = far(1, Math.max, Math.max(...near) + (lapped ? reach : d.up ? reach : 40)), sup = made.supports.filter((q) => q.s > lo && q.s < hi && q.u0 < d.u && q.u1 > d.u), secs = sup.map((q) => sectionOf(q)), deep = far(2, Math.min, Math.min(-60, ...secs.flat(2).map((p) => p[1]))), top = far(2, Math.max, depth);
      const [aw, ah] = wall ? [room, w1] : [w1, room], k1 = sheetScale('details', Math.max(kit.pickScale(hi - lo, aw - 4), kit.pickScale(top - deep, ah - 14))), mid = (lo + hi) / 2, hm = (top + deep) / 2, X = (s, v) => (wall ? cx + 5 - (v - hm) / k1 : cx + (s - mid) / k1), Y = (s, v) => (wall ? cy + (s - mid) / k1 : cy - 4 + (v - hm) / k1), pt = ([s, v], up = 0) => [X(s, v) - (wall ? up : 0), Y(s, v) + (wall ? 0 : up)]; Q.toView(V, k1);
      for (const sec of secs) for (const loop of sec) Q.P(loop.map((p) => pt(p)), { w: 0.3, closed: true });
      const sheet = (a, b, up) => { Q.P([pt([a, 0], up), pt([b, 0], up)], { w: 0.4 }); Q.P([pt([a, depth], up), pt([b, depth], up)], { w: 0.25 }); for (const s of [a, b]) if (s > lo + 1 && s < hi - 1) Q.P([pt([s, 0], up), pt([s, depth], up)], { w: 0.25 }); }, dims = lapped ? (d.lap ? [d.at - d.lap / 2, d.at, d.at + d.lap / 2] : []) : uniq([d.edge, d.line, d.hold.s]);
      if (lapped) { sheet(lo, d.at + d.lap / 2, 0); sheet(d.at - d.lap / 2, hi, d.lap ? 1 : 0); } else sheet(d.up ? d.edge : lo, d.up ? hi : d.edge, 0);
      if (Z) Q.P(bend.map(([, s, v]) => pt([s, v])), { w: 0.6 });
      if (made.shape.form !== 'seam') for (const q of sup) { const p = pt([q.s, depth], lapped && d.lap ? 1 : 0), e = pt([q.s, -18]); Q.P([p, e], { w: 0.35 }); const m = wall ? [[0, -0.8], [0, 0.8], [-0.8, 0.8], [-0.8, -0.8]] : [[-0.8, 0], [0.8, 0], [0.8, 0.8], [-0.8, 0.8]]; Q.P(m.map(([a, b]) => [p[0] + a, p[1] + b]), { w: 0.18, closed: true, fill: true }); }
      if (d.key === 'ridge') Q.P([pt([d.line, depth + 60]), pt([d.line, deep])], kit.STYLE.center); if (d.key === 'base' || d.key === 'head') Q.P([pt([d.line, depth + 30]), pt([d.line, deep])], THIN);
      const tight = d.key === 'head' && wall && dims.length > 1 && aside(dims, (s) => Y(s, 0), [], false); if (tight && tight.some((q) => !q.fits)) { const x = X(0, top) - 6, o = 0, figs = tight.map((r) => figureAt('v', r, o, x, -1).box); figures('v', tight, o, x, X(0, top) - 1.5, V, figs, Q); if (dims.length > 2) Q.dimV(Y(dims[0], 0), Y(dims.at(-1), 0), x - LEAD - 2.4 - Math.max(...tight.map((q) => (q.fits ? 0 : q.tw))) - far(3), X(0, top) - 1.5, dims.at(-1) - dims[0], V); }
      else if (dims.length > 1) { if (wall) Q.chainV(dims, (s) => Y(s, 0), X(0, top) - 6, X(0, top) - 1.5, -5, V); else Q.chainH(dims, (s) => X(s, 0), Y(0, top) + 6, Y(0, top) + 1.5, 5, V); }
      return k1;
    }
    /** A cut across the ribs at the edge of the surface or of an opening. */
    function across() {
      const p = d.piece, free = ['free', 'seam'].includes(made.shape.form), P1 = free ? Math.min(made.shape.pitch, 400) : made.shape.pitch, per = free ? made.shape.cover : P1, dir = d.right ? 1 : -1, reach = Math.max(P1 * 1.3, 120), bend = Z ? Z.cut(1, (p.s0 + p.s1) / 2) : [], bu = bent1(bend, 0), bv = bent1(bend, 2), a = Math.min(d.right ? d.at - 60 : d.at - reach, ...bu), b = Math.max(d.right ? d.at + reach : Math.max(d.at, d.line) + 60, ...bu), low = Z ? Math.min(-60, ...bv) : 0, top = Math.max(made.shape.depth, ...bv), k1 = sheetScale('details', Math.max(kit.pickScale(b - a, w1 - 4), Z ? kit.pickScale(top - low, room - 15) : 0)), mid = (a + b) / 2, vm = Z ? (top + low) / 2 + 3 * k1 : 0, X = (u) => cx + (u - mid) / k1, Y = (v) => cy + (v - vm) / k1; Q.toView(V, k1);
      // a narrow one goes back over its neighbour by whole ribs: what is drawn is the sheet, not what it covers of its own
      const lo = Math.max(a, d.right ? d.at : Math.min(p.u0, p.u1 - p.wide)), hi = Math.min(b, d.right ? p.u1 : d.at), at0 = fromOf(made, p) + lo - p.u0, L = []; for (const [x0, h0, x1, h1] of foldsOf(made.shape, ((at0 % per) + per) % per, hi - lo)) { if (!L.length) L.push([X(lo + x0), Y(h0)]); L.push([X(lo + x1), Y(h1)]); }
      Q.P(L, { w: 0.4 }); const sup = made.supports.find((q) => q.u0 < hi && q.u1 > lo && q.s > p.s0 && q.s < p.s1); if (sup) { const sec = sectionOf(sup), deep = Math.max(-80, Math.min(-20, ...sec.flat().map((q) => q[1]))), l = Math.max(a, sup.u0), r = Math.min(b, sup.u1); Q.P([[X(l), Y(0)], [X(r), Y(0)], [X(r), Y(deep)], [X(l), Y(deep)]], { w: 0.2, closed: true }); if (!d.right && sup.u1 < b && Math.abs(sup.u1 - d.at) > 1) Q.chainH(uniq([sup.u1, d.at]), X, Y(top) + 6, Y(top) + 1.5, 5, V); }
      if (Z) Q.P(bend.map(([u, , v]) => [X(u), Y(v)]), { w: 0.6 });
      if (d.right || (Math.abs(d.over) > 1 && d.line >= a)) Q.P([[X(d.right ? d.at : d.line), Y(made.shape.depth) + 3], [X(d.right ? d.at : d.line), Y(-60)]], THIN); return k1;   // a line far inside is not in the part that is drawn: how far is said in words
    }
  }
  /** The trim that is where a detail is cut. */
  function trimOf(d) {
    if (!ON.length) return null; const mid = (g, k) => (g[0][k] + g[1][k]) / 2, over = (g, k, v) => v >= Math.min(g[0][k], g[1][k]) - 1 && v <= Math.max(g[0][k], g[1][k]) + 1, lies = (g, k) => Math.abs(g[1][1 - k] - g[0][1 - k]) > Math.abs(g[1][k] - g[0][k]), here = (k, v, tol, test = () => true) => ON.find((z) => test(z) && z.segs.some((g) => lies(g, k) && Math.abs(mid(g, k) - v) < tol)) || null, open = (e) => (z) => z.edge === e, side = (z) => !['head', 'jamb', 'sill'].includes(z.edge);
    if (d.key === 'head') return here(1, d.line, 2, (z) => open('head')(z) && z.segs.some((g) => over(g, 0, d.u))); if (d.key === 'jamb') return here(0, d.at, 2, open('jamb')); if (d.key === 'gable' || d.key === 'corner') return here(0, d.at, 60, side);
    return d.hold ? here(1, d.edge, 60, (z) => side(z) && z.segs.some((g) => over(g, 0, d.u))) : null;
  }
  function clipSays(c) { return t('cdwg.fix.clip.' + c.kind, { n: c.n, s: c.screws }); }
  function saysOf(d) {
    if (d.key === 'side') return [t(made.shape.form === 'rib' || (made.shape.form === 'free' && made.shape.lapped) ? 'cdwg.s.side' : 'cdwg.s.side.wave'), t(made.shape.form === 'wave' ? 'cdwg.s.waves' : 'cdwg.s.ribs', { p: lenText(made.shape.pitch), d: lenText(made.shape.depth) }), made.kind === 'deck' ? everySays(made) : d.stitch > 0 ? t('cdwg.fix.side', { d: lenText(d.stitch) }) : t('cdwg.s.stitch.none')];
    if (d.key === 'seam') { const c = made.shape.clips; const bare = isBare(made.shape); return [t(made.shape.seam === 'snap' ? 'cdwg.s.seam.snap' : 'cdwg.s.seam', { d: lenText(made.shape.depth), a: made.shape.seam }), ...(bare ? [t('cdwg.fix.theirs')] : c ? [clipSays(c)] : []), t(bare ? 'cdwg.s.scheme.bare' : 'cdwg.s.scheme')]; }
    if (d.key === 'screws') return [...(d.ends > 0 && d.field > 0 && d.ends !== d.field ? [] : [t('cdwg.s.each', { n: d.ends || d.field })]), t('cdwg.s.where')];
    if (d.key === 'endlap') return [t(wall || made.kind === 'deck' ? 'cdwg.s.endlap' : 'cdwg.s.endlap.roof', { d: lenText(d.lap) })];
    if (d.key === 'butt') return [t('cdwg.s.butt')];
    if (d.key === 'gable' || d.key === 'corner') return [...(d.piece.wide < made.shape.cover - 0.5 ? [t('cdwg.s.ripped', { d: lenText(d.piece.wide) })] : []), ...(Math.abs(d.over) > 1 ? [t(d.over > 0 ? 'cdwg.s.over' : 'cdwg.s.short', { d: lenText(Math.abs(d.over)) })] : [])];
    if (d.key === 'jamb') return d.ripped ? [t('cdwg.s.jamb', { d: lenText(d.left) })] : [];
    const past = (d.edge - d.line) * (d.up ? -1 : 1); return d.key !== 'head' && Math.abs(past) > 1 ? [t(past > 0 ? 'cdwg.s.over' : 'cdwg.s.short', { d: lenText(Math.abs(past)) })] : [];
  }
  /** The section of what holds the sheets there, seen along itself: [[s, h] …] for each loop, h out of the surface. */
  function sectionOf(q) {
    const part = [q.id, ...(q.ids || [])].map((v) => built.byId.get(v)).find((v) => v?.profile?.loops?.length && v.frame); if (!part) return [[[q.s - 30, -60], [q.s + 30, -60], [q.s + 30, 0], [q.s - 30, 0]]];
    const { o, u, v } = part.frame, loops = part.profile.loops.map((l) => l.map(([a, b]) => { const r = sub(add(add(o, mul(u, a)), mul(v, b + (part.voff || 0))), made.plane.o); return [dot(r, made.plane.s), dot(r, n3)]; })), top = Math.max(...loops.flat().map((p) => p[1])); return Math.abs(top) < 30 ? loops : loops.map((l) => l.map(([s, h]) => [s, h - top]));
  }
}
