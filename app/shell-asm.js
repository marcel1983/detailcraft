/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-asm.js — the assembly sheet of a formed plate (shell.js) with what is welded to it: seen from the front, from the right and from above in its own axes,
 * hidden lines out, with the heights of its joints, the angles of its seams, where the other pieces stand round it, the weld symbols and the part list. No DOM.
 *   shellSheet(kit, { state, built, marks }, row) → a sheet for drawings.js, or null for an assembly whose main part is no formed plate
 */
import { t } from './i18n.js';
import { paintNotes } from './paint-notes.js';
import { lenText, spread as far } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { viewOf, partSolid } from './solidview.js';
import { joined, twistEnds } from './shell-prims.js';
import { shapeWords } from './shell-sheet.js';
import { sub, dot, mul, toLocal } from './geom.js';
import { handTip } from './hand-welds.js';

const deg = (a) => String(Math.round((((a % 360) + 360) % 360) * 10) / 10) + '°', LINE = { w: 0.35 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] };

/** The center of a round pad: half way up its line, out on the plate at the angle of its circle. */
const padCenter = (p) => { const F = p.shellFrame, q = p.shell.rec, a = q.rim.at * Math.PI / 180, r = q.s0.r; return [0, 1, 2].map((i) => F.o[i] + F.x[i] * q.rim.z + (F.u[i] * Math.cos(a) + F.v[i] * Math.sin(a)) * r); };
/** [the center] of a round plate whose line runs up its middle from its lower edge, along the axis of the sheet; else null. */
function discCenter(p, f) {
  const l = p.outline?.pts; if (p.type !== 'plate' || l?.length !== 4 || !l.every((q) => Math.abs(q[2] - (Math.SQRT2 - 1)) < 1e-6) || Math.abs(dot(p.frame.x, f.x)) < 0.9999) return null; const r = Math.hypot(...sub(p.end, p.start)) / 2, c = [0, 1].map((i) => l.reduce((s, q) => s + q[i], 0) / 4);
  return Math.abs(c[0] - r) < 0.01 && Math.abs(c[1]) < 0.01 && l.every((q) => Math.abs(Math.hypot(q[0] - c[0], q[1] - c[1]) - r) < 0.01) ? [[0, 1, 2].map((i) => (p.start[i] + p.end[i]) / 2)] : null;
}

