/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-kind.js — which kind of thing (cad-set.js KINDS) each piece of a sheet is, for the layers of a CAD file. No DOM.
 *
 *   kindsOf(sheet) → [kind id, …], one for each of sheet.items. A piece tells it by its tags (drawings.js sheetBuilder: dim, mk, rl, hole, vw), what comes after
 *     sheet.cad.titleAt is the title block, and the rest goes by its pen. Words in a view are 'text'; what is in no view (lists, notes) is 'table'.
 *   penKind(item) → the kind of a line by its pen alone
 *   dashName(dash) → the line type (cad-set.js LINETYPES) with those dashes, '' for a line without, null for others. A ring's are stretched to go round it (slot.js ringDash): it goes by their proportions
 */
import { penOf } from './dwgout.js';
import { LINETYPES } from './cad-set.js';

const DASHED = { DC_CENTER: 'center', DC_GRID: 'grid', DC_FOOTING: 'footing', DC_LEVEL: 'level', DC_SLOPED: 'sloped' };
const PEN = { 'DC-THICK': 'cut', 'DC-OUTLINE': 'steel', 'DC-THIN': 'fine', 'DC-HIDDEN': 'hidden', 'DC-CENTER': 'center', 'DC-GRID': 'grid', 'DC-FOOTING': 'footing', 'DC-LEVEL': 'level', 'DC-SLOPED': 'sloped' };
export const penKind = (it) => PEN[penOf(it).name] || DASHED[dashName(it.dash)] || 'hidden';

export function dashName(dash) {
  if (!dash?.length) return '';
  for (const [name, d] of Object.entries(LINETYPES)) if (d && d.length === dash.length && d.every((v, i) => Math.abs(v / d[0] - dash[i] / dash[0]) < 0.004)) return name;
  return null;
}

export function kindsOf(sheet) {
  const at = sheet.cad?.titleAt ?? Infinity;
  return sheet.items.map((it, i) => {
    if (it.rl === 'cloud') return 'revision';
    if (i >= at || (!it.vw && i === 0 && it.k === 'path' && it.closed)) return 'title';   // the first thing on a sheet is its frame
    if (it.rl === 'concrete') return 'concrete';   // its lines and its names, so that one layer takes it away
    if (it.rl === 'generic') return 'generic';   // the generic walls (gwall-plan.js)
    if (it.rl === 'masonry') return 'masonry';   // those of block and brick, and what is drawn of them on their own sheets (mas/)
    if (it.rl === 'bubble') return 'bubble';
    if (it.dim?.length || it.rl === 'dim') return 'dims';
    if (it.rl === 'cut' || it.rl === 'grid' || it.rl === 'level') return it.rl === 'cut' ? 'callout' : it.rl;
    if (it.mk) { const what = it.mk.slice(0, it.mk.indexOf('|')); return what === 'weld' ? 'weld' : what === 'level' ? 'level' : 'mark'; }
    if (it.hole) return 'hole';
    if (!it.vw) return 'table';
    return it.k === 'text' || it.k === 'image' ? 'text' : penKind(it);
  });
}
