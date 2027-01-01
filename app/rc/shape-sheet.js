/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (rc.sheet.*) */
/**
 * shape-sheet.js — what is written round the elevation of a wall with a sloped top and the plan of a slab by points (outline.js), whose bars have a mark for each length: too many to write one on every
 * bar. No DOM. sheets.js draws the concrete and the bars, each view by itself with its low corner at 0, 0; beam-sheet.js puts the views on the sheet.
 *
 *   dressed(K, o, { el, res, markOf, ring, ex, ey, U, V, sE })   writes:
 *     → { holes: the places below, tags: how many marks of mesh stand outside, left: with o.short, how many pieces are drawn without their mark, as none stands outside then }
 *     one label for the bars of a layer, with its marks as a range where no other mark lies between them, and a line to one of these bars; every other mark by itself
 *     at the bars of such a layer, outside the concrete: the mark of the first and the last of every row of bars whose marks go on one by one, and that of the longest
 *     the welded mesh of a slab by points (mesh-ring.js): each piece of a sheet, a diagonal and its mark, and the lap once each way; the top layer dashed, as the title of the plan says, and where
 *     there are two layers its marks and laps with the word for it. What it gives back
 *     is the places of these words: no line of a bar or of a sheet goes through them (`gapped`), and no word stands on the edge of a sheet
 *     the heights of a wall, or lines of dimensions that place every corner of a slab, and nearer to the concrete those that size and place every opening
 *     with o.gaps also of a mark that stands on the bars, and of a label that a line of another one has to pass (arc-sheet.js)
 *   gapped(items, boxes) → the items with every open line left open at the boxes
 *   markRuns(marks) → [[mark, …]]      each with nothing missing in it, in the order of their numbers
 */
import { ringSpans, highestTop } from './outline.js';
import { wrapped } from './beam-sheet.js';
import { diagonalOf } from './mesh-ring.js';

const SMALL = 2, TEXT = 2.2, LINE = 2.9, AIR = 0.7, WIDE = 100;
const fmt = (v) => String(Math.round(v));
const meet = (a, b, air = 0) => a[0] < b[2] + air && b[0] < a[2] + air && a[1] < b[3] + air && b[1] < a[3] + air;
const numberOf = (mark) => { const m = /^(.*?)(\d+)$/.exec(mark); return m && String(Number(m[2])) === m[2] ? { pre: m[1], n: Number(m[2]) } : null; };

export function markRuns(marks) {
  const by = new Map(), alone = [];
  for (const mark of new Set(marks)) { const q = numberOf(mark); if (!q) alone.push([mark]); else { if (!by.has(q.pre)) by.set(q.pre, []); by.get(q.pre).push({ mark, n: q.n }); } }
  const out = [];
  for (const l of by.values()) l.sort((a, b) => a.n - b.n).forEach((q, i) => { if (i && l[i - 1].n === q.n - 1) out.at(-1).push(q.mark); else out.push([q.mark]); });
  return [...out, ...alone];
}

/** The words of a layer: how many bars, their marks and lengths. */
function labelOf(o, list) {
  const n = list.reduce((t, q) => t + q.g.count, 0), bar = o.barLabel(list[0].g.bar), runs = markRuns(list.map((q) => q.mark)), long = list.map((q) => q.g.length), ends = { short: fmt(Math.min(...long)), long: fmt(Math.max(...long)) };
  if (runs.length === 1) return runs[0].length === 1 ? n + ' ' + bar + ' ' + runs[0][0] : o.w('rc.sheet.range', { n, bar, first: runs[0][0], last: runs[0].at(-1), ...ends });
  return o.w('rc.sheet.ranges', { n, bar, marks: runs.map((r) => (r.length === 1 ? r[0] : o.w('rc.sheet.range.marks', { first: r[0], last: r.at(-1) }))).join(', '), ...ends });
}

/** Bars of a layer that end at the same side of the concrete, side by side: where their marks go on by the same step from bar to bar, [first, last]; [first, second, last] where the step is more than one, so that it can be seen. */
function rowsOf(bars) {
  const l = [...bars].sort((a, b) => a.q - b.q || a.s0 - b.s0), at = [...new Set(l.map((b) => Math.round(b.q)))], gaps = at.slice(1).map((q, i) => q - at[i]).sort((a, b) => a - b), pitch = gaps[Math.floor(gaps.length / 2)] || 0, sets = [], out = [];
  const next = (a, b) => b.q > a.q + 1 && b.q - a.q <= pitch * 1.6 + 1 && Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > Math.min(a.s1 - a.s0, b.s1 - b.s0) / 2;
  for (const b of l) { const s = sets.find((c) => next(c.at(-1), b)); if (s) s.push(b); else sets.push([b]); }
  const step = (a, b) => { const p = numberOf(a.mark), q = numberOf(b.mark), d = a.mark === b.mark ? 0 : p && q && p.pre === q.pre ? q.n - p.n : NaN; return Math.abs(d) <= 3 ? d : null; };
  for (const s of sets) for (let i = 0; i < s.length;) {
    let j = i, d = null;
    for (; j + 1 < s.length; j++) { const e = step(s[j], s[j + 1]); if (e === null || (d !== null && e !== d)) break; d = e; }
    out.push(Math.abs(d) > 1 && j > i + 1 ? [s[i], s[i + 1], s[j]] : [s[i], s[j]]);
    i = j > i && j + 1 < s.length && step(s[j], s[j + 1]) !== null ? j : j + 1;   // the last one of a row begins the next where the marks only turn back, as at a peak
  }
  return out;
}

