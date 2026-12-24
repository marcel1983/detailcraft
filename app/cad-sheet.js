/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-sheet.js — drawing sheets as an engineering office expects them in a CAD file: the views at true size in model space, the sheets as layouts. No DOM.
 *
 * cadModel(sheets, set, { title }) → { model, notes, placed, left, logos }
 *   model   a drawing for dwg/write.js writeDwg or cad-dxf.js cadDxf. set: cad-set.js.
 *   placed  [{ sheet, view, n, at }]: the views in model space, at 1:n on their sheet; `at` how far each was moved from its own coordinates (mm)
 *   left    [{ sheet, view, why }]: those that stay on the paper: 'two' = one scale along it and another across it, 'none' = a sketch or a picture without a scale
 *   logos   Map(picture → { name, data }) to put beside the drawing (dwgout.js logoFiles)
 *
 * Model space is in millimeters or inches. Each view is there once, 1:1, upright as on its sheet: a row for each sheet from the top down, its views side by side. The
 * first keeps its own coordinates (a plan: the model's X and Y); every other is moved a whole number of meters, or of 10 ft in inches. What belongs to a view
 * (dimensions, marks, weld symbols, words) is there with it, larger by the view's scale, so that it comes out at its height through the viewport.
 * Paper space has a layout for each sheet in its real size, a locked viewport for each view, and what is in no view: the title block, the lists, the notes.
 * A dimension in model space has DIMLFAC 1 and DIMSCALE = the scale: it measures the steel. One on the paper multiplies by its own scale (DIMLFAC).
 * Blocks are drawn at the size they have on paper and put in at the scale of the view; holes and rods at their real diameter, also where the sheet shows a small one larger.
 *
 * Pen (class) draws display items through a map { s, x, y }: used by cad-back.js too.
 */
import { textWidth } from './pdf.js';
import { inchText } from './dim-style.js';
import { dimsOf, logoFiles } from './dwgout.js';
import { KINDS, LINETYPES, WEIGHTS, layersOfSet, cleanSet } from './cad-set.js';
import { kindsOf, dashName } from './cad-kind.js';

export const CAP = 0.718;                    // Arial capital height for each unit of font size
const IN = 25.4, KIND = new Map(KINDS.map((k) => [k.id, k])), r6 = (v) => { const n = Math.round(v * 1e6) / 1e6; return n || 0; }, r3 = (v) => Math.round(v * 1000) / 1000 || 0;
const ZERO = { x: 0, y: 0, z: 0 }, BYLAYER = { color: { index: 256 }, linetype: 'ByLayer', lineweight: -1 };
const FIELDS = ['number', 'sheet', 'title', 'rev', 'date', 'scale', 'project', 'client', 'drawn', 'status', 'mark', 'assembly', 'profile', 'material', 'length', 'quantity', 'weight', 'weightTotal', 'model', 'ref'];

/** The corners of the box round display items, with words turned as they are. */
export function boxOfItems(items) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const see = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const it of items) {
    if (it.k === 'circle') { see(it.c[0] - it.r, it.c[1] - it.r); see(it.c[0] + it.r, it.c[1] + it.r); }
    else if (it.k === 'path') for (const p of it.pts) see(p[0], p[1]);
    else if (it.k === 'image') { see(it.x, it.y); see(it.x + it.w, it.y + it.h); }
    else { const w = textWidth(it.s, it.h, it.bold), a = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0, c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0); for (const x of [a, a + w]) for (const y of [-0.25 * it.h, it.h * 0.8]) see(it.x + x * c - y * s, it.y + x * s + y * c); }
  }
  return x1 >= x0 ? { x0, y0, x1, y1 } : null;
}

/** Feet and inches as a CAD program writes them (architectural, to 1/16, zero feet left out), to tell whether a dimension's own figure is the one on the sheet. */
function architectural(inches) { const n = Math.round(Math.abs(inches) * 16); if (n < 192) return inchText(n / 16) + '"'; const i = n % 192; return Math.floor(n / 192) + "'-" + (i && i < 16 ? '0 ' : '') + inchText(i / 16) + '"'; }

