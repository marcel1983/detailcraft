/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-sheet.js — the part drawing of a formed plate (shell.js): its flat pattern with the lines to roll or bend it on, the plate as it stands, a table to lay
 * the pattern out by hand, its openings and bevels, and how exact the pattern is. No DOM.
 *   formedDrawing(part, info, g) → like shop.js shapedDrawing, whose tools g has
 *   formedLines(part, seam) → [text]   what the shop has to know of it, in sentences; seam: the weld where it closes on itself, when the model has it
 */
import { t } from './i18n.js';
import { ratio, pickScale, wrapped } from './drawings.js';
import { sheetScale } from './sheet-context.js';
import { lenText, dimStyle, spread as far } from './dim-style.js';
import { textWidth } from './pdf.js';
import { tessellate } from './plate.js';
import { seenLines, twistEnds } from './shell-prims.js';
import { layoutOf } from './shell-flat.js';
import { perimeterOf } from './shell.js';
import { closesOnItself } from './shell-part.js';
import { mul } from './geom.js';

const one = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10 + 0)), deg = (a) => String(Math.round(a * 100) / 100 + 0) + '°', pct = (v) => String(Math.round(v * 10000) / 100 + 0), three = (v) => String(Math.round(v * 1000) / 1000 + 0);

const section = (s, th) => (s.a === undefined ? t('shell.is.round', { r: one(s.r), i: one(s.r - th / 2), o: one(s.r + th / 2) }) : t('shell.is.rect', { a: one(s.a), b: one(s.b), r: one(s.r) }));
/** Its shape in a line or two. */
export function shapeWords(V) {
  const { rec: r, H, t: th } = V, out = [];
  if (r.kind === 'cone') {
    const same = JSON.stringify(r.s0) === JSON.stringify(r.s1) && !r.off;
    out.push(same ? t('shell.is.cylinder', { s: section(r.s0, th), h: one(H) }) : t('shell.is.cone', { a: section(r.s0, th), b: section(r.s1, th), h: one(H) }));
    if (r.off) out.push(t('shell.is.off', { x: one(r.off[0]), y: one(r.off[1]) }));
    if (r.rim) out.push(t('shell.is.disc', { d: one(r.rim.d) })); else out.push(r.to - r.from > 359.99 ? t('shell.is.full', { a: deg(r.from % 360) }) : t('shell.is.part', { a: deg(r.from), b: deg(r.to), n: deg(r.to - r.from) }));
    if (r.over) out.push(t('shell.is.over', { w: one(r.over) }));
    for (const [k, c] of [['0', r.cut0], ['1', r.cut1]]) if (c) out.push(t('shell.is.cut' + k, { a: deg(c.tilt), d: deg(c.dir) }));
  } else if (r.kind === 'twist') out.push(t('shell.is.twist', { w: one(r.w), h: one(H), a: deg(Math.abs(r.turn)), way: t(r.turn > 0 ? 'shell.way.right' : 'shell.way.left') }));
  else if (r.kind === 'helix') { out.push(t(r.h ? 'shell.is.helix' : 'shell.is.ramp', { r: one(r.r0), R: one(r.r1), h: one(r.h || 0), H: one(H), a: deg(Math.abs(r.to - r.from)), way: t(r.to > r.from ? 'shell.way.up-left' : 'shell.way.up-right') })); if (r.low) out.push(t('shell.is.low', { h: one(r.low) })); }
  else out.push(t('shell.is.warp', { a: one(2 * Math.hypot(...r.e0)), b: one(2 * Math.hypot(...r.e1)), h: one(H) }));
  return out;
}
const bevel = (b) => t('shell.bev', { a: deg(b.a), f: one(b.face), side: t('shell.side.' + b.side) });
export function formedLines(part, seam = null) {
  const V = part.shell, r = V.rec, out = [...shapeWords(V)];
  for (const [k, b] of [['seam', r.bev], ['start', r.bev0], ['end', r.bev1]]) if (b) out.push(t('shell.edge.' + k) + ': ' + bevel(b));
  if (closesOnItself(part)) out.push(t(seam ? 'shell.own-seam.made' : 'shell.own-seam', { ...(seam ? { weld: t('hweld.type.' + seam.kind) } : {}),  l: one(Math.hypot(...[0, 1].map((i) => V.flat(V.edges.s0.sB, 1)[i] - V.flat(V.edges.s0.sA, 0)[i]))), g: one(r.gap || 0) }));
  out.push(V.err !== null ? t('shell.exact', { k: String(r.k || 0.5), e: three(Math.max(V.err, 0.001)) }) : t('shell.stretch', { e: pct(V.strain.max), m: one(V.strain.mm), lim: String(r.lim || 1) }));
  if (V.roll?.R < Infinity) out.push(t(V.roll.eps > 0.05 ? 'shell.roll.hard' : 'shell.roll', { r: one(V.roll.R), e: pct(V.roll.eps) }));
  out.push(t('shell.unchecked')); return out;
}

