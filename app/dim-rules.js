/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rules.js — which dimension settings each sheet is drawn with. No DOM.
 *
 * From the weakest: the settings in force for the set (the browser's, under the project's own: sheet-state.js drawOptions), the project's rules for the kind of
 * part or of sheet (state.sheetSetup.dimRules), this sheet's own (its record in state.sheetOpts, `dims` and `asmDims`). Each says only the keys it
 * changes; the others come from below. A part has up to two kinds, what it is made of (angle, tube) and what it does (beam, column, brace, plate, stair):
 * what it does wins, key by key, so an HSS brace follows the tubes' rule in what the braces' does not say.
 *
 *   dimsFor(what, sheetId, ctx) → the settings (dim-style.js cleanDims) of one sheet, or null for the set's own. what = { kind, part? } (sheet-context.js).
 *       Called before each sheet is drawn, inside the set's own style. An `asmDims` among them is the assembly's, where the sheet's record has none.
 *
 *   PART_TYPES, SHEET_TYPES, RULE_TYPES    the kinds a rule can be for
 *   RULE_KEYS                              the settings a rule can have (RULE_KEYS_OF[type]: those that show on its sheets)
 *   typesOf(what) → the kinds a sheet is of, the weakest first; of a sheet with several parts, the kinds they all are: each part is drawn by its own
 *   baseId(id) → the id a sheet's own settings are kept under: a tube's templates and a view as rolled have their part or assembly drawing's, the pages of the site details the first one's
 *   whatOf(id, { state, built, marks }) → what of a sheet id ({ kind, part?, parts? }, parts: those of a sheet with several, part-sheets.js), or null when there is no such sheet or it has no dimension settings (sheet-context.js)
 *   layersOf(what, id, { state, settings, recs }) → [{ from: 'browser' | 'project' | 'type' | 'sheet', type?, dims }], the weakest first
 *   inForce(layers) → { key: { value, from, type? } } for RULE_KEYS
 *
 * What a change does, before it is made. A change is { setup?: a patch for tx.setSheetSetup, sheets?: records for tx.setSheetRecord('sheetOpts') }:
 *   nextState(state, change) → the state as it would be, the given one untouched · makeChange(tx, change) writes it
 *   effectsOf({ state, settings, next?, nextSettings?, change, built, marks, draw }) → { issued: [{ id, number, rev }], lost: [{ id, number, key, label, hide }],
 *       pins: [records], stay: how many of the issued would change even so }
 *     issued: issued sheets that are now as they were issued and would show as changed. lost: moved, hidden or added dimensions that would have nothing left
 *     to apply to (they stay in the file). pins: what keeps every issued sheet as it is drawn now, for "only the sheets not issued".
 *     draw(kind 'dwg' | 'shop', state, marks, settings) → sheets, drawn as the windows do; marks holds only the assemblies and parts looked at.
 *     Only sheets that are issued or have dimensions moved, and whose settings change, are drawn, twice.
 */
import { CURVE_DEFAULTS, DIM_DEFAULTS, cleanDims, dimStyle } from './dim-style.js';
import { SHEET_LISTS, cleanSetup, drawOptions, recordId } from './sheet-state.js';
import { recordsOf } from './sheet-context.js';
import { sheetStatus } from './issues.js';
import { cellParts, marksOn } from './part-sheets.js';

export const PART_TYPES = ['beam', 'column', 'brace', 'plate', 'angle', 'tube', 'stair'];
export const SHEET_TYPES = ['plan', 'elevation', 'anchor', 'field', 'views'];
export const RULE_TYPES = [...PART_TYPES, ...SHEET_TYPES];
const ALL = [...Object.keys(DIM_DEFAULTS), ...Object.keys(CURVE_DEFAULTS)];
export const RULE_KEYS = [...ALL, 'asmDims'];
/** A plan's and an elevation's own dimensions follow only the figures' height and the units; the anchor plan and the site details have rows of holes as well. */
const GA = ['h', 'units', 'curves'], ROWS = ['style', 'ord', 'minGap', 'group', 'h', 'units'];
export const RULE_KEYS_OF = Object.freeze({ ...Object.fromEntries(PART_TYPES.map((k) => [k, RULE_KEYS.filter((q) => q !== 'curves')])), plan: GA, elevation: GA, anchor: ROWS, field: ROWS, views: GA });

const ROLE = { beam: 'beam', column: 'column', brace: 'brace', stringer: 'stair', plate: 'plate', angle: 'angle' };
export function typesOf(what) {
  const { kind, part, parts } = what || {};
  if (parts?.length > 1) { const all = parts.map((p) => typesOf({ kind, part: p })); return all[0].filter((k) => all.every((l) => l.includes(k))); }
  if (SHEET_TYPES.includes(kind) || kind === 'stair') return [kind];
  if (!part) return [];
  const k = part.profile?.kind, made = k === 'L' ? 'angle' : k === 'RHS' || k === 'CHS' ? 'tube' : null, does = ROLE[part.type] || null;
  return [...new Set([made, does].filter(Boolean))];
}

