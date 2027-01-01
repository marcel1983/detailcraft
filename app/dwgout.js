/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwgout.js — drawing sheets as DWG and DXF files (0.4 D4). No DOM.
 *
 * A sheet (drawings.js / shop.js display list: mm on paper, y up) is written at full size, 1 drawing unit = 1 mm on
 * the paper, in model space, so it prints at 1:1 and every view keeps the scale its title says. Lines become LINE or
 * LWPOLYLINE, circles CIRCLE, filled shapes a solid HATCH under their outline, words TEXT in a text style on Arial
 * (DetailCraft's PDFs use Helvetica, which Arial matches; TEXT height = the font's capital height, 0.718 of the size).
 * Each pen is a layer with its lineweight and linetype (DC-OUTLINE 0.35, DC-THICK 0.5, DC-THIN 0.18, DC-HIDDEN,
 * DC-CENTER, DC-GRID, …; the concrete of a plan on one of its own, DC-CONCRETE), so the file plots like the PDF. Each dimension is a DIMENSION (rotated, 0° or 90°): its block holds the
 * lines, ticks and figure the PDF shows, so it looks the same, and its points are where the PDF puts it (moved by the user too). A
 * dimension style per scale (DC-20 for a view at 1:20: DIMLFAC 20, ticks, the figure over the line) makes it measure the model length
 * when edited in CAD; the figure is kept as written where it is not that length ("3 @ 75 = 225"), or blank where it has no room.
 * The running positions of a row stay lines and words.
 *
 *   sheetModel(sheet, { title, layers }) → a cc-dwg model (docs/DWG-LIB-SPEC.md) for dwg/write.js writeDwg(model, { version })
 *   sheetDxf(sheet, { title, layers })   → DXF R12 (AC1009) text: LINE / POLYLINE / CIRCLE / TEXT, LTYPE / LAYER / STYLE tables.
 *                                  R12 has no lineweights or hatches: the layers keep the pens' names, fills are left out
 *                                  (said in the result's notes)
 *   A picture ({ k: 'image', x, y, w, h, data, pw, ph, alt }, paper mm from its lower left corner) is a link to a file beside a DWG (logoFiles) and its
 *   `alt` in a DXF. One whose data is missing is its outline in both, and is counted by pictures(sheet) and said in the DXF's notes.
 *   layersOf(sheet, set) → the pens a sheet uses, as layers: [{ name, w, dash, lt }]
 *   layerName(pen, set) → the layer of a pen in a set of names. LAYER_SETS: 'dc' (the pens' own names, the default) and
 *                         'ncs', names in the form of the U.S. National CAD Standard (S-METL, S-ANNO-TEXT …). One pen is
 *                         one layer in every set, so line weights and dashes by layer are the same whichever is chosen.
 */
import { jpegBytes, fitText } from './title-block.js';
import { pngBytes } from './logo.js';
import { WEIGHTS } from './cad-set.js';
import { dimRec as namedRec } from './dim-style.js';

/** A picture that is not here (no data) as its outline. */
const framed = (sheet) => bare(sheet.items.some((it) => it.cloud) ? { ...sheet, items: sheet.items.filter((it) => !it.cloud) } : sheet), bare = (sheet) => (sheet.items.some((it) => it.k === 'image' && !it.data) ? { ...sheet, items: sheet.items.map((it) => (it.k === 'image' && !it.data ? { k: 'path', pts: [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]], w: 0.18, dash: null, closed: true, fill: false } : it)) } : sheet);
export const pictures = (sheet) => sheet.items.filter((it) => it.k === 'image' && !it.data && !it.cloud).length;
/** Laser scans behind the sheet: a light picture for the eye, left out of a CAD file and said in its notes. */
export const scansBehind = (sheet) => sheet.items.filter((it) => it.cloud).length;

const CAP = 0.718;                    // Helvetica / Arial capital height per unit of font size
const KNOWN = [                      // pens drawings.js and shop.js use → layer and linetype names
  { dash: null, min: 0.45, name: 'DC-THICK' }, { dash: null, min: 0.3, name: 'DC-OUTLINE' }, { dash: null, min: 0, name: 'DC-THIN' },
  { dash: [1.5, 1], name: 'DC-HIDDEN', lt: 'DC_HIDDEN' }, { dash: [4, 1, 0.6, 1], name: 'DC-CENTER', lt: 'DC_CENTER' },
  { dash: [8, 1.5, 1, 1.5], name: 'DC-GRID', lt: 'DC_GRID' }, { dash: [2, 1.2], name: 'DC-FOOTING', lt: 'DC_FOOTING' },
  { dash: [5, 1.5], name: 'DC-LEVEL', lt: 'DC_LEVEL' }, { dash: [3, 1.5], name: 'DC-SLOPED', lt: 'DC_SLOPED' },
];
const NCS = {
  'DC-THICK': 'S-DETL-MCUT', 'DC-OUTLINE': 'S-METL', 'DC-THIN': 'S-ANNO-DIMS', 'DC-TEXT': 'S-ANNO-TEXT', 'DC-HIDDEN': 'S-DETL-HIDD',
  'DC-CONCRETE': 'S-CONC', 'DC-GENERIC': 'A-WALL', 'DC-MASONRY': 'A-WALL-MSNR', 'DC-CENTER': 'S-ANNO-CNTR', 'DC-GRID': 'S-GRID', 'DC-FOOTING': 'S-FNDN', 'DC-LEVEL': 'S-ANNO-LEVL', 'DC-SLOPED': 'S-DETL-SLOP',
};
export const LAYER_SETS = ['dc', 'ncs'];
export const layerName = (pen, set = 'dc') => (set === 'ncs' ? NCS[pen] || pen.replace(/^DC-/, 'S-ANNO-') : pen);
const sameDash = (a, b) => a && b && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** The pen of an item → { name, w, dash, lt } (lineweight in 1/100 mm). */
export function penOf(it) {
  const w = it.w ?? 0.25, dash = it.dash && it.dash.length ? it.dash : null;
  if (!dash) { const k = KNOWN.find((p) => !p.dash && w >= p.min); return { name: k.name, w: Math.round(w * 100), dash: null, lt: 'CONTINUOUS' }; }
  const k = KNOWN.find((p) => sameDash(p.dash, dash));
  if (k) return { name: k.name, w: Math.round(w * 100), dash, lt: k.lt };
  const key = 'DC_DASH_' + dash.map((v) => String(r6(v)).replace('.', 'p')).join('_');
  return { name: key.replace(/_/g, '-'), w: Math.round(w * 100), dash, lt: key };
}

/** Concrete on a plan (rc-plan.js) is on one layer, its lines of any pen and its names: each thing says its own line type and weight there. */
const isConcrete = (it) => it.rl === 'concrete' || it.rl === 'masonry', onOf = (it) => (it.rl === 'masonry' ? 'DC-MASONRY' : 'DC-CONCRETE'), isGeneric = (it) => it.rl === 'generic', WALLS = 'DC-GENERIC';   // those of a wall of block or brick (mas/) likewise; and the generic walls (gwall-plan.js) on another
const layerPen = (it) => (isGeneric(it) ? WALLS : isConcrete(it) ? onOf(it) : it.k === 'text' ? 'DC-TEXT' : penOf(it).name);
const nearest = (w) => WEIGHTS.reduce((a, q) => (Math.abs(q - w) < Math.abs(a - w) ? q : a));   // only these can be in a file
/** The line types a sheet needs: those of its layers, and those of the dashed lines on the concrete's. */
function dashesOf(sheet, layers) {
  const out = layers.filter((l) => l.dash), seen = new Set(out.map((l) => l.lt));
  for (const it of sheet.items) if (isConcrete(it) && it.k !== 'text') { const p = penOf(it); if (p.dash && !seen.has(p.lt)) { seen.add(p.lt); out.push(p); } }
  return out;
}

export function layersOf(sheet0, set = 'dc') {
  const sheet = framed(sheet0);
  const out = new Map();
  for (const it of sheet.items) {
    if (it.k === 'image') { if (!out.has('DC-THIN')) out.set('DC-THIN', { name: 'DC-THIN', w: 18, dash: null, lt: 'CONTINUOUS' }); continue; }
    const p = isGeneric(it) ? { ...penOf(it), name: WALLS } : isConcrete(it) ? { name: onOf(it), w: 25, dash: null, lt: 'CONTINUOUS' } : it.k === 'text' ? { name: 'DC-TEXT', w: 25, dash: null, lt: 'CONTINUOUS' } : penOf(it);
    if (!out.has(p.name)) out.set(p.name, p);
    else out.get(p.name).w = Math.max(out.get(p.name).w, p.w);
  }
  return [...out.values()].map((l) => ({ ...l, name: layerName(l.name, set) }));
}

const lineElements = (dash) => dash.map((v, i) => ({ length: i % 2 ? -v : v }));

/** A dimension line's record as version 0.17 made it, without a name of its own: its line's `dim`, a number, is the name (dimsOf reads both). */
export const dimRec = (...a) => { const { id, ...rec } = namedRec(null, ...a); return rec; };
/** The names of the dimensions an item is a piece of. */
const dimsOn = (it) => (Array.isArray(it.dim) ? it.dim : it.dim ? [it.dim] : []);

/**
 * The sheet's dimensions (items drawn with a `dim` name and one with its `dimRec`, dim-style.js): what goes on the sheet as it is,
 * and for each dimension its pieces and what a DIMENSION needs. Paper mm.
 */
export function dimsOf(sheet) {
  const loose = [], pieces = new Map(), recs = [];
  for (const it of sheet.items) {
    const ids = dimsOn(it);
    if (!ids.length) { loose.push(it); continue; }
    for (const id of ids) { if (!pieces.has(id)) pieces.set(id, []); pieces.get(id).push(it); }
    if (it.dimRec && it.k === 'path' && it.pts.length === 2) recs.push(it);
  }
  const dims = [];
  for (const line of recs) {
    const r = line.dimRec, id = r.id ?? dimsOn(line)[0], parts = pieces.get(id) || [line], h = r.dir === 'h';
    if (r.dir === 'a') {   // along a slope (curve-dims.js): where its extension lines start, as points
      const [a, b] = line.pts, word = parts.find((i) => i.k === 'text'), len = Math.hypot(b[0] - a[0], b[1] - a[1]), measure = len * r.lfac, up = word ? word.h * CAP / 2 : 0, w = word?.rot || 0;
      dims.push({ id, dir: 'a', angle: Math.atan2(b[1] - a[1], b[0] - a[0]), x1: r.from[0], x2: r.from[1], def: [b[0], b[1]], mid: word ? [word.x - Math.sin(w) * up, word.y + Math.cos(w) * up] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], text: !word ? ' ' : word.s === String(Math.round(measure)) ? '' : word.s, measure, lfac: r.lfac, h: word ? word.h : 2.5, parts });
      continue;
    }
    const [a, b] = line.pts, f = Array.isArray(r.from) ? r.from : [r.from, r.from];
    const x1 = h ? [a[0], f[0]] : [f[0], a[1]], x2 = h ? [b[0], f[1]] : [f[1], b[1]];
    const len = Math.abs(h ? b[0] - a[0] : b[1] - a[1]), measure = len * r.lfac, word = parts.find((i) => i.k === 'text');
    const mid = word ? (h ? [word.x, word.y + word.h * CAP / 2] : [word.x - word.h * CAP / 2, word.y]) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const text = !word ? ' ' : word.s === String(Math.round(measure)) ? '' : word.s;   // '' = AutoCAD's measurement; ' ' = none shown
    dims.push({ id, dir: r.dir, x1, x2, def: [b[0], b[1]], mid, text, measure, lfac: r.lfac, h: word ? word.h : 2.5, parts });
  }
  // a piece whose dimension lost its line (it cannot be written as one) stays on the sheet
  const written = new Set(dims.map((d) => d.id));
  for (const [id, parts] of pieces) if (!written.has(id)) for (const it of parts) if (!dimsOn(it).some((x) => written.has(x)) && !loose.includes(it)) loose.push(it);
  return { loose, dims };
}
/** A dimension style's name for model mm per paper mm: DC-20, DC-2.5. */
const styleName = (lfac) => 'DC-' + String(Math.round(lfac * 1000) / 1000);
/** Its variables: the look of the sheet's dimensions (oblique ticks, the figure over the line, Arial, whole millimeters). */
const styleVars = (lfac, h) => ({ DIMLFAC: lfac, DIMSCALE: 1, DIMTXT: r6(h * CAP), DIMTSZ: 1.27, DIMASZ: 1.27, DIMEXO: 0, DIMEXE: 1.5, DIMGAP: 0.8, DIMTAD: 1, DIMTIH: 0, DIMTOH: 0, DIMDEC: 0, DIMZIN: 8, DIMDLE: 0, DIMTXSTY: 'DetailCraft', DIMLUNIT: 2 });

