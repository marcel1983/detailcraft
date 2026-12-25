/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-dims.js — the dimensions of a rolled member: one that runs along any line of the paper, a radius with its arrow, and the radius, chord and rise of the arcs on a
 * plan or an elevation. No DOM. Paper mm unless said.
 *
 *   alongDim(S, view, a, b, { off, value, label, from, sig, side })   a dimension between the paper points a and b, its line `off` to the left of a → b (− to the right). Level or
 *       upright it is the sheet's own; along a slope a group of direction 'a' (dim-adjust.js), which moves square to itself, and a DIMENSION in DXF and DWG
 *       from: a distance along that same way where the extension lines start, instead of at a and b; [of a, of b] when they differ · side: 1 | -1 the figure beside its line, when it has no room on it · shift: how far the figure stands from the middle of its line, toward b
 *   radiusMark(S, kit, id, tip, way, text, o)   text with an arrow to `tip` (on the center line), standing out along `way`; a mark (it can be moved and hidden). false: no room for it
 *       o: { flip: it may stand on the other side too, over: lines [p, q] its own is to cross as little as can be }
 *   seenArcs(part, P) → how a rolled part shows in a view, P its map from the world to view mm: { true: seen in its true shape, chord, rise, dev, a, b, top, arcs: [{ tip, way, R, angle }], words }
 *   curveDims(S, kit, prims, M, s)   the dimensions of the arcs drawn on a plan or an elevation (prims with `roll`, from seenArcs): each shape once, where it is large enough and there
 *       is room; the others say radius, rise and length after their mark: it sets `said` of those prims
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { lenText, dimStyle, spread as far } from './dim-style.js';
import { rollFigures, placeAlong } from './roll-data.js';

const near0 = (v) => Math.abs(v) < 1e-4;
const at = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k], dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const THIN = { w: 0.18 };

/** The four places of a dimension: its line's ends and where its figure stands, turned to be read from below or from the right. */
function laid(a, b, off) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-d[1], d[0]];
  return { l, d, n, p: at(a, n, off), q: at(b, n, off) };
}
export function alongDim(S, view, a0, b0, { off, value, label = lenText(value), from = null, sig = null, side = 0, shift = 0 } = {}) {
  // from left to right, or from below up: so a figure never stands on its head
  const turn = b0[0] < a0[0] - 1e-6 || (Math.abs(b0[0] - a0[0]) <= 1e-6 && b0[1] < a0[1]), [a, b] = turn ? [b0, a0] : [a0, b0], o0 = turn ? -off : off, on = from === null && Math.abs(o0) < 0.05, o = on ? 0.03 : o0, { l, d, n, p, q } = laid(a, b, o);
  const dir = near0(d[1]) ? 'h' : near0(d[0]) ? 'v' : 'a', sg = o < 0 ? -1 : 1, H = dimStyle().h, tw = textWidth(label, H), fs = Array.isArray(from) ? from : [from, from], [f0, f1] = turn ? [-fs[1], -fs[0]] : fs, base = from === null ? [a, b] : [at(a, n, f0), at(b, n, f1)];
  const line = dir === 'h' ? p[1] : p[0], start = dir === 'h' ? base[0][1] : dir === 'v' ? base[0][0] : dot2(base[0], n);
  S.track.begin(view, dir, start, sig || 'd' + String(Math.round(value * 2) / 2), dir === 'a' ? n : null);
  const id = S.dimId(), dim = [id], len2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lfac = Math.round(Math.abs(value / len2) * 1000) / 1000;
  for (const [e, z] of [[base[0], p], [base[1], q]]) S.P([e, on ? z : at(z, n, sg * 1.5)], { ...THIN, dim });   // none to be seen when the line is on what it measures: it is there when the dimension is moved
  S.P([p, q], { ...THIN, dim, dimRec: dir === 'a' ? { id, dir, from: base.map((e) => [e[0], e[1]]), lfac } : { id, dir, from: [base[0], base[1]].map((e) => (dir === 'h' ? e[1] : e[0])), lfac } });
  const e = dir === 'v' ? [d[0] - n[0], d[1] - n[1]] : [d[0] + n[0], d[1] + n[1]]; for (const z of [p, q]) S.P([at(z, e, -0.9), at(z, e, 0.9)], { w: 0.35, dim });
  const fits = l >= tw + 1, mid = at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d, turn ? -shift : shift), rot = Math.atan2(d[1], d[0]);
  // over its line; too short for it: past its far end, or level beside it
  const w = !fits && side ? [mid[0] + side * (1.2 + tw / 2), mid[1] - H * 0.36] : fits ? at(mid, n, far(0.8)) : at(at(q, d, tw / 2 + 1.2), n, far(0.8));
  S.T(label, w[0], w[1], H, { align: 'center', ...(!fits && side ? {} : { rot: near0(rot) ? 0 : rot }), dim });
  S.dims.push({ dir, value: Math.round(value), view });
  S.track.end();
  return { p, q, text: w };
}