export class Pen {
  constructor(set, { logos = null } = {}) {
    this.set = cleanSet(set); this.u = this.set.units === 'in' ? 1 / IN : 1;   // drawing units for each millimeter, in both spaces
    this.layers = layersOfSet(this.set); this.blocks = new Map(); this.welds = new Map(); this.styles = new Map(); this.dashes = new Map(); this.titles = new Map(); this.nDim = 0; this.objects = []; this.logos = logos;
  }
  layer(kind) { return this.layers.of.get(kind).name; }
  /** A block made once: name, and make() → its entities. */
  block(name, make) { if (!this.blocks.has(name)) this.blocks.set(name, { name, origin: { ...ZERO }, entities: make() }); return name; }
  linetype(kind, dash) {
    const name = dashName(dash);
    if (name === KIND.get(kind).lt) return 'ByLayer';
    if (name) return name;
    if (name === '') return 'Continuous';
    const key = 'DC_DASH_' + dash.map((v) => String(r3(v)).replace('.', 'p')).join('_');
    this.dashes.set(key, dash);
    return key;
  }
  /** What every entity has. on: the layer, '0' in a block, where it takes that of the insert. */
  look(kind, it, on) {
    const title = kind === 'title' && it && it.k !== 'text', mm = (it?.w ?? 0.25) * 100, w = title ? WEIGHTS.reduce((a, q) => (Math.abs(q - mm) < Math.abs(a - mm) ? q : a)) : 0;   // only these weights can be in a file
    return { layer: on ?? this.layer(kind), color: { index: 256 }, linetype: it && it.k !== 'text' ? this.linetype(kind, it.dash) : 'ByLayer', lineweight: title && w > 25 ? w : -1 };   // the title block's heavy lines are heavier than its layer
  }
  at(m, p) { return { x: r6(m.x + p[0] * m.s), y: r6(m.y + p[1] * m.s), z: 0 }; }
  text(kind, it, m, on) {
    const ha = it.align === 'center' ? 1 : it.align === 'right' ? 2 : 0, p = this.at(m, [it.x, it.y]);
    return { ...this.look(kind, it, on), type: 'TEXT', insert: p, align: ha ? { ...p } : undefined, hAlign: ha, vAlign: 0, height: r6(it.h * CAP * m.s), rotation: it.rot || 0, widthFactor: 1, oblique: 0, style: it.bold ? 'DC-BOLD' : 'DC-TEXT', value: String(it.s) };
  }
  /** One display item as entities. */
  item(kind, it, m, on) {
    if (it.k === 'text') return String(it.s).trim() ? [this.text(kind, it, m, on)] : [];
    const look = this.look(kind, it, on), hatch = (vertices) => ({ ...look, linetype: 'ByLayer', type: 'HATCH', solid: true, pattern: 'SOLID', style: 0, patternType: 1, loops: [{ flags: 1, polyline: { vertices, closed: true } }] });
    if (it.k === 'circle') {
      const c = this.at(m, it.c), radius = r6(it.r * m.s); if (!(radius > 0)) return [];
      return [...(it.fill ? [hatch(Array.from({ length: 48 }, (_, i) => ({ x: r6(c.x + radius * Math.cos(i * Math.PI / 24)), y: r6(c.y + radius * Math.sin(i * Math.PI / 24)) })))] : []), { ...look, type: 'CIRCLE', center: c, radius }];
    }
    if (it.k === 'image') return this.image(kind, it, m, on);
    const pts = it.pts.map((p) => this.at(m, p)); if (pts.length < 2) return [];
    return [...(it.fill && pts.length > 2 ? [hatch(pts.map(({ x, y }) => ({ x, y })))] : []),
      pts.length === 2 && !it.closed ? { ...look, type: 'LINE', start: pts[0], end: pts[1] } : { ...look, type: 'LWPOLYLINE', vertices: pts.map(({ x, y }) => ({ x, y, bulge: 0 })), closed: !!it.closed, elevation: 0 }];
  }
  image(kind, it, m, on) {
    if (it.cloud) return [];
    if (!it.data) return this.item(kind, { k: 'path', pts: [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]], w: 0.18, dash: null, closed: true }, m, on);
    const size = { x: it.pw, y: it.ph }, name = this.logos?.get(it.data)?.name || 'logo.jpg'; let def = this.objects.find((o) => o.fileName === name);
    if (!def) this.objects.push(def = { type: 'IMAGEDEF', handle: 'F' + (this.objects.length + 1), classVersion: 0, size, fileName: name, loaded: true, resUnits: 0, pixelSize: { x: r6(1 / it.pw), y: r6(1 / it.pw) } });
    return [{ ...BYLAYER, layer: on ?? this.layer(kind), type: 'IMAGE', def: def.handle, insert: this.at(m, [it.x, it.y]), u: { x: it.w * m.s / it.pw, y: 0, z: 0 }, v: { x: 0, y: it.h * m.s / it.ph, z: 0 }, size, displayFlags: 7, clipping: false, brightness: 50, contrast: 50, fade: 0, clipType: 1, clip: [{ x: -0.5, y: -0.5 }, { x: it.pw - 0.5, y: it.ph - 0.5 }] }];
  }
  insert(kind, block, p, scale, rotation = 0, attribs = []) { return { ...BYLAYER, layer: this.layer(kind), type: 'INSERT', block, insert: p, scale: { x: r6(scale), y: r6(scale), z: r6(scale) }, rotation, attribs }; }
  attrib(tag, kind, it, m) { const { type, layer, ...t } = this.text(kind, it, m); return { ...t, type: 'ATTRIB', layer, tag, flags: 0 }; }
  attdef(tag, it, m) { return { ...this.text('text', { ...it, s: tag }, m, '0'), type: 'ATTDEF', tag, prompt: tag, value: '', flags: 0 }; }

  /** A dimension style: n = the scale (0 on the paper), h its words, by = what its measure is multiplied by, feet = figures in feet and inches. */
  style(n, h, by, feet) {
    const u = this.u, base = n ? 'DC-DIM-' + r3(n) : 'DC-DIM-PAPER-' + r3(by * u * (feet ? IN : 1)), key = JSON.stringify([r3(n), r3(h), r6(by), feet]);
    if (this.styles.has(key)) return this.styles.get(key).name;
    const used = [...this.styles.values()].map((s) => s.name); let name = base; for (let i = 2; used.includes(name); i++) name = base + '-' + i;
    const vars = { DIMSCALE: r6(n || 1), DIMLFAC: by, DIMTXT: r6(h * CAP * u), DIMTSZ: r6(1.27 * u), DIMASZ: r6(1.27 * u), DIMEXO: 0, DIMEXE: r6(1.5 * u), DIMGAP: r6(0.8 * u), DIMDLI: r6(7 * u), DIMTAD: 1, DIMTIH: 0, DIMTOH: 0, DIMDLE: 0, DIMTXSTY: 'DC-TEXT', ...(feet ? { DIMLUNIT: 4, DIMDEC: 4, DIMZIN: 3, DIMFRAC: 2 } : { DIMLUNIT: 2, DIMDEC: 0, DIMZIN: 8 }) };
    this.styles.set(key, { name, vars });
    return name;
  }
  /** A dimension of dwgout.js dimsOf as an entity, in a view at 1:n (n = 0: on the paper, at its own scale). */
  dimension(d, m, n) {
    const word = d.parts.find((i) => i.k === 'text')?.s ?? null, feet = this.feet, real = d.measure / (d.lfac || 1) * (n || d.lfac), said = feet ? IN : 1;   // real: what the steel measures there, mm
    // the figure's units may not be the file's; a figure that is not the length drawn (a rolled length, a rounded one) stays as written, unless the drawing is stretched there: then its own factor
    const off = n && Math.abs(real - d.measure) > 1.01, by = (n ? (off ? d.lfac / n : 1) : d.lfac) / (said * this.u), shown = (n && !off ? real : d.measure) / said, auto = feet ? architectural(shown) : String(Math.round(shown));
    const name = '*D' + (++this.nDim), P3 = (p) => this.at(m, p), style = this.style(n, d.h, Number(by.toPrecision(12)), feet);
    this.block(name, () => d.parts.flatMap((it) => this.item('dims', it, m)));
    return { ...BYLAYER, layer: this.layer('dims'), type: 'DIMENSION', dimType: 0, flags: 32 | 128, block: name, style, defPoint: P3(d.def), textMid: P3(d.mid), xline1: P3(d.x1), xline2: P3(d.x2),
      angle: d.angle ?? (d.dir === 'h' ? 0 : Math.PI / 2), measurement: r6(shown), text: word === null ? ' ' : word === auto ? '' : word, textRotation: 0 };
  }

  /** A hole or a rod at its real size: a block for each diameter (and length of slot). */
  hole(it, m) {
    const { d, run, e, rod } = it.hole, u = this.u, num = (v) => String(r3(v)), r = r6(d / 2 * u), c = it.k === 'circle' ? it.c : it.pts.reduce((a, p) => [a[0] + p[0] / it.pts.length, a[1] + p[1] / it.pts.length], [0, 0]);
    const plain = { layer: '0', ...BYLAYER }, dashed = this.linetype('hole', it.dash);
    if (dashed !== 'ByLayer' || it.fill) return null;
    const name = run ? 'DC-SLOT-' + num(d) + 'x' + num(d + run) : (rod ? 'DC-ROD-' : 'DC-HOLE-') + num(d), half = r6((run || 0) / 2 * u);
    this.block(name, () => (run ? [{ ...plain, type: 'LWPOLYLINE', closed: true, elevation: 0, vertices: [{ x: -half, y: -r, bulge: 0 }, { x: half, y: -r, bulge: 1 }, { x: half, y: r, bulge: 0 }, { x: -half, y: r, bulge: 1 }] }] : [{ ...plain, type: 'CIRCLE', center: { ...ZERO }, radius: r }]));
    return this.insert('hole', name, this.at(m, c), 1, run ? Math.atan2(e[1], e[0]) : 0);
  }
  mark(it, m) {
    const own = { ...it, x: 0, y: 0, rot: 0 }, how = it.align === 'center' ? 'C' : it.align === 'right' ? 'R' : 'L', name = this.block('DC-MARK-' + num0(it.h) + how + (it.bold ? 'B' : ''), () => [this.attdef('MARK', own, { s: this.u, x: 0, y: 0 })]);
    return this.insert('mark', name, this.at(m, [it.x, it.y]), m.s / this.u, it.rot || 0, [this.attrib('MARK', 'mark', it, m)]);
  }
  bubble(group, m) {
    const ring = group[0], word = group.find((q) => q.k === 'text'), rel = (q) => (q.k === 'circle' ? { ...q, c: [q.c[0] - ring.c[0], q.c[1] - ring.c[1]] } : q.k === 'text' ? { ...q, x: q.x - ring.c[0], y: q.y - ring.c[1] } : { ...q, pts: q.pts.map((p) => [p[0] - ring.c[0], p[1] - ring.c[1]]) });
    const at0 = { s: this.u, x: 0, y: 0 }, name = this.block('DC-GRID-BUBBLE' + (Math.abs(ring.r - 4) > 1e-6 ? '-' + num0(ring.r) : ''), () => group.flatMap((q) => (q === word ? [this.attdef('GRID', rel(q), at0)] : this.item('bubble', rel(q), at0, '0'))));
    return this.insert('bubble', name, this.at(m, ring.c), m.s / this.u, 0, word ? [this.attrib('GRID', 'bubble', word, m)] : []);
  }
  /** A weld symbol, the same block for those that look the same from their arrow. */
  weld(group, tip, m) {
    const t = tip || (group[0].pts ? group[0].pts[0] : group[0].c || [group[0].x, group[0].y]), d = (p) => [r3(p[0] - t[0]), r3(p[1] - t[1])];
    const own = group.map((q) => (q.k === 'circle' ? { ...q, c: d(q.c) } : q.k === 'text' ? { ...q, x: r3(q.x - t[0]), y: r3(q.y - t[1]) } : { ...q, pts: q.pts.map(d) })), key = JSON.stringify(own.map(({ vw, mk, ...q }) => q));
    let name = this.welds.get(key);
    if (!name) { this.welds.set(key, name = 'DC-WELD-' + (this.welds.size + 1)); this.block(name, () => own.flatMap((q) => this.item('weld', q, { s: this.u, x: 0, y: 0 }, '0'))); }
    return this.insert('weld', name, this.at(m, t), m.s / this.u);
  }
  /** The title block: its lines and fixed words, and what this sheet says as attributes. Sheets with the same lines share the block. */
  title(items, fields, m) {
    const at0 = { s: this.u, x: 0, y: 0 }, left = new Map(FIELDS.filter((f) => fields?.[f] !== undefined && String(fields[f]).trim() && fields[f] !== '—').map((f) => [f, String(fields[f])])), atts = [], still = [], out = [];
    for (const it of items) {
      const f = it.k === 'text' ? [...left].find(([, v]) => v === it.s)?.[0] : null;
      if (it.k === 'image') out.push(...this.item('title', it, m)); else if (f) { left.delete(f); atts.push([f.replace(/[A-Z]/g, (c) => '_' + c).toUpperCase(), it]); } else still.push(it);
    }
    const key = JSON.stringify([still, atts.map(([tag, { s, ...q }]) => [tag, q])]);
    let name = this.titles.get(key);
    if (!name) { this.titles.set(key, name = 'DC-TITLE-' + (this.titles.size + 1)); this.block(name, () => [...still.flatMap((q) => this.item('title', q, at0, '0')), ...atts.map(([tag, q]) => this.attdef(tag, q, at0))]); }
    return [...out, this.insert('title', name, { ...ZERO }, 1, 0, atts.map(([tag, q]) => this.attrib(tag, 'title', q, m)))];
  }

  /** Some items of a sheet (`of`: item → kind) through the map m, in a view at 1:n or on the paper (n = 0). tips: Map(mark key → where it points). */
  draw(items, of, m, n, tips) {
    const { loose, dims } = dimsOf({ items }), out = []; this.feet = dims.some((d) => d.parts.some((q) => q.k === 'text' && /\d"/.test(q.s))); const done = new Set(), named = new Set();
    loose.forEach((it, i) => {
      if (done.has(it)) return;
      const kind = of.get(it);
      if (kind === 'bubble' && it.k === 'circle') { const g = [it]; for (let j = i + 1; j < loose.length && of.get(loose[j]) === 'bubble' && loose[j].k !== 'circle'; j++) g.push(loose[j]); g.forEach((q) => done.add(q)); out.push(this.bubble(g, m)); return; }
      if (kind === 'weld' && it.mk && !it.rl) { const g = loose.filter((q) => q.mk === it.mk && of.get(q) === 'weld'); g.forEach((q) => done.add(q)); out.push(this.weld(g, tips.get(it.mk), m)); return; }
      if (kind === 'mark' && it.k === 'text' && it.mk.startsWith('mark|') && String(it.s).trim() && !named.has(it.mk)) { named.add(it.mk); out.push(this.mark(it, m)); return; }   // the first words of a label are the mark
      const h = kind === 'hole' && n ? this.hole(it, m) : null;
      if (h) out.push(h); else out.push(...this.item(kind, it, m));
    });
    return [...out, ...dims.map((d) => this.dimension(d, m, n))];
  }

  tables() {
    const u = this.u, L = (name, dash) => ({ name, description: name, patternLength: r6(dash.reduce((a, v) => a + v, 0) * u), elements: dash.map((v, i) => ({ length: r6((i % 2 ? -v : v) * u) })) });
    return { linetypes: [...Object.entries(LINETYPES).filter(([, d]) => d), ...this.dashes].map(([n, d]) => L(n, d)),
      styles: [['DC-TEXT', 'arial.ttf'], ['DC-BOLD', 'arialbd.ttf']].map(([name, font]) => ({ name, height: 0, widthFactor: 1, oblique: 0, font, bigFont: '' })),
      layers: this.layers.list.map((l) => ({ name: l.name, color: { index: l.color }, linetype: l.lt || 'Continuous', lineweight: l.w, plot: l.plot, ...(this.set.ps === 'named' && l.style !== 'Normal' ? { plotStyleName: l.style } : {}) })), dimstyles: [...this.styles.values()] };
  }
  header(title) { const inch = this.set.units === 'in'; return { INSUNITS: inch ? 1 : 4, MEASUREMENT: inch ? 0 : 1, LUNITS: inch ? 4 : 2, LUPREC: inch ? 4 : 2, LTSCALE: 1, PSLTSCALE: 1, TILEMODE: 1, PSTYLEMODE: this.set.ps === 'named' ? 0 : 1, ...(title ? { PROJECTNAME: title } : {}) }; }
}
const num0 = (v) => String(r3(v));

/** What scale each view of a sheet is at: Map(view id → { n, natural? } or { why }). */
export function scalesOf(sheet) {
  const out = new Map();
  for (const it of sheet.items) if (it.vw && !out.has(it.vw)) {
    const f = sheet.views?.find((v) => v.id === it.vw), n = sheet.cad?.scales?.[it.vw];
    if (f) { const x = Math.abs(f.bx), y = Math.abs(f.by); out.set(it.vw, Math.abs(x - y) < 1e-6 * x ? { n: r6(1 / x), ...(f.bx > 0 && f.by > 0 ? { natural: [f.ax, f.ay] } : {}), look: f } : { why: 'two' }); }
    else out.set(it.vw, n > 0 ? { n } : { why: 'none' });
  }
  return out;
}

const MARGIN = 4, GAP = 1;   // mm of paper round a viewport; the gap between views, in steps
const paperName = (s) => { const f = (v) => v.toFixed(2), a = String(s.paper || '').replace(/-P$/, ''), i = (v) => f(v / IN); return /^A\d$/.test(a) ? `ISO_${a}_(${f(s.w)}_x_${f(s.h)}_MM)` : /^(ANSI|ARCH)-/.test(a) ? `${a.replace('-', '_')}_(${i(s.w)}_x_${i(s.h)}_Inches)` : `User_(${f(s.w)}_x_${f(s.h)}_MM)`; };

export function cadModel(sheets, set0, { title = '' } = {}) {
  const logos = logoFiles(sheets), pen = new Pen(set0, { logos }), { u, set } = pen, step = set.units === 'in' ? 3048 : 1000, model = [], papers = [], layouts = [], placed = [], left = [], names = new Set(['MODEL']);
  let floor = null;   // the lowest point of the rows so far (mm)
  sheets.forEach((sheet, k) => {
    const kinds = kindsOf(sheet), of = new Map(sheet.items.map((it, i) => [it, kinds[i]])), scales = scalesOf(sheet), tips = new Map((sheet.marks || []).map((q) => [q.key, q.tip])), at = sheet.cad?.titleAt ?? Infinity, views = new Map(), paper = [], block = [];
    sheet.items.forEach((it, i) => { if (it.cloud) return; if (i >= at) block.push(it); else if (it.vw && scales.get(it.vw).n) views.set(it.vw, [...(views.get(it.vw) || []), it]); else paper.push(it); });
    for (const [view, q] of scales) if (q.why) left.push({ sheet: sheet.number, id: sheet.id, view, why: q.why });
    const flat = { s: u, x: 0, y: 0 }, ports = [], row = [];
    for (const [view, items] of views) {
      const { n, natural } = scales.get(view), b = boxOfItems(items); if (!b) continue;
      const own = natural || [b.x0, b.y0];   // what is 0,0 of the view on the paper
      row.push({ view, items, n, b, own, box: { x0: (b.x0 - MARGIN - own[0]) * n, x1: (b.x1 + MARGIN - own[0]) * n, y0: (b.y0 - MARGIN - own[1]) * n, y1: (b.y1 + MARGIN - own[1]) * n } });
    }
    const gap = GAP * step, tall = Math.max(0, ...row.map((q) => q.box.y1 - q.box.y0)); let x = null, base = null;   // the boxes have the margin of their viewports: no viewport shows a thing of its neighbors
    for (const q of row) {
      let dx = 0, dy = 0;
      if (x !== null) dx = Math.ceil((x + gap - q.box.x0) / step) * step;
      if (base === null && floor !== null) base = floor - gap - tall;
      if (base !== null) dy = Math.floor((base - q.box.y0) / step) * step; else base = q.box.y0;
      x = q.box.x1 + dx; q.dx = dx; q.dy = dy; q.low = q.box.y0 + dy;
      const m = { s: q.n * u, x: (dx - q.own[0] * q.n) * u, y: (dy - q.own[1] * q.n) * u };
      model.push(...pen.draw(q.items, of, m, q.n, tips));
      placed.push({ sheet: sheet.number, id: sheet.id, view: q.view, n: q.n, at: [dx, dy], own: q.own });
      const c = [(q.b.x0 + q.b.x1) / 2, (q.b.y0 + q.b.y1) / 2], w = q.b.x1 - q.b.x0 + 2 * MARGIN, h = q.b.y1 - q.b.y0 + 2 * MARGIN, p = pen.at(m, c);
      ports.push({ ...BYLAYER, layer: pen.layer('view'), type: 'VIEWPORT', center: pen.at(flat, c), width: r6(w * u), height: r6(h * u), viewCenter: { x: p.x, y: p.y }, viewHeight: r6(h * u) * q.n, status: 0x8060 | 0x4000, id: ports.length + 2 });   // 0x4000: its scale is locked
    }
    if (row.length) floor = Math.min(floor ?? Infinity, ...row.map((q) => q.low));
    const W = r6(sheet.w * u), H = r6(sheet.h * u), mid = { x: W / 2, y: H / 2, z: 0 }, whole = { ...BYLAYER, layer: pen.layer('view'), type: 'VIEWPORT', center: mid, width: W, height: H, viewCenter: { x: mid.x, y: mid.y }, viewHeight: H, id: 1 };
    papers.push({ name: '*Paper_Space' + (k ? k - 1 : ''), record: 'B' + (k + 1).toString(16).toUpperCase(), entities: [whole, ...(block.length ? pen.title(block, sheet.cad?.fields, flat) : []), ...pen.draw(paper, of, flat, 0, tips), ...ports] });
    let name = String(sheet.number || k + 1).replace(/[<>/\\":;?*|,=`\u0000-\u001f]/g, '-').trim().slice(0, 200) || String(k + 1); for (const base0 = name; names.has(name.toUpperCase());) name = base0 + ' (' + (Number(/ \((\d+)\)$/.exec(name)?.[1] || 1) + 1) + ')'; names.add(name.toUpperCase());
    layouts.push({ name, tabOrder: k + 1, block: 'B' + (k + 1).toString(16).toUpperCase(), limits: { min: { x: 0, y: 0 }, max: { x: W, y: H } },
      paper: { name: paperName(sheet), w: sheet.w, h: sheet.h, left: 0, right: 0, top: 0, bottom: 0, units: set.units === 'in' ? 0 : 1, rotation: 0, plotType: 5, scaleType: 16, scale: 1, realWorldUnits: 1, drawingUnits: 1, styleSheet: set.ps === 'named' ? set.stb : set.ctb } });
  });
  return { model: { version: 'AC1015', codepage: 'ANSI_1252', header: pen.header(title), tables: pen.tables(), blocks: [{ name: '*Model_Space', entities: model }, ...(papers.length ? papers : [{ name: '*Paper_Space', entities: [] }]), ...pen.blocks.values()], layouts, objects: pen.objects }, placed, left, logos, notes: [] };
}
