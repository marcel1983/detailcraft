/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/gutter-sheet.js — the gutters and downspouts (made.gutters of gutter-build.js) on the drawing of a surface of sheets (cover-sheet.js): the gutter along the edge of a roof, the pipes in front of a wall, the section of each mark of gutter, and a table of how many and where. No DOM.
 *
 *   guttersOn(made, built, of) → { any, gut: [{ q, mark, edge, mine, by, n, at(u) → [u, s] }], down: [{ q, d, mark, mine, by, wall: false, at: [u, s], far } | { …, wall: true, u, col, legs: [[u, s], [u, s]], clips: [s] }] }
 *       on a roof those of its edges, those that another surface holds too; on a wall the pipes that run down in front of it. Without any the drawing is what it was
 *       n    out of the surface there, along it        far    how far out of the edge the pipe stands, mm        col   where the column beside it is; null: none
 *   wetRoom(W, k) → { low, top }      mm of paper that they take at 1:k under and over the surface, whose sheets may end before the line of a valley
 *   drawWet(kit, S, W, { X, Y, k, foot, boxes, view, start }) → [marks that have no room]      what is written goes to `boxes`, for the lines that are drawn later        start: where the line to the first sheet comes down: a word stands beside it where it can
 *   wetBoxes(kit, W, room) → [{ key: 'gutter', mark, list, marks } | { key: 'drains', rows, notes, marks }]      one section for each mark of gutter, and the table, in as many parts as it needs: room(i) → [w, h] of the i-th of these boxes        wetBox(kit, Q, d, x, y, w, h, no, built)   draws one in a room w × h
 *   fallText(mm for each metre) → '0.2 %'
 *
 * A gutter that is less than 2 mm wide on paper is two lines 1.2 apart. A size in the view is written only where there is room for it between its ends: the table has them all. Nothing here says that it is big enough, but where the person asked for it, and then with the sentence that an engineer has to review it.
 */
import { t, locale } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { dot, sub, add, mul, cross } from '../geom.js';
import { lenText, tenthText, dimStyle } from '../dim-style.js';
import { sheetScale } from '../sheet-context.js';
import { sectionOf, lineAt } from './gutter-body.js';
import { sectionAt, OFF } from './trim-body.js';
import { labelsIn } from './trim-sheet.js';
import { roundOf } from './drains.js';
import { pieceId } from './marks.js';
import { edgeName } from './cover-words.js';

const THIN = { w: 0.13 }, LINE = { w: 0.25 }, GREY = { w: 0.13 }, HANGER = { w: 0.1 }, H = 2, TXT = 2.1, BIG = H * 0.72, ROW = BIG + 1.8, GRID = 2, CHAIN = 5, RAD = Math.PI / 180;   // GRID: the grid lines go on so far under the surface
const flatOn = ({ plane }) => { const n3 = cross(plane.u, plane.s); return (p) => { const r = sub(p, plane.o); return [dot(r, plane.u), dot(r, plane.s), dot(r, n3)]; }; }, flat2 = ({ plane }, v) => { const q = [dot(v, plane.u), dot(v, plane.s)], l = Math.hypot(...q) || 1; return q.map((c) => c / l); };
const upright = (l) => Math.abs(l.a[2] - l.b[2]) > Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]) * 4, ends = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, runOf = (key) => Number(/\.(\d+)$/.exec(key)?.[1] || 1), FRONT = 800;   // FRONT: a pipe farther than this from a wall is not in front of it
export const fallText = (v) => (Math.round(v * 10) / 100).toLocaleString(locale(), { maximumFractionDigits: 2 }) + ' %';