/** The logo's file beside a DWG, which keeps only a link to it: { name, data } or null. */
export const logoFile = (sheets) => logoFiles(sheets).values().next().value || null;
/** All of them, when sheets issued at different times have another logo each: Map(the picture → { name, data }); its names go to sheetModel as `logos`. */
export function logoFiles(sheets) {
  const out = new Map();
  for (const s of sheets) for (const it of s.items) if (it.k === 'image' && it.data && !it.cloud && !out.has(it.data)) { const jpeg = jpegBytes(it.data), data = jpeg || pngBytes(it.data); if (data) out.set(it.data, { name: 'logo' + (out.size ? '-' + (out.size + 1) : '') + (jpeg ? '.jpg' : '.png'), data }); }
  return out;
}
const LOGO_FILE = 'logo.jpg';
/** What stands for the logo in a DXF R12, which has no pictures: the company's name in its place, or nothing. */
function logoText(it) { if (!it.alt) return null; const f = fitText(it.alt, Math.min(5, it.h * 0.5), it.w); return { k: 'text', s: f.lines[0], h: f.h, x: it.x + it.w / 2, y: it.y + it.h / 2 - f.h * 0.35, align: 'center' }; }

export function sheetModel(sheet0, { title = '', layers: set = 'dc', logos = null } = {}) {
  const sheet = framed(sheet0);
  const layers = layersOf(sheet, set);
  const linetypes = dashesOf(sheet, layers).map((l, i) => ({ handle: 'A' + (i + 1).toString(16).toUpperCase(), name: l.lt, description: l.name + ' ' + l.dash.join(' '), patternLength: l.dash.reduce((s, v) => s + v, 0), elements: lineElements(l.dash) }));
  const base = (pen) => ({ layer: layerName(pen, set), color: { index: 256 }, linetype: 'ByLayer', lineweight: -1 }), lineOf = (it, p) => (isConcrete(it) ? { ...base(onOf(it)), linetype: p.dash ? p.lt : 'Continuous', lineweight: nearest(p.w) } : base(isGeneric(it) ? WALLS : p.name));
  const { loose, dims } = dimsOf(sheet);
  const objects = [];
  const entsOf = (list) => { const ents = []; for (const it of list) {
    if (it.k === 'image') {   // a link to logo.jpg, which goes beside the drawing
      const def = 'F' + (objects.length + 1), size = { x: it.pw, y: it.ph };
      objects.push({ type: 'IMAGEDEF', handle: def, classVersion: 0, size, fileName: logos?.get(it.data)?.name || LOGO_FILE, loaded: true, resUnits: 0, pixelSize: { x: r6(1 / it.pw), y: r6(1 / it.pw) } });
      ents.push({ ...base('DC-THIN'), type: 'IMAGE', def, insert: { x: r6(it.x), y: r6(it.y), z: 0 }, u: { x: it.w / it.pw, y: 0, z: 0 }, v: { x: 0, y: it.h / it.ph, z: 0 }, size, displayFlags: 7, clipping: false, brightness: 50, contrast: 50, fade: 0, clipType: 1, clip: [{ x: -0.5, y: -0.5 }, { x: it.pw - 0.5, y: it.ph - 0.5 }] });
      continue;
    }
    if (it.k === 'text') {
      if (!String(it.s).trim()) continue;
      const ha = it.align === 'center' ? 1 : it.align === 'right' ? 2 : 0;
      const at = { x: r6(it.x), y: r6(it.y), z: 0 };
      ents.push({ ...base(layerPen(it)), type: 'TEXT', insert: at, align: ha ? at : undefined, hAlign: ha, vAlign: 0, height: r6(it.h * CAP), rotation: it.rot || 0, widthFactor: 1, oblique: 0, style: 'DetailCraft', value: String(it.s) });
      continue;
    }
    const pen = penOf(it), on = lineOf(it, pen);
    if (it.k === 'circle') {
      if (it.fill) ents.push({ ...base(layerPen(it)), type: 'HATCH', solid: true, pattern: 'SOLID', style: 0, patternType: 1, loops: [{ flags: 1, polyline: { vertices: circlePts(it), closed: true } }] });
      ents.push({ ...on, type: 'CIRCLE', center: { x: r6(it.c[0]), y: r6(it.c[1]), z: 0 }, radius: r6(it.r) });
      continue;
    }
    const pts = it.pts.map(([x, y]) => ({ x: r6(x), y: r6(y) }));
    if (pts.length < 2) continue;
    if (it.fill && pts.length >= 3) ents.push({ ...base(layerPen(it)), type: 'HATCH', solid: true, pattern: 'SOLID', style: 0, patternType: 1, loops: [{ flags: 1, polyline: { vertices: pts, closed: true } }] });
    if (pts.length === 2 && !it.closed) ents.push({ ...on, type: 'LINE', start: { ...pts[0], z: 0 }, end: { ...pts[1], z: 0 } });
    else ents.push({ ...on, type: 'LWPOLYLINE', vertices: pts.map((p) => ({ ...p, bulge: 0 })), closed: !!it.closed, elevation: 0 });
  } return ents; };
  const ents = entsOf(loose), blocks = [], styles = new Map();
  const P3 = ([x, y]) => ({ x: r6(x), y: r6(y), z: 0 });
  dims.forEach((d, i) => {
    const name = '*D' + (i + 1), style = styleName(d.lfac);
    if (!styles.has(style)) styles.set(style, { name: style, vars: styleVars(d.lfac, d.h) });
    blocks.push({ name, origin: { x: 0, y: 0, z: 0 }, entities: entsOf(d.parts) });
    ents.push({ ...base('DC-THIN'), type: 'DIMENSION', dimType: 0, flags: 32 | 128, block: name, style, defPoint: P3(d.def), textMid: P3(d.mid), xline1: P3(d.x1), xline2: P3(d.x2),
      angle: d.angle ?? (d.dir === 'h' ? 0 : Math.PI / 2), measurement: r6(d.measure), text: d.text, textRotation: 0 });
  });
  const W = sheet.w, H = sheet.h;
  return {
    version: 'AC1015', codepage: 'ANSI_1252',
    header: { INSUNITS: 4, MEASUREMENT: 1, LUNITS: 2, LUPREC: 2, LTSCALE: 1, LIMMIN: { x: 0, y: 0 }, LIMMAX: { x: W, y: H }, EXTMIN: { x: 0, y: 0, z: 0 }, EXTMAX: { x: W, y: H, z: 0 }, ...(title ? { PROJECTNAME: title } : {}) },
    tables: {
      linetypes,
      styles: [{ name: 'DetailCraft', height: 0, widthFactor: 1, oblique: 0, font: 'arial.ttf', bigFont: '' }],
      layers: layers.map((l) => ({ name: l.name, color: { index: 7 }, linetype: l.dash ? l.lt : 'Continuous', lineweight: l.w, plot: true })),
      dimstyles: [...styles.values()],
    },
    blocks: [{ name: '*Model_Space', entities: ents }, { name: '*Paper_Space', entities: [] }, ...blocks],
    layouts: [], objects,
  };
}

