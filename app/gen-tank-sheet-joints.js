/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-joints.js — the joints of a tank's shell cut through, enlarged, with the symbol of their weld as the model has it (weld-symbol.js): for the sheet TK-n.2 (gen-tank-sheet-shell.js). No DOM.
 * What is drawn is what the record holds: gap, bevel, land and the side it opens to. In a cut of a level seam, of the top angle and of a ring the OUTSIDE of the tank is on the right; in one of an upright seam it is up.
 *
 *   shellJoints(part, rec, { state, built, g }) → [{ id 'V' | 'H' | 'T' | 'G', title, at: { a, z } (one of them on the unrolled shell), draw(S, call, [x, y], ratio) }]      call: its letter; x, y: the upper left corner of a cell of CELL; ratio(n) → '1:n'
 *   CELL [w, h]
 */
import { t } from './i18n.js';
import { lenText, sizeText, dimStyle } from './dim-style.js';
import { bevelOf } from './gen-shell.js';
import { legsOf, ringLegs } from './tank-settle.js';
import { drawWeld, weldFrom } from './weld-symbol.js';
import { sheetScale } from './sheet-context.js';
import { LINE, THIN, broken, lift, nearest, deg, weldIn, wrapTo } from './gen-tank-sheet-kit.js';

export const CELL = [88, 60];
const D2R = Math.PI / 180, W = (k) => t('sheet.gen.tank.' + k);

