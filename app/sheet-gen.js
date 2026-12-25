/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-gen.js — which way a project's sheets are written. No DOM. A sheet that was issued must not change by itself when the program learns to say more, so the project says it:
 * state.sheetSetup.sheetGen = 2 (sheet-state.js); absent, the sheets are as they always were. New projects have it (detailcraft.js), an older one when its owner updates the sheets (sheet-gen-ui.js).
 * With it: every bolt is on the sheet of one piece (sheet-bolts.js), a piece that lies turned over says so (turned-over.js), a leaning end plate has its true view and no false figure
 * beside it (lean-view.js), and hole sizes and plate names are rounded as a shop reads them.
 *
 *   sheetGenOn(state)            the sheets are written the newer way
 *   usesSheetGen(state)          the model says that, or that pieces with other shop bolts have marks of their own (numbering.shopBolts, bolt-alike.js): model.js writes file version 18
 *   withoutSheetGen(state)       the state without both, the given one untouched; null when it has neither (older-copy.js)
 */
export const SHEET_GEN = 2;
export const sheetGenOn = (state) => (state?.sheetSetup?.sheetGen || 0) >= SHEET_GEN;
export const usesSheetGen = (state) => sheetGenOn(state) || state?.numbering?.shopBolts === true;
export function withoutSheetGen(state) {
  if (!usesSheetGen(state)) return null;
  const out = { ...state };
  if (state.sheetSetup) { const { sheetGen, ...s } = state.sheetSetup; if (Object.keys(s).some((k) => k !== 'v')) out.sheetSetup = s; else delete out.sheetSetup; }
  if (state.numbering?.shopBolts) { const { shopBolts, ...n } = state.numbering; out.numbering = n; }
  return out;
}
