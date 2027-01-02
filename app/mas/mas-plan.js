/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — lines only, not a word */
/**
 * mas/mas-plan.js — the walls of block and brick (mas-rec.js) on the general plans and elevations: the faint outline of a generic wall (gwall-plan.js), put in when the rest of the sheet is done, so that no hash,
 * number or dimension is another for them. The same switch takes both away (sheetSetup.genericWalls: false). Their courses are on a drawing of their own (mas-sheet.js). No DOM.
 *
 *   showsMasonry(state)                    does this project draw them there
 *   masonryLines(state, sheet, kit) → n    adds them in front of the title block; how many lines. Their items have the role 'masonry', for a layer of their own in a CAD file (cad-kind.js)
 */
import { genericLines } from '../gwall-plan.js';
import { bodyOf } from './mas-rec.js';

export const showsMasonry = (state) => !!state.masonry?.length && state.sheetSetup?.genericWalls !== false;
export function masonryLines(state, sheet, kit) {
  if (!showsMasonry(state)) return 0;
  const { S } = sheet, at = S.cad.titleAt ?? S.items.length, n = genericLines({ ...state, genericWalls: state.masonry.map(bodyOf) }, sheet, kit);
  for (const it of S.items.slice(at, at + n)) it.rl = 'masonry';
  return n;
}
