/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-shell.js — the sheet of a tank's shell unrolled, TK-n.2: laid flat as seen from OUTSIDE, with a scale of degrees, the courses, every seam, the mark of every plate, the top angle and the rings;
 * how far each seam is from 0° along the outside face of its own course; and the joints cut through (gen-tank-sheet-joints.js). No DOM. Geometry: tank-unroll.js.
 *   shellSheets(kit, ctx, g, i) → [the sheet], or two of them on a small paper: the joints go on the second        kit, ctx as gen-sheet.js genSheet
 * It shows what the form says; how many pieces were changed by hand is told.
 */
import { t } from './i18n.js';
import { lenText, sizeText, plateText, dimStyle } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { splitAt } from './tank-unroll.js';
import { openFlat, openRows, openBolts, openUnread } from './gen-tank-sheet-open.js';
import { shellJoints, CELL } from './gen-tank-sheet-joints.js';
import { LINE, THIN, AXIS, chain, has, tankPart, nearest, rows, lines, letter, spread, endsOf, courseGroups, idOf, markOf, changed, deg, r1 } from './gen-tank-sheet-kit.js';

const W = (k, o) => t('sheet.gen.tank.' + k, o), HEAD = 45, LOW = 60;   // paper kept at the top, and at the foot for the title block and the revisions
/** Where the standards speak of these joints: the clauses that were read, and the figure when there is one. */
const BY = { 'api650-13': 'api13', 'api650-10': 'api', 'awwa-d100-21': 'awwa' };

