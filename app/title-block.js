/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-block.js — title block templates: an office's own block, with the logo and the project's data filled in. No DOM. Paper mm, y up.
 *
 * A template is plain JSON, so it can be saved, passed on and changed:
 *   { "format": "detailcraft-title-block", "version": 1, "id": "…", "name": "…", "w": 222, "h": 38, "labels": { "contract": "Contract" },
 *     "items": [ { "k": "line", "pts": [[0, 10], [62, 10]], "w": 0.25, "closed": false },
 *                { "k": "text", "x": 3, "y": 4, "h": 2.5, "s": "CLIENT: {client}", "align": "left", "bold": false, "room": 50, "lines": 1 },
 *                { "k": "logo", "x": 3, "y": 12, "w": 56, "h": 14 } ] }
 * From the block's lower left corner. {field} in a text is filled in: AUTO fields by the program, the others typed by the user once per project
 * (a name of one's own makes a new field, `labels` says what to call it). A text is written smaller to stay in its `room`, on up to `lines` lines.
 * A block taller than wide stands down the right side of the sheet (paper.js withStrip); any other goes in the lower right corner.
 *
 * A template has no logo, company or project data. Those are the office's data, kept in the user's browser or in a file of their own.
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';

export const BLOCK_FORMAT = 'detailcraft-title-block';
export const OFFICE_FORMAT = 'detailcraft-office';
export const BLOCK_VERSION = 1;
export const REV_ROWS = 6;
const REV_FIELDS = Array.from({ length: REV_ROWS }, (_, i) => ['rev', 'date', 'note'].map((k) => 'rev' + (i + 1) + '.' + k)).flat();   // rev1 = the latest issue
/** Filled in by the program on every sheet. */
export const AUTO_FIELDS = ['drawing', 'title', 'subtitle', 'scale', 'sheet', 'paper', 'date', 'rev', 'status', 'model', 'ref', ...REV_FIELDS];
/** Typed by the user, for each project (company: once for all of them). */
export const PROJECT_FIELDS = ['company', 'projectNo', 'project', 'client', 'location', 'designed', 'drawn', 'checked', 'approved'];
const FIELD = /\{([A-Za-z][\w.-]{0,29})\}/g;
const MAX_ITEMS = 1500, MAX_LOGO = 700000;

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '');
const r3 = (v) => Math.round(v * 1000) / 1000;
export const isFieldName = (s) => typeof s === 'string' && /^[A-Za-z][\w.-]{0,29}$/.test(s) && !(s in Object.prototype);

/** A template as read from a file or from the browser: known keys and sizes only. null when it is not one, or of a newer version. */
export function cleanBlock(j) {
  if (!j || typeof j !== 'object' || j.format !== BLOCK_FORMAT || !Number.isInteger(j.version) || j.version < 1 || j.version > BLOCK_VERSION) return null;
  if (!(j.w >= 20 && j.w <= 1200 && j.h >= 8 && j.h <= 1200) || !Array.isArray(j.items)) return null;
  const at = (v) => r3(num(v, -50, 1250, 0)), items = [];
  for (const it of j.items.slice(0, MAX_ITEMS)) {
    if (!it || typeof it !== 'object') continue;
    if (it.k === 'line') {
      const pts = (Array.isArray(it.pts) ? it.pts.slice(0, 200) : []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [at(p[0]), at(p[1])]);
      if (pts.length > 1) items.push({ k: 'line', pts, w: r3(num(it.w, 0.05, 2, 0.25)), ...(it.closed === true ? { closed: true } : {}) });
    } else if (it.k === 'text') {
      const s = str(it.s, 200); if (!s.trim()) continue;
      items.push({ k: 'text', x: at(it.x), y: at(it.y), h: r3(num(it.h, 0.8, 30, 2.5)), s, ...(['center', 'right'].includes(it.align) ? { align: it.align } : {}), ...(it.bold === true ? { bold: true } : {}),
        ...(it.room > 0 ? { room: r3(num(it.room, 2, 1200, 50)) } : {}), ...(it.lines > 1 ? { lines: Math.round(num(it.lines, 2, 8, 2)) } : {}) });
    } else if (it.k === 'logo') items.push({ k: 'logo', x: at(it.x), y: at(it.y), w: r3(num(it.w, 3, 600, 40)), h: r3(num(it.h, 3, 600, 15)) });
  }
  const labels = {};
  if (j.labels && typeof j.labels === 'object') for (const k of Object.keys(j.labels).slice(0, 60)) if (isFieldName(k) && str(j.labels[k], 40).trim()) labels[k] = str(j.labels[k], 40).trim();
  return { format: BLOCK_FORMAT, version: BLOCK_VERSION, id: /^[\w-]{1,32}$/.test(j.id) ? j.id : '', name: str(j.name, 60).trim(), w: r3(j.w), h: r3(j.h), items, labels };
}