export function dressed(K, o, { el, res, markOf, ring, ex, ey, U, V, sE }) {
  const { P, T, C, dimH, dimV } = K, wall = el.kind === 'wall', W = U * sE, H = V * sE, opens = res.body.openings || [];
  const texts = [], lines = [], R = ring.map(([u, v]) => [u * sE, v * sE]);   // texts: the places taken by writing. lines: what no writing may stand on
  const width = (s, h) => o.textWidth(s, h);
  const boxed = (s, x, y, h, { align = 'left', rot = 0 } = {}) => { const w = width(s, h), a = align === 'center' ? -w / 2 : align === 'right' ? -w : 0; return rot ? [x - h * 0.74, y + a, x + h * 0.05, y + a + w] : [x + a, y - h * 0.1, x + a + w, y + h * 0.74]; };
  const write = (s, x, y, h, st) => { T(s, x, y, h, st); texts.push(boxed(s, x, y, h, st)); };
  /** Does a box touch the concrete. */
  const onIt = (b) => ringIn(R, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2) || R.some((p, i) => crosses(p, R[(i + 1) % R.length], b));

  // ---------------- the bars, in the panel: q across them, s0 to s1 along them
  const straight = (pts) => pts.slice(1).map((p, i) => [pts[i], p]).reduce((a, b) => (Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) > Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) ? b : a));
  const all = res.groups.filter((g) => markOf.get(g)).map((g) => ({ g, mark: markOf.get(g), bars: g.polys.map((pts) => { const [a, b] = straight(pts.map((p) => [ex(p), ey(p)])), up = Math.abs(b[0] - a[0]) < 0.01 && Math.abs(b[1] - a[1]) > 0.01; return { a, b, up }; }) }));   // up: plumb. A bar along a slope is not, however steep
  const layers = new Map(), rest = [];
  for (const q of all) { const m = /^(f1|f2|bot|top)-(.)$/.exec(q.g.role); if (!m) { rest.push(q); continue; } const k = q.g.role; if (!layers.has(k)) layers.set(k, { face: m[1], dir: m[2] === 'v' ? 'v' : 'u', list: [] }); layers.get(k).list.push(q); }

  // ---------------- the lines of the dimensions: known first, so that no mark stands on one
  const plan = wall ? null : cornerLines(ring, U, V), gaps = opens.length ? openingLines(ring, opens, { U, V, wall }) : null, OUT = 34, taller = wall && el.tops[2] !== undefined ? (el.tops[0] <= el.tops[3] ? 'left' : 'right') : '';
  if (wall) {
    const [a, b, at, peak] = el.tops; lines.push([-OUT, 0, -1, 0], [W + 1, 0, W + OUT, 0], [-OUT, a * sE, -1, a * sE], [W + 1, b * sE, W + OUT, b * sE], [0, -OUT, 0, -1], [W, -OUT, W, -1]);
    if (taller) lines.push(taller === 'left' ? [-OUT, peak * sE, at * sE - 1, peak * sE] : [at * sE + 1, peak * sE, W + OUT, peak * sE], [at * sE, -OUT, at * sE, -1]);
  } else lines.push([0, -OUT, 0, -1], [W, -OUT, W, -1], [W + 1, 0, W + OUT, 0], [W + 1, H, W + OUT, H]);
  if (plan) for (const side of ['low', 'high']) {
    for (const q of plan.u[side]) lines.push(side === 'low' ? [q.at * sE, -OUT, q.at * sE, q.from * sE - 1] : [q.at * sE, q.from * sE + 1, q.at * sE, H + OUT]);
    for (const q of plan.v[side]) lines.push(side === 'low' ? [-OUT, q.at * sE, q.from * sE - 1, q.at * sE] : [q.from * sE + 1, q.at * sE, W + OUT, q.at * sE]);
  }

  if (gaps) for (const side of ['low', 'high']) {
    for (const q of gaps.u[side].flat()) lines.push(side === 'low' ? [q.at * sE, -OUT, q.at * sE, q.from * sE - 1] : [q.at * sE, q.from * sE + 1, q.at * sE, H + OUT]);
    for (const q of gaps.v[side].flat()) lines.push(side === 'low' ? [-OUT, q.at * sE, q.from * sE - 1, q.at * sE] : [q.from * sE + 1, q.at * sE, W + OUT, q.at * sE]);
  }

  // ---------------- the marks at the bars
  const strokes = () => all.flatMap((q) => q.bars.map(({ a, b }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])])), stood = [], own = [];   // own: the lines from marks to their bars
  let inside = null; const within = new Set();
  const free = (b) => !texts.some((q) => meet(b, q, 0.35)) && !lines.some((q) => meet(b, q, 0.25)) && !own.some(([c, d]) => crosses(c, d, b));
  function markAt(bar, dir, first) {
    const s = bar.mark, w = width(s, SMALL), up = dir === 'v', tries = [], ends = [bar.lo, bar.hi];
    if (stood.some((r) => r.s === s && r.up === up && Math.abs(r.q - bar.q * sE) < 3 && ends[r.end] !== null && Math.abs(r.edge - ends[r.end]) * sE < 4)) return;   // the same mark stands there for a bar of another layer
    for (const end of [first, 1 - first]) {
      const edge = [bar.lo, bar.hi][end]; if (edge === null) continue;
      for (let d = 1.1; d < 18; d += 0.5) for (const side of [0, 1, -1, 1.9, -1.9, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) tries.push({ end, d, side, edge, cost: d + (end === first ? 0 : 5) + Math.abs(side) * 0.6 });
    }
    for (const t of tries.sort((a, b) => a.cost - b.cost)) {
      const way = t.end ? 1 : -1, at = t.edge * sE + way * t.d, q = bar.q * sE + t.side, st = { align: way > 0 ? 'left' : 'right', rot: up ? Math.PI / 2 : 0 }, [x, y] = up ? [q + SMALL * 0.36, at] : [at, q - SMALL * 0.36], b = boxed(s, x, y, SMALL, st);
      if (onIt(b) || !free(b)) continue;
      if (t.d > 2.7 || Math.abs(t.side) > 1.2) {   // far from its bar, or beside it: with a line, over no other mark
        const p = [bar.q * sE, t.edge * sE + way * 0.3], e = [q, at - way * 0.4], [c, d] = up ? [p, e] : [[p[1], p[0]], [e[1], e[0]]]; if (texts.some((r) => crosses(c, d, [r[0] - 0.1, r[1] - 0.1, r[2] + 0.1, r[3] + 0.1]))) continue;
        P([c, d], { w: 0.13 }); own.push([c, d]);
      }
      write(s, x, y, SMALL, st); stood.push({ s, up, q: bar.q * sE, end: t.end, edge: t.edge }); return;
    }
    // no end of it at the edge of the concrete, or no room there: along the bar, where the fewest others cross the text
    inside ||= strokes(); let best = null;
    const edges = o.gaps ? [...R.map((p, i) => [p, R[(i + 1) % R.length]]), ...opens.flatMap((n) => { const [a, b, c, d] = n.map((v) => v * sE); return [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]]; })] : [], onEdge = (b) => edges.some(([p, q]) => crosses(p, q, [b[0] - 0.2, b[1] - 0.2, b[2] + 0.2, b[3] + 0.2]));   // these stay whole: no mark on them where it can be helped
    for (let i = 1; i < 30; i++) for (const side of o.gaps && up ? [1, -1, 2, -2] : [1, -1]) {
      const flat = Math.abs(side) > 1, m = (bar.s0 + (bar.s1 - bar.s0) * i / 30) * sE, q = bar.q * sE, [x, y] = flat ? [q + side * 0.3, m - SMALL * 0.36] : up ? [q + (side > 0 ? -0.6 : 0.6 + SMALL * 0.74), m] : [m, q + (side > 0 ? 0.6 : -0.6 - SMALL * 0.74)], st = flat ? { align: side > 0 ? 'left' : 'right' } : { align: 'center', rot: up ? Math.PI / 2 : 0 }, b = boxed(s, x, y, SMALL, st);   // flat: beside a short upright, across it
      if (!free(b)) continue; const cost = (onEdge(b) ? 50 : 0) + (flat ? 0.5 : 0) + inside.filter((c) => meet(b, c, 0.4)).length + Math.abs(i - 15) * 0.02 + ((bar.s1 - bar.s0) * sE < w ? 1 : 0); if (!best || cost < best.cost) best = { cost, x, y, st };
    }
    if (o.gaps && best?.cost >= 50 && within.has(s)) return;   // only on an edge, and the mark is written at another bar of the row
    within.add(s); if (best) write(s, best.x, best.y, SMALL, best.st); else write(s, bar.q * sE, bar.s0 * sE, SMALL, {});
    if (o.gaps) holes.push(wider(texts.at(-1), 0.3));   // on the bars: they are left open there
  }
  // ---------------- welded mesh: under the labels, which go round its marks
  let left = 0; const tags = [], outer = [], gone = opens.map((n) => n.map((v) => v * sE)), holes = [], mesh = (res.info?.mesh || []).filter((L) => L.cells), px = ([u, v]) => [u * sE, v * sE], both = new Set(mesh.map((L) => L.face)).size > 1, named = (L, what) => (both && L.face === 1 ? o.w('rc.sheet.mesh.top', { what }) : what);
  for (const L of mesh) for (const p of L.pieces) { const dash = L.face === 1 ? [2, 1] : null; for (const [a, b] of p.edges) P([px(a), px(b)], { w: 0.3, dash }); P(diagonalOf(p).map(px), { w: 0.13, dash }); }
  const rims = mesh.flatMap((L) => L.pieces.flatMap((p) => p.edges.map(([a, b]) => [px(a), px(b)]))), wires = mesh.length ? strokes() : [], wider = (b, e) => [b[0] - e, b[1] - e, b[2] + e, b[3] + e];
  const clear = (b, l = rims) => { const q = wider(b, 0.2); return free(b) && !l.some(([c, d]) => crosses(c, d, q)); }, crossed = (b, l = wires) => l.reduce((n, q) => n + (meet(b, q, 0.1) ? 1 : 0), 0), tell = (s, x, y, h, st) => { write(s, x, y, h, st); holes.push(wider(texts.at(-1), 0.3)); };
  for (const L of mesh) {
    const pcs = L.pieces; for (const k of [0, 1]) {   // the lap along the panel, then the one across it: in the strip itself, where there is room for the words and both pieces are there
      const strips = []; for (let i = 0; i < pcs.length; i++) for (let j = i + 1; j < pcs.length; j++) {
        const a = pcs[i].rect, b = pcs[j].rect, lo = [Math.max(a[0], b[0]), Math.max(a[1], b[1])], hi = [Math.min(a[2], b[2]), Math.min(a[3], b[3])], d = hi[k] - lo[k], far = hi[1 - k] - lo[1 - k];
        if (pcs[i].sheet !== pcs[j].sheet && Math.abs(d - (k ? L.lapSide : L.lapEnd)) < 1 && d > 1 && far > d) strips.push({ lo, hi, d, far, of: [pcs[i], pcs[j]] });
      }
      if (!strips.length) continue; strips.sort((a, b) => b.far - a.far); let put = null, best;
      for (best of strips.slice(0, 12)) { const s = named(L, o.w('rc.sheet.mesh.lap', { len: fmt(best.d) })), m = (best.lo[k] + best.hi[k]) / 2 * sE, st = { align: 'center', rot: k ? 0 : Math.PI / 2 }, half = best.d * sE / 2, aside = half + 1.5, wide = width(s, SMALL) / 2, there = (v) => { const p = k ? [v / sE, m / sE] : [m / sE, v / sE]; return best.of.every((q) => q.outline.reduce((on, l) => on !== ringIn(l, ...p), false)); };
      for (let i = 1; i < 20; i++) { const q = (best.lo[1 - k] + best.far * ((10 + (i % 2 ? 1 : -1) * (i >> 1)) / 20)) * sE; if (![q - wide, q, q + wide + 1].every(there)) continue; for (const side of half > 1.15 ? [0, aside, -aside] : [aside, -aside]) { const [x, y] = k ? [q, m - SMALL * 0.36 + side] : [m + SMALL * 0.36 + side, q], b = boxed(s, x, y, SMALL, st), cost = i * 0.2 + (side ? 3 : 0) + crossed(b); if ((!put || cost < put.cost) && onIt(b) && !gone.some((g) => meet(b, g, 0.3)) && clear(b)) put = { x, y, q, side, cost }; } }   // beside the strip where it is too narrow on the paper
      if (!put) continue; tell(s, put.x, put.y, SMALL, st); const e = put.q + wide + 1, at = (v) => (k ? [e, v] : [v, e]), ends = [best.lo[k] * sE, best.hi[k] * sE]; P([at(Math.min(ends[0], m + put.side)), at(Math.max(ends[1], m + put.side))], { w: 0.18 }); for (const v of ends) C(at(v), 0.3, { fill: true, w: 0.13 }); break; }
      if (!put) { const at = strips.slice(0, 12).flatMap((q) => [10, 5, 15, 2, 18].map((i) => [0, 1].map((c) => (c === k ? (q.lo[k] + q.hi[k]) / 2 : q.lo[c] + q.far * i / 20))).filter((p) => q.of.every((x) => x.outline.reduce((on, l) => on !== ringIn(l, ...p), false)))).map(px); if (at.length) outer.push({ s: named(L, o.w('rc.sheet.mesh.lap', { len: fmt(strips[0].d) })), h: SMALL, at: at.map(([x, y]) => [x, y, x]) }); }   // no room in any: over the view, with a line to one
    }
    for (const p of pcs) {
      const name = named(L, p.mark), [a, b] = diagonalOf(p).map(px), r = [...px(p.rect), ...px(p.rect.slice(2))], m = a.map((v, i) => (v + b[i]) / 2), room = (h, rot) => { const w = width(name, h); return rot ? h * 0.7 < r[2] - r[0] && w < r[3] - r[1] : w < r[2] - r[0] && h * 0.7 < r[3] - r[1]; }, any = room(SMALL, 0) || room(SMALL, 1), near = any ? rims.filter(([c, d]) => crosses(c, d, wider(r, 1))) : [], under = any ? wires.filter((q) => meet(q, r)) : [], on = (b) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].every(([x, y]) => p.outline.reduce((s, l) => s !== ringIn(l.map(px), x, y), false)), spots = []; let put = null;
      for (let i = 1; i < 16; i++) for (let j = 1; j < 12; j++) spots.push([r[0] + (r[2] - r[0]) * i / 16, r[1] + (r[3] - r[1]) * j / 12]);
      for (const [h, rot, more] of [[2.4, 0, 0], [SMALL, 0, 3], [2.4, Math.PI / 2, 4], [SMALL, Math.PI / 2, 6]]) { if (put) break; if (!room(h, rot)) continue; for (const [x, y] of [m, ...spots]) {
        const st = { align: 'center', bold: true, rot }, at = rot ? [x + h * 0.36, y] : [x, y - h * 0.36], q = boxed(name, ...at, h, st), wide = Math.hypot(x - m[0], y - m[1]) * 0.15, least = more + wide; if ((put && least >= put.cost) || !on(q) || !clear(q, near)) continue; const cost = least + crossed(q, under); if (!put || cost < put.cost) put = { at, h, st, cost };
      } }
      if (put) tell(name, ...put.at, put.h, put.st); else if (o.short) left++; else { const at = [m, ...spots.filter((q, i) => i % 7 === 0 && on([...q, ...q]))].map((q) => [q[0], q[1], q[0]]), was = tags.find((q) => q.mark === p.mark && q.face === L.face); if (was) { was.n++; was.s = was.n + ' ' + name; was.at.push(...at); } else tags.push({ s: name, mark: p.mark, face: L.face, n: 1, h: SMALL, at }); }   // too small for its mark: that stands outside, with a line to the piece; how many, and a line to one, where there are more alike
    }
  }
  const labels = [], said = new Map(); for (const q of tags) { const step = Math.ceil(q.at.length / 60); q.at = q.at.filter((_, i) => i % step === 0); }
  for (const { face, dir, list } of layers.values()) {
    const word = labelOf(o, list), twin = wall && said.get(dir + word); if (twin) { twin.each = true; continue; }   // the other face the same: once for both
    const label = { word, face, bars: list.flatMap((q) => q.bars), each: false }; said.set(dir + word, label); labels.push(label);
    if (new Set(list.map((q) => q.mark)).size < 2) continue;
    const up = dir === 'v', k = up ? 1 : 0;
    /** Does a bar at q that ends at s end at the cover of the edge its line meets at e: measured square to that edge. */
    const atEdge = (q, s, e) => { const c = up ? [q, e] : [e, q]; return ring.some((m, i) => { const n = ring[(i + 1) % ring.length], x = n[0] - m[0], y = n[1] - m[1], l = Math.hypot(x, y); return Math.abs(x * (c[1] - m[1]) - y * (c[0] - m[0])) / l < 1 && (c[0] - m[0]) * x + (c[1] - m[1]) * y > -l && (c[0] - n[0]) * x + (c[1] - n[1]) * y < l && Math.abs(e - s) * Math.abs(up ? x : y) / l < 160; }); };
    const bars = list.flatMap((g) => g.bars.map(({ a, b }) => {
      const q = a[1 - k] / sE, [s0, s1] = [a[k], b[k]].map((v) => v / sE).sort((p, r) => p - r), mid = (s0 + s1) / 2, span = ringSpans(ring, dir, q).find(([p, r]) => mid > p && mid < r) || [s0, s1];
      const shut = (p, r) => opens.some((n) => q > n[1 - k] && q < n[3 - k] && n[2 + k] > p - 1 && n[k] < r + 1);   // an opening between them
      return { mark: g.mark, q, s0, s1, lo: atEdge(q, s0, span[0]) && !shut(span[0], s0) ? span[0] : null, hi: atEdge(q, s1, span[1]) && !shut(s1, span[1]) ? span[1] : null };
    }));
    const lanes = new Map(), put = new Set(), done = new Set(), first = wall ? (up || el.tops[1] >= el.tops[0] ? 1 : 0) : face === 'top' ? 1 : 0;
    for (const b of bars) { const key = b.lo === null && b.hi === null ? b.mark : (b.lo === null) + ' ' + (b.hi === null); if (!lanes.has(key)) lanes.set(key, []); lanes.get(key).push(b); }
    const say = (b) => { const key = [b.mark, Math.round(b.q), Math.round(b.s0)].join(); if (put.has(key)) return; put.add(key); done.add(b.mark); markAt(b, dir, first); };
    const rows = [...lanes.values()].flatMap(rowsOf).map(([a, ...more]) => [a, ...more.filter((b) => a.mark !== b.mark || Math.abs(b.q - a.q) * sE > 7)]), number = (b) => numberOf(b.mark)?.n ?? 0;
    if (rows.flat().length > (up ? W : H) / 3.2) for (const f of [(a, b) => number(b) < number(a), (a, b) => number(b) > number(a)]) say(bars.reduce((a, b) => (f(a, b) ? b : a)));   // on a small sheet there is no room for more than the ends of the range
    else rows.flat().forEach(say);
    const longest = bars.reduce((a, b) => (b.s1 - b.s0 > a.s1 - a.s0 + 0.5 ? b : a)); if (!done.has(longest.mark)) say(longest);
  }

  // ---------------- dimensions, outside the marks
  const far = [Math.max(0, ...texts.map((b) => -b[0])), Math.max(0, ...texts.map((b) => -b[1])), Math.max(0, ...texts.map((b) => b[2] - W)), Math.max(0, ...texts.map((b) => b[3] - H))].map((v) => (v ? v + 1 : 0));   // left, under, right, over
  let right = W + far[2], roof = 0;
  const figures = [], put = (b) => figures.push(b), whole_ = (v) => Math.round(Math.round(v * 1000) / 1000);   // whole_: a figure is the distance of two rounded places, so those of a line add up to the whole where an edge is at half a millimetre
  /** The lines of the openings at one side of the view, one outside the other: how far out they reach, null without any. past: where lines of dimensions further out cross them. */
  const openings = (dir, side, past) => {
    const all = gaps?.[dir][side] || [], out = side === 'low' ? -1 : 1, low = side === 'low'; if (!all.length) return null;
    return all.reduce((edge, l, i) => dimRow(K, o, { dir, out, line: edge + out * 5.5, at: l.map((q) => q.at * sE), from: l.map((q) => q.from * sE + out), gap: l.slice(1).map((q, j) => whole_(q.at) - whole_(l[j].at)), across: l.map((q) => q.across), past: [...all.slice(i + 1).flat().map((q) => q.at), ...past].map((v) => v * sE), put, figures }),
      (low ? 0 : dir === 'u' ? H : W) + out * far[{ u: { low: 1, high: 3 }, v: { low: 0, high: 2 } }[dir][side]]);
  };
  if (wall) {
    const [a, b, at, peak] = el.tops, under = openings('u', 'low', at === undefined ? [] : [at]), before = openings('v', 'low', taller === 'left' ? [peak] : []), after = openings('v', 'high', taller === 'right' ? [peak] : []);
    const y = under === null ? -far[1] - 7.5 : under - 5.5, up = (h, x, from) => dimV(0, h * sE, x, from, h), left = before === null ? -far[0] - 7 : before - 5.5, side = after === null ? W + far[2] + 7 : after + 5.5;
    dimH(0, W, at === undefined ? y : y - 7.5, under ?? -1, U); up(a, left, before ?? -1); up(b, side, after ?? W + 1); right = side + 1.5;   // the lines at the ends go on from those of the openings
    if (taller) { up(peak, taller === 'left' ? left - 7 : side + 7, at * sE + (taller === 'left' ? -1 : 1)); if (taller === 'right') right += 7; if (under === null) { dimH(0, at * sE, y, -1, at); dimH(at * sE, W, y, -1, U - at); } else dimRow(K, o, { dir: 'u', out: -1, line: y, at: [0, at * sE, W], from: [under, -1, under], gap: [at, U - at], across: [], figures }); }
  } else {
    const row = (dir, side) => {
      const l = plan[dir][side], out = side === 'low' ? -1 : 1, size = dir === 'u' ? H : W, edge = (openings(dir, side, l.map((q) => q.at)) ?? (side === 'low' ? 0 : size) + out * far[{ u: { low: 1, high: 3 }, v: { low: 0, high: 2 } }[dir][side]]) + out * 5.5; if (!l.length) return edge - out * 5.5;
      return dimRow(K, o, { dir, out, line: edge, at: l.map((q) => q.at * sE), from: l.map((q) => q.from * sE + out), gap: l.slice(1).map((q, i) => q.at - l[i].at), across: l.map((q) => q.across), ...(gaps || tags.length ? { put, figures } : {}) });
    };
    const whole = (dir, side, line, out) => dimRow(K, o, { dir, out, line, at: [0, (dir === 'u' ? U : V) * sE], from: [line - out * 4.5, line - out * 4.5], gap: [dir === 'u' ? U : V], across: [] });
    const under = row('u', 'low'), over = row('u', 'high'), aside = row('v', 'high'); row('v', 'low');
    whole('u', 'low', under - 5.5, -1); right = whole('v', 'high', aside + 5.5, 1); roof = plan.u.high.length || gaps?.u.high.length ? over + 1 : 0;
  }
  // laps of bars that go up: at their height, beside the view
  const lapWord = (l) => o.w('rc.sheet.lap', { len: fmt(l.provided), bar: o.barLabel(l.bar) }), upright = (l) => /-v$/.test(l.role), laps = new Map();
  for (const l of res.laps) { const s = lapWord(l), k = [upright(l), s, Math.round(l.at)].join(); if (!laps.has(k)) laps.set(k, { ...l, s }); }
  for (const l of [...laps.values()].filter(upright).sort((a, b) => a.at - b.at)) { let y = l.at * sE - 0.7; while (texts.some((q) => meet(boxed(l.s, right + 2.5, y, SMALL), q, 0.3))) y += 0.5; write(l.s, right + 2.5, y, SMALL); }

  // ---------------- the labels, over the view, each with a line to a bar
  const posts = [...new Set(all.flatMap((q) => q.bars.filter((b) => b.up).map((b) => Math.round(b.a[0] * 20) / 20)))].sort((a, b) => a - b);
  const flat = all.flatMap((q) => q.bars.filter((b) => !b.up).map(({ a, b }) => (a[0] < b[0] ? [a[0], b[0], a[1], b[1]] : [b[0], a[0], b[1], a[1]]))), heightAt = ([x0, x1, y0, y1], x) => y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);   // a dot stands on its own bar, clear of those that cross it
  const roofOver = (x0, x1) => Math.max(roof, wall ? highestTop(el, Math.max(0, x0 / sE), Math.min(U, x1 / sE)) * sE : H);
  /** Where a line can come down to these bars: [x, y of the dot, x of the bar where the line goes past it]. */
  const places = (bars) => {
    const out = [], seen = new Set(), add = (x, y, hop = x) => { const k = [x, y, hop].map((v) => v.toFixed(1)).join(); if (!seen.has(k)) { seen.add(k); out.push([x, y, hop]); } };
    for (const { a, b, up } of bars) {
      if (up) { const top = Math.max(a[1], b[1]), len = Math.abs(b[1] - a[1]), away = (v) => Math.min(1.2, ...flat.filter((q) => q[0] < a[0] && q[1] > a[0]).map((q) => Math.abs(heightAt(q, a[0]) - v))), y = [1.5, 2.2, 2.9, 3.6, 4.3, 5].map((d) => top - Math.min(d, len / 3)).reduce((m, v) => (away(v) > away(m) + 0.1 ? v : m)); for (const d of [0, 1.7, -1.7, 3.4, -3.4, 5, -5]) add(a[0] + d, y, a[0]); continue; }
      const [p, q] = a[0] < b[0] ? [a, b] : [b, a], on = posts.filter((x) => x > p[0] && x < q[0]), gaps = [...on, q[0]].map((x, i) => [[p[0], ...on][i], x]), wide = gaps.filter(([c, d]) => d - c > 1.4), mids = (wide.length ? wide : gaps).map(([c, d]) => (c + d) / 2);
      for (const x of mids) add(x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]));
    }
    const step = Math.max(1, Math.ceil(out.length / 240)); return out.filter((q, i) => i % step === 0);
  };
  /** Where a label goes among what is written already: the nearest place with a free way down to one of its bars. lost: there is none. */
  const find = ({ s, h, at }, texts, leads) => {
    const l = wrapped([s], Math.min(WIDE, Math.max(60, W + 10)), h, o.textWidth, false), w = Math.max(...l.map((q) => width(q, h))), high = (l.length - 1) * LINE + h * 0.74; let best = null;
    const bent = ([x, y, hop], q) => hop !== x && meet([Math.min(x, hop), y - 0.05, Math.max(x, hop), y + 0.05], q, 0.3);
    for (const [x, y, hop] of at) for (const way of [1, -1, 0]) {
      const x0 = way > 0 ? x + 0.8 : way < 0 ? x - 0.8 - w : x - w / 2; if (x0 < -6 || x0 + w > W + 12) continue;
      const start = Math.max(roofOver(Math.min(x, x0), Math.max(x, x0 + w)) + 2.2, y + 2);
      const near = (leads.some((q) => Math.abs(q[0] - x) < 5) ? 4 : 0) + (lines.some((q) => q[0] === q[2] && Math.abs(q[0] - x) < 1.6) ? 8 : 0) + (figures.some((q) => q[3] > y && meet([x, q[1], x, q[3]], q, 0.45)) ? 12 : 0); if (best && start - y + near >= best.cost) continue;
      for (let k = 0; k < 90; k++) {
        const b = [x0, start + k * 0.8, x0 + w, start + k * 0.8 + high], cost = b[1] - y + (way ? 0 : 0.5) + (hop === x ? 0 : 2 + Math.abs(hop - x)) + near; if (best && cost >= best.cost) break;
        const line = [x - 0.05, y, x + 0.05, way ? b[3] : b[1] - 0.5]; if (texts.some((q) => meet(line, q, 0.45) || bent([x, y, hop], q)) || leads.some((q) => Math.abs(q[0] - line[0]) < 1.2 && meet(line, q, 0))) break;   // a higher one would meet it too
        if (texts.some((q) => meet(b, q, AIR + 0.4)) || leads.some((q) => meet(b, q, AIR)) || own.some(([c, d]) => crosses(c, d, b)) || lines.some((q) => meet(b, q, 0.4))) continue;
        best = { cost, b, line, x, y, hop, x0, way }; break;
      }
    }
    if (!best) { const y = Math.max(roofOver(0, W), ...texts.map((q) => q[3])) + 2.5, through = (c) => texts.filter((q) => meet([c[0] - 0.05, c[1], c[0] + 0.05, y], q, 0.2) || bent(c, q)).length, [x, to, hop] = at.map((c) => [c, through(c)]).reduce((m, c) => (c[1] < m[1] ? c : m))[0], x0 = Math.max(0, Math.min(W - w, x + 0.8)); best = { cost: 0, lost: true, b: [x0, y, x0 + w, y + high], line: [x, to, x, y + high], x, y: to, hop, x0, way: 1 }; }   // over all the others, its line through as few of them as can be
    return { ...best, h, l };
  };
  const draw = (best) => {
    const { l, h, b } = best, w = b[2] - b[0]; texts.push(b); if (o.gaps) holes.push([b[0] - 0.3, b[1] - 0.3, b[2] + 0.3, b[3] + 0.3]); const way = opened(best.x, best.y, best.line[3], figures, 0); P([...(best.hop === best.x ? [] : [[best.hop, best.y]]), [best.x, best.y], [best.x, way[0][1]]], { w: 0.13 }); for (const [c, d] of way.slice(1)) P([[best.x, c], [best.x, d]], { w: 0.13 }); C([best.hop, best.y], 0.45, { fill: true, w: 0.13 });
    l.forEach((q, i) => T(q, best.way < 0 ? best.x0 + w : best.x0, best.b[1] + (l.length - 1 - i) * LINE, h, best.way < 0 ? { align: 'right' } : {}));
  };
  const jobs = rest.map(({ g, mark, bars }) => ({ s: (/^edge/.test(g.role) ? o.w('rc.role.' + g.role) + ': ' : '') + g.count + ' ' + o.barLabel(g.bar) + ' ' + mark, h: TEXT, at: places(bars) }));
  for (const l of [...laps.values()].filter((q) => !upright(q))) {
    const own = all.filter((q) => q.g.role === l.role).flatMap((q) => q.bars), r = Math.min(3, l.provided * sE / 2);
    const over = (x) => { const y = Math.max(...own.map(({ a, b }) => { const [p, q] = a[0] < b[0] ? [a, b] : [b, a]; return x > p[0] && x < q[0] ? p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) : -1; })); return y < 0 ? roofOver(x, x) : y; };   // the highest of its bars there
    jobs.push({ s: l.s, h: SMALL, at: [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((f) => l.at * sE + f * r).map((x) => [x, over(x), x]) });
  }
  for (const l of labels) jobs.push({ s: l.each ? o.w('rc.sheet.range.each', { bars: l.word }) : wall ? l.word : l.word + ', ' + o.w('rc.mesh.layer.' + (l.face === 'top' ? 'top' : 'bottom')), h: TEXT, at: places(l.bars) });
  jobs.push(...outer, ...tags);
  // the order decides who stands in whose way: a few are tried, those with fewest places first before the others
  const few = [...jobs].sort((a, b) => a.at.length - b.at.length), wide = [...jobs].sort((a, b) => width(b.s, b.h) - width(a.s, a.h)); let best = null;
  for (const order of [few, wide, [...few].reverse(), [...wide].reverse(), ...few.slice(1, tags.length ? 7 : undefined).map((q, i) => [q, ...few.slice(0, i + 1), ...few.slice(i + 2)])]) {
    const t = [...texts], leads = [], l = order.map((j) => { const q = find(j, t, leads); t.push(q.b); leads.push(q.line); return q; }), bad = l.filter((q) => q.lost).length, cost = l.reduce((c, q) => c + q.cost, 0);
    if (!best || bad < best.bad || (bad === best.bad && cost < best.cost)) best = { l, bad, cost }; if (!best.bad && order !== few) break;
  }
  best.l.forEach(draw);
  const name = o.w(wall ? 'rc.sheet.view.elevation' : 'rc.sheet.view.plan', { scale: '1:' + fmt(1 / sE) }), head = o.textWidth(name, 3, true);
  T(name, 0, Math.max(roofOver(0, head) + 4, ...texts.filter((b) => b[0] < head + 2).map((b) => b[3] + 3)), 3, { bold: true });
  return { holes, tags: tags.length, left };
}