export function shellSheet(kit, { state, built, marks }, row) {
  const main = built.byId.get(row.ids[0]); if (!main?.shell) return null;
  const { SHEET, ratio, pickScale, partList, assemblyGeometry, weldWords, weldLook, weldId, wrapped } = kit, W = SHEET.w, H = SHEET.h, S = kit.sheetBuilder(), G = assemblyGeometry(built, marks, row.ids[0]); kit.frameOfSheet(S);
  const parts = [main, ...G.subs], f = main.shellFrame, lies = main.shell.rec.kind === 'twist' || main.shell.rec.kind === 'warp', solids = parts.map(partSolid), pts = solids.flatMap((s) => s.faces.flatMap((q) => q.loops[0])), title = t('sheet.asm.title', { mark: row.mark });
  // upright: the axis up; a twisted plate lies, its axis to the right
  const LOOKS = lies ? { front: { R: f.x, U: f.u, N: f.v }, side: { R: mul(f.v, -1), U: f.u, N: f.x }, top: { R: f.x, U: mul(f.v, -1), N: f.u } } : { front: { R: f.u, U: f.x, N: mul(f.v, -1) }, side: { R: f.v, U: f.x, N: f.u }, top: { R: f.u, U: f.v, N: f.x } };
  const box = Object.fromEntries(Object.entries(LOOKS).map(([k, L]) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { const q = sub(p, f.o), x = dot(q, L.R), y = dot(q, L.U); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [k, { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }]; }));
  S.T(title, 22, H - 18, 4.2, { bold: true });
  const list = partList(S, G, marks, row, (w) => W - 16 - w, H - 20), nx = Math.max(W * 0.6, list.left), roomW = nx - 22 - 40 - 34 - 24, roomH = H - 40 - 22 - 32 - 30 - 12;
  const n = sheetScale('views', Math.max(pickScale(box.front.w + box.side.w, roomW), pickScale(box.front.h + box.top.h, roomH))), X0 = 54, topY = H - 38, at = {};
  at.top = { x: X0, y: topY - box.top.h / n }; at.front = { x: X0, y: at.top.y - 32 - box.front.h / n }; at.side = { x: X0 + box.front.w / n + 34, y: at.front.y };
  const M = (k) => { const b = box[k], a = at[k]; return (p) => [a.x + (p[0] - b.x0) / n, a.y + (p[1] - b.y0) / n]; }, seen = {}, to = (k) => { const L = LOOKS[k], m = M(k); return (w) => { const q = sub(w, f.o); return m([dot(q, L.R), dot(q, L.U)]); }; };
  for (const k of ['top', 'front', 'side']) {
    const b = box[k], m = M(k), L = LOOKS[k], got = seen[k] = viewOf(solids, { o: f.o, spots: G.welds.filter((w) => w.hand).map((w) => ({ p: handTip(w), w })), ...L, win: [b.x0 - 1, b.x1 + 1, b.y0 - 1, b.y1 + 1], step: Math.max(5, n) });
    S.T(t('shell.asm.' + k) + ' ' + ratio(n), at[k].x, at[k].y + b.h / n + (k === 'top' ? 5 : 12), 2.8, { bold: true }); S.toView(k, n);
    const ends = k === 'side' && main.shell.rec.kind === 'twist' && !G.subs.length ? twistEnds(main, L) : null, o = ends && [dot(f.o, L.R), dot(f.o, L.U)], off = ([x, y]) => m([x - o[0], y - o[1]]);
    for (const l of ends ? [] : joined(got.lines)) S.P(l.map(m), LINE);
    if (ends) { for (const l of ends.lines) S.P(l.map(off), LINE); for (const l of ends.dashed) S.P(l.map(off), { w: 0.18, dash: [1.5, 1] }); const q = ends.label, [x, y] = off(q.p); S.T(String(Math.round(q.deg * 100) / 100) + '°', x + q.out[0] * 5, y + q.out[1] * 4 - 0.8, 2.2, { align: 'center' }); }
    for (const [i, p] of parts.entries()) S.region('part:' + p.id, solids[i].faces.flatMap((q) => q.loops[0]).map(to(k)));
    S.taken.push({ x0: at[k].x, x1: at[k].x + 60, y0: at[k].y + b.h / n + (k === 'top' ? 4 : 11), y1: at[k].y + b.h / n + (k === 'top' ? 9 : 16) });
    S.toView(null);
  }
  // ---- heights and widths ----
  const along = (w) => toLocal(f, w).x, round = parts.filter((p) => p.shell && p.shell.rec.kind === 'cone'), F = box.front, ey = (z) => at.front.y + (z - F.y0) / n, ex = (x) => at.front.x + (x - F.x0) / n, near = (l, e) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > e);
  S.toView('front');
  if (!lies) {
    const joints = near(round.flatMap((p) => { const a = along(p.shellFrame.o), l = p.shell.H; return [a, a + l]; }).filter((z) => z > F.y0 + 6 && z < F.y1 - 6), 6);
    S.chainV([F.y0, ...joints, F.y1], (z) => ey(z), at.front.x - far(8), at.front.x - 1, -far(7), 'front');
    // below, the size over the lower edge; above, how the upper edge stands over it
    const across = (z, way = f.u) => { const l = pts.filter((p) => Math.abs(along(p) - z) < Math.max(0.5, main.shell.t)).map((p) => dot(sub(p, f.o), way)); return l.length > 2 && Math.max(...l) - Math.min(...l) > 4 * main.shell.t ? [Math.min(...l), Math.max(...l)] : null; }, lo = across(F.y0), hi = across(F.y1);
    if (lo) S.dimH(ex(lo[0]), ex(lo[1]), ey(F.y0) - far(8), ey(F.y0) - 1, lo[1] - lo[0], 'front');
    if (hi && lo && (Math.abs(hi[0] - lo[0]) > 1 || Math.abs(hi[1] - lo[1]) > 1)) { const xs = near([...lo, ...hi], 1); xs.slice(1).forEach((x, i) => S.dimH(ex(xs[i]), ex(x), ey(F.y1) + far(6), ey(F.y1) + 1, x - xs[i], 'front')); }
    // from the side the same, where it is another shape there: a rectangle's other side, a top that stands off to it
    const lo2 = across(F.y0, f.v), hi2 = across(F.y1, f.v), other = (p, q) => !!p !== !!q || (p && q && p.some((v, i) => Math.abs(v - q[i]) > 1));
    if (other(lo, lo2) || other(hi, hi2)) {
      const sx = (x) => at.side.x + (x - box.side.x0) / n; S.toView('side'); if (lo2) S.dimH(sx(lo2[0]), sx(lo2[1]), ey(F.y0) - far(8), ey(F.y0) - 1, lo2[1] - lo2[0], 'side');
      if (hi2 && lo2 && other(hi2, lo2)) { const xs = near([...lo2, ...hi2], 1); xs.slice(1).forEach((x, i) => S.dimH(sx(xs[i]), sx(x), ey(F.y1) + far(6), ey(F.y1) + 1, x - xs[i], 'side')); } S.toView('front');
    }
  } else { S.dimH(ex(F.x0), ex(F.x1), ey(F.y0) - far(8), ey(F.y0) - 1, F.w, 'front'); S.dimV(ey(F.y0), ey(F.y1), ex(F.x0) - far(8), ex(F.x0) - 1, F.h, 'front'); }
  S.taken.push({ x0: at.front.x - far(17) - 4, x1: at.front.x - far(8) + 2, y0: ey(F.y0), y1: ey(F.y1) });   // the figures there
  if (main.shell.rec.kind === 'helix') { const b = box.top, m = M('top'), [x0, y0] = m([b.x0, b.y0]), [x1, y1] = m([b.x1, b.y1]); S.toView('top'); S.dimV(y0, y1, x1 + far(8), x1 + 1, b.h, 'top'); S.dimH(x0, x1, y0 - far(6), y0 - 1, b.w, 'top'); }
  S.toView(null);
  // how far its top stands off the center of its foot, over all its courses
  const topEnd = round.map((p) => { const o = p.shell.rec.off || [0, 0], F0 = p.shellFrame; return toLocal(f, [0, 1, 2].map((i) => F0.o[i] + F0.x[i] * p.shell.H + F0.u[i] * o[0] + F0.v[i] * o[1])); }).reduce((b, q) => (!b || q.x > b.x ? q : b), null), offBy = !lies && topEnd && (Math.abs(topEnd.u) > 0.5 || Math.abs(topEnd.v) > 0.5) ? topEnd : null;
  // ---- round the axis: the seams and the other pieces ----
  const ring = [], others = G.subs.filter((p) => !p.shell || p.shell.rec.rim), c = to('top');
  if (!lies) {
    S.toView('top'); const o = c(f.o), R = Math.max(box.top.w, box.top.h) / 2 / n, say = (a, words, r0 = 0) => { const e = a * Math.PI / 180, d = [Math.cos(e), Math.sin(e)], r = R + 4; S.P([[o[0] + d[0] * r0, o[1] + d[1] * r0], [o[0] + d[0] * r, o[1] + d[1] * r]], AXIS); S.labelFree(words, [[o[0] + d[0] * (r + 1.5), o[1] + d[1] * (r + 1.5) - 0.8, { align: d[0] > 0.3 ? 'left' : d[0] < -0.3 ? 'right' : 'center' }], [o[0] + d[0] * (r + 5), o[1] + d[1] * (r + 5) - 0.8, { align: 'center' }]], 2.2); };
    S.P([[o[0] - 3, o[1]], [o[0] + 3, o[1]]], AXIS); S.P([[o[0], o[1] - 3], [o[0], o[1] + 3]], AXIS);
    if (round.length && round.length <= 40) for (const p of round) { if (p.shell.rec.rim) continue; const turn = Math.atan2(dot(p.shellFrame.u, f.v), dot(p.shellFrame.u, f.u)) * 180 / Math.PI, a = turn + p.shell.rec.from; if (!ring.some((q) => Math.abs(((q - a + 540) % 360) - 180) < 0.1)) ring.push(a); }
    for (const a of ring.slice(0, 12)) say(a, t('shell.asm.seam', { a: deg(a) }), R * 0.55);
    S.toView(null);
  }
  // round the center of the section at that height: a cone may lean
  const center = (w) => { const s = round.find((p) => { const x = toLocal(p.shellFrame, w).x; return x >= -1 && x <= p.shell.H + 1; }), o = s?.shell.rec.off; if (!o) return [0, 0]; const k = toLocal(s.shellFrame, w).x / s.shell.H, F0 = s.shellFrame, q = toLocal(f, [0, 1, 2].map((i) => F0.o[i] + F0.u[i] * o[0] * k + F0.v[i] * o[1] * k)); return [q.u, q.v]; };
  // a round plate that stands upright, and a round pad: by their center
  const place = (p) => { const e = (p.shell?.rec.rim ? [padCenter(p)] : discCenter(p, f) || [p.start, p.end]).map((w) => { const q = toLocal(f, w), g = center(w); q.u -= g[0]; q.v -= g[1]; return { r: Math.hypot(q.u, q.v), a: Math.atan2(q.v, q.u) * 180 / Math.PI, x: q.x }; }).sort((a, b) => b.r - a.r)[0]; return [marks.partMark.get(p.id) || '', deg(e.a), lenText(Math.round(e.x)), lenText(Math.round(e.r))]; };
  // ---- marks and welds ----
  const told = new Set();
  for (const k of ['front', 'side', 'top']) { S.toView(k); const shown = new Map(seen[k].tips.map((q) => [q.part.id, M(k)(q.p)])); for (const p of parts) { const m = marks.partMark.get(p.id); if (told.has(m)) continue; const same = parts.filter((q) => marks.partMark.get(q.id) === m && shown.has(q.id)), mid = (q) => { const i = parts.indexOf(q), l = solids[i].faces.filter((r) => dot(r.n, LOOKS[k].N) > 0.2).flatMap((r) => r.loops[0]); if (!l.length) return null; const g = l.reduce((a, r) => a.map((v, j) => v + r[j] / l.length), [0, 0, 0]); return { q, g, d: dot(sub(g, f.o), LOOKS[k].N) }; }, best = same.map(mid).filter(Boolean).sort((a, b) => b.d - a.d)[0]; if (!best || (best.q.shell && best.d < 0 && k !== 'top')) continue; told.add(m); const q = best.q.shell ? to(k)(best.g) : shown.get(best.q.id); S.mark('mark', m, q, () => S.labelFree(m, best.q.shell ? [[q[0], q[1], { align: 'center' }], [q[0], q[1] + 5, { align: 'center' }], [q[0], q[1] - 5, { align: 'center' }]] : [[q[0] + 3, q[1] + 3], [q[0] - 3, q[1] + 3, { align: 'right' }], [q[0] + 3, q[1] - 5]], 2.6, [q])); } }
  const kinds = new Map(); for (const w of G.welds) { const k = JSON.stringify([w.kind, w.size, weldWords(w, marks)]), l = kinds.get(k); if (l) l.push(w); else kinds.set(k, [w]); }
  // one symbol for all the joints alike, where the first of them can be seen
  const alike = new Map(); for (const w of G.welds) { if (!w.hand) continue; const l = w.path, d = Math.abs(along(l[0]) - along(l[l.length - 1])), k = JSON.stringify([w.kind, w.size, w.groove, w.field, w.sides, !!w.allRound, d > 1]); (alike.get(k) || alike.set(k, []).get(k)).push(w); }
  for (const l of [...alike.values()].slice(0, 12)) { const k = ['front', 'side', 'top'].find((v) => seen[v].seen.some((q) => l.includes(q.w))) || ['front', 'side', 'top'].find((v) => seen[v].tips.some((q) => q.part.id !== main.id && l.some((w) => w.between.includes(q.part.id)))) || 'front', here = seen[k].seen.filter((q) => l.includes(q.w)), w = (here[Math.floor(here.length / 2)] || { w: l[0] }).w, q = to(k)(handTip(w)); S.toView(k); S.mark('weld', weldId(w), q, () => S.weldSymbol(q, w.size, { ...weldLook(w), dir: q[0] > at[k].x + box[k].w / n / 2 ? 1 : -1 })); }
  S.toView(null);
  // ---- in words ----
  let y = list.y - 8; const most = W - 16 - nx, put = (text, h = 2.2, o = {}) => { for (const l of wrapped(text, most, h)) { S.T(l, nx, y, h, o); y -= h * 1.65; } }, from = S.items.length;
  if (others.length) { put(t('shell.asm.places'), 2.6, { bold: true }); const heads = [t('shell.tab.mark'), t('shell.tab.deg'), t('shell.tab.high'), t('shell.tab.from-axis')], x = [0, 22, 40, 66]; heads.forEach((h, i) => S.T(h, nx + x[i], y, 2, { bold: true })); y -= 3.8; for (const p of others.slice(0, 24)) { place(p).forEach((v, i) => S.T(v, nx + x[i], y, 2.2)); y -= 3.6; } if (others.length > 24) put(t('shell.tab.more', { n: others.length - 24 })); y -= 3; }
  const notes = [...G.left.map((mark) => t('sheet.off-steel', { mark })), marks.partMark.get(main.id) + ': ' + shapeWords(main.shell)[0], ...(offBy ? [t('shell.asm.off', { x: lenText(Math.round(offBy.u * 10) / 10 + 0), y: lenText(Math.round(offBy.v * 10) / 10 + 0) })] : []), t('shell.asm.flat'), ...[...kinds.values()].map((l) => t('sheet.weld.note', { weld: weldWords(l[0], marks), n: l.length })), ...(alike.size && G.welds.length > alike.size ? [t('shell.asm.typ')] : []), ...(ring.length ? [t('shell.asm.zero')] : []), ...paintNotes({ state, built, marks }, row, { plain: true })];
  put(t('sheet.notes'), 2.6, { bold: true }); for (const q of notes) { put(q, 2.1); y -= 0.8; } S.says('notes', notes, from);
  return { id: 'assembly:' + row.mark, kind: 'assembly', title, scale: ratio(n), S, sortKey: 0, asm: G };
}