/** The fields a template uses, in the order they are met. */
export function fieldsOf(tpl) {
  const out = new Set();
  for (const it of tpl?.items || []) if (it.k === 'text') for (const m of it.s.matchAll(FIELD)) out.add(m[1]);
  return [...out];
}
/** Those the user types. */
export const typedFields = (tpl) => fieldsOf(tpl).filter((f) => !AUTO_FIELDS.includes(f));
/** What a field is called. */
export function fieldLabel(f, tpl = null) {
  if (tpl?.labels && Object.hasOwn(tpl.labels, f)) return tpl.labels[f];
  const m = /^rev(\d)\.(rev|date|note)$/.exec(f);
  if (m) return t('tb.f.revn.' + m[2], { n: m[1] });
  return AUTO_FIELDS.includes(f) || PROJECT_FIELDS.includes(f) ? t('tb.f.' + f) : f;
}
export const isSide = (tpl) => !!tpl && tpl.h > 150 && tpl.h > tpl.w;

// ---------------------------------------------------------------------------------------------
// The office's data

/** Width, height and color channels of a JPEG (bytes), or null. */
export function jpegSize(b) {
  if (!(b?.length > 10) || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], len = b[i + 2] * 256 + b[i + 3];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const h = b[i + 5] * 256 + b[i + 6], w = b[i + 7] * 256 + b[i + 8], n = b[i + 9]; return w && h && (n === 1 || n === 3) ? { w, h, n } : null; }
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}
/** The bytes of a "data:image/jpeg;base64,…" picture, or null. */
export function jpegBytes(data) {
  const m = typeof data === 'string' && data.length <= MAX_LOGO && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(data);
  if (!m) return null;
  try { return Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)); } catch { return null; }
}
/** { data, w, h } of a logo, checked, or null. */
export function cleanLogo(data) { const b = jpegBytes(data), z = b && jpegSize(b); return z ? { data, w: z.w, h: z.h } : null; }

const cleanFields = (o) => { const out = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 80)) if (isFieldName(k) && !AUTO_FIELDS.includes(k)) { const v = str(o[k], 200).trim(); if (v) out[k] = v; } return out; };
/** The office's data: { company, logo, projects: { model name: { field: text } } }. null when the file is something else. */
export function cleanOffice(j) {
  if (!j || typeof j !== 'object' || j.format !== OFFICE_FORMAT || !Number.isInteger(j.version) || j.version < 1 || j.version > BLOCK_VERSION) return null;
  const projects = {};
  if (j.projects && typeof j.projects === 'object') for (const k of Object.keys(j.projects).slice(-200)) { const f = cleanFields(j.projects[k]); if (Object.keys(f).length && !(k in Object.prototype)) projects[k.slice(0, 80)] = f; }
  return { format: OFFICE_FORMAT, version: BLOCK_VERSION, company: str(j.company, 100).trim(), logo: cleanLogo(j.logo?.data), projects };
}
export const newOffice = () => ({ format: OFFICE_FORMAT, version: BLOCK_VERSION, company: '', logo: null, projects: {} });

// ---------------------------------------------------------------------------------------------
// The built-in blocks

const L = (...pts) => ({ k: 'line', pts, w: 0.25 }), box = (x0, y0, x1, y1, w = 0.35) => ({ k: 'line', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], w, closed: true });
const T = (x, y, h, s, o = {}) => ({ k: 'text', x, y, h, s, ...o });

