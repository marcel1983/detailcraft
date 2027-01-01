/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (rc.sheet.*) */
/**
 * beam-sheet.js — the sheet of a concrete beam with its names, laps and figures clear of the bars and of one another (sheets.js `clear`, rc.settings.sheet 3). No DOM. sheets.js draws the two views, each
 * by itself and at a scale it is told; here is where they go, at the largest scale at which both stand on the sheet, and what is written over the elevation.
 *
 *   beamSheet(o, { notes, draw }) → what draw gave, moved into its place      draw({ scale, section }) → { K, cut, ... }: K.items before `cut` are the elevation, after it the section, wherever they stand
 *   overBeam(K, o, { el, res, markOf, ex, ey, X0, U, sE, V, Y0 }) → y         the marks of the bars and the laps in rows over the beam, each with a line to its bar; y: over the highest row
 *   wrapped(texts, max, h, textWidth, bold) → [line]                         texts broken into lines no wider than `max` mm
 *   noteLines(texts, o) → { lines, h, step, top }                            the notes of a sheet, left of its title block and clear of it; top: over the first line
 *   boxOf(items, textWidth) → [x0, y0, x1, y1]      moved(items, dx, dy)      what is drawn, and the same somewhere else
 */
export const SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500];
const ROW = 3.5, FIRST = 2.4, AIR = 0.7, ROWS = 40;

export function wrapped(texts, max, h, textWidth, bold = true) {
  const out = [];
  for (const s of texts) {
    let line = '';
    for (const word of String(s).split(' ')) { const next = line ? line + ' ' + word : word; if (line && textWidth(next, h, bold) > max) { out.push(line); line = word; } else line = next; }
    if (line) out.push(line);
  }
  return out;
}
/** Letters a little smaller, down to 1.6 mm, before the notes stand higher than the title block and a little more. */
export function noteLines(texts, o) {
  const max = o.paper.w - 190 - 10 - 30 - 5; let h = 2.3, lines;
  for (; ; h -= 0.1) { lines = wrapped(texts, max, h, o.textWidth, false); if (h < 1.65 || lines.length * h * 1.55 <= 40) break; }
  return { lines, h, step: h * 1.55, top: Math.max(13 + (lines.length - 1) * h * 1.55 + h, 0) };
}

/** What a set of items covers: [x0, y0, x1, y1]. */
export function boxOf(items, textWidth) {
  const b = [Infinity, Infinity, -Infinity, -Infinity], put = (x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); };
  for (const i of items) {
    if (i.k === 'path') for (const [x, y] of i.pts) put(x, y);
    else if (i.k === 'circle') { put(i.c[0] - i.r, i.c[1] - i.r); put(i.c[0] + i.r, i.c[1] + i.r); }
    else { const w = textWidth(i.s, i.h, i.bold), u = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; for (const [p, q] of [[u, 0], [u + w, i.h * 0.75]]) put(i.x + p * Math.cos(i.rot) - q * Math.sin(i.rot), i.y + p * Math.sin(i.rot) + q * Math.cos(i.rot)); }
  }
  return b;
}
export const moved = (items, dx, dy) => { for (const i of items) { if (i.k === 'path') i.pts = i.pts.map(([x, y]) => [x + dx, y + dy]); else if (i.k === 'circle') i.c = [i.c[0] + dx, i.c[1] + dy]; else { i.x += dx; i.y += dy; } } };

export function beamSheet(o, { notes, draw }) {
  const S = o.paper, foot = Math.max(52, noteLines(notes, o).top + 5), W = S.w - 32, H = S.h - 34 - foot, GAP = 14;   // between the title block, or the notes where they stand higher, and the name of the sheet
  const place = (scale, section) => {
    const r = draw({ scale, section }), a = r.K.items.slice(0, r.cut), b = r.K.items.slice(r.cut), A = boxOf(a, o.textWidth), B = boxOf(b, o.textWidth), size = (q) => [q[2] - q[0], q[3] - q[1]], [aw, ah] = size(A), [bw, bh] = size(B);
    const beside = aw + GAP + bw <= W && Math.max(ah, bh) <= H, below = Math.max(aw, bw) <= W && ah + 8 + bh <= H;
    return { r, a, b, A, B, aw, ah, bw, bh, beside, below, fits: beside || below };
  };
  const best = SCALES.findIndex((n) => o.size[0] / n <= W && o.size[1] / n <= H), small = SCALES.findIndex((n) => Math.max(...o.section) / n <= 80 * (S.k || 1)), sec = small < 0 && o.least ? SCALES.length - 1 : Math.max(0, small); let q = null;
  for (let i = Math.max(0, best); i < SCALES.length && !q?.fits; i++) for (let j = sec; j < SCALES.length && j <= sec + 3 && !q?.fits; j++) q = place(SCALES[i], SCALES[j]);
  const x0 = 16 + (W - (q.beside ? q.aw + GAP + q.bw : q.aw)) / 2, mid = foot + H / 2;
  if (q.beside) { moved(q.a, x0 - q.A[0], mid - (q.A[1] + q.A[3]) / 2); moved(q.b, x0 + q.aw + GAP - q.B[0], mid - (q.B[1] + q.B[3]) / 2); }
  else { const air = Math.max(8, Math.min(24, (H - q.ah - q.bh) / 3)), top = mid + (q.ah + air + q.bh) / 2; moved(q.a, x0 - q.A[0], top - q.A[3]); moved(q.b, S.w / 2 - (q.B[0] + q.B[2]) / 2, top - q.ah - air - q.B[3]); }
  return Object.assign(q.r, { fits: q.fits });
}