export function dimsFor(what, sheetId, ctx) {
  const own = ctx.recs?.sheetOpts.get(sheetId)?.dims, rules = ctx.state?.sheetSetup?.dimRules, by = rules ? typesOf(what).filter((k) => rules[k]) : [];
  if (!own && !by.length) return null;
  // a part drawing's settings are not in force yet when it is asked for: they come with the set (shop.js shopSet)
  return Object.assign({}, ctx.info?.dims ? cleanDims(ctx.info.dims) : dimStyle(), ...by.map((k) => rules[k]), own);
}

export const baseId = (id) => String(id).replace(/^(shop:.*):t\d+$/, '$1').replace(/^((?:shop|assembly):.*):r\d+$/, '$1').replace(/^field:\d+$/, 'field:1');
export function whatOf(id, { state = null, model = null, built, marks }) {
  if (String(id).startsWith('parts:')) { const parts = cellParts(id.slice(6), { state: state || model?.state, built, marks }).map((c) => c.part); return parts.length ? { kind: 'shop', part: parts[0], parts } : null; }
  const [, kind, rest] = /^(plan|elevation|assembly|shop|stair|field|anchor|approval|views)(?::(.*))?$/s.exec(baseId(id)) || [];
  if (!kind) return null;
  if (kind === 'approval') { const q = /^(plan|elevation):/.exec(rest); return q ? { kind: q[1] } : null; }
  if (kind !== 'assembly' && kind !== 'shop') return { kind };
  const row = (kind === 'shop' ? marks.parts : marks.assemblies).find((r) => r.mark === rest), part = row && built.byId.get(row.ids[0]);
  return part ? { kind, part } : null;
}

export function layersOf(what, id, { state, settings, recs }) {
  const setup = state?.sheetSetup || {}, rules = setup.dimRules || {}, rec = recs.sheetOpts.get(baseId(id)), asm = (o) => (o?.asmDims ? { asmDims: o.asmDims } : {});
  return [
    { from: 'browser', dims: { ...CURVE_DEFAULTS, ...cleanDims(settings.dims), asmDims: settings.asmDims || 'all' } },
    { from: 'project', dims: { ...setup.dims, ...asm(setup) } },
    ...typesOf(what).filter((k) => rules[k]).map((type) => ({ from: 'type', type, dims: rules[type] })),
    ...(rec?.dims || rec?.asmDims ? [{ from: 'sheet', dims: { ...rec.dims, ...asm(rec) } }] : []),
  ];
}
export function inForce(layers) {
  const out = {};
  for (const { from, type, dims } of layers) for (const k of RULE_KEYS) if (dims[k] !== undefined) out[k] = { value: dims[k], from, ...(type ? { type } : {}) };
  return out;
}

// ---- what a change does ----
export function nextState(state, { setup = null, sheets = [] } = {}) {
  const out = { ...state };
  if (setup) { const c = cleanSetup({ ...state.sheetSetup, ...setup }); if (c) out.sheetSetup = c; else delete out.sheetSetup; }
  if (sheets.length) {
    const clean = SHEET_LISTS.sheetOpts.clean, by = new Map((state.sheetOpts || []).map((x) => [x.id, x]));
    for (const x of sheets) { const c = clean(x); for (const id of [x.id, recordId('sheetOpts', x), recordId('sheetOpts', { ...x, own: '' })]) by.delete(id); if (c) by.set(c.id, c); }   // as tx.setSheetRecord
    if (by.size) out.sheetOpts = [...by.values()]; else delete out.sheetOpts;
  }
  return out;
}
export function makeChange(tx, { setup = null, sheets = [] } = {}) {
  if (setup) tx.setSheetSetup(setup);
  for (const x of sheets) tx.setSheetRecord('sheetOpts', x, x.id || null);
}

const PINS = ['paper', 'asmDims', 'layout', 'sections', 'below'], LOOSE = ['block', 'places', 'nest', 'rollNote'];   // what a sheet can have of its own; what only the whole set has
/** All that decides how one sheet is drawn, sorted out: only what its kind of sheet shows. */
function optionsAt(id, what, at) {
  const o = drawOptions(at.state, at.settings), rec = at.recs.sheetOpts.get(baseId(id)) || {}, L = inForce(layersOf(what, id, at)), dims = {}, asm = what.kind === 'assembly';
  for (const k of ALL) dims[k] = L[k].value;
  const all = { paper: rec.paper ?? o.paper, block: o.block, dims };
  if (what.parts) {   // each part by the rules of its kind, under what the sheet has of its own
    const y = (at.state.partSheets || []).find((r) => 'parts:' + r.id === id);
    all.paper = rec.paper ?? y?.paper ?? o.paper;
    all.each = what.parts.map((part) => { const own = inForce(layersOf({ kind: 'shop', part }, id, at)); return Object.fromEntries(ALL.map((k) => [k, own[k].value])); });
  }
  if (what.part?.curve) all.rollNote = at.state.sheetSetup?.rollNote || '';
  if (asm) Object.assign(all, { asmDims: L.asmDims.value, layout: rec.layout ?? o.layout, sections: !!(rec.sections ?? o.sections), below: !!(rec.below ?? o.below), places: !!o.places, nest: o.nest?.splice ? o.nest : null });
  return all;
}
const differ = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

