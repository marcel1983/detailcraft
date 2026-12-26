/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-anchor.js — the anchor plan of a tank, TK-n.6: from above, every rod with its angle, the circle of the rods and the distance from one to the next; one chair cut through and seen from outside, with its
 * measures and the symbols of its welds; the rods, the pieces of the chairs, and in words how they are set and what the engineer has to give. No DOM.
 *   chairSheet(kit, ctx, g, i) → the sheet, or null for a tank without chairs      kit, ctx: as gen-sheet.js genSheet          chairSheetId(g) → 'gen:z1:anchor' or ''
 * It shows what the form says; a chair changed by hand is on its own sheet as it is.
 */
import { t } from './i18n.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { hardware } from './bolt-size.js';
import { textWidth } from './pdf.js';
import { drawWeld, weldFrom } from './weld-symbol.js';
import { rodName, chairLines, chairFail } from './tank/anchor-words.js';
import { LINE, THIN, HID, AXIS, tankPart, nearest, rows, lines, endsOf, idOf, markOf, weldIn, changed, r1 } from './gen-tank-sheet-kit.js';

const D2R = Math.PI / 180, W = (k, o) => t('sheet.gen.tank.anchor.' + k, o), round = (v) => String(Math.round(v * 100) / 100);
export const chairSheetId = (g) => (g?.kind === 'tank' && g.rec.chairs ? `gen:${g.id}:anchor` : '');

