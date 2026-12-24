/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-sheet-anchors.js — the anchor plans of a stair with turns, landings and storeys (stair-sheet.js), for whoever sets the anchors in the slabs: every plate and angle of the stair that stands on a floor
 * with its anchors, a sheet for each level, dimensioned from the first nosing and from the grids. Those in walls and edges are on the details of the joints, those of the railing on its own plan (stair-sheet-rail.js). No DOM.
 *   anchorSheets(X) → [sheet] 'A1' … from the lowest level up
 */
import { t } from './i18n.js';
import { sub, dot } from './geom.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { cornersOf, listOf, roomFor, spotText, wrapTo, zText, seenView } from './stair-sheet-more.js';

const THIN = { w: 0.18 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] }, GRID = { w: 0.18, dash: [8, 1.5, 1, 1.5] };
const uniq = (l, tol = 1) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > tol);

export function anchorSheets(X) {
  const down = X.ctx.built.bolts.filter((b) => b.stair === X.st.id && b.kind === 'ANCHORBOLT' && b.axis[2] < -0.9), levels = uniq(down.map((b) => b.head[2] - b.proj - b.grip), 60), out = [];
  for (const z of levels) { const near = [X.st.z, ...X.G.storeys.flatMap((s) => [X.st.z + s.z0, X.st.z + s.z1])].find((q) => Math.abs(q - z) < 60) ?? z, s = levelSheet(X, near, down.filter((b) => Math.abs(b.head[2] - b.proj - b.grip - z) < 60), 'A' + (out.length + 1)); if (s) out.push(s); }
  return out;
}
function levelSheet(X, floor, rods, no) {
  const { kit, ctx, st, G } = X, { state, marks } = ctx;
  const groups = []; for (const j of G.joints) { if (!['foot-angle', 'foot-plate', 'base'].includes(j.kind)) continue; const p = X.part(j.parts[0]); if (!p) continue; const c = cornersOf(p), foot = Math.min(...c.map((q) => q[2])); if (Math.abs(foot - floor) > 60) continue; const lo = [0, 1].map((i) => Math.min(...c.map((q) => q[i])) - 5), hi = [0, 1].map((i) => Math.max(...c.map((q) => q[i])) + 5), on = rods.filter((b) => [0, 1].every((i) => b.head[i] > lo[i] && b.head[i] < hi[i])); if (on.length) groups.push({ j, p, on, c: [0, 1].map((i) => on.reduce((s, b) => s + b.head[i], 0) / on.length) }); }
  if (!groups.length) return null;
  const S = kit.sheetBuilder(), A0 = kit.area(), title = X.title('anchors') + ' ' + zText(floor); kit.frameOfSheet(S); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true }); S.T(t('sheet.st.anchors.sub', { z: zText(floor) }), 22, kit.SHEET.h - 24, 2.6);
  let d = ((st.dir % 90) + 90) % 90; if (d > 45) d -= 90; const cs = Math.cos(d * Math.PI / 180), sn = Math.sin(d * Math.PI / 180), square = Math.abs(d) < 0.01, o = [st.x, st.y, floor], V = { o, R: [cs, sn, 0], U: [-sn, cs, 0], N: [0, 0, 1] }, at = (p) => { const r = sub([p[0], p[1], 0], [o[0], o[1], 0]); return [dot(r, V.R), dot(r, V.U)]; };
  const u = [Math.cos(st.dir * Math.PI / 180), Math.sin(st.dir * Math.PI / 180)], nose = [-st.width / 2, st.width / 2].map((w) => at([st.x - u[1] * w, st.y + u[0] * w])), pts = groups.flatMap((g) => cornersOf(g.p)).map(at).concat(nose), near = (axis, i) => { if (!square) return null; const l = (state.grids?.[axis] || []).map((g) => ({ label: g.label, v: g.at - o[i] })).sort((a, b) => Math.abs(a.v) - Math.abs(b.v))[0]; return l && Math.abs(l.v) < 4000 ? l : null; }, gx = near('x', 0), gy = near('y', 1);
  const ext = (i, g) => [Math.min(...pts.map((p) => p[i]), g ? g.v : 0), Math.max(...pts.map((p) => p[i]), g ? g.v : 0)], [x0, x1] = ext(0, gx), [y0, y1] = ext(1, gy), side = Math.min(118, (A0.x1 - A0.x0) * 0.3), room = roomFor(kit, x1 - x0, y1 - y0, { l: 40, r: 24, b: 34, t: 22, side });
  const k = sheetScale('views', Math.max(kit.pickScale(x1 - x0, room.x1 - room.x0), kit.pickScale(y1 - y0, room.y1 - room.y0))), mx = (v) => (room.x0 + room.x1) / 2 + (v - (x0 + x1) / 2) / k, my = (v) => (room.y0 + room.y1) / 2 + (v - (y0 + y1) / 2) / k, L = mx(Math.min(...pts.map((p) => p[0]))), R = mx(Math.max(...pts.map((p) => p[0]))), B = my(Math.min(...pts.map((p) => p[1]))), T = my(Math.max(...pts.map((p) => p[1])));
  S.inView('anchor', () => {
    seenView(X, S, 'anchor', groups.map((g) => g.p), { ...V, win: [x0 - 50, x1 + 50, y0 - 50, y1 + 50], step: k }, mx, my, { line: { w: 0.25 } });
    S.P(nose.map(([a, b]) => [mx(a), my(b)]), AXIS); S.labelFree(t('sheet.st.nosing'), [[mx(0) + 2, my(0), {}], [mx(0) + 2, my(0) + 6, {}], [mx(0) + 2, my(0) - 6, {}]], 2.1);
    for (const g of groups) for (const b of g.on) { const [a, c] = at(b.head), r = Math.max(1.3, b.d / 2 / k + 0.9); S.C([mx(a), my(c)], Math.max(0.5, b.d / 2 / k), { w: 0.25, hole: { d: b.d, rod: true } }); S.P([[mx(a) - r, my(c)], [mx(a) + r, my(c)]], THIN); S.P([[mx(a), my(c) - r], [mx(a), my(c) + r]], THIN); }
    const xs = uniq([0, ...groups.flatMap((g) => g.on.map((b) => at(b.head)[0]))]), ys = uniq([0, ...groups.flatMap((g) => g.on.map((b) => at(b.head)[1]))]), across = Math.abs(u[0] * V.R[0] + u[1] * V.R[1]) > 0.5;
    if (across) { const q = nose.map((p) => p[1]).sort((a, b) => a - b); S.dimV(my(q[0]), my(q[1]), R + 14, R + 2, q[1] - q[0], 'anchor', 1); } else { const q = nose.map((p) => p[0]).sort((a, b) => a - b); S.dimH(mx(q[0]), mx(q[1]), T + 12, T + 2, q[1] - q[0], 'anchor', 1); }
    S.chainH(xs, mx, B - 14, B - 3, -7.5, 'anchor'); S.chainV(ys, my, L - 14, L - 3, -7.5, 'anchor');
    if (gx) { S.P([[mx(gx.v), B - 32], [mx(gx.v), T + 16]], GRID); kit.gridBubble(S, [mx(gx.v), T + 20], gx.label); if (Math.abs(gx.v) > 1) S.dimH(Math.min(mx(gx.v), mx(0)), Math.max(mx(gx.v), mx(0)), B - 29, B - 3, Math.abs(gx.v), 'anchor', gx.v < 0 ? -1 : 1); }
    if (gy) { S.P([[L - 32, my(gy.v)], [R + 20, my(gy.v)]], GRID); kit.gridBubble(S, [L - 36, my(gy.v)], gy.label); if (Math.abs(gy.v) > 1) S.dimV(Math.min(my(gy.v), my(0)), Math.max(my(gy.v), my(0)), L - 29, L - 3, Math.abs(gy.v), 'anchor', gy.v < 0 ? -1 : 1); }
    groups.forEach((g, i) => { const [a, c] = at(g.c); S.mark('mark', g.p.id, [mx(a), my(c)], () => S.labelFree(String(i + 1) + '  ' + (marks.partMark.get(g.p.id) || ''), [[mx(a) + 6, my(c) + 6, {}], [mx(a) + 6, my(c) - 8, {}], [mx(a) - 6, my(c) + 6, { align: 'right' }], [mx(a) - 6, my(c) - 8, { align: 'right' }]], 2.4, [[mx(a), my(c)]])); });
  });
  const x = A0.x1 - side, rows = groups.map((g, i) => [String(i + 1), marks.partMark.get(g.p.id) || '', spotText(state, [...g.c, floor]), g.on.length + ' × Ø' + sizeText(g.on[0].d) + ' x ' + sizeText(g.on[0].length), lenText(Math.round(g.on[0].length - g.on[0].proj - g.on[0].grip)), sizeText(g.on[0].proj)]), from = S.items.length;
  S.T(t('sheet.st.anchors.list'), x, kit.SHEET.h - 34, 2.8, { bold: true }); let y = listOf(S, x, kit.SHEET.h - 39, [['', t('sheet.parts.col.part'), t('sheet.st.anchors.mid'), t('sheet.st.anchors.rods'), t('sheet.st.anchors.in'), t('sheet.st.anchors.over')], ...rows], { right: [4, 5], room: side }) - 4; S.says('anchors', rows, from);
  const said = st.check?.anc?.floor;   // the concrete the strength check was given: what has to be so on site
  for (const s of [t('sheet.st.anchors.grade', { g: rods[0].grade }), t('sheet.st.anchors.note'), said?.ha ? t('sheet.st.anchors.given', { ha: lenText(said.ha) }) + (said.ex && said.ey ? ' ' + t('sheet.st.anchors.edges', { a: lenText(said.ex), b: lenText(said.ey) }) : '') + ' ' + t('sheet.st.anchors.confirm') : t('sheet.st.anchors.check')]) for (const l of wrapTo(s, side, 2.1)) { S.T(l, x, y, 2.1); y -= 3.5; }
  return X.sheet(no, title, S, kit.ratio(k));
}