const boxOf = (s, x, y, h, align = 'left') => { const w = textWidth(s, h), x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; return { x0: x0 - 0.6, x1: x0 + w + 0.6, y0: y - 0.8, y1: y + h }; };
/** Whether a–b crosses p–q. */
const cross = (a, b, p, q) => { const d = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return d(a, b, p) * d(a, b, q) < 0 && d(p, q, a) * d(p, q, b) < 0; };
export function radiusMark(S, kit, id, tip, way, text, { h = 2.4, reach = [9, 13, 18, 24, 6, 30], must = false, kind = 'mark', flip = false, over = [] } = {}) {
  const turns = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1], tries = [];
  for (const to of flip ? [1, -1] : [1]) for (const r of reach) for (const a of turns) {
    const c = to * Math.cos(a), s = to * Math.sin(a), d = [way[0] * c - way[1] * s, way[0] * s + way[1] * c], k = at(tip, d, r), left = d[0] < 0, x = k[0] + (left ? -2.6 : 2.6), y = k[1] - h * 0.36, b = boxOf(text, x, y, h, left ? 'right' : 'left');
    tries.push({ k, left, x, y, b, bad: (S.open(b) ? 0 : 100) + (kit.linesAt(S, text, x, y, h, { align: left ? 'right' : 'left' }, 0.4) ? 10 : 0) + over.filter(([p, q]) => cross(tip, k, p, q)).length * 3 + (to < 0 ? 2 : 0) });
  }
  const best = tries.reduce((m, q) => (q.bad < m.bad ? q : m)); if (best.bad >= 100 && !must) return false;
  const { k, left, x, y, b } = best;
  S.mark(kind, id, tip, () => S.as('dim', () => {
    const g = Math.atan2(k[1] - tip[1], k[0] - tip[0]), c = Math.cos(g), s = Math.sin(g);
    S.P([[x + (left ? 0.6 : -0.6), k[1]], k, tip], THIN);
    S.P([tip, [tip[0] + 2 * c - 0.4 * s, tip[1] + 2 * s + 0.4 * c], [tip[0] + 2 * c + 0.4 * s, tip[1] + 2 * s - 0.4 * c]], { w: 0.1, closed: true, fill: true });
    S.T(text, x, y, h, { align: left ? 'right' : 'left' });
  }));
  S.taken.push(b);
  return true;
}

/** A rolled part in a few words, after its mark. */
export function curveWords(D) {
  const l = lenText(D.dev), H = D.helix, rs = [...new Set(D.runs.filter((r) => r.R).map((r) => lenText(r.R)))];
  if (H) return t('roll.ga.helix', { r: lenText(H.R), turn: String(Math.round(Math.abs(H.turn) * 10) / 10), h: lenText(Math.abs(H.H)), l });
  return D.runs.length === 1 ? t('roll.ga.arc', { r: rs[0], h: lenText(D.rise), l }) : t('roll.ga.runs', { r: rs.slice(0, 4).join(' / ') + (rs.length > 4 ? ' …' : ''), l });
}

export function seenArcs(part, P) {
  const D = rollFigures(part); if (!D) return null;
  const ps = (s) => P(placeAlong(part, s).p), a = ps(D.net[0]), b = ps(D.net[1]), c = Math.hypot(b[0] - a[0], b[1] - a[1]), tol = (v) => 0.5 + 0.002 * v;
  let ok = D.kind === 'flat' && Math.abs(c - D.chord) < tol(D.chord), top = null, rise = 0;
  const arcs = D.runs.filter((r) => r.R).map((r) => {
    const [p, m, q] = [r.a, (r.a + r.b) / 2, r.b].map(ps), e = Math.hypot(q[0] - p[0], q[1] - p[1]), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], h = Math.hypot(m[0] - mid[0], m[1] - mid[1]);
    if (Math.abs(e - r.chord) > tol(r.chord) || Math.abs(h - r.rise) > tol(r.rise)) ok = false;
    return { tip: m, way: h > 1e-6 ? [(m[0] - mid[0]) / h, (m[1] - mid[1]) / h] : [0, 1], R: r.R, angle: r.angle };
  });
  if (ok && c > 1) {   // where the line is farthest from its chord
    const d = [(b[0] - a[0]) / c, (b[1] - a[1]) / c], n = [-d[1], d[0]];
    for (let i = 0; i <= 240; i++) { const p = ps(D.net[0] + (D.net[1] - D.net[0]) * i / 240), v = [p[0] - a[0], p[1] - a[1]], y = dot2(v, n); if (Math.abs(y) > Math.abs(rise) + 1e-6) { rise = y; top = { p, foot: at(a, d, dot2(v, d)) }; } }
    if (D.runs.length === 1) { const m = ps((D.net[0] + D.net[1]) / 2); top = { p: m, foot: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; rise = Math.sign(rise) * D.rise; }
  }
  return { true: ok, a, b, chord: D.chord, rise, dev: D.dev, top, arcs, words: curveWords(D), key: [D.kind, Math.round(D.chord), Math.round(D.rise), D.runs.map((r) => Math.round(r.R || 0) + ':' + Math.round(r.L)).join()].join('|') };
}

