/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-dxf.js — an office's title block read from a DXF (ASCII, any version) into a template (title-block.js). No DOM.
 *
 *   readTitleDxf(bytes) → { block, size: 'ok' | 'sheet', skipped, was }   block = a template with the project's fields put in where they were found
 *     was   Map: item → the text it had in the file (for the person to check; never saved)
 * Lines, polylines, arcs, circles, texts and blocks are read (an inserted block with its attributes); hatches, splines and pictures are counted
 * in `skipped`, a picture's place becomes the logo's. How a field is found: an attribute by its tag; a text beside or under a known label
 * ("CLIENT:", "ESCALA"), or beside any other label that ends in a colon, as a field of its own; "LABEL: value" in one text. A label with nothing beside it gets its field added.
 */
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { BLOCK_FORMAT, BLOCK_VERSION, AUTO_FIELDS, PROJECT_FIELDS, cleanBlock, isFieldName } from './title-block.js';

const NAMES = [   // a label, without accents and in capitals, and its field; the first that matches
  ['projectNo', /^((NO|N|NUM|NUMERO|COD|CODIGO)[.°Oº]* ?(DE |DEL )?(PROYECTO|OBRA|CONTRATO|TRABAJO)|(PROYECTO|OBRA) (NO|N|NUM)[.°º]*|(PROJECT|JOB|CONTRACT) ?(NO|N|NUMBER|#)[.°º]*|PROJ(ECT)?_?(NO|NUM|NUMBER))$/],
  ['project', /^((NOMBRE DEL? )?(PROYECTO|OBRA)|PROJECT( NAME| TITLE)?|JOB NAME)$/], ['client', /^(CLIENTE|PROPIETARIO|DUENO|CLIENT|OWNER|CUSTOMER)( NAME)?$/],
  ['location', /^(UBICACION|LOCALIZACION|DIRECCION|LUGAR|LOCATION|SITE|ADDRESS|PROJECT ADDRESS)$/],
  ['designed', /^(DISENO|DISENADO|DISENADO POR|CALCULO|CALCULADO|CALCULADO POR|DESIGNED|DESIGNED BY|DESIGN)$/], ['drawn', /^(DIBUJO|DIBUJADO|DIBUJADO POR|DIBUJANTE|DELINEADO|DRAWN|DRAWN BY|DRAFTED|DRAFTED BY|DRN|DWN)$/],
  ['checked', /^(REVISO|REVISADO|REVISADO POR|VERIFICO|VERIFICADO|CHECKED|CHECKED BY|CHK|CHKD|REVIEWED|REVIEWED BY)$/], ['approved', /^(APROBO|APROBADO|APROBADO POR|AUTORIZO|APPROVED|APPROVED BY|APPD|APP)$/],
  ['scale', /^(ESCALAS?|ESC|SCALE)$/], ['date', /^(FECHA|DATE)$/], ['rev', /^(REV|REVISION|REV\.? ?(NO|N)[.°º]*|REVISION (NO|N)[.°º]*)$/], ['status', /^(ESTADO|EMITIDO PARA|STATUS|ISSUED FOR)$/],
  ['sheet', /^(HOJA|HOJAS|SHEET|SHEET OF|PAGINA|PAGE)$/], ['drawing', /^((NO|N|NUM|NUMERO|CODIGO)[.°Oº]* ?(DE |DEL )?(PLANO|LAMINA|DIBUJO)|PLANO|LAMINA|(PLANO|LAMINA) (NO|N)[.°º]*|(DRAWING|DWG|SHEET) ?(NO|N|NUMBER|#)[.°º]*|DWG|DRAWING|DWG_?(NO|NUM))$/],
  ['title', /^(CONTENIDO|DESCRIPCION|TITULO|TITULO DEL PLANO|NOMBRE DEL PLANO|TITLE|DRAWING TITLE|SHEET TITLE|DESCRIPTION|CONTENTS?)$/], ['company', /^(EMPRESA|CONTRATISTA|COMPANY|CONTRACTOR|FABRICANTE|FABRICATOR)$/],
];
const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
/** The field a label names, or null. */
export function fieldOfLabel(s) { const q = plain(s).replace(/[\s:=]+$/, '').replace(/(?<=[A-Z]{2})\.$/, ''); return NAMES.find(([, re]) => re.test(q) || re.test(q.replace(/[_-]/g, ' ')))?.[0] || null; }

/** The name of a field of one's own from what it is called: "No. de contrato" → "No_de_contrato". */
export function ownField(s) {
  const id = String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^[^A-Za-z]+|_+$/g, '').slice(0, 24) || 'field';
  return AUTO_FIELDS.includes(id) || PROJECT_FIELDS.includes(id) || !isFieldName(id) ? 'x_' + id : id;
}

function decode(bytes) {
  if (new TextDecoder('latin1').decode(bytes.subarray(0, 18)) === 'AutoCAD Binary DXF') return null;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
const clean = (s) => String(s).replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoO]/g, '');
/** The lines of an MTEXT, without its formatting. */
const mtext = (s) => clean(s).replace(/\\\\/g, '\u0001').replace(/\\[PX]/g, '\n').replace(/\\S([^;]*);/g, (_, q) => q.replace(/[\^#]/g, '/')).replace(/\\[ACcfFHpQTW][^;\\]*;/g, '').replace(/\\~/g, ' ').replace(/\\[LlOoKkNn]/g, '').replace(/(?<!\\)[{}]/g, '').replace(/\\([{}])/g, '$1').replace(/\u0001/g, '\\').split('\n').map((q) => q.trim());

/** Group pairs into sections of records: { header, blocks: Map, entities }. A record is { t, g: [[code, value]…] }. */
function parse(text) {
  const raw = text.split(/\r\n|\n|\r/), recs = []; let cur = null;
  for (let i = 0; i + 1 < raw.length; i += 2) { const c = Number(raw[i].trim()); if (!Number.isInteger(c)) return null; const v = raw[i + 1]; if (c === 0) recs.push(cur = { t: v.trim().toUpperCase(), g: [] }); else cur?.g.push([c, v]); }
  if (recs[0]?.t !== 'SECTION') return null;
  const out = { units: 0, blocks: new Map(), entities: [] }; let sec = '', blk = null;
  for (const r of recs) {
    if (r.t === 'SECTION') { sec = val(r, 2).trim().toUpperCase(); if (sec === 'HEADER') { const i = r.g.findIndex(([c, v]) => c === 9 && v.trim() === '$INSUNITS'); if (i >= 0) out.units = Number(r.g[i + 1]?.[1]) || 0; } continue; }
    if (r.t === 'ENDSEC') { sec = ''; continue; }
    if (sec === 'BLOCKS') { if (r.t === 'BLOCK') { blk = { x: n(r, 10), y: n(r, 20), list: [] }; out.blocks.set(val(r, 2).trim().toUpperCase(), blk); } else if (r.t === 'ENDBLK') blk = null; else blk?.list.push(r); }
    else if (sec === 'ENTITIES') out.entities.push(r);
  }
  return out;
}
const val = (r, c, d = '') => { const q = r.g.find(([k]) => k === c); return q ? q[1] : d; }, n = (r, c, d = 0) => { const v = Number(val(r, c, d)); return Number.isFinite(v) ? v : d; };

/** Records → { lines: [{pts, closed}], texts: [{x, y, h, s, align, tag}], logos, groups } with inserted blocks taken apart. */
function flatten(doc, recs) {
  const out = { lines: [], texts: [], logos: [], skipped: 0 }; let made = 0;
  const go = (list, M, depth, group) => {
    const at = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]], size = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
    const line = (pts, closed = false) => { if (pts.length > 1 && made++ < 8000) out.lines.push({ pts: pts.map(([x, y]) => at(x, y)), closed, group }); };
    const text = (x, y, h, s, align, tag = '') => { if (!s.trim() && !tag) return; if (made++ >= 8000) return; const [a, b] = at(x, y); out.texts.push({ x: a, y: b, h: h * size, s: s.trim(), align, tag, group }); };
    const arc = (cx, cy, r, a0, a1) => { const k = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 0.35)); return Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }); };
    const bulged = (v, closed) => { const p = []; v.forEach((a, i) => { p.push([a.x, a.y]); const b = v[i + 1] || (closed ? v[0] : null); if (!b || !a.b) return; const th = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, q = (1 / a.b - a.b) / 4, cx = (a.x + b.x) / 2 - dy * q, cy = (a.y + b.y) / 2 + dx * q, r = Math.hypot(a.x - cx, a.y - cy), a0 = Math.atan2(a.y - cy, a.x - cx); p.push(...arc(cx, cy, r, a0, a0 + th).slice(1, -1)); }); return p; };
    const word = (r) => {   // TEXT, ATTRIB, ATTDEF: where it stands, by its justification
      const ha = n(r, 72), va = n(r, r.t === 'TEXT' ? 73 : 74), other = (ha || va) && ha !== 3 && ha !== 5 && r.g.some(([c]) => c === 11), h = n(r, 40, 2.5) || 2.5, x = other ? n(r, 11) : n(r, 10), y = other ? n(r, 21) : n(r, 20);
      if (Math.abs(Math.sin(n(r, 50) * Math.PI / 180 + Math.atan2(M[1], M[0]))) > 0.2) { out.skipped++; return null; }   // upright writing only
      return [x, y - (other ? (va === 3 ? h : va === 2 || ha === 4 ? h / 2 : 0) : 0), h * 1.4, ha === 1 || ha === 4 ? 'center' : ha === 2 ? 'right' : 'left'];   // a DXF height is the capitals', ours the font's
    };
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r.t === 'LINE') line([[n(r, 10), n(r, 20)], [n(r, 11), n(r, 21)]]);
      else if (r.t === 'LWPOLYLINE') { const v = []; for (const [c, q] of r.g) { if (c === 10) v.push({ x: Number(q), y: 0, b: 0 }); else if (c === 20 && v.length) v[v.length - 1].y = Number(q); else if (c === 42 && v.length) v[v.length - 1].b = Number(q); } const cl = !!(n(r, 70) & 1); line(bulged(v, cl), cl); }
      else if (r.t === 'POLYLINE') { const v = []; while (list[i + 1] && list[i + 1].t === 'VERTEX') { const q = list[++i]; v.push({ x: n(q, 10), y: n(q, 20), b: n(q, 42) }); } const cl = !!(n(r, 70) & 1); line(bulged(v, cl), cl); }
      else if (r.t === 'CIRCLE') line(arc(n(r, 10), n(r, 20), n(r, 40), 0, 2 * Math.PI));
      else if (r.t === 'ARC') { const a = n(r, 50) * Math.PI / 180; let b = n(r, 51) * Math.PI / 180; if (b <= a) b += 2 * Math.PI; line(arc(n(r, 10), n(r, 20), n(r, 40), a, b)); }
      else if (r.t === 'TEXT' || (r.t === 'ATTDEF' && depth === 0) || r.t === 'ATTRIB') { if (r.t === 'ATTRIB' && n(r, 70) & 1) continue; const w = word(r); if (w) text(w[0], w[1], w[2], clean(val(r, 1)), w[3], r.t === 'TEXT' ? '' : val(r, 2).trim()); }
      else if (r.t === 'MTEXT') {
        const h = n(r, 40, 2.5) || 2.5, a = n(r, 71, 1) || 1, rows = mtext(r.g.filter(([c]) => c === 3).map(([, q]) => q).join('') + val(r, 1)), al = ['left', 'center', 'right'][(a - 1) % 3], hh = h * (1 + (rows.length - 1) * 1.67), y0 = n(r, 20) + (a > 6 ? hh : a > 3 ? hh / 2 : 0);
        rows.forEach((s, j) => text(n(r, 10), y0 - h - j * h * 1.67, h * 1.4, s, al));
      } else if (r.t === 'IMAGE') { const w = n(r, 13), hh = n(r, 23), a = at(n(r, 10), n(r, 20)), b = at(n(r, 10) + n(r, 11) * w + n(r, 12) * hh, n(r, 20) + n(r, 21) * w + n(r, 22) * hh); out.logos.push({ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]), group }); }
      else if (r.t === 'INSERT') {
        const b = doc.blocks.get(val(r, 2).trim().toUpperCase()), c = Math.cos(n(r, 50) * Math.PI / 180), s = Math.sin(n(r, 50) * Math.PI / 180), sx = n(r, 41, 1) || 1, sy = n(r, 42, 1) || 1, attrs = [];
        while (list[i + 1] && (list[i + 1].t === 'ATTRIB' || (attrs.length && list[i + 1].t === 'SEQEND'))) { const q = list[++i]; if (q.t === 'ATTRIB') attrs.push(q); }
        const g = depth === 0 && attrs.length > 2 ? r : group;
        go(attrs, M, depth + 1, g);
        if (b && depth < 8) { const A = [c * sx, s * sx, -s * sy, c * sy], e = n(r, 10) - A[0] * b.x - A[2] * b.y, f = n(r, 20) - A[1] * b.x - A[3] * b.y; go(b.list, [M[0] * A[0] + M[2] * A[1], M[1] * A[0] + M[3] * A[1], M[0] * A[2] + M[2] * A[3], M[1] * A[2] + M[3] * A[3], M[0] * e + M[2] * f + M[4], M[1] * e + M[3] * f + M[5]], depth + 1, g); }
      } else if (!['SEQEND', 'VERTEX', 'VIEWPORT', 'ATTDEF', 'POINT', 'ENDBLK'].includes(r.t)) out.skipped++;
    }
  };
  go(recs, [1, 0, 0, 1, 0, 0], 0, null);
  return out;
}