export function guttersOn(made, built, of) {
  const gut = [], down = [], put = flatOn(made), [u0, u1] = ends(made.ring, 0), [s0, s1] = ends(made.ring, 1);
  for (const m of built.covers?.values() || []) for (const q of m.gutters || []) {
    const key = q.seats.find((k) => k.startsWith(made.id + '/')), mine = m === made, base = { q, mine, by: m.w }, name = (k) => of.get(pieceId(m, { key: k + '.1' }));
    if (key) {
      const mark = name(q.key); if (mark) gut.push({ ...base, mark, edge: key.slice(made.id.length + 1), n: flat2(made, mine ? q.out : mul(q.h, -1)), at: (u) => put(lineAt(q, u)).slice(0, 2) });
      for (const d of q.downs) { const mk = d.legs.length && name(d.key); if (mk) down.push({ ...base, d, mark: mk, wall: false, at: put(lineAt(q, d.u)).slice(0, 2), n: flat2(made, mine ? q.out : mul(q.h, -1)), far: dot(sub(d.legs[0].a, q.a), [...q.h.slice(0, 2), 0]) * (mine ? 1 : -1) }); }
    } else if (made.kind === 'wall') for (const d of q.downs) {
      const mk = name(d.key), legs = d.legs.map((l) => ({ up: upright(l), a: put(l.a), b: put(l.b) })), L = legs.filter((l) => l.up).sort((a, b) => Math.abs(b.a[1] - b.b[1]) - Math.abs(a.a[1] - a.b[1]))[0]; if (!mk || !L) continue;
      const u = L.a[0], lo = Math.min(L.a[1], L.b[1]), hi = Math.max(L.a[1], L.b[1]); if (!(L.a[2] > 0 && L.a[2] < FRONT) || u < u0 - 200 || u > u1 + 200 || Math.min(hi, s1) - Math.max(lo, s0) < 100) continue;
      const way = m.plane.u, c = d.col === null || d.col === undefined ? null : put(add(d.legs[0].a, mul(way, d.col - d.u)))[0]; down.push({ ...base, d, mark: mk, wall: true, u, col: c, legs: legs.map((l) => [l.a.slice(0, 2), l.b.slice(0, 2)]), clips: (d.clips || []).map((z) => (z - made.plane.o[2]) / (made.plane.s[2] || 1)) });
    }
  }
  return { any: gut.length + down.length > 0, gut, down };
}

/** From where to where it goes out of its edge on paper, and how far its words keep from the edge. */
function bandOf(q, k) { const a = q.x0 / k, b = (q.x0 + q.w) / k; return b - a >= 2 ? [a, b] : q.edge === 'valley' ? [-0.6, 0.6] : [a, a + 1.2]; }
const offOf = (q, k) => Math.max(GRID, bandOf(q, k)[1]), chainOf = (W, k) => W.down.filter((z) => z.wall && z.col !== null && Math.abs(z.col - z.u) > 1).map((z) => ({ z, d: Math.abs(z.col - z.u) })).filter(({ d }) => textWidth(lenText(d), dimStyle().h) + 1 <= d / k);
export function wetRoom(W, k) {
  if (!W.any || !k) return { low: 0, top: 0 }; const of = (y) => Math.max(0, ...W.gut.filter((g) => g.n[1] * y > 0.5).map((g) => Math.max(0, g.q.gap[g.mine ? 0 : 1] ?? 0) / k + offOf(g.q, k) + ROW)), pipes = W.down.some((z) => z.wall); return { low: Math.max(of(-1), pipes ? GRID + ROW + (chainOf(W, k).length ? CHAIN : 0) : 0), top: of(1) };
}

