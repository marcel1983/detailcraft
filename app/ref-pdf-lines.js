/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-pdf-lines.js — the lines drawn on a page of a PDF, from the page's list of drawing steps (what pdf.js getOperatorList gives), so that the snaps can use them. No DOM.
 * The page itself is shown as it is painted (ref-pdf.js); these lines are only for snapping, for its size and for comparing two revisions.
 *
 *   pdfLines({ fnArray, argsArray }, OPS, base, { max, layerOf, tall }) → { n, xy, lay, flag, pts, ptLay, ptKind, more, heavy }     more: there were more than `max`; then n = 0
 *     heavy: painting it would hold the page for long (HEAVY); tall: how tall the paper is (mm), without it heavy is not looked at
 *     base: the page's own matrix to the drawing (mm of paper, y up); layerOf(id of an optional content group) → index
 */
import { CURVE } from './ref-flat.js';

const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
/**
 * A path is painted in one go, and nothing can stop it once begun. What it takes grows with its pieces times how many of them a row of the paper meets on average: 10,000 lines
 * right across the paper in one path are 2 s, 50,000 are 40 s, while 400,000 short steps of a contour are 1 s. Measured in a browser that paints without a graphics card.
 */
export const HEAVY = Object.freeze({ cost: 1e8, row: 600, pieces: 3e6 });
export function pdfLines({ fnArray, argsArray }, OPS, base, { max = 1000000, layerOf = () => 0, tall = 0 } = {}) {
  const xy = [], lay = [], flag = [], pts = [], ptLay = []; let M = base, L = 0, more = false;
  const stack = [], marks = [], strokes = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]), fills = new Set([OPS.fill, OPS.eoFill]);
  const at = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const seg = (a, b, c) => { if (a[0] === b[0] && a[1] === b[1]) return; if (!Number.isFinite(a[0] + a[1] + b[0] + b[1])) return; if (lay.length >= max) { more = true; return; } xy.push(a[0], a[1], b[0], b[1]); lay.push(L); flag.push(c); };
  let cost = 0, heavy = false, count = 0, rows = 0; const on = (y) => Math.min(tall, Math.max(0, y));
  const piece = (a, b) => { count++; if (tall > 0) { const h = Math.abs(on(a[1]) - on(b[1])); if (h > 0) rows += h / tall; } };
  for (let i = 0; i < fnArray.length; i++) {
    const f = fnArray[i], a = argsArray[i];
    if (f === OPS.save) stack.push(M);
    else if (f === OPS.restore) { if (stack.length) M = stack.pop(); }
    else if (f === OPS.transform) M = mul(M, a);
    else if (f === OPS.paintFormXObjectBegin) { stack.push(M); if (a?.[0]) M = mul(M, a[0]); }
    else if (f === OPS.paintFormXObjectEnd) { if (stack.length) M = stack.pop(); }
    else if (f === OPS.beginMarkedContentProps) { marks.push(L); const p = a?.[1]; if (a?.[0] === 'OC' && p) L = layerOf(p.id ?? (Array.isArray(p.ids) ? p.ids[0] : undefined)); }
    else if (f === OPS.beginMarkedContent) marks.push(L);
    else if (f === OPS.endMarkedContent) { if (marks.length) L = marks.pop(); }
    else if (f === OPS.constructPath && a?.[1]?.[0]) {
      const d = a[1][0], how = a[0];
      if (!d.length) continue;
      const keep = strokes.has(how) || (fills.has(how) && d.length <= 16); count = rows = 0;   // a filled shape of a few corners is a thick line; anything more is a letter or an area
      let k = 0, p = null, s = null;
      const draw = (a, b, c) => { piece(a, b); if (keep && !more) seg(a, b, c); };
      while (k < d.length) {
        const o = d[k++];
        if (o === 0) { p = s = at(d[k], d[k + 1]); k += 2; }
        else if (o === 1) { const q = at(d[k], d[k + 1]); k += 2; if (p) draw(p, q, 0); p = q; }
        else if (o === 2 || o === 3) {
          const c = []; for (let j = 0; j < (o === 2 ? 3 : 2); j++) { c.push(at(d[k], d[k + 1])); k += 2; }
          if (p) { const [a0, a1, a2, a3] = o === 2 ? [p, ...c] : [p, [p[0] + (c[0][0] - p[0]) * 2 / 3, p[1] + (c[0][1] - p[1]) * 2 / 3], [c[1][0] + (c[0][0] - c[1][0]) * 2 / 3, c[1][1] + (c[0][1] - c[1][1]) * 2 / 3], c[1]]; let q = p;
            for (let j = 1; j <= 8; j++) { const t = j / 8, u = 1 - t, w = [0, 1].map((n) => u * u * u * a0[n] + 3 * u * u * t * a1[n] + 3 * u * t * t * a2[n] + t * t * t * a3[n]); draw(q, w, CURVE); q = w; } }
          p = c.at(-1);
        } else if (o === 4) { if (p && s) draw(p, s, 0); p = s; }
        else break;
      }
      if (rows > HEAVY.row || count > HEAVY.pieces) cost += count * Math.max(rows, 1);
      if (count > HEAVY.pieces || cost > HEAVY.cost) heavy = true;
    }
  }
  if (more) xy.length = lay.length = flag.length = pts.length = ptLay.length = 0;
  return { n: lay.length, xy: Float64Array.from(xy), lay: Uint16Array.from(lay), flag: Uint8Array.from(flag), pts: Float64Array.from(pts), ptLay: Uint16Array.from(ptLay), ptKind: new Uint8Array(ptLay.length), more, heavy };
}