export function gapped(items, boxes) {
  return boxes.length ? items.flatMap((i) => {
    if (i.k !== 'path' || i.closed || i.fill) return [i]; let runs = [i.pts], cut = false;
    for (const b of boxes) runs = runs.flatMap((l) => {
      const out = [[l[0]]]; for (let n = 1; n < l.length; n++) {
        const p = l[n - 1], q = l[n]; if (!crosses(p, q, b)) { out.at(-1).push(q); continue; } cut = true; let t0 = 0, t1 = 1; const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        for (const k of [0, 1]) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) continue; const s = [(b[k] - p[k]) / d, (b[k + 2] - p[k]) / d].sort((x, y) => x - y); t0 = Math.max(t0, s[0]); t1 = Math.min(t1, s[1]); }
        if (t0 > 0) out.at(-1).push(at(t0)); out.push(t1 < 1 ? [at(t1), q] : [q]);
      } return out.filter((m) => m.length > 1);
    });
    return cut ? runs.map((pts) => ({ ...i, pts })) : [i];
  }) : items;
}

const ringIn = (R, x, y) => { let on = false; R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if (a[1] > y !== b[1] > y && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) on = !on; }); return on; };
/** The line at a from p to q, up (k 0) or level (k 1), left open where it crosses a figure: [[from, to]], from its lower end. */
const opened = (a, p, q, figures, k) => figures.filter((b) => a > b[k] - 0.2 && a < b[k + 2] + 0.2).reduce((l, b) => l.flatMap(([c, d]) => [[c, Math.min(d, b[1 - k] - 0.4)], [Math.max(c, b[3 - k] + 0.4), d]].filter(([e, f]) => f > e)), [[Math.min(p, q), Math.max(p, q)]]);
/** Does the line from p to q pass through a box. */
export function crosses(p, q, b) {
  let t0 = 0, t1 = 1;
  for (const k of [0, 1]) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (p[k] <= b[k] || p[k] >= b[k + 2]) return false; continue; } const s = [(b[k] - p[k]) / d, (b[k + 2] - p[k]) / d].sort((x, y) => x - y); t0 = Math.max(t0, s[0]); t1 = Math.min(t1, s[1]); }
  return t0 < t1;
}