/** The straight piece of a bar that runs along the beam, in the sheet: [x0, x1, y]. */
const level = (pts) => pts.slice(1).map((p, i) => [Math.min(p[0], pts[i][0]), Math.max(p[0], pts[i][0]), (p[1] + pts[i][1]) / 2]).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
export function overBeam(K, o, { el, res, markOf, ex, ey, X0, U, sE, V, Y0 }) {
  const { P, T, C } = K, top = Y0 + V * sE, texts = [], lines = [], info = res.info || {}, st = info.stations || [], x = (v) => X0 + v * sE, clear = (st.length ? st.slice(1).map((b, i) => [(b + st[i]) / 2, b - st[i]]) : []).map(([m, gap]) => [x(m), gap * sE]);
  const faces = (info.joints || []).flatMap((j) => [x(j.t0), x(j.t1)]), laps = res.laps.filter((l) => !l.above).map((l) => ({ ...l, a: x(l.at - l.provided / 2) - 0.6, b: x(l.at + l.provided / 2) + 0.6 }));
  const hit = (b, [p, y0, y1], air) => p > b[0] - air && p < b[2] + air && y0 < b[3] + air && y1 > b[1] - air;
  /** The lowest row where the text (its lines, one over the other) and its line are free, nearest to `want`. at: [[x, y of the bar, …]]. */
  const put = (all, h, want, at, ways = [0, 1, -1]) => {
    const w = Math.max(...all.map((s) => o.textWidth(s, h))), high = (all.length - 1) * 2.8 + h * 0.75, write = (x0, y, right) => all.forEach((s, i) => T(s, right ? x0 + w : x0, y + (all.length - 1 - i) * 2.8, h, right ? { align: 'right' } : {}));
    for (let row = 0; row < ROWS; row++) {
      const y = top + FIRST + row * ROW; let best = null;
      for (const [p, ...to] of at) for (const way of ways) {
        const x0 = way === 0 ? p - w / 2 : way > 0 ? p + 0.8 : p - 0.8 - w, b = [x0, y, x0 + w, y + high], line = [p, Math.min(...to), way ? b[3] : y - 0.5], far = Math.abs(p - want) + (way ? 0.4 : 0);
        if (best && far >= best.far) continue;
        if (b[0] < X0 - 8 || b[2] > X0 + U * sE + 8 || texts.some((q) => b[0] < q[2] + 1.6 && q[0] < b[2] + 1.6 && b[1] < q[3] + AIR && q[1] < b[3] + AIR) || lines.some((q) => hit(b, q, AIR)) || texts.some((q) => hit(q, line, AIR)) || lines.some((q) => Math.abs(q[0] - p) < 1)) continue;
        best = { far, x0, y, b, line, p, to, way };
      }
      if (!best) continue;
      texts.push(best.b); lines.push(best.line); P([[best.p, best.line[1]], [best.p, best.line[2]]], { w: 0.13 }); for (const v of best.to) C([best.p, v], 0.45, { fill: true, w: 0.13 }); write(best.x0, best.y, best.way < 0); return;
    }
    const y = Math.max(top, ...texts.map((q) => q[3])) + ROW; const x0 = Math.max(X0, want - w / 2); write(x0, y); texts.push([x0, y, x0 + w, y + high]);   // no place with a line: over all the others, never on one of them
  };
  const yOf = (role) => { const q = info[role]; return role === 'skin' ? Y0 + (el.h + q.zs.at(-1)) * sE : Y0 + (el.h + q.z) * sE; };
  const places = []; for (const l of laps) { const f = places.find((q) => Math.abs(x(q[0].at) - x(l.at)) < 1); if (f) f.push(l); else places.push([l]); }   // laps of several faces at one place: one line that passes them all, their lengths one over the other
  for (const l of places) { const say = [...new Set(l.map((q) => o.w('rc.sheet.lap', { len: String(Math.round(q.provided)), bar: o.barLabel(q.bar) })))]; put(say, 2, x(l[0].at), [0, -0.12, 0.12, -0.24, 0.24, -0.36, 0.36].map((f) => [x(l[0].at + f * Math.min(...l.map((q) => q.provided))), ...l.map((q) => yOf(q.role))]), [1, -1]); }
  const ties = [];
  for (const g of res.groups) {
    const mark = markOf.get(g); if (!mark) continue; const s = g.count + ' ' + o.barLabel(g.bar) + ' ' + mark, seen = new Set();
    if (g.role === 'stir') { ties.push({ g, s }); continue; }
    const at = [], runs = g.polys.map((q) => level(q.map((p) => [ex(p), ey(p)]))).filter((q) => { const k = q.map((v) => v.toFixed(2)).join(); if (seen.has(k)) return false; seen.add(k); return true; });
    for (const [a, b, y] of runs) for (let i = 1; i < 60; i++) {
      let p = a + (b - a) * i / 60; const near = clear.reduce((m, c) => (Math.abs(c[0] - p) < Math.abs(m[0] - p) ? c : m), [Infinity, 0]); if (near[1] > 1.5 && Math.abs(near[0] - p) < near[1] / 2) p = near[0];   // between two stirrups, not on one
      if (faces.some((f) => Math.abs(f - p) < 0.8) || laps.some((l) => l.role === g.role && p > l.a && p < l.b)) continue; at.push([p, y]);
    }
    const [a, b, y] = runs[Math.floor(runs.length / 2)]; put([s], 2.2, (a + b) / 2, at.length ? at : [[(a + b) / 2, y]]);
  }
  for (const { g, s } of ties) { const xs = g.polys.map((q) => ex(q[0])).sort((a, b) => a - b), step = Math.max(1, Math.floor(xs.length / 80)); put([s], 2.2, xs[Math.floor(xs.length / 2)], xs.filter((v, i) => i % step === 0).map((v) => [v, Y0 + V * sE / 2])); }
  return Math.max(top + FIRST, ...texts.map((q) => q[3]));
}
