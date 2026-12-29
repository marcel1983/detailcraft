/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-roof.js — the roof of a tank, TK-n.5: from above, one half with its plates and the other with its rafters; its edge on the shell, the head of the column and its foot, cut and with their measures and the symbols
 * of their welds; its pieces, and in words how it is put together and what nobody checked. No DOM. The outline over the shell on TK-n.1 is in gen-tank-sheet-roof-view.js.
 *   roofSheet(kit, ctx, g, i) → the sheet, or null for a tank without the steel of a roof      kit, ctx: as gen-sheet.js genSheet          roofSheetId(g) → 'gen:z1:roof' or ''
 * It shows what the form says; how many pieces were changed by hand is told.
 */
import { t } from './i18n.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { drawWeld, weldFrom } from './weld-symbol.js';
import { legsOf } from './tank-settle.js';
import { roofLines, roofFails, roofOpen, weightText } from './tank/roof-words.js';
import { LINE, THIN, HID, AXIS, tankPart, nearest, rows, lines, endsOf, idOf, markOf, weldIn, changed, broken, r1 } from './gen-tank-sheet-kit.js';

const D2R = Math.PI / 180, W = (k, o) => t('sheet.gen.tank.roof.' + k, o), dia = (v) => 'Ø' + sizeText(Math.round(v * 100) / 100), round = (v) => String(Math.round(v * 100) / 100);   // i18n-ignore: a sign
export const roofSheetId = (g) => (g?.kind === 'tank' && g.rec.roof ? `gen:${g.id}:roof` : '');