export function shellSheets(kit, ctx, g, i) {
  const part = tankPart(ctx.state, g); if (!part) return []; const { SHEET, ratio } = kit, { r, U } = part, rec = g.rec, w = SHEET.w, h = SHEET.h, no = 'TK-' + g.id.slice(1), title = W('shell', { id: no }), marks = markOf(ctx, g), ids = idOf(ctx, g);
  const joints = shellJoints(part, rec, ctx, g), markIn = (c) => [...new Set(c.plates.map((p) => marks(p.key)).filter(Boolean))].join(', ') || '-', groups = courseGroups(U, markIn), small = w < 340 || h < 260;
  const page = (sub) => { const S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(title, 22, h - 18, 4.2, { bold: true }); S.T(sub, 22, h - 25, 2.8, { bold: true }); return S; };
  const zs = [0, ...U.courses.map((c) => c.z1)]; const table = 14 + groups.length * 4, cells = small ? 0 : Math.ceil(joints.length / 2) * CELL[1], most = h - HEAD - LOW - 22 - Math.max(table, cells), x0 = 40, tall = Math.max(U.high, U.top?.z || 0), last = U.courses.at(-1);
  // the middle of a course, or the nearest height to it that no angle crosses, over the foot of the shell and in mm of the paper; null: there is none (`by`: half the height of what is written there)
  const angles = [...U.rings, ...(U.top ? [U.top] : [])], clearAt = (c, by, n) => { const m = (c.z0 + c.z1) / 2 / n, lo = c.z0 / n + by + 0.4, hi = c.z1 / n - by - 0.4, free = (y) => angles.every((q) => y + by < q.low / n - 0.3 || y - by > q.z / n + 0.3); for (let d = 0; d <= hi - lo; d += 0.4) for (const y of [m + d, m - d]) if (y >= lo && y <= hi && free(y)) return y; return null; };
  const partsOf = (p) => { const parts = splitAt(p.from, p.to); return { parts, big: parts.reduce((q, s) => (s[1] - s[0] > q[1] - q[0] ? s : q)) }; }, fitsIn = (c, p, n) => { const { big } = partsOf(p); return clearAt(c, 1.4, n) !== null && (big[1] - big[0]) / 360 * U.round / n > textWidth(marks(p.key), 2.2, true) + 1; };
  // a tall tank stands at the left with its joints beside it, in as many columns as were counted, when it gets a larger scale there. A mark that does not fit on its plate is told at the right, which takes room of its own
  const cols = Math.ceil(joints.length / 2), wordOf = (c, tag) => rowWord(c) + (tag ? '   ' + markIn(c) : ''), place = (tag) => {
    const right = 10 + Math.max(...U.courses.map((c) => textWidth(wordOf(c, tag) + '  h=' + lenText(c.h), 2.2))) + (angles.length ? 8 + textWidth(ringWord(U.rings.at(-1) || U.top), 2) : 0), wide = w - x0 - right - 12, flat1 = Math.max(nearest(U.round, wide), nearest(U.high, Math.max(30, most)));
    const room = wide - 8 - Math.max(cols * CELL[0], 118), slim = Math.max(nearest(U.round, Math.max(1, room)), nearest(U.high, h - HEAD - LOW - 26)), beside = !small && slim < flat1 && U.round / slim > 30, n = sheetScale('views', beside ? slim : flat1); return { tag, right, beside, n, lacks: U.courses.some((c) => c.plates.some((p) => marks(p.key) && !fitsIn(c, p, n))) };
  };
  let L = place(false); if (L.lacks) L = place(true); const { tag, right, beside, n } = L, each1 = zs.length < 3 || chain(zs, (v) => v / n), rowOf = (c) => wordOf(c, tag) + (each1 ? '' : '  h=' + lenText(c.h));
  const S = page(W('unrolled', { s: ratio(n) })), top = h - HEAD - 6, y0 = top - tall / n, X = (a) => x0 + a / 360 * U.round / n, Y = (z) => y0 + z / n, end = X(360);

  // ---- the plates ----
  S.toView('unrolled', n); const at0 = (c) => c.seams[0].a < 1e-6;
  for (const c of U.courses) for (const p of c.plates) {
    const { parts, big } = partsOf(p), id = ids(p.key), m = marks(p.key);
    for (const [a, b] of parts) { const l = Y(c.z0), u = Y(c.z1); S.P([[X(a), l], [X(b), l]], LINE); S.P([[X(a), u], [X(b), u]], LINE); if (id) S.region('part:' + id, [[X(a), l], [X(b), u]]); }
    if (m && fitsIn(c, p, n)) S.T(m, (X(big[0]) + X(big[1])) / 2, y0 + clearAt(c, 1.4, n) - 0.8, 2.2, { align: 'center', bold: true });
  }
  for (const c of U.courses) { for (const s of c.seams) for (const a of at0(c) && s.a < 1e-6 ? [0, 360] : [s.a]) S.P([[X(a), Y(c.z0)], [X(a), Y(c.z1)]], LINE); if (!at0(c)) for (const a of [0, 360]) S.P([[X(a), Y(c.z0)], [X(a), Y(c.z1)]], AXIS); }
  for (const q of angles) { for (const z of [q.z, q.low]) S.P([[x0, Y(z)], [end, Y(z)]], THIN); for (const a of q.joints) S.P([[X(a), Y(q.low)], [X(a), Y(q.z)]], LINE); }

  if (r.stats.open) openFlat(S, r.stats, { X, Y, n, round: U.round, x0, end });

  // ---- degrees: a scale under it, and the seams of the course they stand beside: the first one under the shell, the top one over it ----
  const flat = U.round / U.n / n > 15, seams = (c, y, up) => { for (const s of c.seams) { const x = X(s.a), l = [deg(r1(s.a * 100) / 100), lenText(Math.round(s.arc))]; S.P([[x, y], [x, y + up * 2]], THIN); if (flat) l.forEach((v, k) => S.T(v, x, y + (up > 0 ? 3 + (1 - k) * 2.9 : -4.6 - k * 2.9), 2, { align: 'center' })); else S.T(l.join('  '), x + 0.7, up > 0 ? y + 2.8 : y - 2.8 - textWidth(l.join('  '), 2), 2, { rot: Math.PI / 2 }); } };
  const foot = flat ? 9 : 5 + Math.max(...U.courses[0].seams.map((s) => textWidth(deg(s.a) + '  ' + lenText(Math.round(s.arc)), 2))); seams(U.courses[0], y0, -1); if (last !== U.courses[0]) seams(last, Y(tall), 1);
  const over1 = textWidth(lenText(U.high), dimStyle().h);   // the height of a low shell is written over its end, and the word goes over that
  if (last !== U.courses[0]) for (const [c, y] of [[U.courses[0], y0 - 6.8], [last, Y(tall) + 4 + (U.high / n < over1 + 1 ? over1 + 2 : 0)]]) S.T(W('seams', { n: c.n }), x0 - 7, y, 2, { align: 'right', bold: true });
  const ys = y0 - foot - 3; S.P([[x0, ys], [end, ys]], THIN); const each = 10 * U.round / 360 / n > 2 ? 10 : 30; for (let a = 0; a <= 360; a += each) { const big = a % 30 === 0; S.P([[X(a), ys], [X(a), ys - (big ? 2 : 1)]], THIN); if (big && (30 * U.round / 360 / n > 8 || (a % 90 === 0 && U.round / 4 / n > 8) || a % 360 === 0)) S.T(a + '°', X(a), ys - 4.6, 2.1, { align: 'center', bold: a % 90 === 0 }); }

  // ---- heights on the left, courses and angles on the right ----
  if (zs.length > 2 && each1) S.chainV(zs, Y, x0 - 8, x0 - 1.5, -6, 'unrolled'); else S.dimV(Y(0), Y(U.high), x0 - 8, x0 - 1.5, U.high, 'unrolled', 1);
  const want = U.courses.map((c) => y0 + (clearAt(c, 1.5, n) ?? (c.z0 + c.z1) / 2 / n) - 0.8), at = spread(want, 3, ys - 4), moved = at.some((y, k) => Math.abs(y - want[k]) > 0.3);
  U.courses.forEach((c, k) => { if (moved) S.P([[end + 1, want[k] + 0.8], [end + 4, at[k] + 0.8]], { w: 0.13 }); S.T(rowOf(c), end + (moved ? 5 : 4), at[k], 2.2); });
  const wx = end + 10 + Math.max(...U.courses.map((c) => textWidth(rowOf(c), 2.2))), tight = moved || U.courses.some((c) => clearAt(c, 1.5, n) === null), ay = spread(angles.map((q) => Y(q.z)), 3.2, ys - 4); for (const [k0, q] of angles.entries()) { const y = ay[k0]; S.P([[tight ? wx - 4 : end + 1, Y(q.z)], [wx - 3, Y(q.z)], [wx - 1, y]].filter((p, k, l) => !k || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) > 0.01), { w: 0.13 }); if (tight) S.P([[end + 1, Y(q.z)], [end + 3, Y(q.z)]], { w: 0.13 }); S.T(ringWord(q), wx, y - 0.7, 2); }
  const all = { x0: -1e6, x1: 1e6, y0: -1e6, y1: 1e6 }, off1 = [{ ...all, y1: ys - 0.5 }, { ...all, y0: h - 27 }, ...(beside ? [{ ...all, x0: end + right + 2 }] : [])];   // without an end: past the edge of the paper there is no room either
  joints.forEach((j, k) => letter(S, 'ABCD'[k], [X(((j.at.a % 360) + 360) % 360), Y(j.at.z)], { from: j.id === 'V' ? -0.6 : j.id === 'T' ? 1.2 : 0.5, keep: [{ ...all, x1: x0 - 1 }, { ...all, x0: end }, ...off1], far: [{ ...all, x1: 14 }, { ...all, x0: w - 14 }, ...off1] })); S.toView(null);

  // ---- where the seams are, course by course; then the joints and the notes ----
  const from = S.items.length, jx = beside ? end + right + 4 : 22, jy = beside ? h - 32 : ys - 13, across1 = beside ? cols : 2, rowsJ = Math.ceil(joints.length / across1), low = beside ? jy - rowsJ * CELL[1] - 2 : ys - 13, tx = beside ? jx : small ? 22 : 22 + 2 * CELL[0] + 6, heads = ['courses', 'mark', 'height', 'plate', 'steel', 'qty', 'cut', 'round', 'first', 'firstarc', 'pitch'].map((k) => W('col.' + k));
  const list = groups.map(({ list: l, c }) => [short(l), markIn(c), lenText(c.h), sizeText(c.t), c.mat, String(U.n * l.length), `${lenText(r1(c.w))} x ${lenText(r1(c.L))}`, lenText(r1(c.out)), deg(c.seams[0].a), lenText(r1(c.first)), lenText(r1(c.pitch))]), space = w - 14 - tx, ends = endsOf(heads, list, { h: 2, air: 2 }), over = ends.at(-1) > space, H = over ? 2 * space / ends.at(-1) : 2;
  const fits = Math.max(1, Math.floor((low - 14 - LOW) / 4)), shown = list.slice(0, fits); S.T(W('where'), tx, low, 2.6, { bold: true }); let y = rows(S, tx, low - 5, heads, shown, over ? endsOf(heads, list, { h: H, air: 2 * space / ends.at(-1) }) : ends, H);
  if (shown.length < list.length) { S.T(W('more', { n: list.length - shown.length }), tx, y, 2); y -= 4; }
  // the openings: under it when there is room for them and the notes, else on a sheet of their own number
  const O = r.stats.open?.length ? openRows(r.stats, marks) : null, sayO = O ? [W('open.note'), ...openBolts(r.stats), ...openUnread(r.stats)] : [], putO = (Q, x, y1, room, name = true) => { const e = endsOf(O.heads, O.rows, { h: 2, air: 2 }), k = Math.min(1, room / e.at(-1)); if (name) Q.T(W('open.title'), x, y1, 2.6, { bold: true }); return rows(Q, x, y1 - (name ? 5 : 0), O.heads, O.rows, k < 1 ? endsOf(O.heads, O.rows, { h: 2 * k, air: 2 * k }) : e, 2 * k) - 2; };
  const under1 = !!O && y - 14 - O.rows.length * 4 > LOW + 26, idO = no + '.2-' + (small ? 3 : 2); if (under1) y = putO(S, tx, y - 4, space); else if (O) { S.T(W('open.else', { id: idO }), tx, y - 2, 2, { bold: true }); y -= 5; }
  const off = r.stats.stag, need = 5 * Math.max(...U.courses.map((c) => c.t)), by = BY[rec.code], api = by === 'api' || by === 'api13', near2 = r.problems.find((p) => p.code === 'tank-stag'), hand = changed(ctx.state, g);
  const say = [...sayO, W('note.side'), W('note.arc'), ...(last !== U.courses[0] ? [W('note.seams', { n: last.n })] : []), ...(tag ? [W('note.marks')] : []), ...(U.n > 1 ? [W('note.pitch')] : []), ...(off !== null ? [W('note.stag', { d: lenText(Math.floor(off + 0.05)) }) + (near2 ? ' ' + W('note.stag.short', { d: lenText(r1(near2.fills.min)), clause: near2.fills.clause + ' b' }) : api ? ' ' + W('note.stag.api', { d: lenText(r1(need)), clause: by === 'api' ? '3.1.5.2 b' : '5.1.5.2 b' }) : '')] : []), W('note.prep'), ...(by ? [W('note.shell.' + by) + (api && rec.hj.bev && last !== U.courses[0] ? ' ' + W('note.level-v', { fig: by === 'api' ? '3-2' : '5.2' }) : '')] : []), ...(ctx.state.gens && hand ? [W('note.hand', { n: hand })] : []), W('note.cut')];
  const others = small ? [] : joints; others.forEach((j, k) => j.draw(S, 'ABCD'[k], [jx + (k % across1) * CELL[0], jy - Math.floor(k / across1) * CELL[1]], ratio));
  const under = y - 3, told = notes(S, say, small ? { x: 22, y: under, w: w - 36, floor: LOW + 2 } : null);
  S.says('notes', [list, say], from);
  /** The notes: under the table, and what has no room there at the foot on the left, where neither the title block nor the revisions come. On a small paper the reader is sent to the second sheet for the rest. */
  function notes(Q, texts, box) {
    const A = box || { x: tx, y: under, w: space, floor: LOW + 2 }; Q.T(t('sheet.notes'), A.x, A.y, 2.6, { bold: true }); const { left, y: ends1 } = lines(Q, A.x, A.y - 4.4, A.w, texts, { floor: A.floor }), py = Math.min(LOW - 5, ends1); if (box) { const rest = left ? lines(Q, 22, py - 4.4, Math.max(60, w - 200), texts.slice(-left), { floor: 14 }).left : 0; Q.T(W(rest ? 'next-notes' : 'next', { id: no + '.2-2', list: joints.map((j, k) => 'ABCD'[k]).join(', ') }), 22, py, 2, { bold: true }); return rest; } if (!left) return 0;
    return lines(Q, 22, Math.min(LOW - 6, (beside ? ys : jy - rowsJ * CELL[1]) - 6), w - 22 - 290 > 60 ? w - 22 - 290 : 112, texts.slice(-left), { floor: 14 }).left;
  }
  const sheet = (Q, k, scale) => ({ id: has(g, 'shell') + (k ? ':' + (k + 1) : ''), kind: 'gen', title, subtitle: W('sub.shell'), number: no + '.2' + (k ? '-' + (k + 1) : ''), scale, S: Q, sortKey: i });
  const more = O && !under1 ? (() => { const Q = page(W('open.title')), y1 = putO(Q, 22, h - 34, w - 36, false); lines(Q, 22, y1 - 2, Math.min(w - 36, 260), sayO, { floor: LOW }); return [{ ...sheet(Q, small ? 2 : 1, W('as-shown')), subtitle: W('open.title') }]; })() : [];
  if (!small) return [sheet(S, 0, ratio(n)), ...more];
  const S2 = page(W('joints')), across = Math.max(1, Math.floor((w - 30) / CELL[0])); joints.forEach((j, k) => j.draw(S2, 'ABCD'[k], [22 + (k % across) * CELL[0], h - 36 - Math.floor(k / across) * CELL[1]], ratio)); const f2 = S2.items.length; if (told) lines(S2, 22, LOW - 6, Math.max(60, w - 200), say.slice(-told), { floor: 14 }); S2.says('notes', say, f2);
  return [sheet(S, 0, ratio(n)), sheet(S2, 1, W('as-shown')), ...more];
}
const rowWord = (c) => `${c.n}   ${plateText('PL' + sizeText(c.t))}  ${c.mat}`, ringWord = (q) => `${q.name}  ${lenText(r1(q.z))}`;
/** [1, 3, 5] → '1, 3, 5'; many of them → '1, 3 ... 19' */
const short = (l) => (l.length > 5 ? `${l[0]}, ${l[1]} ... ${l.at(-1)}` : l.join(', '));
