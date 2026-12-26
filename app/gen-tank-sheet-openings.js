/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-openings.js — the sheets of the openings in the shell of a tank, TK-n.7: each one cut through its center and seen from outside, with its neck, pad, flange, cover, bolts, telltale hole, measures and weld symbols,
 * those alike drawn once with how many there are, and those that would come out small in a wider and taller place of their own, after the others; then a schedule with their sizes and their reinforcement. No DOM. Where each one is stands on TK-n.2.
 *   openingSheets(kit, ctx, g, i) → its sheets, none for a tank without openings      kit, ctx: as gen-sheet.js genSheet          openingSheetId(g) → 'gen:z1:openings' or ''
 *   openGroups(st, rec) → [{ q (stats.open, one of them), tags }] those alike
 * It shows what the form says; how many pieces were changed by hand is told.
 */
import { t } from './i18n.js';
import { lenText, sizeText, dimStyle } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { drawWeld, weldFrom } from './weld-symbol.js';
import { kindName, openRow, okText, openFails } from './tank/open-words.js';
import { area, caseName } from './tank/open-area-words.js';
import { TELLTALE } from './tank/openings.js';
import { LINE, THIN, HID, AXIS, tankPart, nearest, rows, lines, endsOf, wrapTo, broken, markOf, weldIn, changed, r1 } from './gen-tank-sheet-kit.js';

const W = (k, o) => t('sheet.gen.tank.nozzles.' + k, o), CELL = 126, WIDE = 190, VIEW = 72, TALL = 153, SMALL = 25, GAP = 3, LOW = 60, D2R = Math.PI / 180, dia = (v) => 'Ø' + sizeText(Math.round(v * 100) / 100);   // i18n-ignore: a sign
export const openingSheetId = (g) => (g?.kind === 'tank' && g.rec.open?.list?.length ? `gen:${g.id}:openings` : '');

export function openGroups(st, rec) {
  const by = new Map(); for (const q of st.open || []) { const { asks, unread, thin, low, ...S } = q.size0, k = JSON.stringify([q.kind, q.size, S, st.courses[q.course].t, rec.courses[q.course].mat]); (by.get(k) || by.set(k, { q, all: [] }).get(k)).all.push(q); }
  return [...by.values()].map(({ q, all }) => ({ q, all, tags: all.map((o) => o.tag) }));
}

/** The names of those alike: three or more in a row as 'N1 to N5', so that all of them stand there. */
export function namesOf(tags) {
  const out = []; for (const tag of tags) { const [, a, n] = /^([A-Z]+)([1-9]\d*)$/.exec(tag) || [], r = out.at(-1); if (a && r?.a === a && r.to + 1 === Number(n)) { r.to++; r.tags.push(tag); } else out.push({ a, to: Number(n), tags: [tag] }); }
  return out.flatMap((r) => (r.tags.length > 2 ? [W('run', { a: r.tags[0], b: r.tags.at(-1) })] : r.tags));
}
/** Half of what its views take, up and down, and the shell round it. */
const reachOf = ({ size0: P }) => { const half = Math.max(P.pad?.d ?? 0, P.flange?.od ?? 0, P.od + 6 * P.weld.neck, P.hole) / 2; return { half, E: half + Math.max(20, half * 0.12) }; };

