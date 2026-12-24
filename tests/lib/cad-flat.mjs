/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-flat.mjs — a check of the CAD files for an office (test-detailcraft-cad.mjs): what a layout of a drawing shows on its paper, against the sheet it was made from.
 *
 *   flatLayout(drawing, i, u) → { lines, circles, words, dims } in mm of paper: paper space i with its viewports looked through, its blocks and dimensions opened. drawing: what readDwg or readDxfModel gives. u: drawing units in a mm
 *   flatSheet(sheet, scaleOf) → the same of a sheet (its display list). A hole in a view at 1:n (scaleOf(view)) is expected at its real size
 *       A dimension line with several spaces (cad-dim.js) is expected as one line for each
 *   diff(a, b, tol, width) → a text of the sheet may be several in the file, one after the other on its line, when width(s, h, bold) is given (a title block's attributes, cad-title.js).
 *       { missing: [what a has and b has not], extra, n }
 */
const CAP = 0.718, up = (s) => String(s ?? '').toUpperCase();
const mul = (m, k) => [m[0] * k[0] + m[2] * k[1], m[1] * k[0] + m[3] * k[1], m[0] * k[2] + m[2] * k[3], m[1] * k[2] + m[3] * k[3], m[0] * k[4] + m[2] * k[5] + m[4], m[1] * k[4] + m[3] * k[5] + m[5]];
const put = (m, p) => [m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]];
const arc = (a, b, bulge, n = 12) => { const t = 4 * Math.atan(bulge), L = Math.hypot(b.x - a.x, b.y - a.y), r = L / 2 / Math.sin(t / 2), h = r * Math.cos(t / 2), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, cx = (a.x + b.x) / 2 - uy * h, cy = (a.y + b.y) / 2 + ux * h, s = Math.atan2(a.y - cy, a.x - cx); return Array.from({ length: n + 1 }, (_, i) => ({ x: cx + Math.abs(r) * Math.cos(s + t * i / n), y: cy + Math.abs(r) * Math.sin(s + t * i / n) })); };

