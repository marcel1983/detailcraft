/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-open-ui.js — the window that shows a drawing before it is laid under the model: a picture of it, its page or layout, its unit or scale and the size it would have, where it goes,
 * whether the file is kept in the model, and what of it will not be shown. Nothing is assumed: a drawing that does not say its unit, and every PDF, waits until it is chosen.
 *
 *   openRefDialog(ctx, bytes, name, { was }) → Promise<{ rec, after, flat } | null>     rec: a record for ref-state.js without its id; flat: the drawing as read; after: 'scale' | 'plane' | '' what to click next
 *     ctx: { ST, root, restoreFocus, load(bytes, { sheet, page }) → flat, words(e) }     was: the record of the background this is a newer revision of
 *   noteText(n) → the sentence of a note
 */
import { el } from './ui-util.js';
import { t as tr, has } from './i18n.js';
import { UNIT_MM } from './ref-flat.js';
import { DWG_YEARS } from './ref-read.js';
import { refMark, packFile, planeOfLevel, planeOfGrid, lieOn, MAX_KEPT, MAX_KEPT_ALL } from './ref-rec.js';
import { keptSize } from './ref-state.js';
import { readNum } from './numtext.js';

let serial = 0;
const UNITS = [['mm', 1], ['cm', 10], ['m', 1000], ['in', 25.4], ['ft', 304.8]];
export const noteText = (n) => { const k = 'bg.note.' + n.key; return has(k) ? tr(k, { n: n.n, what: n.what }) : n.what; };
/** The drawing in a small canvas: every line, thin; the page itself for a PDF. */
export function drawPreview(c, flat, picture, off = () => false) {
  const g = c.getContext('2d'), cs = getComputedStyle(c), ink = cs.color, W = c.width, H = c.height; g.clearRect(0, 0, W, H);
  if (picture) { const k = Math.min(W / picture.width, H / picture.height); g.drawImage(picture, (W - picture.width * k) / 2, (H - picture.height * k) / 2, picture.width * k, picture.height * k); return; }
  let B = flat.main || flat.box; if (!B) return; { const m = 0.4 * Math.max(B[2] - B[0], B[3] - B[1]), near = flat.texts.filter((t) => t.x > B[0] - m && t.x < B[2] + m && t.y > B[1] - m && t.y < B[3] + m); B = near.reduce((b, t) => [Math.min(b[0], t.x), Math.min(b[1], t.y), Math.max(b[2], t.x), Math.max(b[3], t.y + Math.hypot(t.vx, t.vy) * 1.2)], [...B]); }   // a title just outside the lines too
  const w = Math.max(B[2] - B[0], 1e-9), h = Math.max(B[3] - B[1], 1e-9), k = Math.min((W - 12) / w, (H - 12) / h), x = (v) => (v - B[0]) * k + (W - w * k) / 2, y = (v) => H - ((v - B[1]) * k + (H - h * k) / 2);
  g.strokeStyle = ink; g.lineWidth = 1; g.globalAlpha = 0.8; g.beginPath(); for (let i = 0; i < flat.n; i++) { if (off(flat.lay[i])) continue; const q = flat.xy; g.moveTo(x(q[4 * i]), y(q[4 * i + 1])); g.lineTo(x(q[4 * i + 2]), y(q[4 * i + 3])); if (i % 20000 === 19999) { g.stroke(); g.beginPath(); } } g.stroke();
  g.fillStyle = ink; for (const t of flat.texts.slice(0, 4000)) { const s = Math.hypot(t.vx, t.vy) * k; if (s < 3 || off(t.lay)) continue; g.save(); g.translate(x(t.x), y(t.y)); g.rotate(-Math.atan2(t.uy, t.ux)); g.font = `${s / 0.718}px Arial, sans-serif`; g.fillText(t.s, 0, 0); g.restore(); }
  g.globalAlpha = 1;
}
const size = (v) => (v >= 100000 ? tr('bg.size.m', { n: (v / 1000).toFixed(0) }) : v >= 1000 ? tr('bg.size.m', { n: (v / 1000).toFixed(2) }) : tr('bg.size.mm', { n: v.toFixed(1) }));
export const sizeText = (B, k) => tr('bg.size', { w: size((B[2] - B[0]) * k), h: size((B[3] - B[1]) * k) });
/** Where a background lies, as in the lists. */
export function placesOf(state) {
  const out = state.levels.map((l, i) => ['L' + i, tr('bg.on.level', { name: l.name, z: String(Math.round(l.z)) }), planeOfLevel(l.z)]);
  for (const [axis, list] of [['y', state.grids.y], ['x', state.grids.x]]) list.forEach((g, i) => { for (const side of [0, 1]) out.push([axis + i + '.' + side, tr((axis === 'y' ? 'bg.on.y' : 'bg.on.x') + side, { label: g.label }), planeOfGrid(axis, g.at, side)]); });
  return out;
}

