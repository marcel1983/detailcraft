/* SPDX-License-Identifier: Apache-2.0 */
/**
 * embed-sheet.js — the setting drawing of the plates cast into concrete (conn-embed.js), for who places them in the forms: each kind of plate as one looks at the concrete and from
 * the side, with its studs, the holes for the forms and what is welded on it, and a list of where each one goes. The shop's own drawing of it is an assembly sheet like any other. No DOM.
 *
 *   embedSheets(kit, state, built, marks, i) → [sheet] or null       kit: drawings.js KIT; kind 'anchor', ids 'embeds', 'embeds:2' …
 */
import { t } from './i18n.js';
import { sub, dot, cross, mul, add } from './geom.js';
import { textWidth } from './pdf.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { STUD_HEADS, studPoint } from './studs.js';
import { placeOf } from './site-places.js';
import { allParams } from './conn-kinds.js';

const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.5), DASH = { w: 0.25, dash: [2, 1] }, sgn = (z) => (z >= 0 ? '+' : '') + lenText(z);
/** The plate as one looks at the concrete: x to the right and y up from its middle. */
function lookAt(built, marks, c) {
  const p = built.byId.get(c.id + '.embed'), q = built.studs?.get(c.id + '.embed'); if (!p || !q) return null;
  const f = p.frame, n = mul(f.v, -1), right = cross(f.x, n), W = p.profile.b, T = p.profile.t, mid = add(add(f.o, mul(f.x, p.length / 2)), mul(n, T / 2)), at = (w) => { const r = sub(w, mid); return [dot(r, right), dot(r, f.x), dot(r, n)]; };
  const on = (x, u) => at(add(add(f.o, mul(f.x, x)), mul(f.u, u))), tab = built.byId.get(c.id + '.plate'), loops = tab ? [[[0, -1], [0, 1], [1, 1], [1, -1]].map(([e, s]) => at(add(e ? tab.end : tab.start, mul(tab.frame.u, s * tab.profile.b / 2))))] : [];
  const beam = built.byId.get(c.beam), sec = tab ? [] : beam.profile.loops.map((l) => l.map(([u, v]) => at(add(add(beam.frame.o, mul(beam.frame.u, u)), mul(beam.frame.v, v + beam.voff)))));
  return { c, p, q, n, W, H: p.length, T, mid, mark: marks.asmMark.get(marks.asmOf.get(p.id)) || '', studs: q.at.map((a) => at(studPoint(p, q, a).foot)), holes: p.holes.map((h) => ({ at: on(h.x, h.y), d: h.d })), tab, loops, sec };
}
const faces = ([x, y]) => { const a = Math.round(((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) * 10) / 10 % 360; return { 0: 'x+', 90: 'y+', 180: 'x−', 270: 'y−' }[a] || a + '°'; };

export function embedSheets(kit, state, built, marks, i) {
  const all = state.connections.filter((c) => c.type === 'embed').map((c) => lookAt(built, marks, c)).filter(Boolean); if (!all.length) return null;
  const kinds = new Map(); for (const g of all) kinds.set(g.mark, [...(kinds.get(g.mark) || []), g]);
  const A = kit.area(), TH = { w: 0.18 }, known = all.some((g) => g.c.design?.anc), far = t('anc.far'), edge = (v) => (v ? lenText(v) : far);
  const head = ['mark', 'place', 'level', 'face', ...(known ? ['edges', 'thick'] : [])].map((k) => t('embed.sheet.' + k)), rows = all.map((g) => { const a = g.c.design?.anc; return [g.mark, placeOf(state, g.mid, [g.mid[0], g.mid[1], g.mid[2] + 1000]), sgn(g.mid[2]), faces(g.n), ...(known ? (a ? [['xm', 'xp', 'yp', 'ym'].map((k) => edge(a.edges?.[k])).join(' / '), a.ha ? lenText(a.ha) : ''] : ['', '']) : [])]; }).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || a[1].localeCompare(b[1], 'en', { numeric: true }));
  const widths = head.map((h, k) => Math.max(...[head, ...rows].map((r) => textWidth(r[k], 2.2, true))) + 3), tableW = Math.max(60, widths.reduce((a, b) => a + b, 0)), x0 = A.x1 - tableW, cols = Math.max(1, Math.floor((x0 - A.x0 - 6) / 135)), w = (x0 - A.x0 - 6) / cols, h = (A.y1 - A.y0) / 2, per = cols * 2, deep = Math.floor((A.y1 - A.y0 - 40) / 4.4), list = [...kinds], out = [];
  for (let n = 0; n * per < list.length || n * deep < rows.length; n++) {
    const S = kit.sheetBuilder(); kit.frameOfSheet(S);
    S.T(t('embed.sheet.title'), A.x0 + 2, A.y1 + 8, 3.5, { bold: true }); S.T(t('embed.sheet.sub'), A.x0 + 2, A.y1 + 3.5, 2);
    const scales = list.slice(n * per, (n + 1) * per).map(([mark, l], k) => figure(S, mark, l, A.x0 + 2 + (k % cols) * w, A.y1 - 2 - Math.floor(k / cols) * h, w - 4, h - 6));
    let y = A.y1 - 2; const part = rows.slice(n * deep, (n + 1) * deep);
    if (part.length) {
      S.T(t('embed.sheet.list'), x0, y, 2.8, { bold: true }); y -= 5;
      [head, ...part].forEach((r, ri) => { let x = x0; r.forEach((s, k) => { S.T(s, x, y, 2.2, { bold: !ri }); x += widths[k]; }); if (!ri) S.P([[x0, y - 1.3], [A.x1, y - 1.3]], TH); y -= 4.4; }); y -= 3;
      for (const s of [t('embed.sheet.note'), ...(known ? [t('embed.sheet.note.edges')] : [])].flatMap((q) => kit.wrapped(q, A.x1 - x0, 2))) { S.T(s, x0, y, 2); y -= 3.2; }
    }
    S.toView(null); const same = new Set(scales).size === 1;
    out.push({ id: 'embeds' + (n ? ':' + (n + 1) : ''), kind: 'anchor', title: t('embed.sheet.title'), scale: same ? kit.ratio(scales[0]) : t('sheet.field.scales'), S, sortKey: i + n });
  }
  return out;

  /** One kind of plate, in a room w × h with its upper left corner at (x, y): from the front, and from the side in the concrete. */
  function figure(S, mark, l, x, y, w, h) {
    const g = l[0], s = g.q.spec, p = allParams(g.c), dark = s.length + g.T, k = sheetScale('details', Math.max(kit.pickScale(g.W + dark, w - 66), kit.pickScale(g.H, h - 53))), cx = x + 20 + g.W / 2 / k, cy = y - 22 - (h - 40) / 2, X = (v) => cx + v / k, Y = (v) => cy + v / k, id = 'ep:' + mark, pt = ([a, b]) => [X(a), Y(b)];
    S.T(mark + '   ' + t('embed.sheet.count', { n: l.length }) + '   ' + kit.ratio(k), x, y - 1, 3, { bold: true });
    S.T(t('embed.sheet.plate', { size: [g.T, g.W, g.H].map(sizeText).join(' x '), grade: g.p.material }), x, y - 5, 2.2); S.T(t('embed.sheet.studs', { n: g.studs.length, d: sizeText(s.d), length: lenText(s.length) }) + (g.holes.length ? '   ' + t('embed.sheet.holes', { n: g.holes.length, d: sizeText(g.holes[0].d) }) : ''), x, y - 8.6, 2.2);
    S.toView(id, k);
    S.rect(X(-g.W / 2), Y(-g.H / 2), X(g.W / 2), Y(g.H / 2), { w: 0.5 });
    for (const q of g.studs) { S.C(pt(q), s.d / 2 / k, DASH); S.C(pt(q), STUD_HEADS[s.d].D / 2 / k, { ...DASH, w: 0.18 }); }
    for (const q of g.holes) S.C(pt(q.at), Math.max(0.4, q.d / 2 / k), { w: 0.35, hole: { d: q.d } });
    if (g.tab) { const e = g.loops[0], t2 = p.tp / 2, u = (e[0][0] + e[2][0]) / 2, b = Math.min(...e.map((q) => q[1])), a = Math.max(...e.map((q) => q[1])); S.rect(X(u - t2), Y(b), X(u + t2), Y(a), { w: 0.35 }); } else for (const q of g.sec) S.P(q.map(pt), { w: 0.25, closed: true });
    S.P([[X(0), Y(-g.H / 2) - 2], [X(0), Y(g.H / 2) + 2]], kit.STYLE.center); S.P([[X(-g.W / 2) - 2, Y(0)], [X(g.W / 2) + 2, Y(0)]], kit.STYLE.center);
    const sx = uniq(g.studs.map((q) => q[0])), sy = uniq(g.studs.map((q) => q[1])), hx = uniq(g.holes.map((q) => q.at[0])), hy = uniq(g.holes.map((q) => q.at[1])), L = X(-g.W / 2), B = Y(-g.H / 2), Tp = Y(g.H / 2);
    S.chainH(uniq([-g.W / 2, ...sx, g.W / 2]), X, B - 6, B - 1, -5, id); S.chainV(uniq([-g.H / 2, ...sy, g.H / 2]), Y, L - 6, L - 1, -5, id);
    if (hx.length) S.chainH(uniq([-g.W / 2, ...hx, g.W / 2]), X, Tp + 5, Tp + 1, 5, id);
    // from the side: the concrete to the right, cut off past the studs
    const at = id + ':s', zx = (v) => X(g.W / 2) + 18 + v / k, end = zx(dark) + 5; S.toView(at, k);
    S.rect(zx(0), Y(-g.H / 2), zx(g.T), Y(g.H / 2), { w: 0.5 }); S.P([[zx(0), Y(g.H / 2)], [zx(0), Y(g.H / 2) + 4]], TH); S.P([[zx(0), Y(-g.H / 2)], [zx(0), Y(-g.H / 2) - 4]], TH);
    const hd = STUD_HEADS[s.d]; for (const v of sy) { S.rect(zx(g.T), Y(v - s.d / 2), zx(dark - hd.T), Y(v + s.d / 2), { w: 0.3 }); S.rect(zx(dark - hd.T), Y(v - hd.D / 2), zx(dark), Y(v + hd.D / 2), { w: 0.3 }); }
    if (g.tab) { const e = g.loops[0], out2 = Math.max(...e.map((q) => q[2])), b = Math.min(...e.map((q) => q[1])), a = Math.max(...e.map((q) => q[1])), l2 = Math.min(out2 / k, 12); S.P([[zx(0), Y(b)], [zx(0) - l2, Y(b)], [zx(0) - l2, Y(a)], [zx(0), Y(a)]], { w: 0.3 }); }
    for (const [yy, m] of [[Y(g.H / 2) + 4, 1], [Y(-g.H / 2) - 4, -1]]) for (let q = zx(0) + 1; q < end; q += 3) S.P([[q, yy], [Math.min(end, q + 1.5), yy + m * 1.5]], { w: 0.13 });
    S.chainH([0, g.T, dark], zx, B - 11, B - 6, -5, at);
    S.toView(null); return k;
  }
}