/** The turn of a word along d, to be read from below or from the right. */
const upright = (d) => { const a = Math.atan2(d[1], d[0]); return a > Math.PI / 2 + 1e-6 ? a - Math.PI : a <= -Math.PI / 2 + 1e-6 ? a + Math.PI : a; };
const LEAST_CHORD = 25, LEAST_RISE = 3;
export function curveDims(S, kit, prims, M, s) {
  const seen = new Set();
  for (const pr of prims) {
    const q = pr.roll; if (!q || !pr.tag) continue;
    const say = () => { pr.said = (pr.said || '') + '  ' + q.words; };
    if (dimStyle().curves === false) { say(); continue; }
    const lies = q.key + '|' + Math.round(Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]) * 50);
    if (!q.true || q.chord / s < LEAST_CHORD || seen.has(lies)) { say(); continue; }
    const id = pr.part.id, view = S.views.at(-1)?.id || '', [a, b] = [M(q.a), M(q.b)], half = (pr.across || 0) / s / 2, tall = Math.abs(q.rise) / s, out = Math.sign(q.rise) || 1;
    // the chord: on the inside of the arc, where neither a word nor a line drawn along it is; else past its top
    const l = laid(a, b, 0), all = S.items.filter((it) => it.k === 'path' && (!it.closed || it.w >= 0.3)).flatMap((it) => it.pts.slice(1).map((p, i) => [it.pts[i], p, it.w, it.dim])), long = ([p, r]) => Math.hypot(r[0] - p[0], r[1] - p[1]);
    const lines = all.filter((q) => long(q) > 3 && Math.abs(dot2([q[1][0] - q[0][0], q[1][1] - q[0][1]], l.n)) < 0.3 * long(q));
    const tw = textWidth(lenText(q.chord), dimStyle().h), bad = (off, go = 0) => {
      const p = at(a, l.n, off), e = at(b, l.n, off), m = [(p[0] + e[0]) / 2 + l.n[0] * 1.5 + l.d[0] * go, (p[1] + e[1]) / 2 + l.n[1] * 1.5 + l.d[1] * go], r = tw / 2 + 0.5, box = { x0: m[0] - r * Math.abs(l.d[0]) - 1.6, x1: m[0] + r * Math.abs(l.d[0]) + 1.6, y0: m[1] - r * Math.abs(l.d[1]) - 1.6, y1: m[1] + r * Math.abs(l.d[1]) + 1.6 };
      const along = lines.filter(([u, v]) => { const y = dot2([u[0] - a[0], u[1] - a[1]], l.n) - off, x0 = dot2([u[0] - a[0], u[1] - a[1]], l.d), x1 = dot2([v[0] - a[0], v[1] - a[1]], l.d); return Math.abs(y) < 1.4 && Math.min(x0, x1) < l.l - 2 && Math.max(x0, x1) > 2; }).length;
      return (S.open(box) ? 0 : 1000) + along * 40 + all.reduce((n, it) => n + (cross(p, e, it[0], it[1]) ? (it[3] ? 30 : it[2] >= 0.3 ? 4 : 0) : 0), 0) + (kit.linesAt(S, lenText(q.chord), m[0] - l.n[0] * 1.5 + l.n[0] * 0.8, m[1] - l.n[1] * 1.5 + l.n[1] * 0.8, dimStyle().h, { align: 'center', rot: upright(l.d) }, 0.3) ? 12 : 0);
    };
    const rw = textWidth(lenText(Math.abs(q.rise)), dimStyle().h), rh = tall >= rw + 1 ? rw : dimStyle().h, under = tall >= LEAST_RISE && q.top && tall - half < rh + 0.8 ? rh + 1.2 + dimStyle().h * 0.8 + 1.6 : 0;   // room for the rise's figure when it goes past the foot of its line
    const inside = [6, 9, 12, 15, 18].filter((k) => half + k >= under || k === 18).map((k) => -out * (half + k)), past = [6, 9, 12].map((k) => out * (tall + half + k)), best = [...inside, ...past].flatMap((off, i) => [0, 0.17, -0.17, 0.3, -0.3].map((k, j) => ({ off, shift: k * l.l, cost: bad(off, k * l.l) + i * 3 + j * 2 }))).reduce((m, x) => (x.cost < m.cost ? x : m));
    const own = (pr.arc || pr.pts).map(M), steel = all.filter((q) => q[2] >= 0.3 && !own.some((c) => Math.hypot(c[0] - q[0][0], c[1] - q[0][1]) < half + 2)), lead = q.arcs.length <= 6; if (best.cost >= 1000 || !lead) { say(); continue; }
    seen.add(lies);
    if (tall >= LEAST_RISE && q.top) {   // the rise stands on the chord, drawn as a line of its own
      const f = M(q.top.foot), p = M(q.top.p), label = lenText(Math.abs(q.rise)), H = dimStyle().h, w = textWidth(label, H), room = [0, 6, -6, 12, -12, 18, -18, 24, -24].filter((k) => Math.abs(k) < l.l / 2.5).flatMap((k) => [1, -1].map((side) => ({ k, side })));
      const clear = under ? tall / 2 + rh / 2 + 1.2 : Math.min(half, tall - rh) / 2, way = [(p[0] - f[0]) / tall, (p[1] - f[1]) / tall];   // the figure in the middle of what is open under the steel, not of the whole line; past its foot when that is too little
      const cost = ({ k, side }) => { const m = at(at([(f[0] + p[0]) / 2, (f[1] + p[1]) / 2], way, -clear), l.d, k), x = m[0] + side * (1.2 + w / 2), y = m[1] - H * 0.36, up = tall >= w + 1; if (up) { const c = at(m, l.d, -far(0.8) - H / 2), r = Math.max(H, w) / 2; return (S.open({ x0: c[0] - (Math.abs(way[0]) > 0.7 ? r : H / 2), x1: c[0] + (Math.abs(way[0]) > 0.7 ? r : H / 2), y0: c[1] - (Math.abs(way[0]) > 0.7 ? H / 2 : r), y1: c[1] + (Math.abs(way[0]) > 0.7 ? H / 2 : r) }) ? 0 : 5) + (side < 0 ? 0.1 : 0) + (kit.linesAt(S, label, m[0] - far(0.8) * Math.sin(upright(way)), m[1] + far(0.8) * Math.cos(upright(way)), H, { align: 'center', rot: upright(way) }, 0.3) ? 1 : 0); } return (S.open({ x0: x - w / 2 - 0.6, x1: x + w / 2 + 0.6, y0: y - 0.6, y1: y + H }) ? 0 : 5) + (kit.linesAt(S, label, x, y, H, { align: 'center' }, 0.4) ? 1 : 0); }, spot = room.reduce((m, x) => (cost(x) < cost(m) ? x : m), room[0]);
      const d = alongDim(S, view, f, p, { off: spot.k * (out > 0 ? -1 : 1), value: Math.abs(q.rise), label, side: spot.side, shift: -clear });
      S.P([a, b], { w: 0.13, dash: [4, 1, 0.6, 1] });
      S.taken.push({ x0: d.text[0] - 3, x1: d.text[0] + 3, y0: d.text[1] - 3, y1: d.text[1] + 3 });
    }
    const c = alongDim(S, view, a, b, { off: best.off, shift: best.shift, value: q.chord, from: best.off < 0 === out > 0 ? -out * Math.min(half + 1, 3) : 0 });
    S.taken.push({ x0: c.text[0] - tw / 2 - 1, x1: c.text[0] + tw / 2 + 1, y0: c.text[1] - 1, y1: c.text[1] + 3 });
    q.arcs.forEach((r, i) => radiusMark(S, kit, id + ':R' + (i + 1), M(r.tip), r.way, 'R ' + lenText(r.R) + (q.arcs.length > 1 ? '  ' + String(Math.round(r.angle * 10) / 10) + '°' : ''), { h: 2.2, must: true, flip: true, over: steel }));
    if (tall < LEAST_RISE) pr.said = (pr.said || '') + '  ' + t('roll.ga.rise', { h: lenText(Math.abs(q.rise)) });
  }
}
