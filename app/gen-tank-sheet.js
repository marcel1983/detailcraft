/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet.js — the general sheet of a tank, TK-n.1: elevation, plan with its orientation in degrees, what was given and by whom, the courses with the thickness each one needs, weights, capacity, notes and what
 * nobody checked. No DOM. The other sheets: gen-tank-sheet-shell.js (the shell unrolled, TK-n.2), gen-tank-sheet-bottom.js (the bottom, TK-n.3).
 *   generalSheet(kit, ctx, g, i) → the sheet, or null when the form cannot be made        kit, ctx as gen-sheet.js genSheet
 *   tankSheetsOf(g) → ['general', 'shell'] for a tank: what drawings.js asks for before the sheet of the bottom        sheetOfTank(kit, ctx, g, what, i) → its sheets
 */
import { t } from './i18n.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { textWidth } from './pdf.js';
import { wordsOf } from './tank-data.js';
import { northSign } from './sheet-dir.js';
import { shellSheets } from './gen-tank-sheet-shell.js';
import { openElevation, openPlan, openFar } from './gen-tank-sheet-open.js';
import { roofElevation, roofHigh, roofNamed } from './gen-tank-sheet-roof-view.js';
import { LINE, THIN, HID, AXIS, chain, has, tankPart, nearest, rows, lines, endsOf, wrapTo, wordBox, free, idOf, changed, deg, r1 } from './gen-tank-sheet-kit.js';

const D2R = Math.PI / 180, W = (k, o) => t('sheet.gen.tank.' + k, o), LOW = 58;
export const tankSheetsOf = (g) => (g?.kind === 'tank' ? ['general', 'shell'] : []);
export const sheetOfTank = (kit, ctx, g, what, i) => (what === 'shell' ? shellSheets(kit, ctx, g, i) : generalSheet(kit, ctx, g, i));