export function flatten(D, list, m, out, blocks = new Map(D.blocks.map((b) => [up(b.name), b])), dimsToo = true) {
  const size = Math.hypot(m[0], m[1]), turn = Math.atan2(m[1], m[0]);
  const word = (e, layer) => { const c = e.hAlign ? e.align : e.insert; out.words.push({ s: String(e.value), p: put(m, c), h: e.height * size, a: (e.rotation || 0) + turn, how: e.hAlign | 0, layer }); };
  for (const e of list) switch (e.type) {
    case 'LINE': out.lines.push([put(m, e.start), put(m, e.end), e.layer]); break;
    case 'LWPOLYLINE': { const v = e.vertices, n = e.closed || (e.flags & 1) || (e.flags & 512) ? v.length : v.length - 1; if (v.some((q) => q.bulge)) { const pts = v.flatMap((q, i) => (i < n && q.bulge ? arc(q, v[(i + 1) % v.length], q.bulge) : [q])); out.slots.push({ p: put(m, { x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + q.y, 0) / pts.length }), pts: pts.map((q) => put(m, q)) }); break; } for (let i = 0; i < n; i++) out.lines.push([put(m, v[i]), put(m, v[(i + 1) % v.length]), e.layer]); break; }
    case 'CIRCLE': out.circles.push({ p: put(m, e.center), r: e.radius * size }); break;
    case 'TEXT': case 'ATTRIB': word(e, e.layer); break;
    case 'INSERT': { const b = blocks.get(up(e.block)), c = Math.cos(e.rotation || 0), s = Math.sin(e.rotation || 0), k = e.scale || { x: 1, y: 1 }; if (!b) throw new Error('no block ' + e.block); out.inserts.push({ name: e.block, p: put(m, e.insert), layer: e.layer }); flatten(D, b.entities, mul(m, [c * k.x, s * k.x, -s * k.y, c * k.y, e.insert.x, e.insert.y]), out, blocks); for (const a of e.attribs || []) word(a, a.layer || e.layer); break; }
    case 'DIMENSION': case 'DIMENSION_LINEAR': { const b = blocks.get(up(e.block)); if (!b) throw new Error('no block of a dimension ' + e.block); out.dims.push({ ...e, size }); if (dimsToo) flatten(D, b.entities, m, out, blocks); break; }
    case 'HATCH': out.fills++; break;
    case 'ATTDEF': break;   // the insert's own words are its ATTRIBs
    default: out.other.add(e.type);
  }
  return out;
}
const empty = () => ({ lines: [], circles: [], words: [], dims: [], slots: [], inserts: [], fills: 0, other: new Set() });
/** The paper spaces of a drawing in the order of their tabs. */
export function papersOf(D) {
  const l = D.layouts.filter((q) => !/^model$/i.test(q.name)).sort((a, b) => a.tabOrder - b.tabOrder), key = (h) => up(h).replace(/^0+/, '');
  return l.map((q) => ({ layout: q, block: D.blocks.find((b) => b.record !== undefined && key(b.record) === key(q.block)) || D.blocks.find((b) => b.handle !== undefined && key(b.handle) === key(q.block)) }));
}
export function flatLayout(D, i, u = 1) {
  const { block } = papersOf(D)[i], out = empty(), blocks = new Map(D.blocks.map((b) => [up(b.name), b])), model = D.blocks.find((b) => /^\*model_space$/i.test(b.name)), k = 1 / u;
  flatten(D, block.entities.filter((e) => e.type !== 'VIEWPORT'), [k, 0, 0, k, 0, 0], out, blocks);
  const ports = block.entities.filter((e) => e.type === 'VIEWPORT').slice(1);
  for (const v of ports) {
    const s = v.height / v.viewHeight, c = v.viewCenter, got = flatten(D, model.entities, [k * s, 0, 0, k * s, k * (v.center.x - c.x * s), k * (v.center.y - c.y * s)], empty(), blocks);
    const x0 = k * (v.center.x - v.width / 2), x1 = k * (v.center.x + v.width / 2), y0 = k * (v.center.y - v.height / 2), y1 = k * (v.center.y + v.height / 2), on = ([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    out.lines.push(...got.lines.filter(([a, b]) => on(a) && on(b))); for (const q of ['circles', 'words', 'slots', 'inserts']) out[q].push(...got[q].filter((e) => on(e.p)));
    out.dims.push(...got.dims.filter((d) => on([k * (v.center.x + (d.defPoint.x - c.x) * s), k * (v.center.y + (d.defPoint.y - c.y) * s)])).map((d) => ({ ...d, n: 1 / s })));
    for (const t of got.other) out.other.add(t);
  }
  return { ...out, ports };
}
export function flatSheet(sheet, scaleOf = () => 0) {
  const out = empty();
  for (const it of sheet.items) {
    if (it.cloud || it.k === 'image') continue;
    const n = it.vw ? scaleOf(it.vw) : 0, real = it.hole && n && !it.dash?.length && !it.fill;
    if (it.k === 'text') { if (String(it.s).trim()) out.words.push({ s: it.s, bold: it.bold, p: [it.x, it.y], h: it.h * CAP, a: it.rot || 0, how: it.align === 'center' ? 1 : it.align === 'right' ? 2 : 0 }); }
    else if (it.k === 'circle') out.circles.push({ p: it.c, r: real ? it.hole.d / 2 / n : it.r });
    else if (real) out.slots.push({ p: it.pts.reduce((a, p) => [a[0] + p[0] / it.pts.length, a[1] + p[1] / it.pts.length], [0, 0]), pts: it.pts });
    else if (Array.isArray(it.cdRec)) { const go = [0, 1].map((i) => it.pts[0][i] - it.cdRec[0].ends[0][i]); for (const r of it.cdRec) out.lines.push(r.ends.map((p) => [p[0] + go[0], p[1] + go[1]])); }
    else { const c = it.closed ? it.pts.length : it.pts.length - 1; for (let i = 0; i < c; i++) out.lines.push([it.pts[i], it.pts[(i + 1) % it.pts.length]]); }
  }
  return out;
}
function pair(a, b, at, same, cell) {   // each of a with one of b at the same place
  const key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell), grid = new Map(), missing = [], used = new Set();
  b.forEach((q, i) => { const [x, y] = at(q), k = key(x, y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  for (const q of a) { const [x, y] = at(q), c = [Math.floor(x / cell), Math.floor(y / cell)]; let hit = -1; for (let i = -1; i < 2 && hit < 0; i++) for (let j = -1; j < 2 && hit < 0; j++) hit = (grid.get((c[0] + i) + ',' + (c[1] + j)) || []).find((k) => !used.has(k) && same(q, b[k])) ?? -1; if (hit < 0) missing.push(q); else used.add(hit); }
  return { missing, extra: b.filter((q, i) => !used.has(i) && !a.some((p) => same(p, q))) };   // one drawn twice is no fault: the tick that two dimensions of a row share is in each one's block
}
/** The texts of the sheet that are several in the file: each piece where its letters are in the whole. */
function joined(q, width) {
  const bare = (s) => String(s).replace(/\s+/g, ''), gone = new Set();
  q.missing = q.missing.filter((w) => {
    const c = Math.cos(w.a), n = Math.sin(w.a), size = w.h / CAP, all = width(w.s, size, w.bold), x0 = w.how === 1 ? -all / 2 : w.how === 2 ? -all : 0, on = q.extra.filter((e) => !gone.has(e) && Math.abs(e.h - w.h) < 0.002).map((e) => ({ e, x: (e.p[0] - w.p[0]) * c + (e.p[1] - w.p[1]) * n - x0, y: (e.p[1] - w.p[1]) * c - (e.p[0] - w.p[0]) * n })).filter((r) => Math.abs(r.y) < 0.01 && r.x > -0.1 && r.x < all + 0.1).sort((r, t) => r.x - t.x);
    if (bare(on.map((r) => r.e.s).join('')) !== bare(w.s)) return true;
    let i = 0; for (const r of on) { i = w.s.indexOf(r.e.s, i); if (i < 0 || Math.abs(width(w.s.slice(0, i), size, w.bold) - r.x) > 0.02) return true; i += r.e.s.length; }
    for (const r of on) gone.add(r.e); return false;
  });
  q.extra = q.extra.filter((e) => !gone.has(e));
}
export function diff(a, b, tol = 0.002, width = null) {
  const eq = (p, q) => Math.abs(p[0] - q[0]) <= tol && Math.abs(p[1] - q[1]) <= tol, turn = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x)));
  const r = {
    lines: pair(a.lines, b.lines, (l) => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], (p, q) => (eq(p[0], q[0]) && eq(p[1], q[1])) || (eq(p[0], q[1]) && eq(p[1], q[0])), 0.5),
    circles: pair(a.circles, b.circles, (c) => c.p, (p, q) => eq(p.p, q.p) && Math.abs(p.r - q.r) <= tol, 0.5),
    words: pair(a.words, b.words, (c) => c.p, (p, q) => eq(p.p, q.p) && p.s === q.s && Math.abs(p.h - q.h) <= tol && p.how === q.how && turn(p.a - q.a) < 1e-3, 0.5),
    slots: pair(a.slots, b.slots, (c) => c.p, (p, q) => Math.hypot(p.p[0] - q.p[0], p.p[1] - q.p[1]) <= tol, 0.5),
  };
  if (width) joined(r.words, width);
  return { r, bad: Object.values(r).reduce((s, q) => s + q.missing.length + q.extra.length, 0), n: a.lines.length + a.circles.length + a.words.length + a.slots.length };
}
