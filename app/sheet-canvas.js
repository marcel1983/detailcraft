/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-canvas.js — a drawing sheet on a canvas, and the pointer on the sheet. DOM canvas only.
 *
 *   paintSheet(canvas, sheet, hl, picture) paints a display list (pdf.js items, mm, y up), white paper, black ink, and over it hl: one highlight or a list:
 *       { box: { x0, y0, x1, y1 }, dx?, dy? } what is picked, where it would go while dragged · { dots: [[x, y]], marks: [[x, y]] } points that can be
 *       picked, and those that are · { items: [display items], dx?, dy?, color? } a preview, in blue. picture(item) → an image to draw, or null (its outline)
 *   toPaper(canvas, e) → [x, y] paper mm under a pointer event, or null before the first painting
 *   inBox(p, box, pad) → is the point in the box
 */
export const toPaper = (canvas, e) => { const m = canvas._map, r = canvas.getBoundingClientRect(); if (!m) return null; const px = (e.clientX - r.left) * m.dpr, py = (e.clientY - r.top) * m.dpr; return [(px - m.ox) / m.k, (m.oy - py) / m.k]; };
export const inBox = (p, b, pad = 0) => p[0] >= b.x0 - pad && p[0] <= b.x1 + pad && p[1] >= b.y0 - pad && p[1] <= b.y1 + pad;

export function paintSheet(c, list, hl = null, picture = null) {
  if (!list) return;
  const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
  const ctx = c.getContext('2d'), many = (Array.isArray(hl) ? hl : [hl]).filter(Boolean);
  const k = Math.min(c.width / list.w, c.height / list.h);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  const ox = (c.width - list.w * k) / 2, oy = (c.height + list.h * k) / 2;
  c._map = { k, ox, oy, dpr };   // paper mm ↔ canvas pixels, for clicks on the sheet
  ctx.setTransform(k, 0, 0, -k, ox, oy);
  ctx.strokeStyle = '#000'; ctx.fillStyle = '#000'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawItems(ctx, list.items, k, dpr, picture);
  for (const h of many) highlight(ctx, h, k, dpr, picture);
}

function drawItems(ctx, items, k, dpr, picture) {
  for (const it of items) {
    if (it.k === 'path' || it.k === 'circle') {
      ctx.lineWidth = Math.max(it.w ?? 0.25, 0.6 / k * dpr * 0.5);
      ctx.setLineDash(it.dash || []);
      ctx.beginPath();
      if (it.k === 'circle') ctx.arc(it.c[0], it.c[1], it.r, 0, Math.PI * 2);
      else { ctx.moveTo(it.pts[0][0], it.pts[0][1]); for (const p of it.pts.slice(1)) ctx.lineTo(p[0], p[1]); if (it.closed) ctx.closePath(); }
      if (it.fill) ctx.fill(); else ctx.stroke();
    } else if (it.k === 'text') {
      ctx.save();
      ctx.translate(it.x, it.y); ctx.rotate(it.rot || 0); ctx.scale(1, -1);
      ctx.font = (it.bold ? '700 ' : '400 ') + it.h + 'px Helvetica, Arial, sans-serif';   // i18n-ignore (CSS font)
      ctx.textAlign = it.align || 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(it.s, 0, 0);
      ctx.restore();
    } else if (it.k === 'image') {
      const img = picture?.(it);
      if (img) { ctx.save(); ctx.translate(it.x, it.y + it.h); ctx.scale(1, -1); ctx.drawImage(img, 0, 0, it.w, it.h); ctx.restore(); }
      else { ctx.lineWidth = Math.max(0.18, 0.6 / k * dpr * 0.5); ctx.setLineDash([]); ctx.strokeRect(it.x, it.y, it.w, it.h); }   // not here yet, or lost: its outline
    }
  }
  ctx.setLineDash([]);
}

function highlight(ctx, hl, k, dpr, picture) {
  if (hl?.box) {   // the dimension picked: a box round it, where it would go while dragged
    const { box: b, dx = 0, dy = 0 } = hl, m = 1.2;
    ctx.strokeStyle = '#1a73e8'; ctx.fillStyle = 'rgba(26, 115, 232, 0.12)'; ctx.lineWidth = Math.max(0.3, 1.5 / k * dpr);
    ctx.beginPath(); ctx.rect(b.x0 - m + dx, b.y0 - m + dy, b.x1 - b.x0 + 2 * m, b.y1 - b.y0 + 2 * m); ctx.fill(); ctx.stroke();
  }
  if (hl?.dots) {   // adding a dimension: the points it can join, and the one picked
    ctx.fillStyle = 'rgba(26, 115, 232, 0.55)';
    for (const p of hl.dots) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.35, 2.2 / k * dpr), 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#d93025'; ctx.lineWidth = Math.max(0.3, 2 / k * dpr);
    for (const p of hl.marks || []) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1, 6 / k * dpr), 0, Math.PI * 2); ctx.stroke(); }
  }
  if (hl.items) {
    ctx.save();
    ctx.translate(hl.dx || 0, hl.dy || 0);
    ctx.strokeStyle = ctx.fillStyle = hl.color || '#1a73e8';
    drawItems(ctx, hl.items, k, dpr, picture);
    ctx.restore();
  }
}