export function effectsOf({ state, settings, change = null, next = null, nextSettings = settings, built, marks, draw }) {
  const after = next || nextState(state, change || {}), A = { state, settings, recs: recordsOf(state, marks) }, B = { state: after, settings: nextSettings, recs: recordsOf(after, marks) };
  const issuedIds = new Set((state.issues || []).map((x) => x.sheet)), ids = new Set([...issuedIds, ...A.recs.dimEdits.keys()]), look = [];
  for (const id of ids) {
    const what = whatOf(id, { state, built, marks });
    if (!what) continue;
    const a = optionsAt(id, what, A), b = optionsAt(id, what, B);
    if (differ(a, b)) look.push({ id, what, a, b });
  }
  const out = { issued: [], lost: [], pins: [], stay: 0 };
  if (!look.length) return out;
  const drawn = (kind, at) => { const l = look.filter((x) => (x.what.kind === 'shop') === (kind === 'shop')); return l.length ? sheetsOf(kind, l, at, { marks, draw }) : []; };
  const was = [...drawn('dwg', A), ...drawn('shop', A)], now = new Map([...drawn('dwg', B), ...drawn('shop', B)].map((s) => [s.id, s])), st = sheetStatus(was, state.issues), seen = new Set();
  for (const s of was) {
    const q = look.find((x) => x.id === s.id), z = now.get(s.id);
    if (!q) continue;
    const x = st.get(s.id), other = !z || z.hash !== s.hash;
    if (x.issued && other) {
      if (!x.changed) out.issued.push({ id: s.id, number: s.number, rev: x.rev });
      if (!x.changed && LOOSE.some((k) => differ(q.a[k], q.b[k]))) out.stay++;
      const id = baseId(s.id), rec = A.recs.sheetOpts.get(id) || {}, pin = { ...rec, sheet: id, ...(q.what.part && !q.what.parts ? { own: q.what.part.id } : {}) }, dims = { ...rec.dims };
      for (const k of PINS) if (q.a[k] !== undefined && differ(q.a[k], q.b[k])) pin[k] = q.a[k];
      let split = false;   // parts drawn each its own way: one setting for the sheet would change some of them
      for (const k of Object.keys(q.a.dims)) {
        const was = q.a.each ? q.a.each.map((d) => d[k]) : [q.a.dims[k]], then = q.b.each ? q.b.each.map((d) => d[k]) : [q.b.dims[k]];
        if (!differ(was, then)) continue;
        if (was.every((v) => v === was[0])) dims[k] = was[0]; else split = true;
      }
      const joins = !z && s.packWhy && !(state.partSheets || []).some((r) => r.number === s.packWhy.number && issuedIds.has('parts:' + r.id));   // its part would fit its cell of a sheet with others, not issued: no setting of its own keeps it
      if ((split || joins) && !x.changed && !LOOSE.some((k) => differ(q.a[k], q.b[k]))) out.stay++;
      if (Object.keys(dims).length) pin.dims = dims;
      if (!seen.has(id)) { seen.add(id); out.pins.push(pin); }
    }
    const had = new Set(s.adjust?.lost || []);
    for (const key of z?.adjust?.lost || []) if (!had.has(key)) { const g = s.adjust.groups.find((e) => e.key === key); out.lost.push({ id: s.id, number: s.number || s.mark || s.id, key, label: g?.label || '', hide: !!g?.hidden }); }
  }
  return out;
}
/** Only the sheets looked at, or little more: the assemblies and parts asked for, and the plans, elevations and stairs all together, only when one of them is. */
function sheetsOf(kind, look, { state, settings }, { marks, draw }) {
  const of = new Set(look.filter((x) => x.what.part).map((x) => baseId(x.id).replace(/^(assembly|shop):/, ''))), some = (rows) => rows.filter((r) => of.has(r.mark)), all = marks.all || marks;
  if (kind === 'shop') {
    if (look.some((x) => x.what.parts)) for (const r of state.partSheets || []) for (const m of [...marksOn(r, state, marks), ...(state.issues || []).filter((x) => x.sheet === 'parts:' + r.id).flatMap((x) => x.covers || [])]) of.add(m);   // which cell a part has goes by the others
    return draw('shop', state, { ...marks, all, parts: some(marks.parts) }, settings);
  }
  const ga = look.some((x) => !x.what.part) || drawOptions(state, settings).places || !!state.userViews?.length;   // the table of places names the grid lines and levels; a section asked for can be cut on a plan
  return draw('dwg', ga ? state : { ...state, levels: [], grids: { ...state.grids, x: [], y: [] }, moreGrids: undefined, workPlanes: undefined, footings: [], stairs: [] }, { ...marks, all, assemblies: some(marks.assemblies) }, settings);
}