function circlePts(it, n = 48) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; out.push({ x: r6(it.c[0] + it.r * Math.cos(a)), y: r6(it.c[1] + it.r * Math.sin(a)) }); }
  return out;
}

// ---- DXF R12 ----

/** A DXF R12 string value: one line, Windows-1252 only (anything else as \U+XXXX, which R12 readers show as written). */
function dxfText(s) {
  return String(s).replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7e -ÿ]/g, (c) => '\\U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
}
const fnum = (v) => { const n = r6(v); return Number.isInteger(n) ? n.toFixed(1) : String(n); };

export function sheetDxf(sheet0, { title = '', layers: set = 'dc' } = {}) {
  const sheet = framed(sheet0);
  const out = [];
  const g = (code, v) => { out.push(String(code).padStart(3, ' '), typeof v === 'number' ? fnum(v) : String(v)); };
  const gi = (code, v) => { out.push(String(code).padStart(3, ' '), String(Math.round(v)).padStart(6, ' ')); };
  const layers = layersOf(sheet, set);
  const notes = [];
  // header
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
  g(9, '$EXTMIN'); g(10, 0); g(20, 0); g(30, 0);
  g(9, '$EXTMAX'); g(10, sheet.w); g(20, sheet.h); g(30, 0);
  g(9, '$LIMMIN'); g(10, 0); g(20, 0);
  g(9, '$LIMMAX'); g(10, sheet.w); g(20, sheet.h);
  g(9, '$LTSCALE'); g(40, 1);
  g(9, '$TEXTSTYLE'); g(7, 'DETAILCRAFT');
  g(9, '$CLAYER'); g(8, '0');
  g(0, 'ENDSEC');
  // tables
  g(0, 'SECTION'); g(2, 'TABLES');
  const lts = dashesOf(sheet, layers);
  g(0, 'TABLE'); g(2, 'LTYPE'); gi(70, lts.length + 1);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); gi(70, 0); g(3, 'Solid line'); gi(72, 65); gi(73, 0); g(40, 0);   // i18n-ignore (the DXF's own name for it)
  for (const l of lts) {
    g(0, 'LTYPE'); g(2, l.lt); gi(70, 0); g(3, l.name + ' ' + l.dash.join(' ')); gi(72, 65); gi(73, l.dash.length); g(40, l.dash.reduce((s, v) => s + v, 0));
    l.dash.forEach((v, i) => g(49, i % 2 ? -v : v));
  }
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); gi(70, layers.length + 1);
  g(0, 'LAYER'); g(2, '0'); gi(70, 0); gi(62, 7); g(6, 'CONTINUOUS');
  for (const l of layers) { g(0, 'LAYER'); g(2, l.name); gi(70, 0); gi(62, 7); g(6, l.dash ? l.lt : 'CONTINUOUS'); }
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'STYLE'); gi(70, 2);
  g(0, 'STYLE'); g(2, 'STANDARD'); gi(70, 0); g(40, 0); g(41, 1); g(50, 0); gi(71, 0); g(42, 2.5); g(3, 'txt'); g(4, '');
  g(0, 'STYLE'); g(2, 'DETAILCRAFT'); gi(70, 0); g(40, 0); g(41, 1); g(50, 0); gi(71, 0); g(42, 2.5); g(3, 'arial.ttf'); g(4, '');
  g(0, 'ENDTAB');
  const { loose, dims } = dimsOf(sheet), styles = [...new Map(dims.map((d) => [styleName(d.lfac), styleVars(d.lfac, d.h)])).entries()];
  // dimension styles (R12 group codes): one per scale
  g(0, 'TABLE'); g(2, 'DIMSTYLE'); gi(70, styles.length + 1);
  g(0, 'DIMSTYLE'); g(2, 'STANDARD'); gi(70, 0);
  for (const [name, v] of styles) {
    g(0, 'DIMSTYLE'); g(2, name); gi(70, 0); g(3, ''); g(4, ''); g(5, ''); g(6, ''); g(7, '');
    g(40, v.DIMSCALE); g(41, v.DIMASZ); g(42, v.DIMEXO); g(43, 0); g(44, v.DIMEXE); g(45, 0); g(46, v.DIMDLE); g(47, 0); g(48, 0);
    g(140, v.DIMTXT); g(141, 0); g(142, v.DIMTSZ); g(143, 25.4); g(144, v.DIMLFAC); g(145, 0); g(146, 1); g(147, v.DIMGAP);
    gi(71, 0); gi(72, 0); gi(73, v.DIMTIH); gi(74, v.DIMTOH); gi(75, 0); gi(76, 0); gi(77, v.DIMTAD); gi(78, v.DIMZIN);
  }
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  let fills = 0;
  const counts = {};
  const count = (t) => { counts[t] = (counts[t] || 0) + 1; };
  // blocks: each dimension's lines and figure
  g(0, 'SECTION'); g(2, 'BLOCKS');
  dims.forEach((d, i) => {
    const name = '*D' + (i + 1);
    g(0, 'BLOCK'); g(8, '0'); g(2, name); gi(70, 1); g(10, 0); g(20, 0); g(30, 0); g(3, name);
    for (const it of d.parts) item(it, false);
    g(0, 'ENDBLK'); g(8, '0');
  });
  g(0, 'ENDSEC');
  // entities
  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const it of loose) item(it, true);
  dims.forEach((d, i) => {
    g(0, 'DIMENSION'); g(8, layerName('DC-THIN', set)); g(2, '*D' + (i + 1)); g(3, styleName(d.lfac));
    g(10, d.def[0]); g(20, d.def[1]); g(30, 0); g(11, d.mid[0]); g(21, d.mid[1]); g(31, 0); gi(70, 128); g(1, dxfText(d.text));
    g(13, d.x1[0]); g(23, d.x1[1]); g(33, 0); g(14, d.x2[0]); g(24, d.x2[1]); g(34, 0); g(50, d.angle !== undefined ? d.angle * 180 / Math.PI : d.dir === 'h' ? 0 : 90);
    count('DIMENSION');
  });
  g(0, 'ENDSEC');
  g(0, 'EOF');
  if (fills) notes.push({ key: 'dxf.note.fills', n: fills });
  if (pictures(sheet0)) notes.push({ key: 'dxf.note.images', n: pictures(sheet0) });
  if (scansBehind(sheet0)) notes.push({ key: 'pc.sheet.cad', n: scansBehind(sheet0) });
  return { text: out.join('\r\n') + '\r\n', counts, notes, layers: layers.map((l) => l.name), title };
  /** One item as entities; top = on the sheet (counted), else inside a dimension's block. */
  function item(it, top) {
    if (it.k === 'image') { const s = logoText(it); if (s) item(s, top); return; }
    const count1 = top ? count : () => {};
    if (it.k === 'text') {
      if (!String(it.s).trim()) return;
      const ha = it.align === 'center' ? 1 : it.align === 'right' ? 2 : 0;
      g(0, 'TEXT'); g(8, layerName(layerPen(it), set)); g(10, it.x); g(20, it.y); g(30, 0); g(40, it.h * CAP); g(1, dxfText(it.s));
      if (it.rot) g(50, it.rot * 180 / Math.PI);
      g(7, 'DETAILCRAFT');
      if (ha) { gi(72, ha); g(11, it.x); g(21, it.y); g(31, 0); }
      count1('TEXT');
      return;
    }
    const on = layerName(layerPen(it), set), own = isConcrete(it) && it.dash?.length ? penOf(it).lt : '', lt = () => { if (own) g(6, own); };
    if (it.fill && top) fills++;
    if (it.k === 'circle') { g(0, 'CIRCLE'); g(8, on); lt(); g(10, it.c[0]); g(20, it.c[1]); g(30, 0); g(40, it.r); count1('CIRCLE'); return; }
    if (it.pts.length < 2) return;
    if (it.pts.length === 2 && !it.closed) {
      g(0, 'LINE'); g(8, on); lt(); g(10, it.pts[0][0]); g(20, it.pts[0][1]); g(30, 0); g(11, it.pts[1][0]); g(21, it.pts[1][1]); g(31, 0);
      count1('LINE');
      return;
    }
    g(0, 'POLYLINE'); g(8, on); lt(); gi(66, 1); g(10, 0); g(20, 0); g(30, 0); gi(70, it.closed ? 1 : 0);
    for (const [x, y] of it.pts) { g(0, 'VERTEX'); g(8, on); g(10, x); g(20, y); g(30, 0); }
    g(0, 'SEQEND'); g(8, on);
    count1('POLYLINE');
  }
}