const steps = (to, by = 1) => { const L = [0]; for (let v = by; v <= to; v += by) L.push(v, -v); return L; };
export function drawWet(kit, S, W, { X, Y, k, foot, boxes, view, start = null }) {
  const lost = [], on = ([u, s]) => [X(u), Y(s)], go = (p, v, d) => [p[0] + v[0] * d, p[1] + v[1] * d];
  /** One word beside an edge: p is its place on the edge, n the way out, v along; the nearest free place within `reach`. extra: room after it. */
  const word = (say, p, n, v, off, reach, { extra = 0, bold = true } = {}) => {
    let rot = Math.atan2(v[1], v[0]); while (rot > Math.PI / 2 + 1e-6) rot -= Math.PI; while (rot <= -Math.PI / 2 + 1e-6) rot += Math.PI; const up = [-Math.sin(rot), Math.cos(rot)], along = [Math.cos(rot), Math.sin(rot)], tw = textWidth(say, H, bold), wide = tw + extra;
    const byLine = (z) => start !== null && z.x0 < start + 0.2 && z.x1 > start - 0.2 && z.y0 < foot; for (const beside of start === null ? [false] : [true, false]) for (const d of steps(reach)) {
      const c = go(go(p, along, d), n, off + 0.9 + BIG / 2), e = go(go(c, up, -BIG / 2), along, -wide / 2), P = [e, go(e, along, wide), go(go(e, along, wide), up, BIG), go(e, up, BIG)], z = { x0: Math.min(...P.map((q) => q[0])) - 0.5, x1: Math.max(...P.map((q) => q[0])) + 0.5, y0: Math.min(...P.map((q) => q[1])) - 0.3, y1: Math.max(...P.map((q) => q[1])) + 0.3 };
      if (beside && byLine(z) || !S.open(z)) continue; S.T(say, e[0], e[1], H, { rot, bold }); S.labels.push(say); S.taken.push(z); boxes.push([z.x0, z.x1, z.y0, z.y1]); return { d, c, along, end: go(go(e, along, tw + 1), up, BIG / 2) };
    }
    lost.push(say); return null;
  };
  for (const g of W.gut) {
    const { q, n } = g, [a, b] = bandOf(q, k), P = q.parts.map((p) => [on(g.at(p.u0)), on(g.at(p.u1))]); for (const [p, r] of P) { S.P([go(p, n, a), go(r, n, a)], THIN); S.P([go(p, n, b), go(r, n, b)], LINE); for (const e of [p, r]) S.P([go(e, n, a), go(e, n, b)], THIN); }
    for (const p of q.parts) if (p.hangers.length > 1 && Math.abs(p.hangers[1] - p.hangers[0]) / k >= 3) for (const u of p.hangers.slice(1, -1)) { const e = on(g.at(u)); S.P([go(e, n, a), go(e, n, b)], HANGER); }   // where its hangers are, as far as one can tell them apart
  }
  // the pipes first: their words belong beside them, those of a gutter go anywhere along their part
  for (const z of W.down) if (!z.wall) {
    const g = W.gut.find((y) => y.q === z.q); if (!g) continue; const [a, b] = bandOf(z.q, k), p = on(z.at), [e, f] = [z.q.uv[0], z.q.uv[1]].map((u) => on(g.at(u))), L = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1, v = [(f[0] - e[0]) / L, (f[1] - e[1]) / L], far = Math.max(a + 0.5, Math.min(b - 0.5, z.far / k)), c = go(p, z.n, far), r = Math.max(0.5, Math.min((b - a) / 2, z.d.pipe.a / 2 / k));
    S.C(c, r, { w: 0.18 }); const at = word(z.mark, p, z.n, v, offOf(z.q, k), 9); if (at && Math.abs(at.d) > 2) S.P([go(c, z.n, r), go(at.c, z.n, -BIG / 2 - 0.4)], THIN);
  } else {
    const r = Math.max(0.4, z.d.pipe.a / 2 / k), low = Math.min(...z.legs.flat().map((p) => p[1])), high = Math.max(...z.legs.flat().map((p) => p[1])), x = X(z.u); for (const m of [-r, r]) S.P([[x + m, Y(low)], [x + m, Y(high)]], LINE); for (const s of new Set(z.legs.flat().map((p) => Math.round(p[1] * 10) / 10))) S.P([[x - r, Y(s)], [x + r, Y(s)]], LINE);   // its elbows and its ends
    const C = z.clips, apart = C.length > 1 ? Math.min(...C.slice(1).map((s, i) => Math.abs(s - C[i]))) / k : Infinity; if (apart >= 3) for (const s of C) S.P([[x - r - 0.8, Y(s)], [x + r + 0.8, Y(s)]], THIN);
    const at = word(z.mark, [x, foot], [0, -1], [1, 0], GRID, 9); if (at && Math.abs(at.d) > 2) S.P([[x, foot - 0.4], [at.c[0], at.c[1] + BIG / 2 + 0.4]], THIN);
  }
  for (const g of W.gut) {
    const { q, n } = g; for (const p of q.parts) {
      const e = on(g.at(p.u0)), f = on(g.at(p.u1)), L = Math.hypot(f[0] - e[0], f[1] - e[1]); if (L < 0.5) continue; const v = [(f[0] - e[0]) / L, (f[1] - e[1]) / L], say = g.mark + (q.fall ? '  ' + fallText(q.fall) : ''), at = word(say, [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2], n, v, offOf(q, k), Math.max(0, L / 2 - 3), { extra: q.fall ? 7 : 0 }); if (!at || !q.fall) continue;
      // which way the water goes there: to its low end, or to the nearest pipe
      const here = p.u0 + (p.u1 - p.u0) * (((at.c[0] - e[0]) * v[0] + (at.c[1] - e[1]) * v[1]) / L), near = q.downs.filter((d) => d.legs.length && d.u >= p.u0 && d.u <= p.u1).sort((x, y) => Math.abs(x.u - here) - Math.abs(y.u - here))[0], to = q.way === 'left' ? 1 : q.way === 'right' ? -1 : near ? Math.sign(near.u - here) || 1 : 0; if (!to) continue;
      const w = to * Math.sign(v[0] * at.along[0] + v[1] * at.along[1]), A = w > 0 ? at.end : go(at.end, at.along, 6), B = w > 0 ? go(at.end, at.along, 6) : at.end, d = at.along.map((c) => c * w), o = [-d[1], d[0]]; S.P([A, B], THIN); S.P([B, go(go(B, d, -2), o, 0.5), go(go(B, d, -2), o, -0.5)], { w: 0.1, closed: true, fill: true });
    }
  }
  const y = foot - GRID - ROW - CHAIN + 1.2; for (const { z, d } of chainOf(W, k)) S.dimH(Math.min(X(z.u), X(z.col)), Math.max(X(z.u), X(z.col)), y, y + 1.5, d, view); return lost;
}