export function formedDrawing(part, info, g) {
  const { S, SHEET, k, track, P, T, dimH, dimV, thin, center } = g, V = part.shell, L = V.L, w = V.w, right = 118 * Math.max(k, 1), welded = info.welds?.length > 0, X0 = welded ? 56 : 34, top = SHEET.h - 46;
  const n = sheetScale('views', Math.max(pickScale(L, SHEET.w - X0 - right - (welded ? 50 : 34)), pickScale(w, (welded ? 84 : 92) * k))), s = 1 / n, y0 = top - (welded ? 17 : 8) - w * s, ex = (x) => X0 + x * s, ey = (y) => y0 + (y + w / 2) * s, LAY = layoutOf(V), dash = { w: 0.18, dash: [3, 1.5] };
  // ---- the flat pattern ----
  track.frame('part', ex, ey, [ex(0), ey(-w / 2), ex(L), ey(w / 2)]);
  S.view('part', ex, ey, [ex(0), ey(-w / 2), ex(L), ey(w / 2)], { o: part.frame.o, R: mul(part.frame.x, 1), U: mul(part.frame.u, 1), space: 'part', ids: [part.id], part: (id) => (id === part.id ? part : null) });
  S.toView('part');
  { const h = t('shell.view.flat') + ' ' + ratio(n); T(h, X0, top + 4, 3, { bold: true }); T(t('shell.outside'), X0 + textWidth(h, 3, true) + 4, top + 4, 2.2); }
  P(tessellate(V.outline.pts, 3).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });
  const said = [];
  LAY.rows.forEach((r, i) => {
    const a = [ex(r.a[0]), ey(r.a[1] - w / 2)], b = [ex(r.b[0]), ey(r.b[1] - w / 2)]; if (i && i < LAY.rows.length - 1) P([a, b], dash);
    // its number, out of the edge where its neighbors leave it more room; where two would be on each other the later one goes farther out
    const room = (k) => Math.min(...[LAY.rows[i - 1], LAY.rows[i + 1]].filter(Boolean).map((o) => Math.hypot(o[k][0] - r[k][0], o[k][1] - r[k][1]) * s)), over = room('a') < 3.4 && room('b') > room('a'), [p0, p1] = over ? [b, a] : [a, b];
    const d = [p0[0] - p1[0], p0[1] - p1[1]], l = Math.hypot(...d) || 1; let q = null; for (const e of [2.6, 5.4, 8.2]) { q = [p0[0] + d[0] / l * e, p0[1] + d[1] / l * e]; if (!said.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3.4)) break; } said.push(q); T(String(r.n), q[0], q[1] - 0.8, 2.2, { align: 'center', bold: true });
  });
  V.ops.forEach((o, i) => {
    P(tessellate(o.loop, 5).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true }); const [x, y] = [ex(o.c[0]), ey(o.c[1])], h = Math.max(1.5, o.r * s + 1); P([[x - h, y], [x + h, y]], center); P([[x, y - h], [x, y + h]], center); T(String.fromCharCode(65 + i), x + h + 0.5, y + 0.5, 2.6, { bold: true });
  });
  if (dimStyle().overall) { dimH(ex(0), ex(L), y0 - far(13), y0 - 5.5, L); dimV(ey(-w / 2), ey(w / 2), ex(L) + far(welded ? 34 : 12), ex(L) + (welded ? far(34) - 5 : 1), w); }
  const left = g.welds(ex, ey);   // the welds put on it, where they are on the pattern
  S.toView(null);

  // ---- the plate as it stands ----
  const f = part.shellFrame, N = mul(f.v, -1), vx = SHEET.w - right + 6, wide = right - 34, lies = V.rec.kind === 'twist' || V.rec.kind === 'warp', looks = lies ? [['formed', { R: f.x, U: f.u, N: f.v }, 30 * k], ['along', { R: mul(f.v, -1), U: f.u, N: f.x }, 40 * k]] : [['formed', { R: f.u, U: f.x, N }, 44 * k], ['above', { R: f.u, U: f.v, N: f.x }, 34 * k]], got = looks.map(([id, look, high]) => { const q = id === 'along' && V.rec.kind === 'twist' ? twistEnds(part, look) : seenLines(part, look), all = [...q.lines.flat(), ...(q.dashed || []).flat(), ...(q.full ? q.hull : [])], xs = all.map((p) => p[0]), ys = all.map((p) => p[1]); return { id, q, high, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
  const scaleOf = (v) => Math.max(pickScale(v.x1 - v.x0, wide), pickScale(v.y1 - v.y0, v.high)), both = Math.max(...got.map(scaleOf)); let vy = top + 4;
  for (const v of got) {
    const ns = sheetScale('sections', lies ? scaleOf(v) : both);
    T(t('shell.view.' + v.id) + ' ' + ratio(ns), vx, vy, 3, { bold: true }); const X = (x) => vx + 8 + (x - v.x0) / ns, base = vy - 6 - (v.y1 - v.y0) / ns, Y = (y) => base + (y - v.y0) / ns; S.toView(v.id, ns);
    if (v.q.full) P(v.q.hull.map(([x, y]) => [X(x), Y(y)]), { w: 0.35, closed: true }); for (const l of v.q.lines) P(l.map(([x, y]) => [X(x), Y(y)]), { w: 0.35 });
    for (const l of v.q.dashed || []) P(l.map(([x, y]) => [X(x), Y(y)]), { w: 0.18, dash: [1.5, 1] }); if (v.q.label) T(deg(v.q.label.deg), X(v.q.label.p[0]) + v.q.label.out[0] * 5, Y(v.q.label.p[1]) + v.q.label.out[1] * 4 - 0.8, 2.2, { align: 'center' });
    if (v.y1 - v.y0 > 5) dimV(Y(v.y0), Y(v.y1), X(v.x1) + 9, X(v.x1) + 1, v.y1 - v.y0); dimH(X(v.x0), X(v.x1), base - 7, base - 1, v.x1 - v.x0); S.toView(null); vy = base - 20;
  }

  // ---- the edges, cut across ----
  const edges = [...new Map([['seam', V.rec.bev], ['start', V.rec.bev0], ['end', V.rec.bev1]].filter(([, b]) => b).map(([k0, b]) => [JSON.stringify(b), [k0, b]])).values()];
  if (edges.length && vy - 24 > y0 - 30) { T(t('shell.view.edge'), vx, vy, 3, { bold: true }); edges.slice(0, 3).forEach(([, b], i) => {
    const x = vx + 8 + i * 34, th = 8, face = Math.min(th * 0.9, b.face / V.t * th), run = (th - face) * Math.tan(b.a * Math.PI / 180), half = b.side === 'both', yb = vy - 16, cut = b.side === 'in' ? [[x, yb + th], [x, yb + th - face], [x + run, yb]] : half ? [[x + run / 2, yb + th], [x, yb + (th + face) / 2], [x, yb + (th - face) / 2], [x + run / 2, yb]] : [[x + run, yb + th], [x, yb + face], [x, yb]];
    P([[x + 22, yb + th], ...cut, [x + 22, yb]], { w: 0.5 }); P([[x + 22, yb - 1], [x + 21, yb + th / 3], [x + 23, yb + th * 2 / 3], [x + 22, yb + th + 1]], thin); T(deg(b.a) + '  ' + t('shell.land', { f: one(b.face) }), x, yb - 4, 2.2); T('t = ' + one(V.t), x + 24, yb + th / 2 - 0.8, 2.2); if (!i) T(t('shell.outer'), x + 9, yb + th + 1.2, 1.8);
  }); vy -= 28; }

  // ---- the table to lay it out by ----
  let y = Math.min(y0 - far(13) - 10, y0 - 22); const heads = [t('shell.tab.no'), t(V.rec.kind === 'cone' ? 'shell.tab.deg' : 'shell.tab.at'), t('shell.tab.xa'), t('shell.tab.ya'), t('shell.tab.xb'), t('shell.tab.yb'), t('shell.tab.len')], body = LAY.rows.map((r) => [String(r.n), r.deg !== undefined ? deg(r.deg) : one(r.at), one(r.a[0]), one(r.a[1]), one(r.b[0]), one(r.b[1]), one(r.len)]);
  const cw = heads.map((h, i) => Math.max(...[h, ...body.map((r) => r[i])].map((v) => textWidth(v, 2.2, true))) + 3.5), block = cw.reduce((a, b) => a + b, 0) + 5, low = 16, per = Math.max(4, Math.floor((y - 6 - low) / 3.8) - 1), cols = Math.max(1, Math.min(Math.ceil(body.length / per), Math.max(1, Math.floor((SHEET.w - 200 - 26) / block))));
  T(t('shell.tab.title'), 26, y, 2.8, { bold: true }); y -= 5;
  for (let c = 0; c < cols; c++) {
    let x = 26 + c * block, yy = y; const put = (r, o = {}) => { let q = x; r.forEach((v, i) => { T(v, q + cw[i] - 3.5, yy, 2.2, { align: 'right', ...o }); q += cw[i]; }); }; put(heads, { bold: true }); P([[x, yy - 1.2], [x + block - 8, yy - 1.2]], thin);
    for (const r of body.slice(c * per, (c + 1) * per)) { yy -= 3.8; put(r); }
  }
  if (body.length > cols * per) T(t('shell.tab.more', { n: body.length - cols * per }), 26, 12.5, 2.2);

  // ---- in words ----
  const nx = Math.max(26 + cols * block + 6, SHEET.w - 190), wideN = SHEET.w - 14 - nx; let ny = Math.min(y + 5, vy + 4), small = 2.2, lines = [];
  const area = V.area / 1e6, notes = [...formedLines(part, (info.welds || []).map((q) => q.w).find((q) => q.between[0] === q.between[1])), ...(LAY.fan ? [t('shell.fan', { a: deg(LAY.fan.angle), R: one(Math.max(LAY.fan.R0, LAY.fan.R1)), r: one(Math.min(LAY.fan.R0, LAY.fan.R1)), c: one(Math.max(LAY.fan.c0, LAY.fan.c1)), d: one(Math.min(LAY.fan.c0, LAY.fan.c1)), x: one(LAY.fan.apex[0]), y: one(LAY.fan.apex[1]) })] : []),
    ...V.ops.map((o, i) => t('shell.op.' + o.aim, { n: String.fromCharCode(65 + i), a: deg(V.rec.ops[i].at), z: one(V.rec.ops[i].z), d: one(o.d), x: one(o.c[0]), y: one(o.c[1] + w / 2), w: one(o.width), h: one(o.height) })), t('shell.sum', { a: area.toFixed(4), c: lenText(perimeterOf(V)) }), ...(info.weld ? [t('shopdwg.weld', { weld: info.weld })] : []), ...(info.weldLines || []), ...(left ? [t('shopdwg.weld.more', { n: left })] : [])];
  for (; ; small -= 0.1) { lines = notes.flatMap((q) => wrapped(q, wideN, small)); if (lines.length * small * 1.62 < ny - 68 || small < 1.75) break; }
  T(t('sheet.notes'), nx, ny, 2.8, { bold: true }); for (const q of lines) { ny -= small * 1.62; T(q, nx, ny, small); }
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, S, scale: { length: n, depth: n }, title: null, n };
}
