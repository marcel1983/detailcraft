/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grids-older.js — a copy of a model for 0.10, which has one grid and no kept work planes: the steel stays where it is, the further grids (grids.js),
 * the planes (work-plane.js) and what was written on their drawings or held by their lines stay out. No DOM.
 *   withoutGrids(state) → { model, grids, planes, notes } | null      null when there is nothing to leave out
 */
import { Model } from './model.js';
import { usesGrids } from './grids.js';

const LISTS = ['annots', 'userViews', 'sheetEdits', 'dimEdits', 'sheetOpts'], HELD = /"g":"a\d+"/, SHEET = /"(?:sheet|on)":"(?:approval:)?elevation:[ap]\d/;
export function withoutGrids(state) {
  if (!usesGrids(state) && !state.workPlanes?.length) return null;
  const s = structuredClone(state), out = { grids: s.moreGrids?.length || 0, planes: s.workPlanes?.length || 0, notes: 0 };
  delete s.moreGrids; delete s.gridLevels; delete s.workPlanes;
  for (const k of LISTS) if (Array.isArray(s[k])) { const keep = s[k].filter((r) => { const j = JSON.stringify(r); return !HELD.test(j) && !SHEET.test(j); }); out.notes += s[k].length - keep.length; if (keep.length) s[k] = keep; else delete s[k]; }
  return { model: new Model(s), ...out };
}