// ---------------------------------------------------------------- the section, and the table

const byWord = new Intl.Collator('en', { numeric: true }).compare, list1 = (L) => L.filter(Boolean).join(', '), count = (k, n) => (n > 0 ? t('cdwg.g.n.' + k, { n }) : '');
const sheetOf = (q) => list1([q.t === null || q.t === undefined ? t('cdwg.no-t') : t('cdwg.thick', { t: q.t }), q.label ? t('clist.c.label') + ' ' + q.label : '', q.finish, q.colour]);
const pipeSays = (p) => (p.form === 'round' ? t('cdwg.g.round', { d: lenText(p.a) }) : lenText(p.a) + ' x ' + lenText(p.b));

/** The rows of the table: alike ones are one, with how many there are. */
function rowsOf(W) {
  const M = new Map(), put = (kind, z, k, row) => { const key = JSON.stringify([kind, z.mark, ...k]), r = M.get(key); if (r) r.m++; else M.set(key, { kind, mark: z.mark, m: 1, ...row }); };
  for (const z of W.gut) if (z.mine) { const { q } = z; q.parts.forEach((p, i) => put('g', z, [z.edge, Math.round(p.len), p.n, p.hangers.length, p.caps, !!p.joint], { edge: z.edge, len: p.len, n: p.n, small: { hanger: p.hangers.length, cap: p.caps, joint: p.joint ? 1 : 0, corner: i ? 0 : q.corners || 0 } })); }
  for (const z of W.down) if (z.mine || z.wall) { const { d } = z, off = d.col === null || d.col === undefined ? null : Math.round(Math.abs(d.u - d.col)); put('d', z, [off, Math.round(d.H), d.pieces, d.elbows, !!d.shoe, d.clips.length], { off, len: d.H, n: d.pieces, small: { clip: d.clips.length, elbow: d.elbows, shoe: d.shoe ? 1 : 0 } }); }
  return [...M.values()].sort((a, b) => (a.kind === b.kind ? byWord(a.mark, b.mark) : a.kind === 'g' ? -1 : 1));
}
const placeOf = (r) => (r.kind === 'g' ? edgeName(r.edge) + (r.m > 1 ? ', ' + t('cdwg.g.parts', { n: r.m }) : '') : (r.off === null ? t('cdwg.g.free') : r.off < 1 ? t('cdwg.g.at-col') : t('cdwg.g.by-col', { d: lenText(r.off) })) + (r.m > 1 ? ', ' + t('cdwg.g.times', { n: r.m }) : ''));
const smallOf = (r) => list1(['hanger', 'cap', 'joint', 'corner', 'clip', 'elbow', 'shoe'].map((k) => count(k, r.small[k] || 0))), HEAD = ['cdwg.h.mark', 'cdwg.g.h.place', 'cdwg.h.len', 'cdwg.h.n', 'cdwg.g.h.small'];
/** Where the columns are in a width w: as wide as what stands in them, and what is left is for the place and the small parts. at: of length and pieces their right ends. */
function colsOf(rows, w) {
  const wide = (i, of) => Math.max(textWidth(t(HEAD[i]), TXT, true), ...rows.map((r) => textWidth(of(r), TXT))) + 1.8, m = wide(0, (r) => r.mark), l = wide(2, (r) => lenText(r.len)), n = wide(3, (r) => String(r.n)), left = w - m - l - n, p = left * 0.45; return { at: [0, m, m + p + l - 1.8, m + p + l + n - 1.8, m + p + l + n], place: p - 1.8, small: left - p };
}
const cells = (kit, r, C) => [kit.wrapped(placeOf(r), C.place, TXT), kit.wrapped(smallOf(r), C.small, TXT)], tall = (kit, r, C) => Math.max(...cells(kit, r, C).map((c) => c.length)) * 3 + 0.8;

