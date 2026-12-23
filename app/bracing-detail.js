/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bracing-detail.js — the site detail of braces on one gusset (kind 'bracing'): which way it is looked at (field-details.js) and what is drawn over the
 * steel (drawings.js): center lines to the work point, each brace's setback from it and its slope, the gusset's edges measured from it. No DOM. Millimeters.
 *
 *   bracingViews(info) → { main: { R, U, N }, side: { R, U, N, near(o) } }
 *   nearJoint(part)    is it of the joint, or a filler farther along a double angle?
 *   drawBracing(S, g, v, r, n, info, kit)   on the main view; r: { X, Y, loc, left, low } of detailView; kit: drawing helpers of drawings.js
 *   bracingNotes(info, size, markOf) → texts
 */
import { add, sub, mul, dot, cross } from './geom.js';
import { t } from './i18n.js';

const NEAR = 15;   // mm: two points nearer than this have one extension line
export const nearJoint = (x) => !x.stitch && !/\.stitch\d+$/.test(x.id || '');

/** The gusset flat on the sheet, up is up, the braces' member at the left where it is a column; the second view is a section square to it. */
export function bracingViews(info) {
  const { ex, ey, n } = info, level = Math.abs(n[2]) > 0.9;
  // as it is seen from the side that has the column at the left; a level gusset from over it, its support where it falls
  let N = level && n[2] < 0 ? mul(n, -1) : n, U = level ? ey : Math.abs(ey[2]) >= Math.abs(ex[2]) ? mul(ey, ey[2] < 0 ? -1 : 1) : mul(ex, ex[2] < 0 ? -1 : 1), R = cross(U, N);
  const lead = Math.abs(dot(R, ex)) > 0.5 ? ex : ey;
  if (!level && dot(R, lead) < 0) { N = mul(N, -1); R = cross(U, N); }
  // the section: across the column's edge from over it, or the beam from its end; just clear of the middle, so that a bolt there is not cut
  const e = info.edges.column || info.edges.base || info.edges.beam, atBeam = !info.edges.column && !info.edges.base && !level, mid = mul(add(e.from, e.to), 0.5);
  const side = atBeam ? { R: mul(N, -1), U, N: R } : level ? { R, U: N, N: mul(U, -1) } : { R, U: mul(N, -1), N: U };
  return { main: { R, U, N }, side: { ...side, near: (o) => dot(sub(add(mid, mul(side.N, info.layout === 'base' ? 60 : 12)), o), side.N) } };
}

/** The part [a, b] of a line inside a window, or null. */
function inside(a, b, [x0, x1, y0, y1]) {
  let k0 = 0, k1 = 1; const d = [b[0] - a[0], b[1] - a[1]];
  for (const [i, lo, hi] of [[0, x0, x1], [1, y0, y1]]) {
    if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo || a[i] > hi) return null; continue; }
    const [p, q] = [(lo - a[i]) / d[i], (hi - a[i]) / d[i]].sort((x, y) => x - y); k0 = Math.max(k0, p); k1 = Math.min(k1, q);
  }
  return k1 > k0 ? [k0, k1].map((k) => [a[0] + d[0] * k, a[1] + d[1] * k]) : null;
}

const ringBox = (l) => ({ x0: Math.min(...l.map((q) => q[0])) - 0.3, x1: Math.max(...l.map((q) => q[0])) + 0.3, y0: Math.min(...l.map((q) => q[1])) - 0.3, y1: Math.max(...l.map((q) => q[1])) + 0.3 });

