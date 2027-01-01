/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (rc.sheet.*, rc.arc.*) */
/**
 * arc-sheet.js — the sheet of a concrete wall on an arc (wall-arc.js): its elevation unrolled with the section beside it, and under them its plan with the table that sets it out from its chord.
 * No DOM. Paper mm.
 *
 *   arcSheet(item, o, { sheetKit, drawn, finished }) → sheet      item, o and sheet as in sheets.js, whose own three functions come in, so that neither file needs the other first
 *   flatItem(item) → the same wall as a straight one, as long as the arc along its center line, with its bars unrolled (`flat` of each group): only to be drawn
 *   planView(el, o, { n, whole, f, far }, sheetKit) → { items, dims }  the plan at 1:n with the chord level, its start at the left, as in the elevation. whole: down to the center of the arc;
 *                                                                 otherwise its radius is a broken line. f: where along the wall the radius is, 0 to 1; far: how far outside its figure is
 *   setTable(el, o, sheetKit) → { items, dims }                   offsets from the chord at the center line and both faces, from the middle of the chord to its end; under it how wide each opening is
 *
 * The elevation is drawn at the largest scale that leaves room for the rest, then the plan. Where nothing goes under the elevation, the plan and the table go beside it, with the section.
 * The table is left out, and a note says so, before the plan gets smaller than 1:200 or the elevation much smaller than it would be alone (mostOf); then the plan too, and the note has the radius,
 * the chord and the rise.
 */
import { SCALES } from './sheet-clear.js';
import { noteLines, wrapped, boxOf, moved } from './beam-sheet.js';
import { crosses } from './shape-sheet.js';
import { geoOf, planLoops, flatPoint } from '../gwall.js';
import { flatOf, arcSays, setOut } from './wall-arc.js';

const GAP = 14, NEXT = 9, AIR = 8, TEXT = 2.2, LINE = 3.3, LEAST = 200, NARROW = 300, FINE = 50, SHRINK = 1.5;   // LEAST: no plan smaller than 1:200 for the table. NARROW: paper under this width has a table of at most 7 columns
const mostOf = (alone) => Math.max(FINE, alone * SHRINK);   // the smallest scale the elevation may have for the sake of the plan and the table, by the one it has alone: 1:50 is always well read, and half as small again is little
const THIN = { w: 0.13 }, AXIS = { w: 0.13, dash: [5, 1.5] };
const SPOTS = [0.7, 0.75, 0.65, 0.8, 0.85, 0.62, 0.9, 0.3, 0.25, 0.35, 0.2, 0.15, 0.1];   // where the radius can stand, the best first
const fmt = (v) => String(Math.round(v)), sizeOf = (b) => [b[2] - b[0], b[3] - b[1]];

export function flatItem(item) {
  const { el, res } = item, F = flatOf(el), H = el.z1 - el.z0, twin = new Map(), world = ([s, v, n]) => [s, el.t / 2 - n, el.z0 + v];   // where panelFrame has face 0: to the left
  const groups = res.groups.map((g) => { const q = { ...g, polys: (g.flat || []).map((l) => l.map(world)) }; twin.set(g, q); return q; });
  const marks = (res.marks || []).map((m) => ({ ...m, pts: m.pts.map((p) => flatPoint(el, p)) }));
  return { ...item, el: { ...F, tops: [H, H] }, marks: (item.marks || []).map((m) => ({ ...m, group: twin.get(m.group) || m.group })), res: { ...res, groups, marks, body: { openings: (el.open || []).map((q) => [q.at, q.sill, q.at + q.w, q.sill + q.h]) } } };   // tops: shape-sheet.js writes round a wall that has them
}

// ---------------------------------------------------------------- the plan

/** The openings as stretches along the wall, those over one another as one. */
const stretches = (open) => [...open].sort((p, q) => p.at - q.at).reduce((l, q) => { const was = l.at(-1); if (was && q.at <= was[1] + 1e-3) was[1] = Math.max(was[1], q.at + q.w); else l.push([q.at, q.at + q.w]); return l; }, []);

