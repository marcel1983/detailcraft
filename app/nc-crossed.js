/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-crossed.js — does the outline of a piece in an NC file cross itself or run backwards? No DOM.
 * On a short piece the cuts of its two ends may meet before they reach the far side: one line then passes over the other, and a machine would cut a piece that cannot be.
 *
 *   crossedOutline(text, backwards) → bool        the outer contours (AK) of an NC1 file; one with an arc is judged by its straight edges only. backwards: one that
 *       runs clockwise counts too, as when the two ends of a member have changed places. Not for a plate: it is written the way it was drawn
 */
const EPS = 0.02, MOST = 600;   // mm: the file has two decimals; edges looked at in one contour

function contours(text) {
  const out = []; let on = null;
  for (const l of text.split(/\r?\n/)) {
    if (/^[A-Z]{2}\b/.test(l)) { on = l.startsWith('AK') ? [] : null; if (on) out.push(on); continue; }
    if (!on) continue;
    const m = l.match(/^\s+([ovuh])?\s*(-?[\d.]+)\S*\s+(-?[\d.]+)\S*\s*(-?[\d.]+)?/); if (m) on.push([Number(m[2]), Number(m[3]), Number(m[4] || 0)]);
  }
  return out;
}
const side = (a, b, c) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l < EPS ? 0 : ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l; };   // how far c is off the line a–b
const over = (a, b, c, d) => { const [p, q, r, s] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)], split = (x, y) => (x > EPS && y < -EPS) || (x < -EPS && y > EPS); return split(p, q) && split(r, s); };

export function crossedOutline(text, backwards = true) {
  return contours(text).some((pts) => {
    const n = pts.length - 1; if (n < 3 || n > MOST) return false;
    if (backwards && !pts.some((p) => p[2])) { let a = 0; for (let i = 0; i < n; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]; if (a <= 0) return true; }
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!pts[i][2] && !pts[j][2] && over(pts[i], pts[i + 1], pts[j], pts[j + 1])) return true;
    return false;
  });
}
