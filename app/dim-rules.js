/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rules.js — which dimension settings a sheet is drawn with. No DOM.
 *
 *   dimsFor(what, sheetId, ctx) → the settings (dim-style.js cleanDims) of one sheet, or null for the set's own. what = { kind, part? } (sheet-context.js).
 *       Called before each sheet is drawn, inside the set's own style, so dimStyle() gives that. From the weakest: the set's, the project's rules
 *       for this kind (state.sheetSetup.dimRules, not read yet), this sheet's (its record in state.sheetOpts, `dims`). An `asmDims` among them is the
 *       assembly's, where the sheet's own record has none.
 */
import { dimStyle } from './dim-style.js';

export function dimsFor(what, sheetId, ctx) {
  const own = ctx.recs?.sheetOpts.get(sheetId)?.dims;
  return own ? { ...dimStyle(), ...own } : null;
}