/** Logo, project, signatures, sheet and a revision triangle in one row, 222 × 38. */
function cornerBlock() {
  const c = (k) => fieldLabel(k).toUpperCase() + ':', x1 = 62, x2 = 146, x3 = 184, items = [box(0, 0, 222, 38), { k: 'logo', x: 3, y: 12, w: 56, h: 20 }, T(31, 5, 2.6, '{company}', { align: 'center', room: 57 }),
    L([x1, 0], [x1, 38]), L([x3, 0], [x3, 38]), L([x2, 10], [x2, 38]), L([x1, 10], [x3, 10]), L([x3, 24], [222, 24]), L([x3, 17], [222, 17]), ...[31, 24, 17].map((y) => L([x1, y], [x3, y]))];
  [['projectNo', 'drawn'], ['project', 'checked'], ['client', 'approved'], ['location', 'date']].forEach(([a, b], i) => {
    const y = 38 - 7 * (i + 1) + 2.1;
    items.push(T(x1 + 1.5, y, 2.4, c(a), { room: 28 }), T(x1 + 31, y, 2.8, '{' + a + '}', { room: 51.5 }), T(x2 + 1.5, y, 2.4, c(b), { room: 16 }), T(x2 + 18.5, y, 2.4, '{' + b + '}', { room: 18.5 }));
  });
  items.push(T(x1 + 1.5, 3.7, 2.8, c('title'), { room: 24 }), T(x1 + 27, 5.2, 3.6, '{title}', { bold: true, room: 93 }), T(x1 + 27, 1.7, 2.2, '{subtitle}', { room: 45 }), T(x3 - 1.5, 1.7, 2.2, '{status}', { align: 'right', room: 46 }),
    T(x3 + 2, 31, 4, '{drawing}', { bold: true, room: 34 }), T(x3 + 2, 26, 2.4, c('sheet') + ' {sheet}', { room: 34 }), T(x3 + 2, 19.2, 2.4, c('scale') + ' {scale}', { room: 34 }),
    T(x3 + 2, 6, 3, c('rev'), { room: 16 }), { k: 'line', pts: [[203, 2.5], [217, 2.5], [210, 14.5]], w: 0.35, closed: true }, T(210, 4.7, 3.8, '{rev}', { align: 'center', bold: true, room: 7 }));
  return { w: 222, h: 38, items };
}

/** The same down the right side, as the U.S. National CAD Standard has it, with the revisions: 80 × 574 (A1). */
function sideTemplate() {
  const W = 80, items = [box(0, 0, W, 574, 0.5)];
  let y = 574;
  const row = (h, f, o = {}) => { y -= h; items.push(L([0, y], [W, y]), T(1.5, y + h - 3.4, 2, fieldLabel(f).toUpperCase(), { room: W - 3 }), T(o.x ?? 2, y + (o.lines ? h - 5 - (o.h || 2.8) : 1.8), o.h || 2.8, '{' + f + '}', { room: W - 4, ...(o.lines ? { lines: o.lines } : {}), ...(o.bold ? { bold: true } : {}) })); };
  y -= 40; items.push(L([0, y], [W, y]), { k: 'logo', x: 6, y: y + 10, w: 68, h: 26 }, T(40, y + 3, 3, '{company}', { align: 'center', room: 76 }));
  row(26, 'project', { h: 4, lines: 3, bold: true }); row(16, 'client', { lines: 2 }); row(16, 'location', { lines: 2 }); row(26, 'title', { h: 4, lines: 3, bold: true }); row(13, 'subtitle'); row(13, 'status', { bold: true });
  const top = y; y -= 6;
  for (const [x, f] of [[0, 'rev'], [12, 'date'], [34, 'note']]) items.push(T(x + 1.5, y + 1.8, 2, t('tb.f.revn.head.' + f), { bold: true }));
  items.push(L([0, y], [W, y]));
  for (let i = 1; i <= REV_ROWS; i++) { y -= 7; items.push(L([0, y], [W, y]), T(1.5, y + 2.2, 2.4, `{rev${i}.rev}`, { room: 10, bold: true }), T(13.5, y + 2.2, 2.2, `{rev${i}.date}`, { room: 20 }), T(35.5, y + 2.2, 2.2, `{rev${i}.note}`, { room: 43 })); }
  items.push(L([12, y], [12, top]), L([34, y], [34, top]));
  y = 0;
  const up = (h, list) => { const w = W / list.length; list.forEach(([f, o = {}], i) => { items.push(T(i * w + 1.5, y + h - 3.4, 2, fieldLabel(f).toUpperCase(), { room: w - 3 }), T(i * w + 1.5, y + 2, o.h || 2.8, '{' + f + '}', { room: w - 3, ...(o.bold ? { bold: true } : {}) })); if (i) items.push(L([i * w, y], [i * w, y + h])); }); y += h; items.push(L([0, y], [W, y])); };
  up(20, [['drawing', { h: 9, bold: true }], ['rev', { h: 9, bold: true }]]); up(11, [['scale'], ['sheet']]); up(11, [['date'], ['projectNo']]); up(11, [['approved']]); up(11, [['checked']]); up(11, [['drawn']]); up(11, [['designed']]);
  return { w: W, h: 574, items };
}
export const BUILTIN_BLOCKS = ['generic', 'generic-side'];
/** A built-in block, written in the language in use. */
export function builtinBlock(id) {
  const b = id === 'generic' ? cornerBlock() : id === 'generic-side' ? sideTemplate() : null;
  return b && cleanBlock({ format: BLOCK_FORMAT, version: BLOCK_VERSION, id, name: t('tb.name.' + id), ...b });
}

