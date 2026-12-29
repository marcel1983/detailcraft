/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-units.js — the units the drawings and the lists are written in (GitHub detailcraft#46). No DOM. They are part of the dimension style
 * (dim-style.js, `units`: 'mm' or 'ftin'), which the settings, a project and a rule can say; these are the names version 0.17 gave them.
 *
 *   setSheetUnits(u)   the units from here on, outside any style (withDims, withUnits); the program itself uses the style's
 *   sheetUnits() · ftin()   those in use
 */
import { DIM_UNITS, dimStyle, useUnits } from './dim-style.js';
export { inchText, lenText, tenthText, lenValue, sizeText, plateText, unitText, weightText, weightUnit, metersText, headText } from './dim-style.js';

export const SHEET_UNITS = DIM_UNITS;
export const setSheetUnits = useUnits;
export const sheetUnits = () => dimStyle().units;
export const ftin = () => dimStyle().units === 'ftin';
