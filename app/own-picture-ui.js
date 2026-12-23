/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-picture-ui.js — puts the picture of a joint (own-picture.js) in an <svg>. No words of its own.
 *   drawJoint(svg, pic)      pic: jointPicture(…), or null for an empty one
 *   spotOf(svg, event)       the place of the picture under the pointer, as [x, y] for pic.at
 */
const svgEl = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
const r = (v) => Math.round(v * 10) / 10;
export function drawJoint(svg, pic) {
  svg.replaceChildren(); if (!pic) { svg.setAttribute('viewBox', '0 0 100 75'); return; }
  const [x0, y0, x1, y1] = pic.box; svg.setAttribute('viewBox', [x0, -y1, x1 - x0, y1 - y0].map(r).join(' '));
  const path = (l, cls) => { if (l.length) svg.append(svgEl('path', { class: cls, d: l.map(([a, b]) => 'M' + r(a[0]) + ' ' + r(-a[1]) + 'L' + r(b[0]) + ' ' + r(-b[1])).join('') })); };
  for (const g of pic.glow) svg.append(svgEl('polygon', { class: 'dc-own-glow', points: g.map((p) => r(p[0]) + ',' + r(-p[1])).join(' ') }));
  path(pic.lines, 'dc-own-line'); path(pic.breaks, 'dc-own-break'); path(pic.marks, 'dc-own-mark');
}
export function spotOf(svg, e) {
  const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, -p.y];
}
