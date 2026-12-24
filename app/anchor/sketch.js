/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — classes of lines */
/**
 * anchor/sketch.js — a group of anchors in its concrete as a line drawing, for the panel and for the report: the concrete's edges, the plate, the rods, what breaks out in
 * tension (dashed) and towards an edge in shear, and how much each rod is pulled. No DOM.
 *
 *   anchorSketch(a, { len, force, t }) → { w, h, lines: [[x0, y0, x1, y1, kind]], texts: [[x, y, text, left]] }      mm of the model, y up; left: the text ends at x; kind 'edge' | 'plate' | 'rod' | 'cone' | 'shear' | 'hatch'
 *       a: what anchor/base.js leaves in C.anchor { host, a, turn, plate, boxes, runs, edge, rods }; len(mm), force(N) → text
 *   paperAnchor(sk, { w, h }) → a picture of a report page (frame/frame-pdf.js)
 *   rodRows(a) → [{ n, x, y, N, V }]      the forces of each rod, the numbers those of the sketch
 */
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]);
export const rodRows = (a) => (a.rods || []).map((r, i) => ({ n: i + 1, x: r.x, y: r.y, N: r.N, V: Math.hypot(...(r.v || [0, 0])) }));

export function anchorSketch(a, { len, force, t }) {
  const rods = a.rods || [], e = a.host.edges, P = a.plate, th = -(a.turn || 0) * Math.PI / 180, spin = ([x, y]) => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
  const ring = !P ? [] : (P.round ? Array.from({ length: 32 }, (_, i) => [Math.cos(i * Math.PI / 16) * P.N / 2, Math.sin(i * Math.PI / 16) * P.N / 2]) : [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * P.N / 2, y * P.B / 2])).map(spin).map(([x, y]) => [x + (P.x || 0), y + (P.y || 0)]);
  const run = (a.runs || []).find((r) => r.edge === a.edge) || a.lug?.run && { edge: a.lug.edge, run: a.lug.run, c1: null, at: null };
  const reachOf = (r) => { const v = (r.edge[1] === 'p' ? 1 : -1) * e[r.edge]; return r.run.filter(Number.isFinite).map((q) => (r.edge[0] === 'x' ? [v, q] : [q, v])); };   // what breaks out in shear, whole
  const near = [...rods.map((r) => [r.x, r.y]), ...ring, ...(a.boxes || []).flatMap((b) => [[b.x0, b.y0], [b.x1, b.y1]])], far = Math.max(1, ...near.flat().map(Math.abs)), all = run && (!a.boxes?.length || e[run.edge] < 2.5 * far) && Number.isFinite(e[run.edge]) ? [...near, ...reachOf(run)] : near, reach = Math.max(1, ...all.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))), more = reach * 0.35;
  const lim = (k, s) => { const m = Math.max(...all.map((p) => s * p[k === 'x' ? 0 : 1])); return Math.min(m + more, Math.max(m, e[k + (s > 0 ? 'p' : 'm')])); }, B = { x1: lim('x', 1), x0: -lim('x', -1), y1: lim('y', 1), y0: -lim('y', -1) }, has = (k, v) => Number.isFinite(e[k]) && Math.abs(Math.abs(v) - e[k]) < 1e-6;
  const L = [], T = [], put = (p, q, k) => L.push([...p, ...q, k]), loop = (pts, k) => pts.forEach((p, i) => put(p, pts[(i + 1) % pts.length], k)), size = Math.max(B.x1 - B.x0, B.y1 - B.y0), h = size / 60;
  // the concrete: a line with short strokes where it ends, nothing where it goes on
  for (const [k, p, q, n] of [['xp', [B.x1, B.y0], [B.x1, B.y1], [-1, 0]], ['xm', [B.x0, B.y0], [B.x0, B.y1], [1, 0]], ['yp', [B.x0, B.y1], [B.x1, B.y1], [0, -1]], ['ym', [B.x0, B.y0], [B.x1, B.y0], [0, 1]]]) {
    if (!has(k, k[0] === 'x' ? p[0] : p[1])) continue; put(p, q, 'edge');
    const D = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(2, Math.floor(D / (h * 3))); for (let i = 0; i <= m; i++) { const c = [p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m]; put(c, [c[0] - n[0] * h - n[1] * h, c[1] - n[1] * h - n[0] * h], 'hatch'); }
  }
  loop(ring, 'plate');
  if (a.lug) { const w = a.lug.w / 2, s = a.lug.t / 2, q = Math.abs(a.lug.dir[0]) > 0.5 ? [[s, w], [-s, w], [-s, -w], [s, -w]] : [[w, s], [-w, s], [-w, -s], [w, -s]]; loop(q.map(spin), 'rod'); }
  // tension: only the outside of the squares together
  for (const [p, q] of outline(a.boxes || [])) put(p, q, 'cone');
  if (run) {
    const k = run.edge, s = k[1] === 'p' ? 1 : -1, end = s * e[k], c = run.at ?? e[k], [lo, hi] = run.run, X = (u, v) => (k[0] === 'x' ? [u, v] : [v, u]), on = (v) => Math.max(k[0] === 'x' ? B.y0 : B.x0, Math.min(k[0] === 'x' ? B.y1 : B.x1, v)), mid = rods.filter((r) => Math.abs(s * e[k] - s * c - r[k[0]]) < 1).map((r) => r[k[0] === 'x' ? 'y' : 'x']), m0 = mid.length ? Math.min(...mid) : (lo + hi) / 2, m1 = mid.length ? Math.max(...mid) : (lo + hi) / 2;
    for (const [far1, from] of [[lo, m0], [hi, m1]]) { const p = X(end - s * c, from), q = X(end, Number.isFinite(far1) ? far1 : on(far1)), cut = [0, 1].map((i) => { const d = q[i] - p[i], lim = d > 0 ? (i ? B.y1 : B.x1) : i ? B.y0 : B.x0; return Math.abs(d) > 1e-9 ? (lim - p[i]) / d : 1; }), f = Math.max(0, Math.min(1, ...cut)); put([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])], p, 'shear'); }   // cut off where the sketch ends
  }
  const midX = rods.length ? (Math.min(...rods.map((r) => r.x)) + Math.max(...rods.map((r) => r.x))) / 2 : 0;
  rods.forEach((r, i) => { const R = Math.max(a.a.d / 2, size / 130); loop(RING.map(([x, y]) => [r.x + x * R, r.y + y * R]), 'rod'); const left = r.x < midX - 1; T.push([r.x + R * (left ? -1.3 : 1.3), r.y + R * 1.3, String(i + 1) + (r.N > 1 ? ' T ' + force(r.N) : ''), left]); });
  const xs = rods.map((r) => r.x), ys = rods.map((r) => r.y);
  if (rods.length) for (const [k, v, at] of [['xp', e.xp - Math.max(...xs), [B.x1 - h, B.y0 + h * 6]], ['xm', e.xm + Math.min(...xs), [B.x0 + h, B.y0 + h * 6]], ['yp', e.yp - Math.max(...ys), [(B.x0 + B.x1) / 2, B.y1 - h * 3]], ['ym', e.ym + Math.min(...ys), [(B.x0 + B.x1) / 2, B.y0 + h * 2]]]) T.push([...at, (a.wall ? t('anc.wall.' + k) + ' ' : k[0] + (k[1] === 'p' ? '+ ' : '- ')) + (Number.isFinite(v) ? len(v) : t('anc.far')), k === 'xp']);
  const all2 = L.flatMap(([p, q, r, s]) => [[p, q], [r, s]]), x0 = Math.min(B.x0, ...all2.map((p) => p[0])), y0 = Math.min(B.y0, ...all2.map((p) => p[1])), x1 = Math.max(B.x1, ...all2.map((p) => p[0])), y1 = Math.max(B.y1, ...all2.map((p) => p[1]));
  return { w: x1 - x0, h: y1 - y0, lines: L.map(([p, q, r, s, k]) => [p - x0, q - y0, r - x0, s - y0, k]), texts: T.map(([x, y, s, left]) => [x - x0, y - y0, s, !!left]) };
}
/** The outside of rectangles put together: the pieces of their sides that no other covers. */
function outline(boxes) {
  const out = [], cut = (v, a, b, along) => { let left = [[a, b]]; for (const q of boxes) { const [lo, hi, s0, s1] = along === 'x' ? [q.y0, q.y1, q.x0, q.x1] : [q.x0, q.x1, q.y0, q.y1]; if (v <= lo + 1e-6 || v >= hi - 1e-6) continue; left = left.flatMap(([p, r]) => [[p, Math.min(r, s0)], [Math.max(p, s1), r]].filter(([x, y]) => y - x > 1e-6)); } return left; }, seen = new Set();
  const add = (p, q) => { const k = [...p, ...q].map(Math.round).join(); if (!seen.has(k)) { seen.add(k); out.push([p, q]); } };
  for (const b of boxes) { for (const y of [b.y0, b.y1]) for (const [p, r] of cut(y, b.x0, b.x1, 'x')) add([p, y], [r, y]); for (const x of [b.x0, b.x1]) for (const [p, r] of cut(x, b.y0, b.y1, 'y')) add([x, p], [x, r]); }
  return out;
}
const PEN = { edge: 0.6, plate: 0.35, rod: 0.4, cone: 0.25, shear: 0.25, hatch: 0.12 };
export function paperAnchor(sk, { w, h }) {
  const k = Math.min((w - 20) / Math.max(1, sk.w), (h - 8) / Math.max(1, sk.h)), f = (x, y) => [10 + x * k, 4 + y * k], lines = [], used = [], texts = [];
  for (const [a, b, c, d, kind] of sk.lines) {
    const [p, q] = [f(a, b), f(c, d)]; if (kind !== 'cone' && kind !== 'shear') { lines.push([...p, ...q, PEN[kind]]); continue; }
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3)); for (let i = 0; i < n; i++) lines.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, p[0] + (q[0] - p[0]) * (i + 0.6) / n, p[1] + (q[1] - p[1]) * (i + 0.6) / n, PEN[kind]]);
  }
  for (const [x, y, s, left] of sk.texts) { let [a, b] = f(x, y); const l = s.length * 1.3; if (left) a -= l; while (used.some(([p, q, m]) => Math.abs(q - b) < 2.6 && p < a + l && a < p + m)) b += 2.7; used.push([a, b, l]); texts.push([a, b, s]); }
  return { height: h, lines, texts };
}