export function roofSheet(kit, ctx, g, i) {
  if (!roofSheetId(g)) return null; const part = tankPart(ctx.state, g), st = part?.r.stats, P = st?.roof; if (!P) return null;
  const { SHEET, ratio } = kit, rec = g.rec, F = P.frame ?? null, w = SHEET.w, h = SHEET.h, no = 'TK-' + g.id.slice(1), title = W('title', { id: no }), S = kit.sheetBuilder(), ids = idOf(ctx, g), mark = markOf(ctx, g), weld = weldIn(ctx, g), keys = Object.keys(g.made?.w || {}), one = (re) => keys.find((k) => re.test(k) && weld(k));
  kit.frameOfSheet(S); S.T(title + (rec.name ? ' (' + rec.name + ')' : ''), 22, h - 18, 4.2, { bold: true });
  const sym = (key, tip, knee, dir) => { const q = key && weld(key); if (q) drawWeld(S, { tips: [tip], knee, dir, h: 1.8 }, weldFrom(q)); };

  // ---- from above: 0° on the right. The half over the middle shows the plates, the half under it what carries them ----
  const Rs = st.D / 2, half = w * 0.46 - 22, n = sheetScale('views', nearest(2 * P.Rb, Math.min(half - 26, h - 34 - 62 - 34))), cx = 22 + half / 2, cy = h - 44 - P.Rb / n, at = (R, a) => [cx + R / n * Math.cos(a * D2R), cy + R / n * Math.sin(a * D2R)], arc = (R, a, b, o) => { const k = Math.max(2, Math.ceil((b - a) / 4)); S.P(Array.from({ length: k + 1 }, (_, j) => at(R, a + (b - a) * j / k)), o); };
  S.T(W('plan', { s: ratio(n) }), 22, h - 25, 2.8, { bold: true }); S.toView('roof', n); const top = F ? 180 : 360, first = rec.seam + P.step / 2;
  if (F) { arc(P.Rb, 0, 180, LINE); arc(P.cap.r, 0, 180, LINE); arc(Rs, 180, 360, LINE); arc(P.Rb, 180, 360, HID); } else { S.C([cx, cy], P.Rb / n, LINE); S.C([cx, cy], P.cap.r / n, LINE); }
  const across = (R) => Math.asin(Math.min(1, P.lap / 2 / R)) / D2R, mod = (a) => ((a % 360) + 360) % 360, seen = (a) => mod(a) <= top + 1e-6;
  for (let j = 0; j < P.n; j++) {   // each seam: the edge of the upper plate in full, that of the lower one hidden
    const seam = rec.seam + j * P.step, up = j % 2 ? -1 : 1; for (const [s, o] of [[-up, LINE], [up, HID]]) { const a = at(P.Rb, seam + s * across(P.Rb)), b = at(P.cap.r, seam + s * across(P.cap.r)); if (seen(seam)) S.P([a, b], o); }
    const mid = first + j * P.step, low = j % 2 === 0; if (!seen(mid)) continue; P.cuts[low ? 0 : 1].forEach((q, m, all) => { const r0 = P.rm - q[0] * P.cos, r1 = P.rm - q[1] * P.cos, id = ids(`Y${j + 1}.${m + 1}`), words = mark(`Y${j + 1}.${m + 1}`), c = at(Math.min(r0 - 2.5 * n, Math.max((r0 + Math.max(r1, P.cap.r)) / 2, (textWidth(words, 2.2, true) + 1.6) / 2 * n / Math.sin(P.step / 2 * D2R) + 1.2 * n)), mid); if (m < all.length - 1) arc(r1, mid - P.step / 2 + across(r1) * (low ? 1 : -1), mid + P.step / 2 - across(r1) * (low ? 1 : -1), LINE); S.T(words, c[0], c[1] - 0.8, 2.2, { align: 'center', bold: true }); if (id) S.region('part:' + id, [at(r0, mid - P.step / 2), at(r0, mid + P.step / 2), at(r1, mid + P.step / 2), at(r1, mid - P.step / 2)]); });
  }
  if (P.cap.r / n >= 4.6) { const c = at(P.cap.r * 0.45, 90); S.T(mark('YC'), c[0], c[1] - 0.8, 2.2, { align: 'center', bold: true }); }
  if (F) {
    S.P([at(P.Rb + 5 * n, 180), at(P.Rb + 5 * n, 0)], AXIS); let named = 0; const clearOf = (x, tw) => { const d = Math.abs(x - cx) - P.Rb / n, room = tw / 2 + 0.6; return Math.abs(d) < room ? cx + Math.sign(x - cx) * (P.Rb / n + (d < -tw / 4 ? -room : room)) : x; };   // off the lines of the diameter
    for (let j = 0; j < F.n; j++) {
      const a = F.at + j * F.step, d = mod(a); if (d <= 180 + 1e-6) continue; const u = [Math.cos(a * D2R), Math.sin(a * D2R)], p = (r, y) => [cx + (r * u[0] - y * u[1]) / n, cy + (r * u[1] + y * u[0]) / n];
      S.P([p(F.a[0], F.y), p(F.b[0], F.y), p(F.b[0], F.y + F.w), p(F.a[0], F.y + F.w)], { ...THIN, closed: true }); S.P([p(F.a[0], F.y), p(F.b[0], F.y)], LINE); S.P([p(F.ro.pts[0][0], 0), p(F.r, 0)], { w: 0.4 }); const id = ids('X' + (j + 1)); if (id) S.region('part:' + id, [p(F.a[0], 0), p(F.b[0], 0), p(F.b[0], F.y + F.w), p(F.a[0], F.y + F.w)]);
      const e = at(P.Rb + 2 * n, a), f = at(P.Rb + 5 * n, a), words = round(d) + '°', tw = textWidth(words, 2); S.P([e, f], THIN); if (F.step * D2R * P.Rb / n > 7 || named++ % 2 === 0) S.T(words, clearOf(f[0] + Math.sign(u[0]) * Math.min(1, 1.6 * Math.abs(u[0])) * (1 + tw / 2), tw), f[1] + u[1] * 2 - 0.8, 2, { align: 'center' });
    }
    arc(F.crown.r, 180, 360, LINE); arc(F.col.r, 180, 360, HID); const k = Math.max(1, [...Array(F.n).keys()].map((j) => [j + 1, Math.abs(mod(F.at + j * F.step) - 250)]).sort((x, y) => x[1] - y[1])[0][0]), a = F.at + (k - 1) * F.step, r = 0.7 * P.Rb, y = (F.y + F.w) + Math.min(4 * n, F.step * D2R * r / 2), u = [Math.cos(a * D2R), Math.sin(a * D2R)], c = [cx + (r * u[0] - y * u[1]) / n, cy + (r * u[1] + y * u[0]) / n]; S.T(mark('X' + k), c[0], c[1] - 0.8, 2.4, { align: 'center', bold: true });
  } else S.P([at(P.Rb + 5 * n, 180), at(P.Rb + 5 * n, 0)], AXIS);
  for (const a of [90, 270]) S.P([at(P.Rb + 5 * n, a), at(P.Rb + n, a)], AXIS); for (const a of F ? [0, 90, 180] : [0, 90, 180, 270]) { const q = at(P.Rb + 9 * n, a); S.T(a + '°', q[0], q[1] - 0.9, 2.4, { bold: true, align: 'center' }); }
  { const s = one(/^YS/), j = P.n > 2 ? Math.max(1, Math.round(130 / P.step)) : 1, tip = at((P.Rb + P.cap.r) / 2, rec.seam + j * P.step); sym(s, tip, [tip[0] - P.Rb / n * 0.55 - 6, h - 33], -1); }
  const base = cy - P.Rb / n - (F ? 13 : 14); S.dimH(cx - P.Rb / n, cx + P.Rb / n, base, cy - 2, r1(2 * P.Rb), 'roof', 0, null, dia(r1(2 * P.Rb))); S.toView(null);

  // ---- the edge on the shell, cut along a rafter ----
  const right = w * 0.46 + 12, wide = (w - 14 - right) / 2, tall = Math.max(74, (h - 34 - 62) * 0.46), y1 = h - 25, legs = legsOf(part.profileOf(rec.top.sec), rec.top.leg === 'up'), ts = st.courses.at(-1).t, Ri = Rs - ts / 2, Ro = Rs + ts / 2, hi = st.high, view = (x0, z0, x1, z1, ox, oy, rw, rh) => { const k = sheetScale('details', Math.max(nearest(x1 - x0, rw), nearest(z1 - z0, rh))), X = (v) => ox + (v - x0) / k, Z = (v) => oy - (z1 - v) / k, L = (pts, o = LINE) => S.P(pts.map(([a, b]) => [X(a), Z(b)]), o); return { k, X, Z, L, box: (a, b, c, d, o = LINE) => L([[a, c], [b, c], [b, d], [a, d]], { ...o, closed: true }) }; };
  const plate = (V, a, b, up, o = LINE) => { const z = (r) => P.z(r) + up; V.L([[a, z(a)], [b, z(b)], [b, z(b) + P.up], [a, z(a) + P.up]], { ...o, closed: true }); }, rafter = (V, s) => { const n0 = [P.sin, P.cos], c = (e, k) => [s * (e[0] + k * n0[0]), e[1] + k * n0[1]]; return (from, to, cut) => { const q = (k) => [c(from, k), c(to, k)]; for (const k of [-F.h / 2, F.h / 2]) V.L(q(k)); for (const k of [-F.h / 2 + F.S.tf, F.h / 2 - F.S.tf]) V.L(q(k), THIN); V.L([c(from, -F.h / 2), c(from, F.h / 2)]); const e = [c(to, -F.h / 2), c(to, F.h / 2)].map(([a, b]) => [V.X(a), V.Z(b)]); if (cut) broken(S, e[0], e[1], 1); else V.L([c(to, -F.h / 2), c(to, F.h / 2)]); }; }, along = (e, d) => [e[0] - d * P.cos, e[1] + d * P.sin];
  {
    const in0 = F ? F.ro.pts[0][0] - 130 : Ri - 220, low = F ? F.low - 25 : hi - legs.a - 60, out = Math.max(Ro, P.Rb) + 20, z1 = Math.max(P.z(in0) + 2 * P.up, hi + 10) + 5, V = view(in0, low, out, z1, right + 4, y1 - 20, wide - 40, tall - 36), { X, Z } = V; S.T(W('edge', { s: ratio(V.k) }), right, y1, 2.8, { bold: true }); S.toView('roof-edge', V.k);
    V.L([[Ri, low], [Ri, hi], [Ro, hi], [Ro, low]]); broken(S, [X(Ri), Z(low)], [X(Ro), Z(low)], 0.8); const zt = P.top, s = rec.top.turn === 'out' ? 1 : -1, r = s > 0 ? Ro : Ri; V.L([[r, zt - legs.a], [r, zt], [r + s * legs.b, zt], [r + s * legs.b, zt - legs.t], [r + s * legs.t, zt - legs.t], [r + s * legs.t, zt - legs.a]], { ...LINE, closed: true });
    plate(V, P.Rb, in0, 0); plate(V, P.Rb, in0, P.up, HID); const f = P.t; V.L([[P.Rb, zt], [P.Rb + f, zt], [P.Rb, zt + f]], { ...LINE, closed: true, fill: true });
    if (F) { rafter(V, 1)(F.a, [in0, F.a[1] + (F.a[0] - in0) * P.tan], true); V.L(F.ro.pts, { ...HID, closed: true }); for (const q of F.out) S.C([X(q[0]), Z(q[1])], F.hole / 2 / V.k, LINE);
      const zl = F.ro.pts[1][1], zu = F.ro.pts[2][1]; S.dimV(Z(zl), Z(zu), X(out) + 5, X(Ro) + 1, r1(zu - zl), 'roof-edge', 1); S.dimV(Z(zl), Z(hi), X(out) + 13, X(Ro) + 1, r1(hi - zl), 'roof-edge', 1); S.dimH(X(F.ro.pts[0][0]), X(Ri), Z(low) - 5, Z(zl) - 1, r1(Ri - F.ro.pts[0][0]), 'roof-edge', 1); sym('XV1', [X(Ri), Z(zl + (zu - zl) * 0.3)], [X(in0) + 5, Z(low) - 5], -1); S.T(`${W('clip')} ${mark('XO1')}`, X(in0) + 1, Z(low) - 12, 2); S.T(W('bolts', { n: 2, d: dia(F.d), hole: dia(F.hole) }), X(in0) + 1, Z(low) - 15.4, 2); }
    sym(one(/^YE\d*[13579]\./) || one(/^YE/), [X(P.Rb + f / 2), Z(zt + f / 2)], [X(P.Rb) + 5, Z(z1) + 6], 1); S.dimH(X(s > 0 ? P.Rb : Ri), X(s > 0 ? Ro + legs.b : P.Rb), Z(z1) + 3 + (s > 0 ? 10 : 0), Z(zt + 2 * P.up) + 1, r1(Math.abs(s > 0 ? Ro + legs.b - P.Rb : P.Rb - Ri)), 'roof-edge', 1); S.toView(null);
  }
  // ---- the middle: the cap over the plates, and the head of the column ----
  {
    const rc = P.cap.r, e = F ? Math.max(F.crown.r + 90, rc + 60) : rc + 160, low = F ? (F.gus ? F.gus.pts[3][1] : F.col.z1) - 45 : P.z(e) - 40, z1 = P.z(P.cap.tip) + 3 * P.up + 5, x0 = right + wide, V = view(-e, low, e, z1, x0 + 14, y1 - 20, wide - 34, tall - 36), { X, Z } = V; S.T(W('head', { s: ratio(V.k) }), x0, y1, 2.8, { bold: true }); S.toView('roof-head', V.k);
    for (const s of [-1, 1]) { const Q = { ...V, L: (pts, o) => V.L(pts.map(([a, b]) => [s * a, b]), o) }; plate(Q, P.ri, e, 0); plate(Q, P.ri, e, P.up, HID); plate(Q, P.cap.tip, rc, 2 * P.up); if (F) { rafter(V, s)(F.b, [e, F.b[1] - (e - F.b[0]) * P.tan], true); V.L(F.ri.pts.map(([a, b]) => [s * a, b]), { ...HID, closed: true }); for (const q of F.inn) S.C([X(s * q[0]), Z(q[1])], F.hole / 2 / V.k, LINE); if (F.gus) V.L(F.gus.pts.map(([a, b]) => [s * a, b]), { ...LINE, closed: true }); } }
    V.L([[0, z1 + 15], [0, low - 10]], AXIS); S.dimH(X(-rc), X(rc), Z(z1) + 5, Z(P.z(rc) + 3 * P.up) + 1, 2 * rc, 'roof-head', 0, null, dia(2 * rc)); S.T(mark('YC'), X(rc) + 3, Z(z1) + 4.2, 2.2, { bold: true });   // here also where it has no room from above
    sym(one(/^YR/), [X(-rc), Z(P.z(rc) + 2 * P.up)], [X(-rc) - 6, Z(z1) + 11], -1);
    if (F) { const C = F.crown, zc = C.z; V.box(-C.r, C.r, zc - C.t, zc); V.L([[-F.col.r, zc - C.t], [-F.col.r, low]]); V.L([[F.col.r, zc - C.t], [F.col.r, low]]); broken(S, [X(-F.col.r), Z(low)], [X(F.col.r), Z(low)], 1); S.dimH(X(-C.r), X(C.r), Z(low) - 5, Z(zc - C.t) - 1, 2 * C.r, 'roof-head', 0, null, dia(2 * C.r)); sym('XC1', [X(F.ri.pts[1][0]), Z(zc)], [X(e) - 2, Z(low) + 2], 1); sym('ZS1', [X(F.col.r), Z(zc - C.t)], [X(F.col.r) + 8, Z(low) - 9], 1); if (F.gus) sym('ZV1.1', [X(-(F.gus.pts[1][0] + F.gus.pts[0][0]) / 2), Z(zc - C.t)], [X(-e) + 4, Z(low) - 9], -1);
      S.T([[W('crown'), 'ZT'], [W('clip'), 'XI1'], ...(F.gus ? [[W('rib'), 'ZG1']] : [])].map(([a, k]) => `${a} ${mark(k)}`).join(', '), X(-e) - 8, Z(low) - 17, 2); }
    S.toView(null);
  }
  // ---- the foot of the column ----
  let ty = y1 - tall - 6; const lost = []; if (F) {
    const G = F.guide, wh = F.wear.w / 2, z0 = F.wear.z, lw = F.load.w / 2, e = wh + 40, low = z0 - (st.bottom?.t ?? 6) - 6, z1 = z0 + F.wear.t + G.h + 60, V = view(-e, low, e, z1, right + 10, ty - 14, wide - 40, tall - 40), { X, Z } = V, zw = z0 + F.wear.t; S.T(W('foot', { s: ratio(V.k) }), right, ty, 2.8, { bold: true }); S.toView('roof-foot', V.k);
    V.L([[-e, z0], [e, z0]]); V.L([[-e, z0 - st.bottom.t], [e, z0 - st.bottom.t]]); V.box(-wh, wh, z0, zw); V.box(-lw, lw, zw, zw + F.load.t); for (const s of [-1, 1]) { const a = s * (lw + G.gap), b = s * (lw + G.gap + G.t); V.box(Math.min(a, b), Math.max(a, b), zw, zw + G.h); V.L([[s * F.col.r, zw + F.load.t], [s * F.col.r, z1]]); } V.box(-G.w / 2, G.w / 2, zw, zw + G.h, HID); broken(S, [X(-F.col.r), Z(z1)], [X(F.col.r), Z(z1)], 1); V.L([[0, z1 + 15], [0, low - 5]], AXIS);
    S.dimH(X(-wh), X(wh), Z(low) - 11, Z(low) - 1, 2 * wh, 'roof-foot', 0); S.dimH(X(-lw), X(lw), Z(low) - 5, Z(low) - 1, 2 * lw, 'roof-foot', 0); S.dimV(Z(zw), Z(zw + G.h), X(e) + 5, X(wh) + 1, G.h, 'roof-foot', 1); S.dimV(Z(zw + F.load.t), Z(zw + F.load.t + G.lift), X(e) + 12, X(wh) + 1, r1(G.lift), 'roof-foot', 1);
    sym(one(/^ZF/), [X(-wh), Z(z0 + F.wear.t / 2)], [X(-wh) - 6, Z(z0) + 9], -1); sym('ZU1', [X(lw + G.gap + G.t), Z(zw)], [X(lw + G.gap + G.t) + 7, Z(zw + G.h) + 5], 1); sym('ZS2', [X(-F.col.r), Z(zw + F.load.t)], [X(-F.col.r) - 5, Math.max(Z(z1) + 8, Z(z0) + 18.5)], -1);
    const said = [`${W('load')} ${mark('ZL')}, ${W('wear')} ${mark('ZW')}, ${W('guide')} ${mark('ZA1')}`, W('loose')], q = lines(S, right, Z(low) - 17, wide - 4, said, { h: 2, gap: 0.3, floor: 60 }); if (q.left) lost.push(...said.slice(-q.left));   // no room under the foot: among the notes S.toView(null);
  }
  // ---- its pieces ----
  const from = S.items.length, tx = F ? right + wide : right, room = F ? wide - 2 : 2 * wide - 4, by = new Map(), put = (key, name, size, steel, kg) => { const m = mark(key), k = m + '|' + name; const had = by.get(k) || by.set(k, { m, name, size, steel, n: 0 }).get(k); had.n++; };
  for (let a = 0; a < P.n; a++) P.cuts[a % 2].forEach((_, m) => put(`Y${a + 1}.${m + 1}`, 'tank-roof', [sizeText(P.t), ...P.sizes[a % 2][m].map((v) => lenText(Math.ceil(v)))].join(' x '), rec.roof.mat)); put('YC', 'tank-cap', `${sizeText(P.t)} x ${dia(P.cap.d)}`, rec.roof.mat);   // i18n-ignore: a size
  if (F) { const f = rec.roof.frame, sq = (a, ...b) => [sizeText(r1(a)), ...b.map((v) => lenText(r1(v)))].join(' x '), box = (pts) => [0, 1].map((k) => Math.max(...pts.map((q) => q[k])) - Math.min(...pts.map((q) => q[k]))); for (let j = 1; j <= F.n; j++) { put('X' + j, 'tank-rafter', `${F.sec} x ${lenText(F.L)}`, f.mat); put('XO' + j, 'tank-rafter-clip', sq(F.ro.t, ...box(F.ro.pts)), f.mat); put('XI' + j, 'tank-rafter-clip', sq(F.ri.t, ...box(F.ri.pts)), f.mat); }
    put('ZC', 'tank-column', `${F.col.sec} x ${lenText(r1(F.col.L))}`, f.colMat); put('ZT', 'tank-crown', `${sizeText(F.crown.t)} x ${dia(2 * F.crown.r)}`, f.mat); for (let j = 1; j <= (F.gus?.n ?? 0); j++) put('ZG' + j, 'tank-crown-rib', sq(F.gus.t, ...box(F.gus.pts)), f.mat); put('ZL', 'tank-column-base', sq(F.load.t, F.load.w, F.load.w), f.mat); put('ZW', 'tank-wear', sq(F.wear.t, F.wear.w, F.wear.w), f.mat); for (let j = 1; j <= 4; j++) put('ZA' + j, 'tank-guide', sq(F.guide.t, F.guide.w, F.guide.h), f.mat); }
  const heads = ['mark', 'qty', 'what', 'size', 'steel'].map((q) => t('sheet.gen.tank.anchor.col.' + q)), list = [...by.values()].map((q) => [q.m, String(q.n), t('gen.name.' + q.name), q.size, q.steel]), full = endsOf(heads, list, { h: 2, air: 2.6 }), k = Math.min(1, room / full.at(-1)); if (!F) ty += 2; S.T(W('pieces'), tx, ty, 2.8, { bold: true }); const yp = rows(S, tx, ty - 5, heads, list, full.map((v) => v * k), 2 * k, Math.max(2.8, 3.6 * k)); S.T(F ? W('bolts-all', { n: 4 * F.n, d: dia(F.d) }) : '', tx, yp - 1, 2);

  // ---- how it is put together, and what nobody checked ----
  const bad = roofFails(P, rec.units, t).map(([, s]) => s), hand = changed(ctx.state, g), own = new Set(['foot-lap', 'foot-seam', 'clip-seam', 'clip-near', 'wet'].map((q) => 'tank-roof-' + q)), told = [...bad, ...lost, ...part.r.problems.filter((q) => own.has(q.code)).map((q) => t('gen.prob.' + q.code, q.fills)), ...(F ? [t('gen.tank.calc.open.roof-frame') + '.'] : [t('gen.tank.calc.open.roof-none') + '.']), ...roofOpen(P, rec.units, t), ...roofLines(P, rec, t).map(([, a, b]) => a + ': ' + b), W('note.press'), ...(F ? [W('note.free'), W('note.at', { n: F.n, a: round(F.at), step: round(F.step) })] : []), W('note.cap', { d: dia(2 * P.cap.tip) }), W('note.flat'), W('note.later'), weightText(P, rec, t), ...(hand ? [t('sheet.gen.tank.note.hand', { n: hand })] : [])].filter(Boolean);
  const ny = base - 9, l0 = Math.min(right - 22 - 6, w - 10 - 160 - 22 - 4); S.T(t('sheet.notes'), 22, ny, 2.6, { bold: true }); const l = lines(S, 22, ny - 4.4, l0, told, { h: 2, gap: 0.5, floor: 14 }); if (l.left) S.T(t('sheet.gen.tank.more-notes', { n: l.left }), 22, 11.4, 1.9, { bold: true });
  S.says('roof', [list, told], from); return { id: roofSheetId(g), kind: 'gen', title, subtitle: W('sub'), number: no + '.5', scale: t('sheet.gen.tank.as-shown'), S, sortKey: i };
}