export function planView(el, o, { n, whole = false, f = 0.7, far: away = 5 }, sheetKit) {
  const K = sheetKit({ ...o, at: {} }), { P, T, dimH, dimV } = K, A = arcSays(el), G = geoOf(el), g = G.sgn, s = 1 / n, h = el.t / 2, open = el.open || [], wide = (q, size = TEXT) => o.textWidth(q, size);
  const u = [(el.b[0] - el.a[0]) / A.C, (el.b[1] - el.a[1]) / A.C], m = [(el.a[0] + el.b[0]) / 2, (el.a[1] + el.b[1]) / 2], on = ([x, y]) => [((x - m[0]) * u[0] + (y - m[1]) * u[1]) * s, ((y - m[1]) * u[0] - (x - m[0]) * u[1]) * s];   // from the middle of the chord; up: to the left of it
  const { solid, gaps } = planLoops({ ...el, z0: 0, z1: 2, open: stretches(open).map(([p, q]) => ({ kind: 'hole', at: p, sill: 0, w: q - p, h: 2 })) }, 1, 1);
  for (const l of solid) P(l.map(on), { w: 0.5, closed: true });
  for (const { loop } of gaps) { const k = loop.length / 2; P(loop.slice(0, k).map(on), { w: 0.18 }); P(loop.slice(k).map(on), { w: 0.18 }); }
  const ring = planLoops(el, null, 1).solid[0], k = ring.length / 2;
  P(ring.slice(0, k).map((p, i) => on([0, 1].map((j) => (p[j] + ring[2 * k - 1 - i][j]) / 2))), AXIS);
  const half = A.C / 2 * s, rise = A.h * s, c = on(G.c);
  P([[-half, 0], [half, 0]], { w: 0.13, dash: [2, 1] });
  // chord, on the hollow side; rise, in the middle or, where it is too low for its figure, beside the end
  const y = -g * (h * Math.cos(G.half) * s + 8); dimH(-half, half, y, -g, A.C); for (const x of [-half, half]) P([[x, y - 1.5], [x, y + 1.5]], { w: 0.18 });
  if (rise - el.t * s >= wide(fmt(A.h)) + 2.4) dimV(0, g * rise, 0, -1.5, A.h);
  else { const x = Math.max(...ring.map((p) => on(p)[0])) + 7; P([[2, g * rise], [x - 2, g * rise]], { w: 0.13, dash: [2, 1] }); dimV(0, g * rise, x, x - 2, A.h, fmt(A.h), g); }
  // the number of each opening, outside: farther out where a line, a figure or another number is in its way
  const lines = linesOf(K.items), words = wordsOf(K.items, o), put = [];
  for (const i of [...open.keys()].sort((p, q) => open[p].at - open[q].at)) {
    const q = open[i], at = [0, 1, 2, 3].map((r) => ({ r, p: on(G.at(q.at + q.w / 2, g * (h + (2.6 + r * 3) * n))) })), half = wide(String(i + 1)) / 2 + 0.3, hits = ({ r, p }) => hitsOf([p[0] - half, p[1] - 1.1, p[0] + half, p[1] + 1.1], lines, words) + put.filter((z) => Math.hypot(p[0] - z.p[0], p[1] - z.p[1]) < (z.r === r ? 4 : 2.9)).length;
    const best = at.find((z) => !hits(z)) || at[0]; put.push(best); T(i + 1, best.p[0], best.p[1] - 0.8, TEXT, { align: 'center' });
  }
  // the radius, to the center line
  const p = on(G.at(A.L * f)), side = f < 0.5 ? -1 : 1;
  const d = Math.hypot(p[0] - c[0], p[1] - c[1]), out = [(p[0] - c[0]) / d, (p[1] - c[1]) / d], go = (r, b = 0) => [p[0] + out[0] * r - out[1] * b, p[1] + out[1] * r + out[0] * b], R = 'R ' + fmt(A.R), tip = [go(0), go(-2.2, 0.45), go(-2.2, -0.45)];
  if (whole) {
    P([c, p], THIN); P(tip, { w: 0.13, closed: true, fill: true }); for (const x of [-half, half]) P([c, [x, 0]], AXIS);
    P([[c[0] - 3, c[1]], [c[0] + 3, c[1]]], { w: 0.25 }); P([[c[0], c[1] - 3], [c[0], c[1] + 3]], { w: 0.25 });
    const q = [c[0] + out[0] * d * 0.35, c[1] + out[1] * d * 0.35]; T(R, q[0] + 1.2 + Math.abs(out[0] / (out[1] || 1)), q[1] - 0.8, TEXT); T(A.deg.toFixed(1) + '°', c[0], c[1] - g * 5.5 - 0.8, TEXT, { align: 'center' });
  } else {
    const t = h * s, room = Math.abs(p[1] / (out[1] || 1e-9)), far = go(t + away); P([p, far], THIN); P(tip, { w: 0.13, closed: true, fill: true });
    if (room > t + 11) P([p, go(-t - 3.4), go(-t - 3.9, 1.3), go(-t - 4.9, -1.3), go(-t - 5.4), go(-t - 9)], THIN);   // the line goes on to a center that is not on the sheet
    P([far, [far[0] + side * 2, far[1]]], THIN); T(R, far[0] + side * 2.6, far[1] - 0.8, TEXT, { align: side < 0 ? 'right' : 'left' });
  }
  const has = boxOf(K.items, o.textWidth), says = o.w('rc.sheet.arc.says', { r: fmt(A.R), outer: fmt(A.Ro), inner: fmt(A.Ri), deg: A.deg.toFixed(1), l: fmt(A.L), c: fmt(A.C), h: fmt(A.h) });
  wrapped([says], Math.max(80, has[2] - has[0]), TEXT, o.textWidth, false).forEach((q, i) => T(q, has[0], has[1] - 4.5 - i * LINE, TEXT));
  T(o.w('rc.sheet.arc.plan', { scale: '1:' + n }), has[0], has[3] + 3, 3, { bold: true });
  return { items: K.items, dims: K.dims };
}
const linesOf = (items) => items.filter((i) => i.k === 'path').flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((q, j) => [i.pts[j], q])), wordsOf = (items, o) => items.filter((i) => i.k === 'text').map((i) => boxOf([i], o.textWidth));
/** How many lines go through a word, and how many words stand on it. */
const hitsOf = (b, lines, words) => lines.filter(([p, q]) => crosses(p, q, b)).length + words.filter((q) => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3]).length;
const struck = (items, o) => { const words = wordsOf(items, o), lines = linesOf(items); return words.reduce((n, b, i) => n + hitsOf([b[0] - 0.2, b[1] - 0.2, b[2] + 0.2, b[3] + 0.2], lines, words.slice(i + 1)), 0); };