/**
 * Which corners of a slab a line of dimensions under it, over it, at its left and at its right has to show, so that every corner has both its places: → { u: { low, high }, v: { low, high } }, each [{ at, from,
 * across }], in order; at: the place along the line; from: the corner itself, from which its line goes out; across: that line goes over the concrete, as the corner is seen from neither side. Corners on
 * one square edge count once. A line at a side that no corner needs is empty; each of the others begins and ends at the ends of the slab.
 */
export function cornerLines(ring, U, V) {
  const n = ring.length, one = (k) => {
    const size = [U, V][k], deep = [U, V][1 - k], dir = k ? 'u' : 'v', sets = [], next = (i) => (i + 1) % n, level = (i) => Math.abs(ring[i][k] - ring[next(i)][k]) < 0.5; let from = 0;
    while (from < n && level((from + n - 1) % n)) from++;
    for (let j = 0; j < n; j++) { const i = (from + j) % n; if (j && level((i + n - 1) % n)) sets.at(-1).push(ring[i]); else sets.push([ring[i]]); }
    const seen = (p, low) => [-0.01, 0.01].every((e) => ringSpans(ring, dir, p[k] + e).every(([a, b]) => (low ? a > p[1 - k] - 1 : b < p[1 - k] + 1)));
    const out = { low: [], high: [] }, add = (l, q) => { const was = l.find((r) => Math.abs(r.at - q.at) < 0.5); if (!was) l.push(q); else if (was.across && !q.across) Object.assign(was, q); };
    for (const l of sets) {
      const at = l[0][k], low = l.filter((p) => seen(p, true)), high = l.filter((p) => seen(p, false)), first = k ? high : low, second = k ? low : high, side = (h) => (h ? 'high' : 'low'), pick = (list, h) => (h ? Math.max : Math.min)(...list.map((p) => p[1 - k]));
      if (first.length) add(out[side(k)], { at, from: pick(first, k), across: false }); else if (second.length) add(out[side(1 - k)], { at, from: pick(second, 1 - k), across: false }); else add(out[side(k)], { at, from: pick(l, k), across: true });
    }
    for (const s of ['low', 'high']) {
      if (!out[s].some((q) => q.at > 0.5 && q.at < size - 0.5)) { out[s] = []; continue; }   // nothing the overall dimension does not say
      for (const at of [0, size]) if (!out[s].some((q) => Math.abs(q.at - at) < 0.5)) { const l = ring.filter((p) => Math.abs(p[k] - at) < 0.5 && seen(p, s === 'low')); out[s].push({ at, from: l.length ? (s === 'low' ? Math.min : Math.max)(...l.map((p) => p[1 - k])) : s === 'low' ? 0 : deep, across: false }); }
      out[s].sort((a, b) => a.at - b.at);
    }
    return out;
  };
  return { u: one(0), v: one(1) };
}

