/* SPDX-License-Identifier: Apache-2.0 */
/**
 * project-template.js — project templates: how an office or a region sets up its drawings. No DOM.
 *
 * A template bundles the settings that decide what the drawings and lists look like (sheet, title block, how
 * assemblies are dimensioned, dimension style and units, CAD layers, rebar names, stock bars and splices) and the
 * numbering scheme of the marks (numbering.js). Choosing one in Settings › Project template sets all of them at once:
 * the settings for this browser, the numbering for the open model (one undo step).
 *
 * A template is plain JSON, so an office can save its own and pass it on:
 *   { "format": "detailcraft-template", "version": 1, "name": "…",
 *     "settings": { "paper": "A1", "dims": { "style": "both" }, "nest": { "stockBy": "W*: 12000" }, … },
 *     "sheetSetup": { "dimRules": { "beam": { "ord": "center" }, … } },
 *     "numbering": { "scheme": { "part": { "plate": "PL-" }, "asm": { "column": "C-" }, "pad": 2 } } }
 * numbering may have "rules" in place of "scheme" (mark-rules.js); the file is version 2 then.
 * sheetSetup: what goes in the open model's own drawing setup (sheet-state.js): SETUP_PARTS of it, the dimension rules by kind of part and of sheet. A file
 * without it, from before there were rules, leaves the model's as they are; an empty one takes them out.
 * Only the keys below are read; each value is checked again where it is used (readSettings, cleanScheme). A template
 * carries no names, logos or project data: `block` only names a title block template (title-block.js), and what fills it stays in the browser.
 */
import { cleanScheme } from './numbering.js';
import { cleanRules, schemeOf } from './mark-rules.js';
import { cleanSetup } from './sheet-state.js';
import { SETUP_KEYS } from './draw-setup.js';

export const TEMPLATE_FORMAT = 'detailcraft-template';
export const TEMPLATE_VERSION = 2;   // 2: with mark rules a scheme cannot say (mark-rules.js); a template without them is written as version 1, which every build reads
/** The settings a template may set (the rest stay as the user has them). */
export const TEMPLATE_KEYS = ['steel', 'hss', 'paper', 'block', 'cadLayers', 'asmDims', 'approval', 'places', 'sections', 'below', 'layout', 'dims', 'barNames', 'shapeCodes', 'kiss', 'nest'];
const NEST_KEYS = ['stock', 'kerf', 'trim', 'keep', 'stockBy', 'splice', 'spliceMin', 'spliceGap', 'spliceNot'];
const DIM_KEYS = ['style', 'group', 'h', 'holes', 'edges', 'heights', 'overall', 'ord', 'minGap', 'units', 'weights', 'curves', 'offsets'];
/** The parts of a project's own drawing setup a template carries: how, never whose (no values, no logo). */
export const SETUP_PARTS = ['dimRules'];

/**
 * Built-in templates. `default` puts back what a new installation has. `latam-steel-building` is the setup for a steel
 * building drawn in Latin America with US shapes (HSS of A500 Gr B): A1 sheets, NCS layers, assemblies dimensioned to their plates (one hole of each) in chains
 * and running dimensions, approval sheets, a table of where each assembly goes, the generic title block with room for a logo, millimetres, ACI bar codes, 12 m bars for W shapes and 6 m for the rest with shop splices
 * (5 mm saw cut, 10 mm trimmed per bar, no piece under 1 m, 6 mm root openings), and marks with a family prefix and two digits:
 * welded plates PL-01, PL-02 … (identical plates share one), columns C-01, beams V-01, braces AR-01, loose plates PS-01.
 */
export const BUILTIN_TEMPLATES = Object.freeze({
  default: { id: 'default', settings: {
    steel: 'us', hss: 'C', paper: 'A3', block: 'corner', cadLayers: 'dc', asmDims: 'all', approval: false, places: false, sections: false, below: false, layout: 'standard', barNames: 'imperial', shapeCodes: 'dc', kiss: 'auto',
    dims: { style: 'auto', group: true, h: 2.2, holes: true, edges: true, heights: true, overall: true, ord: 'start', minGap: 0, units: 'mm' },
    nest: { stock: [6000, 12000], kerf: 3, trim: 0, keep: 500, stockBy: '', splice: false, spliceMin: 1000, spliceGap: 0, spliceNot: '' },
  }, sheetSetup: {}, numbering: { scheme: null } },
  'latam-steel-building': { id: 'latam-steel-building', settings: {
    steel: 'us', hss: 'B', paper: 'A1', block: 'tpl:generic', cadLayers: 'ncs', asmDims: 'locate', approval: true, places: true, sections: true, below: true, layout: 'stacked', barNames: 'imperial', shapeCodes: 'aci', kiss: 'metric',
    dims: { style: 'both', group: true, h: 2.5, holes: true, edges: true, heights: true, overall: true, ord: 'start', minGap: 0, units: 'mm' },
    nest: { stock: [6000], kerf: 5, trim: 10, keep: 500, stockBy: 'W*: 12000', splice: true, spliceMin: 1000, spliceGap: 6, spliceNot: '' },
  }, sheetSetup: {}, numbering: { scheme: {
    part: { plate: 'PL-', column: 'c-', beam: 'v-', brace: 'ar-', stringer: 'ze-', angle: 'L-', hr: 'ba-', ld: 'es-' },
    asm: { column: 'C-', beam: 'V-', brace: 'AR-', stringer: 'ZE-', plate: 'PS-', angle: 'A-', hr: 'BA-', ld: 'ES-' },
    pad: 2,
  } } },
});

