/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-sheet.js — the drawing to lay a wall of block or brick by (mas-rec.js, mas-lay.js): its elevation by courses, the plans of courses 1 and 2, and the count of its pieces. No DOM.
 *
 *   masonrySheets(kit, state, built, w, i) → [sheet] or null      kit: drawings.js KIT; kind 'masonry', ids 'mas:<id>', 'mas:<id>:2' …, numbers MW-01, MW-01.2 …: the number of the wall, a series of its own, so no other drawing's number moves
 *   sumOf(w, lay) → { whole, half, cuts: [{ key, letter, l, h, n }], pieces, m2 }      what the table says; the letters are those of the elevation
 *   sheetNo(w, list) → 'MW-01'        letterOf, within, beside … wrap: lines, boxes and letters, for confined-sheet.js too
 *
 * The elevation is the wall seen from its right side, its start at the left; an arrow on the plan of course 1 says so. The joint between two pieces is one line. Pieces that are cut are hatched, with a letter that the table has too, and the
 * length of each size once, where there is room for it. Scale: the first of SCALES at which the wall fits and a course and a piece can still be told (LOW, SHORT); else the wall is on two or more sheets at 1:50, cut where a whole piece
 * of course 1 begins, with a match line. On a small paper the count is on a sheet of its own.
 *
 * Every sheet says that no reinforcement is defined and what is not checked here. No word is written over another: each has a box, and the lines are drawn last and stop beside the words. What has no place is named in a note.
 */
import { t } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { lenText, tenthText, areaText, dimStyle } from '../dim-style.js';
import { sheetScale } from '../sheet-context.js';
import { numberOf } from '../gwall.js';
import { layOf } from './mas-lay.js';
import { masName, mortarText } from './mas-words.js';
import { toVerify } from './mas-pieces.js';
import { courseLines } from './mas-body.js';
import { cornersIn } from './mas-list.js';

export const SCALES = Object.freeze([20, 25, 50, 100]);
const LOW = 1.2, SHORT = 2, PARTS = [50, 25, 20];   // mm on paper: the least pitch of the courses and the least piece; the scales of a wall on several sheets
const SIDE = 92, GAP = 6, LEFT = 8, RIGHT = 17, DIMS = 16, PLAN = 8, SMALL = 300;   // the table and what is between it and the view; the room for the numbers of the courses, the heights, the lengths; over and under a plan; a drawing area narrower than this is a small paper
const THIN = { w: 0.13 }, JOINT = { w: 0.13 }, EDGE = { w: 0.5 }, OPEN = { w: 0.3 }, CUT = { w: 0.09 }, MATCH = { w: 0.25, dash: [8, 1.5, 1, 1.5] }, H = 2.1, NUM = 1.8, E = 0.5;

export const sheetNo = (w, list) => 'MW-' + String(numberOf(w, list)).replace(/^\d+/, (n) => n.padStart(2, '0')).replace(/ \((\d+)\)$/, '-$1');
export const letterOf = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(97 + (n - 1) % 26) + s; return s; };
const keyOf = (p) => Math.round(p.x1 - p.x0) + 'x' + Math.round(p.z1 - p.z0);

export function sumOf(w, lay = layOf(w)) {
  const c = { whole: 0, half: 0 }, M = new Map();
  for (const k of lay.courses) for (const p of k.pieces) if (p.kind !== 'cut') c[p.kind]++; else { const q = M.get(keyOf(p)); if (q) q.n++; else M.set(keyOf(p), { key: keyOf(p), l: Math.round(p.x1 - p.x0), h: Math.round(p.z1 - p.z0), n: 1 }); }
  const cuts = [...M.values()].sort((a, b) => b.h - a.h || b.l - a.l).map((q, i) => ({ ...q, letter: letterOf(i) }));
  return { ...c, cuts, pieces: c.whole + c.half + cuts.reduce((s, q) => s + q.n, 0), m2: (lay.L * lay.H - (w.open || []).reduce((s, o) => s + o.w * o.h, 0)) / 1e6 };
}

// ---------------------------------------------------------------- lines and boxes [paper mm]

