/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-back.js — the plans and elevations as one drawing that another office can put under its own: true size, each where it is in the building. No DOM.
 *
 * backModel(sheets, set, { title }) → { model, views: [{ sheet, title, layer }], skipped: [sheet numbers whose place in the building is not known] }
 *   sheets: a drawing set's; its plans and elevations are used. set: cad-set.js (elev: 'stand' = each elevation upright in its own plane, 'flat' = plans only at height 0, no elevations).
 *   Each view is a block drawn in its own coordinates and put in once, on a layer of its own, 'DC-VIEW-<sheet>': freezing that layer takes the view away (turning it off does not: a block's things are on their own layers). Inside, the layers by kind.
 *   A plan: its X and Y are the model's, and it lies at its level ('flat': at height 0). An elevation: up is the model's Z, and its insert is turned into its plane.
 *   It has the steel, the grids, the levels, the footings, the concrete that the plans have and the marks. Not in it: dimensions, weld symbols, words and notes of the sheet, title blocks.
 *   Words are as high as on the sheet times its scale; line types are drawn at the scale of the plans (LTSCALE).
 */
import { Pen, scalesOf, boxOfItems } from './cad-sheet.js';
import { kindsOf } from './cad-kind.js';

const WITH = new Set(['cut', 'steel', 'fine', 'hidden', 'center', 'hole', 'sloped', 'grid', 'bubble', 'level', 'footing', 'concrete', 'generic', 'masonry', 'mark']);
const r6 = (v) => Math.round(v * 1e6) / 1e6 || 0, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
/** The axes that a drawing gives to an object whose outward direction is N (the format's arbitrary axis rule). */
export function axesOf(N) { const X = unit(Math.abs(N[0]) < 1 / 64 && Math.abs(N[1]) < 1 / 64 ? cross([0, 1, 0], N) : cross([0, 0, 1], N)); return { X, Y: cross(N, X), N }; }

export function backModel(sheets, set0, { title = '' } = {}) {
  const pen = new Pen(set0), { u, set } = pen, out = [], views = [], skipped = [], layers = [], scales = []; let lines = 0;
  for (const sheet of sheets) {
    if (sheet.kind !== 'plan' && !(sheet.kind === 'elevation' && set.elev === 'stand')) continue;
    const q = scalesOf(sheet).get(sheet.kind), v = q?.look;
    if (!q?.natural || !v?.R || !v.at || v.space !== 'world') { skipped.push(sheet.number); continue; }
    const kinds = kindsOf(sheet), of = new Map(sheet.items.map((it, i) => [it, kinds[i]])), items = sheet.items.filter((it) => it.vw === sheet.kind && !it.note && WITH.has(of.get(it)));
    if (!boxOfItems(items)) continue;
    let name = 'DC-VIEW-' + String(sheet.number).replace(/[<>/\\":;?*|,=`\u0000-\u001f]/g, '-').slice(0, 100); for (const first = name, taken = new Set([...pen.layers.list, ...layers].map((l) => l.name.toUpperCase())); taken.has(name.toUpperCase());) name = first + '-' + (Number(name.slice(first.length + 1) || 1) + 1);
    const n = q.n, tips = new Map((sheet.marks || []).map((k) => [k.key, k.tip]));
    pen.block(name, () => pen.draw(items, of, { s: n * u, x: -q.natural[0] * n * u, y: -q.natural[1] * n * u }, n, tips));
    // the block's x runs along R and its y along U, from the point of the plane nearest to the model's 0,0,0
    const N = unit(cross(v.R, v.U)), A = axesOf(N), d = dot(v.at, N) * (sheet.kind === 'plan' && set.elev === 'flat' ? 0 : 1), turn = Math.atan2(dot(v.R, A.Y), dot(v.R, A.X));
    out.push({ ...pen.insert('steel', name, { x: 0, y: 0, z: r6(d * u) }, 1, r6(turn)), layer: name, extrusion: { x: r6(N[0]), y: r6(N[1]), z: r6(N[2]) } });
    layers.push({ name, color: { index: 7 }, linetype: 'Continuous', lineweight: -3, plot: true }); views.push({ sheet: sheet.number, title: sheet.title, layer: name }); lines += items.length;
    if (sheet.kind === 'plan') scales.push(n);
  }
  const tables = pen.tables(); tables.layers.push(...layers);
  const lt = scales.length ? Math.max(...scales) : 50;
  return { model: { version: 'AC1015', codepage: 'ANSI_1252', header: { ...pen.header(title), LTSCALE: lt }, tables, blocks: [{ name: '*Model_Space', entities: out }, { name: '*Paper_Space', entities: [] }, ...pen.blocks.values()], layouts: [], objects: pen.objects }, views, skipped, count: lines };
}