const widthOf = (q) => textWidth(q.s, q.h), spanOf = (q) => { const w = widthOf(q); return q.align === 'center' ? [q.x - w / 2, q.x + w / 2] : q.align === 'right' ? [q.x - w, q.x] : [q.x, q.x + w]; };

/** Puts the fields in: texts = [{ x, y, h, s, align, tag }] (mm). Returns the texts, each with `was` when it was changed; `labels` gets the names of the new fields. */
export function guessFields(texts, lines, W, labels = {}) {
  const segs = lines.flatMap((l) => l.pts.map((p, i) => [p, l.pts[i + 1] || (l.closed ? l.pts[0] : null)]).filter(([, b]) => b)), vert = segs.filter(([a, b]) => Math.abs(a[0] - b[0]) < 0.3), hor = segs.filter(([a, b]) => Math.abs(a[1] - b[1]) < 0.3);
  const between = (list, c, lo, hi, at) => list.some(([a, b]) => a[c] > lo && a[c] < hi && Math.min(a[1 - c], b[1 - c]) <= at && Math.max(a[1 - c], b[1 - c]) >= at);
  const edge = (x, y, dir) => vert.filter(([a, b]) => Math.min(a[1], b[1]) <= y && Math.max(a[1], b[1]) >= y && (a[0] - x) * dir > 0.2).map(([a]) => a[0]).reduce((m, v) => (dir > 0 ? Math.min(m, v) : Math.max(m, v)), dir > 0 ? W : 0);
  const room = (q) => { const m = q.y + q.h * 0.35, r = edge(q.x, m, 1), l = edge(q.x, m, -1); return Math.max(4, q.align === 'center' ? 2 * Math.min(r - q.x, q.x - l) - 1.5 : q.align === 'right' ? q.x - l - 1 : r - q.x - 1); };
  const list = texts.map((q) => ({ ...q })), used = new Set(), set = (q, s) => { q.was = q.s; q.s = s; q.room = room(q); used.add(q); };
  for (const q of list) if (q.tag) { const f = fieldOfLabel(q.tag.replace(/[_-]+/g, ' ')) || q.tag.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^[^a-z]+/, '').slice(0, 30); if (f) set(q, '{' + f + '}'); }
  for (const q of list) if (!q.tag) { const m = /^([^:]{2,30}:)\s*(\S.*)$/.exec(q.s), f = m && fieldOfLabel(m[1]); if (f) set(q, m[1] + ' {' + f + '}'); }
  const heads = list.filter((q) => !used.has(q)).map((q) => ({ q, f: fieldOfLabel(q.s), own: /^\S.{1,28}:$/.test(q.s) })).filter((o) => o.f || o.own).sort((a, b) => !a.f - !b.f), isLabel = new Set(heads.map((o) => o.q)), added = [];   // the known ones choose first
  for (const { q, f } of heads) {
    const [, x1] = spanOf(q), [x0] = spanOf(q), mid = q.y + q.h * 0.35; let best = null;
    for (const o of list) {
      if (o === q || used.has(o) || isLabel.has(o)) continue;
      const [a, b] = spanOf(o), m = o.y + o.h * 0.35, side = Math.abs(m - mid) < Math.max(q.h, o.h) * 0.6 && a > x1 - 1, under = !side && o.y < q.y && q.y - o.y < 4 * Math.max(q.h, o.h) && !between(hor, 1, m, mid, (Math.max(a, x0) + Math.min(b, x1)) / 2) && a < edge(x1, mid, 1) && b > edge(x0, mid, -1);
      if (!side && !under) continue;
      const cost = side ? a - x1 + (between(vert, 0, x1 - 0.5, a + 0.5, mid) ? 40 : 0) : (q.y - o.y) + 8;
      if (cost < 90 && (!best || cost < best.cost)) best = { o, cost };
    }
    if (best && !f) { const name = q.s.replace(/[\s:]+$/, ''), id = ownField(name); labels[id] = name; set(best.o, '{' + id + '}'); }
    else if (best) set(best.o, '{' + f + '}');
    else if (f) { const right = edge(x1, mid, 1), beside = right - x1 > 8, n1 = { x: beside ? x1 + 1.5 : x0, y: beside ? q.y : q.y - q.h * 1.6, h: q.h, align: 'left', s: '{' + f + '}', was: '' }; n1.room = room(n1); added.push(n1); }
  }
  return [...list, ...added];
}