/** From where to where, of 0 … 1, the line a … b is in a box; null when it is not. */
export function within(a, b, B) {
  let lo = 0, hi = 1;
  for (const [k, m, n] of [[0, B.x0, B.x1], [1, B.y0, B.y1]]) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < m - 1e-6 || a[k] > n + 1e-6) return null; continue; } const s = (m - a[k]) / d, e = (n - a[k]) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); }
  return hi - lo > 1e-9 ? [lo, hi] : null;
}
export const on = (a, b, f) => (f === 0 ? a : f === 1 ? b : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
/** What is left of a line beside these boxes. */
export function beside(a, b, boxes) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]); let L = [[0, 1]];
  for (const q of boxes) { const c = within(a, b, q); if (c) L = L.flatMap(([s, e]) => [[s, Math.min(e, c[0])], [Math.max(s, c[1]), e]].filter(([x, y]) => (y - x) * long > 0.2)); }
  return L.map(([s, e]) => [on(a, b, s), on(a, b, e)]);
}
/** Do two lines a … b and c … d cross, or does one end on the other? */
export const crosses = (a, b, c, d) => { const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); const off = (p, q, r) => { const x = q[0] - p[0], y = q[1] - p[1], f = Math.max(0, Math.min(1, ((r[0] - p[0]) * x + (r[1] - p[1]) * y) / (x * x + y * y || 1))); return Math.hypot(r[0] - p[0] - f * x, r[1] - p[1] - f * y); };
  return (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) || Math.min(off(a, b, c), off(a, b, d), off(c, d, a), off(c, d, b)) < 0.4; };
