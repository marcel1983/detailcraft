/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-one-sheet.js — the assembly sheet of a spiral stair's handrail, guard rail or outside stringer. The model has it as many short straight pieces; the shop
 * makes it in one, so the sheet shows it whole: in plan with its radius, unfolded with its slope and length, the joint of two pieces once, and which sheet
 * it is set out on. No DOM.
 *   oneSheet(kit, { state, built, marks }, row) → a sheet for drawings.js, or null for any other assembly, and one with something else on it (a piece welded on by hand)
 *     kit: { sheetBuilder, frameOfSheet, SHEET, ratio, pickScale, partList, assemblyGeometry } of drawings.js
 */
import { t } from './i18n.js';
import { paintNotes } from './paint-notes.js';
import { r3 } from './gen-kit.js';
import { lenText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { sheetNo } from './gen-shop.js';
import { tagOf } from './gen-kinds.js';
import { placeOf } from './site-places.js';
import { frame, toWorld } from './geom.js';
import { wrap } from './gen-sheet-more.js';

const LINE = { w: 0.35 }, THIN = { w: 0.18 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] }, deg = (a) => String(Math.round(a * 10) / 10) + '°';

/** Its pieces in order: from where the first starts to where the last ends, as the model's lines are. */
function chain(state, ids) {
  const own = new Set(ids), ms = state.members.filter((m) => own.has(m.id)).map((m) => ({ m, n: Number(/(\d+)$/.exec(tagOf(m.gen)[1].replace(/^G\d/, 'G'))[1]) })).sort((a, b) => a.n - b.n).map((q) => q.m);
  return ms;
}
export function oneSheet(kit, { state, built, marks }, row) {
  const forms = built.forms, what = forms?.one.get(row.ids[0]); if (!what) return null;
  const all = built.parts.filter((p) => marks.asmOf.get(p.id) === row.ids[0]); if (all.length < 3 || all.some((p) => forms.one.get(p.id) !== what)) return null;
  const g = forms.of.get(row.ids[0]), ms = chain(state, all.map((p) => p.id)), stringer = what === 'O'; if (ms.some((m) => (stringer ? !(m.outline?.pts?.length >= 4) : m.type !== 'beam'))) return null;
  const { SHEET, ratio, pickScale, partList, assemblyGeometry } = kit, W = SHEET.w, H = SHEET.h, S = kit.sheetBuilder(), G = assemblyGeometry(built, marks, row.ids[0]); kit.frameOfSheet(S);
  const p0 = built.byId.get(row.ids[0]), [ox, oy, oz] = g.rec.origin, thick = stringer ? p0.profile.t : p0.profile.D, id = 'assembly:' + row.mark, title = t('sheet.asm.title', { mark: row.mark });
  // its line in plan, how far each point is along it, and its upper and lower edge there. A rail is rolled: along the arc; a stringer is bent between flat panels
  const own = (p) => [p[0] - ox, p[1] - oy, p[2] - oz], P = [], at = [], upper = [], lower = []; let s = 0;
  if (stringer) ms.forEach((m, i) => {
    const f = frame(m.start, m.end, m.rotation || 0), c = m.outline.pts.map(([x, u]) => own(toWorld(f, x, u, 0, 0))), mid = (q) => [q.start[0] + q.end[0], q.start[1] + q.end[1]].map((v) => v / 2), o = ms[i + 1] || ms[i - 1], w = (i + 1 < ms.length ? 1 : -1), a0 = mid(m), b0 = mid(o);
    let far = [0, 0], most = -1; for (const p of c) for (const q of c) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > most) { most = d; far = [p, q]; } }
    const [a, b] = ((far[1][0] - far[0][0]) * (b0[0] - a0[0]) + (far[1][1] - far[0][1]) * (b0[1] - a0[1])) * w > 0 ? far : [far[1], far[0]], along = (p) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / most;
    if (i) s += 2;   // the gap of the joint on its inside face, along which all of it is measured, as on the setting-out sheet
    const hi = (at0) => Math.max(...c.filter((p) => Math.abs(along(p) - at0) < 1).map((p) => p[2]));
    upper.push([s, hi(0)], [s + most, hi(most)]); lower.push(...c.filter((p) => p[2] < hi(Math.abs(along(p)) < 1 ? 0 : most) - 1).map((p) => [s + along(p), p[2]]).sort((p, q) => p[0] - q[0]));
    P.push([a[0], a[1], hi(0)], [b[0], b[1], hi(most)]); at.push(s, s + most); s += most;
  }); else [ms[0].start, ...ms.map((m) => m.end)].map(own).forEach((p, i, l) => {
    if (i) { const q = l[i - 1], ra = Math.hypot(q[0], q[1]), rb = Math.hypot(p[0], p[1]), d = Math.hypot(p[0] - q[0], p[1] - q[1]); s += Math.abs(ra - rb) < 1 ? 2 * ra * Math.asin(Math.min(1, d / 2 / ra)) : d; }
    P.push(p); at.push(s); upper.push([s, p[2] + thick / 2]); lower.push([s, p[2] - thick / 2]);
  });
  const run = s, rise = P[P.length - 1][2] - P[0][2], long = Math.hypot(run, rise), Rs = P.map((p) => Math.hypot(p[0], p[1])), R = Math.max(...Rs), round = P.filter((p, i) => Math.abs(Rs[i] - R) < 1), turn = round.slice(1).reduce((a, p, i) => { const q = Math.atan2(p[1], p[0]) - Math.atan2(round[i][1], round[i][0]); return a + Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); }, 0) * 180 / Math.PI;
  const legs = P.length - round.length, pitch = Math.atan2(rise, run) * 180 / Math.PI, high = stringer ? g.rec.sd : thick;
  S.T(t('sheet.one.' + (stringer ? 'stringer' : what === 'H' ? 'rail' : 'guard')), 22, H - 18, 4.2, { bold: true });
  // ---- the parts, and what is to be known ----
  const list = partList(S, G, marks, row, (w) => W - 16 - w, H - 20), nx = Math.max(W * 0.6, list.left), notes = [
    ...G.left.map((mark) => t('sheet.off-steel', { mark })), t('sheet.one.how.' + (stringer ? 'stringer' : 'rail'), { n: ms.length, a: deg(g.rec.step), k: ms.length - 1 }), ...(!stringer && round.length > 2 ? [t('sheet.one.roll' + (legs ? '-part' : ''), { p: lenText(r3(R)), turn: deg(turn) })] : []), ...(Math.abs(rise) > 1 ? [t('sheet.one.slope', { a: deg(pitch), l: lenText(Math.round(long)), rise: lenText(Math.round(rise)) })] : [t('sheet.one.level', { l: lenText(Math.round(long)) })]),
    ...(stringer ? [t('sheet.one.joint.stringer')] : [t('sheet.one.joint.rail', { n: ms.length - 1 }), t('sheet.one.ends')]), t('sheet.gen.see', { no: sheetNo(g) }), t('sheet.one.places', { at: placeOf(state, g.rec.origin, [ox, oy, oz + 1]), n: row.count, a: deg(stringer ? g.rec.angle : (Math.atan2(P[0][1], P[0][0]) * 180 / Math.PI + 360) % 360) }), ...paintNotes({ state, built, marks }, row, { plain: true })];
  let y = list.y - 8; const from = S.items.length; S.T(t('sheet.notes'), nx, y, 2.6, { bold: true }); y -= 4.6;
  for (const n of notes) { for (const l of wrap(n, Math.floor((W - 16 - nx) / 1.35))) { S.T(l, nx, y, 2.1); y -= 3.6; } y -= 1; }
  S.says('notes', notes, from);
  // ---- in plan ----
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(0, ...xs), x1 = Math.max(0, ...xs), y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys), half = (H - 60) / 2, room = [nx - 22 - 50, half - 26], np = sheetScale('views', Math.max(pickScale(x1 - x0 + thick, room[0]), pickScale(y1 - y0 + thick, room[1]))), cx = 40, top = H - 34, X = (v) => cx + (v - x0 + thick) / np, Y = (v) => top - 8 - (y1 - v + thick) / np;
  S.T(t('sheet.one.plan', { s: ratio(np) }), 22, top, 2.8, { bold: true });
  S.toView('plan', np);
  const side = (k) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [X(p[0] - k * (b[1] - a[1]) / l), Y(p[1] + k * (b[0] - a[0]) / l)]; });
  const e = side(thick / 2), f = side(-thick / 2); S.P([...e, ...f.reverse()], { ...LINE, closed: true });
  S.P([[X(0) - 3, Y(0)], [X(0) + 3, Y(0)]], AXIS); S.P([[X(0), Y(0) - 3], [X(0), Y(0) + 3]], AXIS);
  for (const [q, word] of [[P[0], 'A'], [P[P.length - 1], 'B']]) { const l = Math.hypot(q[0], q[1]) || 1, e = word === 'B' && Math.hypot(X(q[0]) - X(P[0][0]), Y(q[1]) - Y(P[0][1])) < 5 ? 10 : 6; S.P([[X(0), Y(0)], [X(q[0]), Y(q[1])]], AXIS); S.T(word, X(q[0]) + e * q[0] / l, Y(q[1]) + e * q[1] / l - 0.8, 2.4, { align: 'center', bold: true }); }
  if (round.length > 2) { const q = round[Math.floor(round.length / 2)], m = [q[0] / 2, q[1] / 2]; S.P([[X(0), Y(0)], [X(q[0]), Y(q[1])]], THIN); S.T('R ' + lenText(stringer ? g.rec.R : r3(R)), X(m[0]) + 1.5, Y(m[1]) + (Math.abs(q[1]) > Math.abs(q[0]) * 0.1 && q[0] * q[1] > 0 ? -3 : 1), 2.4); }
  S.region('part:' + row.ids[0], [...e, ...f]);
  S.toView(null);
  // ---- unfolded ----
  const zs = [...upper, ...lower].map((p) => p[1]), zmin = Math.min(...zs), tall = Math.max(...zs) - zmin, base = 34, no = sheetScale('details', Math.max(pickScale(run, Math.min(nx - 22, W - 182) - 60), pickScale(tall, half - 34))), bx = 38, XX = (v) => bx + v / no, YY = (v) => base + (v - zmin) / no;
  S.T(t('sheet.one.open', { s: ratio(no) }), 22, YY(zmin + tall) + 7, 2.8, { bold: true });
  S.toView('open', no);
  S.P([...upper, ...[...lower].reverse()].map((p) => [XX(p[0]), YY(p[1])]), { ...LINE, closed: true });
  if (stringer) for (let i = 1; i < ms.length; i++) { const u = upper[2 * i], lo = lower.reduce((b, p) => (Math.abs(p[0] - u[0]) < Math.abs(b[0] - u[0]) ? p : b)); S.P([[XX(u[0]), YY(u[1])], [XX(u[0]), YY(lo[1])]], { w: 0.13, dash: [1.5, 1] }); }
  const [u0, u1] = [upper[0], upper[upper.length - 1]];
  S.dimH(XX(0), XX(run), YY(zmin) - 10, YY(zmin), Math.round(run), 'open');
  if (Math.abs(rise) > 1) S.dimV(YY(u0[1]), YY(u1[1]), XX(run) + 10, XX(run), Math.round(rise), 'open', 1);
  if (stringer) S.dimV(YY(lower[0][1]), YY(u0[1]), XX(0) - 7, XX(0), Math.round(u0[1] - lower[0][1]), 'open', -1);
  S.T('A', XX(0) - 2, YY(u0[1]) + 1.5, 2.4, { align: 'right', bold: true }); S.T('B', XX(run) + 1.5, YY(u1[1]) + 1.5, 2.4, { bold: true });
  S.toView(null);
  return { id, kind: 'assembly', title, scale: ratio(np) + (no !== np ? ' / ' + ratio(no) : ''), S, sortKey: 0, asm: G };
}
