/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the file format's own words */
/**
 * cad-dxf.js — a drawing (cad-sheet.js cadModel, cad-back.js backModel) as a DXF 2000 file (AC1015), written from the public DXF reference. No DOM.
 *
 *   cadDxf(model) → text with the letters of Windows-1252 only (any other as \U+XXXX); dxfBytes(text) → its bytes in that code page, as the file is saved.
 *   Every name (layer, block, style, plot style, layout) goes through dxfWord too: '?' is no letter of a name, and two names would become one.
 *   Written: LINE LWPOLYLINE CIRCLE TEXT HATCH (solid) INSERT with ATTRIB, ATTDEF, DIMENSION (along a line), VIEWPORT, IMAGE; the tables; a LAYOUT for each paper space;
 *   named plot styles. Another kind of entity is an error: this is no general writer.
 *   DXF 2000 is the oldest with layouts, line weights and plot styles, and what other programs read best.
 */
const D = 180 / Math.PI, r8 = (v) => Math.round(v * 1e8) / 1e8;
const real = (v) => { const n = r8(Number(v) || 0); return Number.isInteger(n) ? n.toFixed(1) : String(n).includes('e') ? n.toFixed(8) : String(n); };
const HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ', byteOf = new Map([...HIGH].map((c, i) => [c, 128 + i]));   // 0x80 to 0x9F of Windows-1252
export const dxfWord = (s) => String(s).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').slice(0, 1900).replace(/[^\x20-\x7e\xa0-\xff]/g, (c) => (byteOf.has(c) ? c : '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')));
export const dxfBytes = (text) => { const out = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); out[i] = c < 256 ? c : byteOf.get(text[i]) ?? 63; } return out; };
const DIMCODE = { DIMSCALE: 40, DIMASZ: 41, DIMEXO: 42, DIMDLI: 43, DIMEXE: 44, DIMDLE: 46, DIMTXT: 140, DIMTSZ: 142, DIMLFAC: 144, DIMGAP: 147, DIMTIH: 73, DIMTOH: 74, DIMTAD: 77, DIMZIN: 78, DIMDEC: 271, DIMFRAC: 276, DIMLUNIT: 277 };
const WHOLE = new Set(['DIMTIH', 'DIMTOH', 'DIMTAD', 'DIMZIN', 'DIMDEC', 'DIMFRAC', 'DIMLUNIT']);