// ---------------------------------------------------------------------------------------------
// Drawing

/** The size a block is drawn at on a sheet: its own on a large one, down to the 160 × 42 (or `foot`) every sheet has room for. */
export function blockScales(tpl, sheet, foot = [160, 42]) {
  const room = sheet.w - 20, low = Math.min(1, foot[0] / tpl.w, foot[1] / tpl.h, room / tpl.w);
  return { low, want: Math.max(low, Math.min(1, room * 0.32 / tpl.w, sheet.h * 0.14 / tpl.h)) };
}

function wrap(s, h, w, bold) {
  const out = []; let line = '';
  for (const word of s.split(/\s+/).filter(Boolean)) { if (line && textWidth(line + ' ' + word, h, bold) > w) { out.push(line); line = word; } else line = line ? line + ' ' + word : word; }
  if (line) out.push(line);
  return out;
}
/** A text in its room: smaller when it is long (down to half its size or 1.2 mm), then cut with "…". → { h, lines } */
export function fitText(s, h, room, lines = 1, bold = false) {
  if (!(room > 0)) return { h, lines: [s] };
  const least = Math.max(Math.min(1.2, h), h * 0.5), ok = (q) => { const l = lines > 1 ? wrap(s, q, room, bold) : [s]; return l.length <= lines && l.every((x) => textWidth(x, q, bold) <= room) ? l : null; };
  for (let q = h; q >= least; q -= 0.1) { const l = ok(q); if (l) return { h: q, lines: l }; }
  const l = (lines > 1 ? wrap(s, least, room, bold) : [s]).slice(0, lines);
  return { h: least, lines: l.map((x, i, all) => { let y = x; const more = i === all.length - 1 && all.length === lines && lines > 1 && wrap(s, least, room, bold).length > lines; while (y.length > 1 && textWidth(y + '…', least, bold) > room) y = y.slice(0, -1); return y !== x || more ? y + '…' : x; }) };
}
/** A text with its fields filled in; a field with no value leaves nothing. */
export const fillText = (s, values) => s.replace(FIELD, (_, f) => (Object.hasOwn(values, f) ? String(values[f] ?? '') : '')).replace(/\s+/g, ' ').trim();

/** The logo that stands in until the office loads its own: an I shape and a line under it. */
function genericLogo(P, x, y, w, h, k) {
  const s = Math.min(h * 0.62, w * 0.4), cx = x + w / 2, y0 = y + h - s, b = s * 0.42, tf = s * 0.16, tw = s * 0.075;
  P([[cx - b, y0], [cx + b, y0], [cx + b, y0 + tf], [cx + tw, y0 + tf], [cx + tw, y0 + s - tf], [cx + b, y0 + s - tf], [cx + b, y0 + s], [cx - b, y0 + s], [cx - b, y0 + s - tf], [cx - tw, y0 + s - tf], [cx - tw, y0 + tf], [cx - b, y0 + tf]], { w: 0.35 * k, closed: true });
}