/**
 * The lines of dimensions that size and place the openings, [[u0, v0, u1, v1], …], of a panel: → { u: { low, high }, v: { low, high } }, each a list of lines, the first the nearest to the view, and each line as in
 * cornerLines. A line has only openings that are not beside one another its way, so that each of them has its whole size between two ticks; one that is as long and in the same place counts with the
 * other. It goes from end to end of a slab or of the length of a wall, and at the side of a wall from its foot to its top there, or to the openings where they go higher. A square edge of a slab next to
 * an opening is shown in it too. Those along a wall are all under it; the others at the side that is nearer, unless that takes one line more.
 */
export function openingLines(ring, opens, { U, V, wall = false }) {
  const n = ring.length, same = (a, b) => Math.abs(a - b) < 0.5, one = (k) => {
    const size = [U, V][k], deep = [U, V][1 - k], dir = k ? 'v' : 'u', across = k ? 'u' : 'v', sets = [];
    for (const q of opens) { const was = sets.find((s) => same(s.lo, q[k]) && same(s.hi, q[k + 2])); if (was) was.all.push(q); else sets.push({ lo: q[k], hi: q[k + 2], all: [q] }); }
    sets.sort((a, b) => a.lo - b.lo || a.hi - b.hi);
    const start = (s, low) => (low ? Math.max(...s.all.map((q) => q[1 - k])) : Math.min(...s.all.map((q) => q[3 - k])));   // from the farthest: the line passes the others
    const lanes = (l) => { const out = []; for (const s of l) { const c = out.find((r) => r.at(-1).hi < s.lo + 0.5); if (c) c.push(s); else out.push([s]); } return out; };
    const way = (s, low) => (low ? start(s, true) : deep - start(s, false)) / deep, costOf = (low) => { const [a, b] = [true, false].map((v) => sets.filter((_, i) => low[i] === v)); return lanes(a).length + lanes(b).length + 2 * [...a.map((s) => way(s, true)), ...b.map((s) => way(s, false))].reduce((t, v) => t + v, 0); };
    let low = sets.map((s) => (wall && !k) || way(s, true) <= way(s, false));
    if (!(wall && !k) && sets.length <= 8) { let least = costOf(low); for (let m = 0; m < 2 ** sets.length; m++) { const t = sets.map((_, i) => !(m >> i & 1)), c = costOf(t); if (c < least - 1e-9) { least = c; low = t; } } }
    const over = (at, from, down) => [-0.01, 0.01].some((e) => ringSpans(ring, across, at + e).some(([a, b]) => (down ? a < from - 1 : b > from + 1)));   // does its line go over the concrete
    const line = (l, down) => {
      const pts = l.flatMap((s) => [s.lo, s.hi].map((at) => ({ at, from: start(s, down) }))), pick = down ? Math.min : Math.max, add = (at, from) => { if (!pts.some((q) => same(q.at, at)) && !l.some((s) => at > s.lo && at < s.hi)) pts.push({ at, from }); };
      const corner = (at) => add(at, pick(...ring.filter((p) => same(p[k], at)).map((p) => p[1 - k])));
      if (!wall) for (const q of l.flatMap((s) => s.all)) {
        const m = (q[1 - k] + q[3 - k]) / 2, mid = (q[k] + q[k + 2]) / 2, span = ringSpans(ring, dir, m).find(([a, b]) => mid > a && mid < b) || [];
        for (const e of span) for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; if (same(a[k], e) && same(b[k], e) && (a[1 - k] > m) !== (b[1 - k] > m)) add(e, pick(a[1 - k], b[1 - k])); }
      }
      if (wall && k) { const top = Math.max(...ring.filter((p) => same(p[0], down ? 0 : U)).map((p) => p[1])); corner(0); if (top > l.at(-1).hi) corner(top); } else { corner(0); corner(size); }
      return pts.sort((a, b) => a.at - b.at).map((q) => ({ ...q, across: over(q.at, q.from, down) }));
    };
    const side = (down) => lanes(sets.filter((_, i) => low[i] === down)).map((l) => line(l, down)).sort((a, b) => b.length - a.length);
    return { low: side(true), high: side(false) };
  };
  return { u: one(0), v: one(1) };
}