/** One opening in its cell: x0 its left edge, y1 its top. */
function detail(S, { ratio, mark, weld }, st, rec, G, x0, y1, tall, cell = CELL) {
  const less = TALL - tall, more = cell - CELL;   // a low sheet has less for each view, a tall place more
  const { q } = G, P = q.size0, F = P.flange, V = P.cover, B = P.pad, ts = st.courses[q.course].t, T = B?.t ?? 0, { half, E } = reachOf(q), xf = P.proj, end = xf + (V ? GAP + V.t : 0), inner = q.kind === 'cpl' || !P.need.big ? -ts - P.weld.neck - 2 : -ts, k = (p) => `O.${q.tag}.${p}`;
  const left = B ? 17 : 11, right = 6 + 6.5 * (F ? 3 : 1), n = sheetScale('details', Math.max(nearest(2 * E, VIEW - less), nearest(end - inner, 38 + more * 0.3))), cy = y1 - 27 - E / n, ox = x0 + left + 2 - inner / n, xs = ox + end / n + right + 4, free = x0 + cell - 5 - xs, m = sheetScale('details', nearest(2 * half, Math.min(52 - less * 0.6, free))), fx = xs + Math.max(half / m, free / 2), fy = y1 - 30 - half / m, X = (v) => ox + v / n, Z = (v) => cy + v / n;
  const names = namesOf(G.tags), name = `${names.length > 6 ? names.slice(0, 5).join(', ') + ' ...' : names.join(', ')}: ${kindName(q, t)}`; S.T(name + (G.tags.length > 1 ? '  ' + W('many', { n: G.tags.length }) : ''), x0, y1, 2.8, { bold: true }); S.T(W('views', { a: ratio(n), b: ratio(m) }), x0, y1 - 4.4, 2.1); S.toView('opening-' + q.tag, n);
  const box = (a, b, lo, hi, o = LINE) => S.P([[X(a), Z(lo)], [X(b), Z(lo)], [X(b), Z(hi)], [X(a), Z(hi)]], { ...o, closed: true }), tri = (...p) => S.P(p.map(([a, b]) => [X(a), Z(b)]), { ...LINE, closed: true, fill: true });
  // ---- cut through the center: the shell on the left, the outside on the right ----
  const ro = P.od / 2, ri = P.bore / 2, back = xf - (F?.back ?? 0);
  for (const s of [-1, 1]) {
    const y = (v) => s * v; for (const v of [0, -ts]) S.P([[X(v), Z(y(P.hole / 2))], [X(v), Z(y(E))]], LINE); S.P([[X(-ts), Z(y(P.hole / 2))], [X(0), Z(y(P.hole / 2))]], LINE); broken(S, [X(-ts), Z(y(E))], [X(0), Z(y(E))], 0.8);
    if (B) { box(0, T, Math.min(y(B.bore / 2), y(B.d / 2)), Math.max(y(B.bore / 2), y(B.d / 2))); const w = P.weld.pad; if (w) tri([0, y(B.d / 2)], [0, y(B.d / 2 + w)], [T, y(B.d / 2)]); }
    box(inner, back, Math.min(y(ri), y(ro)), Math.max(y(ri), y(ro))); { const w = P.weld.neck; tri([T, y(ro)], [T, y(ro + w)], [T + w, y(ro)]); if (q.kind === 'cpl' && !B) tri([-ts, y(ro)], [-ts, y(ro + w)], [-ts - w, y(ro)]); }
    if (F) { box(xf - F.t, xf, Math.min(y(F.bore / 2), y(F.od / 2)), Math.max(y(F.bore / 2), y(F.od / 2))); const w = P.weld.back; tri([xf - F.t, y(ro)], [xf - F.t, y(ro + w)], [xf - F.t - w, y(ro)]); for (const h of [-1, 1]) S.P([[X(xf - F.t), Z(y(F.bc / 2) + h * F.hole / 2)], [X(end), Z(y(F.bc / 2) + h * F.hole / 2)]], HID); S.P([[X(xf - F.t) - 2.5, Z(y(F.bc / 2))], [X(end) + 2.5, Z(y(F.bc / 2))]], AXIS); }
  }
  if (V) box(xf + GAP, end, -F.od / 2, F.od / 2); S.P([[X(inner) - 3, Z(0)], [X(end) + 3, Z(0)]], AXIS);
  // ---- from outside ----
  S.toView('front-' + q.tag, m); const c = [fx, fy], ring = (d, o) => S.C(c, d / 2 / m, o), e = half / m + 3;
  if (B) { ring(B.d, LINE); const u = (B.bore + B.d) / 4 / m, b = [fx + half / m * 0.75, fy + half / m + 4]; S.C([fx + u, fy], Math.max(0.35, TELLTALE / 2 / m), { w: F && u < F.od / 2 / m ? 0.18 : 0.25 }); S.P([[fx + u, fy], b, [b[0] + 2, b[1]]], THIN); S.T(W('telltale', { d: dia(TELLTALE) }), b[0] + 1, b[1] + 0.9, 2, { align: 'center' }); }
  if (F) { ring(F.od, LINE); ring(F.bc, AXIS); for (let k = 0; k < F.n; k++) { const a = (k + 0.5) * 2 * Math.PI / F.n; S.C([fx + F.bc / 2 / m * Math.sin(a), fy + F.bc / 2 / m * Math.cos(a)], F.hole / 2 / m, THIN); } ring(P.od, V ? HID : THIN); if (!V) ring(P.bore, LINE); } else { ring(P.od, LINE); ring(P.bore, LINE); }
  S.P([[fx - e, fy], [fx + e, fy]], AXIS); S.P([[fx, fy - e], [fx, fy + e]], AXIS); S.toView('opening-' + q.tag);
  // ---- measures ----
  const top = Z(half), view = 'opening-' + q.tag, xl = X(inner) - 5; S.dimV(Z(-P.hole / 2), Z(P.hole / 2), xl, X(-ts) - 0.8, P.hole, view, 0, null, dia(P.hole)); if (B) S.dimV(Z(-B.d / 2), Z(B.d / 2), xl - 6.5, X(-ts) - 0.8, B.d, view, 0, null, dia(B.d));
  let xr = X(end) + 6; for (const [d, from] of [[P.od, back], ...(F ? [[F.bc, end], [F.od, end]] : [])]) { S.dimV(Z(-d / 2), Z(d / 2), xr, X(from) + 0.8, d, view, 0, null, dia(d)); xr += 6.5; }
  S.dimH(X(0), X(xf), top + 6, top + 1, xf, view, -1);
  // ---- its welds, as they are in the model ----
  const symbol = (key, tip, knee, dir) => { const w = weld(k(key)); if (w) drawWeld(S, { tips: [tip], knee, dir, h: 1.8 }, weldFrom(w)); }, sym = (key, tip, knee, dir) => symbol(key, [X(tip[0]), Z(tip[1])], knee, dir), lo = Z(-half) - 7, hi = top + 12;
  if (B) sym('wp', [T / 2, -B.d / 2 - P.weld.pad / 2], [X(0) - 3, lo - 3], -1); if (F) { sym('wf', [xf - F.t - P.weld.back / 2, ro + P.weld.back / 2], [X(xf) + 4, hi], 1); sym('wg', [q.kind === 'man' ? xf : back, -ri], [X(xf) + 7, lo - 3], 1); }
  // ---- where the neck meets the shell, larger: the thicknesses and the welds between them ----
  const bevel = !(q.kind === 'cpl' && !B), slope = bevel ? ts * Math.tan((P.need.big ? 35 : 45) * D2R) : 0, w1 = P.weld.neck, zh = Math.max(P.hole / 2 + slope, ro + w1) + 0.8 * ts + 14, zl = ri, long = T + w1 + ts + 14, d = sheetScale('details', nearest(Math.max((zh - zl) / 0.85, long + ts), 32 - less * 0.4)), dx = fx - 8 + ts / d, dy = fy - half / m - 12.8 - dimStyle().h - (zh - zl) / d, U = (v) => dx + v / d, Y = (v) => dy + (v - zl) / d; S.toView('neck-' + q.tag, d);
  const line = (pts, o = LINE) => S.P(pts.map(([a, b]) => [U(a), Y(b)]), o), solid = (...pts) => line(pts, { ...LINE, closed: true, fill: true });
  S.T(W('detail', { s: ratio(d) }), U(0), Y(zh) + 5.8 + dimStyle().h, 2.1, { align: 'center' }); line([[0, zh], [0, P.hole / 2], [-ts, P.hole / 2 + slope], [-ts, zh]]); if (B) line([[T, zh], [T, B.bore / 2], [0, B.bore / 2]]); broken(S, [U(-ts), Y(zh)], [U(T), Y(zh)], 0.7);
  line([[long, ro], [inner, ro], [inner, ri], [long, ri]]); broken(S, [U(long), Y(ri)], [U(long), Y(ro)], 0.7); solid([T, ro], [T + w1, ro], [T, ro + w1]); if (bevel) solid([0, ro], [0, P.hole / 2], [-ts, P.hole / 2 + slope], [-ts, ro]); else solid([-ts, ro], [-ts - w1, ro], [-ts, ro + w1]);
  S.dimH(U(-ts), U(0), Y(zh) + 4, Y(zh) + 1, ts, 'neck-' + q.tag, -1, null, sizeText(ts)); if (B) S.dimH(U(0), U(T), Y(zh) + 4, Y(zh) + 1, T, 'neck-' + q.tag, 1, null, sizeText(T)); S.dimV(Y(ri), Y(ro), U(long) + 4.5, U(long) + 1.5, P.tn, 'neck-' + q.tag, 1, null, sizeText(P.tn));
  symbol('wn', [U(T + w1 / 2), Y(ro + w1 / 2)], [U(T + w1) + 6, Y(ro) + 9], 1); symbol(bevel ? 'ws' : 'wi', bevel ? [U(-ts), Y(ro + (P.hole / 2 + slope - ro) / 2)] : [U(-ts - w1 / 2), Y(ro + w1 / 2)], [U(-ts) - 5, Y(ri) - 5], 1);
  S.toView(null);
  // ---- its thicknesses and its marks ----
  const thick = [[W('shell'), ts], ...(B ? [[W('pad'), B.t]] : []), [W('neck'), P.tn], ...(F ? [[W('flange'), F.t]] : []), ...(V ? [[W('cover'), V.t]] : [])].map(([a, v]) => `${a} ${sizeText(r1(v * 10) / 10)}`).join(', '), bores = [...(B ? [[W('pad'), B.bore]] : []), ...(F ? [[W('flange'), F.bore]] : [])].map(([a, v]) => `${a} ${dia(v)}`).join(', '), marks = [['P', 'pad'], ['N', 'neck'], ['F', 'flange'], ['V', 'cover']].map(([p, w]) => [w, [...new Set(G.tags.map((tag) => mark(`O.${tag}.${p}`)).filter(Boolean))]]).filter(([, l]) => l.length).map(([w, l]) => `${W(w)} ${l.join(', ')}`).join('; ');
  let y = y1 - tall + 14 - less * 0.2; for (const s of [W('thick', { list: thick }) + (bores ? ' ' + W('bores', { list: bores }) : ''), ...(marks ? [W('marks', { list: marks })] : [])]) for (const l of wrapTo(s, cell - 6, 2)) { S.T(l, x0, y, 2); y -= 3.1; } return { name, thick, bores, marks };
}