/** What is said of each mark under the table. */
function saysUnder(W) {
  const out = [], seen = new Set(), once = (k, s) => { if (!seen.has(k)) { seen.add(k); out.push(s); } };
  for (const z of W.gut) if (z.mine) { const { q } = z; once(z.mark, t('cdwg.g.pieces', { mark: z.mark, stock: lenText(q.stock), lap: lenText(q.lap) }) + (q.fall ? ' ' + t('cdwg.g.fall', { p: fallText(q.fall), d: lenText(q.drop || 0) }) : '')); }
  for (const z of W.down) if (z.mine || z.wall) { const p = z.d.pipe; once(z.mark, t('cdwg.g.pipe', { mark: z.mark, size: pipeSays(p), flat: tenthText(z.d.flat ?? roundOf(p)), sheet: sheetOf(p) }) + ' ' + t('cdwg.g.pipe.pieces', { stock: lenText(p.stock), lap: lenText(p.lap) })); }
  if (W.gut.some((z) => z.mine)) out.push(t('cdwg.g.hold')); return out;
}
export function wetBoxes(kit, W, room = () => [54, 40]) {
  const M = new Map(); for (const z of W.gut) (M.get(z.mark) || M.set(z.mark, []).get(z.mark)).push(z); const out = [...M].sort((a, b) => byWord(a[0], b[0])).map(([mark, l]) => ({ key: 'gutter', mark, list: [...l].sort((a, b) => b.mine - a.mine), marks: [mark] }));
  const rows = rowsOf(W), notes = saysUnder(W); if (!rows.length) return out; let w, C, part = null, left = 0; const next = () => { const [wide, high] = room(out.length); w = wide; C = colsOf(rows, w); out.push(part = { key: 'drains', all: rows, rows: [], notes: [], marks: [] }); left = high - 4; }; next();
  for (const r of rows) { let h = tall(kit, r, C); if (h > left && part.rows.length) { next(); h = tall(kit, r, C); } part.rows.push(r); if (!part.marks.includes(r.mark)) part.marks.push(r.mark); left -= h; }
  for (const s of notes) { const high = () => kit.wrapped(s, w, TXT).length * 3; let h = high(); if (h > left && (part.rows.length || part.notes.length)) { next(); h = high(); } part.notes.push(s); left -= h; } return out;
}
export const wetBox = (kit, Q, d, ...o) => (d.key === 'gutter' ? sectionBox : tableBox)(kit, Q, d, ...o);