export function drawBracing(S, g, v, r, n, info, { STYLE, lenText, textBox, linesAt, boxesMeet, sizeH, ftin, markOf }) {
  const M = ([x, y]) => [r.X(x), r.Y(y)], win = v.win, W = r.loc(info.wp.world), far = 1e5, line = (P, d) => { const a = r.loc(sub(P, mul(d, far))), b = r.loc(add(P, mul(d, far))); return inside(a, b, win); };
  // ---- the center lines ----
  const braces = info.braces.map((b) => ({ ...b, part: g.parts.find((p) => p.id === b.id) })).filter((b) => b.part);
  for (const p of g.parts) {
    if (braces.some((b) => b.part === p)) continue;
    const l = line(add(p.frame.o, mul(p.frame.v, p.voff || 0)), p.frame.x); if (l) S.P(l.map(M), STYLE.center);
  }
  const dir2 = (d) => { const q = r.loc(add(g.o, d)), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l]; };
  for (const b of braces) {
    b.f = r.loc(b.foot); b.d2 = dir2(add(mul(info.ex, b.d[0]), mul(info.ey, b.d[1])));
    const l = inside(b.f, [b.f[0] + b.d2[0] * far, b.f[1] + b.d2[1] * far], win); if (l) S.P(l.map(M), STYLE.center);
  }
  // ---- the work point ----
  const seen = W[0] > win[0] && W[0] < win[1] && W[1] > win[2] && W[1] < win[3], w = M(W);
  if (seen) {
    S.C(w, 1.1, { w: 0.25 }); S.P([[w[0] - 2, w[1]], [w[0] + 2, w[1]]], { w: 0.25 }); S.P([[w[0], w[1] - 2], [w[0], w[1] + 2]], { w: 0.25 });
    S.taken.push({ x0: w[0] - 2, x1: w[0] + 2, y0: w[1] - 2, y1: w[1] + 2 });
  }
  // ---- how far each brace stops from it, along the brace, clear of the brace's side ----
  const H = sizeH, clear = (b, pad = 0) => !S.taken.some((q) => boxesMeet(q, pad ? { x0: b.x0 - pad, x1: b.x1 + pad, y0: b.y0 - pad, y1: b.y1 + pad } : b));
  for (const b of braces) {
    const a = b.f, e = [a[0] + b.d2[0] * b.s0, a[1] + b.d2[1] * b.s0], nrm = [-b.d2[1], b.d2[0]], half = b.width / 2, text = lenText(b.s0), up = b.d2[0] < -1e-6 ? [-b.d2[0], -b.d2[1]] : b.d2, rot = Math.atan2(up[1], up[0]);
    let best = null;
    for (const k of [6, 9.5, 13, 16.5]) for (const s of [1, -1]) {
      const off = (half + k * n) * s, p = [a, e].map(([x, y]) => M([x + nrm[0] * off, y + nrm[1] * off]));
      for (const f of [0.5, 0.65, 0.35]) {
        const o = [-Math.sin(rot) * 0.8, Math.cos(rot) * 0.8], at = [p[0][0] + (p[1][0] - p[0][0]) * f + o[0], p[0][1] + (p[1][1] - p[0][1]) * f + o[1]], box = textBox(text, at[0], at[1], H, { align: 'center', rot });
        const bad = (clear(box) ? 0 : 100) + linesAt(S, text, at[0], at[1], H, { align: 'center', rot }) + k / 10;
        if (!best || bad < best.bad) best = { bad, p, at, box };
      }
    }
    const { p, at, box } = best, tick = (q) => { const c = Math.cos(rot + Math.PI / 4) * 1.27, s = Math.sin(rot + Math.PI / 4) * 1.27; S.P([[q[0] - c, q[1] - s], [q[0] + c, q[1] + s]], { w: 0.35 }); };
    [a, e].forEach((q, i) => { const c = M(q), z = p[i], l = Math.hypot(z[0] - c[0], z[1] - c[1]), k = [(z[0] - c[0]) / l, (z[1] - c[1]) / l]; S.P([[c[0] + k[0] * 1.5, c[1] + k[1] * 1.5], [z[0] + k[0] * 1.5, z[1] + k[1] * 1.5]], STYLE.thin); });
    S.P(p, STYLE.thin); p.forEach(tick); S.T(text, at[0], at[1], H, { align: 'center', rot }); S.taken.push(box);
  }
  if (seen) S.labelFree(t('sheet.brac.wp'), [[w[0] - 2, w[1] + 1.6, { align: 'right' }], [w[0] - 2, w[1] - 4, { align: 'right' }], [w[0] + 2, w[1] - 4, {}], [w[0] + 2, w[1] + 1.6, {}], [w[0] - 2, w[1] + 5, { align: 'right' }], [w[0] - 2, w[1] - 7.5, { align: 'right' }]], 2.2, [w]);
  // ---- the slope of each brace: a triangle on its line near the edge of the view, its long side 12 in., or 1000 mm ----
  for (const b of braces) {
    const l = inside(b.f, [b.f[0] + b.d2[0] * far, b.f[1] + b.d2[1] * far], win), rx = Math.abs(b.d2[0]), ry = Math.abs(b.d2[1]);
    if (!l || Math.min(rx, ry) < 0.01) continue;
    const top = Math.max(rx, ry), unit = ftin ? 304.8 : 1000, say = (c) => (Math.abs(c - top) < 1e-9 ? (ftin ? '12' : '1000') : ftin ? lenText(unit * c / top).replace(/["\u2033]/g, '') : String(Math.round(unit * c / top))), size = 7 / top;
    const outer = M(l[1]), sx = Math.sign(b.d2[0]), sy = Math.sign(b.d2[1]);
    let best = null;
    for (const back of [-size - 1.5, -size - 5, -size - 9, -size - 14, 5, 9, 13, 18]) for (const s of [1, -1]) {
      // the triangle's long slope lies on the brace's line, from q back toward the joint, past the end of what is shown where there is room; its corner at one side or the other
      const q = [outer[0] - b.d2[0] * back, outer[1] - b.d2[1] * back], z = [q[0] - b.d2[0] * size, q[1] - b.d2[1] * size], k = s > 0 ? [q[0], z[1]] : [z[0], q[1]];
      const hy = k[1] + ((s > 0 ? -sy : sy) > 0 ? 0.7 : -2.7), hx = k[0] + (s > 0 ? sx : -sx) * 0.8, words = [[say(rx), (q[0] + z[0]) / 2, hy, 2, { align: 'center' }], [say(ry), hx, (q[1] + z[1]) / 2 - 0.8, 2, { align: (s > 0 ? sx : -sx) > 0 ? 'left' : 'right' }]];
      const boxes = words.map((x) => textBox(...x)), bad = boxes.reduce((m, x) => m + (clear(x) ? 0 : 100), 0) + words.reduce((m, x) => m + (linesAt(S, ...x) ? 3 : 0), 0) + (boxesMeet(boxes[0], boxes[1]) ? 50 : 0) + (boxes.every((x) => S.open(x)) && clear(ringBox([q, k, z])) ? 0 : 100) + Math.abs(back) / 20 + (back > 0 ? 5 : 0);
      if (!best || bad < best.bad) best = { bad, tri: [q, k, z], words, boxes: [...boxes, ringBox([q, k, z])] };
    }
    if ((best.tri[0][0] - outer[0]) * b.d2[0] > 0) S.P([outer, best.tri[0]], STYLE.center);
    S.P(best.tri, { w: 0.25, closed: true }); best.words.forEach((x) => S.T(...x)); S.taken.push(...best.boxes);
  }
  // ---- their marks, beside their line where the view ends ----
  for (const b of braces) {
    const l = inside(b.f, [b.f[0] + b.d2[0] * far, b.f[1] + b.d2[1] * far], win); if (!l) continue;
    const q = M(l[1]), text = [markOf(b.id), b.section].join(' ').trim(), right = b.d2[0] >= 0, half = b.width / 2 / n;
    const cands = [3, 6, 10, 14].flatMap((k) => [[1, 0], [-1, 0]].map(([s]) => { const x = right ? s : -s; return [q[0] + x * (half * Math.abs(b.d2[1]) + k), q[1] + (b.d2[1] < 0 ? -k / 2 - 2 : k / 2), x > 0 ? {} : { align: 'right' }]; }));
    S.mark('mark', b.id, q, () => S.labelFree(text, cands, 2.2, [M([l[1][0] - b.d2[0] * 4 * n, l[1][1] - b.d2[1] * 4 * n])]));
  }
}

/** Dimensions of the gusset from the work point, along its two sides: [xs, ys] for chains on the main view, in the view's own millimeters. */
export function bracingChains(g, v, r, info) {
  const plate = g.plates.find((p) => /\.gusset$/.test(p.id)), pts = plate ? g.cornersOf(plate).map(r.loc) : [], W = r.loc(info.wp.world), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  // [the ends of the gusset and the work point, what gives way where it is too near one of them]
  const round = (l, soft, lo, hi) => { const out = [l[0], Math.max(...l.slice(1)), Math.min(...l.slice(1))].filter((x) => x > lo - 1 && x < hi + 1).reduce((o, x) => (o.some((y) => Math.abs(y - x) < NEAR) ? o : [...o, x]), []); for (const x of soft) if (x > lo && x < hi && !out.some((y) => Math.abs(y - x) < NEAR)) out.push(x); return out.sort((a, b) => a - b); };
  if (!pts.length) return [[], []];
  const face = (i) => { const c = info.corner && r.loc(info.corner); return c ? [c[i]] : []; };
  return [round([W[0], Math.min(...xs), Math.max(...xs)], face(0), v.win[0], v.win[1]), round([W[1], Math.min(...ys), Math.max(...ys)], face(1), v.win[2], v.win[3])];
}

/** Where the welds of the gusset get their arrows on the main view: { tip, dir } in the view's millimeters, or null for a weld shown elsewhere. */
export function bracingWeldTip(w, g, r, info) {
  if (w.whereKey === 'conn.weld.brac-column' || w.whereKey === 'conn.weld.brac-beam' || w.whereKey === 'conn.weld.brac-base') {
    const e = info.edges[w.whereKey.slice('conn.weld.brac-'.length)]; if (!e) return null;
    const a = r.loc(e.from), b = r.loc(e.to), k = 0.72, from = Math.hypot(...sub2(a, r.loc(info.wp.world))) < Math.hypot(...sub2(b, r.loc(info.wp.world))) ? a : b, to = from === a ? b : a;
    return { tip: [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k], dir: 1 };
  }
  const b = info.braces.find((x) => w.between.includes(x.id) || w.between.includes(x.id + '.2')); if (!b) return null;
  const f = r.loc(b.foot), d3 = add(mul(info.ex, b.d[0]), mul(info.ey, b.d[1])), q = r.loc(add(b.foot, d3)), d = [q[0] - f[0], q[1] - f[1]], s = b.s0 + 0.55 * Math.max(40, b.far - b.s0), nrm = [-d[1], d[0]], sg = nrm[1] >= 0 ? 1 : -1;
  return { tip: [f[0] + d[0] * s + sg * nrm[0] * b.width / 2, f[1] + d[1] * s + sg * nrm[1] * b.width / 2], dir: nrm[0] * sg < -0.3 ? -1 : 1 };
}
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];

export function bracingNotes(info, num, markOf = () => '') {
  const out = [t('sheet.brac.note.wp', { what: t('brac.wp.' + info.wp.mode) })];
  if (info.clip) out.push(t('sheet.brac.note.clip', { c: num(info.clip) }));
  for (const b of info.braces) if (Math.abs(b.ecc) > 1) out.push(t(info.braces.length > 1 && (info.layout === 'mid' || info.layout === 'column') ? 'sheet.brac.note.ecc-mid' : 'sheet.brac.note.ecc', { brace: markOf(b.id) || b.name, e: num(Math.round(Math.abs(b.ecc) * 10) / 10) }));
  return [...new Set(out)];   // two braces of one mark, alike: once
}