function schedule(rec, groups) {
  const heads = ['tag', 'qty', 'what', 'neck', 'hole', 'pad', 'flange', 'holes', 'cover', 'bolts', 'proj', 'need', 'has', 'result'].map((k) => W('col.' + k)), sys = rec.units, x = ' x ';
  const blank = heads.slice(1).map(() => ''), list = groups.flatMap(({ q, all, tags }) => {
    const P = q.size0, F = P.flange, bad = all.find((o) => openRow(o, sys, t).ok === false) || all.find((o) => openRow(o, sys, t).ok === null) || null, by = all.filter((o) => o.area?.asked).sort((a, b) => a.area.worst.has / a.area.worst.need - b.area.worst.has / b.area.worst.need)[0], w = by?.area.worst, ok = openRow(bad || q, sys, t).ok;
    const names = namesOf(tags), line = (k) => names.slice(k, k + 5).join(', ') + (k + 5 < names.length ? ',' : ''), rest = []; for (let k = 5; k < names.length; k += 5) rest.push([line(k), ...blank]);
    return [[line(0), String(tags.length), kindName(q, t), `${dia(P.od)}${x}${sizeText(P.tn)}`, dia(P.hole), P.pad ? `${dia(P.pad.d)}${x}${sizeText(P.pad.t)}` : '-', F ? `${dia(F.od)}${x}${sizeText(F.t)}` : '-', F ? `${F.n}${x}${dia(F.hole)} / ${dia(F.bc)}` : '-', P.cover ? sizeText(P.cover.t) : '-', P.cover ? `${F.n}${x}${dia(P.cover.bolt)} A307` : '-', lenText(r1(P.proj)), w ? area(w.need, sys) : '-', w ? area(w.has, sys) : '-', ok === false ? okText({ ok, left: '' }, t) : ok === null ? t('gen.tank.openui.ok.unread') : W(w ? 'ok' : 'ok-small')], ...rest];   // i18n-ignore: units
  }); return { heads, list };
}