function tableBox(kit, Q, d, x, y, w) {
  const from = Q.items.length, C = colsOf(d.all, w), at = C.at.map((v) => x + v); Q.toView('cover:drains'); Q.T(t('cdwg.g.title'), x, y - 3, 2.5, { bold: true }); let yy = y - 7.4; if (d.rows.length) { HEAD.forEach((s, i) => Q.T(t(s), at[i], yy, TXT, { bold: true, align: i === 2 || i === 3 ? 'right' : 'left' })); Q.P([[x, yy - 1.1], [x + w, yy - 1.1]], THIN); yy -= 4; }
  for (const r of d.rows) { const [p, s] = cells(kit, r, C); Q.T(r.mark, at[0], yy, TXT); Q.T(lenText(r.len), at[2], yy, TXT, { align: 'right' }); Q.T(String(r.n), at[3], yy, TXT, { align: 'right' }); p.forEach((q, i) => Q.T(q, at[1], yy - i * 3, TXT)); s.forEach((q, i) => Q.T(q, at[4], yy - i * 3, TXT)); yy -= Math.max(p.length, s.length) * 3 + 0.8; }
  if (d.rows.length) yy -= 0.6; for (const s of d.notes) for (const q of kit.wrapped(s, w, TXT)) { Q.T(q, x, yy, TXT); yy -= 3; } Q.toView(null);
  Q.says('cover.drains.' + (d.marks.join('+') || 'notes'), [d.rows.map((r) => [r.mark, r.m, r.edge || '', r.off ?? null, Math.round(r.len), r.n, r.small]), d.notes], from);
}