// ---------------------------------------------------------------- the table

export function setTable(el, o, sheetKit) {
  const K = sheetKit({ ...o, at: {} }), { P, T } = K, A = arcSays(el), cols = setOut(el, o.paper.w < NARROW ? 7 : 13), said = (v) => (v === null || v === undefined ? '–' : fmt(v));
  const head = wrapped([o.w('rc.sheet.arc.x')], 32, TEXT, o.textWidth), rows = [['centre', 'mid'], ['outer', 'outer'], ['inner', 'inner']].map(([k, f]) => ({ s: o.w('rc.arc.at.' + k), v: cols.map((c) => said(c[f])) })), xs = cols.map((c) => fmt(c.x));
  const w0 = Math.max(...head.map((q) => o.textWidth(q, TEXT, true)), ...rows.map((r) => o.textWidth(r.s, TEXT))) + 3, w = Math.max(12, ...[xs, ...rows.map((r) => r.v)].flat().map((q) => o.textWidth(q, TEXT, true) + 3)), W = w0 + w * cols.length, h0 = 2.4 + head.length * LINE, H = 5;
  T(o.w('rc.sheet.arc.set'), 0, 3, 3, { bold: true });
  head.forEach((q, i) => T(q, 1.5, -1.2 - TEXT * 0.75 - i * LINE, TEXT, { bold: true })); xs.forEach((q, i) => T(q, w0 + (i + 1) * w - 1.5, -h0 / 2 - 0.8, TEXT, { bold: true, align: 'right' }));
  rows.forEach((r, j) => { const y = -h0 - (j + 0.5) * H - 0.8; T(r.s, 1.5, y, TEXT); r.v.forEach((q, i) => T(q, w0 + (i + 1) * w - 1.5, y, TEXT, { align: 'right' })); });
  const end = -h0 - rows.length * H; P([[0, 0], [W, 0], [W, end], [0, end]], { w: 0.35, closed: true });
  for (let j = 0; j < rows.length; j++) P([[0, -h0 - j * H], [W, -h0 - j * H]], { w: j ? 0.13 : 0.25 }); for (let i = 0; i < cols.length; i++) P([[w0 + i * w, 0], [w0 + i * w, end]], { w: i ? 0.13 : 0.25 });
  const by = new Map(); (el.open || []).forEach((q, i) => { const k = fmt(q.w * A.Ro / A.R) + '|' + fmt(q.w * A.Ri / A.R); if (!by.has(k)) by.set(k, []); by.get(k).push(i + 1); });
  const text = [...by].map(([k, l]) => { const [outer, inner] = k.split('|'); return o.w('rc.sheet.arc.open', { list: l.join(', '), outer, inner }); });
  wrapped(text, W, TEXT, o.textWidth, false).forEach((q, i) => T(q, 0, end - 4.2 - i * LINE, TEXT));
  return { items: K.items, dims: K.dims };
}