/**
 * A line of dimensions one after the other, under or over a view (dir u) or beside it (v); out: 1 or -1, the way from the view. A figure without room between its ticks goes to a row further on. → how far out it reaches.
 * past: where lines from further out cross this one: no figure stands on them where there is another place for it. put: called with the place of each figure. figures: the places of those written before.
 */
function dimRow(K, o, { dir, out, line, at, from, gap, across, past = [], put = null, figures = [] }) {
  const { P, T, dims } = K, on = (a, b) => (dir === 'u' ? [a, b] : [b, a]), thin = { w: 0.18 }, rows = []; let far = line + out * 1.5;
  const goOut = (a, p, q, st) => { for (const [c, d] of opened(a, p, q, figures, dir === 'u' ? 0 : 1)) P([on(a, c), on(a, d)], st); };
  at.forEach((a, i) => { goOut(a, from[i], line + out * 1.5, across[i] ? { w: 0.18, dash: [3, 1.2] } : thin); P(dir === 'u' ? [[a - 0.9, line - 0.9], [a + 0.9, line + 0.9]] : [[line - 0.9, a - 0.9], [line + 0.9, a + 0.9]], { w: 0.35 }); });
  P([on(at[0], line), on(at.at(-1), line)], thin);
  gap.forEach((v, i) => {
    const s = fmt(v), w = o.textWidth(s, TEXT), mid = (at[i] + at[i + 1]) / 2, clear = (c, air) => !past.some((q) => Math.abs(q - c) < w / 2 + air), fits = at[i + 1] - at[i] >= w + 1.6, base = dir === 'u' ? 0.8 : -0.8; let y = line + base;
    const room = (at[i + 1] - at[i] - w) / 2 - 0.8, m = !past.length ? mid : [...Array(fits ? 1 + Math.floor(Math.max(0, room) * 2) : 24).keys()].flatMap((j) => [mid + j / 2, mid - j / 2]).find((c) => clear(c, 0.6)) ?? mid;
    if (!fits) {
      let r = rows.findIndex((l) => l.every(([p, q]) => m - w / 2 - 0.8 >= q || m + w / 2 + 0.8 <= p)); if (r < 0) r = rows.push([]) - 1; rows[r].push([m - w / 2, m + w / 2]);
      const same = (dir === 'u') === (out > 0);   // the figures between ticks stand on the outer side of the line themselves: these a row further
      y = same ? line + base + out * 2.8 * (r + 1) : line + out * ((dir === 'u' ? 4 : 3.2) + 2.8 * r); far = out > 0 ? Math.max(far, y + 2) : Math.min(far, y - 2);
    }
    T(s, ...on(m, y), TEXT, { align: 'center', rot: dir === 'u' ? 0 : Math.PI / 2 }); put?.(dir === 'u' ? [m - w / 2, y - 0.2, m + w / 2, y + TEXT * 0.74] : [y - TEXT * 0.74, m - w / 2, y + 0.1, m + w / 2]); dims.push({ dir: dir === 'u' ? 'h' : 'v', value: Math.round(v), label: s });
  });
  return far;
}