export function chairSheet(kit, ctx, g, i) {
  if (!chairSheetId(g)) return null; const part = tankPart(ctx.state, g), st = part?.r.stats, c = st?.chairs; if (!c) return null;
  const { SHEET, ratio } = kit, rec = g.rec, C = rec.chairs, s = c.size, w = SHEET.w, h = SHEET.h, title = W('title', { id: 'TK-' + g.id.slice(1) }), S = kit.sheetBuilder(), ids = idOf(ctx, g), mark = markOf(ctx, g), weld = weldIn(ctx, g), n = c.n, step = 360 / n;
  kit.frameOfSheet(S); S.T(title + (rec.name ? ' (' + rec.name + ')' : ''), 22, h - 18, 4.2, { bold: true });

  // ---- from above: 0° on the right, as on the other sheets ----
  const t1 = part.U.courses[0].t, Ro = st.D / 2 + t1 / 2, Rb = c.bolt / 2, far = Ro + s.b, half = w * 0.5 - 40, room = Math.min(half - 26, h - 34 - 62 - 26), k = sheetScale('views', nearest(2 * far, room)), cx = 24 + half / 2, cy = h - 44 - far / k, at = (R, a) => [cx + R / k * Math.cos(a * D2R), cy + R / k * Math.sin(a * D2R)];
  S.T(W('plan', { s: ratio(k) }), 22, h - 25, 2.8, { bold: true }); S.toView('plan', k);
  S.C([cx, cy], Ro / k, LINE); S.C([cx, cy], (Ro - t1) / k, THIN); S.C([cx, cy], (st.across.Ro ?? st.across.R) / k, THIN); S.C([cx, cy], Rb / k, AXIS);
  for (const a of [0, 90, 180, 270]) S.P([at(far + 5 * k, a), at(Ro * 0.62, a)], AXIS); S.P([[cx - 3, cy], [cx + 3, cy]], THIN); S.P([[cx, cy - 3], [cx, cy + 3]], THIN);
  for (const q of part.U.courses[0].seams) S.P([at(Ro - 3.2 * k, q.a), at(Ro, q.a)], { w: 0.5 });
  // every rod with its angle; when they stand close, one yes and some no, and the words say the step
  const gap = step * D2R * (far + 7 * k) / k, every = Math.max(1, Math.ceil(8.6 / gap)), box = [-s.a / 2, s.a / 2];
  for (let j = 0; j < n; j++) {
    const a = c.at + j * step, u = [Math.cos(a * D2R), Math.sin(a * D2R)], P = (x, y) => [cx + (x * u[0] - y * u[1]) / k, cy + (x * u[1] + y * u[0]) / k], x0 = Math.sqrt(Ro * Ro - box[1] ** 2);
    S.P([P(x0, box[0]), P(far, box[0]), P(far, box[1]), P(x0, box[1])], LINE); S.C(P(Rb, 0), Math.max(0.45, C.d ? c.d / 2 / k : c.d / 2 / k), { w: 0.25, fill: true }); const id = ids('QT' + (j + 1)); if (id) S.region('part:' + id, [P(x0, box[0]), P(far, box[0]), P(far, box[1]), P(x0, box[1])]);
    if (j % every) continue; const words = round(((a % 360) + 360) % 360) + '°', e = [cx + u[0] * (far / k + 1.5), cy + u[1] * (far / k + 1.5)], f = [cx + u[0] * (far / k + 4), cy + u[1] * (far / k + 4)], tw = textWidth(words, 2.2); S.P([e, f], THIN); S.T(words, f[0] + u[0] * (1 + tw / 2), f[1] + u[1] * 2 - 0.8, 2.2, { align: 'center', bold: !j });
  }
  for (const a of [0, 90, 180, 270]) if (![...Array(n).keys()].some((j) => { const d = Math.abs((((c.at + j * step - a) % 360) + 540) % 360 - 180); return d * D2R * far / k < 9; })) { const q = at(far + 9 * k, a); S.T(a + '°', q[0], q[1] - 0.9, 2.4, { bold: true, align: 'center' }); }
  // the measures inside, where nothing is
  const inside = [W('circle', { d: 'Ø' + lenText(r1(c.bolt)) }), W('shell', { d: 'Ø' + lenText(r1(2 * Ro)) }), W('step', { n, a: round(((c.at % 360) + 360) % 360), step: round(step) }), W('chord', { v: lenText(r1(2 * Rb * Math.sin(step / 2 * D2R))) })], wide = Math.max(...inside.map((q) => textWidth(q, 2.4))), H = wide < 1.7 * (Ro - t1) / k ? 2.4 : 2;
  inside.forEach((q, j) => S.T(q, cx, cy + (Ro / k) * 0.32 - j * (H + 2), H, { align: 'center', bold: !j })); S.toView(null);

  // ---- one chair: cut through the rod, and from outside ----
  const low = c.low, gr = C.grout ?? 0, top = s.h + s.proj, deep = Math.max(70, 3 * c.d), tall = top + 26 + low + gr + deep, x0 = w * 0.5 + 4, dn = sheetScale('details', nearest(tall, h * 0.485)), z0 = h - 45 - (top + 26) / dn, HW = hardware({ d: c.d, grade: C.grade, kind: 'ANCHORBOLT', std: 1 }) || {}, nut = HW.nut || c.d, af = HW.across || 1.5 * c.d + 3.2, conc = -low - gr;
  const cut = x0 + 22 + Math.max(60, s.b * 0.4) / dn, front = cut + (s.b + Math.max(60, s.b * 0.4)) / dn + 50 + s.a / 2 / dn; S.toView('chair', dn);
  S.T(W('cut', { s: ratio(dn) }), x0, h - 25, 2.8, { bold: true }); S.T(W('front', { s: ratio(dn) }), front - s.a / 2 / dn - 14, h - 25, 2.8, { bold: true });
  const P = (ox) => (pts, o = LINE) => S.P(pts.map(([x, z]) => [ox + x / dn, z0 + z / dn]), o), A = P(cut), F = P(front), Z = (z) => z0 + z / dn, X = (x) => cut + x / dn, Y = (y) => front + y / dn, box2 = (D, a, b, e, f, o = LINE) => D([[a, e], [b, e], [b, f], [a, f]], { ...o, closed: true }), wave = (D, a, b, z, o = THIN) => { const m = (a + b) / 2, q = Math.min(6 * dn / 5, (b - a) / 4); D([[a, z], [m - q, z], [m - q / 2, z + q], [m + q / 2, z - q], [m + q, z], [b, z]], o); };
  const out = (st.across.Ro ?? st.across.R) - Ro, foot = s.kf, back = -Math.max(60, s.b * 0.4), right = s.b + 34;
  A([[0, top + 26], [0, 0], [-t1, 0], [-t1, top + 26]], LINE); wave(A, -t1 - 14, 14, top + 26); A([[back, 0], [out, 0], [out, -low], [back, -low]], LINE);
  { const m = -low / 2; A([[back, 8], [back, m + 5], [back - 5, m + 2], [back + 5, m - 2], [back, m - 5], [back, -low - 8]], THIN); }
  if (gr) A([[back, conc], [right, conc]], LINE); else A([[back, conc], [right, conc]], LINE); wave(A, back, right, conc - deep); if (gr) A([[out, -low], [out + gr, conc]], THIN);
  A([[s.clip, 0], [foot, 0], ...(s.kt - foot > 1 ? [[s.kt, s.h - s.c - Math.min(20, (s.h - s.c) / 4)]] : []), [s.kt, s.h - s.c], [0, s.h - s.c], [0, s.clip]], { ...LINE, closed: true }); box2(A, 0, s.b, s.h - s.c, s.h); box2(A, s.e - s.ws / 2, s.e + s.ws / 2, s.h, s.h + s.wt);
  const o1 = rec.foot?.out ?? st.foot?.out ?? 0; if (o1) A([[0, 0], [o1, 0], [0, o1]], { ...LINE, closed: true, fill: true });
  const rod = (D, m, side) => { for (const [e, f, seen] of [[s.h + s.wt + 2 * nut, top, true], [s.h - s.c, s.h, false], [conc - deep, s.h - s.c, true], [s.h, s.h + s.wt, false]]) for (const q of [-1, 1]) D([[m + q * c.d / 2, e], [m + q * c.d / 2, f]], seen ? LINE : HID); D([[m - c.d / 2, top], [m + c.d / 2, top]], LINE); for (const q of [0, 1]) { const z = s.h + s.wt + q * nut; box2(D, m - af / 2, m + af / 2, z, z + nut); D([[m - af / 4, z], [m - af / 4, z + nut]], THIN); D([[m + af / 4, z], [m + af / 4, z + nut]], THIN); } for (const [e, f] of side ? [[top + 26, s.h * 0.36 + 4 * dn], [s.h * 0.36 - 1.5 * dn, conc - deep - 14]] : [[top + 26, conc - deep - 14]]) D([[m, e], [m, f]], AXIS); };
  rod(A, s.e);
  // from outside: the shell behind goes on to both sides
  const L = s.a / 2 + 40, hb = s.g / 2; F([[-L, 0], [L, 0]], LINE); F([[-L, -low], [L, -low]], LINE); F([[-L, conc], [L, conc]], LINE); wave(F, -L, L, conc - deep); box2(F, -s.a / 2, s.a / 2, s.h - s.c, s.h); for (const q of [-1, 1]) { box2(F, q > 0 ? hb : -hb - s.j, q > 0 ? hb + s.j : -hb, 0, s.h - s.c); F([[q * L, top + 26], [q * L, 6]], { ...THIN, dash: [3, 1.2] }); } box2(F, -s.ws / 2, s.ws / 2, s.h, s.h + s.wt); rod(F, 0, true);
  // measures of the cut
  S.dimH(X(0), X(s.e), Z(top) + 5.5, Z(top + 4), s.e, 'chair', 1); S.dimH(X(0), X(s.b), Z(top) + 11, Z(top + 4), s.b, 'chair', 1);
  S.dimH(X(0), X(foot), Z(conc) - 6, Z(-low), r1(s.kf), 'chair', 1); const dx = X(back) - 13;
  S.dimV(Z(0), Z(s.h), dx, X(back) + 2, s.h, 'chair'); S.dimV(Z(s.h), Z(top), dx, X(back) + 2, r1(s.proj), 'chair', 1); S.dimV(Z(conc), Z(top), X(right) + 13, X(right) + 1, r1(c.up), 'chair', 0);
  S.dimV(Z(s.h - s.c), Z(s.h), X(s.b) + 5, X(s.b) + 1, s.c, 'chair', 1, null, sizeText(s.c));
  // and from outside
  S.dimH(Y(-s.a / 2), Y(s.a / 2), Z(top) + 11, Z(s.h) + 1, s.a, 'chair'); S.dimH(Y(-hb), Y(hb), Z(s.h * 0.36), Z(s.h * 0.36), s.g, 'chair'); S.dimH(Y(hb), Y(hb + s.j), Z(s.h * 0.62), Z(s.h * 0.62), s.j, 'chair', 1, null, sizeText(s.j));
  // the welds, as they are in the model
  const sym = (key, tip, knee, dir) => { const q = weld(key); if (q) drawWeld(S, { tips: [tip], knee, dir, h: 2 }, weldFrom(q)); };
  sym('QS1.1', [Y(-hb - s.j), Z(s.h - s.c)], [Y(-hb - s.j) - 9, Z(s.h - s.c) - 11], -1); sym('QV1.2', [Y(hb + s.j), Z(s.h * 0.2)], [Y(hb + s.j) + 9, Z(s.h * 0.2) + 6], 1); sym('QC1', [X(0), Z(s.h)], [X(-t1) - 5, Z(s.h) + 9], -1); sym('QF1.2', [Y(hb + s.j), Z(0)], [Y(hb + s.j) + 9, Z(0) - 9 - low / dn], 1);
  S.T(W('concrete'), X(right) + 2, Z(conc) - 4, 2); S.T(C.embed === null ? W('deep.none') : W('deep', { v: sizeText(C.embed) }), Y(L) + 2, Z(conc - deep) + 1, 2); if (gr) { S.T(W('grout', { v: lenText(gr) }), X(right) + 14, Z(conc / 2 - low / 2) + 3, 2); S.P([[X(right) + 13.4, Z(conc / 2 - low / 2) + 3.4], [X((out + right) / 2), Z((conc - low) / 2)]], THIN); } S.toView(null);

  // ---- the rods and the pieces of the chairs ----
  const under = Z(conc - deep) - 9, from = S.items.length; let y = under; const wide2 = w - 14 - x0;
  S.T(W('rods'), x0, y, 2.6, { bold: true }); y -= 4.6; const none = t('gen.tank.calc.not-given'), rodRow = [W('rod'), String(n), rodName(c.d), C.embed === null ? W('no-long') : sizeText(r1(c.long)), sizeText(r1(c.up)), C.embed === null ? none : sizeText(C.embed), C.end === null ? none : t('gen.c.tank.chairs.end.' + C.end), C.grade], rh = ['what', 'qty', 'dia', 'long', 'up', 'embed', 'end', 'grade'].map((q) => W('col.' + q));
  const fit = (hs, list, z) => { let e = endsOf(hs, list, { h: z, air: 2.6 }); if (e.at(-1) > wide2) { const q = Math.max(1.5, z * wide2 / e.at(-1)); return [endsOf(hs, list, { h: q, air: 2.6 * q / z }), q]; } return [e, z]; };
  { const [e, z] = fit(rh, [rodRow], 2); y = rows(S, x0, y, rh, [rodRow], e, z, 3.6) - 3; }
  const blank = Math.round(s.b + Ro - Math.sqrt(Ro * Ro - s.a * s.a / 4)), size = { QT: [s.c, s.a, blank], QA: [s.j, s.kt, s.h - s.c], QB: [s.j, s.kt, s.h - s.c], QW: [s.wt, s.ws, s.ws] }, by = new Map(); for (const [q, name, many] of [['QT', 'tank-chair', 1], ['QA', 'tank-chair-side', 1], ['QB', 'tank-chair-side', 1], ['QW', 'tank-chair-washer', 1]]) for (let j = 1; j <= n; j++) { const m = mark(q + j), key = m + '|' + name; const had = by.get(key) || by.set(key, { m, name, n: 0, v: size[q] }).get(key); had.n += many; }
  S.T(W('pieces'), x0, y, 2.6, { bold: true }); y -= 4.6; const ph = ['mark', 'qty', 'what', 'size', 'steel'].map((q) => W('col.' + q)), pl = [...by.values()].map((q) => [q.m, String(q.n), t('gen.name.' + q.name), `${sizeText(q.v[0])} x ${lenText(r1(q.v[1]))} x ${lenText(r1(q.v[2]))}`, C.mat]); { const [e, z] = fit(ph, pl, 2); y = rows(S, x0, y, ph, pl, e, z, 3.6) - 1; }
  const asm = new Set([...Array(n).keys()].map((j) => ctx.marks.asmMark.get(ids('QT' + (j + 1)))).filter(Boolean)); if (rec.ship !== 'one' && asm.size) { S.T(W('asm', { list: [...asm].join(', '), kg: String(Math.round((c.kg - c.washers) / n * 10) / 10) }), x0, y, 2); y -= 4; }

  // ---- what they hold, and how they are set ----
  const says = [], bare = !st.calc && c.why[0] === 'std', q = bare ? [] : chairLines(st.calc?.chairs ? st.calc : { v: rec, chairs: c }, t); for (const [, what, text] of q) says.push(what + ': ' + text); if (bare) says.push(t('gen.prob.tank-chair-std')); if (!st.calc?.chairs) says.push(...c.fails.map((f) => chairFail(f, { v: rec }, t))); if (C.by || C.doc) says.push(W('by', { v: [C.by, C.doc].filter(Boolean).join(', ') }));
  says.push(C.embed === null ? t('gen.prob.tank-chair-embed') : W('note.engineer'), W('note.up', { v: lenText(r1(c.up)), g: C.grout === null ? W('no-grout') : W('grout', { v: lenText(gr) }) }), C.thread === null && C.threadIn === null ? W('note.no-thread', { v: lenText(Math.ceil(s.proj - s.wt)) }) : W('note.thread', { a: C.thread === null ? none : lenText(C.thread), b: C.threadIn === null ? none : lenText(C.threadIn) }), W('note.template'), ...(c.why.length ? [] : [t('gen.tank.chair.note.snug')]), W('note.weld'), W('note.curve', { b: lenText(r1(s.b)), v: lenText(blank) }), W('note.seams', { d: lenText(Math.floor(Math.min(c.clear.shell, c.clear.base))) })); const hand = changed(ctx.state, g); if (hand) says.push(t('sheet.gen.tank.note.hand', { n: hand }));
  const ny = cy - far / k - 16; S.T(t('sheet.notes'), 22, ny, 2.6, { bold: true }); const l = lines(S, 22, ny - 4.4, half + 6, says, { h: 2, gap: 0.7, floor: 14 }); if (l.left) S.T(t('sheet.gen.tank.more-notes', { n: l.left }), 22, 11.6, 1.9, { bold: true });
  S.says('anchor', [inside, rodRow, pl, says], from);
  return { id: chairSheetId(g), kind: 'gen', title, subtitle: W('sub'), number: 'TK-' + g.id.slice(1) + '.6', scale: ratio(k) + (dn !== k ? ' / ' + ratio(dn) : ''), S, sortKey: i };
}
