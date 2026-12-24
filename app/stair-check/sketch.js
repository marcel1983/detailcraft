/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/sketch.js — the frame of a stair as a line drawing seen from above and one side, for the window and for the report. No DOM.
 *
 *   sketchOf(res, say)  res = checkStair's answer; say(who) → its short name
 *     → { w, h, lines: [{ p, q, c 'stringer' | 'beam' | 'post' | …, ratio }], marks: [{ p, kind }] (what holds it), texts: [{ p, s, a 'start' | 'middle' }] }      x to the right, y up, mm of the stair
 */
export const seen = ([x, y, z]) => [0.9 * x + 0.55 * y, z + 0.35 * y - 0.12 * x];   // so that flights that climb either way are read as climbing
export function sketchOf(res, say) {
  const lines = [], texts = [], marks = [], ratio = new Map(); for (const f of res.families) for (const [k, v] of f.parts) ratio.set(k, Math.max(ratio.get(k) || 0, v));
  for (const c of res.frame.chains) {
    for (const l of c.lines) lines.push({ p: seen(l.a), q: seen(l.b), c: c.kind, ratio: ratio.get(c.key) ?? null });
    const l = c.lines.reduce((a, b) => (b.len > a.len ? b : a)); texts.push({ p: seen(l.a.map((v, i) => v + (l.b[i] - v) * (c.kind === 'post' ? 0.45 : 0.5))), s: say(c.name), k: c.kind, r: ratio.get(c.key) ?? null });
  }
  const done = new Set(); for (const h of res.frame.holds) { const p = seen(res.frame.posOf(h.node)), k = p.map(Math.round).join(); if (!done.has(k)) { done.add(k); marks.push({ p, kind: h.kind }); } }
  const all = [...lines.flatMap((l) => [l.p, l.q]), ...marks.map((m) => m.p)], x0 = Math.min(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), move = (p) => [p[0] - x0, p[1] - y0];
  for (const l of lines) { l.p = move(l.p); l.q = move(l.q); } for (const t of [...texts, ...marks]) t.p = move(t.p);
  return { w: Math.max(...all.map((p) => p[0])) - x0, h: Math.max(...all.map((p) => p[1])) - y0, lines, marks, texts };
}
/** The same as a picture of a report page (frame/frame-pdf.js: mm of paper from the lower left corner), as large as fits. */
export function paperSketch(sk, { w, h }) {
  const k = Math.min((w - 30) / Math.max(1, sk.w), (h - 14) / Math.max(1, sk.h)), f = ([x, y]) => [15 + x * k, 8 + y * k], lines = [], texts = [], used = [];
  for (const l of sk.lines) lines.push([...f(l.p), ...f(l.q), l.ratio > 1 ? 0.9 : l.c === 'stringer' || l.c === 'beam' ? 0.5 : 0.3]);
  for (const m of sk.marks) { const [x, y] = f(m.p), up = ['hanger', 'floor-edge'].includes(m.kind) ? 1 : -1; lines.push([x, y, x - 1.6, y + up * 2.6, 0.25], [x, y, x + 1.6, y + up * 2.6, 0.25], [x - 1.6, y + up * 2.6, x + 1.6, y + up * 2.6, 0.25]); }
  // a name goes beside its member, or to the nearest free place over, under or to the right of it
  const WIDE = 1.3, LINE = 2.7, free = (x, y, l) => !used.some(([a, b, m]) => Math.abs(b - y) < LINE - 0.05 && a < x + l && x < a + m);
  for (const t of sk.texts) {
    const s = t.s + (t.r === null ? '' : ' ' + (Number.isFinite(t.r) ? t.r.toFixed(2) : '>99')), l = s.length * WIDE + 1, [x0, y0] = f(t.p).map((v) => v + 1); let at = null;
    for (let n = 0; n < 12 && !at; n++) for (const [i, j] of [[0, n], [0, -n], [n * 3, 0], [n * 3, 1], [n * 3, -1]]) { const x = x0 + i, y = Math.max(1, y0 + j * LINE); if (!at && free(x, y, l)) at = [x, y]; }
    const [x, y] = at || [x0, y0]; used.push([x, y, l]); texts.push([x, y, s]);
  }
  return { height: h, lines, texts };
}