// ---------------------------------------------------------------- the sheet

export function arcSheet(item, o, { sheetKit, drawn, finished }) {
  const S = o.paper, flat = flatItem(item), { el } = item, A = arcSays(el), high = el.z1 - el.z0, without = o.w('rc.sheet.arc.noroom'), bare = o.w('rc.sheet.arc.noplan', { r: fmt(A.R), c: fmt(A.C), h: fmt(A.h) }), notes = [...(item.notes || []), o.w('rc.sheet.arc.not')];
  const q = { ...o, clear: true, gaps: true, room: undefined, round: new Map(), w: (k, v) => o.w(k === 'rc.sheet.view.elevation' ? 'rc.sheet.arc.unrolled' : k, v) }, foot = Math.max(52, noteLines([...notes, without.length > bare.length ? without : bare], q).top + 5), W = S.w - 32, H = S.h - 34 - foot;   // as beam-sheet.js: between the title block, or the notes, and the name of the sheet
  const draw = (scale, section) => drawn(flat, { ...q, at: { scale, section } }), measured = (v) => ({ ...v, box: boxOf(v.items, o.textWidth) });
  const table = measured(setTable(el, q, sheetKit)), [tw, th] = sizeOf(table.box), plans = new Map(), ups = new Map(), cuts = new Map(), fits = SCALES.findIndex((n) => Math.max(el.t, high) / n <= 80 * (S.k || 1)), small = fits < 0 ? SCALES.length - 1 : fits, secs = SCALES.slice(small, small + 4);
  const plan = (n, whole) => { const k = n + '|' + whole; if (!plans.has(k)) { let best = null; for (const far of whole ? [5] : [5, 9, 13]) for (const f of best?.hits === 0 ? [] : SPOTS) { const v = planView(el, q, { n, whole, f, far }, sheetKit), hits = struck(v.items, o); if (!best || hits < best.hits) best = { v, hits }; if (!hits) break; } const v = whole && best.hits ? null : measured(best.v); if (v) v.n = n; plans.set(k, v); } return plans.get(k); };
  /** The largest plan that goes in a room, with the table beside or under it. */
  const under = (w, h, withTable) => {
    for (const n of SCALES) {
      if (A.C / n > w || (withTable && n > LEAST)) continue;
      for (const whole of [true, false]) {
        const v = plan(n, whole); if (!v) continue; const [pw, ph] = sizeOf(v.box), beside = pw + GAP + tw <= w && Math.max(ph, th) <= h;
        if (withTable ? beside || (Math.max(pw, tw) <= w && ph + AIR + th <= h) : pw <= w && ph <= h) return { v, w: pw, h: ph, beside };
      }
    }
    return null;
  };
  /** The same beside the elevation: a column of w by h that has the section, sw by sh, and the plan at its side or, without the table, under it; the table is last. */
  const aside = (w, h, [sw, sh], withTable) => {
    for (const n of SCALES) {
      if (A.C / n > w || (withTable && n > LEAST)) continue;
      for (const whole of [true, false]) {
        const v = plan(n, whole); if (!v) continue; const [pw, ph] = sizeOf(v.box), rest = withTable ? AIR + th : 0;
        for (const beside of [true, false]) { const cw = Math.max(beside ? sw + NEXT + pw : Math.max(sw, pw), withTable ? tw : 0), ch = (beside ? Math.max(sh, ph) : sh + AIR + ph) + rest; if (cw <= w && ch <= h) return { v, w: cw, h: ch, beside, aside: true }; }
      }
    }
    return null;
  };
  const find = (withTable, plain) => {
    for (const scale of SCALES) {
      if (A.L / scale > W || high / scale > H) continue; let best = null;
      if (!ups.has(scale)) { const { K, cut } = draw(scale, secs[0]); ups.set(scale, sizeOf(boxOf(K.items.slice(0, cut), o.textWidth))); if (!cuts.has(secs[0])) cuts.set(secs[0], sizeOf(boxOf(K.items.slice(cut), o.textWidth))); }
      const [ew, eh] = ups.get(scale);
      for (const place of plain ? [under] : [under, aside]) for (const sec of best ? [] : plain ? secs : secs.slice(0, 2)) {   // no section two steps smaller than it could be, for the sake of the plan
        if (!cuts.has(sec)) { const r = draw(scale, sec); cuts.set(sec, sizeOf(boxOf(r.K.items.slice(r.cut), o.textWidth))); }
        const [sw, sh] = cuts.get(sec), top = Math.max(eh, sh); if (ew + GAP + sw > W || top > H) continue; if (plain) return { scale, sec, low: null, top };
        const low = place === under ? under(W, H - top - AIR, withTable) : aside(W - GAP - ew, H, cuts.get(sec), withTable); if (low && (!best || low.v.n < best.low.v.n)) best = { scale, sec, low, top, withTable };
      }
      if (best) return best;
    }
    return null;
  };
  const alone = find(false, true), read = (r) => (r && (!alone || r.scale <= mostOf(alone.scale)) ? r : null);
  const r = read(find(true)) || read(find(false)) || alone || { scale: SCALES.at(-1), sec: secs.at(-1), low: null, top: H / 2 };   // the last: nothing fits, as with a wall of a kilometer
  const D = draw(r.scale, r.sec), { K } = D, a = K.items.slice(0, D.cut), b = K.items.slice(D.cut), boxA = boxOf(a, o.textWidth), boxB = boxOf(b, o.textWidth), [aw, ah] = sizeOf(boxA), [bw, bh] = sizeOf(boxB), { v, beside } = r.low || {}, put = (items, box, x, y) => moved(items, x - box[0], y - box[1]);
  const [lowW, lowH] = !v ? [0, 0] : !r.withTable ? [r.low.w, r.low.h] : beside ? [r.low.w + GAP + tw, Math.max(r.low.h, th)] : [Math.max(r.low.w, tw), r.low.h + AIR + th], air = v ? Math.max(AIR, Math.min(24, (H - r.top - lowH) / 3)) : 0, head = foot + H / 2 + (r.top + air + lowH) / 2, mid = head - r.top / 2, end = () => finished({ ...item, notes: r.withTable ? notes : [...notes, v ? without : bare] }, q, { ...D, meshNotes: [] }), base = head - r.top - air, x0 = 16 + (W - aw - GAP - bw) / 2, x1 = 16 + (W - lowW) / 2;
  if (v && r.low.aside) {
    const y = foot + (H + Math.max(ah, r.low.h)) / 2, x = 16 + (W - aw - GAP - r.low.w) / 2, x2 = x + aw + GAP; put(a, boxA, x, y - ah); put(b, boxB, x2, y - bh);   // the tops in one line
    put(v.items, v.box, beside ? x2 + bw + NEXT : x2, beside ? y - sizeOf(v.box)[1] : y - bh - AIR - sizeOf(v.box)[1]); K.items.push(...v.items); K.dims.push(...v.dims); if (r.withTable) { put(table.items, table.box, x2, y - r.low.h); K.items.push(...table.items); }
    return end();
  }
  put(a, boxA, x0, mid - ah / 2); put(b, boxB, x0 + aw + GAP, mid - bh / 2); if (v) { put(v.items, v.box, x1, base - r.low.h); K.items.push(...v.items); K.dims.push(...v.dims); }
  if (r.withTable) { put(table.items, table.box, beside ? x1 + r.low.w + GAP : x1, beside ? base - th : base - r.low.h - AIR - th); K.items.push(...table.items); }
  return end();
}