/** Codes thrown: 'binary', 'not-dxf', 'empty'. */
export function readTitleDxf(bytes, name = '') {
  const text = decode(bytes);
  if (text === null) throw new Error('binary');   // i18n-ignore (a code)
  const doc = parse(text);
  if (!doc) throw new Error('not-dxf');   // i18n-ignore (a code)
  const paper = doc.entities.filter((r) => n(r, 67) === 1 && r.t !== 'VIEWPORT'), model = doc.entities.filter((r) => n(r, 67) !== 1);
  // the records that follow an INSERT or POLYLINE (attributes, vertices) may not repeat the paper space flag: the list is split by its heads
  const split = (want) => { let on = false; return doc.entities.filter((r) => { if (!['ATTRIB', 'VERTEX', 'SEQEND'].includes(r.t)) on = (n(r, 67) === 1) === want; return on; }); };
  let f = flatten(doc, split(paper.length > 2 && paper.length >= model.length / 4));
  if (!f.lines.length && !f.texts.length) f = flatten(doc, doc.entities);
  const groups = new Map(); for (const q of f.texts) if (q.group) groups.set(q.group, (groups.get(q.group) || 0) + 1);
  const one = [...groups].sort((a, b) => b[1] - a[1])[0]?.[0];   // a block inserted with its attributes: the title block itself
  if (one) for (const k of ['lines', 'texts', 'logos']) f[k] = f[k].filter((q) => q.group === one);
  const xs = [...f.lines.flatMap((l) => l.pts.map((p) => p[0])), ...f.texts.flatMap(spanOf), ...f.logos.flatMap((q) => [q.x0, q.x1])], ys = [...f.lines.flatMap((l) => l.pts.map((p) => p[1])), ...f.texts.flatMap((q) => [q.y, q.y + q.h * 0.7]), ...f.logos.flatMap((q) => [q.y0, q.y1])];
  const lo = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), hi = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity), x0 = lo(xs), y0 = lo(ys), dx = hi(xs) - x0, dy = hi(ys) - y0;
  if (!(dx > 0 && dy > 0)) throw new Error('empty');   // i18n-ignore (a code)
  let k = { 1: 25.4, 2: 304.8, 5: 10, 6: 1000 }[doc.units] || 1;
  if (Math.max(dx, dy) * k > 1250 || Math.max(dx, dy) * k < 40) {   // drawn at the building's size, or in other units than it says: by its writing, taken as 2.5 mm
    const hs = f.texts.map((q) => q.h).sort((a, b) => a - b), h = hs[hs.length >> 1]; k = h ? 3.5 / h : 200 / Math.max(dx, dy);
    if (Math.max(dx, dy) * k > 1200) k = 1200 / Math.max(dx, dy);
  }
  const X = (x) => (x - x0) * k, Y = (y) => (y - y0) * k, w = Math.max(20, dx * k), h = Math.max(8, dy * k);
  const labels = {}, lines = f.lines.map((l) => ({ k: 'line', w: 0.25, pts: l.pts.map(([x, y]) => [X(x), Y(y)]), closed: l.closed })), texts = guessFields(f.texts.map((q) => ({ x: X(q.x), y: Y(q.y), h: q.h * k, s: q.s, align: q.align, tag: q.tag })), lines, w, labels);
  const logos = f.logos.slice(0, 1).map((q) => ({ k: 'logo', x: X(q.x0), y: Y(q.y0), w: (q.x1 - q.x0) * k, h: (q.y1 - q.y0) * k }));
  const was = texts.filter((q) => q.s.trim()).map((q) => q.was ?? null), cut = 1500 - logos.length - texts.length;
  const block = cleanBlock({ format: BLOCK_FORMAT, version: BLOCK_VERSION, id: '', name: name || t('tb.imported'), w, h, labels, items: [...logos, ...texts.map((q) => ({ k: 'text', ...q })), ...lines.slice(0, Math.max(0, cut))] });
  if (!block) throw new Error('empty');   // i18n-ignore (a code)
  const words = block.items.filter((q) => q.k === 'text');
  return { block, size: w > 300 && h > 180 ? 'sheet' : 'ok', skipped: f.skipped + Math.max(0, lines.length - cut), was: new Map(words.map((q, i) => [q, was[i]])) };
}

