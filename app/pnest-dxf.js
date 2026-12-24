/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-dxf.js — the cutting file of a laid sheet: DXF R12, millimeters, full size, 0,0 at the sheet's lower left corner. No DOM. Its things stand in the order they are cut (pnest-order.js).
 *
 *   sheetDxf(nest, sheet, title) → { data, plan }
 *     layers   SHEET the sheet itself, not to be cut · DRILL holes that are only marked for the drill (circle and center) · HOLES · INSIDE openings · OUTSIDE outlines · LEADS the way in, a line that
 *              ends where its cut starts · MARK the marks to engrave · BEND the bend lines of an unfolded plate and FORMING (as cutfile.js) the lines a rolled, conical or twisted one is formed on, neither to be cut · NOTES what a person must read (edge preparation, countersinks, the sheet's name) · REMNANT what can be kept
 *     The lines are the true edges of the pieces: the cutting program sets off the kerf. It is a drawing: the machine's own code is made by the machine's program.
 */
import { cutPlan, bendLines } from './pnest-order.js';
import { turnLoop } from './pnest-geo.js';

const num = (v) => { const n = Math.round(v * 1e6) / 1e6 + 0; return Number.isInteger(n) ? n.toFixed(1) : String(n); }, plain = (s) => String(s).replace(/°/g, ' deg').replace(/Ø/g, 'D').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '?').replace(/%%/g, '%').slice(0, 200);
export const LAYERS = Object.freeze({ SHEET: 8, DRILL: 6, HOLES: 1, INSIDE: 3, OUTSIDE: 7, LEADS: 4, MARK: 2, BEND: 30, FORMING: 30, NOTES: 5, REMNANT: 9 });

export function sheetDxf(nest, sheet, title = '') {
  const plan = cutPlan(nest, sheet), out = [], g = (code, v) => out.push(String(code).padStart(3, ' '), String(v)), used = Object.keys(LAYERS);
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4); g(9, '$EXTMIN'); g(10, '0.0'); g(20, '0.0'); g(9, '$EXTMAX'); g(10, num(sheet.L)); g(20, num(sheet.W)); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1); g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, '0.0'); g(0, 'ENDTAB');   // i18n-ignore (the DXF's own name)
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, used.length); for (const name of used) { g(0, 'LAYER'); g(2, name); g(70, 0); g(62, LAYERS[name]); g(6, 'CONTINUOUS'); } g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
  const poly = (layer, loop) => { g(0, 'POLYLINE'); g(8, layer); g(66, 1); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); g(70, 1); for (const p of loop) { g(0, 'VERTEX'); g(8, layer); g(10, num(p[0])); g(20, num(p[1])); g(30, '0.0'); if (p[2]) g(42, num(p[2])); } g(0, 'SEQEND'); g(8, layer); };
  const text = (layer, s, x, y, h, a = 0, mid = false) => { g(0, 'TEXT'); g(8, layer); g(10, num(x)); g(20, num(y)); g(30, '0.0'); g(40, num(h)); g(1, plain(s)); if (a) g(50, num(a)); if (mid) { g(72, 1); g(73, 2); g(11, num(x)); g(21, num(y)); g(31, '0.0'); } };
  poly('SHEET', sheet.out || [[0, 0], [sheet.L, 0], [sheet.L, sheet.W], [0, sheet.W]]); for (const l of sheet.open || []) poly('SHEET', l);
  for (const m of plan.marks) text('MARK', m.text, m.x, m.y, m.h, m.a, true);
  for (const q of sheet.items) for (const l of bendLines(nest.shapes[q.k])) { const formed = nest.shapes[q.k].f?.includes(l); const [a, b] = turnLoop(l, q.a || 0, q.x, q.y); g(0, 'LINE'); g(8, formed ? 'FORMING' : 'BEND'); g(10, num(a[0])); g(20, num(a[1])); g(30, '0.0'); g(11, num(b[0])); g(21, num(b[1])); g(31, '0.0'); }
  for (const d of plan.drill) { g(0, 'CIRCLE'); g(8, 'DRILL'); g(10, num(d.x)); g(20, num(d.y)); g(30, '0.0'); g(40, num(d.d / 2)); g(0, 'POINT'); g(8, 'DRILL'); g(10, num(d.x)); g(20, num(d.y)); g(30, '0.0'); }
  for (const c of plan.cuts) {
    if (c.lead) { g(0, 'LINE'); g(8, 'LEADS'); g(10, num(c.lead[0][0])); g(20, num(c.lead[0][1])); g(30, '0.0'); g(11, num(c.lead[1][0])); g(21, num(c.lead[1][1])); g(31, '0.0'); }
    if (c.round && !c.lead) { g(0, 'CIRCLE'); g(8, 'HOLES'); g(10, num(c.round[0])); g(20, num(c.round[1])); g(30, '0.0'); g(40, num(c.round[2] / 2)); } else poly(c.k === 'hole' ? 'HOLES' : c.k === 'inside' ? 'INSIDE' : 'OUTSIDE', c.loop);
  }
  for (const r of sheet.left || []) { poly('REMNANT', r.o); const x = Math.min(...r.o.map((p) => p[0])), y = Math.min(...r.o.map((p) => p[1])); text('REMNANT', r.name, x + 20, y + 20, 20); }
  for (const q of sheet.items) for (const [x, y, s] of nest.shapes[q.k].note || []) { const [p] = turnLoop([[x, y]], q.a || 0, q.x, q.y); text('NOTES', nest.shapes[q.k].m + ': ' + s, p[0], p[1], 5); }
  text('NOTES', title, 0, -30, 15); g(0, 'ENDSEC'); g(0, 'EOF'); return { data: out.join('\r\n') + '\r\n', plan };
}