/** The section of a gutter with what is beside it, in mm from the line of its edge: x away from the building, z up from the top of its back. thin: the sheets, the wall, the trim, and last a hanger. */
export function gutterScene(q, built) {
  const P = sectionOf(q), made = built?.covers?.get(q.id), thin = [], c = Math.hypot(q.out[0], q.out[1]) || 1, reach = Math.max(60, q.w * 0.35), z0 = q.a[2] - q.top, sheet = (side, gap, rise, depth) => {   // side −1: the one it belongs to; rise: of its slope
    const n = Math.hypot(1, rise), a = [side * gap / n, z0 + gap * rise / n], b = [a[0] + side * reach, a[1] + reach * rise], o = [-side * rise / n * depth, depth / n]; for (const k of depth > 0 ? [0, 1] : [0]) thin.push([[a[0] + o[0] * k, a[1] + o[1] * k], [b[0] + o[0] * k, b[1] + o[1] * k]]); if (depth > 0) thin.push([a, [a[0] + o[0], a[1] + o[1]]]);
  };
  sheet(-1, q.edge === 'valley' ? q.gap[0] ?? 0 : Math.max(0, q.gap[0] ?? 0), -q.out[2] / c, made?.shape?.depth || 0); const mate = built?.covers?.get(q.mate?.id), n2 = q.mate?.normal; if (q.edge === 'valley' && mate && n2) sheet(1, q.gap[1] ?? 0, Math.hypot(n2[0], n2[1]) / (Math.abs(n2[2]) || 1), mate.shape?.depth || 0);
  if (q.edge !== 'valley' && mate?.kind === 'wall') { const low = Math.min(...P.map((p) => p[1])) - 25, D = mate.shape?.depth || 0; const at = q.x0 - (q.off || 5); for (const x of D > 0 ? [at, at - D] : [at]) thin.push([[x, 0], [x, low]]); }
  const bent = made?.trims?.find((y) => y.edge === q.edge && y.run === runOf(q.key)); if (bent && q.edge !== 'valley') { const S = sectionAt(bent, made.shape?.depth || 0, mate?.shape?.depth ?? null).map(([x, y]) => [bent.out, bent.normal].reduce((p, v, i) => { const k = i ? y - OFF : x; return [p[0] + (v[0] * q.h[0] + v[1] * q.h[1]) * k, p[1] + v[2] * k]; }, [0, z0])); thin.push(S); }
  const far = ends(P, 0)[1]; thin.push([P[0], [far, Math.max(...P.filter((p) => p[0] > far - 0.01).map((p) => p[1]))]]);   // what holds it: a bar, for no real part was chosen
  return { P, thin };
}
/** Its lines and sizes in a room [w, h] of paper around 0, 0. lost: a size had no room. */
export function gutterAt(q, built, [w, h], scaleOf) {
  const { P, thin } = gutterScene(q, built), all = [...P, ...thin.flat()], X = ends(all, 0), Z = ends(all, 1), k = scaleOf(X[1] - X[0], Z[1] - Z[0]), on = ([x, z]) => [(x - (X[0] + X[1]) / 2) / k, (z - (Z[0] + Z[1]) / 2) / k], lines = [{ pts: P.map(on), w: 0.5 }, ...thin.map((l) => ({ pts: l.map(on), ...GREY }))], { label, labels } = labelsIn([w, h], lines);
  const turn = (n, g) => [n[0] * Math.cos(g * RAD) - n[1] * Math.sin(g * RAD), n[0] * Math.sin(g * RAD) + n[1] * Math.cos(g * RAD)], put = (s, a, b) => { const p = on(a), r = on(b), l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, n = [(r[1] - p[1]) / l, (p[0] - r[0]) / l]; return label(tenthText(s), [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2], [0, 180, 30, -30, 150, -150, 60, -60].map((g) => turn(n, g))); }; let lost = false;   // outside of it first, for it is open at the top
  if (q.form === 'half') { const low = P.reduce((a, p) => (p[1] < a[1] ? p : a)); if (!put(q.w, [low[0] - 1, low[1]], [low[0] + 1, low[1]])) lost = true; if (q.back > 0 && !put(q.back, P[0], P[1])) lost = true; if (q.lip > 0 && !put(q.lip, P.at(-2), P.at(-1))) lost = true; }
  else { const said = new Set(); (q.legs || []).forEach(([l], i) => { const key = q.edge === 'valley' ? Math.round(l * 10) : i; if (said.has(key)) return; said.add(key); if (!put(l, P[i], P[i + 1])) lost = true; }); }
  return { k, lines, labels, lost };
}
/** The result of the aid for its size, only where the person wants it on the drawing. Of several gutters with one mark the one that comes out worst. */
const worst = (L) => L.map((z) => z.q).filter((q) => q.rec?.rain?.shown && q.size).sort((a, b) => Number(a.size.ok) - Number(b.size.ok) || Number(!!a.size.closed) - Number(!!b.size.closed))[0] || L[0].q;
function sizeSays(q) {
  const z = q.size, R = q.rec?.rain; if (!R?.shown || !z) return []; const n = (v, d) => v.toLocaleString(locale(), { maximumFractionDigits: d }), i = dimStyle().units === 'ftin' ? n(R.i / 25.4, 2) + ' in/h' : n(R.i, 1) + ' mm/h'; return [z.closed ? t('cdwg.g.size.closed') : t(z.ok ? 'cdwg.g.size.ok' : 'cdwg.g.size.small', { i, src: R.src }), t('cdwg.g.size.review')];
}
function sectionBox(kit, Q, d, x, y, w, h, no, built) {
  const q = d.list[0].q, mine = d.list.filter((z) => z.mine), from = Q.items.length, id = 'cover:gutter:' + d.mark, others = [...new Set(d.list.filter((z) => !z.mine).map((z) => t('cdwg.t.with', { edge: edgeName(z.edge), no: no(z.by) })))], sized = worst(d.list), away = [...new Set(mine.filter((z) => z.q.off).map((z) => lenText(z.q.off)))], miss = d.list.some((z) => z.q.miss > 0), sizes = t('cdwg.g.size.' + (q.edge === 'valley' ? 'valley' : q.form), { w: tenthText(q.w), back: tenthText(q.back), front: tenthText(q.front || 0), lip: tenthText(q.lip || 0), foot: tenthText(q.foot || 0) });
  const say = (lost) => [t('cdwg.g.form.' + (q.edge === 'valley' ? 'valley' : q.form)) + (lost ? ' ' + sizes : ''), ...[...new Set(mine.map((z) => z.edge))].map((e) => t('cdwg.g.run', { edge: edgeName(e), len: lenText(mine.filter((z) => z.edge === e).reduce((s, z) => s + z.q.len, 0)) })), ...others, t(q.form === 'k' ? 'cdwg.g.flat.k' : 'cdwg.t.flat', { flat: tenthText(q.flat) }) + ' ' + sheetOf(q).replace(/^./, (c) => c.toUpperCase()) + '.', ...(away.length ? [t('cdwg.g.off', { d: away.join(', ') })] : []), ...(miss ? [t('cdwg.g.miss')] : []), ...sizeSays(sized)];
  let lines, room, R, lost = false; for (let i = 0; i < 2; i++) { lines = say(lost).flatMap((s) => kit.wrapped(s, w, TXT)); room = Math.max(8, h - 6 - lines.length * 3 - 1); R = gutterAt(q, built, [w, room], (a, b) => sheetScale('details', Math.max(5, kit.pickScale(a, Math.max(6, w - 20)), kit.pickScale(b, Math.max(4, room - 8))))); if (!R.lost || lost) break; lost = true; }
  const cx = x + w / 2, cy = y - 5 - room / 2; Q.toView(null); Q.T(d.mark + '   ' + kit.ratio(R.k), x, y - 3, 2.5, { bold: true }); Q.toView(id, R.k); for (const l of R.lines) Q.P(l.pts.map((p) => [cx + p[0], cy + p[1]]), { w: l.w }); for (const l of R.labels) Q.T(l.s, cx + l.x, cy + l.y, TXT, { align: 'center' });
  Q.toView(null); let yy = y - h + lines.length * 3 - 2; for (const s of lines) { Q.T(s, x, yy, TXT); yy -= 3; }
  Q.says('cover.gutter.' + d.mark, [q.form, q.legs, q.w, q.back, q.front, q.lip, q.foot, q.flat, q.t, q.label, q.finish, q.colour, d.list.map((z) => [z.edge, z.mine, Math.round(z.q.len)]), ...(away.length || miss ? [away, miss] : []), ...(sizeSays(sized).length ? [sized.rec.rain, sized.size.ok, sized.size.closed || ''] : [])], from);
}
/** What the notes of the drawing say of them. */
export const wetNotes = (W) => [[t('cdwg.g.title'), true], [t(W.gut.length ? 'cdwg.g.note' : 'cdwg.g.note.wall', { marks: [W.gut, W.down].flatMap((L) => [...new Set(L.map((z) => z.mark))].sort(byWord)).join(', ') }), false]];
export const wetSaid = (W) => [W.gut.map((g) => [g.mark, g.edge, g.q.fall || 0, g.q.way || g.q.slope || 0, [Math.round(g.q.x0), Math.round(g.q.w)], g.q.parts.map((p) => [g.at(p.u0), g.at(p.u1)].map((p) => p.map(Math.round)))]), W.down.map((z) => [z.mark, ...(z.wall ? [Math.round(z.u), z.legs.map((l) => l.map((p) => p.map(Math.round))), z.clips.map(Math.round)] : [z.at.map(Math.round)])])];