export function openRefDialog(ctx, bytes, name, { was = null } = {}) {
  return new Promise((done) => {
    const { ST, root } = ctx, st = ST.model.state, mark = refMark(bytes), places = placesOf(st), view = ST.view; let flat = null, busy = 0, result = null, page = was?.page || 1, sheet = was?.sheet || '', unit = 0, ratio = 0, later = false, where = '', at = '', keep = was ? (was.hash ? 'in' : 'link') : 'in', packed = null, scaleTyped = '';
    { const lv = view?.mode === 'elevation' ? places.find((p) => p[0] === 'y' + st.grids.y.findIndex((g) => g.label === view.modeOpts.grid?.label) + '.0') : view?.mode === 'plan' ? places.find((p) => p[0] === 'L' + st.levels.findIndex((l) => l.name === view.modeOpts.level?.name)) : null; where = (lv || places[0] || ['3p'])[0]; }
    const pic = el('canvas', { className: 'dc-bg-pic', width: 840, height: 560, role: 'img', 'aria-label': tr('bg.open.picture') }), form = el('div', { className: 'dc-bg-form' }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { bgMsg: '' } }), go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', disabled: true, dataset: { bgPlace: '' } }, tr(was ? 'bg.open.replace' : 'bg.open.place'));
    const dlg = el('dialog', { className: 'dc-dialog dc-bg-dlg', 'aria-labelledby': 'dc-bg-h', dataset: { bgDialog: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-bg-h' }, tr(was ? 'bg.open.title.newer' : 'bg.open.title', { name })), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('app.ask.cancel'), onclick: () => dlg.close() }, '\u00d7')),
      el('div', { className: 'dc-bg-body dlg-body-cc' }, pic, form), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => dlg.close() }, tr('app.ask.cancel')), go)));
    const say = (s, bad = false) => { msg.textContent = s; msg.classList.toggle('is-bad', bad); };
    const row = (label, ...n) => { const c = n[0]; if (!c.id) c.id = 'dc-bg-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: c.id }, label), el('div', {}, ...n)); };
    const pick = (opts, v, f, data) => { const s = el('select', { className: 'dc-select', dataset: data }, ...opts.map(([a, b]) => el('option', { value: a }, b))); s.value = v; s.addEventListener('change', () => { f(s.value); draw(); }); return s; };
    const isPdf = () => flat?.kind === 'pdf';
    /** mm of the model for one unit of the drawing, or 0 while it is not known. */
    const kNow = () => { if (was) { const u = flat.unitMm, o = was._unitMm; return u && o ? was.k * u / o : was.k; } if (later) return isPdf() ? 100 : flat.unitMm || 1; return isPdf() ? ratio : unit * (ratio || 1); };
    async function read() {
      const no = ++busy; flat = null; go.disabled = true; say(tr('bg.open.reading')); pic.getContext('2d').clearRect(0, 0, pic.width, pic.height);
      try {
        const f = await ctx.load(bytes, { page, sheet }); if (no !== busy) return; flat = f; unit ||= f.unitMm || 0; if (!ratio && !isPdf()) ratio = 1;
        if (!f.n && !f.texts.length && !f.pts.length && !f.raster) { say(tr(f.layouts.length && !sheet ? 'bg.open.empty.sheets' : 'bg.open.empty') + ' ' + f.notes.map(noteText).join(' '), true); draw(true); return; }
        let p = null; if (f.raster) { const { paintPdf } = await import('./ref-pdf.js'); p = await paintPdf(bytes, { page, long: 840, paper: true }); if (no !== busy) return; }
        drawPreview(pic, f, p, (l) => f.layers[l].off); at ||= f.raster || !f.main || Math.hypot(f.main[0], f.main[1]) > 3 * Math.hypot(f.main[2] - f.main[0], f.main[3] - f.main[1]) ? 'middle' : 'zero'; say(''); draw();
      } catch (e) { if (no !== busy) return; say(ctx.words(e), true); if (e?.key === 'pdf-page') { page = 1; void read(); } }
    }
    function draw(empty = false) {
      const out = [], f = flat; if (!f) return;
      out.push(el('p', { className: 'dc-note', dataset: { bgWhat: '' } }, isPdf() ? tr('bg.what.pdf', { w: f.paper[0].toFixed(0), h: f.paper[1].toFixed(0), n: f.n }) : tr(f.kind === 'dwg' ? 'bg.what.dwg' : 'bg.what.dxf', { year: DWG_YEARS[f.version] || ({ AC1006: 'R10', AC1009: 'R12', AC1012: 'R13', AC1014: 'R14' })[f.version] || f.version || '?', n: f.n, t: f.texts.length, l: f.layers.length })));
      if (f.pages > 1) { const i = el('input', { type: 'number', className: 'dc-input dc-num', min: 1, max: f.pages, value: String(page), dataset: { bgPage: '' } }); i.addEventListener('change', () => { const v = Math.round(Number(i.value)); if (v >= 1 && v <= f.pages) { page = v; void read(); } else i.value = String(page); }); out.push(row(tr('bg.open.page', { n: f.pages }), i)); }
      if (f.layouts.length) out.push(row(tr('bg.open.layout'), pick([['', tr('bg.open.model')], ...f.layouts.map((n) => [n, n])], sheet, (v) => { sheet = v; unit = 0; void read(); }, { bgLayout: '' })));
      if (empty) { form.replaceChildren(...out); return; }
      if (!was) {
        if (isPdf()) { const i = el('input', { type: 'text', className: 'dc-input dc-num', value: later ? '' : ratio ? String(ratio) : '', placeholder: '50', disabled: later, dataset: { bgRatio: '' }, inputMode: 'decimal' }); i.addEventListener('change', () => { const r = readNum(i.value.replace(/^\s*1\s*[:/]\s*/, '')); ratio = r.ok && r.value > 0 && r.value <= 1e6 ? r.value : 0; scaleTyped = i.value; draw(); }); out.push(row(tr('bg.open.ratio'), i)); }
        else { const list = UNITS.map(([u, v]) => [String(v), tr('bg.unit.' + u)]); if (f.unitMm && !UNITS.some((u) => u[1] === f.unitMm)) list.push([String(f.unitMm), tr('bg.unit.other', { n: String(f.unitMm) })]); out.push(row(tr(f.unitMm ? 'bg.open.unit.said' : 'bg.open.unit'), pick([...(unit ? [] : [['0', tr('bg.unit.choose')]]), ...list], String(unit || 0), (v) => { unit = Number(v); }, { bgUnit: '' })));
          const i = el('input', { type: 'text', className: 'dc-input dc-num', value: String(ratio || 1), disabled: later, dataset: { bgRatio: '' }, inputMode: 'decimal' }); i.addEventListener('change', () => { const r = readNum(i.value.replace(/^\s*1\s*[:/]\s*/, '')); if (r.ok && r.value > 0 && r.value <= 1e6) ratio = r.value; draw(); }); out.push(row(tr('bg.open.drawn'), i)); }
        const c = el('input', { type: 'checkbox', checked: later, dataset: { bgLater: '' } }); c.addEventListener('change', () => { later = c.checked; draw(); }); out.push(row(tr('bg.open.later'), c));
      }
      const k = kNow(), B = isPdf() ? f.box : f.main; if (B) out.push(el('p', { className: 'dc-bg-size', dataset: { bgSize: '' } }, k > 0 && !later ? tr('bg.open.size', { size: sizeText(B, k) }) : later ? tr('bg.open.size.later') : tr('bg.open.size.none')));
      if (was) { const u = f.unitMm, o = was._unitMm; out.push(el('p', { className: 'dc-note' }, tr('bg.open.same') + (u && o && u !== o ? ' ' + tr('bg.open.same.unit') : ''))); }
      else {
        out.push(row(tr('bg.open.where'), pick([...places.map((p) => [p[0], p[1]]), ['3p', tr('bg.on.three')]], where, (v) => { where = v; }, { bgWhere: '' })));
        if (where !== '3p') out.push(row(tr('bg.open.at'), pick([['zero', tr('bg.at.zero')], ['middle', tr('bg.at.middle')]], at, (v) => { at = v; }, { bgAt: '' })));
      }
      out.push(row(tr('bg.open.keep'), pick([['in', tr('bg.keep.in')], ['link', tr('bg.keep.link')]], keep, (v) => { keep = v; }, { bgKeep: '' })), el('p', { className: 'dc-note' }, tr(keep === 'in' ? 'bg.keep.in.note' : 'bg.keep.link.note', { mb: Math.max(0.1, bytes.length / 1e6).toFixed(1) })));
      if (f.notes.length) out.push(el('p', { className: 'dc-sub' }, tr('bg.open.notes')), el('ul', { className: 'dc-bg-notes', dataset: { bgNotes: '' } }, ...f.notes.slice(0, 12).map((n) => el('li', {}, noteText(n))), ...(f.notes.length > 12 ? [el('li', {}, tr('bg.open.notes.more', { n: f.notes.length - 12 }))] : [])));
      const act = document.activeElement?.dataset, had = act && Object.keys(act).find((q) => q.startsWith('bg')); form.replaceChildren(...out); if (had) form.querySelector(`[data-${had.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}]`)?.focus();
      go.disabled = !(k > 0);
    }
    go.addEventListener('click', async () => {
      const f = flat, k = kNow(); if (!f || !(k > 0)) return; go.disabled = true;
      let hash = '';
      if (keep === 'in') {
        packed ||= await packFile(bytes); const M = ST.model; if (packed.length > MAX_KEPT || keptSize(M) + packed.length > MAX_KEPT_ALL) { say(tr('bg.err.keep', { mb: Math.round((packed.length > MAX_KEPT ? MAX_KEPT : MAX_KEPT_ALL) * 0.75 / 1e6) }), true); go.disabled = false; return; }
        hash = M.refFiles.put(packed);
      }
      const base = { name, kind: f.kind, mark, hash, ...(isPdf() ? { page } : sheet ? { sheet } : {}) };
      if (was) { const { _unitMm, id, ...r } = was, q = was.k / k; result = { rec: { ...r, ...base, sheet: sheet || undefined, page: isPdf() ? page : undefined, k, bx: r.bx * q, by: r.by * q, was: { name: r.name, mark: r.mark, hash: r.hash, page: r.page, sheet: r.sheet, k: r.k } }, after: '', flat: f }; dlg.close(); return; }
      const B = (isPdf() ? f.box : f.main) || [0, 0, 0, 0], bx = (B[0] + B[2]) / 2, by = (B[1] + B[3]) / 2, plane = places.find((p) => p[0] === where)?.[2] || planeOfLevel(0), side = lieOn({ plane }), mid = (l) => (l.length ? (l[0].at + l[l.length - 1].at) / 2 : 0);
      let x = bx * k, y = by * k; if (at === 'middle' || where === '3p') { if (side.kind === 'grid') { x = mid(side.axis === 'y' ? st.grids.x : st.grids.y) * (side.side ? -1 : 1); y = (B[3] - B[1]) / 2 * k + (st.levels[0]?.z || 0); } else { x = mid(st.grids.x); y = mid(st.grids.y); } }
      if (Math.abs(x) > 9e6 || Math.abs(y) > 9e6) { say(tr('bg.err.far'), true); go.disabled = false; return; }
      result = { rec: { ...base, plane, bx, by, x, y, rot: 0, k, opacity: 0.7 }, after: where === '3p' ? 'plane' : later ? 'scale' : '', later, flat: f }; dlg.close();
    });
    dlg.addEventListener('close', () => { busy++; dlg.remove(); ctx.restoreFocus(); done(result); });
    ST.lastFocus = document.activeElement; root.append(dlg); dlg.showModal(); void read();
  });
}