export function generalSheet(kit, ctx, g, i) {
  const part = tankPart(ctx.state, g); if (!part) return null; const { SHEET, ratio } = kit, { r, U } = part, st = r.stats, rec = g.rec, w = SHEET.w, h = SHEET.h, no = 'TK-' + g.id.slice(1), title = W('general', { id: no }), S = kit.sheetBuilder(), ids = idOf(ctx, g);
  kit.frameOfSheet(S); S.T(title + (rec.name ? ' (' + rec.name + ')' : ''), 22, h - 18, 4.2, { bold: true });
  // ---- how much room each has: the words on the right as wide as they need, the two views beside each other in what is left ----
  const D = wordsOf(rec, r), courses = D.courses, cEnds = endsOf(courses.heads, courses.rows, { h: 2, air: 2.2 }), colW = Math.max(118, Math.min(cEnds.at(-1), w * 0.45)), rx = w - 14 - colW, high = Math.max(U.high, U.top?.z || 0, roofHigh(st)), low = st.ring ? st.ring.t : st.bottom ? st.bottom.t : 0;
  const t1 = U.courses[0].t, Ro = st.D / 2 + t1 / 2, far = Math.max(st.across ? st.across.Ro ?? st.across.R : Ro, U.rings.length ? Ro + part.profileOf(rec.rings.sec).depth : 0, st.chairs ? Ro + st.chairs.size.b : 0, openFar(st)), named = [...U.rings.map((q) => [q.z, `${rec.rings.sec}  ${lenText(r1(q.z))}`]), ...(U.top ? [[U.top.z, rec.top.sec]] : []), ...(st.level !== null && st.level !== undefined ? [[st.level, W('liquid', { h: lenText(st.level) }), true]] : []), ...roofNamed(st)].sort((a, b) => a[0] - b[0]);
  const says = Math.max(0, ...named.map(([, q]) => textWidth(q, 2))), left = rx - 22 - 6, n = sheetScale('views', Math.max(nearest(4 * far, left - 24 - 6 - says - 14 - 14), nearest(high, h - 38 - LOW - 74), nearest(2 * far, h - 38 - LOW - 60)));
  const ex = 22 + 24 + far / n, top = h - 38, ey = top - high / n, X = (x) => ex + x / n, Z = (z) => ey + z / n;

  // ---- elevation: 180° on the left, 0° on the right ----
  S.T(W('elevation', { s: ratio(n) }), 22, h - 25, 2.8, { bold: true }); S.toView('elevation', n);
  for (const c of U.courses) {
    const R = st.D / 2 + c.t / 2; S.P([[X(-R), Z(c.z0)], [X(-R), Z(c.z1)], [X(R), Z(c.z1)], [X(R), Z(c.z0)]], { ...LINE, closed: true });
    for (const s of c.seams) if (s.a >= 180 - 1e-6 && s.a < 360) { const x = R * Math.cos(s.a * D2R); if (Math.abs(x) < R - 1) S.P([[X(x), Z(c.z0)], [X(x), Z(c.z1)]], THIN); }
    for (const p of c.plates) { const a = ((p.from + p.to) / 2 % 360) * D2R, id = ids(p.key); if (id && Math.sin(a) < 0) S.region('part:' + id, [[X(Math.cos(p.from * D2R) * R), Z(c.z0)], [X(Math.cos(p.to * D2R) * R), Z(c.z1)]]); }
  }
  for (const [R, z0, z1] of plates(st)) S.P([[X(-R), Z(z0)], [X(R), Z(z0)], [X(R), Z(z1)], [X(-R), Z(z1)]], { ...LINE, closed: true });
  for (const [q, sec, b] of [...U.rings.map((q) => [q, rec.rings.sec, 0]), ...(U.top ? [[U.top, rec.top.sec, rec.top.leg === 'up' ? 1 : 0]] : [])]) { const P = part.profileOf(sec), inside = q === U.top && !q.out, wide = q === U.top ? (b ? P.width : P.depth) : Math.max(P.width, P.depth), c = U.courses.find((k) => q.z <= k.z1 + 1e-6) || U.courses.at(-1), R = st.D / 2 + c.t / 2 + (inside ? 0 : wide); if (!inside) S.P([[X(-R), Z(q.low)], [X(R), Z(q.low)], [X(R), Z(q.z)], [X(-R), Z(q.z)]], { ...LINE, closed: true }); else S.P([[X(-R), Z(q.z)], [X(R), Z(q.z)]], LINE); }
  S.P([[ex, Z(-low) - 2], [ex, Z(high) + 4]], AXIS);
  const zs = [0, ...U.courses.map((c) => c.z1)], dx = X(-far) - 7; if (chain(zs, (v) => v / n)) S.chainV(zs, Z, dx, X(-far) - 1.5, -6, 'elevation'); else S.dimV(Z(0), Z(U.high), dx, X(-far) - 1.5, U.high, 'elevation', 1);   // no room between its ends: over them
  S.dimH(X(-Ro), X(Ro), Z(-low) - 8, Z(-low) - 1, r1(2 * Ro), 'elevation', 0, null, 'Ø' + lenText(r1(2 * Ro)) + ' ' + W('at.out'));
  // the level of the liquid and the angles, by their height, at the right
  let was = -Infinity;
  for (const [z, s, wet] of named) { const y = Math.max(Z(z), was + 3.2); was = y; const x = X(far); S.P([[x + 0.8, Z(z)], [x + 3, Z(z)], [x + 5, y]], { w: 0.13 }); S.T(s, x + 5.6, y - 0.7, 2); if (wet) { S.P([[X(-Ro) + 1, Z(z)], [X(Ro) - 1, Z(z)]], HID); const q = X(Ro * 0.62); S.P([[q - 1.3, Z(z) + 2.2], [q + 1.3, Z(z) + 2.2], [q, Z(z)]], { ...THIN, closed: true }); } }
  S.toView(null);

  // the anchors and their chairs, small: their own sheet shows them
  const Q = st.chairs, turns = Q ? Array.from({ length: Q.n }, (_, j) => (Q.at + j * 360 / Q.n) * D2R) : []; for (const a of turns) if (Math.sin(a) < 1e-6) { const x = Math.cos(a) * (Ro + Q.size.e), b = Math.max(3, Q.size.a / 2 * Math.abs(Math.sin(a)) + Q.size.b / 2 * Math.abs(Math.cos(a))); S.P([[X(x - b), Z(0)], [X(x + b), Z(0)], [X(x + b), Z(Q.size.h)], [X(x - b), Z(Q.size.h)]], { ...THIN, closed: true }); S.P([[X(x), Z(Q.size.h)], [X(x), Z(Q.size.h + Q.size.proj)]], THIN); }

  if (st.open) { S.toView('elevation', n); openElevation(S, st, { X, Z }); S.toView(null); }

  if (st.roof) { S.toView('elevation', n); roofElevation(S, st, { X, Z }); S.toView(null); }

  // ---- plan: 0° on the right, counterclockwise ----
  const cx = ex + far / n + 6 + says + 14 + far / n, cy = top - far / n - 2;
  S.T(W('plan', { s: ratio(n) }), cx - far / n - 8, h - 25, 2.8, { bold: true }); S.toView('plan', n); const at = (R, a) => [cx + R / n * Math.cos(a * D2R), cy + R / n * Math.sin(a * D2R)];
  S.C([cx, cy], Ro / n, LINE); S.C([cx, cy], (st.D / 2 - t1 / 2) / n, THIN); if (st.across) { S.C([cx, cy], (st.across.Ro ?? st.across.R) / n, LINE); if (st.across.Ri) S.C([cx, cy], st.across.R / n, THIN); } for (const a of U.base) S.P([at(st.across.R, a), at(st.across.Ro, a)], LINE);
  for (const a of turns) { const b = Q.size.a / 2 / Ro / D2R, g0 = a / D2R; S.P([at(Ro, g0 - b), at(Ro + Q.size.b, g0 - b), at(Ro + Q.size.b, g0 + b), at(Ro, g0 + b)], THIN); } for (const s of U.courses[0].seams) S.P([at(Ro - 2.4 * n, s.a), at(Ro + 0.6 * n, s.a)], { w: 0.5 });
  for (let a = 0; a < 360; a += 10) { const R = far + 1.2 * n; S.P([at(R, a), at(R + (a % 90 === 0 ? 3 : a % 30 === 0 ? 2 : 1) * n, a)], a % 90 === 0 ? LINE : THIN); if (a % 30 === 0) { const q = at(far + 7.6 * n, a); S.T(a + '°', q[0], q[1] - 0.8, a ? 2.1 : 2.6, { align: 'center', bold: a % 90 === 0 }); } }
  S.P([at(far, 180), at(far, 0)], AXIS); S.P([at(far, 270), at(far, 90)], AXIS); S.P([at(Ro * 0.5, 0), at(Ro * 0.72, 0)], LINE); S.P([at(Ro * 0.72, 0), [at(Ro * 0.72, 0)[0] - 2.2, cy + 0.9], [at(Ro * 0.72, 0)[0] - 2.2, cy - 0.9]], { ...LINE, closed: true, fill: true });
  openPlan(S, st, { at, n });
  // north, turned with the plan: 0° of the tank lies level on the sheet however it stands in the model
  const said = ctx.state.sheetSetup?.north, sign = northSign(said), turn = -rec.angle * D2R, spin = ([x, y]) => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  if (Ro / n > 26) {
    // the letters stay upright while the arrow turns: out along it until they are clear of the sign. And the sign goes where nothing of the plan is in its way
    const signAt = ([nx, ny]) => { const items = sign.items.filter((q) => !q.s).map((q) => (q.pts ? { k: 'path', pts: q.pts.map((p) => { const v = spin(p); return [nx + v[0], ny + v[1]]; }), closed: true, o: q.o } : { k: 'circle', c: [nx, ny], r: q.r, o: q.o }));
      for (const q of sign.items.filter((v) => v.s)) { const v = spin([q.x, q.y + 0.36 * q.h]), out = Math.hypot(...v), it = (d) => ({ k: 'text', s: q.s, x: nx + v[0] / out * d, y: ny + v[1] / out * d - 0.36 * q.h, h: q.h, bold: true, align: 'center' }); let d = out; while (d < out + 12 && !free({ items }, wordBox(it(d), 0.3))) d += 0.2; items.push(it(d)); } return items; };
    const tries = [[-0.42, 0.4], [-0.35, 0.33], [-0.28, 0.28], [-0.35, -0.33], [0.35, 0.33], [0.35, -0.33], [-0.5, 0.45]].map(([a, b]) => signAt([cx + Ro / n * a, cy + Ro / n * b])), clear = (l) => l.every((q) => free(S, q.k === 'text' ? wordBox(q) : q.k === 'circle' ? { x0: q.c[0] - q.r - 1.5, x1: q.c[0] + q.r + 1.5, y0: q.c[1] - q.r - 1.5, y1: q.c[1] + q.r + 1.5 } : { x0: q.pts[0][0], x1: q.pts[0][0], y0: q.pts[0][1], y1: q.pts[0][1] }));
    for (const q of tries.find(clear) || tries[0]) if (q.k === 'path') S.P(q.pts, q.o); else if (q.k === 'circle') S.C(q.c, q.r, q.o); else S.T(q.s, q.x, q.y, q.h, { bold: true, align: 'center' });
  }
  S.toView(null); const under = Math.min(Z(-low) - 14, cy - far / n - 12);

  // ---- on the right: what was given, the courses, the weights ----
  const from = S.items.length, floor = LOW; let y = h - 25; const head = (s) => { S.T(s, rx, y, 2.6, { bold: true }); y -= 4.6; };
  head(W('data')); for (const [k, v] of D.data) { const l = lines2(v, colW - 40); S.T(k, rx, y, 2); l.forEach((q, j) => S.T(q, rx + 40, y - j * 3.1, 2)); y -= 3.1 * l.length + 0.45; } y -= 3;
  head(W('courses')); { const over = cEnds.at(-1) > colW, H = over ? 2 * colW / cEnds.at(-1) : 2; const left2 = y - 5 - courses.rows.length * 3.6; const step = left2 < floor + 8 + D.weights.length * 3.6 ? 3.1 : 3.6; y = rows(S, rx, y, courses.heads, courses.rows, over ? endsOf(courses.heads, courses.rows, { h: H, air: 2.2 * H / 2 }) : cEnds, H, step); for (const l of lines2(courses.note, colW)) { S.T(l, rx, y, 1.9); y -= 3; } y -= 3; }
  const wide = rx - 22 - 8, side = y - 10 - D.weights.length * 3.6 < floor, wt = () => { const x = side ? 22 : rx, W0 = side ? 90 : colW; if (side) y = under; S.T(W('weights') + ' (' + weightUnit() + ')', x, y, 2.6, { bold: true }); y -= 4.6; D.weights.forEach(([k, v, sum]) => { if (sum) S.P([[x, y + 2.6], [x + Math.min(W0, 80), y + 2.6]], THIN); S.T(k, x, y, 2, { bold: !!sum }); S.T(weightText(v), x + Math.min(W0, 80), y, 2, { align: 'right', bold: !!sum }); y -= 3.6; }); return y; };
  const below = wt(), hand = changed(ctx.state, g);

  // ---- notes and what nobody checked, under the views: two columns, clear of the title block and the revisions ----
  // what fails or has to be approved goes before what can be read elsewhere, for a small sheet has no room for all
  const notes = [W('note.zero', { a: deg(rec.angle) }), W('note.az.' + (said === undefined ? 'unsaid' : 'said'), { a: deg(((90 - rec.angle - (said || 0)) % 360 + 360) % 360) }), ...D.notes, W('note.engineer'), ...(st.open ? [W('open.note-seen')] : []), ...(hand ? [W('note.hand', { n: hand })] : []), W('note.seam', { a: deg(U.courses[0].seams[0].a) }), W('note.capacity'), W((st.open ? 'note.weights-open' : 'note.weights') + (st.roof ? '-roof' : ''))];
  const ny0 = side ? below - 4 : under, half = (wide - 8) / 2; S.T(t('sheet.notes'), 22, ny0, 2.6, { bold: true }); S.T(W('open'), 22 + half + 8, ny0, 2.6, { bold: true });
  const a = lines(S, 22, ny0 - 4.4, half, notes, { h: 1.9, floor: half > 118 ? LOW : 14 }), b = lines(S, 22 + half + 8, ny0 - 4.4, half, D.open.map((s) => '- ' + s), { h: 1.9, gap: 0.5, floor: LOW - 2 });
  if (a.left || b.left) S.T(W('more-notes', { n: a.left + b.left }), 22, 11.6, 1.9, { bold: true });
  S.says('data', [D, notes], from);
  return { id: has(g, 'general'), kind: 'gen', title, subtitle: W('sub.general'), number: no + '.1', scale: ratio(n), S, sortKey: i };
}
/** What lies under the shell, seen from the side: [radius, from, to]. */
const plates = (st) => (st.ring ? [[st.across.Ro, -st.ring.t, 0]] : st.bottom ? [[st.across.R, -st.bottom.t, 0]] : []);
const lines2 = (s, w) => wrapTo(s, w, 2);