const pick = (o, keys) => { const out = {}; if (o && typeof o === 'object') for (const k of keys) if (o[k] !== undefined) out[k] = o[k]; return out; };
const plain = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (Array.isArray(v) && v.every((x) => typeof x === 'number'));

/**
 * A template as read from a file: only the known keys with plain values (strings, numbers, booleans, lists of numbers);
 * the name cut to 60 characters. Returns null when it is not a template of this format, or of a newer version.
 */
export function cleanTemplate(j) {
  if (!j || typeof j !== 'object' || j.format !== TEMPLATE_FORMAT) return null;
  if (!Number.isInteger(j.version) || j.version < 1 || j.version > TEMPLATE_VERSION) return null;
  const s = {};
  for (const k of TEMPLATE_KEYS) {
    const v = j.settings?.[k];
    if (v === undefined) continue;
    if (k === 'dims' || k === 'nest') { const o = pick(v, k === 'dims' ? DIM_KEYS : NEST_KEYS); for (const q of Object.keys(o)) if (!plain(o[q])) delete o[q]; if (Object.keys(o).length) s[k] = o; }
    else if (k === 'approval' || k === 'places' || k === 'sections' || k === 'below') { if (typeof v === 'boolean') s[k] = v; }
    else if (typeof v === 'string' && v.length <= 40) s[k] = v;
  }
  const rules = cleanRules(j.numbering?.rules), said = rules && schemeOf(rules), scheme = said ? said.scheme : rules ? null : cleanScheme(j.numbering?.scheme), own = j.sheetSetup && typeof j.sheetSetup === 'object' && !Array.isArray(j.sheetSetup) ? pick(cleanSetup(j.sheetSetup), SETUP_PARTS) : null;
  const name = typeof j.name === 'string' ? j.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) : '';
  return { format: TEMPLATE_FORMAT, version: rules && !said ? TEMPLATE_VERSION : 1, name, settings: s, ...(own ? { sheetSetup: own } : {}), numbering: rules && !said ? { rules } : { scheme } };
}

/** The template of a built-in id, in the same shape as cleanTemplate gives (a deep copy: the caller may change it). */
export function builtinTemplate(id) {
  const b = BUILTIN_TEMPLATES[id];
  if (!b) return null;
  return cleanTemplate({ format: TEMPLATE_FORMAT, version: TEMPLATE_VERSION, name: '', settings: JSON.parse(JSON.stringify(b.settings)), sheetSetup: JSON.parse(JSON.stringify(b.sheetSetup)), numbering: JSON.parse(JSON.stringify(b.numbering)) });
}

/** The settings after a template: the user's, with the template's on top (dims and nest merged key by key). Not yet checked. */
export function settingsWith(current, tpl) {
  const t = tpl?.settings || {};
  return { ...current, ...t, dims: { ...(current?.dims || {}), ...(t.dims || {}) }, nest: { ...(current?.nest || {}), ...(t.nest || {}) } };
}

/** What a template changes in the open model's own drawing setup, for tx.setSheetSetup: its rules, and the settings the project keeps itself (`settings`: the browser's after it); null for nothing. */
export function setupWith(state, tpl, settings) {
  const own = state?.sheetSetup || {}, out = {};
  if (tpl?.sheetSetup) for (const k of SETUP_PARTS) if (own[k] || tpl.sheetSetup[k]) out[k] = tpl.sheetSetup[k] || null;
  for (const k of SETUP_KEYS) if (own[k] !== undefined && tpl?.settings?.[k] !== undefined) out[k] = k === 'dims' ? pick(settings.dims, Object.keys(own.dims)) : settings[k];
  return Object.keys(out).length ? out : null;
}

/** The current settings (those in force) and numbering as a template to save and share; setup: the model's own drawing setup, for its rules. */
export function templateOf(settings, numbering, name = '', setup = null) {
  return cleanTemplate({ format: TEMPLATE_FORMAT, version: TEMPLATE_VERSION, name, settings: pick(settings, TEMPLATE_KEYS), sheetSetup: pick(setup, SETUP_PARTS), numbering: numbering?.rules ? { rules: numbering.rules } : { scheme: numbering?.scheme || null } });
}