export function openingSheets(kit, ctx, g, i) {
  if (!openingSheetId(g)) return []; const part = tankPart(ctx.state, g), st = part?.r.stats; if (!st?.open?.length) return [];
  const { SHEET, ratio } = kit, rec = g.rec, w = SHEET.w, h = SHEET.h, no = 'TK-' + g.id.slice(1), id = openingSheetId(g), groups = openGroups(st, rec), pages = [], tools = { ratio, mark: markOf(ctx, g), weld: weldIn(ctx, g) }, across = Math.max(1, Math.floor((w - 32) / CELL)), tall = Math.max(118, Math.min(TALL, h - 28 - LOW)), title = W('title', { id: no });
  const page = () => { const S = kit.sheetBuilder(); kit.frameOfSheet(S); S.T(title + (rec.name ? ' (' + rec.name + ')' : ''), 22, h - 18, 4.2, { bold: true }); pages.push({ S, y: h - 28 }); return pages.at(-1); };
  // the large ones, two to a sheet: at the scale of the others their plates would be a line and their bolt holes dots; a low sheet has no more room for them
  const high = h - 28 - LOW, wideAcross = Math.max(1, Math.floor((w - 32) / WIDE)), large = ({ q }) => high > TALL + 20 && w - 32 >= WIDE && nearest(2 * reachOf(q).E, VIEW) > SMALL;
  const cut = (l, n, o) => Array.from({ length: Math.ceil(l.length / n) }, (_, k) => ({ list: l.slice(k * n, k * n + n), ...o })), drawn = [...cut(groups.filter((G) => !large(G)), across, { cell: CELL, tall }), ...cut(groups.filter(large), wideAcross, { cell: WIDE, tall: high })];
  let P = null; const draw = (R) => { if (!P || P.y - R.tall < 16) P = page(); const from = P.S.items.length, said = R.list.map((G, x) => detail(P.S, tools, st, rec, G, 22 + x * R.cell, P.y, R.tall, R.cell)); P.S.says('openings', said, from); P.y -= R.tall; }; draw(drawn[0]);
  // ---- the schedule: under the first ones, or on the next sheet; the other ones after it ----
  const { heads, list } = schedule(rec, groups), wide = w - 38, full = endsOf(heads, list, { h: 2, air: 2.6 }), k = Math.min(1, wide / full.at(-1)), z = 2 * k, ends = full.map((v) => v * k), step = Math.max(2.9, 3.6 * k); let from = 0;
  while (from < list.length) { let fit = Math.floor((P.y - 12 - LOW) / step); if (fit < Math.min(3, list.length - from)) { P = page(); fit = Math.floor((P.y - 12 - LOW) / step); } const some = list.slice(from, from + fit), at = P.S.items.length; P.S.T(W('schedule'), 22, P.y, 2.8, { bold: true }); P.y = rows(P.S, 22, P.y - 5, heads, some, ends, z, step) - 2; P.S.says('schedule', some, at); from += some.length; }
  // ---- what has to be known ----
  const worst = st.open.filter((q) => q.area?.asked).map((q) => q.area.worst.id), hand = changed(ctx.state, g), left = st.open.filter((q) => !q.area || q.area.ok === null).map((q) => q.tag), says = [...openFails(st.open, rec.units, t, { form: false }).map(([who, why]) => `${who}: ${why}`), W('note.where', { id: no + '.2' }), ...(st.open.some((q) => q.size0.pad) ? [W('note.telltale', { d: dia(TELLTALE) })] : []), ...(st.open.some((q) => q.size0.flange) ? [W('note.straddle')] : []), W('note.steel', { pipe: rec.open.pipe, mat: rec.open.mat }), ...(worst.length ? [W('note.area', { list: [...new Set(worst)].map((q) => caseName(q, t)).join(', ') })] : []), ...(left.length ? [t('sheet.gen.tank.open.note-sizes', { list: left.join(', ') })] : []), W('note.pipes'), ...(hand ? [t('sheet.gen.tank.note.hand', { n: hand })] : [])];
  const at = P.S.items.length, l = lines(P.S, 22, P.y - 1, Math.max(90, w - 230), says, { h: 2, gap: 0.5, floor: 13 }); if (l.left) P.S.T(t('sheet.gen.tank.more-notes', { n: l.left }), 22, 11.4, 1.9, { bold: true }); P.S.says('notes', says, at);
  P = null; for (const R of drawn.slice(1)) draw(R);
  return pages.map(({ S }, j) => ({ id: id + (j ? ':' + (j + 1) : ''), kind: 'gen', title, subtitle: W('sub'), number: no + '.7' + (j ? '-' + (j + 1) : ''), scale: t('sheet.gen.tank.as-shown'), S, sortKey: i + j }));
}