/** The box marked on a template, its sides moved to the lines close to them (`near` mm). */
export function snapBox(tpl, b, near = 6) {
  const segs = tpl.items.filter((q) => q.k === 'line').flatMap((l) => l.pts.map((p, i) => [p, l.pts[i + 1] || (l.closed ? l.pts[0] : null)]).filter(([, q]) => q));
  const side = (c, v, lo, hi) => { let best = v, d = near; for (const [p, q] of segs) if (Math.abs(p[c] - q[c]) < 0.3 && Math.min(Math.max(p[1 - c], q[1 - c]), hi) - Math.max(Math.min(p[1 - c], q[1 - c]), lo) > (hi - lo) * 0.3 && Math.abs(p[c] - v) < d) { d = Math.abs(p[c] - v); best = p[c]; } return best; };
  const r = { x0: side(0, b.x0, b.y0, b.y1), x1: side(0, b.x1, b.y0, b.y1), y0: side(1, b.y0, b.x0, b.x1), y1: side(1, b.y1, b.x0, b.x1) };
  return r.x1 - r.x0 > 5 && r.y1 - r.y0 > 5 ? r : b;
}
/** What is inside a box of a template, as a template of its own (cutting the title block out of a whole sheet). Lines are clipped to it. */
export function cropBlock(tpl, b) {
  const items = [], clip = (p, q) => { let t0 = 0, t1 = 1; for (const [c, lo, hi] of [[0, b.x0, b.x1], [1, b.y0, b.y1]]) { const d = q[c] - p[c]; if (Math.abs(d) < 1e-9) { if (p[c] < lo - 1e-6 || p[c] > hi + 1e-6) return null; continue; } const u = (lo - p[c]) / d, v = (hi - p[c]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t1 - t0 > 1e-6 ? [t0, t1].map((s) => [p[0] + (q[0] - p[0]) * s - b.x0, p[1] + (q[1] - p[1]) * s - b.y0]) : null; };
  const inside = (x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  for (const it of tpl.items) {
    if (it.k === 'line') { if (it.pts.every(([x, y]) => inside(x, y))) items.push({ ...it, pts: it.pts.map(([x, y]) => [x - b.x0, y - b.y0]) }); else it.pts.forEach((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null), s = q && clip(p, q); if (s) items.push({ k: 'line', w: it.w, pts: s }); }); }
    else if (it.k === 'text' ? inside(it.x, it.y) : inside(it.x + it.w / 2, it.y + it.h / 2)) items.push({ ...it, x: it.x - b.x0, y: it.y - b.y0 });
  }
  return { ...tpl, w: b.x1 - b.x0, h: b.y1 - b.y0, items };
}
/** The template at another width, everything in proportion. */
export function resizeBlock(tpl, w) {
  const k = w / tpl.w;
  return { ...tpl, w, h: tpl.h * k, items: tpl.items.map((it) => (it.k === 'line' ? { ...it, pts: it.pts.map(([x, y]) => [x * k, y * k]) } : it.k === 'text' ? { ...it, x: it.x * k, y: it.y * k, h: it.h * k, ...(it.room ? { room: it.room * k } : {}) } : { ...it, x: it.x * k, y: it.y * k, w: it.w * k, h: it.h * k })) };
}