export function cadDxf(model) {
  const out = []; let last = 0x20;
  const g = (c, v) => { out.push(String(c).padStart(3, ' '), typeof v === 'number' ? real(v) : String(v)); }, n = (c, v) => { out.push(String(c).padStart(3, ' '), String(Math.round(v)).padStart(6, ' ')); };
  const next = () => (++last).toString(16).toUpperCase(), pt = (c, p, z = true) => { g(c, p.x); g(c + 10, p.y); if (z) g(c + 20, p.z || 0); };
  const { header: H, tables: T, blocks, layouts } = model, paperOf = (b) => /^\*Paper_Space/i.test(b.name);
  // handles known before they are written: the blocks' records, the layouts, the plot styles
  const rec = new Map(blocks.map((b) => [b, next()])), byRec = new Map(blocks.filter((b) => b.record).map((b) => [b.record, b])), h = Object.fromEntries(['root', 'group', 'layouts', 'styles', 'normal', 'images', 'mline', 'mstd', 'model', ...['VPORT', 'LTYPE', 'LAYER', 'STYLE', 'VIEW', 'UCS', 'APPID', 'DIMSTYLE', 'BLOCK_RECORD']].map((k) => [k, next()]));
  const plots = new Map([['Normal', h.normal]]), sheets = [{ name: 'Model', b: blocks[0], h: h.model }, ...layouts.map((l) => ({ ...l, l, b: byRec.get(l.block), h: next() }))], layoutOf = new Map(sheets.map((s) => [s.b, s.h])), styleH = new Map(T.styles.map((s) => [s.name, next()]));
  if (!layouts.length) sheets.push({ name: 'Layout1', b: blocks.find(paperOf), h: next(), l: { limits: { min: { x: 0, y: 0 }, max: { x: 420, y: 297 } }, paper: {} } }), layoutOf.set(sheets[1].b, sheets[1].h);
  for (const l of T.layers) { const s = l.plotStyleName; if (s && !plots.has(s)) plots.set(s, next()); }
  const defs = new Map((model.objects || []).filter((o) => o.type === 'IMAGEDEF').map((o) => [o.handle, { ...o, h: next(), uses: [] }]));

  // ---- entities ----
  const lt = (v) => (/^bylayer$/i.test(v || 'ByLayer') ? 'ByLayer' : v);
  const head = (type, e, owner, paper, sub) => { const own = next(); g(0, type); g(5, own); g(330, owner); g(100, 'AcDbEntity'); if (paper) n(67, 1); g(8, dxfWord(e.layer)); if (lt(e.linetype) !== 'ByLayer') g(6, dxfWord(e.linetype)); if (e.lineweight >= 0) n(370, e.lineweight); if (sub) g(100, sub); return own; };
  const words = (e, value, tag) => {   // TEXT, ATTRIB and ATTDEF have the same middle
    pt(10, e.insert); g(40, e.height); g(1, dxfWord(value)); if (e.rotation) g(50, e.rotation * D); g(7, dxfWord(e.style)); if (e.hAlign) { n(72, e.hAlign); pt(11, e.align); }
    if (!tag) { g(100, 'AcDbText'); return; }
    g(100, tag === 'ATTDEF' ? 'AcDbAttributeDefinition' : 'AcDbAttribute'); if (tag === 'ATTDEF') g(3, dxfWord(e.prompt || e.tag)); g(2, dxfWord(e.tag)); n(70, e.flags || 0);
  };
  const outward = (x) => { if (x && (x.x || x.y)) pt(210, x); };
  const draw = (e, owner, paper) => {
    switch (e.type) {
      case 'LINE': head('LINE', e, owner, paper, 'AcDbLine'); pt(10, e.start); pt(11, e.end); break;
      case 'CIRCLE': head('CIRCLE', e, owner, paper, 'AcDbCircle'); pt(10, e.center); g(40, e.radius); break;
      case 'LWPOLYLINE': head('LWPOLYLINE', e, owner, paper, 'AcDbPolyline'); n(90, e.vertices.length); n(70, e.closed ? 1 : 0); for (const v of e.vertices) { pt(10, v, false); if (v.bulge) g(42, v.bulge); } break;
      case 'HATCH': { const v = e.loops[0].polyline.vertices; head('HATCH', e, owner, paper, 'AcDbHatch'); pt(10, { x: 0, y: 0 }); g(210, 0); g(220, 0); g(230, 1); g(2, 'SOLID'); n(70, 1); n(71, 0); n(91, 1); n(92, 3); n(72, 0); n(73, 1); n(93, v.length); for (const p of v) pt(10, p, false); n(97, 0); n(75, 0); n(76, 1); n(98, 0); break; }
      case 'TEXT': head('TEXT', e, owner, paper, 'AcDbText'); words(e, e.value, null); break;
      case 'ATTDEF': head('ATTDEF', e, owner, paper, 'AcDbText'); words(e, e.value || '', 'ATTDEF'); break;
      case 'INSERT': {
        const own = head('INSERT', e, owner, paper, 'AcDbBlockReference'), a = e.attribs || []; if (a.length) n(66, 1); g(2, dxfWord(e.block)); pt(10, e.insert); g(41, e.scale.x); g(42, e.scale.y); g(43, e.scale.z); if (e.rotation) g(50, e.rotation * D); outward(e.extrusion);
        for (const q of a) { head('ATTRIB', { ...q, layer: q.layer || e.layer }, own, paper, 'AcDbText'); words(q, q.value, 'ATTRIB'); }
        if (a.length) head('SEQEND', { layer: e.layer }, own, paper); break;
      }
      case 'DIMENSION': head('DIMENSION', e, owner, paper, 'AcDbDimension'); g(2, dxfWord(e.block)); pt(10, e.defPoint); pt(11, e.textMid); n(70, e.flags | e.dimType); g(1, dxfWord(e.text)); n(71, 5); g(42, e.measurement); g(3, dxfWord(e.style)); g(100, 'AcDbAlignedDimension'); pt(13, e.xline1); pt(14, e.xline2); g(50, e.angle * D); if (e.obliqueAngle) g(52, e.obliqueAngle * D); g(100, 'AcDbRotatedDimension'); break;
      case 'VIEWPORT': {
        head('VIEWPORT', e, owner, paper, 'AcDbViewport'); pt(10, e.center); g(40, e.width); g(41, e.height); n(68, e.id); n(69, e.id); pt(12, e.viewCenter, false); pt(13, { x: 0, y: 0 }, false); pt(14, { x: 10, y: 10 }, false); pt(15, { x: 10, y: 10 }, false);
        pt(16, { x: 0, y: 0, z: 1 }); pt(17, { x: 0, y: 0, z: 0 }); g(42, 50); g(43, 0); g(44, 0); g(45, e.viewHeight); g(50, 0); g(51, 0); n(72, 1000); n(90, e.status ?? 0x8060); g(1, ''); n(281, 0); n(71, 0); n(74, 0); pt(110, { x: 0, y: 0 }); pt(111, { x: 1, y: 0 }); pt(112, { x: 0, y: 1 }); n(79, 0); break;
      }
      case 'IMAGE': { const d = defs.get(e.def), own = head('IMAGE', e, owner, paper, 'AcDbRasterImage'), re = next(); d.uses.push([re, own]); n(90, 0); pt(10, e.insert); pt(11, e.u); pt(12, e.v); pt(13, e.size, false); g(340, d.h); n(70, e.displayFlags); n(280, 0); n(281, e.brightness); n(282, e.contrast); n(283, e.fade); g(360, re); n(71, 1); n(91, e.clip.length); for (const p of e.clip) pt(14, p, false); break; }
      default: throw new Error('cad-dxf: ' + e.type);
    }
  };
  // ---- header and tables ----
  const box = (list) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const see = (p) => { if (!p) return; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }; for (const e of list) { for (const p of e.vertices || [e.start, e.end, e.insert, e.defPoint, e.xline1, e.xline2]) see(p); if (e.center) for (const s of [-1, 1]) see({ x: e.center.x + s * (e.radius || 0), y: e.center.y + s * (e.radius || 0) }); } return x1 >= x0 ? [x0, y0, x1, y1] : [0, 0, 1, 1]; };
  const all = box(blocks[0].entities), [x0, y0, x1, y1] = all;
  const table = (name, count, fill) => { g(0, 'TABLE'); g(2, name); g(5, h[name]); g(330, '0'); g(100, 'AcDbSymbolTable'); n(70, count); if (name === 'DIMSTYLE') { g(100, 'AcDbDimStyleTable'); } fill(); g(0, 'ENDTAB'); };
  const row = (name, sub, label, own = next(), flags = 0) => { g(0, name); g(name === 'DIMSTYLE' ? 105 : 5, own); g(330, h[name]); g(100, 'AcDbSymbolTableRecord'); g(100, sub); g(2, dxfWord(label)); if (flags !== null) n(70, flags); return own; };
  // the body first, for the number of handles used is in the header
  const body = () => {
    g(0, 'SECTION'); g(2, 'TABLES');
    table('VPORT', 1, () => { row('VPORT', 'AcDbViewportTableRecord', '*Active'); for (const [c, x, y] of [[10, 0, 0], [11, 1, 1], [12, (x0 + x1) / 2, (y0 + y1) / 2], [13, 0, 0], [14, 10, 10], [15, 10, 10]]) pt(c, { x, y }, false); pt(16, { x: 0, y: 0, z: 1 }); pt(17, { x: 0, y: 0, z: 0 }); g(40, Math.max(y1 - y0, (x1 - x0) / 1.5, 1) * 1.05); g(41, 1.5); g(42, 50); g(43, 0); g(44, 0); g(50, 0); g(51, 0); n(71, 0); n(72, 1000); n(73, 1); n(74, 3); n(75, 0); n(76, 0); n(77, 0); n(78, 0); });
    table('LTYPE', T.linetypes.length + 3, () => { for (const [name, about] of [['ByBlock', ''], ['ByLayer', ''], ['Continuous', 'Solid line']]) { row('LTYPE', 'AcDbLinetypeTableRecord', name); g(3, about); n(72, 65); n(73, 0); g(40, 0); } for (const l of T.linetypes) { row('LTYPE', 'AcDbLinetypeTableRecord', l.name); g(3, dxfWord(l.description)); n(72, 65); n(73, l.elements.length); g(40, l.patternLength); for (const e of l.elements) { g(49, e.length); n(74, 0); } } });
    table('LAYER', T.layers.length + 1, () => { for (const l of [{ name: '0', color: { index: 7 }, linetype: 'Continuous', lineweight: -3, plot: true }, ...T.layers]) { row('LAYER', 'AcDbLayerTableRecord', l.name); n(62, l.color.index); g(6, dxfWord(l.linetype)); if (!l.plot) n(290, 0); n(370, l.lineweight); g(390, plots.get(l.plotStyleName || 'Normal')); } });
    table('STYLE', T.styles.length + 1, () => { for (const s of [{ name: 'Standard', font: 'txt' }, ...T.styles]) { row('STYLE', 'AcDbTextStyleTableRecord', s.name, styleH.get(s.name)); g(40, 0); g(41, 1); g(50, 0); n(71, 0); g(42, 2.5); g(3, dxfWord(s.font)); g(4, ''); } });
    table('VIEW', 0, () => {}); table('UCS', 0, () => {}); table('APPID', 1, () => row('APPID', 'AcDbRegAppTableRecord', 'ACAD'));
    table('DIMSTYLE', T.dimstyles.length + 1, () => { row('DIMSTYLE', 'AcDbDimStyleTableRecord', 'Standard'); for (const s of T.dimstyles) { row('DIMSTYLE', 'AcDbDimStyleTableRecord', s.name); for (const [k, v] of Object.entries(s.vars)) if (DIMCODE[k]) (WHOLE.has(k) ? n : g)(DIMCODE[k], v); if (styleH.has(s.vars.DIMTXSTY)) g(340, styleH.get(s.vars.DIMTXSTY)); } });
    table('BLOCK_RECORD', blocks.length, () => { for (const b of blocks) { row('BLOCK_RECORD', 'AcDbBlockTableRecord', b.name, rec.get(b), null); g(340, layoutOf.get(b) || '0'); } });
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'BLOCKS');
    blocks.forEach((b, i) => {
      const own = rec.get(b), paper = paperOf(b), here = i > 0 && b !== sheets[1]?.b, at = b.origin || { x: 0, y: 0, z: 0 };   // the model's and the first layout's things go in ENTITIES
      const edge = (type, sub) => { g(0, type); g(5, next()); g(330, own); g(100, 'AcDbEntity'); if (paper) n(67, 1); g(8, '0'); g(100, sub); };
      edge('BLOCK', 'AcDbBlockBegin'); g(2, dxfWord(b.name)); n(70, (/^\*[DU]/.test(b.name) ? 1 : 0) | (b.entities.some((e) => e.type === 'ATTDEF') ? 2 : 0)); pt(10, at); g(3, dxfWord(b.name)); g(1, '');
      if (here) for (const e of b.entities) draw(e, own, paper);
      edge('ENDBLK', 'AcDbBlockEnd');
    });
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    for (const b of [blocks[0], sheets[1]?.b]) if (b) for (const e of b.entities) draw(e, rec.get(b), paperOf(b));
    g(0, 'ENDSEC');
    // ---- objects ----
    g(0, 'SECTION'); g(2, 'OBJECTS');
    const dict = (own, parent, rows) => { g(0, 'DICTIONARY'); g(5, own); g(330, parent); g(100, 'AcDbDictionary'); n(281, 1); for (const [k, v] of rows) { g(3, dxfWord(k)); g(350, v); } };
    dict(h.root, '0', [['ACAD_GROUP', h.group], ...(defs.size ? [['ACAD_IMAGE_DICT', h.images]] : []), ['ACAD_LAYOUT', h.layouts], ['ACAD_MLINESTYLE', h.mline], ['ACAD_PLOTSTYLENAME', h.styles]]);
    dict(h.group, h.root, []); dict(h.layouts, h.root, sheets.map((s) => [s.name, s.h])); dict(h.mline, h.root, [['Standard', h.mstd]]);
    g(0, 'ACDBDICTIONARYWDFLT'); g(5, h.styles); g(330, h.root); g(100, 'AcDbDictionary'); n(281, 1); for (const [k, v] of plots) { g(3, dxfWord(k)); g(350, v); } g(100, 'AcDbDictionaryWithDefault'); g(340, h.normal);
    for (const v of plots.values()) { g(0, 'ACDBPLACEHOLDER'); g(5, v); g(330, h.styles); }
    g(0, 'MLINESTYLE'); g(5, h.mstd); g(330, h.mline); g(100, 'AcDbMlineStyle'); g(2, 'Standard'); n(70, 0); g(3, ''); n(62, 256); g(51, 90); g(52, 90); n(71, 2); for (const o of [0.5, -0.5]) { g(49, o); n(62, 256); g(6, 'BYLAYER'); }
    sheets.forEach((s, i) => {
      const p = s.l?.paper || {}, lim = s.l?.limits, e = i ? box(s.b.entities) : all;
      g(0, 'LAYOUT'); g(5, s.h); g(330, h.layouts); g(100, 'AcDbPlotSettings'); g(1, ''); g(2, 'none_device'); g(4, dxfWord(p.name || '')); g(6, '');
      g(40, p.left || 0); g(41, p.bottom || 0); g(42, p.right || 0); g(43, p.top || 0); g(44, p.w || 420); g(45, p.h || 297); g(46, 0); g(47, 0); g(48, 0); g(49, 0); g(140, 0); g(141, 0); g(142, 1); g(143, 1);
      n(70, i ? 688 : 1712); n(72, p.units ?? 1); n(73, 0); n(74, i ? 5 : 0); g(7, dxfWord(p.styleSheet || '')); n(75, i ? 16 : 0); g(147, 1); g(148, 0); g(149, 0);
      g(100, 'AcDbLayout'); g(1, dxfWord(s.name)); n(70, 1); n(71, i); pt(10, lim?.min || { x: 0, y: 0 }, false); pt(11, lim?.max || { x: x1, y: y1 }, false); pt(12, { x: 0, y: 0, z: 0 }); pt(14, { x: e[0], y: e[1], z: 0 }); pt(15, { x: e[2], y: e[3], z: 0 }); g(146, 0); pt(13, { x: 0, y: 0, z: 0 }); pt(16, { x: 1, y: 0, z: 0 }); pt(17, { x: 0, y: 1, z: 0 }); n(76, 0); g(330, rec.get(s.b));
    });
    if (defs.size) {
      dict(h.images, h.root, [...defs.values()].map((d) => [d.fileName.replace(/\.\w+$/, ''), d.h]));
      for (const d of defs.values()) { g(0, 'IMAGEDEF'); g(5, d.h); g(330, h.images); g(100, 'AcDbRasterImageDef'); n(90, 0); g(1, dxfWord(d.fileName)); pt(10, d.size, false); pt(11, d.pixelSize, false); n(280, 1); n(281, 0); for (const [re, own] of d.uses) { g(0, 'IMAGEDEF_REACTOR'); g(5, re); g(330, own); g(100, 'AcDbRasterImageDefReactor'); n(90, 2); g(330, own); } }
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
  };
  body(); const rest = out.splice(0);
  const v = (name, c, x) => { g(9, '$' + name); (typeof x === 'object' ? (cc, p) => pt(cc, p, p.z !== undefined) : c >= 60 && c < 300 ? n : g)(c, x); };
  g(0, 'SECTION'); g(2, 'HEADER'); v('ACADVER', 1, 'AC1015'); v('DWGCODEPAGE', 3, 'ANSI_1252'); v('INSBASE', 10, { x: 0, y: 0, z: 0 }); v('EXTMIN', 10, { x: x0, y: y0, z: 0 }); v('EXTMAX', 10, { x: x1, y: y1, z: 0 }); v('LTSCALE', 40, H.LTSCALE || 1);
  v('TEXTSTYLE', 7, 'DC-TEXT'); v('CLAYER', 8, '0'); v('CELTYPE', 6, 'ByLayer'); v('LUNITS', 70, H.LUNITS); v('LUPREC', 70, H.LUPREC); v('HANDSEED', 5, (last + 1).toString(16).toUpperCase()); v('TILEMODE', 70, H.TILEMODE ?? 1); v('PSLTSCALE', 70, H.PSLTSCALE ?? 1); v('MEASUREMENT', 70, H.MEASUREMENT); v('LWDISPLAY', 290, 1); v('INSUNITS', 70, H.INSUNITS); v('PSTYLEMODE', 290, H.PSTYLEMODE); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'CLASSES'); for (const [a, b, c] of [['ACDBDICTIONARYWDFLT', 'AcDbDictionaryWithDefault', 0], ['ACDBPLACEHOLDER', 'AcDbPlaceHolder', 0], ['LAYOUT', 'AcDbLayout', 0], ...(defs.size ? [['IMAGEDEF', 'AcDbRasterImageDef', 0], ['IMAGE', 'AcDbRasterImage', 1], ['IMAGEDEF_REACTOR', 'AcDbRasterImageDefReactor', 0]] : [])]) { g(0, 'CLASS'); g(1, a); g(2, b); g(3, /IMAGE/.test(a) ? 'ISM' : 'ObjectDBX Classes'); n(90, 0); n(280, 0); n(281, c); } g(0, 'ENDSEC');
  return [...out, ...rest].join('\r\n') + '\r\n';
}