/**
 * Draws a template with its lower left corner at (x, y), k times its size. S = { P(pts, style), T(s, x, y, h, o), items }.
 * office = { company, logo } (either may be missing). With `fields` (the editor) the fields are drawn by name, not filled in.
 */
export function drawBlock(S, tpl, x, y, k, values, office = {}, { names = false } = {}) {
  const v = { ...values, company: values.company || office?.company || '' };
  for (const it of tpl.items) {
    if (it.k === 'line') S.P(it.pts.map(([a, b]) => [x + a * k, y + b * k]), { w: Math.max(0.13, it.w * k), ...(it.closed ? { closed: true } : {}) });
    else if (it.k === 'logo') {
      const q = office?.logo;
      if (q) { const f = Math.min(it.w / q.w, it.h / q.h) * k, w = q.w * f, h = q.h * f; S.items.push({ k: 'image', x: x + (it.x + it.w / 2) * k - w / 2, y: y + (it.y + it.h / 2) * k - h / 2, w, h, data: q.data, pw: q.w, ph: q.h, alt: v.company }); }
      else { genericLogo(S.P, x + it.x * k, y + (it.y + it.h * 0.25) * k, it.w * k, it.h * 0.75 * k, k); const f = fitText(t('tb.logo'), it.h * 0.17, it.w); S.T(f.lines[0], x + (it.x + it.w / 2) * k, y + it.y * k, f.h * k, { align: 'center' }); }
    } else {
      const s = names ? it.s.replace(FIELD, (_, f) => '‹' + fieldLabel(f, tpl) + '›') : fillText(it.s, v);
      if (!s) continue;
      const f = fitText(s, it.h, it.room, it.lines || 1, !!it.bold);
      const said = names ? null : [...it.s.matchAll(FIELD)].map((m) => [m[1], v[m[1]]]);
      f.lines.forEach((l, i) => { S.T(l, x + it.x * k, y + (it.y - i * f.h * 1.5) * k, f.h * k, { ...(it.align ? { align: it.align } : {}), ...(it.bold ? { bold: true } : {}) }); if (said && S.items) S.items[S.items.length - 1].tb = { fields: said, line: f.lines.length > 1, bare: /^\{[^{}]*\}$/.test(it.s.trim()) }; });   // tb: what it was filled from, for a CAD file (cad-title.js); no hash or kept copy has it
    }
  }
}

/** The AUTO fields of a sheet from what its own block says, its issues (latest last) and what they come to. */
export function autoValues({ number = '', title = '', subtitle = '', scale = '', sheet = '', paper = '', date = '', model = '', ref = '', status = '', log = [], rev = '' }) {
  const out = { drawing: number, title, subtitle, scale, sheet, paper, date, model, ref, status, rev: log.length ? log[log.length - 1].rev : rev };
  [...log].reverse().slice(0, REV_ROWS).forEach((r, i) => { out[`rev${i + 1}.rev`] = r.rev; out[`rev${i + 1}.date`] = r.date; out[`rev${i + 1}.note`] = r.note || ''; });
  return out;
}
/** Does the block list the revisions itself? */
export const listsRevs = (tpl) => fieldsOf(tpl).some((f) => /^rev\d\./.test(f));

/** Whether a box at the lower right is clear of what is drawn (the frame aside). boxes = [{ x0, x1, y0, y1 }]. */
export const clearOf = (boxes, b) => !boxes.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0);
/** The largest size, from `want` down to `low`, at which the block clears the drawing. */
export function clearScale(tpl, sheet, boxes, { low, want }, extra = 0) {
  for (let k = want; k > low; k -= 0.05) if (clearOf(boxes, { x0: sheet.w - 11 - tpl.w * k, x1: sheet.w - 10, y0: 10, y1: 11 + tpl.h * k + extra * k })) return k;
  return low;
}