export const meets = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, holds = (B, b) => b.x0 >= B.x0 && b.x1 <= B.x1 && b.y0 >= B.y0 && b.y1 <= B.y1;
/** kit.wrapped, with no break inside a figure such as 6'-10 11/16". */
export const wrap = (kit, s, room, size) => kit.wrapped(s.replace(/(\d) (?=\d+\/\d+")/g, '$1\u00a0'), room, size).map((q) => q.replace(/\u00a0/g, ' ').trim());
export const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > E);
export const steps = (to, by) => { const L = [0]; for (let v = by; v <= to; v += by) L.push(v, -v); return L; };

export function masonrySheets(kit, state, built, w, i = 0) {
  const all = state.masonry || [], lay = layOf(w), { L, H: high } = lay; if (!lay.courses.some((c) => c.pieces.length)) return null;
  const A = kit.area(), wide = A.x1 - A.x0, small = wide < SMALL, { l, h, t: thick } = w.piece, C = h + w.joint, M = l + w.head, name = masName(w, all), no = sheetNo(w, all), sum = sumOf(w, lay), lettered = new Map(sum.cuts.map((q) => [q.key, q])), open = w.open || [], lined = courseLines(w, lay);
  const plans = lay.courses.slice(0, 2).filter((c) => c.pieces.length), out = [], others = cornersIn(all).filter((p) => p.includes(w)).map((p) => masName(p[0] === w ? p[1] : p[0], all));

  const facts = [
    t('mas.dwg.size', { l: lenText(L), h: lenText(high), t: lenText(thick) }),
    t('mas.dwg.piece', { piece: [thick, h, l].map(tenthText).join(' x '), joint: tenthText(w.joint), head: tenthText(w.head), bond: t(w.bond === 'stack' ? 'mas.dwg.bond.stack' : 'mas.dwg.bond.running') }),
    ...(toVerify(w.piece) ? [t('mas.verify')] : []), t('mas.dwg.nobars'), ...(others.length ? [t('mas.dwg.corner', { names: others.join(', ') })] : []), t('mas.limits'),
  ];   // always in this order
  const said = [...new Set([...(sum.cuts.length ? [t('mas.dwg.cut')] : []), ...lay.fill.map((f) => ((f.over ?? f.under) === undefined ? t('mas.dwg.fill', { h: lenText(f.h), n: f.n }) : t('mas.dwg.fill.' + (f.over === undefined ? 'under' : 'over'), { h: lenText(f.h), i: (f.over ?? f.under) + 1 })))])];

  // ---- the scale, and the parts of a wall that is too long for one sheet
  const short = [t('mas.dwg.nobars'), t('mas.limits')], overOf = (list) => Math.max(0, kit.wrapped(list.join(' '), wide - 4, H).length - 3) * 3, used = small ? overOf(facts) : 0;   // the notes of a small paper are over the view, in three lines that take nothing from it
  const room = (n) => [wide - (small ? 0 : SIDE + GAP) - LEFT - RIGHT, A.y1 - A.y0 - used - DIMS - plans.length * (thick / n + PLAN)];
  const fits = (n) => { const [x, y] = room(n); return L / n <= x + 0.01 && high / n <= y + 0.01; }, plain = (n) => C / n >= LOW - 1e-6 && l / n >= SHORT - 1e-6;
  const n = sheetScale('views', SCALES.find((k) => fits(k) && plain(k)) || PARTS.find(plain) || PARTS.at(-1));
  const first = w.start === 'b' ? ((L % M) + M) % M : typeof w.start === 'number' ? w.start % M : 0;
  /** Cut at the last place first + k · step that the room reaches. */
  const cuts = (whole, reach, step, from0) => { const at = [0]; while (whole - at.at(-1) > reach + 0.01) { const from = at.at(-1), k = from0 + Math.floor((from + reach - from0) / step + 1e-6) * step; at.push(k > from + 1 ? k : from + reach); } return [...at, whole]; };
  const [rx, ry] = room(n).map((v) => v * n), XS = cuts(L, rx, M, first), ZS = cuts(high, ry, C, 0), tiles = ZS.slice(1).flatMap((z1, b) => XS.slice(1).map((s1, a) => ({ s0: XS[a], s1, z0: ZS[b], z1, a, b })));
  const numbered = (k) => no + (k ? '.' + (k + 1) : ''), tags = new Map();   // tags: an opening with no room for its words, and the words
  let rest = table();

  tiles.forEach((T, k) => {
    const S = start(t('mas.dwg.title', { name }) + (tiles.length > 1 ? '. ' + t('mas.dwg.part', { i: k + 1, n: tiles.length }) : ''), small), lost = view(S, T, k);
    if (!small) { const from = S.items.length, x = A.x1 - SIDE, notes = lines([...facts, ...said, ...[...tags].filter(([o]) => T.tags.has(o)).map(([, s]) => s), ...missing(lost)], SIDE); if (!k && high2(rest) + high2(notes) > A.y1 - 1 - A.y0) { const tight = table(3.3); if (high2(tight) + high2(notes) <= A.y1 - 1 - A.y0) rest = tight; } rest = flow(S, k ? [] : rest, notes, [[x, A.y1 - 1, SIDE, A.y0]], k > 0); S.says('mas.list', k ? [facts] : [facts, rowsSaid()], from); } else T.lost = lost;
    push(S, kit.ratio(n));
  });
  if (small) rest = [...rest, null, ...lines([...said, ...tags.values(), ...missing(tiles.flatMap((T) => T.lost))], SIDE)];   // what stands under the title of the first one is not said again
  for (let guard = 0; rest.length && guard < 40; guard++) {
    const S = start(t('mas.dwg.title.list', { name }), true), from = S.items.length, cols = Math.max(1, Math.floor((wide + GAP) / (SIDE + GAP))); rest = flow(S, rest, [], Array.from({ length: cols }, (_, k) => [A.x0 + k * (SIDE + GAP), A.y1 - 1 - overOf(short), SIDE, A.y0]));
    S.says('mas.list', [facts, rowsSaid()], from); push(S, '');
  }
  return out;

  function push(S, scale) { const k = out.length; S.toView(null); out.push({ id: 'mas:' + w.id + (k ? ':' + (k + 1) : ''), kind: 'masonry', number: numbered(k), title: t('mas.dwg.title', { name }), subtitle: t('mas.dwg.sub'), scale: scale || t('sheet.field.scales'), S, sortKey: i, masonry: w.id }); }
  /** A sheet with its heading; over: with the notes under it, for it has no column for them: all of them on the first one, on the others only what every sheet says. */
  function start(title, over) {
    const S = kit.sheetBuilder(), y = A.y1 + (over ? 11.5 : 8); kit.frameOfSheet(S); S.T(title, A.x0 + 2, y, 3.5, { bold: true });
    if (over) kit.wrapped((out.length ? short : facts).join(' '), wide - 4, H).forEach((s, k) => S.T(s.trim(), A.x0 + 2, y - 4 - k * 3, H)); return S;
  }
  function missing(lost) { return lost.length ? [t('cdwg.no-room', { list: [...new Set(lost)].join('; ') })] : []; }
  function rowsSaid() { return [sum.whole, sum.half, sum.cuts.map((q) => [q.l, q.h, q.n]), Math.round(sum.m2 * 1000), w.waste || null, w.mortar || null]; }

  // ---- the count and the notes, as rows with a height

  function high2(rows) { return rows.reduce((s, r) => s + (r?.h || 0), 0); }
  /** Each note is one row: it is never cut between two columns or two sheets. */
  function lines(list, room) { return list.map((s) => { const l = wrap(kit, s, room, H); return { h: 3 * l.length + 1.2, draw: (S, x, y) => l.forEach((q, k) => S.T(q, x, y - 2.3 - 3 * k, H)) }; }); }
  /** tall: the height of a row, less where that saves a sheet. The total and what is under it stay together. */
  function table(tall = 3.9) {
    const row = (a, b, c, o = {}) => ({ h: tall, keep: o.keep, draw(S, x, y, room) { [[a, x, 'left'], [b, x + room * 0.42, 'left'], [c, x + room, 'right']].forEach(([s, at, align]) => { if (s) S.T(s, at, y - 2.8, 2.2, { align, bold: !!o.bold }); }); if (o.line) { const at = y - Math.max(tall - 0.2, 3.6); S.P([[x, at], [x + room, at]], THIN); } } });
    const size = (a, b) => tenthText(a) + ' x ' + tenthText(b), plainCut = (q) => size(q.l, q.h), bought = (k) => Math.ceil(sum.pieces * (1 + k / 100) - 1e-9), W = w.waste || {};
    return [
      row(t('mas.dwg.count'), '', '', { bold: true }), row(t('mas.dwg.h.piece'), t('mas.dwg.h.size'), t('cdwg.h.n'), { bold: true, line: true }),
      ...(sum.whole ? [row(t('mas.dwg.whole'), size(l, h), String(sum.whole))] : []), ...(sum.half ? [row(t('mas.dwg.half'), size((l - w.head) / 2, h), String(sum.half))] : []),
      ...sum.cuts.map((q) => row(q.letter + '   ' + t('mas.dwg.cut.one'), plainCut(q), String(q.n))), row(t('rep.total'), '', String(sum.pieces), { bold: true, keep: tall * (2 + (W.pieces > 0) + !!w.mortar) }),
      row(t('mas.dwg.net'), '', areaText(sum.m2) + (dimStyle().units === 'ftin' ? ' ft²' : ' m²')),
      ...(W.pieces > 0 ? [row(t('mas.dwg.waste', { p: W.pieces }), '', String(bought(W.pieces)))] : []),
      ...(w.mortar ? [row(W.mortar > 0 ? t('mas.dwg.mortar.waste', { p: W.mortar }) : t('mas.dwg.mortar'), '', mortarText(sum.m2 * w.mortar / 1000 * (1 + (W.mortar || 0) / 100)))] : []), { h: 3, draw() {} },
    ];
  }
  /** Rows one under the other in columns [x, top, wide, bottom]; the notes after them, whole. null: the next column. → the rows that have no room */
  function flow(S, rows, notes, cols) {
    const left = [...rows], need = high2(notes); let k = 0, y = cols[0][1];
    const floor = () => cols[k][3] + (k === cols.length - 1 ? need : 0), put = (r) => { r.draw(S, cols[k][0], y, cols[k][2]); y -= r.h; };
    while (left.length) { const r = left[0]; if (r === null || (y - (r.keep || r.h) < floor() && y < cols[k][1])) { if (r === null) left.shift(); if (k === cols.length - 1) { if (r === null && left.reduce((s, q) => s + q.h, 0) <= y - floor()) continue; break; } k++; y = cols[k][1]; continue; } put(left.shift()); }
    for (const r of notes) put(r);
    return left;
  }

  // ---- one part of the wall with its plans

  function view(S, T, page) {
    const V = 'masonry', from = S.items.length, pw = thick / n, ox = A.x0 + LEFT, oy = A.y0 + DIMS + plans.length * (pw + PLAN), X = (s) => ox + (s - T.s0) / n, Y = (z) => oy + (z - T.z0) / n, x1 = X(T.s1), y1 = Y(T.z1), box = { x0: ox, x1, y0: oy, y1 }, boxes = [], leads = [], drawn = [], lost = [], F = dimStyle().h;
    T.tags = new Set(); S.toView(V, n);
    const line = (a, b, o) => drawn.push([a, b, o]), textBox = (s, x, y, size, o = {}) => kit.textBox(s, x, y, size, o), free = (b) => !boxes.some((q) => meets(q, b)) && !leads.some(([p, q]) => within(p, q, b));
    const say = (s, x, y, size, o = {}) => { S.T(s, x, y, size, o); boxes.push(textBox(s, x, y, size, o)); };
    /** A line of the wall, in mm of it, no farther than this part goes. */
    const inPart = (s0, z0, s1, z1, o) => { const a = [X(s0), Y(z0)], b = [X(s1), Y(z1)], c = within(a, b, box); if (c) line(on(a, b, c[0]), on(a, b, c[1]), o); };

    chain('h', uniq([T.s0, ...open.flatMap((o) => [o.at, o.at + o.w]).filter((v) => v > T.s0 + E && v < T.s1 - E), T.s1]));
    chain('v', uniq([T.z0, ...open.filter((o) => o.at < T.s1 && o.at + o.w > T.s0).flatMap((o) => [o.sill, o.sill + o.h]).filter((v) => v > T.z0 + E && v < T.z1 - E), T.z1]));
    numbers(); openings(); const cutRects = letters(); bottom();

    // the lines, last
    for (const { z, runs } of lined) if (z > T.z0 + E && z < T.z1 - E) for (const [p, q] of runs) inPart(p, z, q, z, JOINT);
    const sill = (z) => open.some((o) => Math.abs(o.sill - z) < E || Math.abs(o.sill + o.h - z) < E), reach = Math.max(14, w.head + 1);
    for (const c of lay.courses) {
      if (c.z1 < T.z0 + E || c.z0 > T.z1 - E) continue; const P = [...c.pieces].sort((a, b) => a.x0 - b.x0 || a.z0 - b.z0), foot = (z) => (z <= c.z0 + w.joint + E ? c.z0 : z);
      for (const p of P) {
        const nextTo = P.filter((q) => q !== p && q.x0 > p.x1 - E && q.x0 < p.x1 + reach && q.z0 < p.z1 && p.z0 < q.z1);
        for (const q of nextTo) { const x = (p.x1 + q.x0) / 2; inPart(x, foot(Math.max(p.z0, q.z0)), x, Math.min(p.z1, q.z1), JOINT); }
        if (p.z1 < c.z1 - E && !sill(p.z1)) inPart(p.x0, p.z1, p.x1, p.z1, JOINT);
        if (foot(p.z0) !== c.z0 && !sill(p.z0)) inPart(p.x0, p.z0, p.x1, p.z0, JOINT);
      }
    }
    for (const { x0, x1: a, y0, y1: b } of cutRects) for (const [p, q] of kit.hatchLines([[[x0, y0], [a, y0], [a, b], [x0, b]]], b - y0 < 2.5 ? 1 : 1.6)) line(p, q, CUT);
    for (const o of open) {
      const [a, b, c, d] = [o.at, o.at + o.w, o.sill, o.sill + o.h]; inPart(a, d, b, d, OPEN); if (c > E) inPart(a, c, b, c, OPEN); for (const s of [a, b]) inPart(s, c, s, d, OPEN); inPart(a, c, b, d, THIN); inPart(a, d, b, c, THIN);
    }
    const tighter = boxes.map((q) => ({ x0: q.x0 + 0.35, x1: q.x1 - 0.35, y0: q.y0 + 0.35, y1: q.y1 - 0.35 }));   // the edge of an opening goes on past a word that only comes near it
    S.as('masonry', () => { for (const [a, b, o] of drawn) for (const q of beside(a, b, o === OPEN ? tighter : boxes)) S.P(q, o); });
    S.as('masonry', () => {
      const edge = (a, b, real) => { if (real) S.P([a, b], EDGE); else { const d = [Math.sign(b[0] - a[0]) * 4, Math.sign(b[1] - a[1]) * 4]; S.P([[a[0] - d[0], a[1] - d[1]], [b[0] + d[0], b[1] + d[1]]], MATCH); } };
      edge([ox, oy], [x1, oy], T.z0 < E); edge([ox, y1], [x1, y1], T.z1 > high - E); edge([ox, oy], [ox, y1], T.s0 < E); edge([x1, oy], [x1, y1], T.s1 > L - E);
    });
    S.toView(null);
    S.says('mas.view', [page, lay.courses.map((c) => c.pieces.map((p) => [p.x0, p.x1, p.z0, p.z1].map(Math.round))), open.map((o) => [o.kind, o.at, o.sill, o.w, o.h].map((v) => (typeof v === 'number' ? Math.round(v) : v))), Math.round(thick)], from);
    return lost;

    /** A chain with the whole beyond it. A figure with no room between its ticks stands on the other side of the line, moved along it if it must be, past the ends of the lines and a millimetre from the next figure; else it is in the note of what had no room. */
    function chain(way, vals) {
      const h1 = way === 'h', P = h1 ? X : Y, base = h1 ? oy : x1, side = h1 ? -1 : 1, near = base + side * Math.max(4.5, F + 2), far = base + side * 13, ends = [P(vals[0]), P(vals.at(-1))];   // the lines of the whole go past the figures of the parts
      S.track.begin(V, way, base, 'mas' + way + vals.map(Math.round).join(','));
      const put = (a, b, at) => {
        S[h1 ? 'dimH' : 'dimV'](P(a), P(b), at, base, b - a, V); const it = S.items.at(-1), r = () => textBox(it.s, it.x, it.y, it.h, it), long = Math.abs(P(b) - P(a)); if (textWidth(it.s, it.h) + 2 <= long || at === far) { boxes.push(r()); return; }
        const along = h1 ? 'x' : 'y', c = it[along]; it[h1 ? 'y' : 'x'] = at + side * (it.h + 1.9); for (const d of steps(14, 1)) { it[along] = c + d; const q = r(), w1 = { ...q, [along + '0']: q[along + '0'] - 0.4, [along + '1']: q[along + '1'] + 0.4 }; if (free(w1) && !ends.some((v) => v > q[along + '0'] - 0.3 && v < q[along + '1'] + 0.3)) { boxes.push(r()); if (Math.abs(d) > long / 2 + 1) S.P(h1 ? [[c, at], [c + d, at - 1.5]] : [[at, c], [at + 1.5, c + d]], THIN); return; } }
        lost.push(it.s); S.items.pop();
      };
      put(vals[0], vals.at(-1), vals.length > 2 ? far : near); if (vals.length > 2) for (let k = 1; k < vals.length; k++) put(vals[k - 1], vals[k], near); S.track.end();
    }

    /** The numbers of the courses: each, or every fifth and the last where they are close. */
    function numbers() {
      const L2 = lay.courses.filter((c) => c.pieces.length && c.z1 > T.z0 + E && c.z0 < T.z1 - E), each = C / n >= 3.5, last = L2.at(-1);
      for (const c of L2) { if (!each && c !== last && (c.n % 5 || (last.n - c.n) * C / n < 2.6)) continue; say(String(c.n), ox - 1.6, Y((Math.max(c.z0, T.z0) + Math.min(c.z1, T.z1)) / 2) - NUM * 0.36, NUM, { align: 'right' }); }
    }

    function openings() {
      const named = new Set(lay.fill.map((f) => f.over ?? f.under));   // a note speaks of them by their number
      open.forEach((o, k) => {
        const R = { x0: Math.max(ox, X(o.at)), x1: Math.min(x1, X(o.at + o.w)), y0: Math.max(oy, Y(o.sill)), y1: Math.min(y1, Y(o.sill + o.h)) }; if (R.x1 - R.x0 < 0.05 || R.y1 - R.y0 < 0.05) return;   // not in this part
        const B2 = { x0: R.x0 + 0.8, x1: R.x1 - 0.8, y0: R.y0 + 0.8, y1: R.y1 - 0.8 }, bw = B2.x1 - B2.x0, bh = B2.y1 - B2.y0, tiny = bw < 0.5 || bh < 0.5;
        const at = (v) => { const c = Math.floor((v + E) / C), over = v - c * C; return c < 1 ? '' : over < E ? t('mas.dwg.at', { n: c }) : t('mas.dwg.at.over', { d: lenText(over), n: c }); }, height = (key, v) => t('mas.dwg.' + key, { z: lenText(v) }) + (at(v) ? ', ' + at(v) : '');
        const head = height('head', o.sill + o.h), foot = o.sill > E ? height('sill', o.sill) : '', kind = t('rc.draw.' + o.kind), size = lenText(o.w) + ' x ' + lenText(o.h), cutUp = (s) => (s ? wrap(kit, s, bw - 0.9, H) : []), groups = tiny ? [] : [cutUp(head), [...cutUp(named.has(k) ? kind + ' ' + (k + 1) : kind), ...cutUp(size)], cutUp(foot)], rows = groups.flat(), cx = (R.x0 + R.x1) / 2, up = 3;
        if (!tiny && rows.every((s) => textWidth(s, H) + 0.9 <= bw) && rows.length * up + 3 <= bh) {
          groups[0].forEach((s, j) => say(s, cx, B2.y1 - 2.3 - j * up, H, { align: 'center' })); groups[2].forEach((s, j) => say(s, cx, B2.y0 + 0.9 + (groups[2].length - 1 - j) * up, H, { align: 'center' }));
          const top = B2.y1 - groups[0].length * up, low = B2.y0 + groups[2].length * up, mid = (top + low) / 2 + groups[1].length * up / 2; groups[1].forEach((s, j) => say(s, cx, mid - 2.2 - j * up, H, { align: 'center' })); return;
        }
        tags.set(k, t('mas.dwg.opening', { n: k + 1, text: [kind + ' ' + size, foot, head].filter(Boolean).join('; ') })); T.tags.add(k);
        const s = String(k + 1), y = (B2.y0 + B2.y1) / 2 - 0.9, b = textBox(s, cx, y, 2.5, { align: 'center', bold: true }); if (!tiny && holds({ x0: B2.x0 - 0.6, x1: B2.x1 + 0.6, y0: B2.y0 - 0.6, y1: B2.y1 + 0.6 }, b) && free(b)) say(s, cx, y, 2.5, { align: 'center', bold: true }); else if (!near(s, [cx, (B2.y0 + B2.y1) / 2], tiny ? R : B2, 2.5)) lost.push(t('mas.dwg.opening', { n: s, text: size }));
      });
    }
    /** A word beside what it names, with a line to it: the nearest free place in the wall. */
    function near(s, c, R, size) {
      const tw = textWidth(s, size, true), sides2 = [];
      for (const out2 of [1.2, 3.5, 6, 9]) for (const d of steps(6, 2)) sides2.push([R.x1 + out2 + tw / 2, c[1] + d], [R.x0 - out2 - tw / 2, c[1] + d], [c[0] + d, R.y1 + out2 + size / 2], [c[0] + d, R.y0 - out2 - size / 2]);
      for (const p of sides2) { const b = textBox(s, p[0], p[1] - size * 0.36, size, { align: 'center', bold: true }); if (!holds(box, b) || !free(b)) continue; const e = [Math.max(b.x0, Math.min(b.x1, c[0])), Math.max(b.y0, Math.min(b.y1, c[1]))]; if (boxes.some((q) => within(c, e, q)) || leads.some(([q, r]) => crosses(c, e, q, r))) continue; say(s, p[0], p[1] - size * 0.36, size, { align: 'center', bold: true }); S.P([c, e], THIN); leads.push([c, e]); return true; }
      return false;
    }

    /** The cut pieces: their letters, and the length of each size once. → their places on the paper */
    function letters() {
      const R = [], by = new Map(), turned = { align: 'center', rot: Math.PI / 2 }, level = { align: 'center' };
      for (const c of lay.courses) for (const p of c.pieces) if (p.kind === 'cut') { const r = { x0: Math.max(ox, X(p.x0)), x1: Math.min(x1, X(p.x1)), y0: Math.max(oy, Y(p.z0)), y1: Math.min(y1, Y(p.z1)) }; if (r.x1 - r.x0 < 0.05 || r.y1 - r.y0 < 0.05) continue; R.push(r); const q = lettered.get(keyOf(p)); (by.get(q) || by.set(q, []).get(q)).push(r); }
      const into = (s, r) => { const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2; for (const [o, x, y] of [[level, cx, cy - NUM * 0.36], [turned, cx + NUM * 0.36, cy]]) { const b = textBox(s, x, y, NUM, o); if (holds({ x0: r.x0 - 0.3, x1: r.x1 + 0.3, y0: r.y0 - 0.3, y1: r.y1 + 0.3 }, b) && free(b)) { say(s, x, y, NUM, o); return true; } } return false; };
      const rest2 = sum.cuts.filter((q) => {   // first those with room in their own piece, then a place beside for the others
        const L2 = by.get(q); if (!L2) return false; const size = Math.abs(q.h - h) <= 1 ? lenText(q.l) : lenText(q.l) + ' x ' + lenText(q.h), full = L2.findIndex((r) => into(q.letter + '  ' + size, r)); let any = full >= 0;
        L2.forEach((r, k) => { if (k !== full && into(q.letter, r)) any = true; });
        return !any;
      });
      for (const q of rest2) {
        if (!by.get(q).slice(0, 8).some((r) => near(q.letter, [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], r, NUM))) lost.push(q.letter);
      }
      return R;
    }

    /** The plans of courses 1 and 2, one over the other, and where the elevation is seen from. */
    function bottom() {
      plans.forEach((c, k) => {
        const y = A.y0 + PLAN - 4.2 + k * (pw + PLAN), mid = c.z0 + w.joint + Math.min(h, c.z1 - c.z0 - w.joint) / 2; say(t('mas.dwg.course', { n: c.n }), ox, y + pw + 1.2, H);
        S.as('masonry', () => { for (const p of c.pieces) {
          if (p.z0 > mid || p.z1 < mid) continue; const a = Math.max(ox, X(p.x0)), b = Math.min(x1, X(p.x1)); if (b - a < 0.05) continue; S.P([[a, y], [b, y], [b, y + pw], [a, y + pw]], { w: 0.25, closed: true });
          if (p.kind === 'cut') for (const q of kit.hatchLines([[[a, y], [b, y], [b, y + pw], [a, y + pw]]], pw < 2.5 ? 1 : 1.6)) S.P(q, CUT);
        } });
      });
      const x = ox - 4.5, y = A.y0 + 0.6; S.P([[x, y], [x, y + 5]], THIN); S.P([[x, y + 5], [x - 0.8, y + 3], [x + 0.8, y + 3]], { w: 0.1, closed: true, fill: true }); say(t('mas.dwg.seen'), ox, A.y0 + 0.7, NUM);
      if (tiles.length > 1) { const next = tiles.findIndex((q) => q.a === T.a + 1 && q.b === T.b), over = tiles.findIndex((q) => q.a === T.a && q.b === T.b + 1), s = [next >= 0 ? t('mas.dwg.match.right', { no: numbered(next) }) : '', over >= 0 ? t('mas.dwg.match.up', { no: numbered(over) }) : ''].filter(Boolean).join('. '); if (s) say(s, Math.max(x1, ox + textWidth(t('mas.dwg.seen'), NUM) + 4 + textWidth(s, NUM)), A.y0 + 0.7, NUM, { align: 'right' }); }
    }
  }
}
