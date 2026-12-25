/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-shell.js — the sheet of a tank's shell unrolled, TK-n.2: laid flat as seen from OUTSIDE, with a scale of degrees, the courses, every seam, the mark of every plate, the top angle and the rings;
 * how far each seam is from 0° along the outside face of its own course; and the joints cut through (gen-tank-sheet-joints.js). No DOM. Geometry: tank-unroll.js.
 *   shellSheets(kit, ctx, g, i) → [the sheet], or two of them on a small paper: the joints go on the second        kit, ctx as gen-sheet.js genSheet
 * It shows what the form says; how many pieces were changed by hand is told.
 */
import { t } from './i18n.js';
import { lenText, sizeText, plateText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { splitAt } from './tank-unroll.js';
import { shellJoints, CELL } from './gen-tank-sheet-joints.js';
import { LINE, THIN, AXIS, chain, has, tankPart, nearest, rows, lines, letter, endsOf, courseGroups, idOf, markOf, changed, deg, r1 } from './gen-tank-sheet-kit.js';

const W = (k, o) => t('sheet.gen.tank.' + k, o), HEAD = 45, LOW = 60;   // paper kept at the top, and at the foot for the title block and the revisions
/** Where the standards speak of these joints: the clauses that were read, and the figure when there is one. */
const BY = { 'api650-13': 'api13', 'api650-10': 'api', 'awwa-d100-21': 'awwa' };

export function shellSheets(kit, ctx, g, i) {
  const part = tankPart(ctx.state, g); if (!part) return []; const { SHEET, ratio } = kit, { r, U } = part, rec = g.rec, w = SHEET.w, h = SHEET.h, no = 'TK-' + g.id.slice(1), title = W('shell', { id: no }), marks = markOf(ctx, g), ids = idOf(ctx, g);
  const joints = shellJoints(part, rec, ctx, g), markIn = (c) => [...new Set(c.plates.map((p) => marks(p.key)).filter(Boolean))].join(', ') || '-', groups = courseGroups(U, markIn), small = w < 340 || h < 260;
  const page = (sub) => { const S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(title, 22, h - 18, 4.2, { bold: true }); S.T(sub, 22, h - 25, 2.8, { bold: true }); return S; };
  const right = 9 + Math.max(...U.courses.map((c) => textWidth(rowWord(c) + '  h=' + lenText(c.h), 2.2))) + (U.rings.length || U.top ? 8 + textWidth(ringWord(U.rings.at(-1) || U.top), 2) : 0), x0 = 40, wide = w - x0 - right - 12;
  const zs = [0, ...U.courses.map((c) => c.z1)]; const table = 14 + groups.length * 4, cells = small ? 0 : Math.ceil(joints.length / 2) * CELL[1], most = h - HEAD - LOW - 22 - Math.max(table, cells), flat1 = Math.max(nearest(U.round, wide), nearest(U.high, Math.max(30, most)));
  // a tall tank stands at the left with its joints beside it, when it gets a larger scale there
  const cols = Math.ceil(joints.length / 2), room = wide - 8 - Math.max(cols * CELL[0], 118), slim = Math.max(nearest(U.round, Math.max(1, room)), nearest(U.high, h - HEAD - LOW - 26)), beside = !small && slim < flat1 && U.round / slim > 30, n = sheetScale('views', beside ? slim : flat1), each1 = zs.length < 3 || chain(zs, (v) => v / n), rowOf = (c) => rowWord(c) + (each1 ? '' : '  h=' + lenText(c.h));
  const S = page(W('unrolled', { s: ratio(n) })), top = h - HEAD - 6, y0 = top - (Math.max(U.high, U.top?.z || 0)) / n, X = (a) => x0 + a / 360 * U.round / n, Y = (z) => y0 + z / n, end = X(360);

  // ---- the plates ----
  // the middle of a course, or the nearest height to it that no angle crosses; null: there is none (`by`: half the height of what is written there)
  const angles = [...U.rings, ...(U.top ? [U.top] : [])], clearOf = (c, by) => { const m = (Y(c.z0) + Y(c.z1)) / 2, lo = Y(c.z0) + by + 0.4, hi = Y(c.z1) - by - 0.4, free = (y) => angles.every((q) => y + by < Y(q.low) - 0.3 || y - by > Y(q.z) + 0.3); for (let d = 0; d <= hi - lo; d += 0.4) for (const y of [m + d, m - d]) if (y >= lo && y <= hi && free(y)) return y; return null; };
  S.toView('unrolled', n); const at0 = (c) => c.seams[0].a < 1e-6;
  for (const c of U.courses) for (const p of c.plates) {
    const parts = splitAt(p.from, p.to), id = ids(p.key), m = marks(p.key), big = parts.reduce((q, s) => (s[1] - s[0] > q[1] - q[0] ? s : q));
    for (const [a, b] of parts) { const l = Y(c.z0), u = Y(c.z1); S.P([[X(a), l], [X(b), l]], LINE); S.P([[X(a), u], [X(b), u]], LINE); if (id) S.region('part:' + id, [[X(a), l], [X(b), u]]); }
    const cut = textWidth(m, 2.2, true); const my = clearOf(c, 1.4); if (m && my !== null && X(big[1]) - X(big[0]) > cut + 1) S.T(m, (X(big[0]) + X(big[1])) / 2, my - 0.8, 2.2, { align: 'center', bold: true });
  }
  for (const c of U.courses) { for (const s of c.seams) for (const a of at0(c) && s.a < 1e-6 ? [0, 360] : [s.a]) S.P([[X(a), Y(c.z0)], [X(a), Y(c.z1)]], LINE); if (!at0(c)) for (const a of [0, 360]) S.P([[X(a), Y(c.z0)], [X(a), Y(c.z1)]], AXIS); }
  for (const q of angles) { for (const z of [q.z, q.low]) S.P([[x0, Y(z)], [end, Y(z)]], THIN); for (const a of q.joints) S.P([[X(a), Y(q.low)], [X(a), Y(q.z)]], LINE); }

  // ---- degrees: a scale under it, and the seams of the first two courses beside it ----
  const flat = U.round / U.n / n > 15, seams = (c, y, up) => { for (const s of c.seams) { const x = X(s.a), l = [deg(r1(s.a * 100) / 100), lenText(Math.round(s.arc))]; S.P([[x, y], [x, y + up * 2]], THIN); if (flat) l.forEach((v, k) => S.T(v, x, y + (up > 0 ? 3 + (1 - k) * 2.9 : -4.6 - k * 2.9), 2, { align: 'center' })); else S.T(l.join('  '), x + 0.7, up > 0 ? y + 2.8 : y - 2.8 - textWidth(l.join('  '), 2), 2, { rot: Math.PI / 2 }); } };
  const foot = flat ? 9 : 5 + Math.max(...U.courses[0].seams.map((s) => textWidth(deg(s.a) + '  ' + lenText(Math.round(s.arc)), 2))); seams(U.courses[0], y0, -1); if (U.courses[1]) seams(U.courses[1], Y(Math.max(U.high, U.top?.z || 0)), 1);
  const ys = y0 - foot - 3; S.P([[x0, ys], [end, ys]], THIN); const each = 10 * U.round / 360 / n > 2 ? 10 : 30; for (let a = 0; a <= 360; a += each) { const big = a % 30 === 0; S.P([[X(a), ys], [X(a), ys - (big ? 2 : 1)]], THIN); if (big && (30 * U.round / 360 / n > 8 || a % 90 === 0)) S.T(a + '°', X(a), ys - 4.6, 2.1, { align: 'center', bold: a % 90 === 0 }); }

  // ---- heights on the left, courses and angles on the right ----
  if (zs.length > 2 && each1) S.chainV(zs, Y, x0 - 8, x0 - 1.5, -6, 'unrolled'); else S.dimV(Y(0), Y(U.high), x0 - 8, x0 - 1.5, U.high, 'unrolled');
  let last = -Infinity; for (const c of U.courses) { const y = (clearOf(c, 1.5) ?? (Y(c.z0) + Y(c.z1)) / 2) - 0.8; if (y - last < 3) continue; last = y; S.T(rowOf(c), end + 4, y, 2.2); }
  const wx = end + 9 + Math.max(...U.courses.map((c) => textWidth(rowOf(c), 2.2))), tight = U.courses.some((c) => clearOf(c, 1.5) === null); last = -Infinity; for (const q of angles) { const y = Math.max(Y(q.z), last + 3.2); last = y; S.P([[tight ? wx - 4 : end + 1, Y(q.z)], [wx - 3, Y(q.z)], [wx - 1, y]].filter((p, k, l) => !k || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) > 0.01), { w: 0.13 }); if (tight) S.P([[end + 1, Y(q.z)], [end + 3, Y(q.z)]], { w: 0.13 }); S.T(ringWord(q), wx, y - 0.7, 2); }
  const off1 = [{ x0: 0, x1: w, y0: -99, y1: ys - 0.5 }, { x0: 0, x1: w, y0: h - 27, y1: h }, ...(beside ? [{ x0: end + right + 2, x1: w, y0: 0, y1: h }] : [])];
  joints.forEach((j, k) => letter(S, 'ABCD'[k], [X(((j.at.a % 360) + 360) % 360), Y(j.at.z)], { from: j.id === 'V' ? -0.6 : j.id === 'T' ? 1.2 : 0.5, keep: [{ x0: 0, x1: x0 - 1, y0: 0, y1: h }, { x0: end, x1: w, y0: 0, y1: h }, ...off1], far: [{ x0: 0, x1: 14, y0: 0, y1: h }, { x0: w - 14, x1: w, y0: 0, y1: h }, ...off1] })); S.toView(null);

  // ---- where the seams are, course by course; then the joints and the notes ----
  const from = S.items.length, jx = beside ? end + right + 4 : 22, jy = beside ? h - 32 : ys - 13, rowsJ = Math.ceil(joints.length / 2), low = beside ? jy - rowsJ * CELL[1] - 2 : ys - 13, tx = beside ? jx : small ? 22 : 22 + 2 * CELL[0] + 6, heads = ['courses', 'mark', 'height', 'plate', 'steel', 'qty', 'cut', 'round', 'first', 'firstarc', 'pitch'].map((k) => W('col.' + k));
  const list = groups.map(({ list: l, c }) => [short(l), markIn(c), lenText(c.h), sizeText(c.t), c.mat, String(U.n * l.length), `${lenText(r1(c.w))} x ${lenText(r1(c.L))}`, lenText(r1(c.out)), deg(c.seams[0].a), lenText(r1(c.first)), lenText(r1(c.pitch))]), space = w - 14 - tx, ends = endsOf(heads, list, { h: 2, air: 2 }), over = ends.at(-1) > space, H = over ? 2 * space / ends.at(-1) : 2;
  const fits = Math.max(1, Math.floor((low - 14 - LOW) / 4)), shown = list.slice(0, fits); S.T(W('where'), tx, low, 2.6, { bold: true }); let y = rows(S, tx, low - 5, heads, shown, over ? endsOf(heads, list, { h: H, air: 2 * space / ends.at(-1) }) : ends, H);
  if (shown.length < list.length) { S.T(W('more', { n: list.length - shown.length }), tx, y, 2); y -= 4; }
  const off = r.stats.stag, need = 5 * Math.max(...U.courses.map((c) => c.t)), by = BY[rec.code], api = by === 'api' || by === 'api13', hand = changed(ctx.state, g);
  const say = [W('note.side'), W('note.arc'), ...(U.n > 1 ? [W('note.pitch')] : []), ...(off !== null ? [W('note.stag', { d: lenText(Math.floor(off + 0.05)) }) + (api ? ' ' + W('note.stag.api', { d: lenText(r1(need)), clause: by === 'api' ? '3.1.5.2 b' : '5.1.5.2 b' }) : '')] : []), W('note.prep'), ...(by ? [W('note.shell.' + by)] : []), ...(ctx.state.gens && hand ? [W('note.hand', { n: hand })] : []), W('note.cut')];
  const others = small ? [] : joints; others.forEach((j, k) => j.draw(S, 'ABCD'[k], [jx + (k % 2) * CELL[0], jy - (k >> 1) * CELL[1]], ratio));
  const under = y - 3, told = notes(S, say, small ? { x: 22, y: under, w: w - 36, floor: LOW + 2 } : null);
  S.says('notes', [list, say], from);
  /** The notes: under the table, and what has no room there at the foot on the left, where neither the title block nor the revisions come. */
  function notes(Q, texts, box) {
    const A = box || { x: tx, y: under, w: space, floor: LOW + 2 }; Q.T(t('sheet.notes'), A.x, A.y, 2.6, { bold: true }); const { left } = lines(Q, A.x, A.y - 4.4, A.w, texts, { floor: A.floor }); if (!left || box) return left;
    return lines(Q, 22, Math.min(LOW - 6, (beside ? ys : jy - rowsJ * CELL[1]) - 6), w - 22 - 290 > 60 ? w - 22 - 290 : 112, texts.slice(-left), { floor: 14 }).left;
  }
  const sheet = (Q, k, scale) => ({ id: has(g, 'shell') + (k ? ':2' : ''), kind: 'gen', title, subtitle: W('sub.shell'), number: no + '.2' + (k ? '-2' : ''), scale, S: Q, sortKey: i });
  if (!small) return [sheet(S, 0, ratio(n))];
  const S2 = page(W('joints')), across = Math.max(1, Math.floor((w - 30) / CELL[0])); joints.forEach((j, k) => j.draw(S2, 'ABCD'[k], [22 + (k % across) * CELL[0], h - 36 - Math.floor(k / across) * CELL[1]], ratio)); const f2 = S2.items.length; if (told) lines(S2, 22, LOW - 6, Math.max(60, w - 200), say.slice(-told), { floor: 14 }); S2.says('notes', say, f2);
  return [sheet(S, 0, ratio(n)), sheet(S2, 1, W('as-shown'))];
}
const rowWord = (c) => `${c.n}   ${plateText('PL' + sizeText(c.t))}  ${c.mat}`, ringWord = (q) => `${q.name}  ${lenText(r1(q.z))}`;
/** [1, 3, 5] → '1, 3, 5'; many of them → '1, 3 ... 19' */
const short = (l) => (l.length > 5 ? `${l[0]}, ${l[1]} ... ${l.at(-1)}` : l.join(', '));
