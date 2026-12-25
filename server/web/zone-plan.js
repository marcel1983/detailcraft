/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zone-plan.js — the small plan of a project with its zones (server/web/zones.js): grid lines, the pieces as thin lines, the zones with their names, and those pieces that lie across a border as dots. Drawn as SVG.
 *
 *   zonePlan(data, zones, { corners, onCorner }) → svg      data: GET p/<project>/zones. corners: those of the zone that is being made; onCorner([x, y, name]) when a crossing is chosen, by mouse or key
 */
import { t } from './parts.js';

const NS = 'http://www.w3.org/2000/svg', svg = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) if (v !== null && v !== undefined) e.setAttribute(k, v); e.append(...kids.filter(Boolean)); return e; };
const HUES = [262, 150, 30, 200, 330, 95, 0, 230];

export function zonePlan(data, zones, { corners = null, onCorner = null } = {}) {
  const P = [...data.points, ...zones.flatMap((z) => z.pts), ...(corners || [])]; if (P.length < 2) for (const s of data.all.slice(0, 2000)) P.push([s[0], s[1]], [s[2], s[3]]); if (P.length < 2) P.push([0, 0], [10000, 10000]);
  const lo = [0, 1].map((k) => P.reduce((m, p) => Math.min(m, p[k]), Infinity)), hi = [0, 1].map((k) => P.reduce((m, p) => Math.max(m, p[k]), -Infinity)), W = Math.max(hi[0] - lo[0], hi[1] - lo[1], 1000), k = 640 / W, pad = 34, w = (hi[0] - lo[0]) * k + 2 * pad, h = (hi[1] - lo[1]) * k + 2 * pad;
  const X = (v) => +((v - lo[0]) * k + pad).toFixed(1), Y = (v) => +(h - pad - (v - lo[1]) * k).toFixed(1), at = (p) => X(p[0]) + ',' + Y(p[1]), out = svg('svg', { viewBox: `0 0 ${w.toFixed(0)} ${h.toFixed(0)}`, class: 'zone-plan', role: onCorner ? 'group' : 'img', 'aria-label': t('central.zones.plan'), style: `max-width: ${Math.round(w * 1.3)}px` });
  out.append(svg('g', { class: 'steel' }, svg('path', { d: data.all.map((s) => (Math.abs(s[0] - s[2]) + Math.abs(s[1] - s[3]) < 1 ? `M${X(s[0]) - 1.5},${Y(s[1])}h3` : `M${X(s[0])},${Y(s[1])}L${X(s[2])},${Y(s[3])}`)).join('') })));
  const seen = new Set(), name = (p, dx, dy, say) => { const x = +(X(p[0]) + dx).toFixed(1), y = +(Y(p[1]) + dy).toFixed(1), key = Math.round(x / 9) + ' ' + Math.round(y / 9); if (seen.has(key)) return null; seen.add(key); return svg('text', { x, y: y + 4, 'text-anchor': 'middle' }, say); };
  out.append(svg('g', { class: 'lines' }, ...data.lines.flatMap((l) => {
    if (l.a) { const L = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) || 1, u = [(l.b[0] - l.a[0]) / L, (l.b[1] - l.a[1]) / L]; return [svg('line', { x1: X(l.a[0]) - u[0] * 10, y1: Y(l.a[1]) + u[1] * 10, x2: X(l.b[0]), y2: Y(l.b[1]) }), name(l.a, -u[0] * 20, u[1] * 20, l.say)]; }
    const n = 48, pts = Array.from({ length: n + 1 }, (_, i) => { const a = l.a0 + (l.a1 - l.a0) * i / n; return [l.c[0] + l.r * Math.cos(a), l.c[1] + l.r * Math.sin(a)]; }); return [svg('polyline', { points: pts.map(at).join(' '), fill: 'none' }), name(pts[n], 6, -6, l.say)];
  })));
  zones.forEach((z, i) => { const c = [0, 1].map((q) => z.pts.reduce((s, p) => s + p[q], 0) / z.pts.length); out.append(svg('g', { class: 'zone', style: `--hue: ${HUES[i % HUES.length]}` }, svg('polygon', { points: z.pts.map(at).join(' ') }), svg('text', { x: X(c[0]), y: Y(c[1]) + 5 + (i % 3) * 15 - 15 * Math.min(1, zones.length - 1), 'text-anchor': 'middle' }, z.name))); });
  if (!corners) out.append(svg('g', { class: 'across' }, ...data.across.map((p) => svg('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3 }))));
  else {
    const has = (p) => corners.findIndex((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 10);
    if (corners.length) { const n = corners.length, m = [0, 1].map((q) => corners.reduce((s, p) => s + p[q], 0) / n), l = [...corners].sort((a, b) => Math.atan2(a[1] - m[1], a[0] - m[0]) - Math.atan2(b[1] - m[1], b[0] - m[0])); out.append(svg('g', { class: 'now' }, svg('polygon', { points: l.map(at).join(' ') }), ...corners.filter((c) => !data.points.some((p) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 10)).map((c) => svg('circle', { cx: X(c[0]), cy: Y(c[1]), r: 4 })))); }
    const go = (p) => onCorner?.(p); out.append(svg('g', { class: 'points' }, ...data.points.slice(0, 1500).map((p) => { const on = has(p) >= 0, c = svg('circle', { cx: X(p[0]), cy: Y(p[1]), r: on ? 6 : 4.5, tabindex: 0, role: 'button', 'aria-pressed': String(on), 'data-at': p[2], 'aria-label': p[2] }, svg('title', {}, p[2])); c.addEventListener('click', () => go(p)); c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(p); } }); return c; })));
  }
  return out;
}