export function shellJoints({ r, U, profileOf }, rec, ctx, g) {
  const out = [], find = weldIn(ctx, g), first = (re) => { const q = r.welds.find((w) => re.test(w.key) && !w.maybe); return q ? find(q.key) : null; }, ts = U.courses.map((c) => c.t);
  const symbol = (S, w, tip, knee, dir) => { if (w) drawWeld(S, { tips: [tip], knee, dir, h: 2 }, weldFrom(w)); else S.T(W('no-weld'), knee[0], knee[1], 2.1, { align: dir < 0 ? 'right' : 'left' }); };
  /** The frame of a cut: its title and a pen in millimeters of the steel round the point c of the paper. */
  const cell = (S, id, title, [x, y], n, ratio, c) => { S.T(`${title} (${ratio(n)})`, x, y, 2.6, { bold: true }); S.toView('joint-' + id, n); const at = ([u, v]) => [c[0] + u / n, c[1] + v / n]; return { at, P: (pts, o = LINE) => S.P(pts.map(at), o), fill: (pts) => S.P(pts.map(at), { ...LINE, closed: true, fill: true }) }; };
  const prep = (S, x, y, j, bev) => { wrapTo(bev ? t('sheet.gen.tank.prep.v', { a: deg(j.bev), f: sizeText(j.face), side: W('from.' + j.side) }) : W('prep.square'), CELL[0] - 6, 2).forEach((l, i) => S.T(l, x, y - i * 3.1, 2)); };

  // ---- upright: seen from above ----
  { const c = U.courses.reduce((p, q) => (q.t > p.t ? q : p)), s = c.seams[Math.floor(c.seams.length * 0.4)];
    out.push({ id: 'V', title: t('sheet.gen.tank.upright', { n: c.n }), at: { a: s.a, z: c.z0 + (c.z1 - c.z0) * 0.3 }, draw(S, call, [x, y], ratio) {
      const T = c.t, j = rec.vj, bev = bevelOf(j, T), n = sheetScale('details', nearest(T, 10)), cx = x + 42, cz = y - 29, H = T / 2 / n, F = 27, { P } = cell(S, 'V', call + '.  ' + this.title, [x, y], n, ratio, [cx, cz]), s = j.side === 'out' ? 1 : -1, h = j.gap / 2, run = bev ? (T - j.face) * Math.tan(j.bev * D2R) : 0;
      for (const q of [-1, 1]) { P([[q * F * n, -s * T / 2], [q * h, -s * T / 2], ...(bev ? [[q * h, s * (-T / 2 + j.face)]] : []), [q * (h + run), s * T / 2], [q * F * n, s * T / 2]]); broken(S, [cx + q * F, cz - H], [cx + q * F, cz + H]); }
      S.T(W('outside'), cx - F + 2, cz + H + 2, 2.1); S.T(W('inside'), cx - F + 2, cz - H - 3.6, 2.1);
      symbol(S, first(new RegExp(`^S${c.n}\\.`)), [cx, cz + s * H], [cx + 7, cz + s * (H + (s > 0 ? 11 : 8))], 1);
      S.dimV(cz - H, cz + H, cx - F - 6, cx - F - 1.5, T, 'joint-V', 1, null, sizeText(T)); lift(S, 'v'); if (j.gap) { S.dimH(cx - h / n, cx + h / n, cz - s * (H + 7), cz - s * H, j.gap, 'joint-V', 1, null, sizeText(j.gap)); lift(S, 'h'); } S.toView(null); prep(S, x, y - 51.5, j, bev);
    } }); }

  // ---- level: cut upright; the pair whose plates differ most ----
  if (U.courses.length > 1) { let i = 1; for (let k = 1; k < ts.length; k++) if (Math.abs(ts[k] - ts[k - 1]) > Math.abs(ts[i] - ts[i - 1]) + 0.01) i = k; const lo = U.courses[i - 1], hi = U.courses[i];
    out.push({ id: 'H', title: t('sheet.gen.tank.level', { a: lo.n, b: hi.n }), at: { a: hi.seams[0].a + U.step * (U.n > 1 ? Math.floor(U.n * 0.55) + 0.25 : 0.25), z: lo.z1 }, draw(S, call, [x, y], ratio) {
      const j = rec.hj, big = Math.max(lo.t, hi.t), n = sheetScale('details', nearest(big, 10)), cx = x + 34, cz = y - 26, F = 15, { P } = cell(S, 'H', call + '.  ' + this.title, [x, y], n, ratio, [cx, cz]), s = j.side === 'out' ? 1 : -1, any = bevelOf(j, big);
      for (const [T, q] of [[hi.t, 1], [lo.t, -1]]) { const bev = bevelOf(j, T), z = q * j.gap / 2, run = bev ? (T - j.face) * Math.tan(j.bev * D2R) : 0; P([[-s * T / 2, q * F * n], [-s * T / 2, z], ...(bev ? [[-s * (T / 2 - j.face), z]] : []), [s * T / 2, z + q * run], [s * T / 2, q * F * n]]); broken(S, [cx - T / 2 / n, cz + q * F], [cx + T / 2 / n, cz + q * F]); S.dimH(cx - T / 2 / n, cx + T / 2 / n, cz + q * (F + 4.5 + 1.4 * (dimStyle().h - 2.2)), cz + q * (F + 1.5), T, 'joint-H', 1, null, sizeText(T)); lift(S, 'h'); }
      S.T(W('outside'), cx + big / 2 / n + 3, cz - 11, 2.1); S.T(W('inside'), cx - big / 2 / n - 3, cz - 11, 2.1, { align: 'right' });
      symbol(S, first(new RegExp(`^J${i}\\.`)), [cx + s * Math.min(lo.t, hi.t) / 2 / n, cz], [cx + s * (big / 2 / n + 8), cz + 8], s);
      if (j.gap) { S.dimV(cz - j.gap / 2 / n, cz + j.gap / 2 / n, cx - s * (big / 2 / n + 8), cx - s * big / 2 / n, j.gap, 'joint-H', 1, null, sizeText(j.gap)); lift(S, 'v'); } S.toView(null); prep(S, x, y - 51.5, j, any);
    } }); }

  // ---- the angle at the top ----
  const T = rec.top, P0 = T && profileOf(T.sec), L = P0 && legsOf(P0, T.leg === 'up'), t1 = ts.at(-1);
  if (L) out.push({ id: 'T', title: t('sheet.gen.tank.top', { sec: T.sec }), at: { a: U.courses.at(-1).seams[0].a + U.step * 0.4, z: U.top.z }, draw(S, call, [x, y], ratio) {
    const n = sheetScale('details', nearest(Math.max(L.a, L.b), 30)), s = T.turn === 'out' ? 1 : -1, cx = x + 40, cz = y - 11 - T.weld / n, { P, fill, at } = cell(S, 'T', call + '.  ' + this.title, [x, y], n, ratio, [cx, cz]), f = s * t1 / 2, top = T.weld, toe = top - L.a, low = toe - 9 * n, w = T.weld;
    P([[-t1 / 2, low], [-t1 / 2, 0], [t1 / 2, 0], [t1 / 2, low]]); broken(S, at([-t1 / 2, low]), at([t1 / 2, low]));
    P([[f, toe], [f, top], [f + s * L.b, top], [f + s * L.b, top - L.t], [f + s * L.t, top - L.t], [f + s * L.t, toe]], { ...LINE, closed: true }); fill([[f, 0], [f - s * w, 0], [f, w]]); fill([[f, toe], [f + s * w, toe], [f, toe - w]]);
    const a = at([f - s * w / 2, w / 2]), b = at([f + s * w / 2, toe - w / 2]); symbol(S, first(/^TA/), a, [a[0] - s * 10, a[1] - 9], -s); symbol(S, first(/^TB/), b, [b[0] + s * 9, b[1] - 6], s);
    S.dimV(at([0, 0])[1], at([0, top])[1], cx + s * (L.b / n + t1 / 2 / n + 7), at([f + s * L.b, 0])[0], top, 'joint-T', -1, null, sizeText(top)); lift(S, 'v'); S.T(W('outside'), cx + 5, at([0, low])[1] - 4.6, 2.1); S.T(W('inside'), cx - 5, at([0, low])[1] - 4.6, 2.1, { align: 'right' }); S.toView(null);
  } });

  // ---- a stiffening ring ----
  const G = rec.rings, Q = G && profileOf(G.sec), R = Q && ringLegs(Q);
  if (R) { const z = G.at[0], c = U.courses.find((q) => z < q.z1) || U.courses.at(-1); out.push({ id: 'G', title: t('sheet.gen.tank.ringcut', { sec: G.sec }), at: { a: c.seams[0].a + U.step * (U.n > 2 ? 1.6 : 0.6), z }, draw(S, call, [x, y], ratio) {
    const n = sheetScale('details', nearest(Math.max(R.a, R.b), 26)), cx = x + 32, cz = y - 17, { P, fill, at } = cell(S, 'G', call + '.  ' + this.title, [x, y], n, ratio, [cx, cz]), f = c.t / 2, w = G.weld, end = R.a / n + 9;
    for (const q of [-1, 1]) P([[q * c.t / 2, 11 * n], [q * c.t / 2, -end * n]]); broken(S, at([-c.t / 2, 11 * n]), at([c.t / 2, 11 * n])); broken(S, at([-c.t / 2, -end * n]), at([c.t / 2, -end * n]));
    P([[f, 0], [f + R.b, 0], [f + R.b, -R.a], [f + R.b - R.t, -R.a], [f + R.b - R.t, -R.t], [f, -R.t]], { ...LINE, closed: true }); fill([[f, 0], [f + w, 0], [f, w]]); fill([[f, -R.t], [f + w, -R.t], [f, -R.t - w]]);
    const a = at([f + w / 2, w / 2]), b = at([f + w / 2, -R.t - w / 2]); symbol(S, first(/^GA/), a, [a[0] + 8, a[1] + 8], 1); symbol(S, first(/^GB/), b, [b[0] + 5, cz - R.a / n - 6], 1);
    S.T(W('outside'), cx + 5, cz - end - 4.6, 2.1); S.T(W('inside'), cx - 5, cz - end - 4.6, 2.1, { align: 'right' }); S.toView(null); S.T(t('sheet.gen.tank.ringface', { list: G.at.map((q) => lenText(q)).join(', ') }), x, y - 53, 2);
  } }); }
  return out;
}
